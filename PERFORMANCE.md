# Choice screen verification — November 6, 2026

The root route now serves a choice between the classic portfolio at `classic/` and the chess experience at `play/`.

## New landing screen

Mobile Lighthouse: **100 Performance, 100 Accessibility, 100 Best Practices, 100 SEO**. Largest Contentful Paint: **1.4 s**. Cumulative Layout Shift: **0**. Total Blocking Time: **0 ms**. See the saved `lighthouse.report.json` and `.html` for configuration and details. These are local lab results, not physical-device certification.

The landing screen's custom JS is **932 bytes gzipped** across `welcome.js` and the shared theme module. Its CSS is **3,007 bytes gzipped**. Initial HTML is 4,944 bytes raw, plus 10,167 bytes of JS/CSS, the 227-byte favicon, and a 37,128-byte local font. Neither experience's JS or CSS loads until the visitor selects it. All three routes remain within the original initial-page budget.

## Browser verification

- Both choices navigate to the correct complete experience.
- The classic version has the four requested projects and all 19 skills.
- The game loads and its first legal move opens the player entry.
- Remembering either choice routes later root visits to that version.
- “Switch experience” bypasses the saved preference and shows both choices again.
- Unchecking “Remember my choice” clears the saved mode when selecting a version.
- Both choices work without JavaScript. The game exposes all nine entries without JavaScript.
- Navigation works when local storage is blocked.
- No horizontal overflow on the landing screen, classic version, game, or game reading mode at 320, 390, and 768 px.
- axe-core WCAG A/AA checks found zero violations on the landing screen in light and dark themes.
- No uncaught browser JavaScript errors were observed.
- The four game-state regression tests still pass.

The full navigation results are in `choice-qa.json`. The earlier chess tour's 6× CPU measurements remain in the archived pre-choice report; that benchmark was not repeated for this small navigation change. The two experiences retain their existing reduced-motion behavior. The chooser uses only a short transform hover effect, disabled by reduced-motion preferences.

The build now outputs all three entry points. Deploy the complete `dist/` directory, including its `classic/` and `play/` folders. No deployment or Git push was performed.
