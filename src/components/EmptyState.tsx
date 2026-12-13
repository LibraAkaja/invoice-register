import Link from "next/link";

export default function EmptyState({ canCreate, filtered }: { canCreate: boolean; filtered: boolean }) {
  return (
    <div className="rounded-lg border border-dashed bg-white p-10 text-center">
      <h2 className="text-lg font-semibold">{filtered ? "No invoices match this filter" : "No invoices yet"}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {filtered
          ? "Try a different filter."
          : canCreate
          ? "Create your first invoice to start tracking balances."
          : "An administrator has not recorded any invoices yet."}
      </p>
      {canCreate && !filtered && (
        <Link href="/invoices/new" className="mt-4 inline-block rounded bg-slate-900 px-4 py-2 text-white">
          New invoice
        </Link>
      )}
    </div>
  );
}