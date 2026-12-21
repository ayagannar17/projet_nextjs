import { spawn } from "node:child_process";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { getCarPricePythonExecutable } from "@/lib/car-price-python";
import {
  carPriceEstimateOptions,
  type CarMarketEstimateInput,
  type CarPriceEstimateResult,
} from "@/lib/car-price-estimator";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isNumberInRange(
  value: unknown,
  minimum: number,
  maximum: number,
  integer = false,
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum &&
    (!integer || Number.isInteger(value))
  );
}

function isStringOption(
  value: unknown,
  options: readonly string[],
): value is string {
  return typeof value === "string" && options.includes(value);
}

function isNullableNumberInRange(
  value: unknown,
  minimum: number,
  maximum: number,
): value is number | null {
  return value === null || isNumberInRange(value, minimum, maximum);
}

function parseEstimateInput(value: unknown): CarMarketEstimateInput | null {
  if (!isRecord(value)) {
    return null;
  }

  if (
    typeof value.manufacturer !== "string" ||
    value.manufacturer.trim().length < 2 ||
    value.manufacturer.trim().length > 50 ||
    typeof value.model !== "string" ||
    value.model.trim().length < 1 ||
    value.model.trim().length > 100 ||
    !isNumberInRange(value.year, 1939, 2100, true) ||
    typeof value.fuelType !== "string" ||
    value.fuelType.trim().length < 1 ||
    value.fuelType.trim().length > 30 ||
    !isNumberInRange(value.mileage, 0, 2_000_000, true) ||
    typeof value.gearboxType !== "string" ||
    value.gearboxType.trim().length < 1 ||
    value.gearboxType.trim().length > 30 ||
    (value.driveWheels !== undefined &&
      value.driveWheels !== null &&
      (typeof value.driveWheels !== "string" ||
        value.driveWheels.trim().length < 1 ||
        value.driveWheels.trim().length > 20))
  ) {
    return null;
  }

  const commonInput: CarMarketEstimateInput = {
    manufacturer: value.manufacturer.trim(),
    model: value.model.trim(),
    year: value.year,
    fuelType: value.fuelType.trim(),
    mileage: value.mileage,
    gearboxType: value.gearboxType.trim(),
    driveWheels: typeof value.driveWheels === "string"
      ? value.driveWheels.trim()
      : null,
  };

  const profileKeys = [
    "levy",
    "category",
    "leatherInterior",
    "engineVolume",
    "turbo",
    "cylinders",
    "doors",
    "wheel",
    "color",
    "airbags",
  ];
  const hasProfile = profileKeys.some((key) =>
    Object.prototype.hasOwnProperty.call(value, key),
  );
  if (!hasProfile) {
    return commonInput;
  }

  const levy = value.levy;
  if (
    !isNullableNumberInRange(levy, 0, 100_000) ||
    !isStringOption(value.category, carPriceEstimateOptions.categories) ||
    !isStringOption(
      value.leatherInterior,
      carPriceEstimateOptions.leatherInterior,
    ) ||
    !isNumberInRange(value.engineVolume, 0, 20) ||
    typeof value.turbo !== "boolean" ||
    !isNumberInRange(value.cylinders, 1, 16, true) ||
    !isStringOption(value.doors, carPriceEstimateOptions.doors) ||
    !isStringOption(value.wheel, carPriceEstimateOptions.wheels) ||
    !isStringOption(value.color, carPriceEstimateOptions.colors) ||
    !isNumberInRange(value.airbags, 0, 16, true)
  ) {
    return null;
  }

  return {
    ...commonInput,
    levy,
    category: value.category,
    leatherInterior: value.leatherInterior,
    engineVolume: value.engineVolume,
    turbo: value.turbo,
    cylinders: value.cylinders,
    doors: value.doors,
    wheel: value.wheel,
    color: value.color,
    airbags: value.airbags,
  };
}

function predictPrice(
  input: CarMarketEstimateInput,
): Promise<CarPriceEstimateResult> {
  return new Promise((resolve, reject) => {
    const scriptPath = join(process.cwd(), "ml", "predict.py");
    const child = spawn(getCarPricePythonExecutable(), [scriptPath], {
      cwd: process.cwd(),
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: "utf-8" },
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error("Le calcul du prix a dépassé le délai autorisé."));
    }, 30_000);

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timeout);
      if (code !== 0) {
        reject(new Error(stderr.trim() || `Python exited with code ${code}.`));
        return;
      }

      try {
        const result: unknown = JSON.parse(stdout);
        if (!isRecord(result)) {
          throw new Error("Réponse de l’estimateur invalide.");
        }
        if (typeof result.error === "string") {
          reject(
            Object.assign(new Error(result.error), {
              invalidInput: result.unavailable !== true,
              estimateUnavailable: result.unavailable === true,
            }),
          );
          return;
        }
        if (
          !isNumberInRange(result.price, 1, 1_000_000_000) ||
          result.currency !== "TND" ||
          result.method !== "provided_model" ||
          !isNumberInRange(result.modelPrice, 0.01, 1_000_000_000) ||
          result.modelCurrency !== "USD" ||
          !isNumberInRange(result.exchangeRate, 0.01, 1_000_000) ||
          typeof result.exchangeRateDate !== "string" ||
          result.source !== "best_model.joblib"
        ) {
          throw new Error("Le service a retourné une estimation invalide.");
        }
        resolve({
          price: result.price,
          currency: "TND",
          method: "provided_model",
          modelPrice: result.modelPrice,
          modelCurrency: "USD",
          exchangeRate: result.exchangeRate,
          exchangeRateDate: result.exchangeRateDate,
          source: "best_model.joblib",
        });
      } catch (error) {
        reject(error);
      }
    });
    child.stdin.end(JSON.stringify(input));
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Le contenu de la requête est invalide." },
      { status: 400 },
    );
  }

  const input = parseEstimateInput(body);
  if (!input) {
    return NextResponse.json(
      {
        message:
          "Veuillez renseigner la marque, le modèle, l’année, le kilométrage, le carburant et la boîte.",
      },
      { status: 400 },
    );
  }

  try {
    const estimate = await predictPrice(input);
    return NextResponse.json(estimate);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "estimateUnavailable" in error &&
      error.estimateUnavailable === true
    ) {
      return NextResponse.json(
        {
          message:
            error instanceof Error
              ? error.message
              : "Pas assez d’annonces tunisiennes similaires.",
        },
        { status: 422 },
      );
    }

    if (
      error &&
      typeof error === "object" &&
      "invalidInput" in error &&
      error.invalidInput === true
    ) {
      return NextResponse.json(
        { message: error instanceof Error ? error.message : "Valeur invalide." },
        { status: 422 },
      );
    }

    console.error("Car price estimation error:", error);
    return NextResponse.json(
      {
        message:
          "Le service d’estimation est indisponible. Vérifiez Python et les données des annonces tunisiennes.",
      },
      { status: 503 },
    );
  }
}
