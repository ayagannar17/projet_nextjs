import { demoVehicles, retiredDemoKeys } from "@/lib/demo-vehicles";

const demoFavoriteIds = new Set(
  demoVehicles.map((vehicle) => `demo:${vehicle.demoKey}`),
);
const retiredDemoFavoriteIds = new Set(
  retiredDemoKeys.map((demoKey) => `demo:${demoKey}`),
);

function getStorageKey(userEmail: string) {
  return `automarche-demo-favorites:${userEmail.trim().toLowerCase()}`;
}

export function getDemoFavoriteIds(userEmail: string | null | undefined) {
  if (!userEmail || typeof window === "undefined") return [];

  const saved = window.localStorage.getItem(getStorageKey(userEmail));
  if (!saved) return [];

  const parsed: unknown = JSON.parse(saved);
  if (
    !Array.isArray(parsed) ||
    !parsed.every(
      (id): id is string =>
        typeof id === "string" &&
        (demoFavoriteIds.has(id) || retiredDemoFavoriteIds.has(id)),
    )
  ) {
    throw new Error("La liste locale des favoris est invalide.");
  }

  const currentFavorites = [...new Set(parsed)].filter((id) =>
    demoFavoriteIds.has(id),
  );
  if (currentFavorites.length !== parsed.length) {
    window.localStorage.setItem(
      getStorageKey(userEmail),
      JSON.stringify(currentFavorites),
    );
  }

  return currentFavorites;
}

export function updateDemoFavorite(
  userEmail: string | null | undefined,
  vehicleId: string,
  isFavorite: boolean,
) {
  if (!userEmail) {
    throw new Error("Connectez-vous pour enregistrer ce favori.");
  }
  if (!demoFavoriteIds.has(vehicleId)) {
    throw new Error("Cet exemple de voiture n’est pas reconnu.");
  }

  const favorites = new Set(getDemoFavoriteIds(userEmail));
  if (isFavorite) {
    favorites.add(vehicleId);
  } else {
    favorites.delete(vehicleId);
  }

  window.localStorage.setItem(
    getStorageKey(userEmail),
    JSON.stringify([...favorites]),
  );
}
