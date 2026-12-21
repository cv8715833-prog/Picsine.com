import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import {
  X,
  ShieldCheck,
  FileText,
  RotateCcw,
  Zap,
  Mail,
  Lock,
  AlertTriangle,
  Database,
} from 'lucide-react';

export type LegalDocTab = 'privacy' | 'terms' | 'refund' | 'delivery' | 'contact';

interface LegalComplianceModalProps {
  activeTab: LegalDocTab;
  onSelectTab: (tab: LegalDocTab) => void;
  onClose: () => void;
  merchantName?: string;
  priceInr?: number;
  ultraPriceInr?: number;
}

const LEGAL_TABS: Array<{
  id: LegalDocTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'privacy', label: 'Privacy Policy', icon: Lock },
  { id: 'terms', label: 'Terms & Copyright', icon: FileText },
  { id: 'refund', label: 'Refund Policy', icon: RotateCcw },
  { id: 'delivery', label: 'Digital Delivery', icon: Zap },
  { id: 'contact', label: 'Contact Us', icon: Mail },
];

export const LegalComplianceModal: React.FC<LegalComplianceModalProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  merchantName = 'Picsine',
  priceInr = 139,
  ultraPriceInr = 589,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.97 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden rounded-3xl border border-[#D4AF37]/40 bg-[#0D0D11] text-[#F5F2EB] shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-neutral-800 px-5 sm:px-7 py-4 bg-[#121218]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#F3D27A] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-white truncate">
                Picsine Studio · Policies, Privacy &amp; Compliance
              </h2>
              <p className="text-xs text-neutral-400 truncate">
                Personalized 3D Photo Album Designer · Merchant: {merchantName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal policy window"
            className="rounded-xl p-2 text-neutral-400 hover:bg-neutral-800 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Policy Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-neutral-800/80 px-5 sm:px-7 py-3 bg-[#101015]">
          {LEGAL_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#D4AF37] text-[#0A0A0C] font-semibold'
                    : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Legal Content Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-6 text-xs sm:text-sm text-neutral-300 leading-relaxed">
          {activeTab === 'privacy' && (
            <section className="space-y-5">
              <div>
                <p className="text-xs font-mono text-[#D4AF37]">LAST UPDATED · DECEMBER 16, 2026</p>
                <h3 className="mt-1 font-editorial text-2xl font-semibold text-white">
                  Privacy Policy &amp; User Media Data Protection
                </h3>
                <p className="mt-2 text-neutral-300">
                  Picsine (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;Picsine — 3D Photo Album Studio&rdquo;, registered brand &amp; payment display name: <strong className="text-white">{merchantName}</strong>, District Deoria, Uttar Pradesh, India) respects your privacy and protects personal data in compliance with the Indian Information Technology Act, 2000, the Digital Personal Data Protection (DPDP) Act, 2023, and applicable RBI payment security guidelines.
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-800 bg-[#14141B] p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Database className="w-4 h-4 text-[#D4AF37]" />
                  <span>1. Where &amp; How Your Photos, Audio &amp; Account Data Are Safely Stored</span>
                </div>
                <ul className="list-disc pl-5 space-y-1.5 text-neutral-300">
                  <li>
                    <strong className="text-white">Encrypted Cloud SQL Storage:</strong> Your custom uploaded photos, captions, and optional personal greeting audio/clip are saved inside private, TLS-encrypted Google Cloud SQL (PostgreSQL) databases solely to render your personalized 3D flipbook album and shareable QR link.
                  </li>
                  <li>
                    <strong className="text-white">Strict Account Isolation:</strong> Access to create, modify, or delete your albums is protected by Google Firebase Authentication tokens verified on our backend server. Private data is never sold, rented, or indexed on public search engines.
                  </li>
                  <li>
                    <strong className="text-white">Offline Device Caching:</strong> To let you smoothly flip through albums offline, compressed previews may be stored locally in your own browser&apos;s IndexedDB storage, which you can clear anytime via browser settings.
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-white">2. Information We Collect</h4>
                <ul className="list-disc pl-5 space-y-1 text-neutral-300">
                  <li>Google Account name, email address, and unique user identifier when you sign in to create albums or purchase a Picsine Pro Plan or Ultra Premium Plan pass.</li>
                  <li>Album content uploaded voluntarily by you (photos, event titles, captions, and personal celebration audio/clips).</li>
                  <li>Order verification metadata from Cashfree Payments (<code className="text-[#F3D27A]">order_id</code> and <code className="text-[#F3D27A]">cf_payment_id</code>) strictly to activate your pass and support refund verification.</li>
                </ul>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-white">3. Financial &amp; Payment Security (Cashfree Payments)</h4>
                <p>
                  Picsine does <strong className="text-white">not</strong> collect, process, or store your debit/credit card numbers, CVV, bank login credentials, or UPI PINs on our servers. All online transactions are processed directly by <strong className="text-white">Cashfree Payments India Private Limited</strong> (India&apos;s 3rd largest RBI-authorized payment aggregator) using 256-bit SSL encryption and PCI-DSS Level 1 security standards.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-white">4. Public Sharing &amp; QR Pass Privacy</h4>
                <p>
                  Albums you generate are accessible only to you in your studio account and to recipients with whom you personally share your album&apos;s unique QR Pass or link. Do not share confidential or sensitive documents inside shareable albums.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-white">5. Your Data Deletion Rights &amp; Official Contact Emails</h4>
                <p>
                  You may request deletion of your albums, account removal, or share suggestions and feature update ideas anytime by emailing <a href="mailto:helpsenatorzoyaassistant@gmail.com" className="text-[#F3D27A] underline">helpsenatorzoyaassistant@gmail.com</a>. Verified deletion requests are completed within 7 business days. For any payment or billing-related issue, please message our official payment support email at <a href="mailto:picsine2@gmail.com" className="text-[#F3D27A] underline">picsine2@gmail.com</a>.
                </p>
              </div>
            </section>
          )}

          {activeTab === 'terms' && (
            <section className="space-y-5">
              <div>
                <p className="text-xs font-mono text-[#D4AF37]">TERMS OF USE &amp; COPYRIGHT COMPLIANCE</p>
                <h3 className="mt-1 font-editorial text-2xl font-semibold text-white">
                  Terms &amp; Conditions and Creator Responsibility
                </h3>
                <p className="mt-2 text-neutral-300">
                  By accessing Picsine or purchasing the Picsine Pro Plan (30 Days) or Ultra Premium Plan (6 Months), you agree to these legally binding Terms &amp; Conditions.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-white">1. Nature of Service (Digital Photo Book Design Tool)</h4>
                <p>
                  Picsine is an online creative software application for designing interactive 3D flipbook photo albums and personal QR event greeting cards (for weddings, birthdays, anniversaries, and couples). Picsine is <strong className="text-white">strictly a personalized design tool</strong> and is not a general file-storage locker, commercial MP3/music download service, or public video streaming platform.
                </p>
              </div>

              <div className="rounded-2xl border border-amber-500/35 bg-amber-500/[0.06] p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>2. User-Generated Content, Copyright Rules &amp; Merchant Safe Harbor</span>
                </div>
                <p className="text-neutral-200">
                  Users may upload their own personal photographs and optional personal celebration audio or short event clips solely to assemble their private 3D digital album. By uploading any media, <strong className="text-white">you strictly warrant and accept full legal responsibility</strong> that:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-neutral-300">
                  <li>
                    <strong className="text-white">Only Owned or Licensed Media:</strong> You own the copyright/rights to every photo, voice recording, audio track, or video clip you upload, or hold valid permission/royalty-free license for private event greeting playback.
                  </li>
                  <li>
                    <strong className="text-white">Strictly Prohibited Uploads (Copyright &amp; Illegal Content):</strong> Uploading copyrighted commercial Bollywood/film songs, licensed music-label MP3 tracks, pirated cinema clips, explicit/adult/NSFW imagery, abusive/defamatory content, or private images of others without consent is <strong className="text-amber-200">strictly forbidden</strong>.
                  </li>
                  <li>
                    <strong className="text-white">Intermediary Safe Harbor &amp; Indemnification:</strong> Pursuant to Section 79 of the Indian Information Technology Act, 2000, Picsine acts purely as an automated software intermediary. The platform and its operator ({merchantName}) do not endorse, claim ownership of, or monitor user uploads prior to creation. You agree to indemnify and hold Picsine and its proprietor completely harmless against any copyright, trademark, DMCA, or privacy claim arising from media uploaded through your account.
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-white">3. Notice &amp; Immediate Takedown</h4>
                <p>
                  If any rights holder notifies us of unauthorized copyrighted audio, video, or photography at <a href="mailto:helpsenatorzoyaassistant@gmail.com" className="text-[#F3D27A] underline">helpsenatorzoyaassistant@gmail.com</a>, the offending album and media will be permanently removed within 24–48 hours and the offending account may be terminated without refund.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-white">4. Pricing &amp; Governing Law</h4>
                <p>
                  Picsine offers two one-time digital studio passes (zero auto-renewal): the <strong className="text-white">Pro Plan (₹{priceInr} INR · 30 Days)</strong> and the <strong className="text-white">Ultra Premium Plan (₹{ultraPriceInr} INR · 6 Months / 180 Days)</strong>. These terms are governed by the laws of India.
                </p>
              </div>
            </section>
          )}

          {activeTab === 'refund' && (
            <section className="space-y-5">
              <div>
                <p className="text-xs font-mono text-[#D4AF37]">TRANSPARENT REFUND &amp; CANCELLATION POLICY</p>
                <h3 className="mt-1 font-editorial text-2xl font-semibold text-white">
                  Refund &amp; Cancellation Policy
                </h3>
                <p className="mt-2 text-neutral-300">
                  We stand behind transparent billing for every creator purchasing the <strong className="text-white">Pro Plan (₹{priceInr} · 30 Days)</strong> or <strong className="text-white">Ultra Premium Plan (₹{ultraPriceInr} · 6 Months)</strong>.
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/[0.07] p-4 sm:p-5 space-y-2">
                <h4 className="text-sm font-semibold text-emerald-300">
                  1. 100% Refund Guarantee on Non-Activation or Technical Failure
                </h4>
                <p className="text-neutral-200">
                  If money is debited from your bank account, UPI app, or card via Cashfree Payments and your <strong className="text-white">Picsine Pro Plan or Ultra Premium Plan does not activate</strong> within 24 hours (or if you were charged twice due to a network/gateway glitch), you are entitled to a <strong className="text-white">100% full refund</strong> of the undelivered or duplicate amount.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-white">2. Processing Timeline</h4>
                <p>
                  Once your refund request is verified against our Cashfree transaction logs, the refund is initiated immediately and credited back to your original payment source (UPI / Card / Bank Account) within <strong className="text-white">5 to 7 working days</strong>, subject to your bank&apos;s settlement cycle.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-white">3. Cancellation &amp; Used Digital Services</h4>
                <ul className="list-disc pl-5 space-y-1.5 text-neutral-300">
                  <li>
                    <strong className="text-white">No Auto-Debit / Zero Cancellation Hassle:</strong> Both the Pro Plan (30 Days) and Ultra Premium Plan (6 Months) are one-time access passes with no recurring auto-debit subscription. Nothing is charged automatically after your validity period ends.
                  </li>
                  <li>
                    <strong className="text-white">Free Demo Preview First:</strong> All users can browse 5 full demo 3D albums freely before making any payment. Because Picsine provides instant digital software access upon activation, fees are non-refundable once the pass is actively delivered and used to create albums (except for verified technical non-delivery, duplicate charge, or critical platform outage).
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-white">4. How to Request a Refund</h4>
                <p>
                  Email our official payment support email <a href="mailto:picsine2@gmail.com" className="text-[#F3D27A] underline">picsine2@gmail.com</a> within 7 days of the transaction with your Google login email, Cashfree Order/Payment ID (<code className="text-[#F3D27A]">pcs_...</code>), and transaction screenshot.
                </p>
              </div>
            </section>
          )}

          {activeTab === 'delivery' && (
            <section className="space-y-5">
              <div>
                <p className="text-xs font-mono text-[#D4AF37]">SHIPPING &amp; DIGITAL SERVICE DELIVERY</p>
                <h3 className="mt-1 font-editorial text-2xl font-semibold text-white">
                  Digital Delivery Policy
                </h3>
                <p className="mt-2 text-neutral-300">
                  Picsine offers purely <strong className="text-white">digital interactive photo-book design software</strong>. No physical albums, USB drives, or courier parcels are shipped.
                </p>
              </div>

              <ul className="list-disc pl-5 space-y-2 text-neutral-300">
                <li>
                  <strong className="text-white">Instant Digital Activation:</strong> Immediately after Cashfree payment verification succeeds, your account receives active Pro Plan (30 Days) or Ultra Premium Plan (6 Months) studio access within 2–5 seconds without manual intervention.
                </li>
                <li>
                  <strong className="text-white">Instant QR Pass &amp; Link Delivery:</strong> Once you finish creating a 3D album in the studio, your shareable album web link and downloadable QR Greeting Pass are generated instantaneously inside your browser.
                </li>
                <li>
                  <strong className="text-white">Delayed Activation Support:</strong> In rare banking network delays where payment succeeds but activation stalls, email our official payment support address at <a href="mailto:picsine2@gmail.com" className="text-[#F3D27A] underline">picsine2@gmail.com</a> and our team will either activate your pass manually within 4–12 hours or issue a full refund.
                </li>
              </ul>
            </section>
          )}

          {activeTab === 'contact' && (
            <section className="space-y-5">
              <div>
                <p className="text-xs font-mono text-[#D4AF37]">MERCHANT SUPPORT &amp; GRIEVANCE DESK</p>
                <h3 className="mt-1 font-editorial text-2xl font-semibold text-white">
                  Contact Us
                </h3>
                <p className="mt-2 text-neutral-300">
                  For billing assistance, refund inquiries, account deletion requests, or copyright takedown notices, reach our official support desk using the verified details below:
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-800 bg-[#14141B] p-5 space-y-3 text-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-neutral-800/80 pb-2.5">
                  <span className="text-neutral-400">Brand / Service Name</span>
                  <span className="font-semibold text-white">Picsine — 3D Digital Photo Album Studio</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-neutral-800/80 pb-2.5">
                  <span className="text-neutral-400">Merchant / Brand Display Name</span>
                  <span className="font-semibold text-[#F3D27A]">{merchantName}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-neutral-800/80 pb-2.5">
                  <span className="text-neutral-400">Customer Support Phone / WhatsApp</span>
                  <a href="tel:+919026977582" className="font-mono text-[#F3D27A] underline">
                    +91 9026977582
                  </a>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 border-b border-neutral-800/80 pb-3">
                  <span className="text-neutral-400">Suggestions &amp; Feature Updates</span>
                  <div className="flex flex-col sm:items-end gap-0.5 sm:text-right">
                    <a href="mailto:helpsenatorzoyaassistant@gmail.com" className="font-mono text-[#F3D27A] underline break-all">
                      helpsenatorzoyaassistant@gmail.com
                    </a>
                    <span className="text-[11px] text-neutral-400">
                      Share suggestions or ideas for updates you&apos;d like to see on Picsine.
                    </span>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 border-b border-neutral-800/80 pb-3">
                  <span className="text-neutral-400">Payment Issues (Official Email)</span>
                  <div className="flex flex-col sm:items-end gap-0.5 sm:text-right">
                    <a href="mailto:picsine2@gmail.com" className="font-mono text-white hover:text-[#F3D27A] underline break-all">
                      picsine2@gmail.com
                    </a>
                    <span className="text-[11px] text-neutral-400">
                      Official email — message us for any payment, refund, or billing problem.
                    </span>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-neutral-800/80 pb-2.5">
                  <span className="text-neutral-400">Operating Address</span>
                  <span className="text-white sm:text-right">District Deoria, Uttar Pradesh, India</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-neutral-800/80 pb-2.5">
                  <span className="text-neutral-400">Service Plan Pricing</span>
                  <span className="font-semibold text-white tabular-nums sm:text-right">Pro Plan: ₹{priceInr} (30 Days) · Ultra Premium: ₹{ultraPriceInr} (6 Months)</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-neutral-400">Support Hours</span>
                  <span className="text-neutral-200">Mon–Sat, 10:00 AM – 7:00 PM IST</span>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Footer Strip inside Legal Modal */}
        <div className="flex items-center justify-between gap-4 border-t border-neutral-800 bg-[#111116] px-5 sm:px-7 py-3.5 text-xs text-neutral-400">
          <span className="truncate">
            © {new Date().getFullYear()} Picsine Studio ({merchantName}) · All Rights Reserved
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e3be42] cursor-pointer whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
