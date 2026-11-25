"use client";

import { SessionProvider } from "next-auth/react";
import {
  CompareFloatingBar,
  CompareProvider,
} from "@/components/CompareProvider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <CompareProvider>
        {children}
        <CompareFloatingBar />
      </CompareProvider>
    </SessionProvider>
  );
}