"use client";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { fieldErrors, makePaymentSchema } from "@/lib/validation";
import { centsToInput, formatMoney } from "@/lib/money";

type Values = { amount: string; paidDate: string; note: string };
type Errors = Record<string, string>;

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default function PaymentForm({
  invoiceId,
  outstandingCents,
  issueDate,
  defaultDate,
}: {
  invoiceId: number;
  outstandingCents: number;
  issueDate: string;
  defaultDate: string;
}) {
  const router = useRouter();
  const empty: Values = { amount: "", paidDate: defaultDate, note: "" };
  const [values, setValues] = useState<Values>(empty);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  function validate(v: Values): Errors {
    const r = makePaymentSchema({ outstandingCents, issueDate }).safeParse(v);
    return r.success ? {} : fieldErrors(r.error);
  }

  // Derived on every render from the current values: it cannot go stale.
  const clientErrors = validate(values);
  const errors: Errors = {};
  for (const f of Object.keys(clientErrors)) {
    if (submitted || touched[f]) errors[f] = clientErrors[f];
  }
  for (const f of Object.keys(serverErrors)) {
    if (!errors[f]) errors[f] = serverErrors[f];
  }

  function update(field: keyof Values, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setSuccess("");
    setServerErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setSubmitted(true);
    setFormError("");
    setSuccess("");
    setServerErrors({});
    if (Object.keys(validate(values)).length > 0) return; // blocked in the browser, nothing is sent

    setBusy(true);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 201) {
        setValues(empty);
        setTouched({});
        setSubmitted(false);
        setSuccess("Payment recorded.");
        router.refresh(); // reload balances and history from the database
        return;
      }
      if (data.fields) setServerErrors(data.fields);
      else if (res.status === 401) setFormError("Your session expired. Please sign in again.");
      else if (res.status === 403) setFormError("Only administrators can record payments.");
      else setFormError(data.error ?? "Something went wrong. Please try again.");
    } catch {
      setFormError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  const input = (f: keyof Values) =>
    `mt-1 w-full rounded border px-3 py-2 ${errors[f] ? "border-red-500" : "border-slate-300"}`;
  const aria = (f: keyof Values) => ({
    "aria-invalid": errors[f] ? true : undefined,
    "aria-describedby": errors[f] ? `${f}-error` : undefined,
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-lg border bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold">Record a payment</h2>
        <p className="text-sm text-slate-500">Outstanding balance: {formatMoney(outstandingCents)}</p>
      </div>

      <Field id="amount" label="Amount" error={errors.amount}>
        <div className="flex gap-2">
          <input
            id="amount"
            type="text"
            inputMode="decimal"
            value={values.amount}
            onChange={(e) => update("amount", e.target.value)}
            onBlur={() => setTouched((p) => ({ ...p, amount: true }))}
            className={input("amount")}
            placeholder="0.00"
            {...aria("amount")}
          />
          <button
            type="button"
            onClick={() => update("amount", centsToInput(outstandingCents))}
            className="mt-1 whitespace-nowrap rounded border px-3 text-sm"
          >
            Pay in full
          </button>
        </div>
      </Field>

      <Field id="paidDate" label="Payment date" error={errors.paidDate}>
        <input
          id="paidDate"
          type="date"
          value={values.paidDate}
          onChange={(e) => update("paidDate", e.target.value)}
          onBlur={() => setTouched((p) => ({ ...p, paidDate: true }))}
          className={input("paidDate")}
          {...aria("paidDate")}
        />
      </Field>

      <Field id="note" label="Note (optional)" error={errors.note}>
        <input
          id="note"
          type="text"
          value={values.note}
          onChange={(e) => update("note", e.target.value)}
          onBlur={() => setTouched((p) => ({ ...p, note: true }))}
          className={input("note")}
          {...aria("note")}
        />
      </Field>

      {formError && (
        <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {formError}
        </p>
      )}
      {success && (
        <p role="status" className="rounded border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          {success}
        </p>
      )}

      <button type="submit" disabled={busy} className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50">
        {busy ? "Saving..." : "Record payment"}
      </button>
    </form>
  );
}