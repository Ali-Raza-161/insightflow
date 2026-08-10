# InsightFlow API Reference

Base URL: `http://localhost:5000/api`

All authenticated routes require:

```
Authorization: Bearer <jwt>
```

Success envelope:

```json
{ "success": true, "message": "…", "data": {} }
```

Error envelope:

```json
{ "success": false, "message": "…" }
```

---

## Auth

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/auth/register` | No | Create account (`name`, `email`, `password`) |
| POST | `/auth/login` | No | Login → `{ user, token }` |
| GET | `/auth/me` | Yes | Current user |
| POST | `/auth/forgot-password` | No | Request reset (`email`) |
| POST | `/auth/reset-password` | No | Reset (`token`, `password`) |

---

## Analytics

Query params: `startDate`, `endDate` (ISO date strings).

| Method | Path | Description |
|--------|------|-------------|
| GET | `/analytics/dashboard` | KPIs, charts, transactions, top products |
| GET | `/analytics/sales` | Sales by channel/status/payment/day |
| GET | `/analytics/revenue` | Revenue + monthly series |
| GET | `/analytics/customers` | Segments, LTV, geography |
| GET | `/analytics/products` | Catalog, categories, low stock |
| GET | `/analytics/profit-loss` | P&L statement + expenses |
| GET | `/analytics/marketing` | Campaigns + channel ROI |

---

## Import

| Method | Path | Description |
|--------|------|-------------|
| POST | `/import/upload` | `multipart/form-data`: `file`, optional `dataType` |
| GET | `/import/history` | Paginated import jobs (`page`, `limit`) |
| GET | `/import/:id` | Single import job + preview/errors |

`dataType`: `orders` \| `customers` \| `products` \| `expenses` \| `marketing`

---

## AI

| Method | Path | Description |
|--------|------|-------------|
| POST | `/ai/insights/generate` | Generate & persist insights |
| GET | `/ai/insights` | List insights |
| POST | `/ai/chat` | `{ message, sessionId? }` |
| GET | `/ai/chat/sessions` | List sessions |
| GET | `/ai/chat/sessions/:id` | Session with messages |

---

## Reports

| Method | Path | Description |
|--------|------|-------------|
| GET | `/reports/types` | Available report definitions |
| GET | `/reports/export/csv` | `type`, `startDate`, `endDate` |
| GET | `/reports/export/excel` | Same |
| GET | `/reports/export/pdf` | Same |

`type`: `dashboard` \| `orders` \| `full`

---

## Admin (role: `admin`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/users` | List/search users |
| POST | `/admin/users` | Create user |
| PATCH | `/admin/users/:id` | Update name/email/role/password/`isActive` |
| DELETE | `/admin/users/:id` | Delete user |
| GET | `/admin/activity` | Activity log |
| GET | `/admin/datasets` | All import jobs |
| GET | `/admin/usage` | Platform usage summary |

---

## Health

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Liveness check |
