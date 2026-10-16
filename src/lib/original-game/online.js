// Opaque sandbox: no credentials, storage, network, or former service access.
window.fetch = async () => { throw new Error('الخدمات القديمة معطلة'); };
window.open = () => null;
window.oaAuth = { uid: 'connected-player', idToken: 'parent-managed' };
window.oaFirebaseReady = Promise.resolve();
window.__oaAssetsReady = Promise.resolve();
window.__oaAssetFrac = 1;
window.oaIsNativeApp = () => false;
window.oaSplashAssetProgress = () => {};
const pendingOnline = new Map();
let requestSequence = 0;
let queuedSnapshot = null;
let snapshotTimer;
function reconcileOnlineSnapshot() {
  if (!queuedSnapshot) return;
  clearTimeout(snapshotTimer);
  const saved = queuedSnapshot;
  queuedSnapshot = null;
  window.applyOnlineState?.(saved.state, saved.action);
}
window.onlineRequest = (action, payload = {}) => new Promise((resolve, reject) => {
  reconcileOnlineSnapshot();
  const id = String(++requestSequence);
  const timer = setTimeout(() => { pendingOnline.delete(id); reject(new Error('انتهت مهلة الاتصال')); }, 30000);
  pendingOnline.set(id, { resolve, reject, timer });
  parent.postMessage({ type: 'hamour:request', id, action, payload }, '*');
});
// Store payments wait for the player's Google Play sheet (up to 10 minutes).
window.onlineStoreRequest = (action, payload = {}) => new Promise((resolve, reject) => {
  const id = String(++requestSequence);
  const timer = setTimeout(() => { pendingOnline.delete(id); reject(new Error('انتهت مهلة الاتصال')); }, 600000);
  pendingOnline.set(id, { resolve, reject, timer });
  parent.postMessage({ type: 'hamour:request', id, action, payload }, '*');
});
window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.type !== 'hamour:response') return;
  const request = pendingOnline.get(event.data.id);
  if (!request) return;
  pendingOnline.delete(event.data.id); clearTimeout(request.timer);
  if (event.data.error) request.reject(new Error(event.data.error));
  else {
    const r = event.data.result;
    if (r && typeof r.serverNow === 'number') window.MON_SERVER_OFFSET = r.serverNow - Date.now();
    request.resolve(r);
  }
});
// Live wake-ups from the app: only hints to re-fetch; polling remains the fallback.
window.HAMOUR_LIVE = false;
window.addEventListener('message', event => {
  if (event.source !== parent) return;
  if (event.data?.type === 'hamour:live') { window.HAMOUR_LIVE = !!event.data.live; return; }
  if (event.data?.type !== 'hamour:signal') return;
  const k = Array.isArray(event.data.kinds) ? event.data.kinds.map(String) : [];
  const all = k.includes('reconnect') || k.includes('any');
  const has = (...names) => all || names.some(n => k.includes(n));
  try {
    if (has('startSteal', 'finishSteal', 'stopSteal', 'stealPenalty') && typeof window.oaOnStealAlert === 'function') window.oaOnStealAlert();
    if (has('applyAttack', 'triggerAttackSign') && typeof window.oaCombatWake === 'function') window.oaCombatWake();
    if (has('friend', 'dm') && typeof window.spLiveWake === 'function') window.spLiveWake(has('dm'));
    if (typeof window.oaLiveRefresh === 'function') window.oaLiveRefresh();
  } catch (e) { console.warn('live signal', e); }
});
window.oaCallFunction = async (name, region, payload = {}) => {
  let result;
  try { result = await window.onlineRequest(name, payload); }
  catch (error) {
    window.onlineRequest('load').then(r => window.applyOnlineState?.(r.state, 'reconcile')).catch(() => {});
    throw error;
  }
  if (result?.state) {
    queuedSnapshot = { state: result.state, action: name };
    // Allow the legacy continuation to finish, then reconcile immediately.
    // Flush before the next request so older responses cannot overwrite it.
    snapshotTimer = setTimeout(reconcileOnlineSnapshot, 0);
  }
  return result;
};
window.saveOriginalProgress = () => {};
['oaSyncBoats', 'oaSyncRealEconomy', 'oaSyncBg', 'oaSyncTribeMemberProfile', 'oaEnsureUserDoc'].forEach(name => { window[name] = async () => {}; });
window.oaSyncProfilePic = async (profilePic = STATE.profilePic) => {
  if (!profilePic) return;
  const result = await window.onlineRequest('saveProfilePic', { profilePic });
  STATE.profilePic = result.profilePic;
  return result;
};
['oaFetchLeaderboard', 'oaFetchTribeInvites'].forEach(name => { window[name] = async () => []; });
window.oaSyncDisplayName = async (name = STATE.username) => {
  if (!name) throw new Error('اكتب اسم اللاعب');
  const r = await window.onlineRequest('saveDisplayName', { name });
  STATE.username = r.name;
  if (typeof updateUsernamePlateText === 'function') updateUsernamePlateText();
  return r;
};
window.oaFetchTribeLeaderboard = async () => { try { return await window.onlineRequest('getTribeLeaderboard'); } catch (e) { return []; } };
window.oaFetchProfilePics = async (ids = []) => {
  const list = (ids || []).filter(id => /^[0-9a-f-]{36}$/i.test(String(id))).slice(0, 30);
  if (!list.length) return {};
  try { return await window.onlineRequest('getProfilePics', { ids: list }); } catch (e) { return null; }
};
window.oaFetchFishInventory = async () => false;
window.oaFetchPlayerIsland = async () => null;
window.oaDockTruth = async () => null;
window.oaApplyServerFishInv = () => {};
window.oaFetchTribeById = async id => { try { return await window.onlineRequest('getTribeById', { tribeId: String(id) }); } catch (e) { return null; } };
window.oaSendJoinRequest = tribeId => window.onlineRequest('sendJoinRequest', { tribeId: String(tribeId) });
window.oaFetchJoinRequests = async () => { try { return await window.onlineRequest('getJoinRequests'); } catch (e) { return []; } };
window.oaAcceptJoinRequest = uid => window.onlineRequest('acceptJoinRequest', { uid: String(uid) });
window.oaDeclineJoinRequest = (tid, uid) => window.onlineRequest('declineJoinRequest', { uid: String(uid) });
window.oaPromoteModerator = uid => window.onlineRequest('promoteModerator', { targetUid: String(uid) });
window.oaDemoteModerator = uid => window.onlineRequest('demoteModerator', { targetUid: String(uid) });
window.oaFetchLeaderboard = () => window.onlineRequest('getPlayers');
window.oaFetchPlayerIsland = uid => window.onlineRequest('getIsland', { targetUid: uid });
window.oaSearchPlayers = query => window.onlineRequest('searchPlayers', { query: String(query).slice(0, 20) });
window.oaFetchTribe = async () => {
  const tribe = await window.onlineRequest('getTribe');
  if (!tribe) { window._tribeData = null; if (window.STATE) window.STATE.tribeId = null; return null; }
  const members = tribe.members || [];
  window._tribeData = {
    id: tribe.id,
    name: tribe.name,
    logo: tribe.logo,
    sheikh: (members.find(m => m.isSheikh) || {}).name || 'القائد',
    statement: tribe.statement || '',
    level: tribe.level || 1,
    rank: 1,
    membersCount: members.length,
    membersMax: 5 + (tribe.level || 1),
    donation: tribe.donation || 0,
    donationGoal: ((window.TRIBE_LEVEL_GOALS || {})[tribe.level || 1]) || tribe.donation || 1,
    myDonations: (members.find(m => m.isMe) || {}).donations || 0,
    isLeader: !!tribe.isLeader,
    isModerator: !!tribe.isModerator,
    members,
    messages: []
  };
  if (window.STATE) window.STATE.tribeId = tribe.id;
  return window._tribeData;
};
let oaStaffCache = null;
window.oaStaffInfo = () => { if (!oaStaffCache) oaStaffCache = window.onlineRequest('staffInfo', {}).catch(() => { oaStaffCache = null; return { canMute: false }; }); return oaStaffCache; };
window.oaStaffMute = (uid, hours) => window.onlineRequest('staffMute', { targetUid: String(uid), hours: Number(hours) || 0, reason: hours > 0 ? 'كتم مباشر من الشات' : 'إلغاء كتم من الشات' });
window.oaSendGlobalChatMessage = text => window.onlineRequest('sendGlobalChat', { text: String(text || '').slice(0, 300), replyTo: window.oaTakeReply ? window.oaTakeReply('global') : 0 });
window.oaFetchGlobalChat = async after => { try { return await window.onlineRequest('fetchGlobalChat', after ? { after: String(after) } : {}); } catch (e) { return null; } };
window.oaSendTribeChatMessage = text => window.onlineRequest('sendTribeChat', { text: String(text || '').slice(0, 300), replyTo: window.oaTakeReply ? window.oaTakeReply('tribe') : 0 });
window.oaFetchTribeChatMessages = async (tid, after, limit) => { try { return await window.onlineRequest('fetchTribeChat', Object.assign({ limit: Math.min(100, limit || 100) }, after ? { after: String(after) } : {})); } catch (e) { return null; } };
window.oaSaveTribeLogo = (tid, logo) => window.oaCallFunction('setTribeLogo', 'x', { logo });
window.oaSaveTribeStatement = (tid, statement) => window.oaCallFunction('setTribeStatement', 'x', { statement: String(statement || '').slice(0, 200) });
window.oaFetchFriends = async () => { const list = await window.onlineRequest('getFriends'); if (typeof FRIENDS_LIST !== 'undefined') { FRIENDS_LIST.length = 0; list.forEach(f => FRIENDS_LIST.push(f)); } return list; };
window.oaFetchFriendRequests = () => window.onlineRequest('getFriendRequests');
window.oaSendFriendRequest = uid => window.onlineRequest('sendFriendRequest', { targetUid: String(uid) });
window.oaAcceptFriendRequest = uid => window.onlineRequest('acceptFriendRequest', { fromUid: String(uid) });
window.oaDeclineFriendRequest = uid => window.onlineRequest('declineFriendRequest', { fromUid: String(uid) });
window.oaRemoveFriend = uid => window.onlineRequest('removeFriend', { targetUid: String(uid) });
window.oaFetchFriendPresence = async ids => { try { return await window.onlineRequest('getFriendPresence', { ids: ids.slice(0, 200) }); } catch (e) { return null; } };
window.oaSendChatMessage = (fid, text) => window.onlineRequest('sendDirectChat', { friendUid: String(fid), text: String(text || '').slice(0, 300), replyTo: window.oaTakeReply ? window.oaTakeReply('dm') : 0 });
window.oaFetchChatTail = async (fid, n) => { try { return await window.onlineRequest('fetchDirectChat', { friendUid: String(fid), limit: Math.min(100, n || 60) }); } catch (e) { return null; } };
window.oaLoadChatReadMap = async () => { try { const r = await window.onlineRequest('getChatReadMarkers'); return (r && r.markers) || {}; } catch (e) { return null; } };
window.oaSaveChatReadMap = m => { window.onlineRequest('saveChatReadMarkers', { markers: m }).catch(() => {}); };
window.oaAuth.idToken = 'parent-managed';
