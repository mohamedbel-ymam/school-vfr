// services/api/UserApi.js
import { axiosClient } from "../../api/axios";

function asArray(resp) {
  if (!resp) return [];
  if (Array.isArray(resp.data)) return resp.data;
  if (Array.isArray(resp.data?.data)) return resp.data.data;
  return [];
}

/**
 * Link primary parent to a student via the real admin user update endpoint.
 * Replaces the previous 700+ guessed-endpoint probing loop.
 */
async function linkParents(studentId, parentIds = []) {
  if (!studentId || !Array.isArray(parentIds) || parentIds.length === 0) return;

  const uniq = Array.from(
    new Set(parentIds.map(Number).filter((n) => Number.isFinite(n) && n > 0))
  );
  if (!uniq.length) return;

  return axiosClient.put(`/admin/users/${studentId}`, {
    student_parent_id: uniq[0],
  });
}

const UserApi = {
  list(params = {}) {
    return axiosClient.get("/admin/users", { params });
  },

  create(payload) {
    return axiosClient.post("/admin/users", payload);
  },

  update(id, payload) {
    return axiosClient.put(`/admin/users/${id}`, payload);
  },

  bulkUpdateGender(userIds, gender) {
    return axiosClient.post("/admin/users/bulk-gender", {
      user_ids: userIds,
      gender,
    });
  },

  show(id) {
    return axiosClient.get(`/admin/users/${id}`);
  },

  delete(id) {
    return axiosClient.delete(`/admin/users/${id}`);
  },
  remove(id) {
    return this.delete(id);
  },
  destroy(id) {
    return this.delete(id);
  },

  all() {
    return axiosClient.get("/admin/users", { params: { per_page: 200 } });
  },

  async students({ q = "", per_page = 200 } = {}) {
    const resp = await axiosClient.get("/admin/users", {
      params: { role: "student", per_page, ...(q ? { q } : {}) },
    });
    resp.list = asArray(resp);
    return resp;
  },

  async teachers({ q = "", per_page = 200 } = {}) {
    const resp = await axiosClient.get("/admin/users", {
      params: { role: "teacher", per_page, ...(q ? { q } : {}) },
    });
    resp.list = asArray(resp);
    return resp;
  },

  async parents({ q = "", per_page = 200 } = {}) {
    const resp = await axiosClient.get("/admin/users", {
      params: { role: "parent", per_page, ...(q ? { q } : {}) },
    });
    resp.list = asArray(resp);
    return resp;
  },

  async boursiers({ q = "", per_page = 200 } = {}) {
    const resp = await axiosClient.get("/admin/users", {
      params: { role: "boursier", per_page, ...(q ? { q } : {}) },
    });
    resp.list = asArray(resp);
    return resp;
  },

  linkParents,
};

export default UserApi;
export { UserApi };
