import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Trash2, Plus } from 'lucide-react';
import { getLuckyBoxConfig, saveLuckyBoxConfig } from '@/lib/admin.functions';
import { currencies, itemTypes, itemName } from '@/lib/admin-labels';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Catalog = Record<string, Record<string, Record<string, unknown>>>;
type RewardType = 'currency' | 'bg' | 'crew' | 'weapon' | 'toolbox';
type Reward = { type: RewardType; key: string; amount: number; name: string };
type TierKey = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
const tiers: { key: TierKey; name: string; chance: string }[] = [
  { key: 'common', name: 'عادي', chance: '55%' }, { key: 'rare', name: 'نادر', chance: '28%' }, { key: 'epic', name: 'نادر جدًا', chance: '12%' },
  { key: 'legendary', name: 'أسطوري', chance: '4.5%' }, { key: 'mythic', name: 'خرافي', chance: '0.5%' },
];
const empty = (): Record<TierKey, Reward[]> => ({ common: [], rare: [], epic: [], legendary: [], mythic: [] });

export function AdminLuckyBox({ catalog }: { catalog: Catalog }) {
  const load = useServerFn(getLuckyBoxConfig); const save = useServerFn(saveLuckyBoxConfig);
  const { data, refetch } = useQuery({ queryKey: ['admin-lucky-box'], queryFn: () => load() });
  const [rows, setRows] = useState(empty()); const [enabled, setEnabled] = useState(false);
  const [draft, setDraft] = useState<Record<TierKey, { type: RewardType; key: string; amount: string }>>(() => Object.fromEntries(tiers.map(t => [t.key, { type: 'currency', key: 'coins', amount: '1000' }])) as never);
  const [reason, setReason] = useState('تعديل صندوق الحظ'); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  useEffect(() => { if (data) { setRows(data.tiers as Record<TierKey, Reward[]>); setEnabled(data.enabled); } }, [data]);
  const options = (t: string): Record<string, string> => t === 'currency' ? currencies : Object.fromEntries(Object.entries(catalog[t] ?? {}).map(([k, d]) => [k, itemName(k, d)]));
  const missing = tiers.filter(t => !rows[t.key].length);

  function add(t: TierKey) {
    const d = draft[t]; const amount = Math.floor(Number(d.amount));
    if (!d.key || !(amount >= 1)) { setMsg('اختر الجائزة وأدخل كمية صحيحة'); return; }
    if (rows[t].length >= 10) { setMsg('الحد الأقصى 10 جوائز لكل درجة'); return; }
    setRows(r => ({ ...r, [t]: [...r[t], { type: d.type, key: d.key, amount, name: options(d.type)[d.key] ?? d.key }] })); setMsg('');
  }
  async function submit(nextEnabled: boolean) {
    if (reason.trim().length < 3) { setMsg('اكتب سبب العملية أولًا'); return; }
    if (nextEnabled && missing.length) { setMsg('ضع جائزة واحدة على الأقل في كل درجة قبل التشغيل: ' + missing.map(m => m.name).join('، ')); return; }
    setBusy(true); setMsg('');
    try { await save({ data: { enabled: nextEnabled, tiers: rows, reason, requestId: crypto.randomUUID() } }); await refetch(); setMsg(nextEnabled ? 'تم الحفظ — الصندوق مفعل الآن للاعبين.' : 'تم الحفظ — الصندوق مقفل ولا يقدر أحد يستخدمه.'); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'تعذر الحفظ'); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">🎁 صندوق الحظ — سعر الفتح 1 رصيد</h2>
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${enabled ? 'bg-primary text-primary-foreground' : 'bg-destructive text-destructive-foreground'}`}>{enabled ? 'مفعل' : '🔒 مقفل'}</span>
      </div>
      <p className="text-sm text-muted-foreground">الصندوق لا يظهر للاعبين ولا يمكن فتحه إلا بعد التشغيل من هنا. ضع جوائز لكل درجة؛ اللاعب يحصل على كل جوائز الدرجة التي يخرج عليها.</p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {tiers.map(t => (
          <section key={t.key} className="space-y-2 rounded-lg border border-border bg-muted p-3">
            <h3 className="font-bold">{t.name} <span className="text-muted-foreground">— {t.chance}</span></h3>
            {rows[t.key].length ? rows[t.key].map((r, i) => (
              <div key={i} className="flex items-center gap-2 rounded-md bg-card p-2 text-sm">
                <span className="min-w-0 flex-1 break-words">{r.amount.toLocaleString('en-US')} × {r.name}</span>
                <Button size="icon" variant="ghost" aria-label={`حذف ${r.name}`} onClick={() => setRows(x => ({ ...x, [t.key]: x[t.key].filter((_, j) => j !== i) }))}><Trash2 size={16} /></Button>
              </div>
            )) : <p className="text-xs text-destructive">لا توجد جوائز بعد</p>}
            <div className="space-y-2 border-t border-border pt-2">
              <Select dir="rtl" value={draft[t.key].type} onValueChange={v => setDraft(d => ({ ...d, [t.key]: { ...d[t.key], type: v as RewardType, key: Object.keys(options(v))[0] ?? '' } }))}>
                <SelectTrigger aria-label={`نوع جائزة ${t.name}`}><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(itemTypes).map(([k, n]) => <SelectItem key={k} value={k}>{n}</SelectItem>)}</SelectContent>
              </Select>
              <Select dir="rtl" value={draft[t.key].key} onValueChange={v => setDraft(d => ({ ...d, [t.key]: { ...d[t.key], key: v } }))}>
                <SelectTrigger aria-label={`الجائزة في ${t.name}`}><SelectValue placeholder="اختر" /></SelectTrigger>
                <SelectContent>{Object.entries(options(draft[t.key].type)).map(([k, n]) => <SelectItem key={k} value={k}>{n}</SelectItem>)}</SelectContent>
              </Select>
              <Input type="number" min={1} inputMode="numeric" aria-label={`كمية جائزة ${t.name}`} value={draft[t.key].amount} onChange={e => setDraft(d => ({ ...d, [t.key]: { ...d[t.key], amount: e.target.value } }))} />
              <Button variant="outline" className="w-full" onClick={() => add(t.key)}><Plus size={16} />إضافة</Button>
            </div>
          </section>
        ))}
      </div>
      <label className="block text-sm">سبب التعديل<Input value={reason} onChange={e => setReason(e.target.value)} /></label>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !data} variant="outline" onClick={() => submit(enabled)}>حفظ الجوائز</Button>
        {enabled
          ? <Button disabled={busy || !data} variant="destructive" onClick={() => submit(false)}>🔒 قفل الصندوق</Button>
          : <Button disabled={busy || !data} onClick={() => submit(true)}>تشغيل الصندوق</Button>}
      </div>
      {msg && <p className="text-sm" role="status">{msg}</p>}
    </div>
  );
}
