"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fieldErrors, makeInvoiceSchema } from "@/lib/validation";

type Customer = { id: number; name: string };
type Values = {
  invoiceNumber: string;
  customerId: string;
  issueDate: string;
  dueDate: string;
  amount: string;
  description: string;
};
type Errors = Record<string, string>;

// Same schema the API uses, so client and server messages match.
function validate(v: Values): Errors {
  const r = makeInvoiceSchema().safeParse(v);
  return r.success ? {} : fieldErrors(r.error);
}

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default function InvoiceForm({
  customers,
  defaults,
}: {
  customers: Customer[];
  defaults: { invoiceNumber: string; issueDate: string; dueDate: string };
}) {
  const router = useRouter();
  const [values, setValues] = useState<Values>({
    invoiceNumber: defaults.invoiceNumber,
    customerId: "",
    issueDate: defaults.issueDate,
    dueDate: defaults.dueDate,
    amount: "",
    description: "",
  });
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  // Always derived from the current values, so it cannot go stale.
  const errors: Errors = { ...serverErrors, ...(submitted ? validate(values) : {}) };

  function update(field: keyof Values, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    // Editing a field clears the server's complaint about that field.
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
    setServerErrors({});

    if (Object.keys(validate(values)).length > 0) return; // blocked in the browser, nothing is sent

    let navigated = false;
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 201) {
        navigated = true;
        router.push(`/?created=${encodeURIComponent(values.invoiceNumber.trim())}`);
        router.refresh();
        return;
      }
      if (data.fields) setServerErrors(data.fields); // 400 and 409 field messages from the server
      else if (res.status === 401) setFormError("Your session expired. Please sign in again.");
      else if (res.status === 403) setFormError("Only administrators can create invoices.");
      else setFormError(data.error ?? "Something went wrong. Please try again.");
    } catch {
      setFormError("Could not reach the server.");
    } finally {
      if (!navigated) setBusy(false);
    }
  }

  const input = (field: keyof Values) =>
    `mt-1 w-full rounded border px-3 py-2 ${errors[field] ? "border-red-500" : "border-slate-300"}`;
  const aria = (field: keyof Values) => ({
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-lg border bg-white p-6">
      <Field id="invoiceNumber" label="Invoice number" error={errors.invoiceNumber} hint="Format INV-0001. A suggestion is filled in.">
        <input
          id="invoiceNumber"
          type="text"
          value={values.invoiceNumber}
          onChange={(e) => update("invoiceNumber", e.target.value)}
          className={input("invoiceNumber")}
          {...aria("invoiceNumber")}
        />
      </Field>

      <Field id="customerId" label="Customer" error={errors.customerId}>
        <select
          id="customerId"
          value={values.customerId}
          onChange={(e) => update("customerId", e.target.value)}
          className={input("customerId")}
          {...aria("customerId")}
        >
          <option value="">Select a customer...</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="issueDate" label="Issue date" error={errors.issueDate}>
          <input
            id="issueDate"
            type="date"
            value={values.issueDate}
            onChange={(e) => update("issueDate", e.target.value)}
            className={input("issueDate")}
            {...aria("issueDate")}
          />
        </Field>
        <Field id="dueDate" label="Due date" error={errors.dueDate}>
          <input
            id="dueDate"
            type="date"
            value={values.dueDate}
            onChange={(e) => update("dueDate", e.target.value)}
            className={input("dueDate")}
            {...aria("dueDate")}
          />
        </Field>
      </div>

      <Field id="amount" label="Amount" error={errors.amount} hint="Up to 2 decimal places, for example 1250.50">
        <input
          id="amount"
          type="text"
          inputMode="decimal"
          value={values.amount}
          onChange={(e) => update("amount", e.target.value)}
          className={input("amount")}
          placeholder="0.00"
          {...aria("amount")}
        />
      </Field>

      <Field id="description" label="Description (optional)" error={errors.description}>
        <textarea
          id="description"
          rows={3}
          value={values.description}
          onChange={(e) => update("description", e.target.value)}
          className={input("description")}
          {...aria("description")}
        />
      </Field>

      {formError && (
        <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {formError}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
        >
          {busy ? "Saving..." : "Save invoice"}
        </button>
        <Link href="/" className="text-sm text-slate-600 hover:underline">
          Cancel
        </Link>
      </div>
    </form>
  );
}