import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getSummary, listInvoices } from "@/lib/queries";
import { formatMoney } from "@/lib/money";
import { STATUSES, STATUS_LABELS, type InvoiceStatus } from "@/lib/balances";
import Header from "@/components/Header";
import InvoiceTable from "@/components/InvoiceTable";
import EmptyState from "@/components/EmptyState";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; created?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { status, created } = await searchParams;
  const createdNumber = created && /^INV-\d{4,6}$/.test(created) ? created : null;
  const active = STATUSES.includes(status as InvoiceStatus) ? (status as InvoiceStatus) : undefined;

  const summary = getSummary();
  const invoices = listInvoices({ status: active });
  const isAdmin = session.role === "admin";

  const cards = [
    { label: "Total outstanding", value: formatMoney(summary.totalOutstandingCents), strong: true },
    { label: "Total invoiced", value: formatMoney(summary.totalInvoicedCents) },
    { label: "Total paid", value: formatMoney(summary.totalPaidCents) },
    { label: `Overdue (${summary.overdueCount})`, value: formatMoney(summary.overdueCents) },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <Header session={session} />
      <main className="mx-auto max-w-6xl space-y-5 p-4">
        <div className="flex items-center justify-between">
          {createdNumber && (
            <div
              role="status"
              className="flex items-center justify-between rounded border border-green-200 bg-green-50 p-3 text-sm text-green-800"
            >
              <span>Invoice {createdNumber} was created.</span>
              <Link href="/" className="underline">Dismiss</Link>
            </div>
          )}
          <h1 className="text-2xl font-semibold">Invoices</h1>
          {isAdmin && (
            <Link href="/invoices/new" className="rounded bg-slate-900 px-4 py-2 text-white">
              New invoice
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {cards.map((c) => (
            <div key={c.label} className="rounded-lg border bg-white p-4">
              <div className="text-xs text-slate-500">{c.label}</div>
              <div className={`mt-1 ${c.strong ? "text-2xl font-bold" : "text-xl font-semibold"}`}>{c.value}</div>
            </div>
          ))}
        </div>

        <nav className="flex flex-wrap gap-2 text-sm">
          <Link href="/" className={`rounded-full border px-3 py-1 ${!active ? "bg-slate-900 text-white" : "bg-white"}`}>
            All
          </Link>
          {STATUSES.map((s) => (
            <Link
              key={s}
              href={`/?status=${s}`}
              className={`rounded-full border px-3 py-1 ${active === s ? "bg-slate-900 text-white" : "bg-white"}`}
            >
              {STATUS_LABELS[s]}
            </Link>
          ))}
        </nav>

        {invoices.length === 0 ? (
          <EmptyState canCreate={isAdmin} filtered={Boolean(active)} />
        ) : (
          <InvoiceTable invoices={invoices} />
        )}
      </main>
    </div>
  );
}