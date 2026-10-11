STATE.coins = 0;
STATE.balance = 0;
STATE.boats = [];
updateCoinHud();
window.applyOnlineState = function (snapshot, action) {
  const previousBoats = STATE.boats || [];
  // Always restore authoritative amounts after the original UI's optimistic updates.
  Object.assign(STATE, snapshot);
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
      b._stealNaturalMs = STEAL_MIN_GATE_MS;
      b._stealStartTs = Number(st.startedTs || Date.now());
      b._stealElapsedMs = Math.min(STEAL_MIN_GATE_MS, Math.max(0, Date.now() - b._stealStartTs));
      if (b._stealElapsedMs < STEAL_MIN_GATE_MS && !b._stealInterval) {
        b._stealInterval = setInterval(() => {
          b._stealElapsedMs = Math.min(STEAL_MIN_GATE_MS, Date.now() - b._stealStartTs);
          if (typeof updateStealBarWidth === 'function') updateStealBarWidth(b);
          if (b._stealElapsedMs >= STEAL_MIN_GATE_MS) { clearInterval(b._stealInterval); b._stealInterval = null; }
        }, 500);
      }
    } else if (!st && b._stealing && b._stealReal && !b._finishing && action !== 'startSteal' && b._stealStartTs && Date.now() - b._stealStartTs > 3000) {
      b._finishing = true;
      if (b._stealInterval) { clearInterval(b._stealInterval); b._stealInterval = null; }
      const w = document.getElementById('stealBoatWrapper_' + b.id); if (w) w.remove();
      applyStealResultAndCleanup(b, 0, null, true);
      showSbcMessage('أوقف صاحب السفينة السرقة، لم تحصل على شيء!');
    }
  });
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
let refreshingOnline = false;
setInterval(async () => {
  if (!STATE._serverLoaded || refreshingOnline || pendingOnline.size || window._onlineAttackBusy || document.getElementById('monsterScreen').classList.contains('visible')) return;
  refreshingOnline = true;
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
}, 15000);
window.onlineRequest('load').then(result => {
  window.applyOnlineState(result.state, 'load');
  updateHudProfilePic(); showScreen('mainScreen');
  GameMusic.allow();
}).catch(error => showSbcMessage(error.message));