"use client";

import { useState, type FormEvent } from "react";
import {
  carPriceEstimateOptions,
  isCarPriceEstimateResult,
  type CarPriceEstimateDefaults,
  type CarPriceEstimateInput,
  type CarPriceEstimateResult,
} from "@/lib/car-price-estimator";

type VehicleDefaults = {
  make: string;
  model: string;
  year: number;
  mileage: number;
  fuel: string;
  transmission: string;
};

type FormValues = {
  levy: string;
  manufacturer: string;
  model: string;
  year: string;
  category: string;
  leatherInterior: string;
  fuelType: string;
  engineVolume: string;
  turbo: string;
  mileage: string;
  cylinders: string;
  gearboxType: string;
  driveWheels: string;
  doors: string;
  wheel: string;
  color: string;
  airbags: string;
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

const optionLabels: Record<string, string> = {
  false: "Non",
  true: "Oui",
};

const controlClassName =
  "h-11 w-full rounded-xl border border-[#e4e9e4] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15";

const formatTnd = (price: number) =>
  `${new Intl.NumberFormat("fr-TN", {
    maximumFractionDigits: 0,
  }).format(price)} TND`;

function makeInitialValues(
  vehicle: VehicleDefaults,
  defaults: CarPriceEstimateDefaults | null,
  useExactDefaults: boolean,
): FormValues {
  return {
    levy: defaults?.levy == null ? "" : String(defaults.levy),
    manufacturer:
      useExactDefaults && defaults
        ? defaults.manufacturer
        : vehicle.make.toUpperCase(),
    model: useExactDefaults && defaults ? defaults.model : vehicle.model,
    year:
      useExactDefaults && defaults
        ? String(defaults.year)
        : String(vehicle.year),
    category: defaults?.category ?? "",
    leatherInterior: defaults?.leatherInterior ?? "",
    fuelType:
      (useExactDefaults ? defaults?.fuelType : undefined) ??
      fuelDefaults[vehicle.fuel] ??
      defaults?.fuelType ??
      "",
    engineVolume: defaults ? String(defaults.engineVolume) : "",
    turbo: defaults ? String(defaults.turbo) : "",
    mileage:
      useExactDefaults && defaults
        ? String(defaults.mileage)
        : String(vehicle.mileage),
    cylinders: defaults ? String(defaults.cylinders) : "",
    gearboxType:
      (useExactDefaults ? defaults?.gearboxType : undefined) ??
      transmissionDefaults[vehicle.transmission] ??
      defaults?.gearboxType ??
      "",
    driveWheels: defaults?.driveWheels ?? "",
    doors: defaults?.doors ?? "",
    wheel: defaults?.wheel ?? "",
    color: defaults?.color ?? "",
    airbags: defaults ? String(defaults.airbags) : "",
  };
}

export default function CarPriceEstimator({
  vehicle,
  defaults,
  defaultsError,
  useExactDefaults = false,
}: {
  vehicle: VehicleDefaults;
  defaults: CarPriceEstimateDefaults | null;
  defaultsError: string | null;
  useExactDefaults?: boolean;
}) {
  const [values, setValues] = useState(() =>
    makeInitialValues(vehicle, defaults, useExactDefaults),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimateResult, setEstimateResult] =
    useState<CarPriceEstimateResult | null>(null);

  const updateValue = (field: keyof FormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
  };

  const renderSelect = (
    field: keyof FormValues,
    label: string,
    options: readonly string[],
  ) => (
    <label key={field} className="block">
      <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
        {label}
      </span>
      <select
        required
        value={values[field]}
        onChange={(event) => updateValue(field, event.target.value)}
        className={controlClassName}
      >
        <option value="">Sélectionner</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {optionLabels[option] ?? option}
          </option>
        ))}
      </select>
    </label>
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setEstimateResult(null);
    setIsSubmitting(true);

    const input: CarPriceEstimateInput = {
      levy: values.levy === "" ? null : Number(values.levy),
      manufacturer: values.manufacturer,
      model: values.model,
      year: Number(values.year),
      category: values.category,
      leatherInterior: values.leatherInterior,
      fuelType: values.fuelType,
      engineVolume: Number(values.engineVolume),
      turbo: values.turbo === "true",
      mileage: Number(values.mileage),
      cylinders: Number(values.cylinders),
      gearboxType: values.gearboxType,
      driveWheels: values.driveWheels,
      doors: values.doors,
      wheel: values.wheel,
      color: values.color,
      airbags: Number(values.airbags),
    };

    try {
      const response = await fetch("/api/car-price-estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result &&
          typeof result === "object" &&
          "message" in result &&
          typeof result.message === "string"
            ? result.message
            : "L’estimation n’a pas pu être calculée.";
        setError(message);
      } else if (isCarPriceEstimateResult(result)) {
        setEstimateResult(result);
      } else {
        setError("Le service a renvoyé un résultat invalide.");
      }
    } catch {
      setError("Impossible de joindre le service d’estimation.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-7"
      >
        {defaults ? (
          <p
            role="status"
            className={`mb-5 rounded-xl p-3 text-sm leading-6 ${
              defaults.reference.sameMake && defaults.reference.sameModel
                ? "bg-[#f7f8f6] text-[#52615a]"
                : "bg-[#fff8e6] text-[#765b24]"
            }`}
          >
            {useExactDefaults
              ? "Toutes les caractéristiques sont préremplies depuis le CSV correspondant à ce véhicule."
              : `Marque, modèle, année et kilométrage viennent de l’annonce. Les autres caractéristiques sont préremplies depuis le véhicule comparable du CSV (${defaults.reference.manufacturer} ${defaults.reference.model}, ${defaults.reference.year}).`}{" "}
            Vérifiez chaque champ et modifiez-le si nécessaire.
          </p>
        ) : (
          <p
            role="alert"
            className="mb-5 rounded-xl bg-[#fff8e6] p-3 text-sm leading-6 text-[#765b24]"
          >
            {defaultsError ??
              "Les caractéristiques comparables du CSV n'ont pas pu être chargées. Renseignez et vérifiez les champs avant l'estimation."}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
              Levy (facultatif, médiane si inconnu)
            </span>
            <input
              type="number"
              min="0"
              max="100000"
              step="any"
              value={values.levy}
              onChange={(event) => updateValue("levy", event.target.value)}
              placeholder="Valeur inconnue"
              className={controlClassName}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
              Marque
            </span>
            <input
              list="car-estimate-manufacturers"
              required
              maxLength={50}
              value={values.manufacturer}
              onChange={(event) =>
                updateValue("manufacturer", event.target.value)
              }
              className={controlClassName}
            />
            <datalist id="car-estimate-manufacturers">
              {carPriceEstimateOptions.manufacturers.map((manufacturer) => (
                <option key={manufacturer} value={manufacturer} />
              ))}
            </datalist>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
              Modèle
            </span>
            <input
              required
              maxLength={100}
              value={values.model}
              onChange={(event) => updateValue("model", event.target.value)}
              className={controlClassName}
            />
            <span className="mt-1 block text-xs text-[#7a8780]">
              Le modèle fourni n’utilise pas le nom exact du modèle comme
              caractéristique.
            </span>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
              Année de production
            </span>
            <input
              type="number"
              required
              min="1939"
              max="2100"
              step="1"
              value={values.year}
              onChange={(event) => updateValue("year", event.target.value)}
              className={controlClassName}
            />
          </label>

          {renderSelect("category", "Catégorie", carPriceEstimateOptions.categories)}
          {renderSelect(
            "leatherInterior",
            "Intérieur en cuir",
            carPriceEstimateOptions.leatherInterior,
          )}
          {renderSelect("fuelType", "Type de carburant", carPriceEstimateOptions.fuelTypes)}

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
              Volume moteur (L)
            </span>
            <input
              type="number"
              required
              min="0"
              max="20"
              step="0.1"
              value={values.engineVolume}
              onChange={(event) =>
                updateValue("engineVolume", event.target.value)
              }
              className={controlClassName}
            />
          </label>

          {renderSelect("turbo", "Moteur Turbo", ["false", "true"])}

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
              Kilométrage (km)
            </span>
            <input
              type="number"
              required
              min="0"
              max="2000000"
              step="1"
              value={values.mileage}
              onChange={(event) => updateValue("mileage", event.target.value)}
              className={controlClassName}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
              Cylindres
            </span>
            <input
              type="number"
              required
              min="1"
              max="16"
              step="1"
              value={values.cylinders}
              onChange={(event) => updateValue("cylinders", event.target.value)}
              className={controlClassName}
            />
          </label>

          {renderSelect(
            "gearboxType",
            "Boîte de vitesses",
            carPriceEstimateOptions.gearboxTypes,
          )}
          {renderSelect(
            "driveWheels",
            "Roues motrices",
            carPriceEstimateOptions.driveWheels,
          )}
          {renderSelect(
            "doors",
            "Nombre de portes",
            carPriceEstimateOptions.doors,
          )}
          {renderSelect("wheel", "Volant", carPriceEstimateOptions.wheels)}
          {renderSelect("color", "Couleur", carPriceEstimateOptions.colors)}

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#66736d]">
              Airbags
            </span>
            <input
              type="number"
              required
              min="0"
              max="16"
              step="1"
              value={values.airbags}
              onChange={(event) => updateValue("airbags", event.target.value)}
              className={controlClassName}
            />
          </label>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl bg-[#fff0f0] p-3 text-sm text-[#9b3030]"
          >
            {error}
          </p>
        )}
        {estimateResult !== null && (
          <div
            role="status"
            aria-live="polite"
            className="mt-5 rounded-xl bg-[#f7e9ef] p-4 text-[#603b4b]"
          >
            <p className="text-sm font-medium">
              Estimation du modèle fourni
            </p>
            <p className="mt-1 text-2xl font-bold">
              {formatTnd(estimateResult.price)}
            </p>
            <p className="mt-2 text-xs">
              Prédiction du modèle :{" "}
              {new Intl.NumberFormat("fr-TN", {
                maximumFractionDigits: 2,
              }).format(estimateResult.modelPrice)}{" "}
              USD (devise supposée), convertie au taux de 1 USD ={" "}
              {estimateResult.exchangeRate} TND du{" "}
              {estimateResult.exchangeRateDate}. Le modèle fourni ne prend pas
              le nom exact du modèle du véhicule en compte.
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#965d72] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#754354] focus:outline-none focus:ring-2 focus:ring-[#9e5e73] focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
        >
          {isSubmitting ? "Estimation en cours…" : "Estimer le prix"}
        </button>
      </form>

      <aside className="rounded-2xl border border-[#e7ebe7] bg-white p-5 text-sm leading-6 text-[#66736d]">
        <h2 className="font-semibold text-[#17231f]">
          À propos de l’estimation
        </h2>
        <p className="mt-2">
          Tous les champs restent modifiables. Les valeurs d’origine de
          l’annonce ne changent pas lorsque vous les modifiez ici.
        </p>
        <p className="mt-3">
          Le montant principal vient du modèle fourni et de ses caractéristiques
          techniques. Le CSV d’origine ne précise pas la devise de son prix ;
          l’affichage suppose des dollars américains et les convertit en TND au
          taux indiqué. Ce résultat n’est donc pas une garantie de prix du
          marché tunisien.           Le modèle ne distingue pas les noms de modèles (Prius, Juke, etc.) ;
          l’estimation dépend des autres caractéristiques renseignées.
        </p>
      </aside>
    </div>
  );
}
