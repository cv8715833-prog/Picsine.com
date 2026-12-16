// src/types.ts
export interface AlbumPageItem {
  id?: number;
  albumId?: number;
  pageIndex: number;
  imageUrl: string;
  caption: string;
  dateNote?: string | null;
}

export interface AlbumRecord {
  id: number;
  slug: string;
  userUid: string;
  title: string;
  subtitle: string;
  eventDate: string;
  coverImageUrl: string;
  musicTrack: 'royal_symphony' | 'romantic_piano' | 'golden_harp' | 'custom_upload' | string;
  musicCustomDataUrl?: string | null;
  themeStyle: 'royal-gold' | 'obsidian-luxe' | 'ivory-monograph' | string;
  isPublic: boolean;
  viewCount: number;
  createdAt?: string;
  pages: AlbumPageItem[];
}

export const PICSINE_LOGO_URL =
  '/assets/aistudio/picsine-logo_bebbdb54.png';

export const MUSIC_PRESETS: Array<{
  id: string;
  name: string;
  composer: string;
  mood: string;
}> = [
  {
    id: 'royal_symphony',
    name: 'Royal Palace Nocturne',
    composer: 'Picsine Acoustic Ensemble',
    mood: 'Warm Strings & Grand Piano',
  },
  {
    id: 'romantic_piano',
    name: 'Twilight Velvet Sonata',
    composer: 'Elena Vance',
    mood: 'Intimate Felt Piano',
  },
  {
    id: 'golden_harp',
    name: 'Heirloom Harp & Cello',
    composer: 'Julian Thorne',
    mood: 'Ethereal Acoustic Chords',
  },
];
