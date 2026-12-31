import React, { useEffect, useId, useMemo, useState } from 'react';
import { Flame, Lock, Shield, Skull, Sword } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getGearRaritySpec } from '../game/rarityConfig';
import {
  BUILD_TAG_META,
  GEAR_SLOT_LABELS,
  getEffectiveBaseRollBounds,
  getReforgeCost,
  getSalvageEmberYield,
  MAX_ENHANCE_LEVEL,
  RARITY_META,
  TEMPER_COSTS,
} from '../game/data';
import {
  BuildTag,
  GearSlot,
  LoadoutSlot,
  LootGear,
  MetaProgression,
} from '../game/types';

export interface AnvilPendingReforge {
  gearId: string;
  prevRoll: number;
  nextRoll: number;
  min: number;
  max: number;
  label: string;
}

interface AnvilWorkshopPanelProps {
  meta: MetaProgression;
  allGearList: Array<{ gear: LootGear; equippedSlot: LoadoutSlot | null }>;
  selectedEntry: { gear: LootGear; equippedSlot: LoadoutSlot | null } | null;
  pendingReforge: AnvilPendingReforge | null;
  salvageProgress: number;
  anvilSparkKey: number;
  onSelectGear: (gearId: string) => void;
  onEquipGear: (gearId: string, preferredSlot?: LoadoutSlot) => void;
  onUnequipSlot: (slot: LoadoutSlot) => void;
  onRollBaseReforge: (gearId: string) => Omit<AnvilPendingReforge, 'gearId'> | null;
  onApplyBaseReforge: (gearId: string, nextRoll: number) => void;
  onSetPendingReforge: (next: AnvilPendingReforge | null) => void;
  onTemperGear: (gearId: string) => boolean;
  onTriggerSpark: () => void;
  onStartHoldSalvage: (gearId: string) => void;
  onCancelHoldSalvage: () => void;
}

type FilterSlot = 'all' | GearSlot;

const FILTER_TABS: Array<{ key: FilterSlot; label: string; icon: 'all' | GearSlot }> = [
  { key: 'all', label: '全部', icon: 'all' },
  { key: 'weapon', label: '武器', icon: 'weapon' },
  { key: 'armor', label: '重甲', icon: 'armor' },
  { key: 'relic', label: '魔器', icon: 'relic' },
];

export function resolveAnvilRarityVisual(gear: LootGear): {
  border: string;
  glow: string;
  label: string;
  inkText: string;
  isForbidden: boolean;
} {
  const spec = getGearRaritySpec(gear.rarity);
  const lv = gear.enhanceLevel ?? 0;
  const isForbidden =
    gear.rarity === 'cursed' &&
    (lv >= 3 || /猩红|血|忌|锯|灾|噬/.test(gear.name));

  if (isForbidden) {
    return {
      border: spec.color,
      glow: 'rgba(255, 42, 75, 0.45)',
      label: '神话·禁忌',
      inkText: '#8A1224',
      isForbidden: true,
    };
  }
  switch (gear.rarity) {
    case 'cursed':
      return {
        border: spec.borderColor,
        glow: 'rgba(255, 215, 0, 0.36)',
        label: `${spec.zhName}·魔器`,
        inkText: '#8A4810',
        isForbidden: false,
      };
    case 'epic':
      return {
        border: spec.color,
        glow: 'rgba(163, 73, 255, 0.36)',
        label: spec.zhName,
        inkText: '#4F249E',
        isForbidden: false,
      };
    case 'rare':
      return {
        border: spec.color,
        glow: 'rgba(56, 152, 255, 0.32)',
        label: spec.zhName,
        inkText: '#1B5FB8',
        isForbidden: false,
      };
    default:
      return {
        border: spec.borderColor,
        glow: 'rgba(168, 176, 184, 0.22)',
        label: spec.zhName,
        inkText: '#3A3E45',
        isForbidden: false,
      };
  }
}

/* Gothic diamond corner flourish for outer recessed borders */
const GothicDiamondCorner: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 18 18"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none w-3.5 h-3.5 ${className}`}
  >
    <path d="M9 1 L17 9 L9 17 L1 9 Z" fill="#1C120E" stroke="#8C6D46" strokeWidth="1.4" />
    <path d="M9 4.2 L13.8 9 L9 13.8 L4.2 9 Z" fill="#C8A878" fillOpacity="0.6" />
  </svg>
);

export const GearHandDrawnSvg: React.FC<{
  gear: LootGear;
  className?: string;
}> = ({ gear, className = 'w-11 h-11' }) => {
  const gradId = useId();
  const rv = resolveAnvilRarityVisual(gear);
  const primaryTag = gear.tags[0];
  const halo = primaryTag ? BUILD_TAG_META[primaryTag].color : rv.border;
  const accent = gear.rarity === 'common' ? '#D6D8DC' : rv.border;

  if (gear.slot === 'weapon') {
    const isSwordBlade = /战刃|长剑|重剑|大剑|剑/.test(gear.name);
    const isScythe = /镰|收割/.test(gear.name) && !isSwordBlade;
    const isClaw = /双爪|爪/.test(gear.name) && !isSwordBlade;
    if (isScythe) {
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={gradId} cx="50%" cy="46%" r="50%">
              <stop offset="0%" stopColor={halo} stopOpacity="0.48" />
              <stop offset="100%" stopColor={halo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="28" fill={`url(#${gradId})`} />
          <path d="M16 52 L44 12" stroke="#090605" strokeWidth="7" strokeLinecap="round" />
          <path d="M16 52 L44 12" stroke="#6B533B" strokeWidth="3.8" strokeLinecap="round" />
          <path
            d="M42 12 C54 14, 58 24, 52 38 C49 27, 41 21, 30 22 L42 12 Z"
            fill="#2B272E"
            stroke="#090605"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M41 14 C51 16, 54 24, 51 33 C47 25, 41 20, 33 20"
            stroke={accent}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="39" cy="18" r="2.4" fill={accent} stroke="#090605" strokeWidth="1" />
        </svg>
      );
    }
    if (isClaw) {
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={gradId} cx="50%" cy="48%" r="50%">
              <stop offset="0%" stopColor={halo} stopOpacity="0.48" />
              <stop offset="100%" stopColor={halo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="28" fill={`url(#${gradId})`} />
          <path d="M22 44 L14 14 C22 21, 27 31, 28 42 Z" fill="#2A262D" stroke="#090605" strokeWidth="3" strokeLinejoin="round" />
          <path d="M32 45 L32 9 C38 19, 39 32, 37 44 Z" fill="#353139" stroke="#090605" strokeWidth="3" strokeLinejoin="round" />
          <path d="M41 44 L50 16 C49 27, 47 36, 44 45 Z" fill="#2A2626" stroke="#090605" strokeWidth="3" strokeLinejoin="round" />
          <path d="M20 42 L44 42 L42 52 L22 52 Z" fill="#3B2C20" stroke="#090605" strokeWidth="3" strokeLinejoin="round" />
          <path d="M18 22 L24 38 M33 16 L34 38 M47 23 L42 39" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <circle cx="32" cy="47" r="2.6" fill={accent} stroke="#090605" strokeWidth="1" />
        </svg>
      );
    }
    /* Diagonal serrated greatsword icon (swords, warblades, greatswords & default weapon) */
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={gradId} cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor={halo} stopOpacity="0.54" />
            <stop offset="100%" stopColor={halo} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="28" fill={`url(#${gradId})`} />
        {/* Serrated demonic blade body with sharp barbs */}
        <path
          d="M52 7 L54 15 L48 20 L49 24 L43 26 L44 30 L38 32 L39 36 L30 43 L22 35 L29 26 L33 27 L35 21 L39 22 L41 16 L45 17 Z"
          fill="#2B262E"
          stroke="#090605"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Inner glowing edge bevel */}
        <path d="M51 9 L27 38" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M47 11 L29 33" stroke="#FFF2D6" strokeOpacity="0.65" strokeWidth="0.9" strokeLinecap="round" />
        {/* Ornate horned crossguard */}
        <path
          d="M16 30 L25 39 L34 48"
          stroke="#090605"
          strokeWidth="7.4"
          strokeLinecap="round"
        />
        <path
          d="M16 30 L25 39 L34 48"
          stroke="#9C7A4C"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        {/* Hilt grip & pommel */}
        <path d="M12 52 L23 41" stroke="#090605" strokeWidth="7" strokeLinecap="round" />
        <path d="M12 52 L23 41" stroke="#6E1D23" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="11" cy="53" r="3.4" fill="#9C7A4C" stroke="#090605" strokeWidth="2" />
        <circle cx="25" cy="39" r="2.8" fill={accent} stroke="#090605" strokeWidth="1.2" />
      </svg>
    );
  }

  if (gear.slot === 'armor') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={gradId} cx="50%" cy="48%" r="50%">
            <stop offset="0%" stopColor={halo} stopOpacity="0.48" />
            <stop offset="100%" stopColor={halo} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="28" fill={`url(#${gradId})`} />
        <path
          d="M17 16 L24 12 L32 16 L40 12 L47 16 L54 25 L46 31 L45 50 L32 56 L19 50 L18 31 L10 25 Z"
          fill="#242027"
          stroke="#090605"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path d="M23 19 L32 24 L41 19 L43 44 L32 50 L21 44 Z" fill="#322C34" stroke="#8C6D46" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M11 25 L19 19 M53 25 L45 19" stroke="#C8A878" strokeWidth="2" strokeLinecap="round" />
        <path d="M32 26 L32 45 M26 33 L38 33" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="32" cy="33" r="3.4" fill={accent} stroke="#090605" strokeWidth="1.5" />
      </svg>
    );
  }

  /* Relic / Demon Artifact */
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={gradId} cx="50%" cy="48%" r="50%">
          <stop offset="0%" stopColor={halo} stopOpacity="0.54" />
          <stop offset="100%" stopColor={halo} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="28" fill={`url(#${gradId})`} />
      <path d="M32 8 L46 22 L42 46 L32 56 L22 46 L18 22 Z" fill="#1D1720" stroke="#090605" strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M32 13 L42 24 L38 43 L32 50 L26 43 L22 24 Z" fill="#2A1E24" stroke="#C8A878" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M32 18 L39 30 L32 42 L25 30 Z" fill={accent} stroke="#090605" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M29 28 L32 22 L35 28" stroke="#FFF4D6" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="15" cy="24" r="2.2" fill="#8C6D46" stroke="#090605" strokeWidth="1.2" />
      <circle cx="49" cy="24" r="2.2" fill="#8C6D46" stroke="#090605" strokeWidth="1.2" />
    </svg>
  );
};

/* Detailed Darkest Dungeon-style full-body vector portrait of 「沉铁持剑者」 */
const SwordbearerFullBodySvg: React.FC = () => {
  const uid = useId();
  const bgId = `${uid}-furnace-bg`;
  const glowId = `${uid}-magma-glow`;
  const bladeId = `${uid}-crimson-blade`;
  const capeId = `${uid}-crimson-cape`;
  const hairId = `${uid}-silver-hair`;

  return (
    <svg
      viewBox="0 0 240 320"
      width="100%"
      height="100%"
      className="block w-full h-full select-none"
      role="img"
      aria-label="沉铁持剑者全身立绘"
    >
      <defs>
        {/* Dark-red abyssal furnace glow backdrop */}
        <radialGradient id={bgId} cx="50%" cy="46%" r="64%">
          <stop offset="0%" stopColor="#8F221B" stopOpacity="0.82" />
          <stop offset="36%" stopColor="#4A1214" stopOpacity="0.88" />
          <stop offset="74%" stopColor="#1D0B0C" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#0E0808" stopOpacity="1" />
        </radialGradient>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FF7A29" stopOpacity="0.9" />
          <stop offset="45%" stopColor="#E62E2E" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#E62E2E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={bladeId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FF6B2B" />
          <stop offset="42%" stopColor="#D92626" />
          <stop offset="100%" stopColor="#5C0D14" />
        </linearGradient>
        <linearGradient id={capeId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#9E1B24" />
          <stop offset="55%" stopColor="#6B1018" />
          <stop offset="100%" stopColor="#2B070B" />
        </linearGradient>
        <linearGradient id={hairId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#F5F7FA" />
          <stop offset="58%" stopColor="#C8CDD6" />
          <stop offset="100%" stopColor="#7C8391" />
        </linearGradient>
      </defs>

      {/* Crypt Furnace Background & Stone Arch */}
      <rect width="240" height="320" fill={`url(#${bgId})`} />
      <path
        d="M22 320 L22 108 C22 44, 62 12, 120 12 C178 12, 218 44, 218 108 L218 320"
        fill="none"
        stroke="#0A0606"
        strokeWidth="12"
        strokeOpacity="0.82"
      />
      <path
        d="M30 320 L30 112 C30 54, 66 22, 120 22 C174 22, 210 54, 210 112 L210 320"
        fill="none"
        stroke="#5A3A28"
        strokeWidth="1.4"
        strokeOpacity="0.55"
      />
      {/* Warm rising furnace glow rings behind shoulders */}
      <ellipse cx="120" cy="142" rx="76" ry="86" fill={`url(#${glowId})`} opacity="0.5" />
      <ellipse cx="120" cy="296" rx="92" ry="18" fill="#180D0B" stroke="#090605" strokeWidth="2" />
      <ellipse cx="120" cy="294" rx="76" ry="10" fill="#2A1713" stroke="#7A5635" strokeWidth="1" strokeOpacity="0.55" />

      {/* Ambient Floating Forge Embers */}
      <g>
        <circle cx="46" cy="218" r="2.1" fill="#FF9A3C" opacity="0.85" />
        <circle cx="62" cy="158" r="1.5" fill="#FF6B2B" opacity="0.75" />
        <circle cx="40" cy="126" r="1.8" fill="#FFD28A" opacity="0.65" />
        <circle cx="192" cy="196" r="2" fill="#FF7A29" opacity="0.8" />
        <circle cx="176" cy="242" r="1.6" fill="#FF4D29" opacity="0.75" />
        <circle cx="198" cy="112" r="1.5" fill="#FFD28A" opacity="0.7" />
        <circle cx="88" cy="24" r="1.3" fill="#FF8C3B" opacity="0.65" />
      </g>

      {/* Torn Flowing Crimson Cape (Rear Layer) */}
      <path
        d="M84 96 C56 122, 42 182, 34 278 L58 264 L66 286 L86 270 L108 282 L134 268 L156 286 L176 268 L200 282 C194 188, 180 124, 154 96 Z"
        fill={`url(#${capeId})`}
        stroke="#090605"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Cape fold shading strokes */}
      <path d="M68 124 C60 176, 56 226, 54 256" stroke="#36070B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M168 124 C178 176, 182 224, 186 254" stroke="#36070B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M92 106 L82 214" stroke="#B82A35" strokeOpacity="0.38" strokeWidth="2" strokeLinecap="round" />

      {/* Heavy Armored Legs & Obsidian Greaves */}
      {/* Left Leg */}
      <path d="M94 206 L112 206 L108 288 L84 288 Z" fill="#1C1A1F" stroke="#090605" strokeWidth="3" strokeLinejoin="round" />
      <path d="M89 238 L111 238 L108 250 L90 250 Z" fill="#2A262E" stroke="#9C7A4C" strokeWidth="1.4" />
      <path d="M99 216 L96 278" stroke="#FF4A26" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      {/* Left Boot */}
      <path d="M80 280 L109 280 L110 295 L74 295 L74 288 Z" fill="#18161B" stroke="#090605" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M77 290 L107 290" stroke="#9C7A4C" strokeWidth="1.4" />

      {/* Right Leg */}
      <path d="M128 206 L146 206 L156 288 L132 288 Z" fill="#1C1A1F" stroke="#090605" strokeWidth="3" strokeLinejoin="round" />
      <path d="M129 238 L151 238 L150 250 L132 250 Z" fill="#2A262E" stroke="#9C7A4C" strokeWidth="1.4" />
      <path d="M141 216 L144 278" stroke="#FF4A26" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      {/* Right Boot */}
      <path d="M131 280 L160 280 L166 288 L166 295 L130 295 Z" fill="#18161B" stroke="#090605" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M133 290 L163 290" stroke="#9C7A4C" strokeWidth="1.4" />

      {/* Crimson Waist Tabard with Gold Cross Crest & Iron Chains */}
      <path d="M104 176 L136 176 L140 248 L120 264 L100 248 Z" fill="#8C1822" stroke="#090605" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M108 180 L132 180 L135 244 L120 256 L105 244 Z" fill="none" stroke="#C8A878" strokeWidth="1.2" strokeOpacity="0.8" />
      {/* Golden Cross Emblem */}
      <path d="M120 194 L120 236 M110 208 L130 208" stroke="#F0CC82" strokeWidth="4" strokeLinecap="square" />
      <path d="M120 194 L120 236 M110 208 L130 208" stroke="#090605" strokeWidth="1" strokeLinecap="square" />
      {/* Hanging Iron Chains */}
      <g stroke="#7C7780" strokeWidth="1.8" fill="none">
        <path d="M98 182 C92 198, 90 218, 94 236" strokeDasharray="4 3" />
        <path d="M142 182 C148 198, 150 218, 146 236" strokeDasharray="4 3" />
      </g>

      {/* Side Tassets (Hip Armor Plates) */}
      <path d="M84 166 L104 172 L100 208 L80 200 Z" fill="#211E25" stroke="#090605" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M86 171 L101 176 L98 202" fill="none" stroke="#9C7A4C" strokeWidth="1.4" />
      <path d="M156 166 L136 172 L140 208 L160 200 Z" fill="#211E25" stroke="#090605" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M154 171 L139 176 L142 202" fill="none" stroke="#9C7A4C" strokeWidth="1.4" />

      {/* Heavy Obsidian-Iron Cuirass with Molten Magma Cracks */}
      <path
        d="M84 102 L156 102 L148 172 L120 182 L92 172 Z"
        fill="#1F1C22"
        stroke="#090605"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Bronze Trim & Sculpted Breastplate Ridge */}
      <path d="M92 108 L148 108 L141 164 L120 174 L99 164 Z" fill="#28242C" stroke="#9C7A4C" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M120 108 L120 174" stroke="#090605" strokeWidth="2.4" />
      <path d="M94 128 L120 138 L146 128" fill="none" stroke="#9C7A4C" strokeWidth="1.8" />
      {/* Glowing Crimson-Orange Lava Cracks */}
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M108 118 L114 134 L106 149 L115 162" stroke="#FF4A24" strokeWidth="2.2" />
        <path d="M132 119 L126 135 L134 148 L125 161" stroke="#FF4A24" strokeWidth="2.2" />
        <path d="M114 134 L126 135" stroke="#FF8C2B" strokeWidth="1.6" />
        <path d="M106 149 L101 154 M134 148 L139 154" stroke="#FF6B2B" strokeWidth="1.4" />
      </g>
      {/* Heavy Belt & Bronze Skull Buckle */}
      <path d="M88 164 L152 164 L150 178 L90 178 Z" fill="#3A281A" stroke="#090605" strokeWidth="2.6" />
      <rect x="111" y="162" width="18" height="18" rx="2" fill="#9C7A4C" stroke="#090605" strokeWidth="2.2" />
      <circle cx="120" cy="171" r="4" fill="#D92626" stroke="#090605" strokeWidth="1.2" />

      {/* Left Armored Arm & Gauntlet */}
      <path d="M154 114 L174 122 L176 174 L160 176 L152 138 Z" fill="#1E1C21" stroke="#090605" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M159 170 L177 170 L175 198 L158 196 Z" fill="#2A262E" stroke="#9C7A4C" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M167 176 L166 192" stroke="#FF4A24" strokeWidth="1.3" />

      {/* Right Armored Arm (Holding Greatsword) */}
      <path d="M86 114 L66 126 L62 172 L78 174 L88 138 Z" fill="#1E1C21" stroke="#090605" strokeWidth="2.8" strokeLinejoin="round" />

      {/* Diagonal Blazing Serrated Crimson Greatsword (Right Hand) */}
      <g>
        {/* Soft crimson fire aura around blade */}
        <path d="M40 218 L188 46" stroke="#FF3B24" strokeWidth="14" strokeLinecap="round" opacity="0.24" />
        {/* Serrated Dragon-Tooth Blade */}
        <path
          d="M196 34 L188 54 L178 60 L178 69 L166 74 L166 84 L152 90 L152 100 L136 108 L136 118 L120 128 L86 170 L72 158 L108 116 L118 100 L128 102 L134 86 L144 88 L150 72 L160 74 L166 58 L176 60 L184 42 Z"
          fill="#221C22"
          stroke="#090605"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Glowing Crimson Core Edge */}
        <path d="M192 39 L84 162" stroke={`url(#${bladeId})`} strokeWidth="5.2" strokeLinecap="round" />
        <path d="M190 41 L88 158" stroke="#FFE2B0" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
        {/* Ornate Horned Bronze Crossguard */}
        <path d="M62 148 L96 178" stroke="#090605" strokeWidth="10" strokeLinecap="round" />
        <path d="M62 148 L96 178" stroke="#9C7A4C" strokeWidth="5" strokeLinecap="round" />
        <circle cx="79" cy="163" r="4.2" fill="#FF4D29" stroke="#090605" strokeWidth="1.5" />
        {/* Hilt & Pommel */}
        <path d="M48 200 L74 170" stroke="#090605" strokeWidth="9" strokeLinecap="round" />
        <path d="M48 200 L74 170" stroke="#6E1820" strokeWidth="4.2" strokeLinecap="round" />
        <circle cx="44" cy="204" r="5" fill="#9C7A4C" stroke="#090605" strokeWidth="2.2" />
      </g>

      {/* Right Armored Gauntlet gripping Hilt */}
      <path d="M56 168 L79 164 L82 188 L59 194 Z" fill="#2A262E" stroke="#090605" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M61 174 L76 171 M62 181 L77 178" stroke="#9C7A4C" strokeWidth="1.6" strokeLinecap="round" />

      {/* Fierce Black-Iron Lion-Head Pauldrons (Left & Right Shoulders) */}
      {/* Right shoulder (viewer's left) */}
      <g>
        <path
          d="M52 104 L62 88 L80 84 L96 96 L94 126 L72 132 L54 118 Z"
          fill="#221E26"
          stroke="#090605"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M58 106 L67 94 L82 92 L90 102 L86 122 L70 124 Z" fill="#322C36" stroke="#9C7A4C" strokeWidth="1.5" strokeLinejoin="round" />
        {/* Lion glowing crimson eyes */}
        <path d="M66 105 L73 107 L68 110 Z" fill="#FF3B24" />
        <path d="M82 105 L76 107 L81 110 Z" fill="#FF3B24" />
        <path d="M68 115 L74 118 L80 115" stroke="#090605" strokeWidth="2" fill="none" />
      </g>
      {/* Left shoulder (viewer's right) */}
      <g>
        <path
          d="M188 104 L178 88 L160 84 L144 96 L146 126 L168 132 L186 118 Z"
          fill="#221E26"
          stroke="#090605"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M182 106 L173 94 L158 92 L150 102 L154 122 L170 124 Z" fill="#322C36" stroke="#9C7A4C" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M174 105 L167 107 L172 110 Z" fill="#FF3B24" />
        <path d="M158 105 L164 107 L159 110 Z" fill="#FF3B24" />
        <path d="M172 115 L166 118 L160 115" stroke="#090605" strokeWidth="2" fill="none" />
      </g>

      {/* Deep Crimson Layered Neck Scarf */}
      <path
        d="M90 88 C108 98, 132 98, 150 88 L154 106 C134 116, 106 116, 86 106 Z"
        fill="#9E1B24"
        stroke="#090605"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path d="M92 98 C110 106, 130 106, 148 98" stroke="#5A0E16" strokeWidth="2.2" fill="none" />

      {/* Head & Fierce Face */}
      <path
        d="M100 54 L140 54 L138 82 L120 96 L102 82 Z"
        fill="#D9C3B0"
        stroke="#090605"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Heavy Darkest Dungeon brow shadow */}
      <path d="M101 58 L139 58 L137 74 L120 71 L103 74 Z" fill="#2A1F1D" opacity="0.88" />
      {/* Sharp determined glowing eyes */}
      <path d="M107 67 L116 69 L109 71 Z" fill="#FFF1D6" />
      <path d="M133 67 L124 69 L131 71 Z" fill="#FFF1D6" />
      <circle cx="112" cy="69" r="1.4" fill="#FF4D29" />
      <circle cx="128" cy="69" r="1.4" fill="#FF4D29" />
      {/* Stern mouth line */}
      <path d="M113 84 L127 83" stroke="#5E3E32" strokeWidth="1.6" strokeLinecap="round" />

      {/* Fluffy Spiky Silver-White Hair */}
      <path
        d="M92 66 L82 54 L94 48 L88 32 L106 38 L112 20 L124 34 L136 22 L138 38 L156 32 L148 48 L160 56 L146 66 L140 56 L132 64 L124 52 L114 62 L106 54 L98 66 Z"
        fill={`url(#${hairId})`}
        stroke="#090605"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Crisp hair strand ink & highlight lines */}
      <path d="M114 28 L118 48 M132 30 L128 48 M98 42 L106 52 M146 42 L138 52" stroke="#6E7582" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M104 38 L112 26 M128 34 L134 26" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
};

type StrikeMode = 'reforge' | 'temper';

interface AnvilStrikeParticle {
  id: number;
  kind: 'streak' | 'ember';
  x: number;
  y: number;
  grav: number;
  rot: number;
  tilt: number;
  len: number;
  size: number;
  color: string;
  dur: number;
  delay: number;
}

function buildStrikeParticles(seed: number, mode: StrikeMode): AnvilStrikeParticle[] {
  const count = mode === 'temper' ? 38 : 26;
  const palette =
    mode === 'temper'
      ? ['#FFFBE6', '#FFE074', '#FF9F2E', '#FF6320', '#FF3B1F']
      : ['#FFFCEB', '#FFE488', '#FFB33B', '#FF7E26'];
  const list: AnvilStrikeParticle[] = [];

  for (let i = 0; i < count; i++) {
    // Deterministic pseudo-random per burst seed for crisp variation without flicker
    const s1 = Math.sin((seed * 73 + i * 19.13) * 1.37) * 43758.5453;
    const r1 = s1 - Math.floor(s1);
    const s2 = Math.sin((seed * 41 + i * 31.71) * 2.11) * 24634.6345;
    const r2 = s2 - Math.floor(s2);
    const s3 = Math.sin((seed * 97 + i * 11.97) * 0.91) * 19371.1923;
    const r3 = s3 - Math.floor(s3);

    // Fan bias upward & outward like a real hammer strike spraying across an anvil
    const angleDeg = -170 + (i / Math.max(1, count - 1)) * 160 + (r1 - 0.5) * 34;
    const rad = (angleDeg * Math.PI) / 180;
    const dist =
      mode === 'temper'
        ? 95 + r2 * 195
        : 75 + r2 * 145;
    const x = Math.cos(rad) * dist;
    const y = Math.sin(rad) * dist - (mode === 'temper' ? 28 : 16);
    const isStreak = i % 3 !== 2;

    list.push({
      id: i,
      kind: isStreak ? 'streak' : 'ember',
      x,
      y,
      grav: 58 + r3 * 68,
      rot: angleDeg,
      tilt: (x >= 0 ? 1 : -1) * (16 + r3 * 24),
      len: mode === 'temper' ? 16 + r1 * 18 : 12 + r1 * 13,
      size: mode === 'temper' ? 3.5 + r2 * 3.5 : 3 + r2 * 2.5,
      color: palette[Math.floor(r3 * palette.length) % palette.length],
      dur: isStreak ? 500 + r2 * 260 : 680 + r2 * 320,
      delay: r1 * 70,
    });
  }
  return list;
}

const AnvilStrikeBurst: React.FC<{
  strikeKey: number;
  mode: StrikeMode;
  className?: string;
}> = ({ strikeKey, mode, className = '' }) => {
  const [active, setActive] = useState<{ key: number; mode: StrikeMode } | null>(null);

  useEffect(() => {
    if (strikeKey <= 0) return;
    setActive({ key: strikeKey, mode });
    const t = window.setTimeout(() => setActive(null), 1080);
    return () => window.clearTimeout(t);
  }, [strikeKey, mode]);

  const particles = useMemo(() => {
    if (!active) return [];
    return buildStrikeParticles(active.key, active.mode);
  }, [active]);

  if (!active) return null;

  const isTemper = active.mode === 'temper';

  return (
    <span
      key={active.key}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-40 ${className}`}
    >
      {/* White-hot radial hammer impact bloom */}
      <span
        className="dd-anvil-flash absolute rounded-full"
        style={{
          width: isTemper ? '220px' : '165px',
          height: isTemper ? '220px' : '165px',
          background: isTemper
            ? 'radial-gradient(circle, rgba(255,250,220,0.92) 0%, rgba(255,148,38,0.62) 34%, rgba(230,52,28,0.28) 62%, transparent 78%)'
            : 'radial-gradient(circle, rgba(255,252,228,0.85) 0%, rgba(255,180,62,0.5) 38%, rgba(217,104,24,0.16) 66%, transparent 80%)',
        }}
      />

      {/* Primary hot-gold shockwave ring */}
      <span
        className="dd-anvil-shockwave absolute rounded-full"
        style={{
          width: isTemper ? '68px' : '54px',
          height: isTemper ? '68px' : '54px',
          border: `${isTemper ? '3px' : '2px'} solid ${isTemper ? '#FFE38A' : '#FDE68A'}`,
          boxShadow: isTemper
            ? '0 0 22px rgba(255, 118, 28, 0.9), inset 0 0 14px rgba(255, 224, 130, 0.7)'
            : '0 0 16px rgba(255, 162, 42, 0.75)',
        }}
      />

      {/* Secondary crimson outer ring on temper */}
      {isTemper && (
        <span
          className="dd-anvil-shockwave absolute rounded-full"
          style={{
            width: '48px',
            height: '48px',
            border: '2px solid rgba(255, 86, 36, 0.85)',
            animationDelay: '70ms',
          }}
        />
      )}

      {/* High-density spark streaks & gravity-arc embers */}
      {particles.map((p) =>
        p.kind === 'streak' ? (
          <span
            key={p.id}
            className="dd-anvil-streak absolute rounded-full"
            style={
              {
                width: `${p.len}px`,
                height: isTemper ? '2.6px' : '2px',
                background: `linear-gradient(90deg, transparent 0%, ${p.color} 55%, #FFFFFF 100%)`,
                boxShadow: `0 0 ${isTemper ? 10 : 7}px ${p.color}`,
                animationDelay: `${p.delay}ms`,
                '--sx': `${p.x.toFixed(1)}px`,
                '--sy': `${p.y.toFixed(1)}px`,
                '--sgrav': `${p.grav.toFixed(1)}px`,
                '--srot': `${p.rot.toFixed(1)}deg`,
                '--stilt': `${p.tilt.toFixed(1)}deg`,
                '--sdur': `${Math.round(p.dur)}ms`,
              } as React.CSSProperties
            }
          />
        ) : (
          <span
            key={p.id}
            className="dd-anvil-ember absolute rounded-[1px]"
            style={
              {
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 ${isTemper ? 12 : 8}px ${p.color}`,
                animationDelay: `${p.delay}ms`,
                '--ex': `${p.x.toFixed(1)}px`,
                '--ey': `${p.y.toFixed(1)}px`,
                '--egrav': `${p.grav.toFixed(1)}px`,
                '--edur': `${Math.round(p.dur)}ms`,
              } as React.CSSProperties
            }
          />
        )
      )}
    </span>
  );
};

export const AnvilWorkshopPanel: React.FC<AnvilWorkshopPanelProps> = ({
  meta,
  allGearList,
  selectedEntry,
  pendingReforge,
  salvageProgress,
  anvilSparkKey,
  onSelectGear,
  onEquipGear,
  onUnequipSlot,
  onRollBaseReforge,
  onApplyBaseReforge,
  onSetPendingReforge,
  onTemperGear,
  onTriggerSpark,
  onStartHoldSalvage,
  onCancelHoldSalvage,
}) => {
  const [filterSlot, setFilterSlot] = useState<FilterSlot>('all');
  const [strikeState, setStrikeState] = useState<{ seq: number; mode: StrikeMode }>({
    seq: 0,
    mode: 'reforge',
  });
  const [shakingMode, setShakingMode] = useState<StrikeMode | null>(null);
  const shakeTimerRef = React.useRef<number | null>(null);

  const fireAnvilStrike = (mode: StrikeMode) => {
    setStrikeState((prev) => ({ seq: prev.seq + 1, mode }));
    setShakingMode(null);
    onTriggerSpark();
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
    }
    requestAnimationFrame(() => {
      setShakingMode(mode);
    });
    shakeTimerRef.current = window.setTimeout(
      () => {
        setShakingMode(null);
        shakeTimerRef.current = null;
      },
      mode === 'temper' ? 420 : 320
    );
  };

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  const filteredGear = useMemo(() => {
    if (filterSlot === 'all') return allGearList;
    return allGearList.filter((e) => e.gear.slot === filterSlot);
  }, [allGearList, filterSlot]);

  /* Pad grid to full rows of 6 (minimum 18 cells) for an authentic repository pit */
  const paddedCellCount = Math.max(18, Math.ceil(Math.max(1, filteredGear.length) / 6) * 6);
  const emptyCount = Math.max(0, paddedCellCount - filteredGear.length);

  /* Live derived hero stats matching engine.ts createFreshPlayer() */
  const equippedItems = (['weapon', 'armor', 'relic1', 'relic2'] as LoadoutSlot[])
    .map((s) => meta.loadout[s])
    .filter((g): g is LootGear => g !== null);

  const totalFlatAtk = equippedItems.reduce((sum, g) => sum + g.baseAtkFlat, 0);
  const weaponAtkPct = equippedItems.reduce((sum, g) => {
    const b = getEffectiveBaseRollBounds(g);
    return b.type === 'atk_add' ? sum + b.current : sum;
  }, 0);
  const keenEdgePct = (meta.upgrades.keenEdge ?? 0) * 4;
  const totalAtkPct = weaponAtkPct + keenEdgePct;

  const armorHpBonus = equippedItems.reduce((sum, g) => {
    const b = getEffectiveBaseRollBounds(g);
    return b.type === 'hp_add' ? sum + Math.round(b.current) : sum;
  }, 0);
  const hasThornPlate = equippedItems.some((g) => g.affixes.some((a) => a.key === 'thorn_heavy_plate'));
  const hasCrimsonHeart = equippedItems.some((g) => g.affixes.some((a) => a.key === 'crimson_heart_pendant'));
  let totalMaxHp = 120 + (meta.upgrades.vitality ?? 0) * 15 + armorHpBonus + (hasThornPlate ? 20 : 0);
  if (hasCrimsonHeart) {
    totalMaxHp = Math.max(30, Math.round(totalMaxHp * 0.7));
  }
  const totalCorruption = equippedItems.reduce((sum, g) => sum + g.corruption, 0);
  const activeTags = Array.from(new Set(equippedItems.flatMap((g) => g.tags))) as BuildTag[];

  const renderPaperDollSlot = (slotKey: LoadoutSlot, slotLabel: string, fallbackFilter: GearSlot) => {
    const gear = meta.loadout[slotKey];
    const isSelected = Boolean(gear && selectedEntry?.gear.id === gear.id);
    const rv = gear ? resolveAnvilRarityVisual(gear) : null;
    const lv = gear?.enhanceLevel ?? 0;

    return (
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiClick();
            if (gear) {
              if (!pendingReforge || isSelected) {
                onCancelHoldSalvage();
                onSelectGear(gear.id);
              }
            } else {
              setFilterSlot(fallbackFilter);
            }
          }}
          title={gear ? `${gear.name}（点击调整）` : `点击筛选${slotLabel}`}
          className="relative w-[78px] h-[78px] sm:w-[82px] sm:h-[82px] rounded-[3px] flex items-center justify-center transition-all cursor-pointer dd-cell-pit"
          style={{
            border: `2px solid ${
              isSelected ? '#F5D594' : rv ? rv.border : 'rgba(140, 109, 70, 0.52)'
            }`,
            boxShadow: isSelected
              ? 'inset 0 0 18px rgba(245, 213, 148, 0.34), 0 0 14px rgba(217, 155, 67, 0.5)'
              : rv
                ? `inset 0 0 14px ${rv.glow}, 0 3px 10px rgba(0, 0, 0, 0.72)`
                : 'inset 0 3px 10px rgba(0, 0, 0, 0.92)',
          }}
        >
          {gear ? (
            <>
              <GearHandDrawnSvg gear={gear} className="w-[56px] h-[56px]" />
              <span className="absolute top-1 right-1 px-1 py-0 text-[10px] leading-[14px] font-bold rounded-[2px] dd-slot-stamp">
                装
              </span>
              <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[12px] leading-none font-mono-num font-bold dd-forge-number">
                +{lv}
              </span>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center gap-1 opacity-50">
              {fallbackFilter === 'weapon' ? (
                <Sword className="w-6 h-6 text-[#8C6D46]" />
              ) : fallbackFilter === 'armor' ? (
                <Shield className="w-6 h-6 text-[#8C6D46]" />
              ) : (
                <Skull className="w-6 h-6 text-[#8C6D46]" />
              )}
              <span className="text-[11px] text-[#C8B89A]">空槽</span>
            </div>
          )}
        </button>
        <span className="text-[12.5px] font-serif text-[#E8DEC8] tracking-wide">
          {slotLabel}
        </span>
      </div>
    );
  };

  return (
    <div
      className={`space-y-4 min-w-0 ${
        shakingMode === 'temper'
          ? 'dd-anvil-shake-heavy'
          : shakingMode === 'reforge'
            ? 'dd-anvil-shake-light'
            : ''
      }`}
    >
      {/* Top Resource & Active Stream Readout Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-[#1C120E]/90 border border-[#8C6D46]/65 rounded-[3px] shadow-[inset_0_2px_10px_rgba(0,0,0,0.82)]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[14px] font-mono-num">
          <span className="flex items-center gap-1.5 text-[#F28C88] font-semibold">
            <Flame className="w-4 h-4 text-[#E04C3C]" />
            <span>血坛余烬</span>
            <span className="text-[#FFF3D6]">{meta.embers}</span>
          </span>
          <span className="flex items-center gap-1.5 text-[#F3DFB6] font-semibold">
            <Skull className="w-4 h-4 text-[#C8A878]" />
            <span>恶魔余烬</span>
            <span className="text-[#FFF3D6]">{meta.souls}</span>
          </span>
          <span className="text-[#E8DEC8]/90 text-[13px]">
            流派：
            {activeTags.length > 0 ? (
              activeTags.map((tag, idx) => (
                <span
                  key={tag}
                  style={{ color: BUILD_TAG_META[tag].color }}
                  className="font-semibold"
                >
                  {idx > 0 ? ' · ' : ''}
                  {BUILD_TAG_META[tag].label}
                </span>
              ))
            ) : (
              <span className="text-[#BFA98A]">暂无</span>
            )}
          </span>
        </div>

        {/* Unboxed Rarity Swatch Legend */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#E8DEC8]">
          {[
            { label: '凡品', color: '#6E747E' },
            { label: '史诗', color: '#8A4FFF' },
            { label: '暗金魔器', color: '#D9822B' },
            { label: '传说禁忌', color: '#D92626' },
          ].map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 inline-block border border-black"
                style={{ backgroundColor: item.color }}
              />
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Main Horizontal Dual-Column Bay: Left Repository Grid | Right Paper Doll */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,504px)_minmax(0,1fr)] gap-4 items-stretch min-w-0">
        {/* LEFT COLUMN: Filter Bar + 6-Column Large-Icon Dark Repository Grid */}
        <div className="relative flex flex-col gap-2.5 min-w-0">
          {/* Slot Icon Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_TABS.map((tab) => {
              const active = filterSlot === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setFilterSlot(tab.key);
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 text-[13.5px] font-serif font-bold rounded-[2px] border transition-all cursor-pointer ${
                    active
                      ? 'dd-parchment-tab-active'
                      : 'bg-[#1C120E] border-[#8C6D46]/60 text-[#E8DEC8] hover:border-[#C8A878] hover:text-[#FFF3D6]'
                  }`}
                >
                  {tab.icon === 'weapon' && <Sword className="w-3.5 h-3.5" />}
                  {tab.icon === 'armor' && <Shield className="w-3.5 h-3.5" />}
                  {tab.icon === 'relic' && <Skull className="w-3.5 h-3.5" />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <span className="ml-auto text-[12.5px] font-mono-num text-[#E8DEC8]/85 pr-1">
              {filteredGear.length} / {allGearList.length} 件
            </span>
          </div>

          {/* Recessed 6-Column Repository Grid Pit */}
          <div className="relative dd-recessed-grid rounded-[3px] p-3 flex-1 min-w-0">
            <GothicDiamondCorner className="absolute -top-1.5 -left-1.5" />
            <GothicDiamondCorner className="absolute -top-1.5 -right-1.5" />
            <GothicDiamondCorner className="absolute -bottom-1.5 -left-1.5" />
            <GothicDiamondCorner className="absolute -bottom-1.5 -right-1.5" />

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-[348px] overflow-y-auto overflow-x-hidden pr-0.5">
              {filteredGear.map(({ gear, equippedSlot }) => {
                const rv = resolveAnvilRarityVisual(gear);
                const isSelected = selectedEntry?.gear.id === gear.id;
                const lv = gear.enhanceLevel ?? 0;

                return (
                  <button
                    key={`${equippedSlot ?? 'stash'}-${gear.id}`}
                    type="button"
                    disabled={Boolean(pendingReforge && !isSelected)}
                    title={`${gear.name} +${lv}（${GEAR_SLOT_LABELS[gear.slot]} · ${rv.label}）`}
                    onClick={() => {
                      soundEngine.playUiClick();
                      onCancelHoldSalvage();
                      onSelectGear(gear.id);
                    }}
                    className={`relative aspect-square min-h-[68px] max-w-[76px] w-full mx-auto rounded-[2px] flex items-center justify-center transition-all dd-cell-pit ${
                      pendingReforge && !isSelected ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer hover:brightness-115'
                    }`}
                    style={{
                      border: `2px solid ${isSelected ? '#F7DC9C' : rv.border}`,
                      boxShadow: isSelected
                        ? `inset 0 0 18px ${rv.glow}, 0 0 12px rgba(247, 220, 156, 0.52)`
                        : `inset 0 0 12px ${rv.glow}, inset 0 2px 6px rgba(0, 0, 0, 0.9)`,
                    }}
                  >
                    <GearHandDrawnSvg gear={gear} className="w-[54px] h-[54px]" />

                    {equippedSlot && (
                      <span className="absolute top-[2px] right-[2px] px-[3px] py-0 text-[10px] leading-[13px] font-bold rounded-[1px] dd-slot-stamp">
                        装
                      </span>
                    )}

                    <span className="absolute bottom-[2px] left-1/2 -translate-x-1/2 text-[12px] leading-none font-mono-num font-bold dd-forge-number">
                      +{lv}
                    </span>
                  </button>
                );
              })}

              {/* Recessed Empty Stone Filler Cells */}
              {Array.from({ length: emptyCount }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  aria-hidden="true"
                  className="aspect-square min-h-[68px] max-w-[76px] w-full mx-auto rounded-[2px] dd-cell-pit border border-[#3E2C22]/75 opacity-70"
                />
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Full-Body 「沉铁持剑者」 Paper Doll & Flanking 4 Slots */}
        <div className="relative dd-recessed-grid rounded-[3px] p-4 flex flex-col justify-between gap-3 min-w-0">
          <GothicDiamondCorner className="absolute -top-1.5 -left-1.5" />
          <GothicDiamondCorner className="absolute -top-1.5 -right-1.5" />
          <GothicDiamondCorner className="absolute -bottom-1.5 -left-1.5" />
          <GothicDiamondCorner className="absolute -bottom-1.5 -right-1.5" />

          <div className="text-center border-b border-[#8C6D46]/35 pb-2">
            <div className="font-serif text-[16px] font-bold text-[#F3DFB6] tracking-[0.06em]">
              沉铁持剑者
            </div>
            <div className="text-[12px] text-[#C8B89A] font-serif">
              Ironweight Swordbearer · 当前穿戴
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 sm:gap-5 my-auto py-1">
            {/* Left Vertical Pair: Relic 1 & Relic 2 */}
            <div className="flex flex-col gap-5 shrink-0">
              {renderPaperDollSlot('relic1', '魔器槽 1', 'relic')}
              {renderPaperDollSlot('relic2', '魔器槽 2', 'relic')}
            </div>

            {/* Central Antique-Bronze Framed Portrait Window */}
            <div className="relative w-[184px] sm:w-[214px] h-[246px] sm:h-[285px] dd-portrait-frame rounded-[3px] overflow-hidden shrink-0">
              <SwordbearerFullBodySvg />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 shadow-[inset_0_0_24px_rgba(0,0,0,0.68)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[3px] border border-[#C8A878]/40"
              />
            </div>

            {/* Right Vertical Pair: Weapon & Armor */}
            <div className="flex flex-col gap-5 shrink-0">
              {renderPaperDollSlot('weapon', '主武器槽', 'weapon')}
              {renderPaperDollSlot('armor', '重甲槽', 'armor')}
            </div>
          </div>

          {/* Portrait Bottom Combat Summary Badges */}
          <div className="pt-2.5 border-t border-[#8C6D46]/35 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[14px] font-mono-num">
            <span className="inline-flex items-center gap-1.5 text-[#E8DEC8]" title="含基础生命、生命强化与重甲词条">
              <Shield className="w-4 h-4 text-[#8AB4E8]" />
              <span>生命</span>
              <span className="text-[#FFF3D6] font-bold">{totalMaxHp}</span>
              {armorHpBonus > 0 && (
                <span className="text-[#8AD8A0] text-[12.5px]">(甲+{armorHpBonus})</span>
              )}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#E8DEC8]" title="含主武器/遗器攻击加成与利刃强化">
              <Sword className="w-4 h-4 text-[#E6A254]" />
              <span>攻击</span>
              <span className="text-[#FFF3D6] font-bold">+{totalFlatAtk}</span>
              {totalAtkPct > 0 && (
                <span className="text-[#F5D594] text-[12.5px]">(+{totalAtkPct.toFixed(1)}%)</span>
              )}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 ${
                totalCorruption > 0 ? 'text-[#F28C88]' : 'text-[#C8B89A]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>初始腐蚀 {totalCorruption}</span>
            </span>
          </div>
        </div>
      </div>

      {/* BOTTOM INTERACTIVE AGED CREAM PARCHMENT FORGING DETAIL CARD */}
      <div
        className={`relative dd-parchment-card rounded-[3px] p-4 sm:p-5 min-w-0 ${
          shakingMode ? 'dd-card-forge-pulse' : ''
        }`}
      >
        <AnvilStrikeBurst
          strikeKey={strikeState.seq > 0 ? strikeState.seq : anvilSparkKey}
          mode={strikeState.mode}
        />

        {selectedEntry ? (
          (() => {
            const gear = selectedEntry.gear;
            const rv = resolveAnvilRarityVisual(gear);
            const rInfo = RARITY_META[gear.rarity];
            const bounds = getEffectiveBaseRollBounds(gear);
            const fmtVal = (v: number) =>
              bounds.unit === ' HP' ? `${Math.round(v)} HP` : `${v.toFixed(1)}%`;

            const span = Math.max(0.1, bounds.max - bounds.min);
            const pct = Math.max(0, Math.min(100, ((bounds.current - bounds.min) / span) * 100));
            const reforgeCost = getReforgeCost(gear);
            const canReforge =
              !pendingReforge &&
              meta.embers >= reforgeCost.embers &&
              meta.souls >= reforgeCost.souls;

            const curLv = gear.enhanceLevel ?? 0;
            const isMax = curLv >= MAX_ENHANCE_LEVEL;
            const nextCost = !isMax ? TEMPER_COSTS[curLv + 1] : null;
            const canTemper =
              !pendingReforge &&
              nextCost !== null &&
              meta.embers >= nextCost.embers &&
              meta.souls >= nextCost.souls;

            const emberYield = getSalvageEmberYield(gear);
            const isEquipped = Boolean(selectedEntry.equippedSlot);

            return (
              <div className="space-y-3.5">
                {/* Parchment Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#6B4D2B]/40">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="relative w-14 h-14 rounded-[3px] flex items-center justify-center shrink-0 dd-cell-pit"
                      style={{ border: `2px solid ${rv.border}` }}
                    >
                      <GearHandDrawnSvg gear={gear} className="w-11 h-11" />
                      {strikeState.seq > 0 && (
                        <AnvilStrikeBurst
                          strikeKey={strikeState.seq}
                          mode={strikeState.mode}
                          className="scale-75"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <h3
                          className="text-[20px] font-serif font-bold tracking-wide"
                          style={{ color: rv.inkText }}
                        >
                          {gear.name}
                          {curLv > 0 ? ` +${curLv}` : ''}
                        </h3>
                        <span className="text-[13px] font-serif text-[#5C3F23]">
                          {GEAR_SLOT_LABELS[gear.slot]} ·{' '}
                          {rv.label === rInfo.label ? rv.label : `${rv.label}（${rInfo.label}）`}
                        </span>
                      </div>
                      <div className="text-[13.5px] font-mono-num text-[#3D2716] mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-0.5">
                        <span>固定攻击 +{gear.baseAtkFlat}</span>
                        <span>腐蚀值 +{gear.corruption}</span>
                        <span>{isEquipped ? `当前穿戴：${GEAR_SLOT_LABELS[gear.slot]}` : '当前位于仓库'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Cost Quick-Read on Right */}
                  <div className="text-right text-[13px] font-mono-num text-[#4B311B] leading-snug">
                    <div>
                      重铸：{reforgeCost.embers} 血坛余烬 / {reforgeCost.souls} 恶魔余烬
                    </div>
                    <div>
                      {isMax
                        ? '淬火：已达满级上限'
                        : `淬火 +${curLv + 1}：${nextCost?.embers} 血坛余烬 / ${nextCost?.souls} 恶魔余烬`}
                    </div>
                  </div>
                </div>

                {/* Middle Grid: Reforgeable Base Bar + Locked Core Affixes */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {/* Reforgeable Stat Bar */}
                  <div className="p-3 bg-[#CDB48B]/60 border border-[#7A5934]/55 rounded-[2px] space-y-2">
                    <div className="flex items-center justify-between text-[14px]">
                      <span className="font-serif font-bold text-[#2F1C0E]">
                        可洗练 · {bounds.label}
                      </span>
                      <span className="font-mono-num font-bold text-[#1C120E]">
                        +{fmtVal(bounds.current)}
                      </span>
                    </div>
                    <div className="h-3 bg-[#24160E] border border-[#6E4F2C] rounded-[2px] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#8F4314] via-[#C86E1D] to-[#E5A93D] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[12px] font-mono-num text-[#4A311B]">
                      <span>下限 +{fmtVal(bounds.min)}</span>
                      <span>档位 {Math.round(pct)}%</span>
                      <span>上限 +{fmtVal(bounds.max)}</span>
                    </div>

                    {pendingReforge && pendingReforge.gearId === gear.id && (
                      <div className="pt-2 mt-1 border-t border-[#7A5934]/45 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[13.5px] font-mono-num flex items-center gap-2">
                          <span className="text-[#4A311B]">旧值 +{fmtVal(pendingReforge.prevRoll)}</span>
                          <span className="text-[#7A5934]">→</span>
                          <span
                            className={`font-bold ${
                              pendingReforge.nextRoll > pendingReforge.prevRoll
                                ? 'text-[#1B5E2E]'
                                : pendingReforge.nextRoll < pendingReforge.prevRoll
                                  ? 'text-[#8F1B1B]'
                                  : 'text-[#24160E]'
                            }`}
                          >
                            新值 +{fmtVal(pendingReforge.nextRoll)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playUiClick();
                              onApplyBaseReforge(pendingReforge.gearId, pendingReforge.nextRoll);
                              onSetPendingReforge(null);
                            }}
                            className="gothic-iron-btn gothic-iron-btn-gold px-3 py-1 text-[13px] font-serif font-bold"
                          >
                            替换新值
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playUiClick();
                              onSetPendingReforge(null);
                            }}
                            className="gothic-iron-btn px-3 py-1 text-[13px] font-serif"
                          >
                            保留旧值
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Locked Core Mechanism Affixes */}
                  <div className="p-3 bg-[#CDB48B]/60 border border-[#7A5934]/55 rounded-[2px] space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[14px] font-serif font-bold text-[#2F1C0E]">
                      <Lock className="w-3.5 h-3.5 text-[#6B4A23]" />
                      <span>锁定不可变 · 核心流派机制</span>
                    </div>
                    <div className="space-y-1">
                      {gear.affixes.map((a, idx) => (
                        <div key={idx} className="text-[13.5px] leading-snug text-[#2D1C10]">
                          <span className="font-bold text-[#6E2614]">{a.label}</span>
                          <span> · {a.summary}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4 Side-by-Side Bottom Action Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  {/* 1. Equip / Unequip */}
                  <button
                    type="button"
                    disabled={Boolean(pendingReforge)}
                    onClick={() => {
                      soundEngine.playUiClick();
                      if (isEquipped && selectedEntry.equippedSlot) {
                        onUnequipSlot(selectedEntry.equippedSlot);
                      } else {
                        onEquipGear(gear.id);
                      }
                    }}
                    className={`gothic-iron-btn ${
                      isEquipped ? '' : 'gothic-iron-btn-gold'
                    } py-2.5 px-3 text-[14px] font-serif font-bold`}
                  >
                    {isEquipped ? '卸下装备' : '穿戴装备'}
                  </button>

                  {/* 2. Reforge */}
                  <button
                    type="button"
                    disabled={!canReforge}
                    onClick={() => {
                      const res = onRollBaseReforge(gear.id);
                      if (res) {
                        soundEngine.playAnvilStrike();
                        fireAnvilStrike('reforge');
                        onSetPendingReforge({ gearId: gear.id, ...res });
                      }
                    }}
                    className="gothic-iron-btn py-2.5 px-3 text-[14px] font-serif font-bold"
                  >
                    重铸数值
                  </button>

                  {/* 3. Temper */}
                  <button
                    type="button"
                    disabled={!canTemper}
                    onClick={() => {
                      const ok = onTemperGear(gear.id);
                      if (ok) {
                        soundEngine.playAnvilStrike();
                        fireAnvilStrike('temper');
                      }
                    }}
                    className="gothic-iron-btn gothic-iron-btn-gold py-2.5 px-3 text-[14px] font-serif font-bold"
                  >
                    {isMax ? '淬火已满级' : `淬火强化 +${curLv + 1}`}
                  </button>

                  {/* 4. Hold-to-Salvage */}
                  <button
                    type="button"
                    disabled={isEquipped || Boolean(pendingReforge)}
                    title={
                      isEquipped
                        ? '卸下后方可分解'
                        : `长按 0.8 秒分解：+${emberYield} 血坛余烬 / +${gear.salvageValue} 恶魔余烬`
                    }
                    onPointerDown={() => {
                      if (!isEquipped) onStartHoldSalvage(gear.id);
                    }}
                    onPointerUp={onCancelHoldSalvage}
                    onPointerLeave={onCancelHoldSalvage}
                    onPointerCancel={onCancelHoldSalvage}
                    className="gothic-iron-btn gothic-iron-btn-blood relative overflow-hidden py-2.5 px-3 text-[14px] font-serif font-bold select-none"
                  >
                    <span
                      className="absolute inset-y-0 left-0 bg-[#E62E2E]/70 pointer-events-none"
                      style={{ width: `${Math.round(salvageProgress * 100)}%` }}
                    />
                    <span className="relative z-10">
                      {isEquipped
                        ? '卸下可分解'
                        : salvageProgress > 0
                          ? '长按分解中...'
                          : `长按分解`}
                    </span>
                  </button>
                </div>
              </div>
            );
          })()
        ) : (
          <div className="py-8 text-center text-[14px] font-serif text-[#4A311B]">
            请先在左侧仓库或右侧配装槽中选择一件装备。
          </div>
        )}
      </div>
    </div>
  );
};
