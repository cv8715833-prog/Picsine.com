// src/db/albums.ts
import { db } from './index.ts';
import { users, albums, albumPages, subscriptions, appSettings } from './schema.ts';
import { eq, desc, asc, and, gt } from 'drizzle-orm';
import { SHOWCASE_DEMO_ALBUMS } from '../data/showcaseAlbums.ts';

export const MASTER_ADMIN_EMAIL = 'cv8715833@gmail.com';
export const MERCHANT_DISPLAY_NAME = 'Picsine';

export function isMasterAdminEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL.toLowerCase();
}

export function getCashfreeServerConfig(): {
  appId: string;
  secretKey: string;
  configured: boolean;
  mode: 'sandbox' | 'production';
  apiBaseUrl: string;
} {
  const appId = (process.env.CASHFREE_APP_ID || process.env.CASHFREE_CLIENT_ID || '').trim();
  const secretKey = (process.env.CASHFREE_SECRET_KEY || process.env.CASHFREE_CLIENT_SECRET || '').trim();
  const explicitEnv = (process.env.CASHFREE_ENV || '').trim().toLowerCase();

  let mode: 'sandbox' | 'production' = 'production';
  if (explicitEnv === 'sandbox' || explicitEnv === 'test') {
    mode = 'sandbox';
  } else if (explicitEnv === 'production' || explicitEnv === 'prod') {
    mode = 'production';
  } else if (appId.startsWith('TEST') || secretKey.startsWith('cfsk_ma_test_')) {
    mode = 'sandbox';
  }

  return {
    appId,
    secretKey,
    configured: Boolean(appId && secretKey),
    mode,
    apiBaseUrl: mode === 'sandbox' ? 'https://sandbox.cashfree.com/pg' : 'https://api.cashfree.com/pg',
  };
}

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

export function getProPlanPriceInr(): number {
  const raw = Number(
    process.env.CASHFREE_PRO_PRICE_INR ||
      process.env.PRO_PLAN_PRICE_INR ||
      139
  );
  if (!Number.isFinite(raw) || raw < 1 || raw > 99999) return 139;
  return Math.round(raw);
}

export function getUltraPremiumPlanPriceInr(): number {
  const raw = Number(
    process.env.CASHFREE_ULTRA_PRICE_INR ||
      process.env.ULTRA_PREMIUM_PRICE_INR ||
      589
  );
  if (!Number.isFinite(raw) || raw < 1 || raw > 99999) return 589;
  return Math.round(raw);
}

export function getSubscriptionPlans(): SubscriptionPlanDTO[] {
  const proPrice = getProPlanPriceInr();
  const ultraPrice = getUltraPremiumPlanPriceInr();
  const savings = Math.max(0, proPrice * 6 - ultraPrice);

  return [
    {
      id: 'pro_30_days',
      name: 'Pro Plan',
      priceInr: proPrice,
      durationDays: 30,
      validityLabel: '30 Days (1 Month)',
      shortLabel: '30 Days',
      monthlyEquivalentInr: proPrice,
      savingsInr: 0,
    },
    {
      id: 'ultra_premium_180_days',
      name: 'Ultra Premium Plan',
      priceInr: ultraPrice,
      durationDays: 180,
      validityLabel: '6 Months (180 Days)',
      shortLabel: '6 Months',
      badge: savings > 0 ? `BEST VALUE · SAVE ₹${savings}` : 'BEST VALUE',
      monthlyEquivalentInr: Math.round(ultraPrice / 6),
      savingsInr: savings,
    },
  ];
}

export function getSubscriptionPlanById(planId: unknown): SubscriptionPlanDTO | null {
  if (typeof planId !== 'string') return null;
  const cleaned = planId.trim() as SubscriptionPlanId;
  return getSubscriptionPlans().find((p) => p.id === cleaned) || null;
}

export interface UserSubscriptionStatus {
  hasAccess: boolean;
  isOwnerAdmin: boolean;
  planType: 'owner_unlimited' | 'pro_30_days' | 'ultra_premium_180_days' | 'free_demo_viewer';
  planLabel: string;
  daysRemaining: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  merchantName: string;
  priceInr: number;
  ultraPriceInr: number;
}

export async function getUserSubscriptionStatus(
  uid: string,
  email?: string | null
): Promise<UserSubscriptionStatus> {
  const priceInr = getProPlanPriceInr();
  const ultraPriceInr = getUltraPremiumPlanPriceInr();
  if (isMasterAdminEmail(email)) {
    return {
      hasAccess: true,
      isOwnerAdmin: true,
      planType: 'owner_unlimited',
      planLabel: 'Owner Unlimited',
      daysRemaining: null,
      startsAt: null,
      expiresAt: null,
      merchantName: MERCHANT_DISPLAY_NAME,
      priceInr,
      ultraPriceInr,
    };
  }

  const now = new Date();
  const activeRows = await db
    .select()
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.userUid, uid),
        eq(subscriptions.status, 'active'),
        gt(subscriptions.expiresAt, now)
      )
    )
    .orderBy(desc(subscriptions.expiresAt))
    .limit(1);

  if (activeRows.length > 0 && activeRows[0].expiresAt) {
    const exp = new Date(activeRows[0].expiresAt);
    const msLeft = Math.max(0, exp.getTime() - now.getTime());
    const daysRemaining = Math.max(1, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
    const isUltra = activeRows[0].planName === 'ultra_premium_180_days';
    return {
      hasAccess: true,
      isOwnerAdmin: false,
      planType: isUltra ? 'ultra_premium_180_days' : 'pro_30_days',
      planLabel: isUltra ? 'Ultra Premium Plan' : 'Pro Plan',
      daysRemaining,
      startsAt: activeRows[0].startsAt ? new Date(activeRows[0].startsAt).toISOString() : null,
      expiresAt: exp.toISOString(),
      merchantName: MERCHANT_DISPLAY_NAME,
      priceInr,
      ultraPriceInr,
    };
  }

  return {
    hasAccess: false,
    isOwnerAdmin: false,
    planType: 'free_demo_viewer',
    planLabel: 'Free Demo Viewer',
    daysRemaining: 0,
    startsAt: null,
    expiresAt: null,
    merchantName: MERCHANT_DISPLAY_NAME,
    priceInr,
    ultraPriceInr,
  };
}

export async function createCashfreeOrderRecord(input: {
  userUid: string;
  userEmail: string;
  planName: SubscriptionPlanId;
  amountPaise: number;
  currency: string;
  orderId: string;
}) {
  const [row] = await db
    .insert(subscriptions)
    .values({
      userUid: input.userUid,
      userEmail: input.userEmail,
      planName: input.planName,
      status: 'created',
      amountPaise: input.amountPaise,
      currency: input.currency,
      razorpayOrderId: input.orderId,
    })
    .returning();
  return row;
}

export async function getSubscriptionOrderByOrderId(orderId: string) {
  const rows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.razorpayOrderId, orderId))
    .limit(1);
  return rows[0] || null;
}

export async function activateCashfreeSubscription(input: {
  orderId: string;
  cfPaymentId: string;
  verificationProof: string;
}) {
  const existing = await getSubscriptionOrderByOrderId(input.orderId);
  if (!existing) {
    throw new Error('Subscription order record not found.');
  }

  // Idempotent protection: if already activated for this order, do not shift dates on repeat verify/webhook calls
  if (existing.status === 'active' && existing.expiresAt) {
    return existing;
  }

  // Derive validity strictly from the server-recorded plan stored at order creation time
  const durationDays = existing.planName === 'ultra_premium_180_days' ? 180 : 30;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

  const [updated] = await db
    .update(subscriptions)
    .set({
      status: 'active',
      razorpayPaymentId: input.cfPaymentId,
      razorpaySignature: input.verificationProof,
      startsAt: now,
      expiresAt,
    })
    .where(eq(subscriptions.razorpayOrderId, input.orderId))
    .returning();

  return updated;
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string, photoUrl?: string) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || null,
        photoUrl: photoUrl || null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName || null,
          photoUrl: photoUrl || null,
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to sync user profile with cloud database.', { cause: error });
  }
}

export async function ensureStarterAlbumsForUser(uid: string) {
  try {
    const existing = await db
      .select()
      .from(albums)
      .where(eq(albums.userUid, uid));

    const hasCoupleDemo = existing.some((a) => a.slug.startsWith('eternal-gaze'));
    const hasPalaceDemo = existing.some((a) => a.slug.startsWith('royal-udaipur'));

    if (hasCoupleDemo && hasPalaceDemo) {
      return existing;
    }

    const createdNow: typeof existing = [];

    if (!hasCoupleDemo) {
      // Create 8-page Romantic Girlfriend-Boyfriend Eye-Contact Demo Album
      const coupleSlug = `eternal-gaze-${uid.slice(0, 6).toLowerCase()}-${Date.now().toString(36)}`;
      const [coupleAlbum] = await db
        .insert(albums)
        .values({
          slug: coupleSlug,
          userUid: uid,
          title: 'Eternal Gaze · Couple Story',
          subtitle: 'Rohan & Ananya · Eye-Contact Love Chronicle',
          eventDate: '2026-12-14',
          coverImageUrl: '/src/assets/images/couple_eye_golden_hour_1797393107465.jpg',
          musicTrack: 'romantic_piano',
          musicCustomDataUrl: null,
          themeStyle: 'royal-gold',
          isPublic: true,
          viewCount: 218,
        })
        .returning();

      await db.insert(albumPages).values([
        {
          albumId: coupleAlbum.id,
          pageIndex: 1,
          imageUrl: '/src/assets/images/couple_eye_golden_hour_1797393107465.jpg',
          caption: 'Golden sunset light and the quiet magic when our eyes first meet on the terrace.',
          dateNote: 'Page 1 · Sunset Gaze',
        },
        {
          albumId: coupleAlbum.id,
          pageIndex: 2,
          imageUrl: '/src/assets/images/couple_eye_candlelight_cafe_1797393106932.jpg',
          caption: 'Holding hands across a warm candlelit cafe table while the whole room fades away.',
          dateNote: 'Page 2 · Coffee & Candlelight',
        },
        {
          albumId: coupleAlbum.id,
          pageIndex: 3,
          imageUrl: '/src/assets/images/couple_eye_rain_umbrella_1797393107109.jpg',
          caption: 'Sharing one clear umbrella in soft evening rain, smiling without saying a word.',
          dateNote: 'Page 3 · Rainy Walk',
        },
        {
          albumId: coupleAlbum.id,
          pageIndex: 4,
          imageUrl: '/src/assets/images/couple_eye_seaside_breeze_1797393108487.jpg',
          caption: 'Ocean breeze at twilight, pausing barefoot by the tide locked in a loving gaze.',
          dateNote: 'Page 4 · Seaside Dusk',
        },
        {
          albumId: coupleAlbum.id,
          pageIndex: 5,
          imageUrl: '/src/assets/images/couple_eye_garden_swing_1797393109412.jpg',
          caption: 'Quiet laughter beneath warm garden fairy lights where every glance tells a story.',
          dateNote: 'Page 5 · Garden Lights',
        },
        {
          albumId: coupleAlbum.id,
          pageIndex: 6,
          imageUrl: '/src/assets/images/couple_eye_dancing_lights_1797393110919.jpg',
          caption: 'Slow dancing under glowing courtyard lanterns with our eyes fixed only on each other.',
          dateNote: 'Page 6 · Midnight Dance',
        },
        {
          albumId: coupleAlbum.id,
          pageIndex: 7,
          imageUrl: '/src/assets/images/album_wedding_couple_1796710967404.jpg',
          caption: 'Stepping together through ten thousand warm lights toward every tomorrow.',
          dateNote: 'Page 7 · Forever Walk',
        },
        {
          albumId: coupleAlbum.id,
          pageIndex: 8,
          imageUrl: '/src/assets/images/album_celebration_dinner_1796710968972.jpg',
          caption: 'An intimate evening toast celebrating two hearts that found home in each other.',
          dateNote: 'Page 8 · Endless Toast',
        },
      ]);
      createdNow.push(coupleAlbum);
    }

    if (hasPalaceDemo) {
      return [...createdNow, ...existing];
    }

    const slug1 = `royal-udaipur-${uid.slice(0, 6).toLowerCase()}-${Date.now().toString(36)}`;
    const [album1] = await db
      .insert(albums)
      .values({
        slug: slug1,
        userUid: uid,
        title: 'The Royal Palace Wedding',
        subtitle: 'Aarav & Meera · Jaipur Heritage Chronicle',
        eventDate: '2026-11-24',
        coverImageUrl: '/src/assets/images/album_wedding_palace_1796710964752.jpg',
        musicTrack: 'royal_symphony',
        musicCustomDataUrl: null,
        themeStyle: 'royal-gold',
        isPublic: true,
        viewCount: 142,
      })
      .returning();

    await db.insert(albumPages).values([
      {
        albumId: album1.id,
        pageIndex: 1,
        imageUrl: '/src/assets/images/album_wedding_palace_1796710964752.jpg',
        caption: 'Golden hour arrival through the carved sandstone courtyards of Rambagh Palace.',
        dateNote: 'Chapter I · The Royal Welcome',
      },
      {
        albumId: album1.id,
        pageIndex: 2,
        imageUrl: '/src/assets/images/album_wedding_rings_1796710968213.jpg',
        caption: 'Hand-forged twenty-two karat heirloom bands resting on raw cotton parchment.',
        dateNote: 'Chapter II · Sacred Vows',
      },
      {
        albumId: album1.id,
        pageIndex: 3,
        imageUrl: '/src/assets/images/album_wedding_couple_1796710967404.jpg',
        caption: 'First walk beneath a canopy of ten thousand warm fairy lights and white roses.',
        dateNote: 'Chapter III · Twilight Promenade',
      },
      {
        albumId: album1.id,
        pageIndex: 4,
        imageUrl: '/src/assets/images/album_celebration_dinner_1796710968972.jpg',
        caption: 'Candlelit banquet under ancient olive trees with family and lifelong friends.',
        dateNote: 'Chapter IV · The Grand Reception',
      },
    ]);

    const slug2 = `twilight-soiree-${uid.slice(0, 6).toLowerCase()}-${(Date.now() + 1).toString(36)}`;
    const [album2] = await db
      .insert(albums)
      .values({
        slug: slug2,
        userUid: uid,
        title: 'Twilight Garden Soirée',
        subtitle: 'Kabir & Tara · Tuscan Olive Grove',
        eventDate: '2026-10-14',
        coverImageUrl: '/src/assets/images/album_wedding_couple_1796710967404.jpg',
        musicTrack: 'romantic_piano',
        musicCustomDataUrl: null,
        themeStyle: 'obsidian-luxe',
        isPublic: true,
        viewCount: 89,
      })
      .returning();

    await db.insert(albumPages).values([
      {
        albumId: album2.id,
        pageIndex: 1,
        imageUrl: '/src/assets/images/album_wedding_couple_1796710967404.jpg',
        caption: 'Evening vows exchanged under cascading floral arches at dusk.',
        dateNote: 'Plate 01 · The Archway',
      },
      {
        albumId: album2.id,
        pageIndex: 2,
        imageUrl: '/src/assets/images/album_celebration_dinner_1796710968972.jpg',
        caption: 'Toasts and crystal glassware reflecting warm taper candles across the long table.',
        dateNote: 'Plate 02 · Evening Toast',
      },
      {
        albumId: album2.id,
        pageIndex: 3,
        imageUrl: '/src/assets/images/album_wedding_rings_1796710968213.jpg',
        caption: 'Timeless tokens of devotion etched in brushed gold.',
        dateNote: 'Plate 03 · Eternal Promise',
      },
    ]);

    return [...createdNow, album1, album2];
  } catch (error) {
    console.error('Database query failed in ensureStarterAlbumsForUser:', error);
    throw new Error('Failed to initialize starter albums.', { cause: error });
  }
}

export async function getUserAlbumsWithPages(uid: string) {
  try {
    const rawUserAlbums = await db
      .select()
      .from(albums)
      .where(eq(albums.userUid, uid))
      .orderBy(desc(albums.createdAt));

    // Exclude legacy auto-seeded demo rows and deduplicate strictly by id & slug
    const seenIds = new Set<number>();
    const seenSlugs = new Set<string>();
    const userCreatedAlbums = rawUserAlbums.filter((a) => {
      const isLegacyDemo =
        a.slug.startsWith('eternal-gaze-') ||
        a.slug.startsWith('noor-e-nazar-') ||
        a.slug.startsWith('ishq-mohabbat-') ||
        a.slug.startsWith('dil-ki-dhadkan-') ||
        a.slug.startsWith('royal-udaipur-') ||
        a.slug.startsWith('twilight-soiree-');
      if (isLegacyDemo) return false;
      if (seenIds.has(a.id) || seenSlugs.has(a.slug)) return false;
      seenIds.add(a.id);
      seenSlugs.add(a.slug);
      return true;
    });

    const enriched = await Promise.all(
      userCreatedAlbums.map(async (album) => {
        const pages = await db
          .select()
          .from(albumPages)
          .where(eq(albumPages.albumId, album.id))
          .orderBy(asc(albumPages.pageIndex));
        return {
          ...album,
          pages,
        };
      })
    );

    return enriched;
  } catch (error) {
    console.error('Database query failed in getUserAlbumsWithPages:', error);
    throw new Error('Failed to load your cloud albums.', { cause: error });
  }
}

export async function getAlbumBySlugPublic(slug: string) {
  try {
    const cleanSlug = (slug || '').trim();
    if (!cleanSlug || cleanSlug.length > 120) {
      return null;
    }

    const found = await db
      .select()
      .from(albums)
      .where(and(eq(albums.slug, cleanSlug), eq(albums.isPublic, true)));

    if (!found.length) {
      // Serve curated 8-page public showcase albums cleanly for QR / WhatsApp preview links
      const showcaseMatch = SHOWCASE_DEMO_ALBUMS.find((a) => a.slug === cleanSlug);
      if (showcaseMatch) {
        return showcaseMatch;
      }
      return null;
    }

    const album = found[0];
    const nextViews = (album.viewCount || 0) + 1;
    await db
      .update(albums)
      .set({ viewCount: nextViews })
      .where(eq(albums.id, album.id));

    const pages = await db
      .select()
      .from(albumPages)
      .where(eq(albumPages.albumId, album.id))
      .orderBy(asc(albumPages.pageIndex));

    return {
      ...album,
      viewCount: nextViews,
      pages,
    };
  } catch (error) {
    console.error('Database query failed in getAlbumBySlugPublic:', error);
    throw new Error('Failed to fetch shared album from studio database.', { cause: error });
  }
}

export interface CreateAlbumInput {
  userUid: string;
  title: string;
  subtitle: string;
  eventDate: string;
  coverImageUrl: string;
  musicTrack: string;
  musicCustomDataUrl?: string | null;
  themeStyle: string;
  pages: Array<{
    imageUrl: string;
    caption: string;
    dateNote?: string;
  }>;
}

export async function createNewAlbum(input: CreateAlbumInput) {
  try {
    const cleanSlugBase =
      input.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 28) || 'picsine-album';
    const slug = `${cleanSlugBase}-${Date.now().toString(36)}`;

    const [created] = await db
      .insert(albums)
      .values({
        slug,
        userUid: input.userUid,
        title: input.title,
        subtitle: input.subtitle,
        eventDate: input.eventDate,
        coverImageUrl: input.coverImageUrl,
        musicTrack: input.musicTrack,
        musicCustomDataUrl: input.musicCustomDataUrl || null,
        themeStyle: input.themeStyle,
        isPublic: true,
        viewCount: 1,
      })
      .returning();

    const pageRecords = input.pages.map((p, idx) => ({
      albumId: created.id,
      pageIndex: idx + 1,
      imageUrl: p.imageUrl,
      caption: p.caption || `Memory Plate ${idx + 1}`,
      dateNote: p.dateNote || `Page ${idx + 1}`,
    }));

    const insertedPages = pageRecords.length
      ? await db.insert(albumPages).values(pageRecords).returning()
      : [];

    return {
      ...created,
      pages: insertedPages,
    };
  } catch (error) {
    console.error('Database query failed in createNewAlbum:', error);
    throw new Error('Failed to save new album to studio database.', { cause: error });
  }
}

export async function addPagesToExistingAlbum(
  userUid: string,
  albumId: number,
  newPages: Array<{ imageUrl: string; caption: string; dateNote?: string }>
) {
  try {
    const found = await db
      .select()
      .from(albums)
      .where(and(eq(albums.id, albumId), eq(albums.userUid, userUid)));

    if (!found.length) {
      throw new Error('Unauthorized: Album not found or does not belong to you.');
    }

    const existingPages = await db
      .select()
      .from(albumPages)
      .where(eq(albumPages.albumId, albumId))
      .orderBy(asc(albumPages.pageIndex));

    const startIndex = existingPages.length + 1;
    const toInsert = newPages.map((p, idx) => ({
      albumId,
      pageIndex: startIndex + idx,
      imageUrl: p.imageUrl,
      caption: p.caption || `Memory Plate ${startIndex + idx}`,
      dateNote: p.dateNote || `Page ${startIndex + idx}`,
    }));

    if (toInsert.length > 0) {
      await db.insert(albumPages).values(toInsert);
    }

    const updatedPages = await db
      .select()
      .from(albumPages)
      .where(eq(albumPages.albumId, albumId))
      .orderBy(asc(albumPages.pageIndex));

    return {
      ...found[0],
      pages: updatedPages,
    };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Unauthorized')) {
      throw error;
    }
    console.error('Database query failed in addPagesToExistingAlbum:', error);
    throw new Error('Failed to append photos to cloud album.', { cause: error });
  }
}

export interface UpdateAlbumInput {
  albumId: number;
  userUid: string;
  userEmail?: string | null;
  title: string;
  subtitle: string;
  eventDate: string;
  coverImageUrl: string;
  musicTrack: string;
  musicCustomDataUrl?: string | null;
  themeStyle: string;
  pages: Array<{
    imageUrl: string;
    caption: string;
    dateNote?: string;
  }>;
}

export async function updateExistingAlbum(input: UpdateAlbumInput) {
  try {
    const found = await db
      .select()
      .from(albums)
      .where(eq(albums.id, input.albumId));

    if (!found.length) {
      // Create under the verified caller's UID (subscription check already enforced by API route)
      return createNewAlbum({
        userUid: input.userUid,
        title: input.title,
        subtitle: input.subtitle,
        eventDate: input.eventDate,
        coverImageUrl: input.coverImageUrl,
        musicTrack: input.musicTrack,
        musicCustomDataUrl: input.musicCustomDataUrl,
        themeStyle: input.themeStyle,
        pages: input.pages,
      });
    }

    if (
      found[0].userUid !== input.userUid &&
      !isMasterAdminEmail(input.userEmail)
    ) {
      throw new Error('Unauthorized: You can only edit albums that you own.');
    }

    const [updatedAlbum] = await db
      .update(albums)
      .set({
        title: input.title,
        subtitle: input.subtitle,
        eventDate: input.eventDate,
        coverImageUrl: input.coverImageUrl,
        musicTrack: input.musicTrack,
        musicCustomDataUrl: input.musicCustomDataUrl || null,
        themeStyle: input.themeStyle,
      })
      .where(eq(albums.id, input.albumId))
      .returning();

    // Replace album pages in exact new order (with any rotated/added/removed photos)
    await db.delete(albumPages).where(eq(albumPages.albumId, input.albumId));

    const pageRecords = input.pages.map((p, idx) => ({
      albumId: input.albumId,
      pageIndex: idx + 1,
      imageUrl: p.imageUrl,
      caption: p.caption || `Memory Plate ${idx + 1}`,
      dateNote: p.dateNote || `Page ${idx + 1}`,
    }));

    const insertedPages = pageRecords.length
      ? await db.insert(albumPages).values(pageRecords).returning()
      : [];

    return {
      ...updatedAlbum,
      pages: insertedPages,
    };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Unauthorized')) {
      throw error;
    }
    console.error('Database query failed in updateExistingAlbum:', error);
    throw new Error('Failed to update album in cloud storage.', { cause: error });
  }
}

export async function deleteExistingAlbum(input: {
  albumId: number;
  userUid: string;
  userEmail?: string | null;
}) {
  try {
    const found = await db
      .select()
      .from(albums)
      .where(eq(albums.id, input.albumId))
      .limit(1);

    if (!found.length) {
      throw new Error('NotFound: Album not found or already deleted.');
    }

    if (
      found[0].userUid !== input.userUid &&
      !isMasterAdminEmail(input.userEmail)
    ) {
      throw new Error('Unauthorized: You can only delete albums that you own.');
    }

    const deletedSlug = found[0].slug;
    // album_pages rows cascade automatically via FK ON DELETE CASCADE
    await db.delete(albums).where(eq(albums.id, input.albumId));

    return {
      deletedId: input.albumId,
      deletedSlug,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith('Unauthorized') || error.message.startsWith('NotFound'))
    ) {
      throw error;
    }
    console.error('Database query failed in deleteExistingAlbum:', error);
    throw new Error('Failed to delete album from cloud storage.', { cause: error });
  }
}

// ============================================================================
// APP SETTINGS HELPERS (Meta Ads Pixel ID stored safely in PostgreSQL)
// ============================================================================
const META_PIXEL_REGEX = /^\d{8,20}$/;

export async function getMetaPixelId(): Promise<string> {
  const envFallback = (process.env.META_PIXEL_ID || '').trim();
  try {
    const rows = await db
      .select({ value: appSettings.value })
      .from(appSettings)
      .where(eq(appSettings.key, 'meta_pixel_id'))
      .limit(1);
    const dbVal = typeof rows[0]?.value === 'string' ? rows[0].value.trim() : '';
    if (dbVal && META_PIXEL_REGEX.test(dbVal)) {
      return dbVal;
    }
  } catch (error) {
    console.warn('Could not read meta_pixel_id from app_settings:', error);
  }
  return META_PIXEL_REGEX.test(envFallback) ? envFallback : '';
}

export async function setMetaPixelId(rawPixelId: string): Promise<string> {
  const cleaned = (rawPixelId || '').trim();
  if (cleaned !== '' && !META_PIXEL_REGEX.test(cleaned)) {
    throw new Error('Invalid Meta Pixel ID. Enter only 8 to 20 numeric digits (or leave empty to disable).');
  }
  await db
    .insert(appSettings)
    .values({
      key: 'meta_pixel_id',
      value: cleaned,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: {
        value: cleaned,
        updatedAt: new Date(),
      },
    });
  return cleaned;
}

// ============================================================================
// MASTER ADMIN CONTROL PANEL QUERIES (Exclusively for cv8715833@gmail.com)
// ============================================================================

export async function getAdminSystemOverview() {
  try {
    // Ensure the admin record itself is always present in the users table
    await getOrCreateUser('admin-cv8715833', MASTER_ADMIN_EMAIL, 'Master Admin (cv8715833)', '');

    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
    const allAlbums = await db.select().from(albums).orderBy(desc(albums.createdAt));
    const allPages = await db.select().from(albumPages);
    const allSubs = await db
      .select()
      .from(subscriptions)
      .orderBy(desc(subscriptions.createdAt));

    // Calculate real compressed storage byte footprint of stored WebP images, compressed mono audio, and metadata
    let usedBytes = 0;
    for (const u of allUsers) {
      usedBytes += (u.email?.length || 0) + (u.displayName?.length || 0) + 128;
    }
    for (const a of allAlbums) {
      const coverBytes =
        (a.coverImageUrl?.length || 0) > 500
          ? Math.round((a.coverImageUrl?.length || 0) * 0.75)
          : 38 * 1024;
      const audioBytes = a.musicCustomDataUrl
        ? Math.round(a.musicCustomDataUrl.length * 0.75)
        : 0;
      usedBytes += (a.title?.length || 0) + coverBytes + audioBytes + 512;
    }
    for (const p of allPages) {
      const imgLen = p.imageUrl?.length || 0;
      usedBytes += imgLen > 500 ? Math.round(imgLen * 0.75) : 42 * 1024;
    }

    // Minimal PostgreSQL table & index header overhead (~0.42 MB)
    const basePostgresOverheadBytes = Math.round(0.42 * 1024 * 1024);
    const totalUsedBytes = usedBytes + basePostgresOverheadBytes;
    const totalQuotaBytes = 10 * 1024 * 1024 * 1024; // 10 GB Cloud SQL Developer Edition Storage Quota
    const freeBytes = Math.max(0, totalQuotaBytes - totalUsedBytes);

    const now = new Date();
    const activeSubByUid = new Map<string, typeof allSubs[number]>();
    let totalActiveProUsers = 0;
    let totalRevenueInr = 0;

    for (const sub of allSubs) {
      if (sub.status === 'active') {
        totalRevenueInr += Math.round((sub.amountPaise || 0) / 100);
        if (sub.expiresAt && new Date(sub.expiresAt) > now && !activeSubByUid.has(sub.userUid)) {
          activeSubByUid.set(sub.userUid, sub);
          totalActiveProUsers++;
        }
      }
    }

    const enrichedUsers = allUsers.map((u) => {
      const userAlbums = allAlbums.filter((a) => a.userUid === u.uid);
      const userAlbumIds = new Set(userAlbums.map((a) => a.id));
      const userPhotosCount = allPages.filter((p) => userAlbumIds.has(p.albumId)).length;
      const isAdmin = isMasterAdminEmail(u.email);
      const activeSub = activeSubByUid.get(u.uid);
      const proDaysRemaining =
        activeSub && activeSub.expiresAt
          ? Math.max(
              1,
              Math.ceil(
                (new Date(activeSub.expiresAt).getTime() - now.getTime()) /
                  (1000 * 60 * 60 * 24)
              )
            )
          : 0;

      return {
        id: u.id,
        uid: u.uid,
        email: u.email,
        displayName: u.displayName || u.email.split('@')[0],
        photoUrl: u.photoUrl,
        isAdmin,
        proStatus: isAdmin
          ? 'owner_unlimited'
          : activeSub
          ? activeSub.planName === 'ultra_premium_180_days'
            ? 'ultra_premium_180_days'
            : 'pro_30_days'
          : 'free_demo',
        proDaysRemaining,
        proExpiresAt: activeSub?.expiresAt || null,
        albumCount: userAlbums.length,
        photoCount: userPhotosCount,
        createdAt: u.createdAt,
      };
    });

    const cfConfig = getCashfreeServerConfig();
    const metaPixelId = await getMetaPixelId();

    return {
      adminEmail: MASTER_ADMIN_EMAIL,
      merchantName: MERCHANT_DISPLAY_NAME,
      cashfreeConfigured: cfConfig.configured,
      cashfreeMode: cfConfig.mode,
      metaPixelId,
      proPriceInr: getProPlanPriceInr(),
      ultraPriceInr: getUltraPremiumPlanPriceInr(),
      totalActiveProUsers,
      totalRevenueInr,
      users: enrichedUsers,
      storage: {
        totalQuotaBytes,
        usedBytes: totalUsedBytes,
        freeBytes,
        usedMB: Number((totalUsedBytes / (1024 * 1024)).toFixed(2)),
        freeMB: Number((freeBytes / (1024 * 1024)).toFixed(2)),
        totalGB: 10,
        freeGB: Number((freeBytes / (1024 * 1024 * 1024)).toFixed(2)),
        percentUsed: Number(((totalUsedBytes / totalQuotaBytes) * 100).toFixed(2)),
        totalUsers: allUsers.length,
        totalAlbums: allAlbums.length,
        totalPhotos: allPages.length,
      },
    };
  } catch (error) {
    console.error('Database query failed in getAdminSystemOverview:', error);
    throw new Error('Failed to load admin system overview.', { cause: error });
  }
}

export async function deleteUserByAdmin(targetUid: string) {
  try {
    const targetUser = await db.select().from(users).where(eq(users.uid, targetUid));
    if (
      targetUser.length > 0 &&
      targetUser[0].email.toLowerCase() === MASTER_ADMIN_EMAIL.toLowerCase()
    ) {
      throw new Error('Cannot delete the Master Admin account (cv8715833@gmail.com).');
    }

    // Delete all albums belonging to this user (album_pages cascade automatically)
    await db.delete(albums).where(eq(albums.userUid, targetUid));
    // Delete the user record from Cloud SQL
    await db.delete(users).where(eq(users.uid, targetUid));

    return { deletedUid: targetUid };
  } catch (error) {
    console.error('Database query failed in deleteUserByAdmin:', error);
    throw new Error('Failed to delete user from Cloud SQL.', { cause: error });
  }
}
