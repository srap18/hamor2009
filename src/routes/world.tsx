import { createFileRoute, Link } from "@tanstack/react-router";
import { useGame, fmt } from "@/lib/game-state";
import { Crown, Users, Swords, Zap, Shield } from "lucide-react";
import { useMemo } from "react";

export const Route = createFileRoute("/world")({
  head: () => ({
    meta: [
      { title: "خريطة العالم — سلطان الصحراء" },
      { name: "description", content: "استكشف ممالك الصحراء وشاهد قلاع اللاعبين الآخرين." },
    ],
  }),
  component: WorldScreen,
});

type Kingdom = { id: string; name: string; x: number; y: number; level: number; power: number; you?: boolean };

function seededKingdoms(myLevel: number, myPower: number): Kingdom[] {
  const names = ["نجد", "الحجاز", "بابل", "دمشق", "قرطبة", "بغداد", "حلب", "الكوفة", "طرابلس", "غرناطة", "صنعاء", "مكة"];
  const list: Kingdom[] = names.map((n, i) => {
    const seed = (i * 9301 + 49297) % 233280;
    const r = seed / 233280;
    return {
      id: `k-${i}`,
      name: n,
      x: 8 + ((i * 137) % 84),
      y: 12 + ((i * 71) % 76),
      level: 1 + Math.floor(r * 14),
      power: 4000 + Math.floor(r * 90000),
    };
  });
  list.push({ id: "me", name: "قلعتي", x: 50, y: 50, level: myLevel, power: myPower, you: true });
  return list;
}

function castleScale(level: number) {
  return 0.7 + Math.min(level, 15) * 0.09;
}

function WorldScreen() {
  const { state, hydrated } = useGame();
  const kingdoms = useMemo(() => seededKingdoms(state.buildings.castle, state.power), [state.buildings.castle, state.power]);
  if (!hydrated) return <div className="min-h-screen bg-background" />;

  return (
    <div className="min-h-screen relative overflow-hidden bg-background">
      <div className="bg-black/85 border-b-2 border-[var(--color-gold)]/50 px-3 py-2 flex items-center justify-between">
        <h1 className="gold-text font-bold text-lg">خريطة العالم</h1>
        <span className="text-xs text-muted-foreground">قلعتك: م.{state.buildings.castle} • قوة {fmt(state.power)}</span>
      </div>

      <div className="relative" style={{ height: "calc(100vh - 168px)" }}>
        <div className="absolute inset-0 overflow-auto" dir="ltr">
          <div className="relative" style={{ width: "200%", height: "160%", background: "radial-gradient(ellipse at center, oklch(0.28 0.06 55) 0%, oklch(0.16 0.04 45) 55%, oklch(0.08 0.02 30) 100%)" }}>
            <div className="absolute inset-0" style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(255,205,84,0.05) 0 1px, transparent 1px 60px), repeating-linear-gradient(90deg, rgba(255,205,84,0.05) 0 1px, transparent 1px 60px)" }} />
            {kingdoms.map((k) => {
              const size = 70 * castleScale(k.level);
              return (
                <div key={k.id} className="absolute" style={{ left: `${k.x}%`, top: `${k.y}%`, transform: "translate(-50%,-100%)" }}>
                  <div className="flex flex-col items-center">
                    <div className={`rounded-full flex items-center justify-center ${k.you ? "bg-gradient-to-b from-yellow-400 to-yellow-700 border-2 border-white shadow-lg shadow-yellow-500/60" : "bg-gradient-to-b from-orange-800 to-stone-900 border-2 border-[var(--color-gold)]/60"}`} style={{ width: size, height: size }}>
                      <Crown className="text-[var(--color-gold)]" style={{ width: size * 0.5, height: size * 0.5 }} />
                    </div>
                    <div className={`mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap border ${k.you ? "bg-[var(--color-gold)] text-black border-black" : "bg-black/80 text-parchment border-[var(--color-gold)]/50"}`}>
                      {k.name} — م.{k.level}
                    </div>
                    <div className="text-[9px] text-[var(--color-gold)]/90 mt-0.5">{fmt(k.power)} قوة</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 z-20">
        <div className="grid grid-cols-5 bg-gradient-to-b from-[oklch(0.22_0.04_40)] to-[oklch(0.12_0.02_35)] border-t-2 border-[var(--color-gold)]/60">
          <NavBtn to="/" icon={<Crown className="w-5 h-5" />} label="المدينة" />
          <NavBtn to="/army" icon={<Users className="w-5 h-5" />} label="الجيش" />
          <NavBtn to="/battle" icon={<Swords className="w-5 h-5" />} label="معركة" highlight />
          <NavBtn to="/world" icon={<Zap className="w-5 h-5" />} label="العالم" active />
          <NavBtn to="/hero" icon={<Shield className="w-5 h-5" />} label="بطل" />
        </div>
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
