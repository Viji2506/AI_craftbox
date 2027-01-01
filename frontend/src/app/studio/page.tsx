"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as THREE from "three";
import {
  MousePointer2,
  Move,
  RotateCw,
  Maximize2,
  Paintbrush,
  Scissors,
  Type,
  Shapes,
  Ruler,
  FilePlus2,
  Save,
  Download,
  Undo2,
  Redo2,
  Eye,
  EyeOff,
  GitCompare,
  Sparkles,
  LayoutDashboard,
  HelpCircle,
  Trash2,
  Copy,
  Layers,
  CheckCircle2,
  Loader2,
  ChevronDown,
  SlidersHorizontal,
  Grid3X3,
  Magnet,
  FlipHorizontal2,
  ArrowDownToLine,
  Orbit,
} from "lucide-react";
import type { CameraPresetCommand } from "@/components/studio/CraftViewport";
import {
  AISuggestionCard,
  ChatMessage,
  GuidedBuildPlan,
  GuidedBuildStep,
  MaterialDTO,
  MaterialItemNeed,
  MaterialSlug,
  ProjectDTO,
  ProjectVersion,
  SceneData,
  SceneNode,
  ShapeKind,
  StructuredCraftFactors,
  ToolMode,
} from "@/types/craft";
import { apiJson } from "@/lib/api-client";
import { READY_TEMPLATES, SEED_MATERIALS } from "@/lib/seed-data";
import { useAuth } from "@/components/AuthProvider";
import { useTheme, ThemeToggle } from "@/components/ThemeProvider";
import { AuthModal } from "@/components/AuthModal";
import { UserProfileMenu } from "@/components/UserProfileMenu";
import { AIAssistantPanel } from "@/components/studio/AIAssistantPanel";
import { VersionCompareModal } from "@/components/studio/VersionCompareModal";
import { OnboardingTour } from "@/components/studio/OnboardingTour";
import {
  captureCompressedThumbnail,
  exportCraftPlanPdf,
  exportGlbModel,
  exportPngScreenshot,
} from "@/lib/export-utils";

const CraftViewport = dynamic(
  () => import("@/components/studio/CraftViewport").then((m) => m.CraftViewport),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center rounded-2xl border border-craft-border bg-craft-bg text-sm text-slate-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
        Initializing 3D PBR Studio...
      </div>
    ),
  }
);

const LEFT_TOOLS: { id: ToolMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "select", label: "Select", icon: MousePointer2 },
  { id: "move", label: "Move", icon: Move },
  { id: "rotate", label: "Rotate", icon: RotateCw },
  { id: "scale", label: "Scale", icon: Maximize2 },
  { id: "paint", label: "Paint", icon: Paintbrush },
  { id: "cut", label: "Cut", icon: Scissors },
  { id: "text", label: "Text", icon: Type },
  { id: "shape", label: "Shape", icon: Shapes },
  { id: "measure", label: "Measure", icon: Ruler },
];

const SHAPE_LABELS: Record<ShapeKind, string> = {
  sphere: "Sphere",
  cylinder: "Cylinder",
  cone: "Cone",
  box: "Box",
  torus: "Torus Ring",
  extrusion: "Extruded Star",
  petal: "Craft Petal",
  leaf: "Tapered Leaf",
  stem: "Curved Stem",
  vase: "Amphora Vase",
  pot: "Coiled Pot",
  bowl: "Sculpted Bowl",
  lantern: "Pleated Lantern",
  "paper-fold": "Origami Fold",
};

function isPrimaryCraftPart(node: SceneNode): boolean {
  const name = node.name.toLowerCase();
  return (
    node.kind !== "stem" &&
    node.kind !== "leaf" &&
    !name.includes("stamen") &&
    !name.includes("anther") &&
    !name.includes("flame") &&
    !name.includes("wick")
  );
}

function StudioInner() {
  const searchParams = useSearchParams();
  const projectParam = searchParams.get("project");
  const templateParam = searchParams.get("template");
  const materialParam = searchParams.get("material") as MaterialSlug | null;

  const { user, updatePreferences } = useAuth();
  const { theme } = useTheme();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [materials, setMaterials] = useState<MaterialDTO[]>(() =>
    SEED_MATERIALS.map((m, i) => ({ ...m, id: `seed-${i}` }))
  );
  const [materialSlug, setMaterialSlug] = useState<MaterialSlug>(
    materialParam && ["paper", "clay", "terracotta", "fabric", "mixed-media"].includes(materialParam)
      ? materialParam
      : "paper"
  );

  const initialTemplate = useMemo(
    () =>
      READY_TEMPLATES.find((t) => t.id === templateParam) ??
      READY_TEMPLATES[0],
    [templateParam]
  );

  const [projectId, setProjectId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState(initialTemplate.name);
  const [scene, setScene] = useState<SceneData>(initialTemplate.scene);
  const [undoStack, setUndoStack] = useState<SceneData[]>([]);
  const [redoStack, setRedoStack] = useState<SceneData[]>([]);
  const [versions, setVersions] = useState<ProjectVersion[]>([
    {
      id: "v1-init",
      label: "v1 Initial Template",
      timestamp: new Date().toISOString(),
      scene: initialTemplate.scene,
      materialSlug: initialTemplate.materialSlug,
      note: "Initial template loaded",
    },
  ]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [factors, setFactors] = useState<StructuredCraftFactors>({
    material: initialTemplate.materialSlug,
    occasion: initialTemplate.occasion,
    style: initialTemplate.style,
    intent: initialTemplate.intent,
  });
  const [materialList, setMaterialList] = useState<MaterialItemNeed[]>(initialTemplate.materialList);
  const [steps, setSteps] = useState<string[]>(initialTemplate.steps);

  const [activeTool, setActiveTool] = useState<ToolMode>("select");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    () =>
      initialTemplate.scene.nodes.find(isPrimaryCraftPart)?.id ??
      initialTemplate.scene.nodes[0]?.id ??
      null
  );
  const [paintColor, setPaintColor] = useState("#f8f4ec");
  const [colorScope, setColorScope] = useState<"all" | "selected">("all");
  const [measureIds, setMeasureIds] = useState<[string | null, string | null]>([null, null]);
  const [previewMode, setPreviewMode] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(true);
  const [labelDraft, setLabelDraft] = useState("");
  const [keepCutActive, setKeepCutActive] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetCommand | null>(null);
  const [activeGuidePlanId, setActiveGuidePlanId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusToast, setStatusToast] = useState("");

  const viewportRefs = useRef<{ canvas: HTMLCanvasElement | null; group: THREE.Group | null }>({
    canvas: null,
    group: null,
  });

  const activeMaterial = useMemo(
    () => materials.find((m) => m.slug === materialSlug) ?? materials[0],
    [materials, materialSlug]
  );

  const selectedNode = useMemo(
    () => scene.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [scene.nodes, selectedNodeId]
  );

  function showToast(msg: string) {
    setStatusToast(msg);
    setTimeout(() => setStatusToast((prev) => (prev === msg ? "" : prev)), 3200);
  }

  // Load materials from backend DB
  useEffect(() => {
    void apiJson<{ materials?: MaterialDTO[] }>("/api/materials").then((res) => {
      if (res.ok && res.data?.materials?.length) {
        setMaterials(res.data.materials);
      }
    });
  }, []);

  // Open onboarding tour once if user hasn't completed it
  useEffect(() => {
    if (user && !user.preferences.tourCompleted) {
      const timer = setTimeout(() => setTourOpen(true), 800);
      return () => clearTimeout(timer);
    }
  }, [user]);

  // Load existing project from DB if ?project=ID
  useEffect(() => {
    if (!projectParam) return;
    void apiJson<{ project?: ProjectDTO }>(`/api/projects/${projectParam}`).then((res) => {
      const p = res.ok ? res.data?.project : undefined;
      if (!p) return;
      setProjectId(p.id);
      setTitle(p.title);
      setMaterialSlug(p.materialSlug);
      setScene(p.scene);
      setMessages(p.chatHistory);
      setMaterialList(p.materialList);
      setSteps(p.steps);
      setVersions(p.versions);
      setFactors({
        material: p.materialSlug,
        occasion: p.occasion,
        style: p.style,
        intent: p.intent,
      });
      setSelectedNodeId(p.scene.nodes[0]?.id ?? null);
    });
  }, [projectParam]);

  // Sync paint color when material changes
  useEffect(() => {
    setPaintColor(activeMaterial.defaultColor);
    setFactors((prev) => ({ ...prev, material: materialSlug }));
  }, [activeMaterial.defaultColor, materialSlug]);

  const commitScene = useCallback(
    (updater: (prev: SceneData) => SceneData) => {
      setScene((prev) => {
        setUndoStack((u) => [...u.slice(-24), prev]);
        setRedoStack([]);
        return updater(prev);
      });
    },
    []
  );

  function handleUndo() {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, scene]);
    setScene(previous);
    showToast("Undid last change");
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, scene]);
    setScene(next);
    showToast("Redid change");
  }

  function handleMaterialSwap(nextSlug: MaterialSlug) {
    setMaterialSlug(nextSlug);
    const nextMat = materials.find((m) => m.slug === nextSlug);
    const nextDefault = nextMat?.defaultColor ?? "#d9d4cb";
    const nextAccent = nextMat?.availableColors[1]?.hex ?? nextDefault;
    setPaintColor(nextDefault);

    commitScene((prev) => {
      const hasPrimary = prev.nodes.some(isPrimaryCraftPart);
      return {
        ...prev,
        nodes: prev.nodes.map((n, idx) => ({
          ...n,
          materialOverride: undefined,
          color:
            !hasPrimary || isPrimaryCraftPart(n)
              ? idx % 3 === 2
                ? nextAccent
                : nextDefault
              : n.color,
        })),
      };
    });
    showToast(`Material swapped to ${nextMat?.name ?? nextSlug}`);
  }

  function handleApplyColor(hex: string) {
    setPaintColor(hex);
    if (colorScope === "selected" && selectedNodeId) {
      handleUpdateNode(selectedNodeId, { color: hex });
      return;
    }
    commitScene((prev) => {
      const hasPrimary = prev.nodes.some(isPrimaryCraftPart);
      return {
        ...prev,
        nodes: prev.nodes.map((n) =>
          !hasPrimary || isPrimaryCraftPart(n) ? { ...n, color: hex } : n
        ),
      };
    });
  }

  function handleAddShape(kind: ShapeKind) {
    const newId = `shape-${Date.now().toString(36)}`;
    const newNode: SceneNode = {
      id: newId,
      name: SHAPE_LABELS[kind],
      kind,
      position: [
        Number(((Math.random() - 0.5) * 0.6).toFixed(2)),
        0,
        Number(((Math.random() - 0.5) * 0.6).toFixed(2)),
      ],
      rotation: [0, 0, 0],
      scale: kind === "stem" ? [0.12, 1.5, 0.12] : [0.8, 0.8, 0.8],
      color: paintColor || activeMaterial.defaultColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    };
    commitScene((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setSelectedNodeId(newId);
    setActiveTool("select");
  }

  function handleUpdateNode(id: string, patch: Partial<SceneNode>) {
    commitScene((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    }));
  }

  function handleDeleteSelected() {
    if (!selectedNodeId) return;
    commitScene((prev) => ({
      ...prev,
      nodes: prev.nodes.filter((n) => n.id !== selectedNodeId),
    }));
    setSelectedNodeId(null);
  }

  function handleDuplicateSelected() {
    if (!selectedNode) return;
    const copyId = `copy-${Date.now().toString(36)}`;
    const copy: SceneNode = {
      ...selectedNode,
      id: copyId,
      name: `${selectedNode.name} Copy`,
      position: [selectedNode.position[0] + 0.35, selectedNode.position[1], selectedNode.position[2] + 0.25],
      deformation: { ...selectedNode.deformation },
    };
    commitScene((prev) => ({ ...prev, nodes: [...prev.nodes, copy] }));
    setSelectedNodeId(copyId);
  }

  function handleGroupAll() {
    const groupId = `grp-${Date.now().toString(36)}`;
    commitScene((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => ({ ...n, groupId })),
    }));
    showToast(`Combined ${scene.nodes.length} parts into group`);
  }

  function handleRadialArray(count = 6) {
    if (!selectedNode) return;
    const baseAngle = Math.atan2(selectedNode.position[0], selectedNode.position[2]);
    const radius = Math.hypot(selectedNode.position[0], selectedNode.position[2]);
    const copies: SceneNode[] = [];
    for (let i = 1; i < count; i++) {
      const offset = (i * Math.PI * 2) / count;
      const angle = baseAngle + offset;
      copies.push({
        ...selectedNode,
        id: `rad-${Date.now().toString(36)}-${i}`,
        name: `${selectedNode.name} #${i + 1}`,
        position: [
          Number((Math.sin(angle) * radius).toFixed(3)),
          selectedNode.position[1],
          Number((Math.cos(angle) * radius).toFixed(3)),
        ],
        rotation: [
          selectedNode.rotation[0],
          Number((selectedNode.rotation[1] + offset).toFixed(3)),
          selectedNode.rotation[2],
        ],
        deformation: { ...selectedNode.deformation },
      });
    }
    commitScene((prev) => ({ ...prev, nodes: [...prev.nodes, ...copies] }));
    showToast(`Created ${count}-part radial symmetry`);
  }

  function handleMirrorSelected() {
    if (!selectedNode) return;
    const mirrorId = `mir-${Date.now().toString(36)}`;
    const mirror: SceneNode = {
      ...selectedNode,
      id: mirrorId,
      name: `${selectedNode.name} Mirror`,
      position: [
        Number((-selectedNode.position[0]).toFixed(3)),
        selectedNode.position[1],
        selectedNode.position[2],
      ],
      rotation: [
        selectedNode.rotation[0],
        Number((-selectedNode.rotation[1]).toFixed(3)),
        Number((-selectedNode.rotation[2]).toFixed(3)),
      ],
      deformation: { ...selectedNode.deformation },
    };
    commitScene((prev) => ({ ...prev, nodes: [...prev.nodes, mirror] }));
    setSelectedNodeId(mirrorId);
    showToast("Mirrored part across X axis");
  }

  function handleGroundSelected() {
    if (!selectedNode) return;
    handleUpdateNode(selectedNode.id, {
      position: [selectedNode.position[0], 0, selectedNode.position[2]],
    });
    showToast("Grounded part to table center Y=0");
  }

  function setCameraView(pos: [number, number, number], target: [number, number, number] = [0, 0, 0]) {
    setCameraPreset((prev) => ({ pos, target, seq: (prev?.seq ?? 0) + 1 }));
  }

  function mergeNodesOntoScene(existingNodes: SceneNode[], incomingNodes: SceneNode[]): SceneNode[] {
    const stampPrefix = Date.now().toString(36);
    if (existingNodes.length === 0) {
      return incomingNodes.map((n, idx) => ({ ...n, id: `${n.id}-${stampPrefix}-${idx}` }));
    }

    const vessel = existingNodes.find(
      (n) => n.kind === "vase" || n.kind === "pot" || n.kind === "bowl"
    );
    const hasVessel = Boolean(vessel);
    const topY = vessel
      ? vessel.position[1] +
        (vessel.kind === "vase" ? 0.72 : vessel.kind === "pot" ? 0.65 : 0.35) * vessel.scale[1]
      : existingNodes.reduce((acc, n) => Math.max(acc, n.position[1] + 0.45 * n.scale[1]), 0);

    const incomingHasVessel = incomingNodes.some(
      (n) => n.kind === "vase" || n.kind === "pot" || n.kind === "bowl"
    );
    const nonStemIncoming = incomingNodes.filter((n) => n.kind !== "stem");
    const refNodes = nonStemIncoming.length > 0 ? nonStemIncoming : incomingNodes;
    const minMainY = refNodes.reduce((min, n) => Math.min(min, n.position[1]), Infinity);

    const needsAnchor = !incomingHasVessel && minMainY < topY - 0.05;
    const scaleMult = needsAnchor ? (hasVessel ? 0.78 : 0.85) : 1;
    const yOffset = needsAnchor ? topY + (hasVessel ? 0.28 : 0.35) : 0;

    const placed = incomingNodes.map((n, idx) => ({
      ...n,
      id: `${n.id}-${stampPrefix}-${idx}`,
      position: [
        Number((n.position[0] * scaleMult).toFixed(3)),
        Number((n.position[1] * scaleMult + yOffset).toFixed(3)),
        Number((n.position[2] * scaleMult).toFixed(3)),
      ] as [number, number, number],
      scale: [
        Number((n.scale[0] * scaleMult).toFixed(3)),
        Number((n.scale[1] * scaleMult).toFixed(3)),
        Number((n.scale[2] * scaleMult).toFixed(3)),
      ] as [number, number, number],
    }));

    return [...existingNodes, ...placed];
  }

  function handleApplyGuideStep(
    plan: GuidedBuildPlan,
    step: GuidedBuildStep,
    mode: "append" | "all",
    keepExisting = false
  ) {
    const rawNodes =
      mode === "all" ? plan.steps.flatMap((s) => s.nodesToAdd) : step.nodesToAdd;
    const stamp = Date.now().toString(36);
    const stamped = rawNodes.map((n, idx) => ({
      ...n,
      id: `${n.id}-${stamp}-${idx}`,
    }));

    const isFreshPlanStart =
      mode === "all" || plan.id !== activeGuidePlanId || step.stepNumber === 1;

    commitScene((prev) => ({
      ...prev,
      nodes:
        isFreshPlanStart && !keepExisting
          ? stamped
          : isFreshPlanStart && keepExisting
            ? mergeNodesOntoScene(prev.nodes, rawNodes)
            : [...prev.nodes, ...stamped],
    }));

    setActiveGuidePlanId(plan.id);
    if (!keepExisting) {
      setMaterialSlug(plan.materialSlug);
      setTitle(plan.projectTitle);
      setMaterialList(plan.materialList);
      setSteps(plan.steps.map((s) => `${s.title}: ${s.instruction}`));
    } else {
      setMaterialList((prev) => [...prev, ...plan.materialList]);
      setSteps((prev) => [...prev, ...plan.steps.map((s) => `${s.title}: ${s.instruction}`)]);
    }
    const focusNode = stamped.find(isPrimaryCraftPart) ?? stamped[0];
    if (focusNode) {
      setSelectedNodeId(focusNode.id);
      setPaintColor(focusNode.color);
    }
    showToast(
      mode === "all"
        ? `${keepExisting ? "Added" : "Built"} all ${plan.steps.length} guided steps in 3D`
        : isFreshPlanStart
          ? `${keepExisting ? "Added" : "Started"} Step ${step.stepNumber}: ${step.title}`
          : `Added Step ${step.stepNumber}: ${step.title}`
    );
  }

  function handleSelectTool(nextTool: ToolMode) {
    // Clean up transient overlays from the previous tool
    if (activeTool === "cut" && nextTool !== "cut" && !keepCutActive) {
      setScene((prev) => (prev.crossSection ? { ...prev, crossSection: false } : prev));
    }
    if (activeTool === "measure" && nextTool !== "measure") {
      setMeasureIds([null, null]);
    }

    setActiveTool(nextTool);

    if (nextTool === "cut") {
      setScene((prev) => ({ ...prev, crossSection: true }));
      return;
    }

    if (nextTool === "move" || nextTool === "rotate" || nextTool === "scale" || nextTool === "text") {
      const currentValid =
        selectedNodeId && scene.nodes.some((n) => n.id === selectedNodeId && n.visible);
      const targetNode = currentValid
        ? scene.nodes.find((n) => n.id === selectedNodeId)
        : scene.nodes.find((n) => n.visible && isPrimaryCraftPart(n)) ??
          scene.nodes.find((n) => n.visible);
      if (targetNode) {
        setSelectedNodeId(targetNode.id);
        if (nextTool === "text") {
          setLabelDraft(targetNode.textLabel ?? "");
        }
      } else if (nextTool === "text") {
        setLabelDraft("");
      }
    }
  }

  function handlePaintNode(id: string) {
    handleUpdateNode(id, { color: paintColor });
    setSelectedNodeId(id);
    showToast("Painted craft component");
  }

  function handleMeasurePick(id: string) {
    setMeasureIds((prev) => {
      if (!prev[0] || (prev[0] && prev[1])) return [id, null];
      return [prev[0], id];
    });
  }

  function handleApplySuggestion(card: AISuggestionCard, mode: "replace" | "append" = "replace") {
    const shouldAppend = mode === "append" && scene.nodes.length > 0;
    const nextNodes = shouldAppend
      ? mergeNodesOntoScene(scene.nodes, card.scenePatch)
      : card.scenePatch;
    const nextScene: SceneData = {
      ...scene,
      nodes: nextNodes,
    };
    commitScene(() => nextScene);
    if (!shouldAppend) {
      setMaterialSlug(card.materialSlug);
      setMaterialList(card.materialList);
      setSteps(card.steps);
      setTitle(card.title);
    } else {
      setMaterialList((prev) => [...prev, ...card.materialList]);
      setSteps((prev) => [...prev, ...card.steps]);
      if (title === "Untitled Craft") setTitle(card.title);
    }
    setActiveGuidePlanId(null);
    const primary = card.scenePatch.find(isPrimaryCraftPart) ?? card.scenePatch[0];
    const focusId = shouldAppend
      ? nextNodes.find((n) => n.name === primary?.name)?.id ?? nextNodes[nextNodes.length - 1]?.id ?? null
      : primary?.id ?? null;
    setSelectedNodeId(focusId);
    if (primary) {
      setPaintColor(primary.color);
    }

    const snap: ProjectVersion = {
      id: `ver-${Date.now()}`,
      label: `v${versions.length + 1} ${card.title.slice(0, 22)}`,
      timestamp: new Date().toISOString(),
      scene: nextScene,
      materialSlug: shouldAppend ? materialSlug : card.materialSlug,
      note: `${shouldAppend ? "Added onto existing model" : "Applied AI suggestion"} (${card.status})`,
    };
    setVersions((prev) => [...prev, snap]);
    showToast(
      shouldAppend
        ? `Added "${card.title}" onto your 3D model`
        : `Applied "${card.title}" to 3D viewport`
    );
  }

  function handleLoadTemplate(tplId: string) {
    const tpl = READY_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    commitScene(() => tpl.scene);
    setMaterialSlug(tpl.materialSlug);
    setTitle(tpl.name);
    setMaterialList(tpl.materialList);
    setSteps(tpl.steps);
    setFactors({
      material: tpl.materialSlug,
      occasion: tpl.occasion,
      style: tpl.style,
      intent: tpl.intent,
    });
    setSelectedNodeId(
      tpl.scene.nodes.find(isPrimaryCraftPart)?.id ?? tpl.scene.nodes[0]?.id ?? null
    );
    showToast(`Loaded "${tpl.name}" template`);
  }

  function handleNewFile() {
    const emptyScene: SceneData = {
      nodes: [],
      backgroundMode: "studio",
      crossSection: false,
      crossSectionY: 0.2,
      glazeEnabled: false,
      previewQuality: "high",
    };
    commitScene(() => emptyScene);
    setProjectId(undefined);
    setTitle("Untitled Craft Design");
    setMaterialList([]);
    setSteps([]);
    setSelectedNodeId(null);
    showToast("Started blank craft canvas");
  }

  async function handleSaveProject() {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setSaving(true);
    try {
      const thumb = captureCompressedThumbnail(viewportRefs.current.canvas) || "";
      const nextVersion: ProjectVersion = {
        id: `ver-${Date.now()}`,
        label: `v${versions.length + 1} Saved`,
        timestamp: new Date().toISOString(),
        scene,
        materialSlug,
        note: `Saved in Studio (${scene.nodes.length} parts)`,
      };
      const updatedVersions = [...versions, nextVersion];

      const payload = {
        title: title.trim() || "Untitled Craft Design",
        description: `${activeMaterial.name} design for ${factors.occasion || "custom craft"}`,
        materialSlug,
        occasion: factors.occasion,
        style: factors.style,
        intent: factors.intent,
        scene,
        chatHistory: messages,
        materialList,
        steps,
        versions: updatedVersions,
        thumbnailDataUrl: thumb,
      };

      const previousVersions = versions;
      setVersions(updatedVersions);

      const res = await apiJson<{ project: ProjectDTO }>(
        projectId ? `/api/projects/${projectId}` : "/api/projects",
        {
          method: projectId ? "PUT" : "POST",
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok || !res.data?.project) {
        setVersions(previousVersions);
        throw new Error(res.error || "Save failed");
      }

      setProjectId(res.data.project.id);
      showToast("Saved project & snapshot to database");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save project");
    } finally {
      setSaving(false);
    }
  }

  async function handleExport(format: "png" | "glb" | "pdf") {
    setExportMenuOpen(false);
    if (format === "png") {
      const ok = await exportPngScreenshot(viewportRefs.current.canvas, {
        projectId,
        title,
        materialSlug,
        steps,
        materialList,
        nodeCount: scene.nodes.length,
      });
      showToast(ok ? "Exported PNG screenshot" : "Canvas capture failed");
    } else if (format === "glb") {
      const ok = await exportGlbModel(viewportRefs.current.group, {
        projectId,
        title,
        materialSlug,
        steps,
        materialList,
        nodeCount: scene.nodes.length,
        canvas: viewportRefs.current.canvas,
      });
      showToast(ok ? "Exported GLB 3D model" : "GLB export failed");
    } else {
      await exportCraftPlanPdf(viewportRefs.current.canvas, {
        projectId,
        title,
        materialSlug,
        materialName: activeMaterial.name,
        dryingConstraints: activeMaterial.dryingConstraints,
        steps,
        materialList,
        nodeCount: scene.nodes.length,
      });
      showToast("Exported PDF Craft Plan");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-craft-bg text-slate-100 lg:h-screen lg:overflow-hidden">
      {/* Top Studio Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-craft-border bg-craft-panel px-3 py-2">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-md shadow-indigo-500/20"
          >
            <Sparkles className="h-3.5 w-3.5" />
            CraftBox-AI
          </Link>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Project title"
            className="w-40 rounded-lg border border-craft-border bg-craft-bg px-2.5 py-1 text-xs font-medium text-white focus:border-indigo-500 focus:outline-none sm:w-52"
          />

          <div className="hidden items-center gap-1 md:flex">
            <button
              type="button"
              onClick={handleNewFile}
              className="inline-flex items-center gap-1 rounded-lg border border-craft-border bg-craft-card px-2.5 py-1 text-xs text-slate-200 hover:border-indigo-500/60"
            >
              <FilePlus2 className="h-3.5 w-3.5 text-indigo-400" />
              New
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              title="Undo"
              className="rounded-lg border border-craft-border bg-craft-card p-1.5 text-slate-300 hover:text-white disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              title="Redo"
              className="rounded-lg border border-craft-border bg-craft-card p-1.5 text-slate-300 hover:text-white disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-craft-border bg-craft-card px-2.5 py-1 text-xs text-slate-200 hover:border-indigo-500/60"
          >
            <GitCompare className="h-3.5 w-3.5 text-purple-400" />
            <span className="hidden sm:inline">Versions</span> ({versions.length})
          </button>

          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              previewMode
                ? "bg-purple-600 text-white shadow-lg shadow-purple-600/30"
                : "border border-purple-500/40 bg-purple-500/15 text-purple-200 hover:bg-purple-500/25"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {previewMode ? "Exit Preview" : "Preview"}
          </button>

          <button
            type="button"
            onClick={handleSaveProject}
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1 rounded-lg border border-craft-border bg-craft-card px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-indigo-500/60"
            >
              <Download className="h-3.5 w-3.5 text-indigo-400" />
              Export
              <ChevronDown className="h-3 w-3" />
            </button>
            {exportMenuOpen && (
              <div className="absolute right-0 z-40 mt-1.5 w-48 rounded-xl border border-craft-border bg-craft-panel p-1.5 shadow-2xl">
                <button
                  type="button"
                  onClick={() => void handleExport("png")}
                  className="block w-full rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-indigo-600/20"
                >
                  PNG 3D Screenshot
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport("glb")}
                  className="block w-full rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-indigo-600/20"
                >
                  GLB 3D Model
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport("pdf")}
                  className="block w-full rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-indigo-600/20"
                >
                  PDF Craft Plan (Steps + Image)
                </button>
              </div>
            )}
          </div>

          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 rounded-lg border border-craft-border bg-craft-card px-2.5 py-1 text-xs text-slate-200 hover:text-white"
          >
            <LayoutDashboard className="h-3.5 w-3.5 text-indigo-400" />
            <span className="hidden md:inline">Dashboard</span>
          </Link>

          <button
            type="button"
            onClick={() => setTourOpen(true)}
            title="Guided Tour"
            className="rounded-lg border border-craft-border bg-craft-card p-1.5 text-slate-300 hover:text-white"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>

          <ThemeToggle compact />

          {user ? (
            <UserProfileMenu compact />
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="rounded-lg border border-indigo-500/50 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* Main 3-Column Studio Body */}
      <div className="flex flex-1 flex-col gap-2.5 p-2.5 lg:flex-row lg:overflow-hidden">
        {/* Left Vertical 9-Tool Bar + Material/Shape Drawer */}
        {!previewMode && (
          <div className="flex flex-col gap-2 lg:flex-row">
            {/* 9-Tool Strip */}
            <nav
              data-tour="toolbar"
              aria-label="3D Design Tools"
              className="flex flex-row gap-1 overflow-x-auto rounded-2xl border border-craft-border bg-craft-panel p-1.5 lg:flex-col lg:overflow-visible"
            >
              {LEFT_TOOLS.map((tool) => {
                const Icon = tool.icon;
                const active = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleSelectTool(tool.id)}
                    title={tool.label}
                    className={`flex shrink-0 flex-col items-center justify-center rounded-xl px-2.5 py-2 text-[10px] font-medium transition ${
                      active
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                        : "text-slate-400 hover:bg-craft-elevated hover:text-white"
                    }`}
                  >
                    <Icon className="mb-0.5 h-4 w-4" />
                    <span>{tool.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setMobileInspectorOpen((o) => !o)}
                className="ml-auto flex shrink-0 items-center gap-1 rounded-xl border border-craft-border px-2.5 py-2 text-[10px] text-slate-300 lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Inspector
              </button>
            </nav>

            {/* Left Material & Shape Inspector Drawer */}
            {mobileInspectorOpen && (
              <div
                data-tour="materials"
                className="flex w-full flex-col gap-3 overflow-y-auto rounded-2xl border border-craft-border bg-craft-panel p-3 lg:w-64"
              >
                {/* Material Selection Module */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Material Swap
                    </span>
                    {(materialSlug === "terracotta" || materialSlug === "clay") && (
                      <label className="flex cursor-pointer items-center gap-1 text-[11px] text-indigo-300">
                        <input
                          type="checkbox"
                          checked={scene.glazeEnabled}
                          onChange={(e) =>
                            commitScene((p) => ({ ...p, glazeEnabled: e.target.checked }))
                          }
                          className="accent-indigo-500"
                        />
                        Glaze
                      </label>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {materials.map((m) => (
                      <button
                        key={m.slug}
                        type="button"
                        onClick={() => handleMaterialSwap(m.slug)}
                        className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left text-xs font-medium transition ${
                          materialSlug === m.slug
                            ? "border-indigo-500 bg-indigo-600/20 text-white"
                            : "border-craft-border bg-craft-card text-slate-300 hover:border-slate-500"
                        }`}
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-white/20"
                          style={{ backgroundColor: m.defaultColor }}
                        />
                        <span className="truncate">{m.slug === "mixed-media" ? "Mixed" : m.slug}</span>
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[10px] leading-snug text-slate-400">
                    {activeMaterial.malleability.split(";")[0]}.
                  </p>
                </div>

                {/* Color Shades & Custom Picker */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Color ({activeMaterial.availableColors.length})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <div className="flex rounded-lg border border-craft-border bg-craft-bg p-0.5 text-[10px] font-medium">
                        <button
                          type="button"
                          onClick={() => setColorScope("all")}
                          className={`rounded-md px-1.5 py-0.5 transition ${
                            colorScope === "all"
                              ? "bg-indigo-600 text-white"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          All
                        </button>
                        <button
                          type="button"
                          onClick={() => setColorScope("selected")}
                          className={`rounded-md px-1.5 py-0.5 transition ${
                            colorScope === "selected"
                              ? "bg-indigo-600 text-white"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          Part
                        </button>
                      </div>
                      <label className="flex cursor-pointer items-center gap-1 text-[10px] text-indigo-300">
                        <input
                          type="color"
                          value={paintColor}
                          onChange={(e) => handleApplyColor(e.target.value)}
                          aria-label="Custom color shade picker"
                          className="h-5 w-6 cursor-pointer rounded border border-craft-border bg-transparent"
                        />
                      </label>
                    </div>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {activeMaterial.availableColors.map((c) => (
                      <button
                        key={`${c.name}-${c.hex}`}
                        type="button"
                        title={c.name}
                        onClick={() => handleApplyColor(c.hex)}
                        className={`h-6 w-full rounded-lg border-2 transition ${
                          paintColor === c.hex
                            ? "scale-105 border-indigo-500 ring-2 ring-indigo-500/60 shadow"
                            : "border-white/20 hover:scale-105"
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                  <p className="mt-1 truncate text-[10px] text-slate-400">
                    {colorScope === "selected" && selectedNode
                      ? `Part: ${selectedNode.name}`
                      : "Target: All primary parts"}{" "}
                    · {activeMaterial.availableColors.find((c) => c.hex === paintColor)?.name || paintColor}
                  </p>
                </div>

                {/* Material-Filtered Shapes */}
                <div
                  className={
                    activeTool === "shape"
                      ? "rounded-xl border border-indigo-500/50 bg-indigo-500/10 p-2"
                      : ""
                  }
                >
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Compatible Shapes ({activeMaterial.compatibleShapes.length})
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {activeMaterial.compatibleShapes.map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => handleAddShape(kind)}
                        className="rounded-lg border border-craft-border bg-craft-card px-2 py-1.5 text-left text-[11px] text-slate-200 hover:border-indigo-500/60 hover:bg-craft-elevated"
                      >
                        + {SHAPE_LABELS[kind]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Contextual Tool Controls */}
                {scene.crossSection && (
                  <div className="space-y-1.5 rounded-xl border border-purple-500/40 bg-purple-950/20 p-2.5">
                    <div className="flex items-center justify-between text-[11px] text-purple-200">
                      <span>Section Cut Plane Y</span>
                      <span>{scene.crossSectionY.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={-1.2}
                      max={1.2}
                      step={0.05}
                      value={scene.crossSectionY}
                      onChange={(e) =>
                        setScene((p) => ({ ...p, crossSectionY: Number(e.target.value) }))
                      }
                      className="w-full accent-purple-500"
                    />
                    <div className="flex items-center justify-between pt-0.5 text-[10px]">
                      <label className="flex cursor-pointer items-center gap-1 text-slate-300">
                        <input
                          type="checkbox"
                          checked={keepCutActive}
                          onChange={(e) => setKeepCutActive(e.target.checked)}
                          className="accent-purple-500"
                        />
                        Keep cut on tool switch
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setKeepCutActive(false);
                          setScene((p) => ({ ...p, crossSection: false }));
                          if (activeTool === "cut") setActiveTool("select");
                        }}
                        className="font-semibold text-purple-300 hover:underline"
                      >
                        Close Cut
                      </button>
                    </div>
                  </div>
                )}

                {activeTool === "text" && (
                  <div className="space-y-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 p-2.5 text-[11px]">
                    <p className="font-semibold text-indigo-300">3D Text Callout</p>
                    {selectedNode ? (
                      <div className="flex gap-1">
                        <input
                          type="text"
                          value={labelDraft}
                          onChange={(e) => setLabelDraft(e.target.value)}
                          placeholder={`Label for ${selectedNode.name}...`}
                          className="min-w-0 flex-1 rounded border border-craft-border bg-craft-bg px-2 py-1 text-[11px] text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            handleUpdateNode(selectedNode.id, {
                              textLabel: labelDraft.trim() || undefined,
                            });
                            setLabelDraft("");
                            showToast("Updated 3D callout label");
                          }}
                          className="rounded bg-indigo-600 px-2 py-1 text-[10px] font-semibold text-white"
                        >
                          Tag
                        </button>
                      </div>
                    ) : (
                      <p className="text-slate-400">Click any 3D part to attach a text label.</p>
                    )}
                  </div>
                )}

                {activeTool === "paint" && (
                  <div className="space-y-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 p-2.5 text-[11px]">
                    <p className="font-semibold text-indigo-300">Paint Brush Active</p>
                    <p className="text-slate-300">
                      Click any 3D part in the viewport to paint it with the active shade.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setColorScope("all");
                        handleApplyColor(paintColor);
                        showToast("Painted all primary parts");
                      }}
                      className="w-full rounded-lg bg-indigo-600 py-1 text-[10px] font-semibold text-white hover:bg-indigo-500"
                    >
                      Paint Entire Craft
                    </button>
                  </div>
                )}

                {activeTool === "measure" && (
                  <div className="rounded-xl border border-sky-500/40 bg-sky-950/20 p-2.5 text-[11px] text-sky-200">
                    Click two 3D parts in the viewport to measure distance ({user?.preferences.units ?? "cm"}).
                    {measureIds[0] && (
                      <button
                        type="button"
                        onClick={() => setMeasureIds([null, null])}
                        className="mt-1.5 block text-sky-400 underline"
                      >
                        Clear measurement
                      </button>
                    )}
                  </div>
                )}

                {/* Selected Part Transform, Deformation & Symmetry Controls */}
                {selectedNode && (
                  <div className="space-y-2 rounded-xl border border-craft-border bg-craft-card p-2.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-semibold text-white">
                        {selectedNode.name}
                      </span>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={handleDuplicateSelected}
                          title="Duplicate part"
                          className="rounded p-1 text-slate-400 hover:bg-craft-elevated hover:text-white"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteSelected}
                          title="Delete part"
                          className="rounded p-1 text-rose-400 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Numeric XYZ Position / Rotation / Scale */}
                    <div className="space-y-1.5 border-t border-craft-border/60 pt-1.5">
                      <div className="grid grid-cols-4 items-center gap-1 text-[10px]">
                        <span className="font-medium text-slate-400">Pos</span>
                        {([0, 1, 2] as const).map((axis) => (
                          <input
                            key={axis}
                            type="number"
                            step={0.1}
                            value={Number(selectedNode.position[axis].toFixed(2))}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (Number.isNaN(val)) return;
                              const next = [...selectedNode.position] as [number, number, number];
                              next[axis] = val;
                              handleUpdateNode(selectedNode.id, { position: next });
                            }}
                            aria-label={`Pos ${["X", "Y", "Z"][axis]}`}
                            className="w-full rounded border border-craft-border bg-craft-bg px-1 py-0.5 text-center text-[10px] text-white"
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-4 items-center gap-1 text-[10px]">
                        <span className="font-medium text-slate-400">Rot°</span>
                        {([0, 1, 2] as const).map((axis) => (
                          <input
                            key={axis}
                            type="number"
                            step={5}
                            value={Math.round((selectedNode.rotation[axis] * 180) / Math.PI)}
                            onChange={(e) => {
                              const deg = Number(e.target.value);
                              if (Number.isNaN(deg)) return;
                              const next = [...selectedNode.rotation] as [number, number, number];
                              next[axis] = Number(((deg * Math.PI) / 180).toFixed(4));
                              handleUpdateNode(selectedNode.id, { rotation: next });
                            }}
                            aria-label={`Rotation ${["X", "Y", "Z"][axis]} degrees`}
                            className="w-full rounded border border-craft-border bg-craft-bg px-1 py-0.5 text-center text-[10px] text-white"
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-4 items-center gap-1 text-[10px]">
                        <span className="font-medium text-slate-400">Scale</span>
                        {([0, 1, 2] as const).map((axis) => (
                          <input
                            key={axis}
                            type="number"
                            step={0.05}
                            value={Number(selectedNode.scale[axis].toFixed(2))}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (Number.isNaN(val)) return;
                              const next = [...selectedNode.scale] as [number, number, number];
                              next[axis] = Math.max(0.05, val);
                              handleUpdateNode(selectedNode.id, { scale: next });
                            }}
                            aria-label={`Scale ${["X", "Y", "Z"][axis]}`}
                            className="w-full rounded border border-craft-border bg-craft-bg px-1 py-0.5 text-center text-[10px] text-white"
                          />
                        ))}
                      </div>
                    </div>

                    {(["bend", "taper", "twist"] as const).map((param) => (
                      <label key={param} className="block text-[10px] text-slate-300">
                        <div className="flex justify-between capitalize">
                          <span>{param}</span>
                          <span>{selectedNode.deformation[param].toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={param === "taper" ? -0.5 : param === "twist" ? -2 : -1}
                          max={param === "taper" ? 0.8 : param === "twist" ? 2 : 1}
                          step={0.05}
                          value={selectedNode.deformation[param]}
                          onChange={(e) =>
                            handleUpdateNode(selectedNode.id, {
                              deformation: {
                                ...selectedNode.deformation,
                                [param]: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-indigo-500"
                        />
                      </label>
                    ))}

                    <div className="grid grid-cols-3 gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleRadialArray(6)}
                        title="Create 6 radial copies"
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-craft-border bg-craft-bg py-1 text-[10px] text-slate-300 hover:border-indigo-500/60"
                      >
                        <Orbit className="h-3 w-3 text-indigo-400" />
                        ×6 Ring
                      </button>
                      <button
                        type="button"
                        onClick={handleMirrorSelected}
                        title="Mirror across X axis"
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-craft-border bg-craft-bg py-1 text-[10px] text-slate-300 hover:border-indigo-500/60"
                      >
                        <FlipHorizontal2 className="h-3 w-3 text-purple-400" />
                        Mirror
                      </button>
                      <button
                        type="button"
                        onClick={handleGroundSelected}
                        title="Center Y=0"
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-craft-border bg-craft-bg py-1 text-[10px] text-slate-300 hover:border-indigo-500/60"
                      >
                        <ArrowDownToLine className="h-3 w-3 text-emerald-400" />
                        Ground
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleGroupAll}
                      className="flex w-full items-center justify-center gap-1 rounded-lg border border-craft-border bg-craft-bg py-1 text-[11px] text-slate-300 hover:text-white"
                    >
                      <Layers className="h-3 w-3 text-indigo-400" />
                      Combine / Group All ({scene.nodes.length})
                    </button>
                  </div>
                )}

                {/* Scene Outliner / Layers */}
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Scene Parts ({scene.nodes.length})
                  </span>
                  {scene.nodes.length === 0 ? (
                    <p className="text-[11px] text-slate-500">Empty canvas — add a shape or use AI Step Coach.</p>
                  ) : (
                    <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
                      {scene.nodes.map((n) => (
                        <div
                          key={n.id}
                          className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition ${
                            n.id === selectedNodeId
                              ? "border-indigo-500 bg-indigo-600/20 text-white"
                              : "border-craft-border bg-craft-card text-slate-300 hover:border-slate-500"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedNodeId(n.id)}
                            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
                              style={{ backgroundColor: n.color }}
                            />
                            <span className="truncate">{n.name}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateNode(n.id, { visible: !n.visible })}
                            title={n.visible ? "Hide part" : "Show part"}
                            className="rounded p-0.5 text-slate-400 hover:text-white"
                          >
                            {n.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Center 3D Viewport */}
        <main className="relative min-h-[380px] flex-1 lg:min-h-0">
          <CraftViewport
            scene={scene}
            materialSlug={materialSlug}
            activeTool={activeTool}
            selectedNodeId={selectedNodeId}
            paintColor={paintColor}
            previewMode={previewMode}
            wireframe={wireframe}
            snapEnabled={snapEnabled}
            cameraPreset={cameraPreset}
            measureIds={measureIds}
            units={user?.preferences.units ?? "cm"}
            theme={theme}
            onSelectNode={(id) => {
              setSelectedNodeId(id);
              if (activeTool === "text" && id) {
                const picked = scene.nodes.find((n) => n.id === id);
                setLabelDraft(picked?.textLabel ?? "");
              }
            }}
            onUpdateNode={handleUpdateNode}
            onPaintNode={handlePaintNode}
            onMeasurePick={handleMeasurePick}
            onReadyRefs={(refs) => {
              viewportRefs.current = refs;
            }}
          />

          {/* Floating Viewport HUD */}
          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-craft-border bg-craft-panel/90 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur">
              {activeMaterial.name} · {scene.nodes.length} parts
            </span>
            {scene.crossSection && (
              <span className="rounded-lg border border-purple-500/50 bg-purple-950/80 px-2.5 py-1 text-[11px] font-medium text-purple-200">
                Cross-Section Active
              </span>
            )}
          </div>

          {/* Lighting, Camera Views, Snap & Wireframe HUD */}
          <div className="absolute right-3 top-3 flex flex-wrap items-center justify-end gap-1.5">
            <div className="flex items-center gap-1 rounded-xl border border-craft-border bg-craft-panel/90 p-1 backdrop-blur">
              <button
                type="button"
                onClick={() => setWireframe((w) => !w)}
                title="Toggle Wireframe"
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] transition ${
                  wireframe ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                <Grid3X3 className="h-3 w-3" />
                Wire
              </button>
              <button
                type="button"
                onClick={() => setSnapEnabled((s) => !s)}
                title="Toggle Grid & Angle Snap"
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] transition ${
                  snapEnabled ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                <Magnet className="h-3 w-3" />
                Snap
              </button>
            </div>

            <div className="hidden items-center gap-0.5 rounded-xl border border-craft-border bg-craft-panel/90 p-1 backdrop-blur sm:flex">
              {(
                [
                  { label: "Iso", pos: [2.6, 1.45, 3.2] as [number, number, number] },
                  { label: "Front", pos: [0, 0.4, 4.0] as [number, number, number] },
                  { label: "Top", pos: [0, 4.4, 0.01] as [number, number, number] },
                  { label: "Side", pos: [4.0, 0.4, 0] as [number, number, number] },
                ] as const
              ).map((v) => (
                <button
                  key={v.label}
                  type="button"
                  onClick={() => setCameraView(v.pos)}
                  className="rounded-lg px-2 py-0.5 text-[10px] text-slate-300 transition hover:bg-craft-elevated hover:text-white"
                >
                  {v.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-craft-border bg-craft-panel/90 p-1 backdrop-blur">
              {(["studio", "daylight", "dark", "warm"] as const).map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setScene((p) => ({ ...p, backgroundMode: bg }))}
                  className={`rounded-lg px-2 py-0.5 text-[10px] capitalize transition ${
                    scene.backgroundMode === bg
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>

          {previewMode && (
            <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full border border-purple-500/50 bg-craft-panel/95 px-4 py-1.5 text-xs shadow-2xl backdrop-blur">
              <span className="font-medium text-purple-200">
                High-Quality Studio Preview Rendering
              </span>
              <button
                type="button"
                onClick={() => setPreviewMode(false)}
                className="rounded-full bg-indigo-600 px-3 py-0.5 text-[11px] font-semibold text-white hover:bg-indigo-500"
              >
                Return to Workspace
              </button>
            </div>
          )}

          {statusToast && (
            <div className="pointer-events-none absolute bottom-4 right-4 flex items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-950/90 px-3 py-1.5 text-xs font-medium text-emerald-200 shadow-lg">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              {statusToast}
            </div>
          )}
        </main>

        {/* Right AI Assistant & Material List Panel */}
        {!previewMode && (
          <div className="h-[460px] w-full lg:h-full lg:w-96">
            <AIAssistantPanel
              material={activeMaterial}
              messages={messages}
              onMessagesChange={setMessages}
              factors={factors}
              onFactorsChange={setFactors}
              currentNodes={scene.nodes}
              materialList={materialList}
              steps={steps}
              projectId={projectId}
              onApplySuggestion={handleApplySuggestion}
              onApplyGuideStep={handleApplyGuideStep}
              onSelectTool={handleSelectTool}
            />
          </div>
        )}
      </div>

      {/* Bottom Strip: Ready Templates & Design Variants */}
      {!previewMode && (
        <footer className="flex items-center gap-2 overflow-x-auto border-t border-craft-border bg-craft-panel px-3 py-2">
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Ready Templates:
          </span>
          {READY_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleLoadTemplate(tpl.id)}
              className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-xs transition ${
                title === tpl.name
                  ? "border-indigo-500 bg-indigo-600/20 text-white"
                  : "border-craft-border bg-craft-card text-slate-300 hover:border-indigo-500/50"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: tpl.scene.nodes[0]?.color || "#818cf8",
                }}
              />
              <span className="font-medium">{tpl.name}</span>
              <span className="rounded bg-craft-bg px-1.5 py-0.5 text-[10px] text-slate-400">
                {tpl.materialSlug}
              </span>
            </button>
          ))}
        </footer>
      )}

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      <VersionCompareModal
        open={compareOpen}
        versions={versions}
        onClose={() => setCompareOpen(false)}
        onRestoreVersion={(ver) => {
          commitScene(() => ver.scene);
          setMaterialSlug(ver.materialSlug);
          showToast(`Restored ${ver.label}`);
        }}
      />
      <OnboardingTour
        open={tourOpen}
        onComplete={() => {
          setTourOpen(false);
          if (user) void updatePreferences({ tourCompleted: true });
        }}
      />
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-craft-bg text-sm text-slate-300">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
          Loading CraftBox-AI Studio...
        </div>
      }
    >
      <StudioInner />
    </Suspense>
  );
}
