import { AdminShell } from "@/components/admin-shell";
import { ClientTransferApprovals } from "@/components/client-transfer-approvals";

export default function ClientTransferApprovalsPage() {
  return (
    <AdminShell eyebrow="Clients" title="Transfer Approvals" description="Review client transfer requests.">
      <ClientTransferApprovals />
    </AdminShell>
  );
}
