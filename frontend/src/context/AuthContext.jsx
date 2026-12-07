import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import { axiosClient, login as loginApi } from "../api/axios";

function normalizeUser(u) {
  if (!u) return null;

  const roles = Array.isArray(u.roles)
    ? u.roles
    : u.role
    ? [u.role]
    : [];

  return {
    ...u,
    roles,
    role: roles[0] ?? null,
  };
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;

    axiosClient
      .get("/me")
      .then((res) => {
        if (!alive) return;
        setUser(normalizeUser(res.data.data));
      })
      .catch(() => {
        if (!alive) return;
        setUser(null);
      })
      .finally(() => {
        if (!alive) return;
        setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  // Listen for centralized 401 & 403 events from Axios interceptor
  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
    };

    const onForbidden = (ev) => {
      const msg =
        ev?.detail?.message || "Accès refusé. Permissions insuffisantes.";
      toast.error(msg, { id: "auth-forbidden-toast" });
    };

    window.addEventListener("auth:unauthorized", onUnauthorized);
    window.addEventListener("auth:forbidden", onForbidden);

    return () => {
      window.removeEventListener("auth:unauthorized", onUnauthorized);
      window.removeEventListener("auth:forbidden", onForbidden);
    };
  }, []);

  const login = useCallback(async ({ login: identifier, password }) => {
    await loginApi({ login: identifier, password });
    const res = await axiosClient.get("/me");
    const normalized = normalizeUser(res.data.data);
    setUser(normalized);
    return normalized;
  }, []);

  const logout = useCallback(async () => {
    try {
      await axiosClient.post("/deconnexion");
    } finally {
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const res = await axiosClient.get("/me");
    const normalized = normalizeUser(res.data.data);
    setUser(normalized);
    return normalized;
  }, []);

  const roles = useMemo(() => user?.roles ?? [], [user]);

  const value = useMemo(
    () => ({
      user,
      roles,
      loading,
      login,
      logout,
      refreshUser,
      hasRole: (role) => roles.includes(role),
      anyRole: (arr = []) => arr.some((r) => roles.includes(r)),
      setUser,
    }),
    [user, roles, loading, login, logout, refreshUser]
  );

  return (
    <AuthContext.Provider value={value}>
      {loading ? (
        <div className="min-h-screen bg-background p-6 max-w-6xl mx-auto space-y-6">
          <div className="h-14 rounded-2xl bg-muted/60 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-muted/60 animate-pulse" />
            ))}
          </div>
          <div className="h-72 rounded-2xl bg-muted/50 animate-pulse" />
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
};
