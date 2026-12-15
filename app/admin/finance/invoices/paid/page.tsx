import { AdminFinancePanel } from "@/components/admin-finance-panel";
import { AdminShell } from "@/components/admin-shell";

export default function PaidInvoicesPage() {
  return (
    <AdminShell
      eyebrow="Finance"
      title="Paid Invoices"
      description="Find and print invoices recorded as fully paid."
    >
      <AdminFinancePanel view="paid" />
    </AdminShell>
  );
}
