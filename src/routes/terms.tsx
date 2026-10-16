import { createFileRoute } from '@tanstack/react-router';
import { LegalPage, Section, SELLER, legalHead } from '@/components/LegalPage';

export const Route = createFileRoute('/terms')({
  head: () => legalHead('/terms', 'الشروط والأحكام — هامور شابك 361', 'شروط استخدام لعبة هامور شابك 361، والدفع عبر Paddle، والعناصر الافتراضية وسياسة الاستخدام المقبول.'),
  component: TermsPage,
});

const a = 'text-gold underline';

function TermsPage() {
  return <LegalPage title="الشروط والأحكام" updated="16 أكتوبر 2026">
    <p>مرحبًا بك في لعبة <strong>هامور شابك 361</strong> ("الخدمة"). الخدمة مقدّمة من <strong dir="ltr">{SELLER}</strong> ("نحن" أو "البائع"). باستخدامك للخدمة فأنت توافق على هذه الشروط.</p>
    <Section heading="1. القبول والأهلية"><p>باستخدامك المستمر للخدمة تقرّ بأنك قرأت هذه الشروط ووافقت عليها، وأنك بلغت السن القانوني في بلدك أو لديك إذن وليّ أمرك.</p></Section>
    <Section heading="2. وصف الخدمة"><p>هامور شابك 361 لعبة ترفيهية أونلاين لصيد السمك وتطوير السفن والمنافسة مع اللاعبين، تعمل من المتصفح وتطبيق Android. اللعب مجاني، ويمكن للاعبين شراء عناصر افتراضية اختيارية تُستخدم داخل اللعبة فقط.</p></Section>
    <Section heading="3. الاستخدام الممنوع"><ul className="list-disc space-y-1 pr-6">
      <li>أي استخدام غير قانوني أو احتيالي.</li><li>الإزعاج أو السبام أو انتهاك حقوق الملكية الفكرية.</li>
      <li>محاولة اختراق الخدمة أو استخراج بياناتها دون إذن.</li><li>استخدام برامج الغش أو البوتات أو الحسابات الوهمية.</li>
    </ul></Section>
    <Section heading="4. الملكية الفكرية"><p>جميع حقوق البرمجيات والرسوم والشعارات والتصاميم مملوكة لنا أو لمرخّصينا، ويُمنح المستخدم ترخيصًا شخصيًا محدودًا وغير قابل للنقل لاستخدام الخدمة.</p></Section>
    <Section heading="5. مستوى الخدمة"><p>نسعى لتقديم خدمة موثوقة، لكننا لا نضمن أن تكون متاحة دون انقطاع أو خالية من الأخطاء.</p></Section>
    <Section heading="6. الدفع">
      <p><strong>على الويب:</strong> تتم معالجة جميع المدفوعات عبر شريكنا <strong>Paddle</strong>، وتخضع لـ <a className={a} href="https://www.paddle.com/legal/checkout-buyer-terms" rel="noopener" target="_blank">شروط Paddle للمشتري</a>.</p>
      <p><strong>على تطبيق Android:</strong> تتم المشتريات داخل التطبيق عبر <strong>Google Play Billing</strong> وتخضع لـ <a className={a} href="https://play.google.com/intl/ar/about/play-terms/" rel="noopener" target="_blank">شروط Google Play</a>.</p>
    </Section>
    <Section heading="7. تاجر التسجيل (Merchant of Record)"><p>للمشتريات عبر الويب تتم عملية الطلب عبر بائعنا الإلكتروني <strong>Paddle.com</strong>، وهو تاجر التسجيل لجميع طلبات الويب، ويتولى خدمة العملاء المتعلقة بالفواتير وطلبات الاسترداد. ولمشتريات تطبيق Android فتاجر التسجيل هو Google LLC.</p></Section>
    <Section heading="8. تعليق الحساب أو إنهاؤه"><p>يحق لنا تعليق أو إنهاء الوصول للخدمة عند الإخلال الجوهري بهذه الشروط أو الاشتباه في الاحتيال أو تكرار المخالفات.</p></Section>
    <Section heading="9. العناصر الافتراضية"><p>جميع العناصر داخل اللعبة (ذهب، أحجار، أسلحة، سفن، طواقم وغيرها) ليست لها قيمة نقدية حقيقية ولا يمكن تحويلها أو بيعها أو استبدالها بنقد خارج اللعبة.</p></Section>
    <Section heading="10. إخلاء المسؤولية"><p>تُقدَّم الخدمة "كما هي"، ولا نتحمل المسؤولية عن الأضرار غير المباشرة أو التبعية إلا فيما لا يجيز القانون استبعاده.</p></Section>
    <Section heading="11. القانون الحاكم"><p>تخضع هذه الشروط لقوانين المملكة العربية السعودية، ويُحال أي نزاع إلى محاكمها المختصة.</p></Section>
    <Section heading="12. سياسة الاستخدام المقبول"><p>التزامًا بـ <a className={a} href="https://www.paddle.com/legal/terms" rel="noopener" target="_blank">شروط Paddle</a> لا نبيع ولا نسمح بما يلي:</p><ul className="list-disc space-y-1 pr-6">
      <li>القمار أو الرهانات أو اليانصيب أو الجوائز النقدية الحقيقية.</li><li>العملات الرقمية أو NFTs أو أي أصول استثمارية.</li>
      <li>بيع العناصر أو الحسابات مقابل نقد حقيقي خارج المنصة.</li><li>المحتوى الإباحي أو المواد الخاضعة للرقابة أو المحتوى المحرض على الكراهية.</li>
    </ul><p>الخدمة <strong>لعبة ترفيهية فقط</strong>، وجميع المشتريات عناصر افتراضية تُستخدم داخل اللعبة.</p></Section>
    <Section heading="13. تواصل معنا"><p>البائع: <span dir="ltr">{SELLER}</span> — المملكة العربية السعودية. للفواتير والاسترداد لمشتريات الويب: <a className={a} href="https://paddle.net/" rel="noopener" target="_blank">paddle.net</a>.</p></Section>
    <section dir="ltr" className="space-y-3 border-t border-border pt-6 text-left">
      <h2 className="text-xl font-bold text-gold">Terms &amp; Conditions (English Summary)</h2>
      <p><strong>Hamour Shabak 361</strong> is an online entertainment game operated by <strong>{SELLER}</strong> (the "Seller"), Saudi Arabia. By using the Service you agree to these Terms.</p>
      <p><strong>Product:</strong> optional virtual in-game items only. Items have no real-world monetary value and cannot be exchanged for cash.</p>
      <p><strong>Merchant of Record:</strong> Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders. Paddle provides all customer service inquiries and handles returns.</p>
      <p><strong>Not sold:</strong> gambling, real-money prizes, crypto/NFTs, real-money trading of items or accounts, adult or restricted content.</p>
      <p><strong>Governing law:</strong> Kingdom of Saudi Arabia.</p>
    </section>
  </LegalPage>;
}
