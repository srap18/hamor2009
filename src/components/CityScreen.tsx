import { useEffect, useMemo, useRef, useState } from "react";
import cityBg from "@/assets/city-bg.jpg";
import vMan from "@/assets/villager-man.png";
import vWoman from "@/assets/villager-woman.png";
import vGuard from "@/assets/villager-guard.png";
import {
  useGame,
  fmt,
  type GameState,
  type CityBuildingInstance,
  type CityBuildingType,
} from "@/lib/game-state";
import { Link } from "@tanstack/react-router";
import {
  Coins,
  Wheat,
  TreePine,
  Hammer,
  Crown,
  Swords,
  Shield,
  Users,
  Zap,
  Move,
  Plus,
  Search,
  SearchX,
} from "lucide-react";

type BuildingMeta = {
  type: CityBuildingType;
  name: string;
  role: string;
  icon: React.ReactNode;
  cost: { food: number; wood: number; gold: number; iron: number };
  walkTarget?: boolean;
  unique?: boolean;
};

const BUILDING_META: Record<CityBuildingType, BuildingMeta> = {
  castle: { type: "castle", name: "القصر", role: "مركز المملكة", icon: <Crown className="w-4 h-4" />, cost: { food: 900, wood: 1200, gold: 1800, iron: 600 }, walkTarget: true, unique: true },
  barracks: { type: "barracks", name: "الثكنة", role: "تدريب الجيش", icon: <Swords className="w-4 h-4" />, cost: { food: 450, wood: 600, gold: 750, iron: 220 }, walkTarget: true },
  workshop: { type: "workshop", name: "الحدادة", role: "العتاد والأسلحة", icon: <Hammer className="w-4 h-4" />, cost: { food: 350, wood: 800, gold: 600, iron: 400 }, walkTarget: true },
  farm: { type: "farm", name: "المزرعة", role: "إنتاج الطعام", icon: <Wheat className="w-4 h-4" />, cost: { food: 120, wood: 340, gold: 250, iron: 60 }, walkTarget: true },
  mine: { type: "mine", name: "المنجم", role: "ذهب وحديد", icon: <Coins className="w-4 h-4" />, cost: { food: 240, wood: 420, gold: 530, iron: 150 }, walkTarget: true },
  wheat: { type: "wheat", name: "حقل قمح", role: "زيادة الطعام", icon: <Wheat className="w-4 h-4" />, cost: { food: 90, wood: 260, gold: 180, iron: 40 }, walkTarget: true },
  hospital: { type: "hospital", name: "خيمة علاج", role: "استشفاء الجنود", icon: <Shield className="w-4 h-4" />, cost: { food: 260, wood: 360, gold: 460, iron: 120 }, walkTarget: true },
  tower: { type: "tower", name: "برج مراقبة", role: "الدفاع والرؤية", icon: <Shield className="w-4 h-4" />, cost: { food: 180, wood: 220, gold: 380, iron: 260 }, walkTarget: true },
  wall: { type: "wall", name: "سور", role: "تحصين المدينة", icon: <Shield className="w-4 h-4" />, cost: { food: 80, wood: 180, gold: 220, iron: 140 } },
  market: { type: "market", name: "السوق", role: "دخل وازدحام", icon: <Coins className="w-4 h-4" />, cost: { food: 240, wood: 430, gold: 700, iron: 90 }, walkTarget: true },
  mosque: { type: "mosque", name: "المسجد", role: "هيبة المدينة", icon: <Crown className="w-4 h-4" />, cost: { food: 220, wood: 380, gold: 660, iron: 100 }, walkTarget: true, unique: true },
  house: { type: "house", name: "بيت سكان", role: "حيوية المدينة", icon: <Users className="w-4 h-4" />, cost: { food: 100, wood: 220, gold: 170, iron: 30 }, walkTarget: true },
  well: { type: "well", name: "بئر", role: "ماء وزراعة", icon: <TreePine className="w-4 h-4" />, cost: { food: 110, wood: 250, gold: 210, iron: 70 }, walkTarget: true, unique: true },
};


const BUILDABLE_TYPES: CityBuildingType[] = [
  "farm",
  "wheat",
  "hospital",
  "tower",
  "wall",
  "market",
  "mosque",
  "house",
  "well",
  "barracks",
  "workshop",
  "mine",
];

const SCENE_BASE_WIDTH = 2800;
const SCENE_BASE_HEIGHT = 1500;

type Villager = {
  id: number;
  sprite: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  dir: 1 | -1;
  speed: number;
  targetId: string;
  phase: "walking" | "inside";
  phaseUntil: number;
};

// Walkable waypoints along the cobblestone paths in the painting (avoid buildings).
const WAYPOINTS: Array<{ x: number; y: number }> = [
  { x: 48, y: 42 }, // main plaza in front of palace
  { x: 48, y: 48 }, // south of plaza
  { x: 40, y: 47 }, // path west
  { x: 33, y: 48 }, // toward market
  { x: 55, y: 50 }, // path east
  { x: 60, y: 55 }, // toward farm
  { x: 66, y: 60 }, // farm entry
  { x: 55, y: 63 }, // hospital area
  { x: 48, y: 65 }, // south path
  { x: 45, y: 70 }, // workshop entry
  { x: 40, y: 60 }, // mid-south
  { x: 30, y: 55 }, // market south
  { x: 22, y: 45 }, // market west
  { x: 58, y: 38 }, // toward mosque
  { x: 70, y: 45 }, // between houses right
  { x: 20, y: 40 }, // house left
];

function nearestWaypoint(x: number, y: number) {
  let best = WAYPOINTS[0];
  let bd = Infinity;
  for (const w of WAYPOINTS) {
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bd) { bd = d; best = w; }
  }
  return best;
}

function useVillagers(cityBuildings: CityBuildingInstance[]) {
  const ref = useRef<Villager[]>([]);
  const [, force] = useState(0);

  if (ref.current.length === 0) {
    const sprites = [vMan, vWoman, vGuard];
    ref.current = Array.from({ length: 8 }, (_, i) => {
      const start = WAYPOINTS[i % WAYPOINTS.length];
      const target = WAYPOINTS[(i + 3) % WAYPOINTS.length];
      return {
        id: i,
        sprite: sprites[i % sprites.length],
        x: start.x,
        y: start.y,
        tx: target.x,
        ty: target.y,
        dir: 1,
        speed: 0.014 + Math.random() * 0.008,
        targetId: `wp-${(i + 3) % WAYPOINTS.length}`,
        phase: "walking",
        phaseUntil: 0,
      };
    });
  }

  useEffect(() => {
    let raf = 0;
    const pickNext = (curX: number, curY: number) => {
      // pick a random waypoint that's not the current one
      const near = nearestWaypoint(curX, curY);
      let next = WAYPOINTS[Math.floor(Math.random() * WAYPOINTS.length)];
      let tries = 0;
      while ((next.x === near.x && next.y === near.y) && tries < 5) {
        next = WAYPOINTS[Math.floor(Math.random() * WAYPOINTS.length)];
        tries++;
      }
      return next;
    };
    const step = () => {
      const now = performance.now();
      ref.current = ref.current.map((v) => {
        if (v.phase === "inside") {
          if (now >= v.phaseUntil) {
            const next = pickNext(v.x, v.y);
            return { ...v, phase: "walking", tx: next.x, ty: next.y };
          }
          return v;
        }
        const dx = v.tx - v.x;
        const dy = v.ty - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.5) {
          return { ...v, phase: "inside", phaseUntil: now + 900 + Math.random() * 1800 };
        }
        return {
          ...v,
          x: v.x + (dx / dist) * v.speed,
          y: v.y + (dy / dist) * v.speed,
          dir: dx >= 0 ? 1 : -1,
        };
      });
      force((t) => (t + 1) % 100000);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  // suppress unused param warning
  void cityBuildings;
  return ref.current;
}


function upgradeCost(b: CityBuildingInstance) {
  const base = BUILDING_META[b.type].cost;
  const mult = b.type === "castle" ? 2.4 : 1.25;
  return {
    food: Math.floor(base.food * b.level * mult),
    wood: Math.floor(base.wood * b.level * mult),
    gold: Math.floor(base.gold * b.level * mult),
    iron: Math.floor(base.iron * b.level * mult),
  };
}

function castleScale(level: number) {
  if (level >= 15) return 1.45;
  if (level >= 12) return 1.3;
  if (level >= 10) return 1.18;
  return 1 + Math.max(0, level - 1) * 0.04;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function CityScreen() {
  const { state, update, rates, hydrated } = useGame();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [zoom, setZoom] = useState(1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const dragIdRef = useRef<string | null>(null);
  const centeredRef = useRef(false);
  const villagers = useVillagers(state.cityBuildings);

  useEffect(() => {
    if (!hydrated || centeredRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    centeredRef.current = true;
    requestAnimationFrame(() => {
      el.scrollLeft = el.scrollWidth / 2 - el.clientWidth / 2;
      el.scrollTop = Math.max(0, el.scrollHeight * 0.22);
    });
  }, [hydrated]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 1500);
    return () => clearTimeout(t);
  }, [flash]);

  const sceneWidth = SCENE_BASE_WIDTH * zoom;
  const sceneHeight = SCENE_BASE_HEIGHT * zoom;
  const selected = useMemo(() => state.cityBuildings.find((b) => b.id === selectedId) ?? null, [state.cityBuildings, selectedId]);
  const selectedMeta = selected ? BUILDING_META[selected.type] : null;
  const selectedCost = selected ? upgradeCost(selected) : null;

  const totalPower = state.power + state.cityBuildings.reduce((sum, b) => sum + b.level * (b.type === "castle" ? 120 : 28), 0);

  function canPay(cost: { food: number; wood: number; gold: number; iron: number }) {
    const r = state.resources;
    return r.food >= cost.food && r.wood >= cost.wood && r.gold >= cost.gold && r.iron >= cost.iron;
  }

  function spend(cost: { food: number; wood: number; gold: number; iron: number }) {
    return {
      food: state.resources.food - cost.food,
      wood: state.resources.wood - cost.wood,
      gold: state.resources.gold - cost.gold,
      iron: state.resources.iron - cost.iron,
    };
  }

  function sceneCenterPercent() {
    const el = scrollRef.current;
    if (!el) return { x: 50, y: 56 };
    return {
      x: clamp(((el.scrollLeft + el.clientWidth / 2) / Math.max(1, el.scrollWidth)) * 100, 8, 92),
      y: clamp(((el.scrollTop + el.clientHeight / 2) / Math.max(1, el.scrollHeight)) * 100, 14, 90),
    };
  }

  function addBuilding(type: CityBuildingType) {
    const meta = BUILDING_META[type];
    const exists = state.cityBuildings.some((b) => b.type === type);
    if (meta.unique && exists) {
      setFlash("هذا المبنى موجود مسبقًا");
      return;
    }
    if (!canPay(meta.cost)) {
      setFlash("الموارد غير كافية للبناء");
      return;
    }
    const c = sceneCenterPercent();
    const id = `${type}-${Date.now()}`;
    update((s) => ({
      ...s,
      resources: {
        food: s.resources.food - meta.cost.food,
        wood: s.resources.wood - meta.cost.wood,
        gold: s.resources.gold - meta.cost.gold,
        iron: s.resources.iron - meta.cost.iron,
      },
      cityBuildings: [
        ...s.cityBuildings,
        { id, type, x: clamp(c.x + (Math.random() * 8 - 4), 8, 92), y: clamp(c.y + (Math.random() * 10 - 5), 18, 92), level: 1 },
      ],
      power: s.power + 120,
    }));
    setFlash(`تم إنشاء ${meta.name}`);
  }

  function tryUpgrade() {
    if (!selected || !selectedCost || !selectedMeta) return;
    if (!canPay(selectedCost)) {
      setFlash("الموارد غير كافية");
      return;
    }
    update((s) => ({
      ...s,
      resources: {
        food: s.resources.food - selectedCost.food,
        wood: s.resources.wood - selectedCost.wood,
        gold: s.resources.gold - selectedCost.gold,
        iron: s.resources.iron - selectedCost.iron,
      },
      cityBuildings: s.cityBuildings.map((b) => (b.id === selected.id ? { ...b, level: b.level + 1 } : b)),
      buildings: {
        ...s.buildings,
        castle: selected.type === "castle" ? s.buildings.castle + 1 : s.buildings.castle,
        barracks: selected.type === "barracks" ? s.buildings.barracks + 1 : s.buildings.barracks,
        farm: selected.type === "farm" ? s.buildings.farm + 1 : s.buildings.farm,
        mine: selected.type === "mine" ? s.buildings.mine + 1 : s.buildings.mine,
        workshop: selected.type === "workshop" ? s.buildings.workshop + 1 : s.buildings.workshop,
      },
      power: s.power + (selected.type === "castle" ? 900 : 180),
    }));
    setFlash(`تمت ترقية ${selectedMeta.name}`);
  }

  function onPointerDown(e: React.PointerEvent, id: string) {
    if (!editMode) return;
    dragIdRef.current = id;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    e.stopPropagation();
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!editMode || !dragIdRef.current || !sceneRef.current) return;
    const rect = sceneRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const activeId = dragIdRef.current;
    update((s) => ({
      ...s,
      cityBuildings: s.cityBuildings.map((b) =>
        b.id === activeId ? { ...b, x: clamp(x, 5, 95), y: clamp(y, 12, 94) } : b,
      ),
    }));
  }

  function onPointerUp() {
    dragIdRef.current = null;
  }

  if (!hydrated) return <div className="min-h-screen bg-background" />;

  const entities: Array<{ key: string; y: number; el: React.ReactNode }> = [];

  state.cityBuildings.forEach((building) => {
    const meta = BUILDING_META[building.type];
    const isSelected = selectedId === building.id;
    const isCastle = building.type === "castle";
    const scale = isCastle ? castleScale(building.level) : 1;
    const hotspot = (isCastle ? 130 : 78) * zoom * scale;
    const glow = isCastle && building.level >= 10;
    entities.push({
      key: building.id,
      y: building.y,
      el: (
        <div
          onPointerDown={(e) => onPointerDown(e, building.id)}
          onClick={() => !editMode && setSelectedId(building.id)}
          className="absolute cursor-pointer group"
          style={{ left: `${building.x}%`, top: `${building.y}%`, width: hotspot, height: hotspot, transform: "translate(-50%,-50%)", zIndex: Math.round(building.y * 10) }}
        >
          <div
            className={`absolute inset-0 rounded-full transition-all ${editMode ? "ring-2 ring-[var(--color-gold)]" : isSelected ? "ring-2 ring-[var(--color-gold)]" : "ring-1 ring-[var(--color-gold)]/0 group-hover:ring-[var(--color-gold)]/60"}`}
            style={{
              background: isSelected || editMode
                ? "radial-gradient(circle, rgba(255,205,84,0.28) 0%, rgba(255,205,84,0.05) 60%, transparent 75%)"
                : glow
                ? "radial-gradient(circle, rgba(255,205,84,0.18) 0%, transparent 70%)"
                : "transparent",
            }}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2 -top-2 px-2 py-0.5 rounded-full bg-black/88 border border-[var(--color-gold)]/70 whitespace-nowrap text-[10px] flex items-center gap-1 shadow-lg"
            style={{ boxShadow: glow ? "0 0 12px rgba(255,205,84,0.55)" : undefined }}
          >
            <span className="text-[var(--color-gold)]">{meta.icon}</span>
            <span className="gold-text font-bold">{meta.name}</span>
            <span className="text-[var(--color-gold)]">Lv.{building.level}</span>
          </div>
        </div>
      ),
    });
  });


  villagers.forEach((v) => {
    if (v.phase === "inside") return;
    const size = 32 * zoom;
    entities.push({
      key: `v-${v.id}`,
      y: v.y,
      el: (
        <div className="absolute pointer-events-none" style={{ left: `${v.x}%`, top: `${v.y}%`, transform: "translate(-50%,-100%)", zIndex: Math.round(v.y * 10) }}>
          <div className="absolute left-1/2 -translate-x-1/2 rounded-[50%] bg-black/40 blur-[2px]" style={{ bottom: 0, width: size * 0.65, height: size * 0.18 }} />
          <img src={v.sprite} alt="" draggable={false} style={{ height: size, width: "auto", transform: `scaleX(${v.dir})`, filter: "brightness(0.92) saturate(1.04)" }} />
        </div>
      ),
    });
  });

  entities.sort((a, b) => a.y - b.y);

  return (
    <div className="min-h-screen relative overflow-hidden bg-background">
      <TopHUD state={state} totalPower={totalPower} />

      <div className="relative" style={{ height: "calc(100vh - 250px)", minHeight: 480 }}>
        <div ref={scrollRef} className="absolute inset-0 overflow-auto overscroll-contain" dir="ltr" style={{ WebkitOverflowScrolling: "touch" }}>
          <div
            ref={sceneRef}
            className="relative"
            style={{ width: sceneWidth, height: sceneHeight, touchAction: editMode ? "none" : "pan-x pan-y" }}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <img src={cityBg} alt="ساحة القلعة من الداخل" className="absolute inset-0 w-full h-full object-cover pointer-events-none" draggable={false} />
            <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.16) 0%, rgba(0,0,0,0.28) 100%)" }} />
            {entities.map((entity) => (
              <div key={entity.key} className="contents">{entity.el}</div>
            ))}
          </div>
        </div>

        <div className="absolute top-2 left-2 z-40 flex items-center gap-2">
          <button onClick={() => setEditMode((v) => !v)} className={`px-3 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1 ${editMode ? "bg-[var(--color-gold)] text-black border-black" : "bg-black/75 text-[var(--color-gold)] border-[var(--color-gold)]"}`}>
            <Move className="w-3 h-3" />{editMode ? "إنهاء التحريك" : "تحريك المباني"}
          </button>
          <button onClick={() => setZoom((z) => clamp(z - 0.15, 0.8, 1.8))} className="w-9 h-9 rounded-full bg-black/75 border border-[var(--color-gold)] text-[var(--color-gold)] flex items-center justify-center"><SearchX className="w-4 h-4" /></button>
          <button onClick={() => setZoom((z) => clamp(z + 0.15, 0.8, 1.8))} className="w-9 h-9 rounded-full bg-black/75 border border-[var(--color-gold)] text-[var(--color-gold)] flex items-center justify-center"><Search className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="px-2 py-2 bg-black/78 border-t border-[var(--color-gold)]/30 overflow-x-auto">
        <div className="flex gap-2 min-w-max">
          {BUILDABLE_TYPES.map((type) => {
            const meta = BUILDING_META[type];
            return (
              <button key={type} onClick={() => addBuilding(type)} className="ornate-frame rounded-lg px-2.5 py-2 min-w-[92px] flex flex-col items-center gap-1 text-center">
                <span className="text-[var(--color-gold)]">{meta.icon}</span>
                <span className="text-[11px] font-bold text-parchment">{meta.name}</span>
                <span className="text-[10px] text-muted-foreground">{fmt(meta.cost.gold)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {selected && selectedMeta && selectedCost && !editMode && (
        <UpgradeSheet
          key={selected.id}
          building={selected}
          meta={selectedMeta}
          cost={selectedCost}
          resources={state.resources}
          castleLevel={state.buildings.castle}
          onClose={() => setSelectedId(null)}
          onUpgrade={tryUpgrade}
          onInstant={() => {
            // instant costs an extra 683 gold flat like reference (small speed-up)
            if (state.resources.gold < 683) {
              setFlash("لا يكفي الذهب للترقية الفورية");
              return;
            }
            update((s) => ({
              ...s,
              resources: { ...s.resources, gold: s.resources.gold - 683 },
            }));
            tryUpgrade();
          }}
        />
      )}

      {flash && <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 bg-black/90 text-[var(--color-gold)] border border-[var(--color-gold)] rounded-full font-bold">{flash}</div>}

      <BottomNav state={state} rates={rates} zoom={zoom} />
    </div>
  );
}

function CostChip({ icon, v, have }: { icon: React.ReactNode; v: number; have: number }) {
  const ok = have >= v;
  return <div className={`flex items-center gap-1 justify-center px-2 py-1 rounded border ${ok ? "border-[var(--color-gold)]/50 text-parchment" : "border-red-500/60 text-red-400"}`}>{icon}<span className="font-bold">{fmt(v)}</span></div>;
}

function TopHUD({ state, totalPower }: { state: GameState; totalPower: number }) {
  return (
    <div className="relative z-20 bg-gradient-to-b from-black/92 to-black/70 border-b-2 border-[var(--color-gold)]/50 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="relative w-12 h-12 rounded-full ornate-frame flex items-center justify-center text-2xl">👑
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-black/90 text-[var(--color-gold)] text-[10px] font-bold px-1.5 rounded">م.{state.buildings.castle}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground">القوة</span>
            <span className="gold-text font-bold text-sm leading-tight">{fmt(totalPower)}</span>
            <div className="flex items-center gap-1 mt-0.5"><span className="text-[10px] px-1.5 rounded bg-[var(--color-gold)]/20 text-[var(--color-gold)] border border-[var(--color-gold)]/40">VIP{state.vip}</span></div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1 justify-end">
          <span className="resource-chip"><Wheat className="w-3 h-3 text-lime-400" />{fmt(state.resources.food)}</span>
          <span className="resource-chip"><TreePine className="w-3 h-3 text-orange-400" />{fmt(state.resources.wood)}</span>
          <span className="resource-chip"><Coins className="w-3 h-3 text-yellow-400" />{fmt(state.resources.gold)}</span>
          <span className="resource-chip"><Shield className="w-3 h-3 text-slate-300" />{fmt(state.resources.iron)}</span>
        </div>
      </div>
    </div>
  );
}

function BottomNav({ state, rates, zoom }: { state: GameState; rates: { food: number; wood: number; gold: number; iron: number }; zoom: number }) {
  return (
    <div className="absolute bottom-0 left-0 right-0 z-20">
      <div className="px-3 py-2 bg-black/80 border-y border-[var(--color-gold)]/40 flex items-center justify-between text-sm">
        <div className="flex items-center gap-2"><span className="text-[var(--color-gold)]">📜</span><span className="text-parchment">المدينة الكبرى — اسحب الخريطة وزوّم ({Math.round(zoom * 100)}%)</span></div>
        <span className="text-xs text-muted-foreground">+{rates.food}/ث</span>
      </div>
      <div className="grid grid-cols-5 bg-gradient-to-b from-[oklch(0.22_0.04_40)] to-[oklch(0.12_0.02_35)] border-t-2 border-[var(--color-gold)]/60">
        <NavBtn to="/" icon={<Crown className="w-5 h-5" />} label="المدينة" active />
        <NavBtn to="/army" icon={<Users className="w-5 h-5" />} label="الجيش" />
        <NavBtn to="/battle" icon={<Swords className="w-5 h-5" />} label="معركة" highlight />
        <NavBtn to="/world" icon={<Zap className="w-5 h-5" />} label="العالم" />
        <NavBtn to="/bag" icon={<Shield className="w-5 h-5" />} label="الحقيبة" />
      </div>
    </div>
  );
}

function NavBtn({ to, icon, label, active, highlight }: { to: string; icon: React.ReactNode; label: string; active?: boolean; highlight?: boolean }) {
  return (
    <Link to={to} className={`flex flex-col items-center gap-0.5 py-2.5 relative transition-colors ${active ? "text-[var(--color-gold)]" : "text-parchment/80"} hover:text-[var(--color-gold)]`}>
      <div className={`w-11 h-11 rounded-full flex items-center justify-center ${highlight ? "bg-gradient-to-b from-red-500 to-red-800 border-2 border-[var(--color-gold)] shadow-lg shadow-red-900/50 -mt-4" : ""}`}>{icon}</div>
      <span className="text-[11px] font-bold">{label}</span>
      {active && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-[var(--color-gold)] rounded-full" />}
    </Link>
  );
}

function UpgradeSheet({
  building,
  meta,
  cost,
  resources,
  castleLevel,
  onClose,
  onUpgrade,
  onInstant,
}: {
  building: CityBuildingInstance;
  meta: BuildingMeta;
  cost: { food: number; wood: number; gold: number; iron: number };
  resources: { food: number; wood: number; gold: number; iron: number };
  castleLevel: number;
  onClose: () => void;
  onUpgrade: () => void;
  onInstant: () => void;
}) {
  const nextLv = building.level + 1;
  // Fake "prerequisites" list, some met, some not — mirrors reference screens.
  const reqs = [
    { label: `القلعة مستوى ${Math.min(20, nextLv)}`, ok: castleLevel >= nextLv, blocking: castleLevel < nextLv },
    { label: `${fmt(cost.food)}`, ok: resources.food >= cost.food, blocking: resources.food < cost.food, emoji: "🌾" },
    { label: `${fmt(cost.wood)}`, ok: resources.wood >= cost.wood, blocking: resources.wood < cost.wood, emoji: "🪵" },
    { label: `${fmt(cost.iron)}`, ok: resources.iron >= cost.iron, blocking: resources.iron < cost.iron, emoji: "⛏️" },
  ];
  // Level-up bonuses illustrative deltas
  const bonuses = [
    { label: "زيادة الإنتاج", val: `+${Math.floor(8 + nextLv * 1.4)}%` },
    { label: "قوة المبنى", val: `+${Math.floor(120 + nextLv * 22)}` },
    { label: "سعة التخزين", val: `+${Math.floor(2000 + nextLv * 350)}` },
  ];
  // Rough countdown time (h:m:s)
  const totalSec = Math.max(60, nextLv * nextLv * 220);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const fmtT = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

  return (
    <div dir="rtl" className="fixed inset-0 z-[70] bg-black/85 flex flex-col animate-fade-in overflow-hidden">
      {/* header */}
      <div className="px-3 py-2 flex items-center justify-between border-b border-[var(--color-gold)]/40" style={{ background: "linear-gradient(180deg,#4a2a10,#1a0f04)" }}>
        <button onClick={onClose} className="w-9 h-9 rounded-full bg-black/70 border border-[var(--color-gold)]/60 flex items-center justify-center text-parchment text-lg">×</button>
        <div className="text-center">
          <div className="gold-text text-lg font-black">{meta.name}</div>
          <div className="text-parchment/80 text-xs">مستوى {building.level}</div>
        </div>
        <div className="w-9" />
      </div>

      {/* big illustration area */}
      <div className="relative flex-1 overflow-hidden">
        <img src={cityBg} alt="" className="absolute inset-0 w-full h-full object-cover opacity-90" />
        <div className="absolute inset-0" style={{
          background: "radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,.85) 100%)",
        }} />

        {/* Centered big icon "building" */}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <div
            className="relative flex items-center justify-center rounded-2xl border-2 border-[var(--color-gold)]/60"
            style={{
              width: 220,
              height: 220,
              background: "radial-gradient(circle at 50% 30%, rgba(255,205,84,.25), transparent 65%), linear-gradient(180deg,#3a2510,#1a0f04)",
              boxShadow: "0 20px 40px rgba(0,0,0,.6)",
            }}
          >
            <div className="text-[110px] leading-none drop-shadow-[0_6px_6px_rgba(0,0,0,.7)]">
              {emojiForType(meta.type)}
            </div>
            <span className="absolute bottom-2 right-2 bg-black/85 text-[var(--color-gold)] text-xs font-black px-2 py-0.5 rounded border border-[var(--color-gold)]/60">
              Lv. {building.level}
            </span>
          </div>

          {/* Next level bonuses */}
          <div className="w-[92%] max-w-md space-y-1.5">
            <div className="text-center gold-text text-sm font-black">المستوى التالي: {nextLv}</div>
            {bonuses.map((b) => (
              <div key={b.label} className="flex items-center justify-between px-3 py-1.5 rounded-md border border-[var(--color-gold)]/40" style={{ background: "rgba(0,0,0,.55)" }}>
                <span className="text-parchment/85 text-sm">{b.label}</span>
                <span className="flex items-center gap-1 text-emerald-400 font-black text-sm">
                  <span>▲</span>
                  <span>{b.val}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Requirements panel */}
      <div className="px-3 py-3 border-t border-[var(--color-gold)]/40" style={{ background: "linear-gradient(180deg,#1a0f04,#0a0602)" }}>
        <div className="flex items-center justify-center gap-3 text-parchment/70 text-xs mb-2">
          <span>◆◆</span>
          <span className="gold-text font-black text-sm">متطلبات</span>
          <span>◆◆</span>
        </div>
        <div className="space-y-1.5">
          {reqs.map((r, i) => (
            <div key={i} className="flex items-center gap-3">
              {r.ok ? (
                <span className="text-emerald-400 font-black text-lg">✓</span>
              ) : (
                <span className="text-red-500 font-black text-lg">✕</span>
              )}
              {!r.ok && r.blocking && (
                <button
                  className="px-2 py-0.5 rounded text-[10px] font-black border border-[var(--color-gold)]/70 text-[var(--color-gold)]"
                  style={{ background: "linear-gradient(180deg,#4a2a10,#2a1608)" }}
                >
                  انتقال
                </button>
              )}
              <div className="flex-1 flex items-center justify-end gap-2">
                <span className={`font-bold ${r.ok ? "text-parchment/90" : "text-red-400"}`}>{r.label}</span>
                {r.emoji && <span className="text-lg">{r.emoji}</span>}
              </div>
            </div>
          ))}
        </div>

        {/* Two big action buttons */}
        <div className="grid grid-cols-2 gap-3 mt-3">
          <button
            onClick={onUpgrade}
            className="rounded-lg py-2.5 border border-[var(--color-gold)]/70 flex flex-col items-center leading-tight"
            style={{ background: "linear-gradient(180deg,#5a3a10,#2a1608)" }}
          >
            <span className="text-[11px] text-parchment/80 flex items-center gap-1">
              <span className="font-mono">{fmtT}</span>
              <span className="text-[var(--color-gold)]">🕐</span>
            </span>
            <span className="text-parchment font-black">ترقية</span>
          </button>
          <button
            onClick={onInstant}
            className="rounded-lg py-2.5 border border-emerald-800 flex flex-col items-center leading-tight text-white"
            style={{ background: "linear-gradient(180deg,#3fb28a,#0a6a48)" }}
          >
            <span className="text-yellow-300 text-xs font-black flex items-center gap-1">
              <Coins className="w-3 h-3" /> 683
            </span>
            <span className="font-black">ترقية الآن</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function emojiForType(t: CityBuildingType): string {
  const map: Record<CityBuildingType, string> = {
    castle: "🏰",
    barracks: "⚔️",
    workshop: "🔨",
    farm: "🌾",
    mine: "⛏️",
    wheat: "🌾",
    hospital: "⛺",
    tower: "🗼",
    wall: "🧱",
    market: "🛒",
    mosque: "🕌",
    house: "🏠",
    well: "💧",
  };
  return map[t] ?? "🏛️";
}
