import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { useServerFn } from '@tanstack/react-start';
import { authPreflight } from '@/lib/admin.functions';
import { getDeviceId } from '@/lib/device-fingerprint';
import { nativeGoogleSignIn } from '@/lib/native-app';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChevronDown, Download, Mail, Share, X } from 'lucide-react';
import { LegalLinks } from '@/components/LegalPage';
import loadingArt from '@/assets/hamour-loading-portrait.jpg';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export function AuthForm() {
  const navigate = useNavigate();
  const preflight = useServerFn(authPreflight);
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const [message, setMessage] = useState('');
  const [authChecked, setAuthChecked] = useState(false);
  const [artReady, setArtReady] = useState(false);
  const [showInstall, setShowInstall] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent>();
  useEffect(() => {
    const fallback = window.setTimeout(() => setAuthChecked(true), 4500);
    const artFallback = window.setTimeout(() => setArtReady(true), 700);
    void supabase.auth.getUser().then(({ data }) => {
      window.clearTimeout(fallback);
      if (data.user) void navigate({ to: '/play', replace: true });
      else setAuthChecked(true);
    });
    const capture = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); };
    window.addEventListener('beforeinstallprompt', capture);
    return () => { window.clearTimeout(fallback); window.clearTimeout(artFallback); window.removeEventListener('beforeinstallprompt', capture); };
  }, [navigate]);
  async function install() {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') setInstallPrompt(undefined);
      return;
    }
    setShowInstall(true);
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMessage('إذا كان البريد مسجلًا، ستصلك رسالة لتعيين كلمة مرور جديدة.');
      } else if ((await preflight({ data: { email, ...(await getDeviceId().then(device => device ? { device } : {})) } })).blocked) {
        setMessage('هذا الحساب أو الجهاز محظور من اللعبة.'); return;
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { display_name: name } } });
        if (error) throw error;
        if (data.session) await navigate({ to: '/play', replace: true });
        else setMessage('راجع بريدك لتأكيد الحساب، ثم سجّل الدخول.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error && /banned/i.test(error.message)) { setMessage('حسابك محظور من اللعبة.'); return; }
        if (error) throw error;
        await navigate({ to: '/play', replace: true });
      }
    } catch (err) { const m = String((err as { message?: string })?.message ?? ''); setMessage(/invalid login|invalid credentials/i.test(m) ? 'البريد أو كلمة المرور غير صحيحة. إذا سجلت سابقًا بـGoogle استخدم زر Google.' : /not confirmed/i.test(m) ? 'لم يتم تأكيد بريدك بعد؛ افتح رسالة التأكيد في بريدك ثم سجّل الدخول.' : /already registered|already exists/i.test(m) ? 'هذا البريد مسجل مسبقًا؛ سجّل الدخول بدل إنشاء حساب.' : /rate limit|too many/i.test(m) ? 'محاولات كثيرة؛ انتظر قليلًا ثم حاول مجددًا.' : /password/i.test(m) ? 'كلمة المرور ضعيفة أو غير مقبولة؛ استخدم 8 أحرف على الأقل.' : 'تعذر إتمام الطلب؛ تحقق من الاتصال وحاول مرة أخرى.'); }
    finally { setBusy(false); }
  }
  const progress = (artReady ? 55 : 12) + (authChecked ? 45 : 0);
  if (!artReady || !authChecked) return <main dir="rtl" className="auth-stage">
    <img src={loadingArt} alt="هامور شابك 361" width={1024} height={1536} fetchPriority="high" className="auth-stage-art" onLoad={() => setArtReady(true)} />
    <div className="auth-loading" role="status" aria-live="polite">
      <strong>جارٍ التحميل… {progress}%</strong>
      <div className="auth-progress"><span style={{ width: `${progress}%` }} /></div>
      <LegalLinks className="mt-2 opacity-80" />
    </div>
  </main>;
  return <main dir="rtl" className="auth-stage auth-stage-ready text-foreground">
    <img src={loadingArt} alt="هامور شابك 361 — لعبة الصيد والسفن" width={1024} height={1536} fetchPriority="high" className="auth-stage-art" />
    <section className="auth-panel w-full max-w-sm space-y-4 px-5 py-5">
      <div className="text-center"><h1 className="auth-brand-title"><span className="auth-brand-name">هامور شابك 361</span><span className="sr-only"> — </span><span className="auth-brand-motto">الذكريات لا تموت…<br /> بل تُستعاد.</span></h1><p className="mt-3 text-sm text-muted-foreground">{mode === 'signup' ? 'أنشئ حسابك وابدأ مغامرتك' : mode === 'forgot' ? 'استعادة كلمة المرور' : 'ابدأ مغامرتك'}</p></div>
      {(showEmail || mode !== 'login') && <form id="auth-email-form" onSubmit={submit} className="space-y-4">
        {mode === 'signup' && <label htmlFor="auth-name" className="block space-y-2">اسم اللاعب<Input id="auth-name" required maxLength={40} value={name} onChange={e => setName(e.target.value)} /></label>}
        <label htmlFor="auth-email" className="block space-y-2">البريد الإلكتروني<Input id="auth-email" dir="ltr" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        {mode !== 'forgot' && <label htmlFor="auth-password" className="block space-y-2">كلمة المرور<Input id="auth-password" dir="ltr" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={8} value={password} onChange={e => setPassword(e.target.value)} /></label>}
        <Button className="w-full" disabled={busy}>{busy ? 'جارٍ الإرسال…' : mode === 'signup' ? 'إنشاء حساب' : mode === 'forgot' ? 'إرسال رابط الاستعادة' : 'دخول'}</Button>
      </form>}
      {mode !== 'forgot' && <><Button variant="secondary" className="w-full" disabled={busy} onClick={async () => { setBusy(true); try { if (await nativeGoogleSignIn()) return; const result = await lovable.auth.signInWithOAuth('google', { redirect_uri: window.location.origin }); if (result.error) setMessage('تعذر الدخول باستخدام Google'); else if (!result.redirected) await navigate({ to: '/play', replace: true }); } catch { setMessage('تعذر الدخول باستخدام Google'); } finally { setBusy(false); } }}>المتابعة باستخدام Google</Button><div className="auth-divider"><span>أو</span></div></>}
      <Button variant="outline" className="w-full gap-2" onClick={() => { const open = !(showEmail || mode !== 'login'); setShowEmail(open); if (!open) setMode('login'); setMessage(''); if (open) window.setTimeout(() => { document.getElementById('auth-email')?.focus(); document.getElementById('auth-email-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50); }}><Mail size={18} />المتابعة بالبريد الإلكتروني<ChevronDown size={17} className={showEmail || mode !== 'login' ? 'rotate-180 transition-transform' : 'transition-transform'} /></Button>
      <Button variant="outline" className="w-full gap-2" onClick={() => void install()}><Download size={18} />تثبيت التطبيق</Button>
      <div className="flex justify-between gap-2"><Button variant="link" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setMessage(''); }}>{mode === 'signup' ? 'لديّ حساب' : 'حساب جديد'}</Button><Button variant="link" onClick={() => { setMode(mode === 'forgot' ? 'login' : 'forgot'); setMessage(''); }}>{mode === 'forgot' ? 'العودة للدخول' : 'نسيت كلمة المرور؟'}</Button></div>
      {message && <p role="status" className="text-sm text-center text-foreground">{message}</p>}
      <LegalLinks className="text-muted-foreground" />
    </section>
    {showInstall && <div className="auth-install-backdrop" role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={event => { if (event.target === event.currentTarget) setShowInstall(false); }}><section className="auth-install-dialog"><Button variant="ghost" size="icon" className="auth-install-close" onClick={() => setShowInstall(false)} aria-label="إغلاق"><X /></Button><h2 id="install-title">تثبيت التطبيق</h2><ol><li>افتح اللعبة في متصفح Safari أو Chrome.</li><li><Share size={19} /> اضغط زر المشاركة أو قائمة المتصفح.</li><li>اختر «إضافة إلى الشاشة الرئيسية».</li><li>اضغط «إضافة» لتظهر اللعبة كتطبيق.</li></ol><Button className="w-full" onClick={() => setShowInstall(false)}>حسنًا</Button></section></div>}
  </main>;
}