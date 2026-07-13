import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useGame, fmt } from "@/lib/game-state";
import heroArcher from "@/assets/hero-archer.jpg";
import heroKnight from "@/assets/hero-knight.jpg";
import heroSoldier from "@/assets/hero-soldier.jpg";
import {
  ChevronRight,
  Wheat,
  Coins,
  Crown,
  Users,
  Swords,
  Zap,
  Shield,
  Plus,
  Minus,
  AlertCircle,
  Volume2,
} from "lucide-react";

type Tier = "cavalry" | "knight" | "soldier";

type Trooper = {
  key: Tier;
  name: string;
  hero: string;
  atk: number;
  def: number;
  hp: number;
  cost: { food: number; wood: number; iron: number; gold: number; time: number };
  count: number; // held count
  badge: number; // roman-style rank badge shown on chip: ٤ ٣ ٦
};

export function ArmyScreen() {
  const { state, update, hydrated } = useGame();
  const [tier, setTier] = useState<Tier>("cavalry");
  const [qty, setQty] = useState(360);
  const [flash, setFlash] = useState<string | null>(null);

  const troopers: Record<Tier, Trooper> = useMemo(
    () => ({
      cavalry: {
        key: "cavalry",
        name: "الفارس الرامي",
        hero: heroArcher,
        atk: 40,
        def: 14,
        hp: 121,
        cost: { food: 61200, wood: 7200, iron: 720, gold: 601, time: 3 * 3600 + 42 * 60 + 2 },
        count: state.army.cavalry,
        badge: 4,
      },
      knight: {
        key: "knight",
        name: "الفارس العربي",
        hero: heroKnight,
        atk: 38,
        def: 9,
        hp: 91,
        cost: { food: 54000, wood: 0, iron: 0, gold: 423, time: 2 * 3600 + 35 * 60 + 54 },
        count: state.army.archers,
        badge: 3,
      },
      soldier: {
        key: "soldier",
        name: "المشاة السلطاني",
        hero: heroSoldier,
        atk: 22,
        def: 18,
        hp: 60,
        cost: { food: 28000, wood: 4200, iron: 0, gold: 220, time: 60 * 60 + 30 * 60 },
        count: state.army.soldiers,
        badge: 6,
      },
    }),
    [state.army]
  );

  const t = troopers[tier];
  const maxAffordable = Math.min(1360, Math.floor(state.resources.food / Math.max(1, t.cost.food / 360)));

  function fmtDur(sec: number) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function bump(dir: number) {
    setQty((q) => Math.max(0, Math.min(1360, q + dir * 10)));
  }
  function setPct(pct: number) {
    setQty(Math.floor(1360 * pct));
  }

  function train(instant: boolean) {
    const c = t.cost;
    const foodNeed = Math.floor((c.food / 360) * qty);
    const woodNeed = Math.floor((c.wood / 360) * qty);
    const ironNeed = Math.floor((c.iron / 360) * qty);
    const goldNeed = instant ? c.gold : 0;
    if (
      state.resources.food < foodNeed ||
      state.resources.wood < woodNeed ||
      state.resources.iron < ironNeed ||
      state.resources.gold < goldNeed
    ) {
      setFlash("موارد غير كافية");
      setTimeout(() => setFlash(null), 1200);
      return;
    }
    update((s) => ({
      ...s,
      resources: {
        ...s.resources,
        food: s.resources.food - foodNeed,
        wood: s.resources.wood - woodNeed,
        iron: s.resources.iron - ironNeed,
        gold: s.resources.gold - goldNeed,
      },
      army: {
        soldiers: s.army.soldiers + (tier === "soldier" ? qty : 0),
        archers: s.army.archers + (tier === "knight" ? qty : 0),
        cavalry: s.army.cavalry + (tier === "cavalry" ? qty : 0),
      },
      power: s.power + qty * (tier === "cavalry" ? 30 : tier === "knight" ? 22 : 12),
    }));
    setFlash(instant ? `تم تدريب ${qty} فوراً` : `بدأ تدريب ${qty}`);
    setTimeout(() => setFlash(null), 1200);
  }

  if (!hydrated) return <div className="min-h-screen bg-background" />;

  return (
    <div dir="rtl" className="min-h-screen relative bg-[#1a0f04] text-parchment overflow-hidden">
      {/* Wooden top bar */}
      <div
        className="relative px-3 pt-2 pb-2"
        style={{
          background: "linear-gradient(180deg, #4a2a10 0%, #2a1608 60%, #1a0f04 100%)",
          borderBottom: "2px solid rgba(255,205,84,.45)",
        }}
      >
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-gradient-to-b from-yellow-500 to-orange-900 border-2 border-[var(--color-gold)]"
          >
            <ChevronRight className="w-4 h-4 text-black" />
          </Link>
          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="flex items-center gap-1">{fmt(state.resources.iron)} <span className="text-slate-300">⛏️</span></span>
            <span className="flex items-center gap-1">{fmt(state.resources.wood)} <span className="text-amber-500">🪵</span></span>
            <span className="flex items-center gap-1">{fmt(state.resources.food)} <span className="text-lime-400">🌾</span></span>
          </div>
        </div>
      </div>

      {/* Hero scene */}
      <div className="relative" style={{ height: 460 }}>
        <img
          src={t.hero}
          alt={t.name}
          width={960}
          height={1280}
          className="absolute inset-0 w-full h-full object-cover"
        />
        {/* Stats card top-right */}
        <div className="absolute top-2 right-2 space-y-1 z-10">
          {[
            { label: "الهجوم", val: t.atk, delta: "+1", color: "bg-blue-500" },
            { label: "الدفاع", val: t.def, delta: "+1", color: "bg-emerald-500" },
            { label: "الصحة", val: t.hp, delta: "+5", color: "bg-red-500" },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-2 text-[11px] bg-black/55 px-2 py-1 rounded border border-[var(--color-gold)]/40">
              <span className="text-emerald-300 font-bold">{s.delta}</span>
              <div className="w-16 h-2 bg-black/60 rounded overflow-hidden border border-black/60">
                <div className={`h-full ${s.color}`} style={{ width: `${Math.min(100, s.val)}%` }} />
              </div>
              <span className="text-parchment font-bold w-6 text-right">{s.val}</span>
              <span className="text-parchment/80">:{s.label}</span>
            </div>
          ))}
        </div>
        {/* Alert bell */}
        <button className="absolute top-24 right-2 w-9 h-9 rounded-full bg-black/60 border border-[var(--color-gold)]/50 flex items-center justify-center">
          <AlertCircle className="w-4 h-4 text-red-400" />
        </button>

        {/* Left column skill icons */}
        <div className="absolute right-2 bottom-4 flex flex-col gap-2">
          {["⚡", "🏃", "🌪️"].map((s, i) => (
            <div key={i} className="relative w-11 h-11 rounded-full border-2 border-[var(--color-gold)] bg-gradient-to-b from-yellow-500 to-orange-900 flex items-center justify-center text-lg shadow-lg">
              {s}
              <span className="absolute -bottom-2 right-1/2 translate-x-1/2 text-[9px] px-1 py-[1px] rounded bg-black/85 border border-[var(--color-gold)] gold-text font-black">
                Lv.1
              </span>
            </div>
          ))}
        </div>

        {/* Bottom gradient */}
        <div className="absolute inset-x-0 bottom-0 h-24 pointer-events-none" style={{
          background: "linear-gradient(180deg, transparent, rgba(0,0,0,.95))",
        }} />
      </div>

      {/* Panel */}
      <div className="relative -mt-6 rounded-t-2xl px-4 pt-3 pb-40" style={{
        background: "linear-gradient(180deg, #2a1e10 0%, #1a1108 100%)",
        borderTop: "2px solid rgba(255,205,84,.35)",
      }}>
        {/* Name + count */}
        <h2 className="text-center gold-text text-lg font-black">{t.name}</h2>
        <div className="mt-1 flex items-center justify-center gap-2 text-parchment/85">
          <div className="w-5 h-5 rounded-full bg-red-700 border border-red-400 flex items-center justify-center">
            <Minus className="w-3 h-3 text-white" />
          </div>
          <span className="font-bold">لديك: {fmt(t.count)}</span>
        </div>

        {/* Tier picker (chips) */}
        <div className="mt-3 flex items-center justify-center gap-4 relative">
          {(["cavalry", "knight", "soldier"] as Tier[]).map((k) => {
            const active = k === tier;
            const tr = troopers[k];
            return (
              <button
                key={k}
                onClick={() => setTier(k)}
                className="relative"
                style={{
                  transform: active ? "scale(1.15)" : "scale(1)",
                  transition: "transform .2s",
                }}
              >
                <div
                  className="w-16 h-16 rounded-full overflow-hidden border-2 shadow-lg"
                  style={{
                    borderColor: active ? "#f6c94a" : "rgba(255,205,84,.35)",
                    boxShadow: active ? "0 0 14px rgba(255,205,84,.7)" : "none",
                  }}
                >
                  <img src={tr.hero} alt={tr.name} className="w-full h-full object-cover" />
                </div>
                <span className="absolute -top-1 right-1 gold-text text-xs font-black">
                  {tr.badge === 4 ? "٤" : tr.badge === 3 ? "٣" : "٦"}
                </span>
              </button>
            );
          })}
          <div className="absolute -bottom-2 left-0 right-0 flex justify-center">
            <div className="w-24 h-1 bg-gradient-to-r from-transparent via-[var(--color-gold)] to-transparent" />
          </div>
          <button className="absolute -left-2 -bottom-1 w-9 h-9 rounded-full bg-black/70 border border-[var(--color-gold)]/60 flex items-center justify-center">
            <Volume2 className="w-4 h-4 text-parchment/80" />
          </button>
        </div>

        {/* Cost row */}
        <div className="mt-6 flex items-center justify-center gap-6 text-sm">
          <CostCell icon="⛏️" val={Math.floor((t.cost.iron / 360) * qty)} />
          <CostCell icon="🪵" val={Math.floor((t.cost.wood / 360) * qty)} />
          <CostCell icon="🌾" val={Math.floor((t.cost.food / 360) * qty)} />
        </div>

        {/* Qty slider row */}
        <div className="mt-4 flex items-center gap-2">
          <div
            className="px-4 py-1.5 rounded-md text-parchment font-black border border-[var(--color-gold)]/60"
            style={{ background: "linear-gradient(180deg,#d8ba7e,#8a5a10)", color: "#2a1608" }}
          >
            {qty}
          </div>
          <button
            onClick={() => bump(-1)}
            className="w-9 h-9 rounded-md flex items-center justify-center border border-[var(--color-gold)]/60 font-black text-parchment"
            style={{ background: "linear-gradient(180deg,#5a3a10,#2a1608)" }}
          >
            <Minus className="w-4 h-4" />
          </button>
          <div className="flex-1 relative h-6 flex items-center">
            <div className="absolute inset-x-0 h-2 rounded-full bg-black/70 border border-[var(--color-gold)]/40" />
            <div
              className="absolute h-2 rounded-full"
              style={{
                right: 0,
                width: `${(qty / 1360) * 100}%`,
                background: "linear-gradient(90deg,#f6c94a,#f68a10)",
              }}
            />
            <input
              type="range"
              min={0}
              max={1360}
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
              className="absolute inset-0 w-full opacity-0 cursor-pointer"
            />
            <div
              className="absolute w-5 h-5 rounded-full border-2 border-yellow-200 shadow"
              style={{
                right: `calc(${(qty / 1360) * 100}% - 10px)`,
                background: "linear-gradient(180deg,#fff5c2,#f6a91a)",
              }}
            />
          </div>
          <button
            onClick={() => bump(1)}
            className="w-9 h-9 rounded-md flex items-center justify-center border border-[var(--color-gold)]/60 text-parchment font-black"
            style={{ background: "linear-gradient(180deg,#5a3a10,#2a1608)" }}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Percent presets */}
        <div className="mt-2 flex justify-between text-[11px] gold-text font-bold px-1">
          {[0.25, 0.5, 0.75, 1].map((p) => (
            <button key={p} onClick={() => setPct(p)} className="opacity-80 hover:opacity-100">
              {Math.round(p * 100)}%
            </button>
          ))}
          <button onClick={() => setQty(maxAffordable)} className="text-emerald-400">MAX</button>
        </div>

        {/* Timer */}
        <div className="mt-4 flex items-center justify-center gap-2 text-parchment/90">
          <span className="text-sm font-mono font-black">{fmtDur(t.cost.time)}</span>
          <span className="text-[var(--color-gold)]">🕐</span>
        </div>

        {/* Two big buttons */}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button
            onClick={() => train(false)}
            className="py-3 rounded-lg font-black text-parchment border border-[var(--color-gold)]/70"
            style={{ background: "linear-gradient(180deg,#5a3a10,#2a1608)" }}
          >
            تدريب
          </button>
          <button
            onClick={() => train(true)}
            className="py-3 rounded-lg font-black text-emerald-50 border border-emerald-800 flex items-center justify-center gap-2 relative"
            style={{ background: "linear-gradient(180deg,#3fb28a,#0a6a48)" }}
          >
            <Coins className="w-4 h-4 text-yellow-300" />
            <div className="flex flex-col leading-tight">
              <span className="text-yellow-300 text-xs font-black">{fmt(t.cost.gold)}</span>
              <span className="text-white">درب الآن</span>
            </div>
          </button>
        </div>
      </div>

      {flash && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 bg-black/90 text-[var(--color-gold)] border border-[var(--color-gold)] rounded-full font-bold animate-float-up">
          {flash}
        </div>
      )}

      {/* Bottom nav */}
      <div className="fixed bottom-0 left-0 right-0 z-20">
        <div className="grid grid-cols-5 bg-gradient-to-b from-[oklch(0.22_0.04_40)] to-[oklch(0.12_0.02_35)] border-t-2 border-[var(--color-gold)]/60">
          <NavBtn to="/" icon={<Crown className="w-5 h-5" />} label="المدينة" />
          <NavBtn to="/army" icon={<Users className="w-5 h-5" />} label="الجيش" active />
          <NavBtn to="/battle" icon={<Swords className="w-5 h-5" />} label="معركة" highlight />
          <NavBtn to="/world" icon={<Zap className="w-5 h-5" />} label="العالم" />
          <NavBtn to="/bag" icon={<Shield className="w-5 h-5" />} label="الحقيبة" />
        </div>
      </div>
    </div>
  );
}

function CostCell({ icon, val }: { icon: string; val: number }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-xl">{icon}</span>
      <span className="text-sm text-parchment font-bold">{fmt(val)}</span>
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
