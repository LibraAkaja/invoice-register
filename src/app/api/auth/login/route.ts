import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createToken, COOKIE_NAME, type Role } from "@/lib/auth";
import { loginSchema, fieldErrors } from "@/lib/validation";
import { error } from "console";
import { tr } from "zod/locales";

export async function POST(req: Request) {
    let body: unknown;
    try{
        body = await req.json();
    } catch {
        return NextResponse.json({error: "Invalid JSON body"}, {status: 400});
    }

    const parsed = loginSchema.safeParse(body);
    if(!parsed.success) {
        return NextResponse.json({error: "Validation failed", fields: fieldErrors(parsed.error)}, {status: 400});
    }

    const { email, password } = parsed.data;
    const user = db
    .prepare("SELECT id, email, name, password_hash, role FROM users WHERE email= ?")
    .get(email.toLowerCase()) as 
    | { id: number; email: string; name: string; password_hash: string; role: Role }
    | undefined;

    const ok = user ? await bcrypt.compare(password, user.password_hash) : false;
    if(!user || !ok) {
        return NextResponse.json({error: "Invalid email or password"}, {status: 401});
    }

    const token = await createToken({userId: user.id, email: user.email, name: user.name, role: user.role});
    const res = NextResponse.json({ ok: true, user: { name: user.name, role: user.role}});
    res.cookies.set(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 8*60*60,
    });
    return res;
}