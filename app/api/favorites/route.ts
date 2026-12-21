import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { getAuthenticatedUserEmail } from "@/lib/session";
import Favorite from "@/models/Favorite";
import { getEffectiveVehicleOffer } from "@/lib/vehicle-validation";
import Vehicle from "@/models/Vehicle";
import {
  getDemoVehicleImageUrl,
  retiredDemoKeys,
} from "@/lib/demo-vehicles";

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
    const favorites = await Favorite.find({ userEmail })
      .sort({ createdAt: -1 })
      .lean();
    const vehicles = await Vehicle.find({
      _id: { $in: favorites.map((favorite) => favorite.vehicleId) },
      moderationStatus: { $nin: ["hidden", "pending"] },
      demoKey: { $nin: [...retiredDemoKeys] },
    })
      .select(
      "make model year mileage fuel transmission listingType price dailyRentalPrice location description imageUrl demoKey createdAt",
      )
      .lean();
    const vehiclesById = new Map(
      vehicles.map((vehicle) => [vehicle._id.toString(), vehicle]),
    );

    return NextResponse.json(
      favorites.flatMap((favorite) => {
        const vehicle = vehiclesById.get(favorite.vehicleId.toString());
        if (!vehicle) return [];

        return [
          {
            id: vehicle._id.toString(),
            make: vehicle.make,
            model: vehicle.model,
            year: vehicle.year,
            mileage: vehicle.mileage,
            fuel: vehicle.fuel,
            transmission: vehicle.transmission,
            ...getEffectiveVehicleOffer(vehicle),
            price: vehicle.price ?? null,
            location: vehicle.location,
            description: vehicle.description,
            imageUrl: getDemoVehicleImageUrl(
              vehicle.demoKey,
              vehicle.imageUrl,
            ),
            demoKey: vehicle.demoKey,
            createdAt: vehicle.createdAt,
            favoritedAt: favorite.createdAt,
          },
        ];
      }),
    );
  } catch (error) {
    console.error("Favorite listing fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger vos favoris." },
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

  const vehicleId =
    body &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    "vehicleId" in body &&
    typeof body.vehicleId === "string"
      ? body.vehicleId
      : null;

  if (!vehicleId || !mongoose.isValidObjectId(vehicleId)) {
    return NextResponse.json(
      { message: "Identifiant de véhicule invalide." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const vehicleExists = await Vehicle.exists({
      _id: vehicleId,
      moderationStatus: { $nin: ["hidden", "pending"] },
    });

    if (!vehicleExists) {
      return NextResponse.json(
        { message: "Véhicule introuvable." },
        { status: 404 },
      );
    }

    await Favorite.updateOne(
      { userEmail, vehicleId },
      { $setOnInsert: { userEmail, vehicleId } },
      { upsert: true },
    );

    return NextResponse.json({ message: "Véhicule ajouté aux favoris." });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return NextResponse.json({ message: "Véhicule déjà dans vos favoris." });
    }

    console.error("Favorite creation error:", error);
    return NextResponse.json(
      { message: "Impossible d’ajouter ce véhicule aux favoris." },
      { status: 500 },
    );
  }
}
