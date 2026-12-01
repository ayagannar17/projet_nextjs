import type { VehicleInput } from "@/lib/vehicle-validation";

export type DemoVehicle = VehicleInput & { demoKey: string };

export const WALLYS_DEMO_KEY = "wallys-izis-nabeul";

export const LEGACY_DEMO_DESCRIPTION_MARKER =
  "Données de démonstration à remplacer par les informations exactes du véhicule avant publication";

export const retiredDemoKeys = [
  "peugeot-3008-2022",
  "renault-clio-2021",
  "volkswagen-t-roc-2023",
  "renault-clio-classic-tunis",
  "mitsubishi-l200-tunisia",
  "chevrolet-camaro-tunisia",
  "peugeot-206-sedan-tunisia",
  "renault-symbol-tunis",
  "volkswagen-golf-vi-tunisia",
  "peugeot-404-break-sousse",
  "renault-4cv-sousse",
  "ford-fiesta-djerba",
  "geely-gc6-sousse",
  "land-rover-defender-110-tunisia",
];

const demoDescription = (city: string) =>
  `Exemple situé à ${city}, avec photo d’illustration issue de Wikimedia Commons. Le véhicule, son état, son kilométrage et son prix sont fictifs : remplacez ces informations par les données exactes avant toute publication réelle.`;

export const demoVehicles: DemoVehicle[] = [
  {
    demoKey: "peugeot-208-ii-tunis",
    make: "Peugeot",
    model: "208 II",
    year: 2023,
    mileage: 28000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 58900,
    dailyRentalPrice: 160,
    location: "Tunis",
    description: demoDescription("Tunis"),
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/3/37/Peugeot_208_II_1.2_PureTech_100_%282023%29_%2853507571275%29.jpg",
  },
  {
    demoKey: "renault-clio-v-tunis",
    make: "Renault",
    model: "Clio V",
    year: 2023,
    mileage: 24000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 61900,
    dailyRentalPrice: 170,
    location: "Tunis",
    description: demoDescription("Tunis"),
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/4/4c/2024_Renault_Clio_1.6_E-Tech_espirit_Alpine_at_Renault_Manchester_01.jpg",
  },
  {
    demoKey: "hyundai-i20-sousse",
    make: "Hyundai",
    model: "i20",
    year: 2023,
    mileage: 26000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 56500,
    dailyRentalPrice: 155,
    location: "Sousse",
    description: demoDescription("Sousse"),
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/8/82/Hyundai_i20_%28BC3%29_Facelift_Auto_Zuerich_2023_1X7A0968.jpg",
  },
  {
    demoKey: "kia-picanto-nabeul",
    make: "Kia",
    model: "Picanto",
    year: 2021,
    mileage: 49000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 44500,
    dailyRentalPrice: 130,
    location: "Nabeul",
    description: demoDescription("Nabeul"),
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/5/5e/Kia_Picanto_car_in_Israel%2C_January_2024_02.jpg",
  },
  {
    demoKey: "dacia-duster-hammamet",
    make: "Dacia",
    model: "Duster",
    year: 2023,
    mileage: 35000,
    fuel: "Diesel",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 72900,
    dailyRentalPrice: 190,
    location: "Hammamet",
    description: demoDescription("Hammamet"),
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/4/42/2023_Dacia_Duster_1X7A6302.jpg",
  },
  {
    demoKey: "volkswagen-t-roc-tunis",
    make: "Volkswagen",
    model: "T-Roc",
    year: 2021,
    mileage: 52000,
    fuel: "Diesel",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 92900,
    dailyRentalPrice: 240,
    location: "Tunis",
    description: demoDescription("Tunis"),
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/e/e7/Volkswagen_T-Roc_%282021%29_1X7A0330.jpg",
  },
  {
    demoKey: "toyota-yaris-cross-sfax",
    make: "Toyota",
    model: "Yaris Cross Hybrid",
    year: 2023,
    mileage: 22000,
    fuel: "Hybride",
    transmission: "Automatique",
    listingType: "sale_and_rent",
    price: 96900,
    dailyRentalPrice: 250,
    location: "Sfax",
    description: demoDescription("Sfax"),
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/5/5a/Toyota_Yaris_Cross_Hybrid_1X7A6352.jpg",
  },
  {
    demoKey: WALLYS_DEMO_KEY,
    make: "Wallys",
    model: "Izis",
    year: 2021,
    mileage: 32000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 43000,
    dailyRentalPrice: 120,
    location: "Nabeul",
    description: demoDescription("Nabeul"),
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/d/d4/Wallys_car_Izis%2C_Nabeul%2C_1_avril_2021.jpg",
  },
  {
    demoKey: "geely-gc6-occasion-sousse",
    make: "Geely",
    model: "GC6",
    year: 2019,
    mileage: 68000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale",
    price: 32900,
    dailyRentalPrice: null,
    location: "Sousse",
    description: demoDescription("Sousse"),
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/4/40/Geely_GC6_Tunisie.jpg",
  },
];
