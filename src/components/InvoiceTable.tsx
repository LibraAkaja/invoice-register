import Link from "next/link";
import { formatMoney } from "@/lib/money";
import type { InvoiceRow } from "@/lib/queries";
import StatusBadge from "./StatusBadge";

export default function InvoiceTable({ invoices }: { invoices: InvoiceRow[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-white">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-slate-600">
          <tr>
            <th className="p-3">Invoice</th>
            <th className="p-3">Customer</th>
            <th className="p-3">Issued</th>
            <th className="p-3">Due</th>
            <th className="p-3 text-right">Total</th>
            <th className="p-3 text-right">Paid</th>
            <th className="p-3 text-right">Outstanding</th>
            <th className="p-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv) => (
            <tr key={inv.id} className="border-t hover:bg-slate-50">
              <td className="p-3 font-medium">
                <Link href={`/invoices/${inv.id}`} className="text-blue-700 hover:underline">
                  {inv.invoiceNumber}
                </Link>
              </td>
              <td className="p-3">{inv.customerName}</td>
              <td className="p-3">{inv.issueDate}</td>
              <td className="p-3">{inv.dueDate}</td>
              <td className="p-3 text-right">{formatMoney(inv.amountCents)}</td>
              <td className="p-3 text-right">{formatMoney(inv.paidCents)}</td>
              <td className="p-3 text-right font-semibold">{formatMoney(inv.outstandingCents)}</td>
              <td className="p-3"><StatusBadge status={inv.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}