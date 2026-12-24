import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Coins, Flame, Gem, Package, Settings, Sparkles } from 'lucide-react';
import {
  ACHIEVEMENT_POOL,
  ALTAR_ORIGIN_ORDER,
  getAbyssDepth,
  getAchievementProgress,
  getAltarNodeCost,
  getAltarNodeLevel,
  getBlacksmithDialogue,
  MAX_ENHANCE_LEVEL,
  TEMPER_COSTS,
  TRI_ORIGIN_ALTARS,
  TRI_ORIGIN_NODES,
} from '../game/data';
import { MetaProgression, PowerForm, WeaponType } from '../game/types';
import { soundEngine } from '../game/audio';
import { drawHeroFootprint, drawIronweightHero } from '../game/heroSprite';
import {
  AbyssPactTotem,
  AchievementsTotem,
  AnvilWorkshopTotem,
  BestiaryTotem,
  BlacksmithTotem,
  DepartRiftTotem,
  ExitSteleTotem,
  TriOriginAltarTotem,
} from './CampTotems';

export type CampStationId =
  | 'blacksmith'
  | 'anvil'
  | 'altar'
  | 'forge'
  | 'achievements'
  | 'bestiary'
  | 'pact'
  | 'depart'
  | 'exit';

type SceneStationId = Exclude<CampStationId, 'forge'>;

interface CampStationDef {
  id: SceneStationId;
  name: string;
  subtitle: string;
  actionLabel: string;
  x: number;
  y: number;
  radius: number;
  accent: string;
  isPortal?: boolean;
}

interface CampMote {
  x: number;
  y: number;
  vy: number;
  driftPhase: number;
  size: number;
  alpha: number;
  color: string;
}

interface PortalPixelParticle {
  stationId: 'depart' | 'exit';
  mode: 'rise' | 'orbit' | 'pull';
  ox: number;
  oy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  phase: number;
}

interface CampRipple {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  color: string;
}

// Logical dark abyssal camp coordinate space (16:9 aligned with SVG totem overlay)
const SCENE_W = 960;
const SCENE_H = 540;
const WALK_BOUNDS = { left: 96, right: 864, top: 108, bottom: 454 };
const PLAYER_RADIUS = 13;
const PLAYER_SPEED = 235;
const INTERACT_RANGE = 76;
const BLACKSMITH_INTRO_KEY = 'shimo_blacksmith_intro_seen_v1';

// Flanking wrought-iron torch braziers around the top Abyssal Rift
const RIFT_TORCHES = [
  { x: 392, y: 128 },
  { x: 568, y: 128 },
];

// Scene stations keep original layout coordinates (forge moved to top-right gear button; exit stele lifted off bottom edge)
const CAMP_STATIONS: CampStationDef[] = [
  {
    id: 'depart',
    name: '深渊裂隙',
    subtitle: '踏入深渊地牢',
    actionLabel: '踏入裂隙',
    x: 480,
    y: 122,
    radius: 66,
    accent: '#E34A45',
    isPortal: true,
  },
  {
    id: 'blacksmith',
    name: '铁匠莫尔',
    subtitle: '对话与营地事件',
    actionLabel: '对话',
    x: 196,
    y: 222,
    radius: 44,
    accent: '#E5B46E',
  },
  {
    id: 'anvil',
    name: '铁砧工坊',
    subtitle: '配装 · 淬火 · 重铸',
    actionLabel: '打开工坊',
    x: 196,
    y: 348,
    radius: 46,
    accent: '#E0A95A',
  },
  {
    id: 'altar',
    name: '三源祭坛',
    subtitle: '45节点 · 三源天赋',
    actionLabel: '感应祭坛',
    x: 340,
    y: 206,
    radius: 48,
    accent: '#D8B86B',
  },
  {
    id: 'pact',
    name: '深渊契约',
    subtitle: '热度难度词缀',
    actionLabel: '查阅契约',
    x: 620,
    y: 206,
    radius: 46,
    accent: '#FF6A2B',
  },
  {
    id: 'achievements',
    name: '成就魔典',
    subtitle: '印记与奖励领取',
    actionLabel: '翻阅魔典',
    x: 764,
    y: 222,
    radius: 46,
    accent: '#FBBF24',
  },
  {
    id: 'bestiary',
    name: '怪物掉落图鉴',
    subtitle: '魔物机制与掉落',
    actionLabel: '翻阅图鉴',
    x: 764,
    y: 348,
    radius: 46,
    accent: '#93C5FD',
  },
  {
    id: 'exit',
    name: '返回主界面',
    subtitle: '营地出口',
    actionLabel: '返回主界面',
    x: 618,
    y: 392,
    radius: 56,
    accent: '#C8A878',
    isPortal: true,
  },
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

// Deterministic pseudo-random helper so stone flagstones remain stable across renders
function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Pre-bake dark hand-drawn abyssal stone flagstone backdrop (#110F14) onto an offscreen canvas.
 * Eliminates all engineering grids, cold grey outer frames, and watermarks.
 */
function buildFlagstoneBackdrop(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = SCENE_W;
  off.height = SCENE_H;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  // Base deep charcoal-obsidian stone fill (#110F14)
  ctx.fillStyle = '#110F14';
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);

  // Subtle uneven stone slab rows with hand-inked mortar crevices (#0B0A0D)
  const rowH = 44;
  for (let row = 0; row * rowH < SCENE_H + rowH; row++) {
    const y = row * rowH;
    let x = -(row % 2 === 0 ? 18 : 44);
    let col = 0;
    while (x < SCENE_W + 40) {
      const seed = row * 71 + col * 19;
      const w = 54 + Math.floor(seededRand(seed) * 42);
      const jitterY = (seededRand(seed + 3) - 0.5) * 4;
      const tone = seededRand(seed + 7);
      const baseR = 21 + Math.floor(tone * 11);
      const baseG = 18 + Math.floor(tone * 9);
      const baseB = 24 + Math.floor(tone * 11);

      const inset = 2.4;
      const sx = x + inset;
      const sy = y + inset + jitterY * 0.4;
      const sw = w - inset * 2;
      const sh = rowH - inset * 2;

      // Irregular chamfered slab polygon
      ctx.beginPath();
      ctx.moveTo(sx + 3, sy);
      ctx.lineTo(sx + sw - 4, sy + (seededRand(seed + 11) - 0.5) * 2);
      ctx.lineTo(sx + sw, sy + 4);
      ctx.lineTo(sx + sw - (seededRand(seed + 13) - 0.5) * 2, sy + sh - 3);
      ctx.lineTo(sx + sw - 3, sy + sh);
      ctx.lineTo(sx + 4, sy + sh - (seededRand(seed + 17) - 0.5) * 2);
      ctx.lineTo(sx, sy + sh - 4);
      ctx.closePath();

      ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      ctx.fill();

      // Subtle top-left bevel catchlight
      ctx.strokeStyle = 'rgba(200,168,120,0.045)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + 3, sy + 1);
      ctx.lineTo(sx + sw - 5, sy + 1);
      ctx.stroke();

      // Heavy dark hand-drawn ink mortar outline
      ctx.strokeStyle = '#0B0A0D';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Occasional stone fissure crack
      if (seededRand(seed + 23) > 0.62) {
        const cx = sx + sw * (0.25 + seededRand(seed + 29) * 0.5);
        const cy = sy + sh * (0.2 + seededRand(seed + 31) * 0.5);
        ctx.strokeStyle = 'rgba(7,6,9,0.78)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (seededRand(seed + 37) - 0.5) * 18, cy + 7 + seededRand(seed + 41) * 9);
        ctx.lineTo(cx + (seededRand(seed + 43) - 0.5) * 22, cy + 16);
        ctx.stroke();
      }

      x += w;
      col++;
    }
  }

  // Carved stone causeway leading north from center dais to 深渊裂隙
  const pathGrad = ctx.createLinearGradient(480, 125, 480, 340);
  pathGrad.addColorStop(0, 'rgba(130,45,38,0.22)');
  pathGrad.addColorStop(0.55, 'rgba(140,109,70,0.1)');
  pathGrad.addColorStop(1, 'rgba(17,15,20,0)');
  ctx.fillStyle = pathGrad;
  ctx.beginPath();
  ctx.moveTo(432, 126);
  ctx.lineTo(528, 126);
  ctx.lineTo(560, 338);
  ctx.lineTo(400, 338);
  ctx.closePath();
  ctx.fill();

  // Carved bronze-inlaid rune circle around the central camp sanctuary
  ctx.save();
  ctx.translate(480, 314);
  ctx.strokeStyle = 'rgba(140,109,70,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 92, 62, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,109,70,0.14)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.ellipse(0, 0, 74, 49, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Subtle compass cross notches
  ctx.strokeStyle = 'rgba(200,168,120,0.16)';
  ctx.beginPath();
  ctx.moveTo(0, -68);
  ctx.lineTo(0, -54);
  ctx.moveTo(0, 54);
  ctx.lineTo(0, 68);
  ctx.moveTo(-98, 0);
  ctx.lineTo(-84, 0);
  ctx.moveTo(84, 0);
  ctx.lineTo(98, 0);
  ctx.stroke();
  ctx.restore();

  // Hand-drawn subtle ink speckling & soot grime
  for (let i = 0; i < 420; i++) {
    const px = seededRand(i * 13 + 5) * SCENE_W;
    const py = seededRand(i * 29 + 11) * SCENE_H;
    const sz = 1 + seededRand(i * 7 + 3) * 2.2;
    ctx.fillStyle =
      i % 5 === 0
        ? 'rgba(140,109,70,0.06)'
        : 'rgba(6,5,8,0.28)';
    ctx.fillRect(px, py, sz, sz);
  }

  // Heavy abyssal dark outer cliff shadow along walls
  const vig = ctx.createRadialGradient(SCENE_W / 2, SCENE_H * 0.48, 175, SCENE_W / 2, SCENE_H * 0.5, 585);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.68, 'rgba(9,7,11,0.38)');
  vig.addColorStop(1, 'rgba(5,4,7,0.88)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);

  // Hand-drawn ink vignette crosshatch marks in four corners
  ctx.strokeStyle = 'rgba(8,6,10,0.6)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 16; i++) {
    const d = 16 + i * 14;
    ctx.beginPath();
    ctx.moveTo(0, d);
    ctx.lineTo(d, 0);
    ctx.moveTo(SCENE_W, d);
    ctx.lineTo(SCENE_W - d, 0);
    ctx.moveTo(0, SCENE_H - d);
    ctx.lineTo(d, SCENE_H);
    ctx.moveTo(SCENE_W, SCENE_H - d);
    ctx.lineTo(SCENE_W - d, SCENE_H);
    ctx.stroke();
  }

  return off;
}

function renderStationTotem(id: SceneStationId, active: boolean) {
  switch (id) {
    case 'depart':
      return <DepartRiftTotem active={active} />;
    case 'altar':
      return <TriOriginAltarTotem active={active} />;
    case 'pact':
      return <AbyssPactTotem active={active} />;
    case 'blacksmith':
      return <BlacksmithTotem active={active} />;
    case 'anvil':
      return <AnvilWorkshopTotem active={active} />;
    case 'achievements':
      return <AchievementsTotem active={active} />;
    case 'bestiary':
      return <BestiaryTotem active={active} />;
    case 'exit':
      return <ExitSteleTotem active={active} />;
  }
}

interface CampGreyboxSceneProps {
  meta: MetaProgression;
  form?: PowerForm;
  weapon?: WeaponType;
  paused: boolean;
  onInteractStation: (station: CampStationId) => void;
  onExitToTitle: () => void;
}

export const CampGreyboxScene: React.FC<CampGreyboxSceneProps> = ({
  meta,
  form = 'human',
  weapon = 'dagger',
  paused,
  onInteractStation,
  onExitToTitle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropRef = useRef<HTMLCanvasElement | null>(null);
  const playerRef = useRef({
    x: 480,
    y: 314,
    vx: 0,
    vy: 0,
    facing: 0,
    walkCycle: 0,
    stepDist: 0,
    stepFlip: false,
  });
  const footprintsRef = useRef<Array<{ x: number; y: number; facing: number; alpha: number }>>([]);
  const formRef = useRef<PowerForm>(form);
  formRef.current = form;
  const weaponRef = useRef<WeaponType>(weapon);
  weaponRef.current = weapon;
  const keysRef = useRef(new Set<string>());
  const pausedRef = useRef(paused);
  const onInteractRef = useRef(onInteractStation);
  const nearestRef = useRef<CampStationDef | null>(null);
  const hoveredRef = useRef<CampStationDef | null>(null);
  const ripplesRef = useRef<CampRipple[]>([]);
  const motesRef = useRef<CampMote[]>(
    Array.from({ length: 30 }, (_, idx) => {
      const palette = ['#d8b86b', '#e34a45', '#f59e0b', '#93c5fd', '#c8a878'];
      return {
        x: WALK_BOUNDS.left + ((idx * 41) % (WALK_BOUNDS.right - WALK_BOUNDS.left)),
        y: WALK_BOUNDS.top + ((idx * 57) % (WALK_BOUNDS.bottom - WALK_BOUNDS.top)),
        vy: 5 + (idx % 5) * 3.4,
        driftPhase: idx * 1.19,
        size: idx % 4 === 0 ? 3 : 2,
        alpha: 0.16 + (idx % 4) * 0.08,
        color: palette[idx % palette.length],
      };
    })
  );
  const portalParticlesRef = useRef<PortalPixelParticle[]>(
    (['depart', 'exit'] as const).flatMap((stationId) => {
      const count = stationId === 'depart' ? 28 : 14;
      const palette =
        stationId === 'depart'
          ? ['#E34A45', '#FF7B39', '#F6C270', '#FFF1D6']
          : ['#E5C58E', '#C8A878', '#FDE68A', '#F3DFB6'];
      const w = stationId === 'depart' ? 116 : 96;
      const h = stationId === 'depart' ? 58 : 44;
      return Array.from({ length: count }, (_, idx) => {
        const mode: PortalPixelParticle['mode'] =
          stationId === 'depart'
            ? idx % 4 === 0
              ? 'pull'
              : idx % 3 === 0
                ? 'orbit'
                : 'rise'
            : idx % 2 === 0
              ? 'orbit'
              : 'rise';
        const maxLife = 1.4 + (idx % 5) * 0.42;
        return {
          stationId,
          mode,
          ox: (((idx * 29) % 100) / 100 - 0.5) * (w + 20),
          oy: (((idx * 47) % 100) / 100 - 0.5) * (h + 18),
          life: (idx * 0.37) % maxLife,
          maxLife,
          size: idx % 5 === 0 ? 4 : idx % 2 === 0 ? 3 : 2,
          color: palette[idx % palette.length],
          phase: idx * 0.89,
        };
      });
    })
  );

  const [nearestId, setNearestId] = useState<SceneStationId | null>(null);
  const [hoveredId, setHoveredId] = useState<SceneStationId | null>(null);
  const [blacksmithVisited, setBlacksmithVisited] = useState<boolean>(() => {
    try {
      return localStorage.getItem(BLACKSMITH_INTRO_KEY) === '1';
    } catch {
      return false;
    }
  });

  const markBlacksmithVisited = () => {
    setBlacksmithVisited(true);
    try {
      localStorage.setItem(BLACKSMITH_INTRO_KEY, '1');
    } catch {
      // ignore storage quota errors
    }
  };

  const showBlacksmithGuide =
    !blacksmithVisited &&
    (meta.story.deathCount >= 1 || meta.runsCompleted >= 1) &&
    (meta.story.seenDialogues?.length ?? 0) === 0;
  const showBlacksmithGuideRef = useRef(showBlacksmithGuide);
  showBlacksmithGuideRef.current = showBlacksmithGuide;

  pausedRef.current = paused;
  onInteractRef.current = onInteractStation;

  // Real actionable badge counts computed directly from live progression data
  const stationBadges = useMemo(() => {
    const unlockedAchIds = meta.unlockedAchievements ?? [];
    const claimedAchIds = meta.claimedAchievements ?? [];
    const unclaimedAchCount = ACHIEVEMENT_POOL.filter(
      (a) =>
        (unlockedAchIds.includes(a.id) || getAchievementProgress(meta, a) >= a.target) &&
        !claimedAchIds.includes(a.id)
    ).length;

    let affordableAltarNodes = 0;
    for (const origin of ALTAR_ORIGIN_ORDER) {
      const resKey = TRI_ORIGIN_ALTARS[origin].resourceKey;
      const balance = meta[resKey] ?? 0;
      for (const node of TRI_ORIGIN_NODES) {
        if (node.origin !== origin) continue;
        const lv = getAltarNodeLevel(meta.altarUnlocked, node.id);
        if (lv >= node.maxLevel) continue;
        if (node.requires && getAltarNodeLevel(meta.altarUnlocked, node.requires) < 1) continue;
        const cost = getAltarNodeCost(node, lv);
        if (balance >= cost) affordableAltarNodes++;
      }
    }

    // Real forgeable / unequipped stash relics count
    const allGear = [
      meta.loadout.weapon,
      meta.loadout.armor,
      meta.loadout.relic1,
      meta.loadout.relic2,
      ...meta.stash,
    ].filter((g): g is NonNullable<typeof g> => g !== null);

    let temperableCount = 0;
    for (const gear of allGear) {
      const lv = gear.enhanceLevel ?? 0;
      if (lv >= MAX_ENHANCE_LEVEL) continue;
      const nextCost = TEMPER_COSTS[lv + 1];
      if (nextCost && meta.embers >= nextCost.embers && meta.souls >= nextCost.souls) {
        temperableCount++;
      }
    }
    const anvilBadge = temperableCount > 0 ? temperableCount : meta.stash.length;

    const hasStoryDialogue = getBlacksmithDialogue(meta).id.startsWith('DLG_STORY_');

    return {
      achievements: unclaimedAchCount > 0 ? String(unclaimedAchCount) : null,
      altar: affordableAltarNodes > 0 ? String(affordableAltarNodes) : null,
      anvil: anvilBadge > 0 ? String(anvilBadge) : null,
      blacksmith: hasStoryDialogue ? '!' : null,
    } as Partial<Record<SceneStationId, string | null>>;
  }, [meta]);

  const abyssDepth = getAbyssDepth(meta.abyssPacts);

  useEffect(() => {
    const clearKeys = () => keysRef.current.clear();

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
        keysRef.current.add(e.code);
        return;
      }
      if (e.code === 'KeyF' && !e.repeat) {
        e.preventDefault();
        const target = nearestRef.current;
        if (target) {
          soundEngine.playUiClick();
          ripplesRef.current.push({
            x: target.x,
            y: target.y,
            radius: 18,
            alpha: 0.9,
            color: target.accent,
          });
          if (target.id === 'exit') {
            onExitToTitle();
          } else {
            if (target.id === 'blacksmith') markBlacksmithVisited();
            onInteractRef.current(target.id);
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
    };
  }, [onExitToTitle]);

  useEffect(() => {
    if (paused) {
      keysRef.current.clear();
      hoveredRef.current = null;
      setHoveredId(null);
    }
  }, [paused]);

  const triggerStationClick = (st: CampStationDef) => {
    if (pausedRef.current) return;
    soundEngine.playUiClick();
    ripplesRef.current.push({
      x: st.x,
      y: st.y,
      radius: 20,
      alpha: 0.92,
      color: st.accent,
    });
    if (st.id === 'exit') {
      onExitToTitle();
    } else {
      if (st.id === 'blacksmith') markBlacksmithVisited();
      onInteractRef.current(st.id);
    }
  };

  useEffect(() => {
    if (!backdropRef.current) {
      backdropRef.current = buildFlagstoneBackdrop();
    }

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (ctx: CanvasRenderingContext2D, nowSec: number, dt: number) => {
      ctx.clearRect(0, 0, SCENE_W, SCENE_H);

      // 1. Hand-painted charcoal dark stone flagstone floor (#110F14)
      if (backdropRef.current) {
        ctx.drawImage(backdropRef.current, 0, 0);
      }

      const p = playerRef.current;

      // 2. Ambient warm forge & crimson rift environmental lighting pools
      const riftBreath = 0.5 + 0.35 * Math.sin(nowSec * 2.2) + 0.15 * Math.sin(nowSec * 5.1);
      const riftPool = ctx.createRadialGradient(480, 122, 16, 480, 122, 215 + riftBreath * 26);
      riftPool.addColorStop(0, `rgba(227,74,69,${0.26 + riftBreath * 0.11})`);
      riftPool.addColorStop(0.45, `rgba(145,28,28,${0.14 + riftBreath * 0.05})`);
      riftPool.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = riftPool;
      ctx.beginPath();
      ctx.arc(480, 122, 240, 0, Math.PI * 2);
      ctx.fill();

      // Flanking warm flickering torchlight pools around top Abyssal Rift
      for (let i = 0; i < RIFT_TORCHES.length; i++) {
        const tc = RIFT_TORCHES[i];
        const flicker = 0.85 + 0.15 * Math.sin(nowSec * 8.4 + i * 2.7) * Math.cos(nowSec * 4.7 + i);
        const tg = ctx.createRadialGradient(tc.x, tc.y, 4, tc.x, tc.y, 108 * flicker);
        tg.addColorStop(0, `rgba(255,168,76,${0.28 * flicker})`);
        tg.addColorStop(0.5, `rgba(220,88,28,${0.12 * flicker})`);
        tg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(tc.x, tc.y, 120, 0, Math.PI * 2);
        ctx.fill();
      }

      // West forge warm ember spill near Blacksmith Mor & Anvil
      const forgeFlicker = 0.88 + 0.12 * Math.sin(nowSec * 5.6);
      const forgeGlow = ctx.createRadialGradient(196, 285, 14, 196, 285, 185);
      forgeGlow.addColorStop(0, `rgba(245,120,42,${0.2 * forgeFlicker})`);
      forgeGlow.addColorStop(0.55, 'rgba(140,62,22,0.08)');
      forgeGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = forgeGlow;
      ctx.beginPath();
      ctx.arc(196, 285, 190, 0, Math.PI * 2);
      ctx.fill();

      // Tri-Origin Altar soft ambient bronze-gold & sage shimmer
      const altarGlow = ctx.createRadialGradient(340, 206, 8, 340, 206, 110);
      altarGlow.addColorStop(0, 'rgba(216,184,107,0.16)');
      altarGlow.addColorStop(0.6, 'rgba(132,150,91,0.06)');
      altarGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = altarGlow;
      ctx.beginPath();
      ctx.arc(340, 206, 115, 0, Math.PI * 2);
      ctx.fill();

      // Warm torch/lantern aura following the central walkable character
      const pFlicker = 0.92 + 0.08 * Math.sin(nowSec * 6.3);
      const playerGlow = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, 130 * pFlicker);
      playerGlow.addColorStop(0, 'rgba(255,212,138,0.22)');
      playerGlow.addColorStop(0.45, 'rgba(216,148,74,0.09)');
      playerGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = playerGlow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 136, 0, Math.PI * 2);
      ctx.fill();

      // Subtle guiding line when hovering a distant station
      const nearTarget = nearestRef.current;
      const hoverTarget = pausedRef.current ? null : hoveredRef.current;
      if (hoverTarget && hoverTarget.id !== nearTarget?.id) {
        ctx.save();
        ctx.strokeStyle = hexToRgba(hoverTarget.accent, 0.28);
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 7]);
        ctx.lineDashOffset = -nowSec * 20;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(hoverTarget.x, hoverTarget.y);
        ctx.stroke();
        ctx.restore();
      }

      // Draw wrought-iron flickering torch braziers beside the Abyssal Rift
      for (let i = 0; i < RIFT_TORCHES.length; i++) {
        const tc = RIFT_TORCHES[i];
        const fl = 0.85 + 0.15 * Math.sin(nowSec * 9.5 + i * 2.1);
        ctx.save();
        // Stand base
        ctx.fillStyle = '#0B0A0D';
        ctx.beginPath();
        ctx.ellipse(tc.x, tc.y + 10, 9, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2A2224';
        ctx.strokeStyle = '#0B0A0D';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tc.x - 7, tc.y + 1);
        ctx.lineTo(tc.x + 7, tc.y + 1);
        ctx.lineTo(tc.x + 5, tc.y + 9);
        ctx.lineTo(tc.x - 5, tc.y + 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Bronze bowl rim
        ctx.strokeStyle = '#8C6D46';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tc.x - 7, tc.y + 1);
        ctx.lineTo(tc.x + 7, tc.y + 1);
        ctx.stroke();
        // Layered pixel-flickering flame
        ctx.fillStyle = '#E34A45';
        ctx.fillRect(Math.round(tc.x - 4), Math.round(tc.y - 8 * fl), 8, Math.round(9 * fl));
        ctx.fillStyle = '#FF8A2B';
        ctx.fillRect(Math.round(tc.x - 3), Math.round(tc.y - 10 * fl), 6, Math.round(8 * fl));
        ctx.fillStyle = '#FFF1C2';
        ctx.fillRect(Math.round(tc.x - 1.5), Math.round(tc.y - 6 * fl), 3, Math.round(5 * fl));
        ctx.restore();
      }

      // Draw expanding interaction ripples
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rp = ripplesRef.current[i];
        rp.radius += 116 * dt;
        rp.alpha -= 1.6 * dt;
        if (rp.alpha <= 0) {
          ripplesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = hexToRgba(rp.color, rp.alpha);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Station ground illumination & subtle breathing pulse rings beneath SVG totems
      for (const st of CAMP_STATIONS) {
        const isActive = nearTarget?.id === st.id || (!pausedRef.current && hoverTarget?.id === st.id);
        const pulse = 0.5 + 0.5 * Math.sin(nowSec * (isActive ? 4.2 : 2.1) + st.x * 0.02);

        if (isActive) {
          ctx.save();
          const r = st.radius * (0.94 + pulse * 0.08);
          const g = ctx.createRadialGradient(st.x, st.y + 8, 6, st.x, st.y + 8, r + 24);
          g.addColorStop(0, hexToRgba(st.accent, 0.34));
          g.addColorStop(0.55, hexToRgba(st.accent, 0.12));
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(st.x, st.y + 10, r + 22, r * 0.65 + 14, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = hexToRgba(st.accent, 0.55 + pulse * 0.35);
          ctx.lineWidth = 1.8;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.ellipse(st.x, st.y + 16, st.radius * 0.88, st.radius * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Dynamic integer-snapped pixel particles around 深渊裂隙 and 返回主界面/营地出口
      for (const st of CAMP_STATIONS) {
        if (!st.isPortal) continue;
        const isDepart = st.id === 'depart';
        const isActive = nearTarget?.id === st.id || hoverTarget?.id === st.id;
        const speedBoost = isActive ? 1.65 : 1;
        const pw = isDepart ? 116 : 102;
        const ph = isDepart ? 60 : 44;

        ctx.save();
        for (const pt of portalParticlesRef.current) {
          if (pt.stationId !== st.id) continue;
          if (pt.mode === 'orbit') {
            const t = (nowSec * (isDepart ? 0.25 : 0.17) * speedBoost + pt.phase) % 1;
            const hw = pw * 0.5 + 8;
            const hh = ph * 0.5 + 7;
            const perim = (hw + hh) * 4;
            const dist = t * perim;
            let px = st.x;
            let py = st.y;
            if (dist < hw * 2) {
              px = st.x - hw + dist;
              py = st.y - hh;
            } else if (dist < hw * 2 + hh * 2) {
              px = st.x + hw;
              py = st.y - hh + (dist - hw * 2);
            } else if (dist < hw * 4 + hh * 2) {
              px = st.x + hw - (dist - hw * 2 - hh * 2);
              py = st.y + hh;
            } else {
              px = st.x - hw;
              py = st.y + hh - (dist - hw * 4 - hh * 2);
            }
            const tw = 0.45 + 0.55 * Math.sin(nowSec * 5.2 + pt.phase * 3);
            ctx.fillStyle = hexToRgba(pt.color, tw * (isActive ? 0.95 : 0.65));
            ctx.fillRect(Math.round(px - pt.size / 2), Math.round(py - pt.size / 2), pt.size, pt.size);
            continue;
          }

          pt.life += dt * speedBoost;
          if (pt.life >= pt.maxLife) {
            pt.life = 0;
            const randA = (Math.sin(nowSec * 19.7 + pt.phase * 13.1) + 1) * 0.5;
            const randB = (Math.cos(nowSec * 14.3 + pt.phase * 7.7) + 1) * 0.5;
            if (pt.mode === 'pull') {
              const ang = randA * Math.PI * 2;
              const r = pw * (0.48 + randB * 0.25);
              pt.ox = Math.cos(ang) * r;
              pt.oy = Math.sin(ang) * r * 0.58;
            } else {
              pt.ox = (randA - 0.5) * (pw + 14);
              pt.oy = (randB * 0.65 - 0.1) * ph * 0.55 + 6;
            }
          }

          const lifeRatio = pt.life / pt.maxLife;
          let px = st.x + pt.ox;
          let py = st.y + pt.oy;
          if (pt.mode === 'pull') {
            const shrink = 1 - lifeRatio * 0.85;
            px = st.x + pt.ox * shrink;
            py = st.y + pt.oy * shrink;
          } else {
            px = st.x + pt.ox + Math.sin(nowSec * 2.8 + pt.phase) * (5 + lifeRatio * 5);
            py = st.y + pt.oy - lifeRatio * (isDepart ? 46 : 30);
          }
          const fade = Math.sin(lifeRatio * Math.PI);
          const sz = lifeRatio > 0.78 ? Math.max(1, pt.size - 1) : pt.size;
          ctx.fillStyle = hexToRgba(pt.color, fade * (isDepart ? 0.86 : 0.64));
          ctx.fillRect(Math.round(px - sz / 2), Math.round(py - sz / 2), sz, sz);
        }
        ctx.restore();
      }

      // Ambient drifting camp embers & dust motes (pixel-snapped)
      for (const m of motesRef.current) {
        m.y -= m.vy * dt;
        if (m.y < 76) {
          m.y = SCENE_H - 64;
          m.x = WALK_BOUNDS.left + ((m.x + 173) % (WALK_BOUNDS.right - WALK_BOUNDS.left));
        }
        const mx = m.x + Math.sin(nowSec * 0.9 + m.driftPhase) * 8;
        ctx.fillStyle = hexToRgba(m.color, m.alpha * (0.65 + 0.35 * Math.sin(nowSec * 2.2 + m.driftPhase)));
        ctx.fillRect(Math.round(mx), Math.round(m.y), m.size, m.size);
      }

      // Heavy dark-iron footstep residual imprints when walking in camp
      for (let i = footprintsRef.current.length - 1; i >= 0; i--) {
        const fp = footprintsRef.current[i];
        fp.alpha -= dt * 0.95;
        if (fp.alpha <= 0.02) {
          footprintsRef.current.splice(i, 1);
          continue;
        }
        drawHeroFootprint(ctx, fp.x, fp.y, fp.facing, fp.alpha, false);
      }

      // First-run camp onboarding guide line from hero's feet to Blacksmith Mor
      if (showBlacksmithGuideRef.current) {
        const bs = CAMP_STATIONS.find((s) => s.id === 'blacksmith');
        if (bs) {
          const pulse = 0.5 + 0.5 * Math.sin(nowSec * 3.8);
          ctx.save();
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.42 + pulse * 0.34})`;
          ctx.lineWidth = 2.2;
          ctx.setLineDash([8, 7]);
          ctx.lineDashOffset = -nowSec * 28;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + 8);
          ctx.lineTo(bs.x, bs.y + 12);
          ctx.stroke();
          ctx.setLineDash([]);
          const ring = ctx.createRadialGradient(bs.x, bs.y + 12, 6, bs.x, bs.y + 12, 46 + pulse * 10);
          ring.addColorStop(0, `rgba(253, 224, 71, ${0.26 + pulse * 0.16})`);
          ring.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = ring;
          ctx.beginPath();
          ctx.ellipse(bs.x, bs.y + 12, 54 + pulse * 10, 28 + pulse * 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Central walkable hero: Ironweight Swordbearer (reflecting selected PowerForm)
      const campMoving = Math.hypot(p.vx, p.vy) > 10;
      drawIronweightHero(ctx, {
        x: p.x,
        y: p.y,
        scale: 1.24,
        form: formRef.current,
        weapon: weaponRef.current,
        facing: p.facing,
        actionState: 'idle',
        walkCycle: p.walkCycle,
        animTime: nowSec,
        isMoving: campMoving,
        moveAngle: p.facing,
      });

      // Final soft outer edge vignette so scene dissolves smoothly into deep abyssal obsidian
      const edgeVig = ctx.createRadialGradient(SCENE_W / 2, SCENE_H * 0.49, 260, SCENE_W / 2, SCENE_H * 0.5, 580);
      edgeVig.addColorStop(0, 'rgba(0,0,0,0)');
      edgeVig.addColorStop(1, 'rgba(5,4,7,0.68)');
      ctx.fillStyle = edgeVig;
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!pausedRef.current) {
        const p = playerRef.current;
        const keys = keysRef.current;
        let mx = 0;
        let my = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;

        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          mx /= len;
          my /= len;
          p.vx = mx * PLAYER_SPEED;
          p.vy = my * PLAYER_SPEED;
          p.facing = Math.atan2(my, mx);
          p.walkCycle += dt * 11.5;
          p.stepDist += PLAYER_SPEED * dt;
          if (p.stepDist >= 26) {
            p.stepDist = 0;
            p.stepFlip = !p.stepFlip;
            const perp = p.facing + Math.PI / 2;
            const side = p.stepFlip ? 5 : -5;
            footprintsRef.current.push({
              x: p.x + Math.cos(perp) * side,
              y: p.y + 11 + Math.sin(perp) * side * 0.45,
              facing: p.facing,
              alpha: 0.65,
            });
            if (footprintsRef.current.length > 14) footprintsRef.current.shift();
          }
        } else {
          p.vx = 0;
          p.vy = 0;
        }

        p.x = Math.max(
          WALK_BOUNDS.left + PLAYER_RADIUS,
          Math.min(WALK_BOUNDS.right - PLAYER_RADIUS, p.x + p.vx * dt)
        );
        p.y = Math.max(
          WALK_BOUNDS.top + PLAYER_RADIUS,
          Math.min(WALK_BOUNDS.bottom - PLAYER_RADIUS, p.y + p.vy * dt)
        );

        let best: CampStationDef | null = null;
        let bestDist = INTERACT_RANGE;
        for (const st of CAMP_STATIONS) {
          const d = Math.hypot(p.x - st.x, p.y - st.y);
          if (d <= bestDist) {
            bestDist = d;
            best = st;
          }
        }
        if (best?.id !== nearestRef.current?.id) {
          nearestRef.current = best;
          setNearestId(best?.id ?? null);
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        draw(ctx, now / 1000, dt);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const activeHintStation =
    CAMP_STATIONS.find((s) => s.id === (nearestId ?? hoveredId)) ?? null;

  return (
    <div
      data-camp-modal="true"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#09070B] overflow-hidden"
    >
      {/* Aspect-locked 16:9 Stage ensures Canvas lighting/particles and bespoke SVG totems align 1:1 at every viewport size */}
      <div className="relative w-full h-full max-w-[1600px] max-h-[900px] aspect-[16/9] mx-auto overflow-hidden bg-[#110F14]">
        <canvas
          ref={canvasRef}
          width={SCENE_W}
          height={SCENE_H}
          className="absolute inset-0 w-full h-full block"
        />

        {/* Subtle Dark Hand-Drawn Vignette Overlay */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: 'inset 0 0 110px rgba(4,3,6,0.92), inset 0 0 42px rgba(4,3,6,0.8)',
          }}
        />

        {/* Bespoke SVG Building Totems + Interactive Click/Hover Targets + Scroll Prompts + Notification Badges */}
        <div className="absolute inset-0">
          {CAMP_STATIONS.map((st) => {
            const isNear = nearestId === st.id;
            const isHovered = !paused && hoveredId === st.id;
            const isActive = isNear || isHovered;
            const badge = stationBadges[st.id];
            const isExit = st.id === 'exit';

            return (
              <button
                key={st.id}
                type="button"
                aria-label={`${st.name}：${st.subtitle}`}
                onMouseEnter={() => {
                  if (pausedRef.current) return;
                  hoveredRef.current = st;
                  setHoveredId(st.id);
                }}
                onMouseLeave={() => {
                  if (hoveredRef.current?.id === st.id) {
                    hoveredRef.current = null;
                    setHoveredId(null);
                  }
                }}
                onClick={() => triggerStationClick(st)}
                style={{
                  left: `${(st.x / SCENE_W) * 100}%`,
                  top: `${(st.y / SCENE_H) * 100}%`,
                }}
                className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C58E] rounded-[4px]"
              >
                {/* Floating Left-to-Right Fading Black-Gold Scroll Prompt */}
                <div
                  className={`pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[calc(100%+4px)] z-20 transition-all duration-150 ${
                    isActive && !paused
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-0 translate-y-1.5'
                  }`}
                >
                  <div
                    className="relative flex items-center gap-2 px-5 py-1 whitespace-nowrap"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(16,12,10,0) 0%, rgba(18,13,11,0.96) 18%, rgba(18,13,11,0.96) 82%, rgba(16,12,10,0) 100%)',
                    }}
                  >
                    <div
                      className="pointer-events-none absolute inset-x-0 top-0 h-[1px]"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, #D8B86B 24%, #E5C58E 50%, #D8B86B 76%, transparent 100%)',
                      }}
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px]"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, #8C6D46 24%, #D8B86B 50%, #8C6D46 76%, transparent 100%)',
                      }}
                    />
                    <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 text-[13px] font-mono-num font-bold rounded-[2px] bg-gradient-to-b from-[#FDE68A] to-[#C89B49] text-[#140E08] border border-[#0B0A0D] shadow-[0_0_8px_rgba(245,194,102,0.55)]">
                      F
                    </span>
                    <span className="text-sm font-serif font-bold tracking-wide text-[#F3DFB6] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {st.actionLabel}
                    </span>
                  </div>
                </div>

                {/* First-Run Golden Onboarding Marker above Blacksmith Mor */}
                {st.id === 'blacksmith' && showBlacksmithGuide && !paused && (
                  <div
                    className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-30 whitespace-nowrap transition-all duration-150 ${
                      isActive ? 'bottom-[calc(100%+36px)]' : 'bottom-[calc(100%+6px)]'
                    }`}
                  >
                    <div className="camp-badge-breathe inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-[#FDE047] bg-gradient-to-b from-[#784915] to-[#2e1808] text-[#FEF3C7] text-xs font-serif font-bold shadow-[0_0_16px_rgba(253,224,71,0.6)]">
                      <span className="text-[#FDE047] font-mono-num">[!]</span>
                      <span>首次访谈</span>
                    </div>
                  </div>
                )}

                {/* Breathing Glow & Totem Container */}
                <div
                  className={`relative flex items-center justify-center transition-transform duration-150 ${
                    isActive ? '-translate-y-1 scale-[1.06]' : 'group-hover:-translate-y-0.5'
                  }`}
                  style={{
                    filter: isActive
                      ? `drop-shadow(0 0 14px ${hexToRgba(st.accent, 0.72)}) drop-shadow(0 4px 8px rgba(0,0,0,0.9))`
                      : 'drop-shadow(0 4px 8px rgba(0,0,0,0.85))',
                  }}
                >
                  {renderStationTotem(st.id, isActive)}

                  {/* Exit stele inline inscribed text */}
                  {isExit && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-0.5 pb-2.5 leading-tight">
                      <span
                        className={`text-[13px] font-serif font-bold tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                          isActive ? 'text-[#FEF3C7]' : 'text-[#E8DEC8]'
                        }`}
                      >
                        {st.name}
                      </span>
                      <span className="text-[11px] font-serif text-[#E8DEC8]/85 tracking-widest">
                        {st.subtitle}
                      </span>
                    </div>
                  )}

                  {/* Real Actionable Breathing Dark-Gold Corner Badge */}
                  {badge && (
                    <span
                      className="camp-badge-breathe absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1 flex items-center justify-center text-[12px] font-mono-num font-bold text-[#FEF3C7] rounded-[3px] border border-[#E5C58E] bg-gradient-to-b from-[#6B461D] to-[#2B190B] z-10"
                      title={`可处理事项：${badge}`}
                    >
                      {badge}
                    </span>
                  )}
                </div>

                {/* Station Label (non-exit stations show carved bronze typography below totem) */}
                {!isExit && (
                  <div className="mt-1 flex flex-col items-center leading-tight pointer-events-none">
                    <span
                      className={`text-[14px] font-serif font-bold tracking-wider whitespace-nowrap drop-shadow-[0_2px_3px_rgba(0,0,0,0.98)] transition-colors ${
                        isActive ? 'text-[#FFF3D6]' : 'text-[#E8DEC8]'
                      }`}
                    >
                      {st.name}
                    </span>
                    <span
                      className="text-[12px] font-serif whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.98)] transition-colors"
                      style={{ color: isActive ? st.accent : '#E8DEC8' }}
                    >
                      {st.subtitle}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* 5. Top-Left Translucent Dark-Gold Resource Status Bar */}
        <div className="absolute top-3.5 left-4 z-20 flex flex-wrap items-center gap-3.5 px-4 py-2 rounded-[3px] bg-[#110E13]/88 border border-[#8C6D46]/70 backdrop-blur-[3px] shadow-[0_6px_24px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(235,204,148,0.2)]">
          <div className="flex items-center gap-1.5 text-[13px] font-serif font-bold text-[#F3DFB6] whitespace-nowrap">
            <span>沉铁持剑者</span>
            <span className="text-[11px] text-[#E8DEC8]/75 font-normal hidden md:inline">Ironweight Swordbearer</span>
          </div>
          <span className="text-[#8C6D46]/60 text-xs" aria-hidden="true">|</span>
          <div className="flex items-center gap-1.5 text-[13px] font-mono-num whitespace-nowrap">
            <Coins className="w-3.5 h-3.5 text-[#E5C58E]" aria-hidden="true" />
            <span className="text-[#E8DEC8]">恶魔余烬</span>
            <strong className="text-[#FEF3C7]">{meta.souls}</strong>
          </div>
          <span className="text-[#8C6D46]/60 text-xs" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5 text-[13px] font-mono-num whitespace-nowrap">
            <Sparkles className="w-3.5 h-3.5 text-[#D8B86B]" aria-hidden="true" />
            <span className="text-[#E8DEC8]">结晶</span>
            <strong className="text-[#F5E6C4]">{meta.celestialCrystals ?? 0}</strong>
          </div>
          <span className="text-[#8C6D46]/60 text-xs" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5 text-[13px] font-mono-num whitespace-nowrap">
            <Flame className="w-3.5 h-3.5 text-[#E34A45]" aria-hidden="true" />
            <span className="text-[#F2A6A4]">血坛余烬</span>
            <strong className="text-[#FFD6D4]">{meta.embers}</strong>
          </div>
          <span className="text-[#8C6D46]/60 text-xs" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5 text-[13px] font-mono-num whitespace-nowrap">
            <Gem className="w-3.5 h-3.5 text-[#84965B]" aria-hidden="true" />
            <span className="text-[#C2D49A]">兽魂</span>
            <strong className="text-[#DCE8BD]">{meta.primalSouls ?? 0}</strong>
          </div>
          <span className="text-[#8C6D46]/60 text-xs" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5 text-[13px] font-mono-num whitespace-nowrap">
            <Package className="w-3.5 h-3.5 text-[#C8A878]" aria-hidden="true" />
            <span className="text-[#E8DEC8]">遗物</span>
            <strong className="text-[#F3DFB6]">{meta.stash.length}</strong>
          </div>
          {abyssDepth > 0 && (
            <>
              <span className="text-[#8C6D46]/60 text-xs" aria-hidden="true">·</span>
              <span className="text-[13px] font-mono-num text-[#FF8A2B] whitespace-nowrap">
                深渊 {abyssDepth} 级
              </span>
            </>
          )}
        </div>

        {/* 4. Top-Right Bronze Gear Icon Button (replaces removed bottom-left 强化与设置 test station) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiClick();
            onInteractStation('forge');
          }}
          title="强化与设置"
          aria-label="打开强化与设置"
          className="gothic-iron-btn absolute top-3.5 right-4 z-20 flex items-center gap-2 px-3 py-2 text-[13px] font-serif font-semibold"
        >
          <Settings className="w-4 h-4 text-[#E5C58E]" aria-hidden="true" />
          <span className="hidden sm:inline whitespace-nowrap">强化与设置</span>
        </button>

        {/* Quiet Bottom Camp Control Line */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-2.5 z-10 flex items-center justify-center px-6"
        >
          <div
            className="flex items-center gap-4 px-6 py-1 text-[13px] font-serif text-[#E8DEC8] whitespace-nowrap"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(12,9,13,0.82) 18%, rgba(12,9,13,0.82) 82%, transparent 100%)',
            }}
          >
            <span>
              <strong className="text-[#FDE68A] font-mono-num">WASD</strong> 移动
            </span>
            <span className="text-[#8C6D46]/60" aria-hidden="true">·</span>
            <span>
              <strong className="text-[#FDE68A] font-mono-num">F</strong> 或 <strong className="text-[#FDE68A]">点击建筑</strong> 打开
            </span>
            {activeHintStation && (
              <>
                <span className="text-[#8C6D46]/60" aria-hidden="true">·</span>
                <span className="text-[#F3DFB6]">
                  当前：{activeHintStation.name}（{activeHintStation.actionLabel}）
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
