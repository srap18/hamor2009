// Shield stock and timers are server-owned. Unused stock never expires.
const SHIELD_DEFS = {
 shield_12h: {name:'درع 12 ساعة',hours:12,price:1000000,currency:'ذهب',size:34},
 shield_24h: {name:'درع 24 ساعة',hours:24,price:3,currency:'رصيد',size:40},
 shield_48h: {name:'درع 48 ساعة',hours:48,price:5,currency:'رصيد',size:46}
};
let shieldBusy=false, shieldCountdown;
function shieldCards(inventory) {
 return Object.entries(SHIELD_DEFS).filter(([k])=>!inventory||Number(STATE.shields?.[k])>0).map(([k,d])=>inventory
 ? `<div class="iv-item" role="button" aria-label="${d.name}" onclick="openShieldFromInventory('${k}')"><div class="iv-item-frame"><img src="${window.HAMOUR_SHIELD_IMG}" alt="${d.name}" width="44" height="44"></div><div class="iv-item-count">${STATE.shields[k]}</div></div>`
 : `<div class="mk-card" role="button" aria-label="${d.name}" onclick="openShieldDetail('${k}')"><img src="${window.HAMOUR_SHIELD_IMG}" alt="${d.name}" width="${d.size}" height="${d.size}"></div>`).join('');
}
const renderWeaponsWithoutShields=renderWeaponsTab;
renderWeaponsTab=function(){
 clearInterval(shieldCountdown); renderWeaponsWithoutShields();
 const body=document.getElementById('mktBody');
 body.innerHTML=body.innerHTML.replace('صندوق أدوات','دروع وصندوق أدوات');
 const grids=body.querySelectorAll('.mk-grid');
 if(grids[1])grids[1].insertAdjacentHTML('beforebegin',`<div class="mk-grid">${shieldCards(false)}</div>`);
};
function openShieldFromInventory(k){openMarketTab('weapons');openShieldDetail(k);}
function updateShieldCountdown(){
 const el=document.getElementById('shieldRemaining');
 if(!el){clearInterval(shieldCountdown);return;}
 const sec=Math.max(0,Math.ceil((Number(STATE.shieldUntil||0)-(Date.now()+(window.MON_SERVER_OFFSET||0)))/1000));
 el.textContent=sec?`الحماية المتبقية: ${Math.floor(sec/3600)}:${String(Math.floor(sec%3600/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`:'لا توجد حماية مفعّلة';
 const activation=document.getElementById('shieldActivate');
 if(activation){activation.disabled=sec>0;activation.textContent=sec?'انتظر انتهاء الدرع الحالي':`تفعيل ${SHIELD_DEFS[activation.dataset.key]?.name||'الدرع'}`;}
}
function openShieldDetail(k){
 const d=SHIELD_DEFS[k];if(!d)return;
 clearInterval(shieldCountdown);
 document.getElementById('mktHeader').style.display='none';document.getElementById('mktTabsBar').style.display='none';
 document.getElementById('mktBody').innerHTML=`<div class="mkd-page"><div class="mk-topbar"><span class="mk-title">${d.name}</span></div><div class="mkd-info"><img src="${window.HAMOUR_SHIELD_IMG}" alt="${d.name}" width="60" height="60"><div class="mkd-desc">يحمي جميع سفنك من الهجوم لمدة ${d.hours} ساعة. لا يمنع السرقة.</div><div class="mkd-inv">في المخزون: ${Number(STATE.shields?.[k]||0)}</div><div class="mkd-inv" id="shieldRemaining"></div></div><div class="mkd-rows"><button class="mkd-row" onclick="confirmShieldAction('buyShield','${k}')"><span class="mkd-row-qty">شراء ×1</span><span class="mkd-row-price">${d.price.toLocaleString('en-US')} ${d.currency}</span></button>${Number(STATE.shields?.[k])>0?`<button id="shieldActivate" data-key="${k}" class="mk-back-btn" onclick="confirmShieldAction('useShield','${k}')">تفعيل ${d.name}</button>`:''}</div><div class="mk-back-wrap"><button class="mk-back-btn" onclick="openMarketTab('weapons')">← عودة</button></div></div>`;
 updateShieldCountdown();shieldCountdown=setInterval(updateShieldCountdown,1000);
}
function confirmShieldAction(a,k){
 const d=SHIELD_DEFS[k];if(!d||shieldBusy)return;
 if(a==='useShield'&&Number(STATE.shieldUntil||0)>Date.now()+(window.MON_SERVER_OFFSET||0)){showSbcMessage('لديك درع مفعّل؛ انتظر انتهاء الحماية قبل استخدام درع آخر.');return;}
 document.getElementById('sbcTitle').textContent=a==='buyShield'?`شراء ${d.name} مقابل ${d.price.toLocaleString('en-US')} ${d.currency}؟`:`تفعيل ${d.name}؟`;
 document.getElementById('sbcBtns').innerHTML=`<div>${sbcRow(`executeShieldAction('${a}','${k}')`,'تأكيد')}${sbcRow('','إلغاء',true)}</div>`;
 document.getElementById('shipBuyConfirmOverlay').style.display='flex';
}
async function executeShieldAction(a,k){
 if(shieldBusy)return;shieldBusy=true;document.getElementById('shipBuyConfirmOverlay').style.display='none';
 try{const r=await oaCallFunction(a,'',{itemKey:k});if(r.state)window.applyOnlineState(r.state,a);openShieldDetail(k);updateMarketCurrencyBar();showSbcMessage(a==='buyShield'?'تم شراء الدرع وإضافته إلى المخزون':'تم تفعيل الحماية من الهجوم');}
 catch(e){showSbcMessage(e.message||'تعذر تنفيذ العملية');}finally{shieldBusy=false;}
}
