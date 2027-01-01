"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  UserCheck,
  ArrowRight,
  CheckCircle2,
  Layers,
  Wand2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ThemeToggle } from "@/components/ThemeProvider";

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const nextRoute = rawNext && rawNext.startsWith("/") ? rawNext : "/studio";
  const { user, login, register, loginAsGuest } = useAuth();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace(nextRoute);
    }
  }, [user, router, nextRoute]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res =
        mode === "login"
          ? await login(email, password)
          : await register(email, password, name);
      if (!res.ok) {
        setError(res.error || "Authentication failed");
        return;
      }
      router.push(nextRoute);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGuest() {
    setError("");
    setSubmitting(true);
    try {
      const res = await loginAsGuest();
      if (!res.ok) {
        setError(res.error || "Guest login failed");
        return;
      }
      router.push(nextRoute);
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoAccount() {
    setMode("login");
    setEmail("guest@craftbox.ai");
    setPassword("craftbox-demo-2026");
    setError("");
  }

  return (
    <div className="relative flex min-h-screen bg-craft-bg text-slate-100">
      {/* Ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-purple-600/20 blur-3xl" />
      </div>

      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>

      <div className="relative mx-auto flex w-full max-w-6xl flex-col justify-center gap-10 px-4 py-10 lg:grid lg:grid-cols-12 lg:items-center">
        {/* Left Studio Showcase Column */}
        <div className="space-y-6 lg:col-span-6">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/30">
              <Sparkles className="h-5 w-5 text-white" />
            </span>
            <span className="text-xl font-bold tracking-tight text-white">CraftBox-AI</span>
          </Link>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Your Virtual Handicraft Studio,{" "}
            <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-violet-300 bg-clip-text text-transparent">
              Powered by Material-Aware AI
            </span>
          </h1>

          <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
            Sign in to save 3D craft prototypes, track side-by-side version snapshots, export PDF craft plans, and sync
            your studio preferences.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                icon: Layers,
                title: "5 Realistic Materials",
                text: "Paper, Clay, Terracotta, Fabric & Mixed Media with procedural PBR shaders.",
              },
              {
                icon: Wand2,
                title: "AI Co-Designer",
                text: "Accept, Edit, or Reject structured craft suggestions and apply them in 3D.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-craft-border/80 bg-craft-panel/70 p-4 backdrop-blur"
                >
                  <Icon className="mb-2 h-5 w-5 text-indigo-400" />
                  <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">{item.text}</p>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              PNG, GLB & PDF Craft Plan export
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Zero setup guest demo included
            </span>
          </div>
        </div>

        {/* Right Login / Register Card */}
        <div className="lg:col-span-6">
          <div className="mx-auto w-full max-w-md rounded-3xl border border-indigo-500/30 bg-craft-panel/90 p-6 shadow-2xl shadow-indigo-950/50 backdrop-blur-xl sm:p-8">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white">
                  {mode === "login" ? "Welcome back" : "Create your studio"}
                </h2>
                <p className="text-xs text-slate-400">
                  {mode === "login"
                    ? "Sign in to access your saved 3D crafts"
                    : "Start designing handicrafts in seconds"}
                </p>
              </div>
              <button
                type="button"
                onClick={fillDemoAccount}
                className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/20"
              >
                Use Demo
              </button>
            </div>

            {/* Instant Guest CTA */}
            <button
              type="button"
              onClick={handleGuest}
              disabled={submitting}
              className="mb-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-indigo-400/40 bg-gradient-to-r from-indigo-500/20 to-purple-500/20 px-4 py-3 text-sm font-semibold text-indigo-100 transition hover:from-indigo-500/30 hover:to-purple-500/30 disabled:opacity-50"
            >
              <UserCheck className="h-4 w-4 text-indigo-300" />
              Continue as Guest (Instant Demo)
              <ArrowRight className="h-4 w-4 text-indigo-300" />
            </button>

            <div className="mb-5 flex items-center gap-3 text-xs text-slate-500">
              <div className="h-px flex-1 bg-craft-border" />
              <span>or with email</span>
              <div className="h-px flex-1 bg-craft-border" />
            </div>

            {/* Mode Switcher */}
            <div className="mb-4 grid grid-cols-2 rounded-xl bg-craft-bg p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={`rounded-lg py-2 transition ${
                  mode === "login" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
                className={`rounded-lg py-2 transition ${
                  mode === "register" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "register" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Your Name</label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Nitheesh Crafter"
                      className="w-full rounded-xl border border-craft-border bg-craft-bg py-2.5 pl-10 pr-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Email Address</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-craft-border bg-craft-bg py-2.5 pl-10 pr-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full rounded-xl border border-craft-border bg-craft-bg py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 transition hover:from-indigo-500 hover:to-purple-500 disabled:opacity-50"
              >
                {submitting
                  ? "Signing in..."
                  : mode === "login"
                    ? "Sign In to Studio"
                    : "Create Account & Open Studio"}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between border-t border-craft-border pt-4 text-[11px] text-slate-400">
              <Link href="/" className="hover:text-white">
                ← Back to Home
              </Link>
              <Link href="/studio" className="text-indigo-300 hover:text-indigo-200">
                Explore Studio without saving →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-craft-bg text-sm text-slate-400">
          Loading sign-in studio...
        </div>
      }
    >
      <LoginPageInner />
    </Suspense>
  );
}
