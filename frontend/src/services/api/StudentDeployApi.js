import { API_BASE, axiosClient } from "../../api/axios";

const StudentDeployApi = {
  // Student endpoints (strictly Informatique students only)
  getMyProject: () => axiosClient.get("/student-projects/me"),
  readMyFile: (path) => axiosClient.get("/student-projects/me/file", { params: { path } }),
  aiCheckMyProject: () => axiosClient.post("/student-projects/me/ai-check"),
  deployProject: (formData) =>
    axiosClient.post("/student-projects/deploy", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  deployInline: (payload) => axiosClient.post("/student-projects/deploy", payload),
  deleteMyProject: () => axiosClient.delete("/student-projects/me"),

  // Teacher / Admin moderation endpoints
  listAll: (params = {}) => axiosClient.get("/teacher/student-projects", { params }),
  toggleStudentAccess: (enabled) =>
    axiosClient.patch("/teacher/student-projects/settings", { enabled }),
  show: (id) => axiosClient.get(`/teacher/student-projects/${id}`),
  readProjectFile: (id, path) =>
    axiosClient.get(`/teacher/student-projects/${id}/file`, { params: { path } }),
  previewUrl: (id, entryFile = "index.html") =>
    `${API_BASE}/api/teacher/student-projects/${id}/preview/${encodeURIComponent(entryFile)}`,
  aiScan: (id) => axiosClient.post(`/teacher/student-projects/${id}/ai-scan`),
  securityScan: (id) => axiosClient.post(`/teacher/student-projects/${id}/security-scan`),
  approve: (id, review_feedback = "") =>
    axiosClient.post(`/teacher/student-projects/${id}/approve`, {
      review_feedback: review_feedback || null,
    }),
  reject: (id, review_feedback) =>
    axiosClient.post(`/teacher/student-projects/${id}/reject`, { review_feedback }),
  suspend: (id, review_feedback = "") =>
    axiosClient.post(`/teacher/student-projects/${id}/suspend`, {
      review_feedback: review_feedback || null,
    }),
  remove: (id) => axiosClient.delete(`/teacher/student-projects/${id}`),

  // Private showcase feed (Teachers & Admins ONLY)
  staffShowcase: () => axiosClient.get("/staff/student-projects/showcase"),
};

export default StudentDeployApi;
