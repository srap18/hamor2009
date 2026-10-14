// Hardware-based device ID (no stored random id), so clearing storage,
// private mode or switching accounts on the same device gives the same value.
const CACHE_KEY = 'hamour_device_v1';

async function sha256(input: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}
function canvasSignal() {
  try {
    const c = document.createElement('canvas'); c.width = 220; c.height = 50;
    const ctx = c.getContext('2d'); if (!ctx) return 'nc';
    ctx.textBaseline = 'top'; ctx.font = "16px 'Arial'"; ctx.fillStyle = '#f60'; ctx.fillRect(0, 0, 90, 36);
    ctx.fillStyle = '#069'; ctx.fillText('Hamour⚓361😀', 2, 10); ctx.fillStyle = 'rgba(102,204,0,0.7)'; ctx.fillText('Hamour⚓361😀', 4, 17);
    return c.toDataURL().slice(-160);
  } catch { return 'ec'; }
}
function webglSignal() {
  try {
    const gl = document.createElement('canvas').getContext('webgl') as WebGLRenderingContext | null;
    if (!gl) return 'nw';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return [dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR), dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), gl.getParameter(gl.MAX_TEXTURE_SIZE), (gl.getSupportedExtensions() || []).length].join('|');
  } catch { return 'ew'; }
}

export async function getDeviceId(): Promise<string | undefined> {
  if (typeof window === 'undefined' || !crypto?.subtle) return undefined;
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const signals = [
      canvasSignal(), webglSignal(),
      `${screen.width}x${screen.height}x${screen.colorDepth}x${window.devicePixelRatio}`,
      Intl.DateTimeFormat().resolvedOptions().timeZone, nav.language, nav.platform,
      nav.hardwareConcurrency, nav.deviceMemory ?? '', nav.maxTouchPoints,
    ].join('§');
    const id = await sha256(signals);
    try { localStorage.setItem(CACHE_KEY, id); } catch { /* storage blocked */ }
    return id;
  } catch {
    try { return localStorage.getItem(CACHE_KEY) ?? undefined; } catch { return undefined; }
  }
}
