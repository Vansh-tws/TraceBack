# Deterministic Matching Engine (Milestone 4)

## Design Principles

- **Leads Only:** A match score never establishes ownership or automatically authorizes handover.
- **Blind Progressive Disclosure:** Reporters receive privacy-safe leads (score, factor breakdown, reasons, drop-off desk, campus zone) without exposing finder contact details, restricted photos, or unshared verification attributes.
- **Configurable Weights (Sum = 100%):**
  - Item Name & Description Similarity (`30%`): Stopword removal, campus synonym canonicalization, and Sørensen-Dice bigram fuzzy matching.
  - Colour & Distinctive Attributes (`25%`): Colour synonym normalization, distinctive feature similarity, and masked identifier matching.
  - Category (`20%`): Exact category match, related category partial credit (e.g., Wallets ↔ ID Cards), and fallback handling.
  - Location Proximity (`15%`): Exact `CampusLocation` match (`1.0`), shared `proximityGroup` (`0.7`), or alias/text overlap.
  - Date Proximity (`10%`): Closeness between `discoveredAt` and `approximateLostAt`, rejecting items found significantly before a known lost date.

## Persistence & Notifications

- Qualified matches (`score >= 35`) create `item_matches` rows, scoped `match_access` records, `MATCH_GENERATED` audit events, and privacy-safe in-app `notifications`.
- Department Staff & Super Admins can authorize leads (`AUTHORIZED_LEAD`), dismiss false positives (`DISMISSED`), or recompute matches via `POST /api/v1/matches/recompute`.
