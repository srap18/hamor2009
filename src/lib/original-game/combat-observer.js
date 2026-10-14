// Visual-only observer: authoritative damage remains in the combat transaction.
(function () {
  let ocean = null, cursor = null, busy = false, generation = 0;
  const seen = new Map(), effects = new Set();
  let notice = null, noticeTimeout = null, noticeSequence = 0;
  function clearNotice() {
    clearTimeout(noticeTimeout); noticeTimeout = null; noticeSequence++;
    if (notice) notice.remove(); notice = null;
  }
  function showAttacker(event, target, version) {
    const main = document.getElementById('mainScreen');
    if (!STATE._visiting || !main?.classList.contains('visible')) return;
    clearNotice();
    const sequence = noticeSequence;
    notice = document.createElement('div');
    notice.className = 'combat-attacker-notice'; notice.dir = 'rtl';
    notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
    const symbol = document.createElement('span'); symbol.className = 'combat-notice-symbol'; symbol.textContent = '⚔'; symbol.setAttribute('aria-hidden', 'true');
    const copy = document.createElement('span'); copy.className = 'combat-notice-copy';
    const label = document.createElement('span'); label.className = 'combat-notice-label'; label.textContent = 'هجوم على المحيط';
    const name = document.createElement('span'); name.className = 'combat-notice-name'; name.textContent = 'المهاجم: اللاعب';
    copy.append(label, name); notice.append(symbol, copy); main.appendChild(notice);
    noticeTimeout = setTimeout(clearNotice, 10000);
    // Reuse the existing authenticated public island projection; never expose audit data.
    window.oaFetchPlayerIsland(event.fromUid).then(player => {
      if (!notice || sequence !== noticeSequence || syncOcean() !== target || generation !== version) return;
      const decoded = document.createElement('textarea'); decoded.innerHTML = String(player?.name || 'اللاعب');
      name.textContent = 'المهاجم: ' + decoded.value;
    }).catch(() => { /* Keep the safe fallback if the public profile is unavailable. */ });
  }
  const currentOcean = () => STATE._visiting
    ? (STATE._visitingIsReal ? String(STATE._visitingBotId) : null)
    : (STATE._serverLoaded ? String(window.oaAuth.uid) : null);
  function syncOcean() {
    const next = currentOcean();
    if (next !== ocean) {
      ocean = next; cursor = null; generation++;
      clearNotice();
      effects.forEach(el => el.remove()); effects.clear();
    }
    return ocean;
  }
  function spawn(tag, css, src) {
    const el = document.createElement(tag);
    el.style.cssText = css; el.dataset.combatObserver = 'true';
    if (src) el.src = src;
    document.body.appendChild(el); effects.add(el);
    return el;
  }
  function remove(el) { el.remove(); effects.delete(el); }
  function play(event, target, version) {
    showAttacker(event, target, version);
    const weapon = WEAPON_DEFS[event.weaponKey];
    const canvas = document.getElementById('canvas_' + event.boatId);
    const main = document.getElementById('mainScreen');
    if (!weapon || !main?.classList.contains('visible') || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    const missile = spawn('img', `position:fixed;left:20px;top:20px;width:38px;height:auto;z-index:900;pointer-events:none;transform:translate(-50%,-50%) scaleX(-1) rotate(${WEAPON_ICON_ROTATION[event.weaponKey] || 0}deg);`, weapon.img);
    missile.animate?.([{ left: '20px', top: '20px' }, { left: x + 'px', top: y + 'px' }], { duration: 1100, easing: 'ease-in', fill: 'forwards' });
    setTimeout(() => {
      remove(missile);
      if (syncOcean() !== target || generation !== version || !main.classList.contains('visible')) return;
      try { SFX.play(event.weaponKey); } catch (_) { /* Audio can remain locked until a tap. */ }
      const atomic = ['bomb_atomic', 'missile_explosion'].includes(event.weaponKey);
      if (atomic) {
        const cover = spawn('div', 'position:fixed;inset:0;background:#fff;z-index:500;pointer-events:none;animation:atomicWhiteout 0.9s ease-in forwards;');
        setTimeout(() => remove(cover), 920);
      }
      const size = atomic ? 320 : ({ rocket_small: 20, rocket_medium: 30, rocket_large: 45, missile_message: 45, hurricane: 150, lightning: 150, fireball_weapon: 150 }[event.weaponKey] || 30);
      const src = event.weaponKey === 'hurricane' ? HURRICANE_BOOM_IMG : event.weaponKey === 'lightning' ? LIGHTNING_BOOM_IMG : ATOMIC_EXPLOSION_IMG;
      const boom = spawn('img', `position:fixed;left:${x}px;top:${y}px;width:${size}px;height:auto;transform:translate(-49.97%,-47.09%);z-index:901;pointer-events:none;animation:atomicFlash ${atomic ? 1.1 : 0.55}s ease-out forwards;`, src);
      const flash = spawn('div', `position:fixed;left:${x}px;top:${y}px;width:20px;height:20px;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,#fff8c8,#ff9a1f 55%,transparent 75%);z-index:903;pointer-events:none;animation:missileFlash 0.45s ease-out forwards;`);
      setTimeout(() => remove(flash), 460); setTimeout(() => remove(boom), atomic ? 1120 : 560);
    }, 1120);
  }
  async function poll() {
    const target = syncOcean();
    if (!target || busy || document.hidden) return;
    busy = true; lastPoll = Date.now();
    const version = generation, baseline = cursor === null;
    try {
      const response = await window.onlineRequest('getCombatEvents', { targetUid: target, ...(baseline ? {} : { since: Math.max(0, cursor - 2000) }) });
      if (syncOcean() !== target || version !== generation) return;
      if (!Number.isFinite(response?.serverNow) || !Array.isArray(response.events)) return;
      cursor = Math.max(cursor || 0, response.serverNow);
      let incoming = false;
      for (const event of response.events) {
        if (seen.has(event.id)) continue;
        seen.set(event.id, response.serverNow);
        if (baseline || event.fromUid === window.oaAuth.uid || response.serverNow - event.at > 15000) continue;
        incoming = true; play(event, target, version);
      }
      for (const [id, at] of seen) if (response.serverNow - at > 60000) seen.delete(id);
      if (incoming) {
        // Refresh projected health/background; never derive damage from a visual event.
        if (STATE._visitingIsReal && STATE._visiting) {
          const island = await window.oaFetchPlayerIsland(target);
          if (island && syncOcean() === target && version === generation) {
            STATE._visitBoats = island.boats;
            STATE._visitWarBgType = island.warBgType; STATE._visitWarBgExpiry = island.warBgExpiry;
            STATE._visitSignMessage = island.signMessage; STATE._visitSignExpiry = island.signExpiry;
            STATE._visitSignAttackerName = island.signAttackerName; STATE._visitSignAttackerUid = island.signAttackerUid;
            renderVisitBoats(); refreshBgDisplay(); refreshSignDisplay();
          }
        } else {
          const result = await window.onlineRequest('load');
          if (syncOcean() === target && version === generation) window.applyOnlineState(result.state, 'refresh');
        }
      }
    } catch (_) { /* Retry independently; never block purchases or attacks. */ }
    finally { busy = false; }
  }
  // Own ocean with a live connection: attacks wake this instantly, so the
  // fallback check runs every 10s (events stay playable for 15s). Visiting keeps 2s.
  let lastPoll = 0;
  window.oaCombatWake = () => { void poll(); };
  setInterval(() => {
    const own = syncOcean() === window.oaAuth?.uid;
    if (own && window.HAMOUR_LIVE && Date.now() - lastPoll < 10000) return;
    void poll();
  }, 2000);
  setInterval(() => {
    syncOcean();
    if (notice && !document.getElementById('mainScreen')?.classList.contains('visible')) clearNotice();
  }, 250);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void poll(); });
})();