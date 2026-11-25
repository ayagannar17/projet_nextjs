"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChatBubbleLeftRightIcon,
  ClockIcon,
  MapPinIcon,
} from "@heroicons/react/24/outline";
import {
  complaintCategories,
  type ComplaintCategory,
  type ComplaintStatus,
} from "@/lib/complaints";

type ComplaintRecord = {
  id: string;
  category: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  vehicleId: string | null;
  vehicleName: string | null;
  adminResponse: string | null;
  createdAt: string;
};

type VehicleOption = {
  id: string;
  make: string;
  model: string;
  year: number;
};

const statusLabels: Record<ComplaintStatus, string> = {
  received: "Reçue",
  in_review: "En traitement",
  resolved: "Résolue",
};

export default function ComplaintManager() {
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [category, setCategory] = useState<ComplaintCategory>(
    complaintCategories[0],
  );
  const [description, setDescription] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vehicleError, setVehicleError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/complaints");
      const result: ComplaintRecord[] | { message?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(
          !Array.isArray(result) && result.message
            ? result.message
            : "Impossible de charger vos réclamations.",
        );
      }
      if (!Array.isArray(result)) {
        throw new Error("La réponse des réclamations est invalide.");
      }
      setComplaints(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger vos réclamations.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  useEffect(() => {
    let active = true;

    async function loadVehicleOptions() {
      try {
        const response = await fetch("/api/vehicles/public");
        const result: VehicleOption[] | { message?: string } =
          await response.json();

        if (!response.ok || !Array.isArray(result)) {
          throw new Error(
            !Array.isArray(result) && result.message
              ? result.message
              : "Impossible de charger les véhicules.",
          );
        }
        if (active) setVehicles(result);
      } catch (loadError) {
        if (active) {
          setVehicleError(
            loadError instanceof Error
              ? loadError.message
              : "Impossible de charger les véhicules.",
          );
        }
      }
    }

    void loadVehicleOptions();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          description,
          vehicleId: vehicleId || null,
        }),
      });
      const result: { message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Impossible d’envoyer la réclamation.");
      }

      setDescription("");
      setVehicleId("");
      setNotice(result.message || "Votre réclamation a été envoyée.");
      await loadComplaints();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Impossible d’envoyer la réclamation.",
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClassName =
    "mt-1.5 h-11 w-full rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15";

  return (
    <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#66736d] transition hover:text-[#965d72]"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Retour à mon espace
      </Link>

      <div className="mb-7 mt-5">
        <p className="text-sm font-semibold text-[#9e5e73]">Assistance</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
          Mes réclamations
        </h1>
        <p className="mt-2 text-sm text-[#66736d]">
          Envoyez une demande et suivez son état depuis votre espace.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
          <button
            type="button"
            onClick={() => void loadComplaints()}
            className="ml-2 font-semibold underline underline-offset-2"
          >
            Réessayer
          </button>
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="mb-5 rounded-xl border border-[#d6e8d2] bg-[#fcf3f6] p-4 text-sm text-[#805064]"
        >
          {notice}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f7e9ef] text-[#9e5e73]">
              <ChatBubbleLeftRightIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#9e5e73]">
                Nous contacter
              </p>
              <h2 className="font-semibold text-[#17231f]">
                Déposer une réclamation
              </h2>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <label className="block text-sm font-medium text-[#394740]">
              Catégorie
              <select
                value={category}
                onChange={(event) => {
                  const selected = complaintCategories.find(
                    (item) => item === event.target.value,
                  );
                  if (selected) setCategory(selected);
                }}
                className={inputClassName}
              >
                {complaintCategories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium text-[#394740]">
              Annonce concernée (facultatif)
              <select
                value={vehicleId}
                onChange={(event) => setVehicleId(event.target.value)}
                className={inputClassName}
              >
                <option value="">Aucune annonce précise</option>
                {vehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.make} {vehicle.model} ({vehicle.year})
                  </option>
                ))}
              </select>
            </label>
            {vehicleError && (
              <p className="text-xs text-amber-800" role="status">
                {vehicleError} Vous pouvez tout de même envoyer une réclamation
                générale.
              </p>
            )}

            <label className="block text-sm font-medium text-[#394740]">
              Décrivez le problème
              <textarea
                required
                minLength={10}
                maxLength={2000}
                rows={6}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="mt-1.5 w-full resize-y rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 py-3 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
                placeholder="Donnez-nous les détails nécessaires pour comprendre votre demande..."
              />
              <span className="mt-1 block text-right text-xs text-[#7a8780]">
                {description.length}/2 000
              </span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] focus:outline-none focus:ring-2 focus:ring-[#9e5e73] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Envoi en cours..." : "Envoyer la réclamation"}
              {!saving && <ArrowRightIcon className="h-4 w-4" />}
            </button>
          </form>
        </section>

        <section>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-[#17231f]">
                Historique
              </h2>
              <p className="mt-1 text-sm text-[#66736d]">
                {complaints.length}{" "}
                {complaints.length > 1 ? "demandes envoyées" : "demande envoyée"}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
              Chargement de l’historique...
            </div>
          ) : complaints.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white px-6 py-10 text-center">
              <ClockIcon className="mx-auto h-8 w-8 text-[#789080]" />
              <p className="mt-3 font-semibold text-[#17231f]">
                Aucune réclamation envoyée
              </p>
              <p className="mt-1 text-sm text-[#66736d]">
                Vos demandes et leur statut apparaîtront ici.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {complaints.map((complaint) => (
                <article
                  key={complaint.id}
                  className="rounded-2xl border border-[#e7ebe7] bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#9e5e73]">
                        {complaint.category}
                      </p>
                      <p className="mt-1 text-xs text-[#7a8780]">
                        {new Intl.DateTimeFormat("fr-FR").format(
                          new Date(complaint.createdAt),
                        )}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#f4f2e8] px-3 py-1 text-xs font-medium text-[#806d35]">
                      {statusLabels[complaint.status]}
                    </span>
                  </div>
                  {complaint.vehicleName && (
                    <p className="mt-3 inline-flex items-center gap-1 text-xs text-[#66736d]">
                      <MapPinIcon className="h-3.5 w-3.5" />
                      {complaint.vehicleName}
                    </p>
                  )}
                  {complaint.vehicleId && !complaint.vehicleName && (
                    <p className="mt-3 text-xs text-[#7a8780]">
                      L’annonce concernée n’est plus disponible.
                    </p>
                  )}
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#52615a]">
                    {complaint.description}
                  </p>
                  {complaint.adminResponse && (
                    <div className="mt-4 rounded-xl bg-[#f1f5f0] p-4">
                      <p className="text-xs font-semibold text-[#805064]">
                        Réponse de l’équipe
                      </p>
                      <p className="mt-1 text-sm leading-6 text-[#52615a]">
                        {complaint.adminResponse}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
