// ===== js/suppliers.js v8 - SEARCHABLE ITEM + STOCK ADDS TO LOCATION =====
// Uses DB.suppliers + DB.supplierLedger + DB.supplierBills + DB.supplierAllocs
function supToday(){ return new Date().toISOString().slice(0,10); }
function supGetSuppliers(){ if(!DB.suppliers) DB.suppliers=[]; DB.suppliers=DB.suppliers.map(x=> typeof x==='string'?{name:x,phone:'',contact:'',email:'',address:'',opening:0}:x); return DB.suppliers; }
function supGetLedger(){ if(!DB.supplierLedger) DB.supplierLedger=[]; return DB.supplierLedger; }
function supGetBills(){ if(!DB.supplierBills) DB.supplierBills=[]; return DB.supplierBills; }
function supGetAllocs(){ if(!DB.supplierAllocs) DB.supplierAllocs=[]; return DB.supplierAllocs; }
function supSelName(){ return document.getElementById('supSel')?.value || (supGetSuppliers()[0]?.name||''); }
function supFind(name){ return supGetSuppliers().find(s=>s.name===name); }

// ---------- TABS - THIS WAS MISSING - SHOW ONE PANEL ONLY ----------
function supShowPanel(which){
  ['invoice','manage','centre','paybill','reverse'].forEach(t=>{
    let p=document.getElementById('supPanel-'+t);
    if(p) p.style.display='none';
    let b=document.getElementById('supTabBtn-'+t);
    if(b) b.style.outline='none';
  });
  let show=document.getElementById('supPanel-'+which);
  if(show) show.style.display='block';
  let btn=document.getElementById('supTabBtn-'+which);
  if(btn) btn.style.outline='3px solid #fff';
  window._supPanel=which;
  if(which==='centre') supRender();
  if(which==='paybill'){ let s=document.getElementById('supPaySup'); if(s) s.value=supSelName(); supPayRender(); }
  if(which==='reverse'){ let s=document.getElementById('supRevSup'); if(s) s.value=supSelName(); }
  if(which==='invoice') supInvFill();
  if(which==='manage'){
    window._supEditing=null;
    let t=document.getElementById('supAddEditTitle'); if(t) t.textContent='➕ New Supplier - MANAGE SUPPLIERS DETAILS (New Only)';
    ['supName','supPhone','supContact','supEmail','supAddress'].forEach(id=>{let e=document.getElementById(id); if(e) e.value='';});
    let box=document.getElementById('supAddEditBox'); if(box) box.style.display='block';
    document.getElementById('supName')?.focus();
  }
  if(show) show.scrollIntoView({behavior:'smooth',block:'start'});
}
// Old button names -> now use tabs
function supShowPaybill(){ supShowPanel('paybill'); }
function supShowReverse(){ supShowPanel('reverse'); }

// ---------- INIT ----------
function supFill(){
  let sel=document.getElementById('supSel'); if(sel){ let sups=supGetSuppliers(); let keep=sel.value; sel.innerHTML=sups.length?sups.map(s=>`<option value="${s.name}">${s.name}</option>`).join(''):`<option value="">-- No Suppliers --</option>`; if(keep && sups.some(s=>s.name===keep)) sel.value=keep; }
  let f=document.getElementById('supFrom'), t=document.getElementById('supTo');
  if(f && !f.value){ let d=new Date(); d.setDate(d.getDate()-30); f.value=d.toISOString().slice(0,10); }
  if(t && !t.value) t.value=supToday();
  ['supInvSup','supPaySup','supRevSup'].forEach(id=>{ let e=document.getElementById(id); if(e){ let keep=e.value; e.innerHTML=supGetSuppliers().map(s=>`<option value="${s.name}">${s.name}</option>`).join(''); if(keep) e.value=keep; }});
  let st=document.getElementById('supTransStore'); if(st && DB.stores) st.innerHTML=DB.stores.map(x=>{let n=typeof x==='string'?x:(x.name||x.store); return `<option>${n}</option>`}).join('');
  let invSt=document.getElementById('supInvStore'); if(invSt && DB.stores) invSt.innerHTML=DB.stores.map(x=>{let n=typeof x==='string'?x:(x.name||x.store); return `<option>${n}</option>`}).join('');
  let pd=document.getElementById('supPayDate'); if(pd && !pd.value) pd.value=supToday();
  let rd=document.getElementById('supRevDate'); if(rd && !rd.value) rd.value=supToday();
  supRender();
  // Default open CENTRE on load, not everything stacked
  if(!window._supPanel) supShowPanel('centre');
}
function supSelect(name){ supRender(); }
function supSetTab(tab){ window._supTab=tab; let a=document.getElementById('supTabAccount'), o=document.getElementById('supTabOrders'); if(a) a.style.cssText=`padding:10px 18px;border:none;border-radius:10px 10px 0 0;background:#111827;color:#fff;font-weight:900;${tab==='account'?'outline:3px solid #facc15;outline-offset:-3px':''}`; if(o) o.style.cssText=`padding:10px 18px;border:none;border-radius:10px 10px 0 0;background:#f97316;color:#fff;font-weight:900;${tab==='orders'?'outline:3px solid #111827;outline-offset:-3px':''}`; supRender(); }

// ---------- ADD / EDIT - MANAGE = NEW ONLY ----------
function supNewSupplier(){ supShowPanel('manage'); }
function supQuickAdd(){ supShowPanel('manage'); }
function supEditSupplier(){
  let s=supFind(supSelName()); if(!s) return alert('Select supplier first');
  supShowPanel('manage');
  window._supEditing=s.name;
  let t=document.getElementById('supAddEditTitle'); if(t) t.textContent='✏️ Edit Supplier - '+s.name+' (Edit ONLY here in Centre)';
  document.getElementById('supName').value=s.name||''; document.getElementById('supPhone').value=s.phone||''; document.getElementById('supContact').value=s.contact||''; document.getElementById('supEmail').value=s.email||''; document.getElementById('supAddress').value=s.address||'';
  let box=document.getElementById('supAddEditBox'); if(box) box.style.display='block';
}
function supCancelAddEdit(){ let box=document.getElementById('supAddEditBox'); if(box) box.style.display='none'; window._supEditing=null; }
function supSaveSupplier(){
  let name=(document.getElementById('supName')?.value||'').trim(); if(!name) return alert('Supplier Name required');
  let data={name, phone:document.getElementById('supPhone')?.value||'', contact:document.getElementById('supContact')?.value||'', email:document.getElementById('supEmail')?.value||'', address:document.getElementById('supAddress')?.value||''};
  if(window._supEditing){ let old=supFind(window._supEditing); if(old){ Object.assign(old,data); supGetLedger().forEach(l=>{if(l.supplier===window._supEditing) l.supplier=name;}); } if(typeof audit==='function') audit('SUPPLIER EDITED', name); }
  else { if(supGetSuppliers().some(s=>s.name.toLowerCase()===name.toLowerCase())) return alert('Supplier already exists'); supGetSuppliers().push({...data, opening:0}); if(typeof audit==='function') audit('SUPPLIER ADDED', name); }
  if(typeof save==='function') save(); let m=document.getElementById('supAddMsg'); if(m) m.textContent='✅ Saved: '+name; let box=document.getElementById('supAddEditBox'); if(box) box.style.display='none'; window._supEditing=null; supFill(); let sel=document.getElementById('supSel'); if(sel) sel.value=name; supRender(); supShowPanel('centre'); setTimeout(()=>{let mm=document.getElementById('supAddMsg'); if(mm) mm.textContent='';},3000);
}
function addSupplier(){ supSaveSupplier(); }

// ---------- TRANSACTIONS ----------
function supOpenTransaction(){ let name=supSelName(); if(!name) return alert('Select supplier first'); supShowPanel('centre'); let el=document.getElementById('supTransName'); if(el) el.textContent=name; let d=document.getElementById('supTransDate'); if(d) d.value=supToday(); let b=document.getElementById('supTransBox'); if(b) b.style.display='block'; }
function supSaveTransaction(){
  let name=supSelName(); if(!name) return alert('Select supplier first'); let type=document.getElementById('supTransType')?.value||'Invoice'; let amt=+document.getElementById('supTransAmt')?.value||0; if(!amt) return alert('Enter Amount');
  let date=document.getElementById('supTransDate')?.value||supToday(); let ref=(document.getElementById('supTransRef')?.value||'').trim()||('SUP-'+Date.now().toString().slice(-6));
  let e={id:Date.now(), supplier:name, date, type, ref, chq:ref, track:document.getElementById('supTransTrack')?.value||'', desc:document.getElementById('supTransDesc')?.value||type+' - '+name, store:document.getElementById('supTransStore')?.value||'', method:document.getElementById('supTransMethod')?.value||'', amount:amt, debit:0, credit:0, by:(typeof me!=='undefined'&&me)?(me.u||me.username||''):''};
  if(type==='Invoice') e.debit=amt; else if(type==='Payment') e.credit=amt; else if(type==='Return') e.credit=amt; else if(type==='Adjustment') e.debit=amt;
  supGetLedger().push(e); if(typeof audit==='function') audit('SUPPLIER '+type.toUpperCase(), name+' '+ref+' '+amt); if(typeof save==='function') save(); let b=document.getElementById('supTransBox'); if(b) b.style.display='none'; supRender(); alert('✅ Saved: '+type+' '+amt+' for '+name);
}
function supAdjustOpening(){ let s=supFind(supSelName()); if(!s) return alert('Select supplier first'); let v=prompt('Opening Balance for '+s.name+'\nCurrent: '+(+s.opening||0), (+s.opening||0)); if(v===null) return; s.opening=+v||0; if(typeof save==='function') save(); supRender(); alert('✅ Opening set to '+s.opening); }
function supEditRecord(){ let id=window._supSelectedLedgerId; if(!id) return alert('Click a row first, then Edit Record'); let e=supGetLedger().find(x=>x.id===id); if(!e) return alert('Not found'); let amt=prompt('Edit Amount for '+e.type+' '+e.ref+' (was '+e.amount+'):', e.amount); if(amt===null) return; e.amount=+amt||0; e.debit=(e.type==='Invoice'||e.type==='Adjustment')?e.amount:0; e.credit=(e.type==='Payment'||e.type==='Return')?e.amount:0; let d=prompt('Edit Description:', e.desc); if(d!==null) e.desc=d; if(typeof save==='function') save(); supRender(); }
function supDeleteRecord(){ let id=window._supSelectedLedgerId; if(!id) return alert('Click a row first, then Delete'); if(!confirm('Delete this record?')) return; let i=supGetLedger().findIndex(x=>x.id===id); if(i>=0) supGetLedger().splice(i,1); window._supSelectedLedgerId=null; if(typeof save==='function') save(); supRender(); }
function supClearSearch(){ ['supSearchRef','supSearchChq','supSearchTrack'].forEach(id=>{let e=document.getElementById(id); if(e) e.value='';}); supRender(); }
function supMoreOptions(){ alert('Search by Ref / Chq / Track • Date Range + Refresh • Export CSV • Allocations links Payments to Invoices'); }
function addSupplierReturn(){ supOpenTransaction(); let t=document.getElementById('supTransType'); if(t) t.value='Return'; }

// ---------- ALLOCATIONS ----------
function supOpenAllocations(){ supShowPanel('centre'); let name=supSelName(); if(!name) return alert('Select supplier first'); let b=document.getElementById('supAllocBox'); if(b) b.style.display='block'; let invs=supGetLedger().filter(l=>l.supplier===name&&l.type==='Invoice'); let pays=supGetLedger().filter(l=>l.supplier===name&&l.type==='Payment'); document.getElementById('supAllocInv').innerHTML=invs.map(l=>`<option value="${l.id}">${l.date} | ${l.ref} | ${l.amount}</option>`).join('')||'<option value="">No Invoices</option>'; document.getElementById('supAllocPay').innerHTML=pays.map(l=>`<option value="${l.id}">${l.date} | ${l.ref} | ${l.amount}</option>`).join('')||'<option value="">No Payments</option>'; let a=supGetAllocs().filter(x=>x.supplier===name); document.getElementById('supAllocList').innerHTML=a.length?a.map(x=>`<div>${x.date} - Inv ${x.invRef} ← Pay ${x.payRef} = <b>${x.amount}</b></div>`).join(''):'<p style="color:#999">No allocations yet</p>'; }
function supSaveAllocation(){ let name=supSelName(); let invId=+document.getElementById('supAllocInv')?.value||0, payId=+document.getElementById('supAllocPay')?.value||0, amt=+document.getElementById('supAllocAmt')?.value||0; if(!invId||!payId||!amt) return alert('Select Invoice + Payment + Amount'); let inv=supGetLedger().find(l=>l.id===invId), pay=supGetLedger().find(l=>l.id===payId); supGetAllocs().push({id:Date.now(), supplier:name, date:supToday(), invId, invRef:inv?.ref||'', payId, payRef:pay?.ref||'', amount:amt}); if(typeof save==='function') save(); supOpenAllocations(); alert('✅ Allocated '+amt); }

// ---------- RENDER + DOUBLE-CLICK ----------
function supRender(){
  let area=document.getElementById('supListArea'); if(!area) return; let name=supSelName(); let s=supFind(name);
  if(s){ let h=document.getElementById('supHName'); if(h) h.value=s.name||''; let c=document.getElementById('supHContact'); if(c) c.value=s.contact||''; let t=document.getElementById('supHTel'); if(t) t.value=s.phone||''; let em=document.getElementById('supHEmail'); if(em) em.value=s.email||''; let ad=document.getElementById('supHAddress'); if(ad) ad.value=s.address||''; }
  if(!s){ area.innerHTML='<p style="color:#999">No supplier. Click MANAGE tab to add.</p>'; let bb=document.getElementById('supBalanceBar'); if(bb) bb.innerHTML=''; return; }
  let from=document.getElementById('supFrom')?.value||'', to=document.getElementById('supTo')?.value||'';
  let qRef=(document.getElementById('supSearchRef')?.value||'').toLowerCase(), qChq=(document.getElementById('supSearchChq')?.value||'').toLowerCase(), qTrack=(document.getElementById('supSearchTrack')?.value||'').toLowerCase();
  let all=supGetLedger().filter(l=>l.supplier===name).sort((a,b)=>a.date.localeCompare(b.date)); let opening=+s.opening||0; let before=all.filter(l=>from&&l.date<from); let balBefore=opening+before.reduce((a,l)=>a+(+l.debit||0)-(+l.credit||0),0);
  let rows=all.filter(l=> (!from||l.date>=from)&&(!to||l.date<=to)&&(!qRef||(l.ref||'').toLowerCase().includes(qRef))&&(!qChq||(l.chq||'').toLowerCase().includes(qChq))&&(!qTrack||(l.track||'').toLowerCase().includes(qTrack)));
  let td=rows.reduce((a,l)=>a+(+l.debit||0),0), tc=rows.reduce((a,l)=>a+(+l.credit||0),0); let bal=balBefore; let run=[]; rows.forEach(l=>{bal+=(+l.debit||0)-(+l.credit||0); run.push(bal);});
  let bb=document.getElementById('supBalanceBar'); if(bb) bb.innerHTML=`<span>Opening: ${DB.biz.currency} ${opening.toLocaleString()}</span><span>B/F: ${DB.biz.currency} ${balBefore.toLocaleString()}</span><span>Debit: ${DB.biz.currency} ${td.toLocaleString()}</span><span>Credit: ${DB.biz.currency} ${tc.toLocaleString()}</span><span style="background:#f59e0b;color:#000;padding:4px 10px;border-radius:8px">BALANCE WE OWE: ${DB.biz.currency} ${bal.toLocaleString()}</span>`;
  let tab=window._supTab||'account';
  if(tab==='orders'){ let invs=rows.filter(l=>l.type==='Invoice'); area.innerHTML=`<h4>🧾 Purchase orders - ${name} (${invs.length})</h4>`+(invs.length?`<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#111827;color:#fff"><th style="padding:8px;text-align:left">Date</th><th style="padding:8px;text-align:left">Ref</th><th style="padding:8px;text-align:left">Description</th><th style="padding:8px;text-align:right">Amount</th></tr></thead><tbody>${invs.map(l=>`<tr ondblclick="supOpenInvoice('${l.ref}')" onclick="window._supSelectedLedgerId=${l.id};supRender()" style="border-bottom:1px solid #eee;cursor:pointer"><td style="padding:8px">${l.date}</td><td style="padding:8px"><b>${l.ref}</b></td><td style="padding:8px">${l.desc}</td><td style="padding:8px;text-align:right"><b>${l.amount.toLocaleString()}</b></td></tr>`).join('')}</tbody></table></div>`:`<p style="color:#999">No purchases in period.</p>`); return; }
  area.innerHTML=`<h4>📒 Account - ${name} | ${from||'...'} to ${to||'...'}</h4><p style="font-size:12px;color:#666">Click row to select • <b>Double-click</b> Invoice row to open it as entered.</p><div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px;min-width:900px"><thead><tr style="background:#111827;color:#fff"><th style="padding:8px;text-align:left">Date</th><th style="padding:8px;text-align:left">Type</th><th style="padding:8px;text-align:left">Ref / Chq</th><th style="padding:8px;text-align:left">Description</th><th style="padding:8px;text-align:right">Debit</th><th style="padding:8px;text-align:right">Credit</th><th style="padding:8px;text-align:right">Balance</th></tr></thead><tbody><tr style="background:#eff6ff"><td style="padding:8px" colspan="4"><b>Balance B/F (incl Opening ${opening.toLocaleString()})</b></td><td style="padding:8px;text-align:right">-</td><td style="padding:8px;text-align:right">-</td><td style="padding:8px;text-align:right"><b>${balBefore.toLocaleString()}</b></td></tr>${rows.map((l,i)=>{let sel=window._supSelectedLedgerId===l.id; return `<tr ondblclick="supOpenInvoice('${l.ref}')" onclick="window._supSelectedLedgerId=${l.id};supRender()" style="border-bottom:1px solid #eee;cursor:pointer;${sel?'background:#fef08a':''}"><td style="padding:8px">${l.date}</td><td style="padding:8px"><b>${l.type}</b></td><td style="padding:8px">${l.ref}</td><td style="padding:8px">${l.desc}<br><small style="color:#888">${l.track||''} ${l.method||''} ${l.store||''}</small></td><td style="padding:8px;text-align:right">${l.debit?l.debit.toLocaleString():''}</td><td style="padding:8px;text-align:right">${l.credit?l.credit.toLocaleString():''}</td><td style="padding:8px;text-align:right"><b>${run[i].toLocaleString()}</b></td></tr>`}).join('')}</tbody><tfoot><tr style="font-weight:900;background:#f5f3ff"><td colspan="4" style="padding:10px">TOTALS</td><td style="padding:10px;text-align:right">${td.toLocaleString()}</td><td style="padding:10px;text-align:right">${tc.toLocaleString()}</td><td style="padding:10px;text-align:right">${bal.toLocaleString()}</td></tr></tfoot></table></div>`;
}
function supOpenInvoice(ref){ let bill=supGetBills().find(b=>String(b.ref)===String(ref)); let led=supGetLedger().find(l=>String(l.ref)===String(ref)&&l.type==='Invoice'); let box=document.getElementById('supInvoiceModal'); if(!box){ alert('Invoice '+ref+'\n'+(led?led.desc+'\nAmount: '+led.amount:'No lines saved')); return; } let lines=bill?.lines||[]; document.getElementById('supInvoiceModalTitle').textContent='Purchase Invoice '+ref+' — as entered'; document.getElementById('supInvoiceModalBody').innerHTML=`<p><b>Supplier:</b> ${led?.supplier||bill?.supplier||''} &nbsp; <b>Date:</b> ${led?.date||bill?.date||''} &nbsp; <b>Store:</b> ${bill?.store||led?.store||''}</p>`+(lines.length?`<table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#111827;color:#fff"><th style="padding:8px;text-align:left">Item</th><th style="padding:8px;text-align:right">Qty</th><th style="padding:8px;text-align:right">Cost</th><th style="padding:8px;text-align:right">Total</th></tr></thead><tbody>${lines.map(l=>`<tr style="border-bottom:1px solid #eee"><td style="padding:8px">${l.name}</td><td style="padding:8px;text-align:right">${l.qty}</td><td style="padding:8px;text-align:right">${l.cost.toLocaleString()}</td><td style="padding:8px;text-align:right"><b>${l.total.toLocaleString()}</b></td></tr>`).join('')}</tbody></table><h3 style="text-align:right">Total: ${DB.biz.currency} ${(led?.amount||bill?.amount||0).toLocaleString()}</h3>`:`<p>${led?.desc||'No item lines saved.'}</p><h3>Total: ${DB.biz.currency} ${(led?.amount||0).toLocaleString()}</h3>`); box.style.display='block'; }
function supCloseInvoiceModal(){ let b=document.getElementById('supInvoiceModal'); if(b) b.style.display='none'; }

// ---------- INVOICE ENTRY ----------
if(!window._supInvLines) window._supInvLines=[];
function supInvFill(){ let sups=supGetSuppliers(); let el=document.getElementById('supInvSup'); if(el){ let keep=el.value||supSelName(); el.innerHTML=sups.map(s=>`<option value="${s.name}">${s.name}</option>`).join(''); if(keep) el.value=keep; } let nEl=document.getElementById('supInvSupplierName'); if(nEl) nEl.textContent=el?.value||supSelName()||'-'; let d=document.getElementById('supInvDate'); if(d && !d.value) d.value=supToday(); supInvEnsureSearch(); supInvFilterItems(document.getElementById('supInvItemSearch')?.value||''); supInvRenderLines(); }
function supInvEnsureSearch(){
  let it=document.getElementById('supInvItem'); if(!it||document.getElementById('supInvItemSearch')) return;
  let s=document.createElement('input');
  s.id='supInvItemSearch'; s.type='text'; s.placeholder='🔍 Type to search item... e.g. KMR-8';
  s.style.cssText='width:100%;padding:10px;margin-bottom:6px;border:2px solid #16a34a;border-radius:8px;font-weight:700;box-sizing:border-box';
  s.oninput=function(){ supInvFilterItems(this.value); };
  it.parentNode.insertBefore(s,it);
}
function supInvFilterItems(q){
  let it=document.getElementById('supInvItem'); if(!it) return;
  q=(q||'').trim().toLowerCase();
  let items=DB.items||[];
  let list=items.map((x,i)=>({x,i})).filter(o=>{
    let nm=typeof o.x==='string'?o.x:(o.x.name||'');
    return !q || nm.toLowerCase().includes(q);
  });
  it.innerHTML=list.length?list.map(o=>{
    let nm=typeof o.x==='string'?o.x:(o.x.name||('Item '+(o.i+1)));
    let buy=o.x.buy||o.x.buying||o.x.cost||0;
    return `<option value="${o.i}">${nm} - Cost ${buy}</option>`;
  }).join(''):`<option value="">No item matches "${q}"</option>`;
  it.dispatchEvent(new Event('change'));
}
function supInvSupplierChanged(){ let v=document.getElementById('supInvSup')?.value; if(!v) return; let top=document.getElementById('supSel'); if(top) top.value=v; supRender(); let nEl=document.getElementById('supInvSupplierName'); if(nEl) nEl.textContent=v; }
function supInvLoadItems(){ supInvFill(); }
function supInvAddLine(){ let idx=document.getElementById('supInvItem')?.value; if(idx===''||idx==null) return alert('Select Item'); let item=(DB.items||[])[+idx]; if(!item) return alert('Item not found'); let qty=+document.getElementById('supInvQty')?.value||0; let cost=+document.getElementById('supInvCost')?.value||0; if(!qty) return alert('Enter Qty'); if(!cost){ cost=+(item.buy||item.buying||item.cost||0); if(!cost) return alert('Enter Cost'); } let nm=item.name||('Item '+(+idx+1)); window._supInvLines.push({idx:+idx,name:nm,qty,cost,total:qty*cost}); document.getElementById('supInvQty').value=''; document.getElementById('supInvCost').value=''; let _s=document.getElementById('supInvItemSearch'); if(_s){_s.value=''; supInvFilterItems(''); _s.focus();} supInvRenderLines(); }
function supInvRenderLines(){ let el=document.getElementById('supInvLines'); if(!el) return; let lines=window._supInvLines||[]; let tot=lines.reduce((a,l)=>a+l.total,0); if(!lines.length){ el.innerHTML='<p style="color:#999">No lines yet.</p>'; return; } el.innerHTML=`<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;background:#fff;font-size:13px"><thead><tr style="background:#111827;color:#fff"><th style="padding:8px;text-align:left">#</th><th style="padding:8px;text-align:left">Item</th><th style="padding:8px;text-align:right">Qty</th><th style="padding:8px;text-align:right">Cost</th><th style="padding:8px;text-align:right">Total</th><th style="padding:8px">X</th></tr></thead><tbody>${lines.map((l,i)=>`<tr style="border-bottom:1px solid #eee"><td style="padding:8px">${i+1}</td><td style="padding:8px"><b>${l.name}</b></td><td style="padding:8px;text-align:right">${l.qty}</td><td style="padding:8px;text-align:right">${l.cost.toLocaleString()}</td><td style="padding:8px;text-align:right"><b>${l.total.toLocaleString()}</b></td><td style="padding:8px"><button onclick="supInvRemove(${i})">X</button></td></tr>`).join('')}</tbody><tfoot><tr style="background:#fef08a;font-weight:900"><td colspan="4" style="padding:10px;text-align:right">TOTAL</td><td style="padding:10px;text-align:right">${DB.biz.currency} ${tot.toLocaleString()}</td><td></td></tr></tfoot></table></div>`; }
function supInvRemove(i){ window._supInvLines.splice(i,1); supInvRenderLines(); }
function supInvClear(){ if(!confirm('Clear all lines?')) return; window._supInvLines=[]; supInvRenderLines(); }
function supInvSave(){
  let name=document.getElementById('supInvSup')?.value||supSelName(); if(!name) return alert('Select Supplier'); let lines=window._supInvLines||[]; if(!lines.length) return alert('Add at least 1 line'); let ref=(document.getElementById('supInvRef')?.value||'').trim(); if(!ref) return alert('Enter Invoice No / Ref'); let date=document.getElementById('supInvDate')?.value||supToday(); let store=document.getElementById('supInvStore')?.value||''; let tot=lines.reduce((a,l)=>a+l.total,0); let desc='Invoice '+ref+' - '+lines.map(l=>l.qty+'x '+l.name+' @ '+l.cost).join(', ');
  supGetLedger().push({id:Date.now(), supplier:name, date, type:'Invoice', ref, chq:ref, track:'', desc, store, method:'Credit', amount:tot, debit:tot, credit:0, by:(typeof me!=='undefined'&&me)?(me.u||me.username||''):''});
  lines.forEach(l=>{ let it=(DB.items||[])[l.idx]; if(!it) return; if(!it.stock||typeof it.stock!=='object') it.stock={}; let loc=store||(DB.stores&&DB.stores[0])||''; if(loc) it.stock[loc]=(+it.stock[loc]||0)+(+l.qty||0); if(l.cost) it.buy=l.cost; });
  supGetBills().push({supplier:name, date, ref, amount:tot, lines:[...lines], store});
  if(typeof audit==='function') audit('SUPPLIER INVOICE', name+' '+ref+' '+tot); if(typeof save==='function') save(); window._supInvLines=[]; supInvRenderLines(); document.getElementById('supInvRef').value=''; let top=document.getElementById('supSel'); if(top) top.value=name; supRender(); supShowPanel('centre'); alert('✅ Invoice Saved!\nSupplier: '+name+'\nInvoice: '+ref+'\nTotal: '+DB.biz.currency+' '+tot.toLocaleString());
}

// ---------- PAYBILL ----------
function supPayRender(){
  let name=document.getElementById('supPaySup')?.value||supSelName(); let e=document.getElementById('supPaySup'); if(e && name) e.value=name;
  let invs=supGetLedger().filter(l=>l.supplier===name&&l.type==='Invoice'); let pays=supGetLedger().filter(l=>l.supplier===name&&l.type==='Payment'); let allocs=supGetAllocs().filter(a=>a.supplier===name);
  let due=invs.reduce((a,l)=>a+l.amount,0)-pays.reduce((a,l)=>a+l.amount,0); let amt=+document.getElementById('supPayAmt')?.value||0;
  let dueEl=document.getElementById('supPayDue'); if(dueEl) dueEl.textContent=DB.biz.currency+' '+due.toLocaleString();
  let unEl=document.getElementById('supPayUnalloc'); if(unEl) unEl.textContent=DB.biz.currency+' '+Math.max(0,amt-due).toLocaleString();
  let tbl=document.getElementById('supPayTable'); if(!tbl) return; if(!invs.length){ tbl.innerHTML='<tr><td colspan="5" style="padding:8px;color:#999">No invoices for this supplier</td></tr>'; return; }
  tbl.innerHTML=invs.map(inv=>{ let allocated=allocs.filter(a=>a.invId===inv.id).reduce((a,x)=>a+x.amount,0); let rem=inv.amount-allocated; return `<tr style="border-bottom:1px solid #eee"><td style="padding:8px">${inv.date}</td><td style="padding:8px"><b>${inv.ref}</b></td><td style="padding:8px;text-align:right">${inv.amount.toLocaleString()}</td><td style="padding:8px;text-align:right">${rem.toLocaleString()}</td><td style="padding:8px"><input type="number" class="supPayAlloc" data-id="${inv.id}" data-ref="${inv.ref}" value="0" min="0" max="${rem}" style="width:110px"></td></tr>`; }).join('');
}
function supPayAuto(){ let amt=+document.getElementById('supPayAmt')?.value||0; document.querySelectorAll('.supPayAlloc').forEach(inp=>{ let max=+inp.max; let take=Math.min(max,amt); inp.value=take; amt-=take; }); }
function supPaySave(){
  let name=document.getElementById('supPaySup')?.value||supSelName(); if(!name) return alert('Select Supplier'); let amt=+document.getElementById('supPayAmt')?.value||0; let mode=document.getElementById('supPayMode')?.value||'CASH'; let ref=(document.getElementById('supPayRef')?.value||'').trim()||('PAY-'+Date.now().toString().slice(-6)); let date=document.getElementById('supPayDate')?.value||supToday();
  let rows=[...document.querySelectorAll('.supPayAlloc')].map(i=>({id:+i.dataset.id, ref:i.dataset.ref, amt:+i.value||0})).filter(x=>x.amt>0); let total=rows.length?rows.reduce((a,x)=>a+x.amt,0):amt; if(!total) return alert('Enter Amount or allocate per invoice');
  supGetLedger().push({id:Date.now(), supplier:name, date, type:'Payment', ref, chq:ref, track:mode+' '+(document.getElementById('supPayRefNo')?.value||''), desc:'Payment '+ref+' - '+mode+' - '+name, store:'', method:mode, amount:total, debit:0, credit:total, by:(typeof me!=='undefined'&&me)?(me.u||me.username||''):''});
  let payId=supGetLedger()[supGetLedger().length-1].id; rows.forEach(r=> supGetAllocs().push({id:Date.now()+Math.random(), supplier:name, date, invId:r.id, invRef:r.ref, payId, payRef:ref, amount:r.amt}));
  if(typeof audit==='function') audit('SUPPLIER PAYMENT', name+' '+ref+' '+total); if(typeof save==='function') save(); supPayRender(); supRender(); supShowPanel('centre'); alert('✅ Payment saved: '+DB.biz.currency+' '+total.toLocaleString()+' for '+name);
}

// ---------- REVERSE ----------
if(!window._supRevLines) window._supRevLines=[];
function supRevLoad(){ let ref=(document.getElementById('supRevInvNo')?.value||'').trim(); if(!ref) return alert('Enter Inv No'); let bill=supGetBills().find(b=>String(b.ref)===String(ref)); let led=supGetLedger().find(l=>String(l.ref)===String(ref)&&l.type==='Invoice'); if(!bill && !led) return alert('Invoice not found: '+ref); window._supRevBill=bill||{supplier:led.supplier, date:led.date, ref, amount:led.amount, lines:[]}; let supEl=document.getElementById('supRevSup'); if(supEl) supEl.value=window._supRevBill.supplier; let lines=window._supRevBill.lines||[]; let orig=document.getElementById('supRevOriginal'); if(orig){ if(!lines.length) orig.innerHTML='<tr><td colspan="5" style="padding:8px;color:#999">No item lines saved for this invoice (old Transactions form).</td></tr>'; else orig.innerHTML=lines.map((l,i)=>`<tr style="border-bottom:1px solid #eee"><td style="padding:8px"><input type="checkbox" class="supRevChk" data-idx="${i}"></td><td style="padding:8px">${l.name}</td><td style="padding:8px;text-align:right">${l.qty}</td><td style="padding:8px;text-align:right">${l.cost.toLocaleString()}</td><td style="padding:8px;text-align:right">${l.total.toLocaleString()}</td></tr>`).join(''); } }
function supRevAddSelected(){ let bill=window._supRevBill; if(!bill) return alert('Load Bill first'); document.querySelectorAll('.supRevChk:checked').forEach(c=>{ let it=bill.lines[+c.dataset.idx]; if(it && !window._supRevLines.find(x=>x.name===it.name)) window._supRevLines.push({...it}); }); supRevRender(); }
function supRevRender(){ let el=document.getElementById('supRevList'); if(!el) return; let lines=window._supRevLines||[]; let sub=lines.reduce((a,l)=>a+l.total,0); let s=document.getElementById('supRevSub'); if(s) s.textContent=sub.toLocaleString(); let cr=document.getElementById('supRevCredit'); if(cr) cr.textContent=sub.toLocaleString(); if(!lines.length){ el.innerHTML='<tr><td colspan="5" style="padding:8px;color:#999">No items to reverse yet</td></tr>'; return; } el.innerHTML=lines.map((l,i)=>`<tr style="border-bottom:1px solid #eee"><td style="padding:8px">${l.name}</td><td style="padding:8px;text-align:right">${l.qty}</td><td style="padding:8px;text-align:right">${l.cost.toLocaleString()}</td><td style="padding:8px;text-align:right">${l.total.toLocaleString()}</td><td style="padding:8px"><button onclick="supRevDel(${i})">Delete</button></td></tr>`).join(''); }
function supRevDel(i){ window._supRevLines.splice(i,1); supRevRender(); }
function supRevSave(){ let lines=window._supRevLines||[]; if(!lines.length) return alert('Add items to reverse'); let bill=window._supRevBill; let name=document.getElementById('supRevSup')?.value||bill?.supplier||supSelName(); let credit=lines.reduce((a,l)=>a+l.total,0); let date=document.getElementById('supRevDate')?.value||supToday(); let ref='REV-'+(bill?.ref||Date.now().toString().slice(-6)); supGetLedger().push({id:Date.now(), supplier:name, date, type:'Return', ref, chq:ref, track:'Reverse '+(bill?.ref||''), desc:'Reverse Bill '+(bill?.ref||'')+' - '+lines.map(l=>l.qty+'x '+l.name).join(', '), store:'', method:'Credit', amount:credit, debit:0, credit, by:(typeof me!=='undefined'&&me)?(me.u||me.username||''):''}); lines.forEach(l=>{ let it=(DB.items||[])[l.idx]; if(!it) return; if(!it.stock||typeof it.stock!=='object') it.stock={}; let loc=bill?.store||(DB.stores&&DB.stores[0])||''; if(loc) it.stock[loc]=Math.max(0,(+it.stock[loc]||0)-(+l.qty||0)); }); if(typeof audit==='function') audit('SUPPLIER REVERSE', name+' '+ref+' '+credit); if(typeof save==='function') save(); window._supRevLines=[]; supRevRender(); supRender(); supShowPanel('centre'); alert('✅ Reverse Bill saved — Credit Total '+DB.biz.currency+' '+credit.toLocaleString()); }

// ---------- PRINT / EXPORT ----------
function supPrintStatement(){ let name=supSelName(); let s=supFind(name); if(!s) return alert('Select supplier first'); let from=document.getElementById('supFrom')?.value||'', to=document.getElementById('supTo')?.value||''; let all=supGetLedger().filter(l=>l.supplier===name).sort((a,b)=>a.date.localeCompare(b.date)); let opening=+s.opening||0; let before=all.filter(l=>from&&l.date<from); let balBefore=opening+before.reduce((a,l)=>a+(+l.debit||0)-(+l.credit||0),0); let rows=all.filter(l=> (!from||l.date>=from)&&(!to||l.date<=to)); let bal=balBefore; let body=''; rows.forEach(l=>{ bal+=(+l.debit||0)-(+l.credit||0); body+=`<tr><td>${l.date}</td><td>${l.type}</td><td>${l.ref}</td><td>${l.desc}</td><td style="text-align:right">${l.debit?l.debit.toLocaleString():''}</td><td style="text-align:right">${l.credit?l.credit.toLocaleString():''}</td><td style="text-align:right"><b>${bal.toLocaleString()}</b></td></tr>`; }); let w=window.open('','_blank'); w.document.write(`<html><head><title>Supplier Statement - ${name}</title><style>body{font-family:Arial;padding:12px;font-size:12px}table{width:100%;border-collapse:collapse}th{background:#111;color:#fff;padding:6px;text-align:left}td{padding:6px;border-bottom:1px dashed #ccc}@media print{button{display:none}}</style></head><body><h2 style="text-align:center">${DB.biz.name}</h2><h3 style="text-align:center">Supplier Statement - ${name}</h3><p style="text-align:center">Period: <b>${from} to ${to}</b> | Opening: ${opening.toLocaleString()} | B/F: ${balBefore.toLocaleString()} | <b>Balance We Owe: ${bal.toLocaleString()}</b></p><table><thead><tr><th>Date</th><th>Type</th><th>Ref</th><th>Description</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead><tbody>${body||'<tr><td colspan="7">No transactions</td></tr>'}</tbody></table><div style="text-align:center;margin-top:16px"><button onclick="window.print()" style="padding:10px 20px;background:#000;color:#fff;border:none;border-radius:8px">🖨 Print</button></div></body></html>`); w.document.close(); }
function printSupplierReport(){ supPrintStatement(); }
function supExportCSV(){ let name=supSelName(); let rows=supGetLedger().filter(l=>l.supplier===name); let csv='Date,Type,Ref,Description,Debit,Credit,Balance\n'; let bal=+(supFind(name)?.opening||0); rows.sort((a,b)=>a.date.localeCompare(b.date)).forEach(l=>{ bal+=(+l.debit||0)-(+l.credit||0); csv+=`${l.date},${l.type},${l.ref},"${(l.desc||'').replace(/"/g,'')}",${l.debit||0},${l.credit||0},${bal}\n`; }); let blob=new Blob([csv],{type:'text/csv'}); let a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='Supplier-'+name+'-Statement.csv'; a.click(); }
document.addEventListener('DOMContentLoaded', ()=>{ supFill(); setTimeout(supFill,500); setTimeout(supFill,1500); });