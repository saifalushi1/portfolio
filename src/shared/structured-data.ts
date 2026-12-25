import { type Project, profile, skillGroups } from '../content/index.ts';
import { caseStudyPath } from './routes.ts';

type JsonLd = Record<string, unknown>;

const personId = (site: URL) => new URL('/#person', site).href;

export function homeStructuredData(site: URL): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': new URL('/#website', site).href,
        url: site.href,
        name: profile.name,
        inLanguage: 'en',
      },
      {
        '@type': 'ProfilePage',
        url: site.href,
        mainEntity: { '@id': personId(site) },
      },
      {
        '@type': 'Person',
        '@id': personId(site),
        name: profile.name,
        jobTitle: profile.role,
        description: profile.description,
        url: site.href,
        email: `mailto:${profile.email}`,
        address: { '@type': 'PostalAddress', addressLocality: 'Chicago', addressRegion: 'IL', addressCountry: 'US' },
        worksFor: { '@type': 'Organization', name: profile.employer },
        sameAs: [profile.github, profile.linkedin],
        knowsAbout: skillGroups.filter(({ label }) => label !== 'Spoken').flatMap(({ skills }) => skills),
      },
    ],
  };
}

export function projectStructuredData(site: URL, project: Project): JsonLd {
  const url = new URL(caseStudyPath('/', project.slug), site).href;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CreativeWork',
        name: project.name,
        description: project.summary,
        url,
        keywords: project.technologies.join(', '),
        author: { '@type': 'Person', '@id': personId(site), name: profile.name, url: site.href },
        ...(project.source.access === 'public' ? { sameAs: project.source.href } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: profile.name, item: site.href },
          { '@type': 'ListItem', position: 2, name: project.name, item: url },
        ],
      },
    ],
  };
}
