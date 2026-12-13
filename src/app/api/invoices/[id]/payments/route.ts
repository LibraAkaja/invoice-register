import { NextResponse } from "next/server";
import { authorize } from "@/lib/auth";
import { getInvoiceById, recordPayment } from "@/lib/queries";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  // 1. Who is calling, and are they allowed?
  const { session, response } = await authorize(["admin"]);
  if (response) return response;

  // 2. Which invoice?
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

  // 3. Is the body JSON at all?
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // 4. Validate and insert inside one transaction.
  try {
    const result = recordPayment(Number(id), body, session!.userId);
    if (result.status === "not_found") {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    if (result.status === "invalid") {
      return NextResponse.json({ error: "Validation failed", fields: result.fields }, { status: 400 });
    }
    return NextResponse.json(
      { payment: { id: result.paymentId }, invoice: getInvoiceById(Number(id)) },
      { status: 201 }
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not save the payment" }, { status: 500 });
  }
}