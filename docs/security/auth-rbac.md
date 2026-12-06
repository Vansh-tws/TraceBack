# Authentication & Role-Based Access Control (Milestone 2)

## Authentication Model

- **Passwords:** Hashed with `bcryptjs` (12 rounds in production, 10 in development/test). `passwordHash` is never returned in API responses.
- **Access Tokens:** Short-lived JWTs (`15m`) kept in React memory (`Authorization: Bearer <token>`).
- **Refresh Tokens:** Rotated JWTs (`7d`) stored in an `HttpOnly`, `SameSite=Lax` cookie scoped to `/api/v1/auth` and persisted as SHA-256 hashes in PostgreSQL (`refresh_tokens`).
- **Reuse Detection:** Presenting an already-rotated refresh token immediately revokes all active refresh tokens for that user and writes an `AUTH_REFRESH_REUSE_DETECTED` audit event.
- **Account Deactivation:** Deactivating a user revokes all active refresh tokens and immediately rejects existing access tokens via live database checks in `authenticate`.

## Role-Based Access Control (RBAC)

All 5 roles live inside one unified application (`STUDENT`, `FACULTY`, `SECURITY_GUARD`, `DEPARTMENT_STAFF`, `SUPER_ADMIN`).

- Public self-registration only permits `STUDENT` or `FACULTY`.
- Privileged roles (`SECURITY_GUARD`, `DEPARTMENT_STAFF`, `SUPER_ADMIN`) can only be assigned by a `SUPER_ADMIN` via `PATCH /api/v1/admin/users/:id/roles`.
- Backend routes enforce both role checks (`requireRoles`) and granular permissions (`requirePermissions`).
