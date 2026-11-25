import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import VehicleManager from "@/components/VehicleManager";

export default async function VehicleListingsPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6]">
      <VehicleManager />
    </div>
  );
}
