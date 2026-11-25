import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/db";
import { getAuthenticatedUserEmail } from "@/lib/session";
import { isComplaintCategory } from "@/lib/complaints";
import Complaint from "@/models/Complaint";
import Vehicle from "@/models/Vehicle";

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
    const complaints = await Complaint.find({ userEmail })
      .select("-userEmail -__v")
      .sort({ createdAt: -1 })
      .lean();
    const vehicleIds = complaints.flatMap((complaint) =>
      complaint.vehicleId ? [complaint.vehicleId] : [],
    );
    const vehicles = await Vehicle.find({ _id: { $in: vehicleIds } })
      .select("make model")
      .lean();
    const vehicleNames = new Map(
      vehicles.map((vehicle) => [
        vehicle._id.toString(),
        `${vehicle.make} ${vehicle.model}`,
      ]),
    );

    return NextResponse.json(
      complaints.map(({ _id, ...complaint }) => ({
        ...complaint,
        id: _id.toString(),
        vehicleName: complaint.vehicleId
          ? vehicleNames.get(complaint.vehicleId.toString()) || null
          : null,
      })),
    );
  } catch (error) {
    console.error("Complaint fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger vos réclamations." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  const userEmail = session?.user?.email?.trim().toLowerCase();
  const userName = session?.user?.name?.trim() || "Membre AutoMarché";

  if (!userEmail) {
    return NextResponse.json(
      { message: "Connectez-vous pour déposer une réclamation." },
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

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { message: "Les informations de la réclamation sont invalides." },
      { status: 400 },
    );
  }

  const complaintBody = body as Record<string, unknown>;
  const description =
    typeof complaintBody.description === "string"
      ? complaintBody.description.trim()
      : "";
  const vehicleId =
    complaintBody.vehicleId === null ||
    complaintBody.vehicleId === undefined ||
    complaintBody.vehicleId === ""
      ? null
      : typeof complaintBody.vehicleId === "string" &&
          mongoose.isValidObjectId(complaintBody.vehicleId)
        ? complaintBody.vehicleId
        : undefined;

  if (!isComplaintCategory(complaintBody.category)) {
    return NextResponse.json(
      { message: "Veuillez choisir une catégorie valide." },
      { status: 400 },
    );
  }
  if (description.length < 10 || description.length > 2000) {
    return NextResponse.json(
      { message: "La description doit contenir entre 10 et 2 000 caractères." },
      { status: 400 },
    );
  }
  if (vehicleId === undefined) {
    return NextResponse.json(
      { message: "Identifiant de véhicule invalide." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    if (vehicleId && !(await Vehicle.exists({ _id: vehicleId }))) {
      return NextResponse.json(
        { message: "Véhicule introuvable." },
        { status: 404 },
      );
    }

    const complaint = await Complaint.create({
      userEmail,
      userName,
      category: complaintBody.category,
      description,
      vehicleId,
    });

    return NextResponse.json(
      {
        id: complaint._id.toString(),
        status: complaint.status,
        createdAt: complaint.createdAt,
        message: "Votre réclamation a été envoyée.",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Complaint creation error:", error);
    return NextResponse.json(
      { message: "Impossible d’envoyer votre réclamation." },
      { status: 500 },
    );
  }
}
