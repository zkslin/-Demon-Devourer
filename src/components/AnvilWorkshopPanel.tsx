import React, { useMemo, useState } from 'react';
import { Flame, Lock, Shield, Skull, Sword } from 'lucide-react';
import swordbearerPortrait from '../assets/images/ironweight_swordbearer_portrait_1798075137229.jpg';
import { soundEngine } from '../game/audio';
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
import { SparkBurst } from './GothicUI';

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
  const lv = gear.enhanceLevel ?? 0;
  const isForbidden =
    gear.rarity === 'cursed' &&
    (lv >= 3 || /猩红|血|忌|锯|灾|噬/.test(gear.name) || gear.corruption >= 14);

  if (isForbidden) {
    return {
      border: '#D92626',
      glow: 'rgba(217, 38, 38, 0.42)',
      label: '传说禁忌',
      inkText: '#7D1212',
      isForbidden: true,
    };
  }
  switch (gear.rarity) {
    case 'cursed':
      return {
        border: '#D9822B',
        glow: 'rgba(217, 130, 43, 0.36)',
        label: '暗金魔器',
        inkText: '#8A4810',
        isForbidden: false,
      };
    case 'epic':
      return {
        border: '#8A4FFF',
        glow: 'rgba(138, 79, 255, 0.36)',
        label: '史诗',
        inkText: '#4F249E',
        isForbidden: false,
      };
    case 'rare':
      return {
        border: '#4B8CE8',
        glow: 'rgba(75, 140, 232, 0.3)',
        label: '精良',
        inkText: '#1F4B8A',
        isForbidden: false,
      };
    default:
      return {
        border: '#6E747E',
        glow: 'rgba(138, 146, 160, 0.22)',
        label: '凡品',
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

/* Hand-drawn high-contrast inline SVG gear icon with school halo */
export const GearHandDrawnSvg: React.FC<{
  gear: LootGear;
  className?: string;
}> = ({ gear, className = 'w-11 h-11' }) => {
  const rv = resolveAnvilRarityVisual(gear);
  const primaryTag = gear.tags[0];
  const halo = primaryTag ? BUILD_TAG_META[primaryTag].color : rv.border;
  const accent = gear.rarity === 'common' ? '#D6D8DC' : rv.border;

  if (gear.slot === 'weapon') {
    const isScythe = /镰|噬|收割/.test(gear.name);
    const isClaw = /爪|裂|刃/.test(gear.name) && !/重剑|长剑|大剑/.test(gear.name);
    if (isScythe) {
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`halo-${gear.id}`} cx="50%" cy="46%" r="50%">
              <stop offset="0%" stopColor={halo} stopOpacity="0.48" />
              <stop offset="100%" stopColor={halo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="28" fill={`url(#halo-${gear.id})`} />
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
            <radialGradient id={`halo-${gear.id}`} cx="50%" cy="48%" r="50%">
              <stop offset="0%" stopColor={halo} stopOpacity="0.48" />
              <stop offset="100%" stopColor={halo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="28" fill={`url(#halo-${gear.id})`} />
          <path d="M22 44 L14 14 C22 21, 27 31, 28 42 Z" fill="#2A262D" stroke="#090605" strokeWidth="3" strokeLinejoin="round" />
          <path d="M32 45 L32 9 C38 19, 39 32, 37 44 Z" fill="#353139" stroke="#090605" strokeWidth="3" strokeLinejoin="round" />
          <path d="M41 44 L50 16 C49 27, 47 36, 44 45 Z" fill="#2A2626" stroke="#090605" strokeWidth="3" strokeLinejoin="round" />
          <path d="M20 42 L44 42 L42 52 L22 52 Z" fill="#3B2C20" stroke="#090605" strokeWidth="3" strokeLinejoin="round" />
          <path d="M18 22 L24 38 M33 16 L34 38 M47 23 L42 39" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <circle cx="32" cy="47" r="2.6" fill={accent} stroke="#090605" strokeWidth="1" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`halo-${gear.id}`} cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor={halo} stopOpacity="0.52" />
            <stop offset="100%" stopColor={halo} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="28" fill={`url(#halo-${gear.id})`} />
        <path
          d="M49 9 L53 16 L28 41 L23 36 L44 15 Z"
          fill="#2B2830"
          stroke="#090605"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path d="M48 12 L27 36" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M17 31 L33 47" stroke="#090605" strokeWidth="6.8" strokeLinecap="round" />
        <path d="M17 31 L33 47" stroke="#9C7A4C" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M12 52 L23 41" stroke="#090605" strokeWidth="7" strokeLinecap="round" />
        <path d="M12 52 L23 41" stroke="#5E2124" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="11" cy="53" r="3.4" fill="#8C6D46" stroke="#090605" strokeWidth="2" />
        <circle cx="25" cy="39" r="2.6" fill={accent} stroke="#090605" strokeWidth="1" />
      </svg>
    );
  }

  if (gear.slot === 'armor') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`halo-${gear.id}`} cx="50%" cy="48%" r="50%">
            <stop offset="0%" stopColor={halo} stopOpacity="0.48" />
            <stop offset="100%" stopColor={halo} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="28" fill={`url(#halo-${gear.id})`} />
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
        <radialGradient id={`halo-${gear.id}`} cx="50%" cy="48%" r="50%">
          <stop offset="0%" stopColor={halo} stopOpacity="0.54" />
          <stop offset="100%" stopColor={halo} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="28" fill={`url(#halo-${gear.id})`} />
      <path d="M32 8 L46 22 L42 46 L32 56 L22 46 L18 22 Z" fill="#1D1720" stroke="#090605" strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M32 13 L42 24 L38 43 L32 50 L26 43 L22 24 Z" fill="#2A1E24" stroke="#C8A878" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M32 18 L39 30 L32 42 L25 30 Z" fill={accent} stroke="#090605" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M29 28 L32 22 L35 28" stroke="#FFF4D6" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="15" cy="24" r="2.2" fill="#8C6D46" stroke="#090605" strokeWidth="1.2" />
      <circle cx="49" cy="24" r="2.2" fill="#8C6D46" stroke="#090605" strokeWidth="1.2" />
    </svg>
  );
};

/* Inline SVG silhouette fallback if portrait fails to load */
const SwordbearerSilhouetteFallback: React.FC = () => (
  <svg viewBox="0 0 240 320" className="w-full h-full object-cover" aria-hidden="true">
    <defs>
      <radialGradient id="sb-bg" cx="50%" cy="38%" r="65%">
        <stop offset="0%" stopColor="#4A1A1A" stopOpacity="0.65" />
        <stop offset="100%" stopColor="#120D0B" stopOpacity="1" />
      </radialGradient>
    </defs>
    <rect width="240" height="320" fill="url(#sb-bg)" />
    <path d="M62 110 C42 150, 32 220, 26 300 L214 300 C206 218, 198 150, 178 110 Z" fill="#7E1620" stroke="#090605" strokeWidth="4" />
    <path d="M78 106 L162 106 L152 248 L88 248 Z" fill="#1E1C21" stroke="#9C7A4C" strokeWidth="3" />
    <circle cx="120" cy="70" r="26" fill="#E2E4E9" stroke="#090605" strokeWidth="3.5" />
    <path d="M180 42 L192 52 L148 265 L138 256 Z" fill="#D92626" stroke="#090605" strokeWidth="3" />
  </svg>
);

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
  const [portraitError, setPortraitError] = useState(false);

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
    <div className="space-y-4 min-w-0">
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
            <div className="relative w-[178px] sm:w-[206px] aspect-[3/4] dd-portrait-frame rounded-[3px] overflow-hidden shrink-0">
              {portraitError ? (
                <SwordbearerSilhouetteFallback />
              ) : (
                <img
                  src={swordbearerPortrait}
                  alt="沉铁持剑者全身立绘"
                  referrerPolicy="no-referrer"
                  onError={() => setPortraitError(true)}
                  className="w-full h-full object-cover object-top select-none"
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 shadow-[inset_0_0_24px_rgba(0,0,0,0.68)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[3px] border border-[#C8A878]/35"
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
      <div className="relative dd-parchment-card rounded-[3px] p-4 sm:p-5 min-w-0">
        <SparkBurst burstKey={anvilSparkKey} />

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
                      className="w-14 h-14 rounded-[3px] flex items-center justify-center shrink-0 dd-cell-pit"
                      style={{ border: `2px solid ${rv.border}` }}
                    >
                      <GearHandDrawnSvg gear={gear} className="w-11 h-11" />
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
                          {GEAR_SLOT_LABELS[gear.slot]} · {rv.label}（{rInfo.label}）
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
                        onTriggerSpark();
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
                        onTriggerSpark();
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
