import React, { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Flame,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  ABYSS_PACT_POOL,
  ALTAR_CAPACITY_PER_ORIGIN,
  ALTAR_ORIGIN_ORDER,
  getAbyssDepth,
  getAltarNodeCost,
  getAltarNodeLevel,
  getOriginActivePoints,
  getOriginActiveUltimate,
  getOriginSpentResource,
  TRI_ORIGIN_ALTARS,
  TRI_ORIGIN_BRANCHES,
  TRI_ORIGIN_NODES,
} from '../game/data';
import { AbyssPactKey, AltarNodeId, MetaProgression, OriginId } from '../game/types';
import { GothicButton } from './GothicUI';

const OriginTotemSvg: React.FC<{ origin: OriginId; color: string; size?: number }> = ({
  origin,
  color,
  size = 20,
}) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
    {origin === 'divine' && (
      <>
        <circle cx="14" cy="14" r="6" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.18" />
        <path
          d="M14 2V6M14 22V26M2 14H6M22 14H26M5.5 5.5L8.2 8.2M19.8 19.8L22.5 22.5M22.5 5.5L19.8 8.2M8.2 19.8L5.5 22.5"
          stroke={color}
          strokeWidth="1.4"
          strokeLinecap="square"
        />
      </>
    )}
    {origin === 'demon' && (
      <>
        <polygon
          points="14,3 23.5,19.5 4.5,19.5"
          stroke={color}
          strokeWidth="1.4"
          fill={color}
          fillOpacity="0.14"
        />
        <polygon
          points="14,25 4.5,8.5 23.5,8.5"
          stroke={color}
          strokeWidth="1.4"
          fill="none"
        />
        <circle cx="14" cy="14" r="2.2" fill={color} />
      </>
    )}
    {origin === 'beast' && (
      <>
        <path
          d="M6 21L9 7L14 13L19 7L22 21L14 25L6 21Z"
          stroke={color}
          strokeWidth="1.5"
          fill={color}
          fillOpacity="0.16"
          strokeLinejoin="miter"
        />
        <path d="M10.5 16L14 19.5L17.5 16" stroke={color} strokeWidth="1.4" strokeLinecap="square" />
      </>
    )}
  </svg>
);

const NodeGlyphSvg: React.FC<{
  origin: OriginId;
  tier: 1 | 2 | 3 | 4 | 5;
  unlocked: boolean;
  active: boolean;
  color: string;
}> = ({ origin, tier, unlocked, active, color }) => {
  const stroke = active ? color : unlocked ? '#d6ccb8' : '#5e534b';
  const fill = active ? color : unlocked ? 'rgba(180,160,130,0.22)' : 'rgba(12,10,12,0.85)';
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
      {tier === 5 ? (
        <polygon
          points="14,1.5 23,6.5 26,16.5 19,25.5 9,25.5 2,16.5 5,6.5"
          fill={active ? 'rgba(20,14,12,0.95)' : 'rgba(10,8,10,0.9)'}
          stroke={stroke}
          strokeWidth="1.8"
        />
      ) : (
        <polygon
          points="14,2.5 24.5,14 14,25.5 3.5,14"
          fill={active ? 'rgba(20,14,12,0.92)' : 'rgba(10,8,10,0.88)'}
          stroke={stroke}
          strokeWidth="1.25"
        />
      )}
      {origin === 'divine' && (
        <path
          d={
            tier === 5
              ? 'M14 6L17 12L23 14L17 16L14 22L11 16L5 14L11 12L14 6Z'
              : 'M14 7.5V20.5M9.5 12H18.5'
          }
          stroke={stroke}
          strokeWidth="1.5"
          fill={tier === 5 && active ? fill : 'none'}
          fillOpacity={0.35}
        />
      )}
      {origin === 'demon' && (
        <path
          d={
            tier === 5
              ? 'M14 6C17.5 10 20 12 20 16A6 6 0 0 1 8 16C8 12 10.5 10 14 6Z'
              : 'M14 7.5L19 14L14 20.5L9 14L14 7.5Z'
          }
          stroke={stroke}
          strokeWidth="1.5"
          fill={active ? fill : 'none'}
          fillOpacity={0.32}
        />
      )}
      {origin === 'beast' && (
        <path
          d={
            tier === 5
              ? 'M8 19L10.5 8L14 13L17.5 8L20 19L14 22L8 19Z'
              : 'M9 18L14 8L19 18M11 15H17'
          }
          stroke={stroke}
          strokeWidth="1.5"
          fill={tier === 5 && active ? fill : 'none'}
          fillOpacity={0.32}
        />
      )}
    </svg>
  );
};

interface TriOriginAltarPanelProps {
  meta: MetaProgression;
  initialOrigin?: OriginId;
  lockedOrigin?: OriginId;
  onUnlockNode: (id: AltarNodeId) => void;
  onToggleActive: (id: AltarNodeId, delta: 1 | -1) => void;
  onSavePreset: (origin: OriginId, slotIdx: 0 | 1 | 2) => void;
  onApplyPreset: (origin: OriginId, slotIdx: 0 | 1 | 2) => void;
  onClearActive: (origin: OriginId) => void;
  onResetOrigin: (origin: OriginId) => void;
  onSwitchToPacts?: () => void;
}

const DEFAULT_NODE_BY_ORIGIN: Record<OriginId, AltarNodeId> = {
  divine: 'DIV_J1',
  demon: 'DMN_W1',
  beast: 'BST_C1',
};

const PRESET_LABELS: Array<{ idx: 0 | 1 | 2; label: string }> = [
  { idx: 0, label: '预设 I' },
  { idx: 1, label: '预设 II' },
  { idx: 2, label: '预设 III' },
];

export const TriOriginAltarPanel: React.FC<TriOriginAltarPanelProps> = ({
  meta,
  initialOrigin = 'demon',
  lockedOrigin,
  onUnlockNode,
  onToggleActive,
  onSavePreset,
  onApplyPreset,
  onClearActive,
  onResetOrigin,
  onSwitchToPacts,
}) => {
  const effectiveDefaultOrigin = lockedOrigin ?? initialOrigin;
  const [selectedOriginState, setSelectedOrigin] = useState<OriginId>(effectiveDefaultOrigin);
  const selectedOrigin = lockedOrigin ?? selectedOriginState;
  const [selectedId, setSelectedId] = useState<AltarNodeId>(DEFAULT_NODE_BY_ORIGIN[effectiveDefaultOrigin]);
  const [confirmReset, setConfirmReset] = useState(false);

  const altar = TRI_ORIGIN_ALTARS[selectedOrigin];
  const unlockedMap = meta.altarUnlocked ?? {};
  const activeMap = meta.altarActive ?? {};
  const resourceBalance = meta[altar.resourceKey] ?? 0;

  const {
    originBranches,
    usedCap,
    activeUltId,
    spentResource,
    fullAltarCost,
    unlockedCount,
    maxLevelsCount,
  } = useMemo(() => {
    const branches = TRI_ORIGIN_BRANCHES.filter((b) => b.origin === selectedOrigin);
    const nodes = TRI_ORIGIN_NODES.filter((n) => n.origin === selectedOrigin);
    let fullCost = 0;
    let unlCnt = 0;
    let maxCnt = 0;
    for (const n of nodes) {
      unlCnt += getAltarNodeLevel(unlockedMap, n.id);
      maxCnt += n.maxLevel;
      for (let i = 0; i < n.maxLevel; i++) fullCost += getAltarNodeCost(n, i);
    }
    return {
      originBranches: branches,
      usedCap: getOriginActivePoints(activeMap, selectedOrigin),
      activeUltId: getOriginActiveUltimate(activeMap, selectedOrigin),
      spentResource: getOriginSpentResource(unlockedMap, selectedOrigin),
      fullAltarCost: fullCost,
      unlockedCount: unlCnt,
      maxLevelsCount: maxCnt,
    };
  }, [selectedOrigin, unlockedMap, activeMap]);

  const selectedDef =
    TRI_ORIGIN_NODES.find((n) => n.id === selectedId && n.origin === selectedOrigin) ??
    TRI_ORIGIN_NODES.find((n) => n.id === DEFAULT_NODE_BY_ORIGIN[selectedOrigin])!;

  const selUnlockedLv = getAltarNodeLevel(unlockedMap, selectedDef.id);
  const selActiveLv = getAltarNodeLevel(activeMap, selectedDef.id);
  const selReqNode = selectedDef.requires
    ? TRI_ORIGIN_NODES.find((n) => n.id === selectedDef.requires)
    : undefined;
  const selUnlockReqMet = !selectedDef.requires || getAltarNodeLevel(unlockedMap, selectedDef.requires) >= 1;
  const selActiveReqMet = !selectedDef.requires || getAltarNodeLevel(activeMap, selectedDef.requires) >= 1;
  const selMaxUnlocked = selUnlockedLv >= selectedDef.maxLevel;
  const selCost = getAltarNodeCost(selectedDef, selUnlockedLv);
  const selCanUnlock = !selMaxUnlocked && selUnlockReqMet && resourceBalance >= selCost;
  const selUltConflict = Boolean(selectedDef.isUltimate && activeUltId && activeUltId !== selectedDef.id);
  const selCanActivate =
    selActiveLv < selUnlockedLv &&
    selActiveReqMet &&
    usedCap < ALTAR_CAPACITY_PER_ORIGIN &&
    !selUltConflict;
  const selCanDeactivate = selActiveLv > 0;

  const activePresetIdx = meta.activePresetIndex?.[selectedOrigin] ?? 0;

  const handleSelectOrigin = (origin: OriginId) => {
    soundEngine.playUiClick();
    setSelectedOrigin(origin);
    setSelectedId(DEFAULT_NODE_BY_ORIGIN[origin]);
    setConfirmReset(false);
  };

  const handleReset = () => {
    if (spentResource <= 0) return;
    if (!confirmReset) {
      soundEngine.playUiClick();
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    onResetOrigin(selectedOrigin);
  };

  return (
    <div className="space-y-3.5 overflow-x-hidden min-w-0">
      {/* 1. Three Exclusive Altars Selector (hidden when viewing a single locked shrine branch) */}
      {!lockedOrigin && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 min-w-0">
          {ALTAR_ORIGIN_ORDER.map((origin) => {
            const def = TRI_ORIGIN_ALTARS[origin];
            const isCurrent = selectedOrigin === origin;
            const cap = getOriginActivePoints(activeMap, origin);
            const bal = meta[def.resourceKey] ?? 0;
            return (
              <button
                key={origin}
                type="button"
                onClick={() => handleSelectOrigin(origin)}
                className="text-left px-3.5 py-2.5 rounded-[3px] border transition-all cursor-pointer flex items-center justify-between gap-2.5 min-w-0"
                style={{
                  borderColor: isCurrent ? def.accent : 'rgba(140,109,70,0.4)',
                  background: isCurrent
                    ? `linear-gradient(135deg, ${def.softBg}, rgba(14,10,12,0.95))`
                    : 'rgba(12,9,11,0.82)',
                  boxShadow: isCurrent ? `inset 0 0 20px ${def.softBg}` : undefined,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <OriginTotemSvg origin={origin} color={def.accent} size={24} />
                  <div className="min-w-0">
                    <div
                      className="text-base font-serif font-bold truncate"
                      style={{ color: isCurrent ? def.accent : '#E8DEC8' }}
                    >
                      {def.name}
                    </div>
                    <div className="text-[12px] font-mono-num text-[#E8DEC8]">
                      {def.resourceLabel}：<span className="text-[#f3dfb6] font-bold">{bal}</span>
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right font-mono-num">
                  <div className="text-[12px] text-[#E8DEC8]/85">激活容量</div>
                  <div
                    className="text-sm font-bold"
                    style={{ color: cap > 0 ? def.accent : '#b8aa96' }}
                  >
                    {cap}/{ALTAR_CAPACITY_PER_ORIGIN}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 2. Capacity, Presets & Resource Actions Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-[3px] border bg-[#100c0e]/90 min-w-0"
        style={{ borderColor: altar.border }}
      >
        <div className="flex flex-wrap items-center gap-3 text-[13px] font-mono-num">
          <div className="flex items-center gap-1.5">
            <OriginTotemSvg origin={selectedOrigin} color={altar.accent} size={16} />
            <span className="text-[#E8DEC8]">{altar.resourceLabel}</span>
            <span className="text-base font-bold text-[#fde68a]">{resourceBalance}</span>
          </div>
          <span className="text-[#5c4a3a]" aria-hidden="true">|</span>
          <div>
            <span className="text-[#E8DEC8]">激活 </span>
            <span className="font-bold" style={{ color: altar.accent }}>
              {usedCap}/{ALTAR_CAPACITY_PER_ORIGIN}
            </span>
          </div>
          <span className="text-[#5c4a3a]" aria-hidden="true">|</span>
          <div>
            <span className="text-[#E8DEC8]">已解锁 </span>
            <span className="text-[#f3dfb6] font-bold">
              {unlockedCount}/{maxLevelsCount}
            </span>
            <span className="text-[12px] text-[#E8DEC8]/80 ml-1.5">
              ({spentResource}/{fullAltarCost})
            </span>
          </div>
        </div>

        {/* Presets & Camp controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_LABELS.map(({ idx, label }) => {
            const presetPts = getOriginActivePoints(meta.altarPresets?.[selectedOrigin]?.[idx], selectedOrigin);
            const isSel = activePresetIdx === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onApplyPreset(selectedOrigin, idx)}
                className="px-2.5 py-1 text-[12px] font-serif rounded-[2px] border cursor-pointer transition-colors"
                style={{
                  borderColor: isSel ? altar.accent : 'rgba(140,109,70,0.45)',
                  backgroundColor: isSel ? altar.softBg : '#0e0a0c',
                  color: isSel ? '#fdf4e1' : '#E8DEC8',
                }}
              >
                {label}({presetPts})
              </button>
            );
          })}
          <button
            type="button"
            title="保存当前激活配置到选中预设"
            onClick={() => onSavePreset(selectedOrigin, activePresetIdx)}
            className="px-2.5 py-1 text-[12px] font-serif rounded-[2px] border border-[#8C6D46]/55 bg-[#151012] text-[#fde68a] hover:border-[#fde68a] cursor-pointer flex items-center gap-1"
          >
            <Save className="w-3 h-3" />
            保存预设
          </button>
          <button
            type="button"
            title="免费清空当前激活点（不损失永久解锁）"
            disabled={usedCap <= 0}
            onClick={() => onClearActive(selectedOrigin)}
            className="px-2.5 py-1 text-[12px] font-serif rounded-[2px] border border-[#8C6D46]/45 bg-[#120d10] text-[#E8DEC8] hover:border-[#c8a878] disabled:opacity-35 cursor-pointer flex items-center gap-1"
          >
            <Trash2 className="w-3 h-3" />
            免费洗点
          </button>
          <button
            type="button"
            disabled={spentResource <= 0}
            onClick={handleReset}
            className="px-2.5 py-1 text-[12px] font-serif rounded-[2px] border disabled:opacity-35 cursor-pointer flex items-center gap-1"
            style={{
              borderColor: confirmReset ? '#E34A45' : 'rgba(140,109,70,0.45)',
              backgroundColor: confirmReset ? 'rgba(227,74,69,0.22)' : '#120d10',
              color: confirmReset ? '#fca5a5' : '#E8DEC8',
            }}
          >
            <RotateCcw className="w-3 h-3" />
            {confirmReset ? `确认退还 ${spentResource}` : '重置解锁'}
          </button>
          {onSwitchToPacts && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setConfirmReset(false);
                onSwitchToPacts();
              }}
              className="px-2.5 py-1 text-[12px] font-serif rounded-[2px] border border-[#E34A45]/55 bg-[#1b0f12] text-[#fca5a5] hover:border-[#FF5400] cursor-pointer flex items-center gap-1"
            >
              <Flame className="w-3 h-3" />
              深渊契约
            </button>
          )}
        </div>
      </div>

      {/* 3. Capacity Pip Bar */}
      <div className="flex items-center gap-1 px-0.5" aria-label={`激活容量 ${usedCap}/${ALTAR_CAPACITY_PER_ORIGIN}`}>
        {Array.from({ length: ALTAR_CAPACITY_PER_ORIGIN }).map((_, idx) => (
          <div
            key={idx}
            className="h-1.5 flex-1 rounded-[1px] transition-colors"
            style={{
              backgroundColor: idx < usedCap ? altar.accent : 'rgba(140,109,70,0.18)',
              boxShadow: idx < usedCap ? `0 0 6px ${altar.accent}66` : undefined,
            }}
          />
        ))}
      </div>

      {/* 4. 3 Branches × 5 Tiers Grid (15 Nodes per Altar) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 min-w-0">
        {originBranches.map((branch) => {
          const nodes = TRI_ORIGIN_NODES.filter((n) => n.branch === branch.id).sort((a, b) => a.tier - b.tier);
          const branchActPts = nodes.reduce((s, n) => s + getAltarNodeLevel(activeMap, n.id), 0);
          return (
            <div
              key={branch.id}
              className="p-2.5 rounded-[3px] border bg-[#0c090b]/88 flex flex-col min-w-0"
              style={{ borderColor: altar.border }}
            >
              <div
                className="flex items-center justify-between gap-2 pb-2 mb-2 border-b min-w-0"
                style={{ borderColor: altar.border }}
              >
                <div className="min-w-0">
                  <div className="text-[14px] font-serif font-bold truncate" style={{ color: altar.accent }}>
                    {branch.name}
                  </div>
                  <div className="text-[12px] text-[#E8DEC8]/90">{branch.subtitle}</div>
                </div>
                <span className="shrink-0 text-[12px] font-mono-num px-1.5 py-0.5 bg-[#161012] border border-[#8C6D46]/40 text-[#f3dfb6] rounded-[2px]">
                  激活 {branchActPts}
                </span>
              </div>

              <div className="flex flex-col items-stretch">
                {nodes.map((node, idx) => {
                  const unl = getAltarNodeLevel(unlockedMap, node.id);
                  const act = getAltarNodeLevel(activeMap, node.id);
                  const reqUnl = !node.requires || getAltarNodeLevel(unlockedMap, node.requires) >= 1;
                  const maxed = unl >= node.maxLevel;
                  const cost = getAltarNodeCost(node, unl);
                  const canAfford = !maxed && reqUnl && resourceBalance >= cost;
                  const isSel = selectedDef.id === node.id;

                  return (
                    <React.Fragment key={node.id}>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUiClick();
                          setConfirmReset(false);
                          setSelectedId(node.id);
                        }}
                        className={`relative text-left px-2.5 py-2 rounded-[3px] border transition-all cursor-pointer flex items-center gap-2 ${
                          isSel
                            ? 'ring-1 ring-[#fde68a]/85 bg-[#1d1516]'
                            : act > 0
                              ? 'bg-[#171113]'
                              : unl > 0
                                ? 'bg-[#120f11]'
                                : 'bg-[#0b080a] opacity-72 hover:opacity-95'
                        }`}
                        style={{
                          borderColor: isSel
                            ? '#fde68a'
                            : act > 0
                              ? altar.accent
                              : unl > 0
                                ? 'rgba(200,168,120,0.45)'
                                : 'rgba(90,76,68,0.35)',
                          boxShadow: act > 0 ? `inset 0 0 14px ${altar.softBg}` : undefined,
                        }}
                      >
                        <NodeGlyphSvg
                          origin={selectedOrigin}
                          tier={node.tier}
                          unlocked={unl > 0}
                          active={act > 0}
                          color={altar.accent}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="text-[13.5px] font-serif font-bold truncate flex items-center gap-1"
                              style={{ color: act > 0 ? '#fdf4e1' : unl > 0 ? '#E8DEC8' : '#b8aa96' }}
                            >
                              {node.isUltimate && <Crown className="w-3.5 h-3.5 shrink-0 text-[#fde68a]" />}
                              <span className="truncate">{node.name}</span>
                            </span>
                            <span className="text-[12px] font-mono-num shrink-0">
                              {maxed ? (
                                <span className="text-[#fde68a] flex items-center gap-0.5">
                                  <Check className="w-3 h-3" />
                                  {act}/{unl}
                                </span>
                              ) : !reqUnl ? (
                                <Lock className="w-3 h-3 text-[#9e9284]" />
                              ) : (
                                <span className={canAfford ? 'text-[#fde68a]' : 'text-[#f87171]'}>
                                  {cost}
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1 mt-0.5">
                            <span className="text-[12px] text-[#E8DEC8]/90 truncate">{node.effectShort}</span>
                            <span className="text-[11px] font-mono-num text-[#E8DEC8]/80 shrink-0">
                              T{node.tier} · {act}/{unl}/{node.maxLevel}
                            </span>
                          </div>
                        </div>
                      </button>

                      {idx < nodes.length - 1 && (
                        <div className="flex justify-center h-2.5" aria-hidden="true">
                          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                            <line
                              x1="5"
                              y1="0"
                              x2="5"
                              y2="10"
                              stroke={act > 0 ? altar.accent : unl > 0 ? 'rgba(200,168,120,0.45)' : 'rgba(110,96,86,0.28)'}
                              strokeWidth={act > 0 ? 1.8 : 1}
                              strokeDasharray={act > 0 ? undefined : '2 2'}
                            />
                          </svg>
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* 5. Selected Node Inspector & Unlock / Activate Controls */}
      <div className="gothic-parchment px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <NodeGlyphSvg
            origin={selectedOrigin}
            tier={selectedDef.tier}
            unlocked={selUnlockedLv > 0}
            active={selActiveLv > 0}
            color={altar.accent}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-serif font-bold text-[#fde68a] flex items-center gap-1">
                {selectedDef.isUltimate && <Crown className="w-4 h-4 text-[#fde68a]" />}
                {selectedDef.name}
              </span>
              <span className="text-[12px] font-mono-num px-1.5 py-0.5 bg-[#0e0a0b]/80 border border-[#8C6D46]/55 text-[#f3dfb6] rounded-[2px]">
                {altar.name} · T{selectedDef.tier}
              </span>
              <span className="text-[13px] font-mono-num text-[#E8DEC8]">
                解锁 {selUnlockedLv}/{selectedDef.maxLevel} · 激活 {selActiveLv}/{selUnlockedLv}
              </span>
            </div>
            <p className="text-[14px] text-[#E8DEC8] leading-relaxed mt-1">{selectedDef.desc}</p>
            <div className="flex flex-wrap items-center gap-3 mt-1 text-[12.5px]">
              {!selUnlockReqMet && selReqNode && (
                <span className="text-[#fca5a5] flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" /> 需先解锁【{selReqNode.name}】
                </span>
              )}
              {selUnlockReqMet && !selActiveReqMet && selReqNode && (
                <span className="text-[#fcd34d]">需先激活前置【{selReqNode.name}】至少 1 级</span>
              )}
              {selUltConflict && (
                <span className="text-[#fca5a5]">同一力量最多激活 1 个 T5 终极天赋</span>
              )}
              <span className="text-[#E8DEC8]/85">※ 局内生效于出发时冻结的天赋快照，营地调整下局生效。</span>
            </div>
          </div>
        </div>

        <div className="shrink-0 flex flex-wrap items-center gap-2">
          {/* Free Camp activation adjusters */}
          <div className="flex items-center border border-[#8C6D46]/55 rounded-[2px] bg-[#0e0b0d]">
            <button
              type="button"
              disabled={!selCanDeactivate}
              onClick={() => onToggleActive(selectedDef.id, -1)}
              className="px-2 py-1.5 text-[#f3dfb6] hover:bg-[#22191c] disabled:opacity-30 cursor-pointer"
              title="减少激活等级（不退还解锁）"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono-num text-[#fde68a]">
              激活 {selActiveLv}/{selUnlockedLv}
            </span>
            <button
              type="button"
              disabled={!selCanActivate}
              onClick={() => onToggleActive(selectedDef.id, 1)}
              className="px-2 py-1.5 text-[#f3dfb6] hover:bg-[#22191c] disabled:opacity-30 cursor-pointer"
              title="激活 1 级（消耗 1 点容量）"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Permanent Unlock button */}
          <GothicButton
            variant={selCanUnlock ? 'gold' : 'iron'}
            disabled={!selCanUnlock}
            onClick={() => {
              if (selCanUnlock) onUnlockNode(selectedDef.id);
            }}
            className="px-4 py-2 text-xs font-serif font-bold flex items-center gap-1.5 disabled:opacity-45"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {selMaxUnlocked
                ? '已满级解锁'
                : !selUnlockReqMet
                  ? '前置未解锁'
                  : `解锁 · ${selCost} ${altar.resourceLabel}`}
            </span>
          </GothicButton>
        </div>
      </div>
    </div>
  );
};

interface AbyssPactPanelProps {
  meta: MetaProgression;
  onToggleAbyssPact: (key: AbyssPactKey) => void;
  onStartWithPact?: () => void;
  onSwitchToSkills?: () => void;
}

export const AbyssPactPanel: React.FC<AbyssPactPanelProps> = ({
  meta,
  onToggleAbyssPact,
  onStartWithPact,
  onSwitchToSkills,
}) => {
  const activeAbyssPacts = meta.abyssPacts ?? [];
  const abyssDepth = getAbyssDepth(activeAbyssPacts);
  const abyssEmberBonus = abyssDepth * 15;
  const abyssRollFloorPct = Math.round(Math.min(86, 40 + abyssDepth * 4.2));

  return (
    <div className="space-y-4 overflow-x-hidden min-w-0">
      <div className="grid grid-cols-3 gap-2.5 p-3 gothic-stone-slot border border-[#8C6D46]/55 rounded-[3px] text-center font-mono-num min-w-0">
        <div>
          <div className="text-[13px] text-[#E8DEC8]">当前深渊深度</div>
          <div className="text-xl font-bold text-[#FF5400] mt-0.5">{abyssDepth} / 11</div>
        </div>
        <div>
          <div className="text-[13px] text-[#E8DEC8]">三源资源加成</div>
          <div className="text-xl font-bold text-[#fbbf24] mt-0.5">+{abyssEmberBonus}%</div>
        </div>
        <div>
          <div className="text-[13px] text-[#E8DEC8]">遗物保底下限</div>
          <div className="text-xl font-bold text-[#93c5fd] mt-0.5">{abyssRollFloorPct}%+</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
        {ABYSS_PACT_POOL.map((pact) => {
          const active = activeAbyssPacts.includes(pact.key);
          return (
            <button
              key={pact.key}
              type="button"
              onClick={() => onToggleAbyssPact(pact.key)}
              className={`gothic-iron-btn text-left p-3.5 flex items-start justify-between gap-3 min-w-0 ${
                active ? 'gothic-iron-btn-blood border-[#FF5400]' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="text-base font-serif font-bold"
                    style={{ color: active ? pact.accent : '#f3dfb6' }}
                  >
                    {pact.name}
                  </span>
                  <span className="text-[12px] font-mono-num px-1.5 py-0.5 bg-[#0e0a0b] border border-[#8C6D46]/55 text-[#fde68a] rounded-[2px]">
                    +{pact.depth} 深度
                  </span>
                </div>
                <p className="text-[14px] text-[#E8DEC8] leading-relaxed mt-1.5">{pact.summary}</p>
              </div>
              <div
                className={`shrink-0 mt-0.5 w-5 h-5 border rounded-[2px] flex items-center justify-center text-[11px] font-bold ${
                  active
                    ? 'bg-[#FF5400] border-[#FDE047] text-[#0B0A0D]'
                    : 'bg-[#0e0c12] border-[#8C6D46]/60 text-transparent'
                }`}
              >
                ✓
              </div>
            </button>
          );
        })}
      </div>

      <div className="pt-3 border-t border-[#8C6D46]/35 flex flex-wrap items-center justify-between gap-3">
        <div className="text-[13px] text-[#E8DEC8]">
          {abyssDepth === 0
            ? '当前未激活词缀，将以标准难度出发。'
            : `已激活 ${activeAbyssPacts.length} 条契约，局内左上角将常驻显示深渊深度。`}
        </div>
        <div className="flex items-center gap-2.5">
          {onSwitchToSkills && (
            <GothicButton
              variant="iron"
              onClick={() => {
                soundEngine.playUiClick();
                onSwitchToSkills();
              }}
              className="px-4 py-2 text-xs font-serif font-semibold flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D8B86B]" />
              <span>三源祭坛</span>
            </GothicButton>
          )}
          {onStartWithPact && (
            <GothicButton
              variant="gold"
              onClick={() => {
                soundEngine.playUiClick();
                onStartWithPact();
              }}
              className="px-6 py-2.5 text-sm font-serif font-bold tracking-wide"
            >
              以此契约出发（深度 {abyssDepth}）
            </GothicButton>
          )}
        </div>
      </div>
    </div>
  );
};
