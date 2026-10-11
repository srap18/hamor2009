import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { gameOperation } from '@/lib/game.functions';
import { Button } from '@/components/ui/button';
import originalInterface from '@/lib/original-game/interface.html?raw';
import originalGameplay from '@/lib/original-game/gameplay.js?raw';
import onlineAdapter from '@/lib/original-game/online.js?raw';
import startGame from '@/lib/original-game/online-start.js?raw';
import assets from '@/lib/original-game/assets.json';
import gameCover from '@/assets/hamour-shabik-361.jpg';

function createOriginalDocument() {
  const replaceAssets = (source: string) => source.replace(
    /(?:https:\/\/oceanage2-b0350\.web\.app\/assets\/|\.\.\/oceanage2-b0350\.web\.app\/assets\/)([a-zA-Z0-9_.-]+)/g,
    (url, name: string) => assets[name as keyof typeof assets] || url,
  );
  const script = (source: string) => `<script>${source.replace(/<\/script/gi, '<\\/script')}</script>`;
  const musicUrl = new URL(assets['19027765816edb6f.mp3'], window.location.origin).href;
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data: blob:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-inline'; connect-src 'none'; media-src ${musicUrl}; frame-src 'none'; form-action 'none'; base-uri 'none'">`;
  return replaceAssets(originalInterface)
    .replace('<head>', `<head>${policy}`)
    .replace('</body>', `${script(onlineAdapter)}${script(replaceAssets(originalGameplay))}${script(startGame)}</body>`);
}

export function OriginalFishGame() {
  const [document, setDocument] = useState<string>();
  const [admin, setAdmin] = useState(false);
  const iframe = useRef<HTMLIFrameElement>(null);
  const operation = useServerFn(gameOperation);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  async function logout() {
    await queryClient.cancelQueries(); queryClient.clear();
    await supabase.auth.signOut(); await navigate({ to: '/auth', replace: true });
  }
  useEffect(() => { setDocument(createOriginalDocument()); }, []);
  useEffect(() => {
    let chain = Promise.resolve();
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.current?.contentWindow || event.origin !== 'null' || event.data?.type !== 'hamour:request') return;
      const { id, action, payload } = event.data;
      if (typeof id !== 'string' || typeof action !== 'string') return;
      const respond = (response: object) => event.source && (event.source as Window).postMessage({ type: 'hamour:response', id, ...response }, '*');
      chain = chain.then(async () => {
        try {
          if (action === 'logout') { await logout(); return; }
          // The sandbox cannot select another user or send admin operations.
          if (action.startsWith('admin:')) throw new Error('غير مصرح');
          const result = await operation({ data: { action, payload, requestId: crypto.randomUUID() } });
          if (action === 'load' && result && typeof result === 'object' && !Array.isArray(result) && 'admin' in result) setAdmin(Boolean(result.admin));
          respond({ result });
        } catch (error) { respond({ error: error instanceof Error ? error.message : 'تعذر الاتصال' }); }
      });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [operation, navigate, queryClient]);
  return <div className="bg-background">
    <header dir="rtl" className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-foreground"><div className="flex items-center gap-2"><img src={gameCover} alt="شعار هامور شابك 361" width={72} height={48} className="h-12 w-[72px] rounded-sm object-cover" /><span className="font-bold text-sm">هامور شابك 361</span></div><div className="flex items-center gap-2">{admin && <Button variant="outline" size="sm" asChild><Link to="/admin">لوحة الإدارة</Link></Button>}<Button variant="outline" size="sm" asChild><Link to="/events">الفعاليات</Link></Button><Button variant="outline" size="sm" asChild><Link to="/account">حسابي</Link></Button><Button variant="ghost" size="sm" onClick={logout}>خروج</Button></div></header>
    <main className="original-game-shell">{document && <iframe ref={iframe} title="هامور شابك 361 — اللعبة" className="original-game-frame" sandbox="allow-scripts" srcDoc={document} />}</main>
  </div>;
}