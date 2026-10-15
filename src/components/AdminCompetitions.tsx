import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Trophy } from 'lucide-react';
import { listCompetitions, competitionAction, deleteCompetition } from '@/lib/admin.functions';
import { currencies, competitionMetrics, itemName, number, date } from '@/lib/admin-labels';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

type Catalog = Record<string, Record<string, Record<string, unknown>>>;
const field = 'w-full h-10 rounded-md border border-input bg-background px-3 text-sm';

export function AdminCompetitions({ catalog }: { catalog: Catalog }) {
  const fetchList = useServerFn(listCompetitions); const act = useServerFn(competitionAction); const del = useServerFn(deleteCompetition);
  const { data, refetch } = useQuery({ queryKey: ['admin-competitions'], queryFn: () => fetchList() });
  const [f, setF] = useState({ title: '', description: '', metric: 'fishSold', fishKey: '', winners: '3', start: '', end: '', type: 'currency', key: 'coins', amount: '1000', reason: '' });
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }));
  const fish = Object.keys(catalog.fishPrices ?? {});
  async function run(action: 'competition:create' | 'competition:toggle' | 'competition:settle', payload: Record<string, unknown>) {
    if (f.reason.trim().length < 3) { setMsg('اكتب سبب العملية أولًا'); return; }
    setBusy(true); setMsg('');
    try { await act({ data: { action, requestId: crypto.randomUUID(), payload: { ...payload, reason: f.reason } } }); await refetch(); setMsg('تم الحفظ بنجاح وتسجيله في السجلات.'); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'تعذر الحفظ'); } finally { setBusy(false); }
  }
  const rewardText = (r: Record<string, unknown>) => `${number(r.amount)} ${r.type === 'currency' ? currencies[String(r.key)] : itemName(String(r.key), catalog.bg?.[String(r.key)])}`;
  return <div className="grid gap-8 xl:grid-cols-2">
    <section><h3 className="text-xl font-bold mb-5">إنشاء منافسة</h3>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!f.start || !f.end) { setMsg('حدد البداية والنهاية'); return; } void run('competition:create', { title: f.title, description: f.description, metric: f.metric, ...(f.metric === 'fishType' ? { fishKey: f.fishKey } : {}), winners: Number(f.winners), reward: { type: f.type, key: f.key, amount: Number(f.amount) }, startsAt: new Date(f.start).toISOString(), endsAt: new Date(f.end).toISOString() }); }}>
        <label className="block space-y-2"><span>اسم المنافسة</span><Input required minLength={2} maxLength={80} value={f.title} onChange={set('title')} placeholder="مثال: بطل الصيد الأسبوعي" /></label>
        <label className="block space-y-2"><span>الوصف</span><Textarea maxLength={500} value={f.description} onChange={set('description')} /></label>
        <label className="block space-y-2"><span>نوع المنافسة</span><select className={field} value={f.metric} onChange={set('metric')}>{Object.entries(competitionMetrics).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {f.metric === 'fishType' && <label className="block space-y-2"><span>نوع السمك</span><select className={field} required value={f.fishKey} onChange={set('fishKey')}><option value="">اختر السمك</option>{fish.map(k => <option key={k} value={k}>{itemName(k)}</option>)}</select></label>}
        <label className="block space-y-2"><span>عدد الفائزين (أفضل كم لاعب)</span><Input type="number" min={1} max={100} required value={f.winners} onChange={set('winners')} /></label>
        <div className="grid gap-3 sm:grid-cols-2"><label className="block space-y-2"><span>تبدأ في</span><Input type="datetime-local" required value={f.start} onChange={set('start')} /></label><label className="block space-y-2"><span>تنتهي في</span><Input type="datetime-local" required value={f.end} onChange={set('end')} /></label></div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-2"><span>نوع الجائزة</span><select className={field} value={f.type} onChange={e => setF(v => ({ ...v, type: e.target.value, key: e.target.value === 'currency' ? 'coins' : Object.keys(catalog.bg ?? {})[0] ?? '' }))}><option value="currency">عملة أو أحجار</option><option value="bg">خلفية</option></select></label>
          <label className="block space-y-2"><span>الجائزة</span><select className={field} value={f.key} onChange={set('key')}>{Object.entries(f.type === 'currency' ? currencies : Object.fromEntries(Object.entries(catalog.bg ?? {}).map(([k, d]) => [k, itemName(k, d)]))).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="block space-y-2"><span>الكمية لكل فائز</span><Input type="number" min={1} max={1000000} required value={f.amount} onChange={set('amount')} /></label>
        </div>
        <label className="block space-y-2"><span>سبب العملية</span><Textarea minLength={3} maxLength={200} required value={f.reason} onChange={set('reason')} /></label>
        {msg && <p role="status" className="text-primary text-sm">{msg}</p>}
        <Button disabled={busy}><Trophy size={16} />نشر المنافسة</Button>
      </form>
    </section>
    <section><h3 className="text-xl font-bold mb-5">المنافسات</h3><div className="space-y-4">
      {(data?.competitions ?? []).map(c => { const ended = new Date(c.ends_at).getTime() <= Date.now(); return <article key={c.id} className="border border-border rounded-lg bg-card p-5">
        <div className="flex justify-between gap-3"><h4 className="font-bold text-lg">{c.title}</h4><span className="text-primary text-sm">{c.settled_at ? 'وُزعت الجوائز' : !c.active ? 'متوقفة' : ended ? 'انتهت' : new Date(c.starts_at).getTime() > Date.now() ? 'قادمة' : 'جارية'}</span></div>
        <p className="text-sm mt-2">{competitionMetrics[c.metric]}{c.fish_key ? ` — ${itemName(c.fish_key)}` : ''} · أفضل {c.winners} · الجائزة {rewardText(c.reward as Record<string, unknown>)}</p>
        <p className="text-xs text-muted-foreground my-2">{date(c.starts_at)} — {date(c.ends_at)}</p>
        <ol className="text-sm space-y-1 my-3">{c.board.slice(0, 10).map((r, i) => <li key={r.player_id} className="flex justify-between"><span>{i + 1}. {r.display_name}</span><span>{number(r.score)}</span></li>)}{!c.board.length && <li className="text-muted-foreground">لا يوجد مشاركون بعد</li>}</ol>
        <div className="flex flex-wrap gap-2">{!c.settled_at && <Button variant="outline" size="sm" disabled={busy} onClick={() => void run('competition:toggle', { competitionId: c.id, active: !c.active })}>{c.active ? 'إيقاف' : 'تفعيل'}</Button>}{!c.settled_at && ended && <Button size="sm" disabled={busy} onClick={() => void run('competition:settle', { competitionId: c.id })}>توزيع الجوائز على الفائزين</Button>}<Button variant="destructive" size="sm" disabled={busy} onClick={() => { if (f.reason.trim().length < 3) { setMsg('اكتب سبب العملية أولًا'); return; } if (!window.confirm(`حذف المنافسة «${c.title}» نهائيًا؟`)) return; setBusy(true); setMsg(''); void del({ data: { competitionId: c.id, reason: f.reason, requestId: crypto.randomUUID() } }).then(() => { setMsg('حُذفت المنافسة وسُجلت في السجلات.'); return refetch(); }).catch((e: unknown) => setMsg(e instanceof Error ? e.message : 'تعذر الحذف')).finally(() => setBusy(false)); }}>حذف</Button></div>
      </article>; })}
      {data && !data.competitions.length && <p className="text-muted-foreground py-12">لا توجد منافسات بعد</p>}
    </div></section>
  </div>;
}
