# Implementation Notes: Invoice Register (FS-020)

## 1. Problem and scope

The project asks for a standalone prototype for a fictional client that records invoices and shows outstanding balances, with a usable screen, a core business operation, persistent synthetic records, input validation on both sides and restricted access where roles exist.

The "show outstanding balances" was treated as requiring payments, because a balance only means something once money can be received. The scope is therefore two operations: **record an invoice** and **record a payment**. Everything else, such as editing, deleting, exports and user management, is out of scope on purpose, so the narrow workflow could be finished and tested properly.

## 2. Approach and tools

| Tool | Reason |
|---|---|
| Next.js (App Router) + TypeScript | One project serves the interface and the API, with one command to run it |
| SQLite (`better-sqlite3`) | Local file, no setup, synchronous and transactional |
| zod | A single schema file shared by browser and server, so the rules cannot drift apart |
| bcryptjs + jose | Hashed passwords and a signed session cookie without any external service |
| Tailwind CSS | Fast, consistent styling |
| Vitest and `tsx` scripts | Unit tests, database-backed tests and HTTP-level checks |

Work followed the plan: design and seed data first, then the interface, API and persistence for the main path, then testing, defect fixing and documentation. Features were built as small branches, each merged only after its own checks passed.

## 3. Architecture

Browser (React pages and forms) calls the route handlers under `/api`. Each handler runs the same four steps in order: **authorise the role, parse the body, validate, then read or write**. All SQL lives in one file (`queries.ts`) and uses parameterised statements. SQLite stores the data in a local file.

## 4. Data model

Four tables: `users` (with a role of admin or viewer), `customers`, `invoices` and `payments`.

Key decisions:
- **Money is stored as integer cents.** This avoids floating point errors such as 0.1 + 0.2.
- **Balances are never stored.** Outstanding is computed from the payments on every read, so it cannot become inconsistent. The same applies to status.
- The database enforces its own rules (positive amounts, due date not before issue date, unique invoice number, foreign keys), so bad data is rejected even if application code has a bug.

## 5. Key features

- Dashboard with totals (outstanding, invoiced, paid, overdue), status filters, and a table of invoices.
- Invoice form with live inline errors, a customer dropdown and a suggested next invoice number.
- Invoice detail page with the payment history and a payment form with a "pay in full" shortcut.
- Customers view showing each customer's totals, linking to a filtered invoice list. The customer totals add up to the dashboard total.
- Empty states, a custom 404 page and an error page.

## 6. Validation

One schema file defines every rule. The browser uses it for immediate feedback, and the server uses it again for every request, because the browser cannot be trusted. Amounts are converted to cents on the server, never taken from the client.

The most important rule is that a payment cannot exceed the outstanding balance. This is checked **inside a database transaction** that also inserts the payment, so two payments submitted together cannot push the total past the invoice amount.

## 7. Access control

Two roles: admin (create invoices, record payments) and viewer (read-only). The interface hides the controls a viewer cannot use, but the real enforcement is in the API: a viewer who calls a write endpoint directly receives 403, and an anonymous caller receives 401. Pages redirect anonymous users to the login page, and viewers who open the create page are sent back to the dashboard.

## 8. Testing

- **Unit tests** cover the validation rules (valid, invalid and boundary cases) and the status calculation, including the due-today boundary.
- **Database-backed tests** run against a temporary SQLite file and cover creating invoices, constraint violations, partial and full payments, rejected overpayments, status changes and the customer totals.
- **HTTP check scripts** call the running server and verify status codes for anonymous users, viewers and admins, plus invalid input.
- A **manual test matrix** covers the acceptance checks: record an invoice, balances shown, refresh and restart keep the data, invalid input rejected, empty state, roles, and a fresh-clone run following only the README.

## 9. Problems found and fixed during development

- A mismatch between a column named `invoice_id` in the schema and the `invoiceNumber` field used in code caused validation messages to appear on the wrong field. Fixed by renaming consistently and rebuilding the database.
- The form's error state could go stale. Fixed by deriving errors from the current values on every render instead of storing them.
- A date helper rejected every valid date. The unit tests caught it before it reached the interface.

## 10. Limitations and next steps

Not included: editing or voiding invoices, adding customers and users through the interface, pagination, export, rate limiting on login and production hosting configuration. With more time, an audit trail for changes, a void function that keeps history, and end-to-end browser tests could be added.
