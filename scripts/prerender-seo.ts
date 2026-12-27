import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_SITE_LANGS,
  SEO_PATH_ALIASES,
  SEO_ROUTE_CONFIGS,
  getRouteConfigForTab,
  renderRouteSeoHtml
} from '../src/utils/seoManager';

const SITE_ORIGIN = 'https://www.resumespec.com';
const DIST_DIR = path.resolve(process.cwd(), 'dist');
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
  '/ats-checker': 'en',
  '/jobs': 'en',
  '/job-search': 'en',
  '/remote-jobs': 'en',
  '/vagas-emprego': 'pt',
  '/emprego': 'pt',
  '/ofertas-empleo': 'es',
  '/offres-emploi': 'fr',
  '/stellenangebote': 'de',
  '/offerte-lavoro': 'it'
};

function writeHtmlFile(targetPath: string, content: string): void {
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
    writeHtmlFile(outPath, rendered);
    generatedCount++;
  }

  // 2. Multilingual SEO aliases (canonical points to primary route in natural language)
  for (const [aliasPath, tab] of Object.entries(SEO_PATH_ALIASES)) {
    const primaryRoute = getRouteConfigForTab(tab);
    const defaultLang = ALIAS_DEFAULT_LANG[aliasPath] || 'en';
    const rendered = renderRouteSeoHtml({
      rawHtml: baseHtml,
      pathname: aliasPath,
      language: defaultLang,
      origin: SITE_ORIGIN,
      canonicalPathOverride: primaryRoute.path
    });
    const outPath = path.join(DIST_DIR, aliasPath.replace(/^\/+/, ''), 'index.html');
    writeHtmlFile(outPath, rendered);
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
      writeHtmlFile(outPath, rendered);
      generatedCount++;
    }
  }

  console.log(`[prerender-seo] Generated ${generatedCount} static SEO HTML files in dist/`);
}

main();
