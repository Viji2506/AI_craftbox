import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJsonBody, requireAuthUser, toValidObjectId } from "@/lib/api-helpers";
import { serializeProject } from "@/lib/serializers";
import { GeneratedImageModel, HistoryEntryModel, ProjectModel } from "@/models";

const UpdateProjectSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  description: z.string().max(500).optional(),
  materialSlug: z.enum(["paper", "clay", "terracotta", "fabric", "mixed-media"]).optional(),
  occasion: z.string().max(120).optional(),
  style: z.string().max(120).optional(),
  intent: z.string().max(200).optional(),
  scene: z.any().optional(),
  chatHistory: z.array(z.any()).optional(),
  materialList: z.array(z.any()).optional(),
  steps: z.array(z.string()).optional(),
  versions: z.array(z.any()).optional(),
  thumbnailDataUrl: z.string().optional(),
  status: z.string().optional(),
});

function notFoundResponse() {
  return NextResponse.json({ error: "Project not found" }, { status: 404 });
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthUser();
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const validId = toValidObjectId(id);
    if (!validId) return notFoundResponse();

    const project = await ProjectModel.findOne({ _id: validId, userId: auth.user.id }).lean();
    if (!project) return notFoundResponse();

    return NextResponse.json({ project: serializeProject(project) });
  } catch (err) {
    console.error("GET /api/projects/[id] error:", err);
    return NextResponse.json({ error: "Failed to load project" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthUser();
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const validId = toValidObjectId(id);
    if (!validId) return notFoundResponse();

    const parsed = await parseJsonBody(req, UpdateProjectSchema, "Invalid update payload");
    if (parsed.errorResponse) return parsed.errorResponse;

    const d = parsed.data;
    const updateFields: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(d)) {
      if (value !== undefined) updateFields[key] = value;
    }

    const updated = await ProjectModel.findOneAndUpdate(
      { _id: validId, userId: auth.user.id },
      { $set: updateFields },
      { new: true }
    ).lean();

    if (!updated) return notFoundResponse();

    const writes: Promise<unknown>[] = [
      HistoryEntryModel.create({
        userId: auth.user.id,
        projectId: updated._id,
        action: "project_saved",
        summary: `Updated craft project "${updated.title}" (${updated.materialSlug})`,
      }),
    ];

    if (d.thumbnailDataUrl && d.thumbnailDataUrl.startsWith("data:image/")) {
      writes.push(
        GeneratedImageModel.findOneAndUpdate(
          { userId: auth.user.id, projectId: updated._id, format: "save" },
          {
            $set: {
              title: updated.title,
              materialSlug: updated.materialSlug,
              imageDataUrl: d.thumbnailDataUrl,
              nodeCount: Array.isArray(updated.scene?.nodes) ? updated.scene.nodes.length : 0,
              createdAt: new Date(),
            },
          },
          { upsert: true }
        )
      );
    }

    await Promise.all(writes);

    return NextResponse.json({ project: serializeProject(updated) });
  } catch (err) {
    console.error("PUT /api/projects/[id] error:", err);
    return NextResponse.json({ error: "Failed to update project" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthUser();
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const validId = toValidObjectId(id);
    if (!validId) return notFoundResponse();

    const deleted = await ProjectModel.findOneAndDelete({
      _id: validId,
      userId: auth.user.id,
    }).lean();

    if (!deleted) return notFoundResponse();

    await Promise.all([
      GeneratedImageModel.deleteMany({ userId: auth.user.id, projectId: validId }),
      HistoryEntryModel.create({
        userId: auth.user.id,
        action: "project_deleted",
        summary: `Deleted project "${deleted.title}"`,
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/projects/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete project" }, { status: 500 });
  }
}
