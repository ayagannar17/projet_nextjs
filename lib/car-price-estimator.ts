export type CarPriceEstimateInput = {
  levy: number | null;
  manufacturer: string;
  model: string;
  year: number;
  category: string;
  leatherInterior: string;
  fuelType: string;
  engineVolume: number;
  turbo: boolean;
  mileage: number;
  cylinders: number;
  gearboxType: string;
  driveWheels: string;
  doors: string;
  wheel: string;
  color: string;
  airbags: number;
};

export type CarMarketEstimateInput = {
  manufacturer: string;
  model: string;
  year: number;
  mileage: number;
  fuelType: string;
  gearboxType: string;
  driveWheels?: string | null;
} & Partial<
  Pick<
    CarPriceEstimateInput,
    | "levy"
    | "category"
    | "leatherInterior"
    | "engineVolume"
    | "turbo"
    | "cylinders"
    | "doors"
    | "wheel"
    | "color"
    | "airbags"
  >
>;

export type CarPriceEstimateResult = {
  price: number;
  currency: "TND";
  method: "provided_model";
  modelPrice: number;
  modelCurrency: "USD";
  exchangeRate: number;
  exchangeRateDate: string;
  source: "best_model.joblib";
};

export function isCarPriceEstimateResult(
  value: unknown,
): value is CarPriceEstimateResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const result = value as Record<string, unknown>;

  return (
    typeof result.price === "number" &&
    Number.isFinite(result.price) &&
    result.price > 0 &&
    result.currency === "TND" &&
    result.method === "provided_model" &&
    typeof result.modelPrice === "number" &&
    Number.isFinite(result.modelPrice) &&
    result.modelPrice > 0 &&
    result.modelCurrency === "USD" &&
    typeof result.exchangeRate === "number" &&
    Number.isFinite(result.exchangeRate) &&
    result.exchangeRate > 0 &&
    typeof result.exchangeRateDate === "string" &&
    result.source === "best_model.joblib"
  );
}

export type CarPriceEstimateDefaults = CarPriceEstimateInput & {
  reference: {
    datasetId?: number;
    datasetPrice?: number;
    manufacturer: string;
    model: string;
    year: number;
    sameMake: boolean;
    sameModel: boolean;
  };
};

export const carPriceEstimateOptions = {
  manufacturers: [
    "ACURA",
    "ALFA ROMEO",
    "ASTON MARTIN",
    "AUDI",
    "BENTLEY",
    "BMW",
    "BUICK",
    "CADILLAC",
    "CHEVROLET",
    "CHRYSLER",
    "CITROEN",
    "DAEWOO",
    "DAIHATSU",
    "DODGE",
    "FERRARI",
    "FIAT",
    "FORD",
    "GAZ",
    "GMC",
    "GREATWALL",
    "HAVAL",
    "HONDA",
    "HUMMER",
    "HYUNDAI",
    "INFINITI",
    "ISUZU",
    "JAGUAR",
    "JEEP",
    "KIA",
    "LANCIA",
    "LAND ROVER",
    "LEXUS",
    "LINCOLN",
    "MASERATI",
    "MAZDA",
    "MERCEDES-BENZ",
    "MERCURY",
    "MINI",
    "MITSUBISHI",
    "NISSAN",
    "OPEL",
    "PEUGEOT",
    "PONTIAC",
    "PORSCHE",
    "RENAULT",
    "ROVER",
    "SAAB",
    "SATURN",
    "SCION",
    "SEAT",
    "SKODA",
    "SSANGYONG",
    "SUBARU",
    "SUZUKI",
    "TESLA",
    "TOYOTA",
    "UAZ",
    "VAZ",
    "VOLKSWAGEN",
    "VOLVO",
    "ZAZ",
    "სხვა",
  ],
  categories: [
    "Cabriolet",
    "Coupe",
    "Goods wagon",
    "Hatchback",
    "Jeep",
    "Limousine",
    "Microbus",
    "Minivan",
    "Pickup",
    "Sedan",
    "Universal",
  ],
  leatherInterior: ["No", "Yes"],
  fuelTypes: [
    "CNG",
    "Diesel",
    "Hybrid",
    "Hydrogen",
    "LPG",
    "Petrol",
    "Plug-in Hybrid",
  ],
  gearboxTypes: ["Automatic", "Manual", "Tiptronic", "Variator"],
  driveWheels: ["4x4", "Front", "Rear"],
  doors: ["2-3", "4-5", ">5"],
  wheels: ["Left wheel", "Right-hand drive"],
  colors: [
    "Beige",
    "Black",
    "Blue",
    "Brown",
    "Carnelian red",
    "Golden",
    "Green",
    "Grey",
    "Orange",
    "Pink",
    "Purple",
    "Red",
    "Silver",
    "Sky blue",
    "White",
    "Yellow",
  ],
} as const;
