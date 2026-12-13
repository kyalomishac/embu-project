// ===== js/customers.js - 6 FLOWS ONLY - FLOWCHART - COLLAPSED - FIXED: DETAILS = TAB, SEARCH = RETURNS ONLY =====
function custToday(){ return new Date().toISOString().slice(0,10); }
function custGetCustomers(){ if(!DB.customers) DB.customers=[]; DB.customers=DB.customers.map(x=> typeof x==='string'?{name:x,phone:'',contact:'',email:'',address:'',opening:0}:x); return DB.customers; }
function custGetLedger(){ if(!DB.customerLedger) DB.customerLedger=[]; return DB.customerLedger; }
function custGetQuotes(){ if(!DB.customerQuotes) DB.customerQuotes=[]; return DB.customerQuotes; }
function custGetReturns(){ if(!DB.customerReturns) DB.customerReturns=[]; return DB.customerReturns; }
function custGetLoyalty(){ if(!DB.customerLoyalty) DB.customerLoyalty=[]; return DB.customerLoyalty; }
function custSelName(){ return document.getElementById('custSel')?.value || (custGetCustomers()[0]?.name||''); }
function custFind(n){ return custGetCustomers().find(s=>s.name===n); }

// ===== COLLAPSED - SHOW ONLY ONE FLOW AT A TIME =====
function custClearReturnForm(){
  window._custReturnSale=null; window._custReturnItems=[]; window._custReturnSaleNo=''; window._custReturnSaleStore=''; window._custReturnFromArchive=false;
  ['custReturnReceipt','custReturnQty','custReturnReason'].forEach(id=>{ let e=document.getElementById(id); if(e) e.value=''; });
  let el=document.getElementById('custReturnItems'); if(el) el.innerHTML='<p style="color:#999">Enter Receipt Number and click Search to load items.</p>';
}
function custHideAll(){
  // NEW: Returns are already in Cashiers Centre + Z-Report - clear working return when tab is closed
  custClearReturnForm();
  ['custAddEditBox','custTransBox','custQuoteBox','custReturnBox','custLoyaltyBox','custHeaderCard'].forEach(id=>{let e=document.getElementById(id); if(e) e.style.display='none';});
  let d=document.getElementById('custDetailArea'); if(d) d.style.display='none';
  let h=document.getElementById('custHint'); if(h) h.style.display='block';
}
function custShowFlow(flow){
  custHideAll();
  let area=document.getElementById('custDetailArea'); if(area) area.style.display='block';
  let hint=document.getElementById('custHint'); if(hint) hint.style.display='none';
  // FIXED: header is NOT shown here anymore - only via Customer Details tab
  let bal=document.getElementById('custBalanceBar'), dateRow=document.getElementById('custDateRow'), tabs=document.getElementById('custTabsRow'), list=document.getElementById('custListArea'), header=document.getElementById('custHeaderCard');
  [bal,dateRow,tabs,list,header].forEach(e=>{if(e) e.style.display='none';});
  if(flow==='new'){
    let b=document.getElementById('custAddEditBox'); if(b) b.style.display='block';
    window._custEditing=null;
    document.getElementById('custAddEditTitle').textContent='1️⃣ New Customer - Enter Details';
    ['custName','custPhone','custContact','custEmail','custAddress'].forEach(id=>{let e=document.getElementById(id); if(e) e.value='';});
    return;
  }
  if(flow==='trans'){
    let n=custSelName(); if(!n) { alert('Choose Customer first'); custHideAll(); return; }
    if(bal) bal.style.display='flex'; if(dateRow) dateRow.style.display='flex'; if(tabs) tabs.style.display='flex'; if(list) list.style.display='block';
    let b=document.getElementById('custTransBox'); if(b) b.style.display='block';
    document.getElementById('custTransName').textContent=n; document.getElementById('custTransType').value='Payment';
    let d=document.getElementById('custTransDate'); if(d) d.value=custToday();
    custSetTab('account'); return;
  }
  if(flow==='statement'){
    let n=custSelName(); if(!n) { alert('Choose Customer first'); custHideAll(); return; }
    if(bal) bal.style.display='flex'; if(dateRow) dateRow.style.display='flex'; if(tabs) tabs.style.display='flex'; if(list) list.style.display='block';
    custSetTab('account');
    return;
  }
  if(flow==='quote'){
    let n=custSelName(); if(!n) { alert('Choose Customer first'); custHideAll(); return; }
    if(bal) bal.style.display='flex'; if(dateRow) dateRow.style.display='flex'; if(tabs) tabs.style.display='flex'; if(list) list.style.display='block';
    let b=document.getElementById('custQuoteBox'); if(b) b.style.display='block';
    let d=document.getElementById('custQuoteDate'); if(d) d.value=custToday();
    window._custQuoteLines=[]; custQuoteRenderLines(); custQuoteSearchItems(); custSetTab('quotes'); return;
  }
  if(flow==='return'){
    let n=custSelName(); if(!n) { alert('Choose Customer first'); custHideAll(); return; }
    if(bal) bal.style.display='flex'; if(dateRow) dateRow.style.display='flex'; if(tabs) tabs.style.display='flex'; if(list) list.style.display='block';
    let b=document.getElementById('custReturnBox'); if(b) b.style.display='block';
    custClearReturnForm();
    custSetTab('returns'); return;
  }
  if(flow==='loyalty'){
    if(bal) bal.style.display='flex'; if(dateRow) dateRow.style.display='flex'; if(tabs) tabs.style.display='flex'; if(list) list.style.display='block';
    let b=document.getElementById('custLoyaltyBox'); if(b) b.style.display='block';
    let n=custSelName(); let s=custFind(n); if(n) document.getElementById('custLoyaltyName').value=n; if(s) document.getElementById('custLoyaltyCard').value=s.phone||'';
    custSetTab('loyalty'); return;
  }
}
// Old buttons now just call the flow - keep for compatibility - ONLY COPY, NO DUPLICATES
function custNew(){ custShowFlow('new'); }
function custOpenTrans(t){ custShowFlow('trans'); }
function custOpenQuote(){ custShowFlow('quote'); }
function custOpenReturn(){ custShowFlow('return'); }
function custOpenLoyalty(){ custShowFlow('loyalty'); }

function custFill(){
  let sel=document.getElementById('custSel'); if(!sel) return;
  let cs=custGetCustomers(); let keep=sel.value;
  sel.innerHTML=cs.length?cs.map(s=>`<option value="${s.name}">${s.name}</option>`).join(''):`<option value="">-- No Customers Yet --</option>`;
  if(keep && cs.some(s=>s.name===keep)) sel.value=keep;
  let f=document.getElementById('custFrom'), t=document.getElementById('custTo');
  if(f && !f.value){ let d=new Date(); d.setDate(d.getDate()-30); f.value=d.toISOString().slice(0,10); }
  if(t && !t.value) t.value=custToday();
  let st=document.getElementById('custTransStore'); if(st && DB.stores) st.innerHTML=DB.stores.map(x=>{let n=typeof x==='string'?x:(x.name||x.store); return `<option value="${n}">${n}</option>`}).join('');
  custRender();
}
// FIXED: custSetTab now has 5 tabs including details
function custSetTab(tab){ window._custTab=tab;
  let styles={details:'#2563eb',account:'#111827',quotes:'#14b8a6',returns:'#ef4444',loyalty:'#eab308'};
  ['details','account','quotes','returns','loyalty'].forEach(k=>{ let el=document.getElementById('custTab'+k.charAt(0).toUpperCase()+k.slice(1)); if(!el) return; el.style.cssText=`padding:10px 18px;border:none;border-radius:10px 10px 0 0;background:${styles[k]};color:${k==='loyalty'?'#000':'#fff'};font-weight:900;${tab===k?'outline:3px solid #facc15;outline-offset:-3px':''}`; });
  // FIXED: Details card shows ONLY when details tab clicked
  let header=document.getElementById('custHeaderCard'); if(header) header.style.display=(tab==='details'?'block':'none');
  let list=document.getElementById('custListArea'); if(list) list.style.display=(tab==='details'?'none':'block');
  custRender();
}
// 1. NEW CUSTOMER - EDIT
function custEdit(){
  let s=custFind(custSelName()); if(!s) return alert('Choose Customer first');
  custShowFlow('new');
  window._custEditing=s.name; document.getElementById('custAddEditTitle').textContent='✏️ Edit - '+s.name; document.getElementById('custName').value=s.name||''; document.getElementById('custPhone').value=s.phone||''; document.getElementById('custContact').value=s.contact||''; document.getElementById('custEmail').value=s.email||''; document.getElementById('custAddress').value=s.address||''; document.getElementById('custAddEditBox').style.display='block';
}
function custSave(){
  let name=(document.getElementById('custName')?.value||'').trim(); if(!name) return alert('Customer Name required');
  let cs=custGetCustomers(); let data={name,phone:document.getElementById('custPhone')?.value||'',contact:document.getElementById('custContact')?.value||'',email:document.getElementById('custEmail')?.value||'',address:document.getElementById('custAddress')?.value||''};
  if(window._custEditing){ let old=custFind(window._custEditing); if(old) Object.assign(old,data); custGetLedger().forEach(l=>{if(l.customer===window._custEditing) l.customer=name;}); if(typeof audit==='function') audit('CUSTOMER EDITED',name); }
  else { if(cs.some(s=>s.name.toLowerCase()===name.toLowerCase())) return alert('Customer already exists'); cs.push({...data,opening:0}); if(typeof audit==='function') audit('CUSTOMER ADDED',name); }
  if(typeof save==='function') save(); document.getElementById('custAddMsg').textContent='✅ Saved: '+name; document.getElementById('custAddEditBox').style.display='none'; window._custEditing=null; custFill(); let sel=document.getElementById('custSel'); if(sel) sel.value=name; custRender();
}
function addCustomer(){ custSave(); }
function custDeleteCustomer(){ let n=custSelName(); if(!n) return alert('Choose Customer'); if(!confirm('Delete customer '+n+'? Their ledger stays for history.')) return; let i=custGetCustomers().findIndex(s=>s.name===n); if(i>=0) custGetCustomers().splice(i,1); if(typeof save==='function') save(); custFill(); }
function custAdjustOpening(){ let s=custFind(custSelName()); if(!s) return alert('Choose Customer'); let v=prompt('Opening Balance for '+s.name+'\n+ = They owe you. - = You owe them (Advance).\nCurrent: '+(+s.opening||0),(+s.opening||0)); if(v===null) return; s.opening=+v||0; if(typeof save==='function') save(); custRender(); }
// 2. TRANSACTIONS - Receive Payment
function custSaveTrans(){
  let name=custSelName(); if(!name) return alert('Choose Customer');
  let type=document.getElementById('custTransType')?.value||'Payment'; let amt=+document.getElementById('custTransAmt')?.value||0; if(!amt) return alert('Enter Amount');
  let date=document.getElementById('custTransDate')?.value||custToday(); let ref=(document.getElementById('custTransRef')?.value||'').trim()||('CUST-'+Date.now().toString().slice(-6));
  let entry={id:Date.now(),customer:name,date,type,ref,chq:ref,track:document.getElementById('custTransTrack')?.value||'',desc:document.getElementById('custTransDesc')?.value||type+' - '+name,store:document.getElementById('custTransStore')?.value||'',method:document.getElementById('custTransMethod')?.value||'',amount:amt,debit:0,credit:0,by:(typeof me!=='undefined'&&me)?(me.u||me.username||''):''};
  if(type==='Credit Sale'||type==='Adjustment') entry.debit=amt; else entry.credit=amt;
  custGetLedger().push(entry); if(typeof audit==='function') audit('CUSTOMER '+type.toUpperCase(),name+' '+ref+' '+amt); if(typeof save==='function') save();
  document.getElementById('custTransBox').style.display='none'; ['custTransRef','custTransTrack','custTransDesc','custTransAmt'].forEach(id=>{let e=document.getElementById(id); if(e) e.value='';});
  custRender(); alert('✅ Saved: '+type+' '+amt+' for '+name);
}
function receiveCustomerPayment(){ custOpenTrans('Payment'); }
// 4. QUOTATION - Choose / Search Items
if(!window._custQuoteLines) window._custQuoteLines=[];
function custQuoteSearchItems(){
  let q=(document.getElementById('custQuoteSearch')?.value||'').toLowerCase(); let sel=document.getElementById('custQuoteItem'); if(!sel) return;
  let items=(DB.items||[]).filter(it=>{ let nm=(it.name||'').toLowerCase(); return !q || nm.includes(q) || (it.barcode||'').includes(q); });
  sel.innerHTML=items.length?items.map(it=>{ let idx=(DB.items||[]).indexOf(it); return `<option value="${idx}">${it.name} - ${it.sell||it.selling||it.price||0}</option>`}).join(''):`<option value="">No Items</option>`;
  let first=items[0]; if(first && document.getElementById('custQuotePrice')) document.getElementById('custQuotePrice').value=first.sell||first.selling||first.price||0;
}
function custQuoteAddLine(){
  let idx=document.getElementById('custQuoteItem')?.value; if(idx===''||idx==null) return alert('Choose Item');
  let item=(DB.items||[])[+idx]; if(!item) return alert('Item not found'); let qty=+document.getElementById('custQuoteQty')?.value||0; if(!qty) return alert('Enter Qty');
  let price=+document.getElementById('custQuotePrice')?.value||+(item.sell||item.selling||item.price||0);
  window._custQuoteLines.push({name:item.name,qty,price,total:qty*price}); custQuoteRenderLines(); document.getElementById('custQuoteQty').value='';
}
function custQuoteRenderLines(){ let el=document.getElementById('custQuoteLines'); if(!el) return; let lines=window._custQuoteLines||[]; let tot=lines.reduce((a,l)=>a+l.total,0); if(!lines.length){ el.innerHTML='<p style="color:#999">No items yet.</p>'; return; } el.innerHTML=`<table style="width:100%;border-collapse:collapse;background:#fff;font-size:13px"><thead><tr style="background:#111827;color:#fff"><th style="padding:8px;text-align:left">Item</th><th style="padding:8px;text-align:right">Qty</th><th style="padding:8px;text-align:right">Price</th><th style="padding:8px;text-align:right">Total</th><th>X</th></tr></thead><tbody>${lines.map((l,i)=>`<tr style="border-bottom:1px solid #eee"><td style="padding:8px"><b>${l.name}</b></td><td style="padding:8px;text-align:right">${l.qty}</td><td style="padding:8px;text-align:right">${l.price.toLocaleString()}</td><td style="padding:8px;text-align:right"><b>${l.total.toLocaleString()}</b></td><td><button class="red" onclick="window._custQuoteLines.splice(${i},1);custQuoteRenderLines()">X</button></td></tr>`).join('')}</tbody><tfoot><tr style="background:#fef08a;font-weight:900"><td colspan="3" style="padding:10px;text-align:right">QUOTATION TOTAL</td><td style="padding:10px;text-align:right">${tot.toLocaleString()}</td><td></td></tr></tfoot></table>`; }
function custSaveQuote(){
  let name=custSelName(); if(!name) return alert('Choose Customer'); let lines=window._custQuoteLines||[]; if(!lines.length) return alert('Add at least 1 item');
  let tot=lines.reduce((a,l)=>a+l.total,0); let ref=document.getElementById('custQuoteRef')?.value||'QT-'+Date.now().toString().slice(-6); let date=document.getElementById('custQuoteDate')?.value||custToday();
  let q={id:Date.now(),customer:name,date,type:'Quotation',ref,desc:document.getElementById('custQuoteDesc')?.value||'',lines,amount:tot,deposit:0,balance:tot,status:'Open'};
  custGetQuotes().push(q); if(typeof save==='function') save(); document.getElementById('custQuoteBox').style.display='none'; window._custQuoteLines=[]; custRender();
  let w=window.open('','_blank'); w.document.write(`<html><head><title>Quotation ${ref}</title><style>body{font-family:Arial;padding:16px;font-size:13px}table{width:100%;border-collapse:collapse}th{background:#111;color:#fff;padding:6px;text-align:left}td{padding:6px;border-bottom:1px dashed #ccc}@media print{button{display:none}}</style></head><body><h2 style="text-align:center">${DB.biz?.name||''}</h2><h3 style="text-align:center">🧾 QUOTATION - ${ref}</h3><p>Customer: <b>${name}</b> | Date: ${date}</p><table><thead><tr><th>Item</th><th style="text-align:right">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Total</th></tr></thead><tbody>${lines.map(l=>`<tr><td>${l.name}</td><td style="text-align:right">${l.qty}</td><td style="text-align:right">${l.price.toLocaleString()}</td><td style="text-align:right">${l.total.toLocaleString()}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3" style="text-align:right"><b>TOTAL</b></td><td style="text-align:right"><b>${tot.toLocaleString()}</b></td></tr></tfoot></table><p>${document.getElementById('custQuoteDesc')?.value||''}</p><div style="text-align:center"><button onclick="window.print()" style="padding:10px 20px;background:#000;color:#fff;border:none;border-radius:8px">🖨️ Print Now</button></div></body></html>`); w.document.close();
}
// 5. SALES RETURNS - Receipt Filter - Search inputs now live inside this box in index.html
// ===== RETURNS: NO OVER-RETURN + STOCK BACK + REPORTS-READY =====
function custNormReceipt(v){ return String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,''); }
function custNormName(v){ return String(v||'').trim().toLowerCase(); }
function custAlreadyReturnedQty(receipt, itemName){
  let rNorm=custNormReceipt(receipt); let nNorm=custNormName(itemName); let total=0;
  (custGetReturns()||[]).forEach(r=>{
    if(custNormReceipt(r.receipt)!==rNorm) return;
    (r.lines||[]).forEach(l=>{ if(custNormName(l.name)===nNorm) total+=(+l.qty||0); });
  });
  return total;
}
// Helper for reports.js: returns total for date/store range. reports.js will call this.
function custReturnsTotal(from, to, store){
  let total=0;
  (custGetReturns()||[]).forEach(r=>{
    let d=String(r.date||'').slice(0,10);
    if(from && d<from) return; if(to && d>to) return;
    if(store && store!=='All Stores (Whole Business)' && r.store && r.store!==store) return;
    total+=(+r.amount||0);
  });
  return total;
}
function custReturnFilter(){
  let rec=(document.getElementById('custReturnReceipt')?.value||'').trim(); if(!rec) return alert('Enter Receipt Number first');
  // FIXED: POS saves sale as sale.no = R123456 - old code checked receipt/receiptNo/ref/id only, so it NEVER found it.
  // FIXED 2: Sales older than 90 days are in ARCHIVE (archGet().sales), not DB.sales - search there too.
  let norm=function(v){ return String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,''); };
  let qNorm=norm(rec);
  let qDigits=String(rec||'').replace(/\D/g,'');
  let matches=function(s){
    let candidates=[s.no, s.receipt, s.receiptNo, s.receiptNumber, s.ref, s.id, s.saleNo, s.invoiceNo];
    for(let c of candidates){
      if(!c) continue;
      let cNorm=norm(c);
      if(!cNorm) continue;
      if(cNorm===qNorm) return true;
      if(cNorm.includes(qNorm) || qNorm.includes(cNorm)) return true;
      let cDigits=String(c).replace(/\D/g,'');
      if(qDigits && cDigits && (cDigits===qDigits || cDigits.includes(cDigits) || qDigits.includes(cDigits))) return true;
    }
    return false;
  };
  let sales=DB.sales||DB.receipts||DB.salesList||[];
  let found=sales.filter(matches);
  let fromArchive=false;
  if(!found.length && typeof archGet==='function'){
    try{
      let archSales=(archGet().sales||[]);
      let archFound=archSales.filter(matches);
      if(archFound.length){ found=archFound; fromArchive=true; }
    }catch(e){}
  }
  let el=document.getElementById('custReturnItems');
  if(!el) return;
  if(!found.length){
    let last5=(sales||[]).slice(-5).reverse().map(s=>s.no||s.receipt||s.ref||s.id||'').filter(Boolean);
    el.innerHTML=`<p style="color:#b91c1c">No sale found with receipt <b>${rec}</b>.</p><p style="font-size:12px">POS receipts look like <b>R123456</b> - copy it exactly from the receipt. Try typing only the numbers, e.g. <b>123456</b>.</p>`+(last5.length?`<p style="font-size:12px">Last receipts in system: <b>${last5.join(', ')}</b> - try one of these to test.</p>`:`<p style="font-size:12px">No sales in DB.sales yet - make a sale first in POS.</p>`);
    window._custReturnSale=null; window._custReturnItems=[]; return;
  }
  let sale=found[0]; window._custReturnSale=sale; window._custReturnFromArchive=fromArchive; window._custReturnSaleStore=sale.store||sale.location||sale.storeName||''; let items=sale.items||sale.lines||sale.cart||[];
  if(!items.length){ el.innerHTML='<p>No items in this receipt.</p>'; return; }
  // NEW: compute already returned + remaining per item - same receipt + same item name
  let saleNo=sale.no||sale.receipt||sale.receiptNo||sale.ref||sale.id||rec;
  window._custReturnSaleNo=saleNo;
  window._custReturnItems=items.map((it,i)=>{
    let nm=it.name||it.item||('Item '+(i+1));
    let soldQty=+(it.qty||it.quantity||1);
    let already=custAlreadyReturnedQty(saleNo, nm);
    let remaining=Math.max(0, soldQty-already);
    return {idx:i,name:nm,qty:soldQty,price:+(it.sell||it.price||it.selling||0),selected:false,already:already,remaining:remaining};
  });
  let foundNo=saleNo;
  let foundCust=sale.customer||'';
  let foundTotal=sale.total||'';
  let foundDate=sale.date||sale.saleDate||'';
  custReturnRenderItems();
  let banner=document.createElement('div');
  banner.innerHTML=`<div style="background:#dcfce7;border:2px solid #059669;border-radius:8px;padding:8px;margin-bottom:8px">✅ Found Receipt: <b>${foundNo}</b>${fromArchive?' <b>(From Archive - older than 90 days)</b>':''}${foundCust?` | Customer on receipt: <b>${foundCust}</b>`:''}${foundDate?` | Date: ${foundDate}`:''}${foundTotal!==''?` | Total: <b>${foundTotal}</b>`:''}</div>`;
  el.prepend(banner);
}
function custReturnRenderItems(){ let el=document.getElementById('custReturnItems'); let items=window._custReturnItems||[]; el.innerHTML=`<p style="font-weight:700">Receipt: <b>${document.getElementById('custReturnReceipt').value}</b> - Click an item to select it. You can only return what is left.</p>`+items.map((it,i)=>{
    if(it.remaining<=0) return `<div style="padding:8px;border:2px solid #ddd;border-radius:8px;margin:4px 0;background:#f3f4f6;color:#888"><b>${it.name}</b> - Sold Qty: ${it.qty} - Already Returned: ${it.already} - <b>Can Return: 0 - FULLY RETURNED ✅</b></div>`;
    return `<div onclick="window._custReturnItems[${i}].selected=!window._custReturnItems[${i}].selected;custReturnRenderItems()" ondblclick="window._custReturnItems[${i}].selected=true;custReturnRenderItems()" style="padding:8px;border:2px solid ${it.selected?'#ef4444':'#ddd'};border-radius:8px;margin:4px 0;cursor:pointer;background:${it.selected?'#fef2f2':'#fff'}"><b>${it.selected?'✅ ':''}${it.name}</b> - Sold Qty: ${it.qty} - Already Returned: ${it.already} - <b>Can Return: ${it.remaining}</b> - Price: ${it.price.toLocaleString()} - <small>Click to select</small></div>`;
  }).join(''); }
function custReturnSelectAll(){ (window._custReturnItems||[]).forEach(it=>{ if(it.remaining>0) it.selected=true; }); custReturnRenderItems(); }
function custSaveReturn(){
  let name=custSelName(); if(!name) return alert('Choose Customer');
  let sel=(window._custReturnItems||[]).filter(it=>it.selected); if(!sel.length) return alert('Select at least 1 item to return');
  let qty=+document.getElementById('custReturnQty')?.value||0; if(!qty) return alert('Enter Qty to return');
  // NEW: Block over-return - same Qty box applies to EACH selected item, so check each one
  for(let it of sel){
    if(qty>it.remaining) return alert('❌ Cannot return '+qty+' x '+it.name+'\nSold: '+it.qty+' | Already Returned: '+it.already+' | Can Return: '+it.remaining+'\nEnter Qty of '+it.remaining+' or less.');
  }
  let rec=window._custReturnSaleNo||document.getElementById('custReturnReceipt')?.value||''; let reason=document.getElementById('custReturnReason')?.value||'Return';
  let saleStore=window._custReturnSaleStore||(window._custReturnSale? (window._custReturnSale.store||window._custReturnSale.location||''): '')||(typeof currentLocation!=='undefined'?currentLocation:'')||((DB.stores||[])[0]||'');
  let total=0; let lines=sel.map(it=>{ let t=qty*it.price; total+=t; return {name:it.name,qty,price:it.price,total:t}; });
  let returnDate=custToday();
  custGetReturns().push({id:Date.now(),customer:name,date:returnDate,receipt:rec,reason,lines,amount:total,status:'Saved',store:saleStore,fromArchive:!!window._custReturnFromArchive});
  custGetLedger().push({id:Date.now()+1,customer:name,date:returnDate,type:'Return',ref:'RET-'+rec,chq:'RET-'+rec,track:rec,desc:'Sales Return - Receipt '+rec+' - '+reason,store:saleStore,method:'',amount:total,debit:0,credit:total,by:''});
  // NEW: Put stock back to SAME store as original receipt
  if(!DB.movements) DB.movements=[];
  lines.forEach(l=>{
    let item=(DB.items||[]).find(x=>custNormName(x.name)===custNormName(l.name));
    if(!item) return;
    if(item.stock && typeof item.stock==='object'){
      item.stock[saleStore]= (+item.stock[saleStore]||0) + (+l.qty||0);
    } else if(typeof item.stock==='number'){
      item.stock=item.stock + (+l.qty||0);
    } else {
      if(!item.stock) item.stock={}; item.stock[saleStore]= (+item.stock[saleStore]||0) + (+l.qty||0);
    }
    DB.movements.unshift({date:new Date().toLocaleString(),item:l.name,type:'Return',qty:+l.qty,store:saleStore,user:(typeof me!=='undefined'&&me)?me.u:'system',cat:item.cat||'',dept:item.dept||''});
  });
  if(typeof audit==='function') audit('SALES RETURN', 'Receipt '+rec+' - '+lines.map(l=>l.qty+'x '+l.name).join(', ')+' - Total '+total+' - Stock restored to '+saleStore);
  if(typeof save==='function') save();
  // NEW: Clear working return after save - record stays in Cashiers Centre + Z-Report, not in this tab
  document.getElementById('custReturnBox').style.display='none';
  custClearReturnForm();
  custRender(); alert('✅ Return Saved: '+total.toLocaleString()+' for '+name+'\nReceipt: '+rec+'\nStock restored to: '+saleStore+'\n\nRecord is now in Cashiers Centre + Z-Report.');
}
// 6. LOYALTY
function custSaveLoyalty(){
  let name=document.getElementById('custLoyaltyName')?.value||custSelName(); if(!name) return alert('Enter Customer Name');
  let card=document.getElementById('custLoyaltyCard')?.value||''; if(!card) return alert('Enter Card Number (Phone No)');
  let issue=document.getElementById('custLoyaltyIssue')?.value||custToday(); let expiry=document.getElementById('custLoyaltyExpiry')?.value||'';
  let active=document.getElementById('custLoyaltyActive')?.checked; let suspended=document.getElementById('custLoyaltySuspended')?.checked;
  let ex=custGetLoyalty().find(l=>l.card===card); let data={id:Date.now(),customer:name,card,issue,expiry,status:suspended?'Suspended':(active?'Active':'Inactive')};
  if(ex) Object.assign(ex,data); else custGetLoyalty().push(data);
  if(typeof save==='function') save(); custLoyaltySearch(); alert('✅ Loyalty Card Saved: '+name+' - '+card+' - '+(suspended?'Suspended':'Active'));
}
function custLoyaltySearch(){
  let q=(document.getElementById('custLoyaltySearch')?.value||'').toLowerCase(); let el=document.getElementById('custLoyaltyResult'); if(!el) return;
  let all=custGetLoyalty(); let rows=q?all.filter(l=>(l.customer||'').toLowerCase().includes(q)||(l.card||'').includes(q)):all;
  if(!rows.length){ el.innerHTML='<p style="color:#999">No loyalty cards yet. Save one above.</p>'; return; }
  el.innerHTML=rows.map(l=>{ let total=custGetLedger().filter(x=>x.customer===l.customer && x.type==='Credit Sale').reduce((a,x)=>a+x.amount,0); let paid=custGetLedger().filter(x=>x.customer===l.customer && x.type==='Payment').reduce((a,x)=>a+x.amount,0); let points=Math.floor(total/100); return `<div style="border:2px solid #eab308;border-radius:10px;padding:10px;margin:6px 0;background:#fff"><b>${l.customer}</b> - Card: <b>${l.card}</b> - Issue: ${l.issue} - Expiry: ${l.expiry||'-'} - Status: <b>${l.status}</b><br>Total Credit Purchases: <b>${total.toLocaleString()}</b> | Total Paid: <b>${paid.toLocaleString()}</b> | <b>Points (1 per 100): ${points}</b> | Performance: ${points>=50?'⭐⭐⭐ VIP':points>=20?'⭐⭐ Good':'⭐ New'}</div>`; }).join('');
}
// EDIT / DELETE RECORD + RENDER + STATEMENT
function custEditRecord(){ let id=window._custSelectedId; if(!id) return alert('Click a row first, then Edit'); let e=custGetLedger().find(x=>x.id===id); if(!e) return alert('Not found'); let amt=prompt('Edit Amount for '+e.type+' '+e.ref+' (was '+e.amount+'):',e.amount); if(amt===null) return; e.amount=+amt||0; e.debit=(e.type==='Credit Sale'||e.type==='Adjustment')?e.amount:0; e.credit=(e.type==='Payment'||e.type==='Advance'||e.type==='Return')?e.amount:0; if(typeof save==='function') save(); custRender(); }
function custDeleteRecord(){ let id=window._custSelectedId; if(!id) return alert('Click a row first, then Delete to Nullify'); if(!confirm('Delete / Nullify this record?')) return; let i=custGetLedger().findIndex(x=>x.id===id); if(i>=0) custGetLedger().splice(i,1); window._custSelectedId=null; if(typeof save==='function') save(); custRender(); }
function custClearSearch(){ ['custSearchRef','custSearchReceipt','custSearchTrack'].forEach(id=>{let e=document.getElementById(id); if(e) e.value='';}); custRender(); }
function custRender(){
  let area=document.getElementById('custListArea'); if(!area) return; let name=custSelName(); let s=custFind(name);
  if(s){ let e1=document.getElementById('custHName'); if(e1) e1.value=s.name||''; let e2=document.getElementById('custHContact'); if(e2) e2.value=s.contact||''; let e3=document.getElementById('custHTel'); if(e3) e3.value=s.phone||''; let e4=document.getElementById('custHEmail'); if(e4) e4.value=s.email||''; let e5=document.getElementById('custHAddress'); if(e5) e5.value=s.address||''; let dn=document.getElementById('custDetailsName'); if(dn) dn.textContent=s.name||''; }
  if(!s){ area.innerHTML='<p style="color:#999">No customer selected. Click <b>1️⃣ NEW CUSTOMER</b>.</p>'; let bb=document.getElementById('custBalanceBar'); if(bb) bb.innerHTML=''; return; }
  let from=document.getElementById('custFrom')?.value||'', to=document.getElementById('custTo')?.value||'';
  let qRef=(document.getElementById('custSearchRef')?.value||'').toLowerCase(), qRec=(document.getElementById('custSearchReceipt')?.value||'').toLowerCase(), qTrack=(document.getElementById('custSearchTrack')?.value||'').toLowerCase();
  let all=custGetLedger().filter(l=>l.customer===name).sort((a,b)=>a.date.localeCompare(b.date)); let opening=+s.opening||0; let before=all.filter(l=>from && l.date<from); let balBefore=opening+before.reduce((sum,l)=>sum+(+l.debit||0)-(+l.credit||0),0);
  let rows=all.filter(l=> (!from||l.date>=from) && (!to||l.date<=to) && (!qRef||(l.ref||'').toLowerCase().includes(qRef)) && (!qTrack||(l.track||'').toLowerCase().includes(qTrack)) && (!qRec||(l.ref||'').toLowerCase().includes(qRec)||(l.track||'').toLowerCase().includes(qRec)) );
  let totDebit=rows.reduce((a,l)=>a+(+l.debit||0),0), totCredit=rows.reduce((a,l)=>a+(+l.credit||0),0); let bal=balBefore; let running=[]; rows.forEach(l=>{ bal+=(+l.debit||0)-(+l.credit||0); running.push(bal); }); let finalBal=bal;
  let status=finalBal>0?`<span style="background:#ef4444;padding:4px 10px;border-radius:8px">THEY OWE YOU (CREDIT)</span>`:finalBal<0?`<span style="background:#ec4899;padding:4px 10px;border-radius:8px">YOU OWE THEM (ADVANCE)</span>`:`<span style="background:#22c55e;padding:4px 10px;border-radius:8px">CLEARED ✅</span>`;
  let bb=document.getElementById('custBalanceBar'); if(bb) bb.innerHTML=`<span>Opening: ${(DB.biz?.currency||'KES')} ${opening.toLocaleString()}</span><span>B/F: ${balBefore.toLocaleString()}</span><span>Credit Sales +: ${totDebit.toLocaleString()}</span><span>Payments / Advance -: ${totCredit.toLocaleString()}</span><span style="background:#f59e0b;color:#000;padding:4px 10px;border-radius:8px">BALANCE: ${finalBal.toLocaleString()}</span>${status}`;
  let tab=window._custTab||'account';
  // FIXED: Details tab - show details card only, hide list
  if(tab==='details'){ let h=document.getElementById('custHeaderCard'); if(h) h.style.display='block'; area.innerHTML=''; return; }
  if(tab==='quotes'){ let qs=custGetQuotes().filter(q=>q.customer===name); area.innerHTML=`<h4>🧾 Quotations - ${name} (${qs.length})</h4>`+(qs.length?qs.map(q=>`<div style="border:1px solid #ddd;border-radius:8px;padding:8px;margin:6px 0"><b>${q.ref}</b> - ${q.date} - Total: <b>${q.amount.toLocaleString()}</b> - ${q.status}<br>${(q.lines||[]).map(l=>l.qty+'x '+l.name+' @ '+l.price).join(', ')}</div>`).join(''):'<p style="color:#999">No quotations</p>'); return; }
  if(tab==='returns'){ area.innerHTML=`<h4>↩️ Sales Returns - ${name}</h4><p style="color:#666">Returns are <b>NOT listed here anymore</b> — they disappear after you close this tab.<br>They are already saved in <b>Cashiers Centre</b> (red Return row) and in <b>Z-Report / Reports</b>.<br><br>To do a new return, enter Receipt Number above and click Search.</p>`; return; }
  if(tab==='loyalty'){ custLoyaltySearch(); let el=document.getElementById('custLoyaltyResult'); area.innerHTML=`<h4>⭐ Loyalty - ${name}</h4>`+(el?el.innerHTML:''); return; }
  area.innerHTML=`<h4>📒 Account - ${name} | ${from||'...'} to ${to||'...'}</h4><p style="font-size:12px;color:#666">Click a row to select it for Edit / Delete to Nullify.</p>`+`<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px;min-width:800px"><thead><tr style="background:#111827;color:#fff"><th style="padding:8px;text-align:left">Ref / Receipt</th><th style="padding:8px;text-align:left">Date</th><th style="padding:8px;text-align:left">Type</th><th style="padding:8px;text-align:left">Description</th><th style="padding:8px;text-align:right">Debit (+)</th><th style="padding:8px;text-align:right">Credit (-)</th><th style="padding:8px;text-align:right">Balance</th></tr></thead><tbody><tr style="background:#eff6ff"><td colspan="4" style="padding:8px"><b>Balance B/F (incl Opening)</b></td><td style="padding:8px;text-align:right">-</td><td style="padding:8px;text-align:right">-</td><td style="padding:8px;text-align:right"><b>${balBefore.toLocaleString()}</b></td></tr>${rows.map((l,i)=>{let sel=window._custSelectedId===l.id; return `<tr onclick="window._custSelectedId=${l.id};custRender()" style="border-bottom:1px solid #eee;cursor:pointer;${sel?'background:#fef08a':''}"><td style="padding:8px"><b>${l.ref}</b></td><td style="padding:8px">${l.date}</td><td style="padding:8px"><b>${l.type}</b></td><td style="padding:8px">${l.desc}<br><small style="color:#888">${l.track||''} ${l.method||''}</small></td><td style="padding:8px;text-align:right">${l.debit?l.debit.toLocaleString():''}</td><td style="padding:8px;text-align:right">${l.credit?l.credit.toLocaleString():''}</td><td style="padding:8px;text-align:right"><b>${running[i].toLocaleString()}</b></td></tr>`}).join('')}</tbody><tfoot><tr style="font-weight:900;background:#f5f3ff"><td colspan="4" style="padding:10px">TOTALS</td><td style="padding:10px;text-align:right">${totDebit.toLocaleString()}</td><td style="padding:10px;text-align:right">${totCredit.toLocaleString()}</td><td style="padding:10px;text-align:right">${finalBal.toLocaleString()}</td></tr></tfoot></table></div>`;
}
function custStatement(){
  let name=custSelName(); let s=custFind(name); if(!s) return alert('Choose Customer first');
  let from=document.getElementById('custFrom')?.value||'', to=document.getElementById('custTo')?.value||'';
  let all=custGetLedger().filter(l=>l.customer===name).sort((a,b)=>a.date.localeCompare(b.date)); let opening=+s.opening||0; let before=all.filter(l=>from && l.date<from); let balBefore=opening+before.reduce((sum,l)=>sum+(+l.debit||0)-(+l.credit||0),0);
  let rows=all.filter(l=> (!from||l.date>=from) && (!to||l.date<=to)); let bal=balBefore; let body=''; rows.forEach(l=>{ bal+=(+l.debit||0)-(+l.credit||0); body+=`<tr><td>${l.date}</td><td>${l.type}</td><td>${l.ref}</td><td>${l.desc}</td><td style="text-align:right">${l.debit?l.debit.toLocaleString():''}</td><td style="text-align:right">${l.credit?l.credit.toLocaleString():''}</td><td style="text-align:right"><b>${bal.toLocaleString()}</b></td></tr>`; });
  let w=window.open('','_blank'); w.document.write(`<html><head><title>Customer Statement - ${name}</title><style>@page{size:A4;margin:12mm}body{font-family:Arial;padding:12px;font-size:12px}table{width:100%;border-collapse:collapse}th{background:#111;color:#fff;padding:6px;text-align:left}td{padding:6px;border-bottom:1px dashed #ccc}@media print{button{display:none}}</style></head><body><h2 style="text-align:center">${DB.biz?.name||''}</h2><h3 style="text-align:center">📄 Customer Statement - ${name}</h3><p style="text-align:center">Tel: ${s.phone||''} | Address: ${s.address||''}</p><p style="text-align:center">Period: <b>${from} to ${to}</b> | Opening: ${opening.toLocaleString()} | B/F: ${balBefore.toLocaleString()} | <b>Balance: ${bal.toLocaleString()}</b></p><table><thead><tr><th>Date</th><th>Type</th><th>Ref</th><th>Description</th><th style="text-align:right">Debit</th><th style="text-align:right">Credit</th><th style="text-align:right">Balance</th></tr></thead><tbody>${body||'<tr><td colspan="7">No transactions</td></tr>'}</tbody></table><div style="margin-top:20px;display:flex;justify-content:space-between"><span>Prepared By: __________</span><span>Checked By: __________</span></div><div style="text-align:center"><button onclick="window.print()" style="padding:10px 20px;background:#000;color:#fff;border:none;border-radius:8px">🖨️ Print Now - A4</button></div></body></html>`); w.document.close();
}
function printCustomersReport(){ custStatement(); }
function custExportCSV(){ let name=custSelName(); let rows=custGetLedger().filter(l=>l.customer===name); let csv='Date,Type,Ref,Description,Debit,Credit,Balance\n'; let bal=+(custFind(name)?.opening||0); rows.sort((a,b)=>a.date.localeCompare(b.date)).forEach(l=>{ bal+=(+l.debit||0)-(+l.credit||0); csv+=`${l.date},${l.type},${l.ref},"${(l.desc||'').replace(/"/g,'')}",${l.debit||0},${l.credit||0},${bal}\n`; }); let blob=new Blob([csv],{type:'text/csv'}); let a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='Customer-'+name+'-Statement.csv'; a.click(); }
document.addEventListener('DOMContentLoaded', ()=>{ custFill(); setTimeout(custFill,500); setTimeout(custFill,1500); });
setInterval(()=>{ let s=document.getElementById('custSel'); if(s && s.options.length<=1) custFill(); },3000);