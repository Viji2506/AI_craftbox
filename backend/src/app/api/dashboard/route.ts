import { NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/api-helpers";
import {
  serializeGeneratedImage,
  serializeKnowledge,
  serializeMaterial,
  serializeProject,
} from "@/lib/serializers";
import {
  GeneratedImageModel,
  HistoryEntryModel,
  KnowledgeEntryModel,
  LoginLogModel,
  MaterialModel,
  ProjectModel,
  UserModel,
} from "@/models";

export async function GET() {
  try {
    const auth = await requireAuthUser("Sign in required to access dashboard");
    if (auth.errorResponse) return auth.errorResponse;

    const userId = auth.user.id;

    const [
      projects,
      generatedImages,
      history,
      materials,
      knowledge,
      users,
      projectCounts,
      loginLogs,
      aiSuggestionsCount,
      aiModificationsCount,
      exportsCount,
    ] = await Promise.all([
      ProjectModel.find({ userId }).sort({ updatedAt: -1 }).lean(),
      GeneratedImageModel.find({ userId }).sort({ createdAt: -1 }).limit(36).lean(),
      HistoryEntryModel.find({ userId }).sort({ createdAt: -1 }).limit(60).lean(),
      MaterialModel.find().sort({ createdAt: 1 }).lean(),
      KnowledgeEntryModel.find().sort({ createdAt: 1 }).lean(),
      UserModel.find()
        .sort({ lastLoginAt: -1 })
        .select("email name isGuest loginCount lastLoginAt createdAt")
        .lean(),
      ProjectModel.aggregate<{ _id: unknown; count: number }>([
        { $group: { _id: "$userId", count: { $sum: 1 } } },
      ]),
      LoginLogModel.find().sort({ createdAt: -1 }).limit(40).lean(),
      HistoryEntryModel.countDocuments({ userId, action: "ai_suggestion" }),
      HistoryEntryModel.countDocuments({ userId, action: "ai_modification" }),
      HistoryEntryModel.countDocuments({ userId, action: { $regex: /^export_/ } }),
    ]);

    const countMap = new Map<string, number>(
      projectCounts.map((row) => [String(row._id), row.count])
    );

    const serializedProjects = projects.map(serializeProject);
    const serializedImages = generatedImages.map(serializeGeneratedImage);
    const totalParts = serializedProjects.reduce(
      (sum, p) => sum + (Array.isArray(p.scene?.nodes) ? p.scene.nodes.length : 0),
      0
    );
    const totalVersions = serializedProjects.reduce(
      (sum, p) => sum + (Array.isArray(p.versions) ? p.versions.length : 0),
      0
    );

    return NextResponse.json({
      user: auth.user,
      projects: serializedProjects,
      generatedImages: serializedImages,
      usage: {
        totalProjects: serializedProjects.length,
        totalParts,
        totalVersions,
        aiSuggestionsCount,
        aiModificationsCount,
        exportsCount,
        generatedImagesCount: serializedImages.length,
      },
      history: history.map((e) => ({
        id: String(e._id),
        projectId: e.projectId ? String(e.projectId) : null,
        action: e.action,
        summary: e.summary,
        details: e.details ?? {},
        createdAt: new Date(e.createdAt).toISOString(),
      })),
      materials: materials.map(serializeMaterial),
      knowledge: knowledge.map(serializeKnowledge),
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
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json({ error: "Failed to load dashboard data" }, { status: 500 });
  }
}
