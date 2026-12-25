import React from 'react';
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

export const DocumentMiniPreview: React.FC<DocumentMiniPreviewProps> = (props) => {
  const { siteLanguage } = useLanguage();
  const ui = (TOOLS_UI_TRANSLATIONS[siteLanguage] || TOOLS_UI_TRANSLATIONS.en).miniPreview;
  const isLarge = props.size === 'lg';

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

    if (layoutStyle === 'split_accent') {
      return (
        <div
          className={`a4-paper-preserve w-full h-full bg-white text-slate-900 flex overflow-hidden select-none ${fontClass}`}
        >
          <div
            className={`${
              isLarge ? 'w-[28%] p-7' : 'w-[26%] p-3'
            } text-white flex flex-col justify-between shrink-0`}
            style={{ backgroundColor: accentColor }}
          >
            <div>
              <p className={`${isLarge ? 'text-base' : 'text-[8px]'} font-extrabold uppercase tracking-tight leading-tight`}>
                {candidateName}
              </p>
              <p className={`${isLarge ? 'text-[11px] mt-1.5' : 'text-[5.5px] mt-1'} text-white/85 leading-snug`}>
                {candidateTitle}
              </p>
              <div className={`border-t border-white/25 ${isLarge ? 'my-4 pt-3 space-y-1.5 text-[10px]' : 'my-2 pt-1.5 space-y-0.5 text-[4.8px]'} text-white/90`}>
                <p className="truncate">{location}</p>
                <p className="truncate">{phone}</p>
                <p className="truncate">{email}</p>
              </div>
            </div>
            <div className={`${isLarge ? 'text-[9px]' : 'text-[4.5px]'} text-white/60 uppercase tracking-wider`}>
              {ui.coverSidebarLabel}
            </div>
          </div>

          <div className={`flex-1 ${isLarge ? 'p-8 sm:p-10 space-y-4' : 'p-3.5 space-y-1.5'} overflow-hidden`}>
            <div className={`${isLarge ? 'text-[10px]' : 'text-[4.8px]'} text-slate-400 font-mono uppercase tracking-wider border-b border-slate-200 pb-1.5`}>
              {ui.coverHeaderLabel}
            </div>
            <div className={`${isLarge ? 'text-[13px] leading-relaxed space-y-3.5' : 'text-[5.2px] leading-[1.45] space-y-1.5'} text-slate-700`}>
              {paragraphs.map((p, idx) => (
                <p key={idx} className={isLarge ? 'whitespace-pre-line' : 'line-clamp-3'}>
                  {p}
                </p>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (layoutStyle === 'modern_header' || layoutStyle === 'europass_blue') {
      return (
        <div className={`a4-paper-preserve w-full h-full bg-white text-slate-900 flex flex-col overflow-hidden select-none ${fontClass}`}>
          <div
            className={`${isLarge ? 'px-9 py-7' : 'px-3.5 py-2.5'} text-white`}
            style={{ backgroundColor: accentColor }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className={`${isLarge ? 'text-xl' : 'text-[9px]'} font-extrabold uppercase tracking-tight truncate`}>
                  {candidateName}
                </p>
                <p className={`${isLarge ? 'text-xs mt-1' : 'text-[5.5px] mt-0.5'} text-white/90 truncate`}>
                  {candidateTitle}
                </p>
              </div>
              {layoutStyle === 'europass_blue' && (
                <EuropassLogo size={isLarge ? 'md' : 'xs'} inverse className="shrink-0" />
              )}
            </div>
            <p className={`${isLarge ? 'text-[10px] mt-2.5' : 'text-[4.8px] mt-1'} text-white/80 font-mono truncate`}>
              {location} · {phone} · {email}
            </p>
          </div>

          <div className={`flex-1 ${isLarge ? 'px-9 py-7 space-y-4' : 'px-3.5 py-2.5 space-y-1.5'} overflow-hidden`}>
            <div className={`${isLarge ? 'text-[13px] leading-relaxed space-y-3.5' : 'text-[5.2px] leading-[1.45] space-y-1.5'} text-slate-700`}>
              {paragraphs.map((p, idx) => (
                <p key={idx} className={isLarge ? 'whitespace-pre-line' : 'line-clamp-3'}>
                  {p}
                </p>
              ))}
            </div>
          </div>
        </div>
      );
    }

    // classic_bar, harvard_formal, tech_clean
    const isTech = layoutStyle === 'tech_clean';
    return (
      <div
        className={`a4-paper-preserve w-full h-full bg-white text-slate-900 flex flex-col justify-between overflow-hidden select-none ${fontClass} ${
          isLarge ? 'p-9 sm:p-11' : 'p-3.5'
        }`}
      >
        <div>
          <div
            className={`${
              layoutStyle === 'harvard_formal' ? 'text-center border-b border-slate-900' : 'border-b-2'
            } ${isLarge ? 'pb-4 mb-5' : 'pb-2 mb-2'}`}
            style={{ borderColor: accentColor }}
          >
            <p
              className={`${isLarge ? 'text-xl sm:text-2xl' : 'text-[9px]'} font-black uppercase tracking-tight`}
              style={{ color: isTech ? accentColor : '#0f172a' }}
            >
              {candidateName}
            </p>
            <p className={`${isLarge ? 'text-xs mt-1' : 'text-[5.5px] mt-0.5'} font-semibold text-slate-600 truncate`}>
              {candidateTitle}
            </p>
            <p className={`${isLarge ? 'text-[10px] mt-1.5' : 'text-[4.6px] mt-0.5'} font-mono text-slate-500 truncate`}>
              {location} | {phone} | {email}
            </p>
          </div>

          <div className={`${isLarge ? 'text-[13.5px] leading-relaxed space-y-3.5' : 'text-[5.1px] leading-[1.45] space-y-1.5'} text-slate-800`}>
            {paragraphs.map((p, idx) => (
              <p key={idx} className={isLarge ? 'whitespace-pre-line' : 'line-clamp-3'}>
                {p}
              </p>
            ))}
          </div>
        </div>

        <div className={`${isLarge ? 'pt-4 mt-6 text-[10px]' : 'pt-1.5 mt-2 text-[4.5px]'} border-t border-slate-200 flex items-center justify-between text-slate-400 font-mono`}>
          <span>{candidateName}</span>
          <span>{ui.a4Official}</span>
        </div>
      </div>
    );
  }

  // KIND === 'cv'
  const cv = props.cvData || GENERIC_DEFAULT_CV;
  const style = props.templateStyle;
  const profile = resolveTemplateStyleProfile(style);
  const templateMeta = getTemplateById(style);
  const accent = props.accentColor || cv.accentColor || templateMeta.accentColor || '#0f172a';
  const showPhoto = props.hasPhoto ?? templateMeta.hasPhoto;
  const photoSrc = cv.personalDetails.photoUrl || portraitWomanImg;
  const exp1 = cv.experiences[0];
  const exp2 = cv.experiences[1];
  const edu1 = cv.educations[0];
  const comp1 = cv.competencies[0];
  const comp2 = cv.competencies[1];

  const isSerif = profile.isSerifFamily;

  const customHeader = cv.headerColor;
  const customBar = cv.barColor;

  if (profile.isCreative) {
    const sideBg = customBar || accent || '#7c3aed';
    const sideContrast = getSurfaceContrastPalette(sideBg);
    return (
      <div className="a4-paper-preserve w-full h-full bg-white text-slate-900 flex overflow-hidden select-none font-sans">
        <div
          className={`${isLarge ? 'w-[33%] p-6 space-y-4' : 'w-[34%] p-2.5 space-y-2'} shrink-0`}
          style={{ backgroundColor: sideBg, color: sideContrast.text }}
        >
          {showPhoto && (
            <div
              className={`${isLarge ? 'w-20 h-20' : 'w-9 h-9'} rounded-full overflow-hidden border-2 mx-auto bg-slate-800`}
              style={{ borderColor: sideContrast.borderColor }}
            >
              <img src={photoSrc} alt={cv.personalDetails.name} className="w-full h-full object-cover" />
            </div>
          )}
          <div className="text-center">
            <p className={`${isLarge ? 'text-sm' : 'text-[6.8px]'} font-extrabold uppercase tracking-tight leading-tight`} style={{ color: sideContrast.text }}>
              {cv.personalDetails.name}
            </p>
            <p className={`${isLarge ? 'text-[10px] mt-1' : 'text-[4.8px] mt-0.5'} line-clamp-2`} style={{ color: sideContrast.mutedText }}>
              {cv.personalDetails.title}
            </p>
          </div>

          <div
            className={`border-t ${isLarge ? 'pt-3 space-y-1.5 text-[10px]' : 'pt-1.5 space-y-0.5 text-[4.5px]'}`}
            style={{ borderColor: sideContrast.borderColor, color: sideContrast.mutedText }}
          >
            <p className="font-bold uppercase tracking-wider" style={{ color: sideContrast.subtleText }}>{ui.contacts}</p>
            <p className="truncate">{cv.personalDetails.location}</p>
            <p className="truncate">{cv.personalDetails.phone}</p>
            <p className="truncate">{cv.personalDetails.email}</p>
          </div>

          <div
            className={`border-t ${isLarge ? 'pt-3 space-y-1.5 text-[10px]' : 'pt-1.5 space-y-1 text-[4.5px]'}`}
            style={{ borderColor: sideContrast.borderColor }}
          >
            <p className="font-bold uppercase tracking-wider" style={{ color: sideContrast.subtleText }}>{ui.competencies}</p>
            {(cv.competencies || []).slice(0, 3).map((c) => (
              <div key={c.id} className="space-y-0.5">
                <p className="truncate font-semibold" style={{ color: sideContrast.text }}>{c.category}</p>
                <div className="w-full h-1 rounded-full overflow-hidden" style={{ backgroundColor: sideContrast.cardBg }}>
                  <div className="h-full w-4/5 rounded-full" style={{ backgroundColor: sideContrast.text }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={`flex-1 ${isLarge ? 'p-7 space-y-4' : 'p-2.5 space-y-1.5'} overflow-hidden`}>
          <div>
            <p className={`${isLarge ? 'text-[11px]' : 'text-[5.2px]'} font-bold uppercase tracking-wider mb-1`} style={{ color: accent }}>
              {ui.profile}
            </p>
            <p className={`${isLarge ? 'text-xs leading-relaxed' : 'text-[4.8px] leading-[1.35] line-clamp-3'} text-slate-700`}>
              {cv.summary}
            </p>
          </div>

          {exp1 && (
            <div className="border-t border-slate-100 pt-1.5">
              <p className={`${isLarge ? 'text-[11px]' : 'text-[5.2px]'} font-bold uppercase tracking-wider mb-1`} style={{ color: accent }}>
                {ui.experience}
              </p>
              <div className={isLarge ? 'space-y-2.5' : 'space-y-1'}>
                {[exp1, exp2].filter(Boolean).map((exp) => (
                  <div key={exp!.id}>
                    <div className="flex items-baseline justify-between gap-1">
                      <p className={`${isLarge ? 'text-xs' : 'text-[5.2px]'} font-bold text-slate-900 truncate`}>{exp!.role}</p>
                      <span className={`${isLarge ? 'text-[10px]' : 'text-[4.4px]'} text-slate-400 font-mono shrink-0`}>{exp!.period}</span>
                    </div>
                    <p className={`${isLarge ? 'text-[11px]' : 'text-[4.7px]'} font-semibold text-slate-600 truncate`}>{exp!.company}</p>
                    <p className={`${isLarge ? 'text-[11px] mt-1' : 'text-[4.5px] mt-0.5 line-clamp-2'} text-slate-600`}>
                      • {exp!.highlights[0]}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {edu1 && (
            <div className="border-t border-slate-100 pt-1.5">
              <p className={`${isLarge ? 'text-[11px]' : 'text-[5.2px]'} font-bold uppercase tracking-wider mb-0.5`} style={{ color: accent }}>
                {ui.education}
              </p>
              <p className={`${isLarge ? 'text-xs' : 'text-[5px]'} font-bold text-slate-900 truncate`}>{edu1.degree}</p>
              <p className={`${isLarge ? 'text-[11px]' : 'text-[4.6px]'} text-slate-600 truncate`}>
                {edu1.institution} · {edu1.period}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (profile.isEuropass) {
    const euroBlue = props.accentColor && props.accentColor !== '#0f172a' ? props.accentColor : templateMeta.accentColor || '#1d4ed8';

    if (profile.europassVariant === 'banner') {
      const bannerBg = customHeader || '#f1f3f5';
      const bannerContrast = getSurfaceContrastPalette(bannerBg);
      const barCol = customBar || accent || '#0f172a';
      return (
        <div className="a4-paper-preserve w-full h-full bg-white text-slate-900 flex flex-col overflow-hidden select-none font-sans">
          <div
            className={`${isLarge ? 'px-7 py-5 gap-3' : 'px-3 py-2 gap-1'} flex flex-col border-b`}
            style={{ backgroundColor: bannerBg, borderColor: bannerContrast.borderColor, color: bannerContrast.text }}
          >
            <div className={`flex items-center justify-end ${isLarge ? 'mb-1' : ''}`}>
              <EuropassLogo
                size={isLarge ? 'md' : 'xs'}
                inverse={!bannerContrast.isLight}
              />
            </div>
            <div className={`${isLarge ? 'gap-4' : 'gap-2'} flex items-start`}>
            {showPhoto && (
              <div className={`${isLarge ? 'w-16 h-16' : 'w-7 h-7'} rounded-full overflow-hidden border-2 border-white shadow-sm shrink-0`}>
                <img src={photoSrc} alt={cv.personalDetails.name} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2 border-b pb-0.5" style={{ borderColor: bannerContrast.borderColor }}>
                <p className={`${isLarge ? 'text-base' : 'text-[7px]'} font-bold truncate`} style={{ color: bannerContrast.text }}>
                  {cv.personalDetails.name}
                </p>
                <p className={`${isLarge ? 'text-[11px]' : 'text-[4.5px]'} italic truncate shrink-0`} style={{ color: bannerContrast.mutedText }}>
                  {cv.personalDetails.title}
                </p>
              </div>
              <p className={`${isLarge ? 'text-[10px] mt-1' : 'text-[4px] mt-0.5'} font-mono truncate`} style={{ color: bannerContrast.mutedText }}>
                {cv.personalDetails.phone} · {cv.personalDetails.email}
              </p>
              <p className={`${isLarge ? 'text-[11px] mt-1.5 leading-relaxed' : 'text-[4.2px] mt-0.5 line-clamp-2'}`} style={{ color: bannerContrast.mutedText }}>
                {cv.summary}
              </p>
            </div>
            </div>
          </div>

          <div className={`flex-1 ${isLarge ? 'p-7 space-y-4' : 'p-3 space-y-1.5'} overflow-hidden`}>
            {exp1 && (
              <div>
                <p
                  className={`${isLarge ? 'text-[11px]' : 'text-[4.8px]'} font-extrabold uppercase tracking-wider border-b pb-0.5 mb-1`}
                  style={{ color: accent, borderColor: barCol }}
                >
                  • {ui.experience}
                </p>
                <div className={isLarge ? 'space-y-2' : 'space-y-0.5'}>
                  {[exp1, exp2].filter(Boolean).map((exp) => (
                    <div key={exp!.id}>
                      <p className={`${isLarge ? 'text-[10px]' : 'text-[4px]'} text-slate-500 font-mono`}>{exp!.period}</p>
                      <p className={`${isLarge ? 'text-xs' : 'text-[4.8px]'} font-bold text-slate-900 truncate`}>
                        {exp!.role} <span className="font-normal text-slate-600">— {exp!.company}</span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p
                className={`${isLarge ? 'text-[11px]' : 'text-[4.8px]'} font-extrabold uppercase tracking-wider border-b pb-0.5 mb-1`}
                style={{ color: accent, borderColor: barCol }}
              >
                • {ui.langSkills}
              </p>
              <div className="border border-slate-300 text-center">
                <div className={`grid grid-cols-4 bg-slate-100 font-bold text-slate-700 border-b border-slate-300 ${isLarge ? 'text-[10px] p-1' : 'text-[3.8px] p-0.5'}`}>
                  <span className="text-left">Idioma</span>
                  <span>Oral</span>
                  <span>Leitura</span>
                  <span>Escrita</span>
                </div>
                {(cv.languages || []).slice(0, 2).map((l, idx) => (
                  <div key={idx} className={`grid grid-cols-4 border-t border-slate-200 ${isLarge ? 'text-[10px] p-1' : 'text-[3.8px] p-0.5'}`}>
                    <span className="text-left font-semibold truncate">{l.language}</span>
                    <span className="font-mono">C2</span>
                    <span className="font-mono">C2</span>
                    <span className="font-mono">C1</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (profile.europassVariant === 'sidebar') {
      const asideBg = customBar || '#eceef1';
      const asideContrast = getSurfaceContrastPalette(asideBg);
      return (
        <div className="a4-paper-preserve w-full h-full bg-white text-slate-900 flex overflow-hidden select-none font-sans">
          <div
            className={`${isLarge ? 'w-[33%] p-6 space-y-3' : 'w-[34%] p-2.5 space-y-1.5'} border-r shrink-0`}
            style={{ backgroundColor: asideBg, borderColor: asideContrast.borderColor, color: asideContrast.text }}
          >
            {showPhoto && (
              <div className={`${isLarge ? 'w-18 h-18' : 'w-8 h-8'} rounded-full overflow-hidden border-2 border-white mx-auto shadow-sm`}>
                <img src={photoSrc} alt={cv.personalDetails.name} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="text-center">
              <p className={`${isLarge ? 'text-sm' : 'text-[6.2px]'} font-bold leading-tight truncate`} style={{ color: asideContrast.text }}>
                {cv.personalDetails.name}
              </p>
              <div className="w-4 h-px mx-auto my-1" style={{ backgroundColor: asideContrast.subtleText }} />
              <p className={`${isLarge ? 'text-[10px]' : 'text-[4.3px]'} line-clamp-2`} style={{ color: asideContrast.mutedText }}>
                {cv.personalDetails.title}
              </p>
            </div>
            <div
              className={`border-t ${isLarge ? 'pt-3 space-y-1 text-[10px]' : 'pt-1.5 space-y-0.5 text-[4.1px]'}`}
              style={{ borderColor: asideContrast.borderColor, color: asideContrast.mutedText }}
            >
              <p className="font-bold uppercase" style={{ color: asideContrast.text }}>{ui.contacts}</p>
              <p className="truncate">{cv.personalDetails.location}</p>
              <p className="truncate">{cv.personalDetails.email}</p>
              <p className="truncate">{cv.personalDetails.phone}</p>
            </div>
          </div>

          <div className={`flex-1 ${isLarge ? 'p-6 space-y-3.5' : 'p-2.5 space-y-1.5'} overflow-hidden`}>
            <div className="flex justify-end items-center">
              <EuropassLogo size={isLarge ? 'sm' : 'xs'} />
            </div>
            {exp1 && (
              <div>
                <p className={`${isLarge ? 'text-[11px]' : 'text-[4.8px]'} font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-0.5 mb-1.5`}>
                  {ui.experience}
                </p>
                <div className={isLarge ? 'space-y-2.5' : 'space-y-1'}>
                  {[exp1, exp2].filter(Boolean).map((exp) => (
                    <div key={exp!.id} className="pl-2 border-l border-slate-200 relative">
                      <span className="w-1.5 h-1.5 rounded-full absolute -left-[3.5px] top-0.5" style={{ backgroundColor: euroBlue }} />
                      <p className={`${isLarge ? 'text-[10px]' : 'text-[4px]'} font-bold uppercase`} style={{ color: euroBlue }}>
                        {exp!.period}
                      </p>
                      <p className={`${isLarge ? 'text-xs' : 'text-[4.8px]'} font-bold text-slate-900 truncate`}>{exp!.role}</p>
                      <p className={`${isLarge ? 'text-[11px]' : 'text-[4.3px]'} text-slate-500 truncate`}>{exp!.company}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {edu1 && (
              <div>
                <p className={`${isLarge ? 'text-[11px]' : 'text-[4.8px]'} font-bold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-0.5 mb-1`}>
                  {ui.educationTraining}
                </p>
                <div className="pl-2 border-l border-slate-200 relative">
                  <span className="w-1.5 h-1.5 rounded-full absolute -left-[3.5px] top-0.5" style={{ backgroundColor: euroBlue }} />
                  <p className={`${isLarge ? 'text-[10px]' : 'text-[4px]'} font-bold uppercase`} style={{ color: euroBlue }}>
                    {edu1.period}
                  </p>
                  <p className={`${isLarge ? 'text-xs' : 'text-[4.7px]'} font-bold text-slate-900 truncate`}>{edu1.degree}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }

    if (profile.europassVariant === 'framed') {
      const frameCol = customBar || euroBlue;
      return (
        <div className={`a4-paper-preserve w-full h-full bg-white text-slate-900 flex flex-col relative overflow-hidden select-none font-sans ${isLarge ? 'p-8 space-y-4' : 'p-3.5 space-y-1.5'}`}>
          <span className="absolute top-0 left-0 w-4 h-4 border-t-[4px] border-l-[4px]" style={{ borderColor: frameCol }} />
          <span className="absolute top-0 right-0 w-4 h-4 border-t-[4px] border-r-[4px]" style={{ borderColor: frameCol }} />
          <span className="absolute bottom-0 left-0 w-4 h-4 border-b-[4px] border-l-[4px]" style={{ borderColor: frameCol }} />
          <span className="absolute bottom-0 right-0 w-4 h-4 border-b-[4px] border-r-[4px]" style={{ borderColor: frameCol }} />

          <div className={`flex items-center justify-end ${isLarge ? 'pb-1' : ''}`}>
            <EuropassLogo size={isLarge ? 'md' : 'xs'} />
          </div>

          <div className="flex items-center gap-2.5 pb-1.5 border-b border-slate-200">
            {showPhoto && (
              <div className={`${isLarge ? 'w-14 h-14' : 'w-6 h-6'} rounded-full overflow-hidden border shrink-0`} style={{ borderColor: euroBlue }}>
                <img src={photoSrc} alt={cv.personalDetails.name} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className={`${isLarge ? 'text-lg' : 'text-[7px]'} font-bold truncate`} style={{ color: euroBlue }}>
                {cv.personalDetails.name}
              </p>
              <p className={`${isLarge ? 'text-[10px]' : 'text-[4.2px]'} text-slate-600 truncate`}>
                {cv.personalDetails.location} · {cv.personalDetails.email}
              </p>
            </div>
          </div>

          <div>
            <p className={`${isLarge ? 'text-[10px]' : 'text-[4.5px]'} font-extrabold uppercase border-b pb-0.5 mb-0.5`} style={{ color: euroBlue, borderColor: euroBlue }}>
              {ui.aboutMe}
            </p>
            <p className={`${isLarge ? 'text-xs leading-relaxed' : 'text-[4.4px] line-clamp-2'} text-slate-700`}>{cv.summary}</p>
          </div>

          {exp1 && (
            <div>
              <p className={`${isLarge ? 'text-[10px]' : 'text-[4.5px]'} font-extrabold uppercase border-b pb-0.5 mb-1`} style={{ color: euroBlue, borderColor: euroBlue }}>
                {ui.experience}
              </p>
              {[exp1, exp2].filter(Boolean).map((exp) => (
                <div key={exp!.id} className="mb-1">
                  <p className={`${isLarge ? 'text-xs' : 'text-[4.7px]'} font-bold truncate`} style={{ color: euroBlue }}>
                    {exp!.role} <span className="font-normal text-slate-500">{exp!.period}</span>
                  </p>
                  <p className={`${isLarge ? 'text-[11px]' : 'text-[4.3px]'} italic text-slate-700 truncate`}>{exp!.company}</p>
                </div>
              ))}
            </div>
          )}

          <div>
            <p className={`${isLarge ? 'text-[10px]' : 'text-[4.5px]'} font-extrabold uppercase border-b pb-0.5 mb-1`} style={{ color: euroBlue, borderColor: euroBlue }}>
              {ui.langSkills}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(cv.languages || []).slice(0, 2).map((l, idx) => (
                <p key={idx} className={`${isLarge ? 'text-[10px]' : 'text-[4.2px]'} truncate`}>
                  <strong style={{ color: euroBlue }}>{l.language}</strong> · {l.level}
                </p>
              ))}
            </div>
          </div>
        </div>
      );
    }

    // europassVariant === 'classic' (2-column left margin layout)
    return (
      <div className={`a4-paper-preserve w-full h-full bg-white text-slate-900 flex flex-col overflow-hidden select-none font-sans ${isLarge ? 'p-8 space-y-4' : 'p-3 space-y-1.5'}`}>
        <div className="flex items-center justify-end">
          <EuropassLogo size={isLarge ? 'sm' : 'xs'} />
        </div>
        <div className="grid grid-cols-12 gap-2 items-center pb-2 border-b border-slate-200">
          {showPhoto && (
            <div className="col-span-3 flex justify-end">
              <div className={`${isLarge ? 'w-16 h-16' : 'w-7 h-7'} rounded-full overflow-hidden border shrink-0`} style={{ borderColor: euroBlue }}>
                <img src={photoSrc} alt={cv.personalDetails.name} className="w-full h-full object-cover" />
              </div>
            </div>
          )}
          <div className={`${showPhoto ? 'col-span-9' : 'col-span-12'} min-w-0`}>
            <p className={`${isLarge ? 'text-lg' : 'text-[7.2px]'} font-bold text-slate-700 truncate ${!showPhoto ? 'border-b border-slate-300 pb-0.5 mb-0.5' : ''}`}>
              {cv.personalDetails.name}
            </p>
            <p className={`${isLarge ? 'text-xs' : 'text-[4.8px]'} font-semibold truncate`} style={{ color: euroBlue }}>
              {cv.personalDetails.title}
            </p>
            <p className={`${isLarge ? 'text-[10px]' : 'text-[4px]'} text-slate-500 truncate`}>
              {cv.personalDetails.location} · {cv.personalDetails.email}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-2">
          <div className={`col-span-3 text-right font-extrabold uppercase ${isLarge ? 'text-[10px]' : 'text-[4.2px]'}`} style={{ color: euroBlue }}>
            {ui.aboutMe}
          </div>
          <div className="col-span-9">
            <p className={`${isLarge ? 'text-xs leading-relaxed' : 'text-[4.4px] line-clamp-2'} text-slate-700`}>
              {cv.summary}
            </p>
          </div>
        </div>

        {exp1 && (
          <div className="grid grid-cols-12 gap-2 border-t border-slate-200 pt-1.5">
            <div className="col-span-3 text-right">
              <p className={`${isLarge ? 'text-[10px]' : 'text-[4.2px]'} font-extrabold uppercase`} style={{ color: euroBlue }}>
                {ui.experience}
              </p>
              <p className={`${isLarge ? 'text-[9px]' : 'text-[3.8px]'} font-mono text-slate-400`}>[{exp1.period}]</p>
            </div>
            <div className="col-span-9 min-w-0">
              <p className={`${isLarge ? 'text-xs' : 'text-[4.8px]'} font-bold truncate`} style={{ color: euroBlue }}>
                {exp1.role}
              </p>
              <p className={`${isLarge ? 'text-[11px]' : 'text-[4.3px]'} font-semibold text-slate-700 truncate`}>{exp1.company}</p>
              <p className={`${isLarge ? 'text-[11px] mt-0.5' : 'text-[4.1px] line-clamp-2'} text-slate-600`}>• {exp1.highlights[0]}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-12 gap-2 border-t border-slate-200 pt-1.5">
          <div className={`col-span-3 text-right font-extrabold uppercase ${isLarge ? 'text-[10px]' : 'text-[4.2px]'}`} style={{ color: euroBlue }}>
            {ui.langSkills}
          </div>
          <div className="col-span-9 flex flex-wrap gap-1.5">
            {(cv.languages || []).slice(0, 2).map((l, idx) => (
              <span key={idx} className={`${isLarge ? 'text-[10px]' : 'text-[4.2px]'} text-slate-700`}>
                <strong>{l.language}:</strong> {l.level}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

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
    const miniTools = extras.tools.slice(0, isLarge ? 12 : 8);
    const miniProjects = extras.projects.slice(0, isLarge ? 3 : 3);
    const miniInterests = extras.interests.slice(0, isLarge ? 6 : 4);

    const renderMiniSectionHeading = (
      label: string,
      IconComp: React.ComponentType<{ className?: string }>
    ) => (
      <div
        className={`flex items-center ${isLarge ? 'gap-1.5 pb-0.5 mb-1.5' : 'gap-1 pb-0.5 mb-1'} border-b`}
        style={{ borderColor: isGold ? showcaseAccent : '#cbd5e1' }}
      >
        <span
          className={`${isLarge ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} rounded-full flex items-center justify-center shrink-0`}
          style={{
            backgroundColor: isGold ? '#111827' : showcaseAccent,
            color: isGold ? showcaseAccent : '#ffffff'
          }}
        >
          <IconComp className={isLarge ? 'w-2 h-2' : 'w-1.5 h-1.5'} />
        </span>
        <p className={`${isLarge ? 'text-[9px]' : 'text-[4.4px]'} font-extrabold uppercase tracking-wider text-slate-900 truncate`}>
          {label}
        </p>
      </div>
    );

    return (
      <div className="a4-paper-preserve w-full h-full bg-white text-slate-900 flex flex-col justify-between overflow-hidden select-none font-jakarta">
        {/* Centered Diamond Header */}
        <div
          className={`${isLarge ? 'px-7 pt-5 pb-3.5' : 'px-2.5 pt-2 pb-1.5'} border-b border-slate-200 text-center`}
          style={{ backgroundColor: customHeader || '#ffffff' }}
        >
          <div className="flex items-center justify-center gap-1.5 mb-0.5">
            <span className={`${isLarge ? 'w-14' : 'w-7'} h-[1px]`} style={{ backgroundColor: isGold ? showcaseAccent : '#cbd5e1' }} />
            <span
              className={`${isLarge ? 'w-1.5 h-1.5' : 'w-1 h-1'} rotate-45 border inline-block`}
              style={{ borderColor: isGold ? showcaseAccent : '#64748b' }}
            />
            <span className={`${isLarge ? 'w-14' : 'w-7'} h-[1px]`} style={{ backgroundColor: isGold ? showcaseAccent : '#cbd5e1' }} />
          </div>
          <p className={`font-cinzel font-bold uppercase tracking-[0.06em] truncate text-slate-950 ${isLarge ? 'text-xl' : 'text-[9.5px]'}`}>
            {cv.personalDetails.name}
          </p>
          <div className="flex items-center justify-center gap-1.5 mt-0.5">
            <span className={`${isLarge ? 'w-10' : 'w-5'} h-[1px]`} style={{ backgroundColor: isGold ? showcaseAccent : '#cbd5e1' }} />
            <p className={`${isLarge ? 'text-[9.5px] tracking-[0.2em]' : 'text-[4.3px] tracking-[0.16em]'} uppercase font-semibold text-slate-700 truncate`}>
              {cv.personalDetails.title}
            </p>
            <span className={`${isLarge ? 'w-10' : 'w-5'} h-[1px]`} style={{ backgroundColor: isGold ? showcaseAccent : '#cbd5e1' }} />
          </div>
          <div className={`flex items-center justify-center flex-wrap ${isLarge ? 'gap-3 mt-2 text-[8.5px]' : 'gap-2 mt-1 text-[3.9px]'} text-slate-700`}>
            {cv.personalDetails.email && (
              <span className="inline-flex items-center gap-0.5 truncate max-w-[34%]">
                <span className={`${isLarge ? 'w-3 h-3' : 'w-[7px] h-[7px]'} rounded-[1.5px] inline-block shrink-0`} style={{ backgroundColor: showcaseAccent }} />
                <span className="truncate">{cv.personalDetails.email}</span>
              </span>
            )}
            {cv.personalDetails.phone && (
              <span className="inline-flex items-center gap-0.5 truncate max-w-[28%]">
                <span className={`${isLarge ? 'w-3 h-3' : 'w-[7px] h-[7px]'} rounded-[1.5px] inline-block shrink-0`} style={{ backgroundColor: showcaseAccent }} />
                <span className="truncate">{cv.personalDetails.phone}</span>
              </span>
            )}
            {cv.personalDetails.location && (
              <span className="inline-flex items-center gap-0.5 truncate max-w-[28%]">
                <span className={`${isLarge ? 'w-3 h-3' : 'w-[7px] h-[7px]'} rounded-[1.5px] inline-block shrink-0`} style={{ backgroundColor: showcaseAccent }} />
                <span className="truncate">{cv.personalDetails.location}</span>
              </span>
            )}
          </div>
        </div>

        {/* 2-Column Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <div
            className={`w-[34%] border-r border-slate-200/80 shrink-0 ${isLarge ? 'p-4 space-y-3' : 'p-2 space-y-1.5'}`}
            style={{ backgroundColor: asideBg }}
          >
            {showPhoto && (
              <div
                className={`${isLarge ? 'w-16 h-16 border-2' : 'w-9 h-9 border-[1.5px]'} rounded-full overflow-hidden mx-auto bg-white`}
                style={{ borderColor: isGold ? '#d6c39c' : '#cbd5e1' }}
              >
                <img src={photoSrc} alt={cv.personalDetails.name} className="w-full h-full object-cover object-top" />
              </div>
            )}

            <div>
              {renderMiniSectionHeading(
                ui.competencies,
                isGold ? EditorialSectionBadge.BarChart3 : EditorialSectionBadge.User
              )}
              <div className={isLarge ? 'space-y-1.5' : 'space-y-0.5'}>
                {(cv.competencies || []).slice(0, isLarge ? 5 : 4).map((c, idx) => {
                  const dots = Math.min(maxDots, c.level || (idx === 0 ? maxDots : maxDots - 1));
                  return (
                    <div key={c.id || idx} className="flex items-center justify-between gap-1">
                      <span className={`${isLarge ? 'text-[8.5px]' : 'text-[3.9px]'} text-slate-800 truncate font-medium`}>
                        {c.category}
                      </span>
                      <span className="flex items-center gap-[1.5px] shrink-0">
                        {Array.from({ length: maxDots }).map((_, dIdx) => (
                          <span
                            key={dIdx}
                            className={`${isLarge ? 'w-1.5 h-1.5' : 'w-[3px] h-[3px]'} rounded-full inline-block`}
                            style={{ backgroundColor: dIdx < dots ? showcaseAccent : '#d1d5db' }}
                          />
                        ))}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {(isGold || (cv.tools && cv.tools.length > 0)) && miniTools.length > 0 && (
              <div>
                {renderMiniSectionHeading('Ferramentas', EditorialSectionBadge.Settings)}
                <div className={`grid grid-cols-4 ${isLarge ? 'gap-1.5' : 'gap-1'}`}>
                  {miniTools.map((tool, tIdx) => (
                    <div key={tIdx} className="flex flex-col items-center">
                      {renderToolBadgeIcon(tool, isLarge ? 16 : 10)}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              {renderMiniSectionHeading(
                ui.langSkills,
                isGold ? EditorialSectionBadge.MessageSquare : EditorialSectionBadge.Globe
              )}
              <div className={isLarge ? 'space-y-1.5' : 'space-y-0.5'}>
                {(cv.languages || []).slice(0, 3).map((l, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <span className={`${isLarge ? 'text-[8.5px] w-12' : 'text-[3.9px] w-7'} text-slate-800 truncate font-medium`}>
                      {l.language}
                    </span>
                    <div className={`flex-1 ${isLarge ? 'h-1' : 'h-[2.5px]'} rounded-full bg-slate-200 overflow-hidden`}>
                      <div
                        className="h-full rounded-full"
                        style={{ width: idx === 0 ? '94%' : idx === 1 ? '78%' : '54%', backgroundColor: showcaseAccent }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {miniInterests.length > 0 && (
              <div>
                {renderMiniSectionHeading('Interesses', EditorialSectionBadge.Heart)}
                <div className={`grid ${miniInterests.length <= 4 ? 'grid-cols-4' : 'grid-cols-3'} gap-1`}>
                  {miniInterests.map((item, idx) => (
                    <div key={idx} className="flex flex-col items-center text-center">
                      {renderInterestIcon(item.iconKey || item.label, isLarge ? 'w-3 h-3 text-slate-800' : 'w-2 h-2 text-slate-800')}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className={`flex-1 bg-white min-w-0 ${isLarge ? 'p-5 space-y-3' : 'p-2.5 space-y-1.5'}`}>
            <div>
              {renderMiniSectionHeading(
                ui.stdSummary,
                isGold ? EditorialSectionBadge.Target : EditorialSectionBadge.User
              )}
              <p className={`${isLarge ? 'text-[9.5px] line-clamp-3 leading-relaxed' : 'text-[4.1px] line-clamp-3 leading-[1.35]'} text-slate-600`}>
                {cv.summary}
              </p>
            </div>

            {exp1 && (
              <div>
                {renderMiniSectionHeading(ui.stdExp, EditorialSectionBadge.Briefcase)}
                <div className={`border-l ${isGold ? 'border-dashed border-amber-300' : 'border-slate-300'} ${isLarge ? 'pl-3 space-y-2' : 'pl-2 space-y-1'} relative`}>
                  {[exp1, exp2].filter(Boolean).map((e) => (
                    <div key={e!.id} className="relative">
                      <span
                        className={`${isLarge ? 'w-2 h-2 -left-[16px]' : 'w-1.5 h-1.5 -left-[11px]'} rounded-full bg-white border flex items-center justify-center absolute top-0.5`}
                        style={{ borderColor: showcaseAccent }}
                      >
                        <span className="w-[2px] h-[2px] rounded-full" style={{ backgroundColor: showcaseAccent }} />
                      </span>
                      <div className="flex items-baseline justify-between gap-1">
                        <p className={`${isLarge ? 'text-[9.5px]' : 'text-[4.3px]'} font-extrabold uppercase text-slate-900 truncate`}>
                          {e!.role}
                        </p>
                        <span className={`${isLarge ? 'text-[8.5px]' : 'text-[3.7px]'} italic text-slate-500 shrink-0`}>{e!.period}</span>
                      </div>
                      <p className={`${isLarge ? 'text-[8.5px]' : 'text-[3.8px]'} italic text-slate-600 truncate`}>{e!.company}</p>
                      <p className={`${isLarge ? 'text-[8.5px] line-clamp-2' : 'text-[3.8px] line-clamp-1'} text-slate-600`}>• {e!.highlights[0]}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {miniProjects.length > 0 && (
              <div>
                {renderMiniSectionHeading('Projetos & Realizações', EditorialSectionBadge.Trophy)}
                <div className={isLarge ? 'space-y-1.5' : 'space-y-1'}>
                  {miniProjects.map((proj, idx) => (
                    <div key={proj.id || idx} className="flex items-center gap-1.5">
                      <span
                        className={`${isLarge ? 'w-5 h-5' : 'w-3.5 h-3.5'} ${isGold ? 'rounded-full bg-slate-950' : 'rounded-sm'} flex items-center justify-center shrink-0`}
                        style={{
                          backgroundColor: isGold ? '#111827' : showcaseAccent,
                          color: isGold ? showcaseAccent : '#ffffff'
                        }}
                      >
                        {renderProjectIcon(proj.iconKey, isLarge ? 'w-2.5 h-2.5' : 'w-2 h-2')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`${isLarge ? 'text-[8.5px]' : 'text-[4px]'} font-bold uppercase text-slate-900 truncate`}>
                          {proj.title}
                        </p>
                        {!isLarge && proj.description && (
                          <p className="text-[3.4px] text-slate-500 truncate">{proj.description}</p>
                        )}
                      </div>
                      {isGold && proj.metric && (
                        <span className={`${isLarge ? 'text-[8.5px]' : 'text-[4.1px]'} font-extrabold shrink-0`} style={{ color: showcaseAccent }}>
                          ↗ {proj.metric}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Quote Banner */}
        <div
          className={`${isLarge ? 'px-5 py-2 text-[9px]' : 'px-2.5 py-1 text-[4.1px]'} italic text-center truncate border-t ${
            isGold ? 'bg-[#18181b] text-zinc-100 border-zinc-900' : 'text-slate-700 border-slate-200'
          }`}
          style={!isGold ? { backgroundColor: asideBg } : undefined}
        >
          “{extras.quote}”
        </div>
      </div>
    );
  }

  if (profile.isEditorial) {
    const edHeaderBg = customHeader || accent || '#334155';
    const edContrast = getSurfaceContrastPalette(edHeaderBg);
    return (
      <div className="a4-paper-preserve w-full h-full bg-white text-slate-900 flex flex-col overflow-hidden select-none font-sans">
        <div
          className={`${isLarge ? 'px-8 py-6 gap-5' : 'px-3 py-2.5 gap-2'} flex items-center justify-between`}
          style={{ backgroundColor: edHeaderBg, color: edContrast.text }}
        >
          <div className="min-w-0 flex-1">
            <p className={`${isLarge ? 'text-[9px]' : 'text-[4px]'} uppercase tracking-widest font-semibold`} style={{ color: edContrast.subtleText }}>
              {style === 'marketing_professional' ? 'Growth & Brand Strategy' : 'Editorial Portfolio'}
            </p>
            <p className={`${isLarge ? 'text-xl mt-0.5' : 'text-[8px]'} font-black uppercase tracking-tight truncate`} style={{ color: edContrast.text }}>
              {cv.personalDetails.name}
            </p>
            <p className={`${isLarge ? 'text-xs mt-0.5' : 'text-[5px]'} font-medium truncate`} style={{ color: edContrast.mutedText }}>
              {cv.personalDetails.title}
            </p>
            <p className={`${isLarge ? 'text-[10px] mt-1.5' : 'text-[4.2px] mt-0.5'} font-mono truncate`} style={{ color: edContrast.subtleText }}>
              {cv.personalDetails.location} · {cv.personalDetails.email}
            </p>
          </div>
          {showPhoto && (
            <div className={`${isLarge ? 'w-16 h-16' : 'w-7 h-7'} rounded-lg overflow-hidden border-2 border-white/40 shrink-0`}>
              <img src={photoSrc} alt={cv.personalDetails.name} className="w-full h-full object-cover" />
            </div>
          )}
        </div>

        <div className={`flex-1 ${isLarge ? 'p-8 space-y-4' : 'p-3 space-y-1.5'} overflow-hidden`}>
          <div>
            <p className={`${isLarge ? 'text-[11px]' : 'text-[5px]'} font-bold uppercase tracking-wider border-b pb-0.5 mb-1`} style={{ color: accent, borderColor: customBar || '#e2e8f0' }}>
              {ui.stdSummary}
            </p>
            <p className={`${isLarge ? 'text-xs leading-relaxed' : 'text-[4.6px] leading-[1.35] line-clamp-3'} text-slate-700`}>
              {cv.summary}
            </p>
          </div>
          {exp1 && (
            <div>
              <p className={`${isLarge ? 'text-[11px]' : 'text-[5px]'} font-bold uppercase tracking-wider border-b pb-0.5 mb-1`} style={{ color: accent, borderColor: customBar || '#e2e8f0' }}>
                {ui.stdExp}
              </p>
              <div className={isLarge ? 'space-y-2.5' : 'space-y-1'}>
                {[exp1, exp2].filter(Boolean).map((exp) => (
                  <div key={exp!.id}>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className={`${isLarge ? 'text-xs' : 'text-[5px]'} font-bold text-slate-900 truncate`}>
                        {exp!.role} · <span className="font-normal text-slate-600">{exp!.company}</span>
                      </p>
                      <span className={`${isLarge ? 'text-[10px]' : 'text-[4.2px]'} font-mono text-slate-500 shrink-0`}>{exp!.period}</span>
                    </div>
                    <p className={`${isLarge ? 'text-[11px] mt-0.5' : 'text-[4.4px] line-clamp-2'} text-slate-600`}>• {exp!.highlights[0]}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {edu1 && (
            <div>
              <p className={`${isLarge ? 'text-[11px]' : 'text-[5px]'} font-bold uppercase tracking-wider border-b pb-0.5 mb-1`} style={{ color: accent, borderColor: customBar || '#e2e8f0' }}>
                {ui.stdEdu}
              </p>
              <p className={`${isLarge ? 'text-xs' : 'text-[4.8px]'} font-bold text-slate-900 truncate`}>{edu1.degree}</p>
              <p className={`${isLarge ? 'text-[11px]' : 'text-[4.4px]'} text-slate-600 truncate`}>{edu1.institution} · {edu1.period}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Linear / Classic / Harvard / ATS / Tech / Minimalist / Academic / Modern / Finance / Board / Product / Blueprint
  const isCenteredHeader = profile.isHarvard || profile.isAcademic || profile.isBoard;
  const isTech = profile.isTech;
  const isMinimalist = profile.isMinimalist;
  const isModern = profile.isModern;
  const isFinance = profile.isFinance;
  const isBoard = profile.isBoard;
  const isProduct = profile.isProduct;
  const isBlueprint = profile.isBlueprint;
  const isMonoAts = profile.isStrictMonoAts;
  const isDarkAccent = isMonoAts || isFinance || profile.isHarvard || profile.isAts;
  const headerContrast = customHeader ? getSurfaceContrastPalette(customHeader) : null;

  return (
    <div
      className={`a4-paper-preserve w-full h-full bg-white text-slate-900 flex flex-col overflow-hidden select-none ${
        isSerif ? 'font-serif' : 'font-sans'
      } ${isBoard || customBar ? 'border-t-4' : ''} ${isLarge ? 'p-8 sm:p-10 space-y-4' : 'p-3 space-y-1.5'}`}
      style={isBoard || customBar ? { borderTopColor: customBar || accent || '#1e3a8a' } : undefined}
    >
      {/* Header */}
      <div
        className={`flex items-start justify-between gap-3 ${
          isCenteredHeader ? 'text-center flex-col items-center' : ''
        } ${
          customHeader
            ? isLarge
              ? '-mx-8 sm:-mx-10 -mt-8 sm:-mt-10 px-8 sm:px-10 py-6 mb-2'
              : '-mx-3 -mt-3 px-3 py-2 mb-1'
            : isLarge
            ? 'pb-3 border-b-2'
            : 'pb-1.5 border-b'
        }`}
        style={
          customHeader && headerContrast
            ? { backgroundColor: customHeader, color: headerContrast.text }
            : { borderColor: customBar || (isMonoAts || isFinance ? '#0f172a' : accent) }
        }
      >
        <div className="min-w-0 flex-1">
          <p
            className={`${isLarge ? 'text-xl' : 'text-[8px]'} font-black uppercase tracking-tight truncate`}
            style={{ color: headerContrast ? headerContrast.text : isDarkAccent ? '#0f172a' : accent }}
          >
            {cv.personalDetails.name}
          </p>
          <p
            className={`${isLarge ? 'text-xs mt-0.5' : 'text-[5px]'} font-semibold truncate`}
            style={{ color: headerContrast ? headerContrast.mutedText : '#475569' }}
          >
            {cv.personalDetails.title}
          </p>
          <p
            className={`${isLarge ? 'text-[10px] mt-1' : 'text-[4.4px] mt-0.5'} font-mono truncate`}
            style={{ color: headerContrast ? headerContrast.subtleText : '#64748b' }}
          >
            {cv.personalDetails.location} · {cv.personalDetails.phone} · {cv.personalDetails.email}
          </p>
        </div>
        {showPhoto && !isCenteredHeader && (
          <div className={`${isLarge ? 'w-14 h-14' : 'w-6 h-6'} ${isProduct ? 'rounded-lg' : 'rounded-full'} overflow-hidden border border-slate-200 shrink-0`}>
            <img src={photoSrc} alt={cv.personalDetails.name} className="w-full h-full object-cover" />
          </div>
        )}
      </div>

      {/* Summary */}
      <div
        className={`${
          isModern
            ? `border-l-2 ${isLarge ? 'pl-3' : 'pl-1.5'}`
            : isProduct
            ? `bg-slate-50 border border-slate-200 rounded ${isLarge ? 'p-3' : 'p-1.5'}`
            : ''
        }`}
        style={isModern ? { borderColor: accent } : undefined}
      >
        <p
          className={`${isLarge ? 'text-[11px]' : 'text-[5px]'} font-bold uppercase tracking-wider mb-0.5`}
          style={{ color: isMonoAts || isFinance ? '#0f172a' : accent }}
        >
          {isBlueprint ? `01. ${ui.techSummary}` : isTech ? ui.techSummary : isMinimalist ? ui.minSummary : ui.stdSummary}
        </p>
        <p className={`${isLarge ? 'text-xs leading-relaxed' : 'text-[4.6px] leading-[1.35] line-clamp-3'} text-slate-700`}>
          {cv.summary}
        </p>
      </div>

      {/* Competencies */}
      {(comp1 || comp2) && (
        <div>
          <p
            className={`${isLarge ? 'text-[11px]' : 'text-[5px]'} font-bold uppercase tracking-wider border-b border-slate-200 pb-0.5 mb-1`}
            style={{ color: isMonoAts || isFinance ? '#0f172a' : accent }}
          >
            {isBlueprint ? `02. ${ui.techComp}` : isTech ? ui.techComp : isMinimalist ? ui.minComp : ui.stdComp}
          </p>
          <div className={isProduct || isBlueprint ? 'grid grid-cols-2 gap-1.5' : isLarge ? 'space-y-1 text-xs' : 'space-y-0.5 text-[4.5px]'}>
            {[comp1, comp2].filter(Boolean).map((c) => (
              <p
                key={c!.id}
                className={`text-slate-700 truncate ${
                  isProduct || isBlueprint
                    ? `bg-slate-50 border border-slate-200 rounded ${isLarge ? 'p-1.5 text-[10px]' : 'p-0.5 text-[4.2px]'}`
                    : ''
                }`}
              >
                <strong className="text-slate-900">{c!.category}:</strong> {c!.description}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Experience */}
      {exp1 && (
        <div>
          <p
            className={`${isLarge ? 'text-[11px]' : 'text-[5px]'} font-bold uppercase tracking-wider border-b border-slate-200 pb-0.5 mb-1`}
            style={{ color: isMonoAts ? '#0f172a' : accent }}
          >
            {isTech ? ui.techExp : isMinimalist ? ui.minExp : ui.stdExp}
          </p>
          <div className={isLarge ? 'space-y-2.5' : 'space-y-1'}>
            {[exp1, exp2].filter(Boolean).map((exp) => (
              <div key={exp!.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <p className={`${isLarge ? 'text-xs' : 'text-[5px]'} font-bold text-slate-900 truncate`}>
                    {exp!.company} — <span className="font-semibold text-slate-700">{exp!.role}</span>
                  </p>
                  <span className={`${isLarge ? 'text-[10px]' : 'text-[4.3px]'} font-mono text-slate-500 shrink-0`}>
                    {exp!.period}
                  </span>
                </div>
                <ul className={`${isLarge ? 'text-[11px] space-y-0.5 mt-1' : 'text-[4.5px] mt-0.5'} text-slate-700`}>
                  {(isLarge ? exp!.highlights.slice(0, 3) : exp!.highlights.slice(0, 2)).map((h, i) => (
                    <li key={i} className={isLarge ? '' : 'truncate'}>
                      • {h}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Education */}
      {edu1 && (
        <div className="pt-0.5">
          <p
            className={`${isLarge ? 'text-[11px]' : 'text-[5px]'} font-bold uppercase tracking-wider border-b border-slate-200 pb-0.5 mb-1`}
            style={{ color: isMonoAts ? '#0f172a' : accent }}
          >
            {isTech ? ui.techEdu : isMinimalist ? ui.minEdu : ui.stdEdu}
          </p>
          <div className="flex items-baseline justify-between gap-2">
            <p className={`${isLarge ? 'text-xs' : 'text-[4.8px]'} font-bold text-slate-900 truncate`}>{edu1.degree}</p>
            <span className={`${isLarge ? 'text-[10px]' : 'text-[4.2px]'} font-mono text-slate-500 shrink-0`}>{edu1.period}</span>
          </div>
          <p className={`${isLarge ? 'text-[11px]' : 'text-[4.5px]'} text-slate-600 truncate`}>{edu1.institution}</p>
        </div>
      )}
    </div>
  );
};
