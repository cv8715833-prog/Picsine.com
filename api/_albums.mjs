import { db } from './_db.mjs';
import { users, albums, albumPages, subscriptions, appSettings } from './_schema.mjs';
import { eq, desc, asc, and, gt } from 'drizzle-orm';
import { SHOWCASE_DEMO_ALBUMS } from './_showcase.mjs';

export const MASTER_ADMIN_EMAIL = 'cv8715833@gmail.com';
export const MERCHANT_DISPLAY_NAME = 'Picsine';

export function isMasterAdminEmail(email) {
  return (email || '').trim().toLowerCase() === MASTER_ADMIN_EMAIL.toLowerCase();
}

export function getCashfreeServerConfig() {
  const appId = (process.env.CASHFREE_APP_ID || process.env.CASHFREE_CLIENT_ID || '').trim();
  const secretKey = (process.env.CASHFREE_SECRET_KEY || process.env.CASHFREE_CLIENT_SECRET || '').trim();
  const explicitEnv = (process.env.CASHFREE_ENV || '').trim().toLowerCase();

  let mode = 'production';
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

export function getProPlanPriceInr() {
  const raw = Number(
    process.env.CASHFREE_PRO_PRICE_INR ||
      process.env.PRO_PLAN_PRICE_INR ||
      139
  );
  if (!Number.isFinite(raw) || raw < 1 || raw > 99999) return 139;
  return Math.round(raw);
}

export function getUltraPremiumPlanPriceInr() {
  const raw = Number(
    process.env.CASHFREE_ULTRA_PRICE_INR ||
      process.env.ULTRA_PREMIUM_PRICE_INR ||
      589
  );
  if (!Number.isFinite(raw) || raw < 1 || raw > 99999) return 589;
  return Math.round(raw);
}

export function getSubscriptionPlans() {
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

export function getSubscriptionPlanById(planId) {
  if (typeof planId !== 'string') return null;
  const cleaned = planId.trim();
  return getSubscriptionPlans().find((p) => p.id === cleaned) || null;
}

export async function getUserSubscriptionStatus(uid, email) {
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

export async function createCashfreeOrderRecord(input) {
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

export async function getSubscriptionOrderByOrderId(orderId) {
  const rows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.razorpayOrderId, orderId))
    .limit(1);
  return rows[0] || null;
}

export async function activateCashfreeSubscription(input) {
  const existing = await getSubscriptionOrderByOrderId(input.orderId);
  if (!existing) {
    throw new Error('Subscription order record not found.');
  }

  if (existing.status === 'active' && existing.expiresAt) {
    return existing;
  }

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

export async function getOrCreateUser(uid, email, displayName, photoUrl) {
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

export async function getUserAlbumsWithPages(uid) {
  try {
    const rawUserAlbums = await db
      .select()
      .from(albums)
      .where(eq(albums.userUid, uid))
      .orderBy(desc(albums.createdAt));

    const seenIds = new Set();
    const seenSlugs = new Set();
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
        return { ...album, pages };
      })
    );

    return enriched;
  } catch (error) {
    console.error('Database query failed in getUserAlbumsWithPages:', error);
    throw new Error('Failed to load your cloud albums.', { cause: error });
  }
}

export async function getAlbumBySlugPublic(slug) {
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
      const showcaseMatch = SHOWCASE_DEMO_ALBUMS.find((a) => a.slug === cleanSlug);
      return showcaseMatch || null;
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

    return { ...album, viewCount: nextViews, pages };
  } catch (error) {
    console.error('Database query failed in getAlbumBySlugPublic:', error);
    throw new Error('Failed to fetch shared album from studio database.', { cause: error });
  }
}

export async function createNewAlbum(input) {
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

    return { ...created, pages: insertedPages };
  } catch (error) {
    console.error('Database query failed in createNewAlbum:', error);
    throw new Error('Failed to save new album to studio database.', { cause: error });
  }
}

export async function addPagesToExistingAlbum(userUid, albumId, newPages) {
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

    if (existingPages.length + newPages.length > 30) {
      throw new Error('PHOTO_LIMIT_REACHED: Each album can contain a maximum of 30 photos.');
    }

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

    return { ...found[0], pages: updatedPages };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Unauthorized')) {
      throw error;
    }
    console.error('Database query failed in addPagesToExistingAlbum:', error);
    throw new Error('Failed to append photos to cloud album.', { cause: error });
  }
}

export async function updateExistingAlbum(input) {
  try {
    const found = await db
      .select()
      .from(albums)
      .where(eq(albums.id, input.albumId));

    if (!found.length) {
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

    return { ...updatedAlbum, pages: insertedPages };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Unauthorized')) {
      throw error;
    }
    console.error('Database query failed in updateExistingAlbum:', error);
    throw new Error('Failed to update album in cloud storage.', { cause: error });
  }
}

export async function deleteExistingAlbum(input) {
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

const META_PIXEL_REGEX = /^\d{8,20}$/;

export async function getMetaPixelId() {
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

export async function setMetaPixelId(rawPixelId) {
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

export async function getAdminSystemOverview() {
  try {
    await getOrCreateUser('admin-cv8715833', MASTER_ADMIN_EMAIL, 'Master Admin (cv8715833)', '');

    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
    const allAlbums = await db.select().from(albums).orderBy(desc(albums.createdAt));
    const allPages = await db.select().from(albumPages);
    const allSubs = await db
      .select()
      .from(subscriptions)
      .orderBy(desc(subscriptions.createdAt));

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

    const basePostgresOverheadBytes = Math.round(0.42 * 1024 * 1024);
    const totalUsedBytes = usedBytes + basePostgresOverheadBytes;
    const totalQuotaBytes = 10 * 1024 * 1024 * 1024;
    const freeBytes = Math.max(0, totalQuotaBytes - totalUsedBytes);

    const now = new Date();
    const activeSubByUid = new Map();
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

export async function deleteUserByAdmin(targetUid) {
  try {
    const targetUser = await db.select().from(users).where(eq(users.uid, targetUid));
    if (
      targetUser.length > 0 &&
      targetUser[0].email.toLowerCase() === MASTER_ADMIN_EMAIL.toLowerCase()
    ) {
      throw new Error('Cannot delete the Master Admin account (cv8715833@gmail.com).');
    }

    await db.delete(albums).where(eq(albums.userUid, targetUid));
    await db.delete(users).where(eq(users.uid, targetUid));

    return { deletedUid: targetUid };
  } catch (error) {
    console.error('Database query failed in deleteUserByAdmin:', error);
    throw new Error('Failed to delete user from Cloud SQL.', { cause: error });
  }
}
