import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { getAuthenticatedUserEmail } from "@/lib/session";
import { getEffectiveVehicleOffer } from "@/lib/vehicle-validation";
import PurchaseRequest from "@/models/PurchaseRequest";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

export async function GET() {
  const buyerEmail = await getAuthenticatedUserEmail();
  if (!buyerEmail) {
    return NextResponse.json(
      { message: "Authentification requise." },
      { status: 401 },
    );
  }

  try {
    await connectDB();
    const requests = await PurchaseRequest.find({ buyerEmail })
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json(
      requests.map((request) => ({
        vehicleMake: request.vehicleMake,
        vehicleModel: request.vehicleModel,
        vehicleLocation: request.vehicleLocation,
        vehicleImageUrl: request.vehicleImageUrl,
        price: request.price,
        status: request.status,
        etat: request.etat ?? (request.status === "accepted" ? 1 : 0),
        createdAt: request.createdAt,
        vehicleId: request.vehicleId.toString(),
        id: request._id.toString(),
      })),
    );
  } catch (error) {
    console.error("Purchase request fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger vos demandes d’achat." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const buyerEmail = await getAuthenticatedUserEmail();
  if (!buyerEmail) {
    return NextResponse.json(
      { message: "Connectez-vous pour demander l’achat de ce véhicule." },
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
      { message: "Les informations de la demande sont invalides." },
      { status: 400 },
    );
  }

  const vehicleId =
    typeof (body as Record<string, unknown>).vehicleId === "string"
      ? ((body as Record<string, unknown>).vehicleId as string)
      : "";
  if (!mongoose.isValidObjectId(vehicleId)) {
    return NextResponse.json(
      { message: "Identifiant de véhicule invalide." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const vehicle = await Vehicle.findOne({
      _id: vehicleId,
      moderationStatus: { $nin: ["hidden", "pending"] },
    }).lean();

    if (
      !vehicle ||
      !["sale", "sale_and_rent"].includes(
        getEffectiveVehicleOffer(vehicle).listingType,
      ) ||
      typeof vehicle.price !== "number" ||
      vehicle.price < 1
    ) {
      return NextResponse.json(
        { message: "Cette annonce n’est pas disponible à l’achat." },
        { status: 404 },
      );
    }
    if (vehicle.soldByPurchaseRequestId) {
      return NextResponse.json(
        { message: "Ce véhicule a été vendu et n’accepte plus de demandes." },
        { status: 409 },
      );
    }
    if (!vehicle.demoKey && vehicle.sellerEmail.toLowerCase() === buyerEmail) {
      return NextResponse.json(
        { message: "Vous ne pouvez pas acheter votre propre annonce." },
        { status: 400 },
      );
    }

    const existingRequest = await PurchaseRequest.findOne({
      vehicleId: vehicle._id,
      buyerEmail,
      status: { $in: ["pending", "accepted"] },
    }).lean();
    if (existingRequest) {
      return NextResponse.json(
        {
          message:
            existingRequest.status === "accepted"
              ? "Votre demande d’achat a déjà été acceptée."
              : "Vous avez déjà une demande d’achat en attente.",
        },
        { status: 409 },
      );
    }

    const purchaseRequest = await PurchaseRequest.create({
      vehicleId: vehicle._id,
      buyerEmail,
      sellerEmail: vehicle.sellerEmail,
      vehicleMake: vehicle.make,
      vehicleModel: vehicle.model,
      vehicleLocation: vehicle.location,
      vehicleImageUrl: vehicle.imageUrl ?? "",
      price: vehicle.price,
      status: "pending",
    });

    return NextResponse.json(
      {
        message: "Votre demande d’achat a été envoyée à l’administration.",
        requestId: purchaseRequest._id.toString(),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Purchase request creation error:", error);
    return NextResponse.json(
      { message: "Impossible d’envoyer la demande d’achat." },
      { status: 500 },
    );
  }
}
