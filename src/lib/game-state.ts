import { useEffect, useState, useCallback } from "react";

export type Resources = {
  food: number;
  wood: number;
  gold: number;
  iron: number;
};

export type Army = {
  soldiers: number;
  archers: number;
  cavalry: number;
};

export type Buildings = {
  castle: number;
  barracks: number;
  farm: number;
  mine: number;
  workshop: number;
};

export type GameState = {
  resources: Resources;
  army: Army;
  buildings: Buildings;
  power: number;
  vip: number;
  playerName: string;
  lastTick: number;
  chapter: number;
  wins: number;
};

const DEFAULT_STATE: GameState = {
  resources: { food: 12500, wood: 8700, gold: 11554, iron: 4200 },
  army: { soldiers: 240, archers: 180, cavalry: 60 },
  buildings: { castle: 8, barracks: 5, farm: 6, mine: 4, workshop: 3 },
  power: 77650,
  vip: 4,
  playerName: "السلطان",
  lastTick: Date.now(),
  chapter: 2,
  wins: 0,
};

const KEY = "sultan_game_v1";

function load(): GameState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as GameState;
    return { ...DEFAULT_STATE, ...parsed };
  } catch {
    return DEFAULT_STATE;
  }
}

function save(s: GameState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(s));
}

// Per-second production rates (scale with buildings)
function rates(b: Buildings) {
  return {
    food: b.farm * 12,
    wood: b.workshop * 8,
    gold: b.castle * 6 + b.mine * 4,
    iron: b.mine * 5,
  };
}

export function useGame() {
  const [state, setState] = useState<GameState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(load());
    setHydrated(true);
  }, []);

  // Tick resources every second, catch up on remount using lastTick
  useEffect(() => {
    if (!hydrated) return;
    const now = Date.now();
    const elapsed = Math.min(60 * 60 * 8, Math.floor((now - state.lastTick) / 1000));
    if (elapsed > 0) {
      setState((s) => {
        const r = rates(s.buildings);
        return {
          ...s,
          resources: {
            food: s.resources.food + r.food * elapsed,
            wood: s.resources.wood + r.wood * elapsed,
            gold: s.resources.gold + r.gold * elapsed,
            iron: s.resources.iron + r.iron * elapsed,
          },
          lastTick: now,
        };
      });
    }
    const id = setInterval(() => {
      setState((s) => {
        const r = rates(s.buildings);
        const next: GameState = {
          ...s,
          resources: {
            food: s.resources.food + r.food,
            wood: s.resources.wood + r.wood,
            gold: s.resources.gold + r.gold,
            iron: s.resources.iron + r.iron,
          },
          lastTick: Date.now(),
        };
        save(next);
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const update = useCallback((fn: (s: GameState) => GameState) => {
    setState((s) => {
      const next = fn(s);
      save(next);
      return next;
    });
  }, []);

  return { state, update, rates: rates(state.buildings), hydrated };
}

export function fmt(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "م";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "ك";
  return Math.floor(n).toLocaleString("ar-EG");
}
