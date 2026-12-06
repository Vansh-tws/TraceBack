# TraceBack — Privacy-First Campus Lost & Found Platform

**Find what matters. Return what belongs.**

TraceBack is a full-stack, privacy-first Lost & Found management platform built for universities and institutions. It replaces public lost-and-found feeds and paper registers with structured reporting, deterministic multi-factor matching, private verification Q&A, auditable custody tracking, and PIN-verified handovers—without publicly exposing found-item photos or user identities.

---

## Live Deployment

- **Web App (Vercel):** https://traceback-vert.vercel.app
- **API & Health Check (Render):** https://traceback-6ek4.onrender.com/api/v1/health
- **API Docs (Swagger UI):** https://traceback-6ek4.onrender.com/api/v1/docs

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 6, Tailwind CSS, React Router v7, Axios, Recharts, Lucide Icons |
| **Backend** | Node.js, Express, Prisma ORM, Zod validation, Multer, QRCode, Swagger/OpenAPI |
| **Database** | PostgreSQL (Neon — pooled `DATABASE_URL` + direct `DIRECT_URL`) |
| **Media & Security** | Cloudinary (`authenticated` assets), EXIF/GPS stripping, `bcryptjs`, JWT + rotated `HttpOnly` refresh cookies, Helmet, CORS, Rate Limiting |
| **Hosting** | Vercel (Frontend SPA) + Render (Node API via `render.yaml`) |

---

## Key Features & Workflows

1. **Authentication, RBAC & Audit Trail**
   - Institutional domain validation (`@rbunagpur.in`) with student batch-format verification.
   - Short-lived JWT access tokens + rotated `HttpOnly` refresh cookies with reuse detection.
   - 5 institutional roles: `STUDENT`, `FACULTY`, `SECURITY_GUARD`, `DEPARTMENT_STAFF`, `SUPER_ADMIN`.
   - Immutable `audit_logs` for auth events, role changes, claims, custody transfers, and image views.

2. **Fast Lost & Found Intake + Restricted Media**
   - **Lost Reporting:** Photo-optional progressive form (Item Name, Category, Colour, Campus Zone upfront, with collapsible optional clues/photos) and automatic immediate match scan on submit.
   - **Found Registration & Quick Intake:** Fast checkpoint logging mode with local-time defaults, duplicate-report detection, masked identifiers, retention tracking, and printable QR custody tags.
   - **Image Security:** Magic-byte validation, EXIF/GPS stripping, and short-lived signed delivery URLs (`CLOUDINARY_SIGNED` or restricted backend stream).

3. **Deterministic Matching Engine**
   - Configurable weighted scoring across text similarity (synonyms + fuzzy matching), category, colour/attributes/masked ID, structured campus location proximity, and date proximity.
   - Claimants see privacy-safe blind leads only; Department Staff can review, authorize, or dismiss leads.

4. **Claims, Multi-Claim Holds, Custody & PIN Handovers**
   - Unified **Claims & Cases** workflow for staff (`Claims & Verification` ↔ `Cases & Handovers`).
   - Private staff verification Q&A (with staff-only expected hints), automatic `MULTI_CLAIM_HOLD` when multiple claimants dispute the same item, and prior-rejection risk signals.
   - Full custody timeline with shelf/bin relocation and 6-digit one-time PIN + physical ID-verified handovers.

5. **Role-Scoped Dashboards & Notifications**
   - Action-first **"Needs Your Attention"** workspace queues for reporters, security guards, and staff.
   - Live Recharts category volume and role distribution analytics, plus deep-linked in-app notifications.

---

## Project Structure

```text
TraceBack/
├── backend/                  # Express API, Prisma schema & migrations, integration tests
│   ├── prisma/               # schema.prisma, migrations/, seed.js, seed-demo.js
│   ├── src/
│   │   ├── config/           # env validation, Prisma client, OpenAPI spec
│   │   ├── constants/        # categories, locations, RBAC permissions
│   │   ├── controllers/      # HTTP route handlers
│   │   ├── middleware/       # auth, RBAC, validation, rate limits, uploads
│   │   ├── routes/           # /api/v1/* endpoints
│   │   ├── services/         # business logic & deterministic matching engine
│   │   ├── utils/            # tokens, serializers, image security
│   │   └── validators/       # Zod request schemas
│   └── tests/                # Node test runner integration suite
├── docs/                     # API, architecture, Neon DB, and security documentation
├── frontend/                 # React + Vite SPA
│   ├── src/
│   │   ├── components/       # ProtectedRoute, RestrictedImagePreview, StatusBadge, tabs
│   │   ├── context/          # AuthContext (session refresh & RBAC helpers)
│   │   ├── layouts/          # MainLayout (responsive nav & live unread badge)
│   │   ├── pages/            # Dashboard, Lost/Found forms, Inventory, Matches, Claims, Cases, Admin
│   │   ├── services/         # Axios API client & token refresh interceptor
│   │   └── utils/            # Humanized status/category labels & shelf presets
│   └── vercel.json           # SPA rewrites & security headers
└── render.yaml               # Render Web Service blueprint for backend/
```

---

## Local Development

### Prerequisites
- Node.js 20+
- A PostgreSQL database (e.g., [Neon](https://neon.tech))
- Optional: [Cloudinary](https://cloudinary.com) account for authenticated cloud image storage (falls back to `backend/private_uploads/` locally)

### 1. Backend Setup

```powershell
cd backend
Copy-Item .env.example .env   # Fill DATABASE_URL, DIRECT_URL, JWT secrets, Cloudinary
npm install
npx prisma migrate dev
npm run prisma:seed           # Seeds roles & campus locations
npm run prisma:seed:demo      # Optional: seeds demo accounts (non-production only)
npm run dev
```

### 2. Frontend Setup

```powershell
cd frontend
Copy-Item .env.example .env   # Defaults VITE_API_BASE_URL=/api/v1 (proxied to localhost:5000)
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Verification

```powershell
# Backend integration tests (requires reachable PostgreSQL)
cd backend
npm test

# Frontend production bundle check
cd frontend
npm run build
```

---

## Deployment Architecture (Vercel + Render)

- **Backend (Render):** Deployed from `backend/` using [`render.yaml`](render.yaml) (`npm ci && npx prisma generate && npx prisma migrate deploy`, started with `npm start`). Set `NODE_ENV=production`, `CORS_ORIGIN` (comma-separated frontend origins; supports `*` subdomain label wildcards), `DATABASE_URL`, `DIRECT_URL`, JWT secrets, and Cloudinary keys.
- **Frontend (Vercel):** Deployed from `frontend/` with `VITE_API_BASE_URL` pointing to `https://<render-service>.onrender.com/api/v1`. Production refresh cookies use `SameSite=None; Secure` for cross-origin Vercel ↔ Render session persistence.

---

## License

Copyright © 2026 Vansh Raut. **All Rights Reserved** — see [LICENSE](LICENSE). Source code is published for portfolio review and recruiter evaluation only; copying, modification, or redistribution is not permitted without written permission.
