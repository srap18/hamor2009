import { zinaById } from "@/lib/zina-catalog";

// Pure-SVG castle rendered from the equipped "castle" zina palette.
// Isometric-ish, ornate, no external images.
export function CastleArt({ skinId, size = 220 }: { skinId: string; size?: number }) {
  const z = zinaById(skinId);
  const [primary, dark, glow] = z.palette;
  const uid = `c-${skinId}`;
  return (
    <svg viewBox="0 0 300 240" width={size} height={size * 0.8} aria-label={z.name}>
      <defs>
        <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={primary} stopOpacity="1" />
          <stop offset="100%" stopColor={dark} stopOpacity="1" />
        </linearGradient>
        <linearGradient id={`${uid}-roof`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={glow} />
          <stop offset="100%" stopColor={primary} />
        </linearGradient>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={glow} stopOpacity=".7" />
          <stop offset="100%" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* ambient glow */}
      <ellipse cx="150" cy="210" rx="130" ry="18" fill="rgba(0,0,0,.45)" />
      <circle cx="150" cy="110" r="130" fill={`url(#${uid}-glow)`} opacity=".55" />

      {/* base platform */}
      <polygon points="30,200 150,230 270,200 150,180" fill={dark} stroke={glow} strokeWidth="1.5" />
      <polygon points="30,200 150,230 150,215 30,190" fill="rgba(0,0,0,.35)" />

      {/* left tower */}
      <rect x="55" y="118" width="42" height="76" fill={`url(#${uid}-body)`} stroke={dark} />
      <polygon points="50,120 76,80 102,120" fill={`url(#${uid}-roof)`} stroke={dark} />
      <circle cx="76" cy="72" r="4" fill={glow} />
      {/* right tower */}
      <rect x="203" y="118" width="42" height="76" fill={`url(#${uid}-body)`} stroke={dark} />
      <polygon points="198,120 224,80 250,120" fill={`url(#${uid}-roof)`} stroke={dark} />
      <circle cx="224" cy="72" r="4" fill={glow} />

      {/* main keep */}
      <rect x="105" y="90" width="90" height="105" fill={`url(#${uid}-body)`} stroke={dark} strokeWidth="1.5" />
      {/* dome */}
      <path d="M105 95 Q150 40 195 95 Z" fill={`url(#${uid}-roof)`} stroke={dark} />
      <ellipse cx="150" cy="40" rx="6" ry="10" fill={glow} />
      <circle cx="150" cy="28" r="3.5" fill={glow} />

      {/* arched gate */}
      <path d="M130 195 L130 155 Q150 132 170 155 L170 195 Z" fill={dark} stroke={glow} />
      <line x1="150" y1="155" x2="150" y2="195" stroke={glow} strokeOpacity=".5" />

      {/* battlement crenellations */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={107 + i * 15} y="82" width="9" height="10" fill={primary} stroke={dark} />
      ))}
      {/* side flags */}
      <line x1="76" y1="72" x2="76" y2="60" stroke={dark} />
      <polygon points="76,60 90,64 76,68" fill={glow} />
      <line x1="224" y1="72" x2="224" y2="60" stroke={dark} />
      <polygon points="224,60 238,64 224,68" fill={glow} />

      {/* windows */}
      <rect x="118" y="115" width="10" height="16" rx="3" fill={glow} opacity=".85" />
      <rect x="172" y="115" width="10" height="16" rx="3" fill={glow} opacity=".85" />
      <rect x="145" y="115" width="10" height="16" rx="3" fill={glow} opacity=".85" />
    </svg>
  );
}

export function BannerArt({ skinId, size = 120 }: { skinId: string; size?: number }) {
  const z = zinaById(skinId);
  const [primary, dark, glow] = z.palette;
  return (
    <svg viewBox="0 0 100 140" width={size} height={size * 1.4}>
      <defs>
        <linearGradient id={`b-${skinId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={primary} />
          <stop offset="100%" stopColor={dark} />
        </linearGradient>
      </defs>
      <rect x="10" y="14" width="80" height="4" fill={glow} />
      <path d="M14 20 H86 V110 L50 96 L14 110 Z" fill={`url(#b-${skinId})`} stroke={glow} strokeWidth="1.5" />
      <circle cx="50" cy="55" r="16" fill={glow} opacity=".8" />
      <circle cx="50" cy="55" r="9" fill={dark} />
      <path d="M50 47 L54 55 L50 63 L46 55 Z" fill={glow} />
    </svg>
  );
}

export function FrameArt({ skinId, size = 96 }: { skinId: string; size?: number }) {
  const z = zinaById(skinId);
  const [primary, dark, glow] = z.palette;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size}>
      <defs>
        <linearGradient id={`fg-${skinId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={glow} />
          <stop offset="100%" stopColor={dark} />
        </linearGradient>
      </defs>
      <rect x="10" y="10" width="80" height="80" fill="rgba(0,0,0,.55)" stroke={`url(#fg-${skinId})`} strokeWidth="6" rx="4" />
      <path d="M22 6 L50 2 L78 6 L74 14 L50 10 L26 14 Z" fill={primary} stroke={dark} />
      <circle cx="50" cy="7" r="4" fill={glow} />
      {/* corner filigree */}
      {[[10, 10], [90, 10], [10, 90], [90, 90]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="4" fill={glow} stroke={dark} />
      ))}
    </svg>
  );
}

// A tiny march-effect trail rendered along a straight line — used on the world map.
export function MarchTrail({ skinId, angle = 0, length = 120 }: { skinId: string; angle?: number; length?: number }) {
  const z = zinaById(skinId);
  const [primary, , glow] = z.palette;
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        width: length,
        height: 14,
        transform: `rotate(${angle}deg)`,
        transformOrigin: "0 50%",
        background: `linear-gradient(90deg, transparent 0%, ${primary}88 40%, ${glow} 100%)`,
        filter: "blur(2px)",
        borderRadius: 999,
        opacity: 0.85,
      }}
    />
  );
}
