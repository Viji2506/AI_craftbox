import { NextRequest, NextResponse } from "next/server";
import { toValidObjectId } from "@/lib/api-helpers";
import { ensureSeeded } from "@/lib/mongodb";
import { serializeKnowledge, serializeMaterial } from "@/lib/serializers";
import { KnowledgeEntryModel, MaterialModel } from "@/models";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const validId = toValidObjectId(id);
    const query = validId ? { $or: [{ _id: validId }, { slug: id }] } : { slug: id };

    const material = await MaterialModel.findOne(query).lean();
    if (!material) {
      return NextResponse.json({ error: "Material not found" }, { status: 404 });
    }

    const knowledge = await KnowledgeEntryModel.find({
      materialSlug: material.slug,
    }).lean();

    return NextResponse.json({
      material: serializeMaterial(material),
      knowledge: knowledge.map(serializeKnowledge),
    });
  } catch (err) {
    console.error("GET /api/materials/[id] error:", err);
    return NextResponse.json({ error: "Failed to fetch material details" }, { status: 500 });
  }
}
