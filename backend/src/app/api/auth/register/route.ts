import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureSeeded } from "@/lib/mongodb";
import { createAuthenticatedResponse, hashPassword } from "@/lib/auth";
import { parseJsonBody } from "@/lib/api-helpers";
import { HistoryEntryModel, UserModel } from "@/models";

const RegisterSchema = z.object({
  email: z.string().email("Please provide a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  name: z.string().min(1).max(60).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const parsed = await parseJsonBody(req, RegisterSchema, "Invalid registration data");
    if (parsed.errorResponse) return parsed.errorResponse;

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await UserModel.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await UserModel.create({
      email,
      name: parsed.data.name?.trim() || email.split("@")[0],
      passwordHash,
      isGuest: false,
      loginCount: 1,
      lastLoginAt: new Date(),
    });

    await HistoryEntryModel.create({
      userId: user._id,
      action: "user_registered",
      summary: `Created CraftBox-AI studio account (${email})`,
    });

    const userAgent = (req.headers.get("user-agent") || "").slice(0, 160);
    return createAuthenticatedResponse(user, { method: "register", userAgent, status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Failed to register user" }, { status: 500 });
  }
}
