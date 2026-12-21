import React, { useEffect, useState } from 'react';
import { EnemyKind, UpgradeDef } from '../game/types';

/* ── Corner Thorn Flourish (Hand-drawn Gothic SVG) ── */
const ThornCornerSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Outer swept thorn spine */}
    <path
      d="M3 56 C3 34, 6 19, 14 12 C21 5, 36 3, 56 3"
      stroke="#8C6D46"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    {/* Inner antique gold filigree */}
    <path
      d="M9 48 C9 30, 12 20, 18 14 C23 9, 34 8, 48 8"
      stroke="#C8A878"
      strokeOpacity="0.65"
      strokeWidth="1"
      strokeLinecap="round"
    />
    {/* Gothic corner spearhead */}
    <path
      d="M2 2 L19 7 L11 11 L7 19 Z"
      fill="#181216"
      stroke="#C8A878"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <path d="M4.5 4.5 L11 11" stroke="#E5C58E" strokeWidth="0.9" strokeOpacity="0.8" />
    {/* Demon thorn barbs along top */}
    <path
      d="M24 5 L29 1 L31 6"
      fill="#141013"
      stroke="#8C6D46"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <path
      d="M38 4 L43 1 L44 6"
      fill="#141013"
      stroke="#8C6D46"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    {/* Demon thorn barbs along left */}
    <path
      d="M5 24 L1 29 L6 31"
      fill="#141013"
      stroke="#8C6D46"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <path
      d="M4 38 L1 43 L6 44"
      fill="#141013"
      stroke="#8C6D46"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    {/* Inner curled vine accent */}
    <path
      d="M15 15 C19 20, 22 21, 25 18 C27 16, 26 12, 23 13"
      stroke="#8C6D46"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path
      d="M15 15 C20 19, 21 22, 18 25 C16 27, 12 26, 13 23"
      stroke="#8C6D46"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    {/* Rivet gem */}
    <circle cx="11" cy="11" r="2.2" fill="#E62E2E" stroke="#FDE68A" strokeWidth="0.7" />
  </svg>
);

/* ── Gothic Panel Container ── */
export interface GothicPanelProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  cornerSize?: 'sm' | 'md' | 'lg';
  accent?: 'bronze' | 'blood' | 'shadow' | 'flame';
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}

const ACCENT_BORDER: Record<NonNullable<GothicPanelProps['accent']>, string> = {
  bronze: 'border-[#8C6D46]/90 shadow-[inset_0_0_52px_rgba(0,0,0,0.88),0_18px_48px_rgba(0,0,0,0.8)]',
  blood: 'border-[#8C3B3B]/95 shadow-[inset_0_0_52px_rgba(40,6,10,0.9),0_18px_52px_rgba(0,0,0,0.85),0_0_24px_rgba(230,46,46,0.16)]',
  shadow: 'border-[#6E4D8C]/95 shadow-[inset_0_0_52px_rgba(16,8,28,0.9),0_18px_52px_rgba(0,0,0,0.85),0_0_24px_rgba(157,78,221,0.16)]',
  flame: 'border-[#B86E2E]/95 shadow-[inset_0_0_56px_rgba(32,12,4,0.88),0_18px_54px_rgba(0,0,0,0.86),0_0_26px_rgba(255,84,0,0.2)]',
};

export const GothicPanel: React.FC<GothicPanelProps> = ({
  children,
  className = '',
  innerClassName = '',
  cornerSize = 'md',
  accent = 'bronze',
  onClick,
}) => {
  const cSize = cornerSize === 'sm' ? 'w-9 h-9' : cornerSize === 'lg' ? 'w-14 h-14' : 'w-11 h-11';
  const offset = cornerSize === 'sm' ? '-top-1 -left-1' : '-top-1.5 -left-1.5';
  const offsetR = cornerSize === 'sm' ? '-top-1 -right-1' : '-top-1.5 -right-1.5';
  const offsetBL = cornerSize === 'sm' ? '-bottom-1 -left-1' : '-bottom-1.5 -left-1.5';
  const offsetBR = cornerSize === 'sm' ? '-bottom-1 -right-1' : '-bottom-1.5 -right-1.5';

  return (
    <div
      onClick={onClick}
      className={`relative gothic-panel-bg rounded-[3px] border ${ACCENT_BORDER[accent]} ${className}`}
    >
      {/* Secondary inner antique bronze hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[4px] rounded-[2px] border border-[#8C6D46]/55 shadow-[inset_0_0_22px_rgba(0,0,0,0.75)]"
      />
      {/* Four hand-drawn demon-thorn corner flourishes */}
      <ThornCornerSvg className={`absolute ${offset} ${cSize} z-20`} />
      <ThornCornerSvg className={`absolute ${offsetR} ${cSize} z-20 -scale-x-100`} />
      <ThornCornerSvg className={`absolute ${offsetBL} ${cSize} z-20 -scale-y-100`} />
      <ThornCornerSvg className={`absolute ${offsetBR} ${cSize} z-20 -scale-x-100 -scale-y-100`} />

      <div className={`relative z-10 ${innerClassName}`}>{children}</div>
    </div>
  );
};

/* ── Gothic Metallic Serif Heading ── */
export const GothicHeading: React.FC<{
  children: React.ReactNode;
  as?: 'h1' | 'h2' | 'h3' | 'h4';
  className?: string;
  divider?: boolean;
}> = ({ children, as = 'h2', className = '', divider = false }) => {
  const Tag = as;
  return (
    <div className={divider ? 'flex flex-col items-center gap-2' : ''}>
      <Tag className={`gothic-title font-serif font-bold tracking-[0.06em] ${className}`}>
        {children}
      </Tag>
      {divider && (
        <div className="flex items-center justify-center gap-2 w-full max-w-[280px]" aria-hidden="true">
          <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#8C6D46]/80 to-[#C8A878]" />
          <svg viewBox="0 0 24 12" className="w-6 h-3 text-[#C8A878]" fill="currentColor">
            <path d="M12 0 L15 6 L12 12 L9 6 Z" />
            <circle cx="3" cy="6" r="1.4" opacity="0.7" />
            <circle cx="21" cy="6" r="1.4" opacity="0.7" />
          </svg>
          <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#8C6D46]/80 to-[#C8A878]" />
        </div>
      )}
    </div>
  );
};

/* ── Anvil Spark Burst Particles ── */
const SPARK_ANGLES = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2 + (i % 2 === 0 ? 0.14 : -0.1);
  const dist = 28 + (i % 3) * 18;
  return {
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist - 10)}px`,
    size: i % 3 === 0 ? 5 : 3.5,
    delay: `${(i % 4) * 20}ms`,
    color: i % 3 === 0 ? '#FEF08A' : i % 2 === 0 ? '#FF8A2B' : '#FF5400',
  };
});

export const SparkBurst: React.FC<{ burstKey: number; className?: string }> = ({
  burstKey,
  className = '',
}) => {
  const [visibleKey, setVisibleKey] = useState(0);

  useEffect(() => {
    if (burstKey <= 0) return;
    setVisibleKey(burstKey);
    const t = window.setTimeout(() => setVisibleKey(0), 560);
    return () => window.clearTimeout(t);
  }, [burstKey]);

  if (visibleKey === 0) return null;

  return (
    <span
      key={visibleKey}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-30 ${className}`}
    >
      {/* Hot anvil flash ring */}
      <span className="gothic-spark-ring absolute w-8 h-8 rounded-full border-2 border-[#FEF08A]/90" />
      {SPARK_ANGLES.map((sp, i) => (
        <span
          key={i}
          className="gothic-spark-particle absolute rounded-[1px]"
          style={
            {
              width: `${sp.size}px`,
              height: `${sp.size}px`,
              backgroundColor: sp.color,
              boxShadow: `0 0 8px ${sp.color}`,
              animationDelay: sp.delay,
              '--spark-tx': sp.tx,
              '--spark-ty': sp.ty,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
};

/* ── Heavy Forged Iron Button ── */
export interface GothicButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'iron' | 'blood' | 'gold' | 'ghost';
  sparkOnClick?: boolean;
}

export const GothicButton: React.FC<GothicButtonProps> = ({
  variant = 'iron',
  sparkOnClick = false,
  onClick,
  className = '',
  children,
  ...rest
}) => {
  const [burstKey, setBurstKey] = useState(0);

  const variantCls =
    variant === 'blood'
      ? 'gothic-iron-btn gothic-iron-btn-blood'
      : variant === 'gold'
      ? 'gothic-iron-btn gothic-iron-btn-gold'
      : variant === 'ghost'
      ? 'bg-[#120e12]/70 hover:bg-[#1e171c]/90 text-[#d6ccb8] border border-[#8C6D46]/45 hover:border-[#C8A878]/80 rounded-[3px] transition-all duration-150 cursor-pointer'
      : 'gothic-iron-btn';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (sparkOnClick && !rest.disabled) {
      setBurstKey((k) => k + 1);
    }
    onClick?.(e);
  };

  return (
    <button
      {...rest}
      onClick={handleClick}
      className={`relative inline-flex items-center justify-center whitespace-nowrap select-none ${variantCls} ${className}`}
    >
      {children}
      {sparkOnClick && <SparkBurst burstKey={burstKey} />}
    </button>
  );
};

/* ── Tarot School Detection & Inline SVG Emblems ── */
export type TarotSchool = 'blood' | 'shadow' | 'demon' | 'fire' | 'ice' | 'lightning' | 'oath';

export function resolveTarotSchool(opt: Pick<UpgradeDef, 'id' | 'element' | 'category' | 'tags'>): TarotSchool {
  if (opt.element === 'blood' || opt.tags?.includes('blood') || opt.id.startsWith('BLD_')) return 'blood';
  if (opt.element === 'shadow' || opt.tags?.includes('shadow') || opt.id.startsWith('SHD_')) return 'shadow';
  if (
    opt.category === 'curse' ||
    opt.tags?.includes('curse') ||
    opt.id.startsWith('DMN_') ||
    opt.id.includes('demon')
  ) {
    return 'demon';
  }
  if (opt.element === 'fire' || opt.tags?.includes('fire')) return 'fire';
  if (opt.element === 'ice' || opt.tags?.includes('ice')) return 'ice';
  if (opt.element === 'lightning' || opt.tags?.includes('lightning')) return 'lightning';
  return 'oath';
}

export const TAROT_SCHOOL_META: Record<
  TarotSchool,
  { label: string; color: string; glow: string; bgRadial: string }
> = {
  blood: {
    label: '鲜血',
    color: '#E62E2E',
    glow: 'rgba(230,46,46,0.42)',
    bgRadial: 'radial-gradient(circle at 50% 35%, rgba(230,46,46,0.22), rgba(20,11,14,0.96) 72%)',
  },
  shadow: {
    label: '暗影',
    color: '#9D4EDD',
    glow: 'rgba(157,78,221,0.42)',
    bgRadial: 'radial-gradient(circle at 50% 35%, rgba(157,78,221,0.22), rgba(14,11,22,0.96) 72%)',
  },
  demon: {
    label: '魔魂',
    color: '#FF5400',
    glow: 'rgba(255,84,0,0.46)',
    bgRadial: 'radial-gradient(circle at 50% 35%, rgba(255,84,0,0.24), rgba(24,11,9,0.96) 72%)',
  },
  fire: {
    label: '烈焰',
    color: '#FF6B2B',
    glow: 'rgba(255,107,43,0.4)',
    bgRadial: 'radial-gradient(circle at 50% 35%, rgba(255,107,43,0.2), rgba(22,12,10,0.96) 72%)',
  },
  ice: {
    label: '冰霜',
    color: '#38BDF8',
    glow: 'rgba(56,189,248,0.4)',
    bgRadial: 'radial-gradient(circle at 50% 35%, rgba(56,189,248,0.18), rgba(10,16,24,0.96) 72%)',
  },
  lightning: {
    label: '雷霆',
    color: '#FACC15',
    glow: 'rgba(250,204,21,0.38)',
    bgRadial: 'radial-gradient(circle at 50% 35%, rgba(250,204,21,0.16), rgba(20,17,10,0.96) 72%)',
  },
  oath: {
    label: '铁誓',
    color: '#C8A878',
    glow: 'rgba(200,168,120,0.36)',
    bgRadial: 'radial-gradient(circle at 50% 35%, rgba(200,168,120,0.16), rgba(18,15,14,0.96) 72%)',
  },
};

export const TarotSchoolEmblem: React.FC<{ school: TarotSchool; className?: string }> = ({
  school,
  className = 'w-16 h-16',
}) => {
  const color = TAROT_SCHOOL_META[school].color;
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      {/* Ornate Tarot inner ring */}
      <circle cx="40" cy="40" r="35" stroke={color} strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx="40" cy="40" r="29" stroke="#C8A878" strokeOpacity="0.4" strokeWidth="0.9" />

      {school === 'blood' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Crossed dripping twin blades (滴血双刃) */}
          <path d="M19 61 L54 16 L60 19 L27 63 Z" fill="#2A0B11" stroke="#E5C58E" strokeWidth="1.5" />
          <path d="M61 61 L26 16 L20 19 L53 63 Z" fill="#3B0D14" stroke={color} strokeWidth="1.6" />
          {/* Twin crossguards */}
          <path d="M22 47 L35 58" stroke="#C8A878" strokeWidth="3.2" />
          <path d="M58 47 L45 58" stroke="#C8A878" strokeWidth="3.2" />
          {/* Crimson edge gleams */}
          <path d="M29 22 L53 52" stroke="#FF758F" strokeWidth="1.1" strokeOpacity="0.85" />
          <path d="M51 22 L27 52" stroke="#FCA5A5" strokeWidth="1.1" strokeOpacity="0.85" />
          {/* Center blood diamond sigil */}
          <path d="M40 31 L46 40 L40 49 L34 40 Z" fill={color} stroke="#FDE68A" strokeWidth="1" />
          {/* Falling blood droplets */}
          <path d="M21 63 C19 67, 19 71, 21 72 C23 71, 23 67, 21 63 Z" fill={color} />
          <path d="M59 63 C57 67, 57 71, 59 72 C61 71, 61 67, 59 63 Z" fill={color} />
          <path d="M40 54 C37.5 60, 37.5 65, 40 67 C42.5 65, 42.5 60, 40 54 Z" fill="#FF1E42" />
        </g>
      )}

      {school === 'shadow' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Crescent moon */}
          <path
            d="M46 15 C27 16, 15 32, 20 50 C25 65, 44 71, 59 61 C45 64, 31 56, 29 41 C27 29, 35 19, 46 15 Z"
            fill="#241236"
            stroke={color}
            strokeWidth="2"
          />
          {/* Shadow dagger cutting across moon */}
          <path d="M26 56 L58 20 L55 32 L32 58 Z" fill="#150C1F" stroke="#E9D5FF" strokeWidth="1.4" />
          <path d="M47 26 L61 40" stroke="#C8A878" strokeWidth="2.2" />
          <path d="M57 22 L66 14" stroke="#9D4EDD" strokeWidth="2.2" />
          <circle cx="53" cy="52" r="2.2" fill="#E9D5FF" />
          <path d="M36 22 L38 26 L42 28 L38 30 L36 34 L34 30 L30 28 L34 26 Z" fill="#D8B4FE" />
        </g>
      )}

      {school === 'demon' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Curved ram horns */}
          <path
            d="M27 31 C16 26, 10 16, 17 11 C23 7, 29 14, 24 22"
            stroke={color}
            strokeWidth="3.2"
            fill="none"
          />
          <path
            d="M53 31 C64 26, 70 16, 63 11 C57 7, 51 14, 56 22"
            stroke={color}
            strokeWidth="3.2"
            fill="none"
          />
          {/* Demon skull */}
          <path
            d="M26 30 C26 20, 54 20, 54 30 L56 44 L48 54 L46 65 L40 61 L34 65 L32 54 L24 44 Z"
            fill="#1D1111"
            stroke="#C8A878"
            strokeWidth="1.8"
          />
          {/* Burning eyes */}
          <path d="M30 37 L38 41 L32 45 Z" fill={color} />
          <path d="M50 37 L42 41 L48 45 Z" fill={color} />
          {/* Crown rune */}
          <path d="M40 25 L43 32 L40 36 L37 32 Z" fill="#FDE047" stroke={color} strokeWidth="0.9" />
          <path d="M36 53 V59 M40 53 V58 M44 53 V59" stroke="#C8A878" strokeWidth="1.2" />
        </g>
      )}

      {school === 'fire' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M40 12 C44 24, 58 29, 58 46 C58 58, 50 66, 40 66 C30 66, 22 58, 22 46 C22 36, 28 31, 31 24 C32 30, 35 33, 35 33 C33 23, 38 17, 40 12 Z"
            fill="#3B1108"
            stroke={color}
            strokeWidth="2"
          />
          <path
            d="M40 31 C45 39, 49 44, 49 51 C49 57, 45 61, 40 61 C35 61, 31 57, 31 51 C31 44, 36 40, 40 31 Z"
            fill="#FF8A2B"
            stroke="#FEF08A"
            strokeWidth="1.2"
          />
        </g>
      )}

      {school === 'ice' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M40 11 L47 32 L68 40 L47 48 L40 69 L33 48 L12 40 L33 32 Z" fill="#0F2233" stroke={color} strokeWidth="2" />
          <path d="M40 20 L44 36 L60 40 L44 44 L40 60 L36 44 L20 40 L36 36 Z" fill="#7DD3FC" fillOpacity="0.4" stroke="#E0F2FE" strokeWidth="1.1" />
        </g>
      )}

      {school === 'lightning' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M46 12 L22 44 H39 L33 68 L58 34 H41 Z" fill="#2B220B" stroke={color} strokeWidth="2.2" />
          <path d="M44 21 L30 41 H41 L37 58" stroke="#FEF9C3" strokeWidth="1.2" />
        </g>
      )}

      {school === 'oath' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M21 59 L56 20 M59 59 L24 20" stroke="#C8A878" strokeWidth="2.6" />
          <path d="M28 19 L52 19 L49 48 L40 62 L31 48 Z" fill="#1C1614" stroke="#C8A878" strokeWidth="1.8" />
          <path d="M40 24 L44 38 L40 53 L36 38 Z" fill="#8C6D46" stroke="#FDE68A" strokeWidth="1" />
        </g>
      )}
    </svg>
  );
};

/* ── Wax Seal Stamp (Bestiary Kills & Achievement Completion) ── */
export const WaxSeal: React.FC<{
  label: string;
  sublabel?: string;
  tone?: 'crimson' | 'gold' | 'ashen';
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ label, sublabel, tone = 'crimson', className = '', size = 'md' }) => {
  const palette =
    tone === 'gold'
      ? { outer: '#7C5314', inner: '#B78428', ring: '#FDE68A', text: '#FFFBEB' }
      : tone === 'ashen'
      ? { outer: '#2B2428', inner: '#3D353A', ring: '#8C6D46', text: '#C7BFB4' }
      : { outer: '#5B0B14', inner: '#8F1622', ring: '#F29A8E', text: '#FFF1F2' };

  const dim = size === 'sm' ? 'w-14 h-14' : size === 'lg' ? 'w-24 h-24' : 'w-20 h-20';
  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 select-none ${dim} ${className}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]" aria-hidden="true">
        {/* Hand-pressed irregular wax blob */}
        <path
          d="M50 5 C61 4, 70 10, 77 15 C84 20, 93 29, 93 40 C94 50, 96 60, 89 70 C82 80, 76 90, 64 92 C52 94, 42 96, 31 90 C20 84, 10 77, 8 64 C5 52, 4 38, 12 27 C20 16, 36 6, 50 5 Z"
          fill={palette.outer}
          stroke="#14090B"
          strokeWidth="2.5"
        />
        <circle cx="50" cy="50" r="34" fill={palette.inner} stroke={palette.ring} strokeWidth="1.5" strokeOpacity="0.65" />
        <circle cx="50" cy="50" r="29" fill="none" stroke={palette.ring} strokeWidth="0.9" strokeDasharray="3 2.5" strokeOpacity="0.55" />
      </svg>
      <div className="relative z-10 flex flex-col items-center justify-center text-center leading-none -rotate-6 px-1">
        <span
          className={`font-serif font-bold tracking-wider ${
            size === 'sm' ? 'text-[10px]' : size === 'lg' ? 'text-sm' : 'text-xs'
          }`}
          style={{ color: palette.text, textShadow: '0 1px 2px rgba(0,0,0,0.85)' }}
        >
          {label}
        </span>
        {sublabel && (
          <span
            className={`font-mono-num mt-0.5 ${size === 'sm' ? 'text-[8px]' : 'text-[10px]'}`}
            style={{ color: palette.ring }}
          >
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
};

/* ── Hand-Drawn Ink Monster Silhouette / Line Art (All 8 EnemyKinds) ── */
export const MonsterInkArt: React.FC<{ kind: EnemyKind; accent?: string; className?: string }> = ({
  kind,
  accent = '#E62E2E',
  className = 'w-44 h-44',
}) => {
  const ink = '#191314';
  const stroke = '#2A1D19';
  return (
    <svg viewBox="0 0 180 180" fill="none" className={className} aria-hidden="true">
      {/* Subtle crosshatch alchemy circle behind monster */}
      <circle cx="90" cy="94" r="64" stroke="#4D3A2A" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="5 4" />
      <circle cx="90" cy="94" r="52" stroke={accent} strokeOpacity="0.28" strokeWidth="1" />
      <path d="M22 152 H158" stroke="#3E2D20" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.6" />

      {kind === 'skeleton' && (
        <g stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M72 48 C72 28, 108 28, 108 48 L104 66 H76 Z" fill="#2A2322" />
          <circle cx="82" cy="49" r="5" fill={accent} />
          <circle cx="98" cy="49" r="5" fill={accent} />
          <path d="M84 66 V72 M90 66 V72 M96 66 V72" stroke="#D8CCB8" strokeWidth="1.8" />
          {/* Ribcage */}
          <path d="M68 78 L112 78 L106 116 H74 Z" fill={ink} />
          <path d="M74 86 H106 M75 95 H105 M76 104 H104" stroke="#C8B89E" strokeWidth="2" />
          {/* Round shield */}
          <circle cx="52" cy="108" r="24" fill="#241C1B" stroke="#8C6D46" strokeWidth="3" />
          <circle cx="52" cy="108" r="8" fill="#5A452C" />
          {/* Rusty sword */}
          <path d="M116 104 L142 36 L146 42 L123 108 Z" fill="#322B2B" stroke="#D6CCB8" strokeWidth="1.6" />
          <path d="M110 100 L132 108" stroke="#8C6D46" strokeWidth="4" />
          {/* Legs */}
          <path d="M80 116 L76 150 M100 116 L104 150" stroke={ink} strokeWidth="8" />
        </g>
      )}

      {kind === 'archer' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          {/* Hooded demon cloak */}
          <path d="M90 22 L124 62 L134 150 H48 L60 62 Z" fill={ink} />
          <path d="M70 50 C76 36, 104 36, 110 50 L102 68 H78 Z" fill="#2B1B20" />
          <path d="M80 52 L87 56 L80 58 Z M100 52 L93 56 L100 58 Z" fill={accent} stroke="none" />
          {/* Quiver */}
          <path d="M58 58 L46 28 L56 26 L68 56 Z" fill="#3E251E" stroke="#8C6D46" strokeWidth="1.8" />
          {/* Curved bow */}
          <path d="M116 32 C152 60, 152 114, 116 142" stroke="#8C6D46" strokeWidth="4.5" fill="none" />
          <line x1="116" y1="32" x2="116" y2="142" stroke="#D8CCB8" strokeWidth="1.4" />
          {/* Drawn crimson arrow */}
          <line x1="78" y1="88" x2="152" y2="88" stroke={accent} strokeWidth="3" />
          <path d="M158 88 L145 81 L148 88 L145 95 Z" fill={accent} stroke="none" />
        </g>
      )}

      {kind === 'butcher' && (
        <g stroke={stroke} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">
          {/* Massive hulking torso */}
          <path d="M44 150 L50 66 C58 34, 122 34, 130 66 L136 150 Z" fill={ink} />
          {/* Iron helmet & glowing visor */}
          <path d="M70 40 C74 20, 106 20, 110 40 L114 60 H66 Z" fill="#2A2022" stroke="#8C6D46" strokeWidth="2" />
          <path d="M74 48 H106" stroke={accent} strokeWidth="4" />
          {/* Spiked shoulder pauldron */}
          <path d="M42 74 L68 62 L64 92 L38 92 Z" fill="#2E2022" stroke="#8C6D46" strokeWidth="2" />
          <path d="M46 66 L36 48 L56 62" fill="#2E2022" stroke="#C8A878" strokeWidth="1.6" />
          {/* Huge cleaver */}
          <path d="M126 98 L158 34 L168 58 L140 112 Z" fill="#322325" stroke="#D6CCB8" strokeWidth="2" />
          <path d="M156 54 C156 66, 152 72, 146 76" stroke={accent} strokeWidth="3" />
          {/* Apron cross-straps */}
          <path d="M68 78 L112 132 M112 78 L68 132" stroke="#6B2127" strokeWidth="4" />
        </g>
      )}

      {kind === 'priest' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          {/* Tall dark mitre hat */}
          <path d="M90 12 L108 46 H72 Z" fill="#23162D" stroke="#9D4EDD" strokeWidth="2" />
          <path d="M90 22 V42 M83 32 H97" stroke="#C8A878" strokeWidth="2" />
          {/* Robed silhouette */}
          <path d="M62 56 H118 L132 150 H48 Z" fill={ink} />
          <path d="M78 58 C82 48, 98 48, 102 58 L98 76 H82 Z" fill="#291A30" />
          <circle cx="85" cy="61" r="2.8" fill={accent} stroke="none" />
          <circle cx="95" cy="61" r="2.8" fill={accent} stroke="none" />
          {/* Runic staff */}
          <line x1="132" y1="34" x2="132" y2="150" stroke="#8C6D46" strokeWidth="4" />
          <circle cx="132" cy="34" r="11" fill="#2E1042" stroke="#9D4EDD" strokeWidth="2.5" />
          <circle cx="132" cy="34" r="4" fill="#FDE047" stroke="none" />
          {/* Floating ritual sigil */}
          <path d="M36 90 L46 78 L56 90 L46 102 Z" stroke="#9D4EDD" strokeWidth="2" fill="#221030" />
        </g>
      )}

      {kind === 'bomber_bug' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          {/* Insectoid legs */}
          <path d="M58 106 L30 92 L24 128 M56 122 L32 130 L34 150" stroke={ink} strokeWidth="5" fill="none" />
          <path d="M122 106 L150 92 L156 128 M124 122 L148 130 L146 150" stroke={ink} strokeWidth="5" fill="none" />
          {/* Exploding glowing abdomen */}
          <ellipse cx="90" cy="84" rx="44" ry="38" fill="#29120B" stroke="#8C6D46" strokeWidth="2.5" />
          <ellipse cx="90" cy="84" rx="28" ry="24" fill={accent} fillOpacity="0.8" />
          <path d="M74 66 Q90 82 106 66 M68 96 Q90 84 112 96" stroke="#FEF08A" strokeWidth="2.5" />
          {/* Head & mandibles */}
          <path d="M72 118 L90 144 L108 118 Z" fill={ink} />
          <path d="M76 130 L64 148 M104 130 L116 148" stroke="#C8A878" strokeWidth="3.5" />
        </g>
      )}

      {kind === 'iron_shield' && (
        <g stroke={stroke} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
          {/* Towering knight */}
          <path d="M72 34 H116 L124 150 H66 Z" fill={ink} />
          <path d="M80 28 C86 18, 106 18, 112 28 L114 48 H78 Z" fill="#2E292B" stroke="#8C6D46" strokeWidth="2" />
          <path d="M86 38 H108" stroke={accent} strokeWidth="3" />
          {/* Massive tower shield */}
          <path d="M28 42 H88 V126 L58 154 L28 126 Z" fill="#232024" stroke="#C8A878" strokeWidth="3.5" />
          <path d="M38 52 H78 V118 L58 138 L38 118 Z" stroke="#8C6D46" strokeWidth="1.5" fill="#171418" />
          <path d="M58 58 V126 M42 84 H74" stroke="#C8A878" strokeWidth="3" />
          {/* Flanged mace */}
          <line x1="126" y1="68" x2="146" y2="128" stroke="#8C6D46" strokeWidth="4" />
          <path d="M126 50 L134 62 L144 58 L138 72 L124 74 L118 60 Z" fill="#3B3236" stroke="#D6CCB8" strokeWidth="1.8" />
        </g>
      )}

      {kind === 'boss_paladin' && (
        <g stroke={stroke} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
          {/* Demon wings */}
          <path d="M76 74 L20 34 L34 78 L16 96 L56 104 L74 120 Z" fill="#2B0E14" stroke={accent} strokeWidth="2" />
          <path d="M104 74 L160 34 L146 78 L164 96 L124 104 L106 120 Z" fill="#2B0E14" stroke={accent} strokeWidth="2" />
          {/* Fallen Captain armored body */}
          <path d="M62 56 H118 L128 152 H52 Z" fill={ink} stroke="#8C6D46" strokeWidth="2" />
          {/* Horned crown helm */}
          <path d="M74 36 C74 20, 106 20, 106 36 L108 56 H72 Z" fill="#261A1D" stroke="#C8A878" strokeWidth="2" />
          <path d="M76 28 L64 10 L82 22 M104 28 L116 10 L98 22" stroke="#C8A878" strokeWidth="2.5" />
          <path d="M80 42 H100" stroke="#FF5400" strokeWidth="4" />
          {/* Greatblade */}
          <path d="M90 144 L90 54" stroke="#E5C58E" strokeWidth="5" />
          <path d="M84 62 L90 42 L96 62" fill="#E5C58E" />
          <path d="M68 124 H112" stroke="#C8A878" strokeWidth="5" />
        </g>
      )}

      {kind === 'boss_wolf_king' && (
        <g stroke={stroke} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
          {/* Huge feral mane */}
          <path
            d="M32 146 L26 92 L48 64 L54 28 L76 52 L94 40 L108 52 L130 26 L136 66 L154 96 L146 146 Z"
            fill={ink}
            stroke="#59475E"
            strokeWidth="2"
          />
          {/* Inner wolf snout */}
          <path d="M56 84 L90 128 L124 84 L112 64 H68 Z" fill="#26202B" stroke="#9D4EDD" strokeWidth="2" />
          {/* Glowing feral eyes */}
          <path d="M68 78 L84 86 L70 90 Z M112 78 L96 86 L110 90 Z" fill="#FF5400" stroke="none" />
          {/* Jagged fangs */}
          <path d="M76 112 L82 126 L88 112 M92 112 L98 126 L104 112" fill="#EFE6D5" stroke="#140E12" strokeWidth="1.2" />
          {/* Spectral moon aura */}
          <circle cx="90" cy="70" r="56" stroke="#9D4EDD" strokeOpacity="0.3" strokeWidth="1.5" strokeDasharray="6 4" />
        </g>
      )}
    </svg>
  );
};

/* ── Heavy Leather & Parchment Open Grimoire Spread ── */
export const GrimoireSpread: React.FC<{
  leftPage: React.ReactNode;
  rightPage: React.ReactNode;
  className?: string;
}> = ({ leftPage, rightPage, className = '' }) => (
  <div
    className={`relative rounded-[6px] p-2.5 sm:p-3 bg-gradient-to-b from-[#2A1B14] via-[#1C120E] to-[#140D0A] border-2 border-[#6B4E2E] shadow-[0_24px_60px_rgba(0,0,0,0.9),inset_0_0_24px_rgba(0,0,0,0.85)] ${className}`}
  >
    {/* Leather brass corner guards */}
    <ThornCornerSvg className="absolute -top-1.5 -left-1.5 w-10 h-10 z-20" />
    <ThornCornerSvg className="absolute -top-1.5 -right-1.5 w-10 h-10 z-20 -scale-x-100" />
    <ThornCornerSvg className="absolute -bottom-1.5 -left-1.5 w-10 h-10 z-20 -scale-y-100" />
    <ThornCornerSvg className="absolute -bottom-1.5 -right-1.5 w-10 h-10 z-20 -scale-x-100 -scale-y-100" />

    {/* Inner stacked parchment pages */}
    <div className="relative grid grid-cols-1 md:grid-cols-2 rounded-[3px] overflow-hidden border border-[#5A4128] shadow-[inset_0_0_30px_rgba(0,0,0,0.75)]">
      {/* Central stitched spine crease (desktop) */}
      <div
        aria-hidden="true"
        className="hidden md:flex flex-col items-center justify-around pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-6 z-20"
        style={{
          background:
            'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(12,6,4,0.78) 42%, rgba(0,0,0,0.95) 50%, rgba(12,6,4,0.78) 58%, rgba(0,0,0,0) 100%)',
        }}
      >
        {[0, 1, 2, 3, 4].map((idx) => (
          <span key={idx} className="w-3 h-[2px] rounded-full bg-[#6B4E2E]/65 shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
        ))}
      </div>

      {/* Left Page */}
      <div className="gothic-book-page-left relative p-4 sm:p-5 md:pr-7 min-h-0 flex flex-col">
        {leftPage}
      </div>

      {/* Right Page */}
      <div className="gothic-book-page-right relative p-4 sm:p-5 md:pl-7 min-h-0 flex flex-col border-t md:border-t-0 border-[#5A4128]/50">
        {rightPage}
      </div>
    </div>
  </div>
);
