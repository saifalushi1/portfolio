// Checks the finished site: run `npm run build` first.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { profile, projectsWithCaseStudy } from '../src/content/index.ts';

const dist = process.env.LANE ? `.lanes/${process.env.LANE}/dist` : 'dist';

const pages = readdirSync(dist, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.html'))
  .map((file) => ({
    name: file.replaceAll('\\', '/'),
    html: readFileSync(path.join(dist, file), 'utf8'),
  }));

const page = (name: string) => {
  const found = pages.find((candidate) => candidate.name === name);
  assert.ok(found, `${name} is missing`);
  return found.html;
};

test('both versions are complete', () => {
  for (const base of ['', 'alt/']) {
    page(`${base}index.html`);
    for (const { slug } of projectsWithCaseStudy) page(`${base}work/${slug}/index.html`);
  }
  page('404.html');
});

test('both home pages answer a recruiter’s questions without JavaScript', () => {
  for (const name of ['index.html', 'alt/index.html']) {
    const html = page(name);
    const facts = [
      profile.name,
      profile.role,
      profile.employer,
      profile.location,
      profile.resume,
      `mailto:${profile.email}`,
      profile.github,
      profile.linkedin,
    ];
    for (const fact of facts) assert.ok(html.includes(fact), `${name} lacks ${fact}`);
    for (const label of ['Work', 'Experience', 'About', 'Contact']) {
      assert.match(html, new RegExp(`<a[^>]*>\\s*${label}\\s*</a>`), `${name} lacks the ${label} link`);
    }
  }
});

test('the versions do not link to each other', () => {
  for (const { name, html } of pages) {
    const links = [...html.matchAll(/<a[^>]*href="([^"]*)"/g)].map(([, href]) => href ?? '');
    const internal = links.filter((href) => href.startsWith('/') && href !== profile.resume);
    const isAlternate = name.startsWith('alt/');
    for (const href of internal) assert.equal(href.startsWith('/alt/'), isAlternate, `${name} links to ${href}`);
  }
});

test('every internal address leads to a file', () => {
  for (const { name, html } of pages) {
    const addresses = [...html.matchAll(/(?:href|src)="(\/[^"#]*)/g)].map(([, address]) => address ?? '');
    const pictures = [...html.matchAll(/srcset="([^"]*)"/g)].flatMap(([, set]) =>
      (set ?? '').split(', ').map((entry) => entry.split(' ')[0] ?? ''),
    );
    for (const address of new Set([...addresses, ...pictures])) {
      const file = address.endsWith('/') ? `${address}index.html` : address;
      assert.ok(existsSync(path.join(dist, file)), `${name} points to ${address}`);
    }
  }
});

test('no picture is missing', () => {
  const missing = pages.flatMap(({ name, html }) =>
    [...html.matchAll(/data-missing-shot="([^"]*)"/g)].map(([, shot]) => `${shot} on ${name}`),
  );
  assert.deepEqual(missing, []);
});

test('no page has an inline script, which the content security policy would refuse', () => {
  for (const { name, html } of pages) {
    const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)].map(([, attributes]) => attributes);
    for (const attributes of scripts) assert.match(attributes ?? '', /application\/ld\+json/, name);
    assert.doesNotMatch(html, /\son[a-z]+="/, `${name} has an inline event handler`);
  }
});

test('no page shows a phone number', () => {
  for (const { name, html } of pages) {
    const text = html.replaceAll(/<(script|style)[\s\S]*?<\/\1>/g, '').replaceAll(/<[^>]*>/g, ' ');
    assert.doesNotMatch(text, /\(?\b\d{3}\)?[-. ]?\d{3}[-. ]?\d{4}\b/, name);
    assert.doesNotMatch(html, /href="tel:/, name);
  }
});

test('only the primary version is offered to search engines', () => {
  for (const { name, html } of pages) {
    const hidden = name.startsWith('alt/') || name === '404.html';
    assert.equal(html.includes('content="noindex"'), hidden, name);
  }
  assert.doesNotMatch(readFileSync(path.join(dist, 'sitemap.xml'), 'utf8'), /\/alt\//);
});
