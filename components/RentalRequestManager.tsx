"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";

type RentalRequest = {
  id: string;
  vehicleId: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleLocation: string;
  vehicleImageUrl: string;
  startDate: string;
  endDate: string;
  nights: number;
  dailyRentalPrice: number;
  totalPrice: number;
  status: "pending" | "confirmed" | "rejected";
  createdAt: string;
  role: "seller" | "renter";
  counterpartyEmail: string;
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("fr-TN").format(value);

const statusLabels: Record<RentalRequest["status"], string> = {
  pending: "En attente du vendeur",
  confirmed: "Confirmée",
  rejected: "Refusée",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "UTC",
    dateStyle: "medium",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

export default function RentalRequestManager() {
  const [requests, setRequests] = useState<RentalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/rental-requests");
      const result: RentalRequest[] | { message?: string } =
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

  const decide = async (
    rentalRequest: RentalRequest,
    status: "confirmed" | "rejected",
  ) => {
    setWorkingId(rentalRequest.id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/rental-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rentalRequest.id, status }),
      });
      const result: { message?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Impossible de traiter la demande.");
      }
      setNotice(result.message || "La demande a été mise à jour.");
      await loadRequests();
    } catch (decisionError) {
      setError(
        decisionError instanceof Error
          ? decisionError.message
          : "Impossible de traiter la demande.",
      );
    } finally {
      setWorkingId(null);
    }
  };

  const renderRequest = (rentalRequest: RentalRequest) => (
    <article
      key={rentalRequest.id}
      className="rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        {rentalRequest.vehicleImageUrl && (
          <div
            role="img"
            aria-label={`Photo de ${rentalRequest.vehicleMake} ${rentalRequest.vehicleModel}`}
            className="h-36 shrink-0 rounded-xl bg-cover bg-center sm:w-48"
            style={{
              backgroundImage: `url("${rentalRequest.vehicleImageUrl}")`,
            }}
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-[#17231f]">
              {rentalRequest.vehicleMake} {rentalRequest.vehicleModel}
            </h3>
            <span className="rounded-full bg-[#f7e9ef] px-3 py-1 text-xs font-semibold text-[#805064]">
              {statusLabels[rentalRequest.status]}
            </span>
          </div>
          <p className="mt-1 text-sm text-[#66736d]">
            {rentalRequest.vehicleLocation} · {rentalRequest.nights}{" "}
            {rentalRequest.nights === 1 ? "nuit" : "nuits"}
          </p>
          <p className="mt-3 text-sm text-[#52615a]">
            Du {formatDate(rentalRequest.startDate)} au{" "}
            {formatDate(rentalRequest.endDate)} (retour non facturé)
          </p>
          <p className="mt-1 text-sm text-[#52615a]">
            {formatNumber(rentalRequest.dailyRentalPrice)} TND / jour · Total :{" "}
            <strong className="text-[#965d72]">
              {formatNumber(rentalRequest.totalPrice)} TND
            </strong>
          </p>
          <p className="mt-2 break-all text-xs text-[#7a8780]">
            Contact :{" "}
            <a
              href={`mailto:${rentalRequest.counterpartyEmail}`}
              className="font-medium text-[#965d72] underline"
            >
              {rentalRequest.counterpartyEmail}
            </a>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link
              href={`/voitures/${rentalRequest.vehicleId}`}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#965d72] hover:text-[#754354]"
            >
              Voir l’annonce
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            {rentalRequest.role === "seller" &&
              rentalRequest.status === "pending" && (
                <>
                  <button
                    type="button"
                    onClick={() => void decide(rentalRequest, "confirmed")}
                    disabled={workingId === rentalRequest.id}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#965d72] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    <CheckIcon className="h-4 w-4" />
                    Confirmer
                  </button>
                  <button
                    type="button"
                    onClick={() => void decide(rentalRequest, "rejected")}
                    disabled={workingId === rentalRequest.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e7c7c0] px-3 py-2 text-sm font-semibold text-[#9a4f23] disabled:opacity-60"
                  >
                    <XMarkIcon className="h-4 w-4" />
                    Refuser
                  </button>
                </>
              )}
          </div>
        </div>
      </div>
    </article>
  );

  const outgoingRequests = requests.filter(
    (rentalRequest) => rentalRequest.role === "renter",
  );
  const incomingRequests = requests.filter(
    (rentalRequest) => rentalRequest.role === "seller",
  );

  return (
    <div className="mx-auto max-w-5xl px-5 py-9 sm:px-8 sm:py-12">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#66736d] transition hover:text-[#965d72]"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Retour à mon espace
      </Link>
      <div className="mt-5">
        <p className="text-sm font-semibold text-[#9e5e73]">Location</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
          Mes locations
        </h1>
        <p className="mt-2 text-sm text-[#66736d]">
          Consultez vos demandes et gérez les demandes reçues pour vos annonces.
          La location est réservée aux véhicules de l’année en cours ou des
          cinq années-modèles précédentes; les réservations déjà confirmées
          restent honorées.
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
            onClick={() => void loadRequests()}
            className="ml-2 font-semibold underline underline-offset-2"
          >
            Réessayer
          </button>
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="mt-4 rounded-xl border border-[#d6e8d2] bg-[#fcf3f6] p-4 text-sm text-[#805064]"
        >
          {notice}
        </p>
      )}

      {loading ? (
        <div className="mt-6 rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
          Chargement des demandes de location...
        </div>
      ) : (
        <div className="mt-7 space-y-8">
          <section>
            <h2 className="mb-3 text-xl font-semibold text-[#17231f]">
              Mes demandes
            </h2>
            {outgoingRequests.length ? (
              <div className="space-y-3">
                {outgoingRequests.map(renderRequest)}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white p-6 text-sm text-[#66736d]">
                Vous n’avez pas encore demandé de location.
              </p>
            )}
          </section>
          <section>
            <h2 className="mb-3 text-xl font-semibold text-[#17231f]">
              Demandes reçues
            </h2>
            {incomingRequests.length ? (
              <div className="space-y-3">
                {incomingRequests.map(renderRequest)}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white p-6 text-sm text-[#66736d]">
                Aucune demande n’a été reçue pour vos annonces.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
