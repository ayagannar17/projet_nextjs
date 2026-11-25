"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, ShieldCheckIcon } from "@heroicons/react/24/outline";

type Profile = {
  name: string;
  email: string;
  phone: string;
  city: string;
};

type ProfileResponse = Partial<Profile> & { message?: string };

export default function ProfileManager() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile>({
    name: "",
    email: "",
    phone: "",
    city: "",
  });
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/profile");
      const result: ProfileResponse = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Impossible de charger votre profil.");
      }
      if (
        typeof result.name !== "string" ||
        typeof result.email !== "string" ||
        typeof result.phone !== "string" ||
        typeof result.city !== "string"
      ) {
        throw new Error("Les informations reçues sont invalides.");
      }
      setProfile({
        name: result.name,
        email: result.email,
        phone: result.phone,
        city: result.city,
      });
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger votre profil.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const updateProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profile.name,
          phone: profile.phone,
          city: profile.city,
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const result: ProfileResponse = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Impossible de mettre à jour votre profil.");
      }
      if (
        typeof result.name !== "string" ||
        typeof result.email !== "string" ||
        typeof result.phone !== "string" ||
        typeof result.city !== "string"
      ) {
        throw new Error("La réponse de mise à jour est invalide.");
      }

      setProfile({
        name: result.name,
        email: result.email,
        phone: result.phone,
        city: result.city,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice("Votre profil a été mis à jour.");
      router.refresh();
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Impossible de mettre à jour votre profil.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-5 py-9 sm:px-8 sm:py-12">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#66736d] transition hover:text-[#965d72]"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Retour à mon espace
      </Link>

      <div className="mt-5">
        <p className="text-sm font-semibold text-[#9e5e73]">Mon compte</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
          Gestion du profil
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#66736d]">
          Modifiez vos coordonnées et sécurisez votre compte.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
          {!loading && (
            <button
              type="button"
              onClick={() => void loadProfile()}
              className="ml-2 font-semibold underline underline-offset-2"
            >
              Réessayer
            </button>
          )}
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="mt-6 rounded-xl border border-[#cfe1ce] bg-[#eef6ed] p-4 text-sm text-[#805064]"
        >
          {notice}
        </p>
      )}

      <form
        onSubmit={updateProfile}
        className="mt-6 space-y-6 rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-7"
      >
        <fieldset disabled={loading || saving} className="space-y-5">
          <legend className="text-lg font-semibold text-[#17231f]">
            Informations personnelles
          </legend>

          <label className="block text-sm font-medium text-[#394740]">
            Nom affiché
            <input
              required
              maxLength={80}
              autoComplete="name"
              value={profile.name}
              onChange={(event) =>
                setProfile({ ...profile, name: event.target.value })
              }
              className="mt-2 w-full rounded-xl border border-[#dce3dc] px-4 py-3 text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
            />
          </label>

          <label className="block text-sm font-medium text-[#394740]">
            Adresse e-mail
            <input
              type="email"
              value={profile.email}
              readOnly
              aria-describedby="email-help"
              className="mt-2 w-full cursor-not-allowed rounded-xl border border-[#e7ebe7] bg-[#f7f8f6] px-4 py-3 text-[#66736d]"
            />
            <span id="email-help" className="mt-1.5 block text-xs text-[#7a8780]">
              L’adresse e-mail est conservée comme identifiant du compte.
            </span>
          </label>

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block text-sm font-medium text-[#394740]">
              Téléphone
              <input
                type="tel"
                maxLength={25}
                autoComplete="tel"
                placeholder="+216 12 345 678"
                value={profile.phone}
                onChange={(event) =>
                  setProfile({ ...profile, phone: event.target.value })
                }
                className="mt-2 w-full rounded-xl border border-[#dce3dc] px-4 py-3 text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
              />
            </label>

            <label className="block text-sm font-medium text-[#394740]">
              Ville
              <input
                maxLength={80}
                autoComplete="address-level2"
                value={profile.city}
                onChange={(event) =>
                  setProfile({ ...profile, city: event.target.value })
                }
                className="mt-2 w-full rounded-xl border border-[#dce3dc] px-4 py-3 text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
              />
            </label>
          </div>
        </fieldset>

        <div className="border-t border-[#edf0ed] pt-5">
          <div className="flex items-start gap-3">
            <ShieldCheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#9e5e73]" />
            <div>
              <h2 className="font-semibold text-[#17231f]">Changer le mot de passe</h2>
              <p className="mt-1 text-sm leading-6 text-[#66736d]">
                Laissez ces champs vides si vous ne souhaitez pas le modifier.
              </p>
            </div>
          </div>
          <fieldset
            disabled={loading || saving}
            className="mt-4 grid gap-5 sm:grid-cols-2"
          >
            <label className="block text-sm font-medium text-[#394740] sm:col-span-2">
              Mot de passe actuel
              <input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#dce3dc] px-4 py-3 text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
              />
            </label>
            <label className="block text-sm font-medium text-[#394740]">
              Nouveau mot de passe
              <input
                type="password"
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#dce3dc] px-4 py-3 text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
              />
            </label>
            <label className="block text-sm font-medium text-[#394740]">
              Confirmer le nouveau mot de passe
              <input
                type="password"
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#dce3dc] px-4 py-3 text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
              />
            </label>
          </fieldset>
        </div>

        <button
          type="submit"
          disabled={loading || saving}
          className="inline-flex w-full items-center justify-center rounded-xl bg-[#965d72] px-5 py-3 font-semibold text-white transition hover:bg-[#754354] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {saving ? "Enregistrement..." : "Enregistrer les modifications"}
        </button>
      </form>
    </div>
  );
}
