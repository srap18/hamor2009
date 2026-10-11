import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Ticket, Plus, X } from 'lucide-react';
import { listCodes, codeAction } from '@/lib/admin.functions';
import { currencies, itemTypes, itemName, number, date } from '@/lib/admin-labels';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

type Catalog = Record<string, Record<string, Record<string, unknown>>>;
type Reward = { type: string; key: string; amount: string };
const field = 'w-full h-10 rounded-md border border-input bg-background px-3 text-sm';

export function AdminCodes({ catalog }: { catalog: Catalog }) {
  const fetchList = useServerFn(listCodes); const act = useServerFn(codeAction);
  const { data, refetch } = useQuery({ queryKey: ['admin-codes'], queryFn: () => fetchList() });
  const [code, setCode] = useState(''); const [maxUses, setMaxUses] = useState('0'); const [expires, setExpires] = useState(''); const [reason, setReason] = useState('');
  const [rewards, setRewards] = useState<Reward[]>([{ type: 'currency', key: 'coins', amount: '1000' }]);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const options = (t: string) => t === 'currency' ? currencies : Object.fromEntries(Object.entries(catalog[t] ?? {}).map(([k, d]) => [k, itemName(k, d)]));
  const label = (r: Record<string, unknown>) => `${number(r.amount)} ${r.type === 'currency' ? currencies[String(r.key)] : itemName(String(r.key), catalog[String(r.type)]?.[String(r.key)])}`;
  const update = (i: number, patch: Partial<Reward>) => setRewards(list => list.map((r, j) => j === i ? { ...r, ...patch } : r));
  async function run(action: 'code:create' | 'code:toggle', payload: Record<string, unknown>) {
    if (reason.trim().length < 3) { setMsg('اكتب سبب العملية أولًا'); return; }
    setBusy(true); setMsg('');
    try { await act({ data: { action, requestId: crypto.randomUUID(), payload: { ...payload, reason } } }); await refetch(); setMsg('تم الحفظ بنجاح وتسجيله في السجلات.'); if (action === 'code:create') setCode(''); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'تعذر الحفظ'); } finally { setBusy(false); }
  }
  return <div className="grid gap-8 xl:grid-cols-2">
    <section><h3 className="text-xl font-bold mb-5">إنشاء كود</h3>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); void run('code:create', { code: code.trim(), rewards: rewards.map(r => ({ type: r.type, key: r.key, amount: Number(r.amount) })), maxUses: Number(maxUses || 0), ...(expires ? { expiresAt: new Date(expires).toISOString() } : {}) }); }}>
        <label className="block space-y-2"><span>الكود (حروف إنجليزية وأرقام)</span>
          <div className="flex gap-2"><Input dir="ltr" required pattern="[A-Za-z0-9_\-]{3,32}" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="HAMOUR361" />
            <Button type="button" variant="outline" onClick={() => setCode(Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join(''))}>توليد</Button></div></label>
        <div className="space-y-3"><span>الجوائز (أي منتج من المتجر)</span>
          {rewards.map((r, i) => <div key={i} className="grid gap-2 grid-cols-[1fr_1fr_7rem_auto]">
            <select className={field} value={r.type} onChange={e => update(i, { type: e.target.value, key: Object.keys(options(e.target.value))[0] ?? '' })}>{Object.entries(itemTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select className={field} value={r.key} onChange={e => update(i, { key: e.target.value })}>{Object.entries(options(r.type)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <Input type="number" min={1} required value={r.amount} onChange={e => update(i, { amount: e.target.value })} aria-label="الكمية" />
            <Button type="button" variant="ghost" size="icon" aria-label="حذف الجائزة" disabled={rewards.length < 2} onClick={() => setRewards(l => l.filter((_, j) => j !== i))}><X size={16} /></Button>
          </div>)}
          {rewards.length < 20 && <Button type="button" variant="outline" size="sm" onClick={() => setRewards(l => [...l, { type: 'currency', key: 'coins', amount: '100' }])}><Plus size={14} />إضافة جائزة</Button>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-2"><span>عدد مرات الاستخدام (0 = بلا حد)</span><Input type="number" min={0} value={maxUses} onChange={e => setMaxUses(e.target.value)} /></label>
          <label className="block space-y-2"><span>ينتهي في (اختياري)</span><Input type="datetime-local" value={expires} onChange={e => setExpires(e.target.value)} /></label>
        </div>
        <label className="block space-y-2"><span>سبب العملية</span><Textarea minLength={3} maxLength={200} required value={reason} onChange={e => setReason(e.target.value)} /></label>
        {msg && <p role="status" className="text-primary text-sm">{msg}</p>}
        <Button disabled={busy}><Ticket size={16} />إنشاء الكود</Button>
        <p className="text-xs text-muted-foreground">كل لاعب يستخدم الكود مرة واحدة فقط، من زر «كود» داخل المتجر.</p>
      </form>
    </section>
    <section><h3 className="text-xl font-bold mb-5">الأكواد</h3><div className="space-y-4">
      {(data?.codes ?? []).map(c => { const expired = c.expires_at && new Date(c.expires_at).getTime() <= Date.now(); const full = c.max_uses > 0 && c.uses >= c.max_uses; return <article key={c.id} className="border border-border rounded-lg bg-card p-5">
        <div className="flex justify-between gap-3"><h4 className="font-bold text-lg" dir="ltr">{c.code}</h4><span className="text-primary text-sm">{!c.active ? 'معطل' : expired ? 'منتهي' : full ? 'مكتمل' : 'فعال'}</span></div>
        <p className="text-sm mt-2">{(c.rewards as Record<string, unknown>[]).map(label).join(' · ')}</p>
        <p className="text-xs text-muted-foreground my-2">الاستخدام {number(c.uses)}{c.max_uses > 0 ? ` من ${number(c.max_uses)}` : ' (بلا حد)'}{c.expires_at ? ` · ينتهي ${date(c.expires_at)}` : ''}</p>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => void run('code:toggle', { codeId: c.id, active: !c.active })}>{c.active ? 'تعطيل' : 'تفعيل'}</Button>
      </article>; })}
      {data && !data.codes.length && <p className="text-muted-foreground py-12">لا توجد أكواد بعد</p>}
    </div></section>
  </div>;
}
