# V8.14 data-grid and Review Studio release

Compact, theme-aware native data grids for inventory, scanned books, loans, attendance and administration; notification cards use the same compact spacing without converting their distinct alert workflow into a table. Corrected resize controls with desktop keyboard and pointer support; touch/phone disables resizing and avoids frozen columns consuming the viewport. Title and author values wrap in read mode and activate the existing inline editor only on demand. Conservative metadata flags are advisory and do not change stored records. Review search/filter/bulk controls precede the queue on every viewport. No preview deployments or schema changes.

Signed-in sidebar removes repeated workspace/overview headings, duplicate settings button and role banner. The account footer retains identity, role and sign-out; navigation groups use flat theme-aware disclosure headings. Admin weekly-pick management and the public reading pick have distinct labels. Filename-like and suspect OCR titles require human verification; existing records are not rewritten. Resize controls preserve a 24px hit area while drawing only a thin divider.

Pinned favourites now relocate existing navigation buttons rather than create copies. The collapsed sidebar preserves the pinned destination, while unpinning restores its original position. Removed the redundant Review tools jump and duplicate member sign-out; prevented Auto view label wrapping.

Navigation polish: actual rounded SVG chevrons, expanded/collapsed rotation, quiet theme-aware hover, distinct selected state, keyboard focus indicators, and reduced-motion support. Browser regression tests exercise disclosure and hover.
