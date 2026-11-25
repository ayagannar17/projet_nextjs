import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import connectDB from "@/lib/db";
import Complaint from "@/models/Complaint";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

function accessError(error: "unauthenticated" | "forbidden") {
  return NextResponse.json(
    {
      message:
        error === "unauthenticated"
          ? "Authentification requise."
          : "Accès réservé à l’administration.",
    },
    { status: error === "unauthenticated" ? 401 : 403 },
  );
}

export async function GET() {
  const access = await getAdminAccess();
  if (!access.ok) return accessError(access.error);

  try {
    await connectDB();
    const complaints = await Complaint.find()
      .select("-__v")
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
    console.error("Admin complaint fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger les réclamations." },
      { status: 500 },
    );
  }
}
