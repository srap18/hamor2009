import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { getRentalConfig, saveRentalConfig } from '@/lib/admin.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const shipNames: Record<string, string> = {
  basic: 'قارب', trawler: 'مركب', xship: 'سفينة صيد', advanced: 'لنش', speedBoat: 'مركب سريع', bigFishingBoat: 'سفينة صيد كبيرة',
  ambush: 'مركب كمين', yacht: 'يخت', advancedVessel: 'مركب متقدم', iceBoat: 'مركب ثلجي', navalExpo: 'معرض البحرية', dredger: 'حفارة',
  researchCenter: 'مركز ابحاث السفن', submarine: 'غواصه', schooner: 'سفينة شراعيه', sailboat: 'مركب شراعي',
  lightning: 'البرق (ملكية — المستوى 1)', fireship: 'النار (ملكية — المستوى 1)', hurricane: 'الإعصار (ملكية — المستوى 1)',
};
type Row = { type: keyof typeof shipNames; gold: number; balance: number; enabled: boolean };

export function AdminRentals() {
  const load = useServerFn(getRentalConfig); const save = useServerFn(saveRentalConfig);
  const { data, refetch } = useQuery({ queryKey: ['admin-rentals'], queryFn: () => load() });
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [reason, setReason] = useState('تعديل سفن الاستئجار'); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!data) return;
    const next: Record<string, Row> = {};
    for (const t of Object.keys(shipNames)) next[t] = { type: t as Row['type'], gold: 0, balance: 0, enabled: false };
    for (const s of data.ships) next[s.type] = { ...s } as Row;
    setRows(next);
  }, [data]);
  const set = (t: string, patch: Partial<Row>) => setRows(r => ({ ...r, [t]: { ...r[t], ...patch } }));
  async function submit() {
    if (reason.trim().length < 3) { setMsg('اكتب سبب العملية أولًا'); return; }
    setBusy(true); setMsg('');
    try {
      const ships = Object.values(rows).filter(r => r.enabled || r.gold > 0 || r.balance > 0);
      await save({ data: { ships, reason, requestId: crypto.randomUUID() } });
      await refetch(); setMsg('تم الحفظ — تظهر التغييرات للاعبين فور فتح صفحة الاستئجار.');
    } catch (e) { setMsg(e instanceof Error ? e.message : 'تعذر الحفظ'); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4" dir="rtl">
      <h2 className="text-lg font-bold">⛵ سفن الاستئجار</h2>
      <p className="text-sm text-muted-foreground">فعّل السفن التي يقدر اللاعبون يستأجرونها لمدة 24 ساعة، وحدد سعرها بالذهب أو بالرصيد (اترك 0 لإخفاء طريقة الدفع).</p>
      <div className="space-y-2">
        {Object.values(rows).map(r => (
          <div key={r.type} className={`grid grid-cols-[auto_1fr] sm:grid-cols-[auto_1fr_8rem_6rem] items-center gap-2 rounded-lg border border-border p-2 ${r.enabled ? 'bg-muted' : ''}`}>
            <input type="checkbox" aria-label={`تفعيل ${shipNames[r.type]}`} className="size-5" checked={r.enabled} onChange={e => set(r.type, { enabled: e.target.checked })} />
            <span className="font-semibold">{shipNames[r.type]}</span>
            <label className="text-xs col-span-2 sm:col-span-1">ذهب<Input type="number" min={0} inputMode="numeric" value={r.gold} onChange={e => set(r.type, { gold: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} /></label>
            <label className="text-xs col-span-2 sm:col-span-1">رصيد<Input type="number" min={0} inputMode="numeric" value={r.balance} onChange={e => set(r.type, { balance: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} /></label>
          </div>
        ))}
      </div>
      <label className="block text-sm">سبب التعديل<Input value={reason} onChange={e => setReason(e.target.value)} /></label>
      <Button disabled={busy || !data} onClick={submit}>حفظ</Button>
      {msg && <p className="text-sm" role="status">{msg}</p>}
    </div>
  );
}
