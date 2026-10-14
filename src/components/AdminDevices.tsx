import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Smartphone, Globe, Mail } from 'lucide-react';
import { playerDevices } from '@/lib/admin.functions';
import { Button } from '@/components/ui/button';
import { date } from '@/lib/admin-labels';

type Action = (action: string, payload: Record<string, unknown>, title: string) => void;
type Linked = { id: string; name: string };
type Device = { device_hash: string; ip: string; user_agent: string; first_seen: string; last_seen: string; banned: boolean; linked: Linked[] };
type Data = {
  ban: { kind: string; banned_until: string | null; reason: string } | null;
  devices: Device[]; sameIp: (Linked & { ip: string })[];
  bannedDevices: { device_hash: string; player_id: string | null }[]; bannedIps: { ip: string; player_id: string | null }[]; bannedEmails: { email: string; player_id: string | null }[];
};

function deviceName(ua: string) {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'جهاز';
  const browser = /CriOS|Chrome/.test(ua) ? 'Chrome' : /FxiOS|Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : '';
  return `${os}${browser ? ' · ' + browser : ''}`;
}
const banLabel: Record<string, string> = { temporary: 'حظر مؤقت', permanent: 'حظر نهائي', hard: 'حظر كامل' };

export function AdminDevices({ playerId, onAction, busy }: { playerId: string; onAction: Action; busy: boolean }) {
  const load = useServerFn(playerDevices);
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-devices', playerId], queryFn: () => load({ data: { playerId } }) as Promise<Data> });
  if (isLoading) return <section className="mt-7 border border-border rounded-lg p-4 text-muted-foreground">جارٍ تحميل الأجهزة…</section>;
  if (error || !data) return <section className="mt-7 border border-border rounded-lg p-4 text-destructive">تعذر تحميل أجهزة اللاعب</section>;
  const mine = (pid: string | null) => pid === playerId;
  return <section className="mt-7 border border-border rounded-lg p-4 space-y-4">
    <h4 className="text-lg font-bold">حالة الحظر والأجهزة</h4>
    <p className={data.ban ? 'text-destructive font-bold' : 'text-muted-foreground'}>{data.ban ? `${banLabel[data.ban.kind] ?? 'محظور'}${data.ban.banned_until ? ` حتى ${date(data.ban.banned_until)}` : ''} · ${data.ban.reason}` : 'الحساب غير محظور'}</p>
    <div className="space-y-3">
      <h5 className="font-bold flex items-center gap-2"><Smartphone size={16} />الأجهزة المسجلة ({data.devices.length})</h5>
      {!data.devices.length && <p className="text-sm text-muted-foreground">لم يُسجل أي جهاز بعد؛ يُسجل الجهاز عند فتح اللعبة.</p>}
      {data.devices.map(d => <div key={d.device_hash} className="border-t border-border pt-3 space-y-1 text-sm">
        <div className="flex justify-between gap-2 flex-wrap"><strong>{deviceName(d.user_agent)}</strong>{d.banned && <span className="text-destructive text-xs">جهاز محظور</span>}</div>
        <p className="text-xs text-muted-foreground" dir="ltr">ID {d.device_hash.slice(0, 12)}… · IP {d.ip || '—'}</p>
        <p className="text-xs text-muted-foreground">أول ظهور {date(d.first_seen)} · آخر ظهور {date(d.last_seen)}</p>
        {d.linked.length > 0 && <p className="text-xs">حسابات أخرى على نفس الجهاز: <strong>{d.linked.map(l => l.name).join('، ')}</strong></p>}
        <Button size="sm" variant={d.banned ? 'outline' : 'destructive'} disabled={busy} onClick={() => onAction(d.banned ? 'device:unban' : 'device:ban', { device: d.device_hash }, d.banned ? 'تأكيد فك حظر الجهاز' : 'تأكيد حظر هذا الجهاز')}>{d.banned ? 'فك حظر الجهاز' : 'حظر الجهاز'}</Button>
      </div>)}
    </div>
    {data.sameIp.length > 0 && <div className="space-y-1 text-sm"><h5 className="font-bold flex items-center gap-2"><Globe size={16} />حسابات على نفس الشبكة</h5>{data.sameIp.map(a => <p key={a.id}>{a.name} <small className="text-muted-foreground" dir="ltr">{a.ip}</small></p>)}<p className="text-xs text-muted-foreground">الشبكة المشتركة قد تعني نفس البيت أو شركة الاتصالات، وليست دليلًا وحدها.</p></div>}
    {(data.bannedIps.some(i => mine(i.player_id)) || data.bannedEmails.some(e => mine(e.player_id))) && <div className="space-y-2 text-sm">
      <h5 className="font-bold flex items-center gap-2"><Mail size={16} />المحظور مع هذا الحساب</h5>
      {data.bannedEmails.filter(e => mine(e.player_id)).map(e => <p key={e.email} dir="ltr" className="text-right">{e.email}</p>)}
      {data.bannedIps.filter(i => mine(i.player_id)).map(i => <div key={i.ip} className="flex items-center justify-between gap-2"><span dir="ltr">{i.ip}</span><Button size="sm" variant="outline" disabled={busy} onClick={() => onAction('ip:unban', { ip: i.ip }, 'تأكيد فك حظر الشبكة')}>فك حظر الشبكة</Button></div>)}
    </div>}
    <p className="text-xs text-muted-foreground">إجمالي المحظور: {data.bannedDevices.length} جهاز · {data.bannedIps.length} شبكة · {data.bannedEmails.length} بريد</p>
  </section>;
}
