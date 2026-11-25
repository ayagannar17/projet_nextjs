"use client";

import { Suspense, useState, useRef, useEffect } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRightIcon,
  EyeIcon,
  EyeSlashIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";

function getSafeCallbackUrl(callbackUrl: string | null) {
  if (!callbackUrl) return "/dashboard";

  try {
    const target = new URL(callbackUrl, window.location.origin);
    if (target.origin === window.location.origin) {
      return `${target.pathname}${target.search}${target.hash}`;
    }
  } catch {
    return "/dashboard";
  }

  return "/dashboard";
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const emailInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const registered = searchParams.get("registered");

  useEffect(() => {
    emailInputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email: formData.email,
        password: formData.password,
        redirect: false,
      });

      if (result?.error) {
        let friendlyError = "Adresse e-mail ou mot de passe incorrect.";

        if (result.error.includes("No user found")) {
          friendlyError = "Aucun compte ne correspond à cette adresse e-mail.";
        } else if (result.error.includes("Account suspended")) {
          friendlyError = "Ce compte est suspendu. Contactez l’administration.";
        } else if (result.error.includes("Incorrect password")) {
          friendlyError = "Mot de passe incorrect. Réessayez.";
        }

        setError(friendlyError);
        setLoading(false);
        return;
      }

      router.push(getSafeCallbackUrl(searchParams.get("callbackUrl")));
      router.refresh();
    } catch {
      setError("Une erreur est survenue. Veuillez réessayer.");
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
              Heureux de vous revoir.
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-6 text-rose-50/75">
              Connectez-vous pour retrouver votre espace et continuer votre
              parcours automobile.
            </p>
          </div>
          <div className="relative mt-8 border-t border-white/10 pt-5 text-sm text-rose-50/75">
            Une expérience simple pour acheter ou vendre votre voiture.
          </div>
        </aside>

        <div className="px-6 py-8 sm:px-12 sm:py-12">
          <div className="mx-auto max-w-md">
            <p className="text-sm font-semibold text-[#9e5e73]">Connexion</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#17231f] sm:text-3xl">
              Accédez à votre compte
            </h2>
            <p className="mt-2 text-sm text-[#66736d]">
              Entrez vos identifiants pour continuer.
            </p>

            {registered && (
              <div
                role="status"
                className="mt-6 rounded-xl border border-[#d6e8d2] bg-[#fcf3f6] p-4 text-sm text-[#805064]"
              >
                Votre compte a été créé. Vous pouvez maintenant vous connecter.
              </div>
            )}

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
                  htmlFor="email"
                  className="block text-sm font-medium text-[#394740]"
                >
                  Adresse e-mail
                </label>
                <input
                  id="email"
                  ref={emailInputRef}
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
                    autoComplete="current-password"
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
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] focus:outline-none focus:ring-2 focus:ring-[#9e5e73] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Connexion en cours..." : "Se connecter"}
              </button>
            </form>

            <p className="mt-7 text-center text-sm text-[#66736d]">
              Vous n’avez pas encore de compte ?{" "}
              <Link
                href="/register"
                className="inline-flex items-center gap-1 font-semibold text-[#965d72] hover:text-[#754354]"
              >
                Créer un compte
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Chargement...</div>}>
      <LoginContent />
    </Suspense>
  );
}
