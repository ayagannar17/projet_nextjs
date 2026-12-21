"use client";

import { useEffect, useState } from "react";
import {
  isCarPriceEstimateResult,
  type CarMarketEstimateInput,
  type CarPriceEstimateDefaults,
  type CarPriceEstimateResult,
} from "@/lib/car-price-estimator";

type VehiclePriceEstimateCardProps = {
  vehicle: {
    manufacturer: string;
    model: string;
    year: number;
    mileage: number;
    fuel: string;
    transmission: string;
    priceEstimate?: CarPriceEstimateDefaults;
  };
};

const fuelDefaults: Record<string, string> = {
  Essence: "Petrol",
  Diesel: "Diesel",
  Hybride: "Hybrid",
};

const transmissionDefaults: Record<string, string> = {
  Automatique: "Automatic",
  Manuelle: "Manual",
};

const formatTnd = (price: number) =>
  `${new Intl.NumberFormat("fr-TN", {
    maximumFractionDigits: 0,
  }).format(price)} TND`;

const formatUsd = (price: number) =>
  `${new Intl.NumberFormat("fr-TN", {
    maximumFractionDigits: 2,
  }).format(price)} USD`;

function getErrorMessage(value: unknown): string | null {
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    "message" in value &&
    typeof value.message === "string"
  ) {
    return value.message;
  }
  return null;
}

export default function VehiclePriceEstimateCard({
  vehicle,
}: VehiclePriceEstimateCardProps) {
  const [estimate, setEstimate] = useState<CarPriceEstimateResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const input: CarMarketEstimateInput = {
      manufacturer: vehicle.manufacturer,
      model: vehicle.model,
      year: vehicle.year,
      mileage: vehicle.mileage,
      fuelType: fuelDefaults[vehicle.fuel] ?? vehicle.fuel,
      gearboxType:
        transmissionDefaults[vehicle.transmission] ?? vehicle.transmission,
      driveWheels: vehicle.priceEstimate?.driveWheels ?? null,
      ...(vehicle.priceEstimate
        ? {
            levy: vehicle.priceEstimate.levy,
            category: vehicle.priceEstimate.category,
            leatherInterior: vehicle.priceEstimate.leatherInterior,
            engineVolume: vehicle.priceEstimate.engineVolume,
            turbo: vehicle.priceEstimate.turbo,
            cylinders: vehicle.priceEstimate.cylinders,
            doors: vehicle.priceEstimate.doors,
            wheel: vehicle.priceEstimate.wheel,
            color: vehicle.priceEstimate.color,
            airbags: vehicle.priceEstimate.airbags,
          }
        : {}),
    };

    fetch("/api/car-price-estimate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) {
          throw new Error(
            getErrorMessage(result) ??
              "Une estimation n’est pas disponible pour ce véhicule.",
          );
        }
        if (!isCarPriceEstimateResult(result)) {
          throw new Error("Le service a renvoyé une estimation invalide.");
        }
        if (!cancelled) {
          setEstimate(result);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Impossible de calculer l’estimation.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    vehicle.fuel,
    vehicle.manufacturer,
    vehicle.mileage,
    vehicle.model,
    vehicle.priceEstimate,
    vehicle.transmission,
    vehicle.year,
  ]);

  return (
    <section
      aria-live="polite"
      className="mt-4 rounded-xl border border-[#eadde2] bg-[#fbf6f8] p-4"
    >
      <h3 className="text-sm font-semibold text-[#603b4b]">
        Estimation du modèle fourni
      </h3>
      {isLoading ? (
        <p className="mt-2 text-sm text-[#66736d]">Calcul de l’estimation…</p>
      ) : estimate ? (
        <>
          <p className="mt-1 text-2xl font-bold text-[#805064]">
            {formatTnd(estimate.price)}
          </p>
          <p className="mt-2 text-xs leading-5 text-[#66736d]">
            Prédiction du modèle : {formatUsd(estimate.modelPrice)} (devise
            supposée), convertie au taux de 1 USD = {estimate.exchangeRate} TND
            du {estimate.exchangeRateDate}. Le modèle n’utilise pas le nom exact
            du modèle du véhicule.
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm leading-5 text-[#66736d]">
          {message ?? "Une estimation n’est pas disponible pour ce véhicule."}
        </p>
      )}
    </section>
  );
}
