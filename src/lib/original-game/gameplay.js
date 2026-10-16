
/* ===== Monster + health bar placement ===== */
var MON_BOSS = { x: 29.5, y: 55, size: 36, flip: false };   // monster: x,y = feet position in % of screen, size = height in % of screen
var MON_BAR  = { x: 29.5, y: 14, size: 38, rtl: true };
var MON_MAX_HP = 280000;    // first monster's health; the server sends the real full health
/* v181: two monsters take turns (thunder, then the dragon, then thunder…). Each stays until defeated. */
var MON_KIND = 'thunder';
var MON_DRAGON_IMG = 'https://oceanage2-b0350.web.app/assets/a2a3a017534b843a.webp';
var MON_KINDS = {
  thunder: { aspect: '388 / 719', boss: { x: 29.5, y: 55, size: 36 },   bar: { x: 29.5, y: 14, size: 38 },  from: { x: 0.935, y: 0.565 }, gift: { x: 29.5, y: 38 } },
  dragon:  { aspect: '900 / 823', boss: { x: 29.3, y: 37.2, size: 30.5 }, bar: { x: 31.5, y: 4.6, size: 42.5 }, from: { x: 0.54, y: 0.33 }, gift: { x: 29.3, y: 22 } }
};
var MON_HP_PER_DEFEAT = 100000;   // each defeat makes the next day's monster this much stronger
var MON_SERVER_OFFSET = 0;        // server clock minus phone clock (the day changes on server time)
var MON_WEAPON_DAMAGE = { bomb_atomic: 210000, missile_explosion: 210000 };
var MON_HITS_BEFORE_THUNDER = 2;   // the monster strikes back after every 2 hits from you
var MON_THUNDER_DAMAGE = 10000;     // damage his thunder does to your ship each time (the server applies it)
var MON_WEAPON_FLIGHT_MS = 1350;    // how long your weapon takes to reach the monster
var MON_MIN_ATTACK_PCT = 10;        // your ship needs at least 10% of its health to attack   // special damage vs the monster; every other weapon = its normal damage      // health bar: x,y = center in % of screen, size = width in % of screen, rtl = drains toward the right

(function () {
  var boss = document.getElementById('monBoss');
  var bar  = document.getElementById('monBar');
  var fill = document.getElementById('monBarFill');
  var B = { x: MON_BOSS.x, y: MON_BOSS.y, size: MON_BOSS.size, flip: MON_BOSS.flip };
  var R = { x: MON_BAR.x,  y: MON_BAR.y,  size: MON_BAR.size,  rtl: MON_BAR.rtl };
  var hp = 100;   // monster health, 0-100

  function applyBar() {
    bar.style.left  = R.x + '%';
    bar.style.top   = R.y + '%';
    bar.style.width = R.size + '%';
    bar.style.transform = 'translate(-50%,-50%)';
    var lost = 100 - hp;
    fill.style.clipPath = R.rtl ? 'inset(0 0 0 ' + lost + '%)' : 'inset(0 ' + lost + '% 0 0)';
  }
  function applyBoss() {
    boss.style.left   = B.x + '%';
    boss.style.top    = B.y + '%';
    boss.style.height = B.size + '%';
    boss.style.transform = 'translate(-50%,-100%) scaleX(' + (B.flip ? -1 : 1) + ')';
  }
  /* call this from the game: monSetHp(0..100) */
  window.monDamage = function (amount) { window.monSetHp(hp - amount / MON_MAX_HP * 100); return hp; };
  window.monSetHp = function (p) { hp = Math.max(0, Math.min(100, p)); applyBar(); };
  var bossImgEl = document.getElementById('monBossImg'), THUNDER_IMG = bossImgEl.src;
  window.monSetKind = function (kind) {            // switch the arena to this monster
    if (!MON_KINDS[kind]) kind = 'thunder';
    var K = MON_KINDS[kind];
    MON_KIND = kind;
    B.x = K.boss.x; B.y = K.boss.y; B.size = K.boss.size; B.flip = false;
    R.x = K.bar.x;  R.y = K.bar.y;  R.size = K.bar.size;
    bossImgEl.src = kind === 'dragon' ? MON_DRAGON_IMG : THUNDER_IMG;
    boss.style.aspectRatio = K.aspect;
    document.getElementById('monArena').classList.toggle('mon-kind-dragon', kind === 'dragon');
    var gift = document.getElementById('monArenaGift');
    gift.style.left = K.gift.x + '%'; gift.style.top = K.gift.y + '%';
    applyBoss(); applyBar();
  };
  window.monGetHp = function () { return hp; };
  applyBoss(); applyBar();
})();

/* ===== Player's ship + arena menus ===== */
var MON_SHIP_SPOT = { x: 82.5, y: 68, size: 30, flip: false };   // waterline center in % of screen, width in % of screen

(function () {
  var screen  = document.getElementById('monsterScreen');
  var arena   = document.getElementById('monArena');
  var shipEl  = document.getElementById('monShip');
  var shipImg = document.getElementById('monShipImg');
  var chosen  = null;
  var startTimer = null;
  var hitCount = 0;          // your hits since his last thunder
  var thunderPending = false; // his strike back is about to start
  var defeated = false;      // from the server (STATE.monster.defeated)
  var inFlight = false;      // a weapon is on its way / waiting for the server
  var thunderHealth = null;  // ship health the server set for his next strike
  function monsterBusy() { return inFlight || thunderPending || (window.monIsAttacking && window.monIsAttacking()); }

  function sbcOpen() { return document.getElementById('shipBuyConfirmOverlay').style.display === 'flex'; }
  function hideSbc() { document.getElementById('shipBuyConfirmOverlay').style.display = 'none'; }
  function backToArena() { hideSbc(); showScreen('monsterScreen'); window.monFxResize(); armStart(); }
  window.monBackToArena = backToArena;

  function applyShip() {
    var c = MON_SHIP_SPOT;
    shipEl.style.left  = c.x + '%';
    shipEl.style.top   = c.y + '%';
    shipEl.style.width = c.size + '%';
    shipEl.style.transform = 'translate(-50%,-100%) scaleX(' + (c.flip ? -1 : 1) + ')';
  }
  function showShip(boat) {
    chosen = boat;
    var img = boatImages[getBoatImageKey(boat)];
    shipImg.src = img ? img.src : '';
    shipEl.classList.remove('mon-in', 'mon-on');
    void shipEl.offsetWidth;
    shipEl.classList.add('mon-on', 'mon-in');
    applyShip();
    updateShipHp();
  }
  function hideShip() { chosen = null; shipEl.classList.remove('mon-in', 'mon-on'); }
  function updateShipHp() {
    var b = liveShip(); if (!b) return;
    var pct = Math.max(0, Math.min(100, (getBoatHealth(b) / getBoatCapacity(b)) * 100));
    applyHealthBarFill(document.getElementById('monShipHp'), pct);
    applyHealthPctLabel(document.getElementById('monShipHpPct'), pct);
  }
  window.monUpdateShipHp = updateShipHp;
  // Leaving the screen (display:none) and coming back restarts any CSS animation whose class
  // is still on. So each one-time animation's class is taken off as soon as it finishes.
  var ONCE = { monShipIn: 'mon-in', monShipHit: 'mon-hit', monShake: 'mon-shake', monFlash: 'mon-go', monBossHit: 'mon-boss-hit' };
  arena.addEventListener('animationend', function (e) {
    var cls = ONCE[e.animationName]; if (!cls) return;
    var el = e.target;
    if (cls === 'mon-in') el = shipEl;                       // the sail-in runs on the inner element
    el.classList.remove(cls);
  });
  window.monOnMonsterAttack = function () {
    var b = liveShip(); if (!b || !thunderHealth) return;
    b._health = thunderHealth.health;            // the server already saved this damage
    b._healthTs = thunderHealth.ts;
    thunderHealth = null;
    updateShipHp();
    try { refreshHealthBar(b.id); } catch (e) {}
  };
  setInterval(function () { if (chosen && screen.classList.contains('visible')) updateShipHp(); }, 2000);
  function liveShip() {   // the chosen ship, re-read from STATE so health/upgrades are current
    if (!chosen) return null;
    return (STATE.boats || []).filter(function (b) { return String(b.id) === String(chosen.id); })[0] || null;
  }
  window.monGetShip = function () { return chosen; };
  window.monPickIsOpen = function () { return sbcOpen(); };

  /* ---------- popup 1: no ship yet ---------- */
  function showDefeatedPopup() {          // v184: he's beaten — gift waiting, or come back tomorrow
    clearTimeout(startTimer);
    if (!screen.classList.contains('visible') || sbcOpen()) return;
    if (giftAvail) {
      document.getElementById('sbcTitle').textContent = 'استلم هديتك';
      document.getElementById('sbcBtns').innerHTML = '<div style="margin:0 10px 10px;">' + sbcRow('', 'حسناً', true) + '</div>';
    } else {
      document.getElementById('sbcTitle').textContent = 'لقد هزمت الوحش عد غداً';
      document.getElementById('sbcBtns').innerHTML = '<div style="margin:0 10px 10px;">' + sbcRow('closeMonsterArena()', 'رجوع', true) + '</div>';
    }
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
  function showStartPopup() {
    clearTimeout(startTimer);
    if (!screen.classList.contains('visible') || chosen || sbcOpen()) return;
    if (defeated) { showDefeatedPopup(); return; }
    document.getElementById('sbcTitle').textContent = 'اختر سفينة لبدء الهجوم';
    document.getElementById('sbcBtns').innerHTML =
      '<div style="margin:0 10px 10px;">' +
        sbcRow('monOpenShipSelect()', 'اختيار') +
        sbcRow('closeMonsterArena()', 'رجوع', true) +
      '</div>';
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
  function armStart() {      // shows by itself after 2 seconds (or sooner if the player taps)
    clearTimeout(startTimer);
    if (!chosen) startTimer = setTimeout(showStartPopup, 2000);
  }

  /* ---------- popup 2: ship is in the arena ---------- */
  function showShipPopup() {
    if (sbcOpen()) return;
    document.getElementById('sbcTitle').textContent = 'هل تريد؟';
    document.getElementById('sbcBtns').innerHTML =
      '<div style="margin:0 10px 10px;">' +
        (defeated ? '' : sbcRow('monOpenWeapons()', 'هجوم')) +
        sbcRow('monOpenRepair()', 'اصلاح السفينه') +
        sbcRow('monOpenShipSelect()', 'تبديل السفينة') +
        sbcRow('closeMonsterArena()', '<span style="color:#d32f2f;font-weight:bold;">خروج</span>', true) +
      '</div>';
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }

  /* tap anywhere on the arena */
  arena.addEventListener('click', function (e) {
    if (!screen.classList.contains('visible') || sbcOpen()) return;
    if (!chosen) { showStartPopup(); return; }
    if (monsterBusy()) return;                                // can't pick an attack during his thunder
    var r = shipImg.getBoundingClientRect(), pad = 12;      // only a tap on your ship
    if (e.clientX >= r.left - pad && e.clientX <= r.right + pad && e.clientY >= r.top - pad && e.clientY <= r.bottom + pad) showShipPopup();
  });

  /* ---------- ship selection page (same as the steal ship-pick page) ---------- */
  window.monOpenShipSelect = function () {
    clearTimeout(startTimer);
    var body = document.getElementById('monShipBody');
    var head =
      '<div class="shm-page-header">' +
        '<button onclick="monBackToArena()">←</button>' +
        '<span>اختر سفينتك للهجوم</span>' +
        '<span style="width:44px;"></span>' +
      '</div>';
    var back = '<div class="shm-back-wrap"><button onclick="monBackToArena()" class="shm-back-btn">← عودة</button></div>';
    var boats = STATE.boats || [];
    var rows = boats.length ? boats.map(function (b) {
      var def = BOAT_TYPES[b.type] || {};
      var img = boatImages[getBoatImageKey(b)];
      var isStealing = !!b._stealing;
      var statusClass = isStealing ? 'stealing' : (b.fishing ? 'fishing' : 'idle');
      var statusLabel = isStealing ? 'يسرق' : (b.fishing ? 'صيد' : 'خامل');
      var click = isStealing ? '' : "monPickShip('" + b.id + "')";
      var rowStyle = isStealing ? 'opacity:0.5;cursor:not-allowed;' : 'cursor:pointer;';
      return '<div class="shm-sell-row" style="' + rowStyle + '" onclick="' + click + '">' +
               '<img alt="" style="' + mktThumbStyle(b.type, 60, 40) + '" src="' + (img ? img.src : '') + '">' +
               '<div class="shm-sell-info">' +
                 '<span class="shm-status-pill ' + statusClass + '">' + statusLabel + '</span>' +
                 '<span class="shm-sell-name">' + (def.name || '') + '</span>' +
               '</div>' +
             '</div>';
    }).join('') : '<div class="shm-detail-note" style="text-align:center;">لا تملك سفنًا</div>';
    body.innerHTML = '<div style="background:#F2E9D8;min-height:100%;">' + head + rows + back + '</div>';
    showScreen('monShipScreen');
  };

  window.monPickShip = function (id) {
    var boat = (STATE.boats || []).filter(function (b) { return String(b.id) === String(id); })[0];
    if (!boat) return;
    if (boat.fishing && typeof dockBoat === 'function') {
      try { dockBoat(boat.id); } catch (e) { console.error('dock before monster failed:', e); }
    }
    showScreen('monsterScreen');
    window.monFxResize();
    showShip(boat);
    if (window.monOnShipPicked) window.monOnShipPicked(boat);   // hook for the game
  };

  /* ---------- هجوم: weapon page (same as attacking another player) ---------- */
  window.monOpenWeapons = function () {
    var ship = liveShip();
    if (ship && getBoatHealth(ship) < getBoatCapacity(ship) * MON_MIN_ATTACK_PCT / 100) {
      document.getElementById('sbcTitle').textContent = 'يجب أن تكون صحة سفينتك ' + MON_MIN_ATTACK_PCT + '% أو أكثر للهجوم';
      document.getElementById('sbcBtns').innerHTML = '<div style="margin:0 10px 10px;">' + sbcRow('', 'موافق', true) + '</div>';
      document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
      return;
    }
    var body = document.getElementById('weaponChoiceBody');
    body.style.background = '#F2E9D8';
    var keys = Object.keys(WEAPON_DEFS).filter(function (key) { return STATE.weapons && STATE.weapons[key] > 0; });
    var rows = keys.map(function (key) {
      var w = WEAPON_DEFS[key], count = STATE.weapons[key];
      return '<div class="pk-row" onclick="monUseWeapon(\'' + key + '\')">' +
          '<div class="pk-img"><img src="' + w.img + '" alt="" style="transform:rotate(' + weaponIconRotDeg(key) + 'deg);"></div>' +
          '<div class="pk-info">' +
            '<div class="pk-name">' + w.name + '</div>' +
            (w.damage ? '<div class="pk-meta">الضرر <b>' + w.damage.toLocaleString('en-US') + '</b></div>' : '') +
            '<span class="pk-qty">المتوفر: ' + count.toLocaleString('en-US') + '</span>' +
          '</div>' +
          '<span class="pk-act attack">هجوم</span>' +
        '</div>';
    }).join('');
    body.innerHTML = pkPage('اختيار سلاح', '<div class="pk-sub">الهدف: <b>الوحش</b></div>', rows, 'لا تملك أسلحة', 'monBackToArena()');
    showScreen('weaponChoiceScreen');
  };
  window.monConfirmWeapon = function (key) {
    var w = WEAPON_DEFS[key]; if (!w) return;
    document.getElementById('sbcTitle').textContent = 'هل تريد الهجوم بـ "' + w.name + '"؟';
    document.getElementById('sbcBtns').innerHTML =
      '<div style="margin:0 10px 10px;">' +
        sbcRow("monUseWeapon('" + key + "')", 'موافق') +
        sbcRow('', 'إلغاء', true) +
      '</div>';
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  };
  window.monUseWeapon = function (key) {
    backToArena();
    if (defeated || inFlight) return;
    setTimeout(function () { monLaunchWeapon(key); }, 250);
  };

  /* fly the weapon from the player's ship into the monster (same visuals as attacking a player) */
  var MON_ICON_NOSE_DEG = { bomb_atomic: 168 };   // which way each icon's nose points (screen degrees); rockets/fireballs ≈150
  function monLaunchWeapon(key) {
    var w = WEAPON_DEFS[key];
    if (!w || !chosen || !screen.classList.contains('visible')) return;
    var a = arena.getBoundingClientRect(), s = shipImg.getBoundingClientRect();
    var bi = document.getElementById('monBossImg').getBoundingClientRect();
    var sx = s.left - a.left + s.width * 0.42, sy = s.top - a.top + s.height * 0.45;
    var ex = bi.left - a.left + bi.width * 0.5, ey = bi.top - a.top + bi.height * 0.42;
    var travel = Math.atan2(ey - sy, ex - sx) * 180 / Math.PI;
    var rot = weaponIconRotDeg(key) + travel - (MON_ICON_NOSE_DEG[key] || 150);

    inFlight = true;
    var req = oaCallFunction('attackMonster', 'europe-west1', { boatId: String(chosen.id), weaponKey: key, scope: window.MON_SCOPE || 'solo' });
    req.catch(function () {});                      // handled when the weapon arrives
    var m = document.createElement('img');
    m.src = w.img; m.className = 'mon-missile';
    m.style.left = sx + 'px'; m.style.top = sy + 'px';
    m.style.transform = 'translate(-50%,-50%) rotate(' + rot + 'deg)';
    arena.appendChild(m);
    m.getBoundingClientRect();
    if (m.animate) m.animate([{ left: sx + 'px', top: sy + 'px' }, { left: ex + 'px', top: ey + 'px' }], { duration: MON_WEAPON_FLIGHT_MS, easing: 'ease-in', fill: 'forwards' });
    else { m.style.transition = 'left ' + MON_WEAPON_FLIGHT_MS + 'ms ease-in, top ' + MON_WEAPON_FLIGHT_MS + 'ms ease-in'; requestAnimationFrame(function () { m.style.left = ex + 'px'; m.style.top = ey + 'px'; }); }

    setTimeout(function () { req.then(function (res) {
      m.remove();
      try { SFX.play(key); } catch (e) {}
      monAttackNotice('أنت', key);
      // hit point is re-read so the explosion lands on him even while he floats
      var b2 = document.getElementById('monBossImg').getBoundingClientRect(), a2 = arena.getBoundingClientRect();
      var hx = b2.left - a2.left + b2.width * 0.5, hy = b2.top - a2.top + b2.height * 0.42;
      function fx(css, ms) { var d = document.createElement(css.tag || 'div'); if (css.src) d.src = css.src; d.className = 'mon-fx-abs'; d.style.cssText += css.style; arena.appendChild(d); setTimeout(function () { d.remove(); }, ms); return d; }
      if (key === 'bomb_atomic' || key === 'missile_explosion') {
        setTimeout(function () {
          fx({ style: 'left:' + hx + 'px;top:' + hy + 'px;width:120px;height:120px;border-radius:50%;background:radial-gradient(circle,#fff 0%,#fff8c8 40%,transparent 75%);z-index:8;animation:atomicFlashPop 1.1s ease-out forwards;' }, 1120);
        }, 200);
        fx({ tag: 'img', src: ATOMIC_EXPLOSION_IMG, style: 'left:' + hx + 'px;top:' + hy + 'px;width:320px;height:auto;transform-origin:49.97% 47.09%;transform:translate(-49.97%,-47.09%);z-index:8;animation:atomicFlash 1.1s ease-out forwards;' }, 1120);
      } else {
        fx({ style: 'left:' + hx + 'px;top:' + hy + 'px;width:20px;height:20px;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,#fff8c8,#ff9a1f 55%,transparent 75%);z-index:8;animation:missileFlash 0.45s ease-out forwards;' }, 460);
        var sizes = { rocket_small: 20, rocket_medium: 30, rocket_large: 45, missile_message: 45, hurricane: 150, fireball_weapon: 150, lightning: 150 };
        var imgs = { hurricane: { src: HURRICANE_BOOM_IMG, origin: '49.23% 49.15%' }, lightning: { src: LIGHTNING_BOOM_IMG, origin: '49.29% 49.34%' } };
        var cfg = imgs[key] || { src: ATOMIC_EXPLOSION_IMG, origin: '49.97% 47.09%' };
        fx({ tag: 'img', src: cfg.src, style: 'left:' + hx + 'px;top:' + hy + 'px;width:' + (sizes[key] || 30) + 'px;height:auto;transform-origin:' + cfg.origin + ';transform:translate(-49.97%,-47.09%);z-index:8;animation:atomicFlash 0.55s ease-out forwards;' }, 560);
      }
      var boss = document.getElementById('monBoss');
      boss.classList.remove('mon-boss-hit'); void boss.offsetWidth; boss.classList.add('mon-boss-hit');
      // everything below comes from the server's answer
      STATE.weapons = STATE.weapons || {};
      STATE.weapons[key] = res.weaponsLeft;
      STATE.monster = { tribeId: STATE.tribeId, kind: res.kind || MON_KIND, hp: res.monsterHp, maxHp: res.monsterMaxHp, defeated: !!res.defeated };
      if (res.myMonsterDonToday != null && window._tribeData) {
        var meT = (window._tribeData.members || []).find(function (m) { return m.isMe; });
        if (meT) { meT.monsterDonDay = res.donDay; meT.monsterDonToday = res.myMonsterDonToday; }
        if (res.myDonationsTotal != null) { window._tribeData.myDonations = res.myDonationsTotal; if (meT) meT.donations = res.myDonationsTotal; }
        window._tribeData.donation = (window._tribeData.donation || 0) + (res.tribeDonationCredited || 0);
      }
      window.monSetHp(res.monsterHp / res.monsterMaxHp * 100);
      inFlight = false;
      if (res.defeated) { monDefeat(); }
      else if (res.thunder) {
        thunderHealth = { health: res.shipHealth, ts: res.shipHealthTs };
        thunderPending = true;
        setTimeout(function () {
          thunderPending = false;
          if (!defeated && chosen && screen.classList.contains('visible')) window.monAttackNow();
          else window.monOnMonsterAttack();      // left the page: still apply the saved damage
        }, 900);
      }
    }, function (err) { m.remove(); inFlight = false; monAttackError(err, key); }); }, MON_WEAPON_FLIGHT_MS + 20);
  }
  window.monLaunchWeapon = monLaunchWeapon;

  function monAttackError(err, key) {
    var msg = String((err && err.message) || '');
    var text = 'تعذر الهجوم، حاول مرة أخرى';
    if (msg.indexOf('Ship health too low') !== -1) text = 'يجب أن تكون صحة سفينتك ' + MON_MIN_ATTACK_PCT + '% أو أكثر للهجوم';
    else if (msg.indexOf('No weapon') !== -1) { text = 'لا تملك هذا السلاح'; if (STATE.weapons) STATE.weapons[key] = 0; }
    else if (msg.indexOf('Monster already defeated') !== -1) { text = 'تم هزيمة الوحش'; monDefeat(true); return; }
    else if (msg.indexOf('Too fast') !== -1) text = 'انتظر قليلاً ثم حاول مرة أخرى';
    else if (msg.indexOf('Ship not on record') !== -1) text = 'لا يمكن الهجوم بهذه السفينة';
    else if (msg.indexOf('Not in a tribe') !== -1) text = 'يجب الانضمام إلى قبيلة لمحاربة الوحش';
    if (typeof showSbcMessage === 'function') showSbcMessage(text);
  }

  function monDefeat(silentRefresh) {
    if (defeated && !silentRefresh) return;
    defeated = true; thunderPending = false; hitCount = 0;
    window.monFxReset();
    var boss = document.getElementById('monBoss'), bar = document.getElementById('monBar');
    setTimeout(function () {
      boss.classList.add('mon-dead'); bar.classList.add('mon-dead');
      setTimeout(function () { boss.classList.add('mon-gone'); bar.classList.add('mon-gone'); }, 820);
      document.getElementById('sbcTitle').textContent = 'تم هزيمة الوحش';
      document.getElementById('sbcBtns').innerHTML = '<div style="margin:0 10px 10px;">' + sbcRow('', 'موافق', true) + '</div>';
      document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
      setTimeout(function () { showArenaGift(giftAvail); }, 850);   // gift appears where he was
    }, 650);   // let the explosion play first
  }
  window.monIsDefeated = function () { return defeated; };

  /* ---------- gift in the arena (all tribe members get it once he's beaten) ---------- */
  var giftEl = document.getElementById('monArenaGift'), giftTxt = document.getElementById('monArenaGiftText');
  var GIFT_WORDS = Array.from('استلم هديتك'), giftI = 0, giftTimer = null;
  function giftType() {                       // types the words letter by letter, holds, then again
    if (!giftEl.classList.contains('mag-on')) return;
    giftI++;
    if (giftI > GIFT_WORDS.length) { giftTimer = setTimeout(function () { giftI = 0; giftTxt.textContent = ''; giftTimer = setTimeout(giftType, 250); }, 1400); return; }
    giftTxt.textContent = GIFT_WORDS.slice(0, giftI).join('');
    giftTimer = setTimeout(giftType, 130);
  }
  function showArenaGift(on) {
    clearTimeout(giftTimer);
    giftTxt.textContent = 'استلم هديتك';      // static text
    giftEl.classList.toggle('mag-on', !!on);
  }
  /* ---------- opening the gift (the server decides what's inside and allows it once) ---------- */
  var giftAvail = true;     // false once you've opened this win's gift (or it isn't yours)
  var giftBusy = false;
  function giftItemName(g) {
    if (g.type === 'weapon') return (WEAPON_DEFS[g.key] && WEAPON_DEFS[g.key].name) || g.key;
    if (g.type === 'repair') return (REPAIR_DEFS[g.key] && REPAIR_DEFS[g.key].name) || g.key;
    if (g.type === 'crewPack') return 'مجموعة الطاقم';
    if (g.type === 'coins') return 'ذهب';
    if (g.type === 'gem') return (GEM_INFO[g.key] && GEM_INFO[g.key].name) || g.key;
    return g.key;
  }
  function giftMessage(title, html) {
    document.getElementById('sbcTitle').textContent = title;
    document.getElementById('sbcBtns').innerHTML = (html || '') + '<div style="margin:0 10px 10px;">' + sbcRow('', 'موافق', true) + '</div>';
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
  window.monOpenArenaGift = function () {
    if (giftBusy) return;
    giftBusy = true;
    showFullLoadingOverlay();                               // v186: spinner while the rewards come in
    oaCallFunction('claimMonsterGift', 'europe-west1', { scope: window.MON_SCOPE || 'solo' }).then(function (res) {
      hideFullLoadingOverlay();
      giftBusy = false; giftAvail = false; showArenaGift(false);
      var lines = (res.gift || []).map(function (g) {
        // add to what the phone shows right away (the server already saved it)
        if (g.type === 'weapon') { STATE.weapons = STATE.weapons || {}; STATE.weapons[g.key] = (STATE.weapons[g.key] || 0) + g.amount; }
        else if (g.type === 'repair') { STATE.repairItems = STATE.repairItems || {}; STATE.repairItems[g.key] = (STATE.repairItems[g.key] || 0) + g.amount; }
        else if (g.type === 'coins') { STATE.coins = (STATE.coins || 0) + g.amount; if (typeof updateCoinHud === 'function') updateCoinHud(); }
        else if (g.type === 'gem') { STATE.gems = STATE.gems || {}; STATE.gems[g.key] = (STATE.gems[g.key] || 0) + g.amount; }
        else if (g.type === 'crewPack') { STATE.crew = STATE.crew || {}; ['sailor', 'murshid', 'lucky'].forEach(function (k) { STATE.crew[k] = (STATE.crew[k] || 0) + g.amount; }); }
        return '<div><span dir="ltr">' + g.amount + '×</span> ' + giftItemName(g) + '</div>';
      }).join('');
      giftMessage('تم استلام هديتك', '<div style="color:#fff;text-align:center;margin:0 10px 10px;line-height:1.9;font-size:14px;">' + lines + '</div>');
    }, function (err) {
      hideFullLoadingOverlay();
      giftBusy = false;
      var msg = String((err && err.message) || '');
      if (msg.indexOf('Already claimed') !== -1) { giftAvail = false; showArenaGift(false); giftMessage('لقد استلمت هذه الهدية'); }
      else if (msg.indexOf('No gift') !== -1) { giftAvail = false; showArenaGift(false); giftMessage('انتهت مدة الهدية'); }
      else if (msg.indexOf('Not a member at defeat') !== -1) { giftAvail = false; showArenaGift(false); giftMessage('الهدية لأعضاء القبيلة وقت هزيمة الوحش'); }
      else giftMessage('تعذر استلام الهدية، حاول مرة أخرى');
    });
  };

  /* ---------- the tribe's shared monster ---------- */
  function monDayKey(ms) { return new Date(ms + 3 * 3600 * 1000).toISOString().slice(0, 10); }   // Saudi day, like the server
  function monToday(raw) {                       // same rule as the server
    var today = monDayKey(Date.now() + MON_SERVER_OFFSET), defeats = raw.defeats || 0, kind = raw.kind || 'thunder';
    var defeatedDay = raw.defeatedDay || (raw.defeated ? raw.day : null);
    if (raw.defeated) {
      if (defeatedDay === today) return { tribeId: STATE.tribeId, kind: kind, hp: 0, maxHp: raw.maxHp || MON_MAX_HP, defeated: true };
      kind = kind === 'thunder' ? 'dragon' : 'thunder';             // the other monster arrives the next day
      var fresh = MON_MAX_HP + MON_HP_PER_DEFEAT * defeats;
      return { tribeId: STATE.tribeId, kind: kind, hp: fresh, maxHp: fresh, defeated: false };
    }
    var mx = raw.maxHp || (MON_MAX_HP + MON_HP_PER_DEFEAT * defeats);   // he stays, keeping his damage
    return { tribeId: STATE.tribeId, kind: kind, hp: raw.hp != null ? raw.hp : mx, maxHp: mx, defeated: false };
  }
  async function loadTribeMonster() {           // server answer (server time), used when the page opens
    try {
      var r = await oaCallFunction('getTribeMonster', 'europe-west1', { scope: window.MON_SCOPE || 'solo' });
      if (r && r.serverNow) { MON_SERVER_OFFSET = r.serverNow - Date.now(); window.MON_SERVER_OFFSET = MON_SERVER_OFFSET; }
      return { tribeId: STATE.tribeId, kind: r.kind || 'thunder', hp: r.hp, maxHp: r.maxHp, defeated: !!r.defeated, giftAvailable: r.giftAvailable, schedule: r.schedule, participants: r.participants, others: r.others, serverNow: r.serverNow };
    } catch (e) { return fetchTribeMonster(); }
  }
  async function fetchTribeMonster() {          // plain read, used every 5 s while you're in the arena
    try { const r = await oaCallFunction('getTribeMonster', 'europe-west1', { scope: window.MON_SCOPE || 'solo' }); return { ...r, tribeId: STATE.tribeId }; } catch (e) { return null; }
  }
  function applyMonsterState(ms, live) {
    if (!ms) return;
    var lbl = document.getElementById('monScopeLabel');
    if (!lbl) { lbl = document.createElement('div'); lbl.id = 'monScopeLabel'; lbl.style.cssText = 'position:absolute;top:calc(env(safe-area-inset-top,0px) + 54px);left:50%;transform:translateX(-50%);z-index:30;padding:4px 14px;border-radius:14px;background:rgba(20,12,4,.65);border:1px solid #d6a84a;color:#ffe2a0;font:700 13px Tajawal,sans-serif;white-space:nowrap;pointer-events:none;'; arena.appendChild(lbl); }
    var sc = window.MON_SCOPE || 'solo';
    lbl.textContent = sc === 'server' ? 'وحش السيرفر' + (ms.participants != null ? ' — ' + ms.participants + ' مشارك' : '') : sc === 'tribe' ? 'وحش القبيلة' + (ms.participants != null ? ' — ' + ms.participants + ' مشارك' : '') : 'الوحش الفردي';
    STATE.monster = ms;
    try { renderMonsterOthers(sc === 'solo' ? [] : (ms.others || []), ms.serverNow || (Date.now() + MON_SERVER_OFFSET)); } catch (e) {}
    if ((ms.kind || 'thunder') !== MON_KIND) {          // the other monster has arrived
      window.monFxReset();
      window.monSetKind(ms.kind || 'thunder');
      defeated = false;
    }
    if (ms.giftAvailable != null) giftAvail = !!ms.giftAvailable;   // only the server answer knows this
    if (!ms.defeated) giftAvail = true;                              // the next win brings a new gift
    if (ms.defeated && !defeated && live) { monDefeat(); return; }   // a tribe mate just finished him
    defeated = !!ms.defeated;
    var mx = ms.maxHp || MON_MAX_HP;
    window.monSetHp(((ms.hp != null ? ms.hp : mx) / mx) * 100);
    ['monBoss', 'monBar'].forEach(function (id) {
      var el = document.getElementById(id);
      el.classList.toggle('mon-dead', defeated); el.classList.toggle('mon-gone', defeated);
    });
    var showGift = defeated && giftAvail;
    if (showGift !== giftEl.classList.contains('mag-on')) showArenaGift(showGift);
  }
  /* ---------- attack notice: who attacked the monster and with which weapon ---------- */
  var monNotice = null, monNoticeTimer = null;
  function monAttackNotice(name, weaponKey) {
    if (!screen.classList.contains('visible')) return;
    if (monNotice) { monNotice.remove(); monNotice = null; }
    clearTimeout(monNoticeTimer);
    var wName = (WEAPON_DEFS[weaponKey] && WEAPON_DEFS[weaponKey].name) || 'سلاح';
    monNotice = document.createElement('div');
    monNotice.dir = 'rtl';
    monNotice.style.cssText = 'position:absolute;top:calc(env(safe-area-inset-top,0px) + 84px);left:50%;transform:translateX(-50%);z-index:31;max-width:86%;padding:6px 16px;border-radius:16px;background:rgba(20,12,4,.72);border:1px solid #d6a84a;box-shadow:0 2px 10px rgba(0,0,0,.4);color:#ffe2a0;font:700 13px Tajawal,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;';
    monNotice.textContent = '⚔ هجم ' + name + ' بـ ' + wName;
    arena.appendChild(monNotice);
    monNoticeTimer = setTimeout(function () { if (monNotice) { monNotice.remove(); monNotice = null; } }, 6000);
  }
  /* ---------- other participants' ships and their hits (visual only; damage is server-side) ---------- */
  var OTHER_SPOTS = [{ x: 80, y: 90 }, { x: 52, y: 92 }, { x: 24, y: 92 }, { x: 60, y: 76 }, { x: 88, y: 50 }];
  var otherEls = {}, otherSeen = {};
  function renderMonsterOthers(list, now) {
    var keep = {};
    list.forEach(function (o, i) {
      if (i >= OTHER_SPOTS.length) return;
      keep[o.uid] = 1;
      var el = otherEls[o.uid];
      if (!el) {
        el = document.createElement('div'); el.className = 'mon-other';
        el.style.cssText = 'position:absolute;width:20%;transform:translate(-50%,-100%);pointer-events:none;z-index:6;transition:left .4s,top .4s;';
        el.innerHTML = '<div class="mon-other-name" style="text-align:center;font:700 10px Tajawal,sans-serif;color:#ffe2a0;text-shadow:0 1px 2px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div><img alt="" style="width:100%;display:block;filter:drop-shadow(0 3px 4px rgba(0,0,0,.5))">';
        arena.appendChild(el); otherEls[o.uid] = el;
      }
      var sp = OTHER_SPOTS[i]; el.style.left = sp.x + '%'; el.style.top = sp.y + '%';
      el.firstChild.textContent = o.name;
      var img = boatImages[getBoatImageKey(o.boat)]; if (img && el.lastChild.src !== img.src) el.lastChild.src = img.src;
      (o.events || []).forEach(function (ev) {
        if (otherSeen[ev.id]) return; otherSeen[ev.id] = now;
        if (now - ev.at < 9000) setTimeout(function () { otherFire(el, ev.weaponKey); monAttackNotice(o.name, ev.weaponKey); }, Math.max(0, Math.min(1500, ev.at - (now - 2000))));
      });
    });
    Object.keys(otherEls).forEach(function (uid) { if (!keep[uid]) { otherEls[uid].remove(); delete otherEls[uid]; } });
    Object.keys(otherSeen).forEach(function (id) { if (now - otherSeen[id] > 120000) delete otherSeen[id]; });
  }
  window.monClearOthers = function () { Object.keys(otherEls).forEach(function (uid) { otherEls[uid].remove(); }); otherEls = {}; if (monNotice) { monNotice.remove(); monNotice = null; } clearTimeout(monNoticeTimer); };
  function otherFire(shipBox, key) {
    if (!screen.classList.contains('visible') || !shipBox.isConnected) return;
    var w = WEAPON_DEFS[key], bossEl = document.getElementById('monBoss'); if (!w || !bossEl) return;
    var s = shipBox.getBoundingClientRect(), t = bossEl.getBoundingClientRect();
    var x0 = s.left + s.width / 2, y0 = s.top + s.height / 2, x1 = t.left + t.width / 2, y1 = t.top + t.height * 0.45;
    var m = document.createElement('img'); m.src = w.img;
    m.style.cssText = 'position:fixed;left:0;top:0;width:30px;z-index:900;pointer-events:none;';
    document.body.appendChild(m);
    var ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
    var anim = m.animate ? m.animate([{ transform: 'translate(' + x0 + 'px,' + y0 + 'px) translate(-50%,-50%) rotate(' + ang + 'deg)' }, { transform: 'translate(' + x1 + 'px,' + y1 + 'px) translate(-50%,-50%) rotate(' + ang + 'deg)' }], { duration: 900, easing: 'ease-in', fill: 'forwards' }) : null;
    setTimeout(function () {
      m.remove();
      if (!screen.classList.contains('visible')) return;
      var boom = document.createElement('img'); boom.src = ATOMIC_EXPLOSION_IMG;
      boom.style.cssText = 'position:fixed;left:' + x1 + 'px;top:' + y1 + 'px;width:90px;transform:translate(-50%,-50%);z-index:901;pointer-events:none;animation:atomicFlash .55s ease-out forwards;';
      document.body.appendChild(boom); setTimeout(function () { boom.remove(); }, 580);
      bossEl.classList.remove('mon-boss-hit'); void bossEl.offsetWidth; bossEl.classList.add('mon-boss-hit');
    }, anim ? 920 : 0);
  }
  // shared monsters refresh faster so other players' ships and hits appear live
  setInterval(function () {
    if ((window.MON_SCOPE || 'solo') === 'solo' || !screen.classList.contains('visible') || inFlight) return;
    fetchTribeMonster().then(function (ms) { if (ms && screen.classList.contains('visible') && !inFlight) applyMonsterState(ms, true); });
  }, 2000);
  // other members' hits show up while you're in the arena
  setInterval(function () {
    if ((window.MON_SCOPE || 'solo') !== 'solo') return;
    if (!screen.classList.contains('visible') || inFlight) return;
    fetchTribeMonster().then(function (ms) { if (ms && screen.classList.contains('visible') && !inFlight) applyMonsterState(ms, true); });
  }, 5000);

  /* ---------- اصلاح السفينه: toolbox page, repairs the real ship ---------- */
  window.monOpenRepair = function () {
    var ship = liveShip(); if (!ship) return;
    var items = STATE.repairItems || {};
    var owned = Object.keys(REPAIR_DEFS).filter(function (key) { return (items[key] || 0) > 0; });
    var body = document.getElementById('repairMenuBody');
    body.style.background = '#F2E9D8';
    var rows = owned.map(function (key) {
      var r = REPAIR_DEFS[key];
      return '<div class="pk-row" onclick="monConfirmRepair(\'' + key + '\')">' +
          '<div class="pk-img"><img src="' + r.img + '" alt=""></div>' +
          '<div class="pk-info">' +
            '<div class="pk-name">' + r.name + '</div>' +
            '<div class="pk-meta">يستعيد <b>' + r.heal.toLocaleString('en-US') + '</b> من الصحة</div>' +
            '<span class="pk-qty">المتوفر: ' + items[key] + '</span>' +
          '</div>' +
          '<span class="pk-act">استخدام</span>' +
        '</div>';
    }).join('');
    body.innerHTML = pkPage('صناديق الأدوات', pkShipLine(ship.id, 'إصلاح'), rows, 'ليس لديك صناديق أدوات', 'monBackToArena()');
    showScreen('repairMenuScreen');
  };
  window.monConfirmRepair = function (key) {
    document.getElementById('sbcTitle').textContent = 'استخدام؟';
    document.getElementById('sbcBtns').innerHTML =
      '<div style="margin:0 10px 10px;">' +
        sbcRow("monDoRepair('" + key + "')", 'موافق') +
        sbcRow('', 'إلغاء', true) +
      '</div>';
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  };
  window.monDoRepair = async function (key) {
    var ship = liveShip(); if (!ship) { backToArena(); return; }
    await doRepairConfirmed(ship.id, key);        // the game's real repair (server-side, spends the toolbox)
    var msgOpen = sbcOpen();                       // keep any message it showed (e.g. السفينة بصحة كاملة)
    showScreen('monsterScreen'); window.monFxResize();
    updateShipHp();
    if (!msgOpen) armStart();
  };

  /* ---------- open / close ---------- */
  window.openMonsterArena = function (scope) {
    try { window.monClearOthers(); } catch (e) {}
    if (opening) return;
    if (!scope) { monChooseScope(); return; }
    if (window.MON_SCOPE !== scope) { STATE.monster = null; MON_KIND = null; }
    window.MON_SCOPE = scope;                                    // already loading (double tap)
    opening = true;
    window.monStopAttacks(); window.monFxReset(); hideShip();
    hitCount = 0; thunderPending = false; inFlight = false; thunderHealth = null;
    // v188: the spinner shows on the ocean first; the arena opens only once the server has
    // answered, already showing the right monster (or none if he's beaten) — nothing pops or fades in front of you
    showFullLoadingOverlay();
    function enter(ms) {
      opening = false;
      hideFullLoadingOverlay();
      if (ms && ms.schedule && !ms.schedule.open) {        // server schedule: the monster is away
        var at = ms.schedule.opensAt, txt = 'وحش السيرفر غير متاح الآن';
        if (at) { var left = Math.max(0, at - (Date.now() + MON_SERVER_OFFSET)), h = Math.floor(left / 3600000), m = Math.ceil((left % 3600000) / 60000);
          txt += ' — يظهر بعد ' + (h ? h + ' ساعة و' : '') + m + ' دقيقة'; }
        showSbcMessage(txt); return;
      }
      defeated = false;
      var cached = (STATE.monster && STATE.monster.tribeId === STATE.tribeId) ? STATE.monster : { tribeId: STATE.tribeId, kind: 'thunder', hp: null, defeated: false };
      applyMonsterState(ms || cached, false);
      ['monBoss', 'monBar'].forEach(function (id) {             // no fade when he's already gone
        var el = document.getElementById(id);
        el.style.transition = 'none'; el.offsetWidth; el.style.transition = '';
      });
      showScreen('monsterScreen');
      window.monFxResize();
      if (defeated && !chosen) showDefeatedPopup();             // straight away, not the "choose a ship" popup
      else armStart();
    }
    loadTribeMonster().then(enter, function () { enter(null); });
  };
  function monChooseScope() {               // which monster: solo, tribe-shared or server-wide
    var old = document.getElementById('monScopePick'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'monScopePick';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;';
    var opts = [['server', 'وحش السيرفر', 'كل اللاعبين يهاجمونه معاً'], ['tribe', 'وحش القبيلة', 'أعضاء قبيلتك ضد وحش واحد'], ['solo', 'الوحش الفردي', 'تواجهه وحدك']];
    var box = '<div style="width:min(88vw,330px);background:linear-gradient(#3a2410,#1c1006);border:2px solid #d6a84a;border-radius:18px;padding:16px;text-align:center;font-family:Tajawal,sans-serif;direction:rtl;box-shadow:0 10px 40px rgba(0,0,0,.6)"><div style="color:#ffd879;font-weight:800;font-size:19px;margin-bottom:12px">اختر الوحش</div>';
    opts.forEach(function (o) { box += '<button data-s="' + o[0] + '" style="display:block;width:100%;margin:8px 0;padding:11px;border-radius:12px;border:1px solid #d6a84a;background:linear-gradient(#7a4c16,#4a2a0a);color:#fff3d0;cursor:pointer;font-family:inherit"><b style="font-size:16px">' + o[1] + '</b><br><span style="font-size:12px;opacity:.85">' + o[2] + '</span></button>'; });
    box += '<button data-s="" style="margin-top:6px;background:none;border:none;color:#e9cf9a;font-family:inherit;cursor:pointer">إلغاء</button></div>';
    ov.innerHTML = box;
    ov.addEventListener('click', function (e) { var t = e.target.closest('button'); if (!t && e.target !== ov) return; ov.remove(); if (t && t.dataset.s) window.openMonsterArena(t.dataset.s); });
    document.body.appendChild(ov);
  }
  var opening = false;
  window.closeMonsterArena = function () {
    clearTimeout(startTimer); clearTimeout(giftTimer);
    Array.prototype.forEach.call(arena.querySelectorAll('.mon-missile,.mon-fx-abs,.mon-dmg'), function (el) { el.remove(); });
    window.monStopAttacks(); window.monFxReset(); hideShip();
    hideSbc();
    showScreen('mainScreen');
  };
})();

/* ===== Monster thunder attack: charges in his claw, strikes your ship (after every 2 of your hits) ===== */
var MON_ATTACK = {
  every: 5000,                      // ms between attacks
  firstDelay: 1300,                 // ms after the ship arrives
  from: { x: 0.935, y: 0.565 }      // where the thunder starts on the monster picture (0-1): his right claw
};

(function () {
  var arena   = document.getElementById('monArena');
  var cv      = document.getElementById('monFx');
  var ctx     = cv.getContext('2d');
  var boss    = document.getElementById('monBoss');
  var bossImg = document.getElementById('monBossImg');
  var shipImg = document.getElementById('monShipImg');
  var stage   = document.getElementById('monStage');
  var flash   = document.getElementById('monFlash');
  var dim     = document.getElementById('monDim');
  var reduce  = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var W = 0, H = 0;
  function resize() {
    var r = arena.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  /* timeline (ms) */
  var T_CHARGE = 650, T_GROW = 90, T_HOLD = 1000, T_FADE = 1250, T_HIT = 700,
      T_CRACKLE = 2300,   // electricity stays on the ship until here (1.6 s after the hit)
      T_END = 2400;

  function ease(p) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  var F = null;   // positions measured once per frame
  function measure() {
    var a = arena.getBoundingClientRect(), r = bossImg.getBoundingClientRect(), s = shipImg.getBoundingClientRect();
    var from = MON_KINDS.thunder.from;
    var fx = from.x;
    F = {
      src: { x: r.left - a.left + r.width * fx, y: r.top - a.top + r.height * from.y },
      tgt: { x: s.left - a.left + s.width * 0.5, y: s.top - a.top + s.height * 0.5, w: s.width, h: s.height,
             left: s.left - a.left, top: s.top - a.top },
      boss: { cx: r.left - a.left + r.width * 0.5, cy: r.top - a.top + r.height * 0.45, h: r.height }
    };
  }
  function srcPt() { return F.src; }
  function tgtPt() { return F.tgt; }

  /* jagged lightning path (midpoint displacement) */
  function makeBolt(x1, y1, x2, y2, rough, iters) {
    var pts = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
    var off = Math.hypot(x2 - x1, y2 - y1) * rough;
    for (var it = 0; it < iters; it++) {
      var n = [pts[0]];
      for (var i = 0; i < pts.length - 1; i++) {
        var p = pts[i], q = pts[i + 1];
        var dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, o = rnd(-1, 1) * off;
        n.push({ x: (p.x + q.x) / 2 - dy / l * o, y: (p.y + q.y) / 2 + dx / l * o });
        n.push(q);
      }
      pts = n; off *= 0.52;
    }
    return pts;
  }
  function makeStrike(s, g) {
    var main = makeBolt(s.x, s.y, g.x, g.y, 0.2, 6), branches = [];
    var len = Math.hypot(g.x - s.x, g.y - s.y), ang = Math.atan2(g.y - s.y, g.x - s.x);
    var nb = 2 + Math.floor(Math.random() * 3);
    for (var i = 0; i < nb; i++) {
      var idx = Math.floor(rnd(0.15, 0.75) * main.length), p = main[idx];
      var a = ang + (Math.random() < 0.5 ? -1 : 1) * rnd(0.35, 0.8), bl = len * rnd(0.12, 0.3);
      branches.push({ at: idx / main.length, pts: makeBolt(p.x, p.y, p.x + Math.cos(a) * bl, p.y + Math.sin(a) * bl, 0.25, 4) });
    }
    return { main: main, branches: branches };
  }

  function path(pts, upto) {
    var n = Math.max(2, Math.ceil(pts.length * upto));
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < n && i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
  function drawBolt(b, a, grow, k) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    var layers = [
      { w: 22,  c: 'rgba(110,90,255,' + (0.12 * a) + ')' },
      { w: 11,  c: 'rgba(80,170,255,' + (0.22 * a) + ')' },
      { w: 4.5, c: 'rgba(90,225,255,' + (0.9 * a) + ')' },
      { w: 1.8, c: 'rgba(255,255,255,' + a + ')' }
    ];
    layers.forEach(function (L) {
      ctx.strokeStyle = L.c;
      ctx.lineWidth = L.w * k; path(b.main, grow);
      ctx.lineWidth = L.w * k * 0.5;
      b.branches.forEach(function (br) { if (grow > br.at) path(br.pts, 1); });
    });
    ctx.restore();
  }
  function drawOrb(p, r, a) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.6);
    g.addColorStop(0,    'rgba(255,255,255,' + a + ')');
    g.addColorStop(0.18, 'rgba(195,245,255,' + a + ')');
    g.addColorStop(0.45, 'rgba(80,200,255,'  + (0.55 * a) + ')');
    g.addColorStop(1,    'rgba(70,90,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* particles */
  var motes = [], sparks = [], rings = [];
  var A = null, running = false, last = 0;

  function impact(g, k) {
    flash.style.setProperty('--mon-fx', (g.x / W * 100) + '%');
    flash.style.setProperty('--mon-fy', (g.y / H * 100) + '%');
    [[flash, 'mon-go'], [stage, 'mon-shake'], [shipImg, 'mon-hit']].forEach(function (e) {
      e[0].classList.remove(e[1]); void e[0].offsetWidth; e[0].classList.add(e[1]);
    });
    rings.push({ x: g.x, y: g.y, t0: performance.now(), k: k });
    for (var i = 0; i < 26; i++) {
      var a = rnd(0, Math.PI * 2), sp = rnd(0.05, 0.2) * k;
      sparks.push({ x: g.x, y: g.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.05 * k, life: 0, max: rnd(300, 600) });
    }
    if (window.monOnMonsterAttack) window.monOnMonsterAttack(window.monGetShip && window.monGetShip());   // hook for damage later
  }

  function drawAttack(t, now, dt) {
    var s = srcPt(), g = tgtPt(), k = A.k;

    /* sky darkens while he charges, clears after the strike */
    if (!A.undim && t >= T_CHARGE) { A.undim = true; dim.classList.remove('mon-on'); }

    /* energy gathering into his claw */
    if (t < T_CHARGE - 60 && Math.random() < 0.8) motes.push({ ang: rnd(0, Math.PI * 2), d: rnd(34, 70) * k, life: 0, max: rnd(260, 420) });

    var cp = t < T_CHARGE ? ease(t / T_CHARGE) : 1;
    var auraA = t < T_CHARGE ? cp : t < 1100 ? 1 - (t - T_CHARGE) / 450 : 0;
    if (auraA > 0) {
      var br = F.boss;
      var au = ctx.createRadialGradient(br.cx, br.cy, 0, br.cx, br.cy, br.h * 0.6);
      au.addColorStop(0, 'rgba(80,200,255,' + (0.16 * auraA) + ')'); au.addColorStop(1, 'rgba(80,200,255,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = au;
      ctx.fillRect(br.cx - br.h * 0.6, br.cy - br.h * 0.6, br.h * 1.2, br.h * 1.2); ctx.restore();
    }
    var orbA = t < T_CHARGE ? cp : t < 1100 ? 1 - (t - T_CHARGE) / 450 : 0;
    if (orbA > 0) drawOrb(s, k * (4 + 16 * cp) * (1 + 0.08 * Math.sin(t / 28)), orbA);

    /* the strike */
    if (t >= T_CHARGE && t < T_FADE) {
      if (!A.bolt || now - A.boltAt > 55) { A.bolt = makeStrike(s, g); A.boltAt = now; }
      var grow = Math.min(1, (t - T_CHARGE) / T_GROW);
      var a = t < T_HOLD ? rnd(0.75, 1) : Math.max(0, 1 - (t - T_HOLD) / (T_FADE - T_HOLD)) * rnd(0.55, 1);
      drawBolt(A.bolt, a, grow, k);
    }
    if (!A.hit && t >= T_HIT) { A.hit = true; impact(g, k); }

    /* electricity crawling over the ship */
    if (A.hit && t < T_CRACKLE) {
      if (!A.crk || now - A.crkAt > 70) {
        A.crk = [];
        for (var i = 0; i < 3; i++) {
          var x1 = g.left + rnd(0.1, 0.9) * g.w, y1 = g.top + rnd(0.35, 0.85) * g.h;
          var x2 = x1 + rnd(-0.25, 0.25) * g.w, y2 = y1 + rnd(-0.2, 0.2) * g.h;
          A.crk.push({ main: makeBolt(x1, y1, x2, y2, 0.35, 4), branches: [] });
        }
        A.crkAt = now;
      }
      var cf = (t - T_HIT) / (T_CRACKLE - T_HIT);           // 0 → 1
      var ca = cf < 0.55 ? 1 : 1 - (cf - 0.55) / 0.45;        // full strength, then fades out
      A.crk.forEach(function (c) { drawBolt(c, ca * rnd(0.5, 1), 1, k * 0.45); });
    }
  }

  function drawParticles(now, dt) {
    var s = srcPt();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    motes = motes.filter(function (m) {
      m.life += dt; var p = m.life / m.max; if (p >= 1) return false;
      var d = m.d * (1 - ease(p));
      var x = s.x + Math.cos(m.ang) * d, y = s.y + Math.sin(m.ang) * d;
      ctx.fillStyle = 'rgba(160,240,255,' + (0.9 * (1 - p * 0.4)) + ')';
      ctx.beginPath(); ctx.arc(x, y, 1.6 * A_k(), 0, Math.PI * 2); ctx.fill();
      return true;
    });
    sparks = sparks.filter(function (p) {
      p.life += dt; var f = p.life / p.max; if (f >= 1) return false;
      p.vy += 0.0004 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.strokeStyle = 'rgba(200,245,255,' + (1 - f) + ')'; ctx.lineWidth = 1.6 * A_k();
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 40, p.y - p.vy * 40); ctx.stroke();
      return true;
    });
    rings = rings.filter(function (r) {
      var f = (now - r.t0) / 750; if (f >= 1) return false;
      var e = ease(f);
      var gl = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, r.k * 60);
      gl.addColorStop(0, 'rgba(210,245,255,' + (0.7 * (1 - f)) + ')'); gl.addColorStop(1, 'rgba(80,160,255,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(r.x, r.y, r.k * 60, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(140,230,255,' + (1 - f) + ')'; ctx.lineWidth = 3 * r.k * (1 - f);
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.k * (10 + 80 * e), r.k * (5 + 34 * e), 0, 0, Math.PI * 2); ctx.stroke();
      return true;
    });
    ctx.restore();
  }
  function A_k() { return Math.max(0.8, Math.min(1.6, W / 390)); }

  function frame(now) {
    var dt = Math.min(50, now - last || 16); last = now;
    ctx.clearRect(0, 0, W, H);
    measure();
    if (A) {
      var t = now - A.t0;
      drawAttack(t, now, dt);
      if (t > T_END) A = null;
    }
    drawParticles(now, dt);
    if (A || motes.length || sparks.length || rings.length) requestAnimationFrame(frame);
    else { running = false; ctx.clearRect(0, 0, W, H); }
  }

  function attack() {
    if (A || document.hidden || !document.getElementById('monsterScreen').classList.contains('visible')) return;
    if (!window.monGetShip || !window.monGetShip() || (window.monIsDefeated && window.monIsDefeated())) return;
    A = { t0: performance.now(), k: A_k(), bolt: null, boltAt: 0, hit: false, crk: null, crkAt: 0, undim: false };
    dim.classList.add('mon-on');
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  }

  var firstTimer = null, loopTimer = null;
  window.monStartAttacks = function () {
    clearTimeout(firstTimer); clearInterval(loopTimer);
    firstTimer = setTimeout(function () {
      attack();
      loopTimer = setInterval(attack, MON_ATTACK.every);
    }, MON_ATTACK.firstDelay);
  };
  window.monStopAttacks = function () { clearTimeout(firstTimer); clearInterval(loopTimer); };
  window.monAttackNow = attack;
  window.monIsAttacking = function () { return !!A; };
  window.monFxResize = resize;
  window.monFxReset = function () {
    A = null; motes = []; sparks = []; rings = [];
    dim.classList.remove('mon-on');
    ctx.clearRect(0, 0, W, H);
  };
})();


/* ===== v181: the dragon's fire attack — fire gathers in his mouth, a fireball arcs onto your ship, the ship burns ===== */
(function () {
  var arena = document.getElementById('monArena'), cv = document.getElementById('monFireFx'), ctx = cv.getContext('2d');
  var bossImg = document.getElementById('monBossImg'), shipImg = document.getElementById('monShipImg');
  var stage = document.getElementById('monStage'), flash = document.getElementById('monFireFlash'), dim = document.getElementById('monFireDim');
  var W = 0, H = 0;
  function resize() {
    var r = arena.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize); resize();

  var T_CHARGE = 800, T_FLY = 560, T_HIT = T_CHARGE + T_FLY, T_BURN = T_HIT + 1700, T_END = T_BURN + 600;
  function sprite(stops, size) {                 // soft pre-drawn glow (much cheaper than blur on phones)
    var c = document.createElement('canvas'); c.width = c.height = size;
    var x = c.getContext('2d'), gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
    x.fillStyle = gr; x.fillRect(0, 0, size, size); return c;
  }
  var SP = {
    hot:   sprite([[0, 'rgba(255,255,235,1)'], [0.25, 'rgba(255,230,140,.95)'], [0.55, 'rgba(255,150,40,.55)'], [1, 'rgba(255,90,0,0)']], 64),
    mid:   sprite([[0, 'rgba(255,200,90,.95)'], [0.4, 'rgba(255,120,20,.7)'], [1, 'rgba(200,40,0,0)']], 64),
    cool:  sprite([[0, 'rgba(230,70,10,.8)'], [0.5, 'rgba(150,25,0,.45)'], [1, 'rgba(90,10,0,0)']], 64),
    smoke: sprite([[0, 'rgba(40,30,28,.55)'], [0.6, 'rgba(30,22,20,.25)'], [1, 'rgba(20,15,15,0)']], 64)
  };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function ease(p) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3); }
  var F = null;
  function measure() {
    var a = arena.getBoundingClientRect(), r = bossImg.getBoundingClientRect(), s = shipImg.getBoundingClientRect(), fr = MON_KINDS.dragon.from;
    F = { mouth: { x: r.left - a.left + r.width * fr.x, y: r.top - a.top + r.height * fr.y },
          boss: { cx: r.left - a.left + r.width * 0.5, cy: r.top - a.top + r.height * 0.35, h: r.height },
          ship: { x: s.left - a.left + s.width * 0.5, y: s.top - a.top + s.height * 0.55, w: s.width, h: s.height, left: s.left - a.left, top: s.top - a.top } };
  }
  var P = [], A = null, running = false, last = 0;
  function kk() { return Math.max(0.8, Math.min(1.6, W / 390)); }
  function addFire(x, y, vx, vy, size, life) { P.push({ t: 'fire', x: x, y: y, vx: vx, vy: vy, s: size, life: 0, max: life }); }
  function addSmoke(x, y, vx, vy, size, life) { P.push({ t: 'smoke', x: x, y: y, vx: vx, vy: vy, s: size, life: 0, max: life }); }
  function addEmber(x, y, vx, vy, life) { P.push({ t: 'ember', x: x, y: y, vx: vx, vy: vy, life: 0, max: life }); }
  function bezier(p0, p1, p2, t) { var u = 1 - t; return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y }; }

  function impact(K) {
    var s = F.ship;
    flash.style.setProperty('--drg-fx', (s.x / W * 100) + '%'); flash.style.setProperty('--drg-fy', (s.y / H * 100) + '%');
    [[flash, 'drg-go'], [stage, 'drg-shake'], [shipImg, 'drg-hit']].forEach(function (e) {
      e[0].classList.remove(e[1]); void e[0].offsetWidth; e[0].classList.add(e[1]);
    });
    for (var i = 0; i < 34; i++) { var a = rnd(0, Math.PI * 2), sp = rnd(0.05, 0.22) * K;
      addFire(s.x, s.y, Math.cos(a) * sp, Math.sin(a) * sp - 0.05 * K, rnd(18, 40) * K, rnd(350, 750)); }
    for (var j = 0; j < 26; j++) { var b = rnd(-Math.PI, 0), v = rnd(0.12, 0.38) * K;
      addEmber(s.x, s.y, Math.cos(b) * v, Math.sin(b) * v, rnd(500, 1100)); }
    for (var m = 0; m < 8; m++) addSmoke(s.x + rnd(-20, 20) * K, s.y, rnd(-0.02, 0.02) * K, rnd(-0.06, -0.03) * K, rnd(30, 50) * K, rnd(900, 1500));
    A.ring = performance.now();
    if (window.monOnMonsterAttack) window.monOnMonsterAttack(window.monGetShip && window.monGetShip());   // saved damage to your ship
  }

  function drawAttack(t, now) {
    var K = A.k, m = F.mouth, s = F.ship;
    if (t < T_CHARGE + 80) {
      var cp = ease(t / T_CHARGE);
      if (Math.random() < 0.9) P.push({ t: 'suck', ang: rnd(0, Math.PI * 2), d: rnd(30, 70) * K, life: 0, max: rnd(300, 450) });
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22 * cp;
      var br = F.boss; ctx.drawImage(SP.cool, br.cx - br.h * 0.7, br.cy - br.h * 0.7, br.h * 1.4, br.h * 1.4);
      ctx.globalAlpha = 1; var orb = (6 + 22 * cp) * K * (1 + 0.1 * Math.sin(t / 25));
      ctx.drawImage(SP.mid, m.x - orb * 1.6, m.y - orb * 1.6, orb * 3.2, orb * 3.2);
      ctx.drawImage(SP.hot, m.x - orb, m.y - orb, orb * 2, orb * 2);
      ctx.restore();
    }
    if (!A.undim && t >= T_HIT) { A.undim = true; dim.classList.remove('drg-on'); }
    if (t >= T_CHARGE && t < T_HIT) {
      var f = (t - T_CHARGE) / T_FLY, p = f * f * (3 - 2 * f);
      var ctrl = { x: (m.x + s.x) / 2, y: Math.min(m.y, s.y) - 70 * K };
      var pos = bezier(m, ctrl, s, p), prev = bezier(m, ctrl, s, Math.max(0, p - 0.04));
      var vx = pos.x - prev.x, vy = pos.y - prev.y;
      for (var i = 0; i < 5; i++) addFire(pos.x + rnd(-6, 6) * K, pos.y + rnd(-6, 6) * K, -vx * 0.004 + rnd(-0.02, 0.02), -vy * 0.004 + rnd(-0.03, 0.01), rnd(16, 30) * K, rnd(220, 420));
      if (Math.random() < 0.5) addSmoke(pos.x, pos.y, rnd(-0.01, 0.01), rnd(-0.04, -0.01), rnd(14, 24) * K, rnd(500, 800));
      if (Math.random() < 0.4) addEmber(pos.x, pos.y, rnd(-0.08, 0.08), rnd(-0.08, 0.04), rnd(300, 600));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var R = 26 * K * (1 + 0.08 * Math.sin(t / 20));
      ctx.drawImage(SP.mid, pos.x - R * 1.7, pos.y - R * 1.7, R * 3.4, R * 3.4);
      ctx.drawImage(SP.hot, pos.x - R, pos.y - R, R * 2, R * 2);
      ctx.restore();
    }
    if (!A.hit && t >= T_HIT) { A.hit = true; impact(K); }
    if (A.hit && t < T_BURN) {
      var bf = (t - T_HIT) / (T_BURN - T_HIT), rate = bf < 0.6 ? 1 : 1 - (bf - 0.6) / 0.4;
      var n = Math.random() < rate ? 2 : 0;
      for (var q = 0; q < n; q++) addFire(s.left + s.w * rnd(0.15, 0.85), s.top + s.h * rnd(0.45, 0.75), rnd(-0.01, 0.01) * K, rnd(-0.11, -0.05) * K, rnd(10, 22) * K, rnd(450, 800));
      if (Math.random() < 0.18 * rate) addSmoke(s.left + s.w * rnd(0.2, 0.8), s.top + s.h * 0.4, rnd(-0.01, 0.015) * K, rnd(-0.07, -0.04) * K, rnd(20, 34) * K, rnd(1200, 1800));
      if (Math.random() < 0.25 * rate) addEmber(s.left + s.w * rnd(0.2, 0.8), s.top + s.h * 0.5, rnd(-0.04, 0.04), rnd(-0.15, -0.07), rnd(500, 900));
    }
    if (A.ring) {
      var rf = (now - A.ring) / 650;
      if (rf < 1) {
        var e = ease(rf); ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,170,60,' + (1 - rf) + ')'; ctx.lineWidth = 3 * K * (1 - rf);
        ctx.beginPath(); ctx.ellipse(s.x, s.y + s.h * 0.2, K * (12 + 90 * e), K * (5 + 30 * e), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
  }
  function drawParticles(dt) {
    var m = F.mouth;
    ctx.save();
    P = P.filter(function (p) {
      p.life += dt; var f = p.life / p.max; if (f >= 1) return false;
      if (p.t === 'smoke') { p.x += p.vx * dt; p.y += p.vy * dt; var sz = p.s * (1 + f * 1.4);
        ctx.globalAlpha = 0.9 * (1 - f) * Math.min(1, f * 4); ctx.drawImage(SP.smoke, p.x - sz / 2, p.y - sz / 2, sz, sz); }
      return true;
    });
    ctx.globalCompositeOperation = 'lighter';
    P.forEach(function (p) {
      var f = p.life / p.max;
      if (p.t === 'fire') {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 0.00012 * dt;
        var sz = p.s * (1 - f * 0.55), img = f < 0.3 ? SP.hot : f < 0.65 ? SP.mid : SP.cool;
        ctx.globalAlpha = 1 - f * f; ctx.drawImage(img, p.x - sz / 2, p.y - sz / 2, sz, sz);
      } else if (p.t === 'ember') {
        p.vy += 0.0003 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        ctx.globalAlpha = 1 - f; ctx.strokeStyle = 'rgba(255,200,90,1)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 30, p.y - p.vy * 30); ctx.stroke();
      } else if (p.t === 'suck') {
        var d = p.d * (1 - ease(f)), x = m.x + Math.cos(p.ang) * d, y = m.y + Math.sin(p.ang) * d;
        ctx.globalAlpha = 0.9; ctx.drawImage(SP.hot, x - 4, y - 4, 8, 8);
      }
    });
    ctx.restore();
  }
  function frame(now) {
    var dt = Math.min(50, now - last || 16); last = now;
    ctx.clearRect(0, 0, W, H);
    measure();
    if (A) { var t = now - A.t0; drawAttack(t, now); if (t > T_END) A = null; }
    drawParticles(dt);
    if (A || P.length) requestAnimationFrame(frame);
    else { running = false; ctx.clearRect(0, 0, W, H); }
  }
  window.drgAttack = function () {
    if (A || document.hidden || !document.getElementById('monsterScreen').classList.contains('visible')) return;
    if (!window.monGetShip || !window.monGetShip() || (window.monIsDefeated && window.monIsDefeated())) return;
    A = { t0: performance.now(), k: kk(), hit: false, undim: false, ring: 0 };
    dim.classList.add('drg-on');
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  };
  window.drgIsAttacking = function () { return !!A; };
  window.drgResize = resize;
  window.drgReset = function () { A = null; P = []; dim.classList.remove('drg-on'); ctx.clearRect(0, 0, W, H); };
  var ONCE = { drgShipHit: 'drg-hit', drgShake: 'drg-shake', drgFlash: 'drg-go' };   // don't replay when the page comes back
  arena.addEventListener('animationend', function (e) { var c = ONCE[e.animationName]; if (c) e.target.classList.remove(c); });

  // one entry for both monsters: thunder or fire, whoever is in the arena
  var thunderAttack = window.monAttackNow, thunderBusy = window.monIsAttacking, thunderReset = window.monFxReset, thunderResize = window.monFxResize;
  window.monAttackNow   = function () { return MON_KIND === 'dragon' ? window.drgAttack() : thunderAttack(); };
  window.monIsAttacking = function () { return thunderBusy() || !!A; };
  window.monFxReset     = function () { thunderReset(); window.drgReset(); };
  window.monFxResize    = function () { thunderResize(); resize(); };
})();
  
;

var TASK_COIN_IMG = 'https://oceanage2-b0350.web.app/assets/24fcbc6fcc58baad.webp';
var LUCKY_IMG = 'https://oceanage2-b0350.web.app/assets/a25c3d2611e28106.webp';
var SAILOR_IMG = 'https://oceanage2-b0350.web.app/assets/170f6cd9e228984a.webp';
var GUIDE_IMG = 'https://oceanage2-b0350.web.app/assets/92fa9636e6bc8ad2.webp';
var THIEF_IMG = 'https://oceanage2-b0350.web.app/assets/d1d183e4401304af.webp';
var ROBBER_IMG = window.HAMOUR_ROBBER_IMG || '';
var SPY_IMG = window.HAMOUR_SPY_IMG || '';
var POLICE_IMG = 'https://oceanage2-b0350.web.app/assets/5fee993592a76867.webp';

var BG_DAY   = 'https://oceanage2-b0350.web.app/assets/70bd6673f2efb3c6.webp';
var BG_PARIS = 'https://oceanage2-b0350.web.app/assets/9799634f847d2e44.webp';
var BG_SNOW  = 'https://oceanage2-b0350.web.app/assets/083308e631c47ed6.webp';
var BG_NIGHT = 'https://oceanage2-b0350.web.app/assets/399b4efbe4fd4502.webp';
var BG_PARIS2 = 'https://oceanage2-b0350.web.app/assets/fd563e637d727fad.webp';
var BG_ROMAN = 'https://oceanage2-b0350.web.app/assets/dc4820e8e2e01b18.webp';
var BG_WAR = 'https://oceanage2-b0350.web.app/assets/b245cb1328713b60.webp';
var NET_FRAME_1 = 'https://oceanage2-b0350.web.app/assets/d6f90cc4d781b0d4.webp';
var NET_FRAME_2 = 'https://oceanage2-b0350.web.app/assets/1d64f4d964537e39.webp';
var BOAT7_LVL5_NEW_IMG = 'https://oceanage2-b0350.web.app/assets/d6e1235c4fff3bc4.webp';
var BOAT7_LVL5_IMG = 'https://oceanage2-b0350.web.app/assets/3cbe6a03875cab62.webp';
var BOAT7_LVL4_IMG = 'https://oceanage2-b0350.web.app/assets/aa2c1cc884cd6548.webp';
var BOAT7_LVL3_IMG = 'https://oceanage2-b0350.web.app/assets/c9399abf34d6b327.webp';
var BOAT7_UPGRADED_IMG = 'https://oceanage2-b0350.web.app/assets/931ba0b783c67ef4.webp';
var BOAT16_IMG = 'https://oceanage2-b0350.web.app/assets/1516e37480e9599e.webp';
var BOAT15_IMG = 'https://oceanage2-b0350.web.app/assets/afa49b41bfb9b776.webp';
var BOAT14_IMG = 'https://oceanage2-b0350.web.app/assets/82e916b47e035852.webp';
var BOAT13_IMG = 'https://oceanage2-b0350.web.app/assets/ef0b5a5b63825782.webp';
var BOAT12_IMG = 'https://oceanage2-b0350.web.app/assets/51c138f0a534466a.webp';
var BOAT11_IMG = 'https://oceanage2-b0350.web.app/assets/2bd19b341c540074.webp';
var BOAT10_IMG = 'https://oceanage2-b0350.web.app/assets/c3966c85aaeadc36.webp';
var BOAT9_IMG = 'https://oceanage2-b0350.web.app/assets/f6ef59655d4ae3dc.webp';
var BOAT8_IMG = 'https://oceanage2-b0350.web.app/assets/76ffabfb4db4c4b2.webp';
var BOAT7_IMG = 'https://oceanage2-b0350.web.app/assets/b619de306989badd.webp';
var BOAT6_IMG = 'https://oceanage2-b0350.web.app/assets/165454252f713f22.webp';
var BOAT5_IMG = 'https://oceanage2-b0350.web.app/assets/90c02dd0d9140c4d.webp';
var USERNAME_PLATE_IMG = 'https://oceanage2-b0350.web.app/assets/e5b89b68c0709295.webp';
var SHIP_SLOT_IMG = "https://oceanage2-b0350.web.app/assets/f7011d6caf1daf38.webp";

var BOAT4_IMG = 'https://oceanage2-b0350.web.app/assets/9e4e2df9c693d6e6.webp';
var BOAT1_IMG = 'https://oceanage2-b0350.web.app/assets/9c0b7050f7fbfb5b.webp';
var BOAT2_IMG = 'https://oceanage2-b0350.web.app/assets/0eedbae25f9e6a6f.webp';
var BOAT3_IMG = 'https://oceanage2-b0350.web.app/assets/5ec15f5dd39f45a0.webp';

// ══ BOAT DEFINITIONS ══════════════════════════════════════
var HURRICANE_SHIP_IMG = 'https://oceanage2-b0350.web.app/assets/560ffa7a29722801.webp';
var FIRE_SHIP_LVL3_IMG = 'https://oceanage2-b0350.web.app/assets/80fe0838ee129ede.webp';
var LIGHTNING_LVL3_IMG = 'https://oceanage2-b0350.web.app/assets/58eed25ebc70ee34.webp';
var LIGHTNING_LVL2_IMG = 'https://oceanage2-b0350.web.app/assets/efb45741545eab7b.webp';
var FIRE_SHIP_LVL2_IMG = 'https://oceanage2-b0350.web.app/assets/98d9073b628c59a1.webp';
var HURRICANE_LVL2_IMG = 'https://oceanage2-b0350.web.app/assets/cb7cfdd58deb99bc.webp';
var HURRICANE_LVL3_IMG = 'https://oceanage2-b0350.web.app/assets/e722d575ca5223de.webp';
var FIRE_SHIP_IMG = 'https://oceanage2-b0350.web.app/assets/2e31458803249494.webp';
var LIGHTNING_SHIP_IMG = 'https://oceanage2-b0350.web.app/assets/b6143f28027cf032.webp';
var ARROW_UP_IMG = 'https://oceanage2-b0350.web.app/assets/017b8e22e7e2593b.webp';
var ARROW_DOWN_IMG = 'https://oceanage2-b0350.web.app/assets/832482bc7af6a116.webp';
var GEM_TOPAZ_IMG = 'https://oceanage2-b0350.web.app/assets/a8c0f917423772a1.webp';
var GEM_RUBY_IMG = 'https://oceanage2-b0350.web.app/assets/d37cd1be999c5c7c.webp';
var GEM_EMERALD_IMG = 'https://oceanage2-b0350.web.app/assets/a9f9bfa940bfd5d7.webp';
const BOAT_TYPES = {
  hurricane: {
    name: 'الإعصار',
    capacity: 50000,
    fishingTimeMs: 2280000, // lvl1 base; see getBoatFishingTime() for per-level scaling
    cost: 50000000,
    max: 1,
    width: '30%',
    img: HURRICANE_SHIP_IMG,
    hasWhiteBg: true,
    fishTypes: ['sardines', 'molamola'],
    desc: 'سفينة الإعصار — سفينة حصرية للقبيلة. تصطاد الساردين وسمك شمس المحيط (مولا مولا).',
    stats: ['🐟 ساردين + شمس المحيط مولا مولا', '📦 السعة: 50,000', '⏱ الرحلة: 1.5 دقيقة']
  },
  // v192: rental-only ship (استئجار سفينة) — base الإعصار model, not sold in the market
  hurricaneMax: {
    name: 'الإعصار (المستوى الاخير)',
    capacity: 200000,
    fishingTimeMs: 5400000,
    cost: 0,
    max: 1,
    width: '30%',
    img: HURRICANE_SHIP_IMG,
    hasWhiteBg: true,
    fishTypes: ['sardines', 'molamola'],
    desc: 'الإعصار (المستوى الاخير) — سفينة للاستئجار لمدة 24 ساعة. تصطاد الساردين وسمك شمس المحيط.',
    stats: ['🐟 ساردين + شمس المحيط مولا مولا', '📦 السعة: 200,000', '⏱ الرحلة: 90 دقيقة']
  },
  fireship: {
    name: 'النار',
    capacity: 50000,
    fishingTimeMs: 2280000, // lvl1 base; see getBoatFishingTime() for per-level scaling
    cost: 50000000,
    max: 1,
    width: '30%',
    img: FIRE_SHIP_IMG,
    hasWhiteBg: true,
    fishTypes: ['sardines', 'leapingTuna'],
    desc: 'سفينة النار — سفينة حصرية للقبيلة. تصطاد الساردين والتونة الوثابة.',
    stats: ['🐟 ساردين + التونة الوثابة', '📦 السعة: 50,000', '⏱ الرحلة: 1.5 دقيقة']
  },
  lightning: {
    name: 'البرق',
    capacity: 50000,
    fishingTimeMs: 2280000, // lvl1 base; see getBoatFishingTime() for per-level scaling
    cost: 50000000,
    max: 1,
    width: '30%',
    img: LIGHTNING_SHIP_IMG,
    hasWhiteBg: true,
    fishTypes: ['sardines', 'giantMackerel'],
    desc: 'سفينة البرق — سفينة حصرية للقبيلة. تصطاد الساردين والمكاريل.',
    stats: ['🐟 ساردين + المكاريل', '📦 السعة: 50,000', '⏱ الرحلة: 1.5 دقيقة']
  },
  basic: {
    name: 'قارب',
    capacity: 100,
    intervalMs: 900,   // 1 fish per 900ms → 100 fish = 1m30s
    fishingTimeMs: 90000, // 1m30s (matches intervalMs × capacity)
    cost: 150,
    max: 3,
    width: '17%',
    img: 'https://oceanage2-b0350.web.app/assets/c47750f3520a9a3b.webp',
    hasWhiteBg: true,
    desc: 'A simple wooden rowboat. Catches sardines steadily.',
    stats: ['🐟 Capacity: 100 sardines', '⏱ Speed: Fast']
  },
  trawler: {
    name: 'مركب',
    capacity: 450,
    intervalMs: 1200,
    fishingTimeMs: 240000,
    cost: 2700,
    max: 3,
    width: '23%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['sardines', 'flatfish'],
    desc: 'A large red fishing trawler.',
    stats: ['🐟 Capacity: 1000 sardines', '⏱ Speed: Very Slow']
  },
  xship: {
    name: 'سفينة صيد',
    capacity: 3600,
    intervalMs: 1000,   // 1 fish per second → 3600 fish in 60 mins... we use bulk catch
    fishingTimeMs: 960000, // 16 minutes total trip
    cost: 58000,
    max: 3,
    width: '26%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['shrimp', 'sturgeon'],
    desc: 'سفينة صيد كبيرة. تصطاد الروبيان والحفش.',
    stats: ['🦐 Shrimp & Sturgeon (50/50)', '⏱ Trip: 1 minute', '📦 Capacity: 3600']
  },
  advanced: {
    name: 'لنش',
    capacity: 225,
    intervalMs: 600,   // 1 fish per 600ms — slower
    fishingTimeMs: 180000,
    cost: 900,
    max: 3,
    width: '18%',
    img: 'https://oceanage2-b0350.web.app/assets/3c08c76142defd98.webp',
    hasWhiteBg: true,
    desc: 'A motorised wooden boat. Hauls far more sardines but fishes at a slower pace.',
    stats: ['🐟 Capacity: 300 sardines', '⏱ Speed: Slow']
  },
  speedBoat: {
    name: 'مركب سريع',
    capacity: 1200,
    fishingTimeMs: 420000,
    cost: 9000,
    max: 3,
    width: '20%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['tuna', 'kingfish'],
    desc: 'مركب سريع. يصطاد التونا.',
    stats: ['🐟 تونا', '⏱ Trip: 45 sec', '📦 Capacity: 1200']
  },
  bigFishingBoat: {
    name: 'سفينة صيد كبيرة',
    capacity: 4500,
    fishingTimeMs: 1080000,
    cost: 250000,
    max: 3,
    width: '24%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['salmon', 'lobster'],
    desc: 'سفينة صيد كبيرة. تصطاد السلمون والكركند.',
    stats: ['🐟 سلمون / 🦞 كركند', '⏱ Trip: 1.7 min', '📦 Capacity: 4500']
  },
  ambush: {
    name: 'مركب كمين',
    capacity: 3800,
    fishingTimeMs: 1020000,
    cost: 260000,
    max: 3,
    width: '22%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['lobster', 'salmon', 'tuna', 'crab'],
    desc: 'مركب كمين. يكتشف أنواعاً نادرة من الأسماك.',
    stats: ['🦞 جراد / 🐟 سلمون / تونا / 🦀 كابوريا', '⏱ Trip: 1.5 min', '📦 Capacity: 3800']
  },
  yacht: {
    name: 'يخت',
    capacity: 5400,
    fishingTimeMs: 1200000,
    cost: 520000,
    max: 3,
    width: '24%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['silver', 'shour', 'salmon'],
    desc: 'يخت فاخر. يصطاد سمك سلور والشعور والسلمون.',
    stats: ['🐟 سلور / شعور / سلمون', '⏱ Trip: 2 minutes', '📦 Capacity: 5500']
  },
  advancedVessel: {
    name: 'مركب متقدم',
    capacity: 10800,
    fishingTimeMs: 1320000,
    cost: 1000000,
    max: 3,
    width: '28%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['seaSnake', 'tuna'],
    desc: 'مركب متقدم. يصطاد ثعبان البحر والتونا.',
    stats: ['🐍 ثعبان البحر / 🐟 تونا', '⏱ Trip: 2.5 minutes', '📦 Capacity: 10800']
  },
  iceBoat: {
    name: 'مركب ثلجي',
    capacity: 12800,
    fishingTimeMs: 1380000,
    cost: 2500000,
    max: 3,
    width: '26%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['carp', 'cod'],
    desc: 'مركب ثلجي. يصطاد الشبوط وسمك القد.',
    stats: ['🐠 شبوط / 🐡 قد', '⏱ Trip: 3.3 min', '📦 Capacity: 12800']
  },
  navalExpo: {
    name: 'معرض البحرية',
    capacity: 27000,
    fishingTimeMs: 1920000,
    cost: 10000000,
    max: 3,
    width: '28%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['shark', 'cod', 'carp'],
    desc: 'سفينة معرض البحرية. تصطاد القرش والحبار والشبوط.',
    stats: ['🦈 سمك القرش / 🦑 حبار / 🐠 شبوط', '⏱ Trip: 4 minutes', '📦 Capacity: 27000']
  },
  dredger: {
    name: 'حفارة',
    capacity: 10800,
    fishingTimeMs: 1500000,
    cost: 4000000,
    max: 3,
    width: '28%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['squid', 'cod', 'starfish'],
    desc: 'حفارة بحرية. تصطاد الشبوط وسمك القد.',
    stats: ['🐟 الشبوط / سمك القد', '⏱ Trip: 3 minutes', '📦 Capacity: 10800']
  },
  researchCenter: {
    name: 'مركز ابحاث السفن',
    capacity: 21600,
    fishingTimeMs: 1560000,
    cost: 60000000,
    max: 3,
    width: '28%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['jellyfish', 'cod', 'seaDevil'],
    desc: 'مركز ابحاث متقدم. يكتشف أنواعاً نادرة.',
    stats: ['🐠 شبوط / 🐡 قد', '⏱ Trip: 4.5 min', '📦 Capacity: 21600']
  },
  submarine: {
    name: 'غواصه',
    upgradable: true,
    maxUpgradeLevel: 6,
    capacity: 35000,
    fishingTimeMs: 2100000, // lvl1 base; see getBoatFishingTime() for per-level scaling
    cost: 80000000,
    max: 1,
    width: '28%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['krill', 'sawfish', 'wildfish'],
    desc: 'غواصة تغوص في أعماق المحيط لصيد أنواع نادرة.',
    stats: ['🐉 أسماك نادرة', '⏱ Trip: 5 minutes', '📦 Capacity: 5000']
  },
  schooner: {
    name: 'سفينة شراعيه',
    capacity: 2400,
    fishingTimeMs: 780000,
    cost: 48000,
    max: 3,
    width: '24%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['salmon', 'hamour'],
    desc: 'سفينة شراعية كبيرة. تصطاد السلمون والهامور.',
    stats: ['🐟 Salmon & هامور (50/50)', '⏱ Trip: 1.5 min', '📦 Capacity: 2400']
  },
  sailboat: {
    name: 'مركب شراعي',
    capacity: 1800,
    fishingTimeMs: 600000,
    cost: 34000,
    max: 3,
    width: '22%',
    img: null,
    hasWhiteBg: true,
    fishTypes: ['oyster', 'hamour'],
    desc: 'مركب شراعي كلاسيكي. يصطاد المحار.',
    stats: ['🦪 Fish: Oyster', '⏱ Trip: 2 minutes', '📦 Capacity: 1800']
  }
};

// ══ GLOBAL STATE ══════════════════════════════════════════
BOAT_TYPES.trawler.img = BOAT3_IMG;
BOAT_TYPES.advanced.img = BOAT2_IMG;
BOAT_TYPES.basic.img = BOAT1_IMG;
BOAT_TYPES.xship.img = BOAT4_IMG;
BOAT_TYPES.sailboat.img = BOAT5_IMG;
BOAT_TYPES.schooner.img = BOAT6_IMG;
BOAT_TYPES.submarine.img = BOAT7_IMG;
BOAT_TYPES.dredger.img = BOAT8_IMG;
BOAT_TYPES.navalExpo.img = BOAT9_IMG;
BOAT_TYPES.iceBoat.img = BOAT15_IMG;
BOAT_TYPES.researchCenter.img = BOAT16_IMG;
BOAT_TYPES.advancedVessel.img = BOAT10_IMG;
BOAT_TYPES.yacht.img = BOAT11_IMG;
BOAT_TYPES.ambush.img = BOAT12_IMG;
BOAT_TYPES.bigFishingBoat.img = BOAT13_IMG;
BOAT_TYPES.speedBoat.img = BOAT14_IMG;
const STATE = {
  username: 'اللاعب',
  _coins: 1000000000,
  peakCoins: 0,
  balance: 0,
  gems: { topaz: 0, ruby: 0, emerald: 0 },
  sardines: 0,
  sardinesFreshness: 100,
  sardinesPrice: 1.75,
  sardinesPriceHistory: [1.75],
  sardinesPriceMin: 0.4,
  sardinesPriceMax: 2.9,
  sardinesNextBid: 0,
  shrimp: 0,
  shrimpPrice: 2.50,
  shrimpPriceHistory: [2.50],
  shrimpPriceMin: 3.2,
  shrimpPriceMax: 6.28,
  shrimpNextBid: 0,
  sturgeon: 0,
  sturgeonPrice: 2.30,
  sturgeonPriceHistory: [2.30],
  sturgeonPriceMin: 0.52,
  sturgeonPriceMax: 3.12,
  sturgeonNextBid: 0,
  oyster: 0,
  oysterPrice: 4.15,
  oysterPriceHistory: [4.15],
  oysterPriceMin: 2.3,
  oysterPriceMax: 4.02,
  oysterNextBid: 0,
  salmon: 0,
  salmonPrice: 4.20,
  salmonPriceHistory: [4.20],
  salmonPriceMin: 1.2,
  salmonPriceMax: 4.12,
  salmonNextBid: 0,
  freshness: {},
  hamour: 0,
  hamourPrice: 3.25,
  hamourPriceHistory: [3.25],
  hamourPriceMin: 0.7,
  hamourPriceMax: 3.35,
  hamourNextBid: 0,
  molamola: 0,
  molamolaPrice: 9.70,
  molamolaPriceHistory: [9.70],
  molamolaPriceMin: 8.7,
  molamolaPriceMax: 10.9,
  molamolaNextBid: 0,
  leapingTuna: 0,
  leapingTunaPrice: 9.50,
  leapingTunaPriceHistory: [9.50],
  leapingTunaPriceMin: 7.5,
  leapingTunaPriceMax: 11.49,
  leapingTunaNextBid: 0,
  deepmonster: 0,
  deepmonsterPrice: 12.45,
  deepmonsterPriceHistory: [12.45],
  deepmonsterPriceMin: 0.48,
  deepmonsterPriceMax: 6,
  deepmonsterNextBid: 0,
  seahorse: 0,
  seahorsePrice: 4.50,
  seahorsePriceHistory: [4.50],
  seahorsePriceMin: 3.09,
  seahorsePriceMax: 6.01,
  seahorseNextBid: 0,
  chinesewhale: 0,
  chinesewhalePrice: 25.00,
  chinesewhalePriceHistory: [25.00],
  chinesewhalePriceMin: 9,
  chinesewhalePriceMax: 32,
  chinesewhaleNextBid: 0,
  cod: 0,
  codPrice: 5.00,
  codPriceHistory: [5.00],
  codPriceMin: 1.15,
  codPriceMax: 5.8,
  codNextBid: 0,
  sawfish: 0,
  sawfishPrice: 5.00,
  sawfishPriceHistory: [5.00],
  sawfishPriceMin: 5,
  sawfishPriceMax: 11,
  sawfishNextBid: 0,
  wildfish: 0,
  wildfishPrice: 5.00,
  wildfishPriceHistory: [5.00],
  wildfishPriceMin: 1.9,
  wildfishPriceMax: 5.3,
  wildfishNextBid: 0,
  longnose: 0,
  longnosePrice: 5.00,
  longnosePriceHistory: [5.00],
  longnosePriceMin: 3.38,
  longnosePriceMax: 7,
  longnoseNextBid: 0,
  predatoreel: 0,
  predatoreelPrice: 5.00,
  predatoreelPriceHistory: [5.00],
  predatoreelPriceMin: 0.9,
  predatoreelPriceMax: 5.4,
  predatoreelNextBid: 0,
  seaSnake: 0,
  seaSnakePrice: 3.75,
  seaSnakePriceHistory: [3.75],
  seaSnakePriceMin: 2,
  seaSnakePriceMax: 9,
  seaSnakeNextBid: 0,
  carp: 0,
  carpPrice: 2.50,
  carpPriceHistory: [2.50],
  carpPriceMin: 0.9,
  carpPriceMax: 3.5,
  carpNextBid: 0,
  shark: 0,
  sharkPrice: 17.50,
  sharkPriceHistory: [17.50],
  sharkPriceMin: 4,
  sharkPriceMax: 21,
  sharkNextBid: 0,
  squid: 0,
  squidPrice: 12.00,
  squidPriceHistory: [12.00],
  squidPriceMin: 0.98,
  squidPriceMax: 12,
  squidNextBid: 0,
  tuna: 0,
  tunaPrice: 2.75,
  tunaPriceHistory: [2.75],
  tunaPriceMin: 1.1,
  tunaPriceMax: 3.11,
  tunaNextBid: 0,
  silver: 0,
  silverPrice: 2.35,
  silverPriceHistory: [2.35],
  silverPriceMin: 1,
  silverPriceMax: 4.15,
  silverNextBid: 0,
  shour: 0,
  shourPrice: 3.05,
  shourPriceHistory: [3.05],
  shourPriceMin: 2.1,
  shourPriceMax: 4.3,
  shourNextBid: 0,
  lobster: 0,
  lobsterPrice: 5.95,
  lobsterPriceHistory: [5.95],
  lobsterPriceMin: 3.1,
  lobsterPriceMax: 7,
  lobsterNextBid: 0,
  crab: 0,
  crabPrice: 3.06,
  crabPriceHistory: [3.06],
  crabPriceMin: 0.95,
  crabPriceMax: 3.8,
  japaneseSpiderCrab: 0,
  japaneseSpiderCrabFreshness: 100,
  japaneseSpiderCrabPrice: 10,
  japaneseSpiderCrabPriceHistory: [10],
  japaneseSpiderCrabPriceMin: 4,
  japaneseSpiderCrabPriceMax: 11,
  piranha: 0,
  piranhaFreshness: 100,
  piranhaPrice: 7,
  piranhaPriceHistory: [7],
  piranhaPriceMin: 2.3,
  piranhaPriceMax: 5,
  flowerhorn: 0,
  flowerhornFreshness: 100,
  flowerhornPrice: 8,
  flowerhornPriceHistory: [8],
  flowerhornPriceMin: 1.99,
  flowerhornPriceMax: 6,
  mosesSole: 0,
  mosesSoleFreshness: 100,
  mosesSolePrice: 5,
  mosesSolePriceHistory: [5],
  mosesSolePriceMin: 1.4,
  mosesSolePriceMax: 4.9,
  marlin: 0,
  marlinFreshness: 100,
  marlinPrice: 11,
  marlinPriceHistory: [11],
  marlinPriceMin: 4,
  marlinPriceMax: 13.5,
  killerWhale: 0,
  killerWhaleFreshness: 100,
  killerWhalePrice: 17,
  killerWhalePriceHistory: [17],
  killerWhalePriceMin: 5.33,
  killerWhalePriceMax: 23,
  dolphin: 0,
  dolphinFreshness: 100,
  dolphinPrice: 13,
  dolphinPriceHistory: [13],
  dolphinPriceMin: 7,
  dolphinPriceMax: 14,
  abalone: 0,
  abaloneFreshness: 100,
  abalonePrice: 5,
  abalonePriceHistory: [5],
  abalonePriceMin: 0.8,
  abalonePriceMax: 4.9,
  seahorseRare: 0,
  seahorseRareFreshness: 100,
  seahorseRarePrice: 9,
  seahorseRarePriceHistory: [9],
  seahorseRarePriceMin: 3,
  seahorseRarePriceMax: 8.9,
  octopus: 0,
  octopusFreshness: 100,
  octopusPrice: 6,
  octopusPriceHistory: [6],
  octopusPriceMin: 3.8,
  octopusPriceMax: 8.11,
  seaUrchin: 0,
  seaUrchinFreshness: 100,
  seaUrchinPrice: 5,
  seaUrchinPriceHistory: [5],
  seaUrchinPriceMin: 1.19,
  seaUrchinPriceMax: 5.33,
  humpbackWhale: 0,
  humpbackWhaleFreshness: 100,
  humpbackWhalePrice: 18,
  humpbackWhalePriceHistory: [18],
  humpbackWhalePriceMin: 6,
  humpbackWhalePriceMax: 26,
  dugong: 0,
  dugongFreshness: 100,
  dugongPrice: 8,
  dugongPriceHistory: [8],
  dugongPriceMin: 2.99,
  dugongPriceMax: 8.19,
  dragonFish: 0,
  dragonFishFreshness: 100,
  dragonFishPrice: 5,
  dragonFishPriceHistory: [5],
  dragonFishPriceMin: 2.99,
  dragonFishPriceMax: 5.9,
  mackerel: 0,
  mackerelFreshness: 100,
  mackerelPrice: 4,
  mackerelPriceHistory: [4],
  mackerelPriceMin: 2,
  mackerelPriceMax: 6,
  mexicanFish: 0,
  mexicanFishFreshness: 100,
  mexicanFishPrice: 3.5,
  mexicanFishPriceHistory: [3.5],
  mexicanFishPriceMin: 1.89,
  mexicanFishPriceMax: 5.9,
  arowana: 0,
  arowanaFreshness: 100,
  arowanaPrice: 6,
  arowanaPriceHistory: [6],
  arowanaPriceMin: 3.08,
  arowanaPriceMax: 11,
  krill: 0,
  krillFreshness: 100,
  krillPrice: 3.5,
  krillPriceHistory: [3.5],
  krillPriceMin: 2.05,
  krillPriceMax: 7,
  starfish: 0,
  starfishFreshness: 100,
  starfishPrice: 2.7,
  starfishPriceHistory: [2.7],
  starfishPriceMin: 1.43,
  starfishPriceMax: 3.99,
  jellyfish: 0,
  jellyfishFreshness: 100,
  jellyfishPrice: 4.1,
  jellyfishPriceHistory: [4.1],
  jellyfishPriceMin: 0.70,
  jellyfishPriceMax: 7.50,
  flatfish: 0,
  flatfishFreshness: 100,
  flatfishPrice: 3.2,
  flatfishPriceHistory: [3.2],
  flatfishPriceMin: 2.40,
  flatfishPriceMax: 3.99,
  seaDevil: 0,
  seaDevilFreshness: 100,
  seaDevilPrice: 7.7,
  seaDevilPriceHistory: [7.7],
  seaDevilPriceMin: 3.49,
  seaDevilPriceMax: 12,
  kingfish: 0,
  kingfishFreshness: 100,
  kingfishPrice: 3.5,
  kingfishPriceHistory: [3.5],
  kingfishPriceMin: 2.80,
  kingfishPriceMax: 4.31,
  giantMackerel: 0,
  giantMackerelFreshness: 100,
  giantMackerelPrice: 5,
  giantMackerelPriceHistory: [5],
  giantMackerelPriceMin: 5.11,
  giantMackerelPriceMax: 13,
  crabNextBid: 0,
  discovered: new Set(),
  bgInventory: { day: 99 },
  marketLevel: 1,
  crew: { murshid: 0, sailor: 0, lucky: 0 },
  repairItems: { toolbox_small: 0, toolbox_medium: 0, toolbox_large: 0, toolbox_advanced: 0 },
  murshidHiredUntil: 0,
  activeBg: 'day',
  forumUserTopics: [],
  forumSupportTopics: [],
  boats: [
    { type: 'basic', id: 0, fishing: false, fishCount: 0, interval: null }
  ]
};

// Ranking uses the player's all-time peak gold, not the fluctuating current
// balance — spending coins must never lower your rank. Every existing
// `STATE.coins += x` / `-= x` / `= x` keeps working unchanged; this accessor
// just tracks the high-water mark transparently underneath it.
Object.defineProperty(STATE, 'coins', {
  get() { return this._coins; },
  set(v) {
    this._coins = v;
    if (v > this.peakCoins) this.peakCoins = v;
  },
  enumerable: true,
  configurable: true
});

// Dock & lake positions per fleet slot (basic boats left, advanced right-ish)
// 3 fixed dock spots — aligned with X ship and trawler positions
// v120: spots are % of the OCEAN PICTURE itself (the classic layout — top-left
// corner of each ship's zone — converted from the original screen spots) (#boatsContainer is laid
// over the picture exactly), not of the screen — so a spot on the water stays
// on the water on every phone, in the app and in Chrome, on every background.
const DOCK_SPOTS = [
  { left:'45.7%', top:'60.7%', rot:'0deg' },
  { left:'55.4%', top:'67.9%', rot:'0deg' },
  { left:'66.7%', top:'73.6%', rot:'0deg' }
];
const LAKE_SPOTS = [
  { left:'75.2%', top:'36%', rot:'0deg' },
  { left:'67.9%', top:'46.9%', rot:'0deg' },
  { left:'76.2%', top:'57.6%', rot:'0deg' }
];

// Slot index must ALWAYS come from the capacity-sorted order — the same order
// renderBoats() draws with. Using the raw array index here collided whenever
// the array was temporarily unsorted (after a server merge or a new purchase):
// the moving ship took a spot another ship already occupied, and the overlap
// only cleared on the next full re-render (page refresh).
function boatSlotIndex(boat) {
  const ordered = sortBoatsByCapacity(STATE.boats.slice());
  const i = ordered.indexOf(boat);
  return i >= 0 ? i : STATE.boats.indexOf(boat);
}
function getDockPos(boat) {
  return fleetSpot(DOCK_SPOTS, boatSlotIndex(boat), false);
}
function getLakePos(boat) {
  return fleetSpot(LAKE_SPOTS, boatSlotIndex(boat), true);
}
function fleetSpot(spots, index, fishing) {
  const i = Math.max(0, index);
  const spot = spots[i % spots.length];
  const minGap = fishing ? 14 : 11;
  let top = parseFloat(spots[0].top);
  for (let n = 1; n <= i; n++) top = Math.max(parseFloat(spots[n % spots.length].top), top + minGap);
  return { left: spot.left, top: Math.min(89, top) + '%', rot: spot.rot };
}
function ownedOfType(type) { return STATE.boats.filter(b=>b.type===type).map(b=>b.id); }

// ══ IMAGES ════════════════════════════════════════════════

const boatImages = {};
boatImages['submarine_upgraded'] = new Image();
boatImages['submarine_upgraded'].src = BOAT7_UPGRADED_IMG;
boatImages['submarine_lvl3'] = new Image();
boatImages['submarine_lvl3'].src = BOAT7_LVL3_IMG;
boatImages['submarine_lvl4'] = new Image();
boatImages['submarine_lvl4'].src = BOAT7_LVL4_IMG;
boatImages['submarine_lvl5'] = new Image();
boatImages['submarine_lvl5'].src = BOAT7_LVL5_NEW_IMG;
boatImages['submarine_lvl6'] = new Image();
boatImages['submarine_lvl6'].src = BOAT7_LVL5_IMG;
boatImages['hurricane_lvl2'] = new Image();
boatImages['hurricane_lvl2'].src = HURRICANE_SHIP_IMG;
boatImages['fireship_lvl2'] = new Image();
boatImages['fireship_lvl2'].src = FIRE_SHIP_IMG;
boatImages['fireship_lvl3'] = new Image();
boatImages['fireship_lvl3'].src = FIRE_SHIP_IMG;
boatImages['lightning_lvl2'] = new Image();
boatImages['lightning_lvl2'].src = LIGHTNING_SHIP_IMG;
boatImages['lightning_lvl3'] = new Image();
boatImages['lightning_lvl3'].src = LIGHTNING_SHIP_IMG;
boatImages['hurricane_lvl3'] = new Image();
boatImages['hurricane_lvl3'].src = HURRICANE_SHIP_IMG;
document.getElementById('usernamePlateImg').src = USERNAME_PLATE_IMG;
updateUsernamePlateText();
['basic','advanced','trawler','xship','sailboat','schooner','submarine','dredger','navalExpo','advancedVessel','yacht','ambush','bigFishingBoat','speedBoat','iceBoat','researchCenter','hurricane','hurricaneMax','fireship','lightning'].forEach(type => {
  const img = new Image();
  img.src = BOAT_TYPES[type].img;
  img.onload = () => {
    boatImages[type] = img;
    document.querySelectorAll(`[data-boat-type="${type}"]`).forEach(c => drawBoat(c, type));
  };
  boatImages[type] = img;
});

const NET_ANCHORS = {
  ambush: { xFrac: 0.80, yFrac: 0.60, wFrac: 0.75 },
  navalExpo: { xFrac: 0.80, yFrac: 0.63, wFrac: 0.75 },
  submarine: { xFrac: 0.80, yFrac: 0.52, wFrac: 0.75 },
  basic: { xFrac: 0.80, yFrac: 0.58, wFrac: 0.75 },
  advanced: { xFrac: 0.80, yFrac: 0.60, wFrac: 0.75 },
  trawler: { xFrac: 0.80, yFrac: 0.51, wFrac: 0.75 },
  xship: { xFrac: 0.80, yFrac: 0.45, wFrac: 0.75 },
  sailboat: { xFrac: 0.80, yFrac: 0.62, wFrac: 0.75 },
  schooner: { xFrac: 0.80, yFrac: 0.57, wFrac: 0.75 },
  dredger: { xFrac: 0.80, yFrac: 0.50, wFrac: 0.75 },
  advancedVessel: { xFrac: 0.80, yFrac: 0.58, wFrac: 0.75 },
  yacht: { xFrac: 0.80, yFrac: 0.53, wFrac: 0.75 },
  bigFishingBoat: { xFrac: 0.80, yFrac: 0.55, wFrac: 0.75 },
  speedBoat: { xFrac: 0.80, yFrac: 0.53, wFrac: 0.75 },
  iceBoat: { xFrac: 0.80, yFrac: 0.52, wFrac: 0.75 },
  researchCenter: { xFrac: 0.80, yFrac: 0.48, wFrac: 0.75 }
};
const NET_ANCHOR_DEFAULT = { xFrac: 0.80, yFrac: 0.58, wFrac: 0.75 };

const NET_TIP_XFRAC = 30 / 200;
const NET_TIP_YFRAC = 91 / 200;

function positionFishingNet(boatId) {
  const canvas = document.getElementById('canvas_' + boatId);
  const net = document.getElementById('net_' + boatId);
  if (!canvas || !net || !canvas.offsetWidth) return;
  const boat = STATE.boats.find(b => b.id === boatId) ||
               (STATE._visitBoats && STATE._visitBoats.find(b => b.id === boatId));
  const type = boat ? boat.type : null;
  const cfg = NET_ANCHORS[type] || NET_ANCHOR_DEFAULT;
  const w = canvas.offsetWidth, h = canvas.offsetHeight;
  // canvas is centered via CSS transform:translate(-50%,-50%), which offsetLeft/offsetTop
  // do NOT account for — correct back to the canvas's true rendered top-left corner.
  const trueLeft = canvas.offsetLeft - w / 2;
  const trueTop  = canvas.offsetTop  - h / 2;
  const tipX = trueLeft + w * cfg.xFrac;
  const tipY = trueTop  + h * cfg.yFrac;
  const netW = w * cfg.wFrac;
  net.style.width  = netW + 'px';
  net.style.left = (tipX - netW * NET_TIP_XFRAC) + 'px';
  net.style.top  = (tipY - netW * NET_TIP_YFRAC) + 'px';
}

// ── Ship glow config: keyed by the EXACT image key (hurricane_lvl2,
// hurricane_lvl3, fireship_lvl2, etc). Lvl1 keys (hurricane/fireship/lightning)
// intentionally have no entry — lvl1 stays plain, no glow.
// Each entry: { color:'#rrggbb', blur:number(px), opacity:0..1, offsetX, offsetY, passes }
window.SHIP_GLOW_CONFIG = window.SHIP_GLOW_CONFIG || {
  hurricane_lvl2: { color: '#ffcc33', blur: 66, opacity: 0.65, passes: 5, offsetX: 0, offsetY: 0 },
  hurricane_lvl3: { color: '#b6d94c', blur: 66, opacity: 0.65, passes: 5, offsetX: 0, offsetY: 0 },
  fireship_lvl2:  { color: '#ffcc33', blur: 66, opacity: 0.65, passes: 5, offsetX: 0, offsetY: -10 },
  fireship_lvl3:  { color: '#b6d94c', blur: 66, opacity: 0.65, passes: 5, offsetX: 0, offsetY: -10 },
  lightning_lvl2: { color: '#ffcc33', blur: 66, opacity: 0.65, passes: 5, offsetX: 0, offsetY: 0 },
  lightning_lvl3: { color: '#b6d94c', blur: 66, opacity: 0.65, passes: 5, offsetX: 0, offsetY: 0 },
  hurricaneMax:   { color: '#ff00ff', blur: 35, opacity: 1, passes: 8, offsetX: 9, offsetY: -8 }
};
// v193: glow tuned on this phone with the owner-only tuner (✨) — kept until reset
try {
  const _tuned = JSON.parse(localStorage.getItem('oaGlowTuned') || 'null');
  if (_tuned && typeof _tuned === 'object') Object.assign(window.SHIP_GLOW_CONFIG, _tuned);
} catch (e) {}
function _glowBaseType(type) {
  return type.replace(/_lvl\d+$/, '');
}
function drawBoat(canvas, type) {
  const img = boatImages[type];
  if (!img || !img.naturalWidth) return;
  canvas.dataset.imgKey = type; // remembered so the model can be repainted later
  canvas.width = img.width; canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  const glow = window.SHIP_GLOW_CONFIG[type];
  if (glow && glow.blur > 0) {
    // Draw the glow as its own pass UNDER the real image, so the glow color
    // stays true regardless of whatever background is behind the canvas
    // (a plain box-shadow/blend-mode glow shifts hue with the backdrop; a
    // canvas shadow painted from an opaque silhouette does not).
    ctx.save();
    ctx.shadowColor = glow.color;
    ctx.shadowBlur = glow.blur;
    ctx.shadowOffsetX = glow.offsetX || 0;
    ctx.shadowOffsetY = glow.offsetY || 0;
    ctx.globalAlpha = glow.opacity != null ? glow.opacity : 1;
    const passes = glow.passes || 3;
    for (let i = 0; i < passes; i++) {
      ctx.drawImage(img, 0, 0);
    }
    ctx.restore();
  }
  ctx.drawImage(img, 0, 0);
  if (false) {
    const data = ctx.getImageData(0,0,canvas.width,canvas.height);
    const px = data.data;
    for (let i=0;i<px.length;i+=4) {
      const r=px[i],g=px[i+1],b=px[i+2];
      const avg=(r+g+b)/3;
      const diff=Math.max(Math.abs(r-g),Math.abs(g-b),Math.abs(r-b));
      // strip near-white OR grey checkerboard squares (low saturation, bright)
      if(avg>170 && diff<30) {
        px[i+3]=Math.max(0,Math.round((avg-170)/85*255));
        px[i+3]=255-px[i+3];
      }
    }
    ctx.putImageData(data,0,0);
  }
}

// Ship models are painted on <canvas> elements (the nets, bars and crew icons are
// plain page elements). When the page has been in the background — screen off,
// another app in front — the browser can wipe a canvas' pixels, so the ships
// vanished while everything else kept working. Repaint every ship model whenever
// the page comes back (and if the browser reports the canvas was restored).
function redrawBoatCanvases() {
  document.querySelectorAll('canvas[data-img-key]').forEach(c => drawBoat(c, c.dataset.imgKey));
}
function redrawBoatCanvasesSoon() {
  redrawBoatCanvases();
  setTimeout(redrawBoatCanvases, 500); // once more, in case images were still waking up
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) redrawBoatCanvasesSoon(); });
window.addEventListener('pageshow', redrawBoatCanvasesSoon);
window.addEventListener('focus', redrawBoatCanvasesSoon);

// ══ RENDER BOATS ══════════════════════════════════════════
function getBoatImageKey(boat) {
  if(boat.type === 'hurricane') {
    const lvl = boat.upgradeLevel || 1;
    if(lvl >= 3) return 'hurricane_lvl3';
    if(lvl >= 2) return 'hurricane_lvl2';
    return boat.type;
  }
  if(boat.type === 'fireship') {
    const lvl = boat.upgradeLevel || 1;
    if(lvl >= 3) return 'fireship_lvl3';
    if(lvl >= 2) return 'fireship_lvl2';
    return boat.type;
  }
  if(boat.type === 'lightning') {
    const lvl = boat.upgradeLevel || 1;
    if(lvl >= 3) return 'lightning_lvl3';
    if(lvl >= 2) return 'lightning_lvl2';
    return boat.type;
  }
  if(boat.type !== 'submarine') return boat.type;
  const lvl = boat.upgradeLevel || 1;
  if(lvl >= 6) return 'submarine_lvl6';
  if(lvl === 5) return 'submarine_lvl5';
  if(lvl === 4) return 'submarine_lvl4';
  if(lvl === 3) return 'submarine_lvl3';
  if(lvl === 2) return 'submarine_upgraded';
  return 'submarine';
}

function getBoatCapacity(boat) {
  const def = BOAT_TYPES[boat.type];
  const lvl = boat.upgradeLevel || 1;
  const tribeReqs = TRIBE_SHIP_UPGRADE_REQS[boat.type];
  if(tribeReqs && lvl >= 2) {
    const prevReq = tribeReqs[lvl - 1];
    if(prevReq) return prevReq.capacity;
  }
  if(boat.type !== 'submarine') return def.capacity;
  if(lvl >= 6) return 70000;
  if(lvl === 5) return 60000;
  if(lvl === 4) return 55000;
  if(lvl === 3) return 48000;
  if(lvl === 2) return 43000;
  return def.capacity;
}

// ══ SHIP HEALTH REGEN — client-side mirror of the server formula ══
// Health is now fully server-authoritative (boatHealth map, locked to
// server-only writes). The client never writes health — it only reads
// the anchor (boat._health, boat._healthTs) pulled from the server and
// re-derives the current live value from elapsed time, purely for
// display. This is why there's no sync-race guard needed anymore: there
// is nothing local to protect, since the client was never the source of
// truth for health in the first place.
const REGEN_SMALL_CAP_THRESHOLD = 5000;
const REGEN_SMALL_FULL_HEAL_SECONDS = 4 * 3600;
const REGEN_LARGE_PER_HOUR = 1000;

function getRegenRatePerSec(capacity) {
  if (capacity < REGEN_SMALL_CAP_THRESHOLD) {
    return capacity / REGEN_SMALL_FULL_HEAL_SECONDS;
  }
  return REGEN_LARGE_PER_HOUR / 3600;
}

// A boat with no anchor yet (boat._health == null) has never been damaged
// or repaired server-side — that means full health, matching the same
// null-handling the old client-authoritative health field used.
const MIN_FISH_HEALTH_PCT = 0.10;

function getBoatHealth(boat) {
  const cap = getBoatCapacity(boat);
  if (boat._health == null || boat._healthTs == null) return cap;
  const elapsedSec = Math.max(0, (Date.now() - boat._healthTs) / 1000);
  const rate = getRegenRatePerSec(cap);
  return Math.min(cap, boat._health + rate * elapsedSec);
}

function getBoatHealthPct(boat) {
  const cap = getBoatCapacity(boat);
  if (!cap) return 1;
  return Math.max(0, Math.min(1, getBoatHealth(boat) / cap));
}

function canBoatFish(boat) {
  return getBoatHealthPct(boat) >= MIN_FISH_HEALTH_PCT;
}

// A true 0-width fill is invisible against the dark track — force a small
// solid-red sliver instead so a fully-damaged ship's bar still shows
// something (the "tick of red"), while any non-zero health keeps its
// normal green texture and honest width.
const MIN_HEALTH_TICK_PCT = 4;
function healthBarFillWidth(pct) {
  return pct <= 0 ? MIN_HEALTH_TICK_PCT : pct;
}
function healthBarFillClass(pct) {
  return pct <= 0 ? 'bar-fill bar-health bar-health-critical' : 'bar-fill bar-health';
}
function applyHealthBarFill(el, pct) {
  if (!el) return;
  el.style.width = healthBarFillWidth(pct) + '%';
  el.classList.toggle('bar-health-critical', pct <= 0);
  // v182: the ship this bar belongs to burns while under 20% health
  const zone = el.closest && el.closest('.boat-zone, .mon-ship-move');
  if (zone) zone.classList.toggle('ship-on-fire', pct < (window.SHIP_FIRE_PCT || 20));
}

// Small "73%" label that sits beside the health bar — only shown while the
// ship is below full health, since a healthy ship needs no number at all.
// Rounds for display so 99.6% (regen mid-tick) doesn't linger as "100%"
// while still hidden, or vice versa near the top edge.
function healthPctLabelText(pct) {
  return Math.round(Math.max(0, Math.min(100, pct))) + '%';
}
function shouldShowHealthPctLabel(pct) {
  return Math.round(Math.max(0, Math.min(100, pct))) < 100;
}
function applyHealthPctLabel(el, pct) {
  if (!el) return;
  const show = shouldShowHealthPctLabel(pct);
  el.classList.toggle('pct-off', !show);
  if (show) el.textContent = healthPctLabelText(pct);
}

// ── Fish-fill helpers ──────────────────────────────────────
// A trip's real ceiling is _tripEffectiveCap (capacity scaled by the health
// locked in at launch); older/legacy boats without it fall back to capacity.
// Everything that draws the green bar, its % label, or decides whether the
// net should still be animating goes through these so they can never disagree.
function getBoatTripCap(boat) { return boat._tripEffectiveCap || getBoatCapacity(boat); }
function getBoatFishPct(boat) {
  const cap = getBoatTripCap(boat);
  if (!cap) return 0;
  return Math.max(0, Math.min(100, ((boat.fishCount || 0) / cap) * 100));
}
function isBoatTripFull(boat) { return !!boat.fishing && getBoatFishPct(boat) >= 100; }
// floor (not round): "100%" only ever shows when the ship is truly full.
function fishPctLabelText(pct) { return Math.floor(Math.max(0, Math.min(100, pct))) + '%'; }
function updateFishBarUI(boat) {
  const pct = getBoatFishPct(boat);
  const fb = document.getElementById('fishBar_' + boat.id);
  if (fb) fb.style.width = pct + '%';
  const lb = document.getElementById('fishPct_' + boat.id);
  if (lb) lb.textContent = fishPctLabelText(pct);
}
function removeFishingNet(boatId) {
  const netEl = document.getElementById('net_' + boatId);
  if (netEl) netEl.remove();
}

// Rule: you can only attack while EVERY ship you own is out fishing — not
// just one of several. Owning zero ships also blocks attacking (nothing to
// commit to the attack).
function allMyBoatsFishing() {
  if (!(STATE.boats.length > 0 && STATE.boats.every(b => b.fishing))) return false;
  // Server-enforced too: at least 3 eligible ships (market level 6+ or tribe ships) out fishing.
  // Same list the server uses: tribe ships + market ships ranked 6th or later (not upgrade level).
  const ELIGIBLE = ['lightning','fireship','hurricane','hurricaneMax','schooner','xship','bigFishingBoat','ambush','yacht','advancedVessel','iceBoat','dredger','navalExpo','researchCenter','submarine'];
  return STATE.boats.filter(b => b.fishing && ELIGIBLE.includes(b.type)).length >= 3;
}

function showAttackBlockedMessage() {
  document.getElementById('sbcTitle').textContent = 'لا يمكنك الهجوم! يجب أن تمتلك 3 سفن من المستوى السادس فما فوق، وجميعها في رحلات الصيد.';
  document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">${sbcRow('', 'حسناً', true)}</div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function showLowHealthBlockedMessage(boatId) {
  document.getElementById('sbcTitle').textContent = 'يجب ان تكون صحة السفينه 10٪ على الاقل قبل الذهاب للصيد';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow(`showRepairMenu(${boatId})`, 'إصلاح')}
      ${sbcRow('', 'إلغاء', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

// Fishing trip time in ms, honoring per-level scaling for the submarine (base + a
// flat amount per upgrade) and the tribe-exclusive ships (their own fixed per-level
// table, since their upgrade path is donation/gem-based rather than a simple linear
// scale). Every other ship just uses its own fixed BOAT_TYPES value. Accepts either
// a real boat instance (uses its actual upgradeLevel) or a plain type-name string
// (used by detail/preview screens with no specific boat yet — defaults to level 1).
const SUBMARINE_TIME_BASE_MS = 35 * 60000;      // lvl1: 35 minutes
const SUBMARINE_TIME_PER_LEVEL_MS = 4 * 60000;  // +4 minutes per level after that
const TRIBE_SHIP_TIME_BY_LEVEL_MS = {
  1: 38 * 60000,
  2: 47 * 60000,
  3: 65 * 60000,  // 1:05
  4: 76 * 60000   // 1:16
};

function getBoatFishingTime(boatOrType) {
  const isBoat = typeof boatOrType === 'object' && boatOrType !== null;
  const type = isBoat ? boatOrType.type : boatOrType;
  const lvl = isBoat ? (boatOrType.upgradeLevel || 1) : 1;
  const def = BOAT_TYPES[type];
  if(TRIBE_SHIP_UPGRADE_REQS[type]) {
    const maxLvl = Math.max(...Object.keys(TRIBE_SHIP_TIME_BY_LEVEL_MS).map(Number));
    return TRIBE_SHIP_TIME_BY_LEVEL_MS[lvl] || TRIBE_SHIP_TIME_BY_LEVEL_MS[maxLvl];
  }
  if(type === 'submarine') {
    return SUBMARINE_TIME_BASE_MS + (lvl - 1) * SUBMARINE_TIME_PER_LEVEL_MS;
  }
  return def.fishingTimeMs;
}

// The .boat-zone box (width % + a fixed 22vw height) is what actually caps a
// ship's on-screen size — the image just fits inside via "contain" scaling,
// so it can never render bigger than that box no matter what image is used.
// To make an upgraded ship visibly bigger, we have to grow the box itself.
const BASE_BOAT_ZONE_HEIGHT_VW = 22;
const TRIBE_SHIP_UPGRADE_SCALE = 1.10; // ~10% bigger once upgraded (lvl2 and lvl3 alike)
let BOAT_TYPE_SCALES = {
  xship: 1.1, bigFishingBoat: 1.1, advancedVessel: 1.1, iceBoat: 1.1, dredger: 1.1, researchCenter: 1.1,
  hurricane: 1.1, hurricaneMax: 1.3, fireship: 1.1, lightning: 1.1, submarine: 1.1,
  trawler: 1.3, speedBoat: 1.3, sailboat: 1.3, schooner: 1.3,
  basic: 1.2, advanced: 1.2,
  ambush: 1.2, yacht: 1.2, navalExpo: 1.2
};
const SLOT_SCALES = [0.95, 0.93, 0.88]; // per dock/lake slot index — depth illusion, independent of boat type

function getBoatDisplaySize(boat, slotOverride) {
  const def = BOAT_TYPES[boat.type];
  const isUpgraded = !!(TRIBE_SHIP_UPGRADE_REQS[boat.type] && (boat.upgradeLevel || 1) >= 2);
  const slotIdx = (typeof slotOverride === 'number') ? slotOverride : boatSlotIndex(boat);
  const slotScale = SLOT_SCALES[slotIdx] != null ? SLOT_SCALES[slotIdx] : 1;
  const scale = (isUpgraded ? TRIBE_SHIP_UPGRADE_SCALE : 1) * (BOAT_TYPE_SCALES[boat.type] || 1) * slotScale;
  const baseWidthPct = parseFloat(def.width);
  return {
    width: (baseWidthPct * scale) + '%',
    // Tie hitboxes to the ocean artwork rather than viewport width. This
    // reserves room for health/crew indicators even on short phone screens.
    height: boat.fishing ? '10%' : '8%'
  };
}

let BOAT_TYPE_ROTATION = { hurricane: 0, fireship: 0, lightning: 0 };
let _shipRotToolIndex = 0;
const SHIP_ROT_TOOL_TYPES = ['hurricane', 'fireship', 'lightning'];

function cycleShipRotToolIndex(delta) {
  _shipRotToolIndex = (_shipRotToolIndex + delta + SHIP_ROT_TOOL_TYPES.length) % SHIP_ROT_TOOL_TYPES.length;
  updateShipRotToolUI();
}

function adjustShipTypeRotation(delta) {
  const type = SHIP_ROT_TOOL_TYPES[_shipRotToolIndex];
  BOAT_TYPE_ROTATION[type] = (BOAT_TYPE_ROTATION[type] + delta + 360) % 360;
  updateShipRotToolUI();
  renderBoats();
}

function updateShipRotToolUI() {
  const type = SHIP_ROT_TOOL_TYPES[_shipRotToolIndex];
  const nameEl = document.getElementById('shipRotToolName');
  const valEl = document.getElementById('shipRotToolVal');
  if(nameEl) nameEl.textContent = BOAT_TYPES[type].name;
  if(valEl) valEl.textContent = BOAT_TYPE_ROTATION[type] + '°';
}

// Debounced boat sync: renderBoats() fires on every fishing tick, so calling
// oaSyncBoats() directly here would hammer Firestore. This waits for a short
// quiet period after the last render before actually writing.
let _oaBoatSyncTimer = null;
function scheduleOaBoatSync() {
  if (typeof window.oaSyncBoats !== 'function') return;
  // Throttle, not debounce: if a sync is already pending, let it fire on
  // schedule rather than pushing it back. renderBoats() fires on every
  // fishing tick, so a debounce here (clearTimeout+reset each call) would
  // never actually fire while boats keep updating, leaving other players
  // seeing a stale (e.g. pre-fishing) snapshot indefinitely.
  if (_oaBoatSyncTimer) return;
  _oaBoatSyncTimer = setTimeout(() => {
    _oaBoatSyncTimer = null;
    window.oaSyncBoats();
  }, 3000);
}

// Ships always take their docking / fishing spots biggest → smallest: the
// highest-capacity ship is in spot 1, the next in spot 2, and so on. Spots are
// assigned by position in the list, so ordering the list is all it takes.
// Equal capacities keep their current relative order.
function boatCapacityForOrder(b) {
  try { return getBoatCapacity(b) || 0; } catch (e) { return 0; }
}
function sortBoatsByCapacity(list) {
  const ordered = list
    .map((b, i) => ({ b, i, c: boatCapacityForOrder(b) }))
    .sort((x, y) => (y.c - x.c) || (x.i - y.i))
    .map(x => x.b);
  ordered.forEach((b, i) => { list[i] = b; });
  return list;
}

function renderBoats() {
  sortBoatsByCapacity(STATE.boats);
  document.getElementById('boatsContainer').innerHTML = '';
  document.getElementById('menusContainer').innerHTML = '';
  scheduleOaBoatSync();

  STATE.boats.forEach((boat) => {
    if (boat._stealing) return; // out on a raid — not present in our own ocean right now
    const def = BOAT_TYPES[boat.type];
    const pos = boat.fishing ? getLakePos(boat) : getDockPos(boat);
    const totalRot = parseFloat(pos.rot) + (BOAT_TYPE_ROTATION[boat.type] || 0);

    const wrapper = document.createElement('div');
    wrapper.className = 'boat-zone';
    wrapper.id = 'boat_' + boat.id;
    const dispSize = getBoatDisplaySize(boat);
    wrapper.style.cssText = `left:${pos.left};top:${pos.top};transform:translate(-50%,-50%) rotate(${totalRot}deg);width:${dispSize.width};height:${dispSize.height};`;
    wrapper.style.zIndex = String(10 + Math.round(parseFloat(pos.top)));
    wrapper.onclick = e => onBoatClick(e, boat.id);

    const fishPct = getBoatFishPct(boat);
    const healthPct = Math.max(0, Math.min(100, (getBoatHealth(boat) / getBoatCapacity(boat)) * 100));
    // A ship that's already full must not get its net back when the screen is
    // re-rendered (leaving and re-entering the page) — the net stops at 100%.
    const showNet = boat.fishing && !isBoatTripFull(boat);
    wrapper.innerHTML = `
      <div class="bars visible${boat.fishing ? ' is-fishing' : ''}" id="bars_${boat.id}">
        <div id="fishBarTrack_${boat.id}" style="display:${boat.fishing?'block':'none'}">
          <div class="bar-track-fish-row">
            <div class="bar-track">
              <div class="bar-fill bar-fish" id="fishBar_${boat.id}" style="width:${fishPct}%"></div>
            </div>
            <span class="fish-pct-label" id="fishPct_${boat.id}">${fishPctLabelText(fishPct)}</span>
          </div>
        </div>
        <div class="bar-track-health-row">
          <div class="bar-track bar-track-health">
            <div class="${healthBarFillClass(healthPct)}" id="healthBar_${boat.id}" style="width:${healthBarFillWidth(healthPct)}%"></div>
          </div>
          <span class="health-pct-label${shouldShowHealthPctLabel(healthPct) ? '' : ' pct-off'}" id="healthPct_${boat.id}">${healthPctLabelText(healthPct)}</span>
        </div>
        <div class="effects-row" style="margin-top:1px;" id="effectsRow_${boat.id}">
          ${buildEffectsRow(boat)}
        </div>
      </div>
      <canvas class="boat-canvas" id="canvas_${boat.id}" data-boat-type="${boat.type}"></canvas>
      ${showNet ? `<img alt="" class="fishing-net" id="net_${boat.id}" src="${NET_FRAME_1}">` : ''}`;

    document.getElementById('boatsContainer').appendChild(wrapper);
    wrapper.classList.toggle('ship-on-fire', healthPct < (window.SHIP_FIRE_PCT || 20));   // v182
    const canvas = document.getElementById('canvas_' + boat.id);
    const imgKey = getBoatImageKey(boat);
    canvas.addEventListener('contextrestored', () => drawBoat(canvas, imgKey));
    if (boatImages[imgKey]?.naturalWidth) { drawBoat(canvas, imgKey); positionFishingNet(boat.id); }
    else if(boatImages[imgKey]) boatImages[imgKey].onload = () => { drawBoat(canvas, imgKey); positionFishingNet(boat.id); };

  });

  // Re-attach any in-progress incoming-steal overlays now that our own ships are on screen.
  STATE.boats.forEach(boat => {
    if (boat._incomingSteal) renderIncomingStealOverlay(boat);
  });
}

// ══ MENU HELPERS ══════════════════════════════════════════
function positionMenu(menuEl, id) {
  menuEl.style.left = '50%';
  menuEl.style.top  = '50%';
  menuEl.style.transform = 'translate(-50%,-50%)';
}
function sbcRow(action, label, isLast) {
  const close = "document.getElementById('shipBuyConfirmOverlay').style.display='none';";
  return `<div onclick="${close}${action}" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;${isLast?'':'margin-bottom:6px;'}">${label}</div>`;
}

function showLaunchMenu(boatId) {
  const boat = STATE.boats.find(b => b.id === boatId);
  const def = boat ? BOAT_TYPES[boat.type] : null;
  const isMaxed = def && boat && (boat.upgradeLevel || 1) >= def.maxUpgradeLevel;
  const isRented = !!(boat && boat.rentUntil);
  const upgradeRow = (def && def.upgradable && !isMaxed && !isRented) ? sbcRow(`upgradeBoat(${boatId})`, '⬆️ ترقية') : '';
  const tribeUpgradeRow = (boat && TRIBE_SHIP_UPGRADE_REQS[boat.type] && TRIBE_SHIP_UPGRADE_REQS[boat.type][boat.upgradeLevel || 1])
    ? sbcRow(`showTribeShipUpgrade(${boatId})`, '⬆️ ترقية السفينة') : '';
  document.getElementById('sbcTitle').innerHTML = 'هل تريد؟' + rentLeftLineHTML(boat);
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow(`goFishing(${boatId})`, 'الذهاب للصيد')}
      ${sbcRow(`showRepairMenu(${boatId})`, 'إصلاح')}
      ${upgradeRow}
      ${tribeUpgradeRow}
      ${sbcRow(`showShipDetail(${boatId})`, 'تفاصيل السفينة')}
      ${sbcRow('', 'إلغاء', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function showFishingMenu(boatId) {
  const boat = STATE.boats.find(b => b.id === boatId);
  // v199: check the server now, while the menu is open — by the time the player
  // taps "اوقف الصيد" the answer is usually here, so the catch popup is instant.
  if (boat && typeof window.oaDockTruth === 'function') {
    const at = Date.now();
    boat._truth = { at, result: undefined };
    boat._truth.promise = window.oaDockTruth(boatId).then(r => { if (boat._truth && boat._truth.at === at) boat._truth.result = r; return r; });
  }
  const def = boat ? BOAT_TYPES[boat.type] : null;
  const isMaxed = def && boat && (boat.upgradeLevel || 1) >= def.maxUpgradeLevel;
  const isRented = !!(boat && boat.rentUntil);
  const upgradeRow = (def && def.upgradable && !isMaxed && !isRented) ? sbcRow(`upgradeBoat(${boatId})`, '⬆️ ترقية') : '';
  const tribeUpgradeRow = (boat && TRIBE_SHIP_UPGRADE_REQS[boat.type] && TRIBE_SHIP_UPGRADE_REQS[boat.type][boat.upgradeLevel || 1])
    ? sbcRow(`showTribeShipUpgrade(${boatId})`, '⬆️ ترقية السفينة') : '';
  document.getElementById('sbcTitle').innerHTML = 'هل تريد؟' + rentLeftLineHTML(boat);
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow(`dockBoat(${boatId})`, 'اوقف الصيد')}
      ${upgradeRow}
      ${tribeUpgradeRow}
      ${sbcRow(`showShipDetail(${boatId})`, 'تفاصيل')}
      ${sbcRow(`checkTawaqua(${boatId})`, 'توقع')}
      ${sbcRow('', 'إلغاء', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function sbcInfoMsg(text) {
  document.getElementById('sbcTitle').textContent = text;
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow('', 'حسناً', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

// Crew items are consumed on the SERVER (useCrew Cloud Function). Before this,
// using a crew member only decremented the local count, so the server still had
// it and the next sync (login / opening the tribe) handed it back.
async function oaConsumeCrew(key, boatId) {
  showFullLoadingOverlay();
  try {
    const payload = (boatId != null) ? { key, boatId: String(boatId) } : { key };
    const res = await oaCallFunction('useCrew', 'europe-west1', payload);
    hideFullLoadingOverlay();
    if (res && typeof res.newQty === 'number') STATE.crew[key] = res.newQty;
    if (res && typeof res.fishTraderExpiry === 'number') STATE.fishTraderExpiry = res.fishTraderExpiry;
    return true;
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('useCrew failed:', err);
    sbcInfoMsg('تعذر التعيين ❌');
    return false;
  }
}

function checkTawaqua(boatId) {
  const boat = STATE.boats.find(b => b.id === boatId);
  if(!boat) return;
  const murshidActive = boat.hasMurshid && Date.now() < (boat.murshidUntil || 0);
  if(murshidActive) {
    showTawaqua(boatId);
    return;
  }
  hideAllMenus();
  // Same popup style as the rest of the game (shared sbc overlay).
  if((STATE.crew.murshid || 0) > 0) {
    document.getElementById('sbcTitle').textContent = 'تعيين مرشد';
    document.getElementById('sbcBtns').innerHTML = `
      <div style="margin:0 10px 10px;">
        ${sbcRow(`autoAssignMurshid(${boatId})`, 'نعم')}
        ${sbcRow('', 'لا', true)}
      </div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  } else {
    sbcInfoMsg('ليس لديك مرشد');
  }
}

async function autoAssignMurshid(boatId) {
  const boat = STATE.boats.find(b => b.id === boatId);
  if(!boat) return;
  if((STATE.crew.murshid || 0) <= 0) { sbcInfoMsg('ليس لديك مرشد'); return; }
  if(!(await oaConsumeCrew('murshid', boat.id))) return;
  boat.hasMurshid = true;
  boat.murshidUntil = Date.now() + 24*60*60*1000;
  refreshEffectsRow(boatId);
  sbcInfoMsg('تم التعيين');
}

// Boat ids are NOT unique across players (e.g. every starter boat has the same
// id), so while visiting someone the id must be looked up in THEIR fleet first.
// Looking in our own fleet first made "help a friend" act on our own ship.
function findBoatForContext(boatId) {
  const own = STATE.boats.find(b => String(b.id) === String(boatId));
  const vis = STATE._visitBoats && STATE._visitBoats.find(b => String(b.id) === String(boatId));
  if (STATE._visiting && vis) return { boat: vis, isOwn: false };
  if (own) return { boat: own, isOwn: true };
  if (vis) return { boat: vis, isOwn: false };
  return { boat: null, isOwn: false };
}

function hideAllMenus() { document.querySelectorAll('.boat-menu, .boat-action-menu').forEach(m=>m.classList.remove('visible')); }

function showShipDetail(boatId) {
  hideAllMenus();
  const _ctx = findBoatForContext(boatId);
  const isOwnBoat = _ctx.isOwn;
  const boat = _ctx.boat;
  if(!boat) return;
  const def = BOAT_TYPES[boat.type];
  const img = boatImages[getBoatImageKey(boat)];
  const imgSrc = img ? img.src : '';
  const capacity = getBoatCapacity(boat);
  const currentHealth = getBoatHealth(boat);
  const tripMin = getBoatFishingTime(boat) ? (getBoatFishingTime(boat)/60000).toFixed(1) : 'سريع';
  const displayName = boat.customName || def.name;

  const body = document.getElementById('shipDetailBody');
  body.innerHTML = `
    <div style="background:#F2E9D8;min-height:100%;">
      <div class="shm-page-header">
        <button onclick="showScreen('mainScreen')">←</button>
        <span>تفاصيل السفينة</span>
        <span style="width:44px;"></span>
      </div>
      <div class="shm-detail-img-wrap">
        <img alt="" src="${imgSrc}" style="width:140px;height:auto;object-fit:contain;">
      </div>
      <div class="shm-detail-card">
        <div style="direction:rtl;">
          <div class="shm-detail-stat"><span>الاسم</span><b>${displayName}${isOwnBoat ? ` <span onclick="renameShip('${boatId}')" style="color:#2f6fd0;font-size:12px;cursor:pointer;font-weight:normal;">تعديل</span>` : ''}</b></div>
          <div class="shm-detail-stat"><span>النوع</span><b>${def.name}</b></div>
          ${(isOwnBoat && boat.rentUntil) ? `<div class="shm-detail-stat"><span>مستأجرة — المتبقي</span><b style="direction:ltr;unicode-bidi:isolate;">${rentLeftText(boat)}</b></div>` : ''}
          <div class="shm-detail-stat"><span>القدرة</span><b>${capacity.toLocaleString('en-US')}</b></div>
          <div class="shm-detail-stat"><span>صحة السفينة</span><b style="direction:ltr;unicode-bidi:isolate;">${Math.floor(currentHealth).toLocaleString('en-US')}/${capacity.toLocaleString('en-US')}</b></div>
          <div class="shm-detail-stat"><span>سرعة الصيد</span><b>${tripMin}</b></div>
        </div>
      </div>
      ${['researchCenter','dredger','ambush'].includes(boat.type) ? `<div class="shm-detail-note">يمكن لهذه السفينة العمل مع بعض السفن الأخرى للحصول على أسماك خاصه</div>` : ''}
      ${tribeShipUpgradeConditionText(boat.type, boat.upgradeLevel || 1) ? `<div class="shm-detail-note">${tribeShipUpgradeConditionText(boat.type, boat.upgradeLevel || 1)}</div>` : ''}
      <button class="shm-buy-btn" onclick="showCrewAssignMenu('${boatId}')">تخصيص طاقم</button>
      <button class="shm-buy-btn" style="margin-top:6px;" onclick="showRepairMenu('${boatId}')">استخدم صندوق الأدوات</button>
      <div class="shm-back-wrap">
        <button onclick="showScreen('mainScreen')" class="shm-back-btn">← عودة</button>
      </div>
    </div>`;
  showScreen('shipDetailScreen');
}

function boatDisplayName(boat) {
  const def = BOAT_TYPES[boat.type];
  return boat.customName || def.name;
}

let _renameBoatId = null;
function renameShip(boatId) {
  const boat = STATE.boats.find(b => String(b.id) === String(boatId));
  if(!boat) return;
  const def = BOAT_TYPES[boat.type];
  const current = boat.customName || def.name;
  _renameBoatId = boatId;
  const input = document.getElementById('renameShipInput');
  if(input) input.value = current;
  document.getElementById('renameShipOverlay').style.display = 'flex';
}
function closeRenameShipPopup() {
  document.getElementById('renameShipOverlay').style.display = 'none';
  _renameBoatId = null;
}
function confirmRenameShip() {
  const boatId = _renameBoatId;
  const boat = STATE.boats.find(b => String(b.id) === String(boatId));
  const input = document.getElementById('renameShipInput');
  const newName = input ? input.value.trim() : '';
  if(boat && newName) {
    boat.customName = newName;
  }
  document.getElementById('renameShipOverlay').style.display = 'none';
  _renameBoatId = null;
  if(boat) showShipDetail(boatId);
}
let _currentBoatMenuId = null;
function onBoatClick(e, id) {
  e.stopPropagation();
  const boat = STATE.boats.find(b=>b.id===id);
  if(!boat) return;
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  const alreadyOpenForThisBoat = _currentBoatMenuId === id && overlay.style.display === 'flex';
  hideAllMenus();
  overlay.style.display = 'none';
  if(alreadyOpenForThisBoat) { _currentBoatMenuId = null; return; }
  _currentBoatMenuId = id;
  if(boat.fishing) showFishingMenu(id);
  else showLaunchMenu(id);
}
document.addEventListener('click', hideAllMenus);

// ── SPECIAL FISH (multi-boat combo) SYSTEM ──────────────────
const SPECIAL_FISH_COMBOS = [
  {
    id: 'japaneseSpiderCrab',
    requiredCounts: { ambush: 2, advanced: 1 },
    leadBoatType: 'ambush',
    chance: 0.5
  },
  {
    id: 'piranha',
    requiredCounts: { dredger: 1, advanced: 1, basic: 1 },
    leadBoatType: 'dredger',
    chance: 0.5
  },
  {
    id: 'flowerhorn',
    requiredCounts: { dredger: 1, xship: 1, basic: 1 },
    leadBoatType: 'dredger',
    chance: 0.5
  },
  {
    id: 'mosesSole',
    requiredCounts: { dredger: 1, bigFishingBoat: 1, schooner: 1 },
    leadBoatType: 'dredger',
    chance: 0.5
  },
  {
    id: 'marlin',
    requiredCounts: { dredger: 1, yacht: 1, ambush: 1 },
    leadBoatType: 'dredger',
    chance: 0.5
  },
  {
    id: 'killerWhale',
    requiredCounts: { navalExpo: 1, speedBoat: 2 },
    leadBoatType: 'navalExpo',
    chance: 0.5
  },
  {
    id: 'dolphin',
    requiredCounts: { navalExpo: 1, dredger: 1, xship: 1 },
    leadBoatType: 'navalExpo',
    chance: 0.5
  },
  {
    id: 'abalone',
    requiredCounts: { researchCenter: 1, basic: 2 },
    leadBoatType: 'researchCenter',
    chance: 0.5
  },
  {
    id: 'seahorseRare',
    requiredCounts: { researchCenter: 1, advanced: 1, basic: 1 },
    leadBoatType: 'researchCenter',
    chance: 0.5
  },
  {
    id: 'octopus',
    requiredCounts: { researchCenter: 1, iceBoat: 1, ambush: 1 },
    leadBoatType: 'researchCenter',
    chance: 0.5
  },
  {
    id: 'seaUrchin',
    requiredCounts: { researchCenter: 1, dredger: 1, trawler: 1 },
    leadBoatType: 'researchCenter',
    chance: 0.5
  },
  {
    id: 'humpbackWhale',
    requiredCounts: { researchCenter: 1, navalExpo: 1, advanced: 1 },
    leadBoatType: 'researchCenter',
    chance: 0.5
  },
  {
    id: 'dugong',
    requiredCounts: { submarine: 1, bigFishingBoat: 1, xship: 1 },
    leadBoatType: 'submarine',
    leadBoatMaxLevel: 1,
    chance: 0.5
  },
  {
    id: 'dragonFish',
    requiredCounts: { submarine: 1, iceBoat: 1, schooner: 1 },
    leadBoatType: 'submarine',
    leadBoatMinLevel: 5,
    chance: 0.5
  },
  {
    id: 'mackerel',
    requiredCounts: { dredger: 1, schooner: 1, trawler: 1 },
    leadBoatType: 'dredger',
    chance: 0.5
  },
  {
    id: 'mexicanFish',
    requiredCounts: { researchCenter: 1, bigFishingBoat: 1, trawler: 1 },
    leadBoatType: 'researchCenter',
    chance: 0.5
  },
  {
    id: 'arowana',
    requiredCounts: { ambush: 1, schooner: 1, advanced: 1 },
    leadBoatType: 'ambush',
    chance: 0.5
  }
];
function getOwnedBoatCount(type) {
  return STATE.boats.filter(b => b.type === type).length;
}
function isSpecialComboUnlocked(combo) {
  return Object.keys(combo.requiredCounts).every(t => getOwnedBoatCount(t) >= combo.requiredCounts[t]);
}
function leadBoatLevelOk(combo, boat) {
  const lvl = boat.upgradeLevel || 1;
  if(combo.leadBoatMaxLevel && lvl > combo.leadBoatMaxLevel) return false;
  if(combo.leadBoatMinLevel && lvl < combo.leadBoatMinLevel) return false;
  return true;
}
function rollWithAlternatingBias(boat, key, baseChance) {
  if(!boat._altBias) boat._altBias = {};
  const last = boat._altBias[key];
  let result;
  if(last === undefined) {
    result = Math.random() < baseChance;
  } else if(last) {
    result = Math.random() < (1 - 0.7); // got it last time → 70% chance to switch away this time
  } else {
    result = Math.random() < 0.7; // missed it last time → 70% chance to switch to it this time
  }
  boat._altBias[key] = result;
  return result;
}

// ══ FISHING ═══════════════════════════════════════════════
// Computes and applies a boat's current fish progress from real elapsed
// wall-clock time since trip launch (boat.tripStartedAt/_tripDurationMs),
// instead of a fixed per-tick counter. This means catch progress is correct
// even after the tab was backgrounded/throttled or fully closed and
// reopened later — 30 real minutes passing now actually means the boat is
// proportionally fuller, not frozen wherever a live counter last ticked.
function refreshBoatFishProgress(boat) {
  // A timer left behind by an old/replaced boat object must never touch the
  // meter (it shares the same element ids as the live boat) — stop it.
  if (typeof STATE !== 'undefined' && STATE.boats && !STATE.boats.includes(boat)) {
    if (boat.interval) { clearInterval(boat.interval); boat.interval = null; }
    return;
  }
  if (!boat.fishing || !boat.tripStartedAt || !boat._tripDurationMs || !boat._tripEffectiveCap) return;
  const elapsed = Date.now() - boat.tripStartedAt;
  const frac = Math.max(0, Math.min(1, elapsed / boat._tripDurationMs));
  boat.fishCount = Math.floor(frac * boat._tripEffectiveCap);
  updateFishBarUI(boat);
  if (boat.fishCount >= boat._tripEffectiveCap) {
    if (boat.interval) { clearInterval(boat.interval); boat.interval = null; }
    // Remove the net even when no interval was running (e.g. the trip finished
    // while the game was closed, or the screen was re-rendered afterwards).
    removeFishingNet(boat.id);
  }
}

// A crew member hired while the ship is already out fishing must count right
// away, not only from the next trip. Lucky crew is read when the ship docks, so
// it already applies to the whole catch; the sailor changes the trip's clock, so
// shrink the remaining time by 40% (progress stays exactly where it is now).
function applyCrewMidTrip(boat, key) {
  if (!boat || key !== 'sailor' || boat._tripSailor) return;
  if (!STATE.boats.includes(boat)) return;
  if (!boat.fishing || !boat.tripStartedAt || !boat._tripDurationMs || !boat._tripEffectiveCap) return;
  const now = Date.now();
  const elapsed = now - boat.tripStartedAt;
  if (elapsed >= boat._tripDurationMs) return; // trip already full
  boat._tripSailor = true;
  boat.tripStartedAt = Math.round(now - elapsed * 0.6);
  boat._tripDurationMs = Math.round(boat._tripDurationMs * 0.6);
  refreshBoatFishProgress(boat);
  if (typeof scheduleOaBoatSync === 'function') scheduleOaBoatSync();
}

function goFishing(id) {
  hideAllMenus();
  const boat = STATE.boats.find(b=>b.id===id);
  // The stop-theft penalty blocks stealing only; fishing stays allowed.
  if(boat && boat.rentUntil && Date.now() >= boat.rentUntil) { sbcInfoMsg('انتهت مدة استئجار هذه السفينة'); checkRentalExpiry(true); return; }
  if(!canBoatFish(boat)) { showLowHealthBlockedMessage(id); return; }
  const def  = Object.assign({}, BOAT_TYPES[boat.type]);
  if(boat.type === 'submarine') {
    const lvl = boat.upgradeLevel || 1;
    if(lvl === 2) { def.capacity = 43000; def.fishTypes = ['squid','cod','deepmonster']; }
    if(lvl === 3) { def.capacity = 48000; def.fishTypes = ['predatoreel','seahorse']; }
    if(lvl === 4) { def.capacity = 55000; def.fishTypes = ['squid','seahorse','longnose']; }
    if(lvl === 5) { def.capacity = 60000; def.fishTypes = ['seaSnake','chinesewhale']; }
    if(lvl >= 6) { def.capacity = 70000; def.fishTypes = ['seahorse','chinesewhale','krill']; }
  } else if(TRIBE_SHIP_UPGRADE_REQS[boat.type]) {
    def.capacity = getBoatCapacity(boat);
  }
  // Rule: lower health = lower catch. The health% is locked in for the whole
  // trip at launch time (an attack landing mid-trip shouldn't retroactively
  // shrink a catch that's already most of the way there). A full-health
  // boat still reaches def.capacity exactly as before.
  const tripHealthPct = getBoatHealthPct(boat);
  boat._tripEffectiveCap = Math.max(1, Math.round(def.capacity * tripHealthPct));
  const sailorActiveAtLaunch = boat.hasSailor && Date.now() < (boat.sailorUntil||0);
  const perFishMs = def.fishTypes
    ? Math.floor((getBoatFishingTime(boat) / getBoatCapacity(boat)) * (sailorActiveAtLaunch ? 0.6 : 1))
    : Math.floor(def.intervalMs * (sailorActiveAtLaunch ? 0.6 : 1));
  // tripStartedAt + _tripDurationMs together let the game compute "how full
  // should this be right now" purely from wall-clock time, correct even if
  // the tab was closed the whole time — synced to Firestore in oaSyncBoats
  // so a reload/relogin can resume it exactly, not just approximate it.
  boat._gemPrefetch = null;
  if (boat.interval) { clearInterval(boat.interval); boat.interval = null; }
  boat.tripStartedAt = Date.now();
  boat._tripLaunchedAt = boat.tripStartedAt;
  const thisTripStart = boat.tripStartedAt;
  boat._tripToken = thisTripStart;
  boat._tripDurationMs = perFishMs * boat._tripEffectiveCap;
  boat._tripSailor = !!sailorActiveAtLaunch;
  boat.fishing=true; boat.fishCount=0; updateHudSlots();

  // Tribe ships: tell the server a trip started (fire-and-forget — the trip
  // plays out visually regardless of this call's outcome; if it fails, the
  // ship just won't be eligible for a gem roll when it docks).
  if (TRIBE_SHIP_UPGRADE_REQS[boat.type] && typeof oaCallFunction === 'function') {
    oaCallFunction('startTribeShipTrip', 'europe-west1', { boatId: String(id), shipType: boat.type })
      .catch(err => console.error('startTribeShipTrip failed:', err));
  }
  // Every boat (this one included): tell the server a fish-catching trip
  // started, so it can independently recompute the real catch at dock time
  // (finishTrip) instead of trusting whatever this device reports. Also
  // fire-and-forget — the trip plays out visually regardless of the
  // outcome; if this fails, dockBoat's finishTrip call just won't find a
  // trip on record and the catch will be 0 (same as never having launched).
  if (typeof oaCallFunction === 'function') {
    oaCallFunction('startTrip', 'europe-west1', { boatId: String(id) })
      .then(r => {
        // The server's trip is the real one — line the meter up with it
        // (start time converted to this phone's clock, its duration, its
        // capacity and its fish type), so what the player sees is exactly
        // what finishTrip will pay at the dock.
        if (!r || !r.ok || !boat.fishing || boat._tripToken !== thisTripStart) return;
        const offset = (typeof r.serverNow === 'number') ? (r.serverNow - Date.now()) : 0;
        boat.tripStartedAt = Math.round(r.startedAt - offset);
        boat._tripDurationMs = r.durationMs;
        boat._tripEffectiveCap = r.effectiveCap;
        if (r.fishType) { boat._tripFishType = r.fishType; boat._lastFishType = r.fishType; }
        boat._tripSailor = boat._tripSailor || false;
        refreshBoatFishProgress(boat);
        if (typeof scheduleOaBoatSync === 'function') scheduleOaBoatSync();
      })
      .catch(err => {
        console.error('startTrip failed:', err);
        if (boat._tripToken !== thisTripStart) return;
        boat._tripStartFailed = true;
        const penaltyMatch = String((err && err.message) || '').match(/Boat penalty:(\d+)/);
        if (!penaltyMatch) return;
        STATE.stealPenalty = { boatId: String(id), until: Number(penaltyMatch[1]) };
        if (boat.interval) { clearInterval(boat.interval); boat.interval = null; }
        boat.fishing = false; boat.fishCount = 0; boat.tripStartedAt = null;
        const mins = Math.max(1, Math.ceil((Number(penaltyMatch[1]) - (Date.now() + (window.MON_SERVER_OFFSET || 0))) / 60000));
        renderBoats(); updateHudSlots();
        sbcInfoMsg(`هذه السفينة معاقبة بسبب إيقاف السرقة — باقي ${mins >= 60 ? 'ساعة' : mins + ' دقيقة'}`);
      });
  }
  boat._tripStartFailed = false;

  // Pick fish type for this trip (for special boats)
  if(def.fishTypes) {
    if(def.fishTypes.length > 1 && boat._lastFishType && def.fishTypes.includes(boat._lastFishType)) {
      // 70% chance: switch to a different fish type than last catch. 30%: same type again.
      if(Math.random() < 0.7) {
        const otherTypes = def.fishTypes.filter(t => t !== boat._lastFishType);
        boat._tripFishType = otherTypes[Math.floor(Math.random() * otherTypes.length)];
      } else {
        boat._tripFishType = boat._lastFishType;
      }
    } else {
      boat._tripFishType = def.fishTypes[Math.floor(Math.random() * def.fishTypes.length)];
    }
    boat._lastFishType = boat._tripFishType;
    SPECIAL_FISH_COMBOS.forEach(combo => {
      if(boat.type === combo.leadBoatType && isSpecialComboUnlocked(combo) && leadBoatLevelOk(combo, boat)) {
        if(rollWithAlternatingBias(boat, combo.id, combo.chance)) {
          boat._tripFishType = combo.id;
        }
      }
    });
  }
  const lp=getLakePos(boat);
  const wrapper=document.getElementById('boat_'+id);
  wrapper.style.left=lp.left; wrapper.style.top=lp.top;
  document.getElementById('fishBar_'+id).style.width='0%';
  updateFishBarUI(boat);
  setTimeout(()=>{
    // Docked again (or relaunched) during the 1.7s sail-out → this trip is gone.
    if (!boat.fishing || boat._tripToken !== thisTripStart) return;
    if(!document.getElementById('net_'+id)) {
      const net = document.createElement('img');
      net.className = 'fishing-net';
      net.id = 'net_' + id;
      net.src = NET_FRAME_1;
      wrapper.appendChild(net);
    }
    positionFishingNet(id);
    const barsEl = document.getElementById('bars_'+id);
    if(barsEl) barsEl.className = 'bars visible is-fishing';
    const ftEl = document.getElementById('fishBarTrack_'+id);
    if(ftEl) ftEl.style.display = 'block';
    if (boat.interval) clearInterval(boat.interval); // never run two timers for one ship
    boat.interval = setInterval(() => refreshBoatFishProgress(boat), 1000);
  },1700);
}

const MIN_CATCH_PCT = 5;

// ══ TRIBE SHIP GEM PREFETCH ═══════════════════════════════
// The gem roll lives on the server (finishTribeShipTrip). Waiting for it at
// dock time made tribe ships feel laggy, so instead:
//  • trip not complete when docked → gems are impossible, dock is instant and
//    the server call just runs in the background to close the trip record;
//  • trip complete → we ask the server shortly AFTER the trip is done (with a
//    safety margin so the server surely counts it as full), keep the answer,
//    and use it instantly when the player taps dock.
// The answer is also kept in localStorage per trip, so a reload between the
// prefetch and the dock can't lose it (the server only answers once per trip).
const GEM_PREFETCH_MARGIN_MS = 3000;
// Tribe ships are gem-eligible from 95% of the trip (server: finishTribeShipTrip
// accepts elapsed >= 95% of its recorded requiredMs, which is never longer
// than this ship's own trip clock), so the answer is ready before the bar fills.
const TRIBE_GEM_MIN_FRAC = 0.95;
function _gemPrefetchStoreKey(boat) {
  const uid = (window.oaAuth && window.oaAuth.uid) || 'anon';
  return 'oaGemPrefetch_' + uid + '_' + boat.id + '_' + (boat.tripStartedAt || 0);
}
function _gemPrefetchLoad(boat) {
  try { const v = localStorage.getItem(_gemPrefetchStoreKey(boat)); return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
function _gemPrefetchSave(boat, result) {
  try { localStorage.setItem(_gemPrefetchStoreKey(boat), JSON.stringify(result || {})); } catch (e) {}
}
function _gemPrefetchClear(boat) {
  try { localStorage.removeItem(_gemPrefetchStoreKey(boat)); } catch (e) {}
  boat._gemPrefetch = null;
}
function isTribeTripReadyForGem(boat) {
  if (!boat.fishing || !boat.tripStartedAt || !boat._tripDurationMs) return false;
  const needed = boat._tripDurationMs * TRIBE_GEM_MIN_FRAC + GEM_PREFETCH_MARGIN_MS;
  return (Date.now() - boat.tripStartedAt) >= needed;
}
function prefetchTribeGemResult(boat) {
  if (boat._gemPrefetch) return boat._gemPrefetch;
  const stored = _gemPrefetchLoad(boat);
  if (stored) { boat._gemPrefetch = Promise.resolve({ ok: true, result: stored }); return boat._gemPrefetch; }
  boat._gemPrefetch = oaCallFunction('finishTribeShipTrip', 'europe-west1', { boatId: String(boat.id) })
    .then(result => { _gemPrefetchSave(boat, result); return { ok: true, result }; })
    .catch(err => {
      console.error('finishTribeShipTrip prefetch failed:', err);
      boat._gemPrefetch = null; // allow a retry (next tick, or live at dock)
      return { ok: false };
    });
  return boat._gemPrefetch;
}
function checkTribeGemPrefetches() {
  try {
    if (typeof STATE === 'undefined' || !STATE.boats || STATE._visiting) return;
    if (typeof oaCallFunction !== 'function' || !window.oaAuth || !window.oaAuth.idToken) return;
    STATE.boats.forEach(boat => {
      if (!SHIP_GEM_TABLE[boat.type] || boat._gemPrefetch) return;
      if (isTribeTripReadyForGem(boat)) prefetchTribeGemResult(boat);
    });
  } catch (e) { /* tables not ready yet — try again next tick */ }
}
setInterval(checkTribeGemPrefetches, 5000);

// Victim side of a finished real steal: the robbed ship's trip is lost —
// it returns to the dock with no fish (decided rule). Local state only; the
// next boat sync pushes the docked ship so every visitor sees it docked too.
function applyRobbedDock(boat) {
  if (boat.interval) { clearInterval(boat.interval); boat.interval = null; }
  if (typeof _gemPrefetchClear === 'function') _gemPrefetchClear(boat);
  if (boat._incomingSteal && typeof clearRealIncomingSteal === 'function' && boat._incomingSteal.real) clearRealIncomingSteal(boat);
  boat.fishing = false;
  boat.fishCount = 0;
  boat.tripStartedAt = null;
  boat._tripLaunchedAt = null;
  boat._tripDurationMs = 0;
  boat._tripEffectiveCap = 0;
  boat._tripFishType = null;
  boat._tripSailor = false;
  const netEl = document.getElementById('net_' + boat.id);
  if (netEl) netEl.remove();
}

async function dockBoat(id, opts) {
  // v200: opts.silent = docked automatically (ship sent to steal): the catch goes
  // to the warehouse as usual, but no catch popup is shown.
  const silent = !!(opts && opts.silent);
  if (!silent) hideAllMenus();
  const boat=STATE.boats.find(b=>b.id===id);
  if (!boat || !boat.fishing) return;
  refreshBoatFishProgress(boat); // catch up from real elapsed time before reading fishCount below
  if(boat.interval){clearInterval(boat.interval);boat.interval=null;}
  const def = BOAT_TYPES[boat.type];
  // A ship only brings back fish once its green meter has reached MIN_CATCH_PCT;
  // stopping it earlier ends the trip with nothing.
  // (the actual amount — incl. this MIN_CATCH_PCT rule — is decided by the
  // server in finishTrip below; nothing here is trusted for the credit)
  // Decided BEFORE fishing is switched off (isTribeTripReadyForGem needs it).
  const tribeTripComplete = !!(boat._tripEffectiveCap && boat.fishCount >= Math.ceil(boat._tripEffectiveCap * TRIBE_GEM_MIN_FRAC));
  const tribeGemReadyNow = tribeTripComplete && isTribeTripReadyForGem(boat);
  // v105: the catch is predictable from the server-aligned trip (start time,
  // duration, capacity, fish type all came from startTrip), so the popup can
  // show right away; finishTrip still decides and credits, and its answer
  // replaces the shown number if it ever differs.
  const predictedRaw = Math.min(boat.fishCount || 0, boat._tripEffectiveCap || 0);
  const predictedCap = boat._tripEffectiveCap || 0;
  const canPredict = !boat._tripStartFailed && predictedCap > 0 && !!boat.tripStartedAt;
  boat.fishing=false; boat.fishCount=0; updateHudSlots();
  const netEl = document.getElementById('net_'+id);
  if(netEl) netEl.remove();

  // Move the ship back to the dock RIGHT AWAY — before any server call.
  // Tribe ships used to wait here for finishTribeShipTrip (a network round
  // trip, slow on a cold start) before moving at all, which looked like lag.
  // (skipped while visiting another ocean: our ships aren't drawn there, and a
  // visited ship could share the same id — our ocean is redrawn on return)
  if (!STATE._visiting) {
    const dp=getDockPos(boat);
    const wrapper=document.getElementById('boat_'+id);
    if (wrapper) { wrapper.style.left=dp.left; wrapper.style.top=dp.top; }
    const barsEl2 = document.getElementById('bars_'+id);
    if(barsEl2) barsEl2.className = 'bars docked';
    const ftEl2 = document.getElementById('fishBarTrack_'+id);
    if(ftEl2) ftEl2.style.display = 'none';
    const fbEl = document.getElementById('fishBar_'+id);
    if(fbEl) fbEl.style.width = '0%';
  }


  // Tribe-exclusive ships: gem eligibility is now decided server-side —
  // finishTribeShipTrip independently verifies (via its own recorded start
  // time) that the trip actually ran its full duration before rolling the
  // chance, so a client can no longer fake a "full trip" locally to farm
  // gems. SHIP_GEM_TEST_MODE (below, in the gem warehouse section) no
  // longer has any effect here since the roll itself moved server-side.
  const gemDef = SHIP_GEM_TABLE[boat.type];
  let gotGems = false;
  let gemCatch = null;
  const applyGemResult = (tripResult) => {
    if (!(tripResult && tripResult.gotGems)) return false;
    STATE.gems = STATE.gems || { topaz: 0, ruby: 0, emerald: 0 };
    STATE.gems[tripResult.gemKey] = tripResult.newGemAmount != null ? tripResult.newGemAmount : (STATE.gems[tripResult.gemKey] || 0) + tripResult.amount;
    return true;
  };
  if (gemDef && typeof oaCallFunction === 'function') {
    if (!tribeTripComplete) {
      // Early dock: no gems possible → no waiting. Close the server trip in the
      // background (and, just in case the server disagrees, still credit gems).
      _gemPrefetchClear(boat);
      oaCallFunction('finishTribeShipTrip', 'europe-west1', { boatId: String(id) })
        .then(r => { if (applyGemResult(r) && !silent && typeof showSbcMessage === 'function') {
          const gi = GEM_INFO[r.gemKey] || { name: r.gemKey };
          showSbcMessage(`لقد حصلت على ${r.amount} ${gi.name}`);
        } })
        .catch(err => console.error('finishTribeShipTrip failed:', err));
    } else {
      // Full trip: use the prefetched answer (normally already here → instant).
      // Docked inside the safety margin, or the prefetch failed → ask live.
      let pre = null;
      if (boat._gemPrefetch || _gemPrefetchLoad(boat) || tribeGemReadyNow) pre = await prefetchTribeGemResult(boat);
      let tripResult = pre && pre.ok ? pre.result : null;
      if (!pre || !pre.ok) {
        try {
          tripResult = await oaCallFunction('finishTribeShipTrip', 'europe-west1', { boatId: String(id) });
        } catch (err) {
          console.error('finishTribeShipTrip failed:', err);
        }
      }
      _gemPrefetchClear(boat);
      if (applyGemResult(tripResult)) {
        gotGems = true;
        gemCatch = { key: tripResult.gemKey, amount: tripResult.amount };
      }
    }
  }

  // Fish: the server computes the catch from its own trip record (real
  // elapsed time, 5% minimum, lucky crew x2, robbed / low-health = lost)
  // and credits it itself. A gem trip brings no fish (server closed it).
  if (gotGems && gemCatch && !silent && typeof showSbcMessage === 'function') showSbcMessage(`لقد حصلت على ${gemCatch.amount} ${(GEM_INFO[gemCatch.key] || { name: gemCatch.key }).name}`);
  if (canPredict && typeof oaCallFunction === 'function') {
    // v192: check the server first (max 1.5 s) so a ship that lost its trip to
    // an attack or a robbery never shows a catch it won't get.
    // v199: use the answer fetched when the menu opened (waits at most 0.3 s,
    // and never redraws the ships — the redraw restarted the dock slide).
    let truth = null;
    const pre = boat._truth; boat._truth = null;
    if (pre && Date.now() - pre.at < 60000) {
      truth = pre.result !== undefined ? pre.result
        : await Promise.race([pre.promise, new Promise(r => setTimeout(() => r(null), 300))]);
    }
    if (truth && truth.health != null && truth.healthTs != null && boat._healthTs !== truth.healthTs) {
      boat._health = truth.health; boat._healthTs = truth.healthTs;
      if (typeof refreshHealthBar === 'function') refreshHealthBar(boat.id);
    }
    const tripGone = !!(truth && truth.tripGone);
    const pType = boat._tripFishType || 'sardines';
    const pPct = (predictedRaw / predictedCap) * 100;
    const pBase = (pPct >= MIN_CATCH_PCT && !tripGone) ? predictedRaw : 0;
    const pMult = (pBase > 0 && isCrewActiveOnBoat(boat, 'lucky')) ? 2 : 1;
    const pFinal = pBase * pMult;
    const pNew = (pFinal > 0 && !STATE.discovered.has(pType)) ? pType : null;
    // Show it in the warehouse right away too; the server's number replaces it.
    STATE._fishLocalUntil = Date.now() + 15000;
    if (pFinal > 0) {
      applyFreshnessDecay();
      STATE[pType] = (STATE[pType] || 0) + pFinal;
      STATE.discovered.add(pType);
    }
    const shownTrip = boat._tripToken;
    showDockCatchResult(boat, def, false, null, pFinal, pBase, pMult, pType, pNew, false, silent);
    (async () => {
      let sc = null;
      for (let attempt = 0; attempt < 2 && !sc; attempt++) {
        try { sc = await oaCallFunction('finishTrip', 'europe-west1', { boatId: String(id) }); }
        catch (err) { console.error('finishTrip failed:', err); if (attempt === 0) await new Promise(r => setTimeout(r, 1500)); }
      }
      STATE._fishLocalUntil = Date.now() + 1500;
      if (!sc) {
        if (pFinal > 0) STATE[pType] = Math.max(0, (STATE[pType] || 0) - pFinal);
        updateCoinHud();
        showSbcMessage('تعذر الاتصال بالخادم، لم يتم استلام الصيد');
        return;
      }
      if (sc.gotGems) {
        STATE.gems = STATE.gems || { topaz: 0, ruby: 0, emerald: 0 };
        STATE.gems[sc.gemKey] = sc.newGemAmount;
        if (!silent) showSbcMessage(`لقد حصلت على ${sc.amount} ${(GEM_INFO[sc.gemKey] || { name: sc.gemKey }).name}`);
      }
      const sFinal = sc.caught || 0;
      const sBase = sc.baseCaught || sFinal;
      const sMult = sc.luckyApplied ? 2 : 1;
      const sType = sc.fishType || pType;
      if (sFinal > 0) {
        STATE[sType] = sc.newQty;
        if (sType === 'sardines') STATE.sardinesFreshness = sc.freshness;
        else { if (!STATE.freshness) STATE.freshness = {}; STATE.freshness[sType] = sc.freshness; }
        STATE.discovered.add(sType);
      }
      if (pFinal > 0 && (sType !== pType || sFinal === 0)) STATE[pType] = Math.max(0, (STATE[pType] || 0) - pFinal);
      updateCoinHud();
      // Only if the server disagrees (rare: robbed, clock drift) — fix the popup.
      if (sFinal !== pFinal || sType !== pType) {
        if (def.fishTypes) boat._lastCatch = { type: sType, amount: sFinal, base: sBase, mult: sMult };
        const toast = document.getElementById('dockToast');
        if (!silent && toast && toast.classList.contains('visible') && boat._tripToken === shownTrip) {
          document.getElementById('dockMsg').innerHTML = dockCatchMessage(def, false, null, boat._lastCatch, sBase, sMult);
          fitDockCatchLine();
        }
      }
    })();
    return;
  }
  let newlyDiscovered = null;
  let serverCatch = null;
  let catchFailed = false;
  if (typeof oaCallFunction === 'function') {
    STATE._fishLocalUntil = Date.now() + 15000;
    for (let attempt = 0; attempt < 2 && !serverCatch; attempt++) {
      try {
        serverCatch = await oaCallFunction('finishTrip', 'europe-west1', { boatId: String(id) });
      } catch (err) {
        console.error('finishTrip failed:', err);
        if (attempt === 0) await new Promise(res => setTimeout(res, 1500));
      }
    }
    if (!serverCatch) catchFailed = true;
  }
  const finalCaught = (serverCatch && serverCatch.caught) || 0;
  const caught = (serverCatch && serverCatch.baseCaught) || finalCaught;
  const luckyBonus = (serverCatch && serverCatch.luckyApplied) ? 2 : 1;
  const catchType = (serverCatch && serverCatch.fishType) || boat._tripFishType || 'sardines';
  if (finalCaught > 0 && serverCatch) {
    applyFreshnessDecay();
    STATE[catchType] = serverCatch.newQty;
    if (catchType === 'sardines') STATE.sardinesFreshness = serverCatch.freshness;
    else { if (!STATE.freshness) STATE.freshness = {}; STATE.freshness[catchType] = serverCatch.freshness; }
    if (!STATE.discovered.has(catchType)) newlyDiscovered = catchType;
    STATE.discovered.add(catchType);
  }
  STATE._fishLocalUntil = Date.now() + 1500;
  showDockCatchResult(boat, def, false, null, finalCaught, caught, luckyBonus, catchType, newlyDiscovered, catchFailed, silent);
}

function dockCatchMessage(def, gotGems, gemCatch, lastCatch, caught, luckyBonus) {
  if (gotGems && gemCatch) {
    const gi = GEM_INFO[gemCatch.key] || { name: gemCatch.key };
    return `<div style="display:flex;align-items:center;justify-content:center;gap:8px;direction:rtl;">
      <span>لقد حصلت على ${gemCatch.amount} ${gi.name}</span>
      <img alt="" src="${gi.icon}" style="width:26px;height:26px;object-fit:contain;flex-shrink:0;">
    </div>`;
  }
  if (def.fishTypes && lastCatch) {
    const {type, amount, base, mult} = lastCatch;
    const info = FISH_INFO[type] || { icon: '🐟', name: type };
    // With lucky crew: real count, fish name, then a green multiplier — 100 ساردين ×2
    const countText = (mult > 1) ? base : amount;
    return amount > 0 ? catchLineHTML(countText, info.name, mult) : `لم تحصل على اي اسماك`;
  }
  return caught > 0 ? catchLineHTML(caught, 'ساردين', luckyBonus) : `لم تحصل على اي اسماك`;
}

function showDockCatchResult(boat, def, gotGems, gemCatch, finalCaught, caught, luckyBonus, catchType, newlyDiscovered, catchFailed, silent) {
  if (gotGems) {
    boat._lastCatch = null;
  } else if (def.fishTypes) {
    boat._lastCatch = { type: catchType, amount: finalCaught, base: caught, mult: luckyBonus };
  }
  updateCoinHud();
  if (silent) return; // v200: auto-dock before stealing — fish credited, no popup
  let catchMsg = dockCatchMessage(def, gotGems, gemCatch, boat._lastCatch, caught, luckyBonus);
  if (catchFailed) catchMsg = 'تعذر الاتصال بالخادم، لم يتم استلام الصيد';
  document.getElementById('dockMsg').innerHTML = catchMsg;
  if(newlyDiscovered) {
    const info = FISH_INFO[newlyDiscovered] || { icon: '🐟', name: newlyDiscovered };
    document.getElementById('newSpeciesImg').innerHTML = fishIconHTML(info, 34);
    document.getElementById('newSpeciesName').textContent = info.name;
    document.getElementById('newSpeciesToast').classList.add('visible');
  } else {
    document.getElementById('dockToast').classList.add('visible');
    fitDockCatchLine();
  }
}

// The catch message is one Arabic sentence, so it gets its own right-to-left
// context (the toast itself is left-to-right, which pushed the ×2 to the wrong
// side of the fish name). Kept on a single line — the font shrinks to fit when
// a long fish name would otherwise wrap.
function catchLineHTML(count, name, mult) {
  const tag = (mult > 1) ? ` <bdi dir="ltr" style="color:#3ddc5f;font-weight:bold;">×${mult}</bdi>` : '';
  return `<div class="catch-line" dir="rtl" style="white-space:nowrap;direction:rtl;">لقد حصلت على ${count} ${name}${tag}</div>`;
}
function fitDockCatchLine() {
  const box = document.getElementById('dockMsg');
  const line = box && box.querySelector('.catch-line');
  if (!line) return;
  let size = 15;
  line.style.fontSize = size + 'px';
  while (line.scrollWidth > line.clientWidth && size > 7) {
    size -= 0.5;
    line.style.fontSize = size + 'px';
  }
}


let _sellId = null;

function sellBoat(id) {
  hideAllMenus();
  const boat = STATE.boats.find(b => b.id === id);
  if (!boat) return;
  const def   = BOAT_TYPES[boat.type];
  const price = Math.floor(def.cost / 2);
  _sellId = id;
  document.getElementById('sellPopupMsg').innerHTML =
    'Sell <strong style="color:#ffdd66">' + def.name + '</strong><br>for <strong style="color:#ffdd66">' + price + ' coins</strong>?';
  document.getElementById('sellPopup').style.display = 'block';
}

async function doSell() {
  document.getElementById('sellPopup').style.display = 'none';
  if (_sellId === null) return;
  const id = _sellId;
  _sellId = null;
  await doSellShipServer(id);
}

function fixBoat(id) { hideAllMenus(); alert('🔨 Boat is being repaired!'); }



// ══ COIN HUD ══════════════════════════════════════════════

function toggleInvSection(key) {
  const content = document.getElementById('inv_' + key);
  const chevron = document.getElementById('inv_chevron_' + key);
  const isOpen = content.style.display !== 'none';
  content.style.display = isOpen ? 'none' : 'block';
  chevron.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
}

// Presentation only: expiry values come from the existing authoritative snapshot.
function gameNowMs() { return Date.now() + (Number(window.MON_SERVER_OFFSET) || 0); }
function temporaryRemainingText(expiry, now = gameNowMs()) {
  const ms = Number(expiry) - now;
  if (!Number.isFinite(ms) || ms <= 0) return 'انتهت المدة';
  const mins = Math.floor(ms / 60000), d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
  const parts = [];
  if (d) parts.push(d.toLocaleString('ar') + ' يوم');
  if (h) parts.push(h.toLocaleString('ar') + ' ساعة');
  if (m || !parts.length) parts.push(m ? m.toLocaleString('ar') + ' دقيقة' : 'أقل من دقيقة');
  return '⏳ باقي ' + parts.join(' و');
}
function temporaryRemainingHTML(expiry, className = 'mkd-desc') {
  if (!Number.isFinite(Number(expiry)) || Number(expiry) <= 0) return '';
  return `<div class="${className}" data-temporary-expiry="${Number(expiry)}">${temporaryRemainingText(expiry)}</div>`;
}
function ownUsedBackgrounds() {
  if (STATE._visiting || !Array.isArray(STATE.usedBackgrounds)) return [];
  const now = gameNowMs();
  return STATE.usedBackgrounds.filter(c => c && BG_DEFS[c.bgId] && Number(c.expiresAt) > now);
}
function backgroundUsageHTML() {
  if (STATE._visiting) return '';
  const used = ownUsedBackgrounds();
  const activeListed = used.some(c => c.bgId === STATE.activeBg);
  let html = (STATE.activeBg !== 'day' && BG_DEFS[STATE.activeBg] && !activeListed) ? `<div class="mkd-desc">الخلفية المستخدمة: ${BG_DEFS[STATE.activeBg].name}</div>${temporaryRemainingHTML(STATE.activeBgExpiry)}` : '';
  html += used.map(c => `<div class="mkd-desc">${BG_DEFS[c.bgId].name}${c.bgId === STATE.activeBg ? ' — مفعّلة الآن' : ''}</div>${temporaryRemainingHTML(c.expiresAt)}`).join('');
  return html + (STATE._ownWarBgType ? `<div class="mkd-desc">الخلفية المحترقة — المدة: ٣ أيام</div>${temporaryRemainingHTML(STATE._ownWarBgExpiry)}` : '');
}
function crewUsageHTML(key) {
  if (STATE._visiting) return '';
  if (key === 'fishTrader') return temporaryRemainingHTML(STATE.fishTraderExpiry);
  if (!CREW_UNTIL_MAP[key]) return '';
  return STATE.boats.filter(b => isCrewActiveOnBoat(b, key)).map(b =>
    `<div class="mkd-desc">${boatDisplayName(b)}</div>${temporaryRemainingHTML(b[CREW_UNTIL_MAP[key]])}`
  ).join('');
}
setInterval(() => {
  if (document.hidden) return;
  document.querySelectorAll('[data-temporary-expiry]').forEach(el => {
    if (el.getClientRects().length) el.textContent = temporaryRemainingText(el.dataset.temporaryExpiry);
  });
}, 15000);

function openInventory() {
  const body = document.getElementById('invBody');

  const crewDefs = getCrewDefs();
  const crewItemsHTML = Object.keys(crewDefs).map(key => {
    const d = crewDefs[key];
    if(d.inv <= 0) return '';
    return `
      <div class="iv-item" onclick="confirmHireCrewFromInventory('${key}')">
        <div class="iv-item-frame">
          <img alt="" src="${d.img}" style="width:26px;height:26px;object-fit:contain;">
        </div>
        <div class="iv-item-count">${d.inv}</div>
      </div>`;
  }).join('');
  const hasCrew = crewItemsHTML.trim().length > 0;

  const ownedBgIds = Object.keys(STATE.bgInventory || {}).filter(id => id !== 'day' && (STATE.bgInventory[id] || 0) > 0);
  const bgItemsHTML = ownedBgIds.map(id => {
    const def = BG_DEFS[id];
    if(!def) return '';
    return `
      <div class="iv-item" onclick="confirmApplyBgFromInventory('${id}')">
        <div class="iv-item-frame">
          <img alt="" src="${def.thumb}" style="width:38px;height:38px;object-fit:cover;border-radius:6px;">
        </div>
        <div class="iv-item-count">${STATE.bgInventory[id]}</div>
      </div>`;
  }).join('');
  const hasBgs = bgItemsHTML.trim().length > 0;

  const ownedWeaponKeys = Object.keys(WEAPON_DEFS).filter(key => (STATE.weapons && STATE.weapons[key] > 0));
  const invWeaponIconSizes = { rocket_small: 30, rocket_medium: 38, rocket_large: 48 };
  const weaponItemsHTML = ownedWeaponKeys.map(key => {
    const w = WEAPON_DEFS[key];
    const iconSize = invWeaponIconSizes[key] || 38;
    return `
      <div class="iv-item">
        <div class="iv-item-frame">
          <img alt="" src="${w.img}" style="width:${iconSize}px;height:${iconSize}px;object-fit:contain;transform:rotate(${weaponIconRotDeg(key)}deg);">
        </div>
        <div class="iv-item-count">${STATE.weapons[key]}</div>
      </div>`;
  }).join('');

  const ownedToolboxKeys = Object.keys(REPAIR_DEFS).filter(key => (STATE.repairItems && STATE.repairItems[key] > 0));
  const toolboxItemsHTML = ownedToolboxKeys.map(key => {
    const r = REPAIR_DEFS[key];
    return `
      <div class="iv-item">
        <div class="iv-item-frame">
          <img alt="" src="${r.img}" style="width:44px;height:44px;object-fit:contain;">
        </div>
        <div class="iv-item-count">${STATE.repairItems[key]}</div>
      </div>`;
  }).join('');

  const weaponsSectionItemsHTML = weaponItemsHTML + toolboxItemsHTML + (typeof shieldCards === 'function' ? shieldCards(true) : '');
  const hasWeapons = weaponsSectionItemsHTML.trim().length > 0;

  function sectionHTML(key, label, itemsHTML, hasItems, emptyMsg) {
    return `
      <div class="iv-section">
        <div class="iv-section-header" onclick="toggleInvSection('${key}')">
          <span class="iv-section-label">${label}</span>
          <span id="inv_chevron_${key}" class="iv-section-chevron" style="transform:rotate(${hasItems ? '180deg' : '0deg'});"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></span>
        </div>
        <div id="inv_${key}" class="iv-section-body" style="display:${hasItems ? 'block' : 'none'};">
          <div class="iv-items">
            ${hasItems ? itemsHTML : `<div class="iv-empty">${emptyMsg}</div>`}
          </div>
        </div>
      </div>`;
  }

  body.innerHTML =
    `<div style="height:4px;"></div>` +
    sectionHTML('crew', 'طاقم', crewItemsHTML, hasCrew, 'لا يوجد طاقم بعد') +
    sectionHTML('bgs', 'خلفيات', bgItemsHTML, hasBgs, 'لا يوجد خلفيات بعد') +
    backgroundUsageHTML() +
    sectionHTML('weapons', 'أسلحة', weaponsSectionItemsHTML, hasWeapons, 'لا يوجد أسلحة بعد') +
    `<div class="iv-back-wrap">
      <button onclick="showScreen('mainScreen')" class="iv-back-btn">← عودة</button>
    </div>`;

  showScreen('inventoryScreen');
}

function confirmApplyBgFromInventory(id) {
  document.getElementById('sbcTitle').textContent = 'هل تريد استخدام هذه الخلفية لمدة ٧ أيام؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';applyBgFromInventory('${id}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

// Applying a background from the inventory: the server takes the background out
// of the inventory and sets it as active (before, only the local count went down,
// so the background could come back on the next sync). Spinner while it runs,
// "تم التفعيل" when done.
async function applyBgFromInventory(id, mode, instanceId) {
  const def = BG_DEFS[id];
  if (!def) return;
  if (!instanceId && (STATE.bgInventory[id] || 0) <= 0) { showSbcMessage('ليس لديك هذه الخلفية'); return; }
  showFullLoadingOverlay();
  try {
    const res = await oaCallFunction('useBackground', 'europe-west1', { bgId: id, ...(instanceId ? { instanceId } : {}) });
    hideFullLoadingOverlay();
    STATE.bgInventory[id] = (res && typeof res.newQty === 'number')
      ? res.newQty : Math.max(0, (STATE.bgInventory[id] || 0) - (instanceId ? 0 : 1));
    if (res?.state?.usedBackgrounds) STATE.usedBackgrounds = res.state.usedBackgrounds;
    if (res?.state?.activeBgInstanceId) STATE.activeBgInstanceId = res.state.activeBgInstanceId;
    // Night background over an active war background: spent, but nothing changes
    // (not set underneath either). Each used copy keeps its own server expiry.
    const nightBlocked = !!(res && res.warKept);
    if (!nightBlocked) {
      STATE.activeBg = id;
      STATE.activeBgExpiry = res?.activeBgExpiryMs || STATE.activeBgExpiry;
    }
    // Any background except the night one ends a war background on our lake
    // (the server decides and tells us; night is consumed but the war stays).
    if (res && res.warCleared) { STATE._ownWarBgType = null; STATE._ownWarBgExpiry = null; }
    if (STATE._visiting && id !== 'nightLake') {
      const bot = BOT_PLAYERS.find(p => p.id === STATE._visitingBotId);
      if (bot) bot._warBgExpiry = null;
    }
    refreshBgDisplay();
    if (mode === 'detail') openBgDetail(id);
    else if (mode === 'market') openMarketTab('bgs');
    else if (mode !== 'none') openInventory(); // refresh the counts
    showSbcMessage(nightBlocked ? 'تم استهلاك الخلفية لكن الخلفية الحربية لم تتغير' : 'تم التفعيل');
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('useBackground failed:', err);
    showSbcMessage('تعذر التفعيل ❌');
  }
}

// Repairing a burnt (war) background from the market: the server charges
// 500,000 coins and clears the war background so the normal background shows.
async function repairWarBg() {
  if (!(STATE._ownWarBgType && (STATE._ownWarBgExpiry || 0) > Date.now())) { showSbcMessage('لا توجد خلفية محترقة'); return; }
  if ((STATE.coins || 0) < 500000) { showSbcMessage('رصيدك غير كافٍ (500,000 🪙)'); return; }
  if (!confirm('إصلاح الخلفية المحترقة مقابل 500,000 🪙؟')) return;
  showFullLoadingOverlay();
  try {
    const res = await oaCallFunction('repairWarBg', 'europe-west1', {});
    hideFullLoadingOverlay();
    if (res && typeof res.newCoins === 'number') STATE.coins = res.newCoins;
    STATE._ownWarBgType = null;
    STATE._ownWarBgExpiry = null;
    refreshBgDisplay();
    if (_mktTab === 'bgs') renderBgsTab();
    showHudCounters();
    showSbcMessage('تم إصلاح الخلفية ✅');
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('repairWarBg failed:', err);
    showSbcMessage('تعذر الإصلاح ❌');
  }
}

let _hireCrewFromInventory = false;
function confirmHireCrewFromInventory(key) {
  document.getElementById('sbcTitle').textContent = 'تعيين';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';_hireCrewFromInventory=true;showScreen('marketScreen');hireCrewMember('${key}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}
// Shared default avatar shown wherever a player has no profile picture set —
// same generic person icon used by the HUD/account-settings avatar, sized
// relative to its container so it fits any avatar box.
var DEFAULT_AVATAR_SVG = '<svg width="60%" height="60%" viewBox="0 0 24 24" fill="none"><path d="M12 12c2.2 0 4-1.8 4-4s-1.8-4-4-4-4 1.8-4 4 1.8 4 4 4z" fill="#fff" fill-opacity="0.85"/><path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6" fill="#fff" fill-opacity="0.85"/></svg>';

var BOT_PLAYERS = [];

var _rankTab = 'ranking';
var _rankPage = 0;

// Real players fetched from getLeaderboard, cached for this session.
// null = not fetched yet (or fetch failed) -> ranking screen falls back to
// BOT_PLAYERS so the screen is never empty while real data loads.
var REAL_LEADERBOARD = null;

function getRankingPool() {
  return (REAL_LEADERBOARD && REAL_LEADERBOARD.length) ? REAL_LEADERBOARD : BOT_PLAYERS;
}

// Profile pictures for ranked players, loaded on demand and kept for the session.
// uid -> data URL, or '' when that player has no picture.
var _rankPicCache = {};
var _rankPicPending = {};
function applyRankPics(list) {
  (list || []).forEach(p => { if (p.id && !p.profilePic && _rankPicCache[p.id]) p.profilePic = _rankPicCache[p.id]; });
}
// Resolves true if new pictures arrived (so the caller can redraw).
async function loadRankPics(ids) {
  const need = (ids || []).filter(id => id && !(id in _rankPicCache) && !_rankPicPending[id]);
  if (!need.length || !window.oaFetchProfilePics) return false;
  need.forEach(id => { _rankPicPending[id] = true; });
  const map = await window.oaFetchProfilePics(need);
  need.forEach(id => { delete _rankPicPending[id]; });
  if (!map) return false;
  need.forEach(id => { _rankPicCache[id] = map[id] || ''; });
  applyRankPics(REAL_LEADERBOARD);
  return true;
}

// ── Shared bits for the tribe member / join-request lists ──
function oaEsc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// A member's picture: mine from STATE; others' from their tribe entry, or (if
// that copy is missing) the one loaded from their own profile.
function tribeMemberPic(m) {
  if (m.isMe) return STATE.profilePic || null;
  return m.profilePic || _rankPicCache[m.uid] || null;
}
// Round avatar, same shape for a real picture and for the default silhouette.
function tribeAvatarHTML(m) {
  const pic = tribeMemberPic(m);
  const base = 'width:56px;height:56px;border-radius:50%;flex-shrink:0;';
  return pic
    ? `<div style="${base}background-image:url('${pic}');background-size:cover;background-position:center;"></div>`
    : `<div style="${base}background:#777;display:flex;align-items:center;justify-content:center;color:#fff;font-size:26px;">${DEFAULT_AVATAR_SVG}</div>`;
}
// Loads pictures for people listed without one, then redraws — only if the
// same list is still on screen when they arrive.
function loadMissingTribePics(people, stillShown, redraw) {
  const ids = (people || []).filter(m => m.uid && !m.isMe && !m.profilePic && !(m.uid in _rankPicCache)).map(m => m.uid);
  if (!ids.length) return;
  loadRankPics(ids).then(changed => { if (changed && stillShown()) redraw(); });
}
function tribeMemberName(uid) {
  const m = ((window._tribeData && window._tribeData.members) || []).find(x => x.uid === uid);
  return (m && m.name) || 'العضو';
}

async function refreshRealLeaderboard() {
  if (!window.oaFetchLeaderboard) return;
  const players = await window.oaFetchLeaderboard();
  if (players && players.length) {
    REAL_LEADERBOARD = players;
    applyRankPics(REAL_LEADERBOARD);
    if (_rankTab === 'ranking') renderRankTab();

    loadRankPics(players.slice(0, 30).map(p => p.id)).then(changed => { if (changed && _rankTab === 'ranking') renderRankTab(); });
  }
}

// Resolves when the promise does, or after `ms` — so a slow/failed network
// call can never leave the player stuck behind the loading spinner.
function oaWithTimeout(promise, ms) {
  return Promise.race([Promise.resolve(promise).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
}

// Loads the real player + tribe rankings FIRST (same full-screen spinner used
// for selling etc.), then enters the screen with the data already in place —
// instead of opening an empty/stale list and redrawing it a moment later.
var _rankOpening = false;
async function openRanking() {
  if (_rankOpening) return;
  _rankOpening = true;
  _rankTab = 'ranking';
  _rankPage = 0;
  showFullLoadingOverlay();
  try {
    await oaWithTimeout(Promise.all([refreshRealLeaderboard(), refreshRealTribeLeaderboard()]), 8000);
    // ...and the first page's profile pictures, so they're there on arrival.
    const firstIds = getRankedPlayersList(getRankingPool()).slice(0, 5).map(p => p.id).filter(Boolean);
    await oaWithTimeout(loadRankPics(firstIds), 5000);
  } finally {
    hideFullLoadingOverlay();
    _rankOpening = false;
  }
  _rankTab = 'ranking';
  _rankPage = 0;
  renderRankTab();
  showScreen('rankingScreen');
}

// Real tribes fetched from getTribeLeaderboard, cached for this session.
// null -> not loaded yet (no fake/placeholder tribes are ever shown).
var REAL_TRIBE_LEADERBOARD = null;
var _tribeLbTried = false;

async function refreshRealTribeLeaderboard() {
  if (!window.oaFetchTribeLeaderboard) return;
  const tribes = await window.oaFetchTribeLeaderboard();
  _tribeLbTried = true;
  if (tribes && tribes.length) {
    REAL_TRIBE_LEADERBOARD = tribes;
    if (_rankTab === 'tribe') renderRankTab();
  }
}

async function openRankTab(tab) {
  _rankTab = tab;
  _rankPage = 0;
  // First time the tribe list is needed (e.g. arriving via "join a tribe"
  // without going through openRanking): load it behind the spinner rather
  // than showing an empty list that then redraws.
  if (tab === 'tribe' && !_tribeLbTried) {
    showFullLoadingOverlay();
    try { await oaWithTimeout(refreshRealTribeLeaderboard(), 8000); }
    finally { hideFullLoadingOverlay(); }
    if (_rankTab !== 'tribe') return; // player switched tabs while it loaded
    renderRankTab();
    return;
  }
  renderRankTab();
  if (tab === 'tribe') refreshRealTribeLeaderboard();
}

function changeRankPage(delta) {
  _rankPage += delta;
  renderRankTab();
}

function paginationControlsHTML(page, totalPages) {
  if (totalPages <= 1) return '';
  const prevDisabled = page <= 0;
  const nextDisabled = page >= totalPages - 1;
  return `
    <div class="rk-pagination">
      <span class="rk-page-btn ${prevDisabled ? 'disabled' : ''}" onclick="${prevDisabled ? '' : 'changeRankPage(-1)'}">السابق</span>
      <span class="rk-page-btn ${nextDisabled ? 'disabled' : ''}" onclick="${nextDisabled ? '' : 'changeRankPage(1)'}">التالي</span>
    </div>`;
}

function updateRankTabStyles() {
  const map = { ranking: 'rankTabRanking', tribe: 'rankTabTribe', friends: 'rankTabFriends', compete: 'rankTabCompete' };
  Object.keys(map).forEach(tabKey => {
    const el = document.getElementById(map[tabKey]);
    if(!el) return;
    el.classList.toggle('active', tabKey === _rankTab);
  });
}

function rankSectionHTML(key, label, itemsHTML, isOpen, searchFn) {
  return `
    ${searchFn ? `
    <div class="rk-searchbar" onclick="${searchFn}()">
      <span class="rk-search-icon">🔍</span>
      <span class="rk-search-placeholder">بحث في ${label}...</span>
    </div>` : ''}
    <div onclick="toggleRankSection('${key}')" class="rk-section-header">
      <span class="rk-section-chevron" style="transform:rotate(${isOpen?180:0}deg);">▼</span>
      <span class="rk-section-label">${label}</span>
    </div>
    <div class="rk-list" style="display:${isOpen?'flex':'none'};">
      ${itemsHTML}
    </div>`;
}

function toggleRankSection(key) {
  window._rankSectionOpen = window._rankSectionOpen === false ? true : false;
  renderRankTab();
}

var FRIENDS_LIST = [];

var FRIEND_REQUESTS = [];

var CHATS = {};
var _activeChatFriendId = null;

function tribeBadgeHTML(tribe) {
  if (!tribe) return '';
  const idx = registerBadgeTribe(tribe);
  return `
    <div class="rk-badge-pill" onclick="event.stopPropagation();openTribeFromBadge(${idx})">
      <span class="rk-badge-pill-name">${tribe.name}</span>
      <div class="rk-badge-pill-icon">${tribeLogoIconHTML(tribe.logo)}</div>
    </div>`;
}

function getRankedPlayersList(otherPlayers) {
  const myTribe = window._tribeData ? { name: window._tribeData.name || 'قبيلتي', logo: window._tribeData.logo || '🏴', mine: true } : null;
  const players = [
    { name: 'أنت', avatar: null, profilePic: null, coins: (STATE.totalEarned != null ? STATE.totalEarned : STATE.peakCoins), id: null, tribe: myTribe },
    ...otherPlayers.map(p => ({ name: p.name, avatar: p.avatar, profilePic: p.profilePic || null, coins: p.coins || 0, id: p.id, tribe: p.tribe || null }))
  ];
  players.sort((a, b) => b.coins - a.coins);
  return players;
}

function buildRankingListHTML(otherPlayers) {
  _badgeTribes = [];
  const players = getRankedPlayersList(otherPlayers);
  const perPage = 5;
  const totalPages = Math.max(1, Math.ceil(players.length / perPage));
  if (_rankPage >= totalPages) _rankPage = totalPages - 1;
  if (_rankPage < 0) _rankPage = 0;
  const start = _rankPage * perPage;
  const pagePlayers = players.slice(start, start + perPage);
  const missingPics = pagePlayers.filter(p => p.id && !p.profilePic && !(p.id in _rankPicCache)).map(p => p.id);
  if (missingPics.length) {
    loadRankPics(missingPics).then(changed => { if (changed && _rankTab === 'ranking') renderRankTab(); });
  }
  const rows = pagePlayers.map((p, localI) => {
    const i = start + localI;
    const topClass = i === 0 ? 'top1' : i === 1 ? 'top2' : i === 2 ? 'top3' : '';
    const isMe = !p.id;
    const cardClass = `${topClass} ${isMe ? 'me' : ''}`.trim();
    const avatarHTML = (isMe && STATE.profilePic)
      ? `<div class="rk-avatar-frame ${topClass}" style="background-image:url('${STATE.profilePic}');background-size:cover;background-position:center;"></div>`
      : (!isMe && p.profilePic)
      ? `<div class="rk-avatar-frame ${topClass}" style="background-image:url('${p.profilePic}');background-size:cover;background-position:center;"></div>`
      : p.avatar
      ? `<div class="rk-avatar-frame ${topClass}">${p.avatar}</div>`
      : `<div class="rk-avatar-frame unknown ${topClass}">${DEFAULT_AVATAR_SVG}</div>`;
    return `
    <div class="rk-card ${p.id ? 'clickable' : ''} ${cardClass}" ${p.id ? `onclick="openIsland('${p.id}')"` : ''}>
      <div class="rk-rank-badge ${topClass}">${i + 1}</div>
      ${avatarHTML}
      <div class="rk-info">
        <div class="rk-name">${p.name}</div>
        ${p.num ? playerIdChipHTML(p.num) : ''}
        ${tribeBadgeHTML(p.tribe)}
      </div>
      <div class="rk-points">
        <span class="rk-points-value">${p.coins.toLocaleString('en-US')}</span>
        <img alt="" src="${INCOME_ICON_IMG}" style="width:18px;height:auto;">
      </div>
      ${p.id ? `<span class="rk-chevron">&#10095;</span>` : ''}
    </div>`;
  }).join('');
  return rows + paginationControlsHTML(_rankPage, totalPages);
}

function getRankSearchPool() {
  return _rankTab === 'friends' ? FRIENDS_LIST : getRankingPool();
}

function playerIdChipHTML(num) {
  const n = String(num).replace(/\D/g, '');
  return `<span class="pid-chip" role="button" aria-label="نسخ ID ${n}" onclick="event.stopPropagation();copyPlayerNumber('${n}', this)">ID ${n} <span class="pid-copy">نسخ</span></span>`;
}
async function copyPlayerNumber(n, el) {
  let ok = false;
  try { await navigator.clipboard.writeText(n); ok = true; } catch (e) {}
  if (!ok) { try { const ta = document.createElement('textarea'); ta.value = n; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e) {} }
  const c = el && el.querySelector('.pid-copy');
  if (c) { c.textContent = ok ? 'تم النسخ ✓' : 'تعذر'; setTimeout(() => { c.textContent = 'نسخ'; }, 1500); }
}

function openRankSearch() {
  if (_rankTab === 'tribe' || _rankTab === 'compete') return;
  const body = document.getElementById('rankSearchBody');
  const inputStyle = 'width:100%;box-sizing:border-box;padding:12px;border:1px solid rgba(240,192,96,0.4);border-radius:10px;font-size:16px;text-align:right;background:rgba(255,255,255,0.06);color:#fff;';
  const btnStyle = 'padding:10px 24px;border:none;border-radius:18px;background:linear-gradient(180deg,#f0c060,#c8920a);color:#0d2a1c;font-size:14px;font-weight:bold;cursor:pointer;';
  body.innerHTML = `
    <div style="text-align:right;margin-bottom:28px;">
      <div style="color:#f0c060;font-size:16px;font-weight:bold;margin-bottom:10px;">البحث بالاسم أو ID</div>
      <input id="rankSearchByName" type="text" maxlength="20" autocomplete="off" oninput="rankNameSearchInput()" style="${inputStyle}" placeholder="اكتب بداية الاسم أو رقم ID">
      <div id="rankSearchResults" style="margin-top:12px;"></div>
    </div>
    <div style="text-align:right;margin-bottom:28px;">
      <div style="color:#f0c060;font-size:16px;font-weight:bold;margin-bottom:10px;">البحث عبر الترتيب</div>
      <input id="rankSearchByPosition" type="number" inputmode="numeric" min="1" style="${inputStyle}" placeholder="أدخل رقم الترتيب">
      <div style="text-align:left;margin-top:10px;">
        <button onclick="searchRankByPosition()" style="${btnStyle}">بحث</button>
      </div>
    </div>
    ${window.oaAuth && window.oaAuth.playerNumber ? `<div style="text-align:right;color:#cfe;font-size:14px;">ID حسابك: ${playerIdChipHTML(window.oaAuth.playerNumber)}</div>` : ''}
    <div style="padding-top:24px;">
      <button onclick="showScreen('rankingScreen')" class="rk-back-btn">← عودة</button>
    </div>`;
  showScreen('rankSearchScreen');
}

function showRankSearchMessage(msg) {
  document.getElementById('sbcTitle').textContent = msg;
  document.getElementById('sbcBtns').innerHTML = `
    <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function searchRankByPosition() {
  const raw = document.getElementById('rankSearchByPosition').value.trim();
  const pos = parseInt(raw, 10);
  const list = getRankedPlayersList(getRankSearchPool());
  if (!pos || pos < 1 || pos > list.length) {
    showRankSearchMessage('لا يوجد لاعب في هذا الترتيب');
    return;
  }
  _rankPage = Math.floor((pos - 1) / 5);
  renderRankTab();
  showScreen('rankingScreen');
}

var _rankNameTimer = null, _rankNameSeq = 0;
function rankNameSearchInput() {
  clearTimeout(_rankNameTimer);
  const box = document.getElementById('rankSearchResults');
  const q = document.getElementById('rankSearchByName').value.replace(/\s+/g, ' ').trim();
  if (!q) { box.innerHTML = ''; return; }
  box.innerHTML = '<div style="color:#9bb;font-size:13px;">جارِ البحث…</div>';
  _rankNameTimer = setTimeout(() => runRankNameSearch(q), 350);
}
async function runRankNameSearch(q) {
  const seq = ++_rankNameSeq;
  const box = document.getElementById('rankSearchResults');
  let list = null;
  try { list = window.oaSearchPlayers ? await window.oaSearchPlayers(q) : []; } catch (e) { list = null; }
  if (seq !== _rankNameSeq || !box) return;
  if (!list) { box.innerHTML = '<div style="color:#f99;font-size:13px;">تعذر البحث، حاول مجدداً</div>'; return; }
  if (!list.length) { box.innerHTML = '<div style="color:#9bb;font-size:13px;">لا يوجد لاعب بهذا الاسم أو ID</div>'; return; }
  renderRankSearchResults(list, seq);
}

// Renders search hits with the same card look as the ranking list
// (avatar, name, ID chip, tribe badge, coins).
function renderRankSearchResults(list, seq) {
  const box = document.getElementById('rankSearchResults');
  if (!box || seq !== _rankNameSeq) return;
  _badgeTribes = [];
  const items = list.map(p => ({
    ...p,
    profilePic: (p.self && STATE.profilePic) || _rankPicCache[p.id] || null,
    tribe: p.tribe || (p.self && window._tribeData ? { name: window._tribeData.name || 'قبيلتي', logo: window._tribeData.logo || '🏴', mine: true } : null),
  }));
  const missingPics = items.filter(p => p.id && !p.profilePic && !(p.id in _rankPicCache)).map(p => p.id);
  if (missingPics.length) {
    loadRankPics(missingPics).then(changed => { if (changed) renderRankSearchResults(list, seq); });
  }
  box.innerHTML = items.map(p => {
    const avatarHTML = p.profilePic
      ? `<div class="rk-avatar-frame" style="background-image:url('${p.profilePic}');background-size:cover;background-position:center;"></div>`
      : p.avatar
      ? `<div class="rk-avatar-frame">${p.avatar}</div>`
      : `<div class="rk-avatar-frame unknown">${DEFAULT_AVATAR_SVG}</div>`;
    return `
    <div class="rk-card ${p.self ? 'me' : ''}" ${p.self ? '' : `onclick="openIsland('${p.id}')"`} style="cursor:pointer;">
      ${avatarHTML}
      <div class="rk-info">
        <div class="rk-name">${p.name}${p.self ? ' (أنت)' : ''}</div>
        ${p.num ? playerIdChipHTML(p.num) : ''}
        ${tribeBadgeHTML(p.tribe)}
      </div>
      <div class="rk-points">
        <span class="rk-points-value">${(p.coins || 0).toLocaleString('en-US')}</span>
        <img alt="" src="${INCOME_ICON_IMG}" style="width:18px;height:auto;">
      </div>
      ${p.self ? '' : '<span class="rk-chevron">&#10095;</span>'}
    </div>`;
  }).join('');
}

function openTribeSearch() {
  refreshRealTribeLeaderboard();
  const body = document.getElementById('tribeSearchBody');
  body.innerHTML = `
    <div style="text-align:right;margin-bottom:28px;">
      <div style="color:#f0c060;font-size:16px;font-weight:bold;margin-bottom:10px;">بحث بإسم القبيلة</div>
      <input id="tribeSearchByName" type="text" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid rgba(240,192,96,0.4);border-radius:10px;font-size:16px;text-align:right;background:rgba(255,255,255,0.06);color:#fff;" placeholder="أدخل إسم القبيلة">
      <div style="text-align:left;margin-top:10px;">
        <button onclick="searchTribeByName()" style="padding:10px 24px;border:none;border-radius:18px;background:linear-gradient(180deg,#f0c060,#c8920a);color:#0d2a1c;font-size:14px;font-weight:bold;cursor:pointer;">بحث</button>
      </div>
    </div>
    <div style="text-align:right;">
      <div style="color:#f0c060;font-size:16px;font-weight:bold;margin-bottom:10px;">بحث بترتيب القبيلة</div>
      <input id="tribeSearchByPosition" type="number" min="1" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid rgba(240,192,96,0.4);border-radius:10px;font-size:16px;text-align:right;background:rgba(255,255,255,0.06);color:#fff;" placeholder="أدخل رقم الترتيب">
      <div style="text-align:left;margin-top:10px;">
        <button onclick="searchTribeByPosition()" style="padding:10px 24px;border:none;border-radius:18px;background:linear-gradient(180deg,#f0c060,#c8920a);color:#0d2a1c;font-size:14px;font-weight:bold;cursor:pointer;">بحث</button>
      </div>
    </div>
    <div style="padding-top:24px;">
      <button onclick="showScreen('rankingScreen')" class="rk-back-btn">← عودة</button>
    </div>`;
  showScreen('tribeSearchScreen');
}

function searchTribeByName() {
  const val = document.getElementById('tribeSearchByName').value.trim();
  if (!val) {
    showRankSearchMessage('يرجى إدخال إسم القبيلة');
    return;
  }
  const list = getRankedTribesList();
  window._tribeRankList = list;
  const tribe = list.find(t => t.name === val) || list.find(t => t.name.includes(val));
  if (!tribe) {
    showRankSearchMessage('لا توجد قبيلة بهذا الإسم');
    return;
  }
  openTribeView(tribe);
}

function searchTribeByPosition() {
  const raw = document.getElementById('tribeSearchByPosition').value.trim();
  const pos = parseInt(raw, 10);
  const list = getRankedTribesList();
  window._tribeRankList = list;
  if (!pos || pos < 1 || pos > list.length) {
    showRankSearchMessage('لا توجد قبيلة في هذا الترتيب');
    return;
  }
  _rankPage = Math.floor((pos - 1) / 5);
  renderRankTab();
  showScreen('rankingScreen');
}

function getRankedTribesList() {
  const td = window._tribeData;
  const pool = REAL_TRIBE_LEADERBOARD || [];
  const others = pool.filter(t => !td || t.id !== td.id);
  const tribes = [
    ...(td ? [{ id: td.id, name: td.name || 'قبيلتي', logo: td.logo || getDefaultTribeLogoKey(), donation: td.donation || 0, level: td.level || 1, mine: true }] : []),
    ...others
  ];
  tribes.sort((a, b) => (b.donation || 0) - (a.donation || 0));
  return tribes;
}

function buildTribeRankingListHTML() {
  const tribes = getRankedTribesList();
  window._tribeRankList = tribes;
  if (tribes.length === 0) return `<div class="rk-empty">لا توجد قبائل بعد</div>`;
  const perPage = 5;
  const totalPages = Math.max(1, Math.ceil(tribes.length / perPage));
  if (_rankPage >= totalPages) _rankPage = totalPages - 1;
  if (_rankPage < 0) _rankPage = 0;
  const start = _rankPage * perPage;
  const pageTribes = tribes.slice(start, start + perPage);
  const rows = pageTribes.map((t, localI) => {
    const i = start + localI;
    const topClass = i === 0 ? 'top1' : i === 1 ? 'top2' : i === 2 ? 'top3' : '';
    const cardClass = `${topClass} ${t.mine ? 'me' : ''}`.trim();
    return `
    <div class="rk-card clickable ${cardClass}" onclick="openTribeRankView(${i})">
      <div class="rk-rank-badge ${topClass}">${i + 1}</div>
      <div class="rk-tribe-frame ${topClass}">${tribeLogoIconHTML(t.logo)}</div>
      <div class="rk-info">
        <div class="rk-name">${t.name}${t.mine ? ' (قبيلتك)' : ''}</div>
      </div>
      <div class="rk-points">
        <span class="rk-points-value">${(t.donation || 0).toLocaleString('en-US')}</span>
        <img alt="" src="${TRIBE_MEDAL_IMG}" style="width:18px;height:auto;">
      </div>
      <span class="rk-chevron">&#10095;</span>
    </div>`;
  }).join('');
  return rows + paginationControlsHTML(_rankPage, totalPages);
}

var _tribeRankViewIndex = 0;
var _tribeRankViewTab = 'home';
var _tribeRankViewTribe = null;
var _tribeRankViewReturnScreen = 'rankingScreen';
var _badgeTribes = [];

function registerBadgeTribe(tribe) {
  _badgeTribes.push(tribe);
  return _badgeTribes.length - 1;
}

function openTribeFromBadge(idx) {
  const t = _badgeTribes[idx];
  if (!t) return;
  openTribeView(t);
}

async function openTribeView(tribe) {
  if (!tribe) return;
  if (tribe.mine || (tribe.id && window._tribeData && window._tribeData.id === tribe.id)) {
    // The player's own tribe opens the real, full management screen —
    // only OTHER tribes get the simplified 2-tab view below.
    openQabila();
    return;
  }
  const activeEl = document.querySelector('.screen.visible');
  if (activeEl) _tribeRankViewReturnScreen = activeEl.id;
  _tribeRankViewTab = 'home';
  // Real tribes (from the leaderboard/search) only carry a lightweight
  // summary — fetch the full doc (real members) before rendering. Mock
  // tribes (no real .id) already carry mockMembers/statement locally.
  _tribeRankViewTribe = tribe.id && window.oaFetchTribeById ? ((await window.oaFetchTribeById(tribe.id)) || tribe) : tribe;
  renderTribeRankView();
  showScreen('tribeRankViewScreen');
}

function openTribeRankView(i) {
  const t = (window._tribeRankList || [])[i];
  openTribeView(t);
}

function openTribeRankViewTab(tab) {
  _tribeRankViewTab = tab;
  renderTribeRankView();
}

function renderTribeRankView() {
  const t = _tribeRankViewTribe;
  if (!t) return;
  const titleEl = document.getElementById('tribeRankViewTitle');
  if (titleEl) titleEl.textContent = t.name;

  ['home', 'members'].forEach(key => {
    const el = document.getElementById('tribeRankViewTab_' + key);
    if (el) el.classList.toggle('active', key === _tribeRankViewTab);
  });

  const body = document.getElementById('tribeRankViewBody');
  const backBtn = `<div class="tdb-back-wrap">
      <button onclick="showScreen('${_tribeRankViewReturnScreen}')" class="tdb-back-btn">← عودة</button>
    </div>`;

  if (_tribeRankViewTab === 'home') {
    const members = t.mockMembers || [];
    const leader = members.find(m => m.isSheikh);
    const leaderHTML = leader
      ? (leader.uid
          ? `<span onclick="openIsland('${leader.uid}')" style="color:#4fa8ff;cursor:pointer;text-decoration:underline;">${leader.name}</span>`
          : `<span style="color:#4fa8ff;">${leader.name}</span>`)
      : '';
    body.innerHTML = `
      <div style="padding:24px;text-align:right;">
        <div style="color:#f0c060;font-size:18px;margin-bottom:14px;">الإسم: ${t.name}</div>
        <div style="text-align:left;margin-bottom:14px;"><span onclick="${t.id ? `sendJoinRequestToTribe('${t.id}')` : 'joinTribe()'}" style="display:inline-block;padding:5px 16px;background:#2f8fe0;color:#fff;font-size:14px;font-weight:bold;border-radius:6px;cursor:pointer;">إنضمام</span></div>
        <div style="display:flex;align-items:center;justify-content:flex-end;gap:10px;margin-bottom:16px;">
          <div style="width:76px;height:76px;flex-shrink:0;border:2px solid #f0b43a;border-radius:14px;background:#1a1005;overflow:hidden;box-shadow:0 0 12px rgba(240,180,58,.45);display:flex;align-items:center;justify-content:center;font-size:34px;">${tribeLogoIconHTML(t.logo)}</div>
          <span style="color:#f0c060;font-size:18px;">الرمز:</span>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:18px;margin-bottom:20px;">
          <span style="color:#f0c060;font-size:15px;">المستوى: ${t.level || 1}</span>
        </div>
        <div style="color:#f0c060;font-size:18px;margin-bottom:20px;">إجمالي التبرعات: ${(t.donation || 0).toLocaleString('en-US')}</div>
        ${leader ? `<div style="color:#f0c060;font-size:18px;margin-bottom:20px;">شيخ القبيلة: ${leaderHTML}</div>` : ''}
        <div style="color:#f0c060;font-size:18px;margin-bottom:8px;">تصريح القبيلة:</div>
      </div>
      <div style="padding:14px 24px;box-sizing:border-box;width:100%;min-height:110px;border:2px solid #c8920a;border-left:none;border-right:none;background:#1a1005;color:#f0c060;font-size:16px;text-align:right;white-space:pre-wrap;">${t.statement || ''}</div>
      <img alt="" src="${TRIBE_STATEMENT_DIVIDER_IMG}" style="display:block;width:100%;height:auto;">` + backBtn;
  } else {
    const members = t.mockMembers || [];
    loadMissingTribePics(members, () => _tribeRankViewTab === 'members' && _tribeRankViewTribe === t, () => renderTribeRankView());
    body.innerHTML = (members.length
      ? members.map(m => `
        <div style="display:flex;flex-direction:row-reverse;align-items:center;gap:12px;padding:16px;border-bottom:2px solid #7a2020;">
          <span style="color:#ccc;font-size:22px;flex-shrink:0;">&#10095;</span>
          <img alt="" src="${TRIBE_MEDAL_IMG}" style="width:40px;height:auto;flex-shrink:0;">
          <div style="text-align:right;flex:1;">
            <div style="color:#fff;font-size:17px;font-weight:bold;">${oaEsc(m.name)}</div>
            <div style="color:#f0c060;font-size:15px;margin-top:4px;">${m.donations || 0}</div>
          </div>
          ${m.isSheikh ? `<img alt="" src="${TRIBE_CROWN_IMG}" style="width:32px;height:auto;flex-shrink:0;">` : ''}
          ${tribeAvatarHTML(m)}
        </div>`).join('')
      : `<div style="padding:60px 20px;text-align:center;color:#f0c060;font-size:15px;">لا يوجد أعضاء</div>`) + backBtn;
  }
}


function renderRankTab() {
  updateRankTabStyles();
  const body = document.getElementById('rankBody');
  const backBtn = `<div class="rk-back-wrap">
      <button onclick="showScreen('mainScreen')" class="rk-back-btn-wood">← عودة</button>
    </div>`;
  if (_rankTab === 'ranking') {
    const sectionOpen = window._rankSectionOpen !== false;
    body.innerHTML = rankSectionHTML('ranking', 'الترتيب', buildRankingListHTML(getRankingPool()), sectionOpen, 'openRankSearch') + backBtn;
  } else if (_rankTab === 'friends') {
    const sectionOpen = window._rankSectionOpen !== false;
    body.innerHTML = rankSectionHTML('ranking', 'الأصدقاء', buildRankingListHTML(FRIENDS_LIST), sectionOpen) + backBtn;
  } else if (_rankTab === 'tribe') {
    const sectionOpen = window._rankSectionOpen !== false;
    body.innerHTML = rankSectionHTML('tribe', 'القبيلة', buildTribeRankingListHTML(), sectionOpen, 'openTribeSearch') + backBtn;
  } else {
    body.innerHTML = `<div class="rk-empty">جارٍ تحميل المنافسات…</div>` + backBtn;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    const metrics = { fishSold:'أكثر بيع سمك', fishCaught:'أكثر صيد سمك', fishType:'أكثر صيد لنوع محدد', attackDamage:'أكثر ضرر على اللاعبين', attackCount:'أكثر عدد هجمات', monsterDamage:'أكثر ضرر على الوحش' };
    const cur = { coins:'ذهب', balance:'رصيد', topaz:'توباز', ruby:'ياقوت', emerald:'زمرد' };
    const fmt = n => Number(n || 0).toLocaleString('ar-SA');
    (window.onlineRequest ? window.onlineRequest('competitions') : Promise.resolve([])).then(list => {
      if (_rankTab !== 'compete') return;
      const now = Date.now();
      const html = (list || []).map(c => {
        const status = c.settled ? 'انتهت ووُزعت الجوائز' : new Date(c.endsAt).getTime() <= now ? 'انتهت — بانتظار توزيع الجوائز' : new Date(c.startsAt).getTime() > now ? 'تبدأ ' + new Date(c.startsAt).toLocaleString('ar-SA') : 'تنتهي ' + new Date(c.endsAt).toLocaleString('ar-SA');
        const r = c.reward || {};
        const rows = (c.board || []).map((b, i) => `<div style="display:flex;justify-content:space-between;padding:6px 10px;border-bottom:1px solid rgba(240,192,96,.15);${i < c.winners ? 'color:#f0c060;font-weight:bold' : 'color:#e8dcc0'}"><span>${i < 3 ? ['🥇','🥈','🥉'][i] : i + 1}. ${esc(b.name)}</span><span>${fmt(b.score)}</span></div>`).join('') || '<div style="padding:10px;color:#cbb">لا يوجد مشاركون بعد</div>';
        return `<div style="margin:12px;border:1px solid #c9a050;border-radius:12px;background:rgba(0,0,0,.25);overflow:hidden"><div style="padding:12px;background:rgba(201,160,80,.15)"><div style="color:#f0c060;font-size:16px;font-weight:bold">🏆 ${esc(c.title)}</div><div style="color:#e8dcc0;font-size:12px;margin-top:4px">${metrics[c.metric] || ''}${c.fishKey ? ' — ' + esc((typeof FISH_NAMES !== 'undefined' && FISH_NAMES[c.fishKey]) || c.fishKey) : ''} · أفضل ${fmt(c.winners)} يفوزون بـ ${fmt(r.amount)} ${r.type === 'currency' ? cur[r.key] || '' : 'خلفية'}</div>${c.description ? `<div style="color:#cbb;font-size:12px;margin-top:4px">${esc(c.description)}</div>` : ''}<div style="color:#9fc;font-size:11px;margin-top:4px">${status}</div><div style="color:#fff;font-size:12px;margin-top:6px">ترتيبك: ${c.mine ? fmt(c.mine) : '—'} · نقاطك: ${fmt(c.myScore)}</div></div>${rows}</div>`;
      }).join('');
      body.innerHTML = (html || `<div class="rk-empty">لا توجد منافسات حاليًا</div>`) + backBtn;
    }).catch(err => { if (_rankTab === 'compete') body.innerHTML = `<div class="rk-empty">${esc(err.message)}</div>` + backBtn; });
  }
}

// ══ SOCIAL POPUP (friends list + private chat, opens over the World page) ══
// Replaces the old full-page socialScreen/chatScreen. Everything is built with
// DOM APIs + textContent (never innerHTML with player-supplied text) so a
// crafted player name / chat message can't inject markup into other players.
var SP = {
  shown: false, view: 'global', tab: 'global', chatId: null, lastChatId: null, menu: null, reqOpen: false,
  pollT: null, tickT: null, closeT: null, toastT: null,
  lastLoad: 0, loadedOnce: false,
  live: {},      // friendUid -> { online, name }  (from Firestore presence)
  seenTs: {},    // friendUid -> timestamp of the newest message seen at the last unread check
  unread: {},    // friendUid -> unread message count
  msgs: {},      // friendUid -> server messages [{id, from, text, ts}]
  pending: {},   // friendUid -> messages being sent [{key, text, ts, failed, acked, ackTs}]
  friendsSig: '', msgsSig: '',
  tk: { lastId: '', queue: [], timer: null },   // live ticker on the World page
  pics: {},      // uid -> profile picture data URL (or null) for global chat avatars
  g: { msgs: [], ids: {}, lastRaw: '', pending: [], sig: '', pollT: null, loaded: false, error: false, lastSend: 0, lastFetch: 0 }
};

function spEl(id) { return document.getElementById(id); }
function spMk(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function spSafePic(u) {
  return (typeof u === 'string' && /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+\/=]+$/.test(u)) ? u : null;
}
function spFillAvatar(el, p) {
  var pic = spSafePic(p && p.profilePic);
  if (pic) { el.style.backgroundImage = 'url("' + pic + '")'; el.textContent = ''; }
  else { el.style.backgroundImage = ''; el.textContent = (p && p.avatar) || '👤'; }
}
function spName(f) { var l = SP.live[f.id]; return (l && l.name) || f.name || 'لاعب'; }
function spIsOnline(id) { var l = SP.live[id]; return !!(l && l.online); }
function spChatId(fid) { return [window.oaAuth.uid, fid].sort().join('_'); }

// ── unread tracking (per device: last-read timestamp per chat) ──
var _socialReadMaps = {};
var _spReadLoaded = {};
var _spReadSaveT = null;
function spReadKey() { return (window.oaAuth && window.oaAuth.uid) || ''; }
function spReadMap() { return _socialReadMaps[spReadKey()] || {}; }
// Read markers persist on the server so the badge stays cleared after re-entering the game.
function spSaveReadMap(m) {
  _socialReadMaps[spReadKey()] = m;
  clearTimeout(_spReadSaveT);
  _spReadSaveT = setTimeout(function () { if (window.oaSaveChatReadMap) window.oaSaveChatReadMap(spReadMap()); }, 1500);
}
function spMarkRead(fid, ts) {
  if (!window.oaAuth || !window.oaAuth.uid) return;
  var m = spReadMap(), cid = spChatId(fid);
  var next = Math.max(m[cid] || 0, ts || 0);
  if (m[cid] !== next) { m[cid] = next; spSaveReadMap(m); }
  if (SP.unread[fid]) { SP.unread[fid] = 0; spUpdateMainBadge(); }
}

async function spRefreshUnread() {
  if (!window.oaFetchChatTail || !window.oaAuth || !window.oaAuth.uid || !FRIENDS_LIST.length) return;
  var map = spReadMap(), changed = false, list = FRIENDS_LIST.slice();
  for (var i = 0; i < list.length; i += 6) {
    await Promise.all(list.slice(i, i + 6).map(async function (f) {
      // 1 cheap read per friend: only the newest message
      var probe = await window.oaFetchChatTail(f.id, 1);
      if (!probe) return;
      var cid = spChatId(f.id);
      var latest = probe.length ? probe[0].ts : 0;
      if (map[cid] == null) { map[cid] = 0; changed = true; }
      if (SP.chatId === f.id && SP.shown) { if (latest > map[cid]) { map[cid] = latest; changed = true; } SP.unread[f.id] = 0; SP.seenTs[f.id] = latest; return; }
      if (SP.seenTs[f.id] === latest && SP.unread[f.id] !== undefined) return; // nothing new since last check
      SP.seenTs[f.id] = latest;
      if (latest <= map[cid]) { SP.unread[f.id] = 0; return; }
      // something newer than what was read: fetch the last few to count the unread ones
      var tail = await window.oaFetchChatTail(f.id, 10);
      if (!tail) return;
      SP.unread[f.id] = tail.filter(function (m) { return m.from === 'them' && m.ts > map[cid]; }).length;
    }));
  }
  if (changed) spSaveReadMap(map);
  spUpdateMainBadge();
}

// Red badge on the World page's social button = conversations with unread messages + pending friend requests
function spUpdateMainBadge() {
  var b = spEl('socialBadge'); if (!b) return;
  var n = FRIEND_REQUESTS.length;
  FRIENDS_LIST.forEach(function (f) { if (SP.unread[f.id] > 0) n++; });
  b.textContent = n > 9 ? '9+' : String(n);
  b.style.display = 'none';
  oaSetRedStar('socialNavBtn', n > 0, 'top:-4px;right:calc(50% - 30px);');
  var tb = spEl('spTabBadge');
  if (tb) { tb.textContent = ''; tb.classList.add('oa-red-star'); oaEnsureRedStarCss(); tb.style.display = n > 0 ? 'block' : 'none'; }
}
var _spBgBusy = false;
async function spBgPoll() {
  if (_spBgBusy || document.hidden || SP.shown || !window.oaAuth || !window.oaAuth.idToken) return;
  _spBgBusy = true;
  try {
    var results = await Promise.all([window.oaFetchFriendRequests(), window.oaFetchFriends()]);
    var reqs = results[0];
    FRIEND_REQUESTS.length = 0; (reqs || []).forEach(function (r) { FRIEND_REQUESTS.push(r); });
    if (!_spReadLoaded[spReadKey()] && window.oaLoadChatReadMap) {
      var srvMap = await window.oaLoadChatReadMap();
      if (srvMap) { var curMap = spReadMap(); for (var rk in srvMap) { if ((srvMap[rk] || 0) > (curMap[rk] || 0)) curMap[rk] = srvMap[rk]; } _socialReadMaps[spReadKey()] = curMap; }
      _spReadLoaded[spReadKey()] = true;
    }
    await spRefreshUnread();
  } catch (e) { console.warn('spBgPoll', e); }
  finally { _spBgBusy = false; }
  spUpdateMainBadge();
}
setInterval(spBgPoll, 60000);
// Live wake-up for friend requests and direct messages.
var _spLiveT = null;
window.spLiveWake = function (dm) {
  clearTimeout(_spLiveT);
  _spLiveT = setTimeout(function () {
    if (SP.shown) { spLoad(true).catch(function () {}); if (dm && SP.chatId) spRefreshChat(SP.chatId); }
    else spBgPoll();
  }, 250);
};
setTimeout(spBgPoll, 8000);

// ── time helpers ──
function spPad(n) { return n < 10 ? '0' + n : '' + n; }
function spTime(ts) { if (!ts) return ''; var d = new Date(ts); return spPad(d.getHours()) + ':' + spPad(d.getMinutes()); }
function spDayKey(ts) { var d = new Date(ts); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
function spDayLabel(ts) {
  var d = new Date(ts), n = new Date(), y = new Date(); y.setDate(n.getDate() - 1);
  if (spDayKey(ts) === spDayKey(n.getTime())) return 'اليوم';
  if (spDayKey(ts) === spDayKey(y.getTime())) return 'أمس';
  return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
}

function spToast(text) {
  var t = spEl('spToast'); if (!t) return;
  t.textContent = text; t.classList.add('show');
  clearTimeout(SP.toastT); SP.toastT = setTimeout(function () { t.classList.remove('show'); }, 2400);
}

// ── open / close ──
function openSocial(tab) { if (tab) SP.tab = tab; spOpen(); }

function spOpen() {
  var root = spEl('socialPopup'); if (!root || SP.shown) return;
  clearTimeout(SP.closeT);
  SP.shown = true; SP.chatId = null;
  var resume = null;   // v133: the friends tab always opens on the friends list
  spSetView(SP.tab === 'global' ? 'global' : 'friends', true);
  root.classList.add('sp-show');
  root.setAttribute('aria-hidden', 'false');
  spRenderFriends(true);
  void root.offsetWidth; // let the browser apply display:flex before the transition starts
  root.classList.add('sp-in');
  spViewport();
  spLoad(true);
  if (resume) spOpenChat(resume, true);
  else if (SP.tab === 'global') spGStart();
  clearInterval(SP.tickT);
  SP.tickT = setInterval(spTick, 20000);
}

function spClose(instant) {
  var root = spEl('socialPopup'); if (!root || !SP.shown) return;
  SP.shown = false; SP.chatId = null;
  spCloseMenu();
  clearTimeout(SP.pollT); clearTimeout(SP.g.pollT); clearInterval(SP.tickT);
  root.classList.remove('sp-in');
  root.setAttribute('aria-hidden', 'true');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  clearTimeout(SP.closeT);
  var finish = function () {
    root.classList.remove('sp-show', 'sp-kb');
    root.style.top = ''; root.style.height = '';
  };
  if (instant === true) finish(); else SP.closeT = setTimeout(finish, 240);
  spBgPoll();
  spTickerSync();
}

// Keeps the popup inside the visible area when the on-screen keyboard is open
function spViewport() {
  var root = spEl('socialPopup'), vv = window.visualViewport;
  if (!root || !SP.shown || !vv) return;
  root.style.top = vv.offsetTop + 'px';
  root.style.height = vv.height + 'px';
  root.classList.toggle('sp-kb', vv.height < window.innerHeight * 0.75);
}
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', spViewport);
  window.visualViewport.addEventListener('scroll', spViewport);
}
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape' || !SP.shown) return;
  if (SP.menu) spCloseMenu(); else spClose();
});

// v133: one full-width page at a time: global chat / friends list / a private chat.
function spSetView(v, instant) {
  SP.view = v;
  var ids = { global: 'spGlobalView', friends: 'spFriendsView', chat: 'spChatView' }, els = {}, prev = {};
  Object.keys(ids).forEach(function (k) {
    els[k] = spEl(ids[k]); prev[k] = els[k].style.transition;
    if (instant) els[k].style.transition = 'none';
  });
  Object.keys(els).forEach(function (k) {
    els[k].classList.toggle('sp-cur', k === v);
    els[k].setAttribute('aria-hidden', k === v ? 'false' : 'true');
  });
  var tf = spEl('spTabFriends'), tg = spEl('spTabGlobal'), onG = v === 'global';
  tf.classList.toggle('active', !onG); tg.classList.toggle('active', onG);
  tf.setAttribute('aria-selected', onG ? 'false' : 'true'); tg.setAttribute('aria-selected', onG ? 'true' : 'false');
  if (instant) { void els.global.offsetWidth; Object.keys(els).forEach(function (k) { els[k].style.transition = prev[k]; }); }
}

function spSetTab(tab) {
  if (tab === 'global') {
    if (SP.view === 'global') return;
    clearTimeout(SP.pollT);
    if (SP.chatId) { SP.lastChatId = SP.chatId; SP.chatId = null; } // private chat isn't on screen any more, so it stops counting as read
    SP.tab = 'global';
    spSetView('global'); spGStart(); spRenderFriends();
  } else {
    // v133: الأصدقاء always shows the full friends list (from global chat or from a private chat)
    if (SP.view === 'friends') return;
    clearTimeout(SP.g.pollT); clearTimeout(SP.pollT);
    if (SP.chatId) { SP.lastChatId = SP.chatId; SP.chatId = null; }
    SP.tab = 'friends';
    spSetView('friends'); spRenderFriends(true);
  }
}
function spBackToFriends() { spSetTab('friends'); }

// ── loading / refresh ──
async function spLoad(force) {
  if (force) {
    SP.lastLoad = Date.now();
    try {
      var res = await Promise.all([window.oaFetchFriendRequests(), window.oaFetchFriends()]);
      FRIEND_REQUESTS.length = 0; (res[0] || []).forEach(function (r) { FRIEND_REQUESTS.push(r); });
    } catch (e) { console.error('spLoad', e); }
    SP.loadedOnce = true;
    if (SP.shown) spRenderFriends();
  }
  await spRefreshStatus();
}
async function spRefreshStatus() {
  var ids = FRIENDS_LIST.map(function (f) { return f.id; });
  if (ids.length && window.oaFetchFriendPresence) {
    var pres = await window.oaFetchFriendPresence(ids);
    if (pres) Object.keys(pres).forEach(function (k) { SP.live[k] = pres[k]; });
    if (SP.shown) { spRenderFriends(); spRefreshChatHeader(); }
  }
  await spRefreshUnread();
  if (SP.shown) spRenderFriends();
}
function spTick() {
  if (!SP.shown || document.hidden) return;
  spLoad(Date.now() - SP.lastLoad >= 45000);
}

// ── friends list ──

function spAvatarBlock(p, online, showDot) {
  var w = spMk('div', 'sp-avwrap'), a = spMk('div', 'sp-av');
  spFillAvatar(a, p); w.appendChild(a);
  if (showDot) w.appendChild(spMk('span', 'sp-dot' + (online ? ' on' : '')));
  return w;
}

function spRenderFriends(force) {
  var box = spEl('spFriendsScroll'); if (!box) return;
  var reqs = FRIEND_REQUESTS.slice();
  var friends = FRIENDS_LIST.slice().sort(function (a, b) {
    var ua = SP.unread[a.id] > 0 ? 0 : 1, ub = SP.unread[b.id] > 0 ? 0 : 1;
    if (ua !== ub) return ua - ub;
    var oa = spIsOnline(a.id) ? 0 : 1, ob = spIsOnline(b.id) ? 0 : 1;
    if (oa !== ob) return oa - ob;
    return spName(a).localeCompare(spName(b), 'ar');
  });
  var sig = JSON.stringify([SP.loadedOnce, SP.chatId, SP.reqOpen,
    reqs.map(function (r) { return [r.id, r.name, (r.profilePic || '').length]; }),
    friends.map(function (f) { return [f.id, spName(f), spIsOnline(f.id), SP.unread[f.id] || 0, (f.profilePic || '').length]; })]);
  if (!force && sig === SP.friendsSig) return;
  SP.friendsSig = sig;

  var online = friends.filter(function (f) { return spIsOnline(f.id); }).length;
  var sum = spEl('spSummary'); sum.textContent = '';
  sum.style.display = friends.length ? 'flex' : 'none';
  var o = spMk('span', online > 0 ? 'sp-onl' : '');
  if (online > 0) o.appendChild(document.createElement('i'));
  o.appendChild(document.createTextNode(online + ' من ' + friends.length + ' متصل'));
  sum.appendChild(o);

  var top = box.scrollTop;
  box.textContent = '';

  // "طلبات الصداقة": its own collapsible label, closed by default, badge shows how many are waiting
  var hdr = spMk('button', 'sp-reqhdr' + (reqs.length ? ' has' : '') + (SP.reqOpen ? ' open' : ' closed'));
  hdr.type = 'button'; hdr.setAttribute('aria-expanded', SP.reqOpen ? 'true' : 'false');
  hdr.appendChild(spMk('span', 'sp-reqlbl', 'طلبات الصداقة'));
  hdr.appendChild(spMk('span', 'sp-reqchev' + (SP.reqOpen ? ' open' : ''), '▼'));
  if (reqs.length) hdr.appendChild(spMk('span', 'sp-reqbadge', reqs.length > 9 ? '9+' : String(reqs.length)));
  hdr.onclick = function () { SP.reqOpen = !SP.reqOpen; spRenderFriends(true); };
  box.appendChild(hdr);
  if (SP.reqOpen) {
    var rb = spMk('div', 'sp-reqbox');
    if (!reqs.length) rb.appendChild(spMk('div', 'sp-reqnone', 'لا توجد طلبات'));
    reqs.forEach(function (r) {
      var card = spMk('div', 'sp-card sp-req');
      var rt = spMk('div', 'sp-reqtop');
      rt.appendChild(spAvatarBlock(r, false, false));
      var info = spMk('div', 'sp-info'); info.appendChild(spMk('div', 'sp-name', r.name || 'لاعب')); rt.appendChild(info);
      card.appendChild(rt);
      var btns = spMk('div', 'sp-rbtns');
      var ok = spMk('button', 'sp-rbtn ok', '✓'); ok.type = 'button'; ok.setAttribute('aria-label', 'قبول');
      ok.onclick = function () { spAcceptReq(r.id, card); };
      var no = spMk('button', 'sp-rbtn no', '✕'); no.type = 'button'; no.setAttribute('aria-label', 'رفض');
      no.onclick = function () { spDeclineReq(r.id, card); };
      btns.appendChild(ok); btns.appendChild(no); card.appendChild(btns);
      rb.appendChild(card);
    });
    box.appendChild(rb);
  }

  if (!friends.length) {
    if (!SP.loadedOnce) {
      box.appendChild(spMk('div', 'sp-empty', 'جارِ التحميل...'));
    } else {
      box.appendChild(spMk('div', 'sp-nofriends', 'لا يوجد أصدقاء'));
    }
  }

  friends.forEach(function (f) {
    var on = spIsOnline(f.id), un = SP.unread[f.id] || 0;
    var card = spMk('div', 'sp-card' + (f.id === SP.chatId ? ' sp-sel' : '')); card.tabIndex = 0; card.setAttribute('role', 'button');
    card.appendChild(spAvatarBlock(f, on, true));
    var info = spMk('div', 'sp-info');
    info.appendChild(spMk('div', 'sp-name', spName(f)));
    info.appendChild(spMk('div', 'sp-stat' + (on ? ' on' : ''), on ? 'متصل' : 'غير متصل'));
    card.appendChild(info);
    if (un > 0) card.appendChild(spMk('span', 'sp-badge', un > 9 ? '9+' : String(un)));
    card.onclick = function () { spOpenChat(f.id); };
    card.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); spOpenChat(f.id); } };
    box.appendChild(card);
  });
  box.scrollTop = top;
}

// Optimistic: the request card disappears at once; the server confirms in the background.
function spDropReqLocal(id, card) {
  var idx = FRIEND_REQUESTS.findIndex(function (r) { return String(r.id || r.uid || r.fromUid) === String(id); });
  var removed = idx >= 0 ? FRIEND_REQUESTS.splice(idx, 1)[0] : null;
  if (card) card.style.display = 'none';
  spUpdateMainBadge();
  return function restore() { if (removed) FRIEND_REQUESTS.splice(Math.max(0, idx), 0, removed); if (card) { card.style.display = ''; card.classList.remove('sp-busy'); } spUpdateMainBadge(); };
}
async function spAcceptReq(id, card) {
  if (card.classList.contains('sp-busy')) return;
  card.classList.add('sp-busy');
  var restore = spDropReqLocal(id, card);
  try { await window.oaAcceptFriendRequest(id); }
  catch (e) { console.error('acceptFriendRequest failed:', e); restore(); spToast('تعذر قبول طلب الصداقة'); return; }
  spToast('تمت إضافة الصديق');
  spLoad(true).catch(function () {}).then(spUpdateMainBadge);
}
async function spDeclineReq(id, card) {
  if (card.classList.contains('sp-busy')) return;
  card.classList.add('sp-busy');
  var restore = spDropReqLocal(id, card);
  try { await window.oaDeclineFriendRequest(id); }
  catch (e) { console.error('declineFriendRequest failed:', e); restore(); spToast('تعذر رفض الطلب'); return; }
  spLoad(true).catch(function () {}).then(spUpdateMainBadge);
}

// ── private chat ──
function spRefreshChatHeader() {
  if (!SP.chatId) return;
  var f = FRIENDS_LIST.find(function (x) { return x.id === SP.chatId; }); if (!f) return;
  var on = spIsOnline(f.id);
  spEl('spChatName').textContent = spName(f);
  var st = spEl('spChatStat'); st.textContent = on ? 'متصل' : 'غير متصل'; st.className = 'sp-chatstat' + (on ? ' on' : '');
  spEl('spChatDot').className = 'sp-dot' + (on ? ' on' : '');
}

function spOpenChat(id, instant) {
  var f = FRIENDS_LIST.find(function (x) { return x.id === id; }); if (!f) return;
  clearTimeout(SP.g.pollT);
  SP.tab = 'friends'; SP.chatId = id; SP.lastChatId = id; SP.msgsSig = ''; delete OA_REPLY.dm; oaRenderReplyBars();
  spFillAvatar(spEl('spChatAv'), f);
  spRefreshChatHeader();
  var inp = spEl('spInput'); inp.value = ''; spInputChanged();
  if (!SP.msgs[id]) SP.msgs[id] = [];
  spRenderMsgs(true);
  spSetView('chat', instant);
  SP.unread[id] = 0; spUpdateMainBadge(); spRenderFriends();
  spPoll(true);
}



function spPoll(immediate) {
  clearTimeout(SP.pollT);
  var id = SP.chatId; if (!id || !SP.shown) return;
  var run = async function () {
    if (SP.chatId !== id || !SP.shown) return;
    if (!document.hidden) await spRefreshChat(id);
    if (SP.chatId === id && SP.shown) SP.pollT = setTimeout(run, window.HAMOUR_LIVE ? 15000 : 3000);
  };
  if (immediate) run(); else SP.pollT = setTimeout(run, 3000);
}

async function spRefreshChat(id) {
  var tail = await window.oaFetchChatTail(id, 60);
  if (tail === null || SP.chatId !== id) return;
  SP.msgs[id] = tail;
  var latest = tail.length ? tail[tail.length - 1].ts : 0;
  spMarkRead(id, latest);
  spRenderMsgs(false);
}

// Server messages + messages still being sent (dropped once the server copy shows up)
function spVisibleMsgs(id) {
  var server = SP.msgs[id] || [], list = server.slice(), used = {}, now = Date.now();
  var pend = (SP.pending[id] || []).filter(function (p) {
    if (!p.acked) return true;
    for (var i = 0; i < server.length; i++) {
      var m = server[i];
      if (!used[i] && m.from === 'me' && m.text === p.text && !(p.known && p.known[m.id])) { used[i] = true; return false; }
    }
    return now - p.ackTs < 15000; // acked but not visible yet: keep briefly, then give up
  });
  SP.pending[id] = pend;
  pend.forEach(function (p) { list.push({ key: p.key, from: 'me', text: p.text, ts: p.ts, pending: !p.failed, failed: !!p.failed, p: p }); });
  return list;
}

function spRenderMsgs(forceBottom) {
  var id = SP.chatId, box = spEl('spMsgs'); if (!id || !box) return;
  var list = spVisibleMsgs(id);
  var sig = list.map(function (m) { return (m.id || m.key) + (m.pending ? 'p' : '') + (m.failed ? 'f' : ''); }).join(',');
  if (!forceBottom && sig === SP.msgsSig) return;
  SP.msgsSig = sig;
  var nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
  box.textContent = '';
  if (!list.length) {
    box.appendChild(spMk('div', 'sp-empty', 'ابدأ المحادثة الآن 👋'));
  } else {
    var lastDay = '';
    list.forEach(function (m) {
      if (m.ts) {
        var dk = spDayKey(m.ts);
        if (dk !== lastDay) { lastDay = dk; box.appendChild(spMk('div', 'sp-day', spDayLabel(m.ts))); }
      }
      var b = spMk('div', 'sp-b ' + (m.from === 'me' ? 'me' : 'them') + (m.pending ? ' pend' : '') + (m.failed ? ' fail' : ''));
      if (m.reply) b.appendChild(oaQuoteEl(m.reply));
      b.appendChild(document.createTextNode(m.text));
      b.appendChild(spMk('span', 'sp-t', m.failed ? 'لم تُرسل — اضغط لإعادة المحاولة' : spTime(m.ts)));
      if (m.id && !m.pending && !m.failed) { var rb = oaReplyBtn(function () { var fr = FRIENDS_LIST.find(function (x) { return x.id === id; }); oaSetReply('dm', m, m.from === 'me' ? 'نفسك' : spName(fr || {})); }); rb.style.display = 'inline-block'; b.appendChild(rb); }
      if (m.failed) b.onclick = function () { spRetry(id, m.p); };
      box.appendChild(b);
    });
  }
  if (forceBottom || nearBottom) box.scrollTop = box.scrollHeight;
}

// The typing box grows downward line by line (up to ~40% of the chat pane, max 220px) so nothing you already typed
// disappears sideways; if the messages were scrolled to the bottom they stay at the bottom while the box grows.
function spAutoGrow(el, msgsId) {
  if (!el) return;
  var box = msgsId ? spEl(msgsId) : null;
  var stick = box ? (box.scrollHeight - box.scrollTop - box.clientHeight < 90) : false;
  var pane = el.closest ? el.closest('.sp-pane') : null;
  var cap = Math.max(84, Math.min(220, Math.floor((pane ? pane.clientHeight : 500) * 0.4)));
  el.style.height = 'auto';
  var full = el.scrollHeight + (el.offsetHeight - el.clientHeight);
  el.style.height = Math.max(42, Math.min(full, cap)) + 'px';
  el.style.overflowY = full > cap ? 'auto' : 'hidden';
  if (box && stick) box.scrollTop = box.scrollHeight;
}
function spInputChanged() {
  var inp = spEl('spInput'), btn = spEl('spSend'); if (!inp || !btn) return;
  btn.classList.toggle('dim', !inp.value.trim());
  spAutoGrow(inp, 'spMsgs');
}

function spSend() {
  var inp = spEl('spInput'), id = SP.chatId; if (!inp || !id) return;
  var text = inp.value.trim(); if (!text) return;
  inp.value = ''; spInputChanged();
  var p = { key: 'p' + Date.now() + Math.random().toString(36).slice(2, 6), text: text, ts: Date.now(), known: {} };
  (SP.msgs[id] || []).forEach(function (m) { p.known[m.id] = 1; });
  (SP.pending[id] = SP.pending[id] || []).push(p);
  spRenderMsgs(true);
  spDoSend(id, p);
  try { inp.focus(); } catch (e) {}
}
function spDoSend(id, p) {
  p.failed = false;
  window.oaSendChatMessage(id, p.text)
    .then(function () { p.acked = true; p.ackTs = Date.now(); return spRefreshChat(id); })
    .catch(function (err) {
      console.error('sendChatMessage failed:', err);
      p.failed = true; spRenderMsgs(false);
      if (err && err.message) spToast(err.message);
    });
}
function spRetry(id, p) {
  if (!p || !p.failed) return;
  p.failed = false; p.ts = Date.now(); spRenderMsgs(false);
  spDoSend(id, p);
}


// ── reply-to-message (WhatsApp style): one pending reply per chat scope ──
var OA_REPLY = {};
window.oaTakeReply = function (scope) { var r = OA_REPLY[scope]; delete OA_REPLY[scope]; oaRenderReplyBars(); return r ? Number(r.id) || 0 : 0; };
function oaSetReply(scope, m, name) {
  if (!m || !m.id || m.pending || m.failed) return;
  OA_REPLY[scope] = { id: m.id, name: name || 'لاعب', text: String(m.text || '').slice(0, 80) };
  oaRenderReplyBars();
  var inp = spEl(scope === 'dm' ? 'spInput' : 'spGInput'); try { if (inp && scope !== 'tribe') inp.focus(); } catch (e) {}
}
function oaRenderReplyBars() {
  [['dm', 'spInput'], ['global', 'spGInput']].forEach(function (x) {
    var inp = spEl(x[1]); if (!inp) return;
    var host = inp.parentNode, bar = document.getElementById('oaReplyBar_' + x[0]), r = OA_REPLY[x[0]];
    if (!r) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'oaReplyBar_' + x[0]; host.parentNode.insertBefore(bar, host); }
    bar.style.cssText = 'display:flex;align-items:center;gap:8px;margin:0 8px 4px;padding:6px 10px;background:rgba(255,248,225,.97);border-right:4px solid #c8920a;border-radius:8px;direction:rtl;font-size:13px;';
    bar.textContent = '';
    var t = document.createElement('div'); t.style.cssText = 'flex:1;min-width:0;overflow:hidden;';
    var n = document.createElement('div'); n.style.cssText = 'color:#8a5a00;font-weight:bold;'; n.textContent = '↩ رد على ' + r.name;
    var q = document.createElement('div'); q.style.cssText = 'color:#555;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;'; q.textContent = r.text;
    t.appendChild(n); t.appendChild(q); bar.appendChild(t);
    var c = document.createElement('button'); c.type = 'button'; c.textContent = '✕'; c.setAttribute('aria-label', 'إلغاء الرد');
    c.style.cssText = 'border:none;background:none;font-size:18px;color:#8a5a00;cursor:pointer;padding:0 4px;';
    c.onclick = function () { delete OA_REPLY[x[0]]; oaRenderReplyBars(); };
    bar.appendChild(c);
  });
}
function oaQuoteEl(reply) {
  var me = window.oaAuth && window.oaAuth.uid, mine = reply.uid && reply.uid === me;
  var d = document.createElement('div');
  d.style.cssText = 'display:block;margin:0 0 5px;padding:4px 8px;border-right:3px solid ' + (mine ? '#d32f2f' : '#c8920a') + ';background:rgba(0,0,0,.07);border-radius:6px;font-size:12px;line-height:1.35;text-align:right;direction:rtl;max-width:100%;overflow:hidden;';
  var n = document.createElement('div'); n.style.cssText = 'font-weight:bold;color:' + (mine ? '#d32f2f' : '#8a5a00') + ';';
  n.textContent = mine ? '↩ رد عليك' : ('↩ ' + (reply.name || 'رسالة'));
  var q = document.createElement('div'); q.style.cssText = 'color:#555;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;'; q.textContent = reply.text || '';
  d.appendChild(n); d.appendChild(q); return d;
}
function oaReplyBtn(fn) {
  var b = document.createElement('span'); b.textContent = '↩ رد'; b.setAttribute('role', 'button');
  b.style.cssText = 'margin-inline-start:8px;font-size:12px;font-weight:bold;color:#0f7f96;cursor:pointer;padding:2px 4px;';
  b.onclick = function (e) { e.stopPropagation(); fn(); }; return b;
}

// ── global chat ──
var SP_NAME_COLORS = ['#b06a00', '#0f7f96', '#c2185b', '#2e7d32', '#d2691e', '#5b3fb5'];
function spNameColor(uid) {
  var h = 0; uid = uid || '';
  for (var i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0;
  return SP_NAME_COLORS[h % SP_NAME_COLORS.length];
}

function spGStart() {
  var g = SP.g;
  if (Date.now() - g.lastFetch > 120000) { // been away a while: reload the latest messages instead of catching up page by page
    g.msgs = []; g.ids = {}; g.lastRaw = ''; g.loaded = false; g.error = false; g.sig = '';
  }
  spGEnsurePics();
  spGRender(true);
  spGPoll(true);
}

function spGPoll(immediate) {
  clearTimeout(SP.g.pollT);
  if (!SP.shown || SP.view !== 'global') return;
  var run = async function () {
    if (!SP.shown || SP.view !== 'global') return;
    if (!document.hidden) await spGRefresh();
    if (SP.shown && SP.view === 'global') SP.g.pollT = setTimeout(run, 4000);
  };
  if (immediate) run(); else SP.g.pollT = setTimeout(run, 4000);
}

// Loads the newest 50 the first time, then only messages newer than the last one seen
async function spGRefresh() {
  var g = SP.g;
  // Full latest-50 fetch so messages removed by moderation disappear immediately.
  var fresh = await window.oaFetchGlobalChat('');
  if (fresh === null) {
    if (!g.loaded && !g.error) { g.error = true; if (SP.shown) spGRender(true); }
    return;
  }
  g.lastFetch = Date.now();
  var added = 0, keep = {};
  fresh.forEach(function (m) { keep[m.id] = 1; });
  var before = g.msgs.length;
  g.msgs = g.msgs.filter(function (m) { return keep[m.id]; });
  var removed = before - g.msgs.length;
  g.ids = {}; g.msgs.forEach(function (m) { g.ids[m.id] = 1; });
  fresh.forEach(function (m) {
    if (!g.ids[m.id]) { g.ids[m.id] = 1; g.msgs.push(m); added++; }
    if (m.raw) g.lastRaw = m.raw;
  });
  if (removed && !added && SP.shown) spGRender(false, false);
  if (g.msgs.length > 200) g.msgs.splice(0, g.msgs.length - 200);
  var first = !g.loaded;
  g.loaded = true; g.error = false;
  if ((added || first) && SP.shown) { spGEnsurePics(); spGRender(first, added > 0); }
}

function spGEnsurePics() {
  var me = window.oaAuth && window.oaAuth.uid, need = [];
  FRIENDS_LIST.forEach(function (f) { if (!(f.id in SP.pics) && f.profilePic) SP.pics[f.id] = spSafePic(f.profilePic); });
  SP.g.msgs.slice(-40).forEach(function (m) {
    if (m.uid && m.uid !== me && !(m.uid in SP.pics) && need.indexOf(m.uid) < 0) need.push(m.uid);
  });
  if (!need.length || !window.oaFetchProfilePics || SP.picBusy) return;
  SP.picBusy = true;
  window.oaFetchProfilePics(need.slice(0, 30)).then(function (map) {
    SP.picBusy = false;
    if (!map) return;
    Object.keys(map).forEach(function (k) { SP.pics[k] = map[k]; });
    if (SP.shown && SP.view === 'global') spGRender(false, false, true);
  }).catch(function () { SP.picBusy = false; });
}

// Server messages + my messages still being sent (dropped once the server copy shows up)
function spGVisible() {
  var g = SP.g, me = window.oaAuth && window.oaAuth.uid, list = g.msgs.slice(), used = {}, now = Date.now();
  g.pending = g.pending.filter(function (p) {
    if (!p.acked) return true;
    for (var i = 0; i < g.msgs.length; i++) {
      var m = g.msgs[i];
      if (!used[m.id] && m.uid === me && m.text === p.text && !p.known[m.id]) { used[m.id] = true; return false; }
    }
    return now - p.ackTs < 15000;
  });
  g.pending.forEach(function (p) {
    list.push({ key: p.key, uid: me, name: '', text: p.text, ts: p.ts, pending: !p.failed, failed: !!p.failed, p: p });
  });
  return list;
}

function spGRow(m, me) {
  var mine = m.uid === me;
  var row = spMk('div', 'sp-g' + (mine ? ' me' : '') + (m.pending ? ' pend' : '') + (m.failed ? ' fail' : ''));
  var av = spMk('div', 'sp-avwrap'), a = spMk('div', 'sp-av');
  spFillAvatar(a, { profilePic: mine ? STATE.profilePic : SP.pics[m.uid] });
  av.appendChild(a); row.appendChild(av);
  var col = spMk('div', 'sp-gcol'), meta = spMk('div', 'sp-gmeta');
  var nm = spMk('span', 'sp-gname', mine ? 'أنت' : (m.name || 'لاعب'));
  nm.style.color = mine ? '#8a5a00' : spNameColor(m.uid);
  meta.appendChild(nm);
  meta.appendChild(spMk('span', 'sp-gtime', m.failed ? 'لم تُرسل — اضغط لإعادة المحاولة' : spTime(m.ts)));
  if (m.id && !m.pending && !m.failed) meta.appendChild(oaReplyBtn(function () { oaSetReply('global', m, mine ? 'نفسك' : (m.name || 'لاعب')); }));
  col.appendChild(meta);
  var gb = spMk('div', 'sp-gbub', '');
  if (m.reply) gb.appendChild(oaQuoteEl(m.reply));
  gb.appendChild(document.createTextNode(m.text));
  col.appendChild(gb);
  row.appendChild(col);
  if (!mine && !m.pending && !m.failed && m.uid) { row.className += ' tap'; row.onclick = function () { spOpenPlayerMenu(m); }; }
  if (m.failed) row.onclick = function () { spGRetry(m.p); };
  return row;
}

function spGRender(forceBottom, added, force) {
  var box = spEl('spGMsgs'); if (!box) return;
  var g = SP.g, me = window.oaAuth && window.oaAuth.uid, list = spGVisible();
  var sig = list.map(function (m) { return (m.id || m.key) + (m.pending ? 'p' : '') + (m.failed ? 'f' : ''); }).join(',') + '|' + g.loaded + g.error;
  if (!force && !forceBottom && sig === g.sig) return;
  g.sig = sig;
  var top = box.scrollTop, nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
  box.textContent = '';
  if (!g.loaded) {
    box.appendChild(spMk('div', 'sp-empty', g.error ? 'تعذر تحميل الدردشة العامة' : 'جارِ التحميل...'));
  } else if (!list.length) {
    box.appendChild(spMk('div', 'sp-empty', 'لا توجد رسائل بعد.\nكن أول من يكتب 👋'));
  } else {
    var lastDay = '';
    list.forEach(function (m) {
      if (m.ts) {
        var dk = spDayKey(m.ts);
        if (dk !== lastDay) { lastDay = dk; box.appendChild(spMk('div', 'sp-day', spDayLabel(m.ts))); }
      }
      box.appendChild(spGRow(m, me));
    });
  }
  var pill = spEl('spNewPill');
  if (forceBottom || nearBottom) { box.scrollTop = box.scrollHeight; if (pill) pill.style.display = 'none'; }
  else { box.scrollTop = top; if (added && pill) pill.style.display = 'block'; }
}
function spGToBottom() {
  var box = spEl('spGMsgs'), pill = spEl('spNewPill');
  if (box) box.scrollTop = box.scrollHeight;
  if (pill) pill.style.display = 'none';
}
(function () {
  var box = spEl('spGMsgs');
  if (box) box.addEventListener('scroll', function () {
    if (box.scrollHeight - box.scrollTop - box.clientHeight < 90) { var pill = spEl('spNewPill'); if (pill) pill.style.display = 'none'; }
  });
})();

function spGInputChanged() {
  var inp = spEl('spGInput'), btn = spEl('spGSend'); if (!inp || !btn) return;
  btn.classList.toggle('dim', !inp.value.trim());
  spAutoGrow(inp, 'spGMsgs');
}
function spGSend() {
  var inp = spEl('spGInput'); if (!inp) return;
  var text = inp.value.replace(/\s+/g, ' ').trim(); if (!text) return;
  var now = Date.now();
  if (now - SP.g.lastSend < 2500) { spToast('انتظر قليلاً قبل إرسال رسالة أخرى'); return; }
  SP.g.lastSend = now;
  inp.value = ''; spGInputChanged();
  var p = { key: 'g' + now + Math.random().toString(36).slice(2, 6), text: text, ts: now, known: {} };
  Object.keys(SP.g.ids).forEach(function (k) { p.known[k] = 1; });
  SP.g.pending.push(p);
  spGRender(true);
  spGDoSend(p);
  try { inp.focus(); } catch (e) {}
}
function spGDoSend(p) {
  p.failed = false;
  window.oaSendGlobalChatMessage(p.text)
    .then(function () { p.acked = true; p.ackTs = Date.now(); return spGRefresh(); })
    .catch(function (err) {
      console.error('sendGlobalChatMessage failed:', err);
      p.failed = true;
      if (((err && err.message) || '').indexOf('resource-exhausted') !== -1) spToast('انتظر قليلاً قبل إرسال رسالة أخرى');
      else if (err && err.message) spToast(err.message);
      spGRender(false, false, true);
    });
}
function spGRetry(p) {
  if (!p || !p.failed) return;
  p.failed = false; p.ts = Date.now(); spGRender(false, false, true);
  spGDoSend(p);
}


// ── tap a player in the global chat: [اضافة صديق] [عرض الصفحة] ──
function spOpenPlayerMenu(m) {
  if (!m || !m.uid) return;
  SP.menu = { uid: m.uid, name: m.name || 'لاعب' };
  spEl('spMenuName').textContent = SP.menu.name;
  var isFriend = FRIENDS_LIST.some(function (f) { return f.id === m.uid; });
  spEl('spMenuAdd').style.display = isFriend ? 'none' : 'block'; // already a friend: only "view page"
  var mod = spEl('spMenuMod'); if (mod) mod.style.display = 'none';
  spEl('spMenu').classList.add('show');
  if (window.oaStaffInfo) window.oaStaffInfo().then(function (r) { if (mod && SP.menu && r && r.canMute) mod.style.display = 'block'; });
}
async function spMenuMute(hours) {
  var t = SP.menu; if (!t) return;
  spCloseMenu();
  showFullLoadingOverlay();
  try {
    await window.oaStaffMute(t.uid, hours);
    spToast(hours > 0 ? ('تم كتم ' + t.name + ' ' + (hours === 1 ? 'ساعة' : hours === 24 ? 'يوم' : 'أسبوع')) : ('تم إلغاء كتم ' + t.name));
  } catch (err) {
    spToast((err && err.message) || 'تعذر تنفيذ الكتم');
  } finally { hideFullLoadingOverlay(); }
}
function spCloseMenu() {
  var el = spEl('spMenu'); if (el) el.classList.remove('show');
  SP.menu = null;
}
async function spMenuAdd() {
  var t = SP.menu; if (!t) return;
  spCloseMenu();
  await spAddFriend(t.uid, t.name);
}
function spMenuView() {
  var t = SP.menu; if (!t) return;
  spCloseMenu();
  spClose(true);       // leave the popup right away, then go to that player's ocean
  openIsland(t.uid);   // same call the ranking list uses (shows its own loading spinner)
}
async function spAddFriend(uid, name) {
  showFullLoadingOverlay();
  try {
    await window.oaSendFriendRequest(uid);
    spToast('تم إرسال طلب صداقة إلى ' + name);
  } catch (err) {
    console.error('sendFriendRequest failed:', err);
    var raw = ((err && err.message) || '').toLowerCase();
    spToast(raw.indexOf('already') !== -1 ? 'طلب الصداقة مُرسل بالفعل أو أنتما صديقان' : 'تعذر إرسال طلب الصداقة');
  } finally {
    hideFullLoadingOverlay();
  }
}


// ── live global-chat ticker (the small bar above the bottom bar on the World page) ──
function spTickerSet(m) {
  var el = spEl('spTickerMsg'); if (!el) return;
  el.textContent = '';
  if (!m) { el.appendChild(spMk('span', 'sp-tk-hint', 'الدردشة العامة')); return; }
  var nm = spMk('span', 'sp-tk-name', (m.name || 'لاعب') + ':');
  nm.style.color = spNameColor(m.uid);
  el.appendChild(nm);
  el.appendChild(spMk('span', 'sp-tk-text', m.text));
  el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
}
function spTickerPlay() {
  var tk = SP.tk;
  if (tk.timer) return;
  var m = tk.queue.shift(); if (!m) return;
  spTickerSet(m);
  tk.timer = setTimeout(function () { tk.timer = null; spTickerPlay(); }, 1800); // several new messages: show them one after another
}
// Shows messages that arrived since the last one displayed (only the newest on first load)
function spTickerSync() {
  var g = SP.g, tk = SP.tk;
  if (!SP.tkOpen || !g.loaded || !g.msgs.length) return;
  var newest = g.msgs[g.msgs.length - 1];
  if (newest.id === tk.lastId) return;
  var idx = -1;
  if (tk.lastId) for (var i = g.msgs.length - 1; i >= 0; i--) { if (g.msgs[i].id === tk.lastId) { idx = i; break; } }
  var fresh = idx >= 0 ? g.msgs.slice(idx + 1) : [newest];
  tk.lastId = newest.id;
  tk.queue = tk.queue.concat(fresh.slice(-3)).slice(-4);
  spTickerPlay();
}
async function spTickerPoll() {
  if (!SP.tkOpen || document.hidden || SP.shown || !window.oaAuth || !window.oaAuth.idToken || !window.oaFetchGlobalChat) return;
  var ms = spEl('mainScreen');
  if (!ms || !ms.classList.contains('visible')) return; // only while the World page is on screen
  try { await spGRefresh(); } catch (e) { return; }
  spTickerSync();
}

// Show / hide the ticker bar with the round chat button. Closed by default; the choice is remembered.
SP.tkOpen = false;
try { SP.tkOpen = localStorage.getItem('oa_tk_open_v1') === '1'; } catch (e) {}
function spTickerApply() {
  var w = spEl('spTicker'), t = spEl('spTickerToggle'); if (!w) return;
  w.classList.toggle('closed', !SP.tkOpen);
  if (t) {
    t.setAttribute('aria-pressed', SP.tkOpen ? 'true' : 'false');
    t.setAttribute('aria-label', SP.tkOpen ? 'إخفاء شريط الدردشة' : 'إظهار شريط الدردشة');
  }
  // while the bar is open the compass + scroll buttons sit just above it, otherwise back at their original spot
  var _tkb = (typeof window.oaTkBase === 'number') ? window.oaTkBase : 108;
  ['tasksBtn', 'qabilaBtn'].forEach(function (id) { var e = spEl(id); if (e) e.style.bottom = (SP.tkOpen ? _tkb + 32 : _tkb) + 'px'; });
}
function spTickerToggle() {
  SP.tkOpen = !SP.tkOpen;
  try { localStorage.setItem('oa_tk_open_v1', SP.tkOpen ? '1' : '0'); } catch (e) {}
  spTickerApply();
  if (SP.tkOpen) { // start fresh: show the newest message, then keep polling
    clearTimeout(SP.tk.timer); SP.tk.timer = null; SP.tk.queue = []; SP.tk.lastId = '';
    spTickerSync(); spTickerPoll();
  }
}
spTickerApply();

setInterval(spTickerPoll, 6000);
setTimeout(spTickerPoll, 4000);

function forumRowHTML(label, onclick) {
  return `<div onclick="${onclick}" class="fr-card">
    <span class="fr-chevron">&#10095;</span>
    <span class="fr-card-label">${label}</span>
  </div>`;
}

function openForum() {
  const body = document.getElementById('forumBody');
  const titleEl = document.getElementById('forumScreenTitle');
  if (titleEl) titleEl.textContent = 'المنتدى';
  body.innerHTML =
    '<div class="fr-back-wrap"><button class="fr-back-btn" onclick="showScreen(\'mainScreen\')">← رجوع للعبة</button></div>' +
    '<div class="fr-list">' +
    forumRowHTML('مواضيع هامه', "openForumCategory('important')") +
    forumRowHTML('مواضيع المستخدمين', "openForumCategory('users')") +
    forumRowHTML('الدعم الفني والإقتراحات', "openForumCategory('support')") +
    '</div>';
  showScreen('forumScreen');
}

function openForumCategory(cat) {
  const titleEl = document.getElementById('forumScreenTitle');
  const body = document.getElementById('forumBody');
  const catNames = { important: 'مواضيع هامه', users: 'مواضيع المستخدمين', support: 'الدعم الفني والإقتراحات' };
  if (titleEl) titleEl.textContent = catNames[cat] || 'المنتدى';

  const list = cat === 'users' ? STATE.forumUserTopics
             : cat === 'support' ? STATE.forumSupportTopics
             : [];

  const canPost = cat !== 'important';

  let html = '<div class="fr-back-wrap"><button class="fr-back-btn" onclick="openForum()">← رجوع للمنتدى</button></div>';

  if (list.length === 0) {
    html += `<div class="fr-empty">لا توجد مواضيع بعد</div>`;
  } else {
    html += '<div class="fr-list">' + list.map(t => `
      <div class="fr-card">
        <span class="fr-chevron">&#10095;</span>
        <div class="fr-card-topic">
          <div class="fr-card-title">${t.title}</div>
          <div class="fr-card-author">بواسطة ${t.author}</div>
        </div>
      </div>`).join('') + '</div>';
    html += `<div class="fr-pagination">السابق / التالي</div>`;
  }

  if (canPost) {
    html += `<div onclick="addForumTopic('${cat}')" class="fr-add-btn">+</div>`;
  }

  body.innerHTML = html;
  showScreen('forumScreen');
}

function addForumTopic(cat) {
  const title = prompt('اكتب عنوان الموضوع:');
  if (!title || !title.trim()) return;
  const entry = { title: title.trim(), author: 'أنت' };
  if (cat === 'users') STATE.forumUserTopics.unshift(entry);
  else if (cat === 'support') STATE.forumSupportTopics.unshift(entry);
  openForumCategory(cat);
}

async function openIsland(botId) {
  // Real players (visited by Firestore uid) take priority over the bot list.
  // A real uid won't be in BOT_PLAYERS, so try Firestore first; if that
  // comes back empty (no synced boats yet, or it's actually a bot id),
  // fall back to the existing bot/fake-boat simulation unchanged.
  showFullLoadingOverlay();
  let realIsland = null;
  try {
    if (window.oaFetchPlayerIsland) realIsland = await window.oaFetchPlayerIsland(botId);
  } catch (err) {
    console.error('openIsland real-player fetch failed:', err);
  }
  hideFullLoadingOverlay();

  if (realIsland) {
    showScreen('mainScreen');
    // Same layout rule on someone else's island: biggest ship in spot 1, etc.
    sortBoatsByCapacity(realIsland.boats);
    const realBoats = realIsland.boats.map((b, i) => ({
      ...b,
      _visitSpot: LAKE_SPOTS[i % LAKE_SPOTS.length],
      _dockSpot: DOCK_SPOTS[i] || DOCK_SPOTS[DOCK_SPOTS.length-1]
    }));
    STATE._visiting = true;
    STATE._visitBoats = realBoats;
    STATE._visitingBotId = realIsland.uid;
    STATE._visitingIsReal = true;
    STATE._visitingRealName = realIsland.name;
    STATE._visitingRealPic = realIsland.profilePic || null;
    STATE._visitingTribeId = realIsland.tribeId || null;
    STATE._visitActiveBg = realIsland.activeBg || 'day';
    STATE._visitActiveBgExpiry = realIsland.activeBgExpiry || null;
    STATE._visitWarBgType = realIsland.warBgType || null;
    STATE._visitWarBgExpiry = realIsland.warBgExpiry || null;
    STATE._visitSignMessage = realIsland.signMessage || '';
    STATE._visitSignAttackerName = realIsland.signAttackerName || '';
    STATE._visitSignAttackerUid = realIsland.signAttackerUid || null;
    STATE._visitSignExpiry = realIsland.signExpiry || null;
    updateUsernamePlateText(realIsland.name);
    // realIsland.profilePic comes from Firestore (pushed by oaSyncProfilePic
    // whenever that player last set/changed their picture). Falls back to
    // the default silhouette if they've never set one.
    updateHudProfilePic(realIsland.profilePic ? { url: realIsland.profilePic } : { svg: DEFAULT_AVATAR_SVG });
    refreshBgDisplay();
    refreshSignDisplay();
    renderVisitBoats();
    return;
  }

  const bot = BOT_PLAYERS.find(p => p.id === botId);
  if(!bot) return;
  showScreen('mainScreen');

  const types = Object.keys(BOAT_TYPES);
  const fakeBoats = LAKE_SPOTS.map((spot, i) => {
    const type = types[Math.floor(Math.random()*types.length)];
    const def = BOAT_TYPES[type];
    return { id: 'visit'+i, type, fishing: true, fishCount: Math.floor(Math.random()*def.capacity), health: def.capacity, _visitSpot: spot, _dockSpot: DOCK_SPOTS[i] || DOCK_SPOTS[DOCK_SPOTS.length-1] };
  });

  STATE._visiting = true;
  STATE._visitBoats = fakeBoats;
  STATE._visitingBotId = bot.id;
  STATE._visitingIsReal = false;
  STATE._visitingRealName = null;
  STATE._visitingRealPic = null;
  STATE._visitingTribeId = null;
  STATE._visitActiveBg = null;
  STATE._visitActiveBgExpiry = null;
  STATE._visitWarBgType = null;
  STATE._visitWarBgExpiry = null;
  STATE._visitSignMessage = null;
  STATE._visitSignAttackerName = null;
  STATE._visitSignAttackerUid = null;
  STATE._visitSignExpiry = null;
  updateUsernamePlateText(bot.name);
  updateHudProfilePic(bot.avatar ? { emoji: bot.avatar } : { svg: DEFAULT_AVATAR_SVG });
  refreshBgDisplay();
  refreshSignDisplay();
  renderVisitBoats();
}

function renderVisitBoats() {
  const boatsContainer = document.getElementById('boatsContainer');
  const menusContainer = document.getElementById('menusContainer');
  boatsContainer.innerHTML = '';
  menusContainer.innerHTML = '';

  STATE._visitBoats.forEach(boat => {
    const def = BOAT_TYPES[boat.type];
    const cap = getBoatCapacity(boat);
    const pos = fleetSpot(boat.fishing ? LAKE_SPOTS : DOCK_SPOTS, STATE._visitBoats.indexOf(boat), boat.fishing);
    const fishPct = getVisitBoatFishPct(boat);
    // getBoatHealth() handles the no-anchor-yet (never damaged) case as
    // full health, and derives the live regen-adjusted value otherwise —
    // same logic path as the own-boat render above.
    const healthPct = Math.max(0, Math.min(100, (getBoatHealth(boat) / cap) * 100));

    const wrapper = document.createElement('div');
    wrapper.className = 'boat-zone';
    wrapper.id = 'visitZone_' + boat.id;
    // v141: same box size the owner sees (type + slot scale), centred on the spot
    const visitSize = getBoatDisplaySize(boat, STATE._visitBoats.indexOf(boat));
    wrapper.style.cssText = `left:${pos.left};top:${pos.top};transform:translate(-50%,-50%) rotate(${pos.rot});width:${visitSize.width};height:${visitSize.height};`;
    wrapper.style.zIndex = String(10 + Math.round(parseFloat(pos.top)));
    wrapper.onclick = e => { e.stopPropagation(); openVisitBoatMenu(boat.id); };
    wrapper.innerHTML = `
      <div class="bars visible${boat.fishing ? ' is-fishing' : ''}">
        <div id="visitFishTrack_${boat.id}" style="display:${boat.fishing?'block':'none'}">
          <div class="bar-track-fish-row">
            <div class="bar-track">
              <div class="bar-fill bar-fish" id="visitFishBar_${boat.id}" style="width:${fishPct}%"></div>
            </div>
            <span class="fish-pct-label" id="visitFishPct_${boat.id}">${fishPctLabelText(fishPct)}</span>
          </div>
        </div>
        <div class="bar-track-health-row">
          <div class="bar-track bar-track-health">
            <div class="${healthBarFillClass(healthPct)}" id="visitHealth_${boat.id}" style="width:${healthBarFillWidth(healthPct)}%"></div>
          </div>
          <span class="health-pct-label${shouldShowHealthPctLabel(healthPct) ? '' : ' pct-off'}" id="visitHealthPct_${boat.id}">${healthPctLabelText(healthPct)}</span>
        </div>
        <div class="effects-row" style="margin-top:1px;" id="effectsRow_${boat.id}">
          ${buildEffectsRow(boat)}
        </div>
      </div>
      <canvas class="boat-canvas" id="canvas_${boat.id}" data-boat-type="${boat.type}"></canvas>
      ${(boat.fishing && fishPct < 100) ? `<img alt="" class="fishing-net" id="net_${boat.id}" src="${NET_FRAME_1}">` : ''}`;
    boatsContainer.appendChild(wrapper);
    wrapper.classList.toggle('ship-on-fire', healthPct < (window.SHIP_FIRE_PCT || 20));   // v182
    const canvas = document.getElementById('canvas_' + boat.id);
    // Use the level-aware model key (same as the own-ocean render) so visitors
    // see the upgraded submarine, not the basic one.
    const visImgKey = getBoatImageKey(boat);
    if (boatImages[visImgKey]?.naturalWidth) { drawBoat(canvas, visImgKey); positionFishingNet(boat.id); }
    else if(boatImages[visImgKey]) boatImages[visImgKey].onload = () => { drawBoat(canvas, visImgKey); positionFishingNet(boat.id); };
  });

  // Our ships that are mid-raid on THIS island must be drawn again every time
  // the island is rendered (leaving and coming back rebuilds everything above
  // from scratch, which used to make the thief ship vanish from both oceans).
  reattachStealingBoatsToVisit();
  startVisitFishTicker();
}

// Fish meter on someone else's island. With the owner's trip timing it runs
// live from real time (same formula as our own ships); without it (bots, or
// an old sync without timing) it falls back to the synced fishCount.
function getVisitBoatFishPct(boat) {
  if (boat.fishing && boat.tripStartedAt && boat._tripDurationMs && boat._tripEffectiveCap) {
    const frac = Math.max(0, Math.min(1, (Date.now() - boat.tripStartedAt) / boat._tripDurationMs));
    boat.fishCount = Math.floor(frac * boat._tripEffectiveCap);
    return Math.max(0, Math.min(100, (boat.fishCount / boat._tripEffectiveCap) * 100));
  }
  const cap = getBoatCapacity(boat);
  return cap ? Math.max(0, Math.min(100, ((boat.fishCount || 0) / cap) * 100)) : 0;
}

let _visitFishTicker = null;
function startVisitFishTicker() {
  if (_visitFishTicker) clearInterval(_visitFishTicker);
  _visitFishTicker = setInterval(() => {
    if (!STATE._visiting || !STATE._visitBoats) { clearInterval(_visitFishTicker); _visitFishTicker = null; return; }
    STATE._visitBoats.forEach(boat => {
      if (!boat.fishing || !boat.tripStartedAt || !boat._tripDurationMs || !boat._tripEffectiveCap) return;
      const pct = getVisitBoatFishPct(boat);
      const bar = document.getElementById('visitFishBar_' + boat.id);
      if (bar) bar.style.width = pct + '%';
      const lbl = document.getElementById('visitFishPct_' + boat.id);
      if (lbl) lbl.textContent = fishPctLabelText(pct);
      if (pct >= 100) { const net = document.getElementById('net_' + boat.id); if (net) net.remove(); }
    });
  }, 1000);
}

function reattachStealingBoatsToVisit() {
  if (!STATE._visiting || !STATE._visitBoats) return;
  STATE.boats.forEach(myBoat => {
    if (!myBoat._stealing) return;
    if (String(myBoat._stealTargetBotId) !== String(STATE._visitingBotId)) return;
    const targetBoat = STATE._visitBoats.find(b => String(b.id) === String(myBoat._stealTargetId));
    if (!targetBoat) return;
    placeStealingBoatNextToTarget(myBoat, targetBoat);
    updateStealBarWidth(myBoat);
  });
}

function openVisitBoatMenu(boatId) {
  hideAllMenus();
  const targetBoat = STATE._visitBoats && STATE._visitBoats.find(b => String(b.id) === String(boatId));
  const canSteal = !!(targetBoat && targetBoat.fishing);
  const canAttack = allMyBoatsFishing();
  document.getElementById('sbcTitle').textContent = 'هل تريد؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${canSteal ? sbcRow(`openStealShipMenu('${boatId}')`, 'سرقة') : ''}
      ${sbcRow(canAttack ? `openAttackChoiceMenu('${boatId}')` : `showAttackBlockedMessage()`, 'هجوم')}
      ${sbcRow(`showShipDetail('${boatId}')`, 'مساعدة صديق')}
      ${sbcRow(`openChangeFriendBgMenu('${boatId}')`, 'تغيير الخلفية')}
      ${sbcRow('', 'رجوع', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function openStealShipMenu(targetBoatId) {
  hideAllMenus();
  const targetBoat = STATE._visitBoats && STATE._visitBoats.find(b => String(b.id) === String(targetBoatId));
  if (!targetBoat || !targetBoat.fishing) return; // can only steal from a ship that's out fishing
  const body = document.getElementById('stealShipBody');
  if (STATE.boats.length === 0) {
    body.innerHTML = `
      <div style="background:#F2E9D8;min-height:100%;">
        <div class="shm-page-header">
          <button onclick="showScreen('mainScreen')">←</button>
          <span>اختر سفينتك للسرقة</span>
          <span style="width:44px;"></span>
        </div>
        <div class="shm-detail-note" style="text-align:center;">لا تملك سفنًا</div>
        <div class="shm-back-wrap">
          <button onclick="showScreen('mainScreen')" class="shm-back-btn">← عودة</button>
        </div>
      </div>`;
    showScreen('stealShipScreen');
    return;
  }
  const rows = STATE.boats.map(b => {
    const def = BOAT_TYPES[b.type];
    const img = boatImages[getBoatImageKey(b)];
    const isStealing = !!b._stealing;
    const statusClass = isStealing ? 'stealing' : (b.fishing ? 'fishing' : 'idle');
    const statusLabel = isStealing ? 'يسرق' : (b.fishing ? 'صيد' : 'خامل');
    const clickAction = isStealing ? '' : `confirmStealWithShip('${b.id}','${targetBoatId}')`;
    const rowStyle = isStealing ? 'opacity:0.5;cursor:not-allowed;' : 'cursor:pointer;';
    return `<div class="shm-sell-row" style="${rowStyle}" onclick="${clickAction}">
      <img alt="" style="${mktThumbStyle(b.type, 60, 40)}" src="${img?img.src:''}">
      <div class="shm-sell-info">
        <span class="shm-status-pill ${statusClass}">${statusLabel}</span>
        <span class="shm-sell-name">${def.name}</span>
      </div>
    </div>`;
  }).join('');

  body.innerHTML = `
    <div style="background:#F2E9D8;min-height:100%;">
      <div class="shm-page-header">
        <button onclick="showScreen('mainScreen')">←</button>
        <span>اختر سفينتك للسرقة</span>
        <span style="width:44px;"></span>
      </div>
      ${rows}
      <div class="shm-back-wrap">
        <button onclick="showScreen('mainScreen')" class="shm-back-btn">← عودة</button>
      </div>
    </div>`;
  showScreen('stealShipScreen');
}

const STEAL_POS_ADJUST_BY_SLOT = [
  { leftOffset: 16.5, topOffset: -1.9, extraRot: 0 },
  { leftOffset: 17, topOffset: -1.9, extraRot: 0 },
  { leftOffset: 14.5, topOffset: -1.2, extraRot: 0 }
];
function getStealPosAdjust(slotIdx) {
  return STEAL_POS_ADJUST_BY_SLOT[slotIdx] || STEAL_POS_ADJUST_BY_SLOT[0];
}

let STEAL_SHIP_SIZE = { width: 27, height: 19.5 }; // percent width, vw height — adjustable via the size tool

// v141: spots are ship CENTRES now. The thief-ship offsets were tuned when spots were
// top-left corners, so turn them back into the same side-by-side look: shift by half
// the size difference between the target ship's box and the thief box.
function stealCentreGap(targetBoat, targetSlot) {
  const ds = getBoatDisplaySize(targetBoat, targetSlot);
  const w = parseFloat(ds.width), hVw = parseFloat(ds.height);
  const bc = document.getElementById('boatsContainer');
  const bcH = bc ? bc.getBoundingClientRect().height : 0;
  const vwToPct = bcH ? (window.innerWidth / 100) / bcH * 100 : 0.686;
  return {
    halfW: w / 2,
    dx: (w - STEAL_SHIP_SIZE.width) / 2,
    dy: (hVw - STEAL_SHIP_SIZE.height) / 2 * vwToPct
  };
}

function placeStealingBoatNextToTarget(myBoat, targetBoat) {
  const boatsContainer = document.getElementById('boatsContainer');
  const wrapperId = 'stealBoatWrapper_' + myBoat.id;
  const existing = document.getElementById(wrapperId);
  if (existing) existing.remove();

  const slotIdx = STATE.boats.indexOf(myBoat);
  const adjust = getStealPosAdjust(slotIdx);
  const targetPos = targetBoat.fishing ? targetBoat._visitSpot : targetBoat._dockSpot;
  const gap = stealCentreGap(targetBoat, (STATE._visitBoats || []).indexOf(targetBoat));
  const tLeft = parseFloat(targetPos.left);
  let leftNum = tLeft + adjust.leftOffset - gap.dx;
  if (tLeft - gap.halfW + adjust.leftOffset > 92) leftNum = tLeft - adjust.leftOffset - gap.dx;
  const topNum = parseFloat(targetPos.top) + adjust.topOffset - gap.dy;
  const pos = { left: `${leftNum}%`, top: `${topNum}%`, rot: targetPos.rot };
  const totalRot = parseFloat(pos.rot) + adjust.extraRot;

  const wrapper = document.createElement('div');
  wrapper.className = 'boat-zone';
  wrapper.id = wrapperId;
  wrapper.style.cssText = `left:${pos.left};top:${pos.top};transform:translate(-50%,-50%) rotate(${totalRot}deg);width:${STEAL_SHIP_SIZE.width}%;height:${STEAL_SHIP_SIZE.height}vw;`;
  wrapper.onclick = e => { e.stopPropagation(); openStealProgressPopup(myBoat.id); };
  wrapper.innerHTML = `
    <div class="bars visible">
      <div class="bar-track">
        <div class="bar-fill bar-steal" id="stealBar_${myBoat.id}" style="width:0%"></div>
      </div>
    </div>
    <img alt="" id="stealBoatImg_${myBoat.id}" src="${STEAL_SHIP_IMG}" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);max-width:90%;max-height:90%;width:auto;height:auto;display:block;">`;
  boatsContainer.appendChild(wrapper);
}

const STEAL_MIN_GATE_MS = 4 * 60 * 1000; // 4 minutes minimum before any collection is allowed
// Server-issued gate: the robber crew shortens it by 40%.
function stealGateMs(b) { const g = Number(b && b._stealGateMs); return g > 0 ? g : STEAL_MIN_GATE_MS; }
// Real raids accrue server-side: stolen = min(max, elapsed * rate); stopping unlocks at the target's 30% threshold.
function realStolenAmount(b) { return b._stealRate ? Math.min(b._stealMax || 0, Math.floor(realStealElapsed(b) * b._stealRate)) : 0; }

function confirmStealWithShip(myBoatId, targetBoatId) {
  const myBoat = STATE.boats.find(b => String(b.id) === String(myBoatId));
  const targetBoat = STATE._visitBoats && STATE._visitBoats.find(b => String(b.id) === String(targetBoatId));
  showScreen('mainScreen');
  if (!myBoat || !targetBoat || myBoat._stealing) return;

  const penalty = STATE.stealPenalty;
  const serverNow = Date.now() + (window.MON_SERVER_OFFSET || 0);
  if (penalty && Number(penalty.until || 0) > serverNow) {
    const left = Number(penalty.until) - serverNow;
    const mins = Math.max(1, Math.ceil(left / 60000));
    document.getElementById('sbcTitle').textContent = `أنت معاقب بسبب إيقاف السرقة — لا يمكنك السرقة بأي سفينة، باقي ${mins >= 60 ? 'ساعة' : mins + ' دقيقة'}`;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">${sbcRow('', 'حسناً', true)}</div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
    return;
  }

  const targetProtected = targetBoat.hasPolice && Date.now() < (targetBoat.policeUntil || 0);
  const myBoatBypasses = myBoat.hasThief && Date.now() < (myBoat.thiefUntil || 0);
  if (targetProtected && !myBoatBypasses) {
    document.getElementById('sbcTitle').textContent = 'لا يمكن سرقة هذه السفينة';
    document.getElementById('sbcBtns').innerHTML = `
      <div style="margin:0 10px 10px;">
        ${sbcRow('', 'حسناً', true)}
      </div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
    return;
  }

  // Same 10% health rule as going fishing: a ship below 10% health can't steal.
  if (!canBoatFish(myBoat)) {
    document.getElementById('sbcTitle').textContent = 'يجب ان تكون صحة السفينه 10٪ على الاقل قبل السرقة';
    document.getElementById('sbcBtns').innerHTML = `
      <div style="margin:0 10px 10px;">
        ${sbcRow('', 'حسناً', true)}
      </div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
    return;
  }

  // v200: a ship that is out fishing docks first (its catch goes to the
  // warehouse, no popup), so after the theft it waits at the dock instead of
  // going back to its fishing spot.
  if (myBoat.fishing) dockBoat(myBoat.id, { silent: true });

  // Real players (STATE._visitingIsReal) go through the server-authoritative
  // start/finish steal functions; bot islands keep the old local simulation
  // unchanged so testing solo still works.
  if (STATE._visitingIsReal) {
    placeStealingBoatNextToTarget(myBoat, targetBoat);
    startStealingReal(myBoat, targetBoat);
  } else {
    placeStealingBoatNextToTarget(myBoat, targetBoat);
    startStealing(myBoatId, targetBoatId);
  }
}

async function startStealingReal(myBoat, targetBoat) {
  try {
    const result = await oaCallFunction('startSteal', 'europe-west1', {
      targetUid: STATE._visitingBotId,
      targetBoatId: targetBoat.id,
      myBoatId: myBoat.id
    });
    myBoat._stealing = true;
    myBoat._stealElapsedMs = 0;
    myBoat._stealReal = true;
    myBoat._stealStartTs = (typeof result.serverNow === 'number') ? result.serverNow : (Date.now() + (window.MON_SERVER_OFFSET || 0));
    if (typeof result.serverNow === 'number') { window.MON_SERVER_OFFSET = result.serverNow - Date.now(); }
    myBoat._stealMax = result.maxStealable;
    myBoat._stealFishType = result.fishType;
    myBoat._stealTargetId = targetBoat.id;
    myBoat._stealTargetBotId = STATE._visitingBotId;
    myBoat._stealGateMs = Number(result.gateMs) || STEAL_MIN_GATE_MS;
    myBoat._stealNaturalMs = stealGateMs(myBoat);
    myBoat._stealRate = Number(result.rate) || 0; myBoat._stealThreshold = Number(result.threshold) || 0;

    updateStealBarWidth(myBoat);
    updateHudSlots();
    startRealStealTimer(myBoat);
  } catch (err) {
    console.error('startSteal failed:', err);
    myBoat._stealing = false;
    const wrapper = document.getElementById('stealBoatWrapper_' + myBoat.id);
    if (wrapper) wrapper.remove();
    const msg = String((err && err.message) || '');
    const cooldown = msg.match(/Boat penalty:(\d+)/);
    if (cooldown) {
      const left = Math.max(0, Number(cooldown[1]) - (Date.now() + (window.MON_SERVER_OFFSET || 0)));
      const mins = Math.max(1, Math.ceil(left / 60000));
      STATE.stealPenalty = { boatId: String(myBoat.id), until: Number(cooldown[1]) };
      document.getElementById('sbcTitle').textContent = `عقوبة إيقاف السرقة مستمرة — باقي ${mins >= 60 ? 'ساعة' : mins + ' دقيقة'}`;
    } else document.getElementById('sbcTitle').textContent = 'تعذر بدء السرقة ❌';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">${sbcRow('', 'حسناً', true)}</div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
}

// Real (server) raids: progress follows the wall clock in server time, so a
// throttled tab or a reload can't make the countdown drift. When the 4-minute
// server gate has passed the catch is collected automatically.
function realStealElapsed(boat) {
  return Math.max(0, Date.now() + (window.MON_SERVER_OFFSET || 0) - (boat._stealStartTs || 0));
}
function startRealStealTimer(boat) {
  if (boat._stealInterval) clearInterval(boat._stealInterval);
  const tick = () => {
    if (!boat._stealing || !boat._stealReal) { clearInterval(boat._stealInterval); boat._stealInterval = null; return; }
    const real = realStealElapsed(boat);
    boat._stealElapsedMs = real;
    updateStealBarWidth(boat);
    // No automatic collection: the thief decides when to stop once the threshold is reached.
    if (!boat._stealRate && real >= stealGateMs(boat) + 2000 && !boat._finishing && !(boat._stealRetryAt > Date.now())) {
      clearInterval(boat._stealInterval); boat._stealInterval = null;
      finishStealing(boat.id, true);
    }
  };
  tick();
  if (boat._stealing && !boat._finishing) boat._stealInterval = setInterval(tick, 500);
}
window.startRealStealTimer = startRealStealTimer;

function startStealing(myBoatId, targetBoatId) {
  const myBoat = STATE.boats.find(b => String(b.id) === String(myBoatId));
  const targetBoat = STATE._visitBoats && STATE._visitBoats.find(b => String(b.id) === String(targetBoatId));
  if (!myBoat || !targetBoat || myBoat._stealing) return;

  const myDef = BOAT_TYPES[myBoat.type];
  const targetDef = BOAT_TYPES[targetBoat.type];
  const myCap = getBoatCapacity(myBoat);
  // Cap on what the target boat actually has caught right now, not its full
  // type capacity — otherwise a large stealing ship gets clamped down to a
  // small target's max capacity even when that's far below the thief's own.
  const targetCap = (typeof targetBoat.fishCount === 'number') ? targetBoat.fishCount : targetDef.capacity;
  // The stealing ship itself is capped at a flat 500 fish per raid,
  // regardless of its own fishing capacity — matches the server-side cap
  // used for real-player raids (startSteal Cloud Function).
  const STEAL_SHIP_CAP = Infinity; // server caps by the thief ship capacity
  const maxStealable = Math.max(0, Math.min(myCap, targetCap, STEAL_SHIP_CAP));

  // Steal whatever fish the target is currently fishing.
  if (!targetBoat._tripFishType) {
    targetBoat._tripFishType = targetDef.fishTypes
      ? targetDef.fishTypes[Math.floor(Math.random() * targetDef.fishTypes.length)]
      : null;
  }
  const stealFishType = targetBoat._tripFishType;

  // My ship's own per-fish rate, 20% faster than its normal fishing speed.
  const sailorActive = myBoat.hasSailor && Date.now() < (myBoat.sailorUntil || 0);
  const normalIntervalMs = myDef.fishTypes
    ? Math.floor((getBoatFishingTime(myBoat) / myCap) * (sailorActive ? 0.6 : 1))
    : Math.floor(myDef.intervalMs * (sailorActive ? 0.6 : 1));
  const stealPerFishMs = Math.max(1, normalIntervalMs / 1.2);
  // How long this ship actually takes, at its own (boosted) speed, to fill up
  // to the stealable amount. Fast ships hit this well under 4 minutes and just
  // sit full waiting for the gate; slow ships keep filling past 4 minutes.
  const naturalDurationMs = stealPerFishMs * maxStealable;

  myBoat._stealing = true;
  myBoat._stealElapsedMs = 0;
  myBoat._stealNaturalMs = naturalDurationMs;
  myBoat._stealMax = maxStealable;
  myBoat._stealTargetId = targetBoat.id;
  myBoat._stealFishType = stealFishType;
  myBoat._stealTargetCap = targetCap;
  myBoat._stealTargetBotId = STATE._visitingBotId;

  updateStealBarWidth(myBoat);
  if (!STATE._visiting) renderBoats();
  updateHudSlots();

  if (maxStealable <= 0) { finishStealing(myBoat.id, false); return; }

  const TICK_MS = 200;
  myBoat._stealInterval = setInterval(() => {
    myBoat._stealElapsedMs += TICK_MS;
    updateStealBarWidth(myBoat);
    const stopPoint = Math.max(myBoat._stealNaturalMs, stealGateMs(myBoat));
    if (myBoat._stealElapsedMs >= stopPoint) {
      clearInterval(myBoat._stealInterval);
      myBoat._stealInterval = null;
    }
  }, TICK_MS);
}

function formatStealTime(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function getStealCaughtAmount(boat) {
  const naturalMs = boat._stealNaturalMs || 1;
  const ratio = Math.min(1, (boat._stealElapsedMs || 0) / naturalMs);
  return Math.floor(ratio * (boat._stealMax || 0));
}

function getStealProgressDisplayText(boat) {
  const elapsed = boat._stealElapsedMs || 0;
  let text = elapsed < stealGateMs(boat) ? formatStealTime(stealGateMs(boat) - elapsed) : '';
  if (boat._stealReal && boat._stealRate) {
    const got = realStolenAmount(boat);
    text = `المسروق ${got.toLocaleString('en-US')} / ${(boat._stealMax || 0).toLocaleString('en-US')}` + (got < boat._stealThreshold ? ` — الإيقاف بعد ${formatStealTime(stealGateMs(boat) - elapsed)}` : ' — يمكنك الإيقاف الآن');
  }
  if (boat.hasSpy && Date.now() < (boat.spyUntil || 0) && boat._stealFishType) {
    const info = (typeof FISH_INFO !== 'undefined' && FISH_INFO[boat._stealFishType]) || null;
    text += (text ? ' — ' : '') + 'الجاسوس: ' + ((info && info.name) || (typeof fishLabel === 'function' ? fishLabel(boat._stealFishType) : boat._stealFishType));
  }
  return text;
}

function updateStealBarWidth(boat) {
  // The bar's visual fill is paced over at least 4 minutes, even for ships
  // fast enough to have their full catch amount ready sooner — so the bar
  // never shows "full" before the 4-minute mark.
  const barDurationMs = Math.max(boat._stealNaturalMs || 1, stealGateMs(boat));
  const pct = boat._stealReal && boat._stealRate ? (realStolenAmount(boat) / Math.max(1, boat._stealMax || 0)) * 100 : ((boat._stealElapsedMs || 0) / barDurationMs) * 100;
  const bar = document.getElementById('stealBar_' + boat.id);
  if (bar) bar.style.width = Math.min(100, pct) + '%';

  // Only refresh the popup's live label if this boat's own progress popup is
  // the one currently on screen — several ships can be raiding at once, each
  // with its own progress, but only one popup is visible at a time.
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  if (overlay.style.display === 'flex' && String(overlay.dataset.stealBoatId) === String(boat.id)) {
    const label = document.getElementById('stealProgressDisplay');
    if (label) label.textContent = getStealProgressDisplayText(boat);
  }
}

function openStealProgressPopup(myBoatId) {
  const myBoat = STATE.boats.find(b => String(b.id) === String(myBoatId) && b._stealing);
  if (!myBoat) return;
  hideAllMenus();
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  overlay.dataset.stealBoatId = myBoat.id;
  document.getElementById('sbcTitle').innerHTML = `<span id="stealProgressDisplay">${getStealProgressDisplayText(myBoat)}</span>`;
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow(`confirmStopStealing('${myBoat.id}')`, 'اوقف السرقة')}
      ${sbcRow('', 'رجوع', true)}
    </div>`;
  overlay.style.display = 'flex';
}

function confirmStopStealing(myBoatId) {
  const myBoat = STATE.boats.find(b => String(b.id) === String(myBoatId) && b._stealing);
  if (!myBoat) return;
  if (myBoat._stealReal && myBoat._stealRate ? realStolenAmount(myBoat) < myBoat._stealThreshold : (myBoat._stealElapsedMs || 0) < stealGateMs(myBoat)) {
    openStealTooEarlyPopup(myBoatId);
  } else {
    finishStealing(myBoat.id, true);
  }
}

function openStealTooEarlyPopup(myBoatId) {
  const myBoat0 = STATE.boats.find(b => String(b.id) === String(myBoatId));
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  overlay.dataset.stealBoatId = myBoatId;
  document.getElementById('sbcTitle').textContent = 'باقي ' + formatStealTime(stealGateMs(myBoat0) - (myBoat0 && myBoat0._stealElapsedMs || 0)) + ' — لا يمكن الإيقاف قبل سرقة 30% من حمولة السفينة المستهدفة. إذا ألغيت الآن لن تحصل على أسماك';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow(`forceStopStealingNoReward('${myBoatId}')`, 'إلغاء بدون أسماك')}
      ${sbcRow('', 'عودة', true)}
    </div>`;
  overlay.style.display = 'flex';
}

function forceStopStealingNoReward(myBoatId) {
  const myBoat = STATE.boats.find(b => String(b.id) === String(myBoatId));
  if (myBoat) finishStealing(myBoat.id, false);
}

function stopStealing(myBoatId) {
  const myBoat = myBoatId != null
    ? STATE.boats.find(b => String(b.id) === String(myBoatId))
    : STATE.boats.find(b => b._stealing);
  if (!myBoat) return;
  const allowReward = (myBoat._stealElapsedMs || 0) >= stealGateMs(myBoat);
  finishStealing(myBoat.id, allowReward);
}

function forceTargetBoatToDock(targetBoat) {
  targetBoat.fishing = false;
  const wrapper = document.getElementById('visitZone_' + targetBoat.id);
  if (wrapper && targetBoat._dockSpot) {
    wrapper.style.left = targetBoat._dockSpot.left;
    wrapper.style.top = targetBoat._dockSpot.top;
    wrapper.style.transform = `translate(-50%,-50%) rotate(${targetBoat._dockSpot.rot})`;
    const netEl = document.getElementById('net_' + targetBoat.id);
    if (netEl) netEl.remove();
    const fishTrack = document.getElementById('visitFishTrack_' + targetBoat.id);
    if (fishTrack) fishTrack.style.display = 'none';
    const visitBars = wrapper.querySelector('.bars');
    if (visitBars) visitBars.classList.remove('is-fishing');
  }
}

function finishStealing(myBoatId, allowReward) {
  const myBoat = STATE.boats.find(b => String(b.id) === String(myBoatId));
  if (!myBoat || !myBoat._stealing) return;

  if (myBoat._stealReal) {
    finishStealingReal(myBoat, allowReward);
    return;
  }

  if (myBoat._stealInterval) { clearInterval(myBoat._stealInterval); myBoat._stealInterval = null; }

  const targetCap = myBoat._stealTargetCap || 0;
  const stealFishType = myBoat._stealFishType;
  const targetBoat = STATE._visitBoats && STATE._visitBoats.find(b => String(b.id) === String(myBoat._stealTargetId));

  const stolen = allowReward ? getStealCaughtAmount(myBoat) : 0;

  if (targetBoat) {
    targetBoat.fishCount = Math.max(0, (targetBoat.fishCount || 0) - stolen);
    if (stolen > 0) {
      forceTargetBoatToDock(targetBoat);
    }
  }

  applyStealResultAndCleanup(myBoat, stolen, stealFishType);
}

// Server-authoritative finish: calls finishSteal, which independently
// verifies the 4-minute gate via its own server timestamp (so stopping the
// local timer early client-side can't force an early payout), then applies
// whatever the server actually returns.
async function finishStealingReal(myBoat, allowReward) {
  myBoat._finishing = true; // tells the stopped-by-owner poll to leave this boat alone
  if (myBoat._stealInterval) { clearInterval(myBoat._stealInterval); myBoat._stealInterval = null; }
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('finishSteal', 'europe-west1', { myBoatId: String(myBoat.id), cancel: !allowReward });
    hideFullLoadingOverlay();
    const stolen = result.stolen || 0;
    if (stolen > 0 && STATE._visiting && STATE._visitBoats) {
      const targetBoat = STATE._visitBoats.find(b => String(b.id) === String(myBoat._stealTargetId));
      if (targetBoat) forceTargetBoatToDock(targetBoat);
    }
    applyStealResultAndCleanup(myBoat, stolen, result.fishType, true);
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('finishSteal failed:', err);
    const msg = String((err && err.message) || '');
    // Server clock says it's not time yet (or a temporary network error):
    // keep the raid running and try again shortly instead of losing the fish.
    if (allowReward && msg.indexOf('No active steal') === -1) {
      myBoat._finishing = false;
      myBoat._stealRetryAt = Date.now() + 5000;
      startRealStealTimer(myBoat);
      return;
    }
    applyStealResultAndCleanup(myBoat, 0, null, true);
    if (err && String(err.message || '').indexOf('No active steal') !== -1) {
      showSbcMessage('أوقف صاحب السفينة السرقة، لم تحصل على شيء!');
    }
  }
}

// Shared reward-granting + UI cleanup for both the local (bot) and real
// (server) steal paths, so the two flows can't drift out of sync visually.
function applyStealResultAndCleanup(myBoat, stolen, stealFishType, serverCredited) {
  let awarded = 0;
  if (stolen > 0) {
    awarded = stolen;
    STATE._fishLocalUntil = Date.now() + 10000;
    if (stealFishType) {
      addFishGeneric(stealFishType, awarded);
      STATE.discovered.add(stealFishType);
    } else {
      addSardines(awarded);
      STATE.discovered.add('sardines');
    }
    if (!serverCredited) oaAddFishServer(stealFishType || 'sardines', awarded);
    updateCoinHud();
  }

  myBoat._stealing = false;
  myBoat._stealElapsedMs = 0;
  myBoat._stealNaturalMs = 0;
  myBoat._stealMax = 0;
  myBoat._stealTargetId = null;
  myBoat._stealFishType = null;
  myBoat._stealTargetCap = 0;
  myBoat._stealTargetBotId = null;
  myBoat._stealReal = false;
  myBoat._finishing = false;
  myBoat._stealStartTs = 0;
  myBoat._stealRetryAt = 0;

  const wrapper = document.getElementById('stealBoatWrapper_' + myBoat.id);
  if (wrapper) wrapper.remove();

  if (!STATE._visiting) renderBoats();
  updateHudSlots();

  // If this boat's progress/warning popup happens to be the one on screen, close it.
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  if (overlay.style.display === 'flex' && String(overlay.dataset.stealBoatId) === String(myBoat.id)) {
    overlay.style.display = 'none';
    delete overlay.dataset.stealBoatId;
  }

  if (awarded > 0) {
    const info = stealFishType ? (FISH_INFO[stealFishType] || { name: stealFishType }) : FISH_INFO['sardines'];
    document.getElementById('dockMsg').innerHTML = `لقد حصلت على ${awarded.toLocaleString('en-US')} ${info.name}`;
    document.getElementById('dockToast').classList.add('visible');
  }
}

// ── Defending against an incoming steal (another player raiding one of OUR ships) ──

function startIncomingSteal(myBoatId, botId) {
  const myBoat = STATE.boats.find(b => String(b.id) === String(myBoatId));
  const bot = BOT_PLAYERS.find(p => p.id === botId);
  if (!myBoat || !bot || myBoat._stealing || myBoat._incomingSteal) return;

  const types = Object.keys(BOAT_TYPES);
  const attackerType = types[Math.floor(Math.random() * types.length)];
  const attackerDef = BOAT_TYPES[attackerType];
  const myCap = getBoatCapacity(myBoat);
  const attackerCap = attackerDef.capacity;
  const maxStealable = Math.max(0, Math.min(attackerCap, myCap));
  if (maxStealable <= 0) return;

  const attackerIntervalMs = attackerDef.fishTypes
    ? Math.floor(getBoatFishingTime({ type: attackerType, upgradeLevel: 1 }) / attackerCap)
    : attackerDef.intervalMs;
  const attackerPerFishMs = Math.max(1, attackerIntervalMs / 1.2);
  const naturalDurationMs = attackerPerFishMs * maxStealable;
  // Same floor rule as when we steal from others: always at least 4 minutes,
  // even if the attacker's ship would naturally finish sooner.
  const requiredDurationMs = Math.max(STEAL_MIN_GATE_MS, naturalDurationMs);

  myBoat._incomingSteal = {
    botId: bot.id,
    botName: bot.name,
    elapsedMs: 0,
    naturalMs: requiredDurationMs,
    max: maxStealable,
    interval: null
  };

  if (!STATE._visiting) renderIncomingStealOverlay(myBoat);

  const TICK_MS = 200;
  myBoat._incomingSteal.interval = setInterval(() => {
    const st = myBoat._incomingSteal;
    if (!st) return;
    st.elapsedMs += TICK_MS;
    updateIncomingStealBar(myBoat);
    if (st.elapsedMs >= st.naturalMs) {
      clearInterval(st.interval);
      st.interval = null;
      finishIncomingSteal(myBoat.id, true); // enemy's timer ran out — they got away with it
    }
  }, TICK_MS);
}

function getIncomingStealCaught(boat) {
  const st = boat._incomingSteal;
  if (!st) return 0;
  const ratio = Math.min(1, (st.elapsedMs || 0) / (st.naturalMs || 1));
  return Math.floor(ratio * st.max);
}

function renderIncomingStealOverlay(myBoat) {
  if (STATE._visiting) return; // only shown while looking at our own lake
  const boatsContainer = document.getElementById('boatsContainer');
  const wrapperId = 'incomingStealWrapper_' + myBoat.id;
  const existing = document.getElementById(wrapperId);
  if (existing) existing.remove();

  const slotIdx = STATE.boats.indexOf(myBoat);
  const adjust = getStealPosAdjust(slotIdx);
  const pos = myBoat.fishing ? getLakePos(myBoat) : getDockPos(myBoat);
  const gap = stealCentreGap(myBoat, slotIdx);
  // v200: on the right of our ship, same side the thief sees (left only if it would leave the screen)
  const pLeft = parseFloat(pos.left);
  let leftNum = pLeft + adjust.leftOffset - gap.dx;
  if (pLeft - gap.halfW + adjust.leftOffset > 92) leftNum = pLeft - adjust.leftOffset - gap.dx;
  const topNum = parseFloat(pos.top) + adjust.topOffset - gap.dy;
  const totalRot = parseFloat(pos.rot) + adjust.extraRot;

  const wrapper = document.createElement('div');
  wrapper.className = 'boat-zone';
  wrapper.id = wrapperId;
  wrapper.style.cssText = `left:${leftNum}%;top:${topNum}%;transform:translate(-50%,-50%) rotate(${totalRot}deg);width:${STEAL_SHIP_SIZE.width}%;height:${STEAL_SHIP_SIZE.height}vw;`;
  wrapper.onclick = e => { e.stopPropagation(); openIncomingStealPopup(myBoat.id); };
  wrapper.innerHTML = `
    <div class="bars visible">
      <div class="bar-track">
        <div class="bar-fill bar-steal" id="incomingStealBar_${myBoat.id}" style="width:0%"></div>
      </div>
    </div>
    <img alt="" src="${STEAL_SHIP_IMG}" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);max-width:90%;max-height:90%;width:auto;height:auto;display:block;">`;
  boatsContainer.appendChild(wrapper);

  updateIncomingStealBar(myBoat);
}

function updateIncomingStealBar(boat) {
  const st = boat._incomingSteal;
  if (!st) return;
  const pct = (getIncomingStealCaught(boat) / (st.max || 1)) * 100;
  const bar = document.getElementById('incomingStealBar_' + boat.id);
  if (bar) bar.style.width = Math.min(100, pct) + '%';
}

function openIncomingStealPopup(myBoatId) {
  const myBoat = STATE.boats.find(b => String(b.id) === String(myBoatId));
  if (!myBoat || !myBoat._incomingSteal) return;
  hideAllMenus();
  const _thiefName = myBoat._incomingSteal.real ? myBoat._incomingSteal.botName : '';
  document.getElementById('sbcTitle').textContent = _thiefName ? `${_thiefName} يسرق سفينتك!` : 'يسرق سفينتك!';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow(`stopIncomingSteal('${myBoat.id}')`, 'اوقف السرقة')}
      ${sbcRow('', 'رجوع', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function stopIncomingSteal(myBoatId) {
  const b = STATE.boats.find(x => String(x.id) === String(myBoatId));
  if (b && b._incomingSteal && b._incomingSteal.real) { stopIncomingStealReal(b); return; }
  finishIncomingSteal(myBoatId, false); // caught them in time — they get nothing, no matter how far along they were
}

function finishIncomingSteal(myBoatId, succeeded) {
  const myBoat = STATE.boats.find(b => String(b.id) === String(myBoatId));
  if (!myBoat || !myBoat._incomingSteal) return;
  const st = myBoat._incomingSteal;
  if (st.interval) clearInterval(st.interval);

  const stolen = succeeded ? getIncomingStealCaught(myBoat) : 0;
  myBoat.fishCount = Math.max(0, (myBoat.fishCount || 0) - stolen);

  const bot = BOT_PLAYERS.find(p => p.id === st.botId);
  ENEMY_LIST.unshift({
    id: st.botId + '_' + Date.now(),
    name: st.botName,
    img: '',
    action: succeeded ? 'steal' : 'steal_attempt',
    daysAgo: 0,
    tribe: bot ? bot.tribe : undefined
  });

  myBoat._incomingSteal = null;
  const wrapper = document.getElementById('incomingStealWrapper_' + myBoat.id);
  if (wrapper) wrapper.remove();

  updateFishBarUI(myBoat);

  const overlay = document.getElementById('shipBuyConfirmOverlay');
  if (overlay.style.display === 'flex') overlay.style.display = 'none';

  if (stolen > 0) {
    document.getElementById('dockMsg').innerHTML = `تم سرقة ${stolen.toLocaleString('en-US')} من سفينتك!`;
    document.getElementById('dockToast').classList.add('visible');
  }
}

function openChangeFriendBgMenu(boatId) {
  hideAllMenus();
  const ownedBgIds = Object.keys(STATE.bgInventory || {}).filter(id => id !== 'day' && (STATE.bgInventory[id] || 0) > 0);
  const rowsHTML = ownedBgIds.map(id => {
    const def = BG_DEFS[id];
    if(!def) return '';
    return `
      <div class="shm-detail-card" onclick="confirmGiftBgToFriend('${id}')" style="cursor:pointer;display:flex;align-items:center;gap:14px;">
        <img alt="" src="${def.thumb}" style="width:56px;height:56px;object-fit:cover;border-radius:10px;border:2px solid #c8920a;flex-shrink:0;">
        <div style="flex:1;text-align:right;">
          <div style="color:#234A33;font-size:15px;font-weight:bold;">${def.name}</div>
          <div style="color:#234A33;font-size:12px;opacity:0.75;">المتوفر: ${STATE.bgInventory[id]}</div>
        </div>
      </div>`;
  }).join('');
  const body = document.getElementById('friendBgBody');
  body.innerHTML = `
    <div style="background:#F2E9D8;min-height:100%;">
      <div class="shm-page-header">
        <button onclick="showScreen('mainScreen')">←</button>
        <span>تغيير خلفية الصديق</span>
        <span style="width:44px;"></span>
      </div>
      <div style="padding-top:6px;">
        ${rowsHTML || `<div class="shm-detail-note" style="text-align:center;">لا تملك خلفيات بعد</div>`}
      </div>
      <div class="shm-back-wrap">
        <button onclick="showScreen('mainScreen')" class="shm-back-btn">← عودة</button>
      </div>
    </div>`;
  showScreen('friendBgScreen');
}

function confirmGiftBgToFriend(id) {
  document.getElementById('sbcTitle').textContent = 'هل تريد استخدام هذه الخلفية لصديقك؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';giftBgToFriend('${id}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function giftBgToFriend(id) {
  const def = BG_DEFS[id];
  if(!def) return;
  const targetUid = STATE._visitingIsReal ? STATE._visitingBotId : null;

  if(!targetUid) {
    // Visiting a bot (not a real Firestore-backed account) — nothing to
    // write server-side, so just preview it locally like before.
    if((STATE.bgInventory[id] || 0) > 0) STATE.bgInventory[id]--;
    showBgVisual(def.src, false);
    showScreen('mainScreen');
    return;
  }

  if((STATE.bgInventory[id] || 0) <= 0) { showSbcMessage('ليس لديك هذه الخلفية'); return; }
  showFullLoadingOverlay();
  oaCallFunction('giftBackgroundToFriend', 'europe-west1', { targetUid, bgId: id })
    .then(res => {
      hideFullLoadingOverlay();
      // The server now spends the background from OUR inventory; mirror its count.
      STATE.bgInventory[id] = (res && typeof res.newQty === 'number')
        ? res.newQty : Math.max(0, (STATE.bgInventory[id] || 0) - 1);
      // Reflect the change immediately in our own view of the friend's island
      // (night over an active war background changes nothing there).
      if (!(res && res.warKept)) {
        STATE._visitActiveBg = id;
        STATE._visitActiveBgExpiry = (res && res.activeBgExpiryMs) ? res.activeBgExpiryMs : (Date.now() + WAR_BG_DURATION_MS);
      }
      // Any background except the night one replaces a war background.
      if (res && res.warCleared) { STATE._visitWarBgType = null; STATE._visitWarBgExpiry = null; }
      refreshBgDisplay();
      showScreen('mainScreen');
      showSbcMessage(res && res.warKept
        ? 'تم استهلاك الخلفية لكن الخلفية الحربية لم تتغير'
        : 'تم إرسال الخلفية');
    })
    .catch(err => {
      hideFullLoadingOverlay();
      console.error('giftBackgroundToFriend failed:', err);
      showSbcMessage(String(err && err.message || '').indexOf('do not own') !== -1
        ? 'ليس لديك هذه الخلفية'
        : 'تعذر إرسال الخلفية ❌');
    });
}

var _pendingMissileAttack = null;

function promptLeaveMessage(boatId, weaponKey, targetUid, isReal) {
  document.getElementById('sbcTitle').textContent = 'اترك رسالة';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openMessageInputPopup('${boatId}','${weaponKey}','${targetUid}',${!!isReal})" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">موافق</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function openMessageInputPopup(boatId, weaponKey, targetUid, isReal) {
  _pendingMissileAttack = { boatId, weaponKey, targetUid, isReal };
  const input = document.getElementById('missileMessageInput');
  if (input) input.value = '';
  document.getElementById('missileMessageOverlay').style.display = 'flex';
}

function closeMissileMessagePopup() {
  document.getElementById('missileMessageOverlay').style.display = 'none';
  _pendingMissileAttack = null;
}

function confirmMissileMessage() {
  const input = document.getElementById('missileMessageInput');
  const message = input ? input.value.trim() : '';
  STATE.lastAttackMessage = message;
  document.getElementById('missileMessageOverlay').style.display = 'none';
  // The real-player sign write happens here, once we actually have the
  // message text — not at explosion time, when it's still unknown.
  if (_pendingMissileAttack && _pendingMissileAttack.isReal && _pendingMissileAttack.targetUid) {
    triggerAttackSignReal(_pendingMissileAttack.targetUid, message);
  }
  _pendingMissileAttack = null;
}

// Generic reusable text-input popup — same look/behavior as the missile
// message popup above, for any "tap a box, type freely, confirm" flow
// (tribe chat, tribe statement, etc.) rather than duplicating the markup
// per feature.
var _genericTextInputCallback = null;

function openGenericTextInput(title, initialValue, onConfirm) {
  document.getElementById('genericTextInputTitle').textContent = title;
  const box = document.getElementById('genericTextInputBox');
  box.value = initialValue || '';
  _genericTextInputCallback = onConfirm;
  document.getElementById('genericTextInputOverlay').style.display = 'flex';
}

function closeGenericTextInput() {
  document.getElementById('genericTextInputOverlay').style.display = 'none';
  _genericTextInputCallback = null;
}

function confirmGenericTextInput() {
  const box = document.getElementById('genericTextInputBox');
  const value = box ? box.value.trim() : '';
  const cb = _genericTextInputCallback;
  document.getElementById('genericTextInputOverlay').style.display = 'none';
  _genericTextInputCallback = null;
  if (cb) cb(value);
}

// Asks "attack with X?" before a weapon is fired (موافق fires it, إلغاء backs out).
function confirmAttackWithWeapon(boatId, weaponKey) {
  const w = WEAPON_DEFS[weaponKey];
  if (!w) return;
  document.getElementById('sbcTitle').textContent = `هل تريد الهجوم بـ "${w.name}"؟`;
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow(`attackWithMissile('${boatId}','${weaponKey}')`, 'موافق')}
      ${sbcRow('', 'إلغاء', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function openAttackChoiceMenu(boatId) {
  if(!allMyBoatsFishing()) { showAttackBlockedMessage(); return; }
  document.getElementById('sbcTitle').textContent = '';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="confirmAttackWithWeapon('${boatId}','missile_explosion')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">رسالة تفجير</div>
      <div onclick="confirmAttackWithWeapon('${boatId}','bomb_atomic')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">قنبلة ذرية</div>
      <div onclick="confirmAttackWithWeapon('${boatId}','rocket_large')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">صاروخ كبير</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openAttackMenu('${boatId}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">إختيار الأسلحه</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function openAttackMenu(boatId) {
  hideAllMenus();
  if(!allMyBoatsFishing()) { showAttackBlockedMessage(); return; }
  const body = document.getElementById('weaponChoiceBody');
  body.style.background = '#F2E9D8';
  const keys = Object.keys(WEAPON_DEFS).filter(key => (STATE.weapons && STATE.weapons[key] > 0));
  const rows = keys.map(key => {
    const w = WEAPON_DEFS[key];
    const count = STATE.weapons[key];
    return `<div class="pk-row" onclick="confirmAttackWithWeapon('${boatId}','${key}')">
        <div class="pk-img"><img src="${w.img}" alt="" style="transform:rotate(${weaponIconRotDeg(key)}deg);"></div>
        <div class="pk-info">
          <div class="pk-name">${w.name}</div>
          ${w.damage ? `<div class="pk-meta">الضرر <b>${w.damage.toLocaleString('en-US')}</b></div>` : ''}
          <span class="pk-qty">المتوفر: ${count.toLocaleString('en-US')}</span>
        </div>
        <span class="pk-act attack">هجوم</span>
      </div>`;
  }).join('');
  body.innerHTML = pkPage('اختيار سلاح', pkShipLine(boatId, 'الهدف:'), rows, 'لا تملك أسلحة', "showScreen('mainScreen')");
  showScreen('weaponChoiceScreen');
}

function awardAttackDamage(amount) {
  if (!amount) return;
  if (!window._tribeData) return; // not in a tribe yet — this damage never counts, even later
  STATE.pvpDamageDealt = (STATE.pvpDamageDealt || 0) + amount;
  const newTotalPoints = Math.floor(STATE.pvpDamageDealt / 1000);
  const delta = newTotalPoints - (STATE._pvpPointsCredited || 0);
  if (delta <= 0) return;
  const attackEntry = TRIBE_DONATE_ACTIONS.find(a => a.key === 'attack');
  if (attackEntry) attackEntry.count += delta;
  const td = window._tribeData;
  td.myDonations = (td.myDonations || 0) + delta;
  const me = (td.members || []).find(m => m.isMe);
  if (me) me.donations = (me.donations || 0) + delta;
  td.donation = (td.donation || 0) + delta;
  checkTribeLevelUp();
  STATE._pvpPointsCredited = newTotalPoints;
}

const WEAPON_ICON_ROTATION = { hurricane: 30, fireball_weapon: 30, lightning: 30 };

function weaponIconRotDeg(key) {
  return WEAPON_ICON_ROTATION[key] || 0;
}

// ── Weapon hit sound files (embedded WAV, base64) ──
var SFX_SAMPLE_DATA = {
  small: 'https://oceanage2-b0350.web.app/assets/c8ff93d0227633ed.wav',
  medium: 'https://oceanage2-b0350.web.app/assets/759cbfca0e3a4535.wav',
  heavy: 'https://oceanage2-b0350.web.app/assets/a80a9940e6ed241d.wav',
  blast: 'https://oceanage2-b0350.web.app/assets/535475cf2190bc25.wav'
};
// Which sound file each weapon uses.
var SFX_SAMPLE_FOR_WEAPON = {
  rocket_small: 'small',
  rocket_medium: 'medium',
  rocket_large: 'heavy',
  missile_message: 'heavy',
  hurricane: 'heavy',
  lightning: 'heavy',
  fireball_weapon: 'heavy',
  bomb_atomic: 'blast',
  missile_explosion: 'blast'
};

// ── Weapon hit sounds ──────────────────────────────────────────────────────
// Synthesized with the Web Audio API (no sound files to load or host). Each
// weapon has its own sound; bigger weapons are lower, longer and louder.
// Browsers only allow audio after a tap, so the audio engine is unlocked on the
// first touch/click anywhere in the game.
var SFX = (function () {
  var ctx = null, master = null, noiseBuf = null;
  var sampleBufs = {};        // decoded sound files, by name
  var samplesLoading = null;  // promise while decoding

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { setContext(new AC()); } catch (e) { ctx = null; }
    return ctx;
  }
  function setContext(c) {
    ctx = c;
    noiseBuf = null;
    master = ctx.createGain();
    master.gain.value = 0.9;
    var comp = ctx.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(ctx.destination);
  }
  function dataUrlToArrayBuffer(url) {
    var bin = atob(url.split(',')[1]);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
  function decode(ab) {
    return new Promise(function (resolve, reject) {
      var p = ctx.decodeAudioData(ab, resolve, reject);
      if (p && p.then) p.then(resolve, reject);
    });
  }
  // Decodes the four embedded sound files once (called on the first tap, long
  // before any attack, so the first hit already plays the real sound).
  function loadSamples() {
    if (samplesLoading || !ctx) return samplesLoading;
    samplesLoading = Promise.all(Object.keys(SFX_SAMPLE_DATA).map(function (name) {
      return fetch(SFX_SAMPLE_DATA[name]).then(function (r) { return r.arrayBuffer(); }).then(decode)
        .then(function (buf) { sampleBufs[name] = buf; })
        .catch(function (e) { console.error('sound decode failed:', name, e); });
    }));
    return samplesLoading;
  }
  function unlock() {
    var c = ensure();
    if (c && c.state === 'suspended' && c.resume) { try { c.resume(); } catch (e) {} }
    if (c) loadSamples();
  }
  function playSample(name, t) {
    var buf = sampleBufs[name];
    if (!buf) return false;
    var src = ctx.createBufferSource();
    src.buffer = buf;
    // Straight to the speakers at full volume (no extra limiter), so the files
    // play exactly as you made them.
    src.connect(ctx.destination);
    src.start(t);
    return true;
  }
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, unlock, { passive: true });
  });

  function getNoise() {
    if (noiseBuf) return noiseBuf;
    var len = Math.floor(ctx.sampleRate * 2.5);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  // Filtered noise burst: filter sweeps f0 -> f1 while the volume fades out.
  function noise(t, o) {
    var src = ctx.createBufferSource();
    src.buffer = getNoise();
    var filt = ctx.createBiquadFilter();
    filt.type = o.type || 'lowpass';
    filt.Q.value = o.q || 0.8;
    filt.frequency.setValueAtTime(o.f0, t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.dur);
    var g = ctx.createGain();
    var attack = o.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(filt); filt.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.5, o.dur + 0.05);
  }

  // Low "thump": a sine that drops in pitch.
  function thump(t, o) {
    var osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(o.f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(15, o.f1), t + o.dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + o.dur + 0.05);
  }

  var PRESETS = {
    rocket_small: function (t) {
      noise(t, { type: 'bandpass', f0: 2200, f1: 700, q: 0.9, dur: 0.22, gain: 0.55 });
      thump(t, { f0: 150, f1: 65, dur: 0.18, gain: 0.55 });
    },
    rocket_medium: function (t) {
      noise(t, { type: 'lowpass', f0: 3200, f1: 380, dur: 0.42, gain: 0.65 });
      thump(t, { f0: 115, f1: 45, dur: 0.32, gain: 0.85 });
    },
    rocket_large: function (t) {
      noise(t, { type: 'lowpass', f0: 2800, f1: 260, dur: 0.75, gain: 0.75 });
      noise(t + 0.05, { type: 'bandpass', f0: 1500, f1: 400, q: 0.7, dur: 0.3, gain: 0.35 });
      thump(t, { f0: 95, f1: 36, dur: 0.55, gain: 1.0 });
    },
    missile_explosion: function (t) {
      noise(t, { type: 'lowpass', f0: 2600, f1: 160, dur: 1.5, gain: 0.85 });
      noise(t + 0.02, { type: 'bandpass', f0: 1800, f1: 300, q: 0.7, dur: 0.5, gain: 0.4 });
      thump(t, { f0: 80, f1: 28, dur: 1.0, gain: 1.15 });
      thump(t + 0.22, { f0: 60, f1: 24, dur: 0.8, gain: 0.7 });
    },
    bomb_atomic: function (t) {
      noise(t, { type: 'lowpass', f0: 2200, f1: 110, dur: 2.4, gain: 0.95 });
      noise(t + 0.03, { type: 'bandpass', f0: 1600, f1: 250, q: 0.6, dur: 0.7, gain: 0.45 });
      thump(t, { f0: 64, f1: 20, dur: 1.9, gain: 1.3 });
      thump(t + 0.3, { f0: 50, f1: 20, dur: 1.4, gain: 0.8 });
      noise(t + 0.6, { type: 'lowpass', f0: 500, f1: 70, dur: 1.6, gain: 0.5, attack: 0.15 });
    },
    hurricane: function (t) {
      noise(t, { type: 'bandpass', f0: 350, f1: 1700, q: 1.6, dur: 0.6, gain: 0.55, attack: 0.25 });
      noise(t + 0.55, { type: 'bandpass', f0: 1700, f1: 300, q: 1.4, dur: 0.7, gain: 0.5, attack: 0.05 });
      thump(t + 0.3, { f0: 100, f1: 40, dur: 0.55, gain: 0.9 });
    },
    fireball_weapon: function (t) {
      noise(t, { type: 'highpass', f0: 1200, f1: 3000, q: 0.5, dur: 0.3, gain: 0.4, attack: 0.05 });
      noise(t + 0.05, { type: 'lowpass', f0: 2200, f1: 260, dur: 0.85, gain: 0.7 });
      thump(t + 0.05, { f0: 85, f1: 38, dur: 0.6, gain: 0.95 });
    },
    lightning: function (t) {
      noise(t, { type: 'highpass', f0: 5000, f1: 2500, q: 0.7, dur: 0.14, gain: 0.85, attack: 0.002 });
      noise(t + 0.09, { type: 'highpass', f0: 4200, f1: 1800, q: 0.7, dur: 0.16, gain: 0.6, attack: 0.002 });
      noise(t + 0.12, { type: 'lowpass', f0: 700, f1: 90, dur: 1.3, gain: 0.7, attack: 0.05 });
      thump(t + 0.12, { f0: 70, f1: 28, dur: 0.9, gain: 0.9 });
    }
  };
  PRESETS.missile_message = PRESETS.rocket_large;

  function play(weaponKey) {
    var c = ensure();
    if (!c) return;
    if (c.state === 'suspended' && c.resume) { try { c.resume(); } catch (e) {} }
    loadSamples();
    var t = c.currentTime + 0.01;
    var sampleName = SFX_SAMPLE_FOR_WEAPON[weaponKey];
    // Your uploaded sound if it's ready; the generated sound is only a fallback.
    if (sampleName && playSample(sampleName, t)) return;
    var fn = PRESETS[weaponKey] || PRESETS.rocket_medium;
    fn(t);
  }

  return { play: play, unlock: unlock, _setContext: setContext, _loadSamples: function () { return loadSamples(); } };
})();

async function attackWithMissile(boatId, weaponKey, message) {
  if(!allMyBoatsFishing()) { showAttackBlockedMessage(); return; }
  const boat = STATE._visitBoats && STATE._visitBoats.find(b => String(b.id) === String(boatId));
  const weapon = WEAPON_DEFS[weaponKey];
  if(!boat || !weapon) return;
  if(!STATE.weapons || !STATE.weapons[weaponKey]) return;
  if (!STATE._visitingIsReal) { showSbcMessage('اختر لاعباً حقيقياً من قائمة اللاعبين'); return; }
  if (window._onlineAttackBusy) return;
  window._onlineAttackBusy = true;
  let attackResult;
  showFullLoadingOverlay();
  try {
    attackResult = await oaCallFunction('applyAttack', 'europe-west1', { targetUid: STATE._visitingBotId, targetBoatId: String(boatId), weaponKey });
  } catch (error) {
    showSbcMessage(error.message); return;
  } finally { hideFullLoadingOverlay(); window._onlineAttackBusy = false; }

  // Captured now, not read later — the player may navigate to a different
  // lake before the delayed callbacks below fire.
  const attackedBotId = STATE._visitingBotId;

  // Stashed for now — display location to be wired once specified.
  STATE.lastAttackMessage = message || '';

  showScreen('mainScreen');

  const targetCanvas = document.getElementById('canvas_' + boatId);
  const rect = targetCanvas ? targetCanvas.getBoundingClientRect() : null;
  const endX = rect ? rect.left + rect.width/2 : window.innerWidth/2;
  const endY = rect ? rect.top + rect.height/2 : window.innerHeight/2;
  const startX = 20;
  const startY = 20;

  const missile = document.createElement('img');
  missile.src = weapon.img;
  missile.style.cssText = `position:fixed;left:${startX}px;top:${startY}px;width:38px;height:auto;z-index:900;transform:translate(-50%,-50%) scaleX(-1) rotate(${WEAPON_ICON_ROTATION[weaponKey] || 0}deg);transition:left 1.1s ease-in,top 1.1s ease-in;pointer-events:none;filter:drop-shadow(0 0 6px rgba(255,140,0,0.8));`;
  document.body.appendChild(missile);

  // Fly the missile with the Web Animations API instead of a CSS transition
  // triggered from requestAnimationFrame. The old approach only animated if the
  // browser happened to compute the start position before the end position was
  // set; when it didn't, the missile just sat at its start point.
  missile.getBoundingClientRect(); // force layout so the start position is committed
  if (missile.animate) {
    missile.style.transition = 'none';
    missile.animate(
      [ { left: startX + 'px', top: startY + 'px' }, { left: endX + 'px', top: endY + 'px' } ],
      { duration: 1100, easing: 'ease-in', fill: 'forwards' }
    );
  } else {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      missile.style.left = endX + 'px';
      missile.style.top = endY + 'px';
    }));
  }

  setTimeout(() => {
    missile.remove();
    try { SFX.play(weaponKey); } catch (e) { console.error('weapon sound failed:', e); }

    if (weaponKey === 'bomb_atomic' || weaponKey === 'missile_explosion') {
      // Full-screen whiteout — fully covers the war-background swap that happens a beat later.
      const cover = document.createElement('div');
      cover.style.cssText = `position:fixed;left:0;top:0;width:100vw;height:100vh;background:#fff;z-index:500;pointer-events:none;animation:atomicWhiteout 0.9s ease-in forwards;`;
      document.body.appendChild(cover);
      setTimeout(() => cover.remove(), 920);

      const pop = document.createElement('div');
      pop.style.cssText = `position:fixed;left:${endX}px;top:${endY}px;width:120px;height:120px;border-radius:50%;background:radial-gradient(circle,#fff 0%,#fff8c8 40%,transparent 75%);z-index:903;pointer-events:none;display:none;`;
      document.body.appendChild(pop);
      setTimeout(() => {
        pop.style.display = 'block';
        pop.style.animation = 'atomicFlashPop 1.1s ease-out forwards';
        setTimeout(() => pop.remove(), 1120);
      }, 200);

      const boom = document.createElement('img');
      boom.src = ATOMIC_EXPLOSION_IMG;
      boom.style.cssText = `position:fixed;left:${endX}px;top:${endY}px;width:320px;height:auto;transform-origin:49.97% 47.09%;transform:translate(-49.97%,-47.09%);z-index:901;pointer-events:none;animation:atomicFlash 1.1s ease-out forwards;`;
      document.body.appendChild(boom);
      setTimeout(() => boom.remove(), 1120);
    } else {
      const flash = document.createElement('div');
      flash.style.cssText = `position:fixed;left:${endX}px;top:${endY}px;width:20px;height:20px;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,#fff8c8,#ff9a1f 55%,transparent 75%);z-index:901;pointer-events:none;animation:missileFlash 0.45s ease-out forwards;`;
      document.body.appendChild(flash);
      setTimeout(() => flash.remove(), 460);

      const smallBoomSizes = { rocket_small: 20, rocket_medium: 30, rocket_large: 45, missile_message: 45, hurricane: 150, fireball_weapon: 150, lightning: 150 };
      const smallBoomSize = smallBoomSizes[weaponKey] || 30;
      const smallBoomImgs = { hurricane: { src: HURRICANE_BOOM_IMG, origin: '49.23% 49.15%' }, lightning: { src: LIGHTNING_BOOM_IMG, origin: '49.29% 49.34%' } };
      const smallBoomCfg = smallBoomImgs[weaponKey] || { src: ATOMIC_EXPLOSION_IMG, origin: '49.97% 47.09%' };
      const smallBoom = document.createElement('img');
      smallBoom.src = smallBoomCfg.src;
      smallBoom.style.cssText = `position:fixed;left:${endX}px;top:${endY}px;width:${smallBoomSize}px;height:auto;transform-origin:${smallBoomCfg.origin};transform:translate(-49.97%,-47.09%);z-index:901;pointer-events:none;animation:atomicFlash 0.55s ease-out forwards;`;
      document.body.appendChild(smallBoom);
      setTimeout(() => smallBoom.remove(), 560);
    }

    STATE.weapons[weaponKey] = attackResult.weaponsLeft;

    if (weaponKey === 'bomb_atomic' || weaponKey === 'missile_explosion') {
      // These weapons hit every ship in the target's fleet, not just the selected one.
      // Optimistic client-side update via _health/_healthTs — the same fields
      // getBoatHealth() reads for regen. For real players this is just the
      // instant visual; applyAttackReal below is what's actually authoritative
      // server-side and will reconcile on the next visit/fetch.
      (STATE._visitBoats || []).forEach(b => {
        const bDef = BOAT_TYPES[b.type];
        const confirmed = attackResult.targetBoats.find(t => String(t.id) === String(b.id));
        if (confirmed) Object.assign(b, confirmed);
        const actualDamage = 0;
        if (!STATE._visitingIsReal) awardAttackDamage(actualDamage);
        if (b._health <= getBoatCapacity(b) * 0.1 && b.fishing) {
          b.fishing = false;
        }
      });
      triggerWarBg(weaponKey === 'missile_explosion' ? 'missile' : 'atomic', attackedBotId);
      if (STATE._visitingIsReal) {
        STATE._visitWarBgType = attackResult.warBgType;
        STATE._visitWarBgExpiry = attackResult.warBgExpiry;
        refreshBgDisplay();
      }
    } else {
      const def = BOAT_TYPES[boat.type];
      const confirmed = attackResult.targetBoats.find(t => String(t.id) === String(boat.id));
      if (confirmed) Object.assign(boat, confirmed);
      const actualDamage = 0;
      if (!STATE._visitingIsReal) awardAttackDamage(actualDamage);
      if (boat._health <= getBoatCapacity(boat) * 0.1 && boat.fishing) {
        setTimeout(() => { boat.fishing = false; renderVisitBoats(); }, 560);
      }
      // Damage and weapon inventory were committed before the animation.
    }

    if (weapon.hasMessage) {
      // Wait for the explosion animation to finish before asking the
      // player to leave a message — the big atomic/explosion visual runs
      // longer than the small rocket one.
      const explosionAnimMs = (weaponKey === 'bomb_atomic' || weaponKey === 'missile_explosion') ? 1350 : 620;
      setTimeout(() => {
        if (STATE._visitingIsReal) {
          // Show the plate locally right away for instant feedback; the
          // real message text (and Firestore persistence so the victim's
          // own lake and other visitors see it too) is written once the
          // player actually confirms their message below.
          STATE._visitSignExpiry = Date.now() + 2 * 24 * 60 * 60 * 1000;
          refreshSignDisplay();
        } else {
          triggerAttackSign(attackedBotId);
        }
        promptLeaveMessage(boatId, weaponKey, attackedBotId, STATE._visitingIsReal);
      }, explosionAnimMs);
    }

    renderVisitBoats();
  }, 1120);
}

// Makes a real attack durable: writes the damage to the target's actual
// Firestore doc via a server-validated weapon-damage catalog (the client's
// WEAPON_DEFS damage number is never trusted directly). Tribe donation
// credit for a real target only happens once the server confirms the
// damage actually landed — a hacked client can't farm points for damage
// that was never really applied to the target's data.
async function applyAttackReal(targetUid, targetBoatId, weaponKey) {
  try {
    const result = await oaCallFunction('applyAttack', 'europe-west1', {
      targetUid, targetBoatId, weaponKey
    });
    // v201: the server says exactly how many tribe points this attack gave
    if (result && result.myAttackDonToday != null) {
      const td = window._tribeData;
      const meT = td && (td.members || []).find(m => m.isMe);
      if (meT) { meT.attackDonDay = result.attackDonDay; meT.attackDonToday = result.myAttackDonToday; }
      if (td && result.myDonationsTotal != null) {
        const add = result.tribeDonationCredited || 0;
        td.myDonations = result.myDonationsTotal;
        if (meT) meT.donations = result.myDonationsTotal;
        td.donation = (td.donation || 0) + add;
        if (add > 0 && typeof checkTribeLevelUp === 'function') checkTribeLevelUp();
      }
    }
    // v189: the server now uses the weapon up — show its real count
    if (result && result.weaponsLeft != null) { STATE.weapons = STATE.weapons || {}; STATE.weapons[weaponKey] = result.weaponsLeft; }
    // Same flags the server just set (tasks: atomicAttack / sendExplosionMsg).
    if (weaponKey === 'bomb_atomic') STATE.hasAttackedWithAtomic = true;
    if (weaponKey === 'missile_explosion') STATE.hasSentExplosionMsg = true;
  } catch (err) {
    console.error('applyAttack failed:', err);
    // v189: the server refused — the weapon wasn't used, so put the phone's count back
    const msg = String((err && err.message) || '');
    STATE.weapons = STATE.weapons || {};
    if (msg.indexOf('No weapon') !== -1) {
      STATE.weapons[weaponKey] = 0;
      if (typeof showSbcMessage === 'function') showSbcMessage('لا تملك هذا السلاح');
    } else if (msg.indexOf('Too fast') !== -1) {
      STATE.weapons[weaponKey] = (STATE.weapons[weaponKey] || 0) + 1;
      if (typeof showSbcMessage === 'function') showSbcMessage('انتظر قليلاً ثم حاول مرة أخرى');
    }
  }
}

function goHome() {
  if(STATE._visiting) returnToMyLake();
  showScreen('mainScreen');
}

function returnToMyLake() {
  STATE._visiting = false;
  STATE._visitBoats = null;
  STATE._visitingBotId = null;
  STATE._visitingTribeId = null;
  updateUsernamePlateText();
  updateHudProfilePic();
  refreshBgDisplay();
  refreshSignDisplay();
  renderBoats();
}

const ENEMY_LIST = [];

function openPirateShip() {
  // TODO: placeholder — feature/screen to be decided later
  showComingSoonPopup();
}
let _enemyDisplayList = [];

async function openTribe() {
  const body = document.getElementById('enemyBody');
  _badgeTribes = [];
  showFullLoadingOverlay();
  let realEntries = [];
  try { realEntries = await oaFetchEnemyLog(); }
  catch (err) { console.error('enemy log failed:', err); }
  finally { hideFullLoadingOverlay(); }
  showScreen('enemyScreen');
  const enemySeenBefore = (typeof _enemySeenGet === 'function') ? (_enemySeenGet() || 0) : 0;
  realEntries.forEach(e => { e._isNew = !!(enemySeenBefore && e.sortTs > enemySeenBefore); });
  if (typeof markEnemiesSeen === 'function') markEnemiesSeen(realEntries);
  // Bot-simulated entries (still local-only for now) get a synthetic
  // timestamp from their daysAgo field so they interleave by recency
  // with real entries instead of always sitting at the bottom.
  const fakeEntries = [].map(e => ({
    ...e,
    isReal: false,
    sortTs: Date.now() - (e.daysAgo || 0) * 86400000
  }));
  _enemyDisplayList = [...realEntries, ...fakeEntries].sort((a, b) => b.sortTs - a.sortTs);

  const rows = _enemyDisplayList.map(e => `
    <div class="fwh-fish-row" style="position:relative;" onclick="showEnemyAttack('${e.id}')">
      ${e._isNew ? oaCardStarHTML() : ''}
      <div class="fwh-fish-emoji oa-round">
        ${e.img ? `<img alt="" src="${e.img}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;">` : `<span style="color:#234A33;font-size:26px;font-weight:bold;">${DEFAULT_AVATAR_SVG}</span>`}
      </div>
      <div class="fwh-fish-info">
        <div class="fwh-fish-name">${e.name}</div>
        ${e.tribe ? tribeBadgeHTML(e.tribe) : ''}
      </div>
    </div>`).join('');

  body.innerHTML = `
    <div>
      <div class="fwh-topbar"><span class="fwh-title">العدو</span></div>
      ${_enemyDisplayList.length ? rows : '<div class="fwh-empty">🏳️ لا يوجد أعداء بعد</div>'}
      <div class="fwh-back-wrap">
        <button onclick="showScreen('mainScreen')" class="fwh-back-btn">← عودة</button>
      </div>
    </div>`;
}

function showEnemyAttack(id) {
  const e = _enemyDisplayList.find(x => x.id === id);
  if(!e) return;
  let title;
  if (e.isReal) {
    if (e.action === 'steal') {
      const amountText = e.amount > 0 ? ` (${e.amount} سمكة)` : '';
      title = e.daysAgo === 0 ? `قام بسرقة السمك منك اليوم${amountText}` : `قام بسرقة السمك منك قبل ${e.daysAgo} يوم${amountText}`;
    } else if (e.action === 'steal_attempt') {
      title = e.daysAgo === 0 ? `حاول السرقة منك اليوم` : `حاول السرقة منك قبل ${e.daysAgo} يوم`;
    } else {
      const weaponName = (WEAPON_DEFS[e.weaponKey] || {}).name || 'سلاح';
      title = e.daysAgo === 0 ? `هاجمك ب${weaponName} اليوم` : `هاجمك ب${weaponName} قبل ${e.daysAgo} يوم`;
    }
  } else if (e.action === 'steal') {
    title = e.daysAgo === 0 ? `قام بسرقة السمك منك اليوم` : `قام بسرقة السمك منك قبل ${e.daysAgo} يوم`;
  } else if (e.action === 'steal_attempt') {
    title = e.daysAgo === 0 ? `حاول السرقة منك اليوم` : `حاول السرقة منك قبل ${e.daysAgo} يوم`;
  } else {
    title = `هاجم ب${e.weapon} قبل ${e.daysAgo} يوم`;
  }
  document.getElementById('sbcTitle').textContent = title;
  const viewAction = e.isReal
    ? `document.getElementById('shipBuyConfirmOverlay').style.display='none';openIsland('${e.attackerUid}')`
    : `document.getElementById('shipBuyConfirmOverlay').style.display='none';showComingSoonPopup()`;
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="${viewAction}" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">عرض الصفحة</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">رجوع</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}
function openLeaderboard() { alert("📊 الترتيب قريباً!"); }

const ALL_FISH_KEYS_FOR_TASKS = ['sardines','shrimp','sturgeon','oyster','salmon','hamour','deepmonster','seahorse','chinesewhale','cod','sawfish','wildfish','longnose','predatoreel','seaSnake','carp','shark','squid','tuna','silver','shour','lobster','crab','japaneseSpiderCrab','piranha','flowerhorn','mosesSole','marlin','killerWhale','dolphin','abalone','seahorseRare','octopus','seaUrchin','humpbackWhale','dugong','dragonFish','mackerel','mexicanFish','arowana','krill','molamola','leapingTuna','starfish','jellyfish','flatfish','seaDevil','kingfish','giantMackerel'];

// A species counts once it has been discovered (caught at least once) — selling or
// spoiling the stock afterwards must not undo a task. Mirrors claimTaskReward on the server.
function taskHasSpecies(key) {
  return !!((STATE.discovered && STATE.discovered.has(key)) || (STATE[key] || 0) > 0);
}
function taskSpeciesCount() {
  const set = new Set(STATE.discovered ? Array.from(STATE.discovered) : []);
  ALL_FISH_KEYS_FOR_TASKS.forEach(k => { if ((STATE[k] || 0) > 0) set.add(k); });
  return set.size;
}

const TASK_LIST = [
  {
    id: 'buyShip',
    tier: 1,
    desc: 'اشتري سفينة',
    reward: { type: 'crew', key: 'sailor', amount: 1, name: 'بحار' },
    check: () => STATE.boats.length >= 2
  },
  {
    id: 'catch2types',
    tier: 1,
    desc: 'اجمع نوعين من انواع السمك',
    reward: { type: 'crew', key: 'murshid', amount: 1, name: 'مرشد سمك' },
    // Counts species DISCOVERED (unlocked) — sardines included — not the fish
    // currently in the warehouse, so selling/spoiling stock never un-completes it.
    check: () => taskSpeciesCount() >= 2
  },
  {
    id: 'greatSale',
    tier: 1,
    desc: 'احصل على صفقه رائعه من بيع السمك',
    reward: { type: 'repair', key: 'toolbox_small', amount: 1, name: 'صندوق أدوات صغير' },
    // A "great sale" is the game's own 3-star price + 3-star freshness tier
    // (the '3_3' entry in sellFish()'s TIER_MAP, message "لقد قمت بصفقه رائعه") —
    // STATE.hasGreatSale is set true there the first time that tier is hit.
    check: () => !!STATE.hasGreatSale
  },
  {
    id: 'upgradeMarket',
    tier: 1,
    desc: 'قم بترقية مستوى السفن',
    reward: { type: 'gold', key: null, amount: 2000, name: 'ذهب' },
    check: () => STATE.marketLevel > 1
  },
  {
    id: 'stealFish',
    tier: 2,
    desc: 'اسرق سمك من احد اللاعبين بنجاح',
    reward: { type: 'gold', key: null, amount: 8000, name: 'ذهب' },
    // STATE.successfulSteals is a server-tracked counter (finishSteal Cloud
    // Function), synced back in oaSyncRealEconomy — not derived from local
    // fish counts, since a "successful steal" is a distinct event from just
    // having fish.
    check: () => (STATE.successfulSteals || 0) >= 1
  },
  {
    id: 'buySailboat',
    tier: 2,
    desc: 'اشتري مركب شراعي',
    reward: { type: 'bg', key: 'roman', amount: 1, name: 'خلفية المسرح الروماني' },
    check: () => (STATE.boats || []).some(b => b.type === 'sailboat')
  },
  {
    id: 'getShrimp',
    tier: 2,
    desc: 'احصل على روبيان',
    reward: { type: 'weapon', key: 'rocket_small', amount: 1, name: 'صاروخ صغير' },
    check: () => taskHasSpecies('shrimp')
  },
  {
    id: 'topUpBalance',
    tier: 2,
    desc: 'اشحن الرصيد بأي مبلغ',
    reward: { type: 'weapon', key: 'bomb_atomic', amount: 1, name: 'قنبلة ذرية' },
    check: () => !!STATE.hasToppedUp
  },
  {
    id: 'sell20k',
    tier: 2,
    desc: 'بيع اسماك بقيمة 20,000',
    reward: { type: 'crew', key: 'lucky', amount: 1, name: 'طاقم الحظ' },
    // STATE.totalFishSold is a server-tracked cumulative counter (sellFish
    // Cloud Function), synced back in oaSyncRealEconomy.
    check: () => (STATE.totalFishSold || 0) >= 20000
  },
  {
    id: 'upgradeMarket3',
    tier: 2,
    desc: 'قم بترقية سوق السفن الى المستوى 3',
    reward: { type: 'gold', key: null, amount: 50000, name: 'ذهب' },
    check: () => STATE.marketLevel >= 3
  },
  {
    id: 'buyAmbush',
    tier: 3,
    desc: 'اشتري مركب كمين',
    reward: { type: 'crew', key: 'murshid', amount: 2, name: 'مرشد سمك' },
    check: () => (STATE.boats || []).some(b => b.type === 'ambush')
  },
  {
    id: 'getSpiderCrab',
    tier: 3,
    desc: 'احصل على العنكبوت الياباني',
    reward: { type: 'balance', key: null, amount: 5, name: 'رصيد' },
    check: () => taskHasSpecies('japaneseSpiderCrab')
  },
  {
    id: 'sell50kOnce',
    tier: 3,
    desc: 'بيع اسماك بقيمة 50,000 في صفقه واحده',
    reward: { type: 'bg', key: 'snowLake', amount: 1, name: 'خلفية ثلجية' },
    // STATE.hasBigSale50k is a server-side flag (sellFish Cloud Function) —
    // set only when a SINGLE sellFish call earns ≥50,000 in one go, unlike
    // sell20k's cumulative totalFishSold. Synced back in oaSyncRealEconomy.
    check: () => !!STATE.hasBigSale50k
  },
  {
    id: 'changeBg',
    tier: 3,
    desc: 'غيّر خلفية محيطك',
    reward: { type: 'weapon', key: 'rocket_medium', amount: 2, name: 'صاروخ متوسط' },
    check: () => !!STATE.activeBg && STATE.activeBg !== 'day'
  },
  {
    id: 'upgradeMarket4',
    tier: 3,
    desc: 'ترقية مستوى السفن الى المستوى الرابع',
    reward: { type: 'gold', key: null, amount: 1000000, name: 'ذهب' },
    check: () => STATE.marketLevel >= 4
  },
  {
    id: 'createOrJoinTribe',
    tier: 4,
    desc: 'انشئ او انضم لقبيله',
    reward: { type: 'crew', key: 'lucky', amount: 2, name: 'طاقم الحظ' },
    check: () => !!STATE.tribeId
  },
  {
    id: 'getShark',
    tier: 4,
    desc: 'احصل على سمك القرش',
    reward: { type: 'weapon', key: 'rocket_large', amount: 2, name: 'صاروخ كبير' },
    check: () => taskHasSpecies('shark')
  },
  {
    id: 'collect15types',
    tier: 4,
    desc: 'احصل على 15 نوع من انواع الأسماك',
    reward: { type: 'repair', key: 'toolbox_advanced', amount: 1, name: 'صندوق أدوات متقدم' },
    check: () => taskSpeciesCount() >= 15
  },
  {
    id: 'attackWithRocket',
    tier: 4,
    desc: 'هاجم احد اللاعبين بأي صاروخ',
    reward: { type: 'repair', key: 'toolbox_large', amount: 1, name: 'صندوق أدوات كبير' },
    // STATE.hasAttackedWithRocket is a server-side flag (applyAttack Cloud
    // Function) — set only for a real attack (server-computed damage > 0)
    // against another real player using a rocket weapon specifically
    // (rocket_small/medium/large), synced back in oaSyncRealEconomy.
    check: () => !!STATE.hasAttackedWithRocket
  },
  {
    id: 'upgradeMarket5',
    tier: 4,
    desc: 'ترقية مستوى السفن الى المستوى الخامس',
    reward: { type: 'weapon', key: 'bomb_atomic', amount: 1, name: 'قنبلة ذرية' },
    check: () => STATE.marketLevel >= 5
  },
  // ── Tier 5 ── "سفينه حربيه" = any tribe ship (hurricane / fireship / lightning)
  {
    id: 'buyWarship',
    tier: 5,
    desc: 'اشتري سفينه حربيه',
    reward: { type: 'crew', key: 'lucky', amount: 2, name: 'طاقم الحظ' },
    check: () => (STATE.boats || []).some(b => TASK_WARSHIP_TYPES.includes(b.type))
  },
  {
    id: 'collect30types',
    tier: 5,
    desc: 'احصل على 30 نوع من انواع السمك',
    reward: { type: 'weapon', key: 'missile_explosion', amount: 1, name: 'رسالة تفجير' },
    check: () => taskSpeciesCount() >= 30
  },
  {
    id: 'submarineMax',
    tier: 5,
    desc: 'قم بترقية غواصه للمستوى الاخير',
    reward: { type: 'weapon', key: 'bomb_atomic', amount: 2, name: 'قنبلة ذرية' },
    check: () => (STATE.boats || []).some(b => b.type === 'submarine' && (b.upgradeLevel || 1) >= ((BOAT_TYPES.submarine && BOAT_TYPES.submarine.maxUpgradeLevel) || 6))
  },
  {
    id: 'collectAllTypes',
    tier: 5,
    desc: 'احصل على كل انواع السمك (49)',
    reward: { type: 'weapon', key: 'missile_explosion', amount: 5, name: 'رسالة تفجير' },
    check: () => taskSpeciesCount() >= 49
  },
  {
    id: 'upgradeWarship',
    tier: 5,
    desc: 'قم بترقية سفينه حربيه',
    reward: { type: 'gold', key: null, amount: 50000000, name: 'ذهب' },
    check: () => (STATE.boats || []).some(b => TASK_WARSHIP_TYPES.includes(b.type) && (b.upgradeLevel || 1) >= 2)
  },
  {
    id: 'atomicAttack',
    tier: 5,
    desc: 'هاجم احد اللاعبين بقنبله ذريه',
    reward: { type: 'bg', key: 'roman', amount: 1, name: 'خلفية المسرح الروماني' },
    check: () => !!STATE.hasAttackedWithAtomic
  },
  {
    id: 'sendExplosionMsg',
    tier: 5,
    desc: 'ارسل رسالة تفجير لأحد اللاعبين',
    reward: { type: 'balance', key: null, amount: 3, name: 'رصيد' },
    check: () => !!STATE.hasSentExplosionMsg
  },
  {
    id: 'sell100m',
    tier: 5,
    desc: 'بيع اسماك بقيمة 100,000,000',
    reward: { type: 'crewPack', key: null, amount: 3, name: 'مجموعة الطاقم' },
    check: () => (STATE.totalFishSold || 0) >= 100000000
  }
];
const TASK_WARSHIP_TYPES = ['hurricane', 'fireship', 'lightning'];

// Final reward card, always shown on the tasks page. Unlocks only once every
// task in TASK_LIST has been claimed; claimed through claimTaskReward like a
// normal task (the server checks the same "all claimed" rule).
const TASK_GRAND = {
  id: 'allTasksGrand',
  reward: { type: 'weapon', key: 'bomb_atomic', amount: 30, name: 'قنبلة ذرية' },
  check: () => TASK_LIST.every(t => !!(STATE.claimedTasks || {})[t.id])
};
function taskGrandHTML() {
  const claimed = !!(STATE.claimedTasks || {})[TASK_GRAND.id];
  const ready = !claimed && TASK_GRAND.check();
  const state = claimed ? 'claimed' : (ready ? 'ready' : 'locked');
  const r = TASK_GRAND.reward;
  const icon = taskRewardIcon(r);
  return `<div class="tk-grand ${state}" ${ready ? `onclick="claimTask('${TASK_GRAND.id}')" role="button"` : ''}>
    <div class="tk-grand-icon">${icon ? `<img src="${icon}" alt="">` : ''}${claimed ? '<div class="tk-grand-check">✓</div>' : ''}</div>
    <div style="flex:1;min-width:0;direction:rtl;text-align:left;">
      <div class="tk-grand-tag">اكمل جميع المهمات للحصول على</div>
      <div class="tk-grand-name">${r.name} <span style="display:inline-block;direction:ltr;unicode-bidi:isolate;">×${r.amount}</span></div>
      ${claimed ? '<div class="tk-grand-sub">تم الاستلام</div>' : (ready ? '<div class="tk-grand-sub">اضغط للاستلام</div>' : '')}
    </div>
    ${state === 'locked' ? '<span style="font-size:16px;opacity:.85;">🔒</span>' : ''}
  </div>`;
}

// Task pages: only ONE tier is shown at a time. When every task in it is
// claimed, the lock card becomes a button; pressing it moves to the next tier
// (claimed tasks stay on the page with ✓ until then). The current tier is
// saved on the player's own doc (taskTier) so it follows them across devices.
function taskTiers() { return [...new Set(TASK_LIST.map(t => t.tier))].sort((a, b) => a - b); }
function taskTierAllClaimed(tier) {
  const c = STATE.claimedTasks || {};
  return TASK_LIST.filter(t => t.tier === tier).every(t => !!c[t.id]);
}
// Everything up to and including this group claimed (catches tasks added
// later to a group the player had already finished).
function taskTiersClaimedUpTo(tier) {
  const c = STATE.claimedTasks || {};
  return TASK_LIST.filter(t => t.tier <= tier).every(t => !!c[t.id]);
}
function currentTaskTier() {
  const tiers = taskTiers();
  if (STATE.taskTier && tiers.includes(STATE.taskTier)) return STATE.taskTier;
  // No saved tier yet (older accounts): start at the first tier not fully
  // claimed, and save it right away so from now on moving on needs the lock.
  let start = tiers[tiers.length - 1];
  for (const t of tiers) if (!taskTierAllClaimed(t)) { start = t; break; }
  if (STATE._serverLoaded) { STATE.taskTier = start; saveTaskTier(start); }
  return start;
}
function nextTaskTier(tier) { return taskTiers().find(t => t > tier); }
function canUnlockNextTaskTier() {
  const cur = currentTaskTier();
  return taskTiersClaimedUpTo(cur) && nextTaskTier(cur) != null;
}
async function saveTaskTier(tier) {
  try {
    const r = await oaCallFunction('saveTaskTier', '', { tier });
    if (r.state) window.applyOnlineState(r.state, 'saveTaskTier');
  } catch (e) { showSbcMessage(e.message); }
}
function unlockNextTaskTier() {
  if (!canUnlockNextTaskTier()) return;
  const nxt = nextTaskTier(currentTaskTier());
  STATE.taskTier = nxt;
  saveTaskTier(nxt);
  if (typeof updateTasksStar === 'function') updateTasksStar();
  openTasks();
}


// Resolves a reward's icon at render/claim time (not when TASK_LIST is first built) —
// several source image variables (e.g. ROCKET_SMALL_IMG, TOOLBOX_MEDIUM_IMG) are declared
// further down in this same script, so looking them up lazily here avoids capturing
// `undefined` the way baking them directly into TASK_LIST above would.
function taskRewardIcon(reward) {
  if(reward.type === 'weapon') return (WEAPON_DEFS[reward.key] || {}).img || null;
  if(reward.type === 'crew') {
    const crewImgs = { sailor: SAILOR_IMG, murshid: GUIDE_IMG, lucky: LUCKY_IMG };
    return crewImgs[reward.key] || null;
  }
  if(reward.type === 'gems') {
    const gemImgs = { topaz: GEM_TOPAZ_IMG, ruby: GEM_RUBY_IMG, emerald: GEM_EMERALD_IMG };
    return gemImgs[reward.key] || null;
  }
  if(reward.type === 'repair') return (REPAIR_DEFS[reward.key] || {}).img || null;
  if(reward.type === 'bg') return (BG_DEFS[reward.key] || {}).thumb || null;
  if(reward.type === 'gold') return TASK_COIN_IMG;
  if(reward.type === 'balance') return (typeof BALANCE_ICON_IMG !== 'undefined') ? BALANCE_ICON_IMG : null;
  return null;
}

function taskRewardIconHTML(reward) {
  if (reward.type === 'crewPack' && typeof crewPackImgHTML === 'function') return crewPackImgHTML(40);
  const icon = taskRewardIcon(reward);
  if(icon) return `<img alt="" src="${icon}" style="width:24px;height:24px;object-fit:contain;flex-shrink:0;">`;
  const fallbackEmoji = reward.type === 'balance' ? '💎' : '🪙';
  return `<div style="width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;">${fallbackEmoji}</div>`;
}

function openTasks() {
  if(!STATE.claimedTasks) STATE.claimedTasks = {};
  const body = document.getElementById('tasksBody');

  // Tasks unlock in explicit tiers (each task's own `tier` field) — batches
  // don't need to be a fixed size (e.g. 4 then 5). The next tier only
  // appears once every task in the current tier has actually been claimed,
  // not merely completed.
  const unlockedTier = currentTaskTier();
  const visibleTasks = TASK_LIST.filter(t => t.tier === unlockedTier || (t.tier < unlockedTier && !STATE.claimedTasks[t.id]));
  const hasMoreLocked = nextTaskTier(unlockedTier) != null;
  const lockReady = hasMoreLocked && taskTiersClaimedUpTo(unlockedTier);

  const enriched = visibleTasks.map(t => ({
    t,
    claimed: !!STATE.claimedTasks[t.id],
    complete: t.check()
  }));

  // Finished tasks (claimable or already claimed) float to the top; keeps each
  // group's original relative order (stable sort) so it doesn't jump around.
  const sorted = [...enriched].sort((a, b) => (a.complete ? 0 : 1) - (b.complete ? 0 : 1));

  const rows = sorted.map(({ t, claimed, complete }) => {
    const clickable = complete && !claimed;
    const cardClass = claimed ? 'claimed' : (clickable ? 'ready clickable' : '');
    const rewardAmountText = t.reward.type === 'gold' ? '' : (t.reward.amount > 1 ? ' ×' + t.reward.amount : '');
    return `
      <div class="tk-card ${cardClass}" ${clickable ? `onclick="claimTask('${t.id}')"` : ''}>
        <div class="tk-icon-frame">
          ${taskRewardIconHTML(t.reward)}
        </div>
        <div class="tk-info">
          <div class="tk-name">${t.desc}</div>
          <div class="tk-desc">المكافأة: ${t.reward.type === 'gold' ? t.reward.amount.toLocaleString('en-US') + ' ' : ''}${t.reward.name}${rewardAmountText}</div>
          ${!complete ? `<div class="tk-progress-track"><div class="tk-progress-fill"></div></div>` : ''}
        </div>
        <div class="tk-status">
          ${claimed
            ? `<div class="tk-status-check">✓</div>`
            : (clickable ? `<div class="tk-claim-btn">استلام</div>` : `<div class="tk-status-empty"></div>`)}
        </div>
      </div>`;
  }).join('');

  // Teaser: a locked "closed card" hinting more tasks unlock once the current
  // batch is finished. Hides once all are complete.
  const teaser = !hasMoreLocked ? '' : (lockReady ? `
    <div class="tk-lock-card ready" onclick="unlockNextTaskTier()" role="button">
      <div class="tk-lock-icon">🔓</div>
      <div class="tk-lock-text">اضغط لفتح المهام التالية</div>
    </div>` : `
    <div class="tk-lock-card">
      <div class="tk-lock-icon">🔒</div>
      <div class="tk-lock-text">اكمل لعرض المزيد</div>
    </div>`);

  body.innerHTML = `
    <style>
      .tk-wrap{min-height:100%;background:linear-gradient(160deg,#07261a 0%,#123d2b 55%,#04140d 100%);padding-bottom:20px;}
      .tk-topbar{background:linear-gradient(180deg,#123d2b,#07261a);padding:16px 16px 14px;text-align:center;position:relative;border-bottom:2px solid #c8920a;box-shadow:0 2px 10px rgba(0,0,0,0.4);}
      .tk-title{color:#f0c060;font-size:20px;font-weight:bold;letter-spacing:1px;font-family:'Cinzel',Georgia,serif;text-shadow:0 2px 4px rgba(0,0,0,0.6);}
      .tk-tabs{display:flex;gap:10px;justify-content:center;padding:14px 16px 6px;direction:rtl;}
      .tk-tab{flex:1;max-width:150px;text-align:center;padding:9px 0;border-radius:20px;font-size:14px;font-weight:bold;border:1px solid rgba(255,255,255,0.18);color:#cbd5e1;background:rgba(255,255,255,0.05);}
      .tk-tab.active{background:linear-gradient(180deg,#f0c060,#c8920a);color:#2a1a05;border-color:#f0c060;box-shadow:0 3px 8px rgba(200,146,10,0.5);}
      .tk-list{padding:6px 14px 4px;direction:rtl;display:flex;flex-direction:column;gap:8px;}
      .tk-card{background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);border-radius:14px;padding:8px 10px;display:flex;align-items:center;gap:10px;box-shadow:0 4px 10px rgba(0,0,0,0.3);transition:transform .12s ease;}
      .tk-card.clickable{cursor:pointer;}
      .tk-card.clickable:active{transform:scale(0.97);}
      .tk-card.claimed{background:linear-gradient(135deg,rgba(45,106,79,0.55),rgba(27,67,50,0.65));border-color:rgba(74,222,128,0.5);}
      .tk-card.ready{background:linear-gradient(135deg,rgba(240,192,96,0.18),rgba(200,146,10,0.22));border-color:#f0c060;animation:tkGlow 1.6s ease-in-out infinite;}
      @keyframes tkGlow{0%,100%{box-shadow:0 0 0 1px rgba(240,192,96,0.4),0 0 10px rgba(240,192,96,0.35);}50%{box-shadow:0 0 0 1px rgba(240,192,96,0.7),0 0 22px rgba(240,192,96,0.75);}}
      .tk-icon-frame{width:42px;height:42px;border-radius:12px;background:#07261a;border:2px solid #c8920a;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;}
      .tk-card.claimed .tk-icon-frame{border-color:#4ade80;}
      .tk-info{flex:1;text-align:right;min-width:0;}
      .tk-name{color:#fff;font-size:14px;font-weight:bold;margin-bottom:2px;}
      .tk-desc{color:#a8b4c2;font-size:11.5px;margin-bottom:5px;}
      .tk-grand{direction:ltr;margin:10px 14px 8px;border-radius:16px;padding:10px 14px;display:flex;align-items:center;gap:14px;position:relative;overflow:hidden;
        background:linear-gradient(135deg,#3b2a08 0%,#6b4a0e 50%,#3b2a08 100%);border:2px solid #f0c060;box-shadow:0 0 0 1px rgba(0,0,0,0.4),0 0 16px rgba(240,192,96,0.35),0 6px 14px rgba(0,0,0,0.45);transition:transform .15s ease;}
      .tk-grand::before{content:'';position:absolute;top:0;bottom:0;width:40%;left:-60%;background:linear-gradient(100deg,transparent,rgba(255,240,190,0.22),transparent);animation:tkShine 4.5s ease-in-out infinite;pointer-events:none;}
      @keyframes tkShine{0%{left:-60%;}55%,100%{left:130%;}}
      .tk-grand.locked{filter:saturate(0.6) brightness(0.85);}
      .tk-grand.claimed{filter:saturate(0.5);opacity:.8;}
      .tk-grand.ready{cursor:pointer;animation:tkGlow 1.6s ease-in-out infinite;}
      .tk-grand.ready:active{transform:scale(0.97);}
      .tk-grand-icon{width:58px;height:58px;flex-shrink:0;display:flex;align-items:center;justify-content:center;position:relative;}
      .tk-grand-icon img{width:58px;height:58px;object-fit:contain;filter:drop-shadow(0 3px 5px rgba(0,0,0,0.7));}
      .tk-grand-check{position:absolute;top:-4px;left:-4px;width:22px;height:22px;border-radius:50%;background:#4ade80;color:#07261a;font-size:13px;font-weight:bold;display:flex;align-items:center;justify-content:center;}
      .tk-grand-tag{color:#ffd77a;font-size:12px;font-weight:bold;}
      .tk-grand-name{color:#fff3cf;font-size:17px;font-weight:bold;text-shadow:0 1px 3px #000;}
      .tk-grand-sub{color:#e8cf95;font-size:12px;}
      @media (prefers-reduced-motion:reduce){.tk-grand::before,.tk-grand.ready{animation:none;}}
      .tk-progress-track{height:6px;border-radius:4px;background:rgba(255,255,255,0.15);overflow:hidden;}
      .tk-progress-fill{height:100%;border-radius:4px;background:linear-gradient(90deg,#3b82f6,#60a5fa);width:0%;}
      .tk-status{flex-shrink:0;display:flex;align-items:center;justify-content:center;}
      .tk-status-check{width:32px;height:32px;border-radius:50%;background:#4ade80;color:#07261a;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:bold;}
      .tk-status-empty{width:28px;height:28px;border-radius:50%;border:2px solid rgba(255,255,255,0.3);}
      .tk-claim-btn{background:linear-gradient(180deg,#ffd77a,#c8920a);color:#2a1a05;font-size:12px;font-weight:bold;padding:8px 14px;border-radius:20px;box-shadow:0 3px 6px rgba(0,0,0,0.4);white-space:nowrap;}
      .tk-lock-card{position:relative;background:rgba(255,255,255,0.04);border:1px dashed rgba(240,192,96,0.4);border-radius:16px;padding:16px;text-align:center;margin:2px 14px 0;box-shadow:0 0 14px rgba(240,192,96,0.15);animation:tkGlow 2.2s ease-in-out infinite;}
      .tk-lock-card.ready{cursor:pointer;border-style:solid;border-color:#f0c060;background:linear-gradient(135deg,rgba(240,192,96,0.2),rgba(200,146,10,0.25));}
      .tk-lock-card.ready:active{transform:scale(0.97);}
      .tk-lock-card.ready .tk-lock-text{color:#f0c060;font-weight:bold;}
      .tk-lock-icon{font-size:20px;color:#f0c060;margin-bottom:4px;}
      .tk-lock-text{color:#cbd5e1;font-size:13px;}
      .tk-back-wrap{padding:18px 16px 4px;}
      .tk-back-btn{width:100%;padding:14px;border-radius:14px;border:1px solid #f0c060;background:linear-gradient(180deg,#123d2b,#07261a);color:#f0c060;font-size:15px;font-weight:bold;cursor:pointer;box-shadow:0 3px 8px rgba(0,0,0,0.4);transition:transform .12s ease;}
      .tk-back-btn:active{transform:scale(0.97);}
    </style>
    <div class="tk-wrap">
      <div class="tk-topbar"><div class="tk-title">المهام</div></div>
      <div class="tk-tabs">
        <div class="tk-tab active">المهام</div>
      </div>
      ${taskGrandHTML()}
      <div class="tk-list">
        ${rows}
      </div>
      ${teaser}
      <div class="tk-back-wrap">
        <button class="tk-back-btn" onclick="showScreen('mainScreen')">← عودة</button>
      </div>
    </div>`;
  showScreen('tasksScreen');
}

async function claimTask(id) {
  const t = TASK_LIST.find(x => x.id === id) || (id === TASK_GRAND.id ? TASK_GRAND : null);
  if(!t) return;
  if(!STATE.claimedTasks) STATE.claimedTasks = {};
  if(STATE.claimedTasks[id] || !t.check()) return;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    // Server validates this task hasn't been claimed before and credits any
    // gold reward to the real economy.coins — prevents replay-claiming the
    // same task over and over for infinite gold.
    const result = await oaCallFunction('claimTaskReward', 'europe-west1', { taskId: id });
    hideFullLoadingOverlay();
    if (result.state) {
      window.applyOnlineState(result.state, 'claimTaskReward');
      showSbcMessage('✅ لقد حصلت على ' + (t.reward.amount > 1 ? t.reward.amount + ' ' : '') + t.reward.name);
      openTasks();
      return;
    }
    STATE.claimedTasks[id] = true;
    const r = t.reward;
    if(r.type === 'gold') {
      STATE.coins = result.newCoins;
      STATE.totalEarned = (STATE.totalEarned || 0) + (r.amount || 0);
      updateCoinHud();
    } else if(r.type === 'gems') {
      STATE.gems = STATE.gems || { topaz: 0, ruby: 0, emerald: 0 };
      STATE.gems[r.key] = (STATE.gems[r.key] || 0) + r.amount;
    } else if(r.type === 'weapon') {
      STATE.weapons = STATE.weapons || {};
      STATE.weapons[r.key] = (STATE.weapons[r.key] || 0) + r.amount;
    } else if(r.type === 'crew') {
      STATE.crew[r.key] = (STATE.crew[r.key] || 0) + r.amount;
    } else if(r.type === 'repair') {
      STATE.repairItems = STATE.repairItems || {};
      STATE.repairItems[r.key] = (STATE.repairItems[r.key] || 0) + r.amount;
    } else if(r.type === 'bg') {
      STATE.bgInventory = STATE.bgInventory || {};
      STATE.bgInventory[r.key] = (STATE.bgInventory[r.key] || 0) + r.amount;
    } else if(r.type === 'balance') {
      STATE.balance = (STATE.balance || 0) + r.amount;
    } else if(r.type === 'crewPack') {
      ['sailor', 'murshid', 'lucky'].forEach(k => { STATE.crew[k] = (STATE.crew[k] || 0) + r.amount; });
    }
    const amountText = r.type === 'gold' ? r.amount.toLocaleString('en-US') + ' ' : (r.amount > 1 ? r.amount + ' ' : '');
    document.getElementById('sbcTitle').textContent = '✅ لقد حصلت على ' + amountText + r.name;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openTasks()" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('Task claim failed:', err);
    const msg = (err && /already/i.test(err.message)) ? 'تم استلام هذه المهمة من قبل' : 'تعذر استلام المكافأة ❌';
    document.getElementById('sbcTitle').textContent = msg;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openTasks()" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
}
// Entering the tribe menu does several network reads (own economy, tribe
// doc, invites) — keep the spinner up until the right screen is ready.
async function openQabila() {
  showFullLoadingOverlay();
  try { await _openQabilaInner(); }
  catch (err) { console.error('openQabila failed:', err); }
  finally { hideFullLoadingOverlay(); }
}
async function _openQabilaInner() {
  // Refresh tribeId from the server first — if another device (the
  // leader's) just accepted this player into a tribe, THIS device's
  // local STATE.tribeId is still stale/null until it re-reads its own
  // user doc. Without this, the tribe icon would keep showing the
  // create/join screen even though the player is already a real member.
  if (typeof oaSyncRealEconomy === 'function') await oaSyncRealEconomy();
  if (typeof window.oaFetchTribe === 'function') await window.oaFetchTribe();
  if (window._tribeData) {
    showScreen('tribeDataScreen');
    openTribeTab('info');
    return;
  }
  const invites = (typeof window.oaFetchTribeInvites === 'function') ? await window.oaFetchTribeInvites() : [];
  window._tribeInvites = invites;
  const body = document.getElementById('qabilaBody');
  body.innerHTML = `
    <div style="padding:40px 24px 20px 24px;text-align:center;">
      <div style="color:#f0c060;font-size:17px;line-height:1.7;margin-bottom:36px;">
        لم تنضم إلى أي قبيلة بعد!<br>
        كن قائداً، اجمع أصدقاءك، لتغزو العالم.
      </div>
      <button onclick="createTribe()" style="width:100%;max-width:340px;padding:18px;margin-bottom:20px;border:2px solid #2fa8e0;border-radius:8px;background:linear-gradient(180deg,#b8e030,#8ec020);color:#fff;font-size:20px;font-weight:bold;text-shadow:1px 1px 2px #000;cursor:pointer;">إنشاء قبيلة</button>
      <br>
      <button onclick="joinTribe()" style="width:100%;max-width:340px;padding:18px;margin-bottom:28px;border:none;border-radius:8px;background:linear-gradient(180deg,#ffc850,#ff9a1f);color:#fff;font-size:20px;font-weight:bold;text-shadow:1px 1px 2px #000;cursor:pointer;">الانضمام إلى قبيلة</button>
      <div ${invites.length ? `onclick="openTribeInvitesList()"` : ''} style="color:#2ecc71;font-size:15px;${invites.length ? 'cursor:pointer;text-decoration:underline;' : ''}">لديك ${invites.length} رسائل دعوة.</div>
    </div>
    <div class="qb-back-wrap">
      <button onclick="showScreen('mainScreen')" class="qb-back-btn">← عودة</button>
    </div>`;
  showScreen('qabilaScreen');
}

// Real list of pending tribe invites, with قبول/رفض actions. Renders
// into the same qabilaBody/qabilaScreen — reachable only when the
// player has no tribe (openQabila's early-return above skips this
// screen entirely once STATE.tribeId is set).
function openTribeInvitesList() {
  const invites = window._tribeInvites || [];
  const body = document.getElementById('qabilaBody');
  const rows = invites.map(inv => `
    <div style="display:flex;flex-direction:row-reverse;align-items:center;gap:12px;padding:16px;border-bottom:2px solid #7a2020;">
      <div style="width:48px;height:48px;border:2px solid #c8920a;border-radius:8px;background:#1a1005;display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;">${tribeLogoIconHTML(inv.tribeLogo)}</div>
      <div style="text-align:right;flex:1;">
        <div style="color:#fff;font-size:17px;font-weight:bold;">${inv.tribeName}</div>
        <div style="color:#f0c060;font-size:13px;margin-top:4px;">من: ${inv.leaderName}</div>
      </div>
      <div style="display:flex;gap:8px;flex-shrink:0;">
        <button onclick="respondTribeInvite('${inv.tribeId}', true)" style="padding:8px 14px;border:none;border-radius:6px;background:linear-gradient(180deg,#b8e030,#8ec020);color:#fff;font-weight:bold;font-size:13px;cursor:pointer;">قبول</button>
        <button onclick="respondTribeInvite('${inv.tribeId}', false)" style="padding:8px 14px;border:1px solid #c0392b;border-radius:6px;background:transparent;color:#e05a4a;font-weight:bold;font-size:13px;cursor:pointer;">رفض</button>
      </div>
    </div>`).join('') || `<div style="padding:60px 20px;text-align:center;color:#f0c060;font-size:15px;">لا توجد دعوات حالياً</div>`;
  body.innerHTML = rows + `
    <div class="qb-back-wrap">
      <button onclick="openQabila()" class="qb-back-btn">← عودة</button>
    </div>`;
  showScreen('qabilaScreen');
}

// Accept/decline a pending tribe invite. On accept, sets STATE.tribeId
// locally right away so the immediately-following openQabila() call
// takes the "I have a tribe" branch and shows the real tribe screen
// (the Cloud Function already set it server-side — this just keeps the
// client in sync without a second round trip).
async function respondTribeInvite(tribeId, accept) {
  try {
    if (accept) {
      await oaAcceptTribeInvite(tribeId);
      STATE.tribeId = tribeId;
      showSbcMessage('تم الانضمام إلى القبيلة ✅');
      await openQabila();
      return;
    }
    await oaDeclineTribeInvite(tribeId);
    showSbcMessage('تم رفض الدعوة');
  } catch (err) {
    console.error('respondTribeInvite failed:', err);
    showSbcMessage(err.message || 'حدث خطأ ❌');
  }
  window._tribeInvites = await oaFetchTribeInvites();
  openTribeInvitesList();
}

const TRIBE_CREATE_COST = 1000000;
const TRIBE_CREATE_MARKET_LEVEL = 3; // v144: was 4
function getTribeMemberCap(level) { return 5 + level; } // level 1 -> 6, +1 per level up

// Shared tribe contribution milestones — keyed by the level you're currently AT,
// value = total (never-resetting) donation points needed to advance to the next level.
// Only 1->2 and 2->3 are defined so far; add more tiers here as they're designed.
const TRIBE_LEVEL_GOALS = { 1: 10000, 2: 100000, 3: 300000, 4: 700000, 5: 1500000, 6: 3000000, 7: 5000000, 8: 8000000, 9: 12000000 };
window.TRIBE_LEVEL_GOALS = TRIBE_LEVEL_GOALS;
function getTribeLevelGoal(level) {
  return TRIBE_LEVEL_GOALS[level] || null;
}
// Call this after ANY change to window._tribeData.donation. Donation points
// never reset on level-up (level 2's goal is a TOTAL of 100,000, not +90,000
// on top of the 10,000 already banked) — so this just compares the running
// total against the current level's goal and bumps the level number when
// reached, with no other side effect (no popup, no reward) per explicit
// instruction. Loops in case a single donation jump clears more than one
// threshold at once.
function checkTribeLevelUp() {
  const td = window._tribeData;
  if (!td) return;
  let goal = getTribeLevelGoal(td.level || 1);
  while (goal != null && (td.donation || 0) >= goal) {
    td.level = (td.level || 1) + 1;
    td.membersMax = getTribeMemberCap(td.level);
    const nextGoal = getTribeLevelGoal(td.level);
    // update the displayed goal every time we advance — if there's no tier
    // defined past this level yet, freeze the display at the last real
    // threshold instead of losing it
    td.donationGoal = nextGoal != null ? nextGoal : goal;
    goal = nextGoal;
  }
}

// v143: logo8 (white wolf) and logo11 (old pirate hat + swords) removed; 7 new
// logos (logo14–logo20) added; every purchasable logo costs 10 balance (the
// server price table in purchaseItem must match). Order = order in the store.
// v146: open logos are re-centred on their visual weight and carry a light
// sticker outline, so dark art (black dragon, knight, panther) reads on any frame.
// `open: true` = art on a transparent background (drawn with padding on the
// picker's dark tile); older logos carry their own black rounded box.
// Tribe logo catalog. `img` left blank for now (placeholder box shown with
// `label` instead) — fill in with real art URLs/base64 later, one at a time.
// `locked` items show a red lock badge + purchase button in the picker;
// purchasing isn't wired to real payments yet, so for now its click does the
// same thing as تعيين (selectTribeLogo) — buyTribeLogo() is kept below,
// unused, ready to swap back in once real IAP exists.
const TRIBE_LOGO_ITEMS = [
  { key: 'logo2', label: '2', name: 'شعار 2', locked: false, img: 'https://oceanage2-b0350.web.app/assets/954ff360b767f21c.webp' },
  { key: 'logo3', label: '3', name: 'شعار 3', locked: false, img: 'https://oceanage2-b0350.web.app/assets/f98be456bdc5569f.webp' },
  { key: 'logo24', label: '24', open: true, name: 'العنقاء', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/cf925d7458952304.webp' },
  { key: 'logo21', label: '21', open: true, name: 'التنين الأسود', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/e50044e266b27764.webp' },
  { key: 'logo22', label: '22', open: true, name: 'الفارس', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/75b5c81fb11168d4.webp' },
  { key: 'logo23', label: '23', open: true, name: 'الساموراي', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/21508ff38d75f31a.webp' },
  { key: 'logo17', label: '17', open: true, name: 'درع السعودية', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/297c2d840761b0df.webp' },
  { key: 'logo14', label: '14', open: true, name: 'المحارب', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/100c9da6df42e274.webp' },
  { key: 'logo19', label: '19', open: true, name: 'التنين', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/e356ea08ef5dcc97.webp' },
  { key: 'logo15', label: '15', open: true, name: 'الفهد الأسود', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/b5a3954758822d3e.webp' },
  { key: 'logo18', label: '18', open: true, name: 'سفينة القراصنة', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/43b29a6c3147876c.webp' },
  { key: 'logo16', label: '16', open: true, name: 'القرصان', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/cec2dfe732e05086.webp' },
  { key: 'logo20', label: '20', open: true, name: 'الجمجمة', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/d097805e309e3c98.webp' },
  { key: 'logo1', label: '1', name: 'شعار 1', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/45b0870deff0b284.webp' },
  { key: 'logo4', label: '4', name: 'شعار 4', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/56ce9a64db748981.webp' },
  { key: 'logo5', label: '5', name: 'شعار 5', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/8b67e3ee9cbd4016.webp' },
  { key: 'logo6', label: '6', name: 'شعار 6', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/4e2726f053e971df.webp' },
  { key: 'logo7', label: '7', name: 'شعار 7', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/a29ffb539b29656b.webp' },
  { key: 'logo9', label: '9', name: 'شعار 9', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/9bc0aecd4dfbfe98.webp' },
  { key: 'logo10', label: '10', name: 'شعار 10', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/9da07cfc41c65295.webp' },
  { key: 'logo12', label: '12', name: 'شعار 12', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/94d90304ee2c5500.webp' },
  { key: 'logo13', label: '13', name: 'شعار 13', locked: true, price: 10, img: 'https://oceanage2-b0350.web.app/assets/69deb1f4949c2424.webp' }
];
// Tribes still carrying a removed logo show the default logo instead.
const REMOVED_TRIBE_LOGOS = ['logo8', 'logo11'];
function getTribeLogoItem(key) {
  if (REMOVED_TRIBE_LOGOS.includes(key)) key = getDefaultTribeLogoKey();
  return TRIBE_LOGO_ITEMS.find(i => i.key === key) || null;
}
function getDefaultTribeLogoKey() {
  return (TRIBE_LOGO_ITEMS.find(i => !i.locked) || TRIBE_LOGO_ITEMS[0]).key;
}
function isTribeLogoOwned(item) {
  return !item.locked || !!(STATE.ownedTribeLogos && STATE.ownedTribeLogos[item.key]);
}
// Free/owned items first, then still-locked purchasable items — preserves
// each group's original relative order (stable sort).
function getSortedTribeLogoItems() {
  return TRIBE_LOGO_ITEMS
    .map((item, i) => ({ item, i, owned: isTribeLogoOwned(item) }))
    .sort((a, b) => (a.owned === b.owned) ? (a.i - b.i) : (a.owned ? -1 : 1))
    .map(x => x.item);
}
// Renders a tribe's logo inside whatever fixed-size box wraps this call
// (font-size on the wrapper sizes the placeholder digit). Falls back to
// printing the raw value directly for any raw-emoji data that isn't part
// of the TRIBE_LOGO_ITEMS catalog.
function tribeLogoIconHTML(logo) {
  const item = getTribeLogoItem(logo);
  if (!item) return logo || '';
  if (item.img && item.open) return `<div class="tlogo-open"><img src="${item.img}" alt=""></div>`;
  return item.img
    ? `<img alt="" src="${item.img}" style="width:100%;height:100%;object-fit:cover;border-radius:4px;">`
    : `<span style="color:#c8920a;font-weight:bold;">${item.label}</span>`;
}
// Used only for the plain white preview box on the create-tribe screen —
// stays blank until real art is set on the item (no placeholder digit there,
// per explicit request), unlike tribeLogoIconHTML's other call sites.
function tribeLogoPreviewBoxContent(logo) {
  // v144: nothing chosen yet → show the default logo instead of an empty box
  const item = getTribeLogoItem(logo || getDefaultTribeLogoKey());
  if (!item || !item.img) return '';
  return item.open
    ? `<div class="tlogo-open"><img src="${item.img}" alt=""></div>`
    : `<img alt="" src="${item.img}" style="width:100%;height:100%;object-fit:cover;">`;
}
// v143 — redesigned logo picker (tlp- classes): current logo on top, then
// "شعاراتك" (free/owned) and "متجر الشعارات" (locked, 10 balance each).
function currentPickerLogoKey() {
  const k = window._logoPickerContext === 'tribeInfo'
    ? (window._tribeData && window._tribeData.logo)
    : window._selectedTribeLogo;
  const item = getTribeLogoItem(k || getDefaultTribeLogoKey());
  return item ? item.key : getDefaultTribeLogoKey();
}
function fmtTlpBalance(v) {
  v = Number(v) || 0;
  return (Math.round(v * 100) / 100).toString();
}
function openTribeLogoPicker(context) {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  window._logoPickerContext = context || window._logoPickerContext || 'create';
  window._tribeName = document.getElementById('tribeNameInput')?.value || window._tribeName || '';
  const body = document.getElementById('tribeLogoPickerBody');
  const cur = currentPickerLogoKey();
  const curItem = getTribeLogoItem(cur);
  const owned = TRIBE_LOGO_ITEMS.filter(isTribeLogoOwned);
  const store = TRIBE_LOGO_ITEMS.filter(i => !isTribeLogoOwned(i));
  body.innerHTML = `
    <div class="tlp-head">
      <div class="tlp-title">شعار القبيلة</div>
      <div class="tlp-close" onclick="closeTribeLogoPicker()">✕</div>
    </div>
    <div class="tlp-current">
      <div class="tlp-cur-frame${curItem && !curItem.open ? ' tlp-boxed' : ''}">${curItem && curItem.img ? `<img src="${curItem.img}" alt="">` : ''}</div>
      <div class="tlp-cur-text">
        <div class="tlp-cur-label">الشعار الحالي</div>
        <div class="tlp-balance"><img src="${BALANCE_ICON_IMG}" alt=""><span>${fmtTlpBalance(STATE.balance)}</span></div>
      </div>
    </div>
    <div class="tlp-scroll">
      <div class="tlp-section"><span>شعاراتك</span><em>${owned.length}</em></div>
      <div class="tlp-grid">${owned.map(i => renderTribeLogoCard(i, cur)).join('')}</div>
      ${store.length ? `
      <div class="tlp-section tlp-section-store"><span>متجر الشعارات</span><em>${store.length}</em></div>
      <div class="tlp-grid">${store.map(i => renderTribeLogoCard(i, cur)).join('')}</div>` : ''}
    </div>`;
  document.getElementById('tribeLogoPickerOverlay').style.display = 'flex';
}
function closeTribeLogoPicker() {
  document.getElementById('tribeLogoPickerOverlay').style.display = 'none';
}
function renderTribeLogoCard(item, cur) {
  const owned = isTribeLogoOwned(item);
  const isCur = owned && item.key === (cur || currentPickerLogoKey());
  const art = item.img
    ? `<img src="${item.img}" alt="">`
    : `<div class="tlp-ph">${item.label}</div>`;
  if (!owned) {
    return `
    <div class="tlp-card tlp-locked" onclick="confirmBuyTribeLogo('${item.key}')">
      <div class="tlp-tile${item.open ? '' : ' tlp-boxed'}">${art}<div class="tlp-lock">🔒</div></div>
      <div class="tlp-btn tlp-buy"><img src="${BALANCE_ICON_IMG}" alt="">${item.price}</div>
    </div>`;
  }
  if (isCur) {
    return `
    <div class="tlp-card tlp-cur">
      <div class="tlp-tile${item.open ? '' : ' tlp-boxed'}">${art}<div class="tlp-check">✓</div></div>
      <div class="tlp-btn tlp-inuse">مستخدم</div>
    </div>`;
  }
  return `
    <div class="tlp-card" onclick="selectTribeLogo('${item.key}')">
      <div class="tlp-tile${item.open ? '' : ' tlp-boxed'}">${art}</div>
      <div class="tlp-btn tlp-set">تعيين</div>
    </div>`;
}
function confirmBuyTribeLogo(key) {
  const item = getTribeLogoItem(key);
  if (!item) return;
  if ((STATE.balance || 0) < item.price) { showInsufficientBalancePopup(); return; }
  showBuyConfirm(`doBuyTribeLogo('${item.key}')`, 'closeBalanceConfirmOverlay()');
  document.getElementById('shipBuyConfirmOverlay').style.zIndex = 970;
}
async function doBuyTribeLogo(key) {
  const item = getTribeLogoItem(key);
  if (!item) return;
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('purchaseItem', 'europe-west1', { itemType: 'tribeLogo', itemKey: key, qty: 1 });
    if (!STATE.ownedTribeLogos) STATE.ownedTribeLogos = {};
    STATE.ownedTribeLogos[key] = true;
    STATE.balance = result.newBalance;
    updateCoinHud();
    hideFullLoadingOverlay();
    closeBalanceConfirmOverlay();
    openTribeLogoPicker(window._logoPickerContext);
    showTribeLogoMessage('تم الشراء');
  } catch (err) {
    console.error('Tribe logo purchase failed:', err);
    hideFullLoadingOverlay();
    showTribeLogoMessage('تعذر إتمام عملية الشراء ❌');
  }
}
// Messages from the logo picker must sit ABOVE it (picker is z-index 950;
// the shared popup's default 900 put them underneath).
function showTribeLogoMessage(text) {
  showSbcMessage(text);
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  overlay.style.zIndex = 970;
  const btn = overlay.querySelector('#sbcBtns [onclick]');
  if (btn) btn.setAttribute('onclick', 'closeBalanceConfirmOverlay()');
}
function createTribe() {
  if (STATE.marketLevel < TRIBE_CREATE_MARKET_LEVEL) {
    document.getElementById('sbcTitle').textContent = `يجب ترقية سوق السفن إلى المستوى ${TRIBE_CREATE_MARKET_LEVEL} أولاً`;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
    return;
  }
  window._selectedTribeLogo = window._selectedTribeLogo || getDefaultTribeLogoKey();
  const body = document.getElementById('createTribeBody');
  body.innerHTML = buildCreateTribeHTML();
  showScreen('createTribeScreen');
}

function buildCreateTribeHTML() {
  return `
    <div style="padding:36px 24px 20px 24px;text-align:center;">
      <div style="color:#f0c060;font-size:16px;margin-bottom:10px;text-align:right;">اسم القبيلة</div>
      <input id="tribeNameInput" type="text" maxlength="20" value="${window._tribeName||''}" style="width:100%;max-width:340px;padding:14px;border:2px solid #ccc;border-radius:8px;font-size:18px;text-align:center;margin-bottom:28px;" placeholder="اكتب اسم القبيلة">

      <div style="max-width:340px;margin:0 auto 32px auto;">
        <div style="color:#f0c060;font-size:16px;text-align:right;margin-bottom:14px;">شعار القبيلة</div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:12px;">
          <div style="width:56px;height:56px;border-radius:12px;background:#1a1005;border:3px solid #c8920a;overflow:hidden;display:flex;align-items:center;justify-content:center;">${tribeLogoPreviewBoxContent(window._selectedTribeLogo)}</div>
          <button onclick="openTribeLogoPicker('create')" style="padding:9px 20px;border:none;border-radius:8px;background:#2fa8e0;color:#fff;font-size:14px;font-weight:bold;cursor:pointer;">تغيير</button>
        </div>
      </div>

      <div style="max-width:340px;margin:0 auto 14px;padding:12px;border:1px solid #c8920a;border-radius:8px;background:rgba(0,0,0,.35);color:#fff;font-size:15px;line-height:1.8;">
        المطلوب: <b style="color:#ffd34d">${TRIBE_CREATE_COST.toLocaleString('en-US')} ذهب</b><br>
        رصيدك: <b style="color:${(STATE.coins||0)>=TRIBE_CREATE_COST?'#7dff7d':'#ff7d7d'}">${Math.floor(STATE.coins||0).toLocaleString('en-US')} ذهب</b>
      </div>
      <button onclick="confirmCreateTribe()" style="width:100%;max-width:340px;padding:18px;border:2px solid #2fa8e0;border-radius:8px;background:linear-gradient(180deg,#b8e030,#8ec020);color:#fff;font-size:20px;font-weight:bold;text-shadow:1px 1px 2px #000;cursor:pointer;">إنشاء</button>
    </div>
    <div style="padding:16px;text-align:center;">
      <button onclick="openQabila()" style="width:100%;padding:14px;border:1px solid #ccc;border-radius:8px;background:#eee;color:#333;font-size:15px;cursor:pointer;">← عودة</button>
    </div>`;
}

function selectTribeLogo(key) {
  document.getElementById('tribeLogoPickerOverlay').style.display = 'none';
  if (window._logoPickerContext === 'tribeInfo') {
    if (window._tribeData) {
      window._tribeData.logo = key; // instant local feedback
      if (window._tribeData.id && typeof oaSaveTribeLogo === 'function') {
        oaSaveTribeLogo(window._tribeData.id, key).catch(err => console.error('oaSaveTribeLogo failed:', err));
      }
    }
    openTribeTab('info');
    return;
  }
  window._selectedTribeLogo = key;
  window._tribeName = document.getElementById('tribeNameInput')?.value || window._tribeName || '';
  document.getElementById('createTribeBody').innerHTML = buildCreateTribeHTML();
}

async function confirmCreateTribe() {
  const name = document.getElementById('tribeNameInput')?.value.trim();
  if (!name) { showSbcMessage('اكتب اسم القبيلة أولاً'); return; }
  if ((STATE.coins || 0) < TRIBE_CREATE_COST) { showSbcMessage(`رصيد غير كافٍ — تحتاج ${TRIBE_CREATE_COST.toLocaleString('en-US')} ذهب، ولديك ${Math.floor(STATE.coins || 0).toLocaleString('en-US')}`); return; }
  const logo = window._selectedTribeLogo || getDefaultTribeLogoKey();
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('createTribe', 'europe-west1', { name, logo });
    STATE.coins = result.newBalance;
    updateCoinHud();
    STATE.tribeId = result.tribeId;
    await oaFetchTribe();
    hideFullLoadingOverlay();
    showSbcMessage('تم إنشاء القبيلة بنجاح ✅');
    openTribeTab('info');
  } catch (err) {
    console.error('createTribe failed:', err);
    hideFullLoadingOverlay();
    const m = String(err && err.message || '');
    showSbcMessage(/Insufficient/i.test(m) ? 'رصيد الذهب غير كافٍ لإنشاء قبيلة' : /Already in tribe/i.test(m) ? 'أنت عضو في قبيلة بالفعل' : /Invalid tribe name/i.test(m) ? 'اسم القبيلة غير صالح' : (m || 'تعذر إنشاء القبيلة ❌'));
  }
}

// v148: real position of my tribe in the tribe ranking (was always "1").
function myTribeRankText() {
  const td = window._tribeData;
  if (!td) return '-';
  if (!REAL_TRIBE_LEADERBOARD) return '…';
  const i = getRankedTribesList().findIndex(t => t.mine);
  if (i < 0) return '-';
  // the ranking only holds the top 50 tribes; mine is added even if outside it
  return (i >= 50 && REAL_TRIBE_LEADERBOARD.length >= 50) ? '50+' : String(i + 1);
}
function refreshMyTribeRank() {
  refreshRealTribeLeaderboard().then(() => {
    const el = document.getElementById('myTribeRankVal');
    if (el) el.textContent = myTribeRankText();
  }).catch(() => {});
}
function openTribeTab(tab) {
  window._tribeCurrentTab = tab;
  const tabs = ['info','members','message','private'];
  tabs.forEach(t => {
    const el = document.getElementById('tribeTab_' + t);
    if(el) el.classList.toggle('active', t === tab);
  });
  if (tab !== 'message') stopTribeChatPolling();
  const body = document.getElementById('tribeDataBody');
  body.style.display = (tab === 'info') ? 'flex' : '';
  body.style.flexDirection = (tab === 'info') ? 'column' : '';
  if(tab === 'info') {
    setTimeout(refreshMyTribeRank, 0);
    const td = window._tribeData || {};
    const pct = Math.min(100, Math.round(((td.donation||0)/(td.donationGoal||1))*100));
    const leader = (td.members || []).find(m => m.isSheikh);
    const leaderHtml = !leader ? '' : (leader.uid
      ? `<span onclick="openIsland('${leader.uid}')" style="color:#4fa8ff;cursor:pointer;text-decoration:underline;">${oaEsc(leader.name)}</span>`
      : `<span style="color:#4fa8ff;">${oaEsc(leader.name)}</span>`);
    body.innerHTML = `
      <div style="flex:1;display:flex;flex-direction:column;min-height:0;">
        <div style="padding:6px 20px 0;text-align:right;flex:1;display:flex;flex-direction:column;justify-content:space-evenly;min-height:0;">
          <div style="color:#f0c060;font-size:18px;margin-bottom:0;">الإسم: ${oaEsc(td.name || '')}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0;">
            ${(td.isLeader || td.isModerator) ? `<span id="tribeJoinRequestsBtn" onclick="openJoinRequests()" style="position:relative;display:inline-block;padding:4px 12px;background:#2f8fe0;color:#fff;font-size:12px;font-weight:bold;border-radius:6px;cursor:pointer;">دعوات الانضمام${window._tribeJoinRequests?.length ? oaCardStarHTML() : ''}</span>` : '<span></span>'}
            <div style="display:flex;align-items:center;gap:10px;">
              <span onclick="openTribeLogoPicker('tribeInfo')" style="color:#4fa8ff;font-size:13px;cursor:pointer;text-decoration:underline;">تغيير</span>
              <div style="width:76px;height:76px;flex-shrink:0;border:2px solid #f0b43a;border-radius:14px;background:#1a1005;overflow:hidden;box-shadow:0 0 12px rgba(240,180,58,.45);display:flex;align-items:center;justify-content:center;font-size:34px;">${tribeLogoIconHTML(td.logo)}</div>
              <span style="color:#f0c060;font-size:18px;">الرمز:</span>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:18px;margin-bottom:0;">
            <span style="color:#f0c060;font-size:15px;">الأعضاء: ${td.membersCount||1}/${td.membersMax||1}</span>
            <span style="color:#f0c060;font-size:15px;">الترتيب: <span id="myTribeRankVal">${myTribeRankText()}</span></span>
            <span style="color:#f0c060;font-size:15px;">المستوى: ${td.level||1}</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:0;">
            <span onclick="openDonatePage()" style="display:inline-block;padding:5px 16px;background:#2f8fe0;color:#fff;font-size:14px;font-weight:bold;border-radius:6px;cursor:pointer;flex-shrink:0;">تبرع</span>
            <div style="display:flex;align-items:center;gap:10px;">
              <div style="width:90px;height:14px;background:#000;border:1px solid #c8920a;border-radius:4px;overflow:hidden;flex-shrink:0;">
                <div style="width:${pct}%;height:100%;background:linear-gradient(180deg,#6ec6ff,#2f8fe0);"></div>
              </div>
              <span style="color:#f0c060;font-size:18px;">التبرع: ${td.donation||0}/${td.donationGoal||1}</span>
            </div>
          </div>
          <div style="color:#f0c060;font-size:18px;margin-bottom:0;">شيخ القبيلة: ${leaderHtml}</div>
          <div style="color:#f0c060;font-size:18px;margin-bottom:0;">تصريح القبيلة:</div>
        </div>
        <div ${td.isLeader ? `onclick="startEditTribeStatement()"` : ''} style="display:block;width:100%;box-sizing:border-box;flex:0 0 auto;height:200px;overflow-y:auto;padding:10px 20px;border:2px solid #c8920a;border-left:none;border-right:none;background:#1a1005;color:#f0c060;font-size:16px;text-align:right;white-space:pre-wrap;word-break:break-word;${td.isLeader ? 'cursor:pointer;' : ''}">${td.statement ? oaEsc(td.statement) : (td.isLeader ? '<span style="color:#8a7050;">اضغط هنا لكتابة تصريح القبيلة</span>' : '')}</div>
        <div style="flex-shrink:0;">
          <img alt="" src="${TRIBE_STATEMENT_DIVIDER_IMG}" style="display:block;width:100%;height:auto;margin-top:-16px;">
          <img alt="" src="${TRIBE_STATEMENT_DIVIDER_IMG_2}" style="display:block;width:100%;height:auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 20px 0;">
            <button onclick="leaveTribe()" style="padding:4px 10px;border:1px solid #c0392b;border-radius:5px;background:transparent;color:#e05a4a;font-size:11px;font-weight:bold;cursor:pointer;">مغادرة من القبيلة</button>
            <div style="color:#f0c060;font-size:18px;">تبرعاتي: <span style="color:#4fa8ff;">${td.myDonations || 0}</span></div>
          </div>
          <div class="tdb-back-wrap" style="padding:8px 16px 10px;">
            <button onclick="showScreen('mainScreen')" class="tdb-back-btn" style="padding:10px;">← عودة</button>
          </div>
        </div>
      </div>`;
  } else if (tab === 'members') {
    const td = window._tribeData || {};
    const members = td.members || [];
    body.innerHTML = members.map(m => `
      <div onclick="openMemberActionMenu('${m.uid}', ${!!m.isMe})" style="display:flex;flex-direction:row-reverse;align-items:center;gap:12px;padding:16px;border-bottom:2px solid #7a2020;cursor:pointer;">
        <span style="color:#ccc;font-size:22px;flex-shrink:0;">&#10095;</span>
        <img alt="" src="${TRIBE_MEDAL_IMG}" style="width:40px;height:auto;flex-shrink:0;">
        <div style="text-align:right;flex:1;">
          <div style="color:#fff;font-size:17px;font-weight:bold;">${oaEsc(m.name)}</div>
          <div style="color:#f0c060;font-size:15px;margin-top:4px;">${m.donations || 0}</div>
        </div>
        ${m.isSheikh ? `<img alt="" src="${TRIBE_CROWN_IMG}" style="width:32px;height:auto;flex-shrink:0;">` : (m.role === 'moderator' ? `<span style="color:#4fa8ff;font-size:12px;font-weight:bold;flex-shrink:0;border:1px solid #4fa8ff;border-radius:6px;padding:2px 8px;">مشرف</span>` : '')}
        ${tribeAvatarHTML(m)}
      </div>`).join('') || `<div style="padding:60px 20px;text-align:center;color:#f0c060;font-size:15px;">لا يوجد أعضاء</div>`;
    loadMissingTribePics(members, () => window._tribeCurrentTab === 'members', () => openTribeTab('members'));
  } else if (tab === 'message') {
    startTribeChatPolling();
    renderTribeMessageTab();
  } else if (tab === 'joinRequests') {
    const requests = window._tribeJoinRequests || [];
    const rows = requests.map(r => `
      <div style="display:flex;flex-direction:row-reverse;align-items:center;gap:12px;padding:16px;border-bottom:2px solid #7a2020;">
        ${tribeAvatarHTML(r)}
        <div style="text-align:right;flex:1;">
          <div style="color:#fff;font-size:17px;font-weight:bold;">${oaEsc(r.name)}</div>
          <div style="color:#f0c060;font-size:14px;margin-top:4px;">${(r.coins || 0).toLocaleString('en-US')}</div>
        </div>
        <div style="display:flex;gap:8px;flex-shrink:0;">
          <button onclick="respondJoinRequest('${r.uid}', true)" style="padding:8px 14px;border:none;border-radius:6px;background:linear-gradient(180deg,#b8e030,#8ec020);color:#fff;font-weight:bold;font-size:13px;cursor:pointer;">قبول</button>
          <button onclick="respondJoinRequest('${r.uid}', false)" style="padding:8px 14px;border:1px solid #c0392b;border-radius:6px;background:transparent;color:#e05a4a;font-weight:bold;font-size:13px;cursor:pointer;">رفض</button>
        </div>
      </div>`).join('') || `<div style="padding:60px 20px;text-align:center;color:#f0c060;font-size:15px;">لا توجد طلبات انضمام</div>`;
    loadMissingTribePics(requests, () => window._tribeCurrentTab === 'joinRequests', () => openTribeTab('joinRequests'));
    body.innerHTML = rows + `
      <div style="padding:16px 24px;">
        <button onclick="openTribeTab('info')" style="width:100%;padding:14px;border:1px solid #ccc;border-radius:8px;background:#eee;color:#333;font-size:15px;cursor:pointer;">← عودة</button>
      </div>`;
  } else if (tab === 'private') {
    const shipKeys = Object.keys(TRIBE_SHIP_DEFS || {});
    const rowsHtml = shipKeys.map(key => {
      const t = TRIBE_SHIP_DEFS[key];
      return `
        <div class="shm-ship-card" onclick="openTribeShipDetail('${key}')">
          <img alt="" style="${mktThumbStyle(key, 50, 36)}" src="${t.img}">
          <div class="shm-ship-info">
            <div class="shm-ship-name">${t.name}</div>
            <div class="shm-ship-price">${shipPriceLineHTML(key)}</div>
          </div>
          <span class="shm-ship-arrow">›</span>
        </div>`;
    }).join('');
    body.innerHTML = shipKeys.length
      ? `<div style="padding:6px 0 16px;">${rowsHtml}</div>`
      : `<div style="padding:60px 20px;text-align:center;color:#f0c060;font-size:15px;">ملكية خاصة قريباً!</div>`;
  } else {
    const labels = {};
    body.innerHTML = `<div style="padding:60px 20px;text-align:center;color:#f0c060;font-size:15px;">${labels[tab]} قريباً!</div>`;
  }
  showScreen('tribeDataScreen');  if (typeof updateTribeChatStar === 'function') updateTribeChatStar();
}

// Renders the message-tab content only, without touching polling state —
// used both by openTribeTab('message') and by the poll tick itself, so
// polling doesn't get torn down/restarted on every refresh.
function renderTribeMessageTab() {
  const body = document.getElementById('tribeDataBody');
  if (!body) return;
  const td = window._tribeData || {};
  const messages = td.messages || [];
  const listHtml = messages.map((m, i) => `
    <div class="${i === 0 && td._justSent ? 'tribe-msg-new' : ''}" style="padding:10px 14px;border-bottom:1px solid #3a2010;text-align:right;">
      <div style="color:#f0c060;font-size:13px;margin-bottom:4px;display:flex;justify-content:space-between;gap:8px;"><span>${oaEsc(m.sender)}</span><span role="button" onclick="replyTribeMessage(${i})" style="color:#7fd8ff;font-weight:bold;cursor:pointer;">↩ رد</span></div>
      ${m.reply ? `<div style="margin:0 0 6px;padding:4px 8px;border-right:3px solid ${m.reply.uid === (window.oaAuth && window.oaAuth.uid) ? '#ff5a5a' : '#c8920a'};background:rgba(255,255,255,.08);border-radius:6px;font-size:12px;"><div style="font-weight:bold;color:${m.reply.uid === (window.oaAuth && window.oaAuth.uid) ? '#ff8a8a' : '#f0c060'};">${m.reply.uid === (window.oaAuth && window.oaAuth.uid) ? '↩ رد عليك' : '↩ ' + oaEsc(m.reply.name || 'رسالة')}</div><div style="color:#ddd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${oaEsc(m.reply.text || '')}</div></div>` : ''}
      <div style="color:#fff;font-size:16px;word-break:break-word;overflow-wrap:anywhere;">${oaEsc(m.text)}</div>
    </div>`).join('') || `<div style="padding:60px 20px;text-align:center;color:#f0c060;font-size:15px;">لا توجد رسائل بعد</div>`;
  td._justSent = false;
  body.innerHTML = `
    <div id="tribeMessagesList" style="padding-bottom:84px;">${listHtml}</div>
    <div style="position:fixed;left:0;right:0;bottom:0;display:flex;gap:8px;padding:12px 14px;border-top:2px solid #7a2020;background:#1a1005;z-index:400;">
      <button onclick="openTribeMessageInput()" style="padding:10px 18px;background:linear-gradient(180deg,#b8e030,#8ec020);border:none;border-radius:8px;color:#fff;font-weight:bold;font-size:15px;cursor:pointer;flex-shrink:0;">ارسال</button>
      <div onclick="openTribeMessageInput()" style="flex:1;min-width:0;padding:10px;border:2px solid #c8920a;border-radius:8px;background:#fff;color:#888;font-size:15px;text-align:right;cursor:pointer;">اكتب رسالة...</div>
    </div>`;
}

var _tribeChatPollInterval = null;

// Polls Firestore for new tribe messages while the message tab is open —
// no realtime listener (REST-only architecture, same as friend chat).
// v192: messages are kept for the session; each poll asks only for messages
// newer than the newest one already here.
var _tribeChatCache = { tribeId: null, messages: [], lastRaw: '', loaded: false, busy: false };
function startTribeChatPolling() {
  const td = window._tribeData;
  if (td && td.id && _tribeChatCache.tribeId === td.id) td.messages = _tribeChatCache.messages;
  setTimeout(refreshTribeChatMessages, 0); // after openTribeTab has shown the screen
  if (_tribeChatPollInterval) clearInterval(_tribeChatPollInterval);
  _tribeChatPollInterval = setInterval(refreshTribeChatMessages, 20000); // v192: mail-style, not live chat
}
function tribeChatTabOpen() {
  const scr = document.getElementById('tribeDataScreen');
  const tab = document.getElementById('tribeTab_message');
  return !!(scr && scr.classList.contains('visible') && tab && tab.classList.contains('active'));
}

function stopTribeChatPolling() {
  if (_tribeChatPollInterval) { clearInterval(_tribeChatPollInterval); _tribeChatPollInterval = null; }
}

async function refreshTribeChatMessages(noRender) {
  const td = window._tribeData;
  if (!td || !td.id) return;
  if (noRender !== true) {
    // Left the tribe screen while the message tab was open: stop polling.
    if (!tribeChatTabOpen()) { stopTribeChatPolling(); return; }
    if (document.hidden) return; // app in the background — next tick
  }
  const c = _tribeChatCache;
  if (c.tribeId !== td.id) { c.tribeId = td.id; c.messages = []; c.lastRaw = ''; c.loaded = false; }
  if (c.busy) return;
  c.busy = true;
  let changed = false;
  try {
    const got = await oaFetchTribeChatMessages(td.id, '', 100);
    if (got === null || c.tribeId !== td.id) return;
    const live = new Set(got.map(m => m.id));
    const kept = c.messages.filter(m => live.has(m.id));
    if (kept.length !== c.messages.length) { c.messages = kept; changed = true; }
    if (got.length) {
      const have = new Set(c.messages.map(m => m.id));
      const fresh = got.filter(m => !have.has(m.id));
      if (fresh.length) { c.messages = fresh.concat(c.messages).slice(0, 100); changed = true; }
      if (c.messages[0] && c.messages[0].raw) c.lastRaw = c.messages[0].raw;
    }
    if (!c.loaded) changed = true;
    c.loaded = true;
  } finally { c.busy = false; }
  if (window._tribeData !== td) return; // tribe changed mid-fetch — discard
  td.messages = c.messages;
  if (tribeChatTabOpen()) {
    // Only the message tab's own re-render, and only when something new came.
    if (changed && noRender !== true) renderTribeMessageTab();
    markTribeChatSeen();
  }
}

function startEditTribeStatement() {
  const td = window._tribeData;
  if (!td || !td.isLeader) return; // defensive — UI already hides this action for non-leaders
  openGenericTextInput('اكتب تصريح القبيلة', td.statement || '', text => {
    confirmTribeStatementEdit(text);
  });
}

async function confirmTribeStatementEdit(text) {
  const td = window._tribeData;
  if (!td || !td.isLeader) return;
  const previous = td.statement || '';
  td.statement = text; // optimistic — reflect immediately, revert below on failure
  openTribeTab('info');
  try {
    await oaSaveTribeStatement(td.id, text);
  } catch (err) {
    console.error('oaSaveTribeStatement failed:', err);
    td.statement = previous;
    if (typeof showSbcMessage === 'function') showSbcMessage('تعذر حفظ تصريح القبيلة ❌');
    openTribeTab('info');
  }
}

const TRIBE_SHIP_DEFS = {
  hurricane: { key: 'hurricane', img: HURRICANE_SHIP_IMG, name: BOAT_TYPES.hurricane.name, price: BOAT_TYPES.hurricane.cost },
  fireship: { key: 'fireship', img: FIRE_SHIP_IMG, name: BOAT_TYPES.fireship.name, price: BOAT_TYPES.fireship.cost },
  lightning: { key: 'lightning', img: LIGHTNING_SHIP_IMG, name: BOAT_TYPES.lightning.name, price: BOAT_TYPES.lightning.cost }
};

function openTribeShipDetail(key) {
  const def = BOAT_TYPES[key];
  const t = TRIBE_SHIP_DEFS[key];
  if (!def || !t) return;
  const tripMin = getBoatFishingTime(key) ? (getBoatFishingTime(key)/60000).toFixed(1) : 'سريع';

  const cond = tribeShipUpgradeConditionText(key);
  const body = document.getElementById('tribeDataBody');
  body.innerHTML = `
    <div style="min-height:100%;">
      <div class="shm-page-header">
        <button onclick="openTribeTab('private')">←</button>
        <span>تفاصيل السفينة</span>
        <span style="width:44px;"></span>
      </div>
      <div class="shm-detail-img-wrap">
        <img alt="" src="${t.img}" style="width:140px;height:auto;object-fit:contain;">
      </div>
      <div class="shm-detail-card">
        <div style="direction:rtl;">
          <div class="shm-detail-stat"><span>النوع</span><b>${def.name}</b></div>
          <div class="shm-detail-stat"><span>القدرة</span><b>${def.capacity.toLocaleString('en-US')}</b></div>
          <div class="shm-detail-stat"><span>سرعة الصيد</span><b>${tripMin}</b></div>
          <div class="shm-detail-stat"><span>السعر</span><b>${shipPriceLineHTML(key)}</b></div>
          ${cond ? `<div style="direction:rtl;text-align:right;font-size:13px;color:#000;opacity:0.8;line-height:1.8;padding-top:10px;">${cond}</div>` : ''}
        </div>
      </div>
      <button class="shm-buy-btn" onclick="buyTribeShip('${key}')">${SHIP_BALANCE_PRICES[key] ? 'شراء بالذهب' : 'شراء'}</button>
      ${shipBalanceBuyButtonHTML(key, true)}
      <div class="shm-back-wrap" style="background:transparent;">
        <button onclick="openTribeTab('private')" class="shm-back-btn">← عودة</button>
      </div>
    </div>`;
}

function buyTribeShip(key) {
  const def = BOAT_TYPES[key];
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  const btns = document.getElementById('sbcBtns');

  if(STATE.boats.length >= 3) {
    document.getElementById('sbcTitle').textContent = 'الأسطول ممتلئ!';
    btns.innerHTML = `
      <div style="margin:0 10px 10px;">
        <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openSellShipMenu(true)" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">بيع سفينة</div>
        <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
      </div>`;
    overlay.style.display = 'flex';
    return;
  }

  if(STATE.coins < def.cost) {
    document.getElementById('sbcTitle').textContent = 'رصيد غير كافٍ';
    btns.innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div></div>`;
    overlay.style.display = 'flex';
    return;
  }

  document.getElementById('sbcTitle').textContent = 'هل تود الشراء';
  btns.innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="confirmBuyTribeShip('${key}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">موافق</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  overlay.style.display = 'flex';
}

// Server-authoritative — mirrors confirmBuyBoat()'s pattern exactly, calling
// the new buyTribeShip Cloud Function instead of mutating STATE locally.
async function confirmBuyTribeShip(key) {
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  if(STATE.boats.length >= 3) { overlay.style.display = 'none'; return; }
  overlay.style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('buyTribeShip', 'europe-west1', { shipType: key });
    hideFullLoadingOverlay();
    STATE.coins = result.newCoins;
    if (!STATE.boats.some(b => String(b.id) === String(result.boat.id))) STATE.boats.push(result.boat);
    updateCoinHud();
    renderBoats();
    updateHudSlots();
    showScreen('mainScreen');
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('buyTribeShip failed:', err);
    let msg = 'تعذر إتمام عملية الشراء ❌';
    if (err && /Insufficient/i.test(err.message)) msg = 'رصيد غير كافٍ';
    else if (err && /fleet|full/i.test(err.message)) msg = 'الأسطول ممتلئ!';
    document.getElementById('sbcTitle').textContent = msg;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">${sbcRow('', 'حسناً', true)}</div>`;
    overlay.style.display = 'flex';
  }
}

function openTribeMessageInput() {
  delete OA_REPLY.tribe;
  openGenericTextInput('اكتب رسالتك', '', text => {
    if (text) sendTribeMessage(text);
  });
}
function replyTribeMessage(i) {
  const m = ((window._tribeData || {}).messages || [])[i]; if (!m || !m.id) return;
  const mine = m.uid === (window.oaAuth && window.oaAuth.uid);
  OA_REPLY.tribe = { id: m.id, name: m.sender, text: String(m.text || '').slice(0, 80) };
  openGenericTextInput('↩ رد على ' + (mine ? 'نفسك' : (m.sender || 'لاعب')) + ': ' + String(m.text || '').slice(0, 30), '', text => {
    if (text) sendTribeMessage(text); else delete OA_REPLY.tribe;
  });
}

async function sendTribeMessage(text) {
  if (!text) return;
  const td = window._tribeData;
  if (!td) return;
  try {
    await oaSendTribeChatMessage(text);
  } catch (err) {
    console.error('sendTribeChatMessage failed:', err);
    showSbcMessage(err.message || 'تعذر إرسال الرسالة ❌');
    return;
  }
  await refreshTribeChatMessages(true);
  td._justSent = true;
  openTribeTab('message');
}

function joinTribe() { showScreen('rankingScreen'); openRankTab('tribe'); }

// Sends a real join request to a specific real tribe (called from a
// tribe's own view page, not the generic browse-to-tribe-tab joinTribe()
// above). Guards locally against the obvious no-op cases; the Cloud
// Function is still the authoritative check either way.
async function sendJoinRequestToTribe(tribeId) {
  if (!tribeId) return;
  if (STATE.tribeId) { showSbcMessage('لديك قبيلة بالفعل'); return; }
  showFullLoadingOverlay();
  try {
    await oaSendJoinRequest(tribeId);
    hideFullLoadingOverlay();
    showSbcMessage('تم إرسال طلب الانضمام ✅');
  } catch (err) {
    console.error('sendJoinRequest failed:', err);
    hideFullLoadingOverlay();
    showSbcMessage(err.message || 'تعذر إرسال الطلب ❌');
  }
}

// Leader accepts/declines a pending join request, then refreshes both the
// tribe (membership may have changed) and the requests list.
async function respondJoinRequest(uid, accept) {
  const td = window._tribeData;
  if (!td || !(td.isLeader || td.isModerator)) return;
  showFullLoadingOverlay();
  let msg;
  try {
    if (accept) {
      await oaAcceptJoinRequest(uid);
      await oaFetchTribe();
      msg = 'تم قبول العضو ✅';
    } else {
      await oaDeclineJoinRequest(td.id, uid);
      msg = 'تم رفض الطلب';
    }
  } catch (err) {
    console.error('respondJoinRequest failed:', err);
    msg = err.message || 'حدث خطأ ❌';
  }
  try { window._tribeJoinRequests = await oaFetchJoinRequests(td.id); } catch (e) { console.error(e); }
  updateTribeChatStar();
  hideFullLoadingOverlay();
  openTribeTab('joinRequests');
  showSbcMessage(msg);
}

function leaveTribe() {
  document.getElementById('sbcTitle').innerHTML = 'هل تود المغادرة؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="confirmLeaveTribe()" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">لا</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function confirmLeaveTribe() {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    await oaCallFunction('leaveTribe', 'europe-west1', {});
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('leaveTribe failed:', err);
    showSbcMessage(err.message || 'تعذر مغادرة القبيلة ❌');
    return;
  }
  hideFullLoadingOverlay();
  window._tribeData = null;
  STATE.tribeId = null;
  showSbcMessage('تمت مغادرة القبيلة');
  showScreen('mainScreen');
}

// Tapping a member row: everyone gets "عرض الصفحة" (view their island);
// the leader ALSO gets ترقية/طرد for anyone but themselves.
function openMemberActionMenu(uid, isMe) {
  const td = window._tribeData;
  const name = tribeMemberName(uid);
  const member = (td && td.members || []).find(m => m.uid === uid) || {};
  const rows = [];
  rows.push(`<div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openIsland('${uid}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">عرض الصفحة</div>`);
  if (td && td.isLeader && !isMe) {
    if (member.role === 'moderator') {
      rows.push(`<div onclick="confirmDemoteModerator('${uid}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">تنزيل من مشرف</div>`);
    } else if (!member.isSheikh) {
      rows.push(`<div onclick="confirmPromoteModerator('${uid}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">ترقية إلى مشرف</div>`);
    }
    rows.push(`<div onclick="confirmPromoteToLeader('${uid}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">ترقية إلى قائد</div>`);
    rows.push(`<div onclick="confirmKickMember('${uid}')" style="background:transparent;border:1px solid #c0392b;color:#e05a4a;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">طرد العضو</div>`);
  } else if (td && td.isModerator && !isMe && member.role === 'member') {
    rows.push(`<div onclick="confirmKickMember('${uid}')" style="background:transparent;border:1px solid #c0392b;color:#e05a4a;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">طرد العضو</div>`);
  }
  rows.push(`<div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>`);
  document.getElementById('sbcTitle').textContent = name;
  document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">${rows.join('')}</div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function confirmPromoteToLeader(uid) {
  const name = tribeMemberName(uid);
  document.getElementById('sbcTitle').textContent = `هل تريد ترقية ${name} إلى قائد؟ ستفقد صلاحيات القيادة`;
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="doPromoteToLeader('${uid}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">لا</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function doPromoteToLeader(uid) {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    await oaCallFunction('promoteToLeader', 'europe-west1', { targetUid: uid });
    await oaFetchTribe();
    hideFullLoadingOverlay();
    openTribeTab('members');
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('promoteToLeader failed:', err);
    showSbcMessage(err.message || 'تعذرت الترقية ❌');
  }
}

function confirmPromoteModerator(uid) {
  const name = tribeMemberName(uid);
  document.getElementById('sbcTitle').textContent = `هل تريد ترقية ${name} إلى مشرف؟ سيتمكن من قبول طلبات الانضمام وطرد الأعضاء`;
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="doModeratorRole('${uid}', true)" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">لا</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function confirmDemoteModerator(uid) {
  const name = tribeMemberName(uid);
  document.getElementById('sbcTitle').textContent = `هل تريد تنزيل ${name} من المشرفية؟`;
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="doModeratorRole('${uid}', false)" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">لا</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function doModeratorRole(uid, promote) {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    if (promote) await oaPromoteModerator(uid); else await oaDemoteModerator(uid);
    await oaFetchTribe();
    hideFullLoadingOverlay();
    openTribeTab('members');
    showSbcMessage(promote ? 'تمت الترقية إلى مشرف ✅' : 'تم التنزيل من المشرفية');
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('moderator role failed:', err);
    showSbcMessage(err.message || 'تعذر تنفيذ العملية ❌');
  }
}

function confirmKickMember(uid) {
  const name = tribeMemberName(uid);
  document.getElementById('sbcTitle').textContent = `هل تريد طرد ${name} من القبيلة؟`;
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="doKickMember('${uid}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">لا</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function doKickMember(uid) {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    await oaCallFunction('kickMember', 'europe-west1', { targetUid: uid });
    await oaFetchTribe();
    hideFullLoadingOverlay();
    openTribeTab('members');
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('kickMember failed:', err);
    showSbcMessage(err.message || 'تعذر الطرد ❌');
  }
}
async function openJoinRequests() {
  const td = window._tribeData;
  if (!td || !(td.isLeader || td.isModerator)) return; // defensive — the button is already leader/moderator-only in the UI
  window._tribeJoinRequests = await oaFetchJoinRequests(td.id);
  updateTribeChatStar();
  openTribeTab('joinRequests');
}
// v156 — shared layout for the crew / toolbox / weapon pickers
function pkShipLine(boatId, verb) {
  const ctx = findBoatForContext(boatId);
  const b = ctx.boat;
  if (!b || !BOAT_TYPES[b.type]) return '';
  const nm = oaEsc(b.customName || BOAT_TYPES[b.type].name);
  return `<div class="pk-sub">${verb} <b>${nm}</b>${ctx.isOwn ? '' : ' — سفينة لاعب آخر'}</div>`;
}
function pkPage(title, sub, rowsHTML, emptyMsg, backAction) {
  return `
    <div class="pk-page">
      <div class="pk-topbar"><div class="pk-title">${title}</div>${sub}</div>
      ${rowsHTML ? `<div class="pk-list">${rowsHTML}</div>` : `<div class="pk-empty">${emptyMsg}</div>`}
      <div class="pk-back-wrap"><button onclick="${backAction}" class="pk-back-btn">← عودة</button></div>
    </div>`;
}
function showRepairMenu(boatId) {
  hideAllMenus();
  const items = STATE.repairItems || {};
  const owned = Object.keys(REPAIR_DEFS).filter(key => (items[key] || 0) > 0);
  const body = document.getElementById('repairMenuBody');
  body.style.background = '#F2E9D8';
  const rowsHTML = owned.map(key => {
    const r = REPAIR_DEFS[key];
    return `<div class="pk-row" onclick="confirmRepairChoice('${boatId}','${key}')">
        <div class="pk-img"><img src="${r.img}" alt=""></div>
        <div class="pk-info">
          <div class="pk-name">${r.name}</div>
          <div class="pk-meta">يستعيد <b>${r.heal.toLocaleString('en-US')}</b> من الصحة</div>
          <span class="pk-qty">المتوفر: ${items[key]}</span>
        </div>
        <span class="pk-act">استخدام</span>
      </div>`;
  }).join('');
  body.innerHTML = pkPage('صناديق الأدوات', pkShipLine(boatId, 'إصلاح'), rowsHTML, 'ليس لديك صناديق أدوات', "showScreen('mainScreen')");
  showScreen('repairMenuScreen');
}

function confirmRepairChoice(boatId, key) {
  // Same black confirmation popup used everywhere else in the game.
  document.getElementById('sbcTitle').textContent = 'استخدام؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow(`doRepairConfirmed('${boatId}','${key}')`, 'موافق')}
      ${sbcRow('', 'إلغاء', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

const CREW_ASSIGN_DEFS = {
  murshid: { name: 'مرشد سمك', img: GUIDE_IMG },
  sailor:  { name: 'بحار', img: SAILOR_IMG },
  lucky:   { name: 'طاقم الحظ', img: LUCKY_IMG },
  police:  { name: 'شرطي', img: POLICE_IMG },
  thief:   { name: 'لص', img: THIEF_IMG },
  robber:  { name: 'حرامي', img: ROBBER_IMG },
  spy:     { name: 'جاسوس', img: SPY_IMG }
};

function showCrewAssignMenu(boatId) {
  hideAllMenus();
  const body = document.getElementById('crewAssignBody');
  body.style.background = '#F2E9D8';
  const { boat, isOwn } = findBoatForContext(boatId);
  const owned = Object.keys(CREW_ASSIGN_DEFS).filter(key => (STATE.crew[key] || 0) > 0 || isCrewActiveOnBoat(boat, key));
  const CREW_HOURS = { murshid: 24, sailor: 24, lucky: 24, police: 20, thief: 20, robber: 20, spy: 24 };
  const rowsHTML = owned.map(key => {
    const c = CREW_ASSIGN_DEFS[key];
    const active = isCrewActiveOnBoat(boat, key);
    return `<div class="pk-row" onclick="confirmCrewChoice('${boatId}','${key}')">
        <div class="pk-img"><img src="${c.img}" alt=""></div>
        <div class="pk-info">
          <div class="pk-name">${c.name}</div>
          <div class="pk-meta">المدة <b>${CREW_HOURS[key] || 24} ساعة</b></div>
          ${active && isOwn && !STATE._visiting ? temporaryRemainingHTML(boat[CREW_UNTIL_MAP[key]], 'pk-meta') : ''}
          <span class="pk-qty">المتوفر: ${STATE.crew[key]}</span>
        </div>
        ${active ? '<span class="pk-act done">مفعّل</span>' : '<span class="pk-act">تعيين</span>'}
      </div>`;
  }).join('');
  body.innerHTML = pkPage('الطاقم', pkShipLine(boatId, 'تعيين طاقم على'), rowsHTML, 'ليس لديك طاقم متاح', `showShipDetail('${boatId}')`);
  showScreen('crewAssignScreen');
}

const CREW_FLAG_MAP = {
  murshid: 'hasMurshid', sailor: 'hasSailor', lucky: 'hasLucky', police: 'hasPolice', thief: 'hasThief', robber: 'hasRobber', spy: 'hasSpy'
};
const CREW_UNTIL_MAP = {
  murshid: 'murshidUntil', sailor: 'sailorUntil', lucky: 'luckyUntil', police: 'policeUntil', thief: 'thiefUntil', robber: 'robberUntil', spy: 'spyUntil'
};
function isCrewActiveOnBoat(boat, key) {
  const flag = CREW_FLAG_MAP[key], until = CREW_UNTIL_MAP[key];
  return !!(boat && boat[flag] && Date.now() < (boat[until] || 0));
}
function confirmCrewChoice(boatId, key) {
  const boat = findBoatForContext(boatId).boat;
  if (isCrewActiveOnBoat(boat, key)) {
    const name = CREW_ASSIGN_DEFS[key] ? CREW_ASSIGN_DEFS[key].name : '';
    document.getElementById('sbcTitle').textContent = `لديك "${name}" في هذه السفينة`;
    document.getElementById('sbcBtns').innerHTML = `
      <div style="margin:0 10px 10px;">
        ${sbcRow('', 'حسناً', true)}
      </div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
    return;
  }
  document.getElementById('sbcTitle').textContent = 'استخدام؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow(`doCrewAssignConfirmed('${boatId}','${key}')`, 'موافق')}
      ${sbcRow('', 'إلغاء', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function doCrewAssignConfirmed(boatId, key) {
  const ctx = findBoatForContext(boatId);
  const boat = ctx.boat;
  if (!boat || !(STATE.crew[key] > 0)) { hideAllMenus(); showScreen('mainScreen'); return; }

  if (!ctx.isOwn) {
    // Crew for ANOTHER player's ship: server spends our crew member and puts the
    // buff on their ship (useCrewOnFriend); their device picks it up on sync.
    if (!STATE._visitingIsReal) { showSbcMessage('لا يمكن مساعدة هذا اللاعب'); return; }
    showFullLoadingOverlay();
    try {
      const res = await oaCallFunction('useCrewOnFriend', 'europe-west1', {
        targetUid: STATE._visitingBotId, boatId: String(boatId), key
      });
      hideFullLoadingOverlay();
      if (res && typeof res.newQty === 'number') STATE.crew[key] = res.newQty;
      boat[CREW_FLAG_MAP[key]] = true;
      boat[CREW_UNTIL_MAP[key]] = res.untilMs;
      refreshEffectsRow(boatId);
      hideAllMenus();
      showScreen('mainScreen');
      sbcInfoMsg('تم التعيين');
    } catch (err) {
      hideFullLoadingOverlay();
      console.error('useCrewOnFriend failed:', err);
      showSbcMessage(String(err && err.message || '').indexOf('Already active') !== -1
        ? 'هذه السفينة لديها هذا الطاقم بالفعل'
        : 'تعذر التعيين ❌');
    }
    return;
  }

  if (!(await oaConsumeCrew(key, boat.id))) return;
  if (key === 'murshid') { boat.hasMurshid = true; boat.murshidUntil = Date.now() + 24*60*60*1000; }
  if (key === 'sailor')  { boat.hasSailor  = true; boat.sailorUntil  = Date.now() + 24*60*60*1000; }
  if (key === 'lucky')   { boat.hasLucky   = true; boat.luckyUntil   = Date.now() + 24*60*60*1000; }
  if (key === 'police')  { boat.hasPolice  = true; boat.policeUntil  = Date.now() + 20*60*60*1000; }
  if (key === 'thief')   { boat.hasThief   = true; boat.thiefUntil   = Date.now() + 20*60*60*1000; }
  if (key === 'robber')  { boat.hasRobber  = true; boat.robberUntil  = Date.now() + 20*60*60*1000; }
  if (key === 'spy')     { boat.hasSpy     = true; boat.spyUntil     = Date.now() + 24*60*60*1000; }
  applyCrewMidTrip(boat, key);
  refreshEffectsRow(boatId);
  hideAllMenus();
  showScreen('mainScreen');
}

function refreshHealthBar(boatId) {
  const boat = findBoatForContext(boatId).boat;
  if (!boat) return;
  const bar = document.getElementById('healthBar_' + boatId) || document.getElementById('visitHealth_' + boatId);
  const label = document.getElementById('healthPct_' + boatId) || document.getElementById('visitHealthPct_' + boatId);
  if (!bar) return;
  const cap = getBoatCapacity(boat);
  const pct = Math.max(0, Math.min(100, (getBoatHealth(boat) / cap) * 100));
  applyHealthBarFill(bar, pct);
  applyHealthPctLabel(label, pct);
}

// Regen ticks up continuously with no write/sync of its own — nothing else
// would otherwise trigger a redraw of the health bars between actual events
// (attack, repair, fishing tick). This keeps the displayed number honest
// without hammering Firestore; it's a pure local recompute, no network call.
setInterval(() => {
  if (typeof STATE === 'undefined' || !STATE.boats || STATE._visiting) return;
  STATE.boats.forEach(b => { if (b._health != null) refreshHealthBar(b.id); });
}, 15000);

async function doRepairConfirmed(boatId, key) {
  const ctx = findBoatForContext(boatId);
  const boat = ctx.boat;
  if (!boat || !(STATE.repairItems[key] > 0)) { hideAllMenus(); showScreen('mainScreen'); return; }

  if (!ctx.isOwn) {
    if (!STATE._visitingIsReal) { showSbcMessage('لا يمكن مساعدة هذا اللاعب'); return; }
    if (getBoatHealth(boat) >= getBoatCapacity(boat) - 0.5) { showSbcMessage('السفينة بصحة كاملة'); return; }
  }

  showFullLoadingOverlay();
  try {
    // repairBoat / repairFriendBoat resolve current health (anchor + regen
    // elapsed) server-side, apply the heal, spend the toolbox from the real
    // inventory and return the new anchor — nothing here is trusted locally.
    const result = ctx.isOwn
      ? await oaCallFunction('repairBoat', 'europe-west1', { boatId: String(boatId), itemKey: key })
      : await oaCallFunction('repairFriendBoat', 'europe-west1', { targetUid: STATE._visitingBotId, boatId: String(boatId), itemKey: key });
    boat._health = result.newHealth;
    boat._healthTs = result.healthTs || Date.now();
    STATE.repairItems[key] = result.newQty != null ? result.newQty : (result.state && result.state.repairItems ? result.state.repairItems[key] : Math.max(0, STATE.repairItems[key] - 1));
    hideFullLoadingOverlay();
    hideAllMenus();
    showScreen('mainScreen');
    refreshHealthBar(boatId);
    if (!ctx.isOwn) sbcInfoMsg('تم إصلاح السفينة');
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('repair failed:', err);
    hideAllMenus();
    showScreen('mainScreen');
    showSbcMessage(String(err && err.message || '').indexOf('Already full health') !== -1
      ? 'السفينة بصحة كاملة'
      : 'تعذر إصلاح السفينة، حاول مرة أخرى');
  }
}
function editTribeLogo() { alert("✏️ تعديل الرمز قريباً!"); }
const TRIBE_DONATE_ACTIONS = [
  { key: 'attack', name: 'هجوم', count: 0, medals: 5 },
  { key: 'monster', name: 'هجوم على الوحش', count: 0, medals: 5 }
];
const TRIBE_DONATE_GOLD = { current: 0, goal: 10, medals: 5, amount: 200000 };
const TRIBE_DONATE_FISH_GOAL = { current: 0, goal: 10 };
const TRIBE_DONATE_FISH_VALUE = 5000;
const TRIBE_DONATE_FISH_MIN_FRESHNESS = 80;
const TRIBE_DONATE_FISH_MEDALS = 5;
let TRIBE_DONATE_FISH_SELECTION = null;
function getTribeDonateFishItems() {
  if (!TRIBE_DONATE_FISH_SELECTION) {
    const shuffled = [...ALL_FISH_KEYS_FOR_TASKS].sort(() => Math.random() - 0.5);
    const keys = shuffled.slice(0, 5);
    TRIBE_DONATE_FISH_SELECTION = keys.map(key => ({ key, medals: TRIBE_DONATE_FISH_MEDALS, value: TRIBE_DONATE_FISH_VALUE }));
  }
  return TRIBE_DONATE_FISH_SELECTION;
}

// General rule: تبرع (gold + fish donation counters, and which 5 fish types are
// offered) all reset at real-world midnight, once per calendar day — not once
// per session/page-load. Tracks the last reset's date string and compares
// against "today" every time the donate page (or a donate action) runs; the
// very first check in a fresh session naturally "resets" from the initial
// zero state, which is harmless. Attack/monster donation counts are NOT part
// of this daily cap, per the request — only gold and fish.
let TRIBE_DONATE_LAST_RESET_DATE = null;
// Uses the UTC day (YYYY-MM-DD) — the same day boundary the server's
// donateGold / donateFish daily cap uses (midnight UTC = 3 AM Saudi).
function checkDonateDailyReset() {
  const today = new Date().toISOString().slice(0, 10);
  if (TRIBE_DONATE_LAST_RESET_DATE !== today) {
    TRIBE_DONATE_LAST_RESET_DATE = today;
    TRIBE_DONATE_GOLD.current = 0;
    TRIBE_DONATE_FISH_GOAL.current = 0;
    TRIBE_DONATE_FISH_SELECTION = null; // forces getTribeDonateFishItems() to pick a fresh 5 for the new day
  }
}

function donateRowHTML(iconHtml, name, innerRowHtml, onClickAction) {
  const action = onClickAction || "showComingSoonPopup()";
  return `
    <div onclick="${action}" style="display:flex;align-items:center;gap:14px;padding:16px;border-bottom:2px solid #ff4d6d;cursor:pointer;">
      <div style="width:70px;height:70px;border-radius:10px;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;">${iconHtml}</div>
      <div style="flex:1;text-align:right;">
        <div style="color:#f0c060;font-size:19px;font-weight:bold;margin-bottom:10px;">${name}</div>
        <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;">${innerRowHtml}</div>
      </div>
      <span style="color:#ccc;font-size:22px;">›</span>
    </div>`;
}

function openGoldDonateConfirm() {
  checkDonateDailyReset();
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  const btns = document.getElementById('sbcBtns');

  if (TRIBE_DONATE_GOLD.current >= TRIBE_DONATE_GOLD.goal) {
    document.getElementById('sbcTitle').textContent = 'لقد وصلت للحد الأقصى اليوم';
    btns.innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div></div>`;
    overlay.style.display = 'flex';
    return;
  }

  if (STATE.coins < TRIBE_DONATE_GOLD.amount) {
    document.getElementById('sbcTitle').textContent = 'رصيد غير كافٍ';
    btns.innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div></div>`;
    overlay.style.display = 'flex';
    return;
  }

  document.getElementById('sbcTitle').textContent = `هل تريد التبرع بـ ${TRIBE_DONATE_GOLD.amount.toLocaleString('en-US')} ذهب؟`;
  btns.innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="confirmGoldDonate()" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">موافق</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  overlay.style.display = 'flex';
}

async function confirmGoldDonate() {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('donateGold', 'europe-west1', {});
    STATE.coins = result.newBalance;
    updateCoinHud();
    TRIBE_DONATE_GOLD.current = result.goldToday;
    await oaFetchTribe();
    hideFullLoadingOverlay();
  } catch (err) {
    console.error('donateGold failed:', err);
    hideFullLoadingOverlay();
    showBalanceToast(err.message || 'تعذر التبرع ❌');
  }
  openDonatePage();
}

function openFishDonateConfirm(fishKey) {
  checkDonateDailyReset();
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  const btns = document.getElementById('sbcBtns');
  const info = FISH_INFO[fishKey];

  if (TRIBE_DONATE_FISH_GOAL.current >= TRIBE_DONATE_FISH_GOAL.goal) {
    document.getElementById('sbcTitle').textContent = 'لقد وصلت للحد الأقصى اليوم';
    btns.innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div></div>`;
    overlay.style.display = 'flex';
    return;
  }

  if ((STATE[fishKey] || 0) < TRIBE_DONATE_FISH_VALUE) {
    document.getElementById('sbcTitle').textContent = 'ليس لديك ما يكفي من هذه السمكة';
    btns.innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div></div>`;
    overlay.style.display = 'flex';
    return;
  }

  if (getFreshness(fishKey) < TRIBE_DONATE_FISH_MIN_FRESHNESS) {
    document.getElementById('sbcTitle').textContent = 'هذه السمكة ليست طازجة بما فيه الكفاية للتبرع';
    btns.innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div></div>`;
    overlay.style.display = 'flex';
    return;
  }

  document.getElementById('sbcTitle').textContent = `هل تريد التبرع بـ ${TRIBE_DONATE_FISH_VALUE.toLocaleString('en-US')} ${info.name}؟`;
  btns.innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="confirmFishDonate('${fishKey}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">موافق</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  overlay.style.display = 'flex';
}

// Was 100% local/fake before this session: mutated STATE and the local
// _tribeData object directly, never touched the real tribe doc or checked
// the real fish count server-side. Now mirrors confirmGoldDonate() — calls
// the real donateFish Cloud Function (which re-checks tribe membership,
// daily cap, fish qty and freshness against the synced fishInventory field
// server-side) and only updates local state from its response.
async function confirmFishDonate(fishKey) {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('donateFish', 'europe-west1', { fishKey });
    STATE[fishKey] = result.newQty;
    TRIBE_DONATE_FISH_GOAL.current = result.fishToday;
    await oaFetchTribe();
    hideFullLoadingOverlay();
  } catch (err) {
    console.error('donateFish failed:', err);
    hideFullLoadingOverlay();
    showBalanceToast(err.message || 'تعذر التبرع ❌');
  }
  openDonatePage();
}

function monsterDonationsToday() {          // v184: today's points in the هجوم على الوحش row (new day = 0)
  const td = window._tribeData;
  const me = td && (td.members || []).find(m => m.isMe);
  if (!me) return 0;
  const today = new Date(Date.now() + (window.MON_SERVER_OFFSET || 0) + 3 * 3600 * 1000).toISOString().slice(0, 10);
  return me.monsterDonDay === today ? (me.monsterDonToday || 0) : 0;
}
// v201: today's points in the هجوم row, from the server (survives a reload)
function attackDonationsToday() {
  const td = window._tribeData;
  const me = td && (td.members || []).find(m => m.isMe);
  if (!me) return 0;
  const today = new Date(Date.now() + (window.MON_SERVER_OFFSET || 0) + 3 * 3600 * 1000).toISOString().slice(0, 10);
  return me.attackDonDay === today ? (me.attackDonToday || 0) : 0;
}
function openDonatePage() {
  checkDonateDailyReset();
  const monsterEntry = TRIBE_DONATE_ACTIONS.find(a => a.key === 'monster');
  if (monsterEntry) monsterEntry.count = monsterDonationsToday();
  const attackEntry = TRIBE_DONATE_ACTIONS.find(a => a.key === 'attack');
  if (attackEntry) attackEntry.count = attackDonationsToday();
  const body = document.getElementById('donateBody');
  const myDonations = (window._tribeData && window._tribeData.myDonations) || 0;
  const medalImg = `<img alt="" src="${TRIBE_MEDAL_IMG}" style="width:24px;height:auto;vertical-align:middle;">`;

  const actionRows = TRIBE_DONATE_ACTIONS.map(a => donateRowHTML(
    a.key === 'monster'
      ? `<img alt="" src="${MONSTER_ATTACK_IMG}" style="width:100%;height:100%;object-fit:cover;">`
      : `<img alt="" src="${TRIBE_ATTACK_ICON_IMG}" style="width:100%;height:100%;object-fit:cover;">`,
    a.name,
    `<span style="color:#fff;font-size:20px;">${a.count}</span>${medalImg}`,
    a.key === 'monster' ? 'showMonsterDonationInfo()' : 'showPvpDonationInfo()'
  )).join('');

  const goldRow = donateRowHTML(
    `<img alt="" src="${TRIBE_GOLD_ICON_IMG}" style="width:100%;height:100%;object-fit:cover;">`,
    `ذهب &nbsp; ${TRIBE_DONATE_GOLD.current}/${TRIBE_DONATE_GOLD.goal}`,
    `<span style="color:#fff;font-size:20px;">${TRIBE_DONATE_GOLD.medals}</span>${medalImg}<span style="color:#fff;font-size:20px;">${TRIBE_DONATE_GOLD.amount.toLocaleString('en-US')}</span>`,
    'openGoldDonateConfirm()'
  );

  const fishRows = getTribeDonateFishItems().map(f => {
    const info = FISH_INFO[f.key];
    const freshOk = getFreshness(f.key) >= TRIBE_DONATE_FISH_MIN_FRESHNESS;
    const freshMark = freshOk
      ? `<span style="color:#2ecc71;font-size:22px;">✅</span>`
      : `<span style="color:#e05a4a;font-size:22px;">❌</span>`;
    return donateRowHTML(
      fishIconFillHTML(info),
      info.name,
      `<span style="color:#fff;font-size:20px;">${f.medals}</span>${medalImg}<span style="color:#fff;font-size:20px;">${TRIBE_DONATE_FISH_MIN_FRESHNESS}</span>${freshMark}<span style="color:#fff;font-size:20px;">${f.value.toLocaleString('en-US')}</span><span style="font-size:20px;">🐟</span>`,
      `openFishDonateConfirm('${f.key}')`
    );
  }).join('');

  body.innerHTML = `
    <div style="min-height:100%;">
      <div style="text-align:center;padding:20px 16px 16px;border-bottom:3px solid #ff4d6d;">
        <span style="color:#f0c060;font-size:20px;font-weight:bold;">تبرعاتي: </span>
        <span style="color:#4fa8ff;font-size:20px;font-weight:bold;">${myDonations}</span>
      </div>
      ${actionRows}
      ${goldRow}
      <div style="background:#e8e0f5;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;">
        <span style="color:#222;font-size:17px;font-weight:bold;">التبرع بالأسماك &nbsp;${TRIBE_DONATE_FISH_GOAL.current}/${TRIBE_DONATE_FISH_GOAL.goal}</span>
        <span style="color:#222;font-size:20px;">−</span>
      </div>
      ${fishRows}
      <div style="padding:14px 16px;text-align:right;">
        <button onclick="openTribeTab('info')" style="width:100%;padding:14px;border:1px solid #ccc;border-radius:8px;background:#eee;color:#333;font-size:15px;cursor:pointer;">← عودة</button>
      </div>
    </div>`;

  showScreen('donateScreen');
}

function openChecklist() { alert("✅ قريباً!"); }

// v108: level names shown to the player. Internal level 1 is the basic
// submarine (no number); internal 2..5 show as 1..4; the top level (6) is
// called المستوى الاخير. Internal numbers (server, images, times) unchanged.
function boatLevelName(lvl) {
  if (lvl <= 1) return null;                 // basic
  if (lvl >= 6) return 'الاخير';
  return String(lvl - 1);
}
function boatLevelPhrase(lvl) {
  const n = boatLevelName(lvl);
  return n ? 'المستوى ' + n : 'الغواصة الأساسية';
}

function upgradeBoat(id) {
  hideAllMenus();
  const boat = STATE.boats.find(b=>b.id===id);
  const def  = BOAT_TYPES[boat.type];
  const level = boat.upgradeLevel || 1;
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  const btns = document.getElementById('sbcBtns');

  if(level >= def.maxUpgradeLevel) {
    document.getElementById('sbcTitle').textContent = 'لقد وصلت لأقصى مستوى للسفينة';
    btns.innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">رجوع</div></div>`;
    overlay.style.display = 'flex';
    return;
  }

  const SUCCESS_RATES = { 1: 70, 2: 55, 3: 42, 4: 30, 5: 20 };
  const successRate = SUCCESS_RATES[level] || 20;
  const cost = 8000000;

  if (STATE.coins < cost) {
    document.getElementById('sbcTitle').textContent = 'رصيد غير كافٍ';
    btns.innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div></div>`;
    overlay.style.display = 'flex';
    return;
  }

  document.getElementById('sbcTitle').textContent = `هل تريد ترقية السفينة إلى ${boatLevelPhrase(level+1)} مقابل ${cost.toLocaleString('en-US')}`;
  btns.innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="confirmUpgrade(${id}, ${cost}, ${level}, ${successRate})" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">ترقية</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  overlay.style.display = 'flex';
}

async function confirmUpgrade(id, cost, currentLevel, successRate) {
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  const btns = document.getElementById('sbcBtns');
  overlay.style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('upgradeBoat', 'europe-west1', { boatId: id });
    hideFullLoadingOverlay();
    STATE.coins = result.newCoins;
    updateCoinHud();

    const boat = STATE.boats.find(b => b.id === id);
    if (boat) {
      boat.upgradeLevel = result.newLevel;
      boat._upgraded = boat.upgradeLevel >= 2;
      renderBoats();
    }

    if (result.upgradeSuccess) {
      document.getElementById('sbcTitle').textContent = `تمت الترقية بنجاح! السفينة الآن في ${boatLevelPhrase(result.newLevel)}`;
    } else {
      document.getElementById('sbcTitle').textContent = (result.newLevel <= 1) ? 'فشلت الترقية! عادت السفينة إلى الغواصة الأساسية' : `فشلت الترقية! انخفضت السفينة إلى ${boatLevelPhrase(result.newLevel)}`;
    }
    btns.innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    overlay.style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('upgradeBoat failed:', err);
    const msg = (err && /Insufficient/i.test(err.message)) ? 'رصيد غير كافٍ' : 'تعذر إتمام الترقية ❌';
    document.getElementById('sbcTitle').textContent = msg;
    btns.innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div></div>`;
    overlay.style.display = 'flex';
  }
}

// ══ TRIBE SHIP UPGRADE (الإعصار لأول مرة — الأسعة الأخرى لاحقاً) ══
async function showTribeShipUpgrade(boatId) {
  hideAllMenus();
  const boat = STATE.boats.find(b => b.id === boatId);
  if(!boat) return;
  const def = BOAT_TYPES[boat.type];
  const level = boat.upgradeLevel || 1;
  const req = (TRIBE_SHIP_UPGRADE_REQS[boat.type] || {})[level];
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  const btns = document.getElementById('sbcBtns');

  if(!req) {
    document.getElementById('sbcTitle').textContent = 'لقد وصلت لأقصى مستوى للسفينة';
    btns.innerHTML = `<div style="margin:0 10px 10px;">${sbcRow('', 'رجوع', true)}</div>`;
    overlay.style.display = 'flex';
    return;
  }

  // Refresh membership/level/donations from the server; the cache may be empty after startup.
  if (window.oaFetchTribe) { try { await oaWithTimeout(window.oaFetchTribe(), 8000); } catch (e) {} }
  const td = window._tribeData;
  const inTribe = !!td;
  const tribeLevelHave = inTribe ? (td.level || 1) : 0;
  const donation = td ? (td.myDonations || 0) : 0;
  const gemDef = SHIP_GEM_TABLE[boat.type];
  const gemsHave = (gemDef && STATE.gems) ? (STATE.gems[gemDef.key] || 0) : 0;
  const gemInfo = gemDef ? (GEM_INFO[gemDef.key] || { name: gemDef.key }) : { name: '' };

  function showSingleMsg(msg) {
    document.getElementById('sbcTitle').textContent = msg;
    btns.innerHTML = `<div style="margin:0 10px 10px;">${sbcRow('', 'حسناً', true)}</div>`;
    overlay.style.display = 'flex';
  }

  // Check one requirement at a time (gold -> gem -> tribe level -> donation)
  // and stop at the first one that's missing, instead of showing a full list.
  if(req.coins != null && STATE.coins < req.coins) {
    showSingleMsg('ليس لديك ذهب كافٍ');
    return;
  }
  if(req.gems != null && gemsHave < req.gems) {
    showSingleMsg(`ليس لديك ${gemInfo.name} كافٍ`);
    return;
  }
  if(req.tribeLevel) {
    if(!inTribe || tribeLevelHave < req.tribeLevel) {
      showSingleMsg(`قبيلتك يجب أن تكون بمستوى ${req.tribeLevel} على الأقل`);
      return;
    }
  } else if(!inTribe) {
    showSingleMsg('يجب الانضمام إلى قبيلة أولاً');
    return;
  }
  if(req.donation != null && donation < req.donation) {
    showSingleMsg('تبرعاتك في القبيلة غير كافية');
    return;
  }

  // All requirements met — show the actual upgrade confirmation
  document.getElementById('sbcTitle').textContent = `هل تريد ترقية ${def.name} إلى المستوى ${level+1}؟`;
  btns.innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow(`confirmTribeShipUpgrade(${boatId})`, '⬆️ ترقية')}
      ${sbcRow('', 'إلغاء', true)}
    </div>`;
  overlay.style.display = 'flex';
}

async function confirmTribeShipUpgrade(boatId) {
  const boat = STATE.boats.find(b => b.id === boatId);
  if(!boat) return;
  const level = boat.upgradeLevel || 1;
  const req = (TRIBE_SHIP_UPGRADE_REQS[boat.type] || {})[level];
  if(!req) return;

  const td = window._tribeData;
  const inTribe = !!td;
  const tribeLevelHave = inTribe ? (td.level || 1) : 0;
  const donation = td ? (td.myDonations || 0) : 0;
  const gemDef = SHIP_GEM_TABLE[boat.type];
  const gemsHave = (gemDef && STATE.gems) ? (STATE.gems[gemDef.key] || 0) : 0;

  const tribeOk = req.tribeLevel ? (inTribe && tribeLevelHave >= req.tribeLevel) : inTribe;
  const donationOk = req.donation == null || (inTribe && donation >= req.donation);
  const gemsOk = req.gems == null || gemsHave >= req.gems;
  const coinsOk = req.coins == null || STATE.coins >= req.coins;

  // Safety re-check in case anything changed since the requirement screen was shown
  if(!tribeOk || !donationOk || !gemsOk || !coinsOk) {
    showTribeShipUpgrade(boatId);
    return;
  }

  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('upgradeTribeShip', 'europe-west1', { boatId: String(boatId) });
    hideFullLoadingOverlay();
    STATE.coins = result.newCoins;
    if (gemDef) { STATE.gems = STATE.gems || {}; STATE.gems[gemDef.key] = result.newGemAmount; }
    boat.upgradeLevel = result.newLevel;
    boat._upgraded = boat.upgradeLevel >= 2;
    updateCoinHud();
    renderBoats();
    document.getElementById('sbcTitle').textContent = `تمت الترقية بنجاح! السفينة الآن في المستوى ${result.newLevel}`;
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('upgradeTribeShip failed:', err);
    document.getElementById('sbcTitle').textContent = (err && err.message) ? String(err.message).replace(/^Error:\s*/, '') : 'تعذرت الترقية ❌';
  }
  document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">${sbcRow('', 'حسناً', true)}</div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function showTawaqua(id) {
  hideAllMenus();
  const boat = STATE.boats.find(b=>b.id===id);
  const def  = Object.assign({}, BOAT_TYPES[boat.type]);
  if(boat.type === 'submarine') {
    const lvl = boat.upgradeLevel || 1;
    if(lvl === 2) def.fishTypes = ['squid','cod','deepmonster'];
    else if(lvl === 3) def.fishTypes = ['predatoreel','seahorse'];
    else if(lvl === 4) def.fishTypes = ['squid','seahorse','longnose'];
    else if(lvl === 5) def.fishTypes = ['seaSnake','chinesewhale'];
    else if(lvl >= 6) def.fishTypes = ['seahorse','chinesewhale','krill'];
  }
  const fishType = boat._tripFishType || (def.fishTypes ? def.fishTypes[0] : 'sardines');
  const info = FISH_INFO[fishType] || { icon: '🐟', name: fishType };

  document.getElementById('tawaquaFishName').textContent = info.name;
  document.getElementById('tawaquaPopup').style.display = 'block';
}


// ── EFFECTS SYSTEM ─────────────────────────────────────────
const EFFECT_DEFS = {
  murshid: {
    key: 'murshid',
    name: 'مرشد سمك',
    icon: GUIDE_IMG,
    maxSlots: 1
  }
  ,
  sailor: {
    key: 'sailor',
    name: 'بحار',
    icon: SAILOR_IMG,
    maxSlots: 1
  },
  lucky: {
    key: 'lucky',
    name: 'طاقم الحظ',
    icon: LUCKY_IMG,
    maxSlots: 1
  },
  police: {
    key: 'police',
    name: 'شرطي',
    icon: POLICE_IMG,
    maxSlots: 1
  },
  thief: {
    key: 'thief',
    name: 'لص',
    icon: THIEF_IMG,
    maxSlots: 1
  },
  robber: { key: 'robber', name: 'حرامي', icon: ROBBER_IMG, maxSlots: 1 },
  spy: { key: 'spy', name: 'جاسوس', icon: SPY_IMG, maxSlots: 1 }
};

function getActiveEffects(boat) {
  const active = [];
  // murshid
  if(boat.hasMurshid && Date.now() < (boat.murshidUntil||0)) {
    active.push('murshid');
  }
  // sailor
  if(boat.hasSailor && Date.now() < (boat.sailorUntil||0)) {
    active.push('sailor');
  }
  // lucky
  if(boat.hasLucky && Date.now() < (boat.luckyUntil||0)) {
    active.push('lucky');
  }
  // police
  if(boat.hasPolice && Date.now() < (boat.policeUntil||0)) {
    active.push('police');
  }
  // thief
  if(boat.hasThief && Date.now() < (boat.thiefUntil||0)) {
    active.push('thief');
  }
  if(boat.hasRobber && Date.now() < (boat.robberUntil||0)) active.push('robber');
  if(boat.hasSpy && Date.now() < (boat.spyUntil||0)) active.push('spy');
  return active;
}

function buildEffectsRow(boat) {
  const active = getActiveEffects(boat);
  let html = '';
  for(let i = 0; i < Math.max(5, active.length); i++) {
    if(active[i]) {
      const def = EFFECT_DEFS[active[i]];
      const isLucky = def.key === 'lucky';
      const slotStyle = isLucky ? ' style="width:22px;height:22px;"' : '';
      const imgStyle = isLucky ? ' style="width:20px;height:20px;"' : '';
      html += `<div class="effect-slot" title="${def.name}"${slotStyle}><img alt="" src="${def.icon}"${imgStyle}></div>`;
    } else {
      html += `<div class="effect-slot empty"></div>`;
    }
  }
  return html;
}

// Like buildEffectsRow, but only outputs active crew icons — no empty
// placeholder slots — so it can be centered cleanly in compact UI like
// the sell-ship menu.
function buildActiveEffectsOnly(boat) {
  const active = getActiveEffects(boat);
  return active.map(key => {
    const def = EFFECT_DEFS[key];
    const isLucky = def.key === 'lucky';
    const slotStyle = isLucky ? ' style="width:22px;height:22px;"' : '';
    const imgStyle = isLucky ? ' style="width:20px;height:20px;"' : '';
    return `<div class="effect-slot" title="${def.name}"${slotStyle}><img alt="" src="${def.icon}"${imgStyle}></div>`;
  }).join('');
}

function refreshEffectsRow(boatId) {
  const boat = findBoatForContext(boatId).boat;
  if(!boat) return;
  const row = document.getElementById('effectsRow_'+boatId);
  if(row) row.innerHTML = buildEffectsRow(boat);
}


function buySailor() {
  if(STATE.coins < 1) return;
  STATE.coins -= 1;
  STATE.crew.sailor = (STATE.crew.sailor || 0) + 1;
  updateCoinHud();
  openMarketTab('crew');
}


function hireMurshid() {
  if(!STATE.crew.murshid) return;
  showShipPicker('murshid', GUIDE_IMG, 'مرشد سمك', b => !b.hasMurshid || Date.now() >= (b.murshidUntil||0));
}

function hireLucky() {
  if(!STATE.crew.lucky) return;
  showShipPicker('lucky', LUCKY_IMG, 'طاقم الحظ', b => !b.hasLucky || Date.now() >= (b.luckyUntil||0));
}

function hireSailor() {
  if(!STATE.crew.sailor) return;
  showShipPicker('sailor', SAILOR_IMG, 'بحار', b => !b.hasSailor || Date.now() >= (b.sailorUntil||0));
}

function hirePolice() {
  if(!STATE.crew.police) return;
  showShipPicker('police', POLICE_IMG, 'شرطي', b => true);
}

function hireThief() {
  if(!STATE.crew.thief) return;
  showShipPicker('thief', THIEF_IMG, 'لص', b => true);
}

function assignSailor(boatId) {
  if(!STATE.crew.sailor) return;
  const boat = STATE.boats.find(b => b.id === boatId);
  if(!boat) return;
  STATE.crew.sailor--;
  boat.hasSailor = true;
  boat.sailorUntil = Date.now() + 24 * 60 * 60 * 1000;
  refreshEffectsRow(boatId);
  document.getElementById('upgradePopup').style.display = 'none';
  openMarketTab('crew');
}


// Whether a given boat currently has an active (non-expired) instance of
// the given crew effect. Delegates to isCrewActiveOnBoat (defined earlier,
// used by the ship-detail crew-assign menu) so all crew types — including
// police/thief — share one source of truth instead of duplicating
// per-key checks that can drift out of sync.
function hasCrewActive(boat, key) {
  return isCrewActiveOnBoat(boat, key);
}

// Hides/shows the gold + balance counter row in the top HUD. Used to
// declutter the crew ship-picker screen, which has its own currency
// context and doesn't need the HUD counters competing for attention.
function hideHudCounters() {
  const row = document.getElementById('hudRow2');
  if(row) row.style.visibility = 'hidden';
}
function showHudCounters() {
  const row = document.getElementById('hudRow2');
  if(row) row.style.visibility = '';
}

function showShipPicker(key, img, name, filterFn) {
  hideHudCounters();
  const ships = STATE.boats;
  const body = document.getElementById('mktBody');
  const hdr = document.getElementById('mktHeader');
  const tabsBar = document.getElementById('mktTabsBar');
  const currencyBar = document.getElementById('mktCurrencyBar');
  if(hdr) hdr.style.display = 'none';
  if(tabsBar) tabsBar.style.display = 'none';
  if(currencyBar) currencyBar.style.display = 'none';
  const backAction = _hireCrewFromInventory ? 'backFromShipPicker()' : 'openMarket()';

  if(ships.length === 0) {
    body.innerHTML = `
      <div style="background:#F2E9D8;min-height:100%;">
        <div class="shm-page-header">
          <button onclick="${backAction}">←</button>
          <span>${name}</span>
          <span style="width:44px;"></span>
        </div>
        <div class="shm-detail-note" style="text-align:center;">لا توجد سفن</div>
        <div class="shm-back-wrap">
          <button onclick="${backAction}" class="shm-back-btn">← عودة</button>
        </div>
      </div>`;
    return;
  }

  const rows = ships.map(b => {
    const bImg = boatImages[getBoatImageKey(b)];
    const activeEffects = getActiveEffects(b);
    const effectsHtml = activeEffects.length
      ? `<div class="effects-row" style="flex-direction:column;align-items:center;justify-content:center;margin-inline-start:6px;">${buildActiveEffectsOnly(b)}</div>`
      : '';
    return `<div class="shm-sell-row" onclick="confirmAssignCrew('${key}', ${b.id}, '${name}')">
      <img alt="" style="${mktThumbStyle(b.type, 60, 40)}" src="${bImg?bImg.src:''}">
      ${effectsHtml}
      <div class="shm-sell-info">
        <span class="shm-sell-name">${boatDisplayName(b)}</span>
      </div>
    </div>`;
  }).join('');

  body.innerHTML = `
    <div style="background:#F2E9D8;min-height:100%;">
      <div class="shm-page-header">
        <button onclick="${backAction}">←</button>
        <span>${name}</span>
        <span style="width:44px;"></span>
      </div>
      ${rows}
      <div class="shm-back-wrap">
        <button onclick="${backAction}" class="shm-back-btn">← عودة</button>
      </div>
    </div>`;
}

function backFromShipPicker() {
  showHudCounters();
  _hireCrewFromInventory = false;
  openInventory();
}

function confirmAssignCrew(key, boatId, name) {
  const boat = STATE.boats.find(b => b.id === boatId);
  if(!boat || !STATE.crew[key]) return;

  if(hasCrewActive(boat, key)) {
    document.getElementById('sbcTitle').textContent = 'لديك بالفعل';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
    return;
  }

  document.getElementById('sbcTitle').textContent = 'تعيين';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="doAssignCrew('${key}', ${boatId})" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function doAssignCrew(key, boatId) {
  const boat = STATE.boats.find(b => b.id === boatId);
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  if(!boat || !STATE.crew[key]) return;
  if(!(await oaConsumeCrew(key, boat.id))) return;
  const flag = CREW_FLAG_MAP[key], until = CREW_UNTIL_MAP[key];
  const duration = (key === 'police' || key === 'thief' || key === 'robber') ? 20*60*60*1000 : 24*60*60*1000;
  if(flag && until) { boat[flag] = true; boat[until] = Date.now() + duration; }
  applyCrewMidTrip(boat, key);
  refreshEffectsRow(boatId);

  document.getElementById('sbcTitle').textContent = 'تم التعيين ✅';
  document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="finishAssignCrew('${key}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function finishAssignCrew(key) {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showHudCounters();
  if(_hireCrewFromInventory) {
    _hireCrewFromInventory = false;
    openInventory();
    return;
  }
  openCrewDetail(key);
}


function bgsSection() {
  const bgsOpen = window._bgsOpen !== false;
  const bgs = [
    { id: 'roman', name: 'المسرح الروماني', thumb: BG_DEFS.roman?.thumb },
    { id: 'parisNight2', name: 'باريس', thumb: BG_DEFS.parisNight2?.thumb },
    { id: 'egyptAncient', name: 'مصر القديمه', thumb: BG_DEFS.egyptAncient?.thumb },
    { id: 'ksa', name: 'KSA', thumb: BG_DEFS.ksa?.thumb },
    { id: 'china', name: 'الصين', thumb: BG_DEFS.china?.thumb },
    { id: 'snowLake', name: 'خلفية ثلجية', thumb: BG_DEFS.snowLake?.thumb },
    { id: 'nightLake', name: 'خلفية ليلية', thumb: BG_DEFS.nightLake?.thumb },
  ];
  const grid = bgs.map(b => `
    <div class="bgshop-grid-item" onclick="openBgDetail('${b.id}')">
      <div class="bgshop-grid-icon">
        <img alt="" src="${b.thumb}" style="width:80px;height:80px;object-fit:cover;border-radius:12px;">
      </div>
      <div class="bgshop-grid-name">${b.name}</div>
    </div>`).join('');

  return `
    <div class="bgshop-section-header" onclick="toggleBgsSection()" style="margin-top:12px;">
      <span class="bgshop-section-arrow ${bgsOpen?'open':''}" id="bgsArrow">▼</span>
      <span class="bgshop-section-title">خلفيات</span>
    </div>
    ${bgsOpen ? `<div class="bgshop-grid">${grid}</div>` : ''}`;
}

function toggleBgsSection() {
  window._bgsOpen = window._bgsOpen === false ? true : false;
  openMarketTab('crew');
}

function openBgDetail(id) {
  const def = BG_DEFS[id];
  if(!def) return;
  const count = STATE.bgInventory[id] || 0;
  const isActive = STATE.activeBg === id;
  const body = document.getElementById('mktBody');
  const hdr = document.getElementById('mktHeader');
  const tabsBar = document.getElementById('mktTabsBar');
  if(hdr) hdr.style.display = 'none';
  if(tabsBar) tabsBar.style.display = 'none';

  let useHTML = '';
  const copy = ownUsedBackgrounds().find(c => c.bgId === id);
  if (isActive && !STATE._visiting) {
    useHTML = `<button class="mkd-action-btn active" disabled>✅ نشط الآن</button>${temporaryRemainingHTML(copy ? copy.expiresAt : STATE.activeBgExpiry)}`;
  } else if (copy) {
    useHTML = `${temporaryRemainingHTML(copy.expiresAt)}<button class="mkd-action-btn" onclick="applyBgFromInventory('${id}','detail','${String(copy.id).replace(/[^a-zA-Z0-9:_-]/g, '')}')">تفعيل (الوقت مستمر)</button>`;
  } else if (count > 0) {
    useHTML = `<button onclick="applyBgFromInventory('${id}','detail')" class="mkd-action-btn">استخدام — ٧ أيام</button>`;
  }
  if ((isActive || copy) && count > 0 && !STATE._visiting) useHTML += `<button onclick="applyBgFromInventory('${id}','detail')" class="mkd-action-btn">إضافة نسخة — +٧ أيام</button>`;

  let rowsHTML = '';
  if(def.balanceOnly) {
    rowsHTML = `
      <div class="mkd-rows">
        <div onclick="confirmBuyBgBalance('${id}')" class="mkd-row">
          <div class="mkd-row-left">
            <img alt="" src="${def.thumb}" style="width:30px;height:30px;object-fit:cover;border-radius:6px;flex-shrink:0;">
            <div style="text-align:right;">
              <div class="mkd-row-qty">×1</div>
              <div class="mkd-row-sub">بالرصيد</div>
            </div>
          </div>
          <div class="mkd-row-right">
            <img alt="" src="${BALANCE_ICON_IMG}" style="height:22px;width:auto;object-fit:contain;flex-shrink:0;">
            <span class="mkd-row-price">${def.balancePrice}</span>
          </div>
        </div>
      </div>`;
  } else if(def.price > 0) {
    const hudIcons = document.querySelectorAll('#hudRow2 img.hud-counter-icon');
    const goldIconSrc = hudIcons[0] ? hudIcons[0].src : '';
    rowsHTML = `
      <div class="mkd-rows">
        <div onclick="confirmBuyBg('${id}')" class="mkd-row">
          <div class="mkd-row-left">
            <img alt="" src="${def.thumb}" style="width:30px;height:30px;object-fit:cover;border-radius:6px;flex-shrink:0;">
            <div style="text-align:right;">
              <div class="mkd-row-qty">×1</div>
              <div class="mkd-row-sub">بالذهب</div>
            </div>
          </div>
          <div class="mkd-row-right">
            <img alt="" src="${goldIconSrc}" style="height:22px;width:auto;object-fit:contain;flex-shrink:0;">
            <span class="mkd-row-price">${def.price.toLocaleString('en-US')}</span>
          </div>
        </div>
      </div>`;
  }

  body.innerHTML = `
    <div class="mkd-page">
      <div class="mk-topbar"><span class="mk-title">${def.name}</span></div>
      <div class="mkd-info">
        <img alt="" src="${def.thumb}" style="width:180px;height:180px;object-fit:cover;border-radius:16px;">
        ${id !== 'day' ? '<div class="mkd-desc">خلفية — ٧ أيام من الاستخدام</div>' : ''}
        ${count > 0 ? `<div class="mkd-inv">في المخزون: <span class="heal">${count}</span></div>` : ''}
      </div>
      ${useHTML}
      ${rowsHTML}
      <div class="mk-back-wrap">
        <button onclick="openMarketTab('bgs')" class="mk-back-btn">← عودة</button>
      </div>
    </div>`;
}

function confirmBuyBgBalance(id) {
  const def = BG_DEFS[id];
  if(!def) return;
  showBuyConfirm(`doBuyBgBalance('${id}')`);
  document.getElementById('sbcTitle').textContent = 'شراء خلفية لمدة ٧ أيام من الاستخدام؟';
}

async function doBuyBgBalance(id) {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('purchaseItem', 'europe-west1', { itemType: 'bg', itemKey: id, qty: 1 });
    hideFullLoadingOverlay();
    STATE.bgInventory[id] = (STATE.bgInventory[id] || 0) + 1;
    STATE.balance = result.newBalance;
    updateCoinHud();
    document.getElementById('sbcTitle').textContent = '✅ تم الشراء!';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openBgDetail('${id}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('Background balance purchase failed:', err);
    if (err && /Insufficient/i.test(err.message)) {
      showInsufficientBalancePopup();
      return;
    }
    document.getElementById('sbcTitle').textContent = 'تعذر إتمام عملية الشراء ❌';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
}

function confirmBuyBg(id) {
  document.getElementById('sbcTitle').textContent = 'شراء خلفية لمدة ٧ أيام من الاستخدام؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="doBuyBg('${id}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function doBuyBg(id) {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('spendCoins', 'europe-west1', { itemType: 'bg', itemKey: id, qty: 1 });
    hideFullLoadingOverlay();
    STATE.bgInventory[id] = (STATE.bgInventory[id] || 0) + 1;
    STATE.coins = result.newCoins;
    updateCoinHud();
    document.getElementById('sbcTitle').textContent = '✅ تم الشراء!';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openBgDetail('${id}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('Background purchase failed:', err);
    const msg = (err && /Insufficient/i.test(err.message)) ? 'رصيد غير كافٍ' : 'تعذر إتمام عملية الشراء ❌';
    document.getElementById('sbcTitle').textContent = msg;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
}




// ══ SHIP MARKET ══════════════════════════════════════════
var _shopOpen = true;
var _forSaleOpen = true;

const LEVEL_SHIPS = [
  ['basic','advanced','trawler'],
  ['speedBoat','sailboat','schooner','xship'],
  ['bigFishingBoat','ambush','yacht','advancedVessel'],
  ['iceBoat','dredger','navalExpo'],
  ['researchCenter','submarine']
];
const UPGRADE_COSTS = [10000, 250000, 2500000, 40000000]; // lvl1→2, lvl2→3, lvl3→4, lvl4→5

// Per-type thumbnail size override shared by every screen that shows a small ship
// picture (market's شراء سفينة list, بيع سفينة, the crew ship-picker) — keeps them
// all consistent instead of each screen having its own hardcoded thumbnail size.
const MKT_THUMB_SCALE = { hurricaneMax: 1.75, basic: 1.00, advanced: 1.05, trawler: 1.30, speedBoat: 1.15, sailboat: 1.20, schooner: 1.25, xship: 1.30, bigFishingBoat: 1.35, ambush: 1.40, yacht: 1.45, advancedVessel: 1.50, iceBoat: 1.55, dredger: 1.60, navalExpo: 1.65, researchCenter: 1.70, submarine: 1.75, hurricane: 1.75, fireship: 1.75, lightning: 1.75 };

function mktThumbStyle(type, baseW, baseH) {
  const scale = MKT_THUMB_SCALE[type] || 1;
  return `width:${Math.round(baseW*scale)}px;height:${Math.round(baseH*scale)}px;object-fit:contain;flex-shrink:0;`;
}

function shipMarketHTML() {
  const lvl = STATE.marketLevel;
  const maxLvl = LEVEL_SHIPS.length;
  const upgradeCost = UPGRADE_COSTS[lvl - 1] || 0;
  const canUpgrade = lvl < maxLvl && STATE.coins >= upgradeCost;
  const isMax = lvl >= maxLvl;

  // Level section
  let levelSection = `<div class="shm-level-card">
      <div class="shm-level-info" style="width:100%;">
        <div class="shm-level-title">المستوى <span class="shm-level-num">${lvl}</span></div>
        <div class="shm-level-desc">${isMax ? '' : 'ترقية للحصول على المزيد من السفن'}</div>
        ${!isMax ? `<button class="shm-level-btn" onclick="confirmUpgradeMarket()" ${canUpgrade?'':'disabled'}>
          ${upgradeCost.toLocaleString('en-US')} <img alt="" src="https://oceanage2-b0350.web.app/assets/24fcbc6fcc58baad.webp" style="width:16px;height:16px;vertical-align:middle;object-fit:contain;">
        </button>` : ''}
      </div>
    </div>`;

  // Ships for sale - all levels up to current
  let shipsHTML = '';
  for(let l = 0; l < lvl; l++) {
    LEVEL_SHIPS[l].forEach(type => {
      const def = BOAT_TYPES[type];
      if(!def) return;
      const img = boatImages[type];
      const imgSrc = img ? img.src : '';
      shipsHTML += `
        <div class="shm-ship-card" onclick="openShipDetail('${type}')">
          <img alt="" style="${mktThumbStyle(type, 50, 36)}" src="${imgSrc}">
          <div class="shm-ship-info">
            <div class="shm-ship-name">${def.name}</div>
            <div class="shm-ship-price">${shipPriceLineHTML(type)}</div>
          </div>
          <span class="shm-ship-arrow">›</span>
        </div>`;
    });
  }

  let forSaleSection = `
    <div class="shm-section-header" onclick="toggleForSaleSection()">
      <span class="shm-section-arrow ${_forSaleOpen?'open':''}" id="forSaleArrow">▼</span>
      <span class="shm-section-title">شراء سفينة</span>
    </div>`;
  if(_forSaleOpen) forSaleSection += shipsHTML;

  // Sell button
  const sellBtn = `<button class="shm-act-btn" onclick="openRentShipPage()"><span class="shm-act-lbl">استئجار سفينة</span><span class="shm-act-arr">›</span></button>` +
    `<button class="shm-act-btn" onclick="openSellShipMenu(false)"><span class="shm-act-lbl">بيع سفينة</span><span class="shm-act-arr">›</span></button>`;

  const backBtnHTML = `<div class="shm-back-wrap" style="position:sticky;bottom:0;"><button onclick="showScreen('mainScreen')" class="shm-back-btn">← عودة</button></div>`;

  return levelSection + forSaleSection + sellBtn + backBtnHTML;
}

function toggleShopSection() {
  _shopOpen = !_shopOpen;
  openMarket();
}
function toggleForSaleSection() {
  _forSaleOpen = !_forSaleOpen;
  openMarket();
}

function confirmUpgradeMarket() {
  document.getElementById('sbcTitle').textContent = 'هل تريد الترقية؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';upgradeMarketLevel()" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function upgradeMarketLevel() {
  if(STATE.marketLevel >= LEVEL_SHIPS.length) return;
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  overlay.style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('upgradeMarketLevel', 'europe-west1', {});
    hideFullLoadingOverlay();
    STATE.coins = result.newCoins;
    STATE.marketLevel = result.newLevel;
    updateCoinHud();
    document.getElementById('sbcTitle').innerHTML = 'تمت الترقية! المستوى <span style="color:#2ecc71;font-weight:bold;">' + STATE.marketLevel + '</span>';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openMarket()" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    overlay.style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('upgradeMarketLevel failed:', err);
    const msg = (err && /Insufficient/i.test(err.message)) ? 'رصيد غير كافٍ' : 'تعذر إتمام الترقية ❌';
    document.getElementById('sbcTitle').textContent = msg;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div></div>`;
    overlay.style.display = 'flex';
  }
}


function openShipDetail(type) {
  const def = BOAT_TYPES[type];
  const img = boatImages[type];
  const imgSrc = img ? img.src : '';
  const tripMin = getBoatFishingTime(type) ? (getBoatFishingTime(type)/60000).toFixed(1) : 'سريع';

  const body = document.getElementById('mktBody');
  body.innerHTML = `
    <div style="background:#F2E9D8;min-height:100%;">
      <div class="shm-page-header">
        <button onclick="openMarket()">←</button>
        <span>تفاصيل السفينة</span>
        <span style="width:44px;"></span>
      </div>
      <div class="shm-detail-img-wrap">
        <img alt="" src="${imgSrc}" style="width:140px;height:auto;object-fit:contain;">
      </div>
      <div class="shm-detail-card">
        <div style="direction:rtl;">
          <div class="shm-detail-stat"><span>النوع</span><b>${def.name}</b></div>
          <div class="shm-detail-stat"><span>القدرة</span><b>${def.capacity.toLocaleString('en-US')}</b></div>
          <div class="shm-detail-stat"><span>سرعة الصيد</span><b>${tripMin}</b></div>
          <div class="shm-detail-stat"><span>السعر</span><b>${shipPriceLineHTML(type)}</b></div>
        </div>
      </div>
      ${['researchCenter','dredger','ambush'].includes(type) ? `<div class="shm-detail-note">يمكن لهذه السفينة العمل مع بعض السفن الأخرى للحصول على أسماك خاصه</div>` : ''}
      <button class="shm-buy-btn" onclick="buyBoatFromMarket('${type}')">${SHIP_BALANCE_PRICES[type] ? 'شراء بالذهب' : 'شراء'}</button>
      ${shipBalanceBuyButtonHTML(type, false)}
      <div class="shm-back-wrap">
        <button onclick="openMarket()" class="shm-back-btn">← عودة</button>
      </div>
    </div>`;
}

function buyBoatFromMarket(type) {
  const def = BOAT_TYPES[type];
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  const btns = document.getElementById('sbcBtns');

  if(STATE.boats.length >= 3) {
    document.getElementById('sbcTitle').textContent = 'الأسطول ممتلئ!';
    btns.innerHTML = `
      <div style="margin:0 10px 10px;">
        <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openSellShipMenu(false)" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">بيع سفينة</div>
        <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
      </div>`;
    overlay.style.display = 'flex';
    return;
  }

  if(STATE.coins < def.cost) {
    document.getElementById('sbcTitle').textContent = 'رصيد غير كافٍ';
    btns.innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div></div>`;
    overlay.style.display = 'flex';
    return;
  }

  document.getElementById('sbcTitle').textContent = 'هل تود الشراء';
  btns.innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="confirmBuyBoat('${type}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">موافق</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  overlay.style.display = 'flex';
}

async function confirmBuyBoat(type) {
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  if(STATE.boats.length >= 3) { overlay.style.display = 'none'; return; }
  overlay.style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('buyBoat', 'europe-west1', { boatType: type });
    hideFullLoadingOverlay();
    STATE.coins = result.newCoins;
    if (!STATE.boats.some(b => String(b.id) === String(result.boat.id))) STATE.boats.push(result.boat);
    updateCoinHud();
    renderBoats();
    updateHudSlots();
    showScreen('mainScreen');
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('buyBoat failed:', err);
    const msg = (err && /Insufficient/i.test(err.message)) ? 'رصيد غير كافٍ' : 'تعذر إتمام عملية الشراء ❌';
    document.getElementById('sbcTitle').textContent = msg;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">${sbcRow('', 'حسناً', true)}</div>`;
    overlay.style.display = 'flex';
  }
}

// ══ v192: استئجار سفينة (ship rental) ══════════════════════════════
// Rented ships use one of the 3 fleet slots, last 24 hours, can't be sold or
// upgraded and earn no gems. When the time ends the ship is removed; a trip
// still running keeps the fish caught up to that moment (server decides).
// Rentable ships and prices are set by the administration and loaded from the server.
let RENT_SHIPS = [];
async function loadRentShips() {
  try { const list = await window.onlineRequest('getRentals'); RENT_SHIPS = (Array.isArray(list) ? list : []).filter(o => BOAT_TYPES[o.type]); }
  catch (e) {}
  return RENT_SHIPS;
}
function rentLeftText(boat) {
  const ms = Math.max(0, (boat && boat.rentUntil ? boat.rentUntil : 0) - Date.now());
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return h + ':' + String(m).padStart(2, '0');
}
function rentLeftLineHTML(boat) {
  if (!boat || !boat.rentUntil) return '';
  return `<div style="font-size:12px;color:#c8920a;margin-top:4px;">مستأجرة — المتبقي <span style="direction:ltr;unicode-bidi:isolate;">${rentLeftText(boat)}</span></div>`;
}
function rentTripText(type) {
  const min = Math.round(getBoatFishingTime(type) / 60000);
  const h = Math.floor(min / 60), m = min % 60;
  return h ? (h + ' ساعة' + (m ? ' و ' + m + ' دقيقة' : '')) : (m + ' دقيقة');
}
function rentPriceLineHTML(o) {
  const gold = o.gold ? `<span style="display:inline-flex;align-items:center;gap:4px;">${o.gold.toLocaleString('en-US')} <img alt="" src="${_goldIconSrc()}" style="width:15px;height:15px;object-fit:contain;"></span>` : '';
  const bal = o.balance ? `<span style="display:inline-flex;align-items:center;gap:4px;">${o.balance} <img alt="" src="${BALANCE_ICON_IMG}" style="height:17px;width:auto;object-fit:contain;"></span>` : '';
  return `<span style="display:inline-flex;align-items:center;gap:10px;direction:rtl;">${gold}${gold && bal ? '<span style="opacity:.5;">|</span>' : ''}${bal}</span>`;
}
// Rentals of this type the player has right now, soonest ending first.
function activeRentalsOf(type) {
  return STATE.boats.filter(b => b.type === type && b.rentUntil && b.rentUntil > Date.now())
    .sort((a, b) => a.rentUntil - b.rentUntil);
}
// Ship picture drawn the same way as on the ocean (glow included).
function rentShipPicHTML(type, css) {
  return `<canvas data-rent-type="${type}" class="rent-ship-pic" style="${css}"></canvas>`;
}
// Same glow as drawBoat, with room around the ship so the glow isn't cut off.
function drawRentShipPics() {
  document.querySelectorAll('#mktBody canvas.rent-ship-pic').forEach(c => {
    try {
      const type = c.dataset.rentType, img = boatImages[type];
      if (!img || !img.naturalWidth) { setTimeout(drawRentShipPics, 300); return; }
      const glow = window.SHIP_GLOW_CONFIG[type];
      const pad = glow ? Math.ceil((glow.blur || 0) + Math.max(Math.abs(glow.offsetX || 0), Math.abs(glow.offsetY || 0))) : 0;
      c.width = img.width + pad * 2; c.height = img.height + pad * 2;
      const ctx = c.getContext('2d');
      if (glow && glow.blur > 0) {
        ctx.save();
        ctx.shadowColor = glow.color; ctx.shadowBlur = glow.blur;
        ctx.shadowOffsetX = glow.offsetX || 0; ctx.shadowOffsetY = glow.offsetY || 0;
        ctx.globalAlpha = glow.opacity != null ? glow.opacity : 1;
        for (let i = 0; i < (glow.passes || 3); i++) ctx.drawImage(img, pad, pad);
        ctx.restore();
      }
      ctx.drawImage(img, pad, pad);
    } catch (e) {}
  });
}
async function openRentShipPage() {
  const body = document.getElementById('mktBody');
  await loadRentShips();
  const cards = !RENT_SHIPS.length ? '<div class="shm-detail-note" style="text-align:center;">لا توجد سفن متاحة للاستئجار حالياً</div>' : RENT_SHIPS.map(o => {
    const def = BOAT_TYPES[o.type];
    const img = boatImages[o.type];
    const line = rentPriceLineHTML(o);
    return `
      <div class="shm-ship-card" onclick="openRentShipDetail('${o.type}')">
        ${rentShipPicHTML(o.type, mktThumbStyle(o.type, 56, 42))}
        <div class="shm-ship-info">
          <div class="shm-ship-name">${def.name}</div>
          <div class="shm-ship-price">${line}</div>
        </div>
        <span class="shm-ship-arrow">›</span>
      </div>`;
  }).join('');
  body.innerHTML = `
    <div style="background:#F2E9D8;min-height:100%;">
      <div class="shm-page-header">
        <button onclick="openMarket()">←</button>
        <span>استئجار سفينة</span>
        <span style="width:44px;"></span>
      </div>
      <div class="shm-detail-note" style="text-align:center;">السفينة المستأجرة تبقى معك 24 ساعة ثم تتحول إلى قارب</div>
      ${cards}
      <div class="shm-back-wrap">
        <button onclick="openMarket()" class="shm-back-btn">← عودة</button>
      </div>
    </div>`;
  drawRentShipPics();
}
function openRentShipDetail(type) {
  const o = RENT_SHIPS.find(x => x.type === type);
  const def = BOAT_TYPES[type];
  if (!o || !def) return;
  const img = boatImages[type];
  const goldIcon = `<img alt="" src="${_goldIconSrc()}" style="width:16px;height:16px;object-fit:contain;vertical-align:middle;">`;
  const mine = activeRentalsOf(type);
  const haveNote = mine.length
    ? `<div class="shm-detail-note" style="text-align:center;">لديك ${mine.length} مستأجرة — أقرب انتهاء بعد <b style="direction:ltr;unicode-bidi:isolate;">${rentLeftText(mine[0])}</b></div>`
    : '';
  const buttons = haveNote +
    (o.gold ? `<button class="shm-buy-btn" onclick="startRentShip('${type}','gold')">استئجار بالذهب ${o.gold.toLocaleString('en-US')} ${goldIcon}</button>` : '') +
    (o.balance ? `<button style="${SHIP_BAL_BTN_STYLE}" onclick="startRentShip('${type}','balance')">استئجار بالرصيد <img alt="" src="${BALANCE_ICON_IMG}" style="height:22px;width:auto;object-fit:contain;"> ${o.balance}</button>` : '');
  document.getElementById('mktBody').innerHTML = `
    <div style="background:#F2E9D8;min-height:100%;">
      <div class="shm-page-header">
        <button onclick="openRentShipPage()">←</button>
        <span>تفاصيل السفينة</span>
        <span style="width:44px;"></span>
      </div>
      <div class="shm-detail-img-wrap">
        ${rentShipPicHTML(type, 'width:180px;height:auto;')}
      </div>
      <div class="shm-detail-card">
        <div style="direction:rtl;">
          <div class="shm-detail-stat"><span>النوع</span><b>${def.name}</b></div>
          <div class="shm-detail-stat"><span>القدرة</span><b>${def.capacity.toLocaleString('en-US')}</b></div>
          <div class="shm-detail-stat"><span>سرعة الصيد</span><b>${rentTripText(type)}</b></div>
          <div class="shm-detail-stat"><span>مدة الاستئجار</span><b>24 ساعة</b></div>
          <div class="shm-detail-stat"><span>السعر</span><b>${rentPriceLineHTML(o)}</b></div>
        </div>
      </div>
      <div class="shm-detail-note">لا يمكن بيع أو ترقية السفينة المستأجرة</div>
      ${buttons}
      <div class="shm-back-wrap">
        <button onclick="openRentShipPage()" class="shm-back-btn">← عودة</button>
      </div>
    </div>`;
  drawRentShipPics();
}
function startRentShip(type, currency) {
  const o = RENT_SHIPS.find(x => x.type === type);
  const def = BOAT_TYPES[type];
  if (!o || !def) return;
  if (STATE.boats.length >= 3) {
    document.getElementById('sbcTitle').textContent = 'الأسطول ممتلئ!';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">
      ${sbcRow('openSellShipMenu(false)', 'بيع سفينة')}
      ${sbcRow('', 'إلغاء', true)}</div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
    return;
  }
  const price = currency === 'balance' ? o.balance : o.gold;
  if (currency === 'balance') { if ((STATE.balance || 0) < price) { showInsufficientBalancePopup(); return; } }
  else if ((STATE.coins || 0) < price) { _sbcOk('رصيد غير كافٍ'); return; }
  const icon = currency === 'balance'
    ? `<img alt="" src="${BALANCE_ICON_IMG}" style="height:18px;width:auto;vertical-align:middle;">`
    : `<img alt="" src="${_goldIconSrc()}" style="width:15px;height:15px;object-fit:contain;vertical-align:middle;">`;
  document.getElementById('sbcTitle').innerHTML = `هل تريد استئجار ${def.name} لمدة 24 ساعة مقابل <span style="color:#c8920a;font-weight:bold;">${price.toLocaleString('en-US')}</span> ${icon}؟`;
  document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">
    ${sbcRow(`doRentShip('${type}','${currency}')`, 'موافق')}
    ${sbcRow('', 'إلغاء', true)}</div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}
async function doRentShip(type, currency) {
  if (STATE.boats.length >= 3) return;
  showFullLoadingOverlay();
  try {
    const res = await oaCallFunction('rentShip', 'europe-west1', { shipType: type, currency });
    hideFullLoadingOverlay();
    if (typeof res.newCoins === 'number') STATE.coins = res.newCoins;
    if (typeof res.newBalance === 'number') STATE.balance = res.newBalance;
    applyReturnedRentals(res.returned || [], true);
    const boat = Object.assign({}, res.boat, { id: Number(res.boat.id), interval: null, rentUntil: res.rentUntil });
    STATE.boats.push(boat);
    updateCoinHud();
    renderBoats();
    updateHudSlots();
    showScreen('mainScreen');
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('rentShip failed:', err);
    const m = (err && err.message) || '';
    _sbcOk(/[\u0600-\u06ff]/.test(m) ? m : /Fleet is full/i.test(m) ? 'الأسطول ممتلئ!'
      : /Insufficient/i.test(m) ? 'رصيد غير كافٍ'
      : 'تعذر إتمام الاستئجار ❌');
  }
}
// Removes returned rentals locally and credits the fish the server kept.
function applyReturnedRentals(list, silent) {
  if (!list || !list.length) return;
  const lines = [];
  list.forEach(r => {
    const idx = STATE.boats.findIndex(b => String(b.id) === String(r.boatId));
    const boat = idx >= 0 ? STATE.boats[idx] : null;
    const name = (BOAT_TYPES[r.type] || (boat && BOAT_TYPES[boat.type]) || {}).name || 'السفينة';
    if (boat) {
      if (boat.interval) { clearInterval(boat.interval); boat.interval = null; }
      const net = document.getElementById('net_' + boat.id); if (net) net.remove();
      // v197: the server puts a regular boat in the rented ship's slot
      if (r.replacement) STATE.boats.splice(idx, 1, Object.assign({}, r.replacement, { id: Number(r.replacement.id), interval: null, rentUntil: null }));
      else STATE.boats.splice(idx, 1);
    } else if (r.replacement && !STATE.boats.some(b => String(b.id) === String(r.replacement.id))) {
      STATE.boats.push(Object.assign({}, r.replacement, { id: Number(r.replacement.id), interval: null, rentUntil: null }));
    }
    let line = `انتهت مدة استئجار ${name}` + (r.replacement ? ' وتم استبدالها بقارب' : '');
    if (r.caught > 0 && r.fishType) {
      STATE[r.fishType] = r.newQty;
      if (r.fishType === 'sardines') STATE.sardinesFreshness = r.freshness;
      else { if (!STATE.freshness) STATE.freshness = {}; STATE.freshness[r.fishType] = r.freshness; }
      STATE.discovered.add(r.fishType);
      const fi = (typeof FISH_INFO !== 'undefined' && FISH_INFO[r.fishType]) || {};
      line += ` — حصلت على ${r.caught.toLocaleString('en-US')} ${fi.name || ''}`;
    }
    lines.push(line);
  });
  STATE._fishLocalUntil = Date.now() + 1500;
  renderBoats();
  updateHudSlots();
  updateCoinHud();
  if (!silent) { _sbcOk(''); document.getElementById('sbcTitle').innerHTML = lines.map(l => oaEsc(l)).join('<br>'); }
}
let _rentReturnBusy = false, _rentRetryAt = 0;
async function checkRentalExpiry(force) {
  if (typeof STATE === 'undefined' || !STATE._serverLoaded || !STATE.boats || _rentReturnBusy) return;
  if (typeof oaCallFunction !== 'function' || !window.oaAuth || !window.oaAuth.idToken) return;
  const now = Date.now();
  if (!STATE.boats.some(b => b.rentUntil && b.rentUntil <= now)) return;
  if (!force && now < _rentRetryAt) return;
  _rentReturnBusy = true;
  try {
    const res = await oaCallFunction('returnRentedShips', 'europe-west1', {});
    const list = (res && res.returned) || [];
    if (list.length) applyReturnedRentals(list, false);
    else _rentRetryAt = Date.now() + 60000; // phone clock ahead of the server — try again in a minute
  } catch (err) {
    console.error('returnRentedShips failed:', err);
    _rentRetryAt = Date.now() + 30000;
  } finally { _rentReturnBusy = false; }
}
// v197: once per session, repair ship ids the server stored wrongly (a rented
// ship's number id, or "NaN" left by an older version after a reload) — a
// broken id stopped attacks on that ship from landing.
let _oaShipIdsChecked = false;
async function oaFixShipIds() {
  if (_oaShipIdsChecked || typeof STATE === 'undefined' || !STATE._serverLoaded || !window.oaAuth || !window.oaAuth.idToken) return;
  _oaShipIdsChecked = true;
  try {
    const res = await oaCallFunction('fixShipIds', 'europe-west1', {});
    if (!res || !res.fixed || !res.boats) return;
    const taken = new Set(STATE.boats.filter(b => res.boats.some(r => String(r.id) === String(b.id))).map(b => String(b.id)));
    STATE.boats.forEach(b => {
      if (taken.has(String(b.id))) return;
      const m = res.boats.find(r => r.type === b.type && !taken.has(String(r.id)));
      if (m) { taken.add(String(m.id)); b.id = Number(m.id); }
    });
    renderBoats();
    if (typeof window.oaSyncBoats === 'function') window.oaSyncBoats();
  } catch (e) { /* The server owns ship ids; a failed check must not retry every 5s with a full reload. */ }
}
setInterval(oaFixShipIds, 5000);
setInterval(() => { if (!document.hidden) checkRentalExpiry(false); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkRentalExpiry(false); });

let _sellShipFromTribe = false;

function openSellShipMenu(fromTribe) {
  if(typeof fromTribe === 'boolean') _sellShipFromTribe = fromTribe;
  const body = document.getElementById(_sellShipFromTribe ? 'tribeDataBody' : 'mktBody');
  const backAction = _sellShipFromTribe ? "openTribeTab('private')" : 'openMarket()';
  if(STATE.boats.length === 0) {
    body.innerHTML = `
      <div style="background:#F2E9D8;min-height:100%;">
        <div class="shm-page-header">
          <button onclick="${backAction}">←</button>
          <span>بيع سفينة</span>
          <span style="width:44px;"></span>
        </div>
        <div class="shm-detail-note" style="text-align:center;">لا توجد سفن للبيع</div>
        <div class="shm-back-wrap">
          <button onclick="${backAction}" class="shm-back-btn">← عودة</button>
        </div>
      </div>`;
    if(_sellShipFromTribe) showScreen('tribeDataScreen');
    return;
  }
  const rows = STATE.boats.map(b => {
    const def = BOAT_TYPES[b.type];
    const img = boatImages[getBoatImageKey(b)];
    const statusClass = b.fishing ? 'fishing' : 'idle';
    const statusLabel = b.fishing ? 'صيد' : 'خامل';
    const activeEffects = getActiveEffects(b);
    const effectsHtml = activeEffects.length
      ? `<div class="effects-row" style="flex-direction:column;align-items:center;justify-content:center;margin-inline-start:6px;">${buildActiveEffectsOnly(b)}</div>`
      : '';
    return `<div class="shm-sell-row" onclick="confirmSellShip('${b.id}')">
      <img alt="" style="${mktThumbStyle(b.type, 60, 40)}" src="${img?img.src:''}">
      ${effectsHtml}
      <div class="shm-sell-info">
        ${b.rentUntil ? `<span class="shm-status-pill idle">مستأجرة</span>` : ''}
        <span class="shm-status-pill ${statusClass}">${statusLabel}</span>
        <span class="shm-sell-name">${def.name}</span>
      </div>
    </div>`;
  }).join('');

  body.innerHTML = `
    <div style="background:#F2E9D8;min-height:100%;">
      <div class="shm-page-header">
        <button onclick="${backAction}">←</button>
        <span>بيع سفينة</span>
        <span style="width:44px;"></span>
      </div>
      ${rows}
      <div class="shm-back-wrap">
        <button onclick="${backAction}" class="shm-back-btn">← عودة</button>
      </div>
    </div>`;
  if(_sellShipFromTribe) showScreen('tribeDataScreen');
}

function confirmSellShip(id) {
  const boat = STATE.boats.find(b => String(b.id) === String(id));
  if(!boat) return;
  if(STATE.boats.length <= 1) {
    document.getElementById('sbcTitle').textContent = 'لا يمكن البيع (يجب أن تكون لديك سفينة واحدة على الأقل)';
    document.getElementById('sbcBtns').innerHTML = `
      <div style="margin:0 10px 10px;">
        <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div>
      </div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
    return;
  }
  // v202: a rented ship can be sold, but it pays nothing
  document.getElementById('sbcTitle').innerHTML = `هل تريد بيع ${BOAT_TYPES[boat.type].name} مقابل <span style="color:#c8920a;font-weight:bold;">${(boat.rentUntil ? 0 : shipSellPrice(boat.type)).toLocaleString('en-US')}</span> <img alt="" src="${_goldIconSrc()}" style="width:18px;height:18px;object-fit:contain;vertical-align:middle;">؟`;
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="doSellShipServer('${id}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">موافق</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function doSellShipFromMarket(id) {
  const idx = STATE.boats.findIndex(b => String(b.id) === String(id));
  if(idx === -1) return;
  const boat = STATE.boats[idx];
  const def = BOAT_TYPES[boat.type];
  const price = Math.floor(def.cost * 0.25);
  if(boat.interval) clearInterval(boat.interval);
  STATE.boats.splice(idx, 1);
  STATE.coins += price;
  updateCoinHud();
  renderBoats();
  updateHudSlots();
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  if(_sellShipFromTribe) { openTribeTab('private'); } else { openMarket(); }
}


// ══ FISH PRICE ENGINE ══════════════════════════════════════
const FISH_PRICE_KEYS = ['sardines','salmon','carp','cod','sawfish','wildfish','longnose','predatoreel','tuna','squid','sturgeon','shrimp','hamour','oyster','lobster','shark','crab','silver','shour','seaSnake','seahorse','chinesewhale','deepmonster','japaneseSpiderCrab','piranha','flowerhorn','mosesSole','marlin','killerWhale','dolphin','abalone','seahorseRare','octopus','seaUrchin','humpbackWhale','dugong','dragonFish','mackerel','mexicanFish','arowana','krill','molamola','leapingTuna','starfish','jellyfish','flatfish','seaDevil','kingfish','giantMackerel'];

// Deterministic hash-based pseudo-random generator: same input always gives same output.
function seededRandom01(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

// Fixed price for a given fish at a given hour-of-day (0-23). Same hour always
// gives the same price, every day, forever — but adjacent hours are independent
// so the price can jump sharply up or down from one hour to the next.
function getFixedFishPrice(fishKey, hour) {
  const min = STATE[fishKey + 'PriceMin'];
  const max = STATE[fishKey + 'PriceMax'];
  const r = seededRandom01(fishKey + '_h' + hour);
  return +(min + r * (max - min)).toFixed(2);
}

// Build the full fixed 24-hour price cycle for a fish (hour 0 through 23).
function buildFixedPriceHistory(fishKey) {
  const arr = [];
  for (let h = 0; h < 24; h++) arr.push(getFixedFishPrice(fishKey, h));
  return arr;
}

// Prices change on the hour (deterministic schedule), so every fish shares the same countdown.
function getMinutesToNextHour() {
  const now = new Date();
  const msLeft = (60 - now.getMinutes()) * 60000 - now.getSeconds() * 1000;
  const mins = Math.max(1, Math.ceil(msLeft / 60000));
  if(mins >= 60) return Math.floor(mins/60) + ' ساعة ' + (mins%60) + ' دقيقة';
  return mins + ' دقيقة';
}

function initPriceEngine() {
  updateFishPrices();
  // Check every minute for the hour to roll over
  setInterval(updateFishPrices, 60 * 1000);
}

function getPriceHour() { return (new Date().getUTCHours() + 3) % 24; }  // Riyadh time, same as the server
function updateFishPrices() {
  const hour = getPriceHour();
  if (STATE._lastPriceHour !== hour) {
    FISH_PRICE_KEYS.forEach(key => {
      STATE[key + 'Price'] = getFixedFishPrice(key, hour);
      STATE[key + 'PriceHistory'] = buildFixedPriceHistory(key);
    });
    STATE._lastPriceHour = hour;
  }

  applyFreshnessDecay();
}

// Freshness drops 1% per hour of REAL time for every fish in the warehouse.
// It's computed from timestamps (not from how many timer ticks happened), so it
// keeps counting while the tab is in the background or the phone is locked;
// time with the game closed is applied at login (see oaSyncRealEconomy).
// At 0% the stack spoils, same as before.
var FRESHNESS_DROP_PER_MIN = 1 / 60;
function applyFreshnessDecay(nowMs, sinceMs) {
  nowMs = nowMs || Date.now();
  const since = (sinceMs != null) ? sinceMs : STATE._freshDecayTs;
  STATE._freshDecayTs = nowMs;
  if (!since || nowMs <= since) return;
  const drop = ((nowMs - since) / 60000) * FRESHNESS_DROP_PER_MIN;
  if (!STATE.freshness) STATE.freshness = {};
  ALL_FISH_KEYS_FOR_TASKS.forEach(k => {
    if (!(STATE[k] > 0)) return;
    const cur = (k === 'sardines') ? STATE.sardinesFreshness : (STATE.freshness[k] !== undefined ? STATE.freshness[k] : 100);
    const next = Math.max(0, cur - drop);
    if (next <= 0) {
      STATE[k] = 0;
      if (k === 'sardines') STATE.sardinesFreshness = 100; else STATE.freshness[k] = 100;
    } else if (k === 'sardines') STATE.sardinesFreshness = next;
    else STATE.freshness[k] = next;
  });
}

function getSardineNextBidTime() {
  return getMinutesToNextHour();
}

function getSalmonNextBidTime() {
  return getMinutesToNextHour();
}

function getCarpNextBidTime() {
  return getMinutesToNextHour();
}

function getCodNextBidTime() {
  return getMinutesToNextHour();
}

function getTunaNextBidTime() {
  return getMinutesToNextHour();
}

function getSquidNextBidTime() {
  return getMinutesToNextHour();
}

function getSturgeonNextBidTime() {
  return getMinutesToNextHour();
}

function getShrimpNextBidTime() {
  return getMinutesToNextHour();
}

function getHamourNextBidTime() {
  return getMinutesToNextHour();
}

function getOysterNextBidTime() {
  return getMinutesToNextHour();
}

function getLobsterNextBidTime() {
  return getMinutesToNextHour();
}

function getSharkNextBidTime() {
  return getMinutesToNextHour();
}

function getCrabNextBidTime() {
  return getMinutesToNextHour();
}

function getSilverNextBidTime() {
  return getMinutesToNextHour();
}

function getShourNextBidTime() {
  return getMinutesToNextHour();
}

function getSeaSnakeNextBidTime() {
  return getMinutesToNextHour();
}

function getSeahorseNextBidTime() {
  return getMinutesToNextHour();
}

function getChinesewhaleNextBidTime() {
  return getMinutesToNextHour();
}

function getDeepmonsterNextBidTime() {
  return getMinutesToNextHour();
}

const OTHER_FISH_KEYS = ['shrimp','sturgeon','oyster','salmon','hamour','deepmonster','seahorse','chinesewhale','cod','sawfish','wildfish','longnose','predatoreel','seaSnake','carp','shark','squid','tuna','silver','shour','lobster','crab','molamola','leapingTuna','starfish','jellyfish','flatfish','seaDevil','kingfish','giantMackerel'];

function getFreshness(key) {
  if(key === 'sardines') return STATE.sardinesFreshness;
  return (STATE.freshness && STATE.freshness[key] !== undefined) ? STATE.freshness[key] : 100;
}

function addFishGeneric(key, amount) {
  applyFreshnessDecay();
  if(!STATE.freshness) STATE.freshness = {};
  const cur = STATE[key] || 0;
  if(cur === 0) {
    STATE[key] = amount;
    STATE.freshness[key] = 100;
  } else {
    const totalOld = cur;
    const totalNew = amount;
    const total = totalOld + totalNew;
    const oldFresh = STATE.freshness[key] !== undefined ? STATE.freshness[key] : 100;
    STATE.freshness[key] = ((totalOld * oldFresh) + (totalNew * 100)) / total;
    STATE[key] = total;
  }
}

// Sends a catch to the server (it owns the fish stock). The local add has
// already happened for instant display; the server's answer replaces it.
function oaAddFishServer(key, qty) {
  if (!(qty > 0) || typeof oaCallFunction !== 'function') return;
  STATE._fishLocalUntil = Date.now() + 10000;
  oaCallFunction('addFish', 'europe-west1', { key, qty })
    .then(r => {
      if (!r || r.key !== key) return;
      STATE[key] = r.newQty;
      if (key === 'sardines') STATE.sardinesFreshness = r.freshness;
      else { if (!STATE.freshness) STATE.freshness = {}; STATE.freshness[key] = r.freshness; }
      STATE._fishLocalUntil = Date.now() + 1500;
      if (typeof updateCoinHud === 'function') updateCoinHud();
    })
    .catch(err => console.error('addFish failed:', err));
}

function addSardines(amount) {
  applyFreshnessDecay();
  if(STATE.sardines === 0) {
    STATE.sardines = amount;
    STATE.sardinesFreshness = 100;
  } else {
    // Weighted average freshness
    const totalOld = STATE.sardines;
    const totalNew = amount;
    const total = totalOld + totalNew;
    STATE.sardinesFreshness = ((totalOld * STATE.sardinesFreshness) + (totalNew * 100)) / total;
    STATE.sardines = total;
  }
}


function buildPriceChart(history, minP, maxP) {
  // history is the full fixed 24-hour cycle (index 0 = hour 0 ... index 23 = hour 23).
  const nowHour = getPriceHour();
  const traderMode = isFishTraderActive();
  const data = [];
  const xLabels = [];
  let xScaleMin, xScaleMax;

  if(traderMode) {
    // Fish trader active: show a 20-hour forecast starting from the current hour.
    for(let i = 0; i < 20; i++) {
      const h = (nowHour + i) % 24;
      data.push(history[h]);
      xLabels.push(i === 0 ? 'الآن' : (i % 4 === 0 ? '+' + i : ''));
    }
    xScaleMin = 0;
    xScaleMax = data.length - 1;
  } else {
    // Default: last 20 hours ENDING at the current real-world hour (no future hours).
    for(let i = 20; i >= 0; i--) {
      const h = (nowHour - i + 24) % 24;
      data.push(history[h]);
    }
    for(let i = 0; i < data.length; i++) {
      const rel = -(data.length - 1 - i); // -20 ... 0
      xLabels.push(rel % 4 === 0 ? rel : '');
    }
    xScaleMin = -20;
    xScaleMax = 4; // reserve empty space past the current price, up to the "4" tick
  }

  const W = 360, H = 150;
  const padL = 38, padB = 30, padT = 18, padR = 24;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  // Y grid lines
  const ySteps = [minP, (minP+maxP)/2, maxP];
  const yLines = ySteps.map(v => {
    const y = padT + innerH - ((v - minP) / (maxP - minP)) * innerH;
    return `<line x1="${padL}" y1="${y}" x2="${W-padR}" y2="${y}" stroke="#e3e3e3" stroke-width="1"/>
            <text x="${padL-4}" y="${y+4}" text-anchor="end" font-size="9" fill="#888">${v.toFixed(1)}</text>`;
  }).join('');


  // Plot points and line (positioned on a continuous hour scale, not just by index,
  // so the default view can reserve empty space between the current price and the
  // "+4" tick, matching the reference layout).
  const pts = data.map((p, i) => {
    const rel = traderMode ? i : -(data.length - 1 - i);
    const x = padL + ((rel - xScaleMin) / (xScaleMax - xScaleMin)) * innerW;
    const y = padT + innerH - ((p - minP) / (maxP - minP)) * innerH;
    return { x, y, p, rel };
  });

  const polyline = pts.map(p => `${p.x},${p.y}`).join(' ');

  // Price points: a dot on every hour plus its value written next to it
  // (staggered above/below so neighboring labels don't collide), with the
  // current price highlighted so anyone can read it at a glance.
  const dotsAndLabels = pts.map((p, i) => {
    const isCurrent = traderMode ? i === 0 : i === pts.length - 1;
    const r = isCurrent ? 4 : 2.6;
    const fill = isCurrent ? '#e25822' : '#1a4aaa';
    let lbl = '';
    if (maxP > minP) {
      // Two staggered rows above the points keep every value readable without
      // colliding with the line or the neighboring label.
      let ly = (i % 2 === 0) ? p.y - 8 : p.y - 17;
      if (ly < padT + 2) ly = p.y + 14;
      lbl = `<text x="${p.x}" y="${ly}" text-anchor="middle" font-size="7.5" font-weight="${isCurrent ? 'bold' : 'normal'}" fill="${isCurrent ? '#b34212' : '#333'}">${p.p.toFixed(1)}</text>`;
    }
    return `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${fill}"/>${lbl}`;
  }).join('');


  // Vertical grid lines + X axis labels — only where a label is actually set
  // (empty string ('') means "skip this tick", used to space labels every 4
  // hours instead of cluttering every single hour).
  let xGridLines = '';
  let xAxisLabels = '';
  pts.forEach((p, i) => {
    if (xLabels[i] === '' || xLabels[i] === undefined) return;
    xGridLines += `<line x1="${p.x}" y1="${padT}" x2="${p.x}" y2="${H-padB}" stroke="#e3e3e3" stroke-width="1"/>`;
    xAxisLabels += `<text x="${p.x}" y="${H-padB+14}" text-anchor="middle" font-size="9" fill="#888">${xLabels[i]}</text>`;
  });

  // The "+4" tick past the current price is reserved empty space (no data point
  // there) — draw its gridline/label manually.
  let extraTick = '';
  if (!traderMode) {
    const exX = padL + ((4 - xScaleMin) / (xScaleMax - xScaleMin)) * innerW;
    extraTick = `<line x1="${exX}" y1="${padT}" x2="${exX}" y2="${H-padB}" stroke="#e3e3e3" stroke-width="1"/>
                 <text x="${exX}" y="${H-padB+14}" text-anchor="middle" font-size="9" fill="#888">4</text>`;
  }

  return `<svg width="100%" viewBox="0 0 ${W} ${H}" style="border:1.5px solid #3a7fd4;border-radius:6px;background:#f8faff;">
    ${yLines}
    ${xGridLines}
    ${extraTick}
    <!-- Axes -->
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H-padB}" stroke="#555" stroke-width="1.5"/>
    <line x1="${padL}" y1="${H-padB}" x2="${W-padR}" y2="${H-padB}" stroke="#555" stroke-width="1.5"/>
    <!-- Arrow heads -->
    <polygon points="${padL-4},${padT+6} ${padL+4},${padT+6} ${padL},${padT}" fill="#555"/>
    <polygon points="${W-padR-6},${H-padB-4} ${W-padR-6},${H-padB+4} ${W-padR},${H-padB}" fill="#555"/>
    <!-- Y label -->
    <text x="10" y="${padT + innerH/2}" text-anchor="middle" font-size="9" fill="#555" transform="rotate(-90,10,${padT+innerH/2})">السعر</text>
    <!-- X label -->
    <text x="${padL + innerW/2}" y="${H}" text-anchor="middle" font-size="9" fill="#555">الوقت</text>
    <!-- Line -->
    <polyline points="${polyline}" fill="none" stroke="#1a4aaa" stroke-width="2.5" stroke-linejoin="round"/>
    ${dotsAndLabels}
    ${xAxisLabels}
  </svg>`;
}

function updateHudSlots() {
  const row = document.getElementById('hudRow1');
  if (!row) return;
  const profile = row.querySelector('.hud-profile');
  const plate = row.querySelector('#usernamePlateImg');
  const plateText = row.querySelector('#usernamePlateText');
  row.innerHTML = '';
  if (profile) row.appendChild(profile);
  STATE.boats.forEach(boat => {
    const slot = document.createElement('div');
    slot.className = 'hud-slot';
    let dot;
    if (boat._stealing) {
      dot = '<div class="hud-dot yellow"></div>';
    } else if (boat.fishing) {
      dot = '<div class="hud-dot green"></div>';
    } else {
      dot = '<div class="hud-dot hidden"></div>';
    }
    slot.innerHTML = '<div class="hud-slot-box"><img alt="" src="' + SHIP_SLOT_IMG + '" style="width:90%;height:90%;object-fit:contain;"></div>' + dot;
    if (boat._stealing) {
      slot.style.cursor = 'pointer';
      slot.onclick = () => goToStealingShip(boat.id);
    }
    row.appendChild(slot);
  });
  if (plate) row.appendChild(plate);
  if (plateText) row.appendChild(plateText);
}

function goToStealingShip(myBoatId) {
  const myBoat = STATE.boats.find(b => String(b.id) === String(myBoatId));
  if (!myBoat || !myBoat._stealing) return;
  if (myBoat._stealTargetBotId != null) {
    openIsland(myBoat._stealTargetBotId);
  }
  const targetBoat = STATE._visitBoats && STATE._visitBoats.find(b => String(b.id) === String(myBoat._stealTargetId));
  if (targetBoat) {
    placeStealingBoatNextToTarget(myBoat, targetBoat);
  }
}
function updateUsernamePlateText(overrideName) {
  const el = document.getElementById('usernamePlateText');
  if (el) el.textContent = (overrideName != null ? overrideName : STATE.username) || '';
}
function renderUsernameMenuContent() {
  const menu = document.getElementById('usernameMenuDropdown');
  if (STATE._visiting) {
    let extraRow = '';
    if (STATE._visitingIsReal) {
      if (!STATE._visitingTribeId) {
        // Target has no tribe — only a tribe LEADER can send an invite
        // (kept consistent with every other membership-admin action —
        // join-request accept/decline, statement editing — being
        // leader-only). Hidden entirely for non-leaders rather than
        // shown-but-erroring.
        const myTribe = window._tribeData;
        if (myTribe && myTribe.isLeader) {
          extraRow = `<div class="unm-item" onclick="event.stopPropagation();closeUsernameMenu();inviteVisitedPlayerToTribe();">دعوة للقبيلة</div>`;
        }
      } else {
        extraRow = `<div class="unm-item" onclick="event.stopPropagation();closeUsernameMenu();viewVisitedPlayerTribe();">بيانات القبيلة</div>`;
      }
    }
    menu.innerHTML = `
      <div class="unm-item" onclick="event.stopPropagation();closeUsernameMenu();addFriend();">اضافة صديق</div>${extraRow}`;
  } else {
    menu.innerHTML = `
      <div class="unm-item" style="color:#000;" onclick="event.stopPropagation();closeUsernameMenu();openAccountSettings();">الملف الشخصي</div>
      <div class="unm-item" style="color:#000;" onclick="event.stopPropagation();closeUsernameMenu();openSettingsPage();">الإعدادات</div>`;
  }
}

function toggleUsernameMenu() {
  const menu = document.getElementById('usernameMenuDropdown');
  if (menu.style.display === 'block') {
    closeUsernameMenu();
  } else {
    renderUsernameMenuContent();
    document.getElementById('usernameMenuBackdrop').style.display = 'block';
    menu.style.display = 'block';
    requestAnimationFrame(() => {
      menu.style.transform = 'translateY(0)';
      menu.style.opacity = '1';
    });
  }
}

function showSbcMessage(text) {
  document.getElementById('sbcTitle').textContent = text;
  // The balance page (z 960) sits above this popup's normal layer (900),
  // so lift the message over it while that page is open (v104).
  const sbcOv = document.getElementById('shipBuyConfirmOverlay');
  const balOv = document.getElementById('balanceOverlay');
  if (balOv && balOv.style.display === 'flex') sbcOv.style.zIndex = '975';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;"><div onclick="var o=document.getElementById('shipBuyConfirmOverlay');o.style.display='none';o.style.zIndex='900';" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function addFriend() {
  // Friend requests only make sense for real Firestore-backed players —
  // bots have no account to send a request to.
  if (!STATE._visitingIsReal) {
    showSbcMessage('لا يمكن إضافة هذا اللاعب كصديق');
    return;
  }
  const targetUid = STATE._visitingBotId;
  const friendName = STATE._visitingRealName || 'لاعب';
  showFullLoadingOverlay();
  oaSendFriendRequest(targetUid)
    .then(() => {
      showSbcMessage('تم إرسال طلب صداقة إلى ' + friendName);
    })
    .catch(err => {
      console.error('sendFriendRequest failed:', err);
      const raw = (err && err.message) || '';
      const msg = raw.indexOf('already-exists') !== -1 || raw.toLowerCase().indexOf('already') !== -1
        ? 'طلب الصداقة مُرسل بالفعل أو أنتما صديقان'
        : 'تعذر إرسال طلب الصداقة';
      showSbcMessage(msg);
    })
    .finally(() => hideFullLoadingOverlay());
}

// Leader invites the currently-visited real player to their own tribe.
// Server-side (sendTribeInvite) re-checks leadership, target's tribe
// status, and member cap regardless of what the UI already gated on.
async function inviteVisitedPlayerToTribe() {
  if (!STATE._visitingIsReal) return;
  const targetUid = STATE._visitingBotId;
  const targetName = STATE._visitingRealName || 'لاعب';
  showFullLoadingOverlay();
  try {
    await oaSendTribeInvite(targetUid);
    hideFullLoadingOverlay();
    showSbcMessage('تم إرسال دعوة القبيلة إلى ' + targetName);
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('sendTribeInvite failed:', err);
    showSbcMessage(err.message || 'تعذر إرسال الدعوة');
  }
}

// Opens the visited player's tribe. If it's MY OWN tribe (visiting a
// teammate), open the real management screen instead of the read-only
// other-tribe view.
async function viewVisitedPlayerTribe() {
  const tribeId = STATE._visitingTribeId;
  if (!tribeId) return;
  if (tribeId === STATE.tribeId) { openQabila(); return; }
  await openTribeView({ id: tribeId });
}

function closeUsernameMenu() {
  const menu = document.getElementById('usernameMenuDropdown');
  menu.style.transform = 'translateY(-10px)';
  menu.style.opacity = '0';
  setTimeout(() => {
    menu.style.display = 'none';
    document.getElementById('usernameMenuBackdrop').style.display = 'none';
  }, 200);
}

// Actually signs the player out: clears the stored Google refresh token so
// the next page load can't silently re-log the same account back in (the
// old version just called location.reload(), which — because of the
// silent-refresh-token flow in oaTrySilentLogin — brought the SAME account
// right back in without ever showing the sign-in button). Also tells
// Google Identity Services to forget the auto-selected account so the
// account chooser is offered again, letting the player pick a different
// Google account next time.
async function doLogout() {
  showFullLoadingOverlay();
  // Best effort: push the latest fleet/trip state before leaving, capped at
  // 2.5s so a slow connection can never hold the player on the spinner.
  try {
    if (typeof window.oaSyncBoats === 'function') {
      await Promise.race([Promise.resolve(window.oaSyncBoats()).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
    }
  } catch (err) {}
  try { localStorage.removeItem(OA_REFRESH_KEY); } catch (err) {}
  try {
    if (window.google && google.accounts && google.accounts.id) {
      google.accounts.id.disableAutoSelect();
    }
  } catch (err) {}
  try { if (window.oaNativeSignOut) await window.oaNativeSignOut(); } catch (err) {}
  location.reload();
}
window.doLogout = doLogout;


// ── v190: الإعدادات — account info, sign out, delete account (Google Play requires in-app deletion) ──
function oaAccountEmail() {                     // the email inside the sign-in token
  try {
    const t = window.oaAuth && window.oaAuth.idToken; if (!t) return '';
    const p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(atob(p + '==='.slice((p.length + 3) % 4)).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
    return JSON.parse(json).email || '';
  } catch (e) { return ''; }
}
function openSettingsPage() {
  if (STATE._visiting) return;
  const uid = (window.oaAuth && (window.oaAuth.playerNumber || window.oaAuth.uid)) || '';
  document.getElementById('stgUid').textContent = uid || '—';
  document.getElementById('stgEmail').textContent = oaAccountEmail() || '—';
  const c = document.getElementById('stgUidCopy'); c.classList.remove('done'); c.innerHTML = ACS_COPY_ICON;
  showScreen('settingsScreen');
}
async function copySettingsUid() {
  const uid = window.oaAuth && (window.oaAuth.playerNumber || window.oaAuth.uid); if (!uid) return;
  let ok = false;
  try { await navigator.clipboard.writeText(uid); ok = true; } catch (e) {}
  if (!ok) { try { const ta = document.createElement('textarea'); ta.value = uid; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e) {} }
  const c = document.getElementById('stgUidCopy');
  if (c && ok) { c.classList.add('done'); c.innerHTML = ACS_DONE_ICON; setTimeout(() => { c.classList.remove('done'); c.innerHTML = ACS_COPY_ICON; }, 1500); }
}
function confirmDeleteAccount() {                 // step 1: warning
  document.getElementById('sbcTitle').textContent = 'هل تريد حذف حسابك نهائياً؟ ستُحذف جميع بياناتك ولا يمكن استرجاعها';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow('confirmDeleteAccountFinal();', '<span style="color:#d32f2f;font-weight:bold;">حذف الحساب</span>')}
      ${sbcRow('', 'إلغاء', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}
function confirmDeleteAccountFinal() {            // step 2: last chance
  setTimeout(() => {
    document.getElementById('sbcTitle').textContent = 'تأكيد أخير: سيتم حذف حسابك الآن';
    document.getElementById('sbcBtns').innerHTML = `
      <div style="margin:0 10px 10px;">
        ${sbcRow('doDeleteAccount();', '<span style="color:#d32f2f;font-weight:bold;">نعم، احذف حسابي</span>')}
        ${sbcRow('', 'إلغاء', true)}
      </div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }, 120);
}
async function doDeleteAccount() {
  showFullLoadingOverlay();
  try {
    await oaCallFunction('deleteAccount', 'europe-west1', { confirm: 'DELETE' });
  } catch (err) {
    console.error('deleteAccount failed:', err);
    hideFullLoadingOverlay();
    if (typeof showSbcMessage === 'function') showSbcMessage('تعذر حذف الحساب، حاول مرة أخرى');
    return;
  }
  // gone on the server: sign out WITHOUT saving anything back (that would recreate the account)
  window.oaAccountDeleted = true;
  try { localStorage.removeItem(OA_REFRESH_KEY); } catch (e) {}
  try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) {}
  try { if (window.oaNativeSignOut) await window.oaNativeSignOut(); } catch (e) {}
  hideFullLoadingOverlay();
  if (typeof showSbcMessage === 'function') showSbcMessage('تم حذف حسابك');
  setTimeout(() => location.reload(), 1600);
}
window.openSettingsPage = openSettingsPage;

function confirmLogout() {
  closeUsernameMenu();
  document.getElementById('sbcTitle').textContent = 'هل تريد تسجيل الخروج؟';
  // Same structure as showLaunchMenu & the other popups: buttons inside the
  // inset wrapper, built with sbcRow (which also closes the popup on tap).
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow('doLogout();', 'نعم')}
      ${sbcRow('', 'إلغاء', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function renameUsername() {
  if (STATE._visiting) return;
  const newName = prompt('اسمك:', STATE.username || '');
  if (newName && newName.trim()) {
    try {
      if (typeof oaSyncDisplayName === 'function') await oaSyncDisplayName(newName.trim());
      if (STATE.tribeId && typeof oaSyncTribeMemberProfile === 'function') oaSyncTribeMemberProfile();
    } catch (e) { showSbcMessage(e.message || 'تعذر حفظ الاسم'); }
  }
}
function openAccountSettings() {
  if (STATE._visiting) return;
  const input = document.getElementById('acsNameInput');
  if (input) input.value = STATE.username || '';
  renderAcsAvatar();
  acsSetDirty(false);
  showScreen('accountSettingsScreen');
}
// حفظ starts out dark/unpressable; it only lights up once the player
// actually changes the name or picture, and goes dark again right after a
// successful save (nothing new left to save).
function acsSetDirty(isDirty) {
  const btn = document.getElementById('acsSaveBtn');
  if (!btn) return;
  btn.classList.toggle('disabled', !isDirty);
}
function acsMarkDirty() { acsSetDirty(true); }
window.acsMarkDirty = acsMarkDirty;
function renderAcsAvatar() {
  const el = document.getElementById('acsAvatarPreview');
  if (!el) return;
  if (STATE.profilePic) {
    el.innerHTML = `<img alt="" src="${STATE.profilePic}" style="width:100%;height:100%;object-fit:cover;">`;
  } else {
    el.innerHTML = `<svg width="60" height="60" viewBox="0 0 24 24" fill="none"><path d="M12 12c2.5 0 4.5-2 4.5-4.5S14.5 3 12 3 7.5 5 7.5 7.5 9.5 12 12 12z" fill="#fff" fill-opacity="0.85"/><path d="M4 20.5c0-4 3.5-7 8-7s8 3 8 7" fill="#fff" fill-opacity="0.85"/></svg>`;
  }
}
// Renders the round HUD profile box. With no argument it shows MY own
// picture (STATE.profilePic) or the default silhouette icon — this is the
// normal "at home" state. Pass an override while visiting another player's
// island so the box shows THEIR picture instead of mine:
//   { url: 'data:...' }  -> real player's photo (once synced from Firestore)
//   { emoji: '🧔' }       -> bot's emoji avatar (BOT_PLAYERS.avatar)
//   { svg: '<svg.../>' } -> a specific fallback icon (e.g. DEFAULT_AVATAR_SVG)
function updateHudProfilePic(override) {
  const box = document.getElementById('hudProfileBox');
  if (!box) return;
  const defaultSvg = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none"><path d="M12 12c2.2 0 4-1.8 4-4s-1.8-4-4-4-4 1.8-4 4 1.8 4 4 4z" fill="#fff" fill-opacity="0.75"/><path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6" fill="#fff" fill-opacity="0.75"/></svg>';
  if (override && override.url) {
    box.style.backgroundImage = `url('${override.url}')`;
    box.textContent = '';
    box.innerHTML = '';
    return;
  }
  if (override && override.emoji) {
    box.style.backgroundImage = '';
    box.innerHTML = '';
    box.textContent = override.emoji;
    return;
  }
  if (override && override.svg) {
    box.style.backgroundImage = '';
    box.textContent = '';
    box.innerHTML = override.svg;
    return;
  }
  box.textContent = '';
  if (STATE.profilePic) {
    box.style.backgroundImage = `url('${STATE.profilePic}')`;
    box.innerHTML = '';
  } else {
    box.style.backgroundImage = '';
    box.innerHTML = defaultSvg;
  }
}
// v104 picture adjuster: the circle is the frame. At the smallest zoom the
// picture exactly fills the circle (short side = circle), the parts outside
// stay visible but dimmed, and the circle can never show an empty edge.
// Zoom with two fingers, the mouse wheel, double-tap, or the − / + buttons.
let _acsCropState = { img: null, stage: 280, d: 252, scale: 1, minScale: 1, maxScale: 4, tx: 0, ty: 0, pointers: {}, drag: null, pinch: null };
const ACS_CROP_MAX_ZOOM = 5;

function handleAcsPhotoChange(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function() {
    const img = new Image();
    img.onload = function() { openAcsCrop(img); };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
  event.target.value = '';
}
function acsCircleOrigin() { return (_acsCropState.stage - _acsCropState.d) / 2; }
function openAcsCrop(img) {
  const st = _acsCropState;
  st.stage = Math.round(Math.min(280, (window.innerWidth || 360) - 88));
  st.d = st.stage - 28;
  st.img = img;
  st.minScale = st.d / Math.min(img.naturalWidth, img.naturalHeight);
  st.maxScale = st.minScale * ACS_CROP_MAX_ZOOM;
  st.scale = st.minScale;
  const o = acsCircleOrigin();
  st.tx = o + (st.d - img.naturalWidth * st.scale) / 2;
  st.ty = o + (st.d - img.naturalHeight * st.scale) / 2;
  st.pointers = {}; st.drag = null; st.pinch = null;

  const stage = document.getElementById('acsCropContainer');
  stage.style.width = st.stage + 'px';
  stage.style.height = st.stage + 'px';
  const imgEl = document.getElementById('acsCropImg');
  imgEl.src = img.src;
  imgEl.style.width = img.naturalWidth + 'px';
  imgEl.style.height = img.naturalHeight + 'px';
  const circle = document.getElementById('acsCropCircle');
  circle.style.width = circle.style.height = st.d + 'px';
  circle.style.left = circle.style.top = o + 'px';

  applyAcsCropImage();
  document.getElementById('acsCropOverlay').style.display = 'flex';
}
function clampAcsCropPosition() {
  const st = _acsCropState, o = acsCircleOrigin();
  const w = st.img.naturalWidth * st.scale, h = st.img.naturalHeight * st.scale;
  st.tx = Math.min(o, Math.max(o + st.d - w, st.tx));
  st.ty = Math.min(o, Math.max(o + st.d - h, st.ty));
}
function applyAcsCropImage() {
  const st = _acsCropState;
  const imgEl = document.getElementById('acsCropImg');
  if (!imgEl || !st.img) return;
  imgEl.style.transform = `translate(${st.tx}px, ${st.ty}px) scale(${st.scale})`;
  const zin = document.getElementById('acsZoomIn'), zout = document.getElementById('acsZoomOut');
  if (zin) zin.disabled = st.scale >= st.maxScale - 1e-6;
  if (zout) zout.disabled = st.scale <= st.minScale + 1e-6;
}
// Zoom keeping the point (cx, cy) of the stage still under the finger.
function acsCropZoomAt(newScale, cx, cy) {
  const st = _acsCropState;
  if (!st.img) return;
  newScale = Math.max(st.minScale, Math.min(st.maxScale, newScale));
  const r = newScale / st.scale;
  st.tx = cx - (cx - st.tx) * r;
  st.ty = cy - (cy - st.ty) * r;
  st.scale = newScale;
  clampAcsCropPosition();
  applyAcsCropImage();
}
function acsCropZoomBy(f) {
  const c = _acsCropState.stage / 2;
  const imgEl = document.getElementById('acsCropImg');
  if (imgEl) { imgEl.style.transition = 'transform .18s ease-out'; setTimeout(() => { imgEl.style.transition = ''; }, 200); }
  acsCropZoomAt(_acsCropState.scale * f, c, c);
}
function acsCropDoubleTap() {
  const st = _acsCropState;
  acsCropZoomBy(st.scale > st.minScale * 1.5 ? st.minScale / st.scale : 2);
}
function acsCropWheel(e) {
  if (!_acsCropState.img) return;
  e.preventDefault();
  const rect = e.currentTarget.getBoundingClientRect();
  acsCropZoomAt(_acsCropState.scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX - rect.left, e.clientY - rect.top);
}
// Legacy slider hook (kept so nothing breaks if it's called).
function acsCropZoomChange(val) { const st = _acsCropState; acsCropZoomAt(st.minScale * (val / 100), st.stage / 2, st.stage / 2); }

function acsLocalPoint(e) {
  const rect = document.getElementById('acsCropContainer').getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}
function acsPinchInfo() {
  const p = Object.values(_acsCropState.pointers);
  return { dist: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, cx: (p[0].x + p[1].x) / 2, cy: (p[0].y + p[1].y) / 2 };
}
function acsCropPointerDown(e) {
  const st = _acsCropState;
  if (!st.img) return;
  if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId);
  st.pointers[e.pointerId] = acsLocalPoint(e);
  const n = Object.keys(st.pointers).length;
  if (n === 1) {
    const p = st.pointers[e.pointerId];
    // double-tap on touch (dblclick is unreliable on phones)
    const now = Date.now();
    if (st._lastTap && now - st._lastTap < 300) { st._lastTap = 0; acsCropDoubleTap(); return; }
    st._lastTap = now;
    st.drag = { x: p.x, y: p.y, tx: st.tx, ty: st.ty };
    st.pinch = null;
  } else if (n === 2) {
    const pi = acsPinchInfo();
    st.pinch = { dist: pi.dist, scale: st.scale, cx: pi.cx, cy: pi.cy };
    st.drag = null;
  }
}
function acsCropPointerMove(e) {
  const st = _acsCropState;
  if (!st.img || !st.pointers[e.pointerId]) return;
  st.pointers[e.pointerId] = acsLocalPoint(e);
  if (st.pinch && Object.keys(st.pointers).length >= 2) {
    const pi = acsPinchInfo();
    // pan with the pinch centre, then zoom around it
    st.tx += pi.cx - st.pinch.cx; st.ty += pi.cy - st.pinch.cy;
    st.pinch.cx = pi.cx; st.pinch.cy = pi.cy;
    acsCropZoomAt(st.pinch.scale * (pi.dist / st.pinch.dist), pi.cx, pi.cy);
  } else if (st.drag) {
    const p = st.pointers[e.pointerId];
    st.tx = st.drag.tx + (p.x - st.drag.x);
    st.ty = st.drag.ty + (p.y - st.drag.y);
    clampAcsCropPosition();
    applyAcsCropImage();
  }
}
function acsCropPointerUp(e) {
  const st = _acsCropState;
  if (e && st.pointers[e.pointerId]) delete st.pointers[e.pointerId];
  const rest = Object.keys(st.pointers);
  st.pinch = null;
  if (rest.length === 1) { const p = st.pointers[rest[0]]; st.drag = { x: p.x, y: p.y, tx: st.tx, ty: st.ty }; }
  else st.drag = null;
}
function cancelAcsCrop() {
  document.getElementById('acsCropOverlay').style.display = 'none';
  _acsCropState.img = null;
}
async function confirmAcsCrop() {
  const st = _acsCropState;
  if (!st.img) return;
  const o = acsCircleOrigin();
  const sx = (o - st.tx) / st.scale;
  const sy = (o - st.ty) / st.scale;
  const sSize = st.d / st.scale;
  const outputSize = 300;
  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.beginPath();
  ctx.arc(outputSize / 2, outputSize / 2, outputSize / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(st.img, sx, sy, sSize, sSize, 0, 0, outputSize, outputSize);
  const previousPic = STATE.profilePic;
  const profilePic = canvas.toDataURL('image/jpeg', 0.85);
  try {
    if (typeof window.oaSyncProfilePic === 'function') await window.oaSyncProfilePic(profilePic);
  } catch (e) {
    STATE.profilePic = previousPic;
    showSbcMessage(e.message || 'تعذر حفظ الصورة');
    return;
  }
  renderAcsAvatar();
  acsSetDirty(true);
  updateHudProfilePic();
  if (STATE.tribeId && typeof oaSyncTribeMemberProfile === 'function') oaSyncTribeMemberProfile();
  document.getElementById('acsCropOverlay').style.display = 'none';
  _acsCropState.img = null;
}
async function saveAccountSettings() {
  const input = document.getElementById('acsNameInput');
  const newName = input ? input.value.trim() : '';
  const btn = document.getElementById('acsSaveBtn');
  if (btn?.disabled) return;
  if (btn) btn.disabled = true;
  try {
    if (typeof oaSyncDisplayName === 'function') await oaSyncDisplayName(newName);
    if (input) input.value = STATE.username;
    if (STATE.tribeId && typeof oaSyncTribeMemberProfile === 'function') oaSyncTribeMemberProfile();
    acsSetDirty(false);
    showAcsSavedToast();
  } catch (e) {
    acsSetDirty(true);
    showSbcMessage(e.message || 'تعذر حفظ الحساب');
  } finally {
    if (btn) btn.disabled = false;
  }
}
function showAcsSavedToast() {
  const el = document.getElementById('acsSavedToast');
  if (!el) return;
  el.style.display = 'block';
  requestAnimationFrame(() => {
    el.style.opacity = '1';
    el.style.transform = 'translateX(-50%) translateY(0)';
  });
  clearTimeout(window._acsToastTimer);
  window._acsToastTimer = setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(-50%) translateY(16px)';
    setTimeout(() => { el.style.display = 'none'; }, 250);
  }, 1600);
}
function updateCoinHud() {
  var el = document.getElementById("coinCounter");
  if(el) el.textContent = STATE.coins.toLocaleString('en-US');
  var fe = document.getElementById("fishCounter");
  if(fe) fe.textContent = (STATE.discovered ? STATE.discovered.size : 0);
  var be = document.getElementById("balanceCounter");
  if(be) be.textContent = (STATE.balance || 0).toLocaleString('en-US');
  fitHudCounters();
  updateMarketCurrencyBar();
  updateBalanceScreenHud();
}

// v136: very large amounts (e.g. 303,869,645,558 gold) made the top row wider than the
// screen, pushing the gift box off the edge and the whole page sideways. Shrink the
// numbers just enough to fit (spacing first, then size) — the full amount stays visible.
function fitHudCounters() {
  var row = document.getElementById('hudRow2');
  if (!row || !row.clientWidth) return;
  var gold = document.getElementById('coinCounter');
  var vals = Array.prototype.slice.call(row.querySelectorAll('.hud-counter-val'));
  var cnts = Array.prototype.slice.call(row.querySelectorAll('.hud-counter'));
  var boxes = Array.prototype.slice.call(row.querySelectorAll('.hud-counter-box'));
  vals.forEach(function (v) { v.style.fontSize = ''; v.style.letterSpacing = ''; });
  cnts.forEach(function (c) { c.style.gap = ''; });
  boxes.forEach(function (x) { x.style.minWidth = ''; x.style.paddingLeft = ''; x.style.paddingRight = x.dataset.pr || ''; });
  var fits = function () { return row.scrollWidth <= row.clientWidth + 1; };
  if (fits()) return;
  var steps = [
    function () { if (gold) gold.style.letterSpacing = '0.5px'; },
    function () { vals.forEach(function (v) { v.style.letterSpacing = '0px'; }); },
    function () { cnts.forEach(function (c) { c.style.gap = '2px'; }); },
    function () { boxes.forEach(function (x) { if (x.dataset.pr === undefined) x.dataset.pr = x.style.paddingRight || '';
                    x.style.minWidth = '0'; x.style.paddingLeft = '3px'; x.style.paddingRight = '3px'; }); }
  ];
  for (var i = 0; i < steps.length && !fits(); i++) steps[i]();
  var fs = 12;
  while (!fits() && fs > 8) { fs -= 0.5; if (gold) gold.style.fontSize = fs + 'px'; }
  var fs2 = 12;
  while (!fits() && fs2 > 8) { fs2 -= 0.5; vals.forEach(function (v) { if (v !== gold) v.style.fontSize = fs2 + 'px'; }); }
}
window.addEventListener('resize', function () { fitHudCounters(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitHudCounters(); });

function updateMarketCurrencyBar() {
  const goldIcon = document.getElementById('mktGoldIcon');
  const balanceIcon = document.getElementById('mktBalanceIcon');
  const goldValue = document.getElementById('mktGoldValue');
  const balanceValue = document.getElementById('mktBalanceValue');
  if(!goldIcon || !balanceIcon || !goldValue || !balanceValue) return;
  const hudIcons = document.querySelectorAll('#hudRow2 img.hud-counter-icon');
  if(hudIcons[0] && !goldIcon.src) goldIcon.src = hudIcons[0].src;
  if(hudIcons[1] && !balanceIcon.src) balanceIcon.src = hudIcons[1].src;
  goldValue.textContent = STATE.coins.toLocaleString('en-US');
  balanceValue.textContent = (STATE.balance || 0).toLocaleString('en-US');
}

// ══ BALANCE TOP-UP (شحن الرصيد) ═════════════════════════════
// v103: real Google Play Billing. Inside the Android app (Trusted Web
// Activity) the Digital Goods API + Payment Request API open the real Play
// payment sheet; the purchase token is then verified by the submitPurchase
// Cloud Function with Google before any balance is credited. In a normal
// browser there is no Play billing, so buying is disabled there.
// Play Console product IDs must be exactly bp1..bp5 (one-time / consumable).
const BALANCE_PACKS = [
  { id:'bp1', price:'4.99',   base:5,   bonus:1,   notes:1 },
  { id:'bp2', price:'9.99',   base:10,  bonus:2,   notes:2 },
  { id:'bp3', price:'49.99',  base:50,  bonus:12,  notes:3, badge:'الأكثر شراءً' },
  { id:'bp4', price:'99.99',  base:100, bonus:30,  notes:4 },
  { id:'bp5', price:'300',    base:300, bonus:100, notes:5, badge:'أفضل قيمة', hero:true }
];
const PLAY_BILLING_METHOD = 'https://play.google.com/billing';
let _playBillingService = null;      // DigitalGoodsService, or null in a browser
let _playBillingChecked = false;
let _playPrices = {};                // packId -> localized price text from Play
let _balanceBuyBusy = false;

async function oaGetPlayBilling() {
  if (_playBillingChecked) return _playBillingService;
  _playBillingChecked = true;
  try {
    if ('getDigitalGoodsService' in window) {
      _playBillingService = await window.getDigitalGoodsService(PLAY_BILLING_METHOD);
    }
  } catch (e) { console.warn('Play billing not available:', e); _playBillingService = null; }
  return _playBillingService;
}

// Real localized prices (currency + amount) straight from Google Play.
async function oaLoadPlayPrices() {
  const svc = await oaGetPlayBilling();
  if (!svc) return false;
  try {
    const details = await svc.getDetails(BALANCE_PACKS.map(p => p.id));
    (details || []).forEach(d => {
      try {
        _playPrices[d.itemId] = new Intl.NumberFormat('ar-SA-u-nu-latn', { style:'currency', currency:d.price.currency }).format(Number(d.price.value));
      } catch (_) { _playPrices[d.itemId] = d.price.value + ' ' + d.price.currency; }
    });
    return true;
  } catch (e) { console.warn('getDetails failed:', e); return false; }
}

function balancePileHTML(n, w, h) {
  // The cash icon is already a small pile, so bigger packs get a bigger
  // pile (and the hero gets two extra bundles behind it) instead of copies.
  const scale = [0.58, 0.70, 0.82, 0.96, 1][Math.max(0, Math.min(5, n) - 1)];
  const nw = Math.round(w * scale), nh = Math.round(nw * 0.57);
  const main = `<img src="${BALANCE_ICON_IMG}" alt="" style="width:${nw}px;height:${nh}px;left:${Math.round(w/2 - nw/2)}px;top:${Math.round(h/2 - nh/2 + h*0.08)}px;">`;
  let back = '';
  if (n >= 5) {
    const bw = Math.round(nw * 0.72), bh = Math.round(bw * 0.57);
    back = `<img src="${BALANCE_ICON_IMG}" alt="" style="width:${bw}px;height:${bh}px;left:${Math.round(w*0.02)}px;top:${Math.round(h*0.08)}px;opacity:.95;">` +
           `<img src="${BALANCE_ICON_IMG}" alt="" style="width:${bw}px;height:${bh}px;left:${Math.round(w - bw - w*0.02)}px;top:${Math.round(h*0.02)}px;opacity:.95;">`;
  }
  return `<div class="bs-pile" style="width:${w}px;height:${h}px;">${back}${main}</div>`;
}

function balanceSealHTML(bonus) {
  return `<div class="bs-seal" aria-label="هدية ${bonus}"><b>+${bonus.toLocaleString('en-US')}</b><small>هدية</small></div>`;
}

function balancePriceHTML(p) {
  if (_playPrices[p.id]) return `<span>${_playPrices[p.id]}</span>`;
  return `<span class="bs-cur">ر.س</span><span>${p.price}</span>`;
}

function renderBalancePacks() {
  const wrap = document.getElementById('balPacksWrap');
  if (!wrap) return;
  const hero = BALANCE_PACKS.find(p => p.hero);
  const rest = BALANCE_PACKS.filter(p => !p.hero);

  const heroHTML = hero ? `
    <div class="bs-hero">
      <div class="bs-hero-shine"></div>
      ${hero.badge ? `<div class="bs-banner">${hero.badge}</div>` : ''}
      ${balanceSealHTML(hero.bonus)}
      <div class="bs-hero-info">
        <div class="bs-hero-amount">${hero.base.toLocaleString('en-US')}</div>
        <div class="bs-hero-sub">تصلك ${(hero.base + hero.bonus).toLocaleString('en-US')} مع الهدية</div>
        <button class="bs-buy" id="bsBuy_${hero.id}" onclick="confirmBalancePurchase('${hero.id}')">${balancePriceHTML(hero)}</button>
      </div>
      ${balancePileHTML(hero.notes, 118, 92)}
    </div>` : '';

  const gridHTML = `<div class="bs-grid">${rest.map(p => `
    <div class="bs-card${p.badge ? ' popular' : ''}">
      ${p.badge ? `<div class="bs-banner">${p.badge}</div>` : ''}
      ${balanceSealHTML(p.bonus)}
      <div class="bs-card-in">
        ${balancePileHTML(p.notes, 92, 60)}
        <div class="bs-card-amount">${p.base.toLocaleString('en-US')}</div>
        <div class="bs-card-unit">رصيد</div>
        <button class="bs-buy" id="bsBuy_${p.id}" onclick="confirmBalancePurchase('${p.id}')">${balancePriceHTML(p)}</button>
      </div>
    </div>`).join('')}</div>`;

  const lockSvg = `<svg width="13" height="14" viewBox="0 0 13 14" aria-hidden="true"><rect x="1" y="6" width="11" height="8" rx="2" fill="currentColor"/><path d="M3.5 6V4.2a3 3 0 0 1 6 0V6" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>`;
  const foot = _playBillingService
    ? `<div class="bs-foot">${lockSvg}<span>الدفع آمن عبر <bdi>Google Play</bdi></span></div>`
    : `<div class="bs-foot off">${lockSvg}<span>الشحن متاح من تطبيق اللعبة على <bdi>Google Play</bdi></span></div>`;

  wrap.innerHTML = heroHTML + gridHTML + foot;
}

function updateBalanceScreenHud() {
  const icon = document.getElementById('balScreenIcon');
  const val = document.getElementById('balScreenCurrentValue');
  if (icon && !icon.getAttribute('src')) icon.src = BALANCE_ICON_IMG;
  if (val) val.textContent = (STATE.balance || 0).toLocaleString('en-US');
}

function openBalancePage() {
  renderBalancePacks();
  updateBalanceScreenHud();
  document.getElementById('balanceOverlay').style.display = 'flex';
  // Real prices + any purchase that was paid but not credited yet
  // (e.g. the app closed mid-purchase). Both are no-ops in a browser.
  oaLoadPlayPrices().then(() => renderBalancePacks());
  oaRecoverPlayPurchases();
}

function closeBalancePage() {
  document.getElementById('balanceOverlay').style.display = 'none';
}

// Google Play shows its own confirmation sheet, so we go straight to it
// (no extra in-game confirm popup — one less tap before paying).
async function confirmBalancePurchase(packId) {
  const pack = BALANCE_PACKS.find(p => p.id === packId);
  if (!pack || _balanceBuyBusy) return;
  const svc = await oaGetPlayBilling();
  if (!svc || typeof PaymentRequest === 'undefined') {
    showSbcMessage('الشحن متاح فقط من تطبيق اللعبة على Google Play');
    return;
  }
  executeBalancePurchase(packId);
}

function closeBalanceConfirmOverlay() {
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  overlay.style.display = 'none';
  overlay.style.zIndex = '900';
}

// Sends a Play purchase token to the server; server verifies with Google,
// credits once (idempotent per token) and consumes the purchase.
async function oaSubmitPlayToken(packId, purchaseToken) {
  return await oaCallFunction('submitPurchase', 'europe-west1', {
    packId: packId, receiptToken: purchaseToken, platform: 'android'
  });
}

function applyBalanceCredit(result) {
  if (!result || !result.success) return;
  if (typeof result.newBalance === 'number') STATE.balance = result.newBalance;
  else STATE.balance = (STATE.balance || 0) + (result.credited || 0);
  STATE.hasToppedUp = true; // task: اشحن الرصيد بأي مبلغ (server sets stats.hasToppedUp too)
  updateCoinHud();
  updateBalanceScreenHud();
}

async function executeBalancePurchase(packId) {
  const pack = BALANCE_PACKS.find(p => p.id === packId);
  if (!pack) return;
  _balanceBuyBusy = true;
  const btn = document.getElementById('bsBuy_' + packId);
  if (btn) btn.classList.add('loading');
  let response = null;
  try {
    const request = new PaymentRequest(
      [{ supportedMethods: PLAY_BILLING_METHOD, data: { sku: packId } }],
      { total: { label: 'Total', amount: { currency: 'USD', value: '0' } } } // Play ignores this; required by the API
    );
    response = await request.show();
  } catch (err) {
    // Player closed the Play sheet, or Play refused — nothing was charged.
    _balanceBuyBusy = false;
    if (btn) btn.classList.remove('loading');
    if (err && err.name !== 'AbortError') {
      console.error('Play sheet failed:', err);
      showSbcMessage('تعذر فتح صفحة الدفع ❌');
    }
    return;
  }

  const token = response && response.details && response.details.purchaseToken;
  showFullLoadingOverlay();
  try {
    if (!token) throw new Error('No purchase token');
    const result = await oaSubmitPlayToken(packId, token);
    try { await response.complete('success'); } catch (_) {}
    hideFullLoadingOverlay();
    if (result && result.pending) {
      showSbcMessage('عملية الدفع قيد المعالجة — سيضاف الرصيد تلقائياً عند اكتمالها');
    } else if (result && result.success) {
      applyBalanceCredit(result);
      showSbcMessage('تم الشحن بنجاح ✅ +' + (pack.base + pack.bonus).toLocaleString('en-US') + ' رصيد');
    } else {
      showSbcMessage('تعذر إتمام عملية الشراء ❌');
    }
  } catch (err) {
    try { await response.complete('fail'); } catch (_) {}
    hideFullLoadingOverlay();
    console.error('Purchase verify failed:', err);
    // The money is safe with Play: an unconsumed purchase is retried the next
    // time this page opens (oaRecoverPlayPurchases) or refunded by Google.
    showSbcMessage('لم يكتمل التحقق من الدفع. سيضاف الرصيد تلقائياً عند فتح صفحة الشحن مرة أخرى');
  } finally {
    _balanceBuyBusy = false;
    if (btn) btn.classList.remove('loading');
  }
}

// Paid-but-not-credited purchases (app killed, network drop): Play keeps
// them as unconsumed; hand them to the server again (safe — the server
// credits a token only once).
let _playRecoverBusy = false;
async function oaRecoverPlayPurchases() {
  if (_playRecoverBusy) return;
  const svc = await oaGetPlayBilling();
  if (!svc || typeof svc.listPurchases !== 'function') return;
  _playRecoverBusy = true;
  try {
    const list = await svc.listPurchases();
    for (const p of (list || [])) {
      if (!BALANCE_PACKS.some(b => b.id === p.itemId)) continue;
      try {
        const res = await oaSubmitPlayToken(p.itemId, p.purchaseToken);
        if (res && res.success && res.credited > 0) {
          applyBalanceCredit(res);
          showSbcMessage('تمت إضافة رصيد من عملية شراء سابقة ✅ +' + res.credited.toLocaleString('en-US'));
        }
      } catch (e) { console.warn('recover purchase failed', e); }
    }
  } catch (e) { console.warn('listPurchases failed', e); }
  _playRecoverBusy = false;
}

var OA_SPINNER_IMG = 'https://oceanage2-b0350.web.app/assets/c50761b4d21e4e60.webp';

// In-game styled popup for "not implemented yet" features — reuses the
// generic shipBuyConfirmOverlay (a global overlay, not nested inside any
// .screen container) instead of the browser's native alert(). dockToast was
// tried first but lives inside mainScreen, so it stays invisible when this
// is triggered from any other screen (e.g. the tribe/donate pages).
function showComingSoonPopup() {
  document.getElementById('sbcTitle').innerHTML = 'قريباً';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">موافق</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function showMonsterDonationInfo() {
  document.getElementById('sbcTitle').innerHTML = 'كل 1,000 نقطة ضرر توجهها لوحش القبيلة = نقطة تبرع واحدة لقبيلتك';
  document.getElementById('sbcBtns').innerHTML = '<div style="margin:0 10px 10px;">' + sbcRow('', 'موافق', true) + '</div>';
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}
function showPvpDonationInfo() {
  document.getElementById('sbcTitle').innerHTML = 'كل 1,000 نقطة ضرر توجهها للاعبين الآخرين = نقطة تبرع واحدة لقبيلتك';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">موافق</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function showBalanceToast(msg) {
  let t = document.getElementById('balToast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'balToast';
    t.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:rgba(15,25,35,0.95);color:#FFE9A8;border:1px solid #D4AF37;padding:11px 20px;border-radius:30px;font-size:14px;font-weight:bold;z-index:1000;box-shadow:0 6px 16px rgba(0,0,0,0.4);opacity:0;transition:opacity 0.25s;text-align:center;max-width:82%;';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.opacity = '1';
  clearTimeout(t._hideTimer);
  t._hideTimer = setTimeout(() => { t.style.opacity = '0'; }, 2200);
}

// Like showBalanceToast, but shows a spinning icon and does NOT auto-hide —
// the caller is expected to follow up with showBalanceToast(...) once the
// operation finishes (success or error), which replaces this toast's content.
function showLoadingToast(msg) {
  let t = document.getElementById('balToast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'balToast';
    t.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:rgba(15,25,35,0.95);color:#FFE9A8;border:1px solid #D4AF37;padding:11px 20px;border-radius:30px;font-size:14px;font-weight:bold;z-index:1000;box-shadow:0 6px 16px rgba(0,0,0,0.4);opacity:0;transition:opacity 0.25s;text-align:center;max-width:82%;';
    document.body.appendChild(t);
  }
  t.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;gap:8px;"><img alt="" src="' + OA_SPINNER_IMG + '" style="width:18px;height:18px;animation:oaSpin 1.8s linear infinite;"><span>' + msg + '</span></div>';
  t.style.opacity = '1';
  clearTimeout(t._hideTimer);
}

// Full-screen dimmed overlay with just a spinning icon (no text/box) —
// used for flows like selling where we want the screen to visibly "pause"
// rather than show a toast message.
function showFullLoadingOverlay() {
  let o = document.getElementById('oaFullLoadingOverlay');
  if (!o) {
    o = document.createElement('div');
    o.id = 'oaFullLoadingOverlay';
    o.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.45);z-index:1500;display:flex;align-items:center;justify-content:center;';
    o.innerHTML = '<img alt="" src="' + OA_SPINNER_IMG + '" style="width:56px;height:56px;animation:oaSpin 1.8s linear infinite;">';
    document.body.appendChild(o);
  }
  o.style.display = 'flex';
}

function hideFullLoadingOverlay() {
  const o = document.getElementById('oaFullLoadingOverlay');
  if (o) o.style.display = 'none';
}

// ══ WAREHOUSE ═════════════════════════════════════════════
const FISH_PRICES = { sardines: 1, shrimp: 5, sturgeon: 3, oyster: 2 };
const FISH_CAPACITY = { sardines: 500, shrimp: 1000, sturgeon: 1000, oyster: 1800, salmon: 2400, hamour: 2400, deepmonster: 35000, seahorse: 35000, chinesewhale: 35000, cod: 43000, sawfish: 40000, wildfish: 42000, longnose: 41000, predatoreel: 44000, seaSnake: 70000, carp: 10800, shark: 27000, squid: 27000, tuna: 10800, silver: 5500, shour: 5500, lobster: 3800, crab: 3800, japaneseSpiderCrab: 3800, piranha: 2400, flowerhorn: 3600, mosesSole: 2000, marlin: 4500, killerWhale: 6000, dolphin: 3600, abalone: 1800, seahorseRare: 2000, octopus: 2400, seaUrchin: 1800, humpbackWhale: 7000, dugong: 3600, dragonFish: 1800, mackerel: 1000, mexicanFish: 800, arowana: 2400, krill: 450, starfish: 1800, jellyfish: 1500, flatfish: 2000, seaDevil: 4500, kingfish: 2400, giantMackerel: 1200 };
function fishIconHTML(info, size) {
  if(info.icon && /^(data:image|https?:\/\/|\/__l5e\/)/.test(info.icon)) {
    return `<img alt="" src="${info.icon}" style="width:${size}px;height:${size}px;object-fit:cover;border-radius:6px;vertical-align:middle;">`;
  }
  return info.icon;
}
function fishIconFillHTML(info) {
  if(info.icon && /^(data:image|https?:\/\/|\/__l5e\/)/.test(info.icon)) {
    return `<img alt="" src="${info.icon}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;display:block;">`;
  }
  return info.icon;
}
const FISH_INFO = {
  molamola: { icon: 'https://oceanage2-b0350.web.app/assets/e0139c5230fff3c4.jpg', name: 'شمس المحيط', price: 9.7 },
  leapingTuna: { icon: 'https://oceanage2-b0350.web.app/assets/6544e67cdc2243bd.jpg', name: 'التونة الوثابة', price: 9.5 },
  giantMackerel: { icon: 'https://oceanage2-b0350.web.app/assets/41dcd1973c28e351.jpg', name: 'المكاريل', price: 4 },
  piranha: { icon: 'https://oceanage2-b0350.web.app/assets/ed7f848eb89d1933.jpg', name: 'بيرانا', price: 7 },
  flowerhorn: { icon: 'https://oceanage2-b0350.web.app/assets/5b6930172bc72d6d.jpg', name: 'زهرة القرن', price: 8 },
  mosesSole: { icon: 'https://oceanage2-b0350.web.app/assets/f7afbd1871f753bc.jpg', name: 'سمك موسى', price: 5 },
  marlin: { icon: 'https://oceanage2-b0350.web.app/assets/7594340b07d85214.jpg', name: 'مارلين', price: 11 },
  killerWhale: { icon: 'https://oceanage2-b0350.web.app/assets/c312956e5e3c139e.jpg', name: 'الحوت القاتل', price: 17 },
  dolphin: { icon: 'https://oceanage2-b0350.web.app/assets/83f5d95ecc0f4c8a.jpg', name: 'دولفين', price: 13 },
  abalone: { icon: 'https://oceanage2-b0350.web.app/assets/3fbe88188d3178f4.jpg', name: 'بطلينوس', price: 5 },
  seahorseRare: { icon: 'https://oceanage2-b0350.web.app/assets/7b2aedea9491f463.jpg', name: 'فرس البحر', price: 9 },
  octopus: { icon: 'https://oceanage2-b0350.web.app/assets/3749cffa6ec7ce86.jpg', name: 'اخطبوط', price: 6 },
  seaUrchin: { icon: 'https://oceanage2-b0350.web.app/assets/bf9eda25db1cccfb.jpg', name: 'قنفذ البحر', price: 5 },
  humpbackWhale: { icon: 'https://oceanage2-b0350.web.app/assets/9e5fc460d29e192b.jpg', name: 'حوت', price: 18 },
  dugong: { icon: 'https://oceanage2-b0350.web.app/assets/c31aba709abf527c.jpg', name: 'الأطوم', price: 8 },
  dragonFish: { icon: 'https://oceanage2-b0350.web.app/assets/3c4ef507fa1cac0c.jpg', name: 'سمكة التنين', price: 5 },
  mackerel: { icon: 'https://oceanage2-b0350.web.app/assets/99b47bf21835f624.jpg', name: 'ماكريل', price: 4 },
  mexicanFish: { icon: 'https://oceanage2-b0350.web.app/assets/8972a52fdc82b703.jpg', name: 'السمك المكسيكي', price: 3.5 },
  arowana: { icon: 'https://oceanage2-b0350.web.app/assets/84d16d2a58c5ba16.jpg', name: 'أروانا', price: 6 },
  krill: { icon: 'https://oceanage2-b0350.web.app/assets/298d72a5afdaa23e.jpg', name: 'كريل', price: 3.5 },
  starfish:  { icon: 'https://oceanage2-b0350.web.app/assets/1493a8fc86a672eb.jpg', name: 'نجم البحر' },
  jellyfish: { icon: 'https://oceanage2-b0350.web.app/assets/820fc64f0160bfee.jpg', name: 'قنديل' },
  flatfish:  { icon: 'https://oceanage2-b0350.web.app/assets/269cb747420ba6b7.jpg', name: 'سمك مفلطح' },
  seaDevil:  { icon: 'https://oceanage2-b0350.web.app/assets/8af74246d47fe045.jpg', name: 'شيطان البحر' },
  kingfish:  { icon: 'https://oceanage2-b0350.web.app/assets/c9677688af31aa65.jpg', name: 'كنعد' },
  japaneseSpiderCrab: { icon: 'https://oceanage2-b0350.web.app/assets/4716dedde83a3d71.jpg', name: 'العنكبوت الياباني', price: 10 },
  sardines: { icon: 'https://oceanage2-b0350.web.app/assets/8b140ce598163ef4.jpg', name: 'ساردين',  price: 1 },
  shrimp:   { icon: 'https://oceanage2-b0350.web.app/assets/39c9b3c640da03c9.jpg', name: 'روبيان',   price: 5 },
  sturgeon: { icon: 'https://oceanage2-b0350.web.app/assets/6aad559617c15651.jpg', name: 'سمك حفش', price: 3 },
  oyster:   { icon: 'https://oceanage2-b0350.web.app/assets/ed053faca32aa637.jpg', name: 'محار',   price: 2 },
  salmon:   { icon: 'https://oceanage2-b0350.web.app/assets/25cc33e05d58acc7.jpg', name: 'سلمون',   price: 4 },
  hamour:      { icon: 'https://oceanage2-b0350.web.app/assets/fcf292f6008e6b42.jpg', name: 'هامور',              price: 6  },
  deepmonster: { icon: 'https://oceanage2-b0350.web.app/assets/ddf51fb1b4ad8e1d.jpg', name: 'وحش اعماق المحيط', price: 10 },
  seahorse:    { icon: 'https://oceanage2-b0350.web.app/assets/5face1404eb9d696.jpg', name: 'فرس النبي',         price: 8  },
  chinesewhale:{ icon: 'https://oceanage2-b0350.web.app/assets/80e6ad4ed2b6f3ab.jpg', name: 'الحوت الصيني',      price: 32 },
  cod:         { icon: 'https://oceanage2-b0350.web.app/assets/15e49b560482465e.jpg', name: 'سمك القد',          price: 15 },
  sawfish:     { icon: 'https://oceanage2-b0350.web.app/assets/911ef9cf57078719.jpg', name: 'ابو منشار' },
  wildfish:    { icon: 'https://oceanage2-b0350.web.app/assets/97ac4ca5b5ebd2a5.jpg', name: 'سمك متوحش' },
  longnose:    { icon: 'https://oceanage2-b0350.web.app/assets/edcc3a593a524b18.jpg', name: 'سمك طويل الانف' },
  predatoreel: { icon: 'https://oceanage2-b0350.web.app/assets/3c771daf2553dd7a.jpg', name: 'الثعبان المفترس' },
  seaSnake:    { icon: 'https://oceanage2-b0350.web.app/assets/210f346c9e71a38b.jpg', name: 'الافعى السمكيه',    price: 25 },
  carp:        { icon: 'https://oceanage2-b0350.web.app/assets/95ae7cb63cff9b5d.jpg', name: 'الشبوط',            price: 12 },
  shark:       { icon: 'https://oceanage2-b0350.web.app/assets/f96b9dfcc3b7ff96.jpg', name: 'سمك القرش',         price: 22 },
  squid:       { icon: 'https://oceanage2-b0350.web.app/assets/4a518488e131972f.jpg', name: 'سمك الحبار',               price: 15 },
  tuna:        { icon: 'https://oceanage2-b0350.web.app/assets/961aaf35a3b5eae8.jpg', name: 'التونه',               price: 20 },
  silver:      { icon: 'https://oceanage2-b0350.web.app/assets/2019fa753ba19e52.jpg', name: 'السلور',          price: 9  },
  shour:       { icon: 'https://oceanage2-b0350.web.app/assets/6f853a9480847b11.jpg', name: 'سمك شعور',          price: 11 },
  lobster:     { icon: 'https://oceanage2-b0350.web.app/assets/2b982f9d352e8751.jpg', name: 'كركند',        price: 18 },
  crab:        { icon: 'https://oceanage2-b0350.web.app/assets/28964ba665c7932f.jpg', name: 'كابوريا',            price: 14 },
};

const GEM_INFO = {
  topaz:   { icon: GEM_TOPAZ_IMG,   name: 'احجار التوباز' },
  ruby:    { icon: GEM_RUBY_IMG,    name: 'الياقوت الجمري' },
  emerald: { icon: GEM_EMERALD_IMG, name: 'احجار الزمرد' }
};

// Tribe-exclusive ships can occasionally return with gems instead of fish.
// Only rolled when the ship comes back FULL (fishCount reached capacity);
// 70% normal fish catch / 30% gems. Cannot be predicted by مرشد سمك.
const SHIP_GEM_TABLE = {
  hurricane: { key: 'emerald', min: 14, max: 22 },
  fireship: { key: 'topaz', min: 14, max: 22 },
  lightning: { key: 'ruby', min: 14, max: 22 }
};
const SHIP_GEM_CHANCE = 0.30;

// Builds the "شروط الترقية" description sentence shown on a tribe ship's
// buying/detail pages. `level` is the ship's CURRENT level (default 1, i.e.
// not yet owned/upgraded) — the sentence describes what's needed to reach
// level+1, built only from whichever fields that level's requirement entry
// actually has (so it stays accurate as the ship gets upgraded and the
// requirement shape changes, e.g. losing/gaining a coins or tribeLevel need).
function tribeShipUpgradeConditionText(type, level) {
  const lvl = level || 1;
  const req = (TRIBE_SHIP_UPGRADE_REQS[type] || {})[lvl];
  if(!req) return '';
  const gemDef = SHIP_GEM_TABLE[type];
  const gemName = gemDef ? ((GEM_INFO[gemDef.key] || {}).name || gemDef.key) : '';

  const condParts = [];
  if(req.donation != null) condParts.push(`نقاط مساهماتك في القبيلة أكثر من ${req.donation.toLocaleString('en-US')} نقطة`);
  if(req.tribeLevel != null) condParts.push(`قبيلتك فوق المستوى ${req.tribeLevel}`);
  const condText = condParts.length ? `ينبغي أن تكون ${condParts.join(' وبنفس الوقت تكون ')}. ` : '';

  const costParts = [];
  if(req.coins != null) costParts.push(`${req.coins.toLocaleString('en-US')} قطعة نقدية`);
  if(req.gems != null) costParts.push(`${req.gems.toLocaleString('en-US')} ${gemName}`);
  const costText = costParts.length ? `كل ترقية ستكلفك ${costParts.join(' و')} التي يمكنك الحصول عليها بواسطة هذه السفينة.` : '';

  if(!condText && !costText) return '';
  return `شروط الترقية : ${condText}${costText}`;
}

// Tribe ship level-up requirements, keyed by ship type then current level.
// Each entry describes what's needed to go from that level to the next.
// Only الإعصار (hurricane) is enabled for now — fireship/lightning upgrade
// art doesn't exist yet, so they're intentionally left out of this table.
const TRIBE_SHIP_UPGRADE_REQS = {
  hurricane: {
    1: { donation: 1000, gems: 500, coins: 8000000, capacity: 80000 },
    // lvl2 -> lvl3: the tribe itself (not just the player) must have reached
    // level 2 — there's currently no way to actually raise a tribe's level
    // in-game, so this requirement will show as unmet until tribe leveling
    // is built.
    2: { tribeLevel: 2, donation: 5000, gems: 1000, coins: 8000000, capacity: 120000 },
    3: { tribeLevel: 3, donation: 15000, gems: 2000, coins: 10000000, capacity: 150000 },
    4: { tribeLevel: 4, donation: 30000, gems: 3000, coins: 12000000, capacity: 180000 },
    5: { tribeLevel: 5, donation: 50000, gems: 5000, coins: 15000000, capacity: 220000 }
  },
  // Same lvl1->2 requirements as hurricane's — the gem is automatically
  // whichever one this ship type catches (emerald for fireship, via
  // SHIP_GEM_TABLE), so nothing gem-specific needs to be written here.
  fireship: {
    1: { donation: 1000, gems: 500, coins: 8000000, capacity: 80000 },
    2: { tribeLevel: 2, donation: 5000, gems: 1000, coins: 8000000, capacity: 120000 },
    3: { tribeLevel: 3, donation: 15000, gems: 2000, coins: 10000000, capacity: 150000 },
    4: { tribeLevel: 4, donation: 30000, gems: 3000, coins: 12000000, capacity: 180000 },
    5: { tribeLevel: 5, donation: 50000, gems: 5000, coins: 15000000, capacity: 220000 }
  },
  // Same shape again — gem auto-resolves to ruby for lightning via SHIP_GEM_TABLE.
  lightning: {
    1: { donation: 1000, gems: 500, coins: 8000000, capacity: 80000 },
    2: { tribeLevel: 2, donation: 5000, gems: 1000, coins: 8000000, capacity: 120000 },
    3: { tribeLevel: 3, donation: 15000, gems: 2000, coins: 10000000, capacity: 150000 },
    4: { tribeLevel: 4, donation: 30000, gems: 3000, coins: 12000000, capacity: 180000 },
    5: { tribeLevel: 5, donation: 50000, gems: 5000, coins: 15000000, capacity: 220000 }
  }
};
// TEMP TESTING FLAG — when true, every dock on a gem-capable ship gives gems
// (ignores the 30% chance AND the full-trip requirement). Set back to false
// when the user says "return" to restore normal behavior.
const SHIP_GEM_TEST_MODE = false;

// Opening the warehouse first reads the real fish stock from the server
// (spinner meanwhile), so it always matches what can actually be sold.
let _whFetchTs = 0;
async function openWarehouse() {
  if (typeof window.oaFetchFishInventory === 'function' && Date.now() - _whFetchTs > 3000) {
    showFullLoadingOverlay();
    try { await window.oaFetchFishInventory(); _whFetchTs = Date.now(); }
    catch (e) { console.error('fish stock fetch failed:', e); }
    finally { hideFullLoadingOverlay(); }
  }
  renderWarehouse();
}
function renderWarehouse() {
  applyFreshnessDecay();
  const body = document.getElementById('whBody');
  const fishKeys = ['sardines','shrimp','sturgeon','oyster','salmon','hamour','deepmonster','seahorse','chinesewhale','cod','sawfish','wildfish','longnose','predatoreel','seaSnake','carp','shark','squid','tuna','silver','shour','lobster','crab','japaneseSpiderCrab','piranha','flowerhorn','mosesSole','marlin','killerWhale','dolphin','abalone','seahorseRare','octopus','seaUrchin','humpbackWhale','dugong','dragonFish','mackerel','mexicanFish','arowana','krill','molamola','leapingTuna','starfish','jellyfish','flatfish','seaDevil','kingfish','giantMackerel'];
  const hasAny = fishKeys.some(k => STATE[k] > 0);

  let rowsHTML = '';
  const nowHour = getPriceHour();
  const prevHour = (nowHour - 1 + 24) % 24;
  fishKeys.forEach(key => {
    const amt = STATE[key] || 0;
    if(amt === 0) return;
    const info = FISH_INFO[key];
    const curPrice = STATE[key + 'Price'];
    const prevPrice = STATE[key + 'PriceHistory'] ? STATE[key + 'PriceHistory'][prevHour] : curPrice;
    const trend = curPrice > prevPrice ? `<img alt="" src="${ARROW_UP_IMG}" style="width:11px;height:auto;vertical-align:middle;position:relative;top:-3px;">` : curPrice < prevPrice ? `<img alt="" src="${ARROW_DOWN_IMG}" style="width:11px;height:auto;vertical-align:middle;position:relative;top:-3px;">` : '';
    rowsHTML += `
      <div class="fwh-fish-row" onclick="openFishDetail('${key}')">
        <div class="fwh-fish-emoji">${fishIconFillHTML(info)}</div>
        <div class="fwh-fish-info">
          <div class="fwh-fish-name">${info.name}</div>
          <div class="fwh-fish-qty">${trend} ${amt.toLocaleString('en-US')} قطعة</div>
        </div>
      </div>`;
  });

  body.innerHTML = `
    <div>
      <div class="fwh-topbar"><span class="fwh-title">مخزن</span></div>
      <div class="fwh-tabs">
        <span class="fwh-tab" onclick="openGemsWarehouse()">ياقوت</span>
        <span class="fwh-divider">|</span>
        <span class="fwh-tab active">مخزن</span>
      </div>
      <div class="fwh-trader-row${isFishTraderActive() ? ' done' : ''}" ${isFishTraderActive() ? '' : 'onclick="confirmActivateFishTrader()"'} style="${isFishTraderActive() ? 'cursor:default;' : 'cursor:pointer;'}">
        <span class="fwh-trader-label${isFishTraderActive() ? ' done' : ''}">${isFishTraderActive() ? 'تم تعيين تاجر سمك' : 'تعيين تاجر سمك'}</span>
      </div>
      ${hasAny ? rowsHTML : '<div class="fwh-empty">🏚️ لا يوجد سمك بعد<br>اذهب للصيد!</div>'}
      <div class="fwh-bottom-bar">
        <span class="fwh-sell-all" onclick="confirmSellAllFish()">بيع الكل</span>
        <span class="fwh-market-link" onclick="openFishMarket()">السوق</span>
      </div>
      <div class="fwh-back-wrap">
        <button onclick="showScreen('mainScreen')" class="fwh-back-btn">← عودة</button>
      </div>
    </div>`;

  if(!STATE._prevFish) STATE._prevFish = {};
  showScreen('warehouseScreen');
}

function openGemsWarehouse() {
  const body = document.getElementById('gemsWhBody');
  const gemKeys = ['ruby', 'topaz', 'emerald'];
  STATE.gems = STATE.gems || { topaz: 0, ruby: 0, emerald: 0 };
  let rowsHTML = '';
  gemKeys.forEach(key => {
    const amt = STATE.gems[key] || 0;
    const info = GEM_INFO[key];
    rowsHTML += `
      <div class="gwh-gem-row">
        <div class="gwh-gem-icon"><img alt="" src="${info.icon}" style="width:28px;height:28px;object-fit:contain;"></div>
        <div class="gwh-gem-info">
          <div class="gwh-gem-name">${info.name}</div>
          <div class="gwh-gem-qty">الكمية: ${amt.toLocaleString('en-US')}</div>
        </div>
      </div>`;
  });

  body.innerHTML = `
    <div>
      <div class="gwh-topbar"><span class="gwh-title">ياقوت</span></div>
      <div class="gwh-tabs">
        <span class="gwh-tab active">ياقوت</span>
        <span class="gwh-divider">|</span>
        <span class="gwh-tab" onclick="openWarehouse()">مخزن</span>
      </div>
      ${rowsHTML}
      <div class="gwh-section-header"><span class="gwh-section-title">استبدال الياقوت</span></div>
      <div class="gwh-exchange-card" onclick="confirmGemExchange('bomb_atomic')" style="cursor:pointer;">
        <div class="gwh-exchange-label">استبدال بقنبلة ذرية</div>
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <img alt="" src="${BOMB_ATOMIC_IMG}" style="width:40px;height:40px;object-fit:contain;">
          <div style="display:flex;align-items:center;gap:6px;">
            <img alt="" src="${EXCHANGE_ICON_IMG}" style="width:22px;height:22px;object-fit:contain;">
            <span class="gwh-exchange-value">30</span><img alt="" src="${GEM_TOPAZ_IMG}" style="width:22px;height:22px;object-fit:contain;">
            <span class="gwh-exchange-value">20</span><img alt="" src="${GEM_RUBY_IMG}" style="width:22px;height:22px;object-fit:contain;">
            <span class="gwh-exchange-value">20</span><img alt="" src="${GEM_EMERALD_IMG}" style="width:22px;height:22px;object-fit:contain;">
          </div>
        </div>
      </div>
      <div class="gwh-exchange-card" onclick="confirmGemExchange('lucky')" style="cursor:pointer;">
        <div class="gwh-exchange-label">استبدال بطاقم الحظ</div>
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <img alt="" src="${LUCKY_IMG}" style="width:40px;height:40px;object-fit:contain;">
          <div style="display:flex;align-items:center;gap:6px;">
            <img alt="" src="${EXCHANGE_ICON_IMG}" style="width:22px;height:22px;object-fit:contain;">
            <span class="gwh-exchange-value">20</span><img alt="" src="${GEM_TOPAZ_IMG}" style="width:22px;height:22px;object-fit:contain;">
            <span class="gwh-exchange-value">25</span><img alt="" src="${GEM_RUBY_IMG}" style="width:22px;height:22px;object-fit:contain;">
          </div>
        </div>
      </div>
      <div class="gwh-back-wrap">
        <button onclick="showScreen('mainScreen')" class="gwh-back-btn">← عودة</button>
      </div>
    </div>`;

  showScreen('gemsWarehouseScreen');
}

const GEM_EXCHANGE_DEFS = {
  bomb_atomic: { name: 'قنبلة ذرية', img: BOMB_ATOMIC_IMG, cost: { topaz: 30, ruby: 20, emerald: 20 } },
  lucky:       { name: 'طاقم الحظ', img: LUCKY_IMG,        cost: { topaz: 20, ruby: 25 } }
};

function confirmGemExchange(key) {
  document.getElementById('sbcTitle').textContent = 'هل تريد الاستبدال؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="doGemExchange('${key}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function doGemExchange(key) {
  const def = GEM_EXCHANGE_DEFS[key];
  STATE.gems = STATE.gems || { topaz: 0, ruby: 0, emerald: 0 };
  const shortOf = Object.keys(def.cost).find(g => (STATE.gems[g] || 0) < def.cost[g]);
  if(shortOf) {
    document.getElementById('sbcTitle').textContent = 'لا يوجد ياقوت كافٍ';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
    return;
  }

  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('exchangeGems', 'europe-west1', { key });
    hideFullLoadingOverlay();
    STATE.gems = Object.assign({}, STATE.gems, result.newGems);
    if(key === 'bomb_atomic') {
      STATE.weapons = STATE.weapons || {};
      STATE.weapons.bomb_atomic = (STATE.weapons.bomb_atomic || 0) + 1;
    } else if(key === 'lucky') {
      STATE.crew = STATE.crew || {};
      STATE.crew.lucky = (STATE.crew.lucky || 0) + 1;
    }
    document.getElementById('sbcTitle').textContent = '✅ تم الاستبدال! حصلت على ' + def.name;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openGemsWarehouse()" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('exchangeGems failed:', err);
    const msg = (err && /Insufficient/i.test(err.message)) ? 'لا يوجد ياقوت كافٍ' : 'تعذر الاستبدال ❌';
    document.getElementById('sbcTitle').textContent = msg;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
}

function openFishMarket() {
  const body = document.getElementById('fishMarketBody');
  const fishKeys = ['sardines','shrimp','sturgeon','oyster','salmon','hamour','deepmonster','seahorse','chinesewhale','cod','sawfish','wildfish','longnose','predatoreel','seaSnake','carp','shark','squid','tuna','silver','shour','lobster','crab','japaneseSpiderCrab','piranha','flowerhorn','mosesSole','marlin','killerWhale','dolphin','abalone','seahorseRare','octopus','seaUrchin','humpbackWhale','dugong','dragonFish','mackerel','mexicanFish','arowana','krill','molamola','leapingTuna','starfish','jellyfish','flatfish','seaDevil','kingfish','giantMackerel'];
  const nowHour = getPriceHour();
  const prevHour = (nowHour - 1 + 24) % 24;

  const sortedKeys = [...fishKeys].sort((a, b) => {
    const aUnlocked = STATE.discovered && STATE.discovered.has(a) ? 1 : 0;
    const bUnlocked = STATE.discovered && STATE.discovered.has(b) ? 1 : 0;
    return bUnlocked - aUnlocked;
  });

  const rows = sortedKeys.map(key => {
    const info = FISH_INFO[key];
    const curPrice = STATE[key + 'Price'];
    const prevPrice = STATE[key + 'PriceHistory'] ? STATE[key + 'PriceHistory'][prevHour] : curPrice;
    const trend = curPrice > prevPrice ? `<img alt="" src="${ARROW_UP_IMG}" style="width:11px;height:auto;vertical-align:middle;position:relative;top:-3px;">` : curPrice < prevPrice ? `<img alt="" src="${ARROW_DOWN_IMG}" style="width:11px;height:auto;vertical-align:middle;position:relative;top:-3px;">` : '';
    const unlocked = STATE.discovered && STATE.discovered.has(key);
    const fade = unlocked ? '' : 'opacity:0.35;filter:grayscale(100%);';
    return `
      <div class="wh-fish-row" style="cursor:default;${fade}">
        <div class="wh-fish-emoji">${fishIconFillHTML(info)}</div>
        <div class="wh-fish-info">
          <div class="wh-fish-name">${info.name}</div>
          <div class="wh-fish-qty">${trend} ${curPrice.toFixed(2)}</div>
        </div>
      </div>`;
  }).join('');

  // v158: original light-grey page; header and back button use the same grey (fish rows unchanged)
  body.style.background = '#f0f0f5';
  body.innerHTML = `
    <div class="wh-page fm-grey">
      <div class="pk-topbar"><div class="pk-title">السوق</div></div>
      ${rows}
      <div class="pk-back-wrap">
        <button onclick="showScreen('warehouseScreen')" class="pk-back-btn">← عودة</button>
      </div>
    </div>`;

  showScreen('fishMarketScreen');
}

var _fishDetailOpening = false;
async function openFishDetail(key) {
  if (_fishDetailOpening) return;
  _fishDetailOpening = true;
  showFullLoadingOverlay();
  try {
    applyFreshnessDecay();
    STATE._lastPriceHour = null;   // force a fresh price calculation for the current hour
    updateFishPrices();
    await new Promise(r => setTimeout(r, 500));   // long enough for the spinner to register
  } finally {
    hideFullLoadingOverlay();
    _fishDetailOpening = false;
  }
  renderFishDetail(key);
}

function renderFishDetail(key) {
  const info = FISH_INFO[key];
  const amt = STATE[key] || 0;
  const body = document.getElementById('whBody');

  const dynamicPrice = STATE[key + 'Price'];
  const hasDynamicPricing = typeof dynamicPrice === 'number';
  const price = hasDynamicPricing ? dynamicPrice : info.price;
  const freshness = getFreshness(key);
  const effectivePrice = +(price * freshness / 100).toFixed(2);
  const total = Math.floor(amt * effectivePrice);
  const freshColor = freshness > 60 ? '#22aa44' : freshness > 30 ? '#cc8800' : '#cc2222';
  const history = STATE[key + 'PriceHistory'];
  const minP = STATE[key + 'PriceMin'], maxP = STATE[key + 'PriceMax'];
  const nextBid = hasDynamicPricing ? getMinutesToNextHour() : null;

  const nowHour = getPriceHour();
  const prevHour = (nowHour - 1 + 24) % 24;
  const trend = (hasDynamicPricing && history)
    ? (history[nowHour] > history[prevHour] ? `<img alt="" src="${ARROW_UP_IMG}" style="width:14px;height:auto;vertical-align:middle;position:relative;top:-2px;">`
      : history[nowHour] < history[prevHour] ? `<img alt="" src="${ARROW_DOWN_IMG}" style="width:14px;height:auto;vertical-align:middle;position:relative;top:-2px;">`
      : '')
    : '';

  body.innerHTML = `
    <div class="wh-page" style="background:#F2E9D8;min-height:100%;">
      <div class="fwh-topbar"><span class="fwh-title">مخزن</span></div>
      <div class="fwh-fish-row" style="cursor:default;">
        <div class="fwh-fish-emoji">${fishIconFillHTML(info)}</div>
        <div class="fwh-fish-info">
          <div class="fwh-fish-name">${info.name}</div>
          <div class="fwh-fish-qty">${trend} ${amt.toLocaleString('en-US')} قطع</div>
        </div>
      </div>
      ${hasDynamicPricing ? `
      <div style="background:#F2E9D8;padding:0 16px 10px;">
        <div style="text-align:right;font-size:16px;color:#000;margin-bottom:8px;">${isFishTraderActive() ? `توقعات تاجر السمك: <img alt="" src="${TRADER_IMG}" style="width:16px;height:16px;object-fit:contain;vertical-align:middle;position:relative;top:-2px;">` : 'آخر سعر:'}</div>
        ${buildPriceChart(history, minP, maxP)}
      </div>
      <div style="background:#F2E9D8;padding:6px 16px 16px;">
        <div style="display:flex;justify-content:space-between;padding:4px 0;">
          <span style="color:#1e90e0;font-weight:bold;">${price.toFixed(2)} قطعة ذهبيه</span>
          <span style="color:#000;">:السعر الحالي</span>
        </div>
        <div style="display:flex;justify-content:space-between;padding:4px 0;">
          <span style="color:#1e90e0;font-weight:bold;">${nextBid}</span>
          <span style="color:#000;">:الصفقة التالية</span>
        </div>
        <div style="display:flex;justify-content:space-between;padding:4px 0;">
          <span style="color:#1e90e0;font-weight:bold;">${freshness.toFixed(0)}%</span>
          <span style="color:#000;">:صلاحية السمك</span>
        </div>
      </div>` : `
      <div style="text-align:center;padding:20px;">
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:16px;">
          <div style="width:100px;height:10px;background:#eee;border-radius:5px;overflow:hidden;">
            <div style="width:${freshness}%;height:100%;background:${freshColor};border-radius:5px;"></div>
          </div>
          <span style="color:${freshColor};font-weight:bold;font-size:14px;">الطزاجة ${freshness.toFixed(0)}%</span>
        </div>
        <div style="color:#000;font-size:15px;">السعر: ${info.price} ذهب/قطعة</div>
      </div>`}
      ${isFishTraderActive()
        ? `<button class="shm-buy-btn" disabled style="background:#b5b5b5;color:#555;box-shadow:none;cursor:default;">تم تعيين تاجر سمك</button>`
        : `<button class="shm-buy-btn" onclick="confirmActivateFishTrader()" style="background:linear-gradient(180deg,#2f6147,#1c3d2a);color:#f7dc82;border:1px solid #c8920a;box-shadow:0 3px 0 #0f2a1c,0 4px 8px rgba(0,0,0,0.25);">تعيين تاجر سمك</button>`}
      <button class="shm-buy-btn" onclick="confirmSellFish('${key}')" style="background:linear-gradient(180deg,#2f6b4f,#1b4332);border:1px solid #D4AF37;color:#fff;font-size:17px;margin-bottom:6px;">بيع</button>
      <div class="fwh-back-wrap">
        <button onclick="openWarehouse()" class="fwh-back-btn">← عودة</button>
      </div>
    </div>`;
}


function confirmSellAllFish() {
  document.getElementById('sbcTitle').textContent = 'بيع الكل';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';sellAllFish()" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">موافق</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function sellAllFish() {
  const items = [];
  function collect(key) {
    const qty = STATE[key] || 0;
    if (qty <= 0) return;
    items.push({ key: key, qty: qty, freshness: getFreshness(key) });
  }
  collect('sardines');
  // Every species (the old list was missing 18 of them, e.g. العنكبوت الياباني).
  ALL_FISH_KEYS_FOR_TASKS.forEach(k => { if (k !== 'sardines') collect(k); });
  if (items.length === 0) return;
  showFullLoadingOverlay();

  let result;
  try {
    result = await oaCallFunction('sellFish', 'europe-west1', { items: items });
  } catch (err) {
    console.error('Sell all failed:', err);
    hideFullLoadingOverlay();
    return;
  }
  hideFullLoadingOverlay();

  const totalEarned = result.totalEarned || 0;
  STATE.coins += totalEarned;
  STATE.totalEarned = (STATE.totalEarned || 0) + totalEarned;

  let totalQty = 0;
  let weightedPricePctSum = 0;
  let weightedFreshnessSum = 0;
  const breakdownByKey = {};
  (result.breakdown || []).forEach(b => { breakdownByKey[b.key] = b; });

  STATE._fishLocalUntil = Date.now() + 1500;
  let soldAnything = false;
  items.forEach(reqItem => {
    const key = reqItem.key;
    const b = breakdownByKey[key];
    const left = b ? Math.max(0, b.newQty || 0) : 0;
    const soldQty = b ? (b.qty || 0) : 0;
    STATE[key] = left;
    if (!left) { if (key === 'sardines') STATE.sardinesFreshness = 100; else if (STATE.freshness) STATE.freshness[key] = 100; }
    if (!(soldQty > 0)) return;
    soldAnything = true;
    const fr = (b.freshness != null) ? b.freshness : reqItem.freshness;
    const price = b ? b.price : (STATE[key + 'Price'] || 0);
    const priceMin = STATE[key + 'PriceMin'];
    const priceMax = STATE[key + 'PriceMax'];
    const priceRange = priceMax - priceMin;
    const pricePct = b.pricePct != null ? b.pricePct / 100 : priceRange > 0 ? (price - priceMin) / priceRange : 1;
    weightedPricePctSum += pricePct * soldQty;
    weightedFreshnessSum += fr * soldQty;
    totalQty += soldQty;
  });

  updateCoinHud();
  if (!soldAnything) {
    showSbcMessage('لا توجد أسماك للبيع');
    if (typeof openWarehouse === 'function') openWarehouse();
    return;
  }

  // Aggregate result screen (reuses sellResultScreen). Price/freshness stars here are
  // based on the QUANTITY-WEIGHTED AVERAGE across every fish sold, using the same
  // 1-3 star thresholds and tier messaging as an individual sale.
  const avgPricePct = totalQty > 0 ? weightedPricePctSum / totalQty : 0;
  const avgFreshness = totalQty > 0 ? weightedFreshnessSum / totalQty : 100;
  const priceStars = avgPricePct >= 0.66 ? 3 : avgPricePct >= 0.33 ? 2 : 1;
  const freshStars = avgFreshness >= 66 ? 3 : avgFreshness >= 33 ? 2 : 1;
  const priceFresh = priceStars + '_' + freshStars;
  const tier = getSellTierMap()[priceFresh];
  if(priceFresh === '3_3') STATE.hasGreatSale = true;

  document.getElementById('srRatingCard').style.display = '';
  const heartBgEl = document.getElementById('srHeartBg');
  const noteEl = document.getElementById('srMessage');
  const emojiEl = document.getElementById('srEmoji');
  const heroImgEl = document.getElementById('srHeroImg');

  heroImgEl.src = tier.image;
  heroImgEl.style.display = 'block';
  heartBgEl.style.display = 'none';
  noteEl.style.display = 'none';
  emojiEl.style.display = 'none';

  document.getElementById('srPriceStars').innerHTML = buildStarRow(priceStars);
  document.getElementById('srPriceVal').textContent = 'ذهب ' + totalEarned.toLocaleString('en-US');
  document.getElementById('srFreshStars').innerHTML = buildStarRow(freshStars);
  document.getElementById('srFreshVal').textContent = avgFreshness.toFixed(0) + '%';
  document.getElementById('srIncomeVal').textContent = 'ذهب ' + totalEarned.toLocaleString('en-US');
  document.getElementById('srSubMessage').textContent = tier.msg;
  document.getElementById('srHero').className = 'sr-hero ' + tier.bgClass;

  showScreen('sellResultScreen');
}


function getSellTierMap() {
  return {
    '3_3': { image: SELL_GOOD_IMG, bgClass: 'tier-good', msg: 'لقد قمت بصفقه رائعه' },
    '2_3': { image: SELL_AVG_IMG,  bgClass: 'tier-average', msg: 'لقد بعت سمكك بسعر متوسط' },
    '3_2': { image: SELL_AVG_IMG,  bgClass: 'tier-average', msg: 'لقد بعت بسعر جيد لكن سمكك ليس طازج بما فيه الكفايه' },
    '1_3': { image: SELL_BAD_IMG,  bgClass: 'tier-bad', msg: 'بعت بسعر سيء للغايه' },
    '3_1': { image: SELL_BAD_IMG,  bgClass: 'tier-bad', msg: 'السعر جيد لكن السمك فاسد' },
    '2_2': { image: SELL_AVG_IMG,  bgClass: 'tier-average', msg: 'بيع بسعر متوسط وسمك بحالة متوسطة' },
    '2_1': { image: SELL_BAD_IMG,  bgClass: 'tier-bad', msg: 'السعر متوسط والسمك ليس طازجاً بما فيه الكفاية' },
    '1_2': { image: SELL_BAD_IMG,  bgClass: 'tier-bad', msg: 'السعر منخفض والسمك بحالة متوسطة' },
    '1_1': { image: SELL_BAD_IMG,  bgClass: 'tier-bad', msg: 'لقد بعت بسعر سيء للغاية وسمكك فاسد' }
  };
}

function buildStarRow(count) {
  let html = '';
  for(let i = 0; i < 3; i++) html += `<span class="${i < count ? 'filled' : ''}">\u2605</span>`;
  return html;
}

async function sellFish(key) {
  const qtyBefore = STATE[key] || 0;
  if (qtyBefore <= 0) return;
  showFullLoadingOverlay();
  applyFreshnessDecay();
  const freshnessBefore = getFreshness(key);
  const priceMin = STATE[key + 'PriceMin'];
  const priceMax = STATE[key + 'PriceMax'];

  let result;
  try {
    result = await oaCallFunction('sellFish', 'europe-west1', {
      items: [{ key: key, qty: qtyBefore, freshness: freshnessBefore }]
    });
  } catch (err) {
    console.error('Sell failed:', err);
    hideFullLoadingOverlay();
    return;
  }
  hideFullLoadingOverlay();

  const item = (result.breakdown && result.breakdown[0]) || { earned: 0, qty: 0, newQty: 0, price: STATE[key + 'Price'] || 0 };
  const earned = item.earned;
  const priceNow = item.price;

  STATE.coins += earned;
  STATE.totalEarned = (STATE.totalEarned || 0) + (earned || 0);
  STATE._fishLocalUntil = Date.now() + 1500;
  const left = Math.max(0, item.newQty || 0);
  if(key === 'sardines') {
    STATE.sardines = left;
    if (!left) STATE.sardinesFreshness = 100;
  } else {
    STATE[key] = left;
    if(STATE.freshness && !left) STATE.freshness[key] = 100;
  }
  updateCoinHud();
  if (!(item.qty > 0)) {
    // Nothing was actually there (e.g. already sold from another device).
    showSbcMessage('لا توجد أسماك للبيع');
    if (typeof openWarehouse === 'function') openWarehouse();
    return;
  }
  const freshnessSold = (item.freshness != null) ? item.freshness : freshnessBefore;
  // Show sell result popup with quality tiers
  const priceRange = priceMax - priceMin;
  const pricePct = item.pricePct != null ? item.pricePct / 100 : priceRange > 0 ? (priceNow - priceMin) / priceRange : 1;
  const priceStars = pricePct >= 0.66 ? 3 : pricePct >= 0.33 ? 2 : 1;
  const freshStars = freshnessSold >= 66 ? 3 : freshnessSold >= 33 ? 2 : 1;

  const priceFresh = priceStars + '_' + freshStars;
  const tier = getSellTierMap()[priceFresh];
  if(priceFresh === '3_3') STATE.hasGreatSale = true;

  const heartBgEl = document.getElementById('srHeartBg');
  const noteEl = document.getElementById('srMessage');
  const emojiEl = document.getElementById('srEmoji');
  const heroImgEl = document.getElementById('srHeroImg');

  heroImgEl.src = tier.image;
  heroImgEl.style.display = 'block';
  heartBgEl.style.display = 'none';
  noteEl.style.display = 'none';
  emojiEl.style.display = 'none';


  document.getElementById('srRatingCard').style.display = '';
  document.getElementById('srPriceStars').innerHTML = buildStarRow(priceStars);
  document.getElementById('srPriceVal').textContent = 'ذهب ' + earned.toLocaleString('en-US');
  document.getElementById('srFreshStars').innerHTML = buildStarRow(freshStars);
  document.getElementById('srFreshVal').textContent = freshnessSold.toFixed(0) + '%';
  document.getElementById('srIncomeVal').textContent = 'ذهب ' + earned.toLocaleString('en-US');
  document.getElementById('srSubMessage').textContent = tier.msg;

  document.getElementById('srHero').className = 'sr-hero ' + tier.bgClass;

  showScreen('sellResultScreen');
}

function confirmSellFish(key) {
  document.getElementById('sbcTitle').textContent = 'هل تود البيع';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';sellFish('${key}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">موافق</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function sellAll() {
  const freshSardines = STATE.sardinesFreshness/100;
  STATE.coins += Math.floor(STATE.sardines * STATE.sardinesPrice * freshSardines);
  STATE.sardines = 0; STATE.sardinesFreshness = 100;
  OTHER_FISH_KEYS.forEach(k => {
    const p = k==='salmon' ? STATE.salmonPrice : k==='carp' ? STATE.carpPrice : k==='cod' ? STATE.codPrice : k==='tuna' ? STATE.tunaPrice : k==='squid' ? STATE.squidPrice : k==='sturgeon' ? STATE.sturgeonPrice : k==='shrimp' ? STATE.shrimpPrice : k==='hamour' ? STATE.hamourPrice : k==='oyster' ? STATE.oysterPrice : k==='lobster' ? STATE.lobsterPrice : k==='shark' ? STATE.sharkPrice : k==='crab' ? STATE.crabPrice : k==='silver' ? STATE.silverPrice : k==='shour' ? STATE.shourPrice : k==='seaSnake' ? STATE.seaSnakePrice : k==='seahorse' ? STATE.seahorsePrice : k==='chinesewhale' ? STATE.chinesewhalePrice : k==='deepmonster' ? STATE.deepmonsterPrice : FISH_INFO[k].price;
    const fresh = getFreshness(k)/100;
    STATE.coins += Math.floor((STATE[k]||0) * p * fresh);
    STATE[k] = 0;
    if(STATE.freshness) STATE.freshness[k] = 100;
  });
  updateCoinHud();
  openWarehouse();
}

// ══ MARKET ════════════════════════════════════════════════
function marketCard(type, isPremium) {
  const def        = BOAT_TYPES[type];
  const fleetFull  = STATE.boats.length >= 3;
  const canBuy     = !fleetFull && STATE.coins >= def.cost;
  const need       = def.cost - STATE.coins;
  const canvasId   = 'mktCanvas_'+type;

  return `
    <div class="market-card${isPremium?' premium':''}">
      <div class="market-card-header">
        <div class="market-canvas-wrap">
          <canvas id="${canvasId}" data-boat-type="${type}"></canvas>
        </div>
        <div class="market-info">
          <div class="market-name${isPremium?' premium':''}">${def.name}</div>
          <div class="market-price">🐟 Capacity: ${def.capacity}</div>
          <div class="market-price"><img alt="" src="https://oceanage2-b0350.web.app/assets/24fcbc6fcc58baad.webp" style="width:16px;height:16px;vertical-align:middle;object-fit:contain;"> Price: ${def.cost} coins</div>
          <div class="market-owned">Fleet: ${STATE.boats.length} / 3</div>
        </div>
      </div>
      <button class="buy-btn${isPremium?' premium':''}" onclick="buyBoat('${type}')" ${fleetFull||!canBuy?'disabled':''}>
        ${fleetFull ? '✅ Fleet Full' : canBuy ? '🛒 Buy' : '🛒 Buy'}
      </button>
      ${!fleetFull && !canBuy ? `<div class="market-note">Need ${need} more coins</div>` : ''}
    </div>`;
}


var BG_SNOWLAKE = 'https://oceanage2-b0350.web.app/assets/545fc021d2a2b67f.webp';

var BG_NIGHTLAKE = 'https://oceanage2-b0350.web.app/assets/8a51eb627027eff5.webp';

var BG_EGYPT = 'https://oceanage2-b0350.web.app/assets/46cd42acea4bbffe.webp';
var BG_CHINA = 'https://oceanage2-b0350.web.app/assets/f5372722d83f52ab.webp';
var BG_KSA = 'https://oceanage2-b0350.web.app/assets/1e9aabc7e01b6f30.webp';

var BG_DEFS = {
  day: {
    id: 'day',
    name: 'Sunny Day',
    desc: 'Bright sunny coastal morning.',
    price: 0,
    thumb: 'https://oceanage2-b0350.web.app/assets/796784058c0354bb.webp',
    src: BG_DAY
  },
  roman: {
    id: 'roman',
    name: 'المسرح الروماني',
    desc: 'Ancient Roman amphitheater at golden sunset.',
    price: 1,
    balanceOnly: true,
    balancePrice: '3',
    thumb: 'https://oceanage2-b0350.web.app/assets/2b1f515dd5828195.webp',
    src: BG_ROMAN
  },
  parisNight2: {
    id: 'parisNight2',
    name: 'باريس',
    price: 2,
    balanceOnly: true,
    balancePrice: '2',
    thumb: 'https://oceanage2-b0350.web.app/assets/1ce631bf3d7aaf3a.webp',
    src: BG_PARIS2
  },
  egyptAncient: {
    id: 'egyptAncient',
    name: 'مصر القديمه',
    price: 4,
    balanceOnly: true,
    balancePrice: '4',
    thumb: 'https://oceanage2-b0350.web.app/assets/b7b052cb8c1de4a6.webp',
    src: BG_EGYPT
  },
  ksa: {
    id: 'ksa',
    name: 'KSA',
    price: 4,
    balanceOnly: true,
    balancePrice: '4',
    thumb: 'https://oceanage2-b0350.web.app/assets/2ce356512482b52b.webp',
    src: BG_KSA
  },
  china: {
    id: 'china',
    name: 'الصين',
    price: 3,
    balanceOnly: true,
    balancePrice: '3',
    thumb: 'https://oceanage2-b0350.web.app/assets/79cc688902730b36.webp',
    src: BG_CHINA
  },
  snowLake: {
    id: 'snowLake',
    name: 'خلفية ثلجية',
    price: 2,
    balanceOnly: true,
    balancePrice: '2',
    thumb: 'https://oceanage2-b0350.web.app/assets/4acc1a84b11fbd8f.webp',
    src: BG_SNOWLAKE
  },
  nightLake: {
    id: 'nightLake',
    name: 'خلفية ليلية',
    price: 300000,
    thumb: 'https://oceanage2-b0350.web.app/assets/65b5e6ed317a759e.webp',
    src: BG_NIGHTLAKE
  }
};

var _pendingSetBg = null;

function buyBg(id) {
  const def = BG_DEFS[id];
  if(STATE.coins < def.price) return;
  STATE.coins -= def.price;
  STATE.bgInventory[id] = (STATE.bgInventory[id] || 0) + 1;
  updateCoinHud();
  showBgConfirm(id);
}

function showBgConfirm(id) {
  _pendingSetBg = id;
  const def = BG_DEFS[id];
  const body = document.getElementById('mktBody');
  body.innerHTML = `
    <div class="coin-bar"><img alt="" src="https://oceanage2-b0350.web.app/assets/24fcbc6fcc58baad.webp" style="width:16px;height:16px;vertical-align:middle;object-fit:contain;"> Coins: ${STATE.coins}</div>
    <div style="text-align:center;padding:30px 20px;">
      <img alt="" src="${def.thumb}" style="width:160px;border-radius:12px;border:2px solid #c8852a;margin-bottom:16px;">
      <div style="color:#ffd700;font-size:18px;font-family:'Cinzel',Georgia,serif;margin-bottom:8px;">${def.name}</div>
      <div style="color:#c8a060;font-size:13px;margin-bottom:24px;">Set as your background now or save for later?</div>
      <div style="display:flex;gap:12px;">
        <button class="bg-btn set" style="flex:1;padding:12px;" onclick="setBgNow()">🌄 Set Now</button>
        <button class="bg-btn" style="flex:1;padding:12px;background:linear-gradient(135deg,#3a1a06,#5a2e0a);color:#c8a060;border:2px solid #7a4a18;" onclick="openMarketTab('bgs')">← Back</button>
      </div>
    </div>`;
}

function setBgNow() {
  if(!_pendingSetBg) return;
  const id = _pendingSetBg;
  _pendingSetBg = null;
  if (id !== 'day') { applyBgFromInventory(id, 'market'); return; }
  applyBg(id);
  openMarketTab('bgs');
}

function showBgVisual(src, isLayered) {
  const bgImg = document.getElementById('bgImg');
  const bgLayers = document.getElementById('bgLayers');
  if (isLayered) {
    if (bgLayers) bgLayers.style.display = 'block';
    if (bgImg) bgImg.style.display = 'none';
  } else {
    if (bgLayers) bgLayers.style.display = 'none';
    if (bgImg) { bgImg.src = src; bgImg.style.display = 'block'; }
  }
}

// War background (from atomic bomb attacks) overrides the player's chosen
// background for 3 real-world days, then automatically reverts.
var BG_WAR = 'https://oceanage2-b0350.web.app/assets/b245cb1328713b60.webp';
var BG_WAR_MISSILE = 'https://oceanage2-b0350.web.app/assets/0f69868623662d39.webp';
var SIGN_POST_IMG = 'https://oceanage2-b0350.web.app/assets/7e82140647a7ad47.webp';
var ROCKET_MESSAGE_IMG = 'https://oceanage2-b0350.web.app/assets/175d608399441c03.webp';
var TRIBE_GOLD_ICON_IMG = 'https://oceanage2-b0350.web.app/assets/4aa38c1dfca2a2a9.webp';
var TRIBE_ATTACK_ICON_IMG = 'https://oceanage2-b0350.web.app/assets/45a734f68fb7d907.webp';
var MONSTER_ATTACK_IMG = 'https://oceanage2-b0350.web.app/assets/ea74a9c970f64936.webp';
var MONSTER_ARENA_BG_IMG = 'https://oceanage2-b0350.web.app/assets/bdf646634933b9c4.webp';
var MONSTER_BOSS_IMG = 'https://oceanage2-b0350.web.app/assets/f7453b7d26fbb334.webp';
var MONSTER_HP_BAR_IMG = 'data:image/webp;base64,UklGRh4EAABXRUJQVlA4WAoAAAAQAAAARAEAIQAAQUxQSAUCAAABGTJpG3LXv+MxDRH9n4Am9NDQcWxbte18MjMzdoM64Aa4pe4XM3ufc8G45Whs/fQPrZ++rRlfncjRozBiAibgzve85SmPeNgtv8hPfvCzCQ+447abRgFIUsB0moRUoQDOCQmQCpAEUCYKQqBYFEhCAGTKoklCq0DRBlFaQ8KqToFJQiohRKcmAFUFkohqQBLQBBQDaAIogkKSSiAg6wlAooCgJEgNtilQo+aWClJuOZ0ir3vSgz72kec8StrmH3phA5M/fwIQcWF9gXaMbUsVOtz4zimTJzBfduVPAJGCBJBIwIUsuFPWXDN/A2k8jOyYHSSA5Gg2WZBDBmQ5jeyphK/c3V4w2aTnysX9i//pwQ+534W22YckPSiY/nMRunAPEu1DWwf6b3Eg3ScUXTiz/2QS+w+S6kKTLrTNDgTSh9OHZhcqu9CPqgOF03kHghqY/jPO6cGne3EhfSZA5PoxoxBBzIIrNtktIGQnjxbcJUvBA3m0NC5lN3fLDq5kF/fJXu6V/YIQGxEE+B535wXHnbv1yMRxwac+8aEnDSDnZ2eZKNRokkpwTlGmgJICmSBCWlKIBAkwFYhAkJCUFLrNDVWShKQRFEhqBEicQAXIUkRsCVmaiiAkVZAKgotNQgpBVCEJhKzYuCJZSJIFAUGm4GSUCsoY8yIVcn52Pse909jO3vUMAFZQOCDyAQAAMA4AnQEqRQEiAD4xGIpEIiGIIggQAYJaW4K/pSvnCoFLAIv/MTIALdqFwG8DSw2s2mfB21DT3aEmHkHx2X+J/Vhv5wU8hOkV7YM4ic3XAAKH6O7mQFRG/S2oYk3/8iPplRM8Q43YD5q//x/9V5Kto182flaiHaGkfKgA/v4tRNxmwreP/z+cP1v+U3vpf/6g14/9XpL//VDz/68LrgZX2C1liRL/O12RJrXcq36QBk8ivH6WwtclgE4Wu7d8xeE6NMJWfwfAPJ9rsXDiSDJ5uu3T8zP1DFsmcIURhxJfeJl4bCUaBoTz5Glv6goKm3TqgmJ0DyGr/CCbG6ioyJkz/JeBu3h6UGYreOqRcuXCzRphgx/5kxf/qPrLqpCYdYQK9rC9bLZE5yZE0oU+pmiLfaFVMRrAaDFd/KJRLiB4U+G6BNbtgIFwl9rk/J/2hQV+ZNMhbJjE/tVL8MSaYIvll965/E503WulNN2sinEIlw1FsepYHxgEQdEmFpoYumpbbTp9fUcBsTLP7/zkdbE4Ne6WIQSv4NAhPnv0ej2z+qOQwIoc9ANT6jkTv2MTVGvdiOAX7OUGF7kENSk8wToTxiE3VqF8RlcSVc8nJc6OfE5GPZe6JKfsvH5qX2Etu3wOvdVI04wCVRwCdwazFz64AAAA';
var SHIP_IMPACT_FX_IMG = 'https://oceanage2-b0350.web.app/assets/53fb2a60891f81dd.webp';
var TRIBE_MEDAL_IMG = 'https://oceanage2-b0350.web.app/assets/4cc6519bcb806a5d.webp';
var TRIBE_CROWN_IMG = 'https://oceanage2-b0350.web.app/assets/57401903ce063b3c.webp';
var RANK_ICON_IMG = 'https://oceanage2-b0350.web.app/assets/2f36ffba6316e141.webp';
var INCOME_ICON_IMG = 'https://oceanage2-b0350.web.app/assets/6efe64795c9cf4ba.webp';
var TOOLBOX_SMALL_IMG = 'https://oceanage2-b0350.web.app/assets/e548296f6135d24a.webp';
var TOOLBOX_MEDIUM_IMG = 'https://oceanage2-b0350.web.app/assets/d9b9ad0b92679cac.webp';
var TOOLBOX_LARGE_IMG = 'https://oceanage2-b0350.web.app/assets/536ff7132f07ed84.webp';
var TOOLBOX_ADVANCED_IMG = 'https://oceanage2-b0350.web.app/assets/1a3ec8133c5bacb9.webp';
var WAR_BG_DURATION_MS = 3 * 24 * 60 * 60 * 1000;

function isBotWarBgActive(botId) {
  const bot = BOT_PLAYERS.find(p => p.id === botId);
  return !!(bot && bot._warBgExpiry && Date.now() < bot._warBgExpiry);
}

function triggerWarBg(type, botId) {
  const bot = BOT_PLAYERS.find(p => p.id === botId);
  if (!bot) return;
  bot._warBgExpiry = Date.now() + WAR_BG_DURATION_MS;
  bot._warBgType = type || 'atomic';
  refreshBgDisplay();
}

// Real-player counterpart to triggerWarBg above. Bots keep their war-bg
// state in a plain in-memory object (BOT_PLAYERS), which works fine since
// bots aren't real accounts. A real player's war bg has to actually live on
// THEIR Firestore doc — otherwise it only ever shows in the attacker's own
// momentary view and neither the victim nor any other visitor ever sees it,
// which is exactly the bug this fixes. Gives immediate local feedback to
// the attacker (their current view of the target's lake) while the write
// to the target's actual doc happens server-side.
function triggerWarBgReal(type, targetUid) {
  STATE._visitWarBgType = type || 'atomic';
  STATE._visitWarBgExpiry = Date.now() + WAR_BG_DURATION_MS;
  refreshBgDisplay();
  oaCallFunction('triggerWarBackground', 'europe-west1', { targetUid, warBgType: STATE._visitWarBgType })
    .catch(err => {
      console.error('triggerWarBackground failed:', err);
      // TEMP DEBUG — this call being silent (only console.error) is exactly
      // why revisiting reverted to default: the server write never landed,
      // but nothing on screen said so. Remove this alert once confirmed working.
      alert('triggerWarBackground failed: ' + (err && err.message ? err.message : err));
    });
}

// Sign/message display is independent of the background — some weapons (missile_message)
// leave a message on the sign without swapping the background at all. Like the war
// background, it's tied to whichever bot's lake was attacked and must never bleed
// into the player's own home lake or other bots' lakes.
function isBotSignActive(botId) {
  const bot = BOT_PLAYERS.find(p => p.id === botId);
  return !!(bot && bot._signExpiry && Date.now() < bot._signExpiry);
}

function triggerAttackSign(botId) {
  const bot = BOT_PLAYERS.find(p => p.id === botId);
  if (!bot) return;
  bot._signExpiry = Date.now() + WAR_BG_DURATION_MS;
  refreshSignDisplay();
}

// Real-player counterpart to triggerAttackSign (bots): persists the sign
// + message on the TARGET's Firestore doc via triggerAttackSign (Cloud
// Function), so the victim sees it on their own lake and any other real
// visitor sees it too — not just the attacker's own session.
function triggerAttackSignReal(targetUid, message) {
  STATE._visitSignExpiry = Date.now() + 2 * 24 * 60 * 60 * 1000;
  STATE._visitSignMessage = message || '';
  STATE._visitSignAttackerName = STATE.username || STATE.playerName || 'أنت';
  STATE._visitSignAttackerUid = (window.oaAuth && window.oaAuth.uid) || null;
  refreshSignDisplay();
  oaCallFunction('triggerAttackSign', 'europe-west1', { targetUid, message: message || '' })
    .catch(err => console.error('triggerAttackSign failed:', err));
}

function refreshSignDisplay() {
  const hotspot = document.getElementById('missileSignHotspot');
  if (!hotspot) return;
  let active;
  if (STATE._visiting && STATE._visitingIsReal) {
    active = !!(STATE._visitSignExpiry && Date.now() < STATE._visitSignExpiry);
  } else if (STATE._visiting) {
    active = isBotSignActive(STATE._visitingBotId);
  } else {
    // Own lake: someone else attacked us with a message weapon —
    // STATE._ownSignExpiry is picked up from oaSyncBoats()'s periodic read.
    active = !!(STATE._ownSignExpiry && Date.now() < STATE._ownSignExpiry);
  }
  if (active) {
    hotspot.style.display = 'block';
    const signImg = document.getElementById('signPostImg');
    if (signImg) signImg.src = SIGN_POST_IMG;
    signAttackerPic().then(pic => paintSignAvatar(document.getElementById('signAvatarBtn'), pic));
  } else {
    hotspot.style.display = 'none';
  }
}

function refreshBgDisplay() {
  // War background is tied to whichever bot's lake was attacked. It only
  // shows while visiting that specific bot, and never touches the player's
  // own home lake.
  if (STATE._visiting && isBotWarBgActive(STATE._visitingBotId)) {
    const bot = BOT_PLAYERS.find(p => p.id === STATE._visitingBotId);
    const isMissile = bot._warBgType === 'missile';
    const warImg = isMissile ? BG_WAR_MISSILE : BG_WAR;
    showBgVisual(warImg, false);
    return;
  }

  // Real-player war background: this is the one that's server-synced (see
  // triggerWarBgReal), so it shows for the visitor here AND, further below,
  // on the attacked player's own lake and to any other visitor too.
  if (STATE._visiting && STATE._visitingIsReal &&
      STATE._visitWarBgExpiry && Date.now() < STATE._visitWarBgExpiry) {
    const warImg = STATE._visitWarBgType === 'missile' ? BG_WAR_MISSILE : BG_WAR;
    showBgVisual(warImg, false);
    return;
  }

  // Visiting a real player's island: show THEIR synced background, not
  // your own. (Previously this always fell through to STATE.activeBg below,
  // so every visited island silently showed the visitor's own background.)
  if (STATE._visiting && STATE._visitingIsReal) {
    let visitId = STATE._visitActiveBg || 'day';
    if (visitId !== 'day' && STATE._visitActiveBgExpiry && Date.now() >= STATE._visitActiveBgExpiry) {
      visitId = 'day';
    }
    if (visitId === 'day') {
      showBgVisual(null, true);
    } else {
      const visitDef = BG_DEFS[visitId];
      showBgVisual(visitDef ? visitDef.src : null, false);
    }
    return;
  }

  // Own lake: if we've been hit with an atomic/missile attack, show the war
  // background there too — STATE._ownWarBgExpiry/_ownWarBgType are picked up
  // from our own Firestore doc inside oaSyncBoats()'s periodic read.
  if (!STATE._visiting && STATE._ownWarBgExpiry && Date.now() < STATE._ownWarBgExpiry) {
    const warImg = STATE._ownWarBgType === 'missile' ? BG_WAR_MISSILE : BG_WAR;
    showBgVisual(warImg, false);
    return;
  }

  // A chosen background (market/inventory) lasts 3 real-world days, then
  // reverts to the default Sunny Day background.
  if (STATE.activeBg !== 'day' && STATE.activeBgExpiry && Date.now() >= STATE.activeBgExpiry) {
    STATE.activeBg = 'day';
    STATE.activeBgExpiry = null;
    if (typeof window.oaSyncBg === 'function') window.oaSyncBg();
  }
  const id = STATE.activeBg;
  if (id === 'day') {
    showBgVisual(null, true);
  } else {
    const def = BG_DEFS[id];
    showBgVisual(def ? def.src : null, false);
  }
}

function openMissileMessageView() {
  let name, message;
  if (STATE._visiting && STATE._visitingIsReal) {
    // Visiting a real player's lake (whether we're the one who attacked, or
    // someone else did before us) — read the synced sign, not local state.
    name = STATE._visitSignAttackerName || 'لاعب';
    message = STATE._visitSignMessage || '';
  } else if (STATE._visiting) {
    // Visiting a bot — bots have no Firestore doc, so this stays local.
    name = STATE.username || 'أنت';
    message = STATE.lastAttackMessage || '';
  } else {
    // Our own lake — someone else attacked us and left a message.
    name = STATE._ownSignAttackerName || 'لاعب';
    message = STATE._ownSignMessage || '';
  }
  const body = document.getElementById('missileViewBody');
  body.textContent = '';
  const nm = document.createElement('div'); nm.className = 'mvp-name'; nm.textContent = 'من: ' + name;
  nm.onclick = openSignSenderMenu;
  const ms = document.createElement('div'); ms.className = 'mvp-msg'; ms.textContent = message;
  body.appendChild(nm); body.appendChild(ms);
  const expiry = !STATE._visiting ? STATE._ownSignExpiry : null;
  if (expiry) {
    const duration = document.createElement('div');
    duration.className = 'mvp-name';
    duration.dataset.temporaryExpiry = String(expiry);
    duration.textContent = temporaryRemainingText(expiry);
    body.appendChild(duration);
  }
  window._signSenderName = name;
  // The attacker's picture (was always showing our own picture by mistake).
  const avatar = document.getElementById('missileViewAvatar');
  paintSignAvatar(avatar, null);
  signAttackerPic().then(pic => paintSignAvatar(avatar, pic));
  document.getElementById('missileViewOverlay').style.display = 'flex';
}

// Who left the sign on the lake we're looking at, and their picture.
function signAttackerUid() {
  if (STATE._visiting && STATE._visitingIsReal) return STATE._visitSignAttackerUid || null;
  if (STATE._visiting) return (window.oaAuth && window.oaAuth.uid) || 'me'; // bot lakes: only we attack them
  return STATE._ownSignAttackerUid || null;
}
const _userPicCache = {};
async function signAttackerPic() {
  const uid = signAttackerUid();
  if (!uid) return null;
  if (uid === 'me' || (window.oaAuth && uid === window.oaAuth.uid)) return STATE.profilePic || null;
  if (uid in _userPicCache) return _userPicCache[uid];
  try {
    const url = 'https://firestore.googleapis.com/v1/projects/' + firebaseConfig.projectId +
      '/databases/(default)/documents/users/' + encodeURIComponent(uid) + '?mask.fieldPaths=profilePic';
    const r = await fetch(url, { headers: { 'Authorization': 'Bearer ' + window.oaAuth.idToken } });
    const d = r.ok ? await r.json() : null;
    _userPicCache[uid] = (d && d.fields && d.fields.profilePic && d.fields.profilePic.stringValue) || null;
  } catch (e) { return null; }
  return _userPicCache[uid];
}
function paintSignAvatar(el, pic) {
  if (!el) return;
  if (pic) {
    el.style.backgroundImage = `url('${pic}')`;
    el.innerHTML = '';
  } else {
    el.style.backgroundImage = '';
    el.innerHTML = DEFAULT_AVATAR_SVG;
  }
}

// v135: tap the sender's name or picture → standard black popup: عرض الصفحة / رجوع
function openSignSenderMenu() {
  const uid = signAttackerUid();
  const me = window.oaAuth && window.oaAuth.uid;
  if (!uid || uid === 'me' || uid === me) return;     // it's our own message
  document.getElementById('sbcTitle').textContent = window._signSenderName || 'لاعب';
  document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">
    ${sbcRow(`openSignSenderPage('${uid.replace(/[^A-Za-z0-9_-]/g, '')}')`, 'عرض الصفحة')}
    ${sbcRow('', 'رجوع', true)}
  </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}
function openSignSenderPage(uid) {
  closeMissileMessageView();
  openIsland(uid);
}

function closeMissileMessageView() {
  document.getElementById('missileViewOverlay').style.display = 'none';
}

function applyBg(id) {
  // Every real background goes through the server (spends it from the real
  // inventory + applies the war-background rule). Only free 'day' stays local.
  if (id !== 'day') { applyBgFromInventory(id, 'none'); return; }
  const def = BG_DEFS[id];
  // Consume one from inventory (day is always free)
  if(def.price > 0 && (STATE.bgInventory[id] || 0) > 0) {
    STATE.bgInventory[id]--;
  }
  STATE.activeBg = id;
  STATE.activeBgExpiry = id === 'day' ? null : Date.now() + 7 * 24 * 60 * 60 * 1000;
  // Free default background: the server saves it (activeBg is server-only).
  STATE._bgSyncTs = Date.now(); // don't let a sync in flight flip it back
  oaCallFunction('resetBackground', 'europe-west1', {}).catch(err => console.error('resetBackground failed:', err));

  // Applying a background can end a war background showing on the lake
  // you're currently visiting — except the night background, which never
  // overrides a war background.
  if (STATE._visiting && id !== 'nightLake') {
    const bot = BOT_PLAYERS.find(p => p.id === STATE._visitingBotId);
    if (bot) bot._warBgExpiry = null;
  }

  refreshBgDisplay();
}


function crewCard() {
  const items = [
    { key: 'sailor',  name: 'بحار',        img: SAILOR_IMG },
    { key: 'murshid', name: 'مرشد',        img: GUIDE_IMG },
    { key: 'lucky',   name: 'طاقم الحظ',   img: LUCKY_IMG },
    { key: 'fishTrader', name: 'تاجر سمك', img: TRADER_IMG },
    { key: 'police',  name: 'شرطي',        img: POLICE_IMG },
    { key: 'thief',   name: 'لص',          img: THIEF_IMG },
    { key: 'robber',  name: 'حرامي',       img: ROBBER_IMG },
    { key: 'spy',     name: 'جاسوس',       img: SPY_IMG }
  ];
  return `<div style="background:#fff;min-height:100vh;">` + items.map(it => `
    <div onclick="openCrewDetail('${it.key}')" style="display:flex;justify-content:space-between;align-items:center;padding:14px;border-bottom:2px solid #999;cursor:pointer;">
      <span style="color:#2f6fd0;font-size:16px;">تفاصيل</span>
      <div style="display:flex;align-items:center;gap:12px;">
        <span style="font-size:20px;color:#111;">${it.name}</span>
        <img alt="" src="${it.img}" style="width:44px;height:44px;object-fit:contain;">
      </div>
    </div>`).join('') + `
    <div style="padding:16px;">
      <button onclick="showScreen('mainScreen')" style="width:100%;padding:14px;border:1px solid #ccc;border-radius:8px;background:#eee;color:#333;font-size:15px;cursor:pointer;">← عودة</button>
    </div>
  </div>`;
}

function toggleCrewSection() {
  window._crewOpen = window._crewOpen === false ? true : false;
  openMarketTab('crew');
}

var ROCKET_SMALL_IMG = "https://oceanage2-b0350.web.app/assets/8ea2c816b09a8c68.webp";
var ROCKET_MEDIUM_IMG = "https://oceanage2-b0350.web.app/assets/8811471e81c5c72d.webp";
var ROCKET_LARGE_IMG = "https://oceanage2-b0350.web.app/assets/02c3ff2dca4e4e5e.webp";
var SELL_AVG_IMG = "https://oceanage2-b0350.web.app/assets/1e319021de9c6f11.webp";
var SELL_GOOD_IMG = "https://oceanage2-b0350.web.app/assets/fcd4a85c31200304.webp";
var SELL_BAD_IMG = "https://oceanage2-b0350.web.app/assets/079cf1cef94ec832.webp";
var EXCHANGE_ICON_IMG = 'data:image/webp;base64,UklGRigIAABXRUJQVlA4WAoAAAAQAAAAfAAAdgAAQUxQSJACAAABoHPb1rHt2a8+27Zt27bR2/4Htu3vi1PafKokrW1bL3bwPM99dIdNREwA/kdZpU69+nVqFKVO1++YfEtROhyiZuPgfqH+hLDuoNXCiGh6TjQ0vyoSuhwQxf30GkIhHT/n70X69kb3az0VMMBf/exgjF7eYpQ+fmKcHkoZqb0fGau1txmtrT3Uv1QX+Y40QEuFVL4F0eZaVCp8akoe1IXiUJ3PVPjnV7JR8yEol2iwqgJzngfwisKPMFhdgXKtcpGjQXkYfVSOYs/no/gk7Mr1l7ppAabFKDXFAIzfIfWrUF09mO8iRKEiNThsL0QZaMHllDDg9AkZ2oPbihBe9gOZn6yRy9xAhPbIUV4+DYJs5QMSP/vgYh/ovTIpZC3QidFMui1Ot1bpVmzggcigdwIpVoHglQqQYssRv8KPSEM5pKNUN6TYSwj4C5IVNhDwemZP9kCySgiYuS8nmpxkNwIuZ76JmidAwBnmnwh5FSDeIiZV6IiAK6g2K9vnCPgrCiZD7T8h4OEUFYiawilB8VQ4Qfmi+KpRc1l41L0ruHeo/GZodagfWSFTjf+yNGXi9j7gpA0FB/mAD4o6ATw8KlLqBVCqKQERTnUDqIwyQz9UXSMCGXqh7hFD9FGqdEkGQvTwOV2UCtHed/QBKVqjvtgBKRaZoh+IMWOnJT1BjLRC+W/xjIUTcvzGwhkqAsCvOQrloEC+prWAmsiepQk0NchfNd6kasccQGVoq5D8QOYQlb+B4dpKf/4mvwwNwvQWPfMw/lQwMP9WKHB4fyBwOTIMeI3hB/iNYDM8l7qD83a+foF/T3UQYS0vnyDKKx4qEGnGHKI9aqkcEZdYuYSwx+o9juifU5iFlGx5Ncn7K/AfaVZQOCByBQAA8BsAnQEqfQB3AD4xFIdCoiEMPF8yEAGCWgNuxiIL8AISmkf8V1+1q+q/jt+THzZ19+kffr8ocy88f/O/HZ/RvYB5gH6Jf6P+zf3DsI/xP0Af0b+s/9z/U++P6APQA/r//M9Xj1CPQA/ar1V/83+6fwJ/t/+5XwI/sF/+f+h2AHU4vlSgB/LOpWpkK0Uro59cZwVM2/QNrGLj+PaKBuU9Uu7C9L5RYXz6vHBHjQuAW9TE7KXKoMETVuWKCrOstiXr5lRKsRS1C7aP7zD4V04is7harhTxqfsuX9w1Bzb1BVKWv3xFni6GAAD+95Drj//6nCOlct5HXfaXt0qYZyY5b0Y1GrnklN6FF06ML1GVr5gONcmpo0QnCUX9ZWG5DiFrJh0basjdHIfQ0IWwHqsji/s2IwLjYekuDaOqbgqGlD11IRdSYCdOUzQ2Jce/9P/4fP//0HDnPYor3HvIS71Y/x//9dax0VGw0CPn1BD0/4Fr+bgLPIsR86pKWdc/ir6gKL5oTOsmf//jr48Zbar5OBvZNlr2usM7JXdeTwiE9w7Nrtzo+czAlbOKRz//6+WQIr0zLZPc0Da/s29rtKGRb5xa7ShkXBPRN5I4G/aP9Qyd1GNwanGZo18Xyix0rMe1nQnAFGCMw2PHO4eRLZFJB3h/+DakAojEbOHpnKZw/+3/CBXGC38ex/FqV3fIDS1lx8fXagPIrRfxTAlbEhHwRQbVkcXMXg+ZBttNaR64jw8RXO8akeuIvH7UDIe6j3jcn+qvipxEzmiIztV4nKJ4SSzpdoCESqJ2SymmBjMmynUUM7WrB1pRBPGD2qYnnXV936y7egXY8Gt7lgaTf1ts8ux/7eDkAtbML/dyDhpx4Np8cogi7j3T2eYz6u/KjqmQTajCPD9GXLRGxZ1XGeIRlyTwXQSb9TmcNKE18cIPFIMRVoxFZAf//8ekNyWDBmfkZ0asG0umH+fMLPdUUUuLTJf+d37//6j1u/odTxqDlQYD9bQfZIl5MIoHCoqcnsItrRuhpzXupW1Dn9hgC7K6QeW6wb9pMtmjAFnCU+l2j6R3u9b2R5j2P//HJGYjLssDF5rlUQl3Zr9whirY4JXCximOWA5rkqAzYCQABe+H//xmK2zwE/98tJex4WgqrEisQfiLNmNWnnvJ9dgqXnKxJVBJBq+ofU/0w5/iLyYO9TD/G1tZuHjU9tKdKOOW8aG2Msirurofaf+Iehy8vZQP///jouaSxuSPCfAF5o/UCdHor6oHOGaUGxw2QT6BWPWoxeBKfDoqGLLHVbUkKyGfL8hvc0C8f4KoLzABwpNU7O+TAtaQH/gymUoI7qiQhBOAGs/4o+0kjoZj64vLf1NeiygsiBUhKzX10a+pci8pfzAaeHMHbcFjAaeHERt9YbktfkkcVdqOS1+SI3/IqKqAN9exOMKvkNLmuTb715NXbkVd8HjtNYxkH1XvLg4Il7dgX5Gb+onKH8Qt3e6BNGZLZiv1MK72LspR6zASUWR5p33gwTFt+R9KcITV2xgO5C8MaTwMQkQE/leNeeB3THAYOh42MCl61ZdsrBPPN7cYSaS/YGj/jsK2xnY0+9m+kRTs+cYZ7a4fDTmlad73WFhGDAKN5l2M2Jxnd72+L6tua6Usa4YShnM/4zb38nmjFOC5ER0VzmimTVJifgePkVDUwtZPIds/XuktRDADHEBT3IpE0Qxal+nxQubm49IKxAnMGf7N/ga+pZ/cc6fmxP//x1f//HLX//xvSvUdOMkVXNHaxbBXApKYiRcAJ+pgFOutbqvy/IZmY7wGlTgbthBpV0suyUfSmIZwDrQo/VVHSfCAfMX97sd/RNykswCwEpAAAAA=';
var BOMB_ATOMIC_IMG = "https://oceanage2-b0350.web.app/assets/182ecd6676fac547.webp";
var ATOMIC_EXPLOSION_IMG = 'https://oceanage2-b0350.web.app/assets/9761344241a9cb8a.webp';
var ATOMIC_FLAMELICK_IMG = 'https://oceanage2-b0350.web.app/assets/08f1a525904da386.webp';
var ATOMIC_SMOKE_IMG = 'https://oceanage2-b0350.web.app/assets/2fb13766b5f8ae3d.webp';
var HURRICANE_IMG = 'https://oceanage2-b0350.web.app/assets/e983d0c1d01e2551.webp';
var HURRICANE_BOOM_IMG = 'https://oceanage2-b0350.web.app/assets/dc24736a09221222.webp';
var FIREBALL_WEAPON_IMG = 'https://oceanage2-b0350.web.app/assets/bf1d8a764364ca91.webp';
var LIGHTNING_WEAPON_IMG = 'https://oceanage2-b0350.web.app/assets/1eecae6024a0150f.webp';
var MISSILE_EXPLOSION_WEAPON_IMG = 'https://oceanage2-b0350.web.app/assets/d29423e90a15b6fb.webp';
var LIGHTNING_BOOM_IMG = 'https://oceanage2-b0350.web.app/assets/18a7ad6cde1724b0.webp';
var GOLD_FRAME_IMG = 'https://oceanage2-b0350.web.app/assets/c8057459ad24fc7f.webp';
var TRIBE_PRIVATE_BTN_IMG = 'https://oceanage2-b0350.web.app/assets/b2b3e40f891d56e1.webp';
var TRIBE_RANK_HOME_BTN_IMG = 'https://oceanage2-b0350.web.app/assets/a4a258207cc87584.webp';
var TRIBE_RANK_MEMBERS_BTN_IMG = 'https://oceanage2-b0350.web.app/assets/0c31c7c8ebd7a155.webp';
var TRIBE_INFO_BTN_IMG = 'https://oceanage2-b0350.web.app/assets/f2d2084f99015cb3.webp';
var TRIBE_MESSAGE_BTN_IMG = 'https://oceanage2-b0350.web.app/assets/f242eae31a98219d.webp';
var TRIBE_MEMBERS_BTN_IMG = 'https://oceanage2-b0350.web.app/assets/98f67a0b661e97b5.webp';
var GOLD_DIVIDER_IMG = 'https://oceanage2-b0350.web.app/assets/7cffa560024efc8b.webp';
var TRIBE_STATEMENT_DIVIDER_IMG = 'https://oceanage2-b0350.web.app/assets/428493eb707a207f.webp';
var TRIBE_STATEMENT_DIVIDER_IMG_2 = 'https://oceanage2-b0350.web.app/assets/392d23b4ebde6f67.webp';
const BALANCE_ICON_IMG = "https://oceanage2-b0350.web.app/assets/bef4624dcf72479e.webp";

const STEAL_SHIP_IMG = "https://oceanage2-b0350.web.app/assets/0c60dc660b5be36d.webp";
var WEAPON_DEFS = {
  rocket_small: { name: 'صاروخ صغير', img: ROCKET_SMALL_IMG, damage: 500, price: 100000, balancePrice: '0.99' },
  rocket_medium: { name: 'صاروخ متوسط', img: ROCKET_MEDIUM_IMG, damage: 2000, price: 400000, balancePrice: '2' },
  rocket_large: { name: 'صاروخ كبير', img: ROCKET_LARGE_IMG, damage: 10000, price: 2000000, balancePrice: '2.50' },
  missile_message: { name: 'رسالة صاروخ', img: ROCKET_MESSAGE_IMG, damage: 10000, price: 2000000, balancePrice: '2.50', hasMessage: true },
  lightning: { name: 'البرق', img: LIGHTNING_WEAPON_IMG, damage: 70000, price: 10000000, balancePrice: '3.50' },
  hurricane: { name: 'الاعصار', img: HURRICANE_IMG, damage: 70000, price: 10000000, balancePrice: '3.50' },
  fireball_weapon: { name: 'كرة النار', img: FIREBALL_WEAPON_IMG, damage: 70000, price: 10000000, balancePrice: '3.50' },
  bomb_atomic: { name: 'قنبلة ذرية', img: BOMB_ATOMIC_IMG, damage: 70000 },
  missile_explosion: { name: 'رسالة تفجير', img: MISSILE_EXPLOSION_WEAPON_IMG, damage: 70000, hasMessage: true }
};

function weaponsSection() {
  const keys = Object.keys(WEAPON_DEFS);
  return `<div style="background:#fff;">` + keys.map(key => {
    const w = WEAPON_DEFS[key];
    return `
    <div onclick="openWeaponDetail('${key}')" style="display:flex;justify-content:space-between;align-items:center;padding:14px;border-bottom:2px solid #999;cursor:pointer;">
      <span style="color:#2f6fd0;font-size:16px;">تفاصيل</span>
      <div style="display:flex;align-items:center;gap:12px;">
        <span style="font-size:20px;color:#111;">${w.name}</span>
        <img alt="" src="${w.img}" style="width:50px;height:auto;object-fit:contain;transform:rotate(${weaponIconRotDeg(key)}deg);">
      </div>
    </div>`;
  }).join('') + `</div>`;
}

function openWeaponDetail(key) {
  const w = WEAPON_DEFS[key];
  const inv = (STATE.weapons && STATE.weapons[key]) || 0;
  const body = document.getElementById('mktBody');
  const hdr = document.getElementById('mktHeader');
  const tabsBar = document.getElementById('mktTabsBar');
  if(hdr) hdr.style.display = 'none';
  if(tabsBar) tabsBar.style.display = 'none';

  if (key === 'bomb_atomic' || key === 'missile_explosion') {
    const packs = [
      { qty: 1,  price: '6' },
      { qty: 5,  price: '25' },
      { qty: 10, price: '48' },
      { qty: 20, price: '90', best: true }
    ];
    body.innerHTML = `
      <div class="mkd-page">
        <div class="mk-topbar"><span class="mk-title">${w.name}</span></div>
        <div class="mkd-info">
          <img alt="" src="${w.img}" style="width:72px;height:72px;object-fit:contain;">
          <div class="mkd-desc">تسبب خسائر تقدر بحوالي <b>${w.damage.toLocaleString('en-US')}</b> نقطة لجميع سفن اللاعب الذي يتم الهجوم عليه</div>
          ${inv > 0 ? `<div class="mkd-inv">في المخزون: ${inv}</div>` : ''}
        </div>
        <div class="mkd-rows">
          ${packs.map(p => `
            <div onclick="confirmBuyWeaponBalance('${key}',${p.qty},'${p.price}')" class="mkd-row${p.best ? ' best' : ''}">
              ${p.best ? `<div class="mkd-badge-best">الأكثر توفيراً</div>` : ''}
              <div class="mkd-row-left">
                <img alt="" src="${w.img}" style="width:30px;height:30px;object-fit:contain;flex-shrink:0;">
                <div style="text-align:right;">
                  <div class="mkd-row-qty">×${p.qty}</div>
                  <div class="mkd-row-sub">${w.name}</div>
                </div>
              </div>
              <div class="mkd-row-right">
                <img alt="" src="${BALANCE_ICON_IMG}" style="height:30px;width:auto;object-fit:contain;flex-shrink:0;">
                <span class="mkd-row-price">${p.price}</span>
              </div>
            </div>`).join('')}
        </div>
        <div class="mk-back-wrap">
          <button onclick="openMarketTab('weapons')" class="mk-back-btn">← عودة</button>
        </div>
      </div>`;
    return;
  }

  const DUAL_CURRENCY_WEAPONS = ['rocket_small', 'rocket_medium', 'rocket_large', 'missile_message', 'hurricane', 'fireball_weapon', 'lightning'];
  if (DUAL_CURRENCY_WEAPONS.includes(key)) {
    const hudIcons = document.querySelectorAll('#hudRow2 img.hud-counter-icon');
    const goldIconSrc = hudIcons[0] ? hudIcons[0].src : '';
    const rows = [
      { mode: 'gold',    qty: 1,  label: w.price.toLocaleString('en-US'),        icon: goldIconSrc },
      { mode: 'balance', qty: 1,  label: w.balancePrice,                  icon: BALANCE_ICON_IMG },
      { mode: 'gold',    qty: 5,  label: (w.price * 5).toLocaleString('en-US'),  icon: goldIconSrc },
      { mode: 'gold',    qty: 10, label: (w.price * 10).toLocaleString('en-US'), icon: goldIconSrc }
    ];
    body.innerHTML = `
      <div class="mkd-page">
        <div class="mk-topbar"><span class="mk-title">${w.name}</span></div>
        <div class="mkd-info">
          <img alt="" src="${w.img}" style="width:72px;height:72px;object-fit:contain;transform:rotate(${weaponIconRotDeg(key)}deg);">
          <div class="mkd-desc">${w.aoe ? 'تسبب' : 'يسبب'} خسائر تقدر بحوالي <b>${w.damage.toLocaleString('en-US')}</b> نقطة ${w.aoe ? 'لجميع سفن' : 'للسفينة الخاصة ب'}اللاعب الذي يتم الهجوم عليه</div>
          ${inv > 0 ? `<div class="mkd-inv">في المخزون: ${inv}</div>` : ''}
        </div>
        <div class="mkd-rows">
          ${rows.map(r => `
            <div onclick="${r.mode === 'gold' ? `confirmBuyWeapon('${key}',${r.qty})` : `confirmBuyWeaponBalance('${key}',${r.qty},'${r.label}')`}" class="mkd-row">
              <div class="mkd-row-left">
                <img alt="" src="${w.img}" style="width:30px;height:30px;object-fit:contain;flex-shrink:0;transform:rotate(${weaponIconRotDeg(key)}deg);">
                <div style="text-align:right;">
                  <div class="mkd-row-qty">×${r.qty}</div>
                  <div class="mkd-row-sub">${r.mode === 'gold' ? 'بالذهب' : 'بالرصيد'}</div>
                </div>
              </div>
              <div class="mkd-row-right">
                <img alt="" src="${r.icon}" style="height:${r.mode === 'gold' ? 22 : 30}px;width:auto;object-fit:contain;flex-shrink:0;">
                <span class="mkd-row-price">${r.label}</span>
              </div>
            </div>`).join('')}
        </div>
        <div class="mk-back-wrap">
          <button onclick="openMarketTab('weapons')" class="mk-back-btn">← عودة</button>
        </div>
      </div>`;
    return;
  }

  const weaponIconSizes = { rocket_small: 30, rocket_medium: 38, rocket_large: 48 };
  const iconSize = weaponIconSizes[key] || 38;
  const rowsPlain = [
    { qty: 1,  label: 'شراء 1',           price: w.price },
    { qty: 1,  label: 'شراء 1 بالرصيد',   price: w.price, balance: true },
    { qty: 5,  label: 'شراء 5',           price: w.price * 5 },
    { qty: 10, label: 'شراء 10',          price: w.price * 10 }
  ];
  body.innerHTML = `
    <div class="mkd-page">
      <div class="mk-topbar"><span class="mk-title">${w.name}</span></div>
      <div class="mkd-info">
        <img alt="" src="${w.img}" style="width:${iconSize}px;height:${iconSize}px;object-fit:contain;transform:rotate(${weaponIconRotDeg(key)}deg);">
        <div class="mkd-desc">${w.aoe ? 'تسبب' : 'يسبب'} خسائر تقدر بحوالي ${w.damage.toLocaleString('en-US')} نقطة ${w.aoe ? 'لجميع سفن' : 'للسفينة الخاصة ب'}اللاعب الذي يتم الهجوم عليه</div>
        ${inv > 0 ? `<div class="mkd-inv">في المخزون: ${inv}</div>` : ''}
      </div>
      <div class="mkd-rows">
        ${rowsPlain.map(r => `
          <div onclick="confirmBuyWeapon('${key}',${r.qty})" class="mkd-row">
            <div class="mkd-row-left">
              <img alt="" src="${w.img}" style="width:${iconSize}px;height:${iconSize}px;object-fit:contain;flex-shrink:0;transform:rotate(${weaponIconRotDeg(key)}deg);">
              <div style="text-align:right;">
                <div class="mkd-row-qty">${r.label}</div>
              </div>
            </div>
            <div class="mkd-row-right">
              <span class="mkd-row-price">${r.price.toLocaleString('en-US')}</span>
            </div>
          </div>`).join('')}
      </div>
      <div class="mk-back-wrap">
        <button onclick="openMarketTab('weapons')" class="mk-back-btn">← عودة</button>
      </div>
    </div>`;
}

function showInsufficientBalancePopup() {
  document.getElementById('sbcTitle').textContent = 'ليس لديك رصيد كافي';
  document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="closeBalanceConfirmOverlay(); openBalancePage();" style="background:linear-gradient(180deg,#ffe28a,#f0a800);color:#3a2408;text-align:center;padding:10px 4px;cursor:pointer;border-radius:8px;font-size:14px;font-weight:bold;">موافق</div></div>`;
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  overlay.style.zIndex = 970;
  overlay.style.display = 'flex';
}

function confirmBuyWeaponBalance(key, qty, priceLabel) {
  const w = WEAPON_DEFS[key];
  showBuyConfirm(`doBuyWeaponBalance('${key}',${qty},'${priceLabel}')`);
}

async function doBuyWeaponBalance(key, qty, priceLabel) {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('purchaseItem', 'europe-west1', { itemType: 'weapon', itemKey: key, qty: qty });
    hideFullLoadingOverlay();
    if (!STATE.weapons) STATE.weapons = {};
    STATE.weapons[key] = (STATE.weapons[key] || 0) + result.qty;
    STATE.balance = result.newBalance;
    updateCoinHud();
    document.getElementById('sbcTitle').textContent = '✅ تم الشراء!';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openWeaponDetail('${key}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('Weapon purchase failed:', err);
    if (err && /Insufficient/i.test(err.message)) {
      showInsufficientBalancePopup();
      return;
    }
    document.getElementById('sbcTitle').textContent = 'تعذر إتمام عملية الشراء ❌';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
}

function confirmBuyWeapon(key, qty) {
  qty = qty || 1;
  const w = WEAPON_DEFS[key];
  document.getElementById('sbcTitle').textContent = 'هل ترغب بالشراء؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="doBuyWeapon('${key}',${qty})" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function doBuyWeapon(key, qty) {
  qty = qty || 1;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('spendCoins', 'europe-west1', { itemType: 'weapon', itemKey: key, qty: qty });
    hideFullLoadingOverlay();
    if(!STATE.weapons) STATE.weapons = {};
    STATE.weapons[key] = (STATE.weapons[key] || 0) + result.qty;
    STATE.coins = result.newCoins;
    updateCoinHud();
    document.getElementById('sbcTitle').textContent = '✅ تم الشراء!';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openWeaponDetail('${key}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('Weapon purchase failed:', err);
    const msg = (err && /Insufficient/i.test(err.message)) ? 'رصيد غير كافٍ' : 'تعذر إتمام عملية الشراء ❌';
    document.getElementById('sbcTitle').textContent = msg;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
}

function openRepairDetail(key) {
  const r = REPAIR_DEFS[key];
  const inv = (STATE.repairItems && STATE.repairItems[key]) || 0;
  const body = document.getElementById('mktBody');
  const hdr = document.getElementById('mktHeader');
  const tabsBar = document.getElementById('mktTabsBar');
  if(hdr) hdr.style.display = 'none';
  if(tabsBar) tabsBar.style.display = 'none';

  const hudIcons = document.querySelectorAll('#hudRow2 img.hud-counter-icon');
  const goldIconSrc = hudIcons[0] ? hudIcons[0].src : '';
  const rows = [
    { mode: 'gold',    qty: 1,  label: r.price.toLocaleString('en-US'),        icon: goldIconSrc },
    { mode: 'balance', qty: 1,  label: r.balancePrice,                  icon: BALANCE_ICON_IMG },
    { mode: 'gold',    qty: 5,  label: (r.price * 5).toLocaleString('en-US'),  icon: goldIconSrc },
    { mode: 'gold',    qty: 10, label: (r.price * 10).toLocaleString('en-US'), icon: goldIconSrc }
  ];
  body.innerHTML = `
    <div class="mkd-page">
      <div class="mk-topbar"><span class="mk-title">${r.name}</span></div>
      <div class="mkd-info">
        <img alt="" src="${r.img}" style="width:60px;height:60px;object-fit:contain;">
        <div class="mkd-desc">يستعيد <span class="heal">${r.heal.toLocaleString('en-US')}</span> من نقاط صحة السفينة</div>
        ${inv > 0 ? `<div class="mkd-inv">في المخزون: ${inv}</div>` : ''}
      </div>
      <div class="mkd-rows">
        ${rows.map(p => `
          <div onclick="${p.mode === 'gold' ? `confirmBuyRepair('${key}',${p.qty})` : `confirmBuyRepairBalance('${key}',${p.qty},'${p.label}')`}" class="mkd-row">
            <div class="mkd-row-left">
              <img alt="" src="${r.img}" style="width:30px;height:30px;object-fit:contain;flex-shrink:0;">
              <div style="text-align:right;">
                <div class="mkd-row-qty">×${p.qty}</div>
                <div class="mkd-row-sub">${p.mode === 'gold' ? 'بالذهب' : 'بالرصيد'}</div>
              </div>
            </div>
            <div class="mkd-row-right">
              <img alt="" src="${p.icon}" style="height:${p.mode === 'gold' ? 22 : 30}px;width:auto;object-fit:contain;flex-shrink:0;">
              <span class="mkd-row-price">${p.label}</span>
            </div>
          </div>`).join('')}
      </div>
      <div class="mk-back-wrap">
        <button onclick="openMarketTab('weapons')" class="mk-back-btn">← عودة</button>
      </div>
    </div>`;
}

function confirmBuyRepair(key, qty) {
  qty = qty || 1;
  const r = REPAIR_DEFS[key];
  document.getElementById('sbcTitle').textContent = 'هل ترغب بالشراء؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="doBuyRepair('${key}',${qty})" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function doBuyRepair(key, qty) {
  qty = qty || 1;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('spendCoins', 'europe-west1', { itemType: 'toolbox', itemKey: key, qty: qty });
    hideFullLoadingOverlay();
    if(!STATE.repairItems) STATE.repairItems = {};
    STATE.repairItems[key] = (STATE.repairItems[key] || 0) + result.qty;
    STATE.coins = result.newCoins;
    updateCoinHud();
    document.getElementById('sbcTitle').textContent = '✅ تم الشراء!';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openRepairDetail('${key}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('Toolbox purchase failed:', err);
    const msg = (err && /Insufficient/i.test(err.message)) ? 'رصيد غير كافٍ' : 'تعذر إتمام عملية الشراء ❌';
    document.getElementById('sbcTitle').textContent = msg;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }

}

function confirmBuyRepairBalance(key, qty, priceLabel) {
  showBuyConfirm(`doBuyRepairBalance('${key}',${qty},'${priceLabel}')`);
}

async function doBuyRepairBalance(key, qty, priceLabel) {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('purchaseItem', 'europe-west1', { itemType: 'toolbox', itemKey: key, qty: qty });
    hideFullLoadingOverlay();
    if (!STATE.repairItems) STATE.repairItems = {};
    STATE.repairItems[key] = (STATE.repairItems[key] || 0) + result.qty;
    STATE.balance = result.newBalance;
    updateCoinHud();
    document.getElementById('sbcTitle').textContent = '✅ تم الشراء!';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openRepairDetail('${key}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('Toolbox purchase failed:', err);
    if (err && /Insufficient/i.test(err.message)) {
      showInsufficientBalancePopup();
      return;
    }
    document.getElementById('sbcTitle').textContent = 'تعذر إتمام عملية الشراء ❌';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
}

var TRADER_IMG = 'https://oceanage2-b0350.web.app/assets/5894847bd1a61514.webp';
// مجموعة الطاقم: the three crew models, shrunk and sitting side by side
// inside one frame.
function crewPackImgHTML(size) {
  const top = Math.round(size * 0.46);
  const small = Math.round(size * 0.34);
  return `<span style="display:inline-flex;flex-direction:column;align-items:center;justify-content:center;width:${Math.max(top, small * 2 + 2)}px;flex-shrink:0;line-height:0;">
    <img alt="" src="${LUCKY_IMG}" style="width:${top}px;height:${top}px;object-fit:contain;">
    <span style="display:flex;gap:2px;">
      <img alt="" src="${SAILOR_IMG}" style="width:${small}px;height:${small}px;object-fit:contain;">
      <img alt="" src="${GUIDE_IMG}" style="width:${small}px;height:${small}px;object-fit:contain;">
    </span>
  </span>`;
}

// One confirm look for every purchase (gold or balance): plain title +
// grey نعم / إلغاء rows — the same popup the gold buys use.
function showBuyConfirm(yesAction, cancelAction) {
  const cancel = cancelAction || "document.getElementById('shipBuyConfirmOverlay').style.display='none'";
  document.getElementById('sbcTitle').textContent = 'هل ترغب بالشراء؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="${yesAction}" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="${cancel}" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function getCrewDefs() {
  return {
    murshid: { name: 'مرشد سمك', img: GUIDE_IMG, desc: 'يخبرك بنوع السمك الذي تصطاده سفينتك أثناء الرحلة.', price: 3000000, inv: STATE.crew.murshid || 0 },
    sailor:  { name: 'بحار',     img: SAILOR_IMG, desc: 'يسرع عملية الصيد بنسبة <span class="heal">40%</span> لمدة <span class="heal">24</span> ساعة.', price: 3000000, inv: STATE.crew.sailor  || 0 },
    lucky:   { name: 'طاقم الحظ', img: LUCKY_IMG,  desc: 'يضاعف كمية الأسماك المصطادة لمدة <span class="heal">24</span> ساعة.',       balanceOnly: true, balancePrice1: '1.5', balancePrice3: '3', inv: STATE.crew.lucky   || 0 },
    fishTrader: { name: 'تاجر سمك', img: TRADER_IMG, desc: 'يخبرك بأسعار السمك في الـ<span class="heal">20</span> ساعة القادمة, ويظهر في مخزن الأسماك لمدة <span class="heal">20</span> ساعة.', price: 1000000, inv: STATE.crew.fishTrader || 0 },
    police: { name: 'شرطي', img: POLICE_IMG, desc: 'يحمي السفينة من السرقة لمدة <span class="heal">20</span> ساعة.', price: 1000000, inv: STATE.crew.police || 0 },
    thief: { name: 'لص', img: THIEF_IMG, desc: 'يستطيع سرقة السفينة التي تحتوي على شرطي لمدة <span class="heal">20</span> ساعة.', price: 1000000, inv: STATE.crew.thief || 0 },
    robber: { name: 'حرامي', img: ROBBER_IMG, desc: 'يسرع السرقة بنسبة <span class="heal">40%</span> لمدة <span class="heal">20</span> ساعة.', price: 1000000, inv: STATE.crew.robber || 0 },
    spy: { name: 'جاسوس', img: SPY_IMG, desc: 'يخبرك بنوع السمك الذي تسرقه سفينتك أثناء السرقة لمدة <span class="heal">24</span> ساعة.', price: 3000000, inv: STATE.crew.spy || 0 },
    crewPack: { name: 'مجموعة الطاقم', isPack: true, packKeys: ['sailor', 'murshid', 'lucky'], desc: 'تحتوي على <span class="heal">بحار</span> و<span class="heal">مرشد سمك</span> و<span class="heal">طاقم الحظ</span>.', balanceOnly: true, balancePrice1: '2', balancePrice3: '5', inv: 0 }
  };
}

function openCrewDetail(key) {
  const d = getCrewDefs()[key];
  const body = document.getElementById('mktBody');
  const hdr = document.getElementById('mktHeader');
  const tabsBar = document.getElementById('mktTabsBar');
  if(hdr) hdr.style.display = 'none';
  if(tabsBar) tabsBar.style.display = 'none';

  const hudIcons = document.querySelectorAll('#hudRow2 img.hud-counter-icon');
  const goldIconSrc = hudIcons[0] ? hudIcons[0].src : '';

  const rows = d.balanceOnly ? [
    { mode: 'balance', qty: 1, label: d.balancePrice1, icon: BALANCE_ICON_IMG },
    { mode: 'balance', qty: 3, label: d.balancePrice3, icon: BALANCE_ICON_IMG }
  ] : [
    { mode: 'gold', qty: 1, label: d.price.toLocaleString('en-US'),       icon: goldIconSrc },
    { mode: 'gold', qty: 3, label: (d.price * 3).toLocaleString('en-US'), icon: goldIconSrc }
  ];

  const bigImg = d.isPack ? crewPackImgHTML(90) : `<img alt="" src="${d.img}" style="width:60px;height:60px;object-fit:contain;">`;
  const rowImg = d.isPack ? crewPackImgHTML(40) : `<img alt="" src="${d.img}" style="width:30px;height:30px;object-fit:contain;flex-shrink:0;">`;
  body.innerHTML = `
    <div class="mkd-page" style="min-height:0;">
      <div class="mk-topbar"><span class="mk-title">${d.name}</span></div>
      <div class="mkd-info">
        ${bigImg}
        <div class="mkd-desc crew-mkd-desc">${d.desc}</div>
        ${crewUsageHTML(key)}
        ${d.inv > 0 ? `<div class="mkd-inv">في المخزون: <span class="heal">${d.inv}</span></div>` : ''}
      </div>
      <div class="mkd-rows">
        ${rows.map(r => `
          <div onclick="${r.mode === 'gold' ? `confirmBuyCrew('${key}',${r.qty})` : `confirmBuyCrewBalance('${key}',${r.qty},'${r.label}')`}" class="mkd-row">
            <div class="mkd-row-left">
              ${rowImg}
              <div style="text-align:right;">
                <div class="mkd-row-qty">×${r.qty}</div>
                <div class="mkd-row-sub">${r.mode === 'gold' ? 'بالذهب' : 'بالرصيد'}</div>
              </div>
            </div>
            <div class="mkd-row-right">
              <img alt="" src="${r.icon}" style="height:${r.mode === 'gold' ? 22 : 30}px;width:auto;object-fit:contain;flex-shrink:0;">
              <span class="mkd-row-price">${r.label}</span>
            </div>
          </div>`).join('')}
      </div>
      <div class="mk-back-wrap">
        <button onclick="openMarketTab('crew')" class="mk-back-btn">← عودة</button>
      </div>
    </div>`;
}

function confirmBuyCrewBalance(key, qty, priceLabel) {
  // Same look as the gold confirm (confirmBuyCrew).
  showBuyConfirm(`doBuyCrewBalance('${key}',${qty},'${priceLabel}')`);
}

async function doBuyCrewBalance(key, qty, priceLabel) {
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('purchaseItem', 'europe-west1', { itemType: 'crew', itemKey: key, qty: qty });
    hideFullLoadingOverlay();
    const packKeys = (getCrewDefs()[key] || {}).packKeys;
    (packKeys || [key]).forEach(k => { STATE.crew[k] = (STATE.crew[k] || 0) + result.qty; });
    STATE.balance = result.newBalance;
    updateCoinHud();
    document.getElementById('sbcTitle').textContent = '✅ تم الشراء!';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openCrewDetail('${key}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('Crew purchase failed:', err);
    if (err && /Insufficient/i.test(err.message)) {
      showInsufficientBalancePopup();
      return;
    }
    document.getElementById('sbcTitle').textContent = 'تعذر إتمام عملية الشراء ❌';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
}

function confirmBuyCrew(key, qty) {
  qty = qty || 1;
  const d = getCrewDefs()[key];
  const total = d.price * qty;
  document.getElementById('sbcTitle').textContent = 'هل ترغب بالشراء؟';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="doBuyCrew('${key}',${qty})" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">نعم</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function doBuyCrew(key, qty) {
  qty = qty || 1;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    const result = await oaCallFunction('spendCoins', 'europe-west1', { itemType: 'crew', itemKey: key, qty: qty });
    hideFullLoadingOverlay();
    STATE.crew[key] = (STATE.crew[key] || 0) + result.qty;
    STATE.coins = result.newCoins;
    updateCoinHud();
    document.getElementById('sbcTitle').textContent = '✅ تم الشراء!';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';openCrewDetail('${key}')" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('Crew purchase failed:', err);
    const msg = (err && /Insufficient/i.test(err.message)) ? 'رصيد غير كافٍ' : 'تعذر إتمام عملية الشراء ❌';
    document.getElementById('sbcTitle').textContent = msg;
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
  }
}

function hireCrewMember(key) {
  if(key === 'murshid') hireMurshid();
  else if(key === 'sailor') hireSailor();
  else if(key === 'lucky')  hireLucky();
  else if(key === 'police') hirePolice();
  else if(key === 'thief')  hireThief();
  else if(key === 'robber') { if(STATE.crew.robber) showShipPicker('robber', ROBBER_IMG, 'حرامي', b => !b.hasRobber || Date.now() >= (b.robberUntil||0)); }
  else if(key === 'spy') { if(STATE.crew.spy) showShipPicker('spy', SPY_IMG, 'جاسوس', b => !b.hasSpy || Date.now() >= (b.spyUntil||0)); }
  else if(key === 'fishTrader') activateFishTrader();
}


function confirmActivateFishTrader() {
  document.getElementById('sbcTitle').textContent = 'تعيين';
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';activateFishTrader()" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">موافق</div>
      <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function activateFishTrader() {
  if(!STATE.crew.fishTrader) {
    document.getElementById('sbcTitle').textContent = 'ليس لديك تاجر سمك';
    document.getElementById('sbcBtns').innerHTML = `
      <div style="margin:0 10px 10px;">
        <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none';_mktTab='crew';openMarket();" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;margin-bottom:6px;">الذهاب للمتجر</div>
        <div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">إلغاء</div>
      </div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
    return;
  }
  if(!(await oaConsumeCrew('fishTrader'))) return;
  // The server (useCrew) now records the real expiry; oaConsumeCrew copies
  // it into STATE. Local fallback only if talking to an older server.
  if(!isFishTraderActive()) STATE.fishTraderExpiry = Date.now() + 20 * 60 * 60 * 1000;
  document.getElementById('sbcTitle').textContent = '✅ تم التعيين! سيظهر تاجر السمك في المخزن لمدة 20 ساعة';
  document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;"><div onclick="document.getElementById('shipBuyConfirmOverlay').style.display='none'" style="background:#ddd;color:#111;text-align:center;padding:9px 4px;cursor:pointer;border-radius:2px;font-size:13px;">حسناً</div></div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

function isFishTraderActive() {
  return STATE.fishTraderExpiry && Date.now() < STATE.fishTraderExpiry;
}

function bgCard(id) {
  const def = BG_DEFS[id];
  const owned = (STATE.bgInventory[id] || 0) > 0 || id === "day";
  const isActive = STATE.activeBg === id;
  const canBuy = STATE.coins >= def.price;

  let btnHtml = '';
  if(def.price === 0) {
    btnHtml = isActive
      ? '<button class="bg-btn active-bg" disabled>✅ Active</button>'
      : '<button class="bg-btn set" onclick="applyBg(\''+id+'\');openMarket();">🌄 Set</button>';
  } else if(owned) {
    btnHtml = isActive
      ? '<button class="bg-btn active-bg" disabled>✅ Active</button>'
      : '<button class="bg-btn set" onclick="showSetBgPopup(\''+id+'\')">🌄 Set</button>';
  } else {
    btnHtml = '<button class="bg-btn buy" onclick="buyBg(\''+id+'\')" '+(canBuy?'':'disabled')+'>🛒 Buy — '+def.price+' <img alt="" src="https://oceanage2-b0350.web.app/assets/24fcbc6fcc58baad.webp" style="width:16px;height:16px;vertical-align:middle;object-fit:contain;"></button>';
  }

  return `
    <div class="bg-card">
      <div class="bg-card-inner">
        <img alt="" class="bg-preview" src="${def.thumb}">
        <div class="bg-info">
          <div class="bg-name">${def.name}</div>
          <div class="bg-desc">${def.desc}</div>
          <div class="bg-price">${def.price === 0 ? '🆓 Free' : '<img alt="" src="https://oceanage2-b0350.web.app/assets/24fcbc6fcc58baad.webp" style="width:16px;height:16px;vertical-align:middle;object-fit:contain;"> ' + def.price + ' coin'}</div>
          ${owned ? '<div class="bg-owned">✅ Owned</div>' : ''}
        </div>
      </div>
      <div class="bg-btns">${btnHtml}</div>
    </div>`;
}

var _mktTab = 'boats';
function openMarketTab(tab) {
  _mktTab = tab;
  const map = { crew: '_mktCrewOpen', bgs: '_mktBgsOpen', weapons: '_mktWeaponsOpen' };
  if (map[tab]) window[map[tab]] = true;
  openMarket();
}

function updateMktTabStyles() {
  const map = { crew: 'mktTabCrew', bgs: 'mktTabBgs', weapons: 'mktTabBoats' };
  Object.keys(map).forEach(tabKey => {
    const el = document.getElementById(map[tabKey]);
    if(!el) return;
    if(tabKey === _mktTab) {
      el.classList.add('active');
    } else {
      el.classList.remove('active');
    }
  });
}

function mktSectionHTML(key, label, itemsHTML, isOpen) {
  return `
    <div onclick="toggleMktSection('${key}')" class="mk-section-header">
      <span id="mkt_chevron_${key}" class="mk-section-chevron" style="transform:rotate(${isOpen?180:0}deg);">▼</span>
      <span class="mk-section-label">${label}</span>
    </div>
    <div id="mkt_${key}" style="background:transparent;display:${isOpen?'block':'none'};border-bottom:1px solid rgba(240,192,96,0.2);">
      ${itemsHTML}
    </div>`;
}

function toggleMktSection(key) {
  const map = { crew: '_mktCrewOpen', bgs: '_mktBgsOpen', weapons: '_mktWeaponsOpen', missiles: '_mktMissilesOpen', repair: '_mktRepairOpen' };
  const flag = map[key];
  window[flag] = window[flag] === false ? true : false;
  openMarket();
}

function renderCrewTab() {
  const crewItems = [
    { key: 'sailor',  name: 'بحار',        img: SAILOR_IMG },
    { key: 'murshid', name: 'مرشد',        img: GUIDE_IMG },
    { key: 'lucky',   name: 'طاقم الحظ',   img: LUCKY_IMG },
    { key: 'crewPack', name: 'مجموعة الطاقم', isPack: true },
    { key: 'fishTrader', name: 'تاجر سمك', img: TRADER_IMG },
    { key: 'police',  name: 'شرطي',        img: POLICE_IMG },
    { key: 'thief',   name: 'لص',          img: THIEF_IMG },
    { key: 'robber',  name: 'حرامي',       img: ROBBER_IMG },
    { key: 'spy',     name: 'جاسوس',       img: SPY_IMG }
  ];
  const crewIconSizes = { sailor: 26, murshid: 26, lucky: 26, fishTrader: 26, police: 26, thief: 26, robber: 26, spy: 26 };
  const body = document.getElementById('mktBody');
  body.innerHTML = `<div class="mk-grid">` +
    crewItems.map(it => {
      const iconSize = crewIconSizes[it.key] || 38;
      return `
      <div onclick="openCrewDetail('${it.key}')" class="mk-card">
        ${it.isPack ? crewPackImgHTML(44) : `<img alt="" src="${it.img}" style="width:${iconSize}px;height:${iconSize}px;object-fit:contain;">`}
      </div>`;
    }).join('') + `</div>
    <div class="mk-back-wrap">
      <button onclick="showScreen('mainScreen')" class="mk-back-btn">← عودة</button>
    </div>`;
}

function renderBgsTab() {
  const bgs = [
    { id: 'roman', name: 'المسرح الروماني', thumb: BG_DEFS.roman?.thumb },
    { id: 'parisNight2', name: 'باريس', thumb: BG_DEFS.parisNight2?.thumb },
    { id: 'egyptAncient', name: 'مصر القديمه', thumb: BG_DEFS.egyptAncient?.thumb },
    { id: 'ksa', name: 'KSA', thumb: BG_DEFS.ksa?.thumb },
    { id: 'china', name: 'الصين', thumb: BG_DEFS.china?.thumb },
    { id: 'snowLake', name: 'خلفية ثلجية', thumb: BG_DEFS.snowLake?.thumb },
    { id: 'nightLake', name: 'خلفية ليلية', thumb: BG_DEFS.nightLake?.thumb },
  ];
  const body = document.getElementById('mktBody');
  const warBgActive = !!(STATE._ownWarBgType && (STATE._ownWarBgExpiry || 0) > Date.now());
  const repairBgCard = warBgActive ? `
      <div onclick="repairWarBg()" class="mk-card" style="border:2px solid #e74c3c;background:rgba(231,76,60,0.12);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;">
        <div style="font-size:26px;">🧯</div>
        <div style="font-size:11px;font-weight:bold;color:#7a1f1f;text-align:center;">إصلاح الخلفية المحترقة</div>
        <div style="font-size:10px;color:#7a1f1f;">500,000 🪙</div>
      </div>` : '';
  body.innerHTML = backgroundUsageHTML() + `<div class="mk-grid">` + repairBgCard +
    bgs.map(b => `
      <div onclick="openBgDetail('${b.id}')" class="mk-card${STATE.activeBg === b.id ? ' mine' : ''}" style="flex-direction:column;">
        <img alt="" src="${b.thumb}" style="width:44px;height:44px;object-fit:cover;border-radius:8px;">
        <div class="mkd-row-sub">٧ أيام</div>
      </div>`).join('') + `</div>
    <div class="mk-back-wrap">
      <button onclick="showScreen('mainScreen')" class="mk-back-btn">← عودة</button>
    </div>`;
}

const REPAIR_DEFS = {
  toolbox_small: { name: 'صندوق أدوات صغير', img: TOOLBOX_SMALL_IMG, price: 100000, heal: 500, balancePrice: '0.99', desc: 'يستعيد 500 من نقاط صحة السفينة.' },
  toolbox_medium: { name: 'صندوق أدوات متوسط', img: TOOLBOX_MEDIUM_IMG, price: 400000, heal: 2000, balancePrice: '2', desc: 'يستعيد 2000 من نقاط صحة السفينة.' },
  toolbox_large: { name: 'صندوق أدوات كبير', img: TOOLBOX_LARGE_IMG, price: 2000000, heal: 10000, balancePrice: '2.50', desc: 'يستعيد 10000 من نقاط صحة السفينة.' },
  toolbox_advanced: { name: 'صندوق أدوات متقدم', img: TOOLBOX_ADVANCED_IMG, price: 10000000, heal: 70000, balancePrice: '3.50', desc: 'يستعيد 70000 من نقاط صحة السفينة.' }
};

function renderWeaponsTab() {
  const weaponKeys = Object.keys(WEAPON_DEFS);
  const weaponIconSizes = { rocket_small: 30, rocket_medium: 38, rocket_large: 48 };
  const missilesHTML = `<div class="mk-grid">` +
    weaponKeys.map(key => {
      const w = WEAPON_DEFS[key];
      const iconSize = weaponIconSizes[key] || 38;
      return `
      <div onclick="openWeaponDetail('${key}')" class="mk-card">
        <img alt="" src="${w.img}" style="width:${iconSize}px;height:${iconSize}px;object-fit:contain;transform:rotate(${weaponIconRotDeg(key)}deg);">
      </div>`;
    }).join('') + `</div>`;

  const repairKeys = Object.keys(REPAIR_DEFS);
  const toolboxHTML = `<div class="mk-grid">` +
    repairKeys.map(key => {
      const r = REPAIR_DEFS[key];
      return `
      <div onclick="openRepairDetail('${key}')" class="mk-card">
        <img alt="" src="${r.img}" style="width:44px;height:44px;object-fit:contain;">
      </div>`;
    }).join('') + `</div>`;

  const missilesOpen = window._mktMissilesOpen !== false;
  const repairOpen = window._mktRepairOpen !== false;

  const body = document.getElementById('mktBody');
  body.innerHTML =
    mktSectionHTML('missiles', 'صواريخ', missilesHTML, missilesOpen) +
    mktSectionHTML('repair', 'صندوق أدوات', toolboxHTML, repairOpen) +
    `<div class="mk-back-wrap">
      <button onclick="showScreen('mainScreen')" class="mk-back-btn">← عودة</button>
    </div>`;
}

function openMarket() {
  showHudCounters();
  const body = document.getElementById('mktBody');
  const hdr = document.getElementById('mktHeader');
  const tabsBar = document.getElementById('mktTabsBar');
  const currencyBar = document.getElementById('mktCurrencyBar');
  const marketScreenEl = document.getElementById('marketScreen');
  updateMarketCurrencyBar();
  const showTitle = (_mktTab === 'crew' || _mktTab === 'bgs' || _mktTab === 'weapons');
  if(hdr) hdr.style.display = showTitle ? 'block' : 'none';
  if(tabsBar) tabsBar.style.display = showTitle ? 'flex' : 'none';
  if(currencyBar) currencyBar.style.display = (_mktTab === 'boats') ? 'none' : 'flex';
  if(marketScreenEl) marketScreenEl.style.background = (_mktTab === 'boats') ? '#F2E9D8' : '';
  if(showTitle) updateMktTabStyles();
  if(_mktTab === 'crew') {
    renderCrewTab();
  } else if(_mktTab === 'bgs') {
    renderBgsTab();
  } else if(_mktTab === 'weapons') {
    renderWeaponsTab();
  } else {
    body.innerHTML = `
      <div class="shm-topbar"><span class="shm-title">سوق السفن</span></div>
      ${shipMarketCurrencyBarHTML()}
      ${shipMarketHTML()}`;
  }
  showScreen('marketScreen');
}

function buyBoat(type) {
  const def=BOAT_TYPES[type];
  if(STATE.boats.length>=3) return; if(STATE.coins<def.cost) return;
  STATE.coins-=def.cost;
  const newId=STATE.boats.length;
  STATE.boats.push({type, id:newId, fishing:false, fishCount:0, interval:null});
  updateCoinHud();
  renderBoats();
  openMarket();
}

// ══ SCREEN ════════════════════════════════════════════════

// ══ DAILY SIGN-IN REWARDS (المكافآت اليومية) ══════════════════════════
// 30-day calendar. Progress lives on the server (users/{uid}.dailyLogin =
// { count, lastDate, cycle }) and is only ever advanced by the
// claimDailyReward Cloud Function, which also grants the reward — so a day
// can't be claimed twice and rewards can't be faked. Days roll over at
// midnight Riyadh time (UTC+3), same clock on client and server. Missing a
// day does NOT reset progress; the next login simply continues the calendar.
const DLR_TOTAL_DAYS = 30;
const DLR_REWARDS = {
  3:  [{ type: 'crew',    key: 'lucky',             amount: 2, name: 'طاقم الحظ' }],
  5:  [{ type: 'weapon',  key: 'rocket_small',      amount: 1, name: 'صاروخ صغير' },
       { type: 'weapon',  key: 'rocket_medium',     amount: 1, name: 'صاروخ متوسط' },
       { type: 'weapon',  key: 'rocket_large',      amount: 1, name: 'صاروخ كبير' }],
  7:  [{ type: 'repair',  key: 'toolbox_advanced',  amount: 1, name: 'صندوق أدوات متقدم' }],
  10: [{ type: 'balance', key: 'balance',           amount: 3, name: 'رصيد' }],
  15: [{ type: 'weapon',  key: 'hurricane',         amount: 2, name: 'الاعصار' }],
  20: [{ type: 'weapon',  key: 'fireball_weapon',   amount: 2, name: 'كرة النار' }],
  25: [{ type: 'weapon',  key: 'lightning',         amount: 2, name: 'البرق' }],
  30: [{ type: 'weapon',  key: 'missile_explosion', amount: 3, name: 'رسالة تفجير' }]
};
const DLR_BUNDLE_NAMES = { 5: 'مجموعة صواريخ' };

let _dlrSelected = null;
let _dlrClaiming = false;
let _dlrJustClaimed = null;

function dlrTodayStr() {
  return new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
}
// { todayDay, claimedToday, claimedUpTo } — claimedUpTo = days already collected in the calendar shown
function dlrStatus() {
  const dl = STATE.dailyLogin || { count: 0, lastDate: null };
  const count = Math.max(0, Math.min(DLR_TOTAL_DAYS, dl.count || 0));
  if (dl.lastDate === dlrTodayStr()) return { todayDay: count, claimedToday: true, claimedUpTo: count };
  if (count >= DLR_TOTAL_DAYS) return { todayDay: 1, claimedToday: false, claimedUpTo: 0 }; // new 30-day cycle
  return { todayDay: count + 1, claimedToday: false, claimedUpTo: count };
}
function dlrDayState(day, st) {
  if (day <= st.claimedUpTo) return 'claimed';
  if (day === st.todayDay && !st.claimedToday) return 'today';
  return 'locked';
}
function dlrRewardImg(r) {
  if (r.type === 'balance') return (typeof BALANCE_ICON_IMG !== 'undefined') ? BALANCE_ICON_IMG : null;
  return (typeof taskRewardIcon === 'function') ? taskRewardIcon(r) : null;
}
function dlrRewardTitle(day) {
  const list = DLR_REWARDS[day];
  if (!list) return '';
  if (DLR_BUNDLE_NAMES[day]) return DLR_BUNDLE_NAMES[day];
  return list[0].name;
}
function dlrRewardAmountText(day) {
  const list = DLR_REWARDS[day];
  if (!list) return '';
  if (list.length > 1) return list.map(r => r.name).join(' • ');
  return '<span class="dlr-x">×' + list[0].amount + '</span>';
}
function dlrIconsHTML(day, size) {
  const list = DLR_REWARDS[day];
  if (list.length > 1) {
    return `<div class="dlr-bundle">${list.map((r, i) => {
      const img = dlrRewardImg(r);
      return img ? `<img alt="" src="${img}" style="width:${Math.round(size*0.62)}px;height:${Math.round(size*0.62)}px;" class="dlr-bundle-${i}">` : '';
    }).join('')}</div>`;
  }
  const img = dlrRewardImg(list[0]);
  return img ? `<img alt="" class="dlr-icon" src="${img}" style="width:${size}px;height:${size}px;">`
             : `<div class="dlr-icon" style="font-size:${Math.round(size*0.7)}px;">💎</div>`;
}
function dlrNextRewardDay(from) {
  for (let d = from; d <= DLR_TOTAL_DAYS; d++) if (DLR_REWARDS[d]) return d;
  return null;
}
function isDailyRewardAvailable() {
  if (!STATE || !STATE._serverLoaded) return false;
  return !dlrStatus().claimedToday;
}
function updateDailyRewardBadge() {
  const dot = document.getElementById('hudGiftDot');
  if (!dot) return;
  if (!document.getElementById('dlr-badge-css')) {
    const c = document.createElement('style');
    c.id = 'dlr-badge-css';
    c.textContent = `#hudGiftDot{position:absolute;top:-36px;right:-8px;width:26px;height:26px;pointer-events:none;z-index:3;
      background:url(${RED_STAR_BADGE_IMG}) center/contain no-repeat;filter:drop-shadow(0 2px 3px rgba(0,0,0,0.6));}`;
    document.head.appendChild(c);
  }
  dot.style.display = isDailyRewardAvailable() ? 'block' : 'none';
}
setInterval(updateDailyRewardBadge, 30000); // also flips on at midnight

function dlrEnsureStyles() {
  if (document.getElementById('dlr-css')) return;
  const css = document.createElement('style');
  css.id = 'dlr-css';
  css.textContent = `
  #dailyRewardsScreen{background:linear-gradient(160deg,#07261a 0%,#123d2b 55%,#04140d 100%);}
  .dlr-wrap{min-height:100%;display:flex;flex-direction:column;direction:rtl;font-family:'Cairo',Georgia,serif;}
  .dlr-topbar{background:linear-gradient(180deg,#123d2b,#07261a);padding:14px 16px 12px;text-align:center;border-bottom:2px solid #c8920a;box-shadow:0 2px 10px rgba(0,0,0,0.4);position:relative;}
  .dlr-title{color:#f0c060;font-size:20px;font-weight:bold;letter-spacing:1px;text-shadow:0 2px 4px rgba(0,0,0,0.6);}
  .dlr-sub{color:#b9d3c4;font-size:12px;margin-top:2px;}
  .dlr-close{position:absolute;top:12px;left:12px;width:30px;height:30px;border-radius:50%;border:1px solid rgba(240,192,96,0.6);background:rgba(0,0,0,0.25);color:#f0c060;font-size:16px;line-height:28px;text-align:center;cursor:pointer;}
  .dlr-progress{margin:10px auto 0;max-width:300px;}
  .dlr-progress-text{display:flex;justify-content:space-between;color:#f0c060;font-size:12px;font-weight:bold;margin-bottom:4px;}
  .dlr-progress-track{height:8px;border-radius:6px;background:rgba(0,0,0,0.4);border:1px solid rgba(240,192,96,0.35);overflow:hidden;}
  .dlr-progress-fill{height:100%;border-radius:6px;background:linear-gradient(90deg,#ffd77a,#c8920a);transition:width .6s ease;float:left;}
  .dlr-grid{direction:ltr;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:14px 12px 8px;}
  .dlr-cell{position:relative;width:calc((100% - 34px) / 5);max-width:76px;box-sizing:border-box;aspect-ratio:1/1.12;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;transition:transform .15s ease,box-shadow .2s ease,filter .3s ease,opacity .3s ease;-webkit-tap-highlight-color:transparent;}
  .dlr-cell.sel{transform:scale(1.07);z-index:2;}
  .dlr-daynum{font-size:10px;font-weight:bold;color:#cfe3d7;direction:rtl;white-space:nowrap;}
  /* normal (check-in) days: small node */
  .dlr-cell.normal{background:transparent;}
  .dlr-node{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);color:#cfe3d7;font-size:13px;font-weight:bold;margin-bottom:3px;transition:all .3s ease;}
  .dlr-cell.normal.claimed .dlr-node{background:linear-gradient(180deg,#2d6a4f,#1b4332);border-color:rgba(74,222,128,0.7);color:#7dffb0;}
  .dlr-cell.normal.locked .dlr-node{opacity:.55;}
  .dlr-cell.normal.today .dlr-node{border:2px solid #f0c060;color:#f0c060;background:rgba(240,192,96,0.14);animation:dlrPulse 1.8s ease-in-out infinite;}
  .dlr-cell.normal.sel .dlr-node{box-shadow:0 0 0 2px rgba(240,192,96,0.55);}
  /* reward days: card */
  .dlr-cell.reward{background:linear-gradient(160deg,rgba(240,192,96,0.16),rgba(200,146,10,0.10));border:1px solid rgba(240,192,96,0.55);box-shadow:0 4px 10px rgba(0,0,0,0.35);}
  .dlr-cell.reward .dlr-daynum{position:absolute;top:3px;right:5px;color:#f0c060;direction:rtl;font-size:9px;}
  .dlr-cell.reward .dlr-amt{position:absolute;bottom:3px;left:5px;font-size:10px;font-weight:bold;color:#fff3cf;text-shadow:0 1px 2px #000;}
  .dlr-cell.reward .dlr-icon{object-fit:contain;filter:drop-shadow(0 2px 3px rgba(0,0,0,0.6));transition:filter .3s ease;}
  .dlr-bundle{position:relative;width:44px;height:40px;}
  .dlr-bundle img{position:absolute;object-fit:contain;filter:drop-shadow(0 2px 2px rgba(0,0,0,0.6));}
  .dlr-bundle-0{top:12px;right:0;} .dlr-bundle-1{top:0;right:11px;} .dlr-bundle-2{top:12px;left:0;}
  .dlr-cell.reward.locked{filter:saturate(0.45) brightness(0.8);opacity:.85;}
  .dlr-cell.reward.claimed{background:linear-gradient(135deg,rgba(45,106,79,0.55),rgba(27,67,50,0.65));border-color:rgba(74,222,128,0.55);}
  .dlr-cell.reward.claimed .dlr-icon,.dlr-cell.reward.claimed .dlr-bundle{opacity:.55;}
  .dlr-cell.reward.today{border:2px solid #f0c060;animation:dlrGlow 1.8s ease-in-out infinite;}
  .dlr-cell.reward.sel{box-shadow:0 0 0 2px rgba(240,192,96,0.8),0 6px 14px rgba(0,0,0,0.45);}
  .dlr-lock{position:absolute;bottom:3px;right:5px;font-size:10px;opacity:.8;}
  .dlr-cell.normal .dlr-lock{position:static;font-size:11px;}
  .dlr-check{position:absolute;top:4px;left:4px;width:20px;height:20px;font-size:12px!important;border-radius:50%;background:linear-gradient(180deg,#3ddc5f,#1f8a4c);color:#fff;font-size:15px;font-weight:bold;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.5);}
  .dlr-cell.just .dlr-check,.dlr-cell.just .dlr-node{animation:dlrStamp .55s cubic-bezier(.2,1.6,.4,1) both;}
  .dlr-cell.just::after{content:'';position:absolute;inset:-4px;border-radius:14px;border:2px solid #ffd77a;animation:dlrBurst .7s ease-out forwards;pointer-events:none;}
  .dlr-cell.normal.just::after{inset:auto;top:-2px;width:42px;height:42px;border-radius:50%;}
  /* Day 30 grand prize */
  .dlr-grand{direction:ltr;margin:4px 14px 10px;border-radius:16px;padding:12px 14px;display:flex;align-items:center;gap:14px;cursor:pointer;position:relative;overflow:hidden;
    background:linear-gradient(135deg,#3b2a08 0%,#6b4a0e 50%,#3b2a08 100%);border:2px solid #f0c060;box-shadow:0 0 0 1px rgba(0,0,0,0.4),0 0 16px rgba(240,192,96,0.35),0 6px 14px rgba(0,0,0,0.45);transition:transform .15s ease,filter .3s ease;}
  .dlr-grand::before{content:'';position:absolute;top:0;bottom:0;width:40%;left:-60%;background:linear-gradient(100deg,transparent,rgba(255,240,190,0.22),transparent);animation:dlrShine 4.5s ease-in-out infinite;}
  .dlr-grand.sel{transform:scale(1.02);}
  .dlr-grand.locked{filter:saturate(0.6) brightness(0.85);}
  .dlr-grand.claimed{filter:saturate(0.5);opacity:.8;}
  .dlr-grand.today{animation:dlrGlow 1.8s ease-in-out infinite;}
  .dlr-grand-icon{width:64px;height:64px;flex-shrink:0;display:flex;align-items:center;justify-content:center;position:relative;}
  .dlr-grand-icon .dlr-check{top:-4px;left:-4px;}
  .dlr-grand-icon img{width:64px;height:64px;object-fit:contain;filter:drop-shadow(0 3px 5px rgba(0,0,0,0.7));}
  .dlr-x{display:inline-block;direction:ltr;unicode-bidi:isolate;}
  .dlr-grand-tag{color:#ffd77a;font-size:11px;font-weight:bold;letter-spacing:.5px;}
  .dlr-grand-name{color:#fff3cf;font-size:16px;font-weight:bold;text-shadow:0 1px 3px #000;}
  .dlr-grand-sub{color:#e8cf95;font-size:12px;}
  /* preview panel */
  .dlr-preview{position:sticky;bottom:0;margin-top:auto;background:linear-gradient(180deg,rgba(18,61,43,0.97),rgba(7,38,26,0.99));border-top:2px solid #c8920a;box-shadow:0 -4px 14px rgba(0,0,0,0.45);padding:12px 14px calc(12px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:12px;}
  .dlr-pv-frame{width:62px;height:62px;flex-shrink:0;border-radius:14px;background:rgba(255,255,255,0.06);border:1px solid rgba(240,192,96,0.55);display:flex;align-items:center;justify-content:center;}
  .dlr-pv-frame .dlr-icon{object-fit:contain;}
  .dlr-pv-info{flex:1;min-width:0;}
  .dlr-pv-day{color:#f0c060;font-size:11px;font-weight:bold;}
  .dlr-pv-name{color:#fff;font-size:15px;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .dlr-pv-amt{color:#b9d3c4;font-size:12px;}
  .dlr-btn{background:linear-gradient(180deg,#ffd77a,#c8920a);color:#2a1a05;font-size:14px;font-weight:bold;padding:10px 18px;border-radius:22px;box-shadow:0 3px 8px rgba(0,0,0,0.45);white-space:nowrap;border:none;cursor:pointer;font-family:inherit;transition:transform .12s ease;}
  .dlr-btn:active{transform:scale(0.95);}
  .dlr-btn[disabled]{opacity:.6;}
  .dlr-state{font-size:12px;font-weight:bold;padding:8px 12px;border-radius:18px;white-space:nowrap;}
  .dlr-state.claimed{color:#7dffb0;background:rgba(45,106,79,0.5);border:1px solid rgba(74,222,128,0.5);}
  .dlr-state.locked{color:#cbd5e1;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.15);}
  .dlr-pv-frame.pop{animation:dlrStamp .55s cubic-bezier(.2,1.6,.4,1) both;}
  @keyframes dlrPulse{0%,100%{box-shadow:0 0 0 0 rgba(240,192,96,0.55);}50%{box-shadow:0 0 0 6px rgba(240,192,96,0);}}
  @keyframes dlrGlow{0%,100%{box-shadow:0 0 0 1px rgba(240,192,96,0.4),0 0 8px rgba(240,192,96,0.35);}50%{box-shadow:0 0 0 1px rgba(240,192,96,0.8),0 0 20px rgba(240,192,96,0.75);}}
  @keyframes dlrStamp{0%{transform:scale(2.2);opacity:0;}100%{transform:scale(1);opacity:1;}}
  .dlr-cell.normal.just .dlr-node,.dlr-pv-frame.pop{animation-name:dlrStamp2;}
  @keyframes dlrStamp2{0%{transform:scale(1.8);opacity:0;}100%{transform:scale(1);opacity:1;}}
  @keyframes dlrBurst{0%{transform:scale(0.9);opacity:1;}100%{transform:scale(1.35);opacity:0;}}
  @keyframes dlrShine{0%,55%{left:-60%;}100%{left:130%;}}
  @media (prefers-reduced-motion: reduce){.dlr-cell,.dlr-grand,.dlr-node{animation:none!important;}.dlr-grand::before{display:none;}}
  `;
  document.head.appendChild(css);
}

function dlrCellHTML(day, st) {
  const state = dlrDayState(day, st);
  const sel = (_dlrSelected === day) ? ' sel' : '';
  const just = (_dlrJustClaimed === day) ? ' just' : '';
  if (DLR_REWARDS[day]) {
    return `<div class="dlr-cell reward ${state}${sel}${just}" onclick="dlrSelect(${day})">
      <span class="dlr-daynum">يوم ${day}</span>
      ${dlrIconsHTML(day, 38)}
      ${DLR_REWARDS[day].length === 1 ? `<span class="dlr-amt">${dlrRewardAmountText(day)}</span>` : ''}
      ${state === 'claimed' ? '<div class="dlr-check">✓</div>' : ''}
      ${state === 'locked' ? '<span class="dlr-lock">🔒</span>' : ''}
    </div>`;
  }
  const inner = state === 'claimed' ? '✓' : (state === 'locked' ? '<span class="dlr-lock">🔒</span>' : '★');
  return `<div class="dlr-cell normal ${state}${sel}${just}" onclick="dlrSelect(${day})">
    <div class="dlr-node">${inner}</div>
    <span class="dlr-daynum">يوم ${day}</span>
  </div>`;
}

function dlrGrandHTML(st) {
  const day = DLR_TOTAL_DAYS;
  const state = dlrDayState(day, st);
  const sel = (_dlrSelected === day) ? ' sel' : '';
  const r = DLR_REWARDS[day][0];
  return `<div class="dlr-grand ${state}${sel}" onclick="dlrSelect(${day})">
    <div class="dlr-grand-icon">${dlrIconsHTML(day, 64)}${state === 'claimed' ? '<div class="dlr-check">✓</div>' : ''}</div>
    <div style="flex:1;min-width:0;direction:rtl;text-align:left;">
      <div class="dlr-grand-tag">🏆 الجائزة الكبرى — اليوم ${day}</div>
      <div class="dlr-grand-name">${r.name} <span class="dlr-x">×${r.amount}</span></div>
      <div class="dlr-grand-sub">${state === 'claimed' ? 'تم الاستلام' : (state === 'today' ? 'متاحة الآن!' : 'سجّل دخولك يومياً للوصول إليها')}</div>
    </div>
    ${state === 'locked' ? '<span style="font-size:16px;opacity:.85;">🔒</span>' : ''}
  </div>`;
}

function dlrPreviewHTML(st) {
  const day = _dlrSelected;
  const state = dlrDayState(day, st);
  const isReward = !!DLR_REWARDS[day];
  let frame, name, amt;
  if (isReward) {
    frame = dlrIconsHTML(day, 46);
    name = dlrRewardTitle(day);
    amt = dlrRewardAmountText(day);
  } else {
    const next = dlrNextRewardDay(day + 1);
    frame = `<div style="font-size:26px;color:${state === 'claimed' ? '#7dffb0' : '#f0c060'};">${state === 'claimed' ? '✓' : '★'}</div>`;
    name = 'تسجيل دخول';
    amt = next ? `${next - day === 1 ? 'المكافأة التالية غداً' : 'المكافأة التالية بعد ' + (next - day) + ' أيام'}: ${dlrRewardTitle(next)}` : 'واصل حتى نهاية الشهر';
  }
  let action;
  if (state === 'today') action = `<button class="dlr-btn" onclick="claimDailyReward()" ${_dlrClaiming ? 'disabled' : ''}>${_dlrClaiming ? '...' : (isReward ? 'استلام' : 'سجّل دخولك')}</button>`;
  else if (state === 'claimed') action = `<div class="dlr-state claimed">✓ تم الاستلام</div>`;
  else action = `<div class="dlr-state locked">🔒 مقفل</div>`;
  return `<div class="dlr-pv-frame${_dlrJustClaimed === day ? ' pop' : ''}">${frame}</div>
    <div class="dlr-pv-info">
      <div class="dlr-pv-day">اليوم ${day}${day === st.todayDay ? ' • اليوم الحالي' : ''}</div>
      <div class="dlr-pv-name">${name}</div>
      <div class="dlr-pv-amt">${amt}</div>
    </div>
    ${action}`;
}

function renderDailyRewards() {
  const body = document.getElementById('dailyRewardsBody');
  if (!body) return;
  const st = dlrStatus();
  if (_dlrSelected == null) _dlrSelected = st.todayDay;
  const done = st.claimedUpTo;
  const cells = [];
  for (let d = 1; d < DLR_TOTAL_DAYS; d++) cells.push(dlrCellHTML(d, st));
  body.innerHTML = `
    <div class="dlr-wrap">
      <div class="dlr-topbar">
        <div class="dlr-close" onclick="closeDailyRewards()">✕</div>
        <div class="dlr-title">المكافآت اليومية</div>
        <div class="dlr-sub">سجّل دخولك كل يوم لتحصل على المكافآت!</div>
        <div class="dlr-progress">
          <div class="dlr-progress-text"><span dir="rtl">اليوم ${st.todayDay} / ${DLR_TOTAL_DAYS}</span><span dir="rtl">${done} تم استلامها</span></div>
          <div class="dlr-progress-track"><div class="dlr-progress-fill" style="width:${(done / DLR_TOTAL_DAYS) * 100}%"></div></div>
        </div>
      </div>
      <div class="dlr-grid">${cells.join('')}</div>
      ${dlrGrandHTML(st)}
      <div class="dlr-preview" id="dlrPreview">${dlrPreviewHTML(st)}</div>
    </div>`;
}

function dlrSelect(day) {
  _dlrSelected = day;
  _dlrJustClaimed = null;
  renderDailyRewards();
}

function openDailyRewards() {
  dlrEnsureStyles();
  _dlrSelected = null;
  _dlrJustClaimed = null;
  renderDailyRewards();
  showScreen('dailyRewardsScreen');
}
function closeDailyRewards() {
  showScreen('mainScreen');
  updateDailyRewardBadge();
}

async function claimDailyReward() {
  if (_dlrClaiming) return;
  const st = dlrStatus();
  if (st.claimedToday) { renderDailyRewards(); return; }
  _dlrClaiming = true;
  renderDailyRewards();
  showFullLoadingOverlay();                       // v131: same spinner as selling fish
  try {
    const result = await oaCallFunction('claimDailyReward', 'europe-west1', {});
    hideFullLoadingOverlay();
    STATE.dailyLogin = { count: result.day, lastDate: result.lastDate, cycle: result.cycle || 1 };
    (DLR_REWARDS[result.day] || []).forEach(r => {
      if (r.type === 'weapon') { STATE.weapons = STATE.weapons || {}; STATE.weapons[r.key] = (STATE.weapons[r.key] || 0) + r.amount; }
      else if (r.type === 'crew') { STATE.crew = STATE.crew || {}; STATE.crew[r.key] = (STATE.crew[r.key] || 0) + r.amount; }
      else if (r.type === 'repair') { STATE.repairItems = STATE.repairItems || {}; STATE.repairItems[r.key] = (STATE.repairItems[r.key] || 0) + r.amount; }
      else if (r.type === 'balance') { STATE.balance = (typeof result.newBalance === 'number') ? result.newBalance : (STATE.balance || 0) + r.amount; }
    });
    _dlrClaiming = false;
    _dlrSelected = result.day;
    _dlrJustClaimed = result.day;
    renderDailyRewards();
    updateDailyRewardBadge();
    if (typeof updateCoinHud === 'function') updateCoinHud();
  } catch (err) {
    hideFullLoadingOverlay();
    _dlrClaiming = false;
    console.error('claimDailyReward failed:', err);
    if (err && /already/i.test(err.message || '')) {
      // Another device already claimed today — mirror that and refresh.
      const dl = STATE.dailyLogin || { count: 0 };
      if (dl.lastDate !== dlrTodayStr()) STATE.dailyLogin = { count: Math.min(DLR_TOTAL_DAYS, (dl.count || 0) + 1), lastDate: dlrTodayStr(), cycle: dl.cycle || 1 };
      renderDailyRewards();
      updateDailyRewardBadge();
      if (typeof showSbcMessage === 'function') showSbcMessage('تم استلام مكافأة اليوم من قبل');
    } else {
      renderDailyRewards();
      if (typeof showSbcMessage === 'function') showSbcMessage('تعذر استلام المكافأة ❌');
    }
  }
}

var RED_STAR_BADGE_IMG = 'https://oceanage2-b0350.web.app/assets/764c545f0bf222f8.webp';
// ══ RED "NEW" STARS on HUD buttons (tasks / enemy) ═══════════════════
// Same red star as the daily-rewards gift. Tasks: a finished task is waiting
// to be claimed. Enemy: someone attacked/stole from you since you last opened
// the enemy screen (tracked per account in localStorage).
function oaEnsureRedStarCss() {
  if (document.getElementById('oa-red-star-css')) return;
  const c = document.createElement('style');
  c.id = 'oa-red-star-css';
  c.textContent = `.oa-red-star{position:absolute;width:24px;height:24px;pointer-events:none;z-index:5;display:none;
      background:url(${RED_STAR_BADGE_IMG}) center/contain no-repeat;filter:drop-shadow(0 2px 3px rgba(0,0,0,0.6));}`;
  document.head.appendChild(c);
}
function oaSetRedStar(btnId, on, posCss) {
  const b = document.getElementById(btnId);
  if (!b) return;
  let st = b.querySelector(':scope > .oa-red-star');
  if (!st) {
    if (!on) return;
    oaEnsureRedStarCss();
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    st = document.createElement('span');
    st.className = 'oa-red-star';
    st.style.cssText = posCss;
    b.appendChild(st);
  }
  st.style.display = on ? 'block' : 'none';
}

// Tasks: same tier-unlock rule as openTasks().
function hasClaimableTask() {
  try {
    if (typeof STATE === 'undefined' || !STATE._serverLoaded || typeof TASK_LIST === 'undefined') return false;
    const claimed = STATE.claimedTasks || {};
    const cur = currentTaskTier();
    if (canUnlockNextTaskTier()) return true;
    if (!claimed[TASK_GRAND.id] && TASK_GRAND.check()) return true;
    return TASK_LIST.some(t => {
      if (t.tier > cur || claimed[t.id]) return false;
      try { return !!t.check(); } catch (e) { return false; }
    });
  } catch (e) { return false; }
}
function updateTasksStar() {
  oaSetRedStar('tasksBtn', hasClaimableTask(), 'top:-6px;right:-6px;');
}

// Enemy: newest attackLog entry vs the last one this account has seen.
function _enemySeenKey() { return 'oaEnemySeen_' + ((window.oaAuth && window.oaAuth.uid) || 'anon'); }
function _enemySeenGet() { try { const v = localStorage.getItem(_enemySeenKey()); return v == null ? null : Number(v); } catch (e) { return null; } }
function _enemySeenSet(ms) { try { localStorage.setItem(_enemySeenKey(), String(ms)); } catch (e) {} }
function updateEnemyStar() {
  const latest = STATE && STATE._latestEnemyTs;
  const seen = _enemySeenGet();
  oaSetRedStar('enemyBtn', !!(latest && seen != null && latest > seen), 'top:-4px;right:calc(50% - 30px);');
}
async function oaCheckNewEnemy() {
  try {
    if (document.hidden || typeof STATE === 'undefined' || !STATE._serverLoaded || typeof oaFetchEnemyLog !== 'function') return;
    const list = await oaFetchEnemyLog();
    const latest = list.reduce((m, e) => Math.max(m, e.sortTs || 0), 0);
    STATE._latestEnemyTs = latest;
    if (_enemySeenGet() == null) _enemySeenSet(latest);
    updateEnemyStar();
  } catch (e) { /* offline etc — try again next tick */ }
}
window.oaFetchEnemyLog = async function () {
  const res = await oaCallFunction('getNotifications', 'europe-west1', {});
  const seen = new Set(), out = [];
  ((res && res.items) || []).forEach(n => {
    if (n.type !== 'attack' || seen.has(n.fromUid)) return;
    seen.add(n.fromUid);
    out.push({ id: 'en_' + n.id, isReal: true, action: 'attack', weaponKey: n.weaponKey || '', name: String(n.fromName || 'لاعب').replace(/[&<>"']/g, ''), img: n.fromPic || null, attackerUid: n.fromUid, sortTs: n.ts || 0, daysAgo: Math.floor((Date.now() - (n.ts || 0)) / 86400000) });
  });
  return out;
};
function markEnemiesSeen(entries) {
  let latest = (STATE && STATE._latestEnemyTs) || 0;
  (entries || []).forEach(e => { if (e.isReal && e.sortTs > latest) latest = e.sortTs; });
  if (STATE) STATE._latestEnemyTs = latest;
  _enemySeenSet(Math.max(latest, _enemySeenGet() || 0));
  updateEnemyStar();
}
// v192: tribe chat — a new message from someone else since this account last
// had the message tab open. Checked once a minute (one small read) while the
// game is visible; seen = newest message shown in the open message tab.
function _tribeChatSeenKey(tid) { return 'oaTribeChatSeen_' + ((window.oaAuth && window.oaAuth.uid) || 'anon') + '_' + tid; }
var _tribeChatReadTimes = {};
function _tribeChatSeenGet(tid) { return _tribeChatReadTimes[_tribeChatSeenKey(tid)] || 0; }
function _tribeChatSeenSet(tid, ms) { _tribeChatReadTimes[_tribeChatSeenKey(tid)] = ms; }
function updateTribeChatStar() {
  const tid = (typeof STATE !== 'undefined') && STATE.tribeId;
  const L = (typeof STATE !== 'undefined') && STATE._tribeChatLatest;
  const me = (window.oaAuth && window.oaAuth.uid) || '';
  let on = false;
  if (tid && L && L.tribeId === tid && L.uid !== me) {
    const seen = _tribeChatSeenGet(tid);
    on = seen != null && L.ts > seen;
  }
  const td = window._tribeData;
  const joinPending = !!(tid && td?.id === tid && (td.isLeader || td.isModerator) && window._tribeJoinRequests?.length);
  oaSetRedStar('pirateShipBtn', on || joinPending, 'top:-4px;right:calc(50% - 30px);');
  oaSetRedStar('tribeJoinRequestsBtn', joinPending, 'top:-6px;right:-6px;');
  // The star sits in the tab row (not inside the tab) so it isn't dimmed
  // along with the inactive tab.
  const tab = document.getElementById('tribeTab_message');
  if (tab && tab.parentElement) {
    const row = tab.parentElement;
    let st = document.getElementById('tribeMsgStar');
    if (!st && on) {
      oaEnsureRedStarCss();
      if (getComputedStyle(row).position === 'static') row.style.position = 'relative';
      st = document.createElement('span');
      st.id = 'tribeMsgStar'; st.className = 'oa-red-star';
      row.appendChild(st);
    }
    if (st) st.style.cssText = 'display:' + (on && tab.offsetWidth ? 'block' : 'none') +
      ';left:' + (tab.offsetLeft - 4) + 'px;top:' + (tab.offsetTop - 9) + 'px;width:20px;height:20px;z-index:3;';
  }
}
function markTribeChatSeen() {
  const c = _tribeChatCache;
  if (!c.tribeId) return;
  const newest = c.messages[0];
  const ts = newest ? (newest.ts || 0) : 0;
  _tribeChatSeenSet(c.tribeId, Math.max(ts, _tribeChatSeenGet(c.tribeId) || 0));
  if (newest) STATE._tribeChatLatest = { tribeId: c.tribeId, ts: ts, uid: newest.uid };
  updateTribeChatStar();
}
async function oaCheckNewTribeChat() {
  try {
    if (typeof STATE === 'undefined' || !STATE._serverLoaded || document.hidden) return;
    const tid = STATE.tribeId;
    if (!tid) { updateTribeChatStar(); return; }
    if (tribeChatTabOpen()) return; // the open chat is polling already
    const got = await oaFetchTribeChatMessages(tid, '', 50);
    if (got === null || STATE.tribeId !== tid) return;
    const m = got.find(message => message.uid !== window.oaAuth.uid);
    STATE._tribeChatLatest = { tribeId: tid, ts: m ? (m.ts || 0) : 0, uid: m ? m.uid : '' };
    // Sending a message must not hide an unread incoming message.
    updateTribeChatStar();
  } catch (e) { /* offline etc — next tick */ }
}
setInterval(oaCheckNewTribeChat, 60000);
setTimeout(oaCheckNewTribeChat, 8000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) oaCheckNewTribeChat(); });

var _joinAlertBusy = false;
async function oaCheckTribeJoinAlerts() {
  if (_joinAlertBusy || document.hidden || !STATE._serverLoaded) return;
  _joinAlertBusy = true;
  try {
    const tid = STATE.tribeId;
    if (!tid) { window._tribeJoinRequests = []; updateTribeChatStar(); return; }
    const td = await window.oaFetchTribe();
    if (STATE.tribeId !== tid || !td || td.id !== tid) return;
    const requests = td.isLeader || td.isModerator ? await window.onlineRequest('getJoinRequests') : [];
    if (STATE.tribeId !== tid) return;
    window._tribeJoinRequests = requests;
    updateTribeChatStar();
  } catch (e) { /* Keep alerts until an authenticated refresh succeeds. */ }
  finally { _joinAlertBusy = false; }
}
setInterval(oaCheckTribeJoinAlerts, 60000);
setTimeout(oaCheckTribeJoinAlerts, 8000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { spBgPoll(); oaCheckTribeJoinAlerts(); } });

setInterval(updateTasksStar, 4000);
setInterval(oaCheckNewEnemy, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { updateTasksStar(); oaCheckNewEnemy(); } });

// ══ التنبيهات (notifications) ═════════════════════════════════════════
// One list built from: pending friend requests + pending tribe invites (both
// already stored per player; the document's createTime is the timestamp) and
// the server's notifications log (backgrounds a friend changed, ships a
// friend repaired — written by giftBackgroundToFriend / repairFriendBoat,
// read through getNotifications). Red star on the HUD bell and on each new
// card, same "seen" rule as the enemy page.
let _notifList = [];
let _onlineNotifSeen = 0;
function oaCardStarHTML() {
  if (typeof oaEnsureRedStarCss === 'function') oaEnsureRedStarCss();
  return '<span class="oa-red-star" style="display:block;top:4px;left:6px;width:20px;height:20px;"></span>';
}
function _notifSeenKey() { return 'oaNotifSeen_' + ((window.oaAuth && window.oaAuth.uid) || 'anon'); }
function _notifSeenGet() { return _onlineNotifSeen; }
function _notifSeenSet(ms) { _onlineNotifSeen = Math.max(_onlineNotifSeen, ms); }

async function _notifFetchSub(name) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + firebaseConfig.projectId +
    '/databases/(default)/documents/users/' + window.oaAuth.uid + '/' + name + '?pageSize=50';
  const res = await fetch(url, { headers: { 'Authorization': 'Bearer ' + window.oaAuth.idToken } });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.documents || []).map(d => {
    const parts = d.name.split('/');
    const f = d.fields || {};
    const str = k => (f[k] && f[k].stringValue) || '';
    return { id: parts[parts.length - 1], str, ts: d.createTime ? new Date(d.createTime).getTime() : 0 };
  });
}

async function oaFetchNotifications() {
  if (!window.oaAuth || !window.oaAuth.idToken) return [];
  const reqs = [], invites = [];
  const logRes = await oaCallFunction('getNotifications', 'europe-west1', {});
  _notifSeenSet(logRes.seenAt || 0);
  const list = [];
  reqs.forEach(r => list.push({ key: 'fr_' + r.id, type: 'friend', fromUid: r.id, name: r.str('name') || 'لاعب', pic: r.str('profilePic') || null, ts: r.ts }));
  invites.forEach(r => list.push({ key: 'ti_' + r.id, type: 'tribe', tribeId: r.id, name: r.str('leaderName') || r.str('tribeName') || 'قبيلة', pic: r.str('tribeLogo') || null, ts: r.ts }));
  ((logRes && logRes.items) || []).forEach(n => {
    if (!['bg','repair','crew','attack','grant','sanction','message','competition','event','newCompetition'].includes(n.type)) return;
    list.push({ id:n.id, key: 'n_' + n.id, type: n.type, fromUid: n.fromUid, name: n.fromName || 'لاعب', pic: n.fromPic || null, ts: n.ts || 0, crewKey: n.crewKey || null });
  });
  list.sort((a, b) => b.ts - a.ts);
  return list;
}

function notifText(n) {
  if (n.type === 'attack') return `قام ${n.name} بالهجوم على جزيرتك`;
  if (n.type === 'grant') return 'وصلتك هدية من إدارة اللعبة';
  if (n.type === 'message') return `ترك ${n.name} رسالة على جزيرتك`;
  if (n.type === 'competition') return 'مبروك! فزت في منافسة ووصلتك الجائزة 🏆';
  if (n.type === 'event') return `فعالية جديدة: ${n.name}`;
  if (n.type === 'newCompetition') return `منافسة جديدة: ${n.name}`;
  if (n.type === 'sanction') return 'إشعار إداري جديد على حسابك';
  if (n.type === 'friend') return `قام ${n.name} بإضافتك كصديق`;
  if (n.type === 'tribe') return `قام ${n.name} بدعوتك للقبيلة`;
  if (n.type === 'bg') return `قام ${n.name} بتغيير خلفيتك`;
  if (n.type === 'crew') {
    const cd = (typeof CREW_ASSIGN_DEFS !== 'undefined' && CREW_ASSIGN_DEFS[n.crewKey]) || null;
    return `قام ${n.name} باعطائك ${cd ? cd.name : 'طاقم'}`;
  }
  return `قام ${n.name} بإصلاح سفينتك`;
}

function updateNotifStar() {
  const latest = STATE && STATE._latestNotifTs;
  const seen = _notifSeenGet();
  oaSetRedStar('notifBtn', !!(latest && latest > seen), 'top:-4px;right:calc(50% - 30px);');
}
async function oaCheckNewNotifications() {
  try {
    if (typeof STATE === 'undefined' || !STATE._serverLoaded || !window.oaAuth || !window.oaAuth.idToken || document.hidden) return;
    const list = await oaFetchNotifications();
    const latest = list.reduce((m, n) => Math.max(m, n.ts || 0), 0);
    STATE._latestNotifTs = latest;
    updateNotifStar();
  } catch (e) { /* offline etc — next tick */ }
}

async function openNotifications() {
  showFullLoadingOverlay();
  let list = [];
  try { list = await oaFetchNotifications(); }
  catch (err) { console.error('notifications failed:', err); }
  finally { hideFullLoadingOverlay(); }
  const seenBefore = _notifSeenGet() || 0;
  _notifList = list.map(n => Object.assign({}, n, { _isNew: n.ts > seenBefore }));
  const latest = list.reduce((m, n) => Math.max(m, n.ts || 0), 0);
  if (STATE) STATE._latestNotifTs = latest;
  if (list[0]?.id) {
    try { const saved = await oaCallFunction('markNotificationsSeen', '', {through:list[0].id, kind:list[0].type}); _notifSeenSet(saved.seenAt); }
    catch (error) { /* Keep unread until the server confirms reading. */ }
  }
  updateNotifStar();

  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rows = _notifList.map((n, i) => {
    let pic;
    if (n.type === 'tribe') pic = `<span style="font-size:26px;">${n.pic && typeof tribeLogoIconHTML === 'function' ? tribeLogoIconHTML(n.pic) : '🏴'}</span>`;
    else pic = n.pic ? `<img alt="" src="${esc(n.pic)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;">`
                     : `<span style="color:#234A33;font-size:26px;font-weight:bold;">${DEFAULT_AVATAR_SVG}</span>`;
    return `
    <div class="fwh-fish-row" style="position:relative;" onclick="showNotification(${i})">
      ${n._isNew ? oaCardStarHTML() : ''}
      <div class="fwh-fish-emoji${n.type === 'tribe' ? '' : ' oa-round'}">${pic}</div>
      <div class="fwh-fish-info"><div class="fwh-fish-name">${esc(notifText(n))}</div></div>
    </div>`;
  }).join('');

  document.getElementById('notifBody').innerHTML = `
    <div>
      <div class="fwh-topbar"><span class="fwh-title">التنبيهات</span></div>
      ${_notifList.length ? rows : '<div class="fwh-empty">لا توجد تنبيهات</div>'}
      <div class="fwh-back-wrap">
        <button onclick="showScreen('mainScreen')" class="fwh-back-btn">← عودة</button>
      </div>
    </div>`;
  showScreen('notifScreen');
}

function showNotification(i) {
  const n = _notifList[i];
  if (!n) return;
  document.getElementById('sbcTitle').textContent = notifText(n);
  document.getElementById('sbcBtns').innerHTML = `
    <div style="margin:0 10px 10px;">
      ${sbcRow(`openNotificationTarget(${i})`, 'عرض')}
      ${sbcRow('', 'رجوع', true)}
    </div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}

async function openNotificationTarget(i) {
  const n = _notifList[i];
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  if (!n) return;
  if (n.type === 'friend') {
    showScreen('mainScreen');
    SP.reqOpen = true;
    openSocial('friends');
  } else if (n.type === 'tribe') {
    await openQabila();
    if (!STATE.tribeId && typeof openTribeInvitesList === 'function') openTribeInvitesList();
  } else if (n.fromUid) {
    openIsland(n.fromUid);
  }
}
setInterval(oaCheckNewNotifications, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) oaCheckNewNotifications(); });
setTimeout(oaCheckNewNotifications, 8000);

// ══ SHIP BALANCE PRICES + SELL (server-side) ══════════════════════════
// Ships that can also be bought with balance (رصيد). Price is whole balance
// units; the server (buyBoat / buyTribeShip with currency:'balance') holds the
// same table and is the one that actually charges.
const SHIP_BALANCE_PRICES = {}; // ships are sold for gold only
const SHIP_SELL_FRACTION = 0.25;
function shipSellPrice(type) { const d = BOAT_TYPES[type]; return d ? Math.floor(d.cost * SHIP_SELL_FRACTION) : 0; }
function _goldIconSrc() { const i = document.querySelectorAll('#hudRow2 img.hud-counter-icon'); return i[0] ? i[0].src : ''; }
function shipPriceLineHTML(type) {
  const def = BOAT_TYPES[type];
  const bal = SHIP_BALANCE_PRICES[type];
  const gold = `<span style="display:inline-flex;align-items:center;gap:4px;">${def.cost.toLocaleString('en-US')} <img alt="" src="${_goldIconSrc()}" style="width:15px;height:15px;object-fit:contain;"></span>`;
  if (!bal) return gold;
  return `<span style="display:inline-flex;align-items:center;gap:10px;direction:rtl;">${gold}<span style="opacity:.5;">|</span><span style="display:inline-flex;align-items:center;gap:4px;">${bal} <img alt="" src="${BALANCE_ICON_IMG}" style="height:17px;width:auto;object-fit:contain;"></span></span>`;
}
function shipMarketCurrencyBarHTML() {
  const hud = document.querySelectorAll('#hudRow2 img.hud-counter-icon');
  return `<div class="mk-currency-bar">
    <div class="mk-currency-pill"><img src="${hud[0] ? hud[0].src : ''}" alt=""><span>${(STATE.coins || 0).toLocaleString('en-US')}</span></div>
    <div class="mk-currency-pill"><img src="${hud[1] ? hud[1].src : BALANCE_ICON_IMG}" alt=""><span>${(STATE.balance || 0).toLocaleString('en-US')}</span><span class="mk-currency-add" onclick="openBalancePage()">+</span></div>
  </div>`;
}
const SHIP_BAL_BTN_STYLE = "display:flex;align-items:center;justify-content:center;gap:8px;width:calc(100% - 28px);margin:10px 14px 0;background:linear-gradient(180deg,#2f6b4f,#1b4332);border:1px solid #D4AF37;border-radius:10px;padding:13px 16px;cursor:pointer;color:#f0c060;font-size:16px;font-weight:bold;box-shadow:0 3px 6px rgba(120,72,30,0.3);";
function shipBalanceBuyButtonHTML(type, isTribe) {
  const bal = SHIP_BALANCE_PRICES[type];
  if (!bal) return '';
  return `<button style="${SHIP_BAL_BTN_STYLE}" onclick="buyShipWithBalance('${type}', ${isTribe ? 'true' : 'false'})">
    شراء بالرصيد <img alt="" src="${BALANCE_ICON_IMG}" style="height:22px;width:auto;object-fit:contain;"> ${bal}
  </button>`;
}
function _sbcOk(title) {
  document.getElementById('sbcTitle').textContent = title;
  document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">${sbcRow('', 'حسناً', true)}</div>`;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
}
function buyShipWithBalance(type, isTribe) {
  const def = BOAT_TYPES[type];
  const bal = SHIP_BALANCE_PRICES[type];
  if (!def || !bal) return;
  if (STATE.boats.length >= 3) {
    document.getElementById('sbcTitle').textContent = 'الأسطول ممتلئ!';
    document.getElementById('sbcBtns').innerHTML = `<div style="margin:0 10px 10px;">
      ${sbcRow(`openSellShipMenu(${isTribe ? 'true' : 'false'})`, 'بيع سفينة')}
      ${sbcRow('', 'إلغاء', true)}</div>`;
    document.getElementById('shipBuyConfirmOverlay').style.display = 'flex';
    return;
  }
  if ((STATE.balance || 0) < bal) { showInsufficientBalancePopup(); return; }
  showBuyConfirm(`doBuyShipWithBalance('${type}', ${isTribe ? 'true' : 'false'})`);
}
async function doBuyShipWithBalance(type, isTribe) {
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  overlay.style.display = 'none';
  if (STATE.boats.length >= 3) return;
  showFullLoadingOverlay();
  try {
    const result = isTribe
      ? await oaCallFunction('buyTribeShip', 'europe-west1', { shipType: type, currency: 'balance' })
      : await oaCallFunction('buyBoat', 'europe-west1', { boatType: type, currency: 'balance' });
    hideFullLoadingOverlay();
    if (typeof result.newBalance === 'number') STATE.balance = result.newBalance;
    if (typeof result.newCoins === 'number') STATE.coins = result.newCoins;
    if (!STATE.boats.some(b => String(b.id) === String(result.boat.id))) STATE.boats.push(result.boat);
    updateCoinHud();
    renderBoats();
    updateHudSlots();
    showScreen('mainScreen');
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('buy ship with balance failed:', err);
    const m = (err && err.message) || '';
    if (/Insufficient/i.test(m)) { showInsufficientBalancePopup(); return; }
    if (/fleet|full/i.test(m)) { _sbcOk('الأسطول ممتلئ!'); return; }
    if (/tribe/i.test(m)) { _sbcOk('يجب أن تكون عضواً في قبيلة لشراء هذه السفينة'); return; }
    _sbcOk('تعذر إتمام عملية الشراء ❌');
  }
}
async function doSellShipServer(id) {
  const overlay = document.getElementById('shipBuyConfirmOverlay');
  overlay.style.display = 'none';
  const idx = STATE.boats.findIndex(b => String(b.id) === String(id));
  if (idx === -1) return;
  const boat = STATE.boats[idx];
  // v169: freeze the background fleet sync for the whole sale, and let a sync that is
  // already on its way finish first. Before, the ship was taken out of the local fleet
  // and a sync landing at that moment could write the fleet to the server before
  // sellBoat ran — the server then no longer had the ship and the sale failed.
  STATE._sellBusy = true;
  showFullLoadingOverlay();
  try {
    for (let i = 0; i < 40 && STATE._syncRunning; i++) await new Promise(r => setTimeout(r, 100));
    let result, lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try { result = await oaCallFunction('sellBoat', 'europe-west1', { boatId: String(id) }); lastErr = null; break; }
      catch (e) {
        lastErr = e;
        // retry once only for a network/server hiccup, never for a real refusal
        if (!/unavailable|internal|deadline|aborted|network|fetch|timeout/i.test((e && (e.code || e.message)) || '')) break;
        await new Promise(r => setTimeout(r, 800));
      }
    }
    if (lastErr) throw lastErr;
    // Sale done on the server — now take the ship out of the local fleet.
    if (boat.interval) { clearInterval(boat.interval); boat.interval = null; }
    const k = STATE.boats.findIndex(b => String(b.id) === String(id));
    if (k !== -1) STATE.boats.splice(k, 1);
    hideFullLoadingOverlay();
    // The server credits the sale; show the amount it actually added.
    const coinsBefore = Number(STATE.coins) || 0;
    if (typeof result.newCoins === 'number') STATE.coins = result.newCoins;
    const soldFor = typeof result.price === 'number' ? result.price : Math.max(0, (Number(STATE.coins) || 0) - coinsBefore);
    updateCoinHud();
    renderBoats();
    updateHudSlots();
    if (_sellShipFromTribe) openTribeTab('private'); else openMarket();
    _sbcOk(`✅ تم البيع مقابل ${soldFor.toLocaleString('en-US')} ذهب`);
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('sellBoat failed:', err);
    const m = (err && err.message) || '';
    if (/last|at least/i.test(m)) _sbcOk('لا يمكن البيع (يجب أن تكون لديك سفينة واحدة على الأقل)');
    else _sbcOk('تعذر إتمام عملية البيع ❌' + (m ? ' (' + String(m).slice(0, 60) + ')' : ''));
  } finally {
    STATE._sellBusy = false;
    // let the normal sync resume and re-align the fleet with the server
    if (typeof scheduleOaBoatSync === 'function') scheduleOaBoatSync();
  }
}

// ── Quick-action side bar (main screen): rewarded ad, music on/off, contact us ──
// Reward for one watched ad. The ad itself comes from an ad network that is not connected yet;
// until OAAds.provider is set, the ad button explains that ads aren't available.
// v213 — Rewarded ads ladder (Google AdSense H5 Games Ads / Ad Placement API).
// 5 rewards a day, one per watched ad, in order. The page asks Google for an ad as soon
// as it opens; the "شاهد" button only becomes active once Google says an ad is ready
// (beforeReward), as Google requires. The server (claimAdReward) decides and gives the reward.
// ADS_TEST_MODE = true shows Google's test ads; set it to false once AdSense approves the site.
var ADS_CLIENT = 'ca-pub-7982873691870377';
var ADS_TEST_MODE = true;
var AD_LADDER = [
  { type: 'gold',   key: null,            amount: 2000, name: 'ذهب' },
  { type: 'repair', key: 'toolbox_small', amount: 1,    name: 'صندوق أدوات صغير' },
  { type: 'weapon', key: 'rocket_small',  amount: 1,    name: 'صاروخ صغير' },
  { type: 'crew',   key: 'sailor',        amount: 1,    name: 'بحار' },
  { type: 'repair', key: 'toolbox_large', amount: 1,    name: 'صندوق أدوات كبير' }
];
var OAAds = (function () {
  var loaded = false;
  function native() { try { return !!(window.oaIsNativeApp && window.oaIsNativeApp()); } catch (e) { return false; } }
  function load() {
    if (loaded || native()) return;
    loaded = true;
    window.adsbygoogle = window.adsbygoogle || [];
    window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
    var sc = document.createElement('script');
    sc.async = true;
    sc.crossOrigin = 'anonymous';
    if (ADS_TEST_MODE) sc.setAttribute('data-adbreak-test', 'on');
    sc.src = '../pagead2.googlesyndication.com/pagead/js/f1cfa.txt?client=' + ADS_CLIENT;
    document.head.appendChild(sc);
    window.adConfig({ preloadAdBreaks: 'on', sound: 'on' });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(load, 3000); });
  else setTimeout(load, 3000);
  return { load: load, native: native };
})();

var AL = { count: 0, state: 'idle', showFn: null, timer: null, open: false, claiming: false, req: 0 };
function alSaudiDay() { return new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10); }
function alEnsureDom() {
  if (document.getElementById('adLadder')) return;
  var css = document.createElement('style');
  css.id = 'al-css';
  css.textContent = `
  #adLadder{position:fixed;inset:0;z-index:950;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(3,14,12,.74);direction:rtl;font-family:'Cairo','Segoe UI',Tahoma,Arial,sans-serif;}
  #adLadder.on{display:flex;}
  .al-panel{position:relative;width:100%;max-width:380px;max-height:92vh;overflow-y:auto;border-radius:22px;padding:0 0 14px;
    background:radial-gradient(90% 35% at 50% 0%,rgba(243,217,138,.2),transparent 70%),linear-gradient(180deg,#12463c 0%,#0d3830 50%,#082822 100%);
    border:2px solid #b8862b;box-shadow:0 0 0 1px #3d2a0c,0 24px 60px rgba(0,0,0,.65);animation:alPop .26s cubic-bezier(.2,1.3,.4,1) both;}
  @keyframes alPop{from{transform:scale(.88);opacity:0}to{transform:none;opacity:1}}
  .al-head{position:relative;margin:10px 10px 0;padding:12px 44px 10px;text-align:center;border-radius:14px;
    background:linear-gradient(180deg,#f9eed3,#ecd8ab);border:2px solid #c8920a;box-shadow:0 4px 8px rgba(0,0,0,.35);}
  .al-title{color:#234A33;font-family:'Lalezar','Cairo',Georgia,serif;font-size:24px;line-height:1.15;}
  .al-sub{color:#6b5a3a;font-size:12.5px;font-weight:bold;}
  .al-x{position:absolute;left:8px;top:50%;transform:translateY(-50%);width:32px;height:32px;border-radius:50%;cursor:pointer;
    background:radial-gradient(circle at 35% 30%,#fff1be,#e1ad46 45%,#9a6414);border:2px solid #5a3a0c;color:#3a2408;font:900 15px/28px Arial;text-align:center;}
  .al-dots{display:flex;justify-content:center;gap:6px;margin:12px 0 4px;}
  .al-dots i{width:34px;height:7px;border-radius:4px;background:rgba(255,255,255,.15);}
  .al-dots i.on{background:linear-gradient(90deg,#ffe28a,#d9960f);}
  .al-list{padding:6px 12px 0;}
  .al-row{position:relative;display:flex;align-items:center;gap:10px;margin-top:9px;padding:9px 10px;border-radius:14px;
    background:rgba(255,255,255,.06);border:1px solid rgba(240,192,96,.25);transition:opacity .2s;}
  .al-row.done{background:linear-gradient(135deg,rgba(45,106,79,.55),rgba(27,67,50,.65));border-color:rgba(74,222,128,.5);}
  .al-row.cur{background:linear-gradient(135deg,rgba(240,192,96,.2),rgba(200,146,10,.22));border:1.5px solid #f0c060;box-shadow:0 0 14px rgba(240,192,96,.35);}
  .al-row.lock{opacity:.6;}
  .al-step{flex:0 0 26px;height:26px;border-radius:50%;background:rgba(0,0,0,.35);color:#f0c060;font:700 13px/26px Arial;text-align:center;border:1px solid rgba(240,192,96,.5);}
  .al-row.done .al-step{background:#2fb24c;color:#fff;border-color:#2fb24c;}
  .al-ic{flex:0 0 48px;height:48px;border-radius:12px;background:#07261a;border:2px solid #c8920a;display:flex;align-items:center;justify-content:center;overflow:hidden;}
  .al-ic img{max-width:40px;max-height:40px;object-fit:contain;}
  .al-info{flex:1;min-width:0;}
  .al-name{color:#fff3cf;font-size:15px;font-weight:bold;line-height:1.3;}
  .al-amt{color:#c9b28a;font-size:12px;direction:rtl;}
  .al-act{flex:0 0 auto;min-width:78px;padding:8px 10px;border-radius:20px;border:0;font:700 13px 'Cairo',Arial,sans-serif;text-align:center;}
  .al-go{color:#3a2408;background:linear-gradient(180deg,#ffe9a0,#f3c14c 45%,#d9960f);box-shadow:0 3px 0 #8a5a06;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;}
  .al-go:active{transform:translateY(2px);box-shadow:0 1px 0 #8a5a06;}
  .al-go svg{width:15px;height:15px;}
  .al-wait{color:#c9b28a;background:rgba(0,0,0,.3);}
  .al-wait .al-sp{display:inline-block;width:12px;height:12px;margin-left:5px;vertical-align:-2px;border-radius:50%;border:2px solid rgba(240,192,96,.3);border-top-color:#f0c060;animation:alSpin .8s linear infinite;}
  @keyframes alSpin{to{transform:rotate(360deg)}}
  .al-ok{color:#7dffb0;background:rgba(0,0,0,.25);}
  .al-foot{margin:14px 14px 0;text-align:center;color:#b9c9b8;font-size:12.5px;line-height:1.6;}
  .al-foot b{color:#ffd97a;}
  @media (prefers-reduced-motion:reduce){.al-panel{animation:none;}.al-wait .al-sp{animation:none;}}
  `;
  document.head.appendChild(css);
  var o = document.createElement('div');
  o.id = 'adLadder';
  o.setAttribute('role', 'dialog');
  o.setAttribute('aria-label', 'مكافآت الإعلانات');
  o.innerHTML = '<div class="al-panel"><div class="al-head"><div class="al-title">مكافآت الإعلانات</div>' +
    '<div class="al-sub">شاهد الإعلانات بالترتيب واجمع 5 جوائز كل يوم</div>' +
    '<div class="al-x" role="button" tabindex="0" aria-label="إغلاق" onclick="closeAdLadder()">✕</div></div>' +
    '<div class="al-dots" id="alDots"></div><div class="al-list" id="alList"></div><div class="al-foot" id="alFoot"></div></div>';
  o.addEventListener('click', function (e) { if (e.target === o) closeAdLadder(); });
  document.body.appendChild(o);
}
function alIcon(r) {
  var img = null;
  try { img = taskRewardIcon({ type: r.type, key: r.key }); } catch (e) {}
  return img ? '<img src="' + img + '" alt="">' : '';
}
function alRender() {
  var c = AL.count, dots = '', rows = '';
  for (var i = 0; i < AD_LADDER.length; i++) {
    var r = AD_LADDER[i], st = i < c ? 'done' : (i === c ? 'cur' : 'lock');
    dots += '<i class="' + (i < c ? 'on' : '') + '"></i>';
    var act;
    if (st === 'done') act = '<span class="al-act al-ok">✓ تم</span>';
    else if (st === 'lock') act = '<span class="al-act al-wait">🔒</span>';
    else if (OAAds.native()) act = '<span class="al-act al-wait">المتصفح فقط</span>';
    else if (AL.state === 'ready') act = '<button type="button" class="al-act al-go" onclick="alWatch()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z" fill="#3a2408"/></svg>شاهد</button>';
    else if (AL.state === 'none') act = '<button type="button" class="al-act al-go" onclick="alRequest()">إعادة</button>';
    else act = '<span class="al-act al-wait"><span class="al-sp"></span>تجهيز</span>';
    rows += '<div class="al-row ' + st + '"><span class="al-step">' + (st === 'done' ? '✓' : (i + 1)) + '</span>' +
      '<div class="al-ic">' + alIcon(r) + '</div>' +
      '<div class="al-info"><div class="al-name">' + r.name + '</div><div class="al-amt">' +
      (r.type === 'gold' ? r.amount.toLocaleString('en-US') + ' ذهب' : '×' + r.amount) + ' — إعلان ' + (i + 1) + '</div></div>' + act + '</div>';
  }
  document.getElementById('alDots').innerHTML = dots;
  document.getElementById('alList').innerHTML = rows;
  var foot = document.getElementById('alFoot');
  if (c >= AD_LADDER.length) foot.innerHTML = '<b>أحسنت! جمعت كل جوائز اليوم</b><br>تتجدد الجوائز غداً';
  else if (OAAds.native()) foot.innerHTML = 'الإعلانات متاحة حالياً في نسخة المتصفح<br><b>playhamour.com</b>';
  else if (AL.state === 'none') foot.textContent = 'لا يوجد إعلان متاح الآن، حاول بعد قليل';
  else foot.innerHTML = 'تتجدد الجوائز كل يوم';
}
async function alFetchProgress() {
  try {
    var url = 'https://firestore.googleapis.com/v1/projects/' + firebaseConfig.projectId +
      '/databases/(default)/documents/users/' + window.oaAuth.uid + '?mask.fieldPaths=adRewards';
    var r = await fetch(url, { headers: { 'Authorization': 'Bearer ' + window.oaAuth.idToken } });
    if (!r.ok) return;
    var d = await r.json();
    var f = d.fields && d.fields.adRewards && d.fields.adRewards.mapValue && d.fields.adRewards.mapValue.fields;
    var day = f && f.day && f.day.stringValue;
    var cnt = f && f.count ? Number(f.count.integerValue || f.count.doubleValue || 0) : 0;
    AL.count = (day === alSaudiDay()) ? Math.min(cnt, AD_LADDER.length) : 0;
  } catch (e) { console.warn('ad progress', e); }
}
async function qsWatchAd() {
  alEnsureDom();
  showFullLoadingOverlay();
  await alFetchProgress();
  hideFullLoadingOverlay();
  AL.open = true;
  document.getElementById('adLadder').classList.add('on');
  alRender();
  alRequest();
}
function closeAdLadder() {
  AL.open = false;
  clearTimeout(AL.timer);
  var o = document.getElementById('adLadder'); if (o) o.classList.remove('on');
}
// Ask Google for the next rewarded ad. The button turns active only in beforeReward.
function alRequest() {
  if (!AL.open || OAAds.native() || AL.count >= AD_LADDER.length || AL.claiming) { alRender(); return; }
  OAAds.load();
  if (typeof window.adBreak !== 'function') { AL.state = 'none'; alRender(); return; }
  var my = ++AL.req;
  AL.state = 'loading'; AL.showFn = null; alRender();
  clearTimeout(AL.timer);
  AL.timer = setTimeout(function () { if (my === AL.req && AL.state === 'loading') { AL.state = 'none'; alRender(); } }, 10000);
  window.adBreak({
    type: 'reward',
    name: 'reward_ladder_' + (AL.count + 1),
    beforeAd: function () { try { GameMusic.hold(true); } catch (e) {} },
    afterAd: function () { try { GameMusic.hold(false); } catch (e) {} },
    beforeReward: function (showAdFn) {
      if (my !== AL.req) return;
      clearTimeout(AL.timer);
      AL.showFn = showAdFn; AL.state = 'ready'; alRender();
    },
    adDismissed: function () {
      if (my !== AL.req) return;
      AL.state = 'idle'; showSbcMessage('لم يكتمل الإعلان، لم تُمنح المكافأة');
    },
    adViewed: function () { if (my === AL.req) alClaim(); },
    adBreakDone: function (info) {
      if (my !== AL.req) return;
      clearTimeout(AL.timer);
      try { GameMusic.hold(false); } catch (e) {}
      var stt = info && info.breakStatus;
      if (AL.state === 'loading') { AL.state = 'none'; alRender(); }
      else if (stt === 'dismissed' && AL.open) setTimeout(alRequest, 800);
    }
  });
}
function alWatch() {
  var fn = AL.showFn; AL.showFn = null;
  if (typeof fn !== 'function') { alRequest(); return; }
  AL.state = 'playing'; alRender();
  try { fn(); } catch (e) { console.error(e); AL.state = 'none'; alRender(); }
}
function alApplyReward(r) {
  if (r.type === 'gold') return;
  if (r.type === 'repair') { STATE.repairItems = STATE.repairItems || {}; STATE.repairItems[r.key] = (STATE.repairItems[r.key] || 0) + r.amount; }
  else if (r.type === 'weapon') { STATE.weapons = STATE.weapons || {}; STATE.weapons[r.key] = (STATE.weapons[r.key] || 0) + r.amount; }
  else if (r.type === 'crew') { STATE.crew = STATE.crew || {}; STATE.crew[r.key] = (STATE.crew[r.key] || 0) + r.amount; }
}
function alClaim() {
  if (AL.claiming) return;
  AL.claiming = true;
  showFullLoadingOverlay();
  oaCallFunction('claimAdReward', 'europe-west1', {}).then(function (res) {
    var step = (res && res.step) || (AL.count + 1);
    var r = AD_LADDER[step - 1] || AD_LADDER[AL.count];
    if (res && typeof res.coins === 'number') { STATE.coins = res.coins; updateCoinHud(); }
    alApplyReward(r);
    AL.count = Math.min(step, AD_LADDER.length);
    showSbcMessage('حصلت على ' + (r.type === 'gold' ? r.amount.toLocaleString('en-US') + ' ذهب' : r.name));
  }).catch(function (err) {
    var m = String((err && err.message) || '');
    if (/limit/i.test(m)) { AL.count = AD_LADDER.length; showSbcMessage('جمعت كل جوائز اليوم، عد غداً'); }
    else if (/fast|wait/i.test(m)) showSbcMessage('انتظر قليلاً ثم شاهد الإعلان التالي');
    else showSbcMessage('تعذر استلام المكافأة، حاول مرة أخرى');
  }).finally(function () {
    hideFullLoadingOverlay();
    AL.claiming = false; AL.state = 'idle';
    alRender();
    if (AL.open) setTimeout(alRequest, 1200);
  });
}

// Background music. The setting is saved on this device. The track itself is set in GAME_MUSIC_SRC.
var GAME_MUSIC_SRC = 'https://oceanage2-b0350.web.app/assets/19027765816edb6f.mp3'; // Replaced with the imported, hosted original track.
var GameMusic = (function () {
  var KEY = 'oaMusicOn', audio = null, on = true, allowed = false, held = false; // v111: silent until the ocean opens
  if (typeof window.HAMOUR_MUSIC_ON === 'boolean') on = window.HAMOUR_MUSIC_ON;
  else try { on = localStorage.getItem(KEY) !== '0'; } catch (e) {}
  function ensure() {
    if (audio || !GAME_MUSIC_SRC) return audio;
    audio = new Audio(GAME_MUSIC_SRC); audio.loop = true; audio.volume = 0.45;
    return audio;
  }
  function apply() {
    var a = ensure();
    if (a) { if (on && allowed && !held) { var p = a.play(); if (p && p.catch) p.catch(function () {}); } else a.pause(); }
    var b = document.getElementById('qsMusicBtn');
    if (b) {
      b.classList.toggle('off', !on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', on ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى');
    }
  }
  // Browsers only allow audio after a tap, so music starts on the first touch.
  // It keeps listening until the music really plays, since taps on the
  // splash / sign-in screens happen before the ocean is allowed to play.
  function unlock() {
    if (!allowed || !on) return;
    apply();
    if (audio && !audio.paused) document.removeEventListener('pointerdown', unlock, true);
  }
  document.addEventListener('pointerdown', unlock, true);
  // Pause while the game is in the background (phone locked / app switched), resume on return.
  document.addEventListener('visibilitychange', function () {
    if (!audio) return;
    if (document.hidden) audio.pause(); else if (on && allowed) apply();
  });
  return {
    isOn: function () { return on; },
    toggle: function () { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {} parent.postMessage({ type: 'hamour:music-preference', on: on }, '*'); apply(); },
    refresh: apply,
    hold: function (h) { held = !!h; apply(); },
    // Called once the main ocean screen is shown after loading.
    allow: function () { allowed = true; apply(); }
  };
})();
function qsToggleMusic() { GameMusic.toggle(); }
document.addEventListener('DOMContentLoaded', function () { GameMusic.refresh(); });
if (document.readyState !== 'loading') GameMusic.refresh();

// Side bar open/close: swipe it left (or tap the tab) to tuck it away, swipe right on the tab to pull it out.
// The choice is remembered on this device.
var _qsDragMoved = false;
function qsBarSet(open) {
  var bar = document.getElementById('qsBar'), tab = document.getElementById('qsTab');
  if (!bar) return;
  bar.classList.toggle('closed', !open);
  bar.style.transform = '';
  if (tab) { tab.setAttribute('aria-expanded', open ? 'true' : 'false'); tab.setAttribute('aria-label', open ? 'إخفاء الأزرار' : 'إظهار الأزرار'); }
  bar.querySelectorAll('.qs-btn').forEach(function (b) { b.tabIndex = open ? 0 : -1; });
  try { localStorage.setItem('oaQsBarOpen', open ? '1' : '0'); } catch (e) {}
}
function qsBarToggle() {
  if (_qsDragMoved) return;
  var bar = document.getElementById('qsBar');
  qsBarSet(bar.classList.contains('closed'));
}
(function () {
  function init() {
    var bar = document.getElementById('qsBar');
    if (!bar || bar._qsInit) return; bar._qsInit = true;
    var open = true; try { open = localStorage.getItem('oaQsBarOpen') !== '0'; } catch (e) {}
    qsBarSet(open);
    var startX = null, startY = 0, width = 0, wasOpen = true, pid = null;
    bar.addEventListener('pointerdown', function (ev) {
      startX = ev.clientX; startY = ev.clientY; width = bar.offsetWidth; wasOpen = !bar.classList.contains('closed');
      pid = ev.pointerId; _qsDragMoved = false;
    });
    window.addEventListener('pointermove', function (ev) {
      if (startX === null || ev.pointerId !== pid) return;
      var dx = ev.clientX - startX;
      if (!_qsDragMoved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(ev.clientY - startY)) { _qsDragMoved = true; bar.classList.add('dragging'); }
      if (!_qsDragMoved) return;
      var base = wasOpen ? 0 : -width;
      var x = Math.max(-width, Math.min(0, base + dx));
      bar.style.transform = 'translateX(' + x + 'px)';
    });
    function end(ev) {
      if (startX === null || ev.pointerId !== pid) return;
      var dx = ev.clientX - startX;
      startX = null; bar.classList.remove('dragging');
      if (_qsDragMoved) {
        qsBarSet(wasOpen ? dx > -width * 0.3 : dx > width * 0.3);
        setTimeout(function () { _qsDragMoved = false; }, 0);
      }
    }
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    // a swipe must not also count as a tap on a button
    bar.addEventListener('click', function (ev) { if (_qsDragMoved) { ev.stopPropagation(); ev.preventDefault(); } }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

// Contact us page
var _contactSending = false;
// v106: email + WhatsApp contact. Filled in by the deploy script.
var SUPPORT_EMAIL = 'occeanage@gmail.com';
var SUPPORT_WHATSAPP = '966579388745'; // international format, digits only (e.g. 9665XXXXXXXX)
function supportContactSet(v) { return v && v.indexOf('__') !== 0; }
// Player ID + version up front, so a reply can find the account quickly.
function supportContactIntro() {
  const uid = (window.oaAuth && window.oaAuth.uid) || '';
  return 'الاسم: ' + (STATE.username || '') + '\nID: ' + uid + '\nالإصدار: v' + GAME_VERSION + '\n\n';
}
function contactViaWhatsApp() {
  if (!supportContactSet(SUPPORT_WHATSAPP)) return;
  const num = String(SUPPORT_WHATSAPP).replace(/\D/g, '');
  window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(supportContactIntro()), '_blank');
}
function contactViaEmail() {
  if (!supportContactSet(SUPPORT_EMAIL)) return;
  window.location.href = 'mailto:' + SUPPORT_EMAIL +
    '?subject=' + encodeURIComponent('هامور المحيط - تواصل') +
    '&body=' + encodeURIComponent(supportContactIntro());
}
// v111 صفحة الدعم. External tip links aren't allowed inside a Google Play
// app (Play payments policy), so inside the Android app the button is hidden
// for now; on the website it opens the support page (v186: muazziz.com, was Buy Me a Coffee).
var SUPPORT_TIP_URL = 'https://www.muazziz.com/abdullahalhazmi';
function oaIsNativeApp() {
  try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) { return false; }
}
// v187: the تعزيز button now also shows inside the Android app (Abdullah's choice, aware of the
// Play payments policy risk). If Google ever objects, set SUPPORT_SHOW_IN_APP to false.
var SUPPORT_SHOW_IN_APP = true;
// Support page hidden until the owner enables it.
var SUPPORT_PAGE_ENABLED = false;
function openSupportPage() {
  if (!SUPPORT_PAGE_ENABLED) return;
  const show = SUPPORT_SHOW_IN_APP || !oaIsNativeApp();
  const btn = document.getElementById('spSupportBtn'), foot = document.getElementById('spFootNote');
  if (btn) btn.style.display = show ? 'flex' : 'none';
  if (foot) foot.style.display = show ? 'block' : 'none';
  showScreen('supportScreen');
}
function openSupportLink() {
  // opens in the phone's browser; if the app can't open a new window, go there directly
  // (the app hands outside websites to the phone's browser)
  const w = window.open(SUPPORT_TIP_URL, '_blank', 'noopener');
  if (!w && oaIsNativeApp()) window.location.href = SUPPORT_TIP_URL;
}
function openContactUs() {
  const wa = supportContactSet(SUPPORT_WHATSAPP), em = supportContactSet(SUPPORT_EMAIL);
  const ways = document.getElementById('contactWays');
  if (ways) ways.style.display = (wa || em) ? 'block' : 'none';
  const waBtn = document.getElementById('cuWaBtn'), emBtn = document.getElementById('cuEmBtn');
  if (waBtn) waBtn.style.display = wa ? 'flex' : 'none';
  if (emBtn) emBtn.style.display = em ? 'flex' : 'none';
  showScreen('contactScreen');
}
function sendContactMessage() {
  if (_contactSending) return;
  var box = document.getElementById('contactMsgBox');
  var text = (box.value || '').trim();
  if (!text) { showSbcMessage('اكتب رسالتك أولاً'); return; }
  _contactSending = true;
  showFullLoadingOverlay();
  oaCallFunction('sendSupportMessage', 'europe-west1', { text: text, version: GAME_VERSION })
    .then(function () {
      box.value = '';
      document.getElementById('contactMsgCount').textContent = '0 / 1000';
      showSbcMessage('تم إرسال رسالتك، شكراً لك');
    })
    .catch(function (err) {
      var raw = (err && err.message) || '';
      showSbcMessage(raw.indexOf('resource-exhausted') !== -1 || raw.indexOf('انتظر') !== -1
        ? 'انتظر دقيقة قبل إرسال رسالة أخرى' : 'تعذر إرسال الرسالة، حاول مرة أخرى');
    })
    .finally(function () { _contactSending = false; hideFullLoadingOverlay(); });
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('visible'));
  document.getElementById(id).classList.add('visible');
  if (id === 'accountSettingsScreen' && typeof acsRefreshMeta === 'function') acsRefreshMeta();
}

// ── Profile screen footer: game version + account ID (with a copy button) ──
var GAME_VERSION = 213; // bump this number with every new game file
var ACS_COPY_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="11" height="11" rx="2" stroke="#9a6a10" stroke-width="1.8"/><path d="M5 15V6a2 2 0 0 1 2-2h9" stroke="#9a6a10" stroke-width="1.8" stroke-linecap="round"/></svg>';
var ACS_DONE_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#1f8a4c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function acsRefreshMeta() {
  const uid = (window.oaAuth && (window.oaAuth.playerNumber || window.oaAuth.uid)) || '';
  const u = document.getElementById('acsUidText'); if (u) u.textContent = uid || '—';
  const v = document.getElementById('acsVersionText'); if (v) v.textContent = 'v' + GAME_VERSION;
  const c = document.getElementById('acsUidCopy'); if (c && !c.classList.contains('done')) c.innerHTML = ACS_COPY_ICON;
}
async function copyAccountId() {
  const uid = window.oaAuth && (window.oaAuth.playerNumber || window.oaAuth.uid);
  if (!uid) return;
  let ok = false;
  try { await navigator.clipboard.writeText(uid); ok = true; } catch (e) {}
  if (!ok) {
    try {
      const ta = document.createElement('textarea');
      ta.value = uid; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      ok = document.execCommand('copy');
      ta.remove();
    } catch (e) {}
  }
  const c = document.getElementById('acsUidCopy');
  if (c && ok) {
    c.classList.add('done'); c.innerHTML = ACS_DONE_ICON;
    setTimeout(() => { c.classList.remove('done'); c.innerHTML = ACS_COPY_ICON; }, 1500);
  }
}

// ══ INIT ══════════════════════════════════════════════════
renderBoats();
updateCoinHud();
updateHudSlots();
updateHudProfilePic();
initPriceEngine();
refreshBgDisplay();
refreshSignDisplay();
(() => {
  const divider = document.getElementById('tribeGoldDivider');
  if (divider) divider.src = GOLD_DIVIDER_IMG;
  const rankDivider = document.getElementById('tribeRankViewGoldDivider');
  if (rankDivider) rankDivider.src = GOLD_DIVIDER_IMG;
  const rankHomeTab = document.getElementById('tribeRankViewTab_home');
  if (rankHomeTab) {
    rankHomeTab.style.background = `url('${TRIBE_RANK_HOME_BTN_IMG}') center/100% 100% no-repeat`;
    rankHomeTab.textContent = '';
  }
  const rankMembersTab = document.getElementById('tribeRankViewTab_members');
  if (rankMembersTab) {
    rankMembersTab.style.background = `url('${TRIBE_RANK_MEMBERS_BTN_IMG}') center/100% 100% no-repeat`;
    rankMembersTab.textContent = '';
  }
})();

// Bot-initiated incoming raids removed — bots no longer exist in the game,
// so there's nothing to simulate an incoming steal from. (Previously: every
// 30s, a 20% chance a random BOT_PLAYERS entry would "steal" from one of the
// player's fishing ships.)

// (Removed: the random "owner noticed the theft" check. A theft is now only
// stopped when the victim taps the thief's ship and presses اوقف.)
// ── Real steal defense ─────────────────────────────────────────────────────
// VICTIM side: every 10s ask the server who (if anyone) is stealing from us,
// draw each thief's ship next to the ship being robbed, and let the player
// tap it and press اوقف to stop the theft (stopSteal Cloud Function).
let _incomingPollBusy = false;
async function pollIncomingSteals() {
  if (_incomingPollBusy || document.hidden) return;
  if (!STATE._serverLoaded || !window.oaAuth || !window.oaAuth.uid) return;
  _incomingPollBusy = true; _lastIncomingPoll = Date.now();
  try {
    const res = await oaCallFunction('getIncomingSteals', 'europe-west1', {});
    applyIncomingSteals((res && res.steals) || []);
  } catch (err) {
    console.error('getIncomingSteals failed:', err);
  } finally {
    _incomingPollBusy = false;
  }
}

function clearRealIncomingSteal(boat) {
  const st = boat._incomingSteal;
  if (st && st.interval) clearInterval(st.interval);
  boat._incomingSteal = null;
  const wrapper = document.getElementById('incomingStealWrapper_' + boat.id);
  if (wrapper) wrapper.remove();
}

function startRealIncomingSteal(boat, s) {
  const st = {
    real: true,
    thiefUid: s.thiefUid,
    botId: s.thiefUid,
    botName: s.thiefName,
    elapsedMs: s.elapsedMs || 0,
    naturalMs: STEAL_MIN_GATE_MS, // same 4-minute pace as the thief's own bar
    max: s.maxStealable || 1,
    interval: null
  };
  boat._incomingSteal = st;
  if (!STATE._visiting) renderIncomingStealOverlay(boat);
  // Smooth local ticking between polls; the poll re-syncs the real elapsed time.
  st.interval = setInterval(() => {
    st.elapsedMs += 1000;
    updateIncomingStealBar(boat);
  }, 1000);
}

function applyIncomingSteals(list) {
  const byBoat = {};
  list.forEach(s => { (byBoat[String(s.targetBoatId)] = byBoat[String(s.targetBoatId)] || []).push(s); });
  STATE.boats.forEach(boat => {
    const st = boat._incomingSteal;
    if (st && !st.real) return; // leave old local (bot) simulations alone
    const arr = (byBoat[String(boat.id)] || []).sort((a, b) => b.elapsedMs - a.elapsedMs);
    const s = arr[0];
    if (!s) {
      if (st) {
        clearRealIncomingSteal(boat);
        // The thief finished (we didn't stop it) — pull the result now
        // instead of waiting for the next periodic sync.
        if (typeof window.oaSyncBoats === 'function') setTimeout(() => window.oaSyncBoats(), 1500);
      }
      return;
    }
    if (st && st.thiefUid === s.thiefUid) {
      st.elapsedMs = s.elapsedMs;
      st.max = s.maxStealable || st.max;
      updateIncomingStealBar(boat);
      return;
    }
    if (st) clearRealIncomingSteal(boat);
    startRealIncomingSteal(boat, s);
  });
}

async function stopIncomingStealReal(boat) {
  const st = boat._incomingSteal;
  if (!st || !st.real) return;
  document.getElementById('shipBuyConfirmOverlay').style.display = 'none';
  showFullLoadingOverlay();
  try {
    await oaCallFunction('stopSteal', 'europe-west1', { thiefUid: st.thiefUid });
    hideFullLoadingOverlay();
    clearRealIncomingSteal(boat);
    document.getElementById('dockMsg').innerHTML = 'تم إيقاف السرقة';
    document.getElementById('dockToast').classList.add('visible');
  } catch (err) {
    hideFullLoadingOverlay();
    console.error('stopSteal failed:', err);
    // Most likely the theft already finished or was already stopped — resync.
    pollIncomingSteals();
    showSbcMessage('انتهت السرقة بالفعل');
  }
}

// THIEF side: every 8s check that our raid still exists on the server. If the
// victim stopped it, the record is gone — take our ship home with nothing.
let _myStealPollBusy = false;
async function pollMyStealStatus() {
  if (_myStealPollBusy || document.hidden) return;
  if (!window.oaAuth || !window.oaAuth.idToken || !window.oaAuth.uid) return;
  return; // steal status now comes from the server snapshot (online-start.js)
  _myStealPollBusy = true;
  const t0 = Date.now();
  try {
    const url = 'https://firestore.googleapis.com/v1/projects/' + firebaseConfig.projectId +
      '/databases/(default)/documents/users/' + window.oaAuth.uid + '?mask.fieldPaths=activeSteal&mask.fieldPaths=stealEnd';
    const res = await fetch(url, { headers: { 'Authorization': 'Bearer ' + window.oaAuth.idToken } });
    if (!res.ok) return;
    const doc = await res.json();
    const hasActive = !!(doc.fields && doc.fields.activeSteal);
    if (hasActive) return;
    // v203: the server also ends a steal when an attack sends the target ship back to the dock
    const se = doc.fields && doc.fields.stealEnd && doc.fields.stealEnd.mapValue && doc.fields.stealEnd.mapValue.fields;
    const seReason = se && se.reason && se.reason.stringValue;
    const seAt = se && se.at ? Number(se.at.integerValue || se.at.doubleValue || 0) : null;
    STATE.boats.forEach(b => {
      if (!b._stealing || !b._stealReal || b._finishing) return;
      if (!b._stealStartTs || b._stealStartTs > t0 - 2000) return; // too fresh to judge
      b._finishing = true;
      if (b._stealInterval) { clearInterval(b._stealInterval); b._stealInterval = null; }
      applyStealResultAndCleanup(b, 0, null);
      const docked = seReason === 'targetDocked' && seAt && seAt >= b._stealStartTs - 60000;
      showSbcMessage(docked ? 'عادت السفينة المستهدفة إلى الميناء بعد هجوم، لم تحصل على شيء!' : 'أوقف صاحب السفينة السرقة، لم تحصل على شيء!');
    });
  } catch (err) {
    console.error('pollMyStealStatus failed:', err);
  } finally {
    _myStealPollBusy = false;
  }
}

// v198: the steal check runs only when needed: once a few seconds after the
// game opens (a theft may have started while we were away), right after the
// boat sync sees a new stealAlertAt, and every 15 s while a theft is on
// screen or an alert came in during the last 2 minutes.
let _stealAlertNoticedAt = 0;
window.oaOnStealAlert = function () {
  _stealAlertNoticedAt = Date.now();
  pollIncomingSteals();
};
function incomingStealShown() {
  return !!(STATE.boats && STATE.boats.some(b => b._incomingSteal && b._incomingSteal.real));
}
// Keep checking while the game is open. Previously this stopped after the
// first check, so a victim only saw a later theft after reopening the game.
let _lastIncomingPoll = 0;
// Live pings wake this instantly; with a live connection the fallback check runs every 45s.
setInterval(() => { if (!window.HAMOUR_LIVE || Date.now() - _lastIncomingPoll > 45000) pollIncomingSteals(); }, 10000);
let _stealFirstCheckDone = false;
setInterval(() => {
  if (_stealFirstCheckDone || !STATE._serverLoaded) return;
  _stealFirstCheckDone = true;
  pollIncomingSteals();
}, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && STATE._serverLoaded) pollIncomingSteals(); });
setInterval(pollMyStealStatus, 8000);

// Backgrounds (and war backgrounds) last 3 days. refreshBgDisplay only ran on
// events, so a background could stay on screen past its expiry while the game
// sat open. This checks every 30s and returns to the default background.
setInterval(() => {
  if (typeof STATE === 'undefined') return;
  const now = Date.now();
  let changed = false;
  if (!STATE._visiting) {
    if (STATE._ownWarBgExpiry && now >= STATE._ownWarBgExpiry) {
      STATE._ownWarBgType = null; STATE._ownWarBgExpiry = null; changed = true;
    }
    if (STATE.activeBg && STATE.activeBg !== 'day' && STATE.activeBgExpiry && now >= STATE.activeBgExpiry) {
      changed = true; // refreshBgDisplay resets it to the default and syncs
    }
  } else if (STATE._visitingIsReal) {
    if (STATE._visitWarBgExpiry && now >= STATE._visitWarBgExpiry) {
      STATE._visitWarBgType = null; STATE._visitWarBgExpiry = null; changed = true;
    }
    if (STATE._visitActiveBg && STATE._visitActiveBg !== 'day' && STATE._visitActiveBgExpiry && now >= STATE._visitActiveBgExpiry) {
      STATE._visitActiveBg = 'day'; STATE._visitActiveBgExpiry = null; changed = true;
    }
  }
  if (changed && typeof refreshBgDisplay === 'function') refreshBgDisplay();
}, 30000);
setInterval(() => {
  document.querySelectorAll('.fishing-net').forEach(el => {
    // Safety net: whatever path (re-render, resume, visit) put a net on a ship
    // that is already full, take it off instead of animating it.
    const boatId = el.id.replace('net_', '');
    const b = STATE.boats.find(x => String(x.id) === boatId) ||
              (STATE._visitBoats && STATE._visitBoats.find(x => String(x.id) === boatId));
    if (b && isBoatTripFull(b)) { el.remove(); return; }
    el.src = (el.getAttribute('src') === NET_FRAME_1) ? NET_FRAME_2 : NET_FRAME_1;
  });
}, 900);

// Standalone heartbeat: renderBoats() only fires on discrete actions (buy,
// sell, dock, screen changes) — the per-boat fishing tick just updates the
// fish-bar DOM directly and never calls it. So a player sitting idle after
// being attacked had NO trigger at all to pull the server's damage/war-bg
// state; oaSyncBoats()'s read-merge-write (see comment on that function)
// only ever ran if some other action happened to fire renderBoats() first.
// This guarantees the pull happens on its own schedule either way.
// v192: paused while the game is hidden (other app, screen off) and synced
// once the moment it comes back; every 6 s while the player is using the
// game, every 18 s after a minute without a touch.
let _oaLastTouch = Date.now();
['pointerdown', 'touchstart', 'keydown'].forEach(ev =>
  document.addEventListener(ev, () => { _oaLastTouch = Date.now(); }, { capture: true, passive: true }));
const OA_SYNC_ACTIVE_MS = 6000, OA_SYNC_IDLE_MS = 18000, OA_IDLE_AFTER_MS = 60000;
setInterval(() => {
  if (document.hidden) return;
  if (STATE._visiting) return; // don't disturb the visit view mid-look
  if (typeof window.oaSyncBoats !== 'function') return;
  const idle = Date.now() - _oaLastTouch > OA_IDLE_AFTER_MS;
  if (Date.now() - (window._oaLastBoatSyncAt || 0) < (idle ? OA_SYNC_IDLE_MS : OA_SYNC_ACTIVE_MS)) return;
  window.oaSyncBoats();
}, 2000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  _oaLastTouch = Date.now();
  if (!STATE._visiting && typeof window.oaSyncBoats === 'function') window.oaSyncBoats();
});

// TEMP TESTING: auto-satisfy tribe-ship-upgrade requirements through lvl3
// (tribe membership + tribe level 2, 5000+ donation points, 1500+ gems —
// enough to survive BOTH sequential upgrades, since lvl1->2 alone already
// spends 500 — and 8,000,000+ coins) so upgrades can be tested immediately
// without grinding for them. Remove this block (or set
// TRIBE_UPGRADE_TEST_MODE to false) to go back to normal.
const TRIBE_UPGRADE_TEST_MODE = false;
if (TRIBE_UPGRADE_TEST_MODE) {
  if (!window._tribeData) {
    window._tribeData = {
      name: 'قبيلة الاختبار',
      logo: '⚓',
      sheikh: 'أنت',
      statement: '',
      level: 1,
      rank: 1,
      membersCount: 1,
      membersMax: getTribeMemberCap(1),
      donation: 0,
      donationGoal: 10000,
      members: [{ name: 'أنت', donations: 0, isSheikh: true }],
      messages: []
    };
  }
  window._tribeData.level = Math.max(window._tribeData.level || 1, 2);
  if (window._tribeData.members && window._tribeData.members[0]) {
    window._tribeData.members[0].donations = Math.max(window._tribeData.members[0].donations || 0, 5000);
  }
  STATE.gems = STATE.gems || { topaz: 0, ruby: 0, emerald: 0 };
  STATE.gems.topaz = Math.max(STATE.gems.topaz || 0, 1500);
  STATE.gems.emerald = Math.max(STATE.gems.emerald || 0, 1500);
  STATE.gems.ruby = Math.max(STATE.gems.ruby || 0, 1500);
  STATE.coins = Math.max(STATE.coins, 8000000);
  updateCoinHud();
}





;

/* v115–v117 — Main ocean screen layout.
   The ocean artwork has a fixed shape (1054x1536) drawn from the top, so on a
   taller screen (the Android app: no address bar) it ended above the bottom
   icons. v117: top bar + artwork + a slim wood/gold bottom panel (the top
   bar's own frame, flipped) form one block; when the screen is taller than
   that block it is centred and the space above/below is grey, not black.
   On screens shorter than the block (Chrome) the panel sits at the bottom
   over the last bit of the artwork, as the icons always did.
   Settings: OA_BOTTOM_PANEL=false goes back to the v115 look; GAP_COLOR. */
(function () {
  var OA_BOTTOM_PANEL = true;
  var GAP_COLOR = '#3b2414';
  var IMG_RATIO = 1536 / 1054, TOP_BAR = 100, BOTTOM_GAP = 36, PANEL_H = 84, HUD_H = 60;
  try { document.documentElement.style.background = GAP_COLOR; document.body && (document.body.style.background = GAP_COLOR); } catch (e) {}
  function insetPx(name) {
    var n = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
    return isNaN(n) ? 0 : n;
  }
  var panel = null;
  function makePanel() {
    if (panel) return panel;
    var hud = document.getElementById('bottomHud'), top = document.getElementById('topHud');
    if (!hud || !top) return null;
    panel = document.createElement('div');
    panel.id = 'oaBottomPanel';
    panel.style.cssText = 'position:fixed;left:0;right:0;z-index:99;display:none;overflow:hidden;background:#1c1008;height:' + PANEL_H + 'px;';
    var art = document.createElement('div');   // the top bar's own frame, flipped so the gold edge faces the ocean
    art.style.cssText = 'position:absolute;inset:0;transform:scaleY(-1);pointer-events:none;' +
      'background-image:' + getComputedStyle(top).backgroundImage + ';background-repeat:no-repeat;background-position:center;background-size:100% 100%;';
    panel.appendChild(art);
    document.body.appendChild(panel);
    panel.appendChild(hud);                     // the icons keep all their buttons/handlers
    hud.style.background = 'transparent';
    hud.style.zIndex = '1';
    hud.style.bottom = Math.round((PANEL_H - HUD_H) / 2) + 'px';
    return panel;
  }
  function fitMainScreen() {
    var m = document.getElementById('mainScreen');
    if (!m) return;
    if (document.body) document.body.style.background = GAP_COLOR;
    var app = !!(window.oaIsNativeApp && window.oaIsNativeApp());
    var top = (app ? insetPx('--safe-area-inset-top') : 0) + (window.oaTopExtra || 0);
    var bot = app ? insetPx('--safe-area-inset-bottom') : 0;
    var H = window.innerHeight, avail = H - top - bot;
    var artH = window.innerWidth * IMG_RATIO;
    var want = Math.round(TOP_BAR + artH + BOTTOM_GAP);

    if (!OA_BOTTOM_PANEL || !makePanel()) {        // v115 look
      var h0 = Math.min(avail, want);
      if (!app && h0 >= H) { m.style.top = ''; m.style.height = ''; }
      else { m.style.top = top + 'px'; m.style.height = h0 + 'px'; }
      window.oaTkBase = 108; return;
    }
    var block = TOP_BAR + artH + PANEL_H;          // top bar + ocean + panel
    var blockTop = Math.round(top + Math.max(0, (avail - block) / 2));
    var h = Math.min(want, top + avail - blockTop);
    if (!app && blockTop === 0 && h >= H) { m.style.top = ''; m.style.height = ''; h = H; }
    else { m.style.top = blockTop + 'px'; m.style.height = h + 'px'; }
    var panelTop = Math.round(Math.min(blockTop + TOP_BAR + artH, top + avail - PANEL_H));
    panel.style.top = panelTop + 'px';
    // compass/scroll + chat bar sit just above the panel (measured from the main screen's bottom)
    var base = Math.round(blockTop + h - panelTop + 3);
    window.oaTkBase = base;
    var tk = document.getElementById('spTicker'); if (tk) tk.style.bottom = base + 'px';
    if (typeof spTickerApply === 'function') { try { spTickerApply(); } catch (e) {} }
    panel.style.display = m.classList.contains('visible') ? 'block' : 'none';
  }
  // ── v120: lay the ship layer, tap areas and sign post exactly over the ocean picture ──
  var ART_HOTSPOTS = {                 // % of the picture: left, top, width, height
    warehouseHotspot: [2, 34.8, 18, 27.2],
    marketHotspot:    [54, 0, 38, 27.3]
  };
  function artRect() {
    var m = document.getElementById('mainScreen');
    var layers = document.getElementById('bgLayers'), img = document.getElementById('bgImg');
    var iw = 1054, ih = 1536;
    if (img && img.style.display !== 'none' && img.naturalWidth) { iw = img.naturalWidth; ih = img.naturalHeight; }
    var W = m.clientWidth, Hc = Math.max(1, m.clientHeight - TOP_BAR);
    var k = Math.min(W / iw, Hc / ih);            // object-fit: contain, anchored top-centre
    var rw = iw * k, rh = ih * k;
    return { left: (W - rw) / 2, top: TOP_BAR, width: rw, height: rh };
  }
  function place(el, r) {
    el.style.position = 'absolute';
    el.style.left = r.left + 'px'; el.style.top = r.top + 'px';
    el.style.width = r.width + 'px'; el.style.height = r.height + 'px';
  }
  function layoutArt() {
    var m = document.getElementById('mainScreen');
    if (!m || !m.clientWidth) return;
    var r = artRect();
    var bc = document.getElementById('boatsContainer');
    if (bc) { place(bc, r); bc.style.pointerEvents = 'none'; }
    var sg = document.getElementById('missileSignHotspot');
    if (sg) place(sg, r);
    Object.keys(ART_HOTSPOTS).forEach(function (id) {
      var el = document.getElementById(id), a = ART_HOTSPOTS[id];
      if (!el) return;
      place(el, { left: r.left + r.width * a[0] / 100, top: r.top + r.height * a[1] / 100,
                  width: r.width * a[2] / 100, height: r.height * a[3] / 100 });
    });
  }
  window.oaLayoutArt = layoutArt;
  window.oaArtRect = artRect;
  var _fit = fitMainScreen;
  fitMainScreen = function () { _fit(); layoutArt(); };
  if (typeof window.showBgVisual === 'function') {
    var _sbv = window.showBgVisual;
    window.showBgVisual = function () { var r = _sbv.apply(this, arguments); layoutArt(); return r; };
  }
  (function () {
    var img = document.getElementById('bgImg');
    if (img) img.addEventListener('load', layoutArt);
  })();
  window.oaFitMainScreen = fitMainScreen;
  function watch() {
    fitMainScreen();
    var m = document.getElementById('mainScreen');
    if (m && window.MutationObserver) new MutationObserver(function () {
      if (panel) panel.style.display = m.classList.contains('visible') ? 'block' : 'none';
    }).observe(m, { attributes: true, attributeFilter: ['class', 'style'] });
  }
  window.addEventListener('resize', fitMainScreen);
  document.addEventListener('visibilitychange', fitMainScreen);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();
  // the app injects the system-bar sizes a moment after load — re-check a few times
  var n = 0, t = setInterval(function () { fitMainScreen(); if (++n >= 10) clearInterval(t); }, 500);
})();

;

/* v123 — Ship spots per background, set by Abdullah with the placement tool
   (v121/v122) and built in here; the tool is removed. Spots are % of the
   ocean picture (top-left corner of each ship's zone), slot 1 = biggest ship.
   A background/mode not listed uses the classic LAKE_SPOTS / DOCK_SPOTS.
   v141: every spot is now the CENTRE of the ship (was the top-left corner), so
   any ship grows evenly around it and swapping ships keeps the same place.
   v137: spots saved on the server (config/shipSpots via getShipSpots) override
   these built-in SPOTS; anything not saved on the server uses SPOTS. */
(function () {
  // v142: Abdullah's final centre spots (from the server, 2026-09-29). china not placed yet.
  var SPOTS = {
    day: { lake: [{ left: 74.7, top: 41.8 }, { left: 71.2, top: 52.9 }, { left: 75.2, top: 64.4 }], dock: [{ left: 45, top: 64.1 }, { left: 54.4, top: 72.1 }, { left: 64.6, top: 79.5 }] },
    roman: { lake: [{ left: 75.2, top: 36 }, { left: 67.9, top: 46.9 }, { left: 76.2, top: 57.6 }], dock: [{ left: 45.7, top: 60.7 }, { left: 55.4, top: 67.9 }, { left: 68.1, top: 76.2 }] },
    parisNight2: { lake: [{ left: 72.8, top: 42.4 }, { left: 67.5, top: 53.1 }, { left: 74.6, top: 64.8 }], dock: [{ left: 42, top: 63.3 }, { left: 54.7, top: 70.7 }, { left: 66.4, top: 79.4 }] },
    egyptAncient: { lake: [{ left: 69.8, top: 41.2 }, { left: 66.2, top: 51.8 }, { left: 73.6, top: 61.3 }], dock: [{ left: 40.8, top: 61 }, { left: 51.6, top: 68.6 }, { left: 66.3, top: 75.5 }] },
    ksa: { lake: [{ left: 70.2, top: 39.2 }, { left: 67.4, top: 48 }, { left: 75.1, top: 59.2 }], dock: [{ left: 41.7, top: 62.1 }, { left: 54.7, top: 70.1 }, { left: 69.5, top: 78 }] },
    china: { lake: [{ left: 76, top: 41.1 }, { left: 74.8, top: 51.8 }, { left: 77.2, top: 63.9 }], dock: [{ left: 49, top: 64 }, { left: 59.6, top: 70.9 }, { left: 70.7, top: 78.9 }] },
    snowLake: { lake: [{ left: 75.7, top: 40.1 }, { left: 71.3, top: 51.6 }, { left: 76.2, top: 64 }], dock: [{ left: 41.3, top: 64.1 }, { left: 52.8, top: 72.1 }, { left: 65, top: 79.7 }] },
    nightLake: { lake: [{ left: 70.7, top: 39.8 }, { left: 68.1, top: 50.5 }, { left: 75.3, top: 60.7 }], dock: [{ left: 41.2, top: 63.6 }, { left: 53.7, top: 71.7 }, { left: 66.1, top: 80.6 }] },
    war: { lake: [{ left: 75.2, top: 36 }, { left: 67.9, top: 46.9 }, { left: 76.2, top: 57.6 }], dock: [{ left: 45.7, top: 59.9 }, { left: 55.5, top: 67.6 }, { left: 66.6, top: 75.3 }] },
    warMissile: { lake: [{ left: 71.8, top: 40.6 }, { left: 67.4, top: 50.5 }, { left: 73.1, top: 59.9 }], dock: [{ left: 43.2, top: 59.6 }, { left: 55.4, top: 67.1 }, { left: 67.5, top: 73.7 }] }
  };
  // v137 — filled from getShipSpots; wins over SPOTS.
  // v142 — also remembered on the phone, so the next launch starts with the
  // right spots instead of jumping when the server answer arrives.
  var CACHE_KEY = 'oa_ship_spots_srv_v2';
  var SERVER = {};
  try { SERVER = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (e) { SERVER = {}; }
  function saveCache() { try { localStorage.setItem(CACHE_KEY, JSON.stringify(SERVER)); } catch (e) {} }
  var curKey = 'day';
  var DEF = {
    lake: LAKE_SPOTS.map(function (p) { return { left: parseFloat(p.left), top: parseFloat(p.top) }; }),
    dock: DOCK_SPOTS.map(function (p) { return { left: parseFloat(p.left), top: parseFloat(p.top) }; })
  };
  function bgKeyFor(src, layered) {
    if (layered || !src) return 'day';
    if (typeof BG_WAR !== 'undefined' && src === BG_WAR) return 'war';
    if (typeof BG_WAR_MISSILE !== 'undefined' && src === BG_WAR_MISSILE) return 'warMissile';
    for (var k in BG_DEFS) if (BG_DEFS[k] && BG_DEFS[k].src === src) return k;
    return 'day';
  }
  function validList(c) {
    return Array.isArray(c) && c.length === 3 && c.every(function (p) { return p && isFinite(p.left) && isFinite(p.top); });
  }
  function spotsFor(key, mode) {
    var sv = SERVER[key] && SERVER[key][mode];
    if (validList(sv)) return sv.map(function (p) { return { left: +p.left, top: +p.top }; });
    var c = SPOTS[key] && SPOTS[key][mode];
    return [0, 1, 2].map(function (i) { return (c && c[i]) ? { left: c[i].left, top: c[i].top } : { left: DEF[mode][i].left, top: DEF[mode][i].top }; });
  }
  function sourceOf(key, mode) {
    if (validList(SERVER[key] && SERVER[key][mode])) return 'server';
    return (SPOTS[key] && SPOTS[key][mode]) ? 'builtin' : 'classic';
  }
  function rerender() {
    var m = document.getElementById('mainScreen');
    if (!m || !m.classList.contains('visible')) return;
    try {
      if (STATE._visiting) { if (typeof renderVisitBoats === 'function') renderVisitBoats(); }
      else if (typeof renderBoats === 'function') renderBoats();
    } catch (e) { console.error(e); }
  }
  // Moves the live spot objects (the same objects visited ships point at), so every
  // ship on screen follows the background that is showing.
  function applyFor(key) {
    curKey = key;
    var changed = false;
    [['lake', LAKE_SPOTS], ['dock', DOCK_SPOTS]].forEach(function (pair) {
      var list = spotsFor(key, pair[0]);
      pair[1].forEach(function (obj, i) {
        var L = list[i].left + '%', T = list[i].top + '%';
        if (obj.left !== L || obj.top !== T) { obj.left = L; obj.top = T; changed = true; }
      });
    });
    if (changed) rerender();
  }
  window.oaApplyShipSpots = applyFor;
  var _sbv = window.showBgVisual;
  window.showBgVisual = function (src, layered) {
    var r = _sbv.apply(this, arguments);
    applyFor(bgKeyFor(src, layered));
    return r;
  };
  // Load the server-saved spots once signed in (retries quietly until it works).
  var tries = 0;
  function loadServer() {
    if (!(window.oaAuth && window.oaAuth.idToken) || typeof oaCallFunction !== 'function') {
      if (++tries < 120) setTimeout(loadServer, 2000);
      return;
    }
    oaCallFunction('getShipSpots', 'europe-west1', {}).then(function (res) {
      SERVER = (res && res.spots && typeof res.spots === 'object') ? res.spots : {};
      saveCache();
      applyFor(curKey);
    }).catch(function (e) {
      console.warn('getShipSpots failed', e);
      if (++tries < 120) setTimeout(loadServer, 5000);
    });
  }
  // Imported placement data is authoritative for presentation; the retired
  // placement service is deliberately not polled in the isolated document.
  window.oaShipSpots = {
    spotsFor: spotsFor,
    sourceOf: sourceOf,
    apply: applyFor,
    current: function () { return curKey; },
    setServer: function (key, mode, list) {
      if (list) { SERVER[key] = SERVER[key] || {}; SERVER[key][mode] = list; }
      else if (SERVER[key]) delete SERVER[key][mode];
      saveCache();
    }
  };
  try { localStorage.removeItem('oa_ship_spots_v1'); } catch (e) {}
})();
