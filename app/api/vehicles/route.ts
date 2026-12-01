import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import {
  getEffectiveVehicleOffer,
  parseVehicleInput,
} from "@/lib/vehicle-validation";
import { isVehicleModerationStatus } from "@/lib/vehicle-moderation";
import {
  demoVehicles,
  LEGACY_DEMO_DESCRIPTION_MARKER,
  retiredDemoKeys,
} from "@/lib/demo-vehicles";
import { getAuthenticatedUserEmail } from "@/lib/session";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

export async function GET() {
  const sellerEmail = await getAuthenticatedUserEmail();

  if (!sellerEmail) {
    return NextResponse.json(
      { message: "Authentification requise." },
      { status: 401 },
    );
  }

  try {
    await connectDB();
    const managedDemoKeys = [
      ...new Set([
        ...demoVehicles.map(({ demoKey }) => demoKey),
        ...retiredDemoKeys,
      ]),
    ];
    const vehicles = await Vehicle.find({
      sellerEmail,
      $nor: [
        {
          moderationStatus: "hidden",
          demoKey: { $in: managedDemoKeys },
        },
        {
          moderationStatus: "hidden",
          description: {
            $regex: LEGACY_DEMO_DESCRIPTION_MARKER,
            $options: "i",
          },
        },
      ],
    })
      .select("-sellerEmail -__v -rentalReservations")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(
      vehicles.map(({ _id, ...vehicle }) => ({
        ...vehicle,
        id: _id.toString(),
        ...getEffectiveVehicleOffer(vehicle),
        price: vehicle.price ?? null,
        moderationStatus: isVehicleModerationStatus(vehicle.moderationStatus)
          ? vehicle.moderationStatus
          : "visible",
      })),
    );
  } catch (error) {
    console.error("Vehicle listing fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger vos annonces." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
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

  const result = parseVehicleInput(body);
  if (!result.success) {
    return NextResponse.json({ message: result.message }, { status: 400 });
  }

  try {
    await connectDB();
    const vehicle = await Vehicle.create({
      ...result.data,
      sellerEmail,
      moderationStatus: "pending",
    });

    return NextResponse.json(
      {
        id: vehicle._id.toString(),
        ...result.data,
        moderationStatus: vehicle.moderationStatus,
        createdAt: vehicle.createdAt,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Vehicle listing creation error:", error);
    return NextResponse.json(
      { message: "Impossible de publier cette annonce." },
      { status: 500 },
    );
  }
}
