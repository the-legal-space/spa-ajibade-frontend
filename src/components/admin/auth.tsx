"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  type AdminUser,
  type LoginChallenge,
  forgetSession,
  lastRefreshProblem,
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
  /** Answers the challenge with a code from the authenticator app, or a backup code. */
  verify: (input: { challengeToken: string; code?: string; backupCode?: string }) => Promise<void>;
  logout: () => Promise<void>;
  /** After a new password is saved: the server has ended every session, so this goes back to sign-in. */
  passwordChanged: () => void;
  /** Shown on the sign-in screen, for example after a new password is saved. */
  notice: string | null;
  /** The password typed at sign-in, kept in memory only until the first-time password change uses it. */
  takeSignInPassword: () => string | null;
};

let signInPassword: string | null = null;

const AuthContext = createContext<AuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });
  const [notice, setNotice] = useState<string | null>(null);

  // On load, try the refresh cookie: if the browser still has a session, carry on without a login screen.
  useEffect(() => {
    let alive = true;
    refreshSession().then((result) => {
      if (!alive) return;
      if (!result && lastRefreshProblem() === "unreachable")
        setNotice("The server isn't answering right now. Wait a minute, then sign in again.");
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
    setNotice(null);
    if ("challenge" in result) return result.challenge;
    setState({ status: "signedIn", user: result.user });
    return null;
  }, []);

  const verify = useCallback(async (input: { challengeToken: string; code?: string; backupCode?: string }) => {
    setState({ status: "signedIn", user: await verifyLogin(input) });
  }, []);

  const logout = useCallback(async () => {
    signInPassword = null;
    await apiLogout();
    setState({ status: "signedOut", user: null });
  }, []);

  const passwordChanged = useCallback(() => {
    signInPassword = null;
    forgetSession();
    setNotice("Your new password is saved. Sign in with it to carry on.");
    setState({ status: "signedOut", user: null });
  }, []);

  const takeSignInPassword = useCallback(() => signInPassword, []);

  const value = useMemo(
    () => ({ ...state, notice, login, verify, logout, passwordChanged, takeSignInPassword }),
    [state, notice, login, verify, logout, passwordChanged, takeSignInPassword],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  return ctx;
}
