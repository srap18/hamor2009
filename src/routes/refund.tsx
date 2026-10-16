import { createFileRoute } from '@tanstack/react-router';
import { LegalPage, Section, SELLER, legalHead } from '@/components/LegalPage';

export const Route = createFileRoute('/refund')({
  head: () => legalHead('/refund', 'سياسة الاسترداد — هامور شابك 361', 'سياسة استرداد مشتريات العناصر الافتراضية في هامور شابك 361 عبر Paddle وGoogle Play.'),
  component: RefundPage,
});

function RefundPage() {
  return <LegalPage title="سياسة الاسترداد" updated="16 أكتوبر 2026">
    <p>تبيع <strong>هامور شابك 361</strong> (المشغّلة من <strong dir="ltr">{SELLER}</strong>) منتجات رقمية تُسلَّم فوريًا داخل اللعبة، مثل الذهب والأحجار والأسلحة والسفن والطواقم والباقات.</p>
    <Section heading="1. طلب الاسترداد"><p>يمكنك طلب استرداد مشتريات الويب خلال <strong>14 يومًا</strong> من تاريخ الشراء عبر <a className="text-gold underline" href="https://paddle.net/" rel="noopener" target="_blank">paddle.net</a> أو بالرد على إيصال الشراء من Paddle. تتولى Paddle، بصفتها تاجر التسجيل، مراجعة الطلبات وتنفيذها.</p></Section>
    <Section heading="2. التسليم الفوري"><p>يُسلَّم المنتج تلقائيًا إلى حسابك فور إتمام الدفع. عند إتمام الشراء توافق على بدء التسليم الفوري للمحتوى الرقمي، وفي حدود ما يسمح به القانون قد يسقط حق الانسحاب بعد بدء التسليم.</p></Section>
    <Section heading="3. حالات الاسترداد"><ul className="list-disc space-y-1 pr-6">
      <li>عملية شراء مكررة بالخطأ.</li><li>فشل تقني مثبت منع وصول المنتج إلى الحساب.</li><li>عملية شراء غير مصرّح بها.</li>
    </ul></Section>
    <Section heading="4. أثر الاسترداد"><p>عند استرداد مبلغ منتج رقمي، تُسحب العناصر الممنوحة بموجب ذلك الشراء من الحساب. وقد يُقيَّد الحساب عند إساءة استخدام طلبات الاسترداد.</p></Section>
    <Section heading="5. مشتريات تطبيق Android"><p>تخضع مشتريات تطبيق Android لسياسة استرداد Google Play وتُطلب من حساب Google Play.</p></Section>
    <section dir="ltr" className="space-y-2 border-t border-border pt-6 text-left">
      <h2 className="text-xl font-bold text-gold">Refund Policy (English Summary)</h2>
      <p>Web purchases may be refunded within 14 days of purchase by contacting Paddle at paddle.net. Paddle.com is the Merchant of Record and handles all refunds. Refunded items are removed from the game account.</p>
    </section>
  </LegalPage>;
}
