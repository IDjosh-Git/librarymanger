# V8.8 — Dashboard and AI management

Dashboard personalization (7/14/30 days, widget toggles, per-account device-local preferences), additions chart using currently held records, authenticated cloud rename and bounded text export (up to 1,000 messages or 2 MiB with explicit truncation), device-local conversation pins, session-only AI response monitoring, provider-reported token usage where supplied and structured server timing logs. No new database schema, no secret changes, no preview deployments intended. Physical device validation, cross-device pins and preferences, provider quota retrieval and central long-term telemetry remain outside this release. Export deliberately requires an explicit conversation ID; malformed IDs cannot trigger account-wide deletion.

Synthetic browser coverage includes pin, rename, export file content and measured AI response summary. Server performance fields are distinct from browser round-trip duration; no prompt content is added to telemetry.

V8.9 additions: build-fingerprinted update manifest and guarded automatic reload; account-synced dashboard and pinned threads; RLS-protected per-account historical metrics for completed server responses (up to 500 in 30 days), best-effort persistence without prompt content. Provider quota remains unavailable; physical devices require real-device access. First upgrade from a pre-updater page needs one normal reopen/reload.

Production policy preflight identified missing conversation UPDATE permissions; migration adds owner-only UPDATE and column grants for title/pinned, with positive and negative PostgreSQL tests. Personal metrics are operational estimates, not tamper-proof audit or provider-billing records. The previous release did not have these database capabilities.
