import { describe, it, expect } from "vitest";
import { fieldErrors, loginSchema, makeInvoiceSchema, makePaymentSchema } from "../src/lib/validation";
import { isRealDate } from "../src/lib/dates";
import { tr } from "zod/locales";

const TODAY = "2026-12-12";
const invoiceSchema = makeInvoiceSchema(TODAY);

const validInvoice = { 
    invoiceNumber: "INV-2001",
    customerId: "1",
    issueDate: "2026-12-10",
    dueDate: "2027-01-09",
    amount: "1250.50",
    description: "Test order",
};

function invoiceErrors(overrides: Record<string, unknown>) {
    const r = invoiceSchema.safeParse({ ...validInvoice, ...overrides });
    return r.success ? null : fieldErrors(r.error);
}

describe("invoice schema: happy path", () => {
    it("accepts a valid invoice and converts amount to cents", () => {
        const r = invoiceSchema.safeParse(validInvoice);
        expect(r.success).toBe(true);
        if(r.success) {
            expect(r.data.amountCents).toBe(125050);
            expect(r.data.customerId).toBe(1);
        }
    });
    
    it("accepts a numeric amount from JSON", () => {
        const r = invoiceSchema.safeParse({ ...validInvoice, amount: 99.9 });
        expect(r.success && r.data.amountCents).toBe(9990);
    });

    it("accepts the maximum amount", () => {
        expect(invoiceErrors({ amount: "10000000.00" })).toBeNull();
    });

    it("accepts a due date exactly 365 days after issue", () => {
        expect(invoiceErrors({ dueDate: "2027-12-10"})).toBeNull();
    });

    it("accepts an issue date exactly 30 days ahead", () => {
        expect(invoiceErrors({ issueDate: "2027-01-11", dueDate: "2027-02-01" })).toBeNull();
    });

    it("accepts a 200 character description", () => {
        expect(invoiceErrors({ description: "x".repeat(200) })).toBeNull();
    });
});

describe("invoice schema: invoice number", () => {
    it("requires it", () => {
        expect(invoiceErrors({invoiceNumber: ""})?.invoiceNumber).toBe("Invoice number is required");
    });

    it.each(["INV-12", "inv-2001", "INV-1234567", "2001", "INV 2001"])("rejects %s", (n) => {
        expect(invoiceErrors({ invoiceNumber: n})?.invoiceNumber).toBeDefined();
    });
});

describe("invoice schema: customer", () => {
    it.each(["", undefined, "abc", "0", "-3", "1.5"])("rejects %s", (c) => {
        expect(invoiceErrors({customerId: c})?.customerId).toBe("Select a customer");
    });
});

describe("invoice schema: amount", () => {
    it.each(["", "-5", "0", "0.00", "abc", "1.234", "10000000.01", "1,000", "1e3"])("rejects %s", (a) => {
        expect(invoiceErrors({ amount: a})?.amount).toBeDefined();
    });

    it("gives a specific message for zero", () => {
        expect(invoiceErrors({ amount: "0"})?.amount).toBe("Amount must be greater than 0");
    });

    it("rejects floating point noise from JSON", () => {
        expect(invoiceErrors({ amount: 0.1 + 0.2})?.amount).toBeDefined();
    });
});

describe("invoice schema: dates", () => {
    it("rejects impossible calendar dates", () => {
        expect(invoiceErrors({ issueDate: "2026-02-31" })?.issueDate).toBeDefined();
    });

    it("rejects wrong formats", () => {
        expect(invoiceErrors({ issueDate: "12/10/2026" })?.issueDate).toBeDefined();
    });

    it("rejects an issue date more than 30 days ahead", () => {
        expect(invoiceErrors({ issueDate: "2027-01-12", dueDate: "2027-02-01" })?.issueDate).toBeDefined();
    });

    it("rejects a due date before the issue date", () => {
        expect(invoiceErrors({ dueDate: "2026-12-09" })?.dueDate).toBe("Due date cannot be before the issue date");
    });

    it("rejects a due date more than 365 days after issue", () => {
        expect(invoiceErrors({ dueDate: "2027-12-11" })?.dueDate).toBeDefined();
    });
});

describe("invoice schema: description and shape", () => {
    it("rejects a 201 character description", () => {
        expect(invoiceErrors({ description: "x".repeat(201) })?.description).toBeDefined();
    });

    it("rejects a body that is not an object", () => {
        const errs = invoiceErrors({ invoiceNumber: "", amount: "-1", issueDate: "" });
        expect(Object.keys(errs ?? {})).toEqual(
            expect.arrayContaining(["invoiceNumber", "amount", "issueDate"])
        );
    });
});

describe("payment schema", () => {
    const schema = makePaymentSchema({ outstandingCents: 50000, issueDate: "2026-11-01", todayStr: TODAY });
    const valid = { amount: "100.00", paidDate: "2026-12-01", note: "Bank transfer" };
    const errs = (o: Record<string, unknown>) => {
        const r = schema.safeParse({ ...valid, ...o });
        return r.success ? null : fieldErrors(r.error);
    };

    it("accepts a valid payment", () => {
        const r = schema.safeParse(valid);
        expect(r.success && r.data.amountCents).toBe(10000);
    });

    it("accepts paying the exact outstanding balance", () => {
        expect(errs({ amount: "500.00" })).toBeNull();
    });

    it("rejects one cent over the balance", () => {
        expect(errs({ amount: "500.01" })?.amount).toContain("outstanding balance");
    });

    it.each(["0", "-1", "abc", "1.999", ""])("rejects amount %s", (a) => {
        expect(errs({ amount: a })?.amount).toBeDefined();
    });

    it("rejects a payment date before the invoice was issued", () => {
        expect(errs({ paidDate: "2026-10-31" })?.paidDate).toBeDefined();
    });

    it("rejects a future payment date but accepts today", () => {
        expect(errs({ paidDate: "2026-12-13" })?.paidDate).toBeDefined();
        expect(errs({ paidDate: TODAY })).toBeNull();
    });

    it("rejects a note over 100 characters", () => {
        expect(errs({ note: "x".repeat(101) })?.note).toBeDefined();
    });

    it("rejects any payment on a fully paid invoice", () => {
        const paid = makePaymentSchema({ outstandingCents: 0, issueDate: "2026-11-01", todayStr: TODAY });
        const r = paid.safeParse(valid);
        expect(r.success).toBe(false);
        if(!r.success) expect(fieldErrors(r.error).amount).toBe("This invoice is already fully paid");
    });
});

describe("login schema", () => {
    const errs = (o: Record<string, unknown>) => {
        const r = loginSchema.safeParse({ email: "a@b.test", password: "x", ...o });
        return r.success ? null : fieldErrors(r.error);
    };
    it("accepts valid credentials shape", () => expect(errs({})).toBeNull());
    it("requires an email", () => expect(errs({ email: "" })?.email).toBe("Email is required"));
    it("rejects a malformed email", () => expect(errs({ email: "abc" })?.email).toBe("Enter a valid email"));
    it("requires a password", () => expect(errs({ password: "" })?.password).toBe("Password is required"));
});

describe("isRealDate", () => {
    it.each(["2026-12-12", "2028-02-29"])("accepts %s", (d) => expect(isRealDate(d)).toBe(true));
    it.each(["2026-02-29", "2026-02-31", "2026-13-01", "2026-1-1", "", "tomorrow"])("rejects %s", (d) => expect(isRealDate(d)).toBe(false));
});