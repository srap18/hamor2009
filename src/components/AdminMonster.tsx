import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { getMonsterSchedule, saveMonsterSchedule } from '@/lib/admin.functions';
import { monsterScopes, defaultMonsterGift, type MonsterScope, type MonsterGift } from '@/lib/monster-schedule';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const field = 'w-full h-10 rounded-md border border-input bg-background px-3 text-sm';
const fmt = (ms: number | null) => ms ? new Date(ms).toLocaleString('ar-SA', { calendar: 'gregory', timeZone: 'Asia/Riyadh', dateStyle: 'medium', timeStyle: 'short' }) : '';
const giftOptions: { value: string; label: string }[] = [
  ...['bomb_atomic','missile_explosion','missile_message','rocket_small','rocket_medium','rocket_large','fireball_weapon','hurricane','lightning'].map(k => ({ value: `weapon:${k}`, label: `سلاح: ${{bomb_atomic:'القنبلة الذرية',missile_explosion:'صاروخ التفجير',missile_message:'صاروخ الرسائل',rocket_small:'صاروخ صغير',rocket_medium:'صاروخ متوسط',rocket_large:'صاروخ كبير',fireball_weapon:'الكرة النارية',hurricane:'الإعصار',lightning:'البرق'}[k]}` })),
  ...[['toolbox_small','صغير'],['toolbox_medium','متوسط'],['toolbox_large','كبير'],['toolbox_advanced','متقدم']].map(([k,l]) => ({ value: `repair:${k}`, label: `صندوق إصلاح ${l}` })),
  { value: 'coins:coins', label: 'ذهب' },
  { value: 'gem:topaz', label: 'توباز' }, { value: 'gem:ruby', label: 'ياقوت جمري' }, { value: 'gem:emerald', label: 'زمرد' },
];
const num = (n: number) => n.toLocaleString('en-US');
const hints: Record<MonsterScope, string> = {
  solo: 'كل لاعب يواجه وحشه الخاص وحده.',
  tribe: 'أعضاء القبيلة يهاجمون وحشًا واحدًا مشتركًا بصحة واحدة.',
  server: 'كل لاعبي السيرفر يهاجمون نفس الوحش في نفس الوقت، وكل من شارك يستلم الهدية عند هزيمته.',
};

export function AdminMonster() {
  const [scope, setScope] = useState<MonsterScope>('server');
  const load = useServerFn(getMonsterSchedule); const save = useServerFn(saveMonsterSchedule);
  const { data, refetch } = useQuery({ queryKey: ['admin-monster', scope], queryFn: () => load({ data: { scope } }), refetchInterval: 10000 });
  const [mode, setMode] = useState<'daily' | 'always' | 'closed'>('daily');
  const [startHour, setStartHour] = useState('10'); const [duration, setDuration] = useState('14'); const [maxHp, setMaxHp] = useState('');
  const [gift, setGift] = useState<MonsterGift[]>(defaultMonsterGift);
  const [reason, setReason] = useState('تعديل موعد الوحش'); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  useEffect(() => { if (data) { setMode(data.schedule.mode); setStartHour(String(data.schedule.startHour)); setDuration(String(data.schedule.durationHours)); setMaxHp(String(data.schedule.maxHp ?? '')); setGift(data.schedule.gift ?? defaultMonsterGift); } }, [data]);
  async function run(forceHours: number, nextMode = mode, resetMonster = false) {
    if (reason.trim().length < 3) { setMsg('اكتب سبب العملية أولًا'); return; }
    setBusy(true); setMsg('');
    try {
      await save({ data: { scope, mode: nextMode, startHour: Number(startHour), durationHours: Number(duration), forceHours, ...(scope !== 'solo' && Number(maxHp) ? { maxHp: Number(maxHp) } : {}), ...(scope !== 'solo' ? { gift: gift.filter(g => g.amount > 0) } : {}), resetMonster, reason, requestId: crypto.randomUUID() } });
      await refetch(); setMsg('تم الحفظ وتسجيله في السجلات.');
    } catch (e) { setMsg(e instanceof Error ? e.message : 'تعذر الحفظ'); } finally { setBusy(false); }
  }
  const w = data?.window; const live = data?.live;
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4" dir="rtl">
      <h2 className="text-lg font-bold">🐉 الوحوش</h2>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(monsterScopes) as MonsterScope[]).map(s => <Button key={s} variant={s === scope ? 'default' : 'outline'} onClick={() => { setScope(s); setMsg(''); }}>{monsterScopes[s]}</Button>)}
      </div>
      <p className="text-sm text-muted-foreground">{hints[scope]}</p>
      <div className="rounded-lg bg-muted p-3 text-sm space-y-1">
        <div>الحالة الآن: <b>{w ? (w.open ? 'مفتوح' : 'مغلق') : '...'}</b>{w?.forced && ' (تفعيل يدوي)'}{w?.closesAt ? ` — يُغلق ${fmt(w.closesAt)}` : ''}{w?.opensAt ? ` — يفتح ${fmt(w.opensAt)}` : ''}</div>
        {live && <div>الصحة: <b>{num(live.hp)} / {num(live.maxHp)}</b> {live.defeated && '— مهزوم'} — المشاركون اليوم: <b>{live.participants}</b></div>}
        {live && live.top.length > 0 && <ol className="list-decimal pr-5">{live.top.map((t, i) => <li key={i}>{t.name}: {num(t.damage)}</li>)}</ol>}
      </div>
      <label className="block text-sm">نظام الظهور
        <select className={field} value={mode} onChange={e => setMode(e.target.value as typeof mode)}>
          <option value="daily">يوميًا في وقت محدد</option><option value="always">مفتوح دائمًا</option><option value="closed">مغلق</option>
        </select></label>
      {mode === 'daily' && <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">ساعة الفتح (توقيت السعودية)
          <select className={field} value={startHour} onChange={e => setStartHour(e.target.value)}>
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{`${h % 12 || 12}:00 ${h < 12 ? 'صباحًا' : 'مساءً'}`}</option>)}
          </select></label>
        <label className="text-sm">مدة الفتح (ساعات)<Input type="number" min={1} max={24} value={duration} onChange={e => setDuration(e.target.value)} /></label>
      </div>}
      {scope !== 'solo' && <label className="block text-sm">صحة الوحش عند ظهوره<Input type="number" min={1000} value={maxHp} onChange={e => setMaxHp(e.target.value)} placeholder={scope === 'server' ? '10000000' : '2000000'} /></label>}
      {scope !== 'solo' && <div className="space-y-2 rounded-lg border border-border p-3">
        <div className="text-sm font-bold">🎁 هدية هزيمة الوحش (لكل من شارك)</div>
        {gift.map((g, i) => <div key={i} className="flex gap-2">
          <select className={field} value={`${g.type}:${g.key}`} onChange={e => { const [type, key] = e.target.value.split(':'); setGift(gift.map((x, j) => j === i ? { ...x, type: type as MonsterGift['type'], key } : x)); }}>
            {giftOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <Input className="w-32" type="number" min={1} value={g.amount} onChange={e => setGift(gift.map((x, j) => j === i ? { ...x, amount: Math.max(1, Math.floor(Number(e.target.value) || 1)) } : x))} />
          <Button variant="outline" disabled={gift.length < 2} onClick={() => setGift(gift.filter((_, j) => j !== i))}>حذف</Button>
        </div>)}
        <Button variant="outline" size="sm" disabled={gift.length >= 10} onClick={() => setGift([...gift, { type: 'coins', key: 'coins', amount: 1000000 }])}>+ إضافة هدية</Button>
        <p className="text-xs text-muted-foreground">اضغط «حفظ» لاعتماد الهدية.</p>
      </div>}
      <label className="block text-sm">السبب<Input value={reason} onChange={e => setReason(e.target.value)} /></label>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => run(0)}>حفظ</Button>
        <Button disabled={busy} variant="secondary" onClick={() => run(1)}>فتح الآن ساعة</Button>
        <Button disabled={busy} variant="secondary" onClick={() => run(3)}>فتح الآن 3 ساعات</Button>
        {scope !== 'solo' && <Button disabled={busy} variant="secondary" onClick={() => run(0, mode, true)}>إظهار وحش جديد بصحة كاملة</Button>}
        <Button disabled={busy} variant="destructive" onClick={() => run(0, 'closed')}>إغلاق الآن</Button>
      </div>
      {msg && <p className="text-sm">{msg}</p>}
    </div>
  );
}
