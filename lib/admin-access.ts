import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-emails";

type AdminAccess =
  | { ok: true; email: string }
  | { ok: false; error: "unauthenticated" | "forbidden" };

export async function getAdminAccess(): Promise<AdminAccess> {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();

  if (!email) return { ok: false, error: "unauthenticated" };
  if (!isAdminEmail(email)) return { ok: false, error: "forbidden" };
  return { ok: true, email };
}
