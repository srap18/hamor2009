import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Json } from '@/integrations/supabase/types';
import { monsterScheduleSchema, monsterWindow, defaultMonsterSchedules, monsterScheduleId, type MonsterScope } from '@/lib/monster-schedule';

const operationSchema = z.object({ action: z.string().max(60), payload: z.record(z.unknown()).default({}), requestId: z.string().uuid(), playerId: z.string().uuid().optional(), device: z.string().regex(/^[a-f0-9]{64}$/).optional() });
export function banMessage(r: { kind?: string; until?: string | null }) {
  if (r.kind === 'temporary' && r.until) return `حسابك محظور مؤقتًا حتى ${new Date(r.until).toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' })}`;
  if (r.kind === 'permanent' || r.kind === 'hard') return 'حسابك محظور نهائيًا من اللعبة';
  return 'هذا الجهاز أو الشبكة محظور من اللعبة';
}
const boatId = z.union([z.string().min(1).max(64), z.number().int().nonnegative()]).transform(String);

// Visual-only projection of today's other shared-monster attackers: ship look, name and recent accepted hits.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function sharedMonsterParticipants(admin: any, scope: MonsterScope, me: string) {
  let mid = 'server';
  if (scope === 'tribe') {
    const { data: mem } = await admin.from('game_tribe_members').select('tribe_id').eq('player_id', me).maybeSingle();
    if (!mem) return [];
    mid = 'tribe:' + mem.tribe_id;
  }
  const day = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
  const { data: hits } = await admin.from('game_monster_hits').select('player_id,damage').eq('monster_id', mid).eq('day', day).neq('player_id', me).order('damage', { ascending: false }).limit(8);
  const ids: string[] = (hits ?? []).map((h: { player_id: string }) => h.player_id);
  if (!ids.length) return [];
  const since = new Date(Date.now() - 2 * 3600000).toISOString();
  const [{ data: audits }, { data: profiles }, { data: games }] = await Promise.all([
    admin.from('game_audit').select('id,actor_id,details,result,created_at').in('actor_id', ids).eq('action', 'attackMonster').gt('created_at', since).order('created_at', { ascending: false }).limit(80),
    admin.from('profiles').select('id,display_name').in('id', ids),
    admin.from('player_games').select('user_id,state,banned').in('user_id', ids),
  ]);
  return ids.flatMap(id => {
    const g = (games ?? []).find((x: { user_id: string }) => x.user_id === id);
    if (!g || g.banned) return [];
    const mine = (audits ?? []).filter((a: { actor_id: string; result: Record<string, unknown> }) => a.actor_id === id && a.result?.scope === scope);
    if (!mine.length) return [];
    const boatKey = String((mine[0].details as Record<string, unknown>)?.boatId ?? '');
    const boats = Array.isArray(g.state?.boats) ? g.state.boats : [];
    const b = boats.find((x: { id: unknown }) => String(x?.id) === boatKey);
    if (!b) return [];
    const name = String((profiles ?? []).find((p: { id: string }) => p.id === id)?.display_name ?? 'اللاعب').slice(0, 30);
    const events = mine.slice(0, 10).map((a: { id: string; details: Record<string, unknown>; created_at: string }) => ({ id: a.id, weaponKey: String(a.details?.weaponKey ?? ''), at: new Date(a.created_at).getTime() }));
    return [{ uid: id, name, boat: { type: String(b.type ?? ''), upgradeLevel: Number(b.upgradeLevel) || 1 }, lastAt: events[0].at, events }];
  }).slice(0, 5);
}
const monsterScope = z.enum(['solo', 'tribe', 'server']).optional();
const payloadSchemas: Record<string, z.ZodTypeAny> = {
  buyShield: z.object({ itemKey: z.enum(['shield_12h', 'shield_24h', 'shield_48h']) }).strict(),
  useShield: z.object({ itemKey: z.enum(['shield_12h', 'shield_24h', 'shield_48h']) }).strict(),
  load: z.object({}).strict(),
  saveProfilePic: z.object({ profilePic: z.string().max(500000).regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/) }).strict(),
  getProfilePics: z.object({ ids: z.array(z.string().uuid()).max(30) }).strict(),
  getCombatEvents: z.object({ targetUid: z.string().uuid(), since: z.number().finite().nonnegative().optional() }).strict(),
  getNotifications: z.object({}).strict(),
  getAtomicAttackHistory: z.object({}).strict(),
  redeemCode: z.object({ code: z.string().trim().min(3).max(32) }).strict(),
  getLuckyBox: z.object({}).strict(), openLuckyBox: z.object({}).strict(),
  markNotificationsSeen: z.object({through:z.string().uuid(),kind:z.string().max(30).optional()}).strict(),
  purchaseItem: z.object({ itemType: z.enum(['crew', 'weapon', 'toolbox', 'bg']), itemKey: z.string().min(1).max(50), qty: z.number().int().min(1).max(1000).default(1) }).strict(),
  spendCoins: z.object({ itemType: z.enum(['crew', 'weapon', 'toolbox', 'bg']), itemKey: z.string().min(1).max(50), qty: z.number().int().min(1).max(1000).default(1) }).strict(),
  buyBoat: z.object({ boatType: z.string().min(1).max(50), currency: z.enum(['coins']).optional() }).strict(),
  sellBoat: z.object({ boatId }).strict(), startTrip: z.object({ boatId }).strict(), finishTrip: z.object({ boatId }).strict(), finishTribeShipTrip: z.object({ boatId }).strict(), upgradeBoat: z.object({ boatId }).strict(), upgradeTribeShip: z.object({ boatId }).strict(),
  useCrew: z.object({ boatId: boatId.optional(), key: z.enum(['murshid', 'sailor', 'lucky', 'police', 'thief', 'fishTrader', 'robber', 'spy']) }).strict(),
  useCrewOnFriend: z.object({ targetUid: z.string().uuid(), boatId, key: z.enum(['murshid', 'sailor', 'lucky', 'police', 'thief', 'robber', 'spy']) }).strict(),
  repairFriendBoat: z.object({ targetUid: z.string().uuid(), boatId, itemKey: z.string().min(1).max(50) }).strict(),
  applyAttack: z.object({ targetUid: z.string().uuid(), targetBoatId: boatId.nullable(), weaponKey: z.string().min(1).max(50) }).strict(),
  attackMonster: z.object({ boatId, weaponKey: z.string().min(1).max(50), scope: monsterScope }).strict(),
  getTribeMonster: z.object({ scope: monsterScope }).strict(), claimMonsterGift: z.object({ scope: monsterScope }).strict(),
  createTribe: z.object({ name: z.string().trim().min(1).max(20).regex(/^[^<>]*$/), logo: z.string().min(1).max(50) }).strict(),
  getTribe: z.object({}).strict(), leaveTribe: z.object({}).strict(),
  claimTaskReward: z.object({ taskId: z.string().min(1).max(50) }).strict(),
  saveTaskTier: z.object({ tier: z.number().int().min(1).max(5) }).strict(),
  triggerAttackSign: z.object({ targetUid: z.string().uuid(), message: z.string().max(200) }).strict(),
  renameBoat: z.object({ boatId, name: z.string().trim().min(1).max(40).regex(/^[^<>]*$/) }).strict(),
  getPlayers: z.object({}).strict(), getIsland: z.object({ targetUid: z.string().uuid() }).strict(),
  searchPlayers: z.object({ query: z.string().trim().min(1).max(20) }).strict(),
  startSteal: z.object({ targetUid: z.string().uuid(), targetBoatId: boatId, myBoatId: boatId }).strict(),
  finishSteal: z.object({ myBoatId: boatId.optional(), cancel: z.boolean().optional() }).strict(), stopSteal: z.object({ thiefUid: z.string().uuid() }).strict(), getIncomingSteals: z.object({}).strict(),
  repairBoat: z.object({ boatId, itemKey: z.string().min(1).max(50) }).strict(),
  sellFish: z.object({ items: z.array(z.object({ key: z.string().min(1).max(50), qty: z.number().int().min(1).max(100000000), freshness: z.number().finite().optional() }).strict()).min(1).max(60) }).strict(),
  useBackground: z.object({ bgId: z.string().min(1).max(50), instanceId: z.string().min(1).max(160).optional() }).strict(),
  repairWarBg: z.object({}).strict(),
  giftBackgroundToFriend: z.object({ targetUid: z.string().uuid(), bgId: z.string().min(1).max(50) }).strict(),
  resetBackground: z.object({}).strict(), claimDailyReward: z.object({}).strict(), upgradeMarketLevel: z.object({}).strict(),
  'admin:balance': z.object({ currency: z.enum(['coins', 'balance']), amount: z.number().finite().min(0).max(1000000000), reason: z.string().min(3).max(200) }).strict(),
  'admin:ban': z.object({ banned: z.boolean(), reason: z.string().max(200).optional() }).strict(),
  'admin:inventory': z.object({ itemType: z.enum(['crew', 'weapon', 'toolbox', 'bg']), itemKey: z.string().min(1).max(50), qty: z.number().int().min(0).max(100000), reason: z.string().min(3).max(200) }).strict(),
};

const chatText = z.string().trim().min(1).max(300);
const extraSchemas: Record<string, z.ZodTypeAny> = {
  donateGold: z.object({}).strict(),
  getChatReadMarkers: z.object({}).strict(),
  saveChatReadMarkers: z.object({ markers: z.record(z.string().max(80), z.number().finite().min(0).max(9999999999999)) }).strict(),
  saveDisplayName: z.object({ name: z.string().min(1).max(40) }).strict(),
  getTribeLeaderboard: z.object({}).strict(),
  getTribeById: z.object({ tribeId: z.string().uuid() }).strict(),
  sendJoinRequest: z.object({ tribeId: z.string().uuid() }).strict(),
  getJoinRequests: z.object({}).strict(),
  acceptJoinRequest: z.object({ uid: z.string().uuid() }).strict(),
  declineJoinRequest: z.object({ uid: z.string().uuid() }).strict(),
  promoteModerator: z.object({ targetUid: z.string().uuid() }).strict(),
  demoteModerator: z.object({ targetUid: z.string().uuid() }).strict(),
  promoteToLeader: z.object({ targetUid: z.string().uuid() }).strict(),
  kickMember: z.object({ targetUid: z.string().uuid() }).strict(),
  donateFish: z.object({ fishKey: z.string().regex(/^[A-Za-z]{2,30}$/) }).strict(),
  exchangeGems: z.object({ key: z.enum(['bomb_atomic', 'lucky']) }).strict(),
  buyTribeLogo: z.object({ itemType: z.literal('tribeLogo'), itemKey: z.string().min(1).max(20), qty: z.number().optional() }).strict(),
  setTribeLogo: z.object({ logo: z.string().min(1).max(20) }).strict(),
  setTribeStatement: z.object({ statement: z.string().max(200) }).strict(),
  buyTribeShip: z.object({ shipType: z.enum(['hurricane', 'fireship', 'lightning']), currency: z.enum(['coins', 'balance']).optional() }).strict(),
  sendGlobalChat: z.object({ text: chatText, replyTo: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional() }).strict(),
  fetchGlobalChat: z.object({ after: z.string().max(20).optional() }).strict(),
  sendTribeChat: z.object({ text: chatText, replyTo: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional() }).strict(),
  sendFriendRequest: z.object({ targetUid: z.string().uuid() }).strict(),
  acceptFriendRequest: z.object({ fromUid: z.string().uuid() }).strict(),
  declineFriendRequest: z.object({ fromUid: z.string().uuid() }).strict(),
  removeFriend: z.object({ targetUid: z.string().uuid() }).strict(),
  getFriends: z.object({}).strict(), getFriendRequests: z.object({}).strict(),
  getFriendPresence: z.object({ ids: z.array(z.string().uuid()).max(200) }).strict(),
  sendDirectChat: z.object({ friendUid: z.string().uuid(), text: chatText, replyTo: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional() }).strict(),
  fetchDirectChat: z.object({ friendUid: z.string().uuid(), limit: z.number().int().min(1).max(100).optional() }).strict(),
  fetchTribeChat: z.object({ after: z.string().max(20).optional(), limit: z.number().int().min(1).max(100).optional() }).strict(),
  staffInfo: z.object({}).strict(),
  getRentals: z.object({}).strict(),
  rentShip: z.object({ shipType: z.string().regex(/^[A-Za-z]{2,30}$/), currency: z.enum(['gold', 'balance']) }).strict(),
  returnRentedShips: z.object({}).strict(),
  staffMute: z.object({ targetUid: z.string().uuid(), hours: z.number().int().min(0).max(8760), reason: z.string().trim().min(3).max(200) }).strict(),
};
const extraErrors: Record<string, string> = { Insufficient: 'رصيد غير كافٍ', 'Daily limit': 'لقد وصلت للحد الأقصى اليوم', 'Not in a tribe': 'يجب أن تكون في قبيلة', 'Leader only': 'هذه العملية لشيخ القبيلة فقط', 'Logo not owned': 'اشترِ الشعار أولاً', 'Already owned': 'تملك هذا الشعار بالفعل', 'Too many requests': 'طلبات سريعة جداً؛ انتظر قليلاً', 'fleet full': 'الأسطول ممتلئ', 'Account suspended': 'الحساب موقوف' };
const cleanText = (v: string) => v.replace(/[<>]/g, '');

async function handleExtra(action: string, payload: Record<string, unknown>, requestId: string, userId: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const fail = (msg: string) => { const k = Object.keys(extraErrors).find(e => msg.includes(e)); throw new Error(k ? extraErrors[k] : 'تعذر تنفيذ العملية'); };
  const tribeOf = async () => (await supabaseAdmin.from('game_tribe_members').select('tribe_id').eq('player_id', userId).maybeSingle()).data?.tribe_id ?? null;
  if (action === 'buyTribeShip') {
    if (!(await tribeOf())) throw new Error('يجب أن تكون في قبيلة لشراء السفن الخاصة');
    const { data, error } = await supabaseAdmin.rpc('game_transaction', { p_actor: userId, p_player: userId, p_action: 'buyBoat', p_payload: { boatType: String(payload.shipType), currency: 'coins' }, p_request: requestId });
    if (error) fail(error.message);
    return data;
  }
  const nameMap = async (ids: string[]) => { if (!ids.length) return new Map<string, string>(); const { data } = await supabaseAdmin.from('profiles').select('id,display_name').in('id', ids); return new Map((data ?? []).map(p => [p.id, cleanText(p.display_name)])); };
  const areFriends = async (other: string) => { const { data } = await supabaseAdmin.from('game_friends').select('status').eq('status', 'accepted').or(`and(requester_id.eq.${userId},addressee_id.eq.${other}),and(requester_id.eq.${other},addressee_id.eq.${userId})`).limit(1); return Boolean(data?.length); };
  const sendChat = async (channel: string) => {
    const { data, error } = await supabaseAdmin.rpc('send_game_chat', { p_actor: userId, p_channel: channel, p_text: String(payload.text), p_request: requestId });
    if (error) throw new Error(/[\u0600-\u06ff]/.test(error.message) ? error.message : 'تعذر إرسال الرسالة');
    const replyTo = Number(payload.replyTo || 0), msgId = Number((data as { id?: number } | null)?.id || 0);
    if (replyTo > 0 && msgId > 0) {
      const { data: target } = await supabaseAdmin.from('game_chat_messages').select('id').eq('id', replyTo).eq('channel', channel).maybeSingle();
      if (target) await supabaseAdmin.from('game_chat_messages').update({ reply_to: replyTo }).eq('id', msgId).eq('sender_id', userId);
    }
    return data;
  };
  const withReplies = async <T extends { reply_to: number | null }>(rows: T[]) => {
    const rids = [...new Set(rows.map(r => r.reply_to).filter((x): x is number => Boolean(x)))];
    if (!rids.length) return new Map<number, { name: string; text: string; uid: string }>();
    const { data: ts } = await supabaseAdmin.from('game_chat_messages').select('id,sender_id,body').in('id', rids);
    const names = await nameMap([...new Set((ts ?? []).map(t => t.sender_id))]);
    return new Map((ts ?? []).map(t => [Number(t.id), { uid: t.sender_id, name: names.get(t.sender_id) ?? 'لاعب', text: String(t.body).slice(0, 80) }]));
  };
  if (action === 'getRentals') {
    const { data: row } = await supabaseAdmin.from('game_catalog').select('data').eq('id', 'rentals').maybeSingle();
    const ships = ((row?.data as { ships?: { type: string; gold?: number; balance?: number; enabled?: boolean }[] } | null)?.ships ?? []);
    return ships.filter(s => s.enabled !== false && ((s.gold ?? 0) > 0 || (s.balance ?? 0) > 0)).map(s => ({ type: s.type, gold: s.gold || 0, balance: s.balance || 0 }));
  }
  if (action === 'rentShip' || action === 'returnRentedShips') {
    const { data, error } = await supabaseAdmin.rpc('rental_ship' as never, { p_actor: userId, p_action: action === 'rentShip' ? 'rent' : 'return', p_payload: payload, p_request: requestId } as never);
    if (error) { if (error.message.includes('Rental unavailable')) throw new Error('هذه السفينة غير متاحة للاستئجار حالياً'); fail(error.message); }
    return data;
  }
  if (action === 'staffInfo') {
    const { data } = await supabaseAdmin.rpc('admin_allowed', { p_actor: userId, p_permission: 'sanctions' });
    return { canMute: Boolean(data) };
  }
  if (action === 'staffMute') {
    const { data: allowed } = await supabaseAdmin.rpc('admin_allowed', { p_actor: userId, p_permission: 'sanctions' });
    if (!allowed) throw new Error('ليس لديك صلاحية كتم اللاعبين');
    const hours = Number(payload.hours);
    const { data, error } = await supabaseAdmin.rpc('moderate_game_chat', { p_actor: userId, p_player: String(payload.targetUid), p_mute: hours > 0, p_hours: hours > 0 ? hours : 1, p_reason: String(payload.reason), p_request: requestId });
    if (error) throw new Error(/[\u0600-\u06ff]/.test(error.message) ? error.message : 'تعذر تنفيذ الكتم');
    if (hours > 0) await supabaseAdmin.from('game_chat_messages').delete().eq('sender_id', String(payload.targetUid));
    return data;
  }
  if (action === 'sendFriendRequest') {
    const t = String(payload.targetUid); if (t === userId) throw new Error('لا يمكنك إضافة نفسك');
    const { data: prof } = await supabaseAdmin.from('profiles').select('id').eq('id', t).maybeSingle(); if (!prof) throw new Error('اللاعب غير موجود');
    const { data: ex } = await supabaseAdmin.from('game_friends').select('requester_id,status').or(`and(requester_id.eq.${userId},addressee_id.eq.${t}),and(requester_id.eq.${t},addressee_id.eq.${userId})`);
    if (ex?.some(e => e.status === 'accepted' || e.requester_id === userId)) throw new Error('already: طلب الصداقة مُرسل بالفعل أو أنتما صديقان');
    if (ex?.length) { await supabaseAdmin.from('game_friends').update({ status: 'accepted' }).eq('requester_id', t).eq('addressee_id', userId); return { ok: true, accepted: true }; }
    const { count } = await supabaseAdmin.from('game_friends').select('*', { count: 'exact', head: true }).eq('requester_id', userId).eq('status', 'pending');
    if ((count ?? 0) >= 50) throw new Error('طلبات كثيرة معلقة');
    const { error } = await supabaseAdmin.from('game_friends').insert({ requester_id: userId, addressee_id: t }); if (error) throw new Error('تعذر إرسال الطلب');
    return { ok: true };
  }
  if (action === 'acceptFriendRequest' || action === 'declineFriendRequest') {
    const q = supabaseAdmin.from('game_friends');
    const { error } = action === 'acceptFriendRequest' ? await q.update({ status: 'accepted' }).eq('requester_id', String(payload.fromUid)).eq('addressee_id', userId).eq('status', 'pending') : await q.delete().eq('requester_id', String(payload.fromUid)).eq('addressee_id', userId).eq('status', 'pending');
    if (error) throw new Error('تعذر تنفيذ العملية'); return { ok: true };
  }
  if (action === 'removeFriend') { const t = String(payload.targetUid); await supabaseAdmin.from('game_friends').delete().or(`and(requester_id.eq.${userId},addressee_id.eq.${t}),and(requester_id.eq.${t},addressee_id.eq.${userId})`); return { ok: true }; }
  if (action === 'saveDisplayName') {
    const name = String(payload.name).replace(/\s+/g, ' ').trim();
    if (name.length < 2 || name.length > 20 || /[<>"'`&\\{}]/.test(name) || /(ادار|إدار|مشرف|المالك|admin|owner)/i.test(name)) throw new Error('اسم غير مسموح؛ استخدم من 2 إلى 20 حرفاً بدون رموز');
    const { data: saved, error } = await supabaseAdmin.from('profiles').update({ display_name: name }).eq('id', userId).select('display_name').single();
    if (error?.code === '23505') throw new Error('هذا الاسم مستخدم من لاعب آخر؛ اختر اسماً مختلفاً');
    if (error) throw new Error('تعذر حفظ الاسم');
    return { ok: true, name: saved.display_name };
  }
  if (action === 'sendJoinRequest' || action === 'getJoinRequests' || action === 'acceptJoinRequest' || action === 'declineJoinRequest'
    || action === 'promoteModerator' || action === 'demoteModerator' || action === 'promoteToLeader' || action === 'kickMember') {
    const rpcPayload = payload.targetUid ? { uid: payload.targetUid } : payload;
    const { data, error } = await supabaseAdmin.rpc('tribe_join_transaction', { p_actor: userId, p_action: action, p_payload: rpcPayload as Json, p_request: requestId });
    if (error) {
      const m = error.message;
      const map: [string, string][] = [['Already in tribe', 'لديك قبيلة بالفعل'], ['Request already sent', 'أرسلت طلب انضمام لهذه القبيلة بالفعل'], ['Too many pending', 'لديك طلبات انضمام كثيرة معلقة'], ['Tribe full', 'القبيلة ممتلئة'], ['Tribe not found', 'القبيلة غير موجودة'], ['Request not found', 'الطلب غير موجود'], ['Player already in tribe', 'اللاعب انضم لقبيلة أخرى'], ['Leader only', 'هذه العملية لشيخ القبيلة أو المشرف'], ['Account suspended', 'الحساب موقوف'], ['Member not found', 'العضو غير موجود في القبيلة'], ['Cannot kick leader', 'لا يمكن طرد شيخ القبيلة']];
      throw new Error(map.find(([k]) => m.includes(k))?.[1] ?? 'تعذر تنفيذ العملية');
    }
    if (action === 'getJoinRequests') return ((data as { uid: string; name: string; coins: number }[] | null) ?? []).map(r => ({ ...r, name: cleanText(r.name ?? 'لاعب'), profilePic: null }));
    return data;
  }
  if (action === 'getTribeLeaderboard' || action === 'getTribeById') {
    // Public ranking projection only: tribe identity, level, donations and member names.
    const base = supabaseAdmin.from('game_tribes').select('id,name,logo,level,donation,statement,leader_id');
    const { data: tribes } = action === 'getTribeById' ? await base.eq('id', String(payload.tribeId)).limit(1) : await base.order('donation', { ascending: false }).limit(50);
    const tids = (tribes ?? []).map(t => t.id);
    const { data: members } = tids.length ? await supabaseAdmin.from('game_tribe_members').select('tribe_id,player_id,donations').in('tribe_id', tids) : { data: [] };
    const names = await nameMap([...new Set((members ?? []).map(m => m.player_id))]);
    const projected = (tribes ?? []).map(t => ({ id: t.id, name: cleanText(t.name), logo: t.logo, level: t.level, donation: Number(t.donation), statement: cleanText(t.statement ?? ''),
      mockMembers: (members ?? []).filter(m => m.tribe_id === t.id).map(m => ({ uid: m.player_id, name: names.get(m.player_id) ?? 'لاعب', donations: Number(m.donations), isSheikh: m.player_id === t.leader_id })) }));
    return action === 'getTribeById' ? (projected[0] ?? null) : projected;
  }
  if (action === 'getFriends' || action === 'getFriendRequests') {
    const { data } = action === 'getFriends' ? await supabaseAdmin.from('game_friends').select('requester_id,addressee_id').eq('status', 'accepted').or(`requester_id.eq.${userId},addressee_id.eq.${userId}`).limit(200) : await supabaseAdmin.from('game_friends').select('requester_id,addressee_id').eq('status', 'pending').eq('addressee_id', userId).limit(100);
    const ids = (data ?? []).map(r => r.requester_id === userId ? r.addressee_id : r.requester_id); const names = await nameMap(ids);
    return ids.map(id => ({ id, uid: id, name: names.get(id) ?? 'لاعب', profilePic: null }));
  }
  if (action === 'getFriendPresence') {
    const ids = payload.ids as string[]; if (!ids.length) return {};
    const { data } = await supabaseAdmin.from('player_games').select('user_id,last_active_at').in('user_id', ids); const names = await nameMap(ids);
    return Object.fromEntries(ids.map(id => { const g = data?.find(d => d.user_id === id); return [id, { name: names.get(id) ?? 'لاعب', online: Boolean(g?.last_active_at && Date.now() - new Date(g.last_active_at).getTime() < 600000) }]; }));
  }
  if (action === 'sendDirectChat' || action === 'fetchDirectChat') {
    const f = String(payload.friendUid); if (!(await areFriends(f))) throw new Error('يجب أن تكونا صديقين');
    const channel = 'dm:' + [userId, f].sort().join('_');
    if (action === 'sendDirectChat') {
      return sendChat(channel);
    }
    const { data: rows } = await supabaseAdmin.from('game_chat_messages').select('id,sender_id,body,created_at,reply_to').eq('channel', channel).order('id', { ascending: false }).limit(Number(payload.limit ?? 60));
    const rep = await withReplies(rows ?? []);
    return (rows ?? []).reverse().map(r => ({ id: String(r.id), from: r.sender_id === userId ? 'me' : 'them', text: r.body, ts: new Date(r.created_at).getTime(), reply: r.reply_to ? rep.get(Number(r.reply_to)) ?? { name: '', text: 'رسالة محذوفة', uid: '' } : null }));
  }
  if (action.startsWith('send') || action.startsWith('fetch')) {
    const tribe = action.includes('Tribe') ? await tribeOf() : null;
    if (action.includes('Tribe') && !tribe) return action.startsWith('fetch') ? [] : fail('Not in a tribe');
    const channel = tribe ? `tribe:${tribe}` : 'global';
    if (action.startsWith('send')) {
      return sendChat(channel);
    }
    const after = Number(payload.after || 0);
    let q = supabaseAdmin.from('game_chat_messages').select('id,sender_id,body,created_at,reply_to').eq('channel', channel).order('id', { ascending: false }).limit(Number(payload.limit ?? 50));
    if (after > 0) q = q.gt('id', after);
    const { data: rows, error } = await q;
    if (error) throw new Error('تعذر تحميل الرسائل');
    const rep = await withReplies(rows ?? []);
    const ids = [...new Set((rows ?? []).map(r => r.sender_id))];
    const { data: names } = ids.length ? await supabaseAdmin.from('profiles').select('id,display_name').in('id', ids) : { data: [] };
    const out = (rows ?? []).map(r => { const name = cleanText(names?.find(n => n.id === r.sender_id)?.display_name ?? 'لاعب'); return { id: String(r.id), raw: String(r.id), uid: r.sender_id, name, sender: name, text: r.body, ts: new Date(r.created_at).getTime(), reply: r.reply_to ? rep.get(Number(r.reply_to)) ?? { name: '', text: 'رسالة محذوفة', uid: '' } : null }; });
    return tribe ? out : out.reverse();
  }
  const { data, error } = await supabaseAdmin.rpc('tribe_economy' as never, { p_actor: userId, p_action: action, p_payload: payload, p_request: requestId } as never);
  if (error) fail((error as { message: string }).message);
  return data;
}

export const gameOperation = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => operationSchema.parse(input))
  .handler(async ({ data, context }) => {
    if (data.action === 'purchaseItem' && data.payload.itemType === 'tribeLogo') { data.action = 'buyTribeLogo'; }
    const schema = payloadSchemas[data.action] ?? extraSchemas[data.action];
    if (!schema) throw new Error('هذه الخدمة غير مفعلة أونلاين بعد');
    const payload = schema.parse(data.payload);
    { const { allowRequest } = await import('@/lib/request-ip.server'); if (!allowRequest(context.userId)) throw new Error('طلبات كثيرة جدًا؛ انتظر لحظات ثم حاول مجددًا'); }
    if (extraSchemas[data.action]) return handleExtra(data.action, payload as Record<string, unknown>, data.requestId, context.userId);
    const playerId = data.playerId ?? context.userId;
    if (data.action.startsWith('admin:') || playerId !== context.userId) {
      const { data: admin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
      if (error || !admin) throw new Error('غير مصرح لك بهذه العملية');
    }
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    // Rented ships: no selling for gold, no upgrades, no new trips after the rental ends.
    if (['sellBoat', 'upgradeBoat', 'upgradeTribeShip', 'startTrip'].includes(data.action) && playerId === context.userId) {
      const { data: pg } = await supabaseAdmin.from('player_games').select('state').eq('user_id', playerId).maybeSingle();
      const boats = ((pg?.state as { boats?: { id: unknown; rentUntil?: number | null }[] } | null)?.boats ?? []);
      const rb = boats.find(b => String(b.id) === String((payload as { boatId?: unknown }).boatId) && b.rentUntil);
      if (rb) {
        if (data.action === 'sellBoat') {
          const { data: sold, error } = await supabaseAdmin.rpc('rental_ship' as never, { p_actor: playerId, p_action: 'sellRented', p_payload: { boatId: String(rb.id) }, p_request: data.requestId } as never);
          if (error) throw new Error(error.message.includes('fishing') ? 'لا يمكن بيع السفينة أثناء الصيد' : 'تعذر بيع السفينة');
          return sold;
        }
        if (data.action !== 'startTrip') throw new Error('لا يمكن ترقية السفينة المستأجرة');
        if (Number(rb.rentUntil) <= Date.now()) throw new Error('انتهت مدة استئجار هذه السفينة');
      }
    }
    if (data.action === 'load') {
      const { requestIp, requestUa } = await import('@/lib/request-ip.server'); const ua = requestUa();
      const { data: access, error: accessError } = await supabaseAdmin.rpc('game_access_check' as never, { p_player: context.userId, p_device: data.device ?? null, p_ip: requestIp(), p_ua: ua, p_email: String((context.claims as { email?: string }).email ?? '') } as never);
      if (accessError) throw new Error('تعذر التحقق من حالة الحساب؛ حاول مجددًا');
      const a = access as unknown as { blocked: boolean; kind?: string; until?: string | null };
      if (a?.blocked) throw new Error(banMessage(a));
    }
    let monsterOpen: ReturnType<typeof monsterWindow> | null = null;
    if (data.action === 'attackMonster' || data.action === 'getTribeMonster' || data.action === 'claimMonsterGift') {
      const scope = ((payload as { scope?: MonsterScope }).scope ?? 'solo') as MonsterScope;
      delete (payload as { scope?: string }).scope;
      const { data: row } = await supabaseAdmin.from('game_catalog').select('data').eq('id', monsterScheduleId(scope)).maybeSingle();
      const parsed = monsterScheduleSchema.safeParse(row?.data);
      const sched = parsed.success ? parsed.data : defaultMonsterSchedules[scope];
      monsterOpen = monsterWindow(sched, Date.now());
      if (data.action === 'attackMonster' && !monsterOpen.open) throw new Error('الوحش غير متاح الآن؛ انتظر موعد ظهوره');
      if (scope !== 'solo') {
        const act = data.action === 'attackMonster' ? 'attack' : data.action === 'claimMonsterGift' ? 'claim' : 'get';
        const { data: shared, error: sharedError } = await supabaseAdmin.rpc('shared_monster', { p_actor: context.userId, p_scope: scope, p_action: act, p_payload: (act === 'claim' ? { gift: sched.gift ?? null } : payload) as Json, p_request: data.requestId, p_max_hp: sched.maxHp ?? defaultMonsterSchedules[scope].maxHp ?? 5000000 });
        if (sharedError) {
          const m: Record<string, string> = { 'Not in a tribe': 'انضم إلى قبيلة أولاً لمواجهة وحش القبيلة', 'Monster already defeated': 'تم هزيمة الوحش؛ عد غداً', 'Too fast': 'انتظر قليلاً ثم حاول مرة أخرى', 'No weapon': 'لا تملك هذا السلاح', 'Ship not ready': 'أوقف الصيد وتحقق من صحة السفينة', 'No gift': 'لا توجد هدية متاحة', 'Too many requests': 'طلبات سريعة جداً؛ انتظر قليلاً', 'Account suspended': 'الحساب موقوف', 'Ship not on record': 'السفينة غير موجودة' };
          throw new Error(Object.entries(m).find(([k]) => sharedError.message.includes(k))?.[1] ?? 'تعذر تنفيذ العملية');
        }
        let others: unknown[] = [];
        if (act === 'get') others = await sharedMonsterParticipants(supabaseAdmin, scope, context.userId).catch(() => []);
        return { ...(shared as Record<string, unknown>), others, schedule: monsterOpen, serverNow: Date.now() };
      }
    }
    if (data.action === 'getAtomicAttackHistory') {
      const { data: viewer, error: viewerError } = await supabaseAdmin.from('player_games').select('user_id').eq('user_id', context.userId).eq('banned', false).maybeSingle();
      if (viewerError || !viewer) throw new Error('المحيط غير متاح');
      // Only defender-side audit rows: combat also writes an actor-side row.
      const { data: events, error: attackError } = await supabaseAdmin.rpc('atomic_attack_history');
      if (attackError) throw new Error('تعذر تحديث سجل الهجمات');
      return { events, serverNow: Date.now() };
    }
    if (data.action === 'getCombatEvents') {
      const targetUid = String(payload.targetUid);
      const { data: visible, error: visibilityError } = await supabaseAdmin.from('player_games')
        .select('user_id').in('user_id', [...new Set([context.userId, targetUid])]).eq('banned', false);
      if (visibilityError || !visible?.some(p => p.user_id === context.userId) || !visible.some(p => p.user_id === targetUid)) throw new Error('المحيط غير متاح');
      const serverNow = Date.now();
      const since = Math.max(serverNow - 60000, Math.min(serverNow, Number(payload.since ?? serverNow)));
      const { data: entries, error: eventsError } = await supabaseAdmin.from('game_audit')
        .select('id,actor_id,details,created_at').eq('player_id', targetUid).eq('action', 'applyAttack')
        .gt('created_at', new Date(since).toISOString()).lte('created_at', new Date(serverNow).toISOString())
        .order('created_at', { ascending: false }).limit(100);
      if (eventsError) throw new Error('تعذر تحديث الهجمات');
      // Expose only accepted visual events for this ocean, never audit details/results or player snapshots.
      const events = (entries ?? []).flatMap(entry => {
        const details = entry.details as Record<string, Json>;
        if (details.targetUid !== targetUid) return [];
        return [{ id: entry.id, fromUid: entry.actor_id, weaponKey: String(details.weaponKey ?? ''), boatId: details.targetBoatId == null ? null : String(details.targetBoatId), at: new Date(entry.created_at).getTime() }];
      }).reverse();
      return { serverNow, events };
    }
    if (data.action === 'saveProfilePic') {
      const profilePic = String(payload.profilePic);
      const encoded = profilePic.slice(profilePic.indexOf(',') + 1);
      if (encoded.length > 480000 || encoded.length % 4 !== 0) throw new Error('حجم الصورة كبير؛ اختر صورة أخرى');
      const { data: saved, error: avatarError } = await supabaseAdmin.from('profiles').update({ avatar_url: profilePic }).eq('id', context.userId).select('avatar_url').single();
      if (avatarError) throw new Error('تعذر حفظ الصورة');
      return { ok: true, profilePic: saved.avatar_url, serverNow: Date.now() };
    }
    if (data.action === 'getProfilePics') {
      const ids = [...new Set((payload.ids as string[]) ?? [])];
      if (!ids.length) return {};
      const { data: pics, error: picError } = await supabaseAdmin.from('profiles').select('id,avatar_url').in('id', ids);
      if (picError) throw new Error('تعذر تحميل الصور');
      const safe = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;
      return Object.fromEntries(ids.map(id => { const u = pics?.find(p => p.id === id)?.avatar_url ?? ''; return [id, typeof u === 'string' && u.length < 500000 && safe.test(u) ? u : '']; }));
    }
    if (data.action === 'getChatReadMarkers' || data.action === 'saveChatReadMarkers') {
      const { data: profile, error: readError } = await context.supabase.from('profiles').select('preferences').eq('id', context.userId).single();
      if (readError) throw new Error('تعذر تحميل علامات القراءة');
      const preferences = (profile.preferences ?? {}) as Record<string, Json>;
      const stored = (preferences.chatRead ?? {}) as Record<string, number>;
      if (data.action === 'getChatReadMarkers') return { markers: stored };
      const incoming = (payload.markers ?? {}) as Record<string, number>;
      const merged: Record<string, number> = { ...stored };
      for (const [k, v] of Object.entries(incoming).slice(0, 300)) {
        const ts = Math.min(Date.now(), Math.max(0, Math.floor(Number(v) || 0)));
        if (ts > (merged[k] ?? 0)) merged[k] = ts;
      }
      const keys = Object.keys(merged);
      if (keys.length > 300) {
        keys.sort((a, b) => merged[a] - merged[b]);
        for (const k of keys.slice(0, keys.length - 300)) delete merged[k];
      }
      const { error: saveError } = await context.supabase.from('profiles').update({ preferences: { ...preferences, chatRead: merged } }).eq('id', context.userId);
      if (saveError) throw new Error('تعذر حفظ علامات القراءة');
      return { ok: true };
    }
    if (data.action === 'getNotifications' || data.action === 'markNotificationsSeen') {
      const {data:profile,error:profileError}=await context.supabase.from('profiles').select('preferences').eq('id',context.userId).single();
      if(profileError) throw new Error('تعذر تحميل التنبيهات');
      const preferences=(profile.preferences??{}) as Record<string,Json>;
      if(data.action==='markNotificationsSeen') {
        const through=String(payload.through);
        let when:string|undefined;
        if(payload.kind==='event'){const {data:ev}=await context.supabase.from('game_events').select('starts_at').eq('id',through).maybeSingle();when=ev?.starts_at;}
        else if(payload.kind==='newCompetition'){const {data:cp}=await context.supabase.from('game_competitions').select('starts_at').eq('id',through).maybeSingle();when=cp?.starts_at;}
        else {const {data:entry}=await context.supabase.from('game_audit').select('created_at').eq('player_id',context.userId).eq('id',through).maybeSingle();when=entry?.created_at;}
        if(!when) throw new Error('التنبيه غير موجود');
        const seenAt=Math.min(Date.now(),Math.max(Number(preferences.notificationSeenAt??0),new Date(when).getTime()));
        const {error:saveError}=await context.supabase.from('profiles').update({preferences:{...preferences,notificationSeenAt:seenAt}}).eq('id',context.userId);
        if(saveError) throw new Error('تعذر حفظ قراءة التنبيهات');
        return {seenAt};
      }
      const since=new Date(Date.now()-7*86400000).toISOString(), nowIso=new Date().toISOString();
      const [{data:entries,error},{data:evs},{data:comps}]=await Promise.all([
        context.supabase.from('game_audit').select('id,actor_id,action,details,created_at').eq('player_id',context.userId).in('action',['repairFriendBoat','useCrewOnFriend','applyAttack','triggerAttackSign','panel:grant','panel:sanction','competition:reward']).order('created_at',{ascending:false}).limit(50),
        context.supabase.from('game_events').select('id,title,starts_at').eq('active',true).gte('starts_at',since).lte('starts_at',nowIso).limit(10),
        context.supabase.from('game_competitions').select('id,title,starts_at').eq('active',true).gte('starts_at',since).lte('starts_at',nowIso).limit(10),
      ]);
      if(error) throw new Error('تعذر تحميل التنبيهات');
      const incoming=(entries??[]).filter(e=>e.actor_id!==context.userId||e.action.startsWith('panel:')||e.action==='competition:reward');
      const ids=[...new Set(incoming.map(e=>e.actor_id))];
      const {data:names}=ids.length?await supabaseAdmin.from('profiles').select('id,display_name,avatar_url').in('id',ids):{data:[]};
      const kind=(a:string)=>a==='repairFriendBoat'?'repair':a==='useCrewOnFriend'?'crew':a==='panel:grant'?'grant':a==='panel:sanction'?'sanction':a==='competition:reward'?'competition':a==='triggerAttackSign'?'message':'attack';
      const items=[
        ...incoming.map(e=>{const p=names?.find(n=>n.id===e.actor_id);const d=(e.details??{}) as Record<string,Json>;return {id:e.id,type:kind(e.action),fromUid:e.actor_id,fromName:cleanText(p?.display_name??'لاعب'),fromPic:p?.avatar_url||null,ts:new Date(e.created_at).getTime(),crewKey:d.key??null,weaponKey:d.weaponKey??null};}),
        ...(evs??[]).map(e=>({id:e.id,type:'event',fromUid:null,fromName:e.title,fromPic:null,ts:new Date(e.starts_at).getTime(),crewKey:null,weaponKey:null})),
        ...(comps??[]).map(c=>({id:c.id,type:'newCompetition',fromUid:null,fromName:c.title,fromPic:null,ts:new Date(c.starts_at).getTime(),crewKey:null,weaponKey:null})),
      ].sort((a,b)=>b.ts-a.ts);
      return {seenAt:Number(preferences.notificationSeenAt??0),items};
    }
    if (data.action === 'getLuckyBox') {
      const { data: row } = await supabaseAdmin.from('game_catalog').select('data').eq('id', 'luckyBox').maybeSingle();
      const cfg = (row?.data ?? {}) as { enabled?: boolean; tiers?: Record<string, unknown[]> };
      const tiers = cfg.tiers ?? {};
      const ready = ['common', 'rare', 'epic', 'legendary', 'mythic'].every(t => Array.isArray(tiers[t]) && tiers[t].length > 0);
      if (cfg.enabled !== true || !ready) return { enabled: false };
      return JSON.parse(JSON.stringify({ enabled: true, price: 1, tiers })) as { enabled: boolean };
    }
    if (data.action === 'openLuckyBox') {
      const { data: opened, error: openError } = await supabaseAdmin.rpc('open_lucky_box', { p_actor: context.userId, p_request: data.requestId });
      if (openError) { console.error('Lucky box failed', openError.message); throw new Error('تعذر فتح الصندوق'); }
      const out = opened as Record<string, Json>;
      if (!out?.ok) throw new Error(String(out?.error ?? 'تعذر فتح الصندوق'));
      return out;
    }
    if (data.action === 'redeemCode') {
      const { data: redeemed, error: redeemError } = await supabaseAdmin.rpc('redeem_game_code', { p_actor: context.userId, p_code: String(payload.code), p_request: data.requestId });
      if (redeemError) { console.error('Code redeem failed', redeemError.message); throw new Error('تعذر استخدام الكود'); }
      const out = redeemed as Record<string, Json>;
      if (!out?.ok) throw new Error(String(out?.error ?? 'الكود غير صحيح'));
      return out;
    }
    if (data.action === 'stopSteal') {
      const { data: stopped, error: stopError } = await supabaseAdmin.rpc('stop_game_steal', {
        p_actor: context.userId,
        p_thief: String(payload.thiefUid),
        p_request: data.requestId,
      });
      if (stopError) throw new Error(stopError.message.includes('No active steal') ? 'No active steal' : 'تعذر إيقاف السرقة');
      return stopped;
    }
    if (data.action === 'getIncomingSteals') {
      const { data: games, error: stealError } = await supabaseAdmin
        .from('player_games')
        .select('user_id,state')
        .eq('banned', false)
        .contains('state', { boats: [{ _steal: { targetUid: context.userId } }] })
        .limit(20);
      if (stealError) throw new Error('تعذر تحميل السرقات');
      const now = Date.now();
      const steals: { thiefUid: string; targetBoatId: string; maxStealable: number; elapsedMs: number }[] = [];
      for (const game of games ?? []) {
        const boats = (game.state as Record<string, Json | undefined>)?.boats;
        if (!Array.isArray(boats)) continue;
        for (const boat of boats) {
          const steal = (boat as Record<string, Json | undefined>)?._steal as Record<string, Json | undefined> | undefined;
          if (steal && steal.targetUid === context.userId) steals.push({ thiefUid: game.user_id, targetBoatId: String(steal.targetBoatId ?? ''), maxStealable: Number(steal.max ?? 0), elapsedMs: Math.max(0, now - Number(steal.startedTs ?? now)) });
        }
      }
      if (!steals.length) return { steals: [] };
      const { data: names } = await supabaseAdmin.from('profiles').select('id,display_name').in('id', steals.map(s => s.thiefUid));
      return { steals: steals.map(s => ({ ...s, thiefName: cleanText(names?.find(n => n.id === s.thiefUid)?.display_name ?? 'لاعب') })) };
    }
    let hiddenIds = new Set<string>();
    // Gameplay visibility is deliberately projected, never a player's entire snapshot.
    if (data.action === 'searchPlayers' || data.action === 'getPlayers' || data.action === 'getIsland') {
      // Owner and staff accounts are hidden from rankings, search and island visits.
      const [{ data: ownerRows }, { data: staffRows }] = await Promise.all([supabaseAdmin.from('user_roles').select('user_id').eq('role', 'admin'), supabaseAdmin.from('admin_staff').select('user_id')]);
      hiddenIds = new Set([...(ownerRows ?? []), ...(staffRows ?? [])].map(r => r.user_id));
    }
    if (data.action === 'searchPlayers') {
      const q = String(payload.query).replace(/\s+/g, ' ').trim();
      const esc = (v: string) => v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
      const base = supabaseAdmin.from('profiles').select('id,display_name,player_number');
      const { data: rows, error: searchError } = /^\d{1,12}$/.test(q)
        ? await base.eq('player_number', Number(q)).limit(1)
        : await base.ilike('display_name', `${q.replace(/[\\%_]/g, m => '\\' + m)}%`).order('display_name').limit(20);
      if (searchError) throw new Error('تعذر البحث');
      const ids = (rows ?? []).map(r => r.id);
      const { data: games } = ids.length ? await supabaseAdmin.from('player_games').select('user_id,state').eq('banned', false).in('user_id', ids) : { data: [] };
      const { data: memberships } = ids.length ? await supabaseAdmin.from('game_tribe_members').select('player_id,tribe_id').in('player_id', ids) : { data: [] };
      const tribeIds = [...new Set((memberships ?? []).map(m => m.tribe_id))];
      const tribeRows: { id: string; name: string; logo: string }[] = [];
      for (let offset = 0; offset < tribeIds.length; offset += 200) {
        const { data: tribeBatch, error: tribeError } = await supabaseAdmin.from('game_tribes').select('id,name,logo').in('id', tribeIds.slice(offset, offset + 200));
        if (tribeError) throw new Error('تعذر تحميل اللاعبين');
        tribeRows.push(...(tribeBatch ?? []));
      }
      const tribeFor = (uid: string) => { const tid = memberships?.find(m => m.player_id === uid)?.tribe_id; const t = tid ? tribeRows?.find(r => r.id === tid) : null; return t ? { id: t.id, name: esc(t.name), logo: t.logo } : null; };
      return (rows ?? []).filter(r => !hiddenIds.has(r.id) && games?.some(g => g.user_id === r.id)).map(r => ({ id: r.id, num: r.player_number, name: esc(r.display_name), coins: Number(((games?.find(g => g.user_id === r.id)?.state ?? {}) as Record<string, Json>).totalEarned ?? 0), tribe: tribeFor(r.id), self: r.id === context.userId }));
    }
    if (data.action === 'getPlayers' || data.action === 'getIsland') {
      const query = supabaseAdmin.from('player_games').select('user_id,state').eq('banned', false);
      // Stable bounded ranking batches read earnings only, never full snapshots.
      const rankingGames: { user_id: string; state: Json }[] = [];
      if (data.action === 'getPlayers') {
        const batchSize = 200;
        for (let offset = 0; ; offset += batchSize) {
          const { data: batch, error } = await supabaseAdmin.from('player_games')
            .select('user_id,totalEarned:state->totalEarned').eq('banned', false)
            .neq('user_id', context.userId).order('user_id').range(offset, offset + batchSize - 1);
          if (error) throw new Error('تعذر تحميل اللاعبين');
          for (const row of batch ?? []) {
            if (!hiddenIds.has(row.user_id)) rankingGames.push({ user_id: row.user_id, state: { totalEarned: Number(row.totalEarned ?? 0) } });
          }
          if ((batch ?? []).length < batchSize) break;
        }
      }
      const { data: games, error: readError } = data.action === 'getIsland'
        ? await query.eq('user_id', String(payload.targetUid)).limit(1)
        : { data: rankingGames, error: null };
      if (readError) throw new Error('تعذر تحميل اللاعبين');
      const ids = (games ?? []).map(g => g.user_id).filter(id => !hiddenIds.has(id) || id === context.userId);
      if (!ids.length) return data.action === 'getIsland' ? null : [];
      const profiles: { id: string; display_name: string; player_number: number }[] = [];
      const memberships: { player_id: string; tribe_id: string }[] = [];
      for (let offset = 0; offset < ids.length; offset += 200) {
        const batchIds = ids.slice(offset, offset + 200);
        const [{ data: profileBatch, error: profileError }, { data: memberBatch, error: memberError }] = await Promise.all([
          supabaseAdmin.from('profiles').select('id,display_name,player_number').in('id', batchIds),
          data.action === 'getPlayers' ? supabaseAdmin.from('game_tribe_members').select('player_id,tribe_id').in('player_id', batchIds) : Promise.resolve({ data: [], error: null }),
        ]);
        if (profileError || memberError) throw new Error('تعذر تحميل اللاعبين');
        profiles.push(...(profileBatch ?? []));
        memberships.push(...(memberBatch ?? []));
      }
      const tribeIds = [...new Set((memberships ?? []).map(m => m.tribe_id))];
      const tribeRows: { id: string; name: string; logo: string }[] = [];
      for (let offset = 0; offset < tribeIds.length; offset += 200) {
        const { data: tribeBatch, error: tribeError } = await supabaseAdmin.from('game_tribes').select('id,name,logo').in('id', tribeIds.slice(offset, offset + 200));
        if (tribeError) throw new Error('تعذر تحميل اللاعبين');
        tribeRows.push(...(tribeBatch ?? []));
      }
      const tribeFor = (uid: string) => { const tid = memberships?.find(m => m.player_id === uid)?.tribe_id; const t = tid ? tribeRows?.find(r => r.id === tid) : null; return t ? { id: t.id, name: escape(t.name), logo: t.logo } : null; };
      const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
      const project = (game: typeof games[number]) => {
        const state = game.state as Record<string, Json | undefined>;
        const name = escape(profiles?.find(p => p.id === game.user_id)?.display_name ?? 'اللاعب');
        const num = profiles?.find(p => p.id === game.user_id)?.player_number ?? null;
        if (data.action === 'getPlayers') return { id: game.user_id, num, name, coins: Number(state.totalEarned ?? 0), profilePic: null, tribe: tribeFor(game.user_id) };
        const fields = ['id', 'type', 'fishing', 'fishCount', 'upgradeLevel', 'customName', '_health', '_healthTs', 'hasMurshid', 'hasSailor', 'hasLucky', 'hasPolice', 'hasThief', 'murshidUntil', 'sailorUntil', 'luckyUntil', 'policeUntil', 'thiefUntil'];
        const boats = Array.isArray(state.boats) ? state.boats.filter((b): b is Record<string, Json | undefined> => Boolean(b) && typeof b === 'object' && !Array.isArray(b)).map(boat => Object.fromEntries(fields.filter(k => boat[k] !== undefined).map(k => [k, k === 'customName' ? escape(String(boat[k])) : boat[k]]))) : [];
        return { uid: game.user_id, num, name, boats, activeBg: state.activeBg, activeBgExpiry: state.activeBgExpiryMs, warBgType: state._ownWarBgType, warBgExpiry: state._ownWarBgExpiry, signMessage: state._ownSignMessage, signExpiry: state._ownSignExpiry, signAttackerName: state._ownSignAttackerName, signAttackerUid: state._ownSignAttackerUid };
      };
      const visible = (games ?? []).filter(g => ids.includes(g.user_id));
      return data.action === 'getIsland' ? project(visible[0]) : visible.map(project);
    }
    if (data.action === 'giftBackgroundToFriend') {
      const { data: gift, error: giftError } = await supabaseAdmin.rpc('gift_background', { p_actor: context.userId, p_target: String(payload.targetUid), p_bg: String(payload.bgId), p_request: data.requestId });
      if (giftError) {
        console.error('Background gift rejected', giftError.message);
        throw new Error(giftError.message.includes('do not own') ? 'do not own — ليس لديك هذه الخلفية' : giftError.message.includes('suspended') ? 'الحساب موقوف' : 'تعذر إرسال الخلفية');
      }
      return gift;
    }
    if (data.action === 'upgradeTribeShip') {
      const { data: up, error: upError } = await supabaseAdmin.rpc('upgrade_tribe_ship', { p_actor: context.userId, p_boat: String(payload.boatId), p_request: data.requestId });
      if (upError) {
        const m: Record<string, string> = { 'Not in a tribe': 'يجب الانضمام إلى قبيلة أولاً', 'Tribe level low': 'مستوى قبيلتك غير كافٍ', 'Donation low': 'تبرعاتك في القبيلة غير كافية', 'Insufficient coins': 'ليس لديك ذهب كافٍ', 'Insufficient gems': 'ليس لديك أحجار كافية', 'Ship not ready': 'أوقف الصيد أولاً ثم رقِّ السفينة', 'Max level': 'لقد وصلت لأقصى مستوى للسفينة', 'Account suspended': 'الحساب موقوف' };
        throw new Error(Object.entries(m).find(([k]) => upError.message.includes(k))?.[1] ?? 'تعذرت الترقية');
      }
      return up;
    }
    if (data.action === 'createTribe' || data.action === 'getTribe' || data.action === 'leaveTribe') {
      const { data: tribeResult, error: tribeError } = await supabaseAdmin.rpc('tribe_transaction', {
        p_actor: context.userId, p_action: data.action, p_payload: payload, p_request: data.requestId,
      });
      if (tribeError) {
        console.error('Tribe transaction rejected', tribeError.message);
        const tribeErrors: Record<string, string> = { 'Already in tribe': 'لديك قبيلة بالفعل', 'Invalid tribe name': 'اسم القبيلة غير صالح', 'Not in a tribe': 'لست في قبيلة', 'Duplicate request': 'تم تنفيذ هذا الطلب من قبل' };
        const msg = tribeError.message.includes('Insufficient') ? 'رصيد غير كافٍ لإنشاء قبيلة' : tribeError.message.includes('duplicate key') ? 'اسم القبيلة مستخدم من قبل' : tribeErrors[tribeError.message] ?? 'تعذر تنفيذ العملية';
        throw new Error(msg);
      }
      return tribeResult;
    }
    // Stop-theft penalty: blocks stealing with ANY of the thief's ships, never fishing.
    if (data.action === 'startSteal') {
      const { data: penalty } = await supabaseAdmin
        .from('game_steal_penalties')
        .select('boat_id,penalty_until')
        .eq('player_id', context.userId)
        .maybeSingle();
      if (penalty) {
        const penaltyUntil = new Date(penalty.penalty_until).getTime();
        if (penaltyUntil > Date.now()) {
          throw new Error(`Boat penalty:${penaltyUntil}`);
        }
      }
    }
    if (data.action === 'buyShield' || data.action === 'useShield') {
      const { data: shield, error: shieldError } = await supabaseAdmin.rpc('game_shield', { p_actor: context.userId, p_action: data.action, p_key: String(payload.itemKey), p_request: data.requestId });
      if (shieldError) throw new Error(shieldError.message.includes('Shield already active') ? 'لديك درع مفعّل؛ لا يمكنك استخدام درع آخر أو تمديد الوقت حتى تنتهي الحماية.' : shieldError.message.includes('Insufficient') ? 'رصيد غير كافٍ لشراء الدرع' : shieldError.message.includes('Missing shield') ? 'لا تملك هذا الدرع' : 'تعذر تنفيذ عملية الدرع');
      if (shield && typeof shield === 'object' && !Array.isArray(shield)) return { ...shield, serverNow: Date.now() };
      return shield;
    }
    const { data: result, error } = await supabaseAdmin.rpc('game_transaction', {
      p_actor: context.userId, p_player: playerId, p_action: data.action,
      p_payload: payload, p_request: data.requestId,
    });
    if (error) {
      console.error('Game transaction rejected', error.message);
      if (error.message === 'Target shielded') throw new Error('هذا اللاعب محمي بدرع؛ لا يمكنك مهاجمته الآن.');
      const safeErrors: Record<string, string> = { 'No weapon': 'لا تملك هذا السلاح', 'Need three eligible fishing ships': 'لا يمكنك الهجوم! يجب أن تمتلك 3 سفن من المستوى السادس فما فوق، وجميعها في رحلات الصيد.', 'Too fast': 'انتظر قليلاً ثم حاول مرة أخرى', 'Already active': 'هذا الطاقم مفعّل بالفعل', 'Already full health': 'السفينة بصحة كاملة', 'Ship health full': 'السفينة بصحة كاملة', 'Ship not ready': 'أوقف الصيد وتحقق من صحة السفينة', 'Ships must be fishing': 'يجب إرسال جميع سفنك للصيد أولاً', 'No gift': 'لا توجد هدية متاحة', 'Monster already defeated': 'تم هزيمة الوحش؛ عد غداً', 'Too many requests': 'طلبات سريعة جداً؛ انتظر قليلاً', 'Repair cooldown': 'انتظر 8 ثواني بعد الإصلاح قبل الهجوم', 'Low ship health': 'صحة السفينة غير كافية للصيد', 'Ship busy': 'هذه السفينة مشغولة حالياً', 'Target not fishing': 'سفينة الهدف لا تصطاد حالياً', 'Nothing to steal': 'لا توجد أسماك تُسرق بعد', 'Too early': 'أكمل وقت السرقة أولاً', 'No active steal': 'No active steal', 'Invalid target': 'هدف غير صالح' };
      const message = error.message.includes('Insufficient') ? 'Insufficient — رصيد غير كافٍ' : error.message.includes('suspended') ? 'الحساب موقوف' : error.message.includes('already claimed') ? 'already claimed — تم استلام المكافأة من قبل' : error.message === 'Task not completed' ? 'لم تكتمل شروط المهمة بعد' : error.message === 'Task service unavailable' ? 'هذه المهمة تنتظر تفعيل خدمتها' : error.message === 'Task tier locked' ? 'استلم مهام المجموعة السابقة أولاً' : safeErrors[error.message] ?? 'تعذر تنفيذ العملية؛ تحقق من المخزون أو حالة السفينة';
      throw new Error(message);
    }
    if (data.action === 'load' && result && typeof result === 'object' && !Array.isArray(result)) {
      const {error:activityError}=await supabaseAdmin.from('player_games').update({last_active_at:new Date().toISOString()}).eq('user_id',context.userId).or(`last_active_at.is.null,last_active_at.lt.${new Date(Date.now()-300000).toISOString()}`);
      if(activityError) throw new Error('تعذر تحديث نشاط اللاعب');
      const { data: staff } = await context.supabase.from('admin_staff').select('user_id').eq('user_id',context.userId).maybeSingle();
      const { data: profile, error: profileError } = await supabaseAdmin.from('profiles').select('avatar_url,display_name,player_number').eq('id', context.userId).single();
      if (profileError) throw new Error('تعذر تحميل الاسم والصورة؛ حاول مجدداً');
      const { data: stealPenalty } = await supabaseAdmin
        .from('game_steal_penalties')
        .select('boat_id,penalty_until')
        .eq('player_id', context.userId)
        .maybeSingle();
      const penaltyUntil = stealPenalty ? new Date(stealPenalty.penalty_until).getTime() : 0;
      let baseState = result.state as Record<string, Json> | undefined;
      // Task facts stored outside the snapshot, only while the steal task is still unclaimed.
      if (baseState && typeof baseState === 'object' && !Array.isArray(baseState) && !(baseState.claimedTasks as Record<string, Json> | undefined)?.stealFish) {
        const { data: facts } = await supabaseAdmin.rpc('game_task_facts', { p_player: context.userId, s: {} as Json });
        const f = facts as Record<string, Json> | null;
        if (f) baseState = { ...baseState, successfulSteals: Math.max(Number(baseState.successfulSteals ?? 0), Number(f.successfulSteals ?? 0)) };
      }
      const state = baseState && typeof baseState === 'object' && !Array.isArray(baseState)
        ? { ...baseState, profilePic: profile?.avatar_url || null, username: profile?.display_name || 'اللاعب', stealPenalty: penaltyUntil > Date.now() ? { boatId: stealPenalty?.boat_id, until: penaltyUntil } : null }
        : result.state;
      return { ...result, state, uid: context.userId, playerNumber: profile?.player_number ?? null, admin: Boolean(result.admin || staff), serverNow: Date.now() };
    }
    if (monsterOpen && result && typeof result === 'object' && !Array.isArray(result)) return { ...result, schedule: monsterOpen, serverNow: Date.now() };
    // Server clock lets countdowns ignore changes to the player's device time.
    if (result && typeof result === 'object' && !Array.isArray(result) && !('serverNow' in result)) return { ...result, serverNow: Date.now() };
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