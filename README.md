# TraceBack — Privacy-First Lost & Found Management Platform

**Find what matters. Return what belongs.**

TraceBack is a full-stack, privacy-focused Lost & Found management platform built for universities and institutions using React, Vite, Tailwind CSS, Express.js, Prisma ORM, PostgreSQL (Neon), and authenticated Cloudinary storage.

## Implemented Milestones

1. **Foundation:** Express API, Zod environment validation, Prisma + Neon PostgreSQL, React + Vite + Tailwind CSS + React Router shell.
2. **Authentication & RBAC:** `bcryptjs` hashing, short-lived JWT access tokens + rotated `HttpOnly` refresh cookies with reuse detection, 5 institutional roles (`STUDENT`, `FACULTY`, `SECURITY_GUARD`, `DEPARTMENT_STAFF`, `SUPER_ADMIN`), and immutable `audit_logs`.
3. **Lost & Found Reporting + Restricted Images:** Photo-optional lost reporting, Quick Security Intake, duplicate-report detection, masked identifiers, structured campus location taxonomy, retention expiry tracking, QR custody tags, magic-byte validation, EXIF/GPS stripping, and authenticated Cloudinary / signed image delivery.
4. **Deterministic Matching Engine:** Configurable multi-factor scoring (text similarity with synonyms & fuzzy matching, category, colour/attributes/masked ID, campus location proximity, date proximity), blind privacy-safe leads, and in-app notifications.
5. **Verification, Claims, Cases, Custody & Handovers:** Ownership claims, automatic `MULTI_CLAIM_HOLD`, private verification Q&A (with staff-only hints), claimant prior-rejection signals, full custody timelines, and 6-digit PIN + ID-verified handovers.
6. **Production Readiness:** Role-scoped analytics dashboards (Recharts), Swagger/OpenAPI docs (`/api/v1/docs`), error/proxy hardening, and Vercel/Render deployment configs.

## Local Development

```powershell
# Backend
cd backend
Copy-Item .env.example .env   # fill DATABASE_URL, DIRECT_URL, JWT secrets, Cloudinary
npm install
npx prisma migrate dev
npm run prisma:seed
npm run dev

# Frontend
cd frontend
npm install
npm run dev
```

## Verification

- Backend automated tests: `cd backend && npm test`
- Frontend production build: `cd frontend && npm run build`
