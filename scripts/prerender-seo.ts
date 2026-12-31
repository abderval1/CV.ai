import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_SITE_LANGS,
  SEO_PATH_ALIASES,
  SEO_ROUTE_CONFIGS,
  buildRobotsTxt,
  buildSitemapXml,
  getRouteConfigForTab,
  renderRouteSeoHtml
} from '../src/utils/seoManager';
import {
  SEO_HUB_PAGES,
  renderSeoGuidesIndexHtml,
  renderSeoHubArticleHtml
} from '../src/data/seoHubPages';

const SITE_ORIGIN = 'https://www.resumespec.com';
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const BASE_HTML_PATH = path.join(DIST_DIR, 'index.html');

const ALIAS_DEFAULT_LANG: Record<string, string> = {
  '/create-resume': 'en',
  '/resume-builder': 'en',
  '/create-cv': 'en',
  '/criar-cv': 'pt',
  '/criar-curriculo': 'pt',
  '/fazer-curriculo': 'pt',
  '/crear-curriculum': 'es',
  '/creer-cv': 'fr',
  '/lebenslauf-erstellen': 'de',
  '/crea-curriculum': 'it',
  '/resume-templates': 'en',
  '/cv-templates': 'en',
  '/resume-examples': 'en',
  '/cover-letter-templates': 'en',
  '/cover-letter-examples': 'en',
  '/import-resume': 'en',
  '/ats-checker': 'en',
  '/ats-resume-checker': 'en',
  '/ai-resume-optimizer': 'en',
  '/cover-letter-builder': 'en',
  '/interview-simulator': 'en',
  '/linkedin-optimizer': 'en',
  '/jobs': 'en',
  '/job-search': 'en',
  '/remote-jobs': 'en',
  '/job-tracker': 'en',
  '/application-tracker': 'en',
  '/vagas-emprego': 'pt',
  '/emprego': 'pt',
  '/ofertas-empleo': 'es',
  '/offres-emploi': 'fr',
  '/stellenangebote': 'de',
  '/offerte-lavoro': 'it'
};

// High-value English keyword aliases keep self-referencing canonicals so Google indexes them directly
const SELF_CANONICAL_ALIASES = new Set([
  '/jobs',
  '/remote-jobs',
  '/job-tracker',
  '/resume-templates',
  '/resume-builder',
  '/ats-checker'
]);

function writeFile(targetPath: string, content: string): void {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, content, 'utf-8');
}

function main() {
  if (!fs.existsSync(BASE_HTML_PATH)) {
    console.error(`[prerender-seo] Missing build output: ${BASE_HTML_PATH}`);
    process.exit(1);
  }

  const baseHtml = fs.readFileSync(BASE_HTML_PATH, 'utf-8');
  let generatedCount = 0;

  // 1. Primary routes (default English) + /conta (noindex)
  for (const route of SEO_ROUTE_CONFIGS) {
    const rendered = renderRouteSeoHtml({
      rawHtml: baseHtml,
      pathname: route.path,
      language: 'en',
      origin: SITE_ORIGIN
    });
    const outPath =
      route.path === '/'
        ? BASE_HTML_PATH
        : path.join(DIST_DIR, route.path.replace(/^\/+/, ''), 'index.html');
    writeFile(outPath, rendered);
    generatedCount++;
  }

  // 2. Multilingual SEO aliases (self-canonical for core English keyword hubs, primary route canonical otherwise)
  for (const [aliasPath, tab] of Object.entries(SEO_PATH_ALIASES)) {
    const primaryRoute = getRouteConfigForTab(tab);
    const defaultLang = ALIAS_DEFAULT_LANG[aliasPath] || 'en';
    const canonicalOverride = SELF_CANONICAL_ALIASES.has(aliasPath)
      ? aliasPath
      : primaryRoute.path;
    const rendered = renderRouteSeoHtml({
      rawHtml: baseHtml,
      pathname: aliasPath,
      language: defaultLang,
      origin: SITE_ORIGIN,
      canonicalPathOverride: canonicalOverride
    });
    const outPath = path.join(DIST_DIR, aliasPath.replace(/^\/+/, ''), 'index.html');
    writeFile(outPath, rendered);
    generatedCount++;
  }

  // 3. Localized prerender targets for Vercel ?lang= rewrites (/ __seo/<lang>/<route>.html)
  const localizedLangs = ALL_SITE_LANGS.filter((l) => l !== 'en');
  for (const lang of localizedLangs) {
    for (const route of SEO_ROUTE_CONFIGS) {
      if (!route.indexable) continue;
      const rendered = renderRouteSeoHtml({
        rawHtml: baseHtml,
        pathname: route.path,
        language: lang,
        origin: SITE_ORIGIN
      });
      const fileName = route.path === '/' ? 'index.html' : `${route.path.replace(/^\/+/, '')}.html`;
      const outPath = path.join(DIST_DIR, '__seo', lang, fileName);
      writeFile(outPath, rendered);
      generatedCount++;
    }
    for (const aliasPath of SELF_CANONICAL_ALIASES) {
      const rendered = renderRouteSeoHtml({
        rawHtml: baseHtml,
        pathname: aliasPath,
        language: lang,
        origin: SITE_ORIGIN,
        canonicalPathOverride: aliasPath
      });
      const outPath = path.join(DIST_DIR, '__seo', lang, `${aliasPath.replace(/^\/+/, '')}.html`);
      writeFile(outPath, rendered);
      generatedCount++;
    }
  }

  // 4. Guides index hub (/guides) in all 6 languages
  writeFile(path.join(DIST_DIR, 'guides', 'index.html'), renderSeoGuidesIndexHtml('en', SITE_ORIGIN));
  generatedCount++;
  for (const lang of localizedLangs) {
    writeFile(
      path.join(DIST_DIR, '__seo', lang, 'guides.html'),
      renderSeoGuidesIndexHtml(lang, SITE_ORIGIN)
    );
    generatedCount++;
  }

  // 5. All Competitor Comparisons, ATS/Career Guides & Role CV Guides in all 6 languages
  for (const page of SEO_HUB_PAGES) {
    const cleanRel = page.slug.replace(/^\/+/, '');
    writeFile(
      path.join(DIST_DIR, cleanRel, 'index.html'),
      renderSeoHubArticleHtml(page, 'en', SITE_ORIGIN)
    );
    generatedCount++;
    for (const lang of localizedLangs) {
      writeFile(
        path.join(DIST_DIR, '__seo', lang, `${cleanRel}.html`),
        renderSeoHubArticleHtml(page, lang, SITE_ORIGIN)
      );
      generatedCount++;
    }
  }

  // 6. Generate single-source-of-truth sitemap.xml and robots.txt in dist/ (and sync public/sitemap.xml)
  const sitemapXml = buildSitemapXml(SITE_ORIGIN);
  const robotsTxt = buildRobotsTxt(SITE_ORIGIN);
  writeFile(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml);
  writeFile(path.join(DIST_DIR, 'robots.txt'), robotsTxt);
  if (fs.existsSync(PUBLIC_DIR)) {
    writeFile(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml);
  }

  console.log(
    `[prerender-seo] Generated ${generatedCount} static SEO HTML files + synced sitemap.xml & robots.txt`
  );
}

main();
