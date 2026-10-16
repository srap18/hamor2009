import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Json } from '@/integrations/supabase/types';

const permissionKeys = ['players','rewards','sanctions','events','logs'] as const;
const currency = z.enum(['coins','balance','topaz','ruby','emerald']);
const reward = z.object({ type: z.enum(['currency','bg']), key: z.string().min(1).max(50), amount: z.number().int().min(1).max(1000000) }).strict();
const reason = z.string().trim().min(3).max(200);
const request = z.object({ action:z.enum(['grant','sanction','chat:mute','chat:unmute','staff:save','staff:remove','event:create','event:toggle','ban:apply','ban:lift','device:ban','device:unban','ip:unban','player:rename','player:email']), playerId:z.string().uuid().optional(), email:z.string().trim().email().max(254).optional(), requestId:z.string().uuid(), payload:z.record(z.unknown()) }).strict();
const schemas: Record<string,z.ZodTypeAny> = {
  grant:z.object({type:z.enum(['currency','crew','weapon','toolbox','bg']),key:z.string().min(1).max(50),amount:z.number().int().min(0).max(1000000000),mode:z.enum(['add','set']),reason}).strict().refine(v => v.type!=='currency'||currency.safeParse(v.key).success),
  sanction:z.object({kind:z.enum(['warning','ban','unban']),reason}).strict(),
  'chat:mute':z.object({hours:z.number().int().min(1).max(8760),reason}).strict(),
  'chat:unmute':z.object({hours:z.number().int().min(1).max(8760),reason}).strict(),
  'staff:save':z.object({role:z.enum(['manager','moderator']),permissions:z.array(z.enum(permissionKeys)).min(1).max(5),reason}).strict(),
  'staff:remove':z.object({reason}).strict(),
  'event:create':z.object({title:z.string().trim().min(2).max(80),description:z.string().max(500),reward,startsAt:z.string().datetime(),endsAt:z.string().datetime(),reason}).strict(),
  'event:toggle':z.object({eventId:z.string().uuid(),active:z.boolean(),reason}).strict(),
  'ban:apply':z.object({kind:z.enum(['temporary','permanent','hard']),hours:z.number().int().min(1).max(8760).optional(),reason}).strict(),
  'ban:lift':z.object({reason}).strict(),
  'device:ban':z.object({device:z.string().min(32).max(128),reason}).strict(),
  'device:unban':z.object({device:z.string().min(32).max(128),reason}).strict(),
  'ip:unban':z.object({ip:z.string().min(1).max(64),reason}).strict(),
  'player:rename':z.object({name:z.string().trim().min(2).max(20),reason}).strict(),
  'player:email':z.object({email:z.string().trim().toLowerCase().email().max(254),reason}).strict(),
};
// Removes every chat message (global, tribe, private) sent by a muted or banned player.
async function purgeChat(admin:any,player:string){ const {error}=await admin.from('game_chat_messages').delete().eq('sender_id',player); if(error) throw new Error('تم الإجراء لكن تعذر حذف رسائل اللاعب؛ أعد المحاولة'); }
async function audit(admin:any,actor:string,player:string,action:string,requestId:string,details:Record<string,unknown>){ await admin.from('game_audit').insert({actor_id:actor,player_id:player,action,request_id:requestId,details,result:{ok:true}}); }
export const panelOverview = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context}) => {
  const [owner,staff] = await Promise.all([context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'}),context.supabase.from('admin_staff').select('role,permissions').eq('user_id',context.userId).maybeSingle()]);
  if(owner.error || staff.error || (!owner.data && !staff.data)) throw new Error('غير مصرح لك بدخول لوحة الإدارة');
  const allowed=owner.data ? [...permissionKeys,'staff'] : staff.data?.permissions ?? [];
  const can=(p:string)=>allowed.includes(p);
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const [profiles,games,audit,catalog,team,sanctions,events,roles,profileCount,banCount,eventCount,auditCount,activeCount] = await Promise.all([
    supabaseAdmin.from('profiles').select('id,display_name,avatar_url,created_at').order('created_at',{ascending:false}).limit(500),
    can('players')||can('rewards')||can('sanctions') ? supabaseAdmin.from('player_games').select('*').limit(500) : Promise.resolve({data:[],error:null}),
    can('logs') ? supabaseAdmin.from('game_audit').select('id,actor_id,player_id,action,details,created_at').order('created_at',{ascending:false}).limit(200) : Promise.resolve({data:[],error:null}),
    supabaseAdmin.from('game_catalog').select('data').eq('id','original').single(),
    can('staff') ? supabaseAdmin.from('admin_staff').select('*') : Promise.resolve({data:[],error:null}),
    can('sanctions') ? supabaseAdmin.from('admin_sanctions').select('*').order('created_at',{ascending:false}).limit(100) : Promise.resolve({data:[],error:null}),
    can('events') ? supabaseAdmin.from('game_events').select('*').order('created_at',{ascending:false}).limit(100) : Promise.resolve({data:[],error:null}),
    can('staff') ? supabaseAdmin.from('user_roles').select('user_id,role').eq('role','admin') : Promise.resolve({data:[],error:null}),
    supabaseAdmin.from('profiles').select('id',{count:'exact',head:true}),
    can('players')||can('rewards')||can('sanctions') ? supabaseAdmin.from('player_games').select('user_id',{count:'exact',head:true}).eq('banned',true) : Promise.resolve({count:null,error:null}),
    can('events') ? supabaseAdmin.from('game_events').select('id',{count:'exact',head:true}).eq('active',true).lte('starts_at',new Date().toISOString()).gt('ends_at',new Date().toISOString()) : Promise.resolve({count:null,error:null}),
    can('logs') ? supabaseAdmin.from('game_audit').select('id',{count:'exact',head:true}) : Promise.resolve({count:null,error:null}),
    supabaseAdmin.from('player_games').select('user_id',{count:'exact',head:true}).gte('last_active_at',new Date(Date.now()-86400000).toISOString()),
  ]);
  if([profiles,games,audit,catalog,team,sanctions,events,roles,profileCount,banCount,eventCount,auditCount,activeCount].some(r=>r.error)) throw new Error('تعذر تحميل لوحة الإدارة؛ حاول مجددًا');
  const staffEmails = can('staff') ? await Promise.all((team.data??[]).map(async member=>{const {data,error}=await supabaseAdmin.auth.admin.getUserById(member.user_id);if(error)throw new Error('تعذر تحميل بريد فريق الإدارة');return {userId:member.user_id,email:data.user?.email??''};})) : [];
  const mutes=can('sanctions') ? await supabaseAdmin.from('game_chat_mutes').select('*') : {data:[],error:null};
  if(mutes.error) throw new Error('تعذر تحميل حالات كتم الشات');
  // Always include every currently sanctioned player, even outside the newest-500 window.
  let allProfiles=profiles.data??[]; let allGames=games.data??[];
  if(can('players')||can('rewards')||can('sanctions')){
    const nowIso=new Date().toISOString();
    const [bannedGames,activeBans]=await Promise.all([
      supabaseAdmin.from('player_games').select('user_id').eq('banned',true),
      supabaseAdmin.from('game_bans').select('player_id').or(`banned_until.is.null,banned_until.gt.${nowIso}`),
    ]);
    if(bannedGames.error||activeBans.error) throw new Error('تعذر تحميل الحسابات المعاقبة');
    const ids=new Set<string>([...(bannedGames.data??[]).map(r=>r.user_id),...(activeBans.data??[]).map(r=>r.player_id),...(mutes.data??[]).filter(m=>new Date(m.muted_until).getTime()>Date.now()).map(m=>m.player_id)]);
    const haveP=new Set(allProfiles.map(p=>p.id)); const haveG=new Set(allGames.map(g=>g.user_id));
    const missP=[...ids].filter(id=>!haveP.has(id)); const missG=[...ids].filter(id=>!haveG.has(id));
    const [xp,xg]=await Promise.all([
      missP.length?supabaseAdmin.from('profiles').select('id,display_name,avatar_url,created_at').in('id',missP):Promise.resolve({data:[],error:null}),
      missG.length?supabaseAdmin.from('player_games').select('*').in('user_id',missG):Promise.resolve({data:[],error:null}),
    ]);
    if(xp.error||xg.error) throw new Error('تعذر تحميل الحسابات المعاقبة');
    allProfiles=[...allProfiles,...(xp.data??[])]; allGames=[...allGames,...(xg.data??[])];
    // Every displayed profile must have its game row; the unordered 500-row window can miss newer players.
    const haveG2=new Set(allGames.map(g=>g.user_id));
    const missG2=allProfiles.map(p=>p.id).filter(id=>!haveG2.has(id));
    for(let i=0;i<missG2.length;i+=200){
      const chunk=missG2.slice(i,i+200);
      const {data:extra,error:extraError}=await supabaseAdmin.from('player_games').select('*').in('user_id',chunk);
      if(extraError) throw new Error('تعذر تحميل بيانات بعض اللاعبين');
      allGames=[...allGames,...(extra??[])];
    }
  }
  return {userId:context.userId,owner:Boolean(owner.data),permissions:allowed,profiles:allProfiles,games:allGames,audit:audit.data??[],catalog:catalog.data?.data,staff:team.data??[],staffEmails,sanctions:sanctions.data??[],mutes:mutes.data??[],events:events.data??[],owners:roles.data?.map(r=>r.user_id)??[],counts:{players:profileCount.count,active:activeCount.count,banned:banCount.count,events:eventCount.count,audit:auditCount.count}};
});
export const panelSearch = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({q:z.string().trim().min(1).max(40)}).parse(input)).handler(async ({data,context})=>{
  const [owner,staff]=await Promise.all([context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'}),context.supabase.from('admin_staff').select('permissions').eq('user_id',context.userId).maybeSingle()]);
  const perms=owner.data?[...permissionKeys]:(staff.data?.permissions??[]);
  if(!perms.some(p=>['players','rewards','sanctions'].includes(p))) throw new Error('غير مصرح لك بالبحث عن اللاعبين');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const term=data.q.replace(/[%_,.\\()"]/g,'');
  if(!term) return {players:[]};
  const {data:players,error}=await supabaseAdmin.from('profiles').select('id,display_name,avatar_url,created_at').ilike('display_name',`%${term}%`).order('created_at',{ascending:false}).limit(50);
  if(error) throw new Error('تعذر البحث عن اللاعبين');
  const ids=(players??[]).map(p=>p.id);
  const {data:games,error:gamesError}=ids.length?await supabaseAdmin.from('player_games').select('*').in('user_id',ids):{data:[],error:null};
  if(gamesError) throw new Error('تعذر تحميل بيانات اللاعبين');
  return {players:players??[],games:games??[]};
});
export const panelAction = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>request.parse(input)).handler(async ({data,context})=>{
  const schema=schemas[data.action]; if(!schema) throw new Error('عملية غير متاحة');
  const parsed=schema.safeParse(data.payload); if(!parsed.success) throw new Error('تحقق من الحقول والسبب والقيم المطلوبة');
  if((['grant','sanction','chat:mute','chat:unmute','player:rename','player:email'].includes(data.action)||/^(ban|device|ip):/.test(data.action))&&!data.playerId) throw new Error('اختر اللاعب أولًا');
  if(data.action.startsWith('staff:')&&!data.email) throw new Error('أدخل البريد الإلكتروني أولًا');
  const permission=data.action.startsWith('staff:')?'staff':data.action.startsWith('event:')?'events':data.action==='grant'?'rewards':'sanctions';
  const {data:allowed,error:checkError}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:permission});
  if(checkError||!allowed) throw new Error('ليس لديك صلاحية لتنفيذ هذه العملية');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  let target=data.playerId??context.userId;
  if(data.action==='player:rename'){
    const p=parsed.data as {name:string;reason:string};
    const {error}=await supabaseAdmin.from('profiles').update({display_name:p.name}).eq('id',target);
    if(error) throw new Error('الاسم غير مسموح أو مستخدم: من 2 إلى 20 حرفًا بدون رموز');
    const {data:saved}=await supabaseAdmin.from('profiles').select('display_name').eq('id',target).single();
    await audit(supabaseAdmin,context.userId,target,'admin:rename',data.requestId,{name:saved?.display_name,reason:p.reason});
    return {ok:true,name:saved?.display_name};
  }
  if(data.action==='player:email'){
    const p=parsed.data as {email:string;reason:string};
    const {error}=await supabaseAdmin.auth.admin.updateUserById(target,{email:p.email,email_confirm:true});
    if(error) throw new Error(/already|exists|registered/i.test(error.message)?'هذا البريد مستخدم في حساب آخر':'تعذر تغيير البريد');
    await audit(supabaseAdmin,context.userId,target,'admin:email',data.requestId,{reason:p.reason});
    return {ok:true};
  }
  if(data.action.startsWith('chat:')) {
    const {data:result,error}=await supabaseAdmin.rpc('moderate_game_chat',{p_actor:context.userId,p_player:target,p_mute:data.action==='chat:mute',p_hours:Number(parsed.data.hours),p_reason:String(parsed.data.reason),p_request:data.requestId});
    if(error) throw new Error(/[\u0600-\u06ff]/.test(error.message)?error.message:'تعذر حفظ إجراء الشات');
    if(data.action==='chat:mute') await purgeChat(supabaseAdmin,target);
    return result;
  }
  if(/^(ban|device|ip):/.test(data.action)) {
    const payload={...(parsed.data as Record<string,unknown>)};
    const isBan=data.action==='ban:apply';
    if(isBan&&payload.kind==='temporary'&&!payload.hours) throw new Error('حدد مدة الحظر المؤقت');
    const {data:u}=await supabaseAdmin.auth.admin.getUserById(target);
    if(isBan&&payload.kind==='hard') payload.email=u.user?.email??'';
    const {data:result,error}=await supabaseAdmin.rpc('game_ban_admin' as never,{p_actor:context.userId,p_player:target,p_action:data.action,p_payload:payload as Json,p_request:data.requestId} as never);
    if(error) throw new Error(/[\u0600-\u06ff]/.test(error.message)?error.message:'تعذر حفظ الحظر');
    // Sign-in block at the account level too, matching the game ban.
    if(isBan||data.action==='ban:lift'){
      const ban_duration=data.action==='ban:lift'?'none':payload.kind==='temporary'?`${payload.hours}h`:'876000h';
      const {error:authError}=await supabaseAdmin.auth.admin.updateUserById(target,{ban_duration} as never);
      if(authError) throw new Error('حُفظ الحظر في اللعبة لكن تعذر تحديث تسجيل الدخول؛ أعد المحاولة');
    }
    return result;
  }
  if(data.action.startsWith('staff:')) {
    let found: {id:string;email_confirmed_at?:string}|undefined;
    for(let page=1;!found;page++) {
      const {data:users,error}=await supabaseAdmin.auth.admin.listUsers({page,perPage:1000});
      if(error) throw new Error('تعذر البحث عن الحساب');
      found=users.users.find(u=>u.email?.toLowerCase()===data.email?.toLowerCase());
      if(users.users.length<1000)break;
    }
    if(!found) throw new Error('لا يوجد حساب مسجل بهذا البريد');
    if(!found.email_confirmed_at) throw new Error('يجب تأكيد البريد الإلكتروني قبل منح الصلاحيات');
    target=found.id;
  }
  const {data:result,error}=await supabaseAdmin.rpc('admin_transaction',{p_actor:context.userId,p_player:target,p_action:data.action,p_payload:parsed.data as Json,p_request:data.requestId});
  if(error) throw new Error(/[\u0600-\u06ff]/.test(error.message)?error.message:'تعذر حفظ العملية؛ تحقق من القيم وحاول مجددًا');
  return result;
});
export const playerEvents = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context})=>{
  const [events,claims]=await Promise.all([context.supabase.from('game_events').select('*').eq('active',true).order('starts_at',{ascending:false}),context.supabase.from('game_event_claims').select('event_id').eq('player_id',context.userId)]);
  if(events.error||claims.error) throw new Error('تعذر تحميل الفعاليات');
  return {events:events.data,claimed:claims.data.map(c=>c.event_id)};
});
export const claimEvent = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({eventId:z.string().uuid(),requestId:z.string().uuid()}).strict().parse(input)).handler(async ({context,data})=>{
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:result,error}=await supabaseAdmin.rpc('claim_game_event',{p_actor:context.userId,p_event:data.eventId,p_request:data.requestId});
  if(error) throw new Error(/[\u0600-\u06ff]/.test(error.message)?error.message:'تعذر استلام الجائزة');
  return result;
});const competitionSchemas: Record<string,z.ZodTypeAny> = {
  'competition:create':z.object({title:z.string().trim().min(2).max(80),description:z.string().max(500),metric:z.enum(['fishSold','fishCaught','fishType','attackDamage','attackCount','monsterDamage']),fishKey:z.string().max(50).optional(),winners:z.number().int().min(1).max(100),reward,startsAt:z.string().datetime(),endsAt:z.string().datetime(),reason}).strict(),
  'competition:toggle':z.object({competitionId:z.string().uuid(),active:z.boolean(),reason}).strict(),
  'competition:settle':z.object({competitionId:z.string().uuid(),reason}).strict(),
};
export const competitionAction = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({action:z.enum(['competition:create','competition:toggle','competition:settle']),requestId:z.string().uuid(),payload:z.record(z.unknown())}).strict().parse(input)).handler(async ({data,context})=>{
  const parsed=competitionSchemas[data.action].safeParse(data.payload); if(!parsed.success) throw new Error('تحقق من بيانات المنافسة والسبب');
  const {data:allowed,error:checkError}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'events'});
  if(checkError||!allowed) throw new Error('ليس لديك صلاحية لتنفيذ هذه العملية');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:result,error}=await supabaseAdmin.rpc('competition_admin',{p_actor:context.userId,p_action:data.action,p_payload:parsed.data as Json,p_request:data.requestId});
  if(error) throw new Error(/[\u0600-\u06ff]/.test(error.message)?error.message:'تعذر حفظ المنافسة');
  return result;
});
export const listCompetitions = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context})=>{
  const {data:list,error}=await context.supabase.from('game_competitions').select('*').order('ends_at',{ascending:false}).limit(30);
  if(error) throw new Error('تعذر تحميل المنافسات');
  const boards=await Promise.all(list.map(async c=>{const {data:rows,error:e}=await context.supabase.rpc('competition_scores',{p_comp:c.id});if(e)throw new Error('تعذر تحميل الترتيب');return {...c,board:(rows??[]).slice(0,50),mine:(rows??[]).findIndex(r=>r.player_id===context.userId)+1,myScore:(rows??[]).find(r=>r.player_id===context.userId)?.score??0};}));
  return {userId:context.userId,competitions:boards};
});
export const deleteCompetition = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({competitionId:z.string().uuid(),reason:z.string().trim().min(3).max(200),requestId:z.string().uuid()}).strict().parse(input)).handler(async ({data,context})=>{
  const {data:allowed,error:checkError}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'events'});
  if(checkError||!allowed) throw new Error('ليس لديك صلاحية لتنفيذ هذه العملية');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:result,error}=await supabaseAdmin.rpc('competition_delete',{p_actor:context.userId,p_comp:data.competitionId,p_request:data.requestId});
  if(error) throw new Error(/[؀-ۿ]/.test(error.message)?error.message:'تعذر حذف المنافسة');
  return result;
});

const codeReward = z.object({ type: z.enum(['currency','crew','weapon','toolbox','bg']), key: z.string().min(1).max(50), amount: z.number().int().min(1).max(1000000000) }).strict();
const codeSchemas: Record<string,z.ZodTypeAny> = {
  'code:create':z.object({code:z.string().trim().regex(/^[A-Za-z0-9_-]{3,32}$/),rewards:z.array(codeReward).min(1).max(20),maxUses:z.number().int().min(0).max(1000000),expiresAt:z.string().datetime().optional(),reason}).strict(),
  'code:toggle':z.object({codeId:z.string().uuid(),active:z.boolean(),reason}).strict(),
  'code:delete':z.object({codeId:z.string().uuid(),reason}).strict(),
};
export const codeAction = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({action:z.enum(['code:create','code:toggle','code:delete']),requestId:z.string().uuid(),payload:z.record(z.unknown())}).strict().parse(input)).handler(async ({data,context})=>{
  const parsed=codeSchemas[data.action].safeParse(data.payload); if(!parsed.success) throw new Error('تحقق من الكود والجوائز والسبب');
  const {data:allowed,error:checkError}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'rewards'});
  if(checkError||!allowed) throw new Error('ليس لديك صلاحية لتنفيذ هذه العملية');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:result,error}=data.action==='code:delete'
    ? await supabaseAdmin.rpc('archive_game_codes',{p_actor:context.userId,p_code:String(parsed.data.codeId),p_used_only:false,p_reason:String(parsed.data.reason),p_request:data.requestId})
    : await supabaseAdmin.rpc('code_admin',{p_actor:context.userId,p_action:data.action,p_payload:parsed.data as Json,p_request:data.requestId});
  if(error) throw new Error(/[\u0600-\u06ff]/.test(error.message)?error.message:'تعذر حفظ الكود');
  return result;
});
export const listCodes = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context})=>{
  const {data:allowed,error:checkError}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'rewards'});
  if(checkError||!allowed) throw new Error('ليس لديك صلاحية لعرض الأكواد');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const codes=[];
  for(let offset=0;;offset+=500){
    const {data,error}=await supabaseAdmin.from('game_codes').select('*').order('created_at',{ascending:false}).order('id').range(offset,offset+499);
    if(error) throw new Error('تعذر تحميل الأكواد');
    codes.push(...(data??[])); if((data??[]).length<500)break;
  }
  return {codes,serverNow:new Date().toISOString()};
});

export const codeUsers = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({codeId:z.string().uuid(),page:z.number().int().min(0).default(0)}).strict().parse(input)).handler(async ({context,data})=>{
  const {data:allowed,error:checkError}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'rewards'});
  if(checkError||!allowed) throw new Error('ليس لديك صلاحية لعرض مستخدمي الأكواد');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:rows,error,count}=await supabaseAdmin.from('game_code_redemptions').select('player_id,redeemed_at',{count:'exact'}).eq('code_id',data.codeId).order('redeemed_at',{ascending:false}).order('player_id').range(data.page*50,data.page*50+49);
  if(error) throw new Error('تعذر تحميل مستخدمي الكود');
  const ids=(rows??[]).map(r=>r.player_id);
  const profiles=ids.length?await supabaseAdmin.from('profiles').select('id,display_name,avatar_url,player_number').in('id',ids):{data:[],error:null};
  if(profiles.error) throw new Error('تعذر تحميل أسماء المستخدمين');
  return {total:count??0,users:(rows??[]).map(r=>({...r,name:profiles.data?.find(p=>p.id===r.player_id)?.display_name??'لاعب',avatar:profiles.data?.find(p=>p.id===r.player_id)?.avatar_url,number:profiles.data?.find(p=>p.id===r.player_id)?.player_number}))};
});

export const archiveUsedCodes = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({reason,requestId:z.string().uuid()}).strict().parse(input)).handler(async ({context,data})=>{
  const {data:allowed,error:checkError}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'rewards'});
  if(checkError||!allowed) throw new Error('ليس لديك صلاحية لحذف الأكواد');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  // Generated RPC types omit nullable argument metadata; SQL accepts null for batch archival.
  const {data:result,error}=await supabaseAdmin.rpc('archive_game_codes',{p_actor:context.userId,p_code:null as unknown as string,p_used_only:true,p_reason:data.reason,p_request:data.requestId});
  if(error) throw new Error('تعذر حذف الأكواد المستخدمة');
  return result;
});

const scopeEnum=z.enum(['solo','tribe','server']);
export const getMonsterSchedule = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({scope:scopeEnum}).strict().parse(input)).handler(async ({data,context})=>{
  const {data:allowed}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'events'});
  if(!allowed) throw new Error('ليس لديك صلاحية');
  const {monsterScheduleSchema,monsterWindow,defaultMonsterSchedules,monsterScheduleId}=await import('@/lib/monster-schedule');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:row}=await supabaseAdmin.from('game_catalog').select('data').eq('id',monsterScheduleId(data.scope)).maybeSingle();
  const p=monsterScheduleSchema.safeParse(row?.data); const schedule=p.success?p.data:defaultMonsterSchedules[data.scope];
  let live:{hp:number;maxHp:number;defeated:boolean;participants:number;top:{name:string;damage:number}[]}|null=null;
  if(data.scope==='server'){
    const {data:m}=await supabaseAdmin.from('game_shared_monsters').select('*').eq('id','server').maybeSingle();
    if(m){const {data:hits}=await supabaseAdmin.from('game_monster_hits').select('player_id,damage').eq('monster_id','server').eq('day',m.day).order('damage',{ascending:false}).limit(10);
      const {data:names}=await supabaseAdmin.from('profiles').select('id,display_name').in('id',(hits??[]).map(h=>h.player_id));
      const {count}=await supabaseAdmin.from('game_monster_hits').select('player_id',{count:'exact',head:true}).eq('monster_id','server').eq('day',m.day);
      live={hp:Number(m.hp),maxHp:Number(m.max_hp),defeated:m.defeated,participants:count??0,top:(hits??[]).map(h=>({name:names?.find(n=>n.id===h.player_id)?.display_name??'لاعب',damage:Number(h.damage)}))};}
  }
  return {schedule,window:monsterWindow(schedule,Date.now()),live};
});
export const saveMonsterSchedule = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({scope:scopeEnum,mode:z.enum(['daily','always','closed']),startHour:z.number().int().min(0).max(23),durationHours:z.number().int().min(1).max(24),forceHours:z.number().int().min(0).max(72),maxHp:z.number().int().min(1000).max(1000000000).optional(),gift:z.array(z.object({type:z.enum(['weapon','repair','coins','gem']),key:z.string().min(1).max(50),amount:z.number().int().min(1).max(1000000000)}).strict()).min(1).max(10).optional(),resetMonster:z.boolean().optional(),reason,requestId:z.string().uuid()}).strict().parse(input)).handler(async ({data,context})=>{
  const {data:allowed}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'events'});
  if(!allowed) throw new Error('ليس لديك صلاحية لتنفيذ هذه العملية');
  const {monsterScheduleId}=await import('@/lib/monster-schedule');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const schedule={mode:data.mode,startHour:data.startHour,durationHours:data.durationHours,forceUntil:data.forceHours>0?Date.now()+data.forceHours*3600000:null,...(data.scope!=='solo'&&data.maxHp?{maxHp:data.maxHp}:{}),...(data.scope!=='solo'&&data.gift?{gift:data.gift}:{})};
  const {error}=await supabaseAdmin.from('game_catalog').upsert({id:monsterScheduleId(data.scope),data:schedule as unknown as Json});
  if(error) throw new Error('تعذر حفظ موعد الوحش');
  if(data.resetMonster&&data.scope!=='solo'){
    const hp=data.maxHp??(data.scope==='server'?10000000:2000000);
    const q=supabaseAdmin.from('game_shared_monsters').update({hp,max_hp:hp,defeated:false,updated_at:new Date().toISOString()});
    const {error:e}=await (data.scope==='server'?q.eq('id','server'):q.eq('scope','tribe'));
    if(e) throw new Error('تعذر إعادة الوحش');
    const h=supabaseAdmin.from('game_monster_hits').delete();
    const {error:he}=await (data.scope==='server'?h.eq('monster_id','server'):h.like('monster_id','tribe:%'));
    if(he) throw new Error('تعذر إعادة الوحش');
  }
  await supabaseAdmin.from('game_audit').insert({actor_id:context.userId,player_id:context.userId,action:'panel:monster:schedule',request_id:data.requestId,details:{scope:data.scope,...schedule,reset:!!data.resetMonster,reason:data.reason} as unknown as Json});
  return {ok:true};
});

export const playerDevices = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({playerId:z.string().uuid()}).strict().parse(input)).handler(async ({data,context})=>{
  const {data:allowed}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'sanctions'});
  if(!allowed) throw new Error('ليس لديك صلاحية');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const db=supabaseAdmin as unknown as {from:(t:string)=>any};
  const [{data:devices},{data:ban},{data:bannedDevices},{data:bannedIps},{data:bannedEmails}]=await Promise.all([
    db.from('game_devices').select('*').eq('player_id',data.playerId).order('last_seen',{ascending:false}).limit(50),
    db.from('game_bans').select('*').eq('player_id',data.playerId).maybeSingle(),
    db.from('game_banned_devices').select('*').order('created_at',{ascending:false}).limit(200),
    db.from('game_banned_ips').select('*').order('created_at',{ascending:false}).limit(200),
    db.from('game_banned_emails').select('email,player_id,created_at').order('created_at',{ascending:false}).limit(200),
  ]);
  const list=(devices??[]) as {device_hash:string;ip:string;user_agent:string;first_seen:string;last_seen:string}[];
  const hashes=list.map(d=>d.device_hash); const ips=[...new Set(list.map(d=>d.ip).filter(Boolean))];
  const [{data:sameDevice},{data:sameIp}]=await Promise.all([
    hashes.length?db.from('game_devices').select('device_hash,player_id').in('device_hash',hashes).neq('player_id',data.playerId):Promise.resolve({data:[]}),
    ips.length?db.from('game_devices').select('ip,player_id').in('ip',ips).neq('player_id',data.playerId):Promise.resolve({data:[]}),
  ]);
  const others=[...new Set([...(sameDevice??[]),...(sameIp??[])].map((r:{player_id:string})=>r.player_id))];
  const {data:names}=others.length?await supabaseAdmin.from('profiles').select('id,display_name,player_number').in('id',others):{data:[]};
  const name=(id:string)=>names?.find(n=>n.id===id)?.display_name??'لاعب';
  const banned=new Set((bannedDevices??[]).map((d:{device_hash:string})=>d.device_hash));
  return JSON.parse(JSON.stringify({
    ban,
    devices:list.map(d=>({...d,banned:banned.has(d.device_hash),linked:(sameDevice??[]).filter((x:{device_hash:string})=>x.device_hash===d.device_hash).map((x:{player_id:string})=>({id:x.player_id,name:name(x.player_id)}))})),
    sameIp:[...new Map<string,{id:string;name:string;ip:string}>((sameIp??[]).map((x:{player_id:string;ip:string})=>[x.player_id,{id:x.player_id,name:name(x.player_id),ip:x.ip}])).values()],
    bannedDevices:bannedDevices??[],bannedIps:bannedIps??[],bannedEmails:bannedEmails??[],
  })) as {ban:{kind:string;banned_until:string|null;reason:string}|null;devices:{device_hash:string;ip:string;user_agent:string;first_seen:string;last_seen:string;banned:boolean;linked:{id:string;name:string}[]}[];sameIp:{id:string;name:string;ip:string}[];bannedDevices:{device_hash:string;player_id:string|null}[];bannedIps:{ip:string;player_id:string|null}[];bannedEmails:{email:string;player_id:string|null}[]};
});
export const authPreflight = createServerFn({method:'POST'}).inputValidator((input:unknown)=>z.object({email:z.string().trim().max(254),device:z.string().regex(/^[a-f0-9]{64}$/).optional()}).strict().parse(input)).handler(async ({data})=>{
  const {requestIp,allowRequest}=await import('@/lib/request-ip.server');
  if(!allowRequest('pre:'+(requestIp()||data.email),10,60000)) throw new Error('محاولات كثيرة؛ انتظر دقيقة ثم حاول مجددًا');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:blocked,error}=await supabaseAdmin.rpc('game_signup_blocked' as never,{p_email:data.email,p_device:data.device??'',p_ip:requestIp()} as never);
  if(error) return {blocked:false};
  return {blocked:Boolean(blocked)};
});

const rentalShip=z.object({type:z.enum(['basic','trawler','xship','advanced','speedBoat','bigFishingBoat','ambush','yacht','advancedVessel','iceBoat','navalExpo','dredger','researchCenter','submarine','schooner','sailboat','lightning','fireship','hurricane']),gold:z.number().int().min(0).max(1000000000),balance:z.number().int().min(0).max(100000),enabled:z.boolean()}).strict();
export const getRentalConfig = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context})=>{
  const {data:allowed}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'rewards'});
  if(!allowed) throw new Error('ليس لديك صلاحية');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:row}=await supabaseAdmin.from('game_catalog').select('data').eq('id','rentals').maybeSingle();
  const ships=((row?.data as {ships?:unknown[]}|null)?.ships??[]).map(s=>rentalShip.safeParse(s)).filter(p=>p.success).map(p=>p.data!);
  return {ships};
});
export const saveRentalConfig = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({ships:z.array(rentalShip).max(20),reason,requestId:z.string().uuid()}).strict().parse(input)).handler(async ({data,context})=>{
  const {data:allowed}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'rewards'});
  if(!allowed) throw new Error('ليس لديك صلاحية لتنفيذ هذه العملية');
  const seen=new Set<string>(); for(const s of data.ships){ if(seen.has(s.type)) throw new Error('السفينة مكررة في القائمة'); seen.add(s.type); if(s.enabled&&s.gold<=0&&s.balance<=0) throw new Error('حدد سعرًا بالذهب أو بالرصيد لكل سفينة مفعلة'); }
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {error}=await supabaseAdmin.from('game_catalog').upsert({id:'rentals',data:{ships:data.ships} as unknown as Json});
  if(error) throw new Error('تعذر حفظ إعدادات الاستئجار');
  await supabaseAdmin.from('game_audit').insert({actor_id:context.userId,player_id:context.userId,action:'admin:rentals',request_id:data.requestId,details:{ships:data.ships,reason:data.reason} as unknown as Json,result:{ok:true}});
  return {ok:true};
});

const luckyReward=z.object({type:z.enum(['currency','bg','crew','weapon','toolbox']),key:z.string().min(1).max(50).regex(/^[A-Za-z0-9_]+$/),amount:z.number().int().min(1).max(100000000),name:z.string().max(60)}).strict();
const luckyTiers=z.object({common:z.array(luckyReward).max(10),rare:z.array(luckyReward).max(10),epic:z.array(luckyReward).max(10),legendary:z.array(luckyReward).max(10),mythic:z.array(luckyReward).max(10)}).strict();
export const getLuckyBoxConfig = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context})=>{
  const {data:allowed}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'rewards'});
  if(!allowed) throw new Error('ليس لديك صلاحية');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:row}=await supabaseAdmin.from('game_catalog').select('data').eq('id','luckyBox').maybeSingle();
  const raw=(row?.data??{}) as {enabled?:boolean;tiers?:unknown};
  const parsed=luckyTiers.safeParse(raw.tiers);
  return {enabled:raw.enabled===true,tiers:parsed.success?parsed.data:{common:[],rare:[],epic:[],legendary:[],mythic:[]}};
});
export const saveLuckyBoxConfig = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({enabled:z.boolean(),tiers:luckyTiers,reason,requestId:z.string().uuid()}).strict().parse(input)).handler(async ({data,context})=>{
  const {data:allowed}=await context.supabase.rpc('admin_allowed',{p_actor:context.userId,p_permission:'rewards'});
  if(!allowed) throw new Error('ليس لديك صلاحية لتنفيذ هذه العملية');
  if(data.enabled&&Object.values(data.tiers).some(t=>t.length===0)) throw new Error('لا يمكن التشغيل قبل وضع جائزة واحدة على الأقل في كل درجة');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {error}=await supabaseAdmin.from('game_catalog').upsert({id:'luckyBox',data:{enabled:data.enabled,tiers:data.tiers} as unknown as Json});
  if(error) throw new Error('تعذر حفظ صندوق الحظ');
  await supabaseAdmin.from('game_audit').insert({actor_id:context.userId,player_id:context.userId,action:'admin:luckyBox',request_id:data.requestId,details:{enabled:data.enabled,tiers:data.tiers,reason:data.reason} as unknown as Json,result:{ok:true}});
  return {ok:true};
});
