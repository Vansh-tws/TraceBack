# Verification, Claims, Case Management & Handovers (Milestone 5)

## Recovery Lifecycle

1. **Claim Submission (`POST /api/v1/claims`):**
   - Rate-limited and scoped to the lost-item reporter of an eligible match.
   - Blocks duplicate active claims by the same user on the same found item (`409`).
   - Automatically links or creates a `RecoveryCase` (`TB-CASE-YYYY-XXXXXX`).
2. **Multiple-Claim Hold (Workflow C):**
   - When 2+ active claims target the same `FoundItem`, all active claims are flagged (`isMultiClaimFlagged = true`), the `RecoveryCase` enters `MULTI_CLAIM_HOLD`, and `MULTIPLE_CLAIMS_DETECTED` is recorded in `audit_logs`.
   - Approving any claim is blocked (`409`) until competing claims are explicitly rejected with documented reasons.
3. **Private Verification Q&A:**
   - Department Staff post private verification questions (`expectedHint` is stored for staff review and stripped from claimant responses).
   - Unrelated users receive `403`.
4. **Claim Decision & One-Time Handover PIN:**
   - Approving a claim generates a random 6-digit handover PIN, persists its SHA-256 hash (`handover_pin_hash`), sends the PIN privately via in-app notification to the verified owner, and moves the item to `READY_FOR_HANDOVER`.
5. **Custody Timeline & Dual-Verified Handover:**
   - Every custody transition (`REGISTERED`, `DEPT_ACKNOWLEDGED`, `STORAGE_TRANSFERRED`, `HANDOVER_AUTHORIZED`, `RETURNED`) is appended to `custody_records`.
   - `POST /api/v1/handovers/:caseId/complete` verifies both the 6-digit PIN and physical ID inspection (`idDocumentVerified: true`) before closing the case (`CLOSED_RETURNED`) and notifying the owner and finder without exposing private identities.
