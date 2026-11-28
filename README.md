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
cd backend && npm test     # 123 API tests (auth, employee, manager, admin, receipts, invitations, notifications)
cd frontend && npm test     # 40 UI tests (login, forms, invitations, notifications, protected routes, components)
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
- User management: list/search/filter, **invite by email** (the user sets their own password), edit (name, email, role, manager, password reset for active users), delete
- Invitations: pending / expired / failed / accepted, resend, SMTP status check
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
| POST | `/api/admin/users` | Admin | Create a **pending** account and email an invitation (no password) |
| GET | `/api/admin/users/:id` | Admin | Get one user |
| PUT | `/api/admin/users/:id` | Admin | Update user (name, email, role, managerId; password only for active users) |
| POST | `/api/admin/users/:id/resend-invitation` | Admin | New invitation token + email; previous links stop working |
| GET | `/api/admin/invitations` | Admin | Invitations (`status=pending\|expired\|failed\|accepted\|all`) |
| GET | `/api/admin/email/status` | Admin | Checks the SMTP connection (friendly message only) |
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
| GET | `/api/manager/team` | Manager | Employees assigned to this manager |
| POST | `/api/invitations/validate` | public (rate limited) | `{ token }` → name, email, role, expiry of a usable invitation |
| POST | `/api/invitations/accept` | public (rate limited) | `{ token, password, confirmPassword }` → activates the account |
| GET | `/api/notifications` | any | Own notifications (`status=all\|unread\|read`, `page`, `pageSize`) |
| GET | `/api/notifications/unread-count` | any | `{ count }` for the bell badge |
| PATCH | `/api/notifications/:id/read` | any (owner only) | Mark one as read |
| PATCH | `/api/notifications/mark-all-read` | any | Mark all own notifications as read |
| DELETE | `/api/notifications/:id` | any (owner only) | Delete one notification |

Status codes: `200/201` success, `400` validation, `401` not logged in / bad token, `403` not allowed, `404` not found, `409` conflict (already reviewed, duplicate email…), `429` too many login attempts, `500` unexpected.

## 10. Email invitations & notifications

### How it works

**Invitations**
1. An admin fills in *Invite a new user* (name, email, role, and the manager for employees) and clicks **Create Account & Send Invitation**.
2. The account is created as `PENDING` with **no password**. A random 256-bit token is generated and **only its SHA-256 hash** is stored (`Invitation.tokenHash`). The link expires after 24 hours and can be used once.
3. The email is sent through Gmail SMTP. If sending fails, the account stays `PENDING`, the admin sees an honest error message and an in-app warning, and can **Resend** from *Invitations* or the Users list. Resending creates a new token and disables the old link.
4. The user opens `/accept-invitation?token=…`, chooses a password (bcrypt-hashed) and the account becomes `ACTIVE`. Then they're sent to the login page. They are not logged in automatically.
5. Pending users can't log in, and the API rejects their tokens.

**Notifications.** Each event creates an in-app notification (PostgreSQL), and most also send an email:

| Event | Who is notified | In-app | Email |
|---|---|---|---|
| Claim submitted | The employee | Expense Claim Submitted | ✓ |
| Claim submitted | The employee's **current** manager | New Expense Claim to Review | ✓ |
| Claim edited (before review) | The assigned manager | Expense Claim Updated | – |
| Claim approved | The claim owner | Expense Claim Approved (amount + manager name) | ✓ |
| Claim rejected | The claim owner | Expense Claim Rejected (amount + reason) | ✓ |
| Employee created or reassigned | The (new) manager | New Employee Assigned | ✓ |
| Account activated | The user | Account Activated | ✓ (confirmation) |
| Account activated | Every active admin | New Employee / Manager / Admin Activated | ✓ |
| Invitation email failed | Every active admin | Invitation Email Failed | – (email is the broken part) |
| A queued email failed all retries | Every active admin | Email Delivery Failed | – |

Admins are **not** notified about ordinary claim submissions.

**Reliability**
- Notifications are created only **after** the database change commits. An email problem can never undo an approval.
- Notification emails go into the `EmailOutbox` table first. A background worker sends them and retries with back-off (1, 5, 15 and 60 minutes, up to 5 attempts). Each row is claimed atomically (`PENDING → SENDING`), so two workers never send the same email.
- Duplicate protection: `Notification (recipientId, eventKey)` and `EmailOutbox.dedupeKey` are unique, so replaying an event creates nothing new.
- Invitation emails are the one exception and are sent directly. Storing them in the outbox would put the raw token in the database, so a failed invitation is fixed with **Resend** instead.

### Gmail SMTP setup

1. Sign in to the Gmail account the app will send from. Open **Google Account → Security** and turn on **2-Step Verification**. App passwords only exist when it's on.
2. Go to **Google Account → Security → App passwords** (or https://myaccount.google.com/apppasswords). Create one named e.g. "ExpenseFlow" and copy the 16-character password.
3. Put it in `backend/.env`. Never use your normal Gmail password, and never commit `.env`:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER=yourcompanyemail@gmail.com
   SMTP_PASS=abcdefghijklmnop        # the App Password (spaces optional)
   FRONTEND_URL=http://localhost:5173
   ```
4. Restart the backend (`npm run dev`).
5. Verify:
   - The backend console prints `[email] SMTP connection OK`.
   - **Admin → Invitations** shows a green "Email service: Connected to the email server" banner, and *Check again* re-tests it.

| Variable | Default | Purpose |
|---|---|---|
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | `smtp.gmail.com` / `465` / `true` | Gmail SSL. For port 587 use `SMTP_SECURE=false`. |
| `SMTP_USER` / `SMTP_PASS` | – | Gmail address + App Password. Backend only, never sent to the browser. |
| `SMTP_FROM` | `"ExpenseFlow" <SMTP_USER>` | Optional From header |
| `FRONTEND_URL` | `http://localhost:5173` | Base URL for links in emails |
| `APP_NAME` | `ExpenseFlow` | Branding in emails |
| `SUPPORT_EMAIL` | – | Optional contact shown in email footers |
| `INVITATION_TTL_HOURS` | `24` | Invitation lifetime |
| `APP_TIMEZONE` | `Asia/Kolkata` | Time zone for dates in emails |
| `EMAIL_WORKER_INTERVAL_MS` / `EMAIL_MAX_ATTEMPTS` | `30000` / `5` | Retry worker settings |
| `INVITE_RATE_LIMIT_MAX` | `20` | Requests per 15 min per IP for invitation endpoints |

> **No Gmail yet?** While `SMTP_USER`/`SMTP_PASS` are empty, invitation emails fail and are shown as failed to the admin. In development (not production) the backend also prints the activation link in its console (`[invitation] DEV ONLY - activation link …`), so you can still test the whole flow.

### Try it

**Invitations**
1. Log in as `admin@expense.local` → **Users → Invite user**.
2. Enter a name and *your own* email, choose Employee and a manager, then click **Create Account & Send Invitation**.
3. Open the email and click **Accept Invitation**. Set a password; you're taken to the login page with your email filled in.
4. Log in as the new user. The admin's bell shows **New Employee Activated**.
5. Opening the same link again shows "already been used".
6. **Invitations → Resend** sends a new link, and the old one shows "replaced by a newer one".

**Notifications**
1. As the new employee, submit a claim. You get "Expense Claim Submitted", and the assigned manager's bell gets "New Expense Claim to Review".
2. As that manager, click the notification. It opens the review page. Approve or reject with a note.
3. As the employee, the bell shows "Expense Claim Approved" (or "Rejected" with the reason), and clicking it opens the claim.
4. As the admin, reassign an employee to the other manager. The new manager gets "New Employee Assigned", and later claims only notify the new manager.
5. Every role has **Notifications** in the sidebar: All / Unread / Read tabs, mark as read, mark all as read, delete, and Load more.

### Database migration for this feature

Migration `20261128064140_invitations_and_notifications`:
- Adds `User.status` (`PENDING`/`ACTIVE`, default `ACTIVE`) and `User.activatedAt`, and makes `User.password` nullable.
- Creates the `Invitation`, `Notification` and `EmailOutbox` tables.

Existing users become `ACTIVE` and keep their passwords. Apply it with:

```
cd backend
npx prisma migrate dev     # development (applies + regenerates the Prisma client)
# or, on a server:
npx prisma migrate deploy
```

### Production notes
- Set `FRONTEND_URL` to the real site URL (links in emails), `NODE_ENV=production`, and a strong `JWT_SECRET`.
- Gmail allows roughly 500 emails a day per account. For higher volume, switch the `SMTP_*` settings to a transactional email provider; no code changes are needed.
- The retry worker runs inside the API process. If you run several API instances that's still safe, because rows are claimed atomically.

## 11. Database design

```
User (id, name, email UNIQUE, password?, role, status (PENDING|ACTIVE), activatedAt?, managerId?, createdAt, updatedAt)
 ├─ manager    → User      (self-relation: an employee reports to one manager)
 ├─ claims     → ExpenseClaim[]  (as employee)
 ├─ assignedClaims → ExpenseClaim[] (as reviewing manager)
 └─ reviews    → Review[]

ExpenseClaim (id, employeeId, managerId, amount DECIMAL(12,2), category, date DATE,
              description, status, receiptPath?, receiptOriginalName?, receiptMimeType?,
              createdAt, updatedAt)
 └─ review → Review? (one-to-one)

Review (id, claimId UNIQUE, reviewerId, decision, note?, timestamp)

Invitation (id, userId, invitedById?, tokenHash UNIQUE, expiresAt, createdAt, usedAt?, revokedAt?, emailStatus, emailError?)
Notification (id, recipientId, type, title, message, relatedEntityId?, link?, eventKey, isRead, createdAt, readAt?)
   UNIQUE (recipientId, eventKey)
EmailOutbox (id, dedupeKey UNIQUE, toEmail, subject, html, text, category, status, attempts, lastError?, nextAttemptAt, sentAt?)
```

- Enums: `Role` (ADMIN, EMPLOYEE, MANAGER), `ClaimStatus` (SUBMITTED, APPROVED, REJECTED), `ReviewDecision`, `ExpenseCategory`.
- Money is stored as `DECIMAL(12,2)`, not floating point.
- Indexes: `User(managerId)`, `User(role)`, `ExpenseClaim(employeeId, createdAt)`, `ExpenseClaim(managerId, status)`, `ExpenseClaim(status)`, `Review(reviewerId, timestamp)`.
- Foreign keys use `ON DELETE RESTRICT`, so history can't be orphaned.
- Receipt **files** live in `backend/uploads/`. Only the generated file name is stored in the database.

## 12. Project structure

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

## 13. Technical decisions

- **httpOnly cookie instead of localStorage for the JWT.** JavaScript (and therefore any XSS) can't read it. The Vite dev server proxies `/api` to the backend, so the browser sees one origin and the cookie just works.
- **Role is read from the database on every request**, not trusted from the token. Demoting a user takes effect immediately.
- **Services hold the permission logic**, so every rule ("only the assigned manager", "not after a decision") lives in one place and is covered by tests.
- **Conditional updates + transactions** (`updateMany … where status = 'SUBMITTED'`) make double-approvals and edit-vs-review races impossible, not just unlikely.
- **Prisma 6** is used (not 7) because it works with plain JavaScript without extra adapter/config setup.
- **Express 5** forwards errors from `async` handlers to the error middleware automatically, so no try/catch wrappers are needed in controllers.
- Currency is Indian Rupees (₹) with Indian digit grouping (₹1,23,456.50). Set `VITE_CURRENCY` (any ISO code, e.g. `USD`) in `frontend/.env` to change it.

## 14. Useful commands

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

## 15. Troubleshooting

- **`P1000: Authentication failed`.** The password in `DATABASE_URL` (backend/.env) is wrong.
- **`P1001: Can't reach database server`.** PostgreSQL isn't running. On Windows, start the `postgresql-x64-18` service (Services app).
- **"Cannot reach the server. Is the backend running?"** Start the API (`cd backend && npm run dev`).
- **"Too many login attempts".** Wait 15 minutes or restart the API (the limiter is in memory).
- **Port already in use.** Change `PORT` in `backend/.env` (and the proxy target in `frontend/vite.config.js`), or stop the other process.
