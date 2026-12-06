"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  biometricLogin as apiBiometricLogin,
  getMe,
  getStoredToken,
  login as apiLogin,
  logout as apiLogout,
  pinLogin as apiPinLogin,
  setStoredToken,
} from "@/lib/api";
import type { User, UserRole } from "@/lib/types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  loginWithPin: (pinCode: string, outletId?: number) => Promise<User>;
  loginWithBiometric: (credentialId: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (roles: UserRole[]) => boolean;
  hasPermission: (capability: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      queueMicrotask(() => setLoading(false));
      return;
    }

    getMe(token)
      .then((res) => setUser(res.user))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiLogin(email, password);
    setUser(res.user);
    return res.user;
  }, []);

  const loginWithPin = useCallback(async (pinCode: string, outletId?: number) => {
    const res = await apiPinLogin(pinCode, outletId);
    setUser(res.user);
    return res.user;
  }, []);

  const loginWithBiometric = useCallback(async (credentialId: string) => {
    const res = await apiBiometricLogin(credentialId);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) return;
    const res = await getMe(token);
    setUser(res.user);
  }, []);

  const hasRole = useCallback(
    (roles: UserRole[]) => {
      if (!user) return false;
      if (user.role === "super_admin") return true;
      return roles.includes(user.role);
    },
    [user]
  );

  const hasPermission = useCallback(
    (capability: string) => {
      if (!user) return false;
      if (user.role === "super_admin") return true;
      return Boolean(user.capabilities?.includes(capability));
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        loginWithPin,
        loginWithBiometric,
        logout,
        refreshUser,
        hasRole,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
