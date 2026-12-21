import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import connectDB from "@/lib/db";
import {
  demoVehicles,
  getDemoVehicleImageUrl,
  LEGACY_DEMO_DESCRIPTION_MARKER,
  retiredDemoKeys,
} from "@/lib/demo-vehicles";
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
        "sellerEmail make model year listingType price dailyRentalPrice location description imageUrl createdAt moderationStatus demoKey",
      )
      .sort({ createdAt: -1 })
      .lean();
    const currentDemoKeys = new Set(
      demoVehicles.map(({ demoKey }) => demoKey),
    );
    const sellerCounts = new Map<string, number>();
    for (const vehicle of vehicles) {
      if (vehicle.demoKey && currentDemoKeys.has(vehicle.demoKey)) {
        sellerCounts.set(
          vehicle.sellerEmail,
          (sellerCounts.get(vehicle.sellerEmail) ?? 0) + 1,
        );
      }
    }
    const canonicalSellerEmail =
      [...sellerCounts.entries()].sort(
        ([emailA, countA], [emailB, countB]) =>
          countB - countA || emailA.localeCompare(emailB),
      )[0]?.[0] ?? null;
    const normalizedLegacyMarker =
      LEGACY_DEMO_DESCRIPTION_MARKER.toLocaleLowerCase("fr");
    const displayableVehicles = vehicles.filter((vehicle) => {
      if (
        (vehicle.demoKey && retiredDemoKeys.includes(vehicle.demoKey)) ||
        vehicle.description
          .toLocaleLowerCase("fr")
          .includes(normalizedLegacyMarker)
      ) {
        return false;
      }
      return (
        !vehicle.demoKey ||
        !currentDemoKeys.has(vehicle.demoKey) ||
        !canonicalSellerEmail ||
        vehicle.sellerEmail === canonicalSellerEmail
      );
    });

    return NextResponse.json(
      displayableVehicles.map(({ _id, ...vehicle }) => {
        const imageUrl = getDemoVehicleImageUrl(
          vehicle.demoKey,
          vehicle.imageUrl,
        );
        delete vehicle.demoKey;
        return {
          ...vehicle,
          id: _id.toString(),
          imageUrl,
          ...getEffectiveVehicleOffer(vehicle),
          price: vehicle.price ?? null,
          moderationStatus: isVehicleModerationStatus(
            vehicle.moderationStatus,
          )
            ? vehicle.moderationStatus
            : "visible",
        };
      }),
    );
  } catch (error) {
    console.error("Admin vehicle fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger les annonces." },
      { status: 500 },
    );
  }
}
