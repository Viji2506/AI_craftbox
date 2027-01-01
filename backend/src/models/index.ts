import mongoose, { Model, Schema, Types } from "mongoose";
import type {
  ChatMessage,
  ColorOption,
  MaterialItemNeed,
  MaterialSlug,
  ProjectVersion,
  SceneData,
  ShapeKind,
  UserPreferences,
} from "@/types/craft";

export interface IUser {
  _id: Types.ObjectId;
  email: string;
  name: string;
  passwordHash: string;
  isGuest: boolean;
  loginCount: number;
  lastLoginAt: Date;
  preferences: UserPreferences;
  createdAt: Date;
}

export interface ILoginLog {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  email: string;
  name: string;
  method: string;
  isGuest: boolean;
  userAgent: string;
  createdAt: Date;
}

export interface IMaterial {
  _id: Types.ObjectId;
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
  createdAt: Date;
}

export interface IKnowledgeEntry {
  _id: Types.ObjectId;
  materialSlug: string;
  title: string;
  category: string;
  patternType: string;
  techniques: string[];
  designRules: string;
  symbolicMeanings: string[];
  stepsSummary: string;
  createdAt: Date;
}

export interface IProject {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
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
  createdAt: Date;
  updatedAt: Date;
}

export interface IHistoryEntry {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  projectId: Types.ObjectId | null;
  action: string;
  summary: string;
  details: Record<string, unknown>;
  createdAt: Date;
}

export interface IGeneratedImage {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  projectId: Types.ObjectId | null;
  title: string;
  materialSlug: MaterialSlug;
  format: "png" | "glb" | "pdf" | "json" | "save";
  imageDataUrl: string;
  nodeCount: number;
  createdAt: Date;
}

const PreferencesSchema = new Schema<UserPreferences>(
  {
    defaultMaterial: { type: String, default: "paper" },
    units: { type: String, default: "cm" },
    previewQuality: { type: String, default: "high" },
    tourCompleted: { type: Boolean, default: false },
    theme: { type: String, default: "dark" },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true },
  passwordHash: { type: String, required: true },
  isGuest: { type: Boolean, default: false },
  loginCount: { type: Number, default: 1 },
  lastLoginAt: { type: Date, default: Date.now },
  preferences: { type: PreferencesSchema, default: () => ({}) },
  createdAt: { type: Date, default: Date.now },
});

const LoginLogSchema = new Schema<ILoginLog>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  email: { type: String, required: true },
  name: { type: String, required: true },
  method: { type: String, default: "password" },
  isGuest: { type: Boolean, default: false },
  userAgent: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
});

const ColorOptionSchema = new Schema<ColorOption>(
  {
    name: { type: String, required: true },
    hex: { type: String, required: true },
    group: { type: String },
  },
  { _id: false }
);

const MaterialSchema = new Schema<IMaterial>({
  slug: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  description: { type: String, required: true },
  malleability: { type: String, required: true },
  constructionTechniques: { type: [String], default: [] },
  dryingConstraints: { type: String, required: true },
  availableColors: { type: [ColorOptionSchema], default: [] },
  defaultColor: { type: String, required: true },
  textureType: { type: String, required: true },
  finishRoughness: { type: Number, required: true },
  finishMetalness: { type: Number, default: 0 },
  finishClearcoat: { type: Number, default: 0 },
  transmission: { type: Number, default: 0 },
  compatibleShapes: { type: [String], default: [] },
  promptHints: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

const KnowledgeEntrySchema = new Schema<IKnowledgeEntry>({
  materialSlug: { type: String, required: true, index: true },
  title: { type: String, required: true },
  category: { type: String, required: true },
  patternType: { type: String, required: true },
  techniques: { type: [String], default: [] },
  designRules: { type: String, required: true },
  symbolicMeanings: { type: [String], default: [] },
  stepsSummary: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

const ProjectSchema = new Schema<IProject>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    materialSlug: { type: String, default: "paper" },
    occasion: { type: String, default: "" },
    style: { type: String, default: "" },
    intent: { type: String, default: "" },
    scene: { type: Schema.Types.Mixed, required: true },
    chatHistory: { type: Schema.Types.Mixed, default: () => [] },
    materialList: { type: Schema.Types.Mixed, default: () => [] },
    steps: { type: [String], default: [] },
    versions: { type: Schema.Types.Mixed, default: () => [] },
    thumbnailDataUrl: { type: String, default: "" },
    status: { type: String, default: "draft" },
  },
  { timestamps: true }
);

const HistoryEntrySchema = new Schema<IHistoryEntry>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null },
  action: { type: String, required: true },
  summary: { type: String, required: true },
  details: { type: Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now },
});

const GeneratedImageSchema = new Schema<IGeneratedImage>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null },
  title: { type: String, required: true },
  materialSlug: { type: String, default: "paper" },
  format: { type: String, default: "png" },
  imageDataUrl: { type: String, required: true },
  nodeCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

export const UserModel: Model<IUser> =
  (mongoose.models.User as Model<IUser>) || mongoose.model<IUser>("User", UserSchema);

export const LoginLogModel: Model<ILoginLog> =
  (mongoose.models.LoginLog as Model<ILoginLog>) ||
  mongoose.model<ILoginLog>("LoginLog", LoginLogSchema);

export const MaterialModel: Model<IMaterial> =
  (mongoose.models.Material as Model<IMaterial>) ||
  mongoose.model<IMaterial>("Material", MaterialSchema);

export const KnowledgeEntryModel: Model<IKnowledgeEntry> =
  (mongoose.models.KnowledgeEntry as Model<IKnowledgeEntry>) ||
  mongoose.model<IKnowledgeEntry>("KnowledgeEntry", KnowledgeEntrySchema);

export const ProjectModel: Model<IProject> =
  (mongoose.models.Project as Model<IProject>) ||
  mongoose.model<IProject>("Project", ProjectSchema);

export const HistoryEntryModel: Model<IHistoryEntry> =
  (mongoose.models.HistoryEntry as Model<IHistoryEntry>) ||
  mongoose.model<IHistoryEntry>("HistoryEntry", HistoryEntrySchema);

export const GeneratedImageModel: Model<IGeneratedImage> =
  (mongoose.models.GeneratedImage as Model<IGeneratedImage>) ||
  mongoose.model<IGeneratedImage>("GeneratedImage", GeneratedImageSchema);
