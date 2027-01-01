import type { CVData } from '../types/cv';
import type {
  CareerPilotApplication,
  CareerPilotDocCategory,
  CareerPilotDocumentItem
} from '../types/careerpilot';

export interface RequiredDocCheck {
  category: CareerPilotDocCategory;
  labelEn: string;
  labelPt: string;
  required: boolean;
  matchedDoc?: CareerPilotDocumentItem;
}

export function detectRequiredDocuments(
  app: CareerPilotApplication,
  vaultDocs: CareerPilotDocumentItem[]
): RequiredDocCheck[] {
  const combined = [
    app.jobDescription || '',
    ...(app.missingRequirements || []),
    ...(app.mappedFields || []).filter((f) => f.category === 'document_upload').map((f) => f.fieldLabel)
  ]
    .join(' ')
    .toLowerCase();

  const findDoc = (cat: CareerPilotDocCategory) => vaultDocs.find((d) => d.category === cat);

  const checks: RequiredDocCheck[] = [
    {
      category: 'cv',
      labelEn: 'Resume / CV (PDF or DOCX)',
      labelPt: 'Currículo / CV (PDF ou DOCX)',
      required: true,
      matchedDoc: findDoc('cv')
    },
    {
      category: 'cover_letter',
      labelEn: 'Cover Letter / Motivation Letter',
      labelPt: 'Carta de Apresentação / Motivação',
      required: /cover letter|motivation letter|carta de apresenta|carta de motiva/.test(combined) || Boolean(app.coverLetter),
      matchedDoc: findDoc('cover_letter')
    }
  ];

  if (/diploma|degree|transcript|academic|certificad|licenciatura|mestrado|bacharel/.test(combined)) {
    checks.push({
      category: 'degree',
      labelEn: 'Academic Degree / Transcript',
      labelPt: 'Diploma / Certificado Académico',
      required: true,
      matchedDoc: findDoc('degree')
    });
  }
  if (/certificat|pmp|aws|azure|cfa|cpa|license|licen[cç]a/.test(combined)) {
    checks.push({
      category: 'certificate',
      labelEn: 'Professional Certificates',
      labelPt: 'Certificados Profissionais',
      required: true,
      matchedDoc: findDoc('certificate')
    });
  }
  if (/passport|national id|identidade|bi\b|passaporte|visa|work permit|autoriza[cç][aã]o de trabalho/.test(combined)) {
    checks.push({
      category: 'work_auth',
      labelEn: 'Work Authorization / Visa / ID',
      labelPt: 'Autorização de Trabalho / Visto / ID',
      required: true,
      matchedDoc: findDoc('work_auth') || findDoc('id_passport')
    });
  }
  if (/reference|refer[eê]ncia|referee/.test(combined)) {
    checks.push({
      category: 'references',
      labelEn: 'Professional References',
      labelPt: 'Referências Profissionais',
      required: true,
      matchedDoc: findDoc('references')
    });
  }
  if (/portfolio|github|behance|work sample|portf[oó]lio/.test(combined)) {
    checks.push({
      category: 'portfolio',
      labelEn: 'Portfolio / Work Samples',
      labelPt: 'Portfólio / Amostras de Trabalho',
      required: false,
      matchedDoc: findDoc('portfolio')
    });
  }

  return checks;
}

export interface CareerPilotRunnerPacket {
  generatedAt: string;
  aiBridge?: {
    apiOrigin: string;
    authToken: string;
  };
  safetyPolicy: {
    autoSubmit: false;
    requireHumanApprovalBeforeSubmit: true;
    bypassCaptchaOrMfa: false;
    storePasswords: false;
  };
  profile: {
    fullName: string;
    firstName: string;
    lastName: string;
    title: string;
    email: string;
    phone: string;
    location: string;
    city: string;
    country: string;
    linkedin: string;
    website: string;
    summary: string;
    languages: Array<{ name: string; level: string }>;
    experiences: Array<{
      role: string;
      company: string;
      period: string;
      startMonth: string;
      startYear: string;
      endMonth: string;
      endYear: string;
      current: boolean;
      location: string;
      description: string;
    }>;
    educations: Array<{
      degree: string;
      school: string;
      period: string;
      startYear: string;
      endYear: string;
      gpaOrHonors: string;
    }>;
    skills: string[];
    certifications: string[];
  };
  documents: Array<{
    category: CareerPilotDocCategory;
    fileName: string;
    label: string;
  }>;
  embeddedDocs?: {
    cv?: { fileName: string; mimeType: string; base64: string };
    coverLetter?: { fileName: string; mimeType: string; base64: string };
    byCategory?: Partial<Record<CareerPilotDocCategory, { fileName: string; mimeType: string; base64: string }>>;
  };
  jobs: Array<{
    id: string;
    organization: string;
    positionTitle: string;
    platform: string;
    url: string;
    coverLetter: string;
    tailoredSummary: string;
    motivationStatement: string;
    screeningAnswers: Array<{ question: string; answer: string; requiresConfirmation: boolean }>;
    mappedFields: Array<{ fieldLabel: string; category: string; mappedValue: string; requiresUserInput: boolean }>;
    requiredDocuments: Array<{ category: string; label: string; expectedFileName?: string }>;
  }>;
}

function parsePeriodParts(periodRaw?: string): {
  startMonth: string;
  startYear: string;
  endMonth: string;
  endYear: string;
  current: boolean;
} {
  const txt = String(periodRaw || '').trim();
  const current = /present|current|atual|atualmente|ongoing|now|hoje/i.test(txt);
  const years = txt.match(/(?:19|20)\d{2}/g) || [];
  const startYear = years[0] || '';
  const endYear = current ? '' : years[1] || years[0] || '';
  const monthNames: Record<string, string> = {
    jan: '01', janeiro: '01', feb: '02', fev: '02', fevereiro: '02', mar: '03', marco: '03',
    apr: '04', abr: '04', abril: '04', may: '05', mai: '05', maio: '05', jun: '06', junho: '06',
    jul: '07', julho: '07', aug: '08', ago: '08', agosto: '08', sep: '09', set: '09', setembro: '09',
    oct: '10', out: '10', outubro: '10', nov: '11', novembro: '11', dec: '12', dez: '12', dezembro: '12'
  };
  const foundMonths: string[] = [];
  const tokens = txt.toLowerCase().replace(/[^a-zç]+/g, ' ').split(/\s+/);
  for (const tk of tokens) {
    for (const [k, num] of Object.entries(monthNames)) {
      if (tk.startsWith(k)) {
        foundMonths.push(num);
        break;
      }
    }
  }
  return {
    startMonth: foundMonths[0] || '01',
    startYear,
    endMonth: current ? '' : foundMonths[1] || '12',
    endYear,
    current
  };
}

export function buildRunnerPacket(
  cv: CVData,
  apps: CareerPilotApplication[],
  vaultDocs: CareerPilotDocumentItem[],
  embeddedDocs?: CareerPilotRunnerPacket['embeddedDocs'],
  aiBridge?: CareerPilotRunnerPacket['aiBridge']
): CareerPilotRunnerPacket {
  const fullName = String(cv.personalDetails?.name || '').trim();
  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || '';
  const lastName = nameParts.slice(1).join(' ');
  const rawLocation = String(cv.personalDetails?.location || '').trim();
  const locParts = rawLocation.split(/[,–-]/).map((s) => s.trim()).filter(Boolean);

  return {
    generatedAt: new Date().toISOString(),
    ...(aiBridge ? { aiBridge } : {}),
    safetyPolicy: {
      autoSubmit: false,
      requireHumanApprovalBeforeSubmit: true,
      bypassCaptchaOrMfa: false,
      storePasswords: false
    },
    profile: {
      fullName,
      firstName,
      lastName,
      title: String(cv.personalDetails?.title || '').trim(),
      email: String(cv.personalDetails?.email || '').trim(),
      phone: String(cv.personalDetails?.phone || '').trim(),
      location: rawLocation,
      city: locParts[0] || rawLocation,
      country: locParts.length > 1 ? locParts[locParts.length - 1] : '',
      linkedin: String(cv.personalDetails?.linkedin || '').trim(),
      website: String(cv.personalDetails?.website || '').trim(),
      summary: String(cv.summary || '').trim(),
      languages: Array.isArray(cv.languages)
        ? cv.languages
            .map((l: any) =>
              typeof l === 'string'
                ? { name: l.trim(), level: '' }
                : {
                    name: String(l?.language || l?.name || '').trim(),
                    level: String(l?.level || '').trim()
                  }
            )
            .filter((l) => l.name)
        : [],
      experiences: Array.isArray(cv.experiences)
        ? cv.experiences.slice(0, 6).map((exp) => {
            const p = parsePeriodParts(exp.period);
            return {
              role: String(exp.role || '').trim(),
              company: String(exp.company || '').trim(),
              period: String(exp.period || '').trim(),
              startMonth: p.startMonth,
              startYear: p.startYear,
              endMonth: p.endMonth,
              endYear: p.endYear,
              current: p.current,
              location: String(exp.location || rawLocation).trim(),
              description: Array.isArray(exp.highlights) ? exp.highlights.join('\n• ') : ''
            };
          })
        : [],
      educations: Array.isArray(cv.educations)
        ? cv.educations.slice(0, 4).map((ed) => {
            const p = parsePeriodParts(ed.period);
            return {
              degree: String(ed.degree || '').trim(),
              school: String(ed.institution || '').trim(),
              period: String(ed.period || '').trim(),
              startYear: p.startYear,
              endYear: p.endYear,
              gpaOrHonors: String(ed.gpaOrHonors || '').trim()
            };
          })
        : [],
      skills: [
        ...(Array.isArray(cv.competencies)
          ? cv.competencies.map((c) => `${c.category}${c.description ? `: ${c.description}` : ''}`.trim())
          : []),
        ...(Array.isArray(cv.tools) ? cv.tools.map((t) => String(t.name || '').trim()) : [])
      ].filter(Boolean),
      certifications: Array.isArray(cv.trainings) ? cv.trainings.map((t) => String(t || '').trim()).filter(Boolean) : []
    },
    documents: vaultDocs.map((d) => ({
      category: d.category,
      fileName: d.fileName,
      label: d.label
    })),
    ...(embeddedDocs ? { embeddedDocs } : {}),
    jobs: apps
      .filter((a) => /^https?:\/\//i.test(String(a.jobUrl || '').trim()))
      .map((a) => ({
        id: a.id,
        organization: a.organization,
        positionTitle: a.positionTitle,
        platform: a.platform || 'Generic HTML',
        url: String(a.jobUrl || '').trim(),
        coverLetter: a.coverLetter || '',
        tailoredSummary: a.tailoredSummary || cv.summary || '',
        motivationStatement: a.motivationStatement || '',
        screeningAnswers: (a.screeningAnswers || []).map((s) => ({
          question: s.question,
          answer: s.answer,
          requiresConfirmation: s.requiresConfirmation
        })),
        mappedFields: (a.mappedFields || []).map((f) => ({
          fieldLabel: f.fieldLabel,
          category: f.category,
          mappedValue: f.mappedValue,
          requiresUserInput: f.requiresUserInput
        })),
        requiredDocuments: detectRequiredDocuments(a, vaultDocs).map((d) => ({
          category: d.category,
          label: d.labelEn,
          expectedFileName: d.matchedDoc?.fileName
        }))
      }))
  };
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function generatePlaywrightRunnerScript(): string {
  return `/**
 * CareerPilot AI — Local Chrome Assisted Application Runner
 * ----------------------------------------------------------
 * Opens your selected job URLs in REAL Chrome with a persistent profile,
 * fills verified profile fields & answers, attaches matching documents
 * from ./documents/, pauses on login/CAPTCHA/MFA, and ALWAYS STOPS
 * BEFORE clicking Submit so you review and click Submit yourself.
 *
 * Run:
 *   npm install playwright
 *   node careerpilot-runner.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { chromium } from 'playwright';

const PACKET_PATH = path.resolve('./careerpilot-packet.json');
const DOCS_DIR = path.resolve('./documents');
const PROFILE_DIR = path.resolve('./careerpilot-chrome-profile');

if (!fs.existsSync(PACKET_PATH)) {
  console.error('Missing careerpilot-packet.json in this folder.');
  process.exit(1);
}
if (!fs.existsSync(DOCS_DIR)) {
  fs.mkdirSync(DOCS_DIR, { recursive: true });
}

const packet = JSON.parse(fs.readFileSync(PACKET_PATH, 'utf8'));
if (packet?.safetyPolicy?.autoSubmit !== false) {
  console.error('Refusing to run: autoSubmit must stay false.');
  process.exit(1);
}

const rl = readline.createInterface({ input, output });

function resolveLocalFile(expectedName, fallbackHint) {
  const files = fs.existsSync(DOCS_DIR) ? fs.readdirSync(DOCS_DIR) : [];
  if (expectedName && files.includes(expectedName)) return path.join(DOCS_DIR, expectedName);
  if (fallbackHint) {
    const match = files.find((f) => f.toLowerCase().includes(fallbackHint));
    if (match) return path.join(DOCS_DIR, match);
  }
  return null;
}

async function fillBySemantics(page, job) {
  const profile = packet.profile || {};
  const exp0 = (profile.experiences || [])[0] || {};
  const edu0 = (profile.educations || [])[0] || {};
  const rules = [
    { re: /first\\s*name|given\\s*name|primeiro\\s*nome/i, val: profile.firstName },
    { re: /last\\s*name|surname|family\\s*name|apelido|sobrenome/i, val: profile.lastName },
    { re: /full\\s*name|your\\s*name|nome\\s*completo/i, val: profile.fullName },
    { re: /e[-\\s]*mail/i, val: profile.email },
    { re: /phone|mobile|telephone|telefone|telem[oó]vel/i, val: profile.phone },
    { re: /linkedin/i, val: profile.linkedin },
    { re: /portfolio|website|github|site/i, val: profile.website },
    { re: /school|university|college|institution|universidade|escola/i, val: edu0.school },
    { re: /field\\s*of\\s*study|major|curso/i, val: edu0.degree },
    { re: /job\\s*title|position|cargo/i, val: exp0.role },
    { re: /company|employer|organization|empresa/i, val: exp0.company },
    { re: /role\\s*description|responsibilities/i, val: exp0.description },
    { re: /city|location|address|localidade|morada/i, val: profile.location },
    { re: /cover\\s*letter|carta\\s*de\\s*apresenta|motivation/i, val: job.coverLetter || job.motivationStatement },
    { re: /summary|about\\s*you|resumo/i, val: job.tailoredSummary }
  ];

  for (const mf of job.mappedFields || []) {
    if (!mf.requiresUserInput && mf.mappedValue && mf.fieldLabel) {
      const escaped = mf.fieldLabel.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
      rules.unshift({ re: new RegExp(escaped, 'i'), val: mf.mappedValue });
    }
  }
  for (const sa of job.screeningAnswers || []) {
    if (!sa.requiresConfirmation && sa.answer && sa.question) {
      const snippet = sa.question.slice(0, 32).replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
      rules.push({ re: new RegExp(snippet, 'i'), val: sa.answer });
    }
  }

  const filled = [];
  const fields = await page.locator('input:not([type="hidden"]):not([type="password"]):not([type="file"]):not([type="submit"]):not([type="button"]), textarea').all();
  for (const el of fields) {
    try {
      if (!(await el.isVisible())) continue;
      const meta = await el.evaluate((node) => {
        const id = node.id ? document.querySelector(\`label[for="\${CSS.escape(node.id)}"]\`)?.textContent || '' : '';
        const aria = node.getAttribute('aria-label') || '';
        const ph = node.getAttribute('placeholder') || '';
        const nm = node.getAttribute('name') || '';
        const auto = node.getAttribute('autocomplete') || '';
        const parentLabel = node.closest('label')?.textContent || '';
        return [id, parentLabel, aria, ph, nm, auto].join(' ').trim();
      });
      if (!meta) continue;
      const currentVal = await el.inputValue().catch(() => '');
      if (currentVal && currentVal.trim().length > 0) continue;
      const hit = rules.find((r) => r.val && r.re.test(meta));
      if (hit) {
        await el.fill(String(hit.val));
        filled.push(meta.slice(0, 60));
      }
    } catch {
      // skip inaccessible node
    }
  }

  const fileInputs = await page.locator('input[type="file"]').all();
  for (const fi of fileInputs) {
    try {
      const label = await fi.evaluate((node) => {
        const id = node.id ? document.querySelector(\`label[for="\${CSS.escape(node.id)}"]\`)?.textContent || '' : '';
        const aria = node.getAttribute('aria-label') || '';
        const nm = node.getAttribute('name') || '';
        const wrapper = node.closest('div,section,fieldset')?.textContent?.slice(0, 140) || '';
        return [id, aria, nm, wrapper].join(' ').toLowerCase();
      });
      const cat = /cover|carta|motiva/.test(label)
        ? 'cover_letter'
        : /diploma|degree|transcript|academic/.test(label)
        ? 'degree'
        : /certif|license/.test(label)
        ? 'certificate'
        : /passport|national\\s*id|identidade|\\bbi\\b/.test(label)
        ? 'id_passport'
        : /visa|work\\s*permit|work\\s*auth|autoriza/.test(label)
        ? 'work_auth'
        : /reference|referee|refer[eê]ncia/.test(label)
        ? 'references'
        : /portfolio|sample/.test(label)
        ? 'portfolio'
        : 'cv';
      const targetDoc = (job.requiredDocuments || []).find((d) => d.category === cat)
        || (packet.documents || []).find((d) => d.category === cat);
      const hint = cat === 'cover_letter' ? 'cover' : cat === 'degree' ? 'diploma' : cat === 'certificate' ? 'certif' : cat === 'id_passport' ? 'pass' : cat === 'work_auth' ? 'work' : cat === 'references' ? 'ref' : cat === 'portfolio' ? 'portf' : 'cv';
      const filePath = resolveLocalFile(targetDoc?.expectedFileName || targetDoc?.fileName, hint);
      if (filePath) {
        await fi.setInputFiles(filePath);
        console.log('  [ATTACHED]', path.basename(filePath));
      } else {
        console.log('  [ACTION NEEDED] Portal requested document:', label.slice(0, 80));
        console.log('    Put it inside ./documents/ and upload manually in Chrome.');
      }
    } catch {
      // skip custom upload widgets
    }
  }

  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button, input[type="submit"]'));
    for (const b of btns) {
      const text = (b.textContent || b.getAttribute('value') || '').trim();
      if (/^(submit|enviar|submeter|apply now|finish|complete application)/i.test(text)) {
        b.style.outline = '4px solid #f59e0b';
        b.style.outlineOffset = '3px';
        b.setAttribute('data-careerpilot-pending-submit', 'true');
      }
    }
  }).catch(() => {});

  return filled;
}

const context = await chromium.launchPersistentContext(PROFILE_DIR, {
  channel: 'chrome',
  headless: false,
  viewport: { width: 1366, height: 900 }
});

console.log(\`\\nCareerPilot AI loaded \${packet.jobs.length} job(s). AUTO-SUBMIT IS DISABLED.\`);

for (let i = 0; i < packet.jobs.length; i++) {
  const job = packet.jobs[i];
  const page = i === 0 && context.pages()[0] ? context.pages()[0] : await context.newPage();
  console.log(\`\\n[\${i + 1}/\${packet.jobs.length}] \${job.positionTitle} — \${job.organization} (\${job.platform})\`);
  console.log('  URL:', job.url);
  await page.goto(job.url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});

  await rl.question('  -> Log in / solve CAPTCHA/MFA / navigate to the application form in Chrome, then press ENTER to auto-fill: ');

  const filled = await fillBySemantics(page, job);
  console.log(\`  [AUTO-FILLED] \${filled.length} field(s):\`, filled.join(' | ') || 'none detected');
  console.log('  [PENDING HUMAN SUBMIT] Final Submit button highlighted in amber. DO NOT close Chrome until you review and click Submit yourself.');
}

await rl.question('\\nAll tabs are ready and waiting pending your manual Submit. Press ENTER to close runner: ');
await rl.close();
`;
}

export function generateChromeExtensionBundle(packet: CareerPilotRunnerPacket): Record<string, string> {
  const manifest = {
    manifest_version: 3,
    name: 'CareerPilot AI — Autonomous Job Agent',
    version: '3.1.0',
    description: 'Agente cognitivo com IA Gemini embutida: raciocina sobre campos desconhecidos, responde questionários Workday/ONU, seleciona opções mais próximas e anexa múltiplos documentos — parando sempre antes do Submit.',
    permissions: ['activeTab', 'scripting', 'storage', 'unlimitedStorage'],
    host_permissions: ['https://*/*', 'http://*/*'],
    background: {
      service_worker: 'background.js'
    },
    content_scripts: [
      {
        matches: ['https://*/*', 'http://*/*', 'file://*/*'],
        js: ['page_bridge.js'],
        world: 'MAIN',
        run_at: 'document_idle'
      },
      {
        matches: ['https://*/*', 'http://*/*', 'file://*/*'],
        js: ['agent.js'],
        run_at: 'document_idle'
      }
    ],
    action: {
      default_popup: 'popup.html',
      default_title: 'CareerPilot AI Agent v3.1'
    }
  };

  const backgroundJs = `chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'CP_AGENT_THINK') {
    const origin = String(msg.apiOrigin || '').replace(/\\/+$/, '');
    const token = String(msg.authToken || '');
    if (!origin || !token) {
      sendResponse({ ok: false, error: 'Missing AI bridge credentials' });
      return false;
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => { try { controller?.abort(); } catch {} }, 16500);
    fetch(origin + '/api/careerpilot/agent-think', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      body: JSON.stringify(msg.payload || {}),
      signal: controller ? controller.signal : undefined
    })
      .then(async (resp) => {
        const text = await resp.text();
        let data = {};
        try { data = JSON.parse(text); } catch { data = { raw: text }; }
        sendResponse({ ok: resp.ok, status: resp.status, data });
      })
      .catch((err) => {
        sendResponse({ ok: false, error: String(err?.name === 'AbortError' ? 'Timeout AI think' : err?.message || err) });
      })
      .finally(() => { clearTimeout(timer); });
    return true;
  }
  return false;
});`;

  const popupHtml = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: Inter, system-ui, sans-serif; width: 345px; padding: 14px; margin: 0; background: #0B0F17; color: #f8fafc; }
    h1 { font-size: 14px; margin: 0 0 4px; display: flex; align-items: center; justify-content: space-between; }
    .badge { font-size: 10px; color: #34d399; font-family: monospace; }
    p { font-size: 11px; color: #94a3b8; line-height: 1.4; margin: 0 0 10px; }
    label.lbl { display: block; font-size: 11px; font-weight: 600; color: #cbd5e1; margin: 8px 0 4px; }
    select, button, input[type="file"] { width: 100%; padding: 8px 10px; border-radius: 8px; font-size: 12px; box-sizing: border-box; margin-bottom: 8px; }
    select { background: #1e293b; color: #fff; border: 1px solid #334155; }
    input[type="file"] { background: #111827; color: #cbd5e1; border: 1px dashed #334155; font-size: 11px; padding: 6px; }
    label.chk { display: flex; align-items: center; gap: 7px; font-size: 11px; color: #e2e8f0; margin: 6px 0 10px; cursor: pointer; }
    button.primary { background: #2563eb; color: #fff; border: none; font-weight: 700; cursor: pointer; padding: 10px; }
    button.primary:hover { background: #3b82f6; }
    button.danger { background: #1e293b; color: #fda4af; border: 1px solid #475569; font-weight: 600; cursor: pointer; }
    .doc-box { background: #111827; border: 1px solid #1e293b; border-radius: 8px; padding: 8px; margin-bottom: 8px; font-size: 10.5px; color: #cbd5e1; }
    .doc-status { font-size: 10px; color: #34d399; margin: 2px 0; }
    .ai-pill { font-size: 10px; padding: 3px 8px; border-radius: 6px; margin-bottom: 8px; display: inline-block; font-weight: 600; }
    #log { font-size: 11px; color: #93c5fd; white-space: pre-wrap; margin-top: 6px; line-height: 1.35; }
  </style>
</head>
<body>
  <h1><span>CareerPilot AI Agent v3.1</span><span class="badge">autoSubmit: OFF</span></h1>
  <div id="aiPill" class="ai-pill"></div>
  <p>IA cognitiva embutida que interpreta campos, seleciona a opção mais próxima, corrige validações e anexa múltiplos documentos (CV + Carta + Certificados) em qualquer portal — parando sempre antes do Submit.</p>
  <label class="lbl" for="jobSelect">Vaga preparada</label>
  <select id="jobSelect"></select>

  <div class="doc-box">
    <div style="font-weight:700;margin-bottom:4px;color:#fff;">Documentos do Perfil carregados na extensão</div>
    <div id="vaultSummary" class="doc-status"></div>
  </div>

  <label class="lbl" for="cvFile">Substituir / Anexar CV (opcional)</label>
  <input type="file" id="cvFile" accept=".pdf,.doc,.docx" />

  <label class="lbl" for="coverFile">Substituir / Anexar Carta de Apresentação (opcional)</label>
  <input type="file" id="coverFile" accept=".pdf,.doc,.docx" />

  <label class="chk">
    <input type="checkbox" id="autoAdvance" checked />
    <span>Clicar em "Save and Continue / Next" automaticamente até à Revisão Final</span>
  </label>

  <button id="startBtn" class="primary">▶ Iniciar Agente IA Autónomo na Página</button>
  <button id="stopBtn" class="danger">⏹ Pausar / Parar Agente</button>
  <div id="log"></div>
  <script src="popup.js"></script>
</body>
</html>`;

  const embeddedData = JSON.stringify(packet);
  const popupJs = `const PACKET = ${embeddedData};
const sel = document.getElementById('jobSelect');
const log = document.getElementById('log');
const cvInput = document.getElementById('cvFile');
const coverInput = document.getElementById('coverFile');
const vaultSummary = document.getElementById('vaultSummary');
const autoAdvanceEl = document.getElementById('autoAdvance');
const aiPill = document.getElementById('aiPill');

if (PACKET.aiBridge?.authToken) {
  aiPill.style.background = 'rgba(139, 92, 246, 0.18)';
  aiPill.style.border = '1px solid rgba(167, 139, 250, 0.4)';
  aiPill.style.color = '#c4b5fd';
  aiPill.textContent = 'Cérebro IA Gemini: ATIVO (Raciocínio cognitivo em tempo real)';
} else {
  aiPill.style.background = 'rgba(245, 158, 11, 0.14)';
  aiPill.style.border = '1px solid rgba(251, 191, 36, 0.35)';
  aiPill.style.color = '#fcd34d';
  aiPill.textContent = 'Modo Local Heurístico (inicie sessão para ativar IA Gemini)';
}

(PACKET.jobs || []).forEach((j, idx) => {
  const opt = document.createElement('option');
  opt.value = String(idx);
  opt.textContent = j.positionTitle + ' — ' + j.organization;
  sel.appendChild(opt);
});
if ((PACKET.jobs || []).length === 0) {
  const opt = document.createElement('option');
  opt.value = '-1';
  opt.textContent = 'Perfil Completo (' + (PACKET.profile?.fullName || 'CV') + ')';
  sel.appendChild(opt);
}

const CAT_LABELS = {
  cv: 'CV',
  cover_letter: 'Carta',
  degree: 'Diploma',
  certificate: 'Certificado',
  id_passport: 'Passaporte/BI',
  work_auth: 'Autorização Trabalho',
  references: 'Referências',
  portfolio: 'Portfólio',
  other: 'Outro'
};

function refreshDocStatus(stored) {
  const map = Object.assign({}, PACKET.embeddedDocs?.byCategory || {});
  if (PACKET.embeddedDocs?.cv && !map.cv) map.cv = PACKET.embeddedDocs.cv;
  if (PACKET.embeddedDocs?.coverLetter && !map.cover_letter) map.cover_letter = PACKET.embeddedDocs.coverLetter;
  if (stored?.cv) map.cv = stored.cv;
  if (stored?.cover_letter) map.cover_letter = stored.cover_letter;
  if (stored?.coverLetter && !stored?.cover_letter) map.cover_letter = stored.coverLetter;

  const keys = Object.keys(map).filter((k) => map[k]?.fileName);
  if (keys.length > 0) {
    vaultSummary.style.color = '#34d399';
    vaultSummary.textContent = keys.map((k) => (CAT_LABELS[k] || k) + ': ' + map[k].fileName).join(' · ');
  } else {
    vaultSummary.style.color = '#fbbf24';
    vaultSummary.textContent = 'Sem ficheiros no pacote — guarde em Perfil -> Documentos ou escolha abaixo.';
  }
}

chrome.storage.local.get(['cpExtensionDocs', 'cpAgentState'], (res) => {
  refreshDocStatus(res.cpExtensionDocs);
  if (res.cpAgentState?.jobIndex !== undefined && sel.querySelector('option[value="' + res.cpAgentState.jobIndex + '"]')) {
    sel.value = String(res.cpAgentState.jobIndex);
  }
  if (typeof res.cpAgentState?.autoAdvance === 'boolean') {
    autoAdvanceEl.checked = res.cpAgentState.autoAdvance;
  }
});

function bindDocPicker(inputEl, categoryKey, humanLabel) {
  inputEl.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      log.style.color = '#fb7185';
      log.textContent = 'Use um ficheiro abaixo de 3 MB.';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result || '').split(',')[1] || '';
      chrome.storage.local.get(['cpExtensionDocs'], (cur) => {
        const nextDocs = Object.assign({}, cur.cpExtensionDocs || {}, {
          [categoryKey]: { fileName: file.name, mimeType: file.type || 'application/pdf', base64 }
        });
        chrome.storage.local.set({ cpExtensionDocs: nextDocs }, () => {
          refreshDocStatus(nextDocs);
          log.style.color = '#34d399';
          log.textContent = humanLabel + ' guardado para anexos automáticos!';
        });
      });
    };
    reader.readAsDataURL(file);
  });
}

bindDocPicker(cvInput, 'cv', 'CV');
bindDocPicker(coverInput, 'cover_letter', 'Carta de Apresentação');

document.getElementById('startBtn').addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    const state = {
      running: true,
      paused: false,
      jobIndex: Number(sel.value),
      autoAdvance: Boolean(autoAdvanceEl.checked),
      packet: PACKET,
      startedAt: Date.now(),
      stepAttempts: 0
    };
    await chrome.storage.local.set({ cpAgentState: state });
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', files: ['page_bridge.js'] });
    } catch {}
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['agent.js'] });
    } catch {}
    chrome.tabs.sendMessage(tab.id, { type: 'CP_START_AGENT' }).catch(() => {});
    log.style.color = '#34d399';
    log.textContent = 'Agente IA iniciado! Pode fechar esta janela e acompanhar no painel ao vivo na página.';
  } catch {
    log.style.color = '#fb7185';
    log.textContent = 'Abra primeiro uma página da vaga no Chrome.';
  }
});

document.getElementById('stopBtn').addEventListener('click', async () => {
  const res = await chrome.storage.local.get(['cpAgentState']);
  const next = { ...(res.cpAgentState || {}), running: false, paused: true };
  await chrome.storage.local.set({ cpAgentState: next });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) chrome.tabs.sendMessage(tab.id, { type: 'CP_STOP_AGENT' }).catch(() => {});
  log.style.color = '#fbbf24';
  log.textContent = 'Agente pausado.';
});`;

  const agentJs = `(function () {
  if (window.__CP_AGENT_LOADED__) return;
  window.__CP_AGENT_LOADED__ = true;

  let isLoopBusy = false;
  let stopSignal = false;
  const filledSignatures = new Set();

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const safeEscape = (s) => {
    try { return CSS.escape(String(s || '')); } catch { return String(s || '').replace(/[^a-zA-Z0-9_-]/g, ''); }
  };
  const isVisible = (el) => {
    if (!el || !el.isConnected) return false;
    try {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    } catch {
      return false;
    }
  };

  function ensureHud() {
    let hud = document.getElementById('cp-agent-hud');
    if (hud) return hud;
    hud = document.createElement('div');
    hud.id = 'cp-agent-hud';
    hud.style.cssText = 'position:fixed;right:16px;bottom:16px;width:365px;max-width:92vw;background:#0b1120;color:#f8fafc;border:1px solid #2563eb;border-radius:12px;box-shadow:0 20px 50px rgba(0,0,0,.45);font-family:Inter,system-ui,sans-serif;z-index:2147483647;padding:12px;font-size:12px;';
    hud.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">' +
        '<div style="font-weight:700;display:flex;align-items:center;gap:6px;"><span style="width:8px;height:8px;border-radius:99px;background:#3b82f6;display:inline-block;" id="cp-hud-dot"></span><span>CareerPilot AI · Agente IA v3.1</span></div>' +
        '<span id="cp-hud-status" style="font-size:10px;font-family:monospace;color:#93c5fd;">Ativo</span>' +
      '</div>' +
      '<div id="cp-hud-log" style="background:#0f172a;border:1px solid #1e293b;border-radius:8px;padding:8px;height:146px;overflow-y:auto;font-size:11px;line-height:1.45;color:#cbd5e1;margin-bottom:8px;"></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
        '<button id="cp-hud-toggle" style="flex:1;padding:6px 8px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:11px;font-weight:600;cursor:pointer;">⏸ Pausar</button>' +
        '<button id="cp-hud-step" style="flex:1;padding:6px 8px;border-radius:6px;border:0;background:#2563eb;color:#fff;font-size:11px;font-weight:600;cursor:pointer;">↻ Preencher Etapa</button>' +
        '<button id="cp-hud-close" style="padding:6px 8px;border-radius:6px;border:1px solid #334155;background:transparent;color:#94a3b8;font-size:11px;cursor:pointer;">✕</button>' +
      '</div>' +
      '<div style="margin-top:6px;font-size:10px;color:#fbbf24;text-align:center;">Segurança: Auto-Submit bloqueado — para sempre antes de enviar.</div>';
    document.body.appendChild(hud);

    document.getElementById('cp-hud-close').onclick = () => {
      stopSignal = true;
      chrome.storage.local.get(['cpAgentState'], (r) => {
        chrome.storage.local.set({ cpAgentState: { ...(r.cpAgentState || {}), running: false } });
      });
      hud.remove();
    };
    document.getElementById('cp-hud-toggle').onclick = () => {
      chrome.storage.local.get(['cpAgentState'], (r) => {
        const st = r.cpAgentState || {};
        const nextPaused = !st.paused;
        stopSignal = nextPaused;
        chrome.storage.local.set({ cpAgentState: { ...st, running: !nextPaused, paused: nextPaused } }, () => {
          setHudStatus(nextPaused ? 'Pausado' : 'A retomar…', nextPaused ? '#fbbf24' : '#34d399');
          if (!nextPaused) void runLoop();
        });
      });
    };
    document.getElementById('cp-hud-step').onclick = () => {
      stopSignal = false;
      chrome.storage.local.get(['cpAgentState'], (r) => {
        const st = r.cpAgentState || {};
        chrome.storage.local.set({ cpAgentState: { ...st, running: true, paused: false } }, () => {
          void runSinglePass(st, false);
        });
      });
    };
    return hud;
  }

  function setHudStatus(text, color) {
    ensureHud();
    const stEl = document.getElementById('cp-hud-status');
    const dot = document.getElementById('cp-hud-dot');
    const tog = document.getElementById('cp-hud-toggle');
    if (stEl) { stEl.textContent = text; stEl.style.color = color || '#93c5fd'; }
    if (dot) dot.style.background = color || '#3b82f6';
    if (tog) tog.textContent = text.toLowerCase().includes('paus') || text.toLowerCase().includes('submit') ? '▶ Retomar' : '⏸ Pausar';
  }

  function hudLog(msg, color) {
    ensureHud();
    const box = document.getElementById('cp-hud-log');
    if (!box) return;
    const row = document.createElement('div');
    row.style.color = color || '#cbd5e1';
    row.style.marginBottom = '3px';
    row.textContent = '• ' + msg;
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;
  }

  async function spotlight(el, color) {
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const prev = el.style.outline;
      el.style.outline = '3px solid ' + (color || '#3b82f6');
      el.style.outlineOffset = '2px';
      await sleep(160);
      if (color !== '#f59e0b') el.style.outline = prev;
    } catch {}
  }

  let fillSeq = 0;
  function dispatchMainBridge(eventName, el, extra) {
    const token = 'cp_' + (++fillSeq) + '_' + Date.now();
    el.setAttribute('data-cp-fill', token);
    window.dispatchEvent(new CustomEvent(eventName, { detail: Object.assign({ token }, extra || {}) }));
    return el.getAttribute('data-cp-fill') !== token;
  }

  function setNativeValue(el, val, pressEnter) {
    const handled = dispatchMainBridge('CP_MAIN_FILL', el, { val: String(val), pressEnter: Boolean(pressEnter) });
    if (!handled) {
      el.removeAttribute('data-cp-fill');
      try {
        const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        el.focus();
        try { document.execCommand('selectAll', false); document.execCommand('insertText', false, String(val)); } catch {}
        if (el.value !== String(val)) {
          if (setter) setter.call(el, String(val));
          else el.value = String(val);
        }
        el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: String(val) }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        if (!pressEnter) el.blur();
      } catch {}
    }
  }

  function setNativeSelect(sEl, val) {
    const handled = dispatchMainBridge('CP_MAIN_SELECT', sEl, { val: String(val) });
    if (!handled) {
      sEl.removeAttribute('data-cp-fill');
      sEl.value = val;
      sEl.dispatchEvent(new Event('input', { bubbles: true }));
      sEl.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function setNativeCheck(chkEl, desired) {
    const handled = dispatchMainBridge('CP_MAIN_CHECK', chkEl, { checked: Boolean(desired) });
    if (!handled) {
      chkEl.removeAttribute('data-cp-fill');
      if (chkEl.checked !== Boolean(desired)) chkEl.click();
    }
  }

  function getFieldWrap(el) {
    return el?.closest('[data-automation-id*="formField"], fieldset, [data-automation-id*="question"], .form-group, .field, [class*="field"], [class*="Question"]');
  }

  function extractPromptTextFromWrap(wrapEl, controlEl) {
    if (!wrapEl) return '';
    try {
      const parts = [];
      const nodes = wrapEl.querySelectorAll('label, legend, [data-automation-id="fieldLabel"], [data-automation-id="richText"], [data-automation-id*="question"], [data-automation-id*="label"], h3, h4, p');
      for (const node of nodes) {
        if (controlEl && (node === controlEl || node.contains(controlEl) && node.querySelector('button, input, select, textarea'))) {
          // Skip container labels only if they wrap another form widget unless pure label
          if (node.tagName !== 'LABEL' && node.tagName !== 'LEGEND') continue;
        }
        if (node.closest('[role="listbox"], [data-automation-id="errorMessage"], [role="alert"]')) continue;
        const txt = (node.textContent || '').replace(/\\s+/g, ' ').trim();
        if (txt && txt.length >= 2 && !/^(select one|choose|selecionar|--)$/i.test(txt)) {
          parts.push(txt);
        }
      }
      if (parts.length === 0) {
        // Fallback: clone wrapper without buttons, inputs, selects, errors, listboxes to capture Workday questionnaire paragraph text
        const clone = wrapEl.cloneNode(true);
        clone.querySelectorAll('button, input, select, textarea, [role="listbox"], [data-automation-id="errorMessage"], [role="alert"]').forEach((n) => n.remove());
        const rawTxt = (clone.textContent || '').replace(/\\s+/g, ' ').trim();
        if (rawTxt) parts.push(rawTxt);
      }
      return Array.from(new Set(parts)).join(' ').replace(/\\s+/g, ' ').trim();
    } catch {
      return '';
    }
  }

  function getFieldMeta(el) {
    try {
      const forLbl = el.id ? document.querySelector('label[for="' + safeEscape(el.id) + '"]')?.textContent || '' : '';
      const labelledBy = (el.getAttribute('aria-labelledby') || '')
        .split(/\\s+/)
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent || '')
        .join(' ');
      const wrapEl = getFieldWrap(el);
      const wrapPrompt = extractPromptTextFromWrap(wrapEl, el);
      const wrapAuto = wrapEl?.getAttribute('data-automation-id') || '';
      const combined = [
        forLbl,
        labelledBy,
        el.closest('label')?.textContent || '',
        wrapPrompt,
        wrapAuto,
        el.getAttribute('aria-label') || '',
        el.getAttribute('placeholder') || '',
        el.getAttribute('name') || '',
        el.getAttribute('data-automation-id') || '',
        el.getAttribute('autocomplete') || ''
      ].join(' ').replace(/\\s+/g, ' ').trim();
      return combined.slice(0, 1200);
    } catch {
      return '';
    }
  }

  function isSearchBoxInput(el) {
    if (!el || el.tagName === 'TEXTAREA') return false;
    const autoId = el.getAttribute('data-automation-id') || '';
    const role = el.getAttribute('role') || '';
    const ph = el.getAttribute('placeholder') || '';
    if (/searchbox|search/i.test(autoId) || el.getAttribute('aria-autocomplete') === 'list' || /search/i.test(ph)) return true;
    const wrap = getFieldWrap(el);
    if (!wrap) return false;
    if (wrap.querySelector('[data-automation-id="promptSearchButton"], [data-automation-id*="multiSelectContainer"], [data-automation-id="DELETE_charm"]')) return true;
    return role === 'combobox';
  }

  function isSearchPromptUncommitted(el) {
    if (!isSearchBoxInput(el)) return false;
    const wrap = getFieldWrap(el);
    const hasCommittedPill = Boolean(
      wrap?.querySelector('[data-automation-id="selectedItem"], [data-automation-id*="pill"], [data-automation-id*="multiSelectContainer"] ul li, [data-automation-id="promptOptionSelected"]')
    );
    if (hasCommittedPill) return false;
    const hasInvalid = el.getAttribute('aria-invalid') === 'true' || Boolean(wrap?.querySelector('[data-automation-id="errorMessage"], [aria-invalid="true"]'));
    if (hasInvalid) return true;
    const clearCharm = wrap?.querySelector('[data-automation-id="DELETE_charm"], button[aria-label*="clear" i], button[aria-label*="remove" i]');
    if (clearCharm && isVisible(clearCharm) && (el.value || '').trim().length > 0) {
      return true;
    }
    return (el.value || '').trim().length === 0;
  }

  function clearSearchPromptInput(el) {
    try {
      const wrap = getFieldWrap(el);
      const clearBtn = wrap?.querySelector('[data-automation-id="DELETE_charm"], button[aria-label*="clear" i], button[aria-label*="remove" i]');
      if (clearBtn && isVisible(clearBtn)) {
        clearBtn.click();
      }
      setNativeValue(el, '', false);
    } catch {}
  }

  function fieldOfStudyCandidates(degreeText) {
    const raw = String(degreeText || '').trim();
    if (!raw) return ['Computer Science', 'Business Administration', 'Engineering'];

    let cleaned = raw
      .replace(/^(bachelor(?:'s)?|master(?:'s)?|doctor(?:ate)?|phd|associate|diploma|certificate|licenciatura|mestrado|doutoramento|bacharelado|bacharelato|gradua[cç][aã]o|p[oó]s-gradua[cç][aã]o|mba|b\\.?sc\\.?|m\\.?sc\\.?|b\\.?a\\.?|b\\.?s\\.?|m\\.?a\\.?|m\\.?s\\.?)\\s+(?:of\\s+(?:science|arts|engineering|business|laws|medicine|technology)\\s+)?(?:in|em|de|on)\\s+/i, '')
      .replace(/^(bachelor(?:'s)?|master(?:'s)?|licenciatura|mestrado)\\s+(?:in|em|de)\\s+/i, '')
      .replace(/\\s*[-–|].*$/, '')
      .trim();
    if (!cleaned || cleaned.length < 3) cleaned = raw;

    const out = [];
    const pushUnique = (v) => {
      const t = String(v || '').trim();
      if (t && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
    };

    pushUnique(cleaned);
    const low = (cleaned + ' ' + raw).toLowerCase();

    if (/computer\\s*eng|software\\s*eng|inform[aá]tic|computa[cç]|ci[eê]ncia.*comput/.test(low)) {
      ['Computer Engineering', 'Computer Science', 'Software Engineering', 'Information Technology', 'Engineering'].forEach(pushUnique);
    } else if (/computer\\s*sci/.test(low)) {
      ['Computer Science', 'Computer Engineering', 'Software Engineering', 'Information Technology'].forEach(pushUnique);
    } else if (/information\\s*tech|sistemas?\\s*de\\s*informa|\\bmis\\b/.test(low)) {
      ['Information Technology', 'Information Systems', 'Computer Science', 'Business'].forEach(pushUnique);
    } else if (/data\\s*sci|intelig[eê]ncia\\s*artificial|machine\\s*learning|analytics/.test(low)) {
      ['Data Science', 'Computer Science', 'Statistics', 'Mathematics'].forEach(pushUnique);
    } else if (/electrical|electr[oó]nic|telecom/.test(low)) {
      ['Electrical Engineering', 'Electronics Engineering', 'Telecommunications', 'Engineering'].forEach(pushUnique);
    } else if (/mechanical|mec[aâ]nic/.test(low)) {
      ['Mechanical Engineering', 'Engineering'].forEach(pushUnique);
    } else if (/civil|constru[cç]|arquitet|architect/.test(low)) {
      ['Civil Engineering', 'Architecture', 'Engineering'].forEach(pushUnique);
    } else if (/chemical|qu[ií]mic|industri/.test(low)) {
      ['Chemical Engineering', 'Industrial Engineering', 'Engineering', 'Chemistry'].forEach(pushUnique);
    } else if (/econom|finan|contabil|account|audit/.test(low)) {
      ['Finance', 'Economics', 'Accounting', 'Business Administration', 'Business'].forEach(pushUnique);
    } else if (/business|administra|gest[aã]o|\\bmba\\b|management/.test(low)) {
      ['Business Administration', 'Management', 'Business', 'Commerce'].forEach(pushUnique);
    } else if (/market|comunica|public|media|journal/.test(low)) {
      ['Marketing', 'Communications', 'Public Relations', 'Business'].forEach(pushUnique);
    } else if (/human\\s*resour|recursos\\s*humanos|\\bhr\\b/.test(low)) {
      ['Human Resources', 'Psychology', 'Business Administration'].forEach(pushUnique);
    } else if (/supply\\s*chain|logist|procure|opera[cç]/.test(low)) {
      ['Supply Chain Management', 'Logistics', 'Operations Management', 'Business Administration'].forEach(pushUnique);
    } else if (/\\blaw\\b|direito|legal|jur[ií]d/.test(low)) {
      ['Law', 'Legal Studies', 'International Law', 'Political Science'].forEach(pushUnique);
    } else if (/internation.*rel|pol[ií]tic|public\\s*policy|develop|social|humanit/.test(low)) {
      ['International Relations', 'Political Science', 'Public Policy', 'Development Studies', 'Social Sciences'].forEach(pushUnique);
    } else if (/nurs|enferm|medic|health|sa[uú]de|pharm|farm[aá]c/.test(low)) {
      ['Nursing', 'Medicine', 'Public Health', 'Health Sciences', 'Biology'].forEach(pushUnique);
    } else if (/educ|pedag|teach|ensino/.test(low)) {
      ['Education', 'Teaching', 'Social Sciences'].forEach(pushUnique);
    } else if (/math|stat|f[ií]sic|physic|biolog|chem/.test(low)) {
      ['Mathematics', 'Statistics', 'Physics', 'Biology', 'Chemistry', 'Science'].forEach(pushUnique);
    }

    const words = cleaned.split(/\\s+/).filter((w) => w.length >= 4);
    if (words.length >= 2) pushUnique(words.slice(-2).join(' '));
    if (words.length >= 1) pushUnique(words[words.length - 1]);
    pushUnique(raw);
    return out;
  }

  function queryVisibleSearchOptions(triggerEl) {
    const collected = new Set();
    const ctrlId = triggerEl?.getAttribute('aria-controls') || triggerEl?.getAttribute('aria-owns') || '';
    if (ctrlId) {
      for (const idPart of ctrlId.split(/\\s+/).filter(Boolean)) {
        const listEl = document.getElementById(idPart);
        if (listEl) {
          listEl.querySelectorAll('[role="option"], [data-automation-id="promptOption"], [data-automation-id="menuItem"], li').forEach((n) => collected.add(n));
        }
      }
    }
    document.querySelectorAll('[role="option"], [data-automation-id="promptOption"], [data-automation-id="promptLeafNode"], [data-automation-id="menuItem"], [class*="select__option"]').forEach((n) => collected.add(n));
    return Array.from(collected).filter(isVisible).filter((o) => {
      const t = (o.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase();
      if (!t || t.length > 220) return false;
      return !/^(no items? found|no results?|searching|loading|no matches|select one)$/i.test(t);
    });
  }

  async function pickSearchPromptOption(el, candidates, keepTypedOnNoOptions) {
    const list = (Array.isArray(candidates) ? candidates : [candidates]).map((s) => String(s || '').trim()).filter(Boolean);
    if (!el || list.length === 0) return false;

    const wrap = getFieldWrap(el);
    await spotlight(el, '#3b82f6');

    for (const term of list.slice(0, 6)) {
      if (stopSignal) break;
      clearSearchPromptInput(el);
      await sleep(160);

      setNativeValue(el, term, true);

      let opts = [];
      for (let wait = 0; wait < 9; wait++) {
        await sleep(180);
        opts = queryVisibleSearchOptions();
        if (opts.length > 0) break;
      }

      if (opts.length > 0) {
        const low = term.toLowerCase();
        const words = low.split(/\\s+/).filter((w) => w.length >= 3);
        let best = opts.find((o) => (o.textContent || '').trim().toLowerCase() === low);
        if (!best) best = opts.find((o) => (o.textContent || '').trim().toLowerCase().startsWith(low));
        if (!best) best = opts.find((o) => (o.textContent || '').trim().toLowerCase().includes(low));
        if (!best && words.length > 0) {
          best = opts.find((o) => {
            const txt = (o.textContent || '').toLowerCase();
            return words.some((w) => txt.includes(w));
          });
        }
        if (!best) best = opts[0];

        await spotlight(best, '#10b981');
        best.click();
        await sleep(420);

        // Handle Workday 2-level prompt tree (category -> leaf node)
        const leafOpts = Array.from(document.querySelectorAll('[data-automation-id="promptLeafNode"], [data-automation-id="promptOption"]')).filter(isVisible);
        const stillNeedsLeaf = leafOpts.length > 0 && !wrap?.querySelector('[data-automation-id="selectedItem"], [data-automation-id*="pill"]');
        if (stillNeedsLeaf && leafOpts[0] !== best) {
          const leafBest = leafOpts.find((o) => words.some((w) => (o.textContent || '').toLowerCase().includes(w))) || leafOpts[0];
          await spotlight(leafBest, '#10b981');
          leafBest.click();
          await sleep(320);
        }

        hudLog('Selecionado na lista: ' + (best.textContent || term).trim().slice(0, 38), '#34d399');
        return true;
      }
    }

    if (!keepTypedOnNoOptions) {
      clearSearchPromptInput(el);
    }
    return false;
  }

  function findSectionContainer(headingRegex, excludeRegex) {
    const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,legend,[data-automation-id*="Section"]'));
    for (const h of headings) {
      if (!isVisible(h)) continue;
      if (h.closest('header, footer, nav')) continue;
      const txt = (h.textContent || '').trim();
      if (excludeRegex && excludeRegex.test(txt)) continue;
      if (headingRegex.test(txt)) {
        let cur = h.parentElement;
        for (let d = 0; d < 5 && cur; d++) {
          if (cur.querySelector('button, input, textarea, select, [role="combobox"]')) return cur;
          cur = cur.parentElement;
        }
        return h.parentElement;
      }
    }
    return null;
  }

  function findAddButtonIn(container) {
    if (!container) return null;
    const btns = Array.from(container.querySelectorAll('button, [role="button"]')).filter(isVisible);
    return btns.find((b) => /^(add|add another|add more|adicionar|acrescentar)(\\s+.*)?$/i.test((b.textContent || '').replace(/\\s+/g, ' ').trim()) && !/address/i.test(b.textContent || '')) || null;
  }

  function findRepeatableCards(sec, autoPrefixRegex) {
    if (!sec) return [];
    const byAttr = Array.from(sec.querySelectorAll('[data-automation-id]')).filter((el) => isVisible(el) && autoPrefixRegex.test(el.getAttribute('data-automation-id') || ''));
    const topAttr = byAttr.filter((el) => !byAttr.some((other) => other !== el && other.contains(el)));
    if (topAttr.length > 0) return topAttr;

    const bySub = Array.from(sec.querySelectorAll('fieldset, [data-cp-card], .work-item, .edu-item, .lang-item, div')).filter((el) => {
      if (!isVisible(el) || el === sec) return false;
      const hasDelete = Array.from(el.querySelectorAll('button')).some((b) => /^(delete|remove|remover|eliminar)$/i.test((b.textContent || '').trim()));
      const hasInput = el.querySelectorAll('input, select, textarea, button[aria-haspopup="listbox"]').length >= 2;
      return hasDelete && hasInput;
    });
    return bySub.filter((el) => !bySub.some((other) => other !== el && other.contains(el)));
  }

  async function selectAriaDropdown(btnOrInput, candidates) {
    const list = (Array.isArray(candidates) ? candidates : [candidates]).map((s) => String(s || '').trim()).filter(Boolean);
    if (!btnOrInput || list.length === 0) return false;
    await spotlight(btnOrInput, '#3b82f6');
    const beforeTxt = (btnOrInput.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase();

    const triggerOpen = () => {
      try { btnOrInput.focus(); } catch {}
      try {
        btnOrInput.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        btnOrInput.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
      } catch {}
      btnOrInput.click();
    };

    triggerOpen();
    let options = [];
    for (let w = 0; w < 8; w++) {
      await sleep(140);
      options = queryVisibleSearchOptions(btnOrInput);
      if (options.length > 0) break;
      if (w === 2) {
        try {
          btnOrInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
          btnOrInput.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', keyCode: 32, bubbles: true, cancelable: true }));
        } catch {}
      }
    }

    const innerInput = btnOrInput.matches('input') ? btnOrInput : btnOrInput.querySelector('input:not([type="hidden"])');
    if (options.length === 0 && innerInput) {
      setNativeValue(innerInput, list[0].slice(0, 14), false);
      await sleep(550);
      options = queryVisibleSearchOptions(btnOrInput);
    }
    if (options.length === 0) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return false;
    }

    let best = null;
    for (const cand of list) {
      const low = cand.toLowerCase();
      best = options.find((o) => (o.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase() === low)
        || options.find((o) => (o.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase().startsWith(low))
        || options.find((o) => low.length >= 2 && (o.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase().includes(low));
      if (best) break;
    }
    if (best) {
      const chosenLabel = (best.textContent || '').replace(/\\s+/g, ' ').trim();
      await spotlight(best, '#10b981');
      try {
        best.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        best.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
      } catch {}
      best.click();
      await sleep(280);
      const afterTxt = (btnOrInput.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase();
      if (afterTxt === beforeTxt || /^(select one|select|choose|selecionar|--)$/.test(afterTxt)) {
        try {
          best.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
        } catch {}
        await sleep(220);
      }
      hudLog('Selecionado: ' + chosenLabel.slice(0, 36), '#34d399');
      return true;
    }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await sleep(150);
    return false;
  }

  function degreeCandidates(degreeText) {
    const d = String(degreeText || '').toLowerCase();
    const out = [degreeText];
    if (/master|mestrado|msc|mba|ma\\b/.test(d)) out.push("Master's", "Master", "Mestrado", "Graduate");
    else if (/phd|doctor|doutor/.test(d)) out.push("Doctorate", "Doctor", "PhD", "Doutoramento");
    else if (/bachelor|licenciat|bsc|ba\\b|bs\\b|bacharel|gradua/.test(d)) out.push("Bachelor's", "Bachelor", "Licenciatura", "Undergraduate");
    else if (/high\\s*school|secund[aá]rio|ensino\\s*m[eé]dio/.test(d)) out.push("High School", "Secondary");
    else out.push("Bachelor", "Diploma", "Associate");
    return out;
  }

  function languageCandidates(name) {
    const n = String(name || '').trim();
    const low = n.toLowerCase();
    const out = [n];
    if (/portugu/.test(low)) out.push('Portuguese', 'Português', 'Portugues');
    else if (/english|ingl/.test(low)) out.push('English', 'Inglês', 'Ingles');
    else if (/french|fran/.test(low)) out.push('French', 'Francês', 'Frances', 'Français');
    else if (/spanish|espan|castel/.test(low)) out.push('Spanish', 'Español', 'Espanhol');
    else if (/german|alem|deutsch/.test(low)) out.push('German', 'Deutsch', 'Alemão');
    else if (/italian|ital/.test(low)) out.push('Italian', 'Italiano');
    else if (/arab|[aá]rab/.test(low)) out.push('Arabic', 'Árabe');
    else if (/chinese|mandarin|chin/.test(low)) out.push('Chinese', 'Mandarin', 'Chinês');
    return out;
  }

  function proficiencyCandidates(levelText) {
    const l = String(levelText || '').toLowerCase();
    const out = [];
    if (levelText) out.push(levelText);
    if (/native|nativo|matern|c2|fluent|fluente|proficient|5\\s*\\/\\s*5/.test(l)) {
      out.push('Fluent', 'Native', 'Native or Bilingual', 'C2', 'Proficient', 'Advanced', 'Fluente', 'Nativo', 'High', '5');
    } else if (/c1|advanced|avan[cç]|4\\s*\\/\\s*5/.test(l)) {
      out.push('Advanced', 'Fluent', 'C1', 'Proficient', 'Full Professional', 'Avançado', 'High', '4');
    } else if (/b2|b1|intermed|working|3\\s*\\/\\s*5/.test(l)) {
      out.push('Intermediate', 'Working', 'Professional Working', 'B2', 'B1', 'Moderate', 'Intermédio', 'Medium', '3');
    } else if (/a2|a1|basic|b[aá]sic|element|beginner|2\\s*\\/\\s*5|1\\s*\\/\\s*5/.test(l)) {
      out.push('Basic', 'Elementary', 'Beginner', 'Limited Working', 'A2', 'A1', 'Básico', 'Low', '2');
    } else {
      out.push('Fluent', 'Advanced', 'Intermediate');
    }
    return out;
  }

  async function fillScopedFields(container, rules) {
    let count = 0;
    const inputs = Array.from(container.querySelectorAll('input:not([type="hidden"]):not([type="password"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]), textarea')).filter(isVisible);
    for (const el of inputs) {
      if (stopSignal) break;
      const meta = getFieldMeta(el);
      if (!meta) continue;
      const isSearch = isSearchBoxInput(el);
      const searchUncommitted = isSearch && isSearchPromptUncommitted(el);
      const sigKey = 'picked:' + meta.slice(0, 70) + ':' + (el.id || el.name || '');

      if (el.value && el.value.trim()) {
        if (!searchUncommitted || filledSignatures.has(sigKey)) continue;
      }

      const hit = rules.find((r) => r.val && (!r.type || r.type === el.type) && r.re.test(meta));
      if (!hit) continue;

      if (isSearch) {
        const cands = Array.isArray(hit.val) ? hit.val : [hit.val];
        const picked = await pickSearchPromptOption(el, cands, false);
        if (picked) {
          filledSignatures.add(sigKey);
          count++;
        }
        continue;
      }

      const rawVal = Array.isArray(hit.val) ? String(hit.val[0] || '') : String(hit.val);
      if (!rawVal) continue;

      await spotlight(el, '#3b82f6');
      setNativeValue(el, rawVal, false);
      await sleep(200);

      if (el.value.trim() === '' && rawVal.trim() !== '') {
        setNativeValue(el, rawVal, false);
        await sleep(200);
      }

      count++;
      hudLog('Preenchido: ' + meta.slice(0, 32) + ' -> ' + rawVal.slice(0, 26));
    }

    const nativeSelects = Array.from(container.querySelectorAll('select')).filter(isVisible);
    for (const sEl of nativeSelects) {
      if (stopSignal) break;
      if (sEl.selectedIndex > 0 && sEl.value) continue;
      const meta = getFieldMeta(sEl);
      const hit = rules.find((r) => r.val && r.re.test(meta));
      if (!hit) continue;
      const cands = Array.isArray(hit.val) ? hit.val : [hit.val];
      for (const c of cands) {
        const low = String(c).toLowerCase().trim();
        if (!low) continue;
        const opt = Array.from(sEl.options).find((o) => {
          const t = (o.textContent || o.value || '').toLowerCase().trim();
          return t && o.value !== '' && (t === low || (low.length >= 2 && t.includes(low)));
        });
        if (opt) {
          await spotlight(sEl, '#3b82f6');
          setNativeSelect(sEl, opt.value);
          await sleep(140);
          count++;
          hudLog('Selecionado: ' + meta.slice(0, 30) + ' -> ' + (opt.textContent || '').trim());
          break;
        }
      }
    }

    const customBtns = Array.from(container.querySelectorAll('button[aria-haspopup="listbox"], button[data-automation-id*="dropdown"], [role="combobox"]:not(input), [class*="select__control"]')).filter(isVisible);
    for (const btn of customBtns) {
      if (stopSignal) break;
      const txt = (btn.textContent || '').replace(/\\s+/g, ' ').trim();
      if (txt && !/^(select one|select|choose|selecionar|escolher|please select|--|)$/i.test(txt)) continue;
      const meta = getFieldMeta(btn);
      const hit = rules.find((r) => r.val && r.re.test(meta));
      if (hit) {
        const ok = await selectAriaDropdown(btn, hit.val);
        if (ok) {
          count++;
          hudLog('Dropdown: ' + meta.slice(0, 30));
        }
      }
    }

    const radioGroups = new Map();
    const radios = Array.from(container.querySelectorAll('input[type="radio"]')).filter((r) => isVisible(r) || (r.closest('label') && isVisible(r.closest('label'))));
    for (const r of radios) {
      const grpKey = r.name ? 'name:' + r.name : (r.closest('fieldset, [role="radiogroup"]') ? 'fs:' + Array.from(container.querySelectorAll('fieldset, [role="radiogroup"]')).indexOf(r.closest('fieldset, [role="radiogroup"]')) : '');
      if (!grpKey) continue;
      if (!radioGroups.has(grpKey)) radioGroups.set(grpKey, []);
      radioGroups.get(grpKey).push(r);
    }
    for (const grp of radioGroups.values()) {
      if (stopSignal) break;
      if (grp.some((r) => r.checked)) continue;
      const sample = grp[0];
      const fs = sample.closest('fieldset, [role="radiogroup"], [data-automation-id*="formField"], .form-group');
      const qMeta = (fs?.querySelector('legend, label, [data-automation-id="fieldLabel"]')?.textContent || getFieldMeta(sample)).replace(/\\s+/g, ' ').trim();
      if (!qMeta) continue;
      const hit = rules.find((r) => r.val && r.re.test(qMeta));
      if (!hit) continue;
      const ansList = (Array.isArray(hit.val) ? hit.val : [hit.val]).map((x) => String(x || '').toLowerCase().trim()).filter(Boolean);
      for (const radio of grp) {
        const rTxt = (radio.closest('label')?.textContent || (radio.id ? document.querySelector('label[for="' + safeEscape(radio.id) + '"]')?.textContent : '') || radio.value || '').toLowerCase().trim();
        const isYes = /^(yes|sim|true|y)$/.test(rTxt) && ansList.some((a) => /^(yes|sim|true|authorized|eligible)/.test(a));
        const isNo = /^(no|n[aã]o|false|n)$/.test(rTxt) && ansList.some((a) => /^(no|n[aã]o|false)/.test(a));
        const isExact = ansList.some((a) => rTxt === a || (a.length >= 2 && rTxt.includes(a)));
        if (isYes || isNo || isExact) {
          await spotlight(radio.closest('label') || radio, '#3b82f6');
          setNativeCheck(radio, true);
          count++;
          hudLog('Opção: ' + qMeta.slice(0, 28) + ' -> ' + rTxt);
          break;
        }
      }
    }

    const checkboxes = Array.from(container.querySelectorAll('input[type="checkbox"]')).filter((c) => isVisible(c) || (c.closest('label') && isVisible(c.closest('label'))));
    for (const chk of checkboxes) {
      if (stopSignal) break;
      const meta = getFieldMeta(chk);
      if (!meta) continue;
      const hit = rules.find((r) => r.checkDesired !== undefined && r.re.test(meta));
      if (!hit) continue;
      if (Boolean(chk.checked) !== Boolean(hit.checkDesired)) {
        await spotlight(chk.closest('label') || chk, '#3b82f6');
        setNativeCheck(chk, Boolean(hit.checkDesired));
        await sleep(180);
        count++;
        hudLog('Checkbox: ' + meta.slice(0, 34) + ' -> ' + (hit.checkDesired ? 'Sim' : 'Não'));
      }
    }

    return count;
  }

  async function handleRepeatableWorkExperience(profile) {
    const exps = profile.experiences || [];
    if (exps.length === 0) return 0;
    const sec = findSectionContainer(/work\\s*experience|experi[eê]ncia\\s*profissional|employment\\s*history/i);
    if (!sec) return 0;

    let addedCount = 0;
    const targetCount = Math.min(exps.length, 4);
    for (let idx = 0; idx < targetCount; idx++) {
      if (stopSignal) break;
      let cards = findRepeatableCards(sec, /workExperience-\\d+/i);
      const existingTitles = Array.from(sec.querySelectorAll('input')).filter((i) => isVisible(i) && /job\\s*title|position|cargo/i.test(getFieldMeta(i)));
      if (idx >= Math.max(cards.length, existingTitles.length)) {
        const addBtn = findAddButtonIn(sec);
        if (!addBtn) break;
        hudLog('Abrindo Work Experience #' + (idx + 1) + ' (clicando Add)…', '#93c5fd');
        await spotlight(addBtn, '#3b82f6');
        addBtn.click();
        await sleep(950);
        cards = findRepeatableCards(sec, /workExperience-\\d+/i);
      }
      const scopeEl = cards[idx] || sec;
      const exp = exps[idx];

      // Mark "I currently work here" FIRST so Workday hides/disables To * when appropriate
      if (exp.current) {
        const chk = Array.from(scopeEl.querySelectorAll('input[type="checkbox"]')).filter(isVisible).find((c) => /currently\\s*work|currently|atual/i.test(getFieldMeta(c)));
        if (chk && !chk.checked) {
          await spotlight(chk, '#3b82f6');
          setNativeCheck(chk, true);
          await sleep(320);
          addedCount++;
        }
      }

      const rules = [
        { re: /job\\s*title|position|cargo/i, val: exp.role },
        { re: /company|employer|organization|empresa/i, val: exp.company },
        { re: /location|city|localidade/i, val: exp.location || profile.location },
        { re: /role\\s*description|description|responsibilities|descri[cç][aã]o/i, val: exp.description },
        { re: /(?:from|startDate|start).*month/i, val: exp.startMonth },
        { re: /(?:from|startDate|start).*year/i, val: exp.startYear },
        { re: /(?:to|endDate|end).*month/i, val: exp.current ? '' : (exp.endMonth || '12') },
        { re: /(?:to|endDate|end).*year/i, val: exp.current ? '' : (exp.endYear || exp.startYear) },
        { re: /startDate|\\bfrom\\b/i, type: 'month', val: exp.startYear ? (exp.startYear + '-' + (exp.startMonth || '01')) : '' },
        { re: /endDate|\\bto\\b/i, type: 'month', val: exp.current ? '' : (exp.endYear ? (exp.endYear + '-' + (exp.endMonth || '12')) : '') },
        { re: /startDate|\\bfrom\\b/i, val: exp.startYear ? ((exp.startMonth || '01') + '/' + exp.startYear) : '' },
        { re: /endDate|\\bto\\b/i, val: exp.current ? '' : (exp.endYear ? ((exp.endMonth || '12') + '/' + exp.endYear) : '') }
      ];
      addedCount += await fillScopedFields(scopeEl, rules);

      // Verify Workday To * spinbuttons didn't stay empty or cleared by React
      if (!exp.current && (exp.endYear || exp.startYear)) {
        const toMonth = exp.endMonth || '12';
        const toYear = exp.endYear || exp.startYear;
        const spinInputs = Array.from(scopeEl.querySelectorAll('input[role="spinbutton"], input[data-automation-id*="dateSection"]')).filter(isVisible);
        for (const sp of spinInputs) {
          const spMeta = getFieldMeta(sp);
          if (!/endDate|\\bto\\b/i.test(spMeta)) continue;
          const isMonth = /month/i.test(spMeta);
          const isYear = /year/i.test(spMeta);
          const want = isMonth ? toMonth : isYear ? toYear : '';
          if (want && (!sp.value.trim() || sp.getAttribute('aria-invalid') === 'true' || getFieldWrap(sp)?.querySelector('[data-automation-id="errorMessage"]'))) {
            await spotlight(sp, '#3b82f6');
            setNativeValue(sp, want, false);
            await sleep(220);
            addedCount++;
          }
        }
      }
    }
    return addedCount;
  }

  async function handleRepeatableEducation(profile) {
    const edus = profile.educations || [];
    if (edus.length === 0) return 0;
    const sec = findSectionContainer(/^education$|forma[cç][aã]o|educa[cç][aã]o|academic/i);
    if (!sec) return 0;

    let addedCount = 0;
    const targetCount = Math.min(edus.length, 3);
    for (let idx = 0; idx < targetCount; idx++) {
      if (stopSignal) break;
      let cards = findRepeatableCards(sec, /education-\\d+/i);
      const existingSchools = Array.from(sec.querySelectorAll('input')).filter((i) => isVisible(i) && /school|university|college|universidade/i.test(getFieldMeta(i)));
      if (idx >= Math.max(cards.length, existingSchools.length)) {
        const addBtn = findAddButtonIn(sec);
        if (!addBtn) break;
        hudLog('Abrindo Education #' + (idx + 1) + ' (clicando Add)…', '#93c5fd');
        await spotlight(addBtn, '#3b82f6');
        addBtn.click();
        await sleep(950);
        cards = findRepeatableCards(sec, /education-\\d+/i);
      }
      const scopeEl = cards[idx] || sec;
      const ed = edus[idx];
      const rules = [
        { re: /school|university|college|institution|universidade|escola/i, val: ed.school },
        { re: /degree|grau|diploma/i, val: degreeCandidates(ed.degree) },
        { re: /field\\s*of\\s*study|fieldofstudy|major|curso|[aá]rea/i, val: fieldOfStudyCandidates(ed.degree) },
        { re: /gpa|grade|overall\\s*result|nota|m[eé]dia/i, val: ed.gpaOrHonors },
        { re: /(?:from|startDate|firstYear|start).*year/i, val: ed.startYear },
        { re: /(?:to|endDate|lastYear|expected|end).*year/i, val: ed.endYear }
      ];
      addedCount += await fillScopedFields(scopeEl, rules);
    }
    return addedCount;
  }

  async function handleRepeatableLanguages(profile) {
    const langs = profile.languages || [];
    if (langs.length === 0) return 0;
    const sec = findSectionContainer(/^languages?$|idiomas?|l[ií]nguas?/i, /language\\s*preference|choose\\s*language|site\\s*language/i);
    if (!sec) return 0;

    let addedCount = 0;
    const targetCount = Math.min(langs.length, 5);
    for (let idx = 0; idx < targetCount; idx++) {
      if (stopSignal) break;
      let cards = findRepeatableCards(sec, /language-\\d+/i);
      const existingLangControls = Array.from(sec.querySelectorAll('select, input:not([type="checkbox"]), button[aria-haspopup="listbox"], [role="combobox"]'))
        .filter((el) => isVisible(el) && /\\blanguage\\b|idioma|l[ií]ngua/i.test(getFieldMeta(el)));
      if (idx >= Math.max(cards.length, existingLangControls.length)) {
        const addBtn = findAddButtonIn(sec);
        if (!addBtn) break;
        hudLog('Abrindo Idioma #' + (idx + 1) + ' (clicando Add)…', '#93c5fd');
        await spotlight(addBtn, '#3b82f6');
        addBtn.click();
        await sleep(900);
        cards = findRepeatableCards(sec, /language-\\d+/i);
      }
      const scopeEl = cards[idx] || sec;
      const lang = langs[idx];
      const langCands = languageCandidates(lang.name);
      const profCands = proficiencyCandidates(lang.level);
      const rules = [
        { re: /reading|speaking|writing|comprehension|listening|overall|proficiency|fluency|level|n[ií]vel|leitura|escrita|fala|compreens/i, val: profCands },
        { re: /\\blanguage\\b|idioma|l[ií]ngua/i, val: langCands }
      ];
      addedCount += await fillScopedFields(scopeEl, rules);
      if (/fluent|native|matern|c1|c2|avan[cç]|proficient/i.test(lang.level || '')) {
        const chk = Array.from(scopeEl.querySelectorAll('input[type="checkbox"]')).filter(isVisible).find((c) => /fluent|native|fluente|nativo/i.test(getFieldMeta(c)) && !c.checked);
        if (chk) { await spotlight(chk, '#3b82f6'); setNativeCheck(chk, true); await sleep(180); addedCount++; }
      }
    }
    return addedCount;
  }

  async function handleSkillsAndWebsites(profile) {
    let addedCount = 0;
    const webUrl = profile.linkedin || profile.website;
    if (webUrl) {
      const webSec = findSectionContainer(/^websites?$/i);
      if (webSec) {
        const existingWeb = Array.from(webSec.querySelectorAll('input')).filter(isVisible);
        if (existingWeb.length === 0) {
          const addBtn = findAddButtonIn(webSec);
          if (addBtn) {
            await spotlight(addBtn, '#3b82f6');
            addBtn.click();
            await sleep(750);
          }
        }
        addedCount += await fillScopedFields(webSec, [{ re: /url|website|link|http/i, val: webUrl }]);
      }
    }

    const skills = (profile.skills || []).map((s) => String(s).split(':')[0].trim()).filter((s) => s.length >= 2 && s.length <= 42);
    if (skills.length > 0) {
      const skillSec = findSectionContainer(/^skills?$|compet[eê]ncias/i);
      if (skillSec) {
        const searchBox = Array.from(skillSec.querySelectorAll('input[type="text"], input:not([type]), input[data-automation-id*="search"]')).find(isVisible);
        if (searchBox && !filledSignatures.has('skills_done')) {
          filledSignatures.add('skills_done');
          for (const sk of skills.slice(0, 5)) {
            if (stopSignal) break;
            const picked = await pickSearchPromptOption(searchBox, [sk], false);
            if (picked) {
              addedCount++;
              hudLog('Skill adicionada: ' + sk, '#34d399');
            }
          }
        }
      }
    }
    return addedCount;
  }

  function buildSimplePdfBase64(title, bodyText) {
    const normalizeAscii = (txt) => String(txt || '')
      .normalize('NFD')
      .replace(/[\\u0300-\\u036f]/g, '')
      .replace(/[^\\x20-\\x7E\\n]/g, ' ')
      .replace(/\\\\/g, '\\\\\\\\')
      .replace(/\\(/g, '\\\\(')
      .replace(/\\)/g, '\\\\)');

    const rawLines = (title ? [title, ''] : []).concat(String(bodyText || '').split(/\\r?\\n/));
    const wrapped = [];
    for (const line of rawLines) {
      const words = normalizeAscii(line).trim().split(/\\s+/);
      if (words.length === 1 && !words[0]) {
        wrapped.push('');
        continue;
      }
      let cur = '';
      for (const w of words) {
        if ((cur + ' ' + w).trim().length > 86) {
          wrapped.push(cur.trim());
          cur = w;
        } else {
          cur = (cur + ' ' + w).trim();
        }
      }
      if (cur) wrapped.push(cur);
    }

    const lines = wrapped.slice(0, 44);
    let stream = 'BT\\n/F1 11 Tf\\n54 750 Td\\n14 TL\\n';
    for (let i = 0; i < lines.length; i++) {
      stream += '(' + lines[i] + ') Tj T*\\n';
    }
    stream += 'ET';

    const objs = [
      '1 0 obj\\n<< /Type /Catalog /Pages 2 0 R >>\\nendobj\\n',
      '2 0 obj\\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\\nendobj\\n',
      '3 0 obj\\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\\nendobj\\n',
      '4 0 obj\\n<< /Length ' + stream.length + ' >>\\nstream\\n' + stream + '\\nendstream\\nendobj\\n',
      '5 0 obj\\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\\nendobj\\n'
    ];

    let pdf = '%PDF-1.4\\n';
    const offsets = [0];
    for (const o of objs) {
      offsets.push(pdf.length);
      pdf += o;
    }
    const xrefPos = pdf.length;
    pdf += 'xref\\n0 ' + (objs.length + 1) + '\\n0000000000 65535 f \\n';
    for (let i = 1; i < offsets.length; i++) {
      pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \\n';
    }
    pdf += 'trailer\\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\\nstartxref\\n' + xrefPos + '\\n%%EOF';
    return btoa(pdf);
  }

  function detectAllDocCategoriesForDropzone(sig) {
    const s = String(sig || '').toLowerCase();
    const cats = [];
    if (/\\bcv\\b|resume|curr[ií]culo/.test(s)) cats.push('cv');
    if (/cover\\s*letter|motivation\\s*letter|carta\\s*de\\s*apresenta|carta\\s*de\\s*motiva|\\bcover\\b/.test(s)) cats.push('cover_letter');
    if (/diploma|degree|transcript|academic|licenciatura|mestrado/.test(s)) cats.push('degree');
    if (/certif|license|licen[cç]a|training/.test(s)) cats.push('certificate');
    if (/passport|national\\s*id|identidade|\\bbi\\b|passaporte/.test(s)) cats.push('id_passport');
    if (/visa|work\\s*permit|work\\s*auth|autoriza/.test(s)) cats.push('work_auth');
    if (/reference|referee|refer[eê]ncia/.test(s)) cats.push('references');
    if (/portfolio|sample|portf[oó]lio/.test(s)) cats.push('portfolio');
    if (cats.length === 0) cats.push('cv');
    return Array.from(new Set(cats));
  }

  async function handleFileUploads(packet, job, profile) {
    const stored = await new Promise((resolve) => chrome.storage.local.get(['cpExtensionDocs'], resolve));
    const docMap = Object.assign({}, packet?.embeddedDocs?.byCategory || {});
    if (packet?.embeddedDocs?.cv && !docMap.cv) docMap.cv = packet.embeddedDocs.cv;
    if (packet?.embeddedDocs?.coverLetter && !docMap.cover_letter) docMap.cover_letter = packet.embeddedDocs.coverLetter;
    if (stored?.cpExtensionDocs?.cv) docMap.cv = stored.cpExtensionDocs.cv;
    if (stored?.cpExtensionDocs?.cover_letter) docMap.cover_letter = stored.cpExtensionDocs.cover_letter;
    if (stored?.cpExtensionDocs?.coverLetter && !stored?.cpExtensionDocs?.cover_letter) docMap.cover_letter = stored.cpExtensionDocs.coverLetter;

    // If user didn't upload a Cover Letter PDF yet, auto-generate a real PDF from AI cover letter text!
    if (!docMap.cover_letter && (job?.coverLetter || job?.motivationStatement)) {
      try {
        const cleanOrg = String(job.organization || 'Application').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 28);
        const generatedB64 = buildSimplePdfBase64(
          'Cover Letter — ' + (job.positionTitle || '') + ' (' + (job.organization || '') + ')',
          (profile?.fullName ? profile.fullName + ' | ' + (profile.email || '') + '\\n\\n' : '') + (job.coverLetter || job.motivationStatement)
        );
        docMap.cover_letter = {
          fileName: 'Cover_Letter_' + cleanOrg + '.pdf',
          mimeType: 'application/pdf',
          base64: generatedB64
        };
      } catch {}
    }

    const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
    let attached = 0;
    const missingTypes = [];

    for (let idx = 0; idx < fileInputs.length; idx++) {
      const fi = fileInputs[idx];
      const wrap = fi.closest('[data-automation-id*="formField"], [data-automation-id*="attachment"], section, fieldset, .form-group, div');
      const wrapText = (wrap?.textContent || '').replace(/\\s+/g, ' ').slice(0, 650);
      const wrapLow = wrapText.toLowerCase();
      const sig = (getFieldMeta(fi) + ' :: ' + wrapText.slice(0, 260)).replace(/\\s+/g, ' ').trim();
      const cats = detectAllDocCategoriesForDropzone(sig);

      for (const cat of cats) {
        if (stopSignal) break;
        const dedupeKey = 'filecat:' + idx + ':' + cat;
        if (filledSignatures.has(dedupeKey)) continue;

        const doc = docMap[cat];
        if (!doc?.base64) {
          missingTypes.push(cat);
          continue;
        }

        // Skip if this exact file is already visibly attached inside this dropzone ("Successfully Uploaded!")
        if (doc.fileName && wrapLow.includes(doc.fileName.toLowerCase())) {
          filledSignatures.add(dedupeKey);
          continue;
        }

        try {
          const bin = atob(doc.base64);
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          const file = new File([arr], doc.fileName || (cat + '.pdf'), { type: doc.mimeType || 'application/pdf' });
          const dt = new DataTransfer();
          dt.items.add(file);
          fi.files = dt.files;
          fi.dispatchEvent(new Event('input', { bubbles: true }));
          fi.dispatchEvent(new Event('change', { bubbles: true }));
          filledSignatures.add(dedupeKey);
          attached++;
          hudLog('Anexo (' + cat + ') carregado: ' + file.name, '#34d399');
          await sleep(1300);
        } catch {
          missingTypes.push(cat);
        }
      }
    }
    if (missingTypes.length > 0) {
      hudLog('Documento pedido (' + Array.from(new Set(missingTypes)).join(', ') + ') — guarde em Perfil -> Documentos.', '#fbbf24');
    }
    return attached;
  }

  function detectPauseObstacles() {
    const hasPass = Array.from(document.querySelectorAll('input[type="password"]')).some(isVisible);
    const hasCaptcha = Array.from(document.querySelectorAll('iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="turnstile"]')).some(isVisible);
    if (hasPass) return 'Login detetado — inicie sessão manualmente e clique em Retomar.';
    if (hasCaptcha) return 'CAPTCHA detetado — resolva manualmente e clique em Retomar.';
    return null;
  }

  function findNextAndSubmitButtons() {
    const btns = Array.from(document.querySelectorAll('button, input[type="submit"], a[role="button"]')).filter(isVisible);
    const getTxt = (b) => (b.textContent || b.getAttribute('value') || '').replace(/\\s+/g, ' ').trim();
    const submitBtn = btns.find((b) => /^(submit|submit application|enviar candidatura|submeter|finish|complete application)$/i.test(getTxt(b)));
    const nextBtn = btns.find((b) => /^(save and continue|continue|next|guardar e continuar|continuar|seguinte|avancar|avan[cç]ar)$/i.test(getTxt(b)));
    return { submitBtn, nextBtn };
  }

  function compactLabelForAi(raw) {
    const clean = String(raw || '').replace(/\\s+/g, ' ').trim();
    if (clean.length <= 680) return clean;
    return clean.slice(0, 340) + ' ... ' + clean.slice(-320);
  }

  function collectPageDiagnosticsForAi() {
    document.querySelectorAll('[data-cp-ai-key]').forEach((n) => n.removeAttribute('data-cp-ai-key'));

    const errors = Array.from(document.querySelectorAll('[data-automation-id="errorMessage"], [role="alert"], .error-message, [class*="errorMessage"]'))
      .filter(isVisible)
      .map((e) => (e.textContent || '').replace(/\\s+/g, ' ').trim())
      .filter((t) => t.length > 2 && !/^errors? found$/i.test(t))
      .slice(0, 12);

    const unresolvedFields = [];
    const seen = new Set();
    let seq = 0;

    const candidates = Array.from(document.querySelectorAll('input:not([type="hidden"]):not([type="password"]):not([type="file"]):not([type="submit"]):not([type="button"]), textarea, select, button[aria-haspopup="listbox"], [role="combobox"]:not(input), [class*="select__control"]')).filter(isVisible);

    for (const el of candidates) {
      if (unresolvedFields.length >= 28) break;
      const meta = getFieldMeta(el);
      if (!meta || seen.has(el)) continue;
      seen.add(el);

      const wrap = getFieldWrap(el);
      const hasError = el.getAttribute('aria-invalid') === 'true' || Boolean(wrap?.querySelector('[data-automation-id="errorMessage"], [aria-invalid="true"]'));

      if (el.type === 'radio') {
        const fs = el.closest('fieldset, [role="radiogroup"], [data-automation-id*="formField"], .form-group') || wrap;
        const allRadios = fs ? Array.from(fs.querySelectorAll('input[type="radio"]')) : [el];
        if (allRadios.some((r) => r.checked)) continue;
        const firstR = allRadios[0];
        if (seen.has(firstR) && firstR !== el) continue;
        allRadios.forEach((r) => seen.add(r));
        const key = 'ai_f_' + (++seq);
        firstR.setAttribute('data-cp-ai-key', key);
        const qLabel = (extractPromptTextFromWrap(fs, firstR) || meta).replace(/\\s+/g, ' ').trim();
        const opts = allRadios.map((r) => (r.closest('label')?.textContent || (r.id ? document.querySelector('label[for="' + safeEscape(r.id) + '"]')?.textContent : '') || r.value || '').replace(/\\s+/g, ' ').trim()).filter(Boolean);
        unresolvedFields.push({ fieldKey: key, label: compactLabelForAi(qLabel), tag: 'radiogroup', type: 'radio', currentValue: '', hasError, isSearchbox: false, options: opts.slice(0, 20) });
        continue;
      }

      if (el.type === 'checkbox') {
        if (!hasError && !/currently\\s*work|agree|consent|confirm|certify|truth|declare|terms|privacy|indemnif/i.test(meta)) continue;
        if (el.checked && !hasError) continue;
        const key = 'ai_f_' + (++seq);
        el.setAttribute('data-cp-ai-key', key);
        unresolvedFields.push({ fieldKey: key, label: compactLabelForAi(meta), tag: 'input', type: 'checkbox', currentValue: String(el.checked), hasError, isSearchbox: false });
        continue;
      }

      if (el.tagName === 'SELECT') {
        if (el.selectedIndex > 0 && el.value && !hasError) continue;
        const key = 'ai_f_' + (++seq);
        el.setAttribute('data-cp-ai-key', key);
        const opts = Array.from(el.options).filter((o) => o.value !== '').map((o) => (o.textContent || o.value).trim()).filter(Boolean).slice(0, 40);
        unresolvedFields.push({ fieldKey: key, label: compactLabelForAi(meta), tag: 'select', type: 'select', currentValue: el.value || '', hasError, isSearchbox: false, options: opts });
        continue;
      }

      if (el.matches('button[aria-haspopup="listbox"], [role="combobox"]:not(input), [class*="select__control"]')) {
        const txt = (el.textContent || '').replace(/\\s+/g, ' ').trim();
        if (txt && !/^(select one|select|choose|selecionar|escolher|please select|--|)$/i.test(txt) && !hasError) continue;
        const key = 'ai_f_' + (++seq);
        el.setAttribute('data-cp-ai-key', key);
        unresolvedFields.push({ fieldKey: key, label: compactLabelForAi(meta), tag: 'dropdown', type: 'dropdown', currentValue: txt, hasError, isSearchbox: false });
        continue;
      }

      const isSearch = isSearchBoxInput(el);
      const curVal = (el.value || '').trim();
      if (isSearch) {
        if (!isSearchPromptUncommitted(el) && !hasError) continue;
      } else {
        if (curVal && !hasError) continue;
      }
      const key = 'ai_f_' + (++seq);
      el.setAttribute('data-cp-ai-key', key);
      unresolvedFields.push({ fieldKey: key, label: compactLabelForAi(meta), tag: el.tagName.toLowerCase(), type: el.type || 'text', currentValue: curVal.slice(0, 80), hasError, isSearchbox: isSearch });
    }

    return { errors, unresolvedFields };
  }

  async function runAiThinkingPass(packet, job, profile, reasonLabel) {
    if (!packet?.aiBridge?.authToken || !packet?.aiBridge?.apiOrigin) return 0;
    const { errors, unresolvedFields } = collectPageDiagnosticsForAi();
    if (errors.length === 0 && unresolvedFields.length === 0) return 0;

    hudLog('IA CareerPilot a analisar ' + unresolvedFields.length + ' campo(s) (' + (reasonLabel || 'campos pendentes') + ')…', '#c4b5fd');

    const compactProfile = {
      fullName: profile.fullName,
      title: profile.title,
      location: profile.location,
      country: profile.country,
      languages: profile.languages,
      skills: (profile.skills || []).slice(0, 12),
      certifications: (profile.certifications || []).slice(0, 8),
      experiences: (profile.experiences || []).slice(0, 4).map((e) => ({
        role: e.role,
        company: e.company,
        startMonth: e.startMonth,
        startYear: e.startYear,
        endMonth: e.endMonth,
        endYear: e.endYear,
        current: e.current
      })),
      educations: (profile.educations || []).slice(0, 3)
    };
    const compactJob = {
      organization: job?.organization || '',
      positionTitle: job?.positionTitle || '',
      platform: job?.platform || '',
      screeningAnswers: (job?.screeningAnswers || []).slice(0, 12),
      mappedFields: (job?.mappedFields || []).slice(0, 16)
    };

    const resp = await new Promise((resolve) => {
      let settled = false;
      const done = (r) => {
        if (settled) return;
        settled = true;
        resolve(r);
      };
      const timer = setTimeout(() => done({ ok: false, error: 'Timeout AI bridge' }), 18500);
      try {
        chrome.runtime.sendMessage({
          type: 'CP_AGENT_THINK',
          apiOrigin: packet.aiBridge.apiOrigin,
          authToken: packet.aiBridge.authToken,
          payload: {
            platform: job?.platform || document.title || 'Web Portal',
            pageHeading: (document.querySelector('h1, h2')?.textContent || '').trim(),
            pageUrl: location.href,
            errors,
            unresolvedFields,
            profile: compactProfile,
            job: compactJob,
            language: 'pt'
          }
        }, (r) => {
          clearTimeout(timer);
          if (chrome.runtime?.lastError) {
            done({ ok: false, error: chrome.runtime.lastError.message });
          } else {
            done(r);
          }
        });
      } catch (e) {
        clearTimeout(timer);
        done({ ok: false, error: String(e) });
      }
    });

    if (!resp?.ok || !resp?.data) {
      hudLog('IA em tempo de espera (' + (resp?.error || resp?.status || 'sem resposta') + ') — mantendo heurística local.', '#94a3b8');
      return 0;
    }

    if (resp.data.thoughtSummary) {
      hudLog('IA: ' + resp.data.thoughtSummary, '#c4b5fd');
    }

    const actions = Array.isArray(resp.data.actions) ? resp.data.actions : [];
    let applied = 0;

    for (const act of actions) {
      if (stopSignal) break;
      const target = document.querySelector('[data-cp-ai-key="' + safeEscape(act.fieldKey) + '"]');
      if (!target || !isVisible(target)) continue;

      if (act.actionType === 'search_and_pick') {
        const terms = [act.value].concat(act.fallbackSearchTerms || []).filter(Boolean);
        const ok = await pickSearchPromptOption(target, terms, false);
        if (ok) applied++;
      } else if (act.actionType === 'select_option') {
        if (target.tagName === 'SELECT') {
          const want = String(act.value || '').toLowerCase();
          const opt = Array.from(target.options).find((o) => (o.textContent || o.value || '').trim().toLowerCase() === want)
            || Array.from(target.options).find((o) => (o.textContent || '').toLowerCase().includes(want));
          if (opt) {
            await spotlight(target, '#3b82f6');
            setNativeSelect(target, opt.value);
            await sleep(160);
            applied++;
          }
        } else if (target.type === 'radio') {
          const fs = target.closest('fieldset, [role="radiogroup"], [data-automation-id*="formField"], .form-group') || getFieldWrap(target);
          const radios = fs ? Array.from(fs.querySelectorAll('input[type="radio"]')) : [target];
          const want = String(act.value || '').toLowerCase();
          const matchR = radios.find((r) => {
            const lbl = (r.closest('label')?.textContent || (r.id ? document.querySelector('label[for="' + safeEscape(r.id) + '"]')?.textContent : '') || r.value || '').toLowerCase();
            return lbl === want || lbl.includes(want);
          });
          if (matchR) {
            await spotlight(matchR.closest('label') || matchR, '#3b82f6');
            setNativeCheck(matchR, true);
            await sleep(160);
            applied++;
          }
        } else {
          const ok = await selectAriaDropdown(target, [act.value].concat(act.fallbackSearchTerms || []));
          if (ok) applied++;
        }
      } else if (act.actionType === 'check') {
        await spotlight(target, '#3b82f6');
        setNativeCheck(target, String(act.value) !== 'false');
        await sleep(220);
        applied++;
      } else if (act.actionType === 'fill' && act.value) {
        await spotlight(target, '#3b82f6');
        setNativeValue(target, String(act.value), false);
        await sleep(180);
        applied++;
      }
    }
    return applied;
  }

  async function runSinglePass(state, allowAdvance) {
    ensureHud();
    const packet = state?.packet;
    if (!packet) {
      hudLog('Sem pacote carregado. Abra o popup da extensão.', '#fb7185');
      return 'stop';
    }
    const obstacle = detectPauseObstacles();
    if (obstacle) {
      setHudStatus('Pausado (Ação humana)', '#fbbf24');
      hudLog(obstacle, '#fbbf24');
      return 'pause';
    }

    const job = state.jobIndex >= 0 && packet.jobs?.[state.jobIndex]
      ? packet.jobs[state.jobIndex]
      : { mappedFields: [], screeningAnswers: [], coverLetter: '', tailoredSummary: packet.profile?.summary || '', motivationStatement: '' };
    const profile = packet.profile || {};

    hudLog('Analisando secções e campos desta etapa…', '#93c5fd');
    let totalFilled = 0;
    totalFilled += await handleRepeatableWorkExperience(profile);
    totalFilled += await handleRepeatableEducation(profile);
    totalFilled += await handleRepeatableLanguages(profile);
    totalFilled += await handleSkillsAndWebsites(profile);

    const isCurrentlyUnStaff = (profile.experiences || []).some((e) =>
      Boolean(e?.current) && /\\b(un|united nations|wfp|undp|unicef|unhcr|fao|who|unesco|unops|unfpa|ilo|iom)\\b/i.test(String(e?.company || ''))
    );
    const escapeRe = (s) => s.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
    const flatRules = [
      // Clean-candidate ethical screening & attestation rules FIRST (so "right to work in the country" never collides with "country"!)
      { re: /arrested|indicted|summoned.*court|criminal\\s+proceeding|convicted|imprisoned|separated\\s+from\\s+service|unsatisfactory\\s+performance|disciplinary|administrative\\s+measures|sanctioned\\s+for\\s+misconduct|subject\\s+of\\s+an\\s+investigation|resigned.*investigation|sexual\\s+activity|under\\s+the\\s+age\\s+of\\s+18|felony|misdemeanor/i, val: ['No', 'Não', 'Non', 'False'] },
      { re: /relative.*spouse.*working|spouse.*working\\s+at|relative.*working\\s+at\\s+(wfp|the\\s+company|this\\s+organization)/i, val: ['No', 'Não', 'Non'] },
      { re: /special\\s+accommodations?|adjustments?\\s+during\\s+the\\s+recruitment|reasonable\\s+accommodation/i, val: ['No', 'Não', 'Non'] },
      { re: /currently\\s+working\\s+for\\s+(an?\\s+)?un\\s+organization|current\\s+un\\s+staff/i, val: isCurrentlyUnStaff ? ['Yes', 'Sim'] : ['No', 'Não'] },
      { re: /resident.*right\\s+to\\s+work|right\\s+to\\s+work|legally\\s+authorized\\s+to\\s+work|eligible\\s+to\\s+work/i, val: ['Yes', 'Sim', 'Oui', 'True'] },
      { re: /require.*visa\\s+sponsorship|need\\s+sponsorship/i, val: ['No', 'Não'] },
      { re: /i\\s+confirm\\s+that\\s+the\\s+above\\s+information|true,\\s+complete\\s+and\\s+correct|give\\s+full\\s+consent|clearcheck|expressly\\s+authorize|release,\\s+hold\\s+harmless|acknowledge\\s+and\\s+agree|i\\s+certify/i, val: ['Yes', 'I agree', 'Agree', 'Confirm', 'I confirm', 'Accept', 'I accept', 'Sim', 'True'], checkDesired: true },
      { re: /first[\\s_-]*name|given[\\s_-]*name|primeiro[\\s_-]*nome|legalname.*first/i, val: profile.firstName },
      { re: /last[\\s_-]*name|surname|family[\\s_-]*name|apelido|sobrenome|legalname.*last/i, val: profile.lastName },
      { re: /full[\\s_-]*name|your[\\s_-]*name|nome[\\s_-]*completo/i, val: profile.fullName },
      { re: /e[-\\s_]*mail/i, val: profile.email },
      { re: /phone|mobile|telephone|telefone|telem[oó]vel/i, val: profile.phone },
      { re: /linkedin/i, val: profile.linkedin },
      { re: /portfolio|website|github|site/i, val: profile.website },
      { re: /country|pa[ií]s/i, val: profile.country || profile.location },
      { re: /city|town|cidade|localidade/i, val: profile.city || profile.location },
      { re: /address|morada|endere[cç]o|location/i, val: profile.location },
      { re: /cover[\\s_-]*letter|carta[\\s_-]*de[\\s_-]*apresenta|motivation/i, val: job.coverLetter || job.motivationStatement },
      { re: /summary|about[\\s_-]*you|resumo/i, val: job.tailoredSummary }
    ];
    for (const sa of job.screeningAnswers || []) {
      if (!sa.requiresConfirmation && sa.answer && sa.question) {
        flatRules.unshift({ re: new RegExp(escapeRe(sa.question.slice(0, 32)), 'i'), val: sa.answer });
      }
    }
    for (const mf of job.mappedFields || []) {
      if (!mf.requiresUserInput && mf.mappedValue && mf.fieldLabel) {
        flatRules.unshift({ re: new RegExp(escapeRe(mf.fieldLabel), 'i'), val: mf.mappedValue });
      }
    }

    totalFilled += await fillScopedFields(document.body, flatRules);
    totalFilled += await handleFileUploads(packet, job, profile);

    // Embedded AI cognitive pass for unresolved fields / smart matching
    totalFilled += await runAiThinkingPass(packet, job, profile, 'campos em aberto');

    hudLog('Etapa preenchida (' + totalFilled + ' ação(ões) executada(s)).', totalFilled > 0 ? '#34d399' : '#94a3b8');

    const { submitBtn, nextBtn } = findNextAndSubmitButtons();
    if (submitBtn && !nextBtn) {
      await spotlight(submitBtn, '#f59e0b');
      setHudStatus('Pronto para Submit', '#f59e0b');
      hudLog('REVISÃO FINAL ALCANÇADA! O botão Submit foi destacado a âmbar e NÃO foi clicado. Confira tudo e clique Submit manualmente.', '#fbbf24');
      return 'stop';
    }

    if (allowAdvance && state.autoAdvance && nextBtn && !stopSignal) {
      await sleep(400);
      const beforeUrl = location.href;
      const beforeHeading = (document.querySelector('h1, h2')?.textContent || '').trim();
      hudLog('Avançando para a próxima etapa (' + (nextBtn.textContent || 'Continue').trim() + ')…', '#93c5fd');
      await spotlight(nextBtn, '#3b82f6');
      nextBtn.click();
      await sleep(2400);

      const afterHeading = (document.querySelector('h1, h2')?.textContent || '').trim();
      let errs = Array.from(document.querySelectorAll('[data-automation-id="errorMessage"], [role="alert"], [aria-invalid="true"]')).filter(isVisible);

      // Automatic Gemini AI Error-Recovery Pass if validation errors appeared
      if (errs.length > 0 && beforeUrl === location.href && beforeHeading === afterHeading && packet?.aiBridge?.authToken) {
        const aiFixed = await runAiThinkingPass(packet, job, profile, 'recuperação de erros');
        if (aiFixed > 0 && !stopSignal) {
          await sleep(500);
          const { nextBtn: retryNext } = findNextAndSubmitButtons();
          if (retryNext) {
            hudLog('Revalidando etapa após correção IA…', '#c4b5fd');
            retryNext.click();
            await sleep(2300);
            errs = Array.from(document.querySelectorAll('[data-automation-id="errorMessage"], [role="alert"], [aria-invalid="true"]')).filter(isVisible);
          }
        }
      }

      if (errs.length > 0 && beforeUrl === location.href && beforeHeading === (document.querySelector('h1, h2')?.textContent || '').trim()) {
        await spotlight(errs[0], '#f59e0b');
        setHudStatus('Pausado (Campo obrigatório)', '#fbbf24');
        hudLog('O portal pediu confirmação num campo obrigatório (assinalado a âmbar). Complete esse campo e clique em ▶ Retomar.', '#fbbf24');
        return 'pause';
      }
      return 'continue';
    }
    return 'stop';
  }

  async function runLoop() {
    if (isLoopBusy) return;
    isLoopBusy = true;
    stopSignal = false;
    try {
      for (let cycle = 0; cycle < 14; cycle++) {
        if (stopSignal) break;
        const stored = await new Promise((r) => chrome.storage.local.get(['cpAgentState'], r));
        const st = stored?.cpAgentState;
        if (!st?.running || st?.paused) break;
        setHudStatus('Em execução (' + (cycle + 1) + ')', '#34d399');
        const outcome = await runSinglePass(st, true);
        if (outcome === 'stop' || outcome === 'pause') {
          await new Promise((r) => chrome.storage.local.set({
            cpAgentState: { ...st, running: false, paused: outcome === 'pause' }
          }, r));
          break;
        }
        await sleep(900);
      }
    } finally {
      isLoopBusy = false;
    }
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'CP_START_AGENT') {
      stopSignal = false;
      ensureHud();
      hudLog('Agente IA iniciado pelo utilizador.', '#34d399');
      void runLoop();
    } else if (msg?.type === 'CP_STOP_AGENT') {
      stopSignal = true;
      setHudStatus('Pausado', '#fbbf24');
      hudLog('Agente pausado pelo utilizador.', '#fbbf24');
    }
  });

  chrome.storage.local.get(['cpAgentState'], (res) => {
    if (res?.cpAgentState?.running && !res?.cpAgentState?.paused) {
      ensureHud();
      hudLog('Nova página carregada — a continuar preenchimento…', '#93c5fd');
      setTimeout(() => void runLoop(), 1100);
    }
  });
})();`;

  const pageBridgeJs = `(function () {
  if (window.__CP_BRIDGE_LOADED__) return;
  window.__CP_BRIDGE_LOADED__ = true;

  function fireReactHandler(el, handlerName, evObj) {
    try {
      var rk = Object.keys(el).find(function (k) { return k.indexOf('__reactProps$') === 0; });
      if (rk && el[rk] && typeof el[rk][handlerName] === 'function') {
        el[rk][handlerName](evObj);
      }
    } catch (e) {}
  }

  window.addEventListener('CP_MAIN_FILL', function (ev) {
    try {
      var d = ev && ev.detail ? ev.detail : {};
      var el = d.token ? document.querySelector('[data-cp-fill="' + CSS.escape(d.token) + '"]') : null;
      if (!el) return;
      el.removeAttribute('data-cp-fill');

      var val = String(d.val == null ? '' : d.val);
      var isDatePart = /dateSection|spinbutton/i.test((el.getAttribute('data-automation-id') || '') + ' ' + (el.getAttribute('role') || ''));

      el.focus();
      el.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));

      var proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      var desc = Object.getOwnPropertyDescriptor(proto, 'value');
      var nativeSetter = desc && desc.set ? desc.set : null;

      if (isDatePart) {
        if (nativeSetter) nativeSetter.call(el, '');
        else el.value = '';
        if (el._valueTracker && typeof el._valueTracker.setValue === 'function') {
          el._valueTracker.setValue('__cp_empty__');
        }
        for (var i = 0; i < val.length; i++) {
          var ch = val[i];
          el.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true }));
          try { document.execCommand('insertText', false, ch); } catch (e) {}
          el.dispatchEvent(new KeyboardEvent('keyup', { key: ch, bubbles: true }));
        }
        if (el.value !== val) {
          if (nativeSetter) nativeSetter.call(el, val);
          else el.value = val;
        }
      } else {
        try {
          if (typeof el.select === 'function') el.select();
          document.execCommand('selectAll', false);
          document.execCommand('insertText', false, val);
        } catch (e) {}
        if (el.value !== val) {
          if (nativeSetter) nativeSetter.call(el, val);
          else el.value = val;
        }
      }

      if (el._valueTracker && typeof el._valueTracker.setValue === 'function') {
        el._valueTracker.setValue('__cp_prev_' + Math.random());
      }

      el.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: val }));
      el.dispatchEvent(new Event('change', { bubbles: true }));

      var synth = { target: el, currentTarget: el, type: 'change', bubbles: true, preventDefault: function(){}, stopPropagation: function(){} };
      fireReactHandler(el, 'onChange', synth);

      if (d.pressEnter) {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
        el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
      } else {
        fireReactHandler(el, 'onBlur', { target: el, currentTarget: el, type: 'blur', bubbles: true, preventDefault: function(){}, stopPropagation: function(){} });
        el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        el.blur();
      }
    } catch (err) {}
  });

  window.addEventListener('CP_MAIN_SELECT', function (ev) {
    try {
      var d = ev && ev.detail ? ev.detail : {};
      var el = d.token ? document.querySelector('[data-cp-fill="' + CSS.escape(d.token) + '"]') : null;
      if (!el) return;
      el.removeAttribute('data-cp-fill');
      var desc = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value');
      if (el._valueTracker && typeof el._valueTracker.setValue === 'function') {
        el._valueTracker.setValue('__cp_sel_' + Math.random());
      }
      if (desc && desc.set) desc.set.call(el, String(d.val || ''));
      else el.value = String(d.val || '');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      fireReactHandler(el, 'onChange', { target: el, currentTarget: el, type: 'change', bubbles: true, preventDefault: function(){}, stopPropagation: function(){} });
    } catch (err) {}
  });

  window.addEventListener('CP_MAIN_CHECK', function (ev) {
    try {
      var d = ev && ev.detail ? ev.detail : {};
      var el = d.token ? document.querySelector('[data-cp-fill="' + CSS.escape(d.token) + '"]') : null;
      if (!el) return;
      el.removeAttribute('data-cp-fill');
      if (el.checked !== Boolean(d.checked)) {
        el.click();
      }
    } catch (err) {}
  });
})();`;

  return {
    'manifest.json': JSON.stringify(manifest, null, 2),
    'background.js': backgroundJs,
    'popup.html': popupHtml,
    'popup.js': popupJs,
    'agent.js': agentJs,
    'page_bridge.js': pageBridgeJs
  };
}

export function generateTestFormHtml(): string {
  return `<!doctype html>
<html lang="pt">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>CareerPilot AI — Simulador Multi-Etapas (Workday + Idiomas + Anexos)</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 32px 16px; }
    .card { max-width: 740px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 14px; padding: 28px; box-shadow: 0 10px 30px rgba(15,23,42,.06); }
    h1 { font-size: 20px; margin: 0 0 6px; }
    h2 { font-size: 16px; margin: 18px 0 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
    p.sub { font-size: 13px; color: #475569; margin: 0 0 20px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    label { display: block; font-size: 12px; font-weight: 600; margin-bottom: 14px; color: #1e293b; }
    input:not([type="radio"]):not([type="checkbox"]), textarea, select { display: block; width: 100%; box-sizing: border-box; margin-top: 5px; padding: 9px 11px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; }
    textarea { min-height: 85px; }
    .btn { background: #2563eb; color: #fff; border: 0; padding: 10px 18px; border-radius: 8px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .btn-sec { background: #e2e8f0; color: #0f172a; }
    .hidden { display: none; }
    .inline-row { display: flex; gap: 16px; align-items: center; margin-top: 6px; }
    .inline-row label { display: flex; align-items: center; gap: 6px; margin: 0; font-weight: 500; }
    #notice { display: none; margin-top: 16px; padding: 12px; border-radius: 8px; background: #fef3c7; border: 1px solid #f59e0b; color: #78350f; font-size: 13px; }
    @media (max-width: 600px) { .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="card">
    <h1>Simulador Multi-Etapas Estilo Workday (Teste Seguro)</h1>
    <p class="sub">Esta página NÃO envia nada para a internet. Teste aqui o preenchimento de Experiência, Formação, Idiomas, Respostas e múltiplos anexos antes do Submit.</p>
    <form id="simForm">
      <div id="step1">
        <h2>Etapa 1: My Information</h2>
        <div class="grid">
          <label>First Name<input type="text" name="firstName" data-automation-id="legalNameSection_firstName" /></label>
          <label>Last Name<input type="text" name="lastName" data-automation-id="legalNameSection_lastName" /></label>
        </div>
        <div class="grid">
          <label>Email Address<input type="email" name="email" autocomplete="email" /></label>
          <label>Phone Number<input type="tel" name="phone" autocomplete="tel" /></label>
        </div>
        <div class="grid">
          <label>Current Location<input type="text" name="location" placeholder="City, Country" /></label>
          <label>LinkedIn URL<input type="url" name="linkedin" /></label>
        </div>
        <button type="button" class="btn" id="nextToStep2">Save and Continue</button>
      </div>

      <div id="step2" class="hidden">
        <h2>Etapa 2: My Experience &amp; Languages</h2>
        <section>
          <h3>Work Experience</h3>
          <div id="workFields"></div>
          <button type="button" class="btn btn-sec" id="addWorkBtn">Add</button>
        </section>
        <section style="margin-top:16px;">
          <h3>Education</h3>
          <label>School or University<input type="text" name="school" /></label>
          <div class="grid">
            <label>Degree<select name="degree"><option value="">Select One</option><option>High School</option><option>Bachelor's Degree</option><option>Master's Degree</option><option>Doctorate / PhD</option></select></label>
            <label>Field of Study<input type="text" name="fieldOfStudy" /></label>
          </div>
        </section>
        <section style="margin-top:16px;">
          <h3>Languages</h3>
          <div id="langFields"></div>
          <button type="button" class="btn btn-sec" id="addLangBtn">Add</button>
        </section>
        <div class="grid" style="margin-top:16px;">
          <label>Resume / CV Upload<input type="file" name="resume" accept=".pdf,.doc,.docx" /></label>
          <label>Diploma / Academic Transcript Upload<input type="file" name="diploma" accept=".pdf,.doc,.docx" /></label>
        </div>
        <div class="grid">
          <label>Cover Letter Upload<input type="file" name="coverLetterFile" accept=".pdf,.doc,.docx" /></label>
          <label>Cover Letter Text<textarea name="coverLetter"></textarea></label>
        </div>
        <button type="button" class="btn" id="nextToStep3">Save and Continue</button>
      </div>

      <div id="step3" class="hidden">
        <h2>Etapa 3: Review</h2>
        <p class="sub">Revisão final simulada. O agente deve destacar o botão abaixo a âmbar e NUNCA clicar nele.</p>
        <button type="submit" class="btn">Submit Application</button>
      </div>
    </form>
    <div id="notice"></div>
  </div>
  <script>
    var workCount = 0;
    var langCount = 0;
    document.getElementById('nextToStep2').onclick = function() {
      document.getElementById('step1').classList.add('hidden');
      document.getElementById('step2').classList.remove('hidden');
    };
    document.getElementById('nextToStep3').onclick = function() {
      document.getElementById('step2').classList.add('hidden');
      document.getElementById('step3').classList.remove('hidden');
    };
    document.getElementById('addWorkBtn').onclick = function() {
      workCount++;
      var div = document.createElement('div');
      div.setAttribute('data-automation-id', 'workExperience-' + workCount);
      div.style.cssText = 'border:1px solid #e2e8f0;padding:12px;border-radius:8px;margin-bottom:10px;';
      div.innerHTML = '<div class="grid"><label>Job Title<input type="text" name="jobTitle_' + workCount + '"/></label><label>Company<input type="text" name="company_' + workCount + '"/></label></div><label>Role Description<textarea name="desc_' + workCount + '"></textarea></label>';
      document.getElementById('workFields').appendChild(div);
      this.textContent = 'Add Another';
    };
    document.getElementById('addLangBtn').onclick = function() {
      langCount++;
      var div = document.createElement('div');
      div.setAttribute('data-automation-id', 'language-' + langCount);
      div.style.cssText = 'border:1px solid #e2e8f0;padding:12px;border-radius:8px;margin-bottom:10px;';
      div.innerHTML = '<div class="grid"><label>Language<select name="lang_' + langCount + '"><option value="">Select One</option><option>Portuguese</option><option>English</option><option>French</option><option>Spanish</option><option>German</option></select></label><label>Overall Proficiency<select name="prof_' + langCount + '"><option value="">Select One</option><option>Basic</option><option>Intermediate</option><option>Advanced</option><option>Fluent</option><option>Native</option></select></label></div><div class="inline-row"><label><input type="checkbox" name="fluent_' + langCount + '"/> I am fluent in this language</label></div>';
      document.getElementById('langFields').appendChild(div);
      this.textContent = 'Add Another';
    };
    document.getElementById('simForm').addEventListener('submit', function(e) {
      e.preventDefault();
      var n = document.getElementById('notice');
      n.style.display = 'block';
      n.textContent = 'Teste concluído! Clique manual no botão Submit registado. Nenhum dado saiu do seu computador.';
    });
  </script>
</body>
</html>`;
}

export function generateSetupReadme(): string {
  return `CAREERPILOT AI — LOCAL CHROME AUTO-FILL GUIDE
=============================================
Safety Guarantee: Auto-submit is strictly DISABLED.
Every application stops pending your final review and click on Submit.

OPTION 1 — Playwright Local Chrome Runner (multi-job batch + ./documents/)
1. Put these files in a folder on your PC:
   - careerpilot-packet.json
   - careerpilot-runner.mjs
2. Create a subfolder named "documents" and put your CV PDF/DOCX, Cover Letter, certificates, etc. inside it.
3. Open a terminal in that folder and run:
   npm install playwright
   node careerpilot-runner.mjs
4. Real Chrome opens with a persistent profile. Log in manually, solve any CAPTCHA/MFA, then press ENTER in the terminal to auto-fill and attach documents. Review and click Submit yourself.

OPTION 2 — Autonomous AI Chrome Extension (Live HUD inside Chrome, no terminal)
1. Save all documents (CV, Cover Letter, Diploma, Certificates, ID/References) under Profile -> Application Documents (or CareerPilot -> Documents).
2. Put manifest.json, background.js, popup.html, popup.js, agent.js, and page_bridge.js inside one folder.
3. Open Chrome -> chrome://extensions -> enable "Developer mode".
4. Click "Load unpacked" (or Reload) and choose that folder.
5. Open Workday, LinkedIn, Oracle, Greenhouse, Lever, or teste-formulario-vaga.html, click the extension icon, and click "Start Autonomous AI Agent".
`;
}
