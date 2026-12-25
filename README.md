# Portfolio of Saif Alushi

A static site built with [Astro](https://astro.build). It holds two complete designs of the same content.

## Choose the design

Open `site.config.ts` and set `primaryVersion`:

- `'a'`: projects first, with a 3D chess game beside them.
- `'b'`: typographic, without WebGL.

The chosen one is served at `/`. The other stays available at `/alt/` and is hidden from search engines.

## Run it

Needs Node.js 24.

```sh
npm install
npm run dev       # development server
npm run build     # finished site in dist/
npm run preview   # serves dist/
npm run check     # type checking
npm test          # checks the content and dist/, so build first
npm run images    # rebuilds the icons, the link preview and the portrait
```

## Change the content

All text is in `src/content/`:

- `profile.ts`: introduction, about, jobs, education, skills, links.
- `projects.ts`: the projects, in the order in which they are shown.
- `case-studies/`: the longer pages.

Screenshots are in `public/shots/`, and the résumé is `public/resume.pdf`.

## Publish

Netlify reads `netlify.toml`: it runs `npm run build` and serves `dist/`. Canonical links and link previews use the main address of the Netlify site. `siteUrl` in `site.config.ts` is used for builds anywhere else.

`docs/ARCHITECTURE.md` explains how the parts fit together. The `legacy-*` folders keep earlier designs and are not part of the build.
