"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  LayoutDashboard,
  Loader2,
  LogOut,
  Sparkles,
  Trash2,
  UserCheck,
  AlertTriangle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

interface UserProfileMenuProps {
  compact?: boolean;
}

export function UserProfileMenu({ compact = false }: UserProfileMenuProps) {
  const router = useRouter();
  const { user, logout, deleteProfile } = useAuth();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
        setConfirmDelete(false);
        setError("");
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  if (!user) return null;

  async function handleDelete() {
    setDeleting(true);
    setError("");
    const res = await deleteProfile();
    setDeleting(false);
    if (!res.ok) {
      setError(res.error || "Could not delete profile");
      return;
    }
    setOpen(false);
    setConfirmDelete(false);
    router.push("/");
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          setConfirmDelete(false);
          setError("");
        }}
        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:border-emerald-400/60"
        title="Account & Profile Options"
      >
        <UserCheck className="h-3.5 w-3.5 shrink-0" />
        <span className={compact ? "max-w-[90px] truncate" : "max-w-[140px] truncate"}>
          {user.isGuest && compact ? "Guest" : user.name}
        </span>
        <ChevronDown className="h-3 w-3 shrink-0 opacity-75" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-craft-border bg-craft-panel p-3 shadow-2xl">
          <div className="mb-2.5 border-b border-craft-border pb-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  user.isGuest
                    ? "bg-amber-500/15 text-amber-300"
                    : "bg-emerald-500/15 text-emerald-300"
                }`}
              >
                {user.isGuest ? "Guest" : "Account"}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">{user.email}</p>
          </div>

          <div className="space-y-1 text-xs">
            <Link
              href="/dashboard"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-slate-200 transition hover:bg-craft-elevated"
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-indigo-400" />
              Dashboard & Saved Renders
            </Link>
            <Link
              href="/studio"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-slate-200 transition hover:bg-craft-elevated"
            >
              <Sparkles className="h-3.5 w-3.5 text-purple-400" />
              3D Craft Studio
            </Link>

            <button
              type="button"
              onClick={async () => {
                await logout();
                setOpen(false);
                router.push("/");
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-slate-200 transition hover:bg-craft-elevated"
            >
              <LogOut className="h-3.5 w-3.5 text-slate-400" />
              Sign Out
            </button>
          </div>

          <div className="mt-2 border-t border-craft-border pt-2">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-rose-400 transition hover:bg-rose-500/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Profile & All Data
              </button>
            ) : (
              <div className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5">
                <p className="flex items-start gap-1.5 text-[11px] leading-snug text-rose-300">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Permanently delete your account, projects, renders, and history from MongoDB?
                </p>
                {error && <p className="text-[10px] text-rose-300">{error}</p>}
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDelete()}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-rose-600 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                  >
                    {deleting ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Trash2 className="h-3 w-3" />
                    )}
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-craft-border bg-craft-card px-2.5 py-1.5 text-[11px] text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
