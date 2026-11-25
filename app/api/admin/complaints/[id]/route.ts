import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import connectDB from "@/lib/db";
import { isComplaintStatus } from "@/lib/complaints";
import Complaint from "@/models/Complaint";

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
      { message: "Identifiant de réclamation invalide." },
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
      { message: "Les informations de traitement sont invalides." },
      { status: 400 },
    );
  }

  const update = body as Record<string, unknown>;
  const adminResponse =
    typeof update.adminResponse === "string"
      ? update.adminResponse.trim()
      : update.adminResponse === null
        ? null
        : undefined;

  if (!isComplaintStatus(update.status)) {
    return NextResponse.json(
      { message: "Veuillez choisir un statut valide." },
      { status: 400 },
    );
  }
  if (adminResponse === undefined) {
    return NextResponse.json(
      { message: "Veuillez saisir une réponse valide." },
      { status: 400 },
    );
  }
  if (adminResponse !== null && adminResponse.length > 2000) {
    return NextResponse.json(
      { message: "La réponse ne peut pas dépasser 2 000 caractères." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const complaint = await Complaint.findByIdAndUpdate(
      id,
      { status: update.status, adminResponse: adminResponse || null },
      { new: true, runValidators: true },
    ).select("-userEmail -__v");

    if (!complaint) {
      return NextResponse.json(
        { message: "Réclamation introuvable." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      id: complaint._id.toString(),
      status: complaint.status,
      adminResponse: complaint.adminResponse,
      updatedAt: complaint.updatedAt,
    });
  } catch (error) {
    console.error("Admin complaint update error:", error);
    return NextResponse.json(
      { message: "Impossible de mettre à jour la réclamation." },
      { status: 500 },
    );
  }
}
