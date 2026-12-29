// ===== js/pos.js - CORRECTED - STRAY MARKER REMOVED + HEADER / CUSTOMER / FLOAT FIXED + 15MIN CLEAR + SEARCH DISAPPEAR =====
let mpesaCheckoutID='',mpesaCode='',mpesaPaid=false;
let splitMpesaAmount=0;
let manualMpesaAmtConfirmed=0;
let posPayPopup={cash:0,mpesa:0,card:0,other:0,voucher:0,points:0,cardRef:'',mpesaCodeInput:'',voucherNo:'',method:'Cash'};
// ===== STORE SETTINGS ENFORCEMENT - ADDED ONLY - Reads DB.storeSettings from Admin =====
function getStoreSettingsPOS(name){
  if(!DB.storeSettings) DB.storeSettings={};
  let n=name||currentLocation||'';
  if(!DB.storeSettings[n]) DB.storeSettings[n]={active:true,allowNegative:false,isPOS:true,till:''};
  return DB.storeSettings[n];
}
function posCheckStoreCanSell(loc){
  let s=getStoreSettingsPOS(loc||currentLocation);
  if(s.active===false) return {ok:false,msg:'⛔ This location is INACTIVE.\n'+(loc||currentLocation)+' cannot make any transaction.'};
  if(s.isPOS===false) return {ok:false,msg:'⛔ This location is NOT a Point of Sale.\n'+(loc||currentLocation)+' is a Store only - cashiers cannot sell from it.'};
  return {ok:true,st:s};
}
// ===== ITEM TYPE - DISCOUNT + ASSEMBLY - ADDED ONLY - DOES NOT TOUCH OTHER LOGIC =====
function posGetDiscountForItem(itemName){
  if(!DB.items) return null;
  let d=(DB.items||[]).find(x=>x.itemType==='Discount' && x.discountInfo && x.discountInfo.target===itemName);
  return d?d.discountInfo:null;
}
function posCalcDiscountForLine(c){
  let disc=posGetDiscountForItem(c.name);
  if(!disc) return {amt:0,desc:''};
  let line=c.sell*c.qty;
  let amt=0;
  if(disc.mode==='AMT') amt=(+disc.value||0)*c.qty;
  else amt=line*((+disc.value||0)/100);
  return {amt:Math.round(amt*100)/100,desc:'Item Discount ('+(disc.mode==='AMT'?'KES '+disc.value:'% '+disc.value)+')'};
}
function posDeductStockForSale(c,currentLoc,saleDateDisplay){
  let it=DB.items[c.idx]; if(!it) return;
  let t=it.itemType||'Stock Part';
  if(t==='Assembly' || t==='Linked Item' || t==='Rooms'){
    (it.components||[]).forEach(comp=>{
      let compItem=(DB.items||[]).find(x=>x.name===comp.name || (comp.barcode && x.barcode===comp.barcode));
      if(!compItem) return;
      let need=(+comp.qty||0)*c.qty;
      compItem.stock[currentLoc]=(compItem.stock[currentLoc]||0)-need;
      DB.movements.unshift({date:saleDateDisplay,item:compItem.name,type:'Sale - Component of '+it.name,qty:-need,store:currentLoc,user:me.u,cat:compItem.cat,dept:compItem.dept});
    });
    return;
  }
  it.stock[currentLoc]=(it.stock[currentLoc]||0)-c.qty;
  DB.movements.unshift({date:saleDateDisplay,item:c.name,type:'Sale',qty:-c.qty,store:currentLoc,user:me.u,cat:it.cat,dept:it.dept});
}
function posGetNextReceiptNo(){ if(!DB.lastReceiptNo){ let max=1000; (DB.sales||[]).forEach(s=>{ let n=parseInt(String(s.no||'').replace(/\D/g,'')); if(!isNaN(n)&&n>max) max=n; }); DB.lastReceiptNo=max; } DB.lastReceiptNo=+DB.lastReceiptNo+1; if(typeof saveSilent==='function') saveSilent(); return 'R'+DB.lastReceiptNo; }
function posGetHeldSales(){ if(!DB.heldSales) DB.heldSales=[]; return DB.heldSales; }
function posClearOldHolds(){ let now=Date.now(); let today=new Date().toISOString().slice(0,10); let before=(DB.heldSales||[]).length; DB.heldSales=(DB.heldSales||[]).filter(h=>{ if(!h.ts) return false; if((now-h.ts)>(24*60*60*1000)) return false; let d=String(h.date||'').slice(0,10); if(d&&d!==today) return false; return true; }); if((DB.heldSales||[]).length!==before && typeof saveSilent==='function') saveSilent(); }
function posHoldSale(){ if(!DB.cart.length) return alert('Cart empty - nothing to Hold'); let name=prompt('Hold Sale - Hold Name?\nExample: Mama Njoroge', getCurrentCustomerName()||''); if(name===null) return; posClearOldHolds(); let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); posGetHeldSales().push({id:Date.now(),holdNo:'H'+Date.now().toString().slice(-6),name:(name||'Customer').trim()||'Customer',customer:getCurrentCustomerName(),date:new Date().toISOString().slice(0,10),time:new Date().toLocaleString(),ts:Date.now(),items:JSON.parse(JSON.stringify(DB.cart)),total:tot,store:currentLocation,cashier:(typeof me!=='undefined'&&me)?me.u:''}); DB.cart=[]; clearAllMpesaFields(); splitMpesaAmount=0; let cg=document.getElementById('cashGiven'); if(cg) cg.value=''; if(typeof save==='function') save(); else if(typeof saveSilent==='function') saveSilent(); alert('✅ Sale HELD: '+(name||'Customer')+'\nTotal: KES '+tot+'\nCart cleared - serve next customer.\nClick Recall (F8) when they return.'); if(typeof renderPOS==='function') renderPOS(); }
function posRecallList(){ posClearOldHolds(); let list=posGetHeldSales(); let box=document.getElementById('posHeldListBox'); if(!box){ box=document.createElement('div'); box.id='posHeldListBox'; box.style.cssText='background:#fff;border:2px solid #111;border-radius:12px;padding:10px;margin-top:10px'; let cartEl=document.getElementById('cart'); if(cartEl&&cartEl.parentNode) cartEl.parentNode.appendChild(box); else document.body.appendChild(box); } if(box.style.display==='block'){ box.style.display='none'; return; } if(!list.length){ box.innerHTML='<b>↩️ Recall Sale (F8) - No Held Sales</b><br><small>Held sales auto-clear after 24h / end of day.</small><br><button onclick="document.getElementById(\'posHeldListBox\').style.display=\'none\'">Close</button>'; box.style.display='block'; return; } box.innerHTML='<b>↩️ Recall Sale (F8) - Held Sales ('+list.length+')</b><br>'+list.map(h=>`<div style="border:1px solid #ddd;border-radius:8px;padding:8px;margin:6px 0"><b>${h.holdNo} - ${h.name}</b> | ${h.time} | Items: ${h.items.length} | Total: <b>KES ${h.total}</b><br>Customer: ${h.customer} | Store: ${h.store}<br><button class="green" onclick="posRecallSale(${h.id})">↩️ Recall This</button> <button class="red" onclick="posDeleteHeld(${h.id})">🗑️ Delete Hold</button></div>`).join('')+'<button onclick="document.getElementById(\'posHeldListBox\').style.display=\'none\'">Close</button>'; box.style.display='block'; box.scrollIntoView({behavior:'smooth'}); }
function posRecallSale(id){ let h=(DB.heldSales||[]).find(x=>String(x.id)===String(id)); if(!h) return alert('Held sale not found - it may have expired after 24h'); if(DB.cart.length && !confirm('Cart has items already.\n\nAdd held items to current cart?\nOK = Add to cart\nCancel = Stop')) return; h.items.forEach(it=>{ let ex=DB.cart.find(c=>c.idx===it.idx && c.sell===it.sell); if(ex) ex.qty+=it.qty; else DB.cart.push(JSON.parse(JSON.stringify(it))); }); DB.heldSales=(DB.heldSales||[]).filter(x=>String(x.id)!==String(id)); if(typeof save==='function') save(); let box=document.getElementById('posHeldListBox'); if(box) box.style.display='none'; alert('✅ Recalled: '+h.name+'\nItems back in cart. Continue sale, then click Save.'); if(typeof renderPOS==='function') renderPOS(); else if(typeof renderCart==='function') renderCart(); }
function posDeleteHeld(id){ if(!confirm('Delete this Held Sale?')) return; DB.heldSales=(DB.heldSales||[]).filter(x=>String(x.id)!==String(id)); if(typeof save==='function') save(); posRecallList(); posRecallList(); }
function posUpdatePosHeader(){
  let next='R'+((+DB.lastReceiptNo||1000)+1);
  let r=document.getElementById('posRefNo'); if(r) r.value=next;
  let n=document.getElementById('posNextReceipt'); if(n) n.innerText=next;
  let u=document.getElementById('posUser'); if(u && typeof me!=='undefined' && me) u.value=me.u||'';
  let s=document.getElementById('posStation'); if(s) s.value=currentLocation||'DESKTOP';
  let hc=document.getElementById('posHeldCount'); if(hc){ let c=(DB.heldSales||[]).length; hc.innerText=c?('⏸️ Held: '+c):''; }
  let kgs=document.getElementById('posTotalKgs'); if(kgs){ let q=DB.cart.reduce((a,c)=>a+c.qty,0); kgs.innerText=q; }
  let pd=document.getElementById('posDate'); if(pd && !pd.value) pd.value=new Date().toISOString().slice(0,10);
  let st=document.getElementById('posStore');
  if(st && st.options.length===0){ let stores=(DB.stores&&DB.stores.length?DB.stores:[currentLocation||'LATTIES STORE']); stores.forEach(s2=>{ let o=document.createElement('option'); o.value=s2; o.text=s2; st.appendChild(o); }); }
  if(st) st.value=currentLocation||st.value;
  let sr=document.getElementById('posSalesRep');
  if(sr && sr.options.length===0){ let reps=['None'].concat((DB.users||[]).map(u2=>u2.full+' ('+u2.u+')')); reps.forEach(r2=>{ let o=document.createElement('option'); o.value=r2; o.text=r2; sr.appendChild(o); }); }
    if(sr && !sr.dataset.bound){ sr.dataset.bound='1'; sr.addEventListener('change',()=>{ sr.dataset.sel=sr.value; }); }
  if(sr && sr.dataset.sel) sr.value=sr.dataset.sel;
  else if(sr && typeof me!=='undefined' && me && me.full){ sr.value=me.full+' ('+me.u+')'; sr.dataset.sel=sr.value; }
  let pc=document.getElementById('posCustomer');
  if(pc && pc.options.length===0){ let opts=['Walk-in'].concat((DB.customers||[]).map(c=>c.name)); opts.forEach(c2=>{ let o=document.createElement('option'); o.value=c2; o.text=c2; pc.appendChild(o); }); }
  if(pc && !pc.value) pc.value='Walk-in';
  let nm=document.getElementById('posCustName'); if(nm && pc) nm.value=pc.value==='Walk-in'?'CASH SALE':pc.value;
  let ttl=document.getElementById('posCustNameTitle'); if(ttl && nm) ttl.innerText=nm.value||'CASH SALE';
}
function posShowPaymentPopup(){ if(!DB.cart.length) return alert('Cart empty'); posClearOldHolds(); let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); posPayPopup={cash:0,mpesa:0,card:0,other:0,voucher:0,points:0,cardRef:'',mpesaCodeInput:mpesaCode||'',voucherNo:'',method:'Cash'}; let old=document.getElementById('posPayPopup'); if(old) old.remove(); let div=document.createElement('div'); div.id='posPayPopup'; div.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:10px'; div.innerHTML=`<div style="background:#eef2f7;width:100%;max-width:560px;border-radius:8px;overflow:hidden;max-height:92vh;overflow:auto"><div style="display:flex;justify-content:space-between;align-items:center;background:#2e4a7a;color:#fff;padding:10px"><h3 style="margin:0;color:#fff">Payment Method</h3><button onclick="posClosePaymentPopup()" style="font-size:18px;background:#dc2626">✖️</button></div><div style="padding:12px"><p style="font-size:12px;color:#666;margin:4px 0">Receipt will be: <b>${'R'+((+DB.lastReceiptNo||1000)+1)}</b> | Customer: <b>${getCurrentCustomerName()}</b></p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0"><button onclick="posPaySetMethod('Cash')" style="padding:12px;border:2px solid #111;border-radius:6px;font-weight:900;background:#fff;color:#111">💵 Cash</button><button onclick="posPaySetMethod('Split')" style="padding:12px;border:2px solid #f59e0b;border-radius:6px;font-weight:900;background:#fff;color:#111">💵📱 Split Cash + M-Pesa</button><button onclick="posPaySetMethod('M-Pesa')" style="padding:12px;border:2px solid #059669;border-radius:6px;font-weight:900;background:#fff;color:#111">📱 MPESA / EAZZY PAY</button><button onclick="posPaySetMethod('Card')" style="padding:12px;border:2px solid #2563eb;border-radius:6px;font-weight:900;background:#fff;color:#111">💳 Credit Card</button><button onclick="posPaySetMethod('Credit')" style="padding:12px;border:2px solid #dc2626;border-radius:6px;font-weight:900;background:#fff;color:#111">🧾 Credit Note</button><button onclick="posPaySetMethod('Other')" style="padding:12px;border:2px solid #666;border-radius:6px;font-weight:900;background:#fff;color:#111">🏦 Other Methods</button><button onclick="posPaySetMethod('Voucher')" style="padding:12px;border:2px solid #7c3aed;border-radius:6px;font-weight:900;background:#fff;color:#111">🎁 Gift Voucher</button><button onclick="posPaySetMethod('Points')" style="padding:12px;border:2px solid #eab308;border-radius:6px;font-weight:900;background:#fff;color:#111">⭐ Redeem Points</button><button onclick="posPaySetMethod('Layway')" style="padding:12px;border:2px solid #f59e0b;border-radius:6px;font-weight:900;background:#fff;color:#111">📦 Layway Deposit</button></div><div id="posPayMethodBox" style="background:#fff;border-radius:6px;padding:10px;border:1px solid #b8c4d6"></div><div style="margin-top:10px"><label>Cash Given</label><input id="posPayCash" type="number" placeholder="Cash amount" oninput="posPayCalc()" style="width:100%"><label>M-Pesa Amount</label><input id="posPayMpesaAmt" type="number" placeholder="M-Pesa amount" oninput="posPayCalc()" style="width:100%"><label>Card Amount</label><input id="posPayCardAmt" type="number" placeholder="Card amount" oninput="posPayCalc()" style="width:100%"><label>Other / Voucher Amount</label><input id="posPayOtherAmt" type="number" placeholder="Other / Voucher amount" oninput="posPayCalc()" style="width:100%"><label>Loyalty Card: Card Number</label><input id="posPayLoyaltyCard" placeholder="Card Number = Phone No." style="width:100%"><label>Customer Name</label><input id="posPayCustName" value="${getCurrentCustomerName()}" style="width:100%"></div><div style="background:#dbeafe;border-radius:6px;padding:10px;margin-top:10px;font-weight:900">TOTAL SALES: <span id="posPayTotal">KES ${tot}</span><br>AMOUNT TENDERED: <span id="posPayTendered">KES 0</span><br>CHANGE: <span id="posPayChange">KES 0</span><br><small id="posPayHint">Split allowed: Cash + M-Pesa together.</small></div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button onclick="posHoldSale();posClosePaymentPopup()" style="flex:1;padding:12px;background:#2e4a7a;color:#fff;border:none;border-radius:6px;font-weight:900">⏸️ Hold Sale</button><button onclick="posPayLayaway()" style="flex:1;padding:12px;background:#2e4a7a;color:#fff;border:none;border-radius:6px;font-weight:900">📦 LayAway</button><button onclick="posPayFinish('EndSale')" style="flex:1;padding:12px;background:#2e4a7a;color:#fff;border:none;border-radius:6px;font-weight:900">✅ End Sale</button><button onclick="posPayFinish('Invoice')" style="flex:1;padding:12px;background:#2e4a7a;color:#fff;border:none;border-radius:6px;font-weight:900">🧾 Invoice</button><button onclick="posPayFinish('Bill')" style="flex:1;padding:12px;background:#2e4a7a;color:#fff;border:none;border-radius:6px;font-weight:900">🧾 Bill</button></div><p style="font-size:11px;color:#666">Split: type Cash + M-Pesa both. Card: enter Ref No. MPESA: use PUSH or enter Code from SMS.</p></div></div>`; document.body.appendChild(div); posPaySetMethod('Cash'); posPayCalc(); }
function posClosePaymentPopup(){ let el=document.getElementById('posPayPopup'); if(el) el.remove(); }
function posPaySetMethod(m){ posPayPopup.method=m; let box=document.getElementById('posPayMethodBox'); if(!box) return; let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); if(m==='Cash'){ box.innerHTML='<b>💵 Cash</b><br>Enter Cash Given below. Change shows automatically.'; } else if(m==='Split'){ box.innerHTML='<b>💵📱 Split Cash + M-Pesa</b><br>Enter BOTH below:<br>Cash in <b>Cash Given</b> + M-Pesa in <b>M-Pesa Amount</b>.<br>Example: Total 120 → Cash 50 + M-Pesa 70.<br><small>If M-Pesa, use PUSH or enter Code from SMS.</small>'; } else if(m==='M-Pesa'){ box.innerHTML=`<b>📱 MPESA / EAZZY PAY</b><br>Phone: <input id="posPayMpesaPhone" placeholder="0705..." value="${getCurrentPhone()}" style="width:100%"><br><button class="green" onclick="posPayMpesaPush()" style="margin-top:6px">📲 PROMPT (STK) - Send Prompt</button><br><br>OR Manual - Enter Code from SMS:<br><input id="posPayMpesaCode" placeholder="e.g. QK..." value="${mpesaCode||''}" style="width:100%;text-transform:uppercase"><br><button onclick="posPayUseMpesaCode()" style="margin-top:6px">✅ Use This Code (Manual)</button><br><button onclick="showUnusedMpesaList();posClosePaymentPopup()" style="margin-top:6px">📋 Show UNUSED M-Pesa - Same Amount</button><br><small>Total for MPESA: KES ${tot}</small>`; } else if(m==='Card'){ box.innerHTML='<b>💳 Credit Card</b><br>Enter Card Ref No.:<br><input id="posPayCardRef" placeholder="Enter Card Ref No. *" style="width:100%"><br><small>Ref is required for Card sales. Enter Card Amount below.</small>'; } else if(m==='Credit'){ box.innerHTML='<b>🧾 Credit Note - Pay Later</b><br>Customer must NOT be Walk-in. Sale goes to Customer debt. You can enter part-payment in Cash Given.'; } else if(m==='Other'){ box.innerHTML='<b>🏦 Other Methods - Bank / Cheque</b><br>Enter Ref No.:<br><input id="posPayOtherRef" placeholder="Bank / Cheque Ref No." style="width:100%">'; } else if(m==='Voucher'){ box.innerHTML='<b>🎁 Gift Voucher</b><br>Enter Voucher No.:<br><input id="posPayVoucherNo" placeholder="Voucher No." style="width:100%">'; } else if(m==='Points'){ box.innerHTML='<b>⭐ Redeem Points</b><br>Enter Loyalty Card Number above. Points will be checked from Loyalty.'; } else if(m==='Layway'){ box.innerHTML='<b>📦 Layway Deposit</b><br>Enter Deposit in Cash / M-Pesa boxes. Balance remains as Layaway.'; } }
function posPayCalc(){ let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); let cash=+document.getElementById('posPayCash')?.value||0; let mpesa=+document.getElementById('posPayMpesaAmt')?.value||0; let card=+document.getElementById('posPayCardAmt')?.value||0; let other=+document.getElementById('posPayOtherAmt')?.value||0; let tendered=cash+mpesa+card+other; let change=Math.max(0, tendered-tot); let t=document.getElementById('posPayTendered'); if(t) t.innerText='KES '+tendered; let ch=document.getElementById('posPayChange'); if(ch) ch.innerText='KES '+change; let hint=document.getElementById('posPayHint'); if(hint) hint.innerText = tendered<tot ? 'Still needed: KES '+(tot-tendered) : (tendered>tot ? 'Give back Change: KES '+change : 'Exact - Ready for End Sale ✅'); }
function posPayMpesaPush(){ let phone=document.getElementById('posPayMpesaPhone')?.value||getCurrentPhone(); let cash=+document.getElementById('posPayCash')?.value||0; let phEl=document.getElementById('mpesaPhone'); if(phEl) phEl.value=phone; let modeEl=document.getElementById('payMode'); if(modeEl) modeEl.value=(cash>0?'Split Cash + M-Pesa':'M-Pesa'); let cg=document.getElementById('cashGiven'); if(cg) cg.value=cash; sendMpesaPrompt(); }
function posPayUseMpesaCode(){ let code=(document.getElementById('posPayMpesaCode')?.value||'').trim().toUpperCase(); if(!code) return alert('Enter M-Pesa Code'); let amt=+document.getElementById('posPayMpesaAmt')?.value||0; let cust=document.getElementById('posPayCustName')?.value||getCurrentCustomerName(); let phone=document.getElementById('posPayMpesaPhone')?.value||getCurrentPhone(); let codeEl=document.getElementById('manualMpesaCode'); if(codeEl) codeEl.value=code; let phEl=document.getElementById('manualMpesaPhone'); if(phEl) phEl.value=phone; let cuEl=document.getElementById('manualMpesaCust'); if(cuEl) cuEl.value=cust; let amEl=document.getElementById('manualMpesaAmt'); if(amEl) amEl.value=amt||''; posPayPopup.mpesaCodeInput=code; alert('✅ Code picked: '+code+'\nNow click Confirm Manual M-Pesa in POS, or End Sale will use it.'); }
function posPayLayaway(){ alert('📦 LayAway: Enter Deposit in Cash / M-Pesa, then End Sale. Balance stays as Layaway (Credit). Use Credit mode for Layaway.'); posPaySetMethod('Credit'); }
function posPayFinish(kind){ let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); let cash=+document.getElementById('posPayCash')?.value||0; let mpesaAmt=+document.getElementById('posPayMpesaAmt')?.value||0; let cardAmt=+document.getElementById('posPayCardAmt')?.value||0; let otherAmt=+document.getElementById('posPayOtherAmt')?.value||0; let tendered=cash+mpesaAmt+cardAmt+otherAmt; let cust=document.getElementById('posPayCustName')?.value||getCurrentCustomerName(); let cardRef=document.getElementById('posPayCardRef')?.value||''; let otherRef=document.getElementById('posPayOtherRef')?.value||''; let voucherNo=document.getElementById('posPayVoucherNo')?.value||''; let loyaltyCard=document.getElementById('posPayLoyaltyCard')?.value||''; let mpesaCodeInput=document.getElementById('posPayMpesaCode')?.value||posPayPopup.mpesaCodeInput||mpesaCode||''; let method=posPayPopup.method||'Cash'; let custEl=document.getElementById('posCustomer'); if(custEl && cust) custEl.value=cust; if(method==='Card' && cardAmt>0 && !cardRef) return alert('❌ Card needs Ref No. Enter Card Ref No.'); if(method==='Card' && cardAmt<=0 && tendered<tot) return alert('Enter Card Amount'); if(method==='Credit' && cust==='Walk-in') return alert('⛔ Credit needs a real customer, not Walk-in'); if(method==='Split'){ if(cash<=0) return alert('Split: Enter Cash part in Cash Given'); if(mpesaAmt<=0) return alert('Split: Enter M-Pesa part in M-Pesa Amount'); if((cash+mpesaAmt)<tot) return alert('❌ Split SHORT! Cash '+cash+' + M-Pesa '+mpesaAmt+' = '+(cash+mpesaAmt)+' but Total is '+tot); } if(method!=='Credit' && method!=='Layway' && tendered<tot) return alert('❌ Short payment.\nTotal: KES '+tot+'\nTendered: KES '+tendered+'\nShort: KES '+(tot-tendered)); let payModeEl=document.getElementById('payMode'); let cashEl=document.getElementById('cashGiven'); if(mpesaAmt>0 && cash>0){ if(payModeEl) payModeEl.value='Split Cash + M-Pesa'; if(cashEl) cashEl.value=cash; } else if(mpesaAmt>0){ if(payModeEl) payModeEl.value='M-Pesa'; if(cashEl) cashEl.value=0; } else if(cardAmt>0){ if(payModeEl) payModeEl.value='Card'; if(cashEl) cashEl.value=cardAmt; } else if(method==='Credit' || method==='Layway'){ if(payModeEl) payModeEl.value='Credit'; if(cashEl) cashEl.value=cash; } else if(otherAmt>0){ if(payModeEl) payModeEl.value='Other'; if(cashEl) cashEl.value=otherAmt; } else { if(payModeEl) payModeEl.value='Cash'; if(cashEl) cashEl.value=cash; } if(mpesaAmt>0){ if(mpesaCodeInput){ mpesaCode=mpesaCodeInput; mpesaPaid=true; manualMpesaAmtConfirmed=mpesaAmt; } else if(!mpesaPaid){ return alert('MPESA: Use PROMPT or enter Code from SMS first.'); } } window._posCardRef=cardRef||otherRef||voucherNo||''; window._posPayKind=kind; window._posLoyaltyCard=loyaltyCard; posClosePaymentPopup(); checkout(); }
function getPosDate(){let el=document.getElementById('posDate'); if(!el||!el.value)return new Date().toISOString().slice(0,10); return el.value;}
function getCurrentCustomerName(){ return document.getElementById('posCustomer')?.value || 'Walk-in'; }
function getCurrentPhone(){ return document.getElementById('mpesaPhone')?.value||''; }
function clearAllMpesaFields(){ mpesaCode=''; mpesaPaid=false; manualMpesaAmtConfirmed=0; ['manualMpesaCode','manualMpesaPhone','manualMpesaCust','manualMpesaAmt','mpesaPhone','mpesaSearchInput'].forEach(id=>{ let el=document.getElementById(id); if(el) el.value=''; }); }
function getItemGross(it){ return +it.grossPrice||+it.sell||0; }
function getItemLast(it){ return +it.lastPrice||0; }
function toggleCartPrice(i){ let c=DB.cart[i]; if(!c) return; let it=DB.items[c.idx]; if(!it) return; let gross=getItemGross(it); let last=getItemLast(it); if(!last||last<=0) return alert('No Last Price for '+c.name); if(last>=gross) return alert('Last Price must be lower than Gross Price'); if(c.priceLevel==='last'){ c.priceLevel='gross'; c.sell=gross; } else { c.priceLevel='last'; c.sell=last; } save(); }
function normalizePhoneForSearch(p){ let d=String(p||'').replace(/\D/g,''); if(d.startsWith('254') && d.length==12) d='0'+d.slice(3); if(d.length==9) d='0'+d; return d; }
function phoneLast9(p){ let d=String(p||'').replace(/\D/g,''); return d.slice(-9); }
function matchesPhoneOrCode(entryCode, entryPhone, query){ let q=String(query||'').trim().toUpperCase().replace(/\s/g,''); if(!q) return false; let code=String(entryCode||'').toUpperCase().trim(); let phoneNorm=normalizePhoneForSearch(entryPhone); let qPhoneNorm=normalizePhoneForSearch(q); let qLast9=phoneLast9(q); let entryLast9=phoneLast9(phoneLast9(entryPhone)); if(code && (code===q || code.includes(q) || q.includes(code))) return true; if(entryPhone && /\d/.test(q)){ if(phoneNorm===qPhoneNorm) return true; if(entryLast9 && qLast9 && entryLast9===qLast9) return true; if(phoneNorm && qPhoneNorm && (phoneNorm.includes(qPhoneNorm) || qPhoneNorm.includes(phoneNorm))) return true; } return false; }
function cleanupDemoPayment(){ try{ if(typeof DB==='undefined' || !DB.manualMpesa) return; let before=DB.manualMpesa.length; DB.manualMpesa=DB.manualMpesa.filter(m=>String(m.code||'').toUpperCase().trim()!=='UKQAS3A2P7'); if(DB.manualMpesa.length!==before){ if(typeof saveSilent==='function') saveSilent(); } }catch(e){ console.log('cleanup demo',e); } }
function getMpesaContainerEntries(){ let now=Date.now(); let usedCodes={}; (DB.sales||[]).forEach(s=>{ let c=(s.mpesaCode||'').toUpperCase(); if(c && c!=='-') usedCodes[c]=s.no; }); function parseMpesaTime(m){ if(m.ts && !isNaN(+m.ts)) return +m.ts; let d=Date.parse(m.date||''); if(!isNaN(d)) return d; let p=String(m.date||'').match(/(\d+)\/(\d+)\/(\d+)/); if(p) return new Date(p[3],p[1]-1,p[2]).getTime(); return now; } let list=[]; (DB.manualMpesa||[]).forEach(m=>{ let code=(m.code||'').toUpperCase(); if(!code || code==='UKQAS3A2P7') return; let t=parseMpesaTime(m); if((now - t) > (24*60*60*1000)) return; let saleNo=usedCodes[code]||''; list.push({code:code,phone:m.phone||'',customer:m.customer||'Walk-in',amount:m.amount||0,date:m.date||'',ts:t,used:!!saleNo,saleNo:saleNo}); }); (DB.sales||[]).forEach(s=>{ let code=(s.mpesaCode||'').toUpperCase(); if(!code || code==='-' || code==='UKQAS3A2P7') return; if(list.some(x=>x.code===code)) return; let t=parseMpesaTime({date:s.date,ts:0}); if((now - t) > (24*60*60*1000)) return; list.push({code:code,phone:'',customer:s.customer||'Walk-in',amount:s.total||0,date:s.date||'',ts:t,used:true,saleNo:s.no}); }); list.sort((a,b)=>b.ts-a.ts); return list; }
function toggleMpesaContainer(){ let el=document.getElementById('mpesaDayContainerBox'); if(!el) return; if(el.style.display==='none' || !el.style.display){ renderMpesaDayContainer(); el.style.display='block'; el.scrollIntoView({behavior:'smooth'}); } else { el.style.display='none'; } }
function renderMpesaDayContainer(){ let box=document.getElementById('mpesaDayContainerBox'); if(!box) return; let list=getMpesaContainerEntries(); let used=list.filter(m=>m.used); let unused=list.filter(m=>!m.used); let cartTot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); let mode=document.getElementById('payMode')?document.getElementById('payMode').value:'Cash'; let cashGiven=+document.getElementById('cashGiven').value||0; let remaining=(mode==='Split Cash + M-Pesa') ? Math.max(0, cartTot-cashGiven) : cartTot; let html=`<div style="background:#fff;border:2px solid #7c3aed;border-radius:12px;padding:10px;margin-top:10px"><b>📦 Todays M-Pesa Messages - All Paid Today</b><br><small>Auto-hides after 24 hours. USED = attached to Sale No. UNUSED = can still be used.</small><br><small>Total Today: ${list.length} | ✅ USED: ${used.length} | 🟢 UNUSED: ${unused.length}</small><br><small>Cart: KES ${cartTot} ${mode==='Split Cash + M-Pesa' ? `| Cash Entered: ${cashGiven} | Remaining for M-Pesa: KES ${remaining}` : ''}</small><br><button onclick="renderMpesaDayContainer()">🔄 Refresh</button><br><br>`; html+=`<b style="color:#059669">🟢 UNUSED - Can Use (${unused.length})</b><br>`; if(!unused.length){ html+=`<div style="font-size:12px;color:#666;padding:6px">No UNUSED M-Pesa today. Enter code from SMS below, or use Confirm Manual M-Pesa.</div>`; } else { unused.forEach(m=>{ let mins=Math.max(0,Math.round((Date.now()-m.ts)/60000)); let isMatch=Math.abs((+m.amount||0)-remaining)<1; html+=`<div style="background:${isMatch?'#dcfce7':'#ecfdf5'};padding:10px;border-radius:8px;margin:6px 0;border:2px solid ${isMatch?'#059669':'#059669'}"><b style="font-size:14px">${m.customer}</b> | 📞 ${m.phone||'no phone'}<br>Code: <b>${m.code}</b> | Amount: <b>KES ${m.amount}</b> | ${m.date} | ${mins} mins ago<br>${isMatch?`<b style="color:#059669">✅ MATCHES Remaining KES ${remaining}</b><br>`:``}<button class="green" style="margin-top:6px" onclick="useFoundCode('${m.code}','${m.customer}','${m.phone||''}','${m.amount}')">✅ Use This - ${m.customer} (${m.phone||'no phone'})</button></div>`; }); } html+=`<hr><b style="color:#666">✅ USED - Already Attached To Sale (${used.length})</b><br>`; if(!used.length){ html+=`<div style="font-size:12px;color:#666;padding:6px">No USED M-Pesa yet today.</div>`; } else { used.forEach(m=>{ html+=`<div style="background:#f3f4f6;padding:8px;border-radius:8px;margin:4px 0;border:1px solid #ddd;font-size:12px">🔒 ${m.code} | ${m.customer} | ${m.phone} | KES ${m.amount} | Sale: <b>${m.saleNo}</b> | ${m.date}</div>`; }); } html+=`</div>`; box.innerHTML=html; box.style.display='block'; }
function openContainerForFallback(){ let box=document.getElementById('mpesaDayContainerBox'); if(box){ renderMpesaDayContainer(); box.style.display='block'; box.scrollIntoView({behavior:'smooth'}); } return true; }
function onPayModeChange(){let m=document.getElementById('payMode').value; let b=document.getElementById('mpesaBox'); if(b){ if(m=='M-Pesa'||m=='Split Cash + M-Pesa')b.classList.remove('hidden'); else b.classList.add('hidden'); } onCustomerChange(); updateChangeDisplay();}
function onCustomerChange(){
  let cust=document.getElementById('posCustomer')?.value||'Walk-in';
  let nm=document.getElementById('posCustName'); if(nm) nm.value=(cust==='Walk-in'?'CASH SALE':cust);
  let ttl=document.getElementById('posCustNameTitle'); if(ttl) ttl.innerText=nm?nm.value:'CASH SALE';
  let modeEl=document.getElementById('payMode'); let mode=modeEl?.value; let note=document.getElementById('creditNote');
  if(cust!='Walk-in' && mode=='Cash' && window._lastPosCust=='Walk-in'){ if(modeEl) modeEl.value='Credit'; mode='Credit'; onPayModeChange(); }
  window._lastPosCust=cust; if(!note)return;
  if(cust!='Walk-in'&&mode=='Credit'){note.innerText='✅ Credit: '+cust+' - Receipt WITHOUT payment. Added to debt. You can also enter part-payment in Cash Given.'; note.style.color='#059669';}
  else if(cust!='Walk-in'){note.innerText='Customer: '+cust+' - Change Pay Mode to Credit if she is NOT paying now.';}
  else if(mode=='Credit'){note.innerText='⚠️ Credit needs a real customer, not Walk-in.'; note.style.color='#dc2626';}
  else if(mode=='Split Cash + M-Pesa'){note.innerText='Split: Enter Cash part in Cash Given, rest will be M-Pesa STK.'; note.style.color='#059669';}
  else {note.innerText='Walk-in: Payment REQUIRED before sale.'; note.style.color='#dc2626';}
}
async function searchMpesaByCode(){ cleanupDemoPayment(); let input=(document.getElementById('mpesaSearchInput')?.value||'').trim().toUpperCase(); let out=document.getElementById('mpesaSearchResult'); if(!out) return; if(!input){ out.innerHTML='<p style="color:red">Enter M-Pesa Code (e.g. QK...) or Phone (e.g. 0705...)</p>'; return; } out.innerHTML='🔍 Searching...'; let foundSales=(DB.sales||[]).filter(s=> matchesPhoneOrCode(s.mpesaCode||'', s.phone||'', input)); let foundManual=(DB.manualMpesa||[]).filter(m=> matchesPhoneOrCode(m.code||'', m.phone||'', input)); if(foundSales.length || foundManual.length){ let html=`<div style="background:#ecfdf5;padding:8px;border-radius:8px">✅ Found LOCALLY for <b>${input}</b> - by Code OR Phone</div>`; foundSales.forEach(s=>{ html+=`<div style="font-size:12px;border-bottom:1px solid #ddd;padding:6px">🧾 SALE ${s.no} | Customer: ${s.customer} | Amount: ${s.total} | Code: ${s.mpesaCode}<br><button onclick="useFoundCode('${s.mpesaCode}','${s.customer}')">↩ Use This Code</button></div>`; }); foundManual.forEach(m=>{ html+=`<div style="font-size:12px;border-bottom:1px solid #ddd;padding:6px">📱 MANUAL | Customer: ${m.customer} | Phone: ${m.phone} | Amount: ${m.amount} | Code: ${m.code} | Date: ${m.date}<br><button onclick="useFoundCode('${m.code}','${m.customer}','${m.phone}','${m.amount}')">↩ Use This Code</button></div>`; }); out.innerHTML=html; return; } out.innerHTML=`<div style="background:#fee2e2;padding:8px;border-radius:8px">❌ No payment found for <b>${input}</b> in this shop.<br>Try the other one: if you searched by Phone, try Code from SMS, and vice versa.<br>Ask customer for M-Pesa CODE from SMS.</div>`; }
function useFoundCode(code, cust, phone, amt){ mpesaCode=''; mpesaPaid=false; manualMpesaAmtConfirmed=0; let codeEl=document.getElementById('manualMpesaCode'); let phoneEl=document.getElementById('manualMpesaPhone'); let custEl=document.getElementById('manualMpesaCust'); let amtEl=document.getElementById('manualMpesaAmt'); if(codeEl) codeEl.value=code||''; if(phoneEl) phoneEl.value=phone||''; if(custEl) custEl.value=cust||''; if(amtEl) amtEl.value=amt||''; alert('✅ Picked:\nCustomer: '+(cust||'')+'\nPhone: '+(phone||'')+'\nCode: '+code+'\nAmount: '+(amt||'')+'\n\nNow click Confirm Manual M-Pesa'); if(codeEl) codeEl.scrollIntoView({behavior:'smooth'}); }
function renderMpesaSearchBox(){ let box=document.getElementById('mpesaBox'); if(!box) return; if(document.getElementById('mpesaSearchBox')) return; let div=document.createElement('div'); div.id='mpesaSearchBox'; div.style.cssText='background:#eff6ff;border:2px solid #2563eb;border-radius:12px;padding:10px;margin-top:10px'; div.innerHTML=`<b>🔍 Search M-Pesa by Code / Phone</b><br><input id="mpesaSearchInput" placeholder="e.g. QK123ABC or 0705002409" style="text-transform:uppercase"><button class="blue" onclick="searchMpesaByCode()">🔍 Search</button><br><button style="background:#7c3aed;color:#fff;padding:8px 12px;border:none;border-radius:8px;cursor:pointer;margin-top:6px" onclick="toggleMpesaContainer()">📦 Todays M-Pesa Messages - USED + UNUSED</button><br><button style="background:#f59e0b;color:#fff;padding:8px 12px;border:none;border-radius:8px;cursor:pointer;margin-top:6px" onclick="showUnusedMpesaList()">📋 Show UNUSED M-Pesa - Same Amount (KES <span id="unusedAmtLabel"></span>)</button><div id="mpesaDayContainerBox" style="display:none"></div><div id="mpesaSearchResult"></div>`; box.appendChild(div); }
function showMpesaFallback(amount, phone, custName){ cleanupDemoPayment(); let now = Date.now(); let usedCodes = new Set((DB.sales||[]).map(s=>(s.mpesaCode||'').toUpperCase())); if(mpesaCode && usedCodes.has(mpesaCode.toUpperCase())){ mpesaCode=''; mpesaPaid=false; manualMpesaAmtConfirmed=0; } let amt = amount; if(!amt || amt<=0) amt = DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); if(!custName) custName = getCurrentCustomerName(); let lbl=document.getElementById('unusedAmtLabel'); if(lbl) lbl.innerText=amt; let parseTime = (m)=>{ let t=m.ts || Date.parse(m.date) || now; if(!m.ts && isNaN(Date.parse(m.date))){ let p=(m.date||'').match(/(\d+)\/(\d+)\/(\d+)/); if(p) t=new Date(p[3],p[2]-1,p[1]).getTime(); } return t; }; let matches = (DB.manualMpesa||[]).filter(m=>{ let isUnused = !usedCodes.has((m.code||'').toUpperCase()); let sameAmt = Math.abs((+m.amount||0) - amt) < 1; let d=new Date(parseTime(m)); let n=new Date(now); let isToday = d.getFullYear()==n.getFullYear() && d.getMonth()==n.getMonth() && d.getDate()==n.getDate(); m._minsAgo = Math.round((now-parseTime(m))/60000); return isUnused && sameAmt && isToday; }); matches.sort((a,b)=>(parseTime(b)-parseTime(a))); let box = document.getElementById('mpesaSearchResult'); if(!box){ alert('M-Pesa search box not found - switch Pay Mode to M-Pesa first'); return false; } let html = `<div style="background:#fef3c7;border:2px solid #f59e0b;padding:10px;border-radius:10px"><b>📋 UNUSED M-Pesa - Same Amount KES ${amt}</b><br>Cart: KES ${amt} | Customer in POS: ${custName}<br><small>Only UNUSED + Amount = KES ${amt} + TODAY. Pick by Name or Phone.</small><br><button onclick="clearAllMpesaFields();alert('✅ Cleared - all M-Pesa fields are now blank.');">🧹 Clear All M-Pesa Fields</button><br><br>`; if(!matches.length){ html += `<div style="background:#fff;padding:8px;border-radius:8px">❌ No UNUSED payment of <b>KES ${amt}</b> found TODAY.<br><br>To test: Enter a NEW payment below, then click Show UNUSED again.<br><br><b>Fix:</b> Ask customer to show SMS → Type Code below, OR save it in Manual first:</div>`; } else { html += `<b>✅ Found ${matches.length} UNUSED payment(s) of KES ${amt} - Pick one:</b><br>`; matches.forEach(m=>{ let nameTxt = m.customer || 'Walk-in'; let phoneTxt = m.phone ? m.phone : '<i style="color:red">No phone saved</i>'; html += `<div style="background:#fff;padding:10px;border-radius:8px;margin:6px 0;border:2px solid #059669"><b style="font-size:14px">${nameTxt}</b> | 📞 ${phoneTxt}<br>Code: <b>${m.code}</b> | Amount: <b>KES ${m.amount}</b> | ${m.date} | ${m._minsAgo} mins ago<br><button class="green" style="margin-top:6px" onclick="useFoundCode('${m.code}','${nameTxt}','${m.phone||''}','${m.amount}')">✅ Use This - ${nameTxt} (${m.phone||'no phone'})</button></div>`; }); } html += `<br><b>Or enter NEW Code from SMS:</b><br><input id="fallbackCodeInput" placeholder="e.g. QK..." style="text-transform:uppercase"><button class="blue" onclick="let c=document.getElementById('fallbackCodeInput').value.trim().toUpperCase(); if(c){ mpesaCode=''; mpesaPaid=false; useFoundCode(c,'${custName}','','${amt}'); } else alert('Enter Code')">Use This Code</button></div>`; box.innerHTML = html; box.scrollIntoView({behavior:'smooth'}); let mpesaBox = document.getElementById('mpesaBox'); if(mpesaBox) mpesaBox.classList.remove('hidden'); return true; }
function showUnusedMpesaList(){
  let tot = DB.cart.reduce((a,c)=>a+c.sell*c.qty,0);
  let mode=document.getElementById('payMode')?document.getElementById('payMode').value:'Cash';
  if(mode==='Split Cash + M-Pesa'){ let cash=+document.getElementById('cashGiven').value||0; tot=Math.max(0, tot-cash); }
  let cust = getCurrentCustomerName();
  showMpesaFallback(tot, '', cust);
}
function renderPOS(){
  cleanupDemoPayment(); posClearOldHolds();
  if(!document.getElementById('posItems')||!me)return;
  let pd=document.getElementById('posDate');
  if(pd){ if(!pd.value)pd.value=new Date().toISOString().slice(0,10); let note=document.getElementById('posDateNote'); if(!hasPerm('sell_other_date')){pd.disabled=true; if(note) note.innerText='🔒 Your role cannot change sale date. Date = Today.';} else {pd.disabled=false; if(note) note.innerText='✅ You can change sale date.';} }
  let storeEl=document.getElementById('posStore'); if(storeEl && typeof syncDropdown==='function') syncDropdown(storeEl,DB.stores,currentLocation,null);
  let lbl=document.getElementById('posStoreLabel'); if(lbl) lbl.innerText=currentLocation;
  posUpdatePosHeader();
  let pm=document.getElementById('payMode');
  if(pm && !Array.from(pm.options).some(o=>o.value=='Credit')){ let o=document.createElement('option'); o.value='Credit'; o.text='Credit - Pay Later'; pm.appendChild(o); }
  if(pm && !Array.from(pm.options).some(o=>o.value=='Split Cash + M-Pesa')){ let o=document.createElement('option'); o.value='Split Cash + M-Pesa'; o.text='Split - Cash + M-Pesa'; pm.appendChild(o); }
  let pc=document.getElementById('posCustomer');
  if(pc && typeof syncDropdown==='function'){ let list=['Walk-in'].concat((DB.customers||[]).map(c=>c.name)); let keep=pc.value||'Walk-in'; if(!list.includes(keep)) keep='Walk-in'; syncDropdown(pc,list,keep,null); }
  let sr=document.getElementById('posSalesRep'); if(sr && typeof syncDropdown==='function'){syncDropdown(sr,['None'].concat((DB.users||[]).map(u=>u.full+' ('+u.u+')')),sr.value||(me.full?me.full+' ('+me.u+')':'None'),null);}
  let q=(document.getElementById('posSearch').value||'').toLowerCase().trim();
  if(!q){ let pi=document.getElementById('posItems'); if(pi) pi.innerHTML=''; renderCart(); renderFloatList(); renderManualMpesaList(); renderMpesaSearchBox(); return; }
  let exact=DB.items.filter(it=> (it.name||'').toLowerCase().trim()===q || (it.barcode||'').toLowerCase().trim()===q);
  let starts=DB.items.filter(it=> (it.name||'').toLowerCase().startsWith(q) || (it.barcode||'').toLowerCase().startsWith(q));
  let toAdd=null;
  if(exact.length===1) toAdd=exact[0];
  else if(starts.length===1 && q.length>=1) toAdd=starts[0];
  if(toAdd){ let idx=DB.items.indexOf(toAdd); let el=document.getElementById('posSearch'); if(el) el.value=''; addToCart(idx); return; }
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
function addToCart(idx){
  let _chk=posCheckStoreCanSell(currentLocation); if(!_chk.ok) return alert(_chk.msg);
  let it=DB.items[idx]; if(!it) return;
  let st=(it.stock&&it.stock[currentLocation])||0;
  let inC=DB.cart.find(c=>c.idx==idx);
  let _allowNeg=getStoreSettingsPOS(currentLocation).allowNegative===true;
  if(!_allowNeg && st<=(inC?inC.qty:0))return alert('Out of stock');
  let gross=getItemGross(it);
  if(inC)inC.qty++; else DB.cart.push({idx,name:it.name,sell:gross,qty:1,taxId:it.taxId,buy:it.buy,cat:it.cat,dept:it.dept,priceLevel:'gross',grossPrice:gross,lastPrice:getItemLast(it)});
  let se=document.getElementById('posSearch'); if(se) se.value='';
  let pi=document.getElementById('posItems'); if(pi) pi.innerHTML='';
  save();
}
function changeQty(i,d){let c=DB.cart[i]; if(!c)return; c.qty+=d; if(c.qty<=0)DB.cart.splice(i,1); save();}
function removeFromCart(i){DB.cart.splice(i,1); save();}
function renderCart(){
  if(!DB.cart.length && mpesaCode){ mpesaCode=''; mpesaPaid=false; manualMpesaAmtConfirmed=0; }
  if(!document.getElementById('cart'))return;
  document.getElementById('cart').innerHTML=DB.cart.length?DB.cart.map((c,i)=>{
    let it=DB.items[c.idx];
    let code=(it&&it.barcode)||(it&&it.code)||('IT-'+(c.idx+1));
    let uom=(it&&it.uom)||(it&&it.unit)||'pcs';
    let taxName='VAT 16%';
    try{ if(it&&it.taxId) taxName=getTax(it.taxId).name||taxName; }catch(e){}
    let stockHere=(it&&it.stock&&it.stock[currentLocation])||0;
    let last=it?getItemLast(it):(c.lastPrice||0);
    let lvl=c.priceLevel||'gross';
    let switchBtn=(last>0) ? `<button onclick="toggleCartPrice(${i})" style="font-size:11px;padding:2px 6px">${lvl==='last'?'Use Gross':'Use Last'}</button>` : '';
    return `<div class="cart-row"><span>${code}</span><span><b>${c.name}</b> ${lvl==='last'?'<small>(Last)</small>':'<small>(Gross)</small>'} ${switchBtn}</span><span>${uom}</span><span><button onclick="changeQty(${i},-1)">-</button> <b>${c.qty}</b> <button onclick="changeQty(${i},1)">+</button></span><span>${taxName}</span><span>${c.sell}</span><span><b>${c.sell*c.qty}</b></span><span>${currentLocation} (${stockHere})</span><span><button class="red" onclick="removeFromCart(${i})" style="padding:2px 8px">x</button></span></div>`;
  }).join(''):'<p>Cart empty</p>';
  let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0);
  let ct=document.getElementById('cartTotal'); if(ct) ct.innerText=DB.biz.currency+' '+tot;
  let lbl=document.getElementById('unusedAmtLabel'); if(lbl) lbl.innerText=tot;
  posUpdatePosHeader(); onCustomerChange(); updateChangeDisplay();
}
function updateChangeDisplay(){
  let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); let mode=document.getElementById('payMode')?document.getElementById('payMode').value:'Cash'; let cash=+document.getElementById('cashGiven').value||0; let box=document.getElementById('changeDisplay'); if(!box)return;
  if(mode=='Split Cash + M-Pesa'){ if(!DB.cart.length){box.classList.add('hidden'); return;} let mpesaPart=Math.max(0, tot-cash); box.classList.remove('hidden'); let ca=document.getElementById('changeAmt'); if(ca) ca.innerText=`Cash: ${cash} + M-Pesa: ${mpesaPart} = Total: ${tot}`; return; }
  if(mode!='Cash'||!DB.cart.length){box.classList.add('hidden'); return;} let ch=cash-tot; if(cash>0){box.classList.remove('hidden'); let ca=document.getElementById('changeAmt'); if(ca) ca.innerText=ch>=0?DB.biz.currency+' '+ch+' - GIVE BACK': 'Still needed: '+DB.biz.currency+' '+Math.abs(ch);}else box.classList.add('hidden');
}
function closeMpesaModal(){let m=document.getElementById('mpesaModal'); if(m){m.classList.add('hidden'); m.style.display='none';}}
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
  if(mode=='M-Pesa'){
    if(amt < tot){ manualMpesaAmtConfirmed=0; mpesaPaid=false; mpesaCode=''; return alert('❌ M-PESA SHORT!\n\nCart Total: KES '+tot+'\nM-Pesa Received: KES '+amt+'\nShort By: KES '+(tot-amt)+'\n\nAsk customer to send remaining KES '+(tot-amt)+' OR change to Split Cash + M-Pesa and enter Cash part.\n\nSale NOT completed.'); }
    if(amt > tot){ if(!confirm('⚠️ M-Pesa is MORE than total.\n\nTotal: KES '+tot+'\nM-Pesa: KES '+amt+'\nOver by: KES '+(amt-tot)+'\n\nContinue with this amount?')) return; }
  }
  if(mode=='Split Cash + M-Pesa'){
    if(cash<=0) return alert('Split: Enter Cash part first in Cash Given (e.g. 500), then Confirm M-Pesa for the rest.');
    if(cash>=tot) return alert('Cash already covers total. Use Cash mode.');
    let neededMpesa = tot - cash;
    if(amt < neededMpesa){ manualMpesaAmtConfirmed=0; mpesaPaid=false; mpesaCode=''; return alert('❌ SPLIT SHORT!\n\nTotal: KES '+tot+'\nCash Entered: KES '+cash+'\nM-Pesa Needed: KES '+neededMpesa+'\nM-Pesa Received: KES '+amt+'\nShort By: KES '+(neededMpesa-amt)+'\n\nAsk customer to send remaining KES '+(neededMpesa-amt)+' M-Pesa OR add more Cash.\n\nSale NOT completed.'); }
    if(amt > neededMpesa){ if(!confirm('⚠️ M-Pesa is MORE than needed for Split.\n\nTotal: KES '+tot+'\nCash: KES '+cash+'\nM-Pesa Needed: KES '+neededMpesa+'\nM-Pesa Received: KES '+amt+'\nOver by: KES '+(amt-neededMpesa)+'\n\nContinue?')) return; }
  }
  if(!confirm('CONFIRM M-PESA?\n\nCustomer: '+cust+'\nPhone: '+phone+'\nCode: '+code+'\nAmount: '+amt+'\nCart Total: '+tot+(mode=='Split Cash + M-Pesa' ? '\nCash: '+cash+' + M-Pesa Needed: '+(tot-cash) : '')))return;
  mpesaCode=code; mpesaPaid=true; manualMpesaAmtConfirmed=amt;
  DB.manualMpesa=DB.manualMpesa||[];
  if(!DB.manualMpesa.some(m=>(m.code||'').toUpperCase()==code)){ DB.manualMpesa.push({code,phone,customer:cust,amount:amt,cartTotal:tot,date:new Date().toLocaleString(),ts:Date.now(),cashier:me.u,store:currentLocation}); }
  saveSilent(); renderManualMpesaList();
  alert('✅ Manual M-Pesa CONFIRMED! Completing sale now...\n\nCustomer: '+cust+'\nPhone: '+phone+'\nCode: '+code+'\nAmount: '+amt);
  if(DB.cart.length){ checkout(); } else { clearAllMpesaFields(); }
}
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
  let _chk2=posCheckStoreCanSell(currentLocation); if(!_chk2.ok) return alert(_chk2.msg);
  let _allowNeg2=getStoreSettingsPOS(currentLocation).allowNegative===true;
  if(!_allowNeg2){ for(let _c of DB.cart){ let _it=DB.items[_c.idx]; let _st=(_it&&_it.stock&&_it.stock[currentLocation])||0; if(_st < _c.qty) return alert('❌ Not enough '+_c.name+' in '+currentLocation+': '+_st+', needed '+_c.qty+'\n\nTick Sell Negative Stocks in Admin for this location to allow negative sale.'); } }
  let mode=document.getElementById('payMode').value; let tot=DB.cart.reduce((a,c)=>a+c.sell*c.qty,0); let cash=+document.getElementById('cashGiven').value||0; let cust=document.getElementById('posCustomer').value||'Walk-in'; let salesRep=document.getElementById('posSalesRep').value||'None'; let isCredit=(mode=='Credit'&&cust!='Walk-in'); let isSplit=(mode=='Split Cash + M-Pesa');
  if(!isCredit){
    if((mode=='M-Pesa'||isSplit)&&!mpesaPaid)return alert('M-Pesa not confirmed - Send STK or Manual Confirm first');
    if((mode=='M-Pesa'||isSplit)&&mpesaCode&&mpesaCode!='-'&&(DB.sales||[]).some(s=>(s.mpesaCode||'').toUpperCase()==mpesaCode.toUpperCase())) return alert('⛔ This M-Pesa Code '+mpesaCode+' was ALREADY USED. Use a new code.');
    if(mode=='M-Pesa' && manualMpesaAmtConfirmed>0 && manualMpesaAmtConfirmed < tot) return alert('❌ M-Pesa SHORT! Received KES '+manualMpesaAmtConfirmed+' but Total is KES '+tot+'. Short KES '+(tot-manualMpesaAmtConfirmed)+'. Sale blocked.');
    if(isSplit && manualMpesaAmtConfirmed>0 && (cash + manualMpesaAmtConfirmed) < tot) return alert('❌ SPLIT SHORT! Cash KES '+cash+' + M-Pesa KES '+manualMpesaAmtConfirmed+' = KES '+(cash+manualMpesaAmtConfirmed)+' but Total is KES '+tot+'. Short KES '+(tot-cash-manualMpesaAmtConfirmed)+'. Sale blocked.');
    if(isSplit && manualMpesaAmtConfirmed==0 && splitMpesaAmount>0 && (cash + splitMpesaAmount) < tot) return alert('❌ SPLIT SHORT! Cash + STK M-Pesa does not cover total. Sale blocked.');
    if(mode=='Cash'&&cash<tot)return alert('Cash less than total');
    if(isSplit && cash<=0) return alert('Split: Enter Cash part in Cash Given');
    if(isSplit && cash>=tot) return alert('Split: Cash already covers total');
    if(mode=='Credit'&&cust=='Walk-in')return alert('⛔ Credit needs a real customer');
  }
  let _pr0=getPrinterSettings();
  if(_pr0.autoPrint){ window._wantPrint=true; }
  else { window._wantPrint=confirm('🖨️ PRINT RECEIPT?\n\nOK = YES - Checkout + Print Receipt\nCancel = NO - Checkout WITHOUT Receipt'); }
  let paidNow, owedNow, cashGivenForReceipt, mpesaPartForReceipt;
  if(isSplit){ let mpesaPart = tot - cash; paidNow = tot; owedNow = 0; cashGivenForReceipt = cash; mpesaPartForReceipt = mpesaPart; }
  else if(isCredit){ paidNow = Math.min(cash, tot); owedNow = tot - paidNow; cashGivenForReceipt = paidNow; mpesaPartForReceipt = 0; }
  else { paidNow = mode=='Cash' ? cash : tot; owedNow = 0; cashGivenForReceipt = mode=='Cash'?cash:tot; mpesaPartForReceipt = mode=='M-Pesa' ? tot : 0; }
  let saleDateStr=getPosDate(); let saleDateDisplay=saleDateStr+' '+new Date().toLocaleTimeString();
  let vat=0,ex=0; DB.cart.forEach(c=>{let s=splitInclusivePrice(c.sell*c.qty,c.taxId); ex+=s.ex; vat+=s.vat;});
  DB.cart.forEach(c=>{ let d=posCalcDiscountForLine(c); c.discountAmt=d.amt; c.discountDesc=d.desc; });
  let discountTotal=DB.cart.reduce((a,c)=>a+(c.discountAmt||0),0);
  if(discountTotal>0){ tot=tot-discountTotal; if(isCredit){ owedNow=tot-paidNow; } if(isSplit){ mpesaPartForReceipt=tot-cash; paidNow=tot; } else if(!isCredit){ paidNow=mode=='Cash'?cash:tot; } }
  DB.cart.forEach(c=>{ posDeductStockForSale(c,currentLocation,saleDateDisplay); });
  let sale={no:posGetNextReceiptNo(),date:saleDateDisplay,saleDate:saleDateStr,items:JSON.parse(JSON.stringify(DB.cart)),total:tot,exTotal:Math.round(ex),vatTotal:Math.round(vat),pay:mode,cashier:me.u,salesRep,store:currentLocation,customer:cust,mpesaCode:(mode=='M-Pesa'||isSplit)?mpesaCode:'-',cashGiven:cashGivenForReceipt,paid:paidNow,owed:owedNow,credit:isCredit,split:isSplit,splitCash:isSplit?cash:0,splitMpesa:isSplit?mpesaPartForReceipt:0,change:mode=='Cash'?(cash-tot):0,cardRef:window._posCardRef||'',payKind:window._posPayKind||'EndSale',loyaltyCard:window._posLoyaltyCard||'',discountTotal:discountTotal,till:(getStoreSettingsPOS(currentLocation).till||'')};
  DB.sales.push(sale);
  if(cust!='Walk-in'){ let cu=DB.customers.find(x=>x.name==cust); if(cu){ cu.totalBought=(cu.totalBought||0)+tot; if(isCredit){ cu.totalPaid=(cu.totalPaid||0)+paidNow; cu.owed=(cu.owed||0)+owedNow; } else cu.totalPaid=(cu.totalPaid||0)+tot; } }
  audit('SALE',sale.no+' '+mode+' '+tot+' Paid:'+paidNow+' Owed:'+owedNow+' Date:'+saleDateStr+' Rep:'+salesRep+' CardRef:'+(window._posCardRef||''));
  document.getElementById('rBizName').innerText=DB.biz.name; document.getElementById('rNo').innerText=sale.no; document.getElementById('rDate').innerText=sale.date; document.getElementById('rCashier').innerText=sale.cashier; document.getElementById('rRep').innerText=sale.salesRep; document.getElementById('rStore').innerText=sale.store; document.getElementById('rPay').innerText=sale.pay+(isCredit?' - CREDIT':'')+(isSplit?` - Cash ${sale.splitCash} + M-Pesa ${sale.splitMpesa}`:'')+(sale.cardRef?` - Ref: ${sale.cardRef}`:''); document.getElementById('rMpesaCode').innerText=sale.mpesaCode; document.getElementById('rCust').innerText=sale.customer; document.getElementById('rFooter').innerText=DB.biz.footer; document.getElementById('rItems').innerHTML=sale.items.map(i=>`<div style="display:flex;justify-content:space-between"><span>${i.name} x ${i.qty} ${i.priceLevel==='last'?'(Last Price)':''}</span><span>${i.sell*i.qty}</span></div>`+((i.discountAmt>0)?`<div style="display:flex;justify-content:space-between;font-style:italic"><span>&nbsp;&nbsp;${i.discountDesc||'Item Discount'}</span><span>-${i.discountAmt}</span></div>`:``)).join(''); document.getElementById('rTotal').innerText=DB.biz.currency+' '+sale.total+' (VAT '+sale.vatTotal+')'; document.getElementById('rCash').innerText=sale.cashGiven+(isCredit?' (Owes: '+sale.owed+')':'')+(isSplit?` (Cash ${sale.splitCash} + M-Pesa ${sale.splitMpesa})`:''); document.getElementById('rChange').innerText=DB.biz.currency+' '+sale.change; document.getElementById('receipt').classList.remove('hidden');
  window._lastSaleForPrint = sale;
  try{ if(window._wantPrint){ setTimeout(()=>{ printReceipt80(); }, 500); } }catch(e){}
  window._wantPrint=false; window._posCardRef=''; window._posPayKind=''; window._posLoyaltyCard='';
  DB.cart=[]; clearAllMpesaFields(); splitMpesaAmount=0; document.getElementById('cashGiven').value=''; save();
  alert(isCredit?'✅ Credit Sale Complete! '+cust+'\nTotal: '+tot+'\nPaid Now: '+paidNow+'\nNow Owes: '+owedNow : isSplit ? `✅ Split Sale Complete!\nTotal: ${tot}\nCash: ${sale.splitCash}\nM-Pesa: ${sale.splitMpesa} (${sale.mpesaCode})` : '✅ Sale Complete! '+(sale.change>0?'\nBALANCE TO RETURN: '+sale.change:''));
}
function renderFloatList(){let el=document.getElementById('floatList'); if(!el)return; el.innerHTML='';}
function editFloat(i){let f=DB.floats[i]; let na=prompt('Edit Amount',f.amt); if(na===null)return; let nr=prompt('Edit Reason',f.reason); if(nr===null)return; f.amt=+na||0; f.reason=nr; save();}
function showFloatReceipt(t,a,r){document.getElementById('floatReceiptBody').innerHTML=`<b>${DB.biz.name}</b><br>${DB.biz.footer}<br><hr>Type: <b>FLOAT ${t}</b><br>Amount: <b>${a}</b><br>Reason: ${r}<br>Store: ${currentLocation}<br>By: ${me.u}<br>Date: ${new Date().toLocaleString()}<br><hr>Signature: ____`; document.getElementById('floatReceipt').classList.remove('hidden'); window._lastFloatForPrint={type:t,amt:a,reason:r};}
function floatIn(){let a=+document.getElementById('floatAmt').value||0,r=document.getElementById('floatReason').value||'Float IN'; if(!a)return alert('Enter amount'); if(!DB.floats) DB.floats=[]; DB.floats.push({type:'IN',amt:a,reason:r,date:new Date().toLocaleString(),store:currentLocation,user:(typeof me!=='undefined'&&me?me.u:'')}); if(typeof audit==='function') audit('FLOAT IN',a+' '+r); document.getElementById('floatAmt').value=''; document.getElementById('floatReason').value=''; if(typeof save==='function') save(); showFloatReceipt('IN',a,r);}
function floatOut(){let a=+document.getElementById('floatAmt').value||0,r=document.getElementById('floatReason').value||'Float OUT'; if(!a)return alert('Enter amount'); if(!DB.floats) DB.floats=[]; DB.floats.push({type:'OUT',amt:a,reason:r,date:new Date().toLocaleString(),store:currentLocation,user:(typeof me!=='undefined'&&me?me.u:'')}); if(typeof audit==='function') audit('FLOAT OUT',a+' '+r); document.getElementById('floatAmt').value=''; document.getElementById('floatReason').value=''; if(typeof save==='function') save(); showFloatReceipt('OUT',a,r);}
function getPrinterSettings(){ let p = (DB.biz && DB.biz.printer) || {}; return { name: p.name||'', width: p.width||'80mm', autoPrint: p.autoPrint===true, copies: p.copies||1 }; }
function renderPrinterSettings(){ let p=getPrinterSettings(); let n=document.getElementById('printerName'); if(n){ if(n.tagName==='SELECT'){ let opts=[...n.options].map(o=>o.value); if(p.name && opts.includes(p.name)){ n.value=p.name; } else if(p.name){ n.value='Custom'; let c=document.getElementById('printerNameCustom'); if(c) c.value=p.name; } else { n.value=opts[0]||''; } } else { n.value=p.name; } } let w=document.getElementById('printerWidth'); if(w) w.value=p.width; let a=document.getElementById('printerAuto'); if(a) a.checked=p.autoPrint; let c=document.getElementById('printerCopies'); if(c) c.value=p.copies; let lbl=document.getElementById('printerSavedLabel'); if(lbl) lbl.innerText = p.name ? 'Saved printer: '+p.name+' | '+p.width+' | Auto: '+(p.autoPrint?'ON':'OFF') : 'No printer saved yet - choose from dropdown below'; }
function savePrinterSettings(){ let el=document.getElementById('printerName'); let sel=el?.value||''; let name=''; if(el && el.tagName==='SELECT'){ name = sel==='Custom' ? (document.getElementById('printerNameCustom')?.value||'').trim() : sel; } else { name = (sel||'').trim(); } let width=document.getElementById('printerWidth')?.value||'80mm'; let autoPrint=document.getElementById('printerAuto')?.checked||false; let copies=+(document.getElementById('printerCopies')?.value||1)||1; if(!DB.biz) DB.biz={}; DB.biz.printer={name:name,width:width,autoPrint:autoPrint,copies:copies}; if(typeof save==='function') save(); else if(typeof saveSilent==='function') saveSilent(); renderPrinterSettings(); alert('✅ Printer saved!\n\nPrinter: '+(name||'(will use Windows Default)')+'\nWidth: '+width+'\nAuto-Print: '+(autoPrint?'ON - receipt prints automatically after sale':'OFF - press Print button')); }
function detectInstalledPrinters(){ alert('This will open the Chrome printer picker.\n\nLook at the list - that is your installed printers.\nNote the exact name, close it, then pick that same name in the dropdown above and tap Save Printer.'); testPrinter80(); }
function printVia80mmIframe(innerHtml){ let pr=getPrinterSettings(); let old=document.getElementById('print80Frame'); if(old) old.remove(); let f=document.createElement('iframe'); f.id='print80Frame'; f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;'; document.body.appendChild(f); let doc=f.contentWindow.document; doc.open(); doc.write('<html><head><title>Receipt</title><style>@page{size:'+pr.width+' auto;margin:0} *{box-sizing:border-box} body{width:'+pr.width+';margin:0;padding:4mm 2mm;font-family:"Times New Roman",Times,serif;font-size:17px;font-weight:700;color:#000;line-height:1.35} .c{text-align:center} .r{display:flex;justify-content:space-between} hr{border:none;border-top:2px dashed #000;margin:6px 0} table{width:100%;border-collapse:collapse} th,td{font-family:"Times New Roman",Times,serif;font-size:17px;font-weight:700}</style></head><body>'+innerHtml+'</body></html>'); doc.close(); setTimeout(()=>{ try{ f.contentWindow.focus(); f.contentWindow.print(); }catch(e){ window.print(); } setTimeout(()=>{ try{f.remove();}catch(e){} }, 1500); }, 350); }
function printReceipt80(){
  let sale=window._lastSaleForPrint;
  let tillTxt=''; let _till='';
  if(sale){ _till=sale.till||getStoreSettingsPOS(sale.store).till||''; }
  else { _till=getStoreSettingsPOS(currentLocation).till||''; }
  if(_till) tillTxt='<br>Till No / PAYBILL NO.: <b>'+_till+'</b>';
  if(!sale){ let rNo=document.getElementById('rNo')?.innerText||''; if(!rNo) return alert('No receipt to print - complete a sale first'); let itemsHtml=document.getElementById('rItems')?.innerHTML||''; let html='<div class="c"><b style="font-size:22px">'+(DB.biz.name||'')+'</b><br>'+(DB.biz.footer||'')+'</div><hr><div class="c"><b style="font-size:20px">ORIGINAL</b></div>Receipt: '+rNo+'<br>Date: '+(document.getElementById('rDate')?.innerText||'')+'<br>Cashier: '+(document.getElementById('rCashier')?.innerText||'')+'<br>Store: '+(document.getElementById('rStore')?.innerText||'')+tillTxt+'<br>Customer: '+(document.getElementById('rCust')?.innerText||'')+'<br>Pay: '+(document.getElementById('rPay')?.innerText||'')+'<br>M-Pesa: '+(document.getElementById('rMpesaCode')?.innerText||'')+'<hr>'+itemsHtml+'<hr><div class="r"><b>TOTAL</b><b>'+(document.getElementById('rTotal')?.innerText||'')+'</b></div>Cash: '+(document.getElementById('rCash')?.innerText||'')+'<br>Change: '+(document.getElementById('rChange')?.innerText||'')+'<hr><div class="c">'+(DB.biz.footer||'')+'</div><br><br><br>'; printVia80mmIframe(html); return; }
  let tendered=sale.credit ? sale.paid : (sale.split ? (sale.splitCash+sale.splitMpesa) : (sale.pay==='Cash' ? sale.cashGiven : sale.total));
  let changeAmt=sale.credit ? 0 : (sale.pay==='Cash' ? (sale.cashGiven-sale.total) : sale.change);
  let itemsRows=sale.items.map(i=>'<tr><td>'+i.name+'</td><td style="text-align:center">'+i.qty+'</td><td style="text-align:right">'+i.sell.toFixed(2)+'</td><td style="text-align:right">'+(i.sell*i.qty).toFixed(2)+'</td></tr>'+((i.discountAmt>0)?'<tr><td colspan="3" style="font-style:italic">&nbsp;&nbsp;'+(i.discountDesc||'Item Discount')+'</td><td style="text-align:right">-'+i.discountAmt.toFixed(2)+'</td></tr>':``)).join('');
  let methodRow='<tr><td>'+sale.pay+(sale.credit?' - CREDIT':'')+'</td><td style="text-align:center">'+(sale.pay==='M-Pesa'||sale.split?sale.mpesaCode:(sale.pay==='Cash'?'C':(sale.cardRef||'')))+'</td><td style="text-align:right">'+Number(tendered).toFixed(2)+'</td></tr>';
  let html='<div class="c"><b style="font-size:24px">'+(DB.biz.name||'')+'</b><br>'+(DB.biz.footer||'')+'</div><hr><div class="c"><b style="font-size:22px">ORIGINAL</b></div><b>CASH SALE #: '+sale.no+'</b><br><b>Customer: '+sale.customer+'</b><br>Sales Date: '+sale.date+'<br>BRANCH: '+sale.store+' &nbsp; STATION: '+(document.getElementById('posStation')?.value||'DESKTOP')+tillTxt+'<hr><table><tr><th style="text-align:left">ITEM</th><th style="text-align:center">QTY</th><th style="text-align:right">RATE</th><th style="text-align:right">AMOUNT</th></tr></table><hr><table>'+itemsRows+'</table><hr><div class="r"><b>TOTAL:</b><b>Kshs: '+Number(sale.total).toFixed(2)+'</b></div><div class="r"><b>TENDERED:</b><b>Kshs: '+Number(tendered).toFixed(2)+'</b></div><div class="r"><b>CHANGE:</b><b>Kshs: '+Number(changeAmt).toFixed(2)+'</b></div><hr><div style="font-size:20px">==================================</div><table><tr><th style="text-align:left">METHOD</th><th style="text-align:center">REF#</th><th style="text-align:right">Amount</th></tr>'+methodRow+'</table><hr>SERVED BY: '+sale.cashier+(sale.salesRep&&sale.salesRep!=='None'?' ('+sale.salesRep+')':'')+'<br><br>1. Goods Once Sold Cannot be Refunded<br>**** PRINT DATE: '+new Date().toLocaleString()+' ****<br>POWERED BY: SEVICAM POS<br><br><br>'; printVia80mmIframe(html);
}
function printFloatReceipt80(){ let f=window._lastFloatForPrint; if(!f) return alert('No float receipt to print'); let html='<div class="c"><b style="font-size:22px">'+(DB.biz.name||'')+'</b><br>'+(DB.biz.footer||'')+'</div><hr>Type: <b>FLOAT '+f.type+'</b><br>Amount: <b>'+(DB.biz.currency||'KES')+' '+f.amt+'</b><br>Reason: '+f.reason+'<br>Store: '+currentLocation+'<br>By: '+(me&&me.u?me.u:'')+'<br>Date: '+new Date().toLocaleString()+'<hr>Signature: ____<br><br><br>'; printVia80mmIframe(html); }
function testPrinter80(){ let html='<div class="c"><b style="font-size:22px">'+(DB.biz.name||'TEST')+'</b><br>'+(DB.biz.footer||'')+'</div><hr>TEST PRINT - 80mm<br>Printer: '+(getPrinterSettings().name||'Windows Default')+'<br>Date: '+new Date().toLocaleString()+'<hr>If this prints on your POS-80, setup is correct.<hr><div class="c">*** TEST OK ***</div><br><br>'; printVia80mmIframe(html); }
document.addEventListener('keydown', function(e){ if(e.key==='F8'){ e.preventDefault(); posRecallList(); } });
// ===== FIX 1: CART AUTO-CLEAR - 15 MIN IDLE + LOGOUT + CLOSE - HOLD STAYS 24H =====
let _posLastActivity = Date.now();
function _posTouchActivity(){ _posLastActivity = Date.now(); }
['click','keydown','input','touchstart','mousemove','scroll'].forEach(ev=>{ document.addEventListener(ev, _posTouchActivity, {passive:true}); });
function _posClearCartNow(reason){
  if(!DB.cart || !DB.cart.length) return;
  DB.cart = [];
  let se=document.getElementById('posSearch'); if(se) se.value='';
  let pi=document.getElementById('posItems'); if(pi) pi.innerHTML='';
  try{ clearAllMpesaFields(); }catch(e){}
  splitMpesaAmount = 0;
  let cg=document.getElementById('cashGiven'); if(cg) cg.value='';
  if(typeof save==='function') save();
  else if(typeof saveSilent==='function') saveSilent();
  if(typeof renderCart==='function') renderCart();
  console.log('Cart cleared: '+reason);
}
function _posCheckIdle(){
  if(!DB.cart || !DB.cart.length) return;
  let idle = Date.now() - _posLastActivity;
  if(idle > (15*60*1000)){
    _posClearCartNow('15 min idle');
    alert('⏰ Cart cleared - 15 minutes with no operation.\nHeld sales are NOT cleared - they stay 24h. Use Recall (F8) to bring them back.');
    _posLastActivity = Date.now();
  }
}
setInterval(_posCheckIdle, 30000);
try{
  if(!sessionStorage.getItem('pos_alive')){
    if(DB.cart && DB.cart.length){ DB.cart = []; if(typeof saveSilent==='function') saveSilent(); }
  }
  sessionStorage.setItem('pos_alive','1');
}catch(e){}
(function(){
  if(window._posLogoutWrapped) return;
  window._posLogoutWrapped = true;
  let _origLogout = window.logout;
  if(typeof _origLogout === 'function'){
    window.logout = function(){
      try{ _posClearCartNow('logout'); }catch(e){}
      try{ sessionStorage.removeItem('pos_alive'); }catch(e){}
      return _origLogout.apply(this, arguments);
    };
  }
})();