import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { getAuthenticatedUserEmail } from "@/lib/session";
import { getTunisiaToday, parseDateOnly } from "@/lib/tunisia-dates";
import {
  getMinimumRentalYear,
  isVehicleEligibleForRental,
} from "@/lib/vehicle-validation";
import RentalRequest, {
  type RentalRequestStatus,
} from "@/models/RentalRequest";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

function serializeRequest(
  request: {
    _id: mongoose.Types.ObjectId;
    vehicleId: mongoose.Types.ObjectId;
    renterEmail: string;
    sellerEmail: string;
    vehicleMake: string;
    vehicleModel: string;
    vehicleLocation: string;
    vehicleImageUrl: string;
    startDate: Date;
    endDate: Date;
    nights: number;
    dailyRentalPrice: number;
    totalPrice: number;
    status: RentalRequestStatus;
    createdAt: Date;
  },
  userEmail: string,
) {
  const isSeller = request.sellerEmail === userEmail;
  return {
    id: request._id.toString(),
    vehicleId: request.vehicleId.toString(),
    vehicleMake: request.vehicleMake,
    vehicleModel: request.vehicleModel,
    vehicleLocation: request.vehicleLocation,
    vehicleImageUrl: request.vehicleImageUrl,
    startDate: request.startDate.toISOString().slice(0, 10),
    endDate: request.endDate.toISOString().slice(0, 10),
    nights: request.nights,
    dailyRentalPrice: request.dailyRentalPrice,
    totalPrice: request.totalPrice,
    status: request.status,
    createdAt: request.createdAt,
    role: isSeller ? "seller" : "renter",
    counterpartyEmail: isSeller ? request.renterEmail : request.sellerEmail,
  };
}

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
    const requests = await RentalRequest.find({
      $or: [{ renterEmail: userEmail }, { sellerEmail: userEmail }],
    })
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(
      requests.map((request) => serializeRequest(request, userEmail)),
    );
  } catch (error) {
    console.error("Rental request fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger vos demandes de location." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const renterEmail = await getAuthenticatedUserEmail();
  if (!renterEmail) {
    return NextResponse.json(
      { message: "Connectez-vous pour demander cette location." },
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
      { message: "Les informations de location sont invalides." },
      { status: 400 },
    );
  }

  const input = body as Record<string, unknown>;
  const vehicleId =
    typeof input.vehicleId === "string" ? input.vehicleId : "";
  const startDate = parseDateOnly(input.startDate);
  const endDate = parseDateOnly(input.endDate);
  const today = getTunisiaToday();

  if (!mongoose.isValidObjectId(vehicleId)) {
    return NextResponse.json(
      { message: "Identifiant de véhicule invalide." },
      { status: 400 },
    );
  }
  if (!startDate || !endDate || !today) {
    return NextResponse.json(
      { message: "Veuillez choisir des dates de location valides." },
      { status: 400 },
    );
  }
  if (startDate < today || endDate <= startDate) {
    return NextResponse.json(
      { message: "La date de départ ou de retour est invalide." },
      { status: 400 },
    );
  }

  const nights = (endDate.getTime() - startDate.getTime()) / 86_400_000;

  try {
    await connectDB();
    const vehicle = await Vehicle.findOne({
      _id: vehicleId,
      moderationStatus: { $nin: ["hidden", "pending"] },
      listingType: { $in: ["rent", "sale_and_rent"] },
      dailyRentalPrice: { $gt: 0 },
    }).lean();

    if (!vehicle) {
      return NextResponse.json(
        { message: "Cette annonce n’est pas disponible à la location." },
        { status: 404 },
      );
    }
    if (!isVehicleEligibleForRental(vehicle.year)) {
      return NextResponse.json(
        {
          message:
            "La location est réservée aux véhicules âgés de cinq ans ou moins. Cette annonce est uniquement disponible à la vente.",
        },
        { status: 409 },
      );
    }
    if (vehicle.sellerEmail === renterEmail) {
      return NextResponse.json(
        { message: "Vous ne pouvez pas demander la location de votre annonce." },
        { status: 400 },
      );
    }

    const hasConfirmedConflict = await Vehicle.exists({
      _id: vehicle._id,
      rentalReservations: {
        $elemMatch: {
          startDate: { $lt: endDate },
          endDate: { $gt: startDate },
        },
      },
    });
    if (hasConfirmedConflict) {
      return NextResponse.json(
        { message: "Ces dates chevauchent une location déjà confirmée." },
        { status: 409 },
      );
    }

    const totalPrice = vehicle.dailyRentalPrice * nights;
    if (!Number.isSafeInteger(totalPrice) || totalPrice < 1) {
      return NextResponse.json(
        { message: "Le montant total de cette location est invalide." },
        { status: 400 },
      );
    }

    const rentalRequest = await RentalRequest.create({
      vehicleId: vehicle._id,
      renterEmail,
      sellerEmail: vehicle.sellerEmail,
      vehicleMake: vehicle.make,
      vehicleModel: vehicle.model,
      vehicleLocation: vehicle.location,
      vehicleImageUrl: vehicle.imageUrl ?? "",
      startDate,
      endDate,
      nights,
      dailyRentalPrice: vehicle.dailyRentalPrice,
      totalPrice,
      status: "pending",
    });

    return NextResponse.json(
      {
        message: "Votre demande a été envoyée au vendeur.",
        request: serializeRequest(rentalRequest.toObject(), renterEmail),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Rental request creation error:", error);
    return NextResponse.json(
      { message: "Impossible d’envoyer la demande de location." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const sellerEmail = await getAuthenticatedUserEmail();
  if (!sellerEmail) {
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
      { message: "La décision de location est invalide." },
      { status: 400 },
    );
  }
  const input = body as Record<string, unknown>;
  const id = typeof input.id === "string" ? input.id : "";
  const status = input.status;
  if (
    !mongoose.isValidObjectId(id) ||
    (status !== "confirmed" && status !== "rejected")
  ) {
    return NextResponse.json(
      { message: "La demande ou la décision est invalide." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const rentalRequest = await RentalRequest.findOne({
      _id: id,
      sellerEmail,
    });
    if (!rentalRequest) {
      return NextResponse.json(
        { message: "Demande de location introuvable." },
        { status: 404 },
      );
    }
    if (rentalRequest.status !== "pending") {
      return NextResponse.json(
        { message: "Cette demande a déjà été traitée." },
        { status: 409 },
      );
    }

    const today = getTunisiaToday();
    if (!today) {
      return NextResponse.json(
        { message: "Impossible de déterminer la date actuelle." },
        { status: 500 },
      );
    }

    if (status === "confirmed") {
      if (rentalRequest.startDate < today) {
        return NextResponse.json(
          { message: "La période demandée est déjà commencée ou passée." },
          { status: 409 },
        );
      }
      const reservation = await Vehicle.findOneAndUpdate(
        {
          _id: rentalRequest.vehicleId,
          sellerEmail,
          moderationStatus: { $nin: ["hidden", "pending"] },
          listingType: { $in: ["rent", "sale_and_rent"] },
          year: { $gte: getMinimumRentalYear() },
          rentalReservations: {
            $not: {
              $elemMatch: {
                bookingId: { $ne: rentalRequest._id },
                startDate: { $lt: rentalRequest.endDate },
                endDate: { $gt: rentalRequest.startDate },
              },
            },
          },
        },
        {
          $addToSet: {
            rentalReservations: {
              bookingId: rentalRequest._id,
              startDate: rentalRequest.startDate,
              endDate: rentalRequest.endDate,
            },
          },
        },
        { new: true },
      );
      if (!reservation) {
        const vehicle = await Vehicle.findOne({
          _id: rentalRequest.vehicleId,
          sellerEmail,
        })
          .select("year listingType moderationStatus")
          .lean();
        if (
          !vehicle ||
          vehicle.moderationStatus === "hidden" ||
          vehicle.moderationStatus === "pending" ||
          !isVehicleEligibleForRental(vehicle.year) ||
          !["rent", "sale_and_rent"].includes(vehicle.listingType)
        ) {
          return NextResponse.json(
            {
              message:
                "Cette annonce ne peut plus être confirmée à la location : vérifiez son statut et sa limite d’âge de cinq ans.",
            },
            { status: 409 },
          );
        }
        return NextResponse.json(
          { message: "Ces dates chevauchent une location déjà confirmée." },
          { status: 409 },
        );
      }
    }

    const updatedRequest = await RentalRequest.findOneAndUpdate(
      { _id: rentalRequest._id, sellerEmail, status: "pending" },
      { $set: { status } },
      { new: true, runValidators: true },
    );
    if (!updatedRequest) {
      const currentRequest = await RentalRequest.findById(rentalRequest._id);
      if (status === "confirmed" && currentRequest?.status !== "confirmed") {
        await Vehicle.updateOne(
          { _id: rentalRequest.vehicleId },
          { $pull: { rentalReservations: { bookingId: rentalRequest._id } } },
        );
      }
      return NextResponse.json(
        { message: "Cette demande a déjà été traitée." },
        { status: 409 },
      );
    }

    if (status === "rejected") {
      await Vehicle.updateOne(
        { _id: rentalRequest.vehicleId },
        { $pull: { rentalReservations: { bookingId: rentalRequest._id } } },
      );
    }

    return NextResponse.json({
      message:
        status === "confirmed"
          ? "La location a été confirmée."
          : "La demande a été refusée.",
      request: serializeRequest(updatedRequest.toObject(), sellerEmail),
    });
  } catch (error) {
    console.error("Rental request decision error:", error);
    return NextResponse.json(
      { message: "Impossible de traiter cette demande de location." },
      { status: 500 },
    );
  }
}
