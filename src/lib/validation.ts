import {z} from "zod";
import { addDays, isRealDate, today } from "./dates";
import { formatMoney, toCents } from "./money";

export const MAX_AMOUNT_CENTS = 1_000_000_000; //10,000,000.00

export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for(const issue of err.issues) {
    const key = String(issue.path[0] ?? "form");
    if(!out[key]) out[key] = issue.message;
  }
  return out;
}

export const loginSchema = z.object({
  email: z.string().trim().min(1,"Email is required").pipe(z.email("Enter a valid email")),
  password: z.string().min(1, "Password is required"),
});

const AMOUNT_FORMAT_MSG = "Amount must be a positive number with at most 2 decimals";

function amountField(maxCents: number, maxMessage: string) {
  return z
      .union([z.string(), z.number()], {error: "Amount is required"})
      .refine((v) => String(v).trim() !== "", "Amount is required")
      .refine((v) => toCents(v) !== null, AMOUNT_FORMAT_MSG)
      .refine((v) => {
        const c = toCents(v);
        return c === null || c > 0;
      }, "Amount must be greater than 0")
      .refine((v) => {
        const c = toCents(v);
        return c === null || c <= maxCents;
      }, maxMessage);
}

function dateField(label: string) {
  return z
      .string({error: `${label} is required`})
      .trim()
      .min(1, `${label} is required`)
      .refine(isRealDate, `${label} must be a real date (YYYY-MM-DD)`);
}

export function makeInvoiceSchema(todayStr: string = today()) {
  return z  
      .object({
        invoiceNumber: z
            .string({error: "Invoice number is required"})
            .trim()
            .min(1, "Invoice number is required")
            .regex(/^INV-\d{4,6}$/, "Use the format INV-0001 (INV- plus 4 to 6 digits)"),
        customerId: z.coerce
            .number({error: "Select a customer"})
            .int("Select a customer")
            .positive("Select a customer"),
        issueDate: dateField("Issue date").refine(
          (d) => !isRealDate(d) || d <= addDays(todayStr, 30),
          "Issue date cannot be more than 30 days in the future"
        ),
        dueDate: dateField("Due date"),
        amount: amountField(MAX_AMOUNT_CENTS, "Amount cannot exceed 10,000,000.00"),
        description: z.string().trim().max(200, "Description must be 200 characters or less").nullish(),    
      })
      .refine(
        (d) => !isRealDate(d.issueDate) || !isRealDate(d.dueDate) || d.dueDate >= d.issueDate,
        { error: "Due date cannot be before the issue date", path: ["dueDate"] }
      )
      .refine(
        (d) => !isRealDate(d.issueDate) || !isRealDate(d.dueDate) || d.dueDate <= addDays(d.issueDate, 365),
        { error: "Due date must be within 365 days of the issue date", path: ["dueDate"] }
      )
      .transform((d) => ({ ...d, amountCents: toCents(d.amount) as number }));
}

export type InvoiceInput = z.infer<ReturnType<typeof makeInvoiceSchema>>;

export function makePaymentSchema(ctx: {
  outstandingCents: number;
  issueDate: string;
  todayStr?: string;
}) {
  const todayStr = ctx.todayStr ?? today();
  const overMsg = ctx.outstandingCents <= 0 ? "This invoice is already fully paid" : `Payment cannot exceed the outstanding balance of ${formatMoney(ctx.outstandingCents)}`;
  
  return z
      .object({
        amount: amountField(Math.max(ctx.outstandingCents, 0), overMsg),
        paidDate: dateField("Payment date")
          .refine(
            (d) => !isRealDate(d) || d >= ctx.issueDate,
            "Payment date cannot be before the invoice issue date"
          )
          .refine((d) => !isRealDate(d) || d <= todayStr, "Payment date cannot be in the future"),
          note: z.string().trim().max(100, "Note must be 100 characters or less").nullish(),
      })
      .transform((d) => ({ ...d, amountCents: toCents(d.amount) as number }));
}

export type PaymentInput = z.infer<ReturnType<typeof makePaymentSchema>>;
