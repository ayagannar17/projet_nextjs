"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowPathIcon,
  MagnifyingGlassIcon,
  ShieldCheckIcon,
  UserCircleIcon,
} from "@heroicons/react/24/outline";
import { isUserStatus, type UserStatus } from "@/lib/user-status";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  status: UserStatus;
  isAdmin: boolean;
};

type UserFilter = "all" | UserStatus;

const statusLabels: Record<UserStatus, string> = {
  active: "Actif",
  suspended: "Suspendu",
};

export default function AdminUserManager() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [filter, setFilter] = useState<UserFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/users");
      const result: AdminUser[] | { message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(
          !Array.isArray(result) && result.message
            ? result.message
            : "Impossible de charger les utilisateurs.",
        );
      }
      if (!Array.isArray(result)) {
        throw new Error("La réponse des utilisateurs est invalide.");
      }

      setUsers(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger les utilisateurs.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const visibleUsers = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("fr");
    return users.filter((user) => {
      const matchesStatus = filter === "all" || user.status === filter;
      const matchesSearch =
        !normalizedSearch ||
        `${user.name} ${user.email}`.toLocaleLowerCase("fr").includes(normalizedSearch);
      return matchesStatus && matchesSearch;
    });
  }, [filter, search, users]);

  const changeStatus = async (user: AdminUser) => {
    const nextStatus: UserStatus =
      user.status === "active" ? "suspended" : "active";
    if (
      nextStatus === "suspended" &&
      !window.confirm(
        `Suspendre le compte de ${user.name} ? Cette personne ne pourra plus se connecter.`,
      )
    ) {
      return;
    }

    setSavingId(user.id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result: { id?: string; status?: unknown; message?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Impossible de mettre à jour cet utilisateur.",
        );
      }
      if (result.id !== user.id || !isUserStatus(result.status)) {
        throw new Error("La réponse de mise à jour est invalide.");
      }
      const updatedStatus = result.status;

      setUsers((current) =>
        current.map((item) =>
          item.id === user.id ? { ...item, status: updatedStatus } : item,
        ),
      );
      setNotice(
        nextStatus === "suspended"
          ? `Le compte de ${user.name} a été suspendu.`
          : `Le compte de ${user.name} a été réactivé.`,
      );
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Impossible de mettre à jour cet utilisateur.",
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#9e5e73]">Administration</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
            Gestion des utilisateurs
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#66736d]">
            Consultez les comptes et suspendez ou réactivez l’accès à la
            plateforme. Les comptes administrateurs sont protégés.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/annonces"
            className="inline-flex h-11 items-center rounded-xl border border-[#dce3dc] bg-white px-4 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0]"
          >
            Annonces
          </Link>
          <Link
            href="/admin/reclamations"
            className="inline-flex h-11 items-center rounded-xl border border-[#dce3dc] bg-white px-4 text-sm font-semibold text-[#965d72] transition hover:bg-[#f1f5f0]"
          >
            Réclamations
          </Link>
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] disabled:opacity-60"
          >
            <ArrowPathIcon className="h-4 w-4" />
            Actualiser
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
          <button
            type="button"
            onClick={() => void loadUsers()}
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

      <section className="mb-5 grid gap-3 rounded-2xl border border-[#e7ebe7] bg-white p-4 sm:grid-cols-[1fr_auto]">
        <label className="relative block">
          <span className="sr-only">Rechercher un utilisateur</span>
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#789080]" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher par nom ou adresse e-mail"
            className="h-11 w-full rounded-xl border border-[#dce3dc] bg-[#fbfcfa] pl-10 pr-3.5 text-sm text-[#17231f] outline-none transition placeholder:text-[#89948e] focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-[#66736d]">
          Statut
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as UserFilter)}
            className="h-11 rounded-xl border border-[#dce3dc] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15"
          >
            <option value="all">Tous les comptes</option>
            {Object.entries(statusLabels).map(([status, label]) => (
              <option key={status} value={status}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </section>

      <p className="mb-3 text-sm text-[#66736d]">
        {visibleUsers.length} compte{visibleUsers.length === 1 ? "" : "s"}
        {filter !== "all" ? ` ${statusLabels[filter].toLocaleLowerCase("fr")}` : ""}
      </p>

      {loading ? (
        <div className="rounded-2xl border border-[#e7ebe7] bg-white p-8 text-center text-sm text-[#66736d]">
          Chargement des utilisateurs...
        </div>
      ) : visibleUsers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#cbd6cc] bg-white px-6 py-12 text-center">
          <UserCircleIcon className="mx-auto h-9 w-9 text-[#789080]" />
          <p className="mt-3 font-semibold text-[#17231f]">
            Aucun compte trouvé
          </p>
          <p className="mt-1 text-sm text-[#66736d]">
            Modifiez la recherche ou le filtre sélectionné.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#e7ebe7] bg-white">
          <ul className="divide-y divide-[#edf0ed]">
            {visibleUsers.map((user) => (
              <li
                key={user.id}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f7e9ef] text-[#9e5e73]">
                    {user.isAdmin ? (
                      <ShieldCheckIcon className="h-5 w-5" />
                    ) : (
                      <UserCircleIcon className="h-5 w-5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-[#17231f]">
                        {user.name}
                      </h2>
                      {user.isAdmin && (
                        <span className="rounded-full bg-[#eef4ec] px-2.5 py-1 text-[11px] font-semibold text-[#805064]">
                          Administrateur
                        </span>
                      )}
                    </div>
                    <p className="mt-1 break-all text-sm text-[#66736d]">
                      {user.email}
                    </p>
                    <p className="mt-1 text-xs text-[#89948e]">
                      Inscrit le{" "}
                      {new Intl.DateTimeFormat("fr-FR").format(
                        new Date(user.createdAt),
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      user.status === "active"
                        ? "bg-[#f7e9ef] text-[#805064]"
                        : "bg-[#fff0e8] text-[#9a4f23]"
                    }`}
                  >
                    {statusLabels[user.status]}
                  </span>
                  {user.isAdmin ? (
                    <span className="text-xs text-[#89948e]">
                      Compte protégé
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void changeStatus(user)}
                      disabled={savingId === user.id}
                      className={`min-h-10 rounded-xl border px-3.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        user.status === "active"
                          ? "border-[#f0cdbb] text-[#9a4f23] hover:bg-[#fff7f2]"
                          : "border-[#e5c7d1] text-[#805064] hover:bg-[#fcf3f6]"
                      }`}
                    >
                      {savingId === user.id
                        ? "Mise à jour..."
                        : user.status === "active"
                          ? "Suspendre"
                          : "Réactiver"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
