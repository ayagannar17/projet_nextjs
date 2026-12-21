import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/db";
import { getEffectiveVehicleOffer } from "@/lib/vehicle-validation";
import PurchaseRequest from "@/models/PurchaseRequest";
import RentalRequest from "@/models/RentalRequest";
import Vehicle from "@/models/Vehicle";
import VehicleFeedback, {
  vehicleFeedbackTypes,
} from "@/models/VehicleFeedback";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);
  const userEmail = session?.user?.email?.trim().toLowerCase();
  const userName = session?.user?.name?.trim() || "Membre AutoMarché";
  if (!userEmail) {
    return NextResponse.json(
      { message: "Connectez-vous pour envoyer votre retour." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { message: "Identifiant de véhicule invalide." },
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
      { message: "Les informations du retour sont invalides." },
      { status: 400 },
    );
  }

  const input = body as Record<string, unknown>;
  const offerType = input.offerType;
  const comment = typeof input.comment === "string" ? input.comment.trim() : "";
  if (!vehicleFeedbackTypes.some((type) => type === offerType)) {
    return NextResponse.json(
      { message: "Le type de retour est invalide." },
      { status: 400 },
    );
  }
  if (comment.length < 10 || comment.length > 1000) {
    return NextResponse.json(
      { message: "Le retour doit contenir entre 10 et 1 000 caractères." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const vehicle = await Vehicle.findOne({
      _id: id,
      moderationStatus: { $nin: ["hidden", "pending"] },
    })
    .select(
      "sellerEmail demoKey listingType year dailyRentalPrice make model location",
    )
      .lean();
    if (!vehicle) {
      return NextResponse.json(
        { message: "Cette annonce n’est plus disponible." },
        { status: 404 },
      );
    }
    const effectiveOffer = getEffectiveVehicleOffer(vehicle);
    if (
      (offerType === "sale" &&
        !["sale", "sale_and_rent"].includes(effectiveOffer.listingType)) ||
      (offerType === "rent" &&
        (!["rent", "sale_and_rent"].includes(effectiveOffer.listingType) ||
          effectiveOffer.dailyRentalPrice === null ||
          effectiveOffer.dailyRentalPrice < 1))
    ) {
      return NextResponse.json(
        { message: "Ce véhicule n’est pas proposé pour ce type d’annonce." },
        { status: 404 },
      );
    }
    if (!vehicle.demoKey && vehicle.sellerEmail.toLowerCase() === userEmail) {
      return NextResponse.json(
        { message: "Vous ne pouvez pas envoyer un retour sur votre annonce." },
        { status: 403 },
      );
    }

    const [approvedPurchase, confirmedRental] = await Promise.all([
      PurchaseRequest.exists({
        vehicleId: id,
        buyerEmail: userEmail,
        status: "accepted",
      }),
      RentalRequest.exists({
        vehicleId: id,
        renterEmail: userEmail,
        status: "confirmed",
      }),
    ]);
    if (
      (offerType === "sale" && approvedPurchase) ||
      (offerType === "rent" && confirmedRental)
    ) {
      return NextResponse.json(
        {
          message:
            "Votre demande a été acceptée. Vous pouvez maintenant publier un avis public sur l’annonce.",
        },
        { status: 409 },
      );
    }

    await VehicleFeedback.findOneAndUpdate(
      { vehicleId: id, userEmail, offerType },
      {
        $set: {
          userName,
          comment,
          vehicleMake: vehicle.make,
          vehicleModel: vehicle.model,
          vehicleLocation: vehicle.location,
        },
        $setOnInsert: { vehicleId: id, userEmail, offerType },
      },
      { upsert: true, new: true, runValidators: true },
    );

    return NextResponse.json({ message: "Votre retour privé a été envoyé." });
  } catch (error) {
    console.error("Vehicle feedback save error:", error);
    return NextResponse.json(
      { message: "Impossible d’envoyer votre retour." },
      { status: 500 },
    );
  }
}
