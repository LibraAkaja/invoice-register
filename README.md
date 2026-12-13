# Invoice Register

A standalone prototype for a **fictional** client, Lumen Textiles Pvt Ltd. It records invoices and payments and shows the outstanding balance per invoice, per customer and overall.

All names, emails and amounts are invented. There is no real company integration, no real credentials and no personal data.

**Live demo:** https://invoice-register.onrender.com (free hosting: the first load takes about a minute and the data resets when the server restarts. Sign in with the demo accounts below.)

## Screenshots

| Dashboard with balances | Validation errors on the new invoice form |
|---|---|
| ![Dashboard](docs/dashboard.png) | ![Validation](docs/validation.png) |

| Invoice detail and payments | Customers view |
|---|---|
| ![Detail](docs/detail.png) | ![Customers](docs/customers.png) |

## Features

- Record invoices (invoice number, customer, issue date, due date, amount, description).
- Record payments against an invoice, including partial payments.
- Outstanding balance per invoice, per customer and for the whole register.
- Status computed from the data: Unpaid, Partially paid, Paid, Overdue.
- Filter invoices by status and by customer.
- Two roles: **admin** (create invoices, record payments) and **viewer** (read-only).
- Validation in the browser and again on the server, using one shared schema.
- Data persists in a local SQLite file.
- Friendly empty states, 404 page and error page.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) with TypeScript |
| API | Next.js route handlers under `/api` |
| Database | SQLite through `better-sqlite3` |
| Validation | `zod`, one schema file shared by client and server |
| Auth | `bcryptjs` password hashes, signed JWT (`jose`) in an httpOnly cookie |
| Styling | Tailwind CSS |
| Tests | Vitest, plus HTTP check scripts run with `tsx` |

## Quick start

Requirements: Node.js 20 or newer, npm, Git.

```bash
git clone https://github.com/LibraAkaja/invoice-register.git
cd invoice-register
npm install
```

Create your environment file from the example.

Windows (PowerShell or Command Prompt):
```
copy .env.example .env.local
```
macOS or Linux:
```
cp .env.example .env.local
```

Then load the demo data and start the app:

```bash
npm run db:seed
npm run dev
```

Open http://localhost:3000 and sign in.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@example.com | Demo@12345 |
| Viewer | viewer@example.com | Demo@12345 |

These are throwaway demo credentials for fictional data. The `JWT_SECRET` in `.env.example` is a placeholder and should be replaced with your own long random string for anything beyond a local demo.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run db:seed` | Wipe and reload the demo data (safe to run repeatedly) |
| `npm run db:reset` | Same as `db:seed` |
| `npm run db:empty` | Delete all invoices and payments, keeping users and customers (to see the empty state) |
| `npm test` | Unit and database-backed tests (Vitest, uses a temporary database) |
| `npm run api:check` | HTTP checks for creating invoices (needs the dev server running) |
| `npm run api:payments` | HTTP checks for recording payments (needs the dev server running) |
| `npm run api:roles` | HTTP checks for roles and page access (needs the dev server running) |
| `npm run verify:api` | Runs the three HTTP check scripts in order |

Run `npm run db:seed` before `npm run verify:api`, because the checks create a test invoice.

## How balances work

- All money is stored as **integer cents**, never floating point.
- The balance is never stored. Outstanding = invoice amount minus the sum of its payments, computed on every read.
- Status: **Paid** when the balance is zero. **Overdue** when a balance remains and the due date is before today. **Partially paid** when something has been paid and it is not overdue. **Unpaid** otherwise. An invoice due today is not overdue.

## Validation rules

Invoice:
- Number: `INV-` followed by 4 to 6 digits, unique.
- Customer must exist.
- Issue date: a real date, at most 30 days in the future.
- Due date: a real date, not before the issue date, within 365 days of it.
- Amount: greater than 0, at most 2 decimal places, at most 10,000,000.00.
- Description: optional, up to 200 characters.

Payment:
- Amount: greater than 0, at most 2 decimal places, **not more than the outstanding balance**.
- Date: a real date, not before the invoice was issued, not in the future.
- Note: optional, up to 100 characters.
- A fully paid invoice accepts no further payments.

The browser runs the same schema for instant feedback. The server validates again and never trusts the browser. The database adds its own constraints as a last line of defence.

## API

All endpoints return JSON. Errors use the shape `{ "error": "...", "fields": { "fieldName": "message" } }`.

| Method | Path | Role | Success | Errors |
|---|---|---|---|---|
| POST | `/api/auth/login` | public | 200, sets cookie | 400, 401 |
| POST | `/api/auth/logout` | any | 200 | none |
| GET | `/api/invoices` (`?status=`, `?customer=`, `?q=`) | admin, viewer | 200 | 400, 401 |
| POST | `/api/invoices` | admin | 201 | 400, 401, 403, 409 duplicate number |
| GET | `/api/invoices/:id` | admin, viewer | 200 with payments | 401, 404 |
| POST | `/api/invoices/:id/payments` | admin | 201 | 400, 401, 403, 404 |
| GET | `/api/customers` | admin, viewer | 200 with totals | 401 |
| GET | `/api/summary` | admin, viewer | 200 | 401 |

Roles are enforced in the API, not only in the interface. A viewer who calls a write endpoint directly receives 403.

## Project structure

```
src/
  app/            pages (dashboard, login, invoices, customers) and API route handlers
  components/     InvoiceTable, InvoiceForm, PaymentForm, StatusBadge, Header, EmptyState
  lib/
    db.ts         SQLite connection and schema
    queries.ts    all SQL in one place
    validation.ts shared zod schemas
    balances.ts   status calculation
    auth.ts       session token and role guard
    money.ts      cents parsing and formatting
    dates.ts      date helpers
scripts/          seed, reset, empty and HTTP check scripts
tests/            Vitest tests
data/             SQLite file (created automatically, not committed)
docs/             screenshots
```

## Security notes

- Passwords are stored as bcrypt hashes.
- The session is a signed JWT in an httpOnly, SameSite=Lax cookie that expires after 8 hours.
- Every SQL statement is parameterised.
- Login failures use one generic message, so the response does not reveal whether an email exists.
- `.env.local` and the database file are excluded from Git.

## Known limitations

This is a prototype built within three days, so it deliberately leaves out:

- Editing or deleting invoices and payments.
- Adding customers or users through the interface (they come from the seed script).
- Pagination, PDF export, email, multiple currencies.
- Rate limiting on login, CSRF tokens beyond SameSite cookies, and HTTPS configuration.

## Troubleshooting

- **`npm install` prints ESLint peer dependency warnings.** They come from `eslint-config-next` and do not affect the app, the build or the tests. Do not run `npm audit fix --force`.
- **Login fails with a `JWT_SECRET` error.** Make sure `.env.local` exists and `JWT_SECRET` is at least 16 characters, then restart the dev server.
- **`better-sqlite3` fails to install.** It needs a prebuilt binary or a C++ build toolchain. Use a current Node LTS release.
- **Want a clean slate.** Delete the `data` folder contents and run `npm run db:seed`.
