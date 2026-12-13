// ===== CASHIERS CENTRE - v=2 - FIX: Local date + Cashier Dropdown =====
let cashSelectedCashier = 'All';

function cashLocalDateStr(d){
  if(!d) return '';
  let dt = new Date(d);
  if(isNaN(dt)) return String(d).slice(0,10);
  let y = dt.getFullYear();
  let m = String(dt.getMonth()+1).padStart(2,'0');
  let day = String(dt.getDate()).padStart(2,'0');
  return y+'-'+m+'-'+day;
}
function cashGetDateStr(s){
  let d = s.saleDate || s.date || s.createdAt || s.timestamp || '';
  if(!d) return '';
  if(/^\d{4}-\d{2}-\d{2}/.test(String(d))) return String(d).slice(0,10);
  return cashLocalDateStr(d);
}
function cashGetCashier(s){ return s.cashier || s.user || s.username || s.cashierName || s.by || 'Unknown'; }
function cashGetStore(s){ return s.store || s.location || s.storeName || ''; }
function cashGetTotal(s){ return +(s.total || s.amount || s.grandTotal || 0); }
function cashGetNo(s){ return s.no || s.receipt || s.receiptNo || s.ref || s.id || ''; }
function cashGetPay(s){ return s.pay || s.payMode || s.payment || s.paymentMode || 'Cash Sale'; }
function cashGetDesc(s){
  let parts = [];
  if(s.items && s.items.length) parts.push(s.items.map(i=> (i.qty||1)+'x '+(i.name||i.item||'')).join(', '));
  if(s.mpesaCode) parts.push('MPESA: '+s.mpesaCode);
  if(s.cashGiven!==undefined && s.cashGiven!=='') parts.push('Cash Tendered: '+s.cashGiven+' Change: '+(s.change||0));
  if(s.customer) parts.push('Cust: '+s.customer);
  return parts.join(' | ') || (s.desc || s.description || '');
}
function cashToday(){ return cashLocalDateStr(new Date()); }
// ===== SALES RETURNS - IN CASHIERS CENTRE =====
function cashFindSaleByReceipt(receipt){
  if(!receipt) return null;
  let norm=function(v){ return String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,''); };
  let q=norm(receipt);
  let all=(DB.sales||[]).concat((typeof archGet==='function'? (function(){ try{ return archGet().sales||[]; }catch(e){ return []; } })() : []));
  for(let s of all){ let cands=[s.no,s.receipt,s.receiptNo,s.ref,s.id]; for(let c of cands){ if(c && norm(c)===q) return s; } }
  return null;
}
function cashGetReturnCashier(r){
  let sale=cashFindSaleByReceipt(r.receipt);
  if(sale) return cashGetCashier(sale);
  return r.by || r.cashier || r.user || 'Unknown';
}
function cashGetReturnStore(r){
  if(r.store) return r.store;
  let sale=cashFindSaleByReceipt(r.receipt);
  if(sale) return cashGetStore(sale);
  return '';
}
function cashGetReturnDesc(r){
  let lines=(r.lines||[]).map(l=> (l.qty||1)+'x '+l.name).join(', ');
  return 'Sales Return - Receipt '+r.receipt+' - '+lines+(r.reason?' - '+r.reason:'');
}

function renderCashiersCentre(){
  if(!document.getElementById('cashierSummary')) return;
  let fromEl=document.getElementById('cashFrom'), toEl=document.getElementById('cashTo');
  let rFrom=document.getElementById('cashRightFrom'), rTo=document.getElementById('cashRightTo');
  if(fromEl && !fromEl.value) fromEl.value = cashToday();
  if(toEl && !toEl.value) toEl.value = cashToday();
  if(rFrom && !rFrom.value) rFrom.value = fromEl.value;
  if(rTo && !rTo.value) rTo.value = toEl.value;
  if(fromEl && rFrom && document.activeElement!==rFrom) rFrom.value = fromEl.value;
  if(toEl && rTo && document.activeElement!==rTo) rTo.value = toEl.value;

  let loc = document.getElementById('cashLoc') ? document.getElementById('cashLoc').value : 'All';
  let locEl=document.getElementById('cashLoc');
  if(locEl && locEl.options.length===0){
    locEl.innerHTML = '<option>All</option>' + (DB.stores||[]).map(s=>'<option>'+s+'</option>').join('');
    locEl.value='All'; loc='All';
  }

  // Cashier DROPDOWN - all users
  let cashEl=document.getElementById('cashSearch');
  if(cashEl && cashEl.tagName==='SELECT'){
    let users = (DB.users||[]).map(u=>u.u);
    (DB.sales||[]).forEach(s=>{ let c=cashGetCashier(s); if(c && !users.includes(c)) users.push(c); });
    let want = ['All'].concat(users).join('|');
    let have = Array.from(cashEl.options).map(o=>o.value).join('|');
    if(have!==want){
      let cur = cashEl.value || cashSelectedCashier || 'All';
      cashEl.innerHTML = '<option>All</option>' + users.map(u=>'<option value="'+u+'">'+u+'</option>').join('');
      if(users.includes(cur) || cur==='All') cashEl.value = cur;
    }
    if(cashEl.value) cashSelectedCashier = cashEl.value;
  }

  let from = fromEl ? fromEl.value : '';
  let to = toEl ? toEl.value : '';
  let sales = DB.sales || [];
  let returnsList = DB.customerReturns || [];

  let inRange = sales.filter(s=>{
    let d = cashGetDateStr(s);
    if(from && d < from) return false;
    if(to && d > to) return false;
    if(loc && loc!=='All' && cashGetStore(s) && cashGetStore(s)!==loc) return false;
    return true;
  });
  let returnsInRange = returnsList.filter(r=>{
    let d = String(r.date||'').slice(0,10);
    if(from && d < from) return false;
    if(to && d > to) return false;
    let rStore = cashGetReturnStore(r);
    if(loc && loc!=='All' && rStore && rStore!==loc) return false;
    if(loc && loc!=='All' && !rStore) return false;
    return true;
  });

  let byCashier = {};
  inRange.forEach(s=>{
    let c = cashGetCashier(s);
    byCashier[c] = (byCashier[c]||0) + cashGetTotal(s);
  });
  returnsInRange.forEach(r=>{
    let c = cashGetReturnCashier(r);
    byCashier[c] = (byCashier[c]||0) - (+r.amount||0);
  });
  let names = Object.keys(byCashier).sort();
  if(cashSelectedCashier!=='All' && !names.includes(cashSelectedCashier)) names.push(cashSelectedCashier);
  let total = names.reduce((a,n)=> a+(byCashier[n]||0), 0);

  let html = '<table><tr><th>Cashier</th><th style="text-align:right">Balance</th></tr>';
  html += '<tr onclick="cashSelectCashier(\'All\')" class="'+(cashSelectedCashier==='All'?'selected':'')+'" style="cursor:pointer;font-weight:900"><td>All</td><td style="text-align:right">'+total.toLocaleString('en-US',{minimumFractionDigits:2})+'</td></tr>';
  names.forEach(n=>{
    html += '<tr onclick="cashSelectCashier(\''+n.replace(/'/g,"\\'")+'\')" class="'+(cashSelectedCashier===n?'selected':'')+'" style="cursor:pointer"><td>'+n+'</td><td style="text-align:right">'+(byCashier[n]||0).toLocaleString('en-US',{minimumFractionDigits:2})+'</td></tr>';
  });
  html += '<tr style="font-weight:900;background:#facc15"><td>Total</td><td style="text-align:right">'+total.toLocaleString('en-US',{minimumFractionDigits:2})+'</td></tr>';
  html += '</table>';
  document.getElementById('cashierSummary').innerHTML = html;
  document.getElementById('cashSelectedName').innerText = cashSelectedCashier==='All' ? 'All Cashiers' : cashSelectedCashier;

  // B/F = sum BEFORE From date, same cashier + location - Sales MINUS Returns before From
  let bf = 0;
  sales.forEach(s=>{
    let d = cashGetDateStr(s);
    if(from && d >= from) return;
    if(cashSelectedCashier!=='All' && cashGetCashier(s)!==cashSelectedCashier) return;
    if(loc && loc!=='All' && cashGetStore(s) && cashGetStore(s)!==loc) return;
    bf += cashGetTotal(s);
  });
  returnsList.forEach(r=>{
    let d = String(r.date||'').slice(0,10);
    if(from && d >= from) return;
    if(cashSelectedCashier!=='All' && cashGetReturnCashier(r)!==cashSelectedCashier) return;
    let rStore = cashGetReturnStore(r);
    if(loc && loc!=='All' && rStore && rStore!==loc) return;
    if(loc && loc!=='All' && !rStore) return;
    bf -= (+r.amount||0);
  });
  // NEW: Combined rows - Sales (+) + Returns (-) sorted by date
  let combined = [];
  inRange.filter(s=> cashSelectedCashier==='All' || cashGetCashier(s)===cashSelectedCashier).forEach(s=>{ combined.push({kind:'sale', sale:s, date:cashGetDateStr(s), no:cashGetNo(s), amount:cashGetTotal(s)}); });
  returnsInRange.filter(r=> cashSelectedCashier==='All' || cashGetReturnCashier(r)===cashSelectedCashier).forEach(r=>{ combined.push({kind:'return', ret:r, date:String(r.date||'').slice(0,10), no:'RET-'+(r.receipt||''), amount:-(+r.amount||0)}); });
  combined.sort((a,b)=> a.date.localeCompare(b.date) || String(a.no).localeCompare(String(b.no)));

  // Balance is still calculated OLDEST -> NEWEST, then we only reverse the DISPLAY
  let run = bf;
  combined.forEach(row=>{ run += row.amount; row._run = run; });
  let finalRun = run;
  let netTotal = combined.reduce((a,row)=>a+row.amount,0);

  // Group: Return sits just below its original receipt
  let normRec = function(v){ return String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,''); };
  let salesRows = combined.filter(r=>r.kind==='sale');
  let returnRows = combined.filter(r=>r.kind==='return');
  // Newest receipt first
  salesRows.sort((a,b)=> b.date.localeCompare(a.date) || String(b.no).localeCompare(String(a.no)));
  // For same receipt, newest return first
  returnRows.sort((a,b)=> b.date.localeCompare(a.date) || String(b.no).localeCompare(String(a.no)));
  let usedReturnIdx = new Set();
  let displayRows = [];
  salesRows.forEach(saleRow=>{
    displayRows.push(saleRow);
    let saleNorm = normRec(saleRow.no);
    returnRows.forEach((retRow, ri)=>{
      if(usedReturnIdx.has(ri)) return;
      if(normRec(retRow.ret.receipt)===saleNorm){
        displayRows.push(retRow);
        usedReturnIdx.add(ri);
      }
    });
  });
  // Returns whose original receipt is not in this date range / filter -> at bottom, newest first
  returnRows.forEach((retRow, ri)=>{
    if(!usedReturnIdx.has(ri)) displayRows.push(retRow);
  });

  let cur = (DB.biz && DB.biz.currency) || 'KES';
  let ledger = '<div style="overflow:auto"><table><tr><th>☐</th><th>Refno</th><th>Date</th><th>Type</th><th>Name</th><th>Description</th><th style="text-align:right">Amount</th><th style="text-align:right">Balance</th></tr>';
  ledger += '<tr style="font-weight:900;background:#eee"><td></td><td></td><td></td><td></td><td></td><td>Balance B/F ('+cur+')</td><td></td><td style="text-align:right">'+bf.toLocaleString('en-US',{minimumFractionDigits:2})+'</td></tr>';
  displayRows.forEach((row,idx)=>{
    if(row.kind==='sale'){
      let s=row.sale;
      let no = cashGetNo(s);
      ledger += '<tr ondblclick="cashierShowReceipt('+ (DB.sales.indexOf(s)) +')" onclick="this.classList.toggle(\'selected\')"><td><input type="checkbox" class="cash-check" data-idx="'+DB.sales.indexOf(s)+'" onclick="event.stopPropagation()"></td><td>'+no+'</td><td>'+cashGetDateStr(s)+'</td><td>'+cashGetPay(s)+'</td><td>'+cashGetCashier(s)+'</td><td>'+cashGetDesc(s)+'</td><td style="text-align:right">'+cashGetTotal(s).toLocaleString('en-US',{minimumFractionDigits:2})+'</td><td style="text-align:right">'+(row._run||0).toLocaleString('en-US',{minimumFractionDigits:2})+'</td></tr>';
    } else {
      let r=row.ret;
      let retIdx=(DB.customerReturns||[]).indexOf(r);
      ledger += '<tr ondblclick="cashierShowReturn('+retIdx+')" onclick="this.classList.toggle(\'selected\')" style="background:#fef2f2"><td></td><td>RET-'+(r.receipt||'')+'</td><td>'+String(r.date||'').slice(0,10)+'</td><td style="color:#b91c1c;font-weight:900">Return</td><td>'+cashGetReturnCashier(r)+'</td><td>'+cashGetReturnDesc(r)+'</td><td style="text-align:right;color:#b91c1c">-'+(+r.amount||0).toLocaleString('en-US',{minimumFractionDigits:2})+'</td><td style="text-align:right">'+(row._run||0).toLocaleString('en-US',{minimumFractionDigits:2})+'</td></tr>';
    }
  });
  ledger += '<tr style="font-weight:900;background:#facc15"><td></td><td></td><td></td><td></td><td></td><td>Total (Sales - Returns)</td><td style="text-align:right">'+netTotal.toLocaleString('en-US',{minimumFractionDigits:2})+'</td><td style="text-align:right">'+finalRun.toLocaleString('en-US',{minimumFractionDigits:2})+'</td></tr>';
  ledger += '</table></div><p style="font-size:12px;color:#666">Double-click a row to show its receipt copy at the top.</p>';
  document.getElementById('cashierLedger').innerHTML = ledger;
}
function cashSelectCashier(name){
  cashSelectedCashier = name;
  let el=document.getElementById('cashSearch');
  if(el && el.tagName==='SELECT') el.value = name;
  renderCashiersCentre();
}
function cashierShowReceipt(dbIdx){
  let s = DB.sales[dbIdx]; if(!s) return;
  let cur = (DB.biz && DB.biz.currency) || 'KES';
  let itemsHtml = '';
  if(s.items && s.items.length){
    itemsHtml = s.items.map(i=> '<div style="display:flex;justify-content:space-between"><span>'+(i.qty||1)+' x '+(i.name||i.item||'')+'</span><b>'+((i.qty||1)*(i.sell||i.price||0)).toLocaleString('en-US',{minimumFractionDigits:2})+'</b></div>').join('');
  } else {
    itemsHtml = '<div>'+cashGetDesc(s)+'</div>';
  }
  document.getElementById('cashierReceiptBody').innerHTML =
    '<p style="text-align:center"><b>'+(DB.biz.name||'')+'</b><br>'+(DB.biz.footer||'')+'</p>' +
    '<p>Receipt #: <b>'+cashGetNo(s)+'</b> | '+cashGetDateStr(s)+'<br>Cashier: '+cashGetCashier(s)+' | Store: '+cashGetStore(s)+' | Payment: '+cashGetPay(s)+' | M-Pesa: '+(s.mpesaCode||'-')+' | Customer: '+(s.customer||'Walk-in')+'</p><hr>' +
    itemsHtml + '<hr><p style="text-align:right">TOTAL: <b>'+cur+' '+cashGetTotal(s).toLocaleString('en-US',{minimumFractionDigits:2})+'</b><br>Cash: '+(s.cashGiven||'-')+' | Balance: '+(s.change||0)+'</p><p style="text-align:center;font-size:8px;color:#999">POWERED BY SEVICAM POS</p>';
  document.getElementById('cashierReceiptCopy').classList.remove('hidden');
  document.getElementById('cashierReceiptCopy').scrollIntoView({behavior:'smooth'});
}
function cashierShowReturn(retIdx){
  let r = (DB.customerReturns||[])[retIdx]; if(!r) return;
  let cur = (DB.biz && DB.biz.currency) || 'KES';
  let linesHtml = (r.lines||[]).map(l=> '<div style="display:flex;justify-content:space-between"><span>'+(l.qty||1)+' x '+l.name+'</span><b>-'+((l.qty||1)*(l.price||0)).toLocaleString('en-US',{minimumFractionDigits:2})+'</b></div>').join('');
  document.getElementById('cashierReceiptBody').innerHTML =
    '<p style="text-align:center"><b>'+(DB.biz.name||'')+'</b><br>'+(DB.biz.footer||'')+'</p>' +
    '<p style="color:#b91c1c"><b>↩️ SALES RETURN</b></p><p>Return Receipt: <b>RET-'+(r.receipt||'')+'</b> | Original Receipt: '+(r.receipt||'')+'<br>Date: '+String(r.date||'').slice(0,10)+' | Customer: '+(r.customer||'')+' | Cashier (Original Sale): '+cashGetReturnCashier(r)+' | Store: '+(cashGetReturnStore(r)||'')+' | Reason: '+(r.reason||'')+'</p><hr>' +
    linesHtml + '<hr><p style="text-align:right">RETURN TOTAL: <b style="color:#b91c1c">-'+cur+' '+(+r.amount||0).toLocaleString('en-US',{minimumFractionDigits:2})+'</b></p><p style="text-align:center;font-size:8px;color:#999">POWERED BY SEVICAM POS</p>';
  document.getElementById('cashierReceiptCopy').classList.remove('hidden');
  document.getElementById('cashierReceiptCopy').scrollIntoView({behavior:'smooth'});
}
function cashierPrintReceiptCopy(){ window.print(); }
function cashierDeleteSelected(){
  let checks = Array.from(document.querySelectorAll('.cash-check:checked'));
  if(!checks.length) return alert('Tick at least one receipt to delete');
  if(!confirm('Delete '+checks.length+' receipt(s)? This cannot be undone.')) return;
  let idxs = checks.map(c=> +c.dataset.idx).sort((a,b)=>b-a);
  idxs.forEach(i=>{ audit('DELETE SALE', 'Deleted sale '+(DB.sales[i] ? cashGetNo(DB.sales[i]) : i)+' by '+(me?me.u:'')); DB.sales.splice(i,1); });
  save();
  alert('✅ Deleted '+idxs.length+' receipt(s)');
}
function cashierViewSummary(){
  let from=document.getElementById('cashFrom').value, to=document.getElementById('cashTo').value;
  let el=document.getElementById('cashierSummaryPrint');
  el.innerHTML = '<h2 style="text-align:center">'+(DB.biz.name||'')+' - Cashiers Summary</h2><p style="text-align:center">From '+from+' To '+to+' | Cashier: '+cashSelectedCashier+'</p>' + document.getElementById('cashierSummary').innerHTML + document.getElementById('cashierLedger').innerHTML + '<button class="no-print" onclick="window.print()">🖨️ Print</button>';
  setTimeout(()=>window.print(),300);
}