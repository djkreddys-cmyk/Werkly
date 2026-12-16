import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { AdminClientsPanel } from "@/components/admin-crm-dashboard";
import { clientLeadViews } from "@/lib/client-lead-views";

export default async function ClientLeadViewPage({ params }: { params: Promise<{ view: string }> }) {
  const { view } = await params;
  const leadView = clientLeadViews.find(({ id }) => id === view);
  if (!leadView) notFound();

  return (
    <AdminShell eyebrow="Clients" title={leadView.label} description="Review and manage client leads.">
      <AdminClientsPanel key={leadView.id} viewMode="leads" leadView={leadView.id} />
    </AdminShell>
  );
}
