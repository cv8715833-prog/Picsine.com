import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Trash2,
  HardDrive,
  Users,
  RefreshCw,
  CheckCircle2,
  Lock,
  Crown,
  ShieldCheck,
  KeyRound,
  IndianRupee,
  BarChart3,
  Save,
} from 'lucide-react';
import { AnimatedBlackGoldLogo } from './AnimatedBlackGoldLogo.tsx';
import { PicsineFastLoader } from './PicsineFastLoader.tsx';

interface AdminUserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string | null;
  isAdmin: boolean;
  proStatus?: 'owner_unlimited' | 'pro_30_days' | 'ultra_premium_180_days' | 'free_demo';
  proDaysRemaining?: number;
  proExpiresAt?: string | null;
  albumCount: number;
  photoCount: number;
  createdAt?: string;
}

interface AdminStorageMetrics {
  totalQuotaBytes: number;
  usedBytes: number;
  freeBytes: number;
  usedMB: number;
  freeMB: number;
  totalGB: number;
  freeGB: number;
  percentUsed: number;
  totalUsers: number;
  totalAlbums: number;
  totalPhotos: number;
}

interface AdminCashfreeOverview {
  merchantName: string;
  cashfreeConfigured: boolean;
  cashfreeMode: 'sandbox' | 'production';
  proPriceInr: number;
  ultraPriceInr: number;
  totalActiveProUsers: number;
  totalRevenueInr: number;
  metaPixelId?: string;
}

interface HiddenAdminConsoleModalProps {
  onClose: () => void;
  idToken: string | null;
  currentUserEmail?: string | null;
  isVerifiedAdmin?: boolean;
  onRequireGoogleSignIn?: () => Promise<void>;
}

export const HiddenAdminConsoleModal: React.FC<HiddenAdminConsoleModalProps> = ({
  onClose,
  idToken,
  currentUserEmail,
  isVerifiedAdmin = false,
}) => {
  const isVerifiedOwner = Boolean(idToken && isVerifiedAdmin);

  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [storage, setStorage] = useState<AdminStorageMetrics | null>(null);
  const [cashfreeStats, setCashfreeStats] = useState<AdminCashfreeOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [metaPixelInput, setMetaPixelInput] = useState('');
  const [savedMetaPixelId, setSavedMetaPixelId] = useState('');
  const [savingPixel, setSavingPixel] = useState(false);
  const [pixelStatusMsg, setPixelStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const fetchOverview = async () => {
    if (!idToken || !isVerifiedOwner) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Unauthorized admin access.');
      }

      const data = await res.json();
      setUsers(data.users || []);
      setStorage(data.storage || null);
      const resolvedPixelId = typeof data.metaPixelId === 'string' ? data.metaPixelId : '';
      setSavedMetaPixelId(resolvedPixelId);
      setMetaPixelInput(resolvedPixelId);
      setCashfreeStats({
        merchantName: data.merchantName || 'Picsine',
        cashfreeConfigured: Boolean(data.cashfreeConfigured),
        cashfreeMode: data.cashfreeMode === 'sandbox' ? 'sandbox' : 'production',
        proPriceInr: data.proPriceInr || 139,
        ultraPriceInr: data.ultraPriceInr || 589,
        totalActiveProUsers: data.totalActiveProUsers || 0,
        totalRevenueInr: data.totalRevenueInr || 0,
        metaPixelId: resolvedPixelId,
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load backend admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isVerifiedOwner) {
      fetchOverview();
    }
  }, [isVerifiedOwner, idToken]);

  const handleDeleteUser = async (targetUser: AdminUserRecord) => {
    if (targetUser.isAdmin || !idToken) return;
    setDeletingUid(targetUser.uid);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(targetUser.uid)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Could not delete user.');
      }

      const data = await res.json();
      if (data.overview) {
        setUsers(data.overview.users || []);
        setStorage(data.overview.storage || null);
        setCashfreeStats({
          merchantName: data.overview.merchantName || 'Picsine',
          cashfreeConfigured: Boolean(data.overview.cashfreeConfigured),
          cashfreeMode: data.overview.cashfreeMode === 'sandbox' ? 'sandbox' : 'production',
          proPriceInr: data.overview.proPriceInr || 139,
          ultraPriceInr: data.overview.ultraPriceInr || 589,
          totalActiveProUsers: data.overview.totalActiveProUsers || 0,
          totalRevenueInr: data.overview.totalRevenueInr || 0,
        });
      } else {
        setUsers((prev) => prev.filter((u) => u.uid !== targetUser.uid));
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete user.');
    } finally {
      setDeletingUid(null);
    }
  };

  const handleSaveMetaPixel = async (clearPixel = false) => {
    if (!idToken) return;
    const candidate = clearPixel ? '' : metaPixelInput.trim();
    if (candidate && !/^\d{8,20}$/.test(candidate)) {
      setPixelStatusMsg({
        type: 'err',
        text: 'Please enter a valid numeric Meta Pixel ID (8 to 20 digits only).',
      });
      return;
    }

    setSavingPixel(true);
    setPixelStatusMsg(null);
    try {
      const res = await fetch('/api/admin/settings/meta-pixel', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ metaPixelId: candidate }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not update Meta Pixel ID.');
      }
      const nextId = typeof data.metaPixelId === 'string' ? data.metaPixelId : '';
      setSavedMetaPixelId(nextId);
      setMetaPixelInput(nextId);
      setPixelStatusMsg({
        type: 'ok',
        text: nextId
          ? `Meta Pixel ID ${nextId} saved. Tracking starts on page load for all visitors.`
          : 'Meta Pixel ID cleared. Tracking is now disabled.',
      });
    } catch (err: any) {
      setPixelStatusMsg({
        type: 'err',
        text: err?.message || 'Failed to save Meta Pixel ID.',
      });
    } finally {
      setSavingPixel(false);
    }
  };

  if (!isVerifiedOwner) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-start justify-center bg-black/85 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.97 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative my-4 sm:my-8 w-full max-w-4xl rounded-2xl border border-[#D4AF37]/50 bg-[#FAF8F5] dark:bg-[#101014] shadow-2xl overflow-hidden"
      >
        {/* Sticky Top Header Bar */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5]/95 dark:bg-[#101014]/95 backdrop-blur-md px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <AnimatedBlackGoldLogo size="xs" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#996515] dark:text-[#D4AF37]">
                <Lock className="w-3 h-3 shrink-0" />
                <span>HIDDEN MASTER ADMIN CONSOLE</span>
              </div>
              <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-neutral-900 dark:text-white truncate">
                Backend Users, Pro Plans &amp; Storage Control
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-600 dark:text-red-300 hover:bg-red-500 hover:text-white transition-colors shrink-0 cursor-pointer"
            aria-label="Close Admin Console"
          >
            <X className="w-4 h-4" />
            <span>Close Admin</span>
          </button>
        </div>

        <div className="p-5 sm:p-7">
          {!isVerifiedOwner ? null : (
            /* Unlocked Master Admin Dashboard */
            <div className="space-y-6">
              {/* Master Admin Identity Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-neutral-800 dark:text-[#F3E5AB]">
                  <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                  <span>
                    Owner Free Unlimited Active{currentUserEmail ? `: ` : ''}
                    {currentUserEmail && <strong className="font-mono">{currentUserEmail}</strong>}
                  </span>
                </div>

                <button
                  onClick={fetchOverview}
                  disabled={loading}
                  className="flex items-center gap-1.5 rounded-lg bg-neutral-900 dark:bg-white px-3 py-1.5 text-xs font-medium text-white dark:text-neutral-900 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {loading ? (
                    <PicsineFastLoader size="xs" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>{loading ? 'Refreshing...' : 'Refresh Live Backend'}</span>
                </button>
              </div>

              {/* Cashfree Ultra Subscriptions & Revenue Card */}
              {cashfreeStats && (
                <div className="rounded-2xl border border-[#D4AF37]/35 bg-white dark:bg-[#16161C] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Crown className="w-5 h-5 text-[#D4AF37]" />
                      <div>
                        <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                          Cashfree Picsine Plans (Pro &amp; Ultra Premium) &amp; Revenue
                        </h3>
                        <p className="text-xs text-neutral-500">
                          Merchant Account Name: <strong className="text-[#996515] dark:text-[#F3E5AB]">{cashfreeStats.merchantName}</strong>
                        </p>
                      </div>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        cashfreeStats.cashfreeConfigured
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/35'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        {cashfreeStats.cashfreeConfigured
                          ? `Cashfree ${cashfreeStats.cashfreeMode === 'sandbox' ? 'Sandbox' : 'Live'} Keys Connected`
                          : 'Cashfree Keys Pending in Secrets'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-neutral-200/70 dark:border-neutral-800">
                    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5] dark:bg-[#111116] p-3">
                      <span className="text-[11px] text-neutral-500">Pro Plan (30 Days)</span>
                      <p className="mt-0.5 font-mono text-lg font-bold text-[#996515] dark:text-[#D4AF37] tabular-nums flex items-center gap-1">
                        <IndianRupee className="w-4 h-4" />
                        <span>{cashfreeStats.proPriceInr}</span>
                      </p>
                    </div>
                    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5] dark:bg-[#111116] p-3">
                      <span className="text-[11px] text-neutral-500">Ultra Premium (6 Mo)</span>
                      <p className="mt-0.5 font-mono text-lg font-bold text-[#996515] dark:text-[#FFD700] tabular-nums flex items-center gap-1">
                        <IndianRupee className="w-4 h-4" />
                        <span>{cashfreeStats.ultraPriceInr}</span>
                      </p>
                    </div>
                    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5] dark:bg-[#111116] p-3">
                      <span className="text-[11px] text-neutral-500">Active Paid Users</span>
                      <p className="mt-0.5 font-mono text-lg font-bold text-neutral-900 dark:text-white tabular-nums">
                        {cashfreeStats.totalActiveProUsers} Users
                      </p>
                    </div>
                    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5] dark:bg-[#111116] p-3">
                      <span className="text-[11px] text-neutral-500">Verified Cashfree Revenue</span>
                      <p className="mt-0.5 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums flex items-center gap-1">
                        <IndianRupee className="w-4 h-4" />
                        <span>{cashfreeStats.totalRevenueInr.toLocaleString('en-IN')}</span>
                      </p>
                    </div>
                  </div>

                  {/* Quick Setup Guide for Owner */}
                  <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5] dark:bg-[#111116] p-4 text-xs text-neutral-700 dark:text-neutral-300 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-semibold text-[#996515] dark:text-[#F3E5AB]">
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Cashfree App ID &amp; Secret Key Setup Guide (How It Works)</span>
                    </div>
                    <ol className="list-decimal pl-4 space-y-1 text-[11px] leading-relaxed text-neutral-600 dark:text-neutral-400">
                      <li>
                        Sign in to the Cashfree Merchant Dashboard (<strong className="text-neutral-800 dark:text-neutral-200">merchant.cashfree.com</strong>), go to{' '}
                        <strong className="text-neutral-800 dark:text-neutral-200">Developers &rarr; Payment Gateway &rarr; API Keys</strong>, and copy your{' '}
                        <strong>App ID</strong> and <strong>Secret Key</strong>. Set your checkout Brand / Display Name to <strong>Picsine</strong>.
                      </li>
                      <li>
                        Save <code className="font-mono text-[#D4AF37]">CASHFREE_APP_ID</code> and{' '}
                        <code className="font-mono text-[#D4AF37]">CASHFREE_SECRET_KEY</code> in <strong>Settings &rarr; Secrets</strong> (optional env: <code className="font-mono">CASHFREE_PRO_PRICE_INR=&quot;139&quot;</code>, <code className="font-mono">CASHFREE_ULTRA_PRICE_INR=&quot;589&quot;</code>).
                      </li>
                      <li>
                        Optional Webhook Security: In Cashfree Dashboard &rarr; Webhooks, add <code className="font-mono text-[#D4AF37]">https://picsine.ai.studio/api/cashfree/webhook</code>.
                      </li>
                      <li>
                        After every payment, the server verifies the order status directly with Cashfree APIs and HMAC-SHA256 webhook signatures before unlocking the user&apos;s <strong>Pro Plan (30 Days)</strong> or <strong>Ultra Premium Plan (6 Months)</strong> — preventing any client-side tampering.
                      </li>
                    </ol>
                  </div>
                </div>
              )}

              {/* Meta Ads Pixel Tracking Configuration Card */}
              <div className="rounded-2xl border border-[#D4AF37]/35 bg-white dark:bg-[#16161C] p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <BarChart3 className="w-5 h-5 text-[#D4AF37]" />
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                        Meta Ads Pixel Setup (Instagram &amp; Facebook Conversion Tracking)
                      </h3>
                      <p className="text-xs text-neutral-500">
                        Automatically fires PageView, ViewContent, InitiateCheckout, and Purchase events.
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-mono font-semibold ${
                      savedMetaPixelId
                        ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800/60 text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {savedMetaPixelId ? `Active · ID: ${savedMetaPixelId}` : 'Not Configured'}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={metaPixelInput}
                    onChange={(e) =>
                      setMetaPixelInput(e.target.value.replace(/\D/g, '').slice(0, 20))
                    }
                    placeholder="Enter numeric Meta Pixel ID (e.g. 123456789012345)"
                    className="flex-1 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-[#FAF8F5] dark:bg-[#111116] px-4 py-2.5 text-xs font-mono text-neutral-900 dark:text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={savingPixel}
                    onClick={() => handleSaveMetaPixel(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e3be42] disabled:opacity-55 cursor-pointer shrink-0"
                  >
                    {savingPixel ? <PicsineFastLoader size="xs" /> : <Save className="w-3.5 h-3.5" />}
                    <span>{savingPixel ? 'Saving...' : 'Save Pixel ID'}</span>
                  </button>
                  {savedMetaPixelId && (
                    <button
                      type="button"
                      disabled={savingPixel}
                      onClick={() => handleSaveMetaPixel(true)}
                      className="inline-flex items-center justify-center rounded-xl border border-neutral-300 dark:border-neutral-700 bg-transparent px-4 py-2.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200 hover:border-neutral-500 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {pixelStatusMsg && (
                  <p
                    className={`rounded-xl border px-3.5 py-2 text-xs ${
                      pixelStatusMsg.type === 'ok'
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-red-500/35 bg-red-500/10 text-red-600 dark:text-red-300'
                    }`}
                  >
                    {pixelStatusMsg.text}
                  </p>
                )}

                <p className="text-[11px] text-neutral-500 leading-relaxed">
                  Paste your 8–20 digit numeric Pixel ID from Meta Events Manager (Data Sources &rarr; Datasets). You can also set the optional <code className="font-mono text-[#996515] dark:text-[#D4AF37]">META_PIXEL_ID</code> environment variable in Secrets as a fallback.
                </p>
              </div>

              {/* Cloud SQL Backend Storage & Capacity Gauge */}
              {storage && (
                <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#16161C] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      <HardDrive className="w-5 h-5 text-[#D4AF37]" />
                      <div>
                        <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                          Backend Cloud SQL Storage Capacity
                        </h3>
                        <p className="text-xs text-neutral-500">
                          Live PostgreSQL Database &amp; High-Resolution Album Plate Storage
                        </p>
                      </div>
                    </div>

                    <div className="text-right font-mono">
                      <span className="text-lg font-bold text-[#996515] dark:text-[#D4AF37] tabular-nums">
                        {storage.freeGB} GB Free Available
                      </span>
                      <p className="text-[11px] text-neutral-500 tabular-nums">
                        Used: {storage.usedMB} MB / Total: {storage.totalGB} GB ({storage.percentUsed}%)
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#996515] transition-all duration-500"
                      style={{ width: `${Math.max(2, Math.min(100, storage.percentUsed))}%` }}
                    />
                  </div>

                  {/* Storage Breakdown KPIs */}
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-neutral-200/70 dark:border-neutral-800">
                    <div>
                      <span className="text-[11px] text-neutral-500">Free Storage Available</span>
                      <p className="font-mono text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {storage.freeMB.toLocaleString()} MB ({storage.freeGB} GB)
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-neutral-500">Used Storage</span>
                      <p className="font-mono text-sm font-semibold text-neutral-900 dark:text-white tabular-nums">
                        {storage.usedMB} MB
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-neutral-500">Registered Users</span>
                      <p className="font-mono text-sm font-semibold text-neutral-900 dark:text-white tabular-nums">
                        {storage.totalUsers} Users
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-neutral-500">Total Cloud Albums &amp; Photos</span>
                      <p className="font-mono text-sm font-semibold text-neutral-900 dark:text-white tabular-nums">
                        {storage.totalAlbums} Albums · {storage.totalPhotos} Photos
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-400">
                  {errorMsg}
                </div>
              )}

              {/* Logged-In / Registered Backend Users Table */}
              <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#16161C] overflow-hidden">
                <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-5 py-4">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#D4AF37]" />
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                      All Logged-In &amp; Registered Backend Users ({users.length})
                    </h3>
                  </div>
                  <span className="text-xs text-neutral-500 font-mono">
                    Delete removes user &amp; frees storage
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-neutral-800 text-[11px] font-mono text-neutral-500 uppercase">
                        <th className="py-3 px-4">User / Email ID</th>
                        <th className="py-3 px-4">Plan Status</th>
                        <th className="py-3 px-4 text-right">Albums</th>
                        <th className="py-3 px-4 text-right">Photos</th>
                        <th className="py-3 px-4 text-right">Joined</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200/70 dark:divide-neutral-800 text-xs">
                      {users.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-neutral-500">
                            {loading ? (
                              <div className="flex flex-col items-center justify-center gap-2">
                                <PicsineFastLoader size="sm" label="Loading backend users..." />
                              </div>
                            ) : (
                              'No users found in database.'
                            )}
                          </td>
                        </tr>
                      ) : (
                        users.map((u) => (
                          <tr
                            key={u.uid}
                            className="hover:bg-neutral-100/60 dark:hover:bg-neutral-800/40 transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="font-semibold text-neutral-900 dark:text-white">
                                {u.displayName}
                              </div>
                              <div className="font-mono text-[11px] text-neutral-500">
                                {u.email}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono">
                              {u.isAdmin || u.proStatus === 'owner_unlimited' ? (
                                <span className="text-[#996515] dark:text-[#D4AF37] font-semibold">
                                  OWNER · FREE UNLIMITED
                                </span>
                              ) : u.proStatus === 'ultra_premium_180_days' ? (
                                <span className="text-[#996515] dark:text-[#FFD700] font-semibold">
                                  ULTRA PREMIUM · {u.proDaysRemaining || 180}d LEFT
                                </span>
                              ) : u.proStatus === 'pro_30_days' ? (
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                  PRO · {u.proDaysRemaining || 30}d LEFT
                                </span>
                              ) : (
                                <span className="text-neutral-500">Free Demo Viewer</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                              {u.albumCount}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                              {u.photoCount}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-neutral-500">
                              {u.createdAt
                                ? new Date(u.createdAt).toLocaleDateString()
                                : 'Active Today'}
                            </td>
                            <td className="py-3 px-4 text-right">
                              {u.isAdmin ? (
                                <span className="text-[11px] font-mono text-neutral-400">
                                  Protected
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleDeleteUser(u)}
                                  disabled={deletingUid === u.uid}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/20 disabled:opacity-40 transition-colors cursor-pointer"
                                  title="Delete User & Their Cloud Storage"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>
                                    {deletingUid === u.uid ? 'Deleting...' : 'Delete User'}
                                  </span>
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Bottom Close Button */}
          <div className="mt-6 flex justify-end border-t border-neutral-200 dark:border-neutral-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-2 rounded-xl bg-neutral-900 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-neutral-900 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Close Admin Panel</span>
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
