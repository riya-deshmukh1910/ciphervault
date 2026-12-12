import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi } from "@/services/endpoints";
import { TOKEN_KEY, UI_PREVIEW_ENABLED } from "@/services/api";
import type { User } from "@/types";

const PREVIEW_KEY = "cv_ui_preview";

const PREVIEW_USER: User = {
  id: "preview",
  email: "preview@ciphervault.local",
  username: "Preview User",
};

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  /** True when the app was opened in Phase 1 "UI preview" mode (no real session). */
  isPreview: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  enterPreview: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isPreview, setIsPreview] = useState(false);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(PREVIEW_KEY);
    setUser(null);
    setIsPreview(false);
  }, []);

  // Restore the session on first load.
  useEffect(() => {
    let cancelled = false;
    async function restore() {
      if (UI_PREVIEW_ENABLED && sessionStorage.getItem(PREVIEW_KEY) === "1") {
        setUser(PREVIEW_USER);
        setIsPreview(true);
        setLoading(false);
        return;
      }
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const me = await authApi.me();
        if (!cancelled) setUser(me);
      } catch {
        localStorage.removeItem(TOKEN_KEY);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  // If any API call reports an expired token, sign the person out.
  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setIsPreview(false);
    };
    window.addEventListener("cv:unauthorized", onUnauthorized);
    return () => window.removeEventListener("cv:unauthorized", onUnauthorized);
  }, []);

  const finishAuth = async (token: string, knownUser?: User) => {
    localStorage.setItem(TOKEN_KEY, token);
    sessionStorage.removeItem(PREVIEW_KEY);
    setIsPreview(false);
    setUser(knownUser ?? (await authApi.me()));
  };

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    await finishAuth(res.access_token, res.user);
  }, []);

  const register = useCallback(async (username: string, email: string, password: string) => {
    await authApi.register({ username, email, password });
    // Sign in straight after registering.
    const res = await authApi.login({ email, password });
    await finishAuth(res.access_token, res.user);
  }, []);

  const enterPreview = useCallback(() => {
    if (!UI_PREVIEW_ENABLED) return;
    sessionStorage.setItem(PREVIEW_KEY, "1");
    setUser(PREVIEW_USER);
    setIsPreview(true);
  }, []);

  const value = useMemo(
    () => ({ user, loading, isPreview, login, register, logout, enterPreview }),
    [user, loading, isPreview, login, register, logout, enterPreview],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
