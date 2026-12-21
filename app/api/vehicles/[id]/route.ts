import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { getAuthenticatedUserEmail } from "@/lib/session";
import {
  isVehicleEligibleForRental,
  parseVehicleInput,
} from "@/lib/vehicle-validation";
import { getTunisiaToday } from "@/lib/tunisia-dates";
import { isVehicleModerationStatus } from "@/lib/vehicle-moderation";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const sellerEmail = await getAuthenticatedUserEmail();

  if (!sellerEmail) {
    return NextResponse.json(
      { message: "Authentification requise." },
      { status: 401 },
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

  const result = parseVehicleInput(body);
  if (!result.success) {
    return NextResponse.json({ message: result.message }, { status: 400 });
  }

  try {
    await connectDB();
    const today = getTunisiaToday();
    if (!today) {
      return NextResponse.json(
        { message: "Impossible de déterminer la date actuelle." },
        { status: 500 },
      );
    }
    if (
      result.data.listingType === "sale" &&
      isVehicleEligibleForRental(result.data.year)
    ) {
      const hasActiveRental = await Vehicle.exists({
        _id: id,
        sellerEmail,
        rentalReservations: {
          $elemMatch: { endDate: { $gte: today } },
        },
      });
      if (hasActiveRental) {
        return NextResponse.json(
          {
            message:
              "Cette annonce ne peut pas être retirée de la location avant la fin des réservations confirmées.",
          },
          { status: 409 },
        );
      }
    }
    const vehicle = await Vehicle.findOneAndUpdate(
      {
        _id: id,
        sellerEmail,
        soldByPurchaseRequestId: { $exists: false },
      },
      { ...result.data, moderationStatus: "pending" },
      { new: true, runValidators: true },
    ).select("-sellerEmail");

    if (!vehicle) {
      const soldVehicle = await Vehicle.exists({
        _id: id,
        sellerEmail,
        soldByPurchaseRequestId: { $exists: true },
      });
      if (soldVehicle) {
        return NextResponse.json(
          { message: "Cette annonce a déjà été vendue et ne peut plus être modifiée." },
          { status: 409 },
        );
      }
      return NextResponse.json(
        { message: "Annonce introuvable." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      id: vehicle._id.toString(),
      make: vehicle.make,
      model: vehicle.model,
      year: vehicle.year,
      mileage: vehicle.mileage,
      fuel: vehicle.fuel,
      transmission: vehicle.transmission,
      listingType: vehicle.listingType ?? "sale",
      price: vehicle.price ?? null,
      dailyRentalPrice: vehicle.dailyRentalPrice ?? null,
      location: vehicle.location,
      description: vehicle.description,
      imageUrl: vehicle.imageUrl ?? "",
      moderationStatus: isVehicleModerationStatus(vehicle.moderationStatus)
        ? vehicle.moderationStatus
        : "pending",
      createdAt: vehicle.createdAt,
    });
  } catch (error) {
    console.error("Vehicle listing update error:", error);
    return NextResponse.json(
      { message: "Impossible de modifier cette annonce." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const sellerEmail = await getAuthenticatedUserEmail();

  if (!sellerEmail) {
    return NextResponse.json(
      { message: "Authentification requise." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { message: "Identifiant d’annonce invalide." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const today = getTunisiaToday();
    if (!today) {
      return NextResponse.json(
        { message: "Impossible de déterminer la date actuelle." },
        { status: 500 },
      );
    }
    const vehicle = await Vehicle.findOneAndDelete({
      _id: id,
      sellerEmail,
      soldByPurchaseRequestId: { $exists: false },
      rentalReservations: {
        $not: { $elemMatch: { endDate: { $gte: today } } },
      },
    });

    if (!vehicle) {
      const stillOwned = await Vehicle.exists({ _id: id, sellerEmail });
      if (stillOwned) {
        const soldVehicle = await Vehicle.exists({
          _id: id,
          sellerEmail,
          soldByPurchaseRequestId: { $exists: true },
        });
        if (soldVehicle) {
          return NextResponse.json(
            { message: "Cette annonce a déjà été vendue et ne peut plus être supprimée." },
            { status: 409 },
          );
        }
        return NextResponse.json(
          {
            message:
              "Cette annonce ne peut pas être supprimée avant la fin des locations confirmées.",
          },
          { status: 409 },
        );
      }
      return NextResponse.json(
        { message: "Annonce introuvable." },
        { status: 404 },
      );
    }

    return NextResponse.json({ message: "Annonce supprimée." });
  } catch (error) {
    console.error("Vehicle listing deletion error:", error);
    return NextResponse.json(
      { message: "Impossible de supprimer cette annonce." },
      { status: 500 },
    );
  }
}
