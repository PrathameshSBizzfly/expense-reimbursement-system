# ExpenseFlow – Expense Reimbursement System

A full-stack expense reimbursement application. **Employees** submit expense claims (with optional receipts), **managers** approve or reject the claims assigned to them, and **admins** manage users and see everything.

| Layer    | Technology |
| -------- | ---------- |
| Frontend | React 19, Vite, JavaScript (JSX), Tailwind CSS 4, React Router, Axios, Context API, Lucide icons |
| Backend  | Node.js, Express 5, JWT, bcrypt, Multer, Zod (validation), Helmet, express-rate-limit |
| Database | PostgreSQL + Prisma ORM |
| Tests    | Vitest, Supertest (API), React Testing Library (UI) |

---

## 1. Prerequisites

- **Node.js 20+** (developed with Node 22)
- **PostgreSQL 14+** running locally (developed with PostgreSQL 18)
- The password of your local `postgres` database user

## 2. Setup (first time)

```bash
# 1. Backend dependencies
cd backend
npm install

# 2. Configure the backend
#    backend/.env already exists. Open it and replace YOUR_POSTGRES_PASSWORD
#    in DATABASE_URL with your real PostgreSQL password.
#    (If .env is missing: copy .env.example to .env and set JWT_SECRET to a long random string.)

# 3. Create the database tables and load development data
npx prisma migrate dev      # creates the "expense_reimbursement" DB, applies migrations, runs the seed

# 4. Frontend dependencies
cd ../frontend
npm install
```

> `prisma migrate dev` creates the database automatically if it doesn't exist, and runs the seed script.
> To seed again later: `cd backend && npm run db:seed` (safe to run repeatedly).

## 3. Run the app

Use two terminals:

```bash
# Terminal 1 – API on http://localhost:5000
cd backend
npm run dev

# Terminal 2 – web app on http://localhost:5173
cd frontend
npm run dev
```

Open **http://localhost:5173**.

## 4. Development login credentials

> ⚠️ These accounts are created by `prisma/seed.js` **for local development only**. Never use them in production.

All accounts use the password **`Password@123`**.

| Role     | Email                     | Reports to    |
| -------- | ------------------------- | ------------- |
| Admin    | `admin@expense.local`     | –             |
| Manager  | `manager1@expense.local`  | –             |
| Manager  | `manager2@expense.local`  | –             |
| Employee | `employee1@expense.local` | Priya Sharma (manager1)  |
| Employee | `employee2@expense.local` | Priya Sharma (manager1)  |
| Employee | `employee3@expense.local` | Amit Patel (manager2) |

The seed also adds six sample claims (pending, approved and rejected) so the dashboards are not empty.

## 5. Run the tests

```bash
cd backend && npm test     # 83 API tests (auth, employee, manager, admin, receipts)
cd frontend && npm test     # 21 UI tests (login, claim form, add-user form, protected routes, components)
```

The API tests use a **separate database** named `<your db>_test` (e.g. `expense_reimbursement_test`), created automatically, so your development data is never touched. Set `TEST_DATABASE_URL` in `backend/.env` to use a different one. The test runner refuses to run against any database whose name doesn't end in `_test`.

---

## 6. Features by role

**Employee**
- Dashboard with totals (submitted, approved, pending, rejected) and recent claims
- Submit a claim: amount, date, category, description and an optional receipt (JPG/PNG/WEBP/PDF, max 5 MB)
- "My claims" list with status filter and pagination
- Claim details with receipt preview/download and the manager's decision and note
- Edit a claim **only while it is still `SUBMITTED`**. Once reviewed, it is locked.

**Manager**
- Dashboard for the claims assigned to them, plus team size
- Pending review queue (search by employee/description)
- Review page: full claim details, receipt preview/download, optional note, Approve/Reject with confirmation
- Review history of everything they have decided

**Admin**
- Organisation-wide dashboard (claim totals + user counts by role)
- User management: list/search/filter, create, edit (name, email, role, manager, password reset), delete
- All claims across the company, with status filter and search, and claim details

## 7. Business rules (all enforced on the server)

- Each employee is assigned to one manager. A new claim is automatically assigned to the employee's **current** manager (read from the database, never from the request).
- Only the assigned manager can approve or reject a claim. Nobody can review their own claim.
- A claim can be decided **once**. Duplicate or simultaneous decisions get `409 Conflict`. The status update and the `Review` record are written in one database transaction, and `Review.claimId` is `UNIQUE` as a second safety net.
- Employees cannot edit a claim after a decision. The update itself is conditional on `status = SUBMITTED`, so a decision landing at the same moment can't be overwritten.
- When an admin moves an employee to a different manager, that employee's *pending* claims move to the new manager too (in the same transaction). Decided claims keep their original reviewer.
- Admins can't change their own role or delete themselves. Users with claims, reviews or team members can't be deleted (to keep history intact). A manager can't be demoted while they still have employees or pending claims.

## 8. Security

| Concern | Implementation |
| ------- | -------------- |
| Passwords | bcrypt hashing (12 rounds). The hash is never returned by any endpoint (explicit `select` of safe fields). |
| Login | Same error message and similar timing for unknown email vs wrong password. Rate limited to 10 failed attempts per 15 minutes per IP. |
| Session | JWT (HS256, 8h) stored in an **httpOnly, SameSite=Strict** cookie, so it isn't readable by JavaScript (XSS) and isn't sent cross-site (CSRF). `Authorization: Bearer` is also accepted for API clients. |
| Authorization | `authenticate` loads the user **from the database** on every request, so a role change takes effect immediately and a forged role in a token is ignored. `authorize(...roles)` guards each route group. Ownership/assignment checks live in the services. |
| Validation | Zod schemas for every body, query and route parameter. Text is trimmed and control characters stripped. Unknown fields (e.g. `employeeId`, `status`) are ignored. |
| Uploads | MIME allow-list + **file signature (magic bytes) check**, 5 MB limit, one file, random UUID filenames, files stored outside any static folder, orphaned files deleted when a request fails. |
| Receipt access | Only through `GET /api/claims/:id/receipt`, which checks owner / assigned manager / admin. Stored names are passed through `path.basename` and confined to the uploads directory (no path traversal). The server file path is never sent to the client. |
| HTTP | Helmet security headers, CORS limited to `CLIENT_ORIGIN` with credentials, `x-powered-by` disabled, 100 KB JSON body limit. |
| Errors | One central error handler. Unexpected errors are logged server-side and returned as a generic message, with no stack traces or SQL. |
| Config | All secrets in `backend/.env` (git-ignored). The frontend contains no secrets. |

## 9. API reference

All responses use one shape:
`{ "success": true, "message"?: "...", "data": ... }` or `{ "success": false, "error": { "message": "...", "details"?: [{ "field", "message" }] } }`.
List endpoints accept `?page=1&pageSize=10` (max 100) and return `{ items, pagination: { page, pageSize, total, totalPages } }`.

| Method | Endpoint | Role | Description |
| ------ | -------- | ---- | ----------- |
| POST | `/api/auth/login` | public | Log in (sets cookie), returns user |
| POST | `/api/auth/logout` | any | Clear the session cookie |
| GET | `/api/auth/me` | any | Current user |
| GET | `/api/admin/dashboard` | Admin | Summary totals + user counts |
| GET | `/api/admin/users` | Admin | List users (`role`, `search`) |
| POST | `/api/admin/users` | Admin | Create user |
| GET | `/api/admin/users/:id` | Admin | Get one user |
| PUT | `/api/admin/users/:id` | Admin | Update user (name, email, role, managerId, password) |
| DELETE | `/api/admin/users/:id` | Admin | Delete user (if it has no related records) |
| GET | `/api/admin/claims` | Admin | All claims (`status`, `search`) |
| POST | `/api/claims` | Employee | Submit claim (`multipart/form-data`, optional `receipt` file) |
| GET | `/api/claims/my` | Employee | Own claims (`status`) |
| PUT | `/api/claims/:id` | Employee | Edit own claim while `SUBMITTED` |
| GET | `/api/claims/:id` | Owner / assigned manager / Admin | Claim details |
| GET | `/api/claims/:id/receipt` | Owner / assigned manager / Admin | Receipt file (`?download=1` to download) |
| GET | `/api/employee/dashboard` | Employee | Own summary + recent claims |
| GET | `/api/manager/dashboard` | Manager | Summary of assigned claims + pending list |
| GET | `/api/manager/claims` | Manager | Assigned claims (`status=SUBMITTED` = pending queue, `search`) |
| GET | `/api/manager/claims/:id` | Manager | Assigned claim details |
| PATCH | `/api/manager/claims/:id/approve` | Manager | Approve (`{ note? }`) |
| PATCH | `/api/manager/claims/:id/reject` | Manager | Reject (`{ note? }`) |
| GET | `/api/manager/history` | Manager | Claims this manager has reviewed |

Status codes: `200/201` success, `400` validation, `401` not logged in / bad token, `403` not allowed, `404` not found, `409` conflict (already reviewed, duplicate email…), `429` too many login attempts, `500` unexpected.

## 10. Database design

```
User (id, name, email UNIQUE, password, role, managerId?, createdAt, updatedAt)
 ├─ manager    → User      (self-relation: an employee reports to one manager)
 ├─ claims     → ExpenseClaim[]  (as employee)
 ├─ assignedClaims → ExpenseClaim[] (as reviewing manager)
 └─ reviews    → Review[]

ExpenseClaim (id, employeeId, managerId, amount DECIMAL(12,2), category, date DATE,
              description, status, receiptPath?, receiptOriginalName?, receiptMimeType?,
              createdAt, updatedAt)
 └─ review → Review? (one-to-one)

Review (id, claimId UNIQUE, reviewerId, decision, note?, timestamp)
```

- Enums: `Role` (ADMIN, EMPLOYEE, MANAGER), `ClaimStatus` (SUBMITTED, APPROVED, REJECTED), `ReviewDecision`, `ExpenseCategory`.
- Money is stored as `DECIMAL(12,2)`, not floating point.
- Indexes: `User(managerId)`, `User(role)`, `ExpenseClaim(employeeId, createdAt)`, `ExpenseClaim(managerId, status)`, `ExpenseClaim(status)`, `Review(reviewerId, timestamp)`.
- Foreign keys use `ON DELETE RESTRICT`, so history can't be orphaned.
- Receipt **files** live in `backend/uploads/`. Only the generated file name is stored in the database.

## 11. Project structure

```
expense/
├── frontend/                    React + Vite frontend
│   ├── src/
│   │   ├── components/          Reusable UI (ui.jsx, ClaimsTable, StatCards, ReceiptViewer, …)
│   │   ├── context/             AuthContext (session), ToastContext (notifications)
│   │   ├── hooks/               useApi (loading / error / data for API calls)
│   │   ├── layouts/             AppLayout (sidebar + top bar)
│   │   ├── pages/               admin/, employee/, manager/, shared/, LoginPage
│   │   ├── services/            Axios instance + one function per API endpoint
│   │   ├── utils/               Formatting helpers (currency, dates, labels)
│   │   ├── test/                React Testing Library tests
│   │   ├── App.jsx              Routes (protected by role)
│   │   └── main.jsx
│   └── vite.config.js           Dev server + /api proxy to :5000 + test config
├── backend/                     Express API
│   ├── prisma/
│   │   ├── schema.prisma        Data model
│   │   ├── migrations/          SQL migrations
│   │   └── seed.js              Development data
│   ├── src/
│   │   ├── config/              env.js (validated config), prisma.js
│   │   ├── controllers/         HTTP layer (read request → call service → send response)
│   │   ├── middleware/          auth, validate, upload, rate limit, error handler
│   │   ├── routes/              Route table with role guards
│   │   ├── services/            Business logic and permission checks
│   │   ├── validators/          Zod schemas
│   │   ├── utils/               ApiError, response helper, serializers, pagination
│   │   ├── app.js               Express app (exported for tests)
│   │   └── server.js            Starts the HTTP server
│   ├── tests/                   Vitest + Supertest API tests
│   └── uploads/                 Receipt files (git-ignored)
├── .gitignore
└── README.md
```

## 12. Technical decisions

- **httpOnly cookie instead of localStorage for the JWT.** JavaScript (and therefore any XSS) can't read it. The Vite dev server proxies `/api` to the backend, so the browser sees one origin and the cookie just works.
- **Role is read from the database on every request**, not trusted from the token. Demoting a user takes effect immediately.
- **Services hold the permission logic**, so every rule ("only the assigned manager", "not after a decision") lives in one place and is covered by tests.
- **Conditional updates + transactions** (`updateMany … where status = 'SUBMITTED'`) make double-approvals and edit-vs-review races impossible, not just unlikely.
- **Prisma 6** is used (not 7) because it works with plain JavaScript without extra adapter/config setup.
- **Express 5** forwards errors from `async` handlers to the error middleware automatically, so no try/catch wrappers are needed in controllers.
- Currency is Indian Rupees (₹) with Indian digit grouping (₹1,23,456.50). Set `VITE_CURRENCY` (any ISO code, e.g. `USD`) in `frontend/.env` to change it.

## 13. Useful commands

| Where | Command | What it does |
| ----- | ------- | ------------ |
| backend | `npm run dev` | API with auto-reload |
| backend | `npm start` | API without auto-reload |
| backend | `npm test` | API test suite |
| backend | `npm run db:migrate` | Create/apply migrations after editing `schema.prisma` |
| backend | `npm run db:seed` | Re-run the seed (idempotent) |
| backend | `npm run db:reset` | **Deletes all data**, re-applies migrations and seeds |
| backend | `npm run db:studio` | Browse the database in Prisma Studio |
| frontend | `npm run dev` | Frontend dev server |
| frontend | `npm run build` | Production build into `frontend/dist` |
| frontend | `npm test` | UI test suite |

## 14. Troubleshooting

- **`P1000: Authentication failed`.** The password in `DATABASE_URL` (backend/.env) is wrong.
- **`P1001: Can't reach database server`.** PostgreSQL isn't running. On Windows, start the `postgresql-x64-18` service (Services app).
- **"Cannot reach the server. Is the backend running?"** Start the API (`cd backend && npm run dev`).
- **"Too many login attempts".** Wait 15 minutes or restart the API (the limiter is in memory).
- **Port already in use.** Change `PORT` in `backend/.env` (and the proxy target in `frontend/vite.config.js`), or stop the other process.
