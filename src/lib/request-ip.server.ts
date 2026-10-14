import { getRequestHeader } from '@tanstack/react-start/server';
export function requestIp() {
  const raw = getRequestHeader('cf-connecting-ip') || getRequestHeader('x-real-ip') || getRequestHeader('x-forwarded-for') || '';
  return raw.split(',')[0].trim().slice(0, 64);
}
export function requestUa() { return (getRequestHeader('user-agent') ?? '').slice(0, 400); }

// Per-player flood guard (per server instance): blocks request floods before they reach the database.
const buckets = new Map<string, { n: number; t: number }>();
export function allowRequest(key: string, limit = 40, windowMs = 10000) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.t > windowMs) { buckets.set(key, { n: 1, t: now }); if (buckets.size > 20000) buckets.clear(); return true; }
  b.n += 1;
  return b.n <= limit;
}
