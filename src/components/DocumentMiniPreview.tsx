import React, { useRef, useState, useEffect, useMemo } from 'react';
import { CVData, TemplateStyle } from '../types/cv';
import { CoverLetterLayoutStyle } from '../data/showcaseCatalog';
import { GENERIC_DEFAULT_CV } from '../data/initialCV';
import portraitWomanImg from '../assets/images/portrait_executive_woman_1794571428995.jpg';
import { useLanguage } from '../context/LanguageContext';
import { TOOLS_UI_TRANSLATIONS } from '../i18n/toolsUiTranslations';
import { resolveTemplateStyleProfile, getSurfaceContrastPalette } from '../utils/cvDocumentLabels';
import { getTemplateById } from '../data/templateCatalog';
import { EuropassLogo } from './EuropassLogo';
import {
  deriveEditorialCVExtras,
  renderToolBadgeIcon,
  renderProjectIcon,
  renderInterestIcon,
  EditorialSectionBadge
} from '../utils/cvIconRegistry';

interface CVPreviewCardProps {
  kind: 'cv';
  templateStyle: TemplateStyle;
  accentColor?: string;
  cvData?: CVData;
  hasPhoto?: boolean;
  size?: 'sm' | 'lg';
}

interface CoverPreviewCardProps {
  kind: 'cover';
  layoutStyle: CoverLetterLayoutStyle;
  accentColor?: string;
  candidateName: string;
  candidateTitle: string;
  location: string;
  email: string;
  phone: string;
  letterBody: string;
  size?: 'sm' | 'lg';
}

export type DocumentMiniPreviewProps = CVPreviewCardProps | CoverPreviewCardProps;

const A4_WIDTH = 794;
const A4_HEIGHT = 1123;

/**
 * True-proportion A4 scaled wrapper: renders the full 794×1123 document at print resolution
 * and scales smoothly to fit any container width via transform: scale(...) + ResizeObserver.
 * Eliminates tiny unreadable micro-fonts, text truncation, and half-empty white voids.
 */
const A4ScaledFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState<number>(0.4);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) {
        const next = w / A4_WIDTH;
        setScale((prev) => (Math.abs(next - prev) > 0.004 ? next : prev));
      }
    };

    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return (
    <div
      ref={containerRef}
      className="a4-paper-preserve relative w-full h-full bg-white overflow-hidden select-none"
    >
      <div
        style={{
          width: `${A4_WIDTH}px`,
          height: `${A4_HEIGHT}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left'
        }}
        className="bg-white text-slate-900 overflow-hidden"
      >
        {children}
      </div>
    </div>
  );
};

interface LocalizedExtrasLabels {
  certifications: string;
  references: string;
  keyHighlights: string;
  availableOnRequest: string;
  tools: string;
  projects: string;
  interests: string;
  dateLine: string;
  atsFooter: string;
  speaking: string;
  reading: string;
  writing: string;
  languageCol: string;
}

const EXTRA_LABELS: Record<string, LocalizedExtrasLabels> = {
  pt: {
    certifications: 'Certificações & Formação Executiva',
    references: 'Referências Executivas',
    keyHighlights: 'Indicadores de Impacto',
    availableOnRequest: 'Disponíveis mediante solicitação',
    tools: 'Ferramentas',
    projects: 'Projetos & Realizações',
    interests: 'Interesses',
    dateLine: 'Janeiro de 2027',
    atsFooter: 'Documento estruturado para leitura ATS 100%',
    speaking: 'Oral',
    reading: 'Leitura',
    writing: 'Escrita',
    languageCol: 'Idioma'
  },
  en: {
    certifications: 'Certifications & Executive Education',
    references: 'Executive References',
    keyHighlights: 'Selected Impact Metrics',
    availableOnRequest: 'Available upon request',
    tools: 'Tools & Stack',
    projects: 'Projects & Highlights',
    interests: 'Interests',
    dateLine: 'January 2027',
    atsFooter: 'Structured for 100% ATS parsing accuracy',
    speaking: 'Speaking',
    reading: 'Reading',
    writing: 'Writing',
    languageCol: 'Language'
  },
  es: {
    certifications: 'Certificaciones y Formación Ejecutiva',
    references: 'Referencias Ejecutivas',
    keyHighlights: 'Indicadores de Impacto',
    availableOnRequest: 'Disponibles bajo solicitud',
    tools: 'Herramientas',
    projects: 'Proyectos y Logros',
    interests: 'Intereses',
    dateLine: 'Enero 2027',
    atsFooter: 'Estructurado para lectura ATS 100%',
    speaking: 'Oral',
    reading: 'Lectura',
    writing: 'Escritura',
    languageCol: 'Idioma'
  },
  fr: {
    certifications: 'Certifications & Formation Continue',
    references: 'Références Professionnelles',
    keyHighlights: 'Indicateurs Clés d’Impact',
    availableOnRequest: 'Disponibles sur demande',
    tools: 'Outils',
    projects: 'Projets & Réalisations',
    interests: 'Centres d’intérêt',
    dateLine: 'Janvier 2027',
    atsFooter: 'Structuré pour une lecture ATS à 100%',
    speaking: 'Oral',
    reading: 'Lecture',
    writing: 'Écrit',
    languageCol: 'Langue'
  },
  de: {
    certifications: 'Zertifizierungen & Weiterbildung',
    references: 'Referenzen',
    keyHighlights: 'Zentrale Kennzahlen',
    availableOnRequest: 'Auf Anfrage verfügbar',
    tools: 'Tools',
    projects: 'Projekte & Erfolge',
    interests: 'Interessen',
    dateLine: 'Januar 2027',
    atsFooter: 'Strukturiert für 100% ATS-Lesbarkeit',
    speaking: 'Sprechen',
    reading: 'Lesen',
    writing: 'Schreiben',
    languageCol: 'Sprache'
  },
  it: {
    certifications: 'Certificazioni e Formazione Esecutiva',
    references: 'Referenze Professionali',
    keyHighlights: 'Risultati Chiave',
    availableOnRequest: 'Disponibili su richiesta',
    tools: 'Strumenti',
    projects: 'Progetti e Risultati',
    interests: 'Interessi',
    dateLine: 'Gennaio 2027',
    atsFooter: 'Strutturato per lettura ATS al 100%',
    speaking: 'Orale',
    reading: 'Lettura',
    writing: 'Scrittura',
    languageCol: 'Lingua'
  }
};

/**
 * Extracts up to 3 concise quantified metrics directly from the CV's own highlights/summary
 * (100% authentic plain-text KPI strip — zero fake stats, zero charts).
 */
function extractImpactMetrics(cv: CVData): Array<{ value: string; label: string }> {
  const pool = [
    ...(cv.experiences || []).flatMap((e) => e.highlights || []),
    cv.summary || ''
  ];
  const results: Array<{ value: string; label: string }> = [];
  const seenValues = new Set<string>();

  const metricRegex =
    /(?:US\$\s?|€|\$|£)?\d+(?:[.,]\d+)?\s?(?:M|K|B|k|m|%|pp|bps|\+|x|ms|req\/s|req\/seg)?/;

  for (const line of pool) {
    if (results.length >= 3) break;
    const match = line.match(
      /((?:US\$\s?|€|\$|£)\d+(?:[.,]\d+)?[MKmkbB]?|\d+(?:[.,]\d+)?%|\d{1,3}(?:[.,]\d{3})+\+?\s*(?:req\/s|req\/seg)?|\d+(?:[.,]\d+)?\s*(?:ms|pp|bps))/
    );
    if (!match) continue;
    const val = match[1].trim();
    if (seenValues.has(val) || !metricRegex.test(val)) continue;
    seenValues.add(val);

    // Build a clean short 3-5 word label from the same sentence without repeating the number awkwardly
    const cleaned = line
      .replace(/^•\s*/, '')
      .replace(val, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/[,.;:—–-]+$/, '')
      .trim();
    const words = cleaned.split(' ').filter((w) => w.length > 0);
    const shortLabel = words.slice(0, 6).join(' ');
    results.push({
      value: val,
      label: shortLabel.length > 42 ? `${shortLabel.slice(0, 42).trim()}…` : shortLabel
    });
  }

  return results;
}

export const DocumentMiniPreview: React.FC<DocumentMiniPreviewProps> = (props) => {
  const { siteLanguage } = useLanguage();
  const ui = (TOOLS_UI_TRANSLATIONS[siteLanguage] || TOOLS_UI_TRANSLATIONS.en).miniPreview;
  const xLabels = EXTRA_LABELS[siteLanguage] || EXTRA_LABELS.en;

  const impactMetrics = useMemo(() => {
    if (props.kind !== 'cv') return [];
    return extractImpactMetrics(props.cvData || GENERIC_DEFAULT_CV);
  }, [props]);

  // ─────────────────────────────────────────────────────────────
  // KIND === 'cover' (Full 794×1123 Executive A4 Cover Letter)
  // ─────────────────────────────────────────────────────────────
  if (props.kind === 'cover') {
    const {
      layoutStyle,
      accentColor = '#0f172a',
      candidateName,
      candidateTitle,
      location,
      email,
      phone,
      letterBody
    } = props;

    const isSerif = layoutStyle === 'classic_bar' || layoutStyle === 'harvard_formal';
    const fontClass = isSerif ? 'font-serif' : 'font-sans';
    const paragraphs = letterBody
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    const renderRichLetterBody = (textTone: string, bulletAccent: string) => (
      <div className="space-y-2.5">
        {paragraphs.map((block, idx) => {
          const lines = block
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
          const isMetaBlock =
            idx === 0 &&
            lines.some((l) =>
              /^(Date|Data|Fecha|Datum|To|Para|À|An|Subject|Assunto|Asunto|Objet|Betreff|Oggetto):/i.test(
                l
              )
            );
          const hasBullets = lines.some((l) => l.startsWith('•') || l.startsWith('- '));

          if (isMetaBlock) {
            return (
              <div
                key={idx}
                className="bg-slate-50 border border-slate-200 rounded-sm px-4 py-3 space-y-1 text-[11.5px] leading-snug"
              >
                {lines.map((line, lIdx) => {
                  const colonIdx = line.indexOf(':');
                  const keyPart = colonIdx > 0 ? line.slice(0, colonIdx + 1) : '';
                  const valPart = colonIdx > 0 ? line.slice(colonIdx + 1).trim() : line;
                  const isSubject = /^(Subject|Assunto|Asunto|Objet|Betreff|Oggetto):/i.test(line);
                  return (
                    <p
                      key={lIdx}
                      className={isSubject ? 'font-bold text-slate-950 text-[12.2px] pt-1 border-t border-slate-200/80' : 'text-slate-700'}
                    >
                      {keyPart && (
                        <span className="font-semibold uppercase tracking-wide text-[10px] text-slate-500 mr-2">
                          {keyPart}
                        </span>
                      )}
                      <span>{valPart}</span>
                    </p>
                  );
                })}
              </div>
            );
          }

          if (hasBullets) {
            return (
              <div key={idx} className="space-y-1.5 pl-1">
                {lines.map((line, lIdx) => {
                  const isBullet = line.startsWith('•') || line.startsWith('- ');
                  if (!isBullet) {
                    return (
                      <p key={lIdx} className="text-[12px] font-bold text-slate-900">
                        {line}
                      </p>
                    );
                  }
                  const stripped = line.replace(/^[•-]\s*/, '');
                  const colonIdx = stripped.indexOf(':');
                  return (
                    <div key={lIdx} className="flex items-start gap-2.5 pl-2 text-[11.6px] leading-[1.48]">
                      <span
                        className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                        style={{ backgroundColor: bulletAccent }}
                      />
                      <p className={textTone}>
                        {colonIdx > 0 && colonIdx < 40 ? (
                          <>
                            <strong className="text-slate-950">
                              {stripped.slice(0, colonIdx + 1)}
                            </strong>{' '}
                            {stripped.slice(colonIdx + 1).trim()}
                          </>
                        ) : (
                          stripped
                        )}
                      </p>
                    </div>
                  );
                })}
              </div>
            );
          }

          const isClosingBlock = idx === paragraphs.length - 1;
          return (
            <p
              key={idx}
              className={`whitespace-pre-line text-[12px] leading-[1.54] ${
                isClosingBlock ? 'font-bold text-slate-950 pt-0.5' : textTone
              }`}
            >
              {block}
            </p>
          );
        })}
      </div>
    );

    if (layoutStyle === 'split_accent') {
      return (
        <A4ScaledFrame>
          <div className={`w-full h-full bg-white text-slate-900 flex ${fontClass}`}>
            <aside
              className="w-[216px] px-6 py-8 text-white flex flex-col justify-between shrink-0"
              style={{ backgroundColor: accentColor }}
            >
              <div className="space-y-6">
                <div>
                  <p className="text-[20px] font-extrabold uppercase tracking-tight leading-tight">
                    {candidateName}
                  </p>
                  <p className="text-[11.5px] mt-2 text-white/85 leading-snug">
                    {candidateTitle}
                  </p>
                </div>

                <div className="border-t border-white/25 pt-4 space-y-2 text-[10.5px] text-white/90">
                  <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-white/60 mb-1.5">
                    {ui.contacts}
                  </p>
                  <p>{location}</p>
                  <p>{phone}</p>
                  <p className="break-all">{email}</p>
                </div>
              </div>

              <div className="space-y-1 text-[9.5px] text-white/65 uppercase tracking-[0.15em]">
                <p>{ui.coverSidebarLabel}</p>
                <p>{xLabels.dateLine}</p>
              </div>
            </aside>

            <main className="flex-1 px-10 py-8 flex flex-col justify-between min-h-0">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b-2 pb-2.5" style={{ borderColor: accentColor }}>
                  <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-slate-500">
                    {ui.coverHeaderLabel}
                  </span>
                  <span className="text-[10.5px] font-mono text-slate-400">{xLabels.dateLine}</span>
                </div>
                {renderRichLetterBody('text-slate-800', accentColor)}
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[9.5px] text-slate-400 font-mono">
                <span>{candidateName}</span>
                <span>{xLabels.atsFooter}</span>
              </div>
            </main>
          </div>
        </A4ScaledFrame>
      );
    }

    if (layoutStyle === 'modern_header' || layoutStyle === 'europass_blue') {
      return (
        <A4ScaledFrame>
          <div className={`w-full h-full bg-white text-slate-900 flex flex-col ${fontClass}`}>
            <header
              className="px-11 py-6 text-white shrink-0"
              style={{ backgroundColor: accentColor }}
            >
              <div className="flex items-start justify-between gap-6">
                <div className="min-w-0">
                  <p className="text-[24px] font-extrabold uppercase tracking-tight leading-none">
                    {candidateName}
                  </p>
                  <p className="text-[12px] mt-1.5 text-white/90 font-medium">{candidateTitle}</p>
                </div>
                {layoutStyle === 'europass_blue' && (
                  <EuropassLogo size="md" inverse className="shrink-0" />
                )}
              </div>
              <p className="text-[10px] mt-3 pt-2 border-t border-white/25 text-white/85 font-mono">
                {location} · {phone} · {email}
              </p>
            </header>

            <main className="flex-1 px-11 py-6 flex flex-col justify-between min-h-0">
              <div>{renderRichLetterBody('text-slate-800', accentColor)}</div>

              <footer className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-[9.5px] text-slate-400 font-mono">
                <span>{candidateName}</span>
                <span>{xLabels.atsFooter}</span>
              </footer>
            </main>
          </div>
        </A4ScaledFrame>
      );
    }

    // classic_bar, harvard_formal, tech_clean
    const isTech = layoutStyle === 'tech_clean';
    const isHarvardCentered = layoutStyle === 'harvard_formal';
    return (
      <A4ScaledFrame>
        <div
          className={`w-full h-full bg-white text-slate-900 flex flex-col justify-between px-11 py-8 ${fontClass}`}
        >
          <div className="space-y-4">
            <header
              className={`${
                isHarvardCentered ? 'text-center border-b-2 border-slate-900' : 'border-b-[3px]'
              } pb-3`}
              style={{ borderColor: accentColor }}
            >
              <p
                className="text-[24px] font-black uppercase tracking-[0.04em] leading-none"
                style={{ color: isTech ? accentColor : '#0f172a' }}
              >
                {candidateName}
              </p>
              <p className="text-[12px] mt-1.5 font-semibold text-slate-600">{candidateTitle}</p>
              <p className="text-[10px] mt-1 font-mono text-slate-500">
                {location} | {phone} | {email}
              </p>
            </header>

            {renderRichLetterBody('text-slate-800', accentColor)}
          </div>

          <footer className="pt-3 border-t border-slate-200 flex items-center justify-between text-[9.5px] text-slate-400 font-mono">
            <span>{candidateName}</span>
            <span>{xLabels.atsFooter}</span>
          </footer>
        </div>
      </A4ScaledFrame>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // KIND === 'cv' (Full 794×1123 Executive A4 Resume)
  // ─────────────────────────────────────────────────────────────
  const cv = props.cvData || GENERIC_DEFAULT_CV;
  const style = props.templateStyle;
  const profile = resolveTemplateStyleProfile(style);
  const templateMeta = getTemplateById(style);
  const accent = props.accentColor || cv.accentColor || templateMeta.accentColor || '#0f172a';
  const showPhoto = props.hasPhoto ?? templateMeta.hasPhoto;
  const photoSrc = cv.personalDetails.photoUrl || portraitWomanImg;
  const isSerif = profile.isSerifFamily;
  const customHeader = cv.headerColor;
  const customBar = cv.barColor;

  // --- Creative Two-Column Split ---
  if (profile.isCreative) {
    const sideBg = customBar || accent || '#7c3aed';
    const sideContrast = getSurfaceContrastPalette(sideBg);
    return (
      <A4ScaledFrame>
        <div className="w-full h-full bg-white text-slate-900 flex font-sans">
          <aside
            className="w-[248px] px-5 py-7 shrink-0 flex flex-col justify-between"
            style={{ backgroundColor: sideBg, color: sideContrast.text }}
          >
            <div className="flex-1 flex flex-col justify-between gap-4 min-h-0">
              <div className="space-y-3">
                {showPhoto && (
                  <div
                    className="w-28 h-28 rounded-full overflow-hidden border-[3px] mx-auto bg-slate-800 shadow-md"
                    style={{ borderColor: sideContrast.borderColor }}
                  >
                    <img
                      src={photoSrc}
                      alt={cv.personalDetails.name}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                )}

                <div className="text-center space-y-1">
                  <p
                    className="text-[19px] font-extrabold uppercase tracking-tight leading-tight"
                    style={{ color: sideContrast.text }}
                  >
                    {cv.personalDetails.name}
                  </p>
                  <p className="text-[10.8px] leading-snug" style={{ color: sideContrast.mutedText }}>
                    {cv.personalDetails.title}
                  </p>
                </div>
              </div>

              <div
                className="border-t pt-3.5 space-y-1.5 text-[10.2px]"
                style={{ borderColor: sideContrast.borderColor, color: sideContrast.mutedText }}
              >
                <p
                  className="text-[9.2px] font-bold uppercase tracking-[0.16em] mb-1"
                  style={{ color: sideContrast.subtleText }}
                >
                  {ui.contacts}
                </p>
                <p>{cv.personalDetails.location}</p>
                <p>{cv.personalDetails.phone}</p>
                <p className="break-all">{cv.personalDetails.email}</p>
                {cv.personalDetails.linkedin && (
                  <p className="break-all">{cv.personalDetails.linkedin}</p>
                )}
                {cv.personalDetails.website && (
                  <p className="break-all">{cv.personalDetails.website}</p>
                )}
              </div>

              <div
                className="border-t pt-3.5 space-y-2.5"
                style={{ borderColor: sideContrast.borderColor }}
              >
                <p
                  className="text-[9.2px] font-bold uppercase tracking-[0.16em]"
                  style={{ color: sideContrast.subtleText }}
                >
                  {ui.competencies}
                </p>
                {(cv.competencies || []).slice(0, 5).map((c) => (
                  <div key={c.id} className="space-y-0.5">
                    <p
                      className="text-[10.4px] font-bold leading-snug"
                      style={{ color: sideContrast.text }}
                    >
                      {c.category}
                    </p>
                    <p className="text-[9.5px] leading-[1.35]" style={{ color: sideContrast.mutedText }}>
                      {c.description}
                    </p>
                  </div>
                ))}
              </div>

              {(cv.languages || []).length > 0 && (
                <div
                  className="border-t pt-3.5 space-y-2"
                  style={{ borderColor: sideContrast.borderColor }}
                >
                  <p
                    className="text-[9.2px] font-bold uppercase tracking-[0.16em]"
                    style={{ color: sideContrast.subtleText }}
                  >
                    {ui.langSkills}
                  </p>
                  {cv.languages.slice(0, 3).map((l, idx) => (
                    <div key={idx} className="flex items-center justify-between text-[10.2px]">
                      <span className="font-semibold" style={{ color: sideContrast.text }}>
                        {l.language}
                      </span>
                      <span style={{ color: sideContrast.mutedText }}>{l.level}</span>
                    </div>
                  ))}
                </div>
              )}

              {(cv.references || []).length > 0 && (
                <div
                  className="border-t pt-3 space-y-1.5"
                  style={{ borderColor: sideContrast.borderColor }}
                >
                  <p
                    className="text-[9.2px] font-bold uppercase tracking-[0.16em]"
                    style={{ color: sideContrast.subtleText }}
                  >
                    {xLabels.references}
                  </p>
                  {cv.references.slice(0, 1).map((ref) => (
                    <div key={ref.id} className="text-[9.6px] leading-[1.35]" style={{ color: sideContrast.mutedText }}>
                      <p className="font-bold" style={{ color: sideContrast.text }}>{ref.name}</p>
                      <p>{ref.institutionAndPosition.replace(/\n/g, ' · ')}</p>
                      {ref.contact && <p className="break-all font-mono text-[9px]">{ref.contact}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <p className="pt-3 text-[8.8px] uppercase tracking-[0.14em]" style={{ color: sideContrast.subtleText }}>
              {xLabels.atsFooter}
            </p>
          </aside>

          <main className="flex-1 px-8 py-7 flex flex-col justify-between min-h-0 overflow-hidden">
            <div className="flex-1 flex flex-col justify-between gap-3.5 min-h-0">
              <section>
                <h3
                  className="text-[11px] font-extrabold uppercase tracking-[0.15em] border-b-2 pb-1 mb-2"
                  style={{ color: accent, borderColor: accent }}
                >
                  {ui.profile}
                </h3>
                <p className="text-[10.4px] leading-[1.48] text-slate-700">{cv.summary}</p>
              </section>

              {impactMetrics.length >= 2 && (
                <section className="grid grid-cols-3 gap-2.5">
                  {impactMetrics.slice(0, 3).map((m, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-50 border border-slate-200 rounded-xs px-2.5 py-2 text-center"
                    >
                      <p
                        className="text-[15px] font-black tracking-tight tabular-nums leading-none"
                        style={{ color: accent }}
                      >
                        {m.value}
                      </p>
                      <p className="text-[8.8px] font-medium text-slate-600 mt-1 leading-tight">
                        {m.label}
                      </p>
                    </div>
                  ))}
                </section>
              )}

              {(cv.experiences || []).length > 0 && (
                <section>
                  <h3
                    className="text-[11px] font-extrabold uppercase tracking-[0.15em] border-b-2 pb-1 mb-2.5"
                    style={{ color: accent, borderColor: accent }}
                  >
                    {ui.experience}
                  </h3>
                  <div className="space-y-3">
                    {cv.experiences.slice(0, 3).map((exp, expIdx) => (
                      <div key={exp.id} className="space-y-0.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-[11.6px] font-bold text-slate-950 leading-snug">{exp.role}</p>
                          <span className="text-[9.8px] font-mono text-slate-500 shrink-0">
                            {exp.period}
                          </span>
                        </div>
                        <p className="text-[10.4px] font-semibold leading-snug" style={{ color: accent }}>
                          {exp.company} {exp.location ? `· ${exp.location}` : ''}
                        </p>
                        <ul className="space-y-1 pt-0.5 text-[10px] leading-[1.4] text-slate-700">
                          {exp.highlights.slice(0, expIdx === 0 ? 3 : expIdx === 1 ? 2 : 2).map((h, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <span
                                className="w-1 h-1 rounded-full mt-1.5 shrink-0"
                                style={{ backgroundColor: accent }}
                              />
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {(cv.educations || []).length > 0 && (
                <section>
                  <h3
                    className="text-[11px] font-extrabold uppercase tracking-[0.15em] border-b-2 pb-1 mb-2"
                    style={{ color: accent, borderColor: accent }}
                  >
                    {ui.education}
                  </h3>
                  <div className="space-y-2">
                    {cv.educations.slice(0, 2).map((edu) => (
                      <div key={edu.id}>
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-[10.8px] font-bold text-slate-950 leading-snug">{edu.degree}</p>
                          <span className="text-[9.8px] font-mono text-slate-500 shrink-0">
                            {edu.period}
                          </span>
                        </div>
                        <p className="text-[9.9px] text-slate-600 leading-snug">
                          {edu.institution}
                          {edu.gpaOrHonors ? ` · ${edu.gpaOrHonors}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {(cv.trainings || []).length > 0 && (
                <section>
                  <h3
                    className="text-[11px] font-extrabold uppercase tracking-[0.15em] border-b-2 pb-1 mb-2"
                    style={{ color: accent, borderColor: accent }}
                  >
                    {xLabels.certifications}
                  </h3>
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[9.8px] leading-[1.35] text-slate-700">
                    {cv.trainings.slice(0, 4).map((t, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span
                          className="w-1 h-1 rounded-full mt-1.5 shrink-0"
                          style={{ backgroundColor: accent }}
                        />
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <footer className="pt-2.5 mt-2 border-t border-slate-200 flex items-center justify-between text-[9.2px] text-slate-400 font-mono">
              <span>{cv.personalDetails.name}</span>
              <span>{xLabels.references}: {(cv.references || []).length > 0 ? cv.references[0].name : xLabels.availableOnRequest}</span>
            </footer>
          </main>
        </div>
      </A4ScaledFrame>
    );
  }

  // --- Europass Variants (Full 794×1123 Official European Layout) ---
  if (profile.isEuropass) {
    const euroBlue =
      props.accentColor && props.accentColor !== '#0f172a'
        ? props.accentColor
        : templateMeta.accentColor || '#1d4ed8';

    return (
      <A4ScaledFrame>
        <div className="w-full h-full bg-white text-slate-900 flex flex-col font-sans px-10 py-7 justify-between overflow-hidden">
          <div className="flex-1 flex flex-col justify-between gap-2.5 min-h-0">
            <div className="flex items-center justify-between border-b-2 pb-3.5" style={{ borderColor: euroBlue }}>
              <div className="flex items-center gap-4 min-w-0">
                {showPhoto && (
                  <div
                    className="w-22 h-22 rounded-full overflow-hidden border-2 shrink-0 shadow-xs"
                    style={{ borderColor: euroBlue }}
                  >
                    <img
                      src={photoSrc}
                      alt={cv.personalDetails.name}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[25px] font-extrabold tracking-tight leading-none" style={{ color: euroBlue }}>
                    {cv.personalDetails.name}
                  </p>
                  <p className="text-[12px] font-semibold text-slate-700 mt-1.5">
                    {cv.personalDetails.title}
                  </p>
                  <p className="text-[10.2px] font-mono text-slate-500 mt-1.5">
                    {cv.personalDetails.location} · {cv.personalDetails.phone} · {cv.personalDetails.email}
                  </p>
                  {(cv.personalDetails.linkedin || cv.personalDetails.website) && (
                    <p className="text-[9.6px] font-mono text-slate-400 mt-0.5">
                      {[cv.personalDetails.linkedin, cv.personalDetails.website].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
              </div>
              <EuropassLogo size="md" className="shrink-0" />
            </div>

            <div className="grid grid-cols-12 gap-4">
              <div className="col-span-3 text-right text-[10px] font-extrabold uppercase tracking-wider pt-0.5" style={{ color: euroBlue }}>
                {ui.aboutMe}
              </div>
              <div className="col-span-9 text-[10.6px] leading-[1.48] text-slate-700">
                {cv.summary}
              </div>
            </div>

            {(cv.experiences || []).length > 0 && (
              <div className="space-y-3 border-t border-slate-200 pt-3">
                {cv.experiences.slice(0, 3).map((exp, idx) => (
                  <div key={exp.id} className="grid grid-cols-12 gap-4">
                    <div className="col-span-3 text-right">
                      {idx === 0 && (
                        <p className="text-[10px] font-extrabold uppercase tracking-wider mb-0.5" style={{ color: euroBlue }}>
                          {ui.experience}
                        </p>
                      )}
                      <p className="text-[9.8px] font-mono text-slate-500">{exp.period}</p>
                      {exp.location && (
                        <p className="text-[9.2px] text-slate-400 mt-0.5">{exp.location}</p>
                      )}
                    </div>
                    <div className="col-span-9 space-y-0.5">
                      <p className="text-[11.6px] font-bold leading-snug" style={{ color: euroBlue }}>
                        {exp.role}
                      </p>
                      <p className="text-[10.5px] font-semibold text-slate-800 leading-snug">{exp.company}</p>
                      <ul className="space-y-0.5 pt-0.5 text-[10px] leading-[1.4] text-slate-700">
                        {exp.highlights.slice(0, idx === 0 ? 3 : idx === 1 ? 2 : 2).map((h, i) => (
                          <li key={i}>• {h}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {(cv.educations || []).length > 0 && (
              <div className="space-y-2 border-t border-slate-200 pt-3">
                {cv.educations.slice(0, 2).map((edu, idx) => (
                  <div key={edu.id} className="grid grid-cols-12 gap-4">
                    <div className="col-span-3 text-right">
                      {idx === 0 && (
                        <p className="text-[10px] font-extrabold uppercase tracking-wider mb-0.5" style={{ color: euroBlue }}>
                          {ui.educationTraining}
                        </p>
                      )}
                      <p className="text-[9.8px] font-mono text-slate-500">{edu.period}</p>
                    </div>
                    <div className="col-span-9">
                      <p className="text-[11px] font-bold text-slate-950 leading-snug">{edu.degree}</p>
                      <p className="text-[10px] text-slate-600 leading-snug">
                        {edu.institution}
                        {edu.gpaOrHonors ? ` · ${edu.gpaOrHonors}` : ''}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {(cv.competencies || []).length > 0 && (
              <div className="grid grid-cols-12 gap-4 border-t border-slate-200 pt-3">
                <div className="col-span-3 text-right text-[10px] font-extrabold uppercase tracking-wider" style={{ color: euroBlue }}>
                  {ui.competencies}
                </div>
                <div className="col-span-9 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[9.9px] leading-[1.35] text-slate-700">
                  {cv.competencies.slice(0, 4).map((c) => (
                    <div key={c.id}>
                      <strong className="text-slate-900">{c.category}:</strong> {c.description}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(cv.languages || []).length > 0 && (
              <div className="grid grid-cols-12 gap-4 border-t border-slate-200 pt-3">
                <div className="col-span-3 text-right text-[10px] font-extrabold uppercase tracking-wider" style={{ color: euroBlue }}>
                  {ui.langSkills}
                </div>
                <div className="col-span-9">
                  <div className="border border-slate-300 text-[9.9px]">
                    <div className="grid grid-cols-4 bg-slate-100 font-bold text-slate-800 px-3 py-1.5 border-b border-slate-300">
                      <span>{xLabels.languageCol}</span>
                      <span className="text-center">{xLabels.speaking}</span>
                      <span className="text-center">{xLabels.reading}</span>
                      <span className="text-center">{xLabels.writing}</span>
                    </div>
                    {cv.languages.slice(0, 3).map((l, idx) => (
                      <div key={idx} className="grid grid-cols-4 px-3 py-1.5 border-t border-slate-200">
                        <span className="font-semibold text-slate-900">{l.language}</span>
                        <span className="text-center font-mono">{idx === 0 ? 'C2' : idx === 1 ? 'C1' : 'B2'}</span>
                        <span className="text-center font-mono">{idx === 0 ? 'C2' : idx === 1 ? 'C2' : 'B2'}</span>
                        <span className="text-center font-mono">{idx === 0 ? 'C2' : idx === 1 ? 'C1' : 'B1'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-12 gap-4 border-t border-slate-200 pt-3">
              <div className="col-span-3 text-right text-[10px] font-extrabold uppercase tracking-wider" style={{ color: euroBlue }}>
                {xLabels.certifications}
              </div>
              <div className="col-span-9 space-y-1.5 text-[9.9px] text-slate-700 leading-[1.38]">
                {(cv.trainings || []).length > 0 && <p>{cv.trainings.slice(0, 4).join(' · ')}</p>}
                {(cv.references || []).length > 0 && (
                  <p className="text-[9.5px] text-slate-600">
                    <strong className="text-slate-900">{xLabels.references}:</strong>{' '}
                    {cv.references
                      .slice(0, 1)
                      .map((r) => `${r.name} (${r.institutionAndPosition.replace(/\n/g, ', ')})`)
                      .join(' · ')}
                  </p>
                )}
              </div>
            </div>
          </div>

          <footer className="pt-2.5 mt-2 border-t border-slate-200 flex items-center justify-between text-[9.2px] text-slate-400 font-mono">
            <span>Europass · {cv.personalDetails.name}</span>
            <span>{xLabels.atsFooter}</span>
          </footer>
        </div>
      </A4ScaledFrame>
    );
  }

  // --- Editorial Gold / Charcoal Showcase ---
  if (profile.isEditorialShowcase) {
    const isGold = profile.isEditorialGold;
    const showcaseAccent = isGold
      ? accent && accent !== '#0f172a'
        ? accent
        : '#b8862d'
      : accent && accent !== '#0f172a'
        ? accent
        : '#111827';
    const asideBg = customBar || (isGold ? '#f7f6f3' : '#f4f5f6');
    const extras = deriveEditorialCVExtras(cv);
    const maxDots = isGold ? 5 : 6;
    const miniTools = extras.tools.slice(0, 12);
    const miniProjects = extras.projects.slice(0, 3);
    const miniInterests = extras.interests.slice(0, 6);

    const renderHeading = (
      label: string,
      IconComp: React.ComponentType<{ className?: string }>
    ) => (
      <div
        className="flex items-center gap-2 pb-1 mb-2.5 border-b"
        style={{ borderColor: isGold ? showcaseAccent : '#cbd5e1' }}
      >
        <span
          className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
          style={{
            backgroundColor: isGold ? '#111827' : showcaseAccent,
            color: isGold ? showcaseAccent : '#ffffff'
          }}
        >
          <IconComp className="w-2.5 h-2.5" />
        </span>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate-900">
          {label}
        </p>
      </div>
    );

    return (
      <A4ScaledFrame>
        <div className="w-full h-full bg-white text-slate-900 flex flex-col justify-between font-jakarta">
          {/* Header */}
          <header
            className="px-8 pt-5 pb-3.5 border-b border-slate-200 text-center"
            style={{ backgroundColor: customHeader || '#ffffff' }}
          >
            <div className="flex items-center justify-center gap-3 mb-1.5">
              <span className="w-20 h-px" style={{ backgroundColor: isGold ? showcaseAccent : '#cbd5e1' }} />
              <span
                className="w-1.5 h-1.5 rotate-45 border inline-block"
                style={{ borderColor: isGold ? showcaseAccent : '#64748b' }}
              />
              <span className="w-20 h-px" style={{ backgroundColor: isGold ? showcaseAccent : '#cbd5e1' }} />
            </div>
            <p className="font-cinzel font-bold uppercase tracking-[0.07em] text-slate-950 text-[26px] leading-tight">
              {cv.personalDetails.name}
            </p>
            <p className="text-[10.5px] tracking-[0.2em] uppercase font-semibold text-slate-700 mt-1">
              {cv.personalDetails.title}
            </p>
            <div className="flex items-center justify-center flex-wrap gap-3.5 mt-2 text-[9.8px] text-slate-700 font-medium">
              {cv.personalDetails.email && <span>{cv.personalDetails.email}</span>}
              {cv.personalDetails.phone && <span>· {cv.personalDetails.phone}</span>}
              {cv.personalDetails.location && <span>· {cv.personalDetails.location}</span>}
            </div>
          </header>

          {/* 2-Column Body */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            <aside
              className="w-[244px] border-r border-slate-200/80 px-5 py-5 flex flex-col justify-between gap-3 shrink-0"
              style={{ backgroundColor: asideBg }}
            >
              {showPhoto && (
                <div
                  className="w-[104px] h-[104px] rounded-full border-[3px] overflow-hidden mx-auto bg-white shadow-sm shrink-0"
                  style={{ borderColor: isGold ? '#d6c39c' : '#cbd5e1' }}
                >
                  <img
                    src={photoSrc}
                    alt={cv.personalDetails.name}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              )}

              <section>
                {renderHeading(
                  ui.competencies,
                  isGold ? EditorialSectionBadge.BarChart3 : EditorialSectionBadge.User
                )}
                <div className="space-y-2">
                  {(cv.competencies || []).slice(0, 5).map((c, idx) => {
                    const dots = Math.min(maxDots, c.level || (idx === 0 ? maxDots : Math.max(3, maxDots - 1)));
                    return (
                      <div key={c.id || idx} className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[9.6px] text-slate-900 font-bold leading-tight">
                            {c.category}
                          </span>
                          <span className="flex items-center gap-0.5 shrink-0">
                            {Array.from({ length: maxDots }).map((_, dIdx) => (
                              <span
                                key={dIdx}
                                className="w-1.5 h-1.5 rounded-full inline-block"
                                style={{ backgroundColor: dIdx < dots ? showcaseAccent : '#d1d5db' }}
                              />
                            ))}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {miniTools.length > 0 && (
                <section>
                  {renderHeading(xLabels.tools, EditorialSectionBadge.Settings)}
                  <div className="grid grid-cols-4 gap-1.5">
                    {miniTools.map((tool, tIdx) => (
                      <div key={tIdx} className="flex flex-col items-center">
                        {renderToolBadgeIcon(tool, 22)}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section>
                {renderHeading(
                  ui.langSkills,
                  isGold ? EditorialSectionBadge.MessageSquare : EditorialSectionBadge.Globe
                )}
                <div className="space-y-2">
                  {(cv.languages || []).slice(0, 3).map((l, idx) => (
                    <div key={idx} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[9.6px]">
                        <span className="font-bold text-slate-900">{l.language}</span>
                        <span className="text-slate-600">{l.level}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: idx === 0 ? '96%' : idx === 1 ? '86%' : '68%',
                            backgroundColor: showcaseAccent
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {miniInterests.length > 0 && (
                <section>
                  {renderHeading(xLabels.interests, EditorialSectionBadge.Heart)}
                  <div className="grid grid-cols-3 gap-1.5">
                    {miniInterests.map((item, idx) => (
                      <div key={idx} className="flex flex-col items-center text-center gap-0.5">
                        {renderInterestIcon(item.iconKey || item.label, 'w-3.5 h-3.5 text-slate-800')}
                        <span className="text-[8.5px] text-slate-600 font-medium leading-tight">
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </aside>

            <main className="flex-1 bg-white px-7 py-5 flex flex-col justify-between gap-2.5 min-w-0 overflow-hidden">
              <section>
                {renderHeading(
                  ui.stdSummary,
                  isGold ? EditorialSectionBadge.Target : EditorialSectionBadge.User
                )}
                <p className="text-[9.8px] leading-[1.42] text-slate-700">{cv.summary}</p>
              </section>

              {(cv.experiences || []).length > 0 && (
                <section>
                  {renderHeading(ui.stdExp, EditorialSectionBadge.Briefcase)}
                  <div
                    className={`border-l ${isGold ? 'border-dashed border-amber-400' : 'border-slate-300'} pl-3.5 space-y-2.5 relative`}
                  >
                    {cv.experiences.slice(0, 3).map((e, eIdx) => (
                      <div key={e.id} className="relative space-y-0.5">
                        <span
                          className="w-2 h-2 -left-[18.5px] rounded-full bg-white border-2 flex items-center justify-center absolute top-1"
                          style={{ borderColor: showcaseAccent }}
                        />
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-[10.8px] font-extrabold uppercase text-slate-950 leading-snug">
                            {e.role}
                          </p>
                          <span className="text-[9px] font-mono italic text-slate-500 shrink-0">
                            {e.period}
                          </span>
                        </div>
                        <p className="text-[9.8px] italic font-semibold leading-snug" style={{ color: showcaseAccent }}>
                          {e.company} {e.location ? `· ${e.location}` : ''}
                        </p>
                        <ul className="space-y-0.5 text-[9.4px] leading-[1.35] text-slate-700 pt-0.5">
                          {e.highlights.slice(0, eIdx === 0 ? 3 : eIdx === 1 ? 2 : 1).map((h, i) => (
                            <li key={i}>• {h}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {(cv.educations || []).length > 0 && (
                <section>
                  {renderHeading(ui.stdEdu, EditorialSectionBadge.GraduationCap)}
                  <div className="space-y-1.5">
                    {cv.educations.slice(0, 2).map((edu) => (
                      <div key={edu.id} className="flex items-baseline justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[10.2px] font-bold text-slate-950 leading-snug">{edu.degree}</p>
                          <p className="text-[9.4px] text-slate-600 leading-snug">{edu.institution}</p>
                        </div>
                        <span className="text-[9px] font-mono text-slate-500 shrink-0">
                          {edu.period}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {miniProjects.length > 0 && (
                <section>
                  {renderHeading(xLabels.projects, EditorialSectionBadge.Trophy)}
                  <div className="space-y-1.5">
                    {miniProjects.map((proj, idx) => (
                      <div key={proj.id || idx} className="flex items-center gap-2">
                        <span
                          className={`w-5 h-5 ${isGold ? 'rounded-full' : 'rounded-sm'} flex items-center justify-center shrink-0`}
                          style={{
                            backgroundColor: isGold ? '#111827' : showcaseAccent,
                            color: isGold ? showcaseAccent : '#ffffff'
                          }}
                        >
                          {renderProjectIcon(proj.iconKey, 'w-2.5 h-2.5')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[9.6px] font-bold uppercase text-slate-900 leading-snug">
                            {proj.title}
                          </p>
                          {proj.description && (
                            <p className="text-[8.8px] text-slate-500 leading-tight">
                              {proj.description}
                            </p>
                          )}
                        </div>
                        {isGold && proj.metric && (
                          <span className="text-[9.6px] font-extrabold shrink-0" style={{ color: showcaseAccent }}>
                            {proj.metric}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </main>
          </div>

          {/* Bottom Quote Banner */}
          <footer
            className={`px-8 py-2 text-[9.8px] italic text-center border-t ${
              isGold ? 'bg-[#18181b] text-zinc-100 border-zinc-900' : 'text-slate-700 border-slate-200'
            }`}
            style={!isGold ? { backgroundColor: asideBg } : undefined}
          >
            “{extras.quote}”
          </footer>
        </div>
      </A4ScaledFrame>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // SINGLE-COLUMN 100% ATS EXECUTIVE STANDARD
  // (Harvard, Tech Modern, European Modern, Finance, Board, ATS Compact, Academic)
  // Full 794×1123 print proportions · ALL 8 ATS SECTIONS · ZERO empty bottom void!
  // ─────────────────────────────────────────────────────────────
  const isCenteredHeader = profile.isHarvard || profile.isAcademic || profile.isBoard;
  const isTech = profile.isTech;
  const isMinimalist = profile.isMinimalist;
  const isModern = profile.isModern;
  const isFinance = profile.isFinance;
  const isBoard = profile.isBoard;
  const isBlueprint = profile.isBlueprint;
  const isMonoAts = profile.isStrictMonoAts;
  const headingColor = isMonoAts || isFinance ? '#0f172a' : accent;

  const renderSectionHeading = (title: string, num?: string) => (
    <div
      className="flex items-center justify-between border-b pb-0.5 mb-1.5"
      style={{ borderColor: isMonoAts || isFinance ? '#0f172a' : accent }}
    >
      <h3
        className={`text-[10.6px] font-extrabold uppercase tracking-[0.14em] ${
          isSerif ? 'font-serif' : 'font-sans'
        }`}
        style={{ color: headingColor }}
      >
        {isBlueprint && num ? `${num}. ${title}` : title}
      </h3>
    </div>
  );

  return (
    <A4ScaledFrame>
      <div
        className={`w-full h-full bg-white text-slate-900 flex flex-col justify-between px-11 py-7 overflow-hidden ${
          isSerif ? 'font-serif' : 'font-sans'
        } ${isBoard || customBar ? 'border-t-[5px]' : ''}`}
        style={isBoard || customBar ? { borderTopColor: customBar || accent || '#1e3a8a' } : undefined}
      >
        <div className="flex-1 flex flex-col justify-between gap-2 min-h-0">
          {/* 1. HEADER */}
          <header
            className={`${
              isCenteredHeader ? 'text-center' : 'flex items-start justify-between gap-5'
            } pb-2.5 ${isFinance ? 'border-b-4 border-double border-slate-900' : 'border-b-2'}`}
            style={{
              borderColor: customBar || (isMonoAts || isFinance ? '#0f172a' : accent)
            }}
          >
            <div className={isCenteredHeader ? 'space-y-1' : 'min-w-0 flex-1 space-y-1'}>
              <h1
                className={`text-[26px] font-black uppercase tracking-[0.04em] leading-none ${
                  isSerif ? 'font-serif' : 'font-sans'
                }`}
                style={{ color: isTech || isModern ? accent : '#0f172a' }}
              >
                {cv.personalDetails.name}
              </h1>
              <p className="text-[12px] font-semibold text-slate-700 leading-snug">
                {cv.personalDetails.title}
              </p>
              <div
                className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pt-0.5 text-[9.9px] font-mono text-slate-600 ${
                  isCenteredHeader ? 'justify-center' : 'justify-start'
                }`}
              >
                {cv.personalDetails.location && <span>{cv.personalDetails.location}</span>}
                {cv.personalDetails.phone && <span>· {cv.personalDetails.phone}</span>}
                {cv.personalDetails.email && <span>· {cv.personalDetails.email}</span>}
                {cv.personalDetails.linkedin && <span>· {cv.personalDetails.linkedin}</span>}
                {cv.personalDetails.website && <span>· {cv.personalDetails.website}</span>}
              </div>
            </div>

            {showPhoto && !isCenteredHeader && (
              <div className="w-[72px] h-[72px] rounded-md overflow-hidden border border-slate-300 shrink-0">
                <img
                  src={photoSrc}
                  alt={cv.personalDetails.name}
                  className="w-full h-full object-cover object-top"
                />
              </div>
            )}
          </header>

          {/* 2. EXECUTIVE / PROFESSIONAL SUMMARY */}
          <section>
            {renderSectionHeading(
              isTech ? ui.techSummary : isMinimalist ? ui.minSummary : ui.stdSummary,
              '01'
            )}
            <p className="text-[10.4px] leading-[1.46] text-slate-800">{cv.summary}</p>
          </section>

          {/* 3. SELECTED IMPACT METRICS (100% ATS Plain-Text KPI Strip) */}
          {impactMetrics.length >= 2 && (
            <section className="grid grid-cols-3 gap-3">
              {impactMetrics.slice(0, 3).map((m, idx) => (
                <div
                  key={idx}
                  className="bg-slate-50 border border-slate-200 rounded-xs px-3 py-2 text-center"
                >
                  <p
                    className="text-[16px] font-black tracking-tight tabular-nums leading-none"
                    style={{ color: headingColor }}
                  >
                    {m.value}
                  </p>
                  <p className="text-[8.9px] font-medium text-slate-600 mt-1 leading-tight">
                    {m.label}
                  </p>
                </div>
              ))}
            </section>
          )}

          {/* 4. CORE COMPETENCIES / TECHNICAL SKILLS (2-Column ATS Keyword Matrix) */}
          {(cv.competencies || []).length > 0 && (
            <section>
              {renderSectionHeading(
                isTech ? ui.techComp : isMinimalist ? ui.minComp : ui.stdComp,
                '02'
              )}
              <div className="grid grid-cols-2 gap-x-5 gap-y-1.5 text-[9.9px] leading-[1.36]">
                {cv.competencies.slice(0, 6).map((c) => (
                  <div key={c.id}>
                    <span className="font-bold text-slate-950">{c.category}: </span>
                    <span className="text-slate-700">{c.description}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 5. PROFESSIONAL EXPERIENCE (1-Page Chronological XYZ Bullets) */}
          {(cv.experiences || []).length > 0 && (
            <section>
              {renderSectionHeading(
                isTech ? ui.techExp : isMinimalist ? ui.minExp : ui.stdExp,
                '03'
              )}
              <div className="space-y-3">
                {cv.experiences.slice(0, 3).map((exp, expIdx) => (
                  <div key={exp.id} className="space-y-0.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-[11.4px] font-bold text-slate-950 leading-snug">
                        {exp.company}{' '}
                        <span className="font-normal text-slate-400">|</span>{' '}
                        <span className="font-semibold" style={{ color: headingColor }}>
                          {exp.role}
                        </span>
                      </p>
                      <span className="text-[9.8px] font-mono text-slate-600 shrink-0">
                        {exp.period}
                      </span>
                    </div>
                    {exp.location && (
                      <p className="text-[9.3px] italic text-slate-500 leading-none">{exp.location}</p>
                    )}
                    <ul className="space-y-0.5 pt-0.5 text-[10px] leading-[1.4] text-slate-800">
                      {exp.highlights
                        .slice(0, expIdx === 0 ? 4 : expIdx === 1 ? 3 : 2)
                        .map((h, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-slate-500 font-bold leading-snug shrink-0">•</span>
                            <span>{h}</span>
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 6. EDUCATION & ACADEMIC BACKGROUND */}
          {(cv.educations || []).length > 0 && (
            <section>
              {renderSectionHeading(
                isTech ? ui.techEdu : isMinimalist ? ui.minEdu : ui.stdEdu,
                '04'
              )}
              <div className="space-y-2">
                {cv.educations.slice(0, 2).map((edu) => (
                  <div key={edu.id} className="flex items-baseline justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-[10.8px] font-bold text-slate-950 leading-snug">{edu.degree}</p>
                      <p className="text-[9.8px] text-slate-700 leading-snug">
                        {edu.institution}
                        {edu.gpaOrHonors ? ` — ${edu.gpaOrHonors}` : ''}
                      </p>
                    </div>
                    <span className="text-[9.7px] font-mono text-slate-600 shrink-0">
                      {edu.period}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 7. CERTIFICATIONS, LANGUAGES & REFERENCES (Balanced 2-Column Executive Footer Block) */}
          <div className="grid grid-cols-2 gap-x-6 pt-0.5">
            {(cv.trainings || []).length > 0 && (
              <section>
                {renderSectionHeading(xLabels.certifications, '05')}
                <ul className="space-y-1 text-[9.7px] leading-[1.36] text-slate-700">
                  {cv.trainings.slice(0, 4).map((t, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-slate-500 font-bold shrink-0">•</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="space-y-2.5">
              {(cv.languages || []).length > 0 && (
                <section>
                  {renderSectionHeading(ui.langSkills, '06')}
                  <div className="space-y-1 text-[9.7px] text-slate-800">
                    {cv.languages.slice(0, 3).map((l, idx) => (
                      <div key={idx} className="flex items-baseline justify-between gap-2">
                        <span className="font-bold text-slate-950">{l.language}</span>
                        <span className="text-slate-600">{l.level}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section>
                {renderSectionHeading(xLabels.references, '07')}
                {(cv.references || []).length > 0 ? (
                  <div className="space-y-1 text-[9.4px] leading-[1.32] text-slate-700">
                    {cv.references.slice(0, 2).map((ref) => (
                      <div key={ref.id}>
                        <span className="font-bold text-slate-950">{ref.name}</span> —{' '}
                        <span>{ref.institutionAndPosition.replace(/\n/g, ', ')}</span>
                        {ref.contact && (
                          <span className="font-mono text-slate-500"> · {ref.contact}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[9.6px] italic text-slate-600">
                    {xLabels.availableOnRequest}
                  </p>
                )}
              </section>
            </div>
          </div>
        </div>

        {/* 8. ATS INTEGRITY FOOTER */}
        <footer className="pt-2.5 mt-2 border-t border-slate-200 flex items-center justify-between text-[9px] text-slate-400 font-mono">
          <span>{cv.personalDetails.name}</span>
          <span>{xLabels.atsFooter}</span>
        </footer>
      </div>
    </A4ScaledFrame>
  );
};
