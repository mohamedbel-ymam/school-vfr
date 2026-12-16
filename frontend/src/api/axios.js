import axios from "axios";

/* -------------------------------------------------------------------------- */
/* Base URL                                                                   */
/* -------------------------------------------------------------------------- */

function resolveBaseURL() {
  const isLocal =
    typeof window !== "undefined" &&
    ["localhost", "127.0.0.1"].includes(window.location.hostname);

  const raw =
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_BACKEND_URL ||
    "";

  // Prevent accidentally hitting production from localhost unless explicitly pointing to localhost
  if (isLocal && (!raw || !/localhost|127\.0\.0\.1/i.test(raw))) {
    return "http://localhost:8000";
  }

  if (raw) {
    return raw.replace(/\/api\/?$/, "").replace(/\/+$/, "");
  }

  return typeof window !== "undefined"
    ? window.location.origin
    : "https://school-vfr.onrender.com";
}

export const API_BASE = resolveBaseURL();

/* -------------------------------------------------------------------------- */
/* Media URL resolver                                                         */
/* -------------------------------------------------------------------------- */

export function resolveMediaUrl(url) {
  if (!url) return "";
  let clean = String(url).trim();
  clean = clean.replace(
    /^https?:\/\/api\.school-vfr\.onrender\.com/i,
    "https://school-vfr.onrender.com"
  );
  if (/^https?:\/\//i.test(clean)) {
    return clean;
  }
  const normalized = clean.replace(/^\/+/, "");
  if (normalized.startsWith("storage/")) {
    return `${API_BASE}/${normalized}`;
  }
  return `${API_BASE}/storage/${normalized}`;
}

/* -------------------------------------------------------------------------- */
/* Axios client (Sanctum SPA + CSRF cookie auth)                              */
/* -------------------------------------------------------------------------- */

export const axiosClient = axios.create({
  baseURL: `${API_BASE}/api`,
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: "XSRF-TOKEN",
  xsrfHeaderName: "X-XSRF-TOKEN",
  headers: {
    "X-Requested-With": "XMLHttpRequest",
    Accept: "application/json",
  },
});

let csrfPromise = null;

/**
 * Fetch Sanctum CSRF cookie before stateful mutations (login, or after 419).
 */
export function ensureCsrfCookie() {
  if (!csrfPromise) {
    csrfPromise = axios
      .get(`${API_BASE}/sanctum/csrf-cookie`, {
        withCredentials: true,
        headers: { "X-Requested-With": "XMLHttpRequest" },
      })
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

/* -------------------------------------------------------------------------- */
/* Response interceptor: 419 CSRF retry, 401 session expiry, 403 forbidden    */
/* -------------------------------------------------------------------------- */

const SILENT_401_PATHS = ["/me", "/connexion", "/login"];

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const config = error?.config;

    // 419 CSRF Token Mismatch -> refresh CSRF cookie and retry original request once
    if (status === 419 && config && !config._csrfRetried) {
      config._csrfRetried = true;
      try {
        await ensureCsrfCookie();
        return axiosClient(config);
      } catch {
        // Fall through to reject
      }
    }

    // 401 Unauthorized -> notify AuthContext to clear stale user state & redirect
    if (status === 401) {
      const reqUrl = String(config?.url || "");
      const isSilent = SILENT_401_PATHS.some((p) => reqUrl.endsWith(p));
      if (!isSilent && typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      }
    }

    // 403 Forbidden -> emit centralized access-denied event (skip generic toast for dedicated feature-gate screens)
    if (status === 403 && typeof window !== "undefined") {
      const errCode = error?.response?.data?.error;
      if (errCode !== "elab_restricted") {
        const message =
          error?.response?.data?.message ||
          "Vous n'avez pas l'autorisation d'effectuer cette action.";
        window.dispatchEvent(
          new CustomEvent("auth:forbidden", { detail: { message } })
        );
      }
    }

    return Promise.reject(error);
  }
);

/* -------------------------------------------------------------------------- */
/* Auth helpers                                                               */
/* -------------------------------------------------------------------------- */

export async function login({ login, password }) {
  await ensureCsrfCookie();
  return axiosClient.post("/connexion", { login, password });
}

export function logout() {
  return axiosClient.post("/deconnexion");
}

export function me() {
  return axiosClient.get("/me");
}
