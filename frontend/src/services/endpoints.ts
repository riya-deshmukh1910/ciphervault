import { api, fileNameFromHeaders } from "./api";
import type {
  AuthResponse,
  BlobResult,
  DashboardStats,
  ActivityItem,
  ExpiryOption,
  HistoryFilters,
  ScanReport,
  SharedLink,
  User,
} from "@/types";

// ---- Auth -------------------------------------------------------------
export const authApi = {
  register: (payload: { username: string; email: string; password: string }) =>
    api.post<AuthResponse>("/api/auth/register", payload).then((r) => r.data),
  login: (payload: { email: string; password: string }) =>
    api.post<AuthResponse>("/api/auth/login", payload).then((r) => r.data),
  me: () => api.get<User>("/api/auth/me").then((r) => r.data),
};

// ---- Dashboard & history ---------------------------------------------
export const dashboardApi = {
  stats: () => api.get<DashboardStats>("/api/dashboard/stats").then((r) => r.data),
};

export const historyApi = {
  list: (filters: HistoryFilters) =>
    api
      .get<ActivityItem[]>("/api/history", {
        params: {
          q: filters.q || undefined,
          category: filters.category || undefined,
          status: filters.status || undefined,
        },
      })
      .then((r) => r.data),
};

// ---- Text encryption --------------------------------------------------
export const textApi = {
  encrypt: (plaintext: string, password: string) =>
    api
      .post<{ ciphertext: string }>("/api/encryption/text/encrypt", { plaintext, password })
      .then((r) => r.data),
  decrypt: (ciphertext: string, password: string) =>
    api
      .post<{ plaintext: string }>("/api/encryption/text/decrypt", { ciphertext, password })
      .then((r) => r.data),
};

// ---- Steganography ----------------------------------------------------
export const stegoApi = {
  hide: async (
    image: File,
    message: string,
    password: string,
    onProgress?: (pct: number) => void,
  ): Promise<BlobResult> => {
    const form = new FormData();
    form.append("image", image);
    form.append("message", message);
    form.append("password", password);
    const res = await api.post<Blob>("/api/steganography/hide", form, {
      responseType: "blob",
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    });
    return { blob: res.data, fileName: fileNameFromHeaders(res.headers as Record<string, unknown>) };
  },
  extract: (image: File, password: string) => {
    const form = new FormData();
    form.append("image", image);
    form.append("password", password);
    return api.post<{ message: string }>("/api/steganography/extract", form).then((r) => r.data);
  },
};

// ---- Image encryption -------------------------------------------------
export const imageCryptoApi = {
  encrypt: async (file: File, password: string): Promise<BlobResult> => {
    const form = new FormData();
    form.append("file", file);
    form.append("password", password);
    const res = await api.post<Blob>("/api/encryption/image/encrypt", form, { responseType: "blob" });
    return { blob: res.data, fileName: fileNameFromHeaders(res.headers as Record<string, unknown>) };
  },
  decrypt: async (file: File, password: string): Promise<BlobResult> => {
    const form = new FormData();
    form.append("file", file);
    form.append("password", password);
    const res = await api.post<Blob>("/api/encryption/image/decrypt", form, { responseType: "blob" });
    return { blob: res.data, fileName: fileNameFromHeaders(res.headers as Record<string, unknown>) };
  },
};

// ---- Secure sharing ---------------------------------------------------
export interface CreateShareInput {
  file: File;
  expiry: ExpiryOption;
  oneTime: boolean;
  maxAccess?: number;
  password?: string;
}

export const sharingApi = {
  create: (input: CreateShareInput) => {
    const form = new FormData();
    form.append("file", input.file);
    form.append("expiry", input.expiry);
    form.append("one_time", String(input.oneTime));
    if (!input.oneTime && input.maxAccess) form.append("max_access", String(input.maxAccess));
    if (input.password) form.append("password", input.password);
    return api.post<SharedLink>("/api/sharing/create", form).then((r) => r.data);
  },
  access: async (token: string, password?: string): Promise<BlobResult> => {
    const res = await api.post<Blob>(
      "/api/sharing/access",
      { token, password: password || undefined },
      { responseType: "blob" },
    );
    return { blob: res.data, fileName: fileNameFromHeaders(res.headers as Record<string, unknown>) };
  },
  revoke: (id: string) => api.delete(`/api/sharing/${id}`).then((r) => r.data),
};

// ---- Security analyzer ------------------------------------------------
export const analyzerApi = {
  scan: (image: File, trustedHash?: string) => {
    const form = new FormData();
    form.append("image", image);
    if (trustedHash) form.append("trusted_hash", trustedHash);
    return api.post<ScanReport>("/api/analyzer/scan", form).then((r) => r.data);
  },
};

// ---- Health -----------------------------------------------------------
export const healthApi = {
  check: () => api.get<{ status: string }>("/health", { timeout: 8000 }).then((r) => r.data),
};
