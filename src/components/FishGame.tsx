import { useEffect, useState, type ReactNode } from "react";
import harbor from "@/assets/harbor.jpg";
import boatImg from "@/assets/web/boat.png";
import ic_home from "@/assets/web/ic-home.png";
import ic_store from "@/assets/web/ic-store.png";
import ic_tribe from "@/assets/web/ic-tribe.png";
import ic_shop from "@/assets/web/ic-shop.png";
import ic_rank from "@/assets/web/ic-rank.png";
import ic_skull from "@/assets/web/ic-skull.png";
import ic_helm from "@/assets/web/ic-helm.png";
import ic_gift from "@/assets/web/ic-gift.png";
import ic_scroll from "@/assets/web/ic-scroll.png";
import ic_medal from "@/assets/web/ic-medal.png";
import ic_coin from "@/assets/web/ic-coin.png";
import ic_cash from "@/assets/web/ic-cash.png";
import { BOATS, FISH, fmt, priceAt, useGame, type GameState } from "@/lib/fish-state";

type Screen =
  | "home" | "store" | "fish" | "merchant" | "shop" | "missile" | "bomb" | "recharge"
  | "rank" | "missions" | "tribe" | "donate" | "boats"
  | "daily" | "settings" | "enemies" | "forum" | "contact" | "createTribe";

type Upd = (fn: (g: GameState) => GameState) => void;

export function FishGame() {
  const [g, upd] = useGame();
  const [screen, setScreen] = useState<Screen>("home");
  const [fishSel, setFishSel] = useState<string>("shrimp");
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const go = (s: Screen) => setScreen(s);
  const say = (t: string) => setToast(t);

  if (loading) return <Splash done={() => setLoading(false)} />;

  return (
    <div dir="rtl" className="mx-auto flex min-h-screen max-w-md flex-col bg-[var(--paper)] font-sans text-[var(--ink)]">
      {screen === "home" && <Home g={g} upd={upd} go={go} say={say} />}
      {screen !== "home" && (
        <div className="flex-1 overflow-y-auto pb-6">
          {screen === "store" && <Store g={g} go={go} pick={(f) => { setFishSel(f); go("fish"); }} upd={upd} say={say} />}
          {screen === "fish" && <FishDetail g={g} id={fishSel} upd={upd} go={go} say={say} />}
          {screen === "merchant" && <Merchant g={g} upd={upd} go={go} say={say} />}
          {screen === "shop" && <Shop g={g} upd={upd} go={go} say={say} />}
          {screen === "missile" && <Weapon kind="missile" g={g} upd={upd} go={go} say={say} />}
          {screen === "bomb" && <Weapon kind="bomb" g={g} upd={upd} go={go} say={say} />}
          {screen === "recharge" && <Recharge g={g} upd={upd} go={go} say={say} />}
          {screen === "rank" && <Rank g={g} go={go} />}
          {screen === "missions" && <Missions g={g} upd={upd} go={go} say={say} />}
          {screen === "tribe" && <Tribe g={g} go={go} />}
          {screen === "donate" && <Donate g={g} upd={upd} go={go} say={say} />}
          {screen === "boats" && <BoatsMarket g={g} upd={upd} go={go} say={say} />}
          {screen === "daily" && <DailyRewards g={g} upd={upd} go={go} say={say} />}
          {screen === "settings" && <Settings g={g} upd={upd} go={go} say={say} />}
          {screen === "enemies" && <Enemies go={go} />}
          {screen === "forum" && <Forum go={go} />}
          {screen === "contact" && <Contact go={go} />}
          {screen === "createTribe" && <CreateTribe g={g} upd={upd} go={go} say={say} />}
        </div>
      )}
      {toast && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setToast(null)}>
          <div className="w-64 rounded border border-white/40 bg-black/85 p-4 text-center text-sm text-white">
            <p className="mb-3">{toast}</p>
            <button className="w-full bg-neutral-200 py-2 text-neutral-800">موافق</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- splash ---------- */
function Splash({ done }: { done: () => void }) {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setPct((p) => Math.min(100, p + 4 + Math.random() * 6)), 120);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (pct >= 100) { const t = setTimeout(done, 400); return () => clearTimeout(t); } }, [pct, done]);
  return (
    <div dir="rtl" className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-gradient-to-b from-sky-950 to-slate-900 text-white">
      <div className="mb-6 text-7xl">🎣</div>
      <h1 className="mb-8 text-3xl font-bold">لعبة الصيد</h1>
      <div className="w-64">
        <div className="h-4 overflow-hidden rounded-full border border-white/40 bg-black/40">
          <div className="h-full rounded-full bg-[var(--gold)] transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-center text-sm text-white/80">جارِ التحميل... {Math.floor(pct)}%</p>
      </div>
    </div>
  );
}

/* ---------- shared ---------- */
const Plank = ({ children }: { children: ReactNode }) => (
  <div className="wood mx-0 rounded-none rounded-b-xl py-4 text-center text-xl">{children}</div>
);
const Back = ({ go, to = "home" }: { go: (s: Screen) => void; to?: Screen }) => (
  <button onClick={() => go(to)} className="wood mx-4 mt-6 block w-[calc(100%-2rem)] py-3 text-lg">عودة ←</button>
);
const Balances = ({ g, go }: { g: GameState; go: (s: Screen) => void }) => (
  <div className="flex justify-center gap-4 py-3">
    <span className="paper-card rounded-full px-4 py-1.5 text-sm font-bold">🪙 {fmt(g.gold)}</span>
    <button onClick={() => go("recharge")} className="paper-card flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold">
      💵 {fmt(g.cash)} <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--gold)] text-xs">+</span>
    </button>
  </div>
);
type P = { g: GameState; upd: Upd; go: (s: Screen) => void; say: (t: string) => void };

/* ---------- home ---------- */
function Home({ g, upd, go, say }: P) {
  const [menu, setMenu] = useState(false);
  const [trip, setTrip] = useState<null | { end: number }>(null);
  const [now, setNow] = useState(Date.now());
  const [boom, setBoom] = useState(false);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (trip && now >= trip.end) {
      const f = FISH[Math.floor(Math.random() * 3)];
      const n = 50 + Math.floor(Math.random() * 151);
      upd((s) => ({ ...s, fish: { ...s.fish, [f.id]: (s.fish[f.id] || 0) + n } }));
      setTrip(null);
      say(`لقد حصلت على ${n} ${f.name}`);
    }
  }, [now, trip, upd, say]);
  const totalFish = Object.values(g.fish).reduce((a, b) => a + b, 0);
  const progress = trip ? Math.min(1, 1 - (trip.end - now) / 10000) : 0;
  const out = trip ? Math.sin(progress * Math.PI) : 0;

  const attack = () => {
    if (g.missiles <= 0) { say("لا تملك صواريخ، اشترِ من المتجر"); return; }
    setBoom(true);
    const loot = 500 + Math.floor(Math.random() * 4500);
    upd((s) => ({ ...s, missiles: s.missiles - 1, gold: s.gold + loot }));
    setTimeout(() => { setBoom(false); say(`أصاب الصاروخ سفينة العدو! غنيمة ${fmt(loot)} ذهب`); }, 1200);
  };

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-neutral-900">
      {/* top bar */}
      <div className="z-10 flex items-center gap-2 bg-gradient-to-b from-black/80 to-black/40 px-2 py-2 text-white" dir="ltr">
        <button onClick={() => go("settings")} className="grid h-12 w-12 place-items-center rounded-full border-2 border-[var(--gold)] bg-neutral-700 text-2xl">{g.avatar}</button>
        <div className="flex-1">
          <div className="flex gap-2">{g.boats.slice(0, 3).map((b) => <span key={b} className="rounded border border-white/30 bg-sky-900/60 px-1 text-sm">🚢</span>)}</div>
          <div className="mt-1 flex gap-3 text-xs"><span className="flex items-center gap-1"><img src={ic_coin} alt="" className="h-4 w-4 object-contain drop-shadow" />{fmt(g.gold)}</span><span className="flex items-center gap-1"><img src={ic_cash} alt="" className="h-4 w-4 object-contain drop-shadow" />{fmt(g.cash)}</span><span>🐟 {fmt(totalFish)}</span></div>
        </div>
        <button onClick={() => go("daily")} title="المكافآت اليومية"><img src={ic_gift} alt="" className="h-12 w-12 animate-pulse object-contain drop-shadow" /></button>
      </div>
      <div className="z-10 mr-auto ml-2 w-fit rounded bg-[var(--paper-2)] px-6 py-1 text-sm font-bold text-neutral-900" dir="ltr">{g.name}</div>

      {/* scene */}
      <div className="absolute inset-0">
        <img src={harbor} alt="ميناء" width={768} height={1344} className="h-full w-full object-cover" />
        <button
          onClick={() => !trip && setMenu(true)}
          className="absolute"
          style={{ left: `${45 - out * 25}%`, top: `${62 - out * 22}%`, width: `${40 - out * 28}%`, transition: "all .25s linear" }}
        >
          <img src={boatImg} alt="سفينتي" className="bob w-full drop-shadow-lg" />
          {trip && <div className="mx-auto mt-1 h-1.5 w-3/4 rounded bg-black/50"><div className="h-full rounded bg-red-500" style={{ width: `${progress * 100}%` }} /></div>}
        </button>
        {boom && <div className="boom absolute left-1/3 top-1/3 text-[140px]">💥</div>}
      </div>

      <div className="absolute bottom-24 left-3 z-10 flex flex-col gap-3">
        <button onClick={() => go("donate")} ><img src={ic_medal} alt="" className="h-12 w-12 object-contain drop-shadow" /></button>
        <button onClick={() => go("missions")} ><img src={ic_scroll} alt="" className="h-12 w-12 object-contain drop-shadow" /></button>
        <button onClick={() => go("enemies")} className="text-4xl drop-shadow" title="الأعداء">⚔️</button>
        <button onClick={() => go("forum")} className="text-4xl drop-shadow" title="المنتدى">💬</button>
      </div>

      {menu && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/30" onClick={() => setMenu(false)}>
          <div className="w-64 border border-white/40 bg-black/85 p-3 text-center text-sm text-white" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3">هل تريد؟</p>
            {[
              ["الذهاب للصيد", () => { setTrip({ end: Date.now() + 10000 }); setMenu(false); }],
              ["إصلاح", () => { setMenu(false); say("السفينة بحالة ممتازة 100%"); }],
              ["تفاصيل السفينة", () => { setMenu(false); go("boats"); }],
              ["إلغاء", () => setMenu(false)],
            ].map(([l, f]) => (
              <button key={l as string} onClick={f as () => void} className="mb-2 block w-full bg-neutral-200 py-2 text-neutral-800">{l as string}</button>
            ))}
          </div>
        </div>
      )}

      {/* bottom nav */}
      <nav className="absolute bottom-0 z-10 mx-2 mb-2 flex w-[calc(100%-1rem)] justify-around rounded-2xl border border-white/20 bg-neutral-800/90 py-2 shadow-xl" dir="ltr">
        {([[ic_home, "home"], [ic_store, "store"], [ic_tribe, "tribe"], [ic_shop, "shop"], [ic_rank, "rank"]] as const).map(([i, s]) => (
          <button key={s} onClick={() => go(s)} className="active:scale-90 transition"><img src={i} alt="" className="h-10 w-10 object-contain drop-shadow" /></button>
        ))}
        <button onClick={attack} title="هجوم" className="active:scale-90 transition"><img src={ic_skull} alt="" className="h-10 w-10 object-contain drop-shadow" /></button>
        <button onClick={() => go("boats")} className="active:scale-90 transition"><img src={ic_helm} alt="" className="h-10 w-10 object-contain drop-shadow" /></button>
      </nav>
    </div>
  );
}

/* ---------- store / fish ---------- */
function Store({ g, go, pick, upd, say }: P & { pick: (f: string) => void }) {
  const [tab, setTab] = useState<"store" | "ruby">("store");
  const owned = FISH.filter((f) => (g.fish[f.id] || 0) > 0);
  const sellAll = () => {
    let tot = 0;
    owned.forEach((f) => (tot += Math.round((g.fish[f.id] / 1000) * priceAt(f.base, 0, f.base) * 1000)));
    if (!tot) return;
    upd((s) => ({ ...s, gold: s.gold + tot, fish: {}, sales: s.sales + tot }));
    say(`بعت كل الأسماك بمبلغ ${fmt(tot)} ذهب`);
  };
  return (
    <>
      <Plank>مخزن</Plank>
      <div className="flex justify-center gap-3 py-3 text-sm">
        <button onClick={() => setTab("store")} className={tab === "store" ? "tab-on px-4 py-1" : "tab-off px-4 py-1"}>مخزن</button>|
        <button onClick={() => setTab("ruby")} className={tab === "ruby" ? "tab-on px-4 py-1" : "tab-off px-4 py-1"}>ياقوت</button>
      </div>
      <button onClick={() => go("merchant")} className="wood mx-4 block w-[calc(100%-2rem)] py-2">تعيين تاجر سمك</button>
      <div className="space-y-3 p-4">
        {tab === "ruby" && <p className="py-10 text-center text-neutral-500">لا يوجد ياقوت بعد</p>}
        {tab === "store" && owned.length === 0 && <p className="py-10 text-center text-neutral-500">المخزن فارغ، اذهب للصيد</p>}
        {tab === "store" && owned.map((f) => {
          const up = priceAt(f.base, 0, f.base) >= priceAt(f.base, -1, f.base);
          return (
            <button key={f.id} onClick={() => pick(f.id)} className="paper-card flex w-full items-center gap-3 p-3 text-right">
              <div className="grid h-16 w-16 place-items-center rounded-lg bg-sky-950 text-4xl">{f.emoji}</div>
              <div className="flex-1">
                <div className="text-lg font-bold">{f.name}</div>
                <div className="text-sm">{up ? <span className="text-green-600">▲</span> : <span className="text-red-600">▼</span>} {fmt(g.fish[f.id])} قطعة</div>
              </div>
            </button>
          );
        })}
      </div>
      <div className="flex justify-between px-4">
        <button onClick={() => go("shop")} className="wood px-6 py-1.5">السوق</button>
        <button onClick={sellAll} className="wood px-6 py-1.5 text-sky-700">بيع الكل</button>
      </div>
      <Back go={go} />
    </>
  );
}

function Chart({ base, seed }: { base: number; seed: number }) {
  const pts = Array.from({ length: 25 }, (_, i) => priceAt(base, i - 24, seed));
  const min = Math.min(...pts), max = Math.max(...pts);
  const W = 300, H = 140;
  const d = pts.map((p, i) => `${i ? "L" : "M"}${30 + (i / 24) * (W - 40)},${10 + (1 - (p - min) / (max - min || 1)) * (H - 30)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border-2 border-sky-200 bg-white" direction="ltr">
      <line x1="30" y1="10" x2="30" y2={H - 20} stroke="#333" /><line x1="30" y1={H - 20} x2={W - 5} y2={H - 20} stroke="#333" />
      {[-20, -16, -12, -8, -4, 0].map((x, i) => <text key={x} x={30 + (i * 4 / 24) * (W - 40)} y={H - 6} fontSize="9" fill="#555">{x}</text>)}
      <text x="2" y="16" fontSize="9" fill="#555">{max.toFixed(1)}</text>
      <text x="2" y={H - 22} fontSize="9" fill="#555">{min.toFixed(1)}</text>
      <path d={d} fill="none" stroke="#1e40af" strokeWidth="2" />
    </svg>
  );
}

function FishDetail({ g, id, upd, go, say }: P & { id: string }) {
  const f = FISH.find((x) => x.id === id)!;
  const qty = g.fish[id] || 0;
  const price = priceAt(f.base, 0, f.base);
  const nextMin = 60 - new Date().getMinutes();
  const sell = () => {
    if (!qty) return;
    const tot = Math.round(qty * price);
    upd((s) => ({ ...s, gold: s.gold + tot, fish: { ...s.fish, [id]: 0 }, sales: s.sales + tot }));
    say(`بعت ${fmt(qty)} ${f.name} بمبلغ ${fmt(tot)} ذهب`);
  };
  return (
    <>
      <Plank>مخزن</Plank>
      <div className="paper-card m-4 flex items-center gap-3 p-3">
        <div className="grid h-16 w-16 place-items-center rounded-lg bg-sky-950 text-4xl">{f.emoji}</div>
        <div><div className="text-lg font-bold">{f.name}</div><div className="text-sm text-green-600">▲ {fmt(qty)} قطع</div></div>
      </div>
      <div className="px-4"><p className="mb-1 text-sm">آخر سعر:</p><Chart base={f.base} seed={f.base} /></div>
      <dl className="space-y-3 p-4 text-sm font-bold">
        <div className="flex justify-between"><dt>السعر الحالي:</dt><dd>{price} قطعة ذهبية</dd></div>
        <div className="flex justify-between"><dt>الصفقة التالية:</dt><dd>{nextMin} دقيقة</dd></div>
        <div className="flex justify-between"><dt>صلاحية السمك:</dt><dd>100%</dd></div>
      </dl>
      <button onClick={() => go("merchant")} className="wood mx-4 mb-3 block w-[calc(100%-2rem)] py-2.5">تعيين تاجر سمك</button>
      <button onClick={sell} className="wood mx-4 block w-[calc(100%-2rem)] py-2.5 brightness-75">بيع</button>
      <Back go={go} to="store" />
    </>
  );
}

function Merchant({ g, upd, go, say }: P) {
  const buy = (h: number, cost: number) => {
    if (g.gold < cost) return say("لا تملك ذهب كافي");
    upd((s) => ({ ...s, gold: s.gold - cost, merchantUntil: Math.max(Date.now(), s.merchantUntil) + h * 3600_000 }));
    say(`تم تعيين تاجر سمك لمدة ${h} ساعة`);
  };
  const active = g.merchantUntil > Date.now();
  return (
    <>
      <Balances g={g} go={go} />
      <Plank>تاجر سمك</Plank>
      <div className="py-4 text-center text-6xl">🧑‍💼</div>
      <p className="px-6 text-center text-sm">يخبرك بأسعار السمك في الـ<b>20</b> ساعة القادمة، ويظهر في مخزن الأسماك لمدة <b>20</b> ساعة.</p>
      {active && <p className="mt-2 text-center text-sm text-green-700">التاجر مُعيّن حاليًا</p>}
      <div className="space-y-3 p-4">
        {[[20, 100_000, 1], [60, 300_000, 3]].map(([h, c, x]) => (
          <button key={h} onClick={() => buy(h, c)} className="paper-card flex w-full items-center justify-between p-4">
            <span className="flex items-center gap-2"><span className="text-2xl">🧑‍💼</span><span className="text-xl font-bold">{x}×<small className="block text-xs font-normal text-neutral-500">بالذهب</small></span></span>
            <span className="font-bold">🪙 {fmt(c)}</span>
          </button>
        ))}
      </div>
      <Back go={go} to="store" />
    </>
  );
}

/* ---------- shop ---------- */
const CREW = [["sailor", "👲"], ["elder", "🧙‍♂️"], ["cheer", "🙋‍♀️"], ["girl", "👩"], ["police", "👮"], ["thief", "🥷"]];
const BGS = [["sunset", "🌅"], ["ice", "🏔️"], ["night", "🌃"], ["lava", "🌋"]];
const WEAPONS = ["🚀", "✈️", "🛩️", "🗡️", "💣", "🔥", "🌀", "☄️", "🎯"];
const TOOLS = ["🧰", "🧳", "💼", "🗄️"];

function Shop({ g, upd, go, say }: P) {
  const [tab, setTab] = useState<"crew" | "bg" | "weapons">("crew");
  const [open, setOpen] = useState({ m: true, t: true });
  return (
    <>
      <Plank>المتجر</Plank>
      <Balances g={g} go={go} />
      <div className="flex gap-3 px-4">
        {([["crew", "طاقم"], ["bg", "خلفيات"], ["weapons", "الاسلحه"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 py-2 ${tab === k ? "tab-on" : "tab-off"}`}>{l}</button>
        ))}
      </div>
      {tab === "crew" && (
        <div className="grid grid-cols-4 gap-3 p-4">
          {CREW.map(([id, e]) => (
            <button key={id} onClick={() => { upd((s) => ({ ...s, crew: id })); say("تم اختيار الطاقم"); }}
              className={`paper-card relative grid aspect-square place-items-center text-4xl ${g.crew === id ? "ring-2 ring-green-600" : ""}`}>{e}</button>
          ))}
        </div>
      )}
      {tab === "bg" && (
        <div className="grid grid-cols-4 gap-3 p-4">
          {BGS.map(([id, e]) => (
            <button key={id} onClick={() => upd((s) => ({ ...s, bg: id }))} className="paper-card relative grid aspect-square place-items-center text-4xl">
              {e}{g.bg === id && <span className="absolute -right-1 -top-1 text-base">✅</span>}
            </button>
          ))}
        </div>
      )}
      {tab === "weapons" && (
        <div className="p-4">
          <button onClick={() => setOpen((o) => ({ ...o, m: !o.m }))} className="wood mb-3 flex w-full justify-between px-4 py-2"><span>صواريخ</span><span>{open.m ? "▲" : "▼"}</span></button>
          {open.m && <div className="mb-4 grid grid-cols-4 gap-3">{WEAPONS.map((w, i) => (
            <button key={i} onClick={() => go(i % 2 ? "bomb" : "missile")} className="paper-card grid aspect-square place-items-center text-3xl">{w}</button>
          ))}</div>}
          <button onClick={() => setOpen((o) => ({ ...o, t: !o.t }))} className="wood mb-3 flex w-full justify-between px-4 py-2"><span>صندوق أدوات</span><span>{open.t ? "▲" : "▼"}</span></button>
          {open.t && <div className="grid grid-cols-4 gap-3">{TOOLS.map((w, i) => (
            <button key={i} onClick={() => { if (g.gold < 50000) return say("لا تملك ذهب كافي"); upd((s) => ({ ...s, gold: s.gold - 50000 })); say("اشتريت صندوق أدوات، تم إصلاح السفن"); }} className="paper-card grid aspect-square place-items-center text-3xl">{w}</button>
          ))}</div>}
        </div>
      )}
      <Back go={go} />
    </>
  );
}

function Weapon({ kind, g, upd, go, say }: P & { kind: "missile" | "bomb" }) {
  const isM = kind === "missile";
  const packs: [number, number, "gold" | "cash"][] = isM
    ? [[1, 100_000, "gold"], [1, 0.99, "cash"], [5, 500_000, "gold"], [10, 1_000_000, "gold"]]
    : [[1, 6, "cash"], [5, 25, "cash"], [10, 48, "cash"], [20, 90, "cash"]];
  const buy = (n: number, c: number, cur: "gold" | "cash") => {
    if (g[cur] < c) return say(cur === "gold" ? "لا تملك ذهب كافي" : "رصيدك غير كافٍ، اشحن الرصيد");
    upd((s) => ({ ...s, [cur]: +(s[cur] - c).toFixed(2), [isM ? "missiles" : "bombs"]: s[isM ? "missiles" : "bombs"] + n }));
    say(`اشتريت ${n} ${isM ? "صاروخ" : "رسالة تفجير"}`);
  };
  return (
    <>
      <Balances g={g} go={go} />
      <Plank>{isM ? "صاروخ صغير" : "رسالة تفجير"}</Plank>
      <div className="py-4 text-center text-6xl">🚀</div>
      <p className="px-6 text-center text-sm">{isM ? "يسبب خسائر تقدر بحوالي ٥٠٠ نقطة للسفينة الخاصة باللاعب الذي يتم الهجوم عليه" : "تسبب خسائر تقدر بحوالي ٧٠٠٠٠ نقطة لجميع سفن اللاعب الذي يتم الهجوم عليه"}</p>
      <p className="mt-1 text-center text-xs text-neutral-500">تملك: {isM ? g.missiles : g.bombs}</p>
      <div className="space-y-3 p-4">
        {packs.map(([n, c, cur], i) => (
          <button key={i} onClick={() => buy(n, c, cur)} className="paper-card relative flex w-full items-center justify-between p-4">
            {!isM && i === 3 && <span className="absolute -top-2 left-4 rounded bg-[var(--gold)] px-2 text-[10px]">الأكثر توفيرا</span>}
            <span className="flex items-center gap-2"><span className="text-xl">🚀</span><span className="text-xl font-bold">{n}×<small className="block text-xs font-normal text-neutral-500">{cur === "gold" ? "بالذهب" : "بالرصيد"}</small></span></span>
            <span className="font-bold">{cur === "gold" ? "🪙" : "💵"} {fmt(c)}</span>
          </button>
        ))}
      </div>
      <Back go={go} to="shop" />
    </>
  );
}

function Recharge({ g, upd, go, say }: P) {
  const packs = [[1300, 300, "أفضل قيمة"], [105, 4.99], [210, 9.99], [1250, 49.99, "الأكثر شيوعا"], [2100, 99.99]] as const;
  const buy = (n: number) => { upd((s) => ({ ...s, cash: s.cash + n })); say(`تمت إضافة ${fmt(n)} إلى رصيدك`); go("shop"); };
  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-950 to-slate-900 p-4 text-white">
      <div className="mb-3 flex items-center justify-between"><span /><h2 className="text-xl font-bold">شحن الرصيد</h2><button onClick={() => go("shop")} className="grid h-8 w-8 place-items-center rounded-full border">✕</button></div>
      <div className="mx-auto mb-3 w-fit rounded-full border border-[var(--gold)] px-6 py-1">💵 {fmt(g.cash)}</div>
      <p className="mb-3 text-center text-xs text-white/70">اختر الباقة المناسبة لك</p>
      <div className="grid grid-cols-2 gap-3">
        {packs.map(([n, p, tag], i) => (
          <button key={i} onClick={() => buy(n)} className={`relative rounded-xl border-2 p-3 ${i === 0 ? "col-span-2 border-sky-400 bg-indigo-900" : i === 1 ? "bg-amber-800" : i === 2 ? "bg-slate-500" : i === 3 ? "bg-amber-500" : "bg-emerald-600"}`}>
            {tag && <span className="absolute left-0 top-0 rounded-br bg-[var(--gold)] px-2 text-[10px] text-neutral-900">{tag}</span>}
            <div className="text-lg font-bold">💵 {fmt(n)}</div>
            <div className="mt-2 rounded-lg bg-[var(--gold)] py-1.5 text-sm font-bold text-neutral-900">{i === 0 ? `شحن الآن — ${p} ر.س` : `${p} ر.س`}</div>
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-[11px] text-white/60">جميع المبالغ رمزية داخل اللعبة ولا تمثل مدفوعات حقيقية حاليا.</p>
    </div>
  );
}

/* ---------- rank / missions / tribe ---------- */
function Rank({ g, go }: { g: GameState; go: (s: Screen) => void }) {
  const [tab, setTab] = useState("tribe");
  const [q, setQ] = useState("");
  const players = [["سلطان البحر", 9_800_000], ["أبو فهد", 6_200_000], [g.name, g.gold], ["الصياد", 1_200_000], ["ريم", 800_000]] as const;
  return (
    <div className="min-h-screen bg-emerald-950 text-white">
      <Plank>الترتيب</Plank>
      <div className="flex gap-2 p-3 text-sm">
        {[["friends", "الأصدقاء"], ["comp", "المنافسة"], ["tribe", "القبيلة"], ["rank", "الترتيب"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 py-1.5 ${tab === k ? "tab-on" : "tab-off"}`}>{l}</button>
        ))}
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 بحث..." className="mx-3 w-[calc(100%-1.5rem)] rounded-full border border-white/40 bg-transparent px-4 py-2 text-sm" />
      <div className="wood mx-3 mt-3 flex justify-between px-4 py-2"><span>{tab === "tribe" ? "القبيلة" : "اللاعبين"}</span><span>▲</span></div>
      {tab === "tribe" ? <p className="py-12 text-center text-white/70">لا توجد قبائل بعد</p> : (
        <ol className="space-y-2 p-3">
          {[...players].sort((a, b) => b[1] - a[1]).filter((p) => p[0].includes(q)).map(([n, s], i) => (
            <li key={n} className="flex justify-between rounded-lg bg-white/10 px-4 py-2"><span>{i + 1}. {n}</span><span>🪙 {fmt(s)}</span></li>
          ))}
        </ol>
      )}
      <Back go={go} />
    </div>
  );
}

function Missions({ g, upd, go, say }: P) {
  const totalKinds = Object.values(g.fish).filter((v) => v > 0).length;
  const list = [
    { id: "m1", t: "اجمع نوعين من انواع السمك", r: "مرشد سمك", gold: 2000, done: totalKinds >= 2 },
    { id: "m2", t: "احصل على صفقة رائعة من بيع السمك", r: "صندوق أدوات صغير", gold: 3000, done: g.sales > 0 },
    { id: "m3", t: "فم بترقية مستوى السفن", r: "ذهب ×2000", gold: 2000, done: g.boats.length > 2 },
    { id: "m4", t: "احصل على روبيان", r: "صاروخ صغير", gold: 0, missile: 1, done: (g.fish.shrimp || 0) > 0 },
    { id: "m5", t: "بيع اسماك بقيمة 20,000", r: "طاقم الخط", gold: 1000, done: g.sales >= 20000 },
    { id: "m6", t: "اسرق سمك من احد اللاعبين بنجاح", r: "ذهب ×3000", gold: 3000, done: false },
    { id: "m7", t: "اشتري مركب شراعي", r: "خلفية المسرح الروماني", gold: 1000, done: g.boats.includes("sail") },
  ];
  const claim = (m: (typeof list)[number]) => {
    upd((s) => ({ ...s, claimed: [...s.claimed, m.id], gold: s.gold + m.gold, missiles: s.missiles + (m.missile || 0) }));
    say(`استلمت المكافأة: ${m.r}`);
  };
  return (
    <div className="min-h-screen bg-emerald-950 text-white">
      <Plank>المهام</Plank>
      <div className="space-y-3 p-3">
        {list.map((m) => {
          const c = g.claimed.includes(m.id);
          return (
            <div key={m.id} className={`flex items-center gap-3 rounded-xl border-2 p-3 ${m.done && !c ? "border-[var(--gold)] bg-emerald-800" : "border-emerald-700 bg-emerald-900"}`}>
              <div className="grid h-11 w-11 place-items-center rounded-lg border border-[var(--gold)] text-xl">🎁</div>
              <div className="flex-1"><div className="text-sm font-bold">{m.t}</div><div className="text-xs text-white/60">المكافأة: {m.r}</div></div>
              {c ? <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-500">✓</span>
                : m.done ? <button onClick={() => claim(m)} className="tab-on px-3 py-1 text-sm">استلام</button>
                : <span className="h-8 w-8 rounded-full border-2 border-white/40" />}
            </div>
          );
        })}
      </div>
      <Back go={go} />
    </div>
  );
}

function Tribe({ g, go }: { g: GameState; go: (s: Screen) => void }) {
  const [tab, setTab] = useState("own");
  const ships = [["الإعصار", "🛳️"], ["النار", "🚢"], ["البرق", "⛴️"]];
  return (
    <div className="min-h-screen bg-[oklch(0.2_0.03_60)]">
      <Plank>{g.tribe ? `قبيلة ${g.tribe}` : "بيانات القبيلة"}</Plank>
      {!g.tribe && (
        <button onClick={() => go("createTribe")} className="wood mx-3 mt-3 block w-[calc(100%-1.5rem)] py-2.5">➕ إنشاء قبيلة</button>
      )}
      <div className="flex gap-2 p-3 text-sm">
        {[["data", "بيانات القبيلة"], ["members", "أعضاء"], ["msg", "رسالة"], ["own", "ملكية خاصة"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 py-2 ${tab === k ? "tab-on" : "tab-off bg-neutral-400 text-neutral-800"}`}>{l}</button>
        ))}
      </div>
      <div className="mx-3 h-2 rounded bg-[var(--gold)]" />
      <div className="space-y-3 p-3">
        {tab === "own" && ships.map(([n, e]) => (
          <div key={n} className="flex items-center justify-between rounded-2xl bg-white p-5">
            <div><div className="text-2xl font-bold text-neutral-900">{n}</div><div className="text-neutral-500">٥٠٬٠٠٠٬٠٠٠ ذهب</div></div>
            <span className="text-6xl">{e}</span>
          </div>
        ))}
        {tab !== "own" && <p className="py-12 text-center text-white/70">لم تنضم إلى قبيلة بعد</p>}
      </div>
      <Back go={go} />
    </div>
  );
}

/* ---------- donate ---------- */
function Donate({ g, upd, go, say }: P) {
  const [fishOpen, setFishOpen] = useState(true);
  const row = (icon: ReactNode, title: ReactNode, sub: ReactNode, onClick?: () => void) => (
    <button onClick={onClick} className="flex w-full items-center gap-3 border-b-2 border-rose-400/70 px-4 py-4 text-right">
      <span className="text-neutral-400">‹</span>
      <div className="flex-1"><div className="text-lg text-[var(--wood-1)]">{title}</div><div className="mt-1 text-white">{sub}</div></div>
      <div className="grid h-20 w-20 place-items-center rounded-lg bg-white/10 text-5xl">{icon}</div>
    </button>
  );
  const give = (cost: number, kind: "gold" | "fish", fid?: string) => {
    if (kind === "gold" ? g.gold < cost : (g.fish[fid!] || 0) < cost) return say("لا تملك ما يكفي للتبرع");
    upd((s) => ({ ...s, donations: s.donations + 5, medals: s.medals + 5, gold: kind === "gold" ? s.gold - cost : s.gold, fish: kind === "fish" ? { ...s.fish, [fid!]: s.fish[fid!] - cost } : s.fish }));
    say("شكرا لتبرعك! حصلت على 5 أوسمة");
  };
  return (
    <div className="min-h-screen bg-[oklch(0.18_0.03_40)] text-white">
      <div className="bg-neutral-400 py-3 text-center text-lg">تبرع</div>
      <div className="border-b-2 border-rose-400/70 py-5 text-center text-xl">تبرعاتي: <b className="text-sky-400">{g.donations}</b></div>
      {row("🚀", "هجوم", <>🏅 {g.medals}</>, () => go("missile"))}
      {row("🐉", "هجوم على الوحش", <>🏅 0</>)}
      {row("🪙", <>ذهب <b>10/10</b></>, <>200,000 🏅 5</>, () => give(200000, "gold"))}
      <button onClick={() => setFishOpen(!fishOpen)} className="flex w-full justify-between bg-violet-100 px-4 py-3 text-neutral-900"><b>التبرع بالأسماك 0/10</b><span>{fishOpen ? "–" : "+"}</span></button>
      {fishOpen && [["wild", "سمك متوحش", "🦈"], ["crab", "كابوريا", "🦀"], ["hafash", "حوت", "🐋"]].map(([id, n, e]) =>
        <div key={id}>{row(e, n, <>🐟 5,000 ✅ 80 🏅 5</>, () => give(5000, "fish", id))}</div>)}
      <Back go={go} />
    </div>
  );
}

/* ---------- boats ---------- */
function BoatsMarket({ g, upd, go, say }: P) {
  const buy = (b: (typeof BOATS)[number]) => {
    if (g.boats.includes(b.id)) return say("تملك هذا المركب");
    if (g.gold < b.price) return say("لا تملك ذهب كافي");
    upd((s) => ({ ...s, gold: s.gold - b.price, boats: [...s.boats, b.id] }));
    say(`اشتريت ${b.name}`);
  };
  const sell = () => {
    if (g.boats.length <= 1) return say("لا يمكنك بيع آخر سفينة");
    const last = BOATS.find((b) => b.id === g.boats[g.boats.length - 1])!;
    upd((s) => ({ ...s, boats: s.boats.slice(0, -1), gold: s.gold + Math.round(last.price / 2) }));
    say(`بعت ${last.name} بـ ${fmt(Math.round(last.price / 2))} ذهب`);
  };
  return (
    <>
      <Plank>سوق السفن</Plank>
      <Balances g={g} go={go} />
      <div className="space-y-3 p-4">
        {BOATS.map((b) => (
          <button key={b.id} onClick={() => buy(b)} className="paper-card flex w-full items-center justify-between p-4 text-right">
            <div><div className="text-lg font-bold">{b.name} {g.boats.includes(b.id) && <span className="text-sm text-green-600">✓</span>}</div><div className="text-sm text-neutral-500">ذهب {fmt(b.price)}</div></div>
            <img src={boatImg} alt={b.name} className="w-28" loading="lazy" />
          </button>
        ))}
      </div>
      <button onClick={sell} className="paper-card mx-4 block w-[calc(100%-2rem)] py-4 font-bold text-sky-700">بيع سفينة</button>
      <Back go={go} />
    </>
  );
}

/* ---------- daily rewards ---------- */
const DAILY: { day: number; icon: string; name: string; gold: number }[] = [
  { day: 1, icon: "🪙", name: "ذهب", gold: 5_000 },
  { day: 2, icon: "🐟", name: "ساردين ×200", gold: 2_000 },
  { day: 3, icon: "🚀", name: "صاروخ صغير", gold: 3_000 },
  { day: 4, icon: "🪙", name: "ذهب", gold: 10_000 },
  { day: 5, icon: "🧰", name: "صندوق أدوات", gold: 5_000 },
  { day: 6, icon: "💵", name: "رصيد ×10", gold: 8_000 },
  { day: 7, icon: "👑", name: "جائزة الأسبوع", gold: 25_000 },
];

function DailyRewards({ g, upd, go, say }: P) {
  const today = new Date().toDateString();
  const claimedToday = g.lastDaily ? new Date(g.lastDaily).toDateString() === today : false;
  const streak = claimedToday ? g.dailyStreak : g.dailyStreak % 7;
  const claim = () => {
    if (claimedToday) return say("استلمت مكافأة اليوم، عد غدًا");
    const r = DAILY[streak % 7];
    upd((s) => ({
      ...s, lastDaily: Date.now(), dailyStreak: s.dailyStreak + 1,
      gold: s.gold + r.gold,
      cash: r.day === 6 ? s.cash + 10 : s.cash,
      missiles: r.day === 3 ? s.missiles + 1 : s.missiles,
    }));
    say(`استلمت المكافأة: ${r.name}${r.gold ? ` + ${fmt(r.gold)} ذهب` : ""}`);
  };
  return (
    <div className="min-h-screen bg-emerald-950 text-white">
      <Plank>المكافآت اليومية</Plank>
      <p className="py-3 text-center text-sm text-white/70">سجّل دخولك كل يوم واحصل على مكافأة أكبر</p>
      <div className="grid grid-cols-3 gap-3 p-4">
        {DAILY.map((r, i) => {
          const done = i < streak || (claimedToday && i === streak % 7);
          const next = !claimedToday && i === streak % 7;
          return (
            <div key={r.day} className={`rounded-xl border-2 p-3 text-center ${next ? "border-[var(--gold)] bg-emerald-800" : done ? "border-emerald-600 bg-emerald-900 opacity-70" : "border-emerald-800 bg-emerald-900/50"}`}>
              <div className="text-3xl">{r.icon}</div>
              <div className="mt-1 text-xs font-bold">اليوم {r.day}</div>
              <div className="text-[11px] text-white/60">{r.name}</div>
              {done && <div className="mt-1 text-emerald-400">✓</div>}
            </div>
          );
        })}
      </div>
      <button onClick={claim} disabled={claimedToday} className={`wood mx-4 block w-[calc(100%-2rem)] py-3 text-lg ${claimedToday ? "opacity-50" : ""}`}>
        {claimedToday ? "المكافأة التالية غدًا" : "استلام مكافأة اليوم"}
      </button>
      <Back go={go} />
    </div>
  );
}

/* ---------- settings ---------- */
function Settings({ g, upd, go, say }: P) {
  const [name, setName] = useState(g.name);
  const AVATARS = ["🧔", "👨‍🦱", "🧕", "👩", "👴", "🧑‍🦰", "👱‍♀️", "🧑"];
  const save = () => {
    if (!name.trim()) return say("اكتب اسمًا صحيحًا");
    upd((s) => ({ ...s, name: name.trim() }));
    say("تم حفظ الإعدادات");
  };
  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <Plank>الإعدادات</Plank>
      <div className="space-y-4 p-4">
        <div className="rounded-xl bg-white/10 p-4">
          <p className="mb-2 text-sm text-white/70">الصورة الشخصية</p>
          <div className="grid grid-cols-4 gap-2">
            {AVATARS.map((a) => (
              <button key={a} onClick={() => upd((s) => ({ ...s, avatar: a }))}
                className={`grid aspect-square place-items-center rounded-xl text-3xl ${g.avatar === a ? "bg-emerald-700 ring-2 ring-[var(--gold)]" : "bg-white/10"}`}>{a}</button>
            ))}
          </div>
        </div>
        <div className="rounded-xl bg-white/10 p-4">
          <p className="mb-2 text-sm text-white/70">اسم اللاعب</p>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20}
            className="w-full rounded-lg border border-white/30 bg-transparent px-3 py-2" />
        </div>
        <button onClick={save} className="wood w-full py-3">حفظ</button>
        <button onClick={() => go("contact")} className="w-full rounded-xl bg-white/10 py-3">اتصل بنا</button>
        <div className="rounded-xl bg-white/5 p-4 text-center text-xs text-white/50">
          <p>معرّف الحساب: LOCAL-0001</p>
          <p className="mt-1">الإصدار 1.0</p>
        </div>
      </div>
      <Back go={go} />
    </div>
  );
}

/* ---------- enemies ---------- */
function Enemies({ go }: { go: (s: Screen) => void }) {
  const enemies = [
    { name: "قرصان الخليج", power: "قوي", gold: 2_400_000 },
    { name: "ذئب البحر", power: "متوسط", gold: 900_000 },
    { name: "اللص الصغير", power: "ضعيف", gold: 120_000 },
  ];
  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <Plank>الأعداء</Plank>
      <p className="py-3 text-center text-sm text-white/70">لاعبون هاجموك أو سرقوا منك مؤخرًا</p>
      <div className="space-y-3 p-4">
        {enemies.map((e) => (
          <div key={e.name} className="flex items-center gap-3 rounded-xl bg-white/10 p-4">
            <span className="text-4xl">🏴‍☠️</span>
            <div className="flex-1">
              <div className="font-bold">{e.name}</div>
              <div className="text-xs text-white/60">القوة: {e.power} · 🪙 {fmt(e.gold)}</div>
            </div>
            <span className="rounded-lg bg-red-900/60 px-3 py-1.5 text-sm">انتقم ⚔️</span>
          </div>
        ))}
      </div>
      <p className="px-6 text-center text-xs text-white/50">الانتقام يتطلب لاعبين حقيقيين — سيتوفر عند تفعيل اللعب أونلاين</p>
      <Back go={go} />
    </div>
  );
}

/* ---------- forum ---------- */
function Forum({ go }: { go: (s: Screen) => void }) {
  const topics = [
    { t: "أفضل وقت لبيع الهامور؟", by: "سلطان البحر", replies: 14 },
    { t: "كيف أرفع مستوى سفينتي بسرعة", by: "أبو فهد", replies: 8 },
    { t: "تجربتي مع الوحش البحري", by: "ريم", replies: 23 },
    { t: "نصائح للمبتدئين في الصيد", by: "الصياد", replies: 31 },
  ];
  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <Plank>المنتدى</Plank>
      <div className="space-y-3 p-4">
        {topics.map((t) => (
          <button key={t.t} className="flex w-full items-center gap-3 rounded-xl bg-white/10 p-4 text-right">
            <span className="text-3xl">💬</span>
            <div className="flex-1">
              <div className="font-bold">{t.t}</div>
              <div className="text-xs text-white/60">بواسطة {t.by} · {t.replies} رد</div>
            </div>
          </button>
        ))}
      </div>
      <p className="px-6 text-center text-xs text-white/50">المنتدى للقراءة حاليًا — المشاركة تتطلب لاعبين حقيقيين</p>
      <Back go={go} />
    </div>
  );
}

/* ---------- contact ---------- */
function Contact({ go }: { go: (s: Screen) => void }) {
  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <Plank>اتصل بنا</Plank>
      <div className="space-y-3 p-4">
        <a href="mailto:support@example.com" className="flex items-center gap-3 rounded-xl bg-white/10 p-4">
          <span className="text-3xl">✉️</span>
          <div><div className="font-bold">البريد الإلكتروني</div><div className="text-xs text-white/60">support@example.com</div></div>
        </a>
        <a href="https://wa.me/966500000000" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl bg-white/10 p-4">
          <span className="text-3xl">💬</span>
          <div><div className="font-bold">واتساب</div><div className="text-xs text-white/60">تواصل مباشر مع الدعم</div></div>
        </a>
      </div>
      <p className="px-6 text-center text-xs text-white/50">بيانات التواصل تجريبية — أرسل لي بياناتك الحقيقية لأضعها</p>
      <Back go={go} to="settings" />
    </div>
  );
}

/* ---------- create tribe ---------- */
function CreateTribe({ g, upd, go, say }: P) {
  const [name, setName] = useState("");
  const [logo, setLogo] = useState("🦅");
  const LOGOS = ["🦅", "🐺", "🦁", "🐉", "⚓", "🦈"];
  const COST = 500_000;
  const create = () => {
    if (name.trim().length < 2) return say("اسم القبيلة قصير");
    if (g.gold < COST) return say(`تحتاج ${fmt(COST)} ذهب لإنشاء قبيلة`);
    upd((s) => ({ ...s, gold: s.gold - COST, tribe: name.trim() }));
    say(`تم إنشاء قبيلة "${name.trim()}"`);
    go("tribe");
  };
  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <Plank>إنشاء قبيلة</Plank>
      <div className="space-y-4 p-4">
        <div className="rounded-xl bg-white/10 p-4">
          <p className="mb-2 text-sm text-white/70">شعار القبيلة</p>
          <div className="grid grid-cols-6 gap-2">
            {LOGOS.map((l) => (
              <button key={l} onClick={() => setLogo(l)}
                className={`grid aspect-square place-items-center rounded-xl text-2xl ${logo === l ? "bg-emerald-700 ring-2 ring-[var(--gold)]" : "bg-white/10"}`}>{l}</button>
            ))}
          </div>
        </div>
        <div className="rounded-xl bg-white/10 p-4">
          <p className="mb-2 text-sm text-white/70">اسم القبيلة</p>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="مثال: صقور البحر"
            className="w-full rounded-lg border border-white/30 bg-transparent px-3 py-2" />
        </div>
        <button onClick={create} className="wood w-full py-3">إنشاء — 🪙 {fmt(COST)}</button>
      </div>
      <Back go={go} to="tribe" />
    </div>
  );
}
