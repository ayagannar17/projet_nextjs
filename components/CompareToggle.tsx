"use client";

import { useState } from "react";
import { ArrowsRightLeftIcon } from "@heroicons/react/24/outline";
import { MAX_COMPARED_VEHICLES } from "@/lib/vehicle-comparison";
import { useCompare } from "@/components/CompareProvider";

export default function CompareToggle({
  vehicleId,
  showLabel = false,
}: {
  vehicleId: string;
  showLabel?: boolean;
}) {
  const { vehicleIds, ready, addVehicle, removeVehicle } = useCompare();
  const [error, setError] = useState<string | null>(null);
  const isSelected = vehicleIds.includes(vehicleId);

  const handleClick = () => {
    setError(null);
    if (isSelected) {
      removeVehicle(vehicleId);
      return;
    }
    if (vehicleIds.length >= MAX_COMPARED_VEHICLES) {
      setError(`Vous pouvez comparer jusqu’à ${MAX_COMPARED_VEHICLES} voitures.`);
      return;
    }
    addVehicle(vehicleId);
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={!ready}
        className={`inline-flex h-10 items-center justify-center gap-2 shadow-md transition disabled:cursor-not-allowed disabled:opacity-60 ${
          showLabel ? "rounded-xl px-3 text-sm font-semibold" : "w-10 rounded-full"
        } ${
          isSelected
            ? "bg-[#965d72] text-white hover:bg-[#754354]"
            : "border border-[#dce3dc] bg-white text-[#52615a] hover:bg-white hover:text-[#965d72]"
        }`}
        aria-label={
          isSelected
            ? "Retirer de la comparaison"
            : "Ajouter à la comparaison"
        }
        aria-pressed={isSelected}
        title={
          isSelected
            ? "Retirer de la comparaison"
            : "Ajouter à la comparaison"
        }
      >
        <ArrowsRightLeftIcon className="h-5 w-5" />
        {showLabel && <span>{isSelected ? "À comparer" : "Comparer"}</span>}
      </button>
      {error && (
        <span
          role="alert"
          className="max-w-48 rounded-lg bg-white px-2 py-1 text-right text-xs text-red-700 shadow"
        >
          {error}
        </span>
      )}
    </div>
  );
}
