"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  ArrowRight,
  Layers,
  Cpu,
  Box,
  Download,
  UserCheck,
  LayoutDashboard,
  CheckCircle2,
  LogIn,
  Loader2,
  UserPlus,
} from "lucide-react";
import { READY_TEMPLATES, SEED_MATERIALS } from "@/lib/seed-data";
import { useAuth } from "@/components/AuthProvider";
import { AuthModal } from "@/components/AuthModal";
import { ThemeToggle } from "@/components/ThemeProvider";
import { UserProfileMenu } from "@/components/UserProfileMenu";

const HeroShowcase3D = dynamic(
  () => import("@/components/landing/HeroShowcase3D").then((m) => m.HeroShowcase3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[390px] items-center justify-center rounded-3xl border border-craft-border bg-craft-panel text-xs text-slate-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
        Loading interactive 3D showcase...
      </div>
    ),
  }
);

export default function LandingPage() {
  const router = useRouter();
  const { user, loginAsGuest } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<"login" | "register">("login");
  const [postAuthRoute, setPostAuthRoute] = useState<string>("/studio");
  const [guestLoading, setGuestLoading] = useState(false);

  async function handleContinueGuest(target = "/studio") {
    setGuestLoading(true);
    try {
      const res = await loginAsGuest();
      if (res.ok) {
        router.push(target);
      }
    } finally {
      setGuestLoading(false);
    }
  }

  function openAuth(mode: "login" | "register", nextRoute: string) {
    setAuthInitialMode(mode);
    setPostAuthRoute(nextRoute);
    setAuthOpen(true);
  }

  function handleDashboardAccess(tabQuery = "") {
    const dest = `/dashboard${tabQuery}`;
    if (user) {
      router.push(dest);
    } else {
      openAuth("login", dest);
    }
  }

  return (
    <div className="min-h-screen bg-craft-bg text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-craft-border/70 bg-craft-panel/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3.5">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/30">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white">CraftBox-AI</span>
              <span className="ml-2 hidden rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300 sm:inline-block">
                Virtual Craft Studio
              </span>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => handleDashboardAccess()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-craft-border bg-craft-card px-3 py-2 text-slate-200 transition hover:border-indigo-500/60"
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-indigo-400" />
              <span>Dashboard</span>
            </button>

            {user ? (
              <>
                <UserProfileMenu />
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2 font-semibold text-white shadow-lg shadow-indigo-600/25"
                >
                  Launch Studio
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuth("login", "/studio")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-craft-border bg-craft-card px-3.5 py-2 text-slate-200 transition hover:border-indigo-500/60"
                >
                  <LogIn className="h-3.5 w-3.5 text-indigo-400" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuth("register", "/studio")}
                  className="hidden items-center gap-1.5 rounded-xl border border-purple-500/40 bg-purple-500/10 px-3.5 py-2 text-purple-200 transition hover:bg-purple-500/20 sm:inline-flex"
                >
                  <UserPlus className="h-3.5 w-3.5 text-purple-400" />
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => void handleContinueGuest("/studio")}
                  disabled={guestLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2 font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:from-indigo-500 hover:to-purple-500 disabled:opacity-60"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {guestLoading ? "Starting..." : "Guest Studio"}
                </button>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Hero Section with Live 3D Showcase */}
      <section className="relative overflow-hidden border-b border-craft-border/70">
        <div className="pointer-events-none absolute -top-36 left-1/3 h-96 w-[760px] -translate-x-1/2 rounded-full bg-indigo-600/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-80 w-[480px] rounded-full bg-purple-600/15 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 md:py-16 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/40 bg-purple-500/10 px-3.5 py-1 text-xs font-medium text-purple-200">
              <Sparkles className="h-3.5 w-3.5 text-purple-400" />
              Designer-in-the-Loop AI + Appearance-Aware 3D Craft Visualization
            </span>

            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              Prototype Handicrafts in Realistic 3D{" "}
              <span className="bg-gradient-to-r from-indigo-500 via-purple-500 to-violet-500 bg-clip-text text-transparent">
                Before Touching Physical Material
              </span>
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Choose paper, clay, terracotta, fabric, or mixed media. Collaborate with an AI craft co-designer
              grounded in physical material rules, sculpt in an interactive 3D studio, and export print-ready craft plans.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/studio"
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-3 text-sm font-semibold text-white shadow-xl shadow-indigo-600/30 transition hover:from-indigo-500 hover:to-purple-500"
              >
                Launch 3D Studio
                <ArrowRight className="h-4 w-4" />
              </Link>

              {!user && (
                <button
                  type="button"
                  onClick={() => void handleContinueGuest("/studio")}
                  disabled={guestLoading}
                  className="inline-flex items-center gap-2 rounded-2xl border border-indigo-500/40 bg-indigo-500/15 px-5 py-3 text-sm font-semibold text-indigo-200 transition hover:bg-indigo-500/25 disabled:opacity-60"
                >
                  <UserCheck className="h-4 w-4 text-indigo-400" />
                  {guestLoading ? "Opening Guest Workspace..." : "Continue as Guest"}
                </button>
              )}

              <button
                type="button"
                onClick={() => handleDashboardAccess()}
                className="inline-flex items-center gap-2 rounded-2xl border border-craft-border bg-craft-panel px-5 py-3 text-sm font-medium text-slate-200 transition hover:border-indigo-500/50"
              >
                <LayoutDashboard className="h-4 w-4 text-indigo-400" />
                {user ? "Open Dashboard" : "Dashboard (Sign In)"}
              </button>

              {!user && (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-2xl border border-craft-border bg-craft-panel px-5 py-3 text-sm font-medium text-slate-200 transition hover:border-purple-500/50"
                >
                  <LogIn className="h-4 w-4 text-purple-400" />
                  Sign In / Register
                </Link>
              )}
            </div>

            <div className="flex flex-wrap gap-5 pt-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Procedural PBR textures
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Accept / Edit / Reject AI cards
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                PNG, GLB & PDF Craft Plan export
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                MongoDB cloud sync & renders gallery
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroShowcase3D />
          </div>
        </div>
      </section>

      {/* Architecture Pipeline Section */}
      <section className="mx-auto max-w-7xl px-4 py-14">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-bold text-white">End-to-End Co-Design Architecture</h2>
          <p className="mt-1 text-sm text-slate-400">
            Structured ideation paired with physically inspired procedural PBR rendering
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {[
            {
              icon: Layers,
              step: "1. Material Grounding",
              desc: "Select Paper, Clay, Terracotta, Fabric, or Mixed Media to filter compatible shapes and curing rules.",
            },
            {
              icon: Cpu,
              step: "2. AI Craft Engine",
              desc: "Structured ideation by occasion, style, and intent. Accept, Edit, or Reject every AI suggestion card.",
            },
            {
              icon: Box,
              step: "3. PBR 3D Studio",
              desc: "Sculpt primitives, deform bend/taper/twist, slice cross-sections, and swap materials instantaneously.",
            },
            {
              icon: Download,
              step: "4. Craft Plan Export",
              desc: "Save versions, compare iterations side-by-side, and export PNG, GLB 3D models, and PDF Craft Plans.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-craft-border bg-craft-panel/80 p-5 transition hover:border-indigo-500/50"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mb-1.5 text-sm font-semibold text-white">{item.step}</h3>
                <p className="text-xs leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Supported Materials Showcase */}
      <section className="border-y border-craft-border/60 bg-craft-panel/40 py-14">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-bold text-white">Appearance-Aware Physical Materials</h2>
              <p className="text-sm text-slate-400">
                Procedural canvas normal/bump & roughness shaders tuned for real handicraft media
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleDashboardAccess("?tab=materials")}
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
            >
              Browse Full Knowledge Base →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {SEED_MATERIALS.map((mat) => (
              <Link
                key={mat.slug}
                href={`/studio?material=${mat.slug}`}
                className="group rounded-2xl border border-craft-border bg-craft-panel p-4 transition hover:-translate-y-0.5 hover:border-indigo-500/60"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span
                    className="h-7 w-7 rounded-full border border-white/25 shadow-inner"
                    style={{ backgroundColor: mat.defaultColor }}
                  />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
                    {mat.slug}
                  </span>
                </div>
                <h3 className="mb-1 text-sm font-semibold text-white group-hover:text-indigo-300">
                  {mat.name}
                </h3>
                <p className="mb-3 line-clamp-3 text-xs text-slate-400">{mat.description}</p>
                <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  {mat.compatibleShapes.length} compatible shapes
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Ready Templates */}
      <section className="mx-auto max-w-7xl px-4 py-14">
        <h2 className="mb-2 text-2xl font-bold text-white">Ready-to-Customize Craft Templates</h2>
        <p className="mb-6 text-sm text-slate-400">
          Jump straight into the 3D studio with pre-built parametric models and material lists
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {READY_TEMPLATES.map((tpl) => (
            <Link
              key={tpl.id}
              href={`/studio?template=${tpl.id}`}
              className="flex flex-col justify-between rounded-2xl border border-craft-border bg-craft-panel p-4 transition hover:-translate-y-0.5 hover:border-purple-500/60"
            >
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="rounded bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-purple-300">
                    {tpl.materialSlug}
                  </span>
                  <span className="text-[11px] text-slate-500">{tpl.scene.nodes.length} parts</span>
                </div>
                <h3 className="mb-1 text-sm font-semibold text-white">{tpl.name}</h3>
                <p className="text-xs text-slate-400">{tpl.subtitle}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-400">
                Open in 3D <ArrowRight className="h-3 w-3" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <footer className="border-t border-craft-border py-6 text-center text-xs text-slate-500">
        CraftBox-AI — AI-Assisted Virtual Craft Design & Visualization Platform
      </footer>

      <AuthModal
        open={authOpen}
        initialMode={authInitialMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => router.push(postAuthRoute)}
      />
    </div>
  );
}
