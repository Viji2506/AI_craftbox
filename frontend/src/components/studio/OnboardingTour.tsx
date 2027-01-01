"use client";

import React, { useState } from "react";
import { ChevronRight, Sparkles, X } from "lucide-react";

interface OnboardingTourProps {
  open: boolean;
  onComplete: () => void;
}

const STEPS = [
  {
    title: "1. Choose Physical Material",
    body: "Select Paper, Clay, Terracotta, Fabric, or Mixed Media on the left. Switching materials instantly updates 3D PBR textures, compatible shapes, and AI design rules.",
  },
  {
    title: "2. Sculpt & Measure in 3D",
    body: "Use the left toolbar to Select, Move, Rotate, Scale, Paint, toggle Cross-Section Cut, add Text labels, insert Shapes, or Measure dimensions in real units.",
  },
  {
    title: "3. Designer-in-the-Loop AI",
    body: "Describe your occasion, style, and intent in the right AI Co-Designer panel. Accept, Edit, or Reject suggestions, then click Apply Design to send them into 3D.",
  },
  {
    title: "4. Preview, Compare & Export",
    body: "Toggle Preview Mode for studio lighting, compare version snapshots side-by-side, save to your account, or export PNG, GLB 3D model, and PDF Craft Plans.",
  },
];

export function OnboardingTour({ open, onComplete }: OnboardingTourProps) {
  const [idx, setIdx] = useState(0);

  if (!open) return null;

  const current = STEPS[idx];
  const isLast = idx === STEPS.length - 1;

  return (
    <div className="fixed bottom-5 right-5 z-50 w-80 rounded-2xl border border-indigo-500/60 bg-craft-panel/95 p-4 shadow-2xl shadow-indigo-950/70 backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
          <Sparkles className="h-3.5 w-3.5" />
          CraftBox-AI Guided Tour
        </span>
        <button
          type="button"
          onClick={onComplete}
          aria-label="Skip guided tour"
          className="rounded p-1 text-slate-400 hover:bg-craft-elevated hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <h4 className="mb-1 text-sm font-semibold text-white">{current.title}</h4>
      <p className="mb-3 text-xs leading-relaxed text-slate-300">{current.body}</p>

      <div className="flex items-center justify-between">
        <div className="flex gap-1">
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 w-4 rounded-full ${i === idx ? "bg-indigo-500" : "bg-craft-border"}`}
            />
          ))}
        </div>
        <div className="flex gap-2">
          {idx > 0 && (
            <button
              type="button"
              onClick={() => setIdx((p) => p - 1)}
              className="rounded-lg border border-craft-border px-2.5 py-1 text-xs text-slate-300 hover:text-white"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? onComplete() : setIdx((p) => p + 1))}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            {isLast ? "Finish" : "Next"}
            {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
