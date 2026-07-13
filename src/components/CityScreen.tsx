import { useEffect, useMemo, useRef, useState } from "react";
import cityBg from "@/assets/city-bg.jpg";
import bCastle from "@/assets/b-castle.png";
import bBarracks from "@/assets/b-barracks.png";
import bWorkshop from "@/assets/b-workshop.png";
import bFarm from "@/assets/b-farm.png";
import bMine from "@/assets/b-mine.png";
import vMan from "@/assets/villager-man.png";
import vWoman from "@/assets/villager-woman.png";
import vGuard from "@/assets/villager-guard.png";
import { useGame, fmt, type GameState } from "@/lib/game-state";
import { Link } from "@tanstack/react-router";
import { Coins, Wheat, TreePine, Hammer, Crown, Swords, Shield, Users, Zap, Move } from "lucide-react";

type BuildingKey = keyof GameState["buildings"];

type BuildingSpec = {
  key: BuildingKey;
  name: string;
  role: string;
  img: string;
  size: number; // width in px
  x: number;    // percent center
  y: number;    // percent bottom of building
  doorY: number; // percent offset from top for door
};

const BUILDINGS: BuildingSpec[] = [
  { key: "castle",   name: "القصر",       role: "قوة الملك",   img: bCastle,   size: 200, x: 50, y: 46, doorY: 0.85 },
  { key: "barracks", name: "الثكنة",       role: "تدريب الجيش", img: bBarracks, size: 130, x: 18, y: 62, doorY: 0.80 },
  { key: "workshop", name: "الحدادة",      role: "خشب وأسلحة",  img: bWorkshop, size: 140, x: 82, y: 62, doorY: 0.82 },
  { key: "farm",     name: "المزرعة",      role: "طعام للجنود", img: bFarm,     size: 130, x: 26, y: 88, doorY: 0.80 },
  { key: "mine",     name: "المنجم",       role: "ذهب وحديد",    img: bMine,     size: 140, x: 74, y: 88, doorY: 0.85 },
];

const UPGRADE_COST = (lvl: number) => ({
  food: 200 * lvl, wood: 250 * lvl, gold: 400 * lvl, iron: 150 * lvl,
});

const POS_KEY = "sultan_positions_v2";
type PosMap = Record<BuildingKey, { x: number; y: number }>;
function loadPositions(): PosMap {
  const fb = Object.fromEntries(BUILDINGS.map((b) => [b.key, { x: b.x, y: b.y }])) as PosMap;
  if (typeof window === "undefined") return fb;
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (!raw) return fb;
    return { ...fb, ...JSON.parse(raw) };
  } catch { return fb; }
}

/* ---------- Villagers walking + entering buildings ---------- */

type Phase = "walking" | "entering" | "inside" | "leaving";
type Villager = {
  id: number;
  sprite: string;
  x: number; y: number;
  targetKey: BuildingKey;
  tx: number; ty: number;
  speed: number;
  dir: 1 | -1;
  phase: Phase;
  phaseUntil: number;
  size: number;
};

function useVillagers(positions: PosMap, count = 7) {
  const sprites = [vMan, vWoman, vGuard];
  const [, force] = useState(0);
  const ref = useRef<Villager[]>([]);
  const posRef = useRef(positions);
  posRef.current = positions;

  const doorOf = (key: BuildingKey) => {
    const b = BUILDINGS.find((x) => x.key === key)!;
    const p = posRef.current[key];
    return { x: p.x, y: p.y - 1 }; // approx door location (bottom center of building)
    // small offset already in placement
    void b;
  };

  if (ref.current.length === 0) {
    ref.current = Array.from({ length: count }, (_, i) => {
      const key = BUILDINGS[i % BUILDINGS.length].key;
      const d = { x: 20 + Math.random() * 60, y: 55 + Math.random() * 30 };
      return {
        id: i,
        sprite: sprites[i % sprites.length],
        x: d.x, y: d.y,
        targetKey: key,
        tx: posRef.current[key].x,
        ty: posRef.current[key].y - 2,
        speed: 0.12 + Math.random() * 0.08,
        dir: 1,
        phase: "walking",
        phaseUntil: 0,
        size: 26 + Math.floor(Math.random() * 8),
      } as Villager;
    });
  }

  useEffect(() => {
    let raf = 0;
    const step = () => {
      const now = performance.now();
      ref.current = ref.current.map((v) => {
        if (v.phase === "inside") {
          if (now >= v.phaseUntil) {
            // come back out
            const d = doorOf(v.targetKey);
            const nextKey = BUILDINGS[(BUILDINGS.findIndex((b) => b.key === v.targetKey) + 1 + Math.floor(Math.random() * (BUILDINGS.length - 1))) % BUILDINGS.length].key;
            const nd = posRef.current[nextKey];
            return { ...v, phase: "leaving", x: d.x, y: d.y, tx: nd.x, ty: nd.y - 2, targetKey: nextKey, phaseUntil: 0 };
          }
          return v;
        }
        const dx = v.tx - v.x;
        const dy = v.ty - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.8) {
          if (v.phase === "walking" || v.phase === "leaving") {
            // arrived at building -> enter
            return { ...v, phase: "inside", phaseUntil: now + 1500 + Math.random() * 2000 };
          }
        }
        const nx = v.x + (dx / dist) * v.speed;
        const ny = v.y + (dy / dist) * v.speed;
        return { ...v, x: nx, y: ny, dir: dx >= 0 ? 1 : -1, phase: v.phase === "leaving" ? "walking" : v.phase };
      });
      force((t) => (t + 1) % 1_000_000);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return ref.current;
}

/* ---------- Main ---------- */

export function CityScreen() {
  const { state, update, rates, hydrated } = useGame();
  const [selected, setSelected] = useState<BuildingKey | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [positions, setPositions] = useState<PosMap>(() => loadPositions());
  const [editMode, setEditMode] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ key: BuildingKey; offX: number; offY: number } | null>(null);
  const villagers = useVillagers(positions, 8);

  useEffect(() => {
    if (typeof window !== "undefined") localStorage.setItem(POS_KEY, JSON.stringify(positions));
  }, [positions]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 1400);
    return () => clearTimeout(t);
  }, [flash]);

  const sel = useMemo(() => BUILDINGS.find((b) => b.key === selected), [selected]);
  const cost = sel ? UPGRADE_COST(state.buildings[sel.key]) : null;

  function tryUpgrade() {
    if (!sel || !cost) return;
    const r = state.resources;
    if (r.food < cost.food || r.wood < cost.wood || r.gold < cost.gold || r.iron < cost.iron) {
      setFlash("موارد غير كافية");
      return;
    }
    update((s) => ({
      ...s,
      resources: {
        food: s.resources.food - cost.food,
        wood: s.resources.wood - cost.wood,
        gold: s.resources.gold - cost.gold,
        iron: s.resources.iron - cost.iron,
      },
      buildings: { ...s.buildings, [sel.key]: s.buildings[sel.key] + 1 },
      power: s.power + 350,
    }));
    setFlash(`تمت ترقية ${sel.name}!`);
  }

  function onPointerDown(e: React.PointerEvent, key: BuildingKey) {
    if (!editMode) return;
    e.stopPropagation();
    const rect = mapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    dragRef.current = { key, offX: px - positions[key].x, offY: py - positions[key].y };
    (e.target as Element).setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!dragRef.current || !editMode) return;
    const rect = mapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    const { key, offX, offY } = dragRef.current;
    const nx = Math.max(8, Math.min(92, px - offX));
    const ny = Math.max(28, Math.min(95, py - offY));
    setPositions((p) => ({ ...p, [key]: { x: nx, y: ny } }));
  }
  function onPointerUp() { dragRef.current = null; }

  if (!hydrated) return <div className="min-h-screen bg-background" />;

  // sort villagers/buildings by y for correct depth stacking
  const allEntities: Array<{ y: number; el: React.ReactNode; key: string }> = [];

  BUILDINGS.forEach((b) => {
    const pos = positions[b.key];
    const lvl = state.buildings[b.key];
    allEntities.push({
      y: pos.y,
      key: `b-${b.key}`,
      el: (
        <div
          onPointerDown={(e) => onPointerDown(e, b.key)}
          onClick={() => { if (!editMode) setSelected(b.key); }}
          className={`absolute cursor-pointer group ${editMode ? "ring-2 ring-[var(--color-gold)] rounded-lg animate-pulse" : ""}`}
          style={{
            left: `${pos.x}%`,
            top: `${pos.y}%`,
            width: b.size,
            height: b.size,
            transform: "translate(-50%,-100%)",
            touchAction: "none",
          }}
        >
          <img
            src={b.img}
            alt={b.name}
            className="w-full h-full object-contain drop-shadow-[0_10px_10px_rgba(0,0,0,0.55)] transition-transform group-hover:-translate-y-1"
            draggable={false}
          />
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/85 border border-[var(--color-gold)]/70 text-[10px] whitespace-nowrap">
            <span className="gold-text font-bold">{b.name}</span>
            <span className="text-[var(--color-gold)]">Lv.{lvl}</span>
          </div>
        </div>
      ),
    });
  });

  villagers.forEach((v) => {
    if (v.phase === "inside") return;
    allEntities.push({
      y: v.y,
      key: `v-${v.id}`,
      el: (
        <div
          className="absolute pointer-events-none select-none"
          style={{ left: `${v.x}%`, top: `${v.y}%`, transform: "translate(-50%,-100%)" }}
        >
          {/* ground shadow */}
          <div
            className="absolute left-1/2 -translate-x-1/2 rounded-[50%] bg-black/45 blur-[2px]"
            style={{ bottom: -2, width: v.size * 0.7, height: v.size * 0.18 }}
          />
          <img
            src={v.sprite}
            alt=""
            draggable={false}
            style={{
              height: v.size,
              width: "auto",
              transform: `scaleX(${v.dir})`,
              filter: "brightness(0.9) saturate(1.05) drop-shadow(0 2px 2px rgba(0,0,0,0.55))",
            }}
          />
        </div>
      ),
    });
  });



  allEntities.sort((a, b) => a.y - b.y);

  return (
    <div className="min-h-screen relative overflow-hidden bg-background">
      <TopHUD state={state} />

      <div
        ref={mapRef}
        className="relative w-full touch-none"
        style={{ height: "calc(100vh - 220px)", minHeight: 480 }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <img src={cityBg} alt="مدينة السلطنة" className="absolute inset-0 w-full h-full object-cover" style={{ filter: "brightness(0.92) saturate(1.05)" }} />
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.55) 100%)" }} />

        <button
          onClick={() => setEditMode((v) => !v)}
          className={`absolute top-2 left-2 z-40 px-3 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1 ${editMode ? "bg-[var(--color-gold)] text-black border-black" : "bg-black/70 text-[var(--color-gold)] border-[var(--color-gold)]"}`}
        >
          <Move className="w-3 h-3" />
          {editMode ? "تم" : "تحريك"}
        </button>

        {allEntities.map((e) => (
          <div key={e.key} style={{ position: "absolute", inset: 0 }}>{e.el}</div>
        ))}
      </div>

      {sel && !editMode && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-[180px] w-[92%] max-w-md ornate-frame rounded-xl p-4 z-40 animate-scale-in">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-xl gold-text font-bold">{sel.name}</h3>
              <p className="text-xs text-muted-foreground">{sel.role} — المستوى {state.buildings[sel.key]}</p>
            </div>
            <button onClick={() => setSelected(null)} className="text-muted-foreground text-xl leading-none">×</button>
          </div>
          {cost && (
            <div className="grid grid-cols-4 gap-2 text-xs mb-3">
              <CostChip icon={<Wheat className="w-3 h-3" />} v={cost.food} have={state.resources.food} />
              <CostChip icon={<TreePine className="w-3 h-3" />} v={cost.wood} have={state.resources.wood} />
              <CostChip icon={<Coins className="w-3 h-3" />} v={cost.gold} have={state.resources.gold} />
              <CostChip icon={<Shield className="w-3 h-3" />} v={cost.iron} have={state.resources.iron} />
            </div>
          )}
          <button onClick={tryUpgrade} className="btn-gold btn-gold-hover w-full">
            ترقية إلى المستوى {state.buildings[sel.key] + 1}
          </button>
        </div>
      )}

      {flash && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-black/85 text-[var(--color-gold)] border border-[var(--color-gold)] rounded-full animate-float-up font-bold">
          {flash}
        </div>
      )}

      <BottomNav state={state} rates={rates} />
    </div>
  );
}

function CostChip({ icon, v, have }: { icon: React.ReactNode; v: number; have: number }) {
  const ok = have >= v;
  return (
    <div className={`flex items-center gap-1 justify-center px-2 py-1 rounded border ${ok ? "border-[var(--color-gold)]/50 text-parchment" : "border-red-500/60 text-red-400"}`}>
      {icon}
      <span className="font-bold">{fmt(v)}</span>
    </div>
  );
}

function TopHUD({ state }: { state: GameState }) {
  return (
    <div className="relative z-20 bg-gradient-to-b from-black/90 to-black/60 border-b-2 border-[var(--color-gold)]/50 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="relative w-12 h-12 rounded-full ornate-frame flex items-center justify-center text-2xl">
            👑
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-black/90 text-[var(--color-gold)] text-[10px] font-bold px-1.5 rounded">
              م.{state.buildings.castle}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground">القوة</span>
            <span className="gold-text font-bold text-sm leading-tight">{fmt(state.power)}</span>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="text-[10px] px-1.5 rounded bg-[var(--color-gold)]/20 text-[var(--color-gold)] border border-[var(--color-gold)]/40">VIP{state.vip}</span>
            </div>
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

function BottomNav({ state, rates }: { state: GameState; rates: { food: number; wood: number; gold: number; iron: number } }) {
  return (
    <div className="absolute bottom-0 left-0 right-0 z-20">
      <div className="px-3 py-2 bg-black/80 border-y border-[var(--color-gold)]/40 flex items-center justify-between text-sm">
        <div className="flex items-center gap-2">
          <span className="text-[var(--color-gold)]">📜</span>
          <span className="text-parchment">الفصل {state.chapter}: تدريب الأبطال ({Math.min(3 + state.wins, 5)}/5)</span>
        </div>
        <span className="text-xs text-muted-foreground">+{rates.food}/ث</span>
      </div>

      <div className="grid grid-cols-5 bg-gradient-to-b from-[oklch(0.22_0.04_40)] to-[oklch(0.12_0.02_35)] border-t-2 border-[var(--color-gold)]/60">
        <NavBtn to="/" icon={<Crown className="w-5 h-5" />} label="المدينة" active />
        <NavBtn to="/army" icon={<Users className="w-5 h-5" />} label="الجيش" />
        <NavBtn to="/battle" icon={<Swords className="w-5 h-5" />} label="معركة" highlight />
        <NavBtn to="/world" icon={<Zap className="w-5 h-5" />} label="العالم" />
        <NavBtn to="/hero" icon={<Shield className="w-5 h-5" />} label="بطل" />
      </div>
    </div>
  );
}

function NavBtn({ to, icon, label, active, highlight }: { to: string; icon: React.ReactNode; label: string; active?: boolean; highlight?: boolean }) {
  return (
    <Link
      to={to}
      className={`flex flex-col items-center gap-0.5 py-2.5 relative transition-colors ${active ? "text-[var(--color-gold)]" : "text-parchment/80"} hover:text-[var(--color-gold)]`}
    >
      <div className={`w-11 h-11 rounded-full flex items-center justify-center ${highlight ? "bg-gradient-to-b from-red-500 to-red-800 border-2 border-[var(--color-gold)] shadow-lg shadow-red-900/50 -mt-4" : ""}`}>
        {icon}
      </div>
      <span className="text-[11px] font-bold">{label}</span>
      {active && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-[var(--color-gold)] rounded-full" />}
    </Link>
  );
}
