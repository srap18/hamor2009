import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { getMonsterSchedule, saveMonsterSchedule } from '@/lib/admin.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const field = 'w-full h-10 rounded-md border border-input bg-background px-3 text-sm';
const fmt = (ms: number | null) => ms ? new Date(ms).toLocaleString('ar-SA', { calendar: 'gregory',  timeZone: 'Asia/Riyadh', dateStyle: 'medium', timeStyle: 'short' }) : '';

export function AdminMonster() {
  const load = useServerFn(getMonsterSchedule); const save = useServerFn(saveMonsterSchedule);
  const { data, refetch } = useQuery({ queryKey: ['admin-monster'], queryFn: () => load() });
  const [mode, setMode] = useState<'daily' | 'always' | 'closed'>('daily');
  const [startHour, setStartHour] = useState('10'); const [duration, setDuration] = useState('14');
  const [reason, setReason] = useState('تعديل موعد الوحش'); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  useEffect(() => { if (data) { setMode(data.schedule.mode); setStartHour(String(data.schedule.startHour)); setDuration(String(data.schedule.durationHours)); } }, [data]);
  async function run(forceHours: number, nextMode = mode) {
    if (reason.trim().length < 3) { setMsg('اكتب سبب العملية أولًا'); return; }
    setBusy(true); setMsg('');
    try {
      await save({ data: { mode: nextMode, startHour: Number(startHour), durationHours: Number(duration), forceHours, reason, requestId: crypto.randomUUID() } });
      await refetch(); setMsg('تم الحفظ وتسجيله في السجلات.');
    } catch (e) { setMsg(e instanceof Error ? e.message : 'تعذر الحفظ'); } finally { setBusy(false); }
  }
  const w = data?.window;
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4" dir="rtl">
      <h2 className="text-lg font-bold">🐉 موعد وحش السيرفر</h2>
      <div className="rounded-lg bg-muted p-3 text-sm">
        الحالة الآن: <b>{w ? (w.open ? 'مفتوح' : 'مغلق') : '...'}</b>
        {w?.forced && ' (تفعيل يدوي)'}
        {w?.closesAt ? ` — يُغلق ${fmt(w.closesAt)}` : ''}
        {w?.opensAt ? ` — يفتح ${fmt(w.opensAt)}` : ''}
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
        <label className="text-sm">مدة الفتح (ساعات)
          <Input type="number" min={1} max={24} value={duration} onChange={e => setDuration(e.target.value)} /></label>
      </div>}
      <label className="block text-sm">السبب<Input value={reason} onChange={e => setReason(e.target.value)} /></label>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => run(0)}>حفظ الموعد</Button>
        <Button disabled={busy} variant="secondary" onClick={() => run(1)}>فتح الآن ساعة</Button>
        <Button disabled={busy} variant="secondary" onClick={() => run(3)}>فتح الآن 3 ساعات</Button>
        <Button disabled={busy} variant="destructive" onClick={() => run(0, 'closed')}>إغلاق الآن</Button>
      </div>
      {msg && <p className="text-sm">{msg}</p>}
    </div>
  );
}
