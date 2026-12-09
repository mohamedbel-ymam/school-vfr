import { axiosClient } from "../../api/axios";

export const InformatiqueApi = {
  checkAccess: () => axiosClient.get("/informatique/access"),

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
