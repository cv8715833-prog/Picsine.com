import React, { useEffect, useState, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Share2,
  Smartphone,
  RotateCcw,
  X,
  Maximize2,
  Play,
  Pause,
  Hand,
  Sparkles,
  ZoomIn,
  ZoomOut,
  Pencil,
  Music2,
  VolumeX,
} from 'lucide-react';
import { AlbumRecord } from '../types.ts';
import { musicEngine } from '../lib/musicEngine.ts';
import { AnimatedBlackGoldLogo } from './AnimatedBlackGoldLogo.tsx';
import { RoyalFireworksCanvas } from './RoyalFireworksCanvas.tsx';

interface BookFlipViewer3DProps {
  album: AlbumRecord;
  onClose: () => void;
  onOpenShare: (album: AlbumRecord) => void;
  onEditAlbum?: (album: AlbumRecord) => void;
}

/**
 * Dynamically detects the album's actual Occasion / Event (Birthday, Anniversary,
 * Engagement, Wedding, Pre-Wedding, Baby Celebration, Family/Travel, or the user's custom title)
 * so right-side pages NEVER hardcode "Wedding" when the album is for another occasion.
 */
function getAlbumOccasionInfo(album: AlbumRecord): {
  occasionWord: string;
  coverHeading: string;
  rightPageHeading: string;
  subBanner: string;
} {
  const rawTitle = (album?.title || '').trim();
  const rawSubtitle = (album?.subtitle || '').trim();
  const subParts = rawSubtitle
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean);
  const combined = `${rawTitle} ${rawSubtitle}`.toLowerCase();

  let occasionWord = '';
  if (/birthday|bday|b'day|janamdin/i.test(combined)) {
    occasionWord = 'Birthday';
  } else if (/anniversary|salgirah/i.test(combined)) {
    occasionWord = 'Anniversary';
  } else if (/pre[-\s]?wedding/i.test(combined)) {
    occasionWord = 'Pre-Wedding';
  } else if (/engagement|ring ceremony|sagai|roka/i.test(combined)) {
    occasionWord = 'Engagement';
  } else if (/wedding|vivah|shaadi|nikah|bridal|baraat/i.test(combined)) {
    occasionWord = 'Wedding';
  } else if (/baby|mundan|cradle|naming|shower/i.test(combined)) {
    occasionWord = 'Baby Celebration';
  } else if (/travel|trip|vacation|tour|journey/i.test(combined)) {
    occasionWord = 'Travel Memories';
  } else if (/family|party|festival|farewell|graduation/i.test(combined)) {
    occasionWord = 'Celebration';
  } else {
    occasionWord =
      subParts[1] ||
      rawTitle ||
      subParts[0] ||
      'Special Memories';
  }

  const primarySubject = subParts[0] || rawTitle || occasionWord;
  const coverHeading =
    rawTitle && rawTitle.length <= 26 ? rawTitle : occasionWord;
  const rightPageHeading =
    subParts[1] && subParts[1].length <= 22
      ? subParts[1]
      : occasionWord;

  return {
    occasionWord,
    coverHeading,
    rightPageHeading,
    subBanner: primarySubject,
  };
}

// Ornate Royal Golden Corner Flourish SVG matching the reference video
const GoldenCornerOrnament: React.FC<{ position: 'tl' | 'tr' | 'bl' | 'br' }> = ({
  position,
}) => {
  const rotation =
    position === 'tl'
      ? 'rotate-0'
      : position === 'tr'
      ? 'rotate-90'
      : position === 'br'
      ? 'rotate-180'
      : '-rotate-90';

  return (
    <svg
      viewBox="0 0 42 42"
      className={`pointer-events-none h-3.5 w-3.5 sm:h-5 sm:w-5 text-[#D4AF37] ${rotation}`}
      fill="none"
    >
      <path
        d="M3 39V9C3 5.68629 5.68629 3 9 3H39"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M7 33V11C7 8.79086 8.79086 7 11 7H33"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.65"
        strokeLinecap="round"
      />
      <circle cx="11" cy="11" r="2.2" fill="currentColor" />
      <path
        d="M11 16C13.5 16 16 13.5 16 11"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
};

// Outer Gold Page Wrapper with 1A / 1B / 2A / 2B numbering and corner ornaments
const RoyalBlackGoldPageFrame: React.FC<{
  pageCode?: string;
  side: 'left' | 'right';
  children: React.ReactNode;
}> = ({ pageCode, side, children }) => {
  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between bg-[#0B0907] p-1.5 sm:p-3 select-none overflow-hidden ${
        side === 'left'
          ? 'rounded-l-[6px] border-y-2 border-l-2 border-[#C59B27]/90 shadow-[-8px_12px_28px_rgba(0,0,0,0.85)]'
          : 'rounded-r-[6px] border-y-2 border-r-2 border-[#C59B27]/90 shadow-[8px_12px_28px_rgba(0,0,0,0.85)]'
      }`}
    >
      <div className="relative flex flex-1 flex-col overflow-hidden border border-[#D4AF37]/75 bg-[#0E0C0A] p-1 sm:p-2 shadow-[inset_0_0_24px_rgba(0,0,0,0.9)]">
        <div className="absolute left-1 top-1 z-20">
          <GoldenCornerOrnament position="tl" />
        </div>
        <div className="absolute right-1 top-1 z-20">
          <GoldenCornerOrnament position="tr" />
        </div>
        <div className="absolute left-1 bottom-1 z-20">
          <GoldenCornerOrnament position="bl" />
        </div>
        <div className="absolute right-1 bottom-1 z-20">
          <GoldenCornerOrnament position="br" />
        </div>

        <div className="relative z-10 flex-1 overflow-hidden rounded-[2px]">
          {children}
        </div>
      </div>

      {pageCode ? (
        <div className="mt-0.5 flex items-center justify-center">
          <span className="font-sans text-[9px] sm:text-xs font-medium tracking-widest text-[#E5C158]">
            {pageCode}
          </span>
        </div>
      ) : (
        <div className="mt-0.5 h-2.5" />
      )}

      <div
        className={`pointer-events-none absolute inset-y-0 z-30 w-6 sm:w-8 ${
          side === 'left'
            ? 'right-0 bg-gradient-to-l from-black/80 via-black/30 to-transparent'
            : 'left-0 bg-gradient-to-r from-black/80 via-black/30 to-transparent'
        }`}
      />
    </div>
  );
};

interface BookLeafSpec {
  leafIndex: number;
  frontContent: React.ReactNode;
  backContent: React.ReactNode;
}

export const BookFlipViewer3D: React.FC<BookFlipViewer3DProps> = ({
  album,
  onClose,
  onOpenShare,
  onEditAlbum,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageWrapperRef = useRef<HTMLDivElement>(null);

  const [isPortraitViewport, setIsPortraitViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  // Only unlock immediately if already in true landscape; portrait phones MUST rotate first!
  const [hasRotatedToLandscape, setHasRotatedToLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= window.innerHeight : true
  );
  const [isImmersiveFullScreen, setIsImmersiveFullScreen] = useState(true);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [forceLandscapeCSSRotate, setForceLandscapeCSSRotate] = useState(false);
  const [rotateHintVisible, setRotateHintVisible] = useState(false);
  // Require explicit Full-Screen confirmation on mobile/touch or non-fullscreen views
  // BEFORE Sky Shots rockets and the Movie-Brighten album launch!
  const [hasConfirmedFullScreen, setHasConfirmedFullScreen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const isDesktopNonTouch =
      window.innerWidth >= 1024 && (navigator.maxTouchPoints || 0) === 0;
    return isDesktopNonTouch || Boolean(document.fullscreenElement);
  });

  // Theatrical Movie-Screen Opening Sequence:
  // 'curtain' (brief blank black screen) -> 'skyshots' (fireworks burst on dark sky) -> 'brightening' (smooth movie-style fade/brighten in)
  const [revealPhase, setRevealPhase] = useState<'curtain' | 'skyshots' | 'brightening'>(
    'curtain'
  );

  // Dynamic Phone Screen Measurement & Adjustable Album Size State
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>(() => {
    if (typeof window === 'undefined') return { width: 800, height: 400 };
    const w = window.innerWidth;
    const h = window.innerHeight;
    return w >= h ? { width: w, height: h } : { width: h, height: w };
  });

  const [albumZoomScale, setAlbumZoomScale] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('picsine_album_zoom_v2');
      if (saved) {
        const parsed = parseFloat(saved);
        if (!Number.isNaN(parsed) && parsed >= 0.7 && parsed <= 1.3) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return 1.0;
  });

  const [fitMode, setFitMode] = useState<'fill' | 'auto'>(() => {
    try {
      const saved = localStorage.getItem('picsine_album_fit_mode_v2');
      if (saved === 'fill' || saved === 'auto') return saved;
    } catch {
      // ignore
    }
    return 'fill';
  });

  const updateZoomScale = (nextScale: number) => {
    const clamped = Math.round(Math.min(1.3, Math.max(0.7, nextScale)) * 100) / 100;
    setAlbumZoomScale(clamped);
    try {
      localStorage.setItem('picsine_album_zoom_v2', String(clamped));
    } catch {
      // ignore
    }
  };

  const toggleFitMode = () => {
    const next = fitMode === 'fill' ? 'auto' : 'fill';
    setFitMode(next);
    updateZoomScale(1.0);
    try {
      localStorage.setItem('picsine_album_fit_mode_v2', next);
    } catch {
      // ignore
    }
  };

  // Measure exact available stage dimensions on every phone orientation / resize
  useEffect(() => {
    const el = stageWrapperRef.current;
    if (!el) return;

    const measure = () => {
      const w =
        el.clientWidth ||
        (forceLandscapeCSSRotate && isPortraitViewport
          ? window.innerHeight
          : window.innerWidth);
      const h =
        el.clientHeight ||
        (forceLandscapeCSSRotate && isPortraitViewport
          ? window.innerWidth
          : window.innerHeight);
      if (w > 50 && h > 50) {
        setStageSize({ width: w, height: h });
      }
    };

    measure();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(el);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);

    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [isImmersiveFullScreen, forceLandscapeCSSRotate, isPortraitViewport, hasRotatedToLandscape]);

  const requestNativeBrowserFullscreen = async (
    fromUserClick = false,
    allowCSSRotateFallback = false
  ): Promise<boolean> => {
    setIsImmersiveFullScreen(true);

    if (
      allowCSSRotateFallback &&
      typeof window !== 'undefined' &&
      window.innerHeight > window.innerWidth
    ) {
      setForceLandscapeCSSRotate(true);
    }

    if (!fromUserClick) return false;

    try {
      const el = containerRef.current || document.documentElement;
      const fullscreenEnabled =
        typeof document !== 'undefined' &&
        (document.fullscreenEnabled ??
          (document as unknown as { webkitFullscreenEnabled?: boolean })
            .webkitFullscreenEnabled ??
          true);

      const req =
        el.requestFullscreen ||
        (el as unknown as {
          webkitRequestFullscreen?: () => Promise<void> | void;
        }).webkitRequestFullscreen;

      if (fullscreenEnabled && req && !document.fullscreenElement) {
        const result = req.call(el);
        if (result && typeof (result as Promise<void>).catch === 'function') {
          await (result as Promise<void>).catch(() => {});
        }
        setIsNativeFullscreen(Boolean(document.fullscreenElement));
      }
    } catch {
      // Safe fallback inside iframe or iOS Safari
    }

    let orientationLocked = false;
    try {
      const screenOrientation = (window.screen as unknown as {
        orientation?: { lock?: (mode: string) => Promise<void> };
      }).orientation;
      if (screenOrientation && typeof screenOrientation.lock === 'function') {
        await screenOrientation.lock('landscape');
        orientationLocked = true;
      }
    } catch {
      // OS Auto-Rotate is disabled or browser blocks programmatic lock
    }

    return orientationLocked || window.innerWidth >= window.innerHeight;
  };

  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortraitViewport(portrait);
      if (!portrait) {
        setHasRotatedToLandscape(true);
        setForceLandscapeCSSRotate(false);
        setRotateHintVisible(false);
        setIsImmersiveFullScreen(true);
      }
    };
    checkOrientation();

    const handleFullscreenChange = () => {
      const nativeFs = Boolean(document.fullscreenElement);
      setIsNativeFullscreen(nativeFs);
      if (nativeFs && window.innerWidth >= window.innerHeight) {
        setHasConfirmedFullScreen(true);
      }
    };

    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // 1) Require real horizontal landscape orientation on initial open
  const showRotateGate = !hasRotatedToLandscape;
  // 2) After landscape rotation, ensure Full Screen is cleanly engaged BEFORE Sky Shots & Album start!
  const showFullScreenGate = !showRotateGate && !hasConfirmedFullScreen;

  const handleConfirmAndEnterFullScreen = async (allowCSSRotate = false) => {
    musicEngine.ensureContext();
    await requestNativeBrowserFullscreen(true, allowCSSRotate);
    setHasConfirmedFullScreen(true);
  };

  const handleTryEnableRotationAndLandscape = async () => {
    const lockedToLandscape = await requestNativeBrowserFullscreen(true, false);
    window.setTimeout(() => {
      const nowLandscape = window.innerWidth >= window.innerHeight;
      if (nowLandscape || lockedToLandscape) {
        setHasRotatedToLandscape(true);
        setForceLandscapeCSSRotate(false);
        setRotateHintVisible(false);
        if (document.fullscreenElement) {
          setHasConfirmedFullScreen(true);
        }
      } else {
        // Phone OS Auto-Rotate is OFF — show clear instruction to turn Auto-Rotate ON
        setRotateHintVisible(true);
      }
    }, 280);
  };

  const toggleFullScreenView = async () => {
    if (!isImmersiveFullScreen || !isNativeFullscreen) {
      setIsImmersiveFullScreen(true);
      setHasConfirmedFullScreen(true);
      await requestNativeBrowserFullscreen(true, isPortraitViewport);
    } else {
      setIsImmersiveFullScreen(false);
      if (document.fullscreenElement) {
        try {
          const exitPromise = document.exitFullscreen();
          if (exitPromise && typeof exitPromise.catch === 'function') {
            await exitPromise.catch(() => {});
          }
        } catch {
          // ignore
        }
        setIsNativeFullscreen(false);
      }
    }
  };

  const pages = Array.isArray(album?.pages) && album.pages.length > 0 ? album.pages : [];
  const totalPhotoSpreads = Math.max(4, pages.length);
  const totalLeaves = totalPhotoSpreads + 1;

  const [flippedCount, setFlippedCount] = useState(0);
  const [activeTurningLeaf, setActiveTurningLeaf] = useState<number | null>(null);
  const turnTimerRef = useRef<number | null>(null);
  const lastTurnTimestampRef = useRef<number>(0);
  const [fireworkBurstTrigger, setFireworkBurstTrigger] = useState(0);
  // Auto-Play starts OFF on album open; user can toggle it ON anytime from the cover or top HUD
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isMusicOn, setIsMusicOn] = useState<boolean>(() =>
    Boolean(album?.musicCustomDataUrl)
  );
  const autoTickResetRef = useRef<number>(0);

  const occasionInfo = useMemo(() => getAlbumOccasionInfo(album), [album]);

  const markLeafTurning = (leafIdx: number) => {
    setActiveTurningLeaf(leafIdx);
    if (turnTimerRef.current) {
      window.clearTimeout(turnTimerRef.current);
    }
    turnTimerRef.current = window.setTimeout(() => {
      setActiveTurningLeaf(null);
    }, 1520);
  };

  useEffect(() => {
    return () => {
      if (turnTimerRef.current) {
        window.clearTimeout(turnTimerRef.current);
      }
    };
  }, []);

  // ZERO-BUFFERING IMAGE PRELOADER
  useEffect(() => {
    const urlsToPreload = new Set<string>();
    if (album?.coverImageUrl) urlsToPreload.add(album.coverImageUrl);
    for (const p of pages) {
      if (p?.imageUrl) urlsToPreload.add(p.imageUrl);
    }
    urlsToPreload.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
  }, [album, pages]);

  // Touch & Pointer Hand-Swipe + 2-Finger Pinch-to-Zoom Gesture Tracking
  const swipeStartXRef = useRef<number | null>(null);
  const swipeStartYRef = useRef<number | null>(null);
  const didSwipeRef = useRef<boolean>(false);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1.0);

  // Choreographed Movie-Style Opening Reveal + Album Music:
  // Waits strictly until Rotate Gate AND Full-Screen Gate are both cleared!
  // 1. Brief blank black screen (0 - 420ms)
  // 2. Royal Sky-Shots launch across the dark canvas (420ms)
  // 3. Album smoothly fades & brightens in like a cinema screen (1300ms+)
  useEffect(() => {
    if (showRotateGate || showFullScreenGate) {
      setRevealPhase('curtain');
      return;
    }

    setRevealPhase('curtain');
    musicEngine.ensureContext();

    if (album?.musicCustomDataUrl) {
      musicEngine.startAlbumMusic(album.musicTrack, album.musicCustomDataUrl);
      setIsMusicOn(true);
    } else {
      musicEngine.stop();
      setIsMusicOn(false);
    }

    const tSkyShots = window.setTimeout(() => {
      setRevealPhase('skyshots');
      setFireworkBurstTrigger((prev) => prev + 1);
    }, 420);

    const tSecondSalvo = window.setTimeout(() => {
      setFireworkBurstTrigger((prev) => prev + 1);
    }, 980);

    const tBrighten = window.setTimeout(() => {
      setRevealPhase('brightening');
    }, 1300);

    return () => {
      window.clearTimeout(tSkyShots);
      window.clearTimeout(tSecondSalvo);
      window.clearTimeout(tBrighten);
      musicEngine.stop();
    };
  }, [album, showRotateGate, showFullScreenGate]);

  const toggleMusic = () => {
    musicEngine.ensureContext();
    if (!album?.musicCustomDataUrl) {
      if (onEditAlbum) {
        onEditAlbum(album);
      }
      return;
    }

    setIsMusicOn((prev) => {
      const next = !prev;
      if (next) {
        musicEngine.resumeMusic();
      } else {
        musicEngine.pauseMusic();
      }
      return next;
    });
  };

  const turnNextLeaf = () => {
    const now = performance.now();
    if (now - lastTurnTimestampRef.current < 220) return;
    lastTurnTimestampRef.current = now;
    autoTickResetRef.current = now;

    setFlippedCount((prev) => {
      if (prev >= totalLeaves) return prev;
      const nextCount = prev + 1;
      markLeafTurning(prev);
      musicEngine.playPageFlipSound();
      if (nextCount === 1) {
        setFireworkBurstTrigger((t) => t + 1);
      }
      return nextCount;
    });
  };

  const turnPrevLeaf = () => {
    const now = performance.now();
    if (now - lastTurnTimestampRef.current < 220) return;
    lastTurnTimestampRef.current = now;
    autoTickResetRef.current = now;

    setFlippedCount((prev) => {
      if (prev <= 0) return prev;
      markLeafTurning(prev - 1);
      musicEngine.playPageFlipSound();
      return prev - 1;
    });
  };

  const isCSSRotated90 = forceLandscapeCSSRotate && isPortraitViewport;

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartScaleRef.current = albumZoomScale;
      swipeStartXRef.current = null;
      swipeStartYRef.current = null;
      didSwipeRef.current = true;
      return;
    }

    if (e.touches.length === 1) {
      pinchStartDistRef.current = null;
      swipeStartXRef.current = e.touches[0].clientX;
      swipeStartYRef.current = e.touches[0].clientY;
      didSwipeRef.current = false;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDistRef.current !== null) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchStartDistRef.current > 20) {
        const ratio = dist / pinchStartDistRef.current;
        updateZoomScale(pinchStartScaleRef.current * ratio);
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (pinchStartDistRef.current !== null) {
      if (e.touches.length < 2) {
        pinchStartDistRef.current = null;
      }
      return;
    }

    if (swipeStartXRef.current === null || e.changedTouches.length === 0) return;
    const deltaX = e.changedTouches[0].clientX - swipeStartXRef.current;
    const deltaY =
      swipeStartYRef.current !== null
        ? e.changedTouches[0].clientY - swipeStartYRef.current
        : 0;

    // When CSS rotate(90deg) is active on a portrait phone, the book's horizontal axis is physical Y!
    const bookHorizontalDelta = isCSSRotated90 ? deltaY : deltaX;
    const bookVerticalDelta = isCSSRotated90 ? deltaX : deltaY;

    if (
      Math.abs(bookHorizontalDelta) >= 28 &&
      Math.abs(bookHorizontalDelta) >= Math.abs(bookVerticalDelta) * 0.8
    ) {
      didSwipeRef.current = true;
      if (bookHorizontalDelta < 0) {
        turnNextLeaf();
      } else {
        turnPrevLeaf();
      }
    }
    swipeStartXRef.current = null;
    swipeStartYRef.current = null;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    swipeStartXRef.current = e.clientX;
    swipeStartYRef.current = e.clientY;
    didSwipeRef.current = false;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || swipeStartXRef.current === null) return;
    const deltaX = e.clientX - swipeStartXRef.current;
    const deltaY =
      swipeStartYRef.current !== null ? e.clientY - swipeStartYRef.current : 0;

    const bookHorizontalDelta = isCSSRotated90 ? deltaY : deltaX;
    const bookVerticalDelta = isCSSRotated90 ? deltaX : deltaY;

    if (
      Math.abs(bookHorizontalDelta) >= 35 &&
      Math.abs(bookHorizontalDelta) >= Math.abs(bookVerticalDelta) * 0.8
    ) {
      didSwipeRef.current = true;
      if (bookHorizontalDelta < 0) {
        turnNextLeaf();
      } else {
        turnPrevLeaf();
      }
    }
    swipeStartXRef.current = null;
    swipeStartYRef.current = null;
  };

  // When user turns Auto Play ON, smoothly open the cover and flip spreads every 3.4s until the Picsine Seal page
  useEffect(() => {
    if (!isAutoPlaying || showRotateGate || showFullScreenGate) return;

    if (flippedCount === 0) {
      const openDelay = window.setTimeout(() => {
        setFlippedCount((prev) => {
          if (prev !== 0) return prev;
          markLeafTurning(0);
          musicEngine.playPageFlipSound();
          setFireworkBurstTrigger((t) => t + 1);
          return 1;
        });
      }, 320);
      return () => window.clearTimeout(openDelay);
    }

    if (flippedCount >= totalLeaves) {
      // Gently pause on the final Picsine Animated Heart-Envelope Logo page
      setIsAutoPlaying(false);
      return;
    }

    const nextPageTimer = window.setTimeout(() => {
      setFlippedCount((prev) => {
        if (prev >= totalLeaves) return prev;
        markLeafTurning(prev);
        musicEngine.playPageFlipSound();
        return prev + 1;
      });
    }, 3400);

    return () => window.clearTimeout(nextPageTimer);
  }, [isAutoPlaying, showRotateGate, showFullScreenGate, flippedCount, totalLeaves]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showRotateGate || showFullScreenGate) return;
      if (e.key === 'ArrowRight') turnNextLeaf();
      if (e.key === 'ArrowLeft') turnPrevLeaf();
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const getPhotoAt = (idx: number) => {
    if (pages.length === 0) {
      return {
        imageUrl: album?.coverImageUrl || '/src/assets/images/album_wedding_couple_1796710967404.jpg',
        caption: album?.title || 'Golden Memory',
        dateNote: album?.eventDate || '',
      };
    }
    return pages[idx % pages.length];
  };

  const renderKarizmaSheet = (spreadNum: number, side: 'A' | 'B') => {
    const primaryPhoto = getPhotoAt((spreadNum - 1) * 2 + (side === 'A' ? 0 : 1));
    const secondaryPhoto = getPhotoAt((spreadNum - 1) * 2 + (side === 'A' ? 1 : 2));
    const tertiaryPhoto = getPhotoAt((spreadNum - 1) * 2 + (side === 'A' ? 2 : 3));

    if (spreadNum === 1 && side === 'A') {
      return (
        <div className="relative grid h-full w-full grid-cols-12 bg-[#FAF5EC] overflow-hidden">
          <div className="col-span-5 flex flex-col items-center justify-center p-2 sm:p-3 text-center bg-gradient-to-b from-[#FAF6EE] to-[#EFE5D4] z-10">
            <div className="relative h-16 w-16 sm:h-28 sm:w-28 overflow-hidden rounded-full border-2 border-[#D4AF37] shadow-lg">
              <img
                src={secondaryPhoto.imageUrl}
                alt={secondaryPhoto.caption}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <h4 className="mt-2 font-editorial text-xs sm:text-lg italic font-semibold text-[#9E2A2B] line-clamp-1">
              {occasionInfo.subBanner}
            </h4>
            <p className="mt-0.5 text-[7px] sm:text-[9px] font-mono tracking-wider text-neutral-600 uppercase line-clamp-1">
              {occasionInfo.occasionWord} · PICSINE
            </p>
          </div>
          <div className="col-span-7 relative h-full overflow-hidden">
            <img
              src={primaryPhoto.imageUrl}
              alt={primaryPhoto.caption}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#FAF5EC] to-transparent" />
          </div>
        </div>
      );
    }

    if (spreadNum === 1 && side === 'B') {
      return (
        <div className="relative h-full w-full bg-[#090807] overflow-hidden">
          <img
            src={primaryPhoto.imageUrl}
            alt={primaryPhoto.caption}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/35 to-black/75" />
          <div className="absolute left-3 top-3 bottom-6 w-2/5 overflow-hidden rounded border border-[#D4AF37]/40 shadow-2xl hidden sm:block">
            <img
              src={tertiaryPhoto.imageUrl}
              alt={tertiaryPhoto.caption}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-3">
            <p className="font-editorial text-xl sm:text-3xl italic text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)] line-clamp-2">
              {occasionInfo.subBanner}
            </p>
            <p className="mt-1.5 text-[8px] sm:text-[10px] font-mono tracking-[0.25em] text-[#E5C158] uppercase">
              {occasionInfo.rightPageHeading}
            </p>
          </div>
        </div>
      );
    }

    if (spreadNum === 2 && side === 'A') {
      return (
        <div className="relative h-full w-full bg-[#120D0A] overflow-hidden">
          <img
            src={primaryPhoto.imageUrl}
            alt={primaryPhoto.caption}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
          <div className="absolute bottom-2.5 left-3 right-3 text-left">
            <span className="text-[8px] sm:text-[9px] font-mono tracking-[0.25em] text-[#E5C158] uppercase">
              {occasionInfo.occasionWord} MEMORIES
            </span>
            <p className="font-editorial text-xs sm:text-lg italic text-white line-clamp-1">
              {primaryPhoto.caption}
            </p>
          </div>
        </div>
      );
    }

    if (spreadNum === 2 && side === 'B') {
      return (
        <div className="relative h-full w-full bg-[#090807] overflow-hidden">
          <img
            src={primaryPhoto.imageUrl}
            alt={primaryPhoto.caption}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />
          <div className="absolute inset-0 ring-1 ring-inset ring-[#D4AF37]/20" />
        </div>
      );
    }

    if (spreadNum === 3) {
      return (
        <div className="relative grid h-full w-full grid-cols-12 bg-[#3A080C] overflow-hidden">
          <div className="col-span-6 relative h-full overflow-hidden">
            <img
              src={primaryPhoto.imageUrl}
              alt={primaryPhoto.caption}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="col-span-6 relative h-full overflow-hidden border-l-4 border-[#D4AF37] rounded-l-full shadow-[-12px_0_30px_rgba(0,0,0,0.8)]">
            <img
              src={secondaryPhoto.imageUrl}
              alt={secondaryPhoto.caption}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover scale-110"
            />
          </div>
        </div>
      );
    }

    if (side === 'A') {
      return (
        <div className="relative grid h-full w-full grid-cols-12 bg-[#FAF5EC] overflow-hidden">
          <div className="col-span-5 flex flex-col items-center justify-center gap-2 p-2 bg-[#F4ECE1]">
            <div className="h-12 w-12 sm:h-20 sm:w-20 rotate-12 overflow-hidden rounded-lg border-2 border-[#D4AF37] shadow-md">
              <img
                src={secondaryPhoto.imageUrl}
                alt="Inset 1"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover -rotate-12 scale-125"
              />
            </div>
            <div className="h-12 w-12 sm:h-20 sm:w-20 -rotate-12 overflow-hidden rounded-lg border-2 border-[#D4AF37] shadow-md">
              <img
                src={tertiaryPhoto.imageUrl}
                alt="Inset 2"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover rotate-12 scale-125"
              />
            </div>
          </div>
          <div className="col-span-7 relative h-full overflow-hidden">
            <img
              src={primaryPhoto.imageUrl}
              alt={primaryPhoto.caption}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      );
    }

    return (
      <div className="relative h-full w-full bg-[#090807] text-[#F5F2EB] overflow-hidden">
        <img
          src={primaryPhoto.imageUrl}
          alt={primaryPhoto.caption}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/28 to-transparent" />
        <div className="absolute left-2.5 sm:left-3 top-2.5 sm:top-3 bottom-2.5 sm:bottom-3 flex flex-col justify-between max-w-[62%]">
          <div>
            <span className="text-[8px] sm:text-[9px] font-mono tracking-widest text-[#E5C158] uppercase drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              CELEBRATING
            </span>
            <h4 className="font-editorial text-lg sm:text-2xl italic font-bold text-white line-clamp-1 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              {occasionInfo.rightPageHeading}
            </h4>
            <p className="mt-1 text-[9px] sm:text-[10px] text-neutral-100/95 line-clamp-2 leading-relaxed drop-shadow-[0_1px_5px_rgba(0,0,0,0.9)]">
              {primaryPhoto.caption}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 sm:h-9 sm:w-9 overflow-hidden rounded border border-[#D4AF37]/75 shadow-md shrink-0">
              <img
                src={secondaryPhoto.imageUrl}
                alt="Thumb"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="text-[8px] sm:text-[9px] font-mono text-[#F3E5AB] truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              <div className="uppercase">{occasionInfo.occasionWord}</div>
              <div className="text-white/85">{album.eventDate}</div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Memoize physical double-sided leaves so flipping pages NEVER re-renders page JSX trees
  const leaves: BookLeafSpec[] = useMemo(() => {
    return Array.from({ length: totalLeaves }).map((_, k) => {
      let frontContent: React.ReactNode;
      if (k === 0) {
        frontContent = (
          <RoyalBlackGoldPageFrame side="right">
            <div className="relative flex h-full w-full flex-col justify-between bg-[#080706] p-2 sm:p-4">
              <div className="relative grid flex-1 min-h-0 grid-cols-12 gap-1.5 sm:gap-2 overflow-hidden rounded border border-[#D4AF37]/40 bg-black p-1.5 sm:p-2">
                <div className="col-span-5 flex flex-col justify-center gap-1 min-h-0 overflow-hidden">
                  <div className="text-[7px] sm:text-[9px] font-mono tracking-widest text-[#E5C158] text-center uppercase line-clamp-1">
                    {occasionInfo.occasionWord} EDITION
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <img
                      src={getPhotoAt(1).imageUrl}
                      alt="Thumb 1"
                      referrerPolicy="no-referrer"
                      decoding="async"
                      className="aspect-square w-full object-cover rounded-[2px] border border-[#D4AF37]/40"
                    />
                    <img
                      src={getPhotoAt(2).imageUrl}
                      alt="Thumb 2"
                      referrerPolicy="no-referrer"
                      decoding="async"
                      className="aspect-square w-full object-cover rounded-[2px] border border-[#D4AF37]/40"
                    />
                  </div>
                  <img
                    src={getPhotoAt(3).imageUrl}
                    alt="Thumb 3"
                    referrerPolicy="no-referrer"
                    decoding="async"
                    className="h-8 sm:h-14 w-full object-cover rounded-[2px] border border-[#D4AF37]/40"
                  />
                </div>

                <div className="col-span-7 relative h-full min-h-0 overflow-hidden rounded-[2px]">
                  <img
                    src={album.coverImageUrl || getPhotoAt(0).imageUrl}
                    alt={album.title}
                    referrerPolicy="no-referrer"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
                  <div className="absolute top-1.5 left-1.5 text-[7px] sm:text-[8px] font-mono tracking-wider text-white/80 leading-tight uppercase">
                    GOLDEN<br />MOMENTS<br />FOREVER
                  </div>
                </div>
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-1.5 px-1 shrink-0">
                <span className="hidden sm:inline text-[9px] font-mono tracking-widest text-[#D4AF37]/85 shrink-0">
                  TAP OR SWIPE &rarr;
                </span>
                <h2 className="font-editorial text-sm sm:text-3xl italic font-semibold text-[#E5C158] drop-shadow truncate text-center flex-1">
                  {occasionInfo.coverHeading}
                </h2>
                <span className="text-[8px] sm:text-[9px] font-mono text-[#D4AF37]/75 shrink-0">
                  {album.eventDate}
                </span>
              </div>

              {/* Animated Cover Action Strip inviting smooth 3D album opening or optional Auto Play */}
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-1.5 border-t border-[#D4AF37]/25 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    turnNextLeaf();
                  }}
                  className="btn-luxury-gold inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#D4AF37] via-[#F3D27A] to-[#C59B27] px-3 sm:px-4 py-1 sm:py-1.5 text-[10px] sm:text-xs font-bold text-[#0A0A0C] shadow-[0_0_20px_rgba(212,175,55,0.45)] cursor-pointer"
                >
                  <span>Open Album</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    musicEngine.ensureContext();
                    setIsAutoPlaying(true);
                  }}
                  className="btn-luxury-interactive inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/65 bg-black/65 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-semibold text-[#F3E5AB] hover:bg-[#D4AF37]/20 cursor-pointer"
                >
                  <Play className="w-3 h-3 text-[#FFD700]" />
                  <span>Auto Play</span>
                </button>
              </div>
            </div>
          </RoyalBlackGoldPageFrame>
        );
      } else {
        frontContent = (
          <RoyalBlackGoldPageFrame side="right" pageCode={`${k}B`}>
            {renderKarizmaSheet(k, 'B')}
          </RoyalBlackGoldPageFrame>
        );
      }

      let backContent: React.ReactNode;
      if (k < totalPhotoSpreads) {
        backContent = (
          <RoyalBlackGoldPageFrame side="left" pageCode={`${k + 1}A`}>
            {renderKarizmaSheet(k + 1, 'A')}
          </RoyalBlackGoldPageFrame>
        );
      } else {
        backContent = (
          <RoyalBlackGoldPageFrame side="left" pageCode="PICSINE">
            <div className="flex h-full w-full flex-col items-center justify-center bg-[#000000] p-3 sm:p-6 text-center">
              <AnimatedBlackGoldLogo size="lg" className="border-[#e8cf90]/45" />

              <p className="mt-3 sm:mt-4 font-editorial text-base sm:text-2xl italic text-[#F3E5AB]">
                Crafted with Picsine 3D Album Studio
              </p>
              <p className="mt-0.5 text-[9px] sm:text-[10px] font-mono text-[#D4AF37]/80">
                PERMANENT CLOUD VAULT · ZERO-DELETE GUARANTEE
              </p>
            </div>
          </RoyalBlackGoldPageFrame>
        );
      }

      return {
        leafIndex: k,
        frontContent,
        backContent,
      };
    });
  }, [album, totalLeaves, totalPhotoSpreads, occasionInfo, pages]);

  // Compute responsive edge-to-edge book width & height for landscape AND graceful upright portrait viewing
  const computedBookDimensions = useMemo(() => {
    const availW = Math.max(260, stageSize.width - (isImmersiveFullScreen ? 4 : 16));
    const availH = Math.max(
      180,
      stageSize.height - (isImmersiveFullScreen ? 4 : 12)
    );
    const isUprightPortrait = isPortraitViewport && !forceLandscapeCSSRotate;

    let baseW: number;
    let baseH: number;

    if (isUprightPortrait) {
      // Keep natural luxury spread proportions when phone is held upright after landscape view
      baseW = availW * 0.97;
      baseH = Math.min(availH * 0.84, baseW * 0.72);
    } else if (fitMode === 'fill') {
      baseW = availW * (isImmersiveFullScreen ? 0.994 : 0.97);
      baseH = availH * (isImmersiveFullScreen ? 0.99 : 0.96);
    } else {
      const youtubeAspect = 16 / 9;
      if (availW / availH > youtubeAspect) {
        baseH = availH * 0.99;
        baseW = Math.min(availW * 0.994, baseH * youtubeAspect);
      } else {
        baseW = availW * 0.994;
        baseH = Math.min(availH * 0.99, baseW / youtubeAspect);
      }
    }

    return {
      width: Math.round(baseW * albumZoomScale),
      height: Math.round(baseH * albumZoomScale),
    };
  }, [
    stageSize,
    isImmersiveFullScreen,
    fitMode,
    albumZoomScale,
    isPortraitViewport,
    forceLandscapeCSSRotate,
  ]);

  const isOnFinalPage = flippedCount >= totalLeaves;

  return (
    <div
      ref={containerRef}
      style={
        isCSSRotated90
          ? {
              position: 'fixed',
              top: '50%',
              left: '50%',
              width: '100dvh',
              height: '100dvw',
              transform: 'translate(-50%, -50%) rotate(90deg)',
              zIndex: 50,
            }
          : undefined
      }
      className={`${
        isCSSRotated90 ? '' : 'fixed inset-0 z-50'
      } flex flex-col bg-[#070504] text-[#F5F2EB] select-none overflow-hidden`}
    >
      {/* Ambient Luxury Table Vignette & Warm Imperial Gold Halo */}
      <div className="pointer-events-none absolute inset-0 bg-radial from-[#33220A]/45 via-[#0B0806]/90 to-[#040302]" />

      {/* 1. STRICT PORTRAIT ROTATE GATE (Waits until phone actually rotates to Landscape!) */}
      <AnimatePresence>
        {showRotateGate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.03, transition: { duration: 0.45 } }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#000000] p-6"
          >
            <div className="pointer-events-none absolute inset-0 bg-radial from-[#D4AF37]/16 via-transparent to-transparent" />

            <button
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="btn-luxury-interactive absolute right-5 top-5 flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3.5 py-2 text-xs text-neutral-300 hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Back</span>
            </button>

            <div className="relative z-10 flex flex-col items-center max-w-md text-center">
              <AnimatedBlackGoldLogo size="md" className="mb-6" />

              {/* Concentric Luxury Brass Orbital Rings + Rotating Phone Indicator */}
              <div className="relative flex h-36 w-36 items-center justify-center mb-6">
                <div className="absolute inset-0 rounded-full border border-[#D4AF37]/30 animate-pulse" />
                <div className="absolute inset-3 rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/10 shadow-[0_0_55px_rgba(212,175,55,0.28)]" />
                <motion.div
                  animate={{ rotate: [0, -90, -90, 0] }}
                  transition={{
                    duration: 1.9,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                >
                  <Smartphone className="h-14 w-14 text-[#F3D27A]" />
                </motion.div>
              </div>

              <p className="text-[11px] font-mono tracking-[0.22em] text-[#D4AF37] uppercase">
                PHONE AUTO-ROTATE REQUIRED
              </p>
              <h2 className="mt-2 font-editorial text-3xl sm:text-4xl font-semibold text-white">
                Turn On Phone Rotation &amp; Tilt Sideways
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-neutral-300 leading-relaxed">
                Apne phone ka <strong className="text-[#F3E5AB]">Auto-Rotate ON</strong> karke phone ko horizontal (aada) ghumayein taaki{' '}
                <span className="text-[#F3E5AB] italic font-editorial text-base">{album.title}</span>{' '}
                sidha khulne ke bajay full-screen 3D landscape view me khule.
              </p>

              {rotateHintVisible && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 w-full rounded-2xl border border-amber-400/45 bg-amber-500/12 px-4 py-3 text-left text-xs text-amber-200 leading-relaxed"
                >
                  <p className="font-semibold text-[#FFD700]">
                    Phone ka Auto-Rotate abhi band (OFF) hai:
                  </p>
                  <p className="mt-1 text-neutral-200">
                    1) Upar se phone ka Notification Panel niche swipe karein aur <strong>Auto-Rotate</strong> ON karke phone ko sideways ghumayein.
                  </p>
                </motion.div>
              )}

              <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3 w-full">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTryEnableRotationAndLandscape();
                  }}
                  className="btn-luxury-gold inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F3D27A] to-[#C59B27] px-5 py-2.5 text-xs font-bold text-[#0A0A0C] shadow-[0_0_25px_rgba(212,175,55,0.4)] cursor-pointer w-full sm:w-auto"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Auto-Rotate &amp; Full Screen</span>
                </motion.button>

                {rotateHintVisible && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setForceLandscapeCSSRotate(true);
                      setHasRotatedToLandscape(true);
                      handleConfirmAndEnterFullScreen(true);
                    }}
                    className="btn-luxury-interactive inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/55 bg-[#D4AF37]/12 px-4 py-2.5 text-xs font-medium text-[#F3E5AB] hover:bg-[#D4AF37] hover:text-[#0A0A0C] cursor-pointer w-full sm:w-auto"
                  >
                    <span>Force Landscape View</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. ANIMATED FULL-SCREEN LAUNCH GATE (After rotate: rockets & album wait until Full Screen starts!) */}
      <AnimatePresence>
        {showFullScreenGate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.04, transition: { duration: 0.35 } }}
            className="fixed inset-0 z-[55] flex items-center justify-center bg-[#020203]/98 p-3 sm:p-6 overflow-hidden"
          >
            {/* Ambient Golden Spotlight */}
            <div className="pointer-events-none absolute inset-0 bg-radial from-[#D4AF37]/20 via-transparent to-transparent" />

            {/* Four Animated Golden Corner Brackets expanding outward to show Full-Screen expansion */}
            <motion.div
              aria-hidden="true"
              animate={{ x: [0, -8, 0], y: [0, -8, 0], opacity: [0.55, 1, 0.55] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute left-4 top-4 h-7 w-7 border-l-[3px] border-t-[3px] border-[#FFD700] rounded-tl-md shadow-[0_0_14px_rgba(255,215,0,0.45)]"
            />
            <motion.div
              aria-hidden="true"
              animate={{ x: [0, 8, 0], y: [0, -8, 0], opacity: [0.55, 1, 0.55] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute right-4 top-4 h-7 w-7 border-r-[3px] border-t-[3px] border-[#FFD700] rounded-tr-md shadow-[0_0_14px_rgba(255,215,0,0.45)]"
            />
            <motion.div
              aria-hidden="true"
              animate={{ x: [0, -8, 0], y: [0, 8, 0], opacity: [0.55, 1, 0.55] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute left-4 bottom-4 h-7 w-7 border-l-[3px] border-b-[3px] border-[#FFD700] rounded-bl-md shadow-[0_0_14px_rgba(255,215,0,0.45)]"
            />
            <motion.div
              aria-hidden="true"
              animate={{ x: [0, 8, 0], y: [0, 8, 0], opacity: [0.55, 1, 0.55] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute right-4 bottom-4 h-7 w-7 border-r-[3px] border-b-[3px] border-[#FFD700] rounded-br-md shadow-[0_0_14px_rgba(255,215,0,0.45)]"
            />

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="btn-luxury-interactive absolute right-4 top-4 z-20 flex items-center gap-1 rounded-lg border border-white/20 bg-black/75 px-3 py-1.5 text-xs text-neutral-200 hover:bg-white/15 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <div className="relative z-10 flex flex-col items-center text-center max-w-md px-4">
              {/* Compact Animated Full-Screen Target Ring (Fits 360px phone landscape with zero scroll) */}
              <div className="relative flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center mb-3">
                <motion.div
                  aria-hidden="true"
                  animate={{ scale: [0.92, 1.15, 0.92], opacity: [0.45, 0.9, 0.45] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-0 rounded-2xl border-2 border-dashed border-[#FFD700]/70"
                />
                <motion.div
                  animate={{ scale: [1, 1.12, 1] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-xl border border-[#FFD700]/60 bg-[#D4AF37]/15 shadow-[0_0_32px_rgba(212,175,55,0.35)]"
                >
                  <Maximize2 className="h-7 w-7 sm:h-8 sm:w-8 text-[#FFD700]" />
                </motion.div>
              </div>

              <p className="text-[10px] font-mono tracking-[0.24em] text-[#D4AF37] uppercase">
                FULL SCREEN READY
              </p>
              <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold text-white leading-tight">
                Full Screen Start Karein
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-neutral-300 leading-relaxed max-w-sm">
                Full Screen on hote hi <span className="text-[#FFD700] font-semibold">Royal Sky Shots</span> aur{' '}
                <span className="text-[#F3E5AB] italic font-editorial text-sm sm:text-base">{album.title}</span>{' '}
                smooth cinema screen ki tarah shuru ho jayega.
              </p>

              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.94 }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleConfirmAndEnterFullScreen(isPortraitViewport);
                }}
                className="relative overflow-hidden mt-4 inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#FFE57F] bg-gradient-to-r from-[#D4AF37] via-[#F7DC79] to-[#C59B27] px-6 py-3 text-xs sm:text-sm font-bold text-[#0A0A0C] shadow-[0_0_32px_rgba(255,215,0,0.48)] cursor-pointer"
              >
                <motion.span
                  aria-hidden="true"
                  animate={{ x: ['-120%', '240%'] }}
                  transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 0.9, ease: 'easeInOut' }}
                  className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/60 to-transparent"
                />
                <Maximize2 className="relative z-10 w-4 h-4 animate-pulse" />
                <span className="relative z-10">Tap for Full Screen &amp; Launch Album</span>
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 60fps Hardware-Accelerated Royal Sky-Rockets & Jewel Fireworks Canvas (Waits for Full Screen, Disabled on Last Page!) */}
      <RoyalFireworksCanvas
        burstTrigger={fireworkBurstTrigger}
        active={!showRotateGate && !showFullScreenGate && !isOnFinalPage}
      />

      {/* Top-Left Compact Luxury Brand & Spread Status Strip */}
      <div className="absolute left-2.5 top-2 z-50 hidden lg:flex items-center gap-2.5 rounded-xl border border-[#D4AF37]/35 bg-black/65 px-2.5 py-1.5 backdrop-blur-md shadow-lg">
        <AnimatedBlackGoldLogo size="xs" />
        <div className="min-w-0 max-w-[180px]">
          <p className="font-editorial text-sm font-semibold text-[#F8E7B5] truncate leading-tight">
            {album.title}
          </p>
          <p className="text-[10px] font-mono text-[#D4AF37]/85 truncate">
            {flippedCount === 0
              ? 'Front Cover'
              : isOnFinalPage
              ? 'Official Picsine Seal'
              : `Spread ${flippedCount} of ${totalPhotoSpreads}`}
          </p>
        </div>
      </div>

      {/* 2. Top-Right Floating Luxury HUD Overlay Controls — Clean Single-Row in Landscape & Responsive Wrap in Upright Portrait */}
      <div
        style={{
          top: 'max(0.4rem, env(safe-area-inset-top))',
          right: 'max(0.5rem, env(safe-area-inset-right))',
        }}
        className="absolute z-50 flex flex-wrap items-center justify-end gap-1 sm:gap-1.5 max-w-[calc(100%-1rem)]"
      >
        {/* #1 Animated Music ON / OFF Control with Dancing Equalizer Bars */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={(e) => {
            e.stopPropagation();
            toggleMusic();
          }}
          className={`relative overflow-hidden flex h-7 sm:h-7.5 px-2 sm:px-2.5 items-center justify-center gap-1.5 rounded-lg border backdrop-blur-md shadow-lg cursor-pointer shrink-0 transition-colors ${
            isMusicOn && album?.musicCustomDataUrl
              ? 'border-[#FFD700] bg-gradient-to-r from-[#2A1D06]/95 via-[#3B2809]/95 to-[#221504]/95 text-[#FFF3B0] shadow-[0_0_18px_rgba(255,215,0,0.35)]'
              : 'border-[#D4AF37]/50 bg-black/70 text-[#E5C158]/80 hover:bg-[#D4AF37]/20'
          }`}
          title={
            !album?.musicCustomDataUrl
              ? 'No song attached — tap to add music in Edit'
              : isMusicOn
              ? 'Pause Album Music'
              : 'Play Album Music'
          }
        >
          {isMusicOn && album?.musicCustomDataUrl && (
            <motion.span
              aria-hidden="true"
              animate={{ opacity: [0.22, 0.55, 0.22] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#FFD700]/20 via-[#FFF3B0]/15 to-[#FFD700]/20"
            />
          )}

          {isMusicOn && album?.musicCustomDataUrl ? (
            <>
              <motion.span
                animate={{ rotate: [-6, 6, -6], scale: [1, 1.12, 1] }}
                transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
                className="relative z-10 flex items-center"
              >
                <Music2 className="w-3.5 h-3.5 text-[#FFD700]" />
              </motion.span>
              {/* Dancing 4-Bar Audio Equalizer */}
              <span
                aria-hidden="true"
                className="relative z-10 flex items-end gap-[2px] h-3"
              >
                {[
                  { min: 0.35, max: 1, dur: 0.46, delay: 0 },
                  { min: 0.25, max: 0.9, dur: 0.58, delay: 0.12 },
                  { min: 0.4, max: 1, dur: 0.42, delay: 0.06 },
                  { min: 0.3, max: 0.85, dur: 0.54, delay: 0.18 },
                ].map((bar, idx) => (
                  <motion.span
                    key={idx}
                    animate={{ scaleY: [bar.min, bar.max, bar.min * 1.1, bar.min] }}
                    transition={{
                      duration: bar.dur,
                      delay: bar.delay,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    style={{ transformOrigin: 'bottom' }}
                    className="w-[2px] h-full rounded-full bg-[#FFD700]"
                  />
                ))}
              </span>
              <span className="relative z-10 text-[10px] sm:text-[11px] font-semibold whitespace-nowrap">
                Music
              </span>
            </>
          ) : (
            <>
              {album?.musicCustomDataUrl ? (
                <VolumeX className="relative z-10 w-3.5 h-3.5 text-neutral-300" />
              ) : (
                <Music2 className="relative z-10 w-3.5 h-3.5 text-[#D4AF37]/75" />
              )}
              <span className="relative z-10 text-[10px] sm:text-[11px] font-medium whitespace-nowrap">
                {album?.musicCustomDataUrl ? 'Music Off' : 'Add Music'}
              </span>
            </>
          )}
        </motion.button>

        {/* Clear Auto-Play Option (Starts OFF on open; tap anytime to start or pause auto-flip) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (isOnFinalPage && !isAutoPlaying) {
              markLeafTurning(0);
              setFlippedCount(0);
            }
            setIsAutoPlaying((prev) => !prev);
          }}
          className={`btn-luxury-interactive flex h-7 sm:h-7.5 px-2 sm:px-2.5 items-center justify-center gap-1 rounded-lg border backdrop-blur-md shadow-lg cursor-pointer shrink-0 ${
            isAutoPlaying
              ? 'border-[#FFD700] bg-[#D4AF37] text-[#0A0A0C] font-semibold'
              : 'border-[#D4AF37]/55 bg-black/70 text-[#F3E5AB] hover:bg-[#D4AF37]/20'
          }`}
          title={isAutoPlaying ? 'Pause Auto Play' : 'Start Auto Play Page Flipping'}
        >
          {isAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span className="text-[10px] sm:text-[11px] font-semibold whitespace-nowrap">
            {isAutoPlaying ? 'Auto On' : 'Auto Play'}
          </span>
        </button>

        {/* Interactive Phone Album Size Adjuster (- / Fit / +) */}
        <div className="flex items-center rounded-lg border border-[#D4AF37]/55 bg-black/70 backdrop-blur-md p-0.5 shadow-lg shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              updateZoomScale(albumZoomScale - 0.05);
            }}
            className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded text-[#F3E5AB] hover:bg-[#D4AF37] hover:text-black transition-colors cursor-pointer"
            title="Decrease Album Size"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleFitMode();
            }}
            className="px-1.5 sm:px-2 py-0.5 text-[10px] font-mono font-semibold text-[#E5C158] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            title="Tap to switch between Full-Screen Fill and 16:9 Fit"
          >
            {Math.round(albumZoomScale * 100)}%
            <span className="hidden md:inline">
              {' '}· {fitMode === 'fill' ? 'Full Screen' : '16:9 Fit'}
            </span>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              updateZoomScale(albumZoomScale + 0.05);
            }}
            className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded text-[#F3E5AB] hover:bg-[#D4AF37] hover:text-black transition-colors cursor-pointer"
            title="Increase Album Size"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Quick Edit Album Button */}
        {onEditAlbum && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEditAlbum(album);
            }}
            className="flex h-7 sm:h-7.5 px-2 sm:px-2.5 items-center justify-center gap-1 rounded-lg border border-[#D4AF37]/65 bg-black/70 backdrop-blur-md text-[#F3E5AB] shadow-lg hover:bg-[#D4AF37] hover:text-[#0A0A0C] transition-colors cursor-pointer shrink-0"
            title="Edit Album Photos, Rotate Cover or Change Music"
          >
            <Pencil className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span className="hidden sm:inline text-[11px] font-semibold">Edit</span>
          </button>
        )}

        {/* Animated Eye-Catching Royal Sky-Shot Button (Smooth 60fps even on 10x rapid taps; Hidden on Last Page) */}
        {!isOnFinalPage && (
          <div className="relative inline-flex items-center justify-center shrink-0">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#FFD700]/80 animate-skyshot-ring"
            />
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={(e) => {
                e.stopPropagation();
                musicEngine.ensureContext();
                setFireworkBurstTrigger((prev) => prev + 1);
              }}
              className="animate-skyshot-btn relative overflow-hidden flex h-7 sm:h-7.5 px-2.5 sm:px-3 items-center justify-center gap-1 sm:gap-1.5 rounded-lg border border-[#FFE57F] bg-gradient-to-r from-[#2B1704] via-[#4A2506] to-[#2B0B1E] text-[#FFF3B0] hover:from-[#FFD700] hover:via-[#FFAE00] hover:to-[#FF5E7E] hover:text-[#0A0A0C] transition-colors cursor-pointer"
              title="Tap to Launch Royal Sky-Shot Fireworks with Sound"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-skyshot-shimmer"
              />
              <Sparkles className="relative z-10 w-3.5 h-3.5 text-[#FFD700] animate-skyshot-sparkle shrink-0" />
              <span className="relative z-10 text-[10px] sm:text-[11px] font-bold tracking-wide whitespace-nowrap">
                Sky Shot
              </span>
            </motion.button>
          </div>
        )}

        {/* Animated Full-Screen / Controls Toggle Button */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.9 }}
          onClick={(e) => {
            e.stopPropagation();
            toggleFullScreenView();
          }}
          className={`relative overflow-hidden flex h-7 sm:h-7.5 px-2.5 sm:px-3 items-center justify-center gap-1.5 rounded-lg border backdrop-blur-md shadow-lg cursor-pointer shrink-0 transition-colors ${
            !isNativeFullscreen
              ? 'border-[#FFD700] bg-gradient-to-r from-[#241806]/95 via-[#3B2608]/95 to-[#1F1405]/95 text-[#FFF3B0] shadow-[0_0_18px_rgba(255,215,0,0.38)]'
              : 'border-[#D4AF37]/70 bg-black/75 text-[#F3E5AB] hover:bg-[#D4AF37] hover:text-[#0A0A0C]'
          }`}
          title={
            isImmersiveFullScreen && isNativeFullscreen
              ? 'Exit Full Screen'
              : 'Tap for Animated Full Screen'
          }
        >
          {!isNativeFullscreen && (
            <motion.span
              aria-hidden="true"
              animate={{ x: ['-120%', '220%'] }}
              transition={{ duration: 2.3, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-y-0 w-1/2 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/35 to-transparent"
            />
          )}
          <motion.svg
            viewBox="0 0 24 24"
            className="relative z-10 h-3.5 w-3.5 shrink-0 text-[#FFD700]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            animate={!isNativeFullscreen ? { scale: [1, 1.18, 1] } : undefined}
            transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            <circle cx="12" cy="12" r="1.6" fill="currentColor" />
          </motion.svg>
          <span className="relative z-10 text-[10px] sm:text-[11px] font-semibold whitespace-nowrap">
            {isNativeFullscreen ? 'Controls' : 'Full Screen'}
          </span>
        </motion.button>

        {/* Close Viewer Icon */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="flex h-7 w-7 sm:h-7.5 sm:w-7.5 items-center justify-center rounded-lg border border-white/25 bg-black/70 backdrop-blur-md text-white shadow-lg hover:bg-white/20 transition-colors cursor-pointer shrink-0"
          title="Close Album"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Optional Top Controls Bar (Visible when Controls mode is toggled — NO Music Off button!) */}
      {!isImmersiveFullScreen && (
        <div className="relative z-40 flex items-center justify-end px-4 sm:px-8 pt-12 pb-1">
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onOpenShare(album)}
              className="btn-luxury-interactive flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-black/60 px-3 py-1.5 text-xs font-medium text-[#F3E5AB] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>QR Pass &amp; WhatsApp</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. TRUE 3D PHYSICAL BOOK ENGINE — YOUTUBE-STYLE EDGE-TO-EDGE FULL SCREEN FIT FOR ANY PHONE */}
      <div
        ref={stageWrapperRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        style={{ touchAction: 'manipulation' }}
        className={`relative z-20 flex-1 flex items-center justify-center overflow-hidden ${
          isImmersiveFullScreen ? 'p-0.5 sm:p-1' : 'px-2 sm:px-6 py-1'
        }`}
      >
        {/* Floating Left Edge Flip Back Button */}
        {revealPhase === 'brightening' && flippedCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              turnPrevLeaf();
            }}
            className="absolute left-2 top-1/2 -translate-y-1/2 z-50 flex h-10 w-10 items-center justify-center rounded-full border border-[#D4AF37]/60 bg-black/65 text-[#F3E5AB] shadow-lg hover:bg-[#D4AF37] hover:text-black transition-all cursor-pointer"
            title="Previous Page"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Floating Right Edge Flip Forward / Open Cover Button */}
        {revealPhase === 'brightening' && flippedCount < totalLeaves && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              turnNextLeaf();
            }}
            className={`absolute right-2 top-1/2 -translate-y-1/2 z-50 flex h-10 px-3 items-center justify-center gap-1 rounded-full border border-[#D4AF37]/85 bg-black/75 text-[#F3E5AB] shadow-lg hover:bg-[#D4AF37] hover:text-black transition-all cursor-pointer ${
              flippedCount === 0 ? 'animate-open-cover-nudge border-[#FFD700] bg-[#1F1404]/90' : ''
            }`}
            title={flippedCount === 0 ? 'Open Album Cover' : 'Next Page'}
          >
            {flippedCount === 0 && (
              <span className="text-[11px] font-semibold pl-1">Open</span>
            )}
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* Theatrical Movie-Screen Velvet Curtain (z-30): stays dark while Sky Shots burst above at z-40, then smoothly brightens away */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 1 }}
          animate={{
            opacity:
              showRotateGate || showFullScreenGate || revealPhase !== 'brightening'
                ? 1
                : 0,
          }}
          transition={{ duration: 2.15, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute inset-0 z-30 bg-[#020203]"
        />

        <motion.div
          key={showRotateGate || showFullScreenGate ? 'locked-book' : 'unlocked-book'}
          initial={{
            opacity: 0,
            scale: 0.94,
            filter: 'brightness(0.05) contrast(1.15)',
          }}
          animate={
            showRotateGate || showFullScreenGate || revealPhase !== 'brightening'
              ? {
                  opacity: 0,
                  scale: 0.94,
                  filter: 'brightness(0.05) contrast(1.15)',
                }
              : {
                  opacity: 1,
                  scale: 1,
                  filter: 'brightness(1) contrast(1)',
                }
          }
          transition={{ duration: 2.25, ease: [0.16, 1, 0.3, 1] }}
          style={{
            width: `${computedBookDimensions.width}px`,
            height: `${computedBookDimensions.height}px`,
            perspective: '2400px',
          }}
          className="relative flex items-center justify-center transition-[width,height] duration-150 ease-out"
        >
          {/* Animated Book Spine Centering: Closed cover sits dead-center, then glides open seamlessly into 2-page spread */}
          <div
            className="relative h-full w-full"
            style={{
              transformStyle: 'preserve-3d',
              transform: flippedCount === 0 ? 'translateX(-25%)' : 'translateX(0%)',
              transition: 'transform 1.25s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Golden Hardcover Spine & Ambient Halo Glow around Closed Album */}
            {flippedCount === 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-1/2 w-1/2 rounded-r-lg shadow-[0_0_70px_rgba(212,175,55,0.28)]"
              />
            )}

            {/* Physical Book Stacked Cream-Gold Paper Depth Edges on Left & Right When Open */}
            {flippedCount > 0 && (
              <>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-1.5 -left-1.5 w-1.5 rounded-l-sm bg-gradient-to-r from-[#8E7238] via-[#F2E4C2] to-[#B79858] shadow-md"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-1.5 -right-1.5 w-1.5 rounded-r-sm bg-gradient-to-r from-[#B79858] via-[#F2E4C2] to-[#8E7238] shadow-md"
                />
              </>
            )}

            {/* Sculpted Brass & Dark Mahogany Center Spine Binding Hinge */}
            {flippedCount > 0 && (
              <div className="pointer-events-none absolute inset-y-1 left-1/2 z-50 w-3.5 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#070503] via-[#D4AF37]/75 to-[#070503] shadow-[0_0_24px_rgba(0,0,0,0.95)]" />
            )}

            {/* Right-Side Luxury Final Tray Keepsake (No Fireworks on Final Page!) */}
            {flippedCount === totalLeaves && (
              <div className="absolute inset-y-0 right-0 w-1/2 flex flex-col items-center justify-center rounded-r-md border border-[#D4AF37]/40 bg-gradient-to-b from-[#0A0806] via-[#060504] to-[#0B0907] p-4 sm:p-8 text-center shadow-[inset_0_0_60px_rgba(0,0,0,0.9)]">
                <div className="pointer-events-none absolute inset-3 rounded border border-[#D4AF37]/30" />
                <p className="text-[10px] font-mono tracking-[0.24em] text-[#D4AF37]/85 uppercase">
                  {occasionInfo.occasionWord} · KEEPSAKE EDITION
                </p>
                <h3 className="mt-2 font-editorial text-xl sm:text-3xl italic text-[#F8E7B5]">
                  {album.title}
                </h3>
                <p className="mt-1 text-[11px] text-neutral-400">
                  {pages.length || 4} Preserved Plates · {album.eventDate}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 relative z-10">
                  <button
                    onClick={() => {
                      markLeafTurning(0);
                      musicEngine.playPageFlipSound();
                      setFlippedCount(0);
                    }}
                    className="btn-luxury-gold inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e3be42] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Flip Back to Front Cover</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenShare(album)}
                    className="btn-luxury-interactive inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/60 bg-black/50 px-4 py-2.5 text-xs font-semibold text-[#F8E7B5] hover:bg-[#D4AF37]/15 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>QR Share Pass</span>
                  </button>
                </div>
              </div>
            )}

            {/* Render Physical Double-Sided Book Leaves on GPU Compositor Thread with True 3D Z-Separation */}
            {leaves.map((leaf) => {
              const isFlipped = leaf.leafIndex < flippedCount;
              const isCurrentlyTurning = activeTurningLeaf === leaf.leafIndex;

              const isNearOpenSpread =
                isCurrentlyTurning ||
                (leaf.leafIndex >= flippedCount - 2 &&
                  leaf.leafIndex <= flippedCount + 1);

              const stackRank = isFlipped
                ? leaf.leafIndex + 1
                : totalLeaves - leaf.leafIndex;
              const zIndex = isCurrentlyTurning ? 90 : 10 + stackRank;
              const zDepthPx = isCurrentlyTurning
                ? 4.0
                : leaf.leafIndex === flippedCount ||
                  leaf.leafIndex === flippedCount - 1
                ? 1.4
                : 0.2;

              return (
                <div
                  key={leaf.leafIndex}
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: '50%',
                    width: '50%',
                    transformOrigin: 'left center',
                    transformStyle: 'preserve-3d',
                    WebkitTransformStyle: 'preserve-3d',
                    transform: `translate3d(0px, 0px, ${zDepthPx}px) rotateY(${
                      isFlipped ? -180 : 0
                    }deg)`,
                    transition:
                      'transform 1.5s cubic-bezier(0.22, 0.61, 0.36, 1)',
                    willChange: isNearOpenSpread ? 'transform' : 'auto',
                    visibility: isNearOpenSpread ? 'visible' : 'hidden',
                    pointerEvents: isNearOpenSpread ? 'auto' : 'none',
                    zIndex,
                  }}
                  onClick={() => {
                    if (didSwipeRef.current) {
                      didSwipeRef.current = false;
                      return;
                    }
                    if (isFlipped) {
                      turnPrevLeaf();
                    } else {
                      turnNextLeaf();
                    }
                  }}
                  className="cursor-pointer"
                >
                  {/* Front Face pushed +0.6px along front normal so front and back faces NEVER Z-fight */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transform: 'translateZ(0.6px)',
                    }}
                  >
                    {leaf.frontContent}
                  </div>

                  {/* Back Face rotated 180deg and pushed +0.6px along back normal (1.2px physical sheet thickness) */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg) translateZ(0.6px)',
                    }}
                  >
                    {leaf.backContent}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>

      {/* 4. Bottom Spread Scrubber & Page Flip Controls (Slim & Scrollable on Mobile Phones) */}
      {!isImmersiveFullScreen && (
        <div className="relative z-30 flex items-center justify-between gap-2 border-t border-[#D4AF37]/20 bg-[#080604]/90 px-3 sm:px-6 py-1.5">
          <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-[#E5C158] tabular-nums truncate">
            <Hand className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            <span className="truncate">
              {flippedCount === 0
                ? 'SWIPE LEFT OR TAP COVER'
                : flippedCount <= totalPhotoSpreads
                ? `SPREAD ${flippedCount}A & ${flippedCount}B`
                : 'BACK COVER · PICSINE SEAL'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-[52vw] py-0.5">
            {Array.from({ length: totalLeaves + 1 }).map((_, idx) => (
              <button
                key={idx}
                onClick={() => {
                  markLeafTurning(
                    idx > flippedCount ? flippedCount : Math.max(0, idx)
                  );
                  musicEngine.playPageFlipSound();
                  setFlippedCount(idx);
                }}
                className={`h-2 shrink-0 rounded-full transition-all cursor-pointer ${
                  flippedCount === idx
                    ? 'w-6 bg-[#D4AF37]'
                    : 'w-2 bg-white/25 hover:bg-white/50'
                }`}
                title={
                  idx === 0
                    ? 'Front Cover'
                    : idx === totalLeaves
                    ? 'Picsine Logo Page'
                    : `Spread ${idx}A / ${idx}B`
                }
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={turnPrevLeaf}
              disabled={flippedCount === 0}
              className="flex items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-black/60 px-2.5 sm:px-3 py-1 text-xs font-medium text-[#F3E5AB] hover:bg-white/10 disabled:opacity-35 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <button
              onClick={turnNextLeaf}
              disabled={flippedCount === totalLeaves}
              className="flex items-center gap-1 rounded-lg bg-[#D4AF37] px-3 sm:px-4 py-1 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e2be42] disabled:opacity-35 transition-colors cursor-pointer"
            >
              <span>
                {flippedCount === 0
                  ? 'Open'
                  : flippedCount === totalPhotoSpreads
                  ? 'Logo'
                  : 'Next'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
