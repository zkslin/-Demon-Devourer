export type GameScreen =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'POWER_ALTAR'
  | 'DRAFT'
  | 'REST_SHRINE'
  | 'VICTORY'
  | 'GAME_OVER';

export type PowerForm = 'human' | 'pact' | 'demon' | 'half_demon' | 'sacred' | 'wolf';

export type WeaponType = 'dagger' | 'claws' | 'scythe';

export type ElementType = 'fire' | 'ice' | 'lightning' | 'blood' | 'shadow';

export type AttackStep = 'L1' | 'L2' | 'L3' | 'L4' | 'L5' | 'HEAVY' | 'SKILL_E';

export interface AttackSpec {
  step: AttackStep;
  name: string;
  windup: number; // seconds
  active: number; // seconds
  recovery: number; // seconds
  radius: number; // px in 640x360 logical space
  arcDeg: number; // cone width in degrees
  damage: number;
  lungeSpeed: number;
  hitstop: number; // seconds
  shake: number;
  knockback: number;
  isHeavy?: boolean;
  isThrust?: boolean;
}

export interface AccessibilitySettings {
  muted: boolean;
  reduceFlash: boolean;
  reduceShake: boolean;
  hitstopEnabled: boolean;
  hitboxDebug: boolean;
}

export type BuildTag =
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'blood'
  | 'shadow'
  | 'crit'
  | 'dodge'
  | 'curse'
  | 'stagger';

export type GearRarity = 'common' | 'rare' | 'epic' | 'cursed';
export type GearSlot = 'weapon' | 'armor' | 'relic';
export type LoadoutSlot = 'weapon' | 'armor' | 'relic1' | 'relic2';

export type GearMechanismKey =
  | 'dodge_flame_decoy'
  | 'dodge_frost_nova'
  | 'blood_lightning_arc'
  | 'shadow_execute_mark'
  | 'pact_crit_ramp'
  | 'stagger_soul_spark'
  | 'switch_iron_pulse'
  | 'crit_bleed_edge'
  | 'burn_lightning_overload'
  | 'serrated_blood_blade'
  | 'thorn_heavy_plate'
  | 'crimson_heart_pendant';

export interface GearAffix {
  key: GearMechanismKey;
  label: string;
  tags: BuildTag[];
  summary: string;
}

export interface LootGear {
  id: string;
  name: string;
  slot: GearSlot;
  rarity: GearRarity;
  baseAtkFlat: number; // Strictly soft-capped (+0..+5) per Iron Law 1
  corruption: number; // Starting Pollution added when equipped (Iron Law 3)
  tags: BuildTag[];
  affixes: GearAffix[];
  salvageValue: number;
  baseStatType?: 'atk_add' | 'crit_rate_add' | 'hp_add';
  baseRoll?: number; // Additive percentage or flat HP roll
  baseRollMin?: number;
  baseRollMax?: number; // Base cap before enhancement (+20% per level)
  enhanceLevel?: number; // 0..3
  reforgeCount?: number; // Increases reforge cost by +20% each (cap 3x)
  investedEmbers?: number; // Tracks embers spent tempering for 50% salvage refund
}

export interface ExtractionSummary {
  kept: LootGear[];
  lost: LootGear[];
  sealed: boolean;
}

export type CorruptionStage = 'lucid' | 'eroded' | 'demon_avatar';

export type ContractCurseKey = 'frenzy_pact' | 'greed_pact' | 'blood_pact';

export interface ActiveContractCurse {
  key: ContractCurseKey;
  name: string;
  bonusLabel: string;
  penaltyLabel: string;
  devoured: boolean;
}

export interface StoryProgress {
  deathCount: number;
  lastDeathReason: 'curse' | 'boss' | 'normal' | null;
  triggeredTier2Curse: boolean;
  boss1Killed: boolean;
  seenDialogues: string[];
}

export interface BlacksmithDialogueEntry {
  id: string;
  priority: number;
  conditionKey: 'first_visit' | 'death_count' | 'triggered_tier2_curse' | 'boss_1_killed' | 'last_death_reason' | 'always';
  conditionVal: string | number | boolean;
  speaker: string;
  text: string;
  optionA?: string;
  replyA?: string;
  optionB?: string;
  replyB?: string;
}

export type AchievementCategory = 'combat' | 'boss' | 'weapon' | 'build';

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  category: AchievementCategory;
  target: number;
  rewardSouls: number;
  rewardEmbers: number;
  statKey: keyof MetaStats | 'weaponsUsedCount' | 'boss1Killed' | 'boss2Killed';
}

export interface MetaStats {
  totalKills: number;
  totalBleedBursts: number;
  totalDemonUlts: number;
  totalBossCounters: number;
  totalPerfectDodges: number;
  totalBomberFriendlyHits: number;
  totalShieldBackstabs: number;
  totalGearLooted: number;
  demonAvatarTriggered: number;
  weaponsUsed: WeaponType[];
}

export interface BestiaryRecord {
  encountered: boolean;
  kills: number;
  dropsSoul: number;
  dropsHeal: number;
  dropsGear: number;
}

export interface BestiaryEntryDef {
  kind: EnemyKind;
  name: string;
  tier: 'normal' | 'elite' | 'boss';
  floorLabel: string;
  hpLabel: string;
  speedLabel: string;
  traitTitle: string;
  mechanicDesc: string;
  counterTip: string;
  accentColor: string;
  drops: Array<{
    label: string;
    chance: string;
    color: string;
    note: string;
  }>;
}

export interface AchievementToast {
  id: string;
  title: string;
  desc: string;
  rewardSouls: number;
  rewardEmbers: number;
  kind?: 'achievement' | 'bestiary';
  label?: string;
}

export type AbyssPactKey =
  | 'frenzied_blood'
  | 'abyss_mist'
  | 'iron_bastion'
  | 'corruption_spread'
  | 'reinforcement_raid'
  | 'demon_awakening';

export interface AbyssPactDef {
  key: AbyssPactKey;
  name: string;
  depth: number;
  summary: string;
  accent: string;
}

export type OriginId = 'divine' | 'demon' | 'beast';

export type OriginResourceKey = 'celestialCrystals' | 'embers' | 'primalSouls';

export type AltarBranchId =
  | 'judgment'
  | 'aegis'
  | 'oath'
  | 'wrath'
  | 'shadow'
  | 'soul'
  | 'claw'
  | 'hunt'
  | 'bloodline';

export type AltarNodeId =
  // 圣辉誓约祭坛 (15)
  | 'DIV_J1' | 'DIV_J2' | 'DIV_J3' | 'DIV_J4' | 'DIV_J5'
  | 'DIV_A1' | 'DIV_A2' | 'DIV_A3' | 'DIV_A4' | 'DIV_A5'
  | 'DIV_O1' | 'DIV_O2' | 'DIV_O3' | 'DIV_O4' | 'DIV_O5'
  // 血色星象祭坛 (15)
  | 'DMN_W1' | 'DMN_W2' | 'DMN_W3' | 'DMN_W4' | 'DMN_W5'
  | 'DMN_S1' | 'DMN_S2' | 'DMN_S3' | 'DMN_S4' | 'DMN_S5'
  | 'DMN_U1' | 'DMN_U2' | 'DMN_U3' | 'DMN_U4' | 'DMN_U5'
  // 荒古兽魂祭坛 (15)
  | 'BST_C1' | 'BST_C2' | 'BST_C3' | 'BST_C4' | 'BST_C5'
  | 'BST_H1' | 'BST_H2' | 'BST_H3' | 'BST_H4' | 'BST_H5'
  | 'BST_B1' | 'BST_B2' | 'BST_B3' | 'BST_B4' | 'BST_B5';

export interface AltarNodeDef {
  id: AltarNodeId;
  origin: OriginId;
  branch: AltarBranchId;
  tier: 1 | 2 | 3 | 4 | 5;
  name: string;
  maxLevel: number;
  requires?: AltarNodeId;
  isUltimate?: boolean;
  baseCost: number;
  costStep: number;
  desc: string;
  effectShort: string;
}

export interface AltarBranchDef {
  id: AltarBranchId;
  origin: OriginId;
  name: string;
  subtitle: string;
}

export interface AltarDef {
  origin: OriginId;
  name: string;
  english: string;
  resourceKey: OriginResourceKey;
  resourceLabel: string;
  accent: string;
  secondary: string;
  softBg: string;
  border: string;
  totemLabel: string;
}

export type DemonSkillBranch = 'blood' | 'shadow' | 'demon';

export type DemonSkillId =
  | 'BLD_T1'
  | 'BLD_T2'
  | 'BLD_T3'
  | 'BLD_T4'
  | 'SHD_T1'
  | 'SHD_T2'
  | 'SHD_T3'
  | 'SHD_T4'
  | 'DMN_T1'
  | 'DMN_T2'
  | 'DMN_T3'
  | 'DMN_T4';

export interface DemonSkillDef {
  id: DemonSkillId;
  branch: DemonSkillBranch;
  tier: 1 | 2 | 3 | 4;
  name: string;
  maxLevel: number;
  requires?: DemonSkillId;
  baseCost: number;
  costStep: number;
  desc: string;
  effectShort: string;
  accent: string;
}

export type AltarNodeLevels = Partial<Record<AltarNodeId, number>>;

export interface MetaProgression {
  souls: number;
  embers: number; // 恶魔余烬（血色星象祭坛）
  celestialCrystals: number; // 圣辉结晶（圣辉誓约祭坛）
  primalSouls: number; // 荒古兽魂（荒古兽魂祭坛）
  runsCompleted: number;
  runsAttempted: number;
  bestFloor: number;
  upgrades: {
    vitality: number; // +15 max HP per level (max 5)
    keenEdge: number; // +4% base layer bonus per level (max 5)
    swiftStep: number; // -6% dodge cooldown per level (max 4)
  };
  unlockedForms: PowerForm[];
  loadout: Record<LoadoutSlot, LootGear | null>;
  stash: LootGear[];
  story: StoryProgress;
  unlockedAchievements: string[];
  claimedAchievements: string[];
  stats: MetaStats;
  bestiary: Partial<Record<EnemyKind, BestiaryRecord>>;
  abyssPacts?: AbyssPactKey[];
  skillTree?: Partial<Record<DemonSkillId, number>>; // Legacy 12-node backup (auto-migrated)
  altarUnlocked: AltarNodeLevels;
  altarActive: AltarNodeLevels;
  altarPresets: Record<OriginId, [AltarNodeLevels, AltarNodeLevels, AltarNodeLevels]>;
  activePresetIndex: Record<OriginId, 0 | 1 | 2>;
  starterGranted?: boolean;
}

export interface LootDrop {
  id: number;
  kind: 'soul' | 'heal' | 'gear';
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  amount: number;
  rarity: GearRarity;
  gear?: LootGear;
  bobPhase: number;
  life: number;
}

export interface SynergyDef {
  id: string;
  name: string;
  color: string;
  summary: string;
}

export interface UpgradeDef {
  id: string;
  name: string;
  category: 'behavior' | 'element' | 'relic' | 'curse';
  rarity: GearRarity;
  compatibleForms: PowerForm[] | 'all';
  element?: ElementType;
  tags?: BuildTag[];
  summary: string;
  tradeoff?: string;
  condition?: string;
  curseCost?: number;
  tier?: 1 | 2;
  params?: Record<string, number | boolean>;
}

export type EnemyKind =
  | 'skeleton'
  | 'archer'
  | 'butcher'
  | 'priest'
  | 'bomber_bug'
  | 'iron_shield'
  | 'boss_paladin'
  | 'boss_wolf_king';

export type EnemyState =
  | 'idle'
  | 'chase'
  | 'windup'
  | 'attack'
  | 'recovery'
  | 'stagger'
  | 'dead';

export interface TelegraphZone {
  id: number;
  kind: 'cone' | 'circle' | 'line' | 'pounce';
  x: number;
  y: number;
  angle: number;
  radius: number;
  arcDeg?: number;
  length?: number;
  width?: number;
  targetX?: number;
  targetY?: number;
  progress: number; // 0 to 1
  color: string;
  activeFlash: number;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
  fromPlayer: boolean;
  hitId: number;
  sourceName: string;
  homing?: boolean;
  hitEnemyIds?: number[];
}

export interface FlamePool {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  damage: number;
  tickAccum: number;
  kind?: 'flame' | 'toxic';
}

export interface ElementalState {
  fire: number; // stacks 0..3
  ice: number;
  lightning: number;
  blood: number;
  shadow: number;
  burnTimer: number;
  chillTimer: number;
  shockTimer: number;
  bleedTimer: number;
  bleedStacks: number; // 0..5 for BLD_01
  bleedTickAccum: number; // Interval accumulator (1.0s default, 0.66s with crimson_heart_pendant)
  bleedVulnStacks?: number; // 0..5 for BLD_07 (+8% bleed damage taken per stack)
  shadowTimer: number;
  shadowSlowTimer: number; // SHD_03
  shadowVulnTimer: number; // SHD_03
  reactionCooldown: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  name: string;
  isBoss: boolean;
  isElite: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield?: number;
  maxShield?: number;
  facing: number;
  state: EnemyState;
  stateTimer: number;
  stateDuration: number;
  attackCooldown: number;
  currentMove: string;
  moveTargetX: number;
  moveTargetY: number;
  hitFlash: number;
  squash: number;
  staggerGauge: number;
  maxStagger: number;
  phase: number;
  lastHitAttackIds: number[];
  elements: ElementalState;
  activeTelegraph: TelegraphZone | null;
  attackDealtDamage: boolean;
  animTime: number;
  breakKnockbackTimer: number;
  wallSlamTriggered: boolean;
  // BossFallenCaptain two-phase state flags
  bossSubStep?: number;
  bossTransitionDone?: boolean;
  bossInvuln?: boolean;
  bossStealth?: boolean;
  bossPulling?: boolean;
  bossChainTimer?: number;
  bossChainEndX?: number;
  bossChainEndY?: number;
  hitJitterTimer?: number;
  hitJitterAngle?: number;
  hitJitterAmp?: number;
  knockbackSkidTimer?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity?: number;
  kind?: 'glow' | 'debris' | 'dust' | 'blood_drop' | 'spark_streak' | 'impact_ring';
  z?: number;
  vz?: number;
  rot?: number;
  vrot?: number;
  growRate?: number;
}

export interface GroundCrackDecal {
  x: number;
  y: number;
  angle: number;
  radius: number;
  crackColor: string;
  rimColor: string;
  life: number;
  maxLife: number;
  branches: Array<Array<{ x: number; y: number }>>;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  vx?: number;
  gravity?: number;
  angle?: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  isCrit?: boolean;
  shake?: boolean;
  style?: 'default' | 'melee_crit';
  seed?: number;
}

export interface SlashArcEffect {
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

export interface CritFlashEffect {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
  isBreak: boolean;
  scale: number;
}

export interface PillarObstacle {
  x: number;
  y: number;
  radius: number;
  broken: boolean;
}

export interface TorchLight {
  x: number;
  y: number;
  phase: number;
}

export type RoomType = 'combat' | 'altar' | 'elite' | 'rest' | 'boss';

export interface RoomDef {
  index: number;
  floor: number;
  floorName: string;
  roomName: string;
  type: RoomType;
  theme: 'abbey' | 'crypt';
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  facing: number; // aim/attack angle in radians
  moveAngle: number; // locomotion angle in radians
  form: PowerForm;
  weapon: WeaponType;
  clawHitCounts: Record<number, number>; // Consecutive hits per target for Claws passive
  scytheChargeTime: number;
  scytheCharging: boolean;

  // Action state machine (mutually exclusive attack vs dodge)
  actionState: 'idle' | 'windup' | 'active' | 'recovery' | 'dodge' | 'hit' | 'dead';
  actionTimer: number;
  actionDuration: number;
  comboStep: 0 | 1 | 2 | 3 | 4 | 5;
  comboResetTimer: number;
  currentAttack: AttackSpec | null;
  currentAttackId: number;
  attackAngle: number; // locked during attack
  bufferedAction: AttackStep | 'DODGE' | null;
  bufferTimer: number; // 200ms input buffer (FIX-01)

  // Dodge
  dodgeDirX: number;
  dodgeDirY: number;
  dodgeCooldown: number;
  invulnTimer: number;
  dodgeFulfilledThisDash: boolean;
  dodgeShieldGrantedThisDash: boolean;
  armorRendTimer: number; // 1.2s guaranteed crit window after dodge (relic_armor_rend)
  afterimages: Array<{ x: number; y: number; alpha: number; form: PowerForm; facing: number; isDodge?: boolean }>;

  // Skills
  heavyCooldown: number;
  skillECooldown: number;
  switchCooldown: number;
  isDashStrike: boolean;

  // Three Sources Live Mechanics
  // 1. Beast Legacy (Wolf King)
  instinctStacks: number; // 0..4
  instinctTimer: number; // 1.20s max decay window
  enhancedReady: boolean;
  // 2. Sacred Oath
  oathState: 'waiting' | 'judgment';
  oathTimer: number; // Judgment window remaining
  // 3. Demon Pact
  pactDebtTimer: number; // Vulnerability / recovery tax visual state
  pactEmpowerCount: number;

  // Build (Three-Layer Architecture)
  primaryElement: ElementType | null;
  secondaryElement: ElementType | null;
  upgrades: string[];
  lockbox: LootGear[]; // Unidentified demon relics collected this run (extracted at victory/seal)
  lockboxSealed: boolean; // True when secured via Rest Shrine
  loadoutTags: BuildTag[]; // Cached tags from equipped 1 weapon + 2 relics
  pactCritBonus: number; // Accumulated from pact_crit_ramp mechanism (capped 10%)
  curse: number; // 0..100 (Pollution / Corruption)
  contractCurse: ActiveContractCurse | null; // Unlocked at Corruption >= 31
  demonAvatarActive: boolean; // Active at Corruption >= 71 (HP cap locked at 30%)
  baseMaxHpBeforeAvatar: number;
  demonGauge: number; // 0..100 active ultimate resource
  demonUltTimer: number; // >0 while Demon Transformation Ultimate is active
  demonUltDuration: number; // Current max duration for progress bar
  demonUltBonusTime: number; // Kill-extension cap tracker (max +3.6s)
  strippedAffixKey: GearMechanismKey | null; // Stripped for current run via Atonement Altar
  shield: number; // Temporary shield (BLD_05)
  shieldTimer: number;
  ghostStepTimer: number; // SHD_01 move speed buff
  ghostCritReady: boolean; // SHD_01 next attack +40% crit
  ghostCritAttackId: number; // Keeps SHD_01 bonus active across all targets hit by the same swing
  dmnS5CritReady: boolean; // DMN_S5 next attack +30% crit damage (separate from SHD_01)
  dmnS5CritAttackId: number; // Keeps DMN_S5 bonus active across all targets hit by the same swing
  nightfallTimer: number; // SHD_06 crit shadow wave buff
  hpDrainAccum: number; // CRS_03 1 HP/sec drain accumulator
  dashHitEnemyIds: number[]; // CRS_05 dash-through deduplication
  ironGuardTimer: number;
  hitFlash: number;
  recoilVx?: number;
  recoilVy?: number;
  recoilSkidTimer?: number;
  hitJitterTimer?: number;
  hitJitterAngle?: number;
  hitJitterAmp?: number;
  animTime: number;
  walkCycle: number;
  soulsEarned: number;
  kills: number;
}

export interface HudSnapshot {
  screen: GameScreen;
  hp: number;
  maxHp: number;
  form: PowerForm;
  weapon: WeaponType;
  canSwitchWeapon: boolean;
  scytheChargeProgress: number;
  roomIndex: number;
  totalRooms: number;
  floor: number;
  floorName: string;
  roomName: string;
  roomType: RoomType;
  roomCleared: boolean;
  rewardAltarAvailable: boolean;
  rewardChestAvailable: boolean;
  rewardChestSouls: number;
  soulsEarned: number;
  kills: number;
  // Three Sources live HUD readouts (read directly from simulation state)
  instinctStacks: number;
  instinctTimer: number;
  instinctMaxTimer: number;
  enhancedReady: boolean;
  oathState: 'waiting' | 'judgment';
  oathTimer: number;
  oathMaxTimer: number;
  pactDebtTimer: number;
  isRecoveryLocked: boolean;
  // Cooldowns
  dodgeCooldown: number;
  heavyCooldown: number;
  skillECooldown: number;
  switchCooldown: number;
  // Build
  primaryElement: ElementType | null;
  secondaryElement: ElementType | null;
  upgrades: UpgradeDef[];
  loadoutTags: BuildTag[];
  lockboxCount: number;
  lockboxSealed: boolean;
  curse: number;
  curseTier: number;
  corruptionStage: CorruptionStage;
  contractCurse: ActiveContractCurse | null;
  demonAvatarActive: boolean;
  demonGauge: number;
  demonUltTimer: number;
  demonUltDuration: number;
  strippedAffixLabel: string | null;
  canPurify: boolean;
  canDevour: boolean;
  canSacrificeAffix: boolean;
  purifyCost: number;
  shield: number;
  ghostStepTimer: number;
  nightfallTimer: number;
  safeHealDisabled: boolean;
  blindRageActive: boolean;
  activeSynergies: SynergyDef[];
  ironGuardTimer: number;
  nearbyLoot: LootGear | null;
  // Boss
  boss: {
    name: string;
    subtitle: string;
    hp: number;
    maxHp: number;
    phase: number;
    stagger: number;
    maxStagger: number;
  } | null;
  // End / Draft
  draftOptions: UpgradeDef[];
  draftMatchIds: string[];
  draftRerollCost: number;
  draftRerolled: boolean;
  totalSouls: number;
  extractionSummary: ExtractionSummary | null;
  deathReason: string;
  bannerText: string | null;
  achievementToast: AchievementToast | null;
  abyssDepth: number;
  abyssPacts: AbyssPactKey[];
  altarSnapshotPoints?: Record<OriginId, number>;
  gamepadConnected: boolean;
  hitboxDebug: boolean;
}
