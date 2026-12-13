import { STATUS_LABELS, type InvoiceStatus } from "@/lib/balances";

const STYLES: Record<InvoiceStatus, string> = {
  paid: "bg-green-100 text-green-800",
  partial: "bg-blue-100 text-blue-800",
  unpaid: "bg-slate-100 text-slate-700",
  overdue: "bg-red-100 text-red-800",
};

export default function StatusBadge({ status }: { status: InvoiceStatus }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}