// ===== js/archive.js - SEPARATE FILE - Firebase version for EMBU =====
// Rule: <90 days NEVER touched. >90 days -> EMBU_ARCHIVE doc + tiny summary stays in EMBU.
// reports.js is NOT touched. Archive is viewed separately.

function archDateOf(s){
  if(typeof repDateOf=='function') return repDateOf(s);
  return (s.saleDate || (s.date||'')).slice(0,10);
}
function archTodayISO(){ return new Date().toISOString().slice(0,10); }
function archCutoffISO(){ let d=new Date(); d.setDate(d.getDate()-90); return d.toISOString().slice(0,10); }
function archMoney(n){
  if(typeof repMoney=='function') return repMoney(n);
  return (DB.biz.currency||'KES')+' '+(Math.round(n||0)).toLocaleString();
}
function archEnsure(){
  if(!DB.archiveSummaries) DB.archiveSummaries=[];
  if(!DB.archiveZ) DB.archiveZ=[];
}
// --- Archive storage: Firebase + localStorage backup ---
let ARCHIVE_CACHE = null; // {sales:[]}
let ARCHIVE_DOC = null;
try{ ARCHIVE_DOC = cloudDB.collection('pos_data').doc('EMBU_ARCHIVE'); }catch(e){ ARCHIVE_DOC=null; }

async function archLoadFromCloud(){
  // 1. Try local backup first (fast)
  try{ ARCHIVE_CACHE = JSON.parse(localStorage.getItem('invDB_ARCHIVE_EMBU')||'null') || {sales:[]}; }catch(e){ ARCHIVE_CACHE={sales:[]}; }
  // 2. Then Firebase (truth)
  if(!ARCHIVE_DOC) return ARCHIVE_CACHE;
  try{
    let doc = await ARCHIVE_DOC.get();
    if(doc.exists && doc.data().data){
      let cloudArch = JSON.parse(doc.data().data);
      // Keep the one with more sales
      if((cloudArch.sales||[]).length >= (ARCHIVE_CACHE.sales||[]).length){
        ARCHIVE_CACHE = cloudArch;
        localStorage.setItem('invDB_ARCHIVE_EMBU', JSON.stringify(ARCHIVE_CACHE));
      } else {
        archSaveToCloud();
      }
    }
  }catch(e){ console.log('Archive load error',e); }
  return ARCHIVE_CACHE;
}
function archSaveToCloud(){
  if(!ARCHIVE_DOC) return;
  // Don't block if cloud not ready - local backup already saved
  try{ ARCHIVE_DOC.set({data: JSON.stringify(ARCHIVE_CACHE||{sales:[]}), updatedAt: new Date().toISOString()}); }catch(e){ console.log('Archive cloud save error',e); }
}
function archGet(){ if(!ARCHIVE_CACHE) ARCHIVE_CACHE={sales:[]}; return ARCHIVE_CACHE; }
function archSet(obj){
  ARCHIVE_CACHE = obj;
  try{ localStorage.setItem('invDB_ARCHIVE_EMBU', JSON.stringify(obj)); }catch(e){ alert('Archive local storage full - export PDF'); }
  archSaveToCloud();
}
// Load archive on start, and listen for changes from other machine
archLoadFromCloud();
try{
  if(ARCHIVE_DOC) ARCHIVE_DOC.onSnapshot(snap=>{
    if(!snap.exists) return;
    try{
      let d = JSON.parse(snap.data().data);
      if(JSON.stringify(d)!==JSON.stringify(ARCHIVE_CACHE)){
        ARCHIVE_CACHE=d;
        localStorage.setItem('invDB_ARCHIVE_EMBU', JSON.stringify(d));
      }
    }catch(e){}
  });
}catch(e){}

function archBuildSummaries(toMove){
  archEnsure();
  let zMap={}, repMap={};
  toMove.forEach(s=>{
    let d=archDateOf(s); if(!d) return;
    let month=d.slice(0,7); let store=s.store||'';
    let zk=d+'|'+store;
    if(!zMap[zk]) zMap[zk]={date:d,store:store,n:0,total:0,cash:0,mpesa:0,card:0,credit:0,bank:0,vat:0,exTotal:0};
    let z=zMap[zk]; z.n++; z.total+=(+s.total||0); z.vat+=(+s.vatTotal||0); z.exTotal+=(+s.exTotal||0);
    if(s.pay=='Cash') z.cash+=(+s.total||0);
    else if(s.pay=='M-Pesa') z.mpesa+=(+s.total||0);
    else if(s.pay=='Card') z.card+=(+s.total||0);
    else if(s.pay=='Credit') z.credit+=(+s.total||0);
    else if(s.pay=='Bank Transfer') z.bank+=(+s.total||0);
    let rk=month+'|'+(s.salesRep||'None')+'|'+store;
    if(!repMap[rk]) repMap[rk]={month:month,rep:(s.salesRep||'None'),store:store,n:0,total:0};
    repMap[rk].n++; repMap[rk].total+=(+s.total||0);
  });
  Object.values(zMap).forEach(z=>{ if(!DB.archiveZ.find(x=>x.date==z.date && x.store==z.store)) DB.archiveZ.push(z); });
  Object.values(repMap).forEach(r=>{
    let ex=DB.archiveSummaries.find(x=>x.month==r.month && x.rep==r.rep && x.store==r.store);
    if(ex){ ex.n+=r.n; ex.total+=r.total; } else DB.archiveSummaries.push(r);
  });
}

function archivePreview(){
  let cutoff=archCutoffISO();
  let old=(DB.sales||[]).filter(s=>{ let d=archDateOf(s); return d && d < cutoff; });
  let recent=(DB.sales||[]).filter(s=>{ let d=archDateOf(s); return !d || d >= cutoff; });
  let el=document.getElementById('archiveResult'); if(!el) return;
  el.innerHTML='<div style="background:#eff6ff;border:2px solid #2563eb;border-radius:12px;padding:12px">'
  +'<h3>📦 ARCHIVE PREVIEW - Nothing moved yet</h3>'
  +'<p>Today: <b>'+archTodayISO()+'</b> | Cutoff: <b>Older than '+cutoff+'</b> (90 days)</p>'
  +'<p>🟢 Recent sales (will <b>NOT</b> be touched): <b>'+recent.length+'</b></p>'
  +'<p>📦 Old sales (will move to EMBU_ARCHIVE): <b>'+old.length+'</b></p>'
  +'<p>Archive already has: <b>'+(archGet().sales||[]).length+'</b> sales | Audit now: '+(DB.audit||[]).length+' → keep 500 | Movements: '+(DB.movements||[]).length+' → keep 300</p>'
  +'<button class="green" onclick="runArchive()">✅ YES - Move Old Sales to Archive</button> '
  +'<button onclick="viewArchive()">👁️ View Archive</button> '
  +'<button onclick="renderArchiveSummaries()">📊 Monthly Summaries for Loan</button></div>';
}

async function runArchive(){
  await archLoadFromCloud();
  let cutoff=archCutoffISO();
  let old=(DB.sales||[]).filter(s=>{ let d=archDateOf(s); return d && d < cutoff; });
  if(!old.length) return alert('✅ Nothing to archive. All sales are within 90 days (from '+cutoff+').');
  if(!confirm('Move '+old.length+' sales older than '+cutoff+' to EMBU_ARCHIVE?\n\nRecent sales ('+((DB.sales||[]).length-old.length)+') will NOT be touched.\n\nContinue?')) return;
  archBuildSummaries(old);
  let store=archGet();
  store.sales=(store.sales||[]).concat(JSON.parse(JSON.stringify(old)));
  archSet(store); // saves to Firebase EMBU_ARCHIVE + local backup
  DB.sales=(DB.sales||[]).filter(s=>{ let d=archDateOf(s); return !d || d >= cutoff; });
  if(DB.audit && DB.audit.length>500) DB.audit=DB.audit.slice(0,500);
  if(DB.movements && DB.movements.length>300) DB.movements=DB.movements.slice(0,300);
  save(); // your existing save() -> saves main EMBU doc (now lighter) + summaries
  alert('✅ Archived '+old.length+' sales to EMBU_ARCHIVE.\nMain POS now has '+DB.sales.length+' recent sales.');
  renderArchiveSummaries();
}

async function viewArchive(){
  await archLoadFromCloud();
  let from=document.getElementById('archFrom')?.value||'';
  let to=document.getElementById('archTo')?.value||'';
  let storeSel=document.getElementById('archStore')?.value||'';
  let rep=document.getElementById('archRep')?.value||'';
  let q=(document.getElementById('archSearch')?.value||'').toLowerCase();
  let list=(archGet().sales||[]).filter(s=>{
    let d=archDateOf(s);
    if(from && d<from) return false;
    if(to && d>to) return false;
    if(storeSel && storeSel!='All Stores (Whole Business)' && s.store!=storeSel) return false;
    if(rep && rep!='All Sales Reps' && (s.salesRep||'')!=rep && !(s.salesRep||'').includes(rep)) return false;
    if(q && !(s.no||'').toLowerCase().includes(q) && !(s.customer||'').toLowerCase().includes(q) && !(s.salesRep||'').toLowerCase().includes(q)) return false;
    return true;
  });
  let total=list.reduce((a,s)=>a+(+s.total||0),0);
  let el=document.getElementById('archiveResult'); if(!el) return;
  el.innerHTML='<h3>📦 ARCHIVE - EMBU_ARCHIVE | Found: '+list.length+' | Total: '+archMoney(total)+'</h3>'
  +'<table><tr><th>Date</th><th>Receipt</th><th>Store</th><th>Sales Rep</th><th>Customer</th><th>Payment</th><th style="text-align:right">Total</th><th>Action</th></tr>'
  +list.slice(-200).map(s=>'<tr><td>'+archDateOf(s)+'</td><td>'+(s.no||'')+'</td><td>'+(s.store||'')+'</td><td>'+(s.salesRep||'None')+'</td><td>'+(s.customer||'')+'</td><td>'+(s.pay||'')+'</td><td style="text-align:right">'+archMoney(s.total)+'</td><td><button onclick="restoreArchiveSale(\''+(s.no||'')+'\')">↩️ Restore</button></td></tr>').join('')
  +'</table><p>Showing last 200. Use filters to narrow.</p><button class="no-print" onclick="window.print()">🖨️ Print (A4)</button>';
}

function renderArchiveSummaries(){
  archEnsure();
  let el=document.getElementById('archiveResult'); if(!el) return;
  let zRows=(DB.archiveZ||[]).sort((a,b)=>a.date<b.date?1:-1).map(z=>'<tr><td>'+z.date+'</td><td>'+(z.store||'')+'</td><td style="text-align:right">'+z.n+'</td><td style="text-align:right">'+archMoney(z.cash)+'</td><td style="text-align:right">'+archMoney(z.mpesa)+'</td><td style="text-align:right">'+archMoney(z.total)+'</td></tr>').join('');
  let rRows=(DB.archiveSummaries||[]).sort((a,b)=>a.month<b.month?1:-1).map(r=>'<tr><td>'+r.month+'</td><td>'+r.rep+'</td><td>'+(r.store||'')+'</td><td style="text-align:right">'+r.n+'</td><td style="text-align:right">'+archMoney(r.total)+'</td></tr>').join('');
  el.innerHTML='<h3>📊 ARCHIVED SUMMARIES - For Loan (Stay in main EMBU forever)</h3>'
  +'<h4>Daily Z Summary (Archived)</h4><table><tr><th>Date</th><th>Store</th><th style="text-align:right">Receipts</th><th style="text-align:right">Cash</th><th style="text-align:right">M-Pesa</th><th style="text-align:right">Total</th></tr>'+(zRows||'<tr><td colspan="6">No archived Z yet.</td></tr>')+'</table>'
  +'<h4>Monthly Sales by Rep (Archived)</h4><table><tr><th>Month</th><th>Sales Rep</th><th>Store</th><th style="text-align:right">Sales</th><th style="text-align:right">Total</th></tr>'+(rRows||'<tr><td colspan="5">No archived rep summary yet.</td></tr>')+'</table>'
  +'<button class="no-print" onclick="window.print()">🖨️ Print Summaries for Bank (A4)</button>';
}

async function restoreArchiveSale(no){
  if(!no) return;
  if(!confirm('Restore receipt '+no+' back to main POS?')) return;
  await archLoadFromCloud();
  let store=archGet();
  let idx=(store.sales||[]).findIndex(s=>(s.no||'')==no);
  if(idx<0) return alert('Not found in archive');
  let s=store.sales.splice(idx,1)[0];
  archSet(store);
  if(!DB.sales) DB.sales=[];
  DB.sales.push(s);
  save();
  alert('✅ Restored '+no+' to main POS');
  viewArchive();
}