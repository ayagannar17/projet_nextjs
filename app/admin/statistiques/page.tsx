import { redirect } from "next/navigation";
import AdminStatistics from "@/components/AdminStatistics";
import { getAdminAccess } from "@/lib/admin-access";

export default async function AdminStatisticsPage() {
  const access = await getAdminAccess();

  if (!access.ok) {
    redirect(access.error === "unauthenticated" ? "/login" : "/dashboard");
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6]">
      <AdminStatistics />
    </div>
  );
}
