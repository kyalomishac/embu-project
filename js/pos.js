// ===== js/pos.js - COMPLETE FILE - UNUSED SAME AMOUNT + SAVE ONLY + NO DEFAULT + HIDE USED HISTORY - LAYOUT IN INDEX.HTML =====
let mpesaCheckoutID='',mpesaCode='',mpesaPaid=false;
let splitMpesaAmount=0;
let manualMpesaAmtConfirmed=0; // NEW: exact M-Pesa amount confirmed by Manual - used to block short payment

function getPosDate(){let el=document.getElementById('posDate'); if(!el||!el.value)return new Date().toISOString().slice(0,10); return el.value;}
function getCurrentCustomerName(){ return document.getElementById('posCustomer')?.value || 'Walk-in'; }
function getCurrentPhone(){ return document.getElementById('mpesaPhone')?.value||''; }
function clearAllMpesaFields(){
  mpesaCode=''; mpesaPaid=false; manualMpesaAmtConfirmed=0;
  ['manualMpesaCode','manualMpesaPhone','manualMpesaCust','manualMpesaAmt','mpesaPhone','mpesaSearchInput'].forEach(id=>{ let el=document.getElementById(id); if(el) el.value=''; });
}
// ===== PRICE LEVELS: Gross = default, Last = lower second price =====
function getItemGross(it){ return +it.grossPrice||+it.sell||0; }
function getItemLast(it){ return +it.lastPrice||0; }
function toggleCartPrice(i){ let c=DB.cart[i]; if(!c) return; let it=DB.items[c.idx]; if(!it) return; let gross=getItemGross(it); let last=getItemLast(it); if(!last||last<=0) return alert('No Last Price for '+c.name); if(last>=gross) return alert('Last Price must be lower than Gross Price'); if(c.priceLevel==='last'){ c.priceLevel='gross'; c.sell=gross; } else { c.priceLevel='last'; c.sell=last; } save(); }

// ===== FIX 1 + FIX 2 HELPERS: NO DEFAULT + SEARCH BY PHONE OR CODE =====
function normalizePhoneForSearch(p){
  let d=String(p||'').replace(/\D/g,'');
  if(d.startsWith('254') && d.length==12) d='0'+d.slice(3);
  if(d.length==9) d='0'+d;
  return d;
}
function phoneLast9(p){
  let d=String(p||'').replace(/\D/g,'');
  return d.slice(-9);
}
function matchesPhoneOrCode(entryCode, entryPhone, query){
  let q=String(query||'').trim().toUpperCase().replace(/\s/g,'');
  if(!q) return false;
  let code=String(entryCode||'').toUpperCase().trim();
  let phoneNorm=normalizePhoneForSearch(entryPhone);
  let qPhoneNorm=normalizePhoneForSearch(q);
  let qLast9=phoneLast9(q);
  let entryLast9=phoneLast9(phoneLast9(entryPhone));
  // Code match: exact or partial
  if(code && (code===q || code.includes(q) || q.includes(code))) return true;
  // Phone match: exact, normalized, or last 9 digits - only if query looks like a phone
  if(entryPhone && /\d/.test(q)){
    if(phoneNorm===qPhoneNorm) return true;
    if(entryLast9 && qLast9 && entryLast9===qLast9) return true;
    if(phoneNorm && qPhoneNorm && (phoneNorm.includes(qPhoneNorm) || qPhoneNorm.includes(phoneNorm))) return true;
  }
  return false;
}
function cleanupDemoPayment(){
  // ONE-TIME cleanup requested by user: remove the demo default payment that kept reappearing
  // UKQAS3A2P7 | Walk-in | 2 | 11/26/2026
  try{
    if(typeof DB==='undefined' || !DB.manualMpesa) return;
    let before=DB.manualMpesa.length;
    DB.manualMpesa=DB.manualMpesa.filter(m=>String(m.code||'').toUpperCase().trim()!=='UKQAS3A2P7');
    if(DB.manualMpesa.length!==before){
      if(typeof saveSilent==='function') saveSilent();
    }
  }catch(e){ console.log('cleanup demo',e); }
}

// *** ADDED - START - TODAYS M-PESA CONTAINER TAB - READS FROM YOUR EXISTING manualMpesa + sales, NO NEW STORAGE ***
// USED = code already in DB.sales (shows Sale No). UNUSED = in DB.manualMpesa but NOT in DB.sales. Older than 24h = hidden.
function getMpesaContainerEntries(){
  let now=Date.now();
  let usedCodes={};
  (DB.sales||[]).forEach(s=>{
    let c=(s.mpesaCode||'').toUpperCase();
    if(c && c!=='-') usedCodes[c]=s.no;
  });
  // CORRECTION 1: robust date parse - old Date.parse failed for "11/26/2026, 12:13:26 PM" and hid the payment
  function parseMpesaTime(m){
    if(m.ts && !isNaN(+m.ts)) return +m.ts;
    let d=Date.parse(m.date||'');
    if(!isNaN(d)) return d;
    let p=String(m.date||'').match(/(\d+)\/(\d+)\/(\d+)/);
    if(p) return new Date(p[3],p[1]-1,p[2]).getTime();
    return now;
  }
  let list=[];
  (DB.manualMpesa||[]).forEach(m=>{
    let code=(m.code||'').toUpperCase();
    if(!code || code==='UKQAS3A2P7') return;
    let t=parseMpesaTime(m);
    if((now - t) > (24*60*60*1000)) return; // auto clear after 24h
    let saleNo=usedCodes[code]||'';
    list.push({code:code,phone:m.phone||'',customer:m.customer||'Walk-in',amount:m.amount||0,date:m.date||'',ts:t,used:!!saleNo,saleNo:saleNo});
  });
  // Also include STK PAID sales that were never saved as manual - so they show as USED in container
  (DB.sales||[]).forEach(s=>{
    let code=(s.mpesaCode||'').toUpperCase();
    if(!code || code==='-' || code==='UKQAS3A2P7') return;
    if(list.some(x=>x.code===code)) return;
    let t=parseMpesaTime({date:s.date,ts:0});
    if((now - t) > (24*60*60*1000)) return;
    list.push({code:code,phone:'',customer:s.customer||'Walk-in',amount:s.total||0,date:s.date||'',ts:t,used:true,saleNo:s.no});
  });
  list.sort((a,b)=>b.ts-a.ts);
  return list;
}
function toggleMpesaContainer(){
  let el=document.getElementById('mpesaDayContainerBox');
  if(!el) return;
  if(el.style.display==='none' || !el.style.display){
    renderMpesaDayContainer();
    el.style.display='block';
    el.scrollIntoView({behavior:'smooth'});
  } else {
    el.style.display='none';
  }
}
function renderMpesaDayContainer(){
  let box=document.getElementById('mpesaDayContainerBox');
  if(!box) return;
  let list=getMpesaContainerEntries();
  let used=list.filter(m=>m.used);
  let unused=list.filter(m=>!m.used);
  // For Split: remaining = cart total - cash given. Used to highlight which UNUSED matches remaining.
  let cartTot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0);
  let mode=document.getElementById('payMode')?document.getElementById('payMode').value:'Cash';
  let cashGiven=+document.getElementById('cashGiven').value||0;
  let remaining=(mode==='Split Cash + M-Pesa') ? Math.max(0, cartTot-cashGiven) : cartTot;
  let html=`<div style="background:#fff;border:2px solid #7c3aed;border-radius:12px;padding:10px;margin-top:10px">
    <b>📦 Todays M-Pesa Messages - All Paid Today</b><br>
    <small>Auto-hides after 24 hours. USED = attached to Sale No. UNUSED = can still be used.</small><br>
    <small>Total Today: ${list.length} | ✅ USED: ${used.length} | 🟢 UNUSED: ${unused.length}</small><br>
    <small>Cart: KES ${cartTot} ${mode==='Split Cash + M-Pesa' ? `| Cash Entered: ${cashGiven} | Remaining for M-Pesa: KES ${remaining}` : ''}</small><br>
    <button onclick="renderMpesaDayContainer()">🔄 Refresh</button><br><br>`;
  html+=`<b style="color:#059669">🟢 UNUSED - Can Use (${unused.length})</b><br>`;
  if(!unused.length){
    html+=`<div style="font-size:12px;color:#666;padding:6px">No UNUSED M-Pesa today. Enter code from SMS below, or use Confirm Manual M-Pesa.</div>`;
  } else {
    unused.forEach(m=>{
      let mins=Math.max(0,Math.round((Date.now()-m.ts)/60000));
      let isMatch=Math.abs((+m.amount||0)-remaining)<1;
      html+=`<div style="background:${isMatch?'#dcfce7':'#ecfdf5'};padding:10px;border-radius:8px;margin:6px 0;border:2px solid ${isMatch?'#059669':'#059669'}">
        <b style="font-size:14px">${m.customer}</b> | 📞 ${m.phone||'no phone'}<br>
        Code: <b>${m.code}</b> | Amount: <b>KES ${m.amount}</b> | ${m.date} | ${mins} mins ago<br>
        ${isMatch?`<b style="color:#059669">✅ MATCHES Remaining KES ${remaining}</b><br>`:``}
        <button class="green" style="margin-top:6px" onclick="useFoundCode('${m.code}','${m.customer}','${m.phone||''}','${m.amount}')">✅ Use This - ${m.customer} (${m.phone||'no phone'})</button>
      </div>`;
    });
  }
  html+=`<hr><b style="color:#666">✅ USED - Already Attached To Sale (${used.length})</b><br>`;
  if(!used.length){
    html+=`<div style="font-size:12px;color:#666;padding:6px">No USED M-Pesa yet today.</div>`;
  } else {
    used.forEach(m=>{
      html+=`<div style="background:#f3f4f6;padding:8px;border-radius:8px;margin:4px 0;border:1px solid #ddd;font-size:12px">🔒 ${m.code} | ${m.customer} | ${m.phone} | KES ${m.amount} | Sale: <b>${m.saleNo}</b> | ${m.date}</div>`;
    });
  }
  html+=`</div>`;
  box.innerHTML=html;
  box.style.display='block';
}
function openContainerForFallback(){
  let box=document.getElementById('mpesaDayContainerBox');
  if(box){ renderMpesaDayContainer(); box.style.display='block'; box.scrollIntoView({behavior:'smooth'}); }
  return true;
}
// *** ADDED - END - TODAYS M-PESA CONTAINER TAB ***

function onPayModeChange(){let m=document.getElementById('payMode').value; let b=document.getElementById('mpesaBox'); if(m=='M-Pesa'||m=='Split Cash + M-Pesa')b.classList.remove('hidden'); else b.classList.add('hidden'); onCustomerChange(); updateChangeDisplay();}
function onCustomerChange(){
  let cust=document.getElementById('posCustomer')?.value||'Walk-in';
  let modeEl=document.getElementById('payMode'); let mode=modeEl?.value; let note=document.getElementById('creditNote');
  if(cust!='Walk-in' && mode=='Cash' && window._lastPosCust=='Walk-in'){ if(modeEl) modeEl.value='Credit'; mode='Credit'; onPayModeChange(); }
  window._lastPosCust=cust; if(!note)return;
  if(cust!='Walk-in'&&mode=='Credit'){note.innerText='✅ Credit: '+cust+' - Receipt WITHOUT payment. Added to debt. You can also enter part-payment in Cash Given.'; note.style.color='#059669';}
  else if(cust!='Walk-in'){note.innerText='Customer: '+cust+' - Change Pay Mode to Credit if she is NOT paying now.';}
  else if(mode=='Credit'){note.innerText='⚠️ Credit needs a real customer, not Walk-in.'; note.style.color='#dc2626';}
  else if(mode=='Split Cash + M-Pesa'){note.innerText='Split: Enter Cash part in Cash Given, rest will be M-Pesa STK.'; note.style.color='#059669';}
  else {note.innerText='Walk-in: Payment REQUIRED before sale.'; note.style.color='#dc2626';}
}
async function searchMpesaByCode(){
  cleanupDemoPayment();
  let input=(document.getElementById('mpesaSearchInput')?.value||'').trim().toUpperCase();
  let out=document.getElementById('mpesaSearchResult'); if(!out) return;
  if(!input){ out.innerHTML='<p style="color:red">Enter M-Pesa Code (e.g. QK...) or Phone (e.g. 0705...)</p>'; return; }
  out.innerHTML='🔍 Searching...';
  // FIX: Search by CODE OR PHONE - you do NOT need both. Partial match allowed. Amount NOT required.
  let foundSales=(DB.sales||[]).filter(s=> matchesPhoneOrCode(s.mpesaCode||'', s.phone||'', input));
  let foundManual=(DB.manualMpesa||[]).filter(m=> matchesPhoneOrCode(m.code||'', m.phone||'', input));
  if(foundSales.length || foundManual.length){
    let html=`<div style="background:#ecfdf5;padding:8px;border-radius:8px">✅ Found LOCALLY for <b>${input}</b> - by Code OR Phone</div>`;
    foundSales.forEach(s=>{ html+=`<div style="font-size:12px;border-bottom:1px solid #ddd;padding:6px">🧾 SALE ${s.no} | Customer: ${s.customer} | Amount: ${s.total} | Code: ${s.mpesaCode}<br><button onclick="useFoundCode('${s.mpesaCode}','${s.customer}')">↩ Use This Code</button></div>`; });
    foundManual.forEach(m=>{ html+=`<div style="font-size:12px;border-bottom:1px solid #ddd;padding:6px">📱 MANUAL | Customer: ${m.customer} | Phone: ${m.phone} | Amount: ${m.amount} | Code: ${m.code} | Date: ${m.date}<br><button onclick="useFoundCode('${m.code}','${m.customer}','${m.phone}','${m.amount}')">↩ Use This Code</button></div>`; });
    out.innerHTML=html; return;
  }
  out.innerHTML=`<div style="background:#fee2e2;padding:8px;border-radius:8px">❌ No payment found for <b>${input}</b> in this shop.<br>Try the other one: if you searched by Phone, try Code from SMS, and vice versa.<br>Ask customer for M-Pesa CODE from SMS.</div>`;
}
function useFoundCode(code, cust, phone, amt){
  mpesaCode=''; mpesaPaid=false; manualMpesaAmtConfirmed=0;
  let codeEl=document.getElementById('manualMpesaCode'); let phoneEl=document.getElementById('manualMpesaPhone'); let custEl=document.getElementById('manualMpesaCust'); let amtEl=document.getElementById('manualMpesaAmt');
  if(codeEl) codeEl.value=code||'';
  if(phoneEl) phoneEl.value=phone||'';
  if(custEl) custEl.value=cust||'';
  if(amtEl) amtEl.value=amt||'';
  alert('✅ Picked:\nCustomer: '+(cust||'')+'\nPhone: '+(phone||'')+'\nCode: '+code+'\nAmount: '+(amt||'')+'\n\nNow click Confirm Manual M-Pesa');
  if(codeEl) codeEl.scrollIntoView({behavior:'smooth'});
}
function renderMpesaSearchBox(){
  let box=document.getElementById('mpesaBox'); if(!box) return; if(document.getElementById('mpesaSearchBox')) return;
  let div=document.createElement('div'); div.id='mpesaSearchBox'; div.style.cssText='background:#eff6ff;border:2px solid #2563eb;border-radius:12px;padding:10px;margin-top:10px';
  // *** ADDED - Container Tab button + box - only 1 line added, rest is YOUR original ***
  div.innerHTML=`<b>🔍 Search M-Pesa by Code / Phone</b><br><input id="mpesaSearchInput" placeholder="e.g. QK123ABC or 0705002409" style="text-transform:uppercase"><button class="blue" onclick="searchMpesaByCode()">🔍 Search</button><br><button style="background:#7c3aed;color:#fff;padding:8px 12px;border:none;border-radius:8px;cursor:pointer;margin-top:6px" onclick="toggleMpesaContainer()">📦 Todays M-Pesa Messages - USED + UNUSED</button><br><button style="background:#f59e0b;color:#fff;padding:8px 12px;border:none;border-radius:8px;cursor:pointer;margin-top:6px" onclick="showUnusedMpesaList()">📋 Show UNUSED M-Pesa - Same Amount (KES <span id="unusedAmtLabel"></span>)</button><div id="mpesaDayContainerBox" style="display:none"></div><div id="mpesaSearchResult"></div>`;
  box.appendChild(div);
}
// ===== YOUR FLOW: UNUSED + SAME AMOUNT ONLY, pick by Name / Phone - NO DEFAULT CODE =====
function showMpesaFallback(amount, phone, custName){
  cleanupDemoPayment();
  let now = Date.now();
  let usedCodes = new Set((DB.sales||[]).map(s=>(s.mpesaCode||'').toUpperCase()));
  if(mpesaCode && usedCodes.has(mpesaCode.toUpperCase())){ mpesaCode=''; mpesaPaid=false; manualMpesaAmtConfirmed=0; }
  let amt = amount; if(!amt || amt<=0) amt = DB.cart.reduce((a,c)=>a+c.sell*c.qty,0);
  if(!custName) custName = getCurrentCustomerName();
  let lbl=document.getElementById('unusedAmtLabel'); if(lbl) lbl.innerText=amt;
  let parseTime = (m)=>{ let t=m.ts || Date.parse(m.date) || now; if(!m.ts && isNaN(Date.parse(m.date))){ let p=(m.date||'').match(/(\d+)\/(\d+)\/(\d+)/); if(p) t=new Date(p[3],p[2]-1,p[1]).getTime(); } return t; };
  let matches = (DB.manualMpesa||[]).filter(m=>{
    let isUnused = !usedCodes.has((m.code||'').toUpperCase());
    let sameAmt = Math.abs((+m.amount||0) - amt) < 1;
    let d=new Date(parseTime(m)); let n=new Date(now);
    let isToday = d.getFullYear()==n.getFullYear() && d.getMonth()==n.getMonth() && d.getDate()==n.getDate();
    m._minsAgo = Math.round((now-parseTime(m))/60000);
    return isUnused && sameAmt && isToday;
  });
  matches.sort((a,b)=>(parseTime(b)-parseTime(a)));
  let box = document.getElementById('mpesaSearchResult');
  if(!box){ alert('M-Pesa search box not found - switch Pay Mode to M-Pesa first'); return false; }
  let html = `<div style="background:#fef3c7;border:2px solid #f59e0b;padding:10px;border-radius:10px">
    <b>📋 UNUSED M-Pesa - Same Amount KES ${amt}</b><br>
    Cart: KES ${amt} | Customer in POS: ${custName}<br>
    <small>Only UNUSED + Amount = KES ${amt} + TODAY. Pick by Name or Phone.</small><br>
    <button onclick="clearAllMpesaFields();alert('✅ Cleared - all M-Pesa fields are now blank.');">🧹 Clear All M-Pesa Fields</button><br><br>`;
  if(!matches.length){
    html += `<div style="background:#fff;padding:8px;border-radius:8px">❌ No UNUSED payment of <b>KES ${amt}</b> found TODAY.<br><br>
    To test: Enter a NEW payment below, then click Show UNUSED again.<br><br>
    <b>Fix:</b> Ask customer to show SMS → Type Code below, OR save it in Manual first:</div>`;
  } else {
    html += `<b>✅ Found ${matches.length} UNUSED payment(s) of KES ${amt} - Pick one:</b><br>`;
    matches.forEach(m=>{
      let nameTxt = m.customer || 'Walk-in'; let phoneTxt = m.phone ? m.phone : '<i style="color:red">No phone saved</i>';
      html += `<div style="background:#fff;padding:10px;border-radius:8px;margin:6px 0;border:2px solid #059669">
        <b style="font-size:14px">${nameTxt}</b> | 📞 ${phoneTxt}<br>
        Code: <b>${m.code}</b> | Amount: <b>KES ${m.amount}</b> | ${m.date} | ${m._minsAgo} mins ago<br>
        <button class="green" style="margin-top:6px" onclick="useFoundCode('${m.code}','${nameTxt}','${m.phone||''}','${m.amount}')">✅ Use This - ${nameTxt} (${m.phone||'no phone'})</button>
      </div>`;
    });
  }
  html += `<br><b>Or enter NEW Code from SMS:</b><br>
    <input id="fallbackCodeInput" placeholder="e.g. QK..." style="text-transform:uppercase">
    <button class="blue" onclick="let c=document.getElementById('fallbackCodeInput').value.trim().toUpperCase(); if(c){ mpesaCode=''; mpesaPaid=false; useFoundCode(c,'${custName}','','${amt}'); } else alert('Enter Code')">Use This Code</button>
  </div>`;
  box.innerHTML = html; box.scrollIntoView({behavior:'smooth'});
  let mpesaBox = document.getElementById('mpesaBox'); if(mpesaBox) mpesaBox.classList.remove('hidden'); return true;
}
function showUnusedMpesaList(){
  // *** ADDED - SPLIT FIX ONLY - if Split, use Remaining = Cart - Cash, not full Cart ***
  let tot = DB.cart.reduce((a,c)=>a+c.sell*c.qty,0);
  let mode=document.getElementById('payMode')?document.getElementById('payMode').value:'Cash';
  if(mode==='Split Cash + M-Pesa'){
    let cash=+document.getElementById('cashGiven').value||0;
    tot=Math.max(0, tot-cash);
  }
  let cust = getCurrentCustomerName();
  showMpesaFallback(tot, '', cust);
}
function renderPOS(){
  cleanupDemoPayment();
  if(!document.getElementById('posItems')||!me)return;
  let pd=document.getElementById('posDate');
  if(pd){ if(!pd.value)pd.value=new Date().toISOString().slice(0,10); if(!hasPerm('sell_other_date')){pd.disabled=true; document.getElementById('posDateNote').innerText='🔒 Your role cannot change sale date. Date = Today.';} else {pd.disabled=false; document.getElementById('posDateNote').innerText='✅ You can change sale date.';} }
  syncDropdown(document.getElementById('posStore'),DB.stores,currentLocation,null); document.getElementById('posStoreLabel').innerText=currentLocation;
  let pm=document.getElementById('payMode');
  if(pm && !Array.from(pm.options).some(o=>o.value=='Credit')){ let o=document.createElement('option'); o.value='Credit'; o.text='Credit - Pay Later'; pm.appendChild(o); }
  if(pm && !Array.from(pm.options).some(o=>o.value=='Split Cash + M-Pesa')){ let o=document.createElement('option'); o.value='Split Cash + M-Pesa'; o.text='Split - Cash + M-Pesa'; pm.appendChild(o); }
  let pc=document.getElementById('posCustomer'); if(pc){syncDropdown(pc,DB.customers.map(c=>c.name),pc.value||'Walk-in',null); if(!DB.customers.find(c=>c.name==pc.value))pc.value='Walk-in';}
  let sr=document.getElementById('posSalesRep'); if(sr){syncDropdown(sr,['None'].concat(DB.users.map(u=>u.full+' ('+u.u+')')),sr.value||(me.full?me.full+' ('+me.u+')':'None'),null);}
  let q=(document.getElementById('posSearch').value||'').toLowerCase().trim();
  if(!q){ document.getElementById('posItems').innerHTML=''; renderCart(); renderFloatList(); renderManualMpesaList(); renderMpesaSearchBox(); return; }
  let list=DB.items.filter(it=>{ return it.name.toLowerCase().includes(q)||(it.barcode||'').toLowerCase().includes(q); });
  document.getElementById('posItems').innerHTML = list.length ? list.map(it=>{
    let idx=DB.items.indexOf(it); let stHere=(it.stock&&it.stock[currentLocation])||0; let stTotal=Object.values(it.stock||{}).reduce((a,b)=>a+(+b||0),0);
    let stockTxt = stHere>0 ? `Stock in ${currentLocation}: ${stHere}` : `⚠️ 0 in ${currentLocation} | Total in all stores: ${stTotal}`;
    let btn = stHere>0 ? `<button class="green" onclick="addToCart(${idx})">+ Add</button>` : `<button style="background:#f59e0b;color:#fff;padding:8px 12px;border:none;border-radius:8px;cursor:pointer" onclick="alert('This item has 0 stock in ${currentLocation}.\\nTotal stock: ${stTotal}')">⚠️ 0 Stock - Check</button>`;
    let gross=getItemGross(it); let last=getItemLast(it); let priceTxt = last>0 ? `<b>${DB.biz.currency} ${gross}</b> <small>Gross</small><br><small>Last: ${DB.biz.currency} ${last}</small>` : `<b>${DB.biz.currency} ${gross}</b>`;
    return `<div style="display:flex;justify-content:space-between;padding:10px;border:1px solid #eee;border-radius:10px;margin:6px 0"><div><b>${it.name}</b><br><small>${stockTxt} | ${getTax(it.taxId).name} incl.</small></div><div>${priceTxt}<br>${btn}</div></div>`;
  }).join('') : `<p>No items found for "${q}". Total items in system: ${DB.items.length}</p>`;
  renderCart(); renderFloatList(); renderManualMpesaList(); renderMpesaSearchBox();
}
function addToCart(idx){let it=DB.items[idx]; let st=(it.stock&&it.stock[currentLocation])||0; let inC=DB.cart.find(c=>c.idx==idx); if(st<=(inC?inC.qty:0))return alert('Out of stock'); let gross=getItemGross(it); if(inC)inC.qty++; else DB.cart.push({idx,name:it.name,sell:gross,qty:1,taxId:it.taxId,buy:it.buy,cat:it.cat,dept:it.dept,priceLevel:'gross',grossPrice:gross,lastPrice:getItemLast(it)}); save();}
function changeQty(i,d){let c=DB.cart[i]; if(!c)return; c.qty+=d; if(c.qty<=0)DB.cart.splice(i,1); save();}
function removeFromCart(i){DB.cart.splice(i,1); save();}
function renderCart(){
  if(!DB.cart.length && mpesaCode){ mpesaCode=''; mpesaPaid=false; manualMpesaAmtConfirmed=0; }
  if(!document.getElementById('cart'))return; document.getElementById('cart').innerHTML=DB.cart.length?DB.cart.map((c,i)=>{let it=DB.items[c.idx]; let last=it?getItemLast(it):(c.lastPrice||0); let lvl=c.priceLevel||'gross'; let badge=lvl==='last' ? `<span style="background:#fef3c7;padding:2px 6px;border-radius:6px;font-size:11px">Last Price</span>` : `<span style="background:#dcfce7;padding:2px 6px;border-radius:6px;font-size:11px">Gross Price</span>`; let switchBtn=(last>0) ? ` <button onclick="toggleCartPrice(${i})" style="font-size:11px">${lvl==='last'?'↩ Use Gross':'💰 Use Last'}</button>` : ``; return `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #eee"><span>${c.name} x ${c.qty} ${badge}</span><span>${c.sell*c.qty} <button onclick="changeQty(${i},1)">+</button> <button onclick="changeQty(${i},-1)">-</button> <button class="red" onclick="removeFromCart(${i})">x</button>${switchBtn}</span></div>`}).join(''):'<p>Cart empty</p>'; let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); document.getElementById('cartTotal').innerText=DB.biz.currency+' '+tot; let lbl=document.getElementById('unusedAmtLabel'); if(lbl) lbl.innerText=tot; onCustomerChange(); updateChangeDisplay();}
function updateChangeDisplay(){
  let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); let mode=document.getElementById('payMode')?document.getElementById('payMode').value:'Cash'; let cash=+document.getElementById('cashGiven').value||0; let box=document.getElementById('changeDisplay'); if(!box)return;
  if(mode=='Split Cash + M-Pesa'){ if(!DB.cart.length){box.classList.add('hidden'); return;} let mpesaPart=Math.max(0, tot-cash); box.classList.remove('hidden'); document.getElementById('changeAmt').innerText=`Cash: ${cash} + M-Pesa: ${mpesaPart} = Total: ${tot}`; return; }
  if(mode!='Cash'||!DB.cart.length){box.classList.add('hidden'); return;} let ch=cash-tot; if(cash>0){box.classList.remove('hidden'); document.getElementById('changeAmt').innerText=ch>=0?DB.biz.currency+' '+ch+' - GIVE BACK': 'Still needed: '+DB.biz.currency+' '+Math.abs(ch);}else box.classList.add('hidden');
}
function closeMpesaModal(){document.getElementById('mpesaModal').classList.add('hidden'); document.getElementById('mpesaModal').style.display='none';}
async function sendMpesaPrompt(){
  mpesaPaid=false; mpesaCode=''; manualMpesaAmtConfirmed=0;
  let phone=document.getElementById('mpesaPhone').value.trim(); let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0);
  if(!DB.cart.length)return alert('Cart empty'); if(phone.startsWith('0'))phone='254'+phone.slice(1);
  let mode=document.getElementById('payMode').value; let cashPart = mode=='Split Cash + M-Pesa' ? (+document.getElementById('cashGiven').value||0) : 0; let mpesaAmount = mode=='Split Cash + M-Pesa' ? Math.max(1, Math.round(tot-cashPart)) : Math.round(tot);
  if(mode=='Split Cash + M-Pesa' && cashPart<=0) return alert('For Split: Enter Cash part first in Cash Given (e.g. 500), rest will be M-Pesa');
  if(mode=='Split Cash + M-Pesa' && cashPart>=tot) return alert('Cash already covers total. Use Cash mode.');
  splitMpesaAmount=mpesaAmount; document.getElementById('mpesaModal').classList.remove('hidden'); document.getElementById('mpesaModal').style.display='flex';
  document.getElementById('mpesaModalText').innerText='Sending STK to '+phone+' for KES '+mpesaAmount + (mode=='Split Cash + M-Pesa' ? ` (Cash ${cashPart} + M-Pesa ${mpesaAmount})` : '');
  document.getElementById('mpesaModalAmt').innerText=mpesaAmount; document.getElementById('mpesaModalPhone').innerText=phone;
  try{ let res=await fetch('/.netlify/functions/mpesa-stkpush',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone,amount:mpesaAmount,reference:'LATTIES-'+Date.now()})}); let data=await res.json(); mpesaCheckoutID=data.CheckoutRequestID||data.checkoutRequestID; if(!mpesaCheckoutID)throw new Error(data.errorMessage||data.error||'STK failed'); document.getElementById('mpesaModalText').innerText='✅ Prompt sent! Customer enter PIN.'; checkMpesaStatus(); }
  catch(e){ closeMpesaModal(); let cust = getCurrentCustomerName(); let ph = document.getElementById('mpesaPhone').value.trim(); let tot2 = DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); let mode2 = document.getElementById('payMode').value; let cash2 = mode2=='Split Cash + M-Pesa' ? (+document.getElementById('cashGiven').value||0) : 0; let amt2 = mode2=='Split Cash + M-Pesa' ? Math.max(1, Math.round(tot2-cash2)) : Math.round(tot2); if(!confirm('STK Failed for '+cust+'\nPhone: '+ph+'\nAmount: KES '+amt2+'\nError: '+e.message+'\n\nShow UNUSED M-Pesa of KES '+amt2+' to pick one?')){ alert('Use MANUAL M-Pesa below with code from customer SMS'); return; } showMpesaFallback(amt2, ph, cust); }
}
async function checkMpesaStatus(){
  let modalText=document.getElementById('mpesaModalText');
  for(let i=0;i<40;i++){ await new Promise(r=>setTimeout(r,3000)); try{ let res=await fetch('/.netlify/functions/mpesa-status?id='+mpesaCheckoutID); let d=await res.json(); if(modalText) modalText.innerText='Waiting for PIN... ('+(i+1)+'/40) Status: '+d.status; if(d.status=='PAID'){ mpesaCode=d.mpesaCode; mpesaPaid=true; manualMpesaAmtConfirmed=splitMpesaAmount||DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); closeMpesaModal(); let cust=getCurrentCustomerName(); let phone=getCurrentPhone(); let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); alert('✅ M-Pesa CONFIRMED!\n\nCustomer: '+cust+'\nPhone: '+phone+'\nCode: '+mpesaCode+'\nAmount: KES '+tot+'\n\nCompleting sale automatically...'); setTimeout(()=>{ try{ checkout(); }catch(e){ alert('M-Pesa confirmed but auto-checkout failed: '+e.message+' - Please click COMPLETE SALE'); } }, 500); return; } if(d.status=='FAILED'){ alert('❌ M-Pesa Failed / Cancelled for '+getCurrentCustomerName()+' - Use MANUAL M-Pesa below'); closeMpesaModal(); return; } }catch(e){ console.log('poll error',e); } }
  alert('⏰ Still waiting for '+getCurrentCustomerName()+'...\nCheck if you got SMS code, then use MANUAL M-Pesa with that code below.'); closeMpesaModal();
}
function confirmMpesaPayment(){if(!mpesaPaid)return alert('Not confirmed yet'); closeMpesaModal();}
// CORRECTION 2: saveManualMpesaOnly() REMOVED - button in index.html must also be deleted
function manualMpesaConfirm(){
  let code=(document.getElementById('manualMpesaCode').value||'').trim().toUpperCase();
  let phone=(document.getElementById('manualMpesaPhone').value||'').trim();
  let cust=(document.getElementById('manualMpesaCust').value||'').trim()||getCurrentCustomerName()||'Walk-in';
  let amt=+document.getElementById('manualMpesaAmt').value||0;
  let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0);
  let mode=document.getElementById('payMode')?.value||'M-Pesa';
  let cash=+document.getElementById('cashGiven').value||0;
  if(!code)return alert('Enter M-Pesa Code');
  if((DB.sales||[]).some(s=>(s.mpesaCode||'').toUpperCase()==code)) return alert('⛔ This M-Pesa Code '+code+' was ALREADY USED in a sale. Ask customer for a NEW code. You cannot reuse it.');
  if(!DB.cart.length) return alert('Cart empty');
  if(!amt) return alert('Enter M-Pesa Amount from customer SMS. Cannot confirm with 0.');
  // ===== NEW: BLOCK SHORT PAYMENT =====
  if(mode=='M-Pesa'){
    if(amt < tot){
      manualMpesaAmtConfirmed=0; mpesaPaid=false; mpesaCode='';
      return alert('❌ M-PESA SHORT!\n\nCart Total: KES '+tot+'\nM-Pesa Received: KES '+amt+'\nShort By: KES '+(tot-amt)+'\n\nAsk customer to send remaining KES '+(tot-amt)+' OR change to Split Cash + M-Pesa and enter Cash part.\n\nSale NOT completed.');
    }
    if(amt > tot){
      if(!confirm('⚠️ M-Pesa is MORE than total.\n\nTotal: KES '+tot+'\nM-Pesa: KES '+amt+'\nOver by: KES '+(amt-tot)+'\n\nContinue with this amount?')) return;
    }
  }
  if(mode=='Split Cash + M-Pesa'){
    if(cash<=0) return alert('Split: Enter Cash part first in Cash Given (e.g. 500), then Confirm M-Pesa for the rest.');
    if(cash>=tot) return alert('Cash already covers total. Use Cash mode.');
    let neededMpesa = tot - cash;
    if(amt < neededMpesa){
      manualMpesaAmtConfirmed=0; mpesaPaid=false; mpesaCode='';
      return alert('❌ SPLIT SHORT!\n\nTotal: KES '+tot+'\nCash Entered: KES '+cash+'\nM-Pesa Needed: KES '+neededMpesa+'\nM-Pesa Received: KES '+amt+'\nShort By: KES '+(neededMpesa-amt)+'\n\nAsk customer to send remaining KES '+(neededMpesa-amt)+' M-Pesa OR add more Cash.\n\nSale NOT completed.');
    }
    if(amt > neededMpesa){
      if(!confirm('⚠️ M-Pesa is MORE than needed for Split.\n\nTotal: KES '+tot+'\nCash: KES '+cash+'\nM-Pesa Needed: KES '+neededMpesa+'\nM-Pesa Received: KES '+amt+'\nOver by: KES '+(amt-neededMpesa)+'\n\nContinue?')) return;
    }
  }
  // ===== END NEW CHECK =====
  if(!confirm('CONFIRM M-PESA?\n\nCustomer: '+cust+'\nPhone: '+phone+'\nCode: '+code+'\nAmount: '+amt+'\nCart Total: '+tot+(mode=='Split Cash + M-Pesa' ? '\nCash: '+cash+' + M-Pesa Needed: '+(tot-cash) : '')))return;
  mpesaCode=code; mpesaPaid=true; manualMpesaAmtConfirmed=amt;
  DB.manualMpesa=DB.manualMpesa||[];
  if(!DB.manualMpesa.some(m=>(m.code||'').toUpperCase()==code)){ DB.manualMpesa.push({code,phone,customer:cust,amount:amt,cartTotal:tot,date:new Date().toLocaleString(),ts:Date.now(),cashier:me.u,store:currentLocation}); }
  saveSilent(); renderManualMpesaList();
  // CORRECTION 2: Confirm now SAVES to list AND completes payment - no second click on COMPLETE SALE
  alert('✅ Manual M-Pesa CONFIRMED! Completing sale now...\n\nCustomer: '+cust+'\nPhone: '+phone+'\nCode: '+code+'\nAmount: '+amt);
  if(DB.cart.length){ checkout(); } else { clearAllMpesaFields(); }
}
// ===== History list shows ONLY UNUSED - used codes are hidden =====
function renderManualMpesaList(){
  cleanupDemoPayment();
  let el=document.getElementById('manualMpesaList'); if(!el)return;
  let usedCodes = new Set((DB.sales||[]).map(s=>(s.mpesaCode||'').toUpperCase()));
  let unused = (DB.manualMpesa||[]).filter(m=>!usedCodes.has((m.code||'').toUpperCase()));
  if(!unused.length){ el.innerHTML='<div style="font-size:12px;color:#666;padding:6px">No UNUSED manual payments - all saved ones were already used in sales.</div>'; return; }
  el.innerHTML = '<b style="font-size:12px">UNUSED Manual Payments (can still use):</b>' + unused.slice(-5).map(m=>`<div style="font-size:12px;background:#ecfdf5;padding:6px;border-radius:8px;margin:4px 0">✅ ${m.code} | ${m.customer} | ${m.phone} | KES ${m.amount} | ${m.date} <button onclick="deleteManualMpesa('${m.code}')">🗑️ Delete</button></div>`).join('');
}
function deleteManualMpesa(code){
  if(!confirm('Delete manual payment '+code+' from list? This does NOT delete the sale if it was already used.')) return;
  DB.manualMpesa = (DB.manualMpesa||[]).filter(m=>(m.code||'').toUpperCase()!=code.toUpperCase());
  saveSilent(); renderManualMpesaList();
  alert('Deleted '+code+' from Manual list.');
}
function checkout(){
  if(!DB.cart.length)return alert('Cart empty');
  let mode=document.getElementById('payMode').value; let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); let cash=+document.getElementById('cashGiven').value||0; let cust=document.getElementById('posCustomer').value||'Walk-in'; let salesRep=document.getElementById('posSalesRep').value||'None'; let isCredit=(mode=='Credit'&&cust!='Walk-in'); let isSplit=(mode=='Split Cash + M-Pesa');
  if(!isCredit){
    if((mode=='M-Pesa'||isSplit)&&!mpesaPaid)return alert('M-Pesa not confirmed - Send STK or Manual Confirm first');
    if((mode=='M-Pesa'||isSplit)&&mpesaCode&&mpesaCode!='-'&&(DB.sales||[]).some(s=>(s.mpesaCode||'').toUpperCase()==mpesaCode.toUpperCase())) return alert('⛔ This M-Pesa Code '+mpesaCode+' was ALREADY USED. Use a new code.');
    // NEW: 2nd guard - even if mpesaPaid is true, amount must cover total
    if(mode=='M-Pesa' && manualMpesaAmtConfirmed>0 && manualMpesaAmtConfirmed < tot) return alert('❌ M-Pesa SHORT! Received KES '+manualMpesaAmtConfirmed+' but Total is KES '+tot+'. Short KES '+(tot-manualMpesaAmtConfirmed)+'. Sale blocked.');
    if(isSplit && manualMpesaAmtConfirmed>0 && (cash + manualMpesaAmtConfirmed) < tot) return alert('❌ SPLIT SHORT! Cash KES '+cash+' + M-Pesa KES '+manualMpesaAmtConfirmed+' = KES '+(cash+manualMpesaAmtConfirmed)+' but Total is KES '+tot+'. Short KES '+(tot-cash-manualMpesaAmtConfirmed)+'. Sale blocked.');
    if(isSplit && manualMpesaAmtConfirmed==0 && splitMpesaAmount>0 && (cash + splitMpesaAmount) < tot) return alert('❌ SPLIT SHORT! Cash + STK M-Pesa does not cover total. Sale blocked.');
    if(mode=='Cash'&&cash<tot)return alert('Cash less than total');
    if(isSplit && cash<=0) return alert('Split: Enter Cash part in Cash Given');
    if(isSplit && cash>=tot) return alert('Split: Cash already covers total');
    if(mode=='Credit'&&cust=='Walk-in')return alert('⛔ Credit needs a real customer');
  }
  // ASK PRINT OR NOT - after checks pass, before sale is saved. Auto-Print ON = no ask, just print.
  let _pr0=getPrinterSettings();
  if(_pr0.autoPrint){ window._wantPrint=true; }
  else { window._wantPrint=confirm('🖨️ PRINT RECEIPT?\n\nOK = YES - Checkout + Print Receipt\nCancel = NO - Checkout WITHOUT Receipt'); }
  let paidNow, owedNow, cashGivenForReceipt, mpesaPartForReceipt;
  if(isSplit){ let mpesaPart = tot - cash; paidNow = tot; owedNow = 0; cashGivenForReceipt = cash; mpesaPartForReceipt = mpesaPart; }
  else if(isCredit){ paidNow = Math.min(cash, tot); owedNow = tot - paidNow; cashGivenForReceipt = paidNow; mpesaPartForReceipt = 0; }
  else { paidNow = mode=='Cash' ? cash : tot; owedNow = 0; cashGivenForReceipt = mode=='Cash'?cash:tot; mpesaPartForReceipt = mode=='M-Pesa' ? tot : 0; }
  let saleDateStr=getPosDate(); let saleDateDisplay=saleDateStr+' '+new Date().toLocaleTimeString();
  let vat=0,ex=0; DB.cart.forEach(c=>{let s=splitInclusivePrice(c.sell*c.qty,c.taxId); ex+=s.ex; vat+=s.vat;});
  DB.cart.forEach(c=>{let it=DB.items[c.idx]; it.stock[currentLocation]=(it.stock[currentLocation]||0)-c.qty; DB.movements.unshift({date:saleDateDisplay,item:c.name,type:'Sale',qty:-c.qty,store:currentLocation,user:me.u,cat:it.cat,dept:it.dept});});
  let sale={no:'R'+Date.now().toString().slice(-6),date:saleDateDisplay,saleDate:saleDateStr,items:JSON.parse(JSON.stringify(DB.cart)),total:tot,exTotal:Math.round(ex),vatTotal:Math.round(vat),pay:mode,cashier:me.u,salesRep,store:currentLocation,customer:cust,mpesaCode:(mode=='M-Pesa'||isSplit)?mpesaCode:'-',cashGiven:cashGivenForReceipt,paid:paidNow,owed:owedNow,credit:isCredit,split:isSplit,splitCash:isSplit?cash:0,splitMpesa:isSplit?mpesaPartForReceipt:0,change:mode=='Cash'?(cash-tot):0};
  DB.sales.push(sale);
  if(cust!='Walk-in'){ let cu=DB.customers.find(x=>x.name==cust); if(cu){ cu.totalBought=(cu.totalBought||0)+tot; if(isCredit){ cu.totalPaid=(cu.totalPaid||0)+paidNow; cu.owed=(cu.owed||0)+owedNow; } else cu.totalPaid=(cu.totalPaid||0)+tot; } }
  audit('SALE',sale.no+' '+mode+' '+tot+' Paid:'+paidNow+' Owed:'+owedNow+' Date:'+saleDateStr+' Rep:'+salesRep);
  document.getElementById('rBizName').innerText=DB.biz.name; document.getElementById('rNo').innerText=sale.no; document.getElementById('rDate').innerText=sale.date; document.getElementById('rCashier').innerText=sale.cashier; document.getElementById('rRep').innerText=sale.salesRep; document.getElementById('rStore').innerText=sale.store; document.getElementById('rPay').innerText=sale.pay+(isCredit?' - CREDIT':'')+(isSplit?` - Cash ${sale.splitCash} + M-Pesa ${sale.splitMpesa}`:''); document.getElementById('rMpesaCode').innerText=sale.mpesaCode; document.getElementById('rCust').innerText=sale.customer; document.getElementById('rFooter').innerText=DB.biz.footer; document.getElementById('rItems').innerHTML=sale.items.map(i=>`<div style="display:flex;justify-content:space-between"><span>${i.name} x ${i.qty} ${i.priceLevel==='last'?'(Last Price)':''}</span><span>${i.sell*i.qty}</span></div>`).join(''); document.getElementById('rTotal').innerText=DB.biz.currency+' '+sale.total+' (VAT '+sale.vatTotal+')'; document.getElementById('rCash').innerText=sale.cashGiven+(isCredit?' (Owes: '+sale.owed+')':'')+(isSplit?` (Cash ${sale.splitCash} + M-Pesa ${sale.splitMpesa})`:''); document.getElementById('rChange').innerText=DB.biz.currency+' '+sale.change; document.getElementById('receipt').classList.remove('hidden');
  window._lastSaleForPrint = sale;
  // PRINTER: print only if user said YES, or Auto-Print is ON
  try{ if(window._wantPrint){ setTimeout(()=>{ printReceipt80(); }, 500); } }catch(e){}
  window._wantPrint=false;
  DB.cart=[]; clearAllMpesaFields(); splitMpesaAmount=0; document.getElementById('cashGiven').value=''; save();
  alert(isCredit?'✅ Credit Sale Complete! '+cust+'\nTotal: '+tot+'\nPaid Now: '+paidNow+'\nNow Owes: '+owedNow : isSplit ? `✅ Split Sale Complete!\nTotal: ${tot}\nCash: ${sale.splitCash}\nM-Pesa: ${sale.splitMpesa} (${sale.mpesaCode})` : '✅ Sale Complete! '+(sale.change>0?'\nBALANCE TO RETURN: '+sale.change:''));
}
function renderFloatList(){let el=document.getElementById('floatList'); if(!el)return; el.innerHTML='';}
function editFloat(i){let f=DB.floats[i]; let na=prompt('Edit Amount',f.amt); if(na===null)return; let nr=prompt('Edit Reason',f.reason); if(nr===null)return; f.amt=+na||0; f.reason=nr; save();}
function showFloatReceipt(t,a,r){document.getElementById('floatReceiptBody').innerHTML=`<b>${DB.biz.name}</b><br>${DB.biz.footer}<br><hr>Type: <b>FLOAT ${t}</b><br>Amount: <b>${a}</b><br>Reason: ${r}<br>Store: ${currentLocation}<br>By: ${me.u}<br>Date: ${new Date().toLocaleString()}<br><hr>Signature: ____`; document.getElementById('floatReceipt').classList.remove('hidden'); window._lastFloatForPrint={type:t,amt:a,reason:r};}
function floatIn(){let a=+document.getElementById('floatAmt').value||0,r=document.getElementById('floatReason').value||'Float IN'; if(!a)return alert('Enter amount'); DB.floats.push({type:'IN',amt:a,reason:r,date:new Date().toLocaleString(),store:currentLocation,user:me.u}); audit('FLOAT IN',a+' '+r); document.getElementById('floatAmt').value=''; document.getElementById('floatReason').value=''; save(); showFloatReceipt('IN',a,r);}
function floatOut(){let a=+document.getElementById('floatAmt').value||0,r=document.getElementById('floatReason').value||'Float OUT'; if(!a)return alert('Enter amount'); DB.floats.push({type:'OUT',amt:a,reason:r,date:new Date().toLocaleString(),store:currentLocation,user:me.u}); audit('FLOAT OUT',a+' '+r); document.getElementById('floatAmt').value=''; document.getElementById('floatReason').value=''; save(); showFloatReceipt('OUT',a,r);}

// ===== PRINTER SETTINGS + 80MM DIRECT PRINT - DROPDOWN VERSION =====
function getPrinterSettings(){
  let p = (DB.biz && DB.biz.printer) || {};
  return { name: p.name||'', width: p.width||'80mm', autoPrint: p.autoPrint===true, copies: p.copies||1 };
}
function renderPrinterSettings(){
  let p=getPrinterSettings();
  let n=document.getElementById('printerName');
  if(n){
    if(n.tagName==='SELECT'){
      let opts=[...n.options].map(o=>o.value);
      if(p.name && opts.includes(p.name)){ n.value=p.name; }
      else if(p.name){ n.value='Custom'; let c=document.getElementById('printerNameCustom'); if(c) c.value=p.name; }
      else { n.value=opts[0]||''; }
    } else {
      n.value=p.name;
    }
  }
  let w=document.getElementById('printerWidth'); if(w) w.value=p.width;
  let a=document.getElementById('printerAuto'); if(a) a.checked=p.autoPrint;
  let c=document.getElementById('printerCopies'); if(c) c.value=p.copies;
  let lbl=document.getElementById('printerSavedLabel'); if(lbl) lbl.innerText = p.name ? 'Saved printer: '+p.name+' | '+p.width+' | Auto: '+(p.autoPrint?'ON':'OFF') : 'No printer saved yet - choose from dropdown below';
}
function savePrinterSettings(){
  let el=document.getElementById('printerName');
  let sel=el?.value||'';
  let name='';
  if(el && el.tagName==='SELECT'){
    name = sel==='Custom' ? (document.getElementById('printerNameCustom')?.value||'').trim() : sel;
  } else {
    name = (sel||'').trim();
  }
  let width=document.getElementById('printerWidth')?.value||'80mm';
  let autoPrint=document.getElementById('printerAuto')?.checked||false;
  let copies=+(document.getElementById('printerCopies')?.value||1)||1;
  if(!DB.biz) DB.biz={};
  DB.biz.printer={name:name,width:width,autoPrint:autoPrint,copies:copies};
  if(typeof save==='function') save(); else if(typeof saveSilent==='function') saveSilent();
  renderPrinterSettings();
  alert('✅ Printer saved!\n\nPrinter: '+(name||'(will use Windows Default)')+'\nWidth: '+width+'\nAuto-Print: '+(autoPrint?'ON - receipt prints automatically after sale':'OFF - press Print button'));
}
function detectInstalledPrinters(){
  alert('This will open the Chrome printer picker.\n\nLook at the list - that is your installed printers.\nNote the exact name, close it, then pick that same name in the dropdown above and tap Save Printer.');
  testPrinter80();
}
function printVia80mmIframe(innerHtml){
  let pr=getPrinterSettings();
  let old=document.getElementById('print80Frame'); if(old) old.remove();
  let f=document.createElement('iframe'); f.id='print80Frame';
  f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(f);
  let doc=f.contentWindow.document;
  doc.open();
  doc.write('<html><head><title>Receipt</title><style>@page{size:'+pr.width+' auto;margin:0} *{box-sizing:border-box} body{width:'+pr.width+';margin:0;padding:4mm 2mm;font-family:monospace;font-size:12px;color:#000} .c{text-align:center} .r{display:flex;justify-content:space-between} hr{border:none;border-top:1px dashed #000;margin:4px 0}</style></head><body>'+innerHtml+'</body></html>');
  doc.close();
  setTimeout(()=>{ try{ f.contentWindow.focus(); f.contentWindow.print(); }catch(e){ window.print(); } setTimeout(()=>{ try{f.remove();}catch(e){} }, 1500); }, 350);
}
function printReceipt80(){
  let sale=window._lastSaleForPrint;
  if(!sale){
    // Fallback: read from on-screen receipt if no sale stored
    let rNo=document.getElementById('rNo')?.innerText||''; if(!rNo) return alert('No receipt to print - complete a sale first');
    let itemsHtml=document.getElementById('rItems')?.innerHTML||'';
    let html='<div class="c"><b>'+(DB.biz.name||'')+'</b><br>'+(DB.biz.footer||'')+'</div><hr>Receipt: '+rNo+'<br>Date: '+(document.getElementById('rDate')?.innerText||'')+'<br>Cashier: '+(document.getElementById('rCashier')?.innerText||'')+'<br>Store: '+(document.getElementById('rStore')?.innerText||'')+'<br>Customer: '+(document.getElementById('rCust')?.innerText||'')+'<br>Pay: '+(document.getElementById('rPay')?.innerText||'')+'<br>M-Pesa: '+(document.getElementById('rMpesaCode')?.innerText||'')+'<hr>'+itemsHtml+'<hr><div class="r"><b>TOTAL</b><b>'+(document.getElementById('rTotal')?.innerText||'')+'</b></div>Cash: '+(document.getElementById('rCash')?.innerText||'')+'<br>Change: '+(document.getElementById('rChange')?.innerText||'')+'<hr><div class="c">'+(DB.biz.footer||'')+'</div><br><br><br>';
    printVia80mmIframe(html); return;
  }
  let itemsHtml=sale.items.map(i=>'<div class="r"><span>'+i.name+' x '+i.qty+(i.priceLevel==='last'?' (Last)':'')+'</span><span>'+(i.sell*i.qty)+'</span></div>').join('');
  let html='<div class="c"><b>'+(DB.biz.name||'')+'</b><br>'+(DB.biz.footer||'')+'</div><hr>Receipt: <b>'+sale.no+'</b><br>Date: '+sale.date+'<br>Cashier: '+sale.cashier+'<br>Rep: '+sale.salesRep+'<br>Store: '+sale.store+'<br>Customer: '+sale.customer+'<br>Pay: '+sale.pay+(sale.credit?' - CREDIT':'')+(sale.split?(' - Cash '+sale.splitCash+' + M-Pesa '+sale.splitMpesa):'')+'<br>M-Pesa: '+sale.mpesaCode+'<hr>'+itemsHtml+'<hr><div class="r"><b>TOTAL</b><b>'+(DB.biz.currency||'KES')+' '+sale.total+' (VAT '+sale.vatTotal+')</b></div>Cash Given: '+sale.cashGiven+(sale.credit?(' (Owes: '+sale.owed+')'):'')+(sale.split?(' (Cash '+sale.splitCash+' + M-Pesa '+sale.splitMpesa+')'):'')+'<br>Change: '+(DB.biz.currency||'KES')+' '+sale.change+'<hr><div class="c">'+(DB.biz.footer||'')+'<br>*** THANK YOU ***</div><br><br><br>';
  printVia80mmIframe(html);
}
function printFloatReceipt80(){
  let f=window._lastFloatForPrint; if(!f) return alert('No float receipt to print');
  let html='<div class="c"><b>'+(DB.biz.name||'')+'</b><br>'+(DB.biz.footer||'')+'</div><hr>Type: <b>FLOAT '+f.type+'</b><br>Amount: <b>'+(DB.biz.currency||'KES')+' '+f.amt+'</b><br>Reason: '+f.reason+'<br>Store: '+currentLocation+'<br>By: '+(me&&me.u?me.u:'')+'<br>Date: '+new Date().toLocaleString()+'<hr>Signature: ____<br><br><br>';
  printVia80mmIframe(html);
}
function testPrinter80(){
  let html='<div class="c"><b>'+(DB.biz.name||'TEST')+'</b><br>'+(DB.biz.footer||'')+'</div><hr>TEST PRINT - 80mm<br>Printer: '+(getPrinterSettings().name||'Windows Default')+'<br>Date: '+new Date().toLocaleString()+'<hr>If this prints on your POS-80, setup is correct.<hr><div class="c">*** TEST OK ***</div><br><br>';
  printVia80mmIframe(html);
}