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
