import { axiosClient } from "../../api/axios";

export const DashboardApi = {
  adminSummary() {
    return axiosClient.get("/admin/dashboard/summary");
  },

  teacherSummary() {
    return axiosClient.get("/enseignant/dashboard/summary");
  },

  studentSummary() {
    return axiosClient.get("/eleve/dashboard/summary");
  },

  parentSummary(childId) {
    return axiosClient.get("/parent/dashboard/summary", {
      params: childId ? { child_id: childId } : undefined,
    });
  },
};

export default DashboardApi;
