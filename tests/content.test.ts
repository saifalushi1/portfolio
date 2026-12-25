import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  earlierProjects,
  education,
  employers,
  profile,
  projects,
  projectsWithCaseStudy,
  skillGroups,
} from '../src/content/index.ts';

const everything = JSON.stringify({ earlierProjects, education, employers, profile, projects, skillGroups });

test('the content holds no phone number', () => {
  assert.doesNotMatch(everything, /(?:\+?1[-. ]?)?\(?\d{3}\)?[-. ]?\d{3}[-. ]?\d{4}\b/);
});

test('the projects keep their order and the first three have a case study', () => {
  assert.deepEqual(
    projects.map(({ slug }) => slug),
    ['house-rules', 'cut-to-us', 'cue-us-in', 'hollow-elm'],
  );
  assert.deepEqual(
    projectsWithCaseStudy.map(({ slug }) => slug),
    ['house-rules', 'cut-to-us', 'cue-us-in'],
  );
});

test('Cut to Us is private and has no link to its code', () => {
  const project = projects.find(({ slug }) => slug === 'cut-to-us');
  assert.deepEqual(project?.source, { access: 'private' });
  assert.doesNotMatch(JSON.stringify(project), /https?:/);
});

test('jobs run from newest to oldest and end after they start', () => {
  const roles = employers.flatMap((employer) => employer.roles);
  const starts = roles.map(({ start }) => start);
  assert.deepEqual(starts, starts.toSorted().reverse());
  for (const { start, end } of roles) assert.ok(!end || start < end);
});

test('section ids are unique within a case study and code marks are closed', () => {
  for (const { caseStudy } of projectsWithCaseStudy) {
    const ids = caseStudy.sections.map(({ id }) => id);
    assert.equal(new Set(ids).size, ids.length);
    const texts = [
      caseStudy.intro,
      ...caseStudy.facts.map(({ value }) => value),
      ...caseStudy.sections.flatMap(({ blocks }) =>
        blocks.flatMap((block) => {
          if (block.type === 'text') return [block.text];
          if (block.type === 'list') return block.items;
          return block.type === 'code' ? [block.caption] : [block.shot.caption];
        }),
      ),
    ];
    for (const text of texts) assert.equal(text.split('`').length % 2, 1, text);
  }
});
