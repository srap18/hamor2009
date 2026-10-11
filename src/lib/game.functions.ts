import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

const operationSchema = z.object({ action: z.string().max(60), payload: z.record(z.unknown()).default({}), requestId: z.string().uuid(), playerId: z.string().uuid().optional() });

export const gameOperation = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => operationSchema.parse(input))
  .handler(async ({ data, context }) => {
    const playerId = data.playerId ?? context.userId;
    if (data.action.startsWith('admin:') || playerId !== context.userId) {
      const { data: admin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
      if (error || !admin) throw new Error('غير مصرح لك بهذه العملية');
    }
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: result, error } = await supabaseAdmin.rpc('game_transaction', {
      p_actor: context.userId, p_player: playerId, p_action: data.action,
      p_payload: data.payload as never, p_request: data.requestId,
    });
    if (error) {
      console.error('Game transaction rejected', error.message);
      const message = error.message.includes('Insufficient') ? 'Insufficient — رصيد غير كافٍ' : error.message.includes('suspended') ? 'الحساب موقوف' : error.message.includes('already claimed') ? 'already claimed — استلمت مكافأة اليوم' : 'تعذر تنفيذ العملية؛ تحقق من المخزون أو حالة السفينة';
      throw new Error(message);
    }
    return result;
  });

export const adminOverview = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (!isAdmin) throw new Error('غير مصرح لك بدخول لوحة الإدارة');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const [profiles, games, audit, catalog] = await Promise.all([
      supabaseAdmin.from('profiles').select('*').order('created_at', { ascending: false }).limit(500),
      supabaseAdmin.from('player_games').select('*').limit(500),
      supabaseAdmin.from('game_audit').select('id,actor_id,player_id,action,details,created_at').order('created_at', { ascending: false }).limit(100),
      supabaseAdmin.from('game_catalog').select('data').eq('id', 'original').single(),
    ]);
    if (profiles.error || games.error || audit.error || catalog.error) throw new Error('تعذر تحميل لوحة الإدارة');
    return { profiles: profiles.data, games: games.data, audit: audit.data, catalog: catalog.data?.data };
  });