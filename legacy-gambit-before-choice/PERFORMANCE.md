# Verification — November 6, 2026

This is a new audit of the chess-first overhaul, replacing the October editorial layout's measurements.

## Mobile Lighthouse

- Performance: **99**
- Accessibility: **100**
- Best Practices: **100**
- SEO: **100**

LCP: **1.8 s**. Total Blocking Time: **0 ms**. CLS: **0**.

Lighthouse 13.5.0, installed headless Chrome, mobile preset with simulated throttling. The local preview sends uncompressed, uncached responses. Full configuration and audit details are in lighthouse.report.json and lighthouse.report.html. These local lab scores vary by device, server, and network; production hosting was not changed.

## Payload

- Custom JavaScript, across four small modules: **5,865 bytes gzipped**.
- CSS, across four files: **7,284 bytes gzipped**.
- Initial assets excluding fonts: **77,089 raw bytes**, below 300 KB even without compression.
- The local font adds 37,128 bytes. The 83,705-byte original profile image is lazy loaded when the player chapter is opened. Even including that photo, the non-font total is **160,794 raw bytes**.
- The original résumé PDF loads on request. No third-party script, animation library, chess engine, raster chess art, GIF, video, WebGL, or canvas loads.

Gzip totals sum each file compressed independently, as a static host would do. Full asset measurements are in bundle-sizes.json.

## Six-times CPU slowdown

Measured at 390 × 844 CSS pixels using Chrome DevTools Protocol's 6× slowdown, separately from Lighthouse's simulated mobile network:

- Local LCP: **340 ms**; initial CLS: **0**.
- Initial load contained 1 long task, 233 ms.
- The first move and switch to player commentary produced 419 sampled frames; p95 frame interval **2.90 ms**; **1 frame over 50 ms**.
- This transition included 1 long task, 80 ms. The piece motion completes correctly; the initial commentary switch can briefly hitch under this aggressive throttle. There is no ongoing application animation loop or scroll work.
- Continuing from mobile commentary returns to the board, plays the next move pair, and opens House Rules correctly.

The high sample cadence is a property of this headless desktop host, not a promised physical phone frame rate. The test driver uses requestAnimationFrame only to measure the interval; it is absent from production code. Physical low-end laptop, Android, iOS, and screen-reader testing were not performed. The result should not be represented as a guarantee of zero stutter.

## Behavior and accessibility

- Independently checked every one of the **16 half-moves and resulting positions against chess.js**, including both castles. chess.js is only a QA tool and is not bundled or installed in the site.
- Four source regression tests pass: final Ruy Lopez placement, castling and immutability, flipped coordinates, and chapter/move-pair consistency.
- Browser checks pass: click source/destination; full tour; previous; restart; flip; keyboard square movement and Enter; all nine entries in reading mode; direct chapter URLs.
- House Rules, Hollow Elm, Cue Us In, and Mack remain the four projects. The original biography, skills, work descriptions, education, résumé, and contact links are preserved.
- No horizontal overflow at 320, 375, 390, 768, 1,024, or 1,366 px; desktop screenshot also checked at 1,440 × 1,000.
- axe-core WCAG A/AA checks found **zero violations** in light and dark reading modes. Lighthouse Accessibility is 100; automated checks cover only part of accessibility.
- Reduced motion: no running animations; moves and routing still work. Native links and details plus the static scoresheet expose all nine entries without JavaScript.
- Source/destination touch hit areas are at least 44 × 44 px even when visual board squares are smaller. The other squares are marked unavailable for the guided route, but remain keyboard-navigable for inspection.
- No uncaught browser JavaScript errors in the tour checks.

The board is a guided opening, not a full chess engine. There is no fabricated evaluation, rating, live clock, opponent AI, or checkmate. Users can bypass play with the scoresheet or Read all. Original career dates, including “Present,” have not been independently updated.
