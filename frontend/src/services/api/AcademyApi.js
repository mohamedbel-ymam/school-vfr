import { axiosClient } from "../../api/axios";

export const academyApi = {
  // -------- Teacher / Admin (Phase 1) --------
  getContext: () => axiosClient.get("/academy/teacher/context"),
  getLeaderboard: (params = {}) =>
    axiosClient.get("/academy/teacher/leaderboard", { params }),

  listTracks: () => axiosClient.get("/academy/teacher/tracks"),
  createTrack: (payload) => axiosClient.post("/academy/teacher/tracks", payload),
  updateTrack: (trackId, payload) => axiosClient.put(`/academy/teacher/tracks/${trackId}`, payload),
  deleteTrack: (trackId) => axiosClient.delete(`/academy/teacher/tracks/${trackId}`),

  getMatrix: (trackId, params = {}) =>
    axiosClient.get(`/academy/teacher/tracks/${trackId}/matrix`, { params }),

  createSession: (trackId, payload) =>
    axiosClient.post(`/academy/teacher/tracks/${trackId}/sessions`, payload),
  updateSession: (sessionId, payload) =>
    axiosClient.put(`/academy/teacher/sessions/${sessionId}`, payload),
  deleteSession: (sessionId) =>
    axiosClient.delete(`/academy/teacher/sessions/${sessionId}`),

  createTask: (sessionId, payload) =>
    axiosClient.post(`/academy/teacher/sessions/${sessionId}/tasks`, payload),
  updateTask: (taskId, payload) =>
    axiosClient.put(`/academy/teacher/tasks/${taskId}`, payload),
  deleteTask: (taskId) =>
    axiosClient.delete(`/academy/teacher/tasks/${taskId}`),

  setSessionAccess: (sessionId, payload) =>
    axiosClient.put(`/academy/teacher/sessions/${sessionId}/access`, payload),
  setStudentSessionAccess: (studentId, payload) =>
    axiosClient.put(`/academy/teacher/students/${studentId}/session-access`, payload),
  toggleStudentRestriction: (studentId, restricted) =>
    axiosClient.patch(`/academy/teacher/students/${studentId}/restriction`, { restricted }),
  applyFraudPenalty: (studentId, payload) =>
    axiosClient.post(`/academy/teacher/students/${studentId}/fraud-penalty`, payload),
  getStudentPenalties: (studentId) =>
    axiosClient.get(`/academy/teacher/students/${studentId}/penalties`),
  listAllPenalties: (params = {}) =>
    axiosClient.get("/academy/teacher/penalties", { params }),
  revokeFraudPenalty: (penaltyId) =>
    axiosClient.delete(`/academy/teacher/penalties/${penaltyId}`),
  resetStudentNegativeXp: (studentId) =>
    axiosClient.post(`/academy/teacher/students/${studentId}/reset-negative-xp`),

  // -------- Teacher Live Mode (Phase 2) --------
  getLiveSession: (sessionId, params = {}) =>
    axiosClient.get(`/academy/teacher/sessions/${sessionId}/live`, { params }),
  reviewSubmission: (submissionId, payload) =>
    axiosClient.post(`/academy/teacher/submissions/${submissionId}/review`, payload),
  liftSubmissionFraud: (submissionId) =>
    axiosClient.post(`/academy/teacher/submissions/${submissionId}/lift-fraud`),

  // -------- Teacher Help Center & Progressive Hints (XP) --------
  getSessionHelpResources: (sessionId) =>
    axiosClient.get(`/academy/teacher/sessions/${sessionId}/help-resources`),
  createHelpResource: (payload) =>
    axiosClient.post("/academy/teacher/help-resources", payload),
  updateHelpResource: (resourceId, payload) =>
    axiosClient.put(`/academy/teacher/help-resources/${resourceId}`, payload),
  deleteHelpResource: (resourceId) =>
    axiosClient.delete(`/academy/teacher/help-resources/${resourceId}`),
  toggleHelpAccess: (payload) =>
    axiosClient.post("/academy/help-access/toggle", payload),

  // -------- Student Practice Space (Phase 2 — Approved Informatique students only) --------
  studentAccess: () => axiosClient.get("/academy/student/access"),
  studentTracks: () => axiosClient.get("/academy/student/tracks"),
  studentSession: (sessionId) => axiosClient.get(`/academy/student/sessions/${sessionId}`),
  studentSubmitRiddle: (sessionId, answer) =>
    axiosClient.post(`/academy/student/sessions/${sessionId}/riddle`, { answer }),
  studentSubmitTask: (taskId, submission_text) =>
    axiosClient.post(`/academy/student/tasks/${taskId}/submit`, { submission_text }),
  unlockHelpResource: (resourceId) =>
    axiosClient.post(`/academy/help/${resourceId}/unlock`),
};
