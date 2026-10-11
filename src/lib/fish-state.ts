import { useEffect, useState, useCallback } from "react";

export const FISH = [
  { id: "sardine", name: "ساردين", emoji: "🐟", base: 5 },
  { id: "shrimp", name: "روبيان", emoji: "🦐", base: 6 },
  { id: "hamour", name: "سمك هامور", emoji: "🐠", base: 9 },
  { id: "crab", name: "كابوريا", emoji: "🦀", base: 12 },
  { id: "hafash", name: "سمك حفش", emoji: "🐡", base: 15 },
  { id: "wild", name: "سمك متوحش", emoji: "🦈", base: 25 },
] as const;
export type FishId = (typeof FISH)[number]["id"];

export const BOATS = [
  { id: "sail", name: "مركب شراعي", price: 100_000 },
  { id: "small", name: "مركب صغير", price: 400_000 },
  { id: "adv", name: "مركب متقدم", price: 1_000_000 },
  { id: "ice", name: "مركب ثلجي", price: 2_500_000 },
  { id: "dig", name: "حفارة", price: 4_000_000 },
  { id: "show", name: "معرض البحرية", price: 10_000_000 },
  { id: "research", name: "مركز ابحاث السفن", price: 60_000_000 },
  { id: "sub", name: "غواصه", price: 80_000_000 },
];

export type GameState = {
  name: string;
  gold: number;
  cash: number;
  boats: string[];
  fish: Record<string, number>;
  missiles: number;
  bombs: number;
  donations: number;
  medals: number;
  crew: string;
  bg: string;
  merchantUntil: number;
  claimed: string[];
  sales: number;
  lastDaily: number;
  dailyStreak: number;
  tribe: string | null;
  avatar: string;
};
 
const KEY = "fish_game_v1";
const initial: GameState = {
  name: "ABDULLAH", gold: 67_908, cash: 0, boats: ["sail", "small"],
  fish: { sardine: 100, shrimp: 3600, hafash: 3600 }, missiles: 0, bombs: 0,
  donations: 50, medals: 0, crew: "sailor", bg: "sunset", merchantUntil: 0, claimed: [], sales: 0,
  lastDaily: 0, dailyStreak: 0, tribe: null, avatar: "🧔",
};

export function useGame() {
  const [s, setS] = useState<GameState>(initial);
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setS({ ...initial, ...JSON.parse(raw) }); } catch {}
  }, []);
  const update = useCallback((fn: (g: GameState) => GameState) => {
    setS((prev) => { const n = fn(prev); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch {} return n; });
  }, []);
  return [s, update] as const;
}

// deterministic fluctuating price
export function priceAt(base: number, minuteOffset: number, seed: number) {
  const t = Math.floor(Date.now() / 60000) + minuteOffset;
  const v = Math.sin(t * 1.7 + seed) * 0.35 + Math.sin(t * 0.53 + seed * 2) * 0.25;
  return +(base * (1 + v * 0.5)).toFixed(2);
}

export const fmt = (n: number) => n.toLocaleString("en-US");
