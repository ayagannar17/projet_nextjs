import { spawn } from "node:child_process";
import { join } from "node:path";
import { getCarPricePythonExecutable } from "@/lib/car-price-python";
import type { CarPriceEstimateDefaults } from "@/lib/car-price-estimator";

type VehicleReference = {
  make: string;
  model: string;
  year: number;
  mileage: number;
  fuel: string;
  transmission: string;
};

function isCarPriceEstimateDefaults(
  value: unknown,
): value is CarPriceEstimateDefaults | null {
  if (value === null) {
    return true;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const defaults = value as Partial<CarPriceEstimateDefaults>;
  return Boolean(
    typeof defaults.levy === "number" &&
      typeof defaults.manufacturer === "string" &&
      typeof defaults.model === "string" &&
      typeof defaults.year === "number" &&
      typeof defaults.category === "string" &&
      typeof defaults.leatherInterior === "string" &&
      typeof defaults.fuelType === "string" &&
      typeof defaults.engineVolume === "number" &&
      typeof defaults.turbo === "boolean" &&
      typeof defaults.mileage === "number" &&
      typeof defaults.cylinders === "number" &&
      typeof defaults.gearboxType === "string" &&
      typeof defaults.driveWheels === "string" &&
      typeof defaults.doors === "string" &&
      typeof defaults.wheel === "string" &&
      typeof defaults.color === "string" &&
      typeof defaults.airbags === "number" &&
      typeof defaults.reference?.manufacturer === "string" &&
      typeof defaults.reference.model === "string" &&
      typeof defaults.reference.year === "number" &&
      typeof defaults.reference.sameMake === "boolean" &&
      typeof defaults.reference.sameModel === "boolean" &&
      typeof defaults.reference.datasetId === "number" &&
      typeof defaults.reference.datasetPrice === "number",
  );
}

export function getCarPriceEstimateDefaults(
  vehicle: VehicleReference,
): Promise<CarPriceEstimateDefaults | null> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      getCarPricePythonExecutable(),
      [join(process.cwd(), "ml", "predict.py"), "--defaults"],
      {
        cwd: process.cwd(),
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: "utf-8" },
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    let stdout = "";
    let stderr = "";
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error("Le chargement des caractéristiques a expiré."));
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
        reject(
          new Error(
            stderr.trim() ||
              `Le chargement des caractéristiques a échoué (code ${code}).`,
          ),
        );
        return;
      }

      try {
        const result: unknown = JSON.parse(stdout);
        if (
          result &&
          typeof result === "object" &&
          "error" in result &&
          typeof result.error === "string"
        ) {
          reject(new Error(result.error));
          return;
        }
        if (!isCarPriceEstimateDefaults(result)) {
          throw new Error("Les caractéristiques du CSV sont invalides.");
        }
        resolve(result);
      } catch (error) {
        reject(error);
      }
    });
    child.stdin.end(JSON.stringify(vehicle));
  });
}
