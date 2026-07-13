import { createFileRoute, Link } from "@tanstack/react-router";
import { useGame, fmt } from "@/lib/game-state";
import { Crown, Users, Swords, Zap, Shield } from "lucide-react";

export const Route = createFileRoute("/hero")({
  head: () => ({
    meta: [
      { title: "البطل — سلطان الصحراء" },
      { name: "description", content: "طوّر بطلك وقُد جيشك في المعارك." },
    ],
  }),
  component: HeroScreen,
});

function HeroScreen() {
  const { state, hydrated } = useGame();
  if (!hydrated) return <div className="min-h-screen bg-background" />;
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="bg-black/85 border-b-2 border-[var(--color-gold)]/50 px-3 py-2">
        <h1 className="gold-text font-bold text-lg">البطل</h1>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6">
        <div className="w-40 h-40 rounded-full ornate-frame flex items-center justify-center text-7xl">🤺</div>
        <div className="ornate-frame rounded-xl p-4 w-full max-w-sm text-center">
          <div className="gold-text text-2xl font-bold">السلطان</div>
          <div className="text-sm text-muted-foreground mt-1">المستوى {state.vip} • قوة {fmt(state.power)}</div>
          <div className="text-xs text-parchment mt-3">قريبًا: مهارات، معدّات، ومهام البطل.</div>
        </div>
      </div>

      <div className="grid grid-cols-5 bg-gradient-to-b from-[oklch(0.22_0.04_40)] to-[oklch(0.12_0.02_35)] border-t-2 border-[var(--color-gold)]/60">
        <NavBtn to="/" icon={<Crown className="w-5 h-5" />} label="المدينة" />
        <NavBtn to="/army" icon={<Users className="w-5 h-5" />} label="الجيش" />
        <NavBtn to="/battle" icon={<Swords className="w-5 h-5" />} label="معركة" highlight />
        <NavBtn to="/world" icon={<Zap className="w-5 h-5" />} label="العالم" />
        <NavBtn to="/hero" icon={<Shield className="w-5 h-5" />} label="بطل" active />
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
