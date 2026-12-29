# V8.2 — Universal Responsive Experience

- Preserve all existing route permissions, scanning/recognition, circulation and account logic.
- The shared responsive stylesheet uses fluid grids, container queries, safe-area insets, scoped viewport and touch-control improvements, and compact tablet navigation. Full-screen phone AI continues to use the existing visual viewport-aware controller.
- Inventory Auto chooses cards below 1200 CSS pixels and a table on wider screens; explicit Cards/Table selection persists under a new preference key. Old releases automatically saved a default even without a user's choice, so V8.2 starts in Auto once. Table mode remains available on mobile.
- Mobile scanning opens the device's native rear camera through the existing capture input; no new camera permissions, OCR service or custom camera driver.
- Existing public pages, authenticated pages and AI interactions are tested with synthetic data. Chromium resizing is not equivalent to physical device, foldable hinge, Safari keyboard or installed PWA testing. No production database changes.
- Vercel preview deployment is disabled for this branch.
