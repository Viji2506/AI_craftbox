import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/mongodb";
import { MaterialModel, ProjectModel, UserModel } from "@/models";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get("ping") === "1") {
    return NextResponse.json(
      {
        ok: true,
        status: "awake",
        service: "craftbox-ai-backend",
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  try {
    await ensureSeeded();
    const [materialsCount, usersCount, projectsCount] = await Promise.all([
      MaterialModel.countDocuments(),
      UserModel.countDocuments(),
      ProjectModel.countDocuments(),
    ]);
    return NextResponse.json(
      {
        ok: true,
        service: "craftbox-ai-backend",
        database: "mongodb-connected",
        message: "MongoDB is connected and working",
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
        counts: {
          materials: materialsCount,
          users: usersCount,
          projects: projectsCount,
        },
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("GET /api/health error:", err);
    return NextResponse.json(
      {
        ok: false,
        service: "craftbox-ai-backend",
        database: "disconnected",
        timestamp: new Date().toISOString(),
      },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}

export async function HEAD() {
  return new NextResponse(null, {
    status: 200,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
