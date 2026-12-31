import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Coins,
  Compass,
  Flame,
  Gem,
  Hammer,
  LogOut,
  Package,
  ScrollText,
  Settings,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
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
import { MetaProgression, OriginId, PowerForm, WeaponType } from '../game/types';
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
  modeTag: '独立子场景' | '原地弹窗' | '战斗出征' | '返回标题';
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

interface ForgeSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface CampRipple {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  color: string;
}

export interface SanctuaryEvolution {
  stage: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  dominantOrigin: OriginId;
  totalAltarPts: number;
  originPts: Record<OriginId, number>;
  hasForgeFire: boolean;
  hasRestoredPillars: boolean;
  hasAwakening: boolean;
  hasSealBarrier: boolean;
}

// Logical Ember Sanctuary coordinate space (1280x720 Gothic ruin stage)
const SCENE_W = 1280;
const SCENE_H = 720;
const WALK_BOUNDS = { left: 112, right: 1168, top: 146, bottom: 616 };
const HERO_SPAWN = { x: 640, y: 412 };
const PLAYER_RADIUS = 14;
const PLAYER_SPEED = 270;
const INTERACT_RANGE = 104;
const BLACKSMITH_INTRO_KEY = 'shimo_blacksmith_intro_seen_v1';

// Flanking wrought-iron torch braziers around the north Abyssal Rift
const RIFT_TORCHES = [
  { x: 512, y: 154 },
  { x: 768, y: 154 },
];

// Outer sanctuary stone pillars & wall sconces (evolve from ruined stumps -> restored pillars + gold banners -> origin vines/flames)
const SANCTUARY_PILLARS = [
  { x: 204, y: 152, side: 'left' as const },
  { x: 432, y: 164, side: 'left' as const },
  { x: 848, y: 164, side: 'right' as const },
  { x: 1076, y: 152, side: 'right' as const },
  { x: 156, y: 556, side: 'left' as const },
  { x: 452, y: 598, side: 'left' as const },
  { x: 828, y: 598, side: 'right' as const },
  { x: 1124, y: 556, side: 'right' as const },
];

// Beast-origin ancient bone totems (visible when stage >= 4 && dominantOrigin === 'beast')
const BEAST_TOTEMS = [
  { x: 376, y: 312 },
  { x: 904, y: 312 },
  { x: 412, y: 526 },
  { x: 868, y: 526 },
];

const CAMP_STATIONS: CampStationDef[] = [
  {
    id: 'depart',
    name: '深渊裂隙',
    subtitle: '踏入地牢探索',
    actionLabel: '踏入裂隙',
    modeTag: '战斗出征',
    x: 640,
    y: 146,
    radius: 78,
    accent: '#E34A45',
    isPortal: true,
  },
  {
    id: 'altar',
    name: '三源祭坛殿堂',
    subtitle: '圣辉 · 血色 · 兽魂',
    actionLabel: '进入殿堂',
    modeTag: '独立子场景',
    x: 296,
    y: 212,
    radius: 60,
    accent: '#D8B86B',
  },
  {
    id: 'blacksmith',
    name: '铁匠莫尔',
    subtitle: '对话与营地事件',
    actionLabel: '交谈',
    modeTag: '原地弹窗',
    x: 168,
    y: 364,
    radius: 56,
    accent: '#E5B46E',
  },
  {
    id: 'anvil',
    name: '铁砧工坊',
    subtitle: '配装 · 淬火 · 重铸',
    actionLabel: '进入工坊',
    modeTag: '独立子场景',
    x: 296,
    y: 514,
    radius: 60,
    accent: '#E0A95A',
  },
  {
    id: 'pact',
    name: '深渊契约',
    subtitle: '热度词缀石碑',
    actionLabel: '查阅契约',
    modeTag: '原地弹窗',
    x: 964,
    y: 212,
    radius: 56,
    accent: '#FF6A2B',
  },
  {
    id: 'achievements',
    name: '成就魔典',
    subtitle: '印记与奖励领取',
    actionLabel: '翻阅魔典',
    modeTag: '原地弹窗',
    x: 1092,
    y: 326,
    radius: 54,
    accent: '#FBBF24',
  },
  {
    id: 'bestiary',
    name: '怪物图鉴',
    subtitle: '魔物机制与掉落',
    actionLabel: '翻阅图鉴',
    modeTag: '原地弹窗',
    x: 1092,
    y: 466,
    radius: 54,
    accent: '#93C5FD',
  },
  {
    id: 'exit',
    name: '返回主界面',
    subtitle: '传送石碑',
    actionLabel: '返回主界面',
    modeTag: '返回标题',
    x: 956,
    y: 548,
    radius: 62,
    accent: '#C8A878',
    isPortal: true,
  },
];

const QUICK_NAV_ICON: Record<CampStationId, React.ComponentType<{ className?: string }>> = {
  depart: Swords,
  altar: Sparkles,
  anvil: Hammer,
  pact: Flame,
  blacksmith: ScrollText,
  achievements: Trophy,
  bestiary: BookOpen,
  forge: Settings,
  exit: LogOut,
};

const ORIGIN_LABEL: Record<OriginId, string> = {
  divine: '圣辉誓约',
  demon: '血色星象',
  beast: '荒古兽魂',
};

const ORIGIN_COLOR: Record<OriginId, string> = {
  divine: TRI_ORIGIN_ALTARS.divine.accent,
  demon: TRI_ORIGIN_ALTARS.demon.accent,
  beast: TRI_ORIGIN_ALTARS.beast.accent,
};

export function computeSanctuaryEvolution(meta: MetaProgression): SanctuaryEvolution {
  const originPts: Record<OriginId, number> = {
    divine: 0,
    demon: 0,
    beast: 0,
  };
  for (const node of TRI_ORIGIN_NODES) {
    originPts[node.origin] += getAltarNodeLevel(meta.altarUnlocked, node.id);
  }
  const totalAltarPts = originPts.divine + originPts.demon + originPts.beast;

  let dominantOrigin: OriginId = 'demon';
  if (originPts.divine >= originPts.demon && originPts.divine >= originPts.beast) {
    dominantOrigin = originPts.divine > originPts.demon ? 'divine' : 'demon';
  } else if (originPts.beast > originPts.demon && originPts.beast > originPts.divine) {
    dominantOrigin = 'beast';
  }

  const bossKills =
    (meta.bestiary?.boss_paladin?.kills ?? 0) +
    (meta.bestiary?.boss_wolf_king?.kills ?? 0);
  const highHeatCleared =
    (meta.runsCompleted >= 1 || bossKills > 0) && getAbyssDepth(meta.abyssPacts) >= 2;

  let stage: 1 | 2 | 3 | 4 | 5 = 1;
  if (highHeatCleared) {
    stage = 5;
  } else if (totalAltarPts >= 30) {
    stage = 4;
  } else if (meta.runsCompleted >= 3 || totalAltarPts >= 15) {
    stage = 3;
  } else if (meta.runsCompleted >= 1 || totalAltarPts >= 5) {
    stage = 2;
  }

  const stageMeta: Record<1 | 2 | 3 | 4 | 5, { title: string; subtitle: string }> = {
    1: { title: '残破圣所', subtitle: '孤灯微燃 · 石柱倾颓' },
    2: { title: '余烬复燃', subtitle: '熔炉苏醒 · 壁灯重明' },
    3: { title: '圣所复兴', subtitle: '石柱归位 · 战旗高悬' },
    4: {
      title: `三源觉醒 · ${ORIGIN_LABEL[dominantOrigin]}`,
      subtitle:
        dominantOrigin === 'divine'
          ? '彩窗圣光垂落'
          : dominantOrigin === 'demon'
            ? '熔岩裂纹蔓延'
            : '翡翠藤蔓缠柱',
    },
    5: { title: '深渊要塞', subtitle: '三源共鸣 · 封印光环镇守裂隙' },
  };

  return {
    stage,
    title: stageMeta[stage].title,
    subtitle: stageMeta[stage].subtitle,
    dominantOrigin,
    totalAltarPts,
    originPts,
    hasForgeFire: stage >= 2,
    hasRestoredPillars: stage >= 3,
    hasAwakening: stage >= 4,
    hasSealBarrier: stage >= 5,
  };
}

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

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Pre-bake the 1280×720 Gothic ruined stone sanctuary backdrop onto an offscreen canvas.
 * Leaves ~40% open walkable arena around the central Tri-Origin rune dais at (640, 412).
 */
function buildSanctuaryBackdrop(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = SCENE_W;
  off.height = SCENE_H;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  ctx.fillStyle = '#0F0D12';
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);

  // Uneven hand-inked obsidian stone flagstones
  const rowH = 54;
  for (let row = 0; row * rowH < SCENE_H + rowH; row++) {
    const y = row * rowH;
    let x = -(row % 2 === 0 ? 22 : 52);
    let col = 0;
    while (x < SCENE_W + 48) {
      const seed = row * 79 + col * 23;
      const w = 68 + Math.floor(seededRand(seed) * 52);
      const jitterY = (seededRand(seed + 3) - 0.5) * 4;
      const tone = seededRand(seed + 7);
      const baseR = 20 + Math.floor(tone * 12);
      const baseG = 17 + Math.floor(tone * 9);
      const baseB = 23 + Math.floor(tone * 12);

      const inset = 2.6;
      const sx = x + inset;
      const sy = y + inset + jitterY * 0.4;
      const sw = w - inset * 2;
      const sh = rowH - inset * 2;

      ctx.beginPath();
      ctx.moveTo(sx + 4, sy);
      ctx.lineTo(sx + sw - 4, sy + (seededRand(seed + 11) - 0.5) * 2);
      ctx.lineTo(sx + sw, sy + 4);
      ctx.lineTo(sx + sw - (seededRand(seed + 13) - 0.5) * 2, sy + sh - 4);
      ctx.lineTo(sx + sw - 4, sy + sh);
      ctx.lineTo(sx + 4, sy + sh - (seededRand(seed + 17) - 0.5) * 2);
      ctx.lineTo(sx, sy + sh - 4);
      ctx.closePath();

      ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      ctx.fill();

      // Subtle bevel edge catchlight
      ctx.strokeStyle = 'rgba(200,168,120,0.045)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + 4, sy + 1);
      ctx.lineTo(sx + sw - 5, sy + 1);
      ctx.stroke();

      // Heavy hand-drawn mortar outline
      ctx.strokeStyle = '#09080B';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Cracked stone fissures
      if (seededRand(seed + 23) > 0.56) {
        const cx = sx + sw * (0.22 + seededRand(seed + 29) * 0.56);
        const cy = sy + sh * (0.18 + seededRand(seed + 31) * 0.5);
        ctx.strokeStyle = 'rgba(6,5,8,0.82)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (seededRand(seed + 37) - 0.5) * 22, cy + 9 + seededRand(seed + 41) * 10);
        ctx.lineTo(cx + (seededRand(seed + 43) - 0.5) * 26, cy + 20);
        ctx.stroke();
      }

      x += w;
      col++;
    }
  }

  // North gothic stained-glass rose-window shadow silhouette above the Abyssal Rift
  ctx.save();
  ctx.translate(640, 128);
  ctx.fillStyle = 'rgba(8,6,11,0.52)';
  ctx.beginPath();
  ctx.arc(0, 0, 118, Math.PI, 0);
  ctx.lineTo(118, 42);
  ctx.lineTo(-118, 42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,109,70,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -10, 88, Math.PI, 0);
  ctx.stroke();
  ctx.restore();

  // Broken stepped stone stairs & crimson-tinted causeway leading north to 深渊裂隙
  const pathGrad = ctx.createLinearGradient(640, 140, 640, 390);
  pathGrad.addColorStop(0, 'rgba(138,40,36,0.28)');
  pathGrad.addColorStop(0.5, 'rgba(140,109,70,0.12)');
  pathGrad.addColorStop(1, 'rgba(15,13,18,0)');
  ctx.fillStyle = pathGrad;
  ctx.beginPath();
  ctx.moveTo(576, 140);
  ctx.lineTo(704, 140);
  ctx.lineTo(754, 396);
  ctx.lineTo(526, 396);
  ctx.closePath();
  ctx.fill();

  for (let s = 0; s < 4; s++) {
    const sy = 196 + s * 22;
    const hw = 66 + s * 11;
    ctx.fillStyle = 'rgba(26,21,26,0.88)';
    ctx.strokeStyle = '#09080B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(640 - hw, sy);
    ctx.lineTo(640 + hw, sy);
    ctx.lineTo(640 + hw + 6, sy + 12);
    ctx.lineTo(640 - hw - 6, sy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200,168,120,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(640 - hw + 6, sy + 1);
    ctx.lineTo(640 + hw - 6, sy + 1);
    ctx.stroke();
  }

  // Flanking weathered demon statue plinths beside the north stairs
  for (const sx of [474, 806]) {
    ctx.save();
    ctx.translate(sx, 178);
    ctx.fillStyle = '#08070A';
    ctx.beginPath();
    ctx.ellipse(0, 12, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241F26';
    ctx.strokeStyle = '#09080B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-16, 10);
    ctx.lineTo(-13, -18);
    ctx.lineTo(13, -18);
    ctx.lineTo(16, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Horned demon bust silhouette
    ctx.fillStyle = '#1C1820';
    ctx.beginPath();
    ctx.moveTo(-11, -18);
    ctx.lineTo(-16, -34);
    ctx.lineTo(-7, -26);
    ctx.lineTo(0, -30);
    ctx.lineTo(7, -26);
    ctx.lineTo(16, -34);
    ctx.lineTo(11, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Dim ember eyes
    ctx.fillStyle = 'rgba(227,74,69,0.58)';
    ctx.fillRect(-5, -23, 3, 2);
    ctx.fillRect(2, -23, 3, 2);
    ctx.restore();
  }

  // Diagonal stone pathways toward northwest Altar, southwest Anvil, northeast Pact, southeast Exit
  const spokes = [
    { x1: 640, y1: 412, x2: 296, y2: 212, c: 'rgba(216,184,107,0.08)' },
    { x1: 640, y1: 412, x2: 296, y2: 514, c: 'rgba(224,169,90,0.08)' },
    { x1: 640, y1: 412, x2: 964, y2: 212, c: 'rgba(255,106,43,0.06)' },
    { x1: 640, y1: 412, x2: 956, y2: 548, c: 'rgba(200,168,120,0.06)' },
  ];
  for (const sp of spokes) {
    ctx.save();
    ctx.strokeStyle = sp.c;
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sp.x1, sp.y1);
    ctx.lineTo(sp.x2, sp.y2);
    ctx.stroke();
    ctx.restore();
  }

  // Central carved Tri-Origin rune dais base at (640, 412)
  ctx.save();
  ctx.translate(HERO_SPAWN.x, HERO_SPAWN.y);
  const daisGrad = ctx.createRadialGradient(0, 0, 18, 0, 0, 152);
  daisGrad.addColorStop(0, 'rgba(54,42,36,0.52)');
  daisGrad.addColorStop(0.7, 'rgba(24,19,24,0.34)');
  daisGrad.addColorStop(1, 'rgba(15,13,18,0)');
  ctx.fillStyle = daisGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 152, 96, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(140,109,70,0.34)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 134, 84, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(200,168,120,0.18)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.ellipse(0, 0, 108, 68, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Three origin triangle runes engraved on the central dais
  const triPts = [
    { x: 0, y: -58 },
    { x: -78, y: 40 },
    { x: 78, y: 40 },
  ];
  ctx.strokeStyle = 'rgba(140,109,70,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(triPts[0].x, triPts[0].y);
  ctx.lineTo(triPts[1].x, triPts[1].y);
  ctx.lineTo(triPts[2].x, triPts[2].y);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Scattered ink rubble pebbles around outer ruined sanctuary perimeter
  for (let i = 0; i < 42; i++) {
    const ang = seededRand(i * 17 + 3) * Math.PI * 2;
    const dist = 290 + seededRand(i * 23 + 7) * 280;
    const rx = HERO_SPAWN.x + Math.cos(ang) * dist * 1.15;
    const ry = HERO_SPAWN.y + Math.sin(ang) * dist * 0.62;
    if (rx < 30 || rx > SCENE_W - 30 || ry < 90 || ry > SCENE_H - 30) continue;
    const sz = 4 + seededRand(i * 31) * 7;
    ctx.fillStyle = i % 3 === 0 ? '#272229' : '#1B171D';
    ctx.strokeStyle = '#08070A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(rx, ry, sz, sz * 0.62, seededRand(i * 11) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Ink speckling & grime
  for (let i = 0; i < 560; i++) {
    const px = seededRand(i * 13 + 5) * SCENE_W;
    const py = seededRand(i * 29 + 11) * SCENE_H;
    const sz = 1 + seededRand(i * 7 + 3) * 2.4;
    ctx.fillStyle = i % 6 === 0 ? 'rgba(140,109,70,0.065)' : 'rgba(5,4,8,0.32)';
    ctx.fillRect(px, py, sz, sz);
  }

  // Heavy abyssal corner vignette
  const vig = ctx.createRadialGradient(
    SCENE_W / 2,
    SCENE_H * 0.5,
    240,
    SCENE_W / 2,
    SCENE_H * 0.5,
    780
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.68, 'rgba(8,6,11,0.42)');
  vig.addColorStop(1, 'rgba(4,3,6,0.92)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);

  // Subtle hand-drawn corner crosshatching
  ctx.strokeStyle = 'rgba(7,5,9,0.62)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 18; i++) {
    const d = 18 + i * 16;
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
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropRef = useRef<HTMLCanvasElement | null>(null);
  const [stageScale, setStageScale] = useState(1);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const next = Math.max(
        0.25,
        Math.min(rect.width / SCENE_W, rect.height / SCENE_H, 1600 / SCENE_W)
      );
      setStageScale(next);
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const playerRef = useRef({
    x: HERO_SPAWN.x,
    y: HERO_SPAWN.y,
    vx: 0,
    vy: 0,
    facing: -Math.PI / 2,
    walkCycle: 0,
    stepDist: 0,
    stepFlip: false,
  });
  const footprintsRef = useRef<Array<{ x: number; y: number; facing: number; alpha: number }>>([]);
  const formRef = useRef<PowerForm>(form);
  formRef.current = form;
  const weaponRef = useRef<WeaponType>(weapon);
  weaponRef.current = weapon;

  const evolution = useMemo(() => computeSanctuaryEvolution(meta), [meta]);
  const evolutionRef = useRef(evolution);
  evolutionRef.current = evolution;

  const keysRef = useRef(new Set<string>());
  const pausedRef = useRef(paused);
  const onInteractRef = useRef(onInteractStation);
  const onExitRef = useRef(onExitToTitle);
  const nearestRef = useRef<CampStationDef | null>(null);
  const hoveredRef = useRef<CampStationDef | null>(null);
  const ripplesRef = useRef<CampRipple[]>([]);
  const forgeSparksRef = useRef<ForgeSpark[]>([]);
  const forgeSpawnTimerRef = useRef(0);
  const motesRef = useRef<CampMote[]>(
    Array.from({ length: 38 }, (_, idx) => {
      const palette = ['#d8b86b', '#e34a45', '#f59e0b', '#93c5fd', '#c8a878'];
      return {
        x: WALK_BOUNDS.left + ((idx * 47) % (WALK_BOUNDS.right - WALK_BOUNDS.left)),
        y: WALK_BOUNDS.top + ((idx * 63) % (WALK_BOUNDS.bottom - WALK_BOUNDS.top)),
        vy: 6 + (idx % 5) * 3.8,
        driftPhase: idx * 1.19,
        size: idx % 4 === 0 ? 3 : 2,
        alpha: 0.16 + (idx % 4) * 0.08,
        color: palette[idx % palette.length],
      };
    })
  );
  const portalParticlesRef = useRef<PortalPixelParticle[]>(
    (['depart', 'exit'] as const).flatMap((stationId) => {
      const count = stationId === 'depart' ? 32 : 16;
      const palette =
        stationId === 'depart'
          ? ['#E34A45', '#FF7B39', '#F6C270', '#FFF1D6']
          : ['#E5C58E', '#C8A878', '#FDE68A', '#F3DFB6'];
      const w = stationId === 'depart' ? 148 : 112;
      const h = stationId === 'depart' ? 74 : 50;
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
          ox: (((idx * 29) % 100) / 100 - 0.5) * (w + 22),
          oy: (((idx * 47) % 100) / 100 - 0.5) * (h + 20),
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
  const [quickNavOpen, setQuickNavOpen] = useState(false);
  const quickNavOpenRef = useRef(quickNavOpen);
  quickNavOpenRef.current = quickNavOpen;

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

  pausedRef.current = paused || quickNavOpen;
  onInteractRef.current = onInteractStation;
  onExitRef.current = onExitToTitle;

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
    const onVisibilityChange = () => {
      if (document.hidden) clearKeys();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      // Allow Tab to toggle the quick navigation menu while inside Sanctuary (not blocked by a sub-scene or in-place modal)
      if (e.code === 'Tab' && !paused) {
        e.preventDefault();
        soundEngine.playUiClick();
        keysRef.current.clear();
        setQuickNavOpen((open) => !open);
        return;
      }

      // Close quick-nav menu first on Escape
      if (e.code === 'Escape' && quickNavOpenRef.current && !paused) {
        e.preventDefault();
        e.stopImmediatePropagation();
        soundEngine.playUiClick();
        setQuickNavOpen(false);
        return;
      }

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

      // E or F interacts with nearest station
      if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat) {
        e.preventDefault();
        const target = nearestRef.current;
        if (target) {
          soundEngine.playUiClick();
          ripplesRef.current.push({
            x: target.x,
            y: target.y,
            radius: 22,
            alpha: 0.92,
            color: target.accent,
          });
          if (target.id === 'exit') {
            onExitRef.current();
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
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [paused]);

  useEffect(() => {
    if (paused) {
      keysRef.current.clear();
      hoveredRef.current = null;
      setHoveredId(null);
      setQuickNavOpen(false);
    }
  }, [paused]);

  // Release offscreen backdrop canvas on unmount
  useEffect(() => {
    return () => {
      backdropRef.current = null;
    };
  }, []);

  const triggerStationId = (id: CampStationId) => {
    soundEngine.playUiClick();
    setQuickNavOpen(false);
    const st = CAMP_STATIONS.find((s) => s.id === id);
    if (st) {
      ripplesRef.current.push({
        x: st.x,
        y: st.y,
        radius: 22,
        alpha: 0.94,
        color: st.accent,
      });
    }
    if (id === 'exit') {
      onExitRef.current();
    } else {
      if (id === 'blacksmith') markBlacksmithVisited();
      onInteractRef.current(id);
    }
  };

  useEffect(() => {
    if (!backdropRef.current) {
      backdropRef.current = buildSanctuaryBackdrop();
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const edgeVig = ctx.createRadialGradient(
      SCENE_W / 2,
      SCENE_H * 0.5,
      360,
      SCENE_W / 2,
      SCENE_H * 0.5,
      780
    );
    edgeVig.addColorStop(0, 'rgba(0,0,0,0)');
    edgeVig.addColorStop(1, 'rgba(5,4,7,0.7)');

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (nowSec: number, dt: number) => {
      ctx.clearRect(0, 0, SCENE_W, SCENE_H);

      if (backdropRef.current) {
        ctx.drawImage(backdropRef.current, 0, 0);
      }

      const evo = evolutionRef.current;
      const p = playerRef.current;

      // ── Stage 4 Divine: golden sacred light shafts from the north stained-glass window ──
      if (evo.hasAwakening && evo.dominantOrigin === 'divine') {
        ctx.save();
        const beamPulse = 0.72 + 0.28 * Math.sin(nowSec * 1.4);
        const shafts = [
          { topX: 580, topW: 56, botX: 430, botW: 168 },
          { topX: 640, topW: 72, botX: 640, botW: 220 },
          { topX: 700, topW: 56, botX: 850, botW: 168 },
        ];
        for (const sf of shafts) {
          const g = ctx.createLinearGradient(sf.topX, 40, sf.botX, 560);
          g.addColorStop(0, `rgba(255,224,132,${0.22 * beamPulse})`);
          g.addColorStop(0.55, `rgba(243,201,105,${0.09 * beamPulse})`);
          g.addColorStop(1, 'rgba(243,201,105,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(sf.topX - sf.topW / 2, 0);
          ctx.lineTo(sf.topX + sf.topW / 2, 0);
          ctx.lineTo(sf.botX + sf.botW / 2, 580);
          ctx.lineTo(sf.botX - sf.botW / 2, 580);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // ── Stage 4 Demon: glowing crimson magma cracks & flame wisps across floor seams ──
      if (evo.hasAwakening && evo.dominantOrigin === 'demon') {
        ctx.save();
        const magPulse = 0.65 + 0.35 * Math.sin(nowSec * 3.1);
        const fissures: Array<Array<[number, number]>> = [
          [[640, 290], [608, 336], [560, 358], [500, 344]],
          [[640, 290], [684, 338], [732, 362], [790, 342]],
          [[522, 464], [472, 498], [418, 492], [374, 520]],
          [[762, 466], [816, 494], [872, 488], [912, 524]],
          [[588, 524], [612, 578], [596, 628]],
          [[696, 522], [678, 576], [706, 626]],
        ];
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const path of fissures) {
          ctx.strokeStyle = `rgba(227,54,36,${0.48 * magPulse})`;
          ctx.lineWidth = 6;
          ctx.beginPath();
          path.forEach(([fx, fy], idx) => (idx === 0 ? ctx.moveTo(fx, fy) : ctx.lineTo(fx, fy)));
          ctx.stroke();

          ctx.strokeStyle = `rgba(255,176,72,${0.76 * magPulse})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
      }

      // ── Ambient Abyssal Rift glow (north) ──
      const riftBreath = 0.5 + 0.35 * Math.sin(nowSec * 2.2) + 0.15 * Math.sin(nowSec * 5.1);
      const riftPool = ctx.createRadialGradient(640, 146, 22, 640, 146, 280 + riftBreath * 32);
      riftPool.addColorStop(0, `rgba(227,74,69,${0.28 + riftBreath * 0.12})`);
      riftPool.addColorStop(0.45, `rgba(145,28,28,${0.14 + riftBreath * 0.06})`);
      riftPool.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = riftPool;
      ctx.beginPath();
      ctx.arc(640, 146, 320, 0, Math.PI * 2);
      ctx.fill();

      // ── Stage 5 Luminous Seal Barrier Halo above north Abyssal Rift ──
      if (evo.hasSealBarrier) {
        ctx.save();
        ctx.translate(640, 134);
        const sealPulse = 0.8 + 0.2 * Math.sin(nowSec * 2.6);
        const sealGlow = ctx.createRadialGradient(0, 0, 26, 0, 0, 118 * sealPulse);
        sealGlow.addColorStop(0, 'rgba(255,232,164,0.22)');
        sealGlow.addColorStop(0.55, 'rgba(216,184,107,0.12)');
        sealGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sealGlow;
        ctx.beginPath();
        ctx.arc(0, 0, 122, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(nowSec * 0.32);
        ctx.strokeStyle = `rgba(248,214,132,${0.62 * sealPulse})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.ellipse(0, 0, 86, 62, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.rotate(-nowSec * 0.64);
        ctx.strokeStyle = `rgba(123,201,111,${0.48 * sealPulse})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 74, 52, 0, 0, Math.PI * 2);
        ctx.stroke();

        // 6 glowing seal runes around the halo
        for (let r = 0; r < 6; r++) {
          const a = (r / 6) * Math.PI * 2 + nowSec * 0.25;
          const rx = Math.cos(a) * 86;
          const ry = Math.sin(a) * 62;
          ctx.fillStyle = r % 3 === 0 ? '#FDE68A' : r % 3 === 1 ? '#FF7B54' : '#8CE082';
          ctx.beginPath();
          ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // ── Central Tri-Origin Rune Dais Glow (evolves from faint Stage 1 ember -> radiant Stage 5 resonance) ──
      ctx.save();
      ctx.translate(HERO_SPAWN.x, HERO_SPAWN.y);
      const daisPulse = 0.72 + 0.28 * Math.sin(nowSec * (evo.hasSealBarrier ? 2.8 : 1.5));
      const baseStrength = evo.hasSealBarrier ? 0.34 : evo.hasAwakening ? 0.24 : evo.hasForgeFire ? 0.16 : 0.1;
      const daisAura = ctx.createRadialGradient(0, 0, 12, 0, 0, 138);
      daisAura.addColorStop(
        0,
        evo.hasSealBarrier
          ? `rgba(255,226,150,${baseStrength * daisPulse})`
          : `rgba(255,186,102,${baseStrength * daisPulse})`
      );
      daisAura.addColorStop(
        0.55,
        evo.hasAwakening
          ? hexToRgba(ORIGIN_COLOR[evo.dominantOrigin], 0.14 * daisPulse)
          : 'rgba(196,112,48,0.06)'
      );
      daisAura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = daisAura;
      ctx.beginPath();
      ctx.ellipse(0, 0, 148, 92, 0, 0, Math.PI * 2);
      ctx.fill();

      // Central tri-color rotating resonance arcs at Stage 5
      if (evo.hasSealBarrier) {
        const arcs: Array<{ color: string; offset: number }> = [
          { color: ORIGIN_COLOR.divine, offset: 0 },
          { color: ORIGIN_COLOR.demon, offset: (Math.PI * 2) / 3 },
          { color: ORIGIN_COLOR.beast, offset: (Math.PI * 4) / 3 },
        ];
        for (const arc of arcs) {
          const start = nowSec * 0.75 + arc.offset;
          ctx.strokeStyle = hexToRgba(arc.color, 0.78 * daisPulse);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, 0, 108, 68, 0, start, start + 1.35);
          ctx.stroke();
        }
      }

      // Faint burning soul brazier ember right at center dais (Stage 1 anchor)
      ctx.fillStyle = '#0B0A0D';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = evo.hasSealBarrier ? '#FFF1C2' : '#FFAA44';
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(nowSec * 6.4);
      ctx.beginPath();
      ctx.arc(0, 0, evo.hasSealBarrier ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // ── Stage 2+: West forge furnace warm glow & rising sparks ──
      if (evo.hasForgeFire) {
        const forgeFlicker = 0.86 + 0.14 * Math.sin(nowSec * 6.2);
        const forgeGlow = ctx.createRadialGradient(280, 480, 16, 280, 480, 225);
        forgeGlow.addColorStop(0, `rgba(255,134,46,${0.28 * forgeFlicker})`);
        forgeGlow.addColorStop(0.55, 'rgba(156,64,20,0.11)');
        forgeGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = forgeGlow;
        ctx.beginPath();
        ctx.arc(280, 480, 230, 0, Math.PI * 2);
        ctx.fill();

        forgeSpawnTimerRef.current += dt;
        if (forgeSpawnTimerRef.current >= 0.085 && forgeSparksRef.current.length < 36) {
          forgeSpawnTimerRef.current = 0;
          const rand = (Math.sin(nowSec * 41.3 + forgeSparksRef.current.length * 7.1) + 1) * 0.5;
          forgeSparksRef.current.push({
            x: 274 + (rand - 0.5) * 44,
            y: 492 + (rand - 0.5) * 18,
            vx: (rand - 0.5) * 42,
            vy: -42 - rand * 48,
            life: 0,
            maxLife: 0.9 + rand * 0.8,
            size: rand > 0.6 ? 3 : 2,
            color: rand > 0.5 ? '#FFB44C' : '#FF5C2B',
          });
        }
      }

      // ── Tri-Origin Altar northwest ambient shimmer ──
      const altarGlow = ctx.createRadialGradient(296, 212, 12, 296, 212, 145);
      altarGlow.addColorStop(0, 'rgba(216,184,107,0.2)');
      altarGlow.addColorStop(0.6, 'rgba(132,150,91,0.07)');
      altarGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = altarGlow;
      ctx.beginPath();
      ctx.arc(296, 212, 150, 0, Math.PI * 2);
      ctx.fill();

      // ── Sanctuary Pillars, War Banners (Stage 3+), Sconces (Stage 2+), & Emerald Vines (Stage 4 Beast) ──
      for (let i = 0; i < SANCTUARY_PILLARS.length; i++) {
        const pl = SANCTUARY_PILLARS[i];
        const fl = 0.84 + 0.16 * Math.sin(nowSec * 8.2 + i * 1.9);
        ctx.save();
        ctx.translate(pl.x, pl.y);

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.52)';
        ctx.beginPath();
        ctx.ellipse(0, 12, 22, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        if (evo.hasRestoredPillars) {
          // Restored tall Gothic pillar
          ctx.fillStyle = '#2B242B';
          ctx.strokeStyle = '#09080B';
          ctx.lineWidth = 2.2;
          ctx.fillRect(-13, -58, 26, 70);
          ctx.strokeRect(-13, -58, 26, 70);
          // Bronze capital trim
          ctx.fillStyle = '#8C6D46';
          ctx.fillRect(-17, -64, 34, 8);
          ctx.strokeRect(-17, -64, 34, 8);
          ctx.fillStyle = '#6E5333';
          ctx.fillRect(-16, 4, 32, 8);
          ctx.strokeRect(-16, 4, 32, 8);

          // Antique-gold hanging war banner on the 4 upper pillars
          if (pl.y < 200) {
            const sway = Math.sin(nowSec * 2.1 + i) * 3;
            ctx.fillStyle = '#5C131B';
            ctx.strokeStyle = '#D8B46C';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-9, -46);
            ctx.lineTo(9, -46);
            ctx.lineTo(9 + sway, -6);
            ctx.lineTo(sway, 4);
            ctx.lineTo(-9 + sway, -6);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        } else {
          // Broken ruined pillar stump (Stages 1–2)
          ctx.fillStyle = '#231E24';
          ctx.strokeStyle = '#09080B';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-14, 10);
          ctx.lineTo(-13, -20);
          ctx.lineTo(-4, -14);
          ctx.lineTo(4, -26);
          ctx.lineTo(13, -18);
          ctx.lineTo(14, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Stage 4 Beast: emerald bioluminescent vines wrapping pillars
        if (evo.hasAwakening && evo.dominantOrigin === 'beast') {
          ctx.strokeStyle = `rgba(104,214,124,${0.72 + 0.25 * Math.sin(nowSec * 2.8 + i)})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-14, 8);
          ctx.bezierCurveTo(-18, -12, 16, -24, -10, -48);
          ctx.stroke();
          ctx.fillStyle = '#9BF0A2';
          ctx.beginPath();
          ctx.arc(-8, -12, 2.5, 0, Math.PI * 2);
          ctx.arc(6, -28, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Wall/pillar brazier sconces: unlit in Stage 1, lit warmly from Stage 2+
        const sconceY = evo.hasRestoredPillars ? -68 : -28;
        if (evo.hasForgeFire) {
          const glowR = evo.hasRestoredPillars ? 86 : 64;
          const sg = ctx.createRadialGradient(0, sconceY, 2, 0, sconceY, glowR * fl);
          sg.addColorStop(0, `rgba(255,176,82,${(evo.hasRestoredPillars ? 0.3 : 0.22) * fl})`);
          sg.addColorStop(0.55, 'rgba(218,92,28,0.08)');
          sg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(0, sconceY, glowR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#E34A45';
          ctx.fillRect(-4, Math.round(sconceY - 9 * fl), 8, Math.round(10 * fl));
          ctx.fillStyle = '#FF9C33';
          ctx.fillRect(-3, Math.round(sconceY - 12 * fl), 6, Math.round(9 * fl));
          ctx.fillStyle = '#FFF2C6';
          ctx.fillRect(-1.5, Math.round(sconceY - 7 * fl), 3, Math.round(5 * fl));
        } else {
          // Extinguished cold sconce bowl
          ctx.fillStyle = '#18141A';
          ctx.strokeStyle = '#09080B';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, sconceY + 2, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }

      // ── Stage 4 Beast: ancient beast-bone totems around the perimeter ──
      if (evo.hasAwakening && evo.dominantOrigin === 'beast') {
        for (let i = 0; i < BEAST_TOTEMS.length; i++) {
          const bt = BEAST_TOTEMS[i];
          const bp = 0.72 + 0.28 * Math.sin(nowSec * 2.4 + i * 1.4);
          ctx.save();
          ctx.translate(bt.x, bt.y);
          const bg = ctx.createRadialGradient(0, -10, 4, 0, -10, 52);
          bg.addColorStop(0, `rgba(116,220,126,${0.26 * bp})`);
          bg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(0, -10, 56, 0, Math.PI * 2);
          ctx.fill();
          // Bone spire
          ctx.fillStyle = '#D8CEB6';
          ctx.strokeStyle = '#09080B';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6, 10);
          ctx.lineTo(-4, -18);
          ctx.lineTo(0, -28);
          ctx.lineTo(4, -18);
          ctx.lineTo(6, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Emerald glowing rune eye
          ctx.fillStyle = '#7CE88C';
          ctx.beginPath();
          ctx.arc(0, -12, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // ── North Abyssal Rift flanking braziers (always burning faintly, brighter Stage 2+) ──
      for (let i = 0; i < RIFT_TORCHES.length; i++) {
        const tc = RIFT_TORCHES[i];
        const fl = 0.85 + 0.15 * Math.sin(nowSec * 9.5 + i * 2.1);
        const tg = ctx.createRadialGradient(tc.x, tc.y, 4, tc.x, tc.y, (evo.hasForgeFire ? 132 : 84) * fl);
        tg.addColorStop(0, `rgba(255,168,76,${(evo.hasForgeFire ? 0.3 : 0.18) * fl})`);
        tg.addColorStop(0.5, 'rgba(220,88,28,0.11)');
        tg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(tc.x, tc.y, 136, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.fillStyle = '#0B0A0D';
        ctx.beginPath();
        ctx.ellipse(tc.x, tc.y + 11, 11, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2A2224';
        ctx.strokeStyle = '#0B0A0D';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tc.x - 8, tc.y + 1);
        ctx.lineTo(tc.x + 8, tc.y + 1);
        ctx.lineTo(tc.x + 6, tc.y + 10);
        ctx.lineTo(tc.x - 6, tc.y + 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#8C6D46';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tc.x - 8, tc.y + 1);
        ctx.lineTo(tc.x + 8, tc.y + 1);
        ctx.stroke();
        ctx.fillStyle = '#E34A45';
        ctx.fillRect(Math.round(tc.x - 5), Math.round(tc.y - 10 * fl), 10, Math.round(11 * fl));
        ctx.fillStyle = '#FF8A2B';
        ctx.fillRect(Math.round(tc.x - 3.5), Math.round(tc.y - 12 * fl), 7, Math.round(9 * fl));
        ctx.fillStyle = '#FFF1C2';
        ctx.fillRect(Math.round(tc.x - 2), Math.round(tc.y - 7 * fl), 4, Math.round(6 * fl));
        ctx.restore();
      }

      // Hero warm lantern halo
      const pFlicker = 0.92 + 0.08 * Math.sin(nowSec * 6.3);
      const playerGlow = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, 165 * pFlicker);
      playerGlow.addColorStop(0, 'rgba(255,212,138,0.23)');
      playerGlow.addColorStop(0.45, 'rgba(216,148,74,0.1)');
      playerGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = playerGlow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 172, 0, Math.PI * 2);
      ctx.fill();

      // Hover guiding line
      const nearTarget = nearestRef.current;
      const hoverTarget = pausedRef.current ? null : hoveredRef.current;
      if (hoverTarget && hoverTarget.id !== nearTarget?.id) {
        ctx.save();
        ctx.strokeStyle = hexToRgba(hoverTarget.accent, 0.28);
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 8]);
        ctx.lineDashOffset = -nowSec * 24;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(hoverTarget.x, hoverTarget.y);
        ctx.stroke();
        ctx.restore();
      }

      // Interaction ripples
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rp = ripplesRef.current[i];
        rp.radius += 140 * dt;
        rp.alpha -= 1.6 * dt;
        if (rp.alpha <= 0) {
          ripplesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = hexToRgba(rp.color, rp.alpha);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Station active rings
      for (const st of CAMP_STATIONS) {
        const isActive = nearTarget?.id === st.id || (!pausedRef.current && hoverTarget?.id === st.id);
        const pulse = 0.5 + 0.5 * Math.sin(nowSec * (isActive ? 4.2 : 2.1) + st.x * 0.02);
        if (isActive) {
          ctx.save();
          const r = st.radius * (0.94 + pulse * 0.08);
          const g = ctx.createRadialGradient(st.x, st.y + 10, 8, st.x, st.y + 10, r + 28);
          g.addColorStop(0, hexToRgba(st.accent, 0.36));
          g.addColorStop(0.55, hexToRgba(st.accent, 0.12));
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(st.x, st.y + 12, r + 24, r * 0.65 + 16, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = hexToRgba(st.accent, 0.58 + pulse * 0.35);
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 6]);
          ctx.beginPath();
          ctx.ellipse(st.x, st.y + 18, st.radius * 0.9, st.radius * 0.44, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Portal pixel particles around 深渊裂隙 and 返回主界面
      for (const st of CAMP_STATIONS) {
        if (!st.isPortal) continue;
        const isDepart = st.id === 'depart';
        const isActive = nearTarget?.id === st.id || hoverTarget?.id === st.id;
        const speedBoost = isActive ? 1.65 : 1;
        const pw = isDepart ? 148 : 114;
        const ph = isDepart ? 72 : 52;

        ctx.save();
        for (const pt of portalParticlesRef.current) {
          if (pt.stationId !== st.id) continue;
          if (pt.mode === 'orbit') {
            const t = (nowSec * (isDepart ? 0.25 : 0.17) * speedBoost + pt.phase) % 1;
            const hw = pw * 0.5 + 8;
            const hh = ph * 0.5 + 8;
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
              pt.ox = (randA - 0.5) * (pw + 16);
              pt.oy = (randB * 0.65 - 0.1) * ph * 0.55 + 8;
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
            px = st.x + pt.ox + Math.sin(nowSec * 2.8 + pt.phase) * (6 + lifeRatio * 6);
            py = st.y + pt.oy - lifeRatio * (isDepart ? 58 : 36);
          }
          const fade = Math.sin(lifeRatio * Math.PI);
          const sz = lifeRatio > 0.78 ? Math.max(1, pt.size - 1) : pt.size;
          ctx.fillStyle = hexToRgba(pt.color, fade * (isDepart ? 0.86 : 0.66));
          ctx.fillRect(Math.round(px - sz / 2), Math.round(py - sz / 2), sz, sz);
        }
        ctx.restore();
      }

      // Stage 2+ Forge furnace rising sparks
      for (let i = forgeSparksRef.current.length - 1; i >= 0; i--) {
        const sp = forgeSparksRef.current[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          forgeSparksRef.current.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 18 * dt;
        const alpha = (1 - sp.life / sp.maxLife) * 0.92;
        ctx.fillStyle = hexToRgba(sp.color, alpha);
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
      }

      // Ambient drifting dust & embers
      for (const m of motesRef.current) {
        m.y -= m.vy * dt;
        if (m.y < 88) {
          m.y = SCENE_H - 72;
          m.x = WALK_BOUNDS.left + ((m.x + 211) % (WALK_BOUNDS.right - WALK_BOUNDS.left));
        }
        const mx = m.x + Math.sin(nowSec * 0.9 + m.driftPhase) * 10;
        const color = evo.hasAwakening ? ORIGIN_COLOR[evo.dominantOrigin] : m.color;
        ctx.fillStyle = hexToRgba(color, m.alpha * (0.65 + 0.35 * Math.sin(nowSec * 2.2 + m.driftPhase)));
        ctx.fillRect(Math.round(mx), Math.round(m.y), m.size, m.size);
      }

      // Heavy iron footsteps
      for (let i = footprintsRef.current.length - 1; i >= 0; i--) {
        const fp = footprintsRef.current[i];
        fp.alpha -= dt * 0.9;
        if (fp.alpha <= 0.02) {
          footprintsRef.current.splice(i, 1);
          continue;
        }
        drawHeroFootprint(ctx, fp.x, fp.y, fp.facing, fp.alpha, false);
      }

      // First-run golden guide line to Blacksmith Mor
      if (showBlacksmithGuideRef.current) {
        const bs = CAMP_STATIONS.find((s) => s.id === 'blacksmith');
        if (bs) {
          const pulse = 0.5 + 0.5 * Math.sin(nowSec * 3.8);
          ctx.save();
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.42 + pulse * 0.34})`;
          ctx.lineWidth = 2.4;
          ctx.setLineDash([9, 8]);
          ctx.lineDashOffset = -nowSec * 32;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + 10);
          ctx.lineTo(bs.x, bs.y + 14);
          ctx.stroke();
          ctx.setLineDash([]);
          const ring = ctx.createRadialGradient(bs.x, bs.y + 14, 8, bs.x, bs.y + 14, 56 + pulse * 10);
          ring.addColorStop(0, `rgba(253, 224, 71, ${0.28 + pulse * 0.16})`);
          ring.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = ring;
          ctx.beginPath();
          ctx.ellipse(bs.x, bs.y + 14, 62 + pulse * 10, 32 + pulse * 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Central walkable hero: Ironweight Swordbearer
      const campMoving = Math.hypot(p.vx, p.vy) > 10;
      drawIronweightHero(ctx, {
        x: p.x,
        y: p.y,
        scale: 1.48,
        form: formRef.current,
        weapon: weaponRef.current,
        facing: p.facing,
        actionState: 'idle',
        walkCycle: p.walkCycle,
        animTime: nowSec,
        isMoving: campMoving,
        moveAngle: p.facing,
      });

      // Soft outer edge vignette (pre-cached gradient)
      ctx.fillStyle = edgeVig;
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);
    };

    // Always paint one frame immediately so the scene is never blank; suspend RAF when paused
    draw(lastTime / 1000, 0);
    if (paused) return;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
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
          if (p.stepDist >= 30) {
            p.stepDist = 0;
            p.stepFlip = !p.stepFlip;
            const perp = p.facing + Math.PI / 2;
            const side = p.stepFlip ? 6 : -6;
            footprintsRef.current.push({
              x: p.x + Math.cos(perp) * side,
              y: p.y + 14 + Math.sin(perp) * side * 0.45,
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

      draw(now / 1000, dt);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused]);

  const activeHintStation =
    CAMP_STATIONS.find((s) => s.id === (nearestId ?? hoveredId)) ?? null;

  return (
    <div
      ref={viewportRef}
      data-camp-modal="true"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#09070B] overflow-hidden"
    >
      {/* Aspect-locked 16:9 1280×720 Ember Sanctuary Stage (uniformly scaled) */}
      <div
        className="relative overflow-hidden bg-[#0F0D12] shrink-0"
        style={{
          width: `${Math.round(SCENE_W * stageScale)}px`,
          height: `${Math.round(SCENE_H * stageScale)}px`,
        }}
      >
        <div
          className="relative origin-top-left"
          style={{
            width: `${SCENE_W}px`,
            height: `${SCENE_H}px`,
            transform: `scale(${stageScale})`,
          }}
        >
        <canvas
          ref={canvasRef}
          width={SCENE_W}
          height={SCENE_H}
          aria-hidden="true"
          className="absolute inset-0 w-full h-full block"
        />

        {/* Subtle Dark Hand-Drawn Vignette Overlay */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: 'inset 0 0 120px rgba(4,3,6,0.92), inset 0 0 46px rgba(4,3,6,0.82)',
          }}
        />

        {/* Bespoke SVG Totems + Hover/Click Targets + Prompts + Notification Badges */}
        <div className="absolute inset-0">
          {CAMP_STATIONS.map((st) => {
            const isNear = nearestId === st.id;
            const isHovered = !paused && !quickNavOpen && hoveredId === st.id;
            const isActive = isNear || isHovered;
            const badge = stationBadges[st.id];
            const isExit = st.id === 'exit';

            return (
              <button
                key={st.id}
                type="button"
                disabled={paused}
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
                onFocus={() => {
                  if (pausedRef.current) return;
                  hoveredRef.current = st;
                  setHoveredId(st.id);
                }}
                onBlur={() => {
                  if (hoveredRef.current?.id === st.id) {
                    hoveredRef.current = null;
                    setHoveredId(null);
                  }
                }}
                onClick={() => {
                  if (pausedRef.current) return;
                  triggerStationId(st.id);
                }}
                style={{
                  left: `${(st.x / SCENE_W) * 100}%`,
                  top: `${(st.y / SCENE_H) * 100}%`,
                }}
                className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C58E] rounded-[4px] disabled:pointer-events-none"
              >
                {/* Floating Black-Gold Scroll Prompt ([E] highlighted) */}
                <div
                  className={`pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[calc(100%+5px)] z-20 transition-all duration-150 ${
                    isActive && !paused && !quickNavOpen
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
                      E
                    </span>
                    <span className="text-sm font-serif font-bold tracking-wide text-[#F3DFB6] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {st.actionLabel}
                    </span>
                  </div>
                </div>

                {/* First-run golden guide marker above Blacksmith Mor */}
                {st.id === 'blacksmith' && showBlacksmithGuide && !paused && !quickNavOpen && (
                  <div
                    className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-30 whitespace-nowrap transition-all duration-150 ${
                      isActive ? 'bottom-[calc(100%+38px)]' : 'bottom-[calc(100%+6px)]'
                    }`}
                  >
                    <div className="camp-badge-breathe inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-[#FDE047] bg-gradient-to-b from-[#784915] to-[#2e1808] text-[#FEF3C7] text-xs font-serif font-bold shadow-[0_0_16px_rgba(253,224,71,0.6)]">
                      <span className="text-[#FDE047] font-mono-num">[!]</span>
                      <span>首次访谈</span>
                    </div>
                  </div>
                )}

                {/* Totem graphic */}
                <div
                  className={`relative flex items-center justify-center transition-transform duration-150 ${
                    isActive ? '-translate-y-1 scale-[1.08]' : 'scale-[1.04] group-hover:-translate-y-0.5'
                  }`}
                  style={{
                    filter: isActive
                      ? `drop-shadow(0 0 16px ${hexToRgba(st.accent, 0.78)}) drop-shadow(0 5px 10px rgba(0,0,0,0.92))`
                      : 'drop-shadow(0 5px 10px rgba(0,0,0,0.88))',
                  }}
                >
                  {renderStationTotem(st.id, isActive)}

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

                  {badge && (
                    <span
                      className="camp-badge-breathe absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1 flex items-center justify-center text-[12px] font-mono-num font-bold text-[#FEF3C7] rounded-[3px] border border-[#E5C58E] bg-gradient-to-b from-[#6B461D] to-[#2B190B] z-10"
                      title={`可处理事项：${badge}`}
                    >
                      {badge}
                    </span>
                  )}
                </div>

                {/* Station bronze label */}
                {!isExit && (
                  <div className="mt-1.5 flex flex-col items-center leading-tight pointer-events-none">
                    <span
                      className={`text-[14px] font-serif font-bold tracking-wider whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.98)] transition-colors ${
                        isActive ? 'text-[#FFF3D6]' : 'text-[#E8DEC8]'
                      }`}
                    >
                      {st.name}
                    </span>
                    <span
                      className="text-[12px] font-serif whitespace-nowrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)] transition-colors"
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

        {/* Top-Left Translucent Dark-Gold Sanctuary Stage & Resource Status Bar */}
        <div className="absolute top-3.5 left-4 z-20 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2 rounded-[3px] bg-[#110E13]/88 border border-[#8C6D46]/72 backdrop-blur-[3px] shadow-[0_6px_24px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(235,204,148,0.2)]">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="text-[14px] font-serif font-bold text-[#F3DFB6] tracking-wide">
              余烬圣所
            </span>
            <span
              className="text-[12px] font-mono-num font-semibold"
              style={{ color: evolution.hasAwakening ? ORIGIN_COLOR[evolution.dominantOrigin] : '#E5C58E' }}
              title={evolution.subtitle}
            >
              阶段 {evolution.stage} · {evolution.title}
            </span>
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
          <span className="text-[#8C6D46]/60 text-xs hidden lg:inline" aria-hidden="true">·</span>
          <div className="hidden lg:flex items-center gap-1.5 text-[13px] font-mono-num whitespace-nowrap">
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

        {/* Top-Right Quick Nav + Settings Controls */}
        <div className="absolute top-3.5 right-4 z-20 flex items-center gap-2">
          <button
            type="button"
            disabled={paused}
            onClick={() => {
              if (paused) return;
              soundEngine.playUiClick();
              setQuickNavOpen((open) => !open);
            }}
            title="圣所快捷导航 [Tab]"
            aria-label="打开圣所快捷导航"
            className="gothic-iron-btn flex items-center gap-1.5 px-3 py-2 text-[13px] font-serif font-semibold disabled:opacity-60 disabled:pointer-events-none"
          >
            <Compass className="w-4 h-4 text-[#E5C58E]" aria-hidden="true" />
            <span className="hidden sm:inline whitespace-nowrap">导航 [Tab]</span>
          </button>
          <button
            type="button"
            disabled={paused}
            onClick={() => {
              if (paused) return;
              soundEngine.playUiClick();
              onInteractStation('forge');
            }}
            title="强化与设置"
            aria-label="打开强化与设置"
            className="gothic-iron-btn flex items-center gap-1.5 px-3 py-2 text-[13px] font-serif font-semibold disabled:opacity-60 disabled:pointer-events-none"
          >
            <Settings className="w-4 h-4 text-[#E5C58E]" aria-hidden="true" />
            <span className="hidden md:inline whitespace-nowrap">强化与设置</span>
          </button>
        </div>

        {/* Quiet Bottom Sanctuary Control Line */}
        <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-10 flex items-center justify-center px-6">
          <div
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-0.5 px-6 py-1 text-[13px] font-serif text-[#E8DEC8] whitespace-nowrap"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(12,9,13,0.84) 18%, rgba(12,9,13,0.84) 82%, transparent 100%)',
            }}
          >
            <span>
              <strong className="text-[#FDE68A] font-mono-num">WASD</strong> 移动
            </span>
            <span className="text-[#8C6D46]/60" aria-hidden="true">·</span>
            <span>
              <strong className="text-[#FDE68A] font-mono-num">E / F</strong> 或{' '}
              <strong className="text-[#FDE68A]">点击建筑</strong> 交互
            </span>
            <span className="text-[#8C6D46]/60" aria-hidden="true">·</span>
            <span>
              <strong className="text-[#FDE68A] font-mono-num">Tab</strong> 快捷导航
            </span>
            <span className="text-[#8C6D46]/60" aria-hidden="true">·</span>
            <span>
              <strong className="text-[#FDE68A] font-mono-num">Esc</strong> 返回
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

      {/* Translucent Dark-Gold 「圣所快捷导航菜单」 Overlay (toggled by Tab; outside transformed stage so fixed inset-0 anchors to viewport) */}
      {quickNavOpen && !paused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="余烬圣所快捷导航菜单"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/68 p-4 backdrop-blur-[3px]"
          onClick={() => setQuickNavOpen(false)}
        >
          <div
            className="dd-quicknav-panel w-full max-w-2xl rounded-[3px] p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3.5 mb-4 border-b border-[#8C6D46]/50">
              <div>
                <h2 className="font-serif font-bold text-xl text-[#F3DFB6] tracking-wider">
                  余烬圣所 · 快捷导航菜单
                </h2>
                <p className="text-[13px] text-[#E8DEC8]/90 mt-1">
                  当前阶段 {evolution.stage} · {evolution.title}（{evolution.subtitle}）
                  <span className="mx-2 text-[#8C6D46]">·</span>
                  已点亮三源 {evolution.totalAltarPts} 点
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setQuickNavOpen(false);
                }}
                aria-label="关闭快捷导航"
                className="gothic-iron-btn p-1.5 text-[#E8DEC8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CAMP_STATIONS.map((st) => {
                const Icon = QUICK_NAV_ICON[st.id];
                const badge = stationBadges[st.id];
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => triggerStationId(st.id)}
                    className="gothic-stone-slot group flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[3px] border border-[#8C6D46]/55 hover:border-[#F0C878] transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 shrink-0 rounded-[3px] bg-[#181210] border border-[#8C6D46]/65 flex items-center justify-center"
                        style={{ color: st.accent }}
                      >
                        <Icon className="w-4.5 h-4.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-serif font-bold text-[15px] text-[#F3DFB6] group-hover:text-[#FFF5D6] truncate">
                            {st.name}
                          </span>
                          {badge && (
                            <span className="px-1.5 py-0.5 text-[11px] font-mono-num font-bold rounded-[2px] bg-[#6B461D] border border-[#E5C58E] text-[#FEF3C7]">
                              {badge}
                            </span>
                          )}
                        </div>
                        <div className="text-[12.5px] text-[#E8DEC8]/85 truncate">
                          {st.subtitle} · {st.modeTag}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-3.5 border-t border-[#8C6D46]/40 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#E8DEC8]/85">
              <button
                type="button"
                onClick={() => triggerStationId('forge')}
                className="gothic-iron-btn flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-serif"
              >
                <Settings className="w-3.5 h-3.5 text-[#E5C58E]" />
                <span>强化与设置</span>
              </button>
              <span className="font-mono-num">
                按 <strong className="text-[#FDE68A]">Tab</strong> 或{' '}
                <strong className="text-[#FDE68A]">Esc</strong> 关闭导航
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
