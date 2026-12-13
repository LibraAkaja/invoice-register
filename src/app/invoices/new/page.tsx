import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { listCustomers, nextInvoiceNumber } from "@/lib/queries";
import { addDays, today } from "@/lib/dates";
import Header from "@/components/Header";
import InvoiceForm from "@/components/InvoiceForm";

export default async function NewInvoicePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect("/"); // viewers never see this page

  const customers = listCustomers().map(({ id, name }) => ({ id, name }));

  return (
    <div className="min-h-screen bg-slate-50">
      <Header session={session} />
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        <div>
          <Link href="/" className="text-sm text-blue-700 hover:underline">
            ← Back to invoices
          </Link>
          <h1 className="mt-1 text-2xl font-semibold">New invoice</h1>
        </div>

        {customers.length === 0 ? (
          <p className="rounded border bg-white p-6 text-sm text-slate-600">
            There are no customers yet. Run <code>npm run db:seed</code> to load the demo customers.
          </p>
        ) : (
          <InvoiceForm
            customers={customers}
            defaults={{
              invoiceNumber: nextInvoiceNumber(),
              issueDate: today(),
              dueDate: addDays(today(), 30),
            }}
          />
        )}
      </main>
    </div>
  );
}