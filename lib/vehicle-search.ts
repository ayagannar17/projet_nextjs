import {
  vehicleFuels,
  vehicleTransmissions,
  type VehicleInput,
} from "@/lib/vehicle-validation";

export const vehicleSortOptions = [
  "recent",
  "price-asc",
  "price-desc",
  "year-desc",
  "mileage-asc",
] as const;

export type VehicleSortOption = (typeof vehicleSortOptions)[number];

export type VehicleSearchCriteria = {
  offerType: "sale" | "rent";
  search: string;
  make: string;
  location: string;
  minPrice: number | null;
  maxPrice: number | null;
  minYear: number | null;
  maxYear: number | null;
  fuel: VehicleInput["fuel"] | null;
  transmission: VehicleInput["transmission"] | null;
  sort: VehicleSortOption;
};

export type SearchableVehicle = {
  make: string;
  model: string;
  year: number;
  mileage: number;
  fuel: string;
  transmission: string;
  listingType?: "sale" | "rent" | "sale_and_rent";
  price: number | null;
  dailyRentalPrice?: number | null;
  location: string;
};

type SearchCriteriaResult =
  | { success: true; data: VehicleSearchCriteria }
  | { success: false; message: string };

export const emptyVehicleSearchCriteria: VehicleSearchCriteria = {
  offerType: "sale",
  search: "",
  make: "",
  location: "",
  minPrice: null,
  maxPrice: null,
  minYear: null,
  maxYear: null,
  fuel: null,
  transmission: null,
  sort: "recent",
};

export function isVehicleSortOption(
  value: unknown,
): value is VehicleSortOption {
  return (
    typeof value === "string" &&
    vehicleSortOptions.some((option) => option === value)
  );
}

export function filterVehicleCatalog<T extends SearchableVehicle>(
  vehicles: readonly T[],
  criteria: VehicleSearchCriteria,
): T[] {
  const normalizedSearch = criteria.search.trim().toLocaleLowerCase("fr");
  const normalizedMake = criteria.make.trim().toLocaleLowerCase("fr");
  const normalizedLocation = criteria.location.trim().toLocaleLowerCase("fr");
  const filtered = vehicles.filter((vehicle) => {
    const listingType = vehicle.listingType ?? "sale";
    const offerPrice =
      criteria.offerType === "rent"
        ? (vehicle.dailyRentalPrice ?? null)
        : vehicle.price;
    const searchableText =
      `${vehicle.make} ${vehicle.model} ${vehicle.location}`.toLocaleLowerCase(
        "fr",
      );
    return (
      (criteria.offerType === "rent"
        ? listingType === "rent" || listingType === "sale_and_rent"
        : listingType === "sale" || listingType === "sale_and_rent") &&
      (!normalizedSearch || searchableText.includes(normalizedSearch)) &&
      (!normalizedMake ||
        vehicle.make.toLocaleLowerCase("fr").includes(normalizedMake)) &&
      (!normalizedLocation ||
        vehicle.location.toLocaleLowerCase("fr").includes(normalizedLocation)) &&
      (criteria.minPrice === null ||
        (offerPrice !== null && offerPrice >= criteria.minPrice)) &&
      (criteria.maxPrice === null ||
        (offerPrice !== null && offerPrice <= criteria.maxPrice)) &&
      (criteria.minYear === null || vehicle.year >= criteria.minYear) &&
      (criteria.maxYear === null || vehicle.year <= criteria.maxYear) &&
      (!criteria.fuel || vehicle.fuel === criteria.fuel) &&
      (!criteria.transmission || vehicle.transmission === criteria.transmission)
    );
  });

  return filtered.sort((left, right) => {
    const leftPrice =
      criteria.offerType === "rent"
        ? (left.dailyRentalPrice ?? 0)
        : (left.price ?? 0);
    const rightPrice =
      criteria.offerType === "rent"
        ? (right.dailyRentalPrice ?? 0)
        : (right.price ?? 0);
    switch (criteria.sort) {
      case "price-asc":
        return leftPrice - rightPrice;
      case "price-desc":
        return rightPrice - leftPrice;
      case "year-desc":
        return right.year - left.year;
      case "mileage-asc":
        return left.mileage - right.mileage;
      default:
        return 0;
    }
  });
}

function readText(
  value: unknown,
  maximumLength: number,
): string | undefined {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  return normalized.length <= maximumLength ? normalized : undefined;
}

function readInteger(
  value: unknown,
  minimum: number,
  maximum: number,
): number | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    return undefined;
  }
  return parsed;
}

export function parseVehicleSearchCriteria(
  value: unknown,
): SearchCriteriaResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { success: false, message: "Les critères de recherche sont invalides." };
  }

  const criteria = value as Record<string, unknown>;
  const rawOfferType = criteria.offerType ?? criteria.type;
  const offerType =
    rawOfferType === undefined || rawOfferType === ""
      ? "sale"
      : rawOfferType === "sale" || rawOfferType === "rent"
        ? rawOfferType
        : undefined;
  const search = readText(criteria.search, 80);
  const make = readText(criteria.make, 50);
  const location = readText(criteria.location, 80);
  const minPrice = readInteger(criteria.minPrice, 1, 100_000_000);
  const maxPrice = readInteger(criteria.maxPrice, 1, 100_000_000);
  const minYear = readInteger(criteria.minYear, 1950, 2100);
  const maxYear = readInteger(criteria.maxYear, 1950, 2100);
  const fuel =
    criteria.fuel === undefined || criteria.fuel === null || criteria.fuel === ""
      ? null
      : vehicleFuels.find((option) => option === criteria.fuel);
  const transmission =
    criteria.transmission === undefined ||
    criteria.transmission === null ||
    criteria.transmission === ""
      ? null
      : vehicleTransmissions.find(
          (option) => option === criteria.transmission,
        );
  const sort =
    criteria.sort === undefined || criteria.sort === ""
      ? "recent"
      : criteria.sort;

  if (
    search === undefined ||
    offerType === undefined ||
    make === undefined ||
    location === undefined ||
    minPrice === undefined ||
    maxPrice === undefined ||
    minYear === undefined ||
    maxYear === undefined ||
    (criteria.fuel !== undefined &&
      criteria.fuel !== null &&
      criteria.fuel !== "" &&
      fuel === undefined) ||
    (criteria.transmission !== undefined &&
      criteria.transmission !== null &&
      criteria.transmission !== "" &&
      transmission === undefined) ||
    !isVehicleSortOption(sort)
  ) {
    return { success: false, message: "Un ou plusieurs critères sont invalides." };
  }
  if (
    (minPrice !== null && maxPrice !== null && minPrice > maxPrice) ||
    (minYear !== null && maxYear !== null && minYear > maxYear)
  ) {
    return {
      success: false,
      message: "Les limites minimum et maximum sont inversées.",
    };
  }

  return {
    success: true,
    data: {
      offerType,
      search,
      make,
      location,
      minPrice,
      maxPrice,
      minYear,
      maxYear,
      fuel: fuel ?? null,
      transmission: transmission ?? null,
      sort,
    },
  };
}

export function buildVehicleSearchParams(
  criteria: VehicleSearchCriteria,
  options: { page?: number; limit?: number } = {},
) {
  const params = new URLSearchParams();
  if (criteria.offerType === "rent") {
    params.set("type", criteria.offerType);
  }
  if (criteria.search) params.set("search", criteria.search);
  if (criteria.make) params.set("make", criteria.make);
  if (criteria.location) params.set("location", criteria.location);
  if (criteria.minPrice !== null) {
    params.set("minPrice", String(criteria.minPrice));
  }
  if (criteria.maxPrice !== null) {
    params.set("maxPrice", String(criteria.maxPrice));
  }
  if (criteria.minYear !== null) {
    params.set("minYear", String(criteria.minYear));
  }
  if (criteria.maxYear !== null) {
    params.set("maxYear", String(criteria.maxYear));
  }
  if (criteria.fuel) params.set("fuel", criteria.fuel);
  if (criteria.transmission) {
    params.set("transmission", criteria.transmission);
  }
  params.set("sort", criteria.sort);
  if (options.page !== undefined) params.set("page", String(options.page));
  if (options.limit !== undefined) params.set("limit", String(options.limit));
  return params;
}
