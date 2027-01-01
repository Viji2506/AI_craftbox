import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { normalizePreferences } from "@/lib/auth";
import { parseJsonBody, requireAuthUser } from "@/lib/api-helpers";
import { UserModel } from "@/models";

const PrefSchema = z.object({
  defaultMaterial: z.enum(["paper", "clay", "terracotta", "fabric", "mixed-media"]).optional(),
  units: z.enum(["cm", "mm", "in"]).optional(),
  previewQuality: z.enum(["standard", "high"]).optional(),
  tourCompleted: z.boolean().optional(),
  theme: z.enum(["dark", "light"]).optional(),
});

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (auth.errorResponse) return auth.errorResponse;

    const parsed = await parseJsonBody(req, PrefSchema, "Invalid preferences payload");
    if (parsed.errorResponse) return parsed.errorResponse;

    const merged = { ...auth.user.preferences, ...parsed.data };
    const updated = await UserModel.findByIdAndUpdate(
      auth.user.id,
      { $set: { preferences: merged } },
      { new: true }
    ).lean();

    return NextResponse.json({
      preferences: normalizePreferences(updated?.preferences ?? merged),
    });
  } catch (err) {
    console.error("Preferences error:", err);
    return NextResponse.json({ error: "Failed to save preferences" }, { status: 500 });
  }
}
