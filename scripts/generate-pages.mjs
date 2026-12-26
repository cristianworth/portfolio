import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { render } from '../work/ssr/entry-server.js';
import { profile, stackGroups } from '../src/content.ts';
const template = await readFile('dist/index.html', 'utf8');
const origin = 'https://cristianworth.github.io/portfolio/';
const selectedTechnologies = new Set(['C#', '.NET', 'ASP.NET MVC', 'ASP.NET Core', 'React', 'TypeScript', 'Node.js', 'SQL Server', 'PostgreSQL']);
const person = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: profile.name,
  jobTitle: profile.role,
  worksFor: { '@type': 'Organization', name: profile.company },
  url: origin,
  sameAs: [profile.github, profile.linkedin],
  knowsAbout: stackGroups.flatMap((group) => group.technologies.filter((technology) => selectedTechnologies.has(technology))),
};
const csp = "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none';";
const assets = await readdir('dist/assets');
const fontPreloads = ['manrope', 'dm-sans'].map((name) => {
  const matches = assets.filter((asset) => new RegExp(`^${name}-latin-wght-normal-.+\\.woff2$`).test(asset));
  if (matches.length !== 1) throw Error(`Expected exactly one ${name} Latin font, found ${matches.length}`);
  return `<link rel="preload" as="font" type="font/woff2" crossorigin href="/portfolio/assets/${matches[0]}" />`;
}).join('\n');
const pages = [
  {
    page: 'home',
    path: '',
    title: 'Cristian Weissmantel | Desenvolvedor Pleno',
    description:
      'Cristian Weissmantel, desenvolvedor pleno. C#/.NET, React, TypeScript e bancos de dados relacionais. Projetos, demos e cases de desenvolvimento web.',
  },
  {
    page: 'nextage-class',
    path: 'cases/nextage-class/',
    title: 'Nextage Class: agenda e continuidade pedagógica | Cristian Weissmantel',
    description:
      'Case do Nextage Class: recorrência de aulas, continuidade pedagógica e separação entre demonstração e piloto com servidor.',
  },
  {
    page: 'worklog',
    path: 'cases/worklog/',
    title: 'Worklog: revisão de horas e envios parciais | Cristian Weissmantel',
    description:
      'Case do Worklog for Redmine: rascunhos, revisão de horas, recibos e reconciliação de resultados incertos.',
  },
  {
    page: 'creditos',
    path: 'creditos/',
    title: 'Créditos e fontes | Cristian Weissmantel',
    description:
      'Fontes dos cases, créditos das capturas, tipografia e direitos de materiais apresentados neste portfólio.',
  },
  {
    page: '404',
    path: '404',
    title: 'Página não encontrada | Cristian Weissmantel',
    description: 'Encontre os projetos e cases no portfólio de Cristian Weissmantel.',
  },
];
for (const page of pages) {
  const url = origin + (page.page === '404' ? '' : page.path);
  let html = template.replace('<!--app-html-->', render(page.page));
  html = html
    .replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`)
    .replace(/<title>[^<]*<\/title>/, `<title>${page.title}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*/, `$1${page.description}`)
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*/, `$1${page.title}`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*/, `$1${page.description}`)
    .replace(/(<meta\s+property="og:url"\s+content=")[^"]*/, `$1${url}`)
    .replace(/(<link\s+rel="canonical"\s+href=")[^"]*/, `$1${url}`);
  if (page.page === '404')
    html = html.replace('</head>', '<meta name="robots" content="noindex" /></head>');
  else html = html.replace('</head>', `${fontPreloads}\n</head>`);
  if (page.page === 'home')
    html = html.replace('</head>', `<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>\n</head>`);
  const target = page.page === '404' ? 'dist/404.html' : `dist/${page.path}index.html`;
  if (page.page !== '404') await mkdir(`dist/${page.path}`, { recursive: true });
  await writeFile(target, html);
}
await writeFile('dist/.nojekyll', '');
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${origin}sitemap.xml\n`);
await writeFile(
  'dist/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages
    .filter((p) => p.page !== '404')
    .map((p) => `<url><loc>${origin}${p.path}</loc></url>`)
    .join('')}</urlset>\n`,
);
console.log('Prerendered home, two cases, credits and 404.');
