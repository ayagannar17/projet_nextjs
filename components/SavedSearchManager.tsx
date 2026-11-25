"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  MapPinIcon,
  MagnifyingGlassIcon,
  TrashIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import CompareToggle from "@/components/CompareToggle";
import { demoVehicles } from "@/lib/demo-vehicles";
import {
  buildVehicleSearchParams,
  filterVehicleCatalog,
  type SearchableVehicle,
  type VehicleSearchCriteria,
} from "@/lib/vehicle-search";
import { MAX_SAVED_SEARCHES } from "@/lib/saved-searches";
import {
  getFuelLabel,
  getVehicleOfferPrice,
} from "@/lib/vehicle-presentation";

type SavedSearch = {
  id: string;
  name: string;
  criteria: VehicleSearchCriteria;
  createdAt: string;
};

type MatchingVehicle = SearchableVehicle & {
  id: string;
  imageUrl: string;
  demoKey?: string;
  localOnly: boolean;
};

type PublicVehicle = SearchableVehicle & {
  id: string;
  imageUrl?: string;
  demoKey?: string;
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("fr-TN").format(value);

const sortLabels: Record<VehicleSearchCriteria["sort"], string> = {
  recent: "Plus récentes",
  "price-asc": "Prix / tarif journalier croissant",
  "price-desc": "Prix / tarif journalier décroissant",
  "year-desc": "Année la plus récente",
  "mileage-asc": "Kilométrage croissant",
};

function describeCriteria(criteria: VehicleSearchCriteria) {
  const details: string[] = [];
  details.push(
    criteria.offerType === "rent" ? "Type : location" : "Type : vente",
  );
  if (criteria.search) details.push(`Recherche : ${criteria.search}`);
  if (criteria.make) details.push(`Marque : ${criteria.make}`);
  if (criteria.location) details.push(`Ville : ${criteria.location}`);
  if (criteria.minPrice !== null || criteria.maxPrice !== null) {
    const minimum =
      criteria.minPrice === null ? "sans minimum" : formatNumber(criteria.minPrice);
    const maximum =
      criteria.maxPrice === null ? "sans maximum" : formatNumber(criteria.maxPrice);
    details.push(
      criteria.offerType === "rent"
        ? `Tarif/jour : ${minimum} – ${maximum} TND`
        : `Prix : ${minimum} – ${maximum} TND`,
    );
  }
  if (criteria.minYear !== null || criteria.maxYear !== null) {
    details.push(
      `Année : ${criteria.minYear ?? "toutes"} – ${criteria.maxYear ?? "toutes"}`,
    );
  }
  if (criteria.fuel) details.push(`Carburant : ${criteria.fuel}`);
  if (criteria.transmission) {
    details.push(`Transmission : ${criteria.transmission}`);
  }
  details.push(`Tri : ${sortLabels[criteria.sort]}`);
  return details;
}

function getDemoMatches(criteria: VehicleSearchCriteria): MatchingVehicle[] {
  return filterVehicleCatalog(demoVehicles, criteria).map((vehicle) => ({
    ...vehicle,
    id: `demo:${vehicle.demoKey}`,
    imageUrl: vehicle.imageUrl,
    localOnly: true,
  }));
}

function SavedSearchMatches({ savedSearch }: { savedSearch: SavedSearch }) {
  const [vehicles, setVehicles] = useState<MatchingVehicle[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const allResultsHref = `/?${buildVehicleSearchParams(savedSearch.criteria).toString()}#vehicules`;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    async function loadMatches() {
      try {
        const searchParams = buildVehicleSearchParams(savedSearch.criteria, {
          page: 1,
          limit: 3,
        });
        const response = await fetch(
          `/api/vehicles/public?${searchParams.toString()}`,
          { signal: controller.signal },
        );
        const result: PublicVehicle[] | { message?: string } =
          await response.json();

        if (!response.ok) {
          throw new Error(
            !Array.isArray(result) && result.message
              ? result.message
              : "Impossible de charger les annonces.",
          );
        }
        if (!Array.isArray(result)) {
          throw new Error("La réponse des annonces est invalide.");
        }

        const catalogCount = Number(response.headers.get("X-Catalog-Count"));
        const realCatalogCount = Number(
          response.headers.get("X-Real-Catalog-Count"),
        );
        const totalCount = Number(response.headers.get("X-Total-Count"));
        if (
          !Number.isInteger(catalogCount) ||
          catalogCount < 0 ||
          !Number.isInteger(realCatalogCount) ||
          realCatalogCount < 0 ||
          realCatalogCount > catalogCount ||
          !Number.isInteger(totalCount) ||
          totalCount < 0
        ) {
          throw new Error("Les informations des annonces sont invalides.");
        }

        if (catalogCount === 0) {
          const demoMatches = getDemoMatches(savedSearch.criteria);
          setVehicles(demoMatches.slice(0, 3));
          setTotal(demoMatches.length);
          return;
        }

        setVehicles(
          result.map((vehicle) => ({
            ...vehicle,
            imageUrl: vehicle.imageUrl ?? "",
            localOnly: false,
          })),
        );
        setTotal(totalCount);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        const demoMatches = getDemoMatches(savedSearch.criteria);
        setVehicles(demoMatches.slice(0, 3));
        setTotal(demoMatches.length);
        setError(
          loadError instanceof Error
            ? `Les annonces n’ont pas pu être chargées : ${loadError.message} Des voitures de démonstration sont affichées.`
            : "Les annonces n’ont pas pu être chargées. Des voitures de démonstration sont affichées.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadMatches();
    return () => controller.abort();
  }, [savedSearch.criteria]);

  return (
    <section className="mt-6 border-t border-[#edf0ed] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-[#17231f]">
          Voitures correspondant à cette recherche
        </h3>
        {!loading && (
          <p className="text-sm text-[#66736d]">
            {formatNumber(total)} {total === 1 ? "voiture" : "voitures"}
          </p>
        )}
      </div>

      {error && (
        <p
          role="status"
          className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
        >
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-4 text-sm text-[#66736d]">
          Chargement des voitures correspondantes...
        </p>
      ) : vehicles.length === 0 ? (
        <p className="mt-4 rounded-xl bg-[#f7f8f6] p-4 text-sm text-[#66736d]">
          Aucune voiture ne correspond pour le moment. Modifiez les critères ou
          relancez la recherche plus tard.
        </p>
      ) : (
        <>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {vehicles.map((vehicle) => {
              const offerPrice = getVehicleOfferPrice(
                vehicle,
                savedSearch.criteria.offerType,
              );
              return (
              <article
                key={vehicle.id}
                className="overflow-hidden rounded-xl border border-[#e7ebe7] bg-white"
              >
                <div
                  role="img"
                  aria-label={`Photo : ${vehicle.make} ${vehicle.model}`}
                  className="relative h-40 bg-cover bg-center"
                  style={{
                    backgroundImage: vehicle.imageUrl
                      ? `linear-gradient(180deg, rgba(13, 30, 24, .04), rgba(13, 30, 24, .16)), url("${vehicle.imageUrl}")`
                      : "linear-gradient(135deg, #805064, #d4a0b0)",
                  }}
                >
                  {(vehicle.demoKey || vehicle.localOnly) && (
                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-[#805064]">
                      Démonstration
                    </span>
                  )}
                  {!vehicle.imageUrl && (
                    <TruckIcon
                      aria-hidden="true"
                      className="absolute inset-0 m-auto h-10 w-10 text-white/80"
                    />
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-semibold text-[#17231f]">
                        {vehicle.make} {vehicle.model}
                      </h4>
                      <p className="mt-1 text-sm text-[#66736d]">
                        {vehicle.year} · {getFuelLabel(vehicle.fuel)} ·{" "}
                        {vehicle.transmission}
                      </p>
                    </div>
                    <p className="whitespace-nowrap font-bold text-[#965d72]">
                      {offerPrice === null
                        ? "Prix à confirmer"
                        : `${formatNumber(offerPrice)} TND${
                            savedSearch.criteria.offerType === "rent"
                              ? " / jour"
                              : ""
                          }`}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-sm text-[#66736d]">
                    <span>{formatNumber(vehicle.mileage)} km</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPinIcon className="h-4 w-4" />
                      {vehicle.location}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#edf0ed] pt-3">
                    <CompareToggle vehicleId={vehicle.id} showLabel />
                    {!vehicle.localOnly && (
                      <Link
                        href={`/voitures/${vehicle.id}`}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-[#965d72] hover:text-[#754354]"
                      >
                        Voir l’annonce
                        <ArrowRightIcon className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </div>
              </article>
              );
            })}
          </div>
          {total > vehicles.length && (
            <Link
              href={allResultsHref}
              className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#965d72] hover:text-[#754354]"
            >
              Voir toutes les voitures correspondantes
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          )}
        </>
      )}
    </section>
  );
}

export default function SavedSearchManager() {
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSavedSearches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/saved-searches");
      const result: SavedSearch[] | { message?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(
          !Array.isArray(result) && result.message
            ? result.message
            : "Impossible de charger vos recherches sauvegardées.",
        );
      }
      if (!Array.isArray(result)) {
        throw new Error("La réponse des recherches sauvegardées est invalide.");
      }

      setSavedSearches(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger vos recherches sauvegardées.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSavedSearches();
  }, [loadSavedSearches]);

  const deleteSearch = async (savedSearch: SavedSearch) => {
    if (!window.confirm(`Supprimer la recherche « ${savedSearch.name} » ?`)) {
      return;
    }

    setDeletingId(savedSearch.id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/saved-searches/${savedSearch.id}`, {
        method: "DELETE",
      });
      const result: { id?: string; message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Impossible de supprimer cette recherche.",
        );
      }
      if (result.id !== savedSearch.id) {
        throw new Error("La réponse de suppression est invalide.");
      }

      setSavedSearches((current) =>
        current.filter((item) => item.id !== savedSearch.id),
      );
      setNotice(`La recherche « ${savedSearch.name} » a été supprimée.`);
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Impossible de supprimer cette recherche.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-5 py-9 sm:px-8 sm:py-12">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#66736d] transition hover:text-[#965d72]"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Retour à mon espace
      </Link>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#9e5e73]">Acheteur</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
            Mes recherches sauvegardées
          </h1>
          <p className="mt-2 text-sm text-[#66736d]">
            Retrouvez vos critères et relancez une recherche en un clic.
          </p>
        </div>
        <p className="rounded-full bg-[#f7e9ef] px-3.5 py-2 text-sm font-medium text-[#805064]">
          {savedSearches.length} / {MAX_SAVED_SEARCHES}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
          <button
            type="button"
            onClick={() => void loadSavedSearches()}
            className="ml-2 font-semibold underline underline-offset-2"
          >
            Réessayer
          </button>
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="mt-6 rounded-xl border border-[#d6e8d2] bg-[#fcf3f6] p-4 text-sm text-[#805064]"
        >
          {notice}
        </p>
      )}

      <div className="mt-6">
        {loading ? (
          <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
            Chargement de vos recherches...
          </div>
        ) : savedSearches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white px-6 py-12 text-center">
            <MagnifyingGlassIcon className="mx-auto h-9 w-9 text-[#789080]" />
            <h2 className="mt-3 font-semibold text-[#17231f]">
              Aucune recherche sauvegardée
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#66736d]">
              Pour en créer une, choisissez au moins un filtre sur l’accueil,
              cliquez sur « Sauvegarder cette recherche », donnez-lui un nom,
              puis cliquez sur « Enregistrer ».
            </p>
            <Link
              href="/#recherche"
              className="mt-5 inline-flex h-10 items-center rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354]"
            >
              Choisir les filtres
            </Link>
          </div>
        ) : (
          <ul className="space-y-4">
            {savedSearches.map((savedSearch) => {
              const searchParams = buildVehicleSearchParams(
                savedSearch.criteria,
              );
              const href = `/?${searchParams.toString()}#vehicules`;

              return (
                <li
                  key={savedSearch.id}
                  className="rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-6"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <p className="text-xs text-[#89948e]">
                        Sauvegardée le{" "}
                        {new Intl.DateTimeFormat("fr-FR").format(
                          new Date(savedSearch.createdAt),
                        )}
                      </p>
                      <h2 className="mt-1 text-lg font-semibold text-[#17231f]">
                        {savedSearch.name}
                      </h2>
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {describeCriteria(savedSearch.criteria).map((detail) => (
                          <li
                            key={detail}
                            className="rounded-full bg-[#f1f5f0] px-3 py-1.5 text-xs text-[#52615a]"
                          >
                            {detail}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Link
                        href={href}
                        className="inline-flex h-10 items-center justify-center rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354]"
                      >
                        Relancer
                      </Link>
                      <button
                        type="button"
                        onClick={() => void deleteSearch(savedSearch)}
                        disabled={deletingId === savedSearch.id}
                        aria-label={`Supprimer ${savedSearch.name}`}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#f0cdbb] px-3.5 text-sm font-semibold text-[#9a4f23] transition hover:bg-[#fff7f2] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <TrashIcon className="h-4 w-4" />
                        {deletingId === savedSearch.id
                          ? "Suppression..."
                          : "Supprimer"}
                      </button>
                    </div>
                  </div>
                  <SavedSearchMatches savedSearch={savedSearch} />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
