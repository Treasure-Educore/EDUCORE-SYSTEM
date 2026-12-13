import { apiHttp } from "../lib/auth";

const get = (url, params) => apiHttp.get(url, { params }).then((response) => response.data);
const post = (url, body) => apiHttp.post(url, body).then((response) => response.data);
const patch = (url, body) => apiHttp.patch(url, body).then((response) => response.data);
const remove = (url) => apiHttp.delete(url).then(() => null);

/** DRF returns either a plain array or { count, results } depending on the endpoint. */
export function unwrapList(data) {
  if (Array.isArray(data)) return data;
  return data?.results ?? [];
}

/** Turn an axios/DRF error into one readable sentence. */
export function apiErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (!error?.response) return "Cannot reach the server. Check that the backend is running.";
  const data = error.response.data;
  if (!data || typeof data === "string") return fallback;
  if (typeof data.detail === "string") return data.detail;

  const parts = [];
  for (const [field, value] of Object.entries(data)) {
    const text = Array.isArray(value) ? value.join(" ") : typeof value === "object" ? JSON.stringify(value) : String(value);
    const label = field === "non_field_errors" ? "" : `${field.replace(/_/g, " ")}: `;
    parts.push(`${label}${text}`);
  }
  return parts.join(" | ") || fallback;
}

export const api = {
  dashboard: () => get("/dashboard/"),
  announcements: {
    list: () => get("/announcements/").then(unwrapList),
    create: (payload) => post("/announcements/", payload),
  },

  students: {
    list: (params) => get("/students/", { page_size: 500, ...params }).then(unwrapList),
    get: (id) => get(`/students/${id}/`),
    create: (payload) => post("/students/", payload),
    update: (id, payload) => patch(`/students/${id}/`, payload),
    remove: (id) => remove(`/students/${id}/`),
  },
  streams: () => get("/streams/").then(unwrapList),
  dormitories: () => get("/dormitories/").then(unwrapList),
  clubs: () => get("/clubs/").then(unwrapList),
  classLevels: () => get("/class-levels/").then(unwrapList),
  terms: () => get("/terms/").then(unwrapList),

  staff: {
    list: (params) => get("/staff/", params).then(unwrapList),
    get: (id) => get(`/staff/${id}/`),
    create: (payload) => post("/staff/", payload),
    update: (id, payload) => patch(`/staff/${id}/`, payload),
    remove: (id) => remove(`/staff/${id}/`),
  },
  departments: () => get("/departments/").then(unwrapList),
  subjects: () => get("/subjects/").then(unwrapList),

  attendance: {
    register: ({ streamId, date }) => get("/attendance/", { streamId, date }),
    submit: (payload) => post("/attendance/submit/", payload),
    summary: ({ streamId, dateFrom, dateTo }) => get("/attendance/summary/", { streamId, dateFrom, dateTo }),
  },
};

export default api;