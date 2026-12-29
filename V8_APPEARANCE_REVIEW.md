# V8 Appearance and Review Studio — initial implementation

- Eight central colour presets plus custom colours; existing database palette fields are reused and the preset is inferred from the saved values.
- Shared palette generator is used for published rendering and Appearance preview; paired semantic status and action colours, chart tokens, and foreground validation are added.
- Review Studio adds queue focus/list modes, searchable queue, readiness counts, responsive layout, and preserves the existing form and delegated handlers.
- Shared theme CSS is loaded on all three pages; service worker shell version is incremented.

## Remaining work before production
This is a first migration, not a certification that all historical colours or overrides have been removed. The large legacy CSS registry, remaining component literals and historical dark-mode layers still need an exhaustive semantic migration and computed-style accessibility audit. Run npm run test:release and browser smoke checks, then manually verify review approval, recognition, assignment, paging, unsaved edits, custom palettes and mobile layouts. Do not merge until the checks pass. No production DB migration is required for these changes.

## Follow-up
Generated a shared first-paint palette from the runtime theme engine and migrated RC65/RC78/RC81 aliases. Removed 9 literal fallbacks in selected stylesheets. The original numbered colour registry and ambiguous direct declarations remain migration debt. Run `node scripts/audit-colours.cjs` for a source-level candidate inventory. Review selection tracks stable keys and advances to the next visible book after successful approval. 

## Historical palette migration
The source registry now contains Appearance-relative tonal scales, not numbered fixed colour definitions. Legacy selectors and layout files remain to preserve workflows. Default installation artwork and OCR rasterisation are not live interface colours; the runtime logo and favicon inherit Appearance. A strict source colour check now gates the release. Full WCAG conformance still requires rendered and manual verification.
