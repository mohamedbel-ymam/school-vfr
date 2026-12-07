import React from "react";
import { Shield } from "lucide-react";
import RoleDashboardShell from "./RoleDashboardShell.jsx";
import { ADMIN_DASHBOARD_ROUTE } from "../router/pahts.js";
import { useAuth } from "../context/AuthContext.jsx";
import { AdminAdministrationSidebar } from "./administration/AdminAdministrationSidebar.jsx";
import AdminDropDownMenu from "./drop-down-menu/AdminDropDownMenu.jsx";

export default function AdminDashboardLayout() {
  const { user } = useAuth();
  const adminName =
    user?.firstname && user?.lastname
      ? `${user.firstname} ${user.lastname}`
      : user?.name || user?.email || "Administrateur";

  return (
    <RoleDashboardShell
      allowedRoles={["admin", "superadmin"]}
      dashboardRoute={ADMIN_DASHBOARD_ROUTE}
      loadingText="Chargement de l'administration…"
      mobileMenuTitle="Menu Administration"
      badgeClassName="bg-primary/10 text-primary"
      badgeIcon={Shield}
      badgeLabel="Direction"
      displayName={adminName}
      sidebar={<AdminAdministrationSidebar />}
      dropdownMenu={<AdminDropDownMenu />}
    />
  );
}
