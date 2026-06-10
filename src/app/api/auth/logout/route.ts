import { NextResponse } from "next/server";
import { clearSession } from "@/lib/auth";
import type { MeResponse } from "@/lib/types";
import { jsonError } from "../../_lib/helpers";

export async function POST() {
  try {
    await clearSession();
    const response: MeResponse = { user: null };
    return NextResponse.json(response);
  } catch {
    return jsonError("Internal server error", 500);
  }
}
