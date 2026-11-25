"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRightIcon,
  EyeIcon,
  EyeSlashIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";

export default function RegisterPage() {
  const router = useRouter();
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        let friendlyMsg = data.message || "Une erreur est survenue.";

        if (friendlyMsg.toLowerCase().includes("already exists")) {
          friendlyMsg =
            "Cette adresse e-mail est déjà inscrite. Connectez-vous plutôt.";
        } else if (friendlyMsg.includes("at least 6")) {
          friendlyMsg = "Le mot de passe doit contenir au moins 6 caractères.";
        } else if (friendlyMsg === "Database connection unavailable") {
          friendlyMsg =
            "La base de données est temporairement indisponible. Réessayez.";
        } else if (friendlyMsg === "Invalid email address") {
          friendlyMsg = "Veuillez saisir une adresse e-mail valide.";
        }

        setError(friendlyMsg);
        setLoading(false);
        return;
      }

      router.push("/login?registered=true");
    } catch {
      setError("Erreur réseau. Veuillez réessayer.");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4.25rem)] items-center justify-center px-5 py-10 sm:px-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-[#e7ebe7] bg-white shadow-xl shadow-[#402831]/8 lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="relative overflow-hidden bg-[#442833] px-7 py-8 text-white sm:px-10 sm:py-12">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full border border-white/10" />
          <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full border border-white/10" />
          <div className="relative">
            <div className="mb-10 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
              <ShieldCheckIcon className="h-6 w-6 text-[#f1dce3]" />
            </div>
            <p className="text-sm font-medium text-[#f1dce3]">AutoMarché</p>
            <h1 className="mt-3 max-w-sm text-3xl font-semibold leading-tight sm:text-4xl">
              Votre prochain projet commence ici.
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-6 text-rose-50/75">
              Créez votre compte pour rejoindre la communauté et préparer vos
              prochains trajets.
            </p>
          </div>
          <div className="relative mt-8 border-t border-white/10 pt-5 text-sm text-rose-50/75">
            Inscription rapide, sans frais.
          </div>
        </aside>

        <div className="px-6 py-8 sm:px-12 sm:py-12">
          <div className="mx-auto max-w-md">
            <p className="text-sm font-semibold text-[#9e5e73]">
              Rejoignez-nous
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#17231f] sm:text-3xl">
              Créez votre compte
            </h2>
            <p className="mt-2 text-sm text-[#66736d]">
              Quelques informations suffisent pour commencer.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              <div>
                <label
                  htmlFor="name"
                  className="block text-sm font-medium text-[#394740]"
                >
                  Nom complet
                </label>
                <input
                  id="name"
                  ref={nameInputRef}
                  type="text"
                  required
                  autoComplete="name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="mt-2 h-12 w-full rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-4 text-sm text-[#17231f] outline-none transition placeholder:text-[#9aa59e] focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
                  placeholder="Votre nom"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-[#394740]"
                >
                  Adresse e-mail
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  className="mt-2 h-12 w-full rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-4 text-sm text-[#17231f] outline-none transition placeholder:text-[#9aa59e] focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
                  placeholder="vous@exemple.com"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-[#394740]"
                >
                  Mot de passe
                </label>
                <div className="relative mt-2">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    className="h-12 w-full rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-4 pr-12 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-[#66736d] transition hover:text-[#965d72]"
                    aria-label={
                      showPassword
                        ? "Masquer le mot de passe"
                        : "Afficher le mot de passe"
                    }
                  >
                    {showPassword ? (
                      <EyeSlashIcon className="h-5 w-5" />
                    ) : (
                      <EyeIcon className="h-5 w-5" />
                    )}
                  </button>
                </div>
                <p className="mt-2 text-xs text-[#66736d]">
                  6 caractères minimum
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] focus:outline-none focus:ring-2 focus:ring-[#9e5e73] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Création du compte..." : "Créer mon compte"}
                {!loading && <ArrowRightIcon className="h-4 w-4" />}
              </button>
            </form>

            <p className="mt-7 text-center text-sm text-[#66736d]">
              Vous avez déjà un compte ?{" "}
              <Link
                href="/login"
                className="inline-flex items-center gap-1 font-semibold text-[#965d72] hover:text-[#754354]"
              >
                Se connecter
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
