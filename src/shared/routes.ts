/** Where a version is mounted. Pages pass it down, and every internal link is built from it. */
export type Base = '/' | '/alt/';

export const caseStudyPath = (base: Base, slug: string) => `${base}work/${slug}/`;

/** Both versions hold the same content, so search engines are pointed at the one under `/`. */
export const canonicalPath = (path: string) => path.replace(/^\/alt\//, '/');
