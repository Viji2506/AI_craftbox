"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, ThreeEvent, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Grid,
  Html,
  Line,
  OrbitControls,
  TransformControls,
} from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { MaterialSlug, SceneData, SceneNode, ToolMode } from "@/types/craft";
import { buildCraftGeometry } from "@/lib/geometry-builders";
import { getPBRMaterialProps } from "@/lib/procedural-materials";

export interface CameraPresetCommand {
  pos: [number, number, number];
  target: [number, number, number];
  seq: number;
}

interface CraftViewportProps {
  scene: SceneData;
  materialSlug: MaterialSlug;
  activeTool: ToolMode;
  selectedNodeId: string | null;
  paintColor: string;
  previewMode: boolean;
  wireframe?: boolean;
  snapEnabled?: boolean;
  cameraPreset?: CameraPresetCommand | null;
  measureIds: [string | null, string | null];
  units: "cm" | "mm" | "in";
  theme?: "dark" | "light";
  onSelectNode: (id: string | null) => void;
  onUpdateNode: (id: string, patch: Partial<SceneNode>) => void;
  onPaintNode: (id: string) => void;
  onMeasurePick: (id: string) => void;
  onReadyRefs: (refs: { canvas: HTMLCanvasElement | null; group: THREE.Group | null }) => void;
}

function CraftMeshItem({
  node,
  materialSlug,
  glazeEnabled,
  quality,
  wireframe,
  isSelected,
  isPreview,
  activeTool,
  clippingPlane,
  onSelect,
  onPaint,
  onMeasurePick,
  onAttachTransform,
}: {
  node: SceneNode;
  materialSlug: MaterialSlug;
  glazeEnabled: boolean;
  quality: "standard" | "high";
  wireframe: boolean;
  isSelected: boolean;
  isPreview: boolean;
  activeTool: ToolMode;
  clippingPlane: THREE.Plane | null;
  onSelect: () => void;
  onPaint: () => void;
  onMeasurePick: () => void;
  onAttachTransform: (mesh: THREE.Mesh | null) => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const effectiveMaterial = node.materialOverride ?? materialSlug;

  const geometry = useMemo(
    () => buildCraftGeometry(node.kind, node.deformation),
    [node.kind, node.deformation]
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const effectiveGlaze = glazeEnabled || Boolean(node.deformation.glaze);
  const pbrProps = useMemo(
    () => getPBRMaterialProps(effectiveMaterial, node.color, effectiveGlaze, quality),
    [effectiveMaterial, node.color, effectiveGlaze, quality]
  );

  const eulerRotation = useMemo(
    () =>
      new THREE.Euler(
        node.rotation[0],
        node.rotation[1],
        node.rotation[2],
        node.rotationOrder ?? "XYZ"
      ),
    [node.rotation, node.rotationOrder]
  );

  useEffect(() => {
    if (isSelected && meshRef.current) {
      onAttachTransform(meshRef.current);
    }
  }, [isSelected, node.id, node.visible, activeTool, onAttachTransform]);

  if (!node.visible) return null;

  function handleClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    if (isPreview) return;
    if (activeTool === "paint") {
      onPaint();
    } else if (activeTool === "measure") {
      onMeasurePick();
    } else {
      onSelect();
    }
  }

  const emissiveHex = isSelected && !isPreview ? "#4f46e5" : node.emissive ?? "#000000";
  const emissiveInt = isSelected && !isPreview ? 0.16 : node.emissiveIntensity ?? 0;

  return (
    <group>
      <mesh
        ref={meshRef}
        name={node.name}
        geometry={geometry}
        position={node.position}
        rotation={eulerRotation}
        scale={node.scale}
        castShadow
        receiveShadow
        onClick={handleClick}
      >
        <meshPhysicalMaterial
          key={`${effectiveMaterial}-${effectiveGlaze ? "glaze" : "matte"}-${quality}-${wireframe ? "wire" : "solid"}`}
          {...pbrProps}
          wireframe={wireframe}
          clippingPlanes={clippingPlane ? [clippingPlane] : []}
          clipShadows
          emissive={emissiveHex}
          emissiveIntensity={emissiveInt}
        />
      </mesh>

      {node.textLabel && (
        <Html
          position={[node.position[0], node.position[1] + node.scale[1] * 0.65 + 0.2, node.position[2]]}
          center
          distanceFactor={6}
        >
          <div className="pointer-events-none whitespace-nowrap rounded-md border border-indigo-400/50 bg-craft-panel/95 px-2 py-0.5 text-[11px] font-medium text-indigo-100 shadow-lg backdrop-blur">
            {node.textLabel}
          </div>
        </Html>
      )}
    </group>
  );
}

function CameraController({
  preset,
  controlsRef,
}: {
  preset?: CameraPresetCommand | null;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera } = useThree();
  const lastSeq = useRef<number>(0);

  useEffect(() => {
    if (!preset || preset.seq === lastSeq.current) return;
    lastSeq.current = preset.seq;
    camera.position.set(preset.pos[0], preset.pos[1], preset.pos[2]);
    if (controlsRef.current) {
      controlsRef.current.target.set(preset.target[0], preset.target[1], preset.target[2]);
      controlsRef.current.update();
    } else {
      camera.lookAt(preset.target[0], preset.target[1], preset.target[2]);
    }
  }, [preset, camera, controlsRef]);

  return null;
}

function SceneContents({
  scene,
  materialSlug,
  activeTool,
  selectedNodeId,
  previewMode,
  wireframe = false,
  snapEnabled = false,
  cameraPreset,
  measureIds,
  units,
  theme = "dark",
  onSelectNode,
  onUpdateNode,
  onPaintNode,
  onMeasurePick,
  onReadyRefs,
}: CraftViewportProps) {
  const { gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const orbitRef = useRef<OrbitControlsImpl | null>(null);
  const [selectedMesh, setSelectedMesh] = useState<THREE.Mesh | null>(null);
  const [isTransforming, setIsTransforming] = useState(false);

  useEffect(() => {
    setIsTransforming(false);
    if (!selectedNodeId) {
      setSelectedMesh(null);
    }
  }, [selectedNodeId, activeTool]);

  useEffect(() => {
    const clearDrag = () => setIsTransforming(false);
    window.addEventListener("pointerup", clearDrag);
    return () => window.removeEventListener("pointerup", clearDrag);
  }, []);

  useEffect(() => {
    onReadyRefs({ canvas: gl.domElement, group: groupRef.current });
  }, [gl, onReadyRefs, scene.nodes.length]);

  const clippingPlane = useMemo(() => {
    if (!scene.crossSection) return null;
    return new THREE.Plane(new THREE.Vector3(0, -1, 0), scene.crossSectionY);
  }, [scene.crossSection, scene.crossSectionY]);

  const transformMode =
    activeTool === "move"
      ? "translate"
      : activeTool === "rotate"
        ? "rotate"
        : activeTool === "scale"
          ? "scale"
          : null;

  const measureInfo = useMemo(() => {
    const a = measureIds[0] ? scene.nodes.find((n) => n.id === measureIds[0]) : null;
    const b = measureIds[1] ? scene.nodes.find((n) => n.id === measureIds[1]) : null;
    if (!a && !b) return null;
    if (a && !b) {
      return {
        markers: [a.position] as [number, number, number][],
        points: null,
        mid: null,
        label: null,
      };
    }
    if (!a || !b) return null;
    const dx = b.position[0] - a.position[0];
    const dy = b.position[1] - a.position[1];
    const dz = b.position[2] - a.position[2];
    const distMeters = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const cm = distMeters * 10;
    const formatted =
      units === "mm"
        ? `${(cm * 10).toFixed(1)} mm`
        : units === "in"
          ? `${(cm / 2.54).toFixed(2)} in`
          : `${cm.toFixed(1)} cm`;
    return {
      markers: [a.position, b.position] as [number, number, number][],
      points: [a.position, b.position] as [[number, number, number], [number, number, number]],
      mid: [
        (a.position[0] + b.position[0]) / 2,
        (a.position[1] + b.position[1]) / 2 + 0.18,
        (a.position[2] + b.position[2]) / 2,
      ] as [number, number, number],
      label: formatted,
    };
  }, [measureIds, scene.nodes, units]);

  const isDaylight =
    scene.backgroundMode === "daylight" || (theme === "light" && scene.backgroundMode === "studio");

  const bgColor = isDaylight
    ? "#edf1f8"
    : scene.backgroundMode === "warm"
      ? "#1a1216"
      : scene.backgroundMode === "studio"
        ? "#0d101d"
        : "#07080f";

  return (
    <>
      <CameraController preset={cameraPreset} controlsRef={orbitRef} />
      <color attach="background" args={[bgColor]} />
      <ambientLight intensity={isDaylight ? 0.72 : previewMode ? 0.58 : 0.48} />
      <directionalLight
        position={[4.5, 7, 5]}
        intensity={isDaylight ? 1.65 : previewMode ? 1.9 : 1.5}
        castShadow
        shadow-mapSize-width={previewMode ? 2048 : 1024}
        shadow-mapSize-height={previewMode ? 2048 : 1024}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-4, 3, -4]} intensity={isDaylight ? 0.85 : 0.68} color="#93c5fd" />
      <pointLight position={[0, 2.5, -3]} intensity={isDaylight ? 0.35 : 0.6} color="#c084fc" />

      <Environment
        preset={scene.backgroundMode === "warm" ? "sunset" : isDaylight ? "apartment" : "studio"}
      />

      <group ref={groupRef} onPointerMissed={() => !isTransforming && onSelectNode(null)}>
        {scene.nodes.map((node) => (
          <CraftMeshItem
            key={node.id}
            node={node}
            materialSlug={materialSlug}
            glazeEnabled={scene.glazeEnabled}
            quality={previewMode ? "high" : scene.previewQuality}
            wireframe={wireframe}
            isSelected={node.id === selectedNodeId}
            isPreview={previewMode}
            activeTool={activeTool}
            clippingPlane={clippingPlane}
            onSelect={() => onSelectNode(node.id)}
            onPaint={() => onPaintNode(node.id)}
            onMeasurePick={() => onMeasurePick(node.id)}
            onAttachTransform={(mesh) => {
              if (node.id === selectedNodeId) setSelectedMesh(mesh);
            }}
          />
        ))}
      </group>

      {!previewMode && transformMode && selectedNodeId && selectedMesh && (
        <TransformControls
          key={`${selectedNodeId}-${transformMode}`}
          object={selectedMesh}
          mode={transformMode}
          translationSnap={snapEnabled ? 0.1 : null}
          rotationSnap={snapEnabled ? Math.PI / 12 : null}
          scaleSnap={snapEnabled ? 0.05 : null}
          onMouseDown={() => setIsTransforming(true)}
          onMouseUp={() => {
            setIsTransforming(false);
            if (!selectedMesh) return;
            onUpdateNode(selectedNodeId, {
              position: [
                Number(selectedMesh.position.x.toFixed(3)),
                Number(selectedMesh.position.y.toFixed(3)),
                Number(selectedMesh.position.z.toFixed(3)),
              ],
              rotation: [
                Number(selectedMesh.rotation.x.toFixed(3)),
                Number(selectedMesh.rotation.y.toFixed(3)),
                Number(selectedMesh.rotation.z.toFixed(3)),
              ],
              scale: [
                Number(Math.max(0.05, selectedMesh.scale.x).toFixed(3)),
                Number(Math.max(0.05, selectedMesh.scale.y).toFixed(3)),
                Number(Math.max(0.05, selectedMesh.scale.z).toFixed(3)),
              ],
            });
          }}
        />
      )}

      {scene.crossSection && (
        <mesh position={[0, scene.crossSectionY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.4, 1.44, 48]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
      )}

      {measureInfo && (
        <>
          {measureInfo.markers.map((pos, idx) => (
            <mesh key={idx} position={pos}>
              <sphereGeometry args={[0.06, 16, 16]} />
              <meshBasicMaterial color="#38bdf8" />
            </mesh>
          ))}
          {measureInfo.points && measureInfo.mid && measureInfo.label && (
            <>
              <Line points={measureInfo.points} color="#38bdf8" lineWidth={2.5} />
              <Html position={measureInfo.mid} center>
                <div className="rounded-md border border-sky-400/50 bg-slate-950/90 px-2 py-0.5 text-xs font-semibold text-sky-300 shadow">
                  {measureInfo.label}
                </div>
              </Html>
            </>
          )}
        </>
      )}

      <ContactShadows
        position={[0, -1.55, 0]}
        opacity={isDaylight ? 0.35 : previewMode ? 0.65 : 0.45}
        scale={10}
        blur={2.2}
        far={4}
      />

      {!previewMode && (
        <Grid
          position={[0, -1.56, 0]}
          args={[14, 14]}
          cellSize={0.5}
          cellThickness={0.6}
          cellColor={isDaylight ? "#cbd5e1" : "#1e2444"}
          sectionSize={2}
          sectionThickness={1}
          sectionColor={isDaylight ? "#818cf8" : "#3730a3"}
          fadeDistance={16}
          fadeStrength={1}
        />
      )}

      <OrbitControls
        ref={orbitRef}
        makeDefault
        enabled={!isTransforming}
        enableDamping
        dampingFactor={0.08}
        autoRotate={previewMode}
        autoRotateSpeed={1.2}
        minDistance={1.5}
        maxDistance={12}
      />
    </>
  );
}

export function CraftViewport(props: CraftViewportProps) {
  const cursorClass =
    props.activeTool === "paint" || props.activeTool === "measure"
      ? "cursor-crosshair"
      : "cursor-grab active:cursor-grabbing";

  return (
    <div
      className={`relative h-full w-full overflow-hidden rounded-2xl border border-craft-border bg-craft-bg ${cursorClass}`}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [2.6, 1.45, 3.2], fov: 42 }}
        gl={{ preserveDrawingBuffer: true, localClippingEnabled: true, antialias: true }}
      >
        <SceneContents {...props} />
      </Canvas>
    </div>
  );
}
