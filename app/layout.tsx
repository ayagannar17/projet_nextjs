import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import Navbar from "@/components/Navbar";
import { Providers } from "./providers";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AutoMarché | Trouvez votre prochaine voiture",
  description:
    "Parcourez des annonces de voitures d’occasion et trouvez le véhicule qui vous correspond.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body className={inter.className}>
        <Providers>
          <Navbar />
          <main className="min-h-screen">{children}</main>
          <footer className="border-t border-[#e7ebe7] bg-white">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-sm text-[#66736d] sm:px-8 lg:px-10">
              <span>AutoMarché · Tunisie</span>
              <Link
                href="/credits"
                className="font-medium text-[#965d72] underline-offset-2 hover:underline"
              >
                Crédits photos
              </Link>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
