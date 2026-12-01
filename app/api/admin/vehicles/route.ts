import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import connectDB from "@/lib/db";
import { getEffectiveVehicleOffer } from "@/lib/vehicle-validation";
import { isVehicleModerationStatus } from "@/lib/vehicle-moderation";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

export async function GET() {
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

  try {
    await connectDB();
    const vehicles = await Vehicle.find()
      .select(
        "sellerEmail make model year listingType price dailyRentalPrice location description imageUrl createdAt moderationStatus",
      )
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(
      vehicles.map(({ _id, ...vehicle }) => ({
        ...vehicle,
        id: _id.toString(),
        ...getEffectiveVehicleOffer(vehicle),
        price: vehicle.price ?? null,
        moderationStatus: isVehicleModerationStatus(
          vehicle.moderationStatus,
        )
          ? vehicle.moderationStatus
          : "visible",
      })),
    );
  } catch (error) {
    console.error("Admin vehicle fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger les annonces." },
      { status: 500 },
    );
  }
}
