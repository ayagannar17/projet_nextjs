import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { getAuthenticatedUserEmail } from "@/lib/session";
import { MAX_COMPARED_VEHICLES } from "@/lib/vehicle-comparison";
import {
  getEffectiveVehicleOffer,
  getMinimumRentalYear,
  vehicleFuels,
  vehicleTransmissions,
} from "@/lib/vehicle-validation";
import {
  isVehicleSortOption,
  type VehicleSortOption,
} from "@/lib/vehicle-search";
import {
  retiredDemoKeys,
  WALLYS_DEMO_KEY,
} from "@/lib/demo-vehicles";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

type PublicVehicleFilter = {
  _id?: { $in?: string[]; $nin?: string[] };
  moderationStatus: { $nin: ("hidden" | "pending")[] };
  make?: RegExp;
  fuel?: (typeof vehicleFuels)[number];
  transmission?: (typeof vehicleTransmissions)[number];
  demoKey?: { $nin: string[] };
  location?: RegExp;
  $and?: {
    $or: (
      | { make?: RegExp; model?: RegExp; location?: RegExp }
      | {
          listingType?:
            | "sale"
            | "rent"
            | "sale_and_rent"
            | { $exists: false };
        }
      | {
          listingType: "rent";
          year: { $lt: number };
        }
    )[];
  }[];
  price?: { $gte?: number; $lte?: number };
  dailyRentalPrice?: { $gte?: number; $lte?: number };
  year?: { $gte?: number; $lte?: number; $lt?: number };
};

const sortOptions: Record<VehicleSortOption, Record<string, 1 | -1>> = {
  recent: { createdAt: -1 },
  "price-asc": { price: 1, createdAt: -1 },
  "price-desc": { price: -1, createdAt: -1 },
  "year-desc": { year: -1, createdAt: -1 },
  "mileage-asc": { mileage: 1, createdAt: -1 },
};

function parseInteger(
  value: string | null,
  minimum: number,
  maximum: number,
): number | null | undefined {
  if (value === null || value.trim() === "") return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    return undefined;
  }
  return parsed;
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function invalidSearchResponse(message: string) {
  return NextResponse.json({ message }, { status: 400 });
}

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const idsParameter = searchParams.get("ids");
  let requestedIds: string[] | null = null;

  if (idsParameter !== null) {
    requestedIds = Array.from(
      new Set(idsParameter.split(",").map((id) => id.trim()).filter(Boolean)),
    );
    if (
      requestedIds.length === 0 ||
      requestedIds.length > MAX_COMPARED_VEHICLES ||
      !requestedIds.every((id) => mongoose.isValidObjectId(id))
    ) {
      return NextResponse.json(
        { message: "La sélection de véhicules est invalide." },
        { status: 400 },
      );
    }
  }

  const pageValue = parseInteger(searchParams.get("page"), 1, 100_000);
  const limitValue = parseInteger(searchParams.get("limit"), 1, 60);
  if (pageValue === undefined || limitValue === undefined) {
    return invalidSearchResponse("La page ou la limite demandée est invalide.");
  }
  const page = pageValue ?? 1;
  const limit = limitValue ?? 60;

  const make = searchParams.get("make")?.trim() || "";
  const modelOrLocation = searchParams.get("search")?.trim() || "";
  const location = searchParams.get("location")?.trim() || "";
  if (make.length > 50 || modelOrLocation.length > 80 || location.length > 80) {
    return invalidSearchResponse("Un critère de recherche est trop long.");
  }

  const fuel = searchParams.get("fuel");
  const transmission = searchParams.get("transmission");
  const requestedOfferType = searchParams.get("type") ?? "sale";
  if (requestedOfferType !== "sale" && requestedOfferType !== "rent") {
    return invalidSearchResponse("Le mode vente/location sélectionné est invalide.");
  }
  const offerType = requestedOfferType;
  const selectedFuel = vehicleFuels.find((option) => option === fuel);
  const selectedTransmission = vehicleTransmissions.find(
    (option) => option === transmission,
  );
  if (fuel && !selectedFuel) {
    return invalidSearchResponse("Le carburant sélectionné est invalide.");
  }
  if (transmission && !selectedTransmission) {
    return invalidSearchResponse("La transmission sélectionnée est invalide.");
  }

  const minPrice = parseInteger(
    searchParams.get("minPrice"),
    1,
    100_000_000,
  );
  const maxPrice = parseInteger(
    searchParams.get("maxPrice"),
    1,
    100_000_000,
  );
  const minYear = parseInteger(searchParams.get("minYear"), 1950, 2100);
  const maxYear = parseInteger(searchParams.get("maxYear"), 1950, 2100);
  if (
    minPrice === undefined ||
    maxPrice === undefined ||
    minYear === undefined ||
    maxYear === undefined
  ) {
    return invalidSearchResponse("Un prix ou une année est invalide.");
  }
  if (
    (minPrice !== null && maxPrice !== null && minPrice > maxPrice) ||
    (minYear !== null && maxYear !== null && minYear > maxYear)
  ) {
    return invalidSearchResponse("Les limites minimum et maximum sont inversées.");
  }

  const sortParameter = searchParams.get("sort") || "recent";
  if (!isVehicleSortOption(sortParameter)) {
    return invalidSearchResponse("Le tri sélectionné est invalide.");
  }
  const sort = sortParameter;

  const filter: PublicVehicleFilter = {
    moderationStatus: { $nin: ["hidden", "pending"] },
    demoKey: { $nin: [...retiredDemoKeys] },
  };
  const requestedSort: Record<string, 1 | -1> =
    sort === "price-asc" || sort === "price-desc"
      ? {
          [offerType === "rent" ? "dailyRentalPrice" : "price"]:
            sort === "price-asc" ? 1 : -1,
          createdAt: -1,
        }
      : sortOptions[sort];
  if (requestedIds) {
    filter._id = { $in: requestedIds };
  } else {
    const clauses: NonNullable<PublicVehicleFilter["$and"]> = [
      {
        $or:
          offerType === "rent"
            ? [
                { listingType: "rent" },
                { listingType: "sale_and_rent" },
              ]
            : [
                { listingType: "sale" },
                { listingType: "sale_and_rent" },
                {
                  listingType: "rent",
                  year: { $lt: getMinimumRentalYear() },
                },
                { listingType: { $exists: false } },
              ],
      },
    ];
    if (make) filter.make = new RegExp(escapeRegex(make), "i");
    if (selectedFuel) filter.fuel = selectedFuel;
    if (selectedTransmission) filter.transmission = selectedTransmission;
    if (location) filter.location = new RegExp(escapeRegex(location), "i");
    if (modelOrLocation) {
      const searchRegex = new RegExp(escapeRegex(modelOrLocation), "i");
      clauses.push({
        $or: [
          { make: searchRegex },
          { model: searchRegex },
          { location: searchRegex },
        ],
      });
    }

    const priceRange: { $gte?: number; $lte?: number } = {};
    if (minPrice !== null) priceRange.$gte = minPrice;
    if (maxPrice !== null) priceRange.$lte = maxPrice;
    if (Object.keys(priceRange).length > 0) {
      if (offerType === "rent") filter.dailyRentalPrice = priceRange;
      else filter.price = priceRange;
    }

    const yearRange: { $gte?: number; $lte?: number } = {};
    if (offerType === "rent") {
      yearRange.$gte = Math.max(minYear ?? getMinimumRentalYear(), getMinimumRentalYear());
    } else if (minYear !== null) {
      yearRange.$gte = minYear;
    }
    if (maxYear !== null) yearRange.$lte = maxYear;
    if (Object.keys(yearRange).length > 0) filter.year = yearRange;
    filter.$and = clauses;
  }

  try {
    const userEmail = await getAuthenticatedUserEmail();
    await connectDB();
    const wallysListings = await Vehicle.find({
      make: /^Wallys$/i,
      model: /^Izis$/i,
      moderationStatus: { $nin: ["hidden", "pending"] },
      demoKey: { $nin: [...retiredDemoKeys] },
    })
      .select("_id demoKey createdAt")
      .sort({ createdAt: 1, _id: 1 })
      .lean();
    const hasExistingWallys = wallysListings.some(
      (vehicle) => !vehicle.demoKey,
    );
    const wallysDemos = wallysListings.filter(
      (vehicle) => vehicle.demoKey === WALLYS_DEMO_KEY,
    );
    const duplicateWallysIds = hasExistingWallys
      ? wallysDemos.map((vehicle) => vehicle._id.toString())
      : wallysDemos.slice(1).map((vehicle) => vehicle._id.toString());

    if (duplicateWallysIds.length > 0) {
      filter._id = {
        ...filter._id,
        $nin: duplicateWallysIds,
      };
    }

    const baseFilter: PublicVehicleFilter = {
      moderationStatus: { $nin: ["hidden", "pending"] },
      demoKey: { $nin: [...retiredDemoKeys] },
    };
    if (duplicateWallysIds.length > 0) {
      baseFilter._id = { $nin: duplicateWallysIds };
    }
    const realCatalogFilter = {
      moderationStatus: { $nin: ["hidden", "pending"] },
      demoKey: { $exists: false },
    };
    const [total, catalogTotal, realCatalogTotal, vehicles] = await Promise.all([
      Vehicle.countDocuments(filter),
      Vehicle.countDocuments(baseFilter),
      Vehicle.countDocuments(realCatalogFilter),
      Vehicle.find(filter)
        .select(
          "make model year mileage fuel transmission listingType price dailyRentalPrice location description imageUrl demoKey createdAt sellerEmail soldByPurchaseRequestId",
        )
        .sort(requestedIds ? sortOptions.recent : requestedSort)
        .skip(requestedIds ? 0 : (page - 1) * limit)
        .limit(requestedIds ? MAX_COMPARED_VEHICLES : limit)
        .lean(),
    ]);

    return NextResponse.json(
      vehicles.map(
        ({ _id, sellerEmail, soldByPurchaseRequestId, ...vehicle }) => ({
          ...vehicle,
          id: _id.toString(),
          isSold: Boolean(soldByPurchaseRequestId),
          isOwnListing: Boolean(
            userEmail &&
              !vehicle.demoKey &&
              sellerEmail?.toLowerCase() === userEmail,
          ),
          ...getEffectiveVehicleOffer(vehicle),
          price: vehicle.price ?? null,
        }),
      ),
      {
        headers: {
          "X-Total-Count": String(total),
          "X-Catalog-Count": String(catalogTotal),
          "X-Real-Catalog-Count": String(realCatalogTotal),
          "X-Current-Page": String(page),
          "X-Page-Size": String(requestedIds ? MAX_COMPARED_VEHICLES : limit),
        },
      },
    );
  } catch (error) {
    console.error("Public vehicle listing fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger les annonces pour le moment." },
      { status: 500 },
    );
  }
}
