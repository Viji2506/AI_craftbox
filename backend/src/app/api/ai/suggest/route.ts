import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getClientIp,
  loadMaterialContext,
  parseJsonBody,
  toValidObjectId,
} from "@/lib/api-helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { generateCraftSuggestions } from "@/lib/ai-engine";
import { HistoryEntryModel } from "@/models";

const SuggestRequestSchema = z.object({
  prompt: z.string().min(2, "Please describe what you want to craft").max(800),
  materialSlug: z.enum(["paper", "clay", "terracotta", "fabric", "mixed-media"]),
  occasion: z.string().max(120).optional().default(""),
  style: z.string().max(120).optional().default(""),
  intent: z.string().max(200).optional().default(""),
  variationSeed: z.number().int().min(0).max(100).optional().default(0),
  stream: z.boolean().optional().default(false),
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
    const parsed = await parseJsonBody(req, SuggestRequestSchema, "Invalid AI suggestion request");
    if (parsed.errorResponse) return parsed.errorResponse;

    const {
      prompt,
      materialSlug,
      occasion,
      style,
      intent,
      variationSeed,
      stream,
      currentNodes,
      projectId,
      history,
    } = parsed.data;

    const { material, knowledge, user, dbAvailable } = await loadMaterialContext(materialSlug);
    if (!material) {
      return NextResponse.json({ error: "Selected material not found" }, { status: 404 });
    }

    const rate = checkRateLimit(`suggest:${user?.id ?? getClientIp(req)}`, 25, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded for AI suggestions. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetInMs / 1000)) } }
      );
    }

    const result = await generateCraftSuggestions({
      prompt,
      material,
      knowledge,
      factors: { material: materialSlug, occasion, style, intent },
      currentNodes,
      variationSeed,
      history,
    });

    if (dbAvailable && user) {
      await HistoryEntryModel.create({
        userId: user.id,
        projectId: toValidObjectId(projectId),
        action: "ai_suggestion",
        summary: `AI generated ${result.suggestions.length} ${material.slug} concepts for "${prompt.slice(0, 60)}"`,
        details: {
          source: result.source,
          materialSlug,
          occasion,
          style,
          intent,
        },
      }).catch(() => {});
    }

    if (stream) {
      const encoder = new TextEncoder();
      const words = result.replyText.split(" ");
      const readable = new ReadableStream({
        async start(controller) {
          for (let i = 0; i < words.length; i++) {
            const chunk = (i === 0 ? "" : " ") + words[i];
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "token", token: chunk })}\n\n`));
            await new Promise((r) => setTimeout(r, 18));
          }
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "result",
                replyText: result.replyText,
                suggestions: result.suggestions,
                source: result.source,
              })}\n\n`
            )
          );
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        },
      });
      return new NextResponse(readable, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/ai/suggest error:", err);
    return NextResponse.json({ error: "AI suggestion engine failed" }, { status: 500 });
  }
}
