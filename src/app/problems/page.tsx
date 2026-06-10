import type { Metadata } from "next";
import { ProblemList } from "@/components/problems/ProblemList";

export const metadata: Metadata = {
  title: "Problems | FableCode",
  description: "Browse and solve coding problems.",
};

export default function ProblemsPage() {
  return <ProblemList />;
}
