import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import connectDB from "@/lib/db";
import { getAuthenticatedUserEmail } from "@/lib/session";
import User from "@/models/User";

export const runtime = "nodejs";

const editableFields = new Set([
  "name",
  "phone",
  "city",
  "currentPassword",
  "newPassword",
  "confirmPassword",
]);

const phonePattern = /^(?=(?:\D*\d){5})\+?[\d\s().-]{5,25}$/;

export async function GET() {
  const email = await getAuthenticatedUserEmail();
  if (!email) {
    return NextResponse.json(
      { message: "Authentification requise." },
      { status: 401 },
    );
  }

  try {
    await connectDB();
    const user = await User.findOne({ email })
      .select("name email phone city")
      .lean();

    if (!user) {
      return NextResponse.json(
        { message: "Ce compte est introuvable." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      name: user.name,
      email: user.email,
      phone: user.phone ?? "",
      city: user.city ?? "",
    });
  } catch (error) {
    console.error("Profile fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger votre profil." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const email = await getAuthenticatedUserEmail();
  if (!email) {
    return NextResponse.json(
      { message: "Authentification requise." },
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
      { message: "Les informations du profil sont invalides." },
      { status: 400 },
    );
  }

  const profile = body as Record<string, unknown>;
  if (Object.keys(profile).some((key) => !editableFields.has(key))) {
    return NextResponse.json(
      { message: "Certains champs du profil ne sont pas modifiables." },
      { status: 400 },
    );
  }

  const name = typeof profile.name === "string" ? profile.name.trim() : "";
  const phone = typeof profile.phone === "string" ? profile.phone.trim() : "";
  const city = typeof profile.city === "string" ? profile.city.trim() : "";

  if (
    !name ||
    name.length > 80 ||
    typeof profile.name !== "string" ||
    typeof profile.phone !== "string" ||
    typeof profile.city !== "string"
  ) {
    return NextResponse.json(
      { message: "Le nom, le téléphone ou la ville est invalide." },
      { status: 400 },
    );
  }

  if (
    phone.length > 25 ||
    (phone.length > 0 && !phonePattern.test(phone)) ||
    city.length > 80
  ) {
    return NextResponse.json(
      { message: "Vérifiez le format du téléphone et de la ville." },
      { status: 400 },
    );
  }

  const passwordFields = [
    profile.currentPassword,
    profile.newPassword,
    profile.confirmPassword,
  ];
  const passwordChangeRequested = passwordFields.some(
    (value) => typeof value === "string" && value.length > 0,
  );
  const validPasswordFields = passwordFields.every(
    (value) => typeof value === "string" && value.length > 0,
  );

  if (passwordChangeRequested && !validPasswordFields) {
    return NextResponse.json(
      { message: "Renseignez les trois champs pour changer le mot de passe." },
      { status: 400 },
    );
  }

  if (passwordChangeRequested) {
    const newPassword = profile.newPassword as string;
    if (newPassword.length < 6) {
      return NextResponse.json(
        { message: "Le nouveau mot de passe doit contenir au moins 6 caractères." },
        { status: 400 },
      );
    }
    if (newPassword !== profile.confirmPassword) {
      return NextResponse.json(
        { message: "La confirmation du mot de passe ne correspond pas." },
        { status: 400 },
      );
    }
  }

  try {
    await connectDB();
    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return NextResponse.json(
        { message: "Ce compte est introuvable." },
        { status: 404 },
      );
    }

    if (passwordChangeRequested) {
      const currentPassword = profile.currentPassword as string;
      const passwordIsValid = await bcrypt.compare(
        currentPassword,
        user.password,
      );
      if (!passwordIsValid) {
        return NextResponse.json(
          { message: "Le mot de passe actuel est incorrect." },
          { status: 400 },
        );
      }

      user.password = await bcrypt.hash(profile.newPassword as string, 10);
    }

    user.name = name;
    user.phone = phone;
    user.city = city;
    await user.save();

    return NextResponse.json({
      name: user.name,
      email: user.email,
      phone: user.phone,
      city: user.city,
    });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json(
      { message: "Impossible de mettre à jour votre profil." },
      { status: 500 },
    );
  }
}
