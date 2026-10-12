import { z } from 'zod';

// Monster opening schedule, evaluated with server time in Riyadh (UTC+3).
export const monsterScheduleSchema = z.object({
  mode: z.enum(['daily', 'always', 'closed']),
  startHour: z.number().int().min(0).max(23),
  durationHours: z.number().int().min(1).max(24),
  forceUntil: z.number().int().nullable(),
}).strict();
export type MonsterSchedule = z.infer<typeof monsterScheduleSchema>;
export const defaultMonsterSchedule: MonsterSchedule = { mode: 'daily', startHour: 10, durationHours: 14, forceUntil: null };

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
