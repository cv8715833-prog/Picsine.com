import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as dotenv from 'dotenv';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  MASTER_ADMIN_EMAIL,
  MERCHANT_DISPLAY_NAME,
  getCashfreeServerConfig,
  isMasterAdminEmail,
  getProPlanPriceInr,
  getUltraPremiumPlanPriceInr,
  getSubscriptionPlans,
  getSubscriptionPlanById,
  getUserSubscriptionStatus,
  createCashfreeOrderRecord,
  getSubscriptionOrderByOrderId,
  activateCashfreeSubscription,
  getOrCreateUser,
  getUserAlbumsWithPages,
  getAlbumBySlugPublic,
  createNewAlbum,
  updateExistingAlbum,
  deleteExistingAlbum,
  addPagesToExistingAlbum,
  getAdminSystemOverview,
  deleteUserByAdmin,
  getMetaPixelId,
  setMetaPixelId,
} from './src/db/albums.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CASHFREE_API_VERSION = '2025-01-01';
const ORDER_ID_REGEX = /^[A-Za-z0-9_-]{6,64}$/;
const UID_REGEX = /^[A-Za-z0-9_:-]{3,128}$/;

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter(options: { windowMs: number; maxRequests: number; keyPrefix: string }) {
  const buckets = new Map<string, RateLimitBucket>();

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const now = Date.now();
    // Periodically prune expired buckets to keep memory bounded
    if (buckets.size > 2000) {
      for (const [key, entry] of buckets.entries()) {
        if (entry.resetAt <= now) {
          buckets.delete(key);
        }
      }
    }

    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
    const uid = (req as AuthRequest).user?.uid || '';
    const bucketKey = `${options.keyPrefix}:${clientIp}:${uid}`;
    const existing = buckets.get(bucketKey);

    if (!existing || existing.resetAt <= now) {
      buckets.set(bucketKey, { count: 1, resetAt: now + options.windowMs });
      return next();
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: 'Too many requests. Please wait a few moments and try again.',
      });
    }

    existing.count += 1;
    next();
  };
}

function getTrustedAppOrigin(req: express.Request): string {
  const allowlist = new Set<string>([
    'https://picsine.ai.studio',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);

  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl) {
    try {
      const parsedEnv = new URL(envUrl);
      if (parsedEnv.protocol === 'https:' || parsedEnv.protocol === 'http:') {
        allowlist.add(parsedEnv.origin);
      }
    } catch {
      // Ignore malformed APP_URL
    }
  }

  const candidateOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (candidateOrigin) {
    try {
      const parsed = new URL(candidateOrigin);
      const host = parsed.hostname.toLowerCase();
      if (
        allowlist.has(parsed.origin) ||
        (parsed.protocol === 'https:' &&
          (host === 'picsine.ai.studio' ||
            host.endsWith('.run.app') ||
            host.endsWith('.ai.studio') ||
            host.endsWith('.vercel.app')))
      ) {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed Origin header
    }
  }

  const hostHeader = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
  if (hostHeader) {
    const cleanHost = hostHeader.split(':')[0].toLowerCase();
    if (
      cleanHost === 'picsine.ai.studio' ||
      cleanHost.endsWith('.run.app') ||
      cleanHost.endsWith('.ai.studio') ||
      cleanHost.endsWith('.vercel.app')
    ) {
      return `https://${hostHeader}`;
    }
    if (cleanHost === 'localhost' || cleanHost === '127.0.0.1') {
      return `http://${hostHeader}`;
    }
  }

  return envUrl && envUrl.startsWith('http') ? envUrl.replace(/\/$/, '') : 'https://picsine.ai.studio';
}

function sanitizeCustomerPhone(rawPhone: unknown): string {
  if (typeof rawPhone !== 'string' && typeof rawPhone !== 'number') {
    return '9876543210';
  }
  const digits = String(rawPhone).replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return digits;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return digits.slice(1);
  }
  return '9876543210';
}

async function verifyCashfreeOrderWithApi(
  orderId: string,
  expectedAmountPaise: number
): Promise<{
  verified: boolean;
  cfPaymentId?: string;
  verificationProof?: string;
  reason?: string;
}> {
  const cfConfig = getCashfreeServerConfig();
  if (!cfConfig.configured) {
    return { verified: false, reason: 'Cashfree gateway keys are not configured on the server.' };
  }

  const headers = {
    'x-client-id': cfConfig.appId,
    'x-client-secret': cfConfig.secretKey,
    'x-api-version': CASHFREE_API_VERSION,
    Accept: 'application/json',
  };

  const [orderRes, paymentsRes] = await Promise.all([
    fetch(`${cfConfig.apiBaseUrl}/orders/${encodeURIComponent(orderId)}`, { headers }),
    fetch(`${cfConfig.apiBaseUrl}/orders/${encodeURIComponent(orderId)}/payments`, { headers }),
  ]);

  if (!orderRes.ok) {
    return { verified: false, reason: 'Could not retrieve Cashfree order status.' };
  }

  const orderData = await orderRes.json().catch(() => null);
  if (!orderData || orderData.order_id !== orderId) {
    return { verified: false, reason: 'Order ID mismatch from Cashfree gateway.' };
  }

  const paidOrderPaise = Math.round(Number(orderData.order_amount || 0) * 100);
  if (
    String(orderData.order_status).toUpperCase() !== 'PAID' ||
    String(orderData.order_currency).toUpperCase() !== 'INR' ||
    paidOrderPaise < expectedAmountPaise
  ) {
    return {
      verified: false,
      reason: `Payment is currently ${orderData.order_status || 'PENDING'}. Please complete payment first.`,
    };
  }

  const paymentsList = paymentsRes.ok ? await paymentsRes.json().catch(() => []) : [];
  const successPayment = Array.isArray(paymentsList)
    ? paymentsList.find(
        (p: any) =>
          String(p?.payment_status).toUpperCase() === 'SUCCESS' &&
          String(p?.payment_currency).toUpperCase() === 'INR' &&
          Math.round(Number(p?.payment_amount || 0) * 100) >= expectedAmountPaise
      )
    : null;

  if (!successPayment) {
    return {
      verified: false,
      reason: 'No settled SUCCESS payment found for this Cashfree order yet.',
    };
  }

  const cfPaymentId = String(successPayment.cf_payment_id || orderData.cf_order_id || orderId);
  const methodLabel = String(successPayment.payment_group || 'cashfree');
  const verificationProof = `cf_verified:${cfConfig.mode}:${methodLabel}:${cfPaymentId}`;

  return {
    verified: true,
    cfPaymentId,
    verificationProof,
  };
}

export function createApp() {
  const app = express();

  // Hardened reverse proxy & transport security headers
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Support base64 HD photo & studio audio payloads while capturing exact raw body for Cashfree webhook HMAC verification
  app.use(
    express.json({
      limit: '80mb',
      verify: (req: any, _res, buf) => {
        if (req.originalUrl && req.originalUrl.startsWith('/api/cashfree/webhook')) {
          req.rawBody = buf.toString('utf8');
        }
      },
    })
  );

  const paymentRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 15,
    keyPrefix: 'pay',
  });
  const albumWriteRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 30,
    keyPrefix: 'album-write',
  });
  const adminRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 25,
    keyPrefix: 'admin',
  });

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

  // Public non-sensitive storefront config (Meta Ads Pixel numeric ID only)
  app.get('/api/config/public', async (_req, res) => {
    try {
      const metaPixelId = await getMetaPixelId();
      res.json({ metaPixelId });
    } catch {
      res.json({ metaPixelId: '' });
    }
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
            'An active Picsine Pro Plan or Ultra Premium Plan is required to create or edit 3D albums. Demo albums remain free to watch.',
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

  // Sync user, subscription status, and fetch strictly their own 3D albums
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
      res.status(500).json({ error: error.message || 'Failed to load albums from studio database.' });
    }
  });

  // Public storefront pricing & Cashfree gateway readiness (non-sensitive config only)
  app.get('/api/subscription/public-plan', (_req, res) => {
    const cfConfig = getCashfreeServerConfig();
    res.json({
      cashfreeConfigured: cfConfig.configured,
      cashfreeMode: cfConfig.mode,
      merchantName: MERCHANT_DISPLAY_NAME,
      priceInr: getProPlanPriceInr(),
      ultraPriceInr: getUltraPremiumPlanPriceInr(),
      plans: getSubscriptionPlans(),
    });
  });

  // Fetch authenticated user's active plan & Cashfree gateway readiness
  app.get('/api/subscription/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || 'member@picsine.app';
      const name = req.user!.name || email.split('@')[0];
      const picture = req.user!.picture || '';

      await getOrCreateUser(uid, email, name, picture);
      const subscription = await getUserSubscriptionStatus(uid, email);
      const cfConfig = getCashfreeServerConfig();

      res.json({
        subscription,
        cashfreeConfigured: cfConfig.configured,
        cashfreeMode: cfConfig.mode,
        merchantName: MERCHANT_DISPLAY_NAME,
        priceInr: getProPlanPriceInr(),
        ultraPriceInr: getUltraPremiumPlanPriceInr(),
        plans: getSubscriptionPlans(),
      });
    } catch (error: any) {
      console.error('Error in GET /api/subscription/status:', error);
      res.status(500).json({ error: 'Failed to check subscription status.' });
    }
  });

  // Create a genuine Cashfree PG Order for either Pro Plan (₹139 / 30 Days) or Ultra Premium Plan (₹589 / 6 Months)
  app.post('/api/cashfree/create-order', requireAuth, paymentRateLimiter, async (req: AuthRequest, res) => {
    try {
      const cfConfig = getCashfreeServerConfig();
      if (!cfConfig.configured) {
        return res.status(503).json({
          error:
            'Cashfree gateway keys are not configured yet. Please add CASHFREE_APP_ID and CASHFREE_SECRET_KEY in Settings -> Secrets.',
          code: 'CASHFREE_NOT_CONFIGURED',
        });
      }

      const requestedPlanId = req.body?.planId ?? 'pro_30_days';
      const selectedPlan = getSubscriptionPlanById(requestedPlanId);
      if (!selectedPlan) {
        return res.status(400).json({
          error: 'Invalid subscription plan selected. Please choose Pro Plan or Ultra Premium Plan.',
        });
      }

      const uid = req.user!.uid;
      const email = req.user!.email || 'member@picsine.app';
      const rawName = (req.user!.name || email.split('@')[0] || 'Picsine Creator').replace(/[^\w\s.-]/g, '').trim();
      const name = (rawName || 'Picsine Creator').slice(0, 60);
      const picture = req.user!.picture || '';
      await getOrCreateUser(uid, email, name, picture);

      // Strictly derive amount and validity from the server-side plan catalog
      const priceInr = selectedPlan.priceInr;
      const amountPaise = priceInr * 100;
      const orderId = `pcs_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}`;
      const customerId = uid.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 48) || `user_${Date.now()}`;
      const customerPhone = sanitizeCustomerPhone(req.body?.customerPhone);
      const trustedOrigin = getTrustedAppOrigin(req);

      const cfRes = await fetch(`${cfConfig.apiBaseUrl}/orders`, {
        method: 'POST',
        headers: {
          'x-client-id': cfConfig.appId,
          'x-client-secret': cfConfig.secretKey,
          'x-api-version': CASHFREE_API_VERSION,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          order_id: orderId,
          order_amount: priceInr,
          order_currency: 'INR',
          customer_details: {
            customer_id: customerId,
            customer_name: name,
            customer_email: email,
            customer_phone: customerPhone,
          },
          order_meta: {
            return_url: `${trustedOrigin}/?cf_order_id={order_id}`,
          },
          order_note: `Picsine ${selectedPlan.name} (${selectedPlan.validityLabel}) - ${MERCHANT_DISPLAY_NAME}`,
          order_tags: {
            plan: selectedPlan.id,
            userUid: uid.slice(0, 48),
            merchant: MERCHANT_DISPLAY_NAME,
          },
        }),
      });

      const cfData = await cfRes.json().catch(() => ({}));
      if (!cfRes.ok || !cfData?.payment_session_id || !cfData?.order_id) {
        console.error('Cashfree order creation failed:', cfData?.message || cfRes.status);
        return res.status(502).json({
          error:
            cfData?.message ||
            'Could not initiate Cashfree order. Please check your Cashfree App ID & Secret Key.',
        });
      }

      await createCashfreeOrderRecord({
        userUid: uid,
        userEmail: email,
        planName: selectedPlan.id,
        amountPaise,
        currency: 'INR',
        orderId: String(cfData.order_id),
      });

      res.json({
        orderId: cfData.order_id,
        paymentSessionId: cfData.payment_session_id,
        cashfreeMode: cfConfig.mode,
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        durationDays: selectedPlan.durationDays,
        amountPaise,
        currency: 'INR',
        priceInr,
        merchantName: MERCHANT_DISPLAY_NAME,
      });
    } catch (error: any) {
      console.error('Error in POST /api/cashfree/create-order:', error);
      res.status(500).json({ error: 'Failed to create Cashfree payment order.' });
    }
  });

  // Server-to-Server Cashfree Payment Verification (Ownership + Live API Paid Check + Amount Check)
  app.post('/api/cashfree/verify-payment', requireAuth, paymentRateLimiter, async (req: AuthRequest, res) => {
    try {
      const cfConfig = getCashfreeServerConfig();
      if (!cfConfig.configured) {
        return res.status(503).json({
          error: 'Cashfree secret key is not configured on the server.',
        });
      }

      const rawOrderId = req.body?.orderId ?? req.body?.order_id;
      if (typeof rawOrderId !== 'string' || !ORDER_ID_REGEX.test(rawOrderId.trim())) {
        return res.status(400).json({ error: 'Invalid Cashfree order ID format.' });
      }
      const orderId = rawOrderId.trim();

      const uid = req.user!.uid;
      const email = req.user!.email || 'member@picsine.app';
      const existingOrder = await getSubscriptionOrderByOrderId(orderId);
      if (!existingOrder || existingOrder.userUid !== uid) {
        return res.status(403).json({
          error: 'Order verification failed: order does not belong to this signed-in account.',
        });
      }

      if (existingOrder.status === 'active') {
        const subscription = await getUserSubscriptionStatus(uid, email);
        return res.json({ verified: true, subscription });
      }

      const verification = await verifyCashfreeOrderWithApi(orderId, existingOrder.amountPaise);
      if (!verification.verified || !verification.cfPaymentId || !verification.verificationProof) {
        return res.status(400).json({
          error: verification.reason || 'Cashfree payment verification did not succeed.',
        });
      }

      await activateCashfreeSubscription({
        orderId,
        cfPaymentId: verification.cfPaymentId,
        verificationProof: verification.verificationProof,
      });

      const subscription = await getUserSubscriptionStatus(uid, email);
      res.json({ verified: true, subscription });
    } catch (error: any) {
      console.error('Error in POST /api/cashfree/verify-payment:', error);
      res.status(500).json({ error: 'Payment verification failed.' });
    }
  });

  // Cryptographically Signed Cashfree Webhook Endpoint (Constant-Time HMAC-SHA256 + Anti-Replay Timestamp)
  app.post('/api/cashfree/webhook', paymentRateLimiter, async (req: express.Request & { rawBody?: string }, res) => {
    try {
      const cfConfig = getCashfreeServerConfig();
      if (!cfConfig.configured) {
        return res.status(503).json({ error: 'Payment gateway not configured.' });
      }

      const signature = req.headers['x-webhook-signature'];
      const timestamp = req.headers['x-webhook-timestamp'];
      const rawBody = req.rawBody;

      if (
        typeof signature !== 'string' ||
        typeof timestamp !== 'string' ||
        !rawBody ||
        !signature.trim() ||
        !timestamp.trim()
      ) {
        return res.status(400).json({ error: 'Missing webhook signature headers or body.' });
      }

      // Reject timestamps older/skewed beyond 10 minutes
      const tsNum = Number(timestamp.trim());
      if (!Number.isFinite(tsNum)) {
        return res.status(400).json({ error: 'Invalid webhook timestamp.' });
      }
      const tsMs = tsNum > 1e12 ? tsNum : tsNum * 1000;
      if (Math.abs(Date.now() - tsMs) > 10 * 60 * 1000) {
        return res.status(401).json({ error: 'Webhook timestamp expired.' });
      }

      const expectedSig = crypto
        .createHmac('sha256', cfConfig.secretKey)
        .update(`${timestamp.trim()}${rawBody}`)
        .digest('base64');

      const sigBuf = Buffer.from(signature.trim(), 'utf8');
      const expectedBuf = Buffer.from(expectedSig, 'utf8');
      if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return res.status(401).json({ error: 'Invalid webhook signature.' });
      }

      const orderId = req.body?.data?.order?.order_id;
      if (typeof orderId !== 'string' || !ORDER_ID_REGEX.test(orderId.trim())) {
        return res.status(200).json({ received: true });
      }

      const cleanOrderId = orderId.trim();
      const existingOrder = await getSubscriptionOrderByOrderId(cleanOrderId);
      if (existingOrder && existingOrder.status !== 'active') {
        const verification = await verifyCashfreeOrderWithApi(cleanOrderId, existingOrder.amountPaise);
        if (verification.verified && verification.cfPaymentId && verification.verificationProof) {
          await activateCashfreeSubscription({
            orderId: cleanOrderId,
            cfPaymentId: verification.cfPaymentId,
            verificationProof: verification.verificationProof,
          });
        }
      }

      return res.status(200).json({ received: true });
    } catch (error) {
      console.error('Error in POST /api/cashfree/webhook:', error);
      return res.status(500).json({ error: 'Webhook processing error.' });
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
  app.post('/api/albums', requireAuth, albumWriteRateLimiter, requireProOrOwner, async (req: AuthRequest, res) => {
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
  app.put('/api/albums/:id', requireAuth, albumWriteRateLimiter, requireProOrOwner, async (req: AuthRequest, res) => {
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
  app.post('/api/albums/:id/pages', requireAuth, albumWriteRateLimiter, requireProOrOwner, async (req: AuthRequest, res) => {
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

  // Delete an existing album — STRICTLY protected by Auth + Album Ownership (or Master Admin)
  app.delete('/api/albums/:id', requireAuth, albumWriteRateLimiter, async (req: AuthRequest, res) => {
    try {
      const albumId = Number(req.params.id);
      if (!Number.isInteger(albumId) || albumId <= 0) {
        return res.status(400).json({ error: 'Valid album ID is required.' });
      }
      const uid = req.user!.uid;
      const email = req.user!.email || '';
      const result = await deleteExistingAlbum({
        albumId,
        userUid: uid,
        userEmail: email,
      });
      res.json(result);
    } catch (error: any) {
      console.error('Error in DELETE /api/albums/:id:', error);
      const status = error?.message?.startsWith('Unauthorized')
        ? 403
        : error?.message?.startsWith('NotFound')
        ? 404
        : 500;
      res.status(status).json({ error: error.message || 'Failed to delete album.' });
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

  app.get('/api/admin/overview', requireAuth, adminRateLimiter, async (req: AuthRequest, res) => {
    try {
      if (!verifyMasterAdmin(req, res)) return;
      const overview = await getAdminSystemOverview();
      res.json(overview);
    } catch (error: any) {
      console.error('Error in GET /api/admin/overview:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch admin overview.' });
    }
  });

  app.delete('/api/admin/users/:uid', requireAuth, adminRateLimiter, async (req: AuthRequest, res) => {
    try {
      if (!verifyMasterAdmin(req, res)) return;
      const targetUid = String(req.params.uid || '').trim();
      if (!UID_REGEX.test(targetUid)) {
        return res.status(400).json({ error: 'Invalid user ID.' });
      }

      const result = await deleteUserByAdmin(targetUid);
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

  app.put('/api/admin/settings/meta-pixel', requireAuth, adminRateLimiter, async (req: AuthRequest, res) => {
    try {
      if (!verifyMasterAdmin(req, res)) return;
      const rawPixelId = typeof req.body?.metaPixelId === 'string' ? req.body.metaPixelId : '';
      const savedPixelId = await setMetaPixelId(rawPixelId);
      res.json({ metaPixelId: savedPixelId });
    } catch (error: any) {
      console.error('Error in PUT /api/admin/settings/meta-pixel:', error);
      res.status(400).json({ error: error.message || 'Failed to save Meta Pixel ID.' });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const PORT = Number(process.env.PORT) || 3000;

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

if (!process.env.VERCEL) {
  startServer();
}

export default createApp;

