import { AdminShell } from "@/components/admin-shell";
import { AdminClientsPanel } from "@/components/admin-crm-dashboard";

export default function AdminClientsPage() {
  return (
    <AdminShell
      eyebrow="Clients"
      title="Existing Clients"
      description="Manage onboarded client accounts."
    >
      <AdminClientsPanel viewMode="existing" />
    </AdminShell>
  );
}
