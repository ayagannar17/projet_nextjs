"use client";

import Link from "next/link";

type VehicleCardActionsProps = {
  vehicleId: string;
  offerType: "sale" | "rent";
  isSold: boolean;
  isOwnListing: boolean;
};

export default function VehicleCardActions({
  vehicleId,
  offerType,
  isSold,
  isOwnListing,
}: VehicleCardActionsProps) {
  const detailHref = `/voitures/${vehicleId}#demande-${offerType === "sale" ? "achat" : "location"}`;
  const estimateHref = `/voitures/${vehicleId}/estimer`;

  if (isSold) {
    return (
      <div className="mt-4 flex flex-wrap gap-2 border-t border-[#edf0ed] pt-4">
        <button
          type="button"
          disabled
          className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#eef1ee] px-4 py-2 text-sm font-semibold text-[#66736d]"
        >
          Vendue · demandes désactivées
        </button>
        {offerType === "sale" && (
          <Link
            href={estimateHref}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#dce3dc] px-4 py-2 text-sm font-semibold text-[#805064] transition hover:bg-[#f7f8f6]"
          >
            Estimer le prix
          </Link>
        )}
        <Link
          href={`/voitures/${vehicleId}#avis`}
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#dce3dc] px-4 py-2 text-sm font-semibold text-[#805064] transition hover:bg-[#f7f8f6]"
        >
          Voir les avis
        </Link>
      </div>
    );
  }

  if (isOwnListing) {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#edf0ed] pt-4">
        <p className="text-sm font-medium text-[#66736d]">Votre annonce</p>
        {offerType === "sale" && (
          <Link
            href={estimateHref}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#dce3dc] px-4 py-2 text-sm font-semibold text-[#805064] transition hover:bg-[#f7f8f6]"
          >
            Estimer le prix
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4 border-t border-[#edf0ed] pt-4">
      <div className="flex flex-wrap gap-2">
        <Link
          href={detailHref}
          className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#965d72] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#754354]"
        >
          {offerType === "sale" ? "Demander l’achat" : "Choisir les dates"}
        </Link>
        {offerType === "sale" && (
          <Link
            href={estimateHref}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#dce3dc] px-4 py-2 text-sm font-semibold text-[#805064] transition hover:bg-[#f7f8f6]"
          >
            Estimer le prix
          </Link>
        )}
        <Link
          href={`/voitures/${vehicleId}#avis`}
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#dce3dc] px-4 py-2 text-sm font-semibold text-[#805064] transition hover:bg-[#f7f8f6]"
        >
          Donner un avis
        </Link>
      </div>
    </div>
  );
}
