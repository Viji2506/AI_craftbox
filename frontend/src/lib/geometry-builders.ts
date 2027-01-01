"use client";

import * as THREE from "three";
import { DeformationParams, ShapeKind } from "@/types/craft";

/**
 * Builds a smooth, organically curved botanical petal anchored at base (y = 0)
 * extending to tip (y = 1), curving gently outward (+Z) with transverse cupping.
 */
function createPetalGeometry(): THREE.BufferGeometry {
  const segU = 18;
  const segV = 26;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 (base) -> 1 (tip)
    // Teardrop / lily petal half-width: narrow stem base, full belly, graceful pointed tip
    const widthProfile = Math.sin(Math.pow(v, 0.72) * Math.PI) * (1 - 0.14 * Math.pow(v, 3));
    const halfW = 0.44 * widthProfile + 0.015 * (1 - v);
    // Natural outward longitudinal sweep + slight S-tip curl
    const spineZ = Math.pow(v, 1.65) * 0.28 + Math.max(0, v - 0.72) * 0.22;

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1; // -1 -> 1
      const x = u * halfW;
      const y = v * 1.05;
      // Transverse concave cup + delicate central midrib crease + soft edge wave
      const cup = (u * u) * 0.12 * Math.sin(v * Math.PI);
      const midrib = -Math.exp(-Math.abs(u) * 8) * 0.028 * Math.sin(v * Math.PI);
      const edgeRipple = Math.sin(v * Math.PI * 3.5) * 0.015 * (u * u) * v;
      const z = spineZ - cup + midrib + edgeRipple;

      positions.push(x, y, z);
      uvs.push(iu / segU, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an arching botanical leaf anchored at petiole base (y = 0) to tip (y = 1).
 */
function createLeafGeometry(): THREE.BufferGeometry {
  const segU = 14;
  const segV = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const widthProfile = Math.sin(Math.pow(v, 0.65) * Math.PI);
    const halfW = 0.34 * widthProfile + 0.012 * (1 - v);
    // Arch upward then droop gracefully outward
    const y = v * 0.96 - Math.pow(v, 2.4) * 0.16;
    const spineZ = Math.pow(v, 1.5) * 0.42;

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1;
      const x = u * halfW;
      const vFold = Math.abs(u) * 0.075 * Math.sin(v * Math.PI);
      const z = spineZ - vFold;

      positions.push(x, y, z);
      uvs.push(iu / segU, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createStemGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.5, 0),
    new THREE.Vector3(0.03, -0.15, 0.02),
    new THREE.Vector3(-0.02, 0.2, 0.01),
    new THREE.Vector3(0, 0.5, 0),
  ]);
  return new THREE.TubeGeometry(curve, 24, 0.42, 16, false);
}

function smoothLathe(controlPoints: [number, number][], radialSegs = 48): THREE.BufferGeometry {
  const spline = new THREE.SplineCurve(controlPoints.map(([r, y]) => new THREE.Vector2(r, y)));
  return new THREE.LatheGeometry(spline.getPoints(36), radialSegs);
}

function createPotLatheGeometry(): THREE.BufferGeometry {
  return smoothLathe([
    [0.0, -0.62],
    [0.42, -0.62],
    [0.54, -0.35],
    [0.64, 0.0],
    [0.61, 0.34],
    [0.53, 0.5],
    [0.61, 0.61],
    [0.55, 0.64],
    [0.47, 0.48],
    [0.53, 0.0],
    [0.37, -0.52],
    [0.0, -0.52],
  ]);
}

function createVaseLatheGeometry(): THREE.BufferGeometry {
  return smoothLathe([
    [0.0, -0.72],
    [0.36, -0.72],
    [0.56, -0.32],
    [0.6, 0.06],
    [0.32, 0.38],
    [0.22, 0.58],
    [0.37, 0.75],
    [0.31, 0.76],
    [0.17, 0.56],
    [0.48, 0.04],
    [0.31, -0.62],
    [0.0, -0.62],
  ]);
}

function createBowlLatheGeometry(): THREE.BufferGeometry {
  return smoothLathe([
    [0.0, -0.45],
    [0.35, -0.45],
    [0.64, -0.18],
    [0.78, 0.14],
    [0.82, 0.33],
    [0.74, 0.34],
    [0.68, 0.11],
    [0.52, -0.18],
    [0.27, -0.34],
    [0.0, -0.34],
  ]);
}

function createLanternGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.46, 0.46, 1.16, 48, 22, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const pleat = 1 + Math.sin(angle * 14) * 0.075;
    const bulge = 1 + Math.cos((y / 0.6) * (Math.PI / 2)) * 0.38;
    pos.setX(i, x * pleat * bulge);
    pos.setZ(i, z * pleat * bulge);
  }
  geo.computeVertexNormals();
  return geo;
}

function createExtrusionGeometry(depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const outerR = 0.56;
  const innerR = 0.28;
  const pts = 6;
  for (let i = 0; i < pts * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / pts;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.14, depth * 0.4),
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.04,
    bevelThickness: 0.04,
  });
  geo.center();
  return geo;
}

export function buildCraftGeometry(kind: ShapeKind, deformation: DeformationParams): THREE.BufferGeometry {
  let geo: THREE.BufferGeometry;

  switch (kind) {
    case "sphere":
      geo = new THREE.SphereGeometry(0.55, 36, 28);
      break;
    case "cylinder":
      geo = new THREE.CylinderGeometry(0.45, 0.45, 1.0, 32, 14);
      break;
    case "stem":
      geo = createStemGeometry();
      break;
    case "cone":
      geo = new THREE.ConeGeometry(0.5, 1.0, 32, 12);
      break;
    case "box":
      geo = new THREE.BoxGeometry(0.9, 0.9, 0.9, 8, 8, 8);
      break;
    case "torus":
      geo = new THREE.TorusGeometry(0.5, 0.12, 22, 48);
      break;
    case "petal":
      geo = createPetalGeometry();
      break;
    case "leaf":
      geo = createLeafGeometry();
      break;
    case "vase":
      geo = createVaseLatheGeometry();
      break;
    case "pot":
      geo = createPotLatheGeometry();
      break;
    case "bowl":
      geo = createBowlLatheGeometry();
      break;
    case "lantern":
      geo = createLanternGeometry();
      break;
    case "paper-fold":
      geo = new THREE.OctahedronGeometry(0.62, 1);
      break;
    case "extrusion":
      geo = createExtrusionGeometry(deformation.extrudeDepth || 1);
      break;
    default:
      geo = new THREE.SphereGeometry(0.5, 28, 22);
  }

  const bend = deformation?.bend ?? 0;
  const taper = deformation?.taper ?? 0;
  const twist = deformation?.twist ?? 0;

  if (Math.abs(bend) > 0.001 || Math.abs(taper) > 0.001 || Math.abs(twist) > 0.001) {
    const pos = geo.attributes.position;
    geo.computeBoundingBox();
    const minY = geo.boundingBox?.min.y ?? -0.5;
    const maxY = geo.boundingBox?.max.y ?? 0.5;
    const spanY = Math.max(0.001, maxY - minY);

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      const y = pos.getY(i);
      let z = pos.getZ(i);
      const t = (y - minY) / spanY;

      if (Math.abs(taper) > 0.001) {
        const factor = Math.max(0.15, 1 - taper * t * 0.7);
        x *= factor;
        z *= factor;
      }

      if (Math.abs(twist) > 0.001) {
        const ang = twist * (t - 0.5);
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const nx = x * cosA - z * sinA;
        const nz = x * sinA + z * cosA;
        x = nx;
        z = nz;
      }

      if (Math.abs(bend) > 0.001) {
        z += bend * Math.pow(t, 1.7) * 0.5;
      }

      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  return geo;
}
