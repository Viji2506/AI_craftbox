import type { IGeneratedImage, IKnowledgeEntry, IMaterial, IProject } from "@/models";
import type {
  GeneratedImageDTO,
  KnowledgeEntryDTO,
  MaterialDTO,
  MaterialSlug,
  ProjectDTO,
  SceneData,
} from "@/types/craft";

export const DEFAULT_SCENE: SceneData = {
  nodes: [],
  backgroundMode: "studio",
  crossSection: false,
  crossSectionY: 0.2,
  glazeEnabled: false,
  previewQuality: "high",
};

export function serializeMaterial(doc: IMaterial): MaterialDTO {
  return {
    id: String(doc._id),
    slug: doc.slug as MaterialSlug,
    name: doc.name,
    description: doc.description,
    malleability: doc.malleability,
    constructionTechniques: doc.constructionTechniques ?? [],
    dryingConstraints: doc.dryingConstraints,
    availableColors: (doc.availableColors ?? []).map((c) => ({
      name: c.name,
      hex: c.hex,
      ...(c.group ? { group: c.group } : {}),
    })),
    defaultColor: doc.defaultColor,
    textureType: doc.textureType,
    finishRoughness: doc.finishRoughness,
    finishMetalness: doc.finishMetalness,
    finishClearcoat: doc.finishClearcoat,
    transmission: doc.transmission,
    compatibleShapes: doc.compatibleShapes ?? [],
    promptHints: doc.promptHints,
  };
}

export function serializeKnowledge(doc: IKnowledgeEntry): KnowledgeEntryDTO {
  return {
    id: String(doc._id),
    materialSlug: doc.materialSlug as MaterialSlug,
    title: doc.title,
    category: doc.category,
    patternType: doc.patternType,
    techniques: doc.techniques ?? [],
    designRules: doc.designRules,
    symbolicMeanings: doc.symbolicMeanings ?? [],
    stepsSummary: doc.stepsSummary,
  };
}

export function serializeProject(doc: IProject): ProjectDTO {
  return {
    id: String(doc._id),
    userId: String(doc.userId),
    title: doc.title,
    description: doc.description ?? "",
    materialSlug: doc.materialSlug as MaterialSlug,
    occasion: doc.occasion ?? "",
    style: doc.style ?? "",
    intent: doc.intent ?? "",
    scene: doc.scene ?? DEFAULT_SCENE,
    chatHistory: doc.chatHistory ?? [],
    materialList: doc.materialList ?? [],
    steps: doc.steps ?? [],
    versions: doc.versions ?? [],
    thumbnailDataUrl: doc.thumbnailDataUrl ?? "",
    status: doc.status ?? "draft",
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

export function serializeGeneratedImage(doc: IGeneratedImage): GeneratedImageDTO {
  return {
    id: String(doc._id),
    userId: String(doc.userId),
    projectId: doc.projectId ? String(doc.projectId) : null,
    title: doc.title,
    materialSlug: doc.materialSlug as MaterialSlug,
    format: doc.format,
    imageDataUrl: doc.imageDataUrl,
    nodeCount: doc.nodeCount ?? 0,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}
