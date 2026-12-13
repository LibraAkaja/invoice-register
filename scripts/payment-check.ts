import { today } from "../src/lib/dates";

const BASE = "http://localhost:3000";

async function login(email: string): Promise<string> {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "Demo@12345" }),
  });
  if (!res.ok) throw new Error(`Login failed for ${email}: ${res.status}`);
  return res.headers.getSetCookie()[0].split(";")[0];
}

async function call(method: string, path: string, cookie: string | null, body?: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json };
}

let failures = 0;
function check(name: string, ok: boolean, detail?: unknown) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok && detail !== undefined) console.log("      ", JSON.stringify(detail));
}

async function main() {
  const admin = await login("admin@example.com");
  const viewer = await login("viewer@example.com");

  // A fresh 100.00 invoice with a unique number, so the script can be rerun.
  const number = `INV-${100000 + (Date.now() % 900000)}`;
  const created = await call("POST", "/api/invoices", admin, {
    invoiceNumber: number,
    customerId: 1,
    issueDate: today(),
    dueDate: today(),
    amount: "100.00",
    description: "Payment check",
  });
  check("setup: invoice created", created.status === 201, created.json);
  const id = created.json.invoice.id as number;
  const pay = (cookie: string | null, body: unknown) => call("POST", `/api/invoices/${id}/payments`, cookie, body);
  const good = { amount: "40.00", paidDate: today(), note: "check" };

  let r = await pay(null, good);
  check("anonymous cannot pay (401)", r.status === 401, r);

  r = await pay(viewer, good);
  check("viewer cannot pay (403)", r.status === 403, r);

  r = await call("POST", "/api/invoices/999999/payments", admin, good);
  check("unknown invoice (404)", r.status === 404, r);

  r = await pay(admin, { ...good, amount: "abc" });
  check("amount abc (400)", r.status === 400 && r.json.fields?.amount, r);

  r = await pay(admin, { ...good, amount: "0" });
  check("amount 0 (400)", r.status === 400, r);

  r = await pay(admin, { ...good, amount: "1.999" });
  check("3 decimals (400)", r.status === 400, r);

  r = await pay(admin, { ...good, amount: "100.01" });
  check("overpayment by one cent (400)", r.status === 400 && /outstanding/.test(r.json.fields?.amount ?? ""), r);

  r = await pay(admin, { ...good, paidDate: "2099-01-01" });
  check("future date (400)", r.status === 400, r);

  r = await pay(admin, good);
  check(
    "partial payment 40.00 (201), outstanding 60.00, Partially paid or Unpaid-today",
    r.status === 201 && r.json.invoice.outstandingCents === 6000 && r.json.invoice.paidCents === 4000,
    r
  );

  r = await pay(admin, { ...good, amount: "60.01" });
  check("overpay remaining balance (400)", r.status === 400, r);

  r = await pay(admin, { ...good, amount: "60.00" });
  check("exact remaining 60.00 (201), status Paid", r.status === 201 && r.json.invoice.status === "paid", r);

  r = await pay(admin, { ...good, amount: "0.01" });
  check(
    "payment on a fully paid invoice (400)",
    r.status === 400 && /fully paid/.test(r.json.fields?.amount ?? ""),
    r
  );

  r = await call("GET", `/api/invoices/${id}`, viewer);
  check(
    "viewer can read detail: 2 payments, outstanding 0",
    r.status === 200 && r.json.payments.length === 2 && r.json.invoice.outstandingCents === 0,
    r
  );

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});