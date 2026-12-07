import React from "react";
import { BookOpen } from "lucide-react";
import RoleDashboardShell from "./RoleDashboardShell.jsx";
import { TEACHER_DASHBOARD_ROUTE } from "../router/pahts.js";
import { useAuth } from "../context/AuthContext.jsx";
import { TeacherAdministrationSidebar } from "./administration/TeacherAdministrationSidebar.jsx";
import TeacherDropDownMenu from "./drop-down-menu/TeacherDropDownMenu.jsx";

export default function TeacherDashboardLayout() {
  const { user } = useAuth();
  const teacherName =
    user?.firstname && user?.lastname
      ? `${user.firstname} ${user.lastname}`
      : user?.name || "Enseignant";
  const subjectName = user?.subject?.name || user?.subject_name || "";

  return (
    <RoleDashboardShell
      allowedRoles={["teacher", "admin", "superadmin"]}
      dashboardRoute={TEACHER_DASHBOARD_ROUTE}
      loadingText="Chargement de l'espace enseignant…"
      mobileMenuTitle="Menu Enseignant"
      badgeClassName="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
      badgeIcon={BookOpen}
      badgeLabel="Corps Enseignant"
      displayName={`Pr. ${teacherName}`}
      subtitle={subjectName}
      sidebar={<TeacherAdministrationSidebar />}
      dropdownMenu={<TeacherDropDownMenu />}
    />
  );
}
