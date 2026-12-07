import React from "react";
import { Users } from "lucide-react";
import RoleDashboardShell from "./RoleDashboardShell.jsx";
import { PARENT_DASHBOARD_ROUTE } from "../router/pahts.js";
import { useAuth } from "../context/AuthContext.jsx";
import { ParentAdministrationSidebar } from "./administration/ParentAdministrationSidebar.jsx";
import ParentDropDownMenu from "./drop-down-menu/ParentDropDownMenu.jsx";

export default function ParentDashboardLayout() {
  const { user } = useAuth();
  const parentName =
    user?.firstname && user?.lastname
      ? `${user.firstname} ${user.lastname}`
      : user?.name || "Famille";

  return (
    <RoleDashboardShell
      allowedRoles={["parent"]}
      dashboardRoute={PARENT_DASHBOARD_ROUTE}
      loadingText="Chargement de l'espace parent…"
      mobileMenuTitle="Menu Famille"
      badgeClassName="bg-amber-500/10 text-amber-600 dark:text-amber-400"
      badgeIcon={Users}
      badgeLabel="Espace Parent"
      displayName={parentName}
      sidebar={<ParentAdministrationSidebar />}
      dropdownMenu={<ParentDropDownMenu />}
    />
  );
}
