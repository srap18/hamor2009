// Pure-SVG desert world map — no external image, always renders.
// Rendered as one big SVG scaled by the parent transform.
export function WorldMapSVG({ width, height }: { width: number; height: number }) {
  // A dense procedural desert: sand base, dunes, oases, rocks, roads, rivers.
  // Everything positioned inside a 2000x2000 logical coordinate space, then
  // stretched via preserveAspectRatio="none" to the requested pixel size.
  const rand = mulberry32(20260713);
  const dunes = Array.from({ length: 60 }, () => ({
    x: rand() * 2000,
    y: rand() * 2000,
    rx: 80 + rand() * 180,
    ry: 30 + rand() * 60,
    rot: rand() * 360,
    o: 0.10 + rand() * 0.18,
  }));
  const oases = Array.from({ length: 14 }, () => ({
    x: 120 + rand() * 1760,
    y: 120 + rand() * 1760,
    r: 30 + rand() * 55,
  }));
  const rocks = Array.from({ length: 90 }, () => ({
    x: rand() * 2000,
    y: rand() * 2000,
    r: 6 + rand() * 14,
  }));
  const bushes = Array.from({ length: 160 }, () => ({
    x: rand() * 2000,
    y: rand() * 2000,
    r: 3 + rand() * 6,
  }));
  return (
    <svg
      viewBox="0 0 2000 2000"
      preserveAspectRatio="none"
      width={width}
      height={height}
      style={{ display: "block" }}
    >
      <defs>
        <linearGradient id="wm-sand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e8c47a" />
          <stop offset="55%" stopColor="#d4a45a" />
          <stop offset="100%" stopColor="#a87a3c" />
        </linearGradient>
        <radialGradient id="wm-oasis" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#2d7a4a" />
          <stop offset="65%" stopColor="#1c5030" />
          <stop offset="100%" stopColor="#1c5030" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="wm-river" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3aa8d8" />
          <stop offset="100%" stopColor="#1b5f80" />
        </linearGradient>
        <pattern id="wm-noise" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill="transparent" />
          <circle cx="10" cy="14" r="1.2" fill="#7a4f1e" opacity=".35" />
          <circle cx="28" cy="8" r="0.9" fill="#7a4f1e" opacity=".28" />
          <circle cx="34" cy="30" r="1.3" fill="#7a4f1e" opacity=".32" />
          <circle cx="6" cy="32" r="0.8" fill="#7a4f1e" opacity=".26" />
        </pattern>
      </defs>

      {/* base sand */}
      <rect width="2000" height="2000" fill="url(#wm-sand)" />
      <rect width="2000" height="2000" fill="url(#wm-noise)" />

      {/* dunes — soft elliptical highlights */}
      {dunes.map((d, i) => (
        <ellipse
          key={"d" + i}
          cx={d.x}
          cy={d.y}
          rx={d.rx}
          ry={d.ry}
          transform={`rotate(${d.rot} ${d.x} ${d.y})`}
          fill="#f2d59a"
          opacity={d.o}
        />
      ))}
      {dunes.map((d, i) => (
        <ellipse
          key={"ds" + i}
          cx={d.x + 6}
          cy={d.y + 8}
          rx={d.rx * 0.95}
          ry={d.ry * 0.9}
          transform={`rotate(${d.rot} ${d.x} ${d.y})`}
          fill="#8a5a24"
          opacity={d.o * 0.55}
        />
      ))}

      {/* winding river */}
      <path
        d="M -20 620 C 260 700, 420 500, 700 640 S 1200 820, 1420 700 S 1900 560, 2100 640"
        stroke="url(#wm-river)"
        strokeWidth="28"
        fill="none"
        opacity="0.85"
      />
      <path
        d="M -20 620 C 260 700, 420 500, 700 640 S 1200 820, 1420 700 S 1900 560, 2100 640"
        stroke="#8ad1ef"
        strokeWidth="6"
        fill="none"
        opacity="0.55"
      />

      {/* roads / caravan paths */}
      <path d="M 100 200 Q 900 400 1900 260" stroke="#7a4f1e" strokeWidth="4" fill="none" strokeDasharray="14 10" opacity=".5" />
      <path d="M 200 1800 Q 1000 1500 1850 1750" stroke="#7a4f1e" strokeWidth="4" fill="none" strokeDasharray="14 10" opacity=".5" />
      <path d="M 300 100 Q 600 1000 400 1900" stroke="#7a4f1e" strokeWidth="3" fill="none" strokeDasharray="10 8" opacity=".45" />
      <path d="M 1600 60 Q 1400 1000 1700 1950" stroke="#7a4f1e" strokeWidth="3" fill="none" strokeDasharray="10 8" opacity=".45" />

      {/* mountain range */}
      <g opacity="0.9">
        <polygon points="80,1450 180,1230 240,1360 340,1180 430,1400 500,1300 560,1440" fill="#8b6b3e" stroke="#4a3316" strokeWidth="2" />
        <polygon points="1400,300 1500,120 1560,260 1660,90 1760,300 1830,180 1900,320" fill="#8b6b3e" stroke="#4a3316" strokeWidth="2" />
        <polygon points="1200,1600 1290,1420 1370,1580 1470,1400 1560,1620" fill="#8b6b3e" stroke="#4a3316" strokeWidth="2" />
      </g>

      {/* oases */}
      {oases.map((o, i) => (
        <g key={"o" + i}>
          <circle cx={o.x} cy={o.y} r={o.r} fill="url(#wm-oasis)" />
          <circle cx={o.x} cy={o.y} r={o.r * 0.35} fill="#2b90c8" opacity=".8" />
          {/* palm tufts */}
          <circle cx={o.x - o.r * 0.4} cy={o.y - o.r * 0.55} r="6" fill="#2f7a3d" />
          <circle cx={o.x + o.r * 0.35} cy={o.y - o.r * 0.4} r="7" fill="#2f7a3d" />
          <circle cx={o.x + o.r * 0.1} cy={o.y + o.r * 0.55} r="5" fill="#2f7a3d" />
        </g>
      ))}

      {/* rocks */}
      {rocks.map((r, i) => (
        <ellipse key={"r" + i} cx={r.x} cy={r.y} rx={r.r} ry={r.r * 0.6} fill="#6a4a20" opacity=".75" />
      ))}
      {/* bushes */}
      {bushes.map((b, i) => (
        <circle key={"b" + i} cx={b.x} cy={b.y} r={b.r} fill="#3f5a24" opacity=".55" />
      ))}

      {/* corner vignette */}
      <radialGradient id="wm-vign" cx="50%" cy="50%" r="70%">
        <stop offset="55%" stopColor="#000" stopOpacity="0" />
        <stop offset="100%" stopColor="#2b1a08" stopOpacity=".55" />
      </radialGradient>
      <rect width="2000" height="2000" fill="url(#wm-vign)" />
    </svg>
  );
}

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return function () {
    t = (t + 0x6D2B79F5) >>> 0;
    let r = t;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
