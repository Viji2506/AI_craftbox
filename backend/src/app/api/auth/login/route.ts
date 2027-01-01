import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureSeeded } from "@/lib/mongodb";
import { createAuthenticatedResponse, hashPassword, verifyPassword } from "@/lib/auth";
import { parseJsonBody } from "@/lib/api-helpers";
import { UserModel } from "@/models";

const LoginSchema = z.union([
  z.object({
    guest: z.literal(true),
  }),
  z.object({
    guest: z.literal(false).optional(),
    email: z.string().email(),
    password: z.string().min(1),
  }),
]);

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const parsed = await parseJsonBody(req, LoginSchema, "Invalid login credentials");
    if (parsed.errorResponse) return parsed.errorResponse;

    const userAgent = (req.headers.get("user-agent") || "").slice(0, 160);

    if ("guest" in parsed.data && parsed.data.guest === true) {
      const guestEmail = "guest@craftbox.ai";
      let user = await UserModel.findOneAndUpdate(
        { email: guestEmail },
        { $inc: { loginCount: 1 }, $set: { lastLoginAt: new Date() } },
        { new: true }
      );

      if (!user) {
        const passwordHash = await hashPassword("craftbox-demo-2026");
        user = await UserModel.create({
          email: guestEmail,
          name: "Studio Crafter (Demo)",
          passwordHash,
          isGuest: true,
          loginCount: 1,
          lastLoginAt: new Date(),
        });
      }

      return createAuthenticatedResponse(user, { method: "guest", userAgent });
    }

    const email = (parsed.data as { email: string; password: string }).email.trim().toLowerCase();
    const password = (parsed.data as { email: string; password: string }).password;

    const found = await UserModel.findOne({ email });
    if (!found || !(await verifyPassword(password, found.passwordHash))) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    found.loginCount += 1;
    found.lastLoginAt = new Date();
    await found.save();

    return createAuthenticatedResponse(found, { method: "password", userAgent });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Failed to authenticate" }, { status: 500 });
  }
}
