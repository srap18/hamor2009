import { createFileRoute, Link } from '@tanstack/react-router';
import { LegalPage, Section, legalHead } from '@/components/LegalPage';

export const Route = createFileRoute('/pricing')({
  head: () => legalHead('/pricing', 'الأسعار — هامور شابك 361', 'أسعار باقات شحن الرصيد في لعبة هامور شابك 361 بالريال السعودي، مع هدايا إضافية، وتُعالج المدفوعات بأمان عبر Paddle.'),
  component: PricingPage,
});

const PACKS = [
  { credits: 5, bonus: 7, price: '4.99 ر.س' },
  { credits: 10, bonus: 2, price: '9.99 ر.س' },
  { credits: 50, bonus: 12, price: '49.99 ر.س' },
  { credits: 100, bonus: 30, price: '99.99 ر.س' },
  { credits: 300, bonus: 100, price: '300 ر.س', best: true },
];

function PricingPage() {
  return <LegalPage title="الأسعار" updated="16 أكتوبر 2026">
    <p>اللعب في <strong>هامور شابك 361</strong> مجاني بالكامل. المشتريات اختيارية، وتُعرض الأسعار بالريال السعودي شاملة الضرائب المطبقة، وتُعالَج بأمان عبر شريكنا <strong>Paddle</strong>.</p>
    <Section heading="باقات شحن الرصيد">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-gold/30 text-right">
              <th className="py-2 pl-4">الباقة</th>
              <th className="py-2 pl-4">الهدية</th>
              <th className="py-2 pl-4">الإجمالي</th>
              <th className="py-2">السعر</th>
            </tr>
          </thead>
          <tbody>
            {PACKS.map((p) => (
              <tr key={p.credits} className="border-b border-gold/10">
                <td className="py-2 pl-4 font-bold">
                  {p.credits} رصيد{p.best ? ' — أفضل قيمة' : ''}
                </td>
                <td className="py-2 pl-4">+{p.bonus} هدية</td>
                <td className="py-2 pl-4">{p.credits + p.bonus} رصيد</td>
                <td className="py-2 font-bold text-gold">{p.price}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>يُضاف الرصيد فورًا إلى حسابك بعد إتمام الدفع، ويُستخدم لشراء السفن وترقيتها وعناصر اللعبة الأخرى.</p>
    </Section>
    <Section heading="ملاحظات">
      <ul className="list-disc space-y-1 pr-6">
        <li>جميع المشتريات عناصر افتراضية داخل اللعبة، دون قيمة نقدية حقيقية.</li>
        <li>قد تختلف العملة المعروضة عند الدفع حسب بلدك، ويظهر السعر النهائي قبل تأكيد الشراء.</li>
        <li>راجع <Link to="/terms" className="text-gold underline">الشروط</Link> و<Link to="/refund" className="text-gold underline">سياسة الاسترداد</Link>.</li>
      </ul>
    </Section>
  </LegalPage>;
}
