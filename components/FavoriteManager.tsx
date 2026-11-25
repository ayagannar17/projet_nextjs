"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  HeartIcon,
  MapPinIcon,
} from "@heroicons/react/24/outline";
import FavoriteToggle from "@/components/FavoriteToggle";
import CompareToggle from "@/components/CompareToggle";
import type { VehicleInput } from "@/lib/vehicle-validation";
import { useSession } from "next-auth/react";
import { demoVehicles } from "@/lib/demo-vehicles";
import { getDemoFavoriteIds } from "@/lib/demo-favorites";
import { getFuelLabel } from "@/lib/vehicle-presentation";

type FavoriteVehicle = VehicleInput & {
  id: string;
  demoKey?: string;
  createdAt: string;
  favoritedAt: string;
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("fr-TN").format(value);

export default function FavoriteManager() {
  const { data: session } = useSession();
  const [favorites, setFavorites] = useState<FavoriteVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFavorites = useCallback(async () => {
    setLoading(true);
    setError(null);
    let localFavorites: FavoriteVehicle[] = [];
    let localError: string | null = null;
    try {
      localFavorites = getDemoFavoriteIds(session?.user?.email).flatMap(
        (id) => {
          const demoKey = id.slice("demo:".length);
          const vehicle = demoVehicles.find(
            (demoVehicle) => demoVehicle.demoKey === demoKey,
          );
          if (!vehicle) return [];

          const favoritedAt = new Date().toISOString();
          return [
            {
              ...vehicle,
              id,
              createdAt: favoritedAt,
              favoritedAt,
            },
          ];
        },
      );
    } catch (loadError) {
      localError =
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger les favoris locaux.";
    }

    try {
      const response = await fetch("/api/favorites");
      const result: FavoriteVehicle[] | { message?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(
          !Array.isArray(result) && result.message
            ? result.message
            : "Impossible de charger vos favoris.",
        );
      }
      if (!Array.isArray(result)) {
        throw new Error("La réponse des favoris est invalide.");
      }
      setFavorites(
        Array.from(
          new Map(
            [...result, ...localFavorites].map((favorite) => [
              favorite.id,
              favorite,
            ]),
          ).values(),
        ),
      );
      setError(localError);
    } catch (loadError) {
      setFavorites(localFavorites);
      setError(
        localError ||
          (loadError instanceof Error
            ? loadError.message
            : "Impossible de charger vos favoris."),
      );
    } finally {
      setLoading(false);
    }
  }, [session?.user?.email]);

  useEffect(() => {
    void loadFavorites();
  }, [loadFavorites]);

  const handleFavoriteChange = (vehicleId: string, isFavorite: boolean) => {
    if (!isFavorite) {
      setFavorites((current) =>
        current.filter((favorite) => favorite.id !== vehicleId),
      );
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#66736d] transition hover:text-[#965d72]"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Retour à mon espace
      </Link>

      <div className="mb-7 mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#9e5e73]">Ma sélection</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
            Mes favoris
          </h1>
          <p className="mt-2 text-sm text-[#66736d]">
            Retrouvez les véhicules que vous souhaitez garder à l’œil.
          </p>
        </div>
        <span className="rounded-full bg-[#f7e9ef] px-3.5 py-2 text-sm font-medium text-[#805064]">
          {favorites.length} {favorites.length > 1 ? "véhicules" : "véhicule"}
        </span>
      </div>

      {favorites.some((vehicle) => vehicle.id.startsWith("demo:")) && (
        <p className="mb-5 rounded-xl border border-[#f0d7e1] bg-[#fff9fb] p-4 text-sm text-[#805064]">
          Les favoris de démonstration sont enregistrés dans ce navigateur.
          Les favoris des annonces publiées sont enregistrés sur votre compte.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
          <button
            type="button"
            onClick={() => void loadFavorites()}
            className="ml-2 font-semibold underline underline-offset-2"
          >
            Réessayer
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
          Chargement de vos favoris...
        </div>
      ) : favorites.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white px-6 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f7e9ef] text-[#9e5e73]">
            <HeartIcon className="h-6 w-6" />
          </span>
          <h2 className="mt-4 font-semibold text-[#17231f]">
            Votre liste est encore vide
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#66736d]">
            Ajoutez une annonce à vos favoris pour la retrouver ici.
          </p>
          <Link
            href="/#vehicules"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#965d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754354]"
          >
            Parcourir les annonces
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {favorites.map((vehicle) => {
            const isLocalDemo = vehicle.id.startsWith("demo:");
            const detailsHref = isLocalDemo
              ? `/?${new URLSearchParams({
                  make: vehicle.make,
                  search: vehicle.model,
                  sort: "recent",
                }).toString()}#vehicules`
              : `/voitures/${vehicle.id}`;

            return (
              <article
                key={vehicle.id}
                className="rounded-2xl border border-[#e7ebe7] bg-white p-5 transition hover:shadow-lg hover:shadow-[#402831]/8"
              >
                {vehicle.imageUrl && (
                  <div
                    role="img"
                    aria-label={`Photo de ${vehicle.make} ${vehicle.model}`}
                    className="mb-4 h-44 rounded-xl bg-cover bg-center"
                    style={{
                      backgroundImage: `url("${vehicle.imageUrl}")`,
                    }}
                  />
                )}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#9e5e73]">
                      {vehicle.year} · {getFuelLabel(vehicle.fuel)}
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-[#17231f]">
                      {vehicle.make} {vehicle.model}
                    </h2>
                  </div>
                  <div className="flex items-start gap-2">
                    <FavoriteToggle
                      vehicleId={vehicle.id}
                      isFavorite
                      returnTo="/dashboard/favoris"
                      onFavoriteChange={handleFavoriteChange}
                      localOnly={isLocalDemo}
                      showLabel
                    />
                    <CompareToggle vehicleId={vehicle.id} showLabel />
                  </div>
                </div>
                <p className="mt-3 text-xl font-bold text-[#965d72]">
                  {vehicle.price !== null && (
                    <span>
                      {formatNumber(vehicle.price)} TND
                      {vehicle.dailyRentalPrice !== null ? " · " : ""}
                    </span>
                  )}
                  {vehicle.dailyRentalPrice !== null && (
                    <span className="text-base">
                      {formatNumber(vehicle.dailyRentalPrice)} TND / jour
                    </span>
                  )}
                  {vehicle.price === null &&
                    vehicle.dailyRentalPrice === null &&
                    "Prix à confirmer"}
                </p>
                <p className="mt-2 inline-flex items-center gap-1 text-sm text-[#66736d]">
                  <MapPinIcon className="h-4 w-4" />
                  {vehicle.location}
                </p>
                <Link
                  href={detailsHref}
                  className="mt-5 inline-flex items-center gap-1.5 border-t border-[#edf0ed] pt-4 text-sm font-semibold text-[#965d72] hover:text-[#754354]"
                >
                  {isLocalDemo ? "Voir dans les annonces" : "Voir le détail"}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
