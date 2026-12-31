import type { GearRarity } from './types';

/**
 * 六级稀有度全局唯一定位表（TypeScript 等价实现，服务于掉落、卡片、装备与 UI 主题同步）
 * MYTHIC（神话）采用猩红底色 (#FF2A4B) + 熔岩金描边 (#FFD700) 的双色血契视觉规范。
 */
export enum RarityTier {
  COMMON = 'COMMON',
  UNCOMMON = 'UNCOMMON',
  RARE = 'RARE',
  EPIC = 'EPIC',
  LEGENDARY = 'LEGENDARY',
  MYTHIC = 'MYTHIC',
}

export type LootSoundProfile =
  | 'soft_clink'
  | 'crisp_chime'
  | 'blue_bell'
  | 'arcane_gong'
  | 'golden_surge'
  | 'abyssal_horn';

export interface RaritySpec {
  tier: RarityTier;
  rank: number;
  zhName: string;
  /** 主色值（标题/光柱主体/图标核心） */
  color: string;
  /** 边框/高光色（MYTHIC 固定为 #FFD700 熔岩金描边） */
  borderColor: string;
  /** 统一 UI 主题卡片样式类名 */
  cardClass: string;
  /** 统一 UI 主题标题样式类名 */
  titleClass: string;
  /** 掉落视觉与反馈标准 */
  dropVfx: {
    hasBeam: boolean;
    beamHeight: number;
    hasDualLayerBeam: boolean;
    hasRisingMotes: boolean;
    hasGroundRuneRing: boolean;
    hasImpactShockwave: boolean;
    hasFloatingRunes: boolean;
    burstDelayMs: number;
    soundProfile: LootSoundProfile;
    description: string;
  };
}

export const RARITY_ORDER: readonly RarityTier[] = [
  RarityTier.COMMON,
  RarityTier.UNCOMMON,
  RarityTier.RARE,
  RarityTier.EPIC,
  RarityTier.LEGENDARY,
  RarityTier.MYTHIC,
] as const;

export const RARITY_CONFIG: Record<RarityTier, RaritySpec> = {
  [RarityTier.COMMON]: {
    tier: RarityTier.COMMON,
    rank: 1,
    zhName: '普通',
    color: '#A8B0B8',
    borderColor: '#6E757C',
    cardClass: 'Card_Common',
    titleClass: 'Title_Common',
    dropVfx: {
      hasBeam: false,
      beamHeight: 0,
      hasDualLayerBeam: false,
      hasRisingMotes: false,
      hasGroundRuneRing: false,
      hasImpactShockwave: false,
      hasFloatingRunes: false,
      burstDelayMs: 0,
      soundProfile: 'soft_clink',
      description: '落地微弱闪光，无光柱',
    },
  },
  [RarityTier.UNCOMMON]: {
    tier: RarityTier.UNCOMMON,
    rank: 2,
    zhName: '精良',
    color: '#3ED178',
    borderColor: '#228B4E',
    cardClass: 'Card_Uncommon',
    titleClass: 'Title_Uncommon',
    dropVfx: {
      hasBeam: false,
      beamHeight: 0,
      hasDualLayerBeam: false,
      hasRisingMotes: true,
      hasGroundRuneRing: false,
      hasImpactShockwave: false,
      hasFloatingRunes: false,
      burstDelayMs: 0,
      soundProfile: 'crisp_chime',
      description: '绿色微粒升腾，无光柱',
    },
  },
  [RarityTier.RARE]: {
    tier: RarityTier.RARE,
    rank: 3,
    zhName: '稀有',
    color: '#3898FF',
    borderColor: '#1B5FB8',
    cardClass: 'Card_Rare',
    titleClass: 'Title_Rare',
    dropVfx: {
      hasBeam: true,
      beamHeight: 46,
      hasDualLayerBeam: false,
      hasRisingMotes: true,
      hasGroundRuneRing: false,
      hasImpactShockwave: false,
      hasFloatingRunes: false,
      burstDelayMs: 0,
      soundProfile: 'blue_bell',
      description: '蓝色短光柱，清脆提示音',
    },
  },
  [RarityTier.EPIC]: {
    tier: RarityTier.EPIC,
    rank: 4,
    zhName: '史诗',
    color: '#A349FF',
    borderColor: '#6A22B8',
    cardClass: 'Card_Epic',
    titleClass: 'Title_Epic',
    dropVfx: {
      hasBeam: true,
      beamHeight: 62,
      hasDualLayerBeam: false,
      hasRisingMotes: true,
      hasGroundRuneRing: true,
      hasImpactShockwave: false,
      hasFloatingRunes: false,
      burstDelayMs: 0,
      soundProfile: 'arcane_gong',
      description: '紫色光柱 + 地面符文环',
    },
  },
  [RarityTier.LEGENDARY]: {
    tier: RarityTier.LEGENDARY,
    rank: 5,
    zhName: '传说',
    color: '#FFB82E',
    borderColor: '#CC7A00',
    cardClass: 'Card_Legendary',
    titleClass: 'Title_Legendary',
    dropVfx: {
      hasBeam: true,
      beamHeight: 78,
      hasDualLayerBeam: false,
      hasRisingMotes: true,
      hasGroundRuneRing: true,
      hasImpactShockwave: true,
      hasFloatingRunes: false,
      burstDelayMs: 360,
      soundProfile: 'golden_surge',
      description: '金色高光柱 + 冲击光环 + 0ms~600ms 延迟爆发',
    },
  },
  [RarityTier.MYTHIC]: {
    tier: RarityTier.MYTHIC,
    rank: 6,
    zhName: '神话',
    color: '#FF2A4B',
    borderColor: '#FFD700',
    cardClass: 'Card_Mythic',
    titleClass: 'Title_Mythic',
    dropVfx: {
      hasBeam: true,
      beamHeight: 92,
      hasDualLayerBeam: true,
      hasRisingMotes: true,
      hasGroundRuneRing: true,
      hasImpactShockwave: true,
      hasFloatingRunes: true,
      burstDelayMs: 480,
      soundProfile: 'abyssal_horn',
      description: '双层红金光柱 + 浮空符文 + 专属低沉魔鸣',
    },
  },
};

export function getRaritySpec(tier: RarityTier): RaritySpec {
  return RARITY_CONFIG[tier];
}

/**
 * 兼容现有 4 档装备存档枚举（common / rare / epic / cursed）映射到六级稀有度定位表。
 */
export function mapGearRarityToTier(rarity: GearRarity): RarityTier {
  switch (rarity) {
    case 'common':
      return RarityTier.COMMON;
    case 'rare':
      return RarityTier.RARE;
    case 'epic':
      return RarityTier.EPIC;
    case 'cursed':
      return RarityTier.MYTHIC;
  }
}

export function getGearRaritySpec(rarity: GearRarity): RaritySpec {
  return RARITY_CONFIG[mapGearRarityToTier(rarity)];
}
