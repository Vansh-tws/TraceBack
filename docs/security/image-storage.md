# Restricted Image Storage & University Readiness (Milestone 3)

## Restricted Image Security Pipeline

1. **Upload Limits & MIME Filtering:** `multer` memory storage enforces a 5 MB per-file cap and max 3 images per report (`JPEG`, `PNG`, `WebP`).
2. **Magic-Byte Inspection:** `validateAndSanitizeImage` checks binary headers (`FF D8 FF`, PNG header, `RIFF....WEBP`) rather than trusting file extensions or `Content-Type`.
3. **EXIF / GPS / Comment Stripping:** JPEG `APP1`/`APP2`/`APP13`/`COM` segments, PNG `eXIf`/`tEXt`/`zTXt`/`iTXt`/`tIME` chunks, and WebP `EXIF`/`XMP ` RIFF chunks are stripped in memory before persistence.
4. **Restricted Storage:**
   - **Cloudinary (when configured):** Uploaded with `type: "authenticated"`, `access_mode: "authenticated"`, and randomized UUID `public_id`. Public URLs are never stored or returned.
   - **Private Local Vault (dev fallback when Cloudinary is unconfigured):** Stored in `backend/private_uploads/` outside static serving and served only via short-lived HMAC-signed stream tokens.
5. **Audited Access:** Every request to `GET /api/v1/images/:id/access` verifies ownership or `DEPARTMENT_STAFF`/`SUPER_ADMIN` privileges and records `IMAGE_ACCESSED` or `IMAGE_ACCESS_DENIED` in `audit_logs`.

## University-Ready Capabilities Added

- **Structured Campus Location Taxonomy (`campus_locations`):** Pre-seeded campus buildings, zones, proximity groups, and aliases.
- **Sensitivity & Retention Triage:** Automatic category defaults (`STANDARD`, `HIGH_VALUE`, `SENSITIVE_ID`, `URGENT`) and retention expiration dates (`retention_expires_at`) with an inventory filter for items expiring within 7 days.
- **Masked Identifiers:** Validates against storing raw 6+ digit ID/card numbers while allowing masked verification hints (e.g., `**4821`).
- **Quick Security Intake & Custody Tags:** Streamlined security guard intake mode (`PENDING_DEPT_RECEIPT`) with printable QR custody tags (`TB-FND-YYYY-XXXXXX`) and department acknowledgement (`IN_CUSTODY`).
- **Duplicate Report Detection:** Flags recent matching reports by category/title similarity before creating duplicates.
