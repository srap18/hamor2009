// Android-only Google Play Billing bridge (plugin injected by the native wrapper).
// iPhone and the web never use this path; Apple purchases must use their own flow.
import { getPlayAccountToken, verifyPlayPurchase } from '@/lib/play-billing.functions';

const PRODUCTS = ['bp1', 'bp2', 'bp3', 'bp4', 'bp5'];
type Tx = { productIdentifier?: string; purchaseToken?: string; purchaseState?: string };
type Plugin = {
  isBillingSupported?: () => Promise<{ isBillingSupported: boolean }>;
  getProducts: (o: { productIdentifiers: string[]; productType: string }) => Promise<{ products: { identifier: string; priceString: string }[] }>;
  purchaseProduct: (o: Record<string, unknown>) => Promise<Tx>;
  getPurchases: (o: { productType: string }) => Promise<{ purchases: Tx[] }>;
};

function plugin(): Plugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: { getPlatform?: () => string; Plugins?: Record<string, unknown> } }).Capacitor;
  try { if (cap?.getPlatform?.() !== 'android') return null; } catch { return null; }
  return (cap?.Plugins?.NativePurchases as Plugin) ?? null;
}

async function verify(productId: string, purchaseToken: string) {
  return verifyPlayPurchase({ data: { platform: 'android', productId: productId as 'bp1', purchaseToken } });
}

export async function playBillingAction(action: string, payload: Record<string, unknown>) {
  const p = plugin();
  if (action === 'playBilling:status') {
    if (!p) return { available: false };
    try { const s = await p.isBillingSupported?.(); if (s && !s.isBillingSupported) return { available: false }; } catch { return { available: false }; }
    let prices: Record<string, string> = {};
    try { const r = await p.getProducts({ productIdentifiers: PRODUCTS, productType: 'inapp' }); prices = Object.fromEntries(r.products.map(x => [x.identifier, x.priceString])); } catch { /* prices optional */ }
    return { available: true, prices };
  }
  if (!p) throw new Error('الشحن متاح فقط من تطبيق اللعبة على Google Play');
  if (action === 'playBilling:buy') {
    const productId = String(payload.productId ?? '');
    if (!PRODUCTS.includes(productId)) throw new Error('باقة غير معروفة');
    const { accountToken } = await getPlayAccountToken();
    let tx: Tx;
    try { tx = await p.purchaseProduct({ productIdentifier: productId, productType: 'inapp', appAccountToken: accountToken, isConsumable: false, autoAcknowledgePurchases: false }); }
    catch (e) { const m = String((e as Error)?.message ?? ''); return { cancelled: true, failed: !/cancel/i.test(m) }; }
    if (!tx?.purchaseToken) return { cancelled: true, failed: true };
    if (tx.purchaseState && tx.purchaseState !== '1') return { pending: true };
    return verify(productId, tx.purchaseToken);
  }
  if (action === 'playBilling:restore') {
    const { purchases } = await p.getPurchases({ productType: 'inapp' });
    let credited = 0; let newBalance: number | undefined;
    for (const t of purchases ?? []) {
      if (!t.purchaseToken || !t.productIdentifier || !PRODUCTS.includes(t.productIdentifier)) continue;
      try { const r = await verify(t.productIdentifier, t.purchaseToken); if (r.success) { credited += r.credited; newBalance = r.newBalance; } } catch { /* retried next time */ }
    }
    return { success: true, credited, newBalance };
  }
  throw new Error('غير مصرح');
}
