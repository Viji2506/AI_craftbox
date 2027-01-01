"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  FolderOpen,
  BookOpen,
  Sliders,
  History,
  Database,
  Trash2,
  ExternalLink,
  Plus,
  UserCheck,
  Loader2,
  CheckCircle2,
  Users,
  Image as ImageIcon,
  RefreshCw,
  Download,
  Lock,
  LogIn,
  UserPlus,
  Activity,
} from "lucide-react";
import {
  DbUserRecordDTO,
  GeneratedImageDTO,
  KnowledgeEntryDTO,
  LoginLogDTO,
  MaterialDTO,
  MaterialSlug,
  ProjectDTO,
  UsageStatsDTO,
  UserDTO,
} from "@/types/craft";
import { apiJson } from "@/lib/api-client";
import { useAuth } from "@/components/AuthProvider";
import { AuthModal } from "@/components/AuthModal";
import { ThemeToggle, useTheme } from "@/components/ThemeProvider";
import { UserProfileMenu } from "@/components/UserProfileMenu";

interface HistoryItem {
  id: string;
  projectId: string | null;
  action: string;
  summary: string;
  createdAt: string;
}

interface DashboardPayload {
  user: UserDTO;
  projects: ProjectDTO[];
  generatedImages: GeneratedImageDTO[];
  usage: UsageStatsDTO;
  history: HistoryItem[];
  materials: MaterialDTO[];
  knowledge: KnowledgeEntryDTO[];
  users: DbUserRecordDTO[];
  loginLogs: LoginLogDTO[];
  syncedAt: string;
}

type DashboardTab =
  | "projects"
  | "images"
  | "materials"
  | "users"
  | "preferences"
  | "history";

const VALID_TABS: DashboardTab[] = [
  "projects",
  "images",
  "materials",
  "users",
  "preferences",
  "history",
];

function DashboardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") as DashboardTab | null;

  const { user, loading: authLoading, refreshUser, loginAsGuest, updatePreferences } = useAuth();
  const { theme, setTheme } = useTheme();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [tab, setTab] = useState<DashboardTab>(
    initialTab && VALID_TABS.includes(initialTab) ? initialTab : "projects"
  );

  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImageDTO[]>([]);
  const [usage, setUsage] = useState<UsageStatsDTO>({
    totalProjects: 0,
    totalParts: 0,
    totalVersions: 0,
    aiSuggestionsCount: 0,
    aiModificationsCount: 0,
    exportsCount: 0,
    generatedImagesCount: 0,
  });
  const [materials, setMaterials] = useState<MaterialDTO[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeEntryDTO[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [dbUsers, setDbUsers] = useState<DbUserRecordDTO[]>([]);
  const [loginLogs, setLoginLogs] = useState<LoginLogDTO[]>([]);
  const [syncedAt, setSyncedAt] = useState<string>("");
  const [loadingData, setLoadingData] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [prefSaved, setPrefSaved] = useState(false);
  const [actionError, setActionError] = useState("");

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (!user) {
        setProjects([]);
        setGeneratedImages([]);
        setHistory([]);
        setDbUsers([]);
        setLoginLogs([]);
        return;
      }
      if (silent) {
        setSyncing(true);
      } else {
        setLoadingData(true);
      }
      setActionError("");
      try {
        const res = await apiJson<DashboardPayload>("/api/dashboard", { cache: "no-store" });
        if (!res.ok || !res.data) {
          if (res.status === 401) {
            await refreshUser();
            return;
          }
          setActionError(res.error || "Failed to sync dashboard with MongoDB");
          return;
        }
        const d = res.data;
        setProjects(d.projects || []);
        setGeneratedImages(d.generatedImages || []);
        setUsage(d.usage);
        setMaterials(d.materials || []);
        setKnowledge(d.knowledge || []);
        setHistory(d.history || []);
        setDbUsers(d.users || []);
        setLoginLogs(d.loginLogs || []);
        setSyncedAt(d.syncedAt || new Date().toISOString());
      } finally {
        setLoadingData(false);
        setSyncing(false);
      }
    },
    [user, refreshUser]
  );

  useEffect(() => {
    void loadDashboard(false);
  }, [loadDashboard]);

  // Real-time refresh when tab regains focus and every 15s while open
  useEffect(() => {
    if (!user) return;
    const onFocus = () => void loadDashboard(true);
    window.addEventListener("focus", onFocus);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadDashboard(true);
      }
    }, 15_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(interval);
    };
  }, [user, loadDashboard]);

  async function handleDeleteProject(id: string) {
    setActionError("");
    const snapshot = projects;
    const imageSnapshot = generatedImages;
    setProjects((prev) => prev.filter((p) => p.id !== id));
    setGeneratedImages((prev) => prev.filter((img) => img.projectId !== id));

    const res = await apiJson(`/api/projects/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setProjects(snapshot);
      setGeneratedImages(imageSnapshot);
      setActionError(res.error || "Failed to delete project");
    } else {
      void loadDashboard(true);
    }
  }

  async function handleQuickGuest() {
    setActionError("");
    const res = await loginAsGuest();
    if (!res.ok) {
      setActionError(res.error || "Failed to start guest session");
    }
  }

  function downloadDataImage(img: GeneratedImageDTO) {
    const a = document.createElement("a");
    a.href = img.imageDataUrl;
    const clean = img.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const ext = img.imageDataUrl.startsWith("data:image/png") ? "png" : "jpg";
    a.download = `${clean || "craftbox-render"}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Strictly gate Dashboard to signed-in users only
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-craft-bg text-sm text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-400" />
        Verifying CraftBox-AI session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col bg-craft-bg text-slate-100">
        <header className="border-b border-craft-border bg-craft-panel/90 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between">
            <Link href="/" className="flex items-center gap-2 text-base font-bold text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600">
                <Sparkles className="h-4 w-4 text-white" />
              </span>
              CraftBox-AI
            </Link>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Link
                href="/"
                className="rounded-xl border border-craft-border bg-craft-card px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500/60"
              >
                Home
              </Link>
            </div>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl border border-craft-border bg-craft-panel p-8 text-center shadow-2xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600/20 text-indigo-400">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="mb-2 text-2xl font-bold text-white">Sign In to View Your Dashboard</h1>
            <p className="mb-6 text-sm text-slate-300">
              Your CraftBox-AI Dashboard displays your private MongoDB profile, saved 3D projects, usage metrics, and
              final generated renders. Sign in or start a Guest workspace to access it.
            </p>

            {actionError && (
              <p className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {actionError}
              </p>
            )}

            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25"
              >
                <LogIn className="h-4 w-4" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setAuthOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-purple-500/40 bg-purple-500/10 px-5 py-2.5 text-sm font-semibold text-purple-200 hover:bg-purple-500/20"
              >
                <UserPlus className="h-4 w-4" />
                Create Account
              </button>
              <button
                type="button"
                onClick={() => void handleQuickGuest()}
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-5 py-2.5 text-sm font-semibold text-indigo-200 hover:bg-indigo-500/25"
              >
                <UserCheck className="h-4 w-4" />
                Continue as Guest
              </button>
            </div>
          </div>
        </main>

        <AuthModal open={authOpen} initialMode={authMode} onClose={() => setAuthOpen(false)} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-craft-bg text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-craft-border bg-craft-panel/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2 text-base font-bold text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600">
                <Sparkles className="h-4 w-4 text-white" />
              </span>
              CraftBox-AI
            </Link>
            <span className="text-xs text-slate-400">Live MongoDB Dashboard</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => void loadDashboard(true)}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-craft-border bg-craft-card px-3 py-2 text-xs font-medium text-slate-200 hover:border-indigo-500/60 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-indigo-400 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Syncing..." : "Sync Live"}
            </button>
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              Open 3D Studio
            </Link>

            <UserProfileMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {actionError && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {actionError}
          </div>
        )}

        {/* Real-time User Profile & Project Usage Summary */}
        <section className="mb-6 grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-2xl border border-craft-border bg-craft-panel p-4 lg:col-span-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
                  Signed-In Studio Account
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-white">{user.name}</h2>
                <p className="text-xs text-slate-300">{user.email}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  user.isGuest
                    ? "bg-amber-500/15 text-amber-300"
                    : "bg-emerald-500/15 text-emerald-300"
                }`}
              >
                {user.isGuest ? "Guest Workspace" : "Registered"}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-craft-border pt-2.5 text-[11px] text-slate-400">
              <span>
                Logins: <strong className="text-slate-200">{user.loginCount ?? 1}</strong>
              </span>
              <span>
                Default: <strong className="uppercase text-slate-200">{user.preferences.defaultMaterial}</strong>
              </span>
              {syncedAt && (
                <span className="ml-auto text-emerald-300">
                  Synced {new Date(syncedAt).toLocaleTimeString()}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
            {[
              {
                label: "Saved Projects",
                value: usage.totalProjects,
                sub: `${usage.totalParts} 3D parts · ${usage.totalVersions} versions`,
                icon: FolderOpen,
              },
              {
                label: "AI Designs Used",
                value: usage.aiSuggestionsCount + usage.aiModificationsCount,
                sub: `${usage.aiSuggestionsCount} ideas · ${usage.aiModificationsCount} edits`,
                icon: Sparkles,
              },
              {
                label: "Exports Logged",
                value: usage.exportsCount,
                sub: "PNG, GLB & PDF plans",
                icon: Activity,
              },
              {
                label: "Final Images",
                value: usage.generatedImagesCount,
                sub: "Stored in MongoDB",
                icon: ImageIcon,
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="flex flex-col justify-between rounded-2xl border border-craft-border bg-craft-panel p-3.5"
                >
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>{stat.label}</span>
                    <Icon className="h-4 w-4 text-indigo-400" />
                  </div>
                  <div className="my-1 text-2xl font-bold text-white">{stat.value}</div>
                  <div className="text-[11px] text-slate-400">{stat.sub}</div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {[
            { id: "projects", label: `My Projects (${projects.length})`, icon: FolderOpen },
            { id: "images", label: `Generated Images (${generatedImages.length})`, icon: ImageIcon },
            { id: "materials", label: "Materials & Knowledge", icon: BookOpen },
            { id: "users", label: `Users & Logins (${dbUsers.length})`, icon: Database },
            { id: "preferences", label: "Preferences", icon: Sliders },
            { id: "history", label: "Activity History", icon: History },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as DashboardTab)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? "border-indigo-500 bg-indigo-600/25 text-white"
                    : "border-craft-border bg-craft-panel text-slate-300 hover:border-slate-500"
                }`}
              >
                <Icon className="h-4 w-4 text-indigo-400" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Projects Tab */}
        {tab === "projects" && (
          <div>
            {loadingData ? (
              <div className="flex items-center justify-center py-16 text-sm text-slate-400">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
                Loading projects from MongoDB...
              </div>
            ) : projects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-craft-border bg-craft-panel p-10 text-center">
                <p className="mb-4 text-sm text-slate-400">No saved projects yet.</p>
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Create First Design
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between rounded-2xl border border-craft-border bg-craft-panel p-4 transition hover:border-indigo-500/50"
                  >
                    <div>
                      <div className="mb-3 flex h-40 items-center justify-center overflow-hidden rounded-xl border border-craft-border bg-craft-bg">
                        {p.thumbnailDataUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.thumbnailDataUrl}
                            alt={p.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="text-center">
                            <Sparkles className="mx-auto mb-1 h-6 w-6 text-indigo-400" />
                            <span className="text-xs text-slate-400">
                              {p.scene.nodes.length} 3D components
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <h3 className="truncate text-base font-semibold text-white">{p.title}</h3>
                        <span className="shrink-0 rounded-full border border-indigo-500/30 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
                          {p.materialSlug}
                        </span>
                      </div>
                      <p className="mb-3 line-clamp-2 text-xs text-slate-400">
                        {p.description || `${p.occasion || "Custom craft"} · ${p.style || "Artisan"}`}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-craft-border pt-3">
                      <span className="text-[11px] text-slate-400">
                        {p.scene.nodes.length} parts · {p.versions.length} versions
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDeleteProject(p.id)}
                          aria-label={`Delete ${p.title}`}
                          className="rounded-lg border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <Link
                          href={`/studio?project=${p.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                        >
                          Open
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Final Generated Images Gallery */}
        {tab === "images" && (
          <div>
            {generatedImages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-craft-border bg-craft-panel p-10 text-center">
                <ImageIcon className="mx-auto mb-2 h-8 w-8 text-indigo-400" />
                <p className="mb-2 text-sm font-medium text-white">No generated images stored yet</p>
                <p className="mb-4 text-xs text-slate-400">
                  Save a project or export a PNG / GLB / PDF in the 3D Studio to store its final rendered preview in
                  MongoDB.
                </p>
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Create & Render in Studio
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {generatedImages.map((img) => (
                  <div
                    key={img.id}
                    className="flex flex-col justify-between rounded-2xl border border-craft-border bg-craft-panel p-4"
                  >
                    <div>
                      <div className="mb-3 h-44 overflow-hidden rounded-xl border border-craft-border bg-craft-bg">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.imageDataUrl}
                          alt={img.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <h3 className="truncate text-sm font-semibold text-white">{img.title}</h3>
                        <span className="shrink-0 rounded bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-purple-300">
                          {img.format}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {img.materialSlug} · {img.nodeCount} 3D parts ·{" "}
                        {new Date(img.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-craft-border pt-3">
                      <button
                        type="button"
                        onClick={() => downloadDataImage(img)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-craft-border bg-craft-card px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500/60"
                      >
                        <Download className="h-3.5 w-3.5 text-indigo-400" />
                        Download
                      </button>
                      {img.projectId && (
                        <Link
                          href={`/studio?project=${img.projectId}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                        >
                          Open Project
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Material Library & Craft Knowledge Base */}
        {tab === "materials" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {materials.map((m) => (
                <div key={m.slug} className="rounded-2xl border border-craft-border bg-craft-panel p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-4 w-4 rounded-full border border-white/25"
                        style={{ backgroundColor: m.defaultColor }}
                      />
                      <h3 className="text-sm font-semibold text-white">{m.name}</h3>
                    </div>
                    <Link
                      href={`/studio?material=${m.slug}`}
                      className="rounded-lg bg-indigo-600/25 px-2.5 py-1 text-[11px] font-medium text-indigo-200 hover:bg-indigo-600/40"
                    >
                      Use in Studio
                    </Link>
                  </div>
                  <p className="mb-3 text-xs text-slate-300">{m.description}</p>
                  <div className="mb-3 flex flex-wrap gap-1">
                    {m.availableColors.map((c) => (
                      <span
                        key={c.hex}
                        title={c.name}
                        className="h-3.5 w-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                  <div className="space-y-1.5 text-[11px] text-slate-400">
                    <p>
                      <strong className="text-slate-200">Malleability:</strong> {m.malleability}
                    </p>
                    <p>
                      <strong className="text-slate-200">Drying/Curing:</strong> {m.dryingConstraints}
                    </p>
                    <p>
                      <strong className="text-slate-200">PBR Roughness:</strong> {m.finishRoughness} ·{" "}
                      <strong className="text-slate-200">Texture:</strong> {m.textureType}
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {m.constructionTechniques.map((t) => (
                      <span
                        key={t}
                        className="rounded-md border border-craft-border bg-craft-card px-2 py-0.5 text-[10px] text-slate-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-300">
                Craft Knowledge Base Patterns ({knowledge.length})
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {knowledge.map((k) => (
                  <div key={k.id} className="rounded-xl border border-craft-border bg-craft-panel p-3.5 text-xs">
                    <div className="mb-1 flex items-center justify-between">
                      <h4 className="font-semibold text-white">{k.title}</h4>
                      <span className="rounded bg-purple-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-purple-300">
                        {k.materialSlug} · {k.category}
                      </span>
                    </div>
                    <p className="mb-1.5 text-slate-300">{k.designRules}</p>
                    <p className="text-[11px] text-slate-400">Steps: {k.stepsSummary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Users & Login Database Inspector */}
        {tab === "users" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-craft-border bg-craft-panel p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Users className="h-4 w-4 text-indigo-400" />
                  Database Users Table ({dbUsers.length})
                </h3>
                <span className="text-[11px] text-slate-400">
                  MongoDB via Mongoose (Password hashes hidden)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-craft-border text-[11px] uppercase text-slate-400">
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Email</th>
                      <th className="py-2 pr-4">Type</th>
                      <th className="py-2 pr-4">Logins</th>
                      <th className="py-2 pr-4">Projects</th>
                      <th className="py-2 pr-4">Last Login</th>
                      <th className="py-2">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-craft-border">
                    {dbUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-4 font-medium text-white">{u.name}</td>
                        <td className="py-2.5 pr-4 text-slate-300">{u.email}</td>
                        <td className="py-2.5 pr-4">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              u.isGuest
                                ? "bg-amber-500/15 text-amber-300"
                                : "bg-emerald-500/15 text-emerald-300"
                            }`}
                          >
                            {u.isGuest ? "Guest" : "Registered"}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 text-slate-200">{u.loginCount}</td>
                        <td className="py-2.5 pr-4 text-slate-200">{u.projectsCount}</td>
                        <td className="py-2.5 pr-4 text-slate-400">
                          {new Date(u.lastLoginAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 text-slate-500">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-craft-border bg-craft-panel p-4">
              <h3 className="mb-3 text-sm font-semibold text-white">
                Login & Session Audit Log ({loginLogs.length})
              </h3>
              {loginLogs.length === 0 ? (
                <p className="text-xs text-slate-400">No login events recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-craft-border text-[11px] uppercase text-slate-400">
                        <th className="py-2 pr-4">Email</th>
                        <th className="py-2 pr-4">Name</th>
                        <th className="py-2 pr-4">Method</th>
                        <th className="py-2 pr-4">Client</th>
                        <th className="py-2">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-craft-border">
                      {loginLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2 pr-4 font-medium text-white">{log.email}</td>
                          <td className="py-2 pr-4 text-slate-300">{log.name}</td>
                          <td className="py-2 pr-4">
                            <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
                              {log.method}
                            </span>
                          </td>
                          <td className="max-w-[220px] truncate py-2 pr-4 text-slate-400">
                            {log.userAgent || "Browser session"}
                          </td>
                          <td className="py-2 text-slate-400">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Preferences */}
        {tab === "preferences" && (
          <div className="max-w-xl rounded-2xl border border-craft-border bg-craft-panel p-5">
            <div className="space-y-4 text-sm">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-300">
                  Interface Theme (Night / Day)
                </label>
                <select
                  value={theme}
                  onChange={(e) => {
                    const nextTheme = e.target.value as "dark" | "light";
                    setTheme(nextTheme);
                    setPrefSaved(true);
                    setTimeout(() => setPrefSaved(false), 2000);
                  }}
                  className="w-full rounded-xl border border-craft-border bg-craft-bg px-3 py-2 text-sm text-white"
                >
                  <option value="dark">Night Mode (Dark Studio)</option>
                  <option value="light">Day Mode (Bright Studio)</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-300">
                  Default Material
                </label>
                <select
                  value={user.preferences.defaultMaterial}
                  onChange={async (e) => {
                    await updatePreferences({ defaultMaterial: e.target.value as MaterialSlug });
                    setPrefSaved(true);
                    setTimeout(() => setPrefSaved(false), 2000);
                  }}
                  className="w-full rounded-xl border border-craft-border bg-craft-bg px-3 py-2 text-sm text-white"
                >
                  <option value="paper">Paper & Cardstock</option>
                  <option value="clay">Air-Dry Clay</option>
                  <option value="terracotta">Terracotta</option>
                  <option value="fabric">Woven Fabric</option>
                  <option value="mixed-media">Mixed Media</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-300">
                  Measurement Units
                </label>
                <select
                  value={user.preferences.units}
                  onChange={async (e) => {
                    await updatePreferences({ units: e.target.value as "cm" | "mm" | "in" });
                    setPrefSaved(true);
                    setTimeout(() => setPrefSaved(false), 2000);
                  }}
                  className="w-full rounded-xl border border-craft-border bg-craft-bg px-3 py-2 text-sm text-white"
                >
                  <option value="cm">Centimeters (cm)</option>
                  <option value="mm">Millimeters (mm)</option>
                  <option value="in">Inches (in)</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-300">
                  3D Preview Quality
                </label>
                <select
                  value={user.preferences.previewQuality}
                  onChange={async (e) => {
                    await updatePreferences({ previewQuality: e.target.value as "standard" | "high" });
                    setPrefSaved(true);
                    setTimeout(() => setPrefSaved(false), 2000);
                  }}
                  className="w-full rounded-xl border border-craft-border bg-craft-bg px-3 py-2 text-sm text-white"
                >
                  <option value="high">High (PBR Maps + 2048px Shadows)</option>
                  <option value="standard">Standard (Fast Laptop Mode)</option>
                </select>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await updatePreferences({ tourCompleted: false });
                    router.push("/studio");
                  }}
                  className="rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3.5 py-2 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25"
                >
                  Replay Guided Tour in Studio
                </button>
                {prefSaved && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Saved to MongoDB
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Activity History */}
        {tab === "history" && (
          <div className="rounded-2xl border border-craft-border bg-craft-panel p-4">
            {history.length === 0 ? (
              <p className="text-sm text-slate-400">No design activity recorded yet.</p>
            ) : (
              <ul className="divide-y divide-craft-border text-xs">
                {history.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
                        {item.action.replace(/_/g, " ")}
                      </span>
                      <span className="text-slate-200">{item.summary}</span>
                    </div>
                    <span className="text-slate-500">{new Date(item.createdAt).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-craft-bg text-sm text-slate-400">
          Loading CraftBox-AI Dashboard...
        </div>
      }
    >
      <DashboardInner />
    </Suspense>
  );
}
