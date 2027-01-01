"use client";

import React, { useState } from "react";
import { GitCompare, RotateCcw, X } from "lucide-react";
import { ProjectVersion } from "@/types/craft";

interface VersionCompareModalProps {
  open: boolean;
  versions: ProjectVersion[];
  onClose: () => void;
  onRestoreVersion: (version: ProjectVersion) => void;
}

export function VersionCompareModal({
  open,
  versions,
  onClose,
  onRestoreVersion,
}: VersionCompareModalProps) {
  const [leftIdx, setLeftIdx] = useState(Math.max(0, versions.length - 2));
  const [rightIdx, setRightIdx] = useState(Math.max(0, versions.length - 1));

  if (!open) return null;

  const left = versions[leftIdx] ?? versions[0];
  const right = versions[rightIdx] ?? versions[versions.length - 1];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-4xl rounded-2xl border border-craft-border bg-craft-panel p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-craft-border pb-3">
          <div className="flex items-center gap-2">
            <GitCompare className="h-5 w-5 text-indigo-400" />
            <div>
              <h3 className="text-base font-semibold text-white">Version History & Side-by-Side Comparison</h3>
              <p className="text-xs text-slate-400">Inspect structural, material, and part differences between saved snapshots</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-craft-elevated hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {versions.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No saved snapshots yet. Click Save or Apply Design to record versions.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              { title: "Version A", idx: leftIdx, setIdx: setLeftIdx, ver: left },
              { title: "Version B", idx: rightIdx, setIdx: setRightIdx, ver: right },
            ].map((pane) => (
              <div key={pane.title} className="rounded-xl border border-craft-border bg-craft-card p-3.5">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-indigo-300">{pane.title}</span>
                  <select
                    value={pane.idx}
                    onChange={(e) => pane.setIdx(Number(e.target.value))}
                    className="rounded-lg border border-craft-border bg-craft-bg px-2.5 py-1 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {versions.map((v, i) => (
                      <option key={v.id} value={i}>
                        {v.label} ({new Date(v.timestamp).toLocaleTimeString()})
                      </option>
                    ))}
                  </select>
                </div>

                {pane.ver && (
                  <div className="space-y-2.5 text-xs">
                    <div className="flex flex-wrap gap-2">
                      <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 font-medium text-indigo-200">
                        Material: {pane.ver.materialSlug}
                      </span>
                      <span className="rounded-md bg-purple-500/20 px-2 py-0.5 font-medium text-purple-200">
                        Parts: {pane.ver.scene.nodes.length}
                      </span>
                      <span className="rounded-md bg-slate-700/60 px-2 py-0.5 text-slate-300">
                        Glaze: {pane.ver.scene.glazeEnabled ? "On" : "Off"}
                      </span>
                    </div>

                    <p className="text-slate-400">{pane.ver.note}</p>

                    <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-craft-border bg-craft-bg p-2">
                      {pane.ver.scene.nodes.map((n) => (
                        <div key={n.id} className="flex items-center justify-between text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: n.color }} />
                            <span className="text-slate-200">{n.name}</span>
                          </div>
                          <span className="text-slate-500">
                            {n.kind} · [{n.scale.map((s) => s.toFixed(1)).join("×")}]
                          </span>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onRestoreVersion(pane.ver);
                        onClose();
                      }}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-600/20 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-600/35"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restore This Snapshot
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
