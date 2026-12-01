"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowPathIcon,
  CalendarDaysIcon,
  MagnifyingGlassIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import {
  isVehicleModerationStatus,
  type VehicleModerationStatus,
} from "@/lib/vehicle-moderation";

type AdminVehicle = {
  id: string;
  sellerEmail: string;
  make: string;
  model: string;
  year: number;
  listingType: "sale" | "rent" | "sale_and_rent";
  price: number | null;
  dailyRentalPrice: number | null;
  location: string;
  description: string;
  imageUrl: string;
  createdAt: string;
  moderationStatus: VehicleModerationStatus;
};

type ModerationFilter = "all" | VehicleModerationStatus;
type OfferFilter = "all" | AdminVehicle["listingType"];

const statusLabels: Record<VehicleModerationStatus, string> = {
  pending: "En attente",
  visible: "Visible",
  hidden: "Refusée / masquée",
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("fr-TN").format(value);

export default function AdminVehicleManager() {
  const [vehicles, setVehicles] = useState<AdminVehicle[]>([]);
  const [filter, setFilter] = useState<ModerationFilter>("all");
  const [offerFilter, setOfferFilter] = useState<OfferFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [replacingDemos, setReplacingDemos] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadVehicles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/vehicles");
      const result: AdminVehicle[] | { message?: string } =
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

      setVehicles(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger les annonces.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVehicles();
  }, [loadVehicles]);

  const visibleVehicles = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("fr");
    return vehicles.filter((vehicle) => {
      const matchesStatus =
        filter === "all" || vehicle.moderationStatus === filter;
      const matchesOffer =
        offerFilter === "all" ||
        (offerFilter === "sale" && vehicle.listingType !== "rent") ||
        (offerFilter === "rent" && vehicle.listingType !== "sale") ||
        (offerFilter === "sale_and_rent" &&
          vehicle.listingType === "sale_and_rent");
      const searchableText = [
        vehicle.make,
        vehicle.model,
        vehicle.sellerEmail,
        vehicle.location,
      ]
        .join(" ")
        .toLocaleLowerCase("fr");
      return (
        matchesStatus &&
        matchesOffer &&
        (!normalizedSearch || searchableText.includes(normalizedSearch))
      );
    });
  }, [filter, offerFilter, search, vehicles]);

  const changeVisibility = async (
    vehicle: AdminVehicle,
    nextStatus: VehicleModerationStatus,
  ) => {
    if (
      nextStatus === "hidden" &&
      !window.confirm(
        `Refuser ou masquer l’annonce « ${vehicle.make} ${vehicle.model} » ? Elle ne sera pas visible publiquement.`,
      )
    ) {
      return;
    }

    setSavingId(vehicle.id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/vehicles/${vehicle.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moderationStatus: nextStatus }),
      });
      const result: {
        id?: string;
        moderationStatus?: unknown;
        message?: string;
      } = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Impossible de modifier la visibilité de l’annonce.",
        );
      }
      if (
        result.id !== vehicle.id ||
        !isVehicleModerationStatus(result.moderationStatus)
      ) {
        throw new Error("La réponse de modération est invalide.");
      }
      const updatedStatus = result.moderationStatus;

      setVehicles((current) =>
        current.map((item) =>
          item.id === vehicle.id
            ? { ...item, moderationStatus: updatedStatus }
            : item,
        ),
      );
      setNotice(
        nextStatus === "visible"
          ? `L’annonce ${vehicle.make} ${vehicle.model} a été approuvée et publiée.`
          : nextStatus === "pending"
            ? `L’annonce ${vehicle.make} ${vehicle.model} est en attente de validation.`
            : `L’annonce ${vehicle.make} ${vehicle.model} a été refusée ou masquée.`,
      );
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Impossible de modifier la visibilité de l’annonce.",
      );
    } finally {
      setSavingId(null);
    }
  };

  const replaceDemoVehicles = async () => {
    if (
      !window.confirm(
        "Mettre à jour le catalogue ? Les voitures de vente resteront réservées à la vente et quatre autres modèles seront ajoutés uniquement à la location. Les anciennes démos et copies seront masquées, pas supprimées. Les annonces personnelles et l’historique des locations seront conservés.",
      )
    ) {
      return;
    }

    setReplacingDemos(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/demo-vehicles", {
        method: "POST",
      });
      const result: { message?: string } = await response.json();
      if (!response.ok) {
        throw new Error(
          result.message || "Impossible de remplacer les annonces d’exemple.",
        );
      }

      await loadVehicles();
      setNotice(
        result.message || "Le catalogue de vente et de location a été séparé.",
      );
    } catch (replaceError) {
      setError(
        replaceError instanceof Error
          ? replaceError.message
          : "Impossible de remplacer les annonces d’exemple.",
      );
    } finally {
      setReplacingDemos(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#9e5e73]">Administration</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
            Modération des annonces
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#66736d]">
            Les nouvelles annonces et les annonces modifiées restent invisibles
            jusqu’à leur approbation. Vous pouvez aussi masquer une annonce
            déjà publiée.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setFilter("all");
              setOfferFilter("rent");
              setSearch("");
            }}
            aria-pressed={offerFilter === "rent"}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#eef4ec] px-4 text-sm font-semibold text-[#234735] transition hover:bg-[#dcebd8]"
          >
            <CalendarDaysIcon className="h-4 w-4" />
            Voitures à louer
          </button>
          <button
            type="button"
            onClick={() => void replaceDemoVehicles()}
            disabled={replacingDemos || loading}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#dce3dc] bg-white px-4 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ArrowPathIcon
              className={`h-4 w-4 ${replacingDemos ? "animate-spin" : ""}`}
            />
            {replacingDemos
              ? "Mise à jour..."
              : "Séparer vente et location"}
          </button>
          <Link
            href="/admin/utilisateurs"
            className="inline-flex h-11 items-center rounded-xl border border-[#dce3dc] bg-white px-4 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0]"
          >
            Utilisateurs
          </Link>
          <Link
            href="/admin/reclamations"
            className="inline-flex h-11 items-center rounded-xl border border-[#dce3dc] bg-white px-4 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0]"
          >
            Réclamations
          </Link>
          <button
            type="button"
            onClick={() => void loadVehicles()}
            disabled={loading}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] disabled:opacity-60"
          >
            <ArrowPathIcon className="h-4 w-4" />
            Actualiser
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
          <button
            type="button"
            onClick={() => void loadVehicles()}
            className="ml-2 font-semibold underline underline-offset-2"
          >
            Réessayer
          </button>
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="mb-5 rounded-xl border border-[#d6e8d2] bg-[#fcf3f6] p-4 text-sm text-[#805064]"
        >
          {notice}
        </p>
      )}

      <section className="mb-5 grid gap-3 rounded-2xl border border-[#e7ebe7] bg-white p-4 sm:grid-cols-[1fr_auto_auto]">
        <label className="relative block">
          <span className="sr-only">Rechercher une annonce</span>
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#789080]" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher par véhicule, vendeur ou ville"
            className="h-11 w-full rounded-xl border border-[#dce3dc] bg-[#fbfcfa] pl-10 pr-3.5 text-sm text-[#17231f] outline-none transition placeholder:text-[#89948e] focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-[#66736d]">
          Statut
          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value as ModerationFilter)
            }
            className="h-11 rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
          >
            <option value="all">Toutes</option>
            {Object.entries(statusLabels).map(([status, label]) => (
              <option key={status} value={status}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-[#66736d]">
          Type d’offre
          <select
            value={offerFilter}
            onChange={(event) =>
              setOfferFilter(event.target.value as OfferFilter)
            }
            className="h-11 rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
          >
            <option value="all">Toutes</option>
            <option value="sale">À vendre</option>
            <option value="rent">À louer</option>
            <option value="sale_and_rent">Vente et location</option>
          </select>
        </label>
      </section>

      <p className="mb-3 text-sm text-[#66736d]">
        {visibleVehicles.length} annonce
        {visibleVehicles.length === 1 ? "" : "s"}
        {filter !== "all"
          ? ` ${statusLabels[filter].toLocaleLowerCase("fr")}`
          : ""}
        {offerFilter !== "all"
          ? ` · ${
              offerFilter === "sale"
                ? "à vendre"
                : offerFilter === "rent"
                  ? "à louer"
                  : "vente et location"
            }`
          : ""}
      </p>

      {loading ? (
        <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
          Chargement des annonces...
        </div>
      ) : visibleVehicles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white px-6 py-12 text-center">
          <TruckIcon className="mx-auto h-9 w-9 text-[#789080]" />
          <p className="mt-3 font-semibold text-[#17231f]">
            Aucune annonce trouvée
          </p>
          <p className="mt-1 text-sm text-[#66736d]">
            Modifiez la recherche ou le filtre sélectionné.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#e7ebe7] bg-white">
          <ul className="divide-y divide-[#edf0ed]">
            {visibleVehicles.map((vehicle) => (
              <li
                key={vehicle.id}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f7e9ef] text-[#9e5e73]">
                    <TruckIcon className="h-5 w-5" />
                  </span>
                  {vehicle.imageUrl && (
                    <div
                      role="img"
                      aria-label={`Photo de ${vehicle.make} ${vehicle.model}`}
                      className="hidden h-20 w-28 shrink-0 rounded-lg bg-cover bg-center sm:block"
                      style={{
                        backgroundImage: `url("${vehicle.imageUrl}")`,
                      }}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-[#17231f]">
                        {vehicle.make} {vehicle.model} · {vehicle.year}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          vehicle.moderationStatus === "visible"
                            ? "bg-[#f7e9ef] text-[#805064]"
                            : vehicle.moderationStatus === "pending"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-[#fff0e8] text-[#9a4f23]"
                        }`}
                      >
                        {statusLabels[vehicle.moderationStatus]}
                      </span>
                    </div>
                    <p className="mt-1 break-all text-sm text-[#66736d]">
                      Vendeur : {vehicle.sellerEmail}
                    </p>
                    <p className="mt-1 text-xs text-[#89948e]">
                      {vehicle.location} ·{" "}
                      {[
                        vehicle.price === null
                          ? null
                          : `Vente ${formatNumber(vehicle.price)} TND`,
                        vehicle.dailyRentalPrice === null
                          ? null
                          : `Location ${formatNumber(vehicle.dailyRentalPrice)} TND/jour`,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Prix à confirmer"}{" "}
                      · publiée le{" "}
                      {new Intl.DateTimeFormat("fr-FR").format(
                        new Date(vehicle.createdAt),
                      )}
                    </p>
                    <p className="mt-2 max-w-2xl text-sm text-[#52615a]">
                      {vehicle.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
                  {vehicle.moderationStatus !== "visible" && (
                    <button
                      type="button"
                      onClick={() => void changeVisibility(vehicle, "visible")}
                      disabled={savingId === vehicle.id}
                      className="min-h-10 rounded-xl bg-[#965d72] px-3.5 text-sm font-semibold text-white transition hover:bg-[#754354] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {savingId === vehicle.id
                        ? "Mise à jour..."
                        : vehicle.moderationStatus === "pending"
                          ? "Approuver"
                          : "Rendre visible"}
                    </button>
                  )}
                  {vehicle.moderationStatus !== "hidden" && (
                    <button
                      type="button"
                      onClick={() => void changeVisibility(vehicle, "hidden")}
                      disabled={savingId === vehicle.id}
                      className="min-h-10 rounded-xl border border-[#f0cdbb] px-3.5 text-sm font-semibold text-[#9a4f23] transition hover:bg-[#fff7f2] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Refuser / masquer
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
