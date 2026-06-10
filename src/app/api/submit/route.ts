import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { runJudge } from "@/lib/judge";
import type { JudgeResult, JudgeType, SubmitResponse } from "@/lib/types";
import { jsonError, readJsonBody, validateRunRequest } from "../_lib/helpers";

const MAX_STORED_ERROR_LENGTH = 2000;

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
        testCases: { orderBy: { orderIndex: "asc" } },
      },
    });
    if (!problem) return jsonError("Problem not found", 404);

    let result: JudgeResult;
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

    const user = await getSessionUser();
    // One truncated value for both the row and the response, so the error a
    // user sees right after submitting matches what reloads from history.
    const storedError = result.error
      ? result.error.slice(0, MAX_STORED_ERROR_LENGTH)
      : null;
    const submission = await prisma.submission.create({
      data: {
        userId: user?.id ?? null,
        problemId: problem.id,
        language,
        code,
        verdict: result.verdict,
        passedCount: result.passedCount,
        totalCount: result.totalCount,
        runtimeMs: Math.round(result.runtimeMs),
        error: storedError,
      },
    });

    // Submissions are judged against ALL test cases, but echoing every
    // hidden input/expected output would let users hard-code answers. Like
    // LeetCode, reveal sample cases plus the first failing case (needed to
    // debug a rejection) and redact the rest.
    const firstFailingIndex = result.results.findIndex(
      (testResult) => !testResult.passed,
    );
    const safeResults = result.results.map((testResult, i) =>
      problem.testCases[i]?.isSample || i === firstFailingIndex
        ? testResult
        : {
            ...testResult,
            input: "",
            expected: "",
            actual: null,
            stdout: "",
          },
    );

    const response: SubmitResponse = {
      ...result,
      results: safeResults,
      error: storedError,
      submissionId: submission.id,
    };
    return NextResponse.json(response);
  } catch {
    return jsonError("Internal server error", 500);
  }
}
