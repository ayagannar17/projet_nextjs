"use client";

import { useState } from "react";

type PurchaseRequestFormProps = {
  vehicleId: string;
  isAuthenticated: boolean;
  isSeller: boolean;
  isSold: boolean;
};

export default function PurchaseRequestForm({
  vehicleId,
  isAuthenticated,
  isSeller,
  isSold,
}: PurchaseRequestFormProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submitRequest = async () => {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/purchase-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleId }),
      });
      const result: { message?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Impossible d’envoyer la demande.");
      }
      setNotice(result.message || "Votre demande a été envoyée.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Impossible d’envoyer la demande.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="demande-achat"
      className="mt-6 border-t border-[#edf0ed] pt-5"
    >
      <h3 className="font-semibold text-[#17231f]">Demander l’achat</h3>
      <p className="mt-1 text-sm text-[#66736d]">
        Votre demande sera examinée par l’administration. Si elle est acceptée,
        l’annonce restera visible mais les demandes seront désactivées. Aucun
        paiement n’est effectué sur cette étape.
      </p>
      {isSold ? (
        <>
          <p className="mt-3 rounded-xl bg-[#f7f8f6] p-3 text-sm text-[#66736d]">
            Ce véhicule a été vendu. L’annonce reste visible, mais les demandes
            sont désactivées.
          </p>
          <button
            type="button"
            disabled
            className="mt-3 inline-flex h-11 items-center justify-center rounded-xl bg-[#eef1ee] px-4 text-sm font-semibold text-[#66736d]"
          >
            Demande d’achat désactivée
          </button>
        </>
      ) : isSeller ? (
        <p className="mt-3 rounded-xl bg-[#f7f8f6] p-3 text-sm text-[#66736d]">
          Vous gérez cette annonce et ne pouvez pas en demander l’achat.
        </p>
      ) : !isAuthenticated ? (
        <a
          href={`/login?callbackUrl=${encodeURIComponent(`/voitures/${vehicleId}`)}`}
          className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354]"
        >
          Connectez-vous pour demander
        </a>
      ) : (
        <button
          type="button"
          onClick={() => void submitRequest()}
          disabled={submitting}
          className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Envoi..." : "Envoyer une demande d’achat"}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm font-medium text-[#805064]">
          {notice}{" "}
          <a
            href="/dashboard/achats"
            className="font-semibold underline underline-offset-2"
          >
            Suivre ma demande
          </a>
        </p>
      )}
    </section>
  );
}
