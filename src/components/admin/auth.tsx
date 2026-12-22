"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  type AdminUser,
  type LoginChallenge,
  login as apiLogin,
  logout as apiLogout,
  onSessionChange,
  refreshSession,
  verifyLogin,
} from "@/lib/admin/api";

type AuthState =
  | { status: "loading"; user: null }
  | { status: "signedOut"; user: null }
  | { status: "signedIn"; user: AdminUser };

type AuthContextValue = AuthState & {
  /** Signs in, or returns the two-step challenge to answer with `verify`. */
  login: (identifier: string, password: string, keepSignedIn: boolean) => Promise<LoginChallenge | null>;
  /** Answers the challenge; returns backup codes when two-step was just set up. */
  verify: (input: { challengeToken: string; code?: string; backupCode?: string; trustDevice?: boolean }) => Promise<string[] | null>;
  /** Opens the admin after the backup codes have been seen. */
  finish: () => void;
  logout: () => Promise<void>;
  /** After they choose their own password: the one-time password is spent and the admin opens. */
  passwordChanged: () => void;
  /** The password typed at sign-in, kept in memory only until the first-time password change uses it. */
  takeSignInPassword: () => string | null;
};

let pendingUser: AdminUser | null = null;
let signInPassword: string | null = null;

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

  const login = useCallback(async (identifier: string, password: string, keepSignedIn: boolean) => {
    const result = await apiLogin(identifier, password, keepSignedIn);
    signInPassword = password;
    if ("challenge" in result) return result.challenge;
    setState({ status: "signedIn", user: result.user });
    return null;
  }, []);

  const verify = useCallback(async (input: { challengeToken: string; code?: string; backupCode?: string; trustDevice?: boolean }) => {
    const { user, backupCodes } = await verifyLogin(input);
    // Backup codes are shown once, before the admin opens; the caller finishes with `finish`.
    if (backupCodes?.length) {
      pendingUser = user;
      return backupCodes;
    }
    setState({ status: "signedIn", user });
    return null;
  }, []);

  const finish = useCallback(() => {
    if (pendingUser) setState({ status: "signedIn", user: pendingUser });
    pendingUser = null;
  }, []);

  const logout = useCallback(async () => {
    signInPassword = null;
    await apiLogout();
    setState({ status: "signedOut", user: null });
  }, []);

  const passwordChanged = useCallback(() => {
    signInPassword = null;
    setState((s) => (s.status === "signedIn" ? { status: "signedIn", user: { ...s.user, mustChangePassword: false } } : s));
  }, []);

  const takeSignInPassword = useCallback(() => signInPassword, []);

  const value = useMemo(
    () => ({ ...state, login, verify, finish, logout, passwordChanged, takeSignInPassword }),
    [state, login, verify, finish, logout, passwordChanged, takeSignInPassword],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  return ctx;
}
