# V8.21 — Premium colourful loading experience

Shared non-modal activity card and secure session-resume card now use the active library palette, an orbiting book mark, multicolour indeterminate track, subtle gradient surfaces and strong typography. The resume state suppresses the duplicate floating activity card. Both modes retain accessible status semantics, existing short-task suppression, reduced-motion support, and the original request lifecycle. No image/font downloads, new dependencies, database changes or previews. Validate the geometry, theme adaptation and reduced-motion behaviour at mobile and desktop widths; capture visual evidence in CI.

Review queue search, filters and bulk actions now start collapsed on all screen widths, remain accessible through the native summary, and preserve manual disclosure state on resize. Existing search and bulk workflows remain tested after expansion.

Desktop navigation: sticky header and viewport-height-aware sidebar stay anchored during document scroll. The sidebar uses its own overflow only when required and remains bounded by the workspace grid, preserving the original full-width footer. Existing tablet/mobile navigation is unchanged. Real-scroll regression covers both administrator and member roles at 1024px and 1440px, with long synthetic workspace content and footer visibility assertions.

Eight additional curated colour themes: Amethyst Luxe, Sapphire Gold, Jade Reserve, Rosewood, Graphite Copper, Aurora Violet, Terracotta, Botanical Sage. All nine existing presets remain unchanged. Shared registry automatically populates the existing dropdown, and saved triplets identify the theme without database changes. Browser checks cover the rendered account gradient and foreground in light and dark modes for every preset.
