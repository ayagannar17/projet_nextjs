import type { VehicleInput } from "@/lib/vehicle-validation";

type VehicleOffer = {
  listingType?: VehicleInput["listingType"];
  price: number | null;
  dailyRentalPrice?: number | null;
};

export type VehicleOfferMode = "sale" | "rent";

export function getVehicleOfferPrice(
  vehicle: VehicleOffer,
  mode: VehicleOfferMode,
): number | null {
  return mode === "rent"
    ? (vehicle.dailyRentalPrice ?? null)
    : vehicle.price;
}

export function getVehicleOfferLabel(
  listingType: VehicleInput["listingType"] | undefined,
): string {
  switch (listingType ?? "sale") {
    case "rent":
      return "Location";
    case "sale_and_rent":
      return "Vente et location";
    default:
      return "Vente";
  }
}

export function getFuelLabel(fuel: string): string {
  return fuel === "Diesel" ? "Diesel (gasoil)" : fuel;
}
