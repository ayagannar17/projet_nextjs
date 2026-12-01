export const vehicleFuels = [
  "Essence",
  "Diesel",
  "Hybride",
  "Électrique",
] as const;

export const vehicleTransmissions = ["Manuelle", "Automatique"] as const;
export const vehicleListingTypes = ["sale", "rent", "sale_and_rent"] as const;
export const MAX_RENTAL_VEHICLE_AGE_YEARS = 5;

export type VehicleInput = {
  make: string;
  model: string;
  year: number;
  mileage: number;
  fuel: (typeof vehicleFuels)[number];
  transmission: (typeof vehicleTransmissions)[number];
  listingType: (typeof vehicleListingTypes)[number];
  price: number | null;
  dailyRentalPrice: number | null;
  location: string;
  description: string;
  imageUrl: string;
};

type VehicleInputResult =
  | { success: true; data: VehicleInput }
  | { success: false; message: string };

export function getMinimumRentalYear(currentYear = new Date().getFullYear()) {
  return currentYear - MAX_RENTAL_VEHICLE_AGE_YEARS;
}

export function isVehicleEligibleForRental(
  year: number,
  currentYear = new Date().getFullYear(),
) {
  return Number.isInteger(year) && year >= getMinimumRentalYear(currentYear);
}

export function getEffectiveVehicleOffer(vehicle: {
  year: number;
  listingType?: VehicleInput["listingType"] | null;
  dailyRentalPrice?: number | null;
}) {
  if (!isVehicleEligibleForRental(vehicle.year)) {
    return { listingType: "sale" as const, dailyRentalPrice: null };
  }

  return {
    listingType: vehicle.listingType ?? "sale",
    dailyRentalPrice: vehicle.dailyRentalPrice ?? null,
  };
}

function isVehicleFuel(value: unknown): value is VehicleInput["fuel"] {
  return (
    typeof value === "string" &&
    vehicleFuels.some((fuel) => fuel === value)
  );
}

function isVehicleTransmission(
  value: unknown,
): value is VehicleInput["transmission"] {
  return (
    typeof value === "string" &&
    vehicleTransmissions.some((transmission) => transmission === value)
  );
}

function isVehicleListingType(
  value: unknown,
): value is VehicleInput["listingType"] {
  return (
    typeof value === "string" &&
    vehicleListingTypes.some((listingType) => listingType === value)
  );
}

export function parseVehicleInput(input: unknown): VehicleInputResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { success: false, message: "Données invalides." };
  }

  const body = input as Record<string, unknown>;
  const make = typeof body.make === "string" ? body.make.trim() : "";
  const model = typeof body.model === "string" ? body.model.trim() : "";
  const location =
    typeof body.location === "string" ? body.location.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const imageUrl =
    typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
  const year = Number(body.year);
  const mileage = Number(body.mileage);
  let listingType =
    body.listingType === undefined
      ? "sale"
      : isVehicleListingType(body.listingType)
        ? body.listingType
        : null;
  const rawPrice = body.price;
  const rawDailyRentalPrice = body.dailyRentalPrice;
  const price =
    rawPrice === "" || rawPrice === null || rawPrice === undefined
      ? null
      : Number(rawPrice);
  let dailyRentalPrice =
    rawDailyRentalPrice === "" ||
    rawDailyRentalPrice === null ||
    rawDailyRentalPrice === undefined
      ? null
      : Number(rawDailyRentalPrice);

  if (make.length < 2 || make.length > 50) {
    return {
      success: false,
      message: "La marque doit contenir entre 2 et 50 caractères.",
    };
  }
  if (model.length < 1 || model.length > 60) {
    return {
      success: false,
      message: "Le modèle doit contenir entre 1 et 60 caractères.",
    };
  }
  if (
    !Number.isInteger(year) ||
    year < 1950 ||
    year > new Date().getFullYear() + 1
  ) {
    return { success: false, message: "L’année du véhicule est invalide." };
  }
  if (
    listingType === "rent" &&
    !isVehicleEligibleForRental(year) &&
    price === null
  ) {
    return {
      success: false,
      message:
        "Ce véhicule a plus de cinq ans : indiquez un prix de vente pour le publier uniquement à la vente.",
    };
  }
  if (
    listingType &&
    listingType !== "sale" &&
    !isVehicleEligibleForRental(year)
  ) {
    listingType = "sale";
    dailyRentalPrice = null;
  }
  const includesSale =
    listingType === "sale" || listingType === "sale_and_rent";
  const includesRental =
    listingType === "rent" || listingType === "sale_and_rent";
  if (!Number.isInteger(mileage) || mileage < 0 || mileage > 1_000_000) {
    return { success: false, message: "Le kilométrage est invalide." };
  }
  if (!isVehicleFuel(body.fuel)) {
    return { success: false, message: "Veuillez choisir un carburant valide." };
  }
  if (!isVehicleTransmission(body.transmission)) {
    return {
      success: false,
      message: "Veuillez choisir une transmission valide.",
    };
  }
  if (!listingType) {
    return {
      success: false,
      message: "Veuillez choisir la vente, la location ou les deux.",
    };
  }
  if (
    (includesSale &&
      (!Number.isInteger(price) || (price ?? 0) < 1 || (price ?? 0) > 100_000_000)) ||
    (!includesSale && price !== null)
  ) {
    return {
      success: false,
      message: "Le prix de vente indiqué est invalide.",
    };
  }
  if (
    (includesRental &&
      (!Number.isInteger(dailyRentalPrice) ||
        (dailyRentalPrice ?? 0) < 1 ||
        (dailyRentalPrice ?? 0) > 100_000_000)) ||
    (!includesRental && dailyRentalPrice !== null)
  ) {
    return {
      success: false,
      message: "Le tarif journalier de location indiqué est invalide.",
    };
  }
  if (location.length < 2 || location.length > 80) {
    return {
      success: false,
      message: "La ville doit contenir entre 2 et 80 caractères.",
    };
  }
  if (description.length < 10 || description.length > 2000) {
    return {
      success: false,
      message: "La description doit contenir entre 10 et 2 000 caractères.",
    };
  }
  if (imageUrl.length > 2048) {
    return { success: false, message: "L’adresse de la photo est trop longue." };
  }
  if (imageUrl) {
    const isLocalImagePath =
      /^\/[a-zA-Z0-9._/-]+$/.test(imageUrl) &&
      !imageUrl.startsWith("//") &&
      !imageUrl.includes("..");
    const hasUnsafeUrlCharacters = /[\u0000-\u0020"'`<>\\]/.test(imageUrl);
    let isSecureImageUrl = false;
    try {
      const parsedUrl = new URL(imageUrl);
      isSecureImageUrl =
        parsedUrl.protocol === "https:" &&
        !parsedUrl.username &&
        !parsedUrl.password &&
        !hasUnsafeUrlCharacters;
    } catch {
      isSecureImageUrl = false;
    }
    if (!isLocalImagePath && !isSecureImageUrl) {
      return {
        success: false,
        message: "La photo doit utiliser une adresse HTTPS ou une image du site.",
      };
    }
  }

  return {
    success: true,
    data: {
      make,
      model,
      year,
      mileage,
      fuel: body.fuel,
      transmission: body.transmission,
      listingType,
      price: includesSale ? price : null,
      dailyRentalPrice: includesRental ? dailyRentalPrice : null,
      location,
      description,
      imageUrl,
    },
  };
}
