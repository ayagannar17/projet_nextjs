import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/db";
import PurchaseRequest from "@/models/PurchaseRequest";
import Review from "@/models/Review";
import RentalRequest from "@/models/RentalRequest";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

async function canReviewVehicle(vehicleId: string, userEmail: string) {
  const [acceptedPurchase, confirmedRental] = await Promise.all([
    PurchaseRequest.exists({
      vehicleId,
      buyerEmail: userEmail,
      status: "accepted",
    }),
    RentalRequest.exists({
      vehicleId,
      renterEmail: userEmail,
      status: "confirmed",
    }),
  ]);
  return Boolean(acceptedPurchase || confirmedRental);
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { message: "Identifiant de véhicule invalide." },
      { status: 400 },
    );
  }

  const session = await getServerSession(authOptions);
  const userEmail = session?.user?.email?.trim().toLowerCase();

  try {
    await connectDB();
    const [vehicle, hasApprovedTransaction] = await Promise.all([
      Vehicle.findById(id).select("sellerEmail demoKey moderationStatus").lean(),
      userEmail ? canReviewVehicle(id, userEmail) : Promise.resolve(false),
    ]);
    if (!vehicle) {
      return NextResponse.json(
        { message: "Véhicule introuvable." },
        { status: 404 },
      );
    }
    const isVisible =
      vehicle.moderationStatus !== "hidden" &&
      vehicle.moderationStatus !== "pending";
    if (!isVisible && !hasApprovedTransaction) {
      return NextResponse.json(
        { message: "Véhicule introuvable." },
        { status: 404 },
      );
    }
    const isSeller = Boolean(
      userEmail &&
        !vehicle.demoKey &&
        vehicle.sellerEmail.toLowerCase() === userEmail,
    );
    const canReview = Boolean(
      userEmail && !isSeller && hasApprovedTransaction,
    );

    const reviews = await Review.find({ vehicleId: id })
      .select("-__v")
      .sort({ createdAt: -1 })
      .lean();
    const total = reviews.length;
    const averageRating =
      total === 0
        ? 0
        : Math.round(
            (reviews.reduce((sum, review) => sum + review.rating, 0) / total) *
              10,
          ) / 10;

    return NextResponse.json({
      averageRating,
      total,
      canReview,
      reviews: reviews.map(
        ({ _id, userEmail: reviewerEmail, ...review }) => ({
          ...review,
          id: _id.toString(),
          isMine: Boolean(userEmail && userEmail === reviewerEmail),
        }),
      ),
    });
  } catch (error) {
    console.error("Vehicle reviews fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger les avis." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);
  const userEmail = session?.user?.email?.trim().toLowerCase();
  const userName = session?.user?.name?.trim() || "Membre AutoMarché";

  if (!userEmail) {
    return NextResponse.json(
      { message: "Connectez-vous pour publier un avis." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { message: "Identifiant de véhicule invalide." },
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

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { message: "Les informations de l’avis sont invalides." },
      { status: 400 },
    );
  }

  const reviewBody = body as Record<string, unknown>;
  const rating = reviewBody.rating;
  const comment =
    typeof reviewBody.comment === "string" ? reviewBody.comment.trim() : "";

  if (
    typeof rating !== "number" ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    return NextResponse.json(
      { message: "La note doit être comprise entre 1 et 5." },
      { status: 400 },
    );
  }
  if (comment.length < 10 || comment.length > 1000) {
    return NextResponse.json(
      { message: "Le commentaire doit contenir entre 10 et 1 000 caractères." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const [vehicle, hasApprovedTransaction] = await Promise.all([
      Vehicle.findById(id)
        .select("sellerEmail demoKey moderationStatus")
        .lean(),
      canReviewVehicle(id, userEmail),
    ]);

    if (!vehicle) {
      return NextResponse.json(
        { message: "Véhicule introuvable." },
        { status: 404 },
      );
    }
    const isVisible =
      vehicle.moderationStatus !== "hidden" &&
      vehicle.moderationStatus !== "pending";
    if (!isVisible && !hasApprovedTransaction) {
      return NextResponse.json(
        { message: "Véhicule introuvable." },
        { status: 404 },
      );
    }
    if (!vehicle.demoKey && vehicle.sellerEmail.toLowerCase() === userEmail) {
      return NextResponse.json(
        { message: "Vous ne pouvez pas noter votre propre annonce." },
        { status: 403 },
      );
    }
    if (!hasApprovedTransaction) {
      return NextResponse.json(
        {
          message:
            "Vous pourrez publier un avis après l’acceptation de votre demande d’achat ou de location.",
        },
        { status: 403 },
      );
    }

    await Review.findOneAndUpdate(
      { vehicleId: id, userEmail },
      {
        $set: {
          userName,
          rating,
          comment,
        },
        $setOnInsert: { vehicleId: id, userEmail },
      },
      { upsert: true, new: true, runValidators: true },
    );

    return NextResponse.json({ message: "Votre avis a été enregistré." });
  } catch (error) {
    console.error("Vehicle review save error:", error);
    return NextResponse.json(
      { message: "Impossible d’enregistrer votre avis." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);
  const userEmail = session?.user?.email?.trim().toLowerCase();

  if (!userEmail) {
    return NextResponse.json(
      { message: "Connectez-vous pour gérer votre avis." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { message: "Identifiant de véhicule invalide." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    if (!(await canReviewVehicle(id, userEmail))) {
      return NextResponse.json(
        {
          message:
            "Seul un acheteur ou locataire dont la demande a été acceptée peut gérer son avis.",
        },
        { status: 403 },
      );
    }
    const review = await Review.findOneAndDelete({ vehicleId: id, userEmail });

    if (!review) {
      return NextResponse.json(
        { message: "Votre avis est introuvable." },
        { status: 404 },
      );
    }

    return NextResponse.json({ message: "Votre avis a été supprimé." });
  } catch (error) {
    console.error("Vehicle review deletion error:", error);
    return NextResponse.json(
      { message: "Impossible de supprimer votre avis." },
      { status: 500 },
    );
  }
}
