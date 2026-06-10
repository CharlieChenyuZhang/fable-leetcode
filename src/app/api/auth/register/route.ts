import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import type { MeResponse } from "@/lib/types";
import { jsonError, readJsonBody } from "../../_lib/helpers";

const USERNAME_PATTERN = /^[a-zA-Z0-9_-]+$/;

export async function POST(request: Request) {
  const parsed = await readJsonBody(request);
  if (!parsed.ok) return jsonError("Invalid JSON in request body", 400);

  const body = parsed.body;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonError("Request body must be a JSON object", 400);
  }
  const { username, password } = body as Record<string, unknown>;

  if (typeof username !== "string" || username.length < 3 || username.length > 32) {
    return jsonError("Username must be between 3 and 32 characters long", 400);
  }
  if (!USERNAME_PATTERN.test(username)) {
    return jsonError(
      "Username may only contain letters, numbers, underscores, and hyphens",
      400,
    );
  }
  if (typeof password !== "string" || password.length < 6) {
    return jsonError("Password must be at least 6 characters long", 400);
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });
    if (existing) return jsonError("Username is already taken", 409);

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { username, passwordHash },
      select: { id: true, username: true },
    });
    await createSession(user.id);

    const response: MeResponse = { user };
    return NextResponse.json(response, { status: 201 });
  } catch (err) {
    // Unique-constraint race between the existence check and the create.
    if (
      typeof err === "object" &&
      err !== null &&
      (err as { code?: unknown }).code === "P2002"
    ) {
      return jsonError("Username is already taken", 409);
    }
    return jsonError("Internal server error", 500);
  }
}
