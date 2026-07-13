import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useGame, fmt } from "@/lib/game-state";
import soldierR from "@/assets/soldier-right.png";
import archerR from "@/assets/archer-right.png";
import knightR from "@/assets/knight-right.png";
import { ChevronRight, Swords, Wheat, Coins } from "lucide-react";

const TRAIN = {
  soldier: { name: "مشاة", img: soldierR, cost: { food: 20, gold: 15 }, time: 3 },
  archer:  { name: "رماة", img: archerR, cost: { food: 15, gold: 25 }, time: 5 },
  cavalry: { name: "فرسان", img: knightR, cost: { food: 40, gold: 60 }, time: 10 },
};

type K = keyof typeof TRAIN;

export function ArmyScreen() {
  const { state, update, hydrated } = useGame();
  const [flash, setFlash] = useState<string | null>(null);

  function train(k: K, qty: number) {
    const c = TRAIN[k].cost;
    const totalFood = c.food * qty;
    const totalGold = c.gold * qty;
    if (state.resources.food < totalFood || state.resources.gold < totalGold) {
      setFlash("موارد غير كافية"); setTimeout(() => setFlash(null), 1200); return;
    }
    update((s) => ({
      ...s,
      resources: { ...s.resources, food: s.resources.food - totalFood, gold: s.resources.gold - totalGold },
      army: {
        ...s.army,
        soldiers: s.army.soldiers + (k === "soldier" ? qty : 0),
        archers: s.army.archers + (k === "archer" ? qty : 0),
        cavalry: s.army.cavalry + (k === "cavalry" ? qty : 0),
      },
      power: s.power + qty * (k === "cavalry" ? 30 : k === "archer" ? 18 : 10),
    }));
    setFlash(`تم تدريب ${qty} ${TRAIN[k].name}`); setTimeout(() => setFlash(null), 1200);
  }

  if (!hydrated) return <div className="min-h-screen bg-background" />;

  const totals: { k: K; count: number }[] = [
    { k: "soldier", count: state.army.soldiers },
    { k: "archer", count: state.army.archers },
    { k: "cavalry", count: state.army.cavalry },
  ];

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="bg-gradient-to-b from-black/90 to-black/60 border-b-2 border-[var(--color-gold)]/50 px-3 py-2 flex items-center gap-2">
        <Link to="/" className="btn-gold btn-gold-hover !py-1 !px-2 text-xs flex items-center">
          <ChevronRight className="w-4 h-4" />العودة
        </Link>
        <h1 className="gold-text text-xl font-bold flex-1 text-center">الثكنة</h1>
        <div className="flex items-center gap-1 text-xs">
          <span className="resource-chip !py-0.5"><Wheat className="w-3 h-3 text-lime-400" />{fmt(state.resources.food)}</span>
          <span className="resource-chip !py-0.5"><Coins className="w-3 h-3 text-yellow-400" />{fmt(state.resources.gold)}</span>
        </div>
      </div>

      {/* Army summary */}
      <div className="p-3 grid grid-cols-3 gap-2">
        {totals.map((t) => (
          <div key={t.k} className="ornate-frame rounded-lg p-2 text-center">
            <img src={TRAIN[t.k].img} alt="" className={`w-14 h-14 mx-auto object-contain ${t.k === "cavalry" ? "animate-gallop" : "animate-march"}`} />
            <div className="text-xs text-muted-foreground">{TRAIN[t.k].name}</div>
            <div className="gold-text text-lg font-bold">{fmt(t.count)}</div>
          </div>
        ))}
      </div>

      {/* Training rows */}
      <div className="px-3 space-y-3 mt-2">
        {(Object.keys(TRAIN) as K[]).map((k) => {
          const info = TRAIN[k];
          return (
            <div key={k} className="ornate-frame rounded-lg p-3 flex items-center gap-3">
              <img src={info.img} alt="" className={`w-16 h-16 object-contain shrink-0 ${k === "cavalry" ? "animate-gallop" : "animate-march"}`} />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-parchment">{info.name}</span>
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Wheat className="w-3 h-3 text-lime-400" />{info.cost.food}
                    <Coins className="w-3 h-3 text-yellow-400 mr-1" />{info.cost.gold}
                  </span>
                </div>
                <div className="flex gap-2 mt-2">
                  {[1, 5, 10].map((q) => (
                    <button key={q} onClick={() => train(k, q)} className="flex-1 btn-gold btn-gold-hover !py-1.5 !px-2 text-sm">
                      +{q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Link to="/battle" className="fixed bottom-4 left-1/2 -translate-x-1/2 btn-gold btn-gold-hover flex items-center gap-2 shadow-2xl z-20">
        <Swords className="w-4 h-4" />
        اذهب للمعركة
      </Link>

      {flash && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-black/85 text-[var(--color-gold)] border border-[var(--color-gold)] rounded-full font-bold animate-float-up">
          {flash}
        </div>
      )}
    </div>
  );
}
