import { NextResponse } from "next/server";
import { authorize } from "@/lib/auth";
import {
  createInvoice,
  customerExists,
  getInvoiceById,
  listInvoices,
} from "@/lib/queries";
import { STATUSES, type InvoiceStatus } from "@/lib/balances";
import { fieldErrors, makeInvoiceSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const { response } = await authorize(["admin", "viewer"]);
  if (response) return response;

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const customer = url.searchParams.get("customer");
  const q = url.searchParams.get("q")?.trim() || undefined;

  const fields: Record<string, string> = {};
  if (status && !STATUSES.includes(status as InvoiceStatus)) fields.status = "Unknown status";
  if (customer && !/^\d+$/.test(customer)) fields.customer = "Customer must be a number";
  if (Object.keys(fields).length > 0) {
    return NextResponse.json({ error: "Validation failed", fields }, { status: 400 });
  }

  const invoices = listInvoices({
    status: (status as InvoiceStatus) || undefined,
    customerId: customer ? Number(customer) : undefined,
    q,
  });
  return NextResponse.json({ invoices });
}

export async function POST(req: Request) {
  // 1. Who is calling, and are they allowed?
  const { session, response } = await authorize(["admin"]);
  if (response) return response;

  // 2. Is the body JSON at all?
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // 3. Does it satisfy the shared schema?
  const parsed = makeInvoiceSchema().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", fields: fieldErrors(parsed.error) },
      { status: 400 }
    );
  }
  const d = parsed.data;

  // 4. Does the customer exist?
  if (!customerExists(d.customerId)) {
    return NextResponse.json(
      { error: "Validation failed", fields: { customerId: "Customer not found" } },
      { status: 400 }
    );
  }

  // 5. Insert. The UNIQUE constraint is the real duplicate guard, so a race cannot slip through.
  try {
    const id = createInvoice({
      invoiceNumber: d.invoiceNumber,
      customerId: d.customerId,
      issueDate: d.issueDate,
      dueDate: d.dueDate,
      amountCents: d.amountCents,
      description: d.description?.trim() || null,
      createdBy: session!.userId,
    });
    return NextResponse.json({ invoice: getInvoiceById(id) }, { status: 201 });
  } catch (e) {
    if ((e as { code?: string }).code === "SQLITE_CONSTRAINT_UNIQUE") {
      return NextResponse.json(
        { error: "Duplicate invoice number", fields: { invoiceNumber: "This invoice number already exists" } },
        { status: 409 }
      );
    }
    console.error(e);
    return NextResponse.json({ error: "Could not save the invoice" }, { status: 500 });
  }
}