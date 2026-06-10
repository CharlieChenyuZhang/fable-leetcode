import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runJudge } from "@/lib/judge";
import type { JudgeType, RunResponse } from "@/lib/types";
import { jsonError, readJsonBody, validateRunRequest } from "../_lib/helpers";

export async function POST(request: Request) {
  const parsed = await readJsonBody(request);
  if (!parsed.ok) return jsonError("Invalid JSON in request body", 400);

  const validation = validateRunRequest(parsed.body);
  if (!validation.ok) return jsonError(validation.error, validation.status);
  const { slug, language, code } = validation.value;

  try {
    const problem = await prisma.problem.findUnique({
      where: { slug },
      include: {
        testCases: {
          where: { isSample: true },
          orderBy: { orderIndex: "asc" },
        },
      },
    });
    if (!problem) return jsonError("Problem not found", 404);

    let result: RunResponse;
    try {
      result = await runJudge({
        language,
        code,
        functionName: problem.functionName,
        judgeType: problem.judgeType as JudgeType,
        testCases: problem.testCases.map((testCase) => ({
          input: testCase.input,
          expected: testCase.expected,
        })),
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? `Judge failed: ${err.message}`
          : "Judge failed";
      return jsonError(message, 500);
    }

    return NextResponse.json(result);
  } catch {
    return jsonError("Internal server error", 500);
  }
}
