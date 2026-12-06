# TraceBack Devil's Advocate Security Review

## Controls Verified by Automated Tests

1. **Privilege Escalation Prevention:** Self-registration rejects privileged roles (`400`); non-admin users receive `403` on `/api/v1/admin/*`.
2. **Session & Account Deactivation:** Refresh tokens are SHA-256 hashed in PostgreSQL, rotated on refresh, and revoked across all sessions on token reuse; deactivated accounts are immediately blocked on existing access tokens via live DB status checks.
3. **Restricted Inventory & Blind Match Isolation:** Ordinary users cannot query `/api/v1/found-items/inventory` (`403`) and receive blind leads only on `/api/v1/matches` (finder identity, storage shelf, photos, and private clues stripped).
4. **Image Security:** Magic-byte validation rejects spoofed files (`400`), EXIF/GPS/comment metadata is stripped before persistence, Cloudinary assets use `type: 'authenticated'` (unsigned URLs return `401`), and image access requires backend authorization + `IMAGE_ACCESSED` audit logging.
5. **Ownership Verification & Handover Controls:** Multi-claim hold (`MULTI_CLAIM_HOLD`) blocks approval (`409`) until competing claims are rejected; private verification `expectedHint` is stripped from claimant responses; handover requires both a valid 6-digit PIN and physical ID verification.
6. **Error & Proxy Hardening:** `trust proxy` enabled for rate limiting behind reverse proxies, `X-Powered-By` disabled, `helmet` headers enabled, and Prisma validation errors mapped to `400`/`404`/`409` without leaking stack traces in production.

## Operational Hardening Checklist Before Public Launch

- Rotate database, JWT, and Cloudinary credentials stored during local setup before production deployment.
- Configure production `CORS_ORIGIN` to the exact deployed Vercel domain(s).
- Enable Neon automated point-in-time recovery / backups.
- Add an institutional SMTP/email provider (e.g., Resend or campus SMTP) if email delivery is desired alongside in-app notifications.
