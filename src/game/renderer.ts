import { ARENA_BOUNDS, DUNGEON_ROOMS, ELEMENT_INFO, LOGICAL_HEIGHT, LOGICAL_WIDTH, RARITY_META } from './data';
import { GameEngine } from './engine';
import { DEATH_COLS, HeroPoseDir, spriteBank } from './sprites';
import { CritFlashEffect, EnemyEntity, FloatingText, LootDrop, PowerForm, TelegraphZone } from './types';

// Cached HD-2D procedural stone arena textures (1280x720) per theme for 60fps performance
const arenaCache: Record<'abbey' | 'crypt', HTMLCanvasElement | null> = {
  abbey: null,
  crypt: null,
};

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function getOrBuildArenaBackdrop(isCrypt: boolean, scale: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = isCrypt ? 'crypt' : 'abbey';
  if (arenaCache[key]) return arenaCache[key];

  const c = document.createElement('canvas');
  c.width = LOGICAL_WIDTH * scale;
  c.height = LOGICAL_HEIGHT * scale;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.scale(scale, scale);

  const L = ARENA_BOUNDS.left;
  const R = ARENA_BOUNDS.right;
  const T = ARENA_BOUNDS.top;
  const B = ARENA_BOUNDS.bottom;

  // Deep atmospheric abyss outer margin
  const bgGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  bgGrad.addColorStop(0, '#0B0A0D');
  bgGrad.addColorStop(1, '#060508');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Base Stone Floor in deep charcoal & cool slate (#141216 ~ #242029)
  const floorGrad = ctx.createLinearGradient(0, T, 0, B);
  floorGrad.addColorStop(0, '#141216');
  floorGrad.addColorStop(0.5, isCrypt ? '#1b1822' : '#1d1a21');
  floorGrad.addColorStop(1, '#121015');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(L, T, R - L, B - T);

  // Hand-drawn Inked Flagstones (low contrast so danger rings & actors pop clearly)
  const tileW = 24;
  const tileH = 20;
  let idx = 1;
  for (let gy = T; gy < B; gy += tileH) {
    const rowOffset = Math.floor((gy - T) / tileH) % 2 === 1 ? 12 : 0;
    for (let gx = L - rowOffset; gx < R; gx += tileW) {
      idx++;
      const x0 = Math.max(L, gx);
      const x1 = Math.min(R, gx + tileW - 1);
      const w = x1 - x0;
      const h = Math.min(tileH - 1, B - gy);
      if (w <= 1 || h <= 1) continue;

      const r = seededRand(idx * 3.1);
      const baseShade = isCrypt
        ? r > 0.72
          ? '#242029'
          : r < 0.25
            ? '#141216'
            : '#1c1922'
        : r > 0.72
          ? '#221e27'
          : r < 0.25
            ? '#151318'
            : '#1b1820';

      ctx.fillStyle = baseShade;
      ctx.fillRect(x0, gy, w, h);

      // Subtle top stone bevel & inked mortar shadow
      ctx.fillStyle = 'rgba(210, 200, 220, 0.032)';
      ctx.fillRect(x0, gy, w, 1.2);
      ctx.fillStyle = 'rgba(11, 10, 13, 0.55)';
      ctx.fillRect(x0, gy + h - 1, w, 1);

      // Hand-drawn fracture cracks
      if (r > 0.58) {
        ctx.strokeStyle = 'rgba(11, 10, 13, 0.65)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(x0 + w * 0.2, gy + h * 0.28);
        ctx.lineTo(x0 + w * 0.55, gy + h * 0.58);
        ctx.lineTo(x0 + w * 0.44, gy + h * 0.86);
        ctx.stroke();
      }
      if (r < 0.14) {
        ctx.fillStyle = isCrypt ? 'rgba(157, 78, 221, 0.09)' : 'rgba(200, 168, 120, 0.045)';
        ctx.beginPath();
        ctx.ellipse(x0 + w * 0.5, gy + h * 0.5, w * 0.3, h * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Hand-drawn ink grain / paper speckle overlay (cached once per theme)
  for (let i = 0; i < 650; i++) {
    const nx = L + seededRand(i * 1.37) * (R - L);
    const ny = T + seededRand(i * 2.71) * (B - T);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(11, 10, 13, 0.24)' : 'rgba(200, 168, 120, 0.035)';
    ctx.fillRect(nx, ny, 1.5, 1.5);
  }

  // Subtle low-contrast center ritual runner (Abbey) or engraved seal (Crypt)
  if (!isCrypt) {
    const cx = LOGICAL_WIDTH / 2;
    const carpetGrad = ctx.createLinearGradient(cx - 46, 0, cx + 46, 0);
    carpetGrad.addColorStop(0, 'rgba(54, 18, 26, 0.36)');
    carpetGrad.addColorStop(0.5, 'rgba(72, 24, 34, 0.42)');
    carpetGrad.addColorStop(1, 'rgba(54, 18, 26, 0.36)');
    ctx.fillStyle = carpetGrad;
    ctx.fillRect(cx - 44, T + 4, 88, B - T - 8);

    ctx.strokeStyle = 'rgba(200, 168, 120, 0.26)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 41, T + 6, 82, B - T - 12);
    ctx.strokeStyle = 'rgba(200, 168, 120, 0.12)';
    ctx.strokeRect(cx - 37, T + 10, 74, B - T - 20);
  } else {
    const cx = LOGICAL_WIDTH / 2;
    const cy = (T + B) / 2;
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.stroke();
    // Runic spokes
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 56, cy + Math.sin(ang) * 56);
      ctx.lineTo(cx + Math.cos(ang) * 82, cy + Math.sin(ang) * 82);
      ctx.stroke();
    }
  }

  // 3/4 Oblique North Gothic Wall with Arch Alcoves & Shadow Lip
  const wallTop = T - 42;
  const wallGrad = ctx.createLinearGradient(0, wallTop, 0, T);
  wallGrad.addColorStop(0, isCrypt ? '#1b1d2b' : '#231c28');
  wallGrad.addColorStop(0.7, isCrypt ? '#26293d' : '#302636');
  wallGrad.addColorStop(1, isCrypt ? '#151622' : '#19141d');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(L - 12, wallTop, R - L + 24, 42);

  // Wall Stone Ashlar Courses
  ctx.strokeStyle = 'rgba(8, 6, 12, 0.45)';
  ctx.lineWidth = 1;
  for (let wy = wallTop + 10; wy < T; wy += 10) {
    ctx.beginPath();
    ctx.moveTo(L - 12, wy);
    ctx.lineTo(R + 12, wy);
    ctx.stroke();
  }
  for (let wx = L; wx < R; wx += 32) {
    ctx.beginPath();
    ctx.moveTo(wx, wallTop);
    ctx.lineTo(wx, T);
    ctx.stroke();
  }

  // Gothic Blind Arches along the north wall
  for (let ax = L + 44; ax <= R - 44; ax += 90) {
    if (Math.abs(ax - LOGICAL_WIDTH / 2) < 35) continue;
    ctx.fillStyle = 'rgba(6, 5, 10, 0.55)';
    ctx.beginPath();
    ctx.arc(ax, T - 18, 12, Math.PI, 0);
    ctx.lineTo(ax + 12, T);
    ctx.lineTo(ax - 12, T);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 240, 220, 0.08)';
    ctx.stroke();
  }

  // Wall Top Cornice & Floor Ambient Occlusion Shadow
  ctx.fillStyle = isCrypt ? '#10111a' : '#141017';
  ctx.fillRect(L - 14, wallTop - 4, R - L + 28, 5);
  const aoGrad = ctx.createLinearGradient(0, T, 0, T + 18);
  aoGrad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  aoGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aoGrad;
  ctx.fillRect(L, T, R - L, 18);

  // Side & Bottom Framing Masonry
  ctx.fillStyle = '#09070b';
  ctx.fillRect(L - 14, T - 4, 14, B - T + 18);
  ctx.fillRect(R, T - 4, 14, B - T + 18);
  ctx.fillRect(L - 14, B, R - L + 28, 16);

  // Warm central torchlight spotlight pool for strong figure-ground focus
  const centerSpot = ctx.createRadialGradient(
    LOGICAL_WIDTH / 2,
    (T + B) / 2,
    18,
    LOGICAL_WIDTH / 2,
    (T + B) / 2,
    240
  );
  centerSpot.addColorStop(0, 'rgba(245, 174, 78, 0.16)');
  centerSpot.addColorStop(0.45, 'rgba(198, 114, 42, 0.06)');
  centerSpot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = centerSpot;
  ctx.fillRect(L, T, R - L, B - T);

  // Deeper outer corner vignette baked into backdrop so foreground silhouettes pop
  const vigGrad = ctx.createRadialGradient(
    LOGICAL_WIDTH / 2,
    (T + B) / 2,
    110,
    LOGICAL_WIDTH / 2,
    (T + B) / 2,
    340
  );
  vigGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vigGrad.addColorStop(0.62, 'rgba(6, 5, 9, 0.24)');
  vigGrad.addColorStop(1, 'rgba(4, 3, 7, 0.7)');
  ctx.fillStyle = vigGrad;
  ctx.fillRect(L, T, R - L, B - T);

  // Crisp inner wall rim
  ctx.strokeStyle = 'rgba(200, 168, 120, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(L, T, R - L, B - T);

  ctx.restore();
  arenaCache[key] = c;
  return c;
}

export function renderGame(ctx: CanvasRenderingContext2D, engine: GameEngine, scale = 2) {
  const def = DUNGEON_ROOMS[engine.roomIndex] ?? DUNGEON_ROOMS[0];
  const isCrypt = def.theme === 'crypt';

  ctx.save();
  ctx.scale(scale, scale);

  // Fill abyss backdrop in screen space so extreme directional recoil never exposes blank corners
  ctx.fillStyle = '#060508';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Compute clamped close-up camera transform (1.0x .. 1.15x) anchored between player & impact
  const zoom = Math.max(1, engine.camZoom);
  const cx = LOGICAL_WIDTH / 2;
  const cy = LOGICAL_HEIGHT / 2;
  const halfW = LOGICAL_WIDTH / (2 * zoom);
  const halfH = LOGICAL_HEIGHT / (2 * zoom);
  const clampedFX = Math.max(halfW, Math.min(LOGICAL_WIDTH - halfW, engine.camFocusX));
  const clampedFY = Math.max(halfH, Math.min(LOGICAL_HEIGHT - halfH, engine.camFocusY));
  const zoomBlend = Math.min(1, Math.max(0, (zoom - 1) / 0.12));
  const focusX = cx + (clampedFX - cx) * zoomBlend;
  const focusY = cy + (clampedFY - cy) * zoomBlend;

  // World-space pass (Zoomed & shaken)
  ctx.save();
  ctx.translate(cx + engine.shakeX, cy + engine.shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-focusX, -focusY);

  // 1. Pre-baked HD-2D Dungeon Floor & 3/4 Architecture
  const backdrop = getOrBuildArenaBackdrop(isCrypt, scale);
  if (backdrop) {
    ctx.drawImage(backdrop, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  } else {
    ctx.fillStyle = '#0b090d';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  // 2. Dynamic Wall Torches + Ground Light Pools (under characters)
  drawFloorTorchPools(ctx, engine, isCrypt);

  // 2.5. Stagger-Break Ground Crack Decals & Floor Dust Puffs
  if (engine.groundCracks.length > 0) {
    for (const crack of engine.groundCracks) {
      const ratio = Math.max(0, crack.life / crack.maxLife);
      const alpha = ratio > 0.65 ? 1 : ratio / 0.65;
      ctx.save();
      ctx.translate(crack.x, crack.y);

      // Subtle dark impact crater center on stone plane
      ctx.globalAlpha = alpha * 0.48;
      ctx.fillStyle = crack.crackColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, crack.radius * 0.28, crack.radius * 0.2, crack.angle, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Carved stone rim highlight pass
      ctx.globalAlpha = alpha * 0.62;
      ctx.strokeStyle = crack.rimColor;
      ctx.lineWidth = 2.6;
      for (const pts of crack.branches) {
        if (pts.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();
      }

      // Deep fissure core pass
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = crack.crackColor;
      ctx.lineWidth = 1.3;
      for (const pts of crack.branches) {
        if (pts.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  for (const pt of engine.particles) {
    if (pt.kind !== 'dust') continue;
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    const rx = pt.size;
    const ry = pt.size * 0.62;
    const dg = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, rx);
    dg.addColorStop(0, pt.color);
    dg.addColorStop(0.65, hexToRgba(pt.color, 0.52));
    dg.addColorStop(1, hexToRgba(pt.color, 0));
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Room Interactive Features (Altar, Campfire, Arch Portal)
  drawRoomFeatures(ctx, engine);

  // 4. Enemy Ground Telegraphs (Always crisp and legible on the stone plane)
  for (const e of engine.enemies) {
    if (e.state !== 'dead' && e.activeTelegraph) {
      drawTelegraph(ctx, e.activeTelegraph, engine.time);
    }
  }

  // 4.2. Abyssal Embers Flame Pools (DMN_02) & Abyss Pact Toxic Corruption Pools
  for (const fp of engine.flamePools) {
    const fade = Math.max(0, Math.min(1, fp.life / Math.min(0.6, fp.maxLife)));
    const pulse = 0.5 + 0.5 * Math.sin(engine.time * 12 + fp.x);
    ctx.save();
    if (fp.kind === 'toxic') {
      const g = ctx.createRadialGradient(fp.x, fp.y, 4, fp.x, fp.y, fp.radius);
      g.addColorStop(0, `rgba(157, 78, 221, ${(0.52 * fade).toFixed(3)})`);
      g.addColorStop(0.6, `rgba(88, 28, 135, ${(0.34 * fade).toFixed(3)})`);
      g.addColorStop(1, 'rgba(24, 10, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(fp.x, fp.y, fp.radius, fp.radius * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(192, 132, 252, ${(0.62 * fade * (0.7 + pulse * 0.3)).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.ellipse(fp.x, fp.y, fp.radius * (0.86 + pulse * 0.08), fp.radius * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(fp.x, fp.y, 4, fp.x, fp.y, fp.radius);
      g.addColorStop(0, `rgba(255, 130, 50, ${(0.42 * fade).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(255, 84, 0, ${(0.28 * fade).toFixed(3)})`);
      g.addColorStop(1, 'rgba(127, 29, 29, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(fp.x, fp.y, fp.radius, fp.radius * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.45 * fade * (0.7 + pulse * 0.3)).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(fp.x, fp.y, fp.radius * (0.85 + pulse * 0.08), fp.radius * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4.5. Floor Loot Drops (Soul orbs, Heal orbs, Gear with vertical rarity beams)
  if (engine.lootDrops.length > 0) {
    drawLootDrops(ctx, engine.lootDrops, engine.time);
  }

  // 5. Player Dodge Afterimages ([暗影] #9D4EDD ghostly aura tint)
  for (const img of engine.player.afterimages) {
    ctx.save();
    const sg = ctx.createRadialGradient(img.x, img.y - 6, 2, img.x, img.y - 6, 18);
    sg.addColorStop(0, `rgba(157, 78, 221, ${(img.alpha * 0.48).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(157, 78, 221, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(img.x, img.y - 6, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = img.alpha * 0.52;
    drawPlayerSprite(
      ctx,
      img.x,
      img.y,
      img.form,
      img.facing,
      img.isDodge ? 'dodge' : 'idle',
      0,
      false,
      false,
      0,
      false,
      0,
      0,
      false,
      false,
      false,
      false,
      img.facing
    );
    ctx.restore();
  }

  // 6. Y-Sorted HD-2D Entities (Pillars, Enemies, Player)
  type RenderItem =
    | { kind: 'player'; y: number }
    | { kind: 'enemy'; y: number; enemy: EnemyEntity }
    | { kind: 'pillar'; y: number; x: number; r: number };

  const items: RenderItem[] = [{ kind: 'player', y: engine.player.y }];
  for (const e of engine.enemies) {
    if (e.state !== 'dead') {
      items.push({ kind: 'enemy', y: e.y, enemy: e });
    }
  }
  for (const pil of engine.pillars) {
    items.push({ kind: 'pillar', y: pil.y, x: pil.x, r: pil.radius });
  }
  items.sort((a, b) => a.y - b.y);

  for (const item of items) {
    if (item.kind === 'pillar') {
      drawPillar(ctx, item.x, item.y, item.r, isCrypt);
    } else if (item.kind === 'enemy') {
      drawEnemy(ctx, item.enemy, engine.settings.reduceFlash);
    } else {
      const p = engine.player;
      const flash = p.hitFlash > 0 && !engine.settings.reduceFlash;
      const swingProg =
        p.actionDuration > 0 ? Math.max(0, Math.min(1, 1 - p.actionTimer / p.actionDuration)) : 0;
      drawPlayerSprite(
        ctx,
        p.x,
        p.y,
        p.form,
        p.facing,
        p.actionState,
        swingProg,
        p.enhancedReady,
        p.oathState === 'judgment',
        p.comboStep,
        flash,
        p.walkCycle,
        p.animTime,
        p.pactDebtTimer > 0 && p.actionState === 'recovery',
        p.invulnTimer > 0,
        Math.hypot(p.vx, p.vy) > 10,
        Boolean(p.currentAttack?.isHeavy),
        p.moveAngle
      );
      // Temporary Shield Ring (BLD_05)
      if (p.shield > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 4, 18 + Math.sin(engine.time * 9) * 1.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // Demon Avatar (Corruption >= 71) dark crimson flame aura
      if (p.demonAvatarActive && p.demonUltTimer <= 0 && p.actionState !== 'dead') {
        const pulse = 0.5 + 0.5 * Math.sin(engine.time * 8);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const avGrad = ctx.createRadialGradient(p.x, p.y - 6, 3, p.x, p.y - 6, 26 + pulse * 4);
        avGrad.addColorStop(0, 'rgba(225, 29, 72, 0.28)');
        avGrad.addColorStop(0.55, 'rgba(159, 18, 57, 0.16)');
        avGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = avGrad;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 6, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = `rgba(225, 29, 72, ${(0.55 + pulse * 0.3).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 6, 19 + pulse * 1.5, 8.2 + pulse * 0.7, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // Demon Transformation Ultimate Aura (rotating abyssal sigil + wings + horns)
      if (p.demonUltTimer > 0 && p.actionState !== 'dead') {
        drawDemonUltPlayerAura(ctx, p.x, p.y, engine.time, p.demonUltTimer, p.facing);
      }
      // Nightfall Active Glow (SHD_06)
      if (p.nightfallTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 2, 15 + Math.sin(engine.time * 14) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // Scythe Whirlwind Charge Ring
      if (p.scytheCharging && p.scytheChargeTime > 0) {
        const threshold = p.demonUltTimer > 0 ? 0.2 : 0.4;
        const pct = Math.min(1, p.scytheChargeTime / threshold);
        ctx.save();
        ctx.strokeStyle = p.demonUltTimer > 0 ? '#fb7185' : '#c084fc';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 2, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 6.8. Delayed Shadow Clone / Shockwave Warning Rings (SHD_04 / BLD_04)
  for (const sw of engine.delayedShockwaves) {
    ctx.save();
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius * 0.45 + (1 - Math.min(1, sw.timer)) * 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 7. HD-2D Luminous Slash Arcs & Shockwaves
  for (const arc of engine.slashArcs) {
    drawSlashArc(ctx, arc);
  }

  // 7.5. Precision Crit & Stagger-Break Golden Cross-Flares
  for (const cf of engine.critFlashes) {
    drawCritFlash(ctx, cf);
  }

  // 8. Projectiles with Ember Trails & 2px #0B0A0D Hand-Drawn Ink Contour
  for (const proj of engine.projectiles) {
    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(Math.atan2(proj.vy, proj.vx));
    // Soft bloom behind arrow
    const pg = ctx.createRadialGradient(0, 0, 1, 0, 0, 10);
    pg.addColorStop(0, hexToRgba(proj.color, 0.55));
    pg.addColorStop(1, hexToRgba(proj.color, 0));
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0B0A0D';
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -1.6, 14, 3.2);
    ctx.fillStyle = proj.color;
    ctx.fillRect(-6, -1, 12, 2);
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(3, -1.5, 4, 3);
    ctx.restore();
  }

  // 9. Debris Chunks (source-over) & Luminous Particles (additive)
  for (const pt of engine.particles) {
    if (pt.kind === 'dust') continue;
    if (pt.kind === 'debris') {
      const z = pt.z ?? 0;
      const s = pt.size;
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      // Ground shadow shrinks slightly as chunk bounces upward
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      const shScale = Math.max(0.45, 1 - z / 42);
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, s * 0.95 * shScale, s * 0.5 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotating irregular stone shard
      ctx.translate(pt.x, pt.y - z);
      ctx.rotate(pt.rot ?? 0);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.35);
      ctx.lineTo(-s * 0.15, -s * 0.95);
      ctx.lineTo(s * 0.95, -s * 0.25);
      ctx.lineTo(s * 0.55, s * 0.85);
      ctx.lineTo(-s * 0.75, s * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 240, 230, 0.28)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (pt.kind === 'blood_drop') {
      const z = pt.z ?? 0;
      const s = pt.size;
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      if (z > 0.6) {
        // Subtle floor shadow under airborne droplet
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, s * 0.7, s * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();

        // Velocity-aligned elongated teardrop with heavy dark ink rim
        const spd = Math.hypot(pt.vx, pt.vy - (pt.vz ?? 0) * 0.55);
        const dir = Math.atan2(pt.vy - (pt.vz ?? 0) * 0.55, pt.vx);
        const stretch = Math.min(2.6, 1.05 + spd / 160);
        ctx.translate(pt.x, pt.y - z);
        ctx.rotate(dir);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = '#0B0A0D';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.ellipse(0, 0, s * stretch, s * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Tiny glossy crimson highlight on larger airborne droplets
        if (s > 1.8) {
          ctx.fillStyle = 'rgba(255, 165, 175, 0.75)';
          ctx.beginPath();
          ctx.arc(s * 0.25, -s * 0.16, s * 0.26, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Settled micro blood speck on stone floor
        ctx.translate(pt.x, pt.y);
        ctx.fillStyle = '#0B0A0D';
        ctx.globalAlpha = pt.alpha * 0.35;
        ctx.beginPath();
        ctx.ellipse(0, 0.4, s * 1.18, s * 0.66, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = pt.alpha * 0.88;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 1.05, s * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }

    ctx.save();
    ctx.globalAlpha = pt.alpha;
    ctx.globalCompositeOperation = 'lighter';
    const r = pt.size * 0.9;
    const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r * 2.1);
    g.addColorStop(0, '#fffbeb');
    g.addColorStop(0.35, pt.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r * 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 10. HD-2D Volumetric God-Rays, Torch Bloom & Tilt-Shift Depth Framing
  drawHd2dAtmosphere(ctx, engine, isCrypt);

  // 10.5. Toggleable Hitbox & Frame State Debug Overlay (F3 / Tab) in world space
  if (engine.settings.hitboxDebug) {
    drawHitboxDebugOverlay(ctx, engine);
  }

  // 10.6. Expanding Demon Transformation Cataclysm Shockwave Ring
  if (engine.demonUltRingTimer > 0 && engine.demonUltRingDuration > 0) {
    const t = engine.demonUltRingTimer / engine.demonUltRingDuration;
    const inv = 1 - t;
    const rOuter = 20 + inv * 124;
    const rInner = 10 + inv * 86;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(244, 63, 94, ${(t * 0.92).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, 6.5 * t);
    ctx.beginPath();
    ctx.ellipse(engine.demonUltRingX, engine.demonUltRingY + 4, rOuter, rOuter * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(254, 240, 138, ${(t * 0.78).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.8, 2.8 * t);
    ctx.beginPath();
    ctx.ellipse(engine.demonUltRingX, engine.demonUltRingY + 4, rInner, rInner * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // End world-space transform so focus vignette, crisp numbers & cursor stay locked to screen space
  ctx.restore();

  // 10.75. Transparent-center crimson edge pulse while Demon Transformation Ultimate is active
  if (engine.player.demonUltTimer > 0) {
    const fade = Math.min(1, engine.player.demonUltTimer / 1.1);
    const pulse = 0.5 + 0.5 * Math.sin(engine.time * 7.5);
    const edgeAlpha = (0.14 + pulse * 0.08) * fade;
    ctx.save();
    const g = ctx.createRadialGradient(
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2,
      LOGICAL_HEIGHT * 0.34,
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2,
      LOGICAL_WIDTH * 0.62
    );
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(0.7, `rgba(159, 18, 57, ${(edgeAlpha * 0.45).toFixed(3)})`);
    g.addColorStop(1, `rgba(225, 29, 72, ${edgeAlpha.toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.restore();
  }

  // 10.8. Precision Crit / Stagger-Break Radial Focus Vignette (centered on impact)
  if (engine.camVignette > 0.01) {
    const vigX = (engine.camFocusX - focusX) * zoom + cx + engine.shakeX;
    const vigY = (engine.camFocusY - focusY) * zoom + cy + engine.shakeY;
    drawCritVignette(ctx, vigX, vigY, engine.camVignette);
  }

  // 11. Crisp Floating Damage & Status Callouts (with dark crimson-gold melee crit hierarchy)
  for (const ft of engine.floatingTexts) {
    const progress = Math.max(0, ft.life / ft.maxLife);
    if (ft.style === 'melee_crit') {
      const sx = (ft.x - focusX) * zoom + cx + engine.shakeX;
      const sy = (ft.y - focusY) * zoom + cy + engine.shakeY;
      drawMeleeCritFloatingText(ctx, ft, sx, sy, progress);
      continue;
    }
    const alpha = Math.min(1, progress * 1.45);
    const jitterX = ft.shake ? Math.sin(engine.time * 78 + ft.x) * 3.2 * progress : 0;
    const jitterY = ft.shake ? Math.cos(engine.time * 66 + ft.y) * 2.1 * progress : 0;
    const sx = (ft.x - focusX) * zoom + cx + engine.shakeX + jitterX;
    const sy = (ft.y - focusY) * zoom + cy + engine.shakeY + jitterY;
    const critPop = ft.isCrit ? 1 + (ft.shake ? 0.28 : 0.18) * Math.pow(progress, 2) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `${ft.isCrit ? '900 ' : '700 '}${(ft.size * critPop).toFixed(1)}px "JetBrains Mono", "Noto Serif SC", monospace`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = ft.shake ? 5.2 : ft.isCrit ? 4.4 : 3.6;
    ctx.strokeStyle = '#0B0A0D';
    ctx.strokeText(ft.text, sx, sy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, sx, sy);
    ctx.restore();
  }

  // 12. Mouse Aim Crosshair during active play (always exact unzoomed logical coordinates)
  if (engine.screen === 'PLAYING' && engine.hasMouseMoved) {
    const mx = engine.mouseX;
    const my = engine.mouseY;
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.85)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
    ctx.moveTo(mx - 8, my);
    ctx.lineTo(mx - 4.5, my);
    ctx.moveTo(mx + 4.5, my);
    ctx.lineTo(mx + 8, my);
    ctx.moveTo(mx, my - 8);
    ctx.lineTo(mx, my - 4.5);
    ctx.moveTo(mx, my + 4.5);
    ctx.lineTo(mx, my + 8);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawMeleeCritFloatingText(
  ctx: CanvasRenderingContext2D,
  ft: FloatingText,
  sx: number,
  sy: number,
  progress: number
) {
  const age = 1 - progress; // 0 -> 1 over lifetime
  const alpha = progress < 0.28 ? Math.max(0, progress / 0.28) : 1;

  // Elastic punch-in: rapid overshoot 0.55 -> 1.46 -> settle 1.06 -> gentle decay 0.94
  let scale = 1;
  if (age < 0.09) {
    const t = age / 0.09;
    scale = 0.55 + (1.46 - 0.55) * (1 - Math.pow(1 - t, 3));
  } else if (age < 0.24) {
    const t = (age - 0.09) / 0.15;
    scale = 1.46 - (1.46 - 1.06) * (t * (2 - t));
  } else {
    const t = (age - 0.24) / 0.76;
    scale = 1.06 - 0.12 * t;
  }

  const label = `${ft.text}!`;
  const fontSize = ft.size;
  const seed = ft.seed ?? 0;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ft.angle ?? 0);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  // 1. Dark crimson ink backing ribbon & soft radial flare for razor-sharp contrast
  const auraAlpha = Math.max(0, 1 - age * 1.15);
  if (auraAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = alpha * auraAlpha;
    const rg = ctx.createRadialGradient(0, 1, 2, 0, 1, 34);
    rg.addColorStop(0, 'rgba(185, 28, 28, 0.56)');
    rg.addColorStop(0.5, 'rgba(88, 12, 22, 0.34)');
    rg.addColorStop(1, 'rgba(11, 10, 13, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(0, 1, 34, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle horizontal forged gold slash hairline behind the number
    const lineHalf = 22 + age * 14;
    const lg = ctx.createLinearGradient(-lineHalf, 0, lineHalf, 0);
    lg.addColorStop(0, 'rgba(253, 224, 71, 0)');
    lg.addColorStop(0.32, 'rgba(220, 38, 38, 0.75)');
    lg.addColorStop(0.5, 'rgba(255, 243, 176, 0.95)');
    lg.addColorStop(0.68, 'rgba(220, 38, 38, 0.75)');
    lg.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.strokeStyle = lg;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-lineHalf, 0);
    ctx.lineTo(lineHalf, 0);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Brief opening golden diamond star-flash (first ~18% of lifetime)
  if (age < 0.18) {
    const ftFlash = 1 - age / 0.18;
    const r = 10 + (1 - ftFlash) * 18;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ftFlash * 0.85;
    ctx.fillStyle = '#FFE45E';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.lineTo(r * 0.18, -r * 0.14);
    ctx.lineTo(r * 1.15, 0);
    ctx.lineTo(r * 0.18, r * 0.14);
    ctx.lineTo(0, r * 0.85);
    ctx.lineTo(-r * 0.18, r * 0.14);
    ctx.lineTo(-r * 1.15, 0);
    ctx.lineTo(-r * 0.18, -r * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 3. Deterministic micro blood flecks spraying slightly off the text's lower flanks
  for (let i = 0; i < 4; i++) {
    const spreadAng =
      i === 0
        ? Math.PI * 0.78 + (seed % 0.35)
        : i === 1
          ? Math.PI * 0.22 - (seed % 0.28)
          : i === 2
            ? Math.PI * 0.62 + ((seed * 3) % 0.25)
            : Math.PI * 0.36 - ((seed * 7) % 0.2);
    const dist = (14 + (i % 2) * 6) + age * (14 + (i % 3) * 5);
    const fx = Math.cos(spreadAng) * dist * 1.15;
    const fy = Math.sin(spreadAng) * dist * 0.58 + age * age * 10;
    const fr = Math.max(0.8, (2.2 - (i % 2) * 0.65) * (1 - age * 0.45));
    ctx.save();
    ctx.globalAlpha = alpha * Math.max(0, 1 - age * 1.1);
    ctx.fillStyle = i % 2 === 0 ? '#E11D48' : '#991B1B';
    ctx.strokeStyle = '#0B0A0D';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 4. Tiny antique-gold serif "暴击" crown tag hovering above the number
  const tagAlpha = Math.max(0, 1 - age * 1.15);
  if (tagAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = alpha * tagAlpha;
    ctx.font = '800 8.5px "Noto Serif SC", serif';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#0B0A0D';
    ctx.strokeText('暴击', 0, -fontSize * 0.74);
    ctx.fillStyle = '#FFE45E';
    ctx.fillText('暴击', 0, -fontSize * 0.74);
    ctx.restore();
  }

  // 5. Main number: heavy dark ink shadow -> thick outer ink stroke -> forged gold rim -> crimson-gold gradient fill
  ctx.font = `900 ${fontSize}px "JetBrains Mono", "Noto Serif SC", monospace`;

  // Hard offset ink shadow
  ctx.fillStyle = 'rgba(11, 10, 13, 0.85)';
  ctx.fillText(label, 1.8, 2.4);

  // Heavy outer hand-drawn black-ink border
  ctx.lineWidth = 6.2;
  ctx.strokeStyle = '#0B0A0D';
  ctx.strokeText(label, 0, 0);

  // Fine inner antique-gold metallic rim
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = age < 0.14 ? '#FFFBEB' : '#B45309';
  ctx.strokeText(label, 0, 0);

  // Molten gold top -> amber -> deep arterial crimson bottom gradient
  const tg = ctx.createLinearGradient(0, -fontSize * 0.56, 0, fontSize * 0.5);
  if (age < 0.12) {
    tg.addColorStop(0, '#FFFDF0');
    tg.addColorStop(0.5, '#FFE45E');
    tg.addColorStop(1, '#F97316');
  } else {
    tg.addColorStop(0, '#FFF3B0');
    tg.addColorStop(0.32, '#FDE047');
    tg.addColorStop(0.6, '#E11D48');
    tg.addColorStop(1, '#7F1D1D');
  }
  ctx.fillStyle = tg;
  ctx.fillText(label, 0, 0);

  ctx.restore();
}

function drawFloorTorchPools(ctx: CanvasRenderingContext2D, engine: GameEngine, isCrypt: boolean) {
  ctx.save();
  for (const t of engine.torches) {
    const flicker = Math.sin(engine.time * 11 + t.phase) * 2.5;

    // Warm floor bounce pool
    const poolR = 54 + flicker;
    const pool = ctx.createRadialGradient(t.x, t.y + 18, 2, t.x, t.y + 18, poolR);
    if (isCrypt) {
      pool.addColorStop(0, 'rgba(168, 85, 247, 0.14)');
      pool.addColorStop(0.5, 'rgba(234, 88, 12, 0.08)');
      pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      pool.addColorStop(0, 'rgba(245, 158, 11, 0.18)');
      pool.addColorStop(0.5, 'rgba(234, 88, 12, 0.08)');
      pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(t.x, t.y + 18, poolR, poolR * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wrought Iron Sconce
    ctx.fillStyle = '#27272a';
    ctx.fillRect(t.x - 2, t.y - 2, 4, 9);
    ctx.fillStyle = '#52525b';
    ctx.fillRect(t.x - 3.5, t.y - 3, 7, 2.5);

    // Multi-layered Flame
    ctx.fillStyle = isCrypt ? '#a855f7' : '#ea580c';
    ctx.beginPath();
    ctx.moveTo(t.x - 3.5, t.y - 2);
    ctx.quadraticCurveTo(t.x, t.y - 12 + flicker * 0.35, t.x + 3.5, t.y - 2);
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(t.x - 1.8, t.y - 2);
    ctx.quadraticCurveTo(t.x, t.y - 8 + flicker * 0.25, t.x + 1.8, t.y - 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRoomFeatures(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const def = DUNGEON_ROOMS[engine.roomIndex];
  const cx = LOGICAL_WIDTH / 2;

  if (engine.screen === 'TITLE_MENU' || def?.type === 'altar') {
    const ay = 145;
    ctx.save();

    // Stone Dais shadow & stepped 3/4 plinth
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, ay + 10, 62, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    const daisGrad = ctx.createRadialGradient(cx, ay, 8, cx, ay + 6, 58);
    daisGrad.addColorStop(0, '#383044');
    daisGrad.addColorStop(1, '#1d1924');
    ctx.fillStyle = daisGrad;
    ctx.beginPath();
    ctx.ellipse(cx, ay + 6, 58, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = engine.altarUsed ? '#3f3f46' : 'rgba(217, 119, 6, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Three Glowing Monolith Runes with HD-2D Light Halos
    const pillars = [
      { ox: -34, oy: -4, color: '#eab308' },
      { ox: 0, oy: -11, color: '#f59e0b' },
      { ox: 34, oy: -4, color: '#ef4444' },
    ];
    for (const m of pillars) {
      const mx = cx + m.ox;
      const my = ay + m.oy;
      const pulse = 0.65 + 0.35 * Math.sin(engine.time * 3 + m.ox);

      // Obelisk cast shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(mx + 4, my + 4, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Obelisk body
      const obGrad = ctx.createLinearGradient(mx - 7, my - 24, mx + 7, my);
      obGrad.addColorStop(0, '#322c3d');
      obGrad.addColorStop(1, '#16131c');
      ctx.fillStyle = obGrad;
      ctx.fillRect(mx - 7, my - 24, 14, 26);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 0.75;
      ctx.strokeRect(mx - 7, my - 24, 14, 26);

      if (!engine.altarUsed) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const rg = ctx.createRadialGradient(mx, my - 11, 1, mx, my - 11, 22);
        rg.addColorStop(0, hexToRgba(m.color, 0.55 * pulse));
        rg.addColorStop(1, hexToRgba(m.color, 0));
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(mx, my - 11, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = m.color;
        ctx.globalAlpha = pulse;
        ctx.fillRect(mx - 2.5, my - 17, 5, 12);
        ctx.fillStyle = '#fefce8';
        ctx.fillRect(mx - 1, my - 15, 2, 8);
        ctx.globalAlpha = 1;
      }
    }

    if (engine.screen === 'PLAYING' && !engine.altarUsed) {
      const pulseRing = 0.55 + 0.45 * Math.sin(engine.time * 4);
      const dist = Math.hypot(engine.player.x - cx, engine.player.y - ay);
      // Guiding beacon ring around the Three Sources altar so beginners never miss it
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${(0.35 + pulseRing * 0.4).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(cx, ay + 4, 58 + pulseRing * 5, 25 + pulseRing * 2.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const promptText = dist < 165 ? '按 [F] 感应三源祭坛' : '靠近并按 [F] 感应三源祭坛';
      drawInteractPrompt(ctx, cx, ay - 40 + Math.sin(engine.time * 4.5) * 2.5, promptText, dist < 165);
    }
    ctx.restore();
  }

  // Rest Campfire Shrine
  if (def?.type === 'rest') {
    const ry = 155;
    ctx.save();
    ctx.fillStyle = '#25202d';
    ctx.beginPath();
    ctx.ellipse(cx, ry + 4, 34, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#451a03';
    ctx.fillRect(cx - 10, ry, 20, 4);
    ctx.fillRect(cx - 3, ry - 4, 6, 10);

    if (!engine.restUsed) {
      const flick = Math.sin(engine.time * 14) * 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(cx, ry - 4, 2, cx, ry - 4, 52);
      fg.addColorStop(0, 'rgba(249, 115, 22, 0.35)');
      fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(cx, ry - 4, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(cx - 7, ry + 2);
      ctx.quadraticCurveTo(cx, ry - 20 + flick, cx + 7, ry + 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(cx - 3, ry + 2);
      ctx.quadraticCurveTo(cx, ry - 12 + flick * 0.6, cx + 3, ry + 2);
      ctx.fill();

      const dist = Math.hypot(engine.player.x - cx, engine.player.y - ry);
      if (dist < 135) {
        drawInteractPrompt(ctx, cx, ry - 30 + Math.sin(engine.time * 4.5) * 1.5, '按 [F] 营火整备', true);
      }
    }
    ctx.restore();
  }

  // Northern Archway Portal
  if (engine.screen === 'PLAYING' && engine.roomIndex < DUNGEON_ROOMS.length - 1) {
    const px = cx;
    const py = ARENA_BOUNDS.top;
    ctx.save();
    ctx.fillStyle = '#070609';
    ctx.beginPath();
    ctx.arc(px, py - 14, 20, Math.PI, 0);
    ctx.lineTo(px + 20, py);
    ctx.lineTo(px - 20, py);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = engine.portalOpen ? '#f59e0b' : '#3f3f46';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (engine.portalOpen) {
      const glow = 0.55 + 0.35 * Math.sin(engine.time * 4.5);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pg = ctx.createRadialGradient(px, py - 10, 2, px, py - 10, 38);
      pg.addColorStop(0, `rgba(251, 191, 36, ${glow})`);
      pg.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py - 10, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawInteractPrompt(ctx, px, py + 14, '向前进入下一室');
    }
    ctx.restore();
  }
}

function drawInteractPrompt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  highlight = false
) {
  ctx.save();
  ctx.font = `${highlight ? '700 11.5px' : '600 10.5px'} "Noto Serif SC", sans-serif`;
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 20;
  const h = highlight ? 20 : 18;
  if (highlight) {
    ctx.shadowColor = 'rgba(245, 158, 11, 0.65)';
    ctx.shadowBlur = 10;
  }
  ctx.fillStyle = highlight ? 'rgba(24, 17, 12, 0.96)' : 'rgba(12, 10, 16, 0.9)';
  ctx.fillRect(x - w / 2, y - h + 6, w, h);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = highlight ? '#fde047' : '#d97706';
  ctx.lineWidth = highlight ? 1.6 : 1.1;
  ctx.strokeRect(x - w / 2, y - h + 6, w, h);
  ctx.fillStyle = highlight ? '#fef9c3' : '#fef3c7';
  ctx.fillText(text, x, y + 1.5);
  ctx.restore();
}

function drawPillar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, isCrypt: boolean) {
  ctx.save();
  // Oblique cast shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.ellipse(x + 6, y + 6, r + 5, r * 0.62, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // 3/4 Column shaft with cylindrical gradient
  const colGrad = ctx.createLinearGradient(x - r, y, x + r, y);
  colGrad.addColorStop(0, isCrypt ? '#434766' : '#4a4054');
  colGrad.addColorStop(0.45, isCrypt ? '#2b2e45' : '#322b3a');
  colGrad.addColorStop(1, isCrypt ? '#161724' : '#19151e');
  ctx.fillStyle = colGrad;
  ctx.fillRect(x - r + 2, y - 30, (r - 2) * 2, 32);

  // Carved stone base plinth
  ctx.fillStyle = isCrypt ? '#222436' : '#28222e';
  ctx.fillRect(x - r, y - 3, r * 2, 6);
  // Top capital
  ctx.fillStyle = isCrypt ? '#3b3f5c' : '#43394d';
  ctx.fillRect(x - r, y - 34, r * 2, 7);
  ctx.strokeStyle = 'rgba(255, 240, 220, 0.14)';
  ctx.lineWidth = 0.75;
  ctx.strokeRect(x - r, y - 34, r * 2, 7);
  ctx.restore();
}

function drawTelegraph(ctx: CanvasRenderingContext2D, t: TelegraphZone, time: number) {
  ctx.save();
  const dangerColor = '#FF1E42';
  const fillAlpha = 0.18 + t.progress * 0.28;
  const strokeAlpha = 0.78 + t.progress * 0.22;
  const lateFlash = t.progress > 0.7 && Math.sin(time * 30) > 0;

  if (t.kind === 'circle') {
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(dangerColor, fillAlpha);
    ctx.fill();
    ctx.lineWidth = lateFlash ? 2.6 : 1.9;
    ctx.strokeStyle = lateFlash ? '#fef08a' : hexToRgba(t.color, strokeAlpha);
    ctx.stroke();

    // High-contrast dashed outer warning rim for heavy slams
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = lateFlash ? '#ffffff' : 'rgba(254, 240, 138, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(t.x, t.y, Math.max(2, t.radius * t.progress), 0, Math.PI * 2);
    ctx.fillStyle = lateFlash ? 'rgba(254, 240, 138, 0.34)' : hexToRgba(dangerColor, 0.3);
    ctx.fill();
  } else if (t.kind === 'cone') {
    const half = (((t.arcDeg ?? 90) * Math.PI) / 180) / 2;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.arc(t.x, t.y, t.radius, t.angle - half, t.angle + half);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(dangerColor, fillAlpha);
    ctx.fill();
    ctx.lineWidth = lateFlash ? 2.2 : 1.8;
    ctx.strokeStyle = lateFlash ? '#fef08a' : hexToRgba(dangerColor, strokeAlpha);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.arc(t.x, t.y, t.radius * t.progress, t.angle - half, t.angle + half);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(dangerColor, 0.32);
    ctx.fill();
  } else if (t.kind === 'line') {
    const len = t.length ?? 140;
    const w = t.width ?? 16;
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);
    ctx.fillStyle = hexToRgba(dangerColor, fillAlpha * 0.85);
    ctx.fillRect(0, -w / 2, len, w);
    ctx.strokeStyle = lateFlash ? '#fef9c3' : hexToRgba(dangerColor, strokeAlpha);
    ctx.lineWidth = lateFlash ? 2.0 : 1.6;
    ctx.strokeRect(0, -w / 2, len, w);

    ctx.fillStyle = hexToRgba(dangerColor, 0.42);
    ctx.fillRect(0, -w / 2, len * t.progress, w);

    // High-contrast center laser sightline for ranged bow/hook lock-on
    ctx.save();
    ctx.strokeStyle = lateFlash ? '#ffffff' : t.progress > 0.55 ? '#fef08a' : 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = lateFlash ? 2.2 : 1.3;
    if (t.progress < 0.6) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.restore();

    // Bright arrowhead glint flash when locked & about to fire
    if (t.progress > 0.4) {
      const starR = lateFlash ? 8 : 4 + t.progress * 3;
      ctx.fillStyle = lateFlash ? '#ffffff' : '#fef08a';
      ctx.beginPath();
      ctx.moveTo(10, -starR);
      ctx.lineTo(12, -2);
      ctx.lineTo(10 + starR, 0);
      ctx.lineTo(12, 2);
      ctx.lineTo(10, starR);
      ctx.lineTo(8, 2);
      ctx.lineTo(10 - starR, 0);
      ctx.lineTo(8, -2);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPlayerSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  form: PowerForm,
  facing: number,
  actionState: string,
  swingProg: number,
  wolfEnhanced: boolean,
  sacredJudgment: boolean,
  comboStep: number,
  hitFlash: boolean,
  walkCycle = 0,
  animTime = 0,
  pactDebt = false,
  invuln = false,
  isMoving = false,
  isHeavy = false,
  moveAngle = facing
) {
  ctx.save();
  // Snap to nearest physical backing pixel (RENDER_SCALE = 2) to eliminate sub-pixel outline shimmer
  const drawX = Math.round(x * 2) / 2;
  const drawY = Math.round(y * 2) / 2;
  ctx.translate(drawX, drawY);

  // Soft HD-2D Oblique Ground Shadow with 2px #0B0A0D inked contour
  ctx.fillStyle = actionState === 'dead' ? 'rgba(0, 0, 0, 0.58)' : 'rgba(0, 0, 0, 0.52)';
  ctx.strokeStyle = '#0B0A0D';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(
    2,
    actionState === 'dead' ? 10 : 9,
    actionState === 'dead' ? 16 : form === 'wolf' ? 15 : 12,
    actionState === 'dead' ? 6.5 : 5.5,
    0.1,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.stroke();

  // Form Aura Rings (hidden once defeated)
  if (actionState !== 'dead') {
    if (form === 'wolf' && wolfEnhanced) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 6, 18, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (form === 'sacred' && sacredJudgment) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 6, 17, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (form === 'demon' && pactDebt) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.82)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 6, 16, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (invuln && actionState === 'dodge') {
    ctx.globalAlpha = 0.7;
  }

  const flipX = Math.cos(facing) < 0 ? -1 : 1;
  const bob =
    form === 'wolf'
      ? actionState === 'idle'
        ? Math.sin(walkCycle) * 1.4 + Math.sin(animTime * 3) * 0.4
        : 0
      : actionState === 'idle' && !isMoving
        ? Math.sin(animTime * 3) * 0.35
        : 0;

  if (hitFlash) {
    ctx.filter = 'brightness(2.8)';
  }

  if (form === 'wolf') {
    // ART-03 Wolf King HD-2D Beast Transformation
    const stride = isMoving ? Math.sin(walkCycle) * 2.5 : 0;
    const crouchY = actionState === 'windup' ? 2.5 : actionState === 'active' ? -1.5 : 0;
    ctx.save();
    ctx.scale(flipX, 1);

    // Sweeping shadowy wolf tail
    ctx.fillStyle = '#181920';
    ctx.beginPath();
    ctx.moveTo(-7, -2 + bob + crouchY);
    ctx.quadraticCurveTo(-18, -7 + bob + Math.sin(animTime * 6) * 2, -16, 4 + bob);
    ctx.lineTo(-8, 3 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Articulated digitigrade hind legs
    ctx.fillStyle = '#16171d';
    ctx.fillRect(-7.5 - stride * 0.6, 0, 5.5, 9);
    ctx.fillRect(2 + stride * 0.6, 0, 5.5, 9);
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(-7.5 - stride * 0.6, 7.5, 5.5, 2);
    ctx.fillRect(2 + stride * 0.6, 7.5, 5.5, 2);

    // Tattered crimson battle waistcloth
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(-7, -2 + bob + crouchY);
    ctx.lineTo(7, -2 + bob + crouchY);
    ctx.lineTo(8, 5 + bob + crouchY);
    ctx.lineTo(2, 3 + bob + crouchY);
    ctx.lineTo(-1, 6 + bob + crouchY);
    ctx.lineTo(-7, 4 + bob + crouchY);
    ctx.closePath();
    ctx.fill();

    // Shaded ash-black fur torso & jagged shoulder mane
    const furGrad = ctx.createLinearGradient(0, -18 + bob + crouchY, 0, 1 + bob + crouchY);
    furGrad.addColorStop(0, '#3f4252');
    furGrad.addColorStop(0.55, '#242632');
    furGrad.addColorStop(1, '#121319');
    ctx.fillStyle = furGrad;
    ctx.beginPath();
    ctx.moveTo(-12, -14 + bob + crouchY);
    ctx.lineTo(-6, -18 + bob + crouchY);
    ctx.lineTo(6, -18 + bob + crouchY);
    ctx.lineTo(12, -13 + bob + crouchY);
    ctx.lineTo(9, 0 + bob + crouchY);
    ctx.lineTo(-9, 0 + bob + crouchY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Fur chest highlight tufts
    ctx.fillStyle = '#64697d';
    ctx.beginPath();
    ctx.moveTo(-4, -12 + bob + crouchY);
    ctx.lineTo(0, -5 + bob + crouchY);
    ctx.lineTo(5, -12 + bob + crouchY);
    ctx.lineTo(1, -14 + bob + crouchY);
    ctx.closePath();
    ctx.fill();

    // Antique cracked iron & tarnished gold shoulder pauldron
    ctx.fillStyle = '#52525b';
    ctx.beginPath();
    ctx.moveTo(-13, -15 + bob + crouchY);
    ctx.lineTo(-5, -18 + bob + crouchY);
    ctx.lineTo(-4, -10 + bob + crouchY);
    ctx.lineTo(-12, -9 + bob + crouchY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Wolf Head, Pointed Ears, Snout, Fangs & Glowing Amber Eyes
    ctx.fillStyle = '#272935';
    ctx.beginPath();
    ctx.moveTo(-6, -26 + bob + crouchY);
    ctx.lineTo(5, -26 + bob + crouchY);
    ctx.lineTo(12, -20 + bob + crouchY);
    ctx.lineTo(12, -15 + bob + crouchY);
    ctx.lineTo(-6, -15 + bob + crouchY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.stroke();

    // Pointed wolf ears
    ctx.fillStyle = '#181922';
    ctx.beginPath();
    ctx.moveTo(-5, -25 + bob + crouchY);
    ctx.lineTo(-6, -32 + bob + crouchY);
    ctx.lineTo(-1, -26 + bob + crouchY);
    ctx.moveTo(1, -25 + bob + crouchY);
    ctx.lineTo(2, -32 + bob + crouchY);
    ctx.lineTo(5, -25 + bob + crouchY);
    ctx.fill();

    // Glowing eye & exposed fangs
    ctx.fillStyle = wolfEnhanced ? '#fef08a' : '#f59e0b';
    ctx.fillRect(3.5, -23 + bob + crouchY, 4, 2.2);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(7, -15.5 + bob + crouchY);
    ctx.lineTo(8.5, -12.5 + bob + crouchY);
    ctx.lineTo(10, -15.5 + bob + crouchY);
    ctx.fill();
    ctx.restore();

    // Articulated Giant Left & Right Claws animated toward aim angle
    const clawOffset =
      actionState === 'windup'
        ? -0.78
        : actionState === 'active'
          ? (comboStep === 2 ? -1.15 : 1.15) * (0.2 + swingProg * 1.45)
          : 0.25;
    const drawClaw = (sideSign: number, angleOffset: number) => {
      ctx.save();
      ctx.rotate(facing + angleOffset);
      ctx.fillStyle = '#272833';
      ctx.fillRect(6, sideSign * 6 - 3.5, 11, 7);
      ctx.strokeStyle = '#09080b';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(6, sideSign * 6 - 3.5, 11, 7);

      const bladeCol = wolfEnhanced ? '#fde047' : '#e2e8f0';
      ctx.fillStyle = bladeCol;
      for (const oy of [-2.8, -0.3, 2.2]) {
        ctx.beginPath();
        ctx.moveTo(16, sideSign * 6 + oy);
        ctx.lineTo(25, sideSign * 6 + oy + 0.6);
        ctx.lineTo(16, sideSign * 6 + oy + 1.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    if (actionState === 'active' && comboStep === 3) {
      drawClaw(-1, -0.45 + swingProg * 0.95);
      drawClaw(1, 0.45 - swingProg * 0.95);
    } else if (actionState === 'active' && comboStep === 2) {
      drawClaw(-1, -clawOffset);
      drawClaw(1, 0.35);
    } else {
      drawClaw(1, clawOffset);
      drawClaw(-1, -0.35);
    }
  } else {
    // 8-Way Multi-Directional HD-2D Protagonist Sprite Mapping
    // Decouple running/dodge locomotion direction (moveAngle) from mouse aim (facing) so the hero never moonwalks.
    const isRunning = isMoving && actionState === 'idle';
    const isDodging = actionState === 'dodge';
    const locoAngle = isDodging ? facing : moveAngle;
    const activeAngle = isRunning || isDodging ? locoAngle : facing;

    // Exact 8 equal 45-degree compass sectors: 0=E, 1=SE, 2=S, 3=SW, 4=W, 5=NW, 6=N, 7=NE
    const octant = ((Math.round(activeAngle / (Math.PI / 4)) % 8) + 8) % 8;
    const cosF = Math.cos(facing);

    // Authentic 8-way 17-frame death collapse spritesheet (rows ordered S, SE, E, NE, N, NW, W, SW)
    if (actionState === 'dead') {
      const DEATH_ROW_BY_OCTANT: Record<number, number> = {
        0: 2, // East
        1: 1, // South-East
        2: 0, // South
        3: 7, // South-West
        4: 6, // West
        5: 5, // North-West
        6: 4, // North
        7: 3, // North-East
      };
      const deathRow = DEATH_ROW_BY_OCTANT[octant];
      const collapseProg = Math.min(1, swingProg / 0.72); // Collapse in ~1.19s, hold final resting frame
      const deathFrame = Math.min(DEATH_COLS - 1, Math.floor(collapseProg * DEATH_COLS));
      const deathImg = spriteBank.getDeathSprite(deathRow, deathFrame);
      if (deathImg) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const drawSize = 60;
        const drawTop = Math.round((-drawSize * 0.72) * 2) / 2;
        ctx.drawImage(deathImg, -drawSize / 2, drawTop, drawSize, drawSize);
        ctx.restore();
        ctx.restore();
        return;
      }
    }

    let poseDir: HeroPoseDir = 'front';
    let frameIdx = 0;
    let spriteFlipX = 1;

    if (isDodging) {
      const dodgeMap: Record<number, { dir: HeroPoseDir; frame: number }> = {
        0: { dir: 'run_side', frame: 0 },
        1: { dir: 'run_front_right', frame: 5 },
        2: { dir: 'run_front', frame: 1 },
        3: { dir: 'run_front_left', frame: 4 },
        4: { dir: 'run_side_left', frame: 2 },
        5: { dir: 'run_back_left', frame: 4 },
        6: { dir: 'run_back', frame: 1 },
        7: { dir: 'run_back_right', frame: 6 },
      };
      const picked = dodgeMap[octant];
      poseDir = picked.dir;
      frameIdx = picked.frame;
      spriteFlipX = 1;
    } else if (isRunning) {
      const runMap: Record<number, HeroPoseDir> = {
        0: 'run_side',
        1: 'run_front_right',
        2: 'run_front',
        3: 'run_front_left',
        4: 'run_side_left',
        5: 'run_back_left',
        6: 'run_back',
        7: 'run_back_right',
      };
      poseDir = runMap[octant];
      spriteFlipX = 1; // All 8 compass directions have dedicated unflipped sprites — never flip mid-stride
      frameIdx = ((Math.floor(walkCycle) % 8) + 8) % 8;
    } else if (octant === 7) {
      // North-East (Back-Right) idle & combat
      poseDir = 'back_right';
      spriteFlipX = 1;
      if (actionState === 'windup') {
        frameIdx = comboStep === 2 ? 6 : 2;
      } else if (actionState === 'active') {
        frameIdx = comboStep === 2 ? (swingProg < 0.55 ? 7 : 4) : swingProg < 0.62 ? 3 : 4;
      } else if (actionState === 'recovery') {
        frameIdx = swingProg < 0.5 ? 4 : 5;
      } else {
        frameIdx = 0;
      }
    } else if (octant === 5) {
      // North-West (Back-Left) idle & combat
      poseDir = 'back_left';
      spriteFlipX = 1;
      if (actionState === 'windup') {
        frameIdx = 2;
      } else if (actionState === 'active') {
        frameIdx = swingProg < 0.55 ? 3 : 4;
      } else if (actionState === 'recovery') {
        frameIdx = swingProg < 0.55 ? 5 : 6;
      } else {
        frameIdx = 0;
      }
    } else if (octant === 6) {
      // Pure North (Back-Center) idle & combat
      poseDir = 'back';
      spriteFlipX = cosF < 0 ? -1 : 1;
      if (actionState === 'windup') {
        frameIdx = 5;
      } else if (actionState === 'active') {
        frameIdx = swingProg < 0.34 ? 1 : swingProg < 0.7 ? 2 : 3;
      } else if (actionState === 'recovery') {
        frameIdx = swingProg < 0.5 ? 4 : 6;
      } else {
        frameIdx = 0;
      }
    } else if (octant === 4) {
      // Pure West (Side-Left) idle & combat
      poseDir = 'side_left';
      spriteFlipX = 1;
      if (actionState === 'windup') {
        frameIdx = swingProg < 0.5 ? 3 : 4;
      } else if (actionState === 'active') {
        if (comboStep === 2) {
          frameIdx = swingProg < 0.65 ? 14 : 15;
        } else {
          frameIdx = swingProg < 0.45 ? 5 : swingProg < 0.78 ? 6 : 7;
        }
      } else if (actionState === 'recovery') {
        if (comboStep === 2) {
          frameIdx = swingProg < 0.5 ? 15 : 16;
        } else {
          frameIdx = swingProg < 0.35 ? 8 : swingProg < 0.7 ? 9 : 10;
        }
      } else {
        frameIdx = comboStep > 0 ? 13 : 11;
      }
    } else if (octant === 0) {
      // Pure East (Side-Right) idle & combat
      if (
        (actionState === 'windup' || actionState === 'active' || actionState === 'recovery') &&
        comboStep !== 2
      ) {
        poseDir = 'side';
        spriteFlipX = 1;
        frameIdx = actionState === 'windup' ? 0 : actionState === 'active' ? 1 : 2;
      } else {
        poseDir = 'side_left';
        spriteFlipX = -1;
        if (actionState === 'windup') {
          frameIdx = swingProg < 0.5 ? 3 : 4;
        } else if (actionState === 'active') {
          frameIdx = swingProg < 0.45 ? 5 : swingProg < 0.78 ? 6 : 7;
        } else if (actionState === 'recovery') {
          frameIdx = swingProg < 0.35 ? 8 : swingProg < 0.7 ? 9 : 10;
        } else {
          frameIdx = comboStep > 0 ? 13 : 11;
        }
      }
    } else if (
      (actionState === 'windup' || actionState === 'active' || actionState === 'recovery') &&
      comboStep !== 3 &&
      !isHeavy
    ) {
      // Front & Diagonal-Front (SE/S/SW) L1/L2 Cyan-White Crescent Slash sequence
      poseDir = 'front_slash';
      spriteFlipX = cosF >= 0.12 ? -1 : 1;
      if (actionState === 'windup') {
        frameIdx = swingProg < 0.5 ? 0 : 1;
      } else if (actionState === 'active') {
        frameIdx = swingProg < 0.42 ? 2 : swingProg < 0.78 ? 3 : 4;
      } else {
        frameIdx = swingProg < 0.35 ? 5 : swingProg < 0.7 ? 6 : 7;
      }
    } else {
      // Front & Diagonal-Front (SE/S/SW) idle, heavy, and L3 finisher
      poseDir = 'front';
      spriteFlipX = cosF < 0 ? -1 : 1;
      if (actionState === 'windup') {
        frameIdx = 4;
      } else if (actionState === 'active') {
        frameIdx = swingProg < 0.65 ? 3 : 5;
      } else if (actionState === 'recovery') {
        frameIdx = swingProg < 0.5 ? 6 : 7;
      } else {
        frameIdx = cosF < -0.28 ? 7 : 0;
      }
    }

    const spriteImg = spriteBank.getHeroSprite(poseDir, frameIdx);

    // Subtle HD-2D Form Rim Glow & Ground Facing Tick
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const auraColor =
      form === 'sacred'
        ? 'rgba(250, 204, 21, 0.28)'
        : form === 'demon'
          ? 'rgba(239, 68, 68, 0.28)'
          : 'rgba(245, 158, 11, 0.11)';
    const ag = ctx.createRadialGradient(0, -10 + bob, 2, 0, -10 + bob, 25);
    ag.addColorStop(0, auraColor);
    ag.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, -10 + bob, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (form === 'sacred') {
      ctx.strokeStyle = sacredJudgment ? '#fef08a' : 'rgba(250, 204, 21, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -22 + bob, 11, 0, Math.PI * 2);
      ctx.stroke();
    } else if (form === 'demon') {
      ctx.strokeStyle = pactDebt ? 'rgba(239, 68, 68, 0.95)' : 'rgba(220, 38, 38, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -10 + bob, 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (spriteImg) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.scale(spriteFlipX, 1);
      if (isDodging) {
        // Lean slightly in dash direction horizontally
        const leanSign = octant === 4 || octant === 3 || octant === 5 ? -1 : 1;
        ctx.rotate(0.11 * leanSign);
      }
      const drawSize = 60;
      const drawTop = Math.round((-drawSize * 0.72 + bob) * 2) / 2;
      ctx.drawImage(spriteImg, -drawSize / 2, drawTop, drawSize, drawSize);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, reduceFlash: boolean) {
  ctx.save();
  ctx.translate(e.x, e.y);

  // Oblique HD-2D Cast Shadow with 2px #0B0A0D inked contour
  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.strokeStyle = '#0B0A0D';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(2, e.radius * 0.68, e.radius * 1.12, e.radius * 0.48, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mutated Demon Elite pulsating ground sigil
  if (e.isElite && e.name.startsWith('魔化·')) {
    const pulse = 0.5 + 0.5 * Math.sin(e.animTime * 8);
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.42 + pulse * 0.35})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, e.radius * 0.58, e.radius * (1.2 + pulse * 0.14), e.radius * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const flipX = Math.cos(e.facing) < 0 ? -1 : 1;
  const sq = Math.max(0, Math.min(1, e.squash / 0.1));
  const elastic = sq > 0 ? sq * Math.cos((1 - sq) * Math.PI * 1.15) : 0;
  const squashX = 1 + 0.25 * elastic;
  const squashY = 1 - 0.25 * elastic;
  const windupProg =
    e.state === 'windup' && e.stateDuration > 0 ? Math.max(0, 1 - e.stateTimer / e.stateDuration) : 0;
  const bob =
    e.state === 'stagger'
      ? Math.sin(e.animTime * 22) * 1.4
      : e.state === 'recovery'
        ? 2.2
        : Math.sin(e.animTime * 4.5) * 1.1;

  if (e.bossStealth) {
    ctx.globalAlpha = 0.18;
  } else if (e.hitFlash > 0 && !reduceFlash) {
    ctx.filter = 'brightness(8) contrast(0.35)';
  }

  // BossFallenCaptain active Chain Hook line (drawn in world-offset coords before flipX)
  if (e.kind === 'boss_paladin' && e.bossChainTimer && e.bossChainTimer > 0 && typeof e.bossChainEndX === 'number' && typeof e.bossChainEndY === 'number') {
    const lx = e.bossChainEndX - e.x;
    const ly = e.bossChainEndY - e.y;
    ctx.save();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(lx, ly - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(lx, ly - 6, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // BossFallenCaptain Soul Devour dark-crimson vortex
  if (e.kind === 'boss_paladin' && e.bossPulling) {
    const pulse = 0.5 + 0.5 * Math.sin(e.animTime * 18);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(244, 63, 94, ${(0.55 + pulse * 0.4).toFixed(3)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 2, 34 + pulse * 10, 20 + pulse * 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(192, 132, 252, ${(0.5 + pulse * 0.3).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, 2, 58 - pulse * 12, 34 - pulse * 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.scale(flipX * squashX, squashY);

  const armAngle =
    e.state === 'windup'
      ? -1.1 - windupProg * 0.45
      : e.state === 'attack'
        ? 1.05
        : e.state === 'recovery'
          ? 0.65
          : -0.15 + Math.sin(e.animTime * 4) * 0.1;

  if (e.kind === 'skeleton') {
    // Tattered crypt cape
    ctx.fillStyle = e.isElite ? '#451a03' : '#1f1b24';
    ctx.beginPath();
    ctx.moveTo(-6, -12 + bob);
    ctx.lineTo(-10, 6 + bob);
    ctx.lineTo(-2, 4 + bob);
    ctx.closePath();
    ctx.fill();

    // Bone legs
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(-4.5, 0, 3, 8);
    ctx.fillRect(1.5, 0, 3, 8);

    // Ribcage armor & corroded cuirass
    ctx.fillStyle = e.isElite ? '#b45309' : '#44403c';
    ctx.beginPath();
    ctx.moveTo(-6, -12 + bob);
    ctx.lineTo(6, -12 + bob);
    ctx.lineTo(5, 0 + bob);
    ctx.lineTo(-5, 0 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Exposed ribs / gold trim
    ctx.fillStyle = e.isElite ? '#fde68a' : '#d6d3d1';
    ctx.fillRect(-4, -9 + bob, 8, 1.5);
    ctx.fillRect(-3.5, -6 + bob, 7, 1.5);

    // Weathered Bone Skull + Rusted Iron Nasal Helm + Hollow Crimson Eyes (replaces flat white ball)
    ctx.fillStyle = e.isElite ? '#cbb993' : '#9c9282';
    ctx.beginPath();
    ctx.moveTo(-4.8, -14 + bob);
    ctx.lineTo(-5.2, -18.5 + bob);
    ctx.quadraticCurveTo(0, -22 + bob, 5.2, -18.5 + bob);
    ctx.lineTo(4.6, -14 + bob);
    ctx.lineTo(2.8, -12.6 + bob);
    ctx.lineTo(-2.8, -12.6 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Rusted iron kettle/spangenhelm cap & nasal bar
    const helmGrad = ctx.createLinearGradient(-6, -22 + bob, 6, -17 + bob);
    helmGrad.addColorStop(0, e.isElite ? '#d97706' : '#57534e');
    helmGrad.addColorStop(0.55, e.isElite ? '#92400e' : '#3a3633');
    helmGrad.addColorStop(1, '#1c1917');
    ctx.fillStyle = helmGrad;
    ctx.beginPath();
    ctx.moveTo(-6.2, -17.8 + bob);
    ctx.quadraticCurveTo(0, -24 + bob, 6.2, -17.8 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Brow brim & nasal guard
    ctx.fillStyle = e.isElite ? '#f59e0b' : '#44403c';
    ctx.fillRect(-6.5, -18.4 + bob, 13, 1.8);
    ctx.fillRect(0.6, -17.2 + bob, 1.6, 3.6);

    // Shadowed eye sockets with glowing ember pupils
    ctx.fillStyle = '#0f0a0b';
    ctx.fillRect(-2.6, -16.8 + bob, 2.5, 2.2);
    ctx.fillRect(2.1, -16.8 + bob, 2.5, 2.2);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(-1.8, -16.3 + bob, 1.4, 1.3);
    ctx.fillRect(2.6, -16.3 + bob, 1.6, 1.3);

    // Corroded Dark-Iron Buckler Shield with rivets
    ctx.fillStyle = '#262220';
    ctx.beginPath();
    ctx.arc(-6.5, -5.5 + bob, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = e.isElite ? '#d97706' : '#6b6560';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = e.isElite ? '#fbbf24' : '#78716c';
    ctx.fillRect(-7.5, -6.5 + bob, 2, 2);

    // Articulated Rusted Broadsword
    ctx.save();
    ctx.translate(5, -8 + bob);
    ctx.rotate(armAngle);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-1, -1.5, 4, 3);
    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath();
    ctx.moveTo(3, -2);
    ctx.lineTo(15, 0);
    ctx.lineTo(3, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  } else if (e.kind === 'archer') {
    // Flowing hooded demonic cloak
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.moveTo(-7, -14 + bob);
    ctx.lineTo(7, -14 + bob);
    ctx.lineTo(9, 7 + bob);
    ctx.lineTo(0, 5 + bob);
    ctx.lineTo(-9, 7 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Crimson sash & leather chest harness
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-5, -10 + bob, 10, 8);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-5, -6 + bob, 10, 1.5);

    // Hooded cowl + Curved Demon Horns + Glowing Ember Eye
    ctx.fillStyle = '#29070a';
    ctx.beginPath();
    ctx.moveTo(-6, -13 + bob);
    ctx.quadraticCurveTo(0, -25 + bob, 6, -13 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath();
    ctx.moveTo(-3, -21 + bob);
    ctx.lineTo(-6, -26 + bob);
    ctx.lineTo(-1, -22 + bob);
    ctx.moveTo(2, -21 + bob);
    ctx.lineTo(6, -26 + bob);
    ctx.lineTo(4, -20 + bob);
    ctx.fill();

    ctx.fillStyle = '#fb923c';
    ctx.fillRect(1.5, -17 + bob, 2.8, 2);

    // Recurve Bone-Gold Bow + Drawn Energy Arrow on Windup
    ctx.save();
    ctx.translate(6, -8 + bob);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    const pull = e.state === 'windup' ? -4 * windupProg : 0;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(1.5, -9);
    ctx.lineTo(1.5 + pull, 0);
    ctx.lineTo(1.5, 9);
    ctx.stroke();
    if (e.state === 'windup') {
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(1.5 + pull, -1, 11 - pull, 2);
    }
    ctx.restore();
  } else if (e.kind === 'butcher') {
    // Hulking Butcher legs
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(-8, 2, 6, 9);
    ctx.fillRect(2, 2, 6, 9);

    // Broad muscular iron-plated torso
    const bGrad = ctx.createLinearGradient(0, -21 + bob, 0, 5 + bob);
    bGrad.addColorStop(0, '#57534e');
    bGrad.addColorStop(1, '#292524');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.moveTo(-12, -19 + bob);
    ctx.lineTo(12, -19 + bob);
    ctx.lineTo(10, 5 + bob);
    ctx.lineTo(-10, 5 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Blood-soaked leather butcher apron & chain belt
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(-8, -11 + bob, 16, 15);
    ctx.fillStyle = '#71717a';
    ctx.fillRect(-10, -12 + bob, 20, 2.5);

    // Spiked Pauldron
    ctx.fillStyle = '#3f3f46';
    ctx.beginPath();
    ctx.arc(-10, -16 + bob, 5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e4e4e7';
    ctx.beginPath();
    ctx.moveTo(-11, -20 + bob);
    ctx.lineTo(-13, -25 + bob);
    ctx.lineTo(-8, -20 + bob);
    ctx.fill();

    // Executioner Iron Mask & Glowing Yellow Slit Eyes
    ctx.fillStyle = '#27272a';
    ctx.fillRect(-7, -28 + bob, 14, 11);
    ctx.strokeStyle = '#09080b';
    ctx.strokeRect(-7, -28 + bob, 14, 11);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(1, -24 + bob, 4, 2.2);

    // Colossal Notched Meat Cleaver
    ctx.save();
    ctx.translate(9, -12 + bob);
    ctx.rotate(armAngle);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(-2, -2, 6, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(4, -3);
    ctx.lineTo(22, -6);
    ctx.lineTo(22, 6);
    ctx.lineTo(4, 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(15, -4, 5, 8);
    ctx.restore();
  } else if (e.kind === 'priest') {
    const hover = Math.sin(e.animTime * 3.5) * 2;
    // Floating violet occult vestments
    const pGrad = ctx.createLinearGradient(0, -16 + hover, 0, 9 + hover);
    pGrad.addColorStop(0, '#581c87');
    pGrad.addColorStop(1, '#1e0836');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.moveTo(-7, -14 + hover);
    ctx.lineTo(7, -14 + hover);
    ctx.lineTo(10, 9 + hover);
    ctx.lineTo(4, 6 + hover);
    ctx.lineTo(0, 10 + hover);
    ctx.lineTo(-4, 6 + hover);
    ctx.lineTo(-10, 9 + hover);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Golden ritual stole
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-2, -13 + hover, 4, 15);

    // Tall Cultist Hood & Amethyst Eyes
    ctx.fillStyle = '#3b0764';
    ctx.beginPath();
    ctx.moveTo(-6, -13 + hover);
    ctx.lineTo(0, -27 + hover);
    ctx.lineTo(6, -13 + hover);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(1, -19 + hover, 3.2, 2);

    // Bone Staff + Orbiting Abyssal Orb
    ctx.save();
    ctx.translate(8, -10 + hover);
    ctx.rotate(e.state === 'windup' ? -0.35 : 0.1);
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(-1, -14, 2.2, 26);
    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.arc(0, -16, e.state === 'windup' ? 4.8 : 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (e.kind === 'bomber_bug') {
    const isPrimed = e.state === 'windup';
    const swell = isPrimed ? 1 + windupProg * 0.48 : 1;
    const strobe = isPrimed && Math.sin(e.animTime * 42) > 0;
    ctx.save();
    ctx.scale(swell, swell);

    // 6 skittering ember legs
    ctx.strokeStyle = '#29150b';
    ctx.lineWidth = 1.6;
    for (let i = -1; i <= 1; i++) {
      const legWave = Math.sin(e.animTime * 20 + i * 2) * 2.2;
      ctx.beginPath();
      ctx.moveTo(i * 4, -2);
      ctx.lineTo(i * 7 - 2, 5 + legWave);
      ctx.moveTo(i * 4, -6);
      ctx.lineTo(i * 7 - 1, -11 - legWave);
      ctx.stroke();
    }

    // Glowing orange-red scarab abdomen
    const bugGrad = ctx.createRadialGradient(-2, -6, 1, 0, -5, 11);
    bugGrad.addColorStop(0, strobe ? '#ffffff' : '#fef08a');
    bugGrad.addColorStop(0.45, strobe ? '#ef4444' : '#f97316');
    bugGrad.addColorStop(1, '#7c2d12');
    ctx.fillStyle = bugGrad;
    ctx.beginPath();
    ctx.ellipse(-1, -5 + bob * 0.5, 10, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c0b05';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Carapace seam & tiny mandibles
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-3, -6 + bob * 0.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#450a0a';
    ctx.beginPath();
    ctx.moveTo(8, -7);
    ctx.lineTo(13, -9);
    ctx.moveTo(8, -3);
    ctx.lineTo(13, -1);
    ctx.stroke();
    ctx.restore();
  } else if (e.kind === 'iron_shield') {
    const bashing = e.state === 'windup';
    // Heavy steel greaves
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-8, 1, 5.5, 9);
    ctx.fillRect(2.5, 1, 5.5, 9);

    // Bulky dark-iron torso plate
    const plateGrad = ctx.createLinearGradient(0, -22 + bob, 0, 3 + bob);
    plateGrad.addColorStop(0, '#52525b');
    plateGrad.addColorStop(1, '#18181b');
    ctx.fillStyle = plateGrad;
    ctx.fillRect(-10, -21 + bob, 20, 23);
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-10, -21 + bob, 20, 23);

    // Slitted bucket helm
    ctx.fillStyle = '#27272a';
    ctx.fillRect(-6, -31 + bob, 12, 11);
    ctx.strokeRect(-6, -31 + bob, 12, 11);
    ctx.fillStyle = bashing ? '#ef4444' : '#f59e0b';
    ctx.fillRect(-1, -26 + bob, 6, 2);

    // Rear exposed glowing weak-point strap (hinting backstab crit!)
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-11.5, -16 + bob, 2.5, 12);

    // Huge rectangular tower shield mounted on the FRONT (+X)
    ctx.save();
    ctx.translate(bashing ? 12 + windupProg * 3 : 10, -10 + bob);
    ctx.fillStyle = bashing ? '#7f1d1d' : '#3f3f46';
    ctx.fillRect(-3.5, -14, 7.5, 28);
    ctx.strokeStyle = bashing ? '#ef4444' : '#d4d4d8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-3.5, -14, 7.5, 28);
    // Shield rivets
    ctx.fillStyle = bashing ? '#fde047' : '#a1a1aa';
    ctx.fillRect(-1.5, -10, 3.5, 2);
    ctx.fillRect(-1.5, 0, 3.5, 2);
    ctx.fillRect(-1.5, 8, 3.5, 2);
    ctx.restore();
  } else if (e.kind === 'boss_paladin') {
    const p2 = e.phase >= 2;
    // Phase 2 Unfurled Dark Purple Demon Wings!
    if (p2) {
      const flap = Math.sin(e.animTime * 8) * 5;
      ctx.save();
      ctx.fillStyle = 'rgba(88, 28, 135, 0.88)';
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 8, -20 + bob);
        ctx.lineTo(side * 34, -38 + bob + flap);
        ctx.lineTo(side * 42, -16 + bob + flap * 0.6);
        ctx.lineTo(side * 28, -4 + bob);
        ctx.lineTo(side * 12, -8 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Sweeping Royal Tattered Cloak
    ctx.fillStyle = p2 ? '#581c87' : '#581c1c';
    ctx.beginPath();
    ctx.moveTo(-14, -22 + bob);
    ctx.lineTo(14, -22 + bob);
    ctx.lineTo(18, 10 + bob);
    ctx.lineTo(8, 7 + bob);
    ctx.lineTo(-8, 10 + bob);
    ctx.lineTo(-17, 8 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Heavy Greaves
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-9, 1, 6, 10);
    ctx.fillRect(3, 1, 6, 10);

    // Gothic Blackened Cuirass with Gold Filigree
    const armorGrad = ctx.createLinearGradient(0, -25 + bob, 0, 3 + bob);
    armorGrad.addColorStop(0, '#3f3f46');
    armorGrad.addColorStop(1, '#18181b');
    ctx.fillStyle = armorGrad;
    ctx.fillRect(-12, -24 + bob, 24, 26);
    ctx.strokeRect(-12, -24 + bob, 24, 26);

    ctx.fillStyle = p2 ? '#f87171' : '#eab308';
    ctx.fillRect(-13, -24 + bob, 26, 3.5);
    ctx.fillRect(-2, -21 + bob, 4, 18);

    // Pauldrons
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.arc(-13, -20 + bob, 6, Math.PI, 0);
    ctx.arc(13, -20 + bob, 6, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Cracked Fallen Halo behind helm
    ctx.strokeStyle = p2 ? '#ef4444' : '#facc15';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -32 + bob, 11, Math.PI * 0.85, Math.PI * 2.15);
    ctx.stroke();

    // Winged Greathelm + Glowing Visor
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-7, -36 + bob, 14, 13);
    ctx.strokeStyle = '#09080b';
    ctx.strokeRect(-7, -36 + bob, 14, 13);
    ctx.fillStyle = p2 ? '#ef4444' : '#fde047';
    ctx.fillRect(-1, -31 + bob, 7, 2.5);

    // Tower Kite Shield
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.moveTo(-14, -18 + bob);
    ctx.lineTo(-7, -18 + bob);
    ctx.lineTo(-7, -2 + bob);
    ctx.lineTo(-10.5, 4 + bob);
    ctx.lineTo(-14, -2 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#eab308';
    ctx.stroke();

    // Articulated Sanctified Halberd
    ctx.save();
    ctx.translate(12, -16 + bob);
    ctx.rotate(armAngle * 0.85);
    ctx.fillStyle = '#d4d4d8';
    ctx.fillRect(-1.5, -24, 3, 42);
    ctx.fillStyle = p2 ? '#f87171' : '#facc15';
    ctx.beginPath();
    ctx.moveTo(1.5, -24);
    ctx.lineTo(13, -17);
    ctx.lineTo(11, -9);
    ctx.lineTo(1.5, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.stroke();
    ctx.restore();
  } else if (e.kind === 'boss_wolf_king') {
    const p2 = e.phase >= 2;
    const p3 = e.phase >= 3;

    // Massive Jagged Abyssal Tail
    ctx.fillStyle = '#140e1f';
    ctx.beginPath();
    ctx.moveTo(-14, -4 + bob);
    ctx.quadraticCurveTo(-28, -14 + bob + Math.sin(e.animTime * 6) * 3, -24, 6 + bob);
    ctx.lineTo(-12, 4 + bob);
    ctx.closePath();
    ctx.fill();

    // Muscular Hind Legs
    ctx.fillStyle = '#110c1a';
    ctx.fillRect(-12, 0, 8, 12);
    ctx.fillRect(4, 0, 8, 12);

    // Colossal Abyssal Dire-Wolf Torso
    const wkGrad = ctx.createLinearGradient(0, -28 + bob, 0, 4 + bob);
    wkGrad.addColorStop(0, p3 ? '#4c1d95' : '#2e1065');
    wkGrad.addColorStop(1, '#110c1a');
    ctx.fillStyle = wkGrad;
    ctx.beginPath();
    ctx.moveTo(-18, -22 + bob);
    ctx.lineTo(0, -29 + bob);
    ctx.lineTo(18, -22 + bob);
    ctx.lineTo(14, 4 + bob);
    ctx.lineTo(-14, 4 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Dorsal Bone Spine Plates
    ctx.fillStyle = '#e7e5e4';
    for (const sx of [-12, -5, 2]) {
      ctx.beginPath();
      ctx.moveTo(sx, -25 + bob);
      ctx.lineTo(sx + 2, -34 + bob);
      ctx.lineTo(sx + 5, -25 + bob);
      ctx.closePath();
      ctx.fill();
    }

    // Glowing Abyssal Scar Runes in Phase 2/3
    if (p2) {
      ctx.strokeStyle = p3 ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-8, -16 + bob);
      ctx.lineTo(0, -10 + bob);
      ctx.lineTo(7, -17 + bob);
      ctx.stroke();
    }

    // Monstrous Dire-Wolf Head, Snout & Crown Fangs
    ctx.fillStyle = '#1e1b2e';
    ctx.beginPath();
    ctx.moveTo(-7, -38 + bob);
    ctx.lineTo(8, -38 + bob);
    ctx.lineTo(18, -30 + bob);
    ctx.lineTo(18, -23 + bob);
    ctx.lineTo(-6, -23 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09080b';
    ctx.stroke();

    // Ears & Eyes
    ctx.fillStyle = '#110c1a';
    ctx.beginPath();
    ctx.moveTo(-6, -37 + bob);
    ctx.lineTo(-9, -46 + bob);
    ctx.lineTo(-1, -38 + bob);
    ctx.moveTo(2, -37 + bob);
    ctx.lineTo(4, -46 + bob);
    ctx.lineTo(7, -37 + bob);
    ctx.fill();

    ctx.fillStyle = p3 ? '#ef4444' : '#fb923c';
    ctx.fillRect(6, -34 + bob, 5, 2.5);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(13, -24 + bob, 3, 4);

    // Articulated Giant Crimson Rending Claw
    ctx.save();
    ctx.translate(12, -13 + bob);
    ctx.rotate(armAngle * 0.9);
    ctx.fillStyle = '#1e1b2e';
    ctx.fillRect(-2, -4, 10, 8);
    ctx.fillStyle = p3 ? '#ef4444' : '#dc2626';
    for (const cy of [-3, 0, 3]) {
      ctx.beginPath();
      ctx.moveTo(7, cy);
      ctx.lineTo(18, cy + 0.5);
      ctx.lineTo(7, cy + 1.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();

  // Enemy Windup Glint Warning
  if (e.state === 'windup') {
    const pulse = 0.55 + 0.45 * Math.sin(e.animTime * 28);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const wg = ctx.createRadialGradient(0, -e.radius - 14, 1, 0, -e.radius - 14, 9);
    wg.addColorStop(0, `rgba(254, 240, 138, ${pulse})`);
    wg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(0, -e.radius - 14, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (e.state === 'recovery') {
    // Subtle Cool-Silver Punish-Window Opening Ring + Tick Brackets
    const recProg = e.stateDuration > 0 ? Math.max(0, e.stateTimer / e.stateDuration) : 0.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.52)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(0, 5, e.radius + 5, (e.radius + 5) * 0.55, 0, 0, Math.PI * 2 * recProg);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (e.state === 'stagger') {
    // Crisp Amber Stagger Ring
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 5, e.radius + 6, (e.radius + 6) * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const hasShield = Boolean(e.shield && e.shield > 0 && e.maxShield && e.maxShield > 0);
  if (!e.isBoss && (e.hp < e.maxHp || hasShield)) {
    const bw = Math.max(24, e.radius * 2);
    ctx.fillStyle = '#0B0A0D';
    ctx.fillRect(-bw / 2 - 1, -e.radius - 14, bw + 2, 4);
    ctx.fillStyle = '#E62E2E';
    ctx.fillRect(-bw / 2, -e.radius - 13, bw * Math.max(0, e.hp / e.maxHp), 2);
    if (hasShield && e.shield && e.maxShield) {
      ctx.fillStyle = '#0B0A0D';
      ctx.fillRect(-bw / 2 - 1, -e.radius - 18, bw + 2, 3.5);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-bw / 2, -e.radius - 17, bw * Math.max(0, e.shield / e.maxShield), 1.8);
    }
  }

  const activeEls: string[] = [];
  if (e.elements.fire > 0) activeEls.push(ELEMENT_INFO.fire.color);
  if (e.elements.ice > 0) activeEls.push(ELEMENT_INFO.ice.color);
  if (e.elements.lightning > 0) activeEls.push(ELEMENT_INFO.lightning.color);
  if (e.elements.blood > 0) activeEls.push(ELEMENT_INFO.blood.color);
  if (e.elements.shadow > 0) activeEls.push(ELEMENT_INFO.shadow.color);
  if (activeEls.length > 0) {
    const startX = -((activeEls.length - 1) * 6) / 2;
    activeEls.forEach((col, idx) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(startX + idx * 6, -e.radius - 18, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.restore();
}

function drawSlashArc(
  ctx: CanvasRenderingContext2D,
  arc: {
    x: number;
    y: number;
    angle: number;
    radius: number;
    arcDeg: number;
    color: string;
    coreColor: string;
    life: number;
    maxLife: number;
    reverse: boolean;
    isHeavy: boolean;
    isThrust?: boolean;
    subtleGlow?: boolean;
    style?: 'default' | 'claw_cross' | 'scythe_moon';
  }
) {
  const alpha = Math.max(0, arc.life / arc.maxLife);
  ctx.save();
  ctx.translate(arc.x, arc.y);
  ctx.globalAlpha = arc.subtleGlow ? alpha * 0.28 : alpha;
  ctx.globalCompositeOperation = 'lighter';

  if (arc.style === 'claw_cross') {
    // Dual crossed serrated claw slash streaks (X-tear)
    ctx.rotate(arc.angle);
    const reach = arc.radius * 0.92;
    const drawStreak = (tilt: number, yOff: number) => {
      ctx.save();
      ctx.translate(reach * 0.42, yOff);
      ctx.rotate(tilt);
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = arc.isHeavy ? 6.5 : 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-reach * 0.55, 0);
      ctx.quadraticCurveTo(0, arc.reverse ? -6 : 6, reach * 0.55, 0);
      ctx.stroke();
      ctx.strokeStyle = arc.coreColor;
      ctx.lineWidth = arc.isHeavy ? 2.6 : 1.7;
      ctx.beginPath();
      ctx.moveTo(-reach * 0.48, 0);
      ctx.quadraticCurveTo(0, arc.reverse ? -4 : 4, reach * 0.48, 0);
      ctx.stroke();
      ctx.restore();
    };
    drawStreak(-0.48, -5);
    drawStreak(0.48, 5);
  } else if (arc.style === 'scythe_moon') {
    if (arc.arcDeg >= 359) {
      // 360° swirling crescent vortex
      const r = arc.radius * (1.06 - alpha * 0.16);
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = arc.coreColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, arc.angle, arc.angle + Math.PI * 1.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, arc.angle + Math.PI, arc.angle + Math.PI * 2.2);
      ctx.stroke();
    } else {
      // Sweeping dark-purple/crimson crescent moon wave
      const half = ((arc.arcDeg * Math.PI) / 180) / 2;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = arc.isHeavy ? 18 : 13;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(0, 0, arc.radius * 0.82, arc.angle - half, arc.angle + half);
      ctx.stroke();
      ctx.strokeStyle = arc.coreColor;
      ctx.lineWidth = arc.isHeavy ? 5 : 3;
      ctx.beginPath();
      ctx.arc(0, 0, arc.radius * 0.9, arc.angle - half * 0.88, arc.angle + half * 0.88);
      ctx.stroke();
    }
  } else if (arc.isThrust) {
    ctx.rotate(arc.angle);
    ctx.fillStyle = arc.color;
    ctx.beginPath();
    ctx.moveTo(8, -11);
    ctx.lineTo(arc.radius + 12, 0);
    ctx.lineTo(8, 11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = arc.coreColor;
    ctx.beginPath();
    ctx.moveTo(10, -4.5);
    ctx.lineTo(arc.radius + 9, 0);
    ctx.lineTo(10, 4.5);
    ctx.closePath();
    ctx.fill();
  } else if (arc.arcDeg >= 359) {
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, arc.radius * (1.05 - alpha * 0.25), 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const half = ((arc.arcDeg * Math.PI) / 180) / 2;
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = arc.subtleGlow ? 5 : arc.isHeavy ? 12 : 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, arc.radius * 0.85, arc.angle - half, arc.angle + half);
    ctx.stroke();

    if (!arc.subtleGlow) {
      ctx.strokeStyle = arc.coreColor;
      ctx.lineWidth = arc.isHeavy ? 4.5 : 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, arc.radius * 0.88, arc.angle - half * 0.85, arc.angle + half * 0.85);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHitboxDebugOverlay(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const p = engine.player;
  ctx.save();
  ctx.font = '600 8px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';

  // 1. Player Hurtbox & Dodge I-Frame Ring
  ctx.strokeStyle = p.invulnTimer > 0 ? '#38bdf8' : '#22d3ee';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.stroke();

  if (p.invulnTimer > 0) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#bae6fd';
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 2. Player Attack Hit Cone Sector (during windup & active)
  if (p.currentAttack && (p.actionState === 'windup' || p.actionState === 'active')) {
    const half = ((p.currentAttack.arcDeg * Math.PI) / 180) / 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.arc(p.x, p.y, p.currentAttack.radius, p.attackAngle - half, p.attackAngle + half);
    ctx.closePath();
    if (p.actionState === 'active') {
      ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.65)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  ctx.fillStyle = '#67e8f9';
  ctx.fillText(
    `${p.actionState}${p.invulnTimer > 0 ? ` i:${p.invulnTimer.toFixed(2)}` : ''}`,
    p.x,
    p.y + p.radius + 10
  );

  // 3. Enemy Hurtboxes, Telegraph True Hit Bounds & Wolf Flank Arc
  const showFlank = p.form === 'wolf' || p.upgrades.includes('beh_flank_hunt');
  for (const e of engine.enemies) {
    if (e.state === 'dead') continue;
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.stroke();

    if (showFlank) {
      const backAng = e.facing + Math.PI;
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 6, backAng - Math.PI * 0.35, backAng + Math.PI * 0.35);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (e.activeTelegraph) {
      const t = e.activeTelegraph;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      if (t.kind === 'circle') {
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius + p.radius * 0.7, 0, Math.PI * 2);
        ctx.stroke();
      } else if (t.kind === 'cone') {
        const half = (((t.arcDeg ?? 90) * Math.PI) / 180) / 2;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.arc(t.x, t.y, t.radius + p.radius * 0.7, t.angle - half, t.angle + half);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    ctx.fillStyle = e.state === 'recovery' ? '#7dd3fc' : '#fca5a5';
    ctx.fillText(`${e.state} ${e.stateTimer.toFixed(2)}s`, e.x, e.y + e.radius + 9);
  }

  ctx.restore();
}

function drawHd2dAtmosphere(ctx: CanvasRenderingContext2D, engine: GameEngine, isCrypt: boolean) {
  ctx.save();

  // 1. Diagonal HD-2D Volumetric God-Rays from upper gothic openings
  ctx.globalCompositeOperation = 'lighter';
  const rayColor = isCrypt ? 'rgba(139, 92, 246, 0.045)' : 'rgba(245, 195, 130, 0.055)';
  for (let i = 0; i < 3; i++) {
    const rx = 140 + i * 175;
    const sway = Math.sin(engine.time * 0.6 + i) * 6;
    const rg = ctx.createLinearGradient(rx, 20, rx + 70, 260);
    rg.addColorStop(0, rayColor);
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(rx - 18, 22);
    ctx.lineTo(rx + 26, 22);
    ctx.lineTo(rx + 95 + sway, 280);
    ctx.lineTo(rx + 15 + sway, 280);
    ctx.closePath();
    ctx.fill();
  }

  // 2. Additive Torch Bloom
  for (const t of engine.torches) {
    const r = 48 + Math.sin(engine.time * 10 + t.phase) * 4;
    const tg = ctx.createRadialGradient(t.x, t.y - 4, 2, t.x, t.y - 4, r);
    tg.addColorStop(0, isCrypt ? 'rgba(168, 85, 247, 0.16)' : 'rgba(249, 115, 22, 0.22)');
    tg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 4, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle breathing warm torchlight floor glow in center of combat arena
  const centerPulse = 0.075 + Math.sin(engine.time * 2.2) * 0.015;
  const centerGlow = ctx.createRadialGradient(
    LOGICAL_WIDTH / 2,
    LOGICAL_HEIGHT / 2 + 12,
    12,
    LOGICAL_WIDTH / 2,
    LOGICAL_HEIGHT / 2 + 12,
    210
  );
  centerGlow.addColorStop(
    0,
    isCrypt ? `rgba(218, 165, 92, ${centerPulse.toFixed(3)})` : `rgba(255, 184, 77, ${(centerPulse * 1.25).toFixed(3)})`
  );
  centerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // 3. HD-2D Tilt-Shift Depth Banding & Deep Corner Vignette
  ctx.globalCompositeOperation = 'source-over';
  const topDepth = ctx.createLinearGradient(0, 0, 0, 74);
  topDepth.addColorStop(0, 'rgba(5, 4, 9, 0.74)');
  topDepth.addColorStop(1, 'rgba(5, 4, 9, 0)');
  ctx.fillStyle = topDepth;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, 74);

  const botDepth = ctx.createLinearGradient(0, LOGICAL_HEIGHT - 68, 0, LOGICAL_HEIGHT);
  botDepth.addColorStop(0, 'rgba(5, 4, 9, 0)');
  botDepth.addColorStop(1, 'rgba(5, 4, 9, 0.78)');
  ctx.fillStyle = botDepth;
  ctx.fillRect(0, LOGICAL_HEIGHT - 68, LOGICAL_WIDTH, 68);

  const vig = ctx.createRadialGradient(
    LOGICAL_WIDTH / 2,
    LOGICAL_HEIGHT / 2,
    132,
    LOGICAL_WIDTH / 2,
    LOGICAL_HEIGHT / 2,
    385
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(0.65, 'rgba(5, 4, 9, 0.25)');
  vig.addColorStop(1, 'rgba(4, 3, 8, 0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // CRS_04 Blind Rage: clear full visibility with a subtle crimson fury edge pulse
  if (engine.player.upgrades.includes('CRS_04') && engine.screen === 'PLAYING') {
    const pulse = 0.12 + 0.04 * Math.sin(engine.time * 4.5);
    const rim = ctx.createRadialGradient(
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2,
      200,
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2,
      390
    );
    rim.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rim.addColorStop(1, `rgba(185, 28, 28, ${pulse.toFixed(3)})`);
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  ctx.restore();
}

function drawCritFlash(ctx: CanvasRenderingContext2D, cf: CritFlashEffect) {
  const t = Math.max(0, Math.min(1, cf.life / cf.maxLife));
  const inv = 1 - t;
  const s = cf.scale;

  ctx.save();
  ctx.translate(cf.x, cf.y);
  ctx.globalCompositeOperation = 'lighter';

  // Expanding golden/amber shockwave ring
  const ringR = (12 + inv * 44) * s;
  ctx.globalAlpha = t * (cf.isBreak ? 0.9 : 0.72);
  ctx.strokeStyle = cf.isBreak ? '#f59e0b' : '#fde047';
  ctx.lineWidth = Math.max(0.8, 3.8 * t);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // Warm ambient impact glow
  const glowR = (28 + inv * 24) * s;
  const gg = ctx.createRadialGradient(0, 0, 1, 0, 0, glowR);
  gg.addColorStop(0, `rgba(254, 249, 195, ${t * 0.78})`);
  gg.addColorStop(0.45, `rgba(250, 204, 21, ${t * 0.35})`);
  gg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Elongated directional cross-flare locked along the blade slash vector
  ctx.rotate(cf.angle);
  ctx.globalAlpha = t * 0.95;

  const mainLen = (48 + inv * 34) * s;
  const mainHalfW = Math.max(1.2, 5.2 * t * s);
  ctx.fillStyle = '#fefce8';
  ctx.beginPath();
  ctx.moveTo(-mainLen, 0);
  ctx.lineTo(0, -mainHalfW);
  ctx.lineTo(mainLen, 0);
  ctx.lineTo(0, mainHalfW);
  ctx.closePath();
  ctx.fill();

  // Secondary cross glint perpendicular to the slash
  const crossLen = (20 + inv * 12) * s;
  const crossHalfW = Math.max(0.8, 2.8 * t * s);
  ctx.fillStyle = cf.isBreak ? '#fb923c' : '#fde047';
  ctx.beginPath();
  ctx.moveTo(0, -crossLen);
  ctx.lineTo(crossHalfW, 0);
  ctx.lineTo(0, crossLen);
  ctx.lineTo(-crossHalfW, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawCritVignette(
  ctx: CanvasRenderingContext2D,
  focusScreenX: number,
  focusScreenY: number,
  intensity: number
) {
  ctx.save();
  const innerR = 72;
  const outerR = 320;
  const g = ctx.createRadialGradient(focusScreenX, focusScreenY, innerR, focusScreenX, focusScreenY, outerR);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(0.55, `rgba(10, 6, 16, ${(intensity * 0.22).toFixed(3)})`);
  g.addColorStop(1, `rgba(5, 3, 9, ${(intensity * 0.46).toFixed(3)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  ctx.restore();
}

function drawLootDrops(ctx: CanvasRenderingContext2D, drops: LootDrop[], time: number) {
  for (const d of drops) {
    const bob = Math.sin(d.bobPhase) * 2.2;
    const drawY = d.y - d.z + bob;

    ctx.save();
    // Soft ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y + 2, d.kind === 'gear' ? 8 : 4.5, d.kind === 'gear' ? 3.5 : 2, 0, 0, Math.PI * 2);
    ctx.fill();

    if (d.kind === 'soul') {
      const g = ctx.createRadialGradient(d.x, drawY, 0.5, d.x, drawY, 9);
      g.addColorStop(0, 'rgba(254, 243, 199, 0.95)');
      g.addColorStop(0.45, 'rgba(251, 191, 36, 0.55)');
      g.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(d.x, drawY, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(d.x, drawY - 4);
      ctx.lineTo(d.x + 3, drawY);
      ctx.lineTo(d.x, drawY + 4);
      ctx.lineTo(d.x - 3, drawY);
      ctx.closePath();
      ctx.fill();
    } else if (d.kind === 'heal') {
      const g = ctx.createRadialGradient(d.x, drawY, 0.5, d.x, drawY, 10);
      g.addColorStop(0, 'rgba(220, 252, 231, 0.95)');
      g.addColorStop(0.45, 'rgba(74, 222, 128, 0.55)');
      g.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(d.x, drawY, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(d.x, drawY, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(d.x - 0.9, drawY - 2.3, 1.8, 4.6);
      ctx.fillRect(d.x - 2.3, drawY - 0.9, 4.6, 1.8);
    } else if (d.kind === 'gear' && d.gear) {
      const meta = RARITY_META[d.gear.rarity];
      const beamH = d.gear.rarity === 'cursed' ? 68 : d.gear.rarity === 'epic' ? 58 : d.gear.rarity === 'rare' ? 46 : 32;
      const pulse = 0.72 + Math.sin(time * 5 + d.bobPhase) * 0.2;

      // Vertical Diablo-style loot pillar beam
      const beamGrad = ctx.createLinearGradient(d.x, d.y, d.x, d.y - beamH);
      beamGrad.addColorStop(0, hexToRgba(meta.color, 0.52 * pulse));
      beamGrad.addColorStop(0.55, hexToRgba(meta.glow, 0.2 * pulse));
      beamGrad.addColorStop(1, hexToRgba(meta.glow, 0));
      ctx.fillStyle = beamGrad;
      ctx.fillRect(d.x - 5, d.y - beamH, 10, beamH);

      // Core thin shaft
      const shaftGrad = ctx.createLinearGradient(d.x, d.y, d.x, d.y - beamH * 0.85);
      shaftGrad.addColorStop(0, hexToRgba('#ffffff', 0.65 * pulse));
      shaftGrad.addColorStop(1, hexToRgba(meta.color, 0));
      ctx.fillStyle = shaftGrad;
      ctx.fillRect(d.x - 1, d.y - beamH * 0.85, 2, beamH * 0.85);

      // Ground halo ring
      ctx.strokeStyle = hexToRgba(meta.color, 0.65 * pulse);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y + 1, 10, 4.2, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Glowing floating diamond relic icon
      ctx.fillStyle = '#0c0a09';
      ctx.beginPath();
      ctx.moveTo(d.x, drawY - 7);
      ctx.lineTo(d.x + 6, drawY);
      ctx.lineTo(d.x, drawY + 7);
      ctx.lineTo(d.x - 6, drawY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.moveTo(d.x, drawY - 3.6);
      ctx.lineTo(d.x + 3.1, drawY);
      ctx.lineTo(d.x, drawY + 3.6);
      ctx.lineTo(d.x - 3.1, drawY);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawDemonUltPlayerAura(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  remaining: number,
  facing: number
) {
  const fade = Math.min(1, remaining / 1.1);
  const pulse = 0.5 + 0.5 * Math.sin(time * 9.5);
  const flap = Math.sin(time * 10) * 3.5;

  ctx.save();
  ctx.translate(x, y);
  // Anti-occlusion: lock Demon Ult aura & wings to 0.65 opacity so floor danger rings stay legible
  ctx.globalAlpha = fade * 0.65;

  // 1. Rotating fiery-orange hexagram floor seal (3/4 oblique perspective)
  ctx.save();
  ctx.translate(0, 6);
  ctx.scale(1, 0.54);
  ctx.rotate(time * 1.35);
  ctx.strokeStyle = `rgba(255, 84, 0, ${(0.7 + pulse * 0.25).toFixed(3)})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 26 + pulse * 2.5, 0, Math.PI * 2);
  ctx.stroke();

  // Inscribed six-point rune hexagram
  ctx.strokeStyle = `rgba(255, 165, 80, ${(0.48 + pulse * 0.2).toFixed(3)})`;
  ctx.lineWidth = 1.1;
  for (let tri = 0; tri < 2; tri++) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + tri * Math.PI;
      const px = Math.cos(a) * 23;
      const py = Math.sin(a) * 23;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // 2. Fiery volumetric aura behind silhouette (#FF5400)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const aura = ctx.createRadialGradient(0, -10, 4, 0, -10, 36 + pulse * 5);
  aura.addColorStop(0, 'rgba(255, 190, 92, 0.26)');
  aura.addColorStop(0.45, 'rgba(255, 84, 0, 0.34)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -10, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Swept translucent fiery-orange demon wings (0.65 opacity inherited)
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = 'rgba(180, 46, 0, 0.72)';
    ctx.strokeStyle = '#FF5400';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, -14);
    ctx.quadraticCurveTo(18, -32 + flap, 30, -24 + flap * 1.2);
    ctx.quadraticCurveTo(22, -16 + flap * 0.5, 25, -8 + flap * 0.4);
    ctx.quadraticCurveTo(15, -10, 11, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 4. Curved glowing demonic crown horns perched above head
  const headShift = Math.cos(facing) * 1.4;
  ctx.save();
  ctx.translate(headShift, -23);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#0B0A0D';
    ctx.strokeStyle = '#FF5400';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(side * 4, 2);
    ctx.quadraticCurveTo(side * 10, -4, side * 8, -11);
    ctx.quadraticCurveTo(side * 6, -5, side * 2, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 239;
  const g = parseInt(clean.slice(2, 4), 16) || 68;
  const b = parseInt(clean.slice(4, 6), 16) || 68;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
