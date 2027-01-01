import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/mongodb";

export async function GET() {
  try {
    await ensureSeeded();
    const user = await getSessionUser();
    return NextResponse.json({ user });
  } catch (err) {
    console.error("Session error:", err);
    return NextResponse.json({ user: null });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
