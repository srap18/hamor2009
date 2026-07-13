// Catalog of decorative skins ("زينة") for the castle, banner, march effect, and picture frame.
// Everything is described so a React SVG component can render it — no external images.

export type ZinaTab = "castle" | "banner" | "march" | "frame";

export type ZinaItem = {
  id: string;
  tab: ZinaTab;
  name: string;
  rarity: "event" | "limited" | "premium" | "default";
  cost: number; // gold, 0 = free/default
  bonus: string[]; // display-only bonus lines
  // visual identity: two-color palette used by the SVG renderers
  palette: [string, string, string]; // primary, accent, glow
};

const P = (a: string, b: string, c: string): [string, string, string] => [a, b, c];

export const ZINA: ZinaItem[] = [
  // ============ CASTLE SKINS ============
  { id: "default",         tab: "castle", name: "القلعة الأصلية",         rarity: "default", cost: 0,    bonus: ["حجم مسيرة القوات: +0"], palette: P("#c99a4e", "#7a4f1e", "#f8d67a") },
  { id: "worldcup2026",    tab: "castle", name: "زينة قلعة كأس العالم 2026", rarity: "event",   cost: 4500, bonus: ["حجم مسيرة القوات: +1500", "نقاط صحة الجنود: +3%", "هجوم الجنود: +3%"], palette: P("#2fa9e0", "#0b3966", "#ffd76a") },
  { id: "adha2022",        tab: "castle", name: "زينة عيد الأضحى 2022",     rarity: "limited", cost: 3200, bonus: ["حجم مسيرة القوات: +1500", "نقاط صحة الجنود: +3%", "هجوم الجنود: +3%"], palette: P("#c4a24b", "#5a3410", "#ffe089") },
  { id: "phoenix",         tab: "castle", name: "قلعة العنقاء الذهبية",     rarity: "premium", cost: 2800, bonus: ["حجم مسيرة القوات: +1200", "قوة الفرسان: +5%"], palette: P("#e07a2f", "#5c1b0a", "#ffb64a") },
  { id: "iceking",         tab: "castle", name: "قلعة الجليد الملكي",       rarity: "premium", cost: 2600, bonus: ["حجم المسيرة: +1000", "دفاع: +4%"], palette: P("#a7d8f2", "#274a6c", "#e8f7ff") },
  { id: "amethyst",        tab: "castle", name: "قلعة الجمشت",             rarity: "premium", cost: 2400, bonus: ["حجم المسيرة: +1000", "هيبة: +5%"], palette: P("#a17bd9", "#3a1b6b", "#e6c8ff") },
  { id: "emerald",         tab: "castle", name: "قلعة الزمرد",              rarity: "premium", cost: 2400, bonus: ["حجم المسيرة: +900", "إنتاج: +4%"], palette: P("#4fbf87", "#0f4b34", "#c8f0d8") },
  { id: "obsidian",        tab: "castle", name: "قلعة السَواد",              rarity: "premium", cost: 2200, bonus: ["حجم المسيرة: +900", "دفاع: +3%"], palette: P("#3a3a3f", "#0a0a0e", "#8f8fa8") },
  { id: "sunset",          tab: "castle", name: "قلعة الغروب",              rarity: "premium", cost: 2000, bonus: ["حجم المسيرة: +800"], palette: P("#f2a24e", "#762a10", "#ffd66a") },
  { id: "coral",           tab: "castle", name: "قلعة المرجان",             rarity: "premium", cost: 2000, bonus: ["حجم المسيرة: +800"], palette: P("#ea7566", "#651e1c", "#ffb8ac") },
  { id: "silverdome",      tab: "castle", name: "قلعة القبة الفضية",        rarity: "premium", cost: 2200, bonus: ["حجم المسيرة: +900"], palette: P("#c7cad2", "#3c4048", "#f3f5fa") },
  { id: "sandstorm",       tab: "castle", name: "قلعة العاصفة الرملية",     rarity: "premium", cost: 2000, bonus: ["حجم المسيرة: +800"], palette: P("#d4b26a", "#5a3d14", "#ffe6a0") },
  { id: "midnight",        tab: "castle", name: "قلعة الليل الأزرق",        rarity: "premium", cost: 2200, bonus: ["حجم المسيرة: +900"], palette: P("#5a7dbd", "#0e1e3f", "#b0c8f5") },

  // ============ BANNER ============
  { id: "banner_default",  tab: "banner", name: "لافتة الأصل",              rarity: "default", cost: 0,    bonus: ["—"], palette: P("#2a9d7f", "#0e3a2f", "#ffd76a") },
  { id: "banner_gold",     tab: "banner", name: "لافتة الذهب الملكي",       rarity: "premium", cost: 1400, bonus: ["هيبة: +2%"], palette: P("#e9c15e", "#5a3b12", "#fff2b8") },
  { id: "banner_black",    tab: "banner", name: "لافتة العقاب الأسود",       rarity: "premium", cost: 1600, bonus: ["ترهيب: +3%"], palette: P("#2c2c2c", "#080808", "#c88a1a") },
  { id: "banner_ruby",     tab: "banner", name: "لافتة الياقوت",             rarity: "limited", cost: 1800, bonus: ["هيبة: +3%"], palette: P("#c93b3b", "#3a0808", "#ffb0a0") },
  { id: "banner_ivory",    tab: "banner", name: "لافتة العاج",              rarity: "premium", cost: 1500, bonus: ["نقاء: +2%"], palette: P("#e8dcb8", "#5a4a20", "#fff8dc") },
  { id: "banner_teal",     tab: "banner", name: "لافتة الفيروز",             rarity: "premium", cost: 1500, bonus: ["حظ: +2%"], palette: P("#2fbfae", "#0e3f3a", "#a8f0e0") },

  // ============ MARCH EFFECT ============
  { id: "march_default",   tab: "march",  name: "بدون تأثير",              rarity: "default", cost: 0,    bonus: ["—"], palette: P("#a58048", "#4a2a10", "#ffd76a") },
  { id: "march_lantern",   tab: "march",  name: "مسيرة عربة الفوانيس",     rarity: "event",   cost: 3600, bonus: ["حجم مسيرة القوات: +1000", "نقاط صحة الجنود: +2%", "هجوم الجنود: +2%"], palette: P("#c26eff", "#2a0a52", "#ffd76a") },
  { id: "march_snowflake", tab: "march",  name: "مسيرة ندفة الثلج",         rarity: "limited", cost: 2400, bonus: ["سرعة المسيرة: +2%"], palette: P("#a7d8f2", "#274a6c", "#e8f7ff") },
  { id: "march_flame",     tab: "march",  name: "مسيرة اللهب",              rarity: "premium", cost: 2200, bonus: ["ترهيب: +3%"], palette: P("#ff7a2a", "#5a1408", "#ffd05a") },
  { id: "march_leaves",    tab: "march",  name: "مسيرة الأوراق",            rarity: "premium", cost: 2000, bonus: ["حظ: +2%"], palette: P("#69c46a", "#144a1a", "#c8f0a0") },
  { id: "march_petals",    tab: "march",  name: "مسيرة البتلات",            rarity: "premium", cost: 2000, bonus: ["هيبة: +2%"], palette: P("#ff8fb8", "#5a0e2a", "#ffd0dc") },
  { id: "march_thunder",   tab: "march",  name: "مسيرة الرعد",              rarity: "premium", cost: 2400, bonus: ["ترهيب: +4%"], palette: P("#f2e04a", "#2a2812", "#ffffff") },
  { id: "march_shadow",    tab: "march",  name: "مسيرة الظلال",             rarity: "premium", cost: 2200, bonus: ["إخفاء: +3%"], palette: P("#4a4a5a", "#0a0a12", "#8f8fa8") },
  { id: "march_royal",     tab: "march",  name: "مسيرة السلطان",            rarity: "limited", cost: 2600, bonus: ["هيبة: +5%"], palette: P("#e9c15e", "#5a3b12", "#fff2b8") },

  // ============ PICTURE FRAME ============
  { id: "frame_default",   tab: "frame",  name: "إطار عادي",               rarity: "default", cost: 0,    bonus: ["—"], palette: P("#a58048", "#4a2a10", "#ffd76a") },
  { id: "frame_crescent",  tab: "frame",  name: "إطار الهلال الذهبي",       rarity: "event",   cost: 1800, bonus: ["هيبة: +2%"], palette: P("#e9c15e", "#5a3b12", "#fff2b8") },
  { id: "frame_wing",      tab: "frame",  name: "إطار الجناح",              rarity: "premium", cost: 1600, bonus: ["ترهيب: +2%"], palette: P("#c78a3e", "#3a1e08", "#ffd090") },
  { id: "frame_rose",      tab: "frame",  name: "إطار الوردة",              rarity: "premium", cost: 1400, bonus: ["نقاء: +2%"], palette: P("#e2698a", "#4a0a1e", "#ffcedc") },
  { id: "frame_ice",       tab: "frame",  name: "إطار الجليد",              rarity: "limited", cost: 1800, bonus: ["دفاع: +2%"], palette: P("#a7d8f2", "#274a6c", "#e8f7ff") },
  { id: "frame_diamond",   tab: "frame",  name: "إطار الألماس",             rarity: "premium", cost: 2000, bonus: ["هيبة: +3%"], palette: P("#dff4ff", "#4a5a72", "#ffffff") },
];

export function zinaById(id: string): ZinaItem {
  return ZINA.find((z) => z.id === id) ?? ZINA[0];
}
export function zinaByTab(tab: ZinaTab): ZinaItem[] {
  return ZINA.filter((z) => z.tab === tab);
}
