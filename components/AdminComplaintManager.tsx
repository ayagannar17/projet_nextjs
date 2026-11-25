"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  EnvelopeIcon,
  MapPinIcon,
} from "@heroicons/react/24/outline";
import {
  complaintStatuses,
  isComplaintStatus,
  type ComplaintStatus,
} from "@/lib/complaints";

type AdminComplaint = {
  id: string;
  userName: string;
  userEmail: string;
  category: string;
  description: string;
  status: ComplaintStatus;
  vehicleName: string | null;
  adminResponse: string | null;
  createdAt: string;
  updatedAt: string;
};

type ComplaintDraft = {
  status: ComplaintStatus;
  adminResponse: string;
};

const statusLabels: Record<ComplaintStatus, string> = {
  received: "Reçue",
  in_review: "En traitement",
  resolved: "Résolue",
};

export default function AdminComplaintManager() {
  const [complaints, setComplaints] = useState<AdminComplaint[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ComplaintDraft>>({});
  const [filter, setFilter] = useState<"all" | ComplaintStatus>("all");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/complaints");
      const result: AdminComplaint[] | { message?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(
          !Array.isArray(result) && result.message
            ? result.message
            : "Impossible de charger les réclamations.",
        );
      }
      if (!Array.isArray(result)) {
        throw new Error("La réponse des réclamations est invalide.");
      }

      setComplaints(result);
      setDrafts(
        Object.fromEntries(
          result.map((complaint) => [
            complaint.id,
            {
              status: complaint.status,
              adminResponse: complaint.adminResponse || "",
            },
          ]),
        ),
      );
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger les réclamations.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  const visibleComplaints = useMemo(
    () =>
      complaints.filter(
        (complaint) => filter === "all" || complaint.status === filter,
      ),
    [complaints, filter],
  );

  const updateDraft = (
    complaintId: string,
    patch: Partial<ComplaintDraft>,
  ) => {
    setDrafts((current) => {
      const draft = current[complaintId];
      if (!draft) return current;

      return {
        ...current,
        [complaintId]: { ...draft, ...patch },
      };
    });
  };

  const saveComplaint = async (complaintId: string) => {
    const draft = drafts[complaintId];
    if (!draft) return;

    setSavingId(complaintId);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/complaints/${complaintId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result: {
        message?: string;
        status?: ComplaintStatus;
        adminResponse?: string | null;
        updatedAt?: string;
      } = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Impossible d’enregistrer le traitement.");
      }
      if (!isComplaintStatus(result.status) || !result.updatedAt) {
        throw new Error("La réponse de mise à jour est invalide.");
      }
      const updatedStatus = result.status;
      const updatedAt = result.updatedAt;

      setComplaints((current) =>
        current.map((complaint) =>
          complaint.id === complaintId
            ? {
                ...complaint,
                status: updatedStatus,
                adminResponse: result.adminResponse || null,
                updatedAt,
              }
            : complaint,
        ),
      );
      setNotice("Le traitement de la réclamation a été enregistré.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Impossible d’enregistrer le traitement.",
      );
    } finally {
      setSavingId(null);
    }
  };

  const inputClassName =
    "mt-1.5 h-11 w-full rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15";
  const filterClassName =
    "h-11 rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15";

  return (
    <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#66736d] transition hover:text-[#965d72]"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Retour à mon espace
      </Link>

      <div className="mb-7 mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#9e5e73]">Administration</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
            Traitement des réclamations
          </h1>
          <p className="mt-2 text-sm text-[#66736d]">
            Consultez les demandes des membres, ajoutez une réponse et mettez à
            jour leur statut.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadComplaints()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#dce3dc] bg-white px-4 py-2.5 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0] disabled:opacity-60"
        >
          <ArrowPathIcon className="h-4 w-4" />
          Actualiser
        </button>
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

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7ebe7] bg-white p-4">
        <p className="text-sm font-medium text-[#52615a]">
          {visibleComplaints.length} demande
          {visibleComplaints.length === 1 ? "" : "s"}
        </p>
        <label className="flex items-center gap-2 text-sm text-[#66736d]">
          Statut
          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value as "all" | ComplaintStatus)
            }
            className={filterClassName}
          >
            <option value="all">Tous</option>
            {complaintStatuses.map((status) => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
          Chargement des réclamations...
        </div>
      ) : visibleComplaints.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white px-6 py-12 text-center">
          <CheckCircleIcon className="mx-auto h-9 w-9 text-[#789080]" />
          <p className="mt-3 font-semibold text-[#17231f]">
            Aucune demande pour ce filtre
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {visibleComplaints.map((complaint) => {
            const draft = drafts[complaint.id];
            if (!draft) return null;

            return (
              <article
                key={complaint.id}
                className="rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#9e5e73]">
                      {complaint.category}
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-[#17231f]">
                      {complaint.userName}
                    </h2>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-[#66736d]">
                      <EnvelopeIcon className="h-4 w-4" />
                      <a
                        href={`mailto:${complaint.userEmail}`}
                        className="hover:text-[#965d72]"
                      >
                        {complaint.userEmail}
                      </a>
                    </p>
                    {complaint.vehicleName && (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#66736d]">
                        <MapPinIcon className="h-3.5 w-3.5" />
                        {complaint.vehicleName}
                      </p>
                    )}
                  </div>
                  <p className="text-xs text-[#7a8780]">
                    Reçue le{" "}
                    {new Intl.DateTimeFormat("fr-FR").format(
                      new Date(complaint.createdAt),
                    )}
                  </p>
                </div>

                <p className="mt-4 whitespace-pre-line rounded-xl bg-[#f7f8f6] p-4 text-sm leading-6 text-[#394740]">
                  {complaint.description}
                </p>

                <div className="mt-5 grid gap-4 md:grid-cols-[0.7fr_1.3fr]">
                  <label className="text-sm font-medium text-[#394740]">
                    Statut
                    <select
                      value={draft.status}
                      onChange={(event) =>
                        updateDraft(complaint.id, {
                          status: event.target.value as ComplaintStatus,
                        })
                      }
                      className={inputClassName}
                    >
                      {complaintStatuses.map((status) => (
                        <option key={status} value={status}>
                          {statusLabels[status]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm font-medium text-[#394740]">
                    Réponse de l’équipe
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={draft.adminResponse}
                      onChange={(event) =>
                        updateDraft(complaint.id, {
                          adminResponse: event.target.value,
                        })
                      }
                      className="mt-1.5 w-full resize-y rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 py-3 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
                      placeholder="Rédigez une réponse visible par le membre..."
                    />
                  </label>
                </div>

                <div className="mt-4 flex justify-end border-t border-[#edf0ed] pt-4">
                  <button
                    type="button"
                    onClick={() => void saveComplaint(complaint.id)}
                    disabled={savingId === complaint.id}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingId === complaint.id
                      ? "Enregistrement..."
                      : "Enregistrer le traitement"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
