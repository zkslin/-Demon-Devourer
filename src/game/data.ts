import {
  AbyssPactDef,
  AbyssPactKey,
  AchievementDef,
  ActiveContractCurse,
  AttackSpec,
  BestiaryEntryDef,
  BlacksmithDialogueEntry,
  BuildTag,
  ContractCurseKey,
  CorruptionStage,
  ElementType,
  GearAffix,
  GearMechanismKey,
  GearRarity,
  GearSlot,
  LootGear,
  MetaProgression,
  PowerForm,
  RoomDef,
  SynergyDef,
  UpgradeDef,
  WeaponType,
} from './types';
import { getGearRaritySpec } from './rarityConfig';

export const LOGICAL_WIDTH = 640;
export const LOGICAL_HEIGHT = 360;

export const ARENA_BOUNDS = {
  left: 52,
  right: 588,
  top: 64,
  bottom: 316,
};

export const INPUT_BUFFER_WINDOW = 0.15; // 150ms responsive input buffer
export const WOLF_INSTINCT_MAX = 4;
export const WOLF_INSTINCT_WINDOW = 1.2; // 1.20s baseline
export const SACRED_JUDGMENT_WINDOW = 2.6;

export const SELECTABLE_FORMS: PowerForm[] = ['pact', 'demon', 'half_demon', 'sacred', 'wolf'];

export const FORM_META: Record<
  PowerForm,
  {
    code: string;
    name: string;
    english: string;
    tagline: string;
    accentColor: string;
    ruleTitle: string;
    ruleSummary: string;
    tradeoff: string;
  }
> = {
  human: {
    code: 'P00',
    name: '沉铁持剑者',
    english: 'Ironweight Swordbearer',
    tagline: '纯武器路线 · 均衡稳重',
    accentColor: '#94a3b8',
    ruleTitle: '沉铁三段斩',
    ruleSummary: '保留稳健的攻防节奏与均衡恢复时间，无超自然约束，靠纯粹读招与走位制胜。',
    tradeoff: '无额外形态爆发规则，需依靠武器基本功与构筑强化破局。',
  },
  pact: {
    code: 'P01',
    name: 'P01 契印侵蚀',
    english: 'Covenant Erosion',
    tagline: '猩红契印 · 轻度魔化 · 疾速斩击',
    accentColor: '#fb7185',
    ruleTitle: '猩红契印 · 蚀锋',
    ruleSummary: '胸前燃起轻度魔化猩红契印，连击节奏更紧凑，命中敌方时附加微弱腐蚀爆裂与额外充能。',
    tradeoff: '轻度魔化会略微加快腐蚀值攀升，需留意自身走位与血线。',
  },
  demon: {
    code: 'P02',
    name: 'P02 魔刃觉醒',
    english: 'Demonblade Awakening',
    tagline: '魔化尖刺甲胄 · 猩红魔剑 · 破限范围',
    accentColor: '#ef4444',
    ruleTitle: '渊铁重剑 A1 · 破限斩击',
    ruleSummary:
      '披挂魔化尖刺甲胄并唤醒猩红魔剑，L3 斩击与重击范围大幅扩张（52px -> 74px），附带深渊震荡波与极高削韧。',
    tradeoff: '完整恢复时间延长（0.26s -> 0.40s），每次重挥后存在短暂「偿还硬直」，失位将面临敌方反打。',
  },
  half_demon: {
    code: 'P03',
    name: 'P03 深渊半魔',
    english: 'Abyssal Half-Demon',
    tagline: '恶魔双角 · 深渊双翼 · 重度魔化',
    accentColor: '#c084fc',
    ruleTitle: '半魔翼斩 · 沸血',
    ruleSummary: '展开深渊双翼与恶魔双角，进入重度魔化战斗姿态：位移迅猛、挥击附带广域暗红裂波与强力汲血潜力。',
    tradeoff: '重度魔化使受击风险上升，硬直与收招期间切忌贪刀。',
  },
  sacred: {
    code: 'P04',
    name: 'P04 神圣誓约',
    english: 'Sacred Oath',
    tagline: '白金圣甲 · 神圣光环 · 黄金圣剑',
    accentColor: '#eab308',
    ruleTitle: '守序之誓 / 审判之刃',
    ruleSummary:
      '披挂白金圣甲、头顶神圣光环、手持黄金圣剑。闪避敌招履行誓言后开启「审判窗口」，下一次近战化为远距「审判突刺」。',
    tradeoff: '未履行誓言前攻击节奏保守，错过 2.6 秒审判窗口则机会消散。',
  },
  wolf: {
    code: 'P05',
    name: 'P05 兽王传承',
    english: 'Beast King Legacy',
    tagline: '狼兽皮毛 · 兽纹甲胄 · 翡翠符文',
    accentColor: '#34d399',
    ruleTitle: '独立双爪与狩猎本能',
    ruleSummary:
      '身披狼兽皮毛与翡翠符文兽纹甲胄，以 L1 裂爪、L2 逆爪、L3 双爪裂杀作战。连续命中或侧背猎位叠满 4 层触发「强化撕裂」。',
    tradeoff: '本能仅维持 1.20 秒，需精准追猎与侧向走位保持攻势，切忌盲目原地连点。',
  },
};

export const WEAPON_ORDER: WeaponType[] = ['dagger', 'claws', 'scythe'];

export const WEAPON_META: Record<
  WeaponType,
  {
    id: WeaponType;
    name: string;
    shortName: string;
    hotkey: string;
    color: string;
    tagline: string;
    passive: string;
    ultNote: string;
  }
> = {
  dagger: {
    id: 'dagger',
    name: '沉铁剑',
    shortName: '沉铁剑',
    hotkey: '1',
    color: '#cbd5e1',
    tagline: '均衡三连 (1.0 / 1.1 / 1.5)',
    passive: '攻防节奏均衡，适合稳健闪避穿插输出。',
    ultNote: '魔魂解放期间附带赤焰增幅与更大斩击范围。',
  },
  claws: {
    id: 'claws',
    name: '猩红双爪',
    shortName: '双爪',
    hotkey: '2',
    color: '#f43f5e',
    tagline: '五段极快连击 (0.6/0.6/0.7/0.7/1.3)',
    passive: '血腥狂热：同目标每命中 5 次额外撕裂附加 1 层流血并使大招能量 +3。',
    ultNote: '魔魂解放期间化为高频赤焰十字交叉斩。',
  },
  scythe: {
    id: 'scythe',
    name: '深渊巨镰',
    shortName: '巨镰',
    hotkey: '3',
    color: '#c084fc',
    tagline: '两段巨幅横扫 (1.3 / 1.8) · +45% 范围',
    passive: '灵魂收割：长按攻击 0.4s 蓄力 360° 旋风斩并微拽聚怪，击杀回 2 HP。',
    ultNote: '魔魂解放期间蓄力减半(0.2s)，旋风斩追加 3 道赤焰月牙剑气。',
  },
};

export const WEAPON_ATTACKS: Record<
  WeaponType,
  {
    combo: AttackSpec[];
    chargeSpin?: AttackSpec;
  }
> = {
  dagger: {
    combo: [
      {
        step: 'L1',
        name: '沉铁剑 · 轻斩',
        windup: 0.042,
        active: 0.09,
        recovery: 0.12,
        radius: 46,
        arcDeg: 108,
        damage: 14, // 1.0x
        lungeSpeed: 185,
        hitstop: 0.04,
        shake: 4,
        knockback: 80,
      },
      {
        step: 'L2',
        name: '沉铁剑 · 回锋',
        windup: 0.046,
        active: 0.09,
        recovery: 0.14,
        radius: 48,
        arcDeg: 120,
        damage: 15, // 1.1x
        lungeSpeed: 200,
        hitstop: 0.04,
        shake: 4,
        knockback: 92,
      },
      {
        step: 'L3',
        name: '沉铁剑 · 沉铁重斩',
        windup: 0.1,
        active: 0.11,
        recovery: 0.22,
        radius: 54,
        arcDeg: 135,
        damage: 21, // 1.5x
        lungeSpeed: 235,
        hitstop: 0.075,
        shake: 10,
        knockback: 150,
        isHeavy: true,
      },
    ],
  },
  claws: {
    combo: [
      {
        step: 'L1',
        name: '双爪 · 左裂',
        windup: 0.03,
        active: 0.075,
        recovery: 0.085,
        radius: 42,
        arcDeg: 112,
        damage: 8, // 0.6x
        lungeSpeed: 175,
        hitstop: 0.036,
        shake: 3.5,
        knockback: 45,
      },
      {
        step: 'L2',
        name: '双爪 · 右撕',
        windup: 0.03,
        active: 0.075,
        recovery: 0.085,
        radius: 42,
        arcDeg: 115,
        damage: 8, // 0.6x
        lungeSpeed: 185,
        hitstop: 0.036,
        shake: 3.5,
        knockback: 45,
      },
      {
        step: 'L3',
        name: '双爪 · 交叉',
        windup: 0.03,
        active: 0.08,
        recovery: 0.09,
        radius: 44,
        arcDeg: 122,
        damage: 10, // 0.7x
        lungeSpeed: 195,
        hitstop: 0.04,
        shake: 4,
        knockback: 55,
      },
      {
        step: 'L4',
        name: '双爪 · 狂掠',
        windup: 0.03,
        active: 0.08,
        recovery: 0.095,
        radius: 45,
        arcDeg: 128,
        damage: 10, // 0.7x
        lungeSpeed: 210,
        hitstop: 0.04,
        shake: 4,
        knockback: 60,
      },
      {
        step: 'L5',
        name: '双爪 · 猩红处决',
        windup: 0.055,
        active: 0.1,
        recovery: 0.18,
        radius: 50,
        arcDeg: 140,
        damage: 18, // 1.3x
        lungeSpeed: 245,
        hitstop: 0.075,
        shake: 10,
        knockback: 135,
        isHeavy: true,
      },
    ],
  },
  scythe: {
    combo: [
      {
        step: 'L1',
        name: '巨镰 · 暗月横扫',
        windup: 0.16,
        active: 0.12,
        recovery: 0.22,
        radius: 67, // 46 * 1.45
        arcDeg: 170,
        damage: 18, // 1.3x
        lungeSpeed: 155,
        hitstop: 0.06,
        shake: 6.5,
        knockback: 40,
      },
      {
        step: 'L2',
        name: '巨镰 · 噬魂回刈',
        windup: 0.16,
        active: 0.13,
        recovery: 0.28,
        radius: 72, // ~48 * 1.45+
        arcDeg: 195,
        damage: 25, // 1.8x
        lungeSpeed: 175,
        hitstop: 0.085,
        shake: 10,
        knockback: 60,
        isHeavy: true,
      },
    ],
    chargeSpin: {
      step: 'HEAVY',
      name: '巨镰 · 旋风收割',
      windup: 0.06,
      active: 0.18,
      recovery: 0.26,
      radius: 82,
      arcDeg: 360,
      damage: 34,
      lungeSpeed: 90,
      hitstop: 0.085,
      shake: 10,
      knockback: 50,
      isHeavy: true,
    },
  },
};

export const FORM_ATTACKS: Record<PowerForm, Record<'L1' | 'L2' | 'L3' | 'HEAVY' | 'SKILL_E', AttackSpec>> = {
  human: {
    L1: {
      step: 'L1',
      name: '第一段 · 沉铁斜斩',
      windup: 0.045,
      active: 0.09,
      recovery: 0.13,
      radius: 46,
      arcDeg: 105,
      damage: 12,
      lungeSpeed: 175,
      hitstop: 0.04,
      shake: 4,
      knockback: 82,
    },
    L2: {
      step: 'L2',
      name: '第二段 · 逆手横扫',
      windup: 0.048,
      active: 0.09,
      recovery: 0.15,
      radius: 48,
      arcDeg: 120,
      damage: 14,
      lungeSpeed: 195,
      hitstop: 0.04,
      shake: 4,
      knockback: 95,
    },
    L3: {
      step: 'L3',
      name: '第三段 · 蓄势重斩',
      windup: 0.1,
      active: 0.11,
      recovery: 0.24,
      radius: 54,
      arcDeg: 135,
      damage: 32,
      lungeSpeed: 235,
      hitstop: 0.075,
      shake: 10,
      knockback: 155,
      isHeavy: true,
    },
    HEAVY: {
      step: 'HEAVY',
      name: '重击 · 裂地沉斩',
      windup: 0.22,
      active: 0.12,
      recovery: 0.28,
      radius: 62,
      arcDeg: 150,
      damage: 44,
      lungeSpeed: 165,
      hitstop: 0.075,
      shake: 7,
      knockback: 185,
      isHeavy: true,
    },
    SKILL_E: {
      step: 'SKILL_E',
      name: '残影突进斩',
      windup: 0.06,
      active: 0.12,
      recovery: 0.18,
      radius: 54,
      arcDeg: 110,
      damage: 30,
      lungeSpeed: 390,
      hitstop: 0.05,
      shake: 4.5,
      knockback: 120,
    },
  },
  pact: {
    L1: {
      step: 'L1',
      name: 'L1 · 契印斜斩',
      windup: 0.04,
      active: 0.085,
      recovery: 0.11,
      radius: 49,
      arcDeg: 112,
      damage: 13,
      lungeSpeed: 195,
      hitstop: 0.04,
      shake: 4,
      knockback: 86,
    },
    L2: {
      step: 'L2',
      name: 'L2 · 侵蚀回锋',
      windup: 0.042,
      active: 0.09,
      recovery: 0.13,
      radius: 52,
      arcDeg: 128,
      damage: 15,
      lungeSpeed: 210,
      hitstop: 0.042,
      shake: 4.5,
      knockback: 98,
    },
    L3: {
      step: 'L3',
      name: 'L3 · 猩红契印斩',
      windup: 0.09,
      active: 0.11,
      recovery: 0.21,
      radius: 60,
      arcDeg: 145,
      damage: 36,
      lungeSpeed: 245,
      hitstop: 0.072,
      shake: 9,
      knockback: 162,
      isHeavy: true,
    },
    HEAVY: {
      step: 'HEAVY',
      name: '重击 · 蚀血重劈',
      windup: 0.2,
      active: 0.12,
      recovery: 0.26,
      radius: 66,
      arcDeg: 160,
      damage: 46,
      lungeSpeed: 180,
      hitstop: 0.075,
      shake: 7.5,
      knockback: 190,
      isHeavy: true,
    },
    SKILL_E: {
      step: 'SKILL_E',
      name: '契印瞬斩',
      windup: 0.055,
      active: 0.12,
      recovery: 0.17,
      radius: 58,
      arcDeg: 118,
      damage: 32,
      lungeSpeed: 405,
      hitstop: 0.05,
      shake: 5,
      knockback: 128,
    },
  },
  half_demon: {
    L1: {
      step: 'L1',
      name: 'L1 · 翼掠魔斩',
      windup: 0.042,
      active: 0.09,
      recovery: 0.13,
      radius: 54,
      arcDeg: 124,
      damage: 15,
      lungeSpeed: 210,
      hitstop: 0.042,
      shake: 4.5,
      knockback: 100,
    },
    L2: {
      step: 'L2',
      name: 'L2 · 深渊横裂',
      windup: 0.046,
      active: 0.1,
      recovery: 0.14,
      radius: 60,
      arcDeg: 142,
      damage: 18,
      lungeSpeed: 225,
      hitstop: 0.045,
      shake: 5,
      knockback: 118,
    },
    L3: {
      step: 'L3',
      name: 'L3 · 半魔降临斩',
      windup: 0.095,
      active: 0.12,
      recovery: 0.28,
      radius: 72,
      arcDeg: 170,
      damage: 42,
      lungeSpeed: 260,
      hitstop: 0.075,
      shake: 10,
      knockback: 195,
      isHeavy: true,
    },
    HEAVY: {
      step: 'HEAVY',
      name: '深渊翼爆斩',
      windup: 0.22,
      active: 0.14,
      recovery: 0.34,
      radius: 78,
      arcDeg: 195,
      damage: 52,
      lungeSpeed: 195,
      hitstop: 0.082,
      shake: 9,
      knockback: 215,
      isHeavy: true,
    },
    SKILL_E: {
      step: 'SKILL_E',
      name: '暗翼折冲',
      windup: 0.055,
      active: 0.12,
      recovery: 0.19,
      radius: 64,
      arcDeg: 138,
      damage: 36,
      lungeSpeed: 425,
      hitstop: 0.055,
      shake: 5.5,
      knockback: 142,
    },
  },
  wolf: {
    L1: {
      step: 'L1',
      name: 'L1 · 裂爪',
      windup: 0.038,
      active: 0.08,
      recovery: 0.1,
      radius: 44,
      arcDeg: 112,
      damage: 11,
      lungeSpeed: 215,
      hitstop: 0.04,
      shake: 4,
      knockback: 72,
    },
    L2: {
      step: 'L2',
      name: 'L2 · 逆爪',
      windup: 0.042,
      active: 0.09,
      recovery: 0.11,
      radius: 46,
      arcDeg: 132,
      damage: 13,
      lungeSpeed: 235,
      hitstop: 0.04,
      shake: 4,
      knockback: 88,
    },
    L3: {
      step: 'L3',
      name: 'L3 · 双爪裂杀',
      windup: 0.1,
      active: 0.11,
      recovery: 0.21,
      radius: 50,
      arcDeg: 130,
      damage: 30,
      lungeSpeed: 265,
      hitstop: 0.075,
      shake: 10,
      knockback: 148,
      isHeavy: true,
    },
    HEAVY: {
      step: 'HEAVY',
      name: '狼王扑杀',
      windup: 0.18,
      active: 0.13,
      recovery: 0.24,
      radius: 56,
      arcDeg: 140,
      damage: 42,
      lungeSpeed: 270,
      hitstop: 0.07,
      shake: 6.5,
      knockback: 160,
      isHeavy: true,
    },
    SKILL_E: {
      step: 'SKILL_E',
      name: '猎影突袭',
      windup: 0.05,
      active: 0.11,
      recovery: 0.15,
      radius: 50,
      arcDeg: 120,
      damage: 28,
      lungeSpeed: 420,
      hitstop: 0.045,
      shake: 4.5,
      knockback: 100,
    },
  },
  sacred: {
    L1: {
      step: 'L1',
      name: 'L1 · 圣言斜斩',
      windup: 0.045,
      active: 0.09,
      recovery: 0.13,
      radius: 46,
      arcDeg: 105,
      damage: 11,
      lungeSpeed: 168,
      hitstop: 0.04,
      shake: 4,
      knockback: 76,
    },
    L2: {
      step: 'L2',
      name: 'L2 · 秩序横扫',
      windup: 0.048,
      active: 0.09,
      recovery: 0.14,
      radius: 48,
      arcDeg: 118,
      damage: 14,
      lungeSpeed: 185,
      hitstop: 0.04,
      shake: 4,
      knockback: 92,
    },
    L3: {
      step: 'L3',
      name: 'L3 · 戒律重击',
      windup: 0.1,
      active: 0.1,
      recovery: 0.22,
      radius: 54,
      arcDeg: 128,
      damage: 30,
      lungeSpeed: 220,
      hitstop: 0.075,
      shake: 10,
      knockback: 145,
      isHeavy: true,
    },
    HEAVY: {
      step: 'HEAVY',
      name: '圣光镇压',
      windup: 0.2,
      active: 0.12,
      recovery: 0.25,
      radius: 60,
      arcDeg: 150,
      damage: 40,
      lungeSpeed: 150,
      hitstop: 0.07,
      shake: 6.5,
      knockback: 175,
      isHeavy: true,
    },
    SKILL_E: {
      step: 'SKILL_E',
      name: '圣裁冲锋',
      windup: 0.06,
      active: 0.12,
      recovery: 0.17,
      radius: 54,
      arcDeg: 105,
      damage: 28,
      lungeSpeed: 370,
      hitstop: 0.048,
      shake: 4.5,
      knockback: 130,
    },
  },
  demon: {
    L1: {
      step: 'L1',
      name: 'L1 · 魔刃重切',
      windup: 0.046,
      active: 0.09,
      recovery: 0.15,
      radius: 52,
      arcDeg: 118,
      damage: 14,
      lungeSpeed: 180,
      hitstop: 0.04,
      shake: 4,
      knockback: 96,
    },
    L2: {
      step: 'L2',
      name: 'L2 · 深渊回劈',
      windup: 0.05,
      active: 0.1,
      recovery: 0.16,
      radius: 58,
      arcDeg: 135,
      damage: 17,
      lungeSpeed: 205,
      hitstop: 0.04,
      shake: 4,
      knockback: 115,
    },
    L3: {
      step: 'L3',
      name: 'L3 · 渊铁重剑破限斩',
      windup: 0.1,
      active: 0.13,
      recovery: 0.38,
      radius: 74,
      arcDeg: 165,
      damage: 44,
      lungeSpeed: 245,
      hitstop: 0.075,
      shake: 10,
      knockback: 200,
      isHeavy: true,
    },
    HEAVY: {
      step: 'HEAVY',
      name: '深渊裂界斩',
      windup: 0.25,
      active: 0.14,
      recovery: 0.42,
      radius: 80,
      arcDeg: 185,
      damage: 56,
      lungeSpeed: 180,
      hitstop: 0.085,
      shake: 9.5,
      knockback: 220,
      isHeavy: true,
    },
    SKILL_E: {
      step: 'SKILL_E',
      name: '魔影折跃',
      windup: 0.06,
      active: 0.12,
      recovery: 0.22,
      radius: 64,
      arcDeg: 130,
      damage: 34,
      lungeSpeed: 400,
      hitstop: 0.055,
      shake: 5.5,
      knockback: 140,
    },
  },
};

export const SACRED_JUDGMENT_ATTACK: AttackSpec = {
  step: 'L3',
  name: '审判之刃 · 裁决突刺',
  windup: 0.07,
  active: 0.13,
  recovery: 0.18,
  radius: 92,
  arcDeg: 58,
  damage: 54,
  lungeSpeed: 310,
  hitstop: 0.08,
  shake: 7.5,
  knockback: 180,
  isHeavy: true,
  isThrust: true,
};

export const UPGRADE_POOL: UpgradeDef[] = [
  // Elements
  {
    id: 'elem_fire',
    name: '余烬附魔 · 火焰',
    category: 'element',
    rarity: 'common',
    compatibleForms: 'all',
    element: 'fire',
    tags: ['fire'],
    summary: '攻击附着「灼烧」，持续造成火焰伤害；与暗影触发「侵蚀爆燃」，与血液触发「血焰」。',
    condition: '任意攻击命中',
  },
  {
    id: 'elem_ice',
    name: '凛冬霜纹 · 冰霜',
    category: 'element',
    rarity: 'common',
    compatibleForms: 'all',
    element: 'ice',
    tags: ['ice'],
    summary: '攻击施加「寒冷」减速敌人攻速与移速；与雷电触发「碎冰导电」，与暗影触发「寒影禁锢」。',
    condition: '任意攻击命中',
  },
  {
    id: 'elem_lightning',
    name: '天罚电弧 · 雷电',
    category: 'element',
    rarity: 'common',
    compatibleForms: 'all',
    element: 'lightning',
    tags: ['lightning'],
    summary: '攻击积累「感电」，满层可短暂打断普通敌人起手；与冰霜触发「碎冰导电」，与血液触发「血脉传导」。',
    condition: '任意攻击命中',
  },
  {
    id: 'elem_blood',
    name: '猩红狂涌 · 血液',
    category: 'element',
    rarity: 'rare',
    compatibleForms: 'all',
    element: 'blood',
    tags: ['blood'],
    summary: '施加「流血」持续损伤，击败流血目标额外恢复 5 HP；与火焰触发「血焰」。',
    condition: '任意攻击命中',
  },
  {
    id: 'elem_shadow',
    name: '深渊蚀刻 · 暗影',
    category: 'element',
    rarity: 'rare',
    compatibleForms: 'all',
    element: 'shadow',
    tags: ['shadow'],
    summary: '施加「侵蚀」标记，使目标受到的所有伤害提升 20%；与冰霜触发「寒影禁锢」。',
    condition: '任意攻击命中',
  },
  // Attack Behavior Rewrites & Relics
  {
    id: 'beh_heavy_break',
    name: '沉重破击',
    category: 'behavior',
    rarity: 'rare',
    compatibleForms: 'all',
    tags: ['stagger'],
    summary: 'L3 与重击攻击范围扩大 22%，且对敌人失衡条额外造成 50% 削韧。',
    tradeoff: '重击恢复期延长 0.06 秒。',
    condition: '第三段重击 / 重击',
  },
  {
    id: 'beh_aftershock',
    name: '余震回响',
    category: 'behavior',
    rarity: 'epic',
    compatibleForms: 'all',
    tags: ['stagger'],
    summary: 'L3 或重击命中目标 0.25 秒后，在落点引爆一次真实二次冲击波（造成 16 点范围伤害）。',
    condition: '重击命中敌人',
  },
  {
    id: 'beh_flank_hunt',
    name: '回身狩猎',
    category: 'behavior',
    rarity: 'rare',
    compatibleForms: ['wolf', 'human'],
    tags: ['crit', 'dodge'],
    summary: '从敌人侧面或背后命中时伤害提高 32%（乘法易伤）；狼王形态下侧背命中直接叠加 2 层狩猎本能。',
    condition: '侧翼或背后站位（猎位）',
  },
  {
    id: 'beh_instinct_grace',
    name: '本能宽限',
    category: 'behavior',
    rarity: 'rare',
    compatibleForms: ['wolf'],
    tags: ['blood', 'crit'],
    summary: '狩猎本能维持窗口从 1.20 秒延长至 1.85 秒，且强化撕裂额外附带 12 点撕裂伤害。',
    condition: '狼王形态',
  },
  {
    id: 'beh_oath_echo',
    name: '守序反击',
    category: 'behavior',
    rarity: 'epic',
    compatibleForms: ['sacred'],
    tags: ['dodge', 'stagger'],
    summary: '履行誓言后，审判窗口延长至 3.6 秒，且「审判之刃」命中时恢复 8 HP 并击退周围敌群。',
    condition: '闪避敌人有效攻击后',
  },
  {
    id: 'beh_blood_pact',
    name: '血契残章',
    category: 'relic',
    rarity: 'epic',
    compatibleForms: ['demon', 'human'],
    tags: ['blood', 'curse'],
    summary: '渊铁重剑 L3 与重击伤害提高 30%（恶魔乘区），且命中时释放深渊血斩波。',
    tradeoff: '每次重击消耗 4 HP（生命低于 16 时不扣除）。',
    condition: '遗物 · 恶魔契约相性极佳',
  },
  {
    id: 'relic_iron_ring',
    name: '断裂的铁王戒',
    category: 'relic',
    rarity: 'common',
    compatibleForms: 'all',
    tags: ['stagger'],
    summary: '重击命中敌人后获得 1.8 秒「铁壁」状态，期间受到伤害降低 35%。',
    condition: '遗物 · 重击命中触发',
  },
  {
    id: 'relic_armor_rend',
    name: '裂甲锋芒',
    category: 'behavior',
    rarity: 'common',
    compatibleForms: 'all',
    tags: ['crit', 'dodge'],
    summary: '每次闪避后 1.2 秒内的首记斩击暴击率提升至 100%（进入暴击独立乘区）。',
    condition: '闪避后反击窗口',
  },
  {
    id: 'relic_swift_step',
    name: '幽影步履',
    category: 'relic',
    rarity: 'common',
    compatibleForms: 'all',
    tags: ['dodge'],
    summary: '闪避冷却缩短 20%，且残影突进（E）冷却缩短 1.2 秒。',
    condition: '常驻机动强化',
  },
  // Double-Edged Cursed Upgrades (Layer 3: Risk & Burst Leverage)
  {
    id: 'curse_glass_edge',
    name: '薄命锋刃',
    category: 'curse',
    rarity: 'cursed',
    compatibleForms: 'all',
    tags: ['curse', 'crit'],
    summary: '恶魔增伤 +22%，暴击倍率 +0.40（独立乘区爆发）。',
    tradeoff: '生命上限降低 15%，并承受 +25 腐蚀值。',
    condition: '双刃契约 · 高爆发风险',
    curseCost: 25,
  },
  {
    id: 'curse_frenzy_heart',
    name: '狂乱魔心',
    category: 'curse',
    rarity: 'cursed',
    compatibleForms: 'all',
    tags: ['curse', 'blood'],
    summary: '所有攻击前摇与后摇缩短 18%，且每次击杀回复 4 HP。',
    tradeoff: '受到的所有伤害提高 18%，并承受 +20 腐蚀值。',
    condition: '双刃契约 · 嗜血快攻',
    curseCost: 20,
  },
  {
    id: 'curse_greed_sigil',
    name: '贪婪烙印',
    category: 'curse',
    rarity: 'cursed',
    compatibleForms: 'all',
    tags: ['curse'],
    summary: '恶魔余烬获取提高 60%，未鉴定魔器爆率翻倍且更易出现紫/暗金品阶。',
    tradeoff: '敌人对你造成的伤害提高 12%，并承受 +25 腐蚀值。',
    condition: '双刃契约 · 刷宝狂潮',
    curseCost: 25,
  },
  {
    id: 'curse_abyss_echo',
    name: '深渊回旋',
    category: 'curse',
    rarity: 'cursed',
    compatibleForms: 'all',
    tags: ['curse', 'shadow', 'dodge'],
    summary: '闪避或切换形态时释放暗影刃波（20 点范围伤害并施加暗影侵蚀）。',
    tradeoff: '闪避冷却延长 0.10 秒，并承受 +30 腐蚀值。',
    condition: '双刃契约 · 切换与闪避联动',
    curseCost: 30,
  },
  // === CSV 规格：鲜血祝福 (BLD_01 ~ BLD_06) ===
  {
    id: 'BLD_01',
    name: '撕裂之刃',
    category: 'behavior',
    rarity: 'common',
    compatibleForms: 'all',
    tags: ['blood'],
    summary: '普攻附带流血（6/秒，持续 3 秒，上限 5 层）。',
    condition: '命中触发 (OnHit)',
    params: { dot_dmg: 6, duration: 3, max_stack: 5 },
  },
  {
    id: 'BLD_02',
    name: '嗜血渴望',
    category: 'relic',
    rarity: 'common',
    compatibleForms: 'all',
    tags: ['blood'],
    summary: '击杀流血中的敌人恢复 3 点生命。',
    condition: '击杀触发 (OnKill)',
    params: { heal_hp: 3 },
  },
  {
    id: 'BLD_03',
    name: '血怒狂热',
    category: 'behavior',
    rarity: 'common',
    compatibleForms: 'all',
    tags: ['blood'],
    summary: '生命低于 50% 时攻速 +20%、全伤 +15%。',
    condition: '被动 (Passive)',
    params: { hp_thresh: 0.5, atk_spd: 0.2, dmg_bonus: 0.15 },
  },
  {
    id: 'BLD_04',
    name: '鲜血引爆',
    category: 'behavior',
    rarity: 'rare',
    compatibleForms: 'all',
    tags: ['blood'],
    summary: '终结段普攻引爆敌人身上的流血，造成 2.0 倍范围伤害。',
    condition: '连段终结 (OnComboFinisher)',
    params: { burst_mult: 2.0, radius: 2.5 },
  },
  {
    id: 'BLD_05',
    name: '血债血偿',
    category: 'relic',
    rarity: 'rare',
    compatibleForms: 'all',
    tags: ['blood'],
    summary: '受击时对周围敌人施加 3 层流血，并获得 15 点护盾（3 秒）。',
    condition: '受击触发 (OnDamaged)',
    params: { apply_stack: 3, shield: 15, duration: 3 },
  },
  {
    id: 'BLD_06',
    name: '猩红魔神',
    category: 'behavior',
    rarity: 'epic',
    compatibleForms: 'all',
    tags: ['blood', 'crit'],
    summary: '重击/突进技能改为消耗 10% 当前生命，范围 +50% 且流血可以暴击。',
    condition: '技能触发 (OnSkill)',
    params: { hp_cost: 0.1, scale: 1.5, dot_crit: true },
  },
  // === CSV 规格：暗影祝福 (SHD_01 ~ SHD_06) ===
  {
    id: 'SHD_01',
    name: '鬼步',
    category: 'behavior',
    rarity: 'common',
    compatibleForms: 'all',
    tags: ['shadow', 'dodge', 'crit'],
    summary: '闪避后移速 +30%（2 秒），且下次普攻暴击率 +40%。',
    condition: '闪避触发 (OnDash)',
    params: { move_spd: 0.3, duration: 2, next_crit: 0.4 },
  },
  {
    id: 'SHD_02',
    name: '背刺专精',
    category: 'relic',
    rarity: 'common',
    compatibleForms: 'all',
    tags: ['shadow', 'crit'],
    summary: '背后/侧翼攻击暴击伤害 +50%。',
    condition: '背刺触发 (OnBackstab)',
    params: { backstab_crit_dmg: 0.5 },
  },
  {
    id: 'SHD_03',
    name: '暗影淬毒',
    category: 'behavior',
    rarity: 'common',
    compatibleForms: 'all',
    tags: ['shadow', 'crit'],
    summary: '暴击使敌人减速 25% 且易伤 15%（持续 3 秒）。',
    condition: '暴击触发 (OnCrit)',
    params: { slow: 0.25, vuln: 0.15, duration: 3 },
  },
  {
    id: 'SHD_04',
    name: '幻影残像',
    category: 'behavior',
    rarity: 'rare',
    compatibleForms: 'all',
    tags: ['shadow', 'dodge'],
    summary: '闪避原地留下 1 秒后自爆的暗影分身，造成 35 点范围伤害。',
    condition: '闪避触发 (OnDash)',
    params: { clone_dmg: 35, delay: 1.0, radius: 2.0 },
  },
  {
    id: 'SHD_05',
    name: '影袭连斩',
    category: 'relic',
    rarity: 'rare',
    compatibleForms: 'all',
    tags: ['shadow', 'crit', 'dodge'],
    summary: '暴击击杀立即重置闪避冷却并回复能量（缩减突进斩冷却）。',
    condition: '暴击击杀 (OnCritKill)',
    params: { reset_dash: true, energy: 1 },
  },
  {
    id: 'SHD_06',
    name: '夜幕降临',
    category: 'behavior',
    rarity: 'epic',
    compatibleForms: 'all',
    tags: ['shadow', 'dodge', 'crit'],
    summary: '闪避冷却减半，闪避后 1.5 秒内普攻发射必暴暗影剑气。',
    condition: '闪避触发 (OnDash)',
    params: { dash_cd_mult: 0.5, buff_dur: 1.5, wave_mult: 0.8 },
  },
  // === CSV 规格：双刃诅咒 (CRS_01 ~ CRS_06) ===
  {
    id: 'CRS_01',
    name: '贪婪之眼',
    category: 'curse',
    rarity: 'cursed',
    tier: 1,
    compatibleForms: 'all',
    tags: ['curse'],
    summary: '装备掉落率 +50%，恶魔余烬获取 +40%。',
    tradeoff: '重铸/净化费用翻倍，且营火安全屋无法回血。',
    condition: '一阶双刃契约 (Tier1)',
    curseCost: 18,
    params: { drop_rate: 0.5, gold_gain: 0.4, shop_mult: 2.0, safe_heal: false },
  },
  {
    id: 'CRS_02',
    name: '玻璃大炮',
    category: 'curse',
    rarity: 'cursed',
    tier: 1,
    compatibleForms: 'all',
    tags: ['curse', 'crit'],
    summary: '最终伤害独立乘区 +45%。',
    tradeoff: '受到的所有伤害翻倍。',
    condition: '一阶双刃契约 (Tier1)',
    curseCost: 22,
    params: { final_dmg: 0.45, dmg_taken_mult: 2.0 },
  },
  {
    id: 'CRS_03',
    name: '狂战士血契',
    category: 'curse',
    rarity: 'cursed',
    tier: 1,
    compatibleForms: 'all',
    tags: ['curse', 'blood', 'crit'],
    summary: '暴击率 +35%，暴击伤害 +80%，攻速 +30%，击杀回复 2 点生命。',
    tradeoff: '受到的伤害 +50%（无被动扣血，操作躲避即可白嫖神装）。',
    condition: '一阶双刃契约 (Tier1)',
    curseCost: 20,
    params: { atk_spd: 0.3, crit_rate: 0.35, crit_dmg: 0.8, kill_heal: 2, dmg_taken_mult: 1.5 },
  },
  {
    id: 'CRS_04',
    name: '盲目狂怒',
    category: 'curse',
    rarity: 'cursed',
    tier: 2,
    compatibleForms: 'all',
    tags: ['curse', 'crit'],
    summary: '暴击伤害 +100%，技能冷却缩短 35%。',
    tradeoff: '非暴击伤害 -25%，受到的伤害 +25%（视野保持通透）。',
    condition: '二阶双刃契约 (Tier2)',
    curseCost: 28,
    params: { crit_dmg: 1.0, skill_cd_mult: 0.65, non_crit_mult: 0.75, dmg_taken_mult: 1.25 },
  },
  {
    id: 'CRS_05',
    name: '荆棘王冠',
    category: 'curse',
    rarity: 'cursed',
    tier: 2,
    compatibleForms: 'all',
    tags: ['curse', 'dodge', 'blood'],
    summary: '闪避穿过敌人削减其 15% 当前生命并缩减突进冷却。',
    tradeoff: '闪避失去无敌帧（改为 50% 减伤）。',
    condition: '二阶双刃契约 (Tier2)',
    curseCost: 26,
    params: { dash_pct_dmg: 0.15, dash_invuln: false, dash_dr: 0.5 },
  },
  {
    id: 'CRS_06',
    name: '恶魔献祭',
    category: 'curse',
    rarity: 'cursed',
    tier: 2,
    compatibleForms: 'all',
    tags: ['curse'],
    summary: '所有局内祝福效果等级 +1（伤害与触发放大），魔器必出稀有以上。',
    tradeoff: '生命上限永久锁定为 30 点。',
    condition: '二阶双刃契约 (Tier2)',
    curseCost: 30,
    params: { blessing_lv: 1, max_hp_cap: 30 },
  },
  // === 新增 CSV 祝福：鲜血/暗影扩展 & 魔魂系 ===
  {
    id: 'BLD_07',
    name: '血爪狂乱',
    category: 'behavior',
    rarity: 'rare',
    compatibleForms: 'all',
    tags: ['blood'],
    summary: '攻速 +15%，连续命中同一目标使其受到的流血伤害每层 +8%（上限 5 层）。',
    condition: '命中触发 (OnHit)',
    params: { atk_spd: 0.15, bleed_vuln_per_hit: 0.08, max_stack: 5 },
  },
  {
    id: 'BLD_08',
    name: '嗜血收割者',
    category: 'behavior',
    rarity: 'rare',
    compatibleForms: 'all',
    tags: ['blood'],
    summary: '重击/蓄力范围 +25%，击杀溢出回血 100% 转为临时护盾。',
    condition: '重击触发 (OnHeavy)',
    params: { heavy_radius: 0.25, overheal_shield: true },
  },
  {
    id: 'SHD_07',
    name: '死神华尔兹',
    category: 'behavior',
    rarity: 'rare',
    compatibleForms: 'all',
    tags: ['shadow', 'dodge'],
    summary: '蓄力期间获 50% 减伤与霸体，释放蓄力瞬间附带无敌冲刺。',
    condition: '蓄力触发 (OnCharge)',
    params: { charge_dr: 0.5, charge_dash: true },
  },
  {
    id: 'SHD_08',
    name: '千影连袭',
    category: 'behavior',
    rarity: 'rare',
    compatibleForms: 'all',
    tags: ['shadow', 'crit'],
    summary: '完成整套普攻连段后发射一道自动追踪暗影飞刃造成 0.6 倍伤害。',
    condition: '连段终结 (OnComboEnd)',
    params: { finisher_blade_mult: 0.6 },
  },
  {
    id: 'DMN_01',
    name: '魔焰沸腾',
    category: 'relic',
    rarity: 'common',
    compatibleForms: 'all',
    tags: ['curse'],
    summary: '魔魂解放充能效率 +30%，大招释放爆裂范围 +35%。',
    condition: '被动 (Passive)',
    params: { gauge_gain: 0.3, burst_radius: 0.35 },
  },
  {
    id: 'DMN_02',
    name: '深渊余烬',
    category: 'behavior',
    rarity: 'common',
    compatibleForms: 'all',
    tags: ['curse', 'fire', 'dodge'],
    summary: '恶魔变身期间每次闪避在原地留下 2.5 秒赤焰火海灼烧敌人。',
    condition: '魔化闪避 (OnDemonDash)',
    params: { trail_dur: 2.5, trail_dmg: 8 },
  },
  {
    id: 'DMN_03',
    name: '不灭魔躯',
    category: 'relic',
    rarity: 'rare',
    compatibleForms: 'all',
    tags: ['curse'],
    summary: '能量 ≥50 时受致命伤免疫死亡，消耗全部能量强行变身 5 秒并回 25% 血。',
    condition: '致命伤触发 (OnLethal)',
    params: { gauge_req: 50, revive_dur: 5.0, revive_hp: 0.25 },
  },
  {
    id: 'DMN_04',
    name: '魔王降世',
    category: 'behavior',
    rarity: 'cursed',
    compatibleForms: 'all',
    tags: ['curse'],
    summary: '恶魔变身期间闪避无冷却且延长上限提至 8 秒。',
    tradeoff: '魔化结束时腐蚀 +15。',
    condition: '传说魔魂祝福 (Legendary)',
    curseCost: 0,
    params: { demon_dash_cd: 0.0, max_extend: 8.0, end_corruption: 15 },
  },
];

export const DUNGEON_ROOMS: RoomDef[] = [
  {
    index: 0,
    floor: 1,
    floorName: '第一层 · 堕落修道院',
    roomName: '腐化前厅 · 热身波次',
    type: 'combat',
    theme: 'abbey',
  },
  {
    index: 1,
    floor: 1,
    floorName: '第一层 · 堕落修道院',
    roomName: '圣殿长廊 · 远程伏击',
    type: 'combat',
    theme: 'abbey',
  },
  {
    index: 2,
    floor: 2,
    floorName: '第二层 · 亡者墓穴',
    roomName: '碎骨地窟 · 混编围剿',
    type: 'combat',
    theme: 'crypt',
  },
  {
    index: 3,
    floor: 2,
    floorName: '第二层 · 亡者墓穴',
    roomName: '深渊防线 · 精英守卫',
    type: 'elite',
    theme: 'crypt',
  },
  {
    index: 4,
    floor: 2,
    floorName: '第二层 · 亡者墓穴',
    roomName: '审判王座 · 堕落队长',
    type: 'boss',
    theme: 'crypt',
  },
];

export const ELEMENT_INFO: Record<
  ElementType,
  { name: string; color: string; short: string }
> = {
  fire: { name: '火焰', color: '#FF5400', short: '焰' },
  ice: { name: '冰霜', color: '#38bdf8', short: '霜' },
  lightning: { name: '雷电', color: '#facc15', short: '雷' },
  blood: { name: '血液', color: '#E62E2E', short: '血' },
  shadow: { name: '暗影', color: '#9D4EDD', short: '影' },
};

export const BUILD_TAG_META: Record<BuildTag, { label: string; color: string }> = {
  fire: { label: '引燃', color: '#FF5400' },
  ice: { label: '冰霜', color: '#38bdf8' },
  lightning: { label: '雷电', color: '#facc15' },
  blood: { label: '流血', color: '#E62E2E' },
  shadow: { label: '暗影', color: '#9D4EDD' },
  crit: { label: '暴击', color: '#fde047' },
  dodge: { label: '闪避', color: '#93c5fd' },
  curse: { label: '契约', color: '#f43f5e' },
  stagger: { label: '破防', color: '#fbbf24' },
};

const buildRarityMetaEntry = (
  rarity: GearRarity,
  salvage: number,
  flatAtk: number,
  corruption: number,
  labelOverride?: string
) => {
  const spec = getGearRaritySpec(rarity);
  return {
    label: labelOverride ?? spec.zhName,
    color: spec.color,
    glow: spec.borderColor,
    salvage,
    flatAtk,
    corruption,
    rank: spec.rank,
  };
};

export const RARITY_META: Record<
  GearRarity,
  { label: string; color: string; glow: string; salvage: number; flatAtk: number; corruption: number; rank: number }
> = {
  common: buildRarityMetaEntry('common', 12, 0, 0),
  rare: buildRarityMetaEntry('rare', 24, 2, 5),
  epic: buildRarityMetaEntry('epic', 40, 4, 12),
  cursed: buildRarityMetaEntry('cursed', 60, 5, 20, `${getGearRaritySpec('cursed').zhName}·魔器`),
};

export const GEAR_SLOT_LABELS: Record<GearSlot, string> = {
  weapon: '主武器',
  armor: '重甲',
  relic: '魔器',
};

const GEAR_BASES: Record<GearSlot, string[]> = {
  weapon: ['断钢大剑', '猩红战刃', '曜铁斩刀', '噬魂阔剑'],
  armor: ['沉铁胸甲', '荆棘重铠', '曜铁板甲', '深渊战甲'],
  relic: ['碎裂王戒', '兽骨符石', '深渊刻玺', '圣裁挂坠', '苍白魔眼', '灰烬圣杯'],
};

const AFFIX_PREFIX: Record<GearRarity, string[]> = {
  common: ['旧铸', '铁纹', '磨砺'],
  rare: ['锐利', '凛冽', '猎手', '破阵'],
  epic: ['王庭', '耀斑', '裁决', '狂猎'],
  cursed: ['亵渎', '噬命', '渊蚀', '狂乱'],
};

// Pure mechanism-only affixes (Layer 1) — NO raw "+35% fire damage" bloat!
export const MECHANISM_AFFIX_POOL: Record<GearMechanismKey, GearAffix> = {
  dodge_flame_decoy: {
    key: 'dodge_flame_decoy',
    label: '余烬残影',
    tags: ['fire', 'dodge'],
    summary: '闪避在原地留下一道火焰残影，引燃周围敌人并施加灼烧。',
  },
  dodge_frost_nova: {
    key: 'dodge_frost_nova',
    label: '寒霜折跃',
    tags: ['ice', 'dodge'],
    summary: '闪避时释放寒霜微环，减速周围敌群。',
  },
  blood_lightning_arc: {
    key: 'blood_lightning_arc',
    label: '血雷引动',
    tags: ['blood', 'lightning'],
    summary: '命中流血目标时有 35% 概率迸发感电电弧。',
  },
  shadow_execute_mark: {
    key: 'shadow_execute_mark',
    label: '暗影烙印',
    tags: ['shadow', 'crit'],
    summary: '暴击命中自动施加暗影侵蚀标记（放大后续易伤乘区）。',
  },
  pact_crit_ramp: {
    key: 'pact_crit_ramp',
    label: '契约嗜锋',
    tags: ['curse', 'crit'],
    summary: '每次触发恶魔契约/承受诅咒，本局暴击率 +2%（上限 10%）。',
  },
  stagger_soul_spark: {
    key: 'stagger_soul_spark',
    label: '碎魂余辉',
    tags: ['stagger'],
    summary: '每次打断敌方架势破防时，额外迸出 1 枚恶魔余烬晶核。',
  },
  switch_iron_pulse: {
    key: 'switch_iron_pulse',
    label: '易形守御',
    tags: ['dodge', 'stagger'],
    summary: '战斗中切换形态时获得 1.0 秒「铁壁」减伤保护。',
  },
  crit_bleed_edge: {
    key: 'crit_bleed_edge',
    label: '裂血锋芒',
    tags: ['blood', 'crit'],
    summary: '暴击命中必定撕开伤口并施加 1 层流血。',
  },
  burn_lightning_overload: {
    key: 'burn_lightning_overload',
    label: '炽雷共振',
    tags: ['fire', 'lightning'],
    summary: '攻击灼烧中的敌人时额外叠加感电层数。',
  },
  serrated_blood_blade: {
    key: 'serrated_blood_blade',
    label: '饮血锯齿刃',
    tags: ['blood'],
    summary: '第三段普攻额外附加 2 层流血；对满层(5层)流血目标再叠时回复 2 点生命。',
  },
  thorn_heavy_plate: {
    key: 'thorn_heavy_plate',
    label: '荆棘重甲',
    tags: ['blood'],
    summary: '最大生命 +20；溢出治疗量 100% 转化为临时护盾（上限 30，持续 5 秒）。',
  },
  crimson_heart_pendant: {
    key: 'crimson_heart_pendant',
    label: '猩红心脏吊坠',
    tags: ['blood', 'curse'],
    summary: '生命上限锁定为 70%，但流血跳伤间隔缩短至 0.66 秒。',
  },
};

const MECHANISM_KEYS = Object.keys(MECHANISM_AFFIX_POOL) as GearMechanismKey[];

let nextGearSeq = 1;

export const SALVAGE_EMBER_BASE = 10;
export const REFORGE_BASE_EMBER = 15;
export const REFORGE_BASE_SOULS = 50;
export const MAX_ENHANCE_LEVEL = 3;

export const TEMPER_COSTS: Record<number, { embers: number; souls: number }> = {
  1: { embers: 30, souls: 100 },
  2: { embers: 60, souls: 250 },
  3: { embers: 120, souls: 500 },
};

function getBaseRangeForGear(slot: GearSlot, rarity: GearRarity): {
  type: 'atk_add' | 'crit_rate_add' | 'hp_add';
  min: number;
  max: number;
} {
  if (slot === 'weapon') {
    const map: Record<GearRarity, { min: number; max: number }> = {
      common: { min: 3.0, max: 7.0 },
      rare: { min: 4.0, max: 9.0 },
      epic: { min: 5.0, max: 11.0 },
      cursed: { min: 6.0, max: 13.0 },
    };
    return { type: 'atk_add', ...map[rarity] };
  }
  if (slot === 'armor') {
    const map: Record<GearRarity, { min: number; max: number }> = {
      common: { min: 10, max: 22 },
      rare: { min: 14, max: 28 },
      epic: { min: 18, max: 36 },
      cursed: { min: 24, max: 46 },
    };
    return { type: 'hp_add', ...map[rarity] };
  }
  const map: Record<GearRarity, { min: number; max: number }> = {
    common: { min: 2.5, max: 6.0 },
    rare: { min: 4.0, max: 8.5 },
    epic: { min: 5.0, max: 10.5 },
    cursed: { min: 6.0, max: 12.5 },
  };
  return { type: 'crit_rate_add', ...map[rarity] };
}

function roundOneDecimal(val: number): number {
  return Math.round(val * 10) / 10;
}

export function normalizeGear(gear: LootGear): LootGear {
  const def = getBaseRangeForGear(gear.slot, gear.rarity);
  const min = typeof gear.baseRollMin === 'number' ? gear.baseRollMin : def.min;
  const max = typeof gear.baseRollMax === 'number' ? gear.baseRollMax : def.max;
  const enhanceLevel =
    typeof gear.enhanceLevel === 'number' ? Math.max(0, Math.min(MAX_ENHANCE_LEVEL, Math.floor(gear.enhanceLevel))) : 0;
  const effMax = roundOneDecimal(max * (1 + 0.2 * enhanceLevel));
  const initialRoll =
    typeof gear.baseRoll === 'number'
      ? Math.max(min, Math.min(effMax, roundOneDecimal(gear.baseRoll)))
      : roundOneDecimal(min + (max - min) * (0.4 + Math.random() * 0.2));

  return {
    ...gear,
    baseStatType: gear.baseStatType ?? def.type,
    baseRollMin: min,
    baseRollMax: max,
    baseRoll: initialRoll,
    enhanceLevel,
    reforgeCount: typeof gear.reforgeCount === 'number' ? Math.max(0, Math.floor(gear.reforgeCount)) : 0,
    investedEmbers: typeof gear.investedEmbers === 'number' ? Math.max(0, Math.floor(gear.investedEmbers)) : 0,
  };
}

export function getEffectiveBaseRollBounds(gear: LootGear): {
  type: 'atk_add' | 'crit_rate_add' | 'hp_add';
  label: string;
  unit: '%' | ' HP';
  min: number;
  max: number;
  current: number;
  enhanceLevel: number;
} {
  const n = normalizeGear(gear);
  const enhanceLevel = n.enhanceLevel ?? 0;
  const min = n.baseRollMin ?? (n.slot === 'armor' ? 10 : 3.0);
  const max = roundOneDecimal((n.baseRollMax ?? (n.slot === 'armor' ? 22 : 7.0)) * (1 + 0.2 * enhanceLevel));
  const current = Math.max(min, Math.min(max, n.baseRoll ?? min));
  const type =
    n.baseStatType ??
    (n.slot === 'weapon' ? 'atk_add' : n.slot === 'armor' ? 'hp_add' : 'crit_rate_add');
  return {
    type,
    label: type === 'atk_add' ? '基础攻击' : type === 'hp_add' ? '最大生命' : '暴击率',
    unit: type === 'hp_add' ? ' HP' : '%',
    min,
    max,
    current,
    enhanceLevel,
  };
}

export function getReforgeCost(gear: LootGear): { embers: number; souls: number; mult: number } {
  const count = gear.reforgeCount ?? 0;
  const mult = Math.min(3, roundOneDecimal(1 + 0.2 * count));
  return {
    embers: Math.round(REFORGE_BASE_EMBER * mult),
    souls: Math.round(REFORGE_BASE_SOULS * mult),
    mult,
  };
}

export function getSalvageEmberYield(gear: LootGear): number {
  return SALVAGE_EMBER_BASE + Math.floor((gear.investedEmbers ?? 0) * 0.5);
}

export function createStarterWeapon(): LootGear {
  const affix = MECHANISM_AFFIX_POOL.switch_iron_pulse;
  return normalizeGear({
    id: 'starter_iron_blade',
    name: '旧铸·沉铁长剑',
    slot: 'weapon',
    rarity: 'common',
    baseAtkFlat: 0,
    corruption: 0,
    tags: [...affix.tags],
    affixes: [affix],
    salvageValue: 10,
    baseStatType: 'atk_add',
    baseRollMin: 3.0,
    baseRollMax: 7.0,
    baseRoll: 4.8,
    enhanceLevel: 0,
    reforgeCount: 0,
    investedEmbers: 0,
  });
}

export function createStarterArmor(): LootGear {
  const affix = MECHANISM_AFFIX_POOL.thorn_heavy_plate;
  return normalizeGear({
    id: 'starter_iron_plate',
    name: '旧铸·沉铁胸甲',
    slot: 'armor',
    rarity: 'common',
    baseAtkFlat: 0,
    corruption: 0,
    tags: [...affix.tags],
    affixes: [affix],
    salvageValue: 12,
    baseStatType: 'hp_add',
    baseRollMin: 10,
    baseRollMax: 22,
    baseRoll: 15,
    enhanceLevel: 0,
    reforgeCount: 0,
    investedEmbers: 0,
  });
}

export function generateLootGear(
  floor: number,
  curseTier: number,
  hasGreed: boolean,
  guaranteeRare = false,
  abyssDepth = 0
): LootGear {
  const slotRoll = Math.random();
  const slot: GearSlot = slotRoll < 0.36 ? 'weapon' : slotRoll < 0.6 ? 'armor' : 'relic';

  const roll = Math.random();
  const rareBonus = curseTier * 0.06 + (floor - 1) * 0.08 + (hasGreed ? 0.14 : 0) + abyssDepth * 0.025;
  let rarity: GearRarity = 'common';
  if (roll < 0.1 + rareBonus * 0.55) {
    rarity = 'cursed';
  } else if (roll < 0.28 + rareBonus) {
    rarity = 'epic';
  } else if (roll < 0.62 + rareBonus * 0.7 || guaranteeRare) {
    rarity = 'rare';
  }

  // Iron Law 1: rarity only changes affix count (1..4) and tiny flat baseAtk (0..5)
  const affixCount = rarity === 'cursed' ? 4 : rarity === 'epic' ? 3 : rarity === 'rare' ? 2 : 1;
  const chosenKeys = [...MECHANISM_KEYS].sort(() => Math.random() - 0.5).slice(0, Math.min(affixCount, MECHANISM_KEYS.length));
  const affixes = chosenKeys.map((k) => MECHANISM_AFFIX_POOL[k]);

  const tagSet = new Set<BuildTag>();
  for (const a of affixes) {
    for (const t of a.tags) tagSet.add(t);
  }
  if (rarity === 'cursed') tagSet.add('curse');

  const meta = RARITY_META[rarity];
  const prefixList = AFFIX_PREFIX[rarity];
  const baseList = GEAR_BASES[slot];
  const name = `${prefixList[Math.floor(Math.random() * prefixList.length)]}·${baseList[Math.floor(Math.random() * baseList.length)]}`;
  const range = getBaseRangeForGear(slot, rarity);
  // Initial roll strictly in 40%~60% band at depth 0; each Abyss Depth level lifts the base floor significantly
  const minBand = Math.min(0.86, 0.4 + abyssDepth * 0.042);
  const maxBand = Math.min(1.0, Math.max(minBand + 0.12, 0.6 + abyssDepth * 0.036));
  const initRoll = roundOneDecimal(range.min + (range.max - range.min) * (minBand + Math.random() * (maxBand - minBand)));

  return {
    id: `relic_${nextGearSeq++}_${Date.now().toString(36)}`,
    name,
    slot,
    rarity,
    baseAtkFlat: meta.flatAtk,
    corruption: meta.corruption,
    tags: Array.from(tagSet),
    affixes,
    salvageValue: meta.salvage + (floor - 1) * 8,
    baseStatType: range.type,
    baseRollMin: range.min,
    baseRollMax: range.max,
    baseRoll: initRoll,
    enhanceLevel: 0,
    reforgeCount: 0,
    investedEmbers: 0,
  };
}

export function evaluateSynergies(upgrades: string[], curseCount: number): SynergyDef[] {
  const out: SynergyDef[] = [];
  if (curseCount >= 2) {
    out.push({
      id: 'syn_dual_edge',
      name: '双刃共鸣',
      color: '#f43f5e',
      summary: '暴击伤害 +20%，破防额外掉落恶魔余烬',
    });
  }
  if (upgrades.includes('elem_blood') && upgrades.includes('elem_fire')) {
    out.push({
      id: 'syn_blood_inferno',
      name: '血焰炼狱',
      color: '#ef4444',
      summary: '血焰爆发伤害额外 +35%',
    });
  }
  if (upgrades.includes('elem_ice') && upgrades.includes('elem_lightning')) {
    out.push({
      id: 'syn_storm_shatter',
      name: '霜雷风暴',
      color: '#38bdf8',
      summary: '碎冰导电连锁范围扩大 +35px',
    });
  }
  if (upgrades.includes('elem_shadow') && (upgrades.includes('beh_flank_hunt') || upgrades.includes('curse_glass_edge'))) {
    out.push({
      id: 'syn_shadow_exec',
      name: '暗影处决',
      color: '#c084fc',
      summary: '对低于 35% 生命且受侵蚀的目标暴击增伤 +30%',
    });
  }
  return out;
}

export const CORRUPTION_STAGE_META: Record<
  CorruptionStage,
  { label: string; color: string; desc: string }
> = {
  lucid: {
    label: '清醒',
    color: '#94a3b8',
    desc: '无负面影响，正常掉落。',
  },
  eroded: {
    label: '侵蚀',
    color: '#f59e0b',
    desc: '激活双刃契约诅咒，敌人有概率变异为魔化精英并掉落高稀有度魔器。',
  },
  demon_avatar: {
    label: '恶魔化身',
    color: '#f43f5e',
    desc: '生命上限锁定为 30%（玻璃大炮），获得高额暴击/吸血/增伤加成，Boss 进入狂暴。',
  },
};

export const CONTRACT_CURSE_POOL: Record<ContractCurseKey, Omit<ActiveContractCurse, 'devoured'>> = {
  frenzy_pact: {
    key: 'frenzy_pact',
    name: '狂热契约',
    bonusLabel: '移速与攻速 +20%',
    penaltyLabel: '受到的伤害 +25%',
  },
  greed_pact: {
    key: 'greed_pact',
    name: '贪婪契约',
    bonusLabel: '暴击率 +25%，恶魔余烬掉落翻倍',
    penaltyLabel: '受到的伤害 +30%',
  },
  blood_pact: {
    key: 'blood_pact',
    name: '嗜血契约',
    bonusLabel: '伤害 +18%，击杀回复 6 HP',
    penaltyLabel: '受到的伤害 +25%',
  },
};

export const CONTRACT_CURSE_KEYS = Object.keys(CONTRACT_CURSE_POOL) as ContractCurseKey[];

export const REFORGE_COST = 35;
export const PURIFY_COST = 30;

export function reforgeGearAffix(gear: LootGear): LootGear {
  if (gear.affixes.length === 0) return gear;
  const idx = Math.floor(Math.random() * gear.affixes.length);
  const usedKeys = new Set(gear.affixes.map((a) => a.key));
  const candidates = MECHANISM_KEYS.filter((k) => !usedKeys.has(k));
  const nextKey =
    candidates.length > 0
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : MECHANISM_KEYS[Math.floor(Math.random() * MECHANISM_KEYS.length)];

  const nextAffixes = gear.affixes.map((a, i) => (i === idx ? MECHANISM_AFFIX_POOL[nextKey] : a));
  const tagSet = new Set<BuildTag>();
  for (const a of nextAffixes) {
    for (const t of a.tags) tagSet.add(t);
  }
  if (gear.rarity === 'cursed') tagSet.add('curse');

  return {
    ...gear,
    affixes: nextAffixes,
    tags: Array.from(tagSet),
  };
}

export const BLACKSMITH_DIALOGUES: BlacksmithDialogueEntry[] = [
  {
    id: 'DLG_STORY_01',
    priority: 100,
    conditionKey: 'first_visit',
    conditionVal: true,
    speaker: '铁匠莫尔',
    text: '哼，火盆又吐出一个新人？看看你这身破烂，连深渊第一层的灰烬都扛不住。',
    optionA: '这里是哪？我明明死了。',
    replyA: '只要火盆不灭，你的骨灰就会被重新捏成人形。把捡回来的破烂拿出来吧。',
    optionB: '少废话，帮我看看装备。',
    replyB: '急性子的小鬼，我喜欢。把带恶魔气息的东西放上铁砧！',
  },
  {
    id: 'DLG_STORY_04',
    priority: 95,
    conditionKey: 'boss_1_killed',
    conditionVal: true,
    speaker: '铁匠莫尔',
    text: '（接过焦黑徽记，重锤停在半空）……这是队长的徽记。原来你真的做到了。',
    optionA: '他到最后也没恢复理智。',
    replyA: '能从诅咒里解脱已经是最好的结局了。拿着图纸，真正的恶魔还在更深处。',
    optionB: '只是顺手解决罢了。',
    replyB: '少嘴硬了，拿好这张新图纸，下次别死在半路上。',
  },
  {
    id: 'DLG_STORY_02',
    priority: 90,
    conditionKey: 'death_count',
    conditionVal: 3,
    speaker: '铁匠莫尔',
    text: '（左臂黑铁义肢发出刺耳摩擦声）……又是这种熟悉的恶魔气息。',
    optionA: '你的手臂怎么了？',
    replyA: '十年前在深渊底层留下的纪念品。记住，别太相信契约诅咒给你的力量。',
    optionB: '只是普通战利品罢了。',
    replyB: '随便你怎么说，别到时候被诅咒吞得连骨头都不剩。',
  },
  {
    id: 'DLG_STORY_03',
    priority: 85,
    conditionKey: 'triggered_tier2_curse',
    conditionVal: true,
    speaker: '铁匠莫尔',
    text: '你刚才在下面魔化了吧？我在营地都能闻到你身上那股狂暴的血腥味！',
    optionA: '那股力量确实很强。',
    replyA: '我当年的队长也是这么说的！他最终彻底失去理智，成了第一层尽头的怪物。',
    optionB: '我能控制得住它。',
    replyB: '希望如此。下次遇到那个挥巨斧的怪物，替我送他一程。',
  },
  {
    id: 'DLG_DEATH_CURSE',
    priority: 50,
    conditionKey: 'last_death_reason',
    conditionVal: 'curse',
    speaker: '铁匠莫尔',
    text: '贪婪地签下恶魔契约，结果被人轻轻碰一下就碎成渣了吧？',
  },
  {
    id: 'DLG_DEATH_BOSS',
    priority: 50,
    conditionKey: 'last_death_reason',
    conditionVal: 'boss',
    speaker: '铁匠莫尔',
    text: '差点就摸到那怪物的喉咙了，对吧？去重铸一下词条，下次把它的头拧下来。',
  },
  {
    id: 'DLG_DEFAULT',
    priority: 10,
    conditionKey: 'always',
    conditionVal: true,
    speaker: '铁匠莫尔',
    text: '想活命就别空着手下去。要鉴定遗物，还是洗练词条？',
  },
];

// === 成就系统定义 (14项) ===
export const ACHIEVEMENT_POOL: AchievementDef[] = [
  {
    id: 'ach_first_blood',
    title: '初尝鲜血',
    desc: '累计击杀 1 名地牢敌人',
    category: 'combat',
    target: 1,
    rewardSouls: 20,
    rewardEmbers: 10,
    statKey: 'totalKills',
  },
  {
    id: 'ach_slayer_50',
    title: '血染回廊',
    desc: '累计击杀 50 名敌人',
    category: 'combat',
    target: 50,
    rewardSouls: 60,
    rewardEmbers: 25,
    statKey: 'totalKills',
  },
  {
    id: 'ach_slayer_150',
    title: '噬魔狂徒',
    desc: '累计击杀 150 名敌人',
    category: 'combat',
    target: 150,
    rewardSouls: 120,
    rewardEmbers: 50,
    statKey: 'totalKills',
  },
  {
    id: 'ach_perfect_dodge_10',
    title: '刀锋游走',
    desc: '触发完美/极限闪避 10 次',
    category: 'combat',
    target: 10,
    rewardSouls: 60,
    rewardEmbers: 25,
    statKey: 'totalPerfectDodges',
  },
  {
    id: 'ach_backstab_master',
    title: '破盾背刺',
    desc: '绕后背刺「黑铁盾卫」打出 5 次暴击',
    category: 'combat',
    target: 5,
    rewardSouls: 50,
    rewardEmbers: 25,
    statKey: 'totalShieldBackstabs',
  },
  {
    id: 'ach_bomber_tactic',
    title: '借刀杀人',
    desc: '利用渊火自爆虫爆炸伤害其他敌人 3 次',
    category: 'combat',
    target: 3,
    rewardSouls: 60,
    rewardEmbers: 30,
    statKey: 'totalBomberFriendlyHits',
  },
  {
    id: 'ach_bleed_burst',
    title: '鲜血绽放',
    desc: '使用「鲜血引爆」引爆流血 5 次',
    category: 'build',
    target: 5,
    rewardSouls: 50,
    rewardEmbers: 25,
    statKey: 'totalBleedBursts',
  },
  {
    id: 'ach_demon_ult_3',
    title: '魔魂觉醒',
    desc: '沉铁持剑者释放「魔魂解放」恶魔变身 3 次',
    category: 'build',
    target: 3,
    rewardSouls: 50,
    rewardEmbers: 20,
    statKey: 'totalDemonUlts',
  },
  {
    id: 'ach_demon_avatar',
    title: '深渊化身',
    desc: '腐蚀值达到 71 以上并觉醒「恶魔化身」',
    category: 'build',
    target: 1,
    rewardSouls: 70,
    rewardEmbers: 35,
    statKey: 'demonAvatarTriggered',
  },
  {
    id: 'ach_relic_hunter',
    title: '魔器藏家',
    desc: '累计拾取 5 件未鉴定魔器',
    category: 'build',
    target: 5,
    rewardSouls: 60,
    rewardEmbers: 30,
    statKey: 'totalGearLooted',
  },
  {
    id: 'ach_weapon_master',
    title: '兵刃精通',
    desc: '分别使用沉铁剑、猩红双爪、深渊巨镰击败至少 1 名敌人',
    category: 'weapon',
    target: 3,
    rewardSouls: 80,
    rewardEmbers: 35,
    statKey: 'weaponsUsedCount',
  },
  {
    id: 'ach_boss1_kill',
    title: '队长安息',
    desc: '击败第一层领主「堕落队长 · 瓦伦」',
    category: 'boss',
    target: 1,
    rewardSouls: 80,
    rewardEmbers: 40,
    statKey: 'boss1Killed',
  },
  {
    id: 'ach_boss_counter',
    title: '魔魂对波',
    desc: '开启「魔魂解放」击碎堕落队长的魔魂吞噬',
    category: 'boss',
    target: 1,
    rewardSouls: 100,
    rewardEmbers: 60,
    statKey: 'totalBossCounters',
  },
  {
    id: 'ach_boss2_kill',
    title: '群狼之末',
    desc: '击败第二层领主「深渊狼王 · 芬里尔」并通关',
    category: 'boss',
    target: 1,
    rewardSouls: 150,
    rewardEmbers: 80,
    statKey: 'boss2Killed',
  },
];

export function getAchievementProgress(meta: MetaProgression, def: AchievementDef): number {
  switch (def.statKey) {
    case 'weaponsUsedCount':
      return meta.stats.weaponsUsed.length;
    case 'boss1Killed':
      return meta.story.boss1Killed || (meta.bestiary.boss_paladin?.kills ?? 0) > 0 ? 1 : 0;
    case 'boss2Killed':
      return meta.runsCompleted > 0 || (meta.bestiary.boss_wolf_king?.kills ?? 0) > 0 ? 1 : 0;
    default:
      return meta.stats[def.statKey] as number;
  }
}

// === 怪物与掉落图鉴 (8种) ===
export const BESTIARY_DEFS: BestiaryEntryDef[] = [
  {
    kind: 'skeleton',
    name: '骸骨守卫',
    tier: 'normal',
    floorLabel: '第一层 · 堕落修道院',
    hpLabel: '约 75 ~ 105',
    speedLabel: '中等',
    traitTitle: '基础近战',
    mechanicDesc: '挥舞锈剑发动扇形劈砍，前摇清晰，常成群巡逻。',
    counterTip: '利用沉铁剑或猩红双爪连段压制硬直，看到黄光预警后侧闪反击。',
    accentColor: '#cbd5e1',
    drops: [
      { label: '恶魔余烬', chance: '100%（1颗）', color: '#fbbf24', note: '基础 6 魂，随腐蚀与贪婪倍率提升' },
      { label: '生命血珠', chance: '18%（受伤时）', color: '#f87171', note: '回复 12 HP' },
      { label: '未鉴定魔器', chance: '16% + 腐蚀加成', color: '#60a5fa', note: '可收入收纳箱带回营地鉴定' },
    ],
  },
  {
    kind: 'archer',
    name: '枯骨弓手',
    tier: 'normal',
    floorLabel: '第一层 · 堕落修道院',
    hpLabel: '约 55 ~ 80',
    speedLabel: '较慢 · 保持距离',
    traitTitle: '远程追踪锁瞄',
    mechanicDesc: '拉弓蓄力时前 60% 追踪玩家位置，随后锁定直线红线射出魔箭。',
    counterTip: '利用石柱遮挡箭矢，或在锁瞄后横移闪避近身斩杀。',
    accentColor: '#fb923c',
    drops: [
      { label: '恶魔余烬', chance: '100%（1颗）', color: '#fbbf24', note: '基础 6 魂，随腐蚀倍率提升' },
      { label: '生命血珠', chance: '18%（受伤时）', color: '#f87171', note: '回复 12 HP' },
      { label: '未鉴定魔器', chance: '16% + 腐蚀加成', color: '#60a5fa', note: '受贪婪烙印/贪婪之眼翻倍加成' },
    ],
  },
  {
    kind: 'butcher',
    name: '深渊屠夫',
    tier: 'elite',
    floorLabel: '第一层 / 第二层',
    hpLabel: '约 175 ~ 230',
    speedLabel: '缓慢 · 高韧性',
    traitTitle: '重斧震地',
    mechanicDesc: '挥舞巨斧砸击前方圆形区域，造成高额伤害与击退，自带护甲受击判定。',
    counterTip: '高韧性不易打断，等其重击落地进入恢复窗口再集中爆发破防。',
    accentColor: '#f87171',
    drops: [
      { label: '恶魔余烬', chance: '100%（精英2颗）', color: '#fbbf24', note: '精英基础 14 魂，普通 6 魂' },
      { label: '生命血珠', chance: '45%（精英受伤）', color: '#f87171', note: '回复 12 HP' },
      { label: '未鉴定魔器', chance: '精英 100% 稀有以上', color: '#c084fc', note: '高概率产出精良/史诗/魔器' },
    ],
  },
  {
    kind: 'priest',
    name: '堕落祭司',
    tier: 'normal',
    floorLabel: '第二层 · 亡者墓穴',
    hpLabel: '约 83 ~ 115',
    speedLabel: '缓慢 · 远程拉扯',
    traitTitle: '定点诅咒法阵',
    mechanicDesc: '锁定玩家当前位置吟唱紫色诅咒法阵，延迟引爆造成暗影伤害。',
    counterTip: '切忌站桩输出，听到吟唱音效立刻闪避出紫圈并突进切后排。',
    accentColor: '#c084fc',
    drops: [
      { label: '恶魔余烬', chance: '100%（1颗）', color: '#fbbf24', note: '基础 6 魂，随腐蚀倍率提升' },
      { label: '生命血珠', chance: '18%（受伤时）', color: '#f87171', note: '回复 12 HP' },
      { label: '未鉴定魔器', chance: '16% + 腐蚀加成', color: '#60a5fa', note: '恶魔献祭下必出稀有以上' },
    ],
  },
  {
    kind: 'bomber_bug',
    name: '渊火自爆虫',
    tier: 'normal',
    floorLabel: '第 2 房起 · 特殊波次',
    hpLabel: '约 45 ~ 65',
    speedLabel: '极快（1.15×）',
    traitTitle: '高压追击 · 借刀杀人',
    mechanicDesc: '高速冲向玩家，进入 90px 后膨胀闪烁红光并预警 0.7 秒，引爆时同时伤害玩家与周围所有敌军并附加灼烧！',
    counterTip: '引诱它靠近黑铁盾卫或精英怪，在红圈闪满瞬间无敌闪避，借自爆清场。',
    accentColor: '#f97316',
    drops: [
      { label: '恶魔余烬', chance: '100%（击杀时）', color: '#fbbf24', note: '若主动击杀可掉落恶魔余烬' },
      { label: '友军自爆收益', chance: '48 群体火焰伤害', color: '#fb923c', note: '引爆其他怪物可达成「借刀杀人」成就' },
      { label: '未鉴定魔器', chance: '16% + 腐蚀加成', color: '#60a5fa', note: '主动斩杀可正常掉落魔器' },
    ],
  },
  {
    kind: 'iron_shield',
    name: '黑铁盾卫',
    tier: 'elite',
    floorLabel: '第 3 房起 · 精英防线',
    hpLabel: '约 120 ~ 180',
    speedLabel: '缓慢 · 重盾推进',
    traitTitle: '定向塔盾格挡',
    mechanicDesc: '正面 120° 格挡 75% 伤害且免疫暴击；每 3.5 秒蓄力发动盾牌猛击，结束后暴露 1.0 秒破绽。',
    counterTip: '观察其背部金色弱点带，趁盾击冲锋闪穿身后触发 150% 背刺必暴！',
    accentColor: '#94a3b8',
    drops: [
      { label: '恶魔余烬', chance: '100%（精英2颗）', color: '#fbbf24', note: '精英基础 14 魂，普通 6 魂' },
      { label: '生命血珠', chance: '45%（精英受伤）', color: '#f87171', note: '回复 12 HP' },
      { label: '未鉴定魔器', chance: '精英 100% 稀有以上', color: '#c084fc', note: '第二层精英房稳定产出高品质魔器' },
    ],
  },
  {
    kind: 'boss_paladin',
    name: '堕落队长 · 瓦伦',
    tier: 'boss',
    floorLabel: '第一层领主 · 圣坛审判厅',
    hpLabel: '480（双阶段）',
    speedLabel: '中 → 快（魔化）',
    traitTitle: '重甲三连 · 魔魂吞噬',
    mechanicDesc: '一阶段：近身三连劈砍，远程锁链钩爪（挥空眩晕 1.1 秒）。半血震退变身展开暗紫魔翼，二阶段解锁瞬移背刺与持续吸扯的「魔魂吞噬」。',
    counterTip: '躲开锁链赚取硬直；二阶段遭遇「魔魂吞噬」时立即开启「魔魂解放」可直接对波击碎施法并造成 60 点重创与 2.5 秒眩晕！',
    accentColor: '#eab308',
    drops: [
      { label: '恶魔余烬', chance: '100%（4颗）', color: '#fbbf24', note: '基础 35 魂，受贪婪契约翻倍' },
      { label: '未鉴定魔器', chance: '100% 必掉（稀有+）', color: '#f59e0b', note: '高概率开出史诗与暗金魔器' },
      { label: '剧情徽记', chance: '首杀永久解锁', color: '#fde047', note: '解锁铁匠莫尔「队长的徽记」专属对话' },
    ],
  },
  {
    kind: 'boss_wolf_king',
    name: '深渊狼王 · 芬里尔',
    tier: 'boss',
    floorLabel: '第二层领主 · 群狼王座',
    hpLabel: '580（三阶段）',
    speedLabel: '极快 · 狂猎突袭',
    traitTitle: '三阶段深渊狂猎',
    mechanicDesc: '66% 与 33% 血量分别进入追猎与终末狂暴阶段，频繁施展远距离狼王扑击、大扇形横扫与震地咆哮。',
    counterTip: '扑击撞墙会触发「撞墙硬直」，把狼王引向石柱或墙壁即可安全输出并收割通关！',
    accentColor: '#ef4444',
    drops: [
      { label: '恶魔余烬', chance: '100%（4颗）+ 通关50', color: '#fbbf24', note: '通关额外奖励 50 恶魔余烬' },
      { label: '未鉴定魔器', chance: '100% 必掉（稀有+）', color: '#f59e0b', note: '通关后收纳箱全数安全带回营地' },
      { label: '通关荣耀', chance: '首次通关成就', color: '#fb7185', note: '解锁「群狼之末」成就及大量余烬' },
    ],
  },
];

export function getBlacksmithDialogue(meta: MetaProgression): BlacksmithDialogueEntry {
  const story = meta.story;
  const seen = story?.seenDialogues ?? [];

  const matches = BLACKSMITH_DIALOGUES.filter((entry) => {
    const isOneShotStory = entry.id.startsWith('DLG_STORY_');
    if (isOneShotStory && seen.includes(entry.id)) {
      return false;
    }

    switch (entry.conditionKey) {
      case 'first_visit':
        return !seen.includes(entry.id);
      case 'death_count':
        return (story?.deathCount ?? 0) >= Number(entry.conditionVal);
      case 'triggered_tier2_curse':
        return Boolean(story?.triggeredTier2Curse) === Boolean(entry.conditionVal);
      case 'boss_1_killed':
        return Boolean(story?.boss1Killed) === Boolean(entry.conditionVal);
      case 'last_death_reason':
        return story?.lastDeathReason === entry.conditionVal;
      case 'always':
      default:
        return true;
    }
  });

  matches.sort((a, b) => b.priority - a.priority);
  return matches[0] ?? BLACKSMITH_DIALOGUES[BLACKSMITH_DIALOGUES.length - 1];
}

// === 深渊契约（热度难度系统 0~11 级）===
export const ABYSS_PACT_POOL: AbyssPactDef[] = [
  {
    key: 'frenzied_blood',
    name: '狂暴血统',
    depth: 1,
    summary: '所有怪物与 Boss 移动速度及攻击速度 +20%。',
    accent: '#FF5400',
  },
  {
    key: 'abyss_mist',
    name: '深渊迷雾',
    depth: 1,
    summary: '进图初始腐蚀值直接从 25 起步。',
    accent: '#9D4EDD',
  },
  {
    key: 'iron_bastion',
    name: '钢铁壁垒',
    depth: 2,
    summary: '精英怪与【黑铁盾卫】进场获得 30% 最大生命值的白色临时护盾。',
    accent: '#CBD5E1',
  },
  {
    key: 'corruption_spread',
    name: '腐化蔓延',
    depth: 2,
    summary: '怪物死亡在原地留下持续 3 秒的暗紫毒火圈，踩中每秒 +2 点腐蚀值。',
    accent: '#A855F7',
  },
  {
    key: 'reinforcement_raid',
    name: '援军突袭',
    depth: 2,
    summary: '每个战斗房间额外刷出 1~2 只【渊火自爆虫】或【黑铁盾卫】。',
    accent: '#FF1E42',
  },
  {
    key: 'demon_awakening',
    name: '魔神觉醒',
    depth: 3,
    summary: '关底 Boss【堕落队长】一阶段即可瞬移背刺，二阶段血量 +30%。',
    accent: '#E62E2E',
  },
];

export function getAbyssDepth(keys: AbyssPactKey[] | undefined): number {
  if (!keys || keys.length === 0) return 0;
  const set = new Set(keys);
  return ABYSS_PACT_POOL.reduce((sum, item) => sum + (set.has(item.key) ? item.depth : 0), 0);
}

// === 营地恶魔技能树（三大系 12 节点 · 恶魔余烬点亮 · 支持全额重置）===
export const DEMON_SKILL_BRANCH_META: Record<
  'blood' | 'shadow' | 'demon',
  { name: string; subtitle: string; accent: string; softBg: string; border: string }
> = {
  blood: {
    name: '鲜血系',
    subtitle: '体魄 · 锋芒 · 汲血',
    accent: '#E62E2E',
    softBg: 'rgba(230,46,46,0.10)',
    border: 'rgba(230,46,46,0.45)',
  },
  shadow: {
    name: '暗影系',
    subtitle: '疾步 · 魂嗅 · 复苏',
    accent: '#9D4EDD',
    softBg: 'rgba(157,78,221,0.10)',
    border: 'rgba(157,78,221,0.45)',
  },
  demon: {
    name: '魔魂系',
    subtitle: '燃魂 · 抗腐 · 余火',
    accent: '#FF5400',
    softBg: 'rgba(255,84,0,0.10)',
    border: 'rgba(255,84,0,0.45)',
  },
};

export const DEMON_SKILL_TREE: Array<{
  id:
    | 'BLD_T1' | 'BLD_T2' | 'BLD_T3' | 'BLD_T4'
    | 'SHD_T1' | 'SHD_T2' | 'SHD_T3' | 'SHD_T4'
    | 'DMN_T1' | 'DMN_T2' | 'DMN_T3' | 'DMN_T4';
  branch: 'blood' | 'shadow' | 'demon';
  tier: 1 | 2 | 3 | 4;
  name: string;
  maxLevel: number;
  requires?:
    | 'BLD_T1' | 'BLD_T2' | 'BLD_T3'
    | 'SHD_T1' | 'SHD_T2' | 'SHD_T3'
    | 'DMN_T1' | 'DMN_T2' | 'DMN_T3';
  baseCost: number;
  costStep: number;
  desc: string;
  effectShort: string;
  accent: string;
}> = [
  // 鲜血系
  {
    id: 'BLD_T1',
    branch: 'blood',
    tier: 1,
    name: '血脉强健',
    maxLevel: 3,
    baseCost: 15,
    costStep: 15,
    desc: '强化凡躯气血，每级永久提升最大生命值 +15。',
    effectShort: '生命 +15/级',
    accent: '#E62E2E',
  },
  {
    id: 'BLD_T2',
    branch: 'blood',
    tier: 2,
    name: '嗜血锋芒',
    maxLevel: 3,
    requires: 'BLD_T1',
    baseCost: 25,
    costStep: 20,
    desc: '以鲜血淬炼刃锋，每级永久提升基础伤害 +5%。',
    effectShort: '攻击 +5%/级',
    accent: '#E62E2E',
  },
  {
    id: 'BLD_T3',
    branch: 'blood',
    tier: 3,
    name: '撕裂本能',
    maxLevel: 2,
    requires: 'BLD_T2',
    baseCost: 40,
    costStep: 25,
    desc: '捕猎弱点并吞噬生机，每级暴击率 +4%，击杀回复 +2 生命。',
    effectShort: '暴击+4% · 击杀+2HP',
    accent: '#E62E2E',
  },
  {
    id: 'BLD_T4',
    branch: 'blood',
    tier: 4,
    name: '血神赐福',
    maxLevel: 1,
    requires: 'BLD_T3',
    baseCost: 65,
    costStep: 0,
    desc: '进图自带 25 点鲜血护盾，且所有流血持续伤害提升 +25%。',
    effectShort: '开局护盾25 · 流血+25%',
    accent: '#F87171',
  },

  // 暗影系
  {
    id: 'SHD_T1',
    branch: 'shadow',
    tier: 1,
    name: '影躯护体',
    maxLevel: 3,
    baseCost: 15,
    costStep: 15,
    desc: '以暗影裹身卸力，每级最大生命值 +12，闪避冷却缩短 5%。',
    effectShort: '生命+12 · 闪避CD-5%',
    accent: '#9D4EDD',
  },
  {
    id: 'SHD_T2',
    branch: 'shadow',
    tier: 2,
    name: '幽步疾行',
    maxLevel: 2,
    requires: 'SHD_T1',
    baseCost: 25,
    costStep: 20,
    desc: '脚步隐入地牢石影，每级常驻移动速度 +6%。',
    effectShort: '移速 +6%/级',
    accent: '#9D4EDD',
  },
  {
    id: 'SHD_T3',
    branch: 'shadow',
    tier: 3,
    name: '灵魂嗅觉',
    maxLevel: 2,
    requires: 'SHD_T2',
    baseCost: 40,
    costStep: 25,
    desc: '敏锐感知遗落余烬，每级恶魔余烬获取 +15%。',
    effectShort: '恶魔余烬 +15%/级',
    accent: '#9D4EDD',
  },
  {
    id: 'SHD_T4',
    branch: 'shadow',
    tier: 4,
    name: '暗影复苏',
    maxLevel: 1,
    requires: 'SHD_T3',
    baseCost: 65,
    costStep: 0,
    desc: '肃清任意战斗房间时，若生命低于 50%，暗影将自动将其恢复至 50%。',
    effectShort: '清房保底回血50%',
    accent: '#C084FC',
  },

  // 魔魂系
  {
    id: 'DMN_T1',
    branch: 'demon',
    tier: 1,
    name: '燃魂熔炉',
    maxLevel: 3,
    baseCost: 15,
    costStep: 15,
    desc: '扩展胸中魔魂熔炉，每级魔魂充能获取速率 +10%。',
    effectShort: '魔魂获取 +10%/级',
    accent: '#FF5400',
  },
  {
    id: 'DMN_T2',
    branch: 'demon',
    tier: 2,
    name: '余烬共鸣',
    maxLevel: 2,
    requires: 'DMN_T1',
    baseCost: 25,
    costStep: 20,
    desc: '激荡体内恶魔余烬，每级魔魂解放冲击波及变身期间伤害 +10%。',
    effectShort: '解放伤害 +10%/级',
    accent: '#FF5400',
  },
  {
    id: 'DMN_T3',
    branch: 'demon',
    tier: 3,
    name: '抗腐契心',
    maxLevel: 2,
    requires: 'DMN_T2',
    baseCost: 40,
    costStep: 25,
    desc: '以意志束缚深渊侵蚀，每级所有来源腐蚀值获取减少 15%。',
    effectShort: '腐蚀获取 -15%/级',
    accent: '#FF5400',
  },
  {
    id: 'DMN_T4',
    branch: 'demon',
    tier: 4,
    name: '不灭余火',
    maxLevel: 1,
    requires: 'DMN_T3',
    baseCost: 65,
    costStep: 0,
    desc: '魔魂解放持续时间 +2 秒，解放结束时自动返还 15 点魔魂值。',
    effectShort: '解放+2s · 返还15魔魂',
    accent: '#FBBF24',
  },
];

export function getDemonSkillLevel(
  tree: Partial<Record<string, number>> | undefined,
  id: string
): number {
  const val = tree?.[id];
  return typeof val === 'number' && val > 0 ? Math.floor(val) : 0;
}

export function getDemonSkillCost(
  def: { baseCost: number; costStep: number },
  currentLv: number
): number {
  return def.baseCost + currentLv * def.costStep;
}

export function getTotalSkillTreeSpent(
  tree: Partial<Record<string, number>> | undefined
): number {
  if (!tree) return 0;
  let total = 0;
  for (const def of DEMON_SKILL_TREE) {
    const lv = Math.min(def.maxLevel, getDemonSkillLevel(tree, def.id));
    for (let i = 0; i < lv; i++) {
      total += getDemonSkillCost(def, i);
    }
  }
  return total;
}

// === TOP-00 三座专属祭坛 · 45节点天赋树 · 三种独立资源 · 12点激活容量 ===
export const ALTAR_CAPACITY_PER_ORIGIN = 12;

export const ALTAR_ORIGIN_ORDER: Array<'divine' | 'demon' | 'beast'> = ['divine', 'demon', 'beast'];

export const TRI_ORIGIN_ALTARS: Record<
  'divine' | 'demon' | 'beast',
  {
    origin: 'divine' | 'demon' | 'beast';
    name: string;
    english: string;
    resourceKey: 'celestialCrystals' | 'embers' | 'primalSouls';
    resourceLabel: string;
    accent: string;
    secondary: string;
    softBg: string;
    border: string;
    totemLabel: string;
  }
> = {
  divine: {
    origin: 'divine',
    name: '圣辉誓约祭坛',
    english: 'Celestial Oath Altar',
    resourceKey: 'celestialCrystals',
    resourceLabel: '圣辉结晶',
    accent: '#D8B86B',
    secondary: '#F5EFE0',
    softBg: 'rgba(216,184,107,0.12)',
    border: 'rgba(216,184,107,0.52)',
    totemLabel: '日轮',
  },
  demon: {
    origin: 'demon',
    name: '血色星象祭坛',
    english: 'Blood Astral Altar',
    resourceKey: 'embers',
    resourceLabel: '恶魔余烬',
    accent: '#E34A45',
    secondary: '#9D4EDD',
    softBg: 'rgba(227,74,69,0.12)',
    border: 'rgba(227,74,69,0.52)',
    totemLabel: '血色六芒星',
  },
  beast: {
    origin: 'beast',
    name: '荒古兽魂祭坛',
    english: 'Primal Soul Altar',
    resourceKey: 'primalSouls',
    resourceLabel: '荒古兽魂',
    accent: '#84965B',
    secondary: '#C9A25E',
    softBg: 'rgba(132,150,91,0.14)',
    border: 'rgba(132,150,91,0.55)',
    totemLabel: '兽王图腾',
  },
};

export const TRI_ORIGIN_BRANCHES: Array<{
  id: 'judgment' | 'aegis' | 'oath' | 'wrath' | 'shadow' | 'soul' | 'claw' | 'hunt' | 'bloodline';
  origin: 'divine' | 'demon' | 'beast';
  name: string;
  subtitle: string;
}> = [
  { id: 'judgment', origin: 'divine', name: '圣裁之锋', subtitle: '裁决 · 暴击 · 破绽' },
  { id: 'aegis', origin: 'divine', name: '不灭圣盾', subtitle: '生命 · 护盾 · 守护' },
  { id: 'oath', origin: 'divine', name: '至高誓言', subtitle: '信仰 · 续航 · 天神' },
  { id: 'wrath', origin: 'demon', name: '猩红暴虐', subtitle: '锋芒 · 流血 · 汲血' },
  { id: 'shadow', origin: 'demon', name: '暗影诡步', subtitle: '体魄 · 疾步 · 残影' },
  { id: 'soul', origin: 'demon', name: '深渊魔魂', subtitle: '燃魂 · 抗腐 · 魔王' },
  { id: 'claw', origin: 'beast', name: '狂猎利爪', subtitle: '撕裂 · 本能 · 重爪' },
  { id: 'hunt', origin: 'beast', name: '荒野猎影', subtitle: '追猎 · 侧翼 · 幻影' },
  { id: 'bloodline', origin: 'beast', name: '兽王血脉', subtitle: '体魄 · 复苏 · 威压' },
];

type TriNodeId =
  | 'DIV_J1' | 'DIV_J2' | 'DIV_J3' | 'DIV_J4' | 'DIV_J5'
  | 'DIV_A1' | 'DIV_A2' | 'DIV_A3' | 'DIV_A4' | 'DIV_A5'
  | 'DIV_O1' | 'DIV_O2' | 'DIV_O3' | 'DIV_O4' | 'DIV_O5'
  | 'DMN_W1' | 'DMN_W2' | 'DMN_W3' | 'DMN_W4' | 'DMN_W5'
  | 'DMN_S1' | 'DMN_S2' | 'DMN_S3' | 'DMN_S4' | 'DMN_S5'
  | 'DMN_U1' | 'DMN_U2' | 'DMN_U3' | 'DMN_U4' | 'DMN_U5'
  | 'BST_C1' | 'BST_C2' | 'BST_C3' | 'BST_C4' | 'BST_C5'
  | 'BST_H1' | 'BST_H2' | 'BST_H3' | 'BST_H4' | 'BST_H5'
  | 'BST_B1' | 'BST_B2' | 'BST_B3' | 'BST_B4' | 'BST_B5';

// 成本总计与 TOP-00 §13.2 严格对齐：圣辉 1,585 / 恶魔 1,555 / 兽王 1,585（合计 4,725）
export const TRI_ORIGIN_NODES: Array<{
  id: TriNodeId;
  origin: 'divine' | 'demon' | 'beast';
  branch: 'judgment' | 'aegis' | 'oath' | 'wrath' | 'shadow' | 'soul' | 'claw' | 'hunt' | 'bloodline';
  tier: 1 | 2 | 3 | 4 | 5;
  name: string;
  maxLevel: number;
  requires?: TriNodeId;
  isUltimate?: boolean;
  baseCost: number;
  costStep: number;
  desc: string;
  effectShort: string;
}> = [
  // ═══ 圣辉誓约祭坛（圣辉结晶，满级 1,585）═══
  // 圣裁之锋 (525)
  { id: 'DIV_J1', origin: 'divine', branch: 'judgment', tier: 1, name: '圣刃铭刻', maxLevel: 3, baseCost: 15, costStep: 5, desc: '在武器上刻下神圣誓文，每级永久提升基础攻击 +3%。', effectShort: '攻击 +3%/级' },
  { id: 'DIV_J2', origin: 'divine', branch: 'judgment', tier: 2, name: '罪业烙印', maxLevel: 2, requires: 'DIV_J1', baseCost: 30, costStep: 15, desc: '为破绽处的敌人打上烙印，每级暴击伤害 +12%。', effectShort: '暴伤 +12%/级' },
  { id: 'DIV_J3', origin: 'divine', branch: 'judgment', tier: 3, name: '正义裁决', maxLevel: 2, requires: 'DIV_J2', baseCost: 45, costStep: 20, desc: '神圣审判更加宽容从容，每级延长审判窗口 +0.5 秒。', effectShort: '审判窗 +0.5s/级' },
  { id: 'DIV_J4', origin: 'divine', branch: 'judgment', tier: 4, name: '圣光共鸣', maxLevel: 2, requires: 'DIV_J3', baseCost: 65, costStep: 25, desc: '每级暴击率 +4%，且履约后的审判攻击额外造成 +12% 伤害。', effectShort: '暴击+4% · 审判+12%' },
  { id: 'DIV_J5', origin: 'divine', branch: 'judgment', tier: 5, name: '天罚圣裁', maxLevel: 1, requires: 'DIV_J4', isUltimate: true, baseCost: 125, costStep: 0, desc: '终极天赋：审判窗口命中敌人时额外引发圣光震荡并造成 +25% 独立伤害。', effectShort: '终极 · 审判震荡+25%' },
  // 不灭圣盾 (530)
  { id: 'DIV_A1', origin: 'divine', branch: 'aegis', tier: 1, name: '圣洁之躯', maxLevel: 3, baseCost: 15, costStep: 5, desc: '以圣辉锻体，每级提升最大生命值 +15。', effectShort: '生命 +15/级' },
  { id: 'DIV_A2', origin: 'divine', branch: 'aegis', tier: 2, name: '守护祷言', maxLevel: 2, requires: 'DIV_A1', baseCost: 30, costStep: 15, desc: '出发前咏唱守护祷文，每级获得开局护盾 +15。', effectShort: '开局护盾 +15/级' },
  { id: 'DIV_A3', origin: 'divine', branch: 'aegis', tier: 3, name: '坚定信念', maxLevel: 2, requires: 'DIV_A2', baseCost: 45, costStep: 20, desc: '心志稳固如铁，每级闪避冷却缩短 6%。', effectShort: '闪避CD -6%/级' },
  { id: 'DIV_A4', origin: 'divine', branch: 'aegis', tier: 4, name: '圣盾反击', maxLevel: 2, requires: 'DIV_A3', baseCost: 65, costStep: 25, desc: '完美闪避敌人真实攻击时，每级立即获得 +12 圣盾。', effectShort: '完闪护盾 +12/级' },
  { id: 'DIV_A5', origin: 'divine', branch: 'aegis', tier: 5, name: '不灭圣域', maxLevel: 1, requires: 'DIV_A4', isUltimate: true, baseCost: 130, costStep: 0, desc: '终极天赋：肃清房间时若生命低于 50% 自动恢复至 50%，并额外获得 +25 开局护盾。', effectShort: '终极 · 保底50%+盾' },
  // 至高誓言 (530)
  { id: 'DIV_O1', origin: 'divine', branch: 'oath', tier: 1, name: '信仰凝聚', maxLevel: 3, baseCost: 15, costStep: 5, desc: '更敏锐地收集神圣微粒，每级圣辉结晶获取 +12%。', effectShort: '结晶 +12%/级' },
  { id: 'DIV_O2', origin: 'divine', branch: 'oath', tier: 2, name: '神恩延续', maxLevel: 2, requires: 'DIV_O1', baseCost: 30, costStep: 15, desc: '受神恩加持步履轻盈，每级常驻移动速度 +5%。', effectShort: '移速 +5%/级' },
  { id: 'DIV_O3', origin: 'divine', branch: 'oath', tier: 3, name: '双重誓约', maxLevel: 2, requires: 'DIV_O2', baseCost: 45, costStep: 20, desc: '每次完美闪避履行誓约时，每级额外回复 +4 生命。', effectShort: '完闪回血 +4/级' },
  { id: 'DIV_O4', origin: 'divine', branch: 'oath', tier: 4, name: '圣辉降临', maxLevel: 2, requires: 'DIV_O3', baseCost: 65, costStep: 25, desc: '圣光护体抵御侵袭，每级受到伤害减少 6%。', effectShort: '减伤 +6%/级' },
  { id: 'DIV_O5', origin: 'divine', branch: 'oath', tier: 5, name: '天神降世', maxLevel: 1, requires: 'DIV_O4', isUltimate: true, baseCost: 130, costStep: 0, desc: '终极天赋：审判窗口期间伤害额外 +20% 且暴击率 +15%。', effectShort: '终极 · 审判暴击+15%' },

  // ═══ 血色星象祭坛（恶魔余烬，满级 1,555）═══
  // 猩红暴虐 (515)
  { id: 'DMN_W1', origin: 'demon', branch: 'wrath', tier: 1, name: '磨砺魔刃', maxLevel: 3, baseCost: 15, costStep: 5, desc: '以深渊热火反复淬刃，每级基础攻击 +4%。', effectShort: '攻击 +4%/级' },
  { id: 'DMN_W2', origin: 'demon', branch: 'wrath', tier: 2, name: '撕裂伤口', maxLevel: 2, requires: 'DMN_W1', baseCost: 30, costStep: 15, desc: '加深敌人创口，每级流血持续伤害 +15%。', effectShort: '流血 +15%/级' },
  { id: 'DMN_W3', origin: 'demon', branch: 'wrath', tier: 3, name: '鲜血献祭', maxLevel: 2, requires: 'DMN_W2', baseCost: 45, costStep: 20, desc: '击杀目标时汲取精血，每级回复 +2 生命。', effectShort: '击杀回血 +2/级' },
  { id: 'DMN_W4', origin: 'demon', branch: 'wrath', tier: 4, name: '血爆余波', maxLevel: 2, requires: 'DMN_W3', baseCost: 65, costStep: 25, desc: '每级暴击率 +4%，且暴击伤害额外 +10%。', effectShort: '暴击+4% · 暴伤+10%' },
  { id: 'DMN_W5', origin: 'demon', branch: 'wrath', tier: 5, name: '永劫血宴', maxLevel: 1, requires: 'DMN_W4', isUltimate: true, baseCost: 115, costStep: 0, desc: '终极天赋：开局自带 25 点鲜血护盾，且流血伤害额外 +25%。', effectShort: '终极 · 血盾25+流血25%' },
  // 暗影诡步 (520)
  { id: 'DMN_S1', origin: 'demon', branch: 'shadow', tier: 1, name: '暗影体魄', maxLevel: 3, baseCost: 15, costStep: 5, desc: '阴影凝聚体表，每级最大生命值 +12。', effectShort: '生命 +12/级' },
  { id: 'DMN_S2', origin: 'demon', branch: 'shadow', tier: 2, name: '灵巧残影', maxLevel: 2, requires: 'DMN_S1', baseCost: 30, costStep: 15, desc: '化作模糊残影，每级闪避冷却缩短 6%。', effectShort: '闪避CD -6%/级' },
  { id: 'DMN_S3', origin: 'demon', branch: 'shadow', tier: 3, name: '禁忌遁行', maxLevel: 2, requires: 'DMN_S2', baseCost: 45, costStep: 20, desc: '借深渊暗风疾行，每级常驻移动速度 +6%。', effectShort: '移速 +6%/级' },
  { id: 'DMN_S4', origin: 'demon', branch: 'shadow', tier: 4, name: '暗影偿还', maxLevel: 2, requires: 'DMN_S3', baseCost: 65, costStep: 25, desc: '提升对魔能残渣的感知，每级恶魔余烬获取 +15%。', effectShort: '余烬 +15%/级' },
  { id: 'DMN_S5', origin: 'demon', branch: 'shadow', tier: 5, name: '暗影分身', maxLevel: 1, requires: 'DMN_S4', isUltimate: true, baseCost: 120, costStep: 0, desc: '终极天赋：闪避后激活暗影暴击准备，下一次攻击暴击伤害 +30%。', effectShort: '终极 · 闪避强化暴伤' },
  // 深渊魔魂 (520)
  { id: 'DMN_U1', origin: 'demon', branch: 'soul', tier: 1, name: '魂火汲取', maxLevel: 3, baseCost: 15, costStep: 5, desc: '扩张胸中魔魂熔炉，每级魔魂充能速率 +10%。', effectShort: '魔魂 +10%/级' },
  { id: 'DMN_U2', origin: 'demon', branch: 'soul', tier: 2, name: '魔焰护体', maxLevel: 2, requires: 'DMN_U1', baseCost: 30, costStep: 15, desc: '束缚深渊侵蚀，每级所有来源腐蚀值获取减少 15%。', effectShort: '腐蚀 -15%/级' },
  { id: 'DMN_U3', origin: 'demon', branch: 'soul', tier: 3, name: '贪婪转化', maxLevel: 2, requires: 'DMN_U2', baseCost: 45, costStep: 20, desc: '激发余烬狂怒，每级魔魂解放期间伤害 +10%。', effectShort: '解放伤害 +10%/级' },
  { id: 'DMN_U4', origin: 'demon', branch: 'soul', tier: 4, name: '灾厄新星', maxLevel: 2, requires: 'DMN_U3', baseCost: 65, costStep: 25, desc: '魔魂解放初始爆发更狂暴，每级冲击波伤害 +18%。', effectShort: '冲击波 +18%/级' },
  { id: 'DMN_U5', origin: 'demon', branch: 'soul', tier: 5, name: '魔王真身', maxLevel: 1, requires: 'DMN_U4', isUltimate: true, baseCost: 120, costStep: 0, desc: '终极天赋：魔魂解放持续时间 +2 秒，结束时返还 15 点魔魂值。', effectShort: '终极 · 解放+2s返15魂' },

  // ═══ 荒古兽魂祭坛（荒古兽魂，满级 1,585）═══
  // 狂猎利爪 (525)
  { id: 'BST_C1', origin: 'beast', branch: 'claw', tier: 1, name: '荒兽利爪', maxLevel: 3, baseCost: 15, costStep: 5, desc: '打磨荒野獠牙利爪，每级基础攻击 +3%。', effectShort: '攻击 +3%/级' },
  { id: 'BST_C2', origin: 'beast', branch: 'claw', tier: 2, name: '深度撕裂', maxLevel: 2, requires: 'BST_C1', baseCost: 30, costStep: 15, desc: '狼王爪击更深邃残忍，每级狼形态与流血伤害 +10%。', effectShort: '狼伤/流血 +10%/级' },
  { id: 'BST_C3', origin: 'beast', branch: 'claw', tier: 3, name: '狂猎本能', maxLevel: 2, requires: 'BST_C2', baseCost: 45, costStep: 20, desc: '吞食猎物生机，每级击杀回复 +2 生命。', effectShort: '击杀回血 +2/级' },
  { id: 'BST_C4', origin: 'beast', branch: 'claw', tier: 4, name: '裂骨重爪', maxLevel: 2, requires: 'BST_C3', baseCost: 65, costStep: 25, desc: '爪锋专破筋骨，每级暴击伤害 +12%。', effectShort: '暴伤 +12%/级' },
  { id: 'BST_C5', origin: 'beast', branch: 'claw', tier: 5, name: '万兽狂袭', maxLevel: 1, requires: 'BST_C4', isUltimate: true, baseCost: 125, costStep: 0, desc: '终极天赋：满层本能释放的强化撕裂额外 +25% 伤害。', effectShort: '终极 · 强化撕裂+25%' },
  // 荒野猎影 (530)
  { id: 'BST_H1', origin: 'beast', branch: 'hunt', tier: 1, name: '野性步伐', maxLevel: 3, baseCost: 15, costStep: 5, desc: '伏低重心奔驰荒野，每级移动速度 +4%。', effectShort: '移速 +4%/级' },
  { id: 'BST_H2', origin: 'beast', branch: 'hunt', tier: 2, name: '猎影突袭', maxLevel: 2, requires: 'BST_H1', baseCost: 30, costStep: 15, desc: '缩短扑跃间隙，每级闪避冷却缩短 6%。', effectShort: '闪避CD -6%/级' },
  { id: 'BST_H3', origin: 'beast', branch: 'hunt', tier: 3, name: '侧翼猎杀', maxLevel: 2, requires: 'BST_H2', baseCost: 45, costStep: 20, desc: '绕至猎物侧背发动袭击，每级侧背击伤害 +10%。', effectShort: '侧背击 +10%/级' },
  { id: 'BST_H4', origin: 'beast', branch: 'hunt', tier: 4, name: '捕猎锁定', maxLevel: 2, requires: 'BST_H3', baseCost: 65, costStep: 25, desc: '锁死猎物咽喉，每级暴击率 +4%。', effectShort: '暴击 +4%/级' },
  { id: 'BST_H5', origin: 'beast', branch: 'hunt', tier: 5, name: '无影猎王', maxLevel: 1, requires: 'BST_H4', isUltimate: true, baseCost: 130, costStep: 0, desc: '终极天赋：狼形态移速额外 +10%，且闪避无敌帧延长 +0.06 秒。', effectShort: '终极 · 狼速+10%无敌帧' },
  // 兽王血脉 (530)
  { id: 'BST_B1', origin: 'beast', branch: 'bloodline', tier: 1, name: '荒古血脉', maxLevel: 3, baseCost: 15, costStep: 5, desc: '唤醒荒古厚重体魄，每级最大生命值 +15。', effectShort: '生命 +15/级' },
  { id: 'BST_B2', origin: 'beast', branch: 'bloodline', tier: 2, name: '本能觉醒', maxLevel: 2, requires: 'BST_B1', baseCost: 30, costStep: 15, desc: '敏锐感应猎场兽魂，每级荒古兽魂获取 +15%。', effectShort: '兽魂 +15%/级' },
  { id: 'BST_B3', origin: 'beast', branch: 'bloodline', tier: 3, name: '野性复苏', maxLevel: 2, requires: 'BST_B2', baseCost: 45, costStep: 20, desc: '每肃清一个房间，立即回复最大生命值的 8%/级。', effectShort: '清房回血 +8%/级' },
  { id: 'BST_B4', origin: 'beast', branch: 'bloodline', tier: 4, name: '百兽威压', maxLevel: 2, requires: 'BST_B3', baseCost: 65, costStep: 25, desc: '攻击蕴含蛮荒威势，每级削韧与硬直积累 +15%。', effectShort: '削韧 +15%/级' },
  { id: 'BST_B5', origin: 'beast', branch: 'bloodline', tier: 5, name: '荒古兽神', maxLevel: 1, requires: 'BST_B4', isUltimate: true, baseCost: 130, costStep: 0, desc: '终极天赋：开局最大生命额外 +30，且每次击杀额外回复 3 生命与 4 魔魂。', effectShort: '终极 · +30HP击杀汲取' },
];

export function getAltarNodeDef(id: string) {
  return TRI_ORIGIN_NODES.find((n) => n.id === id);
}

export function getAltarNodeLevel(
  map: Partial<Record<string, number>> | undefined,
  id: string
): number {
  const val = map?.[id];
  return typeof val === 'number' && val > 0 ? Math.floor(val) : 0;
}

export function getAltarNodeCost(
  def: { baseCost: number; costStep: number },
  currentLv: number
): number {
  return def.baseCost + currentLv * def.costStep;
}

export function getOriginActivePoints(
  activeMap: Partial<Record<string, number>> | undefined,
  origin: 'divine' | 'demon' | 'beast'
): number {
  let total = 0;
  for (const node of TRI_ORIGIN_NODES) {
    if (node.origin === origin) {
      total += Math.min(node.maxLevel, getAltarNodeLevel(activeMap, node.id));
    }
  }
  return total;
}

export function getOriginActiveUltimate(
  activeMap: Partial<Record<string, number>> | undefined,
  origin: 'divine' | 'demon' | 'beast'
): TriNodeId | null {
  for (const node of TRI_ORIGIN_NODES) {
    if (node.origin === origin && node.isUltimate && getAltarNodeLevel(activeMap, node.id) >= 1) {
      return node.id;
    }
  }
  return null;
}

export function getOriginSpentResource(
  unlockedMap: Partial<Record<string, number>> | undefined,
  origin: 'divine' | 'demon' | 'beast'
): number {
  if (!unlockedMap) return 0;
  let total = 0;
  for (const def of TRI_ORIGIN_NODES) {
    if (def.origin !== origin) continue;
    const lv = Math.min(def.maxLevel, getAltarNodeLevel(unlockedMap, def.id));
    for (let i = 0; i < lv; i++) {
      total += getAltarNodeCost(def, i);
    }
  }
  return total;
}

export function sanitizeOriginActiveMap(
  unlockedMap: Partial<Record<TriNodeId, number>>,
  candidateActive: Partial<Record<TriNodeId, number>>,
  origin: 'divine' | 'demon' | 'beast'
): Partial<Record<TriNodeId, number>> {
  const next: Partial<Record<TriNodeId, number>> = { ...candidateActive };
  const originNodes = TRI_ORIGIN_NODES.filter((n) => n.origin === origin).sort((a, b) => a.tier - b.tier);
  let remaining = ALTAR_CAPACITY_PER_ORIGIN;
  let ultUsed = false;

  for (const node of originNodes) {
    const unlockedLv = Math.min(node.maxLevel, getAltarNodeLevel(unlockedMap, node.id));
    let desired = Math.min(unlockedLv, getAltarNodeLevel(next, node.id));
    if (node.requires && getAltarNodeLevel(next, node.requires) < 1) {
      desired = 0;
    }
    if (node.isUltimate && desired > 0) {
      if (ultUsed) desired = 0;
      else ultUsed = true;
    }
    if (desired > remaining) desired = Math.max(0, remaining);
    remaining -= desired;
    if (desired > 0) next[node.id] = desired;
    else delete next[node.id];
  }
  return next;
}


