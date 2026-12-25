import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

const SEO_ORIGIN = 'https://www.resumespec.com';

const SEO_SUBROUTES: Array<{
  slug: string;
  title: string;
  description: string;
  keywords: string;
}> = [
  {
    slug: 'modelos-cv',
    title: 'ATS & Harvard A4 Resume Templates — ResumeSpec',
    description:
      'Browse ATS-verified executive A4 resume templates built for Workday, Greenhouse, and Taleo. Harvard, Modern, and Europass layouts in Word & PDF.',
    keywords: 'ats resume templates, harvard cv template, europass resume template, executive resume layout',
  },
  {
    slug: 'exemplos-cv',
    title: 'Executive Resume Examples by Sector — ResumeSpec',
    description:
      'Inspect real-world executive resume examples across Tech, C-Suite, Finance, Healthcare, and Academia formatted with quantifiable Google XYZ metrics.',
    keywords: 'executive resume examples, c-level cv sample, tech director resume example, finance cv sample',
  },
  {
    slug: 'modelos-carta',
    title: 'Executive Cover Letter Templates — ResumeSpec',
    description:
      'Clean A4 executive and ATS cover letter templates ready to tailor, translate into 5 languages, and export as Word (.docx) or PDF.',
    keywords: 'executive cover letter template, ats cover letter format, professional cover letter docx',
  },
  {
    slug: 'exemplos-carta',
    title: 'Professional Cover Letter Examples — ResumeSpec',
    description:
      'Explore proven cover letter samples for technology, finance, executive leadership, career transition, and entry-level roles.',
    keywords: 'cover letter examples, executive cover letter sample, career change cover letter',
  },
  {
    slug: 'editor',
    title: 'Live A4 Resume Editor & Word Export — ResumeSpec',
    description:
      'Edit your A4 resume with live page preview, typography spacing controls, 5-language AI translation, and instant Word (.docx) and PDF export.',
    keywords: 'online resume editor, live a4 cv builder, export resume to word docx',
  },
  {
    slug: 'importar-curriculo',
    title: 'Import LinkedIn or PDF to Resume — ResumeSpec',
    description:
      'Convert LinkedIn profiles, legacy PDFs, or raw career notes into a structured, ATS-compliant executive resume in seconds.',
    keywords: 'linkedin to resume converter, pdf to editable cv, ai resume parser',
  },
  {
    slug: 'radar-ats',
    title: 'ATS Radar & Job Match Checker — ResumeSpec',
    description:
      'Scan your resume against any job description, uncover missing keywords, and boost your ATS match score for Workday, Greenhouse, and Taleo.',
    keywords: 'ats resume checker, job match score, ats keyword analyzer, workday ats test',
  },
  {
    slug: 'vagas',
    title: 'Matched Jobs for Your Resume — ResumeSpec',
    description:
      'Discover remote and global job openings matched to your resume skills and tailor your application in one click.',
    keywords: 'matched remote jobs, resume job matching, executive job search',
  },
  {
    slug: 'otimizador-ia',
    title: 'Google XYZ AI Resume Optimizer — ResumeSpec',
    description:
      'Transform passive job duties into high-impact achievements using executive action verbs and the Google XYZ formula.',
    keywords: 'ai resume optimizer, google xyz formula bullets, executive resume writer',
  },
  {
    slug: 'carta-apresentacao',
    title: 'AI Executive Cover Letter Builder — ResumeSpec',
    description:
      'Generate tailored executive cover letters matched to any job posting, translate across 5 languages, and export in Word (.docx) or PDF.',
    keywords: 'ai cover letter generator, executive motivation letter, cover letter word export',
  },
  {
    slug: 'simulador-entrevista',
    title: 'AI STAR Interview Simulator — ResumeSpec',
    description:
      'Practice behavioral and leadership interview questions tailored to your CV with structured STAR method feedback.',
    keywords: 'ai interview simulator, star method practice, executive interview prep',
  },
];

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function seoRoutePrerenderPlugin(): Plugin {
  return {
    name: 'resumespec-seo-route-prerender',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(import.meta.dirname, 'dist');
      const indexHtmlPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexHtmlPath)) return;

      const baseHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
      for (const route of SEO_SUBROUTES) {
        const routeUrl = `${SEO_ORIGIN}/${route.slug}`;
        const safeTitle = escapeHtmlAttr(route.title);
        const safeDesc = escapeHtmlAttr(route.description);
        const safeKeywords = escapeHtmlAttr(route.keywords);

        let html = baseHtml
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
          .replace(
            /<meta name="description" content="[^"]*"\s*\/?>/,
            `<meta name="description" content="${safeDesc}" />`,
          )
          .replace(
            /<meta name="keywords" content="[^"]*"\s*\/?>/,
            `<meta name="keywords" content="${safeKeywords}" />`,
          )
          .replace(
            /<meta property="og:title" content="[^"]*"\s*\/?>/,
            `<meta property="og:title" content="${safeTitle}" />`,
          )
          .replace(
            /<meta property="og:description" content="[^"]*"\s*\/?>/,
            `<meta property="og:description" content="${safeDesc}" />`,
          )
          .replace(
            /<meta property="og:url" content="[^"]*"\s*\/?>/,
            `<meta property="og:url" content="${routeUrl}" />`,
          )
          .replace(
            /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
            `<meta name="twitter:title" content="${safeTitle}" />`,
          )
          .replace(
            /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
            `<meta name="twitter:description" content="${safeDesc}" />`,
          )
          .replace(
            /<link rel="canonical" href="[^"]*"\s*\/?>/,
            `<link rel="canonical" href="${routeUrl}" />`,
          )
          .replace(
            /<link rel="alternate" hreflang="en" href="[^"]*"\s*\/?>/,
            `<link rel="alternate" hreflang="en" href="${routeUrl}" />`,
          )
          .replace(
            /<link rel="alternate" hreflang="pt" href="[^"]*"\s*\/?>/,
            `<link rel="alternate" hreflang="pt" href="${routeUrl}?lang=pt" />`,
          )
          .replace(
            /<link rel="alternate" hreflang="es" href="[^"]*"\s*\/?>/,
            `<link rel="alternate" hreflang="es" href="${routeUrl}?lang=es" />`,
          )
          .replace(
            /<link rel="alternate" hreflang="fr" href="[^"]*"\s*\/?>/,
            `<link rel="alternate" hreflang="fr" href="${routeUrl}?lang=fr" />`,
          )
          .replace(
            /<link rel="alternate" hreflang="de" href="[^"]*"\s*\/?>/,
            `<link rel="alternate" hreflang="de" href="${routeUrl}?lang=de" />`,
          )
          .replace(
            /<link rel="alternate" hreflang="it" href="[^"]*"\s*\/?>/,
            `<link rel="alternate" hreflang="it" href="${routeUrl}?lang=it" />`,
          )
          .replace(
            /<link rel="alternate" hreflang="x-default" href="[^"]*"\s*\/?>/,
            `<link rel="alternate" hreflang="x-default" href="${routeUrl}" />`,
          )
          .replace(
            /<noscript>\s*<main[^>]*>\s*<h1>[\s\S]*?<\/h1>\s*<p>[\s\S]*?<\/p>/,
            `<noscript>\n      <main style="max-width:760px;margin:40px auto;padding:24px;font-family:system-ui,sans-serif;color:#0f172a">\n        <h1>${safeTitle}</h1>\n        <p>${safeDesc}</p>`,
          );

        fs.writeFileSync(path.join(distDir, `${route.slug}.html`), html, 'utf-8');
      }
    },
  };
}

export default defineConfig(() => {
  const disableHmr = process.env.DISABLE_HMR === 'true';
  return {
    plugins: [react(), tailwindcss(), seoRoutePrerenderPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: !disableHmr,
      ws: disableHmr ? (false as const) : undefined,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: disableHmr ? null : {},
    },
  };
});
