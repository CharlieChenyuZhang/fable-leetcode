import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import type { Difficulty, ProblemDetail, SampleCase } from "@/lib/types";
import { jsonError, parseTags } from "../../_lib/helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;

    const problem = await prisma.problem.findUnique({
      where: { slug },
      include: {
        testCases: {
          where: { isSample: true },
          orderBy: { orderIndex: "asc" },
        },
        author: { select: { username: true } },
      },
    });
    if (!problem) return jsonError("Problem not found", 404);

    const sampleCases: SampleCase[] = problem.testCases.map((testCase) => ({
      input: testCase.input,
      expected: testCase.expected,
    }));

    const response: ProblemDetail = {
      slug: problem.slug,
      title: problem.title,
      difficulty: problem.difficulty as Difficulty,
      tags: parseTags(problem.tags),
      description: problem.description,
      functionName: problem.functionName,
      starterCode: {
        javascript: problem.starterCodeJs,
        python: problem.starterCodePy,
      },
      sampleCases,
      author: problem.author?.username ?? null,
    };
    return NextResponse.json(response);
  } catch {
    return jsonError("Internal server error", 500);
  }
}
