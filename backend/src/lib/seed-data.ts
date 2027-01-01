import {
  CraftTemplate,
  KnowledgeEntryDTO,
  MaterialDTO,
  MaterialSlug,
  SceneNode,
} from "@/types/craft";

export const SEED_MATERIALS: Omit<MaterialDTO, "id">[] = [
  {
    slug: "paper",
    name: "Craft Paper & Cardstock",
    description:
      "Crisp cellulose fiber sheets (120-240 gsm) ideal for folding, scoring, curling, and layered botanical forms with soft translucent glow.",
    malleability: "High foldability & crisp creasing; holds gentle curves when rolled over a dowel; tears if stretched wet.",
    constructionTechniques: [
      "Valley & mountain folding",
      "Edge curling with bone folder",
      "Tab-and-slot joinery",
      "Layered petal lamination",
      "Scoring and pleating",
    ],
    dryingConstraints:
      "PVA craft glue sets in 3-5 minutes and cures fully in 30 minutes; avoid excess water to prevent fiber warping.",
    availableColors: [
      { name: "Bridal Ivory", hex: "#f8f4ec", group: "Pastels" },
      { name: "Soft Pearl", hex: "#f3ede2", group: "Pastels" },
      { name: "Blush Petal", hex: "#f4a6b8", group: "Pastels" },
      { name: "Rose Quartz", hex: "#f2849e", group: "Florals" },
      { name: "Crimson Rose", hex: "#d9384a", group: "Florals" },
      { name: "Burgundy Velvet", hex: "#8e1c31", group: "Florals" },
      { name: "Coral Peach", hex: "#f47c5d", group: "Warm" },
      { name: "Saffron Gold", hex: "#eab308", group: "Warm" },
      { name: "Marigold Amber", hex: "#f59e0b", group: "Warm" },
      { name: "Mint Whisper", hex: "#98d8b7", group: "Botanical" },
      { name: "Sage Leaf", hex: "#5f8d6b", group: "Botanical" },
      { name: "Forest Fern", hex: "#3d6b4c", group: "Botanical" },
      { name: "Lavender Mist", hex: "#c4b5fd", group: "Cool" },
      { name: "Indigo Mist", hex: "#6366f1", group: "Cool" },
      { name: "Midnight Navy", hex: "#28326b", group: "Cool" },
    ],
    defaultColor: "#f8f4ec",
    textureType: "paper-fiber",
    finishRoughness: 0.84,
    finishMetalness: 0.0,
    finishClearcoat: 0.04,
    transmission: 0.14,
    compatibleShapes: ["petal", "leaf", "stem", "paper-fold", "lantern", "cone", "cylinder", "box", "extrusion"],
    promptHints:
      "Emphasize crisp creases, layered petals, lightweight symmetry, scoring lines, and clean glue-tab joints.",
  },
  {
    slug: "clay",
    name: "Air-Dry & Modeling Clay",
    description:
      "Soft, cohesive mineral-polymer clay with fine matte grain and subtle hand-shaped surface impressions for vessels and figurines.",
    malleability: "Very high plasticity; easily pinched, coiled, rolled into slabs, and smoothed with damp fingertips.",
    constructionTechniques: [
      "Pinch pot forming",
      "Coil building & blending",
      "Slab rolling & scoring",
      "Slip-and-score joining",
      "Carving & relief embossing",
    ],
    dryingConstraints:
      "Air-dries slowly over 24-48 hours away from direct heat; keep thickness under 15 mm to prevent shrinkage cracks.",
    availableColors: [
      { name: "Porcelain White", hex: "#f1eee8", group: "Neutrals" },
      { name: "Natural Stone", hex: "#d9d4cb", group: "Neutrals" },
      { name: "Warm Cream", hex: "#ece3d3", group: "Neutrals" },
      { name: "Sandstone Buff", hex: "#cbbba0", group: "Earth" },
      { name: "Raw Linen", hex: "#b8a68e", group: "Earth" },
      { name: "Celadon Sage", hex: "#94b0a3", group: "Pastels" },
      { name: "Eucalyptus Mist", hex: "#76998c", group: "Pastels" },
      { name: "Slate Blue", hex: "#6f86a6", group: "Cool" },
      { name: "Cobalt Glaze", hex: "#3d5a99", group: "Cool" },
      { name: "Dusty Blush", hex: "#d7a9a3", group: "Warm" },
      { name: "Terracotta Clay", hex: "#c87860", group: "Warm" },
      { name: "Mustard Ochre", hex: "#cfa04e", group: "Warm" },
      { name: "Moss Olive", hex: "#6b7c54", group: "Earth" },
      { name: "Graphite Slate", hex: "#5a6070", group: "Deep" },
      { name: "Charcoal Matte", hex: "#383d4a", group: "Deep" },
    ],
    defaultColor: "#d9d4cb",
    textureType: "clay-fingerprint",
    finishRoughness: 0.76,
    finishMetalness: 0.0,
    finishClearcoat: 0.08,
    transmission: 0.0,
    compatibleShapes: ["pot", "bowl", "vase", "sphere", "cylinder", "torus", "cone", "extrusion"],
    promptHints:
      "Focus on wall thickness balance, coil/pinch ergonomics, base stability, smooth transitions, and slow drying guidance.",
  },
  {
    slug: "terracotta",
    name: "Terracotta Earthenware",
    description:
      "Iron-rich porous earthenware in warm burnt sienna tones, suited to festive oil lamps, planters, and architectural ornaments.",
    malleability: "Medium-high wet plasticity with gritty grog tooth; holds crisp stamped rims and carved fluted ribs.",
    constructionTechniques: [
      "Wheel-throwing or mold pressing",
      "Pinched spout shaping",
      "Fluting & stamped border carving",
      "Burnishing with smooth pebble",
      "Optional food-safe gloss glazing",
    ],
    dryingConstraints:
      "Leather-hard stage in 6-10 hours for carving; bone-dry in 48-72 hours; kiln bisque at 980-1040 C or air-cure resin seal.",
    availableColors: [
      { name: "Sunbaked Sand", hex: "#dfb08b", group: "Light" },
      { name: "Apricot Clay", hex: "#df8e62", group: "Light" },
      { name: "Burnt Ochre", hex: "#d67f48", group: "Classic" },
      { name: "Classic Sienna", hex: "#c6633f", group: "Classic" },
      { name: "Tuscan Rust", hex: "#b45032", group: "Classic" },
      { name: "Kiln Umber", hex: "#944028", group: "Deep" },
      { name: "Espresso Earth", hex: "#6e3121", group: "Deep" },
      { name: "Festive Vermilion", hex: "#c94332", group: "Festive" },
      { name: "Marigold Glaze", hex: "#d98a2b", group: "Festive" },
      { name: "Turmeric Gold", hex: "#e5a93b", group: "Festive" },
      { name: "Chalk Whitewash", hex: "#eadfd3", group: "Contrast" },
      { name: "Glazed Olive", hex: "#767b4d", group: "Contrast" },
      { name: "Peacock Teal", hex: "#35787c", group: "Contrast" },
      { name: "Cobalt Majolica", hex: "#38538a", group: "Contrast" },
      { name: "Basalt Charcoal", hex: "#423937", group: "Deep" },
    ],
    defaultColor: "#c6633f",
    textureType: "terracotta-porous",
    finishRoughness: 0.86,
    finishMetalness: 0.02,
    finishClearcoat: 0.12,
    transmission: 0.0,
    compatibleShapes: ["pot", "bowl", "vase", "lantern", "cylinder", "cone", "torus", "sphere"],
    promptHints:
      "Highlight porous warmth, carved relief borders, heat-safe proportions for lamps/diyas, and optional clear glaze contrast.",
  },
  {
    slug: "fabric",
    name: "Woven Textile & Felt",
    description:
      "Tactile cotton linen and soft wool felt with visible warp-weft weave, warm drape, and stitched folded geometry.",
    malleability: "Flexible drape and soft curvature; stiffens cleanly with fusible interfacing or starch spray.",
    constructionTechniques: [
      "Running & blanket stitching",
      "Pleating and gathering",
      "Fabric origami (kanzashi)",
      "Wire-edged petal framing",
      "Applique layering",
    ],
    dryingConstraints:
      "No kiln or drying wait; fabric glue cures in 15-20 minutes; steam press seams at medium heat.",
    availableColors: [
      { name: "Linen Oat", hex: "#e8dfc9", group: "Neutrals" },
      { name: "Cream Boucle", hex: "#f4efe4", group: "Neutrals" },
      { name: "Warm Taupe", hex: "#b8a895", group: "Neutrals" },
      { name: "Rose Velvet", hex: "#be4d6b", group: "Jewel" },
      { name: "Blush Cotton", hex: "#e7a2b2", group: "Pastels" },
      { name: "Crimson Silk", hex: "#a9243b", group: "Jewel" },
      { name: "Marigold Silk", hex: "#e09f3e", group: "Warm" },
      { name: "Terracotta Linen", hex: "#c96f4b", group: "Warm" },
      { name: "Forest Moss", hex: "#4a6b53", group: "Botanical" },
      { name: "Sage Felt", hex: "#7c9b82", group: "Botanical" },
      { name: "Teal Jacquard", hex: "#2f747a", group: "Jewel" },
      { name: "Sky Chambray", hex: "#89a8d0", group: "Pastels" },
      { name: "Royal Indigo", hex: "#4f46e5", group: "Jewel" },
      { name: "Plum Aubergine", hex: "#6d4675", group: "Deep" },
      { name: "Charcoal Wool", hex: "#373a47", group: "Deep" },
    ],
    defaultColor: "#e8dfc9",
    textureType: "fabric-weave",
    finishRoughness: 0.92,
    finishMetalness: 0.0,
    finishClearcoat: 0.0,
    transmission: 0.04,
    compatibleShapes: ["petal", "leaf", "lantern", "cone", "cylinder", "torus", "paper-fold", "bowl"],
    promptHints:
      "Include seam allowances, kanzashi folding/gathering steps, interfacing support, and color-contrast stitching.",
  },
  {
    slug: "mixed-media",
    name: "Mixed Media Studio",
    description:
      "Combines cardstock, air-dry clay, terracotta accents, natural twine, and wire armatures for expressive multi-texture pieces.",
    malleability: "Multi-material hybrid: rigid structural core paired with pliable sculpted or folded surface elements.",
    constructionTechniques: [
      "Wire armature framing",
      "Clay-base + paper-canopy assembly",
      "Decoupage & textured collage",
      "Twine & bead ornamentation",
      "Layered multi-finish sealing",
    ],
    dryingConstraints:
      "Assemble cured clay/terracotta anchors first (24h), then bond paper or textile elements using flexible archival adhesive.",
    availableColors: [
      { name: "Warm Ivory", hex: "#f4efe6", group: "Neutrals" },
      { name: "Studio Indigo", hex: "#6366f1", group: "Studio" },
      { name: "Violet Dusk", hex: "#8b5cf6", group: "Studio" },
      { name: "Midnight Plum", hex: "#5a3d7a", group: "Studio" },
      { name: "Antique Brass", hex: "#c29b48", group: "Metallics" },
      { name: "Burnished Copper", hex: "#b86b42", group: "Metallics" },
      { name: "Brushed Silver", hex: "#b8c0cc", group: "Metallics" },
      { name: "Terracotta Accent", hex: "#c6633f", group: "Earth" },
      { name: "Sandstone Clay", hex: "#d6cab8", group: "Earth" },
      { name: "Teal Patina", hex: "#3e8b8a", group: "Jewel" },
      { name: "Emerald Velvet", hex: "#2d7a5e", group: "Jewel" },
      { name: "Crimson Lacquer", hex: "#c6334a", group: "Jewel" },
      { name: "Saffron Glow", hex: "#f59e0b", group: "Warm" },
      { name: "Rose Coral", hex: "#ea7a84", group: "Warm" },
      { name: "Obsidian Ink", hex: "#282c3a", group: "Deep" },
    ],
    defaultColor: "#6366f1",
    textureType: "mixed-grain",
    finishRoughness: 0.65,
    finishMetalness: 0.08,
    finishClearcoat: 0.2,
    transmission: 0.06,
    compatibleShapes: [
      "sphere",
      "cylinder",
      "cone",
      "box",
      "torus",
      "petal",
      "leaf",
      "stem",
      "vase",
      "pot",
      "bowl",
      "lantern",
      "paper-fold",
      "extrusion",
    ],
    promptHints:
      "Balance weighted base materials with delicate upper forms and specify adhesives that bridge porous and smooth surfaces.",
  },
];

export const SEED_KNOWLEDGE_BASE: Omit<KnowledgeEntryDTO, "id">[] = [
  {
    materialSlug: "paper",
    title: "Wedding Paper Lily Bouquet Architecture",
    category: "Botanical",
    patternType: "radial-6-petal",
    techniques: ["Edge curling", "Accordion crease", "Floral wire stem wrapping"],
    designRules:
      "Arrange 6 alternating inner and outer cupped petals at 60-degree intervals around a central golden stamen cluster; curve tips gracefully outward 35-55 degrees.",
    symbolicMeanings: ["Purity", "Devotion", "Celebration", "New beginnings"],
    stepsSummary:
      "Cut 6 curved teardrop petals, score center ribs, mount 3 inner + 3 outer petals at 60-deg offsets around 6 golden stamen filaments, wrap stem, add 2 arching leaves.",
  },
  {
    materialSlug: "paper",
    title: "Spiral Layered Red Paper Rose",
    category: "Botanical",
    patternType: "concentric-spiral",
    techniques: ["Petal cupping", "Spiral rolling", "Calyx star attachment"],
    designRules:
      "Layer 3 concentric tiers of cupped petals around a tight inner cone bud, flaring outer tiers progressively wider with curled upper edges.",
    symbolicMeanings: ["Romance", "Gratitude", "Festive warmth"],
    stepsSummary:
      "Roll tight spiral center bud, attach 5 inner cupped petals, layer 7 mid and 8 outer curled petals, finish underside with green calyx and stem.",
  },
  {
    materialSlug: "paper",
    title: "Pleated Festival Paper Lantern",
    category: "Lighting & Decor",
    patternType: "radial-pleat-lantern",
    techniques: ["Accordion pleating", "Top/bottom collar rings", "Tassel suspension"],
    designRules:
      "Maintain 1:1.25 width-to-height ratio for warm light diffusion; anchor pleats cleanly into rigid upper and lower collar rings.",
    symbolicMeanings: ["Prosperity", "Harvest joy", "Welcoming light"],
    stepsSummary:
      "Score evenly spaced vertical pleats, curve into barrel drum, secure top and bottom trim collars, attach hanging handle and lower tassel.",
  },
  {
    materialSlug: "clay",
    title: "Hand-Coiled Minimalist Clay Planter Pot",
    category: "Vessel",
    patternType: "coiled-vessel",
    techniques: ["Slab base cutting", "Coil stacking", "Rib smoothing"],
    designRules:
      "Keep base thickness 10-12 mm and walls tapered slightly from 9 mm at base to 7 mm at lip for even air-drying.",
    symbolicMeanings: ["Groundedness", "Organic calm", "Handcrafted warmth"],
    stepsSummary:
      "Roll circular base slab, score rim, stack and blend 6 smooth coils upward, refine flared lip, carve subtle mid-band accent, dry slowly under loose cloth.",
  },
  {
    materialSlug: "clay",
    title: "Sculpted Tea Bowl & Decorative Dish",
    category: "Vessel",
    patternType: "pinch-bowl",
    techniques: ["Center thumb pressing", "Foot ring attachment", "Rim fluting"],
    designRules:
      "Form a steady foot ring at 45% of rim diameter so the curved bowl balances securely on tabletops.",
    symbolicMeanings: ["Hospitality", "Mindful ritual"],
    stepsSummary:
      "Center clay sphere, pinch outward evenly while rotating, attach coiled foot ring with slip, smooth interior curve, dry 36 hours.",
  },
  {
    materialSlug: "terracotta",
    title: "Scalloped Terracotta Festival Diya / Oil Lamp",
    category: "Lighting & Decor",
    patternType: "spouted-lamp",
    techniques: ["Pinch bowl forming", "Wick spout pinching", "Stamped rim relief"],
    designRules:
      "Include a wide pedestal base for thermal stability, shallow flared oil reservoir, and pinched pouring lip for wick placement.",
    symbolicMeanings: ["Auspicious light", "Diwali & festive warmth", "Earth element"],
    stepsSummary:
      "Shape shallow open bowl, pinch one side into a clean wick channel, mount onto fluted pedestal ring, stamp radial motifs along rim, seal or glaze interior.",
  },
  {
    materialSlug: "terracotta",
    title: "Amphora-Inspired Terracotta Vase",
    category: "Vessel",
    patternType: "lathe-silhouette",
    techniques: ["Graduated coil profile", "Neck tapering", "Burnished shoulder"],
    designRules:
      "Keep shoulder widest at 62% height with narrow neck for dried botanicals; optional clear glaze enhances color depth.",
    symbolicMeanings: ["Heritage", "Mediterranean & rustic elegance"],
    stepsSummary:
      "Build belly with outward coils, taper inward at upper shoulder, flare neck rim outward, add twin decorative collar rings.",
  },
  {
    materialSlug: "fabric",
    title: "Kanzashi Folded Textile Blossom",
    category: "Wearable & Decor",
    patternType: "folded-petal-rosette",
    techniques: ["Square diagonal folding", "Gathering stitch", "Felt backing disc"],
    designRules:
      "Use 6-8 crisp 5 cm fabric squares folded into pointed petals, anchored tightly onto a stiff felt backing circle.",
    symbolicMeanings: ["Artisan heirloom", "Celebration attire"],
    stepsSummary:
      "Cut uniform fabric squares, fold twice into pointed petals, baste base edge, draw tight into ring, cap center with covered button or bead.",
  },
  {
    materialSlug: "mixed-media",
    title: "Clay-Anchored Botanical Paper Centerpiece",
    category: "Centerpiece",
    patternType: "hybrid-sculpture",
    techniques: ["Weighted clay plinth", "Wire-stem armature", "Layered paper bloom"],
    designRules:
      "Use heavy clay or terracotta pedestal (at least 40% total visual mass) to stabilize tall paper blooms and foliage.",
    symbolicMeanings: ["Harmony of earth and air", "Bespoke table centerpiece"],
    stepsSummary:
      "Sculpt weighted clay bowl base with central socket, cure 24h, insert wrapped floral stem carrying layered paper petals and leaves.",
  },
];

export function createLilyNodes(petalColor = "#f8f4ec", innerColor = "#fffaf3"): SceneNode[] {
  const nodes: SceneNode[] = [
    {
      id: "lily-stem",
      name: "Curved Floral Stem",
      kind: "stem",
      position: [0, -0.45, 0],
      rotation: [0, 0, 0],
      scale: [0.11, 1.55, 0.11],
      color: "#4d7c59",
      deformation: { bend: 0, taper: 0.12, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lily-receptacle",
      name: "Flower Receptacle Cup",
      kind: "cone",
      position: [0, 0.28, 0],
      rotation: [Math.PI, 0, 0],
      scale: [0.22, 0.24, 0.22],
      color: "#5f8d6b",
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lily-pistil",
      name: "Central Pistil",
      kind: "cylinder",
      position: [0, 0.56, 0],
      rotation: [0, 0, 0],
      scale: [0.055, 0.44, 0.055],
      color: "#98d8b7",
      deformation: { bend: 0.08, taper: 0.2, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lily-leaf-1",
      name: "Left Arching Leaf",
      kind: "leaf",
      position: [-0.04, -0.42, 0],
      rotation: [0.88, -1.4, 0],
      rotationOrder: "YXZ",
      scale: [0.68, 0.96, 0.85],
      color: "#5f8d6b",
      deformation: { bend: 0.16, taper: 0.18, twist: 0.08, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lily-leaf-2",
      name: "Right Arching Leaf",
      kind: "leaf",
      position: [0.04, -0.64, 0],
      rotation: [0.92, 1.55, 0],
      rotationOrder: "YXZ",
      scale: [0.62, 0.88, 0.82],
      color: "#4d7c59",
      deformation: { bend: 0.14, taper: 0.18, twist: -0.08, extrudeDepth: 1 },
      visible: true,
    },
  ];

  // 5 golden stamens radiating around the pistil
  for (let s = 0; s < 5; s++) {
    const a = (s * Math.PI * 2) / 5 + 0.3;
    nodes.push({
      id: `lily-stamen-${s + 1}`,
      name: `Golden Stamen ${s + 1}`,
      kind: "cylinder",
      position: [Math.sin(a) * 0.07, 0.56, Math.cos(a) * 0.07],
      rotation: [0.28, a, 0],
      rotationOrder: "YXZ",
      scale: [0.025, 0.42, 0.025],
      color: "#eab308",
      deformation: { bend: 0.15, taper: 0.3, twist: 0, extrudeDepth: 1 },
      visible: true,
    });
    nodes.push({
      id: `lily-anther-${s + 1}`,
      name: `Pollen Anther ${s + 1}`,
      kind: "sphere",
      position: [Math.sin(a) * 0.16, 0.77, Math.cos(a) * 0.16],
      rotation: [0.4, a, 0],
      rotationOrder: "YXZ",
      scale: [0.055, 0.032, 0.085],
      color: "#d97706",
      emissive: "#f59e0b",
      emissiveIntensity: 0.12,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    });
  }

  // 6 radially arching petals (3 inner, 3 outer) using YXZ rotationOrder so they flare outward cleanly
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6;
    const isOuter = i % 2 === 0;
    const tilt = isOuter ? 0.94 : 0.64;
    const r = isOuter ? 0.06 : 0.04;
    nodes.push({
      id: `lily-petal-${i + 1}`,
      name: `${isOuter ? "Outer" : "Inner"} Petal ${i + 1}`,
      kind: "petal",
      position: [Math.sin(angle) * r, isOuter ? 0.34 : 0.37, Math.cos(angle) * r],
      rotation: [tilt, angle, 0],
      rotationOrder: "YXZ",
      scale: isOuter ? [0.78, 0.88, 0.85] : [0.68, 0.78, 0.8],
      color: isOuter ? petalColor : innerColor,
      deformation: { bend: isOuter ? 0.24 : 0.14, taper: 0.06, twist: 0, extrudeDepth: 1 },
      visible: true,
    });
  }
  return nodes;
}

export function createRoseNodes(
  innerHex = "#b91c2e",
  midHex = "#d9384a",
  outerHex = "#f26b7f"
): SceneNode[] {
  const nodes: SceneNode[] = [
    {
      id: "rose-stem",
      name: "Rose Stem",
      kind: "stem",
      position: [0, -0.58, 0],
      rotation: [0, 0, 0],
      scale: [0.1, 1.55, 0.1],
      color: "#3d6b4c",
      deformation: { bend: 0, taper: 0.1, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "rose-calyx",
      name: "Green Calyx Cup",
      kind: "cone",
      position: [0, 0.16, 0],
      rotation: [Math.PI, 0, 0],
      scale: [0.34, 0.24, 0.34],
      color: "#4d7c59",
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "rose-bud",
      name: "Inner Spiral Bud",
      kind: "cone",
      position: [0, 0.42, 0],
      rotation: [0, 0.3, 0],
      scale: [0.22, 0.42, 0.22],
      color: innerHex,
      deformation: { bend: 0, taper: 0.1, twist: 1.1, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "rose-leaf-1",
      name: "Foliage Leaf Left",
      kind: "leaf",
      position: [-0.03, -0.45, 0],
      rotation: [0.95, -1.4, 0],
      rotationOrder: "YXZ",
      scale: [0.62, 0.72, 0.78],
      color: "#4d7c59",
      deformation: { bend: 0.12, taper: 0.15, twist: 0.08, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "rose-leaf-2",
      name: "Foliage Leaf Right",
      kind: "leaf",
      position: [0.03, -0.68, 0],
      rotation: [0.9, 1.7, 0],
      rotationOrder: "YXZ",
      scale: [0.56, 0.65, 0.72],
      color: "#3d6b4c",
      deformation: { bend: 0.1, taper: 0.15, twist: -0.06, extrudeDepth: 1 },
      visible: true,
    },
  ];

  // Inner cupped ring (5 petals)
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + 0.25;
    nodes.push({
      id: `rose-inner-${i + 1}`,
      name: `Inner Rose Petal ${i + 1}`,
      kind: "petal",
      position: [Math.sin(a) * 0.09, 0.22, Math.cos(a) * 0.09],
      rotation: [0.36, a, 0],
      rotationOrder: "YXZ",
      scale: [0.65, 0.56, 0.72],
      color: innerHex,
      deformation: { bend: 0.08, taper: -0.1, twist: 0.18, extrudeDepth: 1 },
      visible: true,
    });
  }

  // Mid ring (6 petals)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6 + 0.5;
    nodes.push({
      id: `rose-mid-${i + 1}`,
      name: `Mid Rose Petal ${i + 1}`,
      kind: "petal",
      position: [Math.sin(a) * 0.14, 0.2, Math.cos(a) * 0.14],
      rotation: [0.66, a, 0],
      rotationOrder: "YXZ",
      scale: [0.8, 0.62, 0.8],
      color: midHex,
      deformation: { bend: 0.18, taper: -0.08, twist: 0.12, extrudeDepth: 1 },
      visible: true,
    });
  }

  // Outer curled bloom ring (7 petals)
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7;
    nodes.push({
      id: `rose-outer-${i + 1}`,
      name: `Outer Rose Petal ${i + 1}`,
      kind: "petal",
      position: [Math.sin(a) * 0.18, 0.17, Math.cos(a) * 0.18],
      rotation: [0.98, a, 0],
      rotationOrder: "YXZ",
      scale: [0.92, 0.68, 0.88],
      color: outerHex,
      deformation: { bend: 0.34, taper: -0.05, twist: 0.08, extrudeDepth: 1 },
      visible: true,
    });
  }
  return nodes;
}

export function createClayPotNodes(bodyColor = "#d9d4cb", bandColor = "#94b0a3"): SceneNode[] {
  return [
    {
      id: "clay-pot-body",
      name: "Hand-Coiled Pot Body",
      kind: "pot",
      position: [0, -0.1, 0],
      rotation: [0, 0, 0],
      scale: [1.05, 1.08, 1.05],
      color: bodyColor,
      deformation: { bend: 0, taper: 0.05, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "clay-pot-rim",
      name: "Flared Lip Collar",
      kind: "torus",
      position: [0, 0.58, 0],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.76, 0.76, 0.55],
      color: "#ece3d3",
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "clay-pot-band",
      name: "Embossed Mid Band",
      kind: "torus",
      position: [0, 0.06, 0],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.89, 0.89, 0.34],
      color: bandColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "clay-pot-foot",
      name: "Grounded Foot Ring",
      kind: "cylinder",
      position: [0, -0.78, 0],
      rotation: [0, 0, 0],
      scale: [0.66, 0.16, 0.66],
      color: "#cbbba0",
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
  ];
}

export function createTerracottaLampNodes(bodyColor = "#c6633f", trimColor = "#dfb08b"): SceneNode[] {
  return [
    {
      id: "lamp-pedestal",
      name: "Carved Terracotta Base",
      kind: "cylinder",
      position: [0, -0.64, 0],
      rotation: [0, 0, 0],
      scale: [0.72, 0.22, 0.72],
      color: "#944028",
      deformation: { bend: 0, taper: -0.22, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lamp-bowl",
      name: "Scalloped Oil Reservoir",
      kind: "bowl",
      position: [0, -0.14, 0],
      rotation: [0, 0, 0],
      scale: [1.18, 0.68, 1.18],
      color: bodyColor,
      deformation: { bend: 0, taper: 0.12, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lamp-spout",
      name: "Pinched Wick Spout",
      kind: "cone",
      position: [0, 0.08, 0.92],
      rotation: [Math.PI / 2 - 0.16, 0, 0],
      scale: [0.22, 0.48, 0.14],
      color: "#d67f48",
      deformation: { bend: 0.18, taper: 0.25, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lamp-rim-ring",
      name: "Stamped Border Ring",
      kind: "torus",
      position: [0, 0.16, 0],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.98, 0.98, 0.36],
      color: trimColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lamp-wick",
      name: "Braided Cotton Wick",
      kind: "cylinder",
      position: [0, 0.14, 0.98],
      rotation: [0.35, 0, 0],
      scale: [0.045, 0.18, 0.045],
      color: "#e8dfc9",
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lamp-flame",
      name: "Warm Flame Preview",
      kind: "cone",
      position: [0, 0.34, 1.03],
      rotation: [0, 0, 0],
      scale: [0.1, 0.3, 0.1],
      color: "#fbbf24",
      emissive: "#f59e0b",
      emissiveIntensity: 1.4,
      deformation: { bend: 0.12, taper: 0.2, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
  ];
}

export function createLanternNodes(drumColor = "#f59e0b", collarColor = "#4f46e5"): SceneNode[] {
  return [
    {
      id: "lantern-body",
      name: "Pleated Paper Lantern",
      kind: "lantern",
      position: [0, 0.05, 0],
      rotation: [0, 0, 0],
      scale: [1.0, 1.25, 1.0],
      color: drumColor,
      emissive: "#d97706",
      emissiveIntensity: 0.22,
      deformation: { bend: 0, taper: 0, twist: 0.12, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lantern-top-collar",
      name: "Top Indigo Collar",
      kind: "torus",
      position: [0, 0.72, 0],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.56, 0.56, 0.45],
      color: collarColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lantern-bottom-collar",
      name: "Bottom Indigo Collar",
      kind: "torus",
      position: [0, -0.62, 0],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.56, 0.56, 0.45],
      color: collarColor,
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lantern-handle",
      name: "Suspension Ring",
      kind: "torus",
      position: [0, 0.94, 0],
      rotation: [0, 0, 0],
      scale: [0.22, 0.22, 0.22],
      color: "#eab308",
      deformation: { bend: 0, taper: 0, twist: 0, extrudeDepth: 1 },
      visible: true,
    },
    {
      id: "lantern-tassel",
      name: "Festive Tassel Cone",
      kind: "cone",
      position: [0, -0.92, 0],
      rotation: [0, 0, 0],
      scale: [0.16, 0.48, 0.16],
      color: "#d9384a",
      deformation: { bend: 0, taper: 0.1, twist: 0.3, extrudeDepth: 1 },
      visible: true,
    },
  ];
}

export const READY_TEMPLATES: CraftTemplate[] = [
  {
    id: "paper-lily",
    name: "Paper Lily",
    subtitle: "Wedding & Ceremony Centerpiece",
    materialSlug: "paper",
    occasion: "Wedding reception",
    style: "Elegant botanical minimalism",
    intent: "Symbolizes purity and heartfelt celebration",
    scene: {
      nodes: createLilyNodes(),
      backgroundMode: "studio",
      crossSection: false,
      crossSectionY: 0.2,
      glazeEnabled: false,
      previewQuality: "high",
    },
    materialList: [
      { item: "Bridal Ivory 160gsm Cardstock", quantity: "3 A4 sheets", notes: "For 6 curved petals" },
      { item: "Sage Green Craft Paper", quantity: "1 sheet", notes: "For 2 arching leaves & stem wrap" },
      { item: "Saffron Gold Stamen Wire & Beads", quantity: "5 filaments" },
      { item: "18-Gauge Floral Wire & PVA Glue", quantity: "30 cm + 15 ml" },
    ],
    steps: [
      "Cut 6 elongated teardrop petals from Bridal Ivory cardstock and score a gentle center spine on each.",
      "Curl each petal tip gracefully outward over a wooden dowel for natural botanical sweep.",
      "Wrap floral wire with green paper strip and mount 5 golden stamen filaments around the central pistil.",
      "Attach 3 inner petals at 120-degree intervals, followed by 3 staggered outer petals.",
      "Mount two arching sage leaves along the lower stem and allow PVA glue 30 minutes to cure.",
    ],
  },
  {
    id: "red-paper-rose",
    name: "Red Paper Rose",
    subtitle: "Romantic Layered Keepsake",
    materialSlug: "paper",
    occasion: "Anniversary or Valentine gift",
    style: "Classic romantic layered bloom",
    intent: "Timeless keepsake rose that never wilts",
    scene: {
      nodes: createRoseNodes(),
      backgroundMode: "studio",
      crossSection: false,
      crossSectionY: 0.2,
      glazeEnabled: false,
      previewQuality: "high",
    },
    materialList: [
      { item: "Crimson & Rose Quartz Cardstock", quantity: "3 A4 sheets" },
      { item: "Forest Fern Cardstock", quantity: "1 A4 sheet" },
      { item: "Bamboo Skewer or Floral Wire", quantity: "1 piece (25 cm)" },
      { item: "Fast-Tack Craft Adhesive", quantity: "10 ml" },
    ],
    steps: [
      "Roll one narrow petal strip tightly around the stem tip to form the central spiral bud.",
      "Cup 5 small inner petals inward and stagger around the bud.",
      "Shape 6 medium petals and curl 7 outer petals outward for full multi-tier bloom depth.",
      "Slide the green star calyx cup up to the base of the petals and add foliage leaves.",
    ],
  },
  {
    id: "clay-pot",
    name: "Sculpted Clay Pot",
    subtitle: "Matte Minimalist Planter",
    materialSlug: "clay",
    occasion: "Home studio desk planter",
    style: "Nordic matte organic",
    intent: "Calm tactile vessel for succulents or brushes",
    scene: {
      nodes: createClayPotNodes(),
      backgroundMode: "studio",
      crossSection: false,
      crossSectionY: 0.1,
      glazeEnabled: false,
      previewQuality: "high",
    },
    materialList: [
      { item: "Natural Stone Air-Dry Clay", quantity: "650 g" },
      { item: "Celadon Accent Clay Strip", quantity: "80 g" },
      { item: "Scoring Needle & Damp Sponge", quantity: "1 set" },
      { item: "Matte Acrylic Varnish", quantity: "20 ml" },
    ],
    steps: [
      "Roll an 11 mm circular base disc and score its outer perimeter.",
      "Roll uniform 12 mm clay coils and spiral upward while blending inner seams cleanly.",
      "Add the flared lip collar and celadon embossed mid-band using slip-and-score.",
      "Smooth exterior gently with a damp sponge, preserving subtle handmade surface grain.",
      "Dry slowly away from direct sunlight for 36 hours before sealing.",
    ],
  },
  {
    id: "terracotta-lamp",
    name: "Terracotta Lamp / Ornament",
    subtitle: "Festive Carved Diya Vessel",
    materialSlug: "terracotta",
    occasion: "Festival of Lights & evening patio",
    style: "Traditional carved earthenware",
    intent: "Warm welcoming glow anchored by earthy terracotta texture",
    scene: {
      nodes: createTerracottaLampNodes(),
      backgroundMode: "warm",
      crossSection: false,
      crossSectionY: 0.0,
      glazeEnabled: true,
      previewQuality: "high",
    },
    materialList: [
      { item: "Red Terracotta Clay", quantity: "400 g" },
      { item: "Wooden Carving Stylus", quantity: "1 tool" },
      { item: "Clear Heat-Safe Ceramic Glaze (optional)", quantity: "25 ml" },
      { item: "Cotton Wick & Lamp Oil", quantity: "1 set" },
    ],
    steps: [
      "Form a steady flared pedestal base and join it to a wide pinched reservoir bowl.",
      "Pinch one edge smoothly outward into a tapered wick spout.",
      "Stamp radial ornamental notches around the upper rim collar while leather-hard.",
      "Air-dry 48 hours (and bisque-fire or seal with clear heat-safe glaze) before lighting.",
    ],
  },
  {
    id: "festival-lantern",
    name: "Festival Lantern",
    subtitle: "Pleated Hanging Celebration Lamp",
    materialSlug: "mixed-media",
    occasion: "Cultural festival & courtyard decor",
    style: "Vibrant pleated geometric",
    intent: "Captures warm celebratory light with contrasting indigo collars",
    scene: {
      nodes: createLanternNodes(),
      backgroundMode: "dark",
      crossSection: false,
      crossSectionY: 0.0,
      glazeEnabled: false,
      previewQuality: "high",
    },
    materialList: [
      { item: "Translucent Saffron Vellum Paper", quantity: "2 A3 sheets" },
      { item: "Royal Indigo Cardstock", quantity: "1 sheet", notes: "Top & bottom structural rings" },
      { item: "Crimson Embroidery Thread Tassel", quantity: "1 piece" },
      { item: "LED Warm Fairy Puck", quantity: "1 battery unit" },
    ],
    steps: [
      "Score saffron vellum at 1.5 cm intervals and fold alternating mountain/valley pleats.",
      "Join ends into a cylindrical drum and lock into top and bottom indigo collar rings.",
      "Thread brass-toned suspension ring at the crown and anchor crimson tassel beneath.",
      "Place cool LED puck inside for safe warm illumination.",
    ],
  },
];

export function getSeedMaterial(slug: MaterialSlug) {
  return SEED_MATERIALS.find((m) => m.slug === slug) ?? SEED_MATERIALS[0];
}
