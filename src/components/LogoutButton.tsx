"use client";
import { useRouter } from "next/navigation";

export default function LogoutButton() {
    const router = useRouter();
    return (
        <button className="border rounded px-3 py-1 text-sm"
            onClick={async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                router.push("/login");
                router.refresh();
            }}
        >Log out</button>
    );
}