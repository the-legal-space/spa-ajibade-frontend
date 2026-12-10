"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  type AdminUser,
  login as apiLogin,
  logout as apiLogout,
  onSessionChange,
  refreshSession,
} from "@/lib/admin/api";

type AuthState =
  | { status: "loading"; user: null }
  | { status: "signedOut"; user: null }
  | { status: "signedIn"; user: AdminUser };

type AuthContextValue = AuthState & {
  login: (username: string, password: string, totp?: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });

  // On load, try the refresh cookie: if the browser still has a session, carry on without a login screen.
  useEffect(() => {
    let alive = true;
    refreshSession().then((result) => {
      if (!alive) return;
      setState(result ? { status: "signedIn", user: result.user } : { status: "signedOut", user: null });
    });
    const off = onSessionChange((user) => {
      if (!user) setState({ status: "signedOut", user: null });
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  const login = useCallback(async (username: string, password: string, totp?: string) => {
    const user = await apiLogin(username, password, totp);
    setState({ status: "signedIn", user });
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    setState({ status: "signedOut", user: null });
  }, []);

  const value = useMemo(() => ({ ...state, login, logout }), [state, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  return ctx;
}
