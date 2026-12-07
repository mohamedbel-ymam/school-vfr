import React from "react";
import { GraduationCap } from "lucide-react";
import RoleDashboardShell from "./RoleDashboardShell.jsx";
import { STUDENT_DASHBOARD_ROUTE } from "../router/pahts.js";
import { useAuth } from "../context/AuthContext.jsx";
import { StudentAdministrationSidebar } from "./administration/StudentAdministrationSidebar.jsx";
import StudentDropDownMenu from "./drop-down-menu/StudentDropDownMenu.jsx";

export default function StudentDashboardLayout() {
  const { user } = useAuth();
  const studentName =
    user?.firstname && user?.lastname
      ? `${user.firstname} ${user.lastname}`
      : user?.name || "Élève";
  const degreeName =
    user?.degree?.name || user?.degree_name || user?.classe?.name || "";

  return (
    <RoleDashboardShell
      allowedRoles={["student"]}
      dashboardRoute={STUDENT_DASHBOARD_ROUTE}
      loadingText="Chargement de l'espace élève…"
      mobileMenuTitle="Menu Élève"
      badgeClassName="bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
      badgeIcon={GraduationCap}
      badgeLabel="Espace Élève"
      displayName={studentName}
      subtitle={degreeName}
      sidebar={<StudentAdministrationSidebar />}
      dropdownMenu={<StudentDropDownMenu />}
    />
  );
}
