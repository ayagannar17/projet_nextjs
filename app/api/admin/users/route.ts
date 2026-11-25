import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import { isAdminEmail } from "@/lib/admin-emails";
import connectDB from "@/lib/db";
import { isUserStatus } from "@/lib/user-status";
import User from "@/models/User";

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
    const users = await User.find()
      .select("name email createdAt status")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(
      users.map(({ _id, name, email, createdAt, status }) => ({
        id: _id.toString(),
        name,
        email,
        createdAt,
        status: isUserStatus(status) ? status : "active",
        isAdmin: isAdminEmail(email),
      })),
    );
  } catch (error) {
    console.error("Admin user fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger les utilisateurs." },
      { status: 500 },
    );
  }
}
