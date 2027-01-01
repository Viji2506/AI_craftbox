import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { requireAuthUser } from "@/lib/api-helpers";
import {
  GeneratedImageModel,
  HistoryEntryModel,
  LoginLogModel,
  ProjectModel,
  UserModel,
} from "@/models";

export async function DELETE() {
  try {
    const auth = await requireAuthUser();
    if (auth.errorResponse) return auth.errorResponse;

    const userId = auth.user.id;

    await Promise.all([
      ProjectModel.deleteMany({ userId }),
      GeneratedImageModel.deleteMany({ userId }),
      HistoryEntryModel.deleteMany({ userId }),
      LoginLogModel.deleteMany({ userId }),
      UserModel.deleteOne({ _id: userId }),
    ]);

    const res = NextResponse.json({
      ok: true,
      deletedUserId: userId,
      message: "Account and all associated records deleted permanently.",
    });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    console.error("DELETE /api/auth/profile error:", err);
    return NextResponse.json({ error: "Failed to delete profile" }, { status: 500 });
  }
}
