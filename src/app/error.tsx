"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="max-w-sm space-y-3 rounded-xl border bg-white p-8 text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="text-sm text-slate-500">The page could not be loaded. Please try again.</p>
        <button onClick={reset} className="rounded bg-slate-900 px-4 py-2 text-white">
          Try again
        </button>
      </div>
    </main>
  );
}