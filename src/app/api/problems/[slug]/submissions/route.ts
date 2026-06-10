import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import type {
  Language,
  SubmissionsResponse,
  SubmissionSummary,
  Verdict,
} from "@/lib/types";
import { jsonError } from "../../../_lib/helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;

    const problem = await prisma.problem.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!problem) return jsonError("Problem not found", 404);

    const user = await getSessionUser();
    const submissions = await prisma.submission.findMany({
      where: {
        problemId: problem.id,
        // Logged-out visitors see anonymous (userId = null) submissions.
        userId: user?.id ?? null,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 50,
    });

    const summaries: SubmissionSummary[] = submissions.map((submission) => ({
      id: submission.id,
      verdict: submission.verdict as Verdict,
      language: submission.language as Language,
      passedCount: submission.passedCount,
      totalCount: submission.totalCount,
      runtimeMs: submission.runtimeMs,
      createdAt: submission.createdAt.toISOString(),
      code: submission.code,
      error: submission.error,
    }));

    const response: SubmissionsResponse = { submissions: summaries };
    return NextResponse.json(response);
  } catch {
    return jsonError("Internal server error", 500);
  }
}
