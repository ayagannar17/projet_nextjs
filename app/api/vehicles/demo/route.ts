import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import {
  demoVehicles,
  LEGACY_DEMO_DESCRIPTION_MARKER,
  retiredDemoKeys,
} from "@/lib/demo-vehicles";
import { getAuthenticatedUserEmail } from "@/lib/session";
import RentalRequest from "@/models/RentalRequest";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";
const normalizedLegacyDemoMarker =
  LEGACY_DEMO_DESCRIPTION_MARKER.toLocaleLowerCase("fr");

export async function POST() {
  const sellerEmail = await getAuthenticatedUserEmail();
  if (!sellerEmail) {
    return NextResponse.json(
      { message: "Connectez-vous pour publier les annonces d’exemple." },
      { status: 401 },
    );
  }

  try {
    await connectDB();
    const currentDemoKeys = demoVehicles.map(({ demoKey }) => demoKey);
    const managedDemoKeys = [
      ...new Set([...currentDemoKeys, ...retiredDemoKeys]),
    ];
    const existingDemoVehicles = await Vehicle.find({
      sellerEmail,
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
        "_id demoKey rentalReservations description soldByPurchaseRequestId",
      )
      .sort({ createdAt: 1, _id: 1 })
      .lean();

    const existingIds = existingDemoVehicles.map(({ _id }) => _id);
    const vehiclesWithRentalRequests = existingIds.length
      ? await RentalRequest.distinct("vehicleId", {
          vehicleId: { $in: existingIds },
        })
      : [];
    const protectedIds = new Set([
      ...existingDemoVehicles
        .filter(
          (vehicle) =>
            (vehicle.rentalReservations?.length ?? 0) > 0 ||
            Boolean(vehicle.soldByPurchaseRequestId),
        )
        .map((vehicle) => vehicle._id.toString()),
      ...vehiclesWithRentalRequests.map((vehicleId) => vehicleId.toString()),
    ]);
    const isLegacyMarked = (description: string) =>
      description.toLocaleLowerCase("fr").includes(normalizedLegacyDemoMarker);
    const protectedMarkedCurrentIds = existingDemoVehicles
      .filter(
        (vehicle) =>
          protectedIds.has(vehicle._id.toString()) &&
          currentDemoKeys.includes(vehicle.demoKey) &&
          !vehicle.soldByPurchaseRequestId &&
          isLegacyMarked(vehicle.description),
      )
      .map(({ _id }) => _id);
    if (protectedMarkedCurrentIds.length > 0) {
      await Vehicle.updateMany(
        {
          _id: { $in: protectedMarkedCurrentIds },
          soldByPurchaseRequestId: { $exists: false },
        },
        { $set: { moderationStatus: "hidden" }, $unset: { demoKey: 1 } },
      );
    }
    const protectedCurrentKeys = new Set(
      existingDemoVehicles
        .filter(
          (vehicle) =>
            protectedIds.has(vehicle._id.toString()) &&
            currentDemoKeys.includes(vehicle.demoKey) &&
            (Boolean(vehicle.soldByPurchaseRequestId) ||
              !isLegacyMarked(vehicle.description)),
        )
        .map((vehicle) => vehicle.demoKey),
    );
    const vehiclesToSeed = demoVehicles.filter(
      ({ demoKey }) => !protectedCurrentKeys.has(demoKey),
    );
    const vehicles = await Promise.all(
      vehiclesToSeed.map(({ demoKey, ...vehicle }) =>
        Vehicle.findOneAndUpdate(
          { sellerEmail, demoKey },
          {
            $set: {
              ...vehicle,
              sellerEmail,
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
          sellerEmail,
          demoKey: { $in: saleOnlyDemoKeys },
          soldByPurchaseRequestId: { $exists: false },
        },
        { $set: { listingType: "sale", dailyRentalPrice: null } },
      );
    }
    const removableIds = existingDemoVehicles
      .filter((vehicle) => !protectedIds.has(vehicle._id.toString()))
      .filter((vehicle) => !currentDemoKeys.includes(vehicle.demoKey))
      .map(({ _id }) => _id);
    const deleteResult = removableIds.length
      ? await Vehicle.deleteMany({ _id: { $in: removableIds } })
      : { deletedCount: 0 };

    const protectedOldIds = existingDemoVehicles
      .filter((vehicle) => protectedIds.has(vehicle._id.toString()))
      .filter((vehicle) => !currentDemoKeys.includes(vehicle.demoKey))
      .map(({ _id }) => _id);
    if (protectedOldIds.length > 0) {
      await Vehicle.updateMany(
        { _id: { $in: protectedOldIds } },
        { $set: { moderationStatus: "hidden" } },
      );
    }

    const protectedCount =
      protectedOldIds.length + protectedMarkedCurrentIds.length;
    const installedCount = vehicles.length;
    const message =
      protectedCount > 0
        ? `${deleteResult.deletedCount} anciennes annonces d’exemple supprimées. ${installedCount} annonces récentes installées. ${protectedCount} annonce(s) avec réservation ou vente approuvée ont été conservées; les anciennes sont masquées.`
        : `${deleteResult.deletedCount} anciennes annonces d’exemple supprimées et ${installedCount} annonces récentes installées.`;

    return NextResponse.json(
      {
        message,
        count: installedCount,
        deleted: deleteResult.deletedCount,
        protected: protectedCount,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Demo vehicle creation error:", error);
    const errorName =
      typeof error === "object" && error !== null && "name" in error
        ? String(error.name)
        : "";
    const errorMessage = error instanceof Error ? error.message : "";
    const nestedCause =
      typeof error === "object" &&
      error !== null &&
      "cause" in error &&
      error.cause instanceof Error
        ? error.cause
        : null;
    const combinedErrorMessage = `${errorMessage} ${nestedCause?.message ?? ""}`;

    if (combinedErrorMessage.includes("Please define MONGODB_URI")) {
      return NextResponse.json(
        {
          message:
            "La configuration MONGODB_URI manque. Vérifiez .env.local puis redémarrez le serveur.",
        },
        { status: 503 },
      );
    }

    if (
      errorName === "MongooseServerSelectionError" ||
      errorName === "MongoNetworkError" ||
      errorName === "MongoNotConnectedError" ||
      /server selection timed out|buffering timed out|econnrefused|enotfound/i.test(
        combinedErrorMessage,
      )
    ) {
      return NextResponse.json(
        {
          message:
            "MongoDB est inaccessible. Vérifiez que le cluster Atlas est actif, que MONGODB_URI est correct et que votre adresse IP est autorisée dans Network Access.",
        },
        { status: 503 },
      );
    }

    if (errorName === "MongoParseError") {
      return NextResponse.json(
        {
          message:
            "L’adresse MONGODB_URI est invalide. Vérifiez sa syntaxe sans partager vos identifiants.",
        },
        { status: 503 },
      );
    }

    if (errorName === "StrictModeError") {
      return NextResponse.json(
        {
          message:
            "Le modèle Mongoose chargé ne correspond pas au schéma actuel. Redémarrez le serveur Next.js puis réessayez.",
        },
        { status: 500 },
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return NextResponse.json(
        {
          message:
            "Une annonce d’exemple existe déjà. Rechargez « Mes annonces » avant de réessayer.",
        },
        { status: 409 },
      );
    }

    if (errorName === "ValidationError" && error instanceof Error) {
      return NextResponse.json(
        { message: `Données d’annonce invalides : ${error.message}` },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        message: `Impossible d’ajouter les annonces d’exemple (${errorName || "erreur inconnue"}). Consultez le terminal du serveur.`,
      },
      { status: 500 },
    );
  }
}
