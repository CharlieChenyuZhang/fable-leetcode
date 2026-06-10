import { PrismaClient } from "@prisma/client";
import { allProblems } from "../src/data/problems";

const prisma = new PrismaClient();

async function main() {
  for (const p of allProblems) {
    const data = {
      title: p.title,
      difficulty: p.difficulty,
      tags: JSON.stringify(p.tags),
      description: p.description,
      functionName: p.functionName,
      judgeType: p.judgeType ?? "exact",
      starterCodeJs: p.starterCode.javascript,
      starterCodePy: p.starterCode.python,
      order: p.order,
    };
    const problem = await prisma.problem.upsert({
      where: { slug: p.slug },
      create: { slug: p.slug, ...data },
      update: data,
    });
    await prisma.testCase.deleteMany({ where: { problemId: problem.id } });
    await prisma.testCase.createMany({
      data: p.testCases.map((tc, i) => ({
        problemId: problem.id,
        input: JSON.stringify(tc.input),
        expected: JSON.stringify(tc.expected),
        isSample: tc.isSample ?? i < 3,
        orderIndex: i,
      })),
    });
  }
  console.log(`Seeded ${allProblems.length} problems`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
