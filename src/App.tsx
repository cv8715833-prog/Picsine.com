/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  BookOpen,
  Plus,
  QrCode,
  Sun,
  Moon,
  ShieldCheck,
  LogOut,
  Search,
  HardDriveDownload,
  Lock,
  Home,
  Library,
  PlusCircle,
  Pencil,
  ScanLine,
  LayoutGrid,
  BookMarked,
  Download,
  MessageCircle,
  Copy,
  Check,
  Palette,
  Camera,
  Crown,
} from 'lucide-react';
import { auth, googleAuthProvider } from './lib/firebase.ts';
import { AlbumRecord } from './types.ts';
import {
  saveAlbumsToOfflineVault,
  saveSingleAlbumToOfflineVault,
  getOfflineVaultAlbumsForUser,
  getOfflineAlbumBySlug,
  getAlbumCreationDraft,
} from './lib/offlineVault.ts';
import { BookFlipViewer3D } from './components/BookFlipViewer3D.tsx';
import { ShareQRModal, getPublicAlbumShareUrl } from './components/ShareQRModal.tsx';
import { CreateAlbumModal } from './components/CreateAlbumModal.tsx';
import { PWAInstallButton, OfflineIndicator } from './components/PWAInstallButton.tsx';
import { HiddenAdminConsoleModal } from './components/HiddenAdminConsoleModal.tsx';
import { AnimatedBlackGoldLogo } from './components/AnimatedBlackGoldLogo.tsx';
import {
  PicsineIntroSplash,
  PicsineHeartEnvelopeSvg,
} from './components/PicsineHeartEnvelopeSplash.tsx';
import {
  LuxuryQRScannerCard,
  LiveQRScannerPanel,
  QR_SCANNER_STYLE_LIST,
  QRScannerStyleId,
  downloadStyledQRPass,
} from './components/LuxuryQRScannerCard.tsx';
import {
  ProSubscriptionModal,
  SubscriptionStatusDTO,
  SubscriptionPlanDTO,
} from './components/ProSubscriptionModal.tsx';
import {
  SHOWCASE_DEMO_ALBUMS,
  SHOWCASE_ALBUM_CATEGORIES,
  type ShowcaseCategoryFilter,
} from './data/showcaseAlbums.ts';
import {
  DiwaliChakriCanvas,
  ChakriButton,
  type ChakriBurstEvent,
} from './components/DiwaliChakriStage.tsx';
import {
  LegalComplianceModal,
  type LegalDocTab,
} from './components/LegalComplianceModal.tsx';

const DEFAULT_OFFLINE_ALBUMS: AlbumRecord[] = SHOWCASE_DEMO_ALBUMS;

function detectInitialPolicyDoc(): LegalDocTab | null {
  if (typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search).get('policy')?.toLowerCase() || '';
  const combined = `${q} ${window.location.pathname.toLowerCase()} ${window.location.hash.toLowerCase()}`;
  if (combined.includes('privacy')) return 'privacy';
  if (combined.includes('term')) return 'terms';
  if (combined.includes('refund') || combined.includes('cancel')) return 'refund';
  if (combined.includes('deliver') || combined.includes('ship')) return 'delivery';
  if (combined.includes('contact')) return 'contact';
  return null;
}

export default function App() {
  const initialSharedSlug =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('album')
      : null;
  const initialPolicyDoc = detectInitialPolicyDoc();

  // 1. Sequence Stage: Skip splash when opening a shared QR link (?album=...) or direct policy link
  const [stage, setStage] = useState<'splash' | 'login' | 'dashboard'>(() =>
    initialSharedSlug || initialPolicyDoc ? 'dashboard' : 'splash'
  );
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocTab | null>(initialPolicyDoc);
  const [loadingSharedQRAlbum, setLoadingSharedQRAlbum] = useState<boolean>(
    Boolean(initialSharedSlug)
  );
  const [isDark, setIsDark] = useState(true);

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [albums, setAlbums] = useState<AlbumRecord[]>(DEFAULT_OFFLINE_ALBUMS);
  const [showingDemoAlbums, setShowingDemoAlbums] = useState<boolean>(true);
  const [hasUnfinishedDraft, setHasUnfinishedDraft] = useState<boolean>(false);
  const [loadingAlbums, setLoadingAlbums] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeBottomTab, setActiveBottomTab] = useState<
    'home' | 'my_albums' | 'create' | 'qr_share'
  >('home');
  const [activeBookAlbum, setActiveBookAlbum] = useState<AlbumRecord | null>(null);
  const [shareModalAlbum, setShareModalAlbum] = useState<AlbumRecord | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<AlbumRecord | null>(null);

  // Redesigned My Albums, Showcase Categories, Diwali Chakri & QR Scanner Studio States
  const [albumLayoutMode, setAlbumLayoutMode] = useState<'showcase' | 'bento'>('showcase');
  const [showcaseCategory, setShowcaseCategory] = useState<ShowcaseCategoryFilter>('all');
  const [chakriBurst, setChakriBurst] = useState<ChakriBurstEvent | null>(null);
  const [isChakriSpinning, setIsChakriSpinning] = useState(false);
  const chakriSeqRef = useRef(0);
  const [qrHubMode, setQrHubMode] = useState<'pass' | 'scan'>('pass');
  const [qrHubStyle, setQrHubStyle] = useState<QRScannerStyleId>('royal-gold');
  const [selectedQrAlbumSlug, setSelectedQrAlbumSlug] = useState<string | null>(null);
  const [qrHubCopied, setQrHubCopied] = useState(false);

  const launchChakri = (coords: { x: number; y: number }) => {
    if (isChakriSpinning) return;
    chakriSeqRef.current += 1;
    setIsChakriSpinning(true);
    setChakriBurst({
      id: chakriSeqRef.current,
      x: coords.x,
      y: coords.y,
    });
  };

  // Owner Admin Console & 30-Day Pro Subscription Gating State (server-verified only)
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionStatusDTO | null>(null);
  const [cashfreeConfigured, setCashfreeConfigured] = useState(false);
  const [cashfreeMode, setCashfreeMode] = useState<'sandbox' | 'production'>('production');
  const [proPlanPriceInr, setProPlanPriceInr] = useState<number>(139);
  const [ultraPlanPriceInr, setUltraPlanPriceInr] = useState<number>(589);
  const [availablePlans, setAvailablePlans] = useState<SubscriptionPlanDTO[]>([]);
  const [showProModal, setShowProModal] = useState(false);
  const [pendingEditAfterUpgrade, setPendingEditAfterUpgrade] = useState<AlbumRecord | null>(null);

  const isMasterAdmin = Boolean(user && idToken && subscription?.isOwnerAdmin);

  // Strict Creation Access: ONLY verified Master Owner or active 30-day Pro subscribers
  const hasProCreateAccess = Boolean(
    user && idToken && (isMasterAdmin || subscription?.hasAccess)
  );

  const openCreateOrUpgradeModal = (albumToEdit?: AlbumRecord | null) => {
    if (!hasProCreateAccess) {
      setActiveBookAlbum(null);
      setShowCreateModal(false);
      setEditingAlbum(null);
      setPendingEditAfterUpgrade(albumToEdit || null);
      setShowProModal(true);
      return;
    }
    if (albumToEdit) {
      setEditingAlbum(albumToEdit);
    } else {
      setShowCreateModal(true);
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Check if user has an unfinished album creation draft waiting to be resumed
  useEffect(() => {
    const draftKey = user?.uid ? `draft_${user.uid}` : 'draft_guest';
    getAlbumCreationDraft(draftKey).then((draft) => {
      const hasContent = Boolean(
        draft &&
          (draft.photos.length > 0 ||
            draft.title.trim() !== '' ||
            draft.subtitle.trim() !== '' ||
            Boolean(draft.musicCustomDataUrl))
      );
      setHasUnfinishedDraft(hasContent);
    });
  }, [user, showCreateModal]);

  // Step 1: Open directly into the 5-album Interactive Showcase after Splash
  // so Meta Ads / Instagram Reels visitors can explore immediately without hitting a forced login wall!
  const handleSplashComplete = React.useCallback(() => {
    setStage((prev) => (prev === 'splash' ? 'dashboard' : prev));
  }, []);

  // Step 2: Listen for Firebase Google Sign-In state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const token = await currentUser.getIdToken();
          setIdToken(token);
          setStage((prev) => (prev === 'splash' ? 'splash' : 'dashboard'));
        } catch {
          setIdToken(null);
        }
      } else {
        setIdToken(null);
        setSubscription(null);
        setShowCreateModal(false);
        setEditingAlbum(null);
        setAlbums(DEFAULT_OFFLINE_ALBUMS);
        setShowingDemoAlbums(true);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    fetch('/api/subscription/public-plan')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setCashfreeConfigured(Boolean(data.cashfreeConfigured));
        if (data.cashfreeMode === 'sandbox' || data.cashfreeMode === 'production') {
          setCashfreeMode(data.cashfreeMode);
        }
        if (typeof data.priceInr === 'number' && data.priceInr > 0) {
          setProPlanPriceInr(data.priceInr);
        }
        if (typeof data.ultraPriceInr === 'number' && data.ultraPriceInr > 0) {
          setUltraPlanPriceInr(data.ultraPriceInr);
        }
        if (Array.isArray(data.plans)) {
          setAvailablePlans(data.plans);
        }
      })
      .catch(() => {});
  }, []);

  // Step 3: Strict Album Visibility & 30-Day Pro Subscription Status Sync:
  // - Before Login (!user / !idToken): Show ONLY Demo Albums (DEFAULT_OFFLINE_ALBUMS).
  // - After Login (user + idToken): Fetch user albums AND verified subscription status from server.
  useEffect(() => {
    async function loadAlbums() {
      if (!user || !idToken) {
        setAlbums(DEFAULT_OFFLINE_ALBUMS);
        setShowingDemoAlbums(true);
        setSubscription(null);
        return;
      }

      const cachedUserAlbums = await getOfflineVaultAlbumsForUser(user.uid);
      if (cachedUserAlbums.length > 0) {
        setAlbums(cachedUserAlbums);
        setShowingDemoAlbums(false);
      } else {
        setAlbums(DEFAULT_OFFLINE_ALBUMS);
        setShowingDemoAlbums(true);
      }

      setLoadingAlbums(true);
      try {
        const [albumsRes, subRes] = await Promise.all([
          fetch('/api/albums', {
            headers: { Authorization: `Bearer ${idToken}` },
          }),
          fetch('/api/subscription/status', {
            headers: { Authorization: `Bearer ${idToken}` },
          }),
        ]);

        if (subRes.ok) {
          const subData = await subRes.json();
          if (subData.subscription) {
            setSubscription(subData.subscription);
          }
          setCashfreeConfigured(Boolean(subData.cashfreeConfigured));
          if (subData.cashfreeMode === 'sandbox' || subData.cashfreeMode === 'production') {
            setCashfreeMode(subData.cashfreeMode);
          }
          if (typeof subData.priceInr === 'number' && subData.priceInr > 0) {
            setProPlanPriceInr(subData.priceInr);
          }
          if (typeof subData.ultraPriceInr === 'number' && subData.ultraPriceInr > 0) {
            setUltraPlanPriceInr(subData.ultraPriceInr);
          }
          if (Array.isArray(subData.plans)) {
            setAvailablePlans(subData.plans);
          }
        }

        if (albumsRes.ok) {
          const data = await albumsRes.json();
          if (data.subscription && !subRes.ok) {
            setSubscription(data.subscription);
          }
          if (Array.isArray(data.albums) && data.albums.length > 0) {
            setAlbums(data.albums);
            setShowingDemoAlbums(false);
            await saveAlbumsToOfflineVault(data.albums);
          } else {
            // New logged-in user with 0 created albums -> show Demo Albums
            setAlbums(DEFAULT_OFFLINE_ALBUMS);
            setShowingDemoAlbums(true);
          }
        }
      } catch (err) {
        console.warn('Using offline cached vault albums:', err);
      } finally {
        setLoadingAlbums(false);
      }
    }
    loadAlbums();
  }, [user, idToken]);

  // Auto-verify Cashfree return_url redirect (?cf_order_id=...) if user was redirected back from a bank/UPI app
  useEffect(() => {
    if (typeof window === 'undefined' || !idToken) return;
    const params = new URLSearchParams(window.location.search);
    const cfOrderId = params.get('cf_order_id');
    if (!cfOrderId || !/^[A-Za-z0-9_-]{6,64}$/.test(cfOrderId.trim())) return;

    let cancelled = false;
    fetch('/api/cashfree/verify-payment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ orderId: cfOrderId.trim() }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.verified && data?.subscription) {
          setSubscription(data.subscription);
          setShowProModal(false);
          setShowCreateModal(true);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (typeof window !== 'undefined') {
          const nextUrl = new URL(window.location.href);
          nextUrl.searchParams.delete('cf_order_id');
          window.history.replaceState({}, '', nextUrl.pathname + nextUrl.search + nextUrl.hash);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [idToken]);

  // Support opening shared QR / WhatsApp links directly (?album=<slug>) for ANY visitor without login
  useEffect(() => {
    if (!initialSharedSlug) return;

    async function openSharedAlbum(slug: string) {
      setLoadingSharedQRAlbum(true);
      try {
        const res = await fetch(`/api/albums/shared/${encodeURIComponent(slug)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.album) {
            setActiveBookAlbum(data.album);
            await saveSingleAlbumToOfflineVault(data.album);
            setLoadingSharedQRAlbum(false);
            return;
          }
        }
      } catch {
        // Offline fallback
      }
      const localFound =
        (await getOfflineAlbumBySlug(slug)) ||
        DEFAULT_OFFLINE_ALBUMS.find((a) => a.slug === slug) ||
        DEFAULT_OFFLINE_ALBUMS[0];
      if (localFound) {
        setActiveBookAlbum(localFound);
      }
      setLoadingSharedQRAlbum(false);
    }

    openSharedAlbum(initialSharedSlug);
  }, [initialSharedSlug]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const token = await cred.user.getIdToken();
      setIdToken(token);
      setStage('dashboard');
    } catch (err: any) {
      console.warn('Google sign-in popup error:', err);
      setAuthError(
        err?.message || 'Google Sign-In could not complete. You can also enter the Studio directly below.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth).catch(() => {});
    setUser(null);
    setIdToken(null);
    setSubscription(null);
    setShowCreateModal(false);
    setEditingAlbum(null);
    setShowAdminModal(false);
    setStage('login');
  };

  const handleOpenScannedSlug = async (slug: string) => {
    const inMemory =
      albums.find((a) => a.slug === slug || String(a.id) === slug) ||
      DEFAULT_OFFLINE_ALBUMS.find((a) => a.slug === slug);
    if (inMemory) {
      setActiveBookAlbum(inMemory);
      return;
    }

    setLoadingSharedQRAlbum(true);
    try {
      const res = await fetch(`/api/albums/shared/${encodeURIComponent(slug)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.album) {
          setActiveBookAlbum(data.album);
          await saveSingleAlbumToOfflineVault(data.album);
          setLoadingSharedQRAlbum(false);
          return;
        }
      }
    } catch {
      // Offline fallback
    }
    const localFound = await getOfflineAlbumBySlug(slug);
    if (localFound) {
      setActiveBookAlbum(localFound);
    }
    setLoadingSharedQRAlbum(false);
  };

  const filteredAlbums = albums.filter((a) => {
    const matchesSearch =
      a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.subtitle.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (showingDemoAlbums && showcaseCategory !== 'all') {
      const cats = SHOWCASE_ALBUM_CATEGORIES[a.slug] || ['all'];
      return cats.includes(showcaseCategory);
    }
    return true;
  });

  const selectedQrAlbum =
    albums.find((a) => a.slug === selectedQrAlbumSlug) ||
    albums[0] ||
    DEFAULT_OFFLINE_ALBUMS[0];

  const totalPhotosCount = albums.reduce((sum, a) => sum + (a.pages?.length || 0), 0);

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#0A0A0C] text-[#141413] dark:text-[#F5F2EB] transition-colors pb-24">
      <OfflineIndicator />
      <DiwaliChakriCanvas
        burstEvent={chakriBurst}
        onActiveChange={setIsChakriSpinning}
      />

      {/* =====================================================================
          SCREEN 1: CHOREOGRAPHED GOLD ENVELOPE-HEART INTRO SPLASH SCREEN
         ===================================================================== */}
      <AnimatePresence mode="wait">
        {stage === 'splash' && (
          <PicsineIntroSplash
            key="picsine-splash"
            onComplete={handleSplashComplete}
          />
        )}

        {/* =====================================================================
            SCREEN 2: GOOGLE SIGN-IN LOGIN SCREEN (Smooth Entrance After Brighten)
           ===================================================================== */}
        {stage === 'login' && (
          <motion.div
            key="picsine-login"
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.985 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="min-h-screen flex flex-col justify-between px-6 py-8"
          >
            <div className="mx-auto flex w-full max-w-6xl items-center justify-between">
              <div
                className="flex items-center gap-3"
                title="Picsine"
              >
                <AnimatedBlackGoldLogo size="xs" />
                <span className="font-editorial text-2xl font-semibold tracking-tight">
                  Picsine
                </span>
              </div>

              <div className="flex items-center gap-3">
                <PWAInstallButton />
                <button
                  onClick={() => setIsDark(!isDark)}
                  className="rounded-lg border border-neutral-300 dark:border-neutral-800 p-2 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/50 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                  aria-label="Toggle Dark Mode"
                >
                  {isDark ? <Sun className="w-4 h-4 text-[#D4AF37]" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="mx-auto my-auto grid w-full max-w-5xl grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] shadow-2xl">
              <div className="lg:col-span-6 flex flex-col justify-center p-8 sm:p-12">
                <div className="inline-flex items-center gap-3.5 mb-6">
                  <AnimatedBlackGoldLogo
                    size="md"
                    className="shrink-0"
                  />
                  <div>
                    <span className="text-xs font-mono text-[#996515] dark:text-[#D4AF37]">
                      PICSINE CLOUD STUDIO
                    </span>
                    <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-neutral-900 dark:text-white">
                      Welcome to Picsine
                    </h1>
                  </div>
                </div>

                <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Upload your personal photos and optional event greeting audio to design an interactive 3D flipbook album with instant QR Pass &amp; WhatsApp sharing, backed by encrypted cloud database hosting and offline viewing.
                </p>

                <button
                  onClick={handleGoogleSignIn}
                  disabled={authLoading}
                  className="btn-luxury-gold mt-8 flex w-full items-center justify-center gap-3 rounded-xl bg-[#D4AF37] px-6 py-3.5 text-sm font-semibold text-[#0A0A0C] hover:bg-[#e0bd42] cursor-pointer"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path
                      fill="#0A0A0C"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 1.81-1.5 3.34-3.2 4.37v3.62h5.18c3.03-2.79 4.78-6.9 4.78-11.72 0-.8-.08-1.57-.22-2.3z"
                    />
                    <path
                      fill="#0A0A0C"
                      d="M12.18 22c4.32 0 7.95-1.43 10.6-3.88l-5.18-3.62c-1.43.96-3.27 1.53-5.42 1.53-4.17 0-7.7-2.81-8.96-6.59H-2.1v3.73C.54 18.41 5.94 22 12.18 22z"
                    />
                  </svg>
                  <span>Continue with Google Sign-In</span>
                </button>

                <button
                  onClick={() => setStage('dashboard')}
                  className="btn-luxury-interactive mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-transparent px-6 py-3 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:border-[#D4AF37]/60 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#D4AF37]" />
                  <span>Explore 3D Photo Album Studio</span>
                </button>

                {authError && (
                  <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                    {authError}
                  </p>
                )}

                <div className="mt-8 pt-6 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-4 text-xs text-neutral-500">
                  <span>Encrypted Private Hosting</span>
                  <span>·</span>
                  <span>1.50s 3D Book Flip + Hand Swipe</span>
                  <span>·</span>
                  <span>Offline IndexedDB Cache</span>
                </div>
              </div>

              <div className="lg:col-span-6 relative min-h-[320px] bg-neutral-950 flex flex-col justify-end p-8">
                <img
                  src="/src/assets/images/album_wedding_couple_1796710967404.jpg"
                  alt="Picsine 3D Heirloom Book Spread"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
                <div className="relative z-10">
                  <p className="text-xs font-mono text-[#F3E5AB]">
                    REALISTIC 3D BOOK ENGINE
                  </p>
                  <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold text-white">
                    Every Album Ends with the Animated Black &amp; Gold Picsine Crest
                  </h2>
                  <p className="mt-2 text-xs text-neutral-300 leading-relaxed">
                    Share via QR code or direct WhatsApp link. Albums unlock automatically once the phone is rotated horizontally and support hand-swipe page turning.
                  </p>
                </div>
              </div>
            </div>

            <div className="mx-auto w-full max-w-6xl text-center text-xs text-neutral-500">
              Picsine SaaS · Optimized for High-Speed Cloud &amp; Offline Album Playback
            </div>
          </motion.div>
        )}

        {/* =====================================================================
            SCREEN 3: PICSINE SAAS DASHBOARD
           ===================================================================== */}
        {stage === 'dashboard' && (
          <motion.div
            key="picsine-dashboard"
            initial={{ opacity: 0, y: 14, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="min-h-screen flex flex-col"
          >
            {/* Strict 3-Zone Top Bar Contract */}
            <header className="sticky top-0 z-30 flex items-center justify-between gap-4 sm:gap-8 border-b border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5]/95 dark:bg-[#0A0A0C]/95 backdrop-blur-md px-4 sm:px-6 py-3 sm:py-4">
              {/* Zone 1: Brand mark with animated Gold Envelope-Heart logo */}
              <a
                href="#home"
                onClick={(e) => {
                  e.preventDefault();
                  setActiveBottomTab('home');
                }}
                className="flex items-center gap-2.5 font-editorial text-2xl font-bold tracking-tight text-neutral-900 dark:text-white whitespace-nowrap shrink-0"
              >
                <AnimatedBlackGoldLogo size="xs" />
                <span>Picsine</span>
              </a>

              {/* Zone 2: 4 concise single-line text nav links */}
              <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-600 dark:text-neutral-400">
                <button
                  onClick={() => {
                    setActiveBottomTab('home');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeBottomTab === 'home'
                      ? 'text-neutral-900 dark:text-white underline underline-offset-8 decoration-[#D4AF37]'
                      : ''
                  }`}
                >
                  Home
                </button>
                <button
                  onClick={() => {
                    setActiveBottomTab('my_albums');
                    document.getElementById('albums')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeBottomTab === 'my_albums'
                      ? 'text-neutral-900 dark:text-white underline underline-offset-8 decoration-[#D4AF37]'
                      : ''
                  }`}
                >
                  My Albums
                </button>
                <button
                  onClick={() => openCreateOrUpgradeModal()}
                  className="hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Create 3D Book
                </button>
                <button
                  onClick={() => setShareModalAlbum(albums[0] || DEFAULT_OFFLINE_ALBUMS[0])}
                  className="hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  QR &amp; WhatsApp
                </button>
              </nav>

              {/* Zone 3: 1 primary action */}
              <div className="flex items-center gap-3 shrink-0">
                <button
                  onClick={() => openCreateOrUpgradeModal()}
                  className="btn-luxury-gold flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e3be42] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {hasProCreateAccess ? <Plus className="w-4 h-4" /> : <Crown className="w-4 h-4" />}
                  <span>{hasProCreateAccess ? 'Create 3D Album' : 'Plans · Create'}</span>
                </button>
              </div>
            </header>

            {/* Workspace Utility Strip below Top Bar */}
            <div className="border-b border-neutral-200/70 dark:border-neutral-800/70 bg-white/50 dark:bg-[#121216]/60 px-6 py-2.5">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
                <div
                  className="flex items-center gap-3 text-xs text-neutral-600 dark:text-neutral-400 select-none"
                >
                  <AnimatedBlackGoldLogo size="xs" />
                  <span>
                    {user
                      ? showingDemoAlbums
                        ? 'Welcome! Showing Demo Albums (Create your first album to build your private studio collection)'
                        : `Private Studio Account Active (${user.email}) · ${albums.length} Personal Albums`
                      : 'Guest Preview Mode · Showing Demo Albums (Sign in with Google to view or create your private albums)'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {isMasterAdmin ? (
                    <button
                      onClick={() => setShowAdminModal(true)}
                      className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-semibold text-[#996515] dark:text-[#F3E5AB] hover:bg-[#D4AF37]/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Master Admin Console</span>
                    </button>
                  ) : subscription?.hasAccess ? (
                    <button
                      onClick={() => setShowProModal(true)}
                      className="flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5 text-emerald-500" />
                      <span>
                        {subscription.planType === 'ultra_premium_180_days'
                          ? 'Ultra Premium'
                          : 'Pro Plan'}{' '}
                        · {subscription.daysRemaining || 30}d Left
                      </span>
                    </button>
                  ) : (
                    <button
                      onClick={() => setShowProModal(true)}
                      className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-semibold text-[#996515] dark:text-[#F3E5AB] hover:bg-[#D4AF37]/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>
                        Pro ₹{subscription?.priceInr || proPlanPriceInr} · Ultra ₹{subscription?.ultraPriceInr || ultraPlanPriceInr}
                      </span>
                    </button>
                  )}

                  <PWAInstallButton />

                  <button
                    onClick={() => setIsDark(!isDark)}
                    className="flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isDark ? (
                      <>
                        <Sun className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Light Mode</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5" />
                        <span>Dark Mode</span>
                      </>
                    )}
                  </button>

                  {user ? (
                    <div className="flex items-center gap-2 pl-2 border-l border-neutral-200 dark:border-neutral-800">
                      <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300 truncate max-w-[150px]">
                        {user.email}
                      </span>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex items-center gap-1.5 rounded-lg border border-neutral-300/90 dark:border-neutral-700/80 bg-neutral-100/80 dark:bg-neutral-900/85 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/75 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        title="Logout"
                        aria-label="Logout"
                      >
                        <LogOut className="w-3.5 h-3.5 opacity-80" />
                        <span>Logout</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setStage('login')}
                      className="rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Google Sign-In
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Main Dashboard Content Container */}
            <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6 sm:py-8">
              {/* Auto-Saved Unfinished Album Draft Banner */}
              {hasUnfinishedDraft && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4AF37] bg-[#D4AF37]/15 px-5 py-3.5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <AnimatedBlackGoldLogo size="xs" />
                    <div>
                      <p className="text-xs font-mono font-semibold text-[#996515] dark:text-[#D4AF37]">
                        UNFINISHED ALBUM DRAFT SAVED
                      </p>
                      <p className="text-xs sm:text-sm text-neutral-800 dark:text-neutral-200">
                        You have an unfinished album with uploaded photos waiting. Resume right where you left off.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => openCreateOrUpgradeModal()}
                    className="btn-luxury-gold rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e3be42] cursor-pointer shrink-0"
                  >
                    Resume Unfinished Album &rarr;
                  </button>
                </div>
              )}

              <AnimatePresence mode="wait">
              {activeBottomTab === 'home' && (
                <motion.div
                  key="tab-home-hero"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-6 sm:p-10 shadow-sm">
                    <div className="lg:col-span-7 flex flex-col justify-between">
                      <div>
                        <p className="text-xs font-mono tracking-wider text-[#996515] dark:text-[#D4AF37]">
                          PICSINE 3D HEIRLOOM ALBUM STUDIO
                        </p>
                        <h1
                          className="mt-2 font-editorial text-3xl sm:text-5xl font-semibold text-neutral-900 dark:text-white leading-tight"
                          style={{ textWrap: 'balance' }}
                        >
                          Turn Personal Photos &amp; Greetings into an Interactive 3D Book with Instant QR Pass
                        </h1>
                        <p className="mt-3 text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
                          Design personalized wedding, couple, and celebration 3D photo books with your own photos and optional personal event audio in seconds. Every album unlocks once the phone is rotated to landscape, supports smooth hand-swipe turns, and finishes with the animated golden Picsine seal.
                        </p>
                      </div>

                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        <button
                          onClick={() => openCreateOrUpgradeModal()}
                          className="btn-luxury-gold flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3 text-xs sm:text-sm font-semibold text-[#0A0A0C] hover:bg-[#e3be42] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {hasProCreateAccess ? <Plus className="w-4 h-4" /> : <Crown className="w-4 h-4" />}
                          <span>{hasProCreateAccess ? 'Upload Photos & Music' : 'Create Your 3D Album'}</span>
                        </button>

                        <button
                          onClick={() =>
                            setActiveBookAlbum(albums[1] || albums[0] || DEFAULT_OFFLINE_ALBUMS[0])
                          }
                          className="btn-luxury-interactive flex items-center gap-2 rounded-xl border border-neutral-300 dark:border-neutral-700 px-5 py-3 text-xs sm:text-sm font-medium text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:border-[#D4AF37]/70 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <BookOpen className="w-4 h-4 text-[#D4AF37]" />
                          <span>Explore 5 Free 3D Demos</span>
                        </button>
                      </div>
                    </div>

                    <div
                      onClick={() =>
                        setActiveBookAlbum(albums[1] || albums[0] || DEFAULT_OFFLINE_ALBUMS[0])
                      }
                      className="lg:col-span-5 relative min-h-[280px] rounded-2xl overflow-hidden border border-[#D4AF37]/45 group cursor-pointer shadow-[0_18px_45px_rgba(212,175,55,0.14)]"
                    >
                      <img
                        src={(albums[1] || albums[0] || DEFAULT_OFFLINE_ALBUMS[0]).coverImageUrl}
                        alt="Featured 3D Album"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/30 to-transparent" />
                      <div className="absolute top-3.5 right-3.5 z-10">
                        <ChakriButton compact visible={!isChakriSpinning} onLaunch={launchChakri} />
                      </div>
                      <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4">
                        <div>
                          <span className="text-[11px] font-mono text-[#F3E5AB]">
                            FEATURED 8-PAGE 3D FLIPBOOK
                          </span>
                          <h3 className="font-editorial text-2xl font-semibold text-white">
                            {(albums[1] || albums[0] || DEFAULT_OFFLINE_ALBUMS[0]).title}
                          </h3>
                          <p className="text-xs text-neutral-300">
                            No sign-in needed to watch · Tap to flip in 3D &rarr;
                          </p>
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
                      <p className="text-xs text-neutral-500">Interactive 3D Photo Books</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-900 dark:text-white">
                        {albums.length}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        Encrypted Cloud SQL Hosting
                      </p>
                    </div>

                    <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
                      <p className="text-xs text-neutral-500">Preserved Photo Plates</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-900 dark:text-white">
                        {totalPhotosCount}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        Synced in IndexedDB for Offline
                      </p>
                    </div>

                    <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
                      <p className="text-xs text-neutral-500">Total Album Opens</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-900 dark:text-white">
                        {albums.reduce((acc, a) => acc + (a.viewCount || 0), 0)}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        Via QR Code &amp; WhatsApp Links
                      </p>
                    </div>

                    <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-4">
                      <p className="text-xs text-neutral-500">Offline Access Status</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#996515] dark:text-[#D4AF37]">
                        100% Ready
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        Works Without Internet
                      </p>
                    </div>
                  </section>
                </motion.div>
              )}

              {/* =================================================================
                  REDESIGNED QR PASS STUDIO & LIVE CAMERA SCANNER INTERFACE
                 ================================================================= */}
              {activeBottomTab === 'qr_share' && (
                <motion.section
                  key="tab-qr-share"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="mb-10 rounded-3xl border border-[#D4AF37]/40 bg-white dark:bg-[#111116] p-6 sm:p-8 shadow-sm"
                >
                  {/* Top Scanner Studio Header + Mode Switcher */}
                  <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
                    <div>
                      <p className="text-xs font-mono text-[#996515] dark:text-[#D4AF37]">
                        Picsine Optical Pass &amp; Scanner Studio
                      </p>
                      <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold text-neutral-900 dark:text-white">
                        {qrHubMode === 'pass'
                          ? 'Animated Album QR Pass Studio'
                          : 'Scan Any Picsine Album QR'}
                      </h2>
                      <p className="mt-1 text-xs sm:text-sm text-neutral-500 max-w-2xl">
                        {qrHubMode === 'pass'
                          ? 'Choose an album and customize its animated luxury QR Pass style. Anyone scanning the pass opens the 3D flipbook instantly without logging in.'
                          : 'Use your camera, upload a QR photo, or paste a shared album link to open any 3D album directly.'}
                      </p>
                    </div>

                    {/* Interactive Mode Segmented Control */}
                    <div className="flex items-center gap-1 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-[#18181F] p-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setQrHubMode('pass')}
                        className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          qrHubMode === 'pass'
                            ? 'bg-[#D4AF37] text-[#0A0A0C] shadow-sm'
                            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>QR Pass Studio</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setQrHubMode('scan')}
                        className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          qrHubMode === 'scan'
                            ? 'bg-[#D4AF37] text-[#0A0A0C] shadow-sm'
                            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Live Scanner</span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-6">
                    <AnimatePresence mode="wait">
                      {qrHubMode === 'pass' ? (
                        <motion.div
                          key="qr-studio-pass-mode"
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
                        >
                          {/* Left Column: Live Animated Luxury QR Pass */}
                          <div className="lg:col-span-5">
                            <LuxuryQRScannerCard
                              album={selectedQrAlbum}
                              shareUrl={getPublicAlbumShareUrl(selectedQrAlbum.slug)}
                              styleId={qrHubStyle}
                              canvasId={`picsine-hub-qr-${selectedQrAlbum.slug}`}
                              size={215}
                            />
                          </div>

                          {/* Right Column: Album Selector + 4 Pass Styles + Direct Share Actions */}
                          <div className="lg:col-span-7 flex flex-col gap-6">
                            {/* 1. Select Album for QR Pass */}
                            <div>
                              <div className="flex items-center justify-between mb-2.5">
                                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                                  01. Select Album ({albums.length})
                                </span>
                                <span className="text-xs font-mono text-neutral-500">
                                  Tap any album to switch live pass
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
                                {albums.map((alb) => {
                                  const isSelected = alb.slug === selectedQrAlbum.slug;
                                  return (
                                    <button
                                      key={`select-qr-${alb.slug}`}
                                      type="button"
                                      onClick={() => setSelectedQrAlbumSlug(alb.slug)}
                                      className={`btn-luxury-interactive flex items-center gap-3 rounded-xl border p-2.5 text-left cursor-pointer ${
                                        isSelected
                                          ? 'border-[#D4AF37] bg-[#D4AF37]/12'
                                          : 'border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5] dark:bg-[#17171E] hover:border-[#D4AF37]/50'
                                      }`}
                                    >
                                      <img
                                        src={alb.coverImageUrl}
                                        alt={alb.title}
                                        referrerPolicy="no-referrer"
                                        className="h-11 w-14 rounded-lg object-cover border border-[#D4AF37]/30 shrink-0"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <p className="font-editorial text-base font-semibold text-neutral-900 dark:text-white truncate">
                                          {alb.title}
                                        </p>
                                        <p className="text-[11px] text-neutral-500 truncate">
                                          {alb.pages?.length || 0} Plates · {alb.eventDate}
                                        </p>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* 2. Choose QR Scanner Pass Visual Style */}
                            <div>
                              <div className="flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2.5">
                                <Palette className="w-3.5 h-3.5 text-[#D4AF37]" />
                                <span>02. Choose Scanner Pass Style</span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                {QR_SCANNER_STYLE_LIST.map((theme) => {
                                  const active = qrHubStyle === theme.id;
                                  return (
                                    <button
                                      key={`hub-style-${theme.id}`}
                                      type="button"
                                      onClick={() => setQrHubStyle(theme.id)}
                                      className={`btn-luxury-interactive flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                                        active
                                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-neutral-900 dark:text-[#F8E7B5]'
                                          : 'border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5] dark:bg-[#17171E] text-neutral-600 dark:text-neutral-400 hover:border-[#D4AF37]/50'
                                      }`}
                                    >
                                      <span
                                        className="h-4 w-4 rounded-full border border-white/25 shrink-0"
                                        style={{
                                          background: `linear-gradient(135deg, ${theme.exportBgTop}, ${theme.accentColor})`,
                                        }}
                                      />
                                      <span className="truncate">{theme.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* 3. Direct Link + Export & Share Controls */}
                            <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                              <div className="flex items-center gap-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5] dark:bg-[#17171E] px-3.5 py-2.5">
                                <input
                                  type="text"
                                  readOnly
                                  value={getPublicAlbumShareUrl(selectedQrAlbum.slug)}
                                  className="w-full bg-transparent text-xs font-mono text-neutral-700 dark:text-neutral-300 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await navigator.clipboard.writeText(
                                        getPublicAlbumShareUrl(selectedQrAlbum.slug)
                                      );
                                      setQrHubCopied(true);
                                      setTimeout(() => setQrHubCopied(false), 2200);
                                    } catch {
                                      // ignore
                                    }
                                  }}
                                  className="btn-luxury-interactive flex items-center gap-1.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-white dark:text-neutral-900 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  {qrHubCopied ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                  <span>{qrHubCopied ? 'Copied' : 'Copy Link'}</span>
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadStyledQRPass(
                                      `picsine-hub-qr-${selectedQrAlbum.slug}`,
                                      selectedQrAlbum,
                                      qrHubStyle
                                    )
                                  }
                                  className="btn-luxury-gold flex items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-3 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e3be42] cursor-pointer whitespace-nowrap"
                                >
                                  <Download className="w-4 h-4" />
                                  <span>Download QR Pass</span>
                                </button>

                                <a
                                  href={`https://wa.me/?text=${encodeURIComponent(
                                    `View our interactive 3D photo album "${selectedQrAlbum.title}" on Picsine:\n${getPublicAlbumShareUrl(
                                      selectedQrAlbum.slug
                                    )}`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn-luxury-interactive flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-xs font-semibold text-neutral-950 hover:bg-[#20bd5a] whitespace-nowrap"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                  <span>Share WhatsApp</span>
                                </a>

                                <button
                                  type="button"
                                  onClick={() => setActiveBookAlbum(selectedQrAlbum)}
                                  className="btn-luxury-interactive flex items-center justify-center gap-2 rounded-xl border border-neutral-300 dark:border-neutral-700 px-4 py-3 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:border-[#D4AF37] cursor-pointer whitespace-nowrap"
                                >
                                  <BookOpen className="w-4 h-4 text-[#D4AF37]" />
                                  <span>Open 3D Book</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="qr-studio-scan-mode"
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <LiveQRScannerPanel onResolveAlbumSlug={handleOpenScannedSlug} />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.section>
              )}
              </AnimatePresence>

              {/* =================================================================
                  REDESIGNED MY ALBUMS INTERFACE — EDITORIAL 3D HARDCOVER SHOWCASE
                  + INTERACTIVE BENTO PHOTOGRAPHY GALLERY SWITCHER
                 ================================================================= */}
              <section
                id="albums"
                className="mt-10 flex flex-col gap-4 border-b border-neutral-200/80 dark:border-neutral-800/80 pb-5"
              >
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-[#996515] dark:text-[#D4AF37]">
                      {!user
                        ? 'Curated Indian & Couple 3D Exhibition · Free Preview'
                        : showingDemoAlbums
                        ? 'Starter 8-Page Exhibition Collection'
                        : 'Private 3D Photo Album Studio'}
                    </p>
                    <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold text-neutral-900 dark:text-white">
                      {!user
                        ? `Showcase 3D Albums (${albums.length})`
                        : showingDemoAlbums
                        ? `Starter Showcase Albums (${albums.length})`
                        : `My Private Albums (${albums.length})`}
                    </h2>
                    <p className="mt-1 text-xs sm:text-sm text-neutral-500 max-w-xl">
                      {!user
                        ? 'Watch all 5 Indian dress, expressive eye & couple love albums in 3D — no login required.'
                        : showingDemoAlbums
                        ? 'Explore these 8-page hardcover albums or create your own private 3D book with Picsine Ultra.'
                        : 'Visible exclusively in your private library, or to guests who scan an individual album QR Pass.'}
                    </p>
                  </div>

                  {/* Search + Layout View Switcher (Book Showcase | Bento Gallery) */}
                  <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-56">
                      <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search albums..."
                        className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] pl-9 pr-4 py-2 text-xs text-neutral-900 dark:text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-1 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-[#17171E] p-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setAlbumLayoutMode('showcase')}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                          albumLayoutMode === 'showcase'
                            ? 'bg-white dark:bg-[#23232D] text-neutral-900 dark:text-[#F8E7B5] shadow-sm'
                            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        <BookMarked className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Book Showcase</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAlbumLayoutMode('bento')}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                          albumLayoutMode === 'bento'
                            ? 'bg-white dark:bg-[#23232D] text-neutral-900 dark:text-[#F8E7B5] shadow-sm'
                            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        <LayoutGrid className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Bento Gallery</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Interactive Category Filter Tabs for the 5 Showcase Albums */}
                {showingDemoAlbums && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {(
                      [
                        { id: 'all', label: 'All 5 Editions' },
                        { id: 'couples', label: 'Couple Love Stories' },
                        { id: 'indian', label: 'Indian Saree & Ethnic' },
                        { id: 'eyes', label: 'HD Eyes & Portraits' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setShowcaseCategory(cat.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                          showcaseCategory === cat.id
                            ? 'bg-[#D4AF37] text-[#0A0A0C] font-semibold shadow-sm'
                            : 'bg-neutral-200/70 dark:bg-[#17171E] text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Album Collection Stage (Switches Smoothly Between 3D Book Monograph Showcase & Bento Gallery) */}
              <div className="mt-8">
                {loadingAlbums && albums.length === 0 ? (
                  <div className="space-y-6">
                    {Array.from({ length: 2 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-64 rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] animate-pulse"
                      />
                    ))}
                  </div>
                ) : (
                  <AnimatePresence mode="wait">
                    {albumLayoutMode === 'showcase' ? (
                      /* VIEW 1: EDITORIAL 3D HARDCOVER BOOK MONOGRAPH SHOWCASE */
                      <motion.section
                        key="albums-view-showcase"
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                        className="space-y-6"
                      >
                        {filteredAlbums.map((album, idx) => {
                          const previewPlates = (album.pages || []).slice(0, 3);
                          const plateIndexLabel = String(idx + 1).padStart(2, '0');
                          return (
                            <motion.article
                              key={album.slug}
                              initial={{ opacity: 0, y: 24, scale: 0.98 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              whileHover={{ y: -4 }}
                              transition={{
                                duration: 0.45,
                                delay: Math.min(idx * 0.06, 0.3),
                                ease: [0.22, 1, 0.36, 1],
                              }}
                              className="group relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center rounded-3xl border border-neutral-200 dark:border-neutral-800/90 bg-white dark:bg-[#111116] p-5 sm:p-7 transition-colors duration-300 hover:border-[#D4AF37]/75 shadow-sm hover:shadow-[0_18px_45px_rgba(212,175,55,0.12)]"
                            >
                              {/* Left: 3D Hardcover Physical Book Mockup + Mini Filmstrip */}
                              <div className="lg:col-span-5 flex flex-col items-center">
                                <div
                                  onClick={() => setActiveBookAlbum(album)}
                                  className="relative w-full max-w-[360px] py-2 cursor-pointer"
                                >
                                  {/* Physical 3D Book with Embossed Spine + Gilded Page Stack Edge */}
                                  <div className="album-book-3d relative aspect-[16/11] w-full rounded-r-xl rounded-l-[4px] bg-[#0B0907] shadow-[0_22px_45px_rgba(0,0,0,0.45)] flex overflow-visible">
                                    {/* Left Hardcover Leather Spine */}
                                    <div className="w-5 sm:w-6 shrink-0 rounded-l-[4px] bg-gradient-to-r from-[#1A140B] via-[#2F2413] to-[#0E0B07] border-r border-[#D4AF37]/45 flex flex-col items-center justify-between py-3">
                                      <span className="h-1 w-2.5 rounded-full bg-[#D4AF37]/75" />
                                      <span className="h-1 w-2.5 rounded-full bg-[#D4AF37]/75" />
                                    </div>

                                    {/* Book Front Cover Art */}
                                    <div className="relative flex-1 overflow-hidden rounded-r-lg border-y border-r border-[#D4AF37]/50">
                                      <img
                                        src={album.coverImageUrl}
                                        alt={album.title}
                                        referrerPolicy="no-referrer"
                                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                                      />
                                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/15" />
                                      <div className="absolute inset-2.5 rounded border border-[#D4AF37]/40 pointer-events-none" />
                                      <div className="absolute bottom-3.5 left-4 right-4 text-left">
                                        <p className="text-[10px] font-mono tracking-widest text-[#F3D27A] uppercase">
                                          Edition {plateIndexLabel} · 3D Flipbook
                                        </p>
                                        <p className="font-editorial text-lg sm:text-xl italic font-semibold text-white truncate">
                                          {album.title}
                                        </p>
                                      </div>
                                    </div>

                                    {/* Stacked Cream/Gold Paper Pages Edge on Right */}
                                    <div
                                      aria-hidden="true"
                                      className="w-2.5 my-1.5 rounded-r-sm shrink-0 bg-gradient-to-r from-[#D8C59B] via-[#FAF3E3] to-[#C9B182] border-y border-r border-[#A68B53]/50 shadow-inner"
                                    />
                                  </div>
                                </div>

                                {/* Miniature Inner-Plates Filmstrip Preview */}
                                {previewPlates.length > 0 && (
                                  <div className="mt-4 flex items-center justify-center gap-2">
                                    {previewPlates.map((plate, pIdx) => (
                                      <button
                                        key={`${album.slug}-plate-${pIdx}`}
                                        type="button"
                                        onClick={() => setActiveBookAlbum(album)}
                                        className="h-10 w-14 overflow-hidden rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-[#D4AF37] transition-all hover:-translate-y-0.5 cursor-pointer"
                                        title={`Open plate ${pIdx + 1}`}
                                      >
                                        <img
                                          src={plate.imageUrl}
                                          alt={plate.caption}
                                          referrerPolicy="no-referrer"
                                          className="h-full w-full object-cover"
                                        />
                                      </button>
                                    ))}
                                    {(album.pages?.length || 0) > 3 && (
                                      <span className="pl-1 text-xs font-mono tabular-nums text-neutral-500">
                                        +{(album.pages?.length || 0) - 3} more
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Right: Clean Editorial Monograph Details & Actions */}
                              <div className="lg:col-span-7 flex flex-col justify-between gap-5">
                                <div>
                                  <div className="flex items-center justify-between gap-4">
                                    <span className="font-mono text-xs tabular-nums text-[#996515] dark:text-[#D4AF37]">
                                      {plateIndexLabel}. {album.eventDate}
                                    </span>
                                    <span className="text-xs font-mono tabular-nums text-neutral-500">
                                      {album.pages?.length || 0} Plates · {album.viewCount} Views
                                    </span>
                                  </div>

                                  <h3
                                    onClick={() => setActiveBookAlbum(album)}
                                    className="mt-2 font-editorial text-3xl sm:text-4xl font-semibold text-neutral-900 dark:text-white group-hover:text-[#996515] dark:group-hover:text-[#F3D27A] transition-colors cursor-pointer leading-tight"
                                    style={{ textWrap: 'balance' }}
                                  >
                                    {album.title}
                                  </h3>

                                  <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                                    {album.subtitle}
                                  </p>

                                  {/* Unboxed Clean Metadata Strip (Zero Pills) */}
                                  <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-neutral-500 border-t border-neutral-200/70 dark:border-neutral-800/80 pt-3.5">
                                    <span>
                                      {album.musicCustomDataUrl
                                        ? 'Personal Event Audio Attached'
                                        : 'Natural Page-Flip Audio'}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>Sky-Shot Intro Ready</span>
                                    <span aria-hidden="true">·</span>
                                    <span>Public QR Pass Active</span>
                                  </div>
                                </div>

                                {/* Primary Action Bar */}
                                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setActiveBookAlbum(album)}
                                    className="btn-luxury-gold flex items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e3be42] cursor-pointer whitespace-nowrap"
                                  >
                                    <BookOpen className="w-4 h-4" />
                                    <span>Open 3D Album</span>
                                  </button>

                                  <ChakriButton visible={!isChakriSpinning} onLaunch={launchChakri} />

                                  <button
                                    type="button"
                                    onClick={() => setShareModalAlbum(album)}
                                    className="btn-luxury-interactive flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/60 bg-[#D4AF37]/12 px-4 py-2.5 text-xs font-semibold text-[#996515] dark:text-[#F8E7B5] hover:bg-[#D4AF37]/22 cursor-pointer whitespace-nowrap"
                                  >
                                    <ScanLine className="w-4 h-4 text-[#D4AF37]" />
                                    <span>Animated QR Pass</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => openCreateOrUpgradeModal(album)}
                                    className="btn-luxury-interactive flex items-center justify-center gap-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-transparent px-4 py-2.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:border-[#D4AF37] cursor-pointer whitespace-nowrap"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-[#D4AF37]" />
                                    <span>Edit</span>
                                  </button>
                                </div>
                              </div>
                            </motion.article>
                          );
                        })}

                        {/* Full-Width Editorial Create New Album Strip */}
                        <motion.button
                          type="button"
                          whileHover={{ y: -3 }}
                          whileTap={{ scale: 0.99 }}
                          onClick={() => openCreateOrUpgradeModal()}
                          className="flex w-full flex-col sm:flex-row items-center justify-between gap-4 rounded-3xl border border-dashed border-[#D4AF37]/55 bg-[#D4AF37]/6 hover:bg-[#D4AF37]/12 hover:border-[#D4AF37] px-7 py-6 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-4">
                            <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#D4AF37]/20 text-[#996515] dark:text-[#D4AF37] shrink-0">
                              <Plus className="h-6 w-6" />
                            </div>
                            <div>
                              <h3 className="font-editorial text-2xl font-semibold text-neutral-900 dark:text-white">
                                Create a New 3D Hardcover Album
                              </h3>
                              <p className="mt-0.5 text-xs text-neutral-500">
                                Upload photos and studio audio to craft a shareable 3D flipbook with its own animated QR Pass.
                              </p>
                            </div>
                          </div>
                          <span className="btn-luxury-gold rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#0A0A0C] whitespace-nowrap shrink-0">
                            Upload Photos &rarr;
                          </span>
                        </motion.button>
                      </motion.section>
                    ) : (
                      /* VIEW 2: MEDIA-FIRST BENTO PHOTOGRAPHY GALLERY */
                      <motion.section
                        key="albums-view-bento"
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                      >
                        {filteredAlbums.map((album, idx) => {
                          const isFeaturedWide = idx === 0 && filteredAlbums.length > 1;
                          return (
                            <motion.article
                              key={`bento-${album.slug}`}
                              initial={{ opacity: 0, y: 18 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.42,
                                delay: Math.min(idx * 0.06, 0.3),
                                ease: [0.22, 1, 0.36, 1],
                              }}
                              className={`group relative overflow-hidden rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-[#0B0907] min-h-[340px] flex flex-col justify-end transition-all duration-300 hover:-translate-y-1 hover:border-[#D4AF37]/75 ${
                                isFeaturedWide ? 'md:col-span-2 min-h-[380px]' : ''
                              }`}
                            >
                              <img
                                src={album.coverImageUrl}
                                alt={album.title}
                                referrerPolicy="no-referrer"
                                onClick={() => setActiveBookAlbum(album)}
                                className="absolute inset-0 h-full w-full object-cover cursor-pointer transition-transform duration-700 group-hover:scale-105"
                              />
                              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/15" />

                              {/* Top-Right Compact Animated QR Scanner Trigger */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShareModalAlbum(album);
                                }}
                                className="btn-luxury-interactive absolute right-4 top-4 z-10 flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/70 bg-black/70 px-3 py-2 text-xs font-semibold text-[#F8E7B5] backdrop-blur-md hover:bg-[#D4AF37] hover:text-[#0A0A0C] cursor-pointer"
                                title="Open Animated QR Pass"
                              >
                                <ScanLine className="w-3.5 h-3.5" />
                                <span>QR Pass</span>
                              </button>

                              {/* Bottom Editorial Overlay */}
                              <div className="relative z-10 p-6">
                                <p className="text-xs font-mono tabular-nums text-[#F3D27A]">
                                  {album.eventDate} · {album.pages?.length || 0} Plates · {album.viewCount} Views
                                </p>
                                <h3
                                  onClick={() => setActiveBookAlbum(album)}
                                  className="mt-1.5 font-editorial text-3xl font-semibold text-white cursor-pointer"
                                >
                                  {album.title}
                                </h3>
                                <p className="mt-1 text-xs text-neutral-300 line-clamp-1">
                                  {album.subtitle}
                                </p>

                                <div className="mt-4 flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setActiveBookAlbum(album)}
                                    className="btn-luxury-gold flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e3be42] cursor-pointer whitespace-nowrap"
                                  >
                                    <BookOpen className="w-3.5 h-3.5" />
                                    <span>Open 3D Book</span>
                                  </button>
                                  <ChakriButton compact visible={!isChakriSpinning} onLaunch={launchChakri} />
                                  <button
                                    type="button"
                                    onClick={() => openCreateOrUpgradeModal(album)}
                                    className="btn-luxury-interactive flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/55 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm hover:border-[#D4AF37] cursor-pointer whitespace-nowrap"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-[#D4AF37]" />
                                    <span>Edit</span>
                                  </button>
                                </div>
                              </div>
                            </motion.article>
                          );
                        })}

                        <motion.button
                          type="button"
                          whileHover={{ y: -4, scale: 1.01 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => openCreateOrUpgradeModal()}
                          className="flex min-h-[340px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#D4AF37]/45 bg-[#D4AF37]/5 hover:bg-[#D4AF37]/12 hover:border-[#D4AF37] p-8 text-center transition-colors cursor-pointer"
                        >
                          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D4AF37]/20 text-[#996515] dark:text-[#D4AF37]">
                            <Plus className="h-7 w-7" />
                          </div>
                          <h3 className="mt-4 font-editorial text-2xl font-semibold text-neutral-900 dark:text-white">
                            Create New 3D Album
                          </h3>
                          <p className="mt-1.5 text-xs text-neutral-500 max-w-xs leading-relaxed">
                            Upload photos &amp; music to generate an instant 3D book with an animated QR Pass.
                          </p>
                        </motion.button>
                      </motion.section>
                    )}
                  </AnimatePresence>
                )}
              </div>

              {/* Encrypted Data Security, Offline Access & Compliance Overview Section */}
              <section className="mt-12 rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] p-6 sm:p-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#996515] dark:text-[#D4AF37]">
                      <ShieldCheck className="w-4 h-4" />
                      <span>01. Encrypted Private Hosting</span>
                    </div>
                    <h3 className="mt-1 font-editorial text-xl font-semibold text-neutral-900 dark:text-white">
                      Secure Cloud SQL Database
                    </h3>
                    <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      Personal photos and optional greeting audio are saved in encrypted PostgreSQL storage linked strictly to your verified Google account and private QR share link.
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#996515] dark:text-[#D4AF37]">
                      <HardDriveDownload className="w-4 h-4" />
                      <span>02. Offline IndexedDB &amp; PWA</span>
                    </div>
                    <h3 className="mt-1 font-editorial text-xl font-semibold text-neutral-900 dark:text-white">
                      View Albums Without Internet
                    </h3>
                    <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      Picsine caches your albums locally inside your browser&apos;s IndexedDB and Service Worker cache so you can flip through every 3D page anytime offline.
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#996515] dark:text-[#D4AF37]">
                      <Lock className="w-4 h-4" />
                      <span>03. 100% Refund Protection</span>
                    </div>
                    <h3 className="mt-1 font-editorial text-xl font-semibold text-neutral-900 dark:text-white">
                      Pro (₹{proPlanPriceInr}/30d) &amp; Ultra Premium (₹{ultraPlanPriceInr}/6m)
                    </h3>
                    <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      Instant digital tool activation via Cashfree Payments (India&apos;s 3rd largest payment gateway). If a paid pass fails to activate, a 100% refund is processed within 5–7 business days.
                    </p>
                  </div>
                </div>
              </section>
            </main>

            <footer className="mt-12 border-t border-neutral-200 dark:border-neutral-800 px-6 py-8 text-xs text-neutral-500">
              <div className="mx-auto max-w-7xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <AnimatedBlackGoldLogo size="xs" />
                    <span className="font-medium text-neutral-700 dark:text-neutral-300">
                      Picsine — Personalized 3D Photo Album &amp; Digital Greeting Studio
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-neutral-600 dark:text-neutral-400">
                    <span>Merchant: {subscription?.merchantName || 'Picsine'}</span>
                    <span aria-hidden="true">·</span>
                    <span>Deoria, Uttar Pradesh, India</span>
                    <span aria-hidden="true">·</span>
                    <a
                      href="tel:+919026977582"
                      className="text-[#996515] dark:text-[#F3D27A] hover:underline"
                    >
                      +91 9026977582
                    </a>
                    <span aria-hidden="true">·</span>
                    <a
                      href="mailto:cv8715833@gmail.com"
                      className="text-[#996515] dark:text-[#F3D27A] hover:underline"
                    >
                      cv8715833@gmail.com
                    </a>
                    <span aria-hidden="true">·</span>
                    <a
                      href="mailto:yashvishawakarma898@gmail.com"
                      className="hover:text-[#996515] dark:hover:text-[#F3D27A] hover:underline"
                    >
                      yashvishawakarma898@gmail.com
                    </a>
                  </div>
                </div>

                {/* Mandatory Compliance & Legal Policy Navigation Links */}
                <nav
                  aria-label="Legal and Policy Links"
                  className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-neutral-200/70 dark:border-neutral-800/80 pt-4"
                >
                  <a
                    href="/privacy-policy"
                    onClick={(e) => {
                      e.preventDefault();
                      setActiveLegalDoc('privacy');
                    }}
                    className="hover:text-neutral-900 dark:hover:text-[#F3D27A] hover:underline transition-colors cursor-pointer"
                  >
                    Privacy Policy
                  </a>
                  <a
                    href="/terms-and-conditions"
                    onClick={(e) => {
                      e.preventDefault();
                      setActiveLegalDoc('terms');
                    }}
                    className="hover:text-neutral-900 dark:hover:text-[#F3D27A] hover:underline transition-colors cursor-pointer"
                  >
                    Terms &amp; Conditions
                  </a>
                  <a
                    href="/refund-policy"
                    onClick={(e) => {
                      e.preventDefault();
                      setActiveLegalDoc('refund');
                    }}
                    className="hover:text-neutral-900 dark:hover:text-[#F3D27A] hover:underline transition-colors cursor-pointer"
                  >
                    Refund &amp; Cancellation Policy
                  </a>
                  <a
                    href="/shipping-delivery-policy"
                    onClick={(e) => {
                      e.preventDefault();
                      setActiveLegalDoc('delivery');
                    }}
                    className="hover:text-neutral-900 dark:hover:text-[#F3D27A] hover:underline transition-colors cursor-pointer"
                  >
                    Digital Delivery Policy
                  </a>
                  <a
                    href="/contact-us"
                    onClick={(e) => {
                      e.preventDefault();
                      setActiveLegalDoc('contact');
                    }}
                    className="hover:text-neutral-900 dark:hover:text-[#F3D27A] hover:underline transition-colors cursor-pointer"
                  >
                    Contact &amp; Support Desk
                  </a>
                </nav>
              </div>
            </footer>

            {/* =====================================================================
                BOTTOM 5-BUTTON ESSENTIAL NAVIGATION DOCK (Includes Picsine Ultra Payment Tab)
               ===================================================================== */}
            <nav
              aria-label="Bottom Primary Navigation"
              style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
              className="fixed bottom-0 inset-x-0 z-40 border-t border-[#D4AF37]/30 bg-[#FAF8F5]/95 dark:bg-[#0D0D11]/95 backdrop-blur-lg px-2 sm:px-4 pt-2 shadow-[0_-10px_30px_rgba(0,0,0,0.35)]"
            >
              <div className="mx-auto grid max-w-2xl grid-cols-5 gap-1 sm:gap-2">
                <button
                  onClick={() => {
                    setActiveBottomTab('home');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeBottomTab === 'home'
                      ? 'text-[#996515] dark:text-[#D4AF37] bg-[#D4AF37]/15 font-semibold'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <Home className="w-4 h-4" />
                  <span>Home</span>
                </button>

                <button
                  onClick={() => {
                    setActiveBottomTab('my_albums');
                    document.getElementById('albums')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeBottomTab === 'my_albums'
                      ? 'text-[#996515] dark:text-[#D4AF37] bg-[#D4AF37]/15 font-semibold'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <Library className="w-4 h-4" />
                  <span>Albums</span>
                </button>

                <button
                  onClick={() => {
                    setActiveBottomTab('create');
                    openCreateOrUpgradeModal();
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    showCreateModal || activeBottomTab === 'create'
                      ? 'text-[#996515] dark:text-[#D4AF37] bg-[#D4AF37]/15 font-semibold'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Create</span>
                </button>

                <button
                  onClick={() => {
                    setActiveBottomTab('qr_share');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    shareModalAlbum || activeBottomTab === 'qr_share'
                      ? 'text-[#996515] dark:text-[#D4AF37] bg-[#D4AF37]/15 font-semibold'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>QR Pass</span>
                </button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setShowProModal(true)}
                  className={`relative overflow-hidden flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    showProModal
                      ? 'text-[#0A0A0C] bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] shadow-[0_0_18px_rgba(212,175,55,0.45)]'
                      : subscription?.hasAccess || isMasterAdmin
                      ? 'text-emerald-600 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/30'
                      : 'text-[#996515] dark:text-[#FFD700] bg-[#D4AF37]/14 border border-[#D4AF37]/40 hover:bg-[#D4AF37]/25'
                  }`}
                >
                  {!showProModal && !subscription?.hasAccess && !isMasterAdmin && (
                    <motion.span
                      aria-hidden="true"
                      animate={{ x: ['-120%', '220%'] }}
                      transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }}
                      className="pointer-events-none absolute inset-y-0 w-1/2 skew-x-[-20deg] bg-gradient-to-r from-transparent via-[#FFE57F]/25 to-transparent"
                    />
                  )}
                  <motion.span
                    animate={
                      !subscription?.hasAccess && !isMasterAdmin
                        ? { scale: [1, 1.16, 1], rotate: [0, -8, 8, 0] }
                        : undefined
                    }
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="relative z-10 flex items-center"
                  >
                    <Crown className="w-4 h-4" />
                  </motion.span>
                  <span className="relative z-10">Plans</span>
                </motion.button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instant Animated Gold Envelope-Heart Loading Overlay when someone scans a QR code (?album=<slug>) */}
      <AnimatePresence>
        {loadingSharedQRAlbum && !activeBookAlbum && (
          <motion.div
            key="qr-loading-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.45 } }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#000000] p-6 text-center"
          >
            <PicsineHeartEnvelopeSvg
              mode="loader"
              className="w-[min(74vw,340px)] h-auto overflow-visible"
            />
            <p className="mt-4 font-editorial text-2xl italic text-[#F3E5AB]">
              Opening Shared 3D Photo Album...
            </p>
            <p className="mt-1 text-xs font-mono text-[#e8cf90]/70">
              PUBLIC QR ACCESS · NO LOGIN REQUIRED
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Smooth Opening & Closing Transitions for 3D Book Viewer */}
      <AnimatePresence>
        {activeBookAlbum && (
          <motion.div
            key={`book-viewer-${activeBookAlbum.slug}`}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-50"
          >
            <BookFlipViewer3D
              album={activeBookAlbum}
              onClose={() => setActiveBookAlbum(null)}
              onOpenShare={(alb) => setShareModalAlbum(alb)}
              onEditAlbum={(alb) => openCreateOrUpgradeModal(alb)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Smooth Opening & Closing Transitions for Share QR Modal */}
      <AnimatePresence>
        {shareModalAlbum && (
          <ShareQRModal
            key={`share-modal-${shareModalAlbum.slug}`}
            album={shareModalAlbum}
            onClose={() => setShareModalAlbum(null)}
            onOpenAlbum={(alb) => setActiveBookAlbum(alb)}
          />
        )}
      </AnimatePresence>

      {/* Smooth Opening & Closing Transitions for Create / Edit Album Studio (Strictly Pro / Owner only) */}
      <AnimatePresence>
        {hasProCreateAccess && (showCreateModal || editingAlbum) && (
          <CreateAlbumModal
            key={editingAlbum ? `edit-modal-${editingAlbum.id}` : 'create-modal'}
            idToken={idToken}
            userUid={user?.uid || null}
            editingAlbum={editingAlbum}
            onRequireProUpgrade={() => {
              setShowCreateModal(false);
              setEditingAlbum(null);
              setShowProModal(true);
            }}
            onClose={() => {
              setShowCreateModal(false);
              setEditingAlbum(null);
            }}
            onCreateSuccess={async (savedAlbum, isEdit) => {
              if (isEdit) {
                setAlbums((prev) => {
                  const exists = prev.some(
                    (a) => a.id === savedAlbum.id || a.slug === savedAlbum.slug
                  );
                  if (exists) {
                    return prev.map((a) =>
                      a.id === savedAlbum.id || a.slug === savedAlbum.slug
                        ? savedAlbum
                        : a
                    );
                  }
                  return [savedAlbum, ...prev];
                });
              } else {
                const updated = showingDemoAlbums ? [savedAlbum] : [savedAlbum, ...albums];
                setAlbums(updated);
                setShowingDemoAlbums(false);
                setHasUnfinishedDraft(false);
              }
              await saveSingleAlbumToOfflineVault(savedAlbum);
              setShowCreateModal(false);
              setEditingAlbum(null);
              setActiveBookAlbum(savedAlbum);
            }}
          />
        )}
      </AnimatePresence>

      {/* Dual-Plan Cashfree Checkout Modal (Pro Plan ₹139 / 30d & Ultra Premium Plan ₹589 / 6m) */}
      <AnimatePresence>
        {showProModal && (
          <ProSubscriptionModal
            key="pro-subscription-modal"
            onClose={() => {
              setShowProModal(false);
              setPendingEditAfterUpgrade(null);
            }}
            idToken={idToken}
            userEmail={user?.email}
            userName={user?.displayName}
            onRequireGoogleSignIn={handleGoogleSignIn}
            subscription={subscription}
            cashfreeConfigured={cashfreeConfigured}
            cashfreeMode={cashfreeMode}
            defaultPriceInr={proPlanPriceInr}
            defaultUltraPriceInr={ultraPlanPriceInr}
            plans={availablePlans}
            onOpenLegalDoc={(tab) => setActiveLegalDoc(tab)}
            onSubscriptionActivated={(sub) => {
              setSubscription(sub);
              setShowProModal(false);
              if (pendingEditAfterUpgrade) {
                setEditingAlbum(pendingEditAfterUpgrade);
                setPendingEditAfterUpgrade(null);
              } else {
                setShowCreateModal(true);
              }
            }}
          />
        )}
      </AnimatePresence>

      {/* Public Legal Compliance Pages Modal (Privacy, Terms, Refund, Digital Delivery, Contact) */}
      <AnimatePresence>
        {activeLegalDoc && (
          <LegalComplianceModal
            key="legal-compliance-modal"
            activeTab={activeLegalDoc}
            onSelectTab={(tab) => setActiveLegalDoc(tab)}
            onClose={() => setActiveLegalDoc(null)}
            merchantName={subscription?.merchantName || 'Picsine'}
            priceInr={proPlanPriceInr}
            ultraPriceInr={ultraPlanPriceInr}
          />
        )}
      </AnimatePresence>

      {/* Smooth Opening & Closing Transitions for Master Admin Console (Verified Owner Only) */}
      <AnimatePresence>
        {isMasterAdmin && Boolean(idToken) && showAdminModal && (
          <HiddenAdminConsoleModal
            key="admin-console-modal"
            idToken={idToken}
            currentUserEmail={user?.email}
            isVerifiedAdmin={isMasterAdmin}
            onRequireGoogleSignIn={handleGoogleSignIn}
            onClose={() => setShowAdminModal(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
