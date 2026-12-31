import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Flame, Gem, Sparkles } from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  getAltarNodeCost,
  getAltarNodeLevel,
  TRI_ORIGIN_ALTARS,
  TRI_ORIGIN_NODES,
} from '../game/data';
import { MetaProgression, OriginId } from '../game/types';

const SCENE_W = 1280;
const SCENE_H = 720;
const HERO_SPAWN = { x: 640, y: 548 };
const PLAYER_SPEED = 245;
const INTERACT_RANGE = 112;
const BEAST_ACCENT = TRI_ORIGIN_ALTARS.beast.accent;
const BEAST_GLOW_RGB = '132, 150, 91';

interface ShrineAltarDef {
  origin: OriginId;
  label: string;
  english: string;
  color: string;
  glowRgba: string;
  x: number;
  y: number;
  interactX: number;
  interactY: number;
  statueScale: number;
}

const SHRINE_ALTARS: ShrineAltarDef[] = [
  {
    origin: 'divine',
    label: '神圣誓约',
    english: 'Celestial Oath',
    color: '#F2C97D',
    glowRgba: '242, 201, 125',
    x: 274,
    y: 294,
    interactX: 300,
    interactY: 420,
    statueScale: 0.96,
  },
  {
    origin: 'demon',
    label: '恶魔契约',
    english: 'Demonic Pact',
    color: '#E62E2E',
    glowRgba: '230, 46, 46',
    x: 640,
    y: 244,
    interactX: 640,
    interactY: 388,
    statueScale: 1.06,
  },
  {
    origin: 'beast',
    label: '兽王传承',
    english: 'Beastlord Legacy',
    color: BEAST_ACCENT,
    glowRgba: BEAST_GLOW_RGB,
    x: 1006,
    y: 294,
    interactX: 980,
    interactY: 420,
    statueScale: 0.96,
  },
];

// Tall flickering candelabras flanking the curved Gothic apse
const SHRINE_CANDLES = [
  { x: 118, y: 374 },
  { x: 446, y: 276 },
  { x: 834, y: 276 },
  { x: 1162, y: 374 },
  { x: 164, y: 516 },
  { x: 1116, y: 516 },
];

// Converging inlaid floor rune conduits (hoisted to avoid per-frame allocations & hex parsing)
const SHRINE_CONDUITS = [
  { glowRgba: '242, 201, 125', sx: 300, sy: 444, cx: 430, cy: 500, ex: 640, ey: 548, phase: 0 },
  { glowRgba: '230, 46, 46', sx: 640, sy: 416, cx: 640, cy: 482, ex: 640, ey: 548, phase: 2.1 },
  { glowRgba: BEAST_GLOW_RGB, sx: 980, sy: 444, cx: 850, cy: 500, ex: 640, ey: 548, phase: 4.2 },
] as const;

const SHRINE_STAIR_RECTS = [
  { minX: 208, maxX: 392, minY: 384, maxY: 525 },
  { minX: 536, maxX: 744, minY: 362, maxY: 520 },
  { minX: 888, maxX: 1072, minY: 384, maxY: 525 },
] as const;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Clamp hero movement smoothly onto the nearest point of the union of the circular plaza
 * and the three stepped altar staircases (prevents edge teleportation when stepping sideways on stairs).
 */
function clampToShrineWalkable(x: number, y: number): { x: number; y: number } {
  const clampedX = Math.max(185, Math.min(1095, x));
  const clampedY = Math.max(362, Math.min(620, y));

  const cx = 640;
  const cy = 548;
  const rx = 445;
  const ry = 148;
  const nx = (clampedX - cx) / rx;
  const ny = (clampedY - cy) / ry;

  // Inside plaza ellipse (below north terrace wall)
  if (clampedY >= 412 && nx * nx + ny * ny <= 1) {
    return { x: clampedX, y: clampedY };
  }
  // Inside any of the three staircases
  for (const r of SHRINE_STAIR_RECTS) {
    if (clampedX >= r.minX && clampedX <= r.maxX && clampedY >= r.minY && clampedY <= r.maxY) {
      return { x: clampedX, y: clampedY };
    }
  }

  // Project onto plaza ellipse clamped to y >= 412, and onto each stair rectangle; pick the closest point
  let plazaX = clampedX;
  let plazaY = Math.max(412, clampedY);
  const pnx = (plazaX - cx) / rx;
  const pny = (plazaY - cy) / ry;
  const plen = Math.hypot(pnx, pny);
  if (plen > 1) {
    plazaX = cx + (pnx / plen) * rx;
    plazaY = Math.max(412, Math.min(620, cy + (pny / plen) * ry));
  }

  let bestX = plazaX;
  let bestY = plazaY;
  let bestDistSq = (clampedX - bestX) ** 2 + (clampedY - bestY) ** 2;

  for (const r of SHRINE_STAIR_RECTS) {
    const sx = Math.max(r.minX, Math.min(r.maxX, clampedX));
    const sy = Math.max(r.minY, Math.min(r.maxY, clampedY));
    const distSq = (clampedX - sx) ** 2 + (clampedY - sy) ** 2;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestX = sx;
      bestY = sy;
    }
  }

  return { x: bestX, y: Math.min(620, bestY) };
}

/**
 * Pre-bake the dark Gothic semi-circular stone temple backdrop onto an offscreen canvas.
 */
function buildShrineBackdrop(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = SCENE_W;
  off.height = SCENE_H;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  // Deep obsidian cathedral fill
  const bg = ctx.createRadialGradient(640, 260, 80, 640, 360, 760);
  bg.addColorStop(0, '#1D1720');
  bg.addColorStop(0.55, '#120E15');
  bg.addColorStop(1, '#08060A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);

  // Curved semi-circular rear apse stone wall band
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(640, 355, 635, 315, 0, Math.PI, 0);
  ctx.lineTo(1280, 440);
  ctx.lineTo(0, 440);
  ctx.closePath();
  const wallGrad = ctx.createLinearGradient(0, 50, 0, 440);
  wallGrad.addColorStop(0, '#100D14');
  wallGrad.addColorStop(0.52, '#1A151E');
  wallGrad.addColorStop(1, '#120E14');
  ctx.fillStyle = wallGrad;
  ctx.fill();

  // Hand-inked curved masonry ashlar courses on the apse wall
  ctx.clip();
  for (let row = 0; row < 10; row++) {
    const ry = 70 + row * 38;
    ctx.strokeStyle = 'rgba(7,5,9,0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(640, ry + 130, 640, 148, 0, Math.PI, 0);
    ctx.stroke();
    for (let col = 0; col < 18; col++) {
      const x = col * 76 + (row % 2 === 0 ? 12 : 44);
      ctx.strokeStyle = 'rgba(7,5,9,0.56)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, ry);
      ctx.lineTo(x, ry + 38);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 3 tall shattered pointed-arch stained-glass windows behind the statues
  const windows: Array<{ x: number; y: number; w: number; h: number; color: string; cracks: number }> = [
    { x: 274, y: 170, w: 122, h: 215, color: '#F2C97D', cracks: 1 },
    { x: 640, y: 128, w: 152, h: 245, color: '#E62E2E', cracks: 2 },
    { x: 1006, y: 170, w: 122, h: 215, color: BEAST_ACCENT, cracks: 3 },
  ];

  for (const win of windows) {
    ctx.save();
    ctx.translate(win.x, win.y);
    const hw = win.w / 2;
    const hh = win.h / 2;

    // Deep recessed Gothic arch frame
    ctx.beginPath();
    ctx.moveTo(-hw - 10, hh + 6);
    ctx.lineTo(-hw - 10, -hh * 0.25);
    ctx.quadraticCurveTo(-hw - 10, -hh * 0.92, 0, -hh - 14);
    ctx.quadraticCurveTo(hw + 10, -hh * 0.92, hw + 10, -hh * 0.25);
    ctx.lineTo(hw + 10, hh + 6);
    ctx.closePath();
    ctx.fillStyle = '#0A080D';
    ctx.fill();
    ctx.strokeStyle = '#6E5333';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Inner glowing stained-glass pane
    ctx.beginPath();
    ctx.moveTo(-hw, hh);
    ctx.lineTo(-hw, -hh * 0.22);
    ctx.quadraticCurveTo(-hw, -hh * 0.82, 0, -hh);
    ctx.quadraticCurveTo(hw, -hh * 0.82, hw, -hh * 0.22);
    ctx.lineTo(hw, hh);
    ctx.closePath();
    const wg = ctx.createRadialGradient(0, -hh * 0.25, 10, 0, 0, hh * 1.15);
    wg.addColorStop(0, hexToRgba(win.color, 0.56));
    wg.addColorStop(0.55, hexToRgba(win.color, 0.22));
    wg.addColorStop(1, '#09070C');
    ctx.fillStyle = wg;
    ctx.fill();

    // Gothic iron tracery mullions & rose circle
    ctx.strokeStyle = '#0B090D';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.34, -hh * 0.72);
    ctx.lineTo(-hw * 0.34, hh);
    ctx.moveTo(hw * 0.34, -hh * 0.72);
    ctx.lineTo(hw * 0.34, hh);
    ctx.moveTo(-hw, -hh * 0.05);
    ctx.lineTo(hw, -hh * 0.05);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -hh * 0.36, hw * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(win.color, 0.28);
    ctx.fill();
    ctx.stroke();

    // Shattered dark crack silhouette hole
    ctx.fillStyle = '#09070C';
    ctx.beginPath();
    ctx.moveTo(win.cracks === 1 ? -18 : 12, -26);
    ctx.lineTo(win.cracks === 2 ? -36 : 38, -8);
    ctx.lineTo(win.cracks === 1 ? -8 : 18, 28);
    ctx.lineTo(win.cracks === 2 ? 22 : -14, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = hexToRgba(win.color, 0.65);
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }

  // Heavy dark-crimson velvet drapes flanking between the three Gothic arches
  const drapes = [126, 456, 824, 1154];
  for (let i = 0; i < drapes.length; i++) {
    const dx = drapes[i];
    ctx.save();
    ctx.translate(dx, 92);
    // Stone ribbed pilaster behind drape
    ctx.fillStyle = '#1D1821';
    ctx.strokeStyle = '#08060A';
    ctx.lineWidth = 2.6;
    ctx.fillRect(-20, -24, 40, 326);
    ctx.strokeRect(-20, -24, 40, 326);
    ctx.strokeStyle = 'rgba(140,109,70,0.34)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-14, -20, 28, 318);

    // Hanging crimson banner drape
    ctx.fillStyle = '#4B1018';
    ctx.strokeStyle = '#0A0709';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-22, 16);
    ctx.lineTo(22, 16);
    ctx.lineTo(26, 212);
    ctx.lineTo(8, 228);
    ctx.lineTo(0, 248);
    ctx.lineTo(-9, 224);
    ctx.lineTo(-26, 208);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Antique-gold embroidered center stripe & trim
    ctx.strokeStyle = '#B89252';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-16, 22);
    ctx.lineTo(-19, 204);
    ctx.moveTo(16, 22);
    ctx.lineTo(19, 204);
    ctx.stroke();
    ctx.strokeStyle = '#D8B46C';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 46);
    ctx.lineTo(0, 202);
    ctx.stroke();
    ctx.restore();
  }

  // Open lower-center circular flagstone plaza floor
  const floorGrad = ctx.createRadialGradient(640, 520, 40, 640, 520, 590);
  floorGrad.addColorStop(0, '#262028');
  floorGrad.addColorStop(0.55, '#19141C');
  floorGrad.addColorStop(1, '#0A080C');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 408, SCENE_W, SCENE_H - 408);

  // Curved semi-circular stone terrace edge across the back of the plaza
  ctx.strokeStyle = '#08060A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(640, 410, 560, 48, 0, Math.PI, 0, true);
  ctx.stroke();

  // Concentric hand-inked flagstones on the circular plaza
  ctx.save();
  ctx.translate(640, 548);
  const rings = [
    { rx: 140, ry: 48, segs: 12 },
    { rx: 245, ry: 82, segs: 18 },
    { rx: 365, ry: 122, segs: 24 },
    { rx: 495, ry: 162, segs: 30 },
  ];
  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const r = rings[rIdx];
    ctx.strokeStyle = '#09070B';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle antique-bronze ring inlay highlight
    ctx.strokeStyle = rIdx === 0 ? 'rgba(200,168,120,0.34)' : 'rgba(140,109,70,0.12)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r.rx - 2, r.ry - 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    const prevRx = rIdx === 0 ? 48 : rings[rIdx - 1].rx;
    const prevRy = rIdx === 0 ? 16 : rings[rIdx - 1].ry;
    for (let s = 0; s < r.segs; s++) {
      const a = (s / r.segs) * Math.PI * 2 + rIdx * 0.17;
      ctx.strokeStyle = 'rgba(7,5,9,0.78)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * prevRx, Math.sin(a) * prevRy);
      ctx.lineTo(Math.cos(a) * r.rx, Math.sin(a) * r.ry);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Three stepped stone staircases rising to the left, center, and right altars
  const stairs = [
    { x: 286, y: 388, w: 186, tilt: -0.06, color: '#F2C97D' },
    { x: 640, y: 362, w: 220, tilt: 0, color: '#E62E2E' },
    { x: 994, y: 388, w: 186, tilt: 0.06, color: BEAST_ACCENT },
  ];
  for (const st of stairs) {
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.tilt);
    for (let step = 0; step < 3; step++) {
      const sw = st.w + step * 26;
      const sy = step * 18;
      ctx.fillStyle = step === 0 ? '#2D2630' : step === 1 ? '#231D26' : '#1A161E';
      ctx.strokeStyle = '#09070B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.rect(-sw / 2, sy, sw, 18);
      ctx.fill();
      ctx.stroke();

      // Subtle origin-colored edge catchlight on riser lip
      ctx.strokeStyle = hexToRgba(st.color, 0.28 - step * 0.06);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-sw / 2 + 8, sy + 2);
      ctx.lineTo(sw / 2 - 8, sy + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ink grime & stone flecks
  for (let i = 0; i < 420; i++) {
    const px = seededRand(i * 19 + 3) * SCENE_W;
    const py = seededRand(i * 31 + 7) * SCENE_H;
    const sz = 1 + seededRand(i * 11) * 2.4;
    ctx.fillStyle = i % 7 === 0 ? 'rgba(140,109,70,0.06)' : 'rgba(5,4,8,0.34)';
    ctx.fillRect(px, py, sz, sz);
  }

  // Heavy Gothic vaulted corner vignette
  const vig = ctx.createRadialGradient(640, 390, 220, 640, 370, 770);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.68, 'rgba(7,5,9,0.42)');
  vig.addColorStop(1, 'rgba(4,3,6,0.92)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);

  // Static central convergence rune sigil glow on the plaza floor
  const midGlow = ctx.createRadialGradient(640, 548, 8, 640, 548, 92);
  midGlow.addColorStop(0, 'rgba(242,201,125,0.22)');
  midGlow.addColorStop(0.45, 'rgba(230,46,46,0.12)');
  midGlow.addColorStop(0.75, `rgba(${BEAST_GLOW_RGB},0.08)`);
  midGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = midGlow;
  ctx.beginPath();
  ctx.ellipse(640, 548, 102, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Static wrought-iron candelabra stands & wax tapers (flames & glow animate dynamically in draw())
  for (const c of SHRINE_CANDLES) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.fillStyle = '#261E20';
    ctx.strokeStyle = '#09070B';
    ctx.lineWidth = 2;
    ctx.fillRect(-3.5, -18, 7, 36);
    ctx.strokeRect(-3.5, -18, 7, 36);
    ctx.fillStyle = '#8C6D46';
    ctx.fillRect(-10, -20, 20, 4);
    ctx.strokeRect(-10, -20, 20, 4);
    for (const cx of [-7, 0, 7]) {
      ctx.fillStyle = '#F2E5C6';
      ctx.fillRect(cx - 2, -28, 4, 8);
    }
    ctx.restore();
  }

  return off;
}

/**
 * Draw the back-view 「沉铁持剑者（Ironweight Swordbearer）」facing the three towering altars.
 * Features silver-white hair, obsidian lion-head pauldrons, molten seam glow, tattered crimson cape,
 * and massive barbed crimson-core greatsword angled across his back.
 */
function drawSwordbearerBackView(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  nowSec: number,
  isMoving: boolean,
  walkCycle: number
) {
  const breathe = Math.sin(nowSec * 2.6) * 1.4;
  const bob = isMoving ? Math.abs(Math.sin(walkCycle)) * 3.8 : breathe * 0.6;
  const sway = isMoving ? Math.sin(walkCycle * 1.0) * 6.5 : Math.sin(nowSec * 1.9) * 2.8;
  const stride = isMoving ? Math.sin(walkCycle) * 5.2 : 0;

  ctx.save();
  ctx.translate(x, y);

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.58)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 24, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm rim floor light around hero's boots
  const footAura = ctx.createRadialGradient(0, 12, 4, 0, 12, 48);
  footAura.addColorStop(0, 'rgba(242,201,125,0.2)');
  footAura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = footAura;
  ctx.beginPath();
  ctx.ellipse(0, 12, 48, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Heavy obsidian iron boots
  ctx.fillStyle = '#18161C';
  ctx.strokeStyle = '#09070B';
  ctx.lineWidth = 2.2;
  ctx.fillRect(-12, 4 + stride * 0.5, 9, 17);
  ctx.strokeRect(-12, 4 + stride * 0.5, 9, 17);
  ctx.fillRect(3, 4 - stride * 0.5, 9, 17);
  ctx.strokeRect(3, 4 - stride * 0.5, 9, 17);

  ctx.translate(0, -bob);

  // Tattered flowing crimson cape sweeping down the back
  ctx.fillStyle = '#8F1620';
  ctx.strokeStyle = '#09070B';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-18, -28);
  ctx.lineTo(18, -28);
  ctx.quadraticCurveTo(24 + sway * 0.4, -2, 28 + sway, 18);
  ctx.lineTo(14 + sway * 0.9, 12);
  ctx.lineTo(6 + sway * 0.85, 22);
  ctx.lineTo(-4 + sway * 0.75, 13);
  ctx.lineTo(-14 + sway * 0.85, 23);
  ctx.lineTo(-27 + sway, 16);
  ctx.quadraticCurveTo(-24 + sway * 0.3, -4, -18, -28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Darker crimson inner cape fold lines
  ctx.strokeStyle = '#540B11';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, -24);
  ctx.quadraticCurveTo(-8 + sway * 0.35, -2, -10 + sway * 0.65, 14);
  ctx.moveTo(6, -24);
  ctx.quadraticCurveTo(8 + sway * 0.35, -2, 10 + sway * 0.65, 14);
  ctx.stroke();

  // Antique-gold shoulder trim & molten armor seam glints beneath cape
  ctx.fillStyle = '#1E1B22';
  ctx.strokeStyle = '#09070B';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-18, -30);
  ctx.lineTo(18, -30);
  ctx.lineTo(15, -14);
  ctx.lineTo(-15, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Menacing lion-head iron shoulder pauldrons
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(dir * 19, -28);
    ctx.fillStyle = '#252129';
    ctx.strokeStyle = '#09070B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#9C7A4C';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
    // Subtle glowing crimson eye slit facing outward
    ctx.fillStyle = '#E62E2E';
    ctx.fillRect(dir * 3.5 - 1, -2, 2.5, 2);
    ctx.restore();
  }

  // Huge barbed crimson-core greatsword strapped diagonally across the back
  ctx.save();
  ctx.translate(0, -18);
  ctx.rotate(0.58 + (isMoving ? Math.sin(walkCycle) * 0.04 : 0));
  // Sword blade body
  ctx.fillStyle = '#2E2933';
  ctx.strokeStyle = '#09070B';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-5, 26);
  ctx.lineTo(-7, -38);
  ctx.lineTo(-10, -44);
  ctx.lineTo(0, -64);
  ctx.lineTo(10, -44);
  ctx.lineTo(7, -38);
  ctx.lineTo(5, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Molten crimson core fuller line pulsing down the blade
  const corePulse = 0.72 + 0.28 * Math.sin(nowSec * 3.8);
  ctx.strokeStyle = `rgba(230, 56, 48, ${corePulse})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(0, -52);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 198, 128, ${corePulse * 0.85})`;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Winged dark-gold crossguard & pommel
  ctx.fillStyle = '#8C6D46';
  ctx.strokeStyle = '#09070B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, 28);
  ctx.lineTo(-6, 22);
  ctx.lineTo(6, 22);
  ctx.lineTo(18, 28);
  ctx.lineTo(8, 32);
  ctx.lineTo(-8, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hilt grip
  ctx.fillStyle = '#3B1816';
  ctx.fillRect(-3.5, 32, 7, 14);
  ctx.strokeRect(-3.5, 32, 7, 14);
  ctx.fillStyle = '#C8A464';
  ctx.beginPath();
  ctx.arc(0, 48, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Deep crimson scarf collar around neck
  ctx.fillStyle = '#A01C26';
  ctx.strokeStyle = '#09070B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -34, 15, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Silver-white spiky hair seen from behind (#E2E4E9 with cool slate shadow)
  ctx.fillStyle = '#E2E4E9';
  ctx.strokeStyle = '#09070B';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-12, -37);
  ctx.lineTo(-15, -46);
  ctx.lineTo(-8, -45);
  ctx.lineTo(-10, -56);
  ctx.lineTo(-2, -52);
  ctx.lineTo(2, -60);
  ctx.lineTo(6, -51);
  ctx.lineTo(13, -55);
  ctx.lineTo(10, -45);
  ctx.lineTo(16, -44);
  ctx.lineTo(12, -37);
  ctx.quadraticCurveTo(0, -31, -12, -37);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cool silver-grey hair shading
  ctx.strokeStyle = '#9EA6B8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, -41);
  ctx.lineTo(-2, -50);
  ctx.moveTo(4, -41);
  ctx.lineTo(8, -49);
  ctx.stroke();

  ctx.restore();
}

/**
 * Heavy-ink Gothic colossal statues for the three origin altars.
 */
const DivineAngelStatueSvg: React.FC<{ active: boolean }> = ({ active }) => {
  const uid = useId().replace(/:/g, '');
  const haloId = `divineHalo-${uid}`;
  const stoneId = `angelStone-${uid}`;
  return (
    <svg
      viewBox="0 0 220 260"
      fill="none"
      className="w-[210px] h-[248px] overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={haloId} cx="50%" cy="32%" r="52%">
          <stop offset="0%" stopColor="#F2C97D" stopOpacity={active ? 0.58 : 0.36} />
          <stop offset="60%" stopColor="#F2C97D" stopOpacity={active ? 0.16 : 0.08} />
          <stop offset="100%" stopColor="#F2C97D" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={stoneId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6D665C" />
          <stop offset="55%" stopColor="#3B3532" />
          <stop offset="100%" stopColor="#1D1918" />
        </linearGradient>
      </defs>

      {/* Warm golden radiant halo behind angel */}
      <circle cx="110" cy="86" r="88" fill={`url(#${haloId})`} />
      <circle
        cx="110"
        cy="80"
        r="46"
        stroke="#F2C97D"
        strokeWidth={active ? '2.6' : '1.8'}
        strokeDasharray="6 4"
        opacity={active ? 0.95 : 0.65}
      />

      {/* Broad sculpted feathered stone wings */}
      <path
        d="M84 96 C54 68, 28 42, 12 36 C16 66, 22 92, 34 114 C18 112, 12 108, 12 108 C22 134, 46 154, 74 160 L88 122 Z"
        fill={`url(#${stoneId})`}
        stroke="#0A080C"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M136 96 C166 68, 192 42, 208 36 C204 66, 198 92, 186 114 C202 112, 208 108, 208 108 C198 134, 174 154, 146 160 L132 122 Z"
        fill={`url(#${stoneId})`}
        stroke="#0A080C"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Wing feather carving lines */}
      <path
        d="M30 58 C48 76, 62 96, 76 116 M24 88 C42 104, 58 118, 72 136 M190 58 C172 76, 158 96, 144 116 M196 88 C178 104, 162 118, 148 136"
        stroke="#C8A464"
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Draped hooded angel figure */}
      <path
        d="M84 82 C84 52, 96 36, 110 36 C124 36, 136 52, 136 82 L144 184 L76 184 Z"
        fill={`url(#${stoneId})`}
        stroke="#0A080C"
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      {/* Shadowed hood opening */}
      <ellipse cx="110" cy="68" rx="14" ry="18" fill="#141114" stroke="#0A080C" strokeWidth="2.4" />
      {/* Soft amber eyes inside hood */}
      <circle cx="105" cy="68" r="1.8" fill="#F2C97D" opacity={active ? 1 : 0.72} />
      <circle cx="115" cy="68" r="1.8" fill="#F2C97D" opacity={active ? 1 : 0.72} />

      {/* Robe folds & golden sash */}
      <path
        d="M96 96 L90 176 M124 96 L130 176 M110 92 L110 178"
        stroke="#0A080C"
        strokeWidth="2.2"
      />
      <path
        d="M110 92 L110 148 M94 112 L126 112"
        stroke="#F2C97D"
        strokeWidth="2.6"
        opacity={active ? 0.96 : 0.75}
      />

      {/* Stepped altar plinth */}
      <polygon
        points="54,184 166,184 180,210 40,210"
        fill="#2C2526"
        stroke="#0A080C"
        strokeWidth="3.2"
      />
      <polygon
        points="36,210 184,210 198,238 22,238"
        fill="#1F1A1D"
        stroke="#0A080C"
        strokeWidth="3.2"
      />

      {/* Glowing spinning Golden Sun-Wheel Relic Table */}
      <g transform="translate(110, 174)">
        <circle r="22" fill="#231910" stroke="#F2C97D" strokeWidth="2.4" />
        <circle r="14" stroke="#F2C97D" strokeWidth="1.8" fill="#F2C97D" fillOpacity="0.22" />
        <path
          d="M0 -28 L0 -14 M0 14 L0 28 M-28 0 L-14 0 M14 0 L28 0 M-20 -20 L-10 -10 M10 10 L20 20 M20 -20 L10 -10 M-10 10 L-20 20"
          stroke="#F2C97D"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="camp-core-pulse"
        />
        <circle r="5.5" fill="#FFF3CF" />
      </g>
    </svg>
  );
};

const DemonLordStatueSvg: React.FC<{ active: boolean }> = ({ active }) => {
  const uid = useId().replace(/:/g, '');
  const auraId = `demonAura-${uid}`;
  const stoneId = `demonStone-${uid}`;
  return (
    <svg
      viewBox="0 0 260 286"
      fill="none"
      className="w-[248px] h-[272px] overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={auraId} cx="50%" cy="38%" r="54%">
          <stop offset="0%" stopColor="#E62E2E" stopOpacity={active ? 0.56 : 0.34} />
          <stop offset="55%" stopColor="#8A1414" stopOpacity={active ? 0.24 : 0.12} />
          <stop offset="100%" stopColor="#E62E2E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={stoneId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#46333A" />
          <stop offset="58%" stopColor="#261A20" />
          <stop offset="100%" stopColor="#140D11" />
        </linearGradient>
      </defs>

      {/* Crimson hellfire halo */}
      <circle cx="130" cy="112" r="108" fill={`url(#${auraId})`} />

      {/* Sweeping bat-like demon stone wings */}
      <path
        d="M102 104 L62 46 L10 26 L26 88 L14 134 L50 132 L72 162 L98 134 Z"
        fill={`url(#${stoneId})`}
        stroke="#0A080C"
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      <path
        d="M158 104 L198 46 L250 26 L234 88 L246 134 L210 132 L188 162 L162 134 Z"
        fill={`url(#${stoneId})`}
        stroke="#0A080C"
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      {/* Wing membrane ribs */}
      <path
        d="M62 46 L52 128 M62 46 L26 88 M198 46 L208 128 M198 46 L234 88"
        stroke="#E62E2E"
        strokeOpacity="0.38"
        strokeWidth="1.6"
      />

      {/* Armored horned demon torso & head */}
      <path
        d="M96 90 L164 90 L154 202 L106 202 Z"
        fill={`url(#${stoneId})`}
        stroke="#0A080C"
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      {/* Horned demon crown */}
      <path
        d="M104 88 L90 54 L80 28 L108 58 L118 46 L130 58 L142 46 L152 58 L180 28 L170 54 L156 88 Z"
        fill="#2C1D24"
        stroke="#0A080C"
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      {/* Burning crimson eyes */}
      <polygon points="116,74 125,78 118,82" fill="#FF5A4E" />
      <polygon points="144,74 135,78 142,82" fill="#FF5A4E" />

      {/* Iron chains flanking the suspended crimson soul crystal */}
      <path
        d="M84 126 L112 168 M176 126 L148 168 M96 196 L116 178 M164 196 L144 178"
        stroke="#8C6D46"
        strokeWidth="2.8"
        strokeDasharray="6 3"
      />

      {/* Stepped obsidian altar plinth */}
      <polygon
        points="66,202 194,202 210,232 50,232"
        fill="#24191E"
        stroke="#0A080C"
        strokeWidth="3.4"
      />
      <polygon
        points="44,232 216,232 232,262 28,262"
        fill="#171115"
        stroke="#0A080C"
        strokeWidth="3.4"
      />

      {/* Chained suspended crimson soul crystal */}
      <g transform="translate(130, 170)" className="camp-core-pulse">
        <polygon
          points="0,-28 18,0 0,30 -18,0"
          fill="#E62E2E"
          stroke="#0A080C"
          strokeWidth="3"
        />
        <polygon points="0,-28 10,0 0,30 -4,0" fill="#FF7B6B" opacity="0.6" />
        <polygon points="0,-16 6,0 0,14 -6,0" fill="#FFE6D6" opacity="0.88" />
      </g>
    </svg>
  );
};

const BeastKingStatueSvg: React.FC<{ active: boolean }> = ({ active }) => {
  const uid = useId().replace(/:/g, '');
  const auraId = `beastAura-${uid}`;
  const stoneId = `wolfStone-${uid}`;
  return (
    <svg
      viewBox="0 0 220 260"
      fill="none"
      className="w-[210px] h-[248px] overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={auraId} cx="50%" cy="38%" r="52%">
          <stop offset="0%" stopColor={BEAST_ACCENT} stopOpacity={active ? 0.54 : 0.32} />
          <stop offset="60%" stopColor="#4E5E35" stopOpacity={active ? 0.18 : 0.08} />
          <stop offset="100%" stopColor={BEAST_ACCENT} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={stoneId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#52605E" />
          <stop offset="55%" stopColor="#2D3736" />
          <stop offset="100%" stopColor="#171E1E" />
        </linearGradient>
      </defs>

      {/* Primal forest rune halo */}
      <circle cx="110" cy="96" r="88" fill={`url(#${auraId})`} />

      {/* Thick fur-mantled stone wolf shoulders & mane */}
      <path
        d="M52 184 L46 132 L26 112 L50 96 L48 64 L78 76 L92 34 L106 60 L114 60 L128 34 L142 76 L172 64 L170 96 L194 112 L174 132 L168 184 Z"
        fill={`url(#${stoneId})`}
      stroke="#0A080C"
      strokeWidth="3.2"
      strokeLinejoin="round"
    />
    {/* Fur ridges */}
    <path
      d="M62 114 L78 134 M158 114 L142 134 M80 144 L96 164 M140 144 L124 164"
      stroke={BEAST_ACCENT}
      strokeOpacity="0.34"
      strokeWidth="1.6"
      strokeLinecap="round"
    />

    {/* Fierce sculpted wolf muzzle & fangs */}
    <path
      d="M84 82 L110 68 L136 82 L128 116 L110 130 L92 116 Z"
      fill="#384443"
      stroke="#0A080C"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Glowing primal beast eyes */}
    <polygon points="94,88 104,92 96,95" fill={BEAST_ACCENT} />
    <polygon points="126,88 116,92 124,95" fill={BEAST_ACCENT} />
    {/* Stone snout & fangs */}
    <polygon points="103,108 117,108 110,117" fill="#101515" />
    <path d="M100 120 L103 128 L107 121 M113 121 L117 128 L120 120" stroke="#D8CEB6" strokeWidth="1.8" />

    {/* Stepped mossy altar plinth */}
    <polygon
      points="54,184 166,184 180,210 40,210"
      fill="#232A29"
      stroke="#0A080C"
      strokeWidth="3.2"
    />
    <polygon
      points="36,210 184,210 198,238 22,238"
      fill="#171E1E"
      stroke="#0A080C"
      strokeWidth="3.2"
    />

    {/* Giant Beast-Claw Totem Pedestal */}
    <g transform="translate(110, 178)">
      <path
        d="M-22 10 C-26 -8, -18 -20, -10 -24 C-12 -10, -8 -2, -6 10 M-6 10 C-6 -12, 0 -28, 0 -32 C0 -28, 6 -12, 6 10 M6 10 C8 -2, 12 -10, 10 -24 C18 -20, 26 -8, 22 10"
        fill="#1E2B2A"
        stroke={BEAST_ACCENT}
        strokeWidth="2.4"
        strokeLinejoin="round"
        className="camp-core-pulse"
      />
      <ellipse cx="0" cy="10" rx="26" ry="7" fill="#162221" stroke={BEAST_ACCENT} strokeWidth="1.8" />
    </g>
    </svg>
  );
};

interface TriOriginShrineSceneProps {
  meta: MetaProgression;
  paused: boolean;
  onSelectOrigin: (origin: OriginId) => void;
  onReturnToSanctuary: () => void;
}

export const TriOriginShrineScene: React.FC<TriOriginShrineSceneProps> = ({
  meta,
  paused,
  onSelectOrigin,
  onReturnToSanctuary,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropRef = useRef<HTMLCanvasElement | null>(null);
  const heroRef = useRef({ x: HERO_SPAWN.x, y: HERO_SPAWN.y, isMoving: false, walkCycle: 0 });
  const keysRef = useRef(new Set<string>());
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onSelectRef = useRef(onSelectOrigin);
  onSelectRef.current = onSelectOrigin;
  const nearestRef = useRef<OriginId | null>(null);

  const [nearestOrigin, setNearestOrigin] = useState<OriginId | null>(null);
  const [hoveredOrigin, setHoveredOrigin] = useState<OriginId | null>(null);
  const [stageScale, setStageScale] = useState(1);

  // Uniform 16:9 stage scaling so fixed 1280×720 canvas & SVG statues stay aligned across all aspect ratios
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

  const altarStats = useMemo(() => {
    const out: Record<OriginId, { unlockedNodes: number; totalNodes: number; upgradeable: number }> = {
      divine: { unlockedNodes: 0, totalNodes: 15, upgradeable: 0 },
      demon: { unlockedNodes: 0, totalNodes: 15, upgradeable: 0 },
      beast: { unlockedNodes: 0, totalNodes: 15, upgradeable: 0 },
    };

    const balances: Record<OriginId, number> = {
      divine: meta.celestialCrystals ?? 0,
      demon: meta.embers ?? 0,
      beast: meta.primalSouls ?? 0,
    };

    for (const origin of ['divine', 'demon', 'beast'] as OriginId[]) {
      const bal = balances[origin];
      const nodes = TRI_ORIGIN_NODES.filter((n) => n.origin === origin);
      let unlockedNodes = 0;
      let upgradeable = 0;
      for (const n of nodes) {
        const lv = getAltarNodeLevel(meta.altarUnlocked, n.id);
        if (lv > 0) unlockedNodes++;
        if (lv >= n.maxLevel) continue;
        if (n.requires && getAltarNodeLevel(meta.altarUnlocked, n.requires) < 1) continue;
        if (bal >= getAltarNodeCost(n, lv)) upgradeable++;
      }
      out[origin] = { unlockedNodes, totalNodes: nodes.length, upgradeable };
    }
    return out;
  }, [meta.altarUnlocked, meta.celestialCrystals, meta.embers, meta.primalSouls]);

  // Ambient particles across all 3 origins (precomputed RGB tuples avoid per-frame hex parsing)
  const particlesRef = useRef(
    SHRINE_ALTARS.flatMap((a) =>
      Array.from({ length: 16 }, (_, idx) => ({
        origin: a.origin,
        glowRgba: a.glowRgba,
        baseX: a.x,
        baseY: a.y + 42,
        ox: (idx - 7.5) * 16,
        life: (idx * 0.31) % 2.4,
        maxLife: 1.8 + (idx % 4) * 0.45,
        size: idx % 3 === 0 ? 3.5 : 2.2,
        phase: idx * 1.13,
      }))
    )
  );

  useEffect(() => {
    const clearKeys = () => keysRef.current.clear();
    const onVisibilityChange = () => {
      if (document.hidden) clearKeys();
    };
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
      if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat) {
        const target = nearestRef.current;
        if (target) {
          e.preventDefault();
          soundEngine.playUiClick();
          onSelectRef.current(target);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.code);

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
  }, []);

  useEffect(() => {
    if (paused) {
      keysRef.current.clear();
      setHoveredOrigin(null);
    }
  }, [paused]);

  // Release offscreen backdrop canvas on unmount
  useEffect(() => {
    return () => {
      backdropRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!backdropRef.current) {
      backdropRef.current = buildShrineBackdrop();
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (nowSec: number, dt: number) => {
      ctx.clearRect(0, 0, SCENE_W, SCENE_H);
      if (backdropRef.current) {
        ctx.drawImage(backdropRef.current, 0, 0);
      }

      // Soft pulsing light shafts descending from the three shattered stained-glass windows
      for (let i = 0; i < SHRINE_ALTARS.length; i++) {
        const a = SHRINE_ALTARS[i];
        const pulse = 0.72 + 0.28 * Math.sin(nowSec * 1.9 + i * 1.7);
        const beam = ctx.createLinearGradient(a.x, 40, a.x, 515);
        beam.addColorStop(0, `rgba(${a.glowRgba},${0.22 * pulse})`);
        beam.addColorStop(0.58, `rgba(${a.glowRgba},${0.08 * pulse})`);
        beam.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(a.x - 54, 40);
        ctx.lineTo(a.x + 54, 40);
        ctx.lineTo(a.x + 128, 520);
        ctx.lineTo(a.x - 128, 520);
        ctx.closePath();
        ctx.fill();
      }

      // Converging gold, crimson, and emerald inlaid floor rune conduits leading to central plaza ring
      for (const cd of SHRINE_CONDUITS) {
        const flow = 0.6 + 0.4 * Math.sin(nowSec * 2.8 + cd.phase);
        ctx.save();
        ctx.strokeStyle = `rgba(${cd.glowRgba}, ${0.28 * flow})`;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cd.sx, cd.sy);
        ctx.quadraticCurveTo(cd.cx, cd.cy, cd.ex, cd.ey);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${cd.glowRgba}, 0.85)`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cd.sx, cd.sy);
        ctx.quadraticCurveTo(cd.cx, cd.cy, cd.ex, cd.ey);
        ctx.stroke();

        // Traveling rune spark gliding down toward the center dais
        const t = (nowSec * 0.42 + cd.phase * 0.17) % 1;
        const inv = 1 - t;
        const px = inv * inv * cd.sx + 2 * inv * t * cd.cx + t * t * cd.ex;
        const py = inv * inv * cd.sy + 2 * inv * t * cd.cy + t * t * cd.ey;
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.9;
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Flickering candlelight glows & flames (static iron stands + wax tapers baked into backdrop)
      for (let i = 0; i < SHRINE_CANDLES.length; i++) {
        const c = SHRINE_CANDLES[i];
        const fl = 0.85 + 0.15 * Math.sin(nowSec * 9.2 + i * 2.3);
        const cg = ctx.createRadialGradient(c.x, c.y - 16, 4, c.x, c.y - 16, 78 * fl);
        cg.addColorStop(0, `rgba(255,186,92,${0.32 * fl})`);
        cg.addColorStop(0.55, 'rgba(218,92,28,0.1)');
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(c.x, c.y - 16, 82, 0, Math.PI * 2);
        ctx.fill();

        const outerH = Math.max(4, Math.round(7 * fl));
        const innerH = Math.max(2, Math.round(4 * fl));
        for (const cx of [-7, 0, 7]) {
          ctx.fillStyle = '#FF9C33';
          ctx.fillRect(c.x + cx - 2.5, c.y - 28 - outerH, 5, outerH);
          ctx.fillStyle = '#FFF7D6';
          ctx.fillRect(c.x + cx - 1.2, c.y - 28 - innerH, 2.4, innerH);
        }
      }

      // Floating origin-themed ambient shrine motes
      for (const pt of particlesRef.current) {
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          pt.life = 0;
        }
        const t = pt.life / pt.maxLife;
        const px = pt.baseX + pt.ox + Math.sin(nowSec * 2 + pt.phase) * 14;
        const py = pt.baseY - t * 145;
        ctx.fillStyle = `rgba(${pt.glowRgba}, ${Math.sin(t * Math.PI) * 0.72})`;
        ctx.fillRect(Math.round(px), Math.round(py), pt.size, pt.size);
      }

      // Walkable back-view 「沉铁持剑者」 facing the three colossal statues
      const h = heroRef.current;
      drawSwordbearerBackView(ctx, h.x, h.y, nowSec, h.isMoving, h.walkCycle);
    };

    // Always paint one frame immediately so the scene is never blank; suspend RAF when paused
    draw(lastTime / 1000, 0);
    if (paused) return;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;

      const h = heroRef.current;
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
        const next = clampToShrineWalkable(h.x + mx * PLAYER_SPEED * dt, h.y + my * PLAYER_SPEED * dt);
        h.x = next.x;
        h.y = next.y;
        h.isMoving = true;
        h.walkCycle += dt * 11;
      } else {
        h.isMoving = false;
      }

      let best: OriginId | null = null;
      let bestDist = INTERACT_RANGE;
      for (const a of SHRINE_ALTARS) {
        const d = Math.hypot(h.x - a.interactX, h.y - a.interactY);
        if (d <= bestDist) {
          bestDist = d;
          best = a.origin;
        }
      }
      if (best !== nearestRef.current) {
        nearestRef.current = best;
        setNearestOrigin(best);
      }

      draw(now / 1000, dt);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused]);

  const handleReturnClick = () => {
    if (pausedRef.current) return;
    onReturnToSanctuary();
  };

  return (
    <div
      ref={viewportRef}
      role="dialog"
      aria-modal="true"
      aria-label="三源祭坛殿堂"
      data-camp-modal="true"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#08060A] overflow-hidden"
    >
      {/* Aspect-locked 16:9 1280×720 Gothic Semi-Circular Shrine Stage (uniformly scaled) */}
      <div
        className="relative overflow-hidden bg-[#0E0B11] shrink-0"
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

          {/* Top-Left Shrine Title & Origin Resources */}
          <div className="absolute top-3.5 left-4 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 rounded-[3px] bg-[#110D13]/88 border border-[#8C6D46]/72 backdrop-blur-[3px] shadow-[0_6px_24px_rgba(0,0,0,0.75)]">
            <span className="font-serif font-bold text-[15px] text-[#F3DFB6] tracking-wider whitespace-nowrap">
              三源祭坛殿堂
            </span>
            <span className="text-[#8C6D46]/60 text-xs" aria-hidden="true">|</span>
            <span className="flex items-center gap-1.5 text-[13px] font-mono-num text-[#F2C97D] whitespace-nowrap">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>圣辉结晶 {meta.celestialCrystals ?? 0}</span>
            </span>
            <span className="text-[#8C6D46]/60 text-xs" aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5 text-[13px] font-mono-num text-[#F28C88] whitespace-nowrap">
              <Flame className="w-3.5 h-3.5 text-[#E62E2E]" aria-hidden="true" />
              <span>恶魔余烬 {meta.embers}</span>
            </span>
            <span className="text-[#8C6D46]/60 text-xs" aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5 text-[13px] font-mono-num text-[#C2D49A] whitespace-nowrap">
              <Gem className="w-3.5 h-3.5 text-[#84965B]" aria-hidden="true" />
              <span>荒古兽魂 {meta.primalSouls ?? 0}</span>
            </span>
          </div>

          {/* Fixed Top-Right Quick Return Button */}
          <button
            type="button"
            disabled={paused}
            onClick={handleReturnClick}
            className="gothic-iron-btn gothic-iron-btn-blood absolute top-3.5 right-4 z-20 px-4 py-2 text-[13px] font-serif font-bold tracking-wide disabled:opacity-60 disabled:pointer-events-none"
          >
            [Esc] 返回余烬圣所
          </button>

          {/* Three Towering Interactive Altars & Bronze Diamond Nameplates */}
          <div className="absolute inset-0 z-10">
            {SHRINE_ALTARS.map((altar) => {
              const st = altarStats[altar.origin];
              const isNear = nearestOrigin === altar.origin;
              const isHover = !paused && hoveredOrigin === altar.origin;
              const isActive = isNear || isHover;

              return (
                <button
                  key={altar.origin}
                  type="button"
                  disabled={paused}
                  aria-label={`${altar.label}（${st.unlockedNodes}/${st.totalNodes}）`}
                  onMouseEnter={() => {
                    if (!pausedRef.current) setHoveredOrigin(altar.origin);
                  }}
                  onMouseLeave={() => setHoveredOrigin((cur) => (cur === altar.origin ? null : cur))}
                  onFocus={() => {
                    if (!pausedRef.current) setHoveredOrigin(altar.origin);
                  }}
                  onBlur={() => setHoveredOrigin((cur) => (cur === altar.origin ? null : cur))}
                  onClick={() => {
                    if (pausedRef.current) return;
                    soundEngine.playUiClick();
                    onSelectOrigin(altar.origin);
                  }}
                  style={{
                    left: `${(altar.x / SCENE_W) * 100}%`,
                    top: `${(altar.y / SCENE_H) * 100}%`,
                  }}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C97D] rounded-[4px] disabled:pointer-events-none"
                >
                  {/* Floating Black-Gold Scroll Prompt ([E] highlighted) */}
                  <div
                    className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -top-9 z-30 transition-all duration-150 ${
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
                          background: `linear-gradient(90deg, transparent 0%, ${altar.color} 50%, transparent 100%)`,
                        }}
                      />
                      <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 text-[13px] font-mono-num font-bold rounded-[2px] bg-gradient-to-b from-[#FDE68A] to-[#C89B49] text-[#140E08] border border-[#0B0A0D] shadow-[0_0_8px_rgba(245,194,102,0.55)]">
                        E
                      </span>
                      <span className="text-sm font-serif font-bold tracking-wide text-[#F3DFB6]">
                        感应{altar.label}
                      </span>
                    </div>
                  </div>

                  {/* Colossal Statue Graphic */}
                  <div
                    className={`transition-transform duration-150 ${
                      isActive ? '-translate-y-1.5 scale-[1.04]' : 'group-hover:-translate-y-0.5'
                    }`}
                    style={{
                      filter: isActive
                        ? `drop-shadow(0 0 22px rgba(${altar.glowRgba}, 0.72)) drop-shadow(0 6px 14px rgba(0,0,0,0.95))`
                        : 'drop-shadow(0 6px 14px rgba(0,0,0,0.92))',
                    }}
                  >
                    {altar.origin === 'divine' ? (
                      <DivineAngelStatueSvg active={isActive} />
                    ) : altar.origin === 'demon' ? (
                      <DemonLordStatueSvg active={isActive} />
                    ) : (
                      <BeastKingStatueSvg active={isActive} />
                    )}
                  </div>

                  {/* Antique-Bronze Diamond Nameplate in front of each altar */}
                  <div className="relative -mt-2">
                    <div
                      className="relative px-7 py-2 transition-all duration-150 whitespace-nowrap"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(44,30,20,0.96) 0%, rgba(20,14,11,0.98) 100%)',
                        border: `1.5px solid ${isActive ? altar.color : '#8C6D46'}`,
                        clipPath:
                          'polygon(14px 0%, calc(100% - 14px) 0%, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0% 50%)',
                        boxShadow: isActive
                          ? `0 0 18px rgba(${altar.glowRgba}, 0.45), inset 0 1px 0 rgba(255,244,214,0.35)`
                          : '0 6px 16px rgba(0,0,0,0.85), inset 0 1px 0 rgba(235,204,148,0.22)',
                      }}
                    >
                      <span
                        className="font-serif font-bold text-[15px] tracking-wider"
                        style={{ color: isActive ? '#FFF5D6' : altar.color }}
                      >
                        {altar.label}
                      </span>
                      <span className="ml-1.5 font-mono-num text-[14px] text-[#E8DEC8] font-semibold">
                        ({st.unlockedNodes}/{st.totalNodes})
                      </span>
                    </div>

                    {/* Breathing Dark-Gold Corner Badge when nodes in this origin can be upgraded */}
                    {st.upgradeable > 0 && (
                      <span
                        className="camp-badge-breathe absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1 flex items-center justify-center text-[12px] font-mono-num font-bold text-[#FEF3C7] rounded-[3px] border border-[#FDE68A] bg-gradient-to-b from-[#784915] to-[#2e1808] z-20"
                        title={`可解锁或升级 ${st.upgradeable} 个节点`}
                      >
                        {st.upgradeable}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Bottom-Center Plaza Double-Line Bronze Diamond Exit Stele Button */}
          <button
            type="button"
            disabled={paused}
            onClick={handleReturnClick}
            className="group absolute bottom-9 left-1/2 -translate-x-1/2 z-20 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C97D] disabled:opacity-60 disabled:pointer-events-none"
          >
            <div
              className="relative px-10 py-2.5 transition-all duration-150 group-hover:scale-[1.04]"
              style={{
                background:
                  'linear-gradient(180deg, rgba(46,32,22,0.95) 0%, rgba(18,13,11,0.98) 100%)',
                border: '1.5px solid #C8A464',
                clipPath:
                  'polygon(18px 0%, calc(100% - 18px) 0%, 100% 50%, calc(100% - 18px) 100%, 18px 100%, 0% 50%)',
                boxShadow:
                  'inset 0 0 0 2px #0A080C, inset 0 0 0 3px rgba(200,164,100,0.52), 0 8px 26px rgba(0,0,0,0.9)',
              }}
            >
              <span className="font-serif font-bold text-[15px] text-[#F3DFB6] group-hover:text-[#FFF5D6] tracking-[0.18em] pl-[0.18em] whitespace-nowrap">
                返回余烬圣所
              </span>
            </div>
          </button>

          {/* Quiet Bottom Control Hint Line */}
          <div className="pointer-events-none absolute inset-x-0 bottom-2 z-10 flex justify-center">
            <div
              className="px-6 py-0.5 text-[12.5px] font-serif text-[#E8DEC8]/88 whitespace-nowrap"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(10,8,12,0.8) 20%, rgba(10,8,12,0.8) 80%, transparent 100%)',
              }}
            >
              <strong className="text-[#FDE68A] font-mono-num">WASD</strong> 走上阶梯 ·{' '}
              <strong className="text-[#FDE68A] font-mono-num">E / 点击神像</strong> 开启专属天赋树 ·{' '}
              <strong className="text-[#FDE68A] font-mono-num">Esc</strong> 返回余烬圣所
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
