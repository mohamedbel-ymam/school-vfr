import { axiosClient } from "../../../api/axios";

const TimeTableApi = {
  // ADMIN (list for a week + CRUD + batch duplicate)
  week:          (params = {}) => axiosClient.get("/admin/timetables", { params }),
  create:        (payload)     => axiosClient.post("/admin/timetables", payload),
  update:        (id, payload) => axiosClient.put(`/admin/timetables/${id}`, payload),
  remove:        (id)          => axiosClient.delete(`/admin/timetables/${id}`),
  duplicateWeek: (payload)     => axiosClient.post("/admin/timetables/duplicate-week", payload),

  // TEACHER
  teacher: (params = {}) => axiosClient.get("/enseignant/emploi-du-temps", { params }),

  // STUDENT
  student: (params = {}) => axiosClient.get("/eleve/emploi-du-temps", { params }),

  // PARENT
  parent: (params = {}) => axiosClient.get("/parent/emploi-du-temps", { params }),

  // Monthly plans
  studentMonthly: (params = {}) => axiosClient.get("/eleve/monthly-plans", { params }),
  teacherMonthly: (params = {}) => axiosClient.get("/enseignant/monthly-plans", { params }),
};

export default TimeTableApi;
