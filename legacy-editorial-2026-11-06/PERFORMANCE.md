# Verification — October 16, 2026

Tested locally in installed headless Chrome, with Lighthouse 13's mobile preset and an additional Chrome DevTools Protocol 6× CPU slowdown test. This is a local desktop measurement, not a certification on a physical low-end laptop or phone.

## Mobile Lighthouse

| Category | Score |
| --- | ---: |
| Performance | 100 |
| Accessibility | 100 |
| Best practices | 100 |
| SEO | 100 |

Largest Contentful Paint: **1.6 s**. Total Blocking Time: **0 ms**. Cumulative Layout Shift: **0**. Full configuration, browser version, warnings, and audit details are in `lighthouse.report.json` and `lighthouse.report.html`. Lighthouse results can vary with the machine, hosting, and network. The preview server intentionally disables caching; production hosting can add appropriate cache/compression headers.

## Sizes

| Asset | Raw bytes | Gzip bytes |
| --- | ---: | ---: |
| HTML, including piece symbols and content | 30,228 | 6,439 |
| Custom CSS | 22,337 | 5,718 |
| Custom JavaScript | 2,843 | 1,099 |
| Favicon | 227 | 194 |
| Profile photo, lazy loaded | 83,705 | 75,791 |
| Local display font | 37,128 | 37,137 |
| Résumé PDF, on request | 83,871 | 81,115 |

The measured initial resources excluding fonts total **139,340 raw bytes** (HTML + CSS + JS + favicon + profile photo). This includes the photo even when the browser preloads it near the viewport. It is below the 300 KB budget even without HTTP compression. The font adds 37,128 bytes. The résumé loads only after following its link. No third-party scripts, raster chess assets, GIFs, animation libraries, or puzzle packages load.

Gzip values are calculated with Node's gzip utility; the local preview serves uncompressed responses. `bundle-sizes.json` contains the machine-readable measurements.

## Six-times CPU slowdown

At 390 × 844 CSS pixels, using Chrome's `Emulation.setCPUThrottlingRate` at 6:

- Observed local LCP: **548 ms**; layout shift: **0**; no measured tasks over 50 ms during initial load.
- A four-second requestAnimationFrame-driven scroll through the page produced **1,442 frames**, a **2.90 ms p95 frame interval**, **zero frames over 50 ms**, and **zero long tasks**.
- The scroll driver exists only in the QA script; production uses no scroll listener or JS animation loop.

The unusually high frame count reflects this host's headless rendering cadence. It supports “no observed stutter in this test,” not a promise of the same frame rate on real devices. The local load measurement has no simulated mobile network delay; Lighthouse's separate mobile network simulation is the 1.6 s result above.

## Functional and accessibility checks

- Four requested projects and all 19 original skills are present.
- No horizontal overflow at 320, 375, 390, 768, 1,024, or 1,440 px.
- Theme toggle works and its manual selection survives reload.
- Skill controls open with Enter and close with Escape; native details provide tap and keyboard access.
- axe-core WCAG A/AA checks: **zero violations** in both light and dark mode.
- Reduced motion: **zero running animations**, with all reveal sections visible.
- JavaScript disabled: all four projects, 19 skills, and section content remain visible and usable.
- IntersectionObserver fallback: all 15 initially pending sections reveal while scrolling.
- At 320 px, all visible interactive targets meet the 44 × 44 px minimum; board squares remain square.
- System dark mode is selected when no manual preference exists.
- No browser JavaScript exceptions during the checks.

Automated accessibility checks cover only part of accessibility. Keyboard controls were exercised; a full screen-reader session and tests on physical Safari/iOS/Android devices were not performed. The original employment dates and biography are preserved, including “Present”; they have not been independently updated. The General Assembly date remains explicitly missing.
