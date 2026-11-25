import { redirect } from "next/navigation";
import AdminComplaintManager from "@/components/AdminComplaintManager";
import { getAdminAccess } from "@/lib/admin-access";

export default async function AdminComplaintsPage() {
  const access = await getAdminAccess();

  if (!access.ok) {
    redirect(access.error === "unauthenticated" ? "/login" : "/dashboard");
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6]">
      <AdminComplaintManager />
    </div>
  );
}
