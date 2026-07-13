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

export type CityBuildingType =
  | "castle"
  | "barracks"
  | "workshop"
  | "farm"
  | "mine"
  | "wheat"
  | "hospital"
  | "tower"
  | "wall"
  | "market"
  | "mosque"
  | "house"
  | "well";

export type CityBuildingInstance = {
  id: string;
  type: CityBuildingType;
  x: number;
  y: number;
  level: number;
};

export type ZinaCategory = "castle" | "banner" | "march" | "frame";
export type ZinaEquipped = { castle: string; banner: string; march: string; frame: string };

export type GameState = {
  resources: Resources;
  army: Army;
  buildings: Buildings;
  cityBuildings: CityBuildingInstance[];
  power: number;
  vip: number;
  playerName: string;
  lastTick: number;
  chapter: number;
  wins: number;
  zina: ZinaEquipped;
  ownedZina: string[];
};

const DEFAULT_CITY_BUILDINGS: CityBuildingInstance[] = [
  { id: "castle-1", type: "castle", x: 48, y: 30, level: 8 },
  { id: "mosque-1", type: "mosque", x: 68, y: 22, level: 1 },
  { id: "barracks-1", type: "barracks", x: 84, y: 22, level: 5 },
  { id: "market-1", type: "market", x: 26, y: 42, level: 1 },
  { id: "house-1", type: "house", x: 14, y: 32, level: 1 },
  { id: "house-2", type: "house", x: 78, y: 46, level: 1 },
  { id: "hospital-1", type: "hospital", x: 55, y: 62, level: 1 },
  { id: "workshop-1", type: "workshop", x: 42, y: 74, level: 3 },
  { id: "farm-1", type: "farm", x: 68, y: 58, level: 6 },
  { id: "wheat-1", type: "wheat", x: 84, y: 70, level: 2 },
  { id: "mine-1", type: "mine", x: 9, y: 78, level: 4 },
  { id: "well-1", type: "well", x: 48, y: 55, level: 1 },
  { id: "tower-1", type: "tower", x: 20, y: 14, level: 1 },
  { id: "tower-2", type: "tower", x: 90, y: 58, level: 1 },
  { id: "wall-1", type: "wall", x: 8, y: 55, level: 1 },
  { id: "wall-2", type: "wall", x: 92, y: 38, level: 1 },
];

const DEFAULT_STATE: GameState = {
  resources: { food: 18500, wood: 12700, gold: 18554, iron: 8200 },
  army: { soldiers: 240, archers: 180, cavalry: 60 },
  buildings: { castle: 8, barracks: 5, farm: 6, mine: 4, workshop: 3 },
  cityBuildings: DEFAULT_CITY_BUILDINGS,
  power: 77650,
  vip: 4,
  playerName: "السلطان",
  lastTick: Date.now(),
  chapter: 2,
  wins: 0,
  zina: { castle: "default", banner: "default", march: "default", frame: "default" },
  ownedZina: ["default"],
};

const KEY = "sultan_game_v3";

function makeId(type: CityBuildingType, i: number) {
  return `${type}-${i}`;
}

function legacyCity(buildings: Buildings): CityBuildingInstance[] {
  return DEFAULT_CITY_BUILDINGS.map((b, i) => {
    if (b.type === "castle") return { ...b, id: makeId(b.type, i + 1), level: buildings.castle };
    if (b.type === "barracks") return { ...b, id: makeId(b.type, i + 1), level: buildings.barracks };
    if (b.type === "farm") return { ...b, id: makeId(b.type, i + 1), level: buildings.farm };
    if (b.type === "mine") return { ...b, id: makeId(b.type, i + 1), level: buildings.mine };
    if (b.type === "workshop") return { ...b, id: makeId(b.type, i + 1), level: buildings.workshop };
    return { ...b, id: makeId(b.type, i + 1) };
  });
}

function normalize(parsed: Partial<GameState>): GameState {
  const mergedBuildings = { ...DEFAULT_STATE.buildings, ...(parsed.buildings ?? {}) };
  const merged: GameState = {
    ...DEFAULT_STATE,
    ...parsed,
    resources: { ...DEFAULT_STATE.resources, ...(parsed.resources ?? {}) },
    army: { ...DEFAULT_STATE.army, ...(parsed.army ?? {}) },
    buildings: mergedBuildings,
    zina: { ...DEFAULT_STATE.zina, ...(parsed.zina ?? {}) },
    ownedZina: Array.from(new Set([...(DEFAULT_STATE.ownedZina), ...(parsed.ownedZina ?? [])])),
    cityBuildings:
      parsed.cityBuildings?.length
        ? parsed.cityBuildings.map((b, i) => ({ ...b, id: b.id ?? makeId(b.type, i + 1), level: b.level ?? 1 }))
        : legacyCity(mergedBuildings),
  };
  return merged;
}

function load(): GameState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem("sultan_game_v1");
    if (!raw) return DEFAULT_STATE;
    return normalize(JSON.parse(raw) as Partial<GameState>);
  } catch {
    return DEFAULT_STATE;
  }
}

function save(s: GameState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(s));
}

function sumLevels(cityBuildings: CityBuildingInstance[], type: CityBuildingType) {
  return cityBuildings.reduce((sum, b) => (b.type === type ? sum + b.level : sum), 0);
}

function ratesFromState(state: GameState) {
  const c = (type: CityBuildingType) => sumLevels(state.cityBuildings, type);
  return {
    food: c("farm") * 14 + c("wheat") * 10 + c("well") * 3,
    wood: state.buildings.workshop * 8 + c("house") * 2,
    gold: state.buildings.castle * 6 + c("mine") * 7 + c("market") * 10 + c("mosque") * 3 + c("house") * 2,
    iron: c("mine") * 6 + c("tower") * 2,
  };
}

export function useGame() {
  const [state, setState] = useState<GameState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(load());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const now = Date.now();
    const elapsed = Math.min(60 * 60 * 8, Math.floor((now - state.lastTick) / 1000));
    if (elapsed > 0) {
      setState((s) => {
        const r = ratesFromState(s);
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
        const r = ratesFromState(s);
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

  return { state, update, rates: ratesFromState(state), hydrated };
}

export function fmt(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "م";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "ك";
  return Math.floor(n).toLocaleString("ar-EG");
}
