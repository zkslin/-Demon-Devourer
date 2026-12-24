import { PowerForm, WeaponType } from './types';

export interface HeroSpriteOptions {
  x: number;
  y: number;
  scale?: number;
  form: PowerForm;
  weapon: WeaponType;
  facing: number;
  actionState: string;
  swingProg?: number;
  wolfEnhanced?: boolean;
  sacredJudgment?: boolean;
  comboStep?: number;
  hitFlash?: boolean;
  walkCycle?: number;
  animTime?: number;
  pactDebt?: boolean;
  invuln?: boolean;
  isMoving?: boolean;
  isHeavy?: boolean;
  moveAngle?: number;
  demonUltActive?: boolean;
  demonAvatarActive?: boolean;
  hideWeapon?: boolean;
}

/**
 * Heavy dark-iron footstep residual imprint rendered behind the Ironweight Swordbearer when moving.
 */
export function drawHeroFootprint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  alpha: number,
  isDemonUlt = false
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(facing);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = isDemonUlt ? 'rgba(185, 28, 28, 0.55)' : 'rgba(18, 16, 22, 0.72)';
  ctx.strokeStyle = isDemonUlt ? 'rgba(255, 118, 52, 0.6)' : 'rgba(156, 122, 76, 0.38)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.2, 2.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * P00 沉铁持剑者（Ironweight Swordbearer）
 * Detailed vector Canvas character renderer used in BOTH combat/title showcase and the Abyssal Camp.
 * Features:
 *  - Spiky silver-white hair (#E2E4E9) with cool slate shadows & determined eyes
 *  - Heavy obsidian-iron plate armor (#1E1C21) with antique bronze trim (#9C7A4C) & glowing lava fissures
 *  - Twin black-iron lion-head pauldrons with glowing crimson eyes
 *  - Deep crimson scarf, tattered flowing crimson cape (#9E1B24), gold-cross battle-skirt & iron chains
 *  - Dynamic weapon visual: crimson barbed demon longsword ('dagger' default), twin claws ('claws'), or great-scythe ('scythe')
 *  - Full Demon Ult awakening: blazing magma armor cracks, flaring lion eyes & huge dark-crimson demon wings
 */
export function drawIronweightHero(
  ctx: CanvasRenderingContext2D,
  opts: HeroSpriteOptions
) {
  const {
    x,
    y,
    scale = 1,
    form,
    weapon,
    facing,
    actionState,
    swingProg = 0,
    wolfEnhanced = false,
    sacredJudgment = false,
    comboStep = 0,
    hitFlash = false,
    walkCycle = 0,
    animTime = 0,
    pactDebt = false,
    invuln = false,
    isMoving = false,
    isHeavy = false,
    moveAngle = facing,
    demonUltActive = false,
    demonAvatarActive = false,
    hideWeapon = false,
  } = opts;

  const isDead = actionState === 'dead';
  const isRunning = isMoving && actionState === 'idle';
  const isDodging = actionState === 'dodge';
  const isPact = form === 'pact';
  const isDemonBlade = form === 'demon';
  const isHalfDemon = form === 'half_demon';
  const isSacred = form === 'sacred';
  const isWolf = form === 'wolf';
  const isDemonGlow = demonUltActive || demonAvatarActive || isDemonBlade || isHalfDemon || isPact;
  const showDemonWings = demonUltActive || isHalfDemon;
  const showDemonHorns = demonUltActive || isHalfDemon;

  // Form-specific armor, trim, cape & scarf palettes
  const plateFill = isSacred ? '#ECEFF5' : isWolf ? '#2C2A27' : isDemonBlade ? '#161117' : isHalfDemon ? '#1B1118' : '#1E1C21';
  const plateBevel = isSacred ? '#FFFFFF' : isWolf ? '#464139' : isDemonBlade ? '#361B2A' : isHalfDemon ? '#3D1924' : '#332F3B';
  const trimStroke = isSacred ? '#EAB308' : isWolf ? '#34D399' : isDemonBlade ? '#DC2626' : isHalfDemon ? '#C084FC' : isPact ? '#FB7185' : '#9C7A4C';
  const capeTop = isSacred ? '#D4AF37' : isWolf ? '#4B4236' : isHalfDemon ? '#3B0718' : isDemonBlade ? '#4A0812' : '#5B0D14';
  const capeMid = isSacred ? '#F8FAFC' : isWolf ? '#6B5E4E' : isHalfDemon ? '#7F1228' : isDemonBlade ? '#9E1420' : '#9E1B24';
  const capeBot = isSacred ? '#E2E8F0' : isWolf ? '#3F372E' : demonUltActive ? '#D92638' : isHalfDemon ? '#A21CAF' : '#7A1118';
  const capeHighlight = isSacred ? '#FDE047' : isWolf ? '#34D399' : isHalfDemon ? '#E879F9' : '#C92A35';
  const scarfFill = isSacred ? '#D4AF37' : isWolf ? '#5E5346' : isHalfDemon ? '#581C87' : isPact ? '#BE123C' : '#8F1620';
  const skirtFill = isSacred ? '#F1F5F9' : isWolf ? '#3B3630' : isHalfDemon ? '#4C0D26' : '#9E1B24';
  const crossColor = isSacred ? '#EAB308' : isWolf ? '#34D399' : isHalfDemon ? '#E879F9' : '#D8B86B';

  const drawX = Math.round(x * 2) / 2;
  const drawY = Math.round(y * 2) / 2;
  const flipX = Math.cos(facing) < 0 ? -1 : 1;

  ctx.save();
  ctx.translate(drawX, drawY);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Oblique cast ground shadow
  ctx.fillStyle = isDead ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.54)';
  ctx.strokeStyle = '#0B0A0D';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(
    flipX * 1.5,
    isDead ? 11 : 10,
    isDead ? 18 : demonUltActive ? 17 : 14,
    isDead ? 7 : 5.8,
    0.06,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.stroke();

  // Form Aura Floor Rings (hidden when dead)
  if (!isDead) {
    if (isWolf) {
      ctx.strokeStyle = wolfEnhanced ? 'rgba(52, 211, 153, 0.96)' : 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = wolfEnhanced ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 7, 19, 7.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isSacred) {
      ctx.strokeStyle = sacredJudgment ? 'rgba(253, 224, 71, 0.96)' : 'rgba(234, 179, 8, 0.55)';
      ctx.lineWidth = sacredJudgment ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 7, 18.5, 7.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isPact) {
      ctx.strokeStyle = `rgba(251, 113, 133, ${(0.45 + 0.3 * Math.sin(animTime * 4.5)).toFixed(2)})`;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.ellipse(0, 7, 17.5, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (isHalfDemon) {
      ctx.strokeStyle = `rgba(192, 132, 252, ${(0.55 + 0.25 * Math.sin(animTime * 5.4)).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 7, 19, 7.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isDemonBlade && pactDebt) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.88)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 7, 17.5, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (invuln && isDodging) {
    ctx.globalAlpha = 0.72;
  }
  if (hitFlash) {
    ctx.filter = 'brightness(2.5)';
  }

  // Collapsed pose when defeated
  if (isDead) {
    ctx.save();
    ctx.scale(flipX, 1);
    ctx.rotate(0.18);
    // Tattered crimson cape sprawled under armor
    ctx.fillStyle = '#7C151D';
    ctx.strokeStyle = '#0B0A0D';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-22, 6);
    ctx.lineTo(10, 1);
    ctx.lineTo(8, 12);
    ctx.lineTo(-24, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Fallen iron breastplate
    ctx.fillStyle = '#1E1C21';
    ctx.fillRect(-13, -1, 21, 11);
    ctx.strokeRect(-13, -1, 21, 11);
    ctx.strokeStyle = '#9C7A4C';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-11, 1, 17, 7);
    // Fallen lion pauldron
    ctx.fillStyle = '#252229';
    ctx.strokeStyle = '#0B0A0D';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(3, 1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Head with silver hair
    ctx.fillStyle = '#D9D2C8';
    ctx.beginPath();
    ctx.arc(13, 3, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E2E4E9';
    ctx.beginPath();
    ctx.moveTo(9, 1);
    ctx.lineTo(11, -5);
    ctx.lineTo(17, -4);
    ctx.lineTo(20, 3);
    ctx.lineTo(14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }

  // Dynamic motion timings
  const breathe = Math.sin(animTime * 3.1);
  const pulse = 0.5 + 0.5 * Math.sin(animTime * (demonUltActive ? 10.5 : 4.2));
  const bob = isRunning ? Math.abs(Math.sin(walkCycle)) * -2.1 : breathe * 0.9;
  const stride = isRunning ? Math.sin(walkCycle) * 4.4 : 0;
  const stepLiftA = isRunning ? Math.max(0, -Math.sin(walkCycle)) * 2.5 : 0;
  const stepLiftB = isRunning ? Math.max(0, Math.sin(walkCycle)) * 2.5 : 0;
  const crouchY = actionState === 'windup' ? 2.4 : actionState === 'active' ? -1.4 : isWolf ? 2.0 : 0;
  const capeSway = isRunning
    ? Math.sin(walkCycle * 1.1) * 3.8 + 8.5
    : Math.sin(animTime * 2.6) * 2.4 + 1.8;
  const torsoLean = isDodging
    ? 0.24 * (Math.cos(moveAngle) < 0 ? -1 : 1)
    : isRunning
      ? 0.08 * flipX
      : 0;

  // Apply facing horizontal flip inside local body group
  ctx.save();
  ctx.rotate(torsoLean);
  ctx.scale(flipX, 1);

  const torsoY = -19 + bob + crouchY;
  const headY = torsoY - 12;

  // ── 1. HUGE DARK-CRIMSON DEMON WINGS (P03 深渊半魔 permanent + 「魔魂解放」 Demon Ult) ──
  if (showDemonWings) {
    const wingScale = demonUltActive ? 1.05 : 0.84;
    const flap = Math.sin(animTime * (demonUltActive ? 9.2 : 4.2)) * (demonUltActive ? 5.2 : 3.2);
    const spread = (1 + pulse * 0.06) * wingScale;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 4, torsoY + 6);
      ctx.scale(side * spread, spread);

      // Wing glow under-wash
      ctx.fillStyle = 'rgba(185, 28, 28, 0.34)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(18, -26 + flap, 42, -22 + flap * 1.25);
      ctx.quadraticCurveTo(34, -4 + flap * 0.6, 36, 9 + flap * 0.3);
      ctx.quadraticCurveTo(21, 3, 14, 14);
      ctx.quadraticCurveTo(6, 7, 0, 8);
      ctx.closePath();
      ctx.fill();

      // Main tattered obsidian-crimson wing membrane
      const wGrad = ctx.createLinearGradient(0, -18, 38, 10);
      wGrad.addColorStop(0, '#590D16');
      wGrad.addColorStop(0.55, '#9E1B24');
      wGrad.addColorStop(1, '#FF4D29');
      ctx.fillStyle = wGrad;
      ctx.strokeStyle = '#0B0A0D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(16, -24 + flap, 39, -19 + flap * 1.25);
      // Jagged bat-wing scalloped tips
      ctx.lineTo(31, -7 + flap * 0.7);
      ctx.quadraticCurveTo(33, 2 + flap * 0.45, 34, 7 + flap * 0.3);
      ctx.lineTo(22, 1 + flap * 0.2);
      ctx.quadraticCurveTo(18, 9, 13, 12);
      ctx.lineTo(7, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Obsidian bone wing ribs & ember edge
      ctx.strokeStyle = '#1E1C21';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(14, -18 + flap * 0.85, 39, -19 + flap * 1.25);
      ctx.moveTo(15, -13 + flap * 0.6);
      ctx.lineTo(31, -7 + flap * 0.7);
      ctx.moveTo(12, -8 + flap * 0.4);
      ctx.lineTo(22, 1 + flap * 0.2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 165, 80, ${0.55 + pulse * 0.35})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(6, -8 + flap * 0.4);
      ctx.quadraticCurveTo(22, -20 + flap, 37, -18 + flap * 1.2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ── 2. SACRED JUDGMENT HALO (P04 神圣誓约) ──
  if (isSacred) {
    ctx.save();
    ctx.strokeStyle = sacredJudgment ? '#FEF08A' : 'rgba(250, 204, 21, 0.92)';
    ctx.lineWidth = sacredJudgment ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.ellipse(0, headY - 5, 13, 4.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, headY - 5, 10, 3.1, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Radiant back-halo wheel spokes
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.36)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, torsoY + 5, 19 + pulse * 1.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ── 3. TATTERED FLOWING CAPE / WOLF PELT CLOAK ──
  ctx.save();
  const capeGrad = ctx.createLinearGradient(-18 - capeSway, torsoY, 6, torsoY + 30);
  capeGrad.addColorStop(0, capeTop);
  capeGrad.addColorStop(0.55, capeMid);
  capeGrad.addColorStop(1, capeBot);
  ctx.fillStyle = capeGrad;
  ctx.strokeStyle = '#0B0A0D';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, torsoY + 1);
  ctx.quadraticCurveTo(-15 - capeSway * 0.55, torsoY + 10, -19 - capeSway, torsoY + 25 + bob * 0.5);
  ctx.lineTo(-14 - capeSway * 0.85, torsoY + 22);
  ctx.lineTo(-12 - capeSway * 0.75, torsoY + 28);
  ctx.lineTo(-6 - capeSway * 0.5, torsoY + 23);
  ctx.lineTo(-2 - capeSway * 0.3, torsoY + 27);
  ctx.quadraticCurveTo(3, torsoY + 18, 4, torsoY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner cape highlight fold / emerald rune stroke
  ctx.strokeStyle = capeHighlight;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-5, torsoY + 5);
  ctx.quadraticCurveTo(-11 - capeSway * 0.45, torsoY + 13, -13 - capeSway * 0.75, torsoY + 22);
  ctx.stroke();
  ctx.restore();

  // ── 4. HEAVY OBSIDIAN-IRON GREAVES & BOOTS ──
  const drawBoot = (bx: number, lift: number, back: boolean) => {
    ctx.fillStyle = back ? '#17151A' : '#1E1C21';
    ctx.strokeStyle = '#0B0A0D';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(bx - 3.2, -3 - lift, 6.4, 11, 1.5);
    ctx.fill();
    ctx.stroke();
    // Bronze knee-guard rim
    ctx.fillStyle = '#9C7A4C';
    ctx.fillRect(bx - 2.6, -2.2 - lift, 5.2, 2);
    // Tiny lava fissure line on shin during Demon Ult
    if (demonUltActive) {
      ctx.strokeStyle = '#FF6B2B';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, 0 - lift);
      ctx.lineTo(bx + 1, 5 - lift);
      ctx.stroke();
    }
  };
  drawBoot(-4.2 - stride * 0.65, stepLiftB, true);
  drawBoot(4.2 + stride * 0.65, stepLiftA, false);

  // ── 5. BATTLE-SKIRT WITH CROSS / RUNE EMBLEM & IRON CHAINS ──
  ctx.save();
  ctx.fillStyle = skirtFill;
  ctx.strokeStyle = '#0B0A0D';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-7.5, torsoY + 14);
  ctx.lineTo(7.5, torsoY + 14);
  ctx.lineTo(9.2, torsoY + 23.5);
  ctx.lineTo(0, torsoY + 25.5);
  ctx.lineTo(-9.2, torsoY + 23.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = crossColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, torsoY + 16.5);
  ctx.lineTo(0, torsoY + 23.5);
  ctx.moveTo(-3.2, torsoY + 19.3);
  ctx.lineTo(3.2, torsoY + 19.3);
  ctx.stroke();

  ctx.strokeStyle = isSacred ? '#EAB308' : '#6E6973';
  ctx.lineWidth = 1.3;
  ctx.setLineDash([1.6, 1.4]);
  ctx.beginPath();
  ctx.moveTo(-7.2, torsoY + 15);
  ctx.quadraticCurveTo(-8.8, torsoY + 20, -6.5, torsoY + 24);
  ctx.moveTo(7.2, torsoY + 15);
  ctx.quadraticCurveTo(9, torsoY + 19.5, 6.8, torsoY + 23.5);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // ── 6. BREASTPLATE (Form-adaptive palette + lava fissures / emerald runes / covenant sigil) ──
  ctx.fillStyle = plateFill;
  ctx.strokeStyle = '#0B0A0D';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-9, torsoY + 2);
  ctx.lineTo(9, torsoY + 2);
  ctx.lineTo(7.2, torsoY + 15.5);
  ctx.lineTo(-7.2, torsoY + 15.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = plateBevel;
  ctx.beginPath();
  ctx.moveTo(-6, torsoY + 3.5);
  ctx.lineTo(6, torsoY + 3.5);
  ctx.lineTo(4.2, torsoY + 9);
  ctx.lineTo(-4.2, torsoY + 9);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = trimStroke;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(-7.6, torsoY + 3.2);
  ctx.lineTo(0, torsoY + 12.2);
  ctx.lineTo(7.6, torsoY + 3.2);
  ctx.moveTo(-6.6, torsoY + 14.2);
  ctx.lineTo(6.6, torsoY + 14.2);
  ctx.stroke();

  // P01 契印侵蚀: glowing crimson covenant sigil on chest
  if (isPact) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 68, 92, ${0.72 + pulse * 0.25})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, torsoY + 8.5, 4.2, 0, Math.PI * 2);
    ctx.moveTo(-3.2, torsoY + 8.5);
    ctx.lineTo(3.2, torsoY + 8.5);
    ctx.moveTo(0, torsoY + 4.3);
    ctx.lineTo(0, torsoY + 12.7);
    ctx.stroke();
    ctx.restore();
  }

  // Armor fissure cracks / emerald beast runes
  const crackColor = demonUltActive
    ? '#FFE8A3'
    : isWolf
      ? '#6EE7B7'
      : isSacred
        ? '#FEF08A'
        : isDemonGlow
          ? '#FF4D29'
          : `rgba(220, 38, 38, ${0.42 + pulse * 0.3})`;
  const crackOuter = demonUltActive
    ? '#FF5400'
    : isWolf
      ? 'rgba(16, 185, 129, 0.58)'
      : isSacred
        ? 'rgba(234, 179, 8, 0.45)'
        : 'rgba(185, 28, 28, 0.55)';
  ctx.strokeStyle = crackOuter;
  ctx.lineWidth = demonUltActive || isHalfDemon ? 2.4 : 1.3;
  ctx.beginPath();
  ctx.moveTo(-3.6, torsoY + 5);
  ctx.lineTo(-1.2, torsoY + 9.2);
  ctx.lineTo(0, torsoY + 13);
  ctx.moveTo(3.8, torsoY + 5.6);
  ctx.lineTo(1.6, torsoY + 9.5);
  ctx.stroke();
  ctx.strokeStyle = crackColor;
  ctx.lineWidth = demonUltActive ? 1.2 : 0.85;
  ctx.stroke();

  // Waist belt buckle
  ctx.fillStyle = trimStroke;
  ctx.strokeStyle = '#0B0A0D';
  ctx.lineWidth = 1.2;
  ctx.fillRect(-3.2, torsoY + 13.2, 6.4, 3.2);
  ctx.strokeRect(-3.2, torsoY + 13.2, 6.4, 3.2);

  // ── 7. NECK SCARF / P05 WOLF FUR MANTLE ──
  ctx.fillStyle = scarfFill;
  ctx.strokeStyle = '#0B0A0D';
  ctx.lineWidth = 1.8;
  if (isWolf) {
    // Shaggy beast-pelt collar across shoulders
    ctx.beginPath();
    ctx.moveTo(-11.5, torsoY + 1.5);
    ctx.lineTo(-8.5, torsoY - 2.6);
    ctx.lineTo(-4.5, torsoY - 0.8);
    ctx.lineTo(0, torsoY - 2.8);
    ctx.lineTo(4.5, torsoY - 0.8);
    ctx.lineTo(8.5, torsoY - 2.6);
    ctx.lineTo(11.5, torsoY + 1.5);
    ctx.lineTo(9, torsoY + 5.6);
    ctx.lineTo(4.2, torsoY + 3.4);
    ctx.lineTo(0, torsoY + 6.2);
    ctx.lineTo(-4.2, torsoY + 3.4);
    ctx.lineTo(-9, torsoY + 5.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#A8A29E';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-6.5, torsoY + 0.5);
    ctx.lineTo(-5.2, torsoY + 3.2);
    ctx.moveTo(0, torsoY + 0.2);
    ctx.lineTo(0.8, torsoY + 3.8);
    ctx.moveTo(6, torsoY + 0.5);
    ctx.lineTo(5, torsoY + 3.2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(-7.8, torsoY - 1.4, 15.6, 5.2, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-5.5, torsoY + 1.5);
    ctx.quadraticCurveTo(-11 - capeSway * 0.4, torsoY + 5, -13 - capeSway * 0.65, torsoY + 9);
    ctx.lineTo(-10 - capeSway * 0.45, torsoY + 10.5);
    ctx.lineTo(-4.5, torsoY + 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // ── 8. TWIN BLACK-IRON LION-HEAD PAULDRONS WITH GLOWING CRIMSON EYES ──
  const drawLionPauldron = (px: number, py: number, mirror: number) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(mirror, 1);

    // Sculpted jagged lion mane plates
    ctx.fillStyle = '#211E25';
    ctx.strokeStyle = '#0B0A0D';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-5, -3);
    ctx.lineTo(0, -6.5);
    ctx.lineTo(5.8, -3.5);
    ctx.lineTo(7, 2.2);
    ctx.lineTo(3.2, 5.5);
    ctx.lineTo(-3.8, 5);
    ctx.lineTo(-6, 1.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bronze gold brow crest & mane highlight
    ctx.strokeStyle = '#9C7A4C';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-3.5, -2);
    ctx.lineTo(0.2, -4.5);
    ctx.lineTo(4.2, -2);
    ctx.stroke();

    // Snarling fang lower edge
    ctx.fillStyle = '#D6D3D1';
    ctx.fillRect(0.6, 2.4, 1.3, 1.8);
    ctx.fillRect(3.1, 2.2, 1.3, 1.8);

    // P02 魔刃觉醒: jagged shoulder spikes flaring outward!
    if (isDemonBlade || isHalfDemon) {
      ctx.fillStyle = '#18101A';
      ctx.strokeStyle = isHalfDemon ? '#C084FC' : '#EF4444';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(2, -4);
      ctx.lineTo(7.5, -11.5);
      ctx.lineTo(5.8, -1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Glowing lion eyes (form-reactive)
    const eyeGlow = demonUltActive ? '#FFE066' : isWolf ? '#34D399' : isSacred ? '#FEF08A' : isHalfDemon ? '#E879F9' : '#EF4444';
    if (demonUltActive || isDemonBlade || isHalfDemon) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = isHalfDemon
        ? `rgba(192, 132, 252, ${0.45 + pulse * 0.3})`
        : `rgba(255, 68, 42, ${0.45 + pulse * 0.35})`;
      ctx.beginPath();
      ctx.arc(2.5, -0.4, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = eyeGlow;
    ctx.fillRect(-0.5, -1.2, 2.2, 1.5);
    ctx.fillRect(2.7, -1.2, 2.2, 1.5);
    ctx.restore();
  };
  drawLionPauldron(-9.2, torsoY + 3.2, -1);
  drawLionPauldron(9.2, torsoY + 3.2, 1);

  // ── 9. FACE & SPIKY SILVER-WHITE HAIR (#E2E4E9) ──
  // Fair stern face profile
  ctx.fillStyle = '#E6DBD0';
  ctx.strokeStyle = '#0B0A0D';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-5.2, headY + 2.5);
  ctx.lineTo(5.6, headY + 2.5);
  ctx.lineTo(5.2, headY + 9.2);
  ctx.lineTo(1.2, headY + 12.2);
  ctx.lineTo(-4.8, headY + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp determined eyes (flare crimson in Demon/Pact, magenta in Half-Demon, gold in Sacred, emerald in Wolf)
  const heroEyeColor = demonUltActive
    ? '#FF5400'
    : isHalfDemon
      ? '#E879F9'
      : isDemonBlade || isPact
        ? '#EF4444'
        : isSacred
          ? '#FACC15'
          : isWolf
            ? '#34D399'
            : '#2A2F3D';
  ctx.fillStyle = '#0B0A0D';
  ctx.beginPath();
  ctx.moveTo(-2.5, headY + 5.6);
  ctx.lineTo(0.4, headY + 6.3);
  ctx.moveTo(1.6, headY + 6.3);
  ctx.lineTo(4.7, headY + 5.4);
  ctx.stroke();
  ctx.fillStyle = heroEyeColor;
  ctx.fillRect(-1.8, headY + 6.6, 2.2, 1.7);
  ctx.fillRect(2.1, headY + 6.6, 2.3, 1.7);

  // Spiky wind-swept silver-white hair (#E2E4E9 + cool slate shadow)
  const hairSway = isRunning ? -1.8 : Math.sin(animTime * 2.9) * 0.6;
  ctx.fillStyle = '#E2E4E9';
  ctx.strokeStyle = '#0B0A0D';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-6.2, headY + 6.5);
  ctx.lineTo(-8.8 + hairSway, headY + 3.2);
  ctx.lineTo(-6.6 + hairSway, headY - 0.8);
  ctx.lineTo(-7.2 + hairSway * 0.6, headY - 5.2);
  ctx.lineTo(-2.4, headY - 3.6);
  ctx.lineTo(0.5, headY - 6.8);
  ctx.lineTo(3.2, headY - 3.4);
  ctx.lineTo(7.4, headY - 4.4);
  ctx.lineTo(6.2, headY + 0.5);
  ctx.lineTo(8.0, headY + 3.4);
  ctx.lineTo(4.8, headY + 4.2);
  ctx.lineTo(2.4, headY + 1.8);
  ctx.lineTo(0.4, headY + 4.5);
  ctx.lineTo(-2.4, headY + 1.8);
  ctx.lineTo(-4.6, headY + 6.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cool slate shadow lock & bright silver top glint
  ctx.fillStyle = '#9BA3B5';
  ctx.beginPath();
  ctx.moveTo(-5.8 + hairSway * 0.5, headY + 3.2);
  ctx.lineTo(-2.8, headY + 0.2);
  ctx.lineTo(-4.4, headY + 5.8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-1.2, headY - 4.2);
  ctx.lineTo(0.6, headY - 5.8);
  ctx.lineTo(2.8, headY - 2.6);
  ctx.stroke();

  // Wolf-form feral ears accent when shifted to wolf legacy
  if (isWolf) {
    ctx.fillStyle = '#52525B';
    ctx.strokeStyle = '#0B0A0D';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, headY - 2);
    ctx.lineTo(-6, headY - 10);
    ctx.lineTo(-1, headY - 4);
    ctx.moveTo(2, headY - 2);
    ctx.lineTo(4, headY - 10);
    ctx.lineTo(6.5, headY - 3);
    ctx.fill();
    ctx.stroke();
  }

  // Subtle curved obsidian horns erupting during P03 深渊半魔 & 「魔魂解放」
  if (showDemonHorns) {
    ctx.fillStyle = '#18141A';
    ctx.strokeStyle = isHalfDemon && !demonUltActive ? '#E879F9' : '#FF5400';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-3.2, headY - 2.5);
    ctx.quadraticCurveTo(-9.5, headY - 10, -7.2, headY - 15.5);
    ctx.quadraticCurveTo(-5, headY - 9, -1.6, headY - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(3.4, headY - 2.5);
    ctx.quadraticCurveTo(9.8, headY - 10, 7.6, headY - 15.5);
    ctx.quadraticCurveTo(5.2, headY - 9, 1.8, headY - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore(); // end flipped body

  // ── 10. SYNCED WEAPON RENDER (Crimson Longsword default / Twin Claws / Great Scythe) ──
  if (!hideWeapon) {
    const swingDir = comboStep === 2 ? -1 : 1;
    const idleTilt = weapon === 'dagger' ? 0.58 : weapon === 'scythe' ? -0.35 : 0.25;
    const weaponAngleOffset =
      actionState === 'windup'
        ? -0.95 * swingDir
        : actionState === 'active'
          ? swingDir * (-0.95 + swingProg * 2.15)
          : actionState === 'recovery'
            ? swingDir * (1.0 - swingProg * 0.65)
            : flipX < 0
              ? Math.PI - idleTilt - facing
              : idleTilt - facing;

    const handX = flipX * 7;
    const handY = torsoY + 9;

    ctx.save();
    ctx.translate(handX, handY);
    if (actionState === 'idle') {
      // Natural heroic slanted carry pose flipped cleanly left/right
      ctx.scale(flipX, 1);
      ctx.rotate(weapon === 'dagger' ? -0.62 + breathe * 0.04 : weapon === 'scythe' ? -0.88 + breathe * 0.03 : 0.14);
    } else {
      ctx.rotate(facing + weaponAngleOffset);
    }

    if (weapon === 'claws') {
      // 猩红双爪 — Twin curved crimson-iron talon gauntlets
      for (const offsetY of [-4.5, 4.5]) {
        ctx.save();
        ctx.translate(2, offsetY);
        ctx.fillStyle = '#1E1C21';
        ctx.strokeStyle = '#0B0A0D';
        ctx.lineWidth = 1.6;
        ctx.fillRect(0, -2.5, 6, 5);
        ctx.strokeRect(0, -2.5, 6, 5);
        ctx.fillStyle = demonUltActive ? '#FF7B39' : '#E34A45';
        ctx.strokeStyle = '#0B0A0D';
        ctx.lineWidth = 1.3;
        for (const tOff of [-2.2, 0, 2.2]) {
          ctx.beginPath();
          ctx.moveTo(5, tOff - 0.8);
          ctx.lineTo(15 + (isHeavy ? 4 : 0), tOff + (tOff * 0.45));
          ctx.lineTo(5, tOff + 1.0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    } else if (weapon === 'scythe') {
      // 深渊巨镰 — Dark-iron polearm & crescent crimson-rimmed blade
      ctx.strokeStyle = '#0B0A0D';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.lineTo(24, -1);
      ctx.stroke();
      ctx.strokeStyle = '#47424F';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.lineTo(24, -1);
      ctx.stroke();

      // Bronze collar
      ctx.fillStyle = '#9C7A4C';
      ctx.strokeStyle = '#0B0A0D';
      ctx.lineWidth = 1.4;
      ctx.fillRect(19, -4, 5, 6);
      ctx.strokeRect(19, -4, 5, 6);

      // Hooked abyssal crescent blade
      ctx.fillStyle = '#1E1C21';
      ctx.strokeStyle = '#0B0A0D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, -2);
      ctx.quadraticCurveTo(31, -16, 13, -24);
      ctx.quadraticCurveTo(22, -11, 16, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing crimson-violet razor edge
      ctx.strokeStyle = demonUltActive ? '#FF6B2B' : '#C084FC';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(21, -4);
      ctx.quadraticCurveTo(27, -14, 14, -22);
      ctx.stroke();
    } else {
      // Form-synced Sword Visual: P04 Golden Holy Sword / P02 Wide Crimson Demonblade / P05 Emerald Rune Blade / Default Barbed Sword
      const bladeLen = isHeavy ? 36 : isDemonBlade || isHalfDemon ? 33 : 29;

      ctx.fillStyle = isSacred ? '#EAB308' : isWolf ? '#10B981' : '#9E1B24';
      ctx.strokeStyle = '#0B0A0D';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-7, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isSacred ? '#FEF3C7' : '#2B1E1A';
      ctx.fillRect(-5, -1.8, 7, 3.6);
      ctx.strokeRect(-5, -1.8, 7, 3.6);

      ctx.fillStyle = isSacred ? '#FACC15' : isWolf ? '#34D399' : '#9C7A4C';
      ctx.strokeStyle = '#0B0A0D';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(1, -7.6);
      ctx.lineTo(4.4, -5.2);
      ctx.lineTo(5, 0);
      ctx.lineTo(4.4, 5.2);
      ctx.lineTo(1, 7.6);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isSacred ? '#FEF08A' : isDemonBlade ? '#7F1D1D' : isHalfDemon ? '#2E1065' : '#1E1C21';
      ctx.strokeStyle = '#0B0A0D';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(4, isDemonBlade ? -4.2 : -3.2);
      ctx.lineTo(12, isDemonBlade ? -4.5 : -3.6);
      ctx.lineTo(14.5, -6.4);
      ctx.lineTo(17.5, -3.2);
      ctx.lineTo(20.5, -5.9);
      ctx.lineTo(23.5, -2.8);
      ctx.lineTo(bladeLen, 0);
      ctx.lineTo(22, isDemonBlade ? 4.2 : 3.2);
      ctx.lineTo(4, isDemonBlade ? 4.5 : 3.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Core vein energy color matches form
      ctx.strokeStyle = demonUltActive
        ? '#FFE082'
        : isSacred
          ? '#FFFFFF'
          : isWolf
            ? '#34D399'
            : isHalfDemon
              ? '#E879F9'
              : '#EF4444';
      ctx.lineWidth = demonUltActive || isDemonBlade ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(bladeLen - 5, 0);
      ctx.stroke();

      if (demonUltActive || isDemonBlade || isSacred) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = isSacred
          ? `rgba(253, 224, 71, ${0.48 + pulse * 0.28})`
          : `rgba(255, 102, 42, ${0.52 + pulse * 0.3})`;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(bladeLen - 3, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  ctx.restore();
}
