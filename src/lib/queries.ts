import { db } from "./db";
import { today } from "./dates";
import { computeStatus, type InvoiceStatus } from "./balances";

export type InvoiceRow = {
  id: number;
  invoiceNumber: string;
  customerId: number;
  customerName: string;
  issueDate: string;
  dueDate: string;
  description: string | null;
  amountCents: number;
  paidCents: number;
  outstandingCents: number;
  status: InvoiceStatus;
};

const INVOICE_SQL = `
SELECT i.id, i.invoice_number, i.customer_id, c.name AS customer_name,
       i.issue_date, i.due_date, i.description, i.amount_cents,
       COALESCE(p.paid, 0) AS paid_cents
FROM invoices i
JOIN customers c ON c.id = i.customer_id
LEFT JOIN (
  SELECT invoice_id, SUM(amount_cents) AS paid FROM payments GROUP BY invoice_id
) p ON p.invoice_id = i.id
`;

type RawRow = {
  id: number;
  invoice_number: string;
  customer_id: number;
  customer_name: string;
  issue_date: string;
  due_date: string;
  description: string | null;
  amount_cents: number;
  paid_cents: number;
};

function toRow(r: RawRow, todayStr: string): InvoiceRow {
  return {
    id: r.id,
    invoiceNumber: r.invoice_number,
    customerId: r.customer_id,
    customerName: r.customer_name,
    issueDate: r.issue_date,
    dueDate: r.due_date,
    description: r.description,
    amountCents: r.amount_cents,
    paidCents: r.paid_cents,
    outstandingCents: r.amount_cents - r.paid_cents,
    status: computeStatus({
      amountCents: r.amount_cents,
      paidCents: r.paid_cents,
      dueDate: r.due_date,
      todayStr,
    }),
  };
}

export function listInvoices(opts: { status?: InvoiceStatus; q?: string } = {}): InvoiceRow[] {
  const todayStr = today();
  const raw = db
    .prepare(INVOICE_SQL + " ORDER BY i.issue_date DESC, i.id DESC")
    .all() as RawRow[];
  let rows = raw.map((r) => toRow(r, todayStr));
  if (opts.status) rows = rows.filter((r) => r.status === opts.status);
  if (opts.q) {
    const q = opts.q.toLowerCase();
    rows = rows.filter(
      (r) => r.invoiceNumber.toLowerCase().includes(q) || r.customerName.toLowerCase().includes(q)
    );
  }
  return rows;
}

export function getSummary() {
  const all = listInvoices();
  const sum = (f: (r: InvoiceRow) => number) => all.reduce((a, r) => a + f(r), 0);
  const overdue = all.filter((r) => r.status === "overdue");
  return {
    invoiceCount: all.length,
    totalInvoicedCents: sum((r) => r.amountCents),
    totalPaidCents: sum((r) => r.paidCents),
    totalOutstandingCents: sum((r) => r.outstandingCents),
    overdueCount: overdue.length,
    overdueCents: overdue.reduce((a, r) => a + r.outstandingCents, 0),
  };
}

export function customerExists(id: number): boolean {
  return Boolean(db.prepare("SELECT 1 FROM customers WHERE id = ?").get(id));
}

export function createInvoice(input: {
  invoiceNumber: string;
  customerId: number;
  issueDate: string;
  dueDate: string;
  amountCents: number;
  description: string | null;
  createdBy: number;
}): number {
  const r = db
    .prepare(
      `INSERT INTO invoices
       (invoice_number, customer_id, issue_date, due_date, amount_cents, description, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.invoiceNumber,
      input.customerId,
      input.issueDate,
      input.dueDate,
      input.amountCents,
      input.description,
      input.createdBy
    );
  return Number(r.lastInsertRowid);
}

export function getInvoiceById(id: number): InvoiceRow | undefined {
  const raw = db.prepare(INVOICE_SQL + " WHERE i.id = ?").get(id) as RawRow | undefined;
  return raw ? toRow(raw, today()) : undefined;
}

// Suggests INV-xxxx one higher than the largest existing number.
export function nextInvoiceNumber(): string {
  const rows = db.prepare("SELECT invoice_number FROM invoices").all() as { invoice_number: string }[];
  let max = 1000;
  for (const r of rows) {
    const m = /^INV-(\d+)$/.exec(r.invoice_number);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `INV-${String(max + 1).padStart(4, "0")}`;
}

export function listCustomers() {
  const customers = db.prepare("SELECT id, name, email FROM customers ORDER BY name").all() as {
    id: number;
    name: string;
    email: string;
  }[];
  const invoices = listInvoices();
  return customers.map((c) => {
    const mine = invoices.filter((i) => i.customerId === c.id);
    return {
      ...c,
      invoiceCount: mine.length,
      outstandingCents: mine.reduce((a, i) => a + i.outstandingCents, 0),
    };
  });
}