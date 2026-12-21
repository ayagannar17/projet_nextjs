import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import connectDB from "@/lib/db";
import { isVehicleModerationStatus } from "@/lib/vehicle-moderation";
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
      { message: "Identifiant d’annonce invalide." },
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
      { message: "Les informations de modération sont invalides." },
      { status: 400 },
    );
  }

  const moderationStatus = (body as Record<string, unknown>)
    .moderationStatus;
  if (!isVehicleModerationStatus(moderationStatus)) {
    return NextResponse.json(
      { message: "Veuillez choisir un statut de modération valide." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const vehicle = await Vehicle.findByIdAndUpdate(
      {
        _id: id,
        ...(moderationStatus === "hidden"
          ? {}
          : { soldByPurchaseRequestId: { $exists: false } }),
      },
      { moderationStatus },
      { new: true, runValidators: true },
    ).select("moderationStatus");

    if (!vehicle) {
      if (moderationStatus !== "hidden") {
        const soldVehicle = await Vehicle.exists({
          _id: id,
          soldByPurchaseRequestId: { $exists: true },
        });
        if (soldVehicle) {
          return NextResponse.json(
            { message: "Une annonce vendue ne peut pas être réactivée." },
            { status: 409 },
          );
        }
      }
      return NextResponse.json(
        { message: "Annonce introuvable." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      id: vehicle._id.toString(),
      moderationStatus: vehicle.moderationStatus,
    });
  } catch (error) {
    console.error("Admin vehicle moderation error:", error);
    return NextResponse.json(
      { message: "Impossible de modifier la visibilité de l’annonce." },
      { status: 500 },
    );
  }
}
