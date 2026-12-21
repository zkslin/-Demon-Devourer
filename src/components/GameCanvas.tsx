import React, { useEffect, useRef } from 'react';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../game/data';
import { GameEngine } from '../game/engine';
import { renderGame } from '../game/renderer';

interface GameCanvasProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
}

const RENDER_SCALE = 2; // 1280x720 HD-2D render target over 640x360 logical combat plane

export const GameCanvas: React.FC<GameCanvasProps> = ({ engineRef }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      const engine = engineRef.current;
      if (engine) {
        engine.step(rawDt);
        renderGame(ctx, engine, RENDER_SCALE);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [engineRef]);

  const updateMousePos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    engine.mouseX = ((e.clientX - rect.left) / rect.width) * LOGICAL_WIDTH;
    engine.mouseY = ((e.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT;
    engine.hasMouseMoved = true;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    updateMousePos(e);
    if (engine.screen !== 'PLAYING') return;

    if (e.button === 0) {
      engine.setAttackHeld(true);
      engine.triggerActionInput('ATTACK');
    } else if (e.button === 2) {
      engine.triggerActionInput('HEAVY');
    }
  };

  useEffect(() => {
    const releaseAttack = () => {
      engineRef.current?.setAttackHeld(false);
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) releaseAttack();
    };
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', releaseAttack);
    return () => {
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', releaseAttack);
    };
  }, [engineRef]);

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-[#060508] overflow-hidden">
      <canvas
        ref={canvasRef}
        width={LOGICAL_WIDTH * RENDER_SCALE}
        height={LOGICAL_HEIGHT * RENDER_SCALE}
        onMouseMove={updateMousePos}
        onMouseDown={handleMouseDown}
        onContextMenu={(e) => e.preventDefault()}
        className="w-full h-full object-contain max-w-full max-h-full aspect-video cursor-crosshair"
      />
    </div>
  );
};
