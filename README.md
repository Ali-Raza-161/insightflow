# InsightFlow — AI Business Intelligence & Analytics SaaS

Production-style BI platform with JWT auth, analytics dashboards, CSV/Excel import, LLM-powered insights & chat, reports (CSV/Excel/PDF), and an admin panel.

**Stack:** React 18+ · TypeScript · Vite · Tailwind CSS · Zustand · React Query · Recharts · Node.js · Express · MongoDB · JWT · Multer

---

## Features

- **Auth & security** — Register/login, JWT, forgot/reset password, RBAC (Admin / Manager / Analyst), protected routes, Zod validation, rate limiting, Helmet
- **Dashboard** — Revenue, orders, customers, conversion, P&L, growth charts, top products, recent transactions, date-range + prior-period comparison
- **Analytics pages** — Sales, Revenue, Customers, Products, Profit & Loss, Marketing (KPIs, charts, tables, export)
- **Data import** — CSV/Excel upload, column detection, preview, validation errors, MongoDB persistence, import history
- **AI Insights & Chat** — LLM API (OpenAI-compatible) with offline demo fallback grounded in your data
- **Reports** — CSV, Excel, PDF downloads
- **Admin** — Users CRUD, roles, disable accounts, activity log, datasets, usage metrics
- **UI** — Responsive shell, dark/light mode, skeletons, empty/error states, toasts, modals

---

## Prerequisites

- Node.js 18+
- MongoDB 6+ running locally (or a cloud URI)

---

## Quick start

```bash
# 1. Install dependencies
cd backend && npm install
cd ../frontend && npm install

# 2. Configure environment
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 3. Start MongoDB, then seed demo data
cd backend && npm run seed

# 4. Run API (terminal 1)
cd backend && npm run dev

# 5. Run UI (terminal 2)
cd frontend && npm run dev
```

- Frontend: http://localhost:5173  
- API: http://localhost:5000/api/health  

### Demo accounts

| Role    | Email                     | Password     |
|---------|---------------------------|--------------|
| Admin   | admin@insightflow.app     | Admin123!    |
| Manager | manager@insightflow.app   | Manager123!  |
| Analyst | analyst@insightflow.app   | Analyst123!  |

---

## Environment variables

### Backend (`backend/.env`)

| Variable         | Description                                      |
|------------------|--------------------------------------------------|
| `PORT`           | API port (default `5000`)                        |
| `MONGODB_URI`    | MongoDB connection string                        |
| `JWT_SECRET`     | Long random secret for JWT signing               |
| `JWT_EXPIRES_IN` | Token lifetime (e.g. `7d`)                       |
| `FRONTEND_URL`   | CORS origin (e.g. `http://localhost:5173`)       |
| `LLM_API_KEY`    | Optional OpenAI-compatible API key               |
| `LLM_API_BASE`   | API base URL (default OpenAI)                    |
| `LLM_MODEL`      | Model name (e.g. `gpt-4o-mini`)                  |
| `SMTP_*`         | Optional SMTP for password-reset emails          |

Without `LLM_API_KEY`, AI Insights and Chat run in **demo mode** using deterministic analysis of your MongoDB metrics.

### Frontend (`frontend/.env`)

| Variable        | Description                          |
|-----------------|--------------------------------------|
| `VITE_API_URL`  | API base, e.g. `http://localhost:5000/api` |

LLM keys must **never** be placed in the frontend.

---

## Project structure

```
frontend/
  components/   # Reusable UI
  pages/        # Route screens
  layouts/      # App shell
  services/     # Axios client
  store/        # Zustand
  types/ utils/ hooks/ features/

backend/
  src/
    controllers/ routes/ models/
    middleware/ services/ utils/ config/
    scripts/seed.ts
```

---

## API documentation

See [docs/API.md](docs/API.md) for endpoint reference.

---

## Scripts

| Command (from package folder) | Description        |
|-------------------------------|--------------------|
| `npm run dev`                 | Start in watch mode |
| `npm run build`               | Production build    |
| `npm run seed` (backend)      | Load demo dataset   |
| `npm start` (backend)         | Run compiled API    |

---

## Sample import

Use `sample-data/sample-orders.csv` from the Data Import page (type: Orders).

---

## License

MIT
