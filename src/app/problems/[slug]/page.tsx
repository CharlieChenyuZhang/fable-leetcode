import Workspace from "@/components/workspace/Workspace";

export default async function ProblemPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <Workspace slug={slug} />;
}
