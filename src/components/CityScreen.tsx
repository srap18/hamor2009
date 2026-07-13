import { useEffect, useMemo, useState } from "react";
import cityBg from "@/assets/city-bg.jpg";
import { useGame, fmt, type GameState } from "@/lib/game-state";
import { Link } from "@tanstack/react-router";
import { Coins, Wheat, TreePine, Hammer, Crown, Swords, Shield, Users, Zap } from "lucide-react";

type BuildingKey = keyof GameState["buildings"];

type BuildingSpec = {
  key: BuildingKey;
  name: string;
  role: string;
  icon: React.ReactNode;
  // position on the map (percent)
  x: number;
  y: number;
  color: string;
};

const BUILDINGS: BuildingSpec[] = [
  { key: "castle", name: "القصر", role: "قوة الملك", icon: <Crown className="w-4 h-4" />, x: 50, y: 32, color: "from-amber-400 to-amber-700" },
  { key: "barracks", name: "الثكنة", role: "تدريب الجيش", icon: <Swords className="w-4 h-4" />, x: 22, y: 55, color: "from-red-500 to-red-800" },
  { key: "workshop", name: "ورشة الحدادة", role: "خشب وأسلحة", icon: <Hammer className="w-4 h-4" />, x: 78, y: 55, color: "from-orange-500 to-orange-800" },
  { key: "farm", name: "المزرعة", role: "طعام للجنود", icon: <Wheat className="w-4 h-4" />, x: 30, y: 78, color: "from-lime-500 to-yellow-700" },
  { key: "mine", name: "المنجم", role: "ذهب وحديد", icon: <Coins className="w-4 h-4" />, x: 70, y: 78, color: "from-yellow-400 to-amber-700" },
];

const UPGRADE_COST = (lvl: number) => ({
  food: 200 * lvl,
  wood: 250 * lvl,
  gold: 400 * lvl,
  iron: 150 * lvl,
});

export function CityScreen() {
  const { state, update, rates, hydrated } = useGame();
  const [selected, setSelected] = useState<BuildingKey | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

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

  if (!hydrated) return <div className="min-h-screen bg-background" />;

  return (
    <div className="min-h-screen relative overflow-hidden bg-background">
      {/* Top HUD */}
      <TopHUD state={state} />

      {/* City map */}
      <div className="relative w-full" style={{ height: "calc(100vh - 220px)", minHeight: 420 }}>
        <img
          src={cityBg}
          alt="مدينة السلطنة"
          className="absolute inset-0 w-full h-full object-cover"
          style={{ filter: "brightness(0.95) saturate(1.1)" }}
        />
        {/* vignette */}
        <div className="absolute inset-0 pointer-events-none"
             style={{ background: "radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.55) 100%)" }} />

        {/* Buildings hotspots */}
        {BUILDINGS.map((b) => (
          <button
            key={b.key}
            onClick={() => setSelected(b.key)}
            className="absolute -translate-x-1/2 -translate-y-1/2 group"
            style={{ left: `${b.x}%`, top: `${b.y}%` }}
          >
            <div className={`relative w-16 h-16 rounded-full bg-gradient-to-b ${b.color} border-2 border-[var(--color-gold)] shadow-[0_6px_16px_rgba(0,0,0,0.5)] flex items-center justify-center text-black transition-transform group-hover:scale-110 group-active:scale-95`}>
              {b.icon}
              <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full bg-black/85 text-[var(--color-gold)] text-xs font-bold flex items-center justify-center border border-[var(--color-gold)]">
                {state.buildings[b.key]}
              </span>
            </div>
            <div className="mt-1 text-center text-xs font-bold gold-text whitespace-nowrap drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">
              {b.name}
            </div>
          </button>
        ))}

        {/* Torch particles */}
        <span className="absolute w-3 h-3 rounded-full bg-orange-400 animate-torch pointer-events-none" style={{ left: "48%", top: "34%" }} />
        <span className="absolute w-2 h-2 rounded-full bg-orange-300 animate-torch pointer-events-none" style={{ left: "52%", top: "34%", animationDelay: "0.4s" }} />
      </div>

      {/* Building panel */}
      {sel && (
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

      {/* Bottom nav */}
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
        {/* Avatar + VIP */}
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

        {/* Resources */}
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
      {/* Chapter bar */}
      <div className="px-3 py-2 bg-black/80 border-y border-[var(--color-gold)]/40 flex items-center justify-between text-sm">
        <div className="flex items-center gap-2">
          <span className="text-[var(--color-gold)]">📜</span>
          <span className="text-parchment">الفصل {state.chapter}: تدريب الأبطال ({Math.min(3 + state.wins, 5)}/5)</span>
        </div>
        <span className="text-xs text-muted-foreground">+{rates.food}/ث</span>
      </div>

      {/* Nav buttons */}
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
