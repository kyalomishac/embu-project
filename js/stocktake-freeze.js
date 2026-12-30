// ===== js/stocktake-freeze.js - ADD ONLY - Stock Take Freeze - FINAL v4 FOR LATTIES + EMBU =====
// Does NOT edit inventory.js. Wraps renderInventory() to also render Freeze after it.
// 1) Update: counted -> counted total, NOT counted in Freeze -> 0
// 2) Excel: tolerant header, , or ; CSV, .xlsx guard
// 3) Freeze Id stays in all tabs  4) Dept/Cat/Rep from POS  5) Select works  6) Light blue tabs
// FIXED ONLY: Update logs to DB.movements for Stock Movement. Zero -> Zero is NOT shown.
(function(){
"use strict";
function stf_today(){ let d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function stf_barcode(it){ return String((it&&(it.barcode||it.code||it.sku||it.bar||it.itemCode))||''); }
function stf_cat(it){ return (it&&(it.cat||it.category||it.catName))||''; }
function stf_dept(it){ return (it&&(it.dept||it.department||it.dep||it.section))||''; }
function stf_norm(s){ return String(s||'').toLowerCase().replace(/[\s_\-]/g,'').replace(/[^a-z0-9]/g,''); }
function stf_findIdx(obj){
  if(!window.DB || !DB.items) return -1;
  if(obj && obj.idx!==undefined && obj.idx!==null && DB.items[+obj.idx] && (!obj.name || DB.items[+obj.idx].name===obj.name)) return +obj.idx;
  let name=String((obj&&(obj.name||obj.item))||'').toLowerCase().trim();
  let bc=String((obj&&(obj.barcode||obj.code||obj.sku))||'').toLowerCase().trim();
  return (DB.items||[]).findIndex(function(it){
    if(name && String(it.name||'').toLowerCase().trim()===name) return true;
    if(bc && stf_barcode(it).toLowerCase()===bc) return true;
    return false;
  });
}
function stf_ensure(){ if(!window.DB) window.DB={}; if(!DB.stockFreezes) DB.stockFreezes=[]; if(!DB.stockFreezeCounts) DB.stockFreezeCounts=[]; }
function stf_get(ref){ stf_ensure(); return (DB.stockFreezes||[]).find(function(f){ return f.reference===ref; }); }
function stf_nextRef(){ stf_ensure(); let max=0; (DB.stockFreezes||[]).forEach(function(f){ let m=String(f.reference||'').match(/(\d+)\s*$/); if(m) max=Math.max(max,+m[1]); }); return 'W0-'+(max+1); }
function stf_save(){ if(typeof save==='function') save(); }
function stf_audit(m,d){ if(typeof audit==='function') audit(m,d); }
function stf_esc(v){ v=String(v==null?'':v); if(/[",\n]/.test(v)) return '"'+v.replace(/"/g,'""')+'"'; return v; }
function stf_downloadCSV(fn, header, rows){
  let csv=header.map(stf_esc).join(',')+'\n'+rows.map(function(r){ return r.map(stf_esc).join(','); }).join('\n');
  let blob=new Blob(['\uFEFF'+csv],{type:'text/csv'}); let a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=fn; a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); },1000);
}
function stf_parseCSV(text){
  text=String(text||'').replace(/^\uFEFF/,'');
  let firstLine=text.split(/\r?\n/)[0]||'';
  let delim=(firstLine.split(';').length>firstLine.split(',').length && firstLine.includes(';'))?';':',';
  let lines=[],cur='',inQ=false,row=[];
  for(let i=0;i<text.length;i++){ let ch=text[i];
    if(inQ){ if(ch==='"'){ if(text[i+1]==='"'){ cur+='"'; i++; } else inQ=false; } else cur+=ch; }
    else if(ch==='"'){ inQ=true; }
    else if(ch===delim){ row.push(cur); cur=''; }
    else if(ch==='\n'){ row.push(cur); lines.push(row); row=[]; cur=''; }
    else if(ch!=='\r'){ cur+=ch; }
  }
  if(cur!==''||row.length){ row.push(cur); lines.push(row); }
  return lines.filter(function(r){ return r.length && r.some(function(c){ return String(c).trim()!==''; }); });
}
function stf_collect(listNames, itemFn){
  let out=[];
  listNames.forEach(function(k){
    let v=window.DB?DB[k]:null; if(!v) return;
    (Array.isArray(v)?v:[v]).forEach(function(x){
      if(typeof x==='string'){ if(x.trim()) out.push(x.trim()); }
      else if(x && typeof x==='object'){ let n=x.name||x.title||x.dept||x.department||x.category||x.cat||x.username||x.u||x.user||x.staffName||x.employeeName||x.fullName; if(n) out.push(String(n).trim()); }
    });
  });
  (DB.items||[]).forEach(function(it){ let n=itemFn(it); if(n) out.push(String(n).trim()); });
  return [...new Set(out.filter(Boolean))].sort();
}
function stf_allDepts(){ return stf_collect(['departments','depts','departmentList','deptList'], stf_dept); }
function stf_allCats(){ return stf_collect(['categories','cats','categoryList','catList'], stf_cat); }
function stf_allReps(){
  let out=stf_collect(['salesReps','salespersons','salesPersons','reps','staff','employees','cashiers','users','userList','salesTeam'], function(){ return ''; });
  if(window.me && (me.u||me.username||me.name)) out.unshift(String(me.u||me.username||me.name));
  return [...new Set(out.filter(Boolean))];
}
function stf_totals(ref){
  stf_ensure(); let map={};
  (DB.stockFreezeCounts||[]).filter(function(c){ return c.freezeId===ref; }).forEach(function(c){
    let key=(c.barcode||'').toLowerCase()||('name:'+String(c.name||'').toLowerCase());
    if(!map[key]) map[key]={idx:c.idx,name:c.name,barcode:c.barcode||'',uom:c.uom||'PCS',cost:c.cost||0,cat:c.cat||'',dept:c.dept||'',counted:0,pages:{}};
    map[key].counted+=(+c.qty||0);
    if(!map[key].pages[c.refNo]) map[key].pages[c.refNo]=0;
    map[key].pages[c.refNo]+=(+c.qty||0);
    if(c.idx!==undefined && c.idx!==null) map[key].idx=c.idx;
    if(c.cost) map[key].cost=c.cost;
  });
  return map;
}
function stf_compare(ref){
  let fr=stf_get(ref); if(!fr) return [];
  let totals=stf_totals(ref); let rows=[];
  (fr.snapshot||[]).forEach(function(s){
    let key=(s.barcode||'').toLowerCase()||('name:'+String(s.name||'').toLowerCase());
    let counted=totals[key]?totals[key].counted:0;
    let onHand=+s.onHand||0, cost=+s.cost||0;
    rows.push({idx:s.idx,name:s.name,barcode:s.barcode||'',uom:s.uom||'PCS',cat:s.cat||'',dept:s.dept||'',onHand:onHand,onHandValue:onHand*cost,counted:counted,countedValue:counted*cost,diff:counted-onHand,diffValue:(counted-onHand)*cost,cost:cost});
  });
  Object.values(totals).forEach(function(t){
    let inSnap=(fr.snapshot||[]).some(function(s){ return ((s.barcode||'').toLowerCase()||('name:'+String(s.name||'').toLowerCase()))===((t.barcode||'').toLowerCase()||('name:'+String(t.name||'').toLowerCase())); });
    if(!inSnap) rows.push({idx:t.idx,name:t.name,barcode:t.barcode,uom:t.uom,cat:t.cat,dept:t.dept,onHand:0,onHandValue:0,counted:t.counted,countedValue:t.counted*(+t.cost||0),diff:t.counted,diffValue:t.counted*(+t.cost||0),cost:+t.cost||0});
  });
  return rows;
}
function stf_isCounted(ref, r){
  return (DB.stockFreezeCounts||[]).some(function(c){ return c.freezeId===ref && (((c.barcode||'').toLowerCase()===(r.barcode||'').toLowerCase() && (r.barcode||'')) || String(c.name||'').toLowerCase()===String(r.name||'').toLowerCase()); });
}
if(!window._stf) window._stf={tab:'freeze', freezeId:'', refNo:'1', enterLines:[], enterPick:null, rep:''};
window.stf_selectFreeze=function(ref){ window._stf.freezeId=ref; window._stf.tab='freeze'; stf_render(); let box=document.getElementById('stockFreezeBox'); if(box) box.scrollIntoView({behavior:'smooth', block:'start'}); };
window.stf_setTab=function(t){ window._stf.tab=t; stf_render(); };
window.stf_setFreeze=function(v){ if(v){ window._stf.freezeId=v; stf_render(); } };
window.stf_render=function(){
  stf_ensure();
  let box=document.getElementById('stockFreezeBox');
  if(!box){
    box=document.createElement('div'); box.id='stockFreezeBox';
    let anchor=document.getElementById('movementBox')||document.getElementById('invStatusReport');
    if(!anchor) return;
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
  }
  let S=window._stf;
  if(!S.freezeId && DB.stockFreezes.length) S.freezeId=DB.stockFreezes[DB.stockFreezes.length-1].reference;
  let tabs=[['freeze','Freeze Stock'],['upload','Upload Stock Excel'],['enter','Enter Stock Count'],['view','View Stock Count'],['compare','Compare Stock Count'],['update','Update Stock Quantities with Count']];
  let tabStyle=function(on){ return on ? 'background:#0284c7;color:#fff;border:1px solid #0284c7;padding:8px 14px;border-radius:8px 8px 0 0;font-weight:800;cursor:pointer' : 'background:#e0f2fe;color:#0c4a6e;border:1px solid #bae6fd;padding:8px 14px;border-radius:8px 8px 0 0;cursor:pointer'; };
  let freezeOpts=(DB.stockFreezes||[]).map(function(f){ return '<option value="'+f.reference+'"'+(f.reference===S.freezeId?' selected':'')+'>'+f.reference+' | '+f.location+' | '+f.freezeDate+' '+f.status+'</option>'; }).join('');
  let stores=(window.DB&&DB.stores||[]).map(function(s){ return '<option value="'+s+'">'+s+'</option>'; }).join('');
  let cats=stf_allCats(); let depts=stf_allDepts(); let reps=stf_allReps();
  let fr=S.freezeId?stf_get(S.freezeId):null;
  let body='';
  if(S.tab==='freeze'){
    body='<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin:10px 0">'
      +'<label>Freeze Date<br><input type="date" id="stfFreezeDate" value="'+stf_today()+'" style="padding:7px"></label>'
      +'<label>Freeze Time<br><input type="time" id="stfFreezeTime" value="23:59" step="1" style="padding:7px"></label>'
      +'<label>Reference<br><input type="text" id="stfRef" value="'+stf_nextRef()+'" readonly style="padding:7px;background:#f3f4f6;width:110px"></label>'
      +'<label>Shift<br><select id="stfShift" style="padding:7px"><option>Shift 1</option><option>Shift 2</option><option>Shift 3</option></select></label>'
      +'<label>Select Location<br><select id="stfLoc" style="padding:7px"><option value="ALL">All Locations</option>'+stores+'</select></label>'
      +'<label>Select Department<br><select id="stfDept" style="padding:7px"><option value="ALL">All Departments</option>'+depts.map(function(d){ return '<option value="'+d+'">'+d+'</option>'; }).join('')+'</select></label>'
      +'<label>Select Category II<br><select id="stfCat" style="padding:7px"><option value="ALL">All Categories</option>'+cats.map(function(c){ return '<option value="'+c+'">'+c+'</option>'; }).join('')+'</select></label>'
      +'<label>Select Block<br><input type="text" id="stfBlock" placeholder="Block / All" value="All" style="padding:7px;width:110px"></label>'
      +'<label>Sales Rep<br><select id="stfRep" style="padding:7px;min-width:140px"><option value="">-- Select Sales Rep --</option>'+reps.map(function(r){ return '<option value="'+r+'">'+r+'</option>'; }).join('')+'</select></label>'
      +'<label>Comparison Date<br><input type="date" id="stfCompDate" value="'+stf_today()+'" style="padding:7px"></label>'
      +'<label>Status<br><input type="text" value="New" readonly style="padding:7px;background:#f3f4f6;width:90px"></label></div>'
      +'<button onclick="stf_doFreeze()" style="background:#0284c7;color:#fff;border:none;padding:10px 18px;border-radius:6px">❄️ Freeze Stock</button>'
      +'<p style="font-size:12px;color:#666;margin-top:8px">Freeze saves On Hand at this Date + Time. Sales AFTER freeze do NOT change Compare. Compare uses Frozen On Hand.</p>'
      +'<div style="margin-top:12px"><b>Existing Freezes</b> <span style="font-size:12px;color:#0284c7">Selected: '+(S.freezeId||'-')+'</span><table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:6px"><thead><tr style="background:#e0f2fe"><th style="text-align:left;padding:8px">Reference</th><th style="text-align:left;padding:8px">Freeze Date/Time</th><th style="text-align:left;padding:8px">Location</th><th style="text-align:left;padding:8px">Dept / Cat</th><th style="text-align:left;padding:8px">Items</th><th style="text-align:left;padding:8px">Status</th><th></th></tr></thead><tbody>'
      +(DB.stockFreezes||[]).slice().reverse().map(function(f){ let sel=f.reference===S.freezeId; return '<tr style="border-bottom:1px solid #eee;background:'+(sel?'#e0f2fe':'#fff')+'"><td style="padding:8px"><b>'+f.reference+'</b>'+(sel?' ✅':'')+'</td><td style="padding:8px">'+f.freezeDate+' '+(f.freezeTime||'')+'</td><td style="padding:8px">'+f.location+'</td><td style="padding:8px">'+f.department+' / '+f.category+'</td><td style="padding:8px">'+(f.snapshot||[]).length+'</td><td style="padding:8px">'+f.status+'</td><td style="padding:8px"><button onclick="stf_selectFreeze(\''+f.reference+'\')" style="padding:5px 10px;background:#0284c7;color:#fff;border:none;border-radius:6px;cursor:pointer">Select</button></td></tr>'; }).join('')||'<tr><td colspan="7" style="padding:10px;color:#999">No freezes yet</td></tr>'
      +'</tbody></table></div>';
  } else if(S.tab==='upload'){
    body='<div style="margin:10px 0"><label>Freeze Id (Reference)<br><select data-stf-freeze onchange="stf_setFreeze(this.value)" style="padding:7px;min-width:220px"><option value="">-- Choose Freeze --</option>'+freezeOpts+'</select></label> <label>Ref No / Page<br><input type="text" id="stfUpRefNo" value="'+S.refNo+'" style="padding:7px;width:90px"></label></div>'
      +'<p style="font-size:13px;color:#555">Upload several Excels for same Freeze. Same Barcode / Name = ADD together.</p>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap"><button onclick="stf_downloadTemplate()" style="background:#111827;color:#fff;border:none;padding:9px 14px;border-radius:6px">⬇️ Download Excel Template</button>'
      +'<label style="background:#0284c7;color:#fff;padding:9px 14px;border-radius:6px;cursor:pointer">📤 Upload Stock Excel<input type="file" accept=".csv,.xlsx,.xls" style="display:none" onchange="stf_uploadFromInput(this,\'upload\')"></label></div>'
      +'<p style="font-size:12px;color:#888;margin-top:8px">Template: Barcode | Item Name / Description | UOM | Counted Qty | Cost | Batch No | Expiry Date. Counted Qty blank for counter. Upload .xlsx (needs SheetJS) or .csv — same file uploads back.</p>';
  } else if(S.tab==='enter'){
    let lines=S.enterLines||[]; let totalQty=lines.reduce(function(a,b){ return a+(+b.qty||0); },0);
    body='<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin:10px 0">'
      +'<label>Freeze Id<br><select data-stf-freeze onchange="stf_setFreeze(this.value)" style="padding:7px;min-width:200px"><option value="">-- Choose Freeze --</option>'+freezeOpts+'</select></label>'
      +'<label>Ref No (Page No)<br><input type="text" id="stfEnterRefNo" value="'+S.refNo+'" onchange="window._stf.refNo=this.value" style="padding:7px;width:90px"></label>'
      +'<label>Shift<br><select id="stfEnterShift" style="padding:7px"><option>Shift 1</option><option>Shift 2</option><option>Shift 3</option></select></label>'
      +'<label>Date<br><input type="date" id="stfEnterDate" value="'+stf_today()+'" style="padding:7px"></label>'
      +'<label>Location<br><input type="text" value="'+(fr?fr.location:'')+'" readonly style="padding:7px;background:#f3f4f6"></label>'
      +'<label>Block<br><input type="text" value="'+(fr?fr.block:'')+'" readonly style="padding:7px;width:100px;background:#f3f4f6"></label></div>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label>🔍 Search Item<br><input type="text" id="stfEnterSearch" placeholder="Type item name or barcode..." autocomplete="off" style="padding:7px;width:280px" oninput="stf_enterFilter()"></label><div id="stfEnterList" style="display:none;position:absolute;background:#fff;border:1px solid #ddd;max-height:200px;overflow:auto;width:300px;z-index:99"></div>'
      +'<label>Qty<br><input type="number" id="stfEnterQty" placeholder="Qty" style="padding:7px;width:110px"></label>'
      +'<button onclick="stf_enterAdd()" style="background:#0284c7;color:#fff;border:none;padding:8px 14px;border-radius:6px">➕ Add</button>'
      +'<label style="background:#059669;color:#fff;padding:8px 14px;border-radius:6px;cursor:pointer">📥 Import<input type="file" accept=".csv,.xlsx,.xls" style="display:none" onchange="stf_uploadFromInput(this,\'enter\')"></label></div>'
      +'<p style="font-size:12px;color:#888">Same item added again = ADD together. Import here also adds to same Freeze + Ref No.</p>'
      +'<table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:10px"><thead><tr style="background:#e0f2fe"><th style="text-align:left;padding:8px">Barcode</th><th style="text-align:left;padding:8px">Description</th><th style="text-align:left;padding:8px">U.O.M.</th><th style="text-align:right;padding:8px">Qty</th><th style="text-align:right;padding:8px">Tax(%)</th><th style="text-align:right;padding:8px">Cost</th><th style="text-align:left;padding:8px">Batch No</th><th style="text-align:left;padding:8px">Expiry Date</th><th></th></tr></thead><tbody>'
      +(lines.map(function(l,i){ return '<tr style="border-bottom:1px solid #eee"><td style="padding:8px">'+(l.barcode||'')+'</td><td style="padding:8px"><b>'+l.name+'</b></td><td style="padding:8px">'+(l.uom||'PCS')+'</td><td style="padding:8px;text-align:right"><b>'+l.qty+'</b></td><td style="padding:8px;text-align:right">'+(l.tax||'')+'</td><td style="padding:8px;text-align:right">'+(l.cost||'')+'</td><td style="padding:8px">'+(l.batch||'')+'</td><td style="padding:8px">'+(l.expiry||'')+'</td><td style="padding:8px"><button onclick="window._stf.enterLines.splice('+i+',1);stf_render()" style="background:#fee2e2;color:#dc2626;border:none;padding:4px 8px;border-radius:6px">Remove</button></td></tr>'; }).join('')||'<tr><td colspan="9" style="padding:10px;color:#999">No lines yet for this page</td></tr>')
      +'</tbody></table><div style="display:flex;gap:8px;margin-top:10px;align-items:center"><button onclick="stf_enterSave()" style="background:#059669;color:#fff;border:none;padding:9px 16px;border-radius:6px">💾 Save</button><button onclick="window._stf.enterLines=[];stf_render()" style="background:#fff;border:1px solid #999;padding:9px 14px;border-radius:6px">New</button><button onclick="window.print()" style="background:#111827;color:#fff;border:none;padding:9px 14px;border-radius:6px">🖨️ Print</button><span style="font-size:13px">Total Items: <b>'+lines.length+'</b> | Total Quantity: <b>'+totalQty+'</b></span></div>';
  } else if(S.tab==='view'){
    let totals=S.freezeId?stf_totals(S.freezeId):{};
    let byPage={};
    (DB.stockFreezeCounts||[]).filter(function(c){ return c.freezeId===S.freezeId; }).forEach(function(c){ if(!byPage[c.refNo]) byPage[c.refNo]=[]; byPage[c.refNo].push(c); });
    body='<div style="margin:10px 0"><label>Freeze Id<br><select data-stf-freeze onchange="stf_setFreeze(this.value)" style="padding:7px;min-width:220px"><option value="">-- Choose Freeze --</option>'+freezeOpts+'</select></label></div>'
      +(S.freezeId?'':'<p style="color:#999">Choose a Freeze Id to view counts.</p>')
      +'<h4 style="margin:10px 0 6px">By Page / Ref No</h4>'
      +Object.keys(byPage).map(function(p){ return '<div style="margin-bottom:12px"><b>Page / Ref No: '+p+'</b> — '+byPage[p].length+' lines, Qty '+byPage[p].reduce(function(a,b){ return a+(+b.qty||0); },0)+'<table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:4px"><thead><tr style="background:#e0f2fe"><th style="text-align:left;padding:8px">Barcode</th><th style="text-align:left;padding:8px">Item</th><th style="text-align:right;padding:8px">Qty</th><th style="text-align:left;padding:8px">Source</th></tr></thead><tbody>'+byPage[p].map(function(c){ return '<tr style="border-bottom:1px solid #eee"><td style="padding:8px">'+(c.barcode||'')+'</td><td style="padding:8px">'+c.name+'</td><td style="padding:8px;text-align:right">'+c.qty+'</td><td style="padding:8px">'+(c.source||'')+'</td></tr>'; }).join('')+'</tbody></table></div>'; }).join('')
      +'<h4 style="margin:10px 0 6px">Total per Item (All Pages + All Excels Added)</h4><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#e0f2fe"><th style="text-align:left;padding:8px">Barcode</th><th style="text-align:left;padding:8px">Item</th><th style="text-align:right;padding:8px">Total Counted</th><th style="text-align:left;padding:8px">Pages</th></tr></thead><tbody>'
      +(Object.values(totals).map(function(t){ return '<tr style="border-bottom:1px solid #eee"><td style="padding:8px">'+(t.barcode||'')+'</td><td style="padding:8px"><b>'+t.name+'</b></td><td style="padding:8px;text-align:right"><b>'+t.counted+'</b></td><td style="padding:8px">'+Object.keys(t.pages).map(function(p){ return p+': '+t.pages[p]; }).join(' | ')+'</td></tr>'; }).join('')||'<tr><td colspan="4" style="padding:10px;color:#999">No counts yet for this Freeze</td></tr>')
      +'</tbody></table>';
  } else if(S.tab==='compare'){
    let rows=S.freezeId?stf_compare(S.freezeId):[];
    let tOH=rows.reduce(function(a,b){ return a+b.onHand; },0), tOHV=rows.reduce(function(a,b){ return a+b.onHandValue; },0), tC=rows.reduce(function(a,b){ return a+b.counted; },0), tCV=rows.reduce(function(a,b){ return a+b.countedValue; },0), tD=rows.reduce(function(a,b){ return a+b.diff; },0), tDV=rows.reduce(function(a,b){ return a+b.diffValue; },0);
    window._stfLastCompare={rows:rows,totals:{tOH:tOH,tOHV:tOHV,tC:tC,tCV:tCV,tD:tD,tDV:tDV},freezeId:S.freezeId};
    body='<div style="margin:10px 0"><label>Freeze Id<br><select data-stf-freeze onchange="stf_setFreeze(this.value)" style="padding:7px;min-width:220px"><option value="">-- Choose Freeze --</option>'+freezeOpts+'</select></label> <button onclick="stf_exportCompare()" style="background:#111827;color:#fff;border:none;padding:8px 14px;border-radius:6px">⬇️ Export Excel</button> <button onclick="window.print()" style="background:#fff;border:1px solid #999;padding:8px 14px;border-radius:6px">🖨️ Print</button></div>'
      +'<p style="font-size:12px;color:#666">On Hand = Frozen snapshot (sales after freeze ignored). Counts = total counted. Difference = Counts - On Hand.</p>'
      +'<table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#e0f2fe"><th style="text-align:left;padding:8px">Item Description</th><th style="text-align:left;padding:8px">U.O.M</th><th style="text-align:right;padding:8px">On Hand</th><th style="text-align:right;padding:8px">On Hand Value</th><th style="text-align:right;padding:8px">Counts</th><th style="text-align:right;padding:8px">Counted Value</th><th style="text-align:right;padding:8px">Difference</th><th style="text-align:right;padding:8px">Difference Value</th></tr></thead><tbody>'
      +(rows.map(function(r){ return '<tr style="border-bottom:1px solid #eee"><td style="padding:8px"><b>'+r.name+'</b><br><small style="color:#888">'+(r.barcode||'')+'</small></td><td style="padding:8px">'+r.uom+'</td><td style="padding:8px;text-align:right">'+r.onHand.toFixed(2)+'</td><td style="padding:8px;text-align:right">'+r.onHandValue.toFixed(2)+'</td><td style="padding:8px;text-align:right"><b>'+r.counted.toFixed(2)+'</b></td><td style="padding:8px;text-align:right">'+r.countedValue.toFixed(2)+'</td><td style="padding:8px;text-align:right;color:'+(r.diff<0?'#dc2626':'#065f46')+'"><b>'+r.diff.toFixed(2)+'</b></td><td style="padding:8px;text-align:right">'+r.diffValue.toFixed(2)+'</td></tr>'; }).join('')||'<tr><td colspan="8" style="padding:10px;color:#999">Choose a Freeze Id</td></tr>')
      +'</tbody><tfoot><tr style="background:#e0f2fe;font-weight:900"><td style="padding:10px">TOTALS</td><td></td><td style="padding:10px;text-align:right">'+tOH.toFixed(2)+'</td><td style="padding:10px;text-align:right">'+tOHV.toFixed(2)+'</td><td style="padding:10px;text-align:right">'+tC.toFixed(2)+'</td><td style="padding:10px;text-align:right">'+tCV.toFixed(2)+'</td><td style="padding:10px;text-align:right">'+tD.toFixed(2)+'</td><td style="padding:10px;text-align:right">'+tDV.toFixed(2)+'</td></tr></tfoot></table>';
  } else if(S.tab==='update'){
    let rows=S.freezeId?stf_compare(S.freezeId):[];
    let countedRows=rows.filter(function(r){ return stf_isCounted(S.freezeId, r); });
    let uncountedRows=rows.filter(function(r){ return !stf_isCounted(S.freezeId, r); });
    body='<div style="margin:10px 0"><label>Freeze Id<br><select data-stf-freeze onchange="stf_setFreeze(this.value)" style="padding:7px;min-width:220px"><option value="">-- Choose Freeze --</option>'+freezeOpts+'</select></label></div>'
      +'<p style="font-size:13px">This will set stock in <b>'+(fr?fr.location:'-')+'</b> to Counted Total for <b>'+countedRows.length+'</b> items counted.<br><b style="color:#dc2626">⚠️ '+uncountedRows.length+' items NOT counted in this Freeze will become 0.</b><br>Items OUTSIDE this Freeze will NOT be touched.</p>'
      +'<button onclick="stf_doUpdate()" style="background:#dc2626;color:#fff;border:none;padding:10px 18px;border-radius:6px">⚠️ Update Stock Quantities with Count</button>'
      +'<p style="font-size:12px;color:#888;margin-top:8px">After Update, Freeze Status = Completed.</p>';
  }
  box.innerHTML='<div style="background:#fff;border:1px solid #ddd;border-radius:10px;padding:12px;margin-top:16px"><b>📦 Stock Take</b> <small style="color:#666">Freeze Id: '+(S.freezeId||'-')+'</small><div style="display:flex;gap:4px;margin-top:10px;flex-wrap:wrap">'+tabs.map(function(t){ return '<button onclick="stf_setTab(\''+t[0]+'\')" style="'+tabStyle(S.tab===t[0])+'">'+t[1]+'</button>'; }).join('')+'</div><div style="border:1px solid #bae6fd;border-top:none;padding:10px;border-radius:0 0 8px 8px">'+body+'</div></div>';
  box.querySelectorAll('select[data-stf-freeze]').forEach(function(el){ if(S.freezeId) el.value=S.freezeId; });
  let repEl=document.getElementById('stfRep'); if(repEl && S.rep) repEl.value=S.rep;
};
window.stf_doFreeze=function(){
  stf_ensure();
  let ref=document.getElementById('stfRef')?.value.trim()||stf_nextRef();
  if(stf_get(ref)) return alert('Reference already exists: '+ref);
  let loc=document.getElementById('stfLoc')?.value||'ALL';
  let dept=document.getElementById('stfDept')?.value||'ALL';
  let cat=document.getElementById('stfCat')?.value||'ALL';
  let block=document.getElementById('stfBlock')?.value||'All';
  let rep=document.getElementById('stfRep')?.value||''; window._stf.rep=rep;
  let snapshot=[];
  (DB.items||[]).forEach(function(it,idx){
    if(dept!=='ALL' && stf_dept(it)!==dept) return;
    if(cat!=='ALL' && stf_cat(it)!==cat) return;
    if(block && block!=='All' && it.block && it.block!==block) return;
    let qty = loc==='ALL' ? Object.values(it.stock||{}).reduce(function(a,b){ return a+(+b||0); },0) : (it.stock&&it.stock[loc])||0;
    snapshot.push({idx:idx, name:it.name, barcode:stf_barcode(it), uom:it.uom||'PCS', cat:stf_cat(it), dept:stf_dept(it), onHand:qty, cost:+it.buy||0});
  });
  DB.stockFreezes.push({reference:ref, freezeDate:document.getElementById('stfFreezeDate')?.value||stf_today(), freezeTime:document.getElementById('stfFreezeTime')?.value||'', shift:document.getElementById('stfShift')?.value||'', location:loc, department:dept, category:cat, block:block, salesRep:rep, comparisonDate:document.getElementById('stfCompDate')?.value||stf_today(), status:'New', by:(window.me?(me.u||me.username||me.name):''), snapshot:snapshot, countedTotals:null});
  stf_audit('STOCK FREEZE', ref+' '+loc+' items:'+snapshot.length); stf_save();
  window._stf.freezeId=ref;
  alert('✅ Stock Frozen: '+ref+' | Items: '+snapshot.length+' | On Hand saved. Sales after this will NOT change Compare.');
  stf_render();
};
window.stf_downloadTemplate=function(){
  let fr=window._stf.freezeId?stf_get(window._stf.freezeId):null; let rows=[];
  if(fr && fr.snapshot) fr.snapshot.forEach(function(s){ rows.push([s.barcode||'', s.name||'', s.uom||'PCS', '', s.cost||'', '', '']); });
  else (DB.items||[]).forEach(function(it){ rows.push([stf_barcode(it), it.name||'', it.uom||'PCS', '', it.buy||'', '', '']); });
  stf_downloadCSV('stock-take-'+(window._stf.freezeId||'template')+'.csv', ['Barcode','Item Name / Description','UOM','Counted Qty','Cost','Batch No','Expiry Date'], rows);
};
window.stf_uploadFromInput=function(input, where){
  let file=input.files && input.files[0]; if(!file) return;
  let freezeId=window._stf.freezeId||'';
  if(!freezeId){ freezeId=document.querySelector('select[data-stf-freeze]')?.value||''; window._stf.freezeId=freezeId; }
  let refNo = where==='enter' ? (document.getElementById('stfEnterRefNo')?.value||window._stf.refNo||'1') : (document.getElementById('stfUpRefNo')?.value||window._stf.refNo||'1');
  window._stf.refNo=refNo;
  if(!freezeId) return alert('Choose Freeze Id first');
  if(!stf_get(freezeId)) return alert('Freeze not found: '+freezeId);
  if(/\.xlsx?$/i.test(file.name) && !window.XLSX){ input.value=''; return alert('This file is .xlsx but SheetJS is not loaded in your POS.\n\nPlease open it in Excel and Save As -> CSV (Comma delimited), then upload the .csv file.\n\nOr add SheetJS to index.html. The template I download is already .csv, fill it and upload the .csv directly.'); }
  let reader=new FileReader();
  reader.onload=function(e){
    try{
      let rows=[];
      if(window.XLSX && /\.xlsx?$/i.test(file.name)){
        let wb=window.XLSX.read(e.target.result,{type:'array'});
        let ws=wb.Sheets[wb.SheetNames[0]]; rows=window.XLSX.utils.sheet_to_json(ws,{header:1});
      } else {
        let text=typeof e.target.result==='string'?e.target.result:new TextDecoder().decode(e.target.result);
        rows=stf_parseCSV(text);
      }
      if(!rows.length) return alert('Excel is empty');
      let headerIdx=-1, iBarcode=-1, iName=-1, iQty=-1, iUom=-1, iCost=-1, iBatch=-1, iExp=-1, foundHeaders=[];
      for(let h=0; h<Math.min(10, rows.length); h++){
        let header=rows[h].map(function(x){ return stf_norm(x); });
        foundHeaders=rows[h].map(function(x){ return String(x||''); });
        let q=header.findIndex(function(x){ return ['countedqty','counted','qty','quantity','count','physicalcount','physical','stockcount','countedquantity','countedqtypcs','onhandcount'].includes(x) || x.includes('counted') || x==='qty' || x==='quantity'; });
        if(q>=0){
          headerIdx=h; iQty=q;
          iBarcode=header.findIndex(function(x){ return x.includes('barcode') || x==='code' || x==='sku'; });
          iName=header.findIndex(function(x){ return x.includes('item') || x.includes('description') || x.includes('name') || x.includes('product'); });
          iUom=header.findIndex(function(x){ return x.includes('uom') || x.includes('unit'); });
          iCost=header.findIndex(function(x){ return x.includes('cost') || x.includes('buy') || x.includes('price'); });
          iBatch=header.findIndex(function(x){ return x.includes('batch'); });
          iExp=header.findIndex(function(x){ return x.includes('expiry') || x.includes('expire'); });
          break;
        }
      }
      if(headerIdx<0){ return alert('Excel must have a Counted Qty / Qty column.\n\nHeaders I found in row 1: '+foundHeaders.join(' | ')+'\n\nFix: Use Download Excel Template, fill Counted Qty column, and upload that same file. Do not delete / rename the Counted Qty header.'); }
      if(iBarcode<0) iBarcode=0; if(iName<0) iName=1;
      let added=0, skipped=0;
      rows.slice(headerIdx+1).forEach(function(r){
        let rawQty=r[iQty]; if(rawQty===undefined||rawQty===null||String(rawQty).trim()===''){ skipped++; return; }
        let qty=+String(rawQty).replace(/,/g,'').replace(/\s/g,'')||0;
        let barcode=iBarcode>=0?String(r[iBarcode]||'').trim():'';
        let name=iName>=0?String(r[iName]||'').trim():'';
        if(!barcode && !name){ skipped++; return; }
        let idx=stf_findIdx({barcode:barcode,name:name});
        let it=idx>=0?DB.items[idx]:null;
        DB.stockFreezeCounts.push({freezeId:freezeId, refNo:refNo, source:'Excel', idx:idx>=0?idx:-1, name:it?it.name:name, barcode:barcode||(it?stf_barcode(it):''), uom:iUom>=0?String(r[iUom]||'PCS'):'PCS', qty:qty, cost:iCost>=0?+r[iCost]||(it?+it.buy||0:0):(it?+it.buy||0:0), cat:it?stf_cat(it):'', dept:it?stf_dept(it):'', batch:iBatch>=0?String(r[iBatch]||''): '', expiry:iExp>=0?String(r[iExp]||''): '', by:(window.me?(me.u||me.username||me.name):''), date:stf_today()});
        added++;
      });
      stf_save();
      alert('✅ Excel imported: '+added+' lines added (same item added together). Skipped empty: '+skipped);
      stf_render();
    }catch(err){ alert('Import failed: '+err.message); }
  };
  if(window.XLSX && /\.xlsx?$/i.test(file.name)) reader.readAsArrayBuffer(file); else reader.readAsText(file);
  input.value='';
};
window.stf_enterFilter=function(){
  let inp=document.getElementById('stfEnterSearch'); let list=document.getElementById('stfEnterList'); if(!inp||!list) return;
  let q=inp.value.trim().toLowerCase(); if(!q){ list.style.display='none'; return; }
  let matches=(DB.items||[]).map(function(it,idx){ return {it:it,idx:idx}; }).filter(function(o){ return (o.it.name||'').toLowerCase().includes(q) || stf_barcode(o.it).toLowerCase().includes(q); }).slice(0,30);
  if(!matches.length){ list.innerHTML='<div style="padding:8px;color:#999">No item found</div>'; list.style.display='block'; return; }
  list.innerHTML=matches.map(function(o){ return '<div onclick="stf_enterPick('+o.idx+')" style="padding:8px;cursor:pointer;border-bottom:1px solid #eee"><b>'+o.it.name+'</b> <span style="color:#888">| '+stf_barcode(o.it)+'</span></div>'; }).join('');
  list.style.display='block';
};
window.stf_enterPick=function(idx){
  let it=DB.items[idx]; if(!it) return;
  let inp=document.getElementById('stfEnterSearch'); if(inp) inp.value=it.name;
  let list=document.getElementById('stfEnterList'); if(list) list.style.display='none';
  window._stf.enterPick=idx;
  let q=document.getElementById('stfEnterQty'); if(q) q.focus();
};
window.stf_enterAdd=function(){
  let search=document.getElementById('stfEnterSearch')?.value.trim()||'';
  let idx=window._stf.enterPick;
  if(idx===undefined||idx===null||!DB.items[idx]||DB.items[idx].name!==search){
    let found=stf_findIdx({name:search,barcode:search}); if(found<0) return alert('Search and pick an item first'); idx=found;
  }
  let qty=+document.getElementById('stfEnterQty')?.value||0;
  let it=DB.items[idx];
  let ex=(window._stf.enterLines||[]).find(function(x){ return x.idx===idx; });
  if(ex) ex.qty+=qty; else window._stf.enterLines.push({idx:idx, name:it.name, barcode:stf_barcode(it), uom:it.uom||'PCS', qty:qty, tax:it.tax||'', cost:+it.buy||0, batch:'', expiry:''});
  document.getElementById('stfEnterQty').value=''; document.getElementById('stfEnterSearch').value=''; window._stf.enterPick=null;
  stf_render();
};
window.stf_enterSave=function(){
  let freezeId=window._stf.freezeId||document.querySelector('select[data-stf-freeze]')?.value||'';
  if(!freezeId) return alert('Choose Freeze Id first');
  if(!stf_get(freezeId)) return alert('Freeze not found');
  let refNo=document.getElementById('stfEnterRefNo')?.value||window._stf.refNo||'1'; window._stf.refNo=refNo;
  let lines=window._stf.enterLines||[]; if(!lines.length) return alert('Add at least 1 item for this page');
  lines.forEach(function(l){
    DB.stockFreezeCounts.push({freezeId:freezeId, refNo:refNo, source:'Manual', idx:l.idx, name:l.name, barcode:l.barcode||'', uom:l.uom||'PCS', qty:+l.qty||0, cost:+l.cost||0, cat:stf_cat(DB.items[l.idx]||{}), dept:stf_dept(DB.items[l.idx]||{}), batch:l.batch||'', expiry:l.expiry||'', by:(window.me?(me.u||me.username||me.name):''), date:stf_today()});
  });
  stf_save(); window._stf.enterLines=[];
  alert('✅ Page Saved: Freeze '+freezeId+' | Ref No / Page '+refNo+' | Items: '+lines.length);
  stf_render();
};
window.stf_exportCompare=function(){
  let m=window._stfLastCompare; if(!m||!m.rows.length) return alert('Choose a Freeze and open Compare first');
  let rows=m.rows.map(function(r){ return [r.name||'', r.uom||'', r.onHand, r.onHandValue, r.counted, r.countedValue, r.diff, r.diffValue]; });
  rows.push(['TOTALS','', m.totals.tOH, m.totals.tOHV, m.totals.tC, m.totals.tCV, m.totals.tD, m.totals.tDV]);
  stf_downloadCSV('compare-'+(m.freezeId||'')+'.csv', ['Item Description','U.O.M','On Hand','On Hand Value','Counts','Counted Value','Difference','Difference Value'], rows);
};
window.stf_doUpdate=function(){
  let freezeId=window._stf.freezeId||''; if(!freezeId) return alert('Choose Freeze Id first');
  let fr=stf_get(freezeId); if(!fr) return alert('Freeze not found');
  if(fr.status==='Completed') return alert('This Freeze is already Completed.');
  if(fr.location==='ALL') return alert('Freeze was for ALL Locations — choose a single Location freeze to Update, or Update will not know which store to change.');
  let rows=stf_compare(freezeId);
  let counted=rows.filter(function(r){ return stf_isCounted(freezeId, r); });
  let uncounted=rows.filter(function(r){ return !stf_isCounted(freezeId, r); });
  if(!counted.length && !uncounted.length) return alert('No items in this Freeze snapshot.');
  if(!confirm('Update Stock Quantities with Count for '+freezeId+'?\nLocation: '+fr.location+'\nCounted: '+counted.length+' items will update to counted total.\nNOT counted: '+uncounted.length+' items will become 0.\nItems OUTSIDE this Freeze will NOT be touched.\n\nContinue?')) return;
  let totals={};
  counted.forEach(function(r){ totals[r.idx]={idx:r.idx, name:r.name, counted:r.counted}; });
  uncounted.forEach(function(r){ totals[r.idx]={idx:r.idx, name:r.name, counted:0}; });
  // FIXED ONLY: log to Stock Movement before changing stock. Zero -> Zero not shown.
  if(!DB.movements) DB.movements=[];
  let by=(window.me?(me.u||me.username||me.name):'');
  let date=stf_today();
  rows.forEach(function(r){
    let it=DB.items[r.idx]; if(!it) return;
    let wasCounted=stf_isCounted(freezeId, r);
    let countedQty=wasCounted ? r.counted : 0;
    let currentBefore=(it.stock&&it.stock[fr.location])||0;
    let moveQty=countedQty-currentBefore;
    if(r.onHand===0 && currentBefore===0 && countedQty===0) return;
    DB.movements.push({
      date: date+' '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),
      item: r.name,
      name: r.name,
      barcode: r.barcode||'',
      cat: r.cat||'',
      dept: r.dept||'',
      type: 'Stock Take Freeze',
      qty: moveQty,
      before: currentBefore,
      after: countedQty,
      counted: countedQty,
      store: fr.location,
      location: fr.location,
      user: by,
      by: by,
      comment: 'Stock Take Freeze '+freezeId+': Frozen '+r.onHand+' -> Counted '+countedQty+' (Variance '+(countedQty-r.onHand>0?'+':'')+(countedQty-r.onHand)+')'+(wasCounted?'':' | Not counted, set to 0')
    });
  });
  Object.values(totals).forEach(function(v){
    let it=DB.items[v.idx]; if(!it) return; if(!it.stock) it.stock={};
    it.stock[fr.location]=v.counted;
  });
  fr.status='Completed'; fr.countedTotals=totals;
  stf_audit('STOCK TAKE UPDATE', freezeId+' '+fr.location+' counted:'+counted.length+' zero:'+uncounted.length); stf_save();
  if(typeof renderInvStatusByLocation==='function') { try{ renderInvStatusByLocation(); }catch(e){} }
  if(typeof renderStockMovement==='function') { try{ renderStockMovement(); }catch(e){} }
  alert('✅ Stock Updated: '+freezeId+' | Counted: '+counted.length+' | Set to 0: '+uncounted.length);
  stf_render();
};
function stf_hook(){
  if(window._stfHooked) return; window._stfHooked=true;
  if(typeof window.renderInventory==='function'){
    let orig=window.renderInventory;
    window.renderInventory=function(){ orig.apply(this, arguments); try{ stf_render(); }catch(e){ console.log('stockfreeze render', e); } };
  }
  setTimeout(function(){ try{ stf_render(); }catch(e){} }, 800);
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', stf_hook); else stf_hook();
setTimeout(stf_hook, 1500);
})();