import { axiosClient } from "../../api/axios";

export const PublicInfoSessionApi = {
  meta() {
    return axiosClient.get("/public/info-sessions/meta");
  },
  verifyCode(accessCode) {
    return axiosClient.post("/public/info-sessions/verify-code", {
      access_code: accessCode,
    });
  },
  register(payload) {
    return axiosClient.post("/public/info-sessions/register", payload);
  },
};

export const AdminInfoSessionApi = {
  // 60s Rolling Code
  getCurrentCode(params = {}) {
    return axiosClient.get("/admin/info-sessions/code", { params });
  },
  rotateCode(payload = {}) {
    return axiosClient.post("/admin/info-sessions/code/rotate", payload);
  },
  revokeCode(id) {
    return axiosClient.post(`/admin/info-sessions/code/${id}/revoke`);
  },

  // Private Whitelist
  listWhitelist(params = {}) {
    return axiosClient.get("/admin/info-sessions/whitelist", { params });
  },
  addWhitelistEntry(payload) {
    return axiosClient.post("/admin/info-sessions/whitelist", payload);
  },
  uploadWhitelistCsv(file, degreeId = "") {
    const fd = new FormData();
    fd.append("csv_file", file);
    if (degreeId) fd.append("degree_id", String(degreeId));
    return axiosClient.post("/admin/info-sessions/whitelist", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  deleteWhitelistEntry(id) {
    return axiosClient.delete(`/admin/info-sessions/whitelist/${id}`);
  },

  // Enrollments
  listEnrollments(params = {}) {
    return axiosClient.get("/admin/info-sessions/enrollments", { params });
  },
  approveEnrollment(id, adminNotes = "") {
    return axiosClient.post(`/admin/info-sessions/enrollments/${id}/approve`, {
      admin_notes: adminNotes || null,
    });
  },
  rejectEnrollment(id, adminNotes = "") {
    return axiosClient.post(`/admin/info-sessions/enrollments/${id}/reject`, {
      admin_notes: adminNotes || null,
    });
  },
  createManualStudent(payload) {
    return axiosClient.post("/admin/info-sessions/students", payload);
  },

  // Groups (max 12 per degree)
  listGroups(params = {}) {
    return axiosClient.get("/admin/info-sessions/groups", { params });
  },
  createGroup(payload) {
    return axiosClient.post("/admin/info-sessions/groups", payload);
  },
  moveStudent(studentId, targetGroupId) {
    return axiosClient.post("/admin/info-sessions/groups/move-student", {
      student_id: Number(studentId),
      target_group_id: Number(targetGroupId),
    });
  },

  // Multi-Channel Notifications (In-App + Web Push, E-mail, SMS)
  sendNotifications(payload) {
    return axiosClient.post("/admin/info-sessions/notifications/send", payload);
  },
  sendManualSms(payload) {
    return axiosClient.post("/admin/info-sessions/sms/send", payload);
  },
  listSmsSchedules(params = {}) {
    return axiosClient.get("/admin/info-sessions/notifications/schedules", { params });
  },
  createSmsSchedule(payload) {
    return axiosClient.post("/admin/info-sessions/notifications/schedules", payload);
  },
  toggleSmsSchedule(id, autoEnabled) {
    return axiosClient.patch(`/admin/info-sessions/sms/schedules/${id}/toggle`, {
      auto_enabled: autoEnabled,
    });
  },
  deleteSmsSchedule(id) {
    return axiosClient.delete(`/admin/info-sessions/sms/schedules/${id}`);
  },
  dispatchDueSms() {
    return axiosClient.post("/admin/info-sessions/sms/dispatch-due");
  },
  listNotificationLogs(params = {}) {
    return axiosClient.get("/admin/info-sessions/notifications/logs", { params });
  },
  listSmsLogs(params = {}) {
    return axiosClient.get("/admin/info-sessions/notifications/logs", { params });
  },
};

export default AdminInfoSessionApi;
