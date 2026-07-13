import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useGame, fmt } from "@/lib/game-state";
import { Search, ChevronRight, Coins, Crown, Users, Swords, Zap, Shield } from "lucide-react";

export const Route = createFileRoute("/bag")({
  head: () => ({
    meta: [
      { title: "الحقيبة — سلطان الصحراء" },
      { name: "description", content: "أغراضك، الموارد، مواد الحرب، والمكاسب." },
    ],
  }),
  component: BagScreen,
});

type Cat = "all" | "resources" | "war" | "gains" | "other" | "cloud";

type Item = {
  id: string;
  name: string;
  cat: Exclude<Cat, "all">;
  emoji: string;
  bg: string;         // color background token
  qty: number;
  badge?: string;     // small corner tag (SAFE, NEW, %20)
  quick?: string;     // small label overlay (5K, 60Min, 100)
  glow?: boolean;
};

// A curated inventory that matches the reference screenshots vibe.
const ITEMS: Item[] = [
  // Resources tab
  { id: "silver-safe", name: "صندوق فضة آمن", cat: "resources", emoji: "🧱", bg: "#5a2a8e", qty: 12, quick: "6.25K", badge: "SAFE" },
  { id: "wood-safe", name: "خشب آمن", cat: "resources", emoji: "🪵", bg: "#1e4a6b", qty: 120, quick: "2K", badge: "SAFE" },
  { id: "stone-crate", name: "صندوق حجر", cat: "resources", emoji: "🪨", bg: "#0f5a3a", qty: 4, quick: "400" },
  { id: "wheat-safe", name: "قمح آمن", cat: "resources", emoji: "🌾", bg: "#7a3d10", qty: 2, quick: "500K", badge: "SAFE" },
  { id: "wood-crate", name: "صندوق خشب", cat: "resources", emoji: "🪵", bg: "#2b1a0f", qty: 6, quick: "1K" },
  { id: "gold-bar", name: "سبيكة ذهب", cat: "resources", emoji: "🥇", bg: "#8a5a10", qty: 1, quick: "10" },
  { id: "iron-crate", name: "صندوق حديد", cat: "resources", emoji: "⛓️", bg: "#233848", qty: 6 },
  { id: "silver-1500", name: "فضة", cat: "resources", emoji: "🪙", bg: "#4a2a7a", qty: 9, quick: "1.5K" },
  { id: "silver-500", name: "فضة", cat: "resources", emoji: "🪙", bg: "#233848", qty: 1, quick: "500" },
  { id: "silver-100", name: "فضة", cat: "resources", emoji: "🪙", bg: "#0f5a3a", qty: 1, quick: "100" },
  { id: "res-up-silver", name: "زيادة فضة", cat: "resources", emoji: "⬆️", bg: "#4a2a7a", qty: 1 },
  { id: "res-up-stone", name: "زيادة حجر", cat: "resources", emoji: "⬆️", bg: "#4a2a7a", qty: 12 },
  { id: "res-up-wheat", name: "زيادة قمح", cat: "resources", emoji: "⬆️", bg: "#4a2a7a", qty: 43 },
  { id: "res-up-wood", name: "زيادة خشب", cat: "resources", emoji: "⬆️", bg: "#4a2a7a", qty: 29 },

  // War tab
  { id: "potion-50", name: "جرعة كبيرة", cat: "war", emoji: "🧪", bg: "#0f5a3a", qty: 2, quick: "+50" },
  { id: "potion-10", name: "جرعة", cat: "war", emoji: "🧪", bg: "#4a2a7a", qty: 22, quick: "+10" },
  { id: "cavalry-scroll", name: "استدعاء فرسان", cat: "war", emoji: "🐎", bg: "#7a3d10", qty: 665 },
  { id: "cav-new", name: "فرسان نادر", cat: "war", emoji: "🐎", bg: "#7a3d10", qty: 13, badge: "NEW" },
  { id: "knight-charge", name: "شحنة فارس", cat: "war", emoji: "⚔️", bg: "#4a2a7a", qty: 12 },
  { id: "atk-20", name: "هجوم +20٪", cat: "war", emoji: "🔥", bg: "#3a1a1a", qty: 1, quick: "20%" },
  { id: "chest-50a", name: "صندوق ذهبي 50٪", cat: "war", emoji: "🎁", bg: "#7a3d10", qty: 1, quick: "50%" },
  { id: "chest-50b", name: "صندوق أرجواني 50٪", cat: "war", emoji: "🎁", bg: "#4a2a7a", qty: 10, quick: "50%" },
  { id: "horn", name: "بوق حرب", cat: "war", emoji: "📯", bg: "#4a2a7a", qty: 100 },
  { id: "arrows", name: "حزمة سهام", cat: "war", emoji: "🏹", bg: "#4a2a7a", qty: 29 },
  { id: "speed-1h", name: "تسريع ساعة", cat: "war", emoji: "⏩", bg: "#1a2a3a", qty: 18, quick: "1H" },
  { id: "speed-5m", name: "تسريع 5 دقائق", cat: "war", emoji: "⏩", bg: "#0f2a2a", qty: 15, quick: "5Min" },
  { id: "speed-8h", name: "تسريع بناء", cat: "war", emoji: "🔨", bg: "#0f5a3a", qty: 1, quick: "8H" },
  { id: "commander", name: "قائد جيش", cat: "war", emoji: "🎖️", bg: "#1a2a3a", qty: 1 },
  { id: "shield-20", name: "درع 20٪", cat: "war", emoji: "🛡️", bg: "#233858", qty: 2, quick: "20%" },
  { id: "speed-2h", name: "تسريع بحث", cat: "war", emoji: "🔬", bg: "#0f2a2a", qty: 6, quick: "2H" },
  { id: "speed-5m-b", name: "تسريع تدريب", cat: "war", emoji: "⚔️", bg: "#0f2a2a", qty: 15, quick: "5Min" },
  { id: "speed-2h-b", name: "تسريع بحث", cat: "war", emoji: "📖", bg: "#0f2a2a", qty: 5, quick: "2H" },
  { id: "speed-5m-c", name: "تسريع علاج", cat: "war", emoji: "❤️", bg: "#0f2a2a", qty: 242, quick: "5Min" },
  { id: "speed-5m-d", name: "تسريع تجسس", cat: "war", emoji: "🌙", bg: "#0f2a2a", qty: 20, quick: "5Min" },
  { id: "banner", name: "راية القبيلة", cat: "war", emoji: "🚩", bg: "#233858", qty: 1 },

  // Gains
  { id: "rose", name: "وردة", cat: "gains", emoji: "🌹", bg: "#0f5a3a", qty: 13 },
  { id: "vip100", name: "شارة VIP 100", cat: "gains", emoji: "👑", bg: "#1a2a3a", qty: 6, quick: "100" },
  { id: "vip10", name: "شارة VIP 10", cat: "gains", emoji: "👑", bg: "#1a2a3a", qty: 41, quick: "10" },
  { id: "vip-60m", name: "VIP 60 دقيقة", cat: "gains", emoji: "🕐", bg: "#1a2a3a", qty: 14, quick: "60Min" },
  { id: "vip-30m", name: "VIP 30 دقيقة", cat: "gains", emoji: "🕐", bg: "#0f5a3a", qty: 1, quick: "30Min" },
  { id: "gems-big", name: "جواهر كبيرة", cat: "gains", emoji: "💎", bg: "#4a2a7a", qty: 2 },
  { id: "gems-drop", name: "قطرة جواهر", cat: "gains", emoji: "💧", bg: "#1e4a6b", qty: 32 },
  { id: "roses", name: "باقة ورد", cat: "gains", emoji: "💐", bg: "#3a1a1a", qty: 1 },
  { id: "exp-3k", name: "خبرة 3 ألف", cat: "gains", emoji: "📈", bg: "#1e4a6b", qty: 10, quick: "3K EXP" },
  { id: "exp-1k", name: "خبرة 1 ألف", cat: "gains", emoji: "📈", bg: "#4a2a7a", qty: 5, quick: "1K EXP" },
  { id: "exp-5k", name: "خبرة 5 ألف", cat: "gains", emoji: "📜", bg: "#1e4a6b", qty: 10, quick: "5K" },
  { id: "exp-3k-b", name: "خبرة 3 ألف", cat: "gains", emoji: "📜", bg: "#0f5a3a", qty: 26, quick: "3K" },
  { id: "exp-1k-b", name: "خبرة 1 ألف", cat: "gains", emoji: "📜", bg: "#3a1a1a", qty: 4, quick: "1K" },
  { id: "elephant", name: "فيل حرب", cat: "gains", emoji: "🐘", bg: "#7a3d10", qty: 10 },
  { id: "eagle-medal", name: "وسام النسر", cat: "gains", emoji: "🦅", bg: "#8a5a10", qty: 10, badge: "NEW", glow: true },

  // Other
  { id: "helm", name: "خوذة نادرة", cat: "other", emoji: "⛑️", bg: "#8a5a10", qty: 39 },
  { id: "spy-s", name: "جاسوس S", cat: "other", emoji: "🕵️", bg: "#4a2a7a", qty: 2 },
  { id: "cmd-a1", name: "قائد A", cat: "other", emoji: "👤", bg: "#233858", qty: 2 },
  { id: "cmd-a2", name: "قائد A+", cat: "other", emoji: "👤", bg: "#1e4a6b", qty: 1 },
  { id: "exp-10k", name: "خبرة 10 ألف", cat: "other", emoji: "📜", bg: "#4a2a7a", qty: 9, quick: "10K" },
  { id: "chest-y", name: "صندوق قمح", cat: "other", emoji: "🌾", bg: "#8a5a10", qty: 39 },
  { id: "chest-g", name: "صندوق قمح كبير", cat: "other", emoji: "🌾", bg: "#8a5a10", qty: 12 },
  { id: "chest-w", name: "صندوق خضار", cat: "other", emoji: "🥬", bg: "#0f5a3a", qty: 70 },
  { id: "myst-chest", name: "صندوق الغموض", cat: "other", emoji: "❓", bg: "#7a3d10", qty: 1 },
  { id: "helm-purple", name: "خوذة أرجوانية", cat: "other", emoji: "🪖", bg: "#4a2a7a", qty: 34 },

  // Cloud (server chests)
  { id: "chest-em", name: "صندوق زمرد", cat: "cloud", emoji: "💚", bg: "#0f5a3a", qty: 2 },
  { id: "chest-lux", name: "صندوق ملكي", cat: "cloud", emoji: "👑", bg: "#7a3d10", qty: 2660 },
  { id: "chest-blue", name: "صندوق أزرق", cat: "cloud", emoji: "🔷", bg: "#1e4a6b", qty: 180 },
  { id: "chest-dark", name: "صندوق ملعون", cat: "cloud", emoji: "🖤", bg: "#1a1a2a", qty: 86 },
  { id: "chest-farm", name: "صندوق الحصاد", cat: "cloud", emoji: "🌾", bg: "#3a1a1a", qty: 31 },
];

const CATS: { k: Cat; label: string; new?: boolean }[] = [
  { k: "cloud", label: "السحاب" },
  { k: "other", label: "الأخرى", new: true },
  { k: "gains", label: "مكاسب" },
  { k: "war", label: "حرب", new: true },
  { k: "resources", label: "موارد" },
  { k: "all", label: "الكل", new: true },
];

function BagScreen() {
  const { state, hydrated } = useGame();
  const [tab, setTab] = useState<"mine" | "shop">("mine");
  const [cat, setCat] = useState<Cat>("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Item | null>(null);

  const filtered = useMemo(() => {
    return ITEMS.filter((i) => (cat === "all" || i.cat === cat) && (q === "" || i.name.includes(q)));
  }, [cat, q]);

  if (!hydrated) return <div className="min-h-screen bg-background" />;

  return (
    <div dir="rtl" className="min-h-screen relative bg-[#1a0f04] text-parchment overflow-hidden">
      {/* Top bar — wooden header */}
      <div
        className="relative px-3 pt-2 pb-3"
        style={{
          background:
            "linear-gradient(180deg, #4a2a10 0%, #2a1608 60%, #1a0f04 100%)",
          borderBottom: "2px solid rgba(255,205,84,.45)",
          boxShadow: "0 6px 12px -6px #000 inset",
        }}
      >
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-b from-yellow-500 to-orange-900 border-2 border-[var(--color-gold)]"
          >
            <ChevronRight className="w-5 h-5 text-black" />
          </Link>
          <h1 className="gold-text text-2xl font-black tracking-wide">أغراض</h1>
          <div className="relative">
            <div
              className="px-3 py-1.5 rounded-lg border-2 border-emerald-700 flex items-center gap-2 font-bold shadow-inner"
              style={{ background: "linear-gradient(180deg, #0f5a3a, #073021)" }}
            >
              <span className="text-white">{fmt(state.resources.gold)}</span>
              <span className="w-6 h-6 rounded-full bg-gradient-to-b from-yellow-300 to-orange-600 border border-yellow-200 flex items-center justify-center text-[10px] font-black text-orange-950">
                <Coins className="w-3 h-3" />
              </span>
            </div>
          </div>
        </div>

        {/* Segmented tabs — أغراضي / المتجر */}
        <div className="mt-3 grid grid-cols-2 rounded-lg overflow-hidden border border-[var(--color-gold)]/60 relative">
          <button
            onClick={() => setTab("shop")}
            className={`py-2 text-sm font-bold ${tab === "shop" ? "text-black" : "text-parchment/70"}`}
            style={
              tab === "shop"
                ? { background: "linear-gradient(180deg, #f6c94a, #8a5a10)" }
                : { background: "rgba(0,0,0,.55)" }
            }
          >
            المتجر
          </button>
          <button
            onClick={() => setTab("mine")}
            className={`py-2 text-sm font-bold ${tab === "mine" ? "text-black" : "text-parchment/70"}`}
            style={
              tab === "mine"
                ? { background: "linear-gradient(180deg, #f6c94a, #8a5a10)" }
                : { background: "rgba(0,0,0,.55)" }
            }
          >
            أغراضي
          </button>
        </div>

        {/* Category chips */}
        <div className="mt-3 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
          {CATS.map((c) => {
            const active = cat === c.k;
            return (
              <button
                key={c.k}
                onClick={() => setCat(c.k)}
                className="relative shrink-0"
                style={{ minWidth: 60 }}
              >
                <div
                  className={`px-3 py-1 rounded-md text-xs font-bold border ${
                    active
                      ? "bg-gradient-to-b from-yellow-400 to-orange-800 text-black border-yellow-200"
                      : "bg-black/50 text-parchment/70 border-[var(--color-gold)]/30"
                  }`}
                >
                  {c.label}
                </div>
                {c.new && (
                  <span
                    className="absolute -top-1.5 -right-1 text-[8px] font-black text-white px-1 rounded-sm"
                    style={{
                      background: "linear-gradient(180deg,#ff2b2b,#8a0000)",
                      clipPath:
                        "polygon(0 0, 100% 0, 100% 70%, 50% 100%, 0 70%)",
                      padding: "1px 4px 6px",
                    }}
                  >
                    NEW
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Item grid */}
      <div className="p-2 pb-40 grid grid-cols-5 gap-1.5">
        {filtered.map((it) => (
          <ItemTile key={it.id} item={it} onClick={() => setSelected(it)} />
        ))}
        {/* Pad empty tiles to keep layout stable */}
        {Array.from({ length: (5 - (filtered.length % 5)) % 5 }).map((_, i) => (
          <div
            key={`e-${i}`}
            className="aspect-square rounded-md border border-[var(--color-gold)]/20"
            style={{ background: "rgba(0,0,0,.55)" }}
          />
        ))}
      </div>

      {/* Search bar */}
      <div
        className="fixed left-0 right-0 z-30 px-2 py-2 flex items-center gap-2"
        style={{
          bottom: 64,
          background:
            "linear-gradient(180deg, transparent 0%, #1a0f04 30%, #1a0f04 100%)",
        }}
      >
        <button
          className="px-4 py-2 rounded-lg font-bold text-emerald-950 border border-emerald-800 shrink-0"
          style={{ background: "linear-gradient(180deg,#3fb28a,#0a6a48)" }}
          onClick={() => setQ(q)}
        >
          بحث
        </button>
        <div
          className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--color-gold)]/60"
          style={{ background: "linear-gradient(180deg,#d8ba7e,#8a5a10)" }}
        >
          <Search className="w-4 h-4 text-orange-950" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ادخل اسم الغرض الذي تريد البحث عنه"
            className="bg-transparent text-orange-950 text-xs placeholder-orange-950/70 outline-none w-full text-right"
          />
        </div>
      </div>

      {/* Item detail sheet */}
      {selected && (
        <div className="fixed inset-0 z-40 bg-black/70 flex items-end animate-fade-in" onClick={() => setSelected(null)}>
          <div className="w-full rounded-t-2xl ornate-frame p-4 animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3">
              <div
                className="w-20 h-20 rounded-lg flex items-center justify-center text-4xl border border-[var(--color-gold)]/60"
                style={{ background: selected.bg }}
              >
                {selected.emoji}
              </div>
              <div className="flex-1">
                <h3 className="gold-text text-lg font-bold">{selected.name}</h3>
                <p className="text-xs text-parchment/70 mt-0.5">لديك: {fmt(selected.qty)}</p>
                {selected.quick && (
                  <span className="inline-block mt-1 px-2 py-0.5 rounded bg-black/70 border border-[var(--color-gold)]/60 text-[11px] gold-text">
                    {selected.quick}
                  </span>
                )}
              </div>
              <button onClick={() => setSelected(null)} className="text-2xl leading-none text-parchment/70">×</button>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button className="btn-gold btn-gold-hover">استخدام</button>
              <button
                className="rounded-md border border-emerald-800 text-emerald-100 font-bold py-2"
                style={{ background: "linear-gradient(180deg,#0f5a3a,#073021)" }}
              >
                تفاصيل
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom nav */}
      <div className="fixed bottom-0 left-0 right-0 z-20">
        <div className="grid grid-cols-5 bg-gradient-to-b from-[oklch(0.22_0.04_40)] to-[oklch(0.12_0.02_35)] border-t-2 border-[var(--color-gold)]/60">
          <NavBtn to="/" icon={<Crown className="w-5 h-5" />} label="المدينة" />
          <NavBtn to="/army" icon={<Users className="w-5 h-5" />} label="الجيش" />
          <NavBtn to="/battle" icon={<Swords className="w-5 h-5" />} label="معركة" highlight />
          <NavBtn to="/world" icon={<Zap className="w-5 h-5" />} label="العالم" />
          <NavBtn to="/bag" icon={<Shield className="w-5 h-5" />} label="الحقيبة" active />
        </div>
      </div>
    </div>
  );
}

function ItemTile({ item, onClick }: { item: Item; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="relative aspect-square rounded-md overflow-hidden border-2 group"
      style={{
        background: `linear-gradient(180deg, ${item.bg}, #0b0b12)`,
        borderColor: item.glow ? "#f6c94a" : "rgba(255,205,84,.45)",
        boxShadow: item.glow ? "0 0 12px rgba(255,205,84,.7)" : "inset 0 -6px 12px rgba(0,0,0,.5)",
      }}
    >
      {/* subtle inner light */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at 50% 15%, rgba(255,255,255,.25), transparent 55%)",
        }}
      />
      <div className="absolute inset-0 flex items-center justify-center text-3xl drop-shadow-[0_3px_3px_rgba(0,0,0,.6)] group-active:scale-95 transition-transform">
        {item.emoji}
      </div>
      {item.quick && (
        <div
          className="absolute top-1 left-1 right-1 text-center text-[10px] font-black leading-none py-0.5 rounded"
          style={{
            color: "#ffe66a",
            textShadow: "0 1px 0 #000, 0 0 4px #000",
          }}
        >
          {item.quick}
        </div>
      )}
      {item.badge && (
        <span
          className="absolute top-0.5 right-0.5 text-[8px] font-black text-white px-1 py-[1px] rounded-sm"
          style={{
            background:
              item.badge === "NEW"
                ? "linear-gradient(180deg,#ff2b2b,#8a0000)"
                : "linear-gradient(180deg,#f6c94a,#8a5a10)",
            color: item.badge === "NEW" ? "#fff" : "#2a1608",
          }}
        >
          {item.badge}
        </span>
      )}
      {/* quantity bottom-left */}
      <div className="absolute bottom-0 left-1 text-white text-sm font-black" style={{ textShadow: "0 1px 0 #000, 0 0 4px #000" }}>
        {fmt(item.qty)}
      </div>
    </button>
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
