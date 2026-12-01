import bcrypt from "bcryptjs";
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
      .select("name email phone city createdAt status")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(
      users.map(({ _id, name, email, phone, city, createdAt, status }) => ({
        id: _id.toString(),
        name,
        email,
        phone: phone ?? "",
        city: city ?? "",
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

export async function POST(request: Request) {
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
      { message: "Les informations du compte sont invalides." },
      { status: 400 },
    );
  }

  const input = body as Record<string, unknown>;
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email =
    typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";

  if (
    !name ||
    name.length > 80 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 6
  ) {
    return NextResponse.json(
      {
        message:
          "Vérifiez le nom, l’adresse e-mail et le mot de passe initial (6 caractères minimum).",
      },
      { status: 400 },
    );
  }
  if (isAdminEmail(email)) {
    return NextResponse.json(
      { message: "Les comptes administrateurs ne peuvent pas être créés ici." },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      status: "active",
    });

    return NextResponse.json(
      {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        phone: user.phone ?? "",
        city: user.city ?? "",
        createdAt: user.createdAt,
        status: user.status,
        isAdmin: false,
      },
      { status: 201 },
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return NextResponse.json(
        { message: "Un compte utilise déjà cette adresse e-mail." },
        { status: 409 },
      );
    }

    console.error("Admin user creation error:", error);
    return NextResponse.json(
      { message: "Impossible de créer ce compte." },
      { status: 500 },
    );
  }
}
