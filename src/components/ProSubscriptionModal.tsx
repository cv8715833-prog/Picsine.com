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
  Phone,
  Award,
  Check,
  Star,
} from 'lucide-react';
import { AnimatedBlackGoldLogo } from './AnimatedBlackGoldLogo.tsx';
import { PicsineFastLoader } from './PicsineFastLoader.tsx';
import type { LegalDocTab } from './LegalComplianceModal.tsx';

export type SubscriptionPlanId = 'pro_30_days' | 'ultra_premium_180_days';

export interface SubscriptionPlanDTO {
  id: SubscriptionPlanId;
  name: string;
  priceInr: number;
  durationDays: number;
  validityLabel: string;
  shortLabel: string;
  badge?: string;
  monthlyEquivalentInr: number;
  savingsInr: number;
}

export interface SubscriptionStatusDTO {
  hasAccess: boolean;
  isOwnerAdmin: boolean;
  planType: 'owner_unlimited' | 'pro_30_days' | 'ultra_premium_180_days' | 'free_demo_viewer';
  planLabel?: string;
  daysRemaining: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  merchantName: string;
  priceInr: number;
  ultraPriceInr?: number;
}

interface ProSubscriptionModalProps {
  onClose: () => void;
  idToken: string | null;
  userEmail?: string | null;
  userName?: string | null;
  onRequireGoogleSignIn: () => Promise<void>;
  onSubscriptionActivated: (sub: SubscriptionStatusDTO) => void;
  subscription: SubscriptionStatusDTO | null;
  cashfreeConfigured: boolean;
  cashfreeMode?: 'sandbox' | 'production';
  defaultPriceInr?: number;
  defaultUltraPriceInr?: number;
  plans?: SubscriptionPlanDTO[];
  onOpenLegalDoc?: (tab: LegalDocTab) => void;
}

declare global {
  interface Window {
    Cashfree?: (options: { mode: 'sandbox' | 'production' }) => {
      checkout: (options: {
        paymentSessionId: string;
        redirectTarget?: '_self' | '_blank' | '_top' | '_modal';
      }) => Promise<{
        error?: { message?: string };
        redirect?: boolean;
        paymentDetails?: { paymentMessage?: string };
      }>;
    };
  }
}

function loadCashfreeCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(false);
      return;
    }
    if (window.Cashfree) {
      resolve(true);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://sdk.cashfree.com/js/v3/cashfree.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Cashfree)), { once: true });
      existing.addEventListener('error', () => {
        existing.remove();
        resolve(false);
      }, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Cashfree));
    script.onerror = () => {
      script.remove();
      resolve(false);
    };
    document.body.appendChild(script);
  });
}

const PLAN_BENEFITS: Record<SubscriptionPlanId, string[]> = {
  pro_30_days: [
    'Unlimited 3D Flipbook Photo Book Creation',
    'Personal Photos & Event Greeting Audio / Clips',
    'Private Hosted 3D Book Link & QR Greeting Pass',
    '100% Refund Guarantee on Non-Activation · No Auto-Debit',
  ],
  ultra_premium_180_days: [
    'Full 6 Months (180 Days) Unlimited 3D Album Studio',
    'Personal Photos, Event Audio Clips & Custom Themes',
    'Private Hosted 3D Book Links & QR Greeting Passes',
    'Priority Support & 100% Refund Guarantee · No Auto-Debit',
  ],
};

export const ProSubscriptionModal: React.FC<ProSubscriptionModalProps> = ({
  onClose,
  idToken,
  onRequireGoogleSignIn,
  onSubscriptionActivated,
  subscription,
  cashfreeConfigured,
  cashfreeMode = 'production',
  defaultPriceInr,
  defaultUltraPriceInr,
  plans: serverPlans,
  onOpenLegalDoc,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlanId>('ultra_premium_180_days');
  const [isProcessing, setIsProcessing] = useState(false);
  const [acceptedPolicies, setAcceptedPolicies] = useState(true);
  const [customerPhone, setCustomerPhone] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const proPriceInr = subscription?.priceInr || defaultPriceInr || 139;
  const ultraPriceInr = subscription?.ultraPriceInr || defaultUltraPriceInr || 589;
  const savingsInr = Math.max(0, proPriceInr * 6 - ultraPriceInr);
  const merchantName = subscription?.merchantName || 'Picsine';

  const planCatalog: SubscriptionPlanDTO[] =
    serverPlans && serverPlans.length >= 2
      ? serverPlans
      : [
          {
            id: 'pro_30_days',
            name: 'Pro Plan',
            priceInr: proPriceInr,
            durationDays: 30,
            validityLabel: '30 Days (1 Month)',
            shortLabel: '30 Days',
            monthlyEquivalentInr: proPriceInr,
            savingsInr: 0,
          },
          {
            id: 'ultra_premium_180_days',
            name: 'Ultra Premium Plan',
            priceInr: ultraPriceInr,
            durationDays: 180,
            validityLabel: '6 Months (180 Days)',
            shortLabel: '6 Months',
            badge: savingsInr > 0 ? `BEST VALUE · SAVE ₹${savingsInr}` : 'BEST VALUE',
            monthlyEquivalentInr: Math.round(ultraPriceInr / 6),
            savingsInr,
          },
        ];

  const selectedPlan = planCatalog.find((p) => p.id === selectedPlanId) || planCatalog[0];
  const selectedBenefits = PLAN_BENEFITS[selectedPlan.id];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleStartCashfreePayment = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!idToken) {
      await onRequireGoogleSignIn();
      return;
    }

    const cleanedDigits = customerPhone.replace(/\D/g, '');
    if (cleanedDigits.length > 0 && !/^[6-9]\d{9}$/.test(cleanedDigits)) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number or leave it blank.');
      return;
    }

    setIsProcessing(true);
    try {
      const scriptLoaded = await loadCashfreeCheckoutScript();
      if (!scriptLoaded || !window.Cashfree) {
        throw new Error(
          'Unable to load Cashfree secure checkout. Please check your internet connection and try again.'
        );
      }

      const orderRes = await fetch('/api/cashfree/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          planId: selectedPlan.id,
          customerPhone: cleanedDigits || undefined,
        }),
      });

      const orderData = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok || !orderData?.paymentSessionId || !orderData?.orderId) {
        throw new Error(
          orderData.error || 'Could not initialize Cashfree checkout order.'
        );
      }

      const resolvedMode: 'sandbox' | 'production' =
        orderData.cashfreeMode === 'sandbox' || cashfreeMode === 'sandbox'
          ? 'sandbox'
          : 'production';

      const cashfree = window.Cashfree({ mode: resolvedMode });
      const result = await cashfree.checkout({
        paymentSessionId: orderData.paymentSessionId,
        redirectTarget: '_modal',
      });

      if (result?.error) {
        throw new Error(
          result.error.message ||
            'Payment was cancelled or declined. No amount has been charged.'
        );
      }

      // Server-to-Server authoritative verification with Cashfree PG API
      const verifyRes = await fetch('/api/cashfree/verify-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          orderId: orderData.orderId,
        }),
      });

      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok || !verifyData.verified) {
        throw new Error(
          verifyData.error ||
            'Payment could not be confirmed yet. If amount was debited, it will auto-activate or be refunded within 5–7 working days.'
        );
      }

      setSuccessMsg(
        `Cashfree Payment Verified! Your ${selectedPlan.name} (${selectedPlan.validityLabel}) is now active.`
      );
      onSubscriptionActivated(verifyData.subscription);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to complete Cashfree payment.');
    } finally {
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
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/88 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.95 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto w-full max-w-2xl max-h-[94vh] flex flex-col rounded-3xl border border-[#D4AF37]/60 bg-[#0B0B10] text-[#F5F2EB] shadow-[0_28px_90px_rgba(212,175,55,0.24)] overflow-hidden"
      >
        {/* Animated Floating Celestial Golden Aura */}
        <motion.div
          aria-hidden="true"
          animate={{ scale: [1, 1.15, 1], opacity: [0.2, 0.34, 0.2] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-56 w-[480px] rounded-full bg-gradient-to-r from-[#D4AF37]/25 via-[#FFE57F]/25 to-[#C59B27]/25 blur-3xl"
        />

        {/* Header */}
        <div className="relative flex items-center justify-between gap-3 border-b border-[#D4AF37]/25 px-5 sm:px-6 py-4 shrink-0 bg-[#0B0B10]/90 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <AnimatedBlackGoldLogo size="xs" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-mono tracking-widest text-[#FFD700] uppercase">
                <Crown className="w-3.5 h-3.5 shrink-0 text-[#FFD700]" />
                <span>PICSINE STUDIO PLANS · ONE-TIME PASS</span>
              </div>
              <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-white truncate">
                Choose Your Picsine Plan
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-white/5 p-2 text-neutral-300 hover:bg-white/15 transition-colors cursor-pointer shrink-0"
            aria-label="Close Picsine Plans Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="relative flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {/* Dual Plan Selector Cards (Pro Plan ₹139 / 30d & Ultra Premium Plan ₹589 / 6m) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5" role="radiogroup" aria-label="Select Subscription Plan">
            {planCatalog.map((plan) => {
              const isSelected = plan.id === selectedPlan.id;
              const isUltra = plan.id === 'ultra_premium_180_days';

              return (
                <button
                  key={plan.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setSelectedPlanId(plan.id);
                    setErrorMsg(null);
                  }}
                  className={`relative text-left rounded-2xl p-4 sm:p-5 transition-all cursor-pointer overflow-hidden border-2 ${
                    isSelected
                      ? isUltra
                        ? 'border-[#FFD700] bg-gradient-to-br from-[#2B1F09] via-[#151318] to-[#231908] shadow-[0_10px_34px_rgba(212,175,55,0.28)]'
                        : 'border-[#D4AF37] bg-gradient-to-br from-[#1D180E] via-[#121218] to-[#17140D] shadow-[0_10px_28px_rgba(212,175,55,0.18)]'
                      : 'border-neutral-800 bg-[#111116] hover:border-neutral-600'
                  }`}
                >
                  {isSelected && isUltra && (
                    <motion.div
                      aria-hidden="true"
                      animate={{ x: ['-120%', '220%'] }}
                      transition={{ duration: 3.4, repeat: Infinity, repeatDelay: 2.0, ease: 'easeInOut' }}
                      className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-[#FFE57F]/12 to-transparent"
                    />
                  )}

                  {/* Top Row: Plan Badge + Selection Indicator */}
                  <div className="relative flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isUltra ? (
                        <Crown className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#FFD700]' : 'text-[#D4AF37]'}`} />
                      ) : (
                        <Zap className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#FFD700]' : 'text-neutral-400'}`} />
                      )}
                      <span
                        className={`text-xs font-mono font-semibold uppercase tracking-wider truncate ${
                          isSelected ? 'text-[#FFE57F]' : 'text-neutral-300'
                        }`}
                      >
                        {plan.name}
                      </span>
                    </div>

                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border shrink-0 transition-colors ${
                        isSelected
                          ? 'border-[#FFD700] bg-[#FFD700] text-[#0A0A0C]'
                          : 'border-neutral-600 bg-transparent text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  </div>

                  {/* Price & Validity */}
                  <div className="relative flex items-baseline gap-2">
                    <span className="font-editorial text-4xl font-bold text-white tabular-nums">
                      ₹{plan.priceInr}
                    </span>
                    <span className="text-xs text-neutral-300">
                      / {plan.shortLabel}
                    </span>
                  </div>

                  <p className="relative mt-1.5 text-[11px] text-neutral-300">
                    {isUltra
                      ? `Just ₹${plan.monthlyEquivalentInr}/month · One-Time 6-Month Pass`
                      : 'One-Time 30-Day Pass · Zero Auto-Debit'}
                  </p>

                  {/* Value Pill / Validity Line */}
                  <div className="relative mt-3 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-semibold ${
                        isUltra
                          ? 'border border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
                          : 'border border-[#D4AF37]/35 bg-[#D4AF37]/10 text-[#F3D27A]'
                      }`}
                    >
                      {isUltra ? <Star className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      <span>
                        {isUltra && plan.savingsInr > 0
                          ? `Best Value · Save ₹${plan.savingsInr}`
                          : `${plan.validityLabel}`}
                      </span>
                    </span>
                  </div>

                  {/* Clear Card Select Label */}
                  <div
                    className={`relative mt-3 pt-2.5 border-t border-white/10 text-[11px] font-semibold flex items-center justify-between ${
                      isSelected ? 'text-[#FFD700]' : 'text-neutral-400'
                    }`}
                  >
                    <span>{isSelected ? 'Selected Plan' : `Select ${plan.name}`}</span>
                    <span>{plan.validityLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detailed Benefits Summary for Selected Plan */}
          <motion.div
            key={selectedPlan.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="rounded-2xl border border-[#D4AF37]/40 bg-[#121116] p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {selectedPlan.id === 'ultra_premium_180_days' ? (
                  <Crown className="w-4 h-4 text-[#FFD700]" />
                ) : (
                  <Zap className="w-4 h-4 text-[#FFD700]" />
                )}
                <h3 className="text-sm font-semibold text-white">
                  Included in {selectedPlan.name} (₹{selectedPlan.priceInr} · {selectedPlan.validityLabel})
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                <Clock className="w-3 h-3" />
                <span>{selectedPlan.durationDays} Days Validity</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-neutral-200">
              {selectedBenefits.map((benefit) => (
                <div key={benefit} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#FFD700] shrink-0 mt-0.5" />
                  <span>{benefit}</span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Verified Cashfree Trust Box — India's 3rd Largest Payment Gateway */}
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/[0.07] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Cashfree Payments · India&apos;s 3rd Largest Payment Gateway</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-mono text-emerald-200">
                <Award className="w-3 h-3 text-emerald-300" />
                RBI-Authorized PA
              </span>
            </div>

            <p className="text-xs text-neutral-300 leading-relaxed">
              Your payment is securely processed by <strong className="text-white">Cashfree Payments</strong> — India&apos;s 3rd largest RBI-authorized payment gateway trusted by 600,000+ businesses. During checkout, the verified merchant name{' '}
              <strong className="text-[#F3E5AB] underline decoration-[#D4AF37]/70 underline-offset-2">
                {merchantName}
              </strong>{' '}
              will appear on screen. All UPI (GPay, PhonePe, Paytm), Debit/Credit Card, and NetBanking transactions are protected with 256-bit SSL encryption and PCI-DSS Level 1 security.
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-[11px] text-neutral-400">
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-400" />
                PCI-DSS Level 1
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
          </div>

          {/* Optional Mobile / WhatsApp Number for Instant Cashfree UPI Receipt */}
          {idToken && !subscription?.hasAccess && (
            <div className="rounded-xl border border-neutral-800 bg-[#121218] p-3.5 space-y-1.5">
              <label
                htmlFor="cf-customer-phone"
                className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-300"
              >
                <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Mobile / WhatsApp Number (Optional — for Cashfree receipt)</span>
              </label>
              <input
                id="cf-customer-phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit mobile number (e.g. 98XXXXXXXX)"
                className="w-full rounded-lg border border-neutral-700 bg-[#0B0B10] px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          )}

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

          {/* Mandatory User Policy, Data Safety & Copyright Warranty Acceptance */}
          {!subscription?.hasAccess && (
            <div className="rounded-xl border border-neutral-800 bg-[#121218] p-3.5 text-[11px] text-neutral-300 space-y-2">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={acceptedPolicies}
                  onChange={(e) => setAcceptedPolicies(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-neutral-600 accent-[#D4AF37] shrink-0 cursor-pointer"
                />
                <span className="leading-relaxed">
                  I accept the{' '}
                  <button
                    type="button"
                    onClick={() => onOpenLegalDoc?.('terms')}
                    className="text-[#F3D27A] underline hover:text-white cursor-pointer"
                  >
                    Terms &amp; Conditions
                  </button>
                  ,{' '}
                  <button
                    type="button"
                    onClick={() => onOpenLegalDoc?.('privacy')}
                    className="text-[#F3D27A] underline hover:text-white cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                  , and{' '}
                  <button
                    type="button"
                    onClick={() => onOpenLegalDoc?.('refund')}
                    className="text-[#F3D27A] underline hover:text-white cursor-pointer"
                  >
                    Refund Policy
                  </button>
                  . I confirm that any custom photos or personal audio/video I upload are owned or licensed by me (no copyrighted commercial music/movies).
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Sticky Prominent Checkout Button Footer so CTA is ALWAYS clearly visible */}
        <div className="relative shrink-0 border-t border-[#D4AF37]/30 bg-[#0E0E14]/95 backdrop-blur-md px-5 sm:px-6 py-4 space-y-2">
          {!idToken ? (
            <motion.button
              type="button"
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={onRequireGoogleSignIn}
              className="relative overflow-hidden flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F7DC79] to-[#C59B27] px-5 py-4 text-sm sm:text-base font-bold text-[#0A0A0C] shadow-[0_0_32px_rgba(212,175,55,0.4)] cursor-pointer"
            >
              <Lock className="relative z-10 w-4 h-4" />
              <span className="relative z-10">
                Sign In with Google · {selectedPlan.name} (₹{selectedPlan.priceInr})
              </span>
            </motion.button>
          ) : subscription?.hasAccess ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs text-emerald-200">
                <span className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  {subscription.isOwnerAdmin
                    ? 'Master Owner Unlimited Access Active'
                    : `${subscription.planLabel || (subscription.planType === 'ultra_premium_180_days' ? 'Ultra Premium Plan' : 'Pro Plan')} Active · ${subscription.daysRemaining || 30} Days Left`}
                </span>
                {subscription.expiresAt && !subscription.isOwnerAdmin && (
                  <span className="font-mono text-[11px] text-emerald-300/90">
                    Till {new Date(subscription.expiresAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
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
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              disabled={isProcessing || !cashfreeConfigured || !acceptedPolicies}
              onClick={handleStartCashfreePayment}
              className="relative overflow-hidden flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F7DC79] to-[#C59B27] px-5 py-4 text-sm sm:text-base font-bold text-[#0A0A0C] shadow-[0_0_32px_rgba(212,175,55,0.45)] disabled:opacity-55 cursor-pointer"
            >
              {!isProcessing && cashfreeConfigured && (
                <motion.span
                  aria-hidden="true"
                  animate={{ x: ['-120%', '240%'] }}
                  transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.1, ease: 'easeInOut' }}
                  className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/60 to-transparent"
                />
              )}
              {isProcessing ? (
                <PicsineFastLoader size="xs" className="relative z-10" />
              ) : (
                <ShieldCheck className="relative z-10 w-5 h-5" />
              )}
              <span className="relative z-10">
                {isProcessing
                  ? 'Opening Cashfree Secure Checkout...'
                  : !cashfreeConfigured
                  ? 'Cashfree Gateway Activation In Progress'
                  : `Pay ₹${selectedPlan.priceInr} · Activate ${selectedPlan.name} (${selectedPlan.shortLabel})`}
              </span>
            </motion.button>
          )}

          {!cashfreeConfigured && idToken && !subscription?.hasAccess && (
            <p className="text-[11px] text-amber-300/90 text-center leading-relaxed">
              Online checkout is currently being finalized. Until then, you can explore all 5 Demo 3D Albums completely free.
            </p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
