export interface CvScoreDimension {
  id: 'contact' | 'summary' | 'experience' | 'metrics' | 'skills' | 'education';
  score: number;
  maxScore: number;
  status: 'good' | 'warn' | 'missing';
}

export interface CvFreeScoreResult {
  fileName: string;
  wordCount: number;
  totalScore: number;
  metricsCount: number;
  dimensions: CvScoreDimension[];
  missingKeys: Array<'contact' | 'summary' | 'experience' | 'metrics' | 'skills' | 'education'>;
  analyzedAt: string;
}

const PENDING_STORAGE_KEY = 'resumespec_pending_cv_score_v1';

export function evaluateExtractedCvText(fileName: string, rawText: string): CvFreeScoreResult {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // 1. Contact info (15 pts)
  let contactScore = 0;
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text);
  const hasPhone = /(?:\+?\d[\d\s().-]{7,}\d)/.test(text);
  const hasLinkedIn = /linkedin\.com\/in\/|linkedin/i.test(lower);
  if (hasEmail) contactScore += 6;
  if (hasPhone) contactScore += 5;
  if (hasLinkedIn) contactScore += 4;

  // 2. Professional summary / profile (15 pts)
  let summaryScore = 0;
  const hasSummaryHeading =
    /(resumo|perfil|objetivo|summary|profile|about|perfil profesional|résumé|profil|über mich|profilo)/i.test(
      lower
    );
  if (hasSummaryHeading && wordCount >= 120) summaryScore = 15;
  else if (hasSummaryHeading || wordCount >= 180) summaryScore = 9;
  else if (wordCount >= 60) summaryScore = 5;

  // 3. Experience section & depth (20 pts)
  let experienceScore = 0;
  const hasExpHeading =
    /(experi[eê]ncia|hist[oó]rico|trajet[oó]ria|experience|work history|experiencia|expérience|berufserfahrung|esperienza)/i.test(
      lower
    );
  const yearMentions = (text.match(/\b(19|20)\d{2}\b/g) || []).length;
  if (hasExpHeading) experienceScore += 10;
  if (yearMentions >= 4) experienceScore += 10;
  else if (yearMentions >= 2) experienceScore += 6;
  else if (wordCount >= 150) experienceScore += 4;

  // 4. Quantifiable impact & metrics (20 pts)
  const metricMatches =
    text.match(
      /(?:\d{1,3}(?:[.,]\d{1,2})?\s?%|(?:r\$|\$|€|£|usd|eur|brl)\s?\d+[\d.,]*|\+\s?\d+|\b\d+\s?(?:anos?|years?|años?|ans|jahre|anni|pessoas?|people|equipa|team|projetos?|projects?|clientes?|clients?|vendas|sales)\b)/gi
    ) || [];
  const metricsCount = metricMatches.length;
  let metricsScore = 0;
  if (metricsCount >= 5) metricsScore = 20;
  else if (metricsCount >= 3) metricsScore = 14;
  else if (metricsCount >= 1) metricsScore = 8;

  // 5. Skills & keywords (15 pts)
  let skillsScore = 0;
  const hasSkillsHeading =
    /(compet[eê]ncias|habilidades|skills|ferramentas|tecnologias|conhecimentos|competencias|compétences|kenntnisse|competenze)/i.test(
      lower
    );
  if (hasSkillsHeading && wordCount >= 160) skillsScore = 15;
  else if (hasSkillsHeading || wordCount >= 220) skillsScore = 9;
  else if (wordCount >= 100) skillsScore = 5;

  // 6. Education & languages (15 pts)
  let educationScore = 0;
  const hasEduHeading =
    /(forma[cç][aã]o|educa[cç][aã]o|acad[eê]mic|licenciatura|bacharel|mestrado|mba|gradua[cç][aã]o|education|degree|university|universidade|formación|formation|ausbildung|istruzione)/i.test(
      lower
    );
  const hasLangHeading = /(idiomas|l[ií]nguas|languages|english|ingl[eê]s|portugu[eê]s|espa[nñ]ol|français|deutsch|italiano)/i.test(
    lower
  );
  if (hasEduHeading) educationScore += 10;
  if (hasLangHeading) educationScore += 5;

  const dimensions: CvScoreDimension[] = [
    {
      id: 'contact',
      score: contactScore,
      maxScore: 15,
      status: contactScore >= 11 ? 'good' : contactScore >= 6 ? 'warn' : 'missing'
    },
    {
      id: 'summary',
      score: summaryScore,
      maxScore: 15,
      status: summaryScore >= 13 ? 'good' : summaryScore >= 7 ? 'warn' : 'missing'
    },
    {
      id: 'experience',
      score: experienceScore,
      maxScore: 20,
      status: experienceScore >= 16 ? 'good' : experienceScore >= 10 ? 'warn' : 'missing'
    },
    {
      id: 'metrics',
      score: metricsScore,
      maxScore: 20,
      status: metricsScore >= 14 ? 'good' : metricsScore >= 8 ? 'warn' : 'missing'
    },
    {
      id: 'skills',
      score: skillsScore,
      maxScore: 15,
      status: skillsScore >= 12 ? 'good' : skillsScore >= 7 ? 'warn' : 'missing'
    },
    {
      id: 'education',
      score: educationScore,
      maxScore: 15,
      status: educationScore >= 12 ? 'good' : educationScore >= 7 ? 'warn' : 'missing'
    }
  ];

  const totalScore = Math.max(
    18,
    Math.min(
      96,
      dimensions.reduce((sum, d) => sum + d.score, 0)
    )
  );

  const missingKeys = dimensions
    .filter((d) => d.status !== 'good')
    .sort((a, b) => a.score / a.maxScore - b.score / b.maxScore)
    .map((d) => d.id);

  return {
    fileName: String(fileName || 'cv.pdf').slice(0, 120),
    wordCount,
    totalScore,
    metricsCount,
    dimensions,
    missingKeys,
    analyzedAt: new Date().toISOString()
  };
}

export function savePendingCvScore(result: CvFreeScoreResult): void {
  try {
    sessionStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(result));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPendingCvScore(): CvFreeScoreResult | null {
  try {
    const raw = sessionStorage.getItem(PENDING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CvFreeScoreResult;
    if (!parsed || typeof parsed.totalScore !== 'number' || !Array.isArray(parsed.dimensions)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingCvScore(): void {
  try {
    sessionStorage.removeItem(PENDING_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
