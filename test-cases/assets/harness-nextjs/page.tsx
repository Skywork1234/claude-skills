// TEMPORARY recording harness page. Do not commit; delete after recording.
// Route: /dev-harness/<feature>?case=TC-XXX-001
import { Harness } from "./Harness";

export default async function Page({ searchParams }: { searchParams: Promise<{ case?: string }> }) {
  const { case: caseId = "" } = await searchParams;
  return <Harness key={caseId} caseId={caseId} />;
}
