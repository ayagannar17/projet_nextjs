"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";

type PurchaseRequest = {
  id: string;
  vehicleId: string;
  buyerEmail: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleLocation: string;
  vehicleImageUrl: string;
  price: number;
  status: "pending" | "accepted" | "rejected";
  etat: 0 | 1;
  createdAt: string;
};

type RentalRequest = {
  id: string;
  vehicleId: string;
  renterEmail: string;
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
  etat: 0 | 1;
  createdAt: string;
};

type VehicleFeedback = {
  id: string;
  vehicleId: string;
  userEmail: string;
  userName: string;
  offerType: "sale" | "rent";
  vehicleMake: string;
  vehicleModel: string;
  vehicleLocation: string;
  comment: string;
  createdAt: string;
};

type AdminRequests = {
  purchases: PurchaseRequest[];
  rentals: RentalRequest[];
  feedback: VehicleFeedback[];
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("fr-TN").format(value);

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "UTC",
    dateStyle: "medium",
  }).format(new Date(`${value.slice(0, 10)}T00:00:00.000Z`));
}

function statusLabel(status: PurchaseRequest["status"] | RentalRequest["status"]) {
  if (status === "pending") return "En attente";
  if (status === "rejected") return "Refusée";
  if (status === "confirmed") return "Confirmée";
  return "Acceptée";
}

export default function AdminVehicleRequestManager() {
  const [data, setData] = useState<AdminRequests | null>(null);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/vehicle-requests");
      const result: AdminRequests | { message?: string } =
        await response.json();
      if (!response.ok) {
        throw new Error(
          !("purchases" in result) && result.message
            ? result.message
            : "Impossible de charger les demandes.",
        );
      }
      if (
        !("purchases" in result) ||
        !Array.isArray(result.purchases) ||
        !Array.isArray(result.rentals) ||
        !Array.isArray(result.feedback)
      ) {
        throw new Error("La réponse des demandes est invalide.");
      }
      setData(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger les demandes.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const decide = async (
    type: "sale" | "rent",
    id: string,
    decision: "accepted" | "rejected",
  ) => {
    setWorkingId(id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(
        type === "sale"
          ? "/api/admin/vehicle-requests"
          : "/api/rental-requests",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id,
            status:
              type === "rent" && decision === "accepted"
                ? "confirmed"
                : decision,
          }),
        },
      );
      const result: { message?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Impossible de traiter la demande.");
      }
      setNotice(result.message || "La demande a été traitée.");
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

  const undoSale = async (id: string) => {
    if (
      !window.confirm(
        "Annuler cette vente et remettre l’annonce en ligne ? La demande sera refusée.",
      )
    ) {
      return;
    }
    setWorkingId(id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/vehicle-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "undo_sale" }),
      });
      const result: { message?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Impossible d’annuler la vente.");
      }
      setNotice(result.message || "La vente a été annulée.");
      await loadRequests();
    } catch (undoError) {
      setError(
        undoError instanceof Error
          ? undoError.message
          : "Impossible d’annuler la vente.",
      );
    } finally {
      setWorkingId(null);
    }
  };

  const showSoldListing = async (id: string) => {
    setWorkingId(id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/vehicle-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "show_sold" }),
      });
      const result: { message?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Impossible d’afficher l’annonce.");
      }
      setNotice(result.message || "L’annonce vendue est de nouveau visible.");
      await loadRequests();
    } catch (showError) {
      setError(
        showError instanceof Error
          ? showError.message
          : "Impossible d’afficher l’annonce.",
      );
    } finally {
      setWorkingId(null);
    }
  };

  const reacceptSale = async (id: string) => {
    if (
      !window.confirm(
        "Réaccepter cette demande et marquer l’annonce comme vendue ?",
      )
    ) {
      return;
    }
    setWorkingId(id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/vehicle-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "reaccept_sale" }),
      });
      const result: { message?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Impossible de réaccepter la demande.");
      }
      setNotice(result.message || "La demande a été réacceptée.");
      await loadRequests();
    } catch (reacceptError) {
      setError(
        reacceptError instanceof Error
          ? reacceptError.message
          : "Impossible de réaccepter la demande.",
      );
    } finally {
      setWorkingId(null);
    }
  };

  const renderDecisionButtons = (
    type: "sale" | "rent",
    id: string,
  ) => (
    <div className="mt-4 flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => void decide(type, id, "accepted")}
        disabled={workingId === id}
        className="inline-flex items-center gap-1 rounded-lg bg-[#965d72] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        <CheckIcon className="h-4 w-4" />
        Accepter
      </button>
      <button
        type="button"
        onClick={() => void decide(type, id, "rejected")}
        disabled={workingId === id}
        className="inline-flex items-center gap-1 rounded-lg border border-[#e7c7c0] px-3 py-2 text-sm font-semibold text-[#9a4f23] disabled:opacity-60"
      >
        <XMarkIcon className="h-4 w-4" />
        Refuser
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-5 py-9 sm:px-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#9e5e73]">Administration</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
            Demandes et retours
          </h1>
          <p className="mt-2 text-sm text-[#66736d]">
            Acceptez les achats et les périodes de location, ou consultez les
            retours privés des visiteurs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRequests()}
          disabled={loading}
          className="inline-flex h-11 items-center rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          Actualiser
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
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
      {notice && (
        <p
          role="status"
          className="mt-5 rounded-xl border border-[#d6e8d2] bg-[#fcf3f6] p-4 text-sm text-[#805064]"
        >
          {notice}
        </p>
      )}

      {loading && !data ? (
        <p className="mt-6 rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
          Chargement des demandes...
        </p>
      ) : data ? (
        <div className="mt-7 space-y-9">
          <section>
            <h2 className="mb-3 text-xl font-semibold text-[#17231f]">
              Demandes d’achat
            </h2>
            {data.purchases.length ? (
              <div className="space-y-3">
                {data.purchases.map((purchase) => (
                  <article
                    key={purchase.id}
                    className="rounded-2xl border border-[#e7ebe7] bg-white p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-[#17231f]">
                          {purchase.vehicleMake} {purchase.vehicleModel}
                        </h3>
                        <p className="mt-1 text-sm text-[#66736d]">
                          {purchase.vehicleLocation} · {formatNumber(purchase.price)} TND
                        </p>
                        <p className="mt-2 break-all text-sm text-[#52615a]">
                          Acheteur :{" "}
                          <a
                            href={`mailto:${purchase.buyerEmail}`}
                            className="font-medium text-[#965d72] underline"
                          >
                            {purchase.buyerEmail}
                          </a>
                        </p>
                      </div>
                      <span className="rounded-full bg-[#f7e9ef] px-3 py-1 text-xs font-semibold text-[#805064]">
                        {statusLabel(purchase.status)}
                      </span>
                    </div>
                    {purchase.status === "pending" &&
                      renderDecisionButtons("sale", purchase.id)}
                    {purchase.status === "accepted" && (
                      <>
                        <button
                          type="button"
                          onClick={() => void showSoldListing(purchase.id)}
                          disabled={workingId === purchase.id}
                          className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-[#d6e8d2] px-3 py-2 text-sm font-semibold text-[#4f7849] disabled:opacity-60"
                        >
                          Afficher l’annonce vendue
                        </button>
                        <button
                          type="button"
                          onClick={() => void undoSale(purchase.id)}
                          disabled={workingId === purchase.id}
                          className="ml-2 mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-[#e7c7c0] px-3 py-2 text-sm font-semibold text-[#9a4f23] disabled:opacity-60"
                        >
                          Annuler la vente et réactiver l’annonce
                        </button>
                      </>
                    )}
                    {purchase.status === "rejected" && (
                      <button
                        type="button"
                        onClick={() => void reacceptSale(purchase.id)}
                        disabled={workingId === purchase.id}
                        className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-[#d6e8d2] px-3 py-2 text-sm font-semibold text-[#4f7849] disabled:opacity-60"
                      >
                        Réaccepter et marquer comme vendu
                      </button>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white p-6 text-sm text-[#66736d]">
                Aucune demande d’achat.
              </p>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-[#17231f]">
              Demandes de location
            </h2>
            {data.rentals.length ? (
              <div className="space-y-3">
                {data.rentals.map((rental) => (
                  <article
                    key={rental.id}
                    className="rounded-2xl border border-[#e7ebe7] bg-white p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-[#17231f]">
                          {rental.vehicleMake} {rental.vehicleModel}
                        </h3>
                        <p className="mt-1 text-sm text-[#66736d]">
                          {rental.vehicleLocation} · Du {formatDate(rental.startDate)} au{" "}
                          {formatDate(rental.endDate)} · {rental.nights} nuits
                        </p>
                        <p className="mt-1 text-sm text-[#52615a]">
                          {formatNumber(rental.dailyRentalPrice)} TND/jour · Total :{" "}
                          <strong className="text-[#965d72]">
                            {formatNumber(rental.totalPrice)} TND
                          </strong>
                        </p>
                        <p className="mt-2 break-all text-sm text-[#52615a]">
                          Client :{" "}
                          <a
                            href={`mailto:${rental.renterEmail}`}
                            className="font-medium text-[#965d72] underline"
                          >
                            {rental.renterEmail}
                          </a>
                        </p>
                      </div>
                      <span className="rounded-full bg-[#f7e9ef] px-3 py-1 text-xs font-semibold text-[#805064]">
                        {statusLabel(rental.status)}
                      </span>
                    </div>
                    {rental.status === "pending" &&
                      renderDecisionButtons("rent", rental.id)}
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white p-6 text-sm text-[#66736d]">
                Aucune demande de location.
              </p>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-[#17231f]">
              Retours privés
            </h2>
            {data.feedback.length ? (
              <div className="space-y-3">
                {data.feedback.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-[#e7ebe7] bg-white p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-[#17231f]">
                          {item.vehicleMake} {item.vehicleModel} ·{" "}
                          {item.offerType === "sale" ? "Vente" : "Location"}
                        </h3>
                        <p className="mt-1 break-all text-sm text-[#66736d]">
                          {item.userName} · {item.vehicleLocation} ·{" "}
                          <a
                            href={`mailto:${item.userEmail}`}
                            className="text-[#965d72] underline"
                          >
                            {item.userEmail}
                          </a>
                        </p>
                      </div>
                      <time className="text-xs text-[#7a8780]">
                        {new Intl.DateTimeFormat("fr-FR").format(
                          new Date(item.createdAt),
                        )}
                      </time>
                    </div>
                    <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#52615a]">
                      {item.comment}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white p-6 text-sm text-[#66736d]">
                Aucun retour privé pour le moment.
              </p>
            )}
          </section>
        </div>
      ) : (
        <p className="mt-6 rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
          Les demandes ne sont pas disponibles.
        </p>
      )}
    </div>
  );
}
