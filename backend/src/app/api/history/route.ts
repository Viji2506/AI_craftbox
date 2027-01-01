import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser, toValidObjectId } from "@/lib/api-helpers";
import { HistoryEntryModel } from "@/models";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (auth.errorResponse) return auth.errorResponse;

    const projectId = req.nextUrl.searchParams.get("projectId");
    const filter: Record<string, unknown> = { userId: auth.user.id };
    if (projectId) {
      const validId = toValidObjectId(projectId);
      if (!validId) return NextResponse.json({ history: [] });
      filter.projectId = validId;
    }

    const entries = await HistoryEntryModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();

    return NextResponse.json({
      history: entries.map((e) => ({
        id: String(e._id),
        projectId: e.projectId ? String(e.projectId) : null,
        action: e.action,
        summary: e.summary,
        details: e.details ?? {},
        createdAt: new Date(e.createdAt).toISOString(),
      })),
    });
  } catch (err) {
    console.error("GET /api/history error:", err);
    return NextResponse.json({ error: "Failed to fetch history" }, { status: 500 });
  }
}
