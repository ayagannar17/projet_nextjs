"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { HeartIcon } from "@heroicons/react/24/outline";
import {
  getDemoFavoriteIds,
  updateDemoFavorite,
} from "@/lib/demo-favorites";

type FavoriteToggleProps = {
  vehicleId: string;
  isFavorite: boolean;
  returnTo: string;
  showLabel?: boolean;
  onFavoriteChange?: (vehicleId: string, isFavorite: boolean) => void;
  localOnly?: boolean;
};

export default function FavoriteToggle({
  vehicleId,
  isFavorite,
  returnTo,
  showLabel = false,
  onFavoriteChange,
  localOnly = false,
}: FavoriteToggleProps) {
  const { data: session, status } = useSession();
  const [favorite, setFavorite] = useState(isFavorite);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFavorite(isFavorite);
  }, [isFavorite]);

  useEffect(() => {
    if (!localOnly || status !== "authenticated") return;
    try {
      setFavorite(
        getDemoFavoriteIds(session?.user?.email).includes(vehicleId),
      );
    } catch (readError) {
      setError(
        readError instanceof Error
          ? readError.message
          : "Impossible de charger ce favori local.",
      );
    }
  }, [localOnly, session?.user?.email, status, vehicleId]);

  const buttonClass = showLabel
    ? "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#dce3dc] bg-white px-3 text-sm font-semibold text-[#52615a] transition hover:border-[#b64242] hover:text-[#b64242] disabled:cursor-not-allowed disabled:opacity-60"
    : "inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#52615a] shadow-md transition hover:bg-white hover:text-[#b64242] disabled:cursor-not-allowed disabled:opacity-60";

  if (status === "unauthenticated") {
    return (
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(returnTo)}`}
        className={buttonClass}
        aria-label="Connectez-vous pour ajouter ce véhicule aux favoris"
        title="Se connecter pour ajouter aux favoris"
      >
        <HeartIcon className="h-5 w-5" />
        {showLabel && <span>Se connecter</span>}
      </Link>
    );
  }

  async function toggleFavorite() {
    const nextFavorite = !favorite;
    setPending(true);
    setError(null);

    try {
      if (localOnly) {
        updateDemoFavorite(session?.user?.email, vehicleId, nextFavorite);
        setFavorite(nextFavorite);
        onFavoriteChange?.(vehicleId, nextFavorite);
        return;
      }

      const response = await fetch(
        nextFavorite ? "/api/favorites" : `/api/favorites/${vehicleId}`,
        {
          method: nextFavorite ? "POST" : "DELETE",
          ...(nextFavorite && {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ vehicleId }),
          }),
        },
      );
      const result: { message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Impossible de modifier vos favoris.");
      }

      setFavorite(nextFavorite);
      onFavoriteChange?.(vehicleId, nextFavorite);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Impossible de modifier vos favoris.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void toggleFavorite()}
        disabled={status === "loading" || pending}
        className={buttonClass}
        aria-label={
          favorite
            ? "Retirer des favoris"
            : "Ajouter aux favoris"
        }
        aria-pressed={favorite}
        title={favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
      >
        <HeartIcon
          className={`h-5 w-5 ${favorite ? "text-[#b64242]" : ""}`}
          fill={favorite ? "currentColor" : "none"}
        />
        {showLabel && <span>{favorite ? "Dans mes favoris" : "Favori"}</span>}
      </button>
      {error && (
        <span
          role="alert"
          className="max-w-48 rounded-lg bg-white px-2 py-1 text-right text-xs text-red-700 shadow"
        >
          {error}
        </span>
      )}
    </div>
  );
}
