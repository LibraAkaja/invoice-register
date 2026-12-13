import Link from "next/link";
import type { Session } from "@/lib/auth";
import LogoutButton from "./LogoutButton";

export default function Header({ session }: { session: Session }) {
  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-semibold">
            Lumen Textiles · Invoice Register
          </Link>
          <nav className="flex gap-4 text-sm">
            <Link href="/" className="text-slate-700 hover:underline">
              Invoices
            </Link>
            <Link href="/customers" className="text-slate-700 hover:underline">
              Customers
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span>
            {session.name}{" "}
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs uppercase">{session.role}</span>
          </span>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}