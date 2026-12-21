"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type PurchaseRequest = {
  id: string;
  vehicleId: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleLocation: string;
  vehicleImageUrl: string;
  price: number;
  status: "pending" | "accepted" | "rejected";
  etat: 0 | 1;
  createdAt: string;
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("fr-TN").format(value);

const statusLabels: Record<PurchaseRequest["status"], string> = {
  pending: "En attente de l’administration",
  accepted: "Acceptée",
  rejected: "Refusée",
};

export default function PurchaseRequestManager() {
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/purchase-requests");
      const result: PurchaseRequest[] | { message?: string } =
        await response.json();
      if (!response.ok) {
        throw new Error(
          !Array.isArray(result) && result.message
            ? result.message
            : "Impossible de charger vos demandes.",
        );
      }
      if (!Array.isArray(result)) {
        throw new Error("La réponse des demandes est invalide.");
      }
      setRequests(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger vos demandes.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  return (
    <div className="mx-auto max-w-5xl px-5 py-9 sm:px-8 sm:py-12">
      <Link
        href="/dashboard"
        className="text-sm font-medium text-[#66736d] transition hover:text-[#965d72]"
      >
        ← Retour à mon espace
      </Link>
      <div className="mt-5">
        <p className="text-sm font-semibold text-[#9e5e73]">Achats</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
          Mes demandes d’achat
        </h1>
        <p className="mt-2 text-sm text-[#66736d]">
          L’administration vérifie chaque demande avant de désactiver une
          annonce vendue.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
          <button
            type="button"
            onClick={() => void loadRequests()}
            className="ml-2 font-semibold underline"
          >
            Réessayer
          </button>
        </p>
      )}

      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
          Chargement des demandes...
        </p>
      ) : requests.length ? (
        <div className="mt-6 space-y-3">
          {requests.map((request) => (
            <article
              key={request.id}
              className="rounded-2xl border border-[#e7ebe7] bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-[#17231f]">
                    {request.vehicleMake} {request.vehicleModel}
                  </h2>
                  <p className="mt-1 text-sm text-[#66736d]">
                    {request.vehicleLocation} · {formatNumber(request.price)} TND
                  </p>
                </div>
                <span className="rounded-full bg-[#f7e9ef] px-3 py-1 text-xs font-semibold text-[#805064]">
                  {statusLabels[request.status]}
                </span>
              </div>
              {request.status === "accepted" && (
                <Link
                  href={`/voitures/${request.vehicleId}#avis`}
                  className="mt-4 inline-flex rounded-xl bg-[#965d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754354]"
                >
                  Donner mon avis
                </Link>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-[#cbd6cc] bg-white p-6 text-sm text-[#66736d]">
          Vous n’avez pas encore envoyé de demande d’achat.
        </p>
      )}
    </div>
  );
}
