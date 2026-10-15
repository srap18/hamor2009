import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { APP_AUTH_LINK } from '@/lib/native-app';

// Return page for Google sign-in started from the Android app: hands the
// session back to the app through its own link, with a manual button fallback.
export const Route = createFileRoute('/auth/native')({
  head: () => ({
    meta: [
      { title: 'العودة إلى التطبيق — هامور شابك 361' },
      { name: 'description', content: 'جارٍ إرجاعك إلى تطبيق هامور شابك 361 بعد تسجيل الدخول.' },
      { property: 'og:title', content: 'العودة إلى التطبيق — هامور شابك 361' },
      { property: 'og:description', content: 'جارٍ إرجاعك إلى تطبيق هامور شابك 361 بعد تسجيل الدخول.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: NativeReturn,
});

function NativeReturn() {
  const [link, setLink] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const target = `${APP_AUTH_LINK}${window.location.search}${window.location.hash}`;
    setLink(target);
    const timer = window.setTimeout(() => setFailed(true), 2500);
    window.location.replace(target);
    return () => window.clearTimeout(timer);
  }, []);
  return <main dir="rtl" className="flex min-h-screen items-center justify-center bg-background px-6 text-center text-foreground">
    <div className="max-w-xs space-y-3">
      <h1 className="text-xl font-bold">تم تسجيل الدخول ✓</h1>
      <p className="text-sm text-muted-foreground">جارٍ إرجاعك إلى التطبيق…</p>
      {failed && link && <a href={link} className="inline-block rounded-md bg-primary px-6 py-3 text-sm font-bold text-primary-foreground">افتح التطبيق</a>}
    </div>
  </main>;
}
