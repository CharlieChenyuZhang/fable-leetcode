import type { ProblemSeed } from "../../lib/types";
import { batch1 } from "./batch1";
import { batch2 } from "./batch2";
import { batch3 } from "./batch3";

export const allProblems: ProblemSeed[] = [...batch1, ...batch2, ...batch3].sort(
  (a, b) => a.order - b.order,
);
