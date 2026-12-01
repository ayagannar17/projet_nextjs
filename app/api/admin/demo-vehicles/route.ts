import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import connectDB from "@/lib/db";
import { demoVehicles, retiredDemoKeys } from "@/lib/demo-vehicles";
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
      demoKey: { $in: managedDemoKeys },
    })
      .select("_id sellerEmail demoKey rentalReservations")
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
        vehiclesWithRentalHistory.has(vehicle._id.toString()),
    );
    const protectedIds = new Set(
      protectedVehicles.map((vehicle) => vehicle._id.toString()),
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

    const removableIds = existingDemoVehicles
      .filter((vehicle) => !protectedIds.has(vehicle._id.toString()))
      .filter(
        (vehicle) =>
          !(
            vehicle.sellerEmail === canonicalSellerEmail &&
            currentDemoKeys.includes(vehicle.demoKey)
          ),
      )
      .map(({ _id }) => _id);
    const deleteResult = removableIds.length
      ? await Vehicle.deleteMany({ _id: { $in: removableIds } })
      : { deletedCount: 0 };

    const protectedRetiredIds = protectedVehicles
      .filter((vehicle) => retiredDemoKeys.includes(vehicle.demoKey))
      .map(({ _id }) => _id);
    if (protectedRetiredIds.length > 0) {
      await Vehicle.updateMany(
        { _id: { $in: protectedRetiredIds } },
        { $set: { moderationStatus: "hidden" } },
      );
    }
    const protectedElsewhereIds = protectedVehicles
      .filter(
        (vehicle) =>
          vehicle.sellerEmail !== canonicalSellerEmail &&
          !retiredDemoKeys.includes(vehicle.demoKey),
      )
      .map(({ _id }) => _id);
    if (protectedElsewhereIds.length > 0) {
      await Vehicle.updateMany(
        { _id: { $in: protectedElsewhereIds } },
        { $set: { moderationStatus: "hidden" } },
      );
    }

    const totalCurrentExamples = demoVehicles.length;
    const protectedCount = protectedVehicles.length;
    return NextResponse.json({
      message:
        protectedCount > 0
          ? `${deleteResult.deletedCount} anciennes annonces d’exemple supprimées. ${totalCurrentExamples - protectedCurrentKeys.size} nouvelles annonces installées. ${protectedCount} annonce(s) liées à des locations ou à leur historique ont été conservées; les anciennes sont masquées.`
          : `${deleteResult.deletedCount} anciennes annonces d’exemple supprimées et ${totalCurrentExamples} nouvelles annonces installées.`,
      deleted: deleteResult.deletedCount,
      installed: totalCurrentExamples - protectedCurrentKeys.size,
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
