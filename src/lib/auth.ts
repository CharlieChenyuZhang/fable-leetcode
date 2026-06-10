import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "./db";
import type { UserInfo } from "./types";

const secret = new TextEncoder().encode(
  process.env.AUTH_SECRET ?? "fable-leetcode-local-dev-secret-change-me",
);

const COOKIE_NAME = "fable_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

/** Set the session cookie. Call from a route handler only. */
export async function createSession(userId: number): Promise<void> {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret);
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

/** Clear the session cookie. Call from a route handler only. */
export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

/** Current user from the session cookie, or null. Safe anywhere server-side. */
export async function getSessionUser(): Promise<UserInfo | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    const uid = typeof payload.uid === "number" ? payload.uid : null;
    if (uid === null) return null;
    const user = await prisma.user.findUnique({
      where: { id: uid },
      select: { id: true, username: true },
    });
    return user ?? null;
  } catch {
    return null;
  }
}
