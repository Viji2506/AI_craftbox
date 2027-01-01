import { NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/api-helpers";
import { LoginLogModel, ProjectModel, UserModel } from "@/models";

export async function GET() {
  try {
    const auth = await requireAuthUser();
    if (auth.errorResponse) return auth.errorResponse;

    const [users, projectCounts, loginLogs] = await Promise.all([
      UserModel.find()
        .sort({ lastLoginAt: -1 })
        .select("email name isGuest loginCount lastLoginAt createdAt")
        .lean(),
      ProjectModel.aggregate<{ _id: unknown; count: number }>([
        { $group: { _id: "$userId", count: { $sum: 1 } } },
      ]),
      LoginLogModel.find().sort({ createdAt: -1 }).limit(40).lean(),
    ]);

    const countMap = new Map<string, number>(
      projectCounts.map((row) => [String(row._id), row.count])
    );

    return NextResponse.json({
      users: users.map((u) => {
        const id = String(u._id);
        return {
          id,
          email: u.email,
          name: u.name,
          isGuest: u.isGuest,
          loginCount: u.loginCount,
          lastLoginAt: new Date(u.lastLoginAt).toISOString(),
          createdAt: new Date(u.createdAt).toISOString(),
          projectsCount: countMap.get(id) ?? 0,
        };
      }),
      loginLogs: loginLogs.map((l) => ({
        id: String(l._id),
        userId: String(l.userId),
        email: l.email,
        name: l.name,
        method: l.method,
        isGuest: l.isGuest,
        userAgent: l.userAgent,
        createdAt: new Date(l.createdAt).toISOString(),
      })),
    });
  } catch (err) {
    console.error("GET /api/auth/users error:", err);
    return NextResponse.json({ error: "Failed to fetch user database records" }, { status: 500 });
  }
}
