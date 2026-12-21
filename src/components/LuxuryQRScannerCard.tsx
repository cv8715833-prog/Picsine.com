import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Camera,
  CameraOff,
  Link2,
  ArrowRight,
  ScanLine,
  Upload,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { AlbumRecord } from '../types.ts';
import { AnimatedBlackGoldLogo } from './AnimatedBlackGoldLogo.tsx';

export type QRScannerStyleId = 'royal-gold' | 'ivory-pearl' | 'emerald-velvet' | 'rose-crimson';

export interface QRScannerThemeConfig {
  id: QRScannerStyleId;
  label: string;
  cardBg: string;
  cardBorder: string;
  innerSurfaceBg: string;
  qrBg: string;
  qrFg: string;
  bracketColor: string;
  laserGradient: string;
  laserGlow: string;
  haloColor: string;
  titleColor: string;
  mutedColor: string;
  accentColor: string;
  exportBgTop: string;
  exportBgBottom: string;
  exportBorder: string;
  exportText: string;
  exportSubtext: string;
}

export const QR_SCANNER_THEMES: Record<QRScannerStyleId, QRScannerThemeConfig> = {
  'royal-gold': {
    id: 'royal-gold',
    label: 'Royal Gold',
    cardBg: 'bg-gradient-to-b from-[#13100A] via-[#0B0907] to-[#151109]',
    cardBorder: 'border-[#D4AF37]/70',
    innerSurfaceBg: 'bg-[#FAF6ED]',
    qrBg: '#FAF6ED',
    qrFg: '#161106',
    bracketColor: '#F3D27A',
    laserGradient: 'linear-gradient(90deg, transparent 0%, #FFE694 25%, #FFD700 50%, #FFE694 75%, transparent 100%)',
    laserGlow: '0 0 18px 4px rgba(255, 215, 0, 0.7)',
    haloColor: 'radial-gradient(circle, rgba(212,175,55,0.28) 0%, transparent 72%)',
    titleColor: 'text-[#F8E7B5]',
    mutedColor: 'text-[#C8B27A]',
    accentColor: '#D4AF37',
    exportBgTop: '#14100A',
    exportBgBottom: '#080705',
    exportBorder: '#D4AF37',
    exportText: '#F8E7B5',
    exportSubtext: '#C8B27A',
  },
  'ivory-pearl': {
    id: 'ivory-pearl',
    label: 'Ivory Pearl',
    cardBg: 'bg-gradient-to-b from-[#FFFDF9] via-[#FAF5EA] to-[#F3EAD8]',
    cardBorder: 'border-[#C59B27]/65',
    innerSurfaceBg: 'bg-white',
    qrBg: '#FFFFFF',
    qrFg: '#181512',
    bracketColor: '#B5841B',
    laserGradient: 'linear-gradient(90deg, transparent 0%, #D4AF37 30%, #996515 50%, #D4AF37 70%, transparent 100%)',
    laserGlow: '0 0 16px 3px rgba(181, 132, 27, 0.55)',
    haloColor: 'radial-gradient(circle, rgba(212,175,55,0.2) 0%, transparent 72%)',
    titleColor: 'text-[#1E1912]',
    mutedColor: 'text-[#6E5C3B]',
    accentColor: '#996515',
    exportBgTop: '#FFFDF9',
    exportBgBottom: '#F1E6D0',
    exportBorder: '#C59B27',
    exportText: '#1E1912',
    exportSubtext: '#6E5C3B',
  },
  'emerald-velvet': {
    id: 'emerald-velvet',
    label: 'Emerald Velvet',
    cardBg: 'bg-gradient-to-b from-[#081F18] via-[#051410] to-[#0A241C]',
    cardBorder: 'border-[#34D399]/55',
    innerSurfaceBg: 'bg-[#F4FBF8]',
    qrBg: '#F4FBF8',
    qrFg: '#05251D',
    bracketColor: '#5EEAD4',
    laserGradient: 'linear-gradient(90deg, transparent 0%, #6EE7B7 25%, #FDE047 50%, #6EE7B7 75%, transparent 100%)',
    laserGlow: '0 0 18px 4px rgba(52, 211, 153, 0.65)',
    haloColor: 'radial-gradient(circle, rgba(16,185,129,0.26) 0%, transparent 72%)',
    titleColor: 'text-[#E6FAF2]',
    mutedColor: 'text-[#8EC9B4]',
    accentColor: '#34D399',
    exportBgTop: '#082019',
    exportBgBottom: '#04120E',
    exportBorder: '#34D399',
    exportText: '#E6FAF2',
    exportSubtext: '#8EC9B4',
  },
  'rose-crimson': {
    id: 'rose-crimson',
    label: 'Rose Crimson',
    cardBg: 'bg-gradient-to-b from-[#230912] via-[#15050A] to-[#280B15]',
    cardBorder: 'border-[#F4A2B8]/60',
    innerSurfaceBg: 'bg-[#FFF8FA]',
    qrBg: '#FFF8FA',
    qrFg: '#2B0714',
    bracketColor: '#FBCFE8',
    laserGradient: 'linear-gradient(90deg, transparent 0%, #F9A8D4 25%, #FFD700 50%, #F9A8D4 75%, transparent 100%)',
    laserGlow: '0 0 18px 4px rgba(244, 114, 182, 0.65)',
    haloColor: 'radial-gradient(circle, rgba(244,114,182,0.26) 0%, transparent 72%)',
    titleColor: 'text-[#FFE8F0]',
    mutedColor: 'text-[#DF9EB4]',
    accentColor: '#F472B6',
    exportBgTop: '#240913',
    exportBgBottom: '#130409',
    exportBorder: '#F4A2B8',
    exportText: '#FFE8F0',
    exportSubtext: '#DF9EB4',
  },
};

export const QR_SCANNER_STYLE_LIST: QRScannerThemeConfig[] = [
  QR_SCANNER_THEMES['royal-gold'],
  QR_SCANNER_THEMES['ivory-pearl'],
  QR_SCANNER_THEMES['emerald-velvet'],
  QR_SCANNER_THEMES['rose-crimson'],
];

export interface QRDisplayIdentity {
  ownerName: string;
  isBrandFallback: boolean;
  occasionLabel: string;
  detailsLine: string;
}

const GENERIC_ALBUM_STRINGS = new Set([
  '',
  'our golden memories',
  'curated 3d memory book',
  'picsine 3d heirloom chronicle',
  'royal celebration chronicle',
  'picsine',
  'untitled album',
  'my album',
  'new album',
  '3d photo album',
]);

function normalizeText(val?: string | null): string {
  return (val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function isGenericAlbumText(val?: string | null): boolean {
  const norm = normalizeText(val);
  if (!norm) return true;
  return GENERIC_ALBUM_STRINGS.has(norm);
}

function detectOccasionLabel(title: string, subtitle: string): string {
  const parts = subtitle
    .split('·')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2 && !isGenericAlbumText(parts[1])) {
    return parts[1];
  }
  const combined = `${title} ${subtitle}`.toLowerCase();
  if (combined.includes('pre-wedding') || combined.includes('prewedding')) return 'Pre-Wedding Chronicle';
  if (combined.includes('wedding') || combined.includes('shaadi') || combined.includes('vivah')) return 'Wedding Edition';
  if (combined.includes('anniversary')) return 'Anniversary Edition';
  if (combined.includes('engagement') || combined.includes('ring ceremony')) return 'Engagement Edition';
  if (combined.includes('birthday') || combined.includes('bday')) return 'Birthday Celebration';
  if (combined.includes('baby') || combined.includes('maternity') || combined.includes('newborn')) return 'Baby Celebration';
  if (combined.includes('saree') || combined.includes('ethnic') || combined.includes('lehenga')) return 'Ethnic Portrait Edition';
  if (combined.includes('travel') || combined.includes('trip') || combined.includes('honeymoon')) return 'Travel Chronicle';
  if (combined.includes('family')) return 'Family Heirloom';
  if (combined.includes('farewell') || combined.includes('college')) return 'Memory Chronicle';
  if (combined.includes('love') || combined.includes('couple') || combined.includes('romance')) return 'Couple Love Story';
  return '3D Heirloom Edition';
}

export function getQRDisplayIdentity(
  album: Pick<AlbumRecord, 'title' | 'subtitle'> &
    Partial<Pick<AlbumRecord, 'eventDate' | 'pages'>>
): QRDisplayIdentity {
  const safeTitle = (album.title || '').trim();
  const safeSubtitle = (album.subtitle || '').trim();

  const subtitleFirst = safeSubtitle.split('·')[0]?.trim() || '';
  const titleFirst = safeTitle.split('·')[0]?.trim() || '';

  let ownerName = 'PICSINE';
  let isBrandFallback = true;

  if (!isGenericAlbumText(subtitleFirst)) {
    ownerName = subtitleFirst;
    isBrandFallback = false;
  } else if (!isGenericAlbumText(titleFirst)) {
    ownerName = titleFirst;
    isBrandFallback = false;
  }

  const occasionLabel = detectOccasionLabel(safeTitle, safeSubtitle);
  const platesCount = album.pages?.length;
  const detailParts: string[] = [];
  if (album.eventDate && album.eventDate.trim()) detailParts.push(album.eventDate.trim());
  if (typeof platesCount === 'number' && platesCount > 0) {
    detailParts.push(`${platesCount} ${platesCount === 1 ? 'Plate' : 'Plates'}`);
  }
  const detailsLine =
    detailParts.length > 0 ? `${occasionLabel} · ${detailParts.join(' · ')}` : occasionLabel;

  return {
    ownerName,
    isBrandFallback,
    occasionLabel,
    detailsLine,
  };
}

/**
 * Generates and downloads a high-resolution styled luxury Picsine QR Pass PNG card
 * matching whichever QR Scanner Style the user selected.
 */
export function downloadStyledQRPass(
  canvasElementId: string,
  album: AlbumRecord,
  styleId: QRScannerStyleId
): void {
  const qrCanvas = document.getElementById(canvasElementId) as HTMLCanvasElement | null;
  if (!qrCanvas) return;

  const theme = QR_SCANNER_THEMES[styleId] || QR_SCANNER_THEMES['royal-gold'];
  const identity = getQRDisplayIdentity(album);
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = 760;
  exportCanvas.height = 1040;
  const ctx = exportCanvas.getContext('2d');
  if (!ctx) return;

  // Luxury vertical gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, exportCanvas.height);
  bgGrad.addColorStop(0, theme.exportBgTop);
  bgGrad.addColorStop(1, theme.exportBgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

  // Outer gilded hairline frame
  ctx.strokeStyle = theme.exportBorder;
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, exportCanvas.width - 52, exportCanvas.height - 52);

  ctx.strokeStyle = theme.exportBorder;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(40, 40, exportCanvas.width - 80, exportCanvas.height - 80);
  ctx.globalAlpha = 1;

  // Brand wordmark at top
  ctx.fillStyle = theme.exportSubtext;
  ctx.font = '600 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    identity.isBrandFallback ? '3 D   H E I R L O O M   A L B U M   P A S S' : 'P I C S I N E   ·   3 D   A L B U M   P A S S',
    exportCanvas.width / 2,
    86
  );

  // Highlighted Owner / Recipient Name (or PICSINE brand highlight) directly ABOVE the QR box
  ctx.fillStyle = theme.exportBorder;
  ctx.font = identity.isBrandFallback
    ? 'bold 54px Georgia, serif'
    : 'italic 700 48px Georgia, serif';
  const safeOwner =
    identity.ownerName.length > 26 ? `${identity.ownerName.slice(0, 25)}…` : identity.ownerName;
  ctx.fillText(
    identity.isBrandFallback ? safeOwner.split('').join(' ') : safeOwner,
    exportCanvas.width / 2,
    146
  );

  // Decorative hairline rule under owner name
  ctx.strokeStyle = theme.exportBorder;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(220, 166);
  ctx.lineTo(exportCanvas.width - 220, 166);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Album Title & Details (occasion, date, plate count)
  ctx.fillStyle = theme.exportText;
  ctx.font = '600 28px Georgia, serif';
  const rawTitle = (album.title || '3D Photo Album').trim();
  const safeTitle = rawTitle.length > 34 ? `${rawTitle.slice(0, 33)}…` : rawTitle;
  ctx.fillText(safeTitle, exportCanvas.width / 2, 206);

  ctx.fillStyle = theme.exportSubtext;
  ctx.font = '500 19px sans-serif';
  const safeDetails =
    identity.detailsLine.length > 52
      ? `${identity.detailsLine.slice(0, 51)}…`
      : identity.detailsLine;
  ctx.fillText(safeDetails, exportCanvas.width / 2, 240);

  // Crisp QR plate with viewfinder brackets
  const boxSize = 460;
  const boxX = (exportCanvas.width - boxSize) / 2;
  const boxY = 286;

  ctx.fillStyle = theme.qrBg;
  ctx.fillRect(boxX, boxY, boxSize, boxSize);

  // Draw QR Canvas sharply inside plate
  const pad = 28;
  ctx.drawImage(qrCanvas, boxX + pad, boxY + pad, boxSize - pad * 2, boxSize - pad * 2);

  // 4 Luxury Corner Viewfinder Brackets around QR plate
  const bLen = 42;
  const bOff = 14;
  ctx.strokeStyle = theme.bracketColor;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  const drawCorner = (x: number, y: number, dx: number, dy: number) => {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * bLen);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * bLen, y);
    ctx.stroke();
  };
  drawCorner(boxX - bOff, boxY - bOff, 1, 1);
  drawCorner(boxX + boxSize + bOff, boxY - bOff, -1, 1);
  drawCorner(boxX - bOff, boxY + boxSize + bOff, 1, -1);
  drawCorner(boxX + boxSize + bOff, boxY + boxSize + bOff, -1, -1);

  // Bottom Scan Invitation Copy
  ctx.fillStyle = theme.exportText;
  ctx.font = 'italic 500 28px Georgia, serif';
  ctx.fillText('Scan with any phone camera to open 3D Book', exportCanvas.width / 2, 822);

  ctx.fillStyle = theme.exportSubtext;
  ctx.font = '500 18px monospace';
  ctx.fillText(
    `${album.pages?.length || 0} Photo Plates  ·  Instant Public Access  ·  No Login Required`,
    exportCanvas.width / 2,
    870
  );

  ctx.fillStyle = theme.exportBorder;
  ctx.font = '500 16px monospace';
  ctx.fillText(`Album ID: ${album.slug}`, exportCanvas.width / 2, 932);

  const link = document.createElement('a');
  link.download = `${album.slug}-picsine-qr-pass.png`;
  link.href = exportCanvas.toDataURL('image/png');
  link.click();
}

interface LuxuryQRScannerCardProps {
  album: AlbumRecord;
  shareUrl: string;
  styleId: QRScannerStyleId;
  canvasId: string;
  size?: number;
  compact?: boolean;
  onClick?: () => void;
}

/**
 * Animated Luxury QR Scanner Pass Frame:
 * - Highlighted owner/recipient name (or PICSINE brand highlight) directly above the QR code
 * - Album details (occasion, event date, photo plate count)
 * - Animated 4-corner optical viewfinder brackets & continuous sweeping laser beam
 * - Crisp high error-correction (Level H) scannable QR code
 */
export const LuxuryQRScannerCard: React.FC<LuxuryQRScannerCardProps> = ({
  album,
  shareUrl,
  styleId,
  canvasId,
  size = 200,
  compact = false,
  onClick,
}) => {
  const theme = QR_SCANNER_THEMES[styleId] || QR_SCANNER_THEMES['royal-gold'];
  const identity = getQRDisplayIdentity(album);

  return (
    <motion.div
      layout
      onClick={onClick}
      whileHover={onClick ? { y: -3, scale: 1.01 } : undefined}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className={`relative overflow-hidden rounded-2xl border ${theme.cardBorder} ${theme.cardBg} ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } shadow-xl ${onClick ? 'cursor-pointer' : ''}`}
    >
      {/* Subtle Ambient Breathing Glow Behind QR Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 animate-qr-halo"
        style={{ background: theme.haloColor }}
      />

      {/* Highlighted Owner / Recipient Identity Banner Directly ABOVE the QR Code */}
      <div className="relative z-10 flex flex-col items-center text-center pb-3.5 border-b border-current/15">
        <div className="flex w-full items-center justify-between gap-2 mb-2.5">
          <div className="h-8 w-10 rounded-md overflow-hidden border border-[#D4AF37]/45 shrink-0 bg-black/40">
            <img
              src={album.coverImageUrl}
              alt={album.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <span className={`text-[10px] font-mono uppercase tracking-[0.2em] ${theme.mutedColor}`}>
            {identity.isBrandFallback ? 'Official 3D Album Pass' : 'Picsine Album Pass'}
          </span>
          <AnimatedBlackGoldLogo size="xs" />
        </div>

        {/* Primary Highlighted Owner Name OR PICSINE Brand Highlight */}
        <p
          className={`font-editorial leading-tight break-words max-w-full ${
            identity.isBrandFallback
              ? `${compact ? 'text-2xl' : 'text-3xl'} font-bold tracking-[0.22em] not-italic`
              : `${compact ? 'text-xl' : 'text-2xl sm:text-[26px]'} font-bold italic`
          }`}
          style={{ color: theme.accentColor }}
        >
          {identity.ownerName}
        </p>

        {/* Album Title & Key Related Details */}
        {album.title && normalizeText(album.title) !== normalizeText(identity.ownerName) && (
          <p className={`mt-1 text-xs sm:text-sm font-semibold leading-snug max-w-full truncate ${theme.titleColor}`}>
            {album.title}
          </p>
        )}
        <p className={`mt-0.5 text-[11px] font-mono tabular-nums max-w-full truncate ${theme.mutedColor}`}>
          {identity.detailsLine}
        </p>
      </div>

      {/* Animated Scanner Viewfinder Stage */}
      <div className="relative z-10 mt-4 flex flex-col items-center justify-center">
        <div className="relative p-3">
          {/* 4 Animated Optical Corner Viewfinder Brackets */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 animate-qr-brackets"
          >
            <span
              className="absolute left-0 top-0 h-6 w-6 rounded-tl-lg border-l-[3px] border-t-[3px]"
              style={{ borderColor: theme.bracketColor }}
            />
            <span
              className="absolute right-0 top-0 h-6 w-6 rounded-tr-lg border-r-[3px] border-t-[3px]"
              style={{ borderColor: theme.bracketColor }}
            />
            <span
              className="absolute left-0 bottom-0 h-6 w-6 rounded-bl-lg border-l-[3px] border-b-[3px]"
              style={{ borderColor: theme.bracketColor }}
            />
            <span
              className="absolute right-0 bottom-0 h-6 w-6 rounded-br-lg border-r-[3px] border-b-[3px]"
              style={{ borderColor: theme.bracketColor }}
            />
          </div>

          {/* Crisp QR Plate with Sweeping Laser Beam */}
          <div
            className={`relative overflow-hidden rounded-xl p-2.5 shadow-inner ${theme.innerSurfaceBg}`}
          >
            <QRCodeCanvas
              id={canvasId}
              value={shareUrl}
              size={size}
              bgColor={theme.qrBg}
              fgColor={theme.qrFg}
              level="H"
              includeMargin={false}
            />

            {/* Animated Sweeping Scanner Laser Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-1.5 inset-y-2 overflow-hidden"
            >
              <div className="animate-qr-laser absolute inset-0 will-change-transform">
                <div
                  className="h-[3px] w-full rounded-full"
                  style={{
                    background: theme.laserGradient,
                    boxShadow: theme.laserGlow,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <p className={`mt-3 text-center font-editorial ${compact ? 'text-sm' : 'text-base'} italic ${theme.titleColor}`}>
          Point any camera to open 3D Album
        </p>
        <p className={`mt-0.5 text-center text-[11px] font-mono ${theme.mutedColor}`}>
          Instant public access · No login required
        </p>
      </div>
    </motion.div>
  );
};

interface LiveQRScannerPanelProps {
  onResolveAlbumSlug: (slugOrUrl: string) => void;
}

/**
 * Interactive In-App Camera QR Scanner + Link/Code Opener:
 * Uses native camera stream + BarcodeDetector when supported, plus QR Image Upload
 * and direct Album Link / ID paste so scanning works reliably on every device.
 */
export const LiveQRScannerPanel: React.FC<LiveQRScannerPanelProps> = ({
  onResolveAlbumSlug,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanRafRef = useRef<number>(0);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanSuccessMsg, setScanSuccessMsg] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [detectorSupported, setDetectorSupported] = useState<boolean>(true);

  const stopCamera = () => {
    if (scanRafRef.current) {
      window.cancelAnimationFrame(scanRafRef.current);
      scanRafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const extractSlugFromValue = (rawValue: string): string => {
    const trimmed = rawValue.trim();
    try {
      const parsed = new URL(trimmed);
      const param = parsed.searchParams.get('album');
      if (param) return param.trim();
    } catch {
      // Not a full URL; check query pattern or treat directly as slug
    }
    const match = trimmed.match(/[?&]album=([^&]+)/i);
    if (match?.[1]) return decodeURIComponent(match[1]).trim();
    return trimmed;
  };

  const handleDetectedValue = (rawValue: string) => {
    const slug = extractSlugFromValue(rawValue);
    if (!slug) return;
    stopCamera();
    setScanSuccessMsg(`Album detected (${slug}) — opening 3D book...`);
    window.setTimeout(() => {
      onResolveAlbumSlug(slug);
    }, 350);
  };

  const startCameraScanner = async () => {
    setCameraError(null);
    setScanSuccessMsg(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not available in this browser. Upload a QR image or paste an album link below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);

      const BarcodeDetectorCtor = (window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
        };
      }).BarcodeDetector;

      if (!BarcodeDetectorCtor) {
        setDetectorSupported(false);
        return;
      }

      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      let lastCheck = 0;

      const tick = async (ts: number) => {
        if (!streamRef.current) return;
        if (ts - lastCheck > 260 && videoRef.current && videoRef.current.readyState >= 2) {
          lastCheck = ts;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              handleDetectedValue(codes[0].rawValue);
              return;
            }
          } catch {
            // Keep scanning smoothly
          }
        }
        scanRafRef.current = window.requestAnimationFrame(tick);
      };

      scanRafRef.current = window.requestAnimationFrame(tick);
    } catch {
      setCameraError('Camera permission was denied or unavailable. You can still upload a QR card photo or paste the album link below.');
      stopCamera();
    }
  };

  const handleUploadQRImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);

    const BarcodeDetectorCtor = (window as unknown as {
      BarcodeDetector?: new (opts: { formats: string[] }) => {
        detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
      };
    }).BarcodeDetector;

    if (!BarcodeDetectorCtor) {
      setCameraError('Direct QR image decoding is not supported on this browser — paste the shared album link or ID below to open instantly.');
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      const results = await detector.detect(bitmap);
      if (results.length > 0 && results[0].rawValue) {
        handleDetectedValue(results[0].rawValue);
      } else {
        setCameraError('No QR code found in that image. Try a clearer photo or paste the album link below.');
      }
    } catch {
      setCameraError('Could not read QR from that image. Please paste the shared link or Album ID below.');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    handleDetectedValue(manualInput);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Optical Camera Viewfinder Stage */}
      <div className="lg:col-span-7 relative min-h-[320px] rounded-2xl border border-[#D4AF37]/45 bg-[#070605] overflow-hidden flex flex-col items-center justify-center p-6">
        {cameraActive ? (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-black/35" />

            {/* Live Animated Optical Scanner Reticle */}
            <div className="relative z-10 h-52 w-52 sm:h-60 sm:w-60">
              <div className="animate-qr-brackets absolute inset-0">
                <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-xl border-l-[3.5px] border-t-[3.5px] border-[#FFD700]" />
                <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-xl border-r-[3.5px] border-t-[3.5px] border-[#FFD700]" />
                <span className="absolute left-0 bottom-0 h-8 w-8 rounded-bl-xl border-l-[3.5px] border-b-[3.5px] border-[#FFD700]" />
                <span className="absolute right-0 bottom-0 h-8 w-8 rounded-br-xl border-r-[3.5px] border-b-[3.5px] border-[#FFD700]" />
              </div>
              <div className="pointer-events-none absolute inset-x-2 inset-y-2 overflow-hidden">
                <div className="animate-qr-laser absolute inset-0 will-change-transform">
                  <div
                    className="h-[3px] w-full rounded-full"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, #FFE694 25%, #FFD700 50%, #FFE694 75%, transparent 100%)',
                      boxShadow: '0 0 20px 5px rgba(255, 215, 0, 0.8)',
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="relative z-10 mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={stopCamera}
                className="btn-luxury-interactive inline-flex items-center gap-2 rounded-xl border border-white/25 bg-black/75 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md hover:bg-red-500/85 cursor-pointer"
              >
                <CameraOff className="w-4 h-4" />
                <span>Stop Camera</span>
              </button>
            </div>
            {!detectorSupported && (
              <p className="relative z-10 mt-3 max-w-sm text-center text-[11px] text-amber-200 bg-black/70 px-3 py-1.5 rounded-lg">
                Your phone&apos;s built-in Camera app can scan Picsine QR passes directly, or paste the album link on the right.
              </p>
            )}
          </>
        ) : (
          <div className="relative z-10 flex flex-col items-center text-center max-w-sm">
            {/* Idle Animated Optical Viewfinder Preview */}
            <div className="relative flex h-36 w-36 items-center justify-center mb-5">
              <div className="animate-qr-brackets absolute inset-0">
                <span className="absolute left-0 top-0 h-7 w-7 rounded-tl-xl border-l-[3px] border-t-[3px] border-[#D4AF37]" />
                <span className="absolute right-0 top-0 h-7 w-7 rounded-tr-xl border-r-[3px] border-t-[3px] border-[#D4AF37]" />
                <span className="absolute left-0 bottom-0 h-7 w-7 rounded-bl-xl border-l-[3px] border-b-[3px] border-[#D4AF37]" />
                <span className="absolute right-0 bottom-0 h-7 w-7 rounded-br-xl border-r-[3px] border-b-[3px] border-[#D4AF37]" />
              </div>
              <div className="pointer-events-none absolute inset-x-3 inset-y-2 overflow-hidden">
                <div className="animate-qr-laser absolute inset-0 will-change-transform">
                  <div
                    className="h-[2.5px] w-full rounded-full"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, #FFE694 30%, #FFD700 50%, #FFE694 70%, transparent 100%)',
                      boxShadow: '0 0 14px 3px rgba(255, 215, 0, 0.65)',
                    }}
                  />
                </div>
              </div>
              <ScanLine className="h-12 w-12 text-[#D4AF37]" />
            </div>

            <h3 className="font-editorial text-2xl font-semibold text-[#F8E7B5]">
              Optical Album QR Scanner
            </h3>
            <p className="mt-1.5 text-xs text-neutral-400 leading-relaxed">
              Launch your camera to scan any Picsine QR Pass and open the 3D flipbook album immediately.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startCameraScanner}
                className="btn-luxury-gold inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e3be42] cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Start Camera Scanner</span>
              </button>

              <label className="btn-luxury-interactive inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-white/5 px-4 py-2.5 text-xs font-medium text-[#F3E5AB] hover:bg-white/10 cursor-pointer">
                <Upload className="w-4 h-4 text-[#D4AF37]" />
                <span>Scan QR Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadQRImage}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Right Side: Direct Link / Album ID Opener & Scan Feedback */}
      <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5] dark:bg-[#0E0E13] p-5 sm:p-6">
        <div>
          <p className="text-xs font-mono text-[#996515] dark:text-[#D4AF37]">
            Direct Album Access
          </p>
          <h3 className="mt-1 font-editorial text-2xl font-semibold text-neutral-900 dark:text-white">
            Open by Link or Album ID
          </h3>
          <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Received a Picsine album link on WhatsApp or an Album ID from a printed card? Paste it below to launch the 3D book instantly.
          </p>

          <form onSubmit={handleManualSubmit} className="mt-4 space-y-3">
            <div className="relative">
              <Link2 className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Paste album link or ID (e.g. royal-udaipur-palace)"
                className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#14141A] pl-10 pr-4 py-3 text-xs text-neutral-900 dark:text-white focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={!manualInput.trim()}
              className="btn-luxury-gold flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e3be42] disabled:opacity-45 cursor-pointer"
            >
              <span>Open Scanned 3D Album</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {scanSuccessMsg && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{scanSuccessMsg}</span>
            </div>
          )}

          {cameraError && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 space-y-1">
          <p className="font-medium text-neutral-700 dark:text-neutral-300">
            How public scanning works
          </p>
          <p className="leading-relaxed">
            Every Picsine album generates a permanent QR pass. Guests can scan with iPhone, Android, or this built-in scanner without creating an account.
          </p>
        </div>
      </div>
    </div>
  );
};
