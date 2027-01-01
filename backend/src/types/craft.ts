export type MaterialSlug = "paper" | "clay" | "terracotta" | "fabric" | "mixed-media";

export type ShapeKind =
  | "sphere"
  | "cylinder"
  | "cone"
  | "box"
  | "torus"
  | "petal"
  | "leaf"
  | "stem"
  | "vase"
  | "pot"
  | "bowl"
  | "lantern"
  | "paper-fold"
  | "extrusion";

export type ToolMode =
  | "select"
  | "move"
  | "rotate"
  | "scale"
  | "paint"
  | "cut"
  | "text"
  | "shape"
  | "measure";

export interface DeformationParams {
  bend: number; // -1 to 1
  taper: number; // -0.6 to 0.8
  twist: number; // -2 to 2 radians
  extrudeDepth: number; // 0.2 to 3
  glaze?: boolean;
}

export interface SceneNode {
  id: string;
  name: string;
  kind: ShapeKind;
  position: [number, number, number];
  rotation: [number, number, number];
  rotationOrder?: "XYZ" | "YXZ";
  scale: [number, number, number];
  color: string;
  materialOverride?: MaterialSlug;
  emissive?: string;
  emissiveIntensity?: number;
  deformation: DeformationParams;
  groupId?: string;
  textLabel?: string;
  visible: boolean;
}

export interface SceneData {
  nodes: SceneNode[];
  backgroundMode: "studio" | "dark" | "warm" | "daylight";
  crossSection: boolean;
  crossSectionY: number;
  glazeEnabled: boolean;
  previewQuality: "standard" | "high";
}

export interface ColorOption {
  name: string;
  hex: string;
  group?: string;
}

export interface MaterialItemNeed {
  item: string;
  quantity: string;
  notes?: string;
}

export interface AISuggestionCard {
  id: string;
  title: string;
  summary: string;
  rank: number;
  materialSlug: MaterialSlug;
  compatibleShapes: ShapeKind[];
  colors: ColorOption[];
  textureNote: string;
  steps: string[];
  materialList: MaterialItemNeed[];
  modifications: string[];
  scenePatch: SceneNode[];
  status: "pending" | "accepted" | "edited" | "rejected";
  editedNote?: string;
}

export interface StructuredCraftFactors {
  material: MaterialSlug;
  occasion: string;
  style: string;
  intent: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  structuredFactors?: StructuredCraftFactors;
  suggestions?: AISuggestionCard[];
  source?: "gemini" | "fallback";
}

export interface ProjectVersion {
  id: string;
  label: string;
  timestamp: string;
  scene: SceneData;
  materialSlug: MaterialSlug;
  note: string;
}

export interface MaterialDTO {
  id: string;
  slug: MaterialSlug;
  name: string;
  description: string;
  malleability: string;
  constructionTechniques: string[];
  dryingConstraints: string;
  availableColors: ColorOption[];
  defaultColor: string;
  textureType: string;
  finishRoughness: number;
  finishMetalness: number;
  finishClearcoat: number;
  transmission: number;
  compatibleShapes: ShapeKind[];
  promptHints: string;
}

export interface KnowledgeEntryDTO {
  id: string;
  materialSlug: MaterialSlug;
  title: string;
  category: string;
  patternType: string;
  techniques: string[];
  designRules: string;
  symbolicMeanings: string[];
  stepsSummary: string;
}

export interface ProjectDTO {
  id: string;
  userId: string;
  title: string;
  description: string;
  materialSlug: MaterialSlug;
  occasion: string;
  style: string;
  intent: string;
  scene: SceneData;
  chatHistory: ChatMessage[];
  materialList: MaterialItemNeed[];
  steps: string[];
  versions: ProjectVersion[];
  thumbnailDataUrl: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  defaultMaterial: MaterialSlug;
  units: "cm" | "mm" | "in";
  previewQuality: "standard" | "high";
  tourCompleted: boolean;
  theme: "dark" | "light";
}

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  isGuest: boolean;
  loginCount?: number;
  lastLoginAt?: string;
  preferences: UserPreferences;
}

export interface DbUserRecordDTO {
  id: string;
  email: string;
  name: string;
  isGuest: boolean;
  loginCount: number;
  lastLoginAt: string;
  createdAt: string;
  projectsCount: number;
}

export interface LoginLogDTO {
  id: string;
  userId: string;
  email: string;
  name: string;
  method: string;
  isGuest: boolean;
  userAgent: string;
  createdAt: string;
}

export interface GeneratedImageDTO {
  id: string;
  userId: string;
  projectId: string | null;
  title: string;
  materialSlug: MaterialSlug;
  format: "png" | "glb" | "pdf" | "json" | "save";
  imageDataUrl: string;
  nodeCount: number;
  createdAt: string;
}

export interface UsageStatsDTO {
  totalProjects: number;
  totalParts: number;
  totalVersions: number;
  aiSuggestionsCount: number;
  aiModificationsCount: number;
  exportsCount: number;
  generatedImagesCount: number;
}

export interface GuidedBuildStep {
  stepNumber: number;
  title: string;
  instruction: string;
  craftTip: string;
  suggestedTool: ToolMode;
  nodesToAdd: SceneNode[];
}

export interface GuidedBuildPlan {
  id: string;
  projectTitle: string;
  analysisSummary: string;
  detectedCraftType: string;
  materialSlug: MaterialSlug;
  estimatedTime: string;
  materialList: MaterialItemNeed[];
  steps: GuidedBuildStep[];
  source: "gemini" | "fallback";
}

export interface CraftTemplate {
  id: string;
  name: string;
  subtitle: string;
  materialSlug: MaterialSlug;
  occasion: string;
  style: string;
  intent: string;
  scene: SceneData;
  materialList: MaterialItemNeed[];
  steps: string[];
}
