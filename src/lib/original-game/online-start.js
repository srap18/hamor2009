STATE.coins = 0;
STATE.balance = 0;
STATE.boats = [];
updateCoinHud();
window.applyOnlineState = function (snapshot, action) {
  const previousBoats = STATE.boats || [];
  // Always restore authoritative amounts after the original UI's optimistic updates.
  // Only profile-enriched loads may replace identity, not legacy economy snapshots.
  const { username, profilePic, ...gameState } = snapshot;
  Object.assign(STATE, gameState);
  if (['load', 'refresh', 'reconcile'].includes(action)) {
    if (typeof username === 'string') STATE.username = username;
    if (profilePic !== undefined) STATE.profilePic = profilePic;
    if (!STATE._visiting) updateHudProfilePic();
  }
  STATE.discovered = new Set(snapshot.discovered || []);
  STATE.boats = (snapshot.boats || []).map(b => {
    const previous = previousBoats.find(p => String(p.id) === String(b.id));
    if (previous) { if (!('_steal' in b)) delete previous._steal; Object.assign(previous, b); return previous; }
    return { ...b, interval: null };
  });
  // Server-owned steal records drive the thief's ships: resume after reload, end when the victim stops it.
  STATE.boats.forEach(b => {
    const st = b._steal;
    if (st && !b._stealing) {
      b._stealing = true; b._stealReal = true; b._finishing = false;
      b._stealMax = Number(st.max || 0); b._stealFishType = st.fishType;
      b._stealTargetId = st.targetBoatId; b._stealTargetBotId = st.targetUid;
      b._stealGateMs = Number(st.gateMs) || STEAL_MIN_GATE_MS;
      b._stealNaturalMs = stealGateMs(b);
      b._stealRate = Number(st.rate) || 0; b._stealThreshold = Number(st.threshold) || 0;
      b._stealStartTs = Number(st.startedTs || Date.now());
      if (typeof startRealStealTimer === 'function') startRealStealTimer(b);
    } else if (!st && b._stealing && b._stealReal && !b._finishing && action !== 'startSteal' && b._stealStartTs && Date.now() - b._stealStartTs > 3000) {
      b._finishing = true;
      if (b._stealInterval) { clearInterval(b._stealInterval); b._stealInterval = null; }
      const w = document.getElementById('stealBoatWrapper_' + b.id); if (w) w.remove();
      applyStealResultAndCleanup(b, 0, null, true);
      showSbcMessage('أوقف صاحب السفينة السرقة، لم تحصل على شيء!');
    }
  });
  // Catch fishing meters up to real time immediately, before any re-render.
  STATE.boats.forEach(b => { if (b.fishing && !b._stealing) refreshBoatFishProgress(b); });
  STATE.activeBgExpiry = snapshot.activeBgExpiryMs;
  STATE._serverLoaded = true;
  STATE._coins = snapshot.coins;
  if (action === 'load' || action === 'refresh') window.oaCheckNewNotifications?.();
  if (!STATE._visiting) updateUsernamePlateText();
  updateCoinHud(); updateHudSlots(); refreshBgDisplay(); refreshSignDisplay();
  STATE.boats.forEach(b => { refreshEffectsRow(b.id); refreshHealthBar(b.id); });
  if (action === 'load' || action === 'buyBoat' || action === 'sellBoat') {
    if (STATE._visiting) renderVisitBoats(); else renderBoats();
  }
};
window.saveOriginalProgress = () => {};
window.openSupportLink = () => showSbcMessage('الدعم غير متصل بعد');
window.contactViaWhatsApp = window.contactViaEmail = window.sendContactMessage = () => showSbcMessage('إرسال الرسائل غير متصل بعد');
window.deleteAccount = window.doDeleteAccount = () => showSbcMessage('تواصل مع إدارة اللعبة لحذف حسابك');
window.doLogout = () => window.onlineRequest('logout');
window.executeBalancePurchase = () => showSbcMessage('المدفوعات الحقيقية غير مفعلة');
window.oaOpenSitePage = () => showSbcMessage('هذه الصفحة غير متصلة بعد');
window.getRankingPool = () => REAL_LEADERBOARD || [];
window.confirmRenameShip = async () => {
  const boatId = _renameBoatId;
  const name = document.getElementById('renameShipInput')?.value.trim();
  if (boatId == null || !name) return;
  try { const r = await oaCallFunction('renameBoat', '', { boatId: String(boatId), name }); applyOnlineState(r.state, 'renameBoat'); closeRenameShipPopup(); showShipDetail(boatId); }
  catch (e) { showSbcMessage(e.message); }
};
// Pull incoming damage without trusting any local snapshot or former service.
let refreshingOnline = false, lastOnlineRefresh = 0;
// With a live connection the full reload drops from every 15s to every 60s.
setInterval(() => { if (!window.HAMOUR_LIVE || Date.now() - lastOnlineRefresh > 60000) onlineRefresh(); }, 15000);
let liveRefreshTimer = null;
window.oaLiveRefresh = () => {
  clearTimeout(liveRefreshTimer);
  liveRefreshTimer = setTimeout(() => {
    onlineRefresh();
    if (typeof oaCheckNewNotifications === 'function') oaCheckNewNotifications();
    if (typeof oaCheckNewEnemy === 'function') oaCheckNewEnemy();
    if (typeof oaCheckNewTribeChat === 'function') oaCheckNewTribeChat();
    if (typeof oaCheckTribeJoinAlerts === 'function') oaCheckTribeJoinAlerts();
  }, 300);
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) onlineRefresh(); });
async function onlineRefresh() {
  if (document.hidden || !STATE._serverLoaded || refreshingOnline || pendingOnline.size || window._onlineAttackBusy || document.getElementById('monsterScreen').classList.contains('visible')) return;
  refreshingOnline = true; lastOnlineRefresh = Date.now();
  try {
    const r = await window.onlineRequest('load'); applyOnlineState(r.state, 'refresh');
    if (STATE._visitingIsReal) {
      const island = await window.oaFetchPlayerIsland(STATE._visitingBotId);
      if (island) {
        STATE._visitBoats.forEach(b => { const fresh = island.boats.find(t => String(t.id) === String(b.id)); if (fresh) Object.assign(b, fresh); });
        STATE._visitWarBgType = island.warBgType; STATE._visitWarBgExpiry = island.warBgExpiry;
        STATE._visitSignMessage = island.signMessage; STATE._visitSignExpiry = island.signExpiry;
        STATE._visitSignAttackerName = island.signAttackerName; STATE._visitSignAttackerUid = island.signAttackerUid;
        refreshBgDisplay(); refreshSignDisplay(); renderVisitBoats();
      }
    } else renderBoats();
  } catch (e) { /* The next refresh retries; mutations still fail closed. */ }
  finally { refreshingOnline = false; }
}
window.onlineRequest('load').then(result => {
  if (result.uid) window.oaAuth.uid = result.uid;
  if (result.playerNumber) window.oaAuth.playerNumber = String(result.playerNumber);
  window.applyOnlineState(result.state, 'load');
  updateHudProfilePic(); if (typeof updateUsernamePlateText === 'function') updateUsernamePlateText(); showScreen('mainScreen');
  if (window.oaFetchTribe) window.oaFetchTribe().catch(() => {});
  GameMusic.allow();
  parent.postMessage({ type: 'hamour:ready' }, '*');
}).catch(error => showSbcMessage(error.message));
// Redeem codes are validated, single-use per player and credited only by the server.
window.openRedeemCode = () => {
  let o = document.getElementById('redeemCodeOverlay');
  if (!o) {
    o = document.createElement('div'); o.id = 'redeemCodeOverlay';
    o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:99999;';
    o.innerHTML = '<div style="background:linear-gradient(#0c4a6e,#082f49);border:2px solid #fbbf24;border-radius:16px;padding:18px;width:min(320px,88vw);text-align:center;color:#fff;direction:rtl">' +
      '<div style="font-size:18px;font-weight:800;margin-bottom:10px">🎟️ استبدال كود</div>' +
      '<input id="redeemCodeInput" dir="ltr" maxlength="32" placeholder="اكتب الكود" style="width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:2px solid #38bdf8;font-size:16px;text-align:center;text-transform:uppercase;user-select:text;-webkit-user-select:text">' +
      '<div id="redeemCodeMsg" style="min-height:20px;margin:8px 0;font-size:14px"></div>' +
      '<div style="display:flex;gap:8px"><button id="redeemCodeBtn" style="flex:1;padding:10px;border-radius:10px;border:0;background:#10b981;color:#fff;font-weight:800;font-size:15px">تفعيل</button>' +
      '<button id="redeemCodeClose" style="flex:1;padding:10px;border-radius:10px;border:0;background:#475569;color:#fff;font-weight:800;font-size:15px">إغلاق</button></div></div>';
    document.body.appendChild(o);
    o.querySelector('#redeemCodeClose').onclick = () => { o.style.display = 'none'; };
    o.querySelector('#redeemCodeBtn').onclick = async () => {
      const input = o.querySelector('#redeemCodeInput'), msg = o.querySelector('#redeemCodeMsg'), btn = o.querySelector('#redeemCodeBtn');
      const code = input.value.trim();
      if (code.length < 3) { msg.style.color = '#fca5a5'; msg.textContent = 'اكتب الكود أولاً'; return; }
      btn.disabled = true; msg.style.color = '#fff'; msg.textContent = 'جارٍ التحقق...';
      try {
        const r = await oaCallFunction('redeemCode', '', { code });
        if (r && r.state) applyOnlineState(r.state, 'redeemCode');
        msg.style.color = '#86efac'; msg.textContent = 'تم تفعيل الكود واستلام الجوائز 🎉'; input.value = '';
        if (typeof refreshMarketCurrencyBar === 'function') refreshMarketCurrencyBar();
      } catch (e) { msg.style.color = '#fca5a5'; msg.textContent = e.message || 'الكود غير صحيح'; }
      finally { btn.disabled = false; }
    };
  }
  o.querySelector('#redeemCodeMsg').textContent = '';
  o.style.display = 'flex';
  setTimeout(() => o.querySelector('#redeemCodeInput').focus(), 50);
};

// Server-loaded trips have no per-ship timer; keep every fishing meter and net live.
setInterval(() => {
  if (!STATE._serverLoaded) return;
  STATE.boats.forEach(b => { if (b.fishing && !b._stealing && !b.interval) refreshBoatFishProgress(b); });
}, 1000);

// Lucky box: hidden and unusable until the owner enables it from the admin panel; the server picks the tier and credits rewards.
(function () {
  const TIERS = [['common', 'عادي', '55%', '#6b7280', '#374151'], ['rare', 'نادر', '28%', '#3b82f6', '#1e3a8a'], ['epic', 'نادر جدًا', '12%', '#a855f7', '#581c87'], ['legendary', 'أسطوري', '4.5%', '#f59e0b', '#92400e'], ['mythic', 'خرافي', '0.5%', '#ef4444', '#7f1d1d']];
  const balIcon = h => (typeof BALANCE_ICON_IMG !== 'undefined' && BALANCE_ICON_IMG)
    ? '<img alt="رصيد" src="' + BALANCE_ICON_IMG + '" style="height:' + h + 'px;width:auto;object-fit:contain;vertical-align:-3px;">'
    : 'رصيد';
  const icon = r => r.type === 'currency' ? ({ coins: '🪙', balance: balIcon(14), topaz: '🔶', ruby: '🔴', emerald: '💚' }[r.key] || '💰') : ({ bg: '🖼️', crew: '🧑‍✈️', weapon: '🚀', toolbox: '🧰' }[r.type] || '🎁');
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let cfg = null, busy = false;
  async function refresh() {
    try { cfg = await oaCallFunction('getLuckyBox', '', {}); } catch (e) { cfg = null; }
    const b = document.getElementById('luckyBoxBtn'); if (b) b.style.display = cfg && cfg.enabled ? 'inline-block' : 'none';
    return cfg;
  }
  window.oaRefreshLuckyBox = refresh;
  setTimeout(refresh, 3000); setInterval(() => { if (!document.hidden) refresh(); }, 300000);
  window.openLuckyBox = async () => {
    let o = document.getElementById('luckyBoxOverlay');
    if (!o) {
      o = document.createElement('div'); o.id = 'luckyBoxOverlay';
      o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;z-index:99999;direction:rtl;';
      document.body.appendChild(o);
    }
    o.innerHTML = '<div style="color:#fde68a;font-size:16px">جارٍ التحميل...</div>'; o.style.display = 'flex';
    const c = await refresh();
    if (!c || !c.enabled) { o.innerHTML = '<div style="background:#3b2410;border:3px solid #c8920a;border-radius:16px;padding:20px;color:#fde68a;text-align:center;font-weight:800">🔒 صندوق الحظ مقفل حاليًا<br><button id="lbClose" style="margin-top:12px;padding:8px 22px;border-radius:10px;border:0;background:#475569;color:#fff;font-weight:800">إغلاق</button></div>'; o.querySelector('#lbClose').onclick = () => { o.style.display = 'none'; }; return; }
    const cols = TIERS.map(([k, n, p, a, d]) => '<div data-tier="' + k + '" style="flex:1 1 0;min-width:0;background:linear-gradient(' + a + ',' + d + ');border:2px solid ' + a + ';border-radius:10px;padding:6px 4px;text-align:center;color:#fff">' +
      '<div style="font-weight:900;font-size:13px">' + n + '</div><div style="font-weight:900;font-size:12px;background:rgba(0,0,0,.35);border-radius:6px;margin:3px 0 5px">' + p + '</div>' +
      (c.tiers[k] || []).map(r => '<div style="background:rgba(0,0,0,.35);border-radius:6px;margin-top:3px;padding:3px 2px;font-size:10px;line-height:1.3;word-break:break-word">' + icon(r) + ' ' + Number(r.amount).toLocaleString('en-US') + '<br>' + esc(r.name) + '</div>').join('') + '</div>').join('');
    o.innerHTML = '<div style="position:relative;width:min(560px,95vw);max-height:92vh;overflow:auto;background:linear-gradient(#5b3a1a,#2d1a0a);border:3px solid #c8920a;border-radius:18px;padding:12px;box-sizing:border-box">' +
      '<button id="lbClose" aria-label="إغلاق" style="position:absolute;left:8px;top:8px;width:32px;height:32px;border-radius:50%;border:2px solid #c8920a;background:#2d1a0a;color:#fde68a;font-size:16px;font-weight:900">✕</button>' +
      '<div style="text-align:center;font-size:24px;font-weight:900;color:#fbbf24;text-shadow:0 2px 0 #000">🎁 صندوق الحظ</div>' +
      '<div style="text-align:center;color:#fde68a;font-size:13px;margin-bottom:8px">فرصة للفوز بجوائز مميزة! — سعر الفتح ' + balIcon(15) + ' 1</div>' +
      '<div style="display:flex;gap:4px;align-items:stretch">' + cols + '</div>' +
      '<div id="lbMsg" style="min-height:22px;margin:10px 0 6px;text-align:center;font-weight:800;font-size:14px;color:#fde68a"></div>' +
      '<button id="lbOpen" style="display:block;margin:0 auto;padding:10px 34px;border-radius:14px;border:2px solid #fde68a;background:linear-gradient(#fbbf24,#b45309);color:#3b2410;font-size:18px;font-weight:900">افتح الآن ' + balIcon(19) + ' 1</button></div>';
    o.querySelector('#lbClose').onclick = () => { o.style.display = 'none'; };
    o.querySelector('#lbOpen').onclick = async () => {
      if (busy) return; busy = true;
      const btn = o.querySelector('#lbOpen'), msg = o.querySelector('#lbMsg');
      btn.disabled = true; msg.style.color = '#fde68a'; msg.textContent = 'جارٍ فتح الصندوق...';
      o.querySelectorAll('[data-tier]').forEach(e => { e.style.outline = ''; e.style.transform = ''; });
      try {
        const r = await oaCallFunction('openLuckyBox', '', {});
        if (r && r.state) applyOnlineState(r.state, 'openLuckyBox');
        if (typeof refreshMarketCurrencyBar === 'function') refreshMarketCurrencyBar();
        if (typeof updateCoinHud === 'function') updateCoinHud();
        const t = TIERS.find(x => x[0] === r.tier) || TIERS[0];
        const el = o.querySelector('[data-tier="' + t[0] + '"]'); if (el) { el.style.outline = '3px solid #fff'; el.style.transform = 'scale(1.05)'; }
        msg.style.color = '#86efac';
        msg.textContent = '🎉 حصلت على جوائز ' + t[1] + ': ' + (r.rewards || []).map(x => Number(x.amount).toLocaleString('en-US') + ' ' + x.name).join('، ');
      } catch (e) { msg.style.color = '#fca5a5'; msg.textContent = e.message || 'تعذر فتح الصندوق'; refresh(); }
      finally { busy = false; btn.disabled = false; }
    };
  };
})();
