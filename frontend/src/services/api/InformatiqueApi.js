import { axiosClient } from "../../api/axios";

export const InformatiqueApi = {
  checkAccess: () => axiosClient.get("/informatique/access"),

  // Admin & Informatique Teacher access manager (`has_informatique_access`)
  getAccessManager: (params = {}) =>
    axiosClient.get("/informatique/access/manage", { params }),
  toggleUserAccess: (userId, hasAccess) =>
    axiosClient.patch(`/informatique/access/users/${userId}`, {
      has_informatique_access: Boolean(hasAccess),
    }),
  toggleGroupAccess: (groupId, hasAccess) =>
    axiosClient.patch(`/informatique/access/groups/${groupId}`, {
      has_informatique_access: Boolean(hasAccess),
    }),

  // Dynamic programming languages & Piston remote execution proxy
  listLanguages: (params = {}) =>
    axiosClient.get("/informatique/languages", { params }),
  createLanguage: (payload) =>
    axiosClient.post("/informatique/languages", payload),
  updateLanguage: (languageId, payload) =>
    axiosClient.put(`/informatique/languages/${languageId}`, payload),
  toggleLanguage: (languageId, isActive) =>
    axiosClient.patch(`/informatique/languages/${languageId}/toggle`, {
      is_active: Boolean(isActive),
    }),
  deleteLanguage: (languageId) =>
    axiosClient.delete(`/informatique/languages/${languageId}`),
  executeCode: (payload) =>
    axiosClient.post("/informatique/execute", payload),

  listLessons: (params = {}) => axiosClient.get("/informatique/lessons", { params }),
  getLesson: (lessonId) => axiosClient.get(`/informatique/lessons/${lessonId}`),

  // Student
  submitExercise: (exerciseId, payload) =>
    axiosClient.post(`/informatique/exercises/${exerciseId}/submit`, payload),

  // Teacher (Admin gets read-only GET access)
  listClasses: () => axiosClient.get("/informatique/classes"),
  createLesson: (payload) => axiosClient.post("/informatique/lessons", payload),
  updateLesson: (lessonId, payload) => axiosClient.put(`/informatique/lessons/${lessonId}`, payload),
  deleteLesson: (lessonId) => axiosClient.delete(`/informatique/lessons/${lessonId}`),

  createExercise: (lessonId, payload) =>
    axiosClient.post(`/informatique/lessons/${lessonId}/exercises`, payload),
  updateExercise: (exerciseId, payload) =>
    axiosClient.put(`/informatique/exercises/${exerciseId}`, payload),
  deleteExercise: (exerciseId) =>
    axiosClient.delete(`/informatique/exercises/${exerciseId}`),

  listSubmissions: (exerciseId) =>
    axiosClient.get(`/informatique/exercises/${exerciseId}/submissions`),
  gradeSubmission: (submissionId, payload) =>
    axiosClient.post(`/informatique/submissions/${submissionId}/grade`, payload),
};

export default InformatiqueApi;
