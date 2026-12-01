import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import { isAdminEmail } from "@/lib/admin-emails";
import connectDB from "@/lib/db";
import { isUserStatus } from "@/lib/user-status";
import Complaint from "@/models/Complaint";
import Favorite from "@/models/Favorite";
import RentalRequest from "@/models/RentalRequest";
import Review from "@/models/Review";
import SavedSearch from "@/models/SavedSearch";
import User from "@/models/User";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const access = await getAdminAccess();
  if (!access.ok) {
    return NextResponse.json(
      {
        message:
          access.error === "unauthenticated"
            ? "Authentification requise."
            : "Accès réservé à l’administration.",
      },
      { status: access.error === "unauthenticated" ? 401 : 403 },
    );
  }

  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { message: "Identifiant d’utilisateur invalide." },
      { status: 400 },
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
      { message: "Les informations du compte sont invalides." },
      { status: 400 },
    );
  }

  const input = body as Record<string, unknown>;
  const allowedFields = new Set(["name", "phone", "city", "status"]);
  if (Object.keys(input).some((key) => !allowedFields.has(key))) {
    return NextResponse.json(
      { message: "Certains champs du compte ne sont pas modifiables." },
      { status: 400 },
    );
  }
  const hasProfileUpdate = ["name", "phone", "city"].some((key) =>
    Object.prototype.hasOwnProperty.call(input, key),
  );
  const hasStatusUpdate = Object.prototype.hasOwnProperty.call(input, "status");
  if (!hasProfileUpdate && !hasStatusUpdate) {
    return NextResponse.json(
      { message: "Aucune modification de compte n’a été fournie." },
      { status: 400 },
    );
  }

  const name =
    input.name === undefined
      ? undefined
      : typeof input.name === "string"
        ? input.name.trim()
        : null;
  const phone =
    input.phone === undefined
      ? undefined
      : typeof input.phone === "string"
        ? input.phone.trim()
        : null;
  const city =
    input.city === undefined
      ? undefined
      : typeof input.city === "string"
        ? input.city.trim()
        : null;
  if (
    (name !== undefined && (!name || name.length > 80)) ||
    (phone !== undefined &&
      (phone === null ||
        phone.length > 25 ||
        (phone.length > 0 && !/^(?=(?:\D*\d){5})\+?[\d\s().-]{5,25}$/.test(phone)))) ||
    (city !== undefined && (city === null || city.length > 80))
  ) {
    return NextResponse.json(
      { message: "Vérifiez le nom, le téléphone et la ville." },
      { status: 400 },
    );
  }

  const statusValue = input.status;
  if (hasStatusUpdate && !isUserStatus(statusValue)) {
    return NextResponse.json(
      { message: "Veuillez choisir un statut valide." },
      { status: 400 },
    );
  }
  const status = hasStatusUpdate ? statusValue : undefined;

  try {
    await connectDB();
    const user = await User.findById(id).select("name email phone city status");
    if (!user) {
      return NextResponse.json(
        { message: "Utilisateur introuvable." },
        { status: 404 },
      );
    }

    if (isAdminEmail(user.email)) {
      return NextResponse.json(
        { message: "Le statut d’un compte administrateur ne peut pas être modifié ici." },
        { status: 403 },
      );
    }

    if (name !== undefined) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (city !== undefined) user.city = city;
    if (status !== undefined) user.status = status;
    await user.save();

    return NextResponse.json({
      id: user._id.toString(),
      name: user.name,
      phone: user.phone,
      city: user.city,
      status: user.status,
    });
  } catch (error) {
    console.error("Admin user update error:", error);
    return NextResponse.json(
      { message: "Impossible de mettre à jour cet utilisateur." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const access = await getAdminAccess();
  if (!access.ok) {
    return NextResponse.json(
      {
        message:
          access.error === "unauthenticated"
            ? "Authentification requise."
            : "Accès réservé à l’administration.",
      },
      { status: access.error === "unauthenticated" ? 401 : 403 },
    );
  }

  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { message: "Identifiant d’utilisateur invalide." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const user = await User.findById(id).select("email");
    if (!user) {
      return NextResponse.json(
        { message: "Utilisateur introuvable." },
        { status: 404 },
      );
    }

    if (isAdminEmail(user.email)) {
      return NextResponse.json(
        { message: "Un compte administrateur ne peut pas être supprimé ici." },
        { status: 403 },
      );
    }

    const email = user.email.trim().toLowerCase();
    const [hasVehicles, hasRentalRequests] = await Promise.all([
      Vehicle.exists({ sellerEmail: email }),
      RentalRequest.exists({
        $or: [{ renterEmail: email }, { sellerEmail: email }],
      }),
    ]);

    if (hasVehicles || hasRentalRequests) {
      return NextResponse.json(
        {
          message:
            "Ce compte ne peut pas être supprimé : il possède des annonces ou des locations associées. Supprimez ou terminez d’abord ces éléments.",
        },
        { status: 409 },
      );
    }

    await Promise.all([
      Favorite.deleteMany({ userEmail: email }),
      SavedSearch.deleteMany({ userEmail: email }),
      Review.deleteMany({ userEmail: email }),
      Complaint.deleteMany({ userEmail: email }),
    ]);
    await user.deleteOne();

    return NextResponse.json({ id });
  } catch (error) {
    console.error("Admin user deletion error:", error);
    return NextResponse.json(
      { message: "Impossible de supprimer ce compte." },
      { status: 500 },
    );
  }
}
