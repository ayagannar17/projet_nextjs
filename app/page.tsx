"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowRightIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  SparklesIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import FavoriteToggle from "@/components/FavoriteToggle";
import CompareToggle from "@/components/CompareToggle";
import VehicleCardActions from "@/components/VehicleCardActions";
import {
  demoVehicles,
  KIA_PICANTO_IMAGE_URL,
} from "@/lib/demo-vehicles";
import { getDemoFavoriteIds } from "@/lib/demo-favorites";
import {
  vehicleFuels,
  vehicleTransmissions,
} from "@/lib/vehicle-validation";
import {
  buildVehicleSearchParams,
  emptyVehicleSearchCriteria,
  filterVehicleCatalog,
  isVehicleSortOption,
  parseVehicleSearchCriteria,
  type VehicleSearchCriteria,
  type VehicleSortOption,
} from "@/lib/vehicle-search";
import {
  getFuelLabel,
  getVehicleOfferLabel,
  getVehicleOfferPrice,
} from "@/lib/vehicle-presentation";

const catalogPageSize = 12;

const sortLabels: Record<VehicleSortOption, string> = {
  recent: "Plus récentes",
  "price-asc": "Prix / tarif journalier croissant",
  "price-desc": "Prix / tarif journalier décroissant",
  "year-desc": "Année la plus récente",
  "mileage-asc": "Kilométrage croissant",
};

type CatalogVehicle = {
  id: string;
  make: string;
  model: string;
  year: number;
  mileage: number;
  fuel: string;
  transmission: string;
  listingType: "sale" | "rent" | "sale_and_rent";
  price: number | null;
  dailyRentalPrice: number | null;
  location: string;
  imageUrl: string;
  imageAlt: string;
  demoKey?: string;
  isSold: boolean;
  isOwnListing: boolean;
  hasDetails: boolean;
};

const vehicles: CatalogVehicle[] = demoVehicles
  .filter((vehicle) => vehicle.imageUrl.trim().length > 0)
  .map((vehicle) => ({
    ...vehicle,
    id: `demo:${vehicle.demoKey}`,
    imageAlt: `Photo d’illustration : ${vehicle.make} ${vehicle.model}`,
    isSold: false,
    isOwnListing: false,
    hasDetails: false,
  }));

const formatPrice = (price: number) =>
  new Intl.NumberFormat("fr-TN").format(price);

export default function Home() {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-screen bg-[#f7f8f6]"
          role="status"
          aria-label="Chargement des voitures"
        />
      }
    >
      <HomeContent />
    </Suspense>
  );
}

function HomeContent() {
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();
  const { data: session, status } = useSession();
  const [searchTerm, setSearchTerm] = useState("");
  const [offerType, setOfferType] =
    useState<VehicleSearchCriteria["offerType"]>("sale");
  const [make, setMake] = useState("");
  const [location, setLocation] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minYear, setMinYear] = useState("");
  const [maxYear, setMaxYear] = useState("");
  const [fuel, setFuel] = useState("");
  const [transmission, setTransmission] = useState("");
  const [sort, setSort] = useState<VehicleSortOption>("recent");
  const [page, setPage] = useState(1);
  const [filtersInitialized, setFiltersInitialized] = useState(false);
  const [catalog, setCatalog] = useState(vehicles);
  const [isDemoCatalog, setIsDemoCatalog] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [totalResults, setTotalResults] = useState(0);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [favoritesError, setFavoritesError] = useState<string | null>(null);
  const [saveSearchFormOpen, setSaveSearchFormOpen] = useState(false);
  const [saveSearchName, setSaveSearchName] = useState("");
  const [savingSearch, setSavingSearch] = useState(false);
  const [savedSearchError, setSavedSearchError] = useState<string | null>(null);
  const [savedSearchNotice, setSavedSearchNotice] = useState<string | null>(
    null,
  );

  const searchCriteria = useMemo<VehicleSearchCriteria>(
    () => ({
      ...emptyVehicleSearchCriteria,
      offerType,
      search: searchTerm.trim(),
      make: make.trim(),
      location: location.trim(),
      minPrice: minPrice ? Number(minPrice) : null,
      maxPrice: maxPrice ? Number(maxPrice) : null,
      minYear: minYear ? Number(minYear) : null,
      maxYear: maxYear ? Number(maxYear) : null,
      fuel: vehicleFuels.find((option) => option === fuel) ?? null,
      transmission:
        vehicleTransmissions.find((option) => option === transmission) ?? null,
      sort,
    }),
    [
      fuel,
      location,
      make,
      maxPrice,
      maxYear,
      minPrice,
      minYear,
      offerType,
      searchTerm,
      sort,
      transmission,
    ],
  );

  const handleFavoriteChange = useCallback(
    (vehicleId: string, isFavorite: boolean) => {
      setFavoriteIds((current) => {
        const updated = new Set(current);
        if (isFavorite) updated.add(vehicleId);
        else updated.delete(vehicleId);
        return updated;
      });
    },
    [],
  );

  useEffect(() => {
    const urlSearch = new URLSearchParams(searchParamsString);
    const parsedCriteria = parseVehicleSearchCriteria(
      Object.fromEntries(urlSearch.entries()),
    );

    if (parsedCriteria.success) {
      const criteria = parsedCriteria.data;
      setSearchTerm(criteria.search);
      setOfferType(criteria.offerType);
      setMake(criteria.make);
      setLocation(criteria.location);
      setMinPrice(
        criteria.minPrice === null ? "" : String(criteria.minPrice),
      );
      setMaxPrice(
        criteria.maxPrice === null ? "" : String(criteria.maxPrice),
      );
      setMinYear(criteria.minYear === null ? "" : String(criteria.minYear));
      setMaxYear(criteria.maxYear === null ? "" : String(criteria.maxYear));
      setFuel(criteria.fuel || "");
      setTransmission(criteria.transmission || "");
      setSort(criteria.sort);
    }

    const initialPage = Number(urlSearch.get("page"));
    setPage(Number.isInteger(initialPage) && initialPage > 0 ? initialPage : 1);
    setFiltersInitialized(true);
  }, [searchParamsString]);

  useEffect(() => {
    if (!filtersInitialized) return;
    let active = true;

    async function loadPublicVehicles() {
      setCatalogLoading(true);
      setCatalogError(null);
      try {
        const searchParams = buildVehicleSearchParams(searchCriteria, {
          page,
          limit: catalogPageSize,
        });
        const response = await fetch(
          `/api/vehicles/public?${searchParams.toString()}`,
        );
        const result:
          | (Omit<CatalogVehicle, "imageAlt" | "hasDetails"> & {
              imageUrl?: string;
            })[]
          | { message?: string } =
          await response.json();

        if (!response.ok) {
          throw new Error(
            !Array.isArray(result) && result.message
              ? result.message
              : "Impossible de charger les annonces.",
          );
        }

        if (!Array.isArray(result)) {
          throw new Error("La réponse reçue est invalide.");
        }

        if (!active) return;

        const matchCount = Number(response.headers.get("X-Total-Count"));
        const catalogCount = Number(response.headers.get("X-Catalog-Count"));
        const realCatalogCount = Number(
          response.headers.get("X-Real-Catalog-Count"),
        );
        if (
          !Number.isInteger(matchCount) ||
          matchCount < 0 ||
          !Number.isInteger(catalogCount) ||
          catalogCount < 0 ||
          !Number.isInteger(realCatalogCount) ||
          realCatalogCount < 0 ||
          realCatalogCount > catalogCount
        ) {
          throw new Error("Les informations de pagination sont invalides.");
        }

        const useDemoCatalog = realCatalogCount === 0;
        const catalogVehicles = result.length
          ? result.map((vehicle) => ({
              ...vehicle,
              imageUrl: vehicle.imageUrl ?? "",
              imageAlt: `Photo d’illustration : ${vehicle.make} ${vehicle.model}`,
              hasDetails: true,
            }))
          : vehicles;
        setCatalog(catalogVehicles);
        setIsDemoCatalog(useDemoCatalog);
        setTotalResults(result.length ? matchCount : catalogVehicles.length);
      } catch (error) {
        if (!active) return;
        setCatalogError(
          error instanceof Error
            ? error.message
            : "Impossible de charger les annonces.",
        );
      } finally {
        if (active) setCatalogLoading(false);
      }
    }

    const timeout = setTimeout(() => void loadPublicVehicles(), 250);
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [
    filtersInitialized,
    page,
    searchCriteria,
  ]);

  useEffect(() => {
    if (status !== "authenticated") return;

    let active = true;
    async function loadFavorites() {
      let localFavoriteIds: string[] = [];
      let localError: string | null = null;
      try {
        localFavoriteIds = getDemoFavoriteIds(session?.user?.email);
      } catch (error) {
        localError =
          error instanceof Error
            ? error.message
            : "Impossible de charger les favoris locaux.";
      }

      try {
        const response = await fetch("/api/favorites");
        const result: { id: string }[] | { message?: string } =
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
        if (active) {
          setFavoriteIds(
            new Set([
              ...result.map((favorite) => favorite.id),
              ...localFavoriteIds,
            ]),
          );
          setFavoritesError(localError);
        }
      } catch (error) {
        if (active) {
          setFavoriteIds(new Set(localFavoriteIds));
          setFavoritesError(
            localError ||
              (error instanceof Error
                ? error.message
                : "Impossible de charger vos favoris."),
          );
        }
      }
    }

    void loadFavorites();
    return () => {
      active = false;
    };
  }, [session?.user?.email, status]);

  const filteredVehicles = useMemo(() => {
    if (!isDemoCatalog) return catalog;
    return filterVehicleCatalog(catalog, searchCriteria);
  }, [catalog, isDemoCatalog, searchCriteria]);

  const hasActiveFilters = Boolean(
    searchTerm ||
      offerType === "rent" ||
      make ||
      location ||
      minPrice ||
      maxPrice ||
      minYear ||
      maxYear ||
      fuel ||
      transmission,
  );
  const resultCount = isDemoCatalog ? filteredVehicles.length : totalResults;
  const totalPages = Math.ceil(totalResults / catalogPageSize);

  const clearFilters = () => {
    setSearchTerm("");
    setOfferType("sale");
    setMake("");
    setLocation("");
    setMinPrice("");
    setMaxPrice("");
    setMinYear("");
    setMaxYear("");
    setFuel("");
    setTransmission("");
    setSort("recent");
    setPage(1);
  };

  const handleSaveSearch = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    const name = saveSearchName.trim();
    if (!name || name.length > 80) {
      setSavedSearchError("Le nom doit contenir entre 1 et 80 caractères.");
      return;
    }

    setSavingSearch(true);
    setSavedSearchError(null);
    setSavedSearchNotice(null);
    try {
      const response = await fetch("/api/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, criteria: searchCriteria }),
      });
      const result: { id?: string; message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Impossible de sauvegarder cette recherche.",
        );
      }
      if (!result.id) {
        throw new Error("La réponse de sauvegarde est invalide.");
      }

      setSaveSearchName("");
      setSaveSearchFormOpen(false);
      setSavedSearchNotice(
        `La recherche « ${name} » a été sauvegardée dans votre espace.`,
      );
    } catch (error) {
      setSavedSearchError(
        error instanceof Error
          ? error.message
          : "Impossible de sauvegarder cette recherche.",
      );
    } finally {
      setSavingSearch(false);
    }
  };

  const loginCallback = `/?${buildVehicleSearchParams(searchCriteria).toString()}#vehicules`;
  const demoListingHref =
    status === "authenticated"
      ? "/dashboard/annonces"
      : `/login?callbackUrl=${encodeURIComponent("/dashboard/annonces")}`;
  const controlClassName =
    "h-11 w-full rounded-xl border border-[#e4e9e4] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15";

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-[#17231f]">
      <section className="relative isolate overflow-hidden bg-[#442833] text-white">
        <div className="absolute -right-36 -top-48 -z-10 h-[34rem] w-[34rem] rounded-full border border-white/10" />
        <div className="absolute -right-16 -top-28 -z-10 h-[25rem] w-[25rem] rounded-full border border-white/10" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-20 pt-16 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:pb-28 lg:pt-24">
          <div className="max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-sm text-rose-100">
              <SparklesIcon className="h-4 w-4" />
              Votre prochaine voiture commence ici
            </div>
            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-6xl">
              La bonne voiture.
              <span className="block text-brand">Le bon choix.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-rose-50/75 sm:text-lg">
              Parcourez des annonces près de chez vous et trouvez le véhicule
              qui vous correspond, en toute confiance.
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:pl-8">
            <div className="absolute -inset-4 rotate-[-3deg] rounded-[2rem] bg-[#f1dce3]/10" />
            <div className="relative overflow-hidden rounded-[1.6rem] border border-white/10 bg-[#603b4b] p-3 shadow-2xl shadow-black/20">
              <div
                role="img"
                aria-label="Photo d’illustration : Kia Picanto"
                className="h-64 rounded-[1.15rem] bg-cover bg-center sm:h-80"
                style={{
                  backgroundImage:
                    `linear-gradient(180deg, transparent 45%, rgba(12, 31, 26, .72)), url('${KIA_PICANTO_IMAGE_URL}')`,
                }}
              >
                <div className="flex h-full flex-col justify-end p-5 sm:p-6">
                  <span className="mb-2 w-fit rounded-full bg-[#f1dce3] px-3 py-1 text-xs font-semibold text-[#603b4b]">
                    À découvrir
                  </span>
                  <p className="text-xl font-semibold">Trouvez votre prochain trajet</p>
                  <p className="mt-1 text-sm text-white/75">
                    Des modèles pour tous vos projets.
                  </p>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-1 hidden rounded-2xl bg-white px-4 py-3 text-[#17231f] shadow-xl sm:block lg:left-0">
              <p className="text-xs text-[#66736d]">Recherche simple</p>
              <p className="mt-0.5 text-sm font-semibold">Votre voiture, vos critères</p>
            </div>
          </div>
        </div>
      </section>

      <section
        id="recherche"
        aria-label="Rechercher un véhicule"
        className="relative z-10 mx-auto -mt-7 max-w-7xl scroll-mt-24 px-5 sm:px-8 lg:px-10"
      >
        <div className="rounded-2xl border border-[#e7ebe7] bg-white p-4 shadow-xl shadow-[#402831]/8 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <MagnifyingGlassIcon className="h-5 w-5 text-[#9e5e73]" />
            <h2 className="font-semibold">Rechercher votre voiture</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
                Type d’annonce
              </span>
              <select
                value={offerType}
                onChange={(event) => {
                  if (
                    event.target.value === "sale" ||
                    event.target.value === "rent"
                  ) {
                    setOfferType(event.target.value);
                    setPage(1);
                  }
                }}
                className={controlClassName}
              >
                <option value="sale">À vendre</option>
                <option value="rent">À louer</option>
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
                Recherche libre
              </span>
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setPage(1);
                }}
                placeholder="Marque, modèle ou ville"
                className={controlClassName}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
                Marque
              </span>
              <input
                value={make}
                onChange={(event) => {
                  setMake(event.target.value);
                  setPage(1);
                }}
                maxLength={50}
                placeholder="Toutes les marques"
                className={controlClassName}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
                Ville
              </span>
              <input
                value={location}
                onChange={(event) => {
                  setLocation(event.target.value);
                  setPage(1);
                }}
                maxLength={80}
                placeholder="Toutes les villes"
                className={controlClassName}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
                {offerType === "rent"
                  ? "Tarif minimum par jour (TND)"
                  : "Prix minimum (TND)"}
              </span>
              <input
                type="number"
                min={1}
                max={100000000}
                value={minPrice}
                onChange={(event) => {
                  setMinPrice(event.target.value);
                  setPage(1);
                }}
                placeholder="Sans minimum"
                className={controlClassName}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
                {offerType === "rent"
                  ? "Tarif maximum par jour (TND)"
                  : "Prix maximum (TND)"}
              </span>
              <input
                type="number"
                min={1}
                max={100000000}
                value={maxPrice}
                onChange={(event) => {
                  setMaxPrice(event.target.value);
                  setPage(1);
                }}
                placeholder="Sans maximum"
                className={controlClassName}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
                Année minimum
              </span>
              <input
                type="number"
                min={1950}
                max={2100}
                value={minYear}
                onChange={(event) => {
                  setMinYear(event.target.value);
                  setPage(1);
                }}
                placeholder="Toutes"
                className={controlClassName}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
                Année maximum
              </span>
              <input
                type="number"
                min={1950}
                max={2100}
                value={maxYear}
                onChange={(event) => {
                  setMaxYear(event.target.value);
                  setPage(1);
                }}
                placeholder="Toutes"
                className={controlClassName}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
                Carburant
              </span>
              <select
                value={fuel}
                onChange={(event) => {
                  setFuel(event.target.value);
                  setPage(1);
                }}
                className={controlClassName}
              >
                <option value="">Tous les carburants</option>
                {vehicleFuels.map((option) => (
                  <option key={option} value={option}>
                    {getFuelLabel(option)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
                Transmission
              </span>
              <select
                value={transmission}
                onChange={(event) => {
                  setTransmission(event.target.value);
                  setPage(1);
                }}
                className={controlClassName}
              >
                <option value="">Toutes</option>
                {vehicleTransmissions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
                Trier par
              </span>
              <select
                value={sort}
                onChange={(event) => {
                  if (isVehicleSortOption(event.target.value)) {
                    setSort(event.target.value);
                  }
                  setPage(1);
                }}
                className={controlClassName}
              >
                {Object.entries(sortLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end gap-2 sm:col-span-2 xl:col-span-4">
              <a
                href="#vehicules"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#965d72] px-5 text-sm font-semibold text-white transition hover:bg-[#754354] focus:outline-none focus:ring-2 focus:ring-[#9e5e73] focus:ring-offset-2"
              >
                <MagnifyingGlassIcon className="h-4 w-4" />
                Voir les résultats
              </a>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#dce3dc] px-4 text-sm font-semibold text-[#52615a] transition hover:bg-[#f5f7f4]"
                >
                  Effacer les filtres
                </button>
              )}
              {hasActiveFilters && status === "authenticated" && (
                <button
                  type="button"
                  onClick={() => {
                    setSavedSearchError(null);
                    setSavedSearchNotice(null);
                    setSaveSearchFormOpen(true);
                  }}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#e5c7d1] px-4 text-sm font-semibold text-[#805064] transition hover:bg-[#fcf3f6]"
                >
                  Sauvegarder cette recherche
                </button>
              )}
              {hasActiveFilters && status === "unauthenticated" && (
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(loginCallback)}`}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#e5c7d1] px-4 text-sm font-semibold text-[#805064] transition hover:bg-[#fcf3f6]"
                >
                  Se connecter pour sauvegarder
                </Link>
              )}
            </div>
          </div>
          {saveSearchFormOpen && (
            <form
              onSubmit={handleSaveSearch}
              className="mt-4 flex flex-col gap-3 rounded-xl border border-[#dce7dc] bg-[#f7faf6] p-4 sm:flex-row sm:items-end"
            >
              <label className="min-w-0 flex-1 text-sm font-medium text-[#394740]">
                Nom de cette recherche
                <input
                  autoFocus
                  required
                  maxLength={80}
                  value={saveSearchName}
                  onChange={(event) => setSaveSearchName(event.target.value)}
                  placeholder="Ex. Voiture familiale à Tunis"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#dce3dc] bg-white px-3.5 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSaveSearchFormOpen(false)}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#dce3dc] px-4 text-sm font-semibold text-[#52615a] transition hover:bg-white"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingSearch}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] disabled:opacity-60"
                >
                  {savingSearch ? "Sauvegarde..." : "Enregistrer"}
                </button>
              </div>
            </form>
          )}
          {savedSearchError && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
            >
              {savedSearchError}
            </p>
          )}
          {savedSearchNotice && (
            <p
              role="status"
              className="mt-3 rounded-xl border border-[#d6e8d2] bg-[#fcf3f6] p-3.5 text-sm text-[#805064]"
            >
              {savedSearchNotice}{" "}
              <Link
                href="/dashboard/recherches"
                className="font-semibold underline underline-offset-2"
              >
                Voir mes recherches
              </Link>
            </p>
          )}
        </div>
      </section>

      <section
        id="vehicules"
        className="mx-auto max-w-7xl scroll-mt-24 px-5 pb-20 pt-16 sm:px-8 sm:pt-20 lg:px-10"
      >
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#9e5e73]">À la une</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {offerType === "rent"
                ? "Voitures à louer"
                : hasActiveFilters
                  ? "Résultats de recherche"
                  : "Des voitures à découvrir"}
            </h2>
            <p className="mt-2 text-sm text-[#66736d]">
              {formatPrice(resultCount)}{" "}
              {resultCount === 1 ? "annonce trouvée" : "annonces trouvées"}
              {catalogLoading ? " · Mise à jour..." : ""}
            </p>
          </div>
          <div className="flex flex-col items-start gap-3 sm:items-end">
            <button
              type="button"
              onClick={() => {
                setOfferType((current) =>
                  current === "rent" ? "sale" : "rent",
                );
                setPage(1);
              }}
              aria-pressed={offerType === "rent"}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354]"
            >
              <TruckIcon className="h-4 w-4" />
              {offerType === "rent"
                ? "Voir les voitures à vendre"
                : "Voir les voitures à louer"}
            </button>
            {isDemoCatalog && (
              <div className="flex flex-col items-start gap-2 rounded-2xl bg-[#f7e9ef] p-4 text-sm text-[#805064] sm:items-end">
                <p>
                  Aperçu de démonstration : vérifiez et complétez ces
                  informations avant toute publication.
                </p>
                <Link
                  href={demoListingHref}
                  className="font-semibold underline underline-offset-2"
                >
                  Publier les annonces dans « Mes annonces »
                </Link>
              </div>
            )}
          </div>
        </div>

        {catalogError && (
          <p
            role="status"
            className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
          >
            {catalogError} Les annonces de démonstration restent affichées.
          </p>
        )}

        {favoritesError && (
          <p
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {favoritesError}
          </p>
        )}

        {filteredVehicles.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredVehicles.map((vehicle) => {
              const offerPrice = getVehicleOfferPrice(
                vehicle,
                searchCriteria.offerType,
              );
              return (
                <article
                  key={vehicle.id}
                  className="overflow-hidden rounded-2xl border border-[#e7ebe7] bg-white transition duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-[#402831]/8"
                >
                  <div className="relative">
                    <div
                      role="img"
                      aria-label={vehicle.imageAlt}
                      className="relative flex h-52 items-center justify-center bg-cover bg-center"
                      style={{
                        backgroundImage: vehicle.imageUrl
                          ? `linear-gradient(180deg, rgba(13, 30, 24, .04), rgba(13, 30, 24, .16)), url("${vehicle.imageUrl}")`
                          : "linear-gradient(135deg, #805064, #d4a0b0)",
                      }}
                    >
                      {!vehicle.imageUrl && (
                        <TruckIcon
                          aria-hidden="true"
                          className="h-14 w-14 text-white/80"
                        />
                      )}
                      {vehicle.demoKey && (
                        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#805064] shadow-sm">
                          Démonstration
                        </span>
                      )}
                    </div>
                    {vehicle.hasDetails && (
                      <Link
                        href={`/voitures/${vehicle.id}`}
                        aria-label={`Voir l’annonce ${vehicle.make} ${vehicle.model}`}
                        className="absolute inset-0"
                      />
                    )}
                  </div>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        {vehicle.hasDetails ? (
                          <Link
                            href={`/voitures/${vehicle.id}`}
                            className="font-semibold hover:underline"
                          >
                            {vehicle.make} {vehicle.model}
                          </Link>
                        ) : (
                          <h3 className="font-semibold">
                            {vehicle.make} {vehicle.model}
                          </h3>
                        )}
                        <p className="mt-1 text-sm text-[#66736d]">
                          {vehicle.year} · {getFuelLabel(vehicle.fuel)} ·{" "}
                          {vehicle.transmission}
                        </p>
                      </div>
                      <p className="whitespace-nowrap text-lg font-bold text-[#965d72]">
                        {offerPrice === null
                          ? "Prix à confirmer"
                          : formatPrice(offerPrice)}{" "}
                        {offerPrice !== null && (
                          <span className="text-xs font-medium">
                            TND{searchCriteria.offerType === "rent" ? " / jour" : ""}
                          </span>
                        )}
                      </p>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-[#9e5e73]">
                      {vehicle.isSold
                        ? "Vendue · indisponible"
                        : getVehicleOfferLabel(vehicle.listingType)}
                    </p>
                    <div className="mt-5 flex items-center justify-between border-t border-[#edf0ed] pt-4 text-sm text-[#66736d]">
                      <span>{formatPrice(vehicle.mileage)} km</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPinIcon className="h-4 w-4" />
                        {vehicle.location}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <FavoriteToggle
                        vehicleId={vehicle.id}
                        isFavorite={favoriteIds.has(vehicle.id)}
                        returnTo={
                          vehicle.hasDetails
                            ? `/voitures/${vehicle.id}`
                            : "/#vehicules"
                        }
                        onFavoriteChange={handleFavoriteChange}
                        localOnly={!vehicle.hasDetails}
                        showLabel
                      />
                      <CompareToggle vehicleId={vehicle.id} showLabel />
                    </div>
                    {vehicle.hasDetails && (
                      <VehicleCardActions
                        vehicleId={vehicle.id}
                        offerType={searchCriteria.offerType}
                        isSold={vehicle.isSold}
                        isOwnListing={vehicle.isOwnListing}
                      />
                    )}
                    {vehicle.hasDetails && (
                      <Link
                        href={`/voitures/${vehicle.id}`}
                        className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#965d72] hover:text-[#754354]"
                      >
                        Voir le détail
                        <ArrowRightIcon className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white px-6 py-12 text-center">
            <p className="font-semibold">Aucune voiture ne correspond à ces critères.</p>
            <p className="mt-2 text-sm text-[#66736d]">
              Modifiez ou effacez un ou plusieurs filtres pour élargir la recherche.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#965d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754354]"
            >
              Effacer les filtres
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </div>
        )}
        {!isDemoCatalog && totalPages > 1 && (
          <nav
            aria-label="Pagination des annonces"
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <button
              type="button"
              onClick={() => {
                setPage((current) => Math.max(1, current - 1));
                document
                  .getElementById("vehicules")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              disabled={page <= 1 || catalogLoading}
              className="h-10 rounded-xl border border-[#dce3dc] px-4 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Précédent
            </button>
            <span className="text-sm text-[#66736d]">
              Page {page} sur {totalPages} · {formatPrice(totalResults)} annonces
            </span>
            <button
              type="button"
              onClick={() => {
                setPage((current) => Math.min(totalPages, current + 1));
                document
                  .getElementById("vehicules")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              disabled={page >= totalPages || catalogLoading}
              className="h-10 rounded-xl border border-[#dce3dc] px-4 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Suivant
            </button>
          </nav>
        )}
      </section>

      <section
        id="fonctionnement"
        className="border-t border-[#e7ebe7] bg-white"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <div>
            <h2 className="text-xl font-semibold">Vous vendez votre voiture ?</h2>
            <p className="mt-1 text-sm text-[#66736d]">
              Rejoignez la communauté et préparez votre première annonce.
            </p>
          </div>
          <a
            href="/register"
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-[#d7e1d8] px-4 py-2.5 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0]"
          >
            Créer un compte
            <ArrowRightIcon className="h-4 w-4" />
          </a>
        </div>
      </section>
    </div>
  );
}
