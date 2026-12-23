import React from 'react';

interface TotemProps {
  active: boolean;
  className?: string;
}

/**
 * 深渊裂隙 — Burning crimson abyssal gateway arch in bronze gold (#8C6D46) & heavy ink (#0B0A0D)
 */
export const DepartRiftTotem: React.FC<TotemProps> = ({ active, className = '' }) => (
  <svg
    viewBox="0 0 132 82"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-[126px] h-[78px] overflow-visible ${className}`}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="riftCoreGrad" cx="50%" cy="58%" r="55%">
        <stop offset="0%" stopColor="#FFE0B2" stopOpacity={active ? 0.95 : 0.72} />
        <stop offset="32%" stopColor="#E34A45" stopOpacity={active ? 0.92 : 0.78} />
        <stop offset="72%" stopColor="#5C1119" stopOpacity="0.92" />
        <stop offset="100%" stopColor="#14070B" stopOpacity="0.98" />
      </radialGradient>
      <linearGradient id="riftBronze" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#D6B272" />
        <stop offset="50%" stopColor="#8C6D46" />
        <stop offset="100%" stopColor="#3B2A1A" />
      </linearGradient>
    </defs>

    {/* Cracked stone threshold dais */}
    <path
      d="M8 72 L24 62 H108 L124 72 L116 78 H16 L8 72Z"
      fill="#1E181E"
      stroke="#0B0A0D"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <path d="M26 65 H106" stroke="#8C6D46" strokeWidth="1.2" opacity="0.65" />

    {/* Outer crimson vortex arch */}
    <path
      d="M28 66 V36 C28 16 45 8 66 8 C87 8 104 16 104 36 V66 Z"
      fill="url(#riftCoreGrad)"
      stroke="#0B0A0D"
      strokeWidth="3.2"
    />

    {/* Inner swirling abyssal rift tongues */}
    <g className="camp-flame-flicker">
      <path
        d="M44 64 C42 46 50 30 66 19 C82 30 90 46 88 64 Z"
        fill="#B91C1C"
        opacity="0.72"
      />
      <path
        d="M54 64 C52 50 58 37 66 28 C74 37 80 50 78 64 Z"
        fill="#FF6B2B"
        opacity="0.82"
      />
      <path
        d="M61 63 C60 53 63 45 66 39 C69 45 72 53 71 63 Z"
        fill="#FFE6B5"
        opacity="0.92"
      />
    </g>

    {/* Left & right carved basalt pillars */}
    <path
      d="M16 68 L20 22 L32 16 L36 68 Z"
      fill="#261F24"
      stroke="#0B0A0D"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <path
      d="M116 68 L112 22 L100 16 L96 68 Z"
      fill="#261F24"
      stroke="#0B0A0D"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <path d="M26 24 V61 M106 24 V61" stroke="#8C6D46" strokeWidth="1.4" opacity="0.82" />

    {/* Bronze spiked crown arch */}
    <path
      d="M19 25 C28 10 47 4 66 4 C85 4 104 10 113 25 L104 30 C96 18 82 13 66 13 C50 13 36 18 28 30 Z"
      fill="url(#riftBronze)"
      stroke="#0B0A0D"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    {/* Keystone sigil */}
    <polygon
      points="66,1 74,11 66,22 58,11"
      fill="#3A1116"
      stroke="#0B0A0D"
      strokeWidth="2.2"
    />
    <polygon points="66,6 70,11 66,17 62,11" fill="#FDE68A" className="camp-core-pulse" />

    {/* Flanking crown horns */}
    <path d="M36 12 L28 1 L44 8 Z" fill="url(#riftBronze)" stroke="#0B0A0D" strokeWidth="2" />
    <path d="M96 12 L104 1 L88 8 Z" fill="url(#riftBronze)" stroke="#0B0A0D" strokeWidth="2" />
  </svg>
);

/**
 * 三源祭坛 — Gothic diamond altar with tri-color flowing core (celestial gold / abyssal crimson / primal sage)
 */
export const TriOriginAltarTotem: React.FC<TotemProps> = ({ active, className = '' }) => (
  <svg
    viewBox="0 0 88 88"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-[80px] h-[80px] overflow-visible ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="altarGoldFrame" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#E5C58E" />
        <stop offset="50%" stopColor="#8C6D46" />
        <stop offset="100%" stopColor="#3B2B1B" />
      </linearGradient>
    </defs>

    {/* Ground plinth diamond */}
    <polygon
      points="44,72 78,56 44,44 10,56"
      fill="#1C171E"
      stroke="#0B0A0D"
      strokeWidth="3"
      strokeLinejoin="round"
    />

    {/* Outer Gothic stepped diamond frame */}
    <polygon
      points="44,6 78,42 44,78 10,42"
      fill="#19141C"
      stroke="#0B0A0D"
      strokeWidth="3.2"
      strokeLinejoin="round"
    />
    <polygon
      points="44,11 73,42 44,73 15,42"
      fill="#241C26"
      stroke="url(#altarGoldFrame)"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />

    {/* Crossed bronze gothic ribs */}
    <path d="M44 12 V72 M16 42 H72" stroke="#8C6D46" strokeWidth="1.2" opacity="0.65" />

    {/* Tri-color flowing energy core segments */}
    <g className="camp-core-pulse">
      {/* Divine gold (top) */}
      <polygon
        points="44,21 57,37 44,42 31,37"
        fill="#D8B86B"
        stroke="#0B0A0D"
        strokeWidth="1.6"
        opacity={active ? 1 : 0.85}
      />
      {/* Demon crimson (bottom-left) */}
      <polygon
        points="31,37 44,42 44,62 29,46"
        fill="#E34A45"
        stroke="#0B0A0D"
        strokeWidth="1.6"
        opacity={active ? 1 : 0.84}
      />
      {/* Beast sage (bottom-right) */}
      <polygon
        points="57,37 59,46 44,62 44,42"
        fill="#84965B"
        stroke="#0B0A0D"
        strokeWidth="1.6"
        opacity={active ? 1 : 0.84}
      />
      {/* Central blazing white-gold nexus */}
      <polygon points="44,34 50,42 44,50 38,42" fill="#FFF4D8" />
    </g>

    {/* Four bronze corner spires */}
    <circle cx="44" cy="9" r="3" fill="#E5C58E" stroke="#0B0A0D" strokeWidth="1.6" />
    <circle cx="75" cy="42" r="2.6" fill="#84965B" stroke="#0B0A0D" strokeWidth="1.5" />
    <circle cx="13" cy="42" r="2.6" fill="#E34A45" stroke="#0B0A0D" strokeWidth="1.5" />
    <circle cx="44" cy="75" r="2.8" fill="#D8B86B" stroke="#0B0A0D" strokeWidth="1.5" />
  </svg>
);

/**
 * 深渊契约 — Chained obsidian pact monolith with burning blood wax seal
 */
export const AbyssPactTotem: React.FC<TotemProps> = ({ active, className = '' }) => (
  <svg
    viewBox="0 0 84 86"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-[76px] h-[78px] overflow-visible ${className}`}
    aria-hidden="true"
  >
    {/* Stone pedestal */}
    <path
      d="M16 74 L26 64 H58 L68 74 L60 79 H24 Z"
      fill="#1A151A"
      stroke="#0B0A0D"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Spiked monolith body */}
    <path
      d="M24 66 L20 26 L42 8 L64 26 L60 66 Z"
      fill="#21171D"
      stroke="#0B0A0D"
      strokeWidth="3.2"
      strokeLinejoin="round"
    />
    <path
      d="M27 62 L24 28 L42 13 L60 28 L57 62 Z"
      fill="#2A1C22"
      stroke="#8C6D46"
      strokeWidth="1.6"
    />
    {/* Crossed dark iron chains */}
    <path
      d="M20 44 L64 34 M22 33 L62 47"
      stroke="#0B0A0D"
      strokeWidth="5"
      strokeLinecap="round"
    />
    <path
      d="M20 44 L64 34 M22 33 L62 47"
      stroke="#6B5A4E"
      strokeWidth="2"
      strokeDasharray="4 3"
      strokeLinecap="round"
    />
    {/* Burning blood seal core */}
    <g className="camp-core-pulse">
      <circle
        cx="42"
        cy="39"
        r="11"
        fill="#7F1D1D"
        stroke="#0B0A0D"
        strokeWidth="2.4"
      />
      <circle
        cx="42"
        cy="39"
        r="6.5"
        fill={active ? '#FF7A3D' : '#E34A45'}
      />
      <path d="M42 33 L46 39 L42 45 L38 39 Z" fill="#FFE6B5" />
    </g>
    {/* Top flame crown */}
    <path
      d="M36 16 C37 9 41 6 42 2 C43 6 47 9 48 16 Z"
      fill="#FF6A2B"
      stroke="#0B0A0D"
      strokeWidth="1.5"
      className="camp-flame-flicker"
    />
  </svg>
);

/**
 * 铁匠莫尔 — Hooded blacksmith beside glowing ember hearth with rising sparks
 */
export const BlacksmithTotem: React.FC<TotemProps> = ({ active, className = '' }) => (
  <svg
    viewBox="0 0 82 82"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-[74px] h-[74px] overflow-visible ${className}`}
    aria-hidden="true"
  >
    {/* Circular stone hearth base */}
    <ellipse
      cx="41"
      cy="66"
      rx="30"
      ry="10"
      fill="#1C1618"
      stroke="#0B0A0D"
      strokeWidth="3"
    />
    {/* Glowing ember hearth behind smith */}
    <path
      d="M16 58 Q16 28 41 26 Q66 28 66 58 Z"
      fill="#261C1C"
      stroke="#0B0A0D"
      strokeWidth="3"
    />
    <ellipse
      cx="41"
      cy="48"
      rx="16"
      ry="11"
      fill={active ? '#FF6B2B' : '#C2410C'}
      opacity="0.72"
      className="camp-flame-flicker"
    />

    {/* Broad-shouldered blacksmith silhouette */}
    <path
      d="M22 65 C22 50 28 42 41 42 C54 42 60 50 60 65 Z"
      fill="#2B2324"
      stroke="#0B0A0D"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Leather apron & bronze buckle */}
    <path
      d="M32 45 H50 L53 65 H29 Z"
      fill="#3E2A20"
      stroke="#0B0A0D"
      strokeWidth="2.2"
    />
    <rect x="37" y="48" width="8" height="4" fill="#8C6D46" stroke="#0B0A0D" strokeWidth="1.2" />

    {/* Hooded iron-masked head */}
    <path
      d="M29 36 C29 22 35 16 41 16 C47 16 53 22 53 36 L48 44 H34 Z"
      fill="#322A2B"
      stroke="#0B0A0D"
      strokeWidth="2.8"
    />
    {/* Glowing amber eyes / visor slit */}
    <rect x="34" y="29" width="5" height="2.4" rx="1" fill="#FDE68A" />
    <rect x="43" y="29" width="5" height="2.4" rx="1" fill="#FDE68A" />
    {/* Grey beard plate */}
    <path d="M35 35 L41 43 L47 35 Z" fill="#6F655E" stroke="#0B0A0D" strokeWidth="1.4" />

    {/* Rising forge spark specks */}
    <rect
      x="22"
      y="30"
      width="3"
      height="3"
      fill="#FDBA74"
      className="camp-forge-spark"
      style={{ '--spark-dx': '-5px', '--spark-dur': '1.3s' } as React.CSSProperties}
    />
    <rect
      x="56"
      y="28"
      width="2.5"
      height="2.5"
      fill="#FDE68A"
      className="camp-forge-spark"
      style={{ '--spark-dx': '6px', '--spark-dur': '1.6s', animationDelay: '0.4s' } as React.CSSProperties}
    />
    <rect
      x="48"
      y="20"
      width="2.5"
      height="2.5"
      fill="#FF6B2B"
      className="camp-forge-spark"
      style={{ '--spark-dx': '3px', '--spark-dur': '1.2s', animationDelay: '0.8s' } as React.CSSProperties}
    />
  </svg>
);

/**
 * 铁砧工坊 — Black-iron horned anvil, heavy warhammer & glowing molten sparks
 */
export const AnvilWorkshopTotem: React.FC<TotemProps> = ({ active, className = '' }) => (
  <svg
    viewBox="0 0 96 76"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-[88px] h-[70px] overflow-visible ${className}`}
    aria-hidden="true"
  >
    {/* Wood stump base */}
    <path
      d="M28 52 H68 L74 68 H22 Z"
      fill="#31221B"
      stroke="#0B0A0D"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <path d="M32 56 H64" stroke="#8C6D46" strokeWidth="1.4" opacity="0.65" />

    {/* Black-iron horned anvil */}
    <path
      d="M12 32 H30 L34 26 H76 C84 26 90 30 92 34 C82 37 74 39 68 41 V52 H32 V42 L20 38 Z"
      fill="#2C2B32"
      stroke="#0B0A0D"
      strokeWidth="3.2"
      strokeLinejoin="round"
    />
    {/* Metallic top face highlight */}
    <path d="M34 29 H76" stroke="#B6A080" strokeWidth="2" opacity="0.78" />
    {/* Bronze mounting band */}
    <rect x="34" y="45" width="32" height="5" fill="#8C6D46" stroke="#0B0A0D" strokeWidth="1.8" />

    {/* Heated molten blade billet resting on anvil */}
    <path
      d="M40 24 L66 20 L68 25 L42 28 Z"
      fill={active ? '#FDBA74' : '#EA580C'}
      stroke="#0B0A0D"
      strokeWidth="1.6"
      className="camp-flame-flicker"
    />

    {/* Heavy crossed forging hammer leaning right */}
    <path
      d="M52 10 L76 34"
      stroke="#5E422C"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path
      d="M52 10 L76 34"
      stroke="#0B0A0D"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <path
      d="M44 17 L56 5 L64 13 L52 25 Z"
      fill="#3B3A42"
      stroke="#0B0A0D"
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
    <path d="M47 16 L55 8" stroke="#D6B272" strokeWidth="1.6" />

    {/* Dynamic forge spark particles */}
    <rect
      x="46"
      y="18"
      width="3"
      height="3"
      fill="#FFE082"
      className="camp-forge-spark"
      style={{ '--spark-dx': '-10px', '--spark-dur': '1.15s' } as React.CSSProperties}
    />
    <rect
      x="62"
      y="18"
      width="2.5"
      height="2.5"
      fill="#FF7B39"
      className="camp-forge-spark"
      style={{ '--spark-dx': '9px', '--spark-dur': '1.35s', animationDelay: '0.35s' } as React.CSSProperties}
    />
    <rect
      x="53"
      y="14"
      width="2"
      height="2"
      fill="#FFF5D6"
      className="camp-forge-spark"
      style={{ '--spark-dx': '4px', '--spark-dur': '0.95s', animationDelay: '0.65s' } as React.CSSProperties}
    />
  </svg>
);

/**
 * 成就魔典 — Open aged parchment grimoire on bronze lectern with crimson wax seal
 */
export const AchievementsTotem: React.FC<TotemProps> = ({ active, className = '' }) => (
  <svg
    viewBox="0 0 86 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-[78px] h-[72px] overflow-visible ${className}`}
    aria-hidden="true"
  >
    {/* Bronze lectern pedestal */}
    <path
      d="M28 66 H58 L64 74 H22 Z"
      fill="#1F1918"
      stroke="#0B0A0D"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    <rect x="37" y="48" width="12" height="19" fill="#5A432B" stroke="#0B0A0D" strokeWidth="2.6" />

    {/* Heavy leather tome cover */}
    <path
      d="M8 26 L43 16 L78 26 L72 52 L43 60 L14 52 Z"
      fill="#381A1D"
      stroke="#0B0A0D"
      strokeWidth="3.2"
      strokeLinejoin="round"
    />

    {/* Left & right open aged parchment pages */}
    <path
      d="M14 27 L41 21 V53 L18 48 Z"
      fill={active ? '#EFE0C2' : '#D9C39E'}
      stroke="#0B0A0D"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M72 27 L45 21 V53 L68 48 Z"
      fill={active ? '#E8D5B0' : '#CEB58E'}
      stroke="#0B0A0D"
      strokeWidth="2"
      strokeLinejoin="round"
    />

    {/* Ink script lines */}
    <path
      d="M22 31 L36 28 M22 37 L35 34 M23 43 L34 40 M50 28 L64 31 M50 34 L63 37"
      stroke="#3B2718"
      strokeWidth="1.6"
      strokeLinecap="round"
      opacity="0.72"
    />

    {/* Crimson wax seal & golden ribbon */}
    <path d="M58 42 L61 58 L56 54 L52 59 L54 42 Z" fill="#991B1B" stroke="#0B0A0D" strokeWidth="1.4" />
    <circle cx="56" cy="43" r="6" fill="#DC2626" stroke="#0B0A0D" strokeWidth="1.8" />
    <circle cx="56" cy="43" r="2.6" fill="#FDE68A" className="camp-core-pulse" />

    {/* Floating golden quill on right */}
    <path
      d="M66 26 C72 16 78 9 82 6 C78 16 73 24 68 30 Z"
      fill="#F3DFB6"
      stroke="#0B0A0D"
      strokeWidth="1.6"
    />
  </svg>
);

/**
 * 怪物掉落图鉴 — Demon skull bound scroll with pale arcane parchment
 */
export const BestiaryTotem: React.FC<TotemProps> = ({ active, className = '' }) => (
  <svg
    viewBox="0 0 86 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-[78px] h-[72px] overflow-visible ${className}`}
    aria-hidden="true"
  >
    {/* Rolled dark parchment scroll backing */}
    <rect
      x="14"
      y="20"
      width="58"
      height="42"
      rx="3"
      fill={active ? '#DDD0BA' : '#C5B59B'}
      stroke="#0B0A0D"
      strokeWidth="3"
    />
    {/* Top & bottom bronze scroll rods */}
    <rect
      x="8"
      y="14"
      width="70"
      height="8"
      rx="3"
      fill="#8C6D46"
      stroke="#0B0A0D"
      strokeWidth="2.6"
    />
    <rect
      x="8"
      y="60"
      width="70"
      height="8"
      rx="3"
      fill="#8C6D46"
      stroke="#0B0A0D"
      strokeWidth="2.6"
    />

    {/* Arcane ink border inside scroll */}
    <rect
      x="20"
      y="26"
      width="46"
      height="30"
      fill="none"
      stroke="#4A3528"
      strokeWidth="1.2"
      strokeDasharray="3 2"
    />

    {/* Horned demon skull emblem */}
    <path
      d="M27 32 C22 25 19 23 18 27 C18 33 23 36 29 38 Z"
      fill="#473A32"
      stroke="#0B0A0D"
      strokeWidth="1.8"
    />
    <path
      d="M59 32 C64 25 67 23 68 27 C68 33 63 36 57 38 Z"
      fill="#473A32"
      stroke="#0B0A0D"
      strokeWidth="1.8"
    />
    <path
      d="M32 38 C32 29 36 25 43 25 C50 25 54 29 54 38 C54 44 50 48 48 49 V55 H38 V49 C36 48 32 44 32 38 Z"
      fill="#2C2426"
      stroke="#0B0A0D"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    {/* Glowing arcane eye sockets */}
    <ellipse cx="38" cy="39" rx="3" ry="3.4" fill={active ? '#93C5FD' : '#60A5FA'} className="camp-core-pulse" />
    <ellipse cx="48" cy="39" rx="3" ry="3.4" fill={active ? '#93C5FD' : '#60A5FA'} className="camp-core-pulse" />
    {/* Nose & teeth slits */}
    <polygon points="43,43 41,47 45,47" fill="#0B0A0D" />
    <path d="M40 50 V54 M43 50 V54 M46 50 V54" stroke="#E5D5BA" strokeWidth="1.4" />
  </svg>
);

/**
 * 返回主界面 / 营地出口 — Carved stone stele with bronze-gold double-line border
 */
export const ExitSteleTotem: React.FC<TotemProps> = ({ active, className = '' }) => (
  <svg
    viewBox="0 0 116 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-[108px] h-[58px] overflow-visible ${className}`}
    aria-hidden="true"
  >
    {/* Stone stele base */}
    <path
      d="M6 52 L16 44 H100 L110 52 L104 60 H12 Z"
      fill="#18141A"
      stroke="#0B0A0D"
      strokeWidth="3"
      strokeLinejoin="round"
    />

    {/* Outer carved stele archway */}
    <rect
      x="12"
      y="8"
      width="92"
      height="44"
      rx="4"
      fill={active ? '#231D22' : '#18141A'}
      stroke="#0B0A0D"
      strokeWidth="3.2"
    />
    {/* Bronze-gold double-line border (outer + inner) */}
    <rect
      x="14"
      y="10"
      width="88"
      height="40"
      rx="3"
      fill="none"
      stroke={active ? '#E5C58E' : '#8C6D46'}
      strokeWidth="1.8"
    />
    <rect
      x="19"
      y="15"
      width="78"
      height="30"
      rx="1.5"
      fill="rgba(11,10,13,0.45)"
      stroke={active ? '#D8B86B' : '#8C6D46'}
      strokeWidth="1.1"
      opacity={active ? 0.95 : 0.72}
    />

    {/* Four bronze corner rivets */}
    <circle cx="17" cy="13" r="1.8" fill="#D8B86B" />
    <circle cx="99" cy="13" r="1.8" fill="#D8B86B" />
    <circle cx="17" cy="47" r="1.8" fill="#D8B86B" />
    <circle cx="99" cy="47" r="1.8" fill="#D8B86B" />

    {/* Subtle return archway glyph */}
    <path
      d="M48 30 L56 23 V27 H68 V33 H56 V37 Z"
      fill={active ? '#FDE68A' : '#C8A878'}
      stroke="#0B0A0D"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);
