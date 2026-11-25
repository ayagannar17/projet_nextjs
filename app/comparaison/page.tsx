"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeftIcon, MapPinIcon } from "@heroicons/react/24/outline";
import CompareToggle from "@/components/CompareToggle";
import { useCompare } from "@/components/CompareProvider";
import { demoVehicles } from "@/lib/demo-vehicles";
import { getFuelLabel, getVehicleOfferLabel } from "@/lib/vehicle-presentation";

type ComparisonVehicle = {
  id: string;
  make: string;
  model: string;
  year: number;
  mileage: number;
  fuel: string;
  transmission: string;
  listingType: "sale" | "rent" | "sale_and_rent";
  price: number | null;
  dailyRentalPrice: number | null;
  location: string;
  description: string;
  imageUrl: string;
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("fr-TN").format(value);

function formatVehicleOffers(vehicle: ComparisonVehicle) {
  const offers: string[] = [];
  if (vehicle.price !== null) {
    offers.push(`Vente : ${formatNumber(vehicle.price)} TND`);
  }
  if (vehicle.dailyRentalPrice !== null) {
    offers.push(`Location : ${formatNumber(vehicle.dailyRentalPrice)} TND/jour`);
  }
  return offers.length > 0 ? offers.join(" · ") : "Prix à confirmer";
}

export default function ComparePage() {
  const { vehicleIds, ready, clearVehicles } = useCompare();
  const [vehicles, setVehicles] = useState<ComparisonVehicle[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadedForIds, setLoadedForIds] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const currentIds = vehicleIds.join(",");

  useEffect(() => {
    if (!ready || !currentIds) return;

    let active = true;
    async function loadVehicles() {
      setError(null);
      try {
        const demoIds = vehicleIds.filter((id) => id.startsWith("demo:"));
        const storedIds = vehicleIds.filter((id) => !id.startsWith("demo:"));
        let storedVehicles: ComparisonVehicle[] = [];

        if (storedIds.length > 0) {
          const query = encodeURIComponent(storedIds.join(","));
          const response = await fetch(`/api/vehicles/public?ids=${query}`);
          const result: ComparisonVehicle[] | { message?: string } =
            await response.json();

          if (!response.ok) {
            throw new Error(
              !Array.isArray(result) && result.message
                ? result.message
                : "Impossible de charger la comparaison.",
            );
          }
          if (!Array.isArray(result)) {
            throw new Error("La réponse du comparateur est invalide.");
          }
          storedVehicles = result;
        }

        const demoVehiclesById = new Map(
          demoVehicles.map((vehicle) => [
            `demo:${vehicle.demoKey}`,
            {
              ...vehicle,
              id: `demo:${vehicle.demoKey}`,
              imageUrl: vehicle.imageUrl ?? "",
            },
          ]),
        );
        const selectedDemos = demoIds.map((id) => {
          const vehicle = demoVehiclesById.get(id);
          if (!vehicle) {
            throw new Error("Une voiture de démonstration n’est plus disponible.");
          }
          return vehicle;
        });
        const vehiclesById = new Map(
          [...storedVehicles, ...selectedDemos].map((vehicle) => [
            vehicle.id,
            vehicle,
          ]),
        );
        const selectedVehicles = vehicleIds.flatMap((id) => {
          const vehicle = vehiclesById.get(id);
          return vehicle ? [vehicle] : [];
        });

        if (active) {
          setVehicles(selectedVehicles);
          setLoadedForIds(currentIds);
        }
      } catch (loadError) {
        if (active) {
          setVehicles([]);
          setLoadedForIds(currentIds);
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Impossible de charger la comparaison.",
          );
        }
      }
    }

    void loadVehicles();
    return () => {
      active = false;
    };
  }, [currentIds, ready, retryCount, vehicleIds]);

  const isLoading =
    !ready || (vehicleIds.length > 0 && loadedForIds !== currentIds);

  const rowValues: {
    label: string;
    getValue: (vehicle: ComparisonVehicle) => string;
  }[] = [
    { label: "Offres", getValue: formatVehicleOffers },
    { label: "Année", getValue: (vehicle) => String(vehicle.year) },
    {
      label: "Kilométrage",
      getValue: (vehicle) => `${formatNumber(vehicle.mileage)} km`,
    },
    { label: "Carburant", getValue: (vehicle) => getFuelLabel(vehicle.fuel) },
    { label: "Transmission", getValue: (vehicle) => vehicle.transmission },
    { label: "Ville", getValue: (vehicle) => vehicle.location },
  ];

  return (
    <div className="min-h-screen bg-[#f7f8f6]">
      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
        <Link
          href="/#vehicules"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#66736d] transition hover:text-[#965d72]"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Retour aux annonces
        </Link>

        <div className="mb-7 mt-5">
          <p className="text-sm font-semibold text-[#9e5e73]">Votre sélection</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
            Comparer des voitures
          </h1>
          <p className="mt-2 text-sm text-[#66736d]">
            Comparez jusqu’à 3 annonces. Votre sélection reste temporaire dans
            ce navigateur.
          </p>
        </div>

        {isLoading ? (
          <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
            Chargement de la comparaison...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center">
            <p
              role="alert"
              className="text-sm text-red-700"
            >
              {error}
            </p>
            <button
              type="button"
              onClick={() => setRetryCount((current) => current + 1)}
              className="mt-4 rounded-xl bg-[#965d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754354]"
            >
              Réessayer
            </button>
          </div>
        ) : vehicleIds.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white px-6 py-12 text-center">
            <h2 className="font-semibold text-[#17231f]">
              Aucune voiture à comparer
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#66736d]">
              Ajoutez des annonces avec le bouton de comparaison depuis le
              catalogue ou une fiche véhicule.
            </p>
            <Link
              href="/#vehicules"
              className="mt-5 inline-flex items-center rounded-xl bg-[#965d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754354]"
            >
              Choisir des voitures
            </Link>
          </div>
        ) : vehicles.length === 0 ? (
          <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center">
            <p className="text-sm text-[#66736d]">
              Les annonces sélectionnées ne sont plus disponibles.
            </p>
            <button
              type="button"
              onClick={clearVehicles}
              className="mt-4 rounded-xl bg-[#965d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754354]"
            >
              Vider la comparaison
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#e7ebe7] bg-white shadow-sm">
            <table className="w-full min-w-[42rem] border-collapse text-left">
              <thead>
                <tr>
                  <th className="w-40 border-b border-[#edf0ed] p-4 text-sm font-semibold text-[#66736d]">
                    Critère
                  </th>
                  {vehicles.map((vehicle) => {
                    return (
                      <th
                        key={vehicle.id}
                        className="min-w-52 border-b border-[#edf0ed] p-4 align-top"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            {vehicle.imageUrl && (
                              <div
                                role="img"
                                aria-label={`Photo de ${vehicle.make} ${vehicle.model}`}
                                className="mb-3 h-28 w-40 rounded-xl bg-cover bg-center"
                                style={{
                                  backgroundImage: `url("${vehicle.imageUrl}")`,
                                }}
                              />
                            )}
                            <p className="text-base font-semibold text-[#17231f]">
                              {vehicle.make} {vehicle.model}
                            </p>
                            <p className="mt-1 text-xs font-medium text-[#9e5e73]">
                              {getVehicleOfferLabel(vehicle.listingType)}
                            </p>
                            <p className="mt-1 inline-flex items-center gap-1 text-xs font-normal text-[#66736d]">
                              <MapPinIcon className="h-3.5 w-3.5" />
                              {vehicle.location}
                            </p>
                          </div>
                          <CompareToggle vehicleId={vehicle.id} />
                        </div>
                        <p className="mt-3 text-lg font-bold text-[#965d72]">
                          {formatVehicleOffers(vehicle)}
                        </p>
                        {!vehicle.id.startsWith("demo:") && (
                          <Link
                            href={`/voitures/${vehicle.id}`}
                            className="mt-2 inline-block text-xs font-semibold text-[#965d72] hover:underline"
                          >
                            Voir l’annonce
                          </Link>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rowValues.map(({ label, getValue }) => (
                  <tr key={label} className="border-b border-[#edf0ed] last:border-0">
                    <th
                      scope="row"
                      className="bg-[#fbfcfa] p-4 text-sm font-medium text-[#66736d]"
                    >
                      {label}
                    </th>
                    {vehicles.map((vehicle) => (
                      <td
                        key={vehicle.id}
                        className="p-4 text-sm font-medium text-[#394740]"
                      >
                        {getValue(vehicle)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th
                    scope="row"
                    className="bg-[#fbfcfa] p-4 align-top text-sm font-medium text-[#66736d]"
                  >
                    Description
                  </th>
                  {vehicles.map((vehicle) => (
                    <td
                      key={vehicle.id}
                      className="min-w-52 p-4 align-top text-sm leading-6 text-[#52615a]"
                    >
                      {vehicle.description}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
