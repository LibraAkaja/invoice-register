export type InvoiceStatus = "paid" | "partial" | "unpaid" | "overdue";

export function computeStatus(args: {
  amountCents: number;
  paidCents: number;
  dueDate: string; // YYYY-MM-DD
  todayStr: string; // YYYY-MM-DD
}): InvoiceStatus {
  const outstanding = args.amountCents - args.paidCents;
  if (outstanding <= 0) return "paid";
  if (args.dueDate < args.todayStr) return "overdue"; // string compare works for ISO dates
  if (args.paidCents > 0) return "partial";
  return "unpaid";
}

export const STATUS_LABELS: Record<InvoiceStatus, string> = {
  paid: "Paid",
  partial: "Partially paid",
  unpaid: "Unpaid",
  overdue: "Overdue",
};

export const STATUSES = Object.keys(STATUS_LABELS) as InvoiceStatus[];