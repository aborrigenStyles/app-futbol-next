"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "./firebase";
import type { UserProfile } from "./types";

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({ user: null, profile: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, profile: null, loading: true });

  useEffect(() => {
    let unsubProfile: (() => void) | undefined;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubProfile?.();
      if (!user) {
        setState({ user: null, profile: null, loading: false });
        return;
      }
      setState((s) => ({ ...s, user, loading: true }));
      unsubProfile = onSnapshot(
        doc(db, "users", user.uid),
        (snap) =>
          setState({
            user,
            profile: snap.exists() ? ({ id: snap.id, ...snap.data() } as UserProfile) : null,
            loading: false,
          }),
        () => setState({ user, profile: null, loading: false }),
      );
    });
    return () => {
      unsubProfile?.();
      unsubAuth();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

/** Atajos de rol. */
export function useRole() {
  const { profile } = useAuth();
  const role = profile?.role;
  return {
    role,
    isPlayer: role === "player",
    isCoach: role === "coach",
    isDirector: role === "director",
    isAdmin: role === "admin",
    isStore: role === "store",
    canManageTeam: role === "coach" || role === "director" || role === "admin",
  };
}

/**
 * ¿Puede gestionar (como profe/admin) el equipo indicado?
 * El admin, cualquier equipo; el profe y el director, solo el suyo.
 */
export function canManageTeamId(profile: UserProfile | null | undefined, teamId?: string | null) {
  if (!profile || !teamId) return false;
  if (profile.role === "admin") return true;
  return (profile.role === "coach" || profile.role === "director") && profile.teamId === teamId;
}
