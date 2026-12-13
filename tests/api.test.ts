import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before } from "node:test";
import { tr } from "zod/locales";
import { count } from "node:console";

// Point the app at a throwaway database before anything imports src/lib/db
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "invoice-register-test-"));
process.env.DB_PATH = path.join(tmpDir, "test.db");

type Queries = typeof import("../src/lib/queries");
type DbModule = typeof import("../src/lib/db");
type Dates = typeof import("../src/lib/dates");

let q: Queries;
let dbm: DbModule;
let dates: Dates;
let userId = 0;
let custA = 0;
let custB = 0;
let counter = 0;

beforeAll(async () => {
    dbm = await import("../src/lib/db");
    q = await import("../src/lib/queries");
    dates = await import("../src/lib/dates");

    const db = dbm.db;
    userId = Number(
        db.prepare("INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, ?)")
        .run("tester@example.com", "Tester", "not-a-real-hash", "admin").lastInsertRowid
    );
    const insCust = db.prepare("INSERT INTO customers (name, email) VALUES (?, ?)");
    custA = Number(insCust.run("Test Customer A", "a@example.com").lastInsertRowid);
    custB = Number(insCust.run("Test Customer B (no invoices)", "b@example.com").lastInsertRowid);
});

afterAll(() => {
    try{
        dbm.db.close();
        fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
        // Windows can keep the file locked for a moment; the OS temp folder cleans it up later
    }
});

function makeInvoice(o: { amount?: number; issue?: number; due?: number; customer?: number; number?: string} = {}) {
    counter += 1;
    const today = dates.today();
    return q.createInvoice({
        invoiceNumber: o.number ?? `INV-${5000 + counter}`,
        customerId: o.customer ?? custA,
        issueDate: dates.addDays(today, o.issue ?? 0),
        dueDate: dates.addDays(today, o.due ?? 30),
        amountCents: o.amount ?? 10000,
        description: null,
        createdBy: userId
    });
}

function pay(id: number, amount: string, date?: string) {
  return q.recordPayment(id, { amount, paidDate: date ?? dates.today(), note: "test" }, userId);
}

function sqliteCode(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return undefined;
}

describe("invoice numbering", () => {
  it("suggests INV-1001 when there are no invoices", () => {
    expect(q.nextInvoiceNumber()).toBe("INV-1001");
  });
  it("suggests one higher than the largest existing number", () => {
    makeInvoice({ number: "INV-9000" });
    expect(q.nextInvoiceNumber()).toBe("INV-9001");
  });
});

describe("creating invoices", () => {
  it("a new invoice starts unpaid with the full amount outstanding", () => {
    const id = makeInvoice({ amount: 125050 });
    const inv = q.getInvoiceById(id)!;
    expect(inv.amountCents).toBe(125050);
    expect(inv.paidCents).toBe(0);
    expect(inv.outstandingCents).toBe(125050);
    expect(inv.status).toBe("unpaid");
  });

  it("the unique constraint rejects a duplicate invoice number", () => {
    makeInvoice({ number: "INV-7777" });
    expect(sqliteCode(() => makeInvoice({ number: "INV-7777" }))).toBe("SQLITE_CONSTRAINT_UNIQUE");
  });

  it("the database itself rejects a zero amount", () => {
    expect(sqliteCode(() => makeInvoice({ amount: 0 }))).toBe("SQLITE_CONSTRAINT_CHECK");
  });

  it("the database itself rejects a due date before the issue date", () => {
    expect(sqliteCode(() => makeInvoice({ issue: 0, due: -3 }))).toBe("SQLITE_CONSTRAINT_CHECK");
  });

  it("the database itself rejects an unknown customer", () => {
    expect(sqliteCode(() => makeInvoice({ customer: 999999 }))).toBe("SQLITE_CONSTRAINT_FOREIGNKEY");
  });
});

describe("recording payments", () => {
  it("a partial payment reduces the balance and marks the invoice partially paid", () => {
    const id = makeInvoice({ amount: 10000 });
    const r = pay(id, "40.00");
    expect(r.status).toBe("ok");
    const inv = q.getInvoiceById(id)!;
    expect(inv.paidCents).toBe(4000);
    expect(inv.outstandingCents).toBe(6000);
    expect(inv.status).toBe("partial");
  });

  it("paying the exact remaining balance marks the invoice paid", () => {
    const id = makeInvoice({ amount: 10000 });
    pay(id, "40.00");
    expect(pay(id, "60.00").status).toBe("ok");
    const inv = q.getInvoiceById(id)!;
    expect(inv.outstandingCents).toBe(0);
    expect(inv.status).toBe("paid");
  });

  it("rejects an overpayment by one cent and stores nothing", () => {
    const id = makeInvoice({ amount: 10000 });
    const r = pay(id, "100.01");
    expect(r.status).toBe("invalid");
    if (r.status === "invalid") expect(r.fields.amount).toContain("outstanding balance");
    expect(q.listPayments(id)).toHaveLength(0);
    expect(q.getInvoiceById(id)!.outstandingCents).toBe(10000);
  });

  it("two payments can never add up to more than the invoice total", () => {
    const id = makeInvoice({ amount: 10000 });
    expect(pay(id, "60.00").status).toBe("ok");
    expect(pay(id, "60.00").status).toBe("invalid"); // only 40.00 is left
    expect(pay(id, "40.00").status).toBe("ok");
    expect(q.listPayments(id)).toHaveLength(2);
    expect(q.getInvoiceById(id)!.outstandingCents).toBe(0);
  });

  it("rejects any payment on a fully paid invoice", () => {
    const id = makeInvoice({ amount: 5000 });
    pay(id, "50.00");
    const r = pay(id, "0.01");
    expect(r.status).toBe("invalid");
    if (r.status === "invalid") expect(r.fields.amount).toBe("This invoice is already fully paid");
  });

  it("rejects a payment dated before the invoice was issued", () => {
    const id = makeInvoice({ issue: -5, due: 25 });
    const r = pay(id, "10.00", dates.addDays(dates.today(), -6));
    expect(r.status).toBe("invalid");
    if (r.status === "invalid") expect(r.fields.paidDate).toBeDefined();
  });

  it("rejects a payment dated in the future", () => {
    const id = makeInvoice();
    const r = pay(id, "10.00", dates.addDays(dates.today(), 1));
    expect(r.status).toBe("invalid");
  });

  it("rejects bad amounts without touching the database", () => {
    const id = makeInvoice();
    for (const bad of ["abc", "0", "-5", "1.999", ""]) {
      expect(pay(id, bad).status).toBe("invalid");
    }
    expect(q.listPayments(id)).toHaveLength(0);
  });

  it("reports an unknown invoice as not found", () => {
    expect(pay(999999, "10.00").status).toBe("not_found");
  });
});

describe("status and totals", () => {
  it("an unpaid invoice past its due date is overdue, and paid once settled", () => {
    const id = makeInvoice({ amount: 10000, issue: -40, due: -10 });
    expect(q.getInvoiceById(id)!.status).toBe("overdue");
    pay(id, "100.00", dates.addDays(dates.today(), -1));
    expect(q.getInvoiceById(id)!.status).toBe("paid");
  });

  it("an invoice due today is not overdue", () => {
    const id = makeInvoice({ issue: -5, due: 0 });
    expect(q.getInvoiceById(id)!.status).toBe("unpaid");
  });

  it("customer totals add up to the overall summary", () => {
    const customers = q.listCustomers();
    const sum = customers.reduce((a, c) => a + c.outstandingCents, 0);
    expect(sum).toBe(q.getSummary().totalOutstandingCents);
  });

  it("a customer with no invoices shows zero and does not break anything", () => {
    const empty = q.listCustomers().find((c) => c.id === custB)!;
    expect(empty.invoiceCount).toBe(0);
    expect(empty.outstandingCents).toBe(0);
  });

  it("the customer filter returns only that customer's invoices", () => {
    const rows = q.listInvoices({ customerId: custA });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.customerId === custA)).toBe(true);
    expect(q.listInvoices({ customerId: custB })).toHaveLength(0);
  });
});