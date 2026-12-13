"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [errors,setErrors] = useState<Record<string, string>>({});
    const [formError, setFormError] = useState("");
    const [busy, setBusy] = useState(false);

    async function submit() {
        setBusy(true);
        setErrors({});
        setFormError("");
        try{
            const res = await fetch("/api/auth/login", {
                method: "POST",
                headers: { "Content-Type" : "application/json" },
                body: JSON.stringify({ email, password }),
            });
            const data = await res.json();
            if(res.ok) {
                router.push("/");
                router.refresh();
            } else if (data.fields) {
                setErrors(data.fields);
            } else {
                setFormError(data.error ?? "Something went wrong");
            }
        } catch {
            setFormError("Could not reach the server");
        } finally {
            setBusy(false);
        }
    }

    return (
        <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
            <div className="w-full max-w-sm bg-white rounded-xl shadow p-6 space-y-4">
                <h1 className="text-xl font-semibold">Lumen Textiles: Invoice Register</h1>
                <p className="text-sm text-slate-500">Prototype with fictional data only.</p>

                <div>
                    <label htmlFor="email" className="block text-sm font-medium">Email</label>
                    <input id="email" type="text" value={email} onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full border rounded px-3 py-2" />
                    {errors.email && <p className="text-sm text-red-600 mt-1">{errors.email}</p>}
                </div>

                <div>
                    <label htmlFor="password" className="block text-sm font-medium">Password</label>
                    <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && submit()}
                    className="mt-1 w-full border rounded px-3 py-2" />
                    {errors.password && <p className="text-sm text-red-600 mt-1">{errors.password}</p>}
                </div>

                {formError && <p className="text-sm text-red-600">{formError}</p>}

                <button onClick={submit} disabled={busy}
                    className="w-full bg-slate-900 text-white rounded py-2 disabled:opacity-50">
                    {busy ? "Signing in..." : "Sign in"}
                </button>

                <div className="text-xs text-slate-500 border-t pt-3">
                    Demo accounts (password <code>Demo@12345</code>):<br />
                    admin@example.com<br />
                    viewer@example.com
                </div>

                <br />
                <em>Public demo with fictional data. It resets whenever the server restarts.</em>
            </div>
        </main>    
    );
}

