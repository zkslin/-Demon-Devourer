import { HitMaterial, soundEngine } from './audio';
import {
  ABYSS_PACT_POOL,
  ACHIEVEMENT_POOL,
  ALTAR_CAPACITY_PER_ORIGIN,
  ALTAR_ORIGIN_ORDER,
  ARENA_BOUNDS,
  BESTIARY_DEFS,
  CONTRACT_CURSE_KEYS,
  CONTRACT_CURSE_POOL,
  createStarterArmor,
  createStarterWeapon,
  DEMON_SKILL_TREE,
  DUNGEON_ROOMS,
  ELEMENT_INFO,
  evaluateSynergies,
  FORM_ATTACKS,
  FORM_META,
  GEAR_SLOT_LABELS,
  generateLootGear,
  getAbyssDepth,
  getAchievementProgress,
  getAltarNodeCost,
  getAltarNodeDef,
  getAltarNodeLevel,
  getEffectiveBaseRollBounds,
  getOriginActivePoints,
  getOriginActiveUltimate,
  getOriginSpentResource,
  getReforgeCost,
  getSalvageEmberYield,
  getTotalSkillTreeSpent,
  INPUT_BUFFER_WINDOW,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_ENHANCE_LEVEL,
  MECHANISM_AFFIX_POOL,
  normalizeGear,
  PURIFY_COST,
  RARITY_META,
  REFORGE_COST,
  reforgeGearAffix,
  SACRED_JUDGMENT_ATTACK,
  SACRED_JUDGMENT_WINDOW,
  sanitizeOriginActiveMap,
  TEMPER_COSTS,
  TRI_ORIGIN_ALTARS,
  TRI_ORIGIN_NODES,
  UPGRADE_POOL,
  WEAPON_ATTACKS,
  WEAPON_META,
  WOLF_INSTINCT_MAX,
  WOLF_INSTINCT_WINDOW,
} from './data';
import {
  AbyssPactKey,
  AccessibilitySettings,
  AchievementToast,
  AltarNodeId,
  AltarNodeLevels,
  AttackSpec,
  DemonSkillId,
  AttackStep,
  BestiaryRecord,
  BuildTag,
  OriginId,
  CorruptionStage,
  CritFlashEffect,
  ElementalState,
  ElementType,
  EnemyEntity,
  EnemyKind,
  ExtractionSummary,
  FlamePool,
  FloatingText,
  GameScreen,
  GearMechanismKey,
  GearRarity,
  GroundCrackDecal,
  HudSnapshot,
  LoadoutSlot,
  LootDrop,
  LootGear,
  MetaProgression,
  MetaStats,
  Particle,
  PillarObstacle,
  PlayerState,
  PowerForm,
  Projectile,
  SlashArcEffect,
  SynergyDef,
  TorchLight,
  UpgradeDef,
  WeaponType,
} from './types';

interface DelayedShockwave {
  x: number;
  y: number;
  timer: number;
  radius: number;
  damage: number;
  color: string;
  attackId: number;
}

const META_STORAGE_KEY = 'dungeon_demons_meta_v1';

function isValidRarity(v: unknown): v is GearRarity {
  return v === 'common' || v === 'rare' || v === 'epic' || v === 'cursed';
}

function safeNonNegNum(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback;
}

function safeNonNegInt(v: unknown, fallback = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return fallback;
  return Math.min(max, Math.floor(v));
}

function isValidMetaGear(item: unknown): item is LootGear {
  if (!item || typeof item !== 'object') return false;
  const g = item as Partial<LootGear>;
  if (
    typeof g.id !== 'string' ||
    !g.id ||
    typeof g.name !== 'string' ||
    !g.name ||
    (g.slot !== 'weapon' && g.slot !== 'armor' && g.slot !== 'relic') ||
    !isValidRarity(g.rarity) ||
    typeof g.baseAtkFlat !== 'number' ||
    !Number.isFinite(g.baseAtkFlat) ||
    typeof g.corruption !== 'number' ||
    !Number.isFinite(g.corruption) ||
    typeof g.salvageValue !== 'number' ||
    !Number.isFinite(g.salvageValue) ||
    g.salvageValue < 0 ||
    !Array.isArray(g.affixes) ||
    !Array.isArray(g.tags)
  ) {
    return false;
  }
  for (const affix of g.affixes) {
    if (!affix || typeof affix !== 'object' || !(affix.key in MECHANISM_AFFIX_POOL)) {
      return false;
    }
  }
  return true;
}

function createDefaultMetaStats(): MetaStats {
  return {
    totalKills: 0,
    totalBleedBursts: 0,
    totalDemonUlts: 0,
    totalBossCounters: 0,
    totalPerfectDodges: 0,
    totalBomberFriendlyHits: 0,
    totalShieldBackstabs: 0,
    totalGearLooted: 0,
    demonAvatarTriggered: 0,
    weaponsUsed: [],
  };
}

function createDefaultBestiaryRecord(): BestiaryRecord {
  return {
    encountered: false,
    kills: 0,
    dropsSoul: 0,
    dropsHeal: 0,
    dropsGear: 0,
  };
}

export function loadMetaProgression(): MetaProgression {
  const starter = createStarterWeapon();
  const starterArmor = createStarterArmor();
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MetaProgression>;
      const rawLoadout = parsed.loadout as Partial<Record<LoadoutSlot, unknown>> | undefined;
      const rawStash = Array.isArray(parsed.stash) ? parsed.stash.filter(isValidMetaGear).map(normalizeGear) : [];
      const alreadyGrantedStarter = Boolean(parsed.starterGranted);
      const stashedStarter = rawStash.find((g) => g.id === starter.id && g.slot === 'weapon') ?? null;
      const weapon =
        rawLoadout && isValidMetaGear(rawLoadout.weapon)
          ? normalizeGear(rawLoadout.weapon)
          : alreadyGrantedStarter
            ? null
            : stashedStarter ?? starter;
      const stashedStarterArmor =
        rawStash.find((g) => g.id === starterArmor.id && g.slot === 'armor') ?? null;
      const hasAnyArmorInStash = rawStash.some((g) => g.slot === 'armor');
      const armor =
        rawLoadout && isValidMetaGear(rawLoadout.armor)
          ? normalizeGear(rawLoadout.armor)
          : alreadyGrantedStarter
            ? null
            : stashedStarterArmor ?? (hasAnyArmorInStash ? null : starterArmor);
      const relic1 = rawLoadout && isValidMetaGear(rawLoadout.relic1) ? normalizeGear(rawLoadout.relic1) : null;
      const rawRelic2 = rawLoadout && isValidMetaGear(rawLoadout.relic2) ? normalizeGear(rawLoadout.relic2) : null;
      const relic2 =
        rawRelic2 && rawRelic2.id !== weapon?.id && rawRelic2.id !== armor?.id && rawRelic2.id !== relic1?.id
          ? rawRelic2
          : null;
      const seenGearIds = new Set<string>();
      if (weapon) seenGearIds.add(weapon.id);
      if (armor) seenGearIds.add(armor.id);
      if (relic1) seenGearIds.add(relic1.id);
      if (relic2) seenGearIds.add(relic2.id);
      const stash = rawStash.filter((g) => {
        if (seenGearIds.has(g.id)) return false;
        seenGearIds.add(g.id);
        return true;
      });
      const rawStory = parsed.story as Partial<MetaProgression['story']> | undefined;
      const lastReason =
        rawStory?.lastDeathReason === 'curse' ||
        rawStory?.lastDeathReason === 'boss' ||
        rawStory?.lastDeathReason === 'normal'
          ? rawStory.lastDeathReason
          : null;
      const rawStats = parsed.stats as Partial<MetaStats> | undefined;
      const baseStats = createDefaultMetaStats();
      const rawWeapons = Array.isArray(rawStats?.weaponsUsed)
        ? rawStats.weaponsUsed.filter((w): w is WeaponType => w === 'dagger' || w === 'claws' || w === 'scythe')
        : [];
      const rawBestiary = (parsed.bestiary && typeof parsed.bestiary === 'object')
        ? (parsed.bestiary as Partial<Record<EnemyKind, Partial<BestiaryRecord>>>)
        : {};
      const bestiary: Partial<Record<EnemyKind, BestiaryRecord>> = {};
      for (const key of Object.keys(rawBestiary) as EnemyKind[]) {
        const rec = rawBestiary[key];
        if (rec && typeof rec === 'object') {
          bestiary[key] = {
            encountered: Boolean(rec.encountered),
            kills: safeNonNegInt(rec.kills, 0),
            dropsSoul: safeNonNegInt(rec.dropsSoul, 0),
            dropsHeal: safeNonNegInt(rec.dropsHeal, 0),
            dropsGear: safeNonNegInt(rec.dropsGear, 0),
          };
        }
      }
      const rawSkillTree = (parsed.skillTree && typeof parsed.skillTree === 'object')
        ? (parsed.skillTree as Partial<Record<string, unknown>>)
        : {};
      const legacySkillTree: Partial<Record<DemonSkillId, number>> = {};
      for (const def of DEMON_SKILL_TREE) {
        const val = rawSkillTree[def.id];
        if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
          legacySkillTree[def.id] = Math.min(def.maxLevel, Math.floor(val));
        }
      }
      // One-time full ember refund migration from legacy 12-node demon tree into 45-node altars
      const legacyRefund = getTotalSkillTreeSpent(legacySkillTree);

      const sanitizeUnlocked = (rawMap: unknown): AltarNodeLevels => {
        const out: AltarNodeLevels = {};
        if (!rawMap || typeof rawMap !== 'object') return out;
        const src = rawMap as Partial<Record<string, unknown>>;
        for (const node of TRI_ORIGIN_NODES) {
          const val = src[node.id];
          if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
            out[node.id] = Math.min(node.maxLevel, Math.floor(val));
          }
        }
        return out;
      };
      const altarUnlocked = sanitizeUnlocked(parsed.altarUnlocked);
      let altarActive = sanitizeUnlocked(parsed.altarActive);
      for (const origin of ALTAR_ORIGIN_ORDER) {
        altarActive = sanitizeOriginActiveMap(altarUnlocked, altarActive, origin);
      }

      const sanitizePresetTuple = (
        rawTuple: unknown,
        origin: OriginId
      ): [AltarNodeLevels, AltarNodeLevels, AltarNodeLevels] => {
        const arr = Array.isArray(rawTuple) ? rawTuple : [];
        const p0 = sanitizeOriginActiveMap(altarUnlocked, sanitizeUnlocked(arr[0]), origin);
        const p1 = sanitizeOriginActiveMap(altarUnlocked, sanitizeUnlocked(arr[1]), origin);
        const p2 = sanitizeOriginActiveMap(altarUnlocked, sanitizeUnlocked(arr[2]), origin);
        return [p0, p1, p2];
      };
      const rawPresets = (parsed.altarPresets && typeof parsed.altarPresets === 'object')
        ? (parsed.altarPresets as Partial<Record<OriginId, unknown>>)
        : {};
      const altarPresets: Record<OriginId, [AltarNodeLevels, AltarNodeLevels, AltarNodeLevels]> = {
        divine: sanitizePresetTuple(rawPresets.divine, 'divine'),
        demon: sanitizePresetTuple(rawPresets.demon, 'demon'),
        beast: sanitizePresetTuple(rawPresets.beast, 'beast'),
      };
      const clampPresetIdx = (v: unknown): 0 | 1 | 2 =>
        v === 1 ? 1 : v === 2 ? 2 : 0;
      const rawIdx = (parsed.activePresetIndex && typeof parsed.activePresetIndex === 'object')
        ? (parsed.activePresetIndex as Partial<Record<OriginId, unknown>>)
        : {};

      return {
        souls: safeNonNegInt(parsed.souls, 0),
        embers: safeNonNegInt(parsed.embers, 0) + legacyRefund,
        celestialCrystals: safeNonNegInt(parsed.celestialCrystals, 0),
        primalSouls: safeNonNegInt(parsed.primalSouls, 0),
        runsCompleted: safeNonNegInt(parsed.runsCompleted, 0),
        runsAttempted: safeNonNegInt(parsed.runsAttempted, 0),
        bestFloor: Math.max(1, safeNonNegInt(parsed.bestFloor, 1)),
        upgrades: {
          vitality: safeNonNegInt(parsed.upgrades?.vitality, 0, 5),
          keenEdge: safeNonNegInt(parsed.upgrades?.keenEdge, 0, 5),
          swiftStep: safeNonNegInt(parsed.upgrades?.swiftStep, 0, 4),
        },
        unlockedForms: Array.from(
          new Set<PowerForm>([
            ...(parsed.unlockedForms ?? []),
            'human',
            'pact',
            'demon',
            'half_demon',
            'sacred',
            'wolf',
          ])
        ),
        loadout: { weapon, armor, relic1, relic2 },
        stash,
        story: {
          deathCount: safeNonNegInt(rawStory?.deathCount, 0),
          lastDeathReason: lastReason,
          triggeredTier2Curse: Boolean(rawStory?.triggeredTier2Curse),
          boss1Killed: Boolean(rawStory?.boss1Killed),
          seenDialogues: Array.isArray(rawStory?.seenDialogues)
            ? rawStory.seenDialogues.filter((id): id is string => typeof id === 'string')
            : [],
        },
        unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
          ? parsed.unlockedAchievements.filter((id): id is string => typeof id === 'string')
          : [],
        claimedAchievements: Array.isArray(parsed.claimedAchievements)
          ? parsed.claimedAchievements.filter((id): id is string => typeof id === 'string')
          : [],
        stats: {
          totalKills: safeNonNegNum(rawStats?.totalKills, baseStats.totalKills),
          totalBleedBursts: safeNonNegNum(rawStats?.totalBleedBursts, baseStats.totalBleedBursts),
          totalDemonUlts: safeNonNegNum(rawStats?.totalDemonUlts, baseStats.totalDemonUlts),
          totalBossCounters: safeNonNegNum(rawStats?.totalBossCounters, baseStats.totalBossCounters),
          totalPerfectDodges: safeNonNegNum(rawStats?.totalPerfectDodges, baseStats.totalPerfectDodges),
          totalBomberFriendlyHits: safeNonNegNum(rawStats?.totalBomberFriendlyHits, baseStats.totalBomberFriendlyHits),
          totalShieldBackstabs: safeNonNegNum(rawStats?.totalShieldBackstabs, baseStats.totalShieldBackstabs),
          totalGearLooted: safeNonNegNum(rawStats?.totalGearLooted, baseStats.totalGearLooted),
          demonAvatarTriggered: safeNonNegNum(rawStats?.demonAvatarTriggered, baseStats.demonAvatarTriggered),
          weaponsUsed: Array.from(new Set(rawWeapons)),
        },
        bestiary,
        abyssPacts: Array.isArray(parsed.abyssPacts)
          ? parsed.abyssPacts.filter((k): k is AbyssPactKey =>
              ABYSS_PACT_POOL.some((p) => p.key === k)
            )
          : [],
        skillTree: {},
        altarUnlocked,
        altarActive,
        altarPresets,
        activePresetIndex: {
          divine: clampPresetIdx(rawIdx.divine),
          demon: clampPresetIdx(rawIdx.demon),
          beast: clampPresetIdx(rawIdx.beast),
        },
        starterGranted: true,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    souls: 0,
    embers: 0,
    celestialCrystals: 0,
    primalSouls: 0,
    runsCompleted: 0,
    runsAttempted: 0,
    bestFloor: 1,
    upgrades: { vitality: 0, keenEdge: 0, swiftStep: 0 },
    unlockedForms: ['human', 'pact', 'demon', 'half_demon', 'sacred', 'wolf'],
    loadout: { weapon: starter, armor: starterArmor, relic1: null, relic2: null },
    stash: [],
    story: {
      deathCount: 0,
      lastDeathReason: null,
      triggeredTier2Curse: false,
      boss1Killed: false,
      seenDialogues: [],
    },
    unlockedAchievements: [],
    claimedAchievements: [],
    stats: createDefaultMetaStats(),
    bestiary: {},
    abyssPacts: [],
    skillTree: {},
    altarUnlocked: {},
    altarActive: {},
    altarPresets: {
      divine: [{}, {}, {}],
      demon: [{}, {}, {}],
      beast: [{}, {}, {}],
    },
    activePresetIndex: {
      divine: 0,
      demon: 0,
      beast: 0,
    },
    starterGranted: true,
  };
}

export function saveMetaProgression(meta: MetaProgression) {
  try {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

function emptyElements(): ElementalState {
  return {
    fire: 0,
    ice: 0,
    lightning: 0,
    blood: 0,
    shadow: 0,
    burnTimer: 0,
    chillTimer: 0,
    shockTimer: 0,
    bleedTimer: 0,
    bleedStacks: 0,
    bleedTickAccum: 0,
    shadowTimer: 0,
    shadowSlowTimer: 0,
    shadowVulnTimer: 0,
    reactionCooldown: 0,
  };
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class GameEngine {
  public screen: GameScreen = 'TITLE_MENU';
  public player: PlayerState;
  public enemies: EnemyEntity[] = [];
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public groundCracks: GroundCrackDecal[] = [];
  public floatingTexts: FloatingText[] = [];
  public slashArcs: SlashArcEffect[] = [];
  public critFlashes: CritFlashEffect[] = [];
  public delayedShockwaves: DelayedShockwave[] = [];
  public flamePools: FlamePool[] = [];
  public demonUltRingTimer = 0;
  public demonUltRingDuration = 0.55;
  public demonUltRingX = 0;
  public demonUltRingY = 0;
  public lootDrops: LootDrop[] = [];
  public pillars: PillarObstacle[] = [];
  public torches: TorchLight[] = [];

  public roomIndex = 0;
  public roomCleared = false;
  public roomGraceTimer = 0;
  public portalOpen = false;
  public altarUsed = false;
  public restUsed = false;
  public rewardAltarAvailable = false;
  public rewardChestAvailable = false;
  public draftPrompted = false;
  public draftWaitTimer = 0;
  public draftOptions: UpgradeDef[] = [];
  public draftMatchIds: string[] = [];
  public draftRerolled = false;
  public readonly draftRerollCost = 15;
  public extractionSummary: ExtractionSummary | null = null;
  public deathReason = '';
  public bannerText: string | null = null;
  public bannerTimer = 0;
  public achievementToast: AchievementToast | null = null;
  private achievementToastTimer = 0;
  private achievementToastQueue: AchievementToast[] = [];
  // Frozen Run Talent Snapshot (isolated from Camp meta changes mid-run, TOP-00 §6.3)
  private runTalentSnapshot: AltarNodeLevels = {};
  private sacredJudgmentActiveHit = false;
  private wolfEnhancedActiveHit = false;

  // Juice & Simulation Timing
  public time = 0;
  public hitstopTimer = 0;
  public hitstopClock = 0;
  private hitstopTailTimer = 0;
  private hitstopTailDuration = 0;
  public shakeIntensity = 0;
  private shakeTimer = 0;
  private shakeMaxTimer = 0.08;
  private shakeMaxAmp = 0;
  public shakeX = 0;
  public shakeY = 0;
  // Directional Recoil Shake & Crit Close-up Camera State
  public dirShakeAngle = 0;
  public dirShakeAmp = 0;
  public dirShakeTime = 0;
  public camZoom = 1;
  public camTargetZoom = 1;
  public camFocusX = LOGICAL_WIDTH / 2;
  public camFocusY = LOGICAL_HEIGHT / 2;
  public camVignette = 0;
  private closeupTimer = 0;
  private closeupDuration = 0.36;
  private closeupCooldown = 0;
  private closeupSwingAttackId = -1;
  private closeupSwingKind: 'none' | 'crit' | 'break' = 'none';
  private nextEntityId = 1;
  private nextAttackId = 1;

  // Input state
  public heldKeys = new Set<string>();
  public attackHeld = false;
  public preferredWeapon: WeaponType = 'dagger';
  public mouseX = LOGICAL_WIDTH * 0.5;
  public mouseY = LOGICAL_HEIGHT * 0.35;
  public hasMouseMoved = false;
  public gamepadConnected = false;
  private padMoveX = 0;
  private padMoveY = 0;
  private padAimAngle: number | null = null;
  private prevPadButtons: boolean[] = [];

  // Settings & Meta
  public settings: AccessibilitySettings = {
    muted: false,
    reduceFlash: false,
    reduceShake: false,
    hitstopEnabled: true,
    hitboxDebug: false,
  };
  public meta: MetaProgression;

  private onHudSync?: (snapshot: HudSnapshot) => void;
  private hudSyncAccumulator = 0;

  constructor(onHudSync?: (snapshot: HudSnapshot) => void) {
    this.onHudSync = onHudSync;
    this.meta = loadMetaProgression();
    this.player = this.createFreshPlayer();
    this.setupTitleShowcase();
  }

  public setHudSync(onHudSync?: (snapshot: HudSnapshot) => void) {
    this.onHudSync = onHudSync;
  }

  private createFreshPlayer(): PlayerState {
    const bonusHp =
      this.meta.upgrades.vitality * 15 +
      this.getAltarLevel('DIV_A1') * 15 +
      this.getAltarLevel('DMN_S1') * 12 +
      this.getAltarLevel('BST_B1') * 15 +
      (this.getAltarLevel('BST_B5') > 0 ? 30 : 0);
    let initMaxHp = 120 + bonusHp;
    const equippedItems = this.getLoadoutItems();
    for (const g of equippedItems) {
      if (g.baseStatType === 'hp_add' && typeof g.baseRoll === 'number') {
        initMaxHp += Math.round(g.baseRoll);
      }
    }
    if (equippedItems.some((g) => g.affixes.some((a) => a.key === 'thorn_heavy_plate'))) {
      initMaxHp += 20;
    }
    if (equippedItems.some((g) => g.affixes.some((a) => a.key === 'crimson_heart_pendant'))) {
      initMaxHp = Math.max(30, Math.round(initMaxHp * 0.7));
    }
    const initShield =
      this.getAltarLevel('DIV_A2') * 15 +
      (this.getAltarLevel('DIV_A5') > 0 ? 25 : 0) +
      (this.getAltarLevel('DMN_W5') > 0 ? 25 : 0);
    return {
      x: LOGICAL_WIDTH / 2,
      y: ARENA_BOUNDS.bottom - 48,
      vx: 0,
      vy: 0,
      radius: 12,
      hp: initMaxHp,
      maxHp: initMaxHp,
      facing: -Math.PI / 2,
      moveAngle: -Math.PI / 2,
      form: 'human',
      weapon: this.preferredWeapon,
      clawHitCounts: {},
      scytheChargeTime: 0,
      scytheCharging: false,
      actionState: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      comboStep: 0,
      comboResetTimer: 0,
      currentAttack: null,
      currentAttackId: 0,
      attackAngle: -Math.PI / 2,
      bufferedAction: null,
      bufferTimer: 0,
      dodgeDirX: 0,
      dodgeDirY: -1,
      dodgeCooldown: 0,
      invulnTimer: 0,
      dodgeFulfilledThisDash: false,
      dodgeShieldGrantedThisDash: false,
      armorRendTimer: 0,
      afterimages: [],
      heavyCooldown: 0,
      skillECooldown: 0,
      switchCooldown: 0,
      isDashStrike: false,
      instinctStacks: 0,
      instinctTimer: 0,
      enhancedReady: false,
      oathState: 'waiting',
      oathTimer: 0,
      pactDebtTimer: 0,
      pactEmpowerCount: 0,
      primaryElement: null,
      secondaryElement: null,
      upgrades: [],
      lockbox: [],
      lockboxSealed: false,
      loadoutTags: this.computeLoadoutTags(),
      pactCritBonus: 0,
      curse: this.computeLoadoutCorruption(),
      contractCurse: null,
      demonAvatarActive: false,
      baseMaxHpBeforeAvatar: initMaxHp,
      demonGauge: 100,
      demonUltTimer: 0,
      demonUltDuration: 8.0,
      demonUltBonusTime: 0,
      strippedAffixKey: null,
      shield: initShield,
      shieldTimer: initShield > 0 ? 999 : 0,
      ghostStepTimer: 0,
      ghostCritReady: false,
      ghostCritAttackId: 0,
      dmnS5CritReady: false,
      dmnS5CritAttackId: 0,
      nightfallTimer: 0,
      hpDrainAccum: 0,
      dashHitEnemyIds: [],
      ironGuardTimer: 0,
      hitFlash: 0,
      animTime: 0,
      walkCycle: 0,
      soulsEarned: 0,
      kills: 0,
    };
  }

  public setupTitleShowcase() {
    this.screen = 'TITLE_MENU';
    this.runTalentSnapshot = {};
    this.sacredJudgmentActiveHit = false;
    this.wolfEnhancedActiveHit = false;
    this.player = this.createFreshPlayer();
    this.player.x = LOGICAL_WIDTH / 2;
    this.player.y = 224;
    this.player.facing = -Math.PI / 2;
    this.enemies = [];
    this.projectiles = [];
    this.slashArcs = [];
    this.critFlashes = [];
    this.delayedShockwaves = [];
    this.flamePools = [];
    this.groundCracks = [];
    this.lootDrops = [];
    this.floatingTexts = [];
    this.resetCameraEffects();
    this.roomIndex = 0;
    soundEngine.cancelHeavyCharge();
    soundEngine.setEnvironment('abbey');
    this.setupRoomProps('abbey', false);
    this.emitHud();
  }

  public startNewRun(startingForm: PowerForm = 'human', startingWeapon?: WeaponType) {
    if (startingWeapon) {
      this.preferredWeapon = startingWeapon;
    }
    // Freeze run talent snapshot from current Camp active altar configuration (TOP-00 §6.3)
    this.runTalentSnapshot = {};
    for (const origin of ALTAR_ORIGIN_ORDER) {
      const sanitized = sanitizeOriginActiveMap(this.meta.altarUnlocked, this.meta.altarActive, origin);
      for (const node of TRI_ORIGIN_NODES) {
        if (node.origin === origin && sanitized[node.id]) {
          this.runTalentSnapshot[node.id] = sanitized[node.id];
        }
      }
    }
    this.sacredJudgmentActiveHit = false;
    this.wolfEnhancedActiveHit = false;
    // Full restart clears particles, tweens, caches, and old states (GDD 14.4)
    this.player = this.createFreshPlayer();
    this.player.form = startingForm;
    this.player.weapon = this.preferredWeapon;
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.slashArcs = [];
    this.critFlashes = [];
    this.delayedShockwaves = [];
    this.flamePools = [];
    this.groundCracks = [];
    this.lootDrops = [];
    this.hitstopTimer = 0;
    this.hitstopClock = 0;
    this.hitstopTailTimer = 0;
    this.hitstopTailDuration = 0;
    this.attackHeld = false;
    this.resetCameraEffects();
    this.roomIndex = 0;
    this.extractionSummary = null;
    this.deathReason = '';
    this.meta.runsAttempted += 1;
    saveMetaProgression(this.meta);

    this.screen = 'PLAYING';
    if (this.hasAbyssPact('abyss_mist') && this.player.curse < 25) {
      this.player.curse = 25;
    }
    this.evaluateCorruptionStage(false);
    this.loadRoom(0);
    this.emitHud();
  }

  public hasAbyssPact(key: AbyssPactKey): boolean {
    return Boolean(this.meta.abyssPacts?.includes(key));
  }

  public getAbyssDepth(): number {
    return getAbyssDepth(this.meta.abyssPacts);
  }

  public toggleAbyssPact(key: AbyssPactKey) {
    const current = new Set<AbyssPactKey>(this.meta.abyssPacts ?? []);
    if (current.has(key)) current.delete(key);
    else current.add(key);
    this.meta.abyssPacts = Array.from(current);
    saveMetaProgression(this.meta);
    soundEngine.playUiClick();
    this.emitHud();
  }

  // Reads strictly from frozen runTalentSnapshot during gameplay (never mutates mid-run)
  private getAltarLevel(id: AltarNodeId): number {
    const source = this.screen === 'TITLE_MENU' ? this.meta.altarActive : this.runTalentSnapshot;
    return getAltarNodeLevel(source, id);
  }

  private getDivineCrystalMult(): number {
    return 1 + this.getAltarLevel('DIV_O1') * 0.12;
  }

  private getDemonEmberMult(): number {
    return 1 + this.getAltarLevel('DMN_S4') * 0.15;
  }

  private getBeastSoulMult(): number {
    return 1 + this.getAltarLevel('BST_B2') * 0.15;
  }

  private awardOriginResources(baseAmount: number, biasForm?: PowerForm) {
    const depthMult = 1 + this.getAbyssDepth() * 0.15;
    const divBias = biasForm === 'sacred' ? 1.35 : 1.0;
    const dmnBias = biasForm === 'demon' ? 1.35 : 1.0;
    const bstBias = biasForm === 'wolf' ? 1.35 : 1.0;
    this.meta.celestialCrystals += Math.max(
      1,
      Math.round(baseAmount * depthMult * this.getDivineCrystalMult() * divBias)
    );
    this.meta.embers += Math.max(
      1,
      Math.round(baseAmount * depthMult * this.getDemonEmberMult() * dmnBias)
    );
    this.meta.primalSouls += Math.max(
      1,
      Math.round(baseAmount * depthMult * this.getBeastSoulMult() * bstBias)
    );
  }

  public unlockAltarNode(id: AltarNodeId): boolean {
    const def = getAltarNodeDef(id);
    if (!def) return false;
    const currentLv = getAltarNodeLevel(this.meta.altarUnlocked, id);
    if (currentLv >= def.maxLevel) return false;
    if (def.requires && getAltarNodeLevel(this.meta.altarUnlocked, def.requires) < 1) return false;
    const resKey = TRI_ORIGIN_ALTARS[def.origin].resourceKey;
    const cost = getAltarNodeCost(def, currentLv);
    if (this.meta[resKey] < cost) return false;

    this.meta[resKey] -= cost;
    const nextUnlocked: AltarNodeLevels = {
      ...this.meta.altarUnlocked,
      [id]: currentLv + 1,
    };
    this.meta.altarUnlocked = nextUnlocked;

    // Auto-activate +1 level if capacity (12), prerequisite active, and ultimate limit allow
    const usedPts = getOriginActivePoints(this.meta.altarActive, def.origin);
    const reqActive = !def.requires || getAltarNodeLevel(this.meta.altarActive, def.requires) >= 1;
    const activeUlt = getOriginActiveUltimate(this.meta.altarActive, def.origin);
    const ultOk = !def.isUltimate || !activeUlt || activeUlt === id;
    if (usedPts < ALTAR_CAPACITY_PER_ORIGIN && reqActive && ultOk) {
      const nextActiveLv = Math.min(currentLv + 1, getAltarNodeLevel(this.meta.altarActive, id) + 1);
      this.meta.altarActive = sanitizeOriginActiveMap(
        nextUnlocked,
        { ...this.meta.altarActive, [id]: nextActiveLv },
        def.origin
      );
    }

    saveMetaProgression(this.meta);
    soundEngine.playUiClick();
    this.emitHud();
    return true;
  }

  public toggleAltarNodeActive(id: AltarNodeId, delta: 1 | -1): boolean {
    const def = getAltarNodeDef(id);
    if (!def) return false;
    const unlockedLv = getAltarNodeLevel(this.meta.altarUnlocked, id);
    if (unlockedLv <= 0) return false;
    const currentActive = getAltarNodeLevel(this.meta.altarActive, id);

    if (delta === 1) {
      if (currentActive >= unlockedLv) return false;
      if (def.requires && getAltarNodeLevel(this.meta.altarActive, def.requires) < 1) return false;
      if (getOriginActivePoints(this.meta.altarActive, def.origin) >= ALTAR_CAPACITY_PER_ORIGIN) return false;
      const activeUlt = getOriginActiveUltimate(this.meta.altarActive, def.origin);
      if (def.isUltimate && activeUlt && activeUlt !== id) return false;
      this.meta.altarActive = sanitizeOriginActiveMap(
        this.meta.altarUnlocked,
        { ...this.meta.altarActive, [id]: currentActive + 1 },
        def.origin
      );
    } else {
      if (currentActive <= 0) return false;
      const candidate: AltarNodeLevels = { ...this.meta.altarActive };
      if (currentActive - 1 > 0) candidate[id] = currentActive - 1;
      else delete candidate[id];
      this.meta.altarActive = sanitizeOriginActiveMap(this.meta.altarUnlocked, candidate, def.origin);
    }

    saveMetaProgression(this.meta);
    soundEngine.playUiClick();
    this.emitHud();
    return true;
  }

  public saveAltarPreset(origin: OriginId, slotIdx: 0 | 1 | 2) {
    const snapshot: AltarNodeLevels = {};
    for (const node of TRI_ORIGIN_NODES) {
      if (node.origin === origin) {
        const lv = getAltarNodeLevel(this.meta.altarActive, node.id);
        if (lv > 0) snapshot[node.id] = lv;
      }
    }
    const nextTuple = [...this.meta.altarPresets[origin]] as [AltarNodeLevels, AltarNodeLevels, AltarNodeLevels];
    nextTuple[slotIdx] = snapshot;
    this.meta.altarPresets = { ...this.meta.altarPresets, [origin]: nextTuple };
    this.meta.activePresetIndex = { ...this.meta.activePresetIndex, [origin]: slotIdx };
    saveMetaProgression(this.meta);
    soundEngine.playUiClick();
    this.emitHud();
  }

  public applyAltarPreset(origin: OriginId, slotIdx: 0 | 1 | 2) {
    const preset = this.meta.altarPresets[origin][slotIdx] ?? {};
    const stripped: AltarNodeLevels = { ...this.meta.altarActive };
    for (const node of TRI_ORIGIN_NODES) {
      if (node.origin === origin) {
        delete stripped[node.id];
      }
    }
    const merged: AltarNodeLevels = { ...stripped, ...preset };
    this.meta.altarActive = sanitizeOriginActiveMap(this.meta.altarUnlocked, merged, origin);
    this.meta.activePresetIndex = { ...this.meta.activePresetIndex, [origin]: slotIdx };
    saveMetaProgression(this.meta);
    soundEngine.playUiClick();
    this.emitHud();
  }

  public clearOriginActive(origin: OriginId) {
    const next: AltarNodeLevels = { ...this.meta.altarActive };
    for (const node of TRI_ORIGIN_NODES) {
      if (node.origin === origin) delete next[node.id];
    }
    this.meta.altarActive = next;
    saveMetaProgression(this.meta);
    soundEngine.playUiClick();
    this.emitHud();
  }

  public resetAltarOrigin(origin: OriginId): number {
    const refund = getOriginSpentResource(this.meta.altarUnlocked, origin);
    if (refund <= 0) return 0;
    const resKey = TRI_ORIGIN_ALTARS[origin].resourceKey;
    this.meta[resKey] += refund;

    const nextUnlocked: AltarNodeLevels = { ...this.meta.altarUnlocked };
    const nextActive: AltarNodeLevels = { ...this.meta.altarActive };
    for (const node of TRI_ORIGIN_NODES) {
      if (node.origin === origin) {
        delete nextUnlocked[node.id];
        delete nextActive[node.id];
      }
    }
    this.meta.altarUnlocked = nextUnlocked;
    this.meta.altarActive = nextActive;
    this.meta.altarPresets = {
      ...this.meta.altarPresets,
      [origin]: [{}, {}, {}],
    };
    saveMetaProgression(this.meta);
    soundEngine.playUiClick();
    this.emitHud();
    return refund;
  }

  public canSwitchWeaponNow(): boolean {
    if (this.screen === 'TITLE_MENU') return true;
    const def = DUNGEON_ROOMS[this.roomIndex];
    return this.roomCleared || def?.type === 'altar' || def?.type === 'rest';
  }

  public switchWeapon(weapon: WeaponType) {
    this.preferredWeapon = weapon;
    if (this.screen === 'TITLE_MENU') {
      this.player.weapon = weapon;
      this.emitHud();
      return;
    }
    if (!this.canSwitchWeaponNow()) {
      this.addFloatingText(this.player.x, this.player.y - 30, '战斗中无法切换武器，请先清空当前房间', '#fbbf24', 10, true);
      return;
    }
    if (this.player.weapon === weapon) return;
    soundEngine.cancelHeavyCharge();
    this.player.weapon = weapon;
    this.player.comboStep = 0;
    this.player.comboResetTimer = 0;
    this.player.clawHitCounts = {};
    this.player.scytheChargeTime = 0;
    this.player.scytheCharging = false;
    const info = WEAPON_META[weapon];
    soundEngine.playFormSwitch(weapon === 'claws' ? 'wolf' : weapon === 'scythe' ? 'demon' : 'human');
    this.spawnBurst(this.player.x, this.player.y, info.color, 14, 75);
    this.addFloatingText(this.player.x, this.player.y - 26, `切换武器：${info.name}`, info.color, 10, true);
    this.emitHud();
  }

  public setAttackHeld(held: boolean) {
    const p = this.player;
    if (this.screen !== 'PLAYING' || p.actionState === 'dead' || p.hp <= 0) {
      this.attackHeld = false;
      p.scytheCharging = false;
      p.scytheChargeTime = 0;
      return;
    }
    this.attackHeld = held;
    if (!held) {
      if (p.weapon === 'scythe' && p.scytheCharging) {
        const threshold = p.demonUltTimer > 0 ? 0.2 : 0.4;
        if (p.scytheChargeTime >= threshold) {
          this.executeScytheWhirlwind();
        }
        p.scytheCharging = false;
        p.scytheChargeTime = 0;
      }
    }
  }

  public setScreen(screen: GameScreen) {
    this.screen = screen;
    if (screen !== 'PLAYING') {
      this.heldKeys.clear();
      this.attackHeld = false;
      this.player.scytheCharging = false;
      this.player.scytheChargeTime = 0;
    }
    this.emitHud();
  }

  public toggleMute() {
    this.settings.muted = !this.settings.muted;
    soundEngine.setMuted(this.settings.muted);
    this.emitHud();
  }

  public toggleHitboxDebug() {
    this.settings.hitboxDebug = !this.settings.hitboxDebug;
    this.emitHud();
  }

  public updateSettings(patch: Partial<AccessibilitySettings>) {
    this.settings = { ...this.settings, ...patch };
    soundEngine.setMuted(this.settings.muted);
    this.emitHud();
  }

  public buyMetaUpgrade(key: 'vitality' | 'keenEdge' | 'swiftStep') {
    const maxLevels = { vitality: 5, keenEdge: 5, swiftStep: 4 };
    const current = this.meta.upgrades[key];
    const cost = 20 + current * 20;
    if (current >= maxLevels[key] || this.meta.souls < cost) return false;
    this.meta.souls -= cost;
    this.meta.upgrades[key] += 1;
    saveMetaProgression(this.meta);
    this.emitHud();
    return true;
  }

  public markDialogueSeen(dialogueId: string) {
    if (!this.meta.story.seenDialogues.includes(dialogueId)) {
      this.meta.story = {
        ...this.meta.story,
        seenDialogues: [...this.meta.story.seenDialogues, dialogueId],
      };
      saveMetaProgression(this.meta);
    }
  }

  private setupRoomProps(theme: 'abbey' | 'crypt', withPillars: boolean) {
    this.torches = [
      { x: 96, y: 54, phase: 0.2 },
      { x: 240, y: 54, phase: 1.7 },
      { x: 400, y: 54, phase: 3.1 },
      { x: 544, y: 54, phase: 4.5 },
      { x: 64, y: 200, phase: 2.3 },
      { x: 576, y: 200, phase: 5.1 },
    ];
    if (withPillars) {
      this.pillars =
        theme === 'abbey'
          ? [
              { x: 175, y: 145, radius: 15, broken: false },
              { x: 465, y: 145, radius: 15, broken: false },
              { x: 175, y: 245, radius: 15, broken: false },
              { x: 465, y: 245, radius: 15, broken: false },
            ]
          : [
              { x: 205, y: 190, radius: 16, broken: false },
              { x: 435, y: 190, radius: 16, broken: false },
            ];
    } else {
      this.pillars = [];
    }
  }

  public loadRoom(index: number) {
    this.roomIndex = index;
    const def = DUNGEON_ROOMS[index];
    this.enemies = [];
    this.projectiles = [];
    this.slashArcs = [];
    this.critFlashes = [];
    this.delayedShockwaves = [];
    this.flamePools = [];
    this.demonUltRingTimer = 0;
    this.groundCracks = [];
    this.lootDrops = [];
    this.resetCameraEffects();
    this.roomCleared = false;
    this.portalOpen = false;
    this.altarUsed = false;
    this.restUsed = false;
    this.rewardAltarAvailable = false;
    this.rewardChestAvailable = false;
    this.draftPrompted = false;
    this.draftWaitTimer = 0;

    // Position player at south entrance
    this.player.x = LOGICAL_WIDTH / 2;
    this.player.y = ARENA_BOUNDS.bottom - 28;
    this.player.facing = -Math.PI / 2;
    this.player.actionState = 'idle';
    this.player.bufferedAction = null;
    this.player.comboStep = 0;

    if (def.floor > this.meta.bestFloor) {
      this.meta.bestFloor = def.floor;
      saveMetaProgression(this.meta);
    }

    soundEngine.cancelHeavyCharge();
    soundEngine.setEnvironment(def.theme);
    this.setupRoomProps(def.theme, def.type === 'combat' || def.type === 'elite');
    this.showBanner(`${def.floorName} · ${def.roomName}`, 2.4);

    // Synced 5-room wave sequence (RoomController.gd ROOM_WAVES)
    if (index === 0) {
      // Room 1/5: 2 melee, 0 ranged warm-up
      this.roomGraceTimer = 2.6;
      this.showBanner(`${def.floorName} · ${def.roomName}（敌人即将苏醒）`, 2.6);
      const s1 = this.spawnEnemy('skeleton', 240, 138, false);
      const s2 = this.spawnEnemy('skeleton', 400, 138, false);
      s1.attackCooldown = 1.6;
      s2.attackCooldown = 2.1;
    } else if (index === 1) {
      // Room 2/5: smoothed curve -> 2 melee rushers + 1 ranged archer (iron_shield moved to Room 3+)
      this.roomGraceTimer = 0.6;
      const r1 = this.spawnEnemy('skeleton', 225, 146, false);
      const r2 = this.spawnEnemy('skeleton', 405, 138, false);
      r1.attackCooldown = 1.0;
      r2.attackCooldown = 1.3;
      this.spawnEnemy('archer', 320, 96, false);
    } else if (index === 2) {
      // Room 3/5: introduce high-defense iron_shield here
      this.roomGraceTimer = 0.5;
      this.spawnEnemy('iron_shield', 210, 148, false);
      this.spawnEnemy('butcher', 325, 128, false);
      this.spawnEnemy('bomber_bug', 445, 150, false);
      this.spawnEnemy('archer', 320, 96, false);
    } else if (index === 3) {
      // Room 4/5: 2 elite melee, 2 ranged
      this.roomGraceTimer = 0.5;
      this.spawnEnemy('butcher', 245, 138, true);
      this.spawnEnemy('iron_shield', 395, 138, true);
      this.spawnEnemy('archer', 185, 102, false);
      this.spawnEnemy('priest', 455, 102, false);
    } else if (index === 4) {
      // Room 5/5: Boss Fallen Captain
      this.roomGraceTimer = 0;
      this.spawnEnemy('boss_paladin', LOGICAL_WIDTH / 2, 126, false);
      soundEngine.playBossRoar();
    }

    // Abyss Pact: PACT_AMBUSH (reinforcement_raid) adds +1..2 melee foes to non-boss rooms
    if (index < 4 && this.hasAbyssPact('reinforcement_raid')) {
      const extraCount = index === 0 ? 1 : 1 + (Math.random() < 0.55 ? 1 : 0);
      for (let r = 0; r < extraCount; r++) {
        const extraKind: EnemyKind = Math.random() < 0.55 ? 'bomber_bug' : 'iron_shield';
        const rx = r === 0 ? 175 : 465;
        const ry = r === 0 ? 124 : 132;
        const spawned = this.spawnEnemy(extraKind, rx, ry, false);
        if (index === 0) spawned.attackCooldown = 2.4;
      }
    }

    this.emitHud();
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number, isElite: boolean): EnemyEntity {
    const id = this.nextEntityId++;
    const mult = isElite ? 1.45 : 1;
    let name = '骷髅战士';
    let maxHp = Math.round(70 * mult);
    let radius = 12;
    let maxStagger = 45;

    switch (kind) {
      case 'skeleton':
        name = isElite ? '精锐骸骨剑士' : '骷髅战士';
        maxHp = Math.round(72 * 1.3 * mult);
        radius = 12;
        maxStagger = 40;
        break;
      case 'archer':
        name = isElite ? '深渊狙魔手' : '恶魔弓箭手';
        maxHp = Math.round(52 * 1.3 * mult);
        radius = 11;
        maxStagger = 30;
        break;
      case 'butcher':
        name = isElite ? '狂暴深渊屠夫' : '深渊屠夫';
        maxHp = Math.round(135 * 1.3 * mult);
        radius = 17;
        maxStagger = 75;
        break;
      case 'priest':
        name = '堕落祭司';
        maxHp = Math.round(64 * 1.3 * mult);
        radius = 12;
        maxStagger = 35;
        break;
      case 'bomber_bug':
        name = isElite ? '狂焰爆虫' : '渊火自爆虫';
        maxHp = Math.round(45 * mult);
        radius = 10;
        maxStagger = 25;
        break;
      case 'iron_shield':
        name = isElite ? '精锐黑铁盾卫' : '黑铁盾卫';
        maxHp = Math.round(120 * mult);
        radius = 15;
        maxStagger = 70;
        break;
      case 'boss_paladin':
        name = '堕落队长 · 瓦伦';
        maxHp = 480;
        radius = 20;
        maxStagger = 115;
        break;
      case 'boss_wolf_king':
        name = '深渊狼王 · 芬里尔';
        maxHp = 580;
        radius = 22;
        maxStagger = 125;
        break;
    }

    const isBoss = kind === 'boss_paladin' || kind === 'boss_wolf_king';
    const stage = this.getCorruptionStage();

    // Corruption stage 2+: chance for normal foes to mutate into Demon Elites!
    let finalIsElite = isElite;
    let mutatedDemon = false;
    if (!isBoss && !isElite && stage !== 'lucid') {
      const mutateChance = stage === 'demon_avatar' ? 0.38 : 0.22;
      if (Math.random() < mutateChance) {
        finalIsElite = true;
        mutatedDemon = true;
        name = `魔化·${name}`;
        maxHp = Math.round(maxHp * 1.35);
        maxStagger = Math.round(maxStagger * 1.2);
      }
    }

    // Iron Law 3: higher starting Pollution scales enemy toughness slightly
    const pollutionTier = this.getCurseTier();
    const hpScale = pollutionTier > 0 ? 1 + pollutionTier * 0.08 : 1;
    maxHp = Math.round(maxHp * hpScale);
    if (isBoss && this.hasAbyssPact('demon_awakening')) {
      maxHp = Math.round(maxHp * 1.3);
    }

    const initialShield =
      this.hasAbyssPact('iron_bastion') && (finalIsElite || kind === 'iron_shield')
        ? Math.round(maxHp * 0.3)
        : 0;

    const enemy: EnemyEntity = {
      id,
      kind,
      name,
      isBoss,
      isElite: finalIsElite,
      phase: isBoss && stage === 'demon_avatar' ? 2 : 1,
      x,
      y,
      vx: 0,
      vy: 0,
      radius,
      hp: maxHp,
      maxHp,
      shield: initialShield,
      maxShield: initialShield,
      facing: Math.PI / 2,
      state: 'chase',
      stateTimer: 0.35 + Math.random() * 0.3,
      stateDuration: 0.5,
      attackCooldown: 0.7 + Math.random() * 0.4,
      currentMove: '',
      moveTargetX: x,
      moveTargetY: y,
      hitFlash: 0,
      squash: 0,
      staggerGauge: 0,
      maxStagger,
      lastHitAttackIds: [],
      elements: emptyElements(),
      activeTelegraph: null,
      attackDealtDamage: false,
      animTime: Math.random() * 5,
      breakKnockbackTimer: 0,
      wallSlamTriggered: false,
    };

    if (mutatedDemon) {
      this.spawnBurst(x, y, '#e11d48', 10, 50);
    }

    this.enemies.push(enemy);
    if (this.screen === 'PLAYING') {
      this.recordBestiaryEncounter(kind);
    }
    return enemy;
  }

  public showBanner(text: string, duration = 2.0) {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private ensureBestiaryRecord(kind: EnemyKind): BestiaryRecord {
    const existing = this.meta.bestiary[kind];
    if (existing) return existing;
    const created = createDefaultBestiaryRecord();
    this.meta.bestiary[kind] = created;
    return created;
  }

  private recordBestiaryEncounter(kind: EnemyKind) {
    const rec = this.ensureBestiaryRecord(kind);
    if (!rec.encountered) {
      rec.encountered = true;
      saveMetaProgression(this.meta);
    }
  }

  private enqueueUnlockToast(toast: AchievementToast) {
    if (!this.achievementToast) {
      this.achievementToast = toast;
      this.achievementToastTimer = 2.5;
      soundEngine.playOathFulfilled();
    } else {
      this.achievementToastQueue.push(toast);
    }
    this.emitHud();
  }

  private recordBestiaryKill(kind: EnemyKind) {
    const rec = this.ensureBestiaryRecord(kind);
    const wasFirstKill = rec.kills === 0;
    rec.encountered = true;
    rec.kills += 1;
    saveMetaProgression(this.meta);
    if (wasFirstKill) {
      const def = BESTIARY_DEFS.find((b) => b.kind === kind);
      this.enqueueUnlockToast({
        id: `bestiary_${kind}`,
        title: def ? def.name : kind,
        desc: def ? `已收录怪物档案 · ${def.traitTitle}` : '已解锁新怪物掉落图鉴',
        rewardSouls: 0,
        rewardEmbers: 0,
        kind: 'bestiary',
        label: '新图鉴解锁',
      });
    }
  }

  private recordBestiaryDrop(kind: EnemyKind, dropKind: 'soul' | 'heal' | 'gear') {
    const rec = this.ensureBestiaryRecord(kind);
    rec.encountered = true;
    if (dropKind === 'soul') rec.dropsSoul += 1;
    else if (dropKind === 'heal') rec.dropsHeal += 1;
    else if (dropKind === 'gear') rec.dropsGear += 1;
    saveMetaProgression(this.meta);
  }

  private recordStat(
    key: Exclude<keyof MetaStats, 'weaponsUsed'>,
    delta = 1
  ) {
    this.meta.stats[key] = (this.meta.stats[key] ?? 0) + delta;
    this.checkAchievements();
    saveMetaProgression(this.meta);
  }

  private recordWeaponKill(weapon: WeaponType) {
    if (!this.meta.stats.weaponsUsed.includes(weapon)) {
      this.meta.stats.weaponsUsed = [...this.meta.stats.weaponsUsed, weapon];
      this.checkAchievements();
      saveMetaProgression(this.meta);
    }
  }

  public checkAchievements() {
    let changed = false;
    for (const def of ACHIEVEMENT_POOL) {
      if (this.meta.unlockedAchievements.includes(def.id)) continue;
      const progress = getAchievementProgress(this.meta, def);
      if (progress >= def.target) {
        this.meta.unlockedAchievements = [...this.meta.unlockedAchievements, def.id];
        changed = true;
        const toast: AchievementToast = {
          id: def.id,
          title: def.title,
          desc: def.desc,
          rewardSouls: def.rewardSouls,
          rewardEmbers: def.rewardEmbers,
          kind: 'achievement',
          label: '成就达成',
        };
        this.enqueueUnlockToast(toast);
      }
    }
    if (changed) {
      saveMetaProgression(this.meta);
      this.emitHud();
    }
  }

  public claimAchievement(id: string): boolean {
    if (!this.meta.unlockedAchievements.includes(id)) return false;
    if (this.meta.claimedAchievements.includes(id)) return false;
    const def = ACHIEVEMENT_POOL.find((a) => a.id === id);
    if (!def) return false;
    this.meta.claimedAchievements = [...this.meta.claimedAchievements, id];
    this.meta.souls += def.rewardSouls;
    this.meta.embers += def.rewardEmbers;
    saveMetaProgression(this.meta);
    soundEngine.playOathFulfilled();
    this.emitHud();
    return true;
  }

  public selectPowerForm(form: PowerForm) {
    // Safely clear old attack resources when switching forms (GDD 14.4)
    this.player.form = form;
    this.player.actionState = 'idle';
    this.player.currentAttack = null;
    this.player.bufferedAction = null;
    this.player.comboStep = 0;
    this.player.instinctStacks = 0;
    this.player.instinctTimer = 0;
    this.player.enhancedReady = false;
    this.player.oathState = 'waiting';
    this.player.oathTimer = 0;
    this.player.pactDebtTimer = 0;

    this.altarUsed = true;
    this.portalOpen = true;
    this.screen = 'PLAYING';

    const meta = FORM_META[form];
    this.spawnBurst(this.player.x, this.player.y, meta.accentColor, 28, 130);
    this.addFloatingText(this.player.x, this.player.y - 24, `觉醒：${meta.name}`, meta.accentColor, 12, true);
    soundEngine.playOathFulfilled();
    this.showBanner(`已选择：${meta.name}`, 2.0);
    this.emitHud();
  }

  public chooseDraftUpgrade(upgradeId: string) {
    const def = UPGRADE_POOL.find((u) => u.id === upgradeId);
    if (!def) return;

    if (def.category === 'element' && def.element) {
      if (!this.player.primaryElement) {
        this.player.primaryElement = def.element;
      } else if (this.player.primaryElement !== def.element) {
        this.player.secondaryElement = def.element;
      }
    }

    if (!this.player.upgrades.includes(upgradeId)) {
      this.player.upgrades.push(upgradeId);
    }

    if (def.curseCost && def.curseCost > 0) {
      this.addCurse(def.curseCost);
    }

    if (upgradeId === 'curse_glass_edge') {
      const baseLoss = Math.max(10, Math.round(this.player.baseMaxHpBeforeAvatar * 0.15));
      this.player.baseMaxHpBeforeAvatar = Math.min(
        this.player.baseMaxHpBeforeAvatar,
        Math.max(40, this.player.baseMaxHpBeforeAvatar - baseLoss)
      );
      const loss = Math.max(10, Math.round(this.player.maxHp * 0.15));
      const reduced = Math.max(40, this.player.maxHp - loss);
      const nextMaxHp = Math.min(this.player.maxHp, reduced);
      const actualLoss = this.player.maxHp - nextMaxHp;
      this.player.maxHp = nextMaxHp;
      this.player.hp = Math.min(this.player.hp, this.player.maxHp);
      if (actualLoss > 0) {
        this.addFloatingText(this.player.x, this.player.y - 34, `生命上限 -${actualLoss}`, '#f43f5e', 9);
      }
    }
    if (upgradeId === 'CRS_04' || upgradeId === 'CRS_05' || upgradeId === 'CRS_06') {
      if (!this.meta.story.triggeredTier2Curse) {
        this.meta.story = { ...this.meta.story, triggeredTier2Curse: true };
        saveMetaProgression(this.meta);
      }
    }
    if (upgradeId === 'CRS_06') {
      this.player.baseMaxHpBeforeAvatar = 30;
      this.player.maxHp = 30;
      this.player.hp = Math.min(this.player.hp, 30);
      this.addFloatingText(this.player.x, this.player.y - 34, '生命上限锁为 30', '#f43f5e', 10, true);
    }

    this.screen = 'PLAYING';
    this.portalOpen = true;
    const fxColor = def.category === 'curse' ? '#f43f5e' : '#fbbf24';
    this.spawnBurst(this.player.x, this.player.y, fxColor, 24, 115);
    this.addFloatingText(this.player.x, this.player.y - 20, `获得：${def.name}`, fxColor, 11, true);
    if (def.category === 'curse') {
      soundEngine.playLootDrop('cursed');
    } else {
      soundEngine.playOathFulfilled();
    }
    this.emitHud();
  }

  private getShopCostMult(): number {
    return this.player.upgrades.includes('CRS_01') ? 2 : 1;
  }

  private getEffectiveRerollCost(): number {
    return Math.round(this.draftRerollCost * this.getShopCostMult());
  }

  private getEffectivePurifyCost(): number {
    return Math.round(PURIFY_COST * this.getShopCostMult());
  }

  public rerollDraft() {
    if (this.screen !== 'DRAFT' || this.draftRerolled) return;
    const cost = this.getEffectiveRerollCost();
    if (this.meta.souls < cost) return;
    this.meta.souls -= cost;
    saveMetaProgression(this.meta);
    this.draftRerolled = true;
    this.rollDraftOptions(this.draftOptions.map((o) => o.id));
    soundEngine.playReroll();
    this.emitHud();
  }

  public chooseRestAction(
    action: 'heal' | 'temper' | 'blood_forge' | 'seal_loot' | 'purify' | 'devour' | 'sacrifice_affix'
  ) {
    const p = this.player;
    if (action === 'heal') {
      if (p.upgrades.includes('CRS_01')) return; // Greed Eye disables safe room healing
      const healAmt = Math.round(p.maxHp * 0.45);
      p.hp = Math.min(p.maxHp, p.hp + healAmt);
      this.addFloatingText(p.x, p.y - 20, `+${healAmt} HP`, '#4ade80', 11, true);
    } else if (action === 'temper') {
      if (p.upgrades.includes('CRS_06')) {
        p.maxHp = 30;
        p.hp = Math.min(p.hp, 30);
        this.addFloatingText(p.x, p.y - 20, '恶魔献祭锁定上限 30', '#f43f5e', 10);
      } else {
        p.baseMaxHpBeforeAvatar += 20;
        if (p.demonAvatarActive) {
          p.maxHp = Math.max(30, Math.round(p.baseMaxHpBeforeAvatar * 0.3));
        } else {
          p.maxHp += 20;
        }
        p.hp = Math.min(p.maxHp, p.hp + 20);
        this.addFloatingText(p.x, p.y - 20, `生命上限 +20`, '#60a5fa', 11, true);
      }
    } else if (action === 'seal_loot') {
      p.lockboxSealed = true;
      this.addFloatingText(p.x, p.y - 20, `已封存 ${p.lockbox.length} 件魔器`, '#f59e0b', 11, true);
      this.showBanner('魂印封存成功：本局收纳箱战利品已受保护，即使阵亡亦全数带出', 2.6);
    } else if (action === 'purify') {
      const pCost = this.getEffectivePurifyCost();
      if (this.meta.souls < pCost) return;
      this.meta.souls -= pCost;
      saveMetaProgression(this.meta);
      p.contractCurse = null;
      p.curse = Math.max(0, p.curse - 35);
      this.evaluateCorruptionStage(true);
      this.addFloatingText(p.x, p.y - 22, '赎罪净化 · 腐蚀 -35', '#38bdf8', 11, true);
      this.showBanner('赎罪祭坛：已清除契约诅咒并降低腐蚀值', 2.2);
    } else if (action === 'devour') {
      if (!p.contractCurse || p.contractCurse.devoured) return;
      p.contractCurse = { ...p.contractCurse, devoured: true };
      this.addCurse(20);
      this.addFloatingText(p.x, p.y - 22, `吞噬 · ${p.contractCurse.name}收益翻倍`, '#f43f5e', 11, true);
      this.showBanner(`已吞噬「${p.contractCurse.name}」：正面收益翻倍，腐蚀加深！`, 2.4);
    } else if (action === 'sacrifice_affix') {
      const candidate = this.getLoadoutItems()
        .flatMap((g) => g.affixes)
        .find((a) => a.key !== p.strippedAffixKey);
      if (!candidate) return;
      p.strippedAffixKey = candidate.key;
      p.curse = 0;
      p.contractCurse = null;
      this.evaluateCorruptionStage(false);
      p.hp = p.maxHp;
      this.addFloatingText(p.x, p.y - 22, `献祭「${candidate.label}」· 满血净化`, '#fde047', 11, true);
      this.showBanner(`已于祭坛暂时献祭词条「${candidate.label}」（回营地恢复），换取满血并清零腐蚀`, 2.8);
    } else if (action === 'blood_forge') {
      const cost = Math.min(18, Math.max(0, p.hp - 15));
      p.hp -= cost;
      this.addCurse(10);
      this.openDraftModal();
      this.restUsed = true;
      this.portalOpen = true;
      return;
    }

    this.restUsed = true;
    this.portalOpen = true;
    this.screen = 'PLAYING';
    soundEngine.playOathFulfilled();
    this.emitHud();
  }

  private weightedSampleWithoutReplacement(pool: UpgradeDef[], count: number): UpgradeDef[] {
    const activeTags = new Set(this.player.loadoutTags);
    const equippedItems = this.getLoadoutItems();
    const tagBonusWeight = new Map<BuildTag, number>();
    for (const g of equippedItems) {
      const bonus = 0.05 * (g.enhanceLevel ?? 0); // +5% per temper level (+15% max per piece)
      for (const t of g.tags) {
        tagBonusWeight.set(t, Math.max(tagBonusWeight.get(t) ?? 0, bonus));
      }
    }

    const remaining = [...pool];
    const picked: UpgradeDef[] = [];

    while (picked.length < count && remaining.length > 0) {
      // Smart draft pool weighting: rarity base weight × (+40% tag boost + +5% per temper level)
      const weights = remaining.map((u) => {
        const rarityWeight =
          u.category === 'curse'
            ? 1.0
            : u.rarity === 'epic' || u.rarity === 'cursed'
              ? 0.25
              : u.rarity === 'rare'
                ? 0.55
                : 1.0;
        if (!u.tags) return rarityWeight;
        let matched = false;
        let extra = 0;
        for (const t of u.tags) {
          if (activeTags.has(t)) {
            matched = true;
            extra = Math.max(extra, tagBonusWeight.get(t) ?? 0);
          }
        }
        return rarityWeight * (matched ? 1.4 + extra : 1.0);
      });
      const total = weights.reduce((s, w) => s + w, 0);
      let r = Math.random() * total;
      let idx = 0;
      for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          idx = i;
          break;
        }
      }
      picked.push(remaining.splice(idx, 1)[0]);
    }
    return picked;
  }

  private rollDraftOptions(excludeIds: string[] = []) {
    const form = this.player.form;
    let available = UPGRADE_POOL.filter((u) => {
      if (this.player.upgrades.includes(u.id)) return false;
      if (excludeIds.includes(u.id)) return false;
      if (u.compatibleForms !== 'all' && !u.compatibleForms.includes(form)) return false;
      return true;
    });
    if (available.length < 3) {
      available = UPGRADE_POOL.filter((u) => {
        if (this.player.upgrades.includes(u.id)) return false;
        if (u.compatibleForms !== 'all' && !u.compatibleForms.includes(form)) return false;
        return true;
      });
    }

    const curses = available.filter((u) => u.category === 'curse');
    const regulars = available.filter((u) => u.category !== 'curse');

    const picks: UpgradeDef[] = [];
    if (curses.length > 0) {
      picks.push(...this.weightedSampleWithoutReplacement(curses, 1));
    }
    const needRegular = 3 - picks.length;
    if (needRegular > 0) {
      picks.push(...this.weightedSampleWithoutReplacement(regulars, needRegular));
    }
    if (picks.length < 3) {
      const restCurses = curses.filter((c) => !picks.some((p) => p.id === c.id));
      picks.push(...this.weightedSampleWithoutReplacement(restCurses, 3 - picks.length));
    }

    this.draftOptions = picks.sort(() => Math.random() - 0.5);
    const activeTags = new Set(this.player.loadoutTags);
    this.draftMatchIds = this.draftOptions
      .filter((u) => u.tags && u.tags.some((t) => activeTags.has(t)))
      .map((u) => u.id);
  }

  private openDraftModal() {
    this.draftRerolled = false;
    this.rollDraftOptions();
    if (this.draftOptions.length === 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
      this.portalOpen = true;
      return;
    }
    this.screen = 'DRAFT';
    this.heldKeys.clear();
    this.attackHeld = false;
    this.player.scytheCharging = false;
    this.player.scytheChargeTime = 0;
    this.emitHud();
  }

  private getLoadoutItems(): LootGear[] {
    const out: LootGear[] = [];
    if (this.meta.loadout.weapon) out.push(this.meta.loadout.weapon);
    if (this.meta.loadout.armor) out.push(this.meta.loadout.armor);
    if (this.meta.loadout.relic1) out.push(this.meta.loadout.relic1);
    if (this.meta.loadout.relic2) out.push(this.meta.loadout.relic2);
    return out;
  }

  private computeLoadoutTags(): BuildTag[] {
    const s = new Set<BuildTag>();
    for (const g of this.getLoadoutItems()) {
      for (const t of g.tags) s.add(t);
    }
    return Array.from(s);
  }

  private computeLoadoutCorruption(): number {
    let sum = 0;
    for (const g of this.getLoadoutItems()) {
      sum += g.corruption;
    }
    return Math.min(100, sum);
  }

  private getLoadoutFlatAtk(): number {
    let sum = 0;
    for (const g of this.getLoadoutItems()) {
      sum += g.baseAtkFlat;
    }
    return sum;
  }

  private healPlayer(amount: number) {
    const p = this.player;
    if (p.actionState === 'dead' || p.hp <= 0 || amount <= 0) return;
    const missing = Math.max(0, p.maxHp - p.hp);
    const actual = Math.min(missing, amount);
    const overheal = amount - actual;
    p.hp += actual;
    // EQ_BLD_02 Thorn Heavy Plate or BLD_08 Bloodthirsty Reaper: convert overheal 100% into temporary shield
    if (overheal > 0 && (this.hasMechanism('thorn_heavy_plate') || p.upgrades.includes('BLD_08'))) {
      const cap = p.upgrades.includes('BLD_08') ? 45 : 30;
      const effectiveCap = Math.max(p.shield, cap);
      const added = Math.max(0, Math.min(effectiveCap, p.shield + overheal) - p.shield);
      if (added > 0) {
        p.shield += added;
        p.shieldTimer = Math.max(p.shieldTimer, 5.0);
        this.addFloatingText(p.x, p.y - 36, `溢出护盾 +${added}`, '#38bdf8', 9);
      }
    }
  }

  private applyBleedToEnemy(enemy: EnemyEntity, stacksToAdd: number) {
    if (enemy.state === 'dead') return;
    const maxStack = 5;
    // EQ_BLD_01 Serrated Blood Blade: hitting a max-bleed foe heals attacker by 2 HP
    if (enemy.elements.bleedStacks >= maxStack && this.hasMechanism('serrated_blood_blade')) {
      this.healPlayer(2);
    }
    enemy.elements.bleedStacks = Math.min(maxStack, enemy.elements.bleedStacks + stacksToAdd);
    enemy.elements.bleedTimer = 3.0;
    enemy.elements.blood = Math.min(3, Math.max(enemy.elements.blood, 1));
  }

  private hasMechanism(key: GearMechanismKey): boolean {
    if (this.player.strippedAffixKey === key) return false;
    for (const g of this.getLoadoutItems()) {
      if (g.affixes.some((a) => a.key === key)) return true;
    }
    return false;
  }

  // Camp loadout & stash actions (恶魔熔铸 & 配装)
  public equipMetaGear(gearId: string, preferredSlot?: LoadoutSlot) {
    const idx = this.meta.stash.findIndex((g) => g.id === gearId);
    if (idx < 0) return;
    const item = this.meta.stash[idx];

    let targetSlot: LoadoutSlot;
    if (item.slot === 'weapon') {
      targetSlot = 'weapon';
    } else if (item.slot === 'armor') {
      targetSlot = 'armor';
    } else if (preferredSlot === 'relic1' || preferredSlot === 'relic2') {
      targetSlot = preferredSlot;
    } else {
      targetSlot = !this.meta.loadout.relic1 ? 'relic1' : !this.meta.loadout.relic2 ? 'relic2' : 'relic1';
    }

    const prev = this.meta.loadout[targetSlot];
    this.meta.stash.splice(idx, 1);
    if (prev && !this.meta.stash.some((g) => g.id === prev.id)) {
      this.meta.stash.unshift(prev);
    }
    this.meta.loadout[targetSlot] = item;
    saveMetaProgression(this.meta);
    this.emitHud();
  }

  public unequipMetaSlot(slot: LoadoutSlot) {
    const item = this.meta.loadout[slot];
    if (!item) return;
    this.meta.loadout[slot] = null;
    if (!this.meta.stash.some((g) => g.id === item.id)) {
      this.meta.stash.unshift(item);
    }
    saveMetaProgression(this.meta);
    this.emitHud();
  }

  public salvageMetaGear(gearId: string) {
    const idx = this.meta.stash.findIndex((g) => g.id === gearId);
    if (idx < 0) return;
    const [removed] = this.meta.stash.splice(idx, 1);
    this.meta.souls += removed.salvageValue;
    this.meta.embers += getSalvageEmberYield(removed);
    saveMetaProgression(this.meta);
    soundEngine.playLootPickup('soul');
    this.emitHud();
  }

  private findMetaGearRef(gearId: string): {
    gear: LootGear;
    update: (next: LootGear) => void;
  } | null {
    for (const slot of ['weapon', 'armor', 'relic1', 'relic2'] as LoadoutSlot[]) {
      const g = this.meta.loadout[slot];
      if (g && g.id === gearId) {
        return {
          gear: g,
          update: (next) => {
            this.meta.loadout = { ...this.meta.loadout, [slot]: next };
          },
        };
      }
    }
    const idx = this.meta.stash.findIndex((g) => g.id === gearId);
    if (idx >= 0) {
      return {
        gear: this.meta.stash[idx],
        update: (next) => {
          this.meta.stash[idx] = next;
        },
      };
    }
    return null;
  }

  public reforgeMetaGear(gearId: string) {
    if (this.meta.souls < REFORGE_COST) return;
    const idx = this.meta.stash.findIndex((g) => g.id === gearId);
    if (idx < 0) return;
    this.meta.souls -= REFORGE_COST;
    this.meta.stash[idx] = reforgeGearAffix(this.meta.stash[idx]);
    saveMetaProgression(this.meta);
    soundEngine.playReroll();
    this.emitHud();
  }

  public rollBaseStatReforge(gearId: string): {
    prevRoll: number;
    nextRoll: number;
    min: number;
    max: number;
    label: string;
  } | null {
    const ref = this.findMetaGearRef(gearId);
    if (!ref) return null;
    const cost = getReforgeCost(ref.gear);
    if (this.meta.embers < cost.embers || this.meta.souls < cost.souls) return null;

    this.meta.embers -= cost.embers;
    this.meta.souls -= cost.souls;

    const bounds = getEffectiveBaseRollBounds(ref.gear);
    const nextRoll = Math.round((bounds.min + Math.random() * (bounds.max - bounds.min)) * 10) / 10;
    const updated: LootGear = {
      ...normalizeGear(ref.gear),
      reforgeCount: (ref.gear.reforgeCount ?? 0) + 1,
    };
    ref.update(updated);
    saveMetaProgression(this.meta);
    soundEngine.playAnvilStrike();
    this.emitHud();

    return {
      prevRoll: bounds.current,
      nextRoll,
      min: bounds.min,
      max: bounds.max,
      label: bounds.label,
    };
  }

  public applyBaseStatReforge(gearId: string, nextRoll: number) {
    const ref = this.findMetaGearRef(gearId);
    if (!ref) return;
    const bounds = getEffectiveBaseRollBounds(ref.gear);
    const clamped = Math.max(bounds.min, Math.min(bounds.max, Math.round(nextRoll * 10) / 10));
    ref.update({
      ...normalizeGear(ref.gear),
      baseRoll: clamped,
    });
    saveMetaProgression(this.meta);
    soundEngine.playOathFulfilled();
    this.emitHud();
  }

  public temperMetaGear(gearId: string): boolean {
    const ref = this.findMetaGearRef(gearId);
    if (!ref) return false;
    const n = normalizeGear(ref.gear);
    const curLv = n.enhanceLevel ?? 0;
    if (curLv >= MAX_ENHANCE_LEVEL) return false;
    const nextLv = curLv + 1;
    const cost = TEMPER_COSTS[nextLv];
    if (!cost || this.meta.embers < cost.embers || this.meta.souls < cost.souls) return false;

    this.meta.embers -= cost.embers;
    this.meta.souls -= cost.souls;

    const oldMax = (n.baseRollMax ?? 7.0) * (1 + 0.2 * curLv);
    const newMax = (n.baseRollMax ?? 7.0) * (1 + 0.2 * nextLv);
    const ratio = oldMax > 0 ? (n.baseRoll ?? oldMax * 0.5) / oldMax : 0.5;
    const boostedRoll = Math.round(Math.min(newMax, Math.max(n.baseRollMin ?? 3.0, newMax * ratio)) * 10) / 10;

    ref.update({
      ...n,
      enhanceLevel: nextLv,
      baseRoll: boostedRoll,
      investedEmbers: (n.investedEmbers ?? 0) + cost.embers,
    });
    saveMetaProgression(this.meta);
    soundEngine.playAnvilStrike();
    this.emitHud();
    return true;
  }

  private finalizeLockboxExtraction(keepAll: boolean) {
    const items = [...this.player.lockbox];
    if (items.length === 0) {
      this.extractionSummary = { kept: [], lost: [], sealed: this.player.lockboxSealed };
      return;
    }

    if (keepAll || this.player.lockboxSealed) {
      this.meta.stash.unshift(...items);
      this.extractionSummary = { kept: items, lost: [], sealed: this.player.lockboxSealed };
    } else {
      // Mid-run death: keep only 1 relic (prioritize highest rarity!) and destroy the rest
      const sorted = [...items].sort((a, b) => RARITY_META[b.rarity].rank - RARITY_META[a.rarity].rank);
      const kept = [sorted[0]];
      const lost = sorted.slice(1);
      this.meta.stash.unshift(...kept);
      this.extractionSummary = { kept, lost, sealed: false };
    }

    // Keep stash neatly bounded to 36 newest items
    if (this.meta.stash.length > 36) {
      this.meta.stash = this.meta.stash.slice(0, 36);
    }
    this.player.lockbox = [];
    saveMetaProgression(this.meta);
  }

  private getCurseTier(): number {
    return Math.min(4, Math.floor(this.player.curse / 25));
  }

  private getCorruptionStage(): CorruptionStage {
    if (this.player.curse >= 71) return 'demon_avatar';
    if (this.player.curse >= 31) return 'eroded';
    return 'lucid';
  }

  private evaluateCorruptionStage(notify: boolean) {
    const p = this.player;
    const stage = this.getCorruptionStage();

    // Stage 2 (31..70): Eroded — roll 1 double-edged Contract Curse if none active
    if ((stage === 'eroded' || stage === 'demon_avatar') && !p.contractCurse) {
      const key = CONTRACT_CURSE_KEYS[Math.floor(Math.random() * CONTRACT_CURSE_KEYS.length)];
      p.contractCurse = { ...CONTRACT_CURSE_POOL[key], devoured: false };
      if (notify) {
        this.addFloatingText(p.x, p.y - 38, `契约降临：${p.contractCurse.name}`, '#f59e0b', 11, true);
        this.showBanner(`侵蚀阶段：激活「${p.contractCurse.name}」（${p.contractCurse.bonusLabel} / ${p.contractCurse.penaltyLabel}）`, 2.8);
      }
    }

    // Stage 3 (71..100): Demon Avatar — glass cannon HP cap locked at 30%
    if (stage === 'demon_avatar' && !p.demonAvatarActive) {
      p.demonAvatarActive = true;
      p.baseMaxHpBeforeAvatar = Math.max(p.baseMaxHpBeforeAvatar, p.maxHp);
      p.maxHp = Math.max(30, Math.round(p.baseMaxHpBeforeAvatar * 0.3));
      p.hp = Math.min(p.hp, p.maxHp);
      for (const e of this.enemies) {
        if (e.isBoss && e.state !== 'dead') {
          e.phase = Math.max(e.phase, 2);
        }
      }
      if (!this.meta.story.triggeredTier2Curse) {
        this.meta.story = { ...this.meta.story, triggeredTier2Curse: true };
        saveMetaProgression(this.meta);
      }
      this.recordStat('demonAvatarTriggered', 1);
      if (notify) {
        this.spawnBurst(p.x, p.y, '#e11d48', 26, 125);
        this.addFloatingText(p.x, p.y - 46, '恶魔化身!', '#f43f5e', 13, true);
        this.showBanner('恶魔化身觉醒：生命上限锁为 30%，普攻吸血且范围 +30%，暴击大幅提升！', 3.2);
      }
    } else if (stage !== 'demon_avatar' && p.demonAvatarActive) {
      p.demonAvatarActive = false;
      p.maxHp = p.baseMaxHpBeforeAvatar;
      p.hp = Math.min(p.maxHp, p.hp + 15);
      if (notify) {
        this.addFloatingText(p.x, p.y - 30, '魔化褪去 · 上限恢复', '#38bdf8', 11, true);
      }
    }
  }

  private addCurse(amount: number) {
    if (amount <= 0) return;
    const dmnU2 = this.getAltarLevel('DMN_U2');
    const adjusted = dmnU2 > 0 ? Math.max(1, Math.round(amount * (1 - dmnU2 * 0.15))) : amount;
    const prevTier = this.getCurseTier();
    this.player.curse = Math.min(100, this.player.curse + adjusted);
    // Mechanism: pact_crit_ramp (+2% crit per pact/curse trigger, max 10%)
    if (this.hasMechanism('pact_crit_ramp') && this.player.pactCritBonus < 10) {
      this.player.pactCritBonus = Math.min(10, this.player.pactCritBonus + 2);
      this.addFloatingText(
        this.player.x,
        this.player.y - 44,
        `契约嗜锋 · 暴击率 +2% (${this.player.pactCritBonus}%)`,
        '#fde047',
        9
      );
    }
    this.evaluateCorruptionStage(true);
    const nextTier = this.getCurseTier();
    if (nextTier > prevTier) {
      this.addFloatingText(this.player.x, this.player.y - 34, `腐蚀升至 T${nextTier}!`, '#f43f5e', 11, true);
    }
  }

  private getActiveSynergies(): SynergyDef[] {
    const curseUpgrades = this.player.upgrades.filter(
      (id) => id.startsWith('curse_') || id.startsWith('CRS_')
    ).length;
    return evaluateSynergies(this.player.upgrades, curseUpgrades);
  }

  private getBlessingPowerMult(): number {
    return this.player.upgrades.includes('CRS_06') ? 1.35 : 1.0;
  }

  private getNearbyGearDrop(): LootDrop | null {
    const p = this.player;
    let best: LootDrop | null = null;
    let bestDist = 42;
    for (const d of this.lootDrops) {
      if (d.kind !== 'gear' || !d.gear) continue;
      const dist = Math.hypot(d.x - p.x, d.y - p.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best;
  }

  private collectUnidentifiedGear(drop: LootDrop) {
    const gear = drop.gear;
    if (!gear) return;
    // Cannot equip mid-run (prevents power spiral) — store inside Demon Lockbox for extraction!
    this.player.lockbox.push(gear);
    const rColor = RARITY_META[gear.rarity].color;
    soundEngine.playLootPickup('gear', gear.rarity);
    this.spawnBurst(drop.x, drop.y, rColor, 18, 100);
    this.addFloatingText(this.player.x, this.player.y - 22, `收入收纳箱：${gear.name}`, rColor, 10, true);
    this.recordStat('totalGearLooted', 1);
    this.emitHud();
  }

  private triggerDodgeMechanisms() {
    const p = this.player;
    if (this.hasMechanism('dodge_flame_decoy')) {
      this.delayedShockwaves.push({
        x: p.x,
        y: p.y,
        timer: 0.2,
        radius: 48,
        damage: 14,
        color: '#f97316',
        attackId: this.nextAttackId++,
      });
      for (const e of this.enemies) {
        if (e.state !== 'dead' && Math.hypot(e.x - p.x, e.y - p.y) <= 52 + e.radius) {
          this.applyElementToEnemy(e, 'fire');
        }
      }
      this.spawnBurst(p.x, p.y, '#f97316', 12, 70);
    }
    if (this.hasMechanism('dodge_frost_nova')) {
      this.slashArcs.push({
        x: p.x,
        y: p.y,
        angle: 0,
        radius: 56,
        arcDeg: 360,
        color: '#38bdf8',
        coreColor: '#e0f2fe',
        life: 0.18,
        maxLife: 0.18,
        reverse: false,
        isHeavy: false,
      });
      for (const e of this.enemies) {
        if (e.state !== 'dead' && Math.hypot(e.x - p.x, e.y - p.y) <= 56 + e.radius) {
          this.applyElementToEnemy(e, 'ice');
        }
      }
    }
  }

  private triggerAbyssEchoWave() {
    if (!this.player.upgrades.includes('curse_abyss_echo')) return;
    const p = this.player;
    const radius = 64;
    this.slashArcs.push({
      x: p.x,
      y: p.y,
      angle: 0,
      radius,
      arcDeg: 360,
      color: '#a855f7',
      coreColor: '#f5d0fe',
      life: 0.2,
      maxLife: 0.2,
      reverse: false,
      isHeavy: false,
    });
    const attackId = this.nextAttackId++;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) <= radius + e.radius) {
        this.damageEnemy(e, 20, Math.atan2(e.y - p.y, e.x - p.x), 65, false, false, attackId);
        this.applyElementToEnemy(e, 'shadow');
      }
    }
  }

  private spawnLootDrop(
    kind: 'soul' | 'heal' | 'gear',
    x: number,
    y: number,
    opts?: { amount?: number; gear?: LootGear }
  ) {
    const ang = Math.random() * Math.PI * 2;
    const spd = kind === 'gear' ? 42 + Math.random() * 28 : 28 + Math.random() * 38;
    const rarity = opts?.gear?.rarity ?? (kind === 'heal' ? 'cursed' : 'epic');
    this.lootDrops.push({
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      z: 6,
      vz: kind === 'gear' ? 125 : 85,
      amount: opts?.amount ?? 4,
      rarity,
      gear: opts?.gear,
      bobPhase: Math.random() * Math.PI * 2,
      life: 60,
    });
    if (kind === 'gear' && opts?.gear) {
      soundEngine.playLootDrop(opts.gear.rarity);
    }
  }

  private updateLootDrops(dt: number) {
    const p = this.player;
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const d = this.lootDrops[i];
      d.life -= dt;
      d.bobPhase += dt * 4.5;

      // Vertical bounce arc on drop
      if (d.z > 0 || d.vz > 0) {
        d.z += d.vz * dt;
        d.vz -= 360 * dt;
        if (d.z <= 0) {
          d.z = 0;
          d.vz = Math.abs(d.vz) > 25 ? Math.abs(d.vz) * 0.35 : 0;
        }
      }

      d.vx *= Math.pow(0.04, dt);
      d.vy *= Math.pow(0.04, dt);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      this.constrainToArena({ x: d.x, y: d.y, radius: 8 });
      d.x = Math.max(ARENA_BOUNDS.left + 12, Math.min(ARENA_BOUNDS.right - 12, d.x));
      d.y = Math.max(ARENA_BOUNDS.top + 12, Math.min(ARENA_BOUNDS.bottom - 12, d.y));

      const dx = p.x - d.x;
      const dy = p.y - d.y;
      const dist = Math.hypot(dx, dy);

      if (d.kind === 'soul' || d.kind === 'heal') {
        const magnetRange = this.roomCleared ? 180 : 78;
        if (dist < magnetRange && dist > 1) {
          const pull = this.roomCleared ? 240 : 165;
          d.x += (dx / dist) * pull * dt;
          d.y += (dy / dist) * pull * dt;
        }
        if (dist < 18) {
          if (d.kind === 'soul') {
            const soulGain = Math.max(1, Math.round(d.amount * (1 + this.getAltarLevel('DMN_S4') * 0.1)));
            this.player.soulsEarned += soulGain;
            this.meta.souls += soulGain;
            saveMetaProgression(this.meta);
            soundEngine.playLootPickup('soul');
            this.spawnBurst(d.x, d.y, '#fbbf24', 5, 45);
          } else {
            const heal = d.amount;
            this.healPlayer(heal);
            soundEngine.playLootPickup('heal');
            this.addFloatingText(p.x, p.y - 18, `+${heal} HP`, '#4ade80', 10);
            this.spawnBurst(d.x, d.y, '#4ade80', 8, 55);
          }
          this.lootDrops.splice(i, 1);
          continue;
        }
      } else if (d.kind === 'gear' && d.gear) {
        // Walk close when room is cleared (or press F anytime) to stash into Demon Lockbox
        if (this.roomCleared && dist < 24) {
          this.collectUnidentifiedGear(d);
          this.lootDrops.splice(i, 1);
          continue;
        }
      }

      if (d.life <= 0) {
        this.lootDrops.splice(i, 1);
      }
    }
  }

  // Edge-triggered inputs (separate from held WASD keys)
  public triggerActionInput(action: 'ATTACK' | 'HEAVY' | 'SKILL_E' | 'DODGE' | 'INTERACT') {
    if (this.screen !== 'PLAYING') return;

    if (action === 'INTERACT') {
      this.tryInteractWithRoomFeature();
      return;
    }

    if (this.player.actionState === 'dead') return;

    const mappedStep: AttackStep | 'DODGE' =
      action === 'ATTACK'
        ? this.getNextComboStep()
        : action === 'HEAVY'
          ? 'HEAVY'
          : action === 'SKILL_E'
            ? 'SKILL_E'
            : 'DODGE';

    // Check cooldowns before executing or buffering
    if (mappedStep === 'DODGE' && this.player.dodgeCooldown > 0) return;
    if (mappedStep === 'HEAVY' && this.player.heavyCooldown > 0) return;
    if (mappedStep === 'SKILL_E' && this.player.skillECooldown > 0) return;

    if (this.player.actionState === 'idle') {
      this.executePlayerAction(mappedStep);
      return;
    }

    const p = this.player;
    const progress = p.actionDuration > 0 ? 1 - p.actionTimer / p.actionDuration : 0;

    // Unconditional Dash Cancel: immediately interrupt windup, active, or recovery into dodge i-frames
    if (mappedStep === 'DODGE') {
      const canCancelAttack =
        p.actionState === 'active' || p.actionState === 'recovery' || p.actionState === 'windup';
      if (canCancelAttack) {
        soundEngine.cancelHeavyCharge();
        soundEngine.playDodgeCancel();
        this.spawnBurst(p.x, p.y, '#e2e8f0', 8, 65);
        p.currentAttack = null;
        this.executePlayerAction('DODGE');
        return;
      }
    }

    // Dash-Strike cancel: attacking during the final 40% of dodge launches an empowered L1
    if ((mappedStep === 'L1' || action === 'ATTACK') && p.actionState === 'dodge' && p.actionDuration > 0 && progress >= 0.6) {
      p.isDashStrike = true;
      this.executePlayerAction('L1');
      return;
    }

    // Snappy combo chaining at >=60% recovery (supports 2/3/5-hit weapon combos)
    const comboLen = WEAPON_ATTACKS[p.weapon].combo.length;
    if (
      p.actionState === 'recovery' &&
      p.comboStep >= 1 &&
      p.comboStep < comboLen &&
      (mappedStep === 'L2' || mappedStep === 'L3' || mappedStep === 'L4' || mappedStep === 'L5') &&
      p.actionDuration > 0 &&
      progress >= 0.6
    ) {
      this.executePlayerAction(mappedStep);
      return;
    }

    // 200ms single-input buffer (FIX-01): reserves next combo segment or dodge without cutting current frame prematurely
    if (mappedStep === 'DODGE' || p.actionState !== 'dodge') {
      p.bufferedAction = mappedStep;
      p.bufferTimer = INPUT_BUFFER_WINDOW;
    }
  }

  private canCancelRecovery(): boolean {
    const p = this.player;
    if (p.form === 'demon' && p.pactDebtTimer > 0 && p.actionDuration > 0) {
      const progress = 1 - p.actionTimer / p.actionDuration;
      if (progress < 0.38) {
        return false;
      }
    }
    return true;
  }

  public switchPlayerForm(target?: PowerForm) {
    if (this.screen !== 'PLAYING') return;
    const p = this.player;
    if (p.actionState === 'dead' || p.switchCooldown > 0) return;
    if (p.actionState === 'windup' || p.actionState === 'active' || p.actionState === 'hit') return;
    if (p.actionState === 'recovery' && !this.canCancelRecovery()) return;

    const unlocked = this.meta.unlockedForms;
    if (!unlocked.length) return;

    let nextForm: PowerForm | undefined;
    if (target) {
      if (!unlocked.includes(target)) return;
      nextForm = target;
    } else {
      const idx = unlocked.indexOf(p.form);
      nextForm = unlocked[(idx + 1) % unlocked.length];
    }

    if (!nextForm || nextForm === p.form) return;

    p.form = nextForm;
    p.switchCooldown = 0.65;
    p.actionState = 'idle';
    p.actionTimer = 0;
    p.actionDuration = 0;
    p.currentAttack = null;
    p.bufferedAction = null;
    p.bufferTimer = 0;
    p.comboStep = 0;
    p.comboResetTimer = 0;
    p.isDashStrike = false;
    p.instinctStacks = 0;
    p.instinctTimer = 0;
    p.enhancedReady = false;
    p.oathState = 'waiting';
    p.oathTimer = 0;
    p.vx = 0;
    p.vy = 0;

    const meta = FORM_META[nextForm];
    soundEngine.cancelHeavyCharge();
    soundEngine.playFormSwitch(nextForm);
    this.spawnBurst(p.x, p.y, meta.accentColor, 18, 95);
    this.addFloatingText(p.x, p.y - 22, `切换：${meta.name.split(' · ')[0]}`, meta.accentColor, 10, true);
    if (this.hasMechanism('switch_iron_pulse')) {
      p.ironGuardTimer = Math.max(p.ironGuardTimer, 1.0);
    }
    this.triggerAbyssEchoWave();
    this.emitHud();
  }

  private getEnemyHitMaterial(enemy: EnemyEntity): HitMaterial {
    if (enemy.kind === 'skeleton' || enemy.kind === 'archer' || enemy.kind === 'bomber_bug') return 'bone';
    if (enemy.kind === 'butcher' || enemy.kind === 'iron_shield' || enemy.kind === 'boss_paladin') return 'armor';
    return 'flesh';
  }

  private addDemonGauge(amount: number) {
    const p = this.player;
    if (amount <= 0 || p.demonUltTimer > 0 || p.actionState === 'dead') return;
    const prev = p.demonGauge;
    const mult = (p.upgrades.includes('DMN_01') ? 1.3 : 1.0) * (1 + this.getAltarLevel('DMN_U1') * 0.1);
    p.demonGauge = Math.min(100, p.demonGauge + amount * mult);
    if (prev < 100 && p.demonGauge >= 100) {
      soundEngine.playDemonUltReady();
      this.addFloatingText(p.x, p.y - 34, '魔魂已满 [V] 解放!', '#fb7185', 11, true);
    }
  }

  public triggerDemonUltimate() {
    if (this.screen !== 'PLAYING') return;
    const p = this.player;
    if (p.actionState === 'dead' || p.demonUltTimer > 0 || p.demonGauge < 100) return;

    // Cancel any ongoing windup/recovery/charge cleanly for instant responsive cast
    soundEngine.cancelHeavyCharge();
    p.demonGauge = 0;
    const ultBaseDur = 8.0 + (this.getAltarLevel('DMN_U5') > 0 ? 2.0 : 0);
    p.demonUltDuration = ultBaseDur;
    p.demonUltTimer = ultBaseDur;
    p.demonUltBonusTime = 0;
    p.actionState = 'idle';
    p.actionTimer = 0;
    p.actionDuration = 0;
    p.currentAttack = null;
    p.bufferedAction = null;
    p.bufferTimer = 0;
    p.invulnTimer = Math.max(p.invulnTimer, 0.9);
    p.hitFlash = 0.85;

    // Visual shockwave ring & ground fracture
    this.demonUltRingX = p.x;
    this.demonUltRingY = p.y;
    this.recordStat('totalDemonUlts', 1);
    this.demonUltRingDuration = 0.58;
    this.demonUltRingTimer = this.demonUltRingDuration;

    this.spawnGroundSlamVfx(p.x, p.y, -Math.PI / 2, 1.45, false);
    this.spawnBurst(p.x, p.y, '#e11d48', 36, 175);
    this.spawnBurst(p.x, p.y, '#fde047', 14, 130);
    this.addFloatingText(p.x, p.y - 36, '魔魂解放 · 恶魔降临!', '#fb7185', 13, true);
    this.showBanner('魔魂解放：伤害 +35% · 暴击 +25% · 攻速 +30% · 汲血强化', 2.4);

    // Dramatic hitstop, shake & slight camera zoom pop
    if (this.settings.hitstopEnabled) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.13);
    }
    this.shakeIntensity = Math.max(this.shakeIntensity, 12.5);
    this.camFocusX = p.x;
    this.camFocusY = p.y;
    this.camTargetZoom = this.settings.reduceShake ? 1 : 1.14;
    this.closeupDuration = 0.48;
    this.closeupTimer = 0.48;
    this.closeupCooldown = 1.0;

    if (!this.settings.reduceFlash) {
      this.critFlashes.push({
        x: p.x,
        y: p.y,
        angle: p.facing,
        life: 0.3,
        maxLife: 0.3,
        isBreak: true,
        scale: 1.55,
      });
    }

    soundEngine.playDemonUltCast();

    // Cataclysm AoE blast around player (DMN_01 boosts radius by +35%)
    const floor = DUNGEON_ROOMS[this.roomIndex]?.floor ?? 1;
    const blastDmg = Math.round(
      (68 + floor * 12) * (1 + this.getAltarLevel('DMN_U4') * 0.18 + this.getAltarLevel('DMN_U3') * 0.1)
    );
    const blastRadius = Math.round(128 * (p.upgrades.includes('DMN_01') ? 1.35 : 1.0));
    const ultAttackId = this.nextAttackId++;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist <= blastRadius + e.radius) {
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        e.staggerGauge += 45;
        this.applyElementToEnemy(e, 'fire');
        this.applyBleedToEnemy(e, 2);
        this.damageEnemy(e, blastDmg, ang, 210, true, true, ultAttackId, 'melee');
      }
    }

    this.emitHud();
  }

  private tryInteractWithRoomFeature() {
    // Prefer stashing nearby unidentified demon relic into Lockbox first
    const nearbyGear = this.getNearbyGearDrop();
    if (nearbyGear && nearbyGear.gear) {
      this.collectUnidentifiedGear(nearbyGear);
      const idx = this.lootDrops.indexOf(nearbyGear);
      if (idx >= 0) this.lootDrops.splice(idx, 1);
      return;
    }

    if (this.roomCleared && (this.rewardAltarAvailable || this.rewardChestAvailable)) {
      const altarDist = Math.hypot(this.player.x - (LOGICAL_WIDTH / 2 - 76), this.player.y - 162);
      const chestDist = Math.hypot(this.player.x - (LOGICAL_WIDTH / 2 + 76), this.player.y - 162);
      if (this.rewardAltarAvailable && altarDist < 72 && (!this.rewardChestAvailable || altarDist <= chestDist)) {
        this.claimRewardAltar();
        return;
      }
      if (this.rewardChestAvailable && chestDist < 72) {
        this.claimRewardChest();
        return;
      }
    }

    const def = DUNGEON_ROOMS[this.roomIndex];
    if (def.type === 'altar' && !this.altarUsed) {
      const dist = Math.hypot(this.player.x - LOGICAL_WIDTH / 2, this.player.y - 145);
      if (dist < 165) {
        this.screen = 'POWER_ALTAR';
        this.heldKeys.clear();
        this.emitHud();
      }
      return;
    }
    if (def.type === 'rest' && !this.restUsed) {
      const dist = Math.hypot(this.player.x - LOGICAL_WIDTH / 2, this.player.y - 155);
      if (dist < 135) {
        this.screen = 'REST_SHRINE';
        this.heldKeys.clear();
        this.emitHud();
      }
      return;
    }
    if (this.portalOpen && this.roomIndex < DUNGEON_ROOMS.length - 1) {
      const distPortal = Math.hypot(this.player.x - LOGICAL_WIDTH / 2, this.player.y - ARENA_BOUNDS.top);
      if (distPortal < 65) {
        this.loadRoom(this.roomIndex + 1);
      }
    }
  }

  public claimRewardAltar() {
    if (this.screen !== 'PLAYING' || !this.roomCleared || !this.rewardAltarAvailable) return;
    this.rewardAltarAvailable = false;
    this.spawnBurst(LOGICAL_WIDTH / 2 - 76, 152, '#fde047', 18, 105);
    soundEngine.playOathFulfilled();
    this.openDraftModal();
  }

  public claimRewardChest() {
    if (this.screen !== 'PLAYING' || !this.roomCleared || !this.rewardChestAvailable) return;
    this.rewardChestAvailable = false;
    const bonusSouls = this.player.upgrades.includes('CRS_01') ? 60 : 40;
    this.addCurse(25);
    this.meta.souls += bonusSouls;
    this.player.soulsEarned += bonusSouls;
    saveMetaProgression(this.meta);
    this.spawnBurst(LOGICAL_WIDTH / 2 + 76, 152, '#f43f5e', 20, 118);
    this.addFloatingText(this.player.x, this.player.y - 26, `腐蚀 +25 · 恶魔余烬 +${bonusSouls}`, '#fb7185', 11, true);
    soundEngine.playLootDrop('cursed');
    this.openDraftModal();
  }

  private getNextComboStep(): AttackStep {
    const p = this.player;
    const combo = WEAPON_ATTACKS[p.weapon].combo;
    const chaining = p.actionState !== 'idle' || p.comboResetTimer > 0;
    if (chaining && p.comboStep >= 1 && p.comboStep < combo.length) {
      return combo[p.comboStep].step;
    }
    return combo[0].step;
  }

  private executeScytheWhirlwind() {
    const p = this.player;
    if (this.screen !== 'PLAYING' || p.actionState === 'dead' || p.hp <= 0) return;
    const spinBase = WEAPON_ATTACKS.scythe.chargeSpin;
    if (!spinBase) return;
    soundEngine.cancelHeavyCharge();
    this.sacredJudgmentActiveHit = false;
    this.wolfEnhancedActiveHit = false;
    const spec: AttackSpec = { ...spinBase };
    if (p.upgrades.includes('beh_heavy_break')) {
      spec.radius = Math.round(spec.radius * 1.22);
      spec.recovery += 0.06;
    }
    if (p.upgrades.includes('curse_frenzy_heart')) {
      spec.windup *= 0.82;
      spec.recovery *= 0.82;
    }
    if (p.upgrades.includes('BLD_03') && p.hp < p.maxHp * 0.5) {
      spec.windup *= 0.83;
      spec.recovery *= 0.83;
    }
    if (p.upgrades.includes('BLD_07')) {
      spec.windup *= 0.87;
      spec.recovery *= 0.87;
    }
    if (p.upgrades.includes('CRS_03')) {
      spec.windup *= 0.77;
      spec.recovery *= 0.77;
    }
    if (p.upgrades.includes('BLD_08')) {
      spec.radius = Math.round(spec.radius * 1.25);
    }
    if (p.contractCurse?.key === 'frenzy_pact') {
      const spdScale = p.contractCurse.devoured ? 0.72 : 0.83;
      spec.windup *= spdScale;
      spec.recovery *= spdScale;
    }
    if (p.demonAvatarActive) {
      spec.windup *= 0.88;
      spec.recovery *= 0.88;
      spec.radius = Math.round(spec.radius * 1.3);
    }
    if (p.demonUltTimer > 0) {
      spec.windup *= 0.77;
      spec.recovery *= 0.77;
      spec.radius = Math.round(spec.radius * 1.25);
    }
    if (p.upgrades.includes('BLD_06')) {
      const hpCost = Math.max(1, Math.floor(p.hp * 0.1));
      if (p.hp > hpCost) {
        p.hp -= hpCost;
        this.addFloatingText(p.x, p.y - 24, `-${hpCost} 猩红献祭`, '#ef4444', 9);
      }
      spec.radius = Math.round(spec.radius * 1.5);
    }
    // SHD_07 Death Waltz: releasing charge grants an invulnerable forward dash!
    if (p.upgrades.includes('SHD_07')) {
      p.invulnTimer = Math.max(p.invulnTimer, 0.34);
      spec.lungeSpeed = Math.max(spec.lungeSpeed, 290);
      this.addFloatingText(p.x, p.y - 40, '死神无敌冲刺!', '#c084fc', 10, true);
    }

    p.attackAngle = this.getAimAngle();
    p.facing = p.attackAngle;
    p.currentAttack = spec;
    p.currentAttackId = this.nextAttackId++;
    p.actionState = 'windup';
    p.actionTimer = spec.windup;
    p.actionDuration = spec.windup;
    p.comboStep = 0;
    p.bufferedAction = null;
    this.addFloatingText(p.x, p.y - 28, '旋风收割!', p.demonUltTimer > 0 ? '#fb7185' : '#c084fc', 11, true);

    // Demon Ult Scythe transformation: fire 3 crimson crescent sword-waves outward!
    if (p.demonUltTimer > 0) {
      const baseAng = p.attackAngle;
      for (const offset of [-0.42, 0, 0.42]) {
        const ang = baseAng + offset;
        this.projectiles.push({
          id: this.nextAttackId++,
          x: p.x + Math.cos(ang) * 16,
          y: p.y + Math.sin(ang) * 16,
          vx: Math.cos(ang) * 285,
          vy: Math.sin(ang) * 285,
          radius: 12,
          damage: 28,
          life: 0.72,
          maxLife: 0.72,
          color: '#fb7185',
          fromPlayer: true,
          hitId: this.nextAttackId++,
          sourceName: '赤焰月牙剑气',
        });
      }
    }
  }

  private isNearInteractable(): boolean {
    if (this.roomCleared && this.rewardAltarAvailable) {
      if (Math.hypot(this.player.x - (LOGICAL_WIDTH / 2 - 76), this.player.y - 162) < 72) return true;
    }
    if (this.roomCleared && this.rewardChestAvailable) {
      if (Math.hypot(this.player.x - (LOGICAL_WIDTH / 2 + 76), this.player.y - 162) < 72) return true;
    }
    const def = DUNGEON_ROOMS[this.roomIndex];
    if (def.type === 'altar' && !this.altarUsed) {
      return Math.hypot(this.player.x - LOGICAL_WIDTH / 2, this.player.y - 145) < 85;
    }
    if (def.type === 'rest' && !this.restUsed) {
      return Math.hypot(this.player.x - LOGICAL_WIDTH / 2, this.player.y - 155) < 85;
    }
    if (this.portalOpen && this.roomIndex < DUNGEON_ROOMS.length - 1) {
      return Math.hypot(this.player.x - LOGICAL_WIDTH / 2, this.player.y - ARENA_BOUNDS.top) < 65;
    }
    return false;
  }

  private getAimAngle(): number {
    if (this.padAimAngle !== null) {
      // Soft melee target lock assist within +/-28 deg cone of right-stick aim
      let bestAngle = this.padAimAngle;
      let bestScore = Infinity;
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 125) continue;
        const ang = Math.atan2(dy, dx);
        const diff = Math.abs(angleDiff(ang, this.padAimAngle));
        if (diff <= 0.49) {
          const score = dist * (1 + diff);
          if (score < bestScore) {
            bestScore = score;
            bestAngle = ang;
          }
        }
      }
      return bestAngle;
    }

    if (this.hasMouseMoved) {
      return Math.atan2(this.mouseY - this.player.y, this.mouseX - this.player.x);
    }

    // Soft melee target lock assist when moving with stick/keyboard without mouse aim
    let bestAngle: number | null = null;
    let bestScore = Infinity;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.x - this.player.x;
      const dy = e.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 115) continue;
      const ang = Math.atan2(dy, dx);
      const diff = Math.abs(angleDiff(ang, this.player.facing));
      const score = dist * (1 + 0.35 * diff);
      if (score < bestScore) {
        bestScore = score;
        bestAngle = ang;
      }
    }
    return bestAngle ?? this.player.facing;
  }

  private pollGamepad() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const pad = Array.from(pads).find((gp): gp is Gamepad => Boolean(gp && gp.connected)) ?? null;

    if (!pad) {
      if (this.gamepadConnected) {
        this.gamepadConnected = false;
        this.padMoveX = 0;
        this.padMoveY = 0;
        this.padAimAngle = null;
        this.prevPadButtons = [];
        this.emitHud();
      }
      return;
    }

    if (!this.gamepadConnected) {
      this.gamepadConnected = true;
      this.emitHud();
    }

    // Left stick + D-pad movement
    let lx = pad.axes[0] ?? 0;
    let ly = pad.axes[1] ?? 0;
    const lMag = Math.hypot(lx, ly);
    if (lMag < 0.18) {
      lx = 0;
      ly = 0;
    } else {
      const scaled = Math.min(1, (lMag - 0.18) / 0.82);
      lx = (lx / lMag) * scaled;
      ly = (ly / lMag) * scaled;
    }

    if (pad.buttons[12]?.pressed) ly -= 1;
    if (pad.buttons[13]?.pressed) ly += 1;
    if (pad.buttons[14]?.pressed) lx -= 1;
    if (pad.buttons[15]?.pressed) lx += 1;
    const clampMag = Math.hypot(lx, ly);
    if (clampMag > 1) {
      lx /= clampMag;
      ly /= clampMag;
    }
    this.padMoveX = lx;
    this.padMoveY = ly;

    // Right stick aiming
    const rx = pad.axes[2] ?? 0;
    const ry = pad.axes[3] ?? 0;
    if (Math.hypot(rx, ry) > 0.22) {
      this.padAimAngle = Math.atan2(ry, rx);
      this.hasMouseMoved = false;
    } else {
      this.padAimAngle = null;
    }

    const justPressed = (idx: number) =>
      Boolean(pad.buttons[idx]?.pressed) && !Boolean(this.prevPadButtons[idx]);

    if (justPressed(8)) {
      this.toggleHitboxDebug();
    }

    if (justPressed(9)) {
      if (this.screen === 'TITLE_MENU') {
        this.startNewRun('human');
      } else if (this.screen === 'PLAYING') {
        this.setScreen('PAUSED');
      } else if (this.screen === 'PAUSED') {
        this.setScreen('PLAYING');
      }
    }

    if (this.screen === 'PLAYING') {
      if (justPressed(2)) {
        this.triggerActionInput('ATTACK');
      } else if (justPressed(3) || justPressed(7)) {
        this.triggerActionInput('HEAVY');
      } else if (justPressed(5)) {
        this.triggerActionInput('SKILL_E');
      } else if (justPressed(6)) {
        this.switchPlayerForm();
      } else if (justPressed(1)) {
        this.triggerActionInput('DODGE');
      } else if (justPressed(4)) {
        this.triggerActionInput('INTERACT');
      } else if (justPressed(0)) {
        this.triggerActionInput(this.isNearInteractable() ? 'INTERACT' : 'DODGE');
      } else if (justPressed(10) || justPressed(11)) {
        this.triggerDemonUltimate();
      }
    }

    this.prevPadButtons = pad.buttons.map((b) => Boolean(b?.pressed));
  }

  private executePlayerAction(step: AttackStep | 'DODGE') {
    const p = this.player;

    if (step === 'DODGE') {
      const swiftMeta =
        (1 - this.meta.upgrades.swiftStep * 0.06) *
        (1 - this.getAltarLevel('DIV_A3') * 0.06) *
        (1 - this.getAltarLevel('DMN_S2') * 0.06) *
        (1 - this.getAltarLevel('BST_H2') * 0.06);
      const swiftRelic = p.upgrades.includes('relic_swift_step') ? 0.8 : 1;
      const nightfallMult = p.upgrades.includes('SHD_06') ? 0.5 : 1;
      const echoTax = p.upgrades.includes('curse_abyss_echo') ? 0.1 : 0;
      // DMN_04 Demon Lord Descends: 0 dash cooldown during Demon Ult!
      p.dodgeCooldown =
        p.demonUltTimer > 0 && p.upgrades.includes('DMN_04')
          ? 0
          : (0.58 * swiftMeta * swiftRelic + echoTax) * nightfallMult;

      let dx = this.padMoveX;
      let dy = this.padMoveY;
      if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) dy -= 1;
      if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) dy += 1;
      if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) dx -= 1;
      if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) dx += 1;

      if (Math.hypot(dx, dy) < 0.1) {
        const aim = this.getAimAngle();
        dx = Math.cos(aim);
        dy = Math.sin(aim);
      } else {
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
      }

      p.dodgeDirX = dx;
      p.dodgeDirY = dy;
      p.facing = Math.atan2(dy, dx);
      p.moveAngle = p.facing;
      p.actionState = 'dodge';
      p.actionDuration = 0.22;
      p.actionTimer = 0.22;
      // CRS_05 Thorn Crown removes dodge i-frames (grants 50% DR in damagePlayer instead)
      p.invulnTimer = p.upgrades.includes('CRS_05')
        ? 0
        : 0.24 + (this.getAltarLevel('BST_H5') > 0 ? 0.06 : 0);
      p.dodgeFulfilledThisDash = false;
      p.dodgeShieldGrantedThisDash = false;
      p.armorRendTimer = 1.2;
      p.dashHitEnemyIds = [];
      p.comboStep = 0;
      p.currentAttack = null;
      p.bufferedAction = null;
      p.isDashStrike = false;

      // DMN_S5 暗影分身: dodge primes shadow crit damage bonus (separate from SHD_01)
      if (this.getAltarLevel('DMN_S5') > 0) {
        p.dmnS5CritReady = true;
      }
      // SHD_01 Ghost Step: +30% move speed for 2s & next basic attack +40% crit
      if (p.upgrades.includes('SHD_01')) {
        p.ghostStepTimer = 2.0;
        p.ghostCritReady = true;
      }
      // SHD_04 Phantom Clone: leaves exploding shadow decoy (1s delay, 35 AoE dmg)
      if (p.upgrades.includes('SHD_04')) {
        const cloneDmg = Math.round(35 * this.getBlessingPowerMult());
        this.delayedShockwaves.push({
          x: p.x,
          y: p.y,
          timer: 1.0,
          radius: 54,
          damage: cloneDmg,
          color: '#a855f7',
          attackId: this.nextAttackId++,
        });
        this.addFloatingText(p.x, p.y - 18, '幻影残像', '#c084fc', 9);
      }
      // SHD_06 Nightfall: 1.5s buff firing guaranteed-crit shadow blade waves on basic attacks
      if (p.upgrades.includes('SHD_06')) {
        p.nightfallTimer = 1.5;
        this.addFloatingText(p.x, p.y - 30, '夜幕降临!', '#c084fc', 10, true);
      }
      // DMN_02 Abyssal Embers: dashing during Demon Ult leaves a 2.5s crimson flame pool
      if (p.demonUltTimer > 0 && p.upgrades.includes('DMN_02')) {
        this.flamePools.push({
          x: p.x,
          y: p.y,
          radius: 40,
          life: 2.5,
          maxLife: 2.5,
          damage: Math.round(8 * this.getBlessingPowerMult()),
          tickAccum: 0.45,
        });
      }

      soundEngine.playDodge();
      this.spawnBurst(p.x, p.y, '#cbd5e1', 7, 55);
      this.checkSacredOathDodgeFulfillment(false);
      this.triggerDodgeMechanisms();
      this.triggerAbyssEchoWave();
      return;
    }

    // Attack execution (mutually exclusive with dodge)
    const triggeredDashStrike = step === 'L1' && p.isDashStrike;
    p.isDashStrike = false;
    const activeComboDef = WEAPON_ATTACKS[p.weapon].combo;
    const isBasicCombo = step !== 'HEAVY' && step !== 'SKILL_E';
    const isComboFinisher =
      isBasicCombo && step === activeComboDef[activeComboDef.length - 1].step;
    let spec: AttackSpec;
    if (step === 'HEAVY' || step === 'SKILL_E') {
      spec = { ...FORM_ATTACKS[p.form][step] };
    } else {
      const found = activeComboDef.find((c) => c.step === step) ?? activeComboDef[0];
      spec = { ...found };
    }

    if (triggeredDashStrike) {
      spec.lungeSpeed = Math.round(spec.lungeSpeed * 1.45);
      spec.damage = Math.round(spec.damage * 1.15);
      spec.windup = Math.min(spec.windup, 0.045);
      this.addFloatingText(p.x, p.y - 20, '冲刺斩!', '#e2e8f0', 9);
    }

    // Sacred Oath Judgment Blade replacement (works on any basic combo step for all weapons)
    this.sacredJudgmentActiveHit = false;
    this.wolfEnhancedActiveHit = false;
    if (p.form === 'sacred' && p.oathState === 'judgment' && isBasicCombo) {
      spec = { ...SACRED_JUDGMENT_ATTACK };
      this.sacredJudgmentActiveHit = true;
      p.oathState = 'waiting';
      p.oathTimer = 0;
    }

    // Wolf King Enhanced Finisher (Hunting Instinct 4 stacks — works on L2 scythe, L3 dagger, L5 claws, or HEAVY)
    if (p.form === 'wolf' && p.enhancedReady && (isComboFinisher || step === 'HEAVY')) {
      spec = {
        ...spec,
        name: '强化撕裂 · 狼王双爪',
        radius: Math.max(spec.radius, 60),
        arcDeg: 135,
        damage: spec.damage + 16,
        hitstop: 0.075,
        shake: 7.5,
        isHeavy: true,
      };
      this.wolfEnhancedActiveHit = true;
      p.enhancedReady = false;
      p.instinctStacks = 0;
      p.instinctTimer = 0;
      this.addFloatingText(p.x, p.y - 22, '强化撕裂!', '#f59e0b', 11, true);
    }

    // Behavior Rewrite: Heavy Break (沉重破击)
    if (p.upgrades.includes('beh_heavy_break') && (isComboFinisher || step === 'HEAVY')) {
      spec.radius = Math.round(spec.radius * 1.22);
      spec.recovery += 0.06;
    }

    // Cursed Frenzy Heart (狂乱魔心): faster windup & recovery
    if (p.upgrades.includes('curse_frenzy_heart')) {
      spec.windup *= 0.82;
      spec.recovery *= 0.82;
    }
    // BLD_03 Blood Frenzy: <50% HP -> +20% attack speed
    if (p.upgrades.includes('BLD_03') && p.hp < p.maxHp * 0.5) {
      spec.windup *= 0.83;
      spec.recovery *= 0.83;
    }
    // BLD_07 Blood Claw Frenzy: +15% attack speed
    if (p.upgrades.includes('BLD_07')) {
      spec.windup *= 0.87;
      spec.recovery *= 0.87;
    }
    // CRS_03 Berserker Blood Pact: +30% attack speed
    if (p.upgrades.includes('CRS_03')) {
      spec.windup *= 0.77;
      spec.recovery *= 0.77;
    }
    // BLD_08 Bloodthirsty Reaper: +25% heavy/charge radius
    if (p.upgrades.includes('BLD_08') && (step === 'HEAVY' || spec.isHeavy)) {
      spec.radius = Math.round(spec.radius * 1.25);
    }
    // Contract Curse: frenzy_pact (+20% / +40% attack speed when devoured)
    if (p.contractCurse?.key === 'frenzy_pact') {
      const spdScale = p.contractCurse.devoured ? 0.72 : 0.83;
      spec.windup *= spdScale;
      spec.recovery *= spdScale;
    }
    // Demon Avatar privilege: haste + 30% expanded attack radius
    if (p.demonAvatarActive) {
      spec.windup *= 0.88;
      spec.recovery *= 0.88;
      spec.radius = Math.round(spec.radius * 1.3);
    }
    // Active Demon Transformation Ultimate: +30% attack speed & +28% weapon reach
    if (p.demonUltTimer > 0) {
      spec.windup *= 0.77;
      spec.recovery *= 0.77;
      spec.radius = Math.round(spec.radius * 1.28);
    }

    // BLD_06 Crimson Demon God: skills cost 10% current HP, radius +50%
    if (p.upgrades.includes('BLD_06') && (step === 'HEAVY' || step === 'SKILL_E')) {
      const hpCost = Math.max(1, Math.floor(p.hp * 0.1));
      if (p.hp > hpCost) {
        p.hp -= hpCost;
        this.addFloatingText(p.x, p.y - 24, `-${hpCost} 猩红献祭`, '#ef4444', 9);
      }
      spec.radius = Math.round(spec.radius * 1.5);
    }

    // Blood Pact Relic tradeoff (handled cleanly inside Layer 3 Demon Risk Multiplier)
    if (p.upgrades.includes('beh_blood_pact') && (isComboFinisher || step === 'HEAVY')) {
      if (p.hp > 15) {
        p.hp -= 4;
        this.addFloatingText(p.x, p.y - 16, '-4 血契', '#ef4444', 9);
      }
    }

    const skillCdMult = p.upgrades.includes('CRS_04') ? 0.65 : 1;
    if (step === 'HEAVY') {
      p.heavyCooldown = 2.4 * skillCdMult;
      p.comboStep = 0;
    } else if (step === 'SKILL_E') {
      p.skillECooldown = (p.upgrades.includes('relic_swift_step') ? 2.6 : 3.8) * skillCdMult;
      p.comboStep = 0;
    } else {
      const stepNum = Number(step.slice(1));
      p.comboStep = (Number.isFinite(stepNum) && stepNum >= 1 && stepNum <= 5 ? stepNum : 1) as 1 | 2 | 3 | 4 | 5;
      p.comboResetTimer = 0.68;
    }

    // SHD_08 Thousand Shadow Chain: finishing full basic combo fires a homing shadow blade (0.6x)
    if (isComboFinisher && p.upgrades.includes('SHD_08')) {
      const aim = this.getAimAngle();
      this.projectiles.push({
        id: this.nextAttackId++,
        x: p.x + Math.cos(aim) * 14,
        y: p.y + Math.sin(aim) * 14,
        vx: Math.cos(aim) * 265,
        vy: Math.sin(aim) * 265,
        radius: 8,
        damage: Math.max(8, Math.round(spec.damage * 0.6 * this.getBlessingPowerMult())),
        life: 1.8,
        maxLife: 1.8,
        color: '#c084fc',
        fromPlayer: true,
        hitId: this.nextAttackId++,
        sourceName: '千影暗刃',
        homing: true,
      });
    }

    // SHD_06 Nightfall: basic attacks launch guaranteed-crit shadow wave projectile
    if (p.nightfallTimer > 0 && isBasicCombo) {
      const aim = this.getAimAngle();
      const waveDmg = Math.round(spec.damage * 0.8 * this.getBlessingPowerMult() * 1.5);
      this.projectiles.push({
        id: this.nextAttackId++,
        x: p.x + Math.cos(aim) * 14,
        y: p.y + Math.sin(aim) * 14,
        vx: Math.cos(aim) * 290,
        vy: Math.sin(aim) * 290,
        radius: 9,
        damage: waveDmg,
        life: 0.9,
        maxLife: 0.9,
        color: '#a855f7',
        fromPlayer: true,
        hitId: this.nextAttackId++,
        sourceName: '夜幕暗影剑气',
      });
    }

    // Lock attack direction
    p.attackAngle = this.getAimAngle();
    p.facing = p.attackAngle;
    p.currentAttack = spec;
    p.currentAttackId = this.nextAttackId++;
    p.actionState = 'windup';
    p.actionTimer = spec.windup;
    p.actionDuration = spec.windup;
    p.bufferedAction = null;

    if (step === 'HEAVY') {
      soundEngine.playHeavyCharge(spec.windup, p.form, p.demonUltTimer > 0);
    }

    if (p.form === 'demon' && (isComboFinisher || step === 'HEAVY')) {
      p.pactDebtTimer = spec.windup + spec.active + spec.recovery;
    }
  }

  private checkSacredOathDodgeFulfillment(isRealHitDodge = false) {
    const p = this.player;
    // DIV_A4 圣盾反击: works across all forms on genuine perfect dodges, once per dash and capped
    if (isRealHitDodge && !p.dodgeShieldGrantedThisDash) {
      const divA4Shield = this.getAltarLevel('DIV_A4') * 12;
      if (divA4Shield > 0) {
        p.dodgeShieldGrantedThisDash = true;
        const shieldCap = Math.max(p.shield, Math.round(p.maxHp * 0.6));
        const added = Math.max(0, Math.min(shieldCap, p.shield + divA4Shield) - p.shield);
        if (added > 0) {
          p.shield += added;
          p.shieldTimer = Math.max(p.shieldTimer, 10);
          this.addFloatingText(p.x, p.y - 38, `圣盾 +${added}`, '#D8B86B', 9);
        }
      }
    }

    if (p.form !== 'sacred' || p.dodgeFulfilledThisDash) return;
    let fulfilled = isRealHitDodge;
    if (!fulfilled) {
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        if (e.state === 'windup' || e.state === 'attack') {
          const dist = Math.hypot(e.x - p.x, e.y - p.y);
          if (dist < 145) {
            fulfilled = true;
            break;
          }
        }
      }
    }
    if (fulfilled) {
      p.dodgeFulfilledThisDash = true;
      p.oathState = 'judgment';
      const bonusWin =
        (p.upgrades.includes('beh_oath_echo') ? 3.6 : SACRED_JUDGMENT_WINDOW) +
        this.getAltarLevel('DIV_J3') * 0.5;
      p.oathTimer = bonusWin;
      const divO3Heal = this.getAltarLevel('DIV_O3') * 4;
      if (divO3Heal > 0) {
        this.healPlayer(divO3Heal);
        this.addFloatingText(p.x, p.y - 50, `誓约回血 +${divO3Heal}`, '#fde047', 9);
      }
      soundEngine.playOathFulfilled();
      this.spawnBurst(p.x, p.y, '#D8B86B', 16, 85);
      this.addFloatingText(p.x, p.y - 24, '誓约履行 · 审判就绪', '#fde047', 11, true);
    }
  }

  public step(rawDt: number) {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;
    this.pollGamepad();

    // Update torches & ambient embers even in title menu
    if (this.screen === 'TITLE_MENU') {
      this.player.animTime += dt;
      this.updateParticles(dt);
      if (Math.random() < 0.25) {
        const t = this.torches[Math.floor(Math.random() * this.torches.length)];
        if (t) {
          this.particles.push({
            x: t.x + (Math.random() - 0.5) * 6,
            y: t.y - 2,
            vx: (Math.random() - 0.5) * 14,
            vy: -18 - Math.random() * 20,
            size: 2,
            color: Math.random() < 0.5 ? '#f97316' : '#fbbf24',
            alpha: 0.85,
            life: 0.65,
            maxLife: 0.65,
          });
        }
      }
      return;
    }

    if (this.screen !== 'PLAYING') {
      return;
    }

    // Room entry warm-up grace buffer (e.g. Room 1 2.6s breather)
    if (this.roomGraceTimer > 0) {
      this.roomGraceTimer = Math.max(0, this.roomGraceTimer - dt);
    }

    // Banner decay
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
      }
    }

    // Achievement / bestiary toast queue & decay (2.5s non-blocking banner)
    if (this.achievementToastTimer > 0) {
      this.achievementToastTimer -= dt;
      if (this.achievementToastTimer <= 0) {
        const next = this.achievementToastQueue.shift() ?? null;
        this.achievementToast = next;
        this.achievementToastTimer = next ? 2.5 : 0;
        if (next) soundEngine.playOathFulfilled();
        this.emitHud();
      }
    }

    // Cooldown & Camera Close-up / Directional Shake evaluation
    if (this.closeupCooldown > 0) {
      this.closeupCooldown = Math.max(0, this.closeupCooldown - dt);
    }

    // Tiered hitstop freeze with micro-jitter clock & smooth ease-out time-dilation tail
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.hitstopClock += dt;
      this.updateCameraAndShake(dt, true);
      this.updateParticles(dt * 0.16);
      return;
    }

    let simDt = dt;
    if (this.hitstopTailTimer > 0 && this.hitstopTailDuration > 0) {
      this.hitstopTailTimer = Math.max(0, this.hitstopTailTimer - dt);
      const elapsedTail = 1 - this.hitstopTailTimer / this.hitstopTailDuration;
      const easeOut = 0.28 + 0.72 * elapsedTail * elapsedTail;
      simDt = dt * easeOut;
      if (this.hitstopTailTimer <= 0) {
        this.hitstopTailDuration = 0;
      }
    }

    this.updateCameraAndShake(dt, false);

    this.updatePlayer(simDt);
    this.updateDelayedShockwaves(simDt);
    this.updateEnemies(simDt);
    this.updateProjectiles(simDt);
    this.updateParticles(simDt);
    this.updateFloatingTexts(simDt);
    this.updateSlashArcs(simDt);
    this.updateLootDrops(simDt);
    this.checkRoomClearAndPortals(simDt);

    // Sync HUD at ~20Hz so React state never bottlenecks the 60fps canvas loop
    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.05) {
      this.hudSyncAccumulator = 0;
      this.emitHud();
    }
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    p.animTime += dt;

    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt * 5);
    if (p.hitJitterTimer && p.hitJitterTimer > 0) {
      p.hitJitterTimer = Math.max(0, p.hitJitterTimer - dt);
    }
    if (p.recoilSkidTimer && p.recoilSkidTimer > 0) {
      p.recoilSkidTimer = Math.max(0, p.recoilSkidTimer - dt);
      const rSpd = Math.hypot(p.recoilVx ?? 0, p.recoilVy ?? 0);
      if (rSpd > 48 && Math.random() < dt * 28) {
        const isCrypt = DUNGEON_ROOMS[this.roomIndex]?.theme === 'crypt';
        const life = 0.26 + Math.random() * 0.14;
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 8,
          y: p.y + p.radius * 0.45 + (Math.random() - 0.5) * 4,
          vx: -(p.recoilVx ?? 0) * 0.12 + (Math.random() - 0.5) * 18,
          vy: -(p.recoilVy ?? 0) * 0.12 + (Math.random() - 0.5) * 10,
          size: 3.4 + Math.random() * 3.0,
          growRate: 15,
          color: isCrypt ? '#8a82a2' : '#baa991',
          alpha: 0.36,
          life,
          maxLife: life,
          kind: 'dust',
        });
      }
      if (rSpd > 95 && Math.random() < dt * 16) {
        const dir = Math.atan2(-(p.recoilVy ?? 0), -(p.recoilVx ?? 0)) + (Math.random() - 0.5) * 0.8;
        const life = 0.14 + Math.random() * 0.1;
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 6,
          y: p.y + p.radius * 0.5,
          vx: Math.cos(dir) * (45 + Math.random() * 65),
          vy: Math.sin(dir) * (32 + Math.random() * 48),
          z: 1.5,
          vz: 38 + Math.random() * 45,
          gravity: 420,
          size: 1.6 + Math.random() * 1.1,
          color: Math.random() < 0.5 ? '#fde047' : '#fb923c',
          alpha: 1,
          life,
          maxLife: life,
          kind: 'spark_streak',
        });
      }
    }
    if (p.dodgeCooldown > 0) p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
    if (p.armorRendTimer > 0) p.armorRendTimer = Math.max(0, p.armorRendTimer - dt);
    if (p.heavyCooldown > 0) p.heavyCooldown = Math.max(0, p.heavyCooldown - dt);
    if (p.skillECooldown > 0) p.skillECooldown = Math.max(0, p.skillECooldown - dt);
    if (p.switchCooldown > 0) p.switchCooldown = Math.max(0, p.switchCooldown - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.ironGuardTimer > 0) p.ironGuardTimer = Math.max(0, p.ironGuardTimer - dt);
    if (p.pactDebtTimer > 0) p.pactDebtTimer = Math.max(0, p.pactDebtTimer - dt);
    if (p.comboResetTimer > 0 && p.actionState === 'idle') {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) p.comboStep = 0;
    }

    // Input buffer decay
    if (p.bufferTimer > 0) {
      p.bufferTimer -= dt;
      if (p.bufferTimer <= 0) {
        p.bufferedAction = null;
      }
    }

    // Wolf Instinct decay
    if (p.form === 'wolf' && p.instinctStacks > 0 && !p.enhancedReady) {
      p.instinctTimer -= dt;
      if (p.instinctTimer <= 0) {
        p.instinctStacks = 0;
        p.instinctTimer = 0;
      }
    }

    // Sacred Oath window decay
    if (p.form === 'sacred' && p.oathState === 'judgment') {
      p.oathTimer -= dt;
      if (p.oathTimer <= 0) {
        p.oathState = 'waiting';
        p.oathTimer = 0;
      }
    }

    // Shield, Ghost Step, Nightfall & CRS_03 HP drain timers
    if (p.shieldTimer > 0) {
      p.shieldTimer -= dt;
      if (p.shieldTimer <= 0) {
        p.shield = 0;
        p.shieldTimer = 0;
      }
    }
    if (p.ghostStepTimer > 0) p.ghostStepTimer = Math.max(0, p.ghostStepTimer - dt);
    if (p.nightfallTimer > 0) p.nightfallTimer = Math.max(0, p.nightfallTimer - dt);
    if (this.demonUltRingTimer > 0) {
      this.demonUltRingTimer = Math.max(0, this.demonUltRingTimer - dt);
    }
    if (p.demonUltTimer > 0) {
      p.demonUltTimer = Math.max(0, p.demonUltTimer - dt);
      // Rising demonic ember aura while transformed
      if (Math.random() < 0.45) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 26,
          y: p.y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 24,
          vy: -36 - Math.random() * 44,
          size: 1.6 + Math.random() * 2.2,
          color: Math.random() < 0.3 ? '#fde047' : '#f43f5e',
          alpha: 0.9,
          life: 0.38 + Math.random() * 0.25,
          maxLife: 0.63,
          kind: 'glow',
        });
      }
      if (p.demonUltTimer <= 0) {
        soundEngine.playDemonUltEnd();
        this.addFloatingText(p.x, p.y - 26, '魔魂归寂', '#a8a29e', 10);
        if (this.getAltarLevel('DMN_U5') > 0) {
          p.demonGauge = Math.min(100, p.demonGauge + 15);
          this.addFloatingText(p.x, p.y - 52, '魔王真身 · 返还15魔魂', '#fbbf24', 9);
        }
        // DMN_04 Demon Lord Descends tradeoff: +15 Corruption when Demon Ult ends
        if (p.upgrades.includes('DMN_04')) {
          this.addCurse(15);
          this.addFloatingText(p.x, p.y - 40, '魔王余毒 · 腐蚀 +15', '#f43f5e', 10, true);
        }
      }
    } else if (!this.roomCleared && p.actionState !== 'dead' && p.curse >= 31) {
      // Passive Corruption trickle charges the ultimate steadily
      this.addDemonGauge((p.demonAvatarActive ? 3.0 : 1.5) * dt);
    }
    // Dark crimson flame aura embers while Demon Avatar (Corruption >= 71) is active
    if (p.demonAvatarActive && p.actionState !== 'dead' && p.demonUltTimer <= 0 && Math.random() < 0.35) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 24,
        y: p.y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 18,
        vy: -30 - Math.random() * 34,
        size: 1.5 + Math.random() * 1.8,
        color: Math.random() < 0.3 ? '#9f1239' : '#e11d48',
        alpha: 0.82,
        life: 0.34 + Math.random() * 0.22,
        maxLife: 0.56,
        kind: 'glow',
      });
    }

    // Scythe hold-to-charge 360° whirlwind (0.4s normal, 0.2s during Demon Ult)
    if (p.weapon === 'scythe' && this.attackHeld && p.actionState !== 'dead' && p.actionState !== 'dodge') {
      const threshold = p.demonUltTimer > 0 ? 0.2 : 0.4;
      p.scytheCharging = true;
      p.scytheChargeTime = Math.min(threshold, p.scytheChargeTime + dt);
      if (p.scytheChargeTime >= threshold && (p.actionState === 'idle' || p.actionState === 'recovery')) {
        p.scytheCharging = false;
        p.scytheChargeTime = 0;
        this.executeScytheWhirlwind();
      }
    } else if (!this.attackHeld && p.scytheCharging) {
      p.scytheCharging = false;
      p.scytheChargeTime = 0;
    }

    // Afterimages fade
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 3.8;
      if (p.afterimages[i].alpha <= 0) {
        p.afterimages.splice(i, 1);
      }
    }

    // State machine
    if (p.actionState === 'idle') {
      let mx = this.padMoveX;
      let my = this.padMoveY;
      if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) my -= 1;
      if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) my += 1;
      if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) mx -= 1;
      if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) mx += 1;

      const frenzyMoveMult =
        p.contractCurse?.key === 'frenzy_pact' ? (p.contractCurse.devoured ? 1.4 : 1.2) : 1;
      const ghostMoveMult = p.ghostStepTimer > 0 ? 1.3 : 1;
      const ultMoveMult = p.demonUltTimer > 0 ? 1.22 : 1;
      const skillMoveMult =
        1 +
        this.getAltarLevel('DIV_O2') * 0.05 +
        this.getAltarLevel('DMN_S3') * 0.06 +
        this.getAltarLevel('BST_H1') * 0.04 +
        (p.form === 'wolf' && this.getAltarLevel('BST_H5') > 0 ? 0.1 : 0);
      const baseSpeed =
        (p.form === 'wolf' ? 142 : p.form === 'demon' ? 124 : 132) *
        frenzyMoveMult *
        ghostMoveMult *
        ultMoveMult *
        skillMoveMult;
      const moveLen = Math.hypot(mx, my);
      if (moveLen > 0.05) {
        const clamped = Math.min(1, moveLen);
        mx = (mx / moveLen) * clamped;
        my = (my / moveLen) * clamped;
        p.vx = mx * baseSpeed;
        p.vy = my * baseSpeed;
        p.moveAngle = Math.atan2(my, mx);
        p.walkCycle += dt * 10 * clamped; // Even 10 FPS cadence (exact 6 ticks per frame at 60Hz)
        if (!this.hasMouseMoved && this.padAimAngle === null) {
          p.facing = p.moveAngle;
        }
      } else {
        p.vx = 0;
        p.vy = 0;
      }

      if (this.padAimAngle !== null) {
        p.facing = this.padAimAngle;
      } else if (this.hasMouseMoved) {
        p.facing = Math.atan2(this.mouseY - p.y, this.mouseX - p.x);
      }
    } else if (p.actionState === 'dodge') {
      const dodgeSpeed = 315; // Fixed baseline across forms (GDD 4.4)
      p.vx = p.dodgeDirX * dodgeSpeed;
      p.vy = p.dodgeDirY * dodgeSpeed;
      if (Math.random() < 0.7) {
        p.afterimages.push({ x: p.x, y: p.y, alpha: 0.45, form: p.form, facing: p.moveAngle, isDodge: true });
      }
      // CRS_05 Thorn Crown: dashing through enemies cuts 15% of their current HP
      if (p.upgrades.includes('CRS_05')) {
        for (const e of this.enemies) {
          if (e.state === 'dead' || p.dashHitEnemyIds.includes(e.id)) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= p.radius + e.radius + 8) {
            p.dashHitEnemyIds.push(e.id);
            const cut = Math.max(1, Math.round(e.hp * 0.15));
            this.damageEnemy(e, cut, p.moveAngle, 30, false, false);
            p.skillECooldown = Math.max(0, p.skillECooldown - 0.5);
            this.addFloatingText(e.x, e.y - 26, `荆棘 -${cut}`, '#fb7185', 9);
          }
        }
      }
      this.checkSacredOathDodgeFulfillment();

      p.actionTimer -= dt;
      if (p.actionTimer <= 0) {
        p.actionState = 'idle';
        p.vx = 0;
        p.vy = 0;
        if (p.bufferedAction) {
          const next = p.bufferedAction;
          p.bufferedAction = null;
          this.executePlayerAction(next);
        }
      }
    } else if (p.actionState === 'windup' && p.currentAttack) {
      p.vx = 0;
      p.vy = 0;
      p.actionTimer -= dt;
      if (p.actionTimer <= 0) {
        const atk = p.currentAttack;
        p.actionState = 'active';
        p.actionTimer = atk.active;
        p.actionDuration = atk.active;
        p.vx = Math.cos(p.attackAngle) * atk.lungeSpeed;
        p.vy = Math.sin(p.attackAngle) * atk.lungeSpeed;
        soundEngine.playSwing(Boolean(atk.isHeavy), p.form, atk.step, p.demonUltTimer > 0, p.weapon);
        this.spawnSlashVisual(atk);
        this.evaluatePlayerAttackHits(atk);
      }
    } else if (p.actionState === 'active' && p.currentAttack) {
      p.vx *= Math.pow(0.05, dt);
      p.vy *= Math.pow(0.05, dt);
      this.evaluatePlayerAttackHits(p.currentAttack);
      p.actionTimer -= dt;
      if (p.actionTimer <= 0) {
        p.actionState = 'recovery';
        p.actionTimer = p.currentAttack.recovery;
        p.actionDuration = p.currentAttack.recovery;
      }
    } else if (p.actionState === 'recovery') {
      p.vx *= Math.pow(0.02, dt);
      p.vy *= Math.pow(0.02, dt);
      p.actionTimer -= dt;
      if (p.actionTimer <= 0) {
        p.actionState = 'idle';
        p.currentAttack = null;
        if (p.bufferedAction) {
          const next = p.bufferedAction;
          p.bufferedAction = null;
          this.executePlayerAction(next);
        }
      }
    } else if (p.actionState === 'hit') {
      p.vx *= Math.pow(0.04, dt);
      p.vy *= Math.pow(0.04, dt);
      p.actionTimer -= dt;
      if (p.actionTimer <= 0) {
        p.actionState = 'idle';
      }
    } else if (p.actionState === 'dead') {
      p.vx *= Math.pow(0.02, dt);
      p.vy *= Math.pow(0.02, dt);
      p.actionTimer = Math.max(0, p.actionTimer - dt);
      if (p.actionTimer <= 0 && this.screen === 'PLAYING') {
        const defeatBase = this.roomIndex * 8;
        if (defeatBase > 0) {
          this.awardOriginResources(defeatBase, this.player.form);
          saveMetaProgression(this.meta);
        }
        this.resetCameraEffects();
        this.finalizeLockboxExtraction(false);
        this.screen = 'GAME_OVER';
        this.heldKeys.clear();
        this.emitHud();
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.recoilVx || p.recoilVy) {
      p.x += (p.recoilVx ?? 0) * dt;
      p.y += (p.recoilVy ?? 0) * dt;
      const damp = Math.pow(0.018, dt);
      p.recoilVx = (p.recoilVx ?? 0) * damp;
      p.recoilVy = (p.recoilVy ?? 0) * damp;
      if (Math.hypot(p.recoilVx, p.recoilVy) < 3) {
        p.recoilVx = 0;
        p.recoilVy = 0;
      }
    }
    this.constrainToArena(p);
  }

  private spawnSlashVisual(atk: AttackSpec) {
    const p = this.player;
    let color = '#cbd5e1';
    let coreColor = '#f8fafc';
    if (p.form === 'wolf') {
      color = atk.isHeavy ? '#f59e0b' : '#fb923c';
      coreColor = '#fef3c7';
    } else if (p.form === 'sacred') {
      color = atk.isThrust ? '#fde047' : '#facc15';
      coreColor = '#fefce8';
    } else if (p.form === 'demon') {
      color = '#ef4444';
      coreColor = '#fecaca';
    }

    if (p.primaryElement) {
      color = ELEMENT_INFO[p.primaryElement].color;
    }

    let style: 'default' | 'claw_cross' | 'scythe_moon' = 'default';
    if (p.weapon === 'claws') {
      style = 'claw_cross';
      color = p.demonUltTimer > 0 ? '#fb7185' : '#f43f5e';
      coreColor = p.demonUltTimer > 0 ? '#fef08a' : '#ffe4e6';
    } else if (p.weapon === 'scythe') {
      style = 'scythe_moon';
      color = p.demonUltTimer > 0 ? '#e11d48' : '#a855f7';
      coreColor = p.demonUltTimer > 0 ? '#fef08a' : '#f3e8ff';
    } else if (p.demonUltTimer > 0) {
      color = atk.isHeavy ? '#be123c' : '#e11d48';
      coreColor = '#fef08a';
    }

    const subtleGlow =
      p.weapon === 'dagger' &&
      p.form === 'human' &&
      !atk.isHeavy &&
      !atk.isThrust &&
      !p.primaryElement &&
      p.demonUltTimer <= 0;

    this.slashArcs.push({
      x: p.x,
      y: p.y,
      angle: p.attackAngle,
      radius: atk.radius,
      arcDeg: atk.arcDeg,
      color,
      coreColor,
      life: atk.isHeavy ? 0.24 : p.weapon === 'claws' ? 0.12 : 0.16,
      maxLife: atk.isHeavy ? 0.24 : p.weapon === 'claws' ? 0.12 : 0.16,
      reverse: atk.step === 'L2' || atk.step === 'L4',
      isHeavy: Boolean(atk.isHeavy),
      isThrust: Boolean(atk.isThrust),
      subtleGlow,
      style,
    });
  }

  private evaluatePlayerAttackHits(atk: AttackSpec) {
    const p = this.player;
    const halfArc = ((atk.arcDeg * Math.PI) / 180) / 2;
    let hitAny = false;
    let hitEliteOrBoss = false;
    for (const enemy of this.enemies) {
      if (enemy.state === 'dead') continue;
      // Independent attack window ID check: never hit the same target twice in one swing (GDD 4.2)
      if (enemy.lastHitAttackIds.includes(p.currentAttackId)) continue;

      const dx = enemy.x - p.x;
      const dy = enemy.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > atk.radius + enemy.radius) continue;

      const angToEnemy = Math.atan2(dy, dx);
      if (Math.abs(angleDiff(angToEnemy, p.attackAngle)) > halfArc && dist > enemy.radius + 8) {
        continue;
      }

      enemy.lastHitAttackIds.push(p.currentAttackId);
      if (enemy.lastHitAttackIds.length > 10) {
        enemy.lastHitAttackIds.shift();
      }
      hitAny = true;
      if (enemy.isElite || enemy.isBoss) hitEliteOrBoss = true;
      this.applyPlayerHitToEnemy(enemy, atk, angToEnemy);
    }

    if (hitAny) {
      const isBig = Boolean(atk.isHeavy || atk.step === 'L3');
      if (hitEliteOrBoss) {
        this.triggerHitstop(isBig ? 0.092 : 0.058, isBig ? 0.08 : 0.052);
      } else {
        this.triggerHitstop(isBig ? 0.072 : 0.042, isBig ? 0.055 : 0);
      }
      this.triggerTimedShake(
        hitEliteOrBoss ? (isBig ? 12 : 6.2) : isBig ? 10 : 4,
        hitEliteOrBoss ? (isBig ? 0.17 : 0.1) : isBig ? 0.15 : 0.08
      );

      if (p.upgrades.includes('relic_iron_ring') && atk.isHeavy) {
        p.ironGuardTimer = 1.8;
      }
    }
  }

  private applyPlayerHitToEnemy(enemy: EnemyEntity, atk: AttackSpec, hitAngle: number) {
    const p = this.player;
    const curseTier = this.getCurseTier();
    const synergies = this.getActiveSynergies();

    // STRICT FOUR-MULTIPLIER ISOLATION MODEL:
    // finalDamage = Step1(Base Panel) × Step2(1 + Outer Add) × Step3(1 + Inner Blessing Bonus) × Step4(Independent: Target Vuln × Curse × Crit)

    // 1. Base Panel
    const step1Base =
      atk.damage +
      this.getLoadoutFlatAtk() +
      (p.form === 'wolf' && p.upgrades.includes('beh_instinct_grace') && atk.name.includes('强化撕裂') ? 12 : 0);

    // 2. Outer Meta Additive Bucket (Camp forge + equipped gear rolled additive stats)
    let gearAtkAdd = 0;
    let gearCritRateAdd = 0;
    for (const g of this.getLoadoutItems()) {
      const bounds = getEffectiveBaseRollBounds(g);
      if (bounds.type === 'atk_add') {
        gearAtkAdd += bounds.current / 100;
      } else if (bounds.type === 'crit_rate_add') {
        gearCritRateAdd += bounds.current / 100;
      }
    }
    const outerAtkAdd =
      this.meta.upgrades.keenEdge * 0.04 +
      this.getAltarLevel('DIV_J1') * 0.03 +
      this.getAltarLevel('DMN_W1') * 0.04 +
      this.getAltarLevel('BST_C1') * 0.03 +
      gearAtkAdd;
    const outerCritRateAdd =
      (p.pactCritBonus > 0 ? p.pactCritBonus / 100 : 0) +
      this.getAltarLevel('DIV_J4') * 0.04 +
      this.getAltarLevel('DMN_W4') * 0.04 +
      this.getAltarLevel('BST_H4') * 0.04 +
      (this.sacredJudgmentActiveHit && this.getAltarLevel('DIV_O5') > 0 ? 0.15 : 0) +
      gearCritRateAdd;
    const step2Outer = step1Base * (1 + outerAtkAdd);

    const blessingMult = this.getBlessingPowerMult();
    const diffFromEnemyFacing = Math.abs(angleDiff(hitAngle, enemy.facing));
    const isFlankOrBack = diffFromEnemyFacing < Math.PI * 0.45;

    // 3. Inner Blessing Additive Damage Bucket
    let innerDmgBonus = 0;
    if (enemy.elements.shadow > 0) {
      innerDmgBonus += 0.2;
    }
    if (p.upgrades.includes('beh_flank_hunt') && isFlankOrBack) {
      innerDmgBonus += 0.32;
    }
    if (isFlankOrBack) {
      innerDmgBonus += this.getAltarLevel('BST_H3') * 0.1;
    }
    if (p.form === 'wolf') {
      innerDmgBonus += this.getAltarLevel('BST_C2') * 0.1;
    }
    if (this.sacredJudgmentActiveHit) {
      innerDmgBonus += this.getAltarLevel('DIV_J4') * 0.12;
      if (this.getAltarLevel('DIV_O5') > 0) innerDmgBonus += 0.2;
    }
    if (this.wolfEnhancedActiveHit && this.getAltarLevel('BST_C5') > 0) {
      innerDmgBonus += 0.25;
    }
    if (p.upgrades.includes('BLD_03') && p.hp < p.maxHp * 0.5) {
      innerDmgBonus += 0.15 * blessingMult;
    }
    const step3Inner = step2Outer * (1 + innerDmgBonus);

    let innerCritRate = 0;
    let innerCritDmg =
      this.getAltarLevel('DIV_J2') * 0.12 +
      this.getAltarLevel('DMN_W4') * 0.1 +
      this.getAltarLevel('BST_C4') * 0.12;
    if (p.ghostCritReady || p.ghostCritAttackId === p.currentAttackId) {
      if (p.ghostCritReady) {
        p.ghostCritReady = false;
        p.ghostCritAttackId = p.currentAttackId;
      }
      if (p.upgrades.includes('SHD_01')) {
        innerCritRate += 0.4 * blessingMult;
      }
    }
    if (p.dmnS5CritReady || p.dmnS5CritAttackId === p.currentAttackId) {
      if (p.dmnS5CritReady) {
        p.dmnS5CritReady = false;
        p.dmnS5CritAttackId = p.currentAttackId;
      }
      if (this.getAltarLevel('DMN_S5') > 0) {
        innerCritDmg += 0.3;
      }
    }
    if (p.upgrades.includes('SHD_02') && isFlankOrBack) {
      innerCritDmg += 0.5 * blessingMult;
    }

    // 4. Independent Multipliers (Target Vulnerability × Curse Leverage × Crit)
    let independentMult = 1.0;

    if (this.sacredJudgmentActiveHit && this.getAltarLevel('DIV_J5') > 0) {
      independentMult *= 1.25;
      this.spawnBurst(enemy.x, enemy.y, '#D8B86B', 14, 120);
    }

    // SHD_03 Shadow Venom target vulnerability (independent multiplier)
    if (enemy.elements.shadowVulnTimer > 0) {
      independentMult *= 1 + 0.15 * blessingMult;
    }

    // Demon Pact / Pollution Risk Leverage
    let demonRiskBonus = curseTier * 0.1;
    if (p.upgrades.includes('curse_glass_edge')) demonRiskBonus += 0.22;
    if (p.upgrades.includes('beh_blood_pact') && atk.isHeavy) demonRiskBonus += 0.3;
    if (p.contractCurse?.key === 'blood_pact') {
      demonRiskBonus += p.contractCurse.devoured ? 0.36 : 0.18;
    }
    if (p.demonAvatarActive) demonRiskBonus += 0.18;
    independentMult *= 1 + demonRiskBonus;

    // CRS_02 Glass Cannon (independent final damage multiplier)
    if (p.upgrades.includes('CRS_02')) {
      independentMult *= 1.45;
    }
    // Active Demon Transformation Ultimate (+35% final damage, +DMN_U3)
    if (p.demonUltTimer > 0) {
      independentMult *= 1.35 * (1 + this.getAltarLevel('DMN_U3') * 0.1);
    }

    // Unified clamped crit rate (base 5% + outer + inner + curse)
    let curseCritRate = 0;
    let curseCritDmg = 0;
    if (p.upgrades.includes('CRS_03')) {
      curseCritRate += 0.35;
      curseCritDmg += 0.8;
    }
    if (p.contractCurse?.key === 'greed_pact') {
      curseCritRate += p.contractCurse.devoured ? 0.5 : 0.25;
    }
    if (p.demonAvatarActive) {
      curseCritRate += 0.2;
      curseCritDmg += 0.3;
    }
    if (p.demonUltTimer > 0) {
      curseCritRate += 0.25;
      curseCritDmg += 0.4;
    }
    if (p.upgrades.includes('CRS_04')) curseCritDmg += 1.0;
    if (p.upgrades.includes('curse_glass_edge')) curseCritDmg += 0.4;

    // Directional shield check for Iron Shield Knight (front 120° blocks 75%, rear 120° triggers backstab crit!)
    const hitFromEnemyAngle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
    const shieldDiff = Math.abs(angleDiff(hitFromEnemyAngle, enemy.facing));
    const isShieldBlocked = enemy.kind === 'iron_shield' && shieldDiff <= Math.PI / 3;
    const isShieldBackstab = enemy.kind === 'iron_shield' && shieldDiff >= (2 * Math.PI) / 3;
    const isArmorRendActive = p.upgrades.includes('relic_armor_rend') && p.armorRendTimer > 0 && p.comboStep <= 1;

    const forceCrit =
      !isShieldBlocked &&
      (isShieldBackstab ||
        (p.upgrades.includes('beh_flank_hunt') && isFlankOrBack) ||
        isArmorRendActive ||
        (p.form === 'wolf' && p.upgrades.includes('beh_instinct_grace') && atk.name.includes('强化撕裂')));

    const finalCritRate = isShieldBlocked
      ? 0
      : Math.max(0, Math.min(1, 0.05 + outerCritRateAdd + innerCritRate + curseCritRate));
    const isCrit = !isShieldBlocked && (forceCrit || Math.random() <= finalCritRate);

    if (isShieldBlocked) {
      independentMult *= 0.25;
      soundEngine.playShieldClang();
      this.spawnBurst(enemy.x + Math.cos(enemy.facing) * 12, enemy.y + Math.sin(enemy.facing) * 8, '#cbd5e1', 9, 95);
      this.addFloatingText(enemy.x, enemy.y - enemy.radius - 16, '格挡', '#CBD5E1', 10, false);
    } else if (isCrit) {
      let finalCritDmg = 1.5 + innerCritDmg + curseCritDmg;
      if (isShieldBackstab) {
        this.addFloatingText(enemy.x, enemy.y - enemy.radius - 18, '背刺!', '#fde047', 11, true);
        this.recordStat('totalShieldBackstabs', 1);
      }
      if (isArmorRendActive) {
        finalCritDmg += 0.2;
      }
      if (synergies.some((s) => s.id === 'syn_dual_edge')) finalCritDmg += 0.2;
      if (
        synergies.some((s) => s.id === 'syn_shadow_exec') &&
        enemy.elements.shadow > 0 &&
        enemy.hp / enemy.maxHp < 0.35
      ) {
        finalCritDmg += 0.3;
      }
      independentMult *= finalCritDmg;
    } else if (p.upgrades.includes('CRS_04')) {
      // CRS_04 Blind Rage new tradeoff: non-crit hits deal 25% less damage
      independentMult *= 0.75;
    }

    const dmg = step3Inner * independentMult;

    // Claws passive (血腥狂热): every 5th consecutive hit on same target triggers Crimson Rend (+1 Bleed, +3 Ult Gauge)
    if (p.weapon === 'claws') {
      const count = (p.clawHitCounts[enemy.id] ?? 0) + 1;
      p.clawHitCounts[enemy.id] = count;
      if (count % 5 === 0) {
        this.applyBleedToEnemy(enemy, 1);
        this.addDemonGauge(3);
        this.spawnBurst(enemy.x, enemy.y, '#f43f5e', 14, 130);
        this.addFloatingText(enemy.x, enemy.y - 34, '猩红撕裂!', '#fb7185', 10, true);
      }
    }

    // Scythe passive (灵魂收割): gently pull outer targets inward toward player
    if (p.weapon === 'scythe' && !enemy.isBoss) {
      const toPx = p.x - enemy.x;
      const toPy = p.y - enemy.y;
      const d = Math.hypot(toPx, toPy);
      if (d > p.radius + enemy.radius + 14) {
        const pull = Math.min(20, d - (p.radius + enemy.radius + 10));
        enemy.x += (toPx / d) * pull;
        enemy.y += (toPy / d) * pull;
      }
    }

    // Weapon finisher step check for L3/BLD_04/serrated_blood_blade triggers
    const comboDef = WEAPON_ATTACKS[p.weapon].combo;
    const isBasicAttack = atk.step !== 'HEAVY' && atk.step !== 'SKILL_E';
    const isWeaponFinisher = isBasicAttack && atk.step === comboDef[comboDef.length - 1].step;

    // BLD_01 Rending Blade (OnHit +1 bleed stack on basic attacks) & EQ_BLD_01 serrated_blood_blade (Finisher +2 stacks)
    if (isBasicAttack && p.upgrades.includes('BLD_01')) {
      this.applyBleedToEnemy(enemy, 1);
    }
    // BLD_07 Blood Claw Frenzy: consecutive hits stack bleed vulnerability (+8%/stack, max 5)
    if (p.upgrades.includes('BLD_07')) {
      enemy.elements.bleedVulnStacks = Math.min(5, (enemy.elements.bleedVulnStacks ?? 0) + 1);
    }
    if (isWeaponFinisher && this.hasMechanism('serrated_blood_blade')) {
      this.applyBleedToEnemy(enemy, 2);
    }
    // BLD_04 Blood Detonation (OnComboFinisher AoE burst using remaining bleed duration ticks, 2.0x multiplier)
    if (p.upgrades.includes('BLD_04') && isWeaponFinisher && enemy.elements.bleedStacks > 0) {
      const tickInterval = this.hasMechanism('crimson_heart_pendant') ? 0.66 : 1.0;
      const remainingTicks = Math.max(1.0, enemy.elements.bleedTimer / tickInterval);
      const burstDmg = Math.round(6 * enemy.elements.bleedStacks * remainingTicks * 2.0 * blessingMult);
      enemy.elements.bleedStacks = 0;
      enemy.elements.bleedTimer = 0;
      enemy.elements.bleedTickAccum = 0;
      enemy.elements.blood = 0;
      this.triggerTimedShake(10, 0.15);
      this.spawnBurst(enemy.x, enemy.y, '#ef4444', 22, 165);
      this.spawnBurst(enemy.x, enemy.y, '#fef08a', 10, 120);
      this.delayedShockwaves.push({
        x: enemy.x,
        y: enemy.y,
        timer: 0.04,
        radius: 68,
        damage: burstDmg,
        color: '#ef4444',
        attackId: this.nextAttackId++,
      });
      this.addFloatingText(enemy.x, enemy.y - 38, `💥 ${burstDmg}!`, '#FF1E42', 18, true, true);
      this.recordStat('totalBleedBursts', 1);
    }
    // SHD_03 Shadow Venom (OnCrit slow 25% + vuln 15% for 3s)
    if (isCrit && p.upgrades.includes('SHD_03')) {
      enemy.elements.shadowSlowTimer = 3.0;
      enemy.elements.shadowVulnTimer = 3.0;
      enemy.elements.shadowTimer = Math.max(enemy.elements.shadowTimer, 3.0);
    }

    // Wolf King Hunting Instinct gain
    if (p.form === 'wolf' && !atk.isHeavy) {
      const gain = p.upgrades.includes('beh_flank_hunt') && isFlankOrBack ? 2 : 1;
      const prev = p.instinctStacks;
      p.instinctStacks = Math.min(WOLF_INSTINCT_MAX, p.instinctStacks + gain);
      p.instinctTimer = p.upgrades.includes('beh_instinct_grace') ? 1.85 : WOLF_INSTINCT_WINDOW;
      if (p.instinctStacks >= WOLF_INSTINCT_MAX && prev < WOLF_INSTINCT_MAX) {
        p.enhancedReady = true;
        soundEngine.playWolfInstinctMax();
        this.addFloatingText(p.x, p.y - 24, '本能觉醒!', '#f59e0b', 11, true);
      }
    }

    // Meta Gear Mechanism Affixes triggered on hit (Layer 1 triggers)
    if (isCrit && this.hasMechanism('shadow_execute_mark')) {
      this.applyElementToEnemy(enemy, 'shadow');
    }
    if (isCrit && this.hasMechanism('crit_bleed_edge')) {
      this.applyElementToEnemy(enemy, 'blood');
    }
    if (enemy.elements.burnTimer > 0 && this.hasMechanism('burn_lightning_overload')) {
      this.applyElementToEnemy(enemy, 'lightning');
    }
    if (enemy.elements.bleedTimer > 0 && this.hasMechanism('blood_lightning_arc') && Math.random() < 0.35) {
      this.applyElementToEnemy(enemy, 'lightning');
      this.addFloatingText(enemy.x, enemy.y - 34, '血雷引动', '#facc15', 9);
    }

    // Sacred Oath Echo heal & AoE knockback
    if (p.form === 'sacred' && atk.isThrust && p.upgrades.includes('beh_oath_echo')) {
      this.healPlayer(8);
      this.addFloatingText(p.x, p.y - 16, '+8 圣愈', '#fde047', 10);
    }

    // Aftershock delayed wave
    if (p.upgrades.includes('beh_aftershock') && atk.isHeavy) {
      this.delayedShockwaves.push({
        x: enemy.x,
        y: enemy.y,
        timer: 0.25,
        radius: 56,
        damage: 16,
        color: p.form === 'demon' ? '#ef4444' : '#f59e0b',
        attackId: this.nextAttackId++,
      });
    }

    if (p.demonAvatarActive) {
      this.healPlayer(2);
    }
    if (p.demonUltTimer > 0) {
      this.healPlayer(2);
    } else {
      this.addDemonGauge((atk.isHeavy || isWeaponFinisher ? 13 : 7) + (isCrit ? 5 : 0));
    }

    const finalDamage = Math.max(1, Math.round(dmg));
    this.damageEnemy(
      enemy,
      finalDamage,
      hitAngle,
      atk.knockback,
      Boolean(atk.isHeavy),
      isCrit,
      p.currentAttackId,
      'melee'
    );

    // Apply Elements
    if (p.primaryElement) {
      this.applyElementToEnemy(enemy, p.primaryElement);
    }
    if (p.secondaryElement && atk.isHeavy) {
      this.applyElementToEnemy(enemy, p.secondaryElement);
    }
  }

  private triggerTimedShake(ampPx: number, durationSec: number) {
    if (durationSec <= 0) return;
    const isStronger = ampPx >= this.shakeMaxAmp || this.shakeTimer <= 0.01;
    if (isStronger) {
      this.shakeMaxAmp = ampPx;
      this.shakeMaxTimer = durationSec;
      this.shakeTimer = durationSec;
    } else {
      this.shakeTimer = Math.max(this.shakeTimer, durationSec);
    }
  }

  private resetCameraEffects() {
    this.shakeIntensity = 0;
    this.shakeTimer = 0;
    this.shakeMaxAmp = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.dirShakeAmp = 0;
    this.dirShakeTime = 0;
    this.camZoom = 1;
    this.camTargetZoom = 1;
    this.camFocusX = LOGICAL_WIDTH / 2;
    this.camFocusY = LOGICAL_HEIGHT / 2;
    this.camVignette = 0;
    this.closeupTimer = 0;
    this.closeupCooldown = 0;
    this.closeupSwingAttackId = -1;
    this.closeupSwingKind = 'none';
  }

  private updateCameraAndShake(dt: number, inHitstop: boolean) {
    const shakeScale = this.settings.reduceShake ? 0.25 : 1;
    let totalX = 0;
    let totalY = 0;

    if (this.shakeTimer > 0) {
      if (!inHitstop) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }
      const norm = this.shakeMaxTimer > 0 ? this.shakeTimer / this.shakeMaxTimer : 0;
      const curAmp = this.shakeMaxAmp * (0.45 + 0.55 * norm);
      const isoScale = inHitstop ? 0.5 : 1;
      totalX += (Math.random() * 2 - 1) * curAmp * shakeScale * isoScale;
      totalY += (Math.random() * 2 - 1) * curAmp * shakeScale * isoScale;
    }

    if (this.shakeIntensity > 0) {
      if (!inHitstop) {
        this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 28);
      }
      const isoScale = inHitstop ? 0.35 : 1;
      totalX += (Math.random() * 2 - 1) * this.shakeIntensity * shakeScale * isoScale;
      totalY += (Math.random() * 2 - 1) * this.shakeIntensity * shakeScale * isoScale;
    }

    // High-impact directional recoil shake along the slash axis
    if (this.dirShakeAmp > 0) {
      const cosA = Math.cos(this.dirShakeAngle);
      const sinA = Math.sin(this.dirShakeAngle);
      if (inHitstop) {
        // Hold slammed recoil kick during impact freeze frame with tight micro-buzz
        const kick = 0.72 * this.dirShakeAmp * shakeScale;
        const buzz = (Math.random() * 2 - 1) * 1.4 * shakeScale;
        totalX += cosA * kick + -sinA * buzz;
        totalY += sinA * kick + cosA * buzz;
      } else {
        this.dirShakeTime += dt;
        this.dirShakeAmp *= Math.pow(0.0012, dt);
        const recoil = Math.cos(this.dirShakeTime * 54) * this.dirShakeAmp * shakeScale;
        const perp = Math.sin(this.dirShakeTime * 82) * this.dirShakeAmp * 0.28 * shakeScale;
        totalX += cosA * recoil + -sinA * perp;
        totalY += sinA * recoil + cosA * perp;
        if (this.dirShakeAmp < 0.15) {
          this.dirShakeAmp = 0;
        }
      }
    }

    this.shakeX = totalX;
    this.shakeY = totalY;

    // Dynamic zoom & radial focus vignette curve
    if (this.settings.reduceShake) {
      this.camZoom = 1;
      this.camTargetZoom = 1;
    }

    if (this.closeupTimer > 0) {
      if (inHitstop) {
        // Snap quickly into dramatic close-up framing right on the freeze frame
        this.camZoom = this.settings.reduceShake ? 1 : this.camTargetZoom;
        this.camVignette = 1;
      } else {
        this.closeupTimer = Math.max(0, this.closeupTimer - dt);
        const elapsed = this.closeupDuration - this.closeupTimer;
        const t = Math.min(1, elapsed / this.closeupDuration);
        // Fast ease-in peak (first 12%), brief hold, smooth cubic ease-out back to 1.0x
        let strength = 0;
        if (t < 0.14) {
          const p = t / 0.14;
          strength = 1 - Math.pow(1 - p, 3);
        } else {
          const p = (t - 0.14) / 0.86;
          strength = Math.pow(1 - p, 2.2);
        }
        this.camZoom = this.settings.reduceShake ? 1 : 1 + (this.camTargetZoom - 1) * strength;
        this.camVignette = strength;
      }
    } else {
      this.camZoom = 1;
      this.camTargetZoom = 1;
      this.camVignette = 0;
    }
  }

  private triggerHitstop(duration: number, tailDuration = 0) {
    if (!this.settings.hitstopEnabled) return;
    if (duration > this.hitstopTimer) {
      this.hitstopTimer = duration;
    }
    if (tailDuration > this.hitstopTailTimer) {
      this.hitstopTailTimer = tailDuration;
      this.hitstopTailDuration = Math.max(this.hitstopTailDuration, tailDuration);
    }
  }

  private triggerCloseupImpact(
    hitX: number,
    hitY: number,
    hitAngle: number,
    kind: 'crit' | 'break',
    attackId: number,
    isHeavyTarget = false
  ) {
    const isBreak = kind === 'break';
    // Merge multiple hits in the same swing, allowing upgrade from crit -> break
    const isSameSwing = attackId > 0 && attackId === this.closeupSwingAttackId;
    if (isSameSwing) {
      if (this.closeupSwingKind === 'break' || (this.closeupSwingKind === 'crit' && kind === 'crit')) {
        return;
      }
    }
    this.closeupSwingAttackId = attackId;
    this.closeupSwingKind = kind;

    // Strong directional recoil shake always fires (scaled by reduceShake)
    this.dirShakeAngle = hitAngle;
    const targetAmp = isBreak ? (isHeavyTarget ? 16.5 : 14.5) : isHeavyTarget ? 13.2 : 11.5;
    this.dirShakeAmp = Math.max(this.dirShakeAmp, targetAmp);
    this.dirShakeTime = 0;

    // Weighty tiered hitstop synchronized with impact frame + smooth ease-out tail
    const stopDur = isBreak
      ? isHeavyTarget
        ? 0.136
        : 0.115
      : isHeavyTarget
        ? 0.112
        : 0.095;
    const tailDur = isBreak ? (isHeavyTarget ? 0.1 : 0.075) : isHeavyTarget ? 0.08 : 0.055;
    this.triggerHitstop(stopDur, tailDur);

    // Golden cross-flare & expanding impact ring (skipped on reduceFlash)
    if (!this.settings.reduceFlash) {
      this.critFlashes.push({
        x: hitX,
        y: hitY,
        angle: hitAngle,
        life: isBreak ? 0.24 : 0.19,
        maxLife: isBreak ? 0.24 : 0.19,
        isBreak,
        scale: isBreak ? 1.25 : 1.0,
      });
    }

    // Camera zoom + dark vignette focus guarded by 1.0s anti-dizzy cooldown (or upgrade on same swing)
    const allowZoom = this.closeupCooldown <= 0 || (isSameSwing && isBreak);
    if (allowZoom) {
      const p = this.player;
      // Frame midpoint biased slightly toward the struck target
      this.camFocusX = p.x * 0.42 + hitX * 0.58;
      this.camFocusY = p.y * 0.42 + hitY * 0.58;
      this.camTargetZoom = this.settings.reduceShake ? 1 : isBreak ? 1.15 : 1.12;
      this.closeupDuration = isBreak ? 0.4 : 0.35;
      this.closeupTimer = this.closeupDuration;
      if (this.closeupCooldown <= 0) {
        this.closeupCooldown = 1.0;
      }
    }

    soundEngine.playCritImpact(isBreak);
  }

  private damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    hitAngle: number,
    knockback: number,
    isHeavy: boolean,
    isCrit: boolean,
    attackId = 0,
    damageKind: 'normal' | 'bleed' | 'burn' | 'melee' = 'normal'
  ) {
    if (enemy.state === 'dead' || enemy.bossInvuln) return;
    if (this.roomGraceTimer > 0.15) this.roomGraceTimer = 0.15;
    let remainingDmg = amount;
    if (enemy.shield && enemy.shield > 0) {
      const absorbed = Math.min(enemy.shield, remainingDmg);
      enemy.shield -= absorbed;
      remainingDmg -= absorbed;
      if (enemy.shield <= 0) {
        enemy.shield = 0;
        this.spawnBurst(enemy.x, enemy.y, '#e2e8f0', 12, 115);
        this.addFloatingText(enemy.x, enemy.y - enemy.radius - 20, '破盾!', '#e2e8f0', 11, true);
      }
    }
    enemy.hp -= remainingDmg;
    // Exact 60ms pure white hit flash & 100ms elastic squash (1.25, 0.75) -> (1, 1)
    enemy.hitFlash = 0.06;
    enemy.squash = 0.1;

    const kbResist = enemy.isBoss ? 0.18 : enemy.kind === 'butcher' ? 0.45 : 1;
    let didBreak = false;
    const staggerMult =
      (this.player.upgrades.includes('beh_heavy_break') ? 1.5 : 1) *
      (1 + this.getAltarLevel('BST_B4') * 0.15);
    const staggerAdd = (isHeavy ? 32 : 12) * staggerMult;
    enemy.staggerGauge += staggerAdd;
    if (enemy.staggerGauge >= enemy.maxStagger && enemy.state !== 'stagger') {
      enemy.staggerGauge = 0;
      enemy.state = 'stagger';
      enemy.stateTimer = enemy.isBoss ? 1.15 : 0.75;
      enemy.activeTelegraph = null;
      didBreak = true;
      // Place stagger-break callout above and left of entity so it never stacks onto diagonal crit numbers
      this.addFloatingText(enemy.x - 30, enemy.y - enemy.radius - 34, '破防失衡！', '#fde047', 12.5, true);
      if (
        this.getActiveSynergies().some((s) => s.id === 'syn_dual_edge') ||
        this.hasMechanism('stagger_soul_spark')
      ) {
        this.spawnLootDrop('soul', enemy.x, enemy.y, { amount: 6 });
      }
    }

    const slamAngle =
      knockback === 0 && attackId === 0
        ? Math.atan2(enemy.y - this.player.y, enemy.x - this.player.x)
        : hitAngle;

    if (didBreak) {
      // Confirmed heavy resistance for Boss/Butcher while preserving full slam VFX
      const breakResist = enemy.isBoss ? 0.18 : enemy.kind === 'butcher' ? 0.42 : enemy.isElite ? 0.68 : 1;
      const breakImpulse = 265 * breakResist;
      enemy.vx = Math.cos(slamAngle) * breakImpulse;
      enemy.vy = Math.sin(slamAngle) * breakImpulse;
      enemy.breakKnockbackTimer = 0.58;
      enemy.wallSlamTriggered = false;
      this.spawnGroundSlamVfx(enemy.x, enemy.y, slamAngle, enemy.isBoss ? 1.3 : 1.0, false);
      soundEngine.playGroundSlam();
    } else {
      enemy.vx += Math.cos(hitAngle) * knockback * kbResist;
      enemy.vy += Math.sin(hitAngle) * knockback * kbResist;
    }

    // Trigger precision melee crit or stagger-break close-up & directional shake
    const isHeavyDemon = enemy.isElite || enemy.isBoss;
    const triggerCloseup = didBreak || (isCrit && attackId > 0);
    if (triggerCloseup) {
      this.triggerCloseupImpact(enemy.x, enemy.y, slamAngle, didBreak ? 'break' : 'crit', attackId, isHeavyDemon);
    } else {
      const hitStep =
        attackId > 0
          ? (this.player.currentAttack?.step ?? (isHeavy ? 'HEAVY' : 'L1'))
          : (isHeavy ? 'HEAVY' : 'L1');
      soundEngine.playHit(
        isHeavy,
        isCrit,
        hitStep,
        this.player.form,
        this.getEnemyHitMaterial(enemy),
        this.player.demonUltTimer > 0
      );
    }

    // Kinetic hit-jitter & directional knockback skid trail on direct melee impacts
    if (attackId > 0) {
      enemy.hitJitterAngle = slamAngle;
      enemy.hitJitterTimer = didBreak ? 0.19 : isHeavyDemon ? (isCrit || isHeavy ? 0.16 : 0.12) : 0.095;
      enemy.hitJitterAmp = didBreak ? 5.6 : isHeavyDemon ? (isCrit ? 4.8 : isHeavy ? 4.2 : 3.2) : isHeavy ? 3.2 : 2.3;
      if (isHeavyDemon || isHeavy || isCrit || didBreak) {
        enemy.knockbackSkidTimer = Math.max(
          enemy.knockbackSkidTimer ?? 0,
          didBreak ? 0.56 : isHeavyDemon ? 0.36 : 0.24
        );
      }
      // Subtle clash contact point between player blade and demon body
      const contactX = enemy.x - Math.cos(hitAngle) * enemy.radius * 0.58;
      const contactY = enemy.y - Math.sin(hitAngle) * enemy.radius * 0.42;
      if (isHeavyDemon || isHeavy || isCrit || didBreak) {
        this.spawnKnockbackImpactVfx(
          contactX,
          contactY,
          slamAngle,
          didBreak ? 1.38 : isHeavyDemon ? (isCrit ? 1.26 : isHeavy ? 1.15 : 0.92) : isCrit ? 1.05 : 0.85,
          isHeavyDemon ? 'elite' : 'normal',
          isCrit || didBreak
        );
      }
    }

    if (isCrit && attackId > 0) {
      this.triggerHitstop(isHeavyDemon ? 0.105 : 0.075, isHeavyDemon ? 0.075 : 0.045);
    }
    this.spawnBurst(
      enemy.x,
      enemy.y,
      didBreak || isCrit ? '#fde047' : '#f8fafc',
      didBreak ? 22 : isCrit ? 17 : isHeavy ? 12 : 7,
      didBreak ? 155 : isCrit ? 135 : isHeavy ? 115 : 75
    );
    const isMeleeCrit = damageKind === 'melee' && isCrit;
    // High-contrast crimson blood droplets on every melee hit; rich splatter on melee crits
    if (isMeleeCrit) {
      this.spawnMicroBloodSplatter(enemy.x, enemy.y - enemy.radius * 0.25, hitAngle, isHeavy ? 1.25 : 1.0);
    } else if (attackId > 0) {
      this.spawnBurst(
        enemy.x,
        enemy.y,
        '#dc2626',
        isHeavy || isCrit ? 10 : 5,
        isHeavy || isCrit ? 145 : 95
      );
    }
    if (isMeleeCrit) {
      this.addMeleeCritText(enemy.x, enemy.y - enemy.radius - 10, `${amount}`, hitAngle);
    } else {
      const dmgColor =
        damageKind === 'bleed'
          ? '#E62E2E'
          : isCrit
            ? '#FDE047'
            : '#FFFFFF';
      const dmgSize = damageKind === 'bleed' ? 9.5 : isCrit ? 15 : 10;
      this.addFloatingText(
        enemy.x + (Math.random() - 0.5) * 10,
        enemy.y - enemy.radius - 6,
        `${amount}${isCrit ? '!' : ''}`,
        dmgColor,
        dmgSize,
        isCrit
      );
    }

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.state = 'dead';
      enemy.activeTelegraph = null;
      this.player.kills += 1;
      this.recordBestiaryKill(enemy.kind);
      this.recordWeaponKill(this.player.weapon);
      this.recordStat('totalKills', 1);

      const curseTier = this.getCurseTier();
      const hasGreed = this.player.upgrades.includes('curse_greed_sigil');
      const hasGreedEye = this.player.upgrades.includes('CRS_01');
      const greedPactMult =
        this.player.contractCurse?.key === 'greed_pact'
          ? this.player.contractCurse.devoured
            ? 3
            : 2
          : 1;
      const soulMult = (1 + curseTier * 0.15 + (hasGreed ? 0.6 : 0) + (hasGreedEye ? 0.4 : 0)) * greedPactMult;
      const baseSoul = enemy.isBoss ? 35 : enemy.isElite ? 14 : 6;
      const totalSoul = Math.round(baseSoul * soulMult);

      // Spawn physical soul orb(s) for satisfying loot pickup feel
      const orbs = enemy.isBoss ? 4 : enemy.isElite ? 2 : 1;
      for (let i = 0; i < orbs; i++) {
        this.spawnLootDrop('soul', enemy.x, enemy.y, { amount: Math.max(1, Math.round(totalSoul / orbs)) });
      }
      this.recordBestiaryDrop(enemy.kind, 'soul');

      // Occasional heal orb when injured
      if (this.player.hp < this.player.maxHp * 0.85 && Math.random() < (enemy.isElite ? 0.45 : 0.18)) {
        this.spawnLootDrop('heal', enemy.x, enemy.y, { amount: 12 });
        this.recordBestiaryDrop(enemy.kind, 'heal');
      }

      // Unidentified Demon Relic drops (CRS_01 +50% drop rate; CRS_06 guarantees rare+)
      const abyssDepth = this.getAbyssDepth();
      const baseDrop = (0.16 + curseTier * 0.05) * (hasGreed ? 2 : 1) * (hasGreedEye ? 1.5 : 1);
      const dropChance = enemy.isBoss ? 1 : enemy.isElite ? 1 : baseDrop;
      if (Math.random() < dropChance) {
        const floor = DUNGEON_ROOMS[this.roomIndex]?.floor ?? 1;
        const guaranteeRare = enemy.isElite || enemy.isBoss || this.player.upgrades.includes('CRS_06');
        const g = generateLootGear(floor, curseTier, hasGreed || hasGreedEye, guaranteeRare, abyssDepth);
        this.spawnLootDrop('gear', enemy.x, enemy.y, { gear: g });
        this.recordBestiaryDrop(enemy.kind, 'gear');
      }

      // Three independent altar resources scaled by Abyss Depth (+15%/depth) & origin resource talents
      const baseRes = enemy.isBoss ? 18 : enemy.isElite ? 5 : 1;
      this.awardOriginResources(baseRes, this.player.form);
      saveMetaProgression(this.meta);

      // Abyss Pact: corruption_spread leaves a 3s dark-purple toxic fire pool on enemy death
      if (!enemy.isBoss && this.hasAbyssPact('corruption_spread')) {
        this.flamePools.push({
          x: enemy.x,
          y: enemy.y,
          radius: 34,
          life: 3.0,
          maxLife: 3.0,
          damage: 0,
          tickAccum: 0,
          kind: 'toxic',
        });
      }

      // SHD_05 Shadow Chain: crit kill resets dodge CD & reduces skillE CD
      if (isCrit && this.player.upgrades.includes('SHD_05')) {
        this.player.dodgeCooldown = 0;
        this.player.skillECooldown = Math.max(0, this.player.skillECooldown - 1.2);
        this.addFloatingText(this.player.x, this.player.y - 38, '影袭重置!', '#c084fc', 9, true);
      }

      // Kill lifesteal from Frenzy Heart / Blood Pact / Demon Avatar / BLD_02 / CRS_03 / Altars
      let killHeal =
        this.getAltarLevel('DMN_W3') * 2 +
        this.getAltarLevel('BST_C3') * 2 +
        (this.getAltarLevel('BST_B5') > 0 ? 3 : 0);
      if (this.getAltarLevel('BST_B5') > 0) {
        this.addDemonGauge(4);
      }
      if (this.player.upgrades.includes('curse_frenzy_heart')) killHeal += 4;
      if (this.player.upgrades.includes('CRS_03')) killHeal += 2;
      if (this.player.upgrades.includes('BLD_02') && (enemy.elements.bleedTimer > 0 || enemy.elements.bleedStacks > 0)) {
        killHeal += Math.round(3 * this.getBlessingPowerMult());
      }
      if (this.player.contractCurse?.key === 'blood_pact') {
        killHeal += this.player.contractCurse.devoured ? 12 : 6;
      }
      if (this.player.weapon === 'scythe') killHeal += 2;
      if (this.player.demonAvatarActive) killHeal += 4;
      if (this.player.demonUltTimer > 0) {
        killHeal += 6;
        // DMN_04 raises max kill-extension cap from 3.6s to 8.0s
        const maxExt = this.player.upgrades.includes('DMN_04') ? 8.0 : 3.6;
        if (this.player.demonUltBonusTime < maxExt) {
          const ext = Math.min(0.6, maxExt - this.player.demonUltBonusTime);
          this.player.demonUltBonusTime += ext;
          this.player.demonUltTimer += ext;
          this.player.demonUltDuration = Math.max(this.player.demonUltDuration, this.player.demonUltTimer);
        }
      } else {
        this.addDemonGauge(enemy.isElite ? 40 : 20);
      }
      if (killHeal > 0) {
        this.healPlayer(killHeal);
        this.addFloatingText(this.player.x, this.player.y - 30, `+${killHeal} 汲血`, '#f87171', 9);
      }

      if (enemy.elements.blood > 0) {
        this.healPlayer(5);
        this.addFloatingText(this.player.x, this.player.y - 18, '+5 鲜血汲取', '#f87171', 10);
      }

      if (enemy.kind === 'boss_paladin' && !this.meta.story.boss1Killed) {
        this.meta.story = { ...this.meta.story, boss1Killed: true };
        saveMetaProgression(this.meta);
      }
      if (enemy.isBoss) {
        this.checkAchievements();
      }
      soundEngine.playEnemyDeath();
      this.spawnBurst(enemy.x, enemy.y, enemy.isBoss ? '#f59e0b' : '#dc2626', enemy.isBoss ? 36 : 16, 125);
    }
  }

  private applyElementToEnemy(enemy: EnemyEntity, element: ElementType) {
    if (enemy.state === 'dead' || enemy.hp <= 0 || enemy.bossInvuln) return;
    const el = enemy.elements;
    el[element] = Math.min(3, el[element] + 1);
    if (element === 'fire') el.burnTimer = 3.2;
    if (element === 'ice') el.chillTimer = 3.0;
    if (element === 'lightning') el.shockTimer = 2.6;
    if (element === 'blood') {
      this.applyBleedToEnemy(enemy, 1);
      el.bleedTimer = Math.max(el.bleedTimer, 3.5);
    }
    if (element === 'shadow') el.shadowTimer = 4.0;

    if (el.reactionCooldown > 0) return;

    // Evaluate 5 Element Reactions (GDD 7.2) with anti-recursion guard
    const triggerReaction = (
      a: ElementType,
      b: ElementType,
      title: string,
      color: string,
      fn: () => void
    ): boolean => {
      if (el[a] > 0 && el[b] > 0) {
        el[a] = 0;
        el[b] = 0;
        el.reactionCooldown = 0.85;
        fn();
        soundEngine.playReaction();
        this.addFloatingText(enemy.x, enemy.y - 26, title, color, 11, true);
        this.spawnBurst(enemy.x, enemy.y, color, 14, 110);
        return true;
      }
      return false;
    };

    const synergies = this.getActiveSynergies();
    const shatterRange = synergies.some((s) => s.id === 'syn_storm_shatter') ? 145 : 110;

    if (
      triggerReaction('ice', 'lightning', '碎冰导电!', '#38bdf8', () => {
        this.damageEnemy(enemy, 24, 0, 40, true, true);
        for (const other of this.enemies) {
          if (other.id !== enemy.id && other.state !== 'dead' && Math.hypot(other.x - enemy.x, other.y - enemy.y) < shatterRange) {
            this.damageEnemy(other, 14, 0, 20, false, false);
          }
        }
      })
    )
      return;

    if (
      triggerReaction('fire', 'shadow', '侵蚀爆燃!', '#f97316', () => {
        this.delayedShockwaves.push({
          x: enemy.x,
          y: enemy.y,
          timer: 0.05,
          radius: 72,
          damage: 28,
          color: '#f97316',
          attackId: this.nextAttackId++,
        });
      })
    )
      return;

    const bloodFireDmg = synergies.some((s) => s.id === 'syn_blood_inferno') ? Math.round(30 * 1.35) : 30;
    if (
      triggerReaction('blood', 'fire', '血焰爆发!', '#ef4444', () => {
        this.damageEnemy(enemy, bloodFireDmg, 0, 60, true, true);
        this.healPlayer(6);
        this.addFloatingText(this.player.x, this.player.y - 18, '+6 血焰', '#4ade80', 10);
      })
    )
      return;

    if (
      triggerReaction('ice', 'shadow', '寒影禁锢!', '#a855f7', () => {
        if (
          enemy.bossInvuln ||
          enemy.bossStealth ||
          enemy.currentMove === 'phase_shift' ||
          (enemy.currentMove === 'p2_shadow_backstab' && (enemy.bossSubStep ?? 0) === 0)
        ) {
          return;
        }
        enemy.state = 'stagger';
        enemy.stateTimer = enemy.isBoss ? 0.6 : 1.3; // Boss control downgrade (GDD 7.2)
        enemy.activeTelegraph = null;
      })
    )
      return;

    triggerReaction('lightning', 'blood', '血脉传导!', '#facc15', () => {
      this.damageEnemy(enemy, 22, 0, 30, false, true);
      for (const other of this.enemies) {
        if (other.id !== enemy.id && other.state !== 'dead' && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 130) {
          this.damageEnemy(other, 18, 0, 20, false, false);
          break;
        }
      }
    });
  }

  private updateDelayedShockwaves(dt: number) {
    for (let i = this.delayedShockwaves.length - 1; i >= 0; i--) {
      const sw = this.delayedShockwaves[i];
      sw.timer -= dt;
      if (sw.timer <= 0) {
        this.slashArcs.push({
          x: sw.x,
          y: sw.y,
          angle: 0,
          radius: sw.radius,
          arcDeg: 360,
          color: sw.color,
          coreColor: '#fffbeb',
          life: 0.2,
          maxLife: 0.2,
          reverse: false,
          isHeavy: true,
        });
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (Math.hypot(e.x - sw.x, e.y - sw.y) <= sw.radius + e.radius) {
            this.damageEnemy(e, sw.damage, Math.atan2(e.y - sw.y, e.x - sw.x), 80, true, false);
          }
        }
        this.shakeIntensity = Math.max(this.shakeIntensity, 4.5);
        this.delayedShockwaves.splice(i, 1);
      }
    }

    // DMN_02 Abyssal Embers flame pools & Abyss Pact toxic pools
    for (let i = this.flamePools.length - 1; i >= 0; i--) {
      const fp = this.flamePools[i];
      fp.life -= dt;
      fp.tickAccum += dt;
      if (fp.kind === 'toxic') {
        if (fp.tickAccum >= 0.5) {
          fp.tickAccum = 0;
          const p = this.player;
          if (Math.hypot(p.x - fp.x, p.y - fp.y) <= fp.radius + p.radius * 0.6) {
            this.addCurse(1); // +2 corruption / sec
            this.addFloatingText(p.x, p.y - 26, '腐蚀 +1', '#c084fc', 9, false);
          }
        }
      } else if (fp.tickAccum >= 0.5) {
        fp.tickAccum = 0;
        const dmg = Math.max(1, Math.round(fp.damage * 0.5));
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (Math.hypot(e.x - fp.x, e.y - fp.y) <= fp.radius + e.radius) {
            this.applyElementToEnemy(e, 'fire');
            this.damageEnemy(e, dmg, 0, 0, false, false, 0, 'burn');
          }
        }
      }
      if (fp.life <= 0) {
        this.flamePools.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      e.animTime += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.hitJitterTimer && e.hitJitterTimer > 0) {
        e.hitJitterTimer = Math.max(0, e.hitJitterTimer - dt);
      }
      if (e.squash > 0) e.squash = Math.max(0, e.squash - dt);
      if (e.attackCooldown > 0) {
        const frenziedCdMult = this.hasAbyssPact('frenzied_blood') ? 1.2 : 1.0;
        e.attackCooldown = Math.max(0, e.attackCooldown - dt * frenziedCdMult);
      }

      // Elemental DoTs & Chill/Shadow slow factor
      const el = e.elements;
      if (el.reactionCooldown > 0) el.reactionCooldown = Math.max(0, el.reactionCooldown - dt);
      const frenziedSpeedMult = this.hasAbyssPact('frenzied_blood') ? 1.2 : 1.0;
      const speedMult =
        (el.chillTimer > 0 ? 0.62 : 1.0) *
        (el.shadowSlowTimer > 0 ? 0.75 : 1.0) *
        frenziedSpeedMult;

      if (el.burnTimer > 0) {
        const prev = Math.floor(el.burnTimer * 2);
        el.burnTimer -= dt;
        if (Math.floor(el.burnTimer * 2) < prev) {
          this.damageEnemy(e, 4, 0, 0, false, false, 0, 'burn');
        }
        if (el.burnTimer <= 0) {
          el.burnTimer = 0;
          el.fire = 0;
        }
      }
      if (el.bleedTimer > 0) {
        const tickInterval = this.hasMechanism('crimson_heart_pendant') ? 0.66 : 1.0;
        el.bleedTimer -= dt;
        el.bleedTickAccum += dt;
        if (el.bleedTickAccum >= tickInterval) {
          el.bleedTickAccum = 0;
          const stacks = Math.max(1, el.bleedStacks);
          const vulnMult = 1 + (el.bleedVulnStacks ?? 0) * 0.08 * this.getBlessingPowerMult();
          const dotCrit = this.player.upgrades.includes('BLD_06') && Math.random() <= 0.25;
          const bleedTalentMult =
            (1 + this.getAltarLevel('DMN_W2') * 0.15 + this.getAltarLevel('BST_C2') * 0.1) *
            (this.getAltarLevel('DMN_W5') > 0 ? 1.25 : 1.0);
          const dotDmg = Math.round(
            6 * stacks * vulnMult * this.getBlessingPowerMult() * bleedTalentMult * (dotCrit ? 1.5 : 1)
          );
          this.damageEnemy(e, dotDmg, 0, 0, false, dotCrit, 0, 'bleed');
        }
        if (el.bleedTimer <= 0) {
          el.bleedTimer = 0;
          el.bleedStacks = 0;
          el.bleedTickAccum = 0;
          el.bleedVulnStacks = 0;
          el.blood = 0;
        }
      }
      if (el.chillTimer > 0) {
        el.chillTimer -= dt;
        if (el.chillTimer <= 0) {
          el.chillTimer = 0;
          el.ice = 0;
        }
      }
      if (el.shockTimer > 0) {
        el.shockTimer -= dt;
        if (el.shockTimer <= 0) {
          el.shockTimer = 0;
          el.lightning = 0;
        }
      }
      if (el.shadowTimer > 0) {
        el.shadowTimer -= dt;
        if (el.shadowTimer <= 0) {
          el.shadowTimer = 0;
          el.shadow = 0;
        }
      }
      if (el.shadowSlowTimer > 0) el.shadowSlowTimer = Math.max(0, el.shadowSlowTimer - dt);
      if (el.shadowVulnTimer > 0) el.shadowVulnTimer = Math.max(0, el.shadowVulnTimer - dt);

      if (e.hp <= 0) continue;
      if (e.bossChainTimer && e.bossChainTimer > 0) {
        e.bossChainTimer = Math.max(0, e.bossChainTimer - dt);
      }

      // Boss Phase Transitions
      if (e.kind === 'boss_paladin' && e.phase === 1 && !e.bossTransitionDone && e.hp <= e.maxHp * 0.5) {
        e.bossTransitionDone = true;
        e.bossInvuln = true;
        e.bossStealth = false;
        e.bossPulling = false;
        e.currentMove = 'phase_shift';
        e.state = 'windup';
        e.stateDuration = 1.2;
        e.stateTimer = 1.2;
        e.activeTelegraph = null;
        e.vx = 0;
        e.vy = 0;
        this.addFloatingText(e.x, e.y - 34, '魔翼觉醒 · 二阶段变身!', '#e879f9', 13, true);
        this.showBanner('堕落队长魔化变身：暗影瞬移背刺 & 魔魂吞噬（开启魔魂解放可对波打断！）', 3.4);
        soundEngine.playBossRoar();
        this.triggerTimedShake(11, 0.35);
        this.spawnBurst(e.x, e.y, '#c084fc', 32, 175);
        // Strongly push player back during transformation
        const pushAng = Math.atan2(p.y - e.y, p.x - e.x);
        p.vx = Math.cos(pushAng) * 320;
        p.vy = Math.sin(pushAng) * 320;
        continue;
      } else if (e.kind === 'boss_wolf_king') {
        if (e.phase === 1 && e.hp < e.maxHp * 0.66) {
          e.phase = 2;
          this.addFloatingText(e.x, e.y - 30, '二阶段 · 追猎者', '#f59e0b', 12, true);
          soundEngine.playBossRoar();
        } else if (e.phase === 2 && e.hp < e.maxHp * 0.33) {
          e.phase = 3;
          this.addFloatingText(e.x, e.y - 30, '终末阶段 · 深渊之王', '#ef4444', 13, true);
          soundEngine.playBossRoar();
          this.shakeIntensity = Math.max(this.shakeIntensity, 8);
        }
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);
      const angleToPlayer = Math.atan2(dy, dx);

      if (e.breakKnockbackTimer > 0 || (e.knockbackSkidTimer && e.knockbackSkidTimer > 0)) {
        if (e.breakKnockbackTimer > 0) {
          e.breakKnockbackTimer = Math.max(0, e.breakKnockbackTimer - dt);
        }
        if (e.knockbackSkidTimer && e.knockbackSkidTimer > 0) {
          e.knockbackSkidTimer = Math.max(0, e.knockbackSkidTimer - dt);
        }
        const slideSpeed = Math.hypot(e.vx, e.vy);
        if (slideSpeed > 52 && Math.random() < dt * (e.isElite || e.isBoss ? 30 : 22)) {
          const isCrypt = DUNGEON_ROOMS[this.roomIndex]?.theme === 'crypt';
          const isHeavySkid = e.isElite || e.isBoss;
          const dustColor = isHeavySkid ? (isCrypt ? '#9d8fb8' : '#d2b89a') : isCrypt ? '#8a82a2' : '#baa991';
          const life = (isHeavySkid ? 0.34 : 0.28) + Math.random() * 0.16;
          this.particles.push({
            x: e.x + (Math.random() - 0.5) * e.radius * 0.85,
            y: e.y + e.radius * 0.42 + (Math.random() - 0.5) * 5,
            vx: -e.vx * 0.12 + (Math.random() - 0.5) * 20,
            vy: -e.vy * 0.1 + (Math.random() - 0.5) * 12,
            size: (isHeavySkid ? 4.8 : 3.8) + Math.random() * 3.5,
            growRate: isHeavySkid ? 18 : 14,
            color: dustColor,
            alpha: isHeavySkid ? 0.44 : isCrypt ? 0.3 : 0.34,
            life,
            maxLife: life,
            kind: 'dust',
          });
        }
        // Metallic stone-scrape sparks flying behind sliding heavy elites / bosses
        if ((e.isElite || e.isBoss) && slideSpeed > 95 && Math.random() < dt * 20) {
          const backAng = Math.atan2(-e.vy, -e.vx) + (Math.random() - 0.5) * 0.9;
          const life = 0.15 + Math.random() * 0.12;
          this.particles.push({
            x: e.x + (Math.random() - 0.5) * e.radius * 0.7,
            y: e.y + e.radius * 0.5,
            vx: Math.cos(backAng) * (55 + Math.random() * 80),
            vy: Math.sin(backAng) * (40 + Math.random() * 55),
            z: 2,
            vz: 45 + Math.random() * 55,
            gravity: 440,
            size: 1.6 + Math.random() * 1.4,
            color: Math.random() < 0.45 ? '#FFE45E' : '#FF5400',
            alpha: 1,
            life,
            maxLife: life,
            kind: 'spark_streak',
          });
        }
      }

      if (e.state === 'stagger') {
        const friction = e.breakKnockbackTimer > 0 ? 0.14 : 0.05;
        e.vx *= Math.pow(friction, dt);
        e.vy *= Math.pow(friction, dt);
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'chase';
        }
      } else if (e.state === 'chase') {
        if (this.roomGraceTimer > 0) {
          e.facing = angleToPlayer;
          e.vx *= Math.pow(0.05, dt);
          e.vy *= Math.pow(0.05, dt);
          continue;
        }
        e.facing = angleToPlayer;
        const preferredDist =
          e.kind === 'archer'
            ? 155
            : e.kind === 'priest'
              ? 175
              : e.kind === 'butcher'
                ? 48
                : e.isBoss
                  ? 56
                  : 38;

        const baseSpeed =
          e.kind === 'bomber_bug'
            ? 152 // 1.15x player base speed
            : e.kind === 'iron_shield'
              ? 46
              : e.kind === 'boss_wolf_king'
                ? e.phase >= 2
                  ? 94
                  : 78
                : e.kind === 'boss_paladin'
                  ? e.phase >= 2
                    ? 108 // Faster demon captain phase 2
                    : 78
                  : e.kind === 'butcher'
                    ? 48
                    : e.kind === 'archer' || e.kind === 'priest'
                      ? 52
                      : 66;

        if (dist > preferredDist + 8 || e.kind === 'bomber_bug') {
          e.vx = Math.cos(angleToPlayer) * baseSpeed * speedMult;
          e.vy = Math.sin(angleToPlayer) * baseSpeed * speedMult;
        } else if ((e.kind === 'archer' || e.kind === 'priest') && dist < 95) {
          e.vx = -Math.cos(angleToPlayer) * baseSpeed * 0.8 * speedMult;
          e.vy = -Math.sin(angleToPlayer) * baseSpeed * 0.8 * speedMult;
        } else {
          e.vx *= 0.85;
          e.vy *= 0.85;
        }

        // Initiate telegraphed attack when ready (never deal passive body-contact damage!)
        const engageRange =
          e.kind === 'bomber_bug'
            ? 90
            : e.kind === 'iron_shield'
              ? 120
              : e.kind === 'archer' || e.kind === 'priest'
                ? 250
                : e.kind === 'boss_paladin'
                  ? 290
                  : e.isBoss
                    ? 145
                    : e.kind === 'butcher'
                      ? 76
                      : 56;
        if (e.attackCooldown <= 0 && dist <= engageRange) {
          this.startEnemyWindup(e, angleToPlayer, dist);
        }
      } else if (e.state === 'windup') {
        e.vx *= Math.pow(0.03, dt);
        e.vy *= Math.pow(0.03, dt);
        e.stateTimer -= dt * speedMult;

        // BossFallenCaptain Soul Devour: pull player in & allow Demon Ult counter-shatter!
        if (e.kind === 'boss_paladin' && e.currentMove === 'p2_soul_devour') {
          e.bossPulling = true;
          if (p.demonUltTimer > 0) {
            e.bossPulling = false;
            e.activeTelegraph = null;
            e.state = 'stagger';
            e.stateTimer = 2.5;
            e.attackCooldown = 1.2;
            soundEngine.playGroundSlam();
            this.triggerTimedShake(12, 0.25);
            this.spawnBurst(e.x, e.y, '#fb7185', 28, 175);
            this.addFloatingText(e.x, e.y - 36, '魔魂对波 · 击碎施法!', '#fde047', 13, true);
            this.recordStat('totalBossCounters', 1);
            this.damageEnemy(e, 60, angleToPlayer + Math.PI, 110, true, true, 0);
            continue;
          }
          if (dist > 18) {
            p.x -= (dx / dist) * 86 * dt;
            p.y -= (dy / dist) * 86 * dt;
            this.constrainToArena(p);
          }
          if (Math.random() < 0.45) {
            this.particles.push({
              x: p.x + (Math.random() - 0.5) * 18,
              y: p.y + (Math.random() - 0.5) * 14,
              vx: (e.x - p.x) * 2.2,
              vy: (e.y - p.y) * 2.2,
              size: 2.2,
              color: '#f43f5e',
              alpha: 0.9,
              life: 0.28,
              maxLife: 0.28,
              kind: 'glow',
            });
          }
        }

        // Ranged shooter: track player during first 60% of windup, then lock aim for fair dodging
        if (
          (e.kind === 'archer' || e.kind === 'priest') &&
          e.stateTimer > e.stateDuration * 0.4
        ) {
          e.facing = angleToPlayer;
          if (e.activeTelegraph && e.activeTelegraph.kind === 'line') {
            e.activeTelegraph.angle = angleToPlayer;
          }
        }
        if (e.activeTelegraph) {
          e.activeTelegraph.progress = Math.min(1, 1 - e.stateTimer / e.stateDuration);
        }
        if (e.stateTimer <= 0) {
          this.triggerEnemyAttack(e);
        }
      } else if (e.state === 'attack') {
        if (e.currentMove === 'pounce' || e.currentMove === 'wolf_pounce') {
          const pSpeed = e.kind === 'boss_wolf_king' ? 320 : 240;
          e.vx = Math.cos(e.facing) * pSpeed;
          e.vy = Math.sin(e.facing) * pSpeed;
        } else if (e.currentMove === 'shield_bash') {
          e.vx = Math.cos(e.facing) * 210;
          e.vy = Math.sin(e.facing) * 210;
        } else if (e.currentMove === 'p1_triple_slash' || e.currentMove === 'p2_shadow_backstab') {
          e.vx *= Math.pow(0.08, dt);
          e.vy *= Math.pow(0.08, dt);
        } else {
          e.vx *= Math.pow(0.05, dt);
          e.vy *= Math.pow(0.05, dt);
        }
        this.evaluateEnemyActiveHit(e);
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          // BossFallenCaptain P1 triple slash chains hits 1 -> 2 -> 3 with aiming lunges!
          if (e.kind === 'boss_paladin' && e.currentMove === 'p1_triple_slash') {
            const nextStep = (e.bossSubStep ?? 1) + 1;
            if (nextStep <= 3) {
              e.bossSubStep = nextStep;
              e.facing = angleToPlayer;
              e.attackDealtDamage = false;
              e.state = 'windup';
              e.stateDuration = nextStep === 3 ? 0.34 : 0.24;
              e.stateTimer = e.stateDuration;
              e.activeTelegraph = {
                id: this.nextAttackId++,
                kind: 'cone',
                x: e.x,
                y: e.y,
                angle: angleToPlayer,
                radius: nextStep === 3 ? 88 : 74,
                arcDeg: nextStep === 3 ? 145 : 120,
                progress: 0,
                color: nextStep === 3 ? '#ef4444' : '#f97316',
                activeFlash: 0,
              };
              continue;
            }
          }
          e.activeTelegraph = null;
          e.bossStealth = false;
          e.bossPulling = false;
          e.state = 'recovery';
          e.stateDuration =
            e.kind === 'iron_shield'
              ? 1.0 // Clear 1.0s opening after shield bash
              : e.kind === 'boss_paladin' && e.currentMove === 'p1_triple_slash'
                ? 0.78
                : e.isBoss
                  ? e.phase >= 2
                    ? 0.52
                    : 0.68
                  : e.kind === 'butcher'
                    ? 0.85
                    : 0.55;
          e.stateTimer = e.stateDuration;
          e.attackCooldown =
            e.kind === 'iron_shield' ? 3.5 : e.isBoss ? (e.phase >= 2 ? 0.75 : 1.0) : 1.05;
        }
      } else if (e.state === 'recovery') {
        e.vx *= Math.pow(0.02, dt);
        e.vy *= Math.pow(0.02, dt);
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'chase';
        }
      }

      const preWallVx = e.vx;
      const preWallVy = e.vy;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const col = this.constrainToArena(e);
      if (col.hit && e.breakKnockbackTimer > 0 && !e.wallSlamTriggered) {
        const speedIntoWall = -(preWallVx * col.nx + preWallVy * col.ny);
        if (speedIntoWall > 55) {
          e.wallSlamTriggered = true;
          const dot = preWallVx * col.nx + preWallVy * col.ny;
          e.vx = (preWallVx - 2 * dot * col.nx) * 0.42;
          e.vy = (preWallVy - 2 * dot * col.ny) * 0.42;
          e.state = 'stagger';
          e.stateTimer = Math.max(e.stateTimer, 0.25) + 0.45;
          e.activeTelegraph = null;
          e.hitFlash = Math.max(e.hitFlash, 0.06);
          e.squash = Math.max(e.squash, 0.1);
          const reboundAngle = Math.atan2(col.ny, col.nx);
          const slamDmg = Math.max(8, Math.min(24, Math.round(e.maxHp * 0.06)));
          this.addFloatingText(e.x, e.y - e.radius - 18, '撞墙!', '#fde047', 11, true);
          this.spawnGroundSlamVfx(e.x, e.y, reboundAngle, 0.85, true);
          soundEngine.playWallSlam();
          if (!this.settings.reduceShake) {
            this.shakeIntensity = Math.max(this.shakeIntensity, 4.5);
          }
          this.damageEnemy(e, slamDmg, reboundAngle, 0, true, false, 0);
        }
      } else if (
        col.hit &&
        e.state === 'attack' &&
        (e.currentMove === 'pounce' || e.currentMove === 'wolf_pounce')
      ) {
        // Charging/pouncing foe crashes into wall or pillar -> extended stagger opening
        e.state = 'stagger';
        e.stateTimer = e.isBoss ? 0.85 : 1.1;
        e.activeTelegraph = null;
        e.attackCooldown = 1.25;
        e.vx = col.nx * 55;
        e.vy = col.ny * 55;
        e.squash = Math.max(e.squash, 0.1);
        const reboundAngle = Math.atan2(col.ny, col.nx);
        this.addFloatingText(e.x, e.y - e.radius - 18, '撞墙硬直!', '#fbbf24', 10, true);
        this.spawnGroundSlamVfx(e.x, e.y, reboundAngle, 0.68, true);
        soundEngine.playWallSlam();
        if (!this.settings.reduceShake) {
          this.shakeIntensity = Math.max(this.shakeIntensity, 3.8);
        }
      }
    }

    // Soft enemy separation so packs don't collapse onto one pixel
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.state === 'dead') continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.state === 'dead') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius + 4;
        if (dist > 0.01 && dist < minDist) {
          const push = (minDist - dist) * 0.5;
          a.x -= (dx / dist) * push;
          a.y -= (dy / dist) * push;
          b.x += (dx / dist) * push;
          b.y += (dy / dist) * push;
        }
      }
    }
  }

  private startEnemyWindup(e: EnemyEntity, angleToPlayer: number, dist: number) {
    e.state = 'windup';
    e.facing = angleToPlayer;
    e.attackDealtDamage = false;
    soundEngine.playEnemyTelegraph();

    if (e.kind === 'skeleton') {
      e.currentMove = 'slash';
      e.stateDuration = 0.52;
      e.activeTelegraph = {
        id: this.nextAttackId++,
        kind: 'cone',
        x: e.x,
        y: e.y,
        angle: angleToPlayer,
        radius: 46,
        arcDeg: 95,
        progress: 0,
        color: '#ef4444',
        activeFlash: 0,
      };
    } else if (e.kind === 'archer') {
      e.currentMove = 'arrow';
      e.stateDuration = this.roomIndex === 0 ? 0.96 : 0.82;
      e.activeTelegraph = {
        id: this.nextAttackId++,
        kind: 'line',
        x: e.x,
        y: e.y,
        angle: angleToPlayer,
        radius: 260,
        length: 260,
        width: 10,
        progress: 0,
        color: '#fb923c',
        activeFlash: 0,
      };
    } else if (e.kind === 'butcher') {
      e.currentMove = 'slam';
      e.stateDuration = 1.08;
      e.activeTelegraph = {
        id: this.nextAttackId++,
        kind: 'circle',
        x: e.x + Math.cos(angleToPlayer) * 26,
        y: e.y + Math.sin(angleToPlayer) * 26,
        angle: angleToPlayer,
        radius: 56,
        progress: 0,
        color: '#ef4444',
        activeFlash: 0,
      };
    } else if (e.kind === 'bomber_bug') {
      e.currentMove = 'self_destruct';
      e.stateDuration = 0.7;
      e.activeTelegraph = {
        id: this.nextAttackId++,
        kind: 'circle',
        x: e.x,
        y: e.y,
        angle: 0,
        radius: 76,
        progress: 0,
        color: '#ef4444',
        activeFlash: 0,
      };
    } else if (e.kind === 'iron_shield') {
      e.currentMove = 'shield_bash';
      e.stateDuration = 0.6;
      e.activeTelegraph = {
        id: this.nextAttackId++,
        kind: 'line',
        x: e.x,
        y: e.y,
        angle: angleToPlayer,
        radius: 92,
        length: 92,
        width: 28,
        progress: 0,
        color: '#ef4444',
        activeFlash: 0,
      };
    } else if (e.kind === 'priest') {
      e.currentMove = 'curse_circle';
      e.stateDuration = 0.92;
      e.moveTargetX = this.player.x;
      e.moveTargetY = this.player.y;
      e.activeTelegraph = {
        id: this.nextAttackId++,
        kind: 'circle',
        x: this.player.x,
        y: this.player.y,
        angle: 0,
        radius: 44,
        progress: 0,
        color: '#a855f7',
        activeFlash: 0,
      };
    } else if (e.kind === 'boss_paladin') {
      if (e.phase === 1) {
        // Abyss Pact: demon_awakening unlocks shadow backstab teleport in Phase 1
        if (this.hasAbyssPact('demon_awakening') && Math.random() < 0.34) {
          e.currentMove = 'p2_shadow_backstab';
          e.bossSubStep = 0;
          e.bossStealth = true;
          e.bossInvuln = true;
          e.stateDuration = 0.4;
          e.activeTelegraph = null;
          this.spawnBurst(e.x, e.y, '#a855f7', 12, 70);
        } else if (dist > 145) {
          e.currentMove = 'p1_chain_hook';
          e.stateDuration = 0.55;
          e.activeTelegraph = {
            id: this.nextAttackId++,
            kind: 'line',
            x: e.x,
            y: e.y,
            angle: angleToPlayer,
            radius: 245,
            length: 245,
            width: 24,
            progress: 0,
            color: '#FF1E42',
            activeFlash: 0,
          };
        } else {
          e.currentMove = 'p1_triple_slash';
          e.bossSubStep = 1;
          e.stateDuration = 0.42;
          e.activeTelegraph = {
            id: this.nextAttackId++,
            kind: 'cone',
            x: e.x,
            y: e.y,
            angle: angleToPlayer,
            radius: 74,
            arcDeg: 120,
            progress: 0,
            color: '#FF1E42',
            activeFlash: 0,
          };
        }
      } else {
        // Phase 2 Demon: Soul Devour (counterable by Demon Ult!) or Shadow Backstab teleport
        if (Math.random() < 0.38 && dist < 215) {
          e.currentMove = 'p2_soul_devour';
          e.bossPulling = true;
          e.stateDuration = 1.5;
          this.addFloatingText(e.x, e.y - 36, '魔魂吞噬 · 开大可打断!', '#fb7185', 11, true);
          e.activeTelegraph = {
            id: this.nextAttackId++,
            kind: 'circle',
            x: e.x,
            y: e.y,
            angle: 0,
            radius: 105,
            progress: 0,
            color: '#e11d48',
            activeFlash: 0,
          };
        } else {
          e.currentMove = 'p2_shadow_backstab';
          e.bossSubStep = 0;
          e.bossStealth = true;
          e.bossInvuln = true;
          e.stateDuration = 0.4;
          e.activeTelegraph = null;
          this.spawnBurst(e.x, e.y, '#a855f7', 12, 70);
        }
      }
    } else if (e.kind === 'boss_wolf_king') {
      const roll = Math.random();
      if (dist > 90 || roll < 0.38) {
        e.currentMove = 'wolf_pounce';
        e.stateDuration = e.phase >= 2 ? 0.56 : 0.68;
        e.activeTelegraph = {
          id: this.nextAttackId++,
          kind: 'line',
          x: e.x,
          y: e.y,
          angle: angleToPlayer,
          radius: 155,
          length: 155,
          width: 34,
          progress: 0,
          color: '#f59e0b',
          activeFlash: 0,
        };
      } else if (roll < 0.74) {
        e.currentMove = 'wolf_sweep';
        e.stateDuration = e.phase >= 2 ? 0.54 : 0.64;
        e.activeTelegraph = {
          id: this.nextAttackId++,
          kind: 'cone',
          x: e.x,
          y: e.y,
          angle: angleToPlayer,
          radius: 82,
          arcDeg: 150,
          progress: 0,
          color: '#ef4444',
          activeFlash: 0,
        };
      } else {
        e.currentMove = 'wolf_roar_slam';
        e.stateDuration = 0.82;
        e.activeTelegraph = {
          id: this.nextAttackId++,
          kind: 'circle',
          x: e.x,
          y: e.y,
          angle: 0,
          radius: 84,
          progress: 0,
          color: '#dc2626',
          activeFlash: 0,
        };
      }
    }

    e.stateTimer = e.stateDuration;
  }

  private triggerEnemyAttack(e: EnemyEntity) {
    // BossFallenCaptain Phase Transition completion -> unfurl demon wings!
    if (e.currentMove === 'phase_shift') {
      e.bossInvuln = false;
      e.phase = 2;
      e.state = 'chase';
      e.attackCooldown = 0.45;
      this.spawnBurst(e.x, e.y, '#e879f9', 26, 155);
      return;
    }

    // BossFallenCaptain P2 Shadow Backstab stealth teleport behind player (0.35s dodge window!)
    if (e.currentMove === 'p2_shadow_backstab' && (e.bossSubStep ?? 0) === 0) {
      const p = this.player;
      e.bossSubStep = 1;
      e.bossStealth = false;
      e.bossInvuln = false;
      e.x = p.x - Math.cos(p.facing) * 56;
      e.y = p.y - Math.sin(p.facing) * 56;
      this.constrainToArena(e);
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
      e.facing = ang;
      e.state = 'windup';
      e.stateDuration = 0.35;
      e.stateTimer = 0.35;
      e.attackDealtDamage = false;
      e.activeTelegraph = {
        id: this.nextAttackId++,
        kind: 'cone',
        x: e.x,
        y: e.y,
        angle: ang,
        radius: 82,
        arcDeg: 135,
        progress: 0,
        color: '#ef4444',
        activeFlash: 0,
      };
      soundEngine.playEnemyTelegraph();
      this.spawnBurst(e.x, e.y, '#f43f5e', 14, 90);
      return;
    }

    // BossFallenCaptain P1 Chain Hook: pull player in or stun self 1.1s on whiff!
    if (e.currentMove === 'p1_chain_hook') {
      const p = this.player;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);
      const diff = Math.abs(angleDiff(Math.atan2(dy, dx), e.facing));
      e.bossChainTimer = 0.28;
      e.bossChainEndX = e.x + Math.cos(e.facing) * Math.min(245, dist > 0 ? dist : 245);
      e.bossChainEndY = e.y + Math.sin(e.facing) * Math.min(245, dist > 0 ? dist : 245);
      e.activeTelegraph = null;
      soundEngine.playSwing(true, 'human');
      if (dist <= 245 && diff < 0.28 && p.invulnTimer <= 0) {
        p.x = e.x + Math.cos(e.facing) * 44;
        p.y = e.y + Math.sin(e.facing) * 44;
        this.constrainToArena(p);
        this.triggerTimedShake(8, 0.16);
        this.addFloatingText(p.x, p.y - 26, '被锁链钩中!', '#ef4444', 10, true);
        this.damagePlayer(16, `${e.name} · 锁链钩爪`, {
          hitAngle: Math.atan2(p.y - e.y, p.x - e.x),
          isElite: e.isElite,
          isBoss: e.isBoss,
          isMelee: true,
          knockback: 115,
        });
        e.state = 'recovery';
        e.stateDuration = 0.35;
        e.stateTimer = 0.35;
        e.attackCooldown = 1.05;
      } else {
        e.state = 'stagger';
        e.stateTimer = 1.1;
        e.attackCooldown = 1.3;
        this.addFloatingText(e.x, e.y - 30, '挥空破绽!', '#7dd3fc', 11, true);
      }
      return;
    }

    // BossFallenCaptain P2 Soul Devour uninterrupted detonation (35 dmg + 20 Corruption!)
    if (e.currentMove === 'p2_soul_devour') {
      const p = this.player;
      e.bossPulling = false;
      e.activeTelegraph = null;
      soundEngine.playGroundSlam();
      soundEngine.playBossRoar();
      this.triggerTimedShake(12, 0.24);
      this.spawnGroundSlamVfx(e.x, e.y, 0, 1.4, false);
      this.spawnBurst(e.x, e.y, '#e11d48', 32, 185);
      if (Math.hypot(p.x - e.x, p.y - e.y) <= 105 + p.radius * 0.7) {
        if (p.invulnTimer > 0) {
          this.checkSacredOathDodgeFulfillment(true);
          this.recordStat('totalPerfectDodges', 1);
          this.addFloatingText(p.x, p.y - 24, '极限闪避!', '#bae6fd', 10, true);
        } else {
          this.damagePlayer(35, `${e.name} · 魔魂吞噬`, {
            hitAngle: Math.atan2(p.y - e.y, p.x - e.x),
            isElite: e.isElite,
            isBoss: e.isBoss,
            isMelee: true,
            knockback: 265,
          });
          this.addCurse(20);
          this.addFloatingText(p.x, p.y - 38, '腐蚀 +20!', '#f43f5e', 10, true);
        }
      }
      e.state = 'recovery';
      e.stateDuration = 0.65;
      e.stateTimer = 0.65;
      e.attackCooldown = 1.4;
      return;
    }

    e.state = 'attack';
    e.stateTimer =
      e.currentMove === 'pounce' || e.currentMove === 'wolf_pounce'
        ? 0.24
        : e.currentMove === 'shield_bash'
          ? 0.22
          : 0.14;
    if (e.currentMove === 'p1_triple_slash') {
      const lunge = e.bossSubStep === 3 ? 260 : 175;
      e.vx = Math.cos(e.facing) * lunge;
      e.vy = Math.sin(e.facing) * lunge;
      if (e.bossSubStep === 3) this.triggerTimedShake(7, 0.14);
    } else if (e.currentMove === 'p2_shadow_backstab') {
      e.vx = Math.cos(e.facing) * 240;
      e.vy = Math.sin(e.facing) * 240;
      this.triggerTimedShake(7, 0.14);
    }
    if (e.activeTelegraph) {
      e.activeTelegraph.progress = 1;
      e.activeTelegraph.activeFlash = 1;
    }

    // Bomber Bug friendly-fire self-destruct explosion!
    if (e.currentMove === 'self_destruct') {
      const blastR = e.activeTelegraph?.radius ?? 76;
      const ex = e.x;
      const ey = e.y;
      soundEngine.playGroundSlam();
      soundEngine.playBossRoar();
      this.triggerTimedShake(10, 0.15);
      this.spawnGroundSlamVfx(ex, ey, 0, 1.15, false);
      this.spawnBurst(ex, ey, '#f97316', 28, 175);
      this.spawnBurst(ex, ey, '#fde047', 14, 130);

      // Kill bomber bug cleanly before friendly-fire sweep
      e.hp = 0;
      e.state = 'dead';
      e.activeTelegraph = null;

      // Damage player if inside radius & not i-framing
      const p = this.player;
      if (Math.hypot(p.x - ex, p.y - ey) <= blastR + p.radius * 0.7) {
        if (p.invulnTimer > 0) {
          this.checkSacredOathDodgeFulfillment(true);
          this.recordStat('totalPerfectDodges', 1);
          this.addFloatingText(p.x + 22, p.y - 36, '极限闪避!', '#bae6fd', 10, true);
        } else {
          this.damagePlayer(28, '渊火自爆虫 · 自爆');
        }
      }

      // Friendly fire: blast ALL other nearby enemies & apply Burn!
      for (const other of this.enemies) {
        if (other.id === e.id || other.state === 'dead') continue;
        const d = Math.hypot(other.x - ex, other.y - ey);
        if (d <= blastR + other.radius) {
          const ang = Math.atan2(other.y - ey, other.x - ex);
          this.applyElementToEnemy(other, 'fire');
          this.recordStat('totalBomberFriendlyHits', 1);
          this.damageEnemy(other, 48, ang, 180, true, true);
        }
      }
      return;
    }

    if (e.currentMove === 'arrow') {
      const speed = this.roomIndex === 0 ? 225 : 255;
      this.projectiles.push({
        id: this.nextEntityId++,
        x: e.x + Math.cos(e.facing) * 14,
        y: e.y + Math.sin(e.facing) * 14,
        vx: Math.cos(e.facing) * speed,
        vy: Math.sin(e.facing) * speed,
        radius: 5,
        damage: this.roomIndex === 0 ? 10 : 13,
        life: 1.6,
        maxLife: 1.6,
        color: '#fde047',
        fromPlayer: false,
        hitId: this.nextAttackId++,
        sourceName: `${e.name} · 魔箭`,
      });
      e.activeTelegraph = null;
      e.attackDealtDamage = true;
      soundEngine.playSwing(false, 'human');
    } else if (e.currentMove === 'curse_circle' && e.activeTelegraph) {
      this.spawnBurst(e.activeTelegraph.x, e.activeTelegraph.y, '#a855f7', 16, 95);
      this.evaluateEnemyActiveHit(e);
    } else {
      soundEngine.playSwing(e.isBoss || e.kind === 'butcher' || e.kind === 'iron_shield', e.kind === 'boss_wolf_king' ? 'wolf' : 'human');
      this.evaluateEnemyActiveHit(e);
    }
  }

  private evaluateEnemyActiveHit(e: EnemyEntity) {
    if (e.attackDealtDamage || !e.activeTelegraph) return;
    const p = this.player;
    const t = e.activeTelegraph;
    const dist = Math.hypot(p.x - t.x, p.y - t.y);

    let isHit = false;
    if (t.kind === 'circle') {
      isHit = dist <= t.radius + p.radius * 0.7;
    } else if (t.kind === 'cone') {
      const halfArc = (((t.arcDeg ?? 90) * Math.PI) / 180) / 2;
      const ang = Math.atan2(p.y - t.y, p.x - t.x);
      isHit = dist <= t.radius + p.radius * 0.7 && Math.abs(angleDiff(ang, t.angle)) <= halfArc;
    } else if (t.kind === 'line') {
      // Check capsule/circle around enemy body during pounce
      isHit = Math.hypot(p.x - e.x, p.y - e.y) <= e.radius + p.radius + 10;
    }

    if (!isHit) return;

    // Exact Dodge I-frame check!
    if (p.invulnTimer > 0) {
      this.checkSacredOathDodgeFulfillment(true);
      this.recordStat('totalPerfectDodges', 1);
      this.addFloatingText(p.x + 22, p.y - 36, '完美闪避', '#bae6fd', 10);
      e.attackDealtDamage = true;
      return;
    }

    e.attackDealtDamage = true;
    const baseDmg =
      e.kind === 'boss_wolf_king'
        ? 22
        : e.kind === 'boss_paladin'
          ? 20
          : e.kind === 'butcher'
            ? e.isElite
              ? 18
              : 15
            : e.kind === 'priest'
              ? 14
              : this.roomIndex === 0
                ? 10
                : 12;

    const moveLabel =
      e.currentMove === 'wolf_pounce'
        ? '猎杀扑击'
        : e.currentMove === 'wolf_sweep'
          ? '狂暴横扫'
          : e.currentMove === 'wolf_roar_slam'
            ? '震地咆哮'
            : e.currentMove === 'p1_triple_slash'
              ? e.bossSubStep === 3
                ? '重甲跳劈'
                : '重甲连斩'
              : e.currentMove === 'p2_shadow_backstab'
                ? '暗影瞬移背刺'
                : e.currentMove === 'shield_bash'
                  ? '盾牌猛击'
                  : e.currentMove === 'paladin_cleave'
                    ? '圣裁横扫'
                    : e.currentMove === 'holy_slam'
                      ? '审判震击'
                      : e.currentMove === 'slam'
                        ? '重斧砸击'
                        : e.currentMove === 'curse_circle'
                          ? '深渊诅咒'
                          : '近战斩击';

    this.damagePlayer(baseDmg, `${e.name} · ${moveLabel}`, {
      hitAngle: Math.atan2(p.y - e.y, p.x - e.x),
      isElite: e.isElite,
      isBoss: e.isBoss,
      isMelee: true,
      knockback: e.isBoss ? 225 : e.isElite ? 175 : e.kind === 'butcher' || e.kind === 'iron_shield' ? 145 : 95,
    });
  }

  private damagePlayer(
    rawAmount: number,
    sourceLabel: string,
    hitCtx?: { hitAngle?: number; isElite?: boolean; isBoss?: boolean; isMelee?: boolean; knockback?: number }
  ) {
    const p = this.player;
    if (p.invulnTimer > 0 || p.actionState === 'dead') return;

    let dmg = rawAmount;
    const curseTier = this.getCurseTier();
    if (curseTier > 0) dmg *= 1 + curseTier * 0.08;
    if (p.upgrades.includes('curse_frenzy_heart')) dmg *= 1.18;
    if (p.upgrades.includes('curse_greed_sigil')) dmg *= 1.12;
    if (p.upgrades.includes('CRS_02')) dmg *= 2.0; // Glass Cannon doubled damage taken
    if (p.upgrades.includes('CRS_03')) dmg *= 1.5; // Berserker Blood Pact: +50% damage taken (no passive drain)
    if (p.upgrades.includes('CRS_04')) dmg *= 1.25; // Blind Rage: +25% damage taken (no vision penalty)
    if (p.contractCurse) {
      dmg *= p.contractCurse.key === 'greed_pact' ? 1.3 : 1.25;
    }
    if (p.upgrades.includes('CRS_05') && p.actionState === 'dodge') {
      dmg *= 0.5; // Thorn Crown replaces i-frames with 50% DR
    }
    // SHD_07 Death Waltz: 50% DR & super armor while charging
    if (p.upgrades.includes('SHD_07') && (p.scytheCharging || (p.actionState === 'windup' && p.currentAttack?.isHeavy))) {
      dmg *= 0.5;
    }
    if (p.ironGuardTimer > 0) {
      dmg *= 0.65;
    }
    const divO4Lv = this.getAltarLevel('DIV_O4');
    if (divO4Lv > 0) {
      dmg *= Math.max(0.5, 1 - divO4Lv * 0.06);
    }
    // Demon Pact recovery vulnerability warning (subtle clarity)
    const inPactRecovery = p.form === 'demon' && p.pactDebtTimer > 0 && p.actionState === 'recovery';
    let finalDmg = Math.max(1, Math.round(dmg));

    // Absorb with BLD_05 shield first
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, finalDmg);
      p.shield -= absorbed;
      finalDmg -= absorbed;
      this.addFloatingText(p.x, p.y - 32, `护盾吸收 ${absorbed}`, '#38bdf8', 9);
    }

    if (finalDmg > 0) {
      p.hp = Math.max(0, p.hp - finalDmg);
    }
    p.hitFlash = 1;
    p.invulnTimer = 0.48;
    if (finalDmg > 0) this.addDemonGauge(10);
    soundEngine.playPlayerHurt();
    const isHeavyEnemyHit = Boolean(hitCtx?.isElite || hitCtx?.isBoss);
    const hitAngle = hitCtx?.hitAngle ?? Math.PI;
    this.shakeIntensity = Math.max(this.shakeIntensity, isHeavyEnemyHit ? 9.5 : 6.5);
    if (hitCtx?.isMelee) {
      this.dirShakeAngle = hitAngle;
      this.dirShakeAmp = Math.max(this.dirShakeAmp, hitCtx.isBoss ? 12.5 : hitCtx.isElite ? 9.5 : 5.5);
      this.dirShakeTime = 0;
      p.hitJitterAngle = hitAngle;
      p.hitJitterTimer = isHeavyEnemyHit ? 0.145 : 0.095;
      p.hitJitterAmp = hitCtx.isBoss ? 4.4 : hitCtx.isElite ? 3.6 : 2.2;
      const kb = hitCtx.knockback ?? (isHeavyEnemyHit ? 165 : 90);
      p.recoilVx = Math.cos(hitAngle) * kb;
      p.recoilVy = Math.sin(hitAngle) * kb;
      p.recoilSkidTimer = isHeavyEnemyHit ? 0.34 : 0.18;
      this.triggerHitstop(
        hitCtx.isBoss ? 0.094 : hitCtx.isElite ? 0.078 : 0.048,
        hitCtx.isBoss ? 0.08 : hitCtx.isElite ? 0.06 : 0
      );
      this.spawnKnockbackImpactVfx(
        p.x - Math.cos(hitAngle) * p.radius * 0.55,
        p.y - Math.sin(hitAngle) * p.radius * 0.4,
        hitAngle,
        hitCtx.isBoss ? 1.28 : hitCtx.isElite ? 1.12 : 0.85,
        isHeavyEnemyHit ? 'elite_hit_player' : 'normal',
        isHeavyEnemyHit
      );
    } else {
      this.triggerHitstop(0.045, 0);
    }

    // BLD_05 Blood Debt (OnDamaged): apply 3 bleed stacks nearby & gain 15 shield (3s) if still alive
    if (p.hp > 0 && p.upgrades.includes('BLD_05')) {
      const shieldAmt = Math.round(15 * this.getBlessingPowerMult());
      p.shield = Math.max(p.shield, shieldAmt);
      p.shieldTimer = Math.max(p.shieldTimer, 3.0);
      for (const e of this.enemies) {
        if (e.state !== 'dead' && Math.hypot(e.x - p.x, e.y - p.y) <= 86 + e.radius) {
          this.applyBleedToEnemy(e, 3);
        }
      }
      this.addFloatingText(p.x, p.y - 40, `血债护盾 +${shieldAmt}`, '#f87171', 10, true);
    }

    this.spawnBurst(p.x, p.y, '#ef4444', isHeavyEnemyHit ? 16 : 12, isHeavyEnemyHit ? 130 : 95);
    if (finalDmg > 0) {
      this.addFloatingText(p.x, p.y - 28, `-${finalDmg}`, '#ff948d', 14, true);
    }

    if (p.hp <= 0) {
      // DMN_03 Immortal Demon Body: cheat death if gauge >= 50!
      if (p.upgrades.includes('DMN_03') && p.demonGauge >= 50 && p.demonUltTimer <= 0) {
        p.demonGauge = 0;
        p.demonUltDuration = 5.0;
        p.demonUltTimer = 5.0;
        p.demonUltBonusTime = 0;
        p.hp = Math.max(1, Math.round(p.maxHp * 0.25));
        p.invulnTimer = 1.2;
        this.demonUltRingX = p.x;
        this.demonUltRingY = p.y;
        this.demonUltRingDuration = 0.58;
        this.demonUltRingTimer = 0.58;
        soundEngine.playDemonUltCast();
        this.triggerTimedShake(12, 0.25);
        this.spawnBurst(p.x, p.y, '#e11d48', 32, 165);
        this.addFloatingText(p.x, p.y - 36, '不灭魔躯 · 强行降临!', '#fde047', 13, true);
        return;
      }
      soundEngine.cancelHeavyCharge();
      this.attackHeld = false;
      p.scytheCharging = false;
      p.scytheChargeTime = 0;
      p.demonUltTimer = 0;
      p.actionState = 'dead';
      p.actionDuration = 1.65;
      p.actionTimer = 1.65;
      p.currentAttack = null;
      p.bufferedAction = null;
      p.invulnTimer = 0;
      p.vx = 0;
      p.vy = 0;
      this.deathReason = inPactRecovery
        ? `死于「${sourceLabel}」（恶魔渊铁重剑恢复硬直期间未能及时抽身）`
        : `死于「${sourceLabel}」`;
      const hasDangerousCurse =
        p.demonAvatarActive ||
        p.contractCurse !== null ||
        p.upgrades.some((id) =>
          id === 'CRS_02' ||
          id === 'CRS_04' ||
          id === 'CRS_05' ||
          id === 'CRS_06' ||
          id === 'curse_glass_edge'
        ) ||
        sourceLabel.includes('契约') ||
        sourceLabel.includes('诅咒');
      const isBossDeath =
        DUNGEON_ROOMS[this.roomIndex]?.type === 'boss' ||
        sourceLabel.includes('瓦伦') ||
        sourceLabel.includes('芬里尔');
      const lastDeathReason: 'curse' | 'boss' | 'normal' = hasDangerousCurse
        ? 'curse'
        : isBossDeath
          ? 'boss'
          : 'normal';
      this.meta.story = {
        ...this.meta.story,
        deathCount: this.meta.story.deathCount + 1,
        lastDeathReason,
      };
      saveMetaProgression(this.meta);
      this.heldKeys.clear();
      this.emitHud();
    }
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;

      if (
        proj.life <= 0 ||
        proj.x < ARENA_BOUNDS.left ||
        proj.x > ARENA_BOUNDS.right ||
        proj.y < ARENA_BOUNDS.top ||
        proj.y > ARENA_BOUNDS.bottom
      ) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Check pillar hit
      let hitPillar = false;
      for (const pil of this.pillars) {
        if (Math.hypot(proj.x - pil.x, proj.y - pil.y) < pil.radius + proj.radius) {
          hitPillar = true;
          this.spawnBurst(proj.x, proj.y, proj.color, 6, 60);
          break;
        }
      }
      if (hitPillar) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (proj.fromPlayer) {
        // Optional homing guidance (SHD_08 千影连袭)
        if (proj.homing) {
          let best: EnemyEntity | null = null;
          let bestD = 260;
          for (const e of this.enemies) {
            if (e.state === 'dead' || proj.hitEnemyIds?.includes(e.id)) continue;
            const d = Math.hypot(e.x - proj.x, e.y - proj.y);
            if (d < bestD) {
              bestD = d;
              best = e;
            }
          }
          if (best) {
            const desired = Math.atan2(best.y - proj.y, best.x - proj.x);
            const cur = Math.atan2(proj.vy, proj.vx);
            const spd = Math.hypot(proj.vx, proj.vy);
            const next = cur + Math.max(-0.22, Math.min(0.22, angleDiff(desired, cur)));
            proj.vx = Math.cos(next) * spd;
            proj.vy = Math.sin(next) * spd;
          }
        }
        let removeProj = false;
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (!proj.hitEnemyIds) proj.hitEnemyIds = [];
          if (proj.hitEnemyIds.includes(e.id)) continue;
          if (Math.hypot(proj.x - e.x, proj.y - e.y) <= proj.radius + e.radius) {
            proj.hitEnemyIds.push(e.id);
            const ang = Math.atan2(proj.vy, proj.vx);
            this.damageEnemy(e, proj.damage, ang, 60, false, Boolean(proj.sourceName.includes('夜幕')), proj.hitId);
            this.spawnBurst(proj.x, proj.y, proj.color, 7, 75);
            if (proj.homing) {
              removeProj = true;
              break;
            }
          }
        }
        if (removeProj) {
          this.projectiles.splice(i, 1);
        }
      } else if (Math.hypot(proj.x - p.x, proj.y - p.y) < proj.radius + p.radius) {
        if (p.invulnTimer > 0) {
          this.checkSacredOathDodgeFulfillment(true);
          this.recordStat('totalPerfectDodges', 1);
          this.addFloatingText(p.x + 24, p.y - 38, '闪避箭矢', '#bae6fd', 10);
        } else {
          this.damagePlayer(proj.damage, proj.sourceName);
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  private checkRoomClearAndPortals(dt: number) {
    if (this.player.hp <= 0 || this.player.actionState === 'dead') return;
    const def = DUNGEON_ROOMS[this.roomIndex];
    const alive = this.enemies.some((e) => e.state !== 'dead');

    if (!this.roomCleared && !alive) {
      this.roomCleared = true;
      // Fixed room-clear sustain: restore 15% max HP on every cleared combat room
      const clearHeal = Math.max(1, Math.round(this.player.maxHp * 0.15));
      this.healPlayer(clearHeal);
      this.addFloatingText(this.player.x, this.player.y - 34, `+${clearHeal} 生命恢复`, '#4ADE80', 12.5, true);
      if (this.getAltarLevel('DIV_A5') > 0) {
        const halfHp = Math.ceil(this.player.maxHp * 0.5);
        if (this.player.hp < halfHp) {
          const heal = halfHp - this.player.hp;
          this.healPlayer(heal);
          this.addFloatingText(this.player.x, this.player.y - 38, `不灭圣域 +${heal} HP`, '#D8B86B', 11, true);
        }
      }
      const bstB3Lv = this.getAltarLevel('BST_B3');
      if (bstB3Lv > 0) {
        const heal = Math.round(this.player.maxHp * (0.08 * bstB3Lv));
        if (heal > 0) {
          this.healPlayer(heal);
          this.addFloatingText(this.player.x, this.player.y - 52, `野性复苏 +${heal} HP`, '#84965B', 10, true);
        }
      }
      if (this.roomIndex === DUNGEON_ROOMS.length - 1) {
        // Wait briefly before transitioning to VICTORY; rewards are granted only if player remains alive
        this.draftWaitTimer = 1.5;
      } else {
        // Spawn both room-clear rewards & immediately open the northern portal
        this.rewardAltarAvailable = true;
        this.rewardChestAvailable = true;
        this.portalOpen = true;
        this.draftPrompted = true;
        this.showBanner('区域已肃清 · 可领取净化祭坛与恶魔宝箱，或步入传送门', 3.0);
      }
      this.emitHud();
    }

    if (this.roomCleared && !this.draftPrompted && this.roomIndex === DUNGEON_ROOMS.length - 1) {
      this.draftWaitTimer -= dt;
      if (this.draftWaitTimer <= 0) {
        this.draftPrompted = true;
        // Final Boss Defeated -> Victory! Award all 3 independent altar resources
        const abyssDepth = this.getAbyssDepth();
        this.meta.runsCompleted += 1;
        const victorySouls = Math.round(50 * (1 + abyssDepth * 0.15));
        this.meta.souls += victorySouls;
        this.player.soulsEarned += victorySouls;
        this.awardOriginResources(50, this.player.form);
        this.checkAchievements();
        saveMetaProgression(this.meta);
        this.finalizeLockboxExtraction(true);
        this.screen = 'VICTORY';
        this.heldKeys.clear();
        this.attackHeld = false;
        this.player.scytheCharging = false;
        this.player.scytheChargeTime = 0;
        this.emitHud();
      }
    }

    // Auto-enter northern portal when walking into it once open
    if (this.portalOpen && this.roomIndex < DUNGEON_ROOMS.length - 1) {
      const distPortal = Math.hypot(this.player.x - LOGICAL_WIDTH / 2, this.player.y - (ARENA_BOUNDS.top + 4));
      if (distPortal < 26) {
        this.loadRoom(this.roomIndex + 1);
      }
    }
  }

  private constrainToArena(ent: { x: number; y: number; radius: number }): {
    hit: boolean;
    nx: number;
    ny: number;
  } {
    let hit = false;
    let nx = 0;
    let ny = 0;

    if (ent.x < ARENA_BOUNDS.left + ent.radius) {
      ent.x = ARENA_BOUNDS.left + ent.radius;
      hit = true;
      nx += 1;
    } else if (ent.x > ARENA_BOUNDS.right - ent.radius) {
      ent.x = ARENA_BOUNDS.right - ent.radius;
      hit = true;
      nx -= 1;
    }

    if (ent.y < ARENA_BOUNDS.top + ent.radius) {
      ent.y = ARENA_BOUNDS.top + ent.radius;
      hit = true;
      ny += 1;
    } else if (ent.y > ARENA_BOUNDS.bottom - ent.radius) {
      ent.y = ARENA_BOUNDS.bottom - ent.radius;
      hit = true;
      ny -= 1;
    }

    for (const pil of this.pillars) {
      const dx = ent.x - pil.x;
      const dy = ent.y - pil.y;
      const dist = Math.hypot(dx, dy);
      const minDist = ent.radius + pil.radius;
      if (dist > 0.001 && dist < minDist) {
        const pnx = dx / dist;
        const pny = dy / dist;
        ent.x = pil.x + pnx * minDist;
        ent.y = pil.y + pny * minDist;
        hit = true;
        nx += pnx;
        ny += pny;
      }
    }

    if (hit) {
      const len = Math.hypot(nx, ny);
      if (len > 0.001) {
        nx /= len;
        ny /= len;
      }
    }
    return { hit, nx, ny };
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      const life = 0.25 + Math.random() * 0.25;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 1.5 + Math.random() * 2,
        color,
        alpha: 1,
        life,
        maxLife: life,
      });
    }
  }

  private addFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    size = 10,
    isCrit = false,
    shake = false
  ) {
    let offsetX = 0;
    let offsetY = 0;
    let overlapCount = 0;
    for (const ft of this.floatingTexts) {
      if (Math.abs(ft.x - x) < 42 && Math.abs(ft.y - (y + offsetY)) < 15) {
        overlapCount += 1;
        offsetY -= 14;
      }
    }
    if (overlapCount > 0) {
      offsetX = (overlapCount % 2 === 0 ? 1 : -1) * Math.min(18, 7 * overlapCount);
    }
    this.floatingTexts.push({
      x: x + offsetX,
      y: y + offsetY,
      vy: isCrit ? -34 : -24,
      text,
      color,
      size,
      life: shake ? 1.05 : isCrit ? 0.85 : 0.65,
      maxLife: shake ? 1.05 : isCrit ? 0.85 : 0.65,
      isCrit,
      shake,
    });
  }

  private addMeleeCritText(x: number, y: number, text: string, hitAngle: number) {
    let offsetX = 0;
    let offsetY = 0;
    let overlapCount = 0;
    for (const ft of this.floatingTexts) {
      if (Math.abs(ft.x - x) < 48 && Math.abs(ft.y - (y + offsetY)) < 20) {
        overlapCount += 1;
        offsetY -= 19;
      }
    }
    if (overlapCount > 0) {
      offsetX = (overlapCount % 2 === 0 ? 1 : -1) * Math.min(24, 9 * overlapCount);
    }
    // Launch oversized melee crit numbers diagonally upward-right so they clear left-side 破防失衡！ callouts
    const side = Math.cos(hitAngle) >= 0 ? 1 : 0.85;
    const vx = 36 + side * (10 + Math.random() * 14);
    const angle = 0.08 + Math.random() * 0.05;
    this.floatingTexts.push({
      x: x + offsetX + 14 + Math.random() * 6,
      y: y + offsetY - 8,
      vx,
      vy: -98 - Math.random() * 16,
      gravity: 158,
      angle,
      text,
      color: '#FFE45E',
      size: 19,
      life: 1.02,
      maxLife: 1.02,
      isCrit: true,
      shake: false,
      style: 'melee_crit',
      seed: Math.random() * 1000,
    });
  }

  private spawnMicroBloodSplatter(x: number, y: number, hitAngle: number, scale = 1) {
    const palette = ['#7f1d1d', '#991b1b', '#b91c1c', '#dc2626', '#e11d48'];
    const dropCount = Math.round(16 * Math.min(1.3, scale));
    for (let i = 0; i < dropCount; i++) {
      // Cluster ~70% of droplets along melee slash direction, ~30% as stray micro mist
      const isDirected = i < dropCount * 0.72;
      const spread = isDirected ? (Math.random() - 0.5) * 1.15 : (Math.random() - 0.5) * Math.PI * 2;
      const ang = hitAngle + spread;
      const spd = (isDirected ? 95 + Math.random() * 145 : 42 + Math.random() * 88) * scale;
      const life = 0.42 + Math.random() * 0.36;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 7,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.78,
        z: 4 + Math.random() * 8,
        vz: (72 + Math.random() * 108) * scale,
        gravity: 480,
        size: (1.35 + Math.random() * 2.05) * Math.min(1.2, scale),
        color: palette[i % palette.length],
        alpha: 1,
        life,
        maxLife: life,
        kind: 'blood_drop',
      });
    }
    // Fine crimson-gold glint sparks mixed in with the splatter
    for (let i = 0; i < 4; i++) {
      const ang = hitAngle + (Math.random() - 0.5) * 1.6;
      const spd = (105 + Math.random() * 95) * scale;
      const life = 0.18 + Math.random() * 0.14;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.85,
        size: 1.4 + Math.random() * 1.5,
        color: i % 2 === 0 ? '#fde047' : '#fb7185',
        alpha: 1,
        life,
        maxLife: life,
        kind: 'glow',
      });
    }
  }

  private spawnKnockbackImpactVfx(
    x: number,
    y: number,
    hitAngle: number,
    scale = 1,
    mode: 'normal' | 'elite' | 'elite_hit_player' = 'normal',
    isMajor = false
  ) {
    const isEliteStyle = mode !== 'normal';
    const isPlayerStruck = mode === 'elite_hit_player';
    const isCrypt = DUNGEON_ROOMS[this.roomIndex]?.theme === 'crypt';

    // 1. Expanding kinetic clash ring at exact blade/armor contact point
    const ringLife = isMajor ? 0.24 : 0.18;
    this.particles.push({
      x,
      y,
      vx: Math.cos(hitAngle) * 18,
      vy: Math.sin(hitAngle) * 12,
      size: (isEliteStyle ? 11 : 8.5) * scale,
      growRate: (isMajor ? 165 : 125) * scale,
      rot: hitAngle,
      color: isPlayerStruck ? '#FF1E42' : isMajor ? '#FFE45E' : isEliteStyle ? '#FF5400' : '#f8fafc',
      alpha: isMajor ? 0.95 : 0.75,
      life: ringLife,
      maxLife: ringLife,
      kind: 'impact_ring',
    });

    // 2. Sharp velocity-aligned metallic clash spark needles (tangent + knockback cone)
    const sparkCount = Math.round((isEliteStyle ? (isMajor ? 14 : 10) : 6) * Math.min(1.25, scale));
    for (let i = 0; i < sparkCount; i++) {
      // Mix forward knockback sparks with wide perpendicular weapon-clash tangent sparks
      const isTangent = i < sparkCount * 0.42;
      const baseAng = isTangent
        ? hitAngle + (i % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5) + (Math.random() - 0.5) * 0.52
        : hitAngle + (Math.random() - 0.5) * 1.1;
      const spd = (isTangent ? 145 + Math.random() * 140 : 115 + Math.random() * 165) * scale;
      const life = 0.22 + Math.random() * 0.18;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 5,
        y: y + (Math.random() - 0.5) * 4,
        vx: Math.cos(baseAng) * spd,
        vy: Math.sin(baseAng) * spd * 0.82,
        z: 5 + Math.random() * 6,
        vz: (65 + Math.random() * 88) * scale,
        gravity: 460,
        size: (1.7 + Math.random() * 1.8) * Math.min(1.2, scale),
        color: isPlayerStruck
          ? i % 3 === 0
            ? '#FFE45E'
            : '#FF1E42'
          : i % 3 === 0
            ? '#FFFBEB'
            : i % 3 === 1
              ? '#FFE45E'
              : '#FF5400',
        alpha: 1,
        life,
        maxLife: life,
        kind: 'spark_streak',
      });
    }

    // 3. Directional low-lying floor dust plume kicked opposite the knockback impact
    const dustCount = isEliteStyle ? (isMajor ? 7 : 5) : 3;
    const dustColor = isEliteStyle
      ? isCrypt
        ? '#9d8fb8'
        : '#d2b89a'
      : isCrypt
        ? '#8a82a2'
        : '#baa991';
    for (let i = 0; i < dustCount; i++) {
      const ang = hitAngle + Math.PI + (Math.random() - 0.5) * 1.35;
      const spd = (32 + Math.random() * 62) * scale;
      const life = 0.34 + Math.random() * 0.2;
      this.particles.push({
        x: x + Math.cos(hitAngle) * (Math.random() * 6),
        y: y + 8 + (Math.random() - 0.5) * 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.72,
        size: (4.2 + Math.random() * 4.2) * scale,
        growRate: 18 + Math.random() * 12,
        color: dustColor,
        alpha: isEliteStyle ? 0.42 : 0.3,
        life,
        maxLife: life,
        kind: 'dust',
      });
    }

    // 4. Micro bouncing obsidian / iron armor chips on elite & boss melee collisions
    if (isEliteStyle) {
      const chipCount = isMajor ? 6 : 4;
      const chipPalette = ['#27242e', '#4c4654', '#8c6d46', '#7f1d1d'];
      for (let i = 0; i < chipCount; i++) {
        const ang = hitAngle + (Math.random() - 0.5) * 1.85;
        const spd = (90 + Math.random() * 115) * scale;
        const life = 0.38 + Math.random() * 0.24;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.78,
          z: 6 + Math.random() * 6,
          vz: (88 + Math.random() * 98) * scale,
          gravity: 500,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 22,
          size: (1.5 + Math.random() * 1.6) * Math.min(1.2, scale),
          color: chipPalette[i % chipPalette.length],
          alpha: 1,
          life,
          maxLife: life,
          kind: 'debris',
        });
      }
    }
  }

  private spawnGroundSlamVfx(
    x: number,
    y: number,
    hitAngle: number,
    scale = 1,
    isWallSlam = false
  ) {
    const isCrypt = DUNGEON_ROOMS[this.roomIndex]?.theme === 'crypt';
    const debrisPalette = isCrypt
      ? ['#646175', '#4c485e', '#3f3c4c']
      : ['#8c8275', '#6b6257', '#574f46'];
    const dustColor = isCrypt ? '#8a82a2' : '#baa991';
    const crackColor = isCrypt ? '#0f0d14' : '#171412';
    const rimColor = isCrypt ? '#4c485e' : '#6b6257';

    // 1. Short-lived radial ground crack decal elongated along impact direction
    const branchCount = isWallSlam ? 5 : 6 + (Math.random() < 0.5 ? 1 : 0);
    const radius = (isWallSlam ? 20 : 28) * scale;
    const branches: Array<Array<{ x: number; y: number }>> = [];
    for (let i = 0; i < branchCount; i++) {
      const baseSpread = (i / branchCount) * Math.PI * 2;
      const ang = hitAngle + baseSpread + (Math.random() - 0.5) * 0.35;
      const forwardBias = 0.78 + Math.max(0, Math.cos(ang - hitAngle)) * 0.52;
      const len = radius * forwardBias * (0.72 + Math.random() * 0.48);
      const pts: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
      const segs = 3 + (Math.random() < 0.45 ? 1 : 0);
      let cx = 0;
      let cy = 0;
      for (let s = 1; s <= segs; s++) {
        const t = s / segs;
        const jitter = (Math.random() - 0.5) * 0.55;
        const stepLen = (len / segs) * (0.85 + Math.random() * 0.3);
        cx += Math.cos(ang + jitter) * stepLen;
        cy += Math.sin(ang + jitter) * stepLen * 0.72; // slight 3/4 oblique foreshortening
        pts.push({ x: cx, y: cy });
        if (s === 2 && t < 0.8 && Math.random() < 0.55) {
          const forkAng = ang + (Math.random() < 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.45);
          const forkLen = len * (0.28 + Math.random() * 0.18);
          branches.push([
            { x: cx, y: cy },
            { x: cx + Math.cos(forkAng) * forkLen, y: cy + Math.sin(forkAng) * forkLen * 0.72 },
          ]);
        }
      }
      branches.push(pts);
    }

    const crackLife = isWallSlam ? 1.85 : 2.35;
    this.groundCracks.push({
      x,
      y,
      angle: hitAngle,
      radius,
      crackColor,
      rimColor,
      life: crackLife,
      maxLife: crackLife,
      branches,
    });
    if (this.groundCracks.length > 14) {
      this.groundCracks.shift();
    }

    // 2. Bouncing stone debris chunks flying along impact cone
    const debrisCount = Math.round((isWallSlam ? 9 : 12) * Math.min(1.25, scale));
    for (let i = 0; i < debrisCount; i++) {
      const wide = i >= debrisCount - 3;
      const spread = wide ? (Math.random() - 0.5) * Math.PI * 2 : (Math.random() - 0.5) * 1.9;
      const ang = hitAngle + spread;
      const spd = (wide ? 45 + Math.random() * 55 : 85 + Math.random() * 110) * scale;
      const life = 0.48 + Math.random() * 0.34;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.78,
        z: 2 + Math.random() * 4,
        vz: (95 + Math.random() * 115) * scale,
        gravity: 440,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 18,
        size: (1.9 + Math.random() * 2.3) * Math.min(1.25, scale),
        color: debrisPalette[i % debrisPalette.length],
        alpha: 1,
        life,
        maxLife: life,
        kind: 'debris',
      });
    }

    // 3. Expanding low-lying floor dust puffs
    const dustCount = Math.round((isWallSlam ? 6 : 8) * Math.min(1.2, scale));
    for (let i = 0; i < dustCount; i++) {
      const ang =
        i < dustCount * 0.6
          ? hitAngle + (Math.random() - 0.5) * 1.7
          : (i / dustCount) * Math.PI * 2 + Math.random() * 0.4;
      const spd = (24 + Math.random() * 48) * scale;
      const life = 0.44 + Math.random() * 0.28;
      this.particles.push({
        x: x + Math.cos(ang) * (4 + Math.random() * 6),
        y: y + Math.sin(ang) * (3 + Math.random() * 4),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.72,
        size: (5 + Math.random() * 4.5) * scale,
        growRate: 18 + Math.random() * 14,
        color: dustColor,
        alpha: isCrypt ? 0.38 : 0.42,
        life,
        maxLife: life,
        kind: 'dust',
      });
    }

    // 4. Warm sparks accent on wall-slam rebound
    if (isWallSlam) {
      for (let i = 0; i < 6; i++) {
        const ang = hitAngle + (Math.random() - 0.5) * 1.4;
        const spd = 95 + Math.random() * 90;
        const life = 0.22 + Math.random() * 0.16;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 1.8 + Math.random() * 1.8,
          color: i % 2 === 0 ? '#fbbf24' : '#f5f0e6',
          alpha: 1,
          life,
          maxLife: life,
          kind: 'glow',
        });
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;

      if (pt.kind === 'debris') {
        const g = pt.gravity ?? 440;
        pt.vz = (pt.vz ?? 0) - g * dt;
        pt.z = (pt.z ?? 0) + pt.vz * dt;
        if (pt.z <= 0) {
          pt.z = 0;
          pt.vz = -pt.vz * 0.42;
          pt.vx *= 0.65;
          pt.vy *= 0.65;
          pt.vrot = (pt.vrot ?? 0) * 0.6;
        }
        pt.rot = (pt.rot ?? 0) + (pt.vrot ?? 0) * dt;
        pt.vx *= Math.pow(0.45, dt);
        pt.vy *= Math.pow(0.45, dt);
        pt.life -= dt;
        const ratio = Math.max(0, pt.life / pt.maxLife);
        pt.alpha = ratio < 0.35 ? ratio / 0.35 : 1;
      } else if (pt.kind === 'dust') {
        pt.vx *= Math.pow(0.12, dt);
        pt.vy *= Math.pow(0.12, dt);
        pt.size += (pt.growRate ?? 18) * dt;
        pt.life -= dt;
        const ratio = Math.max(0, pt.life / pt.maxLife);
        pt.alpha = ratio * 0.42;
      } else if (pt.kind === 'blood_drop') {
        const g = pt.gravity ?? 480;
        const wasAirborne = (pt.z ?? 0) > 0.5 || (pt.vz ?? 0) > 0;
        if (wasAirborne) {
          pt.vz = (pt.vz ?? 0) - g * dt;
          pt.z = (pt.z ?? 0) + pt.vz * dt;
          if (pt.z <= 0) {
            pt.z = 0;
            pt.vz = 0;
            pt.vx *= 0.22;
            pt.vy *= 0.22;
          } else {
            pt.vx *= Math.pow(0.55, dt);
            pt.vy *= Math.pow(0.55, dt);
          }
        } else {
          pt.vx *= Math.pow(0.06, dt);
          pt.vy *= Math.pow(0.06, dt);
        }
        pt.life -= dt;
        const ratio = Math.max(0, pt.life / pt.maxLife);
        pt.alpha = ratio < 0.32 ? ratio / 0.32 : 0.95;
      } else if (pt.kind === 'spark_streak') {
        const g = pt.gravity ?? 460;
        pt.vz = (pt.vz ?? 0) - g * dt;
        pt.z = (pt.z ?? 0) + pt.vz * dt;
        if (pt.z <= 0) {
          pt.z = 0;
          pt.vz = -pt.vz * 0.38;
          pt.vx *= 0.72;
          pt.vy *= 0.72;
        } else {
          pt.vx *= Math.pow(0.42, dt);
          pt.vy *= Math.pow(0.42, dt);
        }
        pt.life -= dt;
        pt.alpha = Math.max(0, pt.life / pt.maxLife);
      } else if (pt.kind === 'impact_ring') {
        pt.vx *= Math.pow(0.08, dt);
        pt.vy *= Math.pow(0.08, dt);
        pt.size += (pt.growRate ?? 140) * dt;
        pt.life -= dt;
        const ratio = Math.max(0, pt.life / pt.maxLife);
        pt.alpha = Math.pow(ratio, 0.8);
      } else {
        pt.vx *= Math.pow(0.15, dt);
        pt.vy *= Math.pow(0.15, dt);
        pt.life -= dt;
        pt.alpha = Math.max(0, pt.life / pt.maxLife);
      }

      if (pt.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.groundCracks.length - 1; i >= 0; i--) {
      this.groundCracks[i].life -= dt;
      if (this.groundCracks[i].life <= 0) {
        this.groundCracks.splice(i, 1);
      }
    }
  }

  private updateFloatingTexts(dt: number) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      if (ft.vx) {
        ft.x += ft.vx * dt;
        ft.vx *= Math.pow(0.22, dt);
      }
      ft.y += ft.vy * dt;
      if (ft.gravity) {
        ft.vy += ft.gravity * dt;
        if (ft.vy > -10) ft.vy = -10;
      } else {
        ft.vy *= Math.pow(0.25, dt);
      }
      if (ft.angle) {
        ft.angle *= Math.pow(0.18, dt);
      }
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  private updateSlashArcs(dt: number) {
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) {
        this.slashArcs.splice(i, 1);
      }
    }
    for (let i = this.critFlashes.length - 1; i >= 0; i--) {
      this.critFlashes[i].life -= dt;
      if (this.critFlashes[i].life <= 0) {
        this.critFlashes.splice(i, 1);
      }
    }
  }

  public getSnapshot(): HudSnapshot {
    const p = this.player;
    const def = DUNGEON_ROOMS[this.roomIndex];
    const bossEntity = this.enemies.find((e) => e.isBoss && e.state !== 'dead') ?? null;

    return {
      screen: this.screen,
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      form: p.form,
      weapon: p.weapon,
      canSwitchWeapon: this.canSwitchWeaponNow(),
      scytheChargeProgress: p.scytheCharging
        ? Math.min(1, p.scytheChargeTime / (p.demonUltTimer > 0 ? 0.2 : 0.4))
        : 0,
      roomIndex: this.roomIndex,
      totalRooms: DUNGEON_ROOMS.length,
      floor: def.floor,
      floorName: def.floorName,
      roomName: def.roomName,
      roomType: def.type,
      roomCleared: this.roomCleared,
      rewardAltarAvailable: this.rewardAltarAvailable,
      rewardChestAvailable: this.rewardChestAvailable,
      rewardChestSouls: p.upgrades.includes('CRS_01') ? 60 : 40,
      soulsEarned: p.soulsEarned,
      kills: p.kills,
      instinctStacks: p.instinctStacks,
      instinctTimer: p.instinctTimer,
      instinctMaxTimer: p.upgrades.includes('beh_instinct_grace') ? 1.85 : WOLF_INSTINCT_WINDOW,
      enhancedReady: p.enhancedReady,
      oathState: p.oathState,
      oathTimer: p.oathTimer,
      oathMaxTimer: p.upgrades.includes('beh_oath_echo') ? 3.6 : SACRED_JUDGMENT_WINDOW,
      pactDebtTimer: p.pactDebtTimer,
      isRecoveryLocked: p.actionState === 'recovery' && !this.canCancelRecovery(),
      dodgeCooldown: p.dodgeCooldown,
      heavyCooldown: p.heavyCooldown,
      skillECooldown: p.skillECooldown,
      switchCooldown: p.switchCooldown,
      primaryElement: p.primaryElement,
      secondaryElement: p.secondaryElement,
      upgrades: p.upgrades
        .map((id) => UPGRADE_POOL.find((u) => u.id === id))
        .filter((u): u is UpgradeDef => Boolean(u)),
      loadoutTags: [...p.loadoutTags],
      lockboxCount: p.lockbox.length,
      lockboxSealed: p.lockboxSealed,
      curse: p.curse,
      curseTier: this.getCurseTier(),
      corruptionStage: this.getCorruptionStage(),
      contractCurse: p.contractCurse,
      demonAvatarActive: p.demonAvatarActive,
      demonGauge: Math.round(p.demonGauge),
      demonUltTimer: p.demonUltTimer,
      demonUltDuration: p.demonUltDuration,
      strippedAffixLabel: p.strippedAffixKey ? MECHANISM_AFFIX_POOL[p.strippedAffixKey].label : null,
      canPurify: (p.contractCurse !== null || p.curse > 0) && this.meta.souls >= this.getEffectivePurifyCost(),
      canDevour: p.contractCurse !== null && !p.contractCurse.devoured,
      canSacrificeAffix:
        this.getLoadoutItems().flatMap((g) => g.affixes).some((a) => a.key !== p.strippedAffixKey),
      purifyCost: this.getEffectivePurifyCost(),
      shield: p.shield,
      ghostStepTimer: p.ghostStepTimer,
      nightfallTimer: p.nightfallTimer,
      safeHealDisabled: p.upgrades.includes('CRS_01'),
      blindRageActive: p.upgrades.includes('CRS_04'),
      activeSynergies: this.getActiveSynergies(),
      ironGuardTimer: p.ironGuardTimer,
      nearbyLoot: this.getNearbyGearDrop()?.gear ?? null,
      boss: bossEntity
        ? {
            name: bossEntity.name,
            subtitle:
              bossEntity.kind === 'boss_wolf_king'
                ? bossEntity.phase === 1
                  ? '第一阶段 · 狩猎者'
                  : bossEntity.phase === 2
                    ? '第二阶段 · 追猎者'
                    : '最终阶段 · 深渊之王'
                : bossEntity.phase === 1
                  ? '第一阶段 · 重甲队长'
                  : '第二阶段 · 魔翼化身',
            hp: Math.ceil(bossEntity.hp),
            maxHp: bossEntity.maxHp,
            phase: bossEntity.phase,
            stagger: Math.round(bossEntity.staggerGauge),
            maxStagger: bossEntity.maxStagger,
          }
        : null,
      draftOptions: this.draftOptions,
      draftMatchIds: this.draftMatchIds,
      draftRerollCost: this.getEffectiveRerollCost(),
      draftRerolled: this.draftRerolled,
      totalSouls: this.meta.souls,
      extractionSummary: this.extractionSummary,
      deathReason: this.deathReason,
      bannerText: this.bannerText,
      achievementToast: this.achievementToast,
      abyssDepth: this.getAbyssDepth(),
      abyssPacts: [...(this.meta.abyssPacts ?? [])],
      altarSnapshotPoints: {
        divine: getOriginActivePoints(this.runTalentSnapshot, 'divine'),
        demon: getOriginActivePoints(this.runTalentSnapshot, 'demon'),
        beast: getOriginActivePoints(this.runTalentSnapshot, 'beast'),
      },
      gamepadConnected: this.gamepadConnected,
      hitboxDebug: this.settings.hitboxDebug,
    };
  }

  public emitHud() {
    this.onHudSync?.(this.getSnapshot());
  }
}
