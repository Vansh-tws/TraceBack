# Neon PostgreSQL Setup Guide (TraceBack)

TraceBack uses **Neon** (managed PostgreSQL) with **Prisma ORM**.

## 1. Create a Neon Project

1. Sign in at [https://console.neon.tech](https://console.neon.tech).
2. Click **New Project**.
3. Choose a project name (e.g., `traceback-dev`), PostgreSQL version (16+), and nearest region.

## 2. Copy Your Pooled and Direct Connection Strings

In your Neon project dashboard, open **Connect** / **Connection Details**:

- **Pooled connection** (hostname includes `-pooler`):
  Copy this into `DATABASE_URL` in `backend/.env`.
- **Direct connection** (unpooled hostname without `-pooler`):
  Copy this into `DIRECT_URL` in `backend/.env`.

Prisma uses `DATABASE_URL` at runtime and `DIRECT_URL` when applying schema migrations.

## 3. Configure `backend/.env`

```powershell
Copy-Item backend\.env.example backend\.env
```

Paste your `DATABASE_URL` and `DIRECT_URL` values into `backend/.env`.

## 4. Generate Prisma Client and Run the Initial Migration

```powershell
cd backend
npx prisma generate
npx prisma migrate dev --name init_foundation
```

## 5. Verify Connection

Start the backend (`npm run dev`) and visit:

- `http://localhost:5000/api/v1/health`

You should see `"database": "connected"`.
