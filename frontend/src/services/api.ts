import axios from "axios";

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000").replace(/\/$/, "");
export const UI_PREVIEW_ENABLED = import.meta.env.VITE_UI_PREVIEW === "true";

export const TOKEN_KEY = "cv_token";

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60_000,
});

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// 1) When a request expects a file (blob) but the server returns a JSON error, parse the error.
// 2) On 401 from an authenticated call, drop the stale token and tell the app.
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const data = error?.response?.data;
    if (data instanceof Blob && data.type.includes("application/json")) {
      try {
        error.response.data = JSON.parse(await data.text());
      } catch {
        /* leave as-is */
      }
    }
    if (error?.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event("cv:unauthorized"));
    }
    return Promise.reject(error);
  },
);

/** Read the file name from a Content-Disposition header, if present. */
export function fileNameFromHeaders(headers: Record<string, unknown>): string | null {
  const cd = headers["content-disposition"];
  if (typeof cd !== "string") return null;
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
  return match ? decodeURIComponent(match[1]) : null;
}
