import { NextResponse } from "next/server";
import { authorize } from "@/lib/auth";
import { listCustomers } from "@/lib/queries";

export async function GET() {
    const { response } = await authorize(["admin", "viewer"]);
    if(response) return response;
    return NextResponse.json({ customers: listCustomers() });
}