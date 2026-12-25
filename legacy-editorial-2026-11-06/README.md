# Saif Alushi — portfolio

A static chess-themed portfolio. No runtime dependencies, third-party scripts, React, jQuery, WebGL, or canvas. Requires Node.js 18 or newer to build and preview.

```powershell
npm run build
npm start
```

Open `http://127.0.0.1:4173`. `npm run dev` builds once and starts the same preview; after editing, run `npm run build` again and refresh. It does not run a file watcher. No dependency installation is necessary.

## Edit content

- **Profile, about, skills, work, education, social links:** `content/resumeData.json`. This retains the original portfolio data, including the superseded projects as an archive; displayed projects come from the separate file below. The full biography and work descriptions appear in native expandable sections.
- **Displayed projects:** `content/projects.json`. Add an object using the existing fields: `title`, `slug`, `piece`, `label`, `type`, `description`, `tags`, and `repo`. `piece` can be `pawn`, `knight`, `bishop`, `rook`, `queen`, or `king`. The four existing artworks are selected by slug; an additional slug uses the chat illustration until customized in the build template. `piece` is reserved metadata for alternate artwork; category pieces appear in the skills grid.
- **Skill categories:** `groupFor()` in `scripts/build.mjs`. Piece shapes represent categories, never self-assessed proficiency. Add names to `resume.skills` in the profile JSON and map their category here.
- **Timeline:** add an item to `resume.work` or `resume.education` in the profile JSON. Keep list order intentional; dates are displayed as supplied. Missing education dates display “Date not provided.” Decorative chess notation is editorial and does not describe a playable game.
- **Layout and SVG piece symbols:** `scripts/build.mjs`. HTML is generated at build time, so content works with JavaScript disabled.
- **Colors, responsive layout, animation:** `src/styles.css`.
- **Theme and interaction:** `src/main.js`.
- **Résumé/photo/font:** `public/resume.pdf`, `public/profile.jpg`, and `public/display.woff`. The locally hosted Libre Baskerville regular face and system Arial stack use two families. Italics are browser-synthesized. The original font is retained from the portfolio.

Run `npm run build` after every content or source edit. Publish only the contents of `dist/` to a static host; no server, environment variables, or backend is required for the website. Set the host build command to `npm run build` and output folder to `dist`. If a previous host is configured for Create React App's `build/` folder, update it before deployment.

## Interaction and accessibility

Hero pieces use staggered CSS transforms once. Native CSS view timelines move sections into place; IntersectionObserver provides the fallback. Native view timelines follow the scroll position, so they can replay when scrolling back. The fallback reveals each item once. Hover/touch/keyboard interactions use native anchors and details/summary. Skills open with Enter/Space or a tap, and Escape closes them. Career entries and the complete biography remain accessible with no JS.

The theme follows the system until manually selected, then stores the preference when local storage is available. Reduced motion removes animation and smooth scrolling. All motion uses transform and opacity; there are no scroll listeners, continuous loops, persistent `will-change`, or optional puzzle downloads.

The project illustrations are original HTML/CSS/SVG compositions, not screenshots. The displayed projects are House Rules, Hollow Elm, Cue Us In, and Mack; descriptions and tags came from their local README and package files. All project links point to the GitHub remotes; no public demo URL was fabricated. Project dependencies such as Three.js are labels only: this portfolio does not load them.

## Migration

When installed in the original Desktop repository, the previous React source, public assets, package files, and README are preserved in `legacy-react/`, including the pre-existing uncommitted changes. The Git history and existing `node_modules` are retained. Old dependencies are no longer used by the new build. There is also a pre-migration backup delivered alongside the redesign.

See `PERFORMANCE.md` and the saved Lighthouse report for measured results and testing limits. The optional chess puzzle was intentionally deferred per the approved plan. No hosting settings, Git commits, pushes, or public deployment are part of this local implementation.
