import { useEffect, useRef, useState, useCallback } from "react";
import knightR from "@/assets/knight-right.png";
import knightL from "@/assets/knight-left.png";
import soldierR from "@/assets/soldier-right.png";
import soldierL from "@/assets/soldier-left.png";
import archerR from "@/assets/archer-right.png";
import battleBg from "@/assets/battle-bg.jpg";
import { useGame, fmt } from "@/lib/game-state";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Swords } from "lucide-react";

type UnitKind = "soldier" | "archer" | "cavalry";
type Side = "ally" | "enemy";

type Unit = {
  id: number;
  kind: UnitKind;
  side: Side;
  x: number;       // percent 0..100
  y: number;       // pixels vertical offset within battlefield
  hp: number;
  maxHp: number;
  atk: number;
  reach: number;   // percent — how close to strike
  speed: number;   // percent per tick
  state: "march" | "attack" | "dead";
  cooldown: number;
  attackAnim: number;
};

type Arrow = {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  rot: number;
};

type Damage = {
  id: number;
  x: number;
  y: number;
  value: number;
  crit: boolean;
};

const UNIT_STATS: Record<UnitKind, { hp: number; atk: number; reach: number; speed: number; size: number }> = {
  soldier: { hp: 60, atk: 8, reach: 4, speed: 0.35, size: 64 },
  archer:  { hp: 40, atk: 12, reach: 30, speed: 0.28, size: 62 },
  cavalry: { hp: 100, atk: 14, reach: 5, speed: 0.7, size: 78 },
};

let uid = 1;

function makeUnit(kind: UnitKind, side: Side, x: number, y: number): Unit {
  const s = UNIT_STATS[kind];
  return {
    id: uid++,
    kind, side,
    x, y,
    hp: s.hp, maxHp: s.hp,
    atk: s.atk, reach: s.reach, speed: s.speed,
    state: "march",
    cooldown: 0,
    attackAnim: 0,
  };
}

export function BattleScreen() {
  const { state, update } = useGame();
  const [units, setUnits] = useState<Unit[]>([]);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [damages, setDamages] = useState<Damage[]>([]);
  const [phase, setPhase] = useState<"prep" | "fight" | "win" | "lose">("prep");
  const [selCount, setSelCount] = useState({ soldier: 10, archer: 8, cavalry: 4 });
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number>(0);

  const deployArmy = useCallback(() => {
    const arr: Unit[] = [];
    // Allies (right side, facing left)... wait — we're RTL. Let's say ally starts LEFT going right toward enemy on right.
    // Actually to match Arabic feel let's do ally on right going LEFT. Use side sign accordingly.
    // Simpler: ally at x=15 marching right; enemy at x=85 marching left.
    // spread y widely across battlefield, jitter x slightly
    const laneY = (i: number, count: number) => {
      const H = 260; // total vertical spread px
      const step = count > 1 ? H / (count - 1) : 0;
      return -H / 2 + step * i + (Math.random() - 0.5) * 12;
    };

    for (let i = 0; i < selCount.soldier; i++) {
      arr.push(makeUnit("soldier", "ally", 14 + (i % 2) * 3, laneY(i, selCount.soldier)));
    }
    for (let i = 0; i < selCount.archer; i++) {
      arr.push(makeUnit("archer", "ally", 5 + (i % 2) * 2, laneY(i, selCount.archer)));
    }
    for (let i = 0; i < selCount.cavalry; i++) {
      arr.push(makeUnit("cavalry", "ally", 22 + (i % 2) * 3, laneY(i, selCount.cavalry)));
    }

    // Enemy composition scales with player wins
    const w = state.wins;
    const eSoldier = 8 + w * 2;
    const eArcher = 5 + w;
    const eCav = 3 + Math.floor(w / 2);
    for (let i = 0; i < eSoldier; i++) arr.push(makeUnit("soldier", "enemy", 86 - (i % 2) * 3, laneY(i, eSoldier)));
    for (let i = 0; i < eArcher; i++) arr.push(makeUnit("archer", "enemy", 95 - (i % 2) * 2, laneY(i, eArcher)));
    for (let i = 0; i < eCav; i++) arr.push(makeUnit("cavalry", "enemy", 78 - (i % 2) * 3, laneY(i, eCav)));

    setUnits(arr);
    setArrows([]);
    setDamages([]);
    setPhase("fight");
    // Deduct troop count from state
    update((s) => ({
      ...s,
      army: {
        soldiers: Math.max(0, s.army.soldiers - selCount.soldier),
        archers: Math.max(0, s.army.archers - selCount.archer),
        cavalry: Math.max(0, s.army.cavalry - selCount.cavalry),
      },
    }));
    void n;
  }, [selCount, state.wins, update]);

  // Battle loop
  useEffect(() => {
    if (phase !== "fight") return;
    lastRef.current = performance.now();
    const step = (t: number) => {
      const dt = Math.min(50, t - lastRef.current);
      lastRef.current = t;
      const dtScale = dt / 16; // relative to 60fps

      setUnits((prev) => {
        const next = prev.map((u) => ({ ...u }));
        const newArrows: Arrow[] = [];
        const newDamages: Damage[] = [];

        for (const u of next) {
          if (u.state === "dead") continue;

          // find nearest enemy
          let target: Unit | null = null;
          let bestDist = Infinity;
          for (const e of next) {
            if (e.side === u.side || e.state === "dead") continue;
            const d = Math.abs(e.x - u.x);
            if (d < bestDist) {
              bestDist = d;
              target = e;
            }
          }

          if (!target) continue;

          if (bestDist <= u.reach) {
            u.state = "attack";
            u.cooldown -= dtScale;
            if (u.cooldown <= 0) {
              u.cooldown = u.kind === "archer" ? 55 : u.kind === "cavalry" ? 40 : 45;
              u.attackAnim = 20;
              const crit = Math.random() < 0.15;
              const dmg = Math.floor(u.atk * (crit ? 1.8 : 1) * (0.85 + Math.random() * 0.3));
              target.hp -= dmg;
              newDamages.push({
                id: uid++, x: target.x, y: target.y, value: dmg, crit,
              });
              if (u.kind === "archer") {
                const dxPx = (target.x - u.x) * 6; // rough
                newArrows.push({
                  id: uid++,
                  x: u.x,
                  y: u.y,
                  dx: dxPx,
                  dy: -20,
                  rot: u.side === "ally" ? 0 : 180,
                });
              }
              if (target.hp <= 0) {
                target.state = "dead";
              }
            }
          } else {
            u.state = "march";
            const dir = target.x > u.x ? 1 : -1;
            u.x += dir * u.speed * dtScale;
          }
          if (u.attackAnim > 0) u.attackAnim -= dtScale;
        }

        if (newArrows.length) setArrows((a) => [...a.slice(-30), ...newArrows]);
        if (newDamages.length) setDamages((d) => [...d.slice(-30), ...newDamages]);

        return next;
      });

      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [phase]);

  // Check victory
  useEffect(() => {
    if (phase !== "fight" || units.length === 0) return;
    const aliveAlly = units.some((u) => u.side === "ally" && u.state !== "dead");
    const aliveEnemy = units.some((u) => u.side === "enemy" && u.state !== "dead");
    if (!aliveAlly || !aliveEnemy) {
      const win = aliveAlly && !aliveEnemy;
      setPhase(win ? "win" : "lose");
      if (win) {
        update((s) => ({
          ...s,
          wins: s.wins + 1,
          power: s.power + 500,
          resources: {
            ...s.resources,
            gold: s.resources.gold + 800,
            food: s.resources.food + 400,
            wood: s.resources.wood + 300,
            iron: s.resources.iron + 200,
          },
        }));
      }
    }
  }, [units, phase, update]);

  // clean old arrows
  useEffect(() => {
    if (arrows.length === 0) return;
    const id = setTimeout(() => setArrows((a) => a.slice(-20)), 700);
    return () => clearTimeout(id);
  }, [arrows]);
  useEffect(() => {
    if (damages.length === 0) return;
    const id = setTimeout(() => setDamages((a) => a.slice(-15)), 1100);
    return () => clearTimeout(id);
  }, [damages]);

  const allyAlive = units.filter((u) => u.side === "ally" && u.state !== "dead").length;
  const enemyAlive = units.filter((u) => u.side === "enemy" && u.state !== "dead").length;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="relative bg-gradient-to-b from-black/90 to-black/60 border-b-2 border-[var(--color-gold)]/50 px-3 py-2 flex items-center gap-2">
        <Link to="/" className="btn-gold btn-gold-hover !py-1 !px-2 flex items-center text-xs">
          <ChevronRight className="w-4 h-4" />
          العودة
        </Link>
        <h1 className="gold-text text-xl font-bold flex-1 text-center">ساحة المعركة</h1>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-emerald-400 font-bold">حلفاء: {allyAlive}</span>
          <span className="text-red-400 font-bold">أعداء: {enemyAlive}</span>
        </div>
      </div>

      {/* Battlefield */}
      <div className="relative flex-1 overflow-hidden" style={{ minHeight: 460 }}>
        <img src={battleBg} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.35) 100%)" }} />

        {/* Ground guide line */}
        <div className="absolute left-0 right-0 top-1/2 h-[2px] bg-[var(--color-gold)]/10" />

        {/* Units */}
        {units.map((u) => (
          <UnitSprite key={u.id} u={u} />
        ))}

        {/* Arrows */}
        {arrows.map((a) => (
          <div
            key={a.id}
            className="absolute pointer-events-none"
            style={{
              left: `${a.x}%`,
              top: `calc(50% + ${a.y}px)`,
              animation: "arrowFly 0.6s linear forwards",
              ["--dx" as string]: `${a.dx}px`,
              ["--dy" as string]: `${a.dy}px`,
              ["--rot" as string]: `${a.rot}deg`,
            } as React.CSSProperties}
          >
            <div className="w-8 h-[3px] bg-gradient-to-r from-yellow-300 to-amber-700 rounded-full shadow-[0_0_6px_rgba(255,200,50,0.9)]" />
          </div>
        ))}

        {/* Damage numbers */}
        {damages.map((d) => (
          <div
            key={d.id}
            className="absolute pointer-events-none font-black text-lg animate-float-up"
            style={{
              left: `${d.x}%`,
              top: `calc(50% + ${d.y}px - 30px)`,
              color: d.crit ? "#fde047" : "#fca5a5",
              textShadow: "0 2px 0 #000, 0 0 8px rgba(0,0,0,0.9)",
              transform: "translateX(-50%)",
            }}
          >
            -{d.value}{d.crit && "!"}
          </div>
        ))}

        {/* Prep overlay */}
        {phase === "prep" && (
          <PrepPanel
            sel={selCount}
            setSel={setSelCount}
            army={state.army}
            onStart={deployArmy}
          />
        )}

        {(phase === "win" || phase === "lose") && (
          <ResultPanel
            phase={phase}
            onAgain={() => setPhase("prep")}
          />
        )}
      </div>
    </div>
  );
}

function UnitSprite({ u }: { u: Unit }) {
  const s = UNIT_STATS[u.kind];
  const facingRight = u.side === "ally";
  let img: string;
  if (u.kind === "cavalry") img = facingRight ? knightR : knightL;
  else if (u.kind === "archer") img = facingRight ? archerR : archerR; // mirrored via CSS
  else img = facingRight ? soldierR : soldierL;

  const isAttacking = u.attackAnim > 0;
  const isDead = u.state === "dead";
  const marching = u.state === "march";

  const animClass = isDead
    ? ""
    : isAttacking
    ? "animate-slash"
    : marching
    ? u.kind === "cavalry"
      ? "animate-gallop"
      : "animate-march"
    : "";

  const mirror = !facingRight && u.kind === "archer";

  return (
    <div
      className="absolute pointer-events-none"
      style={{
        left: `${u.x}%`,
        top: `calc(50% + ${u.y}px)`,
        width: s.size,
        height: s.size,
        transform: "translate(-50%, -50%)",
        opacity: isDead ? 0.35 : 1,
        transition: "opacity 0.5s",
        zIndex: Math.floor(100 + u.y),
      }}
    >
      {/* HP bar */}
      {!isDead && (
        <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-1 bg-black/70 rounded-full overflow-hidden border border-black/80">
          <div
            className={`h-full ${u.side === "ally" ? "bg-emerald-400" : "bg-red-500"}`}
            style={{ width: `${Math.max(0, (u.hp / u.maxHp) * 100)}%` }}
          />
        </div>
      )}
      {/* shadow */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-10 h-2 bg-black/50 rounded-full blur-sm" />
      <img
        src={img}
        alt=""
        draggable={false}
        className={`w-full h-full object-contain drop-shadow-[0_3px_4px_rgba(0,0,0,0.7)] ${animClass}`}
        style={{
          transform: `${mirror ? "scaleX(-1) " : ""}${isDead ? "rotate(90deg)" : ""}`,
          transition: isDead ? "transform 0.5s" : undefined,
          filter: u.side === "enemy" ? "hue-rotate(-15deg) saturate(1.1)" : undefined,
        }}
      />
    </div>
  );
}

function PrepPanel({
  sel, setSel, army, onStart,
}: {
  sel: { soldier: number; archer: number; cavalry: number };
  setSel: (v: { soldier: number; archer: number; cavalry: number }) => void;
  army: { soldiers: number; archers: number; cavalry: number };
  onStart: () => void;
}) {
  const rows = [
    { key: "soldier" as const, name: "مشاة", img: soldierR, have: army.soldiers },
    { key: "archer" as const, name: "رماة", img: archerR, have: army.archers },
    { key: "cavalry" as const, name: "فرسان", img: knightR, have: army.cavalry },
  ];

  return (
    <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-40">
      <div className="ornate-frame rounded-xl p-4 w-full max-w-md">
        <h3 className="gold-text text-2xl font-bold text-center mb-1">جهّز جيشك</h3>
        <p className="text-xs text-muted-foreground text-center mb-3">اختر عدد كل وحدة، ثم انطلق للمعركة</p>
        <div className="space-y-2">
          {rows.map((r) => {
            const v = sel[r.key];
            const max = Math.max(1, r.have);
            return (
              <div key={r.key} className="flex items-center gap-2 p-2 rounded bg-black/40 border border-[var(--color-gold)]/30">
                <img src={r.img} alt={r.name} className="w-10 h-10 object-contain" />
                <div className="flex-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-parchment font-bold">{r.name}</span>
                    <span className="text-muted-foreground">{v} / {fmt(r.have)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.min(20, r.have)}
                    value={v}
                    onChange={(e) => setSel({ ...sel, [r.key]: Number(e.target.value) })}
                    className="w-full accent-[var(--color-gold)]"
                    disabled={r.have === 0}
                  />
                  <div className="sr-only">{max}</div>
                </div>
              </div>
            );
          })}
        </div>
        <button
          onClick={onStart}
          disabled={sel.soldier + sel.archer + sel.cavalry === 0}
          className="btn-gold btn-gold-hover w-full mt-3 flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Swords className="w-4 h-4" />
          الهجوم!
        </button>
      </div>
    </div>
  );
}

function ResultPanel({ phase, onAgain }: { phase: "win" | "lose"; onAgain: () => void }) {
  return (
    <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-40">
      <div className="ornate-frame rounded-xl p-6 text-center animate-scale-in max-w-sm">
        <div className="text-6xl mb-2">{phase === "win" ? "🏆" : "💀"}</div>
        <h2 className="gold-text text-3xl font-bold mb-1">{phase === "win" ? "نصر عظيم!" : "هزيمة"}</h2>
        <p className="text-parchment text-sm mb-4">
          {phase === "win" ? "غنمت 800 ذهب و400 طعام" : "الجيش انكسر... جهّز قوات جديدة"}
        </p>
        <div className="flex gap-2 justify-center">
          <button onClick={onAgain} className="btn-gold btn-gold-hover">معركة أخرى</button>
          <Link to="/" className="btn-gold btn-gold-hover">للمدينة</Link>
        </div>
      </div>
    </div>
  );
}
