import { today, addDays } from "../src/lib/dates";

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

async function post(cookie: string | null, body: unknown, raw = false) {
  const res = await fetch(`${BASE}/api/invoices`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: raw ? (body as string) : JSON.stringify(body),
  });
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json };
}

let failures = 0;
function report(name: string, got: number, expected: number, json: unknown) {
  const ok = got === expected;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${got}, expected ${expected}`);
  if (!ok || got >= 400) console.log("      ", JSON.stringify(json));
}

async function main() {
  const admin = await login("admin@example.com");
  const viewer = await login("viewer@example.com");

  const good = {
    invoiceNumber: "INV-9001",
    customerId: 1,
    issueDate: today(),
    dueDate: addDays(today(), 30),
    amount: "1250.50",
    description: "API check invoice",
  };

  let r = await post(null, good);
  report("anonymous cannot create", r.status, 401, r.json);

  r = await post(viewer, good);
  report("viewer cannot create", r.status, 403, r.json);

  r = await post(admin, "{not json", true);
  report("malformed JSON", r.status, 400, r.json);

  r = await post(admin, {});
  report("empty body", r.status, 400, r.json);

  r = await post(admin, { ...good, amount: "1.234" });
  report("3 decimal places", r.status, 400, r.json);

  r = await post(admin, { ...good, amount: "-5" });
  report("negative amount", r.status, 400, r.json);

  r = await post(admin, { ...good, dueDate: addDays(today(), -5) });
  report("due before issue", r.status, 400, r.json);

  r = await post(admin, { ...good, customerId: 999 });
  report("unknown customer", r.status, 400, r.json);

  r = await post(admin, good);
  report("valid invoice", r.status, 201, r.json);

  r = await post(admin, good);
  report("duplicate number", r.status, 409, r.json);

  const list = await fetch(`${BASE}/api/invoices`, { headers: { Cookie: admin } });
  const data = (await list.json()) as { invoices: { invoiceNumber: string }[] };
  const found = data.invoices.some((i) => i.invoiceNumber === "INV-9001");
  if (!found) failures++;
  console.log(`${found ? "PASS" : "FAIL"}  new invoice appears in the list (${data.invoices.length} total)`);

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});