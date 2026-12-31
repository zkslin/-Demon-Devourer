import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Crosshair, Flame, Pause, Trophy, Volume2, VolumeX } from 'lucide-react';
import {
  BUILD_TAG_META,
  CORRUPTION_STAGE_META,
  ELEMENT_INFO,
  FORM_META,
  GEAR_SLOT_LABELS,
  RARITY_META,
  WEAPON_META,
  WEAPON_ORDER,
} from '../game/data';
import { getGearRaritySpec } from '../game/rarityConfig';
import { HudSnapshot, WeaponType } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onToggleHitboxDebug: () => void;
  onPause: () => void;
  onTriggerUlt: () => void;
  onSwitchWeapon: (weapon: WeaponType) => void;
  onClaimRewardAltar: () => void;
  onClaimRewardChest: () => void;
}

const CORRUPTION_EMBERS = [
  { left: '10%', drift: '-3px', dur: '1.2s', delay: '0s' },
  { left: '24%', drift: '5px', dur: '1.45s', delay: '0.25s' },
  { left: '38%', drift: '-4px', dur: '1.1s', delay: '0.5s' },
  { left: '52%', drift: '4px', dur: '1.35s', delay: '0.15s' },
  { left: '66%', drift: '-5px', dur: '1.25s', delay: '0.6s' },
  { left: '80%', drift: '3px', dur: '1.5s', delay: '0.35s' },
  { left: '91%', drift: '-2px', dur: '1.15s', delay: '0.7s' },
];

const MAGMA_BUBBLES = [
  { left: '22%', size: 5, dur: '2.0s', delay: '0s', dx: '3px' },
  { left: '38%', size: 7, dur: '2.4s', delay: '0.5s', dx: '-3px' },
  { left: '52%', size: 4, dur: '1.8s', delay: '1.0s', dx: '4px' },
  { left: '66%', size: 6, dur: '2.3s', delay: '0.25s', dx: '-4px' },
  { left: '76%', size: 4, dur: '1.9s', delay: '1.35s', dx: '2px' },
];

const HORN_FLAMES = [
  { left: '16px', top: '16px', drift: '-4px', dur: '0.8s', delay: '0s' },
  { left: '22px', top: '13px', drift: '3px', dur: '0.95s', delay: '0.28s' },
  { left: '94px', top: '16px', drift: '4px', dur: '0.82s', delay: '0.12s' },
  { left: '88px', top: '13px', drift: '-3px', dur: '0.92s', delay: '0.4s' },
];

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  onToggleMute,
  onToggleHitboxDebug,
  onPause,
  onTriggerUlt,
  onSwitchWeapon,
  onClaimRewardAltar,
  onClaimRewardChest,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const formInfo = FORM_META[hud.form];
  const cursePct = Math.max(0, Math.min(100, hud.curse));
  const curseHigh = hud.curse >= 71;
  const curseMid = hud.curse >= 31 && hud.curse < 71;
  const [weaponLockToast, setWeaponLockToast] = useState(false);
  const lockTimerRef = useRef<number | null>(null);

  const triggerWeaponLockToast = () => {
    setWeaponLockToast(true);
    if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
    lockTimerRef.current = window.setTimeout(() => setWeaponLockToast(false), 2200);
  };

  useEffect(() => {
    return () => {
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (hud.canSwitchWeapon) setWeaponLockToast(false);
  }, [hud.canSwitchWeapon]);

  return (
    <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
      {/* Top Row: Player Vitality + Boss Bar + Dungeon Node Status */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Shattered Blood-Vial HP + Weapon Switch + Demon-Thorn Corruption */}
        <div className="w-60 lg:w-68 shrink-0 space-y-2.5">
          <div className="gothic-panel-bg relative border border-[#8C6D46]/85 px-3 py-2.5 shadow-[inset_0_0_24px_rgba(0,0,0,0.85),0_10px_24px_rgba(0,0,0,0.65)]">
            <div className="pointer-events-none absolute inset-[2px] border border-[#8C6D46]/35" aria-hidden="true" />
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-serif font-bold tracking-wide text-[#f3dfb6] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                {formInfo.name}
              </span>
              <span className="font-mono-num font-semibold text-[#fecaca] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                HP {hud.hp}/{hud.maxHp}
              </span>
            </div>

            {/* Shattered Black-Iron Crimson Blood-Vial Tube */}
            <div className="relative h-5 rounded-[3px] bg-[#12090b] border-[1.5px] border-[#3d312a] shadow-[inset_0_3px_8px_rgba(0,0,0,0.95),0_0_0_1px_#090607,0_2px_10px_rgba(180,20,30,0.28)] overflow-hidden">
              {/* Liquid crimson fill with animated wave highlight */}
              <div
                className="relative h-full transition-[width] duration-150 overflow-hidden"
                style={{
                  width: `${hpPct}%`,
                  background: 'linear-gradient(180deg, #ff5864 0%, #c81927 32%, #7f0d16 76%, #4a060b 100%)',
                }}
              >
                {/* Animated wave highlight along upper surface of blood vial */}
                <svg
                  viewBox="0 0 240 16"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="gothic-blood-wave absolute top-0 left-0 h-3 w-[200%] opacity-55"
                >
                  <path
                    d="M0 7 Q15 1 30 7 T60 7 T90 7 T120 7 T150 7 T180 7 T210 7 T240 7 V0 H0 Z"
                    fill="#ffd1d6"
                  />
                </svg>
                {/* Bright inner front edge */}
                <div className="absolute inset-y-0 right-0 w-[3px] bg-[#ff9ca3]/85 shadow-[0_0_8px_#ff4d5a]" />
              </div>

              {/* Glass tube specular gleam */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[2px] left-1 right-1 h-[3px] rounded-full bg-gradient-to-r from-white/25 via-white/10 to-white/20"
              />

              {/* Shattered black-iron framing ribs & hairline glass cracks */}
              <svg
                viewBox="0 0 220 20"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full"
              >
                <path d="M52 0 L50 9 L55 20" stroke="#0d090a" strokeWidth="1.6" fill="none" />
                <path d="M50 9 L44 12" stroke="#8C6D46" strokeOpacity="0.45" strokeWidth="0.8" fill="none" />
                <path d="M112 0 L115 11 L110 20" stroke="#0d090a" strokeWidth="1.7" fill="none" />
                <path d="M115 11 L122 14" stroke="#8C6D46" strokeOpacity="0.42" strokeWidth="0.8" fill="none" />
                <path d="M168 0 L166 8 L171 20" stroke="#0d090a" strokeWidth="1.5" fill="none" />
                {/* Iron end caps */}
                <rect x="0" y="0" width="5" height="20" fill="#211b19" stroke="#8C6D46" strokeWidth="0.8" />
                <rect x="215" y="0" width="5" height="20" fill="#211b19" stroke="#8C6D46" strokeWidth="0.8" />
              </svg>

              {/* High-contrast inner value readout */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] font-mono-num font-bold text-[#fff5f5] drop-shadow-[0_1px_2px_rgba(0,0,0,0.98)]">
                {Math.round(hpPct)}%
              </div>
            </div>

            {/* Three Sources Live Combat State */}
            <div className="mt-2 pt-1.5 border-t border-[#8C6D46]/25 text-[11px]">
              {hud.form === 'wolf' && (
                <div>
                  <div className="flex items-center justify-between text-[#fbbf24]">
                    <span>狩猎本能</span>
                    <span className="font-mono-num">
                      {hud.enhancedReady ? '强化撕裂就绪!' : `${hud.instinctStacks} / 4 层`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    {[0, 1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className={`h-1.5 flex-1 border border-[#0b0809] ${
                          hud.enhancedReady || idx < hud.instinctStacks ? 'bg-[#f59e0b]' : 'bg-[#211b20]'
                        }`}
                      />
                    ))}
                  </div>
                  {hud.instinctStacks > 0 && !hud.enhancedReady && (
                    <div className="w-full h-0.5 bg-[#1d1924] mt-1">
                      <div
                        className="h-full bg-[#fbbf24]/80"
                        style={{ width: `${Math.min(100, (hud.instinctTimer / hud.instinctMaxTimer) * 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {hud.form === 'sacred' && (
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#fde047]">守序之誓</span>
                    <span className="font-mono-num text-[#fef08a]">
                      {hud.oathState === 'judgment' ? `审判就绪 ${hud.oathTimer.toFixed(1)}s` : '闪避敌招以履约'}
                    </span>
                  </div>
                  {hud.oathState === 'judgment' && (
                    <div className="w-full h-1 bg-[#1d1924] mt-1">
                      <div
                        className="h-full bg-[#facc15]"
                        style={{ width: `${Math.min(100, (hud.oathTimer / hud.oathMaxTimer) * 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {hud.form === 'demon' && (
                <div className="flex items-center justify-between">
                  <span className="text-[#f87171]">渊铁重剑契约</span>
                  <span className="font-mono-num text-[#fecaca]">
                    {hud.isRecoveryLocked ? '偿还硬直中...' : '破限斩击 74px'}
                  </span>
                </div>
              )}

              {hud.form === 'pact' && (
                <div className="flex items-center justify-between">
                  <span className="text-[#fb7185]">猩红契印</span>
                  <span className="font-mono-num text-[#ffe4e6]">轻度魔化 · 蚀锋疾斩</span>
                </div>
              )}

              {hud.form === 'half_demon' && (
                <div className="flex items-center justify-between">
                  <span className="text-[#c084fc]">深渊半魔</span>
                  <span className="font-mono-num text-[#f3e8ff]">重度魔化 · 暗翼裂斩</span>
                </div>
              )}

              {hud.form === 'human' && (
                <div className="flex items-center justify-between text-[#E8DEC8]">
                  <span>武器流派</span>
                  <span className="text-[#f3dfb6]">{WEAPON_META[hud.weapon].name}</span>
                </div>
              )}
            </div>

            {/* Switchable 3-Weapon Bar (Keys 1 / 2 / 3 in safe rooms or cleared rooms) */}
            <div className="mt-2 pt-1.5 border-t border-[#8C6D46]/25 pointer-events-auto">
              <div className="flex items-center justify-between gap-1">
                {WEAPON_ORDER.map((w) => {
                  const info = WEAPON_META[w];
                  const active = hud.weapon === w;
                  const locked = !active && !hud.canSwitchWeapon;
                  return (
                    <button
                      key={w}
                      type="button"
                      onMouseEnter={() => {
                        if (locked) triggerWeaponLockToast();
                      }}
                      onClick={() => {
                        if (locked) {
                          triggerWeaponLockToast();
                          onSwitchWeapon(w);
                          return;
                        }
                        onSwitchWeapon(w);
                      }}
                      title={
                        locked
                          ? '战斗中无法切换武器，请先清空当前房间'
                          : `${info.name}（${info.hotkey}）：${info.passive}`
                      }
                      className={`flex-1 px-1 py-1 text-[10px] font-semibold border transition-all whitespace-nowrap rounded-[2px] ${
                        active
                          ? 'bg-gradient-to-b from-[#3a2614] to-[#1e130b] border-[#d9a756] text-[#fef3c7] shadow-[0_0_8px_rgba(217,167,86,0.28)]'
                          : hud.canSwitchWeapon
                            ? 'bg-[#120e12] border-[#52402b] text-[#E8DEC8] hover:border-[#C8A878] cursor-pointer'
                            : 'bg-[#0c0a0d] border-[#261f24] text-[#6f676c] cursor-not-allowed'
                      }`}
                    >
                      <span className="font-mono-num mr-0.5">{info.hotkey}</span>
                      {info.shortName}
                    </button>
                  );
                })}
              </div>
              {hud.scytheChargeProgress > 0 && (
                <div className="w-full h-1 bg-[#1c1822] mt-1.5 overflow-hidden border border-[#3a2d33]">
                  <div
                    className="h-full transition-[width] duration-75"
                    style={{
                      width: `${Math.round(hud.scytheChargeProgress * 100)}%`,
                      backgroundColor: hud.demonUltTimer > 0 ? '#FF5400' : '#9D4EDD',
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Persistent Abyss Pact Depth Badge */}
          <div
            className={`px-3 py-1 border flex items-center justify-between text-[11px] font-mono-num rounded-[2px] ${
              hud.abyssDepth > 0
                ? 'bg-gradient-to-r from-[#240f13]/95 to-[#160b0e]/95 border-[#C8A878] text-[#fde68a] shadow-[0_0_12px_rgba(255,84,0,0.22)]'
                : 'gothic-panel-bg border-[#6B5338]/70 text-[#b8aa96]'
            }`}
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <Flame className={`w-3.5 h-3.5 ${hud.abyssDepth > 0 ? 'text-[#FF5400]' : 'text-[#8C6D46]'}`} />
              深渊深度 {hud.abyssDepth}
            </span>
            <span className={hud.abyssDepth > 0 ? 'text-[#FF8A2B]' : 'text-[#8c8277]'}>
              {hud.abyssDepth > 0 ? `余烬 +${hud.abyssDepth * 15}%` : '标准难度'}
            </span>
          </div>

          {/* Demon-Thorn Entwined Corruption Bar (Dynamic flames at >=31 and >=71) */}
          <div
            className={`relative px-3 py-2 border rounded-[2px] transition-shadow duration-300 ${
              curseHigh
                ? 'bg-[#190811]/95 border-[#FF1E42] shadow-[0_0_18px_rgba(255,30,66,0.42),inset_0_0_18px_rgba(120,12,24,0.6)]'
                : curseMid
                  ? 'bg-[#150b1c]/95 border-[#9D4EDD] shadow-[0_0_14px_rgba(157,78,221,0.34),inset_0_0_16px_rgba(62,18,98,0.5)]'
                  : 'gothic-panel-bg border-[#6B4E6E]/75'
            }`}
          >
            {/* Dynamic Flame / Ember Particles Rising Along Border at >=31 and >=71 */}
            {(curseMid || curseHigh) && (
              <div aria-hidden="true" className="pointer-events-none absolute -top-2 inset-x-1 h-4 overflow-visible">
                {CORRUPTION_EMBERS.map((em, idx) => (
                  <span
                    key={idx}
                    className="gothic-thorn-ember absolute bottom-0 rounded-full"
                    style={
                      {
                        left: em.left,
                        width: curseHigh ? '5px' : '4px',
                        height: curseHigh ? '7px' : '5px',
                        backgroundColor: curseHigh
                          ? idx % 2 === 0
                            ? '#FF1E42'
                            : '#FF5400'
                          : idx % 2 === 0
                            ? '#9D4EDD'
                            : '#D8B4FE',
                        boxShadow: curseHigh
                          ? '0 0 8px rgba(255, 84, 0, 0.9)'
                          : '0 0 7px rgba(157, 78, 221, 0.85)',
                        animationDelay: em.delay,
                        '--ember-drift': em.drift,
                        '--ember-dur': em.dur,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] mb-1">
              <span
                className="font-serif font-bold tracking-wide"
                style={{ color: CORRUPTION_STAGE_META[hud.corruptionStage].color }}
              >
                腐蚀 · {CORRUPTION_STAGE_META[hud.corruptionStage].label}
              </span>
              <span className="font-mono-num text-[#e7ddd0]">{hud.curse} / 100</span>
            </div>

            {/* Purple-black demon-thorn entwined groove */}
            <div className="relative h-3 rounded-[2px] bg-[#0e0713] border border-[#3e224d] overflow-visible shadow-[inset_0_2px_6px_rgba(0,0,0,0.95)]">
              <div
                className="h-full transition-[width] duration-200 rounded-[1px]"
                style={{
                  width: `${cursePct}%`,
                  background: curseHigh
                    ? 'linear-gradient(90deg, #581c87 0%, #9D4EDD 35%, #E62E2E 72%, #FF5400 100%)'
                    : curseMid
                      ? 'linear-gradient(90deg, #2e1065 0%, #7E22CE 55%, #C084FC 100%)'
                      : 'linear-gradient(90deg, #1f1429 0%, #581c87 100%)',
                }}
              />
              {/* Threshold ticks at 31 and 71 */}
              <div className="absolute top-0 bottom-0 w-[1.5px] bg-[#D8B4FE]/70" style={{ left: '31%' }} />
              <div className="absolute top-0 bottom-0 w-[1.5px] bg-[#FF5400]/85" style={{ left: '71%' }} />

              {/* Inline SVG demon-thorns twining around groove */}
              <svg
                viewBox="0 0 220 14"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute -top-[2px] -bottom-[2px] left-0 w-full h-[calc(100%+4px)]"
              >
                <path
                  d="M0 11 Q20 1 42 10 T84 4 T126 11 T168 3 T220 9"
                  stroke={curseHigh ? '#FF5400' : curseMid ? '#A855F7' : '#35223D'}
                  strokeWidth="1.2"
                  strokeOpacity={curseHigh ? '0.85' : curseMid ? '0.72' : '0.65'}
                  fill="none"
                />
                {/* Little thorn spikes */}
                <path d="M22 4 L25 0 L28 5 M64 9 L67 14 L70 9 M108 5 L111 0 L114 5 M152 10 L155 14 L158 10 M194 4 L197 0 L200 5" stroke="#180d1d" strokeWidth="1.3" fill={curseHigh ? '#FF1E42' : '#581c87'} />
              </svg>
            </div>

            {hud.contractCurse && (
              <div
                className="mt-1.5 pt-1 border-t border-[#8C6D46]/25 text-[10px] leading-snug"
                title={`${hud.contractCurse.bonusLabel} / ${hud.contractCurse.penaltyLabel}`}
              >
                <span className="text-[#fbbf24] font-semibold">
                  {hud.contractCurse.name}
                  {hud.contractCurse.devoured ? '（已吞噬·收益翻倍）' : ''}
                </span>
                <div className="text-[#b8aa96] truncate">
                  {hud.contractCurse.bonusLabel} · <span className="text-[#fb7185]">{hud.contractCurse.penaltyLabel}</span>
                </div>
              </div>
            )}
            {hud.demonAvatarActive && (
              <div className="mt-1 text-[10px] font-semibold text-[#ff6b6b]">
                恶魔化身激活：生命上限 30%，普攻吸血、范围 +30%、暴击强化
              </div>
            )}
          </div>

          {/* Iron Guard & Active CSV Buff Notices */}
          {(hud.ironGuardTimer > 0 || hud.shield > 0 || hud.ghostStepTimer > 0 || hud.nightfallTimer > 0) && (
            <div className="space-y-1">
              {hud.shield > 0 && (
                <div className="bg-[#082f49]/88 border border-[#38bdf8] px-2.5 py-1 text-[11px] text-[#bae6fd] font-mono-num rounded-[2px]">
                  血债护盾：{hud.shield}
                </div>
              )}
              {hud.nightfallTimer > 0 && (
                <div className="bg-[#2e1065]/88 border border-[#c084fc] px-2.5 py-1 text-[11px] text-[#e9d5ff] font-mono-num rounded-[2px]">
                  夜幕剑气：{hud.nightfallTimer.toFixed(1)}s
                </div>
              )}
              {hud.ghostStepTimer > 0 && (
                <div className="bg-[#1e1b2e]/88 border border-[#a78bfa] px-2.5 py-1 text-[11px] text-[#ddd6fe] font-mono-num rounded-[2px]">
                  鬼步加速：{hud.ghostStepTimer.toFixed(1)}s
                </div>
              )}
              {hud.ironGuardTimer > 0 && (
                <div className="bg-[#120e12]/88 border border-[#8C6D46]/70 px-2.5 py-1 text-[11px] text-[#e7ddd0] font-mono-num rounded-[2px]">
                  铁王戒护体：减伤 35% ({hud.ironGuardTimer.toFixed(1)}s)
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Boss HP Bar or Transient Room Banner */}
        <div className="flex-1 max-w-md flex flex-col items-center">
          {hud.boss && (
            <div className="w-full gothic-panel-bg border border-[#9f2d2d] px-4 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.8),0_0_18px_rgba(230,46,46,0.2)]">
              <div className="flex items-baseline justify-between mb-1">
                <span className="text-sm font-bold font-serif gothic-title tracking-wider">{hud.boss.name}</span>
                <span className="text-[11px] text-[#fca5a5] font-mono-num">
                  {hud.boss.subtitle} · {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="w-full h-3 bg-[#140a0d] border border-[#5e2228] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#7f0d16] via-[#dc2626] to-[#ff4d5a] transition-[width] duration-75"
                  style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
                />
              </div>
              <div className="w-full h-1 bg-[#18141c] mt-1 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#b45309] to-[#facc15]"
                  style={{ width: `${Math.min(100, (hud.boss.stagger / hud.boss.maxStagger) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hud.bannerText && !hud.boss && (
            <div className="mt-1 flex flex-col items-center pointer-events-none select-none">
              {/* Gently bobbing golden directional chevron */}
              <svg
                viewBox="0 0 28 16"
                fill="none"
                aria-hidden="true"
                className="gothic-banner-arrow w-6 h-3.5 mb-0.5 drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]"
              >
                <path
                  d="M4 11 L14 3 L24 11"
                  stroke="#FDE68A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M9 14 L14 9 L19 14"
                  stroke="#C8A878"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              {/* Soft left/right-fading dark mist banner with top & bottom gold hairlines only */}
              <div className="relative px-12 py-1.5 min-w-[260px] flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(10,7,11,0) 0%, rgba(10,7,11,0.78) 24%, rgba(10,7,11,0.86) 50%, rgba(10,7,11,0.78) 76%, rgba(10,7,11,0) 100%)',
                  }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-[1px]"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(200,168,120,0.78) 28%, rgba(253,230,138,0.92) 50%, rgba(200,168,120,0.78) 72%, transparent 100%)',
                  }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 inset-x-0 h-[1px]"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(200,168,120,0.78) 28%, rgba(253,230,138,0.92) 50%, rgba(200,168,120,0.78) 72%, transparent 100%)',
                  }}
                />
                <span className="relative z-10 text-sm font-serif gothic-title tracking-[0.14em] whitespace-nowrap">
                  {hud.bannerText}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Dungeon Progress & Quick Controls */}
        <div className="flex items-start gap-2">
          <div className="gothic-panel-bg border border-[#8C6D46]/80 px-3.5 py-2 text-right shadow-[0_8px_20px_rgba(0,0,0,0.65)]">
            <div className="text-xs font-serif font-bold text-[#f3dfb6] tracking-wide">
              {hud.floorName} · {hud.roomName}
            </div>
            <div className="flex items-center justify-end gap-2 mt-1 text-[11px] text-[#b8aa96] font-mono-num">
              <span>进度 {hud.roomIndex + 1}/{hud.totalRooms}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#fbbf24]">恶魔余烬 +{hud.soulsEarned}</span>
              {hud.gamepadConnected && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#38bdf8]">手柄已连接</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1 pointer-events-auto">
            <button
              type="button"
              onClick={onPause}
              title="暂停 (Esc)"
              className="gothic-iron-btn p-2 text-[#f3dfb6]"
            >
              <Pause className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? '当前已静音，点击开启音效' : '当前音效开启，点击静音'}
              aria-label={muted ? '解除静音' : '静音'}
              className={`flex items-center gap-1 px-2 py-1.5 border text-[10px] font-semibold transition-all cursor-pointer whitespace-nowrap rounded-[3px] ${
                muted
                  ? 'bg-[#2a1218]/95 border-[#f43f5e]/85 text-[#fda4af] hover:border-[#fb7185]'
                  : 'gothic-iron-btn text-[#f3dfb6]'
              }`}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 shrink-0" /> : <Volume2 className="w-3.5 h-3.5 shrink-0" />}
              <span>{muted ? '静音' : '音效'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleHitboxDebug}
              title="判定框调试 (F3 / Tab)"
              className={`p-2 border cursor-pointer rounded-[3px] transition-all ${
                hud.hitboxDebug
                  ? 'bg-[#082f49]/90 border-[#38bdf8] text-[#bae6fd]'
                  : 'gothic-iron-btn text-[#f3dfb6]'
              }`}
            >
              <Crosshair className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Top-Right Non-Blocking Slide-In Unlock Banner */}
      {hud.achievementToast && (
        <div
          key={hud.achievementToast.id}
          className="toast-slide-in gothic-panel-bg fixed top-24 right-4 md:right-5 z-20 max-w-xs flex items-center gap-2.5 px-3.5 py-2.5 border border-[#C8A878] shadow-[0_10px_30px_rgba(0,0,0,0.8),0_0_18px_rgba(200,168,120,0.3)] pointer-events-none"
        >
          {hud.achievementToast.kind === 'bestiary' ? (
            <BookOpen className="w-4 h-4 text-[#93c5fd] shrink-0" />
          ) : (
            <Trophy className="w-4 h-4 text-[#fbbf24] shrink-0" />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#fef3c7]">
              <span className="text-[#C8A878]">{hud.achievementToast.label ?? '成就解锁'}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{hud.achievementToast.title}</span>
            </div>
            <div className="text-[10px] text-[#d6ccb8] truncate mt-0.5">
              {hud.achievementToast.desc}
              {hud.achievementToast.rewardSouls > 0 || hud.achievementToast.rewardEmbers > 0 ? (
                <span className="ml-1 font-mono-num text-[#fbbf24]">
                  (+{hud.achievementToast.rewardSouls}魂 / +{hud.achievementToast.rewardEmbers}余烬)
                </span>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Nearby Unidentified Gear Card */}
      {hud.nearbyLoot && (() => {
        const lootSpec = getGearRaritySpec(hud.nearbyLoot.rarity);
        return (
        <div className={`gothic-panel-bg ${lootSpec.cardClass} self-center mb-16 border px-4 py-2.5 shadow-2xl min-w-[270px] max-w-sm`}>
          <div className="flex items-center justify-between gap-3">
            <span className={`text-xs font-serif font-bold ${lootSpec.titleClass}`}>
              未鉴定魔器 · {hud.nearbyLoot.name}
            </span>
            <span className="text-[10px] text-[#b8aa96] whitespace-nowrap">
              {RARITY_META[hud.nearbyLoot.rarity].label} · {GEAR_SLOT_LABELS[hud.nearbyLoot.slot]}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[11px]">
            {hud.nearbyLoot.baseAtkFlat > 0 && (
              <span className="text-[#e5e7eb] font-mono-num">基础+{hud.nearbyLoot.baseAtkFlat}</span>
            )}
            {hud.nearbyLoot.corruption > 0 && (
              <span className="text-[#f43f5e] font-mono-num">腐蚀+{hud.nearbyLoot.corruption}</span>
            )}
            {hud.nearbyLoot.tags.map((t) => (
              <span key={t} style={{ color: BUILD_TAG_META[t].color }} className="text-[10px] font-semibold">
                [{BUILD_TAG_META[t].label}]
              </span>
            ))}
          </div>
          <div className="mt-1 space-y-0.5 text-[10px] text-[#c7b9a5]">
            {hud.nearbyLoot.affixes.map((a, idx) => (
              <div key={idx}>
                <span className="text-[#fde68a] font-medium">{a.label}</span>
                <span className="text-[#a89f93]"> · {a.summary}</span>
              </div>
            ))}
          </div>
          <div className="mt-1.5 pt-1 border-t border-[#8C6D46]/30 flex items-center justify-between text-[10px] text-[#fbbf24]">
            <span>[F] 收入恶魔收纳箱</span>
            <span className="text-[#9e9488]">局内不可穿戴</span>
          </div>
        </div>
        );
      })()}

      {/* Room-Clear Dual Rewards: raised 35px above bottom Demon Ult Orb */}
      {hud.screen === 'PLAYING' && (hud.rewardAltarAvailable || hud.rewardChestAvailable) && (
        <div className="pointer-events-auto fixed bottom-[134px] left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-3 z-20">
          {hud.rewardAltarAvailable && (
            <button
              type="button"
              onClick={onClaimRewardAltar}
              className="gothic-iron-btn gothic-iron-btn-gold px-4 py-2 text-xs font-serif font-bold tracking-wide text-[#fef3c7] cursor-pointer whitespace-nowrap shadow-[0_8px_22px_rgba(0,0,0,0.72)]"
            >
              净化祭坛 · 免费祝福
            </button>
          )}
          {hud.rewardChestAvailable && (
            <button
              type="button"
              onClick={onClaimRewardChest}
              className="gothic-iron-btn gothic-iron-btn-blood px-4 py-2 text-xs font-serif font-bold tracking-wide text-[#ffe4e6] cursor-pointer whitespace-nowrap shadow-[0_8px_22px_rgba(0,0,0,0.72)]"
            >
              恶魔宝箱 · +25腐蚀 | 额外祝福 +{hud.rewardChestSouls} 恶魔余烬
            </button>
          )}
        </div>
      )}

      {/* Weapon Lock Explanation Toast (shown near bottom when hovering/clicking locked 2/3 in combat) */}
      {weaponLockToast && hud.screen === 'PLAYING' && (
        <div className="pointer-events-none fixed bottom-[122px] left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-[3px] border border-[#d97706]/85 bg-[#160e10]/95 text-xs font-serif font-semibold text-[#fde68a] shadow-[0_8px_24px_rgba(0,0,0,0.85)] whitespace-nowrap">
          战斗中无法切换武器，请先清空当前房间
        </div>
      )}

      {/* Bottom-Center Anchored 84px Demon Liberation Soul Crystal Orb (nudged 6px lower to nestle into bottom edge) */}
      <div className="pointer-events-none fixed bottom-1.5 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center">
        <DemonUltOrb
          gauge={hud.demonGauge}
          timer={hud.demonUltTimer}
          duration={hud.demonUltDuration}
          onClick={onTriggerUlt}
        />
      </div>

      {/* Bottom Row: Skills (Left) & Build Summary (Right) flanking the centered Orb */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-end gap-1.5 sm:gap-2">
          <div className="h-[52px] min-w-[78px] px-2.5 border bg-gradient-to-b from-[#2b1d14]/95 to-[#140d0a]/95 border-[#C8A878]/85 text-[#fef3c7] flex flex-col items-center justify-center rounded-[2px] shadow-[inset_0_1px_0_rgba(255,230,170,0.2)] whitespace-nowrap shrink-0">
            <div className="text-[10px] font-mono-num text-[#fbbf24] leading-tight whitespace-nowrap">
              左键/J
            </div>
            <div className="text-xs font-serif font-bold mt-0.5 leading-tight whitespace-nowrap">
              {hud.weapon === 'claws' ? '五连抓' : hud.weapon === 'scythe' ? '横扫/旋风' : '三连击'}
            </div>
          </div>
          <SkillSlot label="闪避" hotkey="Space" cooldown={hud.dodgeCooldown} />
          <SkillSlot label="重击" hotkey="Q/右键" cooldown={hud.heavyCooldown} />
          <SkillSlot label="突进斩" hotkey="E" cooldown={hud.skillECooldown} />
          <SkillSlot label="切换形态" hotkey="R" cooldown={hud.switchCooldown} />
        </div>

        <div className="gothic-panel-bg flex flex-wrap items-center justify-end gap-3 border border-[#8C6D46]/80 px-4 py-2 text-[13px] shadow-xl">
          {hud.loadoutTags.length > 0 && (
            <>
              <div className="flex items-center gap-1.5">
                {hud.loadoutTags.map((tag) => (
                  <span
                    key={tag}
                    style={{ color: BUILD_TAG_META[tag].color }}
                    className="text-xs font-semibold"
                  >
                    [{BUILD_TAG_META[tag].label}]
                  </span>
                ))}
              </div>
              <span className="text-[#8C6D46]/55" aria-hidden="true">|</span>
            </>
          )}

          <span
            className={`font-mono-num text-xs ${
              hud.lockboxSealed ? 'text-[#fde047] font-semibold' : 'text-[#ede8df]'
            }`}
            title={
              hud.lockboxSealed
                ? '已通过魂印封存，即使死亡也可带出全部战利品'
                : '通关或祭坛封存可带出全部；死亡保底带出最高品质 1 件'
            }
          >
            收纳箱 {hud.lockboxCount}
            {hud.lockboxSealed ? '·已封存' : ''}
          </span>

          <span className="text-[#8C6D46]/55" aria-hidden="true">|</span>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[#d6ccb8]">元素:</span>
            {hud.primaryElement ? (
              <span style={{ color: ELEMENT_INFO[hud.primaryElement].color }} className="font-semibold">
                {ELEMENT_INFO[hud.primaryElement].name}
              </span>
            ) : (
              <span className="text-[#9e9488]">无</span>
            )}
            {hud.secondaryElement && (
              <>
                <span className="text-[#9e9488]">+</span>
                <span style={{ color: ELEMENT_INFO[hud.secondaryElement].color }} className="font-semibold">
                  {ELEMENT_INFO[hud.secondaryElement].name}
                </span>
              </>
            )}
          </div>

          {hud.curse > 0 && (
            <>
              <span className="text-[#8C6D46]/55" aria-hidden="true">|</span>
              <span className="text-[#fda4af] font-mono-num text-xs font-semibold">
                腐蚀 T{hud.curseTier} ({hud.curse})
              </span>
            </>
          )}

          {hud.activeSynergies.length > 0 && (
            <>
              <span className="text-[#8C6D46]/55" aria-hidden="true">|</span>
              <div className="flex items-center gap-1.5">
                {hud.activeSynergies.map((s) => (
                  <span key={s.id} title={s.summary} style={{ color: s.color }} className="text-xs font-semibold">
                    {s.name}
                  </span>
                ))}
              </div>
            </>
          )}

          {hud.upgrades.length > 0 && (
            <>
              <span className="text-[#8C6D46]/55" aria-hidden="true">|</span>
              <span className="text-[#f3dfb6] font-mono-num text-xs font-semibold">强化 {hud.upgrades.length}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const SkillSlot: React.FC<{ label: string; hotkey: string; cooldown: number }> = ({
  label,
  hotkey,
  cooldown,
}) => {
  const ready = cooldown <= 0.02;
  return (
    <div
      className={`h-[52px] min-w-[74px] px-2 border flex flex-col items-center justify-center rounded-[2px] whitespace-nowrap shrink-0 ${
        ready
          ? 'bg-gradient-to-b from-[#1e1718]/92 to-[#100c0e]/95 border-[#8C6D46]/70 text-[#f3dfb6] shadow-[inset_0_1px_0_rgba(200,168,120,0.16)]'
          : 'bg-[#0b090b]/85 border-[#2c2224] text-[#6e6664]'
      }`}
    >
      <div className="text-[10px] font-mono-num text-[#b8aa96] leading-tight whitespace-nowrap">
        {hotkey}
      </div>
      <div className="text-xs font-serif font-semibold mt-0.5 leading-tight whitespace-nowrap">
        {ready ? label : `${cooldown.toFixed(1)}s`}
      </div>
    </div>
  );
};

/* ── 4-Layer / 4-Phase Demon Liberation Soul Crystal Orb (84px diameter) ── */
const DemonUltOrb: React.FC<{
  gauge: number;
  timer: number;
  duration: number;
  onClick: () => void;
}> = ({ gauge, timer, duration, onClick }) => {
  const active = timer > 0;
  const ready = !active && gauge >= 100;
  const fillPct = active
    ? Math.max(0, Math.min(100, (timer / Math.max(1, duration)) * 100))
    : Math.max(0, Math.min(100, gauge));

  // Track charge ticks & 100% transition for animated feedback phases
  const prevGaugeRef = useRef(gauge);
  const prevReadyRef = useRef(ready);
  const [chargeFlashKey, setChargeFlashKey] = useState(0);
  const [sloshing, setSloshing] = useState(false);
  const [shockwaveKey, setShockwaveKey] = useState(0);

  useEffect(() => {
    let sloshTimer: number | null = null;
    if (!active && gauge > prevGaugeRef.current + 0.05) {
      setChargeFlashKey((k) => k + 1);
      setSloshing(true);
      sloshTimer = window.setTimeout(() => setSloshing(false), 450);
    }
    prevGaugeRef.current = gauge;
    return () => {
      if (sloshTimer !== null) window.clearTimeout(sloshTimer);
    };
  }, [gauge, active]);

  useEffect(() => {
    if (ready && !prevReadyRef.current) {
      setShockwaveKey((k) => k + 1);
    }
    prevReadyRef.current = ready;
  }, [ready]);

  // Countdown ring geometry (clockwise depleting burning flame ring during 8s Ult)
  const ringR = 47;
  const ringCircumference = 2 * Math.PI * ringR;
  const ringProgress = active ? Math.max(0, Math.min(1, timer / Math.max(1, duration))) : 0;
  const ringOffset = ringCircumference * (1 - ringProgress);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!ready}
      title="魔魂解放 · 恶魔降临 (V / L3)"
      className={`pointer-events-auto group relative w-[112px] h-[112px] flex items-center justify-center focus:outline-none ${
        ready ? 'cursor-pointer gothic-orb-breathe' : 'cursor-default'
      }`}
    >
      {/* Phase 2: One-shot gold-red shockwave ring when hitting 100% */}
      {shockwaveKey > 0 && (
        <span
          key={shockwaveKey}
          aria-hidden="true"
          className="gothic-orb-shockwave pointer-events-none absolute w-[86px] h-[86px] rounded-full border-[3px] border-[#FDE047] shadow-[0_0_24px_#FF5400,inset_0_0_16px_#FF1E42]"
        />
      )}

      {/* Ambient flame pulse halo when 100% ready or actively transformed */}
      {(ready || active) && (
        <span
          aria-hidden="true"
          className="gothic-orb-halo absolute inset-[4px] rounded-full pointer-events-none"
          style={{
            background: active
              ? 'radial-gradient(circle, rgba(255,243,199,0.5) 28%, rgba(255,84,0,0.42) 55%, transparent 76%)'
              : 'radial-gradient(circle, rgba(255,84,0,0.48) 34%, rgba(230,46,46,0.28) 60%, transparent 78%)',
            boxShadow: active
              ? '0 0 32px rgba(255, 160, 60, 0.78), 0 0 54px rgba(255, 60, 20, 0.5)'
              : '0 0 28px rgba(255, 84, 0, 0.72), 0 0 46px rgba(230, 46, 46, 0.45)',
          }}
        />
      )}

      {/* Phase 2: Rising crimson flame particles from BOTH demon horn tips at 100% */}
      {(ready || active) && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-visible">
          {HORN_FLAMES.map((hf, i) => (
            <span
              key={i}
              className="gothic-horn-flame absolute rounded-full"
              style={
                {
                  left: hf.left,
                  top: hf.top,
                  width: '5px',
                  height: '9px',
                  background: active
                    ? 'linear-gradient(180deg, #FFFBEB 0%, #FFAD66 50%, #FF3B1F 100%)'
                    : 'linear-gradient(180deg, #FEF08A 0%, #FF5400 58%, #B91C1C 100%)',
                  boxShadow: '0 0 10px rgba(255, 84, 0, 0.95)',
                  animationDelay: hf.delay,
                  '--ember-drift': hf.drift,
                  '--ember-dur': hf.dur,
                } as React.CSSProperties
              }
            />
          ))}
        </span>
      )}

      {/* Phase 3: Active 8s Clockwise-Depleting Burning Flame Countdown Ring */}
      {active && (
        <svg
          viewBox="0 0 112 112"
          className="pointer-events-none absolute inset-0 w-full h-full z-20 -rotate-90 drop-shadow-[0_0_8px_rgba(255,140,40,0.85)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="orbCountdownGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="45%" stopColor="#FF9E3D" />
              <stop offset="100%" stopColor="#FF2E1F" />
            </linearGradient>
          </defs>
          <circle
            cx="56"
            cy="56"
            r={ringR}
            fill="none"
            stroke="#2a110d"
            strokeWidth="4"
            strokeOpacity="0.65"
          />
          <circle
            cx="56"
            cy="56"
            r={ringR}
            fill="none"
            stroke="url(#orbCountdownGrad)"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeDasharray={ringCircumference}
            strokeDashoffset={ringOffset}
            className="transition-[stroke-dashoffset] duration-100 linear"
          />
        </svg>
      )}

      {/* ═══ Layer 1: Deep Black Recessed Pedestal Socket (84px core) ═══ */}
      <span
        className={`relative z-10 w-[84px] h-[84px] rounded-full overflow-hidden border-2 transition-colors duration-200 ${
          active
            ? 'border-[#FFF3C4] shadow-[inset_0_4px_20px_rgba(0,0,0,0.85),0_0_24px_rgba(255,140,40,0.8)]'
            : ready
              ? 'border-[#FDE047] shadow-[inset_0_4px_20px_rgba(0,0,0,0.88),0_0_22px_rgba(255,84,0,0.72)]'
              : 'border-[#59442E] shadow-[inset_0_6px_22px_rgba(0,0,0,0.98),0_8px_18px_rgba(0,0,0,0.88)]'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 42%, #1a0b0e 0%, #0d0608 62%, #050304 100%)',
        }}
      >
        {/* ═══ Layer 2: Dynamic SVG Lava Sine-Wave Liquid + 5 Rising Soul-Fire Bubbles ═══ */}
        <span
          className="absolute inset-x-0 bottom-0 transition-[height] duration-200 overflow-visible"
          style={{ height: `${fillPct}%` }}
        >
          {/* Undulating SVG sine wave crest along surface */}
          {fillPct > 1 && fillPct < 99.5 && (
            <svg
              viewBox="0 0 240 20"
              preserveAspectRatio="none"
              aria-hidden="true"
              className={`absolute -top-[9px] left-0 w-[200%] h-[12px] pointer-events-none ${
                sloshing || active ? 'gothic-orb-wave-fast' : 'gothic-orb-wave'
              }`}
            >
              <path
                d={
                  sloshing
                    ? 'M0 10 Q15 0 30 10 T60 10 T90 10 T120 10 T150 10 T180 10 T210 10 T240 10 V20 H0 Z'
                    : 'M0 10 Q15 4 30 10 T60 10 T90 10 T120 10 T150 10 T180 10 T210 10 T240 10 V20 H0 Z'
                }
                fill={active ? '#FFF1C2' : '#FF5400'}
                fillOpacity={active ? '0.92' : '0.88'}
              />
            </svg>
          )}

          {/* Liquid body gradient (#590D0D -> #FF5400, or platinum crimson during Ult) */}
          <span
            className="absolute inset-0 overflow-hidden"
            style={{
              background: active
                ? 'linear-gradient(180deg, #FFF7D6 0%, #FFAD42 24%, #FF5400 58%, #991B1B 92%, #590D0D 100%)'
                : ready
                  ? 'linear-gradient(180deg, #FF7A1A 0%, #E02F1B 38%, #8F1111 76%, #590D0D 100%)'
                  : 'linear-gradient(180deg, #FF5400 0%, #B91C1C 40%, #590D0D 85%, #2D0507 100%)',
              boxShadow: active
                ? 'inset 0 2px 12px rgba(255,250,220,0.75)'
                : 'inset 0 2px 10px rgba(255,140,60,0.45)',
            }}
          >
            {/* 5 Tiny Orange-Red Rising Soul-Fire Bubbles */}
            {fillPct > 6 &&
              MAGMA_BUBBLES.map((b, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className="gothic-magma-bubble absolute -bottom-2 rounded-full pointer-events-none"
                  style={
                    {
                      left: b.left,
                      width: `${b.size}px`,
                      height: `${b.size}px`,
                      background: active
                        ? 'radial-gradient(circle at 35% 35%, #FFFFFF, #FFE484 58%, #FF5400)'
                        : 'radial-gradient(circle at 35% 35%, #FEF08A, #FF5400 68%, #7F0D16)',
                      boxShadow: '0 0 6px rgba(255, 110, 30, 0.9)',
                      animationDelay: b.delay,
                      '--bubble-dur': b.dur,
                      '--bubble-dx': b.dx,
                    } as React.CSSProperties
                  }
                />
              ))}
          </span>
        </span>

        {/* Phase 1: Vertical bright-orange charge pillar flash inside sphere */}
        {chargeFlashKey > 0 && !active && (
          <span
            key={chargeFlashKey}
            aria-hidden="true"
            className="gothic-charge-pillar pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[26px]"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255,168,60,0.92) 45%, rgba(255,248,200,0.95) 50%, rgba(255,168,60,0.92) 55%, transparent 100%)',
              filter: 'blur(1px)',
            }}
          />
        )}

        {/* ═══ Layer 3: Upper Glass Crescent Specular Highlight ═══ */}
        <svg
          viewBox="0 0 84 84"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <path
            d="M18 32 C20 18, 32 10, 48 11 C36 14, 26 22, 22 36 C21 39, 17 37, 18 32 Z"
            fill="#FFFFFF"
            fillOpacity="0.46"
          />
          <circle cx="29" cy="18" r="2.2" fill="#FFFFFF" fillOpacity="0.65" />
          <path
            d="M22 68 C34 78, 56 78, 68 65"
            stroke="#FF9C54"
            strokeOpacity={active ? '0.65' : '0.28'}
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_-12px_20px_rgba(0,0,0,0.72)]"
        />

        {/* Crisp Centered Metallic 'V' + 魔魂解放 Sub-label */}
        <span className="relative z-10 h-full w-full flex flex-col items-center justify-center leading-none px-1 gap-0.5">
          {active ? (
            <>
              <span
                className="font-mono-num text-[18px] font-extrabold text-[#FFFBEB] whitespace-nowrap"
                style={{ textShadow: '0 2px 6px rgba(0,0,0,0.98), 0 0 10px rgba(255,140,40,0.85)' }}
              >
                {timer.toFixed(1)}s
              </span>
              <span
                className="text-[9px] font-serif font-bold tracking-[0.12em] text-[#FFE8A3] whitespace-nowrap"
                style={{ textShadow: '0 1px 4px rgba(0,0,0,0.98)' }}
              >
                魔魂解放
              </span>
            </>
          ) : (
            <>
              <span
                className="gothic-title font-serif text-[28px] font-black leading-none select-none"
                style={{
                  filter: ready
                    ? 'drop-shadow(0 2px 4px rgba(0,0,0,0.98)) drop-shadow(0 0 10px rgba(255,160,60,0.75))'
                    : 'drop-shadow(0 2px 4px rgba(0,0,0,0.98))',
                }}
              >
                V
              </span>
              <span
                className={`text-[9px] font-serif font-bold tracking-[0.1em] whitespace-nowrap ${
                  ready ? 'text-[#FFF3C4]' : 'text-[#EED9C4]'
                }`}
                style={{ textShadow: '0 1px 4px rgba(0,0,0,0.98)' }}
              >
                魔魂解放
              </span>
              {!ready && (
                <span
                  className="text-[8px] font-mono-num font-bold text-[#FFCFB3]/90 leading-none"
                  style={{ textShadow: '0 1px 3px rgba(0,0,0,0.98)' }}
                >
                  {Math.round(gauge)}%
                </span>
              )}
            </>
          )}
        </span>
      </span>

      {/* ═══ Layer 4: Outermost Antique Bronze-Gold Twin-Horned Cradle SVG + Bottom [V] Diamond Badge ═══ */}
      <svg
        viewBox="0 0 112 112"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full z-20 drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]"
      >
        {/* Left ornate demon horn */}
        <path
          d="M19 67 C8 54, 6 31, 16 12 C18 26, 22 37, 29 45"
          fill="#261A15"
          stroke={ready || active ? '#FDE68A' : '#B8935A'}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path d="M15 22 C13 35, 16 48, 24 58" stroke="#6E5233" strokeWidth="1.2" />
        {/* Right ornate demon horn */}
        <path
          d="M93 67 C104 54, 106 31, 96 12 C94 26, 90 37, 83 45"
          fill="#261A15"
          stroke={ready || active ? '#FDE68A' : '#B8935A'}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path d="M97 22 C99 35, 96 48, 88 58" stroke="#6E5233" strokeWidth="1.2" />

        {/* Carved bronze outer halo rim */}
        <circle
          cx="56"
          cy="56"
          r="43"
          stroke={ready || active ? '#FDE68A' : '#8C6D46'}
          strokeOpacity={active ? '0.85' : '0.65'}
          strokeWidth="1.2"
        />

        {/* Lower twin-horned cradle mount */}
        <path
          d="M15 66 C20 90, 38 100, 56 101 C74 100, 92 90, 97 66 C87 84, 73 93, 56 94 C39 93, 25 84, 15 66 Z"
          fill="#221814"
          stroke="#C8A878"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Bottom-center [V] diamond badge */}
        <path
          d="M56 85 L68 97 L56 109 L44 97 Z"
          fill={active ? '#FF5400' : ready ? '#991B1B' : '#1B1311'}
          stroke={ready || active ? '#FEF08A' : '#C8A878'}
          strokeWidth="1.6"
        />
        <text
          x="56"
          y="101"
          textAnchor="middle"
          fill={ready || active ? '#FFFBEB' : '#F3DFB6'}
          fontSize="11"
          fontWeight="bold"
          fontFamily="'JetBrains Mono', monospace"
        >
          V
        </text>
      </svg>
    </button>
  );
};
