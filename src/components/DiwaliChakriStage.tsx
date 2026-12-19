import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { musicEngine } from '../lib/musicEngine.ts';

export interface ChakriBurstEvent {
  id: number;
  x: number;
  y: number;
}

interface ChakriWheelState {
  startX: number;
  startY: number;
  x: number;
  y: number;
  angle: number;
  life: number;
  travelFrames: number;
  maxLife: number;
  paletteIdx: number;
}

interface ChakriSpark {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const CHAKRI_PALETTES = [
  ['#FFF8DC', '#FFD166', '#FF9F1C', '#FF4D6D'],
  ['#FFFFFF', '#FFE066', '#2EC4B6', '#FF8C00'],
  ['#FFF4CC', '#F7DC79', '#FF5C8A', '#FFB703'],
];

/**
 * High-FPS Canvas Layer rendering one graceful Diwali Zameen Chakri at a time.
 * Launches from the pressed button, glides cleanly to the center of the screen,
 * spins smoothly with golden twin-nozzle spiral sparks, and notifies parent when done.
 */
export const DiwaliChakriCanvas: React.FC<{
  burstEvent: ChakriBurstEvent | null;
  onActiveChange?: (active: boolean) => void;
}> = ({ burstEvent, onActiveChange }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeWheelRef = useRef<ChakriWheelState | null>(null);
  const sparksRef = useRef<ChakriSpark[]>([]);
  const animIdRef = useRef<number | null>(null);
  const onActiveChangeRef = useRef(onActiveChange);
  onActiveChangeRef.current = onActiveChange;

  useEffect(() => {
    if (!burstEvent) return;
    // Only one Chakri at a time; ignore if one is already spinning
    if (activeWheelRef.current) return;

    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const cw = rect?.width || document.documentElement.clientWidth || window.innerWidth;
    const ch = rect?.height || document.documentElement.clientHeight || window.innerHeight;
    const offsetX = rect?.left || 0;
    const offsetY = rect?.top || 0;

    const startX =
      typeof burstEvent.x === 'number' && burstEvent.x > 0
        ? burstEvent.x - offsetX
        : cw / 2;
    const startY =
      typeof burstEvent.y === 'number' && burstEvent.y > 0
        ? burstEvent.y - offsetY
        : ch / 2;

    activeWheelRef.current = {
      startX,
      startY,
      x: startX,
      y: startY,
      angle: Math.random() * Math.PI * 2,
      life: 0,
      travelFrames: 38, // ~0.63s graceful glide into screen center
      maxLife: 252, // ~4.2s total, synced cleanly with spin audio
      paletteIdx: burstEvent.id % CHAKRI_PALETTES.length,
    };
    onActiveChangeRef.current?.(true);
  }, [burstEvent]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cw = canvas.clientWidth || document.documentElement.clientWidth || window.innerWidth;
    let ch = canvas.clientHeight || document.documentElement.clientHeight || window.innerHeight;

    const resize = () => {
      cw = canvas.clientWidth || document.documentElement.clientWidth || window.innerWidth;
      ch = canvas.clientHeight || document.documentElement.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const tick = () => {
      const nextCw = canvas.clientWidth || cw;
      const nextCh = canvas.clientHeight || ch;
      if (nextCw !== cw || nextCh !== ch) {
        resize();
      }
      ctx.clearRect(0, 0, cw, ch);

      const wh = activeWheelRef.current;
      const sparks = sparksRef.current;

      if (wh) {
        wh.life += 1;
        const progress = wh.life / wh.maxLife;
        const palette = CHAKRI_PALETTES[wh.paletteIdx];
        const intensity =
          progress < 0.12
            ? 0.45 + (progress / 0.12) * 0.55
            : progress < 0.8
            ? 1
            : Math.max(0, 1 - (progress - 0.8) / 0.2);

        // Smooth glide from button coordinates into the exact center of the viewport
        const centerX = cw / 2;
        const centerY = ch / 2;
        if (wh.life <= wh.travelFrames) {
          const t = wh.life / wh.travelFrames;
          const ease = 1 - Math.pow(1 - t, 3);
          wh.x = wh.startX + (centerX - wh.startX) * ease;
          wh.y = wh.startY + (centerY - wh.startY) * ease - Math.sin(t * Math.PI) * 28;
        } else {
          wh.x = centerX;
          wh.y = centerY;
        }

        // Smooth, crisp visible rotation right in the center
        const spinSpeed =
          progress < 0.16
            ? 0.22 + (progress / 0.16) * 0.26
            : progress < 0.8
            ? 0.48
            : Math.max(0.08, 0.48 * (1 - (progress - 0.8) / 0.2));
        wh.angle += spinSpeed;

        // Emit silky twin-nozzle spiral comet sparks
        const sparksPerFrame = progress < 0.85 ? 7 : 2;
        for (let s = 0; s < sparksPerFrame; s++) {
          if (sparks.length > 550) break;
          const nozzleAngle = wh.angle + (s % 2 === 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.16;
          const tangentAngle = nozzleAngle + Math.PI / 2;
          const speed = (2.8 + Math.random() * 4.6) * (0.65 + intensity * 0.55);
          const radius = 18;
          const sx = wh.x + Math.cos(nozzleAngle) * radius;
          const sy = wh.y + Math.sin(nozzleAngle) * radius;

          sparks.push({
            x: sx,
            y: sy,
            px: sx,
            py: sy,
            vx: Math.cos(tangentAngle) * speed,
            vy: Math.sin(tangentAngle) * speed,
            life: 0,
            maxLife: 32 + Math.random() * 22,
            color: palette[(s + Math.floor(wh.life / 4)) % palette.length],
            size: 1.8 + Math.random() * 2.2,
          });
        }

        // Draw layered Diwali Zameen Chakri wheel
        ctx.save();
        ctx.translate(wh.x, wh.y);

        const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 48);
        halo.addColorStop(0, `rgba(255, 245, 200, ${0.92 * intensity})`);
        halo.addColorStop(0.38, `rgba(255, 185, 50, ${0.52 * intensity})`);
        halo.addColorStop(0.72, `rgba(255, 95, 45, ${0.22 * intensity})`);
        halo.addColorStop(1, 'rgba(255, 80, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, 48, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(wh.angle);

        ctx.fillStyle = `rgba(38, 16, 4, ${0.9 * intensity})`;
        ctx.beginPath();
        ctx.arc(0, 0, 18.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(255, 198, 72, ${0.94 * intensity})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 18.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 224, 120, ${0.98 * intensity})`;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 6.2; a += 0.25) {
          const r = 1.8 + a * 0.75;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        for (const offset of [0, Math.PI]) {
          const nx = Math.cos(offset) * 17.5;
          const ny = Math.sin(offset) * 17.5;
          ctx.fillStyle = `rgba(255, 255, 240, ${intensity})`;
          ctx.beginPath();
          ctx.arc(nx, ny, 3.0, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = `rgba(255, 255, 245, ${intensity})`;
        ctx.beginPath();
        ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (wh.life >= wh.maxLife) {
          activeWheelRef.current = null;
          onActiveChangeRef.current?.(false);
        }
      }

      // Render trailing sparks
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.px = sp.x;
        sp.py = sp.y;
        sp.vx *= 0.972;
        sp.vy = sp.vy * 0.972 + 0.04;
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life += 1;

        const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
        if (alpha <= 0.02) {
          sparks.splice(i, 1);
          continue;
        }

        ctx.strokeStyle = sp.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = sp.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sp.px, sp.py);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();

        if (alpha > 0.55) {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      animIdRef.current = window.requestAnimationFrame(tick);
    };

    animIdRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (animIdRef.current !== null) {
        window.cancelAnimationFrame(animIdRef.current);
      }
      window.removeEventListener('resize', resize);
      activeWheelRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[70] h-full w-full"
    />
  );
};

/**
 * Diwali Chakri Button.
 * Only shown when no Chakri is currently spinning; hides cleanly during spin
 * and reappears automatically once the active Chakri finishes.
 */
export const ChakriButton: React.FC<{
  onLaunch: (rect: { x: number; y: number }) => void;
  visible?: boolean;
  compact?: boolean;
}> = ({ onLaunch, visible = true, compact = false }) => {
  return (
    <AnimatePresence>
      {visible ? (
        <motion.button
          key="chakri-trigger-btn"
          type="button"
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.2 }}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.9 }}
          onClick={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            musicEngine.ensureContext();
            musicEngine.playChakriSpinSound();
            onLaunch({
              x: rect.left + rect.width / 2,
              y: rect.top + rect.height / 2,
            });
          }}
          className={`group/chakri relative overflow-hidden inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#FFB703]/75 bg-gradient-to-r from-[#2A1503] via-[#451E05] to-[#2C0E18] text-[#FFE89E] shadow-[0_0_18px_rgba(255,183,3,0.3)] hover:from-[#FFD166] hover:via-[#FF9F1C] hover:to-[#FF4D6D] hover:text-[#0A0A0C] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            compact ? 'px-3 py-2 text-xs font-semibold' : 'px-3.5 py-2.5 text-xs font-semibold'
          }`}
          title="Chakri chalayein"
        >
          <motion.span
            aria-hidden="true"
            animate={{ rotate: 360 }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'linear' }}
            className="flex items-center justify-center shrink-0"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
              <circle
                cx="12"
                cy="12"
                r="9"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeDasharray="3 2"
              />
              <path
                d="M12 12c0-1.5 1.5-2.5 2.8-2.2 2 .5 2.7 3 1.7 4.7-1.2 2.2-4.3 2.7-6.3 1.2-2.5-1.8-2.7-5.6-.7-7.8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <circle cx="12" cy="12" r="1.8" fill="currentColor" />
            </svg>
          </motion.span>
          <span>Chakri</span>
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
};
