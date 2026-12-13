import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getInvoiceById, listPayments } from "@/lib/queries";
import { formatMoney } from "@/lib/money";
import { today } from "@/lib/dates";
import Header from "@/components/Header";
import StatusBadge from "@/components/StatusBadge";
import PaymentForm from "@/components/PaymentForm";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const invoice = getInvoiceById(Number(id));
  if (!invoice) notFound();

  const payments = listPayments(invoice.id);
  const isAdmin = session.role === "admin";
  const isPaid = invoice.outstandingCents <= 0;

  const cards = [
    { label: "Invoice total", value: formatMoney(invoice.amountCents) },
    { label: "Paid so far", value: formatMoney(invoice.paidCents) },
    { label: "Outstanding", value: formatMoney(invoice.outstandingCents), strong: true },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <Header session={session} />
      <main className="mx-auto max-w-4xl space-y-5 p-4">
        <div>
          <Link href="/" className="text-sm text-blue-700 hover:underline">
            ← Back to invoices
          </Link>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{invoice.invoiceNumber}</h1>
            <StatusBadge status={invoice.status} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {cards.map((c) => (
            <div key={c.label} className="rounded-lg border bg-white p-4">
              <div className="text-xs text-slate-500">{c.label}</div>
              <div className={`mt-1 ${c.strong ? "text-2xl font-bold" : "text-xl font-semibold"}`}>{c.value}</div>
            </div>
          ))}
        </div>

        <dl className="grid grid-cols-2 gap-4 rounded-lg border bg-white p-5 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-slate-500">Customer</dt>
            <dd className="font-medium">{invoice.customerName}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Issued</dt>
            <dd className="font-medium">{invoice.issueDate}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Due</dt>
            <dd className="font-medium">{invoice.dueDate}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Description</dt>
            <dd className="font-medium">{invoice.description || "None"}</dd>
          </div>
        </dl>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Payment history</h2>
          {payments.length === 0 ? (
            <p className="rounded-lg border border-dashed bg-white p-6 text-center text-sm text-slate-500">
              No payments recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border bg-white">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3 text-right">Amount</th>
                    <th className="p-3">Note</th>
                    <th className="p-3">Recorded by</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} className="border-t">
                      <td className="p-3">{p.paidDate}</td>
                      <td className="p-3 text-right font-medium">{formatMoney(p.amountCents)}</td>
                      <td className="p-3">{p.note ?? ""}</td>
                      <td className="p-3">{p.recordedBy ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {isAdmin && !isPaid && (
          <PaymentForm
            invoiceId={invoice.id}
            outstandingCents={invoice.outstandingCents}
            issueDate={invoice.issueDate}
            defaultDate={today()}
          />
        )}
        {isAdmin && isPaid && (
          <p className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            This invoice is fully paid.
          </p>
        )}
      </main>
    </div>
  );
}