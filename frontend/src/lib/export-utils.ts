"use client";

import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { jsPDF } from "jspdf";
import { apiJson } from "@/lib/api-client";
import { MaterialItemNeed, MaterialSlug } from "@/types/craft";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugFile(title: string, ext: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${clean || "craftbox-design"}.${ext}`;
}

export async function logExportEvent(params: {
  format: "png" | "glb" | "pdf" | "json";
  projectId?: string;
  title: string;
  materialSlug: MaterialSlug;
  steps: string[];
  materialList: MaterialItemNeed[];
  nodeCount: number;
  imageDataUrl?: string;
}) {
  const res = await apiJson("/api/render/export", {
    method: "POST",
    body: JSON.stringify(params),
  });
  return res.ok ? (res.data ?? null) : null;
}

export function captureCanvasPng(canvas: HTMLCanvasElement | null): string | null {
  if (!canvas) return null;
  try {
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

/**
 * Scales the WebGL canvas into a compact, always-valid JPEG data URL suitable for MongoDB storage.
 */
export function captureCompressedThumbnail(
  canvas: HTMLCanvasElement | null,
  maxWidth = 640
): string | null {
  if (!canvas || canvas.width === 0 || canvas.height === 0) return null;
  try {
    const scale = Math.min(1, maxWidth / canvas.width);
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(canvas.width * scale));
    out.height = Math.max(1, Math.round(canvas.height * scale));
    const ctx = out.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    return out.toDataURL("image/jpeg", 0.82);
  } catch {
    return null;
  }
}

export async function exportPngScreenshot(
  canvas: HTMLCanvasElement | null,
  meta: {
    projectId?: string;
    title: string;
    materialSlug: MaterialSlug;
    steps: string[];
    materialList: MaterialItemNeed[];
    nodeCount: number;
  }
): Promise<boolean> {
  const dataUrl = captureCanvasPng(canvas);
  if (!dataUrl) return false;
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  triggerDownload(blob, slugFile(meta.title, "png"));
  const compressed = captureCompressedThumbnail(canvas) ?? undefined;
  await logExportEvent({ format: "png", ...meta, imageDataUrl: compressed });
  return true;
}

export async function exportGlbModel(
  group: THREE.Object3D | null,
  meta: {
    projectId?: string;
    title: string;
    materialSlug: MaterialSlug;
    steps: string[];
    materialList: MaterialItemNeed[];
    nodeCount: number;
    canvas?: HTMLCanvasElement | null;
  }
): Promise<boolean> {
  if (!group) return false;
  const exporter = new GLTFExporter();
  return new Promise((resolve) => {
    exporter.parse(
      group,
      async (result) => {
        const buffer = result instanceof ArrayBuffer ? result : new TextEncoder().encode(JSON.stringify(result));
        const blob = new Blob([buffer], { type: "model/gltf-binary" });
        triggerDownload(blob, slugFile(meta.title, "glb"));
        const compressed = captureCompressedThumbnail(meta.canvas ?? null) ?? undefined;
        await logExportEvent({
          format: "glb",
          projectId: meta.projectId,
          title: meta.title,
          materialSlug: meta.materialSlug,
          steps: meta.steps,
          materialList: meta.materialList,
          nodeCount: meta.nodeCount,
          imageDataUrl: compressed,
        });
        resolve(true);
      },
      () => resolve(false),
      { binary: true }
    );
  });
}

export async function exportCraftPlanPdf(
  canvas: HTMLCanvasElement | null,
  meta: {
    projectId?: string;
    title: string;
    materialSlug: MaterialSlug;
    materialName: string;
    dryingConstraints: string;
    steps: string[];
    materialList: MaterialItemNeed[];
    nodeCount: number;
  }
): Promise<boolean> {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  let y = 46;

  doc.setFillColor(17, 19, 34);
  doc.rect(0, 0, pageW, 86, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text(`CraftBox-AI Craft Plan: ${meta.title}`, 40, y);
  doc.setFontSize(10);
  doc.setTextColor(180, 185, 230);
  doc.text(`Material: ${meta.materialName}   |   3D Components: ${meta.nodeCount}`, 40, y + 22);

  y = 110;
  const preview = captureCanvasPng(canvas);
  if (preview) {
    try {
      doc.addImage(preview, "PNG", 40, y, 260, 165);
    } catch {
      // ignore if canvas image unavailable
    }
  }

  // Curing / Material note beside preview
  doc.setTextColor(35, 38, 60);
  doc.setFontSize(12);
  doc.text("Material & Curing Guidance", preview ? 320 : 40, y + 14);
  doc.setFontSize(9.5);
  doc.setTextColor(80, 85, 110);
  const noteLines = doc.splitTextToSize(meta.dryingConstraints || "Handle carefully during curing.", preview ? 235 : 500);
  doc.text(noteLines, preview ? 320 : 40, y + 32);

  y = preview ? y + 190 : y + 95;

  // Material List
  doc.setTextColor(30, 34, 58);
  doc.setFontSize(13);
  doc.text("Material & Supply List", 40, y);
  y += 18;
  doc.setFontSize(10);
  const items = meta.materialList.length > 0 ? meta.materialList : [{ item: meta.materialName, quantity: "1 kit" }];
  for (const item of items) {
    const line = `• ${item.item} — ${item.quantity}${item.notes ? ` (${item.notes})` : ""}`;
    const wrapped = doc.splitTextToSize(line, 510);
    doc.text(wrapped, 48, y);
    y += wrapped.length * 14 + 2;
  }

  y += 14;
  doc.setFontSize(13);
  doc.text("Step-by-Step Making Instructions", 40, y);
  y += 18;
  doc.setFontSize(10);
  const steps = meta.steps.length > 0 ? meta.steps : ["Review 3D proportions and assemble components sequentially."];
  steps.forEach((step, idx) => {
    if (y > 760) {
      doc.addPage();
      y = 48;
    }
    const wrapped = doc.splitTextToSize(`${idx + 1}. ${step}`, 510);
    doc.text(wrapped, 48, y);
    y += wrapped.length * 14 + 4;
  });

  doc.save(slugFile(meta.title, "pdf"));
  const compressed = captureCompressedThumbnail(canvas) ?? undefined;
  await logExportEvent({
    format: "pdf",
    projectId: meta.projectId,
    title: meta.title,
    materialSlug: meta.materialSlug,
    steps: meta.steps,
    materialList: meta.materialList,
    nodeCount: meta.nodeCount,
    imageDataUrl: compressed,
  });
  return true;
}
