import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { profile, stackGroups } from '../src/content.ts';
const pages = [
  'index.html',
  'cases/nextage-class/index.html',
  'cases/worklog/index.html',
  'creditos/index.html',
  '404.html',
];
const docs = new Map(
  await Promise.all(pages.map(async (p) => [p, await readFile(`dist/${p}`, 'utf8')])),
);
let checked = 0;
const descriptions = new Set();
for (const [file, html] of docs) {
  if ((html.match(/<meta property="og:site_name" content="Cristian Weissmantel"\s*\/>/g) || []).length !== 1)
    throw Error(`${file}: missing or duplicate og:site_name`);
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (schemas.length !== (file === 'index.html' ? 1 : 0))
    throw Error(`${file}: unexpected JSON-LD count`);
  if (file === 'index.html') {
    const person = JSON.parse(schemas[0][1]);
    const selected = new Set(['C#', '.NET', 'ASP.NET MVC', 'ASP.NET Core', 'React', 'TypeScript', 'Node.js', 'SQL Server', 'PostgreSQL']);
    const expected = {
      '@context': 'https://schema.org', '@type': 'Person', name: profile.name, jobTitle: profile.role,
      worksFor: { '@type': 'Organization', name: profile.company },
      url: 'https://cristianworth.github.io/portfolio/', sameAs: [profile.github, profile.linkedin],
      knowsAbout: stackGroups.flatMap((group) => group.technologies.filter((technology) => selected.has(technology))),
    };
    if (JSON.stringify(person) !== JSON.stringify(expected)) throw Error(`${file}: invalid Person schema`);
  }
  if (!/<meta\s+http-equiv="Content-Security-Policy"\s+content="[^"]+"\s*\/>/i.test(html))
    throw Error(`${file}: missing Content Security Policy`);
  if (!/<meta\s+name="referrer"\s+content="strict-origin-when-cross-origin"\s*\/>/i.test(html))
    throw Error(`${file}: missing referrer policy`);
  for (const [tag] of html.matchAll(/<script\b[^>]*>/gi)) {
    if (!/\ssrc\s*=\s*(?:"[^"]+"|'[^']+'|[^\s>]+)/i.test(tag) &&
        !/\stype\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json')/i.test(tag))
      throw Error(`${file}: inline executable script`);
  }
  if (file !== '404.html') {
    for (const font of ['manrope', 'dm-sans']) {
      const preload = new RegExp(`<link rel="preload" as="font" type="font/woff2" crossorigin href="/portfolio/assets/${font}-latin-wght-normal-[^"]+\\.woff2"\\s*/?>`, 'g');
      if ((html.match(preload) || []).length !== 1) throw Error(`${file}: missing or duplicate ${font} font preload`);
    }
  }
  const description = html.match(/<meta\s+name="description"\s+content="([^"]+)"/)?.[1];
  const socialDescription = html.match(/<meta\s+property="og:description"\s+content="([^"]+)"/)?.[1];
  if (!description || description !== socialDescription || descriptions.has(description)) {
    throw Error(`${file}: missing, duplicate or inconsistent page descriptions`);
  }
  descriptions.add(description);
  if ((html.match(/<h1[ >]/g) || []).length !== 1) throw Error(`${file}: expected one h1`);
  if (html.includes('<!--app-html-->') || !html.includes('id="conteudo"'))
    throw Error(`${file}: missing prerendered content`);
  const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
  if (!canonical?.startsWith('https://cristianworth.github.io/portfolio/'))
    throw Error(`${file}: invalid canonical`);
  for (const [, raw] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (/^(?:https?:|mailto:|data:)/.test(raw)) continue;
    const url = new URL(raw, `https://example.org/portfolio/${file}`);
    let relative = decodeURIComponent(url.pathname.replace(/^\/portfolio\//, ''));
    if (relative === '' || relative.endsWith('/')) relative += 'index.html';
    const target = path.resolve('dist', relative);
    if (!target.startsWith(path.resolve('dist') + path.sep))
      throw Error(`Invalid local link ${raw}`);
    await access(target);
    if (url.hash && relative.endsWith('.html')) {
      const targetHtml = await readFile(target, 'utf8');
      if (!targetHtml.includes(`id="${url.hash.slice(1)}"`))
        throw Error(`${file}: missing anchor ${raw}`);
    }
    checked++;
  }
}
console.log(
  `Verified ${pages.length} prerendered pages and ${checked} local asset/link/anchor references.`,
);
