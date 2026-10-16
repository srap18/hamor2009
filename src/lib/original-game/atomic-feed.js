// Read-only projection of committed atomic attacks. Never submits combat.
(function(){
 const ocean=document.getElementById('mainScreen');if(!ocean)return;
 const strip=document.createElement('button');strip.id='atomicFeed';strip.type='button';strip.setAttribute('aria-label','سجل الهجمات الذرية');strip.setAttribute('aria-expanded','false');
 strip.innerHTML='<span class="atomic-feed-symbol" aria-hidden="true">☢</span><span id="atomicFeedViewport"><span id="atomicFeedCopy">سجل الهجمات الذرية</span></span>';ocean.appendChild(strip);
 const history=document.createElement('div');history.id='atomicHistory';history.hidden=true;history.setAttribute('role','dialog');history.setAttribute('aria-label','سجل الهجمات الذرية');
 history.innerHTML='<section class="atomic-history-panel"><button type="button" class="atomic-close" aria-label="إغلاق سجل الهجمات">×</button><h2 class="atomic-history-title">سجل الهجمات الذرية</h2><div class="atomic-history-scroll"><table class="atomic-history-table"><thead><tr><th scope="col">اسم المهاجم</th><th scope="col">اسم المدافع</th><th scope="col">اسم السلاح</th></tr></thead><tbody></tbody></table><div class="atomic-history-empty"></div></div></section>';ocean.appendChild(history);
 let entries=[],busy=false,lastFetch=0,failed=false;
 const copy=strip.querySelector('#atomicFeedCopy'),viewport=strip.querySelector('#atomicFeedViewport'),tbody=history.querySelector('tbody'),empty=history.querySelector('.atomic-history-empty');
 function fit(){copy.classList.remove('atomic-scrolling');const overflow=copy.scrollWidth-viewport.clientWidth;if(overflow>0){copy.style.setProperty('--atomic-travel',overflow+'px');copy.classList.add('atomic-scrolling');}}
 function render(){
  const newest=entries[0];copy.textContent=newest?`${newest.attacker} ← ${newest.defender} · قنبلة ذرية`:'سجل الهجمات الذرية';
  tbody.replaceChildren();entries.forEach((event,index)=>{const row=document.createElement('tr');[`${index+1}. ${event.attacker}`,event.defender,'☢ قنبلة ذرية'].forEach(value=>{const td=document.createElement('td');td.textContent=value;row.appendChild(td);});tbody.appendChild(row);});
  empty.textContent=entries.length?'':failed?'تعذر تحديث السجل؛ حاول مرة أخرى.':busy?'جارٍ تحميل الهجمات…':'لا توجد هجمات ذرية مسجلة';empty.hidden=entries.length>0;requestAnimationFrame(fit);
 }
 async function refresh(force){
  if(busy||document.hidden||!ocean.classList.contains('visible'))return;
  if(!force&&Date.now()-lastFetch<30000)return;
  busy=true;render();
  try{const result=await oaCallFunction('getAtomicAttackHistory','',{});if(!Array.isArray(result?.events))throw new Error('Invalid history');entries=result.events.slice(0,10);lastFetch=Date.now();failed=false;}
  catch(error){failed=true;}finally{busy=false;render();}
 }
 function close(){history.hidden=true;strip.setAttribute('aria-expanded','false');strip.focus();}
 strip.addEventListener('click',()=>{history.hidden=false;strip.setAttribute('aria-expanded','true');render();history.querySelector('.atomic-close').focus();void refresh(true);});
 history.querySelector('.atomic-close').addEventListener('click',close);history.addEventListener('click',e=>{if(e.target===history)close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!history.hidden)close();});window.addEventListener('resize',fit);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh(false);});
 setTimeout(()=>void refresh(true),1500);setInterval(()=>void refresh(false),30000);
})();