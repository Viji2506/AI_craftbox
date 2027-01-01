import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/mongodb";
import { serializeKnowledge, serializeMaterial } from "@/lib/serializers";
import { SEED_KNOWLEDGE_BASE, SEED_MATERIALS } from "@/lib/seed-data";
import { KnowledgeEntryModel, MaterialModel } from "@/models";
import type {
  KnowledgeEntryDTO,
  MaterialDTO,
  MaterialSlug,
  UserDTO,
} from "@/types/craft";

/**
 * Parses and validates a JSON request body against a Zod schema,
 * returning clean 400 responses for malformed JSON or validation errors.
 */
export async function parseJsonBody<TSchema extends z.ZodTypeAny>(
  req: NextRequest,
  schema: TSchema,
  fallbackMessage = "Invalid request payload"
): Promise<
  | { data: z.infer<TSchema>; errorResponse?: never }
  | { data?: never; errorResponse: NextResponse }
> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return {
      errorResponse: NextResponse.json({ error: "Malformed JSON request body" }, { status: 400 }),
    };
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      errorResponse: NextResponse.json(
        { error: parsed.error.issues[0]?.message || fallbackMessage },
        { status: 400 }
      ),
    };
  }

  return { data: parsed.data };
}

/**
 * Ensures the database is seeded and returns the authenticated user or a 401 response.
 */
export async function requireAuthUser(
  unauthorizedMessage = "Unauthorized"
): Promise<{ user: UserDTO; errorResponse?: never } | { user?: never; errorResponse: NextResponse }> {
  await ensureSeeded();
  const user = await getSessionUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json({ error: unauthorizedMessage }, { status: 401 }),
    };
  }
  return { user };
}

/**
 * Returns the id if it is a valid MongoDB ObjectId string, otherwise null.
 */
export function toValidObjectId(id?: string | null): string | null {
  if (!id || !mongoose.isValidObjectId(id)) return null;
  return id;
}

export function getClientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for") || "local";
}

/**
 * Loads material metadata, knowledge rules, and optional session user from MongoDB,
 * gracefully falling back to built-in seed data if MongoDB is temporarily unreachable.
 */
export async function loadMaterialContext(materialSlug: MaterialSlug): Promise<{
  material: MaterialDTO | null;
  knowledge: KnowledgeEntryDTO[];
  user: UserDTO | null;
  dbAvailable: boolean;
}> {
  try {
    await ensureSeeded();
    const [user, materialDoc, kbDocs] = await Promise.all([
      getSessionUser().catch(() => null),
      MaterialModel.findOne({ slug: materialSlug }).lean(),
      KnowledgeEntryModel.find({
        $or: [{ materialSlug }, { materialSlug: "mixed-media" }],
      })
        .limit(6)
        .lean(),
    ]);

    return {
      material: materialDoc ? serializeMaterial(materialDoc) : null,
      knowledge: kbDocs.map(serializeKnowledge),
      user,
      dbAvailable: true,
    };
  } catch (err) {
    console.warn(
      "[loadMaterialContext] Using built-in material fallback:",
      err instanceof Error ? err.message : err
    );
    const seedMat = SEED_MATERIALS.find((m) => m.slug === materialSlug);
    const seedKb = SEED_KNOWLEDGE_BASE.filter(
      (k) => k.materialSlug === materialSlug || k.materialSlug === "mixed-media"
    ).slice(0, 6);

    return {
      material: seedMat ? { ...seedMat, id: `seed-${seedMat.slug}` } : null,
      knowledge: seedKb.map((k, idx) => ({ ...k, id: `seed-kb-${idx}` })),
      user: null,
      dbAvailable: false,
    };
  }
}
