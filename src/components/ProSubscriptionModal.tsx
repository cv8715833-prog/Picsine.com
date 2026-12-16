import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  X,
  ShieldCheck,
  Crown,
  Lock,
  CheckCircle2,
  Sparkles,
  CreditCard,
  Clock,
  AlertCircle,
  Zap,
} from 'lucide-react';
import { AnimatedBlackGoldLogo } from './AnimatedBlackGoldLogo.tsx';

export interface SubscriptionStatusDTO {
  hasAccess: boolean;
  isOwnerAdmin: boolean;
  planType: 'owner_unlimited' | 'pro_30_days' | 'free_demo_viewer';
  daysRemaining: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  merchantName: string;
  priceInr: number;
}

interface ProSubscriptionModalProps {
  onClose: () => void;
  idToken: string | null;
  userEmail?: string | null;
  userName?: string | null;
  onRequireGoogleSignIn: () => Promise<void>;
  onSubscriptionActivated: (sub: SubscriptionStatusDTO) => void;
  subscription: SubscriptionStatusDTO | null;
  razorpayConfigured: boolean;
  defaultPriceInr?: number;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: any) => void) => void;
    };
  }
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(false);
      return;
    }
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const ULTRA_BENEFITS = [
  'Unlimited 3D Flipbook Album Creation',
  'Custom MP3 & Video Soundtrack Upload',
  'Permanent Cloud Vault & QR Sharing',
  'Zero Auto-Debit · Manual Renewal Only',
];

export const ProSubscriptionModal: React.FC<ProSubscriptionModalProps> = ({
  onClose,
  idToken,
  userEmail,
  userName,
  onRequireGoogleSignIn,
  onSubscriptionActivated,
  subscription,
  razorpayConfigured,
  defaultPriceInr,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const priceInr = subscription?.priceInr || defaultPriceInr || 199;
  const merchantName = subscription?.merchantName || 'Digital vault by chandan sir';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleStartRazorpayPayment = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!idToken) {
      await onRequireGoogleSignIn();
      return;
    }

    setIsProcessing(true);
    try {
      const scriptLoaded = await loadRazorpayCheckoutScript();
      if (!scriptLoaded || !window.Razorpay) {
        throw new Error(
          'Unable to load Razorpay secure checkout. Please check your internet connection and try again.'
        );
      }

      const orderRes = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
      });

      const orderData = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok) {
        throw new Error(
          orderData.error || 'Could not initialize Razorpay checkout order.'
        );
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: merchantName,
        description: 'Picsine Ultra Plan — 30 Days 3D Album Creator Access',
        order_id: orderData.orderId,
        prefill: {
          name: orderData.userName || userName || '',
          email: orderData.userEmail || userEmail || '',
        },
        notes: {
          plan: 'Picsine Ultra Plan 30 Days',
          account: merchantName,
        },
        theme: {
          color: '#D4AF37',
        },
        modal: {
          ondismiss: () => {
            setIsProcessing(false);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/razorpay/verify-payment', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify(response),
            });

            const verifyData = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok || !verifyData.verified) {
              throw new Error(
                verifyData.error || 'Payment verification failed on server.'
              );
            }

            setSuccessMsg(
              'Payment Verified! Your 30-Day Picsine Ultra Plan is now active.'
            );
            onSubscriptionActivated(verifyData.subscription);
          } catch (verifyErr: any) {
            setErrorMsg(
              verifyErr?.message ||
                'Could not verify Razorpay signature. Please contact support.'
            );
          } finally {
            setIsProcessing(false);
          }
        },
      });

      rzp.on('payment.failed', (failResp: any) => {
        setErrorMsg(
          failResp?.error?.description ||
            'Payment was declined or cancelled. No amount has been charged.'
        );
        setIsProcessing(false);
      });

      rzp.open();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to start Razorpay payment.');
      setIsProcessing(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28 }}
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/88 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.95 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto w-full max-w-xl rounded-3xl border border-[#D4AF37]/60 bg-[#0B0B10] text-[#F5F2EB] shadow-[0_28px_90px_rgba(212,175,55,0.22)] overflow-hidden"
      >
        {/* Animated Floating Celestial Golden Aura & Shimmer Orbs */}
        <motion.div
          aria-hidden="true"
          animate={{ scale: [1, 1.15, 1], opacity: [0.22, 0.38, 0.22] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-56 w-[440px] rounded-full bg-gradient-to-r from-[#D4AF37]/25 via-[#FFE57F]/25 to-[#C59B27]/25 blur-3xl"
        />

        {/* Floating Golden Stardust Sparks */}
        {[
          { left: '12%', top: '18%', delay: 0, dur: 3.1 },
          { left: '84%', top: '22%', delay: 0.7, dur: 3.6 },
          { left: '22%', top: '78%', delay: 1.2, dur: 3.4 },
          { left: '78%', top: '72%', delay: 0.4, dur: 2.9 },
        ].map((dot, idx) => (
          <motion.span
            key={idx}
            aria-hidden="true"
            animate={{
              y: [-6, 8, -6],
              opacity: [0.25, 0.85, 0.25],
              scale: [0.85, 1.35, 0.85],
            }}
            transition={{
              duration: dot.dur,
              delay: dot.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            style={{ left: dot.left, top: dot.top }}
            className="pointer-events-none absolute h-1.5 w-1.5 rounded-full bg-[#FFD700] shadow-[0_0_10px_#FFD700]"
          />
        ))}

        {/* Header */}
        <div className="relative flex items-center justify-between gap-3 border-b border-[#D4AF37]/25 px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <AnimatedBlackGoldLogo size="xs" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-mono tracking-widest text-[#FFD700] uppercase">
                <motion.span
                  animate={{ rotate: [0, 12, -12, 0] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <Crown className="w-3.5 h-3.5 shrink-0 text-[#FFD700]" />
                </motion.span>
                <span>PICSINE ULTRA PLAN · 30 DAYS</span>
              </div>
              <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-white truncate">
                Unlock Picsine Ultra Studio
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-white/5 p-2 text-neutral-300 hover:bg-white/15 transition-colors cursor-pointer shrink-0"
            aria-label="Close Picsine Ultra Plan Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative p-5 sm:p-6 space-y-5">
          {/* Animated Luxury Hero Card for Picsine Ultra Plan */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/55 bg-gradient-to-br from-[#231908] via-[#121116] to-[#1D1508] p-5 shadow-[0_12px_40px_rgba(212,175,55,0.16)]"
          >
            {/* Diagonal Shimmer Beam across the Card */}
            <motion.div
              aria-hidden="true"
              animate={{ x: ['-120%', '220%'] }}
              transition={{ duration: 3.4, repeat: Infinity, repeatDelay: 1.8, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-[#FFE57F]/12 to-transparent"
            />

            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {/* Orbiting Halo Emblem */}
                <div className="relative flex h-12 w-12 items-center justify-center shrink-0">
                  <motion.span
                    aria-hidden="true"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-0 rounded-full border border-dashed border-[#FFD700]/70"
                  />
                  <motion.span
                    aria-hidden="true"
                    animate={{ scale: [1, 1.18, 1], opacity: [0.45, 0.85, 0.45] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute inset-1 rounded-full bg-[#D4AF37]/20"
                  />
                  <Crown className="relative z-10 w-6 h-6 text-[#FFD700]" />
                </div>

                <div>
                  <p className="text-xs font-mono text-[#FFE57F] uppercase tracking-wider flex items-center gap-1.5">
                    <span>Picsine Ultra Plan</span>
                    <Zap className="w-3 h-3 text-[#FFD700]" />
                  </p>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <motion.span
                      animate={{ textShadow: ['0 0 0px rgba(255,215,0,0)', '0 0 18px rgba(255,215,0,0.45)', '0 0 0px rgba(255,215,0,0)'] }}
                      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                      className="font-editorial text-4xl font-bold text-white"
                    >
                      ₹{priceInr}
                    </motion.span>
                    <span className="text-xs text-neutral-300">
                      / 30 Days · One-Time Pass
                    </span>
                  </div>
                </div>
              </div>

              <motion.div
                animate={{ scale: [1, 1.04, 1] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                className="flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.2)]"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>30 Days Validity</span>
              </motion.div>
            </div>

            <div className="relative mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-neutral-200">
              {ULTRA_BENEFITS.map((benefit, idx) => (
                <motion.div
                  key={benefit}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.35, delay: 0.14 + idx * 0.06 }}
                  className="flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#FFD700] shrink-0" />
                  <span>{benefit}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Verified Merchant Trust Box ("Digital vault by chandan sir") */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.22 }}
            className="rounded-2xl border border-emerald-500/35 bg-emerald-500/[0.07] p-4 space-y-2"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>100% Secure Razorpay Payment · Verified Account</span>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              Payment karte samay aapki Razorpay screen par verified account name{' '}
              <strong className="text-[#F3E5AB] underline decoration-[#D4AF37]/70 underline-offset-2">
                {merchantName}
              </strong>{' '}
              dikhega. Sabhi UPI (GPay, PhonePe, Paytm), Cards aur NetBanking transactions
              256-bit SSL &amp; PCI-DSS security se protected hain.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-neutral-400">
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-400" />
                256-bit Encrypted
              </span>
              <span className="inline-flex items-center gap-1">
                <CreditCard className="w-3 h-3 text-[#D4AF37]" />
                UPI / PhonePe / GPay / Cards
              </span>
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#D4AF37]" />
                Instant Activation
              </span>
            </div>
          </motion.div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs text-emerald-200 font-medium"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{successMsg}</span>
            </motion.div>
          )}

          {/* Animated Action CTA */}
          {!idToken ? (
            <motion.button
              type="button"
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.97 }}
              onClick={onRequireGoogleSignIn}
              className="relative overflow-hidden flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F7DC79] to-[#C59B27] px-5 py-3.5 text-sm font-bold text-[#0A0A0C] shadow-[0_0_32px_rgba(212,175,55,0.4)] cursor-pointer"
            >
              <motion.span
                aria-hidden="true"
                animate={{ x: ['-120%', '240%'] }}
                transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.2, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/55 to-transparent"
              />
              <Lock className="relative z-10 w-4 h-4" />
              <span className="relative z-10">
                Sign In with Google for Picsine Ultra Plan (₹{priceInr})
              </span>
            </motion.button>
          ) : subscription?.hasAccess ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs text-emerald-200">
                <span className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  {subscription.isOwnerAdmin
                    ? 'Master Owner Unlimited Access Active'
                    : `Picsine Ultra Plan Active · ${subscription.daysRemaining || 30} Days Left`}
                </span>
                {subscription.expiresAt && !subscription.isOwnerAdmin && (
                  <span className="font-mono text-[11px] text-emerald-300/90">
                    Till {new Date(subscription.expiresAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onSubscriptionActivated(subscription)}
                className="relative overflow-hidden flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F7DC79] to-[#C59B27] px-5 py-3.5 text-sm font-bold text-[#0A0A0C] shadow-[0_0_28px_rgba(212,175,55,0.35)] cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Continue to Create / Edit 3D Album</span>
              </motion.button>
            </div>
          ) : (
            <motion.button
              type="button"
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.97 }}
              disabled={isProcessing || !razorpayConfigured}
              onClick={handleStartRazorpayPayment}
              className="relative overflow-hidden flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F7DC79] to-[#C59B27] px-5 py-3.5 text-sm font-bold text-[#0A0A0C] shadow-[0_0_32px_rgba(212,175,55,0.45)] disabled:opacity-55 cursor-pointer"
            >
              {!isProcessing && razorpayConfigured && (
                <motion.span
                  aria-hidden="true"
                  animate={{ x: ['-120%', '240%'] }}
                  transition={{ duration: 2.0, repeat: Infinity, repeatDelay: 1.0, ease: 'easeInOut' }}
                  className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/60 to-transparent"
                />
              )}
              <ShieldCheck className="relative z-10 w-4 h-4" />
              <span className="relative z-10">
                {isProcessing
                  ? 'Opening Secure Razorpay Checkout...'
                  : !razorpayConfigured
                  ? 'Online Payment Updating Soon'
                  : `Pay ₹${priceInr} · Activate Picsine Ultra Plan`}
              </span>
            </motion.button>
          )}

          {!razorpayConfigured && idToken && !subscription?.hasAccess && (
            <p className="text-[11px] text-amber-300/90 text-center leading-relaxed">
              Online payment gateway activation abhi chal rahi hai. Tab tak aap sabhi Demo
              3D Albums bilkul free dekh sakte hain.
            </p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
