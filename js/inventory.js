// ===== js/inventory.js - COMPLETE - Inventory + Transfer + Receive + Search + View Perm + Movement Ledger (Category + Department) =====
// LAYOUT ONLY: Transfer Centre borrowed from picture - NO information changed
// DEFAULT DATES ONLY: Ledger + Transfer filters default to TODAY, unless you change them

// ---------- PERMISSIONS ----------
function getMyPerms(){
  if(!me) return [];
  if(Array.isArray(me.perms)) return me.perms;
  if(typeof ROLE_TEMPLATES!=='undefined' && ROLE_TEMPLATES[me.role]) return ROLE_TEMPLATES[me.role];
  if(DB.roleTemplates && DB.roleTemplates[me.role]) return DB.roleTemplates[me.role];
  return [];
}
function canViewInventoryStatus(){
  if(!me) return false;
  if(me.role==='admin') return true;
  let perms=getMyPerms();
  if(!Array.isArray(perms)) return false;
  let keys=['view_inventory','inventory_view','inventory_status','view_status','view_inventory_status','inventory','see_inventory','inventory_view_status'];
  for(let k of keys){ if(perms.includes(k)) return true; }
  return false;
}
function canTransfer(action){
  if(!me) return false;
  if(me.role==='admin') return true;
  let perms=getMyPerms();
  if(action==='dispatch') return perms.includes('dispatch') || perms.includes('dispatch_transfer');
  if(action==='receive') return perms.includes('receive') || perms.includes('receive_transfer') || perms.includes('dispatch') || perms.includes('request_transfer') || perms.includes('approve_transfer');
  return perms.includes(action);
}
function canEditTransfer(tr){
  if(!tr) return false;
  if(me.role==='admin') return true;
  let isOwner = tr.by === (me.u || me.username || me.name);
  let isById = tr.byId && me.id && tr.byId===me.id;
  if((isOwner||isById) && tr.status==='PENDING' && canTransfer('request_transfer')) return true;
  if(canTransfer('approve_transfer') && ['PENDING','APPROVED'].includes(tr.status)) return true;
  return false;
}
function saveTransferSelection(){
  let f=document.getElementById('tFrom'), t=document.getElementById('tTo');
  if(f) window._tFrom=f.value; if(t) window._tTo=t.value;
}
function getItemBarcode(it){ return String(it.barcode||it.code||it.sku||it.bar||it.itemCode||''); }
function getItemCat(it){ return it.cat||it.category||it.catName||''; }
function getItemDept(it){ return it.dept||it.department||it.dep||it.section||''; }
// ---------- DEFAULT DATE HELPER - ONLY ADDITION ----------
function todayISO(){ return new Date().toISOString().slice(0,10); }

// ---------- ITEM 1: INVENTORY STATUS BY LOCATION ----------
function renderInvStatusByLocation(){
  let sel=document.getElementById('invStatusLocation');
  let box=document.getElementById('invStatusReport');
  if(!sel||!box) return;
  if(!canViewInventoryStatus()){
    box.innerHTML=`<div style="background:#fef2f2;border:1px solid #fecaca;padding:16px;border-radius:10px;text-align:center"><div style="font-size:28px">🔒</div><b style="color:#dc2626">Access Denied - Inventory (View Status)</b><p style="color:#666;margin:6px 0">You do NOT have permission to view Inventory Status by Location.<br>You can still do Stock Request / Transfer.</p></div>`;
    return;
  }
  if(!sel.dataset.filled){
    sel.innerHTML='<option value="">-- Choose Location --</option><option value="ALL">ALL Locations</option>'+(DB.stores||[]).map(s=>`<option value="${s}">${s}</option>`).join('');
    sel.dataset.filled='1';
  }
  let loc=sel.value;
  if(!loc){ box.innerHTML='<p style="color:#999;padding:12px">Choose a location above to see its stock report.</p>'; return; }
  let rows=[],totalQty=0,totalBuy=0,totalTurnover=0,totalMargin=0;
  (DB.items||[]).forEach(it=>{
    let qty = loc==='ALL' ? Object.values(it.stock||{}).reduce((a,b)=>a+(+b||0),0) : (it.stock&&it.stock[loc])||0;
    let buyVal = qty*(+it.buy||0);
    let turnoverVal = qty*(+it.sell||0);
    let marginVal = turnoverVal - buyVal;
    totalQty+=qty; totalBuy+=buyVal; totalTurnover+=turnoverVal; totalMargin+=marginVal;
    rows.push({it,qty,buyVal,turnoverVal,marginVal});
  });
  rows.sort((a,b)=>b.qty-a.qty);
  let title = loc==='ALL' ? 'ALL Locations' : loc;
  window._lastInvReport = {title, rows, totalQty, totalBuy, totalTurnover, totalMargin, count: rows.length};
  box.innerHTML=`<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr style="background:#7c3aed;color:#fff"><th style="text-align:left;padding:10px">#</th><th style="text-align:left;padding:10px">Item</th><th style="text-align:left;padding:10px">Category</th><th style="text-align:center;padding:10px">Qty in ${title}</th><th style="text-align:right;padding:10px">Buy Price</th><th style="text-align:right;padding:10px">Sell Price</th><th style="text-align:right;padding:10px">Buy Value</th><th style="text-align:right;padding:10px">Turnover Value</th><th style="text-align:right;padding:10px">Margin Value</th><th style="text-align:right;padding:10px">Status</th></tr></thead><tbody>${rows.map((r,i)=>{let status=r.qty<=0?'OUT OF STOCK':r.qty<5?'LOW':'IN STOCK';return `<tr style="border-bottom:1px solid #eee"><td style="padding:10px">${i+1}</td><td style="padding:10px"><b>${r.it.name}</b></td><td style="padding:10px">${r.it.cat||''}</td><td style="padding:10px;text-align:center"><b>${r.qty}</b></td><td style="padding:10px;text-align:right">${DB.biz.currency} ${r.it.buy||0}</td><td style="padding:10px;text-align:right">${DB.biz.currency} ${r.it.sell||0}</td><td style="padding:10px;text-align:right">${DB.biz.currency} ${r.buyVal.toLocaleString()}</td><td style="padding:10px;text-align:right">${DB.biz.currency} ${r.turnoverVal.toLocaleString()}</td><td style="padding:10px;text-align:right"><b>${DB.biz.currency} ${r.marginVal.toLocaleString()}</b></td><td style="padding:10px;text-align:right">${status}</td></tr>`}).join('')}</tbody><tfoot><tr style="background:#f5f3ff;font-weight:900;border-top:3px solid #7c3aed"><td style="padding:12px" colspan="3">TOTALS - ${title} (${rows.length} Items)</td><td style="padding:12px;text-align:center">${totalQty}</td><td></td><td></td><td style="padding:12px;text-align:right">${DB.biz.currency} ${totalBuy.toLocaleString()}</td><td style="padding:12px;text-align:right">${DB.biz.currency} ${totalTurnover.toLocaleString()}</td><td style="padding:12px;text-align:right">${DB.biz.currency} ${totalMargin.toLocaleString()}</td><td></td></tr></tfoot></table></div><button onclick="printInvStatus()" style="margin-top:14px;padding:10px 18px;background:#7c3aed;color:#fff;border:none;border-radius:8px">🖨️ Print / Save PDF</button>`;
}
function printInvStatus(){
  if(!canViewInventoryStatus()) return alert('⛔ You do NOT have Inventory (View Status) permission.');
  let r = window._lastInvReport; if(!r) return alert('Choose a location first');
  let w = window.open('', '_blank');
  w.document.write(`<html><head><title>Inventory - ${r.title}</title><style>body{font-family:Arial;padding:20px} table{width:100%;border-collapse:collapse;font-size:13px} th{background:#7c3aed;color:#fff;padding:8px;text-align:left} td{padding:8px;border-bottom:1px solid #ddd} tfoot td{background:#f5f3ff;font-weight:900;border-top:3px solid #7c3aed} @media print{button{display:none}}</style></head><body><h2 style="text-align:center;color:#7c3aed">${DB.biz.name}</h2><h3 style="text-align:center">📦 Inventory Status - ${r.title}</h3><p style="text-align:center">Date: ${new Date().toLocaleString()} | Items: ${r.count}</p><table><thead><tr><th>#</th><th>Item</th><th>Cat</th><th>Qty</th><th>Buy</th><th>Sell</th><th>Buy Value</th><th>Turnover</th><th>Margin</th><th>Status</th></tr></thead><tbody>${r.rows.map((x,i)=>{let s=x.qty<=0?'OUT':x.qty<5?'LOW':'IN';return `<tr><td>${i+1}</td><td>${x.it.name}</td><td>${x.it.cat||''}</td><td>${x.qty}</td><td>${x.it.buy||0}</td><td>${x.it.sell||0}</td><td>${x.buyVal.toLocaleString()}</td><td>${x.turnoverVal.toLocaleString()}</td><td>${x.marginVal.toLocaleString()}</td><td>${s}</td></tr>`}).join('')}</tbody><tfoot><tr><td colspan="3">TOTALS</td><td>${r.totalQty}</td><td></td><td></td><td>${r.totalBuy.toLocaleString()}</td><td>${r.totalTurnover.toLocaleString()}</td><td>${r.totalMargin.toLocaleString()}</td><td></td></tr></tfoot></table><br><p>Signature: ______________</p><button onclick="window.print()">🖨️ Print Now</button></body></html>`);
  w.document.close();
}

// ---------- SEARCHABLE ITEM PICKER FOR TRANSFER ----------
function ensureItemSearchUI(){
  let oldSel=document.getElementById('tItem'); if(!oldSel) return;
  if(document.getElementById('tItemSearch')){ filterTransferItems(); return; }
  oldSel.style.display='none';
  let wrap=document.createElement('div'); wrap.id='tItemSearchWrap';
  wrap.style.cssText='display:inline-block;position:relative;min-width:280px;vertical-align:top';
  wrap.innerHTML=`<input type="text" id="tItemSearch" placeholder="🔍 Type item name or barcode..." autocomplete="off" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:6px"><div id="tItemList" style="display:none;position:absolute;top:100%;left:0;right:0;max-height:220px;overflow:auto;background:#fff;border:1px solid #ddd;border-radius:8px;box-shadow:0 8px 20px rgba(0,0,0,0.12);z-index:99"></div><div id="tItemSelected" style="font-size:12px;color:#16a34a;margin-top:4px"></div>`;
  oldSel.parentNode.insertBefore(wrap, oldSel.nextSibling);
  let inp=document.getElementById('tItemSearch');
  inp.addEventListener('input', filterTransferItems);
  inp.addEventListener('focus', ()=>{ filterTransferItems(); });
  inp.addEventListener('keydown', (e)=>{
    if(e.key==='Enter'){ e.preventDefault(); let first=document.querySelector('#tItemList [data-idx]'); if(first) selectTransferItem(+first.dataset.idx); }
    if(e.key==='Escape'){ document.getElementById('tItemList').style.display='none'; }
  });
  document.addEventListener('click', (e)=>{
    let w=document.getElementById('tItemSearchWrap'); let l=document.getElementById('tItemList');
    if(w && l && !w.contains(e.target)) l.style.display='none';
  });
  inp.addEventListener('change', ()=>{
    let q=inp.value.trim().toLowerCase(); if(!q) return;
    let exact=(DB.items||[]).findIndex(it=>getItemBarcode(it).toLowerCase()===q);
    if(exact>=0) selectTransferItem(exact);
  });
  filterTransferItems();
}
function filterTransferItems(){
  let inp=document.getElementById('tItemSearch'); let list=document.getElementById('tItemList'); let oldSel=document.getElementById('tItem');
  if(!inp||!list||!oldSel) return;
  let from=document.getElementById('tFrom')?.value || '';
  let q=inp.value.trim().toLowerCase();
  let matches=(DB.items||[]).map((it,idx)=>({it,idx})).filter(({it})=>{
    if(!q) return true;
    let name=(it.name||'').toLowerCase(); let cat=(it.cat||'').toLowerCase(); let bc=getItemBarcode(it).toLowerCase();
    return name.startsWith(q) || name.includes(q) || cat.includes(q) || bc.includes(q);
  });
  matches.sort((a,b)=>{
    let an=(a.it.name||'').toLowerCase(), bn=(b.it.name||'').toLowerCase();
    let aS=an.startsWith(q)?0:1, bS=bn.startsWith(q)?0:1;
    if(aS!==bS) return aS-bS; return an.localeCompare(bn);
  });
  let show=matches.slice(0,50);
  if(!show.length){ list.innerHTML='<div style="padding:10px;color:#999">No item found</div>'; list.style.display='block'; return; }
  list.innerHTML=show.map(({it,idx})=>{
    let st=(it.stock&&it.stock[from])||0; let bc=getItemBarcode(it);
    let sel = String(oldSel.value)===String(idx) ? 'background:#f0fdf4;border-left:3px solid #16a34a;' : '';
    return `<div data-idx="${idx}" onclick="selectTransferItem(${idx})" style="padding:8px 10px;cursor:pointer;border-bottom:1px solid #f1f1f1;${sel}"><b>${it.name}</b> <span style="color:#888;font-size:12px">${bc? ' | Barcode: '+bc : ''} | ${it.cat||''}</span><br><small style="color:${st>0?'#16a34a':'#dc2626'}">Stock in ${from}: <b>${st}</b> | Sell: ${DB.biz.currency} ${it.sell||0}</small></div>`;
  }).join('');
  if(document.activeElement===inp) list.style.display='block';
}
function selectTransferItem(idx){
  let oldSel=document.getElementById('tItem'); let inp=document.getElementById('tItemSearch'); let list=document.getElementById('tItemList'); let selBox=document.getElementById('tItemSelected');
  if(!oldSel||!inp) return; oldSel.value=idx;
  let it=DB.items[idx]; if(!it) return;
  let from=document.getElementById('tFrom')?.value || ''; let st=(it.stock&&it.stock[from])||0; let bc=getItemBarcode(it);
  inp.value=it.name;
  if(selBox) selBox.innerHTML=`✅ Selected: <b>${it.name}</b> ${bc? '| Barcode: '+bc : ''} | Stock in ${from}: <b>${st}</b>`;
  if(list) list.style.display='none';
  let q=document.getElementById('tQty'); if(q) q.focus();
}
function clearTransferItemSearch(){
  let inp=document.getElementById('tItemSearch'); let selBox=document.getElementById('tItemSelected'); let oldSel=document.getElementById('tItem');
  if(inp) inp.value=''; if(selBox) selBox.innerHTML=''; if(oldSel) oldSel.value='';
}

// ---------- REQUEST / DISPATCHED DATE HELPERS ----------
function ensureRequestDateUI(){
  if(document.getElementById('tReqDate')) return;
  let linesEl=document.getElementById('transferLines'); if(!linesEl) return;
  let div=document.createElement('div'); let today=todayISO();
  div.innerHTML=`<label style="font-size:13px">📅 Request Date: <input type="date" id="tReqDate" value="${today}" style="padding:7px;border:1px solid #ddd;border-radius:6px"></label><small style="color:#888"> - change it if transfer is for another day</small>`;
  linesEl.parentNode.insertBefore(div, linesEl);
}
function getRequestDateISO(tr){
  if(tr.dateISO) return tr.dateISO;
  let d=new Date(tr.date); if(!isNaN(d)) return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  return '';
}
function getTransferDateISO(tr){
  if(tr.receivedDateISO) return tr.receivedDateISO;
  if(tr.dispatchedDateISO) return tr.dispatchedDateISO;
  if(tr.dispatchedDate){ let d=new Date(tr.dispatchedDate); if(!isNaN(d)) return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
  return getRequestDateISO(tr);
}
// --- Borrowed layout helpers: split Date + Time, Total Cost, Comments ---
function splitTransferDateTime(tr){
  let iso=getRequestDateISO(tr); let time='';
  if(tr.date){ let m=String(tr.date).match(/(\d{1,2}:\d{2}(:\d{2})?\s?[AP]M?)/i); if(m) time=m[0]; }
  return {date:iso||tr.date||'', time:time||'-'};
}
function transferTotalCost(tr){
  return (tr.items||[]).reduce((a,x)=>{ let it=DB.items[x.idx]; return a + x.qty*((it&&+it.buy)||0); },0);
}
function transferComments(tr){
  return tr.receiveNote || tr.reason || '';
}
function setTransferTab(tab){
  window._transferTab=tab;
  renderTransferSection();
}
// Filter UIs - toolbar style like picture, same IDs / same fields
function ensureRequestFilterUI(){
  if(document.getElementById('tReqFrom')) return;
  let reqEl=document.getElementById('transferRequests'); if(!reqEl) return;
  let stores=(DB.stores||[]).map(s=>`<option value="${s}">${s}</option>`).join('');
  let div=document.createElement('div'); div.id='requestFilterBox';
  div.innerHTML=`<div style="background:#f8fafc;border:1px solid #e2e8f0;padding:10px;border-radius:10px;margin:10px 0"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label style="font-size:12px">From Date<br><input type="date" id="tReqFrom" onchange="renderTransferSection()" style="padding:7px"></label><label style="font-size:12px">To Date<br><input type="date" id="tReqTo" onchange="renderTransferSection()" style="padding:7px"></label><label style="font-size:12px">🔍 Search Item<br><input type="text" id="tReqSearch" placeholder="Type item name..." oninput="renderTransferSection()" style="padding:7px;width:170px"></label><label style="font-size:12px">From Location<br><select id="tReqFromLoc" onchange="renderTransferSection()" style="padding:7px"><option value="">All From</option>${stores}</select></label><label style="font-size:12px">To Location<br><select id="tReqToLoc" onchange="renderTransferSection()" style="padding:7px"><option value="">All To</option>${stores}</select></label><label style="font-size:12px">Status<br><select id="tReqStatus" onchange="renderTransferSection()" style="padding:7px"><option value="">All Status</option><option value="PENDING">PENDING</option><option value="APPROVED">APPROVED</option><option value="REJECTED">REJECTED</option></select></label><button onclick="filterRequests()" style="background:#2563eb;color:#fff;border:none;padding:8px 14px;border-radius:6px">🔍 Filter</button><button onclick="clearRequestFilter()" style="background:#fff;border:1px solid #999;padding:8px 14px;border-radius:6px">Clear</button><button onclick="printRequestList()" style="background:#111827;color:#fff;border:none;padding:8px 14px;border-radius:6px">🖨️ Print List</button></div><div id="requestCount" style="margin-top:8px;font-size:13px"></div></div>`;
  reqEl.parentNode.insertBefore(div, reqEl);
  // DEFAULT = TODAY, unless user already chose a date (kept in window._reqFrom/_reqTo)
  if(window._reqFrom===undefined) window._reqFrom=todayISO();
  if(window._reqTo===undefined) window._reqTo=todayISO();
  document.getElementById('tReqFrom').value=window._reqFrom;
  document.getElementById('tReqTo').value=window._reqTo;
  if(window._reqSearch) document.getElementById('tReqSearch').value=window._reqSearch;
  if(window._reqFromLoc) document.getElementById('tReqFromLoc').value=window._reqFromLoc;
  if(window._reqToLoc) document.getElementById('tReqToLoc').value=window._reqToLoc;
  if(window._reqStatus) document.getElementById('tReqStatus').value=window._reqStatus;
}
function getFilteredRequests(){
  let all=(DB.transfers||[]).filter(t=>t.status!=='DISPATCHED' && t.status!=='RECEIVED');
  // If no date chosen yet, default to TODAY - do not show All
  let from=document.getElementById('tReqFrom')?.value || window._reqFrom || todayISO();
  let to=document.getElementById('tReqTo')?.value || window._reqTo || todayISO();
  let search=(document.getElementById('tReqSearch')?.value || window._reqSearch || '').toLowerCase().trim();
  let fromLoc=document.getElementById('tReqFromLoc')?.value || window._reqFromLoc || '';
  let toLoc=document.getElementById('tReqToLoc')?.value || window._reqToLoc || '';
  let status=document.getElementById('tReqStatus')?.value || window._reqStatus || '';
  window._reqFrom=from; window._reqTo=to; window._reqSearch=search; window._reqFromLoc=fromLoc; window._reqToLoc=toLoc; window._reqStatus=status;
  let list=all.filter(tr=>{
    let d=getRequestDateISO(tr);
    if(from && d<from) return false; if(to && d>to) return false;
    if(fromLoc && tr.from!==fromLoc) return false; if(toLoc && tr.to!==toLoc) return false;
    if(status && tr.status!==status) return false;
    if(search && !tr.items.some(x=>x.name.toLowerCase().includes(search))) return false;
    return true;
  });
  return {list, from, to, search, fromLoc, toLoc, status};
}
function filterRequests(){ renderTransferSection(); }
function clearRequestFilter(){
  let t=todayISO();
  window._reqFrom=t; window._reqTo=t; window._reqSearch=''; window._reqFromLoc=''; window._reqToLoc=''; window._reqStatus='';
  let f=document.getElementById('tReqFrom'); if(f) f.value=t;
  let tt=document.getElementById('tReqTo'); if(tt) tt.value=t;
  ['tReqSearch','tReqFromLoc','tReqToLoc','tReqStatus'].forEach(id=>{ let e=document.getElementById(id); if(e) e.value=''; });
  renderTransferSection();
}
function printRequestList(){
  let {list, from, to}=getFilteredRequests(); if(!list.length) return alert('No transfer requests in this filter');
  let w=window.open('','_blank');
  w.document.write(`<html><head><title>Transfer Requests</title><style>body{font-family:Arial;padding:20px} table{width:100%;border-collapse:collapse;font-size:13px} th{background:#2563eb;color:#fff;padding:8px;text-align:left} td{padding:8px;border-bottom:1px solid #ddd} @media print{button{display:none}}</style></head><body><h2 style="text-align:center">${DB.biz.name}</h2><h3 style="text-align:center">📋 Transfer Requests</h3><p style="text-align:center">Request Date From: ${from||'All'} To: ${to||'All'} | Count: ${list.length} | Printed: ${new Date().toLocaleString()}</p><table><thead><tr><th>#</th><th>Transfer No</th><th>Request Date</th><th>From → To</th><th>Status</th><th>Items</th><th>Total Qty</th><th>Requested By</th></tr></thead><tbody>${list.map((tr,i)=>`<tr><td>${i+1}</td><td><b>${tr.no}</b></td><td>${tr.date}</td><td>${tr.from} → ${tr.to}</td><td>${tr.status}</td><td>${tr.items.map(x=>x.name+' x '+x.qty).join('<br>')}</td><td><b>${tr.items.reduce((a,b)=>a+b.qty,0)}</b></td><td>${tr.by}</td></tr>`).join('')}</tbody></table><br><p>Signature: ______________</p><button onclick="window.print()">🖨️ Print Now</button></body></html>`);
  w.document.close();
}
function ensureDispatchedFilterUI(){
  if(document.getElementById('tDispFrom')) return;
  let reqEl=document.getElementById('transferRequests'); if(!reqEl) return;
  let stores=(DB.stores||[]).map(s=>`<option value="${s}">${s}</option>`).join('');
  let div=document.createElement('div');
  div.innerHTML=`<div style="background:#f5f3ff;border:1px solid #ede9fe;padding:10px;border-radius:10px;margin-top:10px"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label style="font-size:12px">From Date<br><input type="date" id="tDispFrom" onchange="renderTransferSection()" style="padding:7px"></label><label style="font-size:12px">To Date<br><input type="date" id="tDispTo" onchange="renderTransferSection()" style="padding:7px"></label><label style="font-size:12px">🔍 Search Item<br><input type="text" id="tDispSearch" placeholder="Type item name..." oninput="renderTransferSection()" style="padding:7px;width:170px"></label><label style="font-size:12px">From Location<br><select id="tDispFromLoc" onchange="renderTransferSection()" style="padding:7px"><option value="">All From</option>${stores}</select></label><label style="font-size:12px">To Location<br><select id="tDispToLoc" onchange="renderTransferSection()" style="padding:7px"><option value="">All To</option>${stores}</select></label><label style="font-size:12px">Status<br><select id="tDispStatus" onchange="renderTransferSection()" style="padding:7px"><option value="">All (Dispatched + Received)</option><option value="DISPATCHED">DISPATCHED - Waiting Receipt</option><option value="RECEIVED">RECEIVED</option></select></label><button onclick="filterDispatched()" style="background:#7c3aed;color:#fff;border:none;padding:8px 14px;border-radius:6px">🔍 Filter</button><button onclick="clearDispatchedFilter()" style="background:#fff;border:1px solid #999;padding:8px 14px;border-radius:6px">Clear</button><button onclick="printDispatchedList()" style="background:#111827;color:#fff;border:none;padding:8px 14px;border-radius:6px">🖨️ Print List</button></div><div id="dispatchedCount" style="margin-top:8px;font-size:13px"></div></div><div id="dispatchedList" style="margin-top:10px"></div>`;
  reqEl.parentNode.insertBefore(div, reqEl.nextSibling);
  if(window._dispFrom===undefined) window._dispFrom=todayISO();
  if(window._dispTo===undefined) window._dispTo=todayISO();
  document.getElementById('tDispFrom').value=window._dispFrom;
  document.getElementById('tDispTo').value=window._dispTo;
  if(window._dispSearch) document.getElementById('tDispSearch').value=window._dispSearch;
  if(window._dispFromLoc) document.getElementById('tDispFromLoc').value=window._dispFromLoc;
  if(window._dispToLoc) document.getElementById('tDispToLoc').value=window._dispToLoc;
  if(window._dispStatus) document.getElementById('tDispStatus').value=window._dispStatus;
}
function getFilteredDispatched(){
  let all=(DB.transfers||[]).filter(t=>t.status==='DISPATCHED' || t.status==='RECEIVED');
  let from=document.getElementById('tDispFrom')?.value || window._dispFrom || todayISO();
  let to=document.getElementById('tDispTo')?.value || window._dispTo || todayISO();
  let search=(document.getElementById('tDispSearch')?.value || window._dispSearch || '').toLowerCase().trim();
  let fromLoc=document.getElementById('tDispFromLoc')?.value || window._dispFromLoc || '';
  let toLoc=document.getElementById('tDispToLoc')?.value || window._dispToLoc || '';
  let status=document.getElementById('tDispStatus')?.value || window._dispStatus || '';
  window._dispFrom=from; window._dispTo=to; window._dispSearch=search; window._dispFromLoc=fromLoc; window._dispToLoc=toLoc; window._dispStatus=status;
  let list=all.filter(tr=>{
    let d=getTransferDateISO(tr);
    if(from && d<from) return false; if(to && d>to) return false;
    if(fromLoc && tr.from!==fromLoc) return false; if(toLoc && tr.to!==toLoc) return false;
    if(status && tr.status!==status) return false;
    if(search && !tr.items.some(x=>x.name.toLowerCase().includes(search))) return false;
    return true;
  });
  return {list, from, to, search, fromLoc, toLoc, status};
}
function filterDispatched(){ renderTransferSection(); }
function clearDispatchedFilter(){
  let t=todayISO();
  window._dispFrom=t; window._dispTo=t; window._dispSearch=''; window._dispFromLoc=''; window._dispToLoc=''; window._dispStatus='';
  let f=document.getElementById('tDispFrom'); if(f) f.value=t;
  let tt=document.getElementById('tDispTo'); if(tt) tt.value=t;
  ['tDispSearch','tDispFromLoc','tDispToLoc','tDispStatus'].forEach(id=>{ let e=document.getElementById(id); if(e) e.value=''; });
  renderTransferSection();
}
function printDispatchedList(){
  let {list, from, to}=getFilteredDispatched(); if(!list.length) return alert('No dispatched / received transfers');
  let w=window.open('','_blank');
  w.document.write(`<html><head><title>Dispatched List</title><style>body{font-family:Arial;padding:20px} table{width:100%;border-collapse:collapse;font-size:13px} th{background:#7c3aed;color:#fff;padding:8px;text-align:left} td{padding:8px;border-bottom:1px solid #ddd} @media print{button{display:none}}</style></head><body><h2 style="text-align:center">${DB.biz.name}</h2><h3 style="text-align:center">🚚 Dispatched / Received Transfers</h3><p style="text-align:center">From: ${from||'All'} To: ${to||'All'} | Count: ${list.length} | Printed: ${new Date().toLocaleString()}</p><table><thead><tr><th>#</th><th>Transfer No</th><th>Request Date</th><th>Dispatched Date</th><th>Received Date</th><th>From → To</th><th>Status</th><th>Items</th><th>Total Qty</th><th>Requested By</th><th>Dispatched By</th><th>Received By</th></tr></thead><tbody>${list.map((tr,i)=>`<tr><td>${i+1}</td><td><b>${tr.no}</b></td><td>${tr.date}</td><td>${tr.dispatchedDate||'-'}</td><td>${tr.receivedDate||'-'}</td><td>${tr.from} → ${tr.to}</td><td>${tr.status}</td><td>${tr.items.map(x=>x.name+' x '+x.qty).join('<br>')}</td><td><b>${tr.items.reduce((a,b)=>a+b.qty,0)}</b></td><td>${tr.by}</td><td>${tr.dispatchedBy||'-'}</td><td>${tr.receivedBy||'-'}</td></tr>`).join('')}</tbody></table><br><p>Signature: ______________</p><button onclick="window.print()">🖨️ Print Now</button></body></html>`);
  w.document.close();
}

// ---------- TRANSFER SECTION - BORROWED LAYOUT ----------
function transferRowButtons(tr, idx, isDispatchedView){
  let btns='';
  if(!isDispatchedView){
    if(tr.status==='PENDING' && canTransfer('approve_transfer')) btns+=`<button onclick="approveTransfer(${idx})" style="background:#16a34a;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-size:12px">✅ Approve</button> `;
    if((tr.status==='PENDING'||tr.status==='APPROVED') && canEditTransfer(tr)) btns+=`<button onclick="editTransfer(${idx})" style="background:#f59e0b;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-size:12px">✏️ Edit</button> `;
    if(tr.status==='PENDING' && canTransfer('approve_transfer')) btns+=`<button onclick="rejectTransfer(${idx})" style="background:#dc2626;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-size:12px">❌ Reject</button> `;
    if(tr.status==='APPROVED' && canTransfer('dispatch')) btns+=`<button onclick="dispatchTransfer(${idx})" style="background:#7c3aed;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-size:12px">🚚 Dispatch</button> `;
    if(!btns && tr.status!=='REJECTED') btns+=`<small style="color:#888">⏳ Waiting</small> `;
  } else {
    if(tr.status==='DISPATCHED' && canTransfer('receive')) btns+=`<button onclick="receiveTransfer(${idx})" style="background:#16a34a;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-size:12px">📥 Receive</button> `;
  }
  btns+=`<button onclick="printTransfer(${idx},'thermal')" style="background:#111827;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-size:12px">🧾 Thermal</button> <button onclick="printTransfer(${idx},'a4')" style="background:#fff;border:1px solid #111827;padding:5px 8px;border-radius:6px;font-size:12px">🖨️ A4</button>`;
  return btns;
}
function buildTransferTable(list, isDispatchedView){
  if(!list.length) return `<p style="color:#999;padding:10px">No transfers in this view / filter.</p>`;
  let head=`<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px;min-width:1150px"><thead><tr style="background:#1f2937;color:#fff"><th style="text-align:left;padding:9px">Ref #</th><th style="text-align:left;padding:9px">Date</th><th style="text-align:left;padding:9px">Time</th><th style="text-align:left;padding:9px">From</th><th style="text-align:left;padding:9px">To</th><th style="text-align:right;padding:9px">Qty</th><th style="text-align:right;padding:9px">Total Cost</th><th style="text-align:left;padding:9px">Status</th><th style="text-align:left;padding:9px">Requested By</th><th style="text-align:left;padding:9px">Dispatched By</th><th style="text-align:left;padding:9px">Received By</th><th style="text-align:left;padding:9px">Items / Comments</th><th style="text-align:left;padding:9px">Actions</th></tr></thead><tbody>`;
  let body=list.slice().reverse().map(tr=>{
    let idx=DB.transfers.indexOf(tr); let dt=splitTransferDateTime(tr);
    let color=tr.status==='PENDING'?'#fef3c7':tr.status==='APPROVED'?'#dbeafe':tr.status==='REJECTED'?'#fee2e2':tr.status==='DISPATCHED'?'#fef9c3':'#dcfce7';
    return `<tr style="border-bottom:1px solid #eee"><td style="padding:8px"><b>${tr.no}</b></td><td style="padding:8px;white-space:nowrap">${dt.date}</td><td style="padding:8px;white-space:nowrap">${dt.time}</td><td style="padding:8px">${tr.from}</td><td style="padding:8px">${tr.to}</td><td style="padding:8px;text-align:right"><b>${tr.items.reduce((a,b)=>a+b.qty,0)}</b></td><td style="padding:8px;text-align:right">${DB.biz.currency} ${transferTotalCost(tr).toLocaleString()}</td><td style="padding:8px"><span style="background:${color};padding:4px 8px;border-radius:20px;font-size:11px;font-weight:800">${tr.status}</span></td><td style="padding:8px">${tr.by}</td><td style="padding:8px">${tr.dispatchedBy||'-'}</td><td style="padding:8px">${tr.receivedBy||'-'}</td><td style="padding:8px;font-size:12px">${tr.items.map(x=>`${x.name} x <b>${x.qty}</b>`).join('<br>')}${transferComments(tr)?`<br><i style="color:#666">${transferComments(tr)}</i>`:''}</td><td style="padding:8px;white-space:nowrap">${transferRowButtons(tr, idx, isDispatchedView)}</td></tr>`;
  }).join('');
  return head+body+`</tbody></table></div>`;
}
function renderTransferSection(){
  let f=document.getElementById('tFrom'), t=document.getElementById('tTo'), it=document.getElementById('tItem');
  if(!f||!t||!it) return;
  if(!DB.transfers) DB.transfers=[];
  if(!window._transferLines) window._transferLines=[];
  if(!window._transferTab) window._transferTab='requisitions';
  let stores = DB.stores||[];
  let fromVal = window._tFrom || f.value || stores[0] || '';
  let toVal = window._tTo || t.value || stores[1] || stores[0] || '';
  f.innerHTML = stores.map(s=>`<option value="${s}" ${s===fromVal?'selected':''}>${s}</option>`).join('');
  t.innerHTML = stores.map(s=>`<option value="${s}" ${s===toVal?'selected':''}>${s}</option>`).join('');
  window._tFrom = f.value; window._tTo = t.value;
  let from = f.value;
  it.innerHTML = (DB.items||[]).map((item,idx)=>{
    let st = (item.stock && item.stock[from])||0;
    return `<option value="${idx}">${item.name} - Stock in ${from}: ${st}</option>`;
  }).join('');
  ensureItemSearchUI(); ensureRequestDateUI();
  let builder=document.getElementById('transferBuilder');
  if(builder && !document.getElementById('transferToolbar')){
    let tb=document.createElement('div'); tb.id='transferToolbar';
    tb.innerHTML=`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"><button onclick="document.getElementById('tItemSearch')&&document.getElementById('tItemSearch').focus()" style="background:#2563eb;color:#fff;border:none;padding:8px 12px;border-radius:6px">➕ New Transfer</button><button onclick="submitTransferRequest()" style="background:#059669;color:#fff;border:none;padding:8px 12px;border-radius:6px">📤 Submit Request</button><button onclick="printRequestList()" style="background:#111827;color:#fff;border:none;padding:8px 12px;border-radius:6px">🖨️ Print List</button><span style="font-size:12px;color:#666;align-self:center">Cashier: Request &nbsp;|&nbsp; Manager / Supervisor / Admin: Approve / Dispatch / Reject &nbsp;|&nbsp; One request = MANY items</span></div><div style="display:flex;gap:12px;flex-wrap:wrap"><div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;min-width:180px"><b style="font-size:12px">SELECT LOCATIONS</b><div style="margin-top:8px;font-size:12px">From Location</div><div id="locFromMirror" style="font-size:12px;color:#666"></div><div style="margin-top:8px;font-size:12px">To Location</div><div id="locToMirror" style="font-size:12px;color:#666"></div><div style="margin-top:8px;font-size:11px;color:#888">Use From / To dropdowns in the card header above.</div></div><div style="flex:1;min-width:280px"><div style="font-size:12px;color:#666">Item / Qty - type name or scan barcode</div><div id="transferBuilderInner"></div></div></div>`;
    builder.parentNode.insertBefore(tb, builder);
  }
  let inner=document.getElementById('transferBuilderInner');
  if(inner && builder && builder.parentNode){
    if(!inner.dataset.moved){
      while(builder.firstChild){ inner.appendChild(builder.firstChild); }
      inner.dataset.moved='1';
    }
  }
  let mf=document.getElementById('locFromMirror'); if(mf) mf.textContent=window._tFrom||'';
  let mt=document.getElementById('locToMirror'); if(mt) mt.textContent=window._tTo||'';
  let linesEl=document.getElementById('transferLines');
  if(linesEl){ linesEl.innerHTML = window._transferLines.length ? window._transferLines.map((l,i)=>`<div style="display:flex;justify-content:space-between;padding:8px;border:1px solid #eee;border-radius:8px;margin:4px 0"><span><b>${l.name}</b> x ${l.qty}</span><button onclick="removeTransferLine(${i})" style="background:#fee2e2;color:#dc2626;border:none;padding:4px 8px;border-radius:6px">x Remove</button></div>`).join('') : '<p style="color:#999;font-size:13px">No items added yet.</p>'; }
  let reqEl=document.getElementById('transferRequests');
  if(reqEl){
    ensureRequestFilterUI();
    ensureDispatchedFilterUI();
    let {list: active} = getFilteredRequests();
    let {list: disp} = getFilteredDispatched();
    let countEl=document.getElementById('requestCount');
    if(countEl) countEl.innerHTML = `Showing <b>${active.length}</b> requisitions`;
    let dCountEl=document.getElementById('dispatchedCount');
    if(dCountEl) dCountEl.innerHTML = `Showing <b>${disp.length}</b> dispatched / received`;
    let isReq = window._transferTab==='requisitions';
    let tabStyle=(on)=> on ? 'background:#1f2937;color:#fff;border:none;padding:8px 16px;border-radius:8px 8px 0 0;font-weight:800' : 'background:#e5e7eb;color:#111;border:none;padding:8px 16px;border-radius:8px 8px 0 0';
    if(!document.getElementById('transferTabs')){
      let tabs=document.createElement('div'); tabs.id='transferTabs';
      tabs.innerHTML=`<div style="display:flex;gap:4px;margin-top:14px"><button id="tabReqBtn" onclick="setTransferTab('requisitions')">📋 Requisitions</button><button id="tabDispBtn" onclick="setTransferTab('transfers')">🚚 Transfers</button><span style="margin-left:auto;align-self:center;font-size:12px;color:#666">From Date / To Date + Filter in the box below</span></div>`;
      let fb=document.getElementById('requestFilterBox'); if(fb) fb.parentNode.insertBefore(tabs, fb);
    }
    let rb=document.getElementById('tabReqBtn'); if(rb) rb.style.cssText=tabStyle(isReq);
    let db=document.getElementById('tabDispBtn'); if(db) db.style.cssText=tabStyle(!isReq);
    let reqBox=document.getElementById('requestFilterBox'); if(reqBox) reqBox.style.display=isReq?'block':'none';
    let dispFilter=document.getElementById('tDispFrom'); let dispFilterBox=dispFilter?dispFilter.closest('div').parentNode:null;
    if(dispFilterBox && dispFilterBox.parentNode) dispFilterBox.style.display=!isReq?'block':'none';
    if(isReq){ reqEl.innerHTML=buildTransferTable(active,false); }
    else { reqEl.innerHTML=buildTransferTable(disp,true); }
    let dispEl=document.getElementById('dispatchedList'); if(dispEl) dispEl.innerHTML='';
  }
}
function removeTransferLine(i){ window._transferLines.splice(i,1); renderTransferSection(); }
function addTransferLine(){
  if(!canTransfer('request_transfer')) return alert('⛔ No Request Transfer permission.');
  let f=document.getElementById('tFrom'), it=document.getElementById('tItem'), q=document.getElementById('tQty');
  let idx=+it.value; let item=DB.items[idx]; if(!item) return alert('Select an item');
  let qty=+q.value||0; if(qty<=0) return alert('Enter Qty');
  let st=(item.stock&&item.stock[f.value])||0;
  if(qty>st && !confirm(`Only ${st} in ${f.value}. Still add ${qty}?`)) return;
  let ex=window._transferLines.find(x=>x.idx===idx);
  if(ex) ex.qty+=qty; else window._transferLines.push({idx, name:item.name, qty, stockAtAdd:st});
  q.value=''; clearTransferItemSearch(); renderTransferSection();
}
function submitTransferRequest(){
  if(!canTransfer('request_transfer')) return alert('⛔ No Request Transfer permission.');
  let f=document.getElementById('tFrom'), t=document.getElementById('tTo');
  if(!window._transferLines || !window._transferLines.length) return alert('Add at least 1 item first');
  if(f.value===t.value) return alert('From and To cannot be same');
  if(!DB.transfers) DB.transfers=[];
  let picked=document.getElementById('tReqDate')?.value || todayISO();
  let reqDate=new Date(picked+'T12:00:00');
  let tr={no:'TR'+Date.now().toString().slice(-6), from:f.value, to:t.value, items:JSON.parse(JSON.stringify(window._transferLines)), status:'PENDING', by: me? (me.u||me.username||me.name):'', byId: me?me.id:'', date: reqDate.toLocaleString(), dateISO: picked, approvedBy:'', dispatchedBy:'', receivedBy:'', reason:''};
  DB.transfers.push(tr); window._transferLines=[];
  if(typeof audit==='function') audit('TRANSFER REQUEST', tr.no+' '+tr.from+' -> '+tr.to+' Date:'+picked);
  if(typeof save==='function') save();
  renderTransferSection(); alert('✅ Request Submitted: '+tr.no);
}
function approveTransfer(i){
  if(!canTransfer('approve_transfer')) return alert('⛔ Only Approve permission.');
  let tr=DB.transfers[i]; tr.status='APPROVED'; tr.approvedBy=me?me.u:'';
  if(typeof audit==='function') audit('TRANSFER APPROVED', tr.no);
  if(typeof save==='function') save(); renderTransferSection(); alert('✅ Approved: '+tr.no);
}
function rejectTransfer(i){
  if(!canTransfer('approve_transfer')) return alert('⛔ Only Approve permission.');
  let tr=DB.transfers[i]; let why=prompt('Reason for rejection?','Not approved'); if(why===null) return;
  tr.status='REJECTED'; tr.reason=why; tr.approvedBy=me?me.u:'';
  if(typeof audit==='function') audit('TRANSFER REJECTED', tr.no+' '+why);
  if(typeof save==='function') save(); renderTransferSection();
}
function editTransfer(i){
  let tr=DB.transfers[i];
  if(!canEditTransfer(tr)) return alert('⛔ You cannot edit this transfer.');
  if(tr.status==='DISPATCHED' || tr.status==='RECEIVED') return alert('Already dispatched, cannot edit');
  let nf=prompt('From:', tr.from); if(nf===null) return;
  let nt=prompt('To:', tr.to); if(nt===null) return;
  if(nf && nt){ tr.from=nf; tr.to=nt; }
  let nd=prompt('Request Date (YYYY-MM-DD):', tr.dateISO||getRequestDateISO(tr)); if(nd!==null && nd){ tr.dateISO=nd; tr.date=new Date(nd+'T12:00:00').toLocaleString(); }
  tr.items.forEach(x=>{ let nq=prompt('Qty for '+x.name+' (was '+x.qty+'):', x.qty); if(nq!==null && +nq>0) x.qty=+nq; });
  if(typeof audit==='function') audit('TRANSFER EDITED', tr.no);
  if(typeof save==='function') save(); renderTransferSection(); alert('✅ Edited: '+tr.no);
}
function dispatchTransfer(i){
  if(!canTransfer('dispatch')) return alert('⛔ Only Dispatch permission.');
  let tr=DB.transfers[i];
  if(tr.status!=='APPROVED') return alert('Must Approve first. Current: '+tr.status);
  for(let x of tr.items){ let item=DB.items[x.idx]; let st=(item.stock&&item.stock[tr.from])||0; if(st < x.qty) return alert(`❌ Not enough ${x.name} in ${tr.from}: ${st}, needed ${x.qty}`); }
  if(!confirm(`DISPATCH ${tr.no}?\n${tr.from} → ${tr.to}\n${tr.items.map(x=>x.name+' x '+x.qty).join('\n')}`)) return;
  tr.items.forEach(x=>{
    let item=DB.items[x.idx]; if(!item) return; if(!item.stock) item.stock={};
    item.stock[tr.from]=(item.stock[tr.from]||0)-x.qty;
    item.stock[tr.to]=(item.stock[tr.to]||0)+x.qty;
  });
  tr.status='DISPATCHED'; tr.dispatchedBy=me?me.u:''; tr.dispatchedDateISO=todayISO(); tr.dispatchedDate=new Date().toLocaleString();
  if(typeof audit==='function') audit('TRANSFER DISPATCHED', tr.no);
  if(typeof save==='function') save(); renderTransferSection(); renderInvStatusByLocation(); alert('✅ Dispatched!'); printTransfer(i,'thermal');
}
function receiveTransfer(i){
  if(!canTransfer('receive')) return alert('⛔ No Receive permission.');
  let tr=DB.transfers[i];
  if(tr.status!=='DISPATCHED') return alert('Only DISPATCHED can be received. Current: '+tr.status);
  let note=prompt(`RECEIVE ${tr.no} at ${tr.to}?\n\n${tr.items.map(x=>x.name+' x '+x.qty).join('\n')}\n\nType note if shortage / damage, or leave blank:`, '');
  if(note===null) return;
  tr.status='RECEIVED'; tr.receivedBy=me?me.u:''; tr.receivedDateISO=todayISO(); tr.receivedDate=new Date().toLocaleString(); tr.receiveNote=note||'';
  if(typeof audit==='function') audit('TRANSFER RECEIVED', tr.no+' at '+tr.to);
  if(typeof save==='function') save(); renderTransferSection(); alert('✅ Received at '+tr.to); printTransfer(i,'thermal');
}
function printTransfer(i, format){
  let tr=DB.transfers[i]; if(!tr) return;
  let isThermal = format==='thermal'; let w=window.open('','_blank');
  if(isThermal){
    w.document.write(`<html><head><title>Transfer ${tr.no}</title><style>@page{size:80mm auto;margin:0} *{box-sizing:border-box} body{font-family:Arial,sans-serif;width:72mm;margin:0 auto;padding:4mm 2mm;font-size:11px;color:#000;line-height:1.4} .center{text-align:center} .biz{font-size:15px;font-weight:900;margin:0;text-transform:uppercase} hr{border:none;border-top:1px dashed #000;margin:6px 0} table{width:100%;border-collapse:collapse;table-layout:fixed} th{font-size:10px;text-align:left;padding:4px 2px;border-bottom:1px solid #000} td{font-size:11px;padding:4px 2px;border-bottom:1px dashed #ccc;word-wrap:break-word} th.qty,td.qty{text-align:center;white-space:nowrap;width:12mm} .total td{border-top:1px solid #000;font-weight:900;padding:6px 2px;font-size:12px} .sign{margin-top:14px;line-height:2.2} .sign span{display:block;border-bottom:1px solid #000;height:18px} @media print{button{display:none}}</style></head><body><div class="center"><div class="biz">${DB.biz.name}</div><div>${DB.biz.footer||''}</div><div style="font-size:13px;font-weight:900;margin:6px 0">🔄 STOCK TRANSFER</div><p><b>${tr.no}</b><br>${tr.date}</p></div><hr><div><b>From:</b> ${tr.from}<br><b>To:</b> ${tr.to}<br><b>Status:</b> ${tr.status}<br><b>Requested By:</b> ${tr.by}<br><b>Approved By:</b> ${tr.approvedBy||'-'}<br><b>Dispatched By:</b> ${tr.dispatchedBy||'-'}<br><b>Received By:</b> ${tr.receivedBy||'-'}${tr.receiveNote?'<br><b>Receive Note:</b> '+tr.receiveNote:''}</div><hr><table><thead><tr><th style="width:6mm">#</th><th>Item</th><th class="qty">Qty</th></tr></thead><tbody>${tr.items.map((x,idx)=>`<tr><td>${idx+1}</td><td>${x.name}</td><td class="qty"><b>${x.qty}</b></td></tr>`).join('')}</tbody><tfoot><tr class="total"><td colspan="2">TOTAL QTY</td><td class="qty">${tr.items.reduce((a,b)=>a+b.qty,0)}</td></tr></tfoot></table><hr><div class="sign">From Signature:<span></span>To Signature:<span></span>Received By:<span></span></div><div class="center"><button onclick="window.print()" style="margin-top:10px;padding:10px 20px;background:#000;color:#fff;border:none;border-radius:6px">🖨️ Print Now</button></div></body></html>`);
  } else {
    w.document.write(`<html><head><title>Transfer ${tr.no}</title><style>@page{size:A4;margin:15mm} body{font-family:Arial;padding:20px;font-size:13px;max-width:190mm;margin:0 auto} table{width:100%;border-collapse:collapse;margin-top:14px} th{background:#7c3aed;color:#fff;padding:10px;text-align:left} td{padding:10px;border-bottom:1px solid #eee} @media print{button{display:none}}</style></head><body><h2 style="text-align:center;color:#7c3aed">${DB.biz.name}</h2><h3 style="text-align:center">🔄 STOCK TRANSFER - ${tr.no}</h3><p style="text-align:center">${tr.date} | Status: <b>${tr.status}</b></p><p><b>From:</b> ${tr.from} | <b>To:</b> ${tr.to} | <b>Requested:</b> ${tr.by} | <b>Received:</b> ${tr.receivedBy||'-'}</p><table><thead><tr><th>#</th><th>Item</th><th style="text-align:right">Qty</th></tr></thead><tbody>${tr.items.map((x,idx)=>`<tr><td>${idx+1}</td><td>${x.name}</td><td style="text-align:right"><b>${x.qty}</b></td></tr>`).join('')}</tbody><tfoot><tr><td colspan="2"><b>TOTAL</b></td><td style="text-align:right"><b>${tr.items.reduce((a,b)=>a+b.qty,0)}</b></td></tr></tfoot></table><div style="text-align:center"><button onclick="window.print()" style="padding:10px 20px;background:#7c3aed;color:#fff;border:none;border-radius:8px">🖨️ Print Now</button></div></body></html>`);
  }
  w.document.close();
}

// ---------- STOCK MOVEMENT LEDGER - CATEGORY + DEPARTMENT ----------
function ensureMovementUI(){
  if(document.getElementById('mvFrom')){
    // Keep user's chosen dates - only set TODAY on first load
    let mf=document.getElementById('mvFrom'), mt=document.getElementById('mvTo');
    if(window._mvFrom===undefined && !mf.value){ window._mvFrom=todayISO(); mf.value=todayISO(); }
    if(window._mvTo===undefined && !mt.value){ window._mvTo=todayISO(); mt.value=todayISO(); }
    if(mf.value) window._mvFrom=mf.value;
    if(mt.value) window._mvTo=mt.value;
    let catEl=document.getElementById('mvCat');
    if(catEl){
      let cur=catEl.value || window._mvCat || 'ALL';
      let cats=[...new Set((DB.items||[]).map(it=>getItemCat(it)).filter(Boolean))].sort();
      catEl.innerHTML=`<option value="ALL">All Categories</option>`+cats.map(c=>`<option value="${c}">${c}</option>`).join('');
      if([...catEl.options].some(o=>o.value===cur)) catEl.value=cur;
      window._mvCat=catEl.value;
    }
    let deptEl=document.getElementById('mvDept');
    if(deptEl){
      let cur=deptEl.value || window._mvDept || 'ALL';
      let depts=[...new Set((DB.items||[]).map(it=>getItemDept(it)).filter(Boolean))].sort();
      if(!depts.length && (DB.departments||DB.depts)) depts=[...(DB.departments||DB.depts)];
      deptEl.innerHTML=`<option value="ALL">All Departments</option>`+depts.map(d=>`<option value="${d}">${d}</option>`).join('');
      if([...deptEl.options].some(o=>o.value===cur)) deptEl.value=cur;
      window._mvDept=deptEl.value;
    }
    let itemEl=document.getElementById('mvItem');
    if(itemEl){
      let cur=itemEl.value || 'ALL';
      itemEl.innerHTML=`<option value="ALL">All Items</option>`+(DB.items||[]).map((it,i)=>`<option value="${i}">${it.name}</option>`).join('');
      if([...itemEl.options].some(o=>o.value===cur)) itemEl.value=cur;
    }
    return;
  }
  let box=document.getElementById('invStatusReport'); if(!box) return;
  let div=document.createElement('div'); div.id='movementBox';
  let cats=[...new Set((DB.items||[]).map(it=>getItemCat(it)).filter(Boolean))].sort();
  let depts=[...new Set((DB.items||[]).map(it=>getItemDept(it)).filter(Boolean))].sort();
  if(!depts.length && (DB.departments||DB.depts)) depts=[...(DB.departments||DB.depts)];
  // DEFAULT = TODAY for Ledger - first creation only
  if(window._mvFrom===undefined) window._mvFrom=todayISO();
  if(window._mvTo===undefined) window._mvTo=todayISO();
  div.innerHTML=`<div style="background:#fff;border:1px solid #ddd;border-radius:10px;padding:12px;margin-top:16px"><b>📒 Stock Movement - Ledger</b><br><br><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label>From: <input type="date" id="mvFrom" value="${window._mvFrom}" onchange="renderStockMovement()"></label><label>To: <input type="date" id="mvTo" value="${window._mvTo}" onchange="renderStockMovement()"></label><label>Category: <select id="mvCat" onchange="renderStockMovement()" style="padding:7px;min-width:140px"><option value="ALL">All Categories</option>${cats.map(c=>`<option value="${c}">${c}</option>`).join('')}</select></label><label>Department: <select id="mvDept" onchange="renderStockMovement()" style="padding:7px;min-width:140px"><option value="ALL">All Departments</option>${depts.map(d=>`<option value="${d}">${d}</option>`).join('')}</select></label><label>Item: <select id="mvItem" onchange="renderStockMovement()" style="padding:7px;min-width:180px"><option value="ALL">All Items</option>${(DB.items||[]).map((it,i)=>`<option value="${i}">${it.name}</option>`).join('')}</select></label><label>Location: <select id="mvLoc" onchange="renderStockMovement()" style="padding:7px"><option value="ALL">All</option>${(DB.stores||[]).map(s=>`<option value="${s}">${s}</option>`).join('')}</select></label><button onclick="renderStockMovement()" style="background:#2563eb;color:#fff;border:none;padding:7px 14px;border-radius:6px">🔄 Refresh</button><button onclick="printStockMovement()" style="background:#111827;color:#fff;border:none;padding:7px 14px;border-radius:6px">🖨️ Print</button></div><div id="movementList" style="margin-top:12px;overflow:auto"></div></div>`;
  box.parentNode.insertBefore(div, box.nextSibling);
}
function getMovementRows(){
  let from=document.getElementById('mvFrom')?.value || window._mvFrom || todayISO();
  let to=document.getElementById('mvTo')?.value || window._mvTo || todayISO();
  window._mvFrom=from; window._mvTo=to;
  let itemIdx=document.getElementById('mvItem')?.value||'ALL';
  let loc=document.getElementById('mvLoc')?.value||'ALL';
  let cat=document.getElementById('mvCat')?.value||'ALL';
  let dept=document.getElementById('mvDept')?.value||'ALL';
  window._mvCat=cat; window._mvDept=dept;
  let rows=[];
  (DB.transfers||[]).forEach(tr=>{
    if(!['DISPATCHED','RECEIVED'].includes(tr.status)) return;
    let d = tr.dispatchedDateISO || getTransferDateISO(tr);
    if(from && d<from) return;
    if(to && d>to) return;
    tr.items.forEach(x=>{
      let it=DB.items[x.idx]||{name:x.name,buy:0,sell:0,cat:''};
      let itemCat=getItemCat(it); let itemDept=getItemDept(it);
      if(cat!=='ALL' && itemCat!==cat) return;
      if(dept!=='ALL' && itemDept!==dept) return;
      if(itemIdx!=='ALL' && String(x.idx)!==String(itemIdx)) return;
      if(loc==='ALL'||loc===tr.from) rows.push({id:tr.no,date:tr.dispatchedDate||tr.date,dateISO:d,type:'Location Transfer-'+tr.no.slice(-5),user:tr.dispatchedBy||tr.by,name:'Transfer To: '+tr.to+'-'+tr.no.slice(-5),cat:itemCat,dept:itemDept,itemName:it.name,cost:it.buy||0,price:it.sell||0,uom:'PCS',qty:-x.qty,loc:tr.from,comment:'Stock Transfers',sort:itemCat+'|'+itemDept+'|'+it.name+'|'+tr.from+'|'+d+'-1'});
      if(loc==='ALL'||loc===tr.to) rows.push({id:tr.no,date:tr.receivedDate||tr.dispatchedDate||tr.date,dateISO:tr.receivedDateISO||d,type:'Location Transfer-'+tr.no.slice(-5),user:tr.receivedBy||tr.dispatchedBy||tr.by,name:'Transfer From: '+tr.from+'-'+tr.no.slice(-5),cat:itemCat,dept:itemDept,itemName:it.name,cost:it.buy||0,price:it.sell||0,uom:'PCS',qty:+x.qty,loc:tr.to,comment:'Stock Transfers',sort:itemCat+'|'+itemDept+'|'+it.name+'|'+tr.to+'|'+(tr.receivedDateISO||d)+'-2'});
    });
  });
  rows.sort((a,b)=>a.sort.localeCompare(b.sort));
  return {rows, from, to, itemIdx, loc, cat, dept};
}
function renderStockMovement(){
  if(!canViewInventoryStatus()){
    let el=document.getElementById('movementList');
    if(el) el.innerHTML='<p style="color:#dc2626">🔒 You do NOT have Inventory (View Status) permission.</p>';
    return;
  }
  ensureMovementUI();
  let {rows, from, to, loc, cat, dept}=getMovementRows();
  let el=document.getElementById('movementList'); if(!el) return;
  let html=`<table style="width:100%;border-collapse:collapse;font-size:13px;min-width:1100px"><thead><tr style="background:#f3f4f6"><th style="text-align:left;padding:8px;border-bottom:2px solid #ddd">ID</th><th style="text-align:left;padding:8px;border-bottom:2px solid #ddd">Date</th><th style="text-align:left;padding:8px;border-bottom:2px solid #ddd">Type</th><th style="text-align:left;padding:8px;border-bottom:2px solid #ddd">User</th><th style="text-align:left;padding:8px;border-bottom:2px solid #ddd">Name</th><th style="text-align:left;padding:8px;border-bottom:2px solid #ddd">Category</th><th style="text-align:left;padding:8px;border-bottom:2px solid #ddd">Department</th><th style="text-align:right;padding:8px;border-bottom:2px solid #ddd">Cost</th><th style="text-align:right;padding:8px;border-bottom:2px solid #ddd">Price</th><th style="text-align:left;padding:8px;border-bottom:2px solid #ddd">UOM</th><th style="text-align:right;padding:8px;border-bottom:2px solid #ddd">Quantity</th><th style="text-align:right;padding:8px;border-bottom:2px solid #ddd">Balance</th><th style="text-align:left;padding:8px;border-bottom:2px solid #ddd">Stock Location</th><th style="text-align:left;padding:8px;border-bottom:2px solid #ddd">Comments</th></tr></thead><tbody>`;
  let obByKey={};
  (DB.transfers||[]).forEach(tr=>{
    tr.items.forEach(x=>{
      let it=DB.items[x.idx]; if(!it) return;
      let itemCat=getItemCat(it); let itemDept=getItemDept(it);
      [tr.from,tr.to].forEach(L=>{
        let k=itemCat+'|'+itemDept+'|'+it.name+'|'+L;
        if(obByKey[k]===undefined){
          let cur=(it.stock&&it.stock[L])||0; let totalNet=0;
          (DB.transfers||[]).forEach(t2=>{ if(!['DISPATCHED','RECEIVED'].includes(t2.status)) return; t2.items.forEach(y=>{ if(y.idx===x.idx){ if(t2.from===L) totalNet-=y.qty; if(t2.to===L) totalNet+=y.qty; } }); });
          obByKey[k]=cur-totalNet;
        }
      });
    });
  });
  let shownOB=new Set(); let running={}; let currentGroup='';
  rows.forEach((r)=>{
    let grp=(r.cat||'No Category')+' | '+(r.dept||'No Department');
    if(grp!==currentGroup){ currentGroup=grp; html+=`<tr style="background:#eff6ff"><td colspan="14" style="padding:8px;font-weight:900;color:#1d4ed8">📁 CATEGORY: ${r.cat||'No Category'} &nbsp; | &nbsp; 🏢 DEPARTMENT: ${r.dept||'No Department'}</td></tr>`; }
    let key=r.cat+'|'+r.dept+'|'+r.itemName+'|'+r.loc;
    if(!shownOB.has(key)){
      shownOB.add(key); let ob=obByKey[key]||0; running[key]=ob;
      html+=`<tr><td style="padding:8px;border-bottom:1px solid #eee"></td><td style="padding:8px;border-bottom:1px solid #eee"></td><td style="padding:8px;border-bottom:1px solid #eee">Balance B/F</td><td style="padding:8px;border-bottom:1px solid #eee"></td><td style="padding:8px;border-bottom:1px solid #eee">${r.itemName}</td><td style="padding:8px;border-bottom:1px solid #eee">${r.cat||'-'}</td><td style="padding:8px;border-bottom:1px solid #eee">${r.dept||'-'}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right">0.00</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right">0.00</td><td style="padding:8px;border-bottom:1px solid #eee"></td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right">0.00</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${ob.toFixed(2)}</td><td style="padding:8px;border-bottom:1px solid #eee">${r.loc}</td><td style="padding:8px;border-bottom:1px solid #eee">SUM OF PRIOR MOV...</td></tr>`;
    }
    running[key]=(running[key]||0)+r.qty; let bal=running[key];
    let qtyStyle = r.qty<0 ? 'background:#fecaca;color:#991b1b;font-weight:800' : 'color:#065f46';
    html+=`<tr><td style="padding:8px;border-bottom:1px solid #eee">${r.id.slice(-5)}</td><td style="padding:8px;border-bottom:1px solid #eee">${r.date}</td><td style="padding:8px;border-bottom:1px solid #eee">${r.type}</td><td style="padding:8px;border-bottom:1px solid #eee">${r.user}</td><td style="padding:8px;border-bottom:1px solid #eee">${r.name}</td><td style="padding:8px;border-bottom:1px solid #eee"><b>${r.cat||'-'}</b></td><td style="padding:8px;border-bottom:1px solid #eee"><b>${r.dept||'-'}</b></td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${(+r.cost).toFixed(2)}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${(+r.price).toFixed(2)}</td><td style="padding:8px;border-bottom:1px solid #eee">${r.uom}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right;${qtyStyle}">${r.qty.toFixed(2)}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right;font-weight:700">${bal.toFixed(2)}</td><td style="padding:8px;border-bottom:1px solid #eee">${r.loc}</td><td style="padding:8px;border-bottom:1px solid #eee">${r.comment}</td></tr>`;
  });
  if(!rows.length) html+=`<tr><td colspan="14" style="padding:16px;text-align:center;color:#999">No stock movements in this filter.</td></tr>`;
  html+=`</tbody></table><p style="font-size:12px;color:#888;margin-top:8px">Category: ${cat} | Department: ${dept} | From: ${from||'All'} To: ${to||'All'} | Location: ${loc} | Rows: ${rows.length}</p>`;
  el.innerHTML=html;
  window._lastMovement={rows, from, to, loc, cat, dept, html};
}
function printStockMovement(){
  if(!canViewInventoryStatus()) return alert('⛔ No Inventory (View Status) permission.');
  let m=window._lastMovement; if(!m||!m.rows.length) return alert('No movements to print');
  let w=window.open('','_blank');
  w.document.write(`<html><head><title>Stock Movement</title><style>@page{size:A4 landscape;margin:10mm} body{font-family:Arial;padding:10px;font-size:11px} table{width:100%;border-collapse:collapse} th{background:#111;color:#fff;padding:6px;text-align:left;font-size:10px} td{padding:6px;border-bottom:1px solid #ddd} @media print{button{display:none}}</style></head><body><h2 style="text-align:center">${DB.biz.name}</h2><h3 style="text-align:center">📒 Stock Movement - Category: ${m.cat} | Dept: ${m.dept} | ${m.loc} | ${m.from||'All'} to ${m.to||'All'}</h3>${m.html}<br><p>Signature: ______________</p><button onclick="window.print()">🖨️ Print Now</button></body></html>`);
  w.document.close();
}

// ---------- MAIN ----------
function renderInventory(){ renderInvStatusByLocation(); renderTransferSection(); renderStockMovement(); }