import bcrypt from "bcryptjs";
import { db } from "../src/lib/db";
import { toCents } from "../src/lib/money";
import { today, addDays } from "../src/lib/dates";

const c = (s: string) => toCents(s) as number;
const d = (offset: number) => addDays(today(), offset);

const DEMO_PASSWORD = "Demo@12345";

const customers = [
    { name: "Acme Corporation", email: "acme@example.com" },
    { name: "Globex Corporation", email: "globex@example.com" },
    { name: "Soylent Corp", email: "soylent@example.com" },
    { name: "Initech", email: "initech@example.com" },
    { name: "Umbrella Corporation", email: "umbrella@example.com" },
    { name: "Hooli", email: "hooli@example.com" }
];

type Seed = {
    num: string;
    cust: number;
    issue: number;
    due: number;
    amount: string;
    desc: string;
    pays: { amount: string; day: number; note?: string }[];
};

const invoices: Seed[] = [
    // Fully paid
    { num: "INV-1001", cust: 0, issue: -60, due: -30, amount: "1200.00", desc: "Cotton bolts, batch A", pays: [{ amount: "1200.00", day: -35 }] },
    { num: "INV-1002", cust: 1, issue: -50, due: -20, amount: "845.50", desc: "Dye supplies", pays: [{ amount: "500.00", day: -30 }, { amount: "345.50", day: -22 }] },
    { num: "INV-1003", cust: 2, issue: -45, due: -15, amount: "2300.00", desc: "Linen order", pays: [{ amount: "2300.00", day: -18 }] },
    { num: "INV-1004", cust: 3, issue: -40, due: -10, amount: "610.75", desc: "Thread spools", pays: [{ amount: "610.75", day: -12 }] },
    // Partially paid, not yet due
    { num: "INV-1005", cust: 0, issue: -20, due: 10, amount: "1800.00", desc: "Wool blend rolls", pays: [{ amount: "600.00", day: -10, note: "Deposit" }] },
    { num: "INV-1006", cust: 1, issue: -15, due: 15, amount: "950.00", desc: "Indigo dye lot", pays: [{ amount: "250.00", day: -5 }] },
    { num: "INV-1007", cust: 2, issue: -12, due: 18, amount: "3200.00", desc: "Silk shipment", pays: [{ amount: "1000.00", day: -6 }, { amount: "500.00", day: -2 }] },
    { num: "INV-1008", cust: 4, issue: -10, due: 20, amount: "720.40", desc: "Spice-dyed cloth", pays: [{ amount: "200.00", day: -3 }] },
    { num: "INV-1009", cust: 3, issue: -8, due: 22, amount: "1500.00", desc: "Embroidery set", pays: [{ amount: "750.00", day: -1 }] },
    // Unpaid, not yet due
    { num: "INV-1010", cust: 4, issue: -5, due: 25, amount: "430.00", desc: "Sample swatches", pays: [] },
    { num: "INV-1011", cust: 0, issue: -4, due: 26, amount: "2750.25", desc: "Denim batch", pays: [] },
    { num: "INV-1012", cust: 2, issue: -3, due: 27, amount: "1325.00", desc: "Canvas rolls", pays: [] },
    { num: "INV-1013", cust: 1, issue: -2, due: 28, amount: "560.80", desc: "Mordant chemicals", pays: [] },
    { num: "INV-1014", cust: 3, issue: -1, due: 29, amount: "990.00", desc: "Ribbon assortment", pays: [] },
    // Overdue
    { num: "INV-1015", cust: 4, issue: -70, due: -40, amount: "1640.00", desc: "Bulk muslin", pays: [] },
    { num: "INV-1016", cust: 2, issue: -65, due: -35, amount: "2100.00", desc: "Velvet order", pays: [{ amount: "400.00", day: -30 }] },
    { num: "INV-1017", cust: 1, issue: -55, due: -25, amount: "780.00", desc: "Dye refill", pays: [] },
    { num: "INV-1018", cust: 0, issue: -48, due: -18, amount: "3050.00", desc: "Seasonal fabrics", pays: [{ amount: "1000.00", day: -10 }] },
];

const run = db.transaction(() => {
    db.exec("DELETE FROM payments; DELETE FROM invoices; DELETE FROM customers; DELETE FROM users;");
    db.exec("DELETE FROM sqlite_sequence;");

    const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
    const insUser = db.prepare("INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, ?)");
    const adminId = Number(insUser.run("admin@example.com", "Admin User", hash, "admin").lastInsertRowid);
    insUser.run("viewer@example.com", "Viewer User", hash, "viewer");

    const insCust = db.prepare("INSERT INTO customers (name, email) VALUES (?, ?)");
    const custIds = customers.map((x) => Number(insCust.run(x.name, x.email).lastInsertRowid));

    const insInv = db.prepare("INSERT INTO invoices (invoice_number, customer_id, issue_date, due_date, amount_cents, description, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)");
    const insPay = db.prepare("INSERT INTO payments (invoice_id, amount_cents, paid_date, note, created_by) VALUES (?, ?, ?, ?, ?)");

    for(const inv of invoices) {
        const id = Number( insInv.run(inv.num, custIds[inv.cust], d(inv.issue), d(inv.due), c(inv.amount), inv.desc, adminId).lastInsertRowid);
        for(const p of inv.pays) insPay.run(id, c(p.amount), d(p.day), p.note?? null, adminId);
    }
});

run();

const count = (t: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as {n: number}).n;
console.log(`Seeded: ${count("users")} users, ${count("customers")} customers, ${count("invoices")} invoices, ${count("payments")} payments`);