import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import RentalRequestManager from "@/components/RentalRequestManager";

export default async function RentalRequestsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    redirect("/login?callbackUrl=%2Fdashboard%2Flocations");
  }

  return <RentalRequestManager />;
}
