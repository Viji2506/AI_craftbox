import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getClientIp,
  loadMaterialContext,
  parseJsonBody,
  toValidObjectId,
} from "@/lib/api-helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { generateCraftModification } from "@/lib/ai-engine";
import { HistoryEntryModel } from "@/models";
import type { SceneNode } from "@/types/craft";

const ModifyRequestSchema = z.object({
  instruction: z.string().min(2, "Describe the modification you want").max(600),
  materialSlug: z.enum(["paper", "clay", "terracotta", "fabric", "mixed-media"]),
  occasion: z.string().max(120).optional().default(""),
  style: z.string().max(120).optional().default(""),
  intent: z.string().max(200).optional().default(""),
  currentNodes: z.array(z.any()).max(40).optional().default([]),
  projectId: z.string().optional(),
  history: z
    .array(z.object({ role: z.string(), content: z.string() }))
    .max(12)
    .optional()
    .default([]),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseJsonBody(req, ModifyRequestSchema, "Invalid modification request");
    if (parsed.errorResponse) return parsed.errorResponse;

    const { instruction, materialSlug, occasion, style, intent, currentNodes, projectId, history } =
      parsed.data;

    const { material, knowledge, user, dbAvailable } = await loadMaterialContext(materialSlug);
    if (!material) {
      return NextResponse.json({ error: "Material not found" }, { status: 404 });
    }

    const rate = checkRateLimit(`modify:${user?.id ?? getClientIp(req)}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded for AI modifications. Please wait a moment." },
        { status: 429 }
      );
    }

    const result = await generateCraftModification({
      instruction,
      material,
      knowledge,
      currentNodes: currentNodes as SceneNode[],
      factors: { material: materialSlug, occasion, style, intent },
      history,
    });

    if (dbAvailable && user) {
      await HistoryEntryModel.create({
        userId: user.id,
        projectId: toValidObjectId(projectId),
        action: "ai_modification",
        summary: `AI modification (${materialSlug}): "${instruction.slice(0, 60)}"`,
        details: { source: result.source },
      }).catch(() => {});
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/ai/modify error:", err);
    return NextResponse.json({ error: "AI modification failed" }, { status: 500 });
  }
}
