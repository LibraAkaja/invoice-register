import { describe, it, expect } from "vitest";
import { computeStatus } from "../src/lib/balances";
import { toCents } from "../src/lib/money";

const TODAY = "2026-12-12";
const base = { amountCents: 100000, paidCents: 0, dueDate: "2027-01-01", todayStr: TODAY };

describe("computeStatus", () => {
    it("unpaid when nothing is paid and not yet due", () => {
        expect(computeStatus(base)).toBe("unpaid");
    });

    it("partial when some is paid and not yet due", () => {
        expect(computeStatus({ ...base, paidCents: 40000 })).toBe("partial");
    });

    it("paid when fully paid", () => {
        expect(computeStatus({ ...base, paidCents: 100000 })).toBe("paid");
    });

    it("due today is not overdue", () => {
        expect(computeStatus({ ...base, dueDate: TODAY })).toBe("unpaid");
    });

    it("due yesterday with a balance is overdue", () => {
        expect(computeStatus({ ...base, dueDate: "2026-12-11" })).toBe("overdue");
    });

    it("overdue wins over partial", () => {
        expect(computeStatus({ ...base, dueDate: "2026-12-11", paidCents: 1 })).toBe("overdue");
    });

    it("a fully paid past-due invoice is paid, not overdue", () => {
        expect(computeStatus({ ...base, dueDate: "2026-11-01", paidCents: 100000 })).toBe("paid");
    });
});

describe("cents arithmetic", () => {
    it("0.10 + 0.20 is exactly 0.30 in cents", () => {
        expect((toCents("0.10") as number) + (toCents("0.20") as number)).toBe(toCents("0.30"));  
    });
});