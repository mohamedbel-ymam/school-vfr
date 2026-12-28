// frontend/src/services/Api/AdminApi.js
import {axiosClient} from "../../api/axios"; // <- your configured instance

const AdminApi = {
  listAdmins(params = {}) {
    return axiosClient.get("/admin/admins", { params });
  },
  listCandidates(params = {}) {
    return axiosClient.get("/admin/admins/candidates", { params });
  },
  assign(userId) {
    return axiosClient.post(`/admin/admins/${userId}/assign`);
  },
  revoke(userId) {
    return axiosClient.post(`/admin/admins/${userId}/revoke`);
  },
  createAdmin(payload) {
    const clean = {
      ...payload,
      role: "admin",
      gender: payload?.gender === "f" ? "f" : "m",
    };
    if (!clean.phone || !String(clean.phone).trim()) delete clean.phone;
    return axiosClient.post("/admin/admin-users", clean);
  },
  updateAdmin(userId, payload) {
    const clean = { ...payload };
    if (!clean.password || !String(clean.password).trim()) {
      delete clean.password;
    }
    if (clean.phone !== undefined && !String(clean.phone).trim()) {
      clean.phone = null;
    }
    return axiosClient.put(`/admin/admin-users/${userId}`, clean);
  },
};

export default AdminApi;
