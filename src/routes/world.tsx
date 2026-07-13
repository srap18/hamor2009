import { createFileRoute, Link } from "@tanstack/react-router";
import { useGame, fmt } from "@/lib/game-state";
import { Crown, Users, Swords, Zap, Shield, Plus, Minus, Mail, Briefcase, Handshake, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import worldBg from "@/assets/world-bg.jpg";
import mSerpent from "@/assets/m-serpent.png";
import mWolf from "@/assets/m-wolf.png";
import mCastle from "@/assets/m-castle.png";

export const Route = createFileRoute("/world")({
  head: () => ({
    meta: [
      { title: "خريطة العالم — سلطان الصحراء" },
      { name: "description", content: "استكشف ممالك الصحراء، هاجم الوحوش وشاهد قلاع اللاعبين الأونلاين." },
    ],
  }),
  component: WorldScreen,
});

type Entity =
  | { kind: "monster"; id: string; x: number; y: number; level: number; name: string; sprite: string; scale: number }
  | { kind: "castle"; id: string; x: number; y: number; level: number; name: string; power: number; you?: boolean }
  | { kind: "resource"; id: string; x: number; y: number; name: string; amount: string };

// Big world, coordinates in "game units" (0..1000)
const MONSTER_NAMES = ["تنين اللهب", "وحش التنين", "السحالي المدرع", "الفتك السحري", "المومياء", "أنوبيس", "وحش النسر"];
const KINGDOM_NAMES = ["نجد", "الحجاز", "دمشق", "بغداد", "حلب", "قرطبة", "غرناطة", "صنعاء", "الكوفة", "بابل", "طرابلس", "مكة", "الرياض", "البصرة", "القاهرة", "مراكش"];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 0xffffffff);
}

function buildWorld(myLevel: number, myPower: number): Entity[] {
  const r = rng(20260713);
  const list: Entity[] = [];
  // monsters
  for (let i = 0; i < 60; i++) {
    const sprite = r() > 0.5 ? mSerpent : mWolf;
    list.push({
      kind: "monster",
      id: `mon-${i}`,
      x: r() * 1000,
      y: r() * 1000,
      level: 1 + Math.floor(r() * 45),
      name: MONSTER_NAMES[Math.floor(r() * MONSTER_NAMES.length)],
      sprite,
      scale: 0.9 + r() * 0.5,
    });
  }
  // enemy castles
  KINGDOM_NAMES.forEach((n, i) => {
    list.push({
      kind: "castle",
      id: `k-${i}`,
      x: 60 + r() * 900,
      y: 60 + r() * 900,
      level: 4 + Math.floor(r() * 22),
      name: n,
      power: 8000 + Math.floor(r() * 180000),
    });
  });
  // resource tiles
  for (let i = 0; i < 20; i++) {
    list.push({
      kind: "resource",
      id: `res-${i}`,
      x: r() * 1000,
      y: r() * 1000,
      name: ["منشرة كبيرة", "منجم حديد", "مزرعة قمح", "معسكر بدو"][Math.floor(r() * 4)],
      amount: `${1 + Math.floor(r() * 5)}★`,
    });
  }
  // you
  list.push({ kind: "castle", id: "me", x: 500, y: 500, level: myLevel, name: "قلعتي", power: myPower, you: true });
  return list;
}

const MAP_W = 2400; // px at zoom=1
const MAP_H = 2400;

function WorldScreen() {
  const { state, hydrated } = useGame();
  const entities = useMemo(() => buildWorld(state.buildings.castle, state.power), [state.buildings.castle, state.power]);

  const viewportRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selected, setSelected] = useState<Entity | null>(null);
  const [filter, setFilter] = useState<"all" | "resource" | "alliance">("all");

  // center on player initially
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    setPan({
      x: el.clientWidth / 2 - (500 / 1000) * MAP_W,
      y: el.clientHeight / 2 - (500 / 1000) * MAP_H,
    });
  }, []);

  // drag
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number; active: boolean; moved: boolean } | null>(null);
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);

  function onPointerDown(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y, active: true, moved: false };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d?.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    setPan({ x: d.panX + dx, y: d.panY + dy });
  }
  function onPointerUp() {
    dragRef.current = null;
  }
  function onWheel(e: React.WheelEvent) {
    const next = Math.max(0.4, Math.min(2, zoom * (e.deltaY > 0 ? 0.9 : 1.1)));
    setZoom(next);
  }
  function onTouchStart(e: React.TouchEvent) {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = { dist: Math.hypot(dx, dy), zoom };
    }
  }
  function onTouchMove(e: React.TouchEvent) {
    if (e.touches.length === 2 && pinchRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const d = Math.hypot(dx, dy);
      setZoom(Math.max(0.4, Math.min(2, pinchRef.current.zoom * (d / pinchRef.current.dist))));
    }
  }
  function onTouchEnd() {
    pinchRef.current = null;
  }

  function centerOnMe() {
    const el = viewportRef.current;
    if (!el) return;
    setZoom(1);
    setPan({ x: el.clientWidth / 2 - 0.5 * MAP_W, y: el.clientHeight / 2 - 0.5 * MAP_H });
  }

  if (!hydrated) return <div className="min-h-screen bg-background" />;

  const filtered = entities.filter((e) => {
    if (filter === "resource") return e.kind === "resource" || e.kind === "castle";
    if (filter === "alliance") return e.kind === "castle";
    return true;
  });

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#2b1a0a] text-parchment select-none">
      {/* Top HUD */}
      <div className="absolute top-0 left-0 right-0 z-30 bg-gradient-to-b from-black/95 to-black/60 border-b border-[var(--color-gold)]/40">
        <div className="flex items-center justify-between px-2 py-1.5 gap-2">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-gradient-to-b from-yellow-500 to-orange-900 border-2 border-[var(--color-gold)] flex items-center justify-center text-xs font-bold text-black">
              {state.vip}
            </div>
            <div className="flex flex-col text-[10px] leading-tight">
              <span className="text-[var(--color-gold)] font-bold">VIP{state.vip}</span>
              <div className="w-16 h-1 bg-black/60 rounded"><div className="h-full bg-[var(--color-gold)] rounded" style={{ width: "60%" }} /></div>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[11px] font-bold gold-text">
            <Crown className="w-3.5 h-3.5" /> {fmt(state.power)}
          </div>
          <div className="flex items-center gap-2 text-[10px]">
            <span className="resource-chip !py-0.5 !px-2">🌾 {fmt(state.resources.food)}</span>
            <span className="resource-chip !py-0.5 !px-2">🪙 {fmt(state.resources.gold)}</span>
          </div>
        </div>
      </div>

      {/* Map viewport */}
      <div
        ref={viewportRef}
        className="absolute inset-0 overflow-hidden cursor-grab active:cursor-grabbing"
        style={{ top: 56, bottom: 64 }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div
          className="absolute origin-top-left"
          style={{
            width: MAP_W,
            height: MAP_H,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            backgroundImage: `url(${worldBg})`,
            backgroundSize: "cover",
            filter: "saturate(1.05)",
          }}
        >
          {filtered.map((e) => {
            const left = (e.x / 1000) * MAP_W;
            const top = (e.y / 1000) * MAP_H;
            if (e.kind === "monster") {
              const size = 90 * e.scale;
              return (
                <button
                  key={e.id}
                  onClick={(ev) => { ev.stopPropagation(); if (!dragRef.current?.moved) setSelected(e); }}
                  className="absolute flex flex-col items-center"
                  style={{ left, top, transform: "translate(-50%,-90%)", width: size }}
                >
                  <img src={e.sprite} alt="" draggable={false} style={{ width: size, height: size, filter: "drop-shadow(0 6px 4px rgba(0,0,0,.55))" }} />
                  <div className="-mt-3 flex items-center gap-1">
                    <span className="w-5 h-5 rounded-full bg-black/85 border border-[var(--color-gold)] text-[10px] font-bold flex items-center justify-center text-parchment">{e.level}</span>
                    <span className="text-[10px] bg-black/70 text-parchment px-1.5 rounded whitespace-nowrap">{e.name}</span>
                  </div>
                </button>
              );
            }
            if (e.kind === "castle") {
              const size = 78 + Math.min(e.level, 20) * 3;
              return (
                <button
                  key={e.id}
                  onClick={(ev) => { ev.stopPropagation(); if (!dragRef.current?.moved) setSelected(e); }}
                  className="absolute flex flex-col items-center"
                  style={{ left, top, transform: "translate(-50%,-100%)" }}
                >
                  <img src={mCastle} alt="" draggable={false} style={{ width: size, height: size, filter: e.you ? "drop-shadow(0 0 12px rgba(255,215,0,.9))" : "drop-shadow(0 4px 6px rgba(0,0,0,.5))" }} />
                  <div className={`-mt-2 px-2 py-0.5 rounded text-[10px] font-bold border ${e.you ? "bg-[var(--color-gold)] text-black border-black" : "bg-black/80 text-parchment border-[var(--color-gold)]/60"}`}>
                    {e.name} · م.{e.level}
                  </div>
                </button>
              );
            }
            return (
              <button
                key={e.id}
                onClick={(ev) => { ev.stopPropagation(); if (!dragRef.current?.moved) setSelected(e); }}
                className="absolute flex flex-col items-center"
                style={{ left, top, transform: "translate(-50%,-100%)" }}
              >
                <div className="w-8 h-8 rounded bg-black/70 border border-[var(--color-gold)]/70 flex items-center justify-center text-lg">🌾</div>
                <span className="text-[9px] bg-black/70 text-parchment px-1 rounded mt-0.5 whitespace-nowrap">{e.name} {e.amount}</span>
              </button>
            );
          })}
        </div>

        {/* Minimap */}
        <div className="absolute top-2 right-2 w-28 h-20 rounded border-2 border-[var(--color-gold)]/70 overflow-hidden shadow-lg" style={{ transform: "perspective(300px) rotateX(35deg)" }}>
          <div className="w-full h-full" style={{ backgroundImage: `url(${worldBg})`, backgroundSize: "cover" }}>
            <div className="absolute w-3 h-3 border border-[var(--color-gold)] bg-[var(--color-gold)]/30" style={{ left: "48%", top: "45%" }} />
          </div>
        </div>

        {/* Left tabs */}
        <div className="absolute top-3 left-2 flex flex-col gap-1 z-10">
          {[
            { k: "all" as const, l: "المنطقة" },
            { k: "resource" as const, l: "موارد" },
            { k: "alliance" as const, l: "التحالف" },
          ].map((t) => (
            <button
              key={t.k}
              onClick={() => setFilter(t.k)}
              className={`px-3 py-1.5 text-[11px] font-bold rounded-r-lg border border-l-0 flex items-center gap-1 ${filter === t.k ? "bg-black/85 text-[var(--color-gold)] border-[var(--color-gold)]" : "bg-black/60 text-parchment/80 border-[var(--color-gold)]/40"}`}
            >
              {filter === t.k && <ChevronRight className="w-3 h-3" />} {t.l}
            </button>
          ))}
          <div className="mt-2 flex flex-col gap-1">
            <span className="px-2 py-1 text-[10px] rounded bg-red-900/80 border border-red-500/60 text-white text-center">عدو</span>
            <span className="px-2 py-1 text-[10px] rounded bg-blue-900/80 border border-blue-500/60 text-white text-center">حليف</span>
            <span className="px-2 py-1 text-[10px] rounded bg-green-900/80 border border-green-500/60 text-white text-center">صديق</span>
          </div>
        </div>

        {/* Zoom controls */}
        <div className="absolute bottom-3 right-2 flex flex-col gap-1 z-10">
          <button onClick={() => setZoom((z) => Math.min(2, z * 1.2))} className="w-9 h-9 rounded-full bg-black/80 border border-[var(--color-gold)]/70 flex items-center justify-center text-[var(--color-gold)]">
            <Plus className="w-4 h-4" />
          </button>
          <button onClick={() => setZoom((z) => Math.max(0.4, z * 0.83))} className="w-9 h-9 rounded-full bg-black/80 border border-[var(--color-gold)]/70 flex items-center justify-center text-[var(--color-gold)]">
            <Minus className="w-4 h-4" />
          </button>
          <button onClick={centerOnMe} className="w-9 h-9 rounded-full bg-gradient-to-b from-yellow-500 to-orange-800 border-2 border-white flex items-center justify-center text-black text-[10px] font-bold">
            🏰
          </button>
        </div>

        {/* Coordinates */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/80 border border-[var(--color-gold)]/60 rounded-full px-3 py-1 text-[11px] font-bold flex items-center gap-2">
          <span>X: {Math.floor(500 - pan.x / 10)}</span>
          <span className="text-[var(--color-gold)]">·</span>
          <span>Y: {Math.floor(500 - pan.y / 10)}</span>
        </div>
      </div>

      {/* Selected info card */}
      {selected && (
        <div className="absolute left-2 right-2 bottom-20 z-30 ornate-frame rounded-lg p-3 flex items-center gap-3">
          <div className="w-14 h-14 rounded bg-black/60 flex items-center justify-center overflow-hidden">
            {selected.kind === "monster" && <img src={selected.sprite} alt="" className="w-full h-full object-contain" />}
            {selected.kind === "castle" && <img src={mCastle} alt="" className="w-full h-full object-contain" />}
            {selected.kind === "resource" && <span className="text-2xl">🌾</span>}
          </div>
          <div className="flex-1">
            <div className="gold-text font-bold text-sm">
              {selected.kind === "monster" && `${selected.name} — م.${selected.level}`}
              {selected.kind === "castle" && `${selected.name} — م.${selected.level}`}
              {selected.kind === "resource" && `${selected.name} ${selected.amount}`}
            </div>
            <div className="text-[10px] text-parchment/70">
              {selected.kind === "castle" && `قوة ${fmt(selected.power)}`}
              {selected.kind === "monster" && "هاجم لتحصل على مكافآت"}
              {selected.kind === "resource" && "أرسل عمالاً للحصاد"}
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <Link to="/battle" className="btn-gold btn-gold-hover text-[11px] !py-1 !px-3">
              {selected.kind === "castle" && !("you" in selected && selected.you) ? "مهاجمة" : selected.kind === "monster" ? "قتال" : "حصاد"}
            </Link>
            <button onClick={() => setSelected(null)} className="text-[10px] text-parchment/60">إغلاق</button>
          </div>
        </div>
      )}

      {/* Bottom nav */}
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
