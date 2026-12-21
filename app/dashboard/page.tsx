import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRightIcon,
  ArrowsRightLeftIcon,
  BookmarkIcon,
  CalendarDaysIcon,
  ChatBubbleLeftRightIcon,
  ClipboardDocumentListIcon,
  EnvelopeIcon,
  HeartIcon,
  MagnifyingGlassIcon,
  UserCircleIcon,
} from "@heroicons/react/24/outline";
import { authOptions } from "@/lib/auth";

const upcomingFeatures = [
  {
    title: "Mon profil",
    description:
      "Mettez à jour vos coordonnées et les informations de votre compte.",
    Icon: UserCircleIcon,
    available: true,
    href: "/dashboard/profil",
  },
  {
    title: "Mes annonces",
    description:
      "Publiez vos véhicules et suivez vos annonces depuis un seul endroit.",
    Icon: ClipboardDocumentListIcon,
    available: true,
    href: "/dashboard/annonces",
  },
  {
    title: "Mes demandes d’achat",
    description:
      "Suivez les demandes d’achat envoyées et laissez un avis après acceptation.",
    Icon: ClipboardDocumentListIcon,
    available: true,
    href: "/dashboard/achats",
    customerOnly: true,
  },
  {
    title: "Mes locations",
    description:
      "Suivez vos demandes et consultez les périodes de location approuvées.",
    Icon: CalendarDaysIcon,
    available: true,
    href: "/dashboard/locations",
  },
  {
    title: "Voitures à louer",
    description:
      "Parcourez les véhicules disponibles à la location et envoyez une demande.",
    Icon: CalendarDaysIcon,
    available: true,
    href: "/?type=rent#vehicules",
  },
  {
    title: "Mes favoris",
    description:
      "Gardez de côté les voitures qui vous intéressent pour les retrouver facilement.",
    Icon: HeartIcon,
    available: true,
    href: "/dashboard/favoris",
    customerOnly: true,
  },
  {
    title: "Comparateur",
    description:
      "Comparez plusieurs modèles pour choisir celui qui vous convient.",
    Icon: ArrowsRightLeftIcon,
    available: true,
    href: "/comparaison",
    customerOnly: true,
  },
  {
    title: "Mes recherches",
    description:
      "Retrouvez les critères que vous avez sauvegardés et relancez-les facilement.",
    Icon: BookmarkIcon,
    available: true,
    href: "/dashboard/recherches",
  },
  {
    title: "Réclamations",
    description:
      "Signalez un problème et consultez le statut de vos demandes.",
    Icon: ChatBubbleLeftRightIcon,
    available: true,
    href: "/dashboard/reclamations",
  },
];

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect("/login");
  }

  const name = session.user?.name?.trim() || "Utilisateur";
  const email = session.user?.email;
  const initial = name.charAt(0).toUpperCase();
  const dashboardFeatures = upcomingFeatures.filter(
    ({ customerOnly }) => !customerOnly || session.user?.role !== "admin",
  );

  return (
    <div className="min-h-screen bg-[#f7f8f6]">
      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
        <section className="relative overflow-hidden rounded-3xl bg-[#442833] px-6 py-8 text-white sm:px-10 sm:py-10">
          <div className="absolute -right-20 -top-32 h-80 w-80 rounded-full border border-white/10" />
          <div className="absolute -right-4 -top-16 h-56 w-56 rounded-full border border-white/10" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-[#f1dce3]">
                Votre espace personnel
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                Bonjour, {name}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-rose-50/75">
                Retrouvez ici les outils pour gérer votre activité sur
                AutoMarché.
              </p>
            </div>
            <Link
              href="/#vehicules"
              className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#f1dce3] px-4 py-3 text-sm font-semibold text-[#603b4b] transition hover:bg-[#c8e1bb]"
            >
              Explorer les voitures
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <div className="mt-7 grid gap-6 lg:grid-cols-[0.8fr_1.7fr]">
          <section className="h-fit rounded-2xl border border-[#e7ebe7] bg-white p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f7e9ef] text-xl font-semibold text-[#965d72]">
                {initial}
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-semibold text-[#17231f]">{name}</h2>
                <p className="mt-1 truncate text-sm text-[#66736d]">
                  Membre AutoMarché
                </p>
              </div>
            </div>
            <div className="my-6 border-t border-[#edf0ed]" />
            <h3 className="text-sm font-semibold text-[#17231f]">
              Informations du compte
            </h3>
            <div className="mt-4 flex items-start gap-3">
              <UserCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#789080]" />
              <div>
                <p className="text-xs text-[#7a8780]">Nom</p>
                <p className="mt-1 text-sm font-medium text-[#394740]">{name}</p>
              </div>
            </div>
            <div className="mt-4 flex items-start gap-3">
              <EnvelopeIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#789080]" />
              <div className="min-w-0">
                <p className="text-xs text-[#7a8780]">Adresse e-mail</p>
                <p className="mt-1 break-all text-sm font-medium text-[#394740]">
                  {email || "Non renseignée"}
                </p>
              </div>
            </div>
          </section>

          <section>
            <div className="mb-4">
              <h2 className="text-xl font-semibold tracking-tight text-[#17231f]">
                Vos services
              </h2>
              <p className="mt-1 text-sm text-[#66736d]">
                Retrouvez vos outils disponibles et ceux en préparation.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {dashboardFeatures.map(
                ({ title, description, Icon, available, href }) => (
                <article
                  key={title}
                  className="rounded-2xl border border-[#e7ebe7] bg-white p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f7e9ef] text-[#9e5e73]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        available
                          ? "bg-[#f7e9ef] text-[#805064]"
                          : "bg-[#f4f2e8] text-[#806d35]"
                      }`}
                    >
                      {available ? "Disponible" : "À venir"}
                    </span>
                  </div>
                  <h3 className="mt-4 font-semibold text-[#17231f]">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#66736d]">
                    {description}
                  </p>
                  {available && href && (
                    <Link
                      href={href}
                      className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#965d72] hover:text-[#754354]"
                    >
                      {title === "Voitures à louer"
                        ? "Voir les voitures à louer"
                        : title === "Mes favoris"
                        ? "Voir mes favoris"
                        : title === "Mon profil"
                          ? "Modifier mon profil"
                        : title === "Mes recherches"
                          ? "Voir mes recherches"
                        : title === "Comparateur"
                          ? "Comparer des voitures"
                          : title === "Réclamations"
                            ? "Suivre mes demandes"
                              : title === "Mes locations"
                                ? "Gérer mes locations"
                            : "Gérer mes annonces"}
                      <ArrowRightIcon className="h-4 w-4" />
                    </Link>
                  )}
                </article>
                ),
              )}
            </div>

            <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-[#dce7dc] bg-[#eef4ec] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <h3 className="font-semibold text-[#234735]">
                  Vous cherchez une voiture ?
                </h3>
                <p className="mt-1 text-sm text-[#567060]">
                  Parcourez les annonces de véhicules depuis l’accueil.
                </p>
              </div>
              <Link
                href="/#vehicules"
                className="inline-flex w-fit items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#965d72] shadow-sm transition hover:bg-[#f9fbf8]"
              >
                <MagnifyingGlassIcon className="h-4 w-4" />
                Parcourir
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
