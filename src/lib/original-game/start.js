// Preserve the pre-existing local player's progress when importing the original UI.
const ORIGINAL_SAVE_KEY = 'hamour_original_local_v1';
function saveOriginalProgress() {
  try {
    const snapshot = { ...STATE, discovered: Array.from(STATE.discovered), boats: STATE.boats.map(({ interval, ...b }) => b) };
    localStorage.setItem(ORIGINAL_SAVE_KEY, JSON.stringify(snapshot));
  } catch (e) { /* Storage can be unavailable in private browser mode. */ }
}
window.saveOriginalProgress = saveOriginalProgress;
try {
  const saved = JSON.parse(localStorage.getItem(ORIGINAL_SAVE_KEY) || 'null');
  const previous = JSON.parse(localStorage.getItem('fish_game_v1') || 'null');
  if (saved) {
    Object.assign(STATE, saved);
    STATE.discovered = new Set(saved.discovered || []);
    STATE.boats.forEach(b => { b.interval = null; });
  } else {
    STATE.username = previous?.name || 'ABDULLAH';
    STATE.coins = previous?.gold ?? 67908;
    STATE.balance = previous?.cash ?? 0;
    STATE.sardines = previous?.fish?.sardine ?? 100;
    STATE.shrimp = previous?.fish?.shrimp ?? 3600;
    STATE.sturgeon = previous?.fish?.hafash ?? 3600;
    STATE.discovered = new Set(['sardines', 'shrimp', 'sturgeon']);
  }
} catch (e) { STATE.coins = 67908; }
// One-time local test credit, including players with existing saved progress.
if (!STATE._testCreditOctober2026) {
  STATE.balance = (Number(STATE.balance) || 0) + 10000;
  STATE._testCreditOctober2026 = true;
  saveOriginalProgress();
}
// Offline features use the original rendering and rules, never the former service.
STATE._serverLoaded = false;
const originalDockBoat = dockBoat;
dockBoat = function (id, ...rest) {
  const boat = STATE.boats.find(b => b.id === id);
  if (boat) {
    refreshBoatFishProgress(boat);
    const raw = Math.min(boat.fishCount || 0, boat._tripEffectiveCap || 0);
    boat._offlineDockQty = boat._tripEffectiveCap && raw / boat._tripEffectiveCap * 100 >= MIN_CATCH_PCT ? raw * (isCrewActiveOnBoat(boat, 'lucky') ? 2 : 1) : 0;
  }
  return originalDockBoat(id, ...rest);
};
window.openSupportLink = () => showSbcMessage('رابط الدعم القديم غير متصل بهذه النسخة');
window.contactViaWhatsApp = window.contactViaEmail = () => showSbcMessage('التواصل غير متصل في النسخة المحلية');
window.sendContactMessage = () => showSbcMessage('إرسال الرسائل غير متصل بعد');
window.deleteAccount = () => showSbcMessage('هذه نسخة محلية؛ لا يوجد حساب متصل');
window.doLogout = window.doDeleteAccount = () => showSbcMessage('هذه نسخة محلية؛ لا يوجد حساب متصل');
window.executeBalancePurchase = () => showSbcMessage('المدفوعات الحقيقية غير مفعلة في هذه النسخة');
window.oaOpenSitePage = () => showSbcMessage('هذه الصفحة تحتاج محتواها الجديد');
updateUsernamePlateText();
updateCoinHud();
updateHudProfilePic();
renderBoats();
updateHudSlots();
refreshBgDisplay();
showScreen('mainScreen');
setInterval(saveOriginalProgress, 2000);
window.addEventListener('pagehide', saveOriginalProgress);
