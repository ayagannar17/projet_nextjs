import json
import joblib
import math
import re
import statistics
import sys
import unicodedata
from datetime import datetime
from difflib import SequenceMatcher
from pathlib import Path

import pandas as pd


DATA_PATH = Path(__file__).with_name("car_price_prediction.csv")
TUNISIAN_LISTINGS_PATH = Path(__file__).with_name("tunisia_used_car_ads.csv")
MODEL_PATH = Path(__file__).with_name("best_model.joblib")
SCALER_PATH = Path(__file__).with_name("scaler.pkl")
DEFAULT_LEVY = 781
DOOR_LABELS = {"02-Mar": "2-3", "04-May": "4-5"}
MIN_MODEL_SIMILARITY = 0.7
MIN_TUNISIAN_COMPARABLES = 2
MAX_TUNISIAN_COMPARABLES = 10
MAX_COMPARABLE_YEAR_DIFFERENCE = 5
MAX_COMPARABLE_MILEAGE_DIFFERENCE = 100_000
USD_TO_TND_RATE = 3.122065
USD_TO_TND_RATE_DATE = "2026-12-21"


class EstimateUnavailableError(Exception):
    pass


def normalize_text(value):
    normalized = unicodedata.normalize("NFKD", str(value))
    normalized = "".join(
        character for character in normalized if not unicodedata.combining(character)
    )
    return re.sub(r"[^a-z0-9]+", "", normalized.lower())


def parse_engine_volume(value):
    text = str(value).strip()
    turbo = text.lower().endswith(" turbo")
    engine_volume = float(re.sub(r"\s*turbo$", "", text, flags=re.IGNORECASE))
    if not math.isfinite(engine_volume) or not 0 <= engine_volume <= 20:
        raise ValueError("Le volume moteur de la fiche CSV est invalide.")
    return engine_volume, turbo


def estimate_defaults(vehicle):
    if not DATA_PATH.is_file():
        raise RuntimeError(f"Fichier de données introuvable : {DATA_PATH}")

    cars = pd.read_csv(DATA_PATH, dtype={"Doors": str})
    wanted_make = normalize_text(vehicle["make"])
    wanted_model = normalize_text(vehicle["model"])
    same_make = cars["Manufacturer"].map(normalize_text) == wanted_make
    candidates = cars[same_make]
    if candidates.empty:
        return None

    wanted_year = int(vehicle["year"])
    wanted_mileage = int(vehicle["mileage"])
    wanted_fuel = normalize_text(vehicle["fuel"])
    wanted_gearbox = normalize_text(vehicle["transmission"])
    best = None
    best_score = float("-inf")

    for row in candidates.to_dict(orient="records"):
        row_model = normalize_text(row["Model"])
        model_similarity = (
            SequenceMatcher(None, wanted_model, row_model).ratio()
            if wanted_model and row_model
            else 0
        )
        if model_similarity < MIN_MODEL_SIMILARITY:
            continue
        row_make_matches = normalize_text(row["Manufacturer"]) == wanted_make
        year = int(row["Prod. year"])
        mileage = int(float(str(row["Mileage"]).replace(" km", "")))
        if not 1939 <= year <= 2100 or not 0 <= mileage <= 2_000_000:
            continue
        try:
            dataset_id = int(float(row["ID"]))
            dataset_price = float(row["Price"])
            engine_volume, turbo = parse_engine_volume(row["Engine volume"])
            levy = None if str(row["Levy"]).strip() == "-" else float(row["Levy"])
            cylinders = int(float(row["Cylinders"]))
            airbags = int(float(row["Airbags"]))
        except (TypeError, ValueError):
            continue
        if (
            (levy is not None and (not math.isfinite(levy) or levy < 0))
            or not math.isfinite(dataset_price)
            or dataset_price <= 0
            or not 1 <= cylinders <= 16
            or not 0 <= airbags <= 16
        ):
            continue

        score = model_similarity * 50
        score -= abs(year - wanted_year) * 0.8
        score -= min(abs(mileage - wanted_mileage) / 50_000, 10)
        if row_make_matches:
            score += 30
        if normalize_text(row["Fuel type"]) == wanted_fuel:
            score += 8
        if normalize_text(row["Gear box type"]) == wanted_gearbox:
            score += 5
        if score > best_score:
            best = {
                "levy": DEFAULT_LEVY if levy is None else levy,
                "manufacturer": str(row["Manufacturer"]),
                "model": str(row["Model"]),
                "year": year,
                "category": str(row["Category"]),
                "leatherInterior": str(row["Leather interior"]),
                "fuelType": str(row["Fuel type"]),
                "engineVolume": engine_volume,
                "turbo": turbo,
                "mileage": mileage,
                "cylinders": cylinders,
                "gearboxType": str(row["Gear box type"]),
                "driveWheels": str(row["Drive wheels"]),
                "doors": DOOR_LABELS.get(str(row["Doors"]), str(row["Doors"])),
                "wheel": str(row["Wheel"]),
                "color": str(row["Color"]),
                "airbags": airbags,
                "reference": {
                    "datasetId": dataset_id,
                    "datasetPrice": dataset_price,
                    "manufacturer": str(row["Manufacturer"]),
                    "model": str(row["Model"]),
                    "year": year,
                    "sameMake": row_make_matches,
                    "sameModel": model_similarity == 1,
                },
            }
            best_score = score

    if best is None:
        return None
    return best


def _resolve_model_profile(vehicle):
    profile_fields = (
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
    )
    profile = vehicle.get("profile")
    if profile is None and all(field in vehicle for field in profile_fields):
        profile = vehicle

    if profile is None:
        profile = estimate_defaults(
            {
                "make": vehicle["manufacturer"],
                "model": vehicle["model"],
                "year": vehicle["year"],
                "mileage": vehicle["mileage"],
                "fuel": vehicle["fuelType"],
                "transmission": vehicle["gearboxType"],
            }
        )
    if profile is None:
        raise EstimateUnavailableError(
            "Les caractéristiques techniques du CSV ne sont pas disponibles "
            "pour ce véhicule."
        )

    drive_wheels = vehicle.get("driveWheels") or profile.get("driveWheels")
    if not drive_wheels:
        raise ValueError("La transmission du véhicule est invalide.")

    return {
        "levy": profile.get("levy"),
        "manufacturer": vehicle["manufacturer"],
        "model": vehicle["model"],
        "year": int(vehicle["year"]),
        "category": profile["category"],
        "leatherInterior": profile["leatherInterior"],
        "fuelType": vehicle["fuelType"],
        "engineVolume": float(profile["engineVolume"]),
        "turbo": bool(profile["turbo"]),
        "mileage": int(vehicle["mileage"]),
        "cylinders": int(profile["cylinders"]),
        "gearboxType": vehicle["gearboxType"],
        "driveWheels": drive_wheels,
        "doors": profile["doors"],
        "wheel": profile["wheel"],
        "color": profile["color"],
        "airbags": int(profile["airbags"]),
    }


def _build_model_features(profile, model, scaler):
    if not MODEL_PATH.is_file() or not SCALER_PATH.is_file():
        raise RuntimeError("Le modèle ou son scaler est introuvable dans le dossier ml.")

    feature_names = list(getattr(model, "feature_names_in_", []))
    scaler_columns = list(getattr(scaler, "feature_names_in_", []))
    if not feature_names or not scaler_columns:
        raise RuntimeError("Le modèle ou son scaler ne contient pas les noms de colonnes.")

    numeric_values = {
        "Levy": DEFAULT_LEVY if profile["levy"] is None else float(profile["levy"]),
        "Engine volume": float(profile["engineVolume"]),
        "Mileage": float(profile["mileage"]),
        "Cylinders": float(profile["cylinders"]),
        "Airbags": float(profile["airbags"]),
        "Age": float(datetime.now().year - profile["year"]),
    }
    if set(scaler_columns) != set(numeric_values):
        raise RuntimeError("Les colonnes numériques du scaler ne correspondent pas.")
    numeric_frame = pd.DataFrame(
        [{column: numeric_values[column] for column in scaler_columns}],
        columns=scaler_columns,
    )
    scaled_values = scaler.transform(numeric_frame)[0]

    required_features = {
        "Levy",
        "Engine_volume",
        "Mileage",
        "Cylinders",
        "Airbags",
        "Turbo",
        "Age",
    }
    if not required_features.issubset(feature_names):
        raise RuntimeError("Les caractéristiques attendues par le modèle sont incomplètes.")

    features = pd.DataFrame(0.0, index=[0], columns=feature_names)
    for column, value in zip(scaler_columns, scaled_values):
        model_column = "Engine_volume" if column == "Engine volume" else column
        features.at[0, model_column] = float(value)
    features.at[0, "Turbo"] = float(profile["turbo"])

    categorical_fields = {
        "Manufacturer": str(profile["manufacturer"]).strip().upper(),
        "Category": profile["category"],
        "Leather_interior": profile["leatherInterior"],
        "Fuel_type": {
            "essence": "Petrol",
            "electrique": "Electric",
            "hybride": "Hybrid",
        }.get(normalize_text(profile["fuelType"]), profile["fuelType"]),
        "Gear_box_type": {
            "automatique": "Automatic",
            "manuelle": "Manual",
        }.get(normalize_text(profile["gearboxType"]), profile["gearboxType"]),
        "Drive_wheels": {
            "integrale": "4x4",
            "traction": "Front",
            "propulsion": "Rear",
        }.get(normalize_text(profile["driveWheels"]), profile["driveWheels"]),
        "Doors": {"2-3": "2-3", "4-5": "4-5", ">5": "5+"}.get(
            str(profile["doors"]), str(profile["doors"])
        ),
        "Wheel": profile["wheel"],
        "Color": profile["color"],
    }
    for prefix, value in categorical_fields.items():
        feature_name = f"{prefix}_{str(value).replace(' ', '_')}"
        if feature_name in features.columns:
            features.at[0, feature_name] = 1.0

    return features


def estimate_provided_model_price(vehicle):
    profile = _resolve_model_profile(vehicle)
    if not MODEL_PATH.is_file() or not SCALER_PATH.is_file():
        raise RuntimeError("Le modèle ou son scaler est introuvable dans le dossier ml.")

    model = joblib.load(MODEL_PATH)
    scaler = joblib.load(SCALER_PATH)
    features = _build_model_features(profile, model, scaler)
    model_price = float(model.predict(features)[0])
    if not math.isfinite(model_price) or model_price <= 0:
        raise RuntimeError("Le modèle a renvoyé un prix invalide.")

    estimated_tnd = int(
        math.floor(model_price * USD_TO_TND_RATE / 100 + 0.5) * 100
    )
    return {
        "price": estimated_tnd,
        "currency": "TND",
        "method": "provided_model",
        "modelPrice": round(model_price, 2),
        "modelCurrency": "USD",
        "exchangeRate": USD_TO_TND_RATE,
        "exchangeRateDate": USD_TO_TND_RATE_DATE,
        "source": "best_model.joblib",
    }


def normalize_vehicle_model(value, manufacturer):
    normalized = normalize_text(value)
    normalized_make = normalize_text(manufacturer)
    if normalized_make and normalized.startswith(normalized_make):
        normalized = normalized[len(normalized_make) :]
    if normalized_make == "bmw":
        bmw_series = re.match(r"^([1-8])\d{2}[a-z]*$", normalized)
        if bmw_series:
            normalized = f"serie{bmw_series.group(1)}"
    normalized = re.sub(r"^(\d+)series$", r"serie\1", normalized)
    normalized = re.sub(r"^series(\d+)$", r"serie\1", normalized)
    normalized = re.sub(r"^([abcse])class$", r"classe\1", normalized)
    return normalized


def normalize_market_fuel(value):
    normalized = normalize_text(value)
    if "rechargeable" in normalized or "plugin" in normalized:
        return "pluginhybrid"
    if normalized in {"hybrid", "hybride"} or normalized.startswith("hybrid"):
        return "hybrid"
    if "diesel" in normalized:
        return "diesel"
    if normalized in {"petrol", "essence"}:
        return "petrol"
    return normalized


def normalize_market_gearbox(value):
    normalized = normalize_text(value)
    if normalized in {"automatic", "automatique", "tiptronic", "variator"}:
        return "automatic"
    if normalized in {"manual", "manuelle"}:
        return "manual"
    return normalized


def normalize_market_drive(value):
    normalized = normalize_text(value)
    if normalized in {"4x4", "integrale"}:
        return "allwheel"
    if normalized in {"front", "traction"}:
        return "front"
    if normalized in {"rear", "propulsion"}:
        return "rear"
    return normalized


def estimate_tunisian_price(vehicle, listings=None):
    if listings is None:
        if not TUNISIAN_LISTINGS_PATH.is_file():
            raise RuntimeError(
                f"Fichier d’annonces tunisiennes introuvable : {TUNISIAN_LISTINGS_PATH}"
            )
        listings = pd.read_csv(TUNISIAN_LISTINGS_PATH).to_dict(orient="records")

    wanted_make = normalize_text(vehicle["manufacturer"])
    wanted_model = normalize_vehicle_model(vehicle["model"], vehicle["manufacturer"])
    same_make_rows = [
        row
        for row in listings
        if normalize_text(row.get("manufacturer", "")) == wanted_make
    ]
    if not same_make_rows:
        raise EstimateUnavailableError(
            f"Aucune annonce tunisienne de la marque "
            f"{vehicle['manufacturer']} dans l’échantillon actuel."
        )

    candidates = []
    same_model_count = 0

    for row in same_make_rows:
        row_model = normalize_vehicle_model(
            row.get("modelSlug", ""), row.get("manufacturer", "")
        )
        similarity = SequenceMatcher(None, wanted_model, row_model).ratio()
        if not row_model or similarity < 0.9:
            continue
        same_model_count += 1

        try:
            year = int(row["year"])
            mileage = int(row["mileageKm"])
            price = int(row["priceTnd"])
        except (KeyError, TypeError, ValueError):
            continue
        year_difference = abs(year - int(vehicle["year"]))
        mileage_difference = abs(mileage - int(vehicle["mileage"]))
        if (
            year_difference > MAX_COMPARABLE_YEAR_DIFFERENCE
            or mileage_difference > MAX_COMPARABLE_MILEAGE_DIFFERENCE
            or price <= 0
        ):
            continue

        fuel_matches = normalize_market_fuel(row.get("fuel", "")) == normalize_market_fuel(
            vehicle["fuelType"]
        )
        gearbox_matches = normalize_market_gearbox(
            row.get("gearbox", "")
        ) == normalize_market_gearbox(vehicle["gearboxType"])
        drive_matches = normalize_market_drive(
            row.get("drive", "")
        ) == normalize_market_drive(vehicle["driveWheels"])
        candidates.append(
            (
                (
                    1 - similarity,
                    year_difference,
                    not fuel_matches,
                    not gearbox_matches,
                    not drive_matches,
                    mileage_difference,
                ),
                row,
                price,
            )
        )

    if len(candidates) >= MIN_TUNISIAN_COMPARABLES:
        candidates.sort(key=lambda candidate: candidate[0])
        selected = candidates[:MAX_TUNISIAN_COMPARABLES]
        median_price = statistics.median(candidate[2] for candidate in selected)
        estimated_price = int(math.floor(median_price / 100 + 0.5) * 100)
        snapshot_date = max(
            str(candidate[1].get("snapshotDate", "")) for candidate in selected
        )
        return {
            "price": estimated_price,
            "currency": "TND",
            "method": "comparables",
            "comparableCount": len(selected),
            "trainingAds": len(listings),
            "snapshotDate": snapshot_date,
            "source": "automobile.tn",
        }

    if same_model_count == 0:
        raise EstimateUnavailableError(
            f"Aucune annonce tunisienne du modèle « {vehicle['model']} » "
            "dans l’échantillon actuel."
        )

    if not candidates:
        raise EstimateUnavailableError(
            f"{same_model_count} annonce(s) du modèle « {vehicle['model']} » "
            "ont été trouvées, "
            "mais aucune n’est assez proche en année et kilométrage."
        )

    raise EstimateUnavailableError(
        f"Seulement {len(candidates)} annonce(s) comparable(s) ont été trouvées "
        f"pour « {vehicle['model']} »; au moins "
        f"{MIN_TUNISIAN_COMPARABLES} sont nécessaires pour afficher un prix fiable."
    )


def main():
    data = json.load(sys.stdin)
    if len(sys.argv) > 1 and sys.argv[1] == "--defaults":
        print(json.dumps(estimate_defaults(data), ensure_ascii=False))
        return
    print(json.dumps(estimate_provided_model_price(data), ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except EstimateUnavailableError as error:
        print(
            json.dumps(
                {"unavailable": True, "error": str(error)},
                ensure_ascii=False,
            )
        )
    except ValueError as error:
        print(json.dumps({"error": str(error)}, ensure_ascii=False))
    except Exception as error:
        print(f"Car price prediction failed: {error}", file=sys.stderr)
        sys.exit(1)
