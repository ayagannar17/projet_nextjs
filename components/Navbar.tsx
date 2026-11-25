"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline";

export default function Navbar() {
  const { data: session } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isSuspended = session?.user?.isActive === false;

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <nav className="sticky top-0 z-30 border-b border-[#e7ebe7] bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="flex h-[4.25rem] items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xl font-bold tracking-tight text-[#603b4b]"
            onClick={closeMobileMenu}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-sm font-bold text-[#442833]">
              A
            </span>
            Auto<span className="text-brand">Marché</span>
          </Link>

          <div className="hidden items-center gap-3 lg:flex xl:gap-5">
            <Link
              href="/#vehicules"
              className="text-sm font-medium text-[#52615a] transition hover:text-[#965d72]"
            >
              Les voitures
            </Link>
            <Link
              href="/#fonctionnement"
              className="text-sm font-medium text-[#52615a] transition hover:text-[#965d72]"
            >
              Vendre
            </Link>
            {isSuspended ? (
              <button
                onClick={() => signOut()}
                className="rounded-xl border border-[#f0cdbb] px-4 py-2.5 text-sm font-semibold text-[#9a4f23] transition hover:bg-[#fff7f2]"
              >
                Compte suspendu · Déconnexion
              </button>
            ) : session?.user?.email ? (
              <>
                <Link
                  href="/dashboard"
                  className="text-sm font-medium text-[#52615a] transition hover:text-[#965d72]"
                >
                  Mon espace
                </Link>
                {session.user?.role === "admin" && (
                  <Link
                    href="/admin/utilisateurs"
                    className="text-sm font-medium text-[#52615a] transition hover:text-[#965d72]"
                  >
                    Utilisateurs
                  </Link>
                )}
                {session.user?.role === "admin" && (
                  <Link
                    href="/admin/annonces"
                    className="text-sm font-medium text-[#52615a] transition hover:text-[#965d72]"
                  >
                    Annonces
                  </Link>
                )}
                {session.user?.role === "admin" && (
                  <Link
                    href="/admin/statistiques"
                    className="text-sm font-medium text-[#52615a] transition hover:text-[#965d72]"
                  >
                    Statistiques
                  </Link>
                )}
                {session.user?.role === "admin" && (
                  <Link
                    href="/admin/reclamations"
                    className="text-sm font-medium text-[#52615a] transition hover:text-[#965d72]"
                  >
                    Réclamations
                  </Link>
                )}
                <button
                  onClick={() => signOut()}
                  className="rounded-xl bg-[#965d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754354]"
                >
                  Déconnexion
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-sm font-medium text-[#52615a] transition hover:text-[#965d72]"
                >
                  Connexion
                </Link>
                <Link
                  href="/register"
                  className="rounded-xl bg-[#965d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754354]"
                >
                  Déposer une annonce
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="rounded-lg p-2 text-[#965d72] transition hover:bg-[#f1f5f0] lg:hidden"
            aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <XMarkIcon className="h-5 w-5" />
            ) : (
              <Bars3Icon className="h-5 w-5" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="flex flex-col gap-1 border-t border-[#edf0ed] py-3 lg:hidden">
            <Link
              href="/#vehicules"
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#52615a] hover:bg-[#f5f7f4]"
              onClick={closeMobileMenu}
            >
              Les voitures
            </Link>
            <Link
              href="/#fonctionnement"
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#52615a] hover:bg-[#f5f7f4]"
              onClick={closeMobileMenu}
            >
              Vendre
            </Link>
            {isSuspended ? (
              <button
                onClick={() => {
                  signOut();
                  closeMobileMenu();
                }}
                className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#9a4f23] hover:bg-[#fff7f2]"
              >
                Compte suspendu · Déconnexion
              </button>
            ) : session?.user?.email ? (
              <>
                <Link
                  href="/dashboard"
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#52615a] hover:bg-[#f5f7f4]"
                  onClick={closeMobileMenu}
                >
                  Mon espace
                </Link>
                {session.user?.role === "admin" && (
                  <Link
                    href="/admin/utilisateurs"
                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#52615a] hover:bg-[#f5f7f4]"
                    onClick={closeMobileMenu}
                  >
                    Utilisateurs
                  </Link>
                )}
                {session.user?.role === "admin" && (
                  <Link
                    href="/admin/annonces"
                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#52615a] hover:bg-[#f5f7f4]"
                    onClick={closeMobileMenu}
                  >
                    Annonces
                  </Link>
                )}
                {session.user?.role === "admin" && (
                  <Link
                    href="/admin/statistiques"
                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#52615a] hover:bg-[#f5f7f4]"
                    onClick={closeMobileMenu}
                  >
                    Statistiques
                  </Link>
                )}
                {session.user?.role === "admin" && (
                  <Link
                    href="/admin/reclamations"
                    className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#52615a] hover:bg-[#f5f7f4]"
                    onClick={closeMobileMenu}
                  >
                    Réclamations
                  </Link>
                )}
                <button
                  onClick={() => {
                    signOut();
                    closeMobileMenu();
                  }}
                  className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#52615a] hover:bg-[#f5f7f4]"
                >
                  Déconnexion
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#52615a] hover:bg-[#f5f7f4]"
                  onClick={closeMobileMenu}
                >
                  Connexion
                </Link>
                <Link
                  href="/register"
                  className="mt-1 rounded-xl bg-[#965d72] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[#754354]"
                  onClick={closeMobileMenu}
                >
                  Déposer une annonce
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
