import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { defineConfig } from 'astro/config';
import { primaryVersion, siteUrl } from './site.config.ts';

const versionFolder = (version: string) =>
  fileURLToPath(new URL(`./src/versions/${version}`, import.meta.url));

const chessWorkbench: AstroIntegration = {
  name: 'chess-workbench',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command === 'dev') {
        injectRoute({ pattern: '/chess-workbench', entrypoint: './src/chess/workbench.astro' });
      }
    },
  },
};

// LANE keeps the output and caches apart when several builds or servers run in this folder at once.
const lane = process.env.LANE;

export default defineConfig({
  // Netlify sets URL to the site's main address, so a domain change there needs no code change.
  site: process.env.URL ?? siteUrl,
  outDir: lane ? `./.lanes/${lane}/dist` : './dist',
  cacheDir: lane ? `./.lanes/${lane}/astro` : './node_modules/.astro',
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  integrations: [chessWorkbench],
  vite: {
    cacheDir: lane ? `.lanes/${lane}/vite` : 'node_modules/.vite',
    resolve: {
      alias: {
        '#primary': versionFolder(primaryVersion),
        '#alternate': versionFolder(primaryVersion === 'a' ? 'b' : 'a'),
      },
    },
    build: {
      // Small scripts stay in files, because the content security policy refuses inline scripts.
      assetsInlineLimit: 0,
    },
  },
});
