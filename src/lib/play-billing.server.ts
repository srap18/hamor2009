// Google Play Developer API helpers (server only). Android purchases only.
import { SignJWT, importPKCS8 } from 'jose';

export const PLAY_PRODUCTS = ['bp1', 'bp2', 'bp3', 'bp4', 'bp5'] as const;

/** Account token sent with each purchase so a receipt can't be redeemed by another account. */
export function playAccountToken(userId: string) { return userId.replace(/-/g, '').toLowerCase(); }

let cached: { token: string; exp: number } | null = null;
async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp > now + 60) return cached.token;
  const raw = process.env['GOOGLE_PLAY_SERVICE_ACCOUNT_JSON'];
  if (!raw) throw new Error('Play service account missing');
  const sa = JSON.parse(raw.trim()) as { client_email: string; private_key: string; token_uri?: string };
  const uri = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const key = await importPKCS8(sa.private_key.replace(/\\n/g, '\n'), 'RS256');
  const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/androidpublisher' })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).setIssuer(sa.client_email).setAudience(uri)
    .setIssuedAt(now).setExpirationTime(now + 3600).sign(key);
  const res = await fetch(uri, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  if (!res.ok) throw new Error(`Google auth failed ${res.status}`);
  const j = await res.json() as { access_token: string; expires_in: number };
  cached = { token: j.access_token, exp: now + j.expires_in };
  return j.access_token;
}

function base(product: string, token: string) {
  const pkg = process.env['GOOGLE_PLAY_PACKAGE_NAME'];
  if (!pkg) throw new Error('Play package missing');
  return `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(pkg)}/purchases/products/${encodeURIComponent(product)}/tokens/${encodeURIComponent(token)}`;
}

export type PlayPurchase = { purchaseState?: number; consumptionState?: number; acknowledgementState?: number; orderId?: string; purchaseType?: number; obfuscatedExternalAccountId?: string; productId?: string };

/** Returns null when Google does not know this token for this product. */
export async function getPlayPurchase(product: string, token: string): Promise<PlayPurchase | null> {
  const res = await fetch(base(product, token), { headers: { Authorization: `Bearer ${await accessToken()}` } });
  if (res.status === 400 || res.status === 404 || res.status === 410) return null;
  if (!res.ok) throw new Error(`Play verify failed ${res.status}`);
  return await res.json() as PlayPurchase;
}

/** Consuming also acknowledges, and lets the player buy the same pack again. */
export async function consumePlayPurchase(product: string, token: string) {
  const res = await fetch(`${base(product, token)}:consume`, { method: 'POST', headers: { Authorization: `Bearer ${await accessToken()}` } });
  return res.ok;
}
