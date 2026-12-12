import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export type Role = "admin" | "viewer";
export type Session = { userId: number; email: string; name: string; role: Role};
export const COOKIE_NAME = "session";

function secret() {
    const s = process.env.JWT_SECRET;
    if (!s || s.length < 16) throw new Error("JWT_SECRET is missing or too short (use 16+ characters)");
    return new TextEncoder().encode(s);
}

export async function createToken(s: Session) {
    return new SignJWT({ userId: s.userId, email: s.email, name:s.name, role: s.role})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(secret());
}

export async function getSession(): Promise<Session | null> {
    const store = await cookies();
    const token = store.get(COOKIE_NAME)?.value;
    if(!token) return null;
    try{
        const { payload } = await jwtVerify(token, secret());
        return{
            userId: payload.userId as number,
            email: payload.email as string,
            name: payload.name as string,
            role: payload.role as Role,
        }; 
    } catch {
        return null;
    }
}

export async function authorize(roles: Role[] = ["admin", "viewer"]) {
    const session = await getSession();
    if(!session) return { session: null, response: NextResponse.json({error: "Unauthenticated"}, {status: 401})
    };
    if(!roles.includes(session.role)) return { session: null, response: NextResponse.json({error: "Forbidden"}, {status: 403})
    };
    return { session, response: null };
}
