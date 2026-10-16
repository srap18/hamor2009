import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

export const SELLER = 'Amira Qailan Dakhil Allah Alsharari';

export function LegalLinks({ className = '' }: { className?: string }) {
  return <nav aria-label="روابط قانونية" className={`flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs ${className}`}>
    <Link to="/terms" className="underline underline-offset-4">الشروط</Link>
    <Link to="/privacy" className="underline underline-offset-4">الخصوصية</Link>
    <Link to="/refund" className="underline underline-offset-4">الاسترداد</Link>
    <Link to="/pricing" className="underline underline-offset-4">الأسعار</Link>
  </nav>;
}

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return <main dir="rtl" className="min-h-screen bg-background px-5 py-10 font-body text-foreground sm:px-8">
    <article className="mx-auto max-w-3xl space-y-8 leading-8">
      <header className="space-y-3 border-b border-border pb-6">
        <Link to="/" className="text-gold underline underline-offset-4">← هامور شابك 361 — الرئيسية</Link>
        <LegalLinks className="justify-start text-sm" />
        <h1 className="text-3xl font-bold">{title}</h1>
        <p className="text-muted-foreground">آخر تحديث: {updated}</p>
      </header>
      {children}
      <footer className="border-t border-border pt-6 text-sm text-muted-foreground">البائع: <span dir="ltr">{SELLER}</span> — المملكة العربية السعودية. موقع اللعبة: <a className="text-gold underline" href="https://www.hamorshabak.com/" dir="ltr">www.hamorshabak.com</a></footer>
    </article>
  </main>;
}

export function Section({ heading, children }: { heading: string; children: ReactNode }) {
  return <section className="space-y-3"><h2 className="text-xl font-bold text-gold">{heading}</h2>{children}</section>;
}

export function legalHead(path: string, title: string, description: string) {
  const url = `https://www.hamorshabak.com${path}`;
  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: url },
      { name: 'twitter:card', content: 'summary' },
    ],
    links: [{ rel: 'canonical', href: url }],
  };
}
