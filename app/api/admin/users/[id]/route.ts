import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import { isAdminEmail } from "@/lib/admin-emails";
import connectDB from "@/lib/db";
import { isUserStatus } from "@/lib/user-status";
import User from "@/models/User";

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

  const statusValue = (body as Record<string, unknown>).status;
  if (!isUserStatus(statusValue)) {
    return NextResponse.json(
      { message: "Veuillez choisir un statut valide." },
      { status: 400 },
    );
  }
  const status = statusValue;

  try {
    await connectDB();
    const user = await User.findById(id).select("email status");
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

    user.status = status;
    await user.save();

    return NextResponse.json({
      id: user._id.toString(),
      status,
    });
  } catch (error) {
    console.error("Admin user update error:", error);
    return NextResponse.json(
      { message: "Impossible de mettre à jour cet utilisateur." },
      { status: 500 },
    );
  }
}
