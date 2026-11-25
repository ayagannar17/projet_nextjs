import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { getAuthenticatedUserEmail } from "@/lib/session";
import SavedSearch from "@/models/SavedSearch";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  const userEmail = await getAuthenticatedUserEmail();
  if (!userEmail) {
    return NextResponse.json(
      { message: "Authentification requise." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { message: "Identifiant de recherche invalide." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const deletedSearch = await SavedSearch.findOneAndDelete({
      _id: id,
      userEmail,
    });
    if (!deletedSearch) {
      return NextResponse.json(
        { message: "Recherche sauvegardée introuvable." },
        { status: 404 },
      );
    }

    return NextResponse.json({ id: deletedSearch._id.toString() });
  } catch (error) {
    console.error("Saved search deletion error:", error);
    return NextResponse.json(
      { message: "Impossible de supprimer cette recherche." },
      { status: 500 },
    );
  }
}
