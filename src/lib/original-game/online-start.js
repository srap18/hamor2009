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
    return { ...b, interval: previous?.interval || null };
  });
  STATE._serverLoaded = true;
  STATE._coins = snapshot.coins;
  updateUsernamePlateText(); updateCoinHud(); updateHudSlots(); refreshBgDisplay();
  if (action === 'load' || action === 'buyBoat' || action === 'sellBoat') renderBoats();
};
window.saveOriginalProgress = () => {};
window.openSupportLink = () => showSbcMessage('الدعم غير متصل بعد');
window.contactViaWhatsApp = window.contactViaEmail = window.sendContactMessage = () => showSbcMessage('إرسال الرسائل غير متصل بعد');
window.deleteAccount = window.doDeleteAccount = () => showSbcMessage('تواصل مع إدارة اللعبة لحذف حسابك');
window.doLogout = () => window.onlineRequest('logout');
window.executeBalancePurchase = () => showSbcMessage('المدفوعات الحقيقية غير مفعلة');
window.oaOpenSitePage = () => showSbcMessage('هذه الصفحة غير متصلة بعد');
window.onlineRequest('load').then(result => {
  window.applyOnlineState(result.state, 'load');
  updateHudProfilePic(); showScreen('mainScreen');
}).catch(error => showSbcMessage(error.message));