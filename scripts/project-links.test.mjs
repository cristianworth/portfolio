import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { cases, profile, projects } from '../src/content.ts';

const destinations = {
  nextage: ['nextage-class', 'nextage-class/'],
  worklog: ['worklog-for-redmine', 'worklog-for-redmine/'],
  fitness: ['fitness-lab', 'fitness-lab/?mode=demo'],
  gacha: ['GachaManagement-cloud', 'GachaManagement-cloud/demo/'],
  weather: ['weather-lab', 'weather-lab/'],
};

function assertHttps(value) {
  assert.equal(typeof value, 'string');
  assert.match(value, /^https:\/\/[^\s#]+$/);
  assert.equal(new URL(value).protocol, 'https:');
}

function assertDestinations(items) {
  assert.equal(items.length, Object.keys(destinations).length);
  assert.equal(new Set(items.map((item) => item.id)).size, items.length);
  for (const item of items) {
    const expected = destinations[item.id];
    assert.ok(expected, `Unexpected project: ${item.id}`);
    assertHttps(item.code);
    assertHttps(item.demo);
    assert.equal(item.code, `https://github.com/cristianworth/${expected[0]}`);
    assert.equal(item.demo, `https://cristianworth.github.io/${expected[1]}`);
  }
  assert.equal(new URL(items.find((item) => item.id === 'fitness').demo).searchParams.get('mode'), 'demo');
  assert.ok(new URL(items.find((item) => item.id === 'gacha').demo).pathname.endsWith('/GachaManagement-cloud/demo/'));
}

function anchors(html) {
  return [...html.matchAll(/<a\b([^>]*)>/g)].map((match) => {
    const attributes = Object.fromEntries([...match[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((attribute) => [attribute[1], attribute[2]]));
    return attributes;
  });
}

function assertProtectedLinks(html) {
  const links = anchors(html).filter((link) => link.target === '_blank');
  assert.ok(links.length > 0, 'Expected links opening in a new tab');
  for (const link of links) {
    const rel = new Set((link.rel ?? '').split(/\s+/));
    assert.ok(rel.has('noopener'), 'Missing noopener');
    assert.ok(rel.has('noreferrer'), 'Missing noreferrer');
    assert.match(link['aria-label'] ?? '', /\(nova aba\)/);
  }
}

// Load the real components through Vite without changing the public application API.
const appSource = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true },
  appType: 'custom',
  plugins: [react(), {
    name: 'test-project-components',
    resolveId(id) { return id === 'virtual:project-components' ? '/src/__test_project_components__.tsx' : undefined; },
    load(id) {
      if (id === '/src/__test_project_components__.tsx') {
        return appSource.replace("from './content'", "from '/src/content.ts'") + '\nexport { ProjectPreview, ProjectActions };';
      }
    },
  }],
});
after(() => server.close());
const { ProjectPreview, ProjectActions } = await server.ssrLoadModule('virtual:project-components');
const render = (component, project) => renderToStaticMarkup(createElement(component, { project }));

test('project destinations, case associations, evidence and profile use the expected secure URLs', () => {
  assertDestinations(projects);
  assertHttps(profile.github);
  assertHttps(profile.linkedin);
  for (const study of cases) {
    const project = projects.find((item) => item.id === study.projectId);
    assert.ok(project, `Unknown case project: ${study.projectId}`);
    assert.equal(project.caseSlug, study.slug);
    for (const evidence of study.evidence) assertHttps(evidence.url);
  }
  for (const project of projects.filter((item) => item.caseSlug)) {
    assert.ok(cases.some((study) => study.slug === project.caseSlug && study.projectId === project.id));
  }
});

test('destination mutations are rejected without changing source content', () => {
  const mutations = [
    (copy) => { [copy[0].demo, copy[1].demo] = [copy[1].demo, copy[0].demo]; },
    (copy) => { copy.find((item) => item.id === 'fitness').demo = 'https://cristianworth.github.io/fitness-lab/'; },
    (copy) => { copy.find((item) => item.id === 'gacha').demo = 'https://cristianworth.github.io/GachaManagement-cloud/'; },
  ];
  for (const mutate of mutations) {
    const copy = structuredClone(projects);
    mutate(copy);
    assert.throws(() => assertDestinations(copy));
  }
});

test('rendered preview links include new-tab protections and accessible labels', () => {
  for (const project of projects) {
    const html = render(ProjectPreview, project);
    assertProtectedLinks(html);
    const links = anchors(html);
    assert.equal(links.find((link) => link.class === 'preview-image').href, project.demo);
    assert.equal(links.find((link) => link.class === 'preview-demo').href, project.demo);
    assert.equal(links.find((link) => link.class === 'preview-code').href, project.code);
    for (const token of ['noopener', 'noreferrer']) {
      const mutated = html.replace(`rel="noopener noreferrer"`, `rel="${token === 'noopener' ? 'noreferrer' : 'noopener'}"`);
      assert.throws(() => assertProtectedLinks(mutated), new RegExp(`Missing ${token}`));
    }
  }
});

test('a project without a demo renders code links without empty or broken demo links', () => {
  const project = { ...projects[0], demo: undefined };
  for (const component of [ProjectPreview, ProjectActions]) {
    const links = anchors(render(component, project));
    assert.ok(links.some((link) => link.href === project.code));
    assert.ok(links.every((link) => typeof link.href === 'string' && link.href.length > 0));
    assert.ok(!links.some((link) => link.class === 'preview-demo' || link.href === 'undefined'));
    if (component === ProjectPreview) {
      assert.equal(links.find((link) => link.class === 'preview-image').href, project.code);
      assertProtectedLinks(render(component, project));
    }
  }
});
