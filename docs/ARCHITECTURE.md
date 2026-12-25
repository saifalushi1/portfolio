# Architecture

A static site built with Astro. One set of content is shown by two complete designs.

- **Version A** puts the projects first and has a 3D chess game beside them.
- **Version B** has no WebGL and almost no JavaScript.

`primaryVersion` in `site.config.ts` decides which one is served at `/`. The other one is served at `/alt/`, hidden from search engines. The versions never link to each other.

## Folders

| Path | Holds | Owner |
| --- | --- | --- |
| `site.config.ts` | Choice of version, site address | Foundation |
| `astro.config.ts`, `netlify.toml`, `tsconfig.json` | Build, headers, type checking | Foundation |
| `src/content/` | Every fact and every word about the work, typed | Foundation |
| `src/shared/` | Head tags, structured data, pictures, dates, links | Foundation |
| `src/pages/` | Addresses only; each page renders a component of a version | Foundation |
| `src/versions/a/` | Version A | Version A |
| `src/versions/b/` | Version B | Version B |
| `src/chess/` | Chess rules, engine, worker, scene, controls | Chess |
| `public/shots/` | Screenshots, the portrait and the still picture of the board | Whoever makes the picture |
| `tests/` | Checks of the content and of the finished site; `tests/chess/` belongs to the chess | Foundation |

An owner changes only their own folders. A change that is needed elsewhere should be small, committed on its own and described in the commit message. Styles stay in their version's folder: `src/shared/` has no design of its own.

## What a version provides

Three files, with the props from `src/shared/contract.ts`. `src/pages/` imports them through `#primary` and `#alternate`, so a page only loads the styles and scripts of the version it shows.

| File | Props | Shown at |
| --- | --- | --- |
| `Home.astro` | `base` | `/` or `/alt/` |
| `CaseStudy.astro` | `base`, `project` | `/work/<slug>/` or `/alt/work/<slug>/` |
| `NotFound.astro` | `base` | `/404.html`, primary version only |

Rules for both:

- Build internal links from `base`, with `caseStudyPath(base, slug)` or `` `${base}#work` ``. Never write `/` or `/alt/` by hand.
- Put `<BaseHead>` in the `<head>`. It writes the title, description, canonical link, link preview, icons and structured data.
- The navigation says Work, Experience, About and Contact.
- Take text from `src/content/`. Text there may mark code with backticks, and `<Rich text={...} />` turns those into `<code>`.
- The page must read fully without JavaScript.

## Pictures

`<Shot name="house-rules-table" alt="..." sizes="..." />` finds every file in `public/shots/` called `<name>-<width>.<ext>`, where the extension is `avif`, `webp`, `jpg` or `png`. It writes a `<picture>` with real dimensions, so nothing moves while it loads. AVIF, WebP and one fallback in the same widths are expected. Set `priority` on the one picture that is visible first.

A whole desktop screen is too small to read on a phone. If there is a square cut called `<name>-phone-<width>.<ext>`, windows under 704 px show that instead.

For a project the name is `<slug>-<view>`, and `cover.view` in `src/content/projects.ts` names the main view. The portrait is `saif-portrait`. While files are missing, a grey box stands in and `npm test` fails.

`npm run images` rebuilds the icon sizes, the link previews `public/og-a.png` and `public/og-b.png`, and the portrait from `public/favicon.svg` and `src/assets/`.

## Chess

Version A knows only `src/chess/contract.ts`, `src/chess/index.ts` and `src/chess/Still.astro`.

```ts
const { mountChess } = await import('../../chess/index.ts');
const game = await mountChess(element, { theme: 'dark', size: 'compact' });
still.hidden = true;

game.setTheme('light');
game.setSize('large'); // after the element itself has been resized
game.dispose();
```

Version A is responsible for:

- the element and its width in both sizes, the button that opens the large view, and focus when it opens and closes;
- showing `<Still theme="..." sizes="..." />` until `mountChess` resolves, and a line of text if it rejects;
- importing the chess only when the page has loaded and the board is near the visible area. Nothing outside that `import()` may load Three.js.

The chess is responsible for:

- everything inside the element: board, pieces, controls, move list, messages, keyboard use and announcements;
- its height, which follows from its width and size and must be stable from the first frame;
- a flat board when WebGL is not available;
- leaving page scrolling alone: no wheel handling, and a vertical swipe that starts on the compact board scrolls the page;
- drawing only when something moves and the board is on screen;
- pieces and surfaces made in code, without downloaded models or pictures;
- the still pictures `public/shots/chess-still-light-<width>.<ext>` and `chess-still-dark-<width>.<ext>`, taken from the same scene in the compact size.

So that the controls look at home in the page, the chess inherits the font and reads these custom properties, each with its own fallback: `--chess-text`, `--chess-muted`, `--chess-surface`, `--chess-line`, `--chess-accent`, `--chess-accent-text`.

The game is kept in `sessionStorage` under `chess-game`, so it goes on after a visit to another page and ends with the tab. After a change to the scene, take the still pictures again.

`/chess-workbench/` exists on the development server only. It mounts the chess alone, with buttons to change theme and size and to mount it again.

## Security policy

`netlify.toml` sends a policy that refuses inline scripts, `eval` and other origins. Use `<script>` in an Astro component, which becomes a file; do not use `is:inline`, `onclick` attributes or a CDN. Fonts come from npm (`@fontsource/...` or `@fontsource-variable/...`), imported in the version's own layout. The development server does not send this policy, so check the finished build.

## Several people in this folder at once

Give every command a `LANE`. Each lane has its own output and caches under `.lanes/`, which Git ignores.

| Lane | Port |
| --- | --- |
| `a` | 5331 |
| `b` | 5332 |
| `chess` | 5333 |

```sh
export LANE=a ASTRO_TELEMETRY_DISABLED=1
npm run dev -- --port 5331
npm run build && npm test
npm run preview -- --port 5331
```

Installing packages: `three` and `chess.js` are already there. Before `npm install <package>`, check that nobody else has uncommitted changes in `package.json`, and commit `package.json` and `package-lock.json` straight away.

Commit by path: `git add <paths>` and then `git commit -m "..." -- <paths>`.
