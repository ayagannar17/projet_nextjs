"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { MAX_COMPARED_VEHICLES } from "@/lib/vehicle-comparison";
import { retiredDemoKeys } from "@/lib/demo-vehicles";

type CompareContextValue = {
  vehicleIds: string[];
  ready: boolean;
  storageError: string | null;
  addVehicle: (vehicleId: string) => void;
  removeVehicle: (vehicleId: string) => void;
  clearVehicles: () => void;
  clearStorageError: () => void;
};

const CompareContext = createContext<CompareContextValue | null>(null);
const storageKey = "automarche-comparison";
const retiredDemoIds = new Set(
  retiredDemoKeys.map((demoKey) => `demo:${demoKey}`),
);
const isComparableVehicleId = (id: unknown): id is string =>
  typeof id === "string" &&
  (/^[a-f\d]{24}$/i.test(id) || /^demo:[a-z0-9-]+$/.test(id));

export function CompareProvider({ children }: { children: ReactNode }) {
  const [vehicleIds, setVehicleIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (
          !Array.isArray(parsed) ||
          !parsed.every(isComparableVehicleId)
        ) {
          throw new Error("La sélection enregistrée est invalide.");
        }
        setVehicleIds(
          [...new Set(parsed)]
            .filter((id) => !retiredDemoIds.has(id))
            .slice(0, MAX_COMPARED_VEHICLES),
        );
      }
    } catch (error) {
      setStorageError(
        error instanceof Error
          ? error.message
          : "Impossible de restaurer la comparaison.",
      );
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;

    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(vehicleIds));
    } catch {
      setStorageError(
        "Le navigateur n’a pas pu enregistrer votre comparaison temporaire.",
      );
    }
  }, [ready, vehicleIds]);

  const addVehicle = useCallback((vehicleId: string) => {
    setVehicleIds((current) => {
      if (
        current.includes(vehicleId) ||
        !isComparableVehicleId(vehicleId) ||
        current.length >= MAX_COMPARED_VEHICLES
      ) {
        return current;
      }
      return [...current, vehicleId];
    });
  }, []);

  const removeVehicle = useCallback((vehicleId: string) => {
    setVehicleIds((current) =>
      current.filter((currentId) => currentId !== vehicleId),
    );
  }, []);

  const clearVehicles = useCallback(() => setVehicleIds([]), []);
  const clearStorageError = useCallback(() => setStorageError(null), []);

  const value = useMemo(
    () => ({
      vehicleIds,
      ready,
      storageError,
      addVehicle,
      removeVehicle,
      clearVehicles,
      clearStorageError,
    }),
    [
      vehicleIds,
      ready,
      storageError,
      addVehicle,
      removeVehicle,
      clearVehicles,
      clearStorageError,
    ],
  );

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export function useCompare() {
  const context = useContext(CompareContext);
  if (!context) {
    throw new Error("useCompare must be used within a CompareProvider.");
  }
  return context;
}

export function CompareFloatingBar() {
  const {
    vehicleIds,
    storageError,
    clearVehicles,
    clearStorageError,
  } = useCompare();

  if (vehicleIds.length === 0 && !storageError) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-4">
      {storageError && (
        <div
          role="alert"
          className="mx-auto mb-2 flex max-w-3xl items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 shadow-lg"
        >
          <span>{storageError}</span>
          <button
            type="button"
            onClick={clearStorageError}
            className="rounded p-1 hover:bg-amber-100"
            aria-label="Fermer le message"
          >
            <XMarkIcon className="h-4 w-4" />
          </button>
        </div>
      )}
      {vehicleIds.length > 0 && (
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dce7dc] bg-white p-3 shadow-xl shadow-[#402831]/15 sm:px-5">
          <p className="text-sm font-medium text-[#394740]">
            {vehicleIds.length} / {MAX_COMPARED_VEHICLES} voitures sélectionnées
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearVehicles}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#66736d] transition hover:bg-[#f1f5f0]"
            >
              Effacer
            </button>
            <Link
              href="/comparaison"
              className="rounded-xl bg-[#965d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754354]"
            >
              Comparer
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

