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
  // If already YYYY-MM-DD, keep it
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
    // Also include any cashier found in sales, even if user deleted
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

  let inRange = sales.filter(s=>{
    let d = cashGetDateStr(s);
    if(from && d < from) return false;
    if(to && d > to) return false;
    if(loc && loc!=='All' && cashGetStore(s) && cashGetStore(s)!==loc) return false;
    return true;
  });

  let byCashier = {};
  inRange.forEach(s=>{
    let c = cashGetCashier(s);
    byCashier[c] = (byCashier[c]||0) + cashGetTotal(s);
  });
  let names = Object.keys(byCashier).sort();
  // If dropdown selected a cashier with 0 sales, still show him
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

  // B/F = sum BEFORE From date, same cashier + location
  let bf = 0;
  sales.forEach(s=>{
    let d = cashGetDateStr(s);
    if(from && d >= from) return;
    if(cashSelectedCashier!=='All' && cashGetCashier(s)!==cashSelectedCashier) return;
    if(loc && loc!=='All' && cashGetStore(s) && cashGetStore(s)!==loc) return;
    bf += cashGetTotal(s);
  });
  let rows = inRange.filter(s=> cashSelectedCashier==='All' || cashGetCashier(s)===cashSelectedCashier);
  rows.sort((a,b)=> cashGetDateStr(a).localeCompare(cashGetDateStr(b)) || String(cashGetNo(a)).localeCompare(String(cashGetNo(b))));

  let run = bf;
  let cur = (DB.biz && DB.biz.currency) || 'KES';
  let ledger = '<div style="overflow:auto"><table><tr><th>☐</th><th>Refno</th><th>Date</th><th>Type</th><th>Name</th><th>Description</th><th style="text-align:right">Amount</th><th style="text-align:right">Balance</th></tr>';
  ledger += '<tr style="font-weight:900;background:#eee"><td></td><td></td><td></td><td></td><td></td><td>Balance B/F ('+cur+')</td><td></td><td style="text-align:right">'+bf.toLocaleString('en-US',{minimumFractionDigits:2})+'</td></tr>';
  rows.forEach((s,idx)=>{
    run += cashGetTotal(s);
    let no = cashGetNo(s);
    ledger += '<tr ondblclick="cashierShowReceipt('+ (DB.sales.indexOf(s)) +')" onclick="this.classList.toggle(\'selected\')"><td><input type="checkbox" class="cash-check" data-idx="'+DB.sales.indexOf(s)+'" onclick="event.stopPropagation()"></td><td>'+no+'</td><td>'+cashGetDateStr(s)+'</td><td>'+cashGetPay(s)+'</td><td>'+cashGetCashier(s)+'</td><td>'+cashGetDesc(s)+'</td><td style="text-align:right">'+cashGetTotal(s).toLocaleString('en-US',{minimumFractionDigits:2})+'</td><td style="text-align:right">'+run.toLocaleString('en-US',{minimumFractionDigits:2})+'</td></tr>';
  });
  ledger += '<tr style="font-weight:900;background:#facc15"><td></td><td></td><td></td><td></td><td></td><td>Total</td><td style="text-align:right">'+rows.reduce((a,s)=>a+cashGetTotal(s),0).toLocaleString('en-US',{minimumFractionDigits:2})+'</td><td style="text-align:right">'+run.toLocaleString('en-US',{minimumFractionDigits:2})+'</td></tr>';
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