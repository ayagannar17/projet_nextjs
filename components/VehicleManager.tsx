"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import {
  vehicleFuels,
  vehicleListingTypes,
  vehicleTransmissions,
  getMinimumRentalYear,
  isVehicleEligibleForRental,
  type VehicleInput,
} from "@/lib/vehicle-validation";
import {
  getFuelLabel,
  getVehicleOfferLabel,
} from "@/lib/vehicle-presentation";
import type { VehicleModerationStatus } from "@/lib/vehicle-moderation";
import { LEGACY_DEMO_DESCRIPTION_MARKER } from "@/lib/demo-vehicles";

type VehicleListing = VehicleInput & {
  id: string;
  demoKey?: string;
  createdAt: string;
  moderationStatus: VehicleModerationStatus;
};

const emptyForm: VehicleInput = {
  make: "",
  model: "",
  year: new Date().getFullYear(),
  mileage: 0,
  fuel: "Essence",
  transmission: "Manuelle",
  listingType: "sale",
  price: 0,
  dailyRentalPrice: null,
  location: "",
  description: "",
  imageUrl: "",
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("fr-TN").format(value);
const normalizedLegacyDemoMarker =
  LEGACY_DEMO_DESCRIPTION_MARKER.toLocaleLowerCase("fr");

export default function VehicleManager() {
  const [vehicles, setVehicles] = useState<VehicleListing[]>([]);
  const [formData, setFormData] = useState<VehicleInput>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const hasDemoVehicles = vehicles.some(
    (vehicle) =>
      vehicle.demoKey ||
      vehicle.description
        .toLocaleLowerCase("fr")
        .includes(normalizedLegacyDemoMarker),
  );

  const loadVehicles = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/vehicles");
      const data: { message?: string } | VehicleListing[] =
        await response.json();

      if (!response.ok) {
        throw new Error(
          !Array.isArray(data) && data.message
            ? data.message
            : "Impossible de charger vos annonces.",
        );
      }

      if (!Array.isArray(data)) {
        throw new Error("La réponse reçue est invalide.");
      }

      setVehicles(data);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Impossible de charger vos annonces.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVehicles();
  }, [loadVehicles]);

  const resetForm = () => {
    setFormData(emptyForm);
    setEditingId(null);
    setFormError(null);
    setNotice(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const wasEditing = Boolean(editingId);
    setSaving(true);
    setFormError(null);
    setNotice(null);

    try {
      const response = await fetch(
        editingId ? `/api/vehicles/${editingId}` : "/api/vehicles",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        },
      );
      const result: { message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Impossible d’enregistrer l’annonce.");
      }

      await loadVehicles();
      resetForm();
      setNotice(
        wasEditing
          ? "Votre annonce modifiée est envoyée à l’administrateur pour validation."
          : "Votre annonce a été envoyée à l’administrateur pour validation.",
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Une erreur est survenue. Réessayez.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (vehicle: VehicleListing) => {
    setFormData({
      make: vehicle.make,
      model: vehicle.model,
      year: vehicle.year,
      mileage: vehicle.mileage,
      fuel: vehicle.fuel,
      transmission: vehicle.transmission,
      listingType: vehicle.listingType ?? "sale",
      price: vehicle.price,
      dailyRentalPrice: vehicle.dailyRentalPrice ?? null,
      location: vehicle.location,
      description: vehicle.description,
      imageUrl: vehicle.imageUrl ?? "",
    });
    setEditingId(vehicle.id);
    setFormError(null);
    setNotice(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const addDemoVehicles = async () => {
    if (
      hasDemoVehicles &&
      !window.confirm(
        "Remplacer vos anciennes annonces d’exemple par le nouveau catalogue ? Seules les annonces identifiées comme démos seront supprimées. Vos annonces personnelles ne seront pas modifiées. Les exemples liés à une location seront conservés et masqués.",
      )
    ) {
      return;
    }

    setSeedingDemo(true);
    setLoadError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/vehicles/demo", { method: "POST" });
      const result: { message?: string } = await response.json();
      if (!response.ok) {
        throw new Error(
          result.message || "Impossible d’ajouter les annonces d’exemple.",
        );
      }

      await loadVehicles();
      setNotice(
        result.message || "Les annonces d’exemple ont été ajoutées à votre espace.",
      );
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Impossible d’ajouter les annonces d’exemple.",
      );
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleDelete = async (vehicle: VehicleListing) => {
    if (
      !window.confirm(
        `Supprimer l’annonce « ${vehicle.make} ${vehicle.model} » ?`,
      )
    ) {
      return;
    }

    setDeletingId(vehicle.id);
    setLoadError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/vehicles/${vehicle.id}`, {
        method: "DELETE",
      });
      const result: { message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Impossible de supprimer l’annonce.");
      }

      setVehicles((current) =>
        current.filter((listing) => listing.id !== vehicle.id),
      );
      setNotice("Votre annonce a été supprimée.");
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Une erreur est survenue. Réessayez.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  const inputClassName =
    "mt-1.5 h-11 w-full rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15";
  const includesSale = formData.listingType !== "rent";
  const includesRental = formData.listingType !== "sale";

  return (
    <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
      <div className="mb-7">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#66736d] transition hover:text-[#965d72]"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Retour à mon espace
        </Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#9e5e73]">Vendeur</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
              Mes annonces
            </h1>
            <p className="mt-2 text-sm text-[#66736d]">
              Publiez vos véhicules et gérez vos annonces.
            </p>
          </div>
          <span className="rounded-full bg-[#f7e9ef] px-3.5 py-2 text-sm font-medium text-[#805064]">
            {vehicles.length} {vehicles.length > 1 ? "annonces" : "annonce"}
          </span>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(19rem,0.85fr)]">
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[#17231f]">
              Vos véhicules publiés
            </h2>
            {hasDemoVehicles && (
              <button
                type="button"
                onClick={() => void addDemoVehicles()}
                disabled={seedingDemo}
                className="inline-flex items-center gap-2 rounded-xl border border-[#dce3dc] bg-white px-3.5 py-2 text-sm font-semibold text-[#805064] transition hover:bg-[#fcf3f6] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <PlusIcon className="h-4 w-4" />
                {seedingDemo
                  ? "Mise à jour..."
                  : "Remplacer les anciennes démos"}
              </button>
            )}
          </div>

          {loadError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {loadError}
              <button
                type="button"
                onClick={() => void loadVehicles()}
                className="ml-2 font-semibold underline underline-offset-2"
              >
                Réessayer
              </button>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-xl border border-[#d6e8d2] bg-[#fcf3f6] p-4 text-sm text-[#805064]"
            >
              <CheckCircleIcon className="h-5 w-5 shrink-0" />
              {notice}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
              Chargement de vos annonces...
            </div>
          ) : vehicles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white px-6 py-12 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f7e9ef] text-[#9e5e73]">
                <PlusIcon className="h-6 w-6" />
              </span>
              <h3 className="mt-4 font-semibold text-[#17231f]">
                Aucune annonce pour le moment
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#66736d]">
                Publiez une annonce ou ajoutez les annonces d’exemple
                pour tester les favoris et le comparateur.
              </p>
              <button
                type="button"
                onClick={() => void addDemoVehicles()}
                disabled={seedingDemo}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#965d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754354] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <PlusIcon className="h-4 w-4" />
                {seedingDemo
                  ? "Ajout des annonces..."
                  : "Ajouter les annonces d’exemple"}
              </button>
              <p className="mx-auto mt-3 max-w-md text-xs leading-5 text-[#7a8780]">
                Elles seront enregistrées dans votre compte et visibles
                publiquement. Les prix de vente et de location sont indicatifs;
                vous pourrez les modifier.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {vehicles.map((vehicle) => (
                <article
                  key={vehicle.id}
                  className="rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-6"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-[#17231f]">
                          {vehicle.make} {vehicle.model}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            vehicle.moderationStatus === "visible"
                              ? "bg-[#f7e9ef] text-[#805064]"
                              : vehicle.moderationStatus === "pending"
                                ? "bg-amber-50 text-amber-800"
                                : "bg-[#fff0e8] text-[#9a4f23]"
                          }`}
                        >
                          {vehicle.moderationStatus === "visible"
                            ? "Visible"
                            : vehicle.moderationStatus === "pending"
                              ? "En attente de validation"
                              : "Refusée / masquée"}
                        </span>
                        {vehicle.demoKey && (
                          <span className="rounded-full bg-[#f7e9ef] px-2.5 py-1 text-[11px] font-semibold text-[#805064]">
                            Exemple à compléter
                          </span>
                        )}
                        <span className="rounded-full bg-[#f1f5f0] px-2.5 py-1 text-[11px] font-semibold text-[#52615a]">
                          {getVehicleOfferLabel(vehicle.listingType)}
                        </span>
                      </div>
                      {vehicle.imageUrl && (
                        <div
                          role="img"
                          aria-label={`Photo de ${vehicle.make} ${vehicle.model}`}
                          className="mt-3 h-36 rounded-xl bg-cover bg-center"
                          style={{
                            backgroundImage: `url("${vehicle.imageUrl}")`,
                          }}
                        />
                      )}
                      <p className="mt-1 text-sm text-[#66736d]">
                        {vehicle.year} · {getFuelLabel(vehicle.fuel)} ·{" "}
                        {vehicle.transmission}
                      </p>
                      {!isVehicleEligibleForRental(vehicle.year) && (
                        <p className="mt-2 text-xs font-medium text-[#805064]">
                          Véhicule de plus de cinq ans : vente uniquement.
                          {vehicle.price === null &&
                            " Ajoutez un prix de vente en modifiant l’annonce."}
                        </p>
                      )}
                      <p className="mt-3 line-clamp-2 text-sm leading-6 text-[#52615a]">
                        {vehicle.description}
                      </p>
                    </div>
                    <p className="shrink-0 text-right text-sm font-bold leading-6 text-[#965d72]">
                      {vehicle.price !== null && (
                        <span className="block">
                          Vente : {formatNumber(vehicle.price)} TND
                        </span>
                      )}
                      {vehicle.dailyRentalPrice !== null && (
                        <span className="block">
                          Location : {formatNumber(vehicle.dailyRentalPrice)} TND / jour
                        </span>
                      )}
                      {vehicle.price === null &&
                        vehicle.dailyRentalPrice === null &&
                        "Prix à confirmer"}
                    </p>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0ed] pt-4">
                    <p className="text-xs text-[#7a8780]">
                      {formatNumber(vehicle.mileage)} km · {vehicle.location}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEdit(vehicle)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[#965d72] transition hover:bg-[#f1f5f0]"
                      >
                        <PencilSquareIcon className="h-4 w-4" />
                        Modifier
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(vehicle)}
                        disabled={deletingId === vehicle.id}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[#a1463b] transition hover:bg-red-50 disabled:opacity-50"
                      >
                        <TrashIcon className="h-4 w-4" />
                        {deletingId === vehicle.id
                          ? "Suppression..."
                          : "Supprimer"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section
          ref={formRef}
          className="scroll-mt-24 rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#9e5e73]">
                {editingId ? "Modifier" : "Nouvelle annonce"}
              </p>
              <h2 className="mt-1 text-xl font-semibold text-[#17231f]">
                {editingId ? "Mettre à jour le véhicule" : "Décrire le véhicule"}
              </h2>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg p-2 text-[#66736d] transition hover:bg-[#f1f5f0] hover:text-[#965d72]"
                aria-label="Annuler la modification"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            )}
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium text-[#394740]">
                Marque
                <input
                  required
                  minLength={2}
                  maxLength={50}
                  value={formData.make}
                  onChange={(event) =>
                    setFormData({ ...formData, make: event.target.value })
                  }
                  className={inputClassName}
                  placeholder="Ex. Peugeot"
                />
              </label>
              <label className="text-sm font-medium text-[#394740]">
                Modèle
                <input
                  required
                  maxLength={60}
                  value={formData.model}
                  onChange={(event) =>
                    setFormData({ ...formData, model: event.target.value })
                  }
                  className={inputClassName}
                  placeholder="Ex. 208"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium text-[#394740]">
                Année
                <input
                  type="number"
                  required
                  min={1950}
                  max={new Date().getFullYear() + 1}
                  value={formData.year}
                  onChange={(event) => {
                    const year = Number(event.target.value);
                    setFormData((current) => {
                      const listingType = isVehicleEligibleForRental(year)
                        ? current.listingType
                        : "sale";
                      return {
                        ...current,
                        year,
                        listingType,
                        dailyRentalPrice:
                          listingType === "sale"
                            ? null
                            : current.dailyRentalPrice,
                      };
                    });
                  }}
                  className={inputClassName}
                />
              </label>
              <label className="text-sm font-medium text-[#394740]">
                Kilométrage (km)
                <input
                  type="number"
                  required
                  min={0}
                  max={1_000_000}
                  value={formData.mileage}
                  onChange={(event) =>
                    setFormData({
                      ...formData,
                      mileage: Number(event.target.value),
                    })
                  }
                  className={inputClassName}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium text-[#394740]">
                Carburant
                <select
                  value={formData.fuel}
                  onChange={(event) => {
                    const fuel = vehicleFuels.find(
                      (option) => option === event.target.value,
                    );
                    if (fuel) setFormData({ ...formData, fuel });
                  }}
                  className={inputClassName}
                >
                  {vehicleFuels.map((fuel) => (
                    <option key={fuel} value={fuel}>
                      {getFuelLabel(fuel)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-[#394740]">
                Boîte de vitesses
                <select
                  value={formData.transmission}
                  onChange={(event) => {
                    const transmission = vehicleTransmissions.find(
                      (option) => option === event.target.value,
                    );
                    if (transmission) {
                      setFormData({ ...formData, transmission });
                    }
                  }}
                  className={inputClassName}
                >
                  {vehicleTransmissions.map((transmission) => (
                    <option key={transmission} value={transmission}>
                      {transmission}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium text-[#394740]">
                Type d’annonce
                <select
                  value={formData.listingType}
                  onChange={(event) => {
                    const listingType = vehicleListingTypes.find(
                      (option) => option === event.target.value,
                    );
                    if (listingType) {
                      setFormData({
                        ...formData,
                        listingType,
                        price:
                          listingType === "rent" ? null : formData.price ?? 0,
                        dailyRentalPrice:
                          listingType === "sale"
                            ? null
                            : formData.dailyRentalPrice,
                      });
                    }
                  }}
                  className={inputClassName}
                >
                  <option value="sale">À vendre</option>
                  <option
                    value="rent"
                    disabled={!isVehicleEligibleForRental(formData.year)}
                  >
                    À louer
                  </option>
                  <option
                    value="sale_and_rent"
                    disabled={!isVehicleEligibleForRental(formData.year)}
                  >
                    À vendre et à louer
                  </option>
                </select>
                {!isVehicleEligibleForRental(formData.year) && (
                  <span className="mt-1.5 block text-xs font-normal text-[#7a8780]">
                    Les véhicules de {getMinimumRentalYear() - 1} ou avant
                    sont automatiquement proposés à la vente seulement.
                  </span>
                )}
              </label>
              {includesSale && (
                <label className="text-sm font-medium text-[#394740]">
                  Prix de vente (TND)
                  <input
                    type="number"
                    required
                    min={1}
                    max={100_000_000}
                    value={formData.price ?? ""}
                    onChange={(event) =>
                      setFormData({
                        ...formData,
                        price:
                          event.target.value === ""
                            ? null
                            : Number(event.target.value),
                      })
                    }
                    className={inputClassName}
                    placeholder="Ex. 25 000"
                  />
                </label>
              )}
              {includesRental && (
                <label className="text-sm font-medium text-[#394740]">
                  Prix de location par jour (TND)
                  <input
                    type="number"
                    required
                    min={1}
                    max={100_000_000}
                    value={formData.dailyRentalPrice ?? ""}
                    onChange={(event) =>
                      setFormData({
                        ...formData,
                        dailyRentalPrice:
                          event.target.value === ""
                            ? null
                            : Number(event.target.value),
                      })
                    }
                    className={inputClassName}
                    placeholder="Ex. 120"
                  />
                </label>
              )}
              <label className="text-sm font-medium text-[#394740]">
                Ville
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={formData.location}
                  onChange={(event) =>
                    setFormData({ ...formData, location: event.target.value })
                  }
                  className={inputClassName}
                  placeholder="Ex. Tunis"
                />
              </label>
            </div>

            <label className="block text-sm font-medium text-[#394740]">
              Photo du véhicule (URL HTTPS)
              <input
                value={formData.imageUrl}
                onChange={(event) =>
                  setFormData({ ...formData, imageUrl: event.target.value })
                }
                maxLength={2048}
                className={inputClassName}
                placeholder="https://... ou /vehicles/ma-voiture.jpg"
              />
              <span className="mt-1 block text-xs font-normal text-[#7a8780]">
                Ajoutez une photo dont vous avez le droit d’utilisation.
              </span>
            </label>

            <label className="block text-sm font-medium text-[#394740]">
              Description
              <textarea
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                value={formData.description}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    description: event.target.value,
                  })
                }
                className="mt-1.5 w-full resize-y rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 py-3 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
                placeholder="Décrivez l’état du véhicule et ses équipements..."
              />
            </label>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] focus:outline-none focus:ring-2 focus:ring-[#9e5e73] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckCircleIcon className="h-4 w-4" />
                {saving
                  ? "Enregistrement..."
                  : editingId
                    ? "Enregistrer les modifications"
                    : "Publier l’annonce"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#dce3dc] px-4 text-sm font-medium text-[#52615a] transition hover:bg-[#f7f8f6]"
                >
                  Annuler
                </button>
              )}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
