import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { getAuthenticatedUserEmail } from "@/lib/session";
import Favorite from "@/models/Favorite";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ vehicleId: string }> };

export async function DELETE(
  _request: Request,
  context: RouteContext,
) {
  const userEmail = await getAuthenticatedUserEmail();

  if (!userEmail) {
    return NextResponse.json(
      { message: "Authentification requise." },
      { status: 401 },
    );
  }

  const { vehicleId } = await context.params;
  if (!mongoose.isValidObjectId(vehicleId)) {
    return NextResponse.json(
      { message: "Identifiant de véhicule invalide." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    await Favorite.findOneAndDelete({ userEmail, vehicleId });
    return NextResponse.json({ message: "Véhicule retiré des favoris." });
  } catch (error) {
    console.error("Favorite deletion error:", error);
    return NextResponse.json(
      { message: "Impossible de retirer ce véhicule des favoris." },
      { status: 500 },
    );
  }
}
