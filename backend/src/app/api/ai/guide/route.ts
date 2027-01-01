import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getClientIp,
  loadMaterialContext,
  parseJsonBody,
  toValidObjectId,
} from "@/lib/api-helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { coachCurrentModel, generateGuidedBuildPlan } from "@/lib/ai-engine";
import { HistoryEntryModel } from "@/models";
import type { SceneNode } from "@/types/craft";

const GuideRequestSchema = z
  .object({
    mode: z.enum(["plan", "coach"]).optional().default("plan"),
    prompt: z.string().max(800).optional().default(""),
    imageDataUrl: z.string().max(1_800_000).optional(),
    materialSlug: z.enum(["paper", "clay", "terracotta", "fabric", "mixed-media"]),
    occasion: z.string().max(120).optional().default(""),
    style: z.string().max(120).optional().default(""),
    intent: z.string().max(200).optional().default(""),
    currentNodes: z.array(z.any()).max(40).optional().default([]),
    currentStepNumber: z.number().int().min(1).max(20).optional(),
    projectId: z.string().optional(),
  })
  .refine(
    (d) =>
      d.mode === "coach" ||
      d.prompt.trim().length >= 2 ||
      Boolean(d.imageDataUrl && d.imageDataUrl.startsWith("data:image/")),
    {
      message: "Enter what you want to craft or upload a reference image",
    }
  );

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseJsonBody(req, GuideRequestSchema, "Invalid guided build request");
    if (parsed.errorResponse) return parsed.errorResponse;

    const d = parsed.data;
    const { material, knowledge, user, dbAvailable } = await loadMaterialContext(d.materialSlug);
    if (!material) {
      return NextResponse.json({ error: "Selected material not found" }, { status: 404 });
    }

    const rate = checkRateLimit(`guide:${user?.id ?? getClientIp(req)}`, 25, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded for AI step guide. Please wait a moment." },
        { status: 429 }
      );
    }

    if (d.mode === "coach") {
      const coaching = await coachCurrentModel({
        prompt: d.prompt,
        imageDataUrl: d.imageDataUrl,
        material,
        knowledge,
        currentNodes: d.currentNodes as SceneNode[],
        currentStepNumber: d.currentStepNumber,
      });

      return NextResponse.json({ mode: "coach", ...coaching });
    }

    const plan = await generateGuidedBuildPlan({
      prompt: d.prompt,
      imageDataUrl: d.imageDataUrl,
      material,
      knowledge,
      currentNodes: d.currentNodes as SceneNode[],
      factors: {
        material: d.materialSlug,
        occasion: d.occasion,
        style: d.style,
        intent: d.intent,
      },
    });

    if (dbAvailable && user) {
      await HistoryEntryModel.create({
        userId: user.id,
        projectId: toValidObjectId(d.projectId),
        action: "ai_suggestion",
        summary: `AI Step Guide (${d.materialSlug}): "${plan.projectTitle.slice(0, 60)}" (${plan.steps.length} steps)`,
        details: {
          source: plan.source,
          hasImage: Boolean(d.imageDataUrl),
          stepsCount: plan.steps.length,
        },
      }).catch(() => {});
    }

    return NextResponse.json({ mode: "plan", plan });
  } catch (err) {
    console.error("POST /api/ai/guide error:", err);
    return NextResponse.json({ error: "AI step guide failed" }, { status: 500 });
  }
}
