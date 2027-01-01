import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/mongodb";
import { serializeKnowledge, serializeMaterial } from "@/lib/serializers";
import { KnowledgeEntryModel, MaterialModel } from "@/models";

export async function GET() {
  try {
    await ensureSeeded();
    const [materials, knowledge] = await Promise.all([
      MaterialModel.find().sort({ createdAt: 1 }).lean(),
      KnowledgeEntryModel.find().sort({ createdAt: 1 }).lean(),
    ]);

    return NextResponse.json({
      materials: materials.map(serializeMaterial),
      knowledgeCount: knowledge.length,
      knowledge: knowledge.map(serializeKnowledge),
    });
  } catch (err) {
    console.error("GET /api/materials error:", err);
    return NextResponse.json({ error: "Failed to fetch materials" }, { status: 500 });
  }
}
