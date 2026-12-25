export type Version = 'a' | 'b';

/** The version served at `/`. The other one is served at `/alt/`. */
export const primaryVersion: Version = 'a';

/** Used for canonical links, the sitemap and link previews when a build has no `URL` from Netlify. */
export const siteUrl = 'https://safesushi.com';
