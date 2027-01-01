"use client";

import React, { useRef, useState } from "react";
import {
  Sparkles,
  Send,
  Check,
  Pencil,
  X,
  RefreshCw,
  Wand2,
  ListChecks,
  Layers,
  Loader2,
  AlertTriangle,
  Compass,
  ImagePlus,
  ChevronRight,
  ChevronLeft,
  Play,
  MessageSquareHeart,
  Wrench,
} from "lucide-react";
import { apiJson } from "@/lib/api-client";
import {
  AISuggestionCard,
  ChatMessage,
  GuidedBuildPlan,
  GuidedBuildStep,
  MaterialDTO,
  MaterialItemNeed,
  SceneNode,
  StructuredCraftFactors,
  ToolMode,
} from "@/types/craft";

interface AIAssistantPanelProps {
  material: MaterialDTO;
  messages: ChatMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  factors: StructuredCraftFactors;
  onFactorsChange: (next: StructuredCraftFactors) => void;
  currentNodes: SceneNode[];
  materialList: MaterialItemNeed[];
  steps: string[];
  projectId?: string;
  onApplySuggestion: (card: AISuggestionCard, mode?: "replace" | "append") => void;
  onApplyGuideStep: (
    plan: GuidedBuildPlan,
    step: GuidedBuildStep,
    mode: "append" | "all",
    keepExisting?: boolean
  ) => void;
  onSelectTool: (tool: ToolMode) => void;
}

function wantsCompositePlacement(text: string, nodes: SceneNode[]): boolean {
  if (nodes.length === 0) return false;
  const hasVessel = nodes.some((n) => n.kind === "vase" || n.kind === "pot" || n.kind === "bowl");
  if (/\b(over|onto|on top|into|inside|add|place|put)\b/i.test(text)) return true;
  if (hasVessel && /\b(flower|rose|lily|lotus|sunflower|blossom|bouquet|butterfly|plant)\b/i.test(text)) {
    return true;
  }
  return false;
}

function compressReferenceImage(file: File, maxDim = 768): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AIAssistantPanel({
  material,
  messages,
  onMessagesChange,
  factors,
  onFactorsChange,
  currentNodes,
  materialList,
  steps,
  projectId,
  onApplySuggestion,
  onApplyGuideStep,
  onSelectTool,
}: AIAssistantPanelProps) {
  const [tab, setTab] = useState<"guide" | "assistant" | "materials">("guide");
  const [prompt, setPrompt] = useState("");
  const [modifyPrompt, setModifyPrompt] = useState("");
  const [streamingText, setStreamingText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [variationSeed, setVariationSeed] = useState(0);
  const [lastPrompt, setLastPrompt] = useState("paper lily for a wedding");
  const [showFactors, setShowFactors] = useState(false);

  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editColor, setEditColor] = useState("");

  // Step-by-Step Guided Mentor & Image Analysis state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [guideGoal, setGuideGoal] = useState("");
  const [guideImage, setGuideImage] = useState<string | null>(null);
  const [guidePlan, setGuidePlan] = useState<GuidedBuildPlan | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [keepExistingOnGuide, setKeepExistingOnGuide] = useState(true);
  const [guideLoading, setGuideLoading] = useState(false);
  const [coachFeedback, setCoachFeedback] = useState<{
    feedback: string;
    nextTip: string;
    recommendedTool: ToolMode;
    source: "gemini" | "fallback";
  } | null>(null);

  async function handleImagePicked(file?: File | null) {
    if (!file) return;
    setError("");
    try {
      const compressed = await compressReferenceImage(file);
      setGuideImage(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load image");
    }
  }

  async function handleStartGuidedBuild(e?: React.FormEvent) {
    e?.preventDefault();
    if (guideLoading) return;
    if (!guideGoal.trim() && !guideImage) {
      setError("Describe what you are going to make or upload a reference image.");
      return;
    }
    setError("");
    setCoachFeedback(null);
    setGuideLoading(true);
    try {
      const res = await apiJson<{ mode: "plan"; plan: GuidedBuildPlan }>("/api/ai/guide", {
        method: "POST",
        body: JSON.stringify({
          mode: "plan",
          prompt: guideGoal.trim(),
          imageDataUrl: guideImage ?? undefined,
          materialSlug: material.slug,
          occasion: factors.occasion,
          style: factors.style,
          intent: factors.intent,
          currentNodes,
          projectId,
        }),
      });
      if (!res.ok || !res.data?.plan) {
        setError(res.error || "Failed to generate step-by-step craft guide");
        return;
      }
      const plan = res.data.plan;
      const keepExisting =
        currentNodes.length > 0 &&
        (keepExistingOnGuide || wantsCompositePlacement(guideGoal.trim(), currentNodes));
      setGuidePlan(plan);
      setActiveStepIdx(0);
      if (plan.steps.length > 0) {
        const firstStep = plan.steps[0];
        onApplyGuideStep(plan, firstStep, "append", keepExisting);
        onSelectTool(firstStep.suggestedTool);
        setCompletedSteps([firstStep.stepNumber]);
      } else {
        setCompletedSteps([]);
      }
    } finally {
      setGuideLoading(false);
    }
  }

  async function handleCoachCheck() {
    if (guideLoading) return;
    setError("");
    setGuideLoading(true);
    try {
      const res = await apiJson<{
        mode: "coach";
        feedback: string;
        nextTip: string;
        recommendedTool: ToolMode;
        source: "gemini" | "fallback";
      }>("/api/ai/guide", {
        method: "POST",
        body: JSON.stringify({
          mode: "coach",
          prompt: guideGoal.trim() || guidePlan?.projectTitle || "",
          imageDataUrl: guideImage ?? undefined,
          materialSlug: material.slug,
          currentNodes,
          currentStepNumber: activeStepIdx + 1,
          projectId,
        }),
      });
      if (!res.ok || !res.data) {
        setError(res.error || "Coach check failed");
        return;
      }
      setCoachFeedback({
        feedback: res.data.feedback,
        nextTip: res.data.nextTip,
        recommendedTool: res.data.recommendedTool,
        source: res.data.source,
      });
    } finally {
      setGuideLoading(false);
    }
  }

  async function requestSuggestion(userPrompt: string, seedOffset = 0) {
    const clean = userPrompt.trim();
    if (!clean || loading) return;
    setError("");
    setLastPrompt(clean);
    setLoading(true);
    setStreamingText("");

    const recentHistory = messages.slice(-6).map((m) => ({ role: m.role, content: m.content }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: clean,
      timestamp: new Date().toISOString(),
      structuredFactors: { ...factors, material: material.slug },
    };
    onMessagesChange((prev) => [...prev, userMsg]);

    try {
      const res = await apiJson<{
        replyText: string;
        suggestions: AISuggestionCard[];
        source: "gemini" | "fallback";
      }>("/api/ai/suggest", {
        method: "POST",
        body: JSON.stringify({
          prompt: clean,
          materialSlug: material.slug,
          occasion: factors.occasion,
          style: factors.style,
          intent: factors.intent,
          variationSeed: variationSeed + seedOffset,
          stream: false,
          currentNodes: currentNodes.slice(0, 40),
          projectId,
          history: recentHistory,
        }),
      });

      if (!res.ok || !res.data) {
        throw new Error(res.error || "AI suggestion failed");
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: res.data.replyText || "Here are tailored craft concepts for your design:",
        timestamp: new Date().toISOString(),
        suggestions: res.data.suggestions || [],
        source: res.data.source || "fallback",
      };
      onMessagesChange((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach AI assistant");
    } finally {
      setLoading(false);
      setStreamingText("");
    }
  }

  async function requestModification(instruction: string) {
    const clean = instruction.trim();
    if (!clean || loading) return;
    setError("");
    setLoading(true);

    const recentHistory = messages.slice(-6).map((m) => ({ role: m.role, content: m.content }));

    const userMsg: ChatMessage = {
      id: `u-mod-${Date.now()}`,
      role: "user",
      content: `Modify 3D design: ${clean}`,
      timestamp: new Date().toISOString(),
    };
    onMessagesChange((prev) => [...prev, userMsg]);

    try {
      const res = await apiJson<{
        replyText: string;
        suggestion: AISuggestionCard;
        source?: "gemini" | "fallback";
      }>("/api/ai/modify", {
        method: "POST",
        body: JSON.stringify({
          instruction: clean,
          materialSlug: material.slug,
          occasion: factors.occasion,
          style: factors.style,
          intent: factors.intent,
          currentNodes,
          projectId,
          history: recentHistory,
        }),
      });
      if (!res.ok || !res.data?.suggestion) {
        setError(res.error || "Modification failed");
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `a-mod-${Date.now()}`,
        role: "assistant",
        content: res.data.replyText,
        timestamp: new Date().toISOString(),
        suggestions: [res.data.suggestion],
        source: res.data.source,
      };
      onMessagesChange((prev) => [...prev, assistantMsg]);
      // Automatically apply direct modification suggestions to the 3D viewport so beginners see immediate results
      onApplySuggestion(res.data.suggestion, "replace");
    } finally {
      setLoading(false);
    }
  }

  async function handleModifyDesign(e: React.FormEvent) {
    e.preventDefault();
    const clean = modifyPrompt.trim();
    if (!clean || loading) return;
    setModifyPrompt("");
    await requestModification(clean);
  }

  function buildUpdatedCard(
    c: AISuggestionCard,
    status: "accepted" | "edited" | "rejected",
    edits?: { title?: string; note?: string; colorHex?: string; applyAfterEdit?: boolean }
  ): AISuggestionCard {
    const nextPatch =
      edits?.colorHex && /^#[0-9a-fA-F]{6}$/.test(edits.colorHex)
        ? c.scenePatch.map((n) =>
            n.kind !== "stem" && n.kind !== "leaf" && !n.name.toLowerCase().includes("stamen")
              ? { ...n, color: edits.colorHex! }
              : n
          )
        : c.scenePatch;
    return {
      ...c,
      status,
      title: edits?.title?.trim() || c.title,
      editedNote: edits?.note ?? c.editedNote,
      scenePatch: nextPatch,
    };
  }

  function updateCardStatus(
    msgId: string,
    cardId: string,
    status: "accepted" | "edited" | "rejected",
    edits?: {
      title?: string;
      note?: string;
      colorHex?: string;
      applyAfterEdit?: boolean;
      applyMode?: "replace" | "append";
    }
  ) {
    const existingCard = messages
      .find((m) => m.id === msgId)
      ?.suggestions?.find((c) => c.id === cardId);

    const appliedCard = existingCard ? buildUpdatedCard(existingCard, status, edits) : null;

    onMessagesChange((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || !m.suggestions) return m;
        return {
          ...m,
          suggestions: m.suggestions.map((c) =>
            c.id === cardId ? buildUpdatedCard(c, status, edits) : c
          ),
        };
      })
    );

    if ((status === "accepted" || edits?.applyAfterEdit) && appliedCard) {
      onApplySuggestion(appliedCard, edits?.applyMode ?? "replace");
    }
  }

  return (
    <aside
      data-tour="ai-panel"
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-craft-border bg-craft-panel"
    >
      {/* Header tabs */}
      <div className="flex items-center justify-between gap-1 border-b border-craft-border px-2.5 py-2">
        <div className="flex gap-1 rounded-xl bg-craft-bg p-1 text-[11px] font-medium">
          <button
            type="button"
            onClick={() => setTab("guide")}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
              tab === "guide" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Step Coach
          </button>
          <button
            type="button"
            onClick={() => setTab("assistant")}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
              tab === "assistant" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Ideas
          </button>
          <button
            type="button"
            onClick={() => setTab("materials")}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
              tab === "materials" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Plan
          </button>
        </div>
        <span className="shrink-0 rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-300">
          {material.slug}
        </span>
      </div>

      {tab === "guide" ? (
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Goal + Image Upload Form */}
          <form
            onSubmit={handleStartGuidedBuild}
            onPaste={(e) => {
              const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
              if (item) {
                void handleImagePicked(item.getAsFile());
              }
            }}
            className="space-y-2 border-b border-craft-border bg-craft-bg/60 p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
                AI Step-by-Step Craft Mentor
              </span>
              <span className="text-[10px] text-slate-400">Text or Reference Photo</span>
            </div>

            <textarea
              rows={2}
              value={guideGoal}
              onChange={(e) => setGuideGoal(e.target.value)}
              placeholder={`Describe what you're going to build in ${material.slug} (or paste/upload a photo)...`}
              className="w-full resize-none rounded-xl border border-craft-border bg-craft-card px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleImagePicked(e.target.files?.[0]);
                e.target.value = "";
              }}
            />

            {guideImage ? (
              <div className="relative flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-craft-card p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={guideImage}
                  alt="Craft reference"
                  className="h-14 w-14 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-white">Reference Image Ready</p>
                  <p className="text-[10px] text-slate-400">
                    AI will analyze shape, symmetry & parts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideImage(null)}
                  aria-label="Remove reference image"
                  className="rounded-lg p-1 text-slate-400 hover:bg-craft-elevated hover:text-rose-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-craft-border bg-craft-card/60 py-2 text-[11px] font-medium text-slate-300 transition hover:border-indigo-500/60 hover:text-white"
              >
                <ImagePlus className="h-3.5 w-3.5 text-indigo-400" />
                Post / Upload Reference Image (or Ctrl+V)
              </button>
            )}

            {currentNodes.length > 0 && (
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
                <input
                  type="checkbox"
                  checked={keepExistingOnGuide}
                  onChange={(e) => setKeepExistingOnGuide(e.target.checked)}
                  className="h-3.5 w-3.5 accent-emerald-500"
                />
                <span>Keep current 3D model &amp; build on top</span>
              </label>
            )}

            <div className="flex gap-1.5">
              <button
                type="submit"
                disabled={guideLoading || (!guideGoal.trim() && !guideImage)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-600/25 transition hover:from-indigo-500 hover:to-purple-500 disabled:opacity-50"
              >
                {guideLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Compass className="h-3.5 w-3.5" />
                )}
                {guideLoading ? "Analyzing..." : "Analyze & Guide Step-by-Step"}
              </button>
              <button
                type="button"
                disabled={guideLoading}
                onClick={() => void handleCoachCheck()}
                title="Ask AI to inspect your current 3D model and suggest what to adjust next"
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-2 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
              >
                <MessageSquareHeart className="h-3.5 w-3.5" />
                Check 3D
              </button>
            </div>
          </form>

          {/* Step-by-Step Interactive Content */}
          <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            {coachFeedback && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase text-emerald-300">
                    Live 3D Model Coach
                  </span>
                  <span className="rounded bg-craft-panel px-1.5 py-0.5 text-[9px] text-purple-300">
                    {coachFeedback.source === "gemini" ? "Gemini" : "Craft Engine"}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-200">{coachFeedback.feedback}</p>
                <p className="text-[11px] text-emerald-300">Next tip: {coachFeedback.nextTip}</p>
                <button
                  type="button"
                  onClick={() => onSelectTool(coachFeedback.recommendedTool)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                >
                  <Wrench className="h-3 w-3" />
                  Switch to {coachFeedback.recommendedTool} Tool
                </button>
              </div>
            )}

            {!guidePlan ? (
              <div className="rounded-xl border border-dashed border-craft-border bg-craft-card/50 p-3.5 space-y-2.5">
                <p className="font-semibold text-indigo-300">How Step-by-Step Craft Coaching Works</p>
                <ol className="list-decimal space-y-1 pl-4 text-[11px] text-slate-300">
                  <li>Type what you plan to craft or upload/paste a photo or sketch.</li>
                  <li>AI analyzes structure, symmetry, and material rules.</li>
                  <li>Build your 3D prototype step-by-step using the studio tools, or auto-apply each step.</li>
                </ol>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    "Coiled clay planter with rim",
                    "Origami lotus centerpiece",
                    "Terracotta hanging lamp",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setGuideGoal(sample)}
                      className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 text-[11px] text-indigo-200 hover:bg-indigo-500/20"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Plan Overview */}
                <div className="rounded-xl border border-indigo-500/30 bg-craft-card p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-semibold uppercase text-indigo-300">
                        {guidePlan.detectedCraftType} · {guidePlan.estimatedTime}
                      </span>
                      <h4 className="text-sm font-bold text-white">{guidePlan.projectTitle}</h4>
                    </div>
                    <span className="shrink-0 rounded bg-craft-elevated px-1.5 py-0.5 text-[9px] text-purple-300">
                      {guidePlan.source === "gemini" ? "Gemini Vision" : "Craft Engine"}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-300">
                    {guidePlan.analysisSummary}
                  </p>
                </div>

                {/* Step Selector Pills */}
                <div className="flex items-center gap-1 overflow-x-auto pb-1">
                  {guidePlan.steps.map((st, idx) => {
                    const done = completedSteps.includes(st.stepNumber);
                    const isCurrent = idx === activeStepIdx;
                    return (
                      <button
                        key={st.stepNumber}
                        type="button"
                        onClick={() => setActiveStepIdx(idx)}
                        className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          isCurrent
                            ? "border-indigo-500 bg-indigo-600 text-white"
                            : done
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              : "border-craft-border bg-craft-card text-slate-300"
                        }`}
                      >
                        {done && <Check className="h-3 w-3" />}
                        Step {st.stepNumber}
                      </button>
                    );
                  })}
                </div>

                {/* Active Step Card */}
                {guidePlan.steps[activeStepIdx] && (() => {
                  const step = guidePlan.steps[activeStepIdx];
                  const isDone = completedSteps.includes(step.stepNumber);
                  const hasNext = activeStepIdx < guidePlan.steps.length - 1;
                  const nextStep = hasNext ? guidePlan.steps[activeStepIdx + 1] : null;
                  const allStepsDone = completedSteps.length >= guidePlan.steps.length;
                  return (
                    <div className="rounded-xl border border-indigo-500/40 bg-craft-card p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase text-indigo-300">
                          Step {step.stepNumber} of {guidePlan.steps.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectTool(step.suggestedTool)}
                          className="inline-flex items-center gap-1 rounded-lg border border-purple-500/40 bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold capitalize text-purple-200 hover:bg-purple-500/25"
                        >
                          <Wrench className="h-3 w-3" />
                          Use {step.suggestedTool} Tool
                        </button>
                      </div>

                      <h5 className="text-sm font-semibold text-white">{step.title}</h5>
                      <p className="text-xs leading-relaxed text-slate-200">{step.instruction}</p>

                      {isDone && (
                        <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300">
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          <span>Built in 3D! Inspect the canvas or move to the next step.</span>
                        </div>
                      )}

                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                        <strong>Craft Tip:</strong> {step.craftTip}
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {isDone && nextStep ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveStepIdx(activeStepIdx + 1);
                              onApplyGuideStep(guidePlan, nextStep, "append");
                              onSelectTool(nextStep.suggestedTool);
                              setCompletedSteps((prev) =>
                                prev.includes(nextStep.stepNumber)
                                  ? prev
                                  : [...prev, nextStep.stepNumber]
                              );
                            }}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                          >
                            Next: Build Step {nextStep.stepNumber} in 3D
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onApplyGuideStep(guidePlan, step, "append");
                              onSelectTool(step.suggestedTool);
                              setCompletedSteps((prev) =>
                                prev.includes(step.stepNumber) ? prev : [...prev, step.stepNumber]
                              );
                            }}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            <Play className="h-3.5 w-3.5" />
                            {isDone
                              ? `Re-Apply Step ${step.stepNumber} in 3D`
                              : `Build Step ${step.stepNumber} in 3D (${step.nodesToAdd.length} parts)`}
                          </button>
                        )}
                      </div>

                      {allStepsDone && (
                        <div className="space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-100">
                          <p className="font-semibold text-emerald-300">
                            Prototype Complete! Your step-by-step model is ready in 3D.
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => setTab("materials")}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                            >
                              View Materials & Plan →
                            </button>
                            <button
                              type="button"
                              onClick={() => setTab("assistant")}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/25"
                            >
                              Tweak in Ideas →
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between border-t border-craft-border pt-2">
                        <button
                          type="button"
                          disabled={activeStepIdx === 0}
                          onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
                          className="inline-flex items-center gap-1 rounded-lg border border-craft-border px-2.5 py-1 text-[11px] text-slate-300 disabled:opacity-40"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                          Prev
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const keepExisting =
                              currentNodes.length > 0 &&
                              (keepExistingOnGuide || wantsCompositePlacement(guideGoal.trim(), currentNodes));
                            onApplyGuideStep(guidePlan, step, "all", keepExisting);
                            setCompletedSteps(guidePlan.steps.map((s) => s.stepNumber));
                          }}
                          className="text-[11px] font-semibold text-indigo-300 hover:underline"
                        >
                          Auto-Build All Steps
                        </button>

                        <button
                          type="button"
                          disabled={!hasNext}
                          onClick={() =>
                            setActiveStepIdx((i) => Math.min(guidePlan.steps.length - 1, i + 1))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-craft-border px-2.5 py-1 text-[11px] font-semibold text-slate-200 disabled:opacity-40"
                        >
                          Skip
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      ) : tab === "assistant" ? (
        <>
          {/* Optional Craft Details (collapsed by default for beginners) */}
          <div className="border-b border-craft-border bg-craft-bg/60 px-3 py-2">
            <button
              type="button"
              onClick={() => setShowFactors((v) => !v)}
              className="flex w-full items-center justify-between text-left text-[11px] font-medium text-slate-300 hover:text-white"
            >
              <span>
                {showFactors ? "Hide Optional Details" : "+ Optional Details (Occasion, Style, Intent)"}
              </span>
              <span className="text-[10px] text-indigo-300">
                {showFactors ? "Collapse" : "Expand"}
              </span>
            </button>
            {showFactors && (
              <div className="mt-2 space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={factors.occasion}
                    onChange={(e) => onFactorsChange({ ...factors, occasion: e.target.value })}
                    placeholder="Occasion / function"
                    aria-label="Occasion or function"
                    className="rounded-lg border border-craft-border bg-craft-card px-2.5 py-1 text-[11px] text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={factors.style}
                    onChange={(e) => onFactorsChange({ ...factors, style: e.target.value })}
                    placeholder="Craft style"
                    aria-label="Craft style"
                    className="rounded-lg border border-craft-border bg-craft-card px-2.5 py-1 text-[11px] text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={factors.intent}
                  onChange={(e) => onFactorsChange({ ...factors, intent: e.target.value })}
                  placeholder="Symbolic or decorative intent"
                  aria-label="Symbolic or decorative intent"
                  className="w-full rounded-lg border border-craft-border bg-craft-card px-2.5 py-1 text-[11px] text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Chat messages + Suggestion Cards */}
          <div className="flex-1 space-y-3 overflow-y-auto p-3">
            {messages.length === 0 && (
              <div className="rounded-xl border border-dashed border-craft-border bg-craft-card/50 p-3 text-xs text-slate-300">
                <p className="mb-1.5 font-medium text-indigo-300">
                  Beginner-Friendly Craft Idea Chat
                </p>
                <p className="mb-2.5 text-slate-400">
                  Tell the AI what you want to build with <strong>{material.name}</strong>, then click <strong>Accept & Build in 3D</strong> to place it on the canvas!
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Paper lily for a wedding",
                    "Pink paper butterfly decor",
                    "Ceramic mug with handle",
                    "Terracotta diya lamp",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => void requestSuggestion(sample)}
                      className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 text-[11px] text-indigo-200 hover:bg-indigo-500/20"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id} className="space-y-2">
                <div
                  className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "ml-6 border border-indigo-500/30 bg-indigo-600/20 text-indigo-100"
                      : "mr-2 border border-craft-border bg-craft-card text-slate-200"
                  }`}
                >
                  <div className="mb-0.5 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="font-semibold uppercase">
                      {msg.role === "user" ? "You" : "CraftBox-AI"}
                    </span>
                    {msg.source && (
                      <span className="rounded bg-craft-elevated px-1.5 py-0.5 text-[9px] text-purple-300">
                        {msg.source === "gemini" ? "Gemini" : "Craft Engine"}
                      </span>
                    )}
                  </div>
                  <p>{msg.content}</p>
                </div>

                {msg.suggestions?.map((card) => (
                  <div
                    key={card.id}
                    className={`rounded-xl border p-3 transition ${
                      card.status === "rejected"
                        ? "border-craft-border/50 bg-craft-bg/40 opacity-50"
                        : card.status === "accepted"
                          ? "border-emerald-500/50 bg-emerald-950/20"
                          : "border-indigo-500/40 bg-craft-card"
                    }`}
                  >
                    <div className="mb-1.5 flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300">
                          Rank #{card.rank}
                        </span>
                        <h4 className="mt-1 text-sm font-semibold text-white">{card.title}</h4>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                          card.status === "accepted"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : card.status === "edited"
                              ? "bg-amber-500/20 text-amber-300"
                              : card.status === "rejected"
                                ? "bg-rose-500/20 text-rose-300"
                                : "bg-slate-700/60 text-slate-300"
                        }`}
                      >
                        {card.status}
                      </span>
                    </div>

                    <p className="mb-2 text-xs text-slate-300">{card.summary}</p>
                    {card.editedNote && (
                      <p className="mb-2 rounded bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200">
                        Designer note: {card.editedNote}
                      </p>
                    )}

                    {/* Colors */}
                    <div className="mb-2 flex flex-wrap items-center gap-1.5">
                      {card.colors.map((c) => (
                        <span
                          key={c.name}
                          className="inline-flex items-center gap-1 rounded-md border border-craft-border bg-craft-bg px-1.5 py-0.5 text-[10px] text-slate-300"
                        >
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.hex }} />
                          {c.name}
                        </span>
                      ))}
                    </div>

                    <details className="mb-2.5 text-[11px] text-slate-300">
                      <summary className="cursor-pointer font-medium text-indigo-300 hover:text-indigo-200">
                        Steps ({card.steps.length}) & Materials ({card.materialList.length})
                      </summary>
                      <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-slate-300">
                        {card.steps.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    </details>

                    {editingCardId === card.id && (
                      <div className="mb-2.5 space-y-2 rounded-lg border border-amber-500/30 bg-craft-bg p-2.5">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Edit suggestion title..."
                          className="w-full rounded-lg border border-craft-border bg-craft-card px-2 py-1 text-xs text-white focus:border-indigo-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder="Designer note / modification..."
                          className="w-full rounded-lg border border-craft-border bg-craft-card px-2 py-1 text-xs text-white focus:border-indigo-500 focus:outline-none"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                            <span>Shade:</span>
                            <input
                              type="color"
                              value={editColor || card.colors[0]?.hex || material.defaultColor}
                              onChange={(e) => setEditColor(e.target.value)}
                              className="h-6 w-8 cursor-pointer rounded border border-craft-border bg-transparent"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              updateCardStatus(msg.id, card.id, "edited", {
                                title: editTitle,
                                note: editNote || "Custom designer edit",
                                colorHex: editColor,
                                applyAfterEdit: true,
                                applyMode:
                                  currentNodes.length > 0 &&
                                  !card.id.startsWith("mod-") &&
                                  wantsCompositePlacement(lastPrompt, currentNodes)
                                    ? "append"
                                    : "replace",
                              });
                              setEditingCardId(null);
                            }}
                            className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-500"
                          >
                            Save & Apply
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      {currentNodes.length > 0 && !card.id.startsWith("mod-") ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              updateCardStatus(msg.id, card.id, "accepted", { applyMode: "append" })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                          >
                            <Check className="h-3 w-3" />
                            + Add onto Current 3D
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateCardStatus(msg.id, card.id, "accepted", { applyMode: "replace" })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2 py-1 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/25"
                          >
                            Replace Scene
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            updateCardStatus(msg.id, card.id, "accepted", {
                              applyMode: wantsCompositePlacement(lastPrompt, currentNodes) && !card.id.startsWith("mod-")
                                ? "append"
                                : "replace",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                        >
                          <Check className="h-3 w-3" />
                          Accept & Build in 3D
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (editingCardId === card.id) {
                            setEditingCardId(null);
                          } else {
                            setEditingCardId(card.id);
                            setEditTitle(card.title);
                            setEditNote(card.editedNote || "");
                            setEditColor(card.colors[0]?.hex || material.defaultColor);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20"
                      >
                        <Pencil className="h-3 w-3" />
                        Customize
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCardStatus(msg.id, card.id, "rejected")}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                      >
                        <X className="h-3 w-3" />
                        Skip
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nextSeed = variationSeed + 1;
                          setVariationSeed(nextSeed);
                          void requestSuggestion(lastPrompt, 1);
                        }}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-craft-border bg-craft-elevated px-2 py-1 text-[11px] text-slate-300 hover:text-white"
                      >
                        <RefreshCw className="h-3 w-3" />
                        More Ideas
                      </button>
                    </div>

                    {(card.status === "accepted" || card.status === "edited") && (
                      <div className="mt-2.5 space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-[11px] text-emerald-100">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-emerald-300">
                            Now in your 3D Viewport!
                          </span>
                          <button
                            type="button"
                            onClick={() => setTab("materials")}
                            className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-500"
                          >
                            View Making Plan →
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {["Make it bigger", "Add handle or stem", "Change to pink", "Open petals"].map(
                            (tweak) => (
                              <button
                                key={tweak}
                                type="button"
                                disabled={loading}
                                onClick={() => void requestModification(tweak)}
                                className="rounded-md border border-purple-500/40 bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-medium text-purple-200 hover:bg-purple-500/30 disabled:opacity-50"
                              >
                                + {tweak}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}

            {loading && (
              <div className="rounded-xl border border-indigo-500/30 bg-craft-card p-3 text-xs text-indigo-200">
                <div className="mb-1 flex items-center gap-2 font-medium">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                  CraftBox-AI is designing...
                </div>
                {streamingText && <p className="text-slate-300">{streamingText}</p>}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}
          </div>

          {/* Prompt + Modify Inputs */}
          <div className="space-y-2 border-t border-craft-border bg-craft-bg/80 p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = prompt;
                setPrompt("");
                void requestSuggestion(val);
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={`Ask for ${material.slug} craft (e.g. rose, mug, owl)...`}
                className="flex-1 rounded-xl border border-craft-border bg-craft-card px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !prompt.trim()}
                aria-label="Send AI idea prompt"
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>

            <form onSubmit={handleModifyDesign} className="flex gap-1.5">
              <input
                type="text"
                value={modifyPrompt}
                onChange={(e) => setModifyPrompt(e.target.value)}
                placeholder="Modify 3D (open petals, pink, add handle)..."
                className="flex-1 rounded-xl border border-purple-500/30 bg-craft-card px-3 py-1.5 text-[11px] text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !modifyPrompt.trim()}
                className="inline-flex items-center gap-1 rounded-xl border border-purple-500/40 bg-purple-600/25 px-2.5 py-1.5 text-[11px] font-semibold text-purple-200 hover:bg-purple-600/40 disabled:opacity-50"
              >
                <Wand2 className="h-3 w-3" />
                Modify
              </button>
            </form>
          </div>
        </>
      ) : (
        /* Material List & Step-by-Step Craft Plan Tab */
        <div className="flex-1 space-y-4 overflow-y-auto p-3 text-xs">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-amber-200">
            <div className="mb-1 flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              Curing & Physical Constraints
            </div>
            <p className="text-[11px] leading-relaxed text-amber-100/90">{material.dryingConstraints}</p>
          </div>

          <div>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-300">
              <Layers className="h-3.5 w-3.5 text-indigo-400" />
              Required Materials ({materialList.length})
            </h4>
            {materialList.length === 0 ? (
              <p className="rounded-xl border border-dashed border-craft-border p-3 text-slate-400">
                Apply an AI suggestion or select a starter template below to populate your material bill.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {materialList.map((m, idx) => (
                  <li
                    key={idx}
                    className="flex items-start justify-between rounded-xl border border-craft-border bg-craft-card px-3 py-2"
                  >
                    <div>
                      <p className="font-medium text-white">{m.item}</p>
                      {m.notes && <p className="text-[11px] text-slate-400">{m.notes}</p>}
                    </div>
                    <span className="ml-2 shrink-0 rounded-md bg-indigo-500/20 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                      {m.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
              Making Steps ({steps.length})
            </h4>
            {steps.length === 0 ? (
              <p className="text-slate-400">No steps yet — generate an AI craft concept to get instructions.</p>
            ) : (
              <ol className="space-y-1.5">
                {steps.map((s, i) => (
                  <li key={i} className="flex gap-2 rounded-xl border border-craft-border bg-craft-card p-2.5 text-slate-200">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600/30 text-[10px] font-bold text-indigo-300">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{s}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
