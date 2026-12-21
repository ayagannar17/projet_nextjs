import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import PurchaseRequestManager from "@/components/PurchaseRequestManager";
import { authOptions } from "@/lib/auth";

export default async function PurchaseRequestsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6]">
      <PurchaseRequestManager />
    </div>
  );
}
