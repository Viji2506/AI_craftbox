"use client";

import * as THREE from "three";
import { MaterialSlug } from "@/types/craft";

interface TextureBundle {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const textureCache = new Map<MaterialSlug, TextureBundle>();

function seededNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeat: number,
  isColorMap = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  if (isColorMap) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function generateTextureBundle(slug: MaterialSlug): TextureBundle {
  const size = 256;
  const [albedoCanvas, aCtx] = createCanvas(size);
  const [bumpCanvas, bCtx] = createCanvas(size);
  const [roughCanvas, rCtx] = createCanvas(size);

  const albedoImg = aCtx.createImageData(size, size);
  const bumpImg = bCtx.createImageData(size, size);
  const roughImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      let albedoVal = 248;
      let bumpVal = 128;
      let roughVal = 200;

      if (slug === "paper") {
        // Crisp directional cellulose paper fibers & cotton-rag flecks
        const n1 = seededNoise(x, y, 1);
        const nFiber = seededNoise(Math.floor(x / 2), y, 11);
        const fiberH = Math.sin(y * 0.62 + nFiber * 3.2) * 28;
        const fiberV = Math.cos(x * 0.48 + n1 * 2.4) * 22;
        const fleck = n1 > 0.965 ? -42 : n1 < 0.03 ? 22 : 0;
        albedoVal = 244 + (fiberH + fiberV) * 0.25 + fleck * 0.35;
        bumpVal = 128 + fiberH + fiberV + fleck;
        roughVal = 225 + (n1 - 0.5) * 35;
      } else if (slug === "clay") {
        // Smooth wheel-thrown clay with tactile concentric finger ridges & mineral flecks
        const cx = x - 128;
        const cy = y - 128;
        const dist = Math.sqrt(cx * cx + cy * cy);
        const ridge = Math.sin(dist * 0.45 + Math.atan2(cy, cx) * 2) * 38;
        const handGroove = Math.sin((y / size) * Math.PI * 14) * 22;
        const micro = (seededNoise(x, y, 2) - 0.5) * 28;
        albedoVal = 242 + ridge * 0.25 + handGroove * 0.2 + micro * 0.3;
        bumpVal = 128 + ridge + handGroove + micro;
        roughVal = 165 + ridge * 0.6 + micro * 0.5;
      } else if (slug === "terracotta") {
        // Porous earthenware pits, coarse sandy grog grit, and wheel striations
        const n = seededNoise(x, y, 3);
        const nCoarse = seededNoise(Math.floor(x / 3), Math.floor(y / 3), 7);
        const striation = Math.sin((y / size) * Math.PI * 22 + n * 1.4) * 24;
        const pit = n < 0.09 ? -88 : n > 0.92 ? 58 : 0;
        albedoVal = 228 + (nCoarse - 0.5) * 52 + striation * 0.35 + pit * 0.55;
        bumpVal = 128 + (nCoarse - 0.5) * 68 + striation + pit;
        roughVal = 236 + (n - 0.5) * 32;
      } else if (slug === "fabric") {
        // Bold orthogonal warp-and-weft woven threads
        const freq = Math.PI * 28;
        const warp = Math.sin((x / size) * freq);
        const weft = Math.sin((y / size) * freq);
        // Over-under basket weave modulation
        const checker = ((Math.floor(x / 9) + Math.floor(y / 9)) % 2 === 0 ? 1 : -1) * 0.35;
        const weave = (warp * (0.65 + checker) + weft * (0.65 - checker)) * 58;
        const fuzz = (seededNoise(x, y, 4) - 0.5) * 26;
        albedoVal = 234 + weave * 0.45 + fuzz * 0.3;
        bumpVal = 128 + weave + fuzz;
        roughVal = 238 + (warp - weft) * 24;
      } else {
        // Mixed-media brushed metallic/satin grain
        const streak = Math.sin(x * 0.28 + seededNoise(Math.floor(x / 6), y, 5) * 2.2) * 32;
        const speckle = (seededNoise(x, y, 9) - 0.5) * 30;
        albedoVal = 240 + streak * 0.35 + speckle * 0.3;
        bumpVal = 128 + streak + speckle;
        roughVal = 115 + streak * 0.5 + speckle;
      }

      const a = Math.max(0, Math.min(255, Math.round(albedoVal)));
      const b = Math.max(0, Math.min(255, Math.round(bumpVal)));
      const r = Math.max(0, Math.min(255, Math.round(roughVal)));

      albedoImg.data[idx] = a;
      albedoImg.data[idx + 1] = a;
      albedoImg.data[idx + 2] = a;
      albedoImg.data[idx + 3] = 255;

      bumpImg.data[idx] = b;
      bumpImg.data[idx + 1] = b;
      bumpImg.data[idx + 2] = b;
      bumpImg.data[idx + 3] = 255;

      roughImg.data[idx] = r;
      roughImg.data[idx + 1] = r;
      roughImg.data[idx + 2] = r;
      roughImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(albedoImg, 0, 0);
  bCtx.putImageData(bumpImg, 0, 0);
  rCtx.putImageData(roughImg, 0, 0);

  const repeat = slug === "fabric" ? 6 : slug === "terracotta" ? 4 : 3;

  return {
    map: configureTexture(albedoCanvas, repeat, true),
    bumpMap: configureTexture(bumpCanvas, repeat, false),
    roughnessMap: configureTexture(roughCanvas, repeat, false),
  };
}

export function getProceduralMaterialMaps(slug: MaterialSlug): TextureBundle {
  const cached = textureCache.get(slug);
  if (cached) return cached;
  const bundle = generateTextureBundle(slug);
  textureCache.set(slug, bundle);
  return bundle;
}

export function getPBRMaterialProps(
  slug: MaterialSlug,
  color: string,
  glazeEnabled: boolean,
  quality: "standard" | "high"
) {
  const { map, bumpMap, roughnessMap } = getProceduralMaterialMaps(slug);
  const isGlazed = glazeEnabled && (slug === "terracotta" || slug === "clay" || slug === "mixed-media");
  const defaultSheen = new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.25);

  switch (slug) {
    case "paper":
      return {
        color,
        map,
        roughness: 0.9,
        metalness: 0.0,
        bumpMap,
        bumpScale: quality === "high" ? 0.055 : 0.032,
        roughnessMap,
        clearcoat: 0.02,
        clearcoatRoughness: 0.75,
        sheen: 0.18,
        sheenRoughness: 0.85,
        sheenColor: defaultSheen,
        transmission: 0.0,
        thickness: 0.0,
        side: THREE.DoubleSide,
      };
    case "clay":
      return {
        color,
        map,
        roughness: isGlazed ? 0.22 : 0.66,
        metalness: 0.0,
        bumpMap,
        bumpScale: quality === "high" ? 0.075 : 0.042,
        roughnessMap,
        clearcoat: isGlazed ? 0.95 : 0.16,
        clearcoatRoughness: isGlazed ? 0.08 : 0.42,
        sheen: 0.12,
        sheenRoughness: 0.65,
        sheenColor: defaultSheen,
        transmission: 0.0,
        thickness: 0.0,
        side: THREE.DoubleSide,
      };
    case "terracotta":
      return {
        color,
        map,
        roughness: isGlazed ? 0.24 : 0.95,
        metalness: 0.03,
        bumpMap,
        bumpScale: quality === "high" ? 0.11 : 0.065,
        roughnessMap,
        clearcoat: isGlazed ? 0.95 : 0.04,
        clearcoatRoughness: isGlazed ? 0.08 : 0.7,
        sheen: 0.06,
        sheenRoughness: 0.9,
        sheenColor: defaultSheen,
        transmission: 0.0,
        thickness: 0.0,
        side: THREE.DoubleSide,
      };
    case "fabric":
      return {
        color,
        map,
        roughness: 0.96,
        metalness: 0.0,
        bumpMap,
        bumpScale: quality === "high" ? 0.095 : 0.055,
        roughnessMap,
        clearcoat: 0.0,
        clearcoatRoughness: 1.0,
        sheen: 0.92,
        sheenRoughness: 0.42,
        sheenColor: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.45),
        transmission: 0.0,
        thickness: 0.0,
        side: THREE.DoubleSide,
      };
    case "mixed-media":
    default:
      return {
        color,
        map,
        roughness: isGlazed ? 0.2 : 0.38,
        metalness: 0.32,
        bumpMap,
        bumpScale: quality === "high" ? 0.042 : 0.025,
        roughnessMap,
        clearcoat: isGlazed ? 0.95 : 0.68,
        clearcoatRoughness: 0.14,
        sheen: 0.22,
        sheenRoughness: 0.45,
        sheenColor: defaultSheen,
        transmission: 0.0,
        thickness: 0.0,
        side: THREE.DoubleSide,
      };
  }
}
