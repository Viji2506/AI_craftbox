import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectMongo } from "@/lib/mongodb";
import { IUser, LoginLogModel, UserModel } from "@/models";
import type { UserDTO, UserPreferences } from "@/types/craft";

export const AUTH_COOKIE_NAME = "craftbox_session";

export const DEFAULT_PREFS: UserPreferences = {
  defaultMaterial: "paper",
  units: "cm",
  previewQuality: "high",
  tourCompleted: false,
  theme: "dark",
};

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "craftbox-ai-fallback-dev-secret-2026";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(payload: {
  userId: string;
  email: string;
  isGuest: boolean;
}): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (typeof payload.userId !== "string") return null;
    return {
      userId: payload.userId,
      email: String(payload.email || ""),
      isGuest: Boolean(payload.isGuest),
    };
  } catch {
    return null;
  }
}

export function attachSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function normalizePreferences(raw?: Partial<UserPreferences> | null): UserPreferences {
  return {
    defaultMaterial: raw?.defaultMaterial ?? DEFAULT_PREFS.defaultMaterial,
    units: raw?.units ?? DEFAULT_PREFS.units,
    previewQuality: raw?.previewQuality ?? DEFAULT_PREFS.previewQuality,
    tourCompleted: Boolean(raw?.tourCompleted),
    theme: raw?.theme === "light" ? "light" : "dark",
  };
}

export function serializeUser(user: IUser): UserDTO {
  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    isGuest: user.isGuest,
    loginCount: user.loginCount,
    lastLoginAt: new Date(user.lastLoginAt).toISOString(),
    preferences: normalizePreferences(user.preferences),
  };
}

/**
 * Records a login/register event, signs a session JWT, and attaches the httpOnly cookie.
 */
export async function createAuthenticatedResponse(
  user: IUser,
  options: { method: "guest" | "password" | "register"; userAgent: string; status?: number }
): Promise<NextResponse> {
  await LoginLogModel.create({
    userId: user._id,
    email: user.email,
    name: user.name,
    method: options.method,
    isGuest: user.isGuest,
    userAgent: options.userAgent,
  });

  const userDto = serializeUser(user);
  const token = await signSessionToken({
    userId: userDto.id,
    email: userDto.email,
    isGuest: userDto.isGuest,
  });

  const res = NextResponse.json({ user: userDto }, { status: options.status ?? 200 });
  attachSessionCookie(res, token);
  return res;
}

export async function getSessionUser(): Promise<UserDTO | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;

  const claims = await verifySessionToken(token);
  if (!claims || !mongoose.isValidObjectId(claims.userId)) return null;

  await connectMongo();
  const user = await UserModel.findById(claims.userId).lean();
  if (!user) return null;

  return serializeUser(user);
}
