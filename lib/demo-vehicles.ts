import type { VehicleInput } from "@/lib/vehicle-validation";

export type DemoVehicle = VehicleInput & { demoKey: string };

export const WALLYS_DEMO_KEY = "wallys-izis-nabeul";

export const retiredDemoKeys = [
  "peugeot-3008-2022",
  "renault-clio-2021",
  "volkswagen-t-roc-2023",
  "renault-clio-classic-tunis",
  "mitsubishi-l200-tunisia",
  "chevrolet-camaro-tunisia",
];

export const demoVehicles: DemoVehicle[] = [
  {
    demoKey: "peugeot-206-sedan-tunisia",
    make: "Peugeot",
    model: "206 Sedan",
    year: 2011,
    mileage: 178000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 24900,
    dailyRentalPrice: 95,
    location: "Tunisie",
    description:
      "Données de démonstration à remplacer par les informations exactes du véhicule avant publication.",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/0/0c/Peugeot206Sedanfrontleft.jpg",
  },
  {
    demoKey: "renault-symbol-tunis",
    make: "Renault",
    model: "Symbol",
    year: 2014,
    mileage: 143000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 28900,
    dailyRentalPrice: 110,
    location: "Tunis",
    description:
      "Données de démonstration à remplacer par les informations exactes du véhicule avant publication.",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/8/80/RenaultSymbolside.jpg",
  },
  {
    demoKey: "volkswagen-golf-vi-tunisia",
    make: "Volkswagen",
    model: "Golf VI",
    year: 2010,
    mileage: 156000,
    fuel: "Diesel",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 46900,
    dailyRentalPrice: 145,
    location: "Tunisie",
    description:
      "Données de démonstration à remplacer par les informations exactes du véhicule avant publication.",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/f/fd/Volkswagen_Golf_VI_Tuning.jpg",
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
    description:
      "Données de démonstration à remplacer par les informations exactes du véhicule avant publication.",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/d/d4/Wallys_car_Izis%2C_Nabeul%2C_1_avril_2021.jpg",
  },
  {
    demoKey: "peugeot-404-break-sousse",
    make: "Peugeot",
    model: "404 Break",
    year: 1975,
    mileage: 180000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 26000,
    dailyRentalPrice: 85,
    location: "Sousse",
    description:
      "Données de démonstration à remplacer par les informations exactes du véhicule avant publication.",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/b/b8/Peugeot_404_Break_in_Sousse%2C_Tunisia.jpg",
  },
  {
    demoKey: "renault-4cv-sousse",
    make: "Renault",
    model: "4CV",
    year: 1956,
    mileage: 50000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale",
    price: 23000,
    dailyRentalPrice: null,
    location: "Sousse",
    description:
      "Données de démonstration à remplacer par les informations exactes du véhicule avant publication.",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/1/1f/Renault_4CV_Tunisa.jpg",
  },
  {
    demoKey: "ford-fiesta-djerba",
    make: "Ford",
    model: "Fiesta",
    year: 2017,
    mileage: 92000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 38900,
    dailyRentalPrice: 115,
    location: "Djerba",
    description:
      "Données de démonstration à remplacer par les informations exactes du véhicule avant publication.",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/e/ee/Ford_Fiesta_2017.jpg",
  },
  {
    demoKey: "geely-gc6-sousse",
    make: "Geely",
    model: "GC6",
    year: 2019,
    mileage: 68000,
    fuel: "Essence",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 32900,
    dailyRentalPrice: 100,
    location: "Sousse",
    description:
      "Données de démonstration à remplacer par les informations exactes du véhicule avant publication.",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/4/40/Geely_GC6_Tunisie.jpg",
  },
  {
    demoKey: "land-rover-defender-110-tunisia",
    make: "Land Rover",
    model: "Defender 110",
    year: 1996,
    mileage: 220000,
    fuel: "Diesel",
    transmission: "Manuelle",
    listingType: "sale_and_rent",
    price: 74900,
    dailyRentalPrice: 190,
    location: "Tunisie",
    description:
      "Données de démonstration à remplacer par les informations exactes du véhicule avant publication.",
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/2/21/Defender_110_HCPU_TUNISIA.jpg",
  },
];
