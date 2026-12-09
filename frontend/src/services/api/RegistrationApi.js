import { API_BASE, axiosClient } from "../../api/axios";

export const RegistrationApi = {
  // Public endpoints
  getPublicStatus: () => axiosClient.get("/public/registration/status"),
  verifyEligibility: (payload) =>
    axiosClient.post("/public/registration/verify-eligibility", payload),
  submitApplication: (formData) =>
    axiosClient.post("/public/registration/apply", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  trackApplication: (payload) =>
    axiosClient.post("/public/registration/track", payload),

  // Admin endpoints
  listPeriods: () => axiosClient.get("/admin/registrations/periods"),
  createPeriod: (payload) => axiosClient.post("/admin/registrations/periods", payload),
  updatePeriod: (id, payload) => axiosClient.put(`/admin/registrations/periods/${id}`, payload),
  togglePeriod: (id, isActive) =>
    axiosClient.patch(`/admin/registrations/periods/${id}/toggle`, { is_active: isActive }),
  deletePeriod: (id) => axiosClient.delete(`/admin/registrations/periods/${id}`),

  listWhitelist: (periodId) => axiosClient.get(`/admin/registrations/periods/${periodId}/whitelist`),
  addWhitelistEntry: (periodId, payload) =>
    axiosClient.post(`/admin/registrations/periods/${periodId}/whitelist`, payload),
  importWhitelistCsv: (periodId, file) => {
    const fd = new FormData();
    fd.append("csv_file", file);
    return axiosClient.post(`/admin/registrations/periods/${periodId}/whitelist`, fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  deleteWhitelistEntry: (entryId) =>
    axiosClient.delete(`/admin/registrations/whitelist/${entryId}`),

  listApplications: (params = {}) =>
    axiosClient.get("/admin/registrations/applications", { params }),
  showApplication: (id) => axiosClient.get(`/admin/registrations/applications/${id}`),
  documentUrl: (applicationId, index) =>
    `${API_BASE}/api/admin/registrations/applications/${applicationId}/documents/${index}`,
  fetchDocumentBlob: (applicationId, index) =>
    axiosClient.get(`/admin/registrations/applications/${applicationId}/documents/${index}`, {
      responseType: "blob",
    }),
  scheduleTest: (id, payload) =>
    axiosClient.post(`/admin/registrations/applications/${id}/schedule-test`, payload),
  recordTestResult: (id, payload) =>
    axiosClient.post(`/admin/registrations/applications/${id}/record-test`, payload),
  approveApplication: (id, payload = {}) =>
    axiosClient.post(`/admin/registrations/applications/${id}/approve`, payload),
  rejectApplication: (id, payload = {}) =>
    axiosClient.post(`/admin/registrations/applications/${id}/reject`, payload),
};

export default RegistrationApi;
