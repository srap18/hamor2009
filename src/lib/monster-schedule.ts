import { z } from 'zod';

// Gift handed to every participant once a shared monster is defeated.
export const monsterGiftSchema = z.object({
  type: z.enum(['weapon', 'repair', 'coins', 'gem']),
  key: z.string().min(1).max(50),
  amount: z.number().int().min(1).max(1000000000),
}).strict();
export type MonsterGift = z.infer<typeof monsterGiftSchema>;
export const defaultMonsterGift: MonsterGift[] = [{ type: 'weapon', key: 'bomb_atomic', amount: 1 }];

// Monster opening schedule, evaluated with server time in Riyadh (UTC+3).
export const monsterScheduleSchema = z.object({
  mode: z.enum(['daily', 'always', 'closed']),
  startHour: z.number().int().min(0).max(23),
  durationHours: z.number().int().min(1).max(24),
  forceUntil: z.number().int().nullable(),
  maxHp: z.number().int().min(1000).max(1000000000).optional(),
  gift: z.array(monsterGiftSchema).min(1).max(10).optional(),
}).strict();
export type MonsterSchedule = z.infer<typeof monsterScheduleSchema>;
export type MonsterScope = 'solo' | 'tribe' | 'server';
export const monsterScopes: Record<MonsterScope, string> = { solo: 'الوحش الفردي', tribe: 'وحش القبيلة', server: 'وحش السيرفر' };
export const defaultMonsterSchedules: Record<MonsterScope, MonsterSchedule> = {
  solo: { mode: 'always', startHour: 10, durationHours: 14, forceUntil: null },
  tribe: { mode: 'always', startHour: 10, durationHours: 14, forceUntil: null, maxHp: 2000000 },
  server: { mode: 'daily', startHour: 10, durationHours: 14, forceUntil: null, maxHp: 10000000 },
};
export const defaultMonsterSchedule = defaultMonsterSchedules.server;
export const monsterScheduleId = (s: MonsterScope) => s === 'server' ? 'monster_schedule' : `monster_schedule_${s}`;

const H = 3600000, TZ = 3 * H;
export function monsterWindow(s: MonsterSchedule, now: number) {
  if (s.forceUntil && s.forceUntil > now) return { open: true, opensAt: null, closesAt: s.forceUntil, forced: true };
  if (s.mode === 'always') return { open: true, opensAt: null, closesAt: null, forced: false };
  if (s.mode === 'closed') return { open: false, opensAt: null, closesAt: null, forced: false };
  const local = now + TZ, dayStart = local - (local % (24 * H));
  for (const d of [-1, 0, 1]) {
    const start = dayStart + d * 24 * H + s.startHour * H - TZ, end = start + s.durationHours * H;
    if (now >= start && now < end) return { open: true, opensAt: null, closesAt: end, forced: false };
    if (start > now) return { open: false, opensAt: start, closesAt: null, forced: false };
  }
  return { open: false, opensAt: null, closesAt: null, forced: false };
}
