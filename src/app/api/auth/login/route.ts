import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import type { MeResponse } from "@/lib/types";
import { jsonError, readJsonBody } from "../../_lib/helpers";

// Valid cost-10 hash (of an unguessable throwaway string) compared against
// when the username doesn't exist, equalizing login timing.
const DUMMY_HASH = "$2a$10$UVAk9Jt8h1U6PkCNHtfwyeaQ6lphYEYnuVEb7QJHcuJwFl2oZQUTa";

export async function POST(request: Request) {
  const parsed = await readJsonBody(request);
  if (!parsed.ok) return jsonError("Invalid JSON in request body", 400);

  const body = parsed.body;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonError("Request body must be a JSON object", 400);
  }
  const { username, password } = body as Record<string, unknown>;

  if (typeof username !== "string" || typeof password !== "string") {
    return jsonError("Username and password are required", 400);
  }

  try {
    const user = await prisma.user.findUnique({ where: { username } });
    // Same message whether the username exists or the password is wrong,
    // and bcrypt always runs (against a dummy hash when the user is absent)
    // so response timing doesn't reveal which usernames are registered.
    const passwordOk = await bcrypt.compare(
      password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    if (!user || !passwordOk) {
      return jsonError("Invalid username or password", 401);
    }

    await createSession(user.id);
    const response: MeResponse = {
      user: { id: user.id, username: user.username },
    };
    return NextResponse.json(response);
  } catch {
    return jsonError("Internal server error", 500);
  }
}
