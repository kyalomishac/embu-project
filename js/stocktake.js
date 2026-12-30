// ===== js/stocktake.js - SEPARATE - Stock Take: Excel-like Enter + Compare + Update =====
// Borrowed from pictures: Pic1=Enter form, Pic2=Audit Report, Pic3/4=Excel Compare Sheet
// Rule: Same item can be counted on Bottom + Top + Another Shelf. Each shelf = 1 line. System ADDS them.
// Does NOT touch Transfer / Ledger / POS. Only updates stock[store] for counted items, on Apply.
// FIXED ONLY: Apply now logs to DB.movements so Stock Movement shows Stock Take before -> counted, diff qty.

function stToday(){ return new Date().toISOString().slice(0,10); }
function stGetStore(){
  let s=document.getElementById('stStore');
  if(s && s.value) return s.value;
  let dl=document.getElementById('defaultLocation'); if(dl && dl.value) return dl.value;
  if(DB && DB.stores && DB.stores.length){ let f=DB.stores[0]; return typeof f==='string'?f:(f.name||f.store||''); }
  return '';
}
function stGetDate(){ return document.getElementById('stDate')?.value || stToday(); }
function stGetLines(){ if(!window._stLines) window._stLines=[]; return window._stLines; }
function stGetItem(idx){ return DB.items[idx]; }

// ---------- INIT / UI - FIXED ----------
function fillStockTakeStore(){
  let s=document.getElementById('stStore'); if(!s) return;
  let stores=[];
  if(DB && DB.stores && DB.stores.length) stores=DB.stores.map(x=> typeof x==='string' ? x : (x.name||x.store||x.label||''));
  stores=stores.filter(Boolean);
  if(!stores.length){
    let dl=document.getElementById('defaultLocation'); if(dl) stores=[...dl.options].map(o=>o.value||o.text).filter(Boolean);
  }
  if(!stores.length){
    let ps=document.getElementById('posStore'); if(ps) stores=[...ps.options].map(o=>o.value||o.text).filter(Boolean);
  }
  if(!stores.length) return;
  let keep=s.value;
  s.innerHTML=stores.map(x=>`<option value="${x}">${x}</option>`).join('');
  if(keep && stores.includes(keep)) s.value=keep;
  else {
    let dl=document.getElementById('defaultLocation');
    if(dl && dl.value && stores.includes(dl.value)) s.value=dl.value;
  }
  let d=document.getElementById('stDate'); if(d && !d.value) d.value=stToday();
}
function initStockTakeUI(){
  fillStockTakeStore();
  renderStockTakeLines(); renderStockTakeCompare();
}
function searchStockTakeItem(){
  let q=(document.getElementById('stSearch')?.value||'').trim().toLowerCase();
  let box=document.getElementById('stSearchResults'); if(!box) return;
  if(!q){ box.innerHTML=''; return; }
  let store=stGetStore();
  let hits=(DB.items||[]).map((it,i)=>({it,i})).filter(({it})=> (it.name||'').toLowerCase().includes(q) || String(it.barcode||it.code||it.sku||'').toLowerCase().includes(q) || (it.cat||'').toLowerCase().includes(q)).slice(0,20);
  if(!hits.length){ box.innerHTML='<p style="color:#999">No item found</p>'; return; }
  box.innerHTML=hits.map(({it,i})=>{
    let sys=(it.stock&&it.stock[store])||0;
    return `<div onclick="pickStockTakeItem(${i})" style="padding:8px;border-bottom:1px solid #eee;cursor:pointer"><b>${it.name}</b> <small style="color:#888">| ${it.barcode||it.code||''} | ${it.cat||''} | System in ${store}: <b>${sys}</b> | Buy: ${DB.biz.currency} ${it.buy||0}</small></div>`;
  }).join('');
}
function pickStockTakeItem(idx){
  window._stPicked=idx;
  let it=DB.items[idx]; if(!it) return;
  let inp=document.getElementById('stSearch'); if(inp) inp.value=it.name;
  let box=document.getElementById('stSearchResults'); if(box) box.innerHTML=`<div style="background:#f0fdf4;padding:8px;border-radius:8px">✅ Selected: <b>${it.name}</b> | Barcode: ${it.barcode||it.code||'-'} | Category: ${it.cat||'-'} | System in ${stGetStore()}: <b>${(it.stock&&it.stock[stGetStore()])||0}</b></div>`;
  let sh=document.getElementById('stShelf'); if(sh) sh.focus();
}

// ---------- ENTER: ONE LINE PER SHELF ----------
function addStockTakeLine(){
  let lines=stGetLines();
  let idx=window._stPicked;
  if(idx===undefined || idx===null || idx===''){
    let q=(document.getElementById('stSearch')?.value||'').trim().toLowerCase();
    let f=(DB.items||[]).findIndex(it=>(it.name||'').toLowerCase()===q || String(it.barcode||it.code||'').toLowerCase()===q);
    if(f>=0) idx=f;
  }
  if(idx===undefined || idx===null || idx==='' || !DB.items[idx]) return alert('Search and select an item first');
  let shelf=(document.getElementById('stShelf')?.value||'').trim() || 'Shelf 1';
  let qty=+document.getElementById('stQty')?.value||0;
  if(qty<0) return alert('Qty cannot be negative');
  if(qty===0 && !confirm('Qty is 0 for '+shelf+' - add it as 0?')) return;
  let it=DB.items[idx];
  lines.push({idx:+idx, name:it.name, barcode:it.barcode||it.code||it.sku||'', cat:it.cat||'', dept:it.dept||it.department||'', buy:+it.buy||0, sell:+it.sell||0, shelf, qty, store:stGetStore(), date:stGetDate()});
  document.getElementById('stQty').value=''; document.getElementById('stShelf').value=''; document.getElementById('stSearch').value=''; document.getElementById('stSearchResults').innerHTML='';
  window._stPicked=null;
  renderStockTakeLines(); renderStockTakeCompare();
  document.getElementById('stSearch')?.focus();
}
function removeStockTakeLine(i){ stGetLines().splice(i,1); renderStockTakeLines(); renderStockTakeCompare(); }
function editStockTakeLine(i){
  let l=stGetLines()[i]; if(!l) return;
  let nq=prompt('New Qty for '+l.name+' - '+l.shelf+' (was '+l.qty+'):', l.qty); if(nq===null) return;
  if(+nq<0) return alert('Qty cannot be negative');
  l.qty=+nq||0; renderStockTakeLines(); renderStockTakeCompare();
}
function clearStockTakeLines(){
  if(stGetLines().length && !confirm('Clear all counted lines?')) return;
  window._stLines=[]; window._stPicked=null;
  let s=document.getElementById('stSearch'); if(s) s.value='';
  let r=document.getElementById('stSearchResults'); if(r) r.innerHTML='';
  renderStockTakeLines(); renderStockTakeCompare();
  let res=document.getElementById('stResult'); if(res) res.innerHTML='';
}

// ---------- GROUP: ADD SHELVES TOGETHER ----------
function getGroupedStockTake(){
  let store=stGetStore();
  let map={};
  stGetLines().forEach(l=>{
    let k=l.idx;
    if(!map[k]){
      let it=DB.items[l.idx]||{name:l.name};
      let sys=(it.stock&&it.stock[store])||0;
      map[k]={idx:l.idx, name:l.name, barcode:l.barcode||'', cat:l.cat||it.cat||'', dept:l.dept||'', buy:+l.buy||+it.buy||0, sell:+it.sell||0, system:sys, counted:0, shelves:[], reason:''};
    }
    map[k].counted+=+l.qty||0;
    map[k].shelves.push(l.shelf+': '+(+l.qty||0));
  });
  let rows=Object.values(map).map(r=>{
    r.onHandValue=r.system*r.buy; r.countedValue=r.counted*r.buy;
    r.diff=r.counted-r.system; r.diffValue=r.countedValue-r.onHandValue;
    return r;
  });
  rows.sort((a,b)=>(a.cat||'').localeCompare(b.cat||'')||a.name.localeCompare(b.name));
  return rows;
}
function renderStockTakeLines(){
  let el=document.getElementById('stockTakeLines'); if(!el) return;
  let lines=stGetLines();
  let store=stGetStore();
  if(!lines.length){ el.innerHTML='<p style="color:#999;font-size:13px;margin-top:10px">No counts yet. Add Bottom / Top / Shelf 2 as separate lines for the same item.</p>'; return; }
  el.innerHTML=`<h4 style="margin-top:12px">🧾 Counted Lines - Each Shelf Separate (${lines.length} lines) - Store: ${store} | Date: ${stGetDate()}</h4><div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#111827;color:#fff"><th style="padding:8px;text-align:left">#</th><th style="padding:8px;text-align:left">Item</th><th style="padding:8px;text-align:left">Barcode</th><th style="padding:8px;text-align:left">Shelf / Location Note</th><th style="padding:8px;text-align:right">Qty This Shelf</th><th style="padding:8px;text-align:left">Action</th></tr></thead><tbody>${lines.map((l,i)=>`<tr style="border-bottom:1px solid #eee"><td style="padding:8px">${i+1}</td><td style="padding:8px"><b>${l.name}</b><br><small style="color:#888">${l.cat||''}</small></td><td style="padding:8px">${l.barcode||'-'}</td><td style="padding:8px"><b>${l.shelf}</b></td><td style="padding:8px;text-align:right"><b>${l.qty}</b></td><td style="padding:8px"><button onclick="editStockTakeLine(${i})" style="padding:4px 8px">✏️ Edit</button> <button onclick="removeStockTakeLine(${i})" style="background:#fee2e2;color:#dc2626;border:none;padding:4px 8px;border-radius:6px">x Remove</button></td></tr>`).join('')}</tbody></table></div>`;
}

// ---------- COMPARE: EXCEL-LIKE ----------
function compareStockTake(){
  window._stTab=window._stTab||'all';
  renderStockTakeCompare();
  document.getElementById('stockTakeList')?.scrollIntoView({behavior:'smooth'});
}
function setStockTakeTab(t){ window._stTab=t; renderStockTakeCompare(); }
function setStockTakeReason(idx, val){
  if(!window._stReasons) window._stReasons={};
  window._stReasons[idx]=val;
}
function renderStockTakeCompare(){
  let el=document.getElementById('stockTakeList'); if(!el) return;
  let rows=getGroupedStockTake();
  if(!window._stTab) window._stTab='all';
  let tab=window._stTab;
  let shown = tab==='variance' ? rows.filter(r=>r.diff!==0) : tab==='novariance' ? rows.filter(r=>r.diff===0) : rows;
  let totSys=0, totSysVal=0, totCount=0, totCountVal=0, totDiff=0, totDiffVal=0;
  rows.forEach(r=>{ totSys+=r.system; totSysVal+=r.onHandValue; totCount+=r.counted; totCountVal+=r.countedValue; totDiff+=r.diff; totDiffVal+=r.diffValue; });
  window._lastStockTakeCompare={rows, shown, store:stGetStore(), date:stGetDate(), totals:{totSys,totSysVal,totCount,totCountVal,totDiff,totDiffVal}, by: (typeof me!=='undefined'&&me)?(me.u||me.username||me.name):''};
  let tabBtn=(t,label)=>`<button onclick="setStockTakeTab('${t}')" style="padding:7px 12px;border-radius:8px 8px 0 0;border:none;${tab===t?'background:#111827;color:#fff;font-weight:800':'background:#e5e7eb'}">${label}</button>`;
  let searchVal=window._stCompareSearch||'';
  let filtered=shown.filter(r=>!searchVal || r.name.toLowerCase().includes(searchVal.toLowerCase()) || (r.barcode||'').toLowerCase().includes(searchVal.toLowerCase()));
  let html=`<div style="margin-top:14px;border:1px solid #ddd;border-radius:10px;overflow:hidden"><div style="background:#f8fafc;padding:10px"><b>📊 Stock Take Audit Report</b> &nbsp; <small>Report: ${stGetDate()} | Location: ${stGetStore()} | By: ${window._lastStockTakeCompare.by} | For: ${stGetDate()}</small><br><b style="color:${totDiffVal<0?'#dc2626':'#059669'}">Total Variance Value: ${DB.biz.currency} ${totDiffVal.toLocaleString()}</b> &nbsp; | &nbsp; On Hand Value: ${DB.biz.currency} ${totSysVal.toLocaleString()} &nbsp; | &nbsp; Counted Value: ${DB.biz.currency} ${totCountVal.toLocaleString()}</div><div style="display:flex;gap:4px;padding:0 10px">${tabBtn('all','All Items (Variance + No Variance)')} ${tabBtn('variance','Variance Summary')} ${tabBtn('novariance','No Variance')}</div><div style="padding:10px;display:flex;gap:8px;flex-wrap:wrap"><input placeholder="🔍 Search item / barcode..." value="${searchVal}" oninput="window._stCompareSearch=this.value;renderStockTakeCompare()" style="padding:7px;flex:1;min-width:180px"><button onclick="renderStockTakeCompare()" style="padding:7px 12px">🔄 Refresh</button><button onclick="printStockTake()" style="background:#111827;color:#fff;border:none;padding:7px 12px;border-radius:6px">🖨️ Print Audit Report</button></div>`;
  if(!rows.length){ html+=`<p style="padding:12px;color:#999">No counted items yet. Add counts above, then click Compare.</p></div>`; el.innerHTML=html; return; }
  html+=`<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px;min-width:1100px"><thead><tr style="background:#111827;color:#fff"><th style="padding:8px;text-align:left">Item No</th><th style="padding:8px;text-align:left">Item / Item Name</th><th style="padding:8px;text-align:left">Category</th><th style="padding:8px;text-align:left">U.O.M</th><th style="padding:8px;text-align:right">System Qty<br>On Hand</th><th style="padding:8px;text-align:right">On Hand Value</th><th style="padding:8px;text-align:right">Physical Count<br>Counts</th><th style="padding:8px;text-align:right">Counted Value</th><th style="padding:8px;text-align:right">Variance Qty<br>Difference</th><th style="padding:8px;text-align:right">Variance Value<br>Difference Value</th><th style="padding:8px;text-align:left">Variance Reason</th><th style="padding:8px;text-align:left">Location Notes / Shelves</th></tr></thead><tbody>`;
  let curCat='';
  filtered.forEach(r=>{
    if(r.cat!==curCat){ curCat=r.cat; html+=`<tr style="background:#eff6ff"><td colspan="12" style="padding:8px;font-weight:900;color:#1d4ed8">📁 ${curCat||'No Category'}</td></tr>`; }
    let diffColor=r.diff<0?'color:#dc2626;font-weight:800':r.diff>0?'color:#059669;font-weight:800':'color:#666';
    let reason=(window._stReasons&&window._stReasons[r.idx])||r.reason||'';
    html+=`<tr style="border-bottom:1px solid #eee"><td style="padding:8px">${r.barcode||'-'}</td><td style="padding:8px"><b>${r.name}</b></td><td style="padding:8px">${r.cat||'-'}</td><td style="padding:8px">PCS</td><td style="padding:8px;text-align:right">${r.system}</td><td style="padding:8px;text-align:right">${DB.biz.currency} ${r.onHandValue.toLocaleString()}</td><td style="padding:8px;text-align:right"><b>${r.counted}</b></td><td style="padding:8px;text-align:right">${DB.biz.currency} ${r.countedValue.toLocaleString()}</td><td style="padding:8px;text-align:right;${diffColor}">${r.diff>0?'+':''}${r.diff}</td><td style="padding:8px;text-align:right;${diffColor}">${DB.biz.currency} ${r.diffValue.toLocaleString()}</td><td style="padding:8px"><select onchange="setStockTakeReason(${r.idx},this.value)" style="padding:5px"><option value="">-- Select --</option><option ${reason==='Shortage'?'selected':''}>Shortage</option><option ${reason==='Found Extra'?'selected':''}>Found Extra</option><option ${reason==='Damaged'?'selected':''}>Damaged</option><option ${reason==='Expired'?'selected':''}>Expired</option><option ${reason==='Theft / Loss'?'selected':''}>Theft / Loss</option><option ${reason==='Wrong Entry Before'?'selected':''}>Wrong Entry Before</option><option ${reason==='No Variance'?'selected':''}>No Variance</option></select></td><td style="padding:8px;font-size:12px">${r.shelves.join(' + ')}</td></tr>`;
  });
  html+=`</tbody><tfoot><tr style="background:#f5f3ff;font-weight:900"><td colspan="4" style="padding:10px">TOTALS (${rows.length} items)</td><td style="padding:10px;text-align:right">${totSys}</td><td style="padding:10px;text-align:right">${DB.biz.currency} ${totSysVal.toLocaleString()}</td><td style="padding:10px;text-align:right">${totCount}</td><td style="padding:10px;text-align:right">${DB.biz.currency} ${totCountVal.toLocaleString()}</td><td style="padding:10px;text-align:right">${totDiff>0?'+':''}${totDiff}</td><td style="padding:10px;text-align:right">${DB.biz.currency} ${totDiffVal.toLocaleString()}</td><td colspan="2"></td></tr></tfoot></table></div></div>`;
  el.innerHTML=html;
}

// ---------- PRINT: EXCEL-LIKE SHEET ----------
function printStockTake(){
  let c=window._lastStockTakeCompare;
  if(!c || !c.rows.length){ compareStockTake(); c=window._lastStockTakeCompare; if(!c||!c.rows.length) return alert('No counted items to print. Add counts first.'); }
  let rows=c.rows; let t=c.totals;
  let byCat={}; rows.forEach(r=>{ if(!byCat[r.cat]) byCat[r.cat]=[]; byCat[r.cat].push(r); });
  let body='';
  Object.keys(byCat).sort().forEach(cat=>{
    body+=`<tr style="background:#eee"><td colspan="9" style="padding:6px;font-weight:900">${cat||'No Category'}</td></tr>`;
    byCat[cat].forEach(r=>{
      body+=`<tr><td style="padding:6px">${r.barcode||'-'}</td><td style="padding:6px">${r.name}</td><td style="padding:6px">PCS</td><td style="padding:6px;text-align:right">${r.system.toFixed(2)}</td><td style="padding:6px;text-align:right">${r.onHandValue.toLocaleString(undefined,{minimumFractionDigits:2})}</td><td style="padding:6px;text-align:right"><b>${r.counted.toFixed(2)}</b></td><td style="padding:6px;text-align:right">${r.countedValue.toLocaleString(undefined,{minimumFractionDigits:2})}</td><td style="padding:6px;text-align:right;font-weight:800">${r.diff.toFixed(2)}</td><td style="padding:6px;text-align:right;font-weight:800">${r.diffValue.toLocaleString(undefined,{minimumFractionDigits:2})}</td></tr>`;
    });
  });
  let w=window.open('','_blank');
  w.document.write(`<html><head><title>Stock Take - ${c.date} - ${c.store}</title><style>@page{size:A4 landscape;margin:10mm} body{font-family:Arial;padding:10px;font-size:12px} table{width:100%;border-collapse:collapse} th{background:#111;color:#fff;padding:6px;text-align:left;font-size:11px} td{padding:6px;border-bottom:1px dashed #ccc} .tot{font-weight:900;border-top:2px solid #000} @media print{button{display:none}}</style></head><body><h2 style="text-align:center">${DB.biz.name}</h2><h3 style="text-align:center">📋 Stock Take - Comparison Sheet</h3><p style="text-align:center">Store: <b>${c.store}</b> | Date: <b>${c.date}</b> | By: <b>${c.by}</b> | Items: ${rows.length}</p><table><thead><tr><th>Item No</th><th>Description</th><th>U.O.M</th><th style="text-align:right">On Hand</th><th style="text-align:right">On Hand Value</th><th style="text-align:right">Counts</th><th style="text-align:right">Counted Value</th><th style="text-align:right">Difference</th><th style="text-align:right">Difference Value</th></tr></thead><tbody>${body}</tbody><tfoot><tr class="tot"><td colspan="3">TOTALS</td><td style="text-align:right">${t.totSys.toFixed(2)}</td><td style="text-align:right">${t.totSysVal.toLocaleString(undefined,{minimumFractionDigits:2})}</td><td style="text-align:right">${t.totCount.toFixed(2)}</td><td style="text-align:right">${t.totCountVal.toLocaleString(undefined,{minimumFractionDigits:2})}</td><td style="text-align:right">${t.totDiff.toFixed(2)}</td><td style="text-align:right">${t.totDiffVal.toLocaleString(undefined,{minimumFractionDigits:2})}</td></tr></tfoot></table><div style="margin-top:18px;display:flex;justify-content:space-between"><span>Counted By: ______________</span><span>Checked By: ______________</span><span>Approved By: ______________</span></div><p style="font-size:11px;color:#666;margin-top:12px">Shelves detail: ${rows.map(r=>r.name+' ['+r.shelves.join(' + ')+']').join(' | ')}</p><div style="text-align:center"><button onclick="window.print()" style="padding:10px 20px;background:#000;color:#fff;border:none;border-radius:8px">🖨️ Print Now</button></div></body></html>`);
  w.document.close();
}

// ---------- APPLY: UPDATE STOCK ----------
function applyStockTakeFromLines(){
  let rows=getGroupedStockTake();
  if(!rows.length) return alert('No counted items to apply');
  let store=stGetStore(); let date=stGetDate();
  let preview=rows.map(r=>`${r.name}: System ${r.system} → Counted ${r.counted} (Diff ${r.diff>0?'+':''}${r.diff})`).join('\n');
  if(!confirm(`UPDATE STOCK for ${store} on ${date}?\n\n${preview}\n\nThis will SET stock to counted qty for these ${rows.length} items only.`)) return;
  rows.forEach(r=>{
    let it=DB.items[r.idx]; if(!it) return; if(!it.stock) it.stock={};
    it.stock[store]=r.counted;
  });
  if(!DB.stockTakes) DB.stockTakes=[];
  let by=(typeof me!=='undefined'&&me)?(me.u||me.username||me.name):'';
  let savedRows=JSON.parse(JSON.stringify(rows.map(r=>({...r, reason:(window._stReasons&&window._stReasons[r.idx])||''}))));
  DB.stockTakes.push({no:'ST'+Date.now().toString().slice(-6), date, store, by, rows:savedRows, totals:window._lastStockTakeCompare?.totals||{}, createdAt:new Date().toLocaleString()});
  // FIXED ONLY: log to Stock Movement ledger
  if(!DB.movements) DB.movements=[];
  savedRows.forEach(r=>{
    DB.movements.push({
      date: date+' '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),
      item: r.name,
      name: r.name,
      barcode: r.barcode||'',
      cat: r.cat||'',
      dept: r.dept||'',
      type: 'Stock Take',
      qty: r.diff,
      before: r.system,
      after: r.counted,
      counted: r.counted,
      store: store,
      location: store,
      user: by,
      by: by,
      comment: 'Stock Take: '+r.system+' -> '+r.counted+' (Diff '+(r.diff>0?'+':'')+r.diff+')'+(r.reason?' | '+r.reason:'')+(r.shelves&&r.shelves.length?' | '+r.shelves.join(' + '):'')
    });
  });
  if(typeof audit==='function') audit('STOCK TAKE APPLIED', store+' '+date+' Items:'+rows.length);
  if(typeof save==='function') save();
  let res=document.getElementById('stResult'); if(res) res.innerHTML=`<div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:10px;border-radius:8px;margin-top:10px">✅ Stock Updated for <b>${store}</b> on <b>${date}</b> - ${rows.length} items. Re-print the sheet above for record.</div>`;
  renderStockTakeCompare();
  if(typeof renderInvStatusByLocation==='function') renderInvStatusByLocation();
  alert('✅ Stock Updated: '+rows.length+' items in '+store);
}
function printStockTakeReport(){ printStockTake(); }

// ===== AUTO-FILL STORE =====
document.addEventListener('DOMContentLoaded', ()=>{ fillStockTakeStore(); setTimeout(fillStockTakeStore,500); setTimeout(fillStockTakeStore,1500); });
document.addEventListener('click', (e)=>{ if(e.target && e.target.id==='stStore') fillStockTakeStore(); });
setInterval(fillStockTakeStore, 2000);