import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';

interface PicsineHeartEnvelopeSvgProps {
  /** 'intro' plays the full draw -> snap -> tilt -> heartbeat -> wordmark choreography; 'loader' plays an instant beating-heart loop */
  mode?: 'intro' | 'loader';
  className?: string;
}

/**
 * The official Picsine Gold Envelope + Joining Broken Heart + ECG + PICSINE animated SVG emblem.
 * Uses unique per-instance SVG IDs so multiple instances can coexist cleanly without ID collisions.
 */
export const PicsineHeartEnvelopeSvg: React.FC<PicsineHeartEnvelopeSvgProps> = ({
  mode = 'intro',
  className = 'w-[min(90vw,540px)] h-auto overflow-visible',
}) => {
  const rawId = useId().replace(/:/g, '');
  const ids = {
    gold: `pl-gold-${rawId}`,
    goldHeart: `pl-goldHeart-${rawId}`,
    glowG: `pl-glowG-${rawId}`,
    flashG: `pl-flashG-${rawId}`,
    glossG: `pl-glossG-${rawId}`,
    heartClip: `pl-heartClip-${rawId}`,
    star: `pl-star-${rawId}`,
    wm: `pl-wm-${rawId}`,
    wmMask: `pl-wmMask-${rawId}`,
  };

  return (
    <svg
      className={`picsine-logo-svg ${mode === 'intro' ? 'pl-play' : 'pl-loader'} ${className}`}
      viewBox="380 170 860 780"
      role="img"
      aria-label="Picsine logo: gold envelope sealed with a beating heart"
    >
      <defs>
        <linearGradient
          id={ids.gold}
          gradientUnits="userSpaceOnUse"
          x1="430"
          y1="0"
          x2="1190"
          y2="0"
          spreadMethod="reflect"
        >
          <stop offset="0" stopColor="#9a7a38" />
          <stop offset=".35" stopColor="#f4e0a6" />
          <stop offset=".68" stopColor="#d4a64a" />
          <stop offset="1" stopColor="#a88540" />
          <animateTransform
            attributeName="gradientTransform"
            type="translate"
            from="0 0"
            to="1520 0"
            dur="7.5s"
            repeatCount="indefinite"
          />
        </linearGradient>

        <linearGradient
          id={ids.goldHeart}
          gradientUnits="userSpaceOnUse"
          x1="750"
          y1="500"
          x2="870"
          y2="624"
        >
          <stop offset="0" stopColor="#c9a24a" />
          <stop offset=".42" stopColor="#f6e4ac" />
          <stop offset=".72" stopColor="#d4a64a" />
          <stop offset="1" stopColor="#b8903c" />
        </linearGradient>

        <radialGradient id={ids.glowG}>
          <stop offset="0" stopColor="#f2d58a" stopOpacity=".78" />
          <stop offset=".5" stopColor="#d4a64a" stopOpacity=".28" />
          <stop offset="1" stopColor="#d4a64a" stopOpacity="0" />
        </radialGradient>

        <radialGradient id={ids.flashG}>
          <stop offset="0" stopColor="#fff6d6" />
          <stop offset="1" stopColor="#f2d58a" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={ids.glossG} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff8dc" stopOpacity="0" />
          <stop offset=".5" stopColor="#fffaf0" stopOpacity=".85" />
          <stop offset="1" stopColor="#fff8dc" stopOpacity="0" />
        </linearGradient>

        <clipPath id={ids.heartClip}>
          <path d="M809 523 C795 498 750 498 750 541 C750 576 785 606 809 624 C833 606 869 576 869 541 C869 498 823 498 809 523 Z" />
        </clipPath>

        <path
          id={ids.star}
          d="M0 -9 L2.2 -2.2 L9 0 L2.2 2.2 L0 9 L-2.2 2.2 L-9 0 L-2.2 -2.2Z"
          fill="#fff6d6"
        />

        <g
          id={ids.wm}
          fontFamily="Cinzel,'Trajan Pro',Georgia,serif"
          fontSize="96"
          textAnchor="middle"
          fill="#fff"
        >
          <text x="511" y="890">P</text>
          <text x="605" y="890">I</text>
          <text x="703" y="890">C</text>
          <text x="803" y="890">S</text>
          <text x="891" y="890">I</text>
          <text x="985" y="890">N</text>
          <text x="1098" y="890">E</text>
        </g>

        <mask id={ids.wmMask} maskUnits="userSpaceOnUse" x="470" y="780" width="680" height="150">
          <use href={`#${ids.wm}`} />
        </mask>
      </defs>

      <g className="pl-float">
        <rect
          className="pl-draw"
          style={{ '--d': '1.05s', '--t': '0.05s' } as React.CSSProperties}
          pathLength={1}
          x="438.5"
          y="229.5"
          width="742"
          height="513"
          rx="36"
          fill="none"
          stroke={`url(#${ids.gold})`}
          strokeWidth="17"
          strokeLinejoin="round"
        />
        <path
          className="pl-draw"
          style={{ '--d': '0.68s', '--t': '0.72s' } as React.CSSProperties}
          pathLength={1}
          d="M442 262 L720 471"
          fill="none"
          stroke={`url(#${ids.gold})`}
          strokeWidth="15"
        />
        <path
          className="pl-draw"
          style={{ '--d': '0.68s', '--t': '0.72s' } as React.CSSProperties}
          pathLength={1}
          d="M1176 262 L898 471"
          fill="none"
          stroke={`url(#${ids.gold})`}
          strokeWidth="15"
        />
        <path
          className="pl-draw"
          style={{ '--d': '0.58s', '--t': '1.08s' } as React.CSSProperties}
          pathLength={1}
          d="M456 726 L695 499"
          fill="none"
          stroke={`url(#${ids.gold})`}
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          className="pl-draw"
          style={{ '--d': '0.58s', '--t': '1.08s' } as React.CSSProperties}
          pathLength={1}
          d="M1167 726 L923 499"
          fill="none"
          stroke={`url(#${ids.gold})`}
          strokeWidth="6"
          strokeLinecap="round"
        />

        <g className="pl-gwrap">
          <circle className="pl-fb pl-glow" cx="809" cy="565" r="150" fill={`url(#${ids.glowG})`} />
        </g>

        <circle
          className="pl-draw"
          style={{ '--d': '0.68s', '--t': '1.2s' } as React.CSSProperties}
          pathLength={1}
          cx="809"
          cy="547"
          r="95"
          fill="none"
          stroke={`url(#${ids.gold})`}
          strokeWidth="14"
          transform="rotate(-90 809 547)"
        />

        <circle className="pl-fb pl-flash" cx="809" cy="565" r="60" fill={`url(#${ids.flashG})`} />
        <path
          className="pl-fb pl-ring pl-a"
          d="M809 523 C795 498 750 498 750 541 C750 576 785 606 809 624 C833 606 869 576 869 541 C869 498 823 498 809 523 Z"
          fill="none"
          stroke="#e8cf90"
          strokeWidth="2.5"
        />
        <path
          className="pl-fb pl-ring pl-b"
          d="M809 523 C795 498 750 498 750 541 C750 576 785 606 809 624 C833 606 869 576 869 541 C869 498 823 498 809 523 Z"
          fill="none"
          stroke="#e8cf90"
          strokeWidth="2"
        />
        <path
          className="pl-fb pl-ring pl-c"
          d="M809 523 C795 498 750 498 750 541 C750 576 785 606 809 624 C833 606 869 576 869 541 C869 498 823 498 809 523 Z"
          fill="none"
          stroke="#fff3c4"
          strokeWidth="3"
        />

        <g transform="translate(809 624)">
          <g className="pl-tilt">
            <g transform="translate(-809 -624)">
              <g transform="translate(809 561)">
                <g className="pl-heartbeat">
                  <g transform="translate(-809 -561)">
                    <path
                      className="pl-half-l"
                      d="M809 523 C795 498 750 498 750 541 C750 576 785 606 809 624 L816 603 L798 587 L821 570 L799 554 L820 538 Z"
                      fill={`url(#${ids.goldHeart})`}
                      stroke={`url(#${ids.goldHeart})`}
                      strokeWidth=".8"
                      strokeLinejoin="round"
                    />
                    <path
                      className="pl-half-r"
                      d="M809 523 C823 498 869 498 869 541 C869 576 833 606 809 624 L816 603 L798 587 L821 570 L799 554 L820 538 Z"
                      fill={`url(#${ids.goldHeart})`}
                      stroke={`url(#${ids.goldHeart})`}
                      strokeWidth=".8"
                      strokeLinejoin="round"
                    />
                    <path
                      className="pl-crack"
                      d="M809 523 L820 538 L799 554 L821 570 L798 587 L816 603 L809 624"
                      fill="none"
                      stroke="#fff6d6"
                      strokeWidth="3"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    <g className="pl-inner" clipPath={`url(#${ids.heartClip})`}>
                      <g className="pl-gloss">
                        <rect
                          x="690"
                          y="480"
                          width="44"
                          height="170"
                          fill={`url(#${ids.glossG})`}
                          transform="skewX(-20) translate(190 0)"
                        />
                      </g>
                      <path
                        className="pl-ecg"
                        pathLength={1}
                        d="M768 566 H790 L797 548 L807 590 L816 553 L822 566 H850"
                        fill="none"
                        stroke="#6b4a12"
                        strokeOpacity=".82"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <g transform="translate(784 530) scale(.7)">
                        <use
                          className="pl-fb pl-tw"
                          style={{ '--t': '3.6s', '--s': '2.1s' } as React.CSSProperties}
                          href={`#${ids.star}`}
                        />
                      </g>
                      <g transform="translate(842 546) scale(.6)">
                        <use
                          className="pl-fb pl-tw"
                          style={{ '--t': '4.0s', '--s': '2.4s' } as React.CSSProperties}
                          href={`#${ids.star}`}
                        />
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </g>
        </g>

        <g
          fontFamily="Cinzel,'Trajan Pro',Georgia,serif"
          fontSize="96"
          textAnchor="middle"
          fill={`url(#${ids.gold})`}
        >
          <text className="pl-l" style={{ '--t': '3.95s' } as React.CSSProperties} x="511" y="890">P</text>
          <text className="pl-l" style={{ '--t': '4.06s' } as React.CSSProperties} x="605" y="890">I</text>
          <text className="pl-l" style={{ '--t': '4.17s' } as React.CSSProperties} x="703" y="890">C</text>
          <text className="pl-l" style={{ '--t': '4.28s' } as React.CSSProperties} x="803" y="890">S</text>
          <text className="pl-l" style={{ '--t': '4.39s' } as React.CSSProperties} x="891" y="890">I</text>
          <text className="pl-l" style={{ '--t': '4.50s' } as React.CSSProperties} x="985" y="890">N</text>
          <text className="pl-l" style={{ '--t': '4.61s' } as React.CSSProperties} x="1098" y="890">E</text>
        </g>

        <g mask={`url(#${ids.wmMask})`}>
          <rect
            className="pl-glint"
            x="470"
            y="780"
            width="70"
            height="150"
            fill={`url(#${ids.glossG})`}
          />
        </g>

        <g transform="translate(448 236)">
          <use
            className="pl-fb pl-tw"
            style={{ '--t': '4.4s', '--s': '2.8s' } as React.CSSProperties}
            href={`#${ids.star}`}
          />
        </g>
        <g transform="translate(1172 736)">
          <use
            className="pl-fb pl-tw"
            style={{ '--t': '4.9s', '--s': '3.0s' } as React.CSSProperties}
            href={`#${ids.star}`}
          />
        </g>
        <g transform="translate(1176 262) scale(.8)">
          <use
            className="pl-fb pl-tw"
            style={{ '--t': '5.3s', '--s': '2.6s' } as React.CSSProperties}
            href={`#${ids.star}`}
          />
        </g>
      </g>
    </svg>
  );
};

interface PicsineIntroSplashProps {
  /** Called right after the heart finishes left/right tilt + 2 rhythmic beats and the screen smoothly brightens */
  onComplete: () => void;
}

/**
 * Full-screen Choreographed Intro Splash:
 * 1. Gold envelope draws itself on pure black background
 * 2. Broken heart halves drift in, slow down, and snap together with golden flash
 * 3. Heart leans gracefully right and left
 * 4. PICSINE letters glide in while the heart beats twice with ECG & golden pulse rings
 * 5. Warm radiant golden-white light smoothly brightens the entire screen and dissolves seamlessly into the app
 */
export const PicsineIntroSplash: React.FC<PicsineIntroSplashProps> = ({
  onComplete,
}) => {
  const [phase, setPhase] = useState<'playing' | 'brightening' | 'done'>('playing');
  const completedRef = useRef(false);

  useEffect(() => {
    // 0s-1.7s draw, 1.25s-2.85s snap, 2.9s-4.1s left-right tilt,
    // 4.15s-6.65s TWO complete rhythmic heartbeats -> 6.55s start smooth golden screen brightening!
    const brightenTimer = window.setTimeout(() => {
      setPhase('brightening');
    }, 6550);

    return () => {
      window.clearTimeout(brightenTimer);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'brightening') return;

    // Peak luminous brighten takes ~850ms, then seamlessly reveals the animated interface
    const finishTimer = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        setPhase('done');
        onComplete();
      }
    }, 920);

    return () => {
      window.clearTimeout(finishTimer);
    };
  }, [phase, onComplete]);

  return (
    <motion.div
      key="picsine-intro-splash"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{
        opacity: 0,
        transition: { duration: 0.72, ease: [0.22, 1, 0.36, 1] },
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#000000] overflow-hidden select-none"
    >
      {/* Main Centered Animated Gold Envelope & Beating Heart Logo */}
      <motion.div
        animate={
          phase === 'brightening'
            ? { scale: 1.12, filter: 'brightness(1.75) drop-shadow(0 0 42px rgba(255,235,170,0.95))' }
            : { scale: 1, filter: 'brightness(1)' }
        }
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex flex-col items-center justify-center px-6"
      >
        <PicsineHeartEnvelopeSvg
          mode="intro"
          className="w-[min(86vw,500px)] max-h-[68vh] h-auto overflow-visible"
        />

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{
            opacity: phase === 'brightening' ? 0 : 0.85,
            y: phase === 'brightening' ? -6 : 0,
          }}
          transition={{ delay: 4.3, duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="mt-2 font-editorial text-lg sm:text-2xl italic tracking-wide text-[#f3e5ab]/90 text-center"
        >
          Heirloom 3D Photo Books &amp; Digital Greeting Studio
        </motion.p>
      </motion.div>

      {/* Smooth Radial Golden-Champagne Screen Brightening Bloom Expanding From the Heart */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.15 }}
        animate={
          phase === 'brightening'
            ? { opacity: 1, scale: 3.4 }
            : { opacity: 0, scale: 0.15 }
        }
        transition={{ duration: 0.9, ease: [0.33, 0, 0.2, 1] }}
        className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center"
      >
        <div
          className="h-[110vmax] w-[110vmax] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255,253,245,1) 0%, rgba(255,244,206,0.97) 35%, rgba(232,207,144,0.88) 65%, rgba(212,175,55,0.45) 100%)',
          }}
        />
      </motion.div>
    </motion.div>
  );
};
