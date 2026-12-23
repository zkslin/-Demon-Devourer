import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Flame, Shield, Skull, Lock, Trophy, BookOpen, Sword, Gem, Heart, Sparkles } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { AbyssPactPanel, TriOriginAltarPanel } from './DemonSkillTreePanel';
import { CampGreyboxScene, CampStationId } from './CampGreyboxScene';
import {
  GothicButton,
  GothicHeading,
  GothicPanel,
  GrimoireSpread,
  MonsterInkArt,
  SparkBurst,
  WaxSeal,
} from './GothicUI';
import {
  ACHIEVEMENT_POOL,
  ALTAR_CAPACITY_PER_ORIGIN,
  ALTAR_ORIGIN_ORDER,
  BESTIARY_DEFS,
  BUILD_TAG_META,
  FORM_META,
  GEAR_SLOT_LABELS,
  getAbyssDepth,
  getAchievementProgress,
  getBlacksmithDialogue,
  getEffectiveBaseRollBounds,
  getOriginActivePoints,
  getReforgeCost,
  getSalvageEmberYield,
  MAX_ENHANCE_LEVEL,
  RARITY_META,
  TEMPER_COSTS,
  WEAPON_META,
  WEAPON_ORDER,
} from '../game/data';
import {
  AbyssPactKey,
  AccessibilitySettings,
  AchievementCategory,
  AltarNodeId,
  BlacksmithDialogueEntry,
  BuildTag,
  EnemyKind,
  LoadoutSlot,
  LootGear,
  MetaProgression,
  OriginId,
  PowerForm,
  WeaponType,
} from '../game/types';

interface PendingReforge {
  gearId: string;
  prevRoll: number;
  nextRoll: number;
  min: number;
  max: number;
  label: string;
}

interface TitleScreenProps {
  meta: MetaProgression;
  settings: AccessibilitySettings;
  onStartRun: (form: PowerForm, weapon: WeaponType) => void;
  onBuyUpgrade: (key: 'vitality' | 'keenEdge' | 'swiftStep') => void;
  onEquipGear: (gearId: string, preferredSlot?: LoadoutSlot) => void;
  onUnequipSlot: (slot: LoadoutSlot) => void;
  onSalvageGear: (gearId: string) => void;
  onReforgeGear: (gearId: string) => void;
  onRollBaseReforge: (gearId: string) => Omit<PendingReforge, 'gearId'> | null;
  onApplyBaseReforge: (gearId: string, nextRoll: number) => void;
  onTemperGear: (gearId: string) => boolean;
  onMarkDialogueSeen: (dialogueId: string) => void;
  onClaimAchievement: (id: string) => void;
  onToggleAbyssPact: (key: AbyssPactKey) => void;
  onUnlockAltarNode: (id: AltarNodeId) => void;
  onToggleAltarNodeActive: (id: AltarNodeId, delta: 1 | -1) => void;
  onSaveAltarPreset: (origin: OriginId, slotIdx: 0 | 1 | 2) => void;
  onApplyAltarPreset: (origin: OriginId, slotIdx: 0 | 1 | 2) => void;
  onClearAltarActive: (origin: OriginId) => void;
  onResetAltarOrigin: (origin: OriginId) => void;
  onUpdateSettings: (patch: Partial<AccessibilitySettings>) => void;
}

const LOADOUT_SLOTS: { key: LoadoutSlot; label: string }[] = [
  { key: 'weapon', label: '主武器' },
  { key: 'relic1', label: '恶魔遗器 1' },
  { key: 'relic2', label: '恶魔遗器 2' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  meta,
  settings,
  onStartRun,
  onBuyUpgrade,
  onEquipGear,
  onUnequipSlot,
  onSalvageGear,
  onRollBaseReforge,
  onApplyBaseReforge,
  onTemperGear,
  onMarkDialogueSeen,
  onClaimAchievement,
  onToggleAbyssPact,
  onUnlockAltarNode,
  onToggleAltarNodeActive,
  onSaveAltarPreset,
  onApplyAltarPreset,
  onClearAltarActive,
  onResetAltarOrigin,
  onUpdateSettings,
}) => {
  const [showCamp, setShowCamp] = useState(false);
  const [showCampScene, setShowCampScene] = useState(false);
  const [singleStation, setSingleStation] = useState<Exclude<CampStationId, 'depart' | 'exit'> | null>(null);
  const [showAbyssPact, setShowAbyssPact] = useState(false);
  const [campTab, setCampTab] = useState<'loadout' | 'skills' | 'forge' | 'achievements' | 'bestiary'>('loadout');
  const [achFilter, setAchFilter] = useState<'all' | AchievementCategory>('all');
  const [selectedMonsterKind, setSelectedMonsterKind] = useState<EnemyKind>('skeleton');
  const [selectedAchId, setSelectedAchId] = useState<string | null>(null);
  const [anvilSparkKey, setAnvilSparkKey] = useState(0);
  const [selectedStartForm, setSelectedStartForm] = useState<PowerForm>('human');
  const [selectedStartWeapon, setSelectedStartWeapon] = useState<WeaponType>('dagger');
  const [activeDialogue, setActiveDialogue] = useState<BlacksmithDialogueEntry | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<'A' | 'B' | null>(null);
  const [selectedGearId, setSelectedGearId] = useState<string | null>(null);
  const [pendingReforge, setPendingReforge] = useState<PendingReforge | null>(null);
  const [salvageProgress, setSalvageProgress] = useState(0);
  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);

  const npcDialogue = activeDialogue ?? getBlacksmithDialogue(meta);

  const unlockedAchIds = meta.unlockedAchievements ?? [];
  const claimedAchIds = meta.claimedAchievements ?? [];
  const unclaimedAchCount = ACHIEVEMENT_POOL.filter(
    (a) =>
      (unlockedAchIds.includes(a.id) || getAchievementProgress(meta, a) >= a.target) &&
      !claimedAchIds.includes(a.id)
  ).length;
  const discoveredBestiaryCount = BESTIARY_DEFS.filter(
    (b) => meta.bestiary?.[b.kind]?.encountered || (meta.bestiary?.[b.kind]?.kills ?? 0) > 0
  ).length;
  const totalBestiaryKills = BESTIARY_DEFS.reduce(
    (sum, b) => sum + (meta.bestiary?.[b.kind]?.kills ?? 0),
    0
  );

  const equippedEntries = LOADOUT_SLOTS.map(({ key, label }) => ({
    slot: key,
    label,
    gear: meta.loadout[key],
  })).filter((e): e is { slot: LoadoutSlot; label: string; gear: LootGear } => e.gear !== null);

  const seenGearIds = new Set<string>();
  const allGearList: Array<{ gear: LootGear; equippedSlot: LoadoutSlot | null }> = [
    ...equippedEntries.map((e) => ({ gear: e.gear, equippedSlot: e.slot })),
    ...meta.stash.map((g) => ({ gear: g, equippedSlot: null as LoadoutSlot | null })),
  ].filter(({ gear }) => {
    if (seenGearIds.has(gear.id)) return false;
    seenGearIds.add(gear.id);
    return true;
  });

  const selectedEntry =
    allGearList.find((e) => e.gear.id === selectedGearId) ?? allGearList[0] ?? null;

  const cancelHoldSalvage = () => {
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    holdStartRef.current = null;
    setSalvageProgress(0);
  };

  useEffect(() => {
    return () => {
      if (holdRafRef.current !== null) {
        cancelAnimationFrame(holdRafRef.current);
      }
    };
  }, []);

  const startHoldSalvage = (gearId: string) => {
    if (pendingReforge) return;
    cancelHoldSalvage();
    holdStartRef.current = performance.now();
    const tick = (now: number) => {
      if (holdStartRef.current === null) return;
      const pct = Math.min(1, (now - holdStartRef.current) / 800);
      setSalvageProgress(pct);
      if (pct >= 1) {
        cancelHoldSalvage();
        onSalvageGear(gearId);
        setSelectedGearId(null);
        return;
      }
      holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  };

  const openCamp = (tab: 'loadout' | 'skills' | 'forge' | 'achievements' | 'bestiary' = 'loadout') => {
    soundEngine.playUiClick();
    setActiveDialogue(getBlacksmithDialogue(meta));
    setSelectedChoice(null);
    setPendingReforge(null);
    cancelHoldSalvage();
    setSelectedGearId(meta.loadout.weapon?.id ?? meta.stash[0]?.id ?? null);
    setCampTab(tab);
    setSingleStation(null);
    setShowCamp(true);
  };

  const openCampGreybox = () => {
    soundEngine.playUiClick();
    setActiveDialogue(getBlacksmithDialogue(meta));
    setSelectedChoice(null);
    setPendingReforge(null);
    cancelHoldSalvage();
    setSelectedGearId(meta.loadout.weapon?.id ?? meta.stash[0]?.id ?? null);
    setShowCamp(false);
    setSingleStation(null);
    setShowCampScene(true);
  };

  const handleCampStationInteract = (station: CampStationId) => {
    if (station === 'depart') {
      setSingleStation(null);
      setShowCampScene(false);
      onStartRun(selectedStartForm, selectedStartWeapon);
      return;
    }
    if (station === 'exit') {
      setSingleStation(null);
      setShowCampScene(false);
      return;
    }
    if (station === 'blacksmith') {
      setActiveDialogue(getBlacksmithDialogue(meta));
      setSelectedChoice(null);
    }
    if (station === 'anvil') {
      cancelHoldSalvage();
      setPendingReforge(null);
      setSelectedGearId(meta.loadout.weapon?.id ?? meta.stash[0]?.id ?? null);
    }
    setSingleStation(station);
  };

  const activeAbyssPacts = meta.abyssPacts ?? [];
  const abyssDepth = getAbyssDepth(activeAbyssPacts);
  const totalAltarActivePts = ALTAR_ORIGIN_ORDER.reduce(
    (sum, origin) => sum + getOriginActivePoints(meta.altarActive, origin),
    0
  );
  const maxAltarActivePts = ALTAR_CAPACITY_PER_ORIGIN * ALTAR_ORIGIN_ORDER.length;

  const closeCamp = () => {
    cancelHoldSalvage();
    setPendingReforge(null);
    if (singleStation !== null) {
      setSingleStation(null);
      return;
    }
    setShowCamp(false);
    setActiveDialogue(null);
    setSelectedChoice(null);
  };

  const isSingleStationMode = singleStation !== null;
  const activeModalSection: Exclude<CampStationId, 'depart' | 'exit'> =
    singleStation ??
    (campTab === 'skills'
      ? 'altar'
      : campTab === 'loadout'
        ? 'anvil'
        : campTab);

  const singleStationMeta: Record<
    Exclude<CampStationId, 'depart' | 'exit'>,
    { title: string; subtitle: string; maxWidth: string; accent?: 'flame' }
  > = {
    blacksmith: {
      title: '铁匠莫尔',
      subtitle: '营地对话与事件记录',
      maxWidth: 'max-w-2xl',
    },
    anvil: {
      title: '铁砧工坊 · 配装与淬火',
      subtitle: `恶魔余烬 ${meta.embers} · 深渊魂烬 ${meta.souls} · 仓库魔器 ${meta.stash.length} 件`,
      maxWidth: 'max-w-5xl',
    },
    altar: {
      title: '三源祭坛 · 45节点',
      subtitle: `圣辉结晶 ${meta.celestialCrystals ?? 0} · 恶魔余烬 ${meta.embers} · 荒古兽魂 ${meta.primalSouls ?? 0}`,
      maxWidth: 'max-w-5xl',
    },
    forge: {
      title: '强化与设置',
      subtitle: `深渊魂烬 ${meta.souls} · 局外锻造与战斗反馈选项`,
      maxWidth: 'max-w-4xl',
    },
    achievements: {
      title: '成就魔典',
      subtitle: '印记进度与奖励领取',
      maxWidth: 'max-w-5xl',
    },
    bestiary: {
      title: '怪物掉落图鉴',
      subtitle: `已收录 ${discoveredBestiaryCount}/${BESTIARY_DEFS.length} · 总斩杀 ${totalBestiaryKills}`,
      maxWidth: 'max-w-5xl',
    },
    pact: {
      title: '深渊契约 · 热度难度',
      subtitle: '自由勾选高难度词缀，每提升 1 级深渊深度，恶魔余烬获取 +15%，并抬高遗物初始基础属性保底下限。',
      maxWidth: 'max-w-3xl',
      accent: 'flame',
    },
  };

  const handleChooseOption = (choice: 'A' | 'B') => {
    setSelectedChoice(choice);
    if (npcDialogue.id.startsWith('DLG_STORY_')) {
      onMarkDialogueSeen(npcDialogue.id);
    }
  };

  const handleNextDialogue = () => {
    setSelectedChoice(null);
    setActiveDialogue(getBlacksmithDialogue(meta));
  };

  const equippedList = LOADOUT_SLOTS.map((s) => meta.loadout[s.key]).filter((g): g is LootGear => g !== null);
  const totalFlatAtk = equippedList.reduce((sum, g) => sum + g.baseAtkFlat, 0);
  const totalCorruption = equippedList.reduce((sum, g) => sum + g.corruption, 0);
  const activeTags = Array.from(new Set(equippedList.flatMap((g) => g.tags))) as BuildTag[];

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between p-6 md:p-10 bg-gradient-to-r from-[#09080b]/92 via-[#09080b]/68 to-transparent">
      {/* Top Quiet Meta Strip */}
      <div className="flex items-center justify-between text-xs text-[#a8a29e]">
        <div className="flex flex-wrap items-center gap-3 font-mono-num">
          <span>深渊魂烬：{meta.souls}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#D8B86B]">圣辉结晶：{meta.celestialCrystals ?? 0}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#E34A45]">恶魔余烬：{meta.embers}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#a3b874]">荒古兽魂：{meta.primalSouls ?? 0}</span>
          <span aria-hidden="true">·</span>
          <span>通关：{meta.runsCompleted}</span>
          <span aria-hidden="true">·</span>
          <span>最高：第 {meta.bestFloor} 层</span>
        </div>

        <button
          type="button"
          onClick={() => onUpdateSettings({ muted: !settings.muted })}
          className="flex items-center gap-2 px-3 py-1.5 text-xs text-[#d6d3d1] border border-[#2e2936] bg-[#131117]/90 hover:border-[#d97706] transition-colors cursor-pointer"
        >
          {settings.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          <span>{settings.muted ? '已静音' : '音效开启'}</span>
        </button>
      </div>

      {/* Main Hero Lockup (Left-weighted so live animated knight & Three Sources monoliths remain visible!) */}
      <div className="max-w-xl my-auto">
        {/* Bespoke Inline SVG Gothic Crest */}
        <div className="mb-4">
          <svg
            width="56"
            height="56"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="text-[#d97706]"
          >
            <path d="M32 4L38 14L32 58L26 14L32 4Z" stroke="currentColor" strokeWidth="1.8" fill="#1c1917" />
            <path d="M20 20H44" stroke="#e7e5e4" strokeWidth="2.2" strokeLinecap="square" />
            <circle cx="16" cy="36" r="5" stroke="#eab308" strokeWidth="1.5" />
            <circle cx="32" cy="36" r="5" stroke="#f59e0b" strokeWidth="1.5" />
            <circle cx="48" cy="36" r="5" stroke="#ef4444" strokeWidth="1.5" />
          </svg>
        </div>

        <p className="text-xs tracking-[0.26em] text-[#d4af6e] font-serif uppercase mb-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          Demon Devourer
        </p>
        <GothicHeading as="h1" className="text-5xl md:text-6xl tracking-[0.08em] leading-tight mb-3">
          噬魔者
        </GothicHeading>
        <p className="text-sm md:text-base text-[#d6ccb8] leading-relaxed mb-7 max-w-md drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
          每一击都有重量，每一种力量都有自己的战斗方式。在随机地牢中读招、闪避、反击，以三源力量改写你的战斗法则。
        </p>

        {/* Primary CTA & Camp Button */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <GothicButton
            variant="gold"
            onClick={() => {
              soundEngine.playUiClick();
              onStartRun(selectedStartForm, selectedStartWeapon);
            }}
            className="px-8 py-3 text-sm font-serif font-bold tracking-[0.08em]"
          >
            开始征途{abyssDepth > 0 ? ` · 深度${abyssDepth}` : ''}
          </GothicButton>

          <GothicButton
            variant={abyssDepth > 0 ? 'blood' : 'iron'}
            onClick={() => {
              soundEngine.playUiClick();
              setShowAbyssPact(true);
            }}
            className="flex items-center gap-2 px-4 py-3 text-sm font-serif font-semibold"
          >
            <Flame className={`w-4 h-4 ${abyssDepth > 0 ? 'text-[#FF8A2B]' : 'text-[#fbbf24]'}`} />
            <span>深渊契约</span>
            {abyssDepth > 0 ? (
              <span className="px-1.5 py-0.5 text-[10px] font-bold font-mono-num bg-[#FF5400] text-[#0c0a09] rounded-[2px]">
                {abyssDepth}级
              </span>
            ) : meta.runsCompleted >= 1 ? (
              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#C8A878] text-[#0c0a09] rounded-[2px]">
                推荐
              </span>
            ) : null}
          </GothicButton>

          <GothicButton
            variant="iron"
            onClick={() => openCamp('skills')}
            className="flex items-center gap-2 px-4 py-3 text-sm font-serif font-semibold"
          >
            <Sparkles className="w-4 h-4 text-[#D8B86B]" />
            <span>三源祭坛</span>
            {totalAltarActivePts > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#1f1812] border border-[#D8B86B]/55 text-[#f3dfb6] rounded-[2px]">
                {totalAltarActivePts}/{maxAltarActivePts}
              </span>
            )}
          </GothicButton>

          <GothicButton
            variant="iron"
            onClick={openCampGreybox}
            className="px-5 py-3 text-sm font-serif font-medium"
          >
            营地整备与设置
          </GothicButton>

          <GothicButton
            variant="iron"
            onClick={() => openCamp(unclaimedAchCount > 0 ? 'achievements' : 'bestiary')}
            className="flex items-center gap-2 px-4 py-3 text-sm font-serif font-medium"
          >
            <Trophy className="w-4 h-4 text-[#fbbf24]" />
            <span>成就与图鉴</span>
            {unclaimedAchCount > 0 && (
              <>
                <span className="ml-0.5 px-1.5 py-0.5 text-[10px] font-bold font-mono-num bg-[#E62E2E] text-white rounded-[2px]">
                  {unclaimedAchCount}
                </span>
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#FF1E42] ring-2 ring-[#0B0A0D]" />
              </>
            )}
          </GothicButton>
        </div>

        {/* Optional Starting Form Quick Switch (Human by default, or test Three Sources right away) */}
        <div className="border-t border-[#292430] pt-4 max-w-md">
          <div className="text-xs text-[#9ca3af] mb-2">出征初始形态（地牢第二室亦可于三源祭坛抉择）</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['human', 'wolf', 'sacred', 'demon'] as PowerForm[]).map((f) => {
              const active = selectedStartForm === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setSelectedStartForm(f)}
                  className={`px-2.5 py-2 text-xs text-left border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#211c27] border-[#d97706] text-[#fef3c7]'
                      : 'bg-[#110f15]/85 border-[#292430] text-[#a8a29e] hover:border-[#524a5e]'
                  }`}
                >
                  <div className="font-semibold truncate">{FORM_META[f].name.split(' · ')[1] || FORM_META[f].name}</div>
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 text-[11px] text-[#d6d3d1] leading-snug">
            <span className="font-semibold" style={{ color: FORM_META[selectedStartForm].accentColor }}>
              {FORM_META[selectedStartForm].tagline}
            </span>
            <span className="text-[#a8a29e]"> · {FORM_META[selectedStartForm].ruleTitle}</span>
          </div>
          <div className="text-xs text-[#9ca3af] mt-3 mb-2">出征初始武器（非战斗时可按 1 / 2 / 3 切换）</div>
          <div className="grid grid-cols-3 gap-2">
            {WEAPON_ORDER.map((w) => {
              const info = WEAPON_META[w];
              const active = selectedStartWeapon === w;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => setSelectedStartWeapon(w)}
                  title={`${info.tagline} · ${info.passive}`}
                  className={`px-2.5 py-2 text-xs text-left border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#211c27] border-[#d97706] text-[#fef3c7]'
                      : 'bg-[#110f15]/85 border-[#292430] text-[#a8a29e] hover:border-[#524a5e]'
                  }`}
                >
                  <div className="font-semibold truncate" style={{ color: active ? info.color : undefined }}>
                    [{info.hotkey}] {info.name}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 text-[11px] text-[#a8a29e] leading-snug">
            {WEAPON_META[selectedStartWeapon].passive}
          </div>
        </div>
      </div>

      {/* Single Bright Control-Hint Line (debug F3 lives inside Settings) */}
      <div className="inline-block w-fit px-3 py-1.5 bg-[#0c0a10]/80 border border-[#2d2638] text-xs text-[#e7e5e4] font-mono-num tracking-wide">
        <span className="text-[#fbbf24] font-semibold">WASD</span> 移动 · <span className="text-[#fbbf24] font-semibold">鼠标</span> 瞄准 · <span className="text-[#fbbf24] font-semibold">左键/J</span> 连击(长按巨镰旋风) · <span className="text-[#fbbf24] font-semibold">1-3</span> 切换武器 · <span className="text-[#fbbf24] font-semibold">右键/Q</span> 重击 · <span className="text-[#fbbf24] font-semibold">E</span> 突进斩 · <span className="text-[#fbbf24] font-semibold">R/4</span> 形态 · <span className="text-[#fbbf24] font-semibold">V/X</span> 恶魔变身 · <span className="text-[#fbbf24] font-semibold">Space</span> 闪避 · <span className="text-[#fbbf24] font-semibold">F</span> 交互
      </div>

      {/* Walkable Greybox Camp Scene (opened exclusively by 营地整备与设置) */}
      {showCampScene && (
        <CampGreyboxScene
          meta={meta}
          paused={isSingleStationMode}
          onInteractStation={handleCampStationInteract}
          onExitToTitle={() => {
            setSingleStation(null);
            setShowCampScene(false);
          }}
        />
      )}

      {/* Camp Meta-Progression, Blacksmith Anvil Workbench, Grimoire & Accessibility Modal */}
      {(showCamp || isSingleStationMode) && (
        <div
          data-camp-modal="true"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-3 sm:p-4 overflow-y-auto backdrop-blur-[2px]"
        >
          <GothicPanel
            className={`w-full ${isSingleStationMode ? singleStationMeta[activeModalSection].maxWidth : 'max-w-5xl'} max-h-[93vh] overflow-y-auto`}
            innerClassName="p-5 md:p-6"
            accent={isSingleStationMode ? singleStationMeta[activeModalSection].accent : undefined}
            cornerSize="lg"
          >
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#8C6D46]/40">
              <div>
                <GothicHeading as="h2" className="text-xl sm:text-2xl">
                  {isSingleStationMode
                    ? singleStationMeta[activeModalSection].title
                    : '灰烬营地 · 铁砧重铸与魔典藏室'}
                </GothicHeading>
                <p className="text-xs text-[#c7b9a5] mt-1 font-mono-num">
                  {isSingleStationMode ? (
                    singleStationMeta[activeModalSection].subtitle
                  ) : (
                    <>
                      深渊魂烬：<span className="text-[#fef3c7] font-semibold">{meta.souls}</span>
                      <span className="mx-2 text-[#8C6D46]">·</span>
                      恶魔余烬：<span className="text-[#ff8a8a] font-semibold">{meta.embers}</span>
                      <span className="mx-2 text-[#8C6D46]">·</span>
                      仓库魔器：{meta.stash.length} 件
                    </>
                  )}
                </p>
              </div>
              <GothicButton
                variant="iron"
                onClick={() => { soundEngine.playUiClick(); closeCamp(); }}
                className="px-4 py-1.5 text-xs font-serif"
              >
                返回
              </GothicButton>
            </div>

            {/* Reactive Camp NPC Branching Dialogue Panel (clean parchment inset) */}
            {(!isSingleStationMode || activeModalSection === 'blacksmith') && (
              <div className="mb-4 px-4 py-3 gothic-stone-slot border border-[#8C6D46]/45 rounded-[3px]">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-serif font-bold text-[#e5c58e] tracking-wide">
                  {npcDialogue.speaker}
                </div>
                {npcDialogue.id.startsWith('DLG_STORY_') && (
                  <span className="text-[10px] text-[#c7b9a5]">营地事件</span>
                )}
              </div>
              <p className="text-xs text-[#efe6d5] leading-relaxed mt-1">“{npcDialogue.text}”</p>

              {npcDialogue.optionA && npcDialogue.optionB && !selectedChoice && (
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleChooseOption('A')}
                    className="gothic-iron-btn px-3 py-1.5 text-left text-xs justify-start"
                  >
                    <span className="text-[#fbbf24] font-serif font-bold mr-1.5">A.</span>
                    <span className="truncate">{npcDialogue.optionA}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChooseOption('B')}
                    className="gothic-iron-btn px-3 py-1.5 text-left text-xs justify-start"
                  >
                    <span className="text-[#fbbf24] font-serif font-bold mr-1.5">B.</span>
                    <span className="truncate">{npcDialogue.optionB}</span>
                  </button>
                </div>
              )}

              {selectedChoice && (
                <div className="mt-2.5 pt-2 border-t border-[#8C6D46]/25 space-y-1.5">
                  <div className="text-[11px] text-[#c7b9a5]">
                    你：「{selectedChoice === 'A' ? npcDialogue.optionA : npcDialogue.optionB}」
                  </div>
                  <p className="text-xs text-[#fef3c7] leading-relaxed">
                    “{selectedChoice === 'A' ? npcDialogue.replyA : npcDialogue.replyB}”
                  </p>
                  <div className="flex justify-end">
                    <GothicButton
                      variant="ghost"
                      onClick={handleNextDialogue}
                      className="px-3 py-1 text-[11px]"
                    >
                      继续
                    </GothicButton>
                  </div>
                </div>
              )}
              </div>
            )}

            {/* Tab Switcher (only shown in full Camp card mode) */}
            {!isSingleStationMode && (
            <div className="flex flex-wrap items-center gap-2 mb-5 border-b border-[#8C6D46]/30 pb-3">
              <GothicButton
                variant={campTab === 'loadout' ? 'gold' : 'iron'}
                onClick={() => { soundEngine.playUiClick(); setCampTab('loadout'); }}
                className="px-4 py-1.5 text-xs font-serif font-semibold"
              >
                铁砧工坊 · 配装与淬火
              </GothicButton>
              <GothicButton
                variant={campTab === 'skills' ? 'gold' : 'iron'}
                onClick={() => { soundEngine.playUiClick(); setCampTab('skills'); }}
                className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-serif font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D8B86B]" />
                <span>三源祭坛 · 45节点</span>
                <span className="text-[10px] font-mono-num text-[#fde68a]">
                  {totalAltarActivePts}/{maxAltarActivePts}
                </span>
              </GothicButton>
              <GothicButton
                variant={campTab === 'forge' ? 'gold' : 'iron'}
                onClick={() => { soundEngine.playUiClick(); setCampTab('forge'); }}
                className="px-4 py-1.5 text-xs font-serif font-semibold"
              >
                强化与设置
              </GothicButton>
              <GothicButton
                variant={campTab === 'achievements' ? 'gold' : 'iron'}
                onClick={() => { soundEngine.playUiClick(); setCampTab('achievements'); }}
                className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-serif font-semibold"
              >
                <Trophy className="w-3.5 h-3.5 text-[#fbbf24]" />
                <span>成就魔典</span>
                {unclaimedAchCount > 0 && (
                  <span className="px-1.5 py-0.2 bg-[#E62E2E] text-white text-[10px] font-mono-num font-bold rounded-[2px]">
                    {unclaimedAchCount}
                  </span>
                )}
              </GothicButton>
              <GothicButton
                variant={campTab === 'bestiary' ? 'gold' : 'iron'}
                onClick={() => { soundEngine.playUiClick(); setCampTab('bestiary'); }}
                className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-serif font-semibold"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#93c5fd]" />
                <span>怪物掉落图鉴</span>
                <span className="text-[10px] font-mono-num text-[#d6ccb8]">
                  {discoveredBestiaryCount}/{BESTIARY_DEFS.length}
                </span>
              </GothicButton>
            </div>
            )}

            {activeModalSection === 'blacksmith' ? null : activeModalSection === 'pact' ? (
              <AbyssPactPanel
                meta={meta}
                onToggleAbyssPact={onToggleAbyssPact}
                onSwitchToSkills={() => setSingleStation('altar')}
                onStartWithPact={() => {
                  setSingleStation(null);
                  setShowCampScene(false);
                  onStartRun(selectedStartForm, selectedStartWeapon);
                }}
              />
            ) : activeModalSection === 'altar' ? (
              <TriOriginAltarPanel
                meta={meta}
                onUnlockNode={onUnlockAltarNode}
                onToggleActive={onToggleAltarNodeActive}
                onSavePreset={onSaveAltarPreset}
                onApplyPreset={onApplyAltarPreset}
                onClearActive={onClearAltarActive}
                onResetOrigin={onResetAltarOrigin}
                onSwitchToPacts={() => {
                  if (isSingleStationMode) {
                    setSingleStation('pact');
                  } else {
                    setShowCamp(false);
                    setShowAbyssPact(true);
                  }
                }}
              />
            ) : activeModalSection === 'anvil' ? (
              <div className="space-y-4">
                {meta.story.deathCount >= 1 && meta.embers > 0 && (
                  <div className="px-3.5 py-2 gothic-parchment text-[11px] text-[#fde68a]">
                    铁匠提示：① 左侧凹槽选中魔器上砧 → ② 右侧羊皮纸蓝图【淬火】提升上限 → ③ 【重铸数值】可自由保留旧值，零风险强化。
                  </div>
                )}

                {/* Active Loadout Summary Strip */}
                <div className="px-3.5 py-2 gothic-stone-slot border border-[#8C6D46]/45 rounded-[3px] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-4 font-mono-num">
                    <span className="text-[#f3dfb6]">基础攻击 +{totalFlatAtk}/15</span>
                    <span className={totalCorruption > 0 ? 'text-[#fb7185]' : 'text-[#b8aa96]'}>
                      初始污染 {totalCorruption}（T{Math.floor(totalCorruption / 20)}）
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#b8aa96]">激活流派:</span>
                    {activeTags.length > 0 ? (
                      activeTags.map((tag) => (
                        <span
                          key={tag}
                          style={{ color: BUILD_TAG_META[tag].color }}
                          className="text-[11px] font-semibold"
                        >
                          [{BUILD_TAG_META[tag].label}]
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-[#6b625a]">暂无</span>
                    )}
                  </div>
                </div>

                {/* Dual-Column Blacksmith Anvil Workbench */}
                <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-4 items-stretch">
                  {/* Left Column: Recessed Slate-Stone Gear Slot Grid */}
                  <div className="gothic-stone-slot border border-[#8C6D46]/55 rounded-[4px] p-3.5 flex flex-col">
                    <div className="flex items-center justify-between text-[11px] text-[#d4af6e] font-serif font-bold tracking-wider mb-2.5 pb-1.5 border-b border-[#8C6D46]/30">
                      <span>装备石槽 · 点击上砧</span>
                      <span className="font-mono-num text-[#c7b9a5]">{allGearList.length} 件</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-[430px] overflow-y-auto pr-1">
                      {allGearList.map(({ gear, equippedSlot }) => {
                        const rInfo = RARITY_META[gear.rarity];
                        const isSelected = selectedEntry?.gear.id === gear.id;
                        const primaryTag = gear.tags[0];
                        const tagColor = primaryTag ? BUILD_TAG_META[primaryTag].color : '#8C6D46';
                        const lv = gear.enhanceLevel ?? 0;

                        return (
                          <button
                            key={`${equippedSlot ?? 'stash'}-${gear.id}`}
                            type="button"
                            disabled={Boolean(pendingReforge && !isSelected)}
                            onClick={() => {
                              soundEngine.playUiClick();
                              cancelHoldSalvage();
                              setSelectedGearId(gear.id);
                            }}
                            className={`gothic-stone-slot w-full text-left p-2.5 rounded-[3px] border transition-all flex items-center gap-3 ${
                              isSelected
                                ? 'border-[#E5C58E] shadow-[inset_0_0_16px_rgba(255,140,26,0.22),0_0_14px_rgba(200,168,120,0.25)]'
                                : 'border-[#4a3c2f]/80 hover:border-[#8C6D46]'
                            } ${pendingReforge && !isSelected ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
                          >
                            {/* Gear Icon Badge glowing with primary school tag color */}
                            <div
                              className="relative w-11 h-11 shrink-0 rounded-[3px] border border-[#8C6D46]/70 flex items-center justify-center shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)]"
                              style={{
                                background: `radial-gradient(circle at 50% 45%, ${tagColor}55 0%, ${tagColor}18 58%, #100c0e 100%)`,
                                boxShadow: `inset 0 0 12px ${tagColor}44, 0 0 10px ${tagColor}2e`,
                              }}
                            >
                              {gear.slot === 'weapon' ? (
                                <Sword className="w-5 h-5" style={{ color: rInfo.color }} />
                              ) : (
                                <Gem className="w-5 h-5" style={{ color: rInfo.color }} />
                              )}
                              {lv > 0 && (
                                <span className="absolute -bottom-1 -right-1 px-1 text-[9px] font-mono-num font-bold bg-[#1a120b] border border-[#C8A878] text-[#fde68a] rounded-[2px]">
                                  +{lv}
                                </span>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span
                                  className="text-xs font-serif font-bold truncate"
                                  style={{ color: rInfo.color }}
                                >
                                  {gear.name}
                                </span>
                                {equippedSlot && (
                                  <span className="text-[9px] px-1 py-0.2 bg-[#3d2914] border border-[#C8A878]/70 text-[#fde68a] rounded-[2px] shrink-0 font-mono-num">
                                    已装
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center justify-between mt-1 text-[10px] text-[#b8aa96]">
                                <span>
                                  {GEAR_SLOT_LABELS[gear.slot]} · {rInfo.label}
                                </span>
                                {primaryTag && (
                                  <span className="font-semibold" style={{ color: tagColor }}>
                                    [{BUILD_TAG_META[primaryTag].label}]
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right Column: Scorched Parchment Blueprint on Iron Anvil */}
                  <div className="gothic-parchment relative rounded-[4px] p-5 flex flex-col justify-between gap-4">
                    {/* Subtle spark splash feedback anchored in center of anvil blueprint */}
                    <SparkBurst burstKey={anvilSparkKey} />

                    {selectedEntry ? (
                      (() => {
                        const gear = selectedEntry.gear;
                        const rInfo = RARITY_META[gear.rarity];
                        const bounds = getEffectiveBaseRollBounds(gear);
                        const reforgeCost = getReforgeCost(gear);
                        const span = Math.max(0.1, bounds.max - bounds.min);
                        const pct = Math.max(0, Math.min(100, ((bounds.current - bounds.min) / span) * 100));
                        const canReforge =
                          !pendingReforge &&
                          meta.embers >= reforgeCost.embers &&
                          meta.souls >= reforgeCost.souls;
                        const emberYield = getSalvageEmberYield(gear);
                        const curLv = gear.enhanceLevel ?? 0;
                        const isMax = curLv >= MAX_ENHANCE_LEVEL;
                        const nextCost = !isMax ? TEMPER_COSTS[curLv + 1] : null;
                        const canTemper =
                          !pendingReforge &&
                          nextCost !== null &&
                          meta.embers >= nextCost.embers &&
                          meta.souls >= nextCost.souls;
                        const primaryTag = gear.tags[0];
                        const tagColor = primaryTag ? BUILD_TAG_META[primaryTag].color : '#C8A878';

                        return (
                          <>
                            {/* Blueprint Header */}
                            <div className="pb-3 border-b border-[#8C6D46]/40 flex flex-wrap items-start justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div
                                  className="w-12 h-12 rounded-[3px] border border-[#C8A878]/80 flex items-center justify-center shrink-0"
                                  style={{
                                    background: `radial-gradient(circle, ${tagColor}50 0%, #140d0a 80%)`,
                                    boxShadow: `0 0 14px ${tagColor}38`,
                                  }}
                                >
                                  {gear.slot === 'weapon' ? (
                                    <Sword className="w-6 h-6" style={{ color: rInfo.color }} />
                                  ) : (
                                    <Gem className="w-6 h-6" style={{ color: rInfo.color }} />
                                  )}
                                </div>
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3
                                      className="text-lg font-bold font-serif tracking-wide"
                                      style={{ color: rInfo.color, textShadow: '0 2px 4px rgba(0,0,0,0.9)' }}
                                    >
                                      {gear.name}
                                      {bounds.enhanceLevel > 0 ? ` +${bounds.enhanceLevel}` : ''}
                                    </h3>
                                    <span className="text-[10px] text-[#d6ccb8] border border-[#8C6D46]/50 px-1.5 py-0.5 rounded-[2px]">
                                      {GEAR_SLOT_LABELS[gear.slot]} · {rInfo.label}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-[#c7b9a5] mt-1 font-mono-num">
                                    固定基础 +{gear.baseAtkFlat} · 污染值 +{gear.corruption}
                                    {selectedEntry.equippedSlot ? ' · 当前已穿戴' : ' · 位于仓库'}
                                  </div>
                                </div>
                              </div>

                              {selectedEntry.equippedSlot ? (
                                <GothicButton
                                  variant="iron"
                                  disabled={Boolean(pendingReforge)}
                                  onClick={() => {
                                    soundEngine.playUiClick();
                                    onUnequipSlot(selectedEntry.equippedSlot!);
                                  }}
                                  className="px-3.5 py-1.5 text-xs font-serif"
                                >
                                  卸下装备
                                </GothicButton>
                              ) : (
                                <GothicButton
                                  variant="gold"
                                  disabled={Boolean(pendingReforge)}
                                  onClick={() => {
                                    soundEngine.playUiClick();
                                    onEquipGear(gear.id);
                                  }}
                                  className="px-3.5 py-1.5 text-xs font-serif font-bold"
                                >
                                  穿戴上阵
                                </GothicButton>
                              )}
                            </div>

                            {/* Reforgeable Additive Base Stat */}
                            <div className="p-3.5 gothic-stone-slot rounded-[3px] border border-[#8C6D46]/45 space-y-2.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-[#d6ccb8] font-serif">可洗练 · 加法基础词条</span>
                                <span className="font-mono-num text-[#fef3c7] font-bold text-sm">
                                  {bounds.label} +{bounds.current.toFixed(1)}%
                                </span>
                              </div>
                              <div className="h-2.5 bg-[#0e0a0b] border border-[#5c4732] rounded-[2px] overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-[#8f4c12] via-[#d97706] to-[#fde047] transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[10px] font-mono-num text-[#b8aa96]">
                                <span>最小 {bounds.min.toFixed(1)}%</span>
                                <span>当前档位 {Math.round(pct)}%</span>
                                <span>上限 {bounds.max.toFixed(1)}%</span>
                              </div>

                              {/* Pending Reforge Keep / Replace Banner */}
                              {pendingReforge && pendingReforge.gearId === gear.id ? (
                                <div className="pt-2 border-t border-[#8C6D46]/35 flex flex-wrap items-center justify-between gap-2">
                                  <div className="text-xs font-mono-num flex items-center gap-3">
                                    <span className="text-[#b8aa96]">
                                      旧值 +{pendingReforge.prevRoll.toFixed(1)}%
                                    </span>
                                    <span className="text-[#8C6D46]">→</span>
                                    <span
                                      className={`font-bold ${
                                        pendingReforge.nextRoll > pendingReforge.prevRoll
                                          ? 'text-[#4ade80]'
                                          : pendingReforge.nextRoll < pendingReforge.prevRoll
                                            ? 'text-[#fb7185]'
                                            : 'text-[#fef3c7]'
                                      }`}
                                    >
                                      新值 +{pendingReforge.nextRoll.toFixed(1)}%
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <GothicButton
                                      variant="gold"
                                      onClick={() => {
                                        soundEngine.playUiClick();
                                        onApplyBaseReforge(pendingReforge.gearId, pendingReforge.nextRoll);
                                        setPendingReforge(null);
                                      }}
                                      className="px-3 py-1 text-[11px] font-serif font-bold"
                                    >
                                      替换新值
                                    </GothicButton>
                                    <GothicButton
                                      variant="iron"
                                      onClick={() => {
                                        soundEngine.playUiClick();
                                        setPendingReforge(null);
                                      }}
                                      className="px-3 py-1 text-[11px] font-serif"
                                    >
                                      保留旧值
                                    </GothicButton>
                                  </div>
                                </div>
                              ) : (
                                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[11px] text-[#c7b9a5] font-mono-num">
                                    重铸消耗：{reforgeCost.embers} 余烬 + {reforgeCost.souls} 魂烬
                                    {reforgeCost.mult > 1 ? ` (${reforgeCost.mult.toFixed(1)}×)` : ''}
                                  </span>
                                  <GothicButton
                                    variant="iron"
                                    sparkOnClick
                                    disabled={!canReforge}
                                    onClick={() => {
                                      const res = onRollBaseReforge(gear.id);
                                      if (res) {
                                        soundEngine.playAnvilStrike();
                                        setAnvilSparkKey((k) => k + 1);
                                        setPendingReforge({ gearId: gear.id, ...res });
                                      }
                                    }}
                                    className="px-4 py-1.5 text-xs font-serif font-bold tracking-wide"
                                  >
                                    重铸数值
                                  </GothicButton>
                                </div>
                              )}
                            </div>

                            {/* Locked Core Mechanism Affixes */}
                            <div className="p-3.5 bg-[#19110d]/85 border border-[#8C6D46]/65 rounded-[3px] space-y-2">
                              <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-[#e5c58e]">
                                <Lock className="w-3.5 h-3.5 text-[#C8A878]" />
                                <span>锁定不可变 · 核心流派机制</span>
                              </div>
                              <div className="space-y-1.5">
                                {gear.affixes.map((a, idx) => (
                                  <div key={idx} className="text-xs leading-relaxed">
                                    <span className="text-[#fde68a] font-semibold">{a.label}</span>
                                    <span className="text-[#dfd4c0]"> · {a.summary}</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Anvil Temper + Materials Strip */}
                            <div className="p-3.5 gothic-stone-slot rounded-[3px] border border-[#8C6D46]/45 flex flex-wrap items-center justify-between gap-3">
                              <div className="space-y-1 min-w-[200px] flex-1">
                                <div className="flex items-center gap-2 text-xs">
                                  <Flame className="w-3.5 h-3.5 text-[#FF5400]" />
                                  <span className="font-serif font-bold text-[#f3dfb6]">
                                    恶魔淬火 +{curLv} / +{MAX_ENHANCE_LEVEL}
                                  </span>
                                </div>
                                {isMax ? (
                                  <div className="text-[11px] text-[#4ade80]">
                                    已淬火至满级（权重加成 +15% · 上限 +60%）
                                  </div>
                                ) : (
                                  <div className="text-[11px] text-[#c7b9a5] font-mono-num">
                                    升至 +{curLv + 1}：上限 +20% / 权重 +5% · 耗 {nextCost?.embers} 余烬 + {nextCost?.souls} 魂烬
                                  </div>
                                )}
                              </div>

                              {!isMax && (
                                <GothicButton
                                  variant="gold"
                                  sparkOnClick
                                  disabled={!canTemper}
                                  onClick={() => {
                                    const ok = onTemperGear(gear.id);
                                    if (ok) {
                                      soundEngine.playAnvilStrike();
                                      setAnvilSparkKey((k) => k + 1);
                                    }
                                  }}
                                  className="px-5 py-2 text-xs font-serif font-bold tracking-wide"
                                >
                                  淬火至 +{curLv + 1}
                                </GothicButton>
                              )}
                            </div>

                            {/* Hold-to-Salvage Footer */}
                            <div className="pt-1 flex flex-wrap items-center justify-between gap-3 border-t border-[#8C6D46]/30">
                              <span className="text-[11px] text-[#b8aa96]">
                                {selectedEntry.equippedSlot
                                  ? '卸下后可长按分解为恶魔余烬'
                                  : `长按 0.8 秒分解：+${emberYield} 恶魔余烬 / +${gear.salvageValue} 魂烬`}
                              </span>
                              {!selectedEntry.equippedSlot && (
                                <button
                                  type="button"
                                  disabled={Boolean(pendingReforge)}
                                  onPointerDown={() => startHoldSalvage(gear.id)}
                                  onPointerUp={cancelHoldSalvage}
                                  onPointerLeave={cancelHoldSalvage}
                                  onPointerCancel={cancelHoldSalvage}
                                  className="gothic-iron-btn gothic-iron-btn-blood relative overflow-hidden px-3.5 py-1.5 text-[11px] font-serif font-semibold select-none"
                                >
                                  <span
                                    className="absolute inset-y-0 left-0 bg-[#E62E2E]/65 pointer-events-none"
                                    style={{ width: `${Math.round(salvageProgress * 100)}%` }}
                                  />
                                  <span className="relative z-10 font-mono-num">
                                    {salvageProgress > 0 ? '长按中...' : '长按分解'}
                                  </span>
                                </button>
                              )}
                            </div>
                          </>
                        );
                      })()
                    ) : (
                      <div className="p-10 text-center text-xs text-[#b8aa96] font-serif">
                        暂无魔器可置于铁砧。
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : activeModalSection === 'achievements' ? (
              (() => {
                const categoryMeta: Record<'all' | AchievementCategory, string> = {
                  all: '全部',
                  combat: '战斗',
                  boss: '首领',
                  weapon: '武器',
                  build: '构筑',
                };
                const totalUnlocked = ACHIEVEMENT_POOL.filter(
                  (a) => unlockedAchIds.includes(a.id) || getAchievementProgress(meta, a) >= a.target
                ).length;
                const filtered =
                  achFilter === 'all'
                    ? ACHIEVEMENT_POOL
                    : ACHIEVEMENT_POOL.filter((a) => a.category === achFilter);
                const activeAch =
                  filtered.find((a) => a.id === selectedAchId) ?? filtered[0] ?? ACHIEVEMENT_POOL[0];
                const activeRaw = getAchievementProgress(meta, activeAch);
                const activeCur = Math.min(activeAch.target, activeRaw);
                const activePct = Math.round((activeCur / Math.max(1, activeAch.target)) * 100);
                const activeUnlocked =
                  unlockedAchIds.includes(activeAch.id) || activeRaw >= activeAch.target;
                const activeClaimed = claimedAchIds.includes(activeAch.id);

                return (
                  <GrimoireSpread
                    leftPage={
                      <div className="flex flex-col gap-3 h-full">
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#8C6D46]/40">
                          <div>
                            <GothicHeading as="h3" className="text-lg">
                              成就印记名录
                            </GothicHeading>
                            <div className="text-[11px] font-mono-num text-[#c7b9a5] mt-0.5">
                              已达成 {totalUnlocked}/{ACHIEVEMENT_POOL.length}
                              {unclaimedAchCount > 0 && (
                                <span className="ml-2 text-[#fde047] font-bold">
                                  待领 {unclaimedAchCount}
                                </span>
                              )}
                            </div>
                          </div>
                          <WaxSeal
                            label={`${totalUnlocked}/${ACHIEVEMENT_POOL.length}`}
                            sublabel="成就"
                            tone={unclaimedAchCount > 0 ? 'crimson' : 'gold'}
                            size="sm"
                          />
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {(['all', 'combat', 'boss', 'weapon', 'build'] as const).map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                soundEngine.playUiClick();
                                setAchFilter(cat);
                              }}
                              className={`px-2.5 py-1 text-[11px] font-serif border rounded-[2px] cursor-pointer transition-colors ${
                                achFilter === cat
                                  ? 'bg-[#3b2514] border-[#E5C58E] text-[#fef3c7]'
                                  : 'bg-[#17110e]/70 border-[#6B5033]/60 text-[#c7b9a5] hover:border-[#C8A878]'
                              }`}
                            >
                              {categoryMeta[cat]}
                            </button>
                          ))}
                        </div>

                        <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                          {filtered.map((def) => {
                            const rawProg = getAchievementProgress(meta, def);
                            const cur = Math.min(def.target, rawProg);
                            const unlocked = unlockedAchIds.includes(def.id) || rawProg >= def.target;
                            const claimed = claimedAchIds.includes(def.id);
                            const isSel = activeAch.id === def.id;

                            return (
                              <button
                                key={def.id}
                                type="button"
                                onClick={() => {
                                  soundEngine.playUiClick();
                                  setSelectedAchId(def.id);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-[2px] border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                  isSel
                                    ? 'bg-[#362316]/90 border-[#E5C58E]'
                                    : unlocked && !claimed
                                      ? 'bg-[#2c1518]/75 border-[#C44545]/75 hover:border-[#FF6B6B]'
                                      : 'bg-[#17110e]/65 border-[#5A432B]/45 hover:border-[#8C6D46]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div
                                    className={`text-xs font-serif font-bold truncate ${
                                      claimed
                                        ? 'text-[#a7f3d0]'
                                        : unlocked
                                          ? 'text-[#fef3c7]'
                                          : 'text-[#d6ccb8]'
                                    }`}
                                  >
                                    {def.title}
                                  </div>
                                  <div className="text-[10px] font-mono-num text-[#b8aa96] mt-0.5">
                                    {categoryMeta[def.category]} · {cur}/{def.target}
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded-[2px] font-serif font-bold ${
                                    claimed
                                      ? 'bg-[#1a3324] text-[#86efac] border border-[#3d7a55]'
                                      : unlocked
                                        ? 'bg-[#6b111c] text-[#ffe4e6] border border-[#f87171]'
                                        : 'bg-[#1f1916] text-[#9e9488] border border-[#4a3c2f]'
                                  }`}
                                >
                                  {claimed ? '已印' : unlocked ? '待领' : '未成'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    }
                    rightPage={
                      <div className="flex flex-col items-center justify-between text-center gap-4 h-full py-2">
                        <div className="space-y-1">
                          <div className="text-[10px] font-serif tracking-[0.22em] text-[#C8A878] uppercase">
                            {categoryMeta[activeAch.category]} · 恶魔勋印
                          </div>
                          <GothicHeading as="h3" className="text-2xl" divider>
                            {activeAch.title}
                          </GothicHeading>
                        </div>

                        <WaxSeal
                          size="lg"
                          label={activeClaimed ? '已授印' : activeUnlocked ? '可授印' : '封印中'}
                          sublabel={`${activeCur}/${activeAch.target}`}
                          tone={activeClaimed ? 'gold' : activeUnlocked ? 'crimson' : 'ashen'}
                        />

                        <p className="text-xs sm:text-sm text-[#e7dac5] leading-relaxed max-w-xs">
                          {activeAch.desc}
                        </p>

                        <div className="w-full max-w-xs space-y-2">
                          <div className="flex items-center justify-between text-[11px] font-mono-num">
                            <span className="text-[#c7b9a5]">达成进度</span>
                            <span className="text-[#fef3c7] font-bold">
                              {activeCur} / {activeAch.target} ({activePct}%)
                            </span>
                          </div>
                          <div className="h-2.5 bg-[#120b09] border border-[#6B5033] rounded-[2px] overflow-hidden">
                            <div
                              className="h-full transition-all"
                              style={{
                                width: `${activePct}%`,
                                background: activeClaimed
                                  ? 'linear-gradient(90deg, #166534, #4ade80)'
                                  : activeUnlocked
                                    ? 'linear-gradient(90deg, #991b1b, #f59e0b)'
                                    : 'linear-gradient(90deg, #4a3c2f, #8C6D46)',
                              }}
                            />
                          </div>
                          <div className="pt-1 text-xs font-mono-num text-[#fbbf24]">
                            赏赐：+{activeAch.rewardSouls} 深渊魂烬 · +{activeAch.rewardEmbers} 恶魔余烬
                          </div>
                        </div>

                        <div className="w-full max-w-xs pt-2">
                          {activeClaimed ? (
                            <div className="py-2 text-xs font-serif font-bold text-[#86efac] border border-[#3d7a55]/70 bg-[#14261c]/70 rounded-[3px]">
                              ✦ 火漆印记已盖章 · 奖励已领取 ✦
                            </div>
                          ) : activeUnlocked ? (
                            <GothicButton
                              variant="blood"
                              sparkOnClick
                              onClick={() => {
                                soundEngine.playAnvilStrike();
                                onClaimAchievement(activeAch.id);
                              }}
                              className="w-full py-2.5 text-sm font-serif font-bold tracking-wider"
                            >
                              加盖火漆 · 领取奖励
                            </GothicButton>
                          ) : (
                            <div className="py-2 text-xs font-serif text-[#a89a87] border border-[#5A432B]/50 bg-[#17110e]/60 rounded-[3px]">
                              继续征途以解锁此印记
                            </div>
                          )}
                        </div>
                      </div>
                    }
                  />
                );
              })()
            ) : activeModalSection === 'bestiary' ? (
              (() => {
                const tierLabel: Record<'normal' | 'elite' | 'boss', string> = {
                  normal: '普通',
                  elite: '精英',
                  boss: '领主',
                };
                const tierColor: Record<'normal' | 'elite' | 'boss', string> = {
                  normal: '#cbd5e1',
                  elite: '#d8b4fe',
                  boss: '#fde047',
                };
                const selectedDef =
                  BESTIARY_DEFS.find((b) => b.kind === selectedMonsterKind) ?? BESTIARY_DEFS[0];
                const rec = meta.bestiary?.[selectedDef.kind];
                const isKnown = Boolean(rec?.encountered || (rec?.kills ?? 0) > 0);
                const killCount = rec?.kills ?? 0;

                return (
                  <GrimoireSpread
                    leftPage={
                      <div className="flex flex-col justify-between gap-3 h-full">
                        {/* Monster Index Strip */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[11px] font-serif text-[#d4af6e] border-b border-[#8C6D46]/35 pb-1.5">
                            <span>魔典收录：{discoveredBestiaryCount}/{BESTIARY_DEFS.length}</span>
                            <span className="font-mono-num text-[#c7b9a5]">总斩杀 {totalBestiaryKills}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {BESTIARY_DEFS.map((entry) => {
                              const eRec = meta.bestiary?.[entry.kind];
                              const discovered = Boolean(eRec?.encountered || (eRec?.kills ?? 0) > 0);
                              const active = selectedDef.kind === entry.kind;
                              return (
                                <button
                                  key={entry.kind}
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playUiClick();
                                    setSelectedMonsterKind(entry.kind);
                                  }}
                                  className={`px-2 py-1.5 text-left rounded-[2px] border text-[11px] transition-colors cursor-pointer flex items-center justify-between gap-1 ${
                                    active
                                      ? 'bg-[#362316] border-[#E5C58E] text-[#fef3c7]'
                                      : 'bg-[#18110e]/70 border-[#5A432B]/55 text-[#c7b9a5] hover:border-[#8C6D46]'
                                  }`}
                                >
                                  <span
                                    className="truncate font-serif font-semibold"
                                    style={{ color: discovered ? entry.accentColor : '#7c736b' }}
                                  >
                                    {discovered ? entry.name.split(' · ')[0] : '未遭遇'}
                                  </span>
                                  <span
                                    className="text-[9px] shrink-0 font-mono-num"
                                    style={{ color: tierColor[entry.tier] }}
                                  >
                                    {tierLabel[entry.tier]}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Hand-Drawn Ink Monster Illustration */}
                        <div className="flex flex-col items-center justify-center py-2">
                          <div className="relative flex items-center justify-center rounded-full bg-[radial-gradient(circle,rgba(90,62,40,0.38)_0%,rgba(20,14,10,0.85)_72%)] border border-[#8C6D46]/45 p-2">
                            <MonsterInkArt
                              kind={selectedDef.kind}
                              accent={isKnown ? selectedDef.accentColor : '#5A4A3D'}
                              className={`w-40 h-40 sm:w-44 sm:h-44 ${isKnown ? '' : 'opacity-40 grayscale'}`}
                            />
                          </div>
                          <div className="text-[11px] font-serif text-[#d4af6e] mt-2 tracking-wider">
                            {isKnown ? selectedDef.floorLabel : '迷雾深处 · 待勘探'}
                          </div>
                        </div>

                        {/* Stat Seals */}
                        <div className="grid grid-cols-2 gap-2 text-center text-xs">
                          <div className="py-1.5 px-2 bg-[#16100d]/80 border border-[#6B5033]/55 rounded-[2px]">
                            <div className="text-[10px] text-[#b8aa96]">生命范围</div>
                            <div className="font-mono-num text-[#fca5a5] font-bold mt-0.5">
                              {isKnown ? selectedDef.hpLabel : '???'}
                            </div>
                          </div>
                          <div className="py-1.5 px-2 bg-[#16100d]/80 border border-[#6B5033]/55 rounded-[2px]">
                            <div className="text-[10px] text-[#b8aa96]">行动速率</div>
                            <div className="text-[#f3dfb6] font-serif font-bold mt-0.5">
                              {isKnown ? selectedDef.speedLabel : '???'}
                            </div>
                          </div>
                        </div>
                      </div>
                    }
                    rightPage={
                      <div className="flex flex-col justify-between gap-3.5 h-full">
                        {/* Header + Kill Progress Crimson Wax Seal */}
                        <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-[#8C6D46]/40">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3
                                className="text-xl font-bold font-serif tracking-wide"
                                style={{
                                  color: isKnown ? selectedDef.accentColor : '#a89a87',
                                  textShadow: '0 2px 3px rgba(0,0,0,0.85)',
                                }}
                              >
                                {isKnown ? selectedDef.name : '未知魔物档案'}
                              </h3>
                              <span
                                className="text-[10px] px-1.5 py-0.5 border border-[#8C6D46]/60 rounded-[2px]"
                                style={{ color: tierColor[selectedDef.tier] }}
                              >
                                {tierLabel[selectedDef.tier]}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#c7b9a5] mt-1 font-serif">
                              {isKnown ? selectedDef.traitTitle : '遭遇后揭示弱点与掉落记载'}
                            </div>
                          </div>

                          <WaxSeal
                            size="sm"
                            label={killCount > 0 ? '已讨伐' : '未斩杀'}
                            sublabel={`${killCount} 杀`}
                            tone={killCount >= 5 ? 'gold' : killCount > 0 ? 'crimson' : 'ashen'}
                          />
                        </div>

                        {!isKnown ? (
                          <div className="flex-1 flex items-center justify-center p-6 text-center border border-dashed border-[#6B5033]/60 rounded-[3px] text-xs font-serif text-[#b8aa96]">
                            深入地牢遭遇该魔物后，羊皮纸书页将自动显现其机制、反制法与战利品表。
                          </div>
                        ) : (
                          <>
                            <div className="space-y-2 text-xs leading-relaxed">
                              <div className="p-2.5 bg-[#1b121a]/80 border border-[#6E4D8C]/55 rounded-[2px]">
                                <div className="text-[10px] font-serif font-bold text-[#d8b4fe] mb-0.5">
                                  核心机制
                                </div>
                                <div className="text-[#e7dac5]">{selectedDef.mechanicDesc}</div>
                              </div>
                              <div className="p-2.5 bg-[#1c150f]/80 border border-[#8C6D46]/60 rounded-[2px]">
                                <div className="text-[10px] font-serif font-bold text-[#fde68a] mb-0.5">
                                  克制与反制
                                </div>
                                <div className="text-[#e7dac5]">{selectedDef.counterTip}</div>
                              </div>
                            </div>

                            {/* Drop Table with Icons */}
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-serif font-bold text-[#d4af6e] tracking-wider">
                                战利品掉落记载
                              </div>
                              {selectedDef.drops.map((d, i) => {
                                const DropIcon =
                                  d.label.includes('血')
                                    ? Heart
                                    : d.label.includes('魔器') || d.label.includes('装备')
                                      ? Gem
                                      : Flame;
                                return (
                                  <div
                                    key={i}
                                    className="px-2.5 py-2 bg-[#16100d]/80 border border-[#5A432B]/55 rounded-[2px] flex items-center justify-between gap-2 text-[11px]"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span
                                        className="w-6 h-6 shrink-0 rounded-[2px] flex items-center justify-center border border-[#8C6D46]/50"
                                        style={{ backgroundColor: `${d.color}22` }}
                                      >
                                        <DropIcon className="w-3.5 h-3.5" style={{ color: d.color }} />
                                      </span>
                                      <div className="min-w-0">
                                        <span className="font-serif font-bold" style={{ color: d.color }}>
                                          {d.label}
                                        </span>
                                        <span className="text-[#b8aa96] ml-1.5 text-[10px]">{d.note}</span>
                                      </div>
                                    </div>
                                    <span className="font-mono-num text-[#fef3c7] font-semibold shrink-0">
                                      {d.chance}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Cumulative Drops */}
                            <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-mono-num pt-2 border-t border-[#8C6D46]/30">
                              <div className="py-1.5 bg-[#16100d]/75 border border-[#5A432B]/45 rounded-[2px]">
                                <div className="text-[9px] text-[#b8aa96]">累计魂烬</div>
                                <div className="text-[#fbbf24] font-bold">{rec?.dropsSoul ?? 0}</div>
                              </div>
                              <div className="py-1.5 bg-[#16100d]/75 border border-[#5A432B]/45 rounded-[2px]">
                                <div className="text-[9px] text-[#b8aa96]">累计血珠</div>
                                <div className="text-[#f87171] font-bold">{rec?.dropsHeal ?? 0}</div>
                              </div>
                              <div className="py-1.5 bg-[#16100d]/75 border border-[#5A432B]/45 rounded-[2px]">
                                <div className="text-[9px] text-[#b8aa96]">累计魔器</div>
                                <div className="text-[#60a5fa] font-bold">{rec?.dropsGear ?? 0}</div>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    }
                  />
                );
              })()
            ) : (
              <>
                <div className="space-y-3 mb-6">
                  {(
                    [
                      {
                        key: 'vitality' as const,
                        title: '铁血体魄',
                        desc: '每级提高初始生命上限 +15 HP',
                        max: 5,
                        icon: Shield,
                      },
                      {
                        key: 'keenEdge' as const,
                        title: '沉铁淬锋',
                        desc: '每级提高基础近战伤害 +4%（第一层基础乘区）',
                        max: 5,
                        icon: Flame,
                      },
                      {
                        key: 'swiftStep' as const,
                        title: '幽影步法',
                        desc: '每级缩短闪避冷却 6%',
                        max: 4,
                        icon: Skull,
                      },
                    ] as const
                  ).map((item) => {
                    const lv = meta.upgrades[item.key];
                    const cost = 20 + lv * 20;
                    const maxed = lv >= item.max;
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.key}
                        className="gothic-stone-slot flex items-center justify-between gap-4 p-3.5 border border-[#8C6D46]/50 rounded-[3px]"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-[3px] bg-[#1e1510] border border-[#8C6D46]/70 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4 text-[#d4af6e]" />
                          </span>
                          <div>
                            <div className="text-sm font-serif font-bold text-[#f3dfb6]">
                              {item.title}{' '}
                              <span className="text-xs text-[#c7b9a5] font-mono-num">
                                Lv.{lv}/{item.max}
                              </span>
                            </div>
                            <div className="text-xs text-[#b8aa96]">{item.desc}</div>
                          </div>
                        </div>
                        <GothicButton
                          variant={maxed ? 'ghost' : 'gold'}
                          sparkOnClick={!maxed && meta.souls >= cost}
                          disabled={maxed || meta.souls < cost}
                          onClick={() => {
                            soundEngine.playAnvilStrike();
                            onBuyUpgrade(item.key);
                          }}
                          className="px-4 py-1.5 text-xs font-mono-num font-semibold"
                        >
                          {maxed ? '已满级' : `锻造 (${cost} 魂烬)`}
                        </GothicButton>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-[#8C6D46]/35 pt-4">
                  <div className="text-xs font-serif font-bold text-[#d4af6e] mb-3 tracking-wider">
                    战斗反馈与测试选项
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <GothicButton
                      variant={settings.hitstopEnabled ? 'gold' : 'iron'}
                      onClick={() => onUpdateSettings({ hitstopEnabled: !settings.hitstopEnabled })}
                      className="px-3 py-2 text-xs font-serif"
                    >
                      打击停顿：{settings.hitstopEnabled ? '开启' : '关闭'}
                    </GothicButton>
                    <GothicButton
                      variant={settings.reduceFlash ? 'gold' : 'iron'}
                      onClick={() => onUpdateSettings({ reduceFlash: !settings.reduceFlash })}
                      className="px-3 py-2 text-xs font-serif"
                    >
                      减弱闪白：{settings.reduceFlash ? '开启' : '关闭'}
                    </GothicButton>
                    <GothicButton
                      variant={settings.reduceShake ? 'gold' : 'iron'}
                      onClick={() => onUpdateSettings({ reduceShake: !settings.reduceShake })}
                      className="px-3 py-2 text-xs font-serif"
                    >
                      减弱震动：{settings.reduceShake ? '开启' : '关闭'}
                    </GothicButton>
                    <GothicButton
                      variant={settings.hitboxDebug ? 'blood' : 'iron'}
                      onClick={() => onUpdateSettings({ hitboxDebug: !settings.hitboxDebug })}
                      className="px-3 py-2 text-xs font-serif"
                    >
                      判定框：{settings.hitboxDebug ? '开启' : '关闭'}
                    </GothicButton>
                  </div>
                </div>
              </>
            )}
          </GothicPanel>
        </div>
      )}

      {/* 深渊契约（热度难度系统 0~11 级）Modal */}
      {showAbyssPact && (
        <div
          data-camp-modal="true"
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/84 p-4 overflow-y-auto backdrop-blur-[2px]"
        >
          <GothicPanel
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto"
            innerClassName="p-5 md:p-6"
            accent="flame"
            cornerSize="lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[#8C6D46]/40">
              <div>
                <GothicHeading as="h2" className="text-2xl flex items-center gap-2">
                  深渊契约 · 热度难度
                </GothicHeading>
                <p className="text-xs text-[#c7b9a5] mt-1">
                  自由勾选高难度词缀，每提升 1 级深渊深度，恶魔余烬获取 +15%，并大幅抬高遗物初始基础属性保底下限。
                </p>
              </div>
              <GothicButton
                variant="iron"
                onClick={() => {
                  soundEngine.playUiClick();
                  setShowAbyssPact(false);
                }}
                className="px-4 py-1.5 text-xs font-serif"
              >
                返回
              </GothicButton>
            </div>

            <AbyssPactPanel
              meta={meta}
              onToggleAbyssPact={onToggleAbyssPact}
              onSwitchToSkills={() => {
                setShowAbyssPact(false);
                openCamp('skills');
              }}
              onStartWithPact={() => {
                setShowAbyssPact(false);
                onStartRun(selectedStartForm, selectedStartWeapon);
              }}
            />
          </GothicPanel>
        </div>
      )}
    </div>
  );
};

