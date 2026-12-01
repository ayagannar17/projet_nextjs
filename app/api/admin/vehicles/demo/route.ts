import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import connectDB from "@/lib/db";
import { getTunisiaToday } from "@/lib/tunisia-dates";
import { demoVehicles, WALLYS_DEMO_KEY } from "@/lib/demo-vehicles";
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
            : "Action réservée à l’administration.",
      },
      { status: access.error === "unauthenticated" ? 401 : 403 },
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

    const hasRealWallys = await Vehicle.exists({
      make: /^Wallys$/i,
      model: /^Izis$/i,
      demoKey: { $exists: false },
      moderationStatus: { $nin: ["hidden", "pending"] },
    });
    const vehiclesToPublish = hasRealWallys
      ? demoVehicles.filter(({ demoKey }) => demoKey !== WALLYS_DEMO_KEY)
      : demoVehicles;
    const activeDemoKeys = vehiclesToPublish.map(({ demoKey }) => demoKey);
    let updated = 0;
    let added = 0;
    let removed = 0;
    let preservedForBookings = 0;

    for (const { demoKey, ...vehicleData } of vehiclesToPublish) {
      const existing = await Vehicle.findOne({ demoKey })
        .sort({ createdAt: 1, _id: 1 })
        .select("_id")
        .lean();

      if (existing) {
        await Vehicle.updateOne(
          { _id: existing._id },
          {
            $set: {
              ...vehicleData,
              demoKey,
              moderationStatus: "visible",
            },
          },
          { runValidators: true },
        );
        updated += 1;
      } else {
        await Vehicle.create({
          ...vehicleData,
          sellerEmail: access.email,
          demoKey,
          moderationStatus: "visible",
        });
        added += 1;
      }

      const duplicateDemos = await Vehicle.find({
        demoKey,
        _id: { $ne: existing?._id },
      })
        .select("_id")
        .lean();
      if (duplicateDemos.length > 0) {
        const duplicateIds = duplicateDemos.map(({ _id }) => _id);
        const result = await Vehicle.deleteMany({
          _id: { $in: duplicateIds },
          rentalReservations: {
            $not: { $elemMatch: { endDate: { $gte: today } } },
          },
        });
        removed += result.deletedCount;
        preservedForBookings += duplicateDemos.length - result.deletedCount;
      }
    }

    const oldDemos = await Vehicle.find({
      demoKey: { $exists: true, $nin: activeDemoKeys },
    })
      .select("_id")
      .lean();
    if (oldDemos.length > 0) {
      const oldDemoIds = oldDemos.map(({ _id }) => _id);
      const result = await Vehicle.deleteMany({
        _id: { $in: oldDemoIds },
        rentalReservations: {
          $not: { $elemMatch: { endDate: { $gte: today } } },
        },
      });
      removed += result.deletedCount;
      preservedForBookings += oldDemos.length - result.deletedCount;
    }

    const message =
      `Exemples actualisés : ${added} ajoutée(s), ${updated} mise(s) à jour, ` +
      `${removed} ancien(s) exemple(s) supprimé(s).` +
      (preservedForBookings > 0
        ? ` ${preservedForBookings} exemple(s) conservé(s) temporairement pour des locations confirmées.`
        : "") +
      (hasRealWallys
        ? " Le Wallys réel existant a été conservé sans créer de doublon."
        : "");

    return NextResponse.json(
      { message, count: added + updated },
      { status: 200 },
    );
  } catch (error) {
    console.error("Admin demo vehicle refresh error:", error);
    return NextResponse.json(
      { message: "Impossible d’actualiser les annonces d’exemple." },
      { status: 500 },
    );
  }
}
