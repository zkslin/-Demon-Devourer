import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Flame, Shield, Skull, Trophy, BookOpen, Gem, Heart } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { AnvilWorkshopPanel } from './AnvilWorkshopPanel';
import { AbyssPactPanel, TriOriginAltarPanel } from './DemonSkillTreePanel';
import { CampGreyboxScene, CampStationId } from './CampGreyboxScene';
import { TriOriginShrineScene } from './TriOriginShrineScene';
import {
  GothicButton,
  GothicHeading,
  GothicPanel,
  GrimoireSpread,
  MonsterInkArt,
  WaxSeal,
} from './GothicUI';
import {
  ACHIEVEMENT_POOL,
  BESTIARY_DEFS,
  FORM_META,
  getAbyssDepth,
  getAchievementProgress,
  getAltarNodeLevel,
  getBlacksmithDialogue,
  TRI_ORIGIN_NODES,
  WEAPON_META,
  WEAPON_ORDER,
} from '../game/data';
import {
  AbyssPactKey,
  AccessibilitySettings,
  AchievementCategory,
  AltarNodeId,
  BlacksmithDialogueEntry,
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
  { key: 'armor', label: '重甲' },
  { key: 'relic1', label: '魔器槽 1' },
  { key: 'relic2', label: '魔器槽 2' },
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
  const [showCampScene, setShowCampScene] = useState(false);
  const [activeSubScene, setActiveSubScene] = useState<'altar' | 'anvil' | null>(null);
  const [shrineOriginModal, setShrineOriginModal] = useState<OriginId | null>(null);
  const [activeModal, setActiveModal] = useState<'blacksmith' | 'pact' | 'achievements' | 'bestiary' | 'forge' | null>(null);
  const [showPactAltarOverlay, setShowPactAltarOverlay] = useState(false);
  const [showTitleSettings, setShowTitleSettings] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [showBuildPicker, setShowBuildPicker] = useState(false);
  const [fadeOpacity, setFadeOpacity] = useState(0);
  const fadeTimerRef = useRef<number | null>(null);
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

  const runWithFade = (fn: () => void) => {
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
    }
    setFadeOpacity(1);
    fadeTimerRef.current = window.setTimeout(() => {
      fn();
      window.requestAnimationFrame(() => {
        setFadeOpacity(0);
      });
      fadeTimerRef.current = null;
    }, 250);
  };

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, []);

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

  const totalAltarUnlockedPts = TRI_ORIGIN_NODES.reduce(
    (sum, node) => sum + getAltarNodeLevel(meta.altarUnlocked, node.id),
    0
  );
  const hasSave =
    meta.runsAttempted > 0 ||
    meta.runsCompleted > 0 ||
    meta.souls > 0 ||
    meta.embers > 0 ||
    (meta.celestialCrystals ?? 0) > 0 ||
    (meta.primalSouls ?? 0) > 0 ||
    totalAltarUnlockedPts > 0 ||
    meta.stash.length > 0;

  const enterSanctuary = () => {
    soundEngine.playUiClick();
    runWithFade(() => {
      setActiveDialogue(getBlacksmithDialogue(meta));
      setSelectedChoice(null);
      setPendingReforge(null);
      cancelHoldSalvage();
      setSelectedGearId(meta.loadout.weapon?.id ?? meta.stash[0]?.id ?? null);
      setActiveSubScene(null);
      setShrineOriginModal(null);
      setActiveModal(null);
      setShowPactAltarOverlay(false);
      setShowBuildPicker(false);
      setShowCampScene(true);
    });
  };

  const exitSanctuaryToTitle = () => {
    runWithFade(() => {
      cancelHoldSalvage();
      setPendingReforge(null);
      setShowPactAltarOverlay(false);
      setShrineOriginModal(null);
      setActiveModal(null);
      setActiveSubScene(null);
      setShowCampScene(false);
    });
  };

  const closeSubSceneToSanctuary = () => {
    soundEngine.playUiClick();
    runWithFade(() => {
      cancelHoldSalvage();
      setPendingReforge(null);
      setShrineOriginModal(null);
      setActiveSubScene(null);
    });
  };

  const handleCampStationInteract = (station: CampStationId) => {
    if (station === 'depart') {
      runWithFade(() => {
        setShowPactAltarOverlay(false);
        setActiveModal(null);
        setActiveSubScene(null);
        setShowCampScene(false);
        onStartRun(selectedStartForm, selectedStartWeapon);
      });
      return;
    }
    if (station === 'exit') {
      exitSanctuaryToTitle();
      return;
    }
    if (station === 'altar' || station === 'anvil') {
      runWithFade(() => {
        cancelHoldSalvage();
        setPendingReforge(null);
        setActiveModal(null);
        setShowPactAltarOverlay(false);
        if (station === 'anvil') {
          setSelectedGearId(meta.loadout.weapon?.id ?? meta.stash[0]?.id ?? null);
        }
        setActiveSubScene(station);
      });
      return;
    }
    if (station === 'blacksmith') {
      setActiveDialogue(getBlacksmithDialogue(meta));
      setSelectedChoice(null);
    }
    setShowPactAltarOverlay(false);
    setActiveModal(station);
  };

  const activeAbyssPacts = meta.abyssPacts ?? [];
  const abyssDepth = getAbyssDepth(activeAbyssPacts);

  const closeActiveModal = () => {
    cancelHoldSalvage();
    setPendingReforge(null);
    setShowPactAltarOverlay(false);
    setActiveModal(null);
    setActiveDialogue(null);
    setSelectedChoice(null);
  };

  // Global Escape priority stack:
  // 1) stacked skill-tree overlay from Abyss Pact
  // 2) Title settings / exit / build picker modals
  // 3) Sanctuary in-place modal
  // 4) Full-screen sub-scene (三源祭坛殿堂 / 铁砧工坊) fades back to Sanctuary
  const escapeHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  escapeHandlerRef.current = (e: KeyboardEvent) => {
    if (e.code !== 'Escape') return;
    if (showPactAltarOverlay) {
      e.preventDefault();
      soundEngine.playUiClick();
      setShowPactAltarOverlay(false);
      return;
    }
    if (showTitleSettings) {
      e.preventDefault();
      soundEngine.playUiClick();
      setShowTitleSettings(false);
      return;
    }
    if (showExitModal) {
      e.preventDefault();
      soundEngine.playUiClick();
      setShowExitModal(false);
      return;
    }
    if (activeModal !== null) {
      e.preventDefault();
      soundEngine.playUiClick();
      closeActiveModal();
      return;
    }
    if (shrineOriginModal !== null) {
      e.preventDefault();
      soundEngine.playUiClick();
      setShrineOriginModal(null);
      return;
    }
    if (activeSubScene !== null) {
      e.preventDefault();
      closeSubSceneToSanctuary();
      return;
    }
    if (showBuildPicker) {
      e.preventDefault();
      soundEngine.playUiClick();
      setShowBuildPicker(false);
    }
  };

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => escapeHandlerRef.current(e);
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, []);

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
      subtitle: '深渊熔炉仍在低鸣，将魔器架上铁砧重铸锋芒。',
      maxWidth: 'max-w-[1220px]',
    },
    altar: {
      title: '三源祭坛殿堂',
      subtitle: `圣辉结晶 ${meta.celestialCrystals ?? 0} · 血坛余烬 ${meta.embers} · 荒古兽魂 ${meta.primalSouls ?? 0}`,
      maxWidth: 'max-w-6xl',
    },
    forge: {
      title: '强化与设置',
      subtitle: `恶魔余烬 ${meta.souls} · 局外锻造与战斗反馈选项`,
      maxWidth: 'max-w-4xl',
    },
    achievements: {
      title: '成就魔典',
      subtitle: '印记进度与奖励领取',
      maxWidth: 'max-w-5xl',
    },
    bestiary: {
      title: '怪物图鉴',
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

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between overflow-hidden bg-[#060508]">
      {/* Full-Bleed Original 「深渊远征」 Key Art Backdrop (preserves baked-in Devourer / 噬魔者 crest & full heroic vista) */}
      <img
        src={`${import.meta.env.BASE_URL}assets/aistudio/_________67885aaf.png`}
        alt="噬魔者 · 深渊远征"
        className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center"
      />

      {/* Gentle Top & Bottom Abyssal Vignette Scrims (keeps statue, hero, viaduct & crimson eclipse 100% unobstructed) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[14%]"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,5,8,0.72) 0%, rgba(6,5,8,0.28) 55%, rgba(6,5,8,0) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[24%]"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,5,8,0) 0%, rgba(6,5,8,0.78) 38%, rgba(5,4,7,0.97) 68%, #050407 100%)',
        }}
      />

      {/* Subtle Ambient Floating Forge Embers */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {[
          { left: '12%', bottom: '16%', size: 3, dur: '4.8s', delay: '0s', dx: '22px' },
          { left: '24%', bottom: '20%', size: 2.5, dur: '5.5s', delay: '1.1s', dx: '-18px' },
          { left: '38%', bottom: '18%', size: 3, dur: '4.3s', delay: '0.6s', dx: '28px' },
          { left: '52%', bottom: '24%', size: 2.5, dur: '5.9s', delay: '2.0s', dx: '-14px' },
          { left: '66%', bottom: '20%', size: 2.5, dur: '4.9s', delay: '0.3s', dx: '26px' },
          { left: '78%', bottom: '28%', size: 3, dur: '5.2s', delay: '1.7s', dx: '-22px' },
          { left: '86%', bottom: '22%', size: 2, dur: '4.5s', delay: '2.4s', dx: '18px' },
        ].map((e, i) => (
          <span
            key={i}
            className="dd-title-ember absolute rounded-full bg-[#FFB454]"
            style={
              {
                left: e.left,
                bottom: e.bottom,
                width: `${e.size}px`,
                height: `${e.size}px`,
                boxShadow: '0 0 8px #FF7A26',
                animationDelay: e.delay,
                '--tdur': e.dur,
                '--tdx': e.dx,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Delicate Antique-Gold Viewport Frame & Corner Filigree */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[10px] sm:inset-[14px] border border-[#C8A464]/32 rounded-[2px]"
      />
      {[
        'top-[6px] left-[6px] sm:top-[10px] sm:left-[10px]',
        'top-[6px] right-[6px] sm:top-[10px] sm:right-[10px] -scale-x-100',
        'bottom-[6px] left-[6px] sm:bottom-[10px] sm:left-[10px] -scale-y-100',
        'bottom-[6px] right-[6px] sm:bottom-[10px] sm:right-[10px] -scale-x-100 -scale-y-100',
      ].map((pos, idx) => (
        <svg
          key={idx}
          viewBox="0 0 42 42"
          fill="none"
          aria-hidden="true"
          className={`pointer-events-none select-none absolute w-7 h-7 sm:w-9 sm:h-9 text-[#D8B46C]/70 ${pos}`}
        >
          <path d="M2 38 L2 14 C2 7, 7 2, 14 2 L38 2" stroke="currentColor" strokeWidth="1.4" />
          <path d="M7 22 L7 11 L11 7 L22 7" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.65" />
          <path d="M11 4 L14 11 L11 14 L4 11 Z" fill="#1A120C" stroke="currentColor" strokeWidth="1" />
        </svg>
      ))}

      {/* Top Quiet Meta & Audio Bar */}
      <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 pt-5 sm:pt-6 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-[#E2D4B8]/90 drop-shadow-[0_1px_5px_rgba(0,0,0,0.98)]">
          <span>恶魔余烬 {meta.souls}</span>
          <span aria-hidden="true" className="text-[#A88652]">·</span>
          <span className="text-[#E5C57B]">圣辉结晶 {meta.celestialCrystals ?? 0}</span>
          <span aria-hidden="true" className="text-[#A88652]">·</span>
          <span className="text-[#F28C88]">血坛余烬 {meta.embers}</span>
          <span aria-hidden="true" className="text-[#A88652]">·</span>
          <span className="text-[#B6CA82]">荒古兽魂 {meta.primalSouls ?? 0}</span>
          <span aria-hidden="true" className="text-[#A88652] hidden sm:inline">·</span>
          <span className="hidden sm:inline text-[#D6C7AA]">
            通关 {meta.runsCompleted} · 最高第 {meta.bestFloor} 层
          </span>
        </div>

        <button
          type="button"
          onClick={() => onUpdateSettings({ muted: !settings.muted })}
          className="flex items-center gap-2 px-3 py-1.5 text-xs font-serif text-[#EAE0CC] border border-[#9E7C48]/65 bg-[#0D090B]/74 hover:border-[#F0C878] hover:text-[#FFF5D6] transition-colors cursor-pointer rounded-[2px]"
        >
          {settings.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          <span>{settings.muted ? '已静音' : '音效开启'}</span>
        </button>
      </div>

      {/* Clear Center Vista showcasing baked-in Devourer / 噬魔者 logo, statue, Swordbearer, bridge & crimson eclipse */}
      <div className="relative z-10 flex-1 pointer-events-none" />

      {/* Bottom Horizontal Gothic Menu Bar aligned to the original 「深渊远征」 key art */}
      <div className="relative z-10 w-full px-5 sm:px-10 pb-5 sm:pb-7 flex flex-col items-center gap-3">
        {/* Retained Compact Starting Form & Weapon Toggle Right Above the Menu Bar */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiClick();
            setShowBuildPicker((v) => !v);
          }}
          className="px-4 py-1.5 border border-[#8C6D46]/55 bg-[#0B080A]/78 hover:border-[#F0C878] text-[13px] font-serif text-[#E8DEC8] hover:text-[#FFF3D6] transition-colors cursor-pointer rounded-[2px] backdrop-blur-[2px] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
        >
          <span className="text-[#C8A878] mr-2">出征设定：</span>
          <span style={{ color: FORM_META[selectedStartForm].accentColor }} className="font-semibold">
            {FORM_META[selectedStartForm].name}
          </span>
          <span className="mx-2 text-[#9E7C48]">·</span>
          <span style={{ color: WEAPON_META[selectedStartWeapon].color }} className="font-semibold">
            {WEAPON_META[selectedStartWeapon].name}
          </span>
          <span className="ml-2 text-[11.5px] text-[#C8A878]/85">（点击切换）</span>
        </button>

        {/* Horizontal 4-Button Menu: 继续游戏 ──◆── 新的征程 ──◆── 游戏设置 ──◆── 退出游戏 */}
        <nav
          aria-label="主菜单"
          className="w-full max-w-[1120px] flex flex-wrap sm:flex-nowrap items-center justify-center gap-y-2.5 gap-x-2 sm:gap-x-0"
        >
          {/* Left decorative diamond wing */}
          <div aria-hidden="true" className="hidden lg:flex items-center flex-1 max-w-[92px] mr-3 opacity-85">
            <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-[#C8A464]" />
            <span className="w-2 h-2 rotate-45 border border-[#E6C57A] bg-[#160F0B] ml-1.5 shrink-0" />
          </div>

          <button
            type="button"
            disabled={!hasSave}
            onClick={enterSanctuary}
            className="dd-title-primary-btn px-10 sm:px-12 py-3 font-serif font-bold text-[19px] sm:text-[21px] tracking-[0.18em] pl-[calc(2.5rem+0.18em)] sm:pl-[calc(3rem+0.18em)] flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <span>继续游戏</span>
            {hasSave && abyssDepth > 0 && (
              <span className="text-[12.5px] font-mono-num tracking-normal text-[#FFD58A]">
                深度{abyssDepth}
              </span>
            )}
          </button>

          {[
            {
              key: 'new',
              label: '新的征程',
              onClick: enterSanctuary,
            },
            {
              key: 'settings',
              label: '游戏设置',
              onClick: () => {
                soundEngine.playUiClick();
                setShowTitleSettings(true);
              },
            },
            {
              key: 'exit',
              label: '退出游戏',
              onClick: () => {
                soundEngine.playUiClick();
                setShowExitModal(true);
              },
            },
          ].map((item) => (
            <React.Fragment key={item.key}>
              <div aria-hidden="true" className="hidden sm:flex items-center flex-1 min-w-[34px] max-w-[84px] mx-2 opacity-80">
                <div className="h-[1px] flex-1 bg-gradient-to-r from-[#8C6D46]/55 to-[#C8A464]" />
                <span className="w-2 h-2 rotate-45 border border-[#E6C57A] bg-[#140E0A] mx-2 shrink-0" />
                <div className="h-[1px] flex-1 bg-gradient-to-l from-[#8C6D46]/55 to-[#C8A464]" />
              </div>
              <button
                type="button"
                onClick={item.onClick}
                className="dd-title-menu-item px-4 sm:px-5 py-2 font-serif font-semibold text-[18px] sm:text-[21px] tracking-[0.16em] pl-[calc(1rem+0.16em)] whitespace-nowrap shrink-0"
              >
                {item.label}
              </button>
            </React.Fragment>
          ))}

          {/* Right decorative diamond wing */}
          <div aria-hidden="true" className="hidden lg:flex items-center flex-1 max-w-[92px] ml-3 opacity-85">
            <span className="w-2 h-2 rotate-45 border border-[#E6C57A] bg-[#160F0B] mr-1.5 shrink-0" />
            <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#C8A464]" />
          </div>
        </nav>

        {/* Quiet Bottom Key Hint Strip */}
        <div className="hidden md:block text-[12px] text-[#E2D4B8]/76 font-mono-num tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
          <span className="text-[#F0C878] font-semibold">WASD</span> 移动 ·{' '}
          <span className="text-[#F0C878] font-semibold">1-3</span> 切换武器 ·{' '}
          <span className="text-[#F0C878] font-semibold">R</span> 切换形态 ·{' '}
          <span className="text-[#F0C878] font-semibold">V</span> 魔魂解放 ·{' '}
          <span className="text-[#F0C878] font-semibold">Space</span> 闪避 ·{' '}
          <span className="text-[#F0C878] font-semibold">E / F</span> 交互
        </div>
      </div>

      {/* Floating Gothic Build Picker Modal (Starting Form P00-P05 & Weapon 沉铁剑/猩红双爪/深渊巨镰) */}
      {showBuildPicker && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-4 backdrop-blur-[2px]"
          onClick={() => setShowBuildPicker(false)}
        >
          <div
            className="w-full max-w-[440px] p-5 bg-[#0F0B0D]/95 border border-[#B08A50]/90 rounded-[3px] shadow-[0_24px_56px_rgba(0,0,0,0.92),inset_0_0_26px_rgba(0,0,0,0.75)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#8C6D46]/45">
              <span className="font-serif font-bold text-[17px] text-[#F3DFB6] tracking-wider">
                出征形态与武器
              </span>
              <button
                type="button"
                onClick={() => setShowBuildPicker(false)}
                className="text-xs font-serif text-[#E8DEC8] hover:text-[#FFF3D6] cursor-pointer"
              >
                [Esc] 关闭
              </button>
            </div>

            <div className="text-[13px] text-[#E8DEC8] mb-2">
              主控：<span className="text-[#F3DFB6] font-semibold">沉铁持剑者</span> · 初始形态
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['pact', 'demon', 'half_demon', 'sacred', 'wolf', 'human'] as PowerForm[]).map((f) => {
                const active = selectedStartForm === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSelectedStartForm(f)}
                    className={`px-2.5 py-2 text-[13px] text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#261B16] border-[#E6A94E] text-[#FFF3D6]'
                        : 'bg-[#140F11]/88 border-[#4A3828] text-[#E8DEC8] hover:border-[#9C7A4C]'
                    }`}
                  >
                    <div
                      className="font-semibold truncate"
                      style={{ color: active ? FORM_META[f].accentColor : undefined }}
                    >
                      {FORM_META[f].name}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 text-[12.5px] text-[#E8DEC8]/90 leading-snug">
              <span className="font-semibold" style={{ color: FORM_META[selectedStartForm].accentColor }}>
                {FORM_META[selectedStartForm].tagline}
              </span>
              <span> · {FORM_META[selectedStartForm].ruleTitle}</span>
            </div>

            <div className="text-[13px] text-[#E8DEC8] mt-4 mb-2">
              初始武器（非战斗时按 1-3 切换）
            </div>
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
                    className={`px-2 py-2 text-[13px] text-center border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#261B16] border-[#E6A94E] text-[#FFF3D6]'
                        : 'bg-[#140F11]/88 border-[#4A3828] text-[#E8DEC8] hover:border-[#9C7A4C]'
                    }`}
                  >
                    <div className="font-semibold truncate" style={{ color: active ? info.color : undefined }}>
                      [{info.hotkey}] {info.name}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 text-[12.5px] text-[#E8DEC8]/85 leading-snug">
              {WEAPON_META[selectedStartWeapon].passive}
            </div>
          </div>
        </div>
      )}

      {/* Walkable 「余烬圣所 · 主营地」 Scene */}
      {showCampScene && (
        <CampGreyboxScene
          meta={meta}
          form={selectedStartForm}
          weapon={selectedStartWeapon}
          paused={activeSubScene !== null || activeModal !== null || showPactAltarOverlay}
          onInteractStation={handleCampStationInteract}
          onExitToTitle={exitSanctuaryToTitle}
        />
      )}

      {/* Dedicated Full-Screen Sub-Scene: 「三源祭坛殿堂」 Dark Gothic Semi-Circular Shrine */}
      {activeSubScene === 'altar' && (
        <TriOriginShrineScene
          meta={meta}
          paused={shrineOriginModal !== null}
          onSelectOrigin={(origin) => setShrineOriginModal(origin)}
          onReturnToSanctuary={closeSubSceneToSanctuary}
        />
      )}

      {/* Single-Origin Exclusive Talent Tree Modal inside the Shrine Hall (closing keeps player in the hall) */}
      {activeSubScene === 'altar' && shrineOriginModal !== null && (
        <div
          data-camp-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4 overflow-y-auto overflow-x-hidden backdrop-blur-[2px]"
        >
          <GothicPanel
            className="w-full max-w-5xl max-h-[92vh] overflow-y-auto overflow-x-hidden"
            innerClassName="p-5 md:p-6 min-w-0"
            cornerSize="lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[#8C6D46]/40">
              <div className="min-w-0">
                <GothicHeading as="h2" className="text-xl sm:text-2xl">
                  {shrineOriginModal === 'divine'
                    ? '神圣誓约 · 圣辉天赋树'
                    : shrineOriginModal === 'demon'
                      ? '恶魔契约 · 血色天赋树'
                      : '兽王传承 · 荒古天赋树'}
                </GothicHeading>
                <p className="text-[13.5px] text-[#E8DEC8] mt-1 font-mono-num">
                  {shrineOriginModal === 'divine'
                    ? `圣辉结晶：${meta.celestialCrystals ?? 0}`
                    : shrineOriginModal === 'demon'
                      ? `恶魔余烬：${meta.embers}`
                      : `荒古兽魂：${meta.primalSouls ?? 0}`}
                </p>
              </div>
              <GothicButton
                variant="iron"
                onClick={() => {
                  soundEngine.playUiClick();
                  setShrineOriginModal(null);
                }}
                className="px-4 py-1.5 text-[13px] font-serif"
              >
                [Esc] 返回祭坛殿堂
              </GothicButton>
            </div>
            <TriOriginAltarPanel
              meta={meta}
              lockedOrigin={shrineOriginModal}
              onUnlockNode={onUnlockAltarNode}
              onToggleActive={onToggleAltarNodeActive}
              onSavePreset={onSaveAltarPreset}
              onApplyPreset={onApplyAltarPreset}
              onClearActive={onClearAltarActive}
              onResetOrigin={onResetAltarOrigin}
              onSwitchToPacts={() => {
                setShrineOriginModal(null);
                setActiveSubScene(null);
                setActiveModal('pact');
              }}
            />
          </GothicPanel>
        </div>
      )}

      {/* Dedicated Full-Screen Sub-Scene: 「铁砧工坊」 */}
      {activeSubScene === 'anvil' && (
        <div
          data-camp-modal="true"
          className="fixed inset-0 z-40 flex flex-col overflow-y-auto overflow-x-hidden dd-woodgrain-bg"
        >
          {/* Fixed Prominent Top Bar with [Esc] 返回余烬圣所 */}
          <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 px-5 sm:px-8 py-4 border-b border-[#8C6D46]/45 bg-[#120D0C]/92 backdrop-blur-[3px]">
            <div className="min-w-0">
              <GothicHeading as="h2" className="text-xl sm:text-2xl">
                {singleStationMeta.anvil.title}
              </GothicHeading>
              <p className="text-[13.5px] text-[#E8DEC8] mt-0.5 font-mono-num">
                {singleStationMeta.anvil.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <GothicButton
                variant="gold"
                onClick={() => handleCampStationInteract('anvil')}
                className="px-3 py-1.5 text-[13px] font-serif font-semibold"
              >
                铁砧工坊
              </GothicButton>
              <GothicButton
                variant="iron"
                onClick={() => handleCampStationInteract('altar')}
                className="px-3 py-1.5 text-[13px] font-serif font-semibold"
              >
                三源祭坛殿堂
              </GothicButton>
              <GothicButton
                variant="blood"
                onClick={closeSubSceneToSanctuary}
                className="px-4 py-1.5 text-[13px] font-serif font-bold tracking-wide"
              >
                [Esc] 返回余烬圣所
              </GothicButton>
            </div>
          </div>

          <div className="flex-1 w-full max-w-[1260px] mx-auto p-4 sm:p-6">
            <AnvilWorkshopPanel
              meta={meta}
              allGearList={allGearList}
              selectedEntry={selectedEntry}
              pendingReforge={pendingReforge}
              salvageProgress={salvageProgress}
              anvilSparkKey={anvilSparkKey}
              onSelectGear={(gearId) => setSelectedGearId(gearId)}
              onEquipGear={onEquipGear}
              onUnequipSlot={onUnequipSlot}
              onRollBaseReforge={onRollBaseReforge}
              onApplyBaseReforge={onApplyBaseReforge}
              onSetPendingReforge={setPendingReforge}
              onTemperGear={onTemperGear}
              onTriggerSpark={() => setAnvilSparkKey((k) => k + 1)}
              onStartHoldSalvage={startHoldSalvage}
              onCancelHoldSalvage={cancelHoldSalvage}
            />
          </div>
        </div>
      )}

      {/* In-Place Sanctuary Modals: 铁匠莫尔 / 深渊契约 / 成就魔典 / 怪物图鉴 / 强化与设置 */}
      {activeModal !== null && (
        <div
          data-camp-modal="true"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-3 sm:p-4 overflow-y-auto overflow-x-hidden backdrop-blur-[2px]"
        >
          <GothicPanel
            className={`w-full ${singleStationMeta[activeModal].maxWidth} max-h-[93vh] overflow-y-auto overflow-x-hidden`}
            innerClassName="p-5 md:p-6 min-w-0"
            accent={singleStationMeta[activeModal].accent}
            cornerSize="lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[#8C6D46]/40">
              <div className="min-w-0">
                <GothicHeading as="h2" className="text-xl sm:text-2xl">
                  {singleStationMeta[activeModal].title}
                </GothicHeading>
                <p className="text-[13.5px] text-[#E8DEC8] mt-1 font-mono-num">
                  {singleStationMeta[activeModal].subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <GothicButton
                  variant="iron"
                  onClick={() => {
                    soundEngine.playUiClick();
                    closeActiveModal();
                  }}
                  className="px-4 py-1.5 text-[13px] font-serif shrink-0"
                >
                  [Esc] 返回
                </GothicButton>
              </div>
            </div>

            {/* Reactive Camp NPC Branching Dialogue Panel */}
            {activeModal === 'blacksmith' && (
              <div className="mb-4 px-4 py-3 gothic-stone-slot border border-[#8C6D46]/45 rounded-[3px]">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-serif font-bold text-[#e5c58e] tracking-wide">
                  {npcDialogue.speaker}
                </div>
                {npcDialogue.id.startsWith('DLG_STORY_') && (
                  <span className="text-[12px] text-[#E8DEC8]">营地事件</span>
                )}
              </div>
              <p className="text-[14px] text-[#E8DEC8] leading-relaxed mt-1">“{npcDialogue.text}”</p>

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

            {activeModal === 'blacksmith' ? null : activeModal === 'pact' ? (
              <AbyssPactPanel
                meta={meta}
                onToggleAbyssPact={onToggleAbyssPact}
                onSwitchToSkills={() => {
                  soundEngine.playUiClick();
                  setShowPactAltarOverlay(true);
                }}
                onStartWithPact={() => {
                  runWithFade(() => {
                    setShowPactAltarOverlay(false);
                    setActiveModal(null);
                    setShowCampScene(false);
                    onStartRun(selectedStartForm, selectedStartWeapon);
                  });
                }}
              />
            ) : activeModal === 'achievements' ? (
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
                              沉铁持剑者 · 已达成 {totalUnlocked}/{ACHIEVEMENT_POOL.length}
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
                                    className={`text-[14px] font-serif font-bold truncate ${
                                      claimed
                                        ? 'text-[#a7f3d0]'
                                        : unlocked
                                          ? 'text-[#fef3c7]'
                                          : 'text-[#E8DEC8]'
                                    }`}
                                  >
                                    {def.title}
                                  </div>
                                  <div className="text-[12px] font-mono-num text-[#E8DEC8]/90 mt-0.5">
                                    {categoryMeta[def.category]} · {cur}/{def.target}
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 text-[12px] px-1.5 py-0.5 rounded-[2px] font-serif font-bold ${
                                    claimed
                                      ? 'bg-[#1a3324] text-[#86efac] border border-[#3d7a55]'
                                      : unlocked
                                        ? 'bg-[#6b111c] text-[#ffe4e6] border border-[#f87171]'
                                        : 'bg-[#1f1916] text-[#E8DEC8]/85 border border-[#4a3c2f]'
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
                          <div className="text-[12px] font-serif tracking-[0.22em] text-[#C8A878] uppercase">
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

                        <p className="text-sm sm:text-base text-[#E8DEC8] leading-relaxed max-w-xs">
                          {activeAch.desc}
                        </p>

                        <div className="w-full max-w-xs space-y-2">
                          <div className="flex items-center justify-between text-[13px] font-mono-num">
                            <span className="text-[#E8DEC8]">达成进度</span>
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
                          <div className="pt-1 text-[13.5px] font-mono-num text-[#fbbf24]">
                            赏赐：+{activeAch.rewardSouls} 恶魔余烬 · +{activeAch.rewardEmbers} 血坛余烬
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
            ) : activeModal === 'bestiary' ? (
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
                            <div className="space-y-2 text-[14px] leading-relaxed">
                              <div className="p-2.5 bg-[#1b121a]/80 border border-[#6E4D8C]/55 rounded-[2px]">
                                <div className="text-[12px] font-serif font-bold text-[#d8b4fe] mb-0.5">
                                  核心机制
                                </div>
                                <div className="text-[#E8DEC8]">{selectedDef.mechanicDesc}</div>
                              </div>
                              <div className="p-2.5 bg-[#1c150f]/80 border border-[#8C6D46]/60 rounded-[2px]">
                                <div className="text-[12px] font-serif font-bold text-[#fde68a] mb-0.5">
                                  克制与反制
                                </div>
                                <div className="text-[#E8DEC8]">{selectedDef.counterTip}</div>
                              </div>
                            </div>

                            {/* Drop Table with Icons */}
                            <div className="space-y-1.5">
                              <div className="text-[13px] font-serif font-bold text-[#d4af6e] tracking-wider">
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
                                    className="px-2.5 py-2 bg-[#16100d]/80 border border-[#5A432B]/55 rounded-[2px] flex items-center justify-between gap-2 text-[13px]"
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
                                        <span className="text-[#E8DEC8]/90 ml-1.5 text-[12px]">{d.note}</span>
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
                            <div className="grid grid-cols-3 gap-2 text-center text-[13px] font-mono-num pt-2 border-t border-[#8C6D46]/30">
                              <div className="py-1.5 bg-[#16100d]/75 border border-[#5A432B]/45 rounded-[2px]">
                                <div className="text-[11.5px] text-[#E8DEC8]">累计恶魔余烬</div>
                                <div className="text-[#fbbf24] font-bold">{rec?.dropsSoul ?? 0}</div>
                              </div>
                              <div className="py-1.5 bg-[#16100d]/75 border border-[#5A432B]/45 rounded-[2px]">
                                <div className="text-[11.5px] text-[#E8DEC8]">累计血珠</div>
                                <div className="text-[#f87171] font-bold">{rec?.dropsHeal ?? 0}</div>
                              </div>
                              <div className="py-1.5 bg-[#16100d]/75 border border-[#5A432B]/45 rounded-[2px]">
                                <div className="text-[11.5px] text-[#E8DEC8]">累计魔器</div>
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
                            <div className="text-base font-serif font-bold text-[#f3dfb6]">
                              {item.title}{' '}
                              <span className="text-[13px] text-[#E8DEC8] font-mono-num">
                                Lv.{lv}/{item.max}
                              </span>
                            </div>
                            <div className="text-[13.5px] text-[#E8DEC8]">{item.desc}</div>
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
                          className="px-4 py-1.5 text-[13px] font-mono-num font-semibold shrink-0"
                        >
                          {maxed ? '已满级' : `锻造 (${cost} 恶魔余烬)`}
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

      {/* Standalone Stacked Tri-Origin Skill Tree Modal opened from inside 深渊契约 */}
      {showPactAltarOverlay && (
        <div
          data-camp-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 overflow-y-auto overflow-x-hidden backdrop-blur-[2px]"
        >
          <GothicPanel
            className="w-full max-w-5xl max-h-[92vh] overflow-y-auto overflow-x-hidden"
            innerClassName="p-5 md:p-6 min-w-0"
            cornerSize="lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[#8C6D46]/40">
              <div className="min-w-0">
                <GothicHeading as="h2" className="text-2xl">
                  三源天赋树
                </GothicHeading>
                <p className="text-[13.5px] text-[#E8DEC8] mt-1 font-mono-num">
                  圣辉结晶 {meta.celestialCrystals ?? 0} · 血坛余烬 {meta.embers} · 荒古兽魂 {meta.primalSouls ?? 0}
                </p>
              </div>
              <GothicButton
                variant="iron"
                onClick={() => {
                  soundEngine.playUiClick();
                  setShowPactAltarOverlay(false);
                }}
                className="px-4 py-1.5 text-[13px] font-serif"
              >
                [Esc] 返回深渊契约
              </GothicButton>
            </div>
            <TriOriginAltarPanel
              meta={meta}
              onUnlockNode={onUnlockAltarNode}
              onToggleActive={onToggleAltarNodeActive}
              onSavePreset={onSaveAltarPreset}
              onApplyPreset={onApplyAltarPreset}
              onClearActive={onClearAltarActive}
              onResetOrigin={onResetAltarOrigin}
              onSwitchToPacts={() => setShowPactAltarOverlay(false)}
            />
          </GothicPanel>
        </div>
      )}

      {/* Title Screen Standalone Game Settings Modal */}
      {showTitleSettings && (
        <div
          data-camp-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-[2px]"
        >
          <GothicPanel className="w-full max-w-xl" innerClassName="p-5 sm:p-6" cornerSize="lg">
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-[#8C6D46]/45">
              <GothicHeading as="h2" className="text-2xl">
                游戏设置
              </GothicHeading>
              <GothicButton
                variant="iron"
                onClick={() => {
                  soundEngine.playUiClick();
                  setShowTitleSettings(false);
                }}
                className="px-4 py-1.5 text-[13px] font-serif"
              >
                [Esc] 返回
              </GothicButton>
            </div>
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => onUpdateSettings({ muted: !settings.muted })}
                className="gothic-stone-slot w-full flex items-center justify-between px-4 py-3 border border-[#8C6D46]/55 rounded-[3px] text-[14px] font-serif text-[#F3DFB6] hover:border-[#E5C58E] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {settings.muted ? <VolumeX className="w-4 h-4 text-[#E34A45]" /> : <Volume2 className="w-4 h-4 text-[#E5C58E]" />}
                  <span>音频输出</span>
                </span>
                <span className="font-mono-num text-[#E8DEC8]">{settings.muted ? '已静音' : '开启'}</span>
              </button>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <GothicButton
                  variant={settings.hitstopEnabled ? 'gold' : 'iron'}
                  onClick={() => onUpdateSettings({ hitstopEnabled: !settings.hitstopEnabled })}
                  className="px-3 py-2.5 text-[13px] font-serif"
                >
                  打击停顿：{settings.hitstopEnabled ? '开启' : '关闭'}
                </GothicButton>
                <GothicButton
                  variant={settings.reduceFlash ? 'gold' : 'iron'}
                  onClick={() => onUpdateSettings({ reduceFlash: !settings.reduceFlash })}
                  className="px-3 py-2.5 text-[13px] font-serif"
                >
                  减弱闪白：{settings.reduceFlash ? '开启' : '关闭'}
                </GothicButton>
                <GothicButton
                  variant={settings.reduceShake ? 'gold' : 'iron'}
                  onClick={() => onUpdateSettings({ reduceShake: !settings.reduceShake })}
                  className="px-3 py-2.5 text-[13px] font-serif"
                >
                  减弱震动：{settings.reduceShake ? '开启' : '关闭'}
                </GothicButton>
                <GothicButton
                  variant={settings.hitboxDebug ? 'blood' : 'iron'}
                  onClick={() => onUpdateSettings({ hitboxDebug: !settings.hitboxDebug })}
                  className="px-3 py-2.5 text-[13px] font-serif"
                >
                  判定框：{settings.hitboxDebug ? '开启' : '关闭'}
                </GothicButton>
              </div>
            </div>
          </GothicPanel>
        </div>
      )}

      {/* Web-Friendly Graceful Exit Farewell Modal */}
      {showExitModal && (
        <div
          data-camp-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-[3px]"
        >
          <GothicPanel className="w-full max-w-md text-center" innerClassName="p-7 sm:p-8" cornerSize="lg">
            <GothicHeading as="h2" className="text-2xl sm:text-3xl mb-3">
              深渊静候你的归来
            </GothicHeading>
            <p className="text-[14.5px] text-[#E8DEC8] leading-relaxed mb-6">
              余烬已在圣所悄然封存，随时可重燃火炬、再启噬魔征程。
            </p>
            <GothicButton
              variant="gold"
              onClick={() => {
                soundEngine.playUiClick();
                setShowExitModal(false);
              }}
              className="px-7 py-2.5 text-[15px] font-serif font-bold tracking-wider"
            >
              返回主界面
            </GothicButton>
          </GothicPanel>
        </div>
      )}

      {/* 0.25s Seamless Black-Fade Scene Transition Curtain */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[100] bg-black transition-opacity duration-250 ease-in-out"
        style={{ opacity: fadeOpacity }}
      />
    </div>
  );
};

