# Library Manager 7 — release implementation

## Design system
Published Appearance settings generate semantic brand, surface, text, border, action, focus and spacing tokens. Component styles inherit these tokens; dark surfaces preserve readable contrast. Shared density and corner options are stored in library_app_settings. Fixed semantic success, danger and warning colours intentionally retain their operational meaning.

Legacy compatibility CSS and fallback colour tokens are retained where changing the cascade could affect existing workflows. The static build consolidates contiguous stylesheets and removes exact redundant declarations, preserving distinct declarations, conditional rules, custom properties and source order. This is not a claim that every historical CSS rule is unused or that all hardcoded colour literals have been removed.

## Release checks
Run npm run test:release, node scripts/browser-release-smoke.cjs and the disposable PostgreSQL migration tests in GitHub Actions. Browser checks use synthetic admin and member sessions and synthetic records, not production credentials. Production migrations must be applied before activating the new frontend. The validation branch is explicitly excluded from Vercel Git deployments. Production is released from main only.

## Rollback
Retain the prior production deployment. The migrations are additive; the previous frontend does not require the new layout columns or circulation RPCs. Do not remove indexes or columns automatically when rolling back a frontend. Investigate any database inconsistencies before modifying live records.
