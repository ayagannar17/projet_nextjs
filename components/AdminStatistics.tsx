"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowPathIcon, ChartBarIcon } from "@heroicons/react/24/outline";

type DashboardStatistics = {
  generatedAt: string;
  users: {
    total: number;
    active: number;
    suspended: number;
    newLast30Days: number;
  };
  vehicles: {
    total: number;
    pending: number;
    visible: number;
    hidden: number;
    newLast30Days: number;
    averageVisiblePrice: number | null;
    topMakes: { make: string; count: number }[];
    topSaleRequests: {
      vehicleId: string;
      make: string;
      model: string;
      count: number;
    }[];
    topRentalRequests: {
      vehicleId: string;
      make: string;
      model: string;
      count: number;
    }[];
  };
  complaints: {
    total: number;
    received: number;
    inReview: number;
    resolved: number;
  };
  reviews: {
    total: number;
    averageRating: number;
  };
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("fr-TN").format(value);

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <article className="rounded-2xl border border-[#e7ebe7] bg-white p-5">
      <p className="text-sm font-medium text-[#66736d]">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-[#17231f]">
        {value}
      </p>
      <p className="mt-2 text-xs leading-5 text-[#7a8780]">{detail}</p>
    </article>
  );
}

function DemandChart({
  title,
  description,
  items,
}: {
  title: string;
  description: string;
  items: DashboardStatistics["vehicles"]["topSaleRequests"];
}) {
  const maximum = items[0]?.count ?? 1;
  return (
    <section className="rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-6">
      <h2 className="font-semibold text-[#17231f]">{title}</h2>
      <p className="mt-1 text-sm text-[#66736d]">{description}</p>
      {items.length === 0 ? (
        <p className="mt-5 rounded-xl bg-[#f7f8f6] p-4 text-sm text-[#66736d]">
          Aucune demande pour le moment.
        </p>
      ) : (
        <ul className="mt-5 space-y-4">
          {items.map((item) => {
            const percentage = Math.max(
              8,
              Math.round((item.count / maximum) * 100),
            );
            return (
              <li key={item.vehicleId}>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-[#394740]">
                    {item.make} {item.model}
                  </span>
                  <span className="shrink-0 text-[#66736d]">
                    {formatNumber(item.count)}{" "}
                    {item.count === 1 ? "demande" : "demandes"}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#edf0ed]">
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function AdminStatistics() {
  const [statistics, setStatistics] = useState<DashboardStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStatistics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/statistics");
      const result: DashboardStatistics | { message?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(
          "message" in result && result.message
            ? result.message
            : "Impossible de charger les statistiques.",
        );
      }
      if (!("users" in result) || !("vehicles" in result)) {
        throw new Error("La réponse des statistiques est invalide.");
      }

      setStatistics(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger les statistiques.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatistics();
  }, [loadStatistics]);

  const refreshLabel = statistics
    ? `Actualisé le ${new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(statistics.generatedAt))}`
    : "Données cumulées";

  return (
    <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#9e5e73]">Administration</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
            Statistiques de la plateforme
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#66736d]">
            Vue d’ensemble des comptes, des annonces, des réclamations et de
            l’activité des membres.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/utilisateurs"
            className="inline-flex h-11 items-center rounded-xl border border-[#dce3dc] bg-white px-4 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0]"
          >
            Utilisateurs
          </Link>
          <Link
            href="/admin/annonces"
            className="inline-flex h-11 items-center rounded-xl border border-[#dce3dc] bg-white px-4 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0]"
          >
            Annonces
          </Link>
          <Link
            href="/admin/demandes"
            className="inline-flex h-11 items-center rounded-xl border border-[#dce3dc] bg-white px-4 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0]"
          >
            Demandes
          </Link>
          <Link
            href="/admin/reclamations"
            className="inline-flex h-11 items-center rounded-xl border border-[#dce3dc] bg-white px-4 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0]"
          >
            Réclamations
          </Link>
          <button
            type="button"
            onClick={() => void loadStatistics()}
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
            onClick={() => void loadStatistics()}
            className="ml-2 font-semibold underline underline-offset-2"
          >
            Réessayer
          </button>
        </div>
      )}

      {loading && !statistics ? (
        <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
          Chargement des statistiques...
        </div>
      ) : statistics ? (
        <>
          <p className="mb-4 text-xs text-[#7a8780]">
            {refreshLabel} · Les nouvelles inscriptions et annonces couvrent les
            30 derniers jours.
          </p>

          <section
            aria-label="Indicateurs principaux"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <MetricCard
              label="Comptes utilisateurs"
              value={formatNumber(statistics.users.total)}
              detail={`${formatNumber(statistics.users.active)} actifs · ${formatNumber(statistics.users.suspended)} suspendus`}
            />
            <MetricCard
              label="Annonces"
              value={formatNumber(statistics.vehicles.total)}
              detail={`${formatNumber(statistics.vehicles.pending)} en attente · ${formatNumber(statistics.vehicles.visible)} visibles · ${formatNumber(statistics.vehicles.hidden)} masquées`}
            />
            <MetricCard
              label="Réclamations"
              value={formatNumber(statistics.complaints.total)}
              detail={`${formatNumber(statistics.complaints.received + statistics.complaints.inReview)} à traiter · ${formatNumber(statistics.complaints.resolved)} résolues`}
            />
            <MetricCard
              label="Avis des membres"
              value={formatNumber(statistics.reviews.total)}
              detail={`${new Intl.NumberFormat("fr-FR", {
                maximumFractionDigits: 1,
              }).format(statistics.reviews.averageRating)} / 5 de moyenne`}
            />
          </section>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-semibold text-[#17231f]">
                    Activité récente
                  </h2>
                  <p className="mt-1 text-sm text-[#66736d]">
                    Nouveaux comptes et annonces sur 30 jours
                  </p>
                </div>
                <ChartBarIcon className="h-5 w-5 text-[#9e5e73]" />
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#f7f8f6] p-4">
                  <p className="text-sm text-[#66736d]">Nouveaux comptes</p>
                  <p className="mt-2 text-2xl font-semibold text-[#17231f]">
                    {formatNumber(statistics.users.newLast30Days)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#f7f8f6] p-4">
                  <p className="text-sm text-[#66736d]">Nouvelles annonces</p>
                  <p className="mt-2 text-2xl font-semibold text-[#17231f]">
                    {formatNumber(statistics.vehicles.newLast30Days)}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-6">
              <h2 className="font-semibold text-[#17231f]">
                Marques les plus annoncées
              </h2>
              <p className="mt-1 text-sm text-[#66736d]">
                Annonces actuellement visibles
              </p>
              {statistics.vehicles.topMakes.length === 0 ? (
                <p className="mt-5 rounded-xl bg-[#f7f8f6] p-4 text-sm text-[#66736d]">
                  Aucune annonce visible pour le moment.
                </p>
              ) : (
                <ul className="mt-5 space-y-4">
                  {statistics.vehicles.topMakes.map((item) => {
                    const maximum =
                      statistics.vehicles.topMakes[0]?.count ?? 1;
                    const percentage = Math.max(
                      8,
                      Math.round((item.count / maximum) * 100),
                    );
                    return (
                      <li key={item.make}>
                        <div className="mb-1.5 flex items-center justify-between text-sm">
                          <span className="font-medium text-[#394740]">
                            {item.make}
                          </span>
                          <span className="text-[#66736d]">
                            {formatNumber(item.count)}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[#edf0ed]">
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-5 border-t border-[#edf0ed] pt-4 text-sm">
                <span className="text-[#66736d]">Prix moyen affiché</span>
                <p className="mt-1 font-semibold text-[#17231f]">
                  {statistics.vehicles.averageVisiblePrice === null
                    ? "Non disponible"
                    : `${formatNumber(Math.round(statistics.vehicles.averageVisiblePrice))} TND`}
                </p>
              </div>
            </section>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <DemandChart
              title="Véhicules les plus demandés à l’achat"
              description="Nombre de demandes d’achat envoyées"
              items={statistics.vehicles.topSaleRequests}
            />
            <DemandChart
              title="Véhicules les plus demandés à la location"
              description="Nombre de demandes de location envoyées"
              items={statistics.vehicles.topRentalRequests}
            />
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
          Les statistiques ne sont pas disponibles.
        </div>
      )}
    </div>
  );
}
