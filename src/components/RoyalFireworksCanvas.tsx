import React, { useEffect, useRef } from 'react';
import { musicEngine } from '../lib/musicEngine.ts';

interface RoyalFireworksCanvasProps {
  /** Incremented whenever a new wave of sky-rockets should launch (e.g., on album open or button tap) */
  burstTrigger: number;
  /** Whether the landscape 3D book stage is currently active and not on the last page */
  active: boolean;
}

type BurstStyle = 'chrysanthemum' | 'willow' | 'double-ring' | 'peony-rainbow';

interface Rocket {
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  apexX: number;
  apexY: number;
  x: number;
  y: number;
  wobbleFreq: number;
  wobbleAmp: number;
  wobblePhase: number;
  elapsedMs: number;
  climbDurationMs: number;
  hangDurationMs: number;
  tier: 'high' | 'slow-apex';
  burstStyle: BurstStyle;
  palette: string[];
  trail: Array<{ x: number; y: number }>;
  tailEmitAccum: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  decay: number;
  size: number;
  drag: number;
  gravity: number;
  prevX: number;
  prevY: number;
  twinkle: boolean;
  isAscentEmber?: boolean;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

// Gorgeous Multi-Color Royal Jewel, Festive & 24K Gold Color Palettes
const ROYAL_FIREWORK_PALETTES: string[][] = [
  ['#FFD700', '#FF3B8D', '#00E5FF', '#A855F7', '#FFF3B0', '#FFFFFF'],
  ['#FF2A85', '#FF9E00', '#FFE600', '#00F5D4', '#FF758F', '#FFFFFF'],
  ['#00F5D4', '#38BDF8', '#C77DFF', '#FDE047', '#34D399', '#FFFFFF'],
  ['#C77DFF', '#FF4D6D', '#FFD700', '#00E5FF', '#FB7185', '#FFFFFF'],
  ['#FF6B00', '#FFD700', '#FF007F', '#38BDF8', '#A3E635', '#FFFFFF'],
];

const FESTIVAL_SPARK_COLORS: string[] = [
  '#FFD700',
  '#FF2A85',
  '#00E5FF',
  '#34D399',
  '#C77DFF',
  '#FF9E00',
  '#38BDF8',
  '#FB7185',
  '#FDE047',
];

const BURST_STYLES: BurstStyle[] = [
  'chrysanthemum',
  'willow',
  'double-ring',
  'peony-rainbow',
];

// High capacity limits so 5-7+ rapid taps launch a massive multi-rocket salvo without premature drops
const MAX_QUEUED_ROCKETS = 64;
const MAX_ACTIVE_ROCKETS = 48;
const MAX_ACTIVE_SPARKS = 1800;
const MAX_ACTIVE_RINGS = 32;

export const RoyalFireworksCanvas: React.FC<RoyalFireworksCanvasProps> = ({
  burstTrigger,
  active,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const launchQueueRef = useRef<Array<{ at: number; tier: 'high' | 'slow-apex' }>>([]);
  const wakeLoopRef = useRef<(() => void) | null>(null);
  const prevTriggerRef = useRef<number>(0);

  // Queue celebratory waves mixing towering top-of-sky rockets & graceful decelerating upper-sky rockets
  useEffect(() => {
    if (!active || burstTrigger <= 0) return;

    const now = performance.now();
    const isFirstWave = prevTriggerRef.current === 0 || launchQueueRef.current.length === 0;
    prevTriggerRef.current = burstTrigger;

    const wave: Array<{ delay: number; tier: 'high' | 'slow-apex' }> = isFirstWave
      ? [
          { delay: 40, tier: 'slow-apex' },
          { delay: 240, tier: 'high' },
          { delay: 480, tier: 'slow-apex' },
          { delay: 740, tier: 'high' },
          { delay: 1020, tier: 'slow-apex' },
          { delay: 1340, tier: 'high' },
          { delay: 1700, tier: 'high' },
        ]
      : [
          { delay: 15, tier: 'slow-apex' },
          { delay: 110, tier: 'high' },
          { delay: 230, tier: 'slow-apex' },
          { delay: 380, tier: 'high' },
          { delay: 560, tier: 'slow-apex' },
          { delay: 780, tier: 'high' },
        ];

    for (const item of wave) {
      if (launchQueueRef.current.length >= MAX_QUEUED_ROCKETS) {
        launchQueueRef.current.shift();
      }
      launchQueueRef.current.push({ at: now + item.delay, tier: item.tier });
    }
    // Keep chronological launch order when user taps 5-7 times rapidly
    launchQueueRef.current.sort((a, b) => a.at - b.at);

    if (wakeLoopRef.current) {
      wakeLoopRef.current();
    }
  }, [burstTrigger, active]);

  useEffect(() => {
    if (!active) {
      launchQueueRef.current = [];
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animFrameId = 0;
    let isRunning = false;
    let lastFrameTime = performance.now();

    const syncCanvasSize = () => {
      if (!canvas) return;
      const parent = canvas.parentElement;
      const nextW = parent?.clientWidth || window.innerWidth;
      const nextH = parent?.clientHeight || window.innerHeight;
      if (nextW > 0 && nextH > 0) {
        width = canvas.width = nextW;
        height = canvas.height = nextH;
      }
    };
    let width = (canvas.width = canvas.parentElement?.clientWidth || window.innerWidth);
    let height = (canvas.height = canvas.parentElement?.clientHeight || window.innerHeight);

    const ro =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(syncCanvasSize)
        : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);
    window.addEventListener('resize', syncCanvasSize);

    const rockets: Rocket[] = [];
    const sparks: SparkParticle[] = [];
    const rings: ShockwaveRing[] = [];

    const pushSpark = (spark: SparkParticle) => {
      if (sparks.length >= MAX_ACTIVE_SPARKS) {
        sparks.shift();
      }
      sparks.push(spark);
    };

    const spawnRocket = (tier: 'high' | 'slow-apex') => {
      // Never detonate a climbing rocket down low; if full, skip safely
      if (rockets.length >= MAX_ACTIVE_ROCKETS) return;

      musicEngine.playSkyShotLaunchSound();

      const palette =
        ROYAL_FIREWORK_PALETTES[
          Math.floor(Math.random() * ROYAL_FIREWORK_PALETTES.length)
        ];
      const burstStyle =
        BURST_STYLES[Math.floor(Math.random() * BURST_STYLES.length)];

      // Launch across a wide fan along the bottom edge so big multi-rocket salvos spread across the whole sky
      const sideBand = Math.random();
      const startX =
        sideBand < 0.36
          ? width * (0.06 + Math.random() * 0.26)
          : sideBand < 0.72
          ? width * (0.68 + Math.random() * 0.26)
          : width * (0.32 + Math.random() * 0.36);
      const startY = height + 8;

      // ALL rockets climb high into the upper sky — NEVER bursting low!
      // 'high' reaches top 6%–15% of sky; 'slow-apex' climbs to 15%–26% from top and slows dramatically
      const apexY =
        tier === 'high'
          ? height * (0.06 + Math.random() * 0.09)
          : height * (0.15 + Math.random() * 0.11);

      // Sweeping lateral curve across the sky (never a stiff straight elevator line!)
      const leanDir =
        startX < width * 0.35 ? 1 : startX > width * 0.65 ? -1 : Math.random() > 0.5 ? 1 : -1;
      const horizontalReach = leanDir * (width * (0.05 + Math.random() * 0.14));
      const apexX = Math.max(
        width * 0.07,
        Math.min(width * 0.93, startX + horizontalReach)
      );

      // Quadratic Bezier control point curves smoothly outward mid-flight
      const bow = leanDir * (width * (0.03 + Math.random() * 0.07)) * (Math.random() > 0.3 ? 1 : -1);
      const ctrlX = (startX + apexX) * 0.5 + bow;
      const ctrlY = startY * 0.42 + apexY * 0.58;

      const climbDurationMs =
        tier === 'high'
          ? 1720 + Math.random() * 380
          : 1520 + Math.random() * 340;
      const hangDurationMs = tier === 'slow-apex' ? 300 : 180;

      rockets.push({
        startX,
        startY,
        ctrlX,
        ctrlY,
        apexX,
        apexY,
        x: startX,
        y: startY,
        wobbleFreq: 16 + Math.random() * 10,
        wobbleAmp: 2.2 + Math.random() * 2.5,
        wobblePhase: Math.random() * Math.PI * 2,
        elapsedMs: 0,
        climbDurationMs,
        hangDurationMs,
        tier,
        burstStyle,
        palette,
        trail: [],
        tailEmitAccum: 0,
      });
    };

    const explodeRocket = (rocket: Rocket) => {
      musicEngine.playSkyShotBurstSound();

      const { x, y, palette, tier, burstStyle } = rocket;

      if (rings.length >= MAX_ACTIVE_RINGS) rings.shift();
      rings.push({
        x,
        y,
        radius: 6,
        maxRadius: tier === 'high' ? 120 + Math.random() * 35 : 95 + Math.random() * 30,
        color: palette[0],
        alpha: 0.78,
      });

      const isWillow = burstStyle === 'willow';
      const isDoubleRing = burstStyle === 'double-ring';
      const isRainbowPeony = burstStyle === 'peony-rainbow';
      const isHeavySalvo = rockets.length > 14;
      const outerCount = isHeavySalvo ? 30 : isRainbowPeony ? 44 : 40;
      const innerCount = isHeavySalvo ? 12 : isDoubleRing ? 20 : 15;
      const sprinkleCount = isHeavySalvo ? 10 : 18;

      // Trim oldest embers in one batch if close to cap
      const incoming = outerCount + innerCount + sprinkleCount;
      if (sparks.length + incoming > MAX_ACTIVE_SPARKS) {
        sparks.splice(0, sparks.length + incoming - MAX_ACTIVE_SPARKS);
      }

      // Gentle air drag + soft gravity + slow decay so bursts bloom slowly and shimmer across the sky
      const baseDrag = isWillow ? 0.980 : tier === 'slow-apex' ? 0.982 : 0.984;
      const baseGravity = isWillow ? 0.021 : tier === 'slow-apex' ? 0.013 : 0.016;

      for (let i = 0; i < outerCount; i++) {
        const angle = (Math.PI * 2 * i) / outerCount + (Math.random() - 0.5) * 0.1;
        const speed = (tier === 'high' ? 1.45 : 1.15) + Math.random() * 1.75;
        const color = isRainbowPeony
          ? FESTIVAL_SPARK_COLORS[(i + Math.floor(Math.random() * 3)) % FESTIVAL_SPARK_COLORS.length]
          : isWillow
          ? i % 4 === 0
            ? FESTIVAL_SPARK_COLORS[i % FESTIVAL_SPARK_COLORS.length]
            : i % 2 === 0
            ? '#FFF6D6'
            : '#FFD700'
          : palette[i % palette.length];

        sparks.push({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color,
          alpha: 1,
          decay: (isWillow ? 0.0048 : 0.0056) + Math.random() * 0.0028,
          size: isWillow ? 2.2 + Math.random() * 1.1 : 2.1 + Math.random() * 1.3,
          drag: baseDrag,
          gravity: baseGravity,
          twinkle: Math.random() > 0.35,
        });
      }

      for (let i = 0; i < innerCount; i++) {
        const angle = (Math.PI * 2 * i) / innerCount + (Math.random() - 0.5) * 0.08;
        const speed = isDoubleRing
          ? 0.85 + Math.random() * 0.45
          : 0.5 + Math.random() * 0.85;
        sparks.push({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color:
            isDoubleRing || isRainbowPeony
              ? FESTIVAL_SPARK_COLORS[(i + 2) % FESTIVAL_SPARK_COLORS.length]
              : palette[(i + 1) % palette.length],
          alpha: 1,
          decay: 0.0062 + Math.random() * 0.003,
          size: 1.8 + Math.random() * 0.9,
          drag: 0.982,
          gravity: 0.012,
          twinkle: true,
        });
      }

      // Extra wide-thrown multi-color twinkling jewel stars for lush colorful spread
      for (let i = 0; i < sprinkleCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.65 + Math.random() * 1.95;
        const color =
          FESTIVAL_SPARK_COLORS[
            Math.floor(Math.random() * FESTIVAL_SPARK_COLORS.length)
          ];
        sparks.push({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color,
          alpha: 0.96,
          decay: 0.0054 + Math.random() * 0.0032,
          size: 1.9 + Math.random() * 1.15,
          drag: 0.979,
          gravity: 0.018,
          twinkle: true,
        });
      }
    };

    const renderLoop = (now: number) => {
      const dtMs = Math.min(40, Math.max(4, now - lastFrameTime));
      const dtScale = dtMs / 16.667;
      lastFrameTime = now;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      let spawnedThisFrame = 0;
      while (
        launchQueueRef.current.length > 0 &&
        launchQueueRef.current[0].at <= now &&
        spawnedThisFrame < 5
      ) {
        const nextRocket = launchQueueRef.current.shift()!;
        spawnRocket(nextRocket.tier);
        spawnedThisFrame++;
      }

      // 1. Update & draw curved, fast-launch -> graceful slow-apex rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.elapsedMs += dtMs;

        const linearProgress = Math.min(1, r.elapsedMs / r.climbDurationMs);

        // Quartic ease-out: fast energetic blast-off at start, visibly decelerates as it nears top!
        const easePower = r.tier === 'slow-apex' ? 3.8 : 3.1;
        const t = 1 - Math.pow(1 - linearProgress, easePower);
        const invT = 1 - t;

        // Quadratic Bezier curved arc + organic flutter wobble that settles at apex
        const baseX =
          invT * invT * r.startX + 2 * invT * t * r.ctrlX + t * t * r.apexX;
        const baseY =
          invT * invT * r.startY + 2 * invT * t * r.ctrlY + t * t * r.apexY;

        const wobbleEnvelope = Math.sin(linearProgress * Math.PI);
        const swayX =
          Math.sin(linearProgress * r.wobbleFreq + r.wobblePhase) *
          r.wobbleAmp *
          wobbleEnvelope;

        r.x = baseX + swayX;
        r.y = baseY;

        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 14) r.trail.shift();

        // Shed sparkling tail embers during climb (slower/denser during fast climb, fading gently at apex)
        r.tailEmitAccum += dtScale * (1 - linearProgress * 0.65);
        if (r.tailEmitAccum >= 1.1 && linearProgress < 0.96) {
          r.tailEmitAccum = 0;
          pushSpark({
            x: r.x,
            y: r.y,
            prevX: r.x,
            prevY: r.y,
            vx: (Math.random() - 0.5) * 0.55,
            vy: 0.45 + Math.random() * 0.65,
            color: Math.random() > 0.35 ? '#FFD700' : '#FFF3B0',
            alpha: 0.85,
            decay: 0.036 + Math.random() * 0.02,
            size: 1.5 + Math.random() * 0.8,
            drag: 0.96,
            gravity: 0.03,
            twinkle: false,
            isAscentEmber: true,
          });
        }

        // Draw segmented tapered glowing tail
        if (r.trail.length > 1) {
          for (let seg = 1; seg < r.trail.length; seg++) {
            const p0 = r.trail[seg - 1];
            const p1 = r.trail[seg];
            const frac = seg / r.trail.length;
            ctx.globalAlpha = frac * 0.85;
            ctx.strokeStyle = seg > r.trail.length - 4 ? '#FFF8DC' : r.palette[0];
            ctx.lineWidth = 1.1 + frac * 2.1;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
        }

        // Bright glowing rocket head star
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(r.x, r.y, linearProgress >= 1 ? 2.4 : 3.1, 0, Math.PI * 2);
        ctx.fill();

        if (r.elapsedMs >= r.climbDurationMs + r.hangDurationMs) {
          explodeRocket(r);
          rockets.splice(i, 1);
        }
      }

      // 2. Update & draw expanding shockwave rings
      ctx.lineWidth = 1.8;
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.radius += (ring.maxRadius - ring.radius) * 0.055 * dtScale;
        ring.alpha *= Math.pow(0.942, dtScale);
        if (ring.alpha <= 0.03) {
          rings.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = ring.alpha;
        ctx.strokeStyle = ring.color;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3. Update & draw aerial burst sparks + twinkling starlight glints + ascent embers
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        const dragFactor = Math.pow(sp.drag, dtScale);
        sp.prevX = sp.x;
        sp.prevY = sp.y;
        sp.x += sp.vx * dtScale;
        sp.y += sp.vy * dtScale;
        sp.vx *= dragFactor;
        sp.vy = sp.vy * dragFactor + sp.gravity * dtScale;
        sp.alpha -= sp.decay * dtScale;

        if (sp.alpha <= 0.02) {
          sparks.splice(i, 1);
          continue;
        }

        // Subtle shimmer twinkle on late-stage sparks
        const flicker =
          sp.twinkle && sp.alpha < 0.55
            ? 0.5 + 0.5 * Math.sin(now * 0.035 + i)
            : 1;

        ctx.globalAlpha = Math.max(0, sp.alpha * flicker);
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = sp.size;
        ctx.beginPath();
        ctx.moveTo(sp.prevX, sp.prevY);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();
      }

      ctx.globalAlpha = 1;

      if (
        rockets.length === 0 &&
        sparks.length === 0 &&
        rings.length === 0 &&
        launchQueueRef.current.length === 0
      ) {
        ctx.clearRect(0, 0, width, height);
        isRunning = false;
        return;
      }

      animFrameId = requestAnimationFrame(renderLoop);
    };

    const startOrWakeLoop = () => {
      if (!isRunning) {
        isRunning = true;
        lastFrameTime = performance.now();
        animFrameId = requestAnimationFrame(renderLoop);
      }
    };

    wakeLoopRef.current = startOrWakeLoop;
    if (launchQueueRef.current.length > 0) {
      startOrWakeLoop();
    }

    return () => {
      isRunning = false;
      wakeLoopRef.current = null;
      cancelAnimationFrame(animFrameId);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', syncCanvasSize);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-40"
      aria-hidden="true"
    />
  );
};
