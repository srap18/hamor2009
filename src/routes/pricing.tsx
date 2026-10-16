import { createFileRoute, Link } from '@tanstack/react-router';
import { LegalPage, Section, legalHead } from '@/components/LegalPage';

export const Route = createFileRoute('/pricing')({
  head: () => legalHead('/pricing', 'الأسعار — هامور شابك 361', 'لعبة هامور شابك 361 مجانية، مع مشتريات اختيارية لعناصر افتراضية تُعالج بأمان عبر Paddle.'),
  component: PricingPage,
});

function PricingPage() {
  return <LegalPage title="الأسعار" updated="16 أكتوبر 2026">
    <p>اللعب في <strong>هامور شابك 361</strong> مجاني بالكامل. المشتريات اختيارية، وتُعرض الأسعار بالدولار الأمريكي شاملة الضرائب المطبقة، وتُعالَج بأمان عبر شريكنا <strong>Paddle</strong>.</p>
    <Section heading="ما يمكن شراؤه">
      <ul className="list-disc space-y-1 pr-6">
        <li>باقات الذهب لشراء السفن وترقيتها.</li>
        <li>باقات الأحجار الكريمة.</li>
        <li>باقات الأسلحة والطواقم وعناصر التخصيص.</li>
      </ul>
      <p>جميعها عناصر افتراضية تُسلَّم فورًا داخل الحساب، دون قيمة نقدية حقيقية. راجع <Link to="/terms" className="text-gold underline">الشروط</Link> و<Link to="/refund" className="text-gold underline">سياسة الاسترداد</Link>.</p>
    </Section>
  </LegalPage>;
}
