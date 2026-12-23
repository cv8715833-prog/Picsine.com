import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Upload,
  Music,
  Video,
  CheckCircle2,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Crown,
  RotateCcw,
  RotateCw,
  VolumeX,
  GripVertical,
  HardDriveDownload,
  Plus,
  Image as ImageIcon,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from 'lucide-react';
import { AlbumRecord } from '../types.ts';
import { AnimatedBlackGoldLogo } from './AnimatedBlackGoldLogo.tsx';
import { PicsineFastLoader } from './PicsineFastLoader.tsx';
import { getQRDisplayIdentity } from './LuxuryQRScannerCard.tsx';
import {
  UploadedMediaDraftItem,
  saveAlbumCreationDraft,
  getAlbumCreationDraft,
  clearAlbumCreationDraft,
} from '../lib/offlineVault.ts';
import {
  CompressionPreset,
  COMPRESSION_PRESETS,
  compressPhotoSource,
  rotatePhotoDataUrl,
  compressVideoToAlbumPlate,
  compressAudioOrVideoSoundtrack,
  estimateDataUrlBytes,
  formatByteSize,
} from '../lib/mediaCompressor.ts';

interface CreateAlbumModalProps {
  onClose: () => void;
  onCreateSuccess: (album: AlbumRecord, isEdit?: boolean) => void;
  onRequireProUpgrade?: () => void;
  idToken: string | null;
  userUid?: string | null;
  /** If provided, the modal opens in Edit Album mode for this existing album */
  editingAlbum?: AlbumRecord | null;
}

function getAlbumPageCodeLabel(index: number): string {
  const spreadNum = Math.floor(index / 2) + 1;
  const side = index % 2 === 0 ? 'A' : 'B';
  if (index === 0) {
    return `Cover & Page 1A`;
  }
  return `Page ${spreadNum}${side}`;
}

export const CreateAlbumModal: React.FC<CreateAlbumModalProps> = ({
  onClose,
  onCreateSuccess,
  onRequireProUpgrade,
  idToken,
  userUid,
  editingAlbum = null,
}) => {
  const isEditMode = Boolean(editingAlbum);
  const draftUserKey = isEditMode
    ? `edit_album_${editingAlbum!.id}`
    : userUid
    ? `draft_${userUid}`
    : 'draft_guest';

  const [title, setTitle] = useState(editingAlbum?.title || '');
  const [subtitle, setSubtitle] = useState(editingAlbum?.subtitle || '');
  const [eventDate, setEventDate] = useState(
    editingAlbum?.eventDate || new Date().toISOString().slice(0, 10)
  );
  // Default to 'high' (Original Clarity Smart Compress — zero visual or song quality loss)
  const [compressionPreset, setCompressionPreset] = useState<CompressionPreset>('high');

  const [musicCustomDataUrl, setMusicCustomDataUrl] = useState<string | null>(
    editingAlbum?.musicCustomDataUrl || null
  );
  const [customMusicFileName, setCustomMusicFileName] = useState<string>(
    editingAlbum?.musicCustomDataUrl
      ? editingAlbum.musicTrack && editingAlbum.musicTrack !== 'none'
        ? editingAlbum.musicTrack
        : 'Album Soundtrack'
      : ''
  );
  const [customMediaKind, setCustomMediaKind] = useState<'audio' | 'video' | 'none'>(
    editingAlbum?.musicCustomDataUrl ? 'audio' : 'none'
  );
  const [extractedVideoFrameUrl, setExtractedVideoFrameUrl] = useState<string | null>(null);
  const [audioOriginalBytes, setAudioOriginalBytes] = useState<number>(
    editingAlbum?.musicCustomDataUrl
      ? estimateDataUrlBytes(editingAlbum.musicCustomDataUrl)
      : 0
  );
  const [audioCompressedBytes, setAudioCompressedBytes] = useState<number>(
    editingAlbum?.musicCustomDataUrl
      ? estimateDataUrlBytes(editingAlbum.musicCustomDataUrl)
      : 0
  );
  const [audioSavedPercent, setAudioSavedPercent] = useState<number>(0);
  const [isCompressingMedia, setIsCompressingMedia] = useState<boolean>(false);
  const [compressionStatusText, setCompressionStatusText] = useState<string>('');
  const [rotatingPhotoIndex, setRotatingPhotoIndex] = useState<number | null>(null);

  const [photos, setPhotos] = useState<UploadedMediaDraftItem[]>(() => {
    if (editingAlbum && Array.isArray(editingAlbum.pages) && editingAlbum.pages.length > 0) {
      return editingAlbum.pages.map((p, idx) => {
        const bytes = estimateDataUrlBytes(p.imageUrl);
        return {
          id: `existing-${editingAlbum.id}-${idx}-${Date.now()}`,
          imageUrl: p.imageUrl,
          caption: p.caption || `Memory Plate ${idx + 1}`,
          dateNote: p.dateNote || getAlbumPageCodeLabel(idx),
          mediaType: 'image',
          originalBytes: bytes,
          compressedBytes: bytes,
          savedPercent: 0,
          formatLabel: 'HD Plate',
        };
      });
    }
    return [];
  });

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [photoCardZooms, setPhotoCardZooms] = useState<Record<string, number>>({});
  const [lightboxPhotoIndex, setLightboxPhotoIndex] = useState<number | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState<number>(1);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [restoredFromDraft, setRestoredFromDraft] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savePhaseLabel, setSavePhaseLabel] = useState('Saving Your 3D Album...');
  const [saveProgress, setSaveProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const adjustPhotoZoom = (photoId: string, delta: number) => {
    setPhotoCardZooms((prev) => {
      const current = prev[photoId] ?? 1;
      const next = Math.round(Math.min(2.4, Math.max(0.75, current + delta)) * 100) / 100;
      return { ...prev, [photoId]: next };
    });
  };

  const handleTouchDragMove = (e: React.TouchEvent) => {
    if (draggedIndex === null || e.touches.length === 0) return;
    const touch = e.touches[0];
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    const card = el?.closest?.('[data-photo-idx]') as HTMLElement | null;
    if (card) {
      const targetIdx = Number(card.dataset.photoIdx);
      if (Number.isInteger(targetIdx) && targetIdx !== dragOverIndex) {
        setDragOverIndex(targetIdx);
      }
    }
  };

  const handleTouchDragEnd = () => {
    if (draggedIndex !== null && dragOverIndex !== null && draggedIndex !== dragOverIndex) {
      movePhotoToPosition(draggedIndex, dragOverIndex);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // 1. Automatically restore any unfinished album draft when opening in Create mode
  useEffect(() => {
    if (isEditMode) {
      setDraftLoaded(true);
      return;
    }

    let mounted = true;
    async function loadSavedDraft() {
      const saved = await getAlbumCreationDraft(draftUserKey);
      if (!mounted) return;
      if (
        saved &&
        (saved.photos.length > 0 ||
          saved.title.trim() !== '' ||
          saved.subtitle.trim() !== '' ||
          Boolean(saved.musicCustomDataUrl))
      ) {
        setTitle(saved.title || '');
        setSubtitle(saved.subtitle || '');
        setEventDate(saved.eventDate || new Date().toISOString().slice(0, 10));
        setCompressionPreset(
          saved.compressionPreset === 'balanced' ? 'balanced' : 'high'
        );
        setMusicCustomDataUrl(saved.musicCustomDataUrl || null);
        setCustomMusicFileName(saved.customMusicFileName || '');
        setCustomMediaKind(
          saved.customMediaKind || (saved.musicCustomDataUrl ? 'audio' : 'none')
        );
        setAudioOriginalBytes(saved.audioOriginalBytes || 0);
        setAudioCompressedBytes(
          saved.audioCompressedBytes ||
            (saved.musicCustomDataUrl ? estimateDataUrlBytes(saved.musicCustomDataUrl) : 0)
        );
        setAudioSavedPercent(saved.audioSavedPercent || 0);
        setPhotos(saved.photos || []);
        setRestoredFromDraft(true);
      }
      setDraftLoaded(true);
    }
    loadSavedDraft();
    return () => {
      mounted = false;
    };
  }, [draftUserKey, isEditMode]);

  // 2. Auto-save every edit to IndexedDB in Create mode
  useEffect(() => {
    if (!draftLoaded || isEditMode) return;
    saveAlbumCreationDraft({
      userKey: draftUserKey,
      title,
      subtitle,
      eventDate,
      compressionPreset,
      musicCustomDataUrl,
      customMusicFileName,
      customMediaKind,
      audioOriginalBytes,
      audioCompressedBytes,
      audioSavedPercent,
      photos,
      updatedAt: Date.now(),
    });
  }, [
    draftLoaded,
    isEditMode,
    draftUserKey,
    title,
    subtitle,
    eventDate,
    compressionPreset,
    musicCustomDataUrl,
    customMusicFileName,
    customMediaKind,
    audioOriginalBytes,
    audioCompressedBytes,
    audioSavedPercent,
    photos,
  ]);

  const handleResetDraft = async () => {
    setTitle('');
    setSubtitle('');
    setEventDate(new Date().toISOString().slice(0, 10));
    setMusicCustomDataUrl(null);
    setCustomMusicFileName('');
    setCustomMediaKind('none');
    setExtractedVideoFrameUrl(null);
    setAudioOriginalBytes(0);
    setAudioCompressedBytes(0);
    setAudioSavedPercent(0);
    setPhotos([]);
    setRestoredFromDraft(false);
    await clearAlbumCreationDraft(draftUserKey);
  };

  // Re-compress already added photos when user changes compression preset
  const handlePresetChangeAndRecompress = async (newPreset: CompressionPreset) => {
    setCompressionPreset(newPreset);
    if (photos.length === 0) return;

    setIsCompressingMedia(true);
    setCompressionStatusText(
      `Optimizing ${photos.length} photos with ${COMPRESSION_PRESETS[newPreset].label}...`
    );
    try {
      const recompressed: UploadedMediaDraftItem[] = [];
      for (const item of photos) {
        const res = await compressPhotoSource(
          item.imageUrl,
          newPreset,
          item.originalBytes || estimateDataUrlBytes(item.imageUrl)
        );
        recompressed.push({
          ...item,
          imageUrl: res.dataUrl,
          originalBytes: res.originalBytes,
          compressedBytes: res.compressedBytes,
          savedPercent: res.savedPercent,
          formatLabel: res.formatLabel,
        });
      }
      setPhotos(recompressed);
    } finally {
      setIsCompressingMedia(false);
      setCompressionStatusText('');
    }
  };

  // Rotate any photo (Cover or any page photo) by 90° left or right without losing quality
  const handleRotatePhoto = async (indexToRotate: number, degrees: 90 | -90 = 90) => {
    const target = photos[indexToRotate];
    if (!target) return;

    setRotatingPhotoIndex(indexToRotate);
    try {
      const rotated = await rotatePhotoDataUrl(
        target.imageUrl,
        degrees,
        target.originalBytes || estimateDataUrlBytes(target.imageUrl)
      );
      setPhotos((prev) =>
        prev.map((item, idx) =>
          idx === indexToRotate
            ? {
                ...item,
                imageUrl: rotated.dataUrl,
                compressedBytes: rotated.compressedBytes,
                savedPercent: rotated.savedPercent,
                formatLabel: rotated.formatLabel,
              }
            : item
        )
      );
    } finally {
      setRotatingPhotoIndex(null);
    }
  };

  // TOP SECTION: Strictly for uploading Photos (image/*)
  const handlePhotoFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = Math.max(0, 30 - photos.length);
    if (remainingSlots === 0) {
      setErrorMsg('Each Picsine album can contain a maximum of 30 photos.');
      e.target.value = '';
      return;
    }
    const selectedFiles = Array.from(fileList).slice(0, remainingSlots);
    if (fileList.length > remainingSlots) {
      setErrorMsg(`Only ${remainingSlots} more photo(s) can be added. The album limit is 30 photos.`);
    } else {
      setErrorMsg(null);
    }

    setIsCompressingMedia(true);
    const newDrafts: UploadedMediaDraftItem[] = [];

    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        setCompressionStatusText(
          `Optimizing Photo ${i + 1} of ${selectedFiles.length} (${file.name}) in HD clarity...`
        );

        const compressedResult = await compressPhotoSource(file, compressionPreset);
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        newDrafts.push({
          id: `photo-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
          imageUrl: compressedResult.dataUrl,
          caption: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
          dateNote: `Plate 0${photos.length + i + 1}`,
          mediaType: 'image',
          originalBytes: compressedResult.originalBytes,
          compressedBytes: compressedResult.compressedBytes,
          savedPercent: compressedResult.savedPercent,
          formatLabel: compressedResult.formatLabel,
        });
      }

      setPhotos((prev) => [...prev, ...newDrafts].slice(0, 30));
      if (!title && newDrafts.length > 0) {
        setTitle('Our Golden Memories');
        setSubtitle('Picsine 3D Heirloom Chronicle');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not process selected photo.');
    } finally {
      setIsCompressingMedia(false);
      setCompressionStatusText('');
      e.target.value = '';
    }
  };

  // Cut / Remove a specific uploaded photo by index
  const handleRemovePhoto = (indexToRemove: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  // Move photo to any exact target index (place photo wherever user wants)
  const movePhotoToPosition = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= photos.length ||
      toIndex >= photos.length
    ) {
      return;
    }
    setPhotos((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  };

  // BOTTOM SECTION: Dedicated to Song / Audio OR Video upload (100% Original Song Quality)
  const handleBottomSongOrVideoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 65 * 1024 * 1024) {
      setErrorMsg('Song / Audio / Video file must be under 65 MB.');
      return;
    }
    setErrorMsg(null);
    const isVideoFile =
      file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/i.test(file.name);

    setIsCompressingMedia(true);
    setCompressionStatusText(
      isVideoFile
        ? `Extracting high-clarity 16-bit audio & HD frame from video "${file.name}"...`
        : `Loading studio-quality song "${file.name}" (100% original audio quality)...`
    );

    try {
      const processedAudio = await compressAudioOrVideoSoundtrack(file, compressionPreset);
      setMusicCustomDataUrl(processedAudio.dataUrl);
      setCustomMusicFileName(file.name);
      setCustomMediaKind(isVideoFile ? 'video' : 'audio');
      setAudioOriginalBytes(processedAudio.originalBytes);
      setAudioCompressedBytes(processedAudio.compressedBytes);
      setAudioSavedPercent(processedAudio.savedPercent);

      if (isVideoFile) {
        const videoFrame = await compressVideoToAlbumPlate(file, compressionPreset);
        setExtractedVideoFrameUrl(videoFrame.dataUrl);
      } else {
        setExtractedVideoFrameUrl(null);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not load song or video file.');
    } finally {
      setIsCompressingMedia(false);
      setCompressionStatusText('');
      e.target.value = '';
    }
  };

  const handleAddExtractedVideoFrameToPhotos = () => {
    if (!extractedVideoFrameUrl) return;
    if (photos.length >= 30) {
      setErrorMsg('Each Picsine album can contain a maximum of 30 photos, including video scene pages.');
      return;
    }
    const bytes = estimateDataUrlBytes(extractedVideoFrameUrl);
    const newPlate: UploadedMediaDraftItem = {
      id: `video-frame-${Date.now()}`,
      imageUrl: extractedVideoFrameUrl,
      caption: customMusicFileName
        ? customMusicFileName.replace(/\.[^/.]+$/, '')
        : 'Video Highlight Scene',
      dateNote: `Plate 0${photos.length + 1}`,
      mediaType: 'video',
      originalBytes: bytes,
      compressedBytes: bytes,
      savedPercent: 0,
      formatLabel: 'HD Video Frame',
    };
    setPhotos((prev) => (prev.length < 30 ? [...prev, newPlate] : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (photos.length === 0) {
      setErrorMsg('Please upload at least 1 photo in the Top Photo Section to create your 3D album.');
      return;
    }
    if (photos.length > 30) {
      setErrorMsg('Each Picsine album can contain a maximum of 30 photos.');
      return;
    }

    const finalPages = photos.map((p, idx) => ({
      imageUrl: p.imageUrl,
      caption: p.caption || `Memory Plate ${idx + 1}`,
      dateNote: getAlbumPageCodeLabel(idx),
    }));

    const albumTitle = title.trim() || 'Royal Celebration Chronicle';
    const albumSubtitle = subtitle.trim() || 'Curated 3D Memory Book';
    const trackLabel = musicCustomDataUrl ? customMusicFileName || 'custom_upload' : 'none';

    if (!idToken) {
      setErrorMsg('Please sign in with Google and activate the 30-Day Picsine Ultra Plan to create albums.');
      onRequireProUpgrade?.();
      return;
    }

    setIsSubmitting(true);
    setSaveProgress(2);
    setSavePhaseLabel(
      musicCustomDataUrl
        ? 'Uploading Photos & Personal Audio Securely...'
        : 'Uploading Your HD Photos Securely...'
    );

    // Gentle, steady ramp from 0% up to 75% (dheere-dheere)
    let currentPct = 2;
    const progressTimer = window.setInterval(() => {
      if (currentPct < 75) {
        currentPct = Math.min(75, currentPct + 2);
        setSaveProgress(currentPct);
        if (currentPct >= 45) {
          setSavePhaseLabel('Building Your 3D Flipbook & QR Pass...');
        }
      }
    }, 280);

    let keepOverlayForOpen = false;
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      };

      const endpoint = isEditMode ? `/api/albums/${editingAlbum!.id}` : '/api/albums';
      const method = isEditMode ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers,
        body: JSON.stringify({
          title: albumTitle,
          subtitle: albumSubtitle,
          eventDate,
          coverImageUrl: finalPages[0].imageUrl,
          musicTrack: trackLabel,
          musicCustomDataUrl: musicCustomDataUrl || null,
          themeStyle: editingAlbum?.themeStyle || 'royal-gold',
          pages: finalPages,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.album) {
        window.clearInterval(progressTimer);
        if (!isEditMode) {
          await clearAlbumCreationDraft(draftUserKey);
        }
        // Race rapidly past 75% straight to 100% (bilkul fast!)
        keepOverlayForOpen = true;
        setSavePhaseLabel('Ready! Opening Your 3D Album...');
        if (currentPct < 75) {
          setSaveProgress(75);
          await new Promise((resolve) => window.setTimeout(resolve, 60));
        }
        setSaveProgress(100);
        await new Promise((resolve) => window.setTimeout(resolve, 160));
        onCreateSuccess(data.album, isEditMode);
      } else if (
        res.status === 401 ||
        res.status === 403 ||
        data?.code === 'SUBSCRIPTION_REQUIRED'
      ) {
        setErrorMsg(
          data?.error ||
            'Active 30-Day Picsine Ultra Plan subscription required to create or edit 3D albums.'
        );
        onRequireProUpgrade?.();
      } else {
        setErrorMsg(
          data?.error || 'Could not save your 3D album. Please try again.'
        );
      }
    } catch {
      setErrorMsg(
        'Cloud verification required to create or edit albums. Please check your internet connection and Picsine Ultra Plan status.'
      );
    } finally {
      window.clearInterval(progressTimer);
      if (!keepOverlayForOpen) {
        setSaveProgress(0);
        setIsSubmitting(false);
      }
    }
  };

  // Compute live total storage metrics across all uploaded photos and audio
  const totalPhotosOriginalBytes = photos.reduce(
    (sum, p) => sum + (p.originalBytes || estimateDataUrlBytes(p.imageUrl)),
    0
  );
  const totalPhotosCompressedBytes = photos.reduce(
    (sum, p) => sum + (p.compressedBytes || estimateDataUrlBytes(p.imageUrl)),
    0
  );
  const combinedOriginalBytes =
    totalPhotosOriginalBytes + (musicCustomDataUrl ? audioOriginalBytes : 0);
  const combinedCompressedBytes =
    totalPhotosCompressedBytes + (musicCustomDataUrl ? audioCompressedBytes : 0);
  const combinedSavedPercent =
    combinedOriginalBytes > combinedCompressedBytes
      ? Math.round(
          ((combinedOriginalBytes - combinedCompressedBytes) / combinedOriginalBytes) * 100
        )
      : 0;

  const qrPreviewIdentity = getQRDisplayIdentity({
    title: title || '',
    subtitle: subtitle || '',
  });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/88 p-2 sm:p-5"
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.97 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative flex flex-col w-full max-w-4xl max-h-[94dvh] rounded-2xl border border-[#D4AF37]/45 bg-[#FAF8F5] dark:bg-[#121216] shadow-2xl overflow-hidden"
      >
        {/* Full-Modal Saving Wait Overlay (Blocks accidental close while uploading photos + audio) */}
        {isSubmitting && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#09090D]/92 backdrop-blur-sm p-6 text-center">
            <PicsineFastLoader
              size="lg"
              showBar
              progress={saveProgress}
              label={savePhaseLabel}
              sublabel="Please wait — do not close or cancel this window while your album and audio are being saved."
            />
          </div>
        )}

        {/* Fixed Top Studio Header (Never blocks smooth scrolling) */}
        <div className="shrink-0 flex items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5] dark:bg-[#121216] px-4 sm:px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <AnimatedBlackGoldLogo size="xs" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#996515] dark:text-[#D4AF37] truncate">
                {isEditMode
                  ? `Editing Album: "${editingAlbum?.title}" · Photos on Top, Song/Video at Bottom`
                  : 'Picsine 3D Album Designer · Original Photo & Song Clarity'}
              </p>
              <h2 className="font-editorial text-lg sm:text-2xl font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                {isEditMode
                  ? 'Edit 3D Album — Photos & Audio'
                  : 'Upload Photos & Add Song or Video'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-200/60 dark:bg-neutral-800 px-3 py-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-300 dark:hover:bg-neutral-700 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            title="Close"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div
            style={{ WebkitOverflowScrolling: 'touch', contain: 'layout style' }}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5"
          >
          {/* Auto-Restored Draft Banner */}
          {!isEditMode && restoredFromDraft && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-neutral-900 dark:text-[#F3E5AB]">
                <Sparkles className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span>
                  <strong>Unfinished Album Restored:</strong> Your previously uploaded photos, arrangement, and settings are ready so you can continue right where you left off.
                </span>
              </div>
              <button
                type="button"
                onClick={handleResetDraft}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-400/50 bg-white/70 dark:bg-black/40 px-2.5 py-1 text-[11px] font-medium text-neutral-700 dark:text-neutral-300 hover:bg-red-500/20 hover:text-red-500 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset &amp; Start Fresh</span>
              </button>
            </div>
          )}

          {/* ===================================================================
              TOP SECTION (STEP 1): STRICTLY FOR ALBUM PHOTOS
             =================================================================== */}
          <div className="rounded-2xl border border-[#D4AF37]/40 bg-white/80 dark:bg-[#16161C] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D4AF37]/20 text-[#996515] dark:text-[#D4AF37]">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-neutral-100">
                    1. Top Section — Upload Album Photos &amp; Arrange Pages
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Upload your photos here. Set any photo as <strong>Cover</strong>, <strong>Rotate 90°</strong> left/right, place on any page, or tap <strong>X</strong> to remove.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {photos.length > 0 && (
                  <>
                    <span className="rounded-lg bg-[#D4AF37]/20 px-3 py-1 text-xs font-mono font-semibold text-[#996515] dark:text-[#F3E5AB]">
                      {photos.length} {photos.length === 1 ? 'Photo' : 'Photos'} ({formatByteSize(totalPhotosCompressedBytes)})
                    </span>
                    <button
                      type="button"
                      onClick={() => setPhotos([])}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-500 hover:bg-red-500/20 transition-colors cursor-pointer"
                      title="Remove all photos"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear All</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Dedicated Photo Upload Dropzone */}
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D4AF37]/60 bg-[#D4AF37]/5 hover:bg-[#D4AF37]/15 px-6 py-5 text-center transition-colors cursor-pointer">
              <Upload className="h-7 w-7 text-[#D4AF37]" />
              <span className="mt-2 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Tap Here to Select &amp; Upload Photos (JPG, PNG, WEBP)
              </span>
              <span className="mt-0.5 text-xs text-neutral-500">
                Select 1 or multiple photos at once · Preserves 100% original HD sharpness
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoFilesSelected}
                className="hidden"
              />
            </label>

            {isCompressingMedia && (
              <div className="flex items-center gap-3 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/12 px-3.5 py-2.5 text-xs font-medium text-[#996515] dark:text-[#F3E5AB]">
                <PicsineFastLoader size="sm" />
                <span>{compressionStatusText || 'Processing media with zero quality loss...'}</span>
              </div>
            )}

            {/* Interactive Visual Grid of Uploaded Photos */}
            {photos.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                {photos.map((photo, index) => {
                  const pageLabel = getAlbumPageCodeLabel(index);
                  const isCover = index === 0;
                  const isBeingDraggedOver = dragOverIndex === index && draggedIndex !== index;
                  const isRotating = rotatingPhotoIndex === index;
                  const itemCompressedBytes =
                    photo.compressedBytes || estimateDataUrlBytes(photo.imageUrl);

                    const cardZoom = photoCardZooms[photo.id] ?? 1;
                    return (
                    <div
                      key={photo.id}
                      data-photo-idx={index}
                      draggable
                      onDragStart={() => setDraggedIndex(index)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverIndex(index);
                      }}
                      onDragLeave={() => setDragOverIndex(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (draggedIndex !== null && draggedIndex !== index) {
                          movePhotoToPosition(draggedIndex, index);
                        }
                        setDraggedIndex(null);
                        setDragOverIndex(null);
                      }}
                      onDragEnd={() => {
                        setDraggedIndex(null);
                        setDragOverIndex(null);
                      }}
                      style={{ contain: 'layout style' }}
                      className={`group relative flex flex-col justify-between rounded-2xl border p-3 transition-colors ${
                        isBeingDraggedOver
                          ? 'border-2 border-[#D4AF37] bg-[#D4AF37]/15'
                          : isCover
                          ? 'border-2 border-[#D4AF37] bg-white dark:bg-[#1B1B22] shadow-md'
                          : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#18181F]'
                      }`}
                    >
                      {/* Unobstructed Photo Preview with Top-Left Drag/Page Badge, Zoom & Top-Right Cut (X) Button */}
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-neutral-950 border border-neutral-200/60 dark:border-neutral-800">
                        <img
                          src={photo.imageUrl}
                          alt={photo.caption}
                          loading="lazy"
                          decoding="async"
                          style={{ transform: `scale(${cardZoom})` }}
                          className={`h-full w-full object-contain transition-transform duration-150 ${
                            isRotating ? 'opacity-40' : 'opacity-100'
                          }`}
                        />

                        {/* Top-Left: Exact Book Page Badge + Touch & Desktop Drag Handle */}
                        <div
                          onTouchStart={() => setDraggedIndex(index)}
                          onTouchMove={handleTouchDragMove}
                          onTouchEnd={handleTouchDragEnd}
                          style={{ touchAction: 'none' }}
                          title="Drag to move photo up or down"
                          className="absolute left-2 top-2 flex items-center gap-1 rounded-lg bg-black/80 border border-[#D4AF37]/60 px-2 py-0.5 text-[11px] font-mono font-semibold text-[#F3E5AB] shadow cursor-grab active:cursor-grabbing"
                        >
                          <GripVertical className="w-3.5 h-3.5 text-[#D4AF37]" />
                          {isCover && <Crown className="w-3.5 h-3.5 text-[#D4AF37]" />}
                          <span>
                            #{index + 1} · {pageLabel}
                          </span>
                        </div>

                        {/* Top-Right: Cut / Remove (X) Button */}
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(index)}
                          title="Cut / Remove this photo"
                          aria-label={`Remove photo ${index + 1}`}
                          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-black/75 text-neutral-200 shadow-lg hover:bg-neutral-800 hover:text-white transition-all cursor-pointer z-10"
                        >
                          <X className="w-4 h-4 stroke-[2.2]" />
                        </button>

                        {/* Bottom-Left: Inline Photo Zoom - / + / Full Preview */}
                        <div className="absolute bottom-1.5 left-2 flex items-center gap-0.5 rounded-lg bg-black/80 border border-white/15 px-1 py-0.5">
                          <button
                            type="button"
                            onClick={() => adjustPhotoZoom(photo.id, -0.2)}
                            title="Zoom Out Photo"
                            aria-label="Zoom out photo"
                            className="p-0.5 text-neutral-200 hover:text-[#FFD700] cursor-pointer"
                          >
                            <ZoomOut className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-1 text-[10px] font-mono text-[#F3E5AB] tabular-nums">
                            {Math.round(cardZoom * 100)}%
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustPhotoZoom(photo.id, 0.2)}
                            title="Zoom In Photo"
                            aria-label="Zoom in photo"
                            className="p-0.5 text-neutral-200 hover:text-[#FFD700] cursor-pointer"
                          >
                            <ZoomIn className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLightboxPhotoIndex(index);
                              setLightboxZoom(1);
                            }}
                            title="Open Full Zoom Preview"
                            aria-label="Open full zoom preview"
                            className="p-0.5 pl-1 border-l border-white/20 text-neutral-200 hover:text-[#FFD700] cursor-pointer"
                          >
                            <Maximize2 className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Bottom-Right: Subtle Size Label */}
                        <div className="absolute bottom-1.5 right-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-mono text-emerald-300">
                          {formatByteSize(itemCompressedBytes)}
                        </div>
                      </div>

                      {/* DEDICATED COVER & ROTATION BAR (Right below photo so it never blocks the image!) */}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-900/90 p-1.5 border border-neutral-200/80 dark:border-neutral-800">
                        {!isCover ? (
                          <button
                            type="button"
                            onClick={() => movePhotoToPosition(index, 0)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/60 px-2.5 py-1 text-[11px] font-semibold text-[#996515] dark:text-[#F3E5AB] hover:bg-[#D4AF37] hover:text-black transition-colors cursor-pointer"
                            title="Set this photo as the Album Cover"
                          >
                            <Crown className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>Make Cover</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#D4AF37] px-2.5 py-1 text-[11px] font-bold text-black">
                            <Crown className="w-3.5 h-3.5" />
                            <span>Cover Photo</span>
                          </span>
                        )}

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isRotating}
                            onClick={() => handleRotatePhoto(index, -90)}
                            className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-2 py-1 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:border-[#D4AF37] hover:bg-[#D4AF37] hover:text-black transition-colors cursor-pointer"
                            title="Rotate Photo Left 90°"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isRotating}
                            onClick={() => handleRotatePhoto(index, 90)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/60 bg-white dark:bg-neutral-800 px-2.5 py-1 text-[11px] font-semibold text-neutral-800 dark:text-[#F3E5AB] hover:bg-[#D4AF37] hover:text-black transition-colors cursor-pointer"
                            title="Rotate Photo Right 90°"
                          >
                            <RotateCw className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>Rotate 90°</span>
                          </button>
                        </div>
                      </div>

                      {/* Photo Caption Input */}
                      <div className="mt-2">
                        <input
                          type="text"
                          value={photo.caption}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPhotos((prev) =>
                              prev.map((item, idx) =>
                                idx === index ? { ...item, caption: val } : item
                              )
                            );
                          }}
                          placeholder="Write caption for this page..."
                          className="w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-900 dark:text-neutral-100 focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>

                      {/* Placement Controls: Move Up / Exact 1A-1B Slot Dropdown / Move Down / Cut (X) */}
                      <div className="mt-2 flex items-center justify-between gap-1.5 pt-2 border-t border-neutral-200/70 dark:border-neutral-800">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => movePhotoToPosition(index, index - 1)}
                          title="Move photo up (earlier page)"
                          className="flex items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-700 px-2 py-1 text-xs text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>

                        <div className="flex-1 flex items-center justify-center gap-1 min-w-0">
                          <select
                            value={index}
                            onChange={(e) =>
                              movePhotoToPosition(index, Number(e.target.value))
                            }
                            className="w-full max-w-[140px] rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2 py-1 text-[11px] font-mono font-semibold text-[#996515] dark:text-[#F3E5AB] focus:outline-none cursor-pointer"
                          >
                            {photos.map((_, slotIdx) => (
                              <option
                                key={slotIdx}
                                value={slotIdx}
                                className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
                              >
                                #{slotIdx + 1} ({getAlbumPageCodeLabel(slotIdx)})
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          disabled={index === photos.length - 1}
                          onClick={() => movePhotoToPosition(index, index + 1)}
                          title="Move photo down (later page)"
                          className="flex items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-700 px-2 py-1 text-xs text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(index)}
                          title={`Cut / Remove ${pageLabel}`}
                          aria-label={`Remove ${pageLabel}`}
                          className="flex items-center justify-center rounded-lg border border-neutral-300/80 dark:border-neutral-700 bg-neutral-100/70 dark:bg-neutral-900 px-2 py-1 text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:border-neutral-500 transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    );
                })}

                {/* Quick "+ Add More Photos" Card right inside the Grid */}
                <label className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D4AF37]/45 bg-[#D4AF37]/5 hover:bg-[#D4AF37]/15 p-4 text-center transition-colors cursor-pointer">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#D4AF37]/20 text-[#996515] dark:text-[#D4AF37]">
                    <Plus className="w-6 h-6" />
                  </div>
                  <span className="mt-2.5 text-xs font-semibold text-neutral-900 dark:text-white">
                    + Add More Photos
                  </span>
                  <span className="mt-1 text-[11px] text-neutral-500">
                    Append more photos to your album pages
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoFilesSelected}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            {/* Smart Photo Quality Selector Bar */}
            <div className="pt-2 border-t border-neutral-200/70 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
                <HardDriveDownload className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>
                  Photo Quality Mode (Zero Blur):
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['high', 'balanced', 'ultra'] as CompressionPreset[]).map((presetKey) => {
                  const cfg = COMPRESSION_PRESETS[presetKey];
                  const isSelected = compressionPreset === presetKey;
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() => handlePresetChangeAndRecompress(presetKey)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#D4AF37] bg-[#D4AF37] text-black'
                          : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 hover:border-[#D4AF37]'
                      }`}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
                {combinedSavedPercent > 0 && (
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    -{combinedSavedPercent}% Saved
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* ===================================================================
              MIDDLE SECTION (STEP 2): EVENT / OCCASION, ALBUM TITLE & DATE
             =================================================================== */}
          <div className="space-y-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white/80 dark:bg-[#16161C] p-4 sm:p-5">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                2. Choose Event / Occasion (Displayed on Album Cover &amp; Right-Side Pages)
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Birthday', sampleSub: 'Birthday Celebration' },
                  { label: 'Wedding', sampleSub: 'Royal Wedding Edition' },
                  { label: 'Anniversary', sampleSub: 'Happy Anniversary' },
                  { label: 'Engagement', sampleSub: 'Ring Ceremony & Engagement' },
                  { label: 'Pre-Wedding', sampleSub: 'Pre-Wedding Chronicle' },
                  { label: 'Baby Celebration', sampleSub: 'Little Star Memories' },
                  { label: 'Family & Travel', sampleSub: 'Golden Family Memories' },
                ].map((occ) => {
                  const combined = `${title} ${subtitle}`.toLowerCase();
                  const isActiveOccasion = combined.includes(occ.label.toLowerCase());
                  return (
                    <button
                      key={occ.label}
                      type="button"
                      onClick={() => {
                        if (!title.trim() || title === 'Our Golden Memories') {
                          setTitle(`Royal ${occ.label} Album`);
                        }
                        if (!subtitle.trim() || subtitle === 'Picsine 3D Heirloom Chronicle') {
                          setSubtitle(occ.sampleSub);
                        } else if (!subtitle.toLowerCase().includes(occ.label.toLowerCase())) {
                          const baseName = subtitle.split('·')[0].trim();
                          setSubtitle(baseName ? `${baseName} · ${occ.sampleSub}` : occ.sampleSub);
                        }
                      }}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                        isActiveOccasion
                          ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0A0C] shadow-sm'
                          : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:border-[#D4AF37]'
                      }`}
                    >
                      {occ.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Album Title (Birthday, Wedding, Anniversary, or Any Event)
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Aarav's 1st Birthday / 25th Anniversary / Royal Wedding"
                  className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 py-2.5 text-sm text-neutral-900 dark:text-neutral-100 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Event Date
                </label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 py-2.5 text-sm text-neutral-900 dark:text-neutral-100 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Subtitle / Name &amp; Occasion (Shown on Right-Side Album Pages)
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g., Happy Birthday Rahul · Special Celebration (or Couple / Family Name)"
                className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3.5 py-2.5 text-sm text-neutral-900 dark:text-neutral-100 focus:border-[#D4AF37] focus:outline-none"
              />
              <p className="mt-1.5 text-[11px] font-mono text-[#996515] dark:text-[#D4AF37]">
                Highlighted above QR code: <strong>{qrPreviewIdentity.ownerName}</strong>
                {qrPreviewIdentity.occasionLabel ? ` · ${qrPreviewIdentity.occasionLabel}` : ''}
              </p>
            </div>
          </div>

          {/* ===================================================================
              BOTTOM SECTION (STEP 3): SONG / AUDIO OR VIDEO UPLOAD (100% ORIGINAL AUDIO QUALITY)
             =================================================================== */}
          <div className="rounded-2xl border border-[#D4AF37]/45 bg-white/80 dark:bg-[#16161C] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D4AF37]/20 text-[#996515] dark:text-[#D4AF37]">
                  <Music className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-neutral-100">
                    3. Bottom Section — Add Personal Greeting Audio or Event Clip (Optional)
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Attach your own personal voice wish, royalty-free track, or short celebration clip audio solely for this private album. Users must only upload audio/video they own or hold rights to use.
                  </p>
                </div>
              </div>

              <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                Clear Personal Audio
              </span>
            </div>

            {/* Two Clear Upload Buttons for Personal Audio OR Event Clip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-[#D4AF37]/60 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 px-4 py-3.5 text-xs sm:text-sm font-semibold text-neutral-900 dark:text-[#F3E5AB] transition-colors cursor-pointer">
                <Music className="w-5 h-5 text-[#D4AF37] shrink-0" />
                <span>Upload Personal Audio / Music</span>
                <input
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
                  onChange={handleBottomSongOrVideoSelected}
                  className="hidden"
                />
              </label>

              <label className="flex items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-[#D4AF37]/60 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 px-4 py-3.5 text-xs sm:text-sm font-semibold text-neutral-900 dark:text-[#F3E5AB] transition-colors cursor-pointer">
                <Video className="w-5 h-5 text-[#D4AF37] shrink-0" />
                <span>Upload Event Video Clip Audio</span>
                <input
                  type="file"
                  accept="video/*,.mp4,.mov,.webm"
                  onChange={handleBottomSongOrVideoSelected}
                  className="hidden"
                />
              </label>
            </div>

            {/* Live Audio / Video Preview Card with Built-In Audio Player & Cut (X) Button */}
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/80 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {musicCustomDataUrl ? (
                    customMediaKind === 'video' ? (
                      <Video className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    ) : (
                      <Music className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    )
                  ) : (
                    <VolumeX className="w-4 h-4 text-neutral-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                      {customMusicFileName
                        ? `${customMediaKind === 'video' ? 'Event Clip Audio Attached' : 'Personal Album Audio Attached'}: ${customMusicFileName}`
                        : 'No Audio Attached (Album plays with natural page-flip & ambient effects)'}
                    </p>
                    {musicCustomDataUrl && (
                      <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                        Audio Size: {formatByteSize(audioCompressedBytes)} · 100% Clear Studio Audio
                      </p>
                    )}
                  </div>
                </div>

                {musicCustomDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setMusicCustomDataUrl(null);
                      setCustomMusicFileName('');
                      setCustomMediaKind('none');
                      setExtractedVideoFrameUrl(null);
                      setAudioOriginalBytes(0);
                      setAudioCompressedBytes(0);
                      setAudioSavedPercent(0);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-600 text-white px-2.5 py-1.5 text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer shrink-0"
                    title="Cut / Remove Song or Video"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Remove Song / Video</span>
                  </button>
                )}
              </div>

              {/* Built-In Audio Player so the user can test & verify the song quality right here */}
              {musicCustomDataUrl && (
                <div className="pt-1">
                  <audio
                    controls
                    src={musicCustomDataUrl}
                    className="h-9 w-full rounded-lg"
                  />
                </div>
              )}

              {/* If a Video was uploaded in the bottom section, show the extracted Video Frame & option to add it to album pages */}
              {extractedVideoFrameUrl && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/40 bg-black/40 p-2.5">
                  <div className="flex items-center gap-3">
                    <img
                      src={extractedVideoFrameUrl}
                      alt="Extracted Video Scene"
                      className="h-12 w-20 rounded-lg object-cover border border-[#D4AF37]/50"
                    />
                    <div>
                      <p className="text-xs font-semibold text-neutral-900 dark:text-[#F3E5AB]">
                        HD Frame Captured from Your Video
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        Want to include this video scene as a page inside your 3D photo album?
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddExtractedVideoFrameToPhotos}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[#e3be42] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Video Scene to Top Photos</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-400">
              {errorMsg}
            </div>
          )}
          </div>

          {/* Pinned Bottom Action Footer */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-[#FAF8F5] dark:bg-[#121216]">
            <span className="text-[11px] text-neutral-500 hidden sm:inline">
              {isEditMode
                ? 'Your album QR code link stays the same after saving updates.'
                : 'Draft auto-saved locally until you click Create.'}
            </span>

            <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="rounded-xl border border-neutral-300 dark:border-neutral-700 px-4 py-2.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/50 dark:hover:bg-neutral-800 disabled:opacity-40 transition-colors cursor-pointer"
              >
                {isEditMode ? 'Cancel' : 'Save Draft'}
              </button>
              <button
                type="submit"
                disabled={isSubmitting || isCompressingMedia}
                className="btn-luxury-gold flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 sm:px-6 py-2.5 text-xs font-semibold text-[#0A0A0C] hover:bg-[#e2be42] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {isSubmitting ? (
                  <PicsineFastLoader size="xs" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>
                  {isSubmitting
                    ? isEditMode
                      ? 'Saving Changes...'
                      : 'Saving Album...'
                    : isEditMode
                    ? 'Save Album Changes'
                    : 'Create 3D Album & Generate QR'}
                </span>
              </button>
            </div>
          </div>
        </form>

        {/* Full-Resolution Photo Zoom Lightbox (+ / - / Reset) */}
        {lightboxPhotoIndex !== null && photos[lightboxPhotoIndex] && (
          <div
            onClick={() => setLightboxPhotoIndex(null)}
            className="fixed inset-0 z-[85] flex flex-col items-center justify-center bg-black/95 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="mb-3 flex items-center gap-2 rounded-xl border border-[#D4AF37]/45 bg-[#121216] px-3 py-2"
            >
              <button
                type="button"
                onClick={() => setLightboxZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}
                className="p-1.5 rounded-lg text-neutral-200 hover:bg-[#D4AF37] hover:text-black cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxZoom(1)}
                className="px-2 font-mono text-xs text-[#F3E5AB] cursor-pointer"
                title="Reset Zoom"
              >
                {Math.round(lightboxZoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setLightboxZoom((z) => Math.min(3, Math.round((z + 0.25) * 100) / 100))}
                className="p-1.5 rounded-lg text-neutral-200 hover:bg-[#D4AF37] hover:text-black cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxPhotoIndex(null)}
                className="ml-2 p-1.5 rounded-lg border border-white/20 text-white hover:bg-neutral-800 cursor-pointer"
                title="Close Preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[80dvh] overflow-auto rounded-xl border border-[#D4AF37]/30 bg-black p-2"
            >
              <img
                src={photos[lightboxPhotoIndex].imageUrl}
                alt={photos[lightboxPhotoIndex].caption}
                style={{ transform: `scale(${lightboxZoom})`, transformOrigin: 'center center' }}
                className="max-h-[75dvh] w-auto object-contain transition-transform duration-150"
              />
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
