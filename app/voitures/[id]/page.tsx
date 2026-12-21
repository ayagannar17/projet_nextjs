import mongoose from "mongoose";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeftIcon,
  BoltIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  Cog6ToothIcon,
  MapPinIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import FavoriteToggle from "@/components/FavoriteToggle";
import CompareToggle from "@/components/CompareToggle";
import ReviewSection from "@/components/ReviewSection";
import RentalRequestForm from "@/components/RentalRequestForm";
import PurchaseRequestForm from "@/components/PurchaseRequestForm";
import VehiclePriceEstimateCard from "@/components/VehiclePriceEstimateCard";
import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/db";
import { getDemoVehicleImageUrl } from "@/lib/demo-vehicles";
import {
  getEffectiveVehicleOffer,
  isVehicleEligibleForRental,
} from "@/lib/vehicle-validation";
import { getServerSession } from "next-auth";
import Favorite from "@/models/Favorite";
import PurchaseRequest from "@/models/PurchaseRequest";
import RentalRequest from "@/models/RentalRequest";
import Vehicle from "@/models/Vehicle";
import { getFuelLabel, getVehicleOfferLabel } from "@/lib/vehicle-presentation";

type VehicleDetailsPageProps = {
  params: Promise<{ id: string }>;
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("fr-TN").format(value);

export default async function VehicleDetailsPage({
  params,
}: VehicleDetailsPageProps) {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    notFound();
  }

  await connectDB();
  const session = await getServerSession(authOptions);
  const userEmail = session?.user?.email?.trim().toLowerCase();
  let hasAcceptedPurchase = false;
  let hasConfirmedRental = false;
  let vehicle = await Vehicle.findOne({
    _id: id,
    moderationStatus: { $nin: ["hidden", "pending"] },
  })
    .select(
      "make model year mileage fuel transmission listingType price dailyRentalPrice location description imageUrl demoKey priceEstimate createdAt sellerEmail rentalReservations moderationStatus soldByPurchaseRequestId",
    )
    .lean();

  if (!vehicle && userEmail) {
    const [acceptedPurchase, confirmedRental] = await Promise.all([
      PurchaseRequest.exists({
        vehicleId: id,
        buyerEmail: userEmail,
        status: "accepted",
      }),
      RentalRequest.exists({
        vehicleId: id,
        renterEmail: userEmail,
        status: "confirmed",
      }),
    ]);
    hasAcceptedPurchase = Boolean(acceptedPurchase);
    hasConfirmedRental = Boolean(confirmedRental);
    if (hasAcceptedPurchase || hasConfirmedRental) {
      vehicle = await Vehicle.findById(id)
        .select(
          "make model year mileage fuel transmission listingType price dailyRentalPrice location description imageUrl demoKey priceEstimate createdAt sellerEmail rentalReservations moderationStatus soldByPurchaseRequestId",
        )
        .lean();
    }
  }

  if (!vehicle) {
    notFound();
  }
  const imageUrl = getDemoVehicleImageUrl(vehicle.demoKey, vehicle.imageUrl);
  const isSeller = Boolean(
    userEmail &&
      !vehicle.demoKey &&
      vehicle.sellerEmail.toLowerCase() === userEmail,
  );
  if (!imageUrl && !isSeller && !hasAcceptedPurchase && !hasConfirmedRental) {
    notFound();
  }
  const { listingType, dailyRentalPrice } = getEffectiveVehicleOffer(vehicle);
  const salePrice = vehicle.price ?? null;
  const isSold = Boolean(vehicle.soldByPurchaseRequestId);
  const isFavorite = userEmail
    ? Boolean(
        await Favorite.exists({
          userEmail,
          vehicleId: vehicle._id,
        }),
      )
    : false;
  const unavailableRentalRanges = (vehicle.rentalReservations ?? []).map(
    (reservation: { startDate: Date; endDate: Date }) => ({
      startDate: reservation.startDate.toISOString().slice(0, 10),
      endDate: reservation.endDate.toISOString().slice(0, 10),
    }),
  );

  const specifications = [
    { label: "Année", value: String(vehicle.year), Icon: CalendarDaysIcon },
    {
      label: "Kilométrage",
      value: `${formatNumber(vehicle.mileage)} km`,
      Icon: ChartBarIcon,
    },
    { label: "Carburant", value: getFuelLabel(vehicle.fuel), Icon: BoltIcon },
    {
      label: "Transmission",
      value: vehicle.transmission,
      Icon: Cog6ToothIcon,
    },
  ];
  if (vehicle.priceEstimate) {
    const estimate = vehicle.priceEstimate;
    specifications.push(
      ...(estimate.reference.datasetId !== undefined
        ? [
            {
              label: "ID de la ligne CSV",
              value: String(estimate.reference.datasetId),
              Icon: ChartBarIcon,
            },
            ...(estimate.reference.datasetPrice !== undefined
              ? [
                  {
                    label: "Prix CSV d’origine (devise non précisée)",
                    value: formatNumber(estimate.reference.datasetPrice),
                    Icon: ChartBarIcon,
                  },
                ]
              : []),
          ]
        : []),
      { label: "Catégorie CSV", value: estimate.category, Icon: TruckIcon },
      {
        label: "Intérieur cuir",
        value: estimate.leatherInterior === "Yes" ? "Oui" : "Non",
        Icon: Cog6ToothIcon,
      },
      {
        label: "Volume moteur",
        value: `${estimate.engineVolume.toLocaleString("fr-FR")} L${estimate.turbo ? " Turbo" : ""}`,
        Icon: Cog6ToothIcon,
      },
      {
        label: "Cylindres",
        value: String(estimate.cylinders),
        Icon: Cog6ToothIcon,
      },
      {
        label: "Boîte du modèle",
        value: estimate.gearboxType,
        Icon: Cog6ToothIcon,
      },
      {
        label: "Transmission intégrale",
        value: estimate.driveWheels,
        Icon: TruckIcon,
      },
      { label: "Portes", value: estimate.doors, Icon: TruckIcon },
      { label: "Volant", value: estimate.wheel, Icon: Cog6ToothIcon },
      { label: "Couleur", value: estimate.color, Icon: TruckIcon },
      {
        label: "Airbags",
        value: String(estimate.airbags),
        Icon: BoltIcon,
      },
      {
        label: "Levy du CSV",
        value:
          estimate.levy === null
            ? "Non renseigné (781 utilisé par défaut)"
            : formatNumber(estimate.levy),
        Icon: ChartBarIcon,
      },
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6]">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
        <Link
          href="/#vehicules"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#66736d] transition hover:text-[#965d72]"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Retour aux annonces
        </Link>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(19rem,0.8fr)]">
          <section className="overflow-hidden rounded-3xl border border-[#e7ebe7] bg-white">
            <div
              role="img"
              aria-label={`Photo d’illustration de ${vehicle.make} ${vehicle.model}`}
              className="relative flex h-64 items-center justify-center bg-cover bg-center sm:h-96"
              style={{
                backgroundImage: imageUrl
                  ? `url("${imageUrl}")`
                  : "linear-gradient(135deg, #805064, #d4a0b0)",
              }}
            >
              {!imageUrl && (
                <>
                  <span className="flex h-24 w-24 items-center justify-center rounded-3xl bg-white/15">
                    <TruckIcon
                      aria-hidden="true"
                      className="h-12 w-12 text-white/85"
                    />
                  </span>
                  <span className="absolute bottom-4 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white">
                    Photo non renseignée
                  </span>
                </>
              )}
            </div>
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#9e5e73]">
                    {vehicle.demoKey
                      ? "Données de démonstration"
                      : "Annonce publiée"}
                  </p>
                  <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#17231f] sm:text-3xl">
                    {vehicle.make} {vehicle.model}
                  </h1>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#66736d]">
                    <MapPinIcon className="h-4 w-4" />
                    {vehicle.location}
                  </p>
                </div>
                <p className="text-right text-lg font-bold leading-7 text-[#965d72] sm:text-xl">
                  {getVehicleOfferLabel(listingType)}
                  {salePrice !== null && (
                    <span className="block">
                      Vente : {formatNumber(salePrice)} TND
                    </span>
                  )}
                  {dailyRentalPrice !== null && (
                    <span className="block text-base">
                      Location : {formatNumber(dailyRentalPrice)} TND / jour
                    </span>
                  )}
                  {salePrice === null &&
                    dailyRentalPrice === null &&
                    "Prix à confirmer"}
                </p>
              </div>
              {!isVehicleEligibleForRental(vehicle.year) && (
                <p className="mt-3 text-xs text-[#7a8780]">
                  Ce véhicule a plus de cinq ans : il est proposé uniquement à
                  la vente.
                </p>
              )}
              {hasConfirmedRental && vehicle.moderationStatus === "hidden" && (
                <p
                  role="status"
                  className="mt-6 rounded-xl bg-[#f7e9ef] p-3 text-sm text-[#805064]"
                >
                  L’annonce a été désactivée après la vente. Vous pouvez encore
                  laisser un avis sur votre location ci-dessous.
                </p>
              )}
              {isSold && (
                <p
                  role="status"
                  className="mt-6 rounded-xl bg-[#f7e9ef] p-3 text-sm text-[#805064]"
                >
                  Ce véhicule a été vendu. L’annonce reste visible, mais les
                  demandes sont désactivées.
                </p>
              )}

              <div className="my-6 border-t border-[#edf0ed]" />
              <h2 className="text-lg font-semibold text-[#17231f]">
                Caractéristiques
              </h2>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {specifications.map(({ label, value, Icon }) => (
                  <div
                    key={label}
                    className="flex items-center gap-3 rounded-xl bg-[#f7f8f6] p-4"
                  >
                    <Icon className="h-5 w-5 shrink-0 text-[#9e5e73]" />
                    <div>
                      <dt className="text-xs text-[#7a8780]">{label}</dt>
                      <dd className="mt-1 text-sm font-semibold text-[#394740]">
                        {value}
                      </dd>
                    </div>
                  </div>
                ))}
              </dl>

              <div className="my-6 border-t border-[#edf0ed]" />
              <h2 className="text-lg font-semibold text-[#17231f]">
                Description
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#52615a]">
                {vehicle.description}
              </p>
            </div>
          </section>

          <aside className="rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#9e5e73]">
                  Vendeur AutoMarché
                </p>
                <h2 className="mt-2 text-lg font-semibold text-[#17231f]">
                  Intéressé par ce véhicule ?
                </h2>
              </div>
              <div className="flex items-start gap-2">
                <FavoriteToggle
                  vehicleId={id}
                  isFavorite={isFavorite}
                  returnTo={`/voitures/${id}`}
                />
                <CompareToggle vehicleId={id} />
              </div>
            </div>
            <p className="mt-2 text-sm leading-6 text-[#66736d]">
              Ajoutez ce véhicule à vos favoris, comparez-le ou consultez les
              retours de la communauté.
            </p>
            {listingType !== "rent" && (
              <VehiclePriceEstimateCard
                key={id}
                vehicle={{
                  manufacturer: vehicle.make,
                  model: vehicle.model,
                  year: vehicle.year,
                  mileage: vehicle.mileage,
                  fuel: vehicle.fuel,
                  transmission: vehicle.transmission,
                  priceEstimate: vehicle.priceEstimate,
                }}
              />
            )}
            {vehicle.moderationStatus !== "hidden" && listingType !== "rent" && (
              <Link
                href={`/voitures/${id}/estimer`}
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#dce3dc] px-4 py-2 text-sm font-semibold text-[#805064] transition hover:bg-[#f7f8f6] focus:outline-none focus:ring-2 focus:ring-[#9e5e73] focus:ring-offset-2"
              >
                Estimer le prix
              </Link>
            )}
            {vehicle.moderationStatus !== "hidden" &&
              listingType !== "rent" &&
              salePrice !== null &&
              salePrice > 0 &&
              (!hasAcceptedPurchase || isSold) && (
              <PurchaseRequestForm
                vehicleId={id}
                isAuthenticated={Boolean(userEmail)}
                isSeller={isSeller}
                isSold={isSold}
              />
            )}
            {hasAcceptedPurchase && !isSold && (
              <p
                role="status"
                className="mt-6 rounded-xl bg-[#f7e9ef] p-3 text-sm text-[#805064]"
              >
                Votre demande d’achat a été acceptée.
                Vous pouvez laisser un avis ci-dessous.
              </p>
            )}
            {vehicle.moderationStatus !== "hidden" &&
              dailyRentalPrice !== null &&
              dailyRentalPrice > 0 && (
              <RentalRequestForm
                vehicleId={id}
                dailyRentalPrice={dailyRentalPrice}
                isAuthenticated={Boolean(userEmail)}
                isSeller={isSeller}
                isSold={isSold}
                unavailableRanges={unavailableRentalRanges}
              />
            )}
            <p className="mt-3 text-xs text-[#7a8780]">
              Publiée le{" "}
              {new Intl.DateTimeFormat("fr-FR").format(
                new Date(vehicle.createdAt),
              )}
            </p>
            <Link
              href="/#vehicules"
              className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] focus:outline-none focus:ring-2 focus:ring-[#9e5e73] focus:ring-offset-2"
            >
              Parcourir les annonces
            </Link>
          </aside>
        </div>
        <div className="mt-6">
          <ReviewSection vehicleId={id} isSeller={isSeller} />
        </div>
      </div>
    </div>
  );
}
