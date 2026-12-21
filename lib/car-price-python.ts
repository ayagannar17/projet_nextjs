import { existsSync } from "node:fs";
import { join } from "node:path";

export function getCarPricePythonExecutable() {
  const configuredPython = process.env.CAR_PRICE_PYTHON?.trim();
  if (configuredPython) return configuredPython;

  const localPython = join(
    process.cwd(),
    ".venv",
    process.platform === "win32" ? "Scripts" : "bin",
    process.platform === "win32" ? "python.exe" : "python",
  );
  return existsSync(localPython) ? localPython : "python";
}
