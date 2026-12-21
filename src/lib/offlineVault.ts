// src/lib/offlineVault.ts
// IndexedDB Offline Vault for Picsine:
// 1. User-isolated offline album cache (each user only sees their own created albums)
// 2. Auto-saved unfinished album creation drafts (so if a logged-in user closes or cuts the upload modal, they resume right where they left off)

import { AlbumRecord } from '../types.ts';

const DB_NAME = 'picsine_offline_vault_v2';
const STORE_NAME = 'albums';
const DRAFT_STORE_NAME = 'album_drafts';

export interface UploadedMediaDraftItem {
  id: string;
  imageUrl: string;
  caption: string;
  dateNote: string;
  mediaType?: 'image' | 'video';
  originalBytes?: number;
  compressedBytes?: number;
  savedPercent?: number;
  formatLabel?: string;
}

export interface AlbumCreationDraft {
  userKey: string;
  title: string;
  subtitle: string;
  eventDate: string;
  musicCustomDataUrl: string | null;
  customMusicFileName: string;
  customMediaKind?: 'audio' | 'video' | 'none';
  audioOriginalBytes?: number;
  audioCompressedBytes?: number;
  audioSavedPercent?: number;
  compressionPreset?: 'ultra' | 'balanced' | 'high';
  photos: UploadedMediaDraftItem[];
  updatedAt: number;
}

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slug' });
      }
      if (!db.objectStoreNames.contains(DRAFT_STORE_NAME)) {
        db.createObjectStore(DRAFT_STORE_NAME, { keyPath: 'userKey' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveAlbumsToOfflineVault(albums: AlbumRecord[]): Promise<void> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (const album of albums) {
      store.put(album);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Could not write to IndexedDB offline vault:', err);
  }
}

export async function saveSingleAlbumToOfflineVault(album: AlbumRecord): Promise<void> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(album);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Could not save album to IndexedDB offline vault:', err);
  }
}

export async function getOfflineVaultAlbumsForUser(userUid: string): Promise<AlbumRecord[]> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    const all = await new Promise<AlbumRecord[]>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    // Strict isolation: only return unique albums belonging to this specific logged-in user
    // and exclude old auto-seeded starter demo slugs
    const seenIds = new Set<number>();
    const seenSlugs = new Set<string>();
    return all.filter((a) => {
      if (a.userUid !== userUid) return false;
      if (
        a.slug.startsWith('eternal-gaze-') ||
        a.slug.startsWith('noor-e-nazar-') ||
        a.slug.startsWith('ishq-mohabbat-') ||
        a.slug.startsWith('dil-ki-dhadkan-') ||
        a.slug.startsWith('royal-udaipur-') ||
        a.slug.startsWith('twilight-soiree-')
      ) {
        return false;
      }
      if (seenIds.has(a.id) || seenSlugs.has(a.slug)) return false;
      seenIds.add(a.id);
      seenSlugs.add(a.slug);
      return true;
    });
  } catch {
    return [];
  }
}

export async function deleteAlbumFromOfflineVault(slug: string): Promise<void> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(slug);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function getOfflineAlbumBySlug(slug: string): Promise<AlbumRecord | null> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(slug);
    return await new Promise<AlbumRecord | null>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

// ============================================================================
// UNFINISHED ALBUM DRAFT AUTO-SAVE & AUTO-RESUME (IndexedDB)
// ============================================================================

export async function saveAlbumCreationDraft(draft: AlbumCreationDraft): Promise<void> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(DRAFT_STORE_NAME, 'readwrite');
    tx.objectStore(DRAFT_STORE_NAME).put(draft);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Could not save album draft:', err);
  }
}

export async function getAlbumCreationDraft(
  userKey: string
): Promise<AlbumCreationDraft | null> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(DRAFT_STORE_NAME, 'readonly');
    const store = tx.objectStore(DRAFT_STORE_NAME);
    const req = store.get(userKey);
    return await new Promise<AlbumCreationDraft | null>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearAlbumCreationDraft(userKey: string): Promise<void> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(DRAFT_STORE_NAME, 'readwrite');
    tx.objectStore(DRAFT_STORE_NAME).delete(userKey);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
