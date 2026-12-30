import { axiosClient } from "../../api/axios";

export const ElabApi = {
  /* -------- Shared Catalog & Access Gate -------- */
  getAccessStatus() {
    return axiosClient.get("/elab/access");
  },

  listExperiments(params = {}) {
    return axiosClient.get("/elab/experiments", { params });
  },

  getExperiment(slug) {
    return axiosClient.get(`/elab/experiments/${encodeURIComponent(slug)}`);
  },

  /* -------- AI Formula Scanner (Handwriting TBI & Keyboard -> Math) -------- */
  getFormulaScanQuota() {
    return axiosClient.get("/elab/formula-scan/quota");
  },

  scanFormula(payload) {
    return axiosClient.post("/elab/formula-scan", payload);
  },

  /* -------- Admin Management -------- */
  adminGetSettings() {
    return axiosClient.get("/admin/elab/settings");
  },

  adminToggleStudentAccess(studentAccessEnabled) {
    return axiosClient.patch("/admin/elab/settings/student-access", {
      ...(typeof studentAccessEnabled === "boolean"
        ? { student_access_enabled: studentAccessEnabled }
        : {}),
    });
  },

  adminListExperiments(params = {}) {
    return axiosClient.get("/admin/elab/experiments", { params });
  },

  adminToggleExperiment(id, isActive) {
    return axiosClient.patch(`/admin/elab/experiments/${id}/toggle`, {
      ...(typeof isActive === "boolean" ? { is_active: isActive } : {}),
    });
  },

  /* -------- Teacher Assignments & Grading -------- */
  teacherListClasses() {
    return axiosClient.get("/enseignant/degrees");
  },

  teacherListAssignments(params = {}) {
    return axiosClient.get("/enseignant/elab/assignments", { params });
  },

  teacherCreateAssignment(payload) {
    return axiosClient.post("/enseignant/elab/assignments", payload);
  },

  teacherGetAssignment(id) {
    return axiosClient.get(`/enseignant/elab/assignments/${id}`);
  },

  teacherDeleteAssignment(id) {
    return axiosClient.delete(`/enseignant/elab/assignments/${id}`);
  },

  teacherListSubmissions(assignmentId, params = {}) {
    return axiosClient.get(`/enseignant/elab/assignments/${assignmentId}/submissions`, {
      params,
    });
  },

  teacherGradeSubmission(submissionId, payload) {
    return axiosClient.post(`/enseignant/elab/submissions/${submissionId}/grade`, payload);
  },

  /* -------- Student Workspace & Sandbox -------- */
  studentSandboxList(params = {}) {
    return axiosClient.get("/eleve/elab/sandbox", { params });
  },

  studentSandboxShow(slug) {
    return axiosClient.get(`/eleve/elab/sandbox/${encodeURIComponent(slug)}`);
  },

  studentListAssignments(params = {}) {
    return axiosClient.get("/eleve/elab/assignments", { params });
  },

  studentGetAssignment(id) {
    return axiosClient.get(`/eleve/elab/assignments/${id}`);
  },

  studentSaveProgress(assignmentId, payload) {
    return axiosClient.put(`/eleve/elab/assignments/${assignmentId}/progress`, payload);
  },

  studentSubmit(assignmentId, payload) {
    return axiosClient.post(`/eleve/elab/assignments/${assignmentId}/submit`, payload);
  },

  /* -------- Parent Read-Only View -------- */
  parentChildren() {
    return axiosClient.get("/parent/children");
  },

  parentChildLabs(childId) {
    return axiosClient.get(`/parent/elab/children/${childId}/labs`);
  },
};

export default ElabApi;
