import type { ProjectWithCaseStudy } from '../content/index.ts';
import type { Base } from './routes.ts';

/** Props of the three pages that each version provides in src/versions/<version>/. */
export interface HomeProps {
  base: Base;
}

export interface CaseStudyProps {
  base: Base;
  project: ProjectWithCaseStudy;
}

export interface NotFoundProps {
  base: Base;
}
