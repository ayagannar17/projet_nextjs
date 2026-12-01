import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import {
  demoVehicles,
  WALLYS_DEMO_KEY,
} from "@/lib/demo-vehicles";
import { getAuthenticatedUserEmail } from "@/lib/session";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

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
    const wallysListings = await Vehicle.find({
      make: /^Wallys$/i,
      model: /^Izis$/i,
      moderationStatus: { $ne: "hidden" },
      $or: [
        { demoKey: { $exists: false } },
        { demoKey: WALLYS_DEMO_KEY },
      ],
    })
      .select("_id sellerEmail demoKey createdAt")
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    const hasExistingWallys = wallysListings.some(
      (vehicle) => !vehicle.demoKey,
    );
    const wallysDemos = wallysListings.filter(
      (vehicle) => vehicle.demoKey === WALLYS_DEMO_KEY,
    );
    const shouldSeedWallys =
      !hasExistingWallys && wallysDemos.length === 0;
    const vehiclesToSeed = shouldSeedWallys
      ? demoVehicles
      : demoVehicles.filter(({ demoKey }) => demoKey !== WALLYS_DEMO_KEY);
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
    const wallysKeeperId =
      !hasExistingWallys && wallysDemos.length > 0
        ? wallysDemos[0]._id.toString()
        : null;
    const duplicateWallysIds = wallysDemos
      .filter(
        (vehicle) =>
          vehicle.sellerEmail === sellerEmail &&
          (hasExistingWallys ||
            vehicle._id.toString() !== wallysKeeperId),
      )
      .map((vehicle) => vehicle._id);

    if (duplicateWallysIds.length > 0) {
      await Vehicle.deleteMany({
        sellerEmail,
        demoKey: WALLYS_DEMO_KEY,
        _id: { $in: duplicateWallysIds },
      });
    }

    const activeDemoKeys = demoVehicles.map(({ demoKey }) => demoKey);
    const removedOldDemos = await Vehicle.deleteMany({
      sellerEmail,
      demoKey: { $exists: true, $nin: activeDemoKeys },
    });

    const message =
      `Les annonces d’exemple ont été actualisées. ` +
      `${removedOldDemos.deletedCount} ancien(s) exemple(s) supprimé(s).` +
      (duplicateWallysIds.length > 0
        ? " Le doublon Wallys a aussi été supprimé."
        : hasExistingWallys || wallysDemos.length > 0
          ? " Un seul Wallys est conservé."
          : "");

    return NextResponse.json(
      {
        message,
        count: vehicles.length,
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
