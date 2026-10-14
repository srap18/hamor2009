import { getRequestHeader } from '@tanstack/react-start/server';
export function requestIp() {
  const raw = getRequestHeader('cf-connecting-ip') || getRequestHeader('x-real-ip') || getRequestHeader('x-forwarded-for') || '';
  return raw.split(',')[0].trim().slice(0, 64);
}
export function requestUa() { return (getRequestHeader('user-agent') ?? '').slice(0, 400); }
