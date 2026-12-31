import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import { Modals } from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { GameEngine } from './game/engine';
import { AbyssPactKey, AccessibilitySettings, AltarNodeId, HudSnapshot, LoadoutSlot, MetaProgression, OriginId, PowerForm, WeaponType } from './game/types';

export default function App() {
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [meta, setMeta] = useState<MetaProgression | null>(null);
  const [settings, setSettings] = useState<AccessibilitySettings>({
    muted: false,
    reduceFlash: false,
    reduceShake: false,
    hitstopEnabled: true,
    hitboxDebug: false,
  });

  if (!engineRef.current) {
    engineRef.current = new GameEngine();
  }

  useEffect(() => {
    const engine = engineRef.current!;
    engine.setHudSync(setHud);
    setHud(engine.getSnapshot());
    setMeta({ ...engine.meta });
    setSettings({ ...engine.settings });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (engine.screen === 'TITLE_MENU') {
        if ((e.code === 'Enter' || e.code === 'Space') && !document.querySelector('[data-camp-modal="true"]')) {
          const activeEl = document.activeElement as HTMLElement | null;
          if (
            activeEl &&
            activeEl !== document.body &&
            activeEl !== document.documentElement &&
            activeEl.closest('button, a, input, select, textarea, [role="button"], [tabindex]')
          ) {
            return;
          }
          e.preventDefault();
          engine.startNewRun('human');
          setMeta({ ...engine.meta });
        }
        return;
      }

      if (e.code === 'F3' || e.code === 'Tab') {
        e.preventDefault();
        engine.toggleHitboxDebug();
        setSettings({ ...engine.settings });
        return;
      }

      if (e.code === 'Escape') {
        if (engine.screen === 'PLAYING') {
          engine.setScreen('PAUSED');
        } else if (engine.screen === 'PAUSED') {
          engine.setScreen('PLAYING');
        }
        return;
      }

      if (engine.screen !== 'PLAYING') return;

      // Held movement keys
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        engine.heldKeys.add(e.code);
        return;
      }

      // Edge-triggered combat & interaction inputs
      if (e.code === 'Space' || e.code === 'ShiftLeft') {
        e.preventDefault();
        engine.triggerActionInput('DODGE');
      } else if (e.code === 'KeyJ') {
        engine.setAttackHeld(true);
        engine.triggerActionInput('ATTACK');
      } else if (e.code === 'KeyQ' || e.code === 'KeyK') {
        engine.triggerActionInput('HEAVY');
      } else if (e.code === 'KeyE') {
        engine.triggerActionInput('SKILL_E');
      } else if (e.code === 'KeyR') {
        engine.switchPlayerForm();
      } else if (e.code === 'Digit1') {
        engine.switchWeapon('dagger');
      } else if (e.code === 'Digit2') {
        engine.switchWeapon('claws');
      } else if (e.code === 'Digit3') {
        engine.switchWeapon('scythe');
      } else if (e.code === 'KeyF' || e.code === 'Enter') {
        engine.triggerActionInput('INTERACT');
      } else if (e.code === 'KeyV') {
        engine.triggerDemonUltimate();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engine.heldKeys.delete(e.code);
      if (e.code === 'KeyJ') {
        engine.setAttackHeld(false);
      }
    };

    const onBlur = () => {
      engine.heldKeys.clear();
      engine.setAttackHeld(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      engine.setHudSync(undefined);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const syncMetaAndSettings = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setMeta({ ...engine.meta });
    setSettings({ ...engine.settings });
  }, []);

  const handleStartRun = useCallback((form: PowerForm, weapon?: WeaponType) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.startNewRun(form, weapon);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleBuyUpgrade = useCallback((key: 'vitality' | 'keenEdge' | 'swiftStep') => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.buyMetaUpgrade(key);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleEquipGear = useCallback((gearId: string, preferredSlot?: LoadoutSlot) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.equipMetaGear(gearId, preferredSlot);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleUnequipSlot = useCallback((slot: LoadoutSlot) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.unequipMetaSlot(slot);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleSalvageGear = useCallback((gearId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.salvageMetaGear(gearId);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleReforgeGear = useCallback((gearId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.reforgeMetaGear(gearId);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleMarkDialogueSeen = useCallback((dialogueId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.markDialogueSeen(dialogueId);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleRollBaseReforge = useCallback((gearId: string) => {
    const engine = engineRef.current;
    if (!engine) return null;
    const res = engine.rollBaseStatReforge(gearId);
    syncMetaAndSettings();
    return res;
  }, [syncMetaAndSettings]);

  const handleApplyBaseReforge = useCallback((gearId: string, nextRoll: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.applyBaseStatReforge(gearId, nextRoll);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleTemperGear = useCallback((gearId: string) => {
    const engine = engineRef.current;
    if (!engine) return false;
    const ok = engine.temperMetaGear(gearId);
    syncMetaAndSettings();
    return ok;
  }, [syncMetaAndSettings]);

  const handleUpdateSettings = useCallback((patch: Partial<AccessibilitySettings>) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.updateSettings(patch);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleClaimAchievement = useCallback((id: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.claimAchievement(id);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleToggleAbyssPact = useCallback((key: AbyssPactKey) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.toggleAbyssPact(key);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleUnlockAltarNode = useCallback((id: AltarNodeId) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.unlockAltarNode(id);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleToggleAltarNodeActive = useCallback((id: AltarNodeId, delta: 1 | -1) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.toggleAltarNodeActive(id, delta);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleSaveAltarPreset = useCallback((origin: OriginId, slotIdx: 0 | 1 | 2) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.saveAltarPreset(origin, slotIdx);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleApplyAltarPreset = useCallback((origin: OriginId, slotIdx: 0 | 1 | 2) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.applyAltarPreset(origin, slotIdx);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleClearAltarActive = useCallback((origin: OriginId) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.clearOriginActive(origin);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleResetAltarOrigin = useCallback((origin: OriginId) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.resetAltarOrigin(origin);
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleToggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.toggleMute();
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  const handleReturnTitle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setupTitleShowcase();
    syncMetaAndSettings();
  }, [syncMetaAndSettings]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#060508]">
      <GameCanvas engineRef={engineRef} />

      {hud && hud.screen === 'TITLE_MENU' && meta && (
        <TitleScreen
          meta={meta}
          settings={settings}
          onStartRun={handleStartRun}
          onBuyUpgrade={handleBuyUpgrade}
          onEquipGear={handleEquipGear}
          onUnequipSlot={handleUnequipSlot}
          onSalvageGear={handleSalvageGear}
          onReforgeGear={handleReforgeGear}
          onRollBaseReforge={handleRollBaseReforge}
          onApplyBaseReforge={handleApplyBaseReforge}
          onTemperGear={handleTemperGear}
          onMarkDialogueSeen={handleMarkDialogueSeen}
          onClaimAchievement={handleClaimAchievement}
          onToggleAbyssPact={handleToggleAbyssPact}
          onUnlockAltarNode={handleUnlockAltarNode}
          onToggleAltarNodeActive={handleToggleAltarNodeActive}
          onSaveAltarPreset={handleSaveAltarPreset}
          onApplyAltarPreset={handleApplyAltarPreset}
          onClearAltarActive={handleClearAltarActive}
          onResetAltarOrigin={handleResetAltarOrigin}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {hud && hud.screen !== 'TITLE_MENU' && (
        <GameHUD
          hud={hud}
          muted={settings.muted}
          onToggleMute={handleToggleMute}
          onToggleHitboxDebug={() => {
            engineRef.current?.toggleHitboxDebug();
            syncMetaAndSettings();
          }}
          onPause={() => engineRef.current?.setScreen(hud.screen === 'PAUSED' ? 'PLAYING' : 'PAUSED')}
          onTriggerUlt={() => engineRef.current?.triggerDemonUltimate()}
          onSwitchWeapon={(w) => engineRef.current?.switchWeapon(w)}
          onClaimRewardAltar={() => engineRef.current?.claimRewardAltar()}
          onClaimRewardChest={() => engineRef.current?.claimRewardChest()}
        />
      )}

      {hud && (
        <Modals
          hud={hud}
          onResume={() => engineRef.current?.setScreen('PLAYING')}
          onRestart={() => engineRef.current?.startNewRun('human')}
          onReturnTitle={handleReturnTitle}
          onSelectPower={(form) => engineRef.current?.selectPowerForm(form)}
          onChooseDraft={(id) => engineRef.current?.chooseDraftUpgrade(id)}
          onRerollDraft={() => engineRef.current?.rerollDraft()}
          onChooseRest={(act) => engineRef.current?.chooseRestAction(act)}
        />
      )}
    </main>
  );
}
