export type Version = 'a' | 'b';

/** The version served at `/`. The other one is served at `/alt/`. */
export const primaryVersion: Version = 'a';

/**
 * Used for canonical links, the sitemap and link previews when a build has no `URL` from Netlify.
 * On 24 December 2026 this domain led to a page that sells domains, and the site itself was at saifsushi.com.
 */
export const siteUrl = 'https://safesushi.com';
