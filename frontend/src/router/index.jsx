import React, { Suspense, lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { RequireAuth, RequireRole, GuestOnly, InformatiqueRoute } from "./guards";

/* ===================== LAYOUTS (LIGHTWEIGHT SHELLS) ===================== */
import Layout from "@/layouts/Layout.jsx";
import GuestLayout from "@/layouts/GeustLayout.jsx";
import StudentDashboardLayout from "@/layouts/StudentDashboardLayout.jsx";
import AdminDashboardLayout from "@/layouts/AdminDashboardLayout.jsx";
import TeacherDashboardLayout from "@/layouts/TeacherDashboardLayout.jsx";
import ParentDashboardLayout from "@/layouts/ParentDashboardLayout.jsx";

/* ===================== LAZY PAGES ===================== */
const Home = lazy(() => import("@/pages/Home.jsx"));
const Notfound = lazy(() => import("@/pages/Notfound.jsx"));
const Login = lazy(() => import("@/pages/Login.jsx"));
const Unauthorized = lazy(() => import("@/pages/Unauthorized.jsx"));
const PublicWaitingList = lazy(() => import("@/pages/PublicWaitingList.jsx"));

/* ===================== SETTINGS ===================== */
const AccountSettings = lazy(() => import("@/components/settings/Account.jsx"));

/* ===================== STUDENT ===================== */
const StudentDashboard = lazy(() => import("@/components/student/StudentDashboard.jsx"));
const StudentTimetable = lazy(() => import("@/components/student/StudentTimeTable.jsx"));
const StudentEvents = lazy(() => import("@/components/student/StudentEvents.jsx"));
const StudentDocuments = lazy(() => import("@/components/student/StudentDocuments.jsx"));
const StudentDevoirs = lazy(() => import("@/components/student/StudentDevoirs.jsx"));
const StudentNotesPage = lazy(() => import("@/components/student/StudentNotesPage"));
const StudentDisciplinePage = lazy(() => import("@/components/student/StudentDisciplinePage"));
const StudentTestsList = lazy(() => import("@/components/student/tests/StudentTestsList.jsx"));
const StartTest = lazy(() => import("@/components/student/tests/StartTest.jsx"));
const TestScreen = lazy(() => import("@/components/student/tests/TestScreen.jsx"));
const TestResult = lazy(() => import("@/components/student/tests/TestResult.jsx"));

/* ===================== TEACHER ===================== */
const TeacherDashboard = lazy(() => import("@/components/teacher/TeacherDashboard.jsx"));
const TeacherTimetable = lazy(() => import("@/components/teacher/TeacherTimeTable.jsx"));
const TeacherEvents = lazy(() => import("@/components/teacher/TeacherEvents.jsx"));
const TeacherDocuments = lazy(() => import("@/components/teacher/TeacherDocuments.jsx"));
const TeacherDevoirs = lazy(() => import("@/components/teacher/TeacherDevoirs.jsx"));
const TeacherGradesDashboard = lazy(() => import("@/components/teacher/grades/TeacherGradesDashboard.jsx"));
const TeacherDisciplineDashboard = lazy(() => import("@/components/teacher/rates/TeacherDisciplineDashboard.jsx"));
const TeacherAttendanceDegrees = lazy(() => import("../components/teacher/attendances/TeacherAttendanceDegrees.jsx"));
const TeacherTestsList = lazy(() => import("@/components/teacher/tests/TeacherTestsList.jsx"));
const CreateTestForm = lazy(() => import("@/components/teacher/tests/CreateTestForm.jsx"));
const AddQuestions = lazy(() => import("@/components/teacher/tests/AddQuestions.jsx"));
const AssignStudents = lazy(() => import("@/components/teacher/tests/AssignStudents.jsx"));
const ReviewAndActivate = lazy(() => import("@/components/teacher/tests/ReviewAndActivate.jsx"));
const TestResults = lazy(() => import("@/components/teacher/tests/TestResults.jsx"));

/* ===================== PARENT ===================== */
const ParentDashboard = lazy(() => import("@/components/parent/ParentDashboard.jsx"));
const ParentEvents = lazy(() => import("@/components/parent/ParentEvents.jsx"));
const ParentTimetable = lazy(() => import("@/components/parent/ParentTimeTable.jsx"));

/* ===================== ADMIN ===================== */
const AdminDashboard = lazy(() => import("@/components/admin/pages/AdminDashboard.jsx"));
const ManageParents = lazy(() => import("@/components/admin/pages/ManageParents.jsx"));
const ManageStudents = lazy(() => import("@/components/admin/pages/ManageStudents.jsx"));
const ManageTeachers = lazy(() => import("@/components/admin/pages/ManageTeachers.jsx"));
const ManageBoursier = lazy(() => import("@/components/admin/pages/ManageBoursiers.jsx"));
const ManageTimetables = lazy(() => import("@/components/admin/pages/ManageTimeTables.jsx"));
const ManageEvents = lazy(() => import("@/components/admin/pages/ManageEvents.jsx"));
const ManageGroups = lazy(() => import("@/components/admin/pages/ManageGroups.jsx"));
const ManageWaitingList = lazy(() => import("@/components/admin/pages/ManageWaitingList.jsx"));
const ManageMonthlyPlans = lazy(() => import("@/components/admin/pages/ManageMonthlyPlans.jsx"));
const AdminAttendanceDegrees = lazy(() => import("../components/admin/pages/attendance/AdminAttendanceDegrees.jsx"));
const AdminAttendanceDegreePage = lazy(() => import("../components/admin/pages/attendance/AdminAttendanceDegreePage.jsx"));
const AttendanceScanner = lazy(() => import("@/components/admin/attendance/AttendanceScanner.jsx"));
const SmartScanPage = lazy(() => import("@/components/smart-scan/SmartScanPage.jsx"));
const AcademyControlPage = lazy(() => import("@/components/academy/AcademyControlPage.jsx"));
const AcademyLiveSessionPage = lazy(() => import("@/components/academy/AcademyLiveSessionPage.jsx"));
const StudentAcademyPage = lazy(() => import("@/components/academy/StudentAcademyPage.jsx"));
const AdminDocuments = lazy(() => import("@/components/admin/pages/AdminDocuments.jsx"));
const AdminDevoirs = lazy(() => import("@/components/admin/pages/AdminDevoirs.jsx"));
const SendNotification = lazy(() => import("@/components/admin/pages/SendNotification.jsx"));
const AdminsPage = lazy(() => import("@/components/admin/pages/AdminsPage.jsx"));
const AdminDisciplineDashboard = lazy(() => import("../components/admin/pages/components/Rating/AdminDisciplineDashboard"));
const AdminGradesHome = lazy(() => import("../components/admin/pages/components/Grades/AdminGradesHome"));
const AdminGradesDegrees = lazy(() => import("../components/admin/pages/components/Grades/AdminGradesDegree"));
const AdminGradesAttributionDegree = lazy(() => import("../components/admin/pages/components/Grades/AdminGradesAttributionDegree"));
const AdminGradesResultsDegree = lazy(() => import("../components/admin/pages/components/Grades/AdminGradesResultsDegree"));
const AdminSettingsHub = lazy(() => import("../components/admin/pages/components/settings/AdminSettingsHub.jsx"));
const AdminSettingsStudents = lazy(() => import("../components/admin/pages/components/settings/AdminSettingsStudents.jsx"));
const AdminSettingsTeachers = lazy(() => import("../components/admin/pages/components/settings/AdminSettingsTeachers.jsx"));
const AdminSettingsParents = lazy(() => import("../components/admin/pages/components/settings/AdminSettingsParents.jsx"));
const AdminSettingsAdmins = lazy(() => import("../components/admin/pages/components/settings/AdminSettingsAdmins.jsx"));
const AdminTestsList = lazy(() => import("@/components/admin/pages/AdminTestsList.jsx"));
const AdminTestDetails = lazy(() => import("@/components/admin/pages/AdminTestsDetails.jsx"));
const AdminStudentContactsPage = lazy(() => import("@/components/admin/pages/AdminStudentContactsPage.jsx"));

/* ===================== BOURSIER & E-LAB ===================== */
const BoursierDashboard = lazy(() => import("@/components/boursier/BoursierDashboard.jsx"));
const LabCatalogPage = lazy(() => import("@/pages/lab/LabCatalogPage.jsx"));
const LabExperimentPage = lazy(() => import("@/pages/lab/LabExperimentPage.jsx"));
const LabAttemptPage = lazy(() => import("@/pages/lab/LabAttemptPage.jsx"));
const ElabHubPage = lazy(() => import("@/components/elab/ElabHubPage.jsx"));
const ElabBenchPage = lazy(() => import("@/components/elab/ElabBenchPage.jsx"));
const TeacherElabReviewPage = lazy(() => import("@/components/elab/TeacherElabReviewPage.jsx"));
const InformatiqueStudentPage = lazy(() => import("@/components/informatique/InformatiqueStudentPage.jsx"));
const InformatiqueTeacherPage = lazy(() => import("@/components/informatique/InformatiqueTeacherPage.jsx"));
const StudentDeployPage = lazy(() => import("@/components/student-deploy/StudentDeployPage.jsx"));
const TeacherStudentProjectsPage = lazy(() => import("@/components/student-deploy/TeacherStudentProjectsPage.jsx"));
const StaffShowcasePage = lazy(() => import("@/components/student-deploy/StaffShowcasePage.jsx"));
const PublicRegistrationPage = lazy(() => import("@/pages/registration/PublicRegistrationPage.jsx"));
const PublicRegistrationTrackPage = lazy(() => import("@/pages/registration/PublicRegistrationTrackPage.jsx"));
const AdminRegistrationsPage = lazy(() => import("@/components/admin/pages/AdminRegistrationsPage.jsx"));
const PublicInfoSessionPage = lazy(() => import("@/pages/info-session/PublicInfoSessionPage.jsx"));
const AdminInfoSessionsPage = lazy(() => import("@/components/admin/pages/AdminInfoSessionsPage.jsx"));

import { DashboardSkeleton } from "@/components/dashboard/DashboardPrimitives.jsx";

/* ===================== CONSTANT ===================== */
export const LOGIN_ROUTE = "/connexion";

const pageFallback = (
  <div className="p-4 sm:p-6">
    <DashboardSkeleton kpiCount={4} />
  </div>
);

function withSuspense(Component) {
  return (
    <Suspense fallback={pageFallback}>
      <Component />
    </Suspense>
  );
}

/* ===================== ROUTER ===================== */
export const router = createBrowserRouter([
  /* ---------- PUBLIC ---------- */
  {
    element: <Layout />,
    children: [
      { path: "/", element: withSuspense(Home) },
      { path: "/preinscription", element: withSuspense(PublicRegistrationPage) },
      { path: "/preinscription/suivi", element: withSuspense(PublicRegistrationTrackPage) },
      { path: "/inscription", element: <Navigate to="/preinscription" replace /> },
      { path: "/inscription/suivi", element: <Navigate to="/preinscription/suivi" replace /> },
      { path: "/seance-informatique", element: withSuspense(PublicInfoSessionPage) },
      { path: "/lab", element: withSuspense(LabCatalogPage) },
      { path: "/lab/:slug", element: withSuspense(LabExperimentPage) },
      { path: "/lab/attempt/:attemptId", element: withSuspense(LabAttemptPage) },
      { path: "/unauthorized", element: withSuspense(Unauthorized) },
      { path: "*", element: withSuspense(Notfound) },
    ],
  },

  /* ---------- GUEST / PUBLIC WAITING LIST ---------- */
  {
    element: <GuestLayout />,
    children: [
      {
        element: <GuestOnly />,
        children: [{ path: LOGIN_ROUTE, element: withSuspense(Login) }],
      },
      { path: "/waiting-list", element: withSuspense(PublicWaitingList) },
    ],
  },

  /* ---------- STUDENT ---------- */
  {
    element: <RequireAuth />,
    children: [
      {
        element: <RequireRole roles={["student"]} />,
        children: [
          {
            path: "/élève",
            element: <StudentDashboardLayout />,
            children: [
              { index: true, element: <Navigate to="tableau de bord" replace /> },
              { path: "tableau de bord", element: withSuspense(StudentDashboard) },
              { path: "tableau de bord/:degree", element: withSuspense(StudentDashboard) },
              { path: "emploi du temps", element: withSuspense(StudentTimetable) },
              { path: "événements", element: withSuspense(StudentEvents) },
              { path: "documents", element: withSuspense(StudentDocuments) },
              { path: "devoirs", element: withSuspense(StudentDevoirs) },
              { path: "paramètres", element: withSuspense(AccountSettings) },
              { path: "notes", element: withSuspense(StudentNotesPage) },
              { path: "discipline", element: withSuspense(StudentDisciplinePage) },
              { path: "elab", element: withSuspense(ElabHubPage) },
              {
                element: <InformatiqueRoute />,
                children: [
                  { path: "academie", element: withSuspense(StudentAcademyPage) },
                ],
              },
              {
                path: "elab/sandbox/:slug",
                element: (
                  <Suspense fallback={pageFallback}>
                    <ElabBenchPage mode="sandbox" />
                  </Suspense>
                ),
              },
              {
                path: "elab/assignments/:assignmentId",
                element: (
                  <Suspense fallback={pageFallback}>
                    <ElabBenchPage mode="assignment" />
                  </Suspense>
                ),
              },
              {
                path: "tests",
                children: [
                  { index: true, element: withSuspense(StudentTestsList) },
                  { path: ":id/start", element: withSuspense(StartTest) },
                  { path: "attempt/:id", element: withSuspense(TestScreen) },
                  { path: "resultat/:id", element: withSuspense(TestResult) },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  /* ---------- TEACHER ---------- */
  {
    element: <RequireAuth />,
    children: [
      {
        element: <RequireRole roles={["teacher", "admin"]} />,
        children: [
          {
            path: "/enseignant",
            element: <TeacherDashboardLayout />,
            children: [
              { index: true, element: <Navigate to="tableau de bord" replace /> },
              { path: "tableau de bord", element: withSuspense(TeacherDashboard) },
              { path: "emploi du temps", element: withSuspense(TeacherTimetable) },
              { path: "événements", element: withSuspense(TeacherEvents) },
              { path: "documents", element: withSuspense(TeacherDocuments) },
              { path: "devoirs", element: withSuspense(TeacherDevoirs) },
              { path: "paramètres", element: withSuspense(AccountSettings) },
              { path: "tests", element: withSuspense(TeacherTestsList) },
              { path: "tests/create", element: withSuspense(CreateTestForm) },
              { path: "tests/:id/questions", element: withSuspense(AddQuestions) },
              { path: "tests/:id/assign", element: withSuspense(AssignStudents) },
              { path: "tests/:id/review", element: withSuspense(ReviewAndActivate) },
              { path: "tests/:id/results", element: withSuspense(TestResults) },
              { path: "notes", element: withSuspense(TeacherGradesDashboard) },
              { path: "discipline", element: withSuspense(TeacherDisciplineDashboard) },
              { path: "attendance", element: withSuspense(TeacherAttendanceDegrees) },
              { path: "attendance/:degreeId", element: withSuspense(TeacherAttendanceDegrees) },
              { path: "elab", element: withSuspense(ElabHubPage) },
              {
                element: <InformatiqueRoute />,
                children: [
                  { path: "vitrine-projets", element: withSuspense(StaffShowcasePage) },
                  { path: "academie", element: withSuspense(AcademyControlPage) },
                  { path: "academie/seance/:sessionId", element: withSuspense(AcademyLiveSessionPage) },
                ],
              },
              {
                path: "elab/sandbox/:slug",
                element: (
                  <Suspense fallback={pageFallback}>
                    <ElabBenchPage mode="sandbox" />
                  </Suspense>
                ),
              },
              {
                path: "elab/assignments/:assignmentId/review",
                element: withSuspense(TeacherElabReviewPage),
              },
            ],
          },
        ],
      },
    ],
  },

  /* ---------- ADMIN ---------- */
  {
    element: <RequireAuth />,
    children: [
      {
        element: <RequireRole roles={["admin"]} />,
        children: [
          {
            path: "/admin",
            element: <AdminDashboardLayout />,
            children: [
              { index: true, element: <Navigate to="tableau de bord" replace /> },
              { path: "tableau de bord", element: withSuspense(AdminDashboard) },
              { path: "admins", element: withSuspense(AdminsPage) },
              { path: "manage-parents", element: withSuspense(ManageParents) },
              { path: "manage-élèves", element: withSuspense(ManageStudents) },
              { path: "manage-enseignants", element: withSuspense(ManageTeachers) },
              { path: "manage-boursiers", element: withSuspense(ManageBoursier) },
              { path: "manage-timetables", element: withSuspense(ManageTimetables) },
              { path: "manage-événements", element: withSuspense(ManageEvents) },
              { path: "groupes", element: withSuspense(ManageGroups) },
              { path: "plans", element: withSuspense(ManageMonthlyPlans) },
              { path: "waiting-list", element: withSuspense(ManageWaitingList) },
              { path: "preinscriptions", element: withSuspense(AdminRegistrationsPage) },
              { path: "inscriptions", element: <Navigate to="/admin/preinscriptions" replace /> },
              { path: "seances-informatique", element: withSuspense(AdminInfoSessionsPage) },
              { path: "documents", element: withSuspense(AdminDocuments) },
              { path: "devoirs", element: withSuspense(AdminDevoirs) },
              { path: "presences", element: withSuspense(AdminAttendanceDegrees) },
              { path: "presences/scanner", element: withSuspense(AttendanceScanner) },
              { path: "scan-intelligent", element: withSuspense(SmartScanPage) },
              { path: "presences/:degreeId", element: withSuspense(AdminAttendanceDegreePage) },
              { path: "presences/:degreeId/scanner", element: withSuspense(AttendanceScanner) },
              { path: "notifications", element: withSuspense(SendNotification) },
              { path: "tests", element: withSuspense(AdminTestsList) },
              { path: "tests/:id", element: withSuspense(AdminTestDetails) },
              { path: "student-contacts", element: withSuspense(AdminStudentContactsPage) },
              { path: "notes", element: withSuspense(AdminGradesHome) },
              { path: "notes/attribution", element: withSuspense(AdminGradesDegrees) },
              { path: "notes/resultats", element: withSuspense(AdminGradesDegrees) },
              { path: "notes/attribution/:degreeId", element: withSuspense(AdminGradesAttributionDegree) },
              { path: "notes/resultats/:degreeId", element: withSuspense(AdminGradesResultsDegree) },
              { path: "discipline", element: withSuspense(AdminDisciplineDashboard) },
              { path: "vitrine-projets", element: withSuspense(StaffShowcasePage) },
              { path: "elab", element: withSuspense(ElabHubPage) },
              {
                element: <InformatiqueRoute />,
                children: [
                  { path: "academie", element: withSuspense(AcademyControlPage) },
                  { path: "academie/seance/:sessionId", element: withSuspense(AcademyLiveSessionPage) },
                ],
              },
              {
                path: "elab/sandbox/:slug",
                element: (
                  <Suspense fallback={pageFallback}>
                    <ElabBenchPage mode="sandbox" />
                  </Suspense>
                ),
              },
              { path: "paramètres", element: withSuspense(AdminSettingsHub) },
              { path: "paramètres/eleves", element: withSuspense(AdminSettingsStudents) },
              { path: "paramètres/enseignants", element: withSuspense(AdminSettingsTeachers) },
              { path: "paramètres/parents", element: withSuspense(AdminSettingsParents) },
              { path: "paramètres/admins", element: withSuspense(AdminSettingsAdmins) },
            ],
          },
        ],
      },
    ],
  },

  /* ---------- PARENT ---------- */
  {
    element: <RequireAuth />,
    children: [
      {
        element: <RequireRole roles={["parent"]} />,
        children: [
          {
            path: "/parent",
            element: <ParentDashboardLayout />,
            children: [
              { index: true, element: <Navigate to="tableau de bord" replace /> },
              { path: "tableau de bord", element: withSuspense(ParentDashboard) },
              { path: "événements", element: withSuspense(ParentEvents) },
              { path: "emploi du temps", element: withSuspense(ParentTimetable) },
              { path: "elab", element: withSuspense(ElabHubPage) },
              { path: "paramètres", element: withSuspense(AccountSettings) },
            ],
          },
        ],
      },
    ],
  },

  /* ---------- BOURSIER ---------- */
  {
    element: <RequireAuth />,
    children: [
      {
        element: <RequireRole roles={["boursier"]} />,
        children: [
          {
            path: "/boursier",
            element: withSuspense(BoursierDashboard),
            children: [
              { path: "tableau de bord", element: null },
              { path: "paramètres", element: withSuspense(AccountSettings) },
            ],
          },
        ],
      },
    ],
  },

  /* ---------- ESPACE INFORMATIQUE (ISOLATED SANDBOX & COURS) ---------- */
  {
    element: <RequireAuth />,
    children: [
      {
        element: <InformatiqueRoute />,
        children: [
          {
            element: <RequireRole roles={["student", "teacher", "admin"]} />,
            children: [
              { path: "/informatique/eleve", element: withSuspense(InformatiqueStudentPage) },
            ],
          },
          {
            element: <RequireRole roles={["student"]} />,
            children: [
              { path: "/informatique/deployer", element: withSuspense(StudentDeployPage) },
            ],
          },
          {
            element: <RequireRole roles={["teacher", "admin"]} />,
            children: [
              { path: "/informatique/enseignant", element: withSuspense(InformatiqueTeacherPage) },
              { path: "/informatique/projets", element: withSuspense(TeacherStudentProjectsPage) },
            ],
          },
        ],
      },
    ],
  },
]);

export default router;
