import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as dotenv from 'dotenv';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  MASTER_ADMIN_EMAIL,
  RAZORPAY_MERCHANT_NAME,
  isMasterAdminEmail,
  getProPlanPriceInr,
  getUserSubscriptionStatus,
  createRazorpayOrderRecord,
  getSubscriptionOrderByOrderId,
  activateRazorpaySubscription,
  getOrCreateUser,
  getUserAlbumsWithPages,
  getAlbumBySlugPublic,
  createNewAlbum,
  updateExistingAlbum,
  addPagesToExistingAlbum,
  getAdminSystemOverview,
  deleteUserByAdmin,
} from './src/db/albums.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Security headers across all responses
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=()');
    next();
  });

  // Support base64 HD photo & full studio-quality audio payloads up to 80MB
  app.use(express.json({ limit: '80mb' }));

  const isSafeImageUrl = (url: unknown): url is string => {
    if (typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (!trimmed) return false;
    return (
      trimmed.startsWith('/src/assets/') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      /^data:image\/(webp|jpeg|jpg|png|gif);base64,/i.test(trimmed)
    );
  };

  const isSafeAudioUrl = (url: unknown): boolean => {
    if (url === null || url === undefined || url === '') return true;
    if (typeof url !== 'string') return false;
    const trimmed = url.trim();
    return (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      /^data:audio\/[a-z0-9.+-]+(;codecs=[a-z0-9.,_-]+)?;base64,/i.test(trimmed) ||
      /^data:video\/(mp4|webm)(;codecs=[a-z0-9.,_-]+)?;base64,/i.test(trimmed)
    );
  };

  const validateAlbumPages = (
    pages: unknown
  ): Array<{ imageUrl: string; caption: string; dateNote?: string }> | null => {
    if (!Array.isArray(pages) || pages.length === 0 || pages.length > 80) {
      return null;
    }
    const clean: Array<{ imageUrl: string; caption: string; dateNote?: string }> = [];
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i] as Record<string, unknown>;
      if (!p || !isSafeImageUrl(p.imageUrl)) {
        return null;
      }
      clean.push({
        imageUrl: p.imageUrl.trim(),
        caption: typeof p.caption === 'string' ? p.caption.trim().slice(0, 400) : `Memory Plate ${i + 1}`,
        dateNote: typeof p.dateNote === 'string' ? p.dateNote.trim().slice(0, 80) : `Page ${i + 1}`,
      });
    }
    return clean;
  };

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Strict server-side Pro Plan / Owner exemption guard (NEVER trust client state alone)
  const requireProOrOwner = async (
    req: AuthRequest,
    res: express.Response,
    next: express.NextFunction
  ) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || '';
      const subStatus = await getUserSubscriptionStatus(uid, email);
      if (!subStatus.hasAccess) {
        return res.status(403).json({
          error:
            '30-Day Picsine Ultra Plan subscription required to create or edit 3D albums. Demo albums remain free to watch.',
          code: 'SUBSCRIPTION_REQUIRED',
          subscription: subStatus,
        });
      }
      next();
    } catch (error: any) {
      console.error('Error checking subscription access:', error);
      res.status(500).json({ error: 'Unable to verify subscription status.' });
    }
  };

  // Sync user, subscription status, and fetch strictly their own permanent cloud albums
  app.get('/api/albums', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || 'member@picsine.app';
      const name = req.user!.name || email.split('@')[0];
      const picture = req.user!.picture || '';

      await getOrCreateUser(uid, email, name, picture);
      const [userAlbums, subscription] = await Promise.all([
        getUserAlbumsWithPages(uid),
        getUserSubscriptionStatus(uid, email),
      ]);
      res.json({
        albums: userAlbums,
        isAdmin: isMasterAdminEmail(email),
        subscription,
      });
    } catch (error: any) {
      console.error('Error in GET /api/albums:', error);
      res.status(500).json({ error: error.message || 'Failed to load albums from cloud vault.' });
    }
  });

  // Public storefront pricing & gateway readiness (non-sensitive config only)
  app.get('/api/subscription/public-plan', (_req, res) => {
    res.json({
      razorpayConfigured: Boolean(
        process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
      ),
      merchantName: RAZORPAY_MERCHANT_NAME,
      priceInr: getProPlanPriceInr(),
    });
  });

  // Fetch authenticated user's 30-day Pro Plan & Razorpay gateway readiness
  app.get('/api/subscription/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || 'member@picsine.app';
      const name = req.user!.name || email.split('@')[0];
      const picture = req.user!.picture || '';

      await getOrCreateUser(uid, email, name, picture);
      const subscription = await getUserSubscriptionStatus(uid, email);

      res.json({
        subscription,
        razorpayConfigured: Boolean(
          process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
        ),
        merchantName: RAZORPAY_MERCHANT_NAME,
        priceInr: getProPlanPriceInr(),
      });
    } catch (error: any) {
      console.error('Error in GET /api/subscription/status:', error);
      res.status(500).json({ error: 'Failed to check subscription status.' });
    }
  });

  // Create a genuine Razorpay Order for the 30-Day Pro Plan ("Digital vault by chandan sir")
  app.post('/api/razorpay/create-order', requireAuth, async (req: AuthRequest, res) => {
    try {
      const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
      const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
      if (!keyId || !keySecret) {
        return res.status(503).json({
          error:
            'Razorpay gateway keys are not configured yet. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings -> Secrets.',
          code: 'RAZORPAY_NOT_CONFIGURED',
        });
      }

      const uid = req.user!.uid;
      const email = req.user!.email || 'member@picsine.app';
      const name = req.user!.name || email.split('@')[0];
      const picture = req.user!.picture || '';
      await getOrCreateUser(uid, email, name, picture);

      const priceInr = getProPlanPriceInr();
      const amountPaise = priceInr * 100;
      const receipt = `pcs_${Date.now().toString(36)}_${uid.slice(0, 6)}`;

      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt,
          notes: {
            plan: 'pro_30_days',
            userUid: uid,
            userEmail: email,
            merchantDisplayName: RAZORPAY_MERCHANT_NAME,
          },
        }),
      });

      const rzpData = await rzpRes.json().catch(() => ({}));
      if (!rzpRes.ok || !rzpData?.id) {
        console.error('Razorpay order creation failed:', rzpData);
        return res.status(502).json({
          error:
            rzpData?.error?.description ||
            'Could not initiate Razorpay order. Please check your Razorpay Key ID & Secret.',
        });
      }

      await createRazorpayOrderRecord({
        userUid: uid,
        userEmail: email,
        amountPaise,
        currency: 'INR',
        razorpayOrderId: rzpData.id,
      });

      res.json({
        orderId: rzpData.id,
        amountPaise,
        currency: 'INR',
        priceInr,
        keyId,
        merchantName: RAZORPAY_MERCHANT_NAME,
        userEmail: email,
        userName: name,
      });
    } catch (error: any) {
      console.error('Error in POST /api/razorpay/create-order:', error);
      res.status(500).json({ error: error.message || 'Failed to create Razorpay order.' });
    }
  });

  // Cryptographically verify Razorpay payment signature (HMAC-SHA256) + order ownership + activate 30 days
  app.post('/api/razorpay/verify-payment', requireAuth, async (req: AuthRequest, res) => {
    try {
      const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
      const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
      if (!keyId || !keySecret) {
        return res.status(503).json({
          error: 'Razorpay secret key is not configured on the server.',
        });
      }

      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
      if (
        typeof razorpay_order_id !== 'string' ||
        typeof razorpay_payment_id !== 'string' ||
        typeof razorpay_signature !== 'string' ||
        !razorpay_order_id.trim() ||
        !razorpay_payment_id.trim() ||
        !razorpay_signature.trim()
      ) {
        return res.status(400).json({ error: 'Invalid Razorpay payment verification payload.' });
      }

      const uid = req.user!.uid;
      const email = req.user!.email || 'member@picsine.app';
      const existingOrder = await getSubscriptionOrderByOrderId(razorpay_order_id.trim());
      if (!existingOrder || existingOrder.userUid !== uid) {
        return res.status(403).json({
          error: 'Order verification failed: order does not belong to this signed-in account.',
        });
      }

      // Constant-time HMAC-SHA256 signature verification
      const expectedSig = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpay_order_id.trim()}|${razorpay_payment_id.trim()}`)
        .digest('hex');

      const sigBuf = Buffer.from(razorpay_signature.trim(), 'hex');
      const expectedBuf = Buffer.from(expectedSig, 'hex');
      if (
        sigBuf.length === 0 ||
        sigBuf.length !== expectedBuf.length ||
        !crypto.timingSafeEqual(sigBuf, expectedBuf)
      ) {
        return res.status(400).json({ error: 'Payment signature mismatch. Access not granted.' });
      }

      // Cross-verify live payment status with Razorpay API when possible
      try {
        const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const payRes = await fetch(
          `https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id.trim())}`,
          {
            headers: { Authorization: `Basic ${authHeader}` },
          }
        );
        if (payRes.ok) {
          const payData = await payRes.json();
          if (
            payData.order_id !== razorpay_order_id.trim() ||
            Number(payData.amount) !== existingOrder.amountPaise ||
            (payData.status !== 'captured' && payData.status !== 'authorized')
          ) {
            return res.status(400).json({
              error: 'Razorpay payment status or amount verification did not pass.',
            });
          }
        }
      } catch {
        // Signature already cryptographically verified with server secret
      }

      await activateRazorpaySubscription({
        razorpayOrderId: razorpay_order_id.trim(),
        razorpayPaymentId: razorpay_payment_id.trim(),
        razorpaySignature: razorpay_signature.trim(),
      });

      const subscription = await getUserSubscriptionStatus(uid, email);
      res.json({ verified: true, subscription });
    } catch (error: any) {
      console.error('Error in POST /api/razorpay/verify-payment:', error);
      res.status(500).json({ error: error.message || 'Payment verification failed.' });
    }
  });

  // Publicly view a shared or demo album by QR / WhatsApp slug (Always free to watch!)
  app.get('/api/albums/shared/:slug', async (req, res) => {
    try {
      const album = await getAlbumBySlugPublic(req.params.slug);
      if (!album) {
        return res.status(404).json({ error: 'Shared album not found.' });
      }
      res.json({ album });
    } catch (error: any) {
      console.error('Error in GET /api/albums/shared/:slug:', error);
      res.status(500).json({ error: error.message || 'Failed to load shared album.' });
    }
  });

  // Create a new 3D photo album — STRICTLY protected by Firebase Auth + Active 30-Day Pro Plan (or Master Owner)
  app.post('/api/albums', requireAuth, requireProOrOwner, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || 'member@picsine.app';
      const name = req.user!.name || email.split('@')[0];
      const picture = req.user!.picture || '';

      await getOrCreateUser(uid, email, name, picture);

      const {
        title,
        subtitle,
        eventDate,
        coverImageUrl,
        musicTrack,
        musicCustomDataUrl,
        themeStyle,
        pages,
      } = req.body;

      const cleanPages = validateAlbumPages(pages);
      if (!title || typeof title !== 'string' || !cleanPages) {
        return res.status(400).json({
          error: 'Valid album title and safe photo plates (1-80) are required.',
        });
      }
      if (!isSafeAudioUrl(musicCustomDataUrl)) {
        return res.status(400).json({ error: 'Unsupported audio media format.' });
      }
      const safeCover = isSafeImageUrl(coverImageUrl) ? coverImageUrl.trim() : cleanPages[0].imageUrl;

      const created = await createNewAlbum({
        userUid: uid,
        title: title.trim().slice(0, 160),
        subtitle: String(subtitle || 'Curated 3D Memory Book').trim().slice(0, 240),
        eventDate: String(eventDate || new Date().toISOString().slice(0, 10)).slice(0, 32),
        coverImageUrl: safeCover,
        musicTrack: String(musicTrack || 'none').slice(0, 100),
        musicCustomDataUrl: typeof musicCustomDataUrl === 'string' ? musicCustomDataUrl.trim() : null,
        themeStyle: String(themeStyle || 'royal-gold').slice(0, 40),
        pages: cleanPages,
      });

      res.status(201).json({ album: created });
    } catch (error: any) {
      console.error('Error in POST /api/albums:', error);
      res.status(500).json({ error: error.message || 'Failed to create cloud album.' });
    }
  });

  // Update / Edit an existing 3D photo album — STRICTLY protected by Auth + Pro/Owner + Album Ownership
  app.put('/api/albums/:id', requireAuth, requireProOrOwner, async (req: AuthRequest, res) => {
    try {
      const albumId = Number(req.params.id);
      const uid = req.user!.uid;
      const email = req.user!.email || '';

      const {
        title,
        subtitle,
        eventDate,
        coverImageUrl,
        musicTrack,
        musicCustomDataUrl,
        themeStyle,
        pages,
      } = req.body;

      const cleanPages = validateAlbumPages(pages);
      if (!Number.isInteger(albumId) || albumId <= 0 || !title || typeof title !== 'string' || !cleanPages) {
        return res.status(400).json({
          error: 'Valid album ID, title, and safe photo plates (1-80) are required.',
        });
      }
      if (!isSafeAudioUrl(musicCustomDataUrl)) {
        return res.status(400).json({ error: 'Unsupported audio media format.' });
      }
      const safeCover = isSafeImageUrl(coverImageUrl) ? coverImageUrl.trim() : cleanPages[0].imageUrl;

      const updated = await updateExistingAlbum({
        albumId,
        userUid: uid,
        userEmail: email,
        title: title.trim().slice(0, 160),
        subtitle: String(subtitle || 'Curated 3D Memory Book').trim().slice(0, 240),
        eventDate: String(eventDate || new Date().toISOString().slice(0, 10)).slice(0, 32),
        coverImageUrl: safeCover,
        musicTrack: String(musicTrack || 'none').slice(0, 100),
        musicCustomDataUrl: typeof musicCustomDataUrl === 'string' ? musicCustomDataUrl.trim() : null,
        themeStyle: String(themeStyle || 'royal-gold').slice(0, 40),
        pages: cleanPages,
      });

      res.json({ album: updated });
    } catch (error: any) {
      console.error('Error in PUT /api/albums/:id:', error);
      const status = error?.message?.startsWith('Unauthorized') ? 403 : 500;
      res.status(status).json({ error: error.message || 'Failed to update album.' });
    }
  });

  // Append photos to an existing album — STRICTLY protected by Auth + Pro/Owner + Ownership
  app.post('/api/albums/:id/pages', requireAuth, requireProOrOwner, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const albumId = Number(req.params.id);
      const { pages } = req.body;

      const cleanPages = validateAlbumPages(pages);
      if (!Number.isInteger(albumId) || albumId <= 0 || !cleanPages) {
        return res.status(400).json({ error: 'Valid album ID and safe photo plates are required.' });
      }

      const updated = await addPagesToExistingAlbum(uid, albumId, cleanPages);
      res.json({ album: updated });
    } catch (error: any) {
      console.error('Error in POST /api/albums/:id/pages:', error);
      const status = error?.message?.startsWith('Unauthorized') ? 403 : 500;
      res.status(status).json({ error: error.message || 'Failed to add photos to album.' });
    }
  });

  // ============================================================================
  // HIDDEN MASTER ADMIN ROUTES (Strictly verified via Firebase Token for Owner only)
  // ============================================================================
  const verifyMasterAdmin = (req: AuthRequest, res: express.Response): boolean => {
    const tokenEmail = req.user?.email?.toLowerCase();
    const isVerified = req.user?.email_verified !== false;
    if (isVerified && tokenEmail === MASTER_ADMIN_EMAIL.toLowerCase()) {
      return true;
    }
    res.status(403).json({
      error: 'Access denied.',
    });
    return false;
  };

  app.get('/api/admin/overview', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!verifyMasterAdmin(req, res)) return;
      const overview = await getAdminSystemOverview();
      res.json(overview);
    } catch (error: any) {
      console.error('Error in GET /api/admin/overview:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch admin overview.' });
    }
  });

  app.delete('/api/admin/users/:uid', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!verifyMasterAdmin(req, res)) return;

      const result = await deleteUserByAdmin(req.params.uid);
      const updatedOverview = await getAdminSystemOverview();
      res.json({
        deleted: result.deletedUid,
        overview: updatedOverview,
      });
    } catch (error: any) {
      console.error('Error in DELETE /api/admin/users/:uid:', error);
      res.status(500).json({ error: error.message || 'Failed to delete user.' });
    }
  });

  // Also serve built dist/assets if a cached service worker requests a hashed bundle while running in dev mode
  const distAssetsPath = path.join(process.cwd(), 'dist', 'assets');
  if (fs.existsSync(distAssetsPath)) {
    app.use('/assets', express.static(distAssetsPath));
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Picsine server running on http://localhost:${PORT}`);
  });
}

startServer();
