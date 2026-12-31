import type { OriginId } from './types';

// ───────────────────────────────────────────────────────────────────────────
// 1. 战斗动作资源化（Strategy Pattern · 等价于 CombatActionResource.gd）
//    切换「神圣誓约 / 恶魔契约 / 兽王传承」时只需替换 5 个槽位动作实例，
//    玩家主控制器无需修改一行代码。
// ───────────────────────────────────────────────────────────────────────────

export type ActionSlotKey = 'light' | 'heavy' | 'dodge' | 'skill' | 'ultimate';

export interface Vec2 {
  x: number;
  y: number;
}

export interface DamageContext {
  amount: number;
  isCrit: boolean;
  isMarked: boolean;
  origin: OriginId;
  sourceActionId: string;
}

export interface CombatActorHandle {
  id: string;
  position: Vec2;
  facing: Vec2;
  corruption: number;
  addBonusDamage: (multiplierDelta: number, reason: string) => void;
  removeBonusDamage?: (reason: string) => void;
  addShield: (amount: number) => void;
  reduceSkillCooldowns: (seconds: number) => void;
  triggerShockwave: (origin: Vec2, radius: number, damage: number, color: string) => void;
  triggerHitstop: (durationSec: number) => void;
  triggerScreenShake: (intensity: number) => void;
}

export interface ActionExecutionContext {
  comboStep?: number;
  direction: Vec2;
  targetPosition?: Vec2;
  bus?: CombatEventBus;
}

export interface CombatActionResource {
  readonly actionId: string;
  readonly slot: ActionSlotKey;
  readonly origin: OriginId;
  readonly label: string;
  readonly cooldown: number;
  readonly hitstopDuration: number;
  readonly screenShakeIntensity: number;
  readonly baseDamageMultiplier: number;
  execute: (actor: CombatActorHandle, context: ActionExecutionContext) => void;
}

export type OriginActionLoadout = Record<ActionSlotKey, CombatActionResource>;

function createAction(def: Omit<CombatActionResource, 'execute'> & {
  onExecute?: (actor: CombatActorHandle, context: ActionExecutionContext, action: CombatActionResource) => void;
}): CombatActionResource {
  const action: CombatActionResource = {
    actionId: def.actionId,
    slot: def.slot,
    origin: def.origin,
    label: def.label,
    cooldown: def.cooldown,
    hitstopDuration: def.hitstopDuration,
    screenShakeIntensity: def.screenShakeIntensity,
    baseDamageMultiplier: def.baseDamageMultiplier,
    execute(actor, context) {
      const bus = context.bus ?? combatEvents;

      if (action.slot === 'light') {
        bus.emit('attack_combo_step', {
          stepIndex: context.comboStep ?? 0,
          origin: actor.position,
          direction: context.direction,
        });
      } else if (action.slot === 'heavy') {
        bus.emit('heavy_attack', {
          actionResource: action,
          origin: actor.position,
          direction: context.direction,
        });
      } else if (action.slot === 'skill') {
        bus.emit('skill_cast', { skillResource: action });
      } else if (action.slot === 'dodge') {
        bus.emit('dodge_started', { direction: context.direction });
      } else if (action.slot === 'ultimate') {
        bus.emit('ultimate_started', { origin: actor.position });
      }

      def.onExecute?.(actor, context, action);
    },
  };
  return action;
}

export const ORIGIN_ACTION_LOADOUTS: Record<OriginId, OriginActionLoadout> = {
  divine: {
    light: createAction({
      actionId: 'divine_light_slash',
      slot: 'light',
      origin: 'divine',
      label: '圣光剑击',
      cooldown: 0.22,
      hitstopDuration: 0.028,
      screenShakeIntensity: 1.8,
      baseDamageMultiplier: 1.0,
    }),
    heavy: createAction({
      actionId: 'divine_heavy_smite',
      slot: 'heavy',
      origin: 'divine',
      label: '圣裁劈斩',
      cooldown: 0.9,
      hitstopDuration: 0.048,
      screenShakeIntensity: 3.4,
      baseDamageMultiplier: 1.85,
    }),
    dodge: createAction({
      actionId: 'divine_phase_step',
      slot: 'dodge',
      origin: 'divine',
      label: '辉光步',
      cooldown: 0.65,
      hitstopDuration: 0,
      screenShakeIntensity: 0,
      baseDamageMultiplier: 0,
    }),
    skill: createAction({
      actionId: 'divine_radiant_dash',
      slot: 'skill',
      origin: 'divine',
      label: '耀光突进',
      cooldown: 3.2,
      hitstopDuration: 0.036,
      screenShakeIntensity: 2.6,
      baseDamageMultiplier: 1.4,
    }),
    ultimate: createAction({
      actionId: 'divine_sanctum_liberation',
      slot: 'ultimate',
      origin: 'divine',
      label: '圣辉天罚',
      cooldown: 22,
      hitstopDuration: 0.065,
      screenShakeIntensity: 5.0,
      baseDamageMultiplier: 3.2,
    }),
  },
  demon: {
    light: createAction({
      actionId: 'demon_blood_cleave',
      slot: 'light',
      origin: 'demon',
      label: '魔焰斩击',
      cooldown: 0.24,
      hitstopDuration: 0.034,
      screenShakeIntensity: 2.4,
      baseDamageMultiplier: 1.12,
    }),
    heavy: createAction({
      actionId: 'demon_hell_slam',
      slot: 'heavy',
      origin: 'demon',
      label: '魔焰重击',
      cooldown: 1.0,
      hitstopDuration: 0.056,
      screenShakeIntensity: 4.5,
      baseDamageMultiplier: 2.1,
    }),
    dodge: createAction({
      actionId: 'demon_ember_blink',
      slot: 'dodge',
      origin: 'demon',
      label: '烬影闪',
      cooldown: 0.62,
      hitstopDuration: 0,
      screenShakeIntensity: 0.8,
      baseDamageMultiplier: 0,
    }),
    skill: createAction({
      actionId: 'demon_rift_lunge',
      slot: 'skill',
      origin: 'demon',
      label: '渊裂突进斩',
      cooldown: 3.0,
      hitstopDuration: 0.042,
      screenShakeIntensity: 3.2,
      baseDamageMultiplier: 1.65,
    }),
    ultimate: createAction({
      actionId: 'demon_soul_liberation',
      slot: 'ultimate',
      origin: 'demon',
      label: '魔魂解放',
      cooldown: 20,
      hitstopDuration: 0.072,
      screenShakeIntensity: 6.2,
      baseDamageMultiplier: 3.6,
    }),
  },
  beast: {
    light: createAction({
      actionId: 'beast_claw_rend',
      slot: 'light',
      origin: 'beast',
      label: '双爪撕裂',
      cooldown: 0.16,
      hitstopDuration: 0.024,
      screenShakeIntensity: 1.9,
      baseDamageMultiplier: 0.92,
    }),
    heavy: createAction({
      actionId: 'beast_fang_maul',
      slot: 'heavy',
      origin: 'beast',
      label: '狼皇碎咬',
      cooldown: 0.82,
      hitstopDuration: 0.045,
      screenShakeIntensity: 3.6,
      baseDamageMultiplier: 1.9,
    }),
    dodge: createAction({
      actionId: 'beast_wild_leap',
      slot: 'dodge',
      origin: 'beast',
      label: '荒古扑跃',
      cooldown: 0.56,
      hitstopDuration: 0,
      screenShakeIntensity: 0.6,
      baseDamageMultiplier: 0,
    }),
    skill: createAction({
      actionId: 'beast_howl_charge',
      slot: 'skill',
      origin: 'beast',
      label: '狂猎冲锋',
      cooldown: 2.8,
      hitstopDuration: 0.036,
      screenShakeIntensity: 2.8,
      baseDamageMultiplier: 1.5,
    }),
    ultimate: createAction({
      actionId: 'beast_alpha_awakening',
      slot: 'ultimate',
      origin: 'beast',
      label: '兽王降临',
      cooldown: 21,
      hitstopDuration: 0.06,
      screenShakeIntensity: 5.2,
      baseDamageMultiplier: 3.3,
    }),
  },
};

export function getOriginActionLoadout(origin: OriginId): OriginActionLoadout {
  return ORIGIN_ACTION_LOADOUTS[origin];
}

// ───────────────────────────────────────────────────────────────────────────
// 2. 战斗事件总线（Observer Pattern · 等价于 CombatEvents Autoload）
//    动作仅负责发出信号，不关心任何塔罗牌细节。
// ───────────────────────────────────────────────────────────────────────────

export interface CombatEventMap {
  attack_combo_step: { stepIndex: number; origin: Vec2; direction: Vec2 };
  heavy_attack: { actionResource: CombatActionResource; origin: Vec2; direction: Vec2 };
  attack_hit: { targetId: string; damageInfo: DamageContext };
  enemy_killed: { targetId: string; position: Vec2; isMarked: boolean };
  skill_cast: { skillResource: CombatActionResource };
  dodge_started: { direction: Vec2 };
  dodge_perfect: { position: Vec2 };
  ultimate_started: { origin: Vec2 };
  ultimate_ended: { position: Vec2 };
  vow_fulfilled: { vowId: string };
  corruption_changed: { current: number };
}

type EventHandler<K extends keyof CombatEventMap> = (payload: CombatEventMap[K]) => void;

export class CombatEventBus {
  private readonly listeners = new Map<keyof CombatEventMap, Set<(payload: never) => void>>();

  on<K extends keyof CombatEventMap>(event: K, handler: EventHandler<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as (payload: never) => void);
    return () => this.off(event, handler);
  }

  off<K extends keyof CombatEventMap>(event: K, handler: EventHandler<K>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(handler as (payload: never) => void);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  emit<K extends keyof CombatEventMap>(event: K, payload: CombatEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    for (const fn of Array.from(set)) {
      (fn as EventHandler<K>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const combatEvents = new CombatEventBus();

// ───────────────────────────────────────────────────────────────────────────
// 3. 12 张塔罗牌即插即用效果节点（TarotEffectBase & TarotContainer）
//    挂载时自动订阅所需信号，卸载时自动断开，杜绝 if-else 耦合。
// ───────────────────────────────────────────────────────────────────────────

export abstract class TarotEffectBase {
  abstract readonly tarotId: string;
  abstract readonly tarotName: string;
  protected actor: CombatActorHandle | null = null;
  private unsubscribers: Array<() => void> = [];

  mount(actor: CombatActorHandle, bus: CombatEventBus = combatEvents): void {
    this.unmount();
    this.actor = actor;
    this.bindEvents(bus);
  }

  unmount(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.actor = null;
  }

  protected listen<K extends keyof CombatEventMap>(
    bus: CombatEventBus,
    event: K,
    handler: EventHandler<K>
  ): void {
    this.unsubscribers.push(bus.on(event, handler));
  }

  protected abstract bindEvents(bus: CombatEventBus): void;
}

export class ChariotTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_CHARIOT';
  readonly tarotName = '战车';
  protected bindEvents(bus: CombatEventBus): void {
    this.listen(bus, 'attack_combo_step', ({ stepIndex, origin }) => {
      if (stepIndex === 2 && this.actor) {
        this.actor.triggerShockwave(origin, 72, 26, '#F2C97D');
      }
    });
  }
}

export class StrengthTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_STRENGTH';
  readonly tarotName = '力量';
  private static readonly MAX_STACKS = 5;
  private stacks = 0;

  protected bindEvents(bus: CombatEventBus): void {
    this.stacks = 0;
    this.listen(bus, 'attack_hit', ({ damageInfo }) => {
      if (damageInfo.isCrit && this.actor && this.stacks < StrengthTarotEffect.MAX_STACKS) {
        this.stacks += 1;
        this.actor.addBonusDamage(0.08, this.tarotId);
      }
    });
  }

  override unmount(): void {
    if (this.stacks > 0) {
      this.actor?.removeBonusDamage?.(this.tarotId);
      this.stacks = 0;
    }
    super.unmount();
  }
}

export class DeathTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_DEATH';
  readonly tarotName = '死神';
  protected bindEvents(bus: CombatEventBus): void {
    this.listen(bus, 'enemy_killed', ({ position, isMarked }) => {
      if (isMarked && this.actor) {
        this.actor.triggerShockwave(position, 96, 48, '#FF2A4B');
      }
    });
  }
}

export class MagicianTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_MAGICIAN';
  readonly tarotName = '魔术师';
  protected bindEvents(bus: CombatEventBus): void {
    this.listen(bus, 'skill_cast', () => {
      this.actor?.reduceSkillCooldowns(0.6);
    });
  }
}

export class HermitTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_HERMIT';
  readonly tarotName = '隐士';
  protected bindEvents(bus: CombatEventBus): void {
    this.listen(bus, 'dodge_started', () => {
      this.actor?.addShield(14);
    });
  }
}

export class MoonTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_MOON';
  readonly tarotName = '月亮';
  protected bindEvents(bus: CombatEventBus): void {
    this.listen(bus, 'dodge_perfect', ({ position }) => {
      this.actor?.triggerShockwave(position, 88, 34, '#3898FF');
    });
  }
}

export class WheelOfFortuneTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_WHEEL';
  readonly tarotName = '命运之轮';
  protected bindEvents(bus: CombatEventBus): void {
    this.listen(bus, 'dodge_perfect', () => {
      this.actor?.reduceSkillCooldowns(1.2);
    });
  }
}

export class SunTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_SUN';
  readonly tarotName = '太阳';
  protected bindEvents(bus: CombatEventBus): void {
    this.listen(bus, 'ultimate_started', ({ origin }) => {
      this.actor?.triggerShockwave(origin, 130, 56, '#FFB82E');
    });
  }
}

export class TowerTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_TOWER';
  readonly tarotName = '高塔';
  protected bindEvents(bus: CombatEventBus): void {
    this.listen(bus, 'ultimate_ended', ({ position }) => {
      this.actor?.triggerShockwave(position, 148, 72, '#A349FF');
    });
  }
}

export class DevilTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_DEVIL';
  readonly tarotName = '恶魔';
  private thresholdActive = false;

  protected bindEvents(bus: CombatEventBus): void {
    this.thresholdActive = false;
    if (this.actor && this.actor.corruption >= 50) {
      this.thresholdActive = true;
      this.actor.addBonusDamage(0.18, this.tarotId);
    }
    this.listen(bus, 'corruption_changed', ({ current }) => {
      if (!this.actor) return;
      if (current >= 50 && !this.thresholdActive) {
        this.thresholdActive = true;
        this.actor.addBonusDamage(0.18, this.tarotId);
      } else if (current < 50 && this.thresholdActive) {
        this.thresholdActive = false;
        this.actor.removeBonusDamage?.(this.tarotId);
      }
    });
  }

  override unmount(): void {
    if (this.thresholdActive) {
      this.actor?.removeBonusDamage?.(this.tarotId);
      this.thresholdActive = false;
    }
    super.unmount();
  }
}

export class JudgementTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_JUDGEMENT';
  readonly tarotName = '审判';
  private static readonly MAX_STACKS = 3;
  private stacks = 0;

  protected bindEvents(bus: CombatEventBus): void {
    this.stacks = 0;
    this.listen(bus, 'vow_fulfilled', () => {
      if (!this.actor) return;
      this.actor.addShield(28);
      if (this.stacks < JudgementTarotEffect.MAX_STACKS) {
        this.stacks += 1;
        this.actor.addBonusDamage(0.15, this.tarotId);
      }
    });
  }

  override unmount(): void {
    if (this.stacks > 0) {
      this.actor?.removeBonusDamage?.(this.tarotId);
      this.stacks = 0;
    }
    super.unmount();
  }
}

export class EmperorTarotEffect extends TarotEffectBase {
  readonly tarotId = 'TAROT_EMPEROR';
  readonly tarotName = '皇帝';
  private static readonly MAX_STACKS = 5;
  private stacks = 0;

  protected bindEvents(bus: CombatEventBus): void {
    this.stacks = 0;
    this.listen(bus, 'vow_fulfilled', () => {
      this.actor?.reduceSkillCooldowns(2.0);
    });
    this.listen(bus, 'attack_hit', ({ damageInfo }) => {
      if (damageInfo.isMarked && this.actor && this.stacks < EmperorTarotEffect.MAX_STACKS) {
        this.stacks += 1;
        this.actor.addBonusDamage(0.1, this.tarotId);
      }
    });
  }

  override unmount(): void {
    if (this.stacks > 0) {
      this.actor?.removeBonusDamage?.(this.tarotId);
      this.stacks = 0;
    }
    super.unmount();
  }
}

export const INITIAL_TAROT_EFFECT_REGISTRY: Record<string, () => TarotEffectBase> = {
  TAROT_CHARIOT: () => new ChariotTarotEffect(),
  TAROT_STRENGTH: () => new StrengthTarotEffect(),
  TAROT_DEATH: () => new DeathTarotEffect(),
  TAROT_MAGICIAN: () => new MagicianTarotEffect(),
  TAROT_HERMIT: () => new HermitTarotEffect(),
  TAROT_MOON: () => new MoonTarotEffect(),
  TAROT_WHEEL: () => new WheelOfFortuneTarotEffect(),
  TAROT_SUN: () => new SunTarotEffect(),
  TAROT_TOWER: () => new TowerTarotEffect(),
  TAROT_DEVIL: () => new DevilTarotEffect(),
  TAROT_JUDGEMENT: () => new JudgementTarotEffect(),
  TAROT_EMPEROR: () => new EmperorTarotEffect(),
};

export class TarotContainer {
  private readonly mounted = new Map<string, TarotEffectBase>();
  private actor: CombatActorHandle | null = null;
  private bus: CombatEventBus;

  constructor(bus: CombatEventBus = combatEvents) {
    this.bus = bus;
  }

  attachActor(actor: CombatActorHandle): void {
    this.actor = actor;
    for (const effect of this.mounted.values()) {
      effect.mount(actor, this.bus);
    }
  }

  equip(effect: TarotEffectBase): void {
    this.unequip(effect.tarotId);
    this.mounted.set(effect.tarotId, effect);
    if (this.actor) {
      effect.mount(this.actor, this.bus);
    }
  }

  equipById(tarotId: string): boolean {
    const factory = INITIAL_TAROT_EFFECT_REGISTRY[tarotId];
    if (!factory) return false;
    this.equip(factory());
    return true;
  }

  unequip(tarotId: string): void {
    const existing = this.mounted.get(tarotId);
    if (!existing) return;
    existing.unmount();
    this.mounted.delete(tarotId);
  }

  clear(): void {
    for (const effect of this.mounted.values()) {
      effect.unmount();
    }
    this.mounted.clear();
  }

  listEquippedIds(): string[] {
    return Array.from(this.mounted.keys());
  }
}
