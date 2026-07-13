import { useEffect, useMemo, useRef, useState } from "react";
import cityBg from "@/assets/city-bg.jpg";
import { useGame, fmt, type GameState } from "@/lib/game-state";
import { Link } from "@tanstack/react-router";
import { Coins, Wheat, TreePine, Hammer, Crown, Swords, Shield, Users, Zap, Move } from "lucide-react";

type BuildingKey = keyof GameState["buildings"];

type BuildingSpec = {
  key: BuildingKey;
  name: string;
  role: string;
  icon: React.ReactNode;
  x: number; // percent
  y: number;
  render: (level: number) => React.ReactNode;
};

/* ---------- Building visuals (each unique) ---------- */

function Castle({ level }: { level: number }) {
  return (
    <div className="relative flex flex-col items-center pointer-events-none select-none">
      <div className="flex items-end">
        <Tower h={38} />
        <div className="relative -mx-1">
          <div className="w-14 h-10 bg-gradient-to-b from-[#c9a15a] to-[#6a4a1e] border-2 border-[#3a2410] rounded-t-md" />
          <div className="absolute top-0 left-0 right-0 h-2 flex justify-around">
            <span className="w-1.5 h-2 bg-[#3a2410]" />
            <span className="w-1.5 h-2 bg-[#3a2410]" />
            <span className="w-1.5 h-2 bg-[#3a2410]" />
          </div>
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-5 bg-[#2a1808] rounded-t-md" />
        </div>
        <Tower h={38} />
      </div>
      <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-red-600 text-lg">🚩</span>
      <span className="text-[10px] gold-text font-bold mt-0.5 drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">القصر · {level}</span>
    </div>
  );
}
function Tower({ h }: { h: number }) {
  return (
    <div className="relative w-6 flex flex-col items-center">
      <div className="w-0 h-0 border-l-[10px] border-r-[10px] border-b-[10px] border-l-transparent border-r-transparent border-b-red-700" />
      <div style={{ height: h }} className="w-6 bg-gradient-to-b from-[#b48a4a] to-[#5a3d16] border-2 border-[#3a2410] rounded-t-sm" />
    </div>
  );
}

function Barracks({ level }: { level: number }) {
  return (
    <div className="relative flex flex-col items-center pointer-events-none select-none">
      <div className="relative">
        <div className="w-0 h-0 border-l-[26px] border-r-[26px] border-b-[18px] border-l-transparent border-r-transparent border-b-[#8a1a1a]" />
        <div className="w-[52px] h-6 bg-gradient-to-b from-[#c2a06a] to-[#6a4a1e] border-2 border-[#3a2410]" />
        <span className="absolute left-1/2 -translate-x-1/2 -top-6 text-lg">⚔️</span>
      </div>
      <span className="text-[10px] gold-text font-bold drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">الثكنة · {level}</span>
    </div>
  );
}

function Workshop({ level }: { level: number }) {
  return (
    <div className="relative flex flex-col items-center pointer-events-none select-none">
      <div className="relative">
        <div className="w-12 h-3 bg-[#5a3d16]" />
        <div className="w-14 h-8 -ml-1 bg-gradient-to-b from-[#a67c48] to-[#4a2f10] border-2 border-[#3a2410] flex items-center justify-center">
          <Hammer className="w-4 h-4 text-orange-300" />
        </div>
        <span className="absolute -top-3 right-0 w-2 h-4 bg-[#5a3d16]" />
        <span className="absolute -top-6 right-0 w-2 h-2 rounded-full bg-orange-400 animate-torch" />
      </div>
      <span className="text-[10px] gold-text font-bold drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">الحدادة · {level}</span>
    </div>
  );
}

function Farm({ level }: { level: number }) {
  return (
    <div className="relative flex flex-col items-center pointer-events-none select-none">
      <div className="relative">
        <div className="w-0 h-0 border-l-[24px] border-r-[24px] border-b-[14px] border-l-transparent border-r-transparent border-b-[#7a5a2a]" />
        <div className="w-12 h-6 bg-gradient-to-b from-[#c9a15a] to-[#8a6a2a] border-2 border-[#3a2410]" />
        <div className="absolute -bottom-2 -left-3 flex gap-0.5">
          <span className="text-sm">🌾</span><span className="text-sm">🌾</span><span className="text-sm">🌾</span>
        </div>
        <div className="absolute -bottom-2 -right-3 flex gap-0.5">
          <span className="text-sm">🌾</span><span className="text-sm">🌾</span>
        </div>
      </div>
      <span className="text-[10px] gold-text font-bold mt-2 drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">المزرعة · {level}</span>
    </div>
  );
}

function Mine({ level }: { level: number }) {
  return (
    <div className="relative flex flex-col items-center pointer-events-none select-none">
      <div className="relative w-14 h-10">
        <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-b from-[#4a3a2a] to-[#1a0f08] rounded-t-full border-2 border-[#2a1808]" />
        <div className="absolute left-1/2 -translate-x-1/2 bottom-0 w-5 h-6 bg-black rounded-t-full" />
        <span className="absolute -top-1 right-0 text-base">⛏️</span>
        <span className="absolute bottom-1 left-1 text-[10px]">💰</span>
      </div>
      <span className="text-[10px] gold-text font-bold drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">المنجم · {level}</span>
    </div>
  );
}

const BUILDINGS: BuildingSpec[] = [
  { key: "castle",   name: "القصر",         role: "قوة الملك",    icon: <Crown className="w-4 h-4" />,   x: 50, y: 30, render: (l) => <Castle level={l} /> },
  { key: "barracks", name: "الثكنة",         role: "تدريب الجيش",  icon: <Swords className="w-4 h-4" />,  x: 20, y: 52, render: (l) => <Barracks level={l} /> },
  { key: "workshop", name: "ورشة الحدادة",   role: "خشب وأسلحة",    icon: <Hammer className="w-4 h-4" />,  x: 80, y: 52, render: (l) => <Workshop level={l} /> },
  { key: "farm",     name: "المزرعة",        role: "طعام للجنود",  icon: <Wheat className="w-4 h-4" />,   x: 28, y: 78, render: (l) => <Farm level={l} /> },
  { key: "mine",     name: "المنجم",         role: "ذهب وحديد",     icon: <Coins className="w-4 h-4" />,   x: 72, y: 78, render: (l) => <Mine level={l} /> },
];

const UPGRADE_COST = (lvl: number) => ({
  food: 200 * lvl, wood: 250 * lvl, gold: 400 * lvl, iron: 150 * lvl,
});

const POS_KEY = "sultan_positions_v1";
type PosMap = Record<BuildingKey, { x: number; y: number }>;

function loadPositions(): PosMap {
  const fallback = Object.fromEntries(BUILDINGS.map((b) => [b.key, { x: b.x, y: b.y }])) as PosMap;
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch { return fallback; }
}

/* ---------- Villagers (walking sprites) ---------- */

type Villager = {
  id: number;
  emoji: string;
  x: number; // percent
  y: number;
  tx: number;
  ty: number;
  speed: number;
  dir: 1 | -1;
};

function useVillagers(count = 8) {
  const [tick, setTick] = useState(0);
  const ref = useRef<Villager[]>([]);
  if (ref.current.length === 0) {
    const pool = ["🧑‍🌾", "👨‍🌾", "👩‍🌾", "🧕", "👷", "🧙", "🐐", "🐎", "🐕"];
    ref.current = Array.from({ length: count }, (_, i) => {
      const x = 10 + Math.random() * 80;
      const y = 40 + Math.random() * 45;
      return {
        id: i,
        emoji: pool[i % pool.length],
        x, y,
        tx: 10 + Math.random() * 80,
        ty: 40 + Math.random() * 45,
        speed: 0.05 + Math.random() * 0.08,
        dir: Math.random() > 0.5 ? 1 : -1,
      };
    });
  }
  useEffect(() => {
    let raf = 0;
    const step = () => {
      ref.current = ref.current.map((v) => {
        const dx = v.tx - v.x;
        const dy = v.ty - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.6) {
          return {
            ...v,
            tx: 10 + Math.random() * 80,
            ty: 40 + Math.random() * 45,
          };
        }
        const nx = v.x + (dx / dist) * v.speed;
        const ny = v.y + (dy / dist) * v.speed;
        return { ...v, x: nx, y: ny, dir: dx >= 0 ? 1 : -1 };
      });
      setTick((t) => (t + 1) % 1_000_000);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);
  return ref.current;
}

/* ---------- Main screen ---------- */

export function CityScreen() {
  const { state, update, rates, hydrated } = useGame();
  const [selected, setSelected] = useState<BuildingKey | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [positions, setPositions] = useState<PosMap>(() => loadPositions());
  const [editMode, setEditMode] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ key: BuildingKey; offX: number; offY: number } | null>(null);
  const villagers = useVillagers(9);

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
    const nx = Math.max(6, Math.min(94, px - offX));
    const ny = Math.max(15, Math.min(92, py - offY));
    setPositions((p) => ({ ...p, [key]: { x: nx, y: ny } }));
  }
  function onPointerUp() { dragRef.current = null; }

  if (!hydrated) return <div className="min-h-screen bg-background" />;

  return (
    <div className="min-h-screen relative overflow-hidden bg-background">
      <TopHUD state={state} />

      <div
        ref={mapRef}
        className="relative w-full touch-none"
        style={{ height: "calc(100vh - 220px)", minHeight: 420 }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <img src={cityBg} alt="مدينة السلطنة" className="absolute inset-0 w-full h-full object-cover" style={{ filter: "brightness(0.9) saturate(1.1)" }} />
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.55) 100%)" }} />

        {/* Edit toggle */}
        <button
          onClick={() => setEditMode((v) => !v)}
          className={`absolute top-2 left-2 z-30 px-3 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1 ${editMode ? "bg-[var(--color-gold)] text-black border-black" : "bg-black/70 text-[var(--color-gold)] border-[var(--color-gold)]"}`}
        >
          <Move className="w-3 h-3" />
          {editMode ? "تم الترتيب" : "تحريك المباني"}
        </button>

        {/* Villagers */}
        {villagers.map((v) => (
          <span
            key={v.id}
            className="absolute pointer-events-none select-none text-lg drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]"
            style={{
              left: `${v.x}%`,
              top: `${v.y}%`,
              transform: `translate(-50%,-50%) scaleX(${v.dir}) translateY(var(--bob,0px))`,
              animation: "march 0.45s ease-in-out infinite",
              zIndex: 5,
            }}
          >
            {v.emoji}
          </span>
        ))}

        {/* Buildings */}
        {BUILDINGS.map((b) => {
          const pos = positions[b.key];
          return (
            <div
              key={b.key}
              onPointerDown={(e) => onPointerDown(e, b.key)}
              onClick={() => { if (!editMode) setSelected(b.key); }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer ${editMode ? "ring-2 ring-[var(--color-gold)] ring-offset-2 ring-offset-black/50 rounded-md animate-pulse" : ""}`}
              style={{ left: `${pos.x}%`, top: `${pos.y}%`, zIndex: 10, touchAction: "none" }}
            >
              {b.render(state.buildings[b.key])}
            </div>
          );
        })}

        {/* Torches near castle */}
        <span className="absolute w-3 h-3 rounded-full bg-orange-400 animate-torch pointer-events-none" style={{ left: "48%", top: "34%" }} />
        <span className="absolute w-2 h-2 rounded-full bg-orange-300 animate-torch pointer-events-none" style={{ left: "52%", top: "34%", animationDelay: "0.4s" }} />
      </div>

      {sel && !editMode && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-[180px] w-[92%] max-w-md ornate-frame rounded-xl p-4 z-30 animate-scale-in">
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
