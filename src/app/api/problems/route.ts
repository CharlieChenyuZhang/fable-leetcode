import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { runJudge } from "@/lib/judge";
import type {
  CreateProblemRejection,
  CreateProblemResponse,
  Difficulty,
  JudgeResult,
  ProblemListItem,
  ProblemsListResponse,
  Verdict,
} from "@/lib/types";
import {
  jsonError,
  parseTags,
  readJsonBody,
  RESERVED_SLUGS,
  slugifyTitle,
  validateCreateProblemRequest,
} from "../_lib/helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    // Logged-out visitors see the status of anonymous (userId = null) submissions.
    const userId = user?.id ?? null;

    const [problems, submissions] = await Promise.all([
      prisma.problem.findMany({
        orderBy: { order: "asc" },
        include: { author: { select: { username: true } } },
      }),
      prisma.submission.findMany({
        where: { userId },
        select: { problemId: true, verdict: true },
      }),
    ]);

    const solved = new Set<number>();
    const attempted = new Set<number>();
    for (const submission of submissions) {
      attempted.add(submission.problemId);
      if (submission.verdict === "ACCEPTED") solved.add(submission.problemId);
    }

    const items: ProblemListItem[] = problems.map((problem) => ({
      slug: problem.slug,
      title: problem.title,
      difficulty: problem.difficulty as Difficulty,
      tags: parseTags(problem.tags),
      order: problem.order,
      status: solved.has(problem.id)
        ? "solved"
        : attempted.has(problem.id)
          ? "attempted"
          : null,
      author: problem.author?.username ?? null,
    }));

    const response: ProblemsListResponse = { problems: items };
    return NextResponse.json(response);
  } catch {
    return jsonError("Internal server error", 500);
  }
}

const VERDICT_LABELS: Record<Verdict, string> = {
  ACCEPTED: "Accepted",
  WRONG_ANSWER: "Wrong Answer",
  TIME_LIMIT_EXCEEDED: "Time Limit Exceeded",
  RUNTIME_ERROR: "Runtime Error",
  COMPILE_ERROR: "Compile Error",
};

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return jsonError("Sign in to create a problem", 401);

    const parsed = await readJsonBody(request);
    if (!parsed.ok) return jsonError("Invalid JSON in request body", 400);

    const validation = validateCreateProblemRequest(parsed.body);
    if (!validation.ok) return jsonError(validation.error, 400);
    const data = validation.value;

    // Derive the slug up front so a hopeless title fails before the (much
    // more expensive) judge run.
    const baseSlug = slugifyTitle(data.title);
    if (baseSlug.length === 0) {
      return jsonError("Title must contain letters or numbers", 400);
    }

    // Judge gate: the author's reference solution must pass every test case.
    let judgeResult: JudgeResult;
    try {
      judgeResult = await runJudge({
        language: data.referenceSolution.language,
        code: data.referenceSolution.code,
        functionName: data.functionName,
        judgeType: data.judgeType,
        testCases: data.testCases.map(({ input, expected }) => ({
          input,
          expected,
        })),
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? `Judge failed: ${err.message}`
          : "Judge failed";
      return jsonError(message, 500);
    }

    if (judgeResult.verdict !== "ACCEPTED") {
      // No redaction: every test case here belongs to the author.
      const rejection: CreateProblemRejection = {
        error: `Reference solution failed: ${VERDICT_LABELS[judgeResult.verdict]} on the test cases — fix the solution or the expected outputs.`,
        judge: judgeResult,
      };
      return NextResponse.json(rejection, { status: 422 });
    }

    const slug = await prisma.$transaction(async (tx) => {
      // Uniqueness against existing slugs AND the reserved list ("new" is the
      // create-problem form's route): suffix -2, -3, … until free.
      const existing = await tx.problem.findMany({ select: { slug: true } });
      const taken = new Set<string>(RESERVED_SLUGS);
      for (const problem of existing) taken.add(problem.slug);
      let candidate = baseSlug;
      for (let suffix = 2; taken.has(candidate); suffix++) {
        candidate = `${baseSlug}-${suffix}`;
      }

      const aggregate = await tx.problem.aggregate({ _max: { order: true } });
      const order = (aggregate._max.order ?? 0) + 1;

      await tx.problem.create({
        data: {
          slug: candidate,
          title: data.title,
          difficulty: data.difficulty,
          tags: JSON.stringify(data.tags),
          description: data.description,
          functionName: data.functionName,
          judgeType: data.judgeType,
          starterCodeJs: data.starterCode.javascript,
          starterCodePy: data.starterCode.python,
          order,
          authorId: user.id,
          testCases: {
            create: data.testCases.map((testCase, index) => ({
              input: testCase.input,
              expected: testCase.expected,
              isSample: testCase.isSample,
              orderIndex: index,
            })),
          },
        },
      });
      return candidate;
    });

    const response: CreateProblemResponse = { slug };
    return NextResponse.json(response, { status: 201 });
  } catch {
    return jsonError("Internal server error", 500);
  }
}
