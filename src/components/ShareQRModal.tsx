import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Copy,
  Check,
  Download,
  MessageCircle,
  BookOpen,
  Palette,
} from 'lucide-react';
import { AlbumRecord } from '../types.ts';
import {
  LuxuryQRScannerCard,
  QR_SCANNER_STYLE_LIST,
  QRScannerStyleId,
  downloadStyledQRPass,
} from './LuxuryQRScannerCard.tsx';
import { AnimatedBlackGoldLogo } from './AnimatedBlackGoldLogo.tsx';

/**
 * Generates a publicly accessible share URL for any album.
 * If running inside an AI Studio dev preview (`https://ais-dev-...`), automatically converts
 * to the public Shared App URL (`https://ais-pre-...`) so anyone scanning the QR code on any
 * phone can view the 3D album without needing creator credentials.
 */
export function getPublicAlbumShareUrl(slug: string): string {
  const origin =
    typeof window !== 'undefined'
      ? window.location.origin.replace('https://ais-dev-', 'https://ais-pre-')
      : '';
  return `${origin}/?album=${encodeURIComponent(slug)}`;
}

interface ShareQRModalProps {
  album: AlbumRecord;
  onClose: () => void;
  onOpenAlbum?: (album: AlbumRecord) => void;
}

export const ShareQRModal: React.FC<ShareQRModalProps> = ({
  album,
  onClose,
  onOpenAlbum,
}) => {
  const [copied, setCopied] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<QRScannerStyleId>('royal-gold');

  const shareUrl = getPublicAlbumShareUrl(album.slug);
  const canvasId = `picsine-qr-modal-canvas-${album.slug}`;
  const whatsappMessage = `View our interactive 3D photo album "${album.title}" (${album.subtitle}) on Picsine — scan or tap to open directly:\n${shareUrl}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback copy
    }
  };

  const handleDownloadQR = () => {
    downloadStyledQRPass(canvasId, album, selectedStyle);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.96 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto w-full max-w-3xl rounded-3xl border border-[#D4AF37]/45 bg-[#FAF8F5] dark:bg-[#111116] p-5 sm:p-7 shadow-2xl overflow-hidden"
      >
        {/* Top Modal Header */}
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-3 min-w-0">
            <AnimatedBlackGoldLogo size="xs" />
            <div className="min-w-0">
              <p className="text-xs font-mono text-[#996515] dark:text-[#D4AF37]">
                Animated Album QR Pass · Public Access
              </p>
              <h3 className="mt-0.5 font-editorial text-2xl sm:text-3xl font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                {album.title}
              </h3>
              <p className="mt-0.5 text-xs text-neutral-500 truncate">
                {album.subtitle} · {album.pages?.length || 0} Plates · Anyone can scan without signing in
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-2 text-neutral-500 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="Close Share Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Split Studio Layout: Animated Styled QR Pass (Left) + Style Switcher & Actions (Right) */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-6">
            <LuxuryQRScannerCard
              album={album}
              shareUrl={shareUrl}
              styleId={selectedStyle}
              canvasId={canvasId}
              size={196}
            />
          </div>

          <div className="md:col-span-6 flex flex-col justify-between gap-5">
            {/* 4 Designer QR Pass Styles */}
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-2.5">
                <Palette className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Scanner Pass Style</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {QR_SCANNER_STYLE_LIST.map((theme) => {
                  const isActive = selectedStyle === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setSelectedStyle(theme.id)}
                      className={`btn-luxury-interactive flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-medium cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-neutral-900 dark:text-[#F8E7B5]'
                          : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171E] text-neutral-600 dark:text-neutral-400 hover:border-[#D4AF37]/50'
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

            {/* Direct Share Link Copy Bar */}
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
                Direct Public Link
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#17171E] px-3 py-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="w-full bg-transparent text-xs text-neutral-700 dark:text-neutral-300 font-mono focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="btn-luxury-interactive flex items-center gap-1.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-white dark:text-neutral-900 hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Primary Share & Export Actions */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleDownloadQR}
                className="btn-luxury-gold flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-3 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e3be42] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Download Styled QR Pass (PNG)</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-luxury-interactive flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-semibold text-neutral-950 hover:bg-[#20bd5a] whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>

                {onOpenAlbum && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAlbum(album);
                    }}
                    className="btn-luxury-interactive flex items-center justify-center gap-2 rounded-xl border border-neutral-300 dark:border-neutral-700 px-4 py-2.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200/50 dark:hover:bg-neutral-800 hover:border-[#D4AF37]/70 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-[#D4AF37]" />
                    <span>Open 3D Book</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
