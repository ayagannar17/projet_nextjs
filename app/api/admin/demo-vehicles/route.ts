import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import connectDB from "@/lib/db";
import {
  demoVehicles,
  LEGACY_DEMO_DESCRIPTION_MARKER,
  retiredDemoKeys,
} from "@/lib/demo-vehicles";
import RentalRequest from "@/models/RentalRequest";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

export async function POST() {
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
    const currentDemoKeys = demoVehicles.map(({ demoKey }) => demoKey);
    const managedDemoKeys = [
      ...new Set([...currentDemoKeys, ...retiredDemoKeys]),
    ];
    const existingDemoVehicles = await Vehicle.find({
      $or: [
        { demoKey: { $in: managedDemoKeys } },
        {
          description: {
            $regex: LEGACY_DEMO_DESCRIPTION_MARKER,
            $options: "i",
          },
        },
      ],
    })
      .select(
        "_id sellerEmail demoKey rentalReservations description soldByPurchaseRequestId",
      )
      .sort({ createdAt: 1, _id: 1 })
      .lean();

    const sellerCounts = new Map<string, number>();
    for (const vehicle of existingDemoVehicles) {
      sellerCounts.set(
        vehicle.sellerEmail,
        (sellerCounts.get(vehicle.sellerEmail) ?? 0) + 1,
      );
    }
    const canonicalSellerEmail =
      [...sellerCounts.entries()].sort(
        ([emailA, countA], [emailB, countB]) =>
          countB - countA || emailA.localeCompare(emailB),
      )[0]?.[0] ?? access.email;

    const existingIds = existingDemoVehicles.map(({ _id }) => _id);
    const rentals = existingIds.length
      ? await RentalRequest.distinct("vehicleId", {
          vehicleId: { $in: existingIds },
        })
      : [];
    const vehiclesWithRentalHistory = new Set(
      rentals.map((vehicleId) => vehicleId.toString()),
    );
    const protectedVehicles = existingDemoVehicles.filter(
      (vehicle) =>
        (vehicle.rentalReservations?.length ?? 0) > 0 ||
        Boolean(vehicle.soldByPurchaseRequestId) ||
        vehiclesWithRentalHistory.has(vehicle._id.toString()),
    );
    const protectedCurrentKeys = new Set(
      protectedVehicles
        .filter(
          (vehicle) =>
            vehicle.sellerEmail === canonicalSellerEmail &&
            currentDemoKeys.includes(vehicle.demoKey),
        )
        .map((vehicle) => vehicle.demoKey),
    );

    const vehiclesToCreate = demoVehicles.filter(
      ({ demoKey }) => !protectedCurrentKeys.has(demoKey),
    );
    await Promise.all(
      vehiclesToCreate.map(({ demoKey, ...vehicle }) =>
        Vehicle.findOneAndUpdate(
          { sellerEmail: canonicalSellerEmail, demoKey },
          {
            $set: {
              ...vehicle,
              sellerEmail: canonicalSellerEmail,
              demoKey,
              moderationStatus: "visible",
            },
          },
          {
            new: true,
            upsert: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          },
        ),
      ),
    );
    const saleOnlyDemoKeys = demoVehicles
      .filter(({ listingType }) => listingType === "sale")
      .map(({ demoKey }) => demoKey);
    if (saleOnlyDemoKeys.length > 0) {
      await Vehicle.updateMany(
        {
          sellerEmail: canonicalSellerEmail,
          demoKey: { $in: saleOnlyDemoKeys },
          soldByPurchaseRequestId: { $exists: false },
        },
        { $set: { listingType: "sale", dailyRentalPrice: null } },
      );
    }

    const currentDemoKeySet = new Set(currentDemoKeys);
    const normalizedLegacyMarker =
      LEGACY_DEMO_DESCRIPTION_MARKER.toLocaleLowerCase("fr");
    const idsToArchive = existingDemoVehicles
      .filter((vehicle) => {
        const isCurrentDemo =
          vehicle.demoKey && currentDemoKeySet.has(vehicle.demoKey);
        const hasLegacyDescription = vehicle.description
          .toLocaleLowerCase("fr")
          .includes(normalizedLegacyMarker);
        return (
          vehicle.sellerEmail !== canonicalSellerEmail ||
          !isCurrentDemo ||
          hasLegacyDescription
        );
      })
      .map(({ _id }) => _id);
    if (idsToArchive.length > 0) {
      await Vehicle.updateMany(
        { _id: { $in: idsToArchive } },
        { $set: { moderationStatus: "hidden" } },
      );
    }

    const totalCurrentExamples = demoVehicles.length;
    const protectedCount = protectedVehicles.length;
    const installedCount = totalCurrentExamples - protectedCurrentKeys.size;
    return NextResponse.json({
      message:
        protectedCount > 0
          ? `${installedCount} annonces séparées entre vente et location ont été installées. ${idsToArchive.length} anciennes démos ou copies ont été masquées, et ${protectedCount} annonce(s) avec réservation ou vente approuvée conservées.`
          : `${installedCount} annonces séparées entre vente et location ont été installées. ${idsToArchive.length} anciennes démos ou copies ont été masquées.`,
      hidden: idsToArchive.length,
      installed: installedCount,
      protected: protectedCount,
    });
  } catch (error) {
    console.error("Admin demo vehicle refresh error:", error);
    return NextResponse.json(
      { message: "Impossible de remplacer les anciennes annonces d’exemple." },
      { status: 500 },
    );
  }
}
