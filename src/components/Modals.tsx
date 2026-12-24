import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import { BUILD_TAG_META, FORM_META, GEAR_SLOT_LABELS, RARITY_META } from '../game/data';
import { HudSnapshot, PowerForm, UpgradeDef } from '../game/types';
import {
  GothicButton,
  GothicHeading,
  GothicPanel,
  resolveTarotSchool,
  TAROT_SCHOOL_META,
  TarotSchoolEmblem,
} from './GothicUI';

interface ModalsProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onSelectPower: (form: PowerForm) => void;
  onChooseDraft: (id: string) => void;
  onRerollDraft: () => void;
  onChooseRest: (
    action: 'heal' | 'temper' | 'blood_forge' | 'seal_loot' | 'purify' | 'devour' | 'sacrifice_affix'
  ) => void;
}

const RARITY_LABEL: Record<UpgradeDef['rarity'], string> = {
  common: '普通',
  rare: '稀有',
  epic: '史诗',
  cursed: '诅咒',
};

const CATEGORY_LABEL: Record<UpgradeDef['category'], string> = {
  behavior: '攻击改写',
  element: '元素附魔',
  relic: '遗物规则',
  curse: '双刃契约',
};

const NUMERIC_HIGHLIGHT_RE =
  /([+-]?\d+(?:\.\d+)?\s*(?:%|倍|秒|次|层|点|px|米|s|HP)?)/gi;

function renderHighlightedText(text: string): React.ReactNode {
  const parts = text.split(NUMERIC_HIGHLIGHT_RE);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <strong
        key={idx}
        className="font-mono-num font-extrabold text-[#FFE45E] drop-shadow-[0_0_6px_rgba(255,210,60,0.45)]"
      >
        {part}
      </strong>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

/* ── 15% Opacity Radial Astrolabe Magic-Circle Watermark ── */
const TarotAstrolabeSvg: React.FC<{ color: string }> = ({ color }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    aria-hidden="true"
    className="pointer-events-none absolute top-[34px] left-1/2 -translate-x-1/2 w-[178px] h-[178px] opacity-[0.15] z-0"
  >
    <circle cx="100" cy="100" r="92" stroke={color} strokeWidth="1" />
    <circle cx="100" cy="100" r="78" stroke="#FDE68A" strokeWidth="0.9" strokeDasharray="3 4" />
    <circle cx="100" cy="100" r="62" stroke={color} strokeWidth="1.2" />
    <circle cx="100" cy="100" r="46" stroke="#FDE68A" strokeWidth="0.8" />
    {/* Radial degree ticks */}
    {Array.from({ length: 24 }, (_, i) => {
      const ang = (i / 24) * Math.PI * 2;
      const r1 = i % 3 === 0 ? 58 : 74;
      const r2 = 92;
      return (
        <line
          key={i}
          x1={100 + Math.cos(ang) * r1}
          y1={100 + Math.sin(ang) * r1}
          x2={100 + Math.cos(ang) * r2}
          y2={100 + Math.sin(ang) * r2}
          stroke={i % 3 === 0 ? '#FDE68A' : color}
          strokeWidth={i % 3 === 0 ? '1.1' : '0.7'}
        />
      );
    })}
    {/* Overlapping mystical diamond/star frame */}
    <polygon points="100,14 186,100 100,186 14,100" stroke="#FDE68A" strokeWidth="0.9" />
    <polygon points="100,26 164,137 36,137" stroke={color} strokeWidth="0.8" />
    <polygon points="100,174 36,63 164,63" stroke={color} strokeWidth="0.8" />
  </svg>
);

/* ── Fine Gothic Spike Flourish for Tarot Inner Frame Corners ── */
const TarotCornerSpike: React.FC<{ color: string; className?: string }> = ({
  color,
  className = '',
}) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none absolute w-6 h-6 z-10 ${className}`}
  >
    <path d="M2 2 L12 5 L7 7 L5 12 Z" fill={color} fillOpacity="0.85" />
    <path d="M2 24 C2 13, 5 6, 24 2" stroke={color} strokeWidth="1.2" strokeOpacity="0.85" />
    <path d="M12 3.5 L15 1 L16 4" stroke={color} strokeWidth="0.9" />
    <path d="M3.5 12 L1 15 L4 16" stroke={color} strokeWidth="0.9" />
  </svg>
);

const MYTHIC_BORDER_SPARKS = [
  { left: '8%', drift: '-6px', dur: '1.4s', delay: '0s' },
  { left: '22%', drift: '5px', dur: '1.7s', delay: '0.3s' },
  { left: '38%', drift: '-4px', dur: '1.5s', delay: '0.6s' },
  { left: '54%', drift: '6px', dur: '1.8s', delay: '0.15s' },
  { left: '70%', drift: '-5px', dur: '1.45s', delay: '0.45s' },
  { left: '86%', drift: '4px', dur: '1.65s', delay: '0.8s' },
];

const TarotDraftModal: React.FC<{
  hud: HudSnapshot;
  onChooseDraft: (id: string) => void;
  onRerollDraft: () => void;
}> = ({ hud, onChooseDraft, onRerollDraft }) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [shimmerKeyById, setShimmerKeyById] = useState<Record<string, number>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pickTimerRef.current !== null) {
        window.clearTimeout(pickTimerRef.current);
      }
    };
  }, []);

  const canReroll = !selectedId && !hud.draftRerolled && hud.totalSouls >= hud.draftRerollCost;

  const handlePick = (id: string) => {
    if (selectedId) return;
    soundEngine.playUiClick();
    setSelectedId(id);
    pickTimerRef.current = window.setTimeout(() => {
      onChooseDraft(id);
    }, 250);
  };

  return (
    <div
      className="tarot-backdrop-in fixed inset-0 z-30 flex items-center justify-center p-4 overflow-y-auto"
      style={{
        background:
          'radial-gradient(ellipse at center, rgba(16,10,14,0.68) 0%, rgba(5,4,7,0.88) 72%, rgba(0,0,0,0.94) 100%)',
      }}
    >
      <div className="w-full max-w-[900px] flex flex-col items-center">
        {/* Header Bar */}
        <div className="w-full flex flex-wrap items-end justify-between gap-3 border-b border-[#8C6D46]/45 pb-3.5 mb-7 px-1">
          <div>
            <p className="text-[10px] font-serif tracking-[0.26em] text-[#C8A878] uppercase">
              Demon Pact Arcana
            </p>
            <GothicHeading as="h2" className="text-2xl sm:text-3xl mt-0.5">
              抉择命运塔罗 · 战斗强化
            </GothicHeading>
            <p className="text-xs text-[#d6ccb8] mt-1">
              悬停凝视塔罗铭文；「质变 / 契约」将叠加腐蚀并大幅改写战斗上限。
            </p>
          </div>
          <GothicButton
            variant="gold"
            disabled={!canReroll}
            onClick={() => {
              soundEngine.playUiClick();
              onRerollDraft();
            }}
            className="px-4 py-2 text-xs font-mono-num"
          >
            {hud.draftRerolled
              ? '本轮已重铸'
              : `重铸牌阵 (-${hud.draftRerollCost} 恶魔余烬 · ${hud.totalSouls})`}
          </GothicButton>
        </div>

        {/* 3 Exact 240x360 Gothic Tarot Cards with Staggered Entrance */}
        <div className="flex flex-wrap items-center justify-center gap-6 md:gap-8 py-4">
          {hud.draftOptions.map((opt, idx) => {
            const isMythicOrCursed =
              opt.category === 'curse' ||
              opt.rarity === 'cursed' ||
              Boolean(opt.tier) ||
              (opt.category === 'behavior' && opt.rarity === 'epic');
            const isRare =
              !isMythicOrCursed && (opt.rarity === 'rare' || opt.rarity === 'epic');
            const isTagMatched = hud.draftMatchIds.includes(opt.id);
            const school = resolveTarotSchool(opt);
            const schoolMeta = TAROT_SCHOOL_META[school];
            const isHovered = hoveredId === opt.id && !selectedId;
            const isSelected = selectedId === opt.id;
            const isDimmed =
              (hoveredId !== null && hoveredId !== opt.id && !selectedId) ||
              (selectedId !== null && selectedId !== opt.id);

            const frameStyle = isMythicOrCursed
              ? {
                  borderColor: '#FF7B29',
                  boxShadow:
                    'inset 0 0 30px rgba(255,84,0,0.28), 0 0 24px rgba(255,84,0,0.42), 0 18px 34px rgba(0,0,0,0.86)',
                  '--tarot-aura': 'rgba(255,102,26,0.68)',
                }
              : isRare
                ? {
                    borderColor: '#60A5FA',
                    boxShadow:
                      'inset 0 0 26px rgba(56,189,248,0.22), 0 0 20px rgba(56,189,248,0.34), 0 16px 32px rgba(0,0,0,0.84)',
                    '--tarot-aura': 'rgba(56,189,248,0.62)',
                  }
                : {
                    borderColor: '#8C6D46',
                    boxShadow:
                      'inset 0 0 26px rgba(0,0,0,0.86), 0 14px 28px rgba(0,0,0,0.8)',
                    '--tarot-aura': schoolMeta.glow,
                  };

            const delayMs = idx * 70; // 0ms, 70ms, 140ms

            return (
              <div
                key={opt.id}
                className="tarot-card-enter relative"
                style={{ animationDelay: `${delayMs}ms` }}
              >
                {/* Selection 250ms Expanding Aura Burst Ring */}
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="tarot-burst-ring pointer-events-none absolute -inset-4 rounded-[12px] z-40"
                    style={{
                      border: `3px solid ${schoolMeta.color}`,
                      background: `radial-gradient(circle, ${schoolMeta.glow} 0%, transparent 72%)`,
                      boxShadow: `0 0 42px ${schoolMeta.color}`,
                    }}
                  />
                )}

                {/* Rising Molten Sparks on Mythic / Cursed Cards */}
                {isMythicOrCursed && !isSelected && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-2 inset-x-2 h-12 z-30 overflow-visible"
                  >
                    {MYTHIC_BORDER_SPARKS.map((sp, sIdx) => (
                      <span
                        key={sIdx}
                        className="tarot-border-spark absolute bottom-0 rounded-full"
                        style={
                          {
                            left: sp.left,
                            width: sIdx % 2 === 0 ? '4px' : '3px',
                            height: sIdx % 2 === 0 ? '6px' : '5px',
                            backgroundColor: sIdx % 2 === 0 ? '#FEF08A' : '#FF5400',
                            boxShadow: '0 0 8px rgba(255, 84, 0, 0.95)',
                            animationDelay: sp.delay,
                            '--ember-drift': sp.drift,
                            '--ember-dur': sp.dur,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onMouseEnter={() => {
                    if (selectedId) return;
                    setHoveredId(opt.id);
                    setShimmerKeyById((prev) => ({
                      ...prev,
                      [opt.id]: (prev[opt.id] ?? 0) + 1,
                    }));
                  }}
                  onMouseLeave={() => {
                    setHoveredId((prev) => (prev === opt.id ? null : prev));
                  }}
                  onFocus={() => {
                    if (!selectedId) setHoveredId(opt.id);
                  }}
                  onBlur={() => setHoveredId((prev) => (prev === opt.id ? null : prev))}
                  onClick={() => handlePick(opt.id)}
                  style={
                    {
                      background: schoolMeta.bgRadial,
                      ...frameStyle,
                    } as React.CSSProperties
                  }
                  className={`tarot-card relative w-[240px] h-[360px] max-w-[90vw] rounded-[6px] border-2 px-4 py-4 flex flex-col items-center justify-between text-center cursor-pointer overflow-hidden ${
                    isSelected
                      ? 'tarot-card-selected'
                      : isHovered
                        ? 'tarot-card-hovered'
                        : isDimmed
                          ? 'tarot-card-dimmed'
                          : ''
                  }`}
                >
                  {/* 45-degree Diagonal Specular Shimmer Sweep on Hover */}
                  {shimmerKeyById[opt.id] ? (
                    <span
                      key={shimmerKeyById[opt.id]}
                      aria-hidden="true"
                      className="tarot-shimmer pointer-events-none absolute -top-24 -bottom-24 left-0 w-16 z-20"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, rgba(255,248,220,0.42) 50%, transparent 100%)',
                      }}
                    />
                  ) : null}

                  {/* Inner Tarot Filigree Hairline */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[6px] rounded-[3px] border"
                    style={{
                      borderColor: isMythicOrCursed
                        ? 'rgba(253, 224, 71, 0.58)'
                        : isRare
                          ? 'rgba(147, 197, 253, 0.52)'
                          : 'rgba(140, 109, 70, 0.52)',
                    }}
                  />

                  {/* Fine Gothic Spike Corner Flourishes on Inner Frame */}
                  {(() => {
                    const cornerCol = isMythicOrCursed
                      ? '#FDE047'
                      : isRare
                        ? '#93C5FD'
                        : '#C8A878';
                    return (
                      <>
                        <TarotCornerSpike color={cornerCol} className="top-[5px] left-[5px]" />
                        <TarotCornerSpike color={cornerCol} className="top-[5px] right-[5px] -scale-x-100" />
                        <TarotCornerSpike color={cornerCol} className="bottom-[5px] left-[5px] -scale-y-100" />
                        <TarotCornerSpike color={cornerCol} className="bottom-[5px] right-[5px] -scale-x-100 -scale-y-100" />
                      </>
                    );
                  })()}

                  {/* 15% Opacity Radial Astrolabe Magic-Circle Watermark behind Emblem */}
                  <TarotAstrolabeSvg color={schoolMeta.color} />

                  {/* Top Section: Arcana Label + Exclusive School SVG Emblem */}
                  <div className="relative z-10 w-full flex flex-col items-center">
                    <div className="w-full flex items-center justify-between text-[10px] tracking-wide px-1">
                      <span style={{ color: schoolMeta.color }} className="font-serif font-bold">
                        [{schoolMeta.label}]
                      </span>
                      <span
                        className={
                          isMythicOrCursed
                            ? 'text-[#fde047] font-bold'
                            : isRare
                              ? 'text-[#93c5fd] font-semibold'
                              : 'text-[#d6ccb8]'
                        }
                      >
                        {opt.tier
                          ? `T${opt.tier} 质变`
                          : isMythicOrCursed
                            ? '质变契约'
                            : RARITY_LABEL[opt.rarity]}
                      </span>
                    </div>

                    <div
                      className="mt-2.5 w-[92px] h-[92px] rounded-full flex items-center justify-center border border-[#C8A878]/40 bg-[#0d090c]/75"
                      style={{
                        boxShadow: `0 0 22px ${schoolMeta.glow}, inset 0 0 18px rgba(0,0,0,0.88)`,
                      }}
                    >
                      <TarotSchoolEmblem school={school} className="w-[78px] h-[78px]" />
                    </div>

                    <div className="mt-1 text-[9px] font-serif tracking-[0.2em] text-[#b8aa96]">
                      {isTagMatched ? '✦ 流派共鸣加权 ✦' : CATEGORY_LABEL[opt.category]}
                    </div>
                  </div>

                  {/* Middle Section: Title + Tags + Regex-Highlighted Summary */}
                  <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-1 my-1.5 w-full">
                    <h3
                      className={`text-[17px] font-serif font-bold tracking-wide leading-tight mb-1.5 ${
                        isMythicOrCursed ? 'text-[#fef08a]' : 'text-[#f3dfb6]'
                      }`}
                      style={{ textShadow: '0 2px 4px rgba(0,0,0,0.95)' }}
                    >
                      {opt.name}
                    </h3>

                    {opt.tags && opt.tags.length > 0 && (
                      <div className="flex flex-wrap justify-center gap-x-1.5 gap-y-0.5 mb-2">
                        {opt.tags.map((t) => (
                          <span
                            key={t}
                            style={{ color: BUILD_TAG_META[t].color }}
                            className="text-[10px] font-semibold"
                          >
                            [{BUILD_TAG_META[t].label}]
                          </span>
                        ))}
                      </div>
                    )}

                    <p className="text-[11.5px] text-[#e7dac5] leading-relaxed">
                      {renderHighlightedText(opt.summary)}
                    </p>
                  </div>

                  {/* Bottom Section: Trigger & Tradeoff */}
                  <div className="relative z-10 w-full pt-2.5 border-t border-[#8C6D46]/35 space-y-1 text-[10px] leading-snug">
                    {opt.condition && (
                      <div className={isMythicOrCursed ? 'text-[#fed7aa]' : 'text-[#93c5fd]'}>
                        触发：{renderHighlightedText(opt.condition)}
                      </div>
                    )}
                    {opt.tradeoff ? (
                      <div className="font-medium" style={{ color: '#E05252' }}>
                        代价：{opt.tradeoff}
                      </div>
                    ) : (
                      <div className="font-serif tracking-[0.22em] text-[#C8A878]/85 pt-0.5">
                        点击缔结契约
                      </div>
                    )}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const Modals: React.FC<ModalsProps> = ({
  hud,
  onResume,
  onRestart,
  onReturnTitle,
  onSelectPower,
  onChooseDraft,
  onRerollDraft,
  onChooseRest,
}) => {
  if (hud.screen === 'POWER_ALTAR') {
    const forms: PowerForm[] = ['pact', 'demon', 'half_demon', 'sacred', 'wolf', 'human'];
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-4 overflow-y-auto overflow-x-hidden backdrop-blur-[2px]">
        <GothicPanel className="w-full max-w-5xl" innerClassName="p-6 sm:p-7" cornerSize="lg">
          <div className="border-b border-[#8C6D46]/40 pb-4 mb-5 text-center">
            <p className="text-xs text-[#C8A878] font-serif tracking-[0.22em] uppercase">
              Three Sources Altar
            </p>
            <GothicHeading as="h2" className="text-2xl sm:text-3xl mt-1" divider>
              三源力量圣坛 · 选择你的战斗规则
            </GothicHeading>
            <p className="text-sm text-[#E8DEC8] mt-2">
              力量不是简单的数值加成，而是彻底改变你的角色形态、攻击几何与战斗决策方式。
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {forms.map((f) => {
              const info = FORM_META[f];
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    onSelectPower(f);
                  }}
                  className="gothic-iron-btn text-left p-4 flex flex-col justify-between min-h-[168px]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className="text-base font-serif font-bold tracking-wide"
                        style={{ color: info.accentColor }}
                      >
                        {info.name}
                      </span>
                      <span className="text-[11px] tracking-wider uppercase text-[#E8DEC8]/80 shrink-0">
                        {info.code}
                      </span>
                    </div>
                    <div className="text-xs text-[#f3dfb6] font-medium mb-2">{info.tagline}</div>
                    <p className="text-[13px] text-[#E8DEC8] leading-relaxed mb-3">{info.ruleSummary}</p>
                  </div>
                  <div className="pt-2 border-t border-[#8C6D46]/30 text-xs text-[#fca5a5]">
                    代价与约束：{info.tradeoff}
                  </div>
                </button>
              );
            })}
          </div>
        </GothicPanel>
      </div>
    );
  }

  if (hud.screen === 'DRAFT') {
    return (
      <TarotDraftModal
        hud={hud}
        onChooseDraft={onChooseDraft}
        onRerollDraft={onRerollDraft}
      />
    );
  }

  if (hud.screen === 'REST_SHRINE') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-4 overflow-y-auto overflow-x-hidden backdrop-blur-[2px]">
        <GothicPanel className="w-full max-w-3xl max-h-[92vh] overflow-y-auto overflow-x-hidden" innerClassName="p-6" cornerSize="md">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
            <GothicHeading as="h2" className="text-2xl">
              灰烬营火与赎罪祭坛
            </GothicHeading>
            <span className="text-[13px] font-mono-num text-[#E8DEC8]">
              当前腐蚀 {hud.curse}/100 · 可用恶魔余烬 {hud.totalSouls}
            </span>
          </div>
          <p className="text-sm text-[#E8DEC8] mb-5">
            前方即是区域领主审判厅，选择一项营火整备或赎罪祭坛交易。
          </p>

          <div className="text-[11px] font-serif font-bold text-[#d4af6e] tracking-wider mb-2">
            营火整备
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-5">
            <button
              type="button"
              disabled={hud.safeHealDisabled}
              onClick={() => { soundEngine.playUiClick(); onChooseRest('heal'); }}
              className="gothic-iron-btn text-left p-3.5"
            >
              <div className="text-sm font-serif font-bold text-[#4ade80]">营火休憩</div>
              <div className="text-xs text-[#d6ccb8] mt-1">
                {hud.safeHealDisabled ? '受「贪婪之眼」诅咒影响，安全屋无法回血。' : '立即恢复 45% 最大生命值。'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => { soundEngine.playUiClick(); onChooseRest('temper'); }}
              className="gothic-iron-btn text-left p-3.5"
            >
              <div className="text-sm font-serif font-bold text-[#60a5fa]">铁血淬体</div>
              <div className="text-xs text-[#d6ccb8] mt-1">生命上限永久提高 20 点，并回复等量生命。</div>
            </button>

            <button
              type="button"
              onClick={() => { soundEngine.playUiClick(); onChooseRest('blood_forge'); }}
              className="gothic-iron-btn gothic-iron-btn-blood text-left p-3.5"
            >
              <div className="text-sm font-serif font-bold text-[#ff8a8a]">深渊献祭（高风险）</div>
              <div className="text-xs text-[#f2d0d4] mt-1">献祭至多 18 点生命，换取一次额外祝福三选一并增加腐蚀 +10。</div>
            </button>

            <button
              type="button"
              disabled={hud.lockboxCount === 0 || hud.lockboxSealed}
              onClick={() => { soundEngine.playUiClick(); onChooseRest('seal_loot'); }}
              className="gothic-iron-btn gothic-iron-btn-gold text-left p-3.5"
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="text-sm font-serif font-bold text-[#fde68a]">魂印封存</span>
                <span className="text-[10px] font-mono-num text-[#fef3c7]">
                  {hud.lockboxSealed ? '已封存' : `收纳箱 ${hud.lockboxCount} 件`}
                </span>
              </div>
              <div className="text-xs text-[#e7d8bc] mt-1">
                {hud.lockboxCount === 0
                  ? '恶魔收纳箱为空。'
                  : hud.lockboxSealed
                    ? '已受魂印庇护，阵亡亦全数带回营地。'
                    : '确保本局全部未鉴定魔器安全带回营地仓库。'}
              </div>
            </button>
          </div>

          <div className="border-t border-[#8C6D46]/35 pt-4">
            <div className="text-[11px] font-serif font-bold text-[#fbbf24] tracking-wider mb-2">
              赎罪祭坛（双刃剑策略出口）
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                type="button"
                disabled={!hud.canPurify}
                onClick={() => { soundEngine.playUiClick(); onChooseRest('purify'); }}
                className="gothic-iron-btn text-left p-3.5"
              >
                <div className="flex items-center justify-between gap-1 w-full text-sm font-serif font-bold text-[#38bdf8]">
                  <span>净化</span>
                  <span className="text-[10px] font-mono-num">-{hud.purifyCost} 魂</span>
                </div>
                <div className="text-[11px] text-[#c7b9a5] mt-1">
                  清除当前契约诅咒并降低 35 点腐蚀值（保稳通关）。
                </div>
              </button>

              <button
                type="button"
                disabled={!hud.canDevour}
                onClick={() => { soundEngine.playUiClick(); onChooseRest('devour'); }}
                className="gothic-iron-btn gothic-iron-btn-blood text-left p-3.5"
              >
                <div className="text-sm font-serif font-bold text-[#fb7185]">吞噬（高风险）</div>
                <div className="text-[11px] text-[#f2d0d4] mt-1">
                  {hud.contractCurse
                    ? hud.contractCurse.devoured
                      ? '当前诅咒已被吞噬。'
                      : `保留负面，使「${hud.contractCurse.name}」正面收益翻倍并腐蚀 +20。`
                    : '当前无激活的契约诅咒（腐蚀≥31 触发）。'}
                </div>
              </button>

              <button
                type="button"
                disabled={!hud.canSacrificeAffix}
                onClick={() => { soundEngine.playUiClick(); onChooseRest('sacrifice_affix'); }}
                className="gothic-iron-btn gothic-iron-btn-gold text-left p-3.5"
              >
                <div className="text-sm font-serif font-bold text-[#fde047]">献祭词条</div>
                <div className="text-[11px] text-[#e7d8bc] mt-1">
                  {hud.strippedAffixLabel
                    ? `本局已献祭「${hud.strippedAffixLabel}」。`
                    : '暂时剥离 1 条出征机制词条（回营地恢复），瞬间回满血并清零腐蚀。'}
                </div>
              </button>
            </div>
          </div>
        </GothicPanel>
      </div>
    );
  }

  if (hud.screen === 'PAUSED') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-4 backdrop-blur-[2px]">
        <GothicPanel className="w-full max-w-sm" innerClassName="p-6 text-center" cornerSize="sm">
          <GothicHeading as="h2" className="text-2xl mb-1" divider>
            战斗暂停
          </GothicHeading>
          <p className="text-xs text-[#b8aa96] mt-2 mb-5">
            {hud.floorName} · {hud.roomName}
          </p>
          <div className="space-y-2.5">
            <GothicButton
              variant="gold"
              onClick={() => { soundEngine.playUiClick(); onResume(); }}
              className="w-full py-2.5 text-sm font-serif font-bold"
            >
              继续战斗
            </GothicButton>
            <GothicButton
              variant="iron"
              onClick={() => { soundEngine.playUiClick(); onRestart(); }}
              className="w-full py-2.5 text-sm font-medium"
            >
              重新开始本局
            </GothicButton>
            <GothicButton
              variant="ghost"
              onClick={() => { soundEngine.playUiClick(); onReturnTitle(); }}
              className="w-full py-2.5 text-sm font-medium"
            >
              返回主界面
            </GothicButton>
          </div>
        </GothicPanel>
      </div>
    );
  }

  if (hud.screen === 'GAME_OVER' || hud.screen === 'VICTORY') {
    const isVictory = hud.screen === 'VICTORY';
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/84 p-4 backdrop-blur-[2px]">
        <GothicPanel
          className="w-full max-w-md"
          innerClassName="p-6"
          accent={isVictory ? 'flame' : 'blood'}
          cornerSize="md"
        >
          <h2
            className={`text-2xl font-bold font-serif tracking-wider mb-2 ${
              isVictory ? 'gothic-title' : 'text-[#ff6b6b] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]'
            }`}
          >
            {isVictory ? '深渊征服 · 征途凯旋' : '沉铁折戟 · 陨落于地牢'}
          </h2>
          <p className="text-xs text-[#d6ccb8] leading-relaxed mb-4">
            {isVictory
              ? '你凭借精准近战与三源力量斩断了深渊狼王的狂猎，征服了堕落修道院与亡者墓穴。'
              : hud.deathReason || '在深渊的猛攻中力竭倒下。'}
          </p>

          <div className="grid grid-cols-3 gap-2 p-3 gothic-stone-slot border border-[#8C6D46]/50 mb-4 text-center font-mono-num">
            <div>
              <div className="text-[11px] text-[#b8aa96]">抵达区域</div>
              <div className="text-sm font-bold text-[#f3dfb6] mt-0.5">
                {hud.roomIndex + 1}/{hud.totalRooms}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#b8aa96]">斩杀敌人</div>
              <div className="text-sm font-bold text-[#f3dfb6] mt-0.5">{hud.kills}</div>
            </div>
            <div>
              <div className="text-[13px] text-[#E8DEC8]">获得恶魔余烬</div>
              <div className="text-sm font-bold text-[#fbbf24] mt-0.5">+{hud.soulsEarned}</div>
            </div>
          </div>

          {hud.extractionSummary && (hud.extractionSummary.kept.length > 0 || hud.extractionSummary.lost.length > 0) && (
            <div className="p-3 gothic-parchment mb-5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-[11px] text-[#c7b9a5]">
                <span className="font-serif font-bold text-[#f3dfb6]">恶魔收纳箱结算</span>
                <span>
                  {isVictory || hud.extractionSummary.sealed ? '全部安全带出' : '陨落保底带出最高品质 1 件'}
                </span>
              </div>
              {hud.extractionSummary.kept.length > 0 && (
                <div>
                  <div className="text-[10px] text-[#4ade80] mb-1">
                    带出至营地仓库（{hud.extractionSummary.kept.length}）
                  </div>
                  <div className="space-y-0.5">
                    {hud.extractionSummary.kept.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 text-[11px]">
                        <span style={{ color: RARITY_META[item.rarity].color }} className="font-medium truncate">
                          {item.name}
                        </span>
                        <span className="text-[#b8aa96] whitespace-nowrap">
                          {RARITY_META[item.rarity].label} · {GEAR_SLOT_LABELS[item.slot]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {hud.extractionSummary.lost.length > 0 && (
                <div className="pt-2 border-t border-[#8C6D46]/30">
                  <div className="text-[10px] text-[#fb7185] mb-1">
                    遗憾销毁（{hud.extractionSummary.lost.length}）
                  </div>
                  <div className="space-y-0.5">
                    {hud.extractionSummary.lost.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 text-[11px] opacity-70">
                        <span style={{ color: RARITY_META[item.rarity].color }} className="line-through truncate">
                          {item.name}
                        </span>
                        <span className="text-[#8a7e72] whitespace-nowrap">
                          {RARITY_META[item.rarity].label} · {GEAR_SLOT_LABELS[item.slot]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-3">
            <GothicButton
              variant="gold"
              onClick={() => { soundEngine.playUiClick(); onRestart(); }}
              className="flex-1 py-2.5 text-sm font-serif font-bold"
            >
              再次征途
            </GothicButton>
            <GothicButton
              variant="iron"
              onClick={() => { soundEngine.playUiClick(); onReturnTitle(); }}
              className="px-4 py-2.5 text-sm font-medium"
            >
              返回营地
            </GothicButton>
          </div>
        </GothicPanel>
      </div>
    );
  }

  return null;
};
