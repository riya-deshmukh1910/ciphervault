import axios from "axios";
import { API_BASE_URL } from "@/services/api";

/** Turn any thrown value into a message that is safe and useful to show to a person. */
export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) {
      return `Cannot reach the CipherVault API at ${API_BASE_URL}. Make sure the backend is running (see the README).`;
    }
    const data = err.response.data as unknown;
    if (data && typeof data === "object" && "detail" in data) {
      const detail = (data as { detail: unknown }).detail;
      if (typeof detail === "string") return detail;
      if (Array.isArray(detail)) {
        return detail
          .map((d) => (d && typeof d === "object" && "msg" in d ? String((d as { msg: unknown }).msg) : String(d)))
          .join("; ");
      }
    }
    if (err.response.status === 401) return "Your session has expired. Please sign in again.";
    if (err.response.status === 413) return "That file is too large.";
    if (err.response.status === 429) return "Too many requests. Please wait a moment and try again.";
    return `Request failed (${err.response.status}).`;
  }
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}
