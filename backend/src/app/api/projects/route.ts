import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJsonBody, requireAuthUser } from "@/lib/api-helpers";
import { DEFAULT_SCENE, serializeProject } from "@/lib/serializers";
import { GeneratedImageModel, HistoryEntryModel, ProjectModel } from "@/models";

const CreateProjectSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(500).optional().default(""),
  materialSlug: z.enum(["paper", "clay", "terracotta", "fabric", "mixed-media"]).default("paper"),
  occasion: z.string().max(120).optional().default(""),
  style: z.string().max(120).optional().default(""),
  intent: z.string().max(200).optional().default(""),
  scene: z.any().optional(),
  chatHistory: z.array(z.any()).optional().default([]),
  materialList: z.array(z.any()).optional().default([]),
  steps: z.array(z.string()).optional().default([]),
  versions: z.array(z.any()).optional().default([]),
  thumbnailDataUrl: z.string().optional().default(""),
});

export async function GET() {
  try {
    const auth = await requireAuthUser();
    if (auth.errorResponse) return auth.errorResponse;

    const projects = await ProjectModel.find({ userId: auth.user.id })
      .sort({ updatedAt: -1 })
      .lean();

    return NextResponse.json({ projects: projects.map(serializeProject) });
  } catch (err) {
    console.error("GET /api/projects error:", err);
    return NextResponse.json({ error: "Failed to load projects" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuthUser("Please sign in or continue as guest to save projects");
    if (auth.errorResponse) return auth.errorResponse;

    const parsed = await parseJsonBody(req, CreateProjectSchema, "Invalid project data");
    if (parsed.errorResponse) return parsed.errorResponse;

    const d = parsed.data;
    const scene = d.scene ?? DEFAULT_SCENE;
    const versions =
      d.versions && d.versions.length > 0
        ? d.versions
        : [
            {
              id: `v1-${Date.now()}`,
              label: "v1 Initial Save",
              timestamp: new Date().toISOString(),
              scene,
              materialSlug: d.materialSlug,
              note: "Created in CraftBox-AI Studio",
            },
          ];

    const created = await ProjectModel.create({
      userId: auth.user.id,
      title: d.title,
      description: d.description,
      materialSlug: d.materialSlug,
      occasion: d.occasion,
      style: d.style,
      intent: d.intent,
      scene,
      chatHistory: d.chatHistory,
      materialList: d.materialList,
      steps: d.steps,
      versions,
      thumbnailDataUrl: d.thumbnailDataUrl,
    });

    const writes: Promise<unknown>[] = [
      HistoryEntryModel.create({
        userId: auth.user.id,
        projectId: created._id,
        action: "project_created",
        summary: `Saved new craft project "${created.title}" (${created.materialSlug})`,
      }),
    ];

    if (d.thumbnailDataUrl && d.thumbnailDataUrl.startsWith("data:image/")) {
      writes.push(
        GeneratedImageModel.create({
          userId: auth.user.id,
          projectId: created._id,
          title: created.title,
          materialSlug: created.materialSlug,
          format: "save",
          imageDataUrl: d.thumbnailDataUrl,
          nodeCount: Array.isArray(scene?.nodes) ? scene.nodes.length : 0,
        })
      );
    }

    await Promise.all(writes);

    return NextResponse.json({ project: serializeProject(created) }, { status: 201 });
  } catch (err) {
    console.error("POST /api/projects error:", err);
    return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
  }
}
