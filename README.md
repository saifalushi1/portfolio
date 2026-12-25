# Choose an experience

The root URL now opens a first-visit choice screen:

- **Classic portfolio** at `classic/`: the normal chess-themed portfolio, restored from the previous design and using the current shared content.
- **Chess experience** at `play/`: the interactive Portfolio Gambit.

The optional **Remember my choice on this device** checkbox is checked by default. A saved preference routes returning visitors directly to that version. **Switch experience** in either version opens `?choose=1`, bypassing the saved preference so visitors can choose again. Unchecking the checkbox before selecting clears the preference. Storage failures do not prevent navigation. Both choices work without JavaScript; remembering a choice requires JavaScript and local storage.

The build produces three independent entry points in `dist/`. Upload the entire directory, including `classic/` and `play/`. Each experience loads only its own scripts and styles. No archived directories are needed for building or deployment.

- Landing template: `templates/welcome.mjs`
- Landing interaction and design: `src/welcome.js`, `src/welcome.css`
- Classic template and scripts: `templates/classic/page.mjs`, `src/classic/`
- All entry points: `scripts/build-experiences.mjs` (called by `scripts/build.mjs`)
- Shared content: `content/resumeData.json`, `content/projects.json`

Run `npm run dev` and open the printed root URL. The game architecture and maintenance notes below still apply to `play/`.

---
# The Portfolio Gambit

A chess experience for Saif Alushi's portfolio. The board, scoresheet, and commentary replace the former hero/section/card layout. No runtime dependencies or framework.

```powershell
npm run dev
```

Open `http://127.0.0.1:4173`. This builds once and starts the local server. After an edit, run `npm run build` and refresh. There is no file watcher. `npm start` serves an existing build. Node.js 22+ is recommended; no package installation is needed.

## Experience

- Select the highlighted piece, then its destination, or use **Play**. The visitor's move and Black's reply animate through a legal eight-move Ruy Lopez.
- The scoresheet can jump to any chapter immediately. Nothing is locked behind playing.
- On desktop the board, scoresheet, and commentary share one room. Long entries scroll inside the commentary pane.
- On phones the board and commentary have separate views. A completed move opens the entry; **Play** in its footer returns to the board for the next move.
- Previous, restart, board flip, direct chapter links, and light/dark mode are supported.
- **Read all** reveals every portfolio entry without navigating the game.
- With focus in the grid, arrow keys move among squares and Enter/Space activates them. Outside the grid, left/right arrows step through the opening. All links, views, and controls work with keyboard focus.
- The board follows an annotated line. It is deliberately not a general chess engine, opponent AI, or puzzle. No moves or outcomes are fabricated.

## Structure

```text
content/
  resumeData.json          Existing profile, full bio, 19 skills, career, links
  projects.json            House Rules, Hollow Elm, Cue Us In, Mack
templates/
  layout.mjs               App shell, board grid, player strips, controls
  panels.mjs               Commentary and scoresheet rendering
  pieces.mjs               Shared inline SVG symbols and HTML escaping
src/
  app.js                   Tour controller, navigation, mobile views, reading mode
  game/line.js             Move sequence, chapters, immutable board positions
  game/board.js            Board interaction, coordinates, piece animations
  ui/preferences.js        System/manual theme behavior
  styles/tokens.css        Palette, typography, shared controls
  styles/table.css         Desktop room and mobile views
  styles/board.css         Squares, pieces, move targets
  styles/panels.css        Commentary content
scripts/
  build.mjs                Static HTML and module/asset copying
  serve.mjs                Local HTTP preview
tests/line.test.mjs         Opening regression, castling, coordinates, route checks
public/                    Original résumé, photo, and local display font
dist/                      Static hosting output
```

## Maintain content

Edit the existing data in `content/resumeData.json` for the profile, biography, skills, education, work, and contact links. Full original text is preserved; employment dates are not silently updated. Education without a date is marked “Date not provided.” The old projects in this file are archival; the displayed projects come from `content/projects.json`.

Edit project descriptions, tags, source URLs, and piece artwork in `content/projects.json`. Repo links use the actual local Git remotes; no live-demo links were invented. The project seals are original SVG/CSS compositions, not screenshots. Three.js appears only as a technology tag for projects; it is never loaded by the portfolio.

Adding a new chapter requires its content in `templates/panels.mjs` and a route plus legal move pair in `src/game/line.js`. Update the eight-move labels and tests if extending the game. Keep `chapters` in the same order as rendered panels. The code includes comments at the content and game boundaries.

## Motion, accessibility, and performance

Piece identities remain stable in the DOM. Movement uses the Web Animations API with transform-only keyframes: knights take an L-shaped route and castling moves both pieces. The starting pieces fade into place once; commentary uses short transform/opacity entrances. No scroll listener, per-frame application loop, infinite animation, WebGL, canvas, video, heavy animation dependency, or permanent `will-change` is used.

Reduced motion removes the entrances and moves pieces instantly, including if the preference changes mid-move. The static HTML contains every entry and readable no-JavaScript navigation. Buttons reserve their loading space to avoid layout shift. The two current move targets have minimum 44 px hit areas even on small boards; inactive squares are labeled unavailable for the guided line and remain navigable for board inspection.

One local display font uses `font-display: swap`; the body uses the system Arial/Helvetica stack. The theme follows the system until manually selected and stores the selection when storage is available.

Run `npm test` for four focused game-state regression tests. In a restricted environment that blocks Node's worker process, use `node --test --test-isolation=none tests/*.test.mjs` on a Node version that supports it. The full opening was also compared with chess.js in QA; chess.js is not a site dependency.

Publish only `dist/` with build command `npm run build`. There are no secrets, server requirements, or external scripts. No deployment or Git push is part of this local update.

The preceding editorial design is preserved in the Desktop repository's `legacy-editorial-2026-11-06/`. The earlier React archive remains in `legacy-react/`. See `PERFORMANCE.md` for the fresh measurements and limitations.
