import { AdminShell } from "@/components/admin-shell";
import { AdminClientsPanel } from "@/components/admin-crm-dashboard";

export default function AdminClientLeadsPage() {
  return (
    <AdminShell
      eyebrow="Clients"
      title="Leads"
      description="Review and manage client leads."
    >
      <AdminClientsPanel viewMode="leads" />
    </AdminShell>
  );
}
