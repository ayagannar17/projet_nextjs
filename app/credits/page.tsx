import type { Metadata } from "next";
import { vehiclePhotoCredits } from "@/lib/vehicle-photos";

export const metadata: Metadata = {
  title: "Crédits photos | AutoMarché",
};

export default function PhotoCreditsPage() {
  return (
    <div className="min-h-screen bg-[#f7f8f6]">
      <section className="mx-auto max-w-5xl px-5 py-12 sm:px-8 lg:px-10">
        <p className="text-sm font-semibold text-[#9e5e73]">AutoMarché</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#17231f]">
          Crédits photos
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#66736d]">
          Les mentions de licence sont regroupées ici. Ces photos illustrent
          les modèles et ne prouvent ni le lieu de prise de vue, ni
          l’immatriculation, ni l’existence d’une annonce réelle.
        </p>

        <ul className="mt-8 grid gap-5 md:grid-cols-2">
          {vehiclePhotoCredits.map((credit) => (
            <li
              key={credit.imageUrl}
              className="rounded-2xl border border-[#e7ebe7] bg-white p-5"
            >
              <h2 className="font-semibold text-[#17231f]">{credit.vehicle}</h2>
              <p className="mt-2 text-sm text-[#66736d]">
                {credit.author}
              </p>
              <p className="mt-1 text-sm text-[#66736d]">
                Licence{" "}
                <a
                  href={credit.licenseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#965d72] underline"
                >
                  {credit.license}
                </a>
              </p>
              <a
                href={credit.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block text-sm font-semibold text-[#965d72] hover:underline"
              >
                Voir la page originale
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
