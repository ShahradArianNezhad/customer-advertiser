# Ziba · Beauty Clinic CRM

A complete, local-first **Beauty Clinic CRM & Customer Loyalty Management System**. It runs entirely on your computer, stores all data in a local SQLite database, and gives clinic staff a polished, professional workspace to manage customers, track treatments and payments, automate loyalty rewards, run targeted SMS campaigns, and monitor analytics.

Built with a modular architecture so additional features can be added later. No cloud dependency — your data stays on your machine.

---

## ✨ Features

### Customer Management
- Full customer profiles (name, phone, email, DOB, registration date, notes, status).
- **Duplicate phone prevention** — the same phone number can never create two records.
- Complete treatment & surgery history, each with name, category, date, amount paid, specialist, and optional notes.
- Search by name/phone, filter by status, and **sort by total spending, number of visits, or registration date**.
- Customer detail view with tabbed sections: Overview, Treatments, Payments, Loyalty, SMS History, and Notes.

### Spending & Analytics
- Automatic, always-current per-customer stats: total spent, visit count, average per visit, first/last visit, days since last visit, and distinct treatments.
- Dashboard KPIs: total customers, total revenue, current-month revenue, current-month visitors, new customers this month.
- Charts: 12-month revenue trend (area chart), popular treatments (donut chart).
- Leaderboards: top spenders, most loyal, near-next-tier, and long-inactive customers.

### Loyalty & Points
- **Configurable** point rules: points-per-spending-unit, spending-milestone bonuses, repeat-visit bonuses, and birthday rewards — all editable from Settings.
- Automatic point calculation when payments are recorded.
- Manual add/deduct with reasons; full transaction history; optional point expiration.
- **Configurable loyalty tiers** (e.g. Standard, Silver, Gold, VIP) with criteria based on lifetime spending, total visits, or loyalty points. Tier shown prominently on each profile with progress to the next tier.
- Spending and loyalty are kept as **separate metrics** — never confused.

### SMS Campaign Management
- **Audience targeting** with combinable filters: all customers, by tier, min/max points, min/max spent, specific treatment, not-visited-in-X-days, registration date range, and min visits.
- **Recipient count estimation** before sending, with a count of customers excluded due to consent.
- **Message editor** with reusable templates and personalization placeholders: `{name}`, `{points}`, `{tier}`, `{total_spent}`, `{last_visit}`.
- **Scheduling** campaigns for a future date; campaign history with per-recipient delivery status.
- **Duplicate send prevention** — a campaign can only be sent once.
- **Provider abstraction**: a mock provider (simulated, clearly labelled), a **sms.ir** provider (official v1 REST API), and a Kavenegar-compatible provider for real Iranian SMS gateways.
- **Test mode**: when enabled, no real SMS is sent; messages are simulated and labelled as such.
- **Consent & opt-out**: customers without SMS consent or who opted out are always excluded. The exclusion count is shown.

### Security & Data Protection
- Authentication with **bcrypt** password hashing and **JWT** tokens (httpOnly cookies or Bearer tokens).
- **Role-based access control**: `admin` and `employee` roles; admin-only pages and endpoints are protected.
- **Token revocation on logout** — logged-out tokens cannot be reused.
- Input validation (Zod) and parameterized SQL queries (SQL-injection safe).
- **SMS API keys are never exposed to the frontend** — only masked on retrieval.
- **Audit logs** for important actions (login, customer/treatment/payment changes, campaign sends, settings changes, backups, etc.).
- **Database backup & restore** — create backups on demand, download them, upload external files, or restore any backup with one click.

### Data Integrity
- Separate tables for customers, treatments, payments, loyalty transactions, loyalty tiers, campaigns, recipients, templates, users, audit logs, settings, and backups — never a single bloated table.
- **Database transactions** when recording payments and awarding points, so financial and loyalty records stay consistent.
- Editing a treatment updates its linked payment (no duplicated spending).
- Deleting or refunding a payment correctly adjusts both spending and loyalty points.
- Points can never silently drift out of sync with payments.

---

## 🛠 Technology Stack

| Layer | Choice | Why |
|-------|--------|-----|
| **Backend** | Node.js + Express | Lightweight, fast, well-understood; ideal for a local server. |
| **Database** | SQLite via Node's built-in `node:sqlite` | Zero native build, zero external dependencies, fully persistent, perfect for local-first. |
| **Auth** | bcryptjs + jsonwebtoken | Industry-standard password hashing and stateless tokens with revocation. |
| **Validation** | Zod | Declarative, type-safe request validation. |
| **Frontend** | React + TypeScript + Vite | Fast dev experience, type safety, modern build. |
| **Styling** | Tailwind CSS | Custom warm-neutral / pink-beige design system for a premium aesthetic. |
| **Charts** | Recharts | Clean, responsive charts that fit the design. |
| **Icons** | lucide-react | Consistent, lightweight icon set. |

> **Note on the database driver:** the project uses Node's built-in `node:sqlite` module (available in Node ≥ 22.5). This avoids any native compilation, so `npm install` never needs to fetch headers or build binaries — it just works.

---

## 📦 Prerequisites

- **Node.js ≥ 22.5** (required for the built-in `node:sqlite` module). Check with:
  ```bash
  node --version
  ```

---

## 🚀 Installation & Running

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
Copy the example config and edit it if needed:
```bash
cp .env.example .env
```
The defaults work out of the box. Key settings:
- `JWT_SECRET` — **change this** to a long random string in production.
- `SMS_PROVIDER` / `SMS_API_KEY` — leave as `mock` to start (simulated sends). Use `SMS_PROVIDER=smsir` with your sms.ir API key and line number (`SMS_LINE`, e.g. `30004505000017`), or `SMS_PROVIDER=kavenegar`, for real sending. `SMSIR_API_KEY` / `SMSIR_LINE_NUMBER` are accepted as sms.ir-specific aliases.
- `SMS_TEST_MODE` — `true` (default) simulates all sends; set to `false` only with a real gateway.

### 3. Run the application

**One click:** double-click **`Start-Dev.bat`** (Windows) or run **`./start-dev.sh`** (macOS/Linux). It installs dependencies if needed, starts the backend + frontend, waits until the app is ready, and opens your browser automatically.

**Development mode** (hot-reloading frontend + backend):
```bash
npm run dev
```
- Backend API: `http://localhost:3000`
- Frontend (Vite): `http://localhost:5173` (proxies `/api` to the backend)

> 💡 The **network URL** (e.g. `http://192.168.1.5:5173`) that Vite prints on startup is also shown inside the app — on the login page and in the sidebar — with a copy button and a **QR-code button** (📱), so staff can open the CRM from other devices on the same network. Tapping the QR button shows a scannable code; pointing a phone camera at it opens the app on that device. The QR is generated locally in the browser — no internet or external QR service needed.

**Production mode** (single server serves the built frontend):
```bash
npm run build
npm start
```
Then open **`http://localhost:3000`**. The server also prints its network URLs at startup so other devices on the LAN can connect.

### 4. Default login
- **Username:** `admin`
- **Password:** `admin123`

> ⚠️ Change the default password immediately after first login via **Settings → User Accounts**.

---

## 🧪 Running the Tests

The backend test suite covers customer CRUD, duplicate prevention, treatment creation, payment recording, spending calculations, loyalty point calculations, tier qualification, point adjustments, refund handling, SMS audience filtering, consent enforcement, placeholder personalization, campaign scheduling, authentication & permissions, and backup/restore:

```bash
npm test
```

All tests run against an in-memory/temp SQLite database — they never touch your real data.

---

## 📁 Project Structure

```
customer-advertiser/
├── server/                 # Backend
│   ├── db/
│   │   └── database.js     # SQLite connection, schema, seeding
│   ├── lib/
│   │   ├── auth.js         # bcrypt + JWT helpers
│   │   ├── placeholders.js # SMS placeholder personalization
│   │   └── utils.js        # Currency, date, phone utilities
│   ├── middleware/
│   │   ├── auth.js         # Auth & RBAC middleware + token revocation
│   │   └── http.js         # asyncHandler + errorHandler
│   ├── routes/            # API route modules
│   ├── services/          # Business logic (customers, loyalty, campaigns, …)
│   └── tests/             # Automated test suites
├── client/                # Frontend (React + Vite + Tailwind)
│   └── src/
│       ├── api.ts         # Typed API client + types
│       ├── auth.tsx       # Auth context
│       ├── toast.tsx      # Notification system
│       ├── components/    # Shared UI (Layout, Card, Modal, …)
│       └── pages/         # Dashboard, Customers, Campaigns, Settings, …
├── data/                  # SQLite database + backups (created at runtime)
├── .env.example           # Example environment configuration
└── package.json
```

---

## ⚙️ Configuration (Settings UI)

All of the following are configurable from **Settings** (admin only) — no code changes required:

- **Clinic information** — name, phone, address.
- **Currency** — Toman (default) or Rial, with explicit Toman→Rial conversion rate.
- **Loyalty rules** — points-per-unit, spending-unit threshold, milestone bonuses, repeat-visit bonus, birthday points, point expiration.
- **Loyalty tiers** — name, color, qualification criteria (lifetime spending / total visits / loyalty points), and which is the default.
- **SMS gateway** — provider (mock / **sms.ir** / Kavenegar), API key (securely stored), sender/line (for sms.ir: the line number, e.g. `30004505000017`), and test mode toggle. A **Test Connection** button verifies the gateway (for sms.ir it checks your credit and confirms the line belongs to the account).
- **SMS campaign settings** — default sender name.

---

## 💾 Backups

- **Backup Now** — creates a timestamped copy of the database (checkpointed before copying).
- **Download** — retrieve a backup file.
- **Upload** — restore from an external `.db` file.
- **Restore** — replace the live database with any listed backup (a pre-restore safety copy is kept).

Backups are stored in `data/backups/`.

---

## 🔒 Security Notes

- Passwords are hashed with bcrypt; plain passwords are never stored or logged.
- JWT tokens are signed with `JWT_SECRET`; logout revokes the token server-side.
- SMS API keys live only on the server and are never returned to the browser (masked as `********`).
- All database queries use parameterized statements — no string concatenation, preventing SQL injection.
- Sensitive actions are recorded in the audit log with the acting user and IP.
- Treatment notes are optional and access to admin-only data (users, settings, backups, deletion) is restricted to the `admin` role.

---

## 📄 License

Provided as-is for local clinic use.


## Start in development mode

Use the one-click launcher for your platform from the repository folder:

- **Windows:** double-click `Start-Dev.bat` (or run it from Command Prompt).
- **Linux:** run `./start-dev.sh` from a terminal. If needed, mark it executable with `chmod +x start-dev.sh`.

The launcher installs the locked npm dependencies with `npm ci` the first time, then starts the API and Vite frontend with `npm run dev`. Keep its terminal open; press **Ctrl+C** to stop. Vite listens on port 5173 on all network interfaces and prints its Local and Network URLs.
