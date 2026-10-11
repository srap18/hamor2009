// Compatibility layer: no original authentication or remote service is loaded.
window.fetch = async () => { throw new Error('الخدمات الخارجية معطلة في النسخة المحلية'); };
window.open = () => null;
window.oaAuth = { uid: 'local-player', idToken: null };
window.oaFirebaseReady = Promise.resolve();
window.__oaAssetsReady = Promise.resolve();
window.__oaAssetFrac = 1;
window.oaIsNativeApp = () => false;
window.oaSplashAssetProgress = () => {};
window.oaFetchFishInventory = async () => false;
window.oaFetchLeaderboard = async () => [];
window.oaFetchTribeLeaderboard = async () => [];
window.oaFetchProfilePics = async () => ({});
window.oaFetchFriends = async () => [];
window.oaFetchFriendRequests = async () => [];
window.oaFetchTribeInvites = async () => [];
window.oaFetchTribeChatMessages = async () => [];
window.oaFetchGlobalChat = async () => [];
window.oaSyncBoats = async () => { if (window.saveOriginalProgress) window.saveOriginalProgress(); };
['oaSyncRealEconomy', 'oaSyncBg', 'oaSyncProfilePic', 'oaSyncDisplayName', 'oaSyncTribeMemberProfile', 'oaEnsureUserDoc'].forEach(name => { window[name] = async () => {}; });
window.oaFetchPlayerIsland = async () => null;
window.oaDockTruth = async () => null;
window.oaApplyServerFishInv = () => {};
window.oaCallFunction = async function (name, region, p = {}) {
  // Save after the original screen applies the returned inventory/currency.
  setTimeout(() => window.saveOriginalProgress?.(), 0);
  const boat = STATE.boats.find(b => String(b.id) === String(p.boatId));
  if (name === 'startTrip' || name === 'startTribeShipTrip') return { ok: false };
  if (name === 'finishTrip') {
    if (!boat) throw new Error('السفينة غير موجودة');
    const type = boat._tripFishType || 'sardines';
    const qty = boat._offlineDockQty ?? boat.fishCount ?? 0;
    delete boat._offlineDockQty;
    return { caught: qty, baseCaught: qty, fishType: type, newQty: STATE[type] || qty, freshness: 100 };
  }
  if (name === 'sellFish') {
    const breakdown = (p.items || []).map(item => {
      const qty = Math.min(STATE[item.key] || 0, item.qty);
      const price = (STATE[item.key + 'Price'] || 0) * ((item.freshness ?? 100) / 100);
      return { key: item.key, qty, newQty: (STATE[item.key] || 0) - qty, earned: Math.round(qty * price), price, freshness: item.freshness, pricePct: 100 };
    });
    return { breakdown, totalEarned: breakdown.reduce((n, b) => n + b.earned, 0) };
  }
  if (name === 'buyBoat') {
    const def = BOAT_TYPES[p.boatType];
    if (!def) throw new Error('السفينة غير موجودة');
    if (STATE.boats.length >= 3) throw new Error('fleet full');
    const balancePurchase = p.currency === 'balance';
    const cost = balancePurchase ? SHIP_BALANCE_PRICES[p.boatType] : def.cost;
    const available = balancePurchase ? STATE.balance : STATE.coins;
    if (!Number.isFinite(cost) || available < cost) throw new Error('Insufficient');
    return { ...(balancePurchase ? { newBalance: Math.round((available - cost) * 100) / 100 } : { newCoins: available - cost }), boat: { type: p.boatType, id: Date.now(), fishing: false, fishCount: 0, interval: null, upgradeLevel: 1 } };
  }
  if (name === 'sellBoat') {
    if (!boat) throw new Error('السفينة غير موجودة');
    return { newCoins: STATE.coins + Math.floor(BOAT_TYPES[boat.type].cost / 2) };
  }
  if (name === 'useBackground') {
    if (!(STATE.bgInventory[p.bgId] > 0)) throw new Error('لا تملك هذه الخلفية');
    return { activeBg: p.bgId, newQty: STATE.bgInventory[p.bgId] - 1, activeBgExpiryMs: Date.now() + WAR_BG_DURATION_MS, warCleared: true };
  }
  if (name === 'resetBackground') return { activeBg: 'day' };
  if (name === 'getIncomingSteals' || name === 'getNotifications') return { steals: [], notifications: [] };
  if (name === 'returnRentedShips') return { boats: STATE.boats };
  if (name === 'fixShipIds') return { boats: STATE.boats };
  if (name === 'claimDailyReward') {
    const st = dlrStatus();
    if (st.claimedToday) throw new Error('already claimed');
    const day = st.todayDay;
    return { day, lastDate: dlrTodayStr(), cycle: (STATE.dailyLogin?.cycle || 1) + (day === 1 && STATE.dailyLogin?.count === 30 ? 1 : 0), newBalance: (STATE.balance || 0) + (DLR_REWARDS[day] || []).filter(r => r.type === 'balance').reduce((n, r) => n + r.amount, 0) };
  }
  if (name === 'spendCoins' || name === 'purchaseItem') {
    const defs = { crew: getCrewDefs(), weapon: WEAPON_DEFS, toolbox: REPAIR_DEFS, bg: BG_DEFS }[p.itemType];
    const def = defs?.[p.itemKey];
    const qty = Number(p.qty ?? 1);
    if (!def || !Number.isInteger(qty) || qty < 1 || qty > 1000) throw new Error('اختيار غير صالح');
    const withBalance = name === 'purchaseItem';
    let cost;
    if (withBalance && p.itemType === 'crew') {
      cost = qty === 3 ? Number(def.balancePrice3) : qty === 1 ? Number(def.balancePrice1) : NaN;
    } else {
      cost = Number(withBalance ? def.balancePrice : def.balanceOnly ? NaN : def.price) * qty;
    }
    const available = Number(withBalance ? STATE.balance : STATE.coins) || 0;
    if (!Number.isFinite(cost) || cost <= 0 || available < cost) throw new Error('Insufficient');
    return { qty, ...(withBalance ? { newBalance: Math.round((available - cost) * 100) / 100 } : { newCoins: available - cost }) };
  }
  // Never simulate success for former online services or payments.
  throw new Error('هذه العملية تحتاج تفعيل خدمة اللعبة الجديدة؛ لا يوجد اتصال بخادم اللعبة القديم');
};
