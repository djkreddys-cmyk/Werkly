import { AdminMatchingCandidatesWorkspace } from "@/components/admin-candidates-workspace";
import { AdminShell } from "@/components/admin-shell";

export default function MatchingCandidatesPage() {
  return (
    <AdminShell
      eyebrow="Candidates"
      title="Matching Candidates"
      description="Select an open job to review candidate match scores and the reasons behind them."
    >
      <AdminMatchingCandidatesWorkspace />
    </AdminShell>
  );
}
