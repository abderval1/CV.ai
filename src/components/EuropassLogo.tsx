import React from 'react';

interface EuropassLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  inverse?: boolean;
  showCurriculumVitae?: boolean;
  subtitle?: string;
  accentColor?: string;
  className?: string;
}

// 12 stars arranged in a circle (radius 8, centered at 18, 12 on a 36x24 viewBox)
const EU_STAR_ANGLES = Array.from({ length: 12 }, (_, i) => (i * 30 - 90) * (Math.PI / 180));

function buildStarPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i * 36 - 90) * (Math.PI / 180);
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

const SIZE_CONFIG = {
  xs: {
    flagW: 12,
    flagH: 8,
    textClass: 'text-[7.5px]',
    subClass: 'text-[4px]',
    gapClass: 'gap-1'
  },
  sm: {
    flagW: 24,
    flagH: 16,
    textClass: 'text-[14px]',
    subClass: 'text-[8px]',
    gapClass: 'gap-1.5'
  },
  md: {
    flagW: 36,
    flagH: 24,
    textClass: 'text-[21px]',
    subClass: 'text-[10px]',
    gapClass: 'gap-2'
  },
  lg: {
    flagW: 42,
    flagH: 28,
    textClass: 'text-[25px]',
    subClass: 'text-[11px]',
    gapClass: 'gap-2.5'
  }
} as const;

export const EuropassLogo: React.FC<EuropassLogoProps> = ({
  size = 'md',
  inverse = false,
  showCurriculumVitae = false,
  subtitle = 'Curriculum vitae',
  accentColor,
  className = ''
}) => {
  const cfg = SIZE_CONFIG[size];
  const wordColor = inverse ? '#ffffff' : accentColor || '#5C2D91';
  const subColor = inverse ? 'rgba(255,255,255,0.85)' : '#475569';

  return (
    <div className={`inline-flex items-center ${cfg.gapClass} select-none ${className}`}>
      {/* Official European Union 12-star Flag */}
      <svg
        width={cfg.flagW}
        height={cfg.flagH}
        viewBox="0 0 36 24"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        style={inverse ? { outline: '1px solid rgba(255,255,255,0.45)' } : undefined}
        aria-label="European Union Flag"
      >
        <rect width="36" height="24" fill="#003399" />
        {EU_STAR_ANGLES.map((angle, idx) => {
          const cx = 18 + 8 * Math.cos(angle);
          const cy = 12 + 8 * Math.sin(angle);
          return <polygon key={idx} points={buildStarPoints(cx, cy, 1.55, 0.62)} fill="#FFCC00" />;
        })}
      </svg>

      {/* Official lowercase purple Europass wordmark */}
      <div className="flex flex-col leading-none">
        <span
          className={`${cfg.textClass} font-semibold lowercase tracking-[-0.02em] leading-none`}
          style={{ color: wordColor, fontFamily: "'Plus Jakarta Sans', 'Inter', Arial, sans-serif" }}
        >
          europass
        </span>
        {showCurriculumVitae && (
          <span
            className={`${cfg.subClass} font-semibold tracking-wide mt-0.5 leading-none`}
            style={{ color: subColor }}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
