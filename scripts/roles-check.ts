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

async function req(method: string, path: string, cookie: string | null, body?: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    redirect: "manual", // we want to SEE redirects, not follow them
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json: any = null;
  if ((res.headers.get("content-type") ?? "").includes("json")) {
    try {
      json = await res.json();
    } catch {}
  }
  return { status: res.status, location: res.headers.get("location"), json };
}

let failures = 0;
function check(name: string, ok: boolean, detail?: unknown) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok && detail !== undefined) console.log("      ", JSON.stringify(detail));
}
const isRedirectTo = (r: { status: number; location: string | null }, path: string) =>
  [301, 302, 303, 307, 308].includes(r.status) &&
  r.location !== null &&
  new URL(r.location, BASE).pathname === path;

async function main() {
  const admin = await login("admin@example.com");
  const viewer = await login("viewer@example.com");

  console.log("-- API: anonymous");
  for (const p of ["/api/invoices", "/api/invoices/1", "/api/summary", "/api/customers"]) {
    const r = await req("GET", p, null);
    check(`anonymous GET ${p} is 401`, r.status === 401, r);
  }

  console.log("-- API: viewer can read");
  for (const p of ["/api/invoices", "/api/invoices/1", "/api/summary", "/api/customers"]) {
    const r = await req("GET", p, viewer);
    check(`viewer GET ${p} is 200`, r.status === 200, r);
  }

  console.log("-- API: viewer cannot write");
  let r = await req("POST", "/api/invoices", viewer, {
    invoiceNumber: "INV-8888",
    customerId: 1,
    issueDate: "2026-12-13",
    dueDate: "2027-01-13",
    amount: "10.00",
  });
  check("viewer POST /api/invoices is 403", r.status === 403, r);
  r = await req("POST", "/api/invoices/1/payments", viewer, { amount: "1.00", paidDate: "2026-12-13" });
  check("viewer POST payment is 403", r.status === 403, r);

  console.log("-- API: filters and totals");
  r = await req("GET", "/api/invoices?customer=abc", admin);
  check("invalid customer filter is 400", r.status === 400, r);
  r = await req("GET", "/api/invoices?customer=1", admin);
  check(
    "customer filter returns only that customer",
    r.status === 200 && r.json.invoices.length > 0 && r.json.invoices.every((i: any) => i.customerId === 1),
    r
  );
  const customers = await req("GET", "/api/customers", admin);
  const summary = await req("GET", "/api/summary", admin);
  const sum = (customers.json.customers as { outstandingCents: number }[]).reduce((a, c) => a + c.outstandingCents, 0);
  check(
    `customer outstanding sums to the summary total (${sum})`,
    sum === summary.json.totalOutstandingCents,
    { sum, summary: summary.json.totalOutstandingCents }
  );

  console.log("-- Pages");
  r = await req("GET", "/customers", null);
  check("anonymous /customers redirects to /login", isRedirectTo(r, "/login"), r);
  r = await req("GET", "/invoices/1", null);
  check("anonymous /invoices/1 redirects to /login", isRedirectTo(r, "/login"), r);
  r = await req("GET", "/invoices/new", null);
  check("anonymous /invoices/new redirects to /login", isRedirectTo(r, "/login"), r);
  r = await req("GET", "/invoices/new", viewer);
  check("viewer /invoices/new redirects to /", isRedirectTo(r, "/"), r);
  r = await req("GET", "/invoices/new", admin);
  check("admin /invoices/new is 200", r.status === 200, r);
  r = await req("GET", "/customers", viewer);
  check("viewer /customers is 200", r.status === 200, r);
  r = await req("GET", "/invoices/999999", admin);
  check("unknown invoice page is 404", r.status === 404, r);

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});