"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiJson } from "@/lib/api-client";
import { UserDTO, UserPreferences } from "@/types/craft";

interface AuthContextValue {
  user: UserDTO | null;
  loading: boolean;
  refreshUser: () => Promise<UserDTO | null>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (email: string, password: string, name?: string) => Promise<{ ok: boolean; error?: string }>;
  loginAsGuest: () => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  deleteProfile: () => Promise<{ ok: boolean; error?: string }>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiJson<{ user: UserDTO | null }>("/api/auth/me", { cache: "no-store" });
      if (!res.ok || !res.data) {
        setUser(null);
        return null;
      }
      setUser(res.data.user);
      return res.data.user;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();

    // Keep Render backend awake during long active studio sessions (every 14 minutes)
    const keepAliveTimer = window.setInterval(() => {
      void fetch("/api/ping", { cache: "no-store" }).catch(() => {});
    }, 14 * 60 * 1000);

    return () => window.clearInterval(keepAliveTimer);
  }, [refreshUser]);

  const authenticate = useCallback(async (url: string, payload: unknown, fallbackErr: string) => {
    const res = await apiJson<{ user: UserDTO }>(url, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (!res.ok || !res.data?.user) {
      return { ok: false, error: res.error || fallbackErr };
    }
    setUser(res.data.user);
    return { ok: true };
  }, []);

  const login = useCallback(
    (email: string, password: string) =>
      authenticate("/api/auth/login", { email, password, guest: false }, "Sign in failed"),
    [authenticate]
  );

  const register = useCallback(
    (email: string, password: string, name?: string) =>
      authenticate("/api/auth/register", { email, password, name }, "Registration failed"),
    [authenticate]
  );

  const loginAsGuest = useCallback(
    () => authenticate("/api/auth/login", { guest: true }, "Guest sign in failed"),
    [authenticate]
  );

  const logout = useCallback(async () => {
    await apiJson("/api/auth/logout", { method: "POST" });
    setUser(null);
  }, []);

  const deleteProfile = useCallback(async () => {
    const res = await apiJson<{ ok: boolean }>("/api/auth/profile", { method: "DELETE" });
    if (!res.ok) {
      return { ok: false, error: res.error || "Failed to delete profile" };
    }
    setUser(null);
    return { ok: true };
  }, []);

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      let previousPrefs: UserPreferences | null = null;
      setUser((prev) => {
        if (!prev) return prev;
        previousPrefs = prev.preferences;
        return { ...prev, preferences: { ...prev.preferences, ...patch } };
      });

      const res = await apiJson<{ preferences: UserPreferences }>("/api/auth/preferences", {
        method: "PUT",
        body: JSON.stringify(patch),
      });

      if (res.ok && res.data?.preferences) {
        setUser((prev) => (prev ? { ...prev, preferences: res.data!.preferences } : prev));
      } else if (previousPrefs) {
        setUser((prev) => (prev ? { ...prev, preferences: previousPrefs! } : prev));
      }
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        refreshUser,
        login,
        register,
        loginAsGuest,
        logout,
        deleteProfile,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
