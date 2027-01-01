"use client";

import React, { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import { READY_TEMPLATES } from "@/lib/seed-data";
import { buildCraftGeometry } from "@/lib/geometry-builders";
import { getPBRMaterialProps } from "@/lib/procedural-materials";
import { MaterialSlug, SceneNode } from "@/types/craft";

function MiniMesh({
  node,
  materialSlug,
  glaze,
}: {
  node: SceneNode;
  materialSlug: MaterialSlug;
  glaze: boolean;
}) {
  const geometry = useMemo(() => buildCraftGeometry(node.kind, node.deformation), [node.kind, node.deformation]);
  const matProps = useMemo(
    () => getPBRMaterialProps(materialSlug, node.color, glaze, "high"),
    [materialSlug, node.color, glaze]
  );

  return (
    <mesh
      geometry={geometry}
      position={node.position}
      rotation={node.rotation}
      scale={node.scale}
      castShadow
      receiveShadow
    >
      <meshPhysicalMaterial key={`${materialSlug}-${glaze ? "glaze" : "matte"}`} {...matProps} />
    </mesh>
  );
}

export function HeroShowcase3D() {
  const [tplIndex, setTplIndex] = useState(0);
  const current = READY_TEMPLATES[tplIndex] ?? READY_TEMPLATES[0];

  return (
    <div className="relative flex flex-col overflow-hidden rounded-3xl border border-indigo-500/30 bg-gradient-to-b from-[#13162b] to-[#0a0c18] p-3 shadow-2xl shadow-indigo-950/60">
      <div className="mb-2 flex items-center justify-between px-2 pt-1">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          <span className="text-xs font-semibold text-white">Live 3D PBR Preview</span>
        </div>
        <span className="rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
          {current.materialSlug}
        </span>
      </div>

      <div className="h-[310px] w-full overflow-hidden rounded-2xl border border-craft-border/80 bg-[#080a14] sm:h-[340px]">
        <Canvas shadows dpr={[1, 2]} camera={{ position: [2.4, 1.5, 3.0], fov: 42 }}>
          <color attach="background" args={["#090b16"]} />
          <ambientLight intensity={0.55} />
          <directionalLight position={[4, 6, 4]} intensity={1.75} castShadow />
          <directionalLight position={[-3, 3, -3]} intensity={0.65} color="#818cf8" />
          <Environment preset={current.scene.backgroundMode === "warm" ? "sunset" : "studio"} />

          <group position={[0, -0.1, 0]}>
            {current.scene.nodes.map((node) => (
              <MiniMesh
                key={`${current.id}-${node.id}`}
                node={node}
                materialSlug={current.materialSlug}
                glaze={current.scene.glazeEnabled}
              />
            ))}
          </group>

          <ContactShadows position={[0, -1.45, 0]} opacity={0.55} scale={8} blur={2.2} far={4} />
          <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={1.6} />
        </Canvas>
      </div>

      <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
        {READY_TEMPLATES.map((tpl, idx) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => setTplIndex(idx)}
            className={`shrink-0 rounded-xl border px-2.5 py-1 text-[11px] font-medium transition ${
              idx === tplIndex
                ? "border-indigo-500 bg-indigo-600/30 text-white"
                : "border-craft-border bg-craft-card/80 text-slate-400 hover:text-white"
            }`}
          >
            {tpl.name}
          </button>
        ))}
      </div>
    </div>
  );
}
