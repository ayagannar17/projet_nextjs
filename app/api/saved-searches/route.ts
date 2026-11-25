import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { getAuthenticatedUserEmail } from "@/lib/session";
import { MAX_SAVED_SEARCHES } from "@/lib/saved-searches";
import { parseVehicleSearchCriteria } from "@/lib/vehicle-search";
import SavedSearch from "@/models/SavedSearch";

export const runtime = "nodejs";

export async function GET() {
  const userEmail = await getAuthenticatedUserEmail();
  if (!userEmail) {
    return NextResponse.json(
      { message: "Authentification requise." },
      { status: 401 },
    );
  }

  try {
    await connectDB();
    const savedSearches = await SavedSearch.find({ userEmail })
      .select("-userEmail -__v")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(
      savedSearches.map(({ _id, ...savedSearch }) => ({
        ...savedSearch,
        id: _id.toString(),
      })),
    );
  } catch (error) {
    console.error("Saved searches fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger vos recherches sauvegardées." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const userEmail = await getAuthenticatedUserEmail();
  if (!userEmail) {
    return NextResponse.json(
      { message: "Authentification requise." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Le contenu de la requête est invalide." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { message: "Les informations de la recherche sont invalides." },
      { status: 400 },
    );
  }

  const searchBody = body as Record<string, unknown>;
  const name = typeof searchBody.name === "string" ? searchBody.name.trim() : "";
  if (name.length < 1 || name.length > 80) {
    return NextResponse.json(
      { message: "Le nom doit contenir entre 1 et 80 caractères." },
      { status: 400 },
    );
  }

  const criteriaResult = parseVehicleSearchCriteria(searchBody.criteria);
  if (!criteriaResult.success) {
    return NextResponse.json(
      { message: criteriaResult.message },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const count = await SavedSearch.countDocuments({ userEmail });
    if (count >= MAX_SAVED_SEARCHES) {
      return NextResponse.json(
        {
          message: `Vous avez atteint la limite de ${MAX_SAVED_SEARCHES} recherches sauvegardées.`,
        },
        { status: 409 },
      );
    }

    const savedSearch = await SavedSearch.create({
      userEmail,
      name,
      criteria: criteriaResult.data,
    });

    return NextResponse.json(
      {
        id: savedSearch._id.toString(),
        name: savedSearch.name,
        criteria: savedSearch.criteria,
        createdAt: savedSearch.createdAt,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Saved search creation error:", error);
    return NextResponse.json(
      { message: "Impossible de sauvegarder cette recherche." },
      { status: 500 },
    );
  }
}
