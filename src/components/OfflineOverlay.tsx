import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

// Shows a game-styled screen when the connection drops. Confirms with a real
// request because Android browsers often fire false offline/online events.
async function reachable(): Promise<boolean> {
  for (let i = 0; i < 2; i++) {
    try {
      const ctrl = new AbortController();
      const t = window.setTimeout(() => ctrl.abort(), 12000);
      const res = await fetch(`/manifest.webmanifest?_=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal });
      window.clearTimeout(t);
      if (res.status < 500) return true;
    } catch { /* retry */ }
    await new Promise(r => setTimeout(r, 1500));
  }
  return false;
}

export function OfflineOverlay() {
  const [offline, setOffline] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const fails = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    const check = async () => {
      if (busy.current) return;
      busy.current = true;
      const ok = navigator.onLine && await reachable();
      busy.current = false;
      if (ok) { fails.current = 0; setOffline(false); }
      else if (++fails.current >= 2) setOffline(true);
    };
    const onOffline = () => { void check(); };
    const onOnline = () => { fails.current = 0; void check(); };
    const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(() => { if (!navigator.onLine || fails.current > 0) void check(); }, 15000);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, []);

  if (!offline) return null;
  const retry = async () => {
    setRetrying(true);
    if (await reachable()) { fails.current = 0; setOffline(false); window.location.reload(); }
    setRetrying(false);
  };
  return <div dir="rtl" role="alertdialog" aria-labelledby="offline-title" className="fixed inset-0 z-[2147483646] flex flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
    <div className="text-6xl" aria-hidden>📡</div>
    <h2 id="offline-title" className="text-2xl font-extrabold">لا يوجد اتصال بالإنترنت</h2>
    <p className="max-w-xs text-sm text-muted-foreground">تحقق من الواي فاي أو بيانات الجوال، وستعود اللعبة تلقائيًا عند رجوع الاتصال.</p>
    <Button onClick={() => void retry()} disabled={retrying}>{retrying ? 'جارٍ التحقق…' : 'إعادة المحاولة'}</Button>
  </div>;
}
