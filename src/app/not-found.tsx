import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="max-w-sm space-y-3 rounded-xl border bg-white p-8 text-center">
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="text-sm text-slate-500">That invoice or page does not exist.</p>
        <Link href="/" className="inline-block rounded bg-slate-900 px-4 py-2 text-white">
          Back to invoices
        </Link>
      </div>
    </main>
  );
}