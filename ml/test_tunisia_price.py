import unittest

from predict import (
    USD_TO_TND_RATE,
    EstimateUnavailableError,
    estimate_provided_model_price,
    estimate_tunisian_price,
)


class TunisianPriceEstimateTests(unittest.TestCase):
    def setUp(self):
        self.vehicle = {
            "manufacturer": "BMW",
            "model": "BMW Série 3",
            "year": 2016,
            "mileage": 75_000,
            "fuelType": "Hybrid",
            "gearboxType": "Automatic",
            "driveWheels": "4x4",
        }
        self.listings = [
            {
                "manufacturer": "BMW",
                "modelSlug": "serie-3",
                "year": year,
                "mileageKm": mileage,
                "fuel": "Hybride",
                "gearbox": "Automatique",
                "drive": "Intégrale",
                "priceTnd": price,
                "snapshotDate": "2026-12-21",
            }
            for year, mileage, price in [
                (2015, 50_000, 30_000),
                (2016, 75_000, 32_000),
                (2017, 95_000, 34_000),
            ]
        ]

    def test_returns_median_of_tunisian_comparables_in_tnd(self):
        estimate = estimate_tunisian_price(self.vehicle, self.listings)

        self.assertEqual(estimate["price"], 32_000)
        self.assertEqual(estimate["currency"], "TND")
        self.assertEqual(estimate["method"], "comparables")
        self.assertEqual(estimate["comparableCount"], 3)
        self.assertEqual(estimate["source"], "automobile.tn")

    def test_matches_bmw_badge_to_series_comparables(self):
        listings = [
            {**listing, "modelSlug": "serie-5"}
            for listing in self.listings
        ]
        vehicle = {
            **self.vehicle,
            "model": "BMW 535",
            "year": 2016,
        }

        estimate = estimate_tunisian_price(vehicle, listings)

        self.assertEqual(estimate["price"], 32_000)
        self.assertEqual(estimate["comparableCount"], 3)

    def test_returns_cautious_estimate_from_two_close_juke_ads(self):
        listings = [
            {
                **self.listings[0],
                "manufacturer": "NISSAN",
                "modelSlug": "juke",
                "year": 2015,
                "mileageKm": 123_000,
                "priceTnd": 50_000,
            },
            {
                **self.listings[1],
                "manufacturer": "NISSAN",
                "modelSlug": "juke",
                "year": 2017,
                "mileageKm": 185_000,
                "priceTnd": 53_000,
            },
        ]
        vehicle = {
            **self.vehicle,
            "manufacturer": "Nissan",
            "model": "Juke",
            "year": 2015,
            "mileage": 87_112,
        }

        estimate = estimate_tunisian_price(vehicle, listings)

        self.assertEqual(estimate["price"], 51_500)
        self.assertEqual(estimate["comparableCount"], 2)

    def test_refuses_estimate_when_comparables_are_insufficient(self):
        listings = self.listings + [
            {**self.listings[0], "modelSlug": "x5", "priceTnd": 50_000},
        ]
        vehicle = {**self.vehicle, "model": "BMW X5"}

        with self.assertRaisesRegex(EstimateUnavailableError, "1 annonce"):
            estimate_tunisian_price(vehicle, listings)

    def test_refuses_estimate_when_make_has_ads_but_model_does_not(self):
        vehicle = {**self.vehicle, "model": "BMW X5"}

        with self.assertRaisesRegex(EstimateUnavailableError, "Aucune annonce"):
            estimate_tunisian_price(
                vehicle,
                self.listings,
            )

    def test_reports_when_no_tunisian_ads_exist_for_lexus(self):
        vehicle = {
            **self.vehicle,
            "manufacturer": "LEXUS",
            "model": "Lexus RX 450",
        }

        with self.assertRaisesRegex(
            EstimateUnavailableError, "Aucune annonce tunisienne de la marque LEXUS"
        ):
            estimate_tunisian_price(vehicle, self.listings)


class ProvidedModelEstimateTests(unittest.TestCase):
    def test_lexus_model_estimate_does_not_require_local_comparables(self):
        vehicle = {
            "manufacturer": "Lexus",
            "model": "RX 450",
            "year": 2010,
            "mileage": 186_005,
            "fuelType": "Hybrid",
            "gearboxType": "Automatic",
            "driveWheels": "4x4",
            "levy": 1399,
            "category": "Jeep",
            "leatherInterior": "Yes",
            "engineVolume": 3.5,
            "turbo": False,
            "cylinders": 6,
            "doors": "4-5",
            "wheel": "Left wheel",
            "color": "Silver",
            "airbags": 12,
        }

        estimate = estimate_provided_model_price(vehicle)

        self.assertEqual(estimate["currency"], "TND")
        self.assertEqual(estimate["method"], "provided_model")
        self.assertEqual(estimate["source"], "best_model.joblib")
        self.assertGreater(estimate["modelPrice"], 0)
        self.assertNotIn("marketComparison", estimate)
        self.assertAlmostEqual(estimate["exchangeRate"], USD_TO_TND_RATE)
        self.assertEqual(
            estimate["price"],
            int(
                (estimate["modelPrice"] * USD_TO_TND_RATE + 50) // 100
                * 100
            ),
        )


if __name__ == "__main__":
    unittest.main()
