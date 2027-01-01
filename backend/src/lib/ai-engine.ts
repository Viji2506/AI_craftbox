import {
  AISuggestionCard,
  GuidedBuildPlan,
  GuidedBuildStep,
  KnowledgeEntryDTO,
  MaterialDTO,
  SceneNode,
  ShapeKind,
  StructuredCraftFactors,
  ToolMode,
} from "@/types/craft";
import {
  createClayPotNodes,
  createLanternNodes,
  createLilyNodes,
  createRoseNodes,
  createTerracottaLampNodes,
  READY_TEMPLATES,
} from "@/lib/seed-data";

interface SuggestInput {
  prompt: string;
  material: MaterialDTO;
  knowledge: KnowledgeEntryDTO[];
  factors: StructuredCraftFactors;
  currentNodes?: SceneNode[];
  variationSeed?: number;
  history?: Array<{ role: string; content: string }>;
}

interface SuggestOutput {
  replyText: string;
  suggestions: AISuggestionCard[];
  source: "gemini" | "fallback";
}

interface ModifyInput {
  instruction: string;
  material: MaterialDTO;
  knowledge: KnowledgeEntryDTO[];
  currentNodes: SceneNode[];
  factors: StructuredCraftFactors;
  history?: Array<{ role: string; content: string }>;
}

interface ModifyOutput {
  replyText: string;
  suggestion: AISuggestionCard;
  source: "gemini" | "fallback";
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function getSceneTopAnchor(nodes: SceneNode[]): { hasVessel: boolean; topY: number } {
  const vessel = nodes.find((n) => n.kind === "vase" || n.kind === "pot" || n.kind === "bowl");
  if (vessel) {
    const heightFactor = vessel.kind === "vase" ? 0.72 : vessel.kind === "pot" ? 0.65 : 0.35;
    return {
      hasVessel: true,
      topY: vessel.position[1] + heightFactor * vessel.scale[1],
    };
  }
  const maxY = nodes.reduce((acc, n) => Math.max(acc, n.position[1] + 0.45 * n.scale[1]), 0);
  return { hasVessel: false, topY: maxY };
}

function anchorIncomingNodes(existingNodes: SceneNode[], incomingNodes: SceneNode[]): SceneNode[] {
  if (existingNodes.length === 0 || incomingNodes.length === 0) return incomingNodes;

  const { hasVessel, topY } = getSceneTopAnchor(existingNodes);
  const incomingHasVessel = incomingNodes.some(
    (n) => n.kind === "vase" || n.kind === "pot" || n.kind === "bowl"
  );
  if (incomingHasVessel) return incomingNodes;

  const nonStemIncoming = incomingNodes.filter((n) => n.kind !== "stem");
  const refNodes = nonStemIncoming.length > 0 ? nonStemIncoming : incomingNodes;
  const minMainY = refNodes.reduce((min, n) => Math.min(min, n.position[1]), Infinity);

  // Skip re-shifting if incoming parts are already positioned above the existing rim/top
  if (minMainY >= topY - 0.05) {
    return incomingNodes;
  }

  const scaleMult = hasVessel ? 0.78 : 0.85;
  const yOffset = topY + (hasVessel ? 0.28 : 0.35);

  return incomingNodes.map((n) => ({
    ...n,
    id: uid("placed"),
    position: [
      Number((n.position[0] * scaleMult).toFixed(3)),
      Number((n.position[1] * scaleMult + yOffset).toFixed(3)),
      Number((n.position[2] * scaleMult).toFixed(3)),
    ],
    scale: [
      Number((n.scale[0] * scaleMult).toFixed(3)),
      Number((n.scale[1] * scaleMult).toFixed(3)),
      Number((n.scale[2] * scaleMult).toFixed(3)),
    ],
  }));
}

function buildSystemPrompt(material: MaterialDTO, knowledge: KnowledgeEntryDTO[]): string {
  const kbText = knowledge
    .map(
      (k) =>
        `- ${k.title} (${k.category}): Rules: ${k.designRules} | Techniques: ${k.techniques.join(", ")} | Symbolic: ${k.symbolicMeanings.join(", ")}`
    )
    .join("\n");

  return [
    "You are CraftBox-AI, an expert handicraft designer and 3D procedural spatial architect.",
    "Respond ONLY with valid JSON matching the requested schema.",
    `Selected Material: ${material.name} (${material.slug})`,
    `Malleability: ${material.malleability}`,
    `Construction Techniques: ${material.constructionTechniques.join(", ")}`,
    `Drying/Curing Constraints: ${material.dryingConstraints}`,
    `Compatible 3D Shapes (ONLY use these exact kind values): ${material.compatibleShapes.join(", ")}`,
    `Available Color Shades: ${material.availableColors.map((c) => `${c.name}:${c.hex}`).join(", ")}`,
    `Prompt Hints: ${material.promptHints}`,
    "Retrieved Craft Knowledge Base Entries:",
    kbText || "- Standard studio craft rules apply.",
    "CRITICAL 3D GEOMETRY & COORDINATE RULES (ground plane is y=-1.55, center of craft around y=-0.8 to +1.0):",
    "- 'sphere': radius 0.55 centered at [0,0,0] (y spans -0.55..+0.55).",
    "- 'cylinder': height 1.0 (y -0.5..+0.5), radius 0.45.",
    "- 'cone': height 1.0 (y -0.5..+0.5), base at bottom, pointed tip at top.",
    "- 'box': 0.9x0.9x0.9 centered at [0,0,0].",
    "- 'torus': vertical in XY plane by default (outer radius 0.62). To make a HORIZONTAL ring/collar/rim/foot-ring, MUST set rotation: [1.5708, 0, 0]. Leave rotation [0,0,0] for vertical handles/loops.",
    "- 'petal' & 'leaf': BASE anchored at local y=0, tip extends upward to y=1.05 and curves outward +Z. For radial petals/leaves/wings, MUST set rotationOrder: 'YXZ' and rotation: [tiltRad (0.65..1.25), radialAngleRad (0..6.28), 0] with position: [sin(angle)*r, baseY, cos(angle)*r].",
    "- 'stem': height 1.0 (y -0.5..+0.5), base radius 0.42 — ALWAYS use thin X/Z scale like [0.1, 1.4, 0.1].",
    "- 'pot': lathe vessel y -0.62..+0.64, max radius 0.64.",
    "- 'vase': lathe vessel y -0.72..+0.76, belly radius 0.60, rim radius 0.37.",
    "- 'bowl': lathe vessel y -0.45..+0.34, rim radius 0.82.",
    "- 'lantern': pleated drum y -0.58..+0.58, radius 0.65.",
    "- 'paper-fold': faceted octahedron radius 0.62.",
    "- 'extrusion': 6-point star in XY plane, radius 0.56 (set rotation: [1.5708, 0, 0] to lie flat).",
    "- VESSELS & LAMPS: ALWAYS use 'pot', 'vase', 'bowl', or 'lantern' for pottery/cups/lamps instead of generic spheres.",
    "- FLAT BASES/PADS: Use thin 'cylinder' (e.g. scale [1.4, 0.08, 1.4]) or shallow 'bowl', NEVER unrotated vertical 'petal'.",
    "- DEFORMATION: Default to { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 }. NEVER put taper on torus, cylinder collars, bases, or extrusion stars; only use mild bend (0.1..0.35) on petals, leaves, or spouts.",
    "- JOINTS: All parts MUST physically touch or overlap slightly (no floating disconnected shapes!). Stack vertically so nextPartCenterY - nextHalfHeight ≈ prevPartCenterY + prevHalfHeight.",
    "- DETAIL: Build clean, recognizable silhouettes (5 to 10 well-aligned nodes per concept) with distinct base, main body, and accent details.",
  ].join("\n");
}

const ALL_SHAPES: ShapeKind[] = [
  "petal",
  "leaf",
  "stem",
  "pot",
  "bowl",
  "vase",
  "sphere",
  "cylinder",
  "torus",
  "cone",
  "box",
  "paper-fold",
  "lantern",
  "extrusion",
];

function clampShape(kind: string, compatible: ShapeKind[]): ShapeKind {
  const clean = kind.trim().toLowerCase();
  if (ALL_SHAPES.includes(clean as ShapeKind)) return clean as ShapeKind;
  if (clean.includes("cube") || clean.includes("rect")) return "box";
  if (clean.includes("ring") || clean.includes("handle") || clean.includes("donut")) return "torus";
  if (clean.includes("ball") || clean.includes("orb")) return "sphere";
  if (clean.includes("tube") || clean.includes("disc")) return "cylinder";
  return compatible[0] ?? "cylinder";
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function sanitizeSceneNodes(nodes: unknown, material: MaterialDTO): SceneNode[] {
  if (!Array.isArray(nodes)) return [];
  return nodes.slice(0, 28).map((raw, idx) => {
    const n = (raw ?? {}) as Record<string, unknown>;
    const rawPos = Array.isArray(n.position) && n.position.length === 3 ? n.position : [0, idx * 0.2, 0];
    const rawRot = Array.isArray(n.rotation) && n.rotation.length === 3 ? n.rotation : [0, 0, 0];
    const rawScl = Array.isArray(n.scale) && n.scale.length === 3 ? n.scale : [0.8, 0.8, 0.8];
    const def = (n.deformation ?? {}) as Record<string, unknown>;

    return {
      id: typeof n.id === "string" && n.id ? n.id : uid("node"),
      name: typeof n.name === "string" && n.name ? n.name : `Craft Part ${idx + 1}`,
      kind: clampShape(String(n.kind ?? ""), material.compatibleShapes),
      position: [
        clampNum(rawPos[0], -4.5, 4.5, 0),
        clampNum(rawPos[1], -4.5, 4.5, 0),
        clampNum(rawPos[2], -4.5, 4.5, 0),
      ],
      rotation: [
        clampNum(rawRot[0], -6.3, 6.3, 0),
        clampNum(rawRot[1], -6.3, 6.3, 0),
        clampNum(rawRot[2], -6.3, 6.3, 0),
      ],
      rotationOrder: n.rotationOrder === "YXZ" ? "YXZ" : "XYZ",
      scale: [
        clampNum(rawScl[0], 0.04, 4.0, 0.6),
        clampNum(rawScl[1], 0.04, 4.0, 0.6),
        clampNum(rawScl[2], 0.04, 4.0, 0.6),
      ],
      color: typeof n.color === "string" && /^#[0-9a-fA-F]{6}$/.test(n.color) ? n.color : material.defaultColor,
      emissive: typeof n.emissive === "string" && /^#[0-9a-fA-F]{6}$/.test(n.emissive) ? n.emissive : undefined,
      emissiveIntensity: typeof n.emissiveIntensity === "number" ? clampNum(n.emissiveIntensity, 0, 3, 0) : undefined,
      deformation: {
        bend: clampNum(def.bend, -1, 1, 0),
        taper: clampNum(def.taper, -0.6, 0.8, 0),
        twist: clampNum(def.twist, -2, 2, 0),
        extrudeDepth: clampNum(def.extrudeDepth, 0.2, 3, 1),
        glaze: Boolean(def.glaze),
      },
      visible: true,
    };
  });
}

function parseInlineImage(dataUrl?: string): { mimeType: string; data: string } | null {
  if (!dataUrl) return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

async function callGeminiJson<T>(
  systemPrompt: string,
  userPrompt: string,
  imageDataUrl?: string
): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [{ text: userPrompt }];
  const inlineImg = parseInlineImage(imageDataUrl);
  if (inlineImg) {
    parts.push({ inlineData: inlineImg });
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts }],
            generationConfig: {
              temperature: 0.42,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!res.ok) {
        console.warn(`[ai-engine] Gemini HTTP ${res.status} (attempt ${attempt + 1})`);
        if ((res.status === 429 || res.status >= 500) && attempt === 0) {
          await new Promise((r) => setTimeout(r, 1200));
          continue;
        }
        return null;
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return null;
      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      return JSON.parse(cleaned) as T;
    } catch (err) {
      console.warn("[ai-engine] Gemini fallback:", err instanceof Error ? err.message : err);
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

const COLOR_KEYWORDS: Array<[RegExp, string]> = [
  [/blush|pastel pink|sakura|cherry blossom/, "#f4a6b8"],
  [/pink|rose quartz|magenta/, "#f2849e"],
  [/crimson|red|ruby|scarlet/, "#d9384a"],
  [/burgundy|maroon|wine/, "#8e1c31"],
  [/coral|peach|salmon/, "#f47c5d"],
  [/ivory|white|pearl|bridal|snow/, "#f8f4ec"],
  [/cream|oat|linen|beige/, "#ece3d3"],
  [/gold|saffron|yellow|sunflower|marigold/, "#eab308"],
  [/amber|orange|tangerine/, "#f59e0b"],
  [/terracotta|sienna|rust|burnt/, "#c6633f"],
  [/mint/, "#98d8b7"],
  [/sage|celadon|eucalyptus/, "#76998c"],
  [/green|forest|emerald|leaf|moss/, "#4d7c59"],
  [/olive/, "#767b4d"],
  [/teal|turquoise|peacock/, "#35787c"],
  [/sky|baby blue/, "#89a8d0"],
  [/indigo|royal|blue|cobalt/, "#4f46e5"],
  [/navy|midnight/, "#28326b"],
  [/lavender|lilac/, "#c4b5fd"],
  [/purple|violet|plum|aubergine/, "#8b5cf6"],
  [/charcoal|black|obsidian|dark/, "#383d4a"],
  [/silver|grey|gray|stone/, "#b8c0cc"],
  [/copper|brass|bronze/, "#c29b48"],
];

function detectColorFromText(text: string, material: MaterialDTO): string | null {
  const lower = text.toLowerCase();
  const matMatch = material.availableColors.find((c) => lower.includes(c.name.toLowerCase()));
  if (matMatch) return matMatch.hex;
  for (const [rx, hex] of COLOR_KEYWORDS) {
    if (rx.test(lower)) return hex;
  }
  return null;
}

function buildLotusOrSunflowerNodes(petalColor: string, coreColor: string, petalCount = 10): SceneNode[] {
  const nodes: SceneNode[] = [
    {
      id: uid("stem"),
      name: "Sturdy Botanical Stem",
      kind: "stem",
      position: [0, -0.45, 0],
      rotation: [0, 0, 0],
      scale: [0.12, 1.45, 0.12],
      color: "#4d7c59",
      deformation: { bend: 0, taper: 0.1, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: uid("core"),
      name: "Textured Seed Dome",
      kind: "sphere",
      position: [0, 0.34, 0],
      rotation: [0, 0, 0],
      scale: [0.36, 0.18, 0.36],
      color: coreColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: uid("leaf-pad"),
      name: "Broad Base Leaf",
      kind: "leaf",
      position: [0, -0.32, 0],
      rotation: [1.05, 0.5, 0],
      rotationOrder: "YXZ",
      scale: [0.85, 0.9, 0.85],
      color: "#5f8d6b",
      deformation: { bend: 0.12, taper: 0.1, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
  ];
  for (let i = 0; i < petalCount; i++) {
    const a = (i * Math.PI * 2) / petalCount;
    const isOuter = i % 2 === 0;
    nodes.push({
      id: uid("petal"),
      name: `${isOuter ? "Outer" : "Inner"} Petal ${i + 1}`,
      kind: "petal",
      position: [Math.sin(a) * 0.16, 0.3, Math.cos(a) * 0.16],
      rotation: [isOuter ? 1.15 : 0.78, a, 0],
      rotationOrder: "YXZ",
      scale: isOuter ? [0.68, 0.84, 0.75] : [0.58, 0.72, 0.7],
      color: petalColor,
      deformation: { bend: isOuter ? 0.22 : 0.12, taper: 0.05, twist: 0, extrudeDepth: 1 },
      visible: true,
    });
  }
  return nodes;
}

function buildMugWithHandleNodes(bodyColor: string, accentColor: string): SceneNode[] {
  return [
    {
      id: uid("mug-body"),
      name: "Hand-Thrown Mug Body",
      kind: "pot",
      position: [0, -0.05, 0],
      rotation: [0, 0, 0],
      scale: [0.92, 1.12, 0.92],
      color: bodyColor,
      deformation: { bend: 0, taper: -0.06, twist: 0, extrudeDepth: 1, glaze: true },
      visible: true,
    },
    {
      id: uid("mug-handle"),
      name: "Sculpted Side Handle",
      kind: "torus",
      position: [0.62, 0.02, 0],
      rotation: [0, 0, -Math.PI / 2],
      scale: [0.52, 0.44, 0.55],
      color: accentColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1, glaze: true },
      visible: true,
    },
    {
      id: uid("mug-rim"),
      name: "Glazed Rim Accent",
      kind: "torus",
      position: [0, 0.63, 0],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.64, 0.64, 0.4],
      color: accentColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1, glaze: true },
      visible: true,
    },
    {
      id: uid("mug-saucer"),
      name: "Matching Coaster Saucer",
      kind: "bowl",
      position: [0, -0.78, 0],
      rotation: [0, 0, 0],
      scale: [1.18, 0.35, 1.18],
      color: accentColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1, glaze: true },
      visible: true,
    },
  ];
}

function buildButterflyNodes(wingColor: string, accentColor: string): SceneNode[] {
  return [
    {
      id: uid("bf-body"),
      name: "Sculpted Thorax & Body",
      kind: "cylinder",
      position: [0, 0, 0],
      rotation: [Math.PI / 2.2, 0, 0],
      scale: [0.1, 0.85, 0.1],
      color: "#383d4a",
      deformation: { bend: 0.15, taper: 0.2, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: uid("bf-wing-ul"),
      name: "Upper Left Wing",
      kind: "petal",
      position: [-0.06, 0.12, 0.05],
      rotation: [1.05, -1.35, 0],
      rotationOrder: "YXZ",
      scale: [1.05, 1.08, 0.8],
      color: wingColor,
      deformation: { bend: 0.15, taper: -0.1, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: uid("bf-wing-ur"),
      name: "Upper Right Wing",
      kind: "petal",
      position: [0.06, 0.12, 0.05],
      rotation: [1.05, 1.35, 0],
      rotationOrder: "YXZ",
      scale: [1.05, 1.08, 0.8],
      color: wingColor,
      deformation: { bend: 0.15, taper: -0.1, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: uid("bf-wing-ll"),
      name: "Lower Left Wing",
      kind: "petal",
      position: [-0.05, -0.08, -0.04],
      rotation: [1.22, -2.05, 0],
      rotationOrder: "YXZ",
      scale: [0.78, 0.82, 0.72],
      color: accentColor,
      deformation: { bend: 0.12, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: uid("bf-wing-lr"),
      name: "Lower Right Wing",
      kind: "petal",
      position: [0.05, -0.08, -0.04],
      rotation: [1.22, 2.05, 0],
      rotationOrder: "YXZ",
      scale: [0.78, 0.82, 0.72],
      color: accentColor,
      deformation: { bend: 0.12, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
  ];
}

function buildFigurineNodes(primaryColor: string, accentColor: string): SceneNode[] {
  return [
    {
      id: uid("fig-base"),
      name: "Rounded Plinth Base",
      kind: "cylinder",
      position: [0, -0.78, 0],
      rotation: [0, 0, 0],
      scale: [0.8, 0.16, 0.8],
      color: accentColor,
      deformation: { bend: 0, taper: 0.1, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: uid("fig-torso"),
      name: "Sculpted Figurine Body",
      kind: "sphere",
      position: [0, -0.25, 0],
      rotation: [0, 0, 0],
      scale: [0.82, 0.92, 0.78],
      color: primaryColor,
      deformation: { bend: 0, taper: 0.15, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: uid("fig-head"),
      name: "Head Sphere",
      kind: "sphere",
      position: [0, 0.42, 0],
      rotation: [0, 0, 0],
      scale: [0.58, 0.56, 0.56],
      color: primaryColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: uid("fig-crown"),
      name: "Festive Crown / Hat",
      kind: "cone",
      position: [0, 0.86, 0],
      rotation: [0, 0, 0],
      scale: [0.42, 0.46, 0.42],
      color: accentColor,
      deformation: { bend: 0.18, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: uid("fig-collar"),
      name: "Scarf / Collar Ring",
      kind: "torus",
      position: [0, 0.16, 0],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.46, 0.46, 0.55],
      color: accentColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
  ];
}

function buildBouquetCenterpieceNodes(petalColor: string, vaseColor: string): SceneNode[] {
  const flower = createLilyNodes(petalColor, "#fffaf3").map((n) => ({
    ...n,
    id: uid("bq-fl"),
    position: [n.position[0], n.position[1] + 0.45, n.position[2]] as [number, number, number],
    scale: [n.scale[0] * 0.82, n.scale[1] * 0.82, n.scale[2] * 0.82] as [number, number, number],
  }));
  const vase: SceneNode[] = [
    {
      id: uid("bq-vase"),
      name: "Weighted Centerpiece Vase",
      kind: "vase",
      position: [0, -0.58, 0],
      rotation: [0, 0, 0],
      scale: [0.85, 0.9, 0.85],
      color: vaseColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
  ];
  return [...vase, ...flower];
}

function buildVesselNodes(
  kind: "pot" | "vase" | "bowl",
  primaryColor: string,
  accentColor: string,
  glaze = false
): SceneNode[] {
  if (kind === "pot") return createClayPotNodes(primaryColor, accentColor);
  return [
    {
      id: uid("foot"),
      name: "Stabilized Foot Ring",
      kind: "cylinder",
      position: [0, -0.74, 0],
      rotation: [0, 0, 0],
      scale: [0.64, 0.16, 0.64],
      color: accentColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1, glaze },
      visible: true,
    },
    {
      id: uid("vessel"),
      name: `Handcrafted ${kind[0].toUpperCase()}${kind.slice(1)}`,
      kind,
      position: [0, -0.08, 0],
      rotation: [0, 0, 0],
      scale: kind === "vase" ? [0.95, 1.35, 0.95] : [1.24, 0.72, 1.24],
      color: primaryColor,
      deformation: { bend: 0, taper: 0.06, twist: 0, extrudeDepth: 1, glaze },
      visible: true,
    },
    {
      id: uid("collar"),
      name: "Decorative Rim Collar",
      kind: "torus",
      position: [0, kind === "vase" ? 0.86 : 0.18, 0],
      rotation: [Math.PI / 2, 0, 0],
      scale: kind === "vase" ? [0.42, 0.42, 0.36] : [1.0, 1.0, 0.34],
      color: accentColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1, glaze },
      visible: true,
    },
  ];
}

function buildOrigamiFoldNodes(primaryColor: string, accentColor: string): SceneNode[] {
  return [
    {
      id: uid("fold-core"),
      name: "Origami Faceted Core",
      kind: "paper-fold",
      position: [0, -0.05, 0],
      rotation: [0, 0.35, 0],
      scale: [1.05, 1.05, 1.05],
      color: primaryColor,
      deformation: { bend: 0.08, taper: 0.08, twist: 0.35, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: uid("fold-star"),
      name: "Extruded Star Crest",
      kind: "extrusion",
      position: [0, 0.56, 0],
      rotation: [Math.PI / 2, 0.3, 0],
      scale: [0.75, 0.75, 0.75],
      color: accentColor,
      deformation: { bend: 0, taper: 0, twist: 0.25, extrudeDepth: 1.2 },
      visible: true,
    },
    {
      id: uid("fold-plinth"),
      name: "Geometric Base Ring",
      kind: "torus",
      position: [0, -0.68, 0],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.72, 0.72, 0.45],
      color: accentColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
  ];
}

function adaptNodesToCompatibleShapes(nodes: SceneNode[], material: MaterialDTO): SceneNode[] {
  return nodes.map((n) => ({
    ...n,
    kind: clampShape(n.kind, material.compatibleShapes),
  }));
}

function buildFallbackSuggestions(input: SuggestInput): AISuggestionCard[] {
  const { prompt, material, knowledge, factors, variationSeed = 0, history = [] } = input;
  const recentHistory = history
    .slice(-4)
    .map((h) => h.content)
    .join(" ");
  const text = `${prompt} ${factors.occasion} ${factors.style} ${factors.intent} ${recentHistory}`.toLowerCase();

  const explicitHex = detectColorFromText(prompt, material);
  const c0 = explicitHex
    ? { name: "Requested Shade", hex: explicitHex }
    : material.availableColors[variationSeed % material.availableColors.length] ?? {
        name: "Primary Tone",
        hex: material.defaultColor,
      };
  const c1 = material.availableColors[(variationSeed + 3) % material.availableColors.length] ?? c0;
  const c2 = material.availableColors[(variationSeed + 7) % material.availableColors.length] ?? c0;
  const kb0 = knowledge[0];

  // 1. Butterfly / Winged craft
  if (/butterfly|moth|wing|dragonfly/.test(text)) {
    return [
      {
        id: uid("sug"),
        rank: 1,
        title: `${c0.name} Sculpted ${material.name.split(" ")[0]} Butterfly`,
        summary: `Symmetrical four-wing botanical ornament tailored for ${factors.occasion || "wall or gift decor"}.`,
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c0, c1, c2],
        textureNote: `${material.textureType} finish accentuates curved wing veins.`,
        steps: [
          "Cut two large upper wings and two compact lower wings with mirrored curvature.",
          "Score light radial wing ribs and curl tips slightly upward.",
          "Wrap central body cylinder and attach paired wings symmetrically.",
        ],
        materialList: [
          { item: `${material.name} (${c0.name} & ${c1.name})`, quantity: "2 sheets / cuts" },
          { item: "Floral Wire & Craft Glue", quantity: "1 set" },
        ],
        modifications: ["Swap lower wings to Saffron Gold", "Increase wing bend for mid-flight pose"],
        scenePatch: adaptNodesToCompatibleShapes(buildButterflyNodes(c0.hex, c1.hex), material),
        status: "pending",
      },
      {
        id: uid("sug"),
        rank: 2,
        title: `Origami ${c1.name} Winged Star Accent`,
        summary: "Alternative faceted geometric interpretation with crisp folds.",
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c1, c2, c0],
        textureNote: "Faceted specular planes highlight fold angles.",
        steps: ["Fold central jewel core", "Mount star crest", "Seal edges cleanly"],
        materialList: [{ item: material.name, quantity: "2 sheets" }],
        modifications: ["Add hanging thread loop"],
        scenePatch: adaptNodesToCompatibleShapes(buildOrigamiFoldNodes(c1.hex, c2.hex), material),
        status: "pending",
      },
    ];
  }

  // 2. Rose
  if (/rose|romantic|valentine/.test(text)) {
    const primary = explicitHex || (variationSeed % 2 === 0 ? "#d9384a" : c0.hex);
    return [
      {
        id: uid("sug"),
        rank: 1,
        title: `Layered Keepsake ${material.name.split(" ")[0]} Rose`,
        summary: `Multi-tier spiral bloom crafted for ${factors.occasion || "romantic gifting"} with ${factors.intent || "timeless warmth"}.`,
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [
          { name: "Primary Bloom", hex: primary },
          c1,
          { name: "Forest Leaf", hex: "#4d7c59" },
        ],
        textureNote: `${material.textureType} finish adds natural velvety petal depth.`,
        steps: READY_TEMPLATES[1].steps,
        materialList: READY_TEMPLATES[1].materialList,
        modifications: [
          "Open outer petals wider for full bloom",
          "Try Blush Petal or Burgundy Velvet shade",
          "Add a weighted centerpiece vase",
        ],
        scenePatch: adaptNodesToCompatibleShapes(createRoseNodes("#8e1c31", primary, c1.hex), material),
        status: "pending",
      },
      {
        id: uid("sug"),
        rank: 2,
        title: `Tabletop Rose Centerpiece in Vase`,
        summary: "Pairs a sculpted bloom with a balanced pedestal vase for reception tables.",
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c1, c2, c0],
        textureNote: "Contrasting matte vase grounds the delicate blossom.",
        steps: [
          "Build weighted pedestal vase base first.",
          "Assemble layered bloom on wrapped wire stem.",
          "Seat stem securely into vase neck.",
        ],
        materialList: [
          { item: `${material.name} (${primary})`, quantity: "3 units" },
          { item: "Weighted Base Vase", quantity: "1 piece" },
        ],
        modifications: ["Swap vase shade to Ivory or Charcoal"],
        scenePatch: adaptNodesToCompatibleShapes(buildBouquetCenterpieceNodes(primary, c2.hex), material),
        status: "pending",
      },
    ];
  }

  // 3. Lotus / Sunflower / Daisy
  if (/lotus|sunflower|daisy|marigold|mandala/.test(text)) {
    const isSun = /sunflower|marigold/.test(text);
    const petalHex = explicitHex || (isSun ? "#eab308" : "#f4a6b8");
    const coreHex = isSun ? "#423937" : "#f59e0b";
    return [
      {
        id: uid("sug"),
        rank: 1,
        title: isSun ? `Radiant ${material.name.split(" ")[0]} Sunflower` : `Serene ${material.name.split(" ")[0]} Lotus`,
        summary: `10-petal radial rosette around a sculpted seed dome for ${factors.occasion || "festive decor"}.`,
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [{ name: "Petal Shade", hex: petalHex }, { name: "Center Core", hex: coreHex }, c1],
        textureNote: `${material.textureType} grain catches directional studio light across all 10 petals.`,
        steps: [
          "Shape rounded seed dome center and wrap sturdy stem.",
          "Attach 5 inner petals at 72-degree intervals.",
          "Stagger 5 outer arching petals underneath and finish with broad base leaf.",
        ],
        materialList: [
          { item: `${material.name} (Petals)`, quantity: "3 sheets / 200 g" },
          { item: "Core & Leaf Accent", quantity: "1 unit" },
        ],
        modifications: ["Increase petal count", "Tilt petals flatter for floating lotus look"],
        scenePatch: adaptNodesToCompatibleShapes(buildLotusOrSunflowerNodes(petalHex, coreHex, 10), material),
        status: "pending",
      },
      {
        id: uid("sug"),
        rank: 2,
        title: `Compact 6-Petal Blossom`,
        summary: "Minimalist quicker build suited for beginners and party favors.",
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c1, c0, c2],
        textureNote: "Clean 6-petal geometry with prominent golden stamens.",
        steps: READY_TEMPLATES[0].steps,
        materialList: READY_TEMPLATES[0].materialList,
        modifications: ["Change petal shade to Coral Peach"],
        scenePatch: adaptNodesToCompatibleShapes(createLilyNodes(c1.hex, c0.hex), material),
        status: "pending",
      },
    ];
  }

  // 4. Lily / Flower / Wedding Bouquet
  if (/lily|flower|petal|bouquet|wedding|blossom|floral|centerpiece/.test(text)) {
    const petalHex = explicitHex || (variationSeed % 3 === 1 ? "#f4a6b8" : "#f8f4ec");
    const isCenterpiece =
      !input.currentNodes?.some((n) => n.kind === "vase" || n.kind === "pot" || n.kind === "bowl") &&
      (/bouquet|centerpiece|vase|table/.test(text) || variationSeed % 3 === 2);
    return [
      {
        id: uid("sug"),
        rank: 1,
        title: isCenterpiece
          ? `${factors.style || "Botanical"} Lily Centerpiece Vase`
          : `${factors.style || "Sculpted"} ${material.name.split(" ")[0]} Lily`,
        summary: `Tailored for ${factors.occasion || "wedding & celebration"} — balances curved outward petals, golden stamens, and ${factors.intent || "organic purity"}.`,
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [{ name: "Primary Petal", hex: petalHex }, c1, c2],
        textureNote: `${material.textureType} finish (roughness ${material.finishRoughness}) highlights radial petal curvature.`,
        steps: kb0 ? [kb0.stepsSummary, ...READY_TEMPLATES[0].steps.slice(1)] : READY_TEMPLATES[0].steps,
        materialList: READY_TEMPLATES[0].materialList,
        modifications: [
          "Open outer petals wider for full bloom",
          "Tint petals Blush Petal or Lavender Mist",
          "Mount inside a weighted clay vase",
        ],
        scenePatch: adaptNodesToCompatibleShapes(
          isCenterpiece ? buildBouquetCenterpieceNodes(petalHex, c2.hex) : createLilyNodes(petalHex, "#fffaf3"),
          material
        ),
        status: "pending",
      },
      {
        id: uid("sug"),
        rank: 2,
        title: `Multi-Tier Romantic Rose Variant`,
        summary: "Lush 18-petal concentric bloom alternative for bouquets and keepsakes.",
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c1, c0, c2],
        textureNote: "Multi-layered cupping creates deep ambient shadow pockets.",
        steps: READY_TEMPLATES[1].steps,
        materialList: READY_TEMPLATES[1].materialList,
        modifications: ["Try Crimson Rose or Coral Peach"],
        scenePatch: adaptNodesToCompatibleShapes(createRoseNodes("#8e1c31", c1.hex, c2.hex), material),
        status: "pending",
      },
    ];
  }

  // 5. Mug / Cup with Handle
  if (/mug|cup|tea|coffee|handle/.test(text)) {
    return [
      {
        id: uid("sug"),
        rank: 1,
        title: `${factors.style || "Artisan"} ${material.name.split(" ")[0]} Mug & Saucer`,
        summary: `Ergonomic vessel with sculpted side loop handle and matching saucer coaster.`,
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c0, c1, c2],
        textureNote: `Glazed ${material.textureType} finish protects against moisture.`,
        steps: [
          "Form smooth cylindrical-tapered cup wall (8 mm thickness) and round the drinking lip.",
          "Roll uniform coil handle and attach using slip-and-score at upper & lower anchors.",
          "Shape matching saucer dish and cure slowly 36-48 hours before sealing.",
        ],
        materialList: [
          { item: `${material.name} (${c0.name})`, quantity: "450 g" },
          { item: `Accent Trim (${c1.name})`, quantity: "120 g" },
          { item: "Waterproof Ceramic Sealant", quantity: "30 ml" },
        ],
        modifications: ["Enable Glaze sheen in preview", "Widen cup into soup mug"],
        scenePatch: adaptNodesToCompatibleShapes(buildMugWithHandleNodes(c0.hex, c1.hex), material),
        status: "pending",
      },
      {
        id: uid("sug"),
        rank: 2,
        title: `Minimalist Handleless Tea Bowl`,
        summary: "Japanese-inspired chawan bowl silhouette with grounded foot ring.",
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c1, c2, c0],
        textureNote: "Tactile natural exterior paired with smooth interior curve.",
        steps: ["Pinch open bowl wall", "Attach foot ring", "Cure slowly away from drafts"],
        materialList: [{ item: material.name, quantity: "380 g" }],
        modifications: ["Add celadon rim ring"],
        scenePatch: adaptNodesToCompatibleShapes(buildVesselNodes("bowl", c1.hex, c2.hex, true), material),
        status: "pending",
      },
    ];
  }

  // 6. Lamp / Diya / Lantern
  if (/lamp|diya|lantern|light|festival|diwali|ornament|hanging|candle/.test(text)) {
    const isDiya = material.slug === "terracotta" || /diya|oil|candle/.test(text);
    return [
      {
        id: uid("sug"),
        rank: 1,
        title: isDiya ? `Carved ${c0.name} Festive Diya Lamp` : `Pleated ${c0.name} Festival Lantern`,
        summary: `Warm glowing centerpiece for ${factors.occasion || "evening celebrations"} (${factors.intent || "welcoming ambient light"}).`,
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c0, c1, c2],
        textureNote: isDiya
          ? "Porous terracotta body with glowing wick flame preview."
          : "Pleated translucent drum anchored by contrasting collars.",
        steps: isDiya ? READY_TEMPLATES[3].steps : READY_TEMPLATES[4].steps,
        materialList: isDiya ? READY_TEMPLATES[3].materialList : READY_TEMPLATES[4].materialList,
        modifications: ["Toggle Glaze finish on terracotta", "Swap lantern drum to Saffron or Crimson"],
        scenePatch: adaptNodesToCompatibleShapes(
          isDiya ? createTerracottaLampNodes(c0.hex, c1.hex) : createLanternNodes(c0.hex, c1.hex),
          material
        ),
        status: "pending",
      },
      {
        id: uid("sug"),
        rank: 2,
        title: isDiya ? `Hanging Celebration Lantern` : `Geometric Origami Pendant`,
        summary: "Complementary hanging silhouette for entryways and balconies.",
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c1, c2, c0],
        textureNote: "Crisp faceted surfaces catch warm downward spotlights.",
        steps: ["Prepare modular pleated or faceted panels", "Lock collars", "Attach suspension loop"],
        materialList: [{ item: material.name, quantity: "2 units" }],
        modifications: ["Twist top crest for spiral geometry"],
        scenePatch: adaptNodesToCompatibleShapes(
          isDiya ? createLanternNodes(c1.hex, c2.hex) : buildOrigamiFoldNodes(c1.hex, c2.hex),
          material
        ),
        status: "pending",
      },
    ];
  }

  // 7. Figurine / Owl / Doll
  if (/owl|bird|figurine|doll|snowman|animal|statue|character/.test(text)) {
    return [
      {
        id: uid("sug"),
        rank: 1,
        title: `Sculpted ${c0.name} Studio Figurine`,
        summary: `Charming stacked tabletop sculpture with plinth base, scarf ring, and festive crown.`,
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c0, c1, c2],
        textureNote: `Hand-shaped ${material.textureType} surface preserves artisan charm.`,
        steps: [
          "Roll firm plinth base and join torso sphere using slip-and-score or dowel pin.",
          "Attach head sphere and wrap scarf collar around the neck seam.",
          "Sculpt conical hat/crest and dry slowly before painting.",
        ],
        materialList: [
          { item: `${material.name} (${c0.name})`, quantity: "400 g" },
          { item: `Accent (${c1.name})`, quantity: "100 g" },
        ],
        modifications: ["Tilt hat cone playfully", "Scale wider for chunky desk buddy"],
        scenePatch: adaptNodesToCompatibleShapes(buildFigurineNodes(c0.hex, c1.hex), material),
        status: "pending",
      },
      {
        id: uid("sug"),
        rank: 2,
        title: `Minimalist Origami Totem`,
        summary: "Clean geometric faceted sculpture variant.",
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c1, c2, c0],
        textureNote: "Crisp faceted facets.",
        steps: ["Fold faceted base", "Mount star crest", "Anchor to base ring"],
        materialList: [{ item: material.name, quantity: "2 sheets" }],
        modifications: ["Increase twist angle"],
        scenePatch: adaptNodesToCompatibleShapes(buildOrigamiFoldNodes(c1.hex, c2.hex), material),
        status: "pending",
      },
    ];
  }

  // 8. Default smart match: Folded/Origami for Paper & Fabric, Vessels for Clay & Terracotta, Centerpiece for Mixed Media
  const vesselKind: "pot" | "vase" | "bowl" = /vase|tall|amphora|bottle/.test(text)
    ? "vase"
    : /bowl|dish|tray|plate/.test(text)
      ? "bowl"
      : "pot";

  if ((material.slug === "paper" || material.slug === "fabric") && !/pot|vase|bowl/.test(text)) {
    const useBloom = variationSeed % 2 === 1;
    return [
      {
        id: uid("sug"),
        rank: 1,
        title: useBloom
          ? `${c0.name} Botanical Keepsake Bloom`
          : `${factors.style || "Architectural"} ${c0.name} Origami Sculpture`,
        summary: `Bespoke ${material.slug} craft for ${factors.occasion || "decor & gifting"} — ${material.malleability.split(";")[0]}.`,
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c0, c1, c2],
        textureNote: `${material.textureType} grain with soft edge highlights.`,
        steps: [
          `Cut and score ${material.slug} panels to template ratios.`,
          `Apply ${material.constructionTechniques[0] ?? "folding"} and ${material.constructionTechniques[1] ?? "joinery"}.`,
          `Curing note: ${material.dryingConstraints}`,
        ],
        materialList: [
          { item: `${material.name} (${c0.name})`, quantity: "3 sheets" },
          { item: `Accent (${c1.name})`, quantity: "1 sheet" },
          { item: "Craft Adhesive & Bone Folder", quantity: "1 set" },
        ],
        modifications: ["Increase twist for spiral sculpture", "Switch to Paper Lily floral arrangement"],
        scenePatch: adaptNodesToCompatibleShapes(
          useBloom ? createLilyNodes(c0.hex, c1.hex) : buildOrigamiFoldNodes(c0.hex, c1.hex),
          material
        ),
        status: "pending",
      },
      {
        id: uid("sug"),
        rank: 2,
        title: `${c1.name} Pleated Hanging Lantern`,
        summary: "Warm luminous geometric lantern variant.",
        materialSlug: material.slug,
        compatibleShapes: material.compatibleShapes.slice(0, 5),
        colors: [c1, c2, c0],
        textureNote: "Translucent pleated walls diffuse light evenly.",
        steps: READY_TEMPLATES[4].steps,
        materialList: READY_TEMPLATES[4].materialList,
        modifications: ["Swap collar color"],
        scenePatch: adaptNodesToCompatibleShapes(createLanternNodes(c1.hex, c2.hex), material),
        status: "pending",
      },
    ];
  }

  return [
    {
      id: uid("sug"),
      rank: 1,
      title: `${factors.style || "Artisan"} ${c0.name} ${vesselKind[0].toUpperCase()}${vesselKind.slice(1)}`,
      summary: `Balanced ${vesselKind} form tailored for ${factors.occasion || "studio & home display"} — respects ${material.dryingConstraints.split(";")[0]}.`,
      materialSlug: material.slug,
      compatibleShapes: material.compatibleShapes.slice(0, 5),
      colors: [c0, c1, c2],
      textureNote: `${material.textureType} surface with realistic tactile roughness (${material.finishRoughness}).`,
      steps: [
        `Condition ${material.name} evenly to remove air pockets.`,
        `Build ${vesselKind} silhouette using ${material.constructionTechniques[0] ?? "coiling"}.`,
        `Join flared ${c1.name} collar and foot ring cleanly.`,
        `Cure carefully: ${material.dryingConstraints}`,
      ],
      materialList: [
        { item: `${material.name} (${c0.name})`, quantity: "550 g" },
        { item: `Accent Trim (${c1.name})`, quantity: "90 g" },
        { item: "Rib Scraper & Damp Sponge", quantity: "1 set" },
      ],
      modifications: ["Toggle Glaze finish", "Add side mug handle", "Check wall thickness with Cut tool"],
      scenePatch: adaptNodesToCompatibleShapes(
        buildVesselNodes(vesselKind, c0.hex, c1.hex, material.slug === "terracotta"),
        material
      ),
      status: "pending",
    },
    {
      id: uid("sug"),
      rank: 2,
      title: `Flared ${c1.name} Trinket Bowl`,
      summary: "Wide open bowl silhouette highlighting organic handmade rim curves.",
      materialSlug: material.slug,
      compatibleShapes: material.compatibleShapes.slice(0, 5),
      colors: [c1, c2, c0],
      textureNote: "Subtle surface micro-bump catches angled studio shadows.",
      steps: ["Pinch balanced circular base", "Flare walls 35 degrees", "Burnish rim and cure slowly"],
      materialList: [{ item: material.name, quantity: "450 g" }],
      modifications: ["Use cross-section Cut tool to inspect wall thickness"],
      scenePatch: adaptNodesToCompatibleShapes(buildVesselNodes("bowl", c1.hex, c2.hex, false), material),
      status: "pending",
    },
  ];
}

export async function generateCraftSuggestions(input: SuggestInput): Promise<SuggestOutput> {
  const sys = buildSystemPrompt(input.material, input.knowledge);
  const existingNodes = input.currentNodes ?? [];
  const hasExisting = existingNodes.length > 0;
  const { hasVessel, topY } = hasExisting ? getSceneTopAnchor(existingNodes) : { hasVessel: false, topY: 0 };
  const wantsPlacement =
    hasExisting &&
    (/\b(over|onto|on top|into|inside|add|place|put)\b/i.test(input.prompt) ||
      (hasVessel && /\b(flower|rose|lily|lotus|sunflower|blossom|bouquet|butterfly|plant)\b/i.test(input.prompt)));

  const userPrompt = JSON.stringify({
    request: input.prompt,
    factors: input.factors,
    existingCanvas: hasExisting
      ? {
          partCount: existingNodes.length,
          hasVessel,
          topAnchorY: Number(topY.toFixed(2)),
          parts: existingNodes.slice(0, 12).map((n) => ({ name: n.name, kind: n.kind, y: n.position[1] })),
        }
      : undefined,
    recentConversation: (input.history || []).slice(-4),
    variationSeed: input.variationSeed ?? 0,
    designRequirements: [
      "Return 2 distinct ranked craft concepts.",
      "Each suggestion's scenePatch MUST contain 5 to 9 physically connected SceneNode parts forming an accurate, recognizable 3D craft silhouette (base, main body, and crafted details).",
      wantsPlacement
        ? `The user already has parts on the 3D canvas (top rim at y=${topY.toFixed(2)}). Build ONLY the newly requested craft (do not duplicate the existing base/vase) and position it cleanly at y=${(topY + 0.3).toFixed(2)}..${(topY + 1.2).toFixed(2)} so it sits on/inside the existing model.`
        : "Use exact anchor math from the system prompt so parts connect cleanly without floating.",
    ],
    outputSchema: {
      replyText: "string (friendly 1-2 sentence studio summary)",
      suggestions: [
        {
          title: "string",
          summary: "string",
          rank: "number (1..2)",
          compatibleShapes: ["ShapeKind"],
          colors: [{ name: "string", hex: "#RRGGBB" }],
          textureNote: "string",
          steps: ["string"],
          materialList: [{ item: "string", quantity: "string", notes: "string" }],
          modifications: ["string"],
          scenePatch: [
            {
              name: "string",
              kind: "ShapeKind",
              position: [0, 0, 0],
              rotation: [0, 0, 0],
              rotationOrder: "XYZ or YXZ",
              scale: [1, 1, 1],
              color: "#RRGGBB",
              deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
            },
          ],
        },
      ],
    },
  });

  const ai = await callGeminiJson<{
    replyText?: string;
    suggestions?: Array<Partial<AISuggestionCard>>;
  }>(sys, userPrompt);

  if (ai?.suggestions && Array.isArray(ai.suggestions) && ai.suggestions.length > 0) {
    const fallbackPool = buildFallbackSuggestions(input);
    const normalized: AISuggestionCard[] = ai.suggestions.slice(0, 3).map((s, idx) => {
      const nodes = sanitizeSceneNodes(s.scenePatch, input.material);
      const fallbackNodes = fallbackPool[idx % fallbackPool.length]?.scenePatch ?? [];
      return {
        id: uid("sug"),
        rank: Number(s.rank) || idx + 1,
        title: String(s.title || `${input.material.name} Craft Concept ${idx + 1}`),
        summary: String(s.summary || "AI-crafted structural design tailored to your material."),
        materialSlug: input.material.slug,
        compatibleShapes: Array.isArray(s.compatibleShapes)
          ? s.compatibleShapes.map((k) => clampShape(String(k), input.material.compatibleShapes))
          : input.material.compatibleShapes.slice(0, 4),
        colors:
          Array.isArray(s.colors) && s.colors.length > 0
            ? s.colors.slice(0, 4).map((c) => ({
                name: String(c?.name || "Tone"),
                hex: typeof c?.hex === "string" && /^#[0-9a-fA-F]{6}$/.test(c.hex) ? c.hex : input.material.defaultColor,
              }))
            : input.material.availableColors.slice(0, 3),
        textureNote: String(s.textureNote || `${input.material.textureType} physical shader`),
        steps: Array.isArray(s.steps) && s.steps.length > 0 ? s.steps.map(String) : ["Shape base", "Assemble details", "Cure finish"],
        materialList:
          Array.isArray(s.materialList) && s.materialList.length > 0
            ? s.materialList.map((m) => ({
                item: String(m?.item || input.material.name),
                quantity: String(m?.quantity || "1 unit"),
                notes: m?.notes ? String(m.notes) : undefined,
              }))
            : [{ item: input.material.name, quantity: "1 kit" }],
        modifications: Array.isArray(s.modifications) ? s.modifications.map(String) : ["Adjust scale or curvature"],
        scenePatch: wantsPlacement
          ? anchorIncomingNodes(existingNodes, nodes.length > 0 ? nodes : fallbackNodes)
          : nodes.length > 0
            ? nodes
            : fallbackNodes,
        status: "pending",
      };
    });

    return {
      replyText: String(
        ai.replyText ||
          `Generated ${normalized.length} ${input.material.name} concepts tuned for ${input.factors.occasion || "your craft"}.`
      ),
      suggestions: normalized,
      source: "gemini",
    };
  }

  const fallback = buildFallbackSuggestions(input).map((card) =>
    wantsPlacement
      ? { ...card, scenePatch: anchorIncomingNodes(existingNodes, card.scenePatch) }
      : card
  );
  return {
    replyText: `CraftBox studio engine prepared ${fallback.length} ${input.material.name} concepts grounded in ${input.knowledge.length} craft knowledge rules.`,
    suggestions: fallback,
    source: "fallback",
  };
}

export async function generateCraftModification(input: ModifyInput): Promise<ModifyOutput> {
  const sys = buildSystemPrompt(input.material, input.knowledge);
  const existing = input.currentNodes ?? [];
  const { hasVessel, topY } = existing.length > 0 ? getSceneTopAnchor(existing) : { hasVessel: false, topY: 0 };
  const userPrompt = JSON.stringify({
    instruction: input.instruction,
    factors: input.factors,
    recentConversation: (input.history || []).slice(-4),
    currentNodes: existing,
    vesselOrBaseTopY: existing.length > 0 ? Number(topY.toFixed(2)) : undefined,
    task: `Modify the current 3D scene nodes according to the user's instruction while keeping physical craft constraints intact. CRITICAL: Keep ALL existing parts from currentNodes in scenePatch unless the user explicitly asks to remove or replace them. If the user asks to build/add a flower, topper, lid, handle, or decoration over/onto an existing ${hasVessel ? "vase/vessel" : "model"}, preserve every existing node and APPEND the new parts anchored cleanly above y=${topY.toFixed(2)}. Return JSON: { replyText, title, summary, steps, materialList, modifications, scenePatch }.`,
  });

  const ai = await callGeminiJson<{
    replyText?: string;
    title?: string;
    summary?: string;
    steps?: string[];
    materialList?: Array<{ item?: string; quantity?: string; notes?: string }>;
    modifications?: string[];
    scenePatch?: unknown;
  }>(sys, userPrompt);

  if (ai?.scenePatch) {
    const sanitized = sanitizeSceneNodes(ai.scenePatch, input.material);
    if (sanitized.length > 0) {
      return {
        replyText: String(ai.replyText || `Prepared revision: "${input.instruction}".`),
        source: "gemini",
        suggestion: {
          id: uid("mod"),
          rank: 1,
          title: String(ai.title || `Revision: ${input.instruction.slice(0, 42)}`),
          summary: String(ai.summary || "Updated proportions, deformation, and color finish."),
          materialSlug: input.material.slug,
          compatibleShapes: input.material.compatibleShapes.slice(0, 5),
          colors: input.material.availableColors.slice(0, 3),
          textureNote: `${input.material.textureType} finish updated`,
          steps: Array.isArray(ai.steps) && ai.steps.length > 0 ? ai.steps.map(String) : ["Inspect updated 3D model"],
          materialList:
            Array.isArray(ai.materialList) && ai.materialList.length > 0
              ? ai.materialList.map((m) => ({
                  item: String(m?.item || input.material.name),
                  quantity: String(m?.quantity || "1 unit"),
                }))
              : [{ item: input.material.name, quantity: "As previously listed" }],
          modifications: Array.isArray(ai.modifications) ? ai.modifications.map(String) : ["Refine further or save version"],
          scenePatch: sanitized,
          status: "pending",
        },
      };
    }
  }

  // Deterministic smart 3D geometric & semantic modifier
  const lower = input.instruction.toLowerCase();
  const baseNodes: SceneNode[] =
    input.currentNodes.length > 0
      ? input.currentNodes.map((n) => ({
          ...n,
          position: [...n.position] as [number, number, number],
          rotation: [...n.rotation] as [number, number, number],
          scale: [...n.scale] as [number, number, number],
          deformation: { ...n.deformation },
        }))
      : buildFallbackSuggestions({
          prompt: input.instruction,
          material: input.material,
          knowledge: input.knowledge,
          factors: input.factors,
        })[0].scenePatch;

  const detectedColor = detectColorFromText(lower, input.material);
  const changeSummary: string[] = [];

  let modifiedNodes = baseNodes.filter((node) => {
    if (/remove flame|no flame/.test(lower) && node.name.toLowerCase().includes("flame")) return false;
    if (/remove stem|no stem/.test(lower) && node.kind === "stem") return false;
    if (/remove leaf|no leaves/.test(lower) && node.kind === "leaf") return false;
    return true;
  });

  modifiedNodes = modifiedNodes.map((node) => {
    const next: SceneNode = { ...node };
    const isPetal = node.kind === "petal";
    const isLeaf = node.kind === "leaf";
    const isStem = node.kind === "stem";

    if (/wider|bigger|larger|bloom|expand|fuller/.test(lower) && !isStem) {
      next.scale = [next.scale[0] * 1.2, next.scale[1] * 1.08, next.scale[2] * 1.2];
    }
    if (/taller|tall|stretch|elongate|high/.test(lower)) {
      next.scale = [next.scale[0] * 0.96, next.scale[1] * 1.26, next.scale[2] * 0.96];
    }
    if (/compact|smaller|mini|tiny|slim|narrow/.test(lower)) {
      next.scale = [next.scale[0] * 0.82, next.scale[1] * 0.86, next.scale[2] * 0.82];
    }
    if (/open/.test(lower) && isPetal) {
      next.rotation = [Math.min(1.35, next.rotation[0] + 0.24), next.rotation[1], next.rotation[2]];
    }
    if (/close|tight|bud/.test(lower) && isPetal) {
      next.rotation = [Math.max(0.25, next.rotation[0] - 0.24), next.rotation[1], next.rotation[2]];
    }
    if (/curl|bend|curve|organic/.test(lower)) {
      next.deformation.bend = Math.max(-1, Math.min(1, next.deformation.bend + 0.24));
    }
    if (/twist|spiral/.test(lower)) {
      next.deformation.twist = Math.max(-2, Math.min(2, next.deformation.twist + 0.45));
    }
    if (/taper/.test(lower)) {
      next.deformation.taper = Math.max(-0.5, Math.min(0.8, next.deformation.taper + 0.22));
    }
    if (/glaze|gloss|shiny|shine/.test(lower)) {
      next.deformation.glaze = true;
    }
    if (/matte|raw/.test(lower)) {
      next.deformation.glaze = false;
    }
    if (detectedColor && !isStem && !isLeaf && !node.name.toLowerCase().includes("stamen")) {
      next.color = detectedColor;
    }
    return next;
  });

  if (/wider|bigger|larger|bloom/.test(lower)) changeSummary.push("widened craft silhouette (+20%)");
  if (/taller|tall|elongate/.test(lower)) changeSummary.push("elongated vertical proportions");
  if (/compact|smaller|mini/.test(lower)) changeSummary.push("scaled to compact tabletop size");
  if (/open/.test(lower)) changeSummary.push("flared petals outward");
  if (/close|tight/.test(lower)) changeSummary.push("cupped petals tighter");
  if (/curl|bend/.test(lower)) changeSummary.push("increased organic petal/wall bend");
  if (/twist|spiral/.test(lower)) changeSummary.push("added spiral twist");
  if (detectedColor) changeSummary.push(`recolored primary parts to ${detectedColor}`);

  // Add full flower/topper over existing vessel or model without replacing it
  const wantsFlowerAddition =
    !/remove|replace/.test(lower) &&
    !/more petal|extra petal|open petal|close petal/.test(lower) &&
    /\b(flower|rose|lily|lotus|sunflower|blossom|bouquet|floral|plant)\b/.test(lower);

  if (wantsFlowerAddition && baseNodes.length > 0) {
    const petalColor =
      detectedColor ??
      (/rose/.test(lower) ? "#d9384a" : /sunflower/.test(lower) ? "#eab308" : "#f4a6b8");
    const rawFlower = /rose/.test(lower)
      ? createRoseNodes("#8e1c31", petalColor, "#5f8d6b")
      : /lotus|sunflower/.test(lower)
        ? buildLotusOrSunflowerNodes(petalColor, "#78350f", 10)
        : createLilyNodes(petalColor, "#fffaf3");
    const adaptedFlower = adaptNodesToCompatibleShapes(rawFlower, input.material);
    const placedFlower = anchorIncomingNodes(modifiedNodes, adaptedFlower);
    modifiedNodes = [...modifiedNodes, ...placedFlower];
    changeSummary.push("placed sculpted flower bloom onto existing base/vase");
  } else if (
    !/remove|replace/.test(lower) &&
    /\b(butterfly|star|bow|lid|topper|flame|candle)\b/.test(lower) &&
    /\b(add|build|place|put|over|onto|top|on)\b/.test(lower) &&
    baseNodes.length > 0
  ) {
    const rawTopper = /\bbutterfly\b/.test(lower)
      ? buildButterflyNodes(detectedColor ?? "#f4a6b8", "#eab308")
      : [
          {
            id: uid("topper"),
            name: "Decorative Topper Accent",
            kind: clampShape(/\bflame\b/.test(lower) ? "cone" : "sphere", input.material.compatibleShapes),
            position: [0, 0.35, 0] as [number, number, number],
            rotation: [0, 0, 0] as [number, number, number],
            scale: [0.36, 0.42, 0.36] as [number, number, number],
            color: detectedColor ?? input.material.defaultColor,
            deformation: { bend: 0.1, taper: 0.2, twist: 0, extrudeDepth: 1 },
            visible: true,
          },
        ];
    const placedTopper = anchorIncomingNodes(
      modifiedNodes,
      adaptNodesToCompatibleShapes(rawTopper, input.material)
    );
    modifiedNodes = [...modifiedNodes, ...placedTopper];
    changeSummary.push("placed decorative topper onto existing model");
  }

  // Add requested structural elements
  if (/add.*petal|more petal|extra petal/.test(lower)) {
    const count = 4;
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count + 0.4;
      modifiedNodes.push({
        id: uid("added-petal"),
        name: `Added Outer Petal ${i + 1}`,
        kind: clampShape("petal", input.material.compatibleShapes),
        position: [Math.sin(a) * 0.08, 0.3, Math.cos(a) * 0.08],
        rotation: [1.1, a, 0],
        rotationOrder: "YXZ",
        scale: [0.76, 0.85, 0.8],
        color: detectedColor ?? input.material.availableColors[2]?.hex ?? input.material.defaultColor,
        deformation: { bend: 0.25, taper: 0.05, twist: 0, extrudeDepth: 1 },
        visible: true,
      });
    }
    changeSummary.push(`added ${count} outer radial petals`);
  }

  if (/add.*leaf|add.*leaves|more leaf/.test(lower)) {
    modifiedNodes.push({
      id: uid("added-leaf"),
      name: "Added Foliage Leaf",
      kind: clampShape("leaf", input.material.compatibleShapes),
      position: [0, -0.35, 0],
      rotation: [0.95, 2.35, 0],
      rotationOrder: "YXZ",
      scale: [0.65, 0.88, 0.8],
      color: "#5f8d6b",
      deformation: { bend: 0.15, taper: 0.15, twist: 0, extrudeDepth: 1 },
      visible: true,
    });
    changeSummary.push("attached extra arching foliage leaf");
  }

  if (/handle/.test(lower)) {
    modifiedNodes.push({
      id: uid("added-handle"),
      name: "Added Sculpted Handle",
      kind: clampShape("torus", input.material.compatibleShapes),
      position: [0.64, 0.05, 0],
      rotation: [0, 0, -Math.PI / 2],
      scale: [0.5, 0.42, 0.52],
      color: detectedColor ?? input.material.availableColors[1]?.hex ?? input.material.defaultColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    });
    changeSummary.push("attached sculpted side handle");
  }

  if (/collar|ring|rim|base|pedestal/.test(lower)) {
    const isBase = /base|pedestal/.test(lower);
    modifiedNodes.push({
      id: uid("added-accent"),
      name: isBase ? "Added Weighted Pedestal Base" : "Added Decorative Rim Ring",
      kind: clampShape(isBase ? "cylinder" : "torus", input.material.compatibleShapes),
      position: [0, isBase ? -0.95 : 0.42, 0],
      rotation: [isBase ? 0 : Math.PI / 2, 0, 0],
      scale: isBase ? [0.82, 0.2, 0.82] : [0.7, 0.7, 0.36],
      color: detectedColor ?? input.material.availableColors[1]?.hex ?? input.material.defaultColor,
      deformation: { bend: 0, taper: isBase ? -0.15 : 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    });
    changeSummary.push(isBase ? "added weighted pedestal base" : "added decorative collar ring");
  }

  const summaryText =
    changeSummary.length > 0
      ? `Applied edits: ${changeSummary.join(", ")}.`
      : `Adjusted ${modifiedNodes.length} 3D parts for "${input.instruction}" within ${input.material.slug} constraints.`;

  return {
    replyText: `CraftBox modifier prepared an updated ${input.material.name} revision: ${summaryText} Click Accept & Apply to update your 3D canvas.`,
    source: "fallback",
    suggestion: {
      id: uid("mod"),
      rank: 1,
      title: `Modified: ${input.instruction.slice(0, 44)}`,
      summary: summaryText,
      materialSlug: input.material.slug,
      compatibleShapes: input.material.compatibleShapes.slice(0, 5),
      colors: detectedColor
        ? [{ name: "Applied Shade", hex: detectedColor }, ...input.material.availableColors.slice(0, 2)]
        : input.material.availableColors.slice(0, 3),
      textureNote: `${input.material.textureType} shader updated`,
      steps: [
        summaryText,
        `Verify physical material rule: ${input.material.malleability.split(";")[0]}.`,
        "Save a snapshot once satisfied with the updated silhouette.",
      ],
      materialList: [
        { item: input.material.name, quantity: "Updated quantity (+10% margin)" },
        { item: "Finishing Sealant / Adhesive", quantity: "1 unit" },
      ],
      modifications: ["Tweak bend/taper sliders manually", "Compare against previous snapshot"],
      scenePatch: modifiedNodes,
      status: "pending",
    },
  };
}

const VALID_TOOLS: ToolMode[] = [
  "select",
  "move",
  "rotate",
  "scale",
  "paint",
  "cut",
  "text",
  "shape",
  "measure",
];

function clampTool(raw: unknown, fallback: ToolMode = "shape"): ToolMode {
  return VALID_TOOLS.includes(raw as ToolMode) ? (raw as ToolMode) : fallback;
}

function partitionNodesIntoSteps(
  nodes: SceneNode[],
  material: MaterialDTO,
  rawSteps: string[]
): GuidedBuildStep[] {
  const step1Nodes: SceneNode[] = [];
  const step2Nodes: SceneNode[] = [];
  const step3Nodes: SceneNode[] = [];
  const step4Nodes: SceneNode[] = [];

  nodes.forEach((n, idx) => {
    const name = n.name.toLowerCase();
    if (
      n.kind === "stem" ||
      name.includes("base") ||
      name.includes("plinth") ||
      name.includes("foot") ||
      idx === 0
    ) {
      step1Nodes.push(n);
    } else if (
      n.kind === "pot" ||
      n.kind === "bowl" ||
      n.kind === "vase" ||
      n.kind === "lantern" ||
      name.includes("body") ||
      name.includes("core") ||
      name.includes("bud") ||
      name.includes("reservoir") ||
      name.includes("calyx") ||
      name.includes("cup")
    ) {
      step2Nodes.push(n);
    } else if (n.kind === "petal" || name.includes("wing") || name.includes("handle") || name.includes("collar") || name.includes("rim")) {
      step3Nodes.push(n);
    } else {
      step4Nodes.push(n);
    }
  });

  const nonEmptyBuckets = [
    {
      title: "Base & Structural Anchor",
      instruction: rawSteps[0] || `Start with the foundational support using ${material.name} so your craft stands securely.`,
      craftTip: `Keep base balanced; ${material.malleability.split(";")[0]}.`,
      suggestedTool: "shape" as ToolMode,
      nodes: step1Nodes,
    },
    {
      title: "Primary Form & Core Silhouette",
      instruction: rawSteps[1] || "Build the central body, vessel walls, or core form and adjust proportions with Scale.",
      craftTip: `Check proportions using the Measure tool (${material.constructionTechniques[0] || "clean joints"}).`,
      suggestedTool: "scale" as ToolMode,
      nodes: step2Nodes,
    },
    {
      title: "Radial Petals, Handles & Structural Details",
      instruction: rawSteps[2] || "Layer outer petals, wings, rims, or handles symmetrically around the core.",
      craftTip: "Use Rotate or Bend sliders to give organic curvature and natural flow.",
      suggestedTool: "rotate" as ToolMode,
      nodes: step3Nodes,
    },
    {
      title: "Foliage, Accents & Surface Finish",
      instruction: rawSteps[3] || `Attach finishing accents, paint shades, and verify curing: ${material.dryingConstraints}`,
      craftTip: "Switch to the Paint tool or Color Shades to customize surface tones before exporting your Craft Plan.",
      suggestedTool: "paint" as ToolMode,
      nodes: step4Nodes,
    },
  ].filter((b) => b.nodes.length > 0);

  if (nonEmptyBuckets.length === 0) {
    return [
      {
        stepNumber: 1,
        title: "Create Base Craft Structure",
        instruction: rawSteps[0] || `Add a primary ${material.compatibleShapes[0] || "cylinder"} shape to begin.`,
        craftTip: material.promptHints,
        suggestedTool: "shape",
        nodesToAdd: nodes,
      },
    ];
  }

  return nonEmptyBuckets.map((b, i) => ({
    stepNumber: i + 1,
    title: b.title,
    instruction: b.instruction,
    craftTip: b.craftTip,
    suggestedTool: b.suggestedTool,
    nodesToAdd: b.nodes,
  }));
}

export async function generateGuidedBuildPlan(input: {
  prompt: string;
  imageDataUrl?: string;
  material: MaterialDTO;
  knowledge: KnowledgeEntryDTO[];
  factors: StructuredCraftFactors;
  currentNodes?: SceneNode[];
}): Promise<GuidedBuildPlan> {
  const sys = buildSystemPrompt(input.material, input.knowledge);
  const existingNodes = input.currentNodes ?? [];
  const { hasVessel, topY } = existingNodes.length > 0 ? getSceneTopAnchor(existingNodes) : { hasVessel: false, topY: 0 };
  const wantsOnTop =
    existingNodes.length > 0 &&
    (/\b(over|onto|on top|into|inside|add|place|put)\b/i.test(input.prompt) ||
      (hasVessel && /\b(flower|rose|lily|lotus|sunflower|blossom|butterfly)\b/i.test(input.prompt)));
  const hasImage = Boolean(parseInlineImage(input.imageDataUrl));
  const cleanPrompt =
    input.prompt.trim() ||
    (hasImage
      ? "Analyze the uploaded reference image and guide me step by step to build this craft in 3D."
      : `Design a step-by-step ${input.material.name} craft project.`);

  const userPrompt = JSON.stringify({
    goal: cleanPrompt,
    hasReferenceImage: hasImage,
    existingCanvas:
      existingNodes.length > 0
        ? {
            partCount: existingNodes.length,
            hasVessel,
            topAnchorY: Number(topY.toFixed(2)),
          }
        : undefined,
    factors: input.factors,
    instructions: [
      hasImage
        ? "Analyze the attached image carefully (object type, silhouette, symmetry, parts, colors, and craft style) and translate it into an accurate, detailed step-by-step 3D handicraft build plan."
        : "Analyze the user's craft goal and break it down into an accurate progressive step-by-step 3D build plan.",
      wantsOnTop
        ? `The user already built a ${hasVessel ? "vase/vessel" : "model"} on the canvas (rim at y=${topY.toFixed(2)}). Guide them step-by-step to add ONLY the new parts anchored onto y=${(topY + 0.28).toFixed(2)}..${(topY + 1.1).toFixed(2)} without rebuilding the existing vase.`
        : "Provide exactly 4 progressive steps: Step 1 (Base/Stand/Stem) -> Step 2 (Primary Body/Core) -> Step 3 (Symmetrical Petals/Wings/Handles/Details) -> Step 4 (Trim/Foliage/Accents).",
      "Each step must include 2 to 5 concrete SceneNode[] parts in nodesToAdd (8 to 16 total connected parts across all 4 steps) using exact coordinates so parts connect cleanly onto the previous step's parts.",
    ],
    outputSchema: {
      projectTitle: "string",
      detectedCraftType: "string (short craft category, e.g. 'Botanical Paper Lily' or 'Coiled Clay Vase')",
      analysisSummary: "string (2-3 sentence analysis of what was understood from the prompt/image)",
      estimatedTime: "string (e.g. '45 mins + 24h drying')",
      materialList: [{ item: "string", quantity: "string", notes: "string" }],
      steps: [
        {
          stepNumber: "number (1..4)",
          title: "string",
          instruction: "string (clear actionable physical + 3D step)",
          craftTip: "string (material-specific rule or pro tip)",
          suggestedTool: "select | move | rotate | scale | paint | cut | text | shape | measure",
          nodesToAdd: [
            {
              name: "string",
              kind: "ShapeKind",
              position: [0, 0, 0],
              rotation: [0, 0, 0],
              rotationOrder: "XYZ or YXZ",
              scale: [1, 1, 1],
              color: "#RRGGBB",
              deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
            },
          ],
        },
      ],
    },
  });

  const ai = await callGeminiJson<{
    projectTitle?: string;
    detectedCraftType?: string;
    analysisSummary?: string;
    estimatedTime?: string;
    materialList?: Array<{ item?: string; quantity?: string; notes?: string }>;
    steps?: Array<{
      stepNumber?: number;
      title?: string;
      instruction?: string;
      craftTip?: string;
      suggestedTool?: string;
      nodesToAdd?: unknown;
    }>;
  }>(sys, userPrompt, input.imageDataUrl);

  if (ai?.steps && Array.isArray(ai.steps) && ai.steps.length > 0) {
    const normalizedSteps: GuidedBuildStep[] = ai.steps.slice(0, 6).map((s, idx) => ({
      stepNumber: idx + 1,
      title: String(s.title || `Step ${idx + 1}`),
      instruction: String(s.instruction || "Add and position these craft components in the 3D studio."),
      craftTip: String(s.craftTip || input.material.promptHints),
      suggestedTool: clampTool(s.suggestedTool, idx === 0 ? "shape" : "move"),
      nodesToAdd: sanitizeSceneNodes(s.nodesToAdd, input.material),
    }));

    if (normalizedSteps.some((s) => s.nodesToAdd.length > 0)) {
      return {
        id: uid("guide"),
        projectTitle: String(ai.projectTitle || cleanPrompt.slice(0, 48)),
        detectedCraftType: String(ai.detectedCraftType || `${input.material.name} Craft`),
        analysisSummary: String(
          ai.analysisSummary ||
            `Analyzed your ${hasImage ? "reference image and " : ""}craft plan for ${input.material.name}. Follow each step below to build your 3D prototype progressively.`
        ),
        materialSlug: input.material.slug,
        estimatedTime: String(ai.estimatedTime || "45–60 mins"),
        materialList:
          Array.isArray(ai.materialList) && ai.materialList.length > 0
            ? ai.materialList.map((m) => ({
                item: String(m?.item || input.material.name),
                quantity: String(m?.quantity || "1 unit"),
                notes: m?.notes ? String(m.notes) : undefined,
              }))
            : [{ item: input.material.name, quantity: "1 kit" }],
        steps: normalizedSteps,
        source: "gemini",
      };
    }
  }

  // Deterministic fallback step-by-step plan
  const fallbackCards = buildFallbackSuggestions({
    prompt: cleanPrompt,
    material: input.material,
    knowledge: input.knowledge,
    factors: input.factors,
    currentNodes: existingNodes,
  });
  const primary = fallbackCards[0];
  const guidedNodes = wantsOnTop
    ? anchorIncomingNodes(existingNodes, primary.scenePatch)
    : primary.scenePatch;

  return {
    id: uid("guide"),
    projectTitle: primary.title,
    detectedCraftType: `${input.material.name} Prototype`,
    analysisSummary: hasImage
      ? `Analyzed your uploaded reference alongside ${input.material.name} constraints. Apply each step below to assemble the 3D model stage by stage.`
      : `Broke down "${cleanPrompt}" into a progressive ${input.material.name} build workflow. Apply each step to watch your 3D craft come together.`,
    materialSlug: input.material.slug,
    estimatedTime: input.material.slug === "paper" || input.material.slug === "fabric" ? "35–50 mins" : "45 mins + 24–48h curing",
    materialList: primary.materialList,
    steps: partitionNodesIntoSteps(guidedNodes, input.material, primary.steps),
    source: "fallback",
  };
}

export async function coachCurrentModel(input: {
  prompt: string;
  imageDataUrl?: string;
  material: MaterialDTO;
  knowledge: KnowledgeEntryDTO[];
  currentNodes: SceneNode[];
  currentStepNumber?: number;
}): Promise<{
  feedback: string;
  nextTip: string;
  recommendedTool: ToolMode;
  source: "gemini" | "fallback";
}> {
  const sys = buildSystemPrompt(input.material, input.knowledge);
  const userPrompt = JSON.stringify({
    goal: input.prompt || "Handicraft 3D prototype",
    currentStepNumber: input.currentStepNumber ?? 1,
    currentNodesSummary: input.currentNodes.map((n) => ({
      name: n.name,
      kind: n.kind,
      position: n.position,
      scale: n.scale,
      color: n.color,
      deformation: n.deformation,
    })),
    task: "Inspect the user's current 3D parts and give encouraging, practical step-by-step coaching on balance, proportions, material constraints, and what to refine next. Return JSON: { feedback, nextTip, recommendedTool }.",
  });

  const ai = await callGeminiJson<{
    feedback?: string;
    nextTip?: string;
    recommendedTool?: string;
  }>(sys, userPrompt, input.imageDataUrl);

  if (ai?.feedback) {
    return {
      feedback: String(ai.feedback),
      nextTip: String(ai.nextTip || input.material.promptHints),
      recommendedTool: clampTool(ai.recommendedTool, "select"),
      source: "gemini",
    };
  }

  const count = input.currentNodes.length;
  if (count === 0) {
    return {
      feedback: "Your 3D canvas is empty right now. Click 'Build This Step in 3D' on Step 1 or pick a shape from the left drawer to place your base.",
      nextTip: `Begin with a steady foundation using ${input.material.compatibleShapes[0] || "cylinder"}.`,
      recommendedTool: "shape",
      source: "fallback",
    };
  }

  return {
    feedback: `Your model currently has ${count} ${input.material.slug} components. Check alignment and proportions from multiple camera angles, then adjust curvature or proceed to the next step.`,
    nextTip: `Use Move/Rotate to balance symmetry, or Paint to preview ${input.material.availableColors[0]?.name || "accent"} shades. (${input.material.dryingConstraints})`,
    recommendedTool: count < 3 ? "move" : "paint",
    source: "fallback",
  };
}
