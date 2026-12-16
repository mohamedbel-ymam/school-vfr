import { axiosClient } from "../../api/axios";

export const smartScanApi = {
  /**
   * Fetch degrees, groups, subjects, teachers, provider status and optional weekly sessions preview.
   */
  getContext: (params = {}) => {
    return axiosClient.get("/admin/smart-scan/context", { params });
  },

  /**
   * Send photo or PDF to backend DocumentScanService (NO database writes).
   */
  analyze: (formData, onProgress = null) => {
    return axiosClient.post("/admin/smart-scan/analyze", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      timeout: 90000,
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
  },

  /**
   * Commit validated attendance sheet in a DB transaction.
   */
  commitAbsences: (payload) => {
    return axiosClient.post("/admin/smart-scan/commit/absences", payload);
  },

  /**
   * Commit validated grades sheet in a DB transaction (replaces existing on same exam_key).
   */
  commitGrades: (payload) => {
    return axiosClient.post("/admin/smart-scan/commit/grades", payload);
  },

  /**
   * Commit validated teacher/admin evaluations in a DB transaction.
   */
  commitEvaluations: (payload) => {
    return axiosClient.post("/admin/smart-scan/commit/evaluations", payload);
  },
};
