import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useGame, fmt } from "@/lib/game-state";
import { ZINA, zinaByTab, zinaById, type ZinaTab } from "@/lib/zina-catalog";
import { CastleArt, BannerArt, FrameArt, MarchTrail } from "@/components/CastleArt";
import { ChevronRight, Settings, BookOpen, Coins, Lock, Check, X } from "lucide-react";

export const Route = createFileRoute("/zina")({
  head: () => ({
    meta: [
      { title: "زينة القلعة — سلطان الصحراء" },
      { name: "description", content: "خصّص قلعتك بسكنات، لافتات، تأثيرات مسيرة، وإطارات صور نادرة." },
    ],
  }),
  component: ZinaScreen,
});

const TABS: { k: ZinaTab; l: string }[] = [
  { k: "castle", l: "القلعة" },
  { k: "banner", l: "اللافتة" },
  { k: "march",  l: "المسيرة" },
  { k: "frame",  l: "إطار الصورة" },
];

function ZinaScreen() {
  const { state, update, hydrated } = useGame();
  const nav = useNavigate();
  const [tab, setTab] = useState<ZinaTab>("castle");
  const [selectedId, setSelectedId] = useState<string>("worldcup2026");
  const items = zinaByTab(tab);
  const selected = zinaById(selectedId) ?? items[0];
  const equipped = state.zina?.[tab];
  const owned = state.ownedZina?.includes(selected.id);
  const isEquipped = equipped === selected.id;

  if (!hydrated) return <div className="min-h-screen bg-background" />;

  function preview() {
    if (selected.tab === "castle") return <CastleArt skinId={selected.id} size={260} />;
    if (selected.tab === "banner") return <BannerArt skinId={selected.id} size={140} />;
    if (selected.tab === "frame")  return <FrameArt  skinId={selected.id} size={160} />;
    // march: show a caravan trail
    return (
      <div className="relative w-64 h-32 flex items-center justify-center">
        <div className="absolute inset-x-6 top-1/2 -translate-y-1/2">
          <MarchTrail skinId={selected.id} length={220} />
        </div>
        <div className="relative z-10 flex items-center gap-1">
          <div className="w-9 h-9 rounded-full bg-gradient-to-b from-amber-300 to-amber-800 border border-amber-950 flex items-center justify-center text-lg">🐪</div>
          <div className="w-11 h-9 rounded bg-gradient-to-b from-yellow-600 to-yellow-900 border border-black" />
          <div className="w-9 h-9 rounded-full bg-gradient-to-b from-amber-300 to-amber-800 border border-amber-950 flex items-center justify-center text-lg">🐫</div>
        </div>
      </div>
    );
  }

  function tryBuyEquip() {
    if (!owned) {
      if (state.resources.gold < selected.cost) return;
      update((s) => ({
        ...s,
        resources: { ...s.resources, gold: s.resources.gold - selected.cost },
        ownedZina: Array.from(new Set([...(s.ownedZina ?? []), selected.id])),
        zina: { ...s.zina, [selected.tab]: selected.id },
      }));
    } else {
      update((s) => ({ ...s, zina: { ...s.zina, [selected.tab]: selected.id } }));
    }
  }

  return (
    <div className="min-h-screen flex flex-col" style={{
      background: "linear-gradient(180deg, oklch(0.28 0.06 42) 0%, oklch(0.15 0.03 35) 45%, oklch(0.10 0.02 30) 100%)",
    }}>
      {/* Top bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-black/60 border-b border-[var(--color-gold)]/40">
        <button onClick={() => nav({ to: "/" })} className="w-9 h-9 rounded-full bg-black/70 border border-[var(--color-gold)]/60 text-[var(--color-gold)] flex items-center justify-center">
          <ChevronRight className="w-4 h-4 rotate-180" />
        </button>
        <h1 className="gold-text font-bold text-lg">زينة</h1>
        <div className="resource-chip"><Coins className="w-4 h-4 text-[var(--color-gold)]" />{fmt(state.resources.gold)}</div>
      </div>

      {/* Preview stage */}
      <div className="relative flex flex-col items-center justify-center py-5" style={{
        background: "radial-gradient(circle at 50% 40%, oklch(0.40 0.10 55 / .6), transparent 60%)",
      }}>
        <div className="absolute top-2 right-2 flex flex-col gap-2">
          <button className="w-11 h-11 rounded-full bg-black/70 border border-[var(--color-gold)]/60 flex items-center justify-center text-[var(--color-gold)]"><BookOpen className="w-5 h-5" /></button>
          <button className="w-11 h-11 rounded-full bg-black/70 border border-[var(--color-gold)]/60 flex items-center justify-center text-[var(--color-gold)] relative">
            <Settings className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-500 border border-white" />
          </button>
        </div>
        <div className="animate-hover-drift">{preview()}</div>
        <div className="mt-1 text-parchment/80 text-xs">قلعتي · م.{state.buildings.castle}</div>
        <div className="mt-3 gold-text font-bold text-base text-center px-6">{selected.name}</div>

        {/* Bonus details */}
        <div className="mt-2 w-[92%] max-w-md mx-auto">
          <div className="flex items-center justify-center gap-3 text-parchment/80 text-xs">
            <span>◆◆</span><span>تفعيل الخاصية</span><span>◆◆</span>
          </div>
          <div className="mt-2 space-y-1">
            {selected.bonus.map((b, i) => (
              <div key={i} className="flex items-center justify-between text-xs px-2 text-parchment/85">
                <span className="text-[var(--color-gold)] font-bold">{b.split(":")[1] ?? "+0"}</span>
                <span>{b.split(":")[0]}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-black/50 border-y border-[var(--color-gold)]/40">
        {TABS.slice().reverse().map((t) => (
          <button
            key={t.k}
            onClick={() => { setTab(t.k); setSelectedId(zinaByTab(t.k)[1]?.id ?? zinaByTab(t.k)[0].id); }}
            className={`flex-1 py-2.5 text-sm font-bold relative ${tab === t.k ? "text-[var(--color-gold)]" : "text-parchment/70"}`}
          >
            {t.l}
            {tab === t.k && <span className="absolute inset-x-4 bottom-0 h-0.5 bg-[var(--color-gold)]" />}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-2 grid grid-cols-4 gap-2 bg-black/55">
        {items.map((it) => {
          const isOwned = state.ownedZina?.includes(it.id);
          const isEq = state.zina?.[it.tab] === it.id;
          const isSel = selectedId === it.id;
          const rarityBadge = it.rarity === "event" ? "يوم الحدث" : it.rarity === "limited" ? "محدودة" : it.rarity === "premium" ? "مميزة" : "أصلية";
          const badgeColor = it.rarity === "event" ? "text-emerald-300" : it.rarity === "limited" ? "text-fuchsia-300" : it.rarity === "premium" ? "text-amber-300" : "text-parchment/80";
          return (
            <button
              key={it.id}
              onClick={() => setSelectedId(it.id)}
              className={`relative flex flex-col items-center justify-end p-1 rounded-lg border transition ${isSel ? "border-[var(--color-gold)] bg-gradient-to-b from-yellow-500/30 to-yellow-800/10 shadow-[0_0_16px_rgba(255,200,80,.6)]" : "border-[var(--color-gold)]/25 bg-black/40"}`}
              style={{ aspectRatio: "1 / 1" }}
            >
              <span className={`absolute top-0.5 left-1 right-1 text-[10px] font-bold ${badgeColor} truncate text-center drop-shadow`}>{rarityBadge}</span>
              {!isOwned && <Lock className="absolute top-1 right-1 w-3 h-3 text-parchment/80" />}
              {isEq && <Check className="absolute top-1 left-1 w-3 h-3 text-emerald-300" />}
              <div className="flex-1 flex items-end justify-center">
                {it.tab === "castle" && <CastleArt skinId={it.id} size={64} />}
                {it.tab === "banner" && <BannerArt skinId={it.id} size={44} />}
                {it.tab === "frame"  && <FrameArt  skinId={it.id} size={52} />}
                {it.tab === "march"  && (
                  <div className="flex items-center gap-0.5">
                    <span className="text-base">🐪</span>
                    <div style={{ width: 22 }}><MarchTrail skinId={it.id} length={22} /></div>
                  </div>
                )}
              </div>
              <div className="w-full h-1.5 rounded-full mt-1" style={{
                background: `linear-gradient(90deg, ${it.palette[2]}, ${it.palette[0]}, ${it.palette[1]})`
              }} />
            </button>
          );
        })}
      </div>

      {/* Bottom action */}
      <div className="bg-black/85 border-t-2 border-[var(--color-gold)]/60 p-3 text-center">
        <div className="text-parchment/70 text-xs mb-2">
          {selected.rarity === "default" ? "زينة أصلية — مفعلة تلقائياً" : `متجر تبديل ${selected.tab === "castle" ? "الزينة" : selected.tab === "march" ? "تأثير المسيرة" : selected.tab === "banner" ? "اللافتة" : "إطار الصورة"}`}
        </div>
        {isEquipped ? (
          <button disabled className="btn-gold opacity-70 w-40">مفعّلة</button>
        ) : owned ? (
          <button onClick={tryBuyEquip} className="btn-gold btn-gold-hover w-40">تفعيل</button>
        ) : (
          <button onClick={tryBuyEquip} disabled={state.resources.gold < selected.cost} className="btn-gold btn-gold-hover w-48 flex items-center justify-center gap-2 disabled:opacity-50">
            <Coins className="w-4 h-4" />
            <span>{selected.cost}</span>
            <span className="text-xs">شراء</span>
          </button>
        )}
        <p className="text-[10px] text-parchment/60 mt-2 px-4">
          خصائص الزين المختلفة يمكن الحصول عليها، عند إعادة استخدام زينة من نفس النوع سيزيد من مدة صلاحيتها.
        </p>
      </div>
    </div>
  );
}
