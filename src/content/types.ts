export interface Link {
  label: string;
  href: string;
}

export interface Profile {
  name: string;
  role: string;
  employer: string;
  location: string;
  /** One sentence for the top of the page: what he builds, and where. */
  intro: string;
  /** Used for search results and link previews. */
  description: string;
  about: string[];
  email: string;
  resume: string;
  github: string;
  linkedin: string;
}

/** `YYYY-MM`. A missing end date means the job is current. */
export type Month = `${number}-${number}`;

export interface Role {
  title: string;
  start: Month;
  end?: Month;
  summary?: string;
  points: string[];
}

export interface Employer {
  name: string;
  location: string;
  /** Newest first. */
  roles: Role[];
  /** Work before software. It may be shown in less room. */
  beforeSoftware?: boolean;
}

export interface Education {
  school: string;
  credential: string;
  location: string;
}

export interface SkillGroup {
  label: string;
  skills: string[];
}

/** A picture in public/shots, stored as `<project slug>-<view>-<width>.<ext>`. */
export interface ShotRef {
  view: string;
  alt: string;
  caption: string;
}

/**
 * Text in `body`, `text`, `items` and `caption` may mark code with backticks.
 * Render it with src/shared/Rich.astro.
 */
export type Block =
  | { type: 'text'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'code'; lang: 'ts'; code: string; caption: string }
  | { type: 'shot'; shot: ShotRef };

export interface Section {
  /** Fragment id, unique within the case study. */
  id: string;
  heading: string;
  blocks: Block[];
}

export interface CaseStudy {
  intro: string;
  facts: { label: string; value: string }[];
  sections: Section[];
}

export interface Project {
  slug: string;
  name: string;
  /** What kind of thing it is, in two to four words. */
  kind: string;
  year: string;
  /** One sentence on what it is. */
  summary: string;
  /** Two or three sentences on what was technically hard and how it was solved. */
  challenge: string;
  technologies: string[];
  cover: ShotRef;
  source: { access: 'public'; href: string } | { access: 'private' };
  caseStudy?: CaseStudy;
}

export type ProjectWithCaseStudy = Project & { caseStudy: CaseStudy };

export interface EarlierProject {
  name: string;
  year?: string;
  summary: string;
  technologies: string[];
  link: Link;
}
