import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

const input = z.object({
  platform: z.literal('android'),
  productId: z.enum(['bp1', 'bp2', 'bp3', 'bp4', 'bp5']),
  purchaseToken: z.string().min(10).max(4096),
}).strict();

/** Android account token for the signed-in player (sent to Google with the purchase). */
export const getPlayAccountToken = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { playAccountToken } = await import('./play-billing.server');
    return { accountToken: playAccountToken(context.userId) };
  });

/** Verifies a Google Play receipt with Google, credits once, then consumes it. */
export const verifyPlayPurchase = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data, context }) => {
    const { getPlayPurchase, consumePlayPurchase, playAccountToken } = await import('./play-billing.server');
    const p = await getPlayPurchase(data.productId, data.purchaseToken);
    if (!p) return { success: false, reason: 'invalid' as const };
    if (p.purchaseState === 2) return { success: false, pending: true, reason: 'pending' as const };
    if (p.purchaseState !== 0) return { success: false, reason: 'cancelled' as const };
    if (p.obfuscatedExternalAccountId !== playAccountToken(context.userId)) return { success: false, reason: 'account' as const };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: r, error } = await supabaseAdmin.rpc('credit_play_purchase', {
      p_user: context.userId, p_token: data.purchaseToken, p_order: p.orderId ?? null as unknown as string,
      p_product: data.productId, p_test: p.purchaseType === 0,
    });
    if (error) { console.error('[play] credit failed', error.message); throw new Error('تعذر إضافة الرصيد، حاول مرة أخرى'); }
    const res = r as { success: boolean; credited: number; newBalance: number; alreadyCredited: boolean; consumed: boolean };
    if (p.consumptionState !== 1) {
      if (await consumePlayPurchase(data.productId, data.purchaseToken)) await supabaseAdmin.rpc('mark_play_purchase_consumed', { p_token: data.purchaseToken });
    } else if (!res.consumed) await supabaseAdmin.rpc('mark_play_purchase_consumed', { p_token: data.purchaseToken });
    return { success: true, credited: res.credited, newBalance: res.newBalance, alreadyCredited: res.alreadyCredited };
  });
