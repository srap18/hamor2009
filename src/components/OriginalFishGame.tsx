import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { listCompetitions } from '@/lib/admin.functions';
import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { gameOperation } from '@/lib/game.functions';
import { getDeviceId } from '@/lib/device-fingerprint';
import { playBillingAction } from '@/lib/play-billing-client';
import originalInterface from '@/lib/original-game/interface.html?raw';
import originalGameplay from '@/lib/original-game/gameplay.js?raw';
import onlineAdapter from '@/lib/original-game/online.js?raw';
import startGame from '@/lib/original-game/online-start.js?raw';
import combatObserver from '@/lib/original-game/combat-observer.js?raw';
import assets from '@/lib/original-game/assets.json';
import { Button } from '@/components/ui/button';
import { ShieldCheck } from 'lucide-react';
import loadingArt from '@/assets/hamour-loading-portrait.jpg';
import monsterIcon from '@/assets/web/monster-icon.png';
import robberIcon from '@/assets/web/crew-robber.png';
import spyIcon from '@/assets/web/crew-spy.png';
import shieldIcon from '@/assets/web/shield.png';
import shieldScript from '@/lib/original-game/shields.js?raw';
import atomicFeedScript from '@/lib/original-game/atomic-feed.js?raw';
import atomicFeedStyles from '@/lib/original-game/atomic-feed.css?raw';

function restrictGameInteractions() {
  const stop = (event: Event) => event.preventDefault();
  const keydown = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    if (key === 'f12' || ((event.ctrlKey || event.metaKey) && ['+', '-', '=', '0'].includes(key)) || ((event.ctrlKey || event.metaKey) && event.shiftKey && ['i', 'j', 'c'].includes(key))) {
      event.preventDefault(); event.stopImmediatePropagation();
    }
  };
  const wheel = (event: WheelEvent) => { if (event.ctrlKey || event.metaKey) event.preventDefault(); };
  const touch = (event: TouchEvent) => { if (event.touches.length > 1) event.preventDefault(); };
  const selection = (event: Event) => {
    if (event.target instanceof Element && event.target.closest('input,textarea,[contenteditable="true"]')) return;
    event.preventDefault();
  };
  document.addEventListener('keydown', keydown, true);
  document.addEventListener('contextmenu', stop, true);
  document.addEventListener('selectstart', selection, true);
  document.addEventListener('dragstart', selection, true);
  document.addEventListener('wheel', wheel, { passive: false, capture: true });
  document.addEventListener('touchstart', touch, { passive: false, capture: true });
  document.addEventListener('touchmove', touch, { passive: false, capture: true });
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  return () => {
    document.removeEventListener('keydown', keydown, true);
    document.removeEventListener('contextmenu', stop, true);
    document.removeEventListener('selectstart', selection, true);
    document.removeEventListener('dragstart', selection, true);
    document.removeEventListener('wheel', wheel, true);
    document.removeEventListener('touchstart', touch, true);
    document.removeEventListener('touchmove', touch, true);
    document.removeEventListener('gesturestart', stop);
    document.removeEventListener('gesturechange', stop);
  };
}

function createOriginalDocument() {
  // An opaque sandbox cannot access storage; restore only this device preference.
  let musicOn = true;
  try { musicOn = window.localStorage.getItem('oaMusicOn') !== '0'; } catch { /* Storage may be unavailable. */ }
  const replaceAssets = (source: string) => source.replace(
    /(?:https:\/\/oceanage2-b0350\.web\.app\/assets\/|\.\.\/oceanage2-b0350\.web\.app\/assets\/)([a-zA-Z0-9_.-]+)/g,
    (url, name: string) => assets[name as keyof typeof assets] || url,
  );
  const script = (source: string) => `<script>${source.replace(/<\/script/gi, '<\\/script')}</script>`;
  const musicUrl = new URL(assets['19027765816edb6f.mp3'], window.location.origin).href;
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data: blob:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-inline'; connect-src 'none'; media-src ${musicUrl}; frame-src 'none'; form-action 'none'; base-uri 'none'">`;
  return replaceAssets(originalInterface)
    .replaceAll('HAMOUR_LOADING_ART', loadingArt)
    .replaceAll('HAMOUR_MONSTER_ICON', monsterIcon)
    .replace('<head>', `<head>${policy}<meta name="color-scheme" content="only light">`)
    .replace('</head>', `<style>${atomicFeedStyles}</style></head>`)
    .replace('</head>', '<style>:root{color-scheme:only light}html,body{overflow-x:clip;overscroll-behavior-x:none;touch-action:pan-y}*{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important}input,textarea,[contenteditable="true"]{-webkit-user-select:text!important;user-select:text!important}input,textarea,select{font-size:16px!important}</style></head>')
    .replace('</body>', `${script(`(${restrictGameInteractions.toString()})();`)}${script(`window.HAMOUR_SHIELD_IMG=${JSON.stringify(new URL(shieldIcon, window.location.origin).href)};window.HAMOUR_MUSIC_ON=${JSON.stringify(musicOn)};window.HAMOUR_ROBBER_IMG=${JSON.stringify(new URL(robberIcon, window.location.origin).href)};window.HAMOUR_SPY_IMG=${JSON.stringify(new URL(spyIcon, window.location.origin).href)};`)}${script(onlineAdapter)}${script(replaceAssets(originalGameplay))}${script(shieldScript)}${script(startGame)}${script(combatObserver)}${script(atomicFeedScript)}</body>`);
}

export function OriginalFishGame() {
  const [document, setDocument] = useState<string>();
  const [frameReady, setFrameReady] = useState(false);
  const [admin,setAdmin]=useState(false);
  const iframe = useRef<HTMLIFrameElement>(null);
  const operation = useServerFn(gameOperation);
  const competitions = useServerFn(listCompetitions);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  async function logout() {
    await queryClient.cancelQueries(); queryClient.clear();
    await supabase.auth.signOut(); await navigate({ to: '/auth', replace: true });
  }
  useEffect(() => { setDocument(createOriginalDocument()); }, []);
  useEffect(() => restrictGameInteractions(), []);
  useEffect(() => {
    let chain = Promise.resolve();
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.current?.contentWindow || event.origin !== 'null') return;
      if (event.data?.type === 'hamour:music-preference') {
        if (typeof event.data.on !== 'boolean') return;
        try { window.localStorage.setItem('oaMusicOn', event.data.on ? '1' : '0'); } catch { /* Keep the current in-memory choice. */ }
        return;
      }
      if (event.data?.type === 'hamour:ready') { setFrameReady(true); return; }
      if (event.data?.type !== 'hamour:request') return;
      const { id, action, payload } = event.data;
      if (typeof id !== 'string' || typeof action !== 'string') return;
      const respond = (response: object) => event.source && (event.source as Window).postMessage({ type: 'hamour:response', id, ...response }, '*');
      const readOnly = ['getAtomicAttackHistory','getCombatEvents','getIncomingSteals','getPlayers','getIsland','searchPlayers','getNotifications','getProfilePics','getTribe','getTribeLeaderboard','getTribeById','getJoinRequests','competitions','staffInfo','getChatReadMarkers'].includes(action);
      const run = async () => {
        try {
          if (action === 'logout') { await logout(); return; }
          if (action === 'competitions') { const r = await competitions(); respond({ result: r.competitions.filter(c => !c.settled_at || Date.now() - new Date(c.ends_at).getTime() < 7 * 86400000).map(c => ({ title: c.title, description: c.description, metric: c.metric, fishKey: c.fish_key, winners: c.winners, reward: c.reward, startsAt: c.starts_at, endsAt: c.ends_at, settled: Boolean(c.settled_at), mine: c.mine, myScore: c.myScore, board: c.board.slice(0, 20).map(b => ({ name: b.display_name, score: b.score })) })) }); return; }
          // The sandbox cannot select another user or send admin operations.
          if (action.startsWith('admin:')) throw new Error('غير مصرح');
          const device = action === 'load' ? await getDeviceId() : undefined;
          const result = await operation({ data: { action, payload, requestId: crypto.randomUUID(), ...(device ? { device } : {}) } });
          if(action==='load'&&result&&typeof result==='object'&&!Array.isArray(result)&&'admin' in result)setAdmin(Boolean(result.admin));
          respond({ result });
        } catch (error) { respond({ error: error instanceof Error ? error.message : 'تعذر الاتصال' }); }
      };
      // Store payments wait on the player's Play sheet, so they bypass the queue timeout.
      if (action.startsWith('playBilling:')) { void playBillingAction(action, payload && typeof payload === 'object' ? payload : {}).then(result => respond({ result }), error => respond({ error: error instanceof Error ? error.message : 'تعذر الاتصال' })); return; }
      // A stuck server call must never freeze the queue; reads run beside it.
      const guarded = () => Promise.race([run(), new Promise<void>(resolve => setTimeout(() => { respond({ error: 'انتهت مهلة الاتصال' }); resolve(); }, 25000))]);
      if (readOnly) void guarded(); else chain = chain.then(guarded);
    };
    const fallback = setTimeout(() => setFrameReady(true), 20000);
    window.addEventListener('message', onMessage);
    return () => { clearTimeout(fallback); window.removeEventListener('message', onMessage); };
  }, [operation, competitions, navigate, queryClient]);
  // Live wake-up pings: the server only says "something changed"; the game then
  // re-fetches through its normal authenticated calls, so pings carry no data.
  useEffect(() => {
    if (!frameReady) return;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let kinds = new Set<string>();
    const post = (msg: object) => iframe.current?.contentWindow?.postMessage(msg, '*');
    const flush = () => { const k = [...kinds]; kinds = new Set(); post({ type: 'hamour:signal', kinds: k }); };
    void (async () => {
      const { data: topic } = await supabase.rpc('get_my_signal_topic');
      if (cancelled || typeof topic !== 'string') return;
      let wasLive = false;
      channel = supabase.channel(topic)
        .on('broadcast', { event: 'ping' }, ({ payload }) => {
          kinds.add(String((payload as { k?: string })?.k ?? 'any').slice(0, 40));
          clearTimeout(timer); timer = setTimeout(flush, 400);
        })
        .subscribe(status => {
          const live = status === 'SUBSCRIBED';
          post({ type: 'hamour:live', live });
          // Reconnected: catch up on anything sent while offline.
          if (live && wasLive === false) { kinds.add('reconnect'); flush(); }
          wasLive = live;
        });
    })();
    return () => { cancelled = true; clearTimeout(timer); post({ type: 'hamour:live', live: false }); if (channel) void supabase.removeChannel(channel); };
  }, [frameReady]);
  return <div className="original-game-viewport bg-background">
    {!frameReady&&<div className="game-loading-screen"><img src={loadingArt} alt="هامور شابك 361" width={1024} height={1536}/><div className="auth-loading"><strong>جارٍ تجهيز المحيط…</strong><div className="auth-progress"><span className="game-loading-progress"/></div></div></div>}
    <main className="original-game-shell"><h1 className="sr-only">هامور شابك 361 — العب الآن</h1>{document && <iframe ref={iframe} title="هامور شابك 361 — اللعبة" className="original-game-frame" sandbox="allow-scripts" srcDoc={document} />}</main>
    {admin&&<Button size="sm" className="fixed top-[68px] right-2 z-50 h-7 gap-1 px-2 text-xs shadow-md" onClick={()=>void navigate({to:'/admin'})}><ShieldCheck size={14}/>الإدارة</Button>}
  </div>;
}