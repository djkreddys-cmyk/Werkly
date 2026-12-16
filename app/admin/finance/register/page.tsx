import { AdminFinancePanel } from "@/components/admin-finance-panel";
import { AdminShell } from "@/components/admin-shell";

export default function FinanceRegisterPage() {
  return (
    <AdminShell eyebrow="Finance" title="Register" description="Review invoices and manage payments.">
      <AdminFinancePanel view="register" />
    </AdminShell>
  );
}
