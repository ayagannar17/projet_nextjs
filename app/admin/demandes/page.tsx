import { redirect } from "next/navigation";
import AdminVehicleRequestManager from "@/components/AdminVehicleRequestManager";
import { getAdminAccess } from "@/lib/admin-access";

export default async function AdminVehicleRequestsPage() {
  const access = await getAdminAccess();

  if (!access.ok) {
    redirect(access.error === "unauthenticated" ? "/login" : "/dashboard");
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6]">
      <AdminVehicleRequestManager />
    </div>
  );
}
