import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as api from "@/lib/api";
import { ApiError } from "@/lib/api";
import type { AuthUser, Profile } from "@/lib/types";

interface AuthState {
  checkingSession: boolean;
  user: AuthUser | null;
  profile: Profile | null;
  checkingProfile: boolean;
  login: (name: string, password: string) => Promise<void>;
  signup: (name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setProfile: (p: Profile) => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [checkingSession, setCheckingSession] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [checkingProfile, setCheckingProfile] = useState(false);

  const loadProfile = useCallback(async () => {
    setCheckingProfile(true);
    try {
      const p = await api.getProfile();
      setProfileState(p);
    } catch {
      setProfileState(null);
    } finally {
      setCheckingProfile(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const token = await api.getToken();
      if (!token) { setCheckingSession(false); return; }
      try {
        const { user: sessionUser } = await api.me();
        setUser(sessionUser);
        await loadProfile();
      } catch (e) {
        // Only a real "this token is invalid/expired" response should sign the person out.
        // A network hiccup or the backend being briefly unreachable is not that — wiping the
        // token in those cases means one bad connection logs everyone out permanently.
        if (e instanceof ApiError && e.status === 401) {
          await api.clearToken();
        }
      } finally {
        setCheckingSession(false);
      }
    })();
  }, [loadProfile]);

  const login = useCallback(async (name: string, password: string) => {
    const { token, user: loggedInUser } = await api.login(name, password);
    await api.setToken(token);
    setUser(loggedInUser);
    await loadProfile();
  }, [loadProfile]);

  const signupFn = useCallback(async (name: string, password: string) => {
    const { token, user: newUser } = await api.signup(name, password);
    await api.setToken(token);
    setUser(newUser);
    await loadProfile();
  }, [loadProfile]);

  const logout = useCallback(async () => {
    await api.clearToken();
    setUser(null);
    setProfileState(null);
  }, []);

  const value = useMemo<AuthState>(() => ({
    checkingSession, user, profile, checkingProfile,
    login, signup: signupFn, logout,
    setProfile: setProfileState,
    refreshProfile: loadProfile,
  }), [checkingSession, user, profile, checkingProfile, login, signupFn, logout, loadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
