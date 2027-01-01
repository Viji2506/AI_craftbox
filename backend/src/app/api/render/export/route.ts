import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureSeeded } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { parseJsonBody, toValidObjectId } from "@/lib/api-helpers";
import { serializeMaterial } from "@/lib/serializers";
import {
  GeneratedImageModel,
  HistoryEntryModel,
  MaterialModel,
  ProjectModel,
} from "@/models";

const ExportRequestSchema = z.object({
  format: z.enum(["png", "glb", "pdf", "json"]),
  projectId: z.string().optional(),
  title: z.string().min(1).max(120),
  materialSlug: z.enum(["paper", "clay", "terracotta", "fabric", "mixed-media"]),
  steps: z.array(z.string()).optional().default([]),
  materialList: z
    .array(z.object({ item: z.string(), quantity: z.string(), notes: z.string().optional() }))
    .optional()
    .default([]),
  nodeCount: z.number().int().min(0).optional().default(0),
  imageDataUrl: z.string().max(400_000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const user = await getSessionUser();
    const parsed = await parseJsonBody(req, ExportRequestSchema, "Invalid export payload");
    if (parsed.errorResponse) return parsed.errorResponse;

    const d = parsed.data;
    const validProjectId = toValidObjectId(d.projectId);
    const matDoc = await MaterialModel.findOne({ slug: d.materialSlug }).lean();
    const material = matDoc ? serializeMaterial(matDoc) : null;

    if (user) {
      const tasks: Promise<unknown>[] = [
        HistoryEntryModel.create({
          userId: user.id,
          projectId: validProjectId,
          action: `export_${d.format}`,
          summary: `Exported "${d.title}" as ${d.format.toUpperCase()} (${d.materialSlug})`,
          details: {
            format: d.format,
            nodeCount: d.nodeCount,
            hasImage: Boolean(d.imageDataUrl),
          },
        }),
      ];

      if (d.imageDataUrl && d.imageDataUrl.startsWith("data:image/")) {
        tasks.push(
          GeneratedImageModel.create({
            userId: user.id,
            projectId: validProjectId,
            title: d.title,
            materialSlug: d.materialSlug,
            format: d.format,
            imageDataUrl: d.imageDataUrl,
            nodeCount: d.nodeCount,
          })
        );
        if (validProjectId) {
          tasks.push(
            ProjectModel.updateOne(
              { _id: validProjectId, userId: user.id },
              { $set: { thumbnailDataUrl: d.imageDataUrl } }
            )
          );
        }
      }

      await Promise.all(tasks);
    }

    return NextResponse.json({
      ok: true,
      exportedAt: new Date().toISOString(),
      craftPlan: {
        title: d.title,
        materialName: material?.name ?? d.materialSlug,
        dryingConstraints: material?.dryingConstraints ?? "",
        techniques: material?.constructionTechniques ?? [],
        steps: d.steps,
        materialList: d.materialList,
      },
    });
  } catch (err) {
    console.error("POST /api/render/export error:", err);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
