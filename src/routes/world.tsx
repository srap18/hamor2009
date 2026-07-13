import { createFileRoute, Link } from "@tanstack/react-router";
import { useGame, fmt, type GameState } from "@/lib/game-state";
import { Crown, Users, Swords, Zap, Shield, Plus, Minus, ChevronRight, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import mSerpent from "@/assets/m-serpent.png";
import mWolf from "@/assets/m-wolf.png";
import mCastle from "@/assets/m-castle.png";
import soldierImg from "@/assets/soldier-right.png";
import horsemanImg from "@/assets/soldier-left.png";
import archerImg from "@/assets/archer-right.png";
import { WorldMapSVG } from "@/components/WorldMapSVG";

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
  | { kind: "monster"; id: string; x: number; y: number; level: number; name: string; sprite: string; scale: number; power: number }
  | { kind: "castle"; id: string; x: number; y: number; level: number; name: string; power: number; you?: boolean }
  | { kind: "resource"; id: string; x: number; y: number; name: string; amount: string; power: number };

const MONSTER_NAMES = ["تنين اللهب", "وحش التنين", "السحالي المدرع", "الفتك السحري", "المومياء", "أنوبيس", "وحش النسر", "عقرب الرمال", "غول الصحراء"];
const KINGDOM_NAMES = [
  "نجد", "الحجاز", "دمشق", "بغداد", "حلب", "قرطبة", "غرناطة", "صنعاء", "الكوفة", "بابل",
  "طرابلس", "مكة", "الرياض", "البصرة", "القاهرة", "مراكش", "تدمر", "أصفهان", "سمرقند", "فاس",
  "حضرموت", "عدن", "الموصل", "الأنبار", "طنجة", "بخارى", "عمّان", "الخرطوم", "الدرعية", "شيراز",
];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 0xffffffff);
}

const WORLD = 2000; // logical world size 0..2000

function buildWorld(myLevel: number, myPower: number): Entity[] {
  const r = rng(20260713);
  const list: Entity[] = [];
  for (let i = 0; i < 140; i++) {
    const sprite = r() > 0.5 ? mSerpent : mWolf;
    const level = 1 + Math.floor(r() * 45);
    list.push({
      kind: "monster",
      id: `mon-${i}`,
      x: r() * WORLD,
      y: r() * WORLD,
      level,
      name: MONSTER_NAMES[Math.floor(r() * MONSTER_NAMES.length)],
      sprite,
      scale: 0.9 + r() * 0.5,
      power: level * 220,
    });
  }
  KINGDOM_NAMES.forEach((n, i) => {
    const level = 3 + Math.floor(r() * 24);
    list.push({
      kind: "castle",
      id: `k-${i}`,
      x: 100 + r() * (WORLD - 200),
      y: 100 + r() * (WORLD - 200),
      level,
      name: n,
      power: 5000 + level * (2000 + Math.floor(r() * 3000)),
    });
  });
  for (let i = 0; i < 40; i++) {
    list.push({
      kind: "resource",
      id: `res-${i}`,
      x: r() * WORLD,
      y: r() * WORLD,
      name: ["منشرة كبيرة", "منجم حديد", "مزرعة قمح", "معسكر بدو"][Math.floor(r() * 4)],
      amount: `${1 + Math.floor(r() * 5)}★`,
      power: 200 + Math.floor(r() * 400),
    });
  }
  list.push({ kind: "castle", id: "me", x: WORLD / 2, y: WORLD / 2, level: myLevel, name: "قلعتي", power: myPower, you: true });
  return list;
}

const MAP_W = 5200;
const MAP_H = 5200;

type March = {
  id: string;
  target: Entity;
  troops: { soldiers: number; archers: number; cavalry: number };
  phase: "out" | "fight" | "back" | "done";
  startedAt: number;
  duration: number; // ms one leg
  outSince: number;
  fightSince: number;
  backSince: number;
};

type Report = {
  target: Entity;
  victory: boolean;
  killed: { soldiers: number; archers: number; cavalry: number };
  wounded: { soldiers: number; archers: number; cavalry: number };
  survivors: { soldiers: number; archers: number; cavalry: number };
  loot: { food: number; wood: number; gold: number; iron: number };
};

function computePower(t: { soldiers: number; archers: number; cavalry: number }) {
  return t.soldiers * 6 + t.archers * 8 + t.cavalry * 14;
}

function WorldScreen() {
  const { state, update, hydrated } = useGame();
  const entities = useMemo(() => buildWorld(state.buildings.castle, state.power), [state.buildings.castle, state.power]);
  const me = entities.find((e) => e.kind === "castle" && (e as any).you) as Entity;

  const viewportRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.9);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selected, setSelected] = useState<Entity | null>(null);
  const [filter, setFilter] = useState<"all" | "resource" | "alliance">("all");
  const [marches, setMarches] = useState<March[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [attackPanel, setAttackPanel] = useState<Entity | null>(null);
  const [, forceTick] = useState(0);

  useEffect(() => {
    if (!hydrated) return;
    let raf = 0;
    const tryInit = () => {
      const el = viewportRef.current;
      if (!el || el.clientWidth === 0 || el.clientHeight === 0) {
        raf = requestAnimationFrame(tryInit);
        return;
      }
      const z = 1.4;
      const cx = (me.x / WORLD) * MAP_W;
      const cy = (me.y / WORLD) * MAP_H;
      setZoom(z);
      setPan(clampPan({ x: el.clientWidth / 2 - cx * z, y: el.clientHeight / 2 - cy * z }, z));
    };
    tryInit();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // animation ticker
  useEffect(() => {
    if (!marches.length) return;
    const id = setInterval(() => forceTick((t) => t + 1), 50);
    return () => clearInterval(id);
  }, [marches.length]);

  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number; moved: boolean } | null>(null);
  const pinchRef = useRef<{ dist: number; zoom: number; cx: number; cy: number } | null>(null);

  function clampPan(p: { x: number; y: number }, z: number) {
    const el = viewportRef.current;
    if (!el) return p;
    const vw = el.clientWidth;
    const vh = el.clientHeight;
    const mw = MAP_W * z;
    const mh = MAP_H * z;
    // ensure at least the viewport is covered by map — never let it go fully off
    const minX = Math.min(0, vw - mw);
    const maxX = 0;
    const minY = Math.min(0, vh - mh);
    const maxY = 0;
    return {
      x: Math.max(minX, Math.min(maxX, p.x)),
      y: Math.max(minY, Math.min(maxY, p.y)),
    };
  }

  // Zoom around a fixed anchor point (viewport-local px) — keeps the world point under the anchor stable.
  function zoomAround(newZoom: number, ax?: number, ay?: number) {
    const el = viewportRef.current;
    if (!el) return;
    const anchorX = ax ?? el.clientWidth / 2;
    const anchorY = ay ?? el.clientHeight / 2;
    const clamped = Math.max(0.35, Math.min(2.2, newZoom));
    setPan((prev) => {
      const worldX = (anchorX - prev.x) / zoom;
      const worldY = (anchorY - prev.y) / zoom;
      const nx = anchorX - worldX * clamped;
      const ny = anchorY - worldY * clamped;
      return clampPan({ x: nx, y: ny }, clamped);
    });
    setZoom(clamped);
  }

  function onPointerDown(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y, moved: false };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.abs(dx) + Math.abs(dy) > 5) d.moved = true;
    setPan(clampPan({ x: d.panX + dx, y: d.panY + dy }, zoom));
  }
  function onPointerUp() { dragRef.current = null; }
  function onWheel(e: React.WheelEvent) {
    const rect = viewportRef.current?.getBoundingClientRect();
    const ax = rect ? e.clientX - rect.left : undefined;
    const ay = rect ? e.clientY - rect.top : undefined;
    zoomAround(zoom * (e.deltaY > 0 ? 0.94 : 1.06), ax, ay);
  }
  function onTouchStart(e: React.TouchEvent) {
    if (e.touches.length === 2) {
      const rect = viewportRef.current?.getBoundingClientRect();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const cx = rect ? (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left : 0;
      const cy = rect ? (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top : 0;
      pinchRef.current = { dist: Math.hypot(dx, dy), zoom, cx, cy };
      dragRef.current = null;
    }
  }
  function onTouchMove(e: React.TouchEvent) {
    if (e.touches.length === 2 && pinchRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const scale = Math.hypot(dx, dy) / pinchRef.current.dist;
      // dampen pinch sensitivity
      const target = pinchRef.current.zoom * (1 + (scale - 1) * 0.7);
      zoomAround(target, pinchRef.current.cx, pinchRef.current.cy);
    }
  }
  function onTouchEnd() { pinchRef.current = null; }

  const centerOnMe = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const z = 1.8;
    const cx = (me.x / WORLD) * MAP_W;
    const cy = (me.y / WORLD) * MAP_H;
    setZoom(z);
    setPan(clampPan({ x: el.clientWidth / 2 - cx * z, y: el.clientHeight / 2 - cy * z }, z));
    setSelected(me);
    setAttackPanel(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  function launchAttack(target: Entity, chosen: { soldiers: number; archers: number; cavalry: number }) {
    const total = chosen.soldiers + chosen.archers + chosen.cavalry;
    if (total <= 0) return;
    // deduct troops from city immediately (they're marching)
    update((s) => ({
      ...s,
      army: {
        soldiers: Math.max(0, s.army.soldiers - chosen.soldiers),
        archers: Math.max(0, s.army.archers - chosen.archers),
        cavalry: Math.max(0, s.army.cavalry - chosen.cavalry),
      },
    }));
    const dist = Math.hypot(target.x - me.x, target.y - me.y);
    const duration = Math.max(3000, dist * 12); // ms per leg
    const now = Date.now();
    const march: March = {
      id: `m-${now}`,
      target,
      troops: chosen,
      phase: "out",
      startedAt: now,
      duration,
      outSince: now,
      fightSince: 0,
      backSince: 0,
    };
    setMarches((ms) => [...ms, march]);
    setAttackPanel(null);
    setSelected(null);
    // phase transitions
    setTimeout(() => {
      setMarches((ms) => ms.map((m) => (m.id === march.id ? { ...m, phase: "fight", fightSince: Date.now() } : m)));
    }, duration);
    setTimeout(() => {
      // resolve battle
      const enemyPower = target.power;
      const myPower = computePower(chosen);
      const victory = myPower >= enemyPower * 0.75;
      const ratio = victory ? Math.min(0.35, enemyPower / (myPower * 3)) : Math.min(0.9, enemyPower / (myPower * 1.1));
      const kill = (n: number) => Math.floor(n * ratio * (victory ? 0.5 : 1));
      const wound = (n: number) => Math.floor(n * ratio * 0.4);
      const killed = { soldiers: kill(chosen.soldiers), archers: kill(chosen.archers), cavalry: kill(chosen.cavalry) };
      const wounded = { soldiers: wound(chosen.soldiers), archers: wound(chosen.archers), cavalry: wound(chosen.cavalry) };
      const survivors = {
        soldiers: chosen.soldiers - killed.soldiers,
        archers: chosen.archers - killed.archers,
        cavalry: chosen.cavalry - killed.cavalry,
      };
      const lootBase = victory ? enemyPower * 0.9 : 0;
      const loot = {
        food: Math.floor(lootBase * 2),
        wood: Math.floor(lootBase * 1.3),
        gold: Math.floor(lootBase * 1.6),
        iron: Math.floor(lootBase * 0.9),
      };
      setMarches((ms) => ms.map((m) => (m.id === march.id ? { ...m, phase: "back", backSince: Date.now() } : m)));
      // stash report on the march
      (march as any)._report = { target, victory, killed, wounded, survivors, loot } as Report;
    }, duration + 1800);
    setTimeout(() => {
      const rep = (march as any)._report as Report;
      // troops return: add survivors back
      update((s) => ({
        ...s,
        army: {
          soldiers: s.army.soldiers + rep.survivors.soldiers,
          archers: s.army.archers + rep.survivors.archers,
          cavalry: s.army.cavalry + rep.survivors.cavalry,
        },
        resources: {
          food: s.resources.food + rep.loot.food,
          wood: s.resources.wood + rep.loot.wood,
          gold: s.resources.gold + rep.loot.gold,
          iron: s.resources.iron + rep.loot.iron,
        },
        wins: rep.victory ? s.wins + 1 : s.wins,
      }));
      setMarches((ms) => ms.filter((m) => m.id !== march.id));
      setReport(rep);
    }, duration * 2 + 1800);
  }

  if (!hydrated) return <div className="min-h-screen bg-background" />;

  const filtered = entities.filter((e) => {
    if (filter === "resource") return e.kind === "resource" || (e.kind === "castle" && (e as any).you);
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
        style={{ top: 56, bottom: 64, touchAction: "none" }}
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
          }}
        >
          {/* SVG desert map */}
          <div className="absolute inset-0 pointer-events-none">
            <WorldMapSVG width={MAP_W} height={MAP_H} />
          </div>
          {/* soft vignette to blend edges */}
          <div className="absolute inset-0 pointer-events-none" style={{
            background: "radial-gradient(ellipse at center, transparent 55%, rgba(20,10,0,.45) 100%)",
          }} />


          {filtered.map((e) => {
            const left = (e.x / WORLD) * MAP_W;
            const top = (e.y / WORLD) * MAP_H;
            if (e.kind === "monster") {
              const size = 110 * e.scale;
              const isSerpent = e.sprite === mSerpent;
              const animCls = isSerpent ? "animate-slither" : "animate-prowl";
              // stagger animation start per monster so they don't move in sync
              const delay = ((parseInt(e.id.replace(/\D/g, "")) || 0) % 17) * 0.13;
              return (
                <button
                  key={e.id}
                  onClick={(ev) => { ev.stopPropagation(); if (!dragRef.current?.moved) setSelected(e); }}
                  className="absolute flex flex-col items-center animate-hover-drift"
                  style={{ left, top, transform: "translate(-50%,-90%)", width: size, animationDelay: `${delay}s` }}
                >
                  {/* aura pulse */}
                  <div
                    className="absolute rounded-full pointer-events-none"
                    style={{
                      width: size * 0.9,
                      height: size * 0.28,
                      bottom: 18,
                      background: isSerpent
                        ? "radial-gradient(ellipse, rgba(140,255,180,.35), transparent 70%)"
                        : "radial-gradient(ellipse, rgba(255,120,60,.35), transparent 70%)",
                      filter: "blur(4px)",
                      animation: `breathe 2.6s ease-in-out infinite`,
                      animationDelay: `${delay}s`,
                    }}
                  />
                  {/* ground shadow */}
                  <div
                    className="absolute rounded-full bg-black/50 blur-md pointer-events-none"
                    style={{ width: size * 0.55, height: 10, bottom: 10 }}
                  />
                  <img
                    src={e.sprite}
                    alt=""
                    draggable={false}
                    className={animCls}
                    style={{
                      width: size,
                      height: size,
                      filter: "drop-shadow(0 6px 4px rgba(0,0,0,.55))",
                      transformOrigin: "50% 90%",
                      animationDelay: `${delay}s`,
                    }}
                  />
                  <div className="-mt-3 flex items-center gap-1 relative z-10">
                    <span className="w-5 h-5 rounded-full bg-black/85 border border-[var(--color-gold)] text-[10px] font-bold flex items-center justify-center text-parchment">{e.level}</span>
                    <span className="text-[10px] bg-black/70 text-parchment px-1.5 rounded whitespace-nowrap">{e.name}</span>
                  </div>
                </button>
              );
            }
            if (e.kind === "castle") {
              const size = 90 + Math.min(e.level, 25) * 4;
              return (
                <button
                  key={e.id}
                  onClick={(ev) => { ev.stopPropagation(); if (!dragRef.current?.moved) setSelected(e); }}
                  className="absolute flex flex-col items-center"
                  style={{ left, top, transform: "translate(-50%,-100%)" }}
                >
                  <img src={mCastle} alt="" draggable={false} style={{ width: size, height: size, filter: (e as any).you ? "drop-shadow(0 0 16px rgba(255,215,0,.9))" : "drop-shadow(0 4px 6px rgba(0,0,0,.5))" }} />
                  <div className={`-mt-2 px-2 py-0.5 rounded text-[10px] font-bold border ${(e as any).you ? "bg-[var(--color-gold)] text-black border-black" : "bg-black/80 text-parchment border-[var(--color-gold)]/60"}`}>
                    {e.name} · م.{e.level}
                  </div>
                  <div className="text-[9px] text-[var(--color-gold)]/90 mt-0.5">{fmt(e.power)}</div>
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
                <div className="w-10 h-10 rounded bg-black/70 border border-[var(--color-gold)]/70 flex items-center justify-center text-xl">🌾</div>
                <span className="text-[9px] bg-black/70 text-parchment px-1 rounded mt-0.5 whitespace-nowrap">{e.name} {e.amount}</span>
              </button>
            );
          })}

          {/* Marching armies */}
          {marches.map((m) => {
            const now = Date.now();
            let progress = 0;
            let from = { x: me.x, y: me.y };
            let to = { x: m.target.x, y: m.target.y };
            if (m.phase === "out") {
              progress = Math.min(1, (now - m.outSince) / m.duration);
            } else if (m.phase === "fight") {
              progress = 1;
            } else if (m.phase === "back") {
              progress = Math.min(1, (now - m.backSince) / m.duration);
              from = { x: m.target.x, y: m.target.y };
              to = { x: me.x, y: me.y };
            }
            const cx = from.x + (to.x - from.x) * progress;
            const cy = from.y + (to.y - from.y) * progress;
            const px = (cx / WORLD) * MAP_W;
            const py = (cy / WORLD) * MAP_H;
            // dashed path
            const sx = (from.x / WORLD) * MAP_W;
            const sy = (from.y / WORLD) * MAP_H;
            const tx = (to.x / WORLD) * MAP_W;
            const ty = (to.y / WORLD) * MAP_H;
            return (
              <div key={m.id} className="pointer-events-none">
                <svg className="absolute inset-0" style={{ width: MAP_W, height: MAP_H }}>
                  <line x1={sx} y1={sy} x2={tx} y2={ty} stroke="rgba(255,205,84,.6)" strokeWidth={3} strokeDasharray="12 8" />
                </svg>
                <div className="absolute" style={{ left: px, top: py, transform: "translate(-50%,-50%)" }}>
                  {m.phase === "fight" ? (
                    <div className="flex flex-col items-center animate-shake">
                      <div className="text-3xl">⚔️</div>
                      <div className="text-[10px] bg-black/80 text-red-300 px-2 rounded mt-1 border border-red-500/50 font-bold">معركة!</div>
                    </div>
                  ) : (
                    <div className="flex items-end gap-0.5 relative">
                      {m.troops.cavalry > 0 && <img src={horsemanImg} alt="" className="w-9 h-9 animate-gallop" draggable={false} />}
                      {m.troops.soldiers > 0 && <img src={soldierImg} alt="" className="w-8 h-8 animate-march" draggable={false} />}
                      {m.troops.archers > 0 && <img src={archerImg} alt="" className="w-8 h-8 animate-march" draggable={false} />}
                      <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-black/85 text-[9px] px-1.5 rounded whitespace-nowrap text-[var(--color-gold)] font-bold border border-[var(--color-gold)]/60">
                        {m.phase === "back" ? "عائدون" : "زحف"} · {m.troops.soldiers + m.troops.archers + m.troops.cavalry}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Minimap */}
        <div className="absolute top-2 right-2 w-32 h-24 rounded border-2 border-[var(--color-gold)]/70 overflow-hidden shadow-lg bg-black/70">
          <div className="w-full h-full relative bg-gradient-to-br from-[#e8c47a] via-[#d4a45a] to-[#a87a3c]">

            {/* view rect */}
            {viewportRef.current && (
              <div
                className="absolute border border-[var(--color-gold)] bg-[var(--color-gold)]/20"
                style={{
                  left: `${Math.max(0, Math.min(100, (-pan.x / (MAP_W * zoom)) * 100))}%`,
                  top: `${Math.max(0, Math.min(100, (-pan.y / (MAP_H * zoom)) * 100))}%`,
                  width: `${Math.min(100, (viewportRef.current.clientWidth / (MAP_W * zoom)) * 100)}%`,
                  height: `${Math.min(100, (viewportRef.current.clientHeight / (MAP_H * zoom)) * 100)}%`,
                }}
              />
            )}
            <div className="absolute w-1.5 h-1.5 bg-yellow-300 rounded-full" style={{ left: `${(me.x / WORLD) * 100}%`, top: `${(me.y / WORLD) * 100}%` }} />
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
        </div>

        {/* Zoom controls */}
        <div className="absolute bottom-3 right-2 flex flex-col gap-1 z-10">
          <button onClick={() => zoomAround(zoom * 1.15)} className="w-9 h-9 rounded-full bg-black/80 border border-[var(--color-gold)]/70 flex items-center justify-center text-[var(--color-gold)]">
            <Plus className="w-4 h-4" />
          </button>
          <button onClick={() => zoomAround(zoom * 0.87)} className="w-9 h-9 rounded-full bg-black/80 border border-[var(--color-gold)]/70 flex items-center justify-center text-[var(--color-gold)]">
            <Minus className="w-4 h-4" />
          </button>
          <button onClick={centerOnMe} className="w-9 h-9 rounded-full bg-gradient-to-b from-yellow-500 to-orange-800 border-2 border-white flex items-center justify-center text-black text-[10px] font-bold">
            🏰
          </button>
        </div>

        {/* Coordinates */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/80 border border-[var(--color-gold)]/60 rounded-full px-3 py-1 text-[11px] font-bold flex items-center gap-2">
          <span>الحجم: {(zoom * 100).toFixed(0)}%</span>
        </div>

        {/* Castle pointer arrow (like the "448 KM" compass in reference) */}
        <CastlePointer
          me={me}
          pan={pan}
          zoom={zoom}
          viewport={viewportRef.current}
          onClick={centerOnMe}
        />

        {/* Floating chat ticker */}
        <ChatTicker />

        {/* Quick Zina button */}
        <Link
          to="/zina"
          className="absolute top-14 right-2 z-20 flex flex-col items-center bg-black/75 border border-[var(--color-gold)]/70 rounded-lg px-2 py-1 text-[10px] text-[var(--color-gold)] font-bold"
        >
          <span className="text-base leading-none">🎨</span>
          <span>زينة</span>
        </Link>
      </div>

      {/* Selected info card */}
      {selected && !attackPanel && (
        <div className="absolute left-2 right-2 bottom-20 z-30 ornate-frame rounded-lg p-3 flex items-center gap-3 animate-fade-in">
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
            <div className="text-[10px] text-parchment/70">قوة العدو: {fmt(selected.power)}</div>
          </div>
          {(selected.kind === "castle" && (selected as any).you) ? (
            <button onClick={() => setSelected(null)} className="btn-gold btn-gold-hover text-[11px] !py-1 !px-3">إغلاق</button>
          ) : (
            <button onClick={() => setAttackPanel(selected)} className="btn-gold btn-gold-hover text-[11px] !py-1 !px-3">
              مهاجمة
            </button>
          )}
        </div>
      )}

      {/* Attack panel */}
      {attackPanel && (
        <AttackPanel
          target={attackPanel}
          state={state}
          onCancel={() => setAttackPanel(null)}
          onLaunch={(t) => launchAttack(attackPanel, t)}
        />
      )}

      {/* Report */}
      {report && <BattleReport report={report} onClose={() => setReport(null)} />}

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

function AttackPanel({ target, state, onCancel, onLaunch }: { target: Entity; state: GameState; onCancel: () => void; onLaunch: (t: { soldiers: number; archers: number; cavalry: number }) => void }) {
  const [s, setS] = useState(Math.min(state.army.soldiers, 100));
  const [a, setA] = useState(Math.min(state.army.archers, 80));
  const [c, setC] = useState(Math.min(state.army.cavalry, 30));
  const power = computePower({ soldiers: s, archers: a, cavalry: c });
  return (
    <div className="absolute inset-0 z-40 bg-black/70 flex items-end animate-fade-in" onClick={onCancel}>
      <div className="w-full ornate-frame rounded-t-2xl p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="gold-text font-bold text-lg">إرسال حملة — {target.name}</h3>
          <button onClick={onCancel}><X className="w-5 h-5 text-parchment/80" /></button>
        </div>
        <div className="text-[11px] text-parchment/70 mb-3">قوة العدو: {fmt(target.power)} · قوتك: <span className={power >= target.power * 0.75 ? "text-green-400" : "text-red-400"}>{fmt(power)}</span></div>

        <TroopRow icon={soldierImg} label="مشاة" max={state.army.soldiers} value={s} onChange={setS} />
        <TroopRow icon={archerImg} label="رماة" max={state.army.archers} value={a} onChange={setA} />
        <TroopRow icon={horsemanImg} label="فرسان" max={state.army.cavalry} value={c} onChange={setC} />

        <button
          disabled={s + a + c === 0}
          onClick={() => onLaunch({ soldiers: s, archers: a, cavalry: c })}
          className="btn-gold btn-gold-hover w-full mt-3 disabled:opacity-50"
        >
          ⚔️ زحف!
        </button>
      </div>
    </div>
  );
}

function TroopRow({ icon, label, max, value, onChange }: { icon: string; label: string; max: number; value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-2 mb-2 bg-black/40 rounded-lg p-2 border border-[var(--color-gold)]/30">
      <img src={icon} alt="" className="w-8 h-8" />
      <div className="flex-1">
        <div className="flex justify-between text-[11px]"><span className="text-parchment">{label}</span><span className="text-[var(--color-gold)]">{value} / {max}</span></div>
        <input type="range" min={0} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--color-gold)]" />
      </div>
    </div>
  );
}

function BattleReport({ report, onClose }: { report: Report; onClose: () => void }) {
  const totalKilled = report.killed.soldiers + report.killed.archers + report.killed.cavalry;
  const totalWounded = report.wounded.soldiers + report.wounded.archers + report.wounded.cavalry;
  const totalSurv = report.survivors.soldiers + report.survivors.archers + report.survivors.cavalry;
  return (
    <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
      <div className="ornate-frame rounded-xl w-full max-w-sm p-4 animate-scale-in" onClick={(e) => e.stopPropagation()}>
        <div className={`text-center text-3xl font-bold mb-1 ${report.victory ? "text-green-400" : "text-red-400"}`}>
          {report.victory ? "🏆 النصر!" : "💀 الهزيمة"}
        </div>
        <div className="text-center text-[11px] text-parchment/70 mb-3">تقرير المعركة — {report.target.name}</div>

        <div className="space-y-1 text-[12px]">
          <div className="flex justify-between border-b border-[var(--color-gold)]/30 pb-1"><span>الشهداء</span><span className="text-red-400 font-bold">{totalKilled}</span></div>
          <div className="pl-3 text-[10px] text-parchment/70 flex justify-between"><span>مشاة {report.killed.soldiers} · رماة {report.killed.archers} · فرسان {report.killed.cavalry}</span></div>

          <div className="flex justify-between border-b border-[var(--color-gold)]/30 pb-1 pt-2"><span>الجرحى</span><span className="text-yellow-400 font-bold">{totalWounded}</span></div>
          <div className="pl-3 text-[10px] text-parchment/70">مشاة {report.wounded.soldiers} · رماة {report.wounded.archers} · فرسان {report.wounded.cavalry}</div>

          <div className="flex justify-between border-b border-[var(--color-gold)]/30 pb-1 pt-2"><span>الناجون</span><span className="text-green-400 font-bold">{totalSurv}</span></div>
          <div className="pl-3 text-[10px] text-parchment/70">مشاة {report.survivors.soldiers} · رماة {report.survivors.archers} · فرسان {report.survivors.cavalry}</div>

          {report.victory && (
            <>
              <div className="mt-3 gold-text font-bold text-center">الغنائم</div>
              <div className="grid grid-cols-2 gap-1 text-[11px]">
                <div className="resource-chip">🌾 {fmt(report.loot.food)}</div>
                <div className="resource-chip">🪵 {fmt(report.loot.wood)}</div>
                <div className="resource-chip">🪙 {fmt(report.loot.gold)}</div>
                <div className="resource-chip">⛓️ {fmt(report.loot.iron)}</div>
              </div>
            </>
          )}
        </div>

        <button onClick={onClose} className="btn-gold btn-gold-hover w-full mt-4">موافق</button>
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

function CastlePointer({
  me, pan, zoom, viewport, onClick,
}: {
  me: Entity;
  pan: { x: number; y: number };
  zoom: number;
  viewport: HTMLDivElement | null;
  onClick: () => void;
}) {
  if (!viewport) return null;
  const vw = viewport.clientWidth;
  const vh = viewport.clientHeight;
  // castle position in screen coords (within viewport)
  const sx = pan.x + (me.x / WORLD) * MAP_W * zoom;
  const sy = pan.y + (me.y / WORLD) * MAP_H * zoom;

  // viewport center in world units — for KM distance
  const centerWorldX = (-pan.x + vw / 2) / zoom / MAP_W * WORLD;
  const centerWorldY = (-pan.y + vh / 2) / zoom / MAP_H * WORLD;
  const distWorld = Math.hypot(me.x - centerWorldX, me.y - centerWorldY);
  const km = Math.round(distWorld * 0.55); // scale to feel like KM

  const onScreen = sx >= 40 && sx <= vw - 40 && sy >= 40 && sy <= vh - 40;
  if (onScreen) return null;

  // clamp to edge of viewport with padding
  const pad = 64;
  const cx = vw / 2;
  const cy = vh / 2;
  const dx = sx - cx;
  const dy = sy - cy;
  const angle = Math.atan2(dy, dx);
  // find edge intersection
  const halfW = vw / 2 - pad;
  const halfH = vh / 2 - pad;
  const tX = halfW / Math.abs(Math.cos(angle) || 0.0001);
  const tY = halfH / Math.abs(Math.sin(angle) || 0.0001);
  const t = Math.min(tX, tY);
  const ex = cx + Math.cos(angle) * t;
  const ey = cy + Math.sin(angle) * t;
  const rot = (angle * 180) / Math.PI;

  return (
    <button
      onClick={onClick}
      className="absolute z-20 flex flex-col items-center animate-fade-in"
      style={{ left: ex, top: ey, transform: "translate(-50%,-50%)" }}
    >
      <div
        className="w-14 h-14 rounded-full bg-gradient-to-b from-yellow-500 to-orange-900 border-2 border-[var(--color-gold)] shadow-[0_0_18px_rgba(255,200,60,.7)] flex items-center justify-center relative"
      >
        {/* rotating arrow */}
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{ transform: `rotate(${rot}deg)` }}
        >
          <div
            className="w-0 h-0 absolute"
            style={{
              right: -6,
              borderTop: "10px solid transparent",
              borderBottom: "10px solid transparent",
              borderLeft: "14px solid #ffd76a",
              filter: "drop-shadow(0 0 4px rgba(255,200,60,.9))",
            }}
          />
        </div>
        {/* castle icon */}
        <span className="text-2xl leading-none">🏰</span>
      </div>
      <div className="mt-1 px-2 py-0.5 rounded bg-black/85 border border-[var(--color-gold)]/70 text-[10px] font-bold text-[var(--color-gold)] whitespace-nowrap">
        {km} KM
      </div>
    </button>
  );
}

const CHAT_MSGS = [
  { tag: "SVIP10", user: "Wert", txt: "التحالف (Xxx) نتظر(Xxx) قام بتفعيل مكافأة الـ..." },
  { tag: "SVIP8",  user: "Nour", txt: "من عنده تحالف قوي في السيرفر؟" },
  { tag: "VIP6",   user: "سلطان", txt: "هجمنا على قلعة المومياء وكسبنا 200K ذهب 🏆" },
  { tag: "SVIP12", user: "Malek", txt: "بيع كنز نادر — راسلوني على الخاص" },
  { tag: "VIP4",   user: "ريّان", txt: "تجمّع تحالف الفجر الساعة 10 مساءً" },
  { tag: "SVIP9",  user: "Zaid",  txt: "مبروك للفائز بكأس الموسم 🏆🏆" },
];

function ChatTicker() {
  return (
    <div className="absolute bottom-2 left-2 right-2 z-20 h-8 overflow-hidden rounded-full border border-[var(--color-gold)]/50 bg-black/70 flex items-center px-2 text-[11px] pointer-events-none">
      <span className="mr-2 text-lg">💬</span>
      <div className="flex-1 overflow-hidden">
        <div className="whitespace-nowrap animate-[shimmer_45s_linear_infinite] flex gap-8" style={{ animation: "chatScroll 40s linear infinite" }}>
          {[...CHAT_MSGS, ...CHAT_MSGS].map((m, i) => (
            <span key={i} className="inline-flex items-center gap-1">
              <span className="text-amber-300 font-bold">{m.tag}</span>
              <span className="text-[var(--color-gold)]">({m.user})</span>
              <span className="text-parchment/85">{m.txt}</span>
            </span>
          ))}
        </div>
      </div>
      <style>{`@keyframes chatScroll { from { transform: translateX(100%);} to { transform: translateX(-100%);} }`}</style>
    </div>
  );
}

