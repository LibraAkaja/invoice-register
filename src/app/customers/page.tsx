import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { listCustomers } from "@/lib/queries";
import { formatMoney } from "@/lib/money";
import Header from "@/components/Header";

export default async function CustomersPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const customers = listCustomers();
  const total = (f: (c: (typeof customers)[number]) => number) => customers.reduce((a, c) => a + f(c), 0);

  return (
    <div className="min-h-screen bg-slate-50">
      <Header session={session} />
      <main className="mx-auto max-w-6xl space-y-5 p-4">
        <h1 className="text-2xl font-semibold">Customers</h1>

        {customers.length === 0 ? (
          <p className="rounded-lg border border-dashed bg-white p-10 text-center text-sm text-slate-500">
            No customers yet. Run <code>npm run db:seed</code> to load the demo customers.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Email</th>
                  <th className="p-3 text-right">Invoices</th>
                  <th className="p-3 text-right">Invoiced</th>
                  <th className="p-3 text-right">Paid</th>
                  <th className="p-3 text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="border-t hover:bg-slate-50">
                    <td className="p-3 font-medium">
                      {c.invoiceCount > 0 ? (
                        <Link href={`/?customer=${c.id}`} className="text-blue-700 hover:underline">
                          {c.name}
                        </Link>
                      ) : (
                        c.name
                      )}
                    </td>
                    <td className="p-3">{c.email}</td>
                    <td className="p-3 text-right">{c.invoiceCount}</td>
                    <td className="p-3 text-right">{formatMoney(c.invoicedCents)}</td>
                    <td className="p-3 text-right">{formatMoney(c.paidCents)}</td>
                    <td className="p-3 text-right font-semibold">{formatMoney(c.outstandingCents)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t bg-slate-50 font-semibold">
                <tr>
                  <td className="p-3" colSpan={2}>
                    All customers
                  </td>
                  <td className="p-3 text-right">{total((c) => c.invoiceCount)}</td>
                  <td className="p-3 text-right">{formatMoney(total((c) => c.invoicedCents))}</td>
                  <td className="p-3 text-right">{formatMoney(total((c) => c.paidCents))}</td>
                  <td className="p-3 text-right">{formatMoney(total((c) => c.outstandingCents))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}