import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import type { MeResponse } from "@/lib/types";
import { jsonError } from "../../_lib/helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    const response: MeResponse = { user };
    return NextResponse.json(response);
  } catch {
    return jsonError("Internal server error", 500);
  }
}
