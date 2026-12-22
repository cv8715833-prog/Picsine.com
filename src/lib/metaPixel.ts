// src/lib/metaPixel.ts
// Strict numeric-ID-only Meta Ads Pixel integration (prevents arbitrary script injection)

const PIXEL_ID_REGEX = /^\d{8,20}$/;

declare global {
  interface Window {
    fbq?: ((...args: any[]) => void) & {
      callMethod?: (...args: any[]) => void;
      queue?: any[];
      loaded?: boolean;
      version?: string;
      push?: (...args: any[]) => void;
    };
    _fbq?: any;
    __picsineMetaPixelId?: string;
  }
}

export function isValidMetaPixelId(pixelId?: string | null): boolean {
  return typeof pixelId === 'string' && PIXEL_ID_REGEX.test(pixelId.trim());
}

/**
 * Safely initializes Meta Pixel ONLY once for a strictly numeric Pixel ID.
 */
export function initMetaPixel(rawPixelId?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  const cleaned = (rawPixelId || '').trim();
  if (!isValidMetaPixelId(cleaned)) return false;

  if (window.__picsineMetaPixelId === cleaned && typeof window.fbq === 'function') {
    return true;
  }

  if (typeof window.fbq !== 'function') {
    const fbqStub: any = function (...args: any[]) {
      if (fbqStub.callMethod) {
        fbqStub.callMethod(...args);
      } else {
        fbqStub.queue.push(args);
      }
    };
    if (!window._fbq) window._fbq = fbqStub;
    fbqStub.push = fbqStub;
    fbqStub.loaded = true;
    fbqStub.version = '2.0';
    fbqStub.queue = [];
    window.fbq = fbqStub;

    const existing = document.querySelector(
      'script[src="https://connect.facebook.net/en_US/fbevents.js"]'
    );
    if (!existing) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      script.onerror = () => {
        script.remove();
      };
      document.head.appendChild(script);
    }
  }

  try {
    window.fbq!('init', cleaned);
    window.fbq!('track', 'PageView');
    window.__picsineMetaPixelId = cleaned;
    return true;
  } catch {
    return false;
  }
}

export function trackMetaPixelEvent(
  eventName: 'PageView' | 'ViewContent' | 'InitiateCheckout' | 'Purchase' | 'CompleteRegistration',
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  if (!window.__picsineMetaPixelId || typeof window.fbq !== 'function') return;
  try {
    if (params) {
      window.fbq('track', eventName, params);
    } else {
      window.fbq('track', eventName);
    }
  } catch {
    // Non-blocking analytics
  }
}
