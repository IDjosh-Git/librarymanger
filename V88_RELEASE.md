# V8.8 — Dashboard and AI management

Dashboard personalization (7/14/30 days, widget toggles, per-account device-local preferences), additions chart using currently held records, authenticated cloud rename and bounded text export (up to 1,000 messages or 2 MiB with explicit truncation), device-local conversation pins, session-only AI response monitoring, provider-reported token usage where supplied and structured server timing logs. No new database schema, no secret changes, no preview deployments intended. Physical device validation, cross-device pins and preferences, provider quota retrieval and central long-term telemetry remain outside this release. Export deliberately requires an explicit conversation ID; malformed IDs cannot trigger account-wide deletion.

Synthetic browser coverage includes pin, rename, export file content and measured AI response summary. Server performance fields are distinct from browser round-trip duration; no prompt content is added to telemetry.
