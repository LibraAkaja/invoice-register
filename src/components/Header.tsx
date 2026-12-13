import Link from "next/link";
import type { Session } from "@/lib/auth";
import LogoutButton from "./LogoutButton";

export default function Header({ session }: { session: Session }) {
  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between p-4">
        <Link href="/" className="font-semibold">Lumen Textiles · Invoice Register</Link>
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