import type { Metadata } from "next";
import CreateProblemForm from "@/components/create/CreateProblemForm";

export const metadata: Metadata = {
  title: "Create Problem – FableCode",
  description:
    "Author a new FableCode problem — your reference solution is judged against your test cases before publishing.",
};

export default function NewProblemPage() {
  return <CreateProblemForm />;
}
