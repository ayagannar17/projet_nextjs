"use client";

import { useState } from "react";

type RentalRequestFormProps = {
  vehicleId: string;
  dailyRentalPrice: number;
  isAuthenticated: boolean;
  isSeller: boolean;
  isSold: boolean;
  unavailableRanges: { startDate: string; endDate: string }[];
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("fr-TN").format(value);

function getLocalDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getNextDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function getNightCount(startDate: string, endDate: string) {
  if (!startDate || !endDate) return 0;
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  const nights = (end.getTime() - start.getTime()) / 86_400_000;
  return Number.isInteger(nights) && nights > 0 ? nights : 0;
}

function overlapsUnavailableRange(
  startDate: string,
  endDate: string,
  unavailableRanges: { startDate: string; endDate: string }[],
) {
  return unavailableRanges.some(
    (range) => range.startDate < endDate && range.endDate > startDate,
  );
}

export default function RentalRequestForm({
  vehicleId,
  dailyRentalPrice,
  isAuthenticated,
  isSeller,
  isSold,
  unavailableRanges,
}: RentalRequestFormProps) {
  const today = getLocalDateString(new Date());
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const nights = getNightCount(startDate, endDate);
  const total = nights * dailyRentalPrice;
  const datesUnavailable = overlapsUnavailableRange(
    startDate,
    endDate,
    unavailableRanges,
  );
  const minimumEndDate = startDate ? getNextDate(startDate) : today;

  const submitRequest = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!nights) {
      setError("Choisissez une date de départ et une date de retour valides.");
      return;
    }
    if (datesUnavailable) {
      setError("Cette période contient des dates déjà réservées.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/rental-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleId, startDate, endDate }),
      });
      const result: { message?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Impossible d’envoyer la demande.");
      }
      setNotice(
        result.message || "Votre demande a été envoyée à l’administration.",
      );
      setStartDate("");
      setEndDate("");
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
      id="demande-location"
      className="mt-6 border-t border-[#edf0ed] pt-5"
    >
      <h3 className="font-semibold text-[#17231f]">Demander cette voiture</h3>
      <p className="mt-1 text-sm text-[#66736d]">
        {formatNumber(dailyRentalPrice)} TND par jour. Le jour du retour n’est
        pas facturé; l’administration doit confirmer la demande.
      </p>
      {unavailableRanges.length > 0 && (
        <div className="mt-3 rounded-xl bg-[#f7f8f6] p-3 text-xs text-[#66736d]">
          <p className="font-semibold text-[#394740]">
            Périodes déjà réservées
          </p>
          <ul className="mt-1 space-y-1">
            {unavailableRanges.map((range) => (
              <li key={`${range.startDate}-${range.endDate}`}>
                Du {range.startDate} au {range.endDate}
              </li>
            ))}
          </ul>
        </div>
      )}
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
            Demande de location désactivée
          </button>
        </>
      ) : isSeller ? (
        <p className="mt-3 rounded-xl bg-[#f7f8f6] p-3 text-sm text-[#66736d]">
          Vous gérez cette annonce. Les demandes reçues apparaîtront dans Mes
          locations.
        </p>
      ) : !isAuthenticated ? (
        <a
          href={`/login?callbackUrl=${encodeURIComponent(`/voitures/${vehicleId}`)}`}
          className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354]"
        >
          Connectez-vous pour demander
        </a>
      ) : (
        <form onSubmit={submitRequest} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-[#394740]">
              Date de départ
              <input
                type="date"
                required
                min={today}
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  setError(null);
                  if (endDate && event.target.value >= endDate) {
                    setEndDate("");
                  }
                }}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
              />
            </label>
            <label className="text-sm font-medium text-[#394740]">
              Date de retour
              <input
                type="date"
                required
                min={minimumEndDate}
                value={endDate}
                onChange={(event) => {
                  setEndDate(event.target.value);
                  setError(null);
                }}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
              />
            </label>
          </div>
          {nights > 0 && (
            <p className="rounded-xl bg-[#f7f8f6] p-3 text-sm text-[#52615a]">
              {nights} {nights === 1 ? "nuit" : "nuits"} ×{" "}
              {formatNumber(dailyRentalPrice)} TND ={" "}
              <strong className="text-[#965d72]">
                {formatNumber(total)} TND
              </strong>
            </p>
          )}
          {datesUnavailable && (
            <p role="alert" className="text-sm text-red-700">
              Cette période contient des dates déjà réservées. Choisissez
              d’autres dates.
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm font-medium text-[#805064]">
              {notice} Vous pouvez suivre son statut dans Mes locations.
            </p>
          )}
          <button
            type="submit"
            disabled={submitting || !nights || datesUnavailable}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Envoi..." : "Envoyer la demande"}
          </button>
          <p className="text-xs text-[#7a8780]">
            Aucun paiement en ligne n’est effectué sur cette étape.
          </p>
        </form>
      )}
    </section>
  );
}
