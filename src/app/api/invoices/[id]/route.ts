import { NextResponse } from "next/server";
import { authorize } from "@/lib/auth";
import { getInvoiceById, listPayments } from "@/lib/queries";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { response } = await authorize(["admin", "viewer"]);
  if (response) return response;

  const { id } = await ctx.params;
  const invoice = /^\d+$/.test(id) ? getInvoiceById(Number(id)) : undefined;
  if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

  return NextResponse.json({ invoice, payments: listPayments(invoice.id) });
}