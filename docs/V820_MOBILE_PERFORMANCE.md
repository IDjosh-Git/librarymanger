# V8.20 — mobile rendering and layout stability

Baseline V8.19.1 Lighthouse lab: mobile sign-in LCP 8.44s, performance 56, CLS 0; collection mobile LCP 8.29s, performance 33, CLS 1.014; weekly pick 7.08s; reading guide 6.90s. Largest layout shifts were account navigation (0.578) and footer (0.435). Main sign-in unused CSS ~710 KiB; public pages also shipped authenticated CSS.

Conservative positive selector partition (including all-positive :is/:where), public page scope pruning, unused generated tone declarations based on retained CSS and runtime source references, system font fallback, early image discovery, and a bounded secure resume shell for returning/deep-linked accounts. Preserve complete original CSS before role activation, auth and database policy, and existing retry flows. No preview or database migration. Compare lab measurements with baseline after CI; do not claim field Core Web Vitals.
