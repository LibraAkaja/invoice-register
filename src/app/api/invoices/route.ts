import { NextResponse } from "next/server";
import { authorize } from "@/lib/auth";
import { listInvoices } from "@/lib/queries";
import { STATUSES, type InvoiceStatus } from "@/lib/balances";

export async function GET(req: Request) {
  const { response } = await authorize(["admin", "viewer"]);
  if (response) return response;

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const q = url.searchParams.get("q")?.trim() || undefined;

  if (status && !STATUSES.includes(status as InvoiceStatus)) {
    return NextResponse.json(
      { error: "Validation failed", fields: { status: "Unknown status" } },
      { status: 400 }
    );
  }

  const invoices = listInvoices({ status: (status as InvoiceStatus) || undefined, q });
  return NextResponse.json({ invoices });
}