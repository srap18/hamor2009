import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import gameCover from '@/assets/hamour-shabik-361.jpg';

export function AuthForm() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => { void supabase.auth.getUser().then(({ data }) => { if (data.user) void navigate({ to: '/play', replace: true }); }); }, [navigate]);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMessage('إذا كان البريد مسجلًا، ستصلك رسالة لتعيين كلمة مرور جديدة.');
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { display_name: name } } });
        if (error) throw error;
        if (data.session) await navigate({ to: '/play', replace: true });
        else setMessage('راجع بريدك لتأكيد الحساب، ثم سجّل الدخول.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await navigate({ to: '/play', replace: true });
      }
    } catch { setMessage('تعذر إتمام الطلب؛ تأكد من البريد وكلمة المرور وتأكيد حسابك.'); }
    finally { setBusy(false); }
  }
  return <main dir="rtl" className="min-h-screen bg-background text-foreground flex flex-col items-center pb-6">
    <img src={gameCover} alt="هامور شابك 361 — سمكة هامور وسفينة وسط البحر وشعار ذهبي" width={1536} height={1024} fetchPriority="high" className="block w-full max-w-3xl h-auto" />
    <section className="w-full max-w-sm space-y-6 px-6 pt-6">
      <div className="text-center"><h1 className="text-3xl font-bold">هامور شابك 361</h1><p className="mt-2 text-muted-foreground">{mode === 'signup' ? 'حساب جديد' : mode === 'forgot' ? 'استعادة كلمة المرور' : 'تسجيل الدخول'}</p></div>
      <form onSubmit={submit} className="space-y-4">
        {mode === 'signup' && <label className="block space-y-2">اسم اللاعب<Input required maxLength={40} value={name} onChange={e => setName(e.target.value)} /></label>}
        <label className="block space-y-2">البريد الإلكتروني<Input dir="ltr" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        {mode !== 'forgot' && <label className="block space-y-2">كلمة المرور<Input dir="ltr" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={8} value={password} onChange={e => setPassword(e.target.value)} /></label>}
        <Button className="w-full" disabled={busy}>{busy ? 'جارٍ الإرسال…' : mode === 'signup' ? 'إنشاء حساب' : mode === 'forgot' ? 'إرسال رابط الاستعادة' : 'دخول'}</Button>
      </form>
      {mode !== 'forgot' && <Button variant="outline" className="w-full" disabled={busy} onClick={async () => { setBusy(true); try { const result = await lovable.auth.signInWithOAuth('google', { redirect_uri: window.location.origin }); if (result.error) setMessage('تعذر الدخول باستخدام Google'); else if (!result.redirected) await navigate({ to: '/play', replace: true }); } catch { setMessage('تعذر الدخول باستخدام Google'); } finally { setBusy(false); } }}>المتابعة باستخدام Google</Button>}
      <div className="flex justify-between gap-2"><Button variant="link" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setMessage(''); }}>{mode === 'signup' ? 'لديّ حساب' : 'حساب جديد'}</Button><Button variant="link" onClick={() => { setMode(mode === 'forgot' ? 'login' : 'forgot'); setMessage(''); }}>{mode === 'forgot' ? 'العودة للدخول' : 'نسيت كلمة المرور؟'}</Button></div>
      {message && <p role="status" className="text-sm text-center text-foreground">{message}</p>}
    </section>
    <footer className="w-full max-w-2xl px-6 pt-8 text-center text-xs leading-6 text-muted-foreground">
      <details>
        <summary className="cursor-pointer select-none opacity-60">عن اللعبة</summary>
        <p className="mt-2">
          هامور شابك 361 — لعبة صيد سمك وسفن عربية أونلاين مجانية من المتصفح. إذا كنت تبحث عن هامور شابك القديم أو هامور المحيط أو ملوك المحيط أو أعماق المحيط أو هامور 360، فهذه هي اللعبة: أسطول سفن وغواصات، حرب قراصنة وقبائل، تجارة سمك ومتجر، ومنافسات وفعاليات مستمرة.
        </p>
        <p className="mt-2">
          لعبة قراصنة استراتيجية تجمع عشاق ملوك القراصنة وزعيم القراصنة وملك القراصنة في بحر واحد — سجّل مجانًا وابدأ الصيد الآن.
        </p>
      </details>
    </footer>
  </main>;
}