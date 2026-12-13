// ===== js/reports.js - COMPLETE FILE - ALL 7 TABS =====
function repDateOf(s){ return s.saleDate || (s.date||'').slice(0,10); }
function repInRange(s,from,to){
  let d=repDateOf(s);
  if(from && d<from) return false;
  if(to && d>to) return false;
  return true;
}
function repVal(id){ let e=document.getElementById(id); return e?e.value:''; }
function repMoney(n){ return (DB.biz.currency||'KES')+' '+(Math.round(n||0)).toLocaleString(); }
function repStoreOk(store,sel){ if(!sel||sel=='All Stores (Whole Business)') return true; return store==sel; }
function repHeader(title,from,to,store){
  return '<h3 style="text-align:center">'+DB.biz.name+' - '+title+'</h3><p style="text-align:center">'+DB.biz.footer+'<br>From: '+(from||'All')+' To: '+(to||'All')+' | Store: '+(store||'All Stores')+'<br>Date: '+new Date().toLocaleString()+'</p>';
}
function repPrintBtn(){ return '<button class="no-print" onclick="window.print()">🖨️ Print (A4)</button>'; }
// ===== RETURNS - SHARED HELPER - DO NOT CHANGE OTHER FUNCTIONS =====
// Returns are in DB.customerReturns. Date = return date (not original sale date).
// Store: new returns have store. Old returns saved store:'' count for All Stores only.
function repReturnsList(from,to,store){
  let list=(DB.customerReturns||[]).filter(r=>{
    let d=String(r.date||'').slice(0,10);
    if(from && d<from) return false;
    if(to && d>to) return false;
    if(store && store!=='All Stores (Whole Business)'){
      if(r.store && r.store!==store) return false;
      if(!r.store) return false;
    }
    return true;
  });
  return list;
}
function repReturnsTotal(from,to,store){ return repReturnsList(from,to,store).reduce((a,r)=>a+(+r.amount||0),0); }
function repFindSaleByReceipt(receipt){
  if(!receipt) return null;
  let norm=function(v){ return String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,''); };
  let q=norm(receipt);
  let all=(DB.sales||[]).concat((typeof archGet==='function'? (function(){ try{ return archGet().sales||[]; }catch(e){ return []; } })() : []));
  for(let s of all){ let cands=[s.no,s.receipt,s.receiptNo,s.ref,s.id]; for(let c of cands){ if(c && norm(c)===q) return s; } }
  return null;
}
function repReturnsByPay(from,to,store){
  let byPay={};
  repReturnsList(from,to,store).forEach(r=>{
    let sale=repFindSaleByReceipt(r.receipt);
    let pay=(sale&&sale.pay)||'Cash';
    byPay[pay]=(byPay[pay]||0)+(+r.amount||0);
  });
  return byPay;
}

// ===== 1. Z-REPORT - NO EXPENSES =====
function printZReport(){
  let from=repVal('zFrom'), to=repVal('zTo'), store=repVal('zStore');
  let sales=(DB.sales||[]).filter(s=>repInRange(s,from,to)&&repStoreOk(s.store,store));
  let total=sales.reduce((a,s)=>a+(+s.total||0),0);
  let exT=sales.reduce((a,s)=>a+(+s.exTotal||0),0);
  let vatT=sales.reduce((a,s)=>a+(+s.vatTotal||0),0);
  let byPay={}; sales.forEach(s=>{ byPay[s.pay]=(byPay[s.pay]||0)+(+s.total||0); });
  // NEW: Returns - subtracted from Gross to get Net, and from correct payment method
  let retList=repReturnsList(from,to,store);
  let retTotal=retList.reduce((a,r)=>a+(+r.amount||0),0);
  let retByPay=repReturnsByPay(from,to,store);
  let netTotal=total-retTotal;
  let netByPay={}; Object.keys(byPay).forEach(k=>{ netByPay[k]=byPay[k]-(retByPay[k]||0); });
  Object.keys(retByPay).forEach(k=>{ if(!(k in netByPay)) netByPay[k]=-(retByPay[k]||0); });
  let floats=(DB.floats||[]).filter(f=>{ let raw=(f.date||'').slice(0,10); let d=raw; let m=raw.match(/(\d+)\/(\d+)\/(\d+)/); if(m){ d=m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0'); } if(from&&d<from)return false; if(to&&d>to)return false; return repStoreOk(f.store,store); });
  let fIn=floats.filter(f=>f.type=='IN').reduce((a,f)=>a+(+f.amt||0),0);
  let fOut=floats.filter(f=>f.type=='OUT').reduce((a,f)=>a+(+f.amt||0),0);
  let cashSales=netByPay['Cash']||0;
  let expectedCash=cashSales+fIn-fOut;
  let el=document.getElementById('zResult'); if(!el) return;
  el.innerHTML=repHeader('Z REPORT (incl Float) - No Expenses',from,to,store)
  +'<table><tr><th>Summary</th><th style="text-align:right">Amount</th></tr>'
  +'<tr><td>No. of Sales / Receipts</td><td style="text-align:right"><b>'+sales.length+'</b></td></tr>'
  +'<tr><td>No. of Returns</td><td style="text-align:right"><b>'+retList.length+'</b></td></tr>'
  +'<tr><td>Total Sales (Incl VAT) - Gross</td><td style="text-align:right"><b>'+repMoney(total)+'</b></td></tr>'
  +'<tr><td>Less: Sales Returns</td><td style="text-align:right;color:#b91c1c"><b>-'+repMoney(retTotal)+'</b></td></tr>'
  +'<tr style="background:#fef08a"><td><b>Net Sales (Incl VAT) - After Returns</b></td><td style="text-align:right"><b>'+repMoney(netTotal)+'</b></td></tr>'
  +'<tr><td>Ex-VAT Total (Gross)</td><td style="text-align:right">'+repMoney(exT)+'</td></tr>'
  +'<tr><td>VAT Total (Gross)</td><td style="text-align:right">'+repMoney(vatT)+'</td></tr>'
  +Object.keys(netByPay).map(k=>'<tr><td>By Payment: '+k+' (Net after Returns)</td><td style="text-align:right">'+repMoney(netByPay[k])+'</td></tr>').join('')
  +'<tr><td>Float IN</td><td style="text-align:right">'+repMoney(fIn)+'</td></tr>'
  +'<tr><td>Float OUT</td><td style="text-align:right">-'+repMoney(fOut)+'</td></tr>'
  +'<tr><td><b>Expected Cash in Drawer (Net Cash Sales + Float IN - Float OUT)</b></td><td style="text-align:right"><b>'+repMoney(expectedCash)+'</b></td></tr>'
  +'</table>'+repPrintBtn();
}

// ===== 2. DAILY SALES REPORT BY - LIKE YOUR SAMPLE =====
// Columns: Category | Quantity | Net Sales | Total Tax | Gross Amount (+ Margin if ticked)
// Filters: Category = All OR one, Location = All OR one, Show Items, Show Margins
function filterSalesReport(){
  let from=repVal('repFrom'), to=repVal('repTo');
  let by=repVal('repBy')||'Category', cat=repVal('repCat'), item=repVal('repItem'), store=repVal('repStore'), dept=repVal('repDept');
  let showItems=document.getElementById('repShowItems')?.checked;
  let showMargins=document.getElementById('repShowMargins')?.checked;
  let sales=(DB.sales||[]).filter(s=>repInRange(s,from,to)&&repStoreOk(s.store,store));
  let groups={};
  sales.forEach(s=>{
    (s.items||[]).forEach(it=>{
      let cur=DB.items.find(x=>x.name==it.name)||{};
      let c=it.cat||cur.cat||'-', d=it.dept||cur.dept||'-';
      if(cat&&cat!='All Categories'&&c!=cat) return;
      if(dept&&dept!='All Departments'&&d!=dept) return;
      if(item&&item!='All Items'&&it.name!=item) return;
      let key = by=='Category'?c : by=='Item'?it.name : by=='Location'?s.store : by=='Department'?d : c;
      if(!groups[key]) groups[key]={qty:0,net:0,tax:0,gross:0,margin:0,items:{}};
      let gross=(+it.sell||0)*(+it.qty||0);
      let sp=splitInclusivePrice(gross, it.taxId||cur.taxId||'vat16');
      let cost=(+it.buy||cur.buy||0)*(+it.qty||0);
      groups[key].qty+=(+it.qty||0);
      groups[key].net+=sp.ex; groups[key].tax+=sp.vat; groups[key].gross+=gross;
      groups[key].margin+=(gross-cost);
      if(!groups[key].items[it.name]) groups[key].items[it.name]={qty:0,net:0,tax:0,gross:0,margin:0};
      let gi=groups[key].items[it.name];
      gi.qty+=(+it.qty||0); gi.net+=sp.ex; gi.tax+=sp.vat; gi.gross+=gross; gi.margin+=(gross-cost);
    });
  });
  // NEW: Subtract Returns - same grouping, using item's current cat/dept and original sale store for Location grouping
  repReturnsList(from,to,store).forEach(r=>{
    let origSale=repFindSaleByReceipt(r.receipt);
    let rStore=r.store||(origSale?origSale.store:'');
    (r.lines||[]).forEach(l=>{
      let cur=DB.items.find(x=>x.name==l.name)||{};
      let c=cur.cat||'-', d=cur.dept||'-';
      if(cat&&cat!='All Categories'&&c!=cat) return;
      if(dept&&dept!='All Departments'&&d!=dept) return;
      if(item&&item!='All Items'&&l.name!=item) return;
      let key = by=='Category'?c : by=='Item'?l.name : by=='Location'?rStore : by=='Department'?d : c;
      if(!groups[key]) groups[key]={qty:0,net:0,tax:0,gross:0,margin:0,items:{}};
      let gross=(+l.price||0)*(+l.qty||0);
      let sp=splitInclusivePrice(gross, cur.taxId||'vat16');
      let cost=(+cur.buy||0)*(+l.qty||0);
      groups[key].qty-=(+l.qty||0);
      groups[key].net-=sp.ex; groups[key].tax-=sp.vat; groups[key].gross-=gross;
      groups[key].margin-=(gross-cost);
      if(!groups[key].items[l.name]) groups[key].items[l.name]={qty:0,net:0,tax:0,gross:0,margin:0};
      let gi=groups[key].items[l.name];
      gi.qty-=(+l.qty||0); gi.net-=sp.ex; gi.tax-=sp.vat; gi.gross-=gross; gi.margin-=(gross-cost);
    });
  });
  let fmt=n=> (n||0).toFixed(2);
  let tot={qty:0,net:0,tax:0,gross:0,margin:0};
  let rows='';
  Object.keys(groups).sort().forEach(k=>{
    let g=groups[k]; tot.qty+=g.qty; tot.net+=g.net; tot.tax+=g.tax; tot.gross+=g.gross; tot.margin+=g.margin;
    rows+='<tr><td><b>'+k+'</b></td><td style="text-align:right"><b>'+g.qty+'</b></td><td style="text-align:right">'+fmt(g.net)+'</td><td style="text-align:right">'+fmt(g.tax)+'</td><td style="text-align:right"><b>'+fmt(g.gross)+'</b></td>'+(showMargins?'<td style="text-align:right">'+fmt(g.margin)+'</td>':'')+'</tr>';
    if(showItems){
      Object.keys(g.items).sort().forEach(iname=>{
        let gi=g.items[iname];
        rows+='<tr style="background:#f8fafc"><td style="padding-left:22px">↳ '+iname+'</td><td style="text-align:right">'+gi.qty+'</td><td style="text-align:right">'+fmt(gi.net)+'</td><td style="text-align:right">'+fmt(gi.tax)+'</td><td style="text-align:right">'+fmt(gi.gross)+'</td>'+(showMargins?'<td style="text-align:right">'+fmt(gi.margin)+'</td>':'')+'</tr>';
      });
    }
  });
  let el=document.getElementById('salesReportResult'); if(!el) return;
  el.innerHTML=repHeader('Sales by '+by+' (Net after Returns)',from,to,store)
  +'<table><tr><th>'+by+'</th><th style="text-align:right">Quantity</th><th style="text-align:right">Net Sales</th><th style="text-align:right">Total Tax</th><th style="text-align:right">Gross Amount</th>'+(showMargins?'<th style="text-align:right">Margin</th>':'')+'</tr>'
  +(rows||'<tr><td colspan="6">No sales in this range / filter.</td></tr>')
  +'<tr><td><b>Grand Total (Net):</b></td><td style="text-align:right"><b>'+tot.qty+'</b></td><td style="text-align:right"><b>'+fmt(tot.net)+'</b></td><td style="text-align:right"><b>'+fmt(tot.tax)+'</b></td><td style="text-align:right"><b>'+fmt(tot.gross)+'</b></td>'+(showMargins?'<td style="text-align:right"><b>'+fmt(tot.margin)+'</b></td>':'')+'</tr></table>'+repPrintBtn();
}

// ===== 3. SALES BY SALES REP =====
function filterBySalesRep(){
  let rep=repVal('repBySalesRep'), from=repVal('repSalesFrom'), to=repVal('repSalesTo');
  let sales=(DB.sales||[]).filter(s=>repInRange(s,from,to));
  if(rep&&rep!='All Sales Reps') sales=sales.filter(s=> (s.salesRep||'')==rep || (s.salesRep||'').includes(rep));
  let groups={};
  sales.forEach(s=>{ let k=s.salesRep||'None'; if(!groups[k]) groups[k]={n:0,gross:0,ret:0,net:0}; groups[k].n++; groups[k].gross+=(+s.total||0); groups[k].net+=(+s.total||0); });
  // NEW: Subtract Returns from the Rep of the original sale
  repReturnsList(from,to,'All Stores (Whole Business)').forEach(r=>{
    let sale=repFindSaleByReceipt(r.receipt);
    let k=(sale&&sale.salesRep)||'None';
    if(rep&&rep!='All Sales Reps' && k!==rep && !String(k).includes(rep)) return;
    if(!groups[k]) groups[k]={n:0,gross:0,ret:0,net:0};
    groups[k].ret+=(+r.amount||0); groups[k].net-=(+r.amount||0);
  });
  let rows=Object.keys(groups).sort().map(k=>'<tr><td>'+k+'</td><td style="text-align:right">'+groups[k].n+'</td><td style="text-align:right">'+repMoney(groups[k].gross)+'</td><td style="text-align:right;color:#b91c1c">-'+repMoney(groups[k].ret)+'</td><td style="text-align:right"><b>'+repMoney(groups[k].net)+'</b></td></tr>').join('');
  let el=document.getElementById('salesRepResult'); if(!el) return;
  el.innerHTML=repHeader('SALES BY SALES REP (Net after Returns)',from,to,'All Stores')
  +'<table><tr><th>Sales Rep</th><th style="text-align:right">No. of Sales</th><th style="text-align:right">Gross Sales</th><th style="text-align:right">Returns</th><th style="text-align:right">Net Sales</th></tr>'
  +(rows||'<tr><td colspan="5">No sales in this range.</td></tr>')+'</table>'+repPrintBtn();
}

// ===== 4. ADVANCED REPORTS =====
function renderAdvancedReports(){
  let from=repVal('advFrom'), to=repVal('advTo');
  let sales=(DB.sales||[]).filter(s=>repInRange(s,from,to));
  let total=sales.reduce((a,s)=>a+(+s.total||0),0);
  let retTotal=repReturnsTotal(from,to,'All Stores (Whole Business)');
  let netTotal=total-retTotal;
  let byPay={}; sales.forEach(s=>{ byPay[s.pay]=(byPay[s.pay]||0)+(+s.total||0); });
  let retByPay=repReturnsByPay(from,to,'All Stores (Whole Business)');
  let netByPay={}; Object.keys(byPay).forEach(k=>{ netByPay[k]=byPay[k]-(retByPay[k]||0); });
  Object.keys(retByPay).forEach(k=>{ if(!(k in netByPay)) netByPay[k]=-(retByPay[k]||0); });
  let byStore={}; sales.forEach(s=>{ byStore[s.store]=(byStore[s.store]||0)+(+s.total||0); });
  let byItem={}; sales.forEach(s=>{(s.items||[]).forEach(it=>{ if(!byItem[it.name]) byItem[it.name]={qty:0,total:0}; byItem[it.name].qty+=(+it.qty||0); byItem[it.name].total+=(+it.sell||0)*(+it.qty||0); }); });
  // NEW: Subtract returned qty from Top Items
  repReturnsList(from,to,'All Stores (Whole Business)').forEach(r=>{(r.lines||[]).forEach(l=>{ if(!byItem[l.name]) byItem[l.name]={qty:0,total:0}; byItem[l.name].qty-=(+l.qty||0); byItem[l.name].total-=(+l.price||0)*(+l.qty||0); }); });
  let top=Object.keys(byItem).sort((a,b)=>byItem[b].total-byItem[a].total).slice(0,20);
  let el=document.getElementById('advancedReports'); if(!el) return;
  el.innerHTML=repHeader('ADVANCED REPORTS (Net after Returns)',from,to,'All Stores')
  +'<p><b>Gross Sales:</b> '+repMoney(total)+' | <b>Less Returns:</b> <span style="color:#b91c1c">-'+repMoney(retTotal)+'</span> | <b>Net Sales:</b> '+repMoney(netTotal)+' | <b>Receipts:</b> '+sales.length+'</p>'
  +'<h4>By Payment (Net)</h4><table>'+Object.keys(netByPay).map(k=>'<tr><td>'+k+'</td><td style="text-align:right">'+repMoney(netByPay[k])+'</td></tr>').join('')+'</table>'
  +'<h4>By Store (Gross - Returns are in Net total, store split is Gross)</h4><table>'+Object.keys(byStore).map(k=>'<tr><td>'+k+'</td><td style="text-align:right">'+repMoney(byStore[k])+'</td></tr>').join('')+'</table>'
  +'<h4>Top 20 Items (Net after Returns)</h4><table><tr><th>Item</th><th style="text-align:right">Qty</th><th style="text-align:right">Total</th></tr>'+top.map(k=>'<tr><td>'+k+'</td><td style="text-align:right">'+byItem[k].qty+'</td><td style="text-align:right">'+repMoney(byItem[k].total)+'</td></tr>').join('')+'</table>'+repPrintBtn();
}

// ===== 5. ITEMS TO BE RE-ORDERED =====
function renderReorderReport(){
  let store=repVal('reorderStore');
  let rows=[];
  (DB.items||[]).forEach(it=>{
    let stock = (store&&store!='All Stores (Whole Business)') ? (+(it.stock||{})[store]||0) : Object.values(it.stock||{}).reduce((a,b)=>a+(+b||0),0);
    let min=+(it.min||0);
    if(stock<=min) rows.push('<tr><td>'+it.name+'</td><td>'+(it.cat||'')+'</td><td>'+(it.dept||'')+'</td><td style="text-align:right">'+stock+'</td><td style="text-align:right">'+min+'</td><td style="text-align:right">'+(min-stock)+'</td></tr>');
  });
  let el=document.getElementById('reorderResult'); if(!el) return;
  el.innerHTML=repHeader('ITEMS TO BE RE-ORDERED (Stock <= Reorder Level)', '', '', store)
  +'<table><tr><th>Item</th><th>Category</th><th>Department</th><th style="text-align:right">Stock</th><th style="text-align:right">Reorder Level</th><th style="text-align:right">Need To Order</th></tr>'
  +(rows.join('')||'<tr><td colspan="6">✅ All items are above reorder level.</td></tr>')+'</table>'+repPrintBtn();
}

// ===== 6. ITEM QUANTITIES =====
function renderItemQuantities(){
  let f=repVal('qtyFilter')||'with', store=repVal('qtyStore');
  let rows=[];
  (DB.items||[]).forEach(it=>{
    let stock = (store&&store!='All Stores (Whole Business)') ? (+(it.stock||{})[store]||0) : Object.values(it.stock||{}).reduce((a,b)=>a+(+b||0),0);
    if(f=='with'&&stock<=0) return;
    if(f=='zero'&&stock!==0) return;
    if(f=='negative'&&stock>=0) return;
    let color = stock<0?'style="background:#fee2e2"': stock==0?'style="background:#fef3c7"':'';
    rows.push('<tr '+color+'><td>'+it.name+'</td><td>'+(it.cat||'')+'</td><td>'+(it.dept||'')+'</td><td style="text-align:right">'+stock+'</td><td style="text-align:right">'+repMoney(it.sell)+'</td><td style="text-align:right">'+repMoney(stock*(+it.sell||0))+'</td></tr>');
  });
  let el=document.getElementById('qtyResult'); if(!el) return;
  el.innerHTML=repHeader('ITEM QUANTITIES - '+f.toUpperCase(), '', '', store)
  +'<table><tr><th>Item</th><th>Category</th><th>Department</th><th style="text-align:right">Qty</th><th style="text-align:right">Selling Price</th><th style="text-align:right">Stock Value</th></tr>'
  +(rows.join('')||'<tr><td colspan="6">No items match this filter.</td></tr>')+'</table>'+repPrintBtn();
}

// ===== 7. AUDIT TRAIL - used by Audit tab button =====
function renderOthers(){
  let from=repVal('audFrom'), to=repVal('audTo');
  let list=(DB.audit||[]).filter(a=>{
    let d=(a.date||'').slice(0,10);
    // audit date is like "11/23/2026, ..." - try to parse, if can't parse show all
    let iso=''; let m=d.match(/(\d+)\/(\d+)\/(\d+)/); if(m){ iso=m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0'); }
    if(from&&iso&&iso<from) return false;
    if(to&&iso&&iso>to) return false;
    return true;
  });
  let el=document.getElementById('auditList'); if(!el) return;
  el.innerHTML='<table><tr><th>Date</th><th>User</th><th>Role</th><th>Action</th><th>Details</th><th>Store</th></tr>'
  +list.slice(0,200).map(a=>{
    let c = /SALE/i.test(a.action)?'style="background:#dcfce7"': /DELETE|LOCK|PENALTY/i.test(a.action)?'style="background:#fee2e2"': /LOGIN|LOGOUT/i.test(a.action)?'style="background:#eff6ff"':'';
    return '<tr '+c+'><td>'+a.date+'</td><td>'+(a.user||'')+'</td><td>'+(a.role||'')+'</td><td><b>'+a.action+'</b></td><td>'+(a.details||'')+'</td><td>'+(a.store||'')+'</td></tr>';
  }).join('')+'</table>';
}

// Fill Daily dropdowns
document.addEventListener('DOMContentLoaded',()=>{
  setTimeout(()=>{
    if(typeof syncDropdown=='function'){
      syncDropdown(document.getElementById('repCat'), DB.categories||[], null, 'All Categories');
      syncDropdown(document.getElementById('repItem'), (DB.items||[]).map(i=>i.name), null, 'All Items');
      syncDropdown(document.getElementById('repDept'), DB.departments||[], null, 'All Departments');
    }
  },300);
});