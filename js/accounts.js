// ===== SEVICAM POS - ACCOUNTS & PAYROLLS - js/accounts.js v4 - SINGLE COPY, DATE RANGE ON ALL TABS =====
var accTab = 'ledger';
var accOtherTab = 'stock';
var accEditOtherId = null;
var accEditExpId = null;
var accDates = {};
var accEditEmpId = null;

function accToday(){ return new Date().toISOString().slice(0,10); }
function accGetRange(key){ if(!accDates[key]) accDates[key] = {from: accToday(), to: accToday()}; return accDates[key]; }
function accSetRange(key, fromId, toId){
  let f=document.getElementById(fromId)?.value, t=document.getElementById(toId)?.value;
  if(f) accDates[key].from=f; if(t) accDates[key].to=t;
  accRenderPanel();
}
function accDateInputs(key, fromId, toId, label){
  let r=accGetRange(key);
  return `<div class="rep-filter">${label||'Date Range'} From <input type="date" id="${fromId}" value="${r.from}" onchange="accSetRange('${key}','${fromId}','${toId}')"> To <input type="date" id="${toId}" value="${r.to}" onchange="accSetRange('${key}','${fromId}','${toId}')"> <button onclick="accRenderPanel()">🔄 Filter</button></div>`;
}
function accParseDate(s){ if(!s) return null; let d=new Date(s); if(isNaN(d)){ let m=String(s).match(/(\d{4}-\d{2}-\d{2})/); if(m) d=new Date(m[1]); } return isNaN(d)?null:d; }
function accInRange(s, from, to){ if(!from && !to) return true; let d=accParseDate(s); if(!d) return true; let ds=d.toISOString().slice(0,10); if(from && ds<from) return false; if(to && ds>to) return false; return true; }
function accNum(v){ let n=parseFloat(v); return isNaN(n)?0:n; }
function accMoney(n){ return 'KES ' + Math.round(accNum(n)).toLocaleString(); }
function accSaleDate(s){ return s.date || s.saleDate || s.createdAt || s.time || ''; }
function accSaleTotal(s){ return accNum(s.total ?? s.amount ?? s.grandTotal ?? 0); }
function accSalePay(s){ return (s.payMode || s.payment || s.method || s.pay || 'Cash'); }
function accDaysAgo(dateStr){ let d=accParseDate(dateStr); if(!d) return 0; return Math.floor((new Date()-d)/86400000); }
function accAgingBucket(days){ if(days<=30) return '0-30 Days'; if(days<=60) return '31-60 Days'; if(days<=90) return '61-90 Days'; return 'Over 90 Days'; }

// ---------- MAIN ----------
function renderAccounts(){
  let page=document.getElementById('page-accounts'); if(!page) return;
  if(!DB.otherIncome) DB.otherIncome=[]; if(!DB.otherStock) DB.otherStock=[]; if(!DB.payroll) DB.payroll=[]; if(!DB.employees) DB.employees=[]; if(!DB.expenses) DB.expenses=[];
  page.innerHTML=`
  <div class="card"><h3>💰 Accounts & Payrolls</h3>
    <div class="by-tabs" id="accTabsBar">
      <button onclick="showAccTab('ledger')" data-acc="ledger" class="${accTab=='ledger'?'active':''}">📒 General Ledger</button>
      <button onclick="showAccTab('receivables')" data-acc="receivables" class="${accTab=='receivables'?'active':''}">👥 Receivables</button>
      <button onclick="showAccTab('payables')" data-acc="payables" class="${accTab=='payables'?'active':''}">🚚 Payables</button>
      <button onclick="showAccTab('expenses')" data-acc="expenses" class="${accTab=='expenses'?'active':''}">💸 Expenses</button>
      <button onclick="showAccTab('income')" data-acc="income" class="${accTab=='income'?'active':''}">💰 Income</button>
      <button onclick="showAccTab('other')" data-acc="other" class="${accTab=='other'?'active':''}">🎁 Other Income</button>
      <button onclick="showAccTab('assets')" data-acc="assets" class="${accTab=='assets'?'active':''}">🏦 Assets & Liabilities</button>
      <button onclick="showAccTab('reports')" data-acc="reports" class="${accTab=='reports'?'active':''}">📑 Financial Reports</button>
      <button onclick="showAccTab('payroll')" data-acc="payroll" class="${accTab=='payroll'?'active':''}">👨‍💼 Payroll</button>
    </div>
    <div id="accPanel" style="margin-top:12px"></div>
  </div>`;
  accRenderPanel();
}
function showAccTab(tab){ accTab=tab; document.querySelectorAll('#accTabsBar button').forEach(b=>b.classList.toggle('active',b.dataset.acc===tab)); accRenderPanel(); }
function accRenderPanel(){
  let el=document.getElementById('accPanel'); if(!el) return;
  if(accTab=='ledger') el.innerHTML=accLedgerHTML();
  else if(accTab=='receivables') el.innerHTML=accReceivablesHTML();
  else if(accTab=='payables') el.innerHTML=accPayablesHTML();
  else if(accTab=='expenses') el.innerHTML=accExpensesHTML();
  else if(accTab=='income') el.innerHTML=accIncomeHTML();
  else if(accTab=='other') el.innerHTML=accOtherHTML();
  else if(accTab=='assets') el.innerHTML=accAssetsHTML();
  else if(accTab=='reports') el.innerHTML=accFinReportsHTML();
  else if(accTab=='payroll') el.innerHTML=accPayrollHTML();
}

// ---------- 1. GENERAL LEDGER ----------
function accLedgerHTML(){ let r=accGetRange('ledger'); return `<h4>📒 General Ledger — All Transactions Summary</h4>${accDateInputs('ledger','accLedFrom','accLedTo','Date Range')}<div>${accLedgerResultHTML(r.from,r.to)}</div><button onclick="window.print()">🖨️ Print</button>`; }
function accLedgerResultHTML(from,to){
  let sales=(DB.sales||[]).filter(s=>accInRange(accSaleDate(s),from,to));
  let byPay={Cash:0,'M-Pesa':0,Card:0,Credit:0,'Bank Transfer':0,Other:0}; let totalSales=0;
  sales.forEach(s=>{ let amt=accSaleTotal(s); totalSales+=amt; let p=accSalePay(s).toLowerCase(); if(p.includes('mpesa')) byPay['M-Pesa']+=amt; else if(p.includes('card')) byPay.Card+=amt; else if(p.includes('credit')) byPay.Credit+=amt; else if(p.includes('bank')) byPay['Bank Transfer']+=amt; else if(p.includes('cash')) byPay.Cash+=amt; else byPay.Other+=amt; });
  let expenses=(DB.expenses||[]).filter(e=>accInRange(e.date||e.expDate,from,to)).reduce((a,e)=>a+accNum(e.amount??e.amt),0);
  let custPay=(DB.customerPayments||[]).filter(p=>accInRange(p.date,from,to)).reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let supPay=(DB.supplierPayments||[]).filter(p=>accInRange(p.date,from,to)).reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let payrollPaid=(DB.payroll||[]).filter(p=>accInRange(p.date||p.month,from,to)&&(p.type=='Salary'||p.type=='salary')).reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let advances=(DB.payroll||[]).filter(p=>accInRange(p.date||p.month,from,to)&&(p.type=='Advance'||p.type=='advance')).reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let penalties=(DB.payroll||[]).filter(p=>accInRange(p.date||p.month,from,to)&&(p.type=='Penalty'||p.type=='Deduction'||p.type=='deduction')).reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let otherMoney=(DB.otherIncome||[]).filter(o=>accInRange(o.date,from,to)&&o.kind!=='stock').reduce((a,o)=>a+accNum(o.amount),0);
  let otherStock=(DB.otherStock||[]).filter(o=>accInRange(o.date,from,to)).reduce((a,o)=>a+accNum(o.qty)*accNum(o.cost),0);
  let totalIn=totalSales+custPay+otherMoney+otherStock+penalties; let totalOut=expenses+supPay+payrollPaid+advances; let net=totalIn-totalOut;
  function row(l,v,bold){ return `<tr><td style="padding:8px">${l}</td><td style="padding:8px;text-align:right;font-weight:${bold?'900':'400'}">${accMoney(v)}</td></tr>`; }
  return `<p style="font-size:13px">Period: <b>${from}</b> to <b>${to}</b> | Sales Records: <b>${sales.length}</b></p>
  <div style="display:flex;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:260px;border:2px solid #000;border-radius:10px;padding:10px"><h4 style="margin:0">💰 IN — Money Coming In</h4><table style="width:100%">${row('Total Sales',totalSales,true)}${row('— Cash Sales',byPay.Cash)}${row('— M-Pesa Sales',byPay['M-Pesa'])}${row('— Card Sales',byPay.Card)}${row('— Credit Sales',byPay.Credit)}${row('— Bank Transfer Sales',byPay['Bank Transfer'])}${row('— Other Sales',byPay.Other)}${row('Customer Payments Received',custPay)}${row('Other Income — Money',otherMoney)}${row('Other Income — Stock Received (value)',otherStock)}${row('Penalties / Deductions Recovered',penalties)}${row('TOTAL IN',totalIn,true)}</table></div>
  <div style="flex:1;min-width:260px;border:2px solid #000;border-radius:10px;padding:10px"><h4 style="margin:0">💸 OUT — Money Going Out</h4><table style="width:100%">${row('Expenses',expenses,true)}${row('Supplier Payments Paid',supPay)}${row('Salaries Paid',payrollPaid)}${row('Staff Advances Given',advances)}${row('TOTAL OUT',totalOut,true)}</table>
  <div style="background:#facc15;padding:12px;border-radius:10px;margin-top:10px;text-align:center;font-weight:900;font-size:18px">NET FOR PERIOD: ${accMoney(net)}</div></div></div>`;
}

// ---------- 2. RECEIVABLES ----------
function accReceivablesHTML(){
  let r=accGetRange('rec');
  let rows=(DB.customers||[]).map(c=>{ let owed=accNum(c.owed ?? (accNum(c.totalBought)-accNum(c.totalPaid))); return {name:c.name||'', phone:c.phone||c.tel||'', bought:accNum(c.totalBought), paid:accNum(c.totalPaid), owed, lastDate:c.lastSaleDate||c.lastDate||''}; }).filter(x=>x.owed!==0 && (!x.lastDate || accInRange(x.lastDate, null, r.to)));
  rows.sort((a,b)=>b.owed-a.owed);
  let subBought=rows.reduce((a,x)=>a+x.bought,0), subPaid=rows.reduce((a,x)=>a+x.paid,0), subOwed=rows.reduce((a,x)=>a+x.owed,0);
  return `<h4>👥 Accounts Receivables — Who Owes Us</h4>${accDateInputs('rec','accRecFrom','accRecTo','Show Balances As At')}<p style="font-size:12px;color:#666">Showing balances as at <b>${r.to}</b>.</p>
  <div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Customer</th><th style="padding:8px;text-align:left">Phone</th><th style="padding:8px;text-align:right">Total Bought</th><th style="padding:8px;text-align:right">Total Paid</th><th style="padding:8px;text-align:right">Balance Owed</th></tr></thead><tbody>
  ${rows.length?rows.map(x=>`<tr><td style="padding:8px">${x.name}</td><td style="padding:8px">${x.phone}</td><td style="padding:8px;text-align:right">${accMoney(x.bought)}</td><td style="padding:8px;text-align:right">${accMoney(x.paid)}</td><td style="padding:8px;text-align:right;font-weight:900">${accMoney(x.owed)}</td></tr>`).join(''):`<tr><td colspan="5" style="padding:12px;text-align:center">No receivables in this period.</td></tr>`}
  <tr style="background:#facc15;font-weight:900"><td style="padding:8px">SUBTOTAL</td><td></td><td style="padding:8px;text-align:right">${accMoney(subBought)}</td><td style="padding:8px;text-align:right">${accMoney(subPaid)}</td><td style="padding:8px;text-align:right">${accMoney(subOwed)}</td></tr></tbody></table></div>`;
}

// ---------- 3. PAYABLES ----------
function accPayablesHTML(){
  let r=accGetRange('pay');
  let rows=(DB.suppliers||[]).map(s=>{ let owed=accNum(s.owed ?? s.balance ?? s.balanceOwed ?? (accNum(s.totalInvoiced)-accNum(s.totalPaid))); return {name:s.name||'', phone:s.phone||s.tel||'', invoiced:accNum(s.totalInvoiced), paid:accNum(s.totalPaid), owed, lastDate:s.lastInvoiceDate||s.lastDate||''}; });
  if(rows.length && rows.every(x=>x.owed===0 && x.invoiced===0)){
    let bySup={}; (DB.supplierInvoices||[]).forEach(inv=>{ let n=inv.supplier||inv.supName||'Supplier'; bySup[n]=bySup[n]||{name:n,phone:'',invoiced:0,paid:0,owed:0,lastDate:inv.date||''}; bySup[n].invoiced+=accNum(inv.total??inv.amount); }); (DB.supplierPayments||[]).forEach(p=>{ let n=p.supplier||p.supName||'Supplier'; bySup[n]=bySup[n]||{name:n,phone:'',invoiced:0,paid:0,owed:0,lastDate:p.date||''}; bySup[n].paid+=accNum(p.amount??p.amt); }); rows=Object.values(bySup).map(x=>({...x, owed:x.invoiced-x.paid}));
  }
  rows=rows.filter(x=>(x.owed!==0||x.invoiced!==0) && (!x.lastDate || accInRange(x.lastDate,null,r.to)));
  let subInv=rows.reduce((a,x)=>a+x.invoiced,0), subPaid=rows.reduce((a,x)=>a+x.paid,0), subOwed=rows.reduce((a,x)=>a+x.owed,0);
  return `<h4>🚚 Accounts Payables — Who We Owe</h4>${accDateInputs('pay','accPayFrom','accPayTo','Show Balances As At')}<p style="font-size:12px;color:#666">Showing balances as at <b>${r.to}</b>.</p>
  <div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Supplier / Payee</th><th style="padding:8px;text-align:left">Phone</th><th style="padding:8px;text-align:right">Total Invoiced</th><th style="padding:8px;text-align:right">Total Paid</th><th style="padding:8px;text-align:right">Balance Owed</th></tr></thead><tbody>
  ${rows.length?rows.map(x=>`<tr><td style="padding:8px">${x.name}</td><td style="padding:8px">${x.phone}</td><td style="padding:8px;text-align:right">${accMoney(x.invoiced)}</td><td style="padding:8px;text-align:right">${accMoney(x.paid)}</td><td style="padding:8px;text-align:right;font-weight:900">${accMoney(x.owed)}</td></tr>`).join(''):`<tr><td colspan="5" style="padding:12px;text-align:center">No payables in this period.</td></tr>`}
  <tr style="background:#facc15;font-weight:900"><td style="padding:8px">SUBTOTAL</td><td></td><td style="padding:8px;text-align:right">${accMoney(subInv)}</td><td style="padding:8px;text-align:right">${accMoney(subPaid)}</td><td style="padding:8px;text-align:right">${accMoney(subOwed)}</td></tr></tbody></table></div>`;
}

// ---------- 4. EXPENSES ----------
function accExpensesHTML(){
  return `<h4>💸 Expenses</h4>${accDateInputs('exp','accExpFrom','accExpTo','Date Range')}
  <div style="border:2px solid #000;border-radius:10px;padding:10px;margin:10px 0"><h4 style="margin:0">${accEditExpId?'✏️ Edit Expense':'➕ Add Expense'}</h4>
  <div class="flex"><input id="accExpTitle" placeholder="Expense e.g. Rent *"><input id="accExpAmt" type="number" placeholder="Amount *"><input type="date" id="accExpDate" value="${accToday()}"><select id="accExpStore"></select></div>
  <input id="accExpDesc" placeholder="Explanation — what was this expense for? *" style="width:100%;margin-top:8px">
  <div style="display:flex;gap:8px;margin-top:8px"><button class="green" onclick="accSaveExpense()">${accEditExpId?'💾 Update Expense':'💾 Save Expense'}</button>${accEditExpId?`<button onclick="accCancelEditExp()">Cancel Edit</button>`:''}</div></div>
  <div>${accExpensesListHTML(accGetRange('exp').from, accGetRange('exp').to)}</div>`;
}
function accExpensesListHTML(from,to){
  let list=(DB.expenses||[]).filter(e=>accInRange(e.date||e.expDate,from,to)); let total=list.reduce((a,e)=>a+accNum(e.amount??e.amt),0);
  setTimeout(()=>{ let s=document.getElementById('accExpStore'); if(s) syncDropdown(s, DB.stores||[], null, null); if(accEditExpId){ let e=(DB.expenses||[]).find(x=>String(x.id)===String(accEditExpId)); if(e){ document.getElementById('accExpTitle').value=e.title||e.name||''; document.getElementById('accExpAmt').value=e.amount??e.amt; document.getElementById('accExpDate').value=(e.date||'').slice(0,10); document.getElementById('accExpDesc').value=e.desc||e.description||e.explanation||''; } } },0);
  return `<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Date</th><th style="padding:8px;text-align:left">Expense</th><th style="padding:8px;text-align:left">Explanation</th><th style="padding:8px;text-align:left">Store</th><th style="padding:8px;text-align:right">Amount</th><th style="padding:8px"></th></tr></thead><tbody>
  ${list.length?list.map(e=>`<tr><td style="padding:8px">${(e.date||e.expDate||'').slice(0,10)}</td><td style="padding:8px;font-weight:700">${e.title||e.name||''}</td><td style="padding:8px">${e.desc||e.description||e.explanation||''}</td><td style="padding:8px">${e.store||''}</td><td style="padding:8px;text-align:right">${accMoney(e.amount??e.amt)}</td><td style="padding:8px"><button onclick="accEditExpense('${e.id}')">✏️</button> <button onclick="accDeleteExpense('${e.id}')">🗑️</button></td></tr>`).join(''):`<tr><td colspan="6" style="padding:12px;text-align:center">No expenses in this period.</td></tr>`}
  <tr style="background:#facc15;font-weight:900"><td colspan="4" style="padding:8px">TOTAL EXPENSES (${from} to ${to})</td><td style="padding:8px;text-align:right">${accMoney(total)}</td><td></td></tr></tbody></table></div>`;
}
function accSaveExpense(){
  let title=document.getElementById('accExpTitle').value.trim(), amt=accNum(document.getElementById('accExpAmt').value), date=document.getElementById('accExpDate').value||accToday(), store=document.getElementById('accExpStore')?.value||'', desc=document.getElementById('accExpDesc').value.trim();
  if(!title||!amt) return alert('Enter expense title + amount'); if(!desc) return alert('Enter explanation');
  if(accEditExpId){ let e=(DB.expenses||[]).find(x=>String(x.id)===String(accEditExpId)); if(e){ e.title=title; e.amount=amt; e.date=date; e.store=store; e.desc=desc; } accEditExpId=null; }
  else { if(!DB.expenses) DB.expenses=[]; DB.expenses.unshift({id:Date.now().toString(), title, amount:amt, date, store, desc}); }
  save(); accTab='expenses'; renderAccounts();
}
function accEditExpense(id){ accEditExpId=id; accTab='expenses'; renderAccounts(); }
function accCancelEditExp(){ accEditExpId=null; renderAccounts(); }
function accDeleteExpense(id){ if(!confirm('Delete this expense?'))return; DB.expenses=(DB.expenses||[]).filter(e=>String(e.id)!==String(id)); save(); renderAccounts(); }

// ---------- 5. INCOME ----------
function accIncomeHTML(){ let r=accGetRange('inc'); return `<h4>💰 Income — Revenues + Other Income</h4>${accDateInputs('inc','accIncFrom','accIncTo','Date Range')}<div>${accIncomeResultHTML(r.from,r.to)}</div>`; }
function accIncomeResultHTML(from,to){
  let sales=(DB.sales||[]).filter(s=>accInRange(accSaleDate(s),from,to)); let rev=sales.reduce((a,s)=>a+accSaleTotal(s),0);
  let byPay={Cash:0,'M-Pesa':0,Card:0,Credit:0,'Bank Transfer':0}; sales.forEach(s=>{ let p=accSalePay(s).toLowerCase(); if(p.includes('mpesa')) byPay['M-Pesa']+=accSaleTotal(s); else if(p.includes('card')) byPay.Card+=accSaleTotal(s); else if(p.includes('credit')) byPay.Credit+=accSaleTotal(s); else if(p.includes('bank')) byPay['Bank Transfer']+=accSaleTotal(s); else byPay.Cash+=accSaleTotal(s); });
  let otherMoney=(DB.otherIncome||[]).filter(o=>accInRange(o.date,from,to)&&o.kind!=='stock').reduce((a,o)=>a+accNum(o.amount),0);
  let otherStock=(DB.otherStock||[]).filter(o=>accInRange(o.date,from,to)).reduce((a,o)=>a+accNum(o.qty)*accNum(o.cost),0);
  let otherTotal=otherMoney+otherStock, total=rev+otherTotal;
  return `<div style="display:flex;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:260px;border:2px solid #000;border-radius:10px;padding:10px"><h4 style="margin:0">🛒 Revenue — Sales (${from} to ${to})</h4><table style="width:100%"><tr><td style="padding:8px">Cash</td><td style="padding:8px;text-align:right">${accMoney(byPay.Cash)}</td></tr><tr><td style="padding:8px">M-Pesa</td><td style="padding:8px;text-align:right">${accMoney(byPay['M-Pesa'])}</td></tr><tr><td style="padding:8px">Card</td><td style="padding:8px;text-align:right">${accMoney(byPay.Card)}</td></tr><tr><td style="padding:8px">Credit Sales</td><td style="padding:8px;text-align:right">${accMoney(byPay.Credit)}</td></tr><tr><td style="padding:8px">Bank Transfer</td><td style="padding:8px;text-align:right">${accMoney(byPay['Bank Transfer'])}</td></tr><tr style="font-weight:900"><td style="padding:8px">TOTAL REVENUE</td><td style="padding:8px;text-align:right">${accMoney(rev)}</td></tr></table></div>
  <div style="flex:1;min-width:260px;border:2px solid #000;border-radius:10px;padding:10px"><h4 style="margin:0">🎁 Other Income</h4><table style="width:100%"><tr><td style="padding:8px">Money / Other</td><td style="padding:8px;text-align:right">${accMoney(otherMoney)}</td></tr><tr><td style="padding:8px">Stock Received (value)</td><td style="padding:8px;text-align:right">${accMoney(otherStock)}</td></tr><tr style="font-weight:900"><td style="padding:8px">TOTAL OTHER INCOME</td><td style="padding:8px;text-align:right">${accMoney(otherTotal)}</td></tr></table></div></div>
  <div style="background:#facc15;padding:12px;border-radius:10px;margin-top:10px;text-align:center;font-weight:900;font-size:18px">TOTAL INCOME (${from} to ${to}): ${accMoney(total)}</div>`;
}

// ---------- 6. OTHER INCOME ----------
function accOtherHTML(){
  let r=accGetRange('other');
  return `<h4>🎁 Other Income</h4>${accDateInputs('other','accOtherFrom','accOtherTo','Date Range')}
  <div class="by-tabs"><button onclick="accOtherSub('stock')" class="${accOtherTab=='stock'?'active':''}">📦 Receive Stock (Not Purchased)</button><button onclick="accOtherSub('money')" class="${accOtherTab=='money'?'active':''}">💰 Receive Money / Other</button><button onclick="accOtherSub('list')" class="${accOtherTab=='list'?'active':''}">📋 All Other Income</button></div>
  <div style="margin-top:12px">${accOtherTab=='stock'?accOtherStockHTML(r.from,r.to):accOtherTab=='money'?accOtherMoneyHTML(r.from,r.to):accOtherListHTML(r.from,r.to)}</div>`;
}
function accOtherSub(s){ accOtherTab=s; accEditOtherId=null; accRenderPanel(); }
function accOtherStockHTML(from,to){
  setTimeout(()=>{ let s=document.getElementById('accStockItem'); if(s) syncDropdown(s,(DB.items||[]).map(i=>({v:i.name,t:i.name})),null,'Select Item'); let st=document.getElementById('accStockStore'); if(st) syncDropdown(st,DB.stores||[],null,null); },0);
  return `<h4>📦 Receive Stock That Was NOT Purchased</h4><p style="font-size:12px">ADDS stock + ADDS to Other Income. Does NOT create a supplier bill. List below is filtered ${from} to ${to}.</p>
  <div style="border:2px solid #000;border-radius:10px;padding:10px"><div class="flex"><div style="flex:2"><label>🔍 Search / Choose Item</label><input id="accStockSearch" placeholder="Type item name..." oninput="accStockSearch()"><select id="accStockItem"></select></div><div><label>Qty *</label><input id="accStockQty" type="number" placeholder="Qty"></div><div><label>Cost / Value Per Unit *</label><input id="accStockCost" type="number" placeholder="Value"></div></div>
  <div class="flex" style="margin-top:8px"><input type="date" id="accStockDate" value="${accToday()}"><select id="accStockStore"></select><input id="accStockSource" placeholder="Source e.g. Donation from ... *"></div>
  <input id="accStockNote" placeholder="Note / Explanation" style="width:100%;margin-top:8px">
  <div style="display:flex;gap:8px;margin-top:8px"><button class="green" onclick="accSaveOtherStock()">💾 Save Stock Receipt</button></div></div>
  <div style="margin-top:10px">${accOtherStockListHTML(from,to)}</div>`;
}
function accStockSearch(){ let q=(document.getElementById('accStockSearch').value||'').toLowerCase(); let s=document.getElementById('accStockItem'); if(!s) return; let items=(DB.items||[]).filter(i=>i.name.toLowerCase().includes(q)); syncDropdown(s, items.map(i=>({v:i.name,t:i.name})), null, 'Select Item'); }
function accOtherStockListHTML(from,to){
  let list=(DB.otherStock||[]).filter(o=>accInRange(o.date,from,to));
  return `<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Date</th><th style="padding:8px;text-align:left">Item</th><th style="padding:8px;text-align:left">Source</th><th style="padding:8px;text-align:right">Qty</th><th style="padding:8px;text-align:right">Value</th><th style="padding:8px;text-align:right">Total</th><th style="padding:8px"></th></tr></thead><tbody>${list.length?list.map(o=>`<tr><td style="padding:8px">${(o.date||'').slice(0,10)}</td><td style="padding:8px">${o.item}</td><td style="padding:8px">${o.source||''}</td><td style="padding:8px;text-align:right">${o.qty}</td><td style="padding:8px;text-align:right">${accMoney(o.cost)}</td><td style="padding:8px;text-align:right;font-weight:900">${accMoney(accNum(o.qty)*accNum(o.cost))}</td><td style="padding:8px"><button onclick="accDeleteOtherStock('${o.id}')">🗑️ Delete</button></td></tr>`).join(''):`<tr><td colspan="7" style="padding:12px;text-align:center">No stock receipts in ${from} to ${to}.</td></tr>`}</tbody></table></div>`;
}
function accSaveOtherStock(){
  let item=document.getElementById('accStockItem').value, qty=accNum(document.getElementById('accStockQty').value), cost=accNum(document.getElementById('accStockCost').value), date=document.getElementById('accStockDate').value||accToday(), store=document.getElementById('accStockStore')?.value||'', source=document.getElementById('accStockSource').value.trim(), note=document.getElementById('accStockNote').value.trim();
  if(!item||item=='Select Item') return alert('Choose item'); if(!qty||!cost) return alert('Enter Qty + Value'); if(!source) return alert('Enter source');
  if(!DB.otherStock) DB.otherStock=[]; DB.otherStock.unshift({id:Date.now().toString(), item, qty, cost, date, store, source, note});
  let it=(DB.items||[]).find(i=>i.name===item); if(it){ if(!it.stock) it.stock={}; it.stock[store]=accNum(it.stock[store])+qty; }
  save(); accTab='other'; accOtherTab='stock'; renderAccounts();
}
function accDeleteOtherStock(id){ if(!confirm('Delete this stock receipt? This will REMOVE the stock added.')) return; let o=(DB.otherStock||[]).find(x=>String(x.id)===String(id)); if(o){ let it=(DB.items||[]).find(i=>i.name===o.item); if(it && it.stock){ it.stock[o.store]=Math.max(0, accNum(it.stock[o.store])-accNum(o.qty)); } } DB.otherStock=(DB.otherStock||[]).filter(x=>String(x.id)!==String(id)); save(); renderAccounts(); }
function accOtherMoneyHTML(from,to){
  return `<h4>💰 Receive Other Income — Money / Other</h4>
  <div style="border:2px solid #000;border-radius:10px;padding:10px"><div class="flex"><input id="accOtherTitle" placeholder="Source / Title e.g. Rent from tenant *"><input id="accOtherAmt" type="number" placeholder="Amount *"><input type="date" id="accOtherDate" value="${accToday()}"><select id="accOtherMethod"><option>Cash</option><option>M-Pesa</option><option>Bank Transfer</option><option>Card</option><option>Stock</option><option>Other</option></select></div>
  <input id="accOtherDesc" placeholder="Description / Explanation *" style="width:100%;margin-top:8px">
  <div style="display:flex;gap:8px;margin-top:8px"><button class="green" onclick="accSaveOtherMoney()">${accEditOtherId?'💾 Update':'💾 Save Other Income'}</button>${accEditOtherId?`<button onclick="accCancelEditOther()">Cancel Edit</button>`:''}</div></div>
  <div style="margin-top:10px">${accOtherMoneyListHTML(from,to)}</div>`;
}
function accOtherMoneyListHTML(from,to){
  let list=(DB.otherIncome||[]).filter(o=>o.kind!=='stock' && accInRange(o.date,from,to));
  setTimeout(()=>{ if(accEditOtherId){ let o=list.find(x=>String(x.id)===String(accEditOtherId)); if(o){ document.getElementById('accOtherTitle').value=o.title||''; document.getElementById('accOtherAmt').value=o.amount; document.getElementById('accOtherDate').value=(o.date||'').slice(0,10); document.getElementById('accOtherDesc').value=o.desc||''; } } },0);
  return `<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Date</th><th style="padding:8px;text-align:left">Source</th><th style="padding:8px;text-align:left">Description</th><th style="padding:8px;text-align:left">Method</th><th style="padding:8px;text-align:right">Amount</th><th style="padding:8px"></th></tr></thead><tbody>${list.length?list.map(o=>`<tr><td style="padding:8px">${(o.date||'').slice(0,10)}</td><td style="padding:8px;font-weight:700">${o.title||''}</td><td style="padding:8px">${o.desc||''}</td><td style="padding:8px">${o.method||''}</td><td style="padding:8px;text-align:right">${accMoney(o.amount)}</td><td style="padding:8px"><button onclick="accEditOtherMoney('${o.id}')">✏️ Edit</button> <button onclick="accDeleteOtherMoney('${o.id}')">🗑️ Delete</button></td></tr>`).join(''):`<tr><td colspan="6" style="padding:12px;text-align:center">No money / other income in ${from} to ${to}.</td></tr>`}</tbody></table></div>`;
}
function accSaveOtherMoney(){
  let title=document.getElementById('accOtherTitle').value.trim(), amt=accNum(document.getElementById('accOtherAmt').value), date=document.getElementById('accOtherDate').value||accToday(), method=document.getElementById('accOtherMethod').value, desc=document.getElementById('accOtherDesc').value.trim();
  if(!title||!amt) return alert('Enter title + amount');
  if(accEditOtherId){ let o=(DB.otherIncome||[]).find(x=>String(x.id)===String(accEditOtherId)); if(o){ o.title=title; o.amount=amt; o.date=date; o.method=method; o.desc=desc; } accEditOtherId=null; }
  else { if(!DB.otherIncome) DB.otherIncome=[]; DB.otherIncome.unshift({id:Date.now().toString(), title, amount:amt, date, method, desc, kind:'money'}); }
  save(); accTab='other'; accOtherTab='money'; renderAccounts();
}
function accEditOtherMoney(id){ accEditOtherId=id; accTab='other'; accOtherTab='money'; renderAccounts(); }
function accCancelEditOther(){ accEditOtherId=null; renderAccounts(); }
function accDeleteOtherMoney(id){ if(!confirm('Delete this other income?'))return; DB.otherIncome=(DB.otherIncome||[]).filter(o=>String(o.id)!==String(id)); save(); renderAccounts(); }
function accOtherListHTML(from,to){
  let money=(DB.otherIncome||[]).filter(o=>o.kind!=='stock' && accInRange(o.date,from,to)); let stock=(DB.otherStock||[]).filter(o=>accInRange(o.date,from,to));
  let totalMoney=money.reduce((a,o)=>a+accNum(o.amount),0), totalStock=stock.reduce((a,o)=>a+accNum(o.qty)*accNum(o.cost),0);
  return `<h4>📋 All Other Income (${from} to ${to})</h4>
  <div style="display:flex;gap:12px;flex-wrap:wrap"><div style="flex:1;border:2px solid #000;border-radius:10px;padding:10px"><b>Money / Other:</b> ${accMoney(totalMoney)} (${money.length} records)</div><div style="flex:1;border:2px solid #000;border-radius:10px;padding:10px"><b>Stock Received:</b> ${accMoney(totalStock)} (${stock.length} receipts)</div><div style="flex:1;background:#facc15;border-radius:10px;padding:10px;font-weight:900">TOTAL: ${accMoney(totalMoney+totalStock)}</div></div>
  <div style="margin-top:10px">${accOtherMoneyListHTML(from,to)}</div><div style="margin-top:10px">${accOtherStockListHTML(from,to)}</div>`;
}

// ---------- 7. ASSETS & LIABILITIES ----------
function accAssetsHTML(){ let r=accGetRange('asset'); return `<h4>🏦 Assets & Liabilities — Financial Position</h4>${accDateInputs('asset','accAssetFrom','accAssetTo','Date Range')}<div>${accAssetsResultHTML(r.from,r.to)}</div><button onclick="window.print()">🖨️ Print</button>`; }
function accAssetsResultHTML(from,to){
  let sales=(DB.sales||[]).filter(s=>accInRange(accSaleDate(s),from,to)); let totalSales=sales.reduce((a,s)=>a+accSaleTotal(s),0);
  let expenses=(DB.expenses||[]).filter(e=>accInRange(e.date||e.expDate,from,to)).reduce((a,e)=>a+accNum(e.amount??e.amt),0);
  let supPay=(DB.supplierPayments||[]).filter(p=>accInRange(p.date,from,to)).reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let payrollPaid=(DB.payroll||[]).filter(p=>accInRange(p.date||p.month,from,to)).reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let otherMoney=(DB.otherIncome||[]).filter(o=>accInRange(o.date,from,to)&&o.kind!=='stock').reduce((a,o)=>a+accNum(o.amount),0);
  let otherStockVal=(DB.otherStock||[]).filter(o=>accInRange(o.date,from,to)).reduce((a,o)=>a+accNum(o.qty)*accNum(o.cost),0);
  let cashApprox=totalSales+otherMoney-expenses-supPay-payrollPaid;
  let stockValue=(DB.items||[]).reduce((a,it)=>{ let q=0; Object.values(it.stock||{}).forEach(v=>q+=accNum(v)); return a+q*accNum(it.buy); },0);
  let receivables=(DB.customers||[]).reduce((a,c)=>a+accNum(c.owed ?? (accNum(c.totalBought)-accNum(c.totalPaid))),0);
  let payables=(DB.suppliers||[]).reduce((a,s)=>a+accNum(s.owed ?? s.balance ?? (accNum(s.totalInvoiced)-accNum(s.totalPaid))),0);
  if(payables===0){ let inv=(DB.supplierInvoices||[]).reduce((a,i)=>a+accNum(i.total??i.amount),0); let paid=(DB.supplierPayments||[]).reduce((a,p)=>a+accNum(p.amount??p.amt),0); payables=inv-paid; }
  let totalAssets=cashApprox+stockValue+receivables+otherStockVal; let totalLiab=payables; let netWorth=totalAssets-totalLiab;
  return `<p style="font-size:13px">As at: <b>${from}</b> to <b>${to}</b></p>
  <div style="display:flex;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:260px;border:2px solid #000;border-radius:10px;padding:10px"><h4 style="margin:0">🏦 ASSETS</h4><table style="width:100%"><tr><td style="padding:8px">Cash Approx.</td><td style="padding:8px;text-align:right">${accMoney(cashApprox)}</td></tr><tr><td style="padding:8px">Stock Value</td><td style="padding:8px;text-align:right">${accMoney(stockValue)}</td></tr><tr><td style="padding:8px">Receivables</td><td style="padding:8px;text-align:right">${accMoney(receivables)}</td></tr><tr><td style="padding:8px">Stock Received (Other Income)</td><td style="padding:8px;text-align:right">${accMoney(otherStockVal)}</td></tr><tr style="font-weight:900;background:#facc15"><td style="padding:8px">TOTAL ASSETS</td><td style="padding:8px;text-align:right">${accMoney(totalAssets)}</td></tr></table></div>
  <div style="flex:1;min-width:260px;border:2px solid #000;border-radius:10px;padding:10px"><h4 style="margin:0">⚖️ LIABILITIES</h4><table style="width:100%"><tr><td style="padding:8px">Payables</td><td style="padding:8px;text-align:right">${accMoney(payables)}</td></tr><tr style="font-weight:900;background:#facc15"><td style="padding:8px">TOTAL LIABILITIES</td><td style="padding:8px;text-align:right">${accMoney(totalLiab)}</td></tr></table>
  <div style="background:#000;color:#fff;padding:12px;border-radius:10px;margin-top:10px;text-align:center;font-weight:900;font-size:18px">NET WORTH<br>${accMoney(netWorth)}</div></div></div>`;
}

// ---------- 8. FINANCIAL REPORTS - ALL 11 ----------
function accFinReportsHTML(){
  let r=accGetRange('fin');
  return `<h4>📑 Financial Reports</h4>
  <div class="rep-filter">Report <select id="accFinType"><option value="trial">Trial Balance</option><option value="income">Income Statement (Profit / Loss)</option><option value="balance">Balance Sheet</option><option value="cashflow">Cash Flow Statement</option><option value="ledger">General Ledger Report</option><option value="araging">Accounts Receivable Aging</option><option value="apaging">Accounts Payable Aging</option><option value="bankrec">Bank Reconciliation Statement</option><option value="vat">VAT Report</option><option value="expense">Expense Analysis</option><option value="sales">Sales and Revenue Report</option></select> From <input type="date" id="accFinFrom" value="${r.from}" onchange="accSetRange('fin','accFinFrom','accFinTo')"> To <input type="date" id="accFinTo" value="${r.to}" onchange="accSetRange('fin','accFinFrom','accFinTo')"> <button onclick="accGenerateFinReport()">Generate Report</button> <button onclick="window.print()">🖨️ Print</button></div>
  <div id="accFinResult">${accFinResultHTML('trial',r.from,r.to)}</div>`;
}
function accGenerateFinReport(){ let type=document.getElementById('accFinType').value, f=document.getElementById('accFinFrom').value||accToday(), to=document.getElementById('accFinTo').value||accToday(); accDates['fin']={from:f,to:to}; document.getElementById('accFinResult').innerHTML=accFinResultHTML(type,f,to); }
function accFinResultHTML(type,from,to){
  let sales=(DB.sales||[]).filter(s=>accInRange(accSaleDate(s),from,to)); let salesTotal=sales.reduce((a,s)=>a+accSaleTotal(s),0);
  let expenses=(DB.expenses||[]).filter(e=>accInRange(e.date||e.expDate,from,to)).reduce((a,e)=>a+accNum(e.amount??e.amt),0);
  let supPay=(DB.supplierPayments||[]).filter(p=>accInRange(p.date,from,to)).reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let custPay=(DB.customerPayments||[]).filter(p=>accInRange(p.date,from,to)).reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let payrollAll=(DB.payroll||[]).filter(p=>accInRange(p.date||p.month,from,to)).reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let otherMoney=(DB.otherIncome||[]).filter(o=>accInRange(o.date,from,to)&&o.kind!=='stock').reduce((a,o)=>a+accNum(o.amount),0);
  let otherStock=(DB.otherStock||[]).filter(o=>accInRange(o.date,from,to)).reduce((a,o)=>a+accNum(o.qty)*accNum(o.cost),0);
  let receivables=(DB.customers||[]).reduce((a,c)=>a+accNum(c.owed ?? (accNum(c.totalBought)-accNum(c.totalPaid))),0);
  let payables=(DB.suppliers||[]).reduce((a,s)=>a+accNum(s.owed ?? s.balance ?? (accNum(s.totalInvoiced)-accNum(s.totalPaid))),0);
  if(payables===0){ let inv=(DB.supplierInvoices||[]).reduce((a,i)=>a+accNum(i.total??i.amount),0); let paid=(DB.supplierPayments||[]).reduce((a,p)=>a+accNum(p.amount??p.amt),0); payables=inv-paid; }
  let stockValue=(DB.items||[]).reduce((a,it)=>{ let q=0; Object.values(it.stock||{}).forEach(v=>q+=accNum(v)); return a+q*accNum(it.buy); },0);
  let totalIncome=salesTotal+otherMoney+otherStock+custPay, totalExp=expenses+supPay+payrollAll, profit=totalIncome-totalExp;
  if(type=='income'){ return `<h4>📈 Income Statement (Profit / Loss) — ${from} to ${to}</h4><table style="width:100%;max-width:600px"><tr><td style="padding:8px">Sales Revenue</td><td style="padding:8px;text-align:right">${accMoney(salesTotal)}</td></tr><tr><td style="padding:8px">Other Income — Money</td><td style="padding:8px;text-align:right">${accMoney(otherMoney)}</td></tr><tr><td style="padding:8px">Other Income — Stock</td><td style="padding:8px;text-align:right">${accMoney(otherStock)}</td></tr><tr><td style="padding:8px">Customer Payments Received</td><td style="padding:8px;text-align:right">${accMoney(custPay)}</td></tr><tr style="font-weight:900"><td style="padding:8px">TOTAL INCOME</td><td style="padding:8px;text-align:right">${accMoney(totalIncome)}</td></tr><tr><td style="padding:8px">Expenses</td><td style="padding:8px;text-align:right">${accMoney(expenses)}</td></tr><tr><td style="padding:8px">Supplier Payments</td><td style="padding:8px;text-align:right">${accMoney(supPay)}</td></tr><tr><td style="padding:8px">Payroll</td><td style="padding:8px;text-align:right">${accMoney(payrollAll)}</td></tr><tr style="font-weight:900"><td style="padding:8px">TOTAL EXPENSES</td><td style="padding:8px;text-align:right">${accMoney(totalExp)}</td></tr><tr style="background:#facc15;font-weight:900;font-size:16px"><td style="padding:10px">${profit>=0?'✅ PROFIT':'❌ LOSS'}</td><td style="padding:10px;text-align:right">${accMoney(profit)}</td></tr></table>`; }
  if(type=='balance'){ let cash=salesTotal+otherMoney+custPay-expenses-supPay-payrollAll; let assets=cash+stockValue+receivables+otherStock; let equity=assets-payables; return `<h4>🏦 Balance Sheet — As at ${to}</h4><table style="width:100%;max-width:600px"><tr style="background:#000;color:#fff"><td style="padding:8px">ASSETS</td><td style="padding:8px;text-align:right">Amount</td></tr><tr><td style="padding:8px">Cash Approx.</td><td style="padding:8px;text-align:right">${accMoney(cash)}</td></tr><tr><td style="padding:8px">Stock Value</td><td style="padding:8px;text-align:right">${accMoney(stockValue)}</td></tr><tr><td style="padding:8px">Receivables</td><td style="padding:8px;text-align:right">${accMoney(receivables)}</td></tr><tr><td style="padding:8px">Other Stock</td><td style="padding:8px;text-align:right">${accMoney(otherStock)}</td></tr><tr style="font-weight:900"><td style="padding:8px">TOTAL ASSETS</td><td style="padding:8px;text-align:right">${accMoney(assets)}</td></tr><tr style="background:#000;color:#fff"><td style="padding:8px">LIABILITIES + EQUITY</td><td style="padding:8px;text-align:right">Amount</td></tr><tr><td style="padding:8px">Payables</td><td style="padding:8px;text-align:right">${accMoney(payables)}</td></tr><tr><td style="padding:8px">Owner Equity / Net Worth</td><td style="padding:8px;text-align:right">${accMoney(equity)}</td></tr><tr style="font-weight:900;background:#facc15"><td style="padding:8px">TOTAL LIABILITIES + EQUITY</td><td style="padding:8px;text-align:right">${accMoney(payables+equity)}</td></tr></table>`; }
  if(type=='cashflow'){ let inflow=salesTotal+custPay+otherMoney; let outflow=expenses+supPay+payrollAll; let net=inflow-outflow; return `<h4>💵 Cash Flow Statement — ${from} to ${to}</h4><table style="width:100%;max-width:600px"><tr style="background:#000;color:#fff"><td style="padding:8px">CASH INFLOWS</td><td style="padding:8px;text-align:right">Amount</td></tr><tr><td style="padding:8px">Cash from Sales</td><td style="padding:8px;text-align:right">${accMoney(salesTotal)}</td></tr><tr><td style="padding:8px">Customer Payments</td><td style="padding:8px;text-align:right">${accMoney(custPay)}</td></tr><tr><td style="padding:8px">Other Income — Money</td><td style="padding:8px;text-align:right">${accMoney(otherMoney)}</td></tr><tr style="font-weight:900"><td style="padding:8px">TOTAL INFLOW</td><td style="padding:8px;text-align:right">${accMoney(inflow)}</td></tr><tr style="background:#000;color:#fff"><td style="padding:8px">CASH OUTFLOWS</td><td style="padding:8px;text-align:right">Amount</td></tr><tr><td style="padding:8px">Expenses</td><td style="padding:8px;text-align:right">${accMoney(expenses)}</td></tr><tr><td style="padding:8px">Supplier Payments</td><td style="padding:8px;text-align:right">${accMoney(supPay)}</td></tr><tr><td style="padding:8px">Payroll</td><td style="padding:8px;text-align:right">${accMoney(payrollAll)}</td></tr><tr style="font-weight:900"><td style="padding:8px">TOTAL OUTFLOW</td><td style="padding:8px;text-align:right">${accMoney(outflow)}</td></tr><tr style="background:#facc15;font-weight:900"><td style="padding:8px">NET CASH CHANGE</td><td style="padding:8px;text-align:right">${accMoney(net)}</td></tr></table>`; }
  if(type=='ledger'){
    let tx=[]; (DB.sales||[]).filter(s=>accInRange(accSaleDate(s),from,to)).forEach(s=>tx.push({date:accSaleDate(s), type:'Sale', desc:'Sale '+(s.receipt||s.id||'')+' — '+(s.customer||'Walk-in')+' — '+accSalePay(s), debit:0, credit:accSaleTotal(s)})); (DB.expenses||[]).filter(e=>accInRange(e.date||e.expDate,from,to)).forEach(e=>tx.push({date:e.date||e.expDate, type:'Expense', desc:(e.title||'')+' — '+(e.desc||''), debit:accNum(e.amount??e.amt), credit:0})); (DB.customerPayments||[]).filter(p=>accInRange(p.date,from,to)).forEach(p=>tx.push({date:p.date, type:'Customer Payment', desc:'From '+(p.customer||p.name||''), debit:0, credit:accNum(p.amount??p.amt)})); (DB.supplierPayments||[]).filter(p=>accInRange(p.date,from,to)).forEach(p=>tx.push({date:p.date, type:'Supplier Payment', desc:'To '+(p.supplier||p.name||''), debit:accNum(p.amount??p.amt), credit:0})); (DB.payroll||[]).filter(p=>accInRange(p.date||p.month,from,to)).forEach(p=>tx.push({date:p.date||p.month, type:'Payroll — '+p.type, desc:(p.employee||p.name||'')+' — '+(p.reason||''), debit:accNum(p.amount??p.amt), credit:0})); (DB.otherIncome||[]).filter(o=>accInRange(o.date,from,to)).forEach(o=>tx.push({date:o.date, type:'Other Income', desc:o.title+' — '+(o.desc||''), debit:0, credit:accNum(o.amount)}));
    tx.sort((a,b)=>String(a.date).localeCompare(String(b.date))); let tD=tx.reduce((a,x)=>a+x.debit,0), tC=tx.reduce((a,x)=>a+x.credit,0); let bal=0;
    return `<h4>📒 General Ledger Report — ${from} to ${to} (${tx.length} transactions)</h4><div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Date</th><th style="padding:8px;text-align:left">Type</th><th style="padding:8px;text-align:left">Description</th><th style="padding:8px;text-align:right">Debit (Out)</th><th style="padding:8px;text-align:right">Credit (In)</th><th style="padding:8px;text-align:right">Running Balance</th></tr></thead><tbody>${tx.length?tx.map(x=>{ bal+=x.credit-x.debit; return `<tr><td style="padding:8px">${String(x.date).slice(0,10)}</td><td style="padding:8px">${x.type}</td><td style="padding:8px">${x.desc}</td><td style="padding:8px;text-align:right">${x.debit?accMoney(x.debit):'-'}</td><td style="padding:8px;text-align:right">${x.credit?accMoney(x.credit):'-'}</td><td style="padding:8px;text-align:right;font-weight:700">${accMoney(bal)}</td></tr>`; }).join(''):`<tr><td colspan="6" style="padding:12px;text-align:center">No transactions in this period.</td></tr>`}<tr style="background:#facc15;font-weight:900"><td colspan="3" style="padding:8px">TOTALS (${from} to ${to})</td><td style="padding:8px;text-align:right">${accMoney(tD)}</td><td style="padding:8px;text-align:right">${accMoney(tC)}</td><td style="padding:8px;text-align:right">${accMoney(tC-tD)}</td></tr></tbody></table></div>`;
  }
  if(type=='araging'){
    let buckets={'0-30 Days':0,'31-60 Days':0,'61-90 Days':0,'Over 90 Days':0}; let rows=(DB.customers||[]).map(c=>{ let owed=accNum(c.owed ?? (accNum(c.totalBought)-accNum(c.totalPaid))); let days=accDaysAgo(c.lastSaleDate||c.lastDate||to); let b=accAgingBucket(days); buckets[b]+=owed; return {name:c.name||'', phone:c.phone||'', owed, days, bucket:b}; }).filter(r=>r.owed!==0);
    return `<h4>👥 Accounts Receivable Aging — As at ${to} (From ${from})</h4><div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Customer</th><th style="padding:8px;text-align:left">Phone</th><th style="padding:8px;text-align:right">Days</th><th style="padding:8px;text-align:left">Bucket</th><th style="padding:8px;text-align:right">Amount Owed</th></tr></thead><tbody>${rows.length?rows.map(r=>`<tr><td style="padding:8px">${r.name}</td><td style="padding:8px">${r.phone}</td><td style="padding:8px;text-align:right">${r.days}</td><td style="padding:8px">${r.bucket}</td><td style="padding:8px;text-align:right;font-weight:900">${accMoney(r.owed)}</td></tr>`).join(''):`<tr><td colspan="5" style="padding:12px;text-align:center">No receivables.</td></tr>`}</tbody></table></div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">${Object.entries(buckets).map(([k,v])=>`<div style="flex:1;min-width:120px;border:2px solid #000;border-radius:10px;padding:10px;text-align:center"><b>${k}</b><br>${accMoney(v)}</div>`).join('')}<div style="flex:1;min-width:120px;background:#facc15;border-radius:10px;padding:10px;text-align:center;font-weight:900">TOTAL<br>${accMoney(receivables)}</div></div>`;
  }
  if(type=='apaging'){
    let buckets={'0-30 Days':0,'31-60 Days':0,'61-90 Days':0,'Over 90 Days':0}; let rows=(DB.suppliers||[]).map(s=>{ let owed=accNum(s.owed ?? s.balance ?? (accNum(s.totalInvoiced)-accNum(s.totalPaid))); let days=accDaysAgo(s.lastInvoiceDate||s.lastDate||to); let b=accAgingBucket(days); buckets[b]+=owed; return {name:s.name||'', phone:s.phone||'', owed, days, bucket:b}; }).filter(r=>r.owed!==0);
    return `<h4>🚚 Accounts Payable Aging — As at ${to} (From ${from})</h4><div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Supplier</th><th style="padding:8px;text-align:left">Phone</th><th style="padding:8px;text-align:right">Days</th><th style="padding:8px;text-align:left">Bucket</th><th style="padding:8px;text-align:right">Amount Owed</th></tr></thead><tbody>${rows.length?rows.map(r=>`<tr><td style="padding:8px">${r.name}</td><td style="padding:8px">${r.phone}</td><td style="padding:8px;text-align:right">${r.days}</td><td style="padding:8px">${r.bucket}</td><td style="padding:8px;text-align:right;font-weight:900">${accMoney(r.owed)}</td></tr>`).join(''):`<tr><td colspan="5" style="padding:12px;text-align:center">No payables.</td></tr>`}</tbody></table></div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">${Object.entries(buckets).map(([k,v])=>`<div style="flex:1;min-width:120px;border:2px solid #000;border-radius:10px;padding:10px;text-align:center"><b>${k}</b><br>${accMoney(v)}</div>`).join('')}<div style="flex:1;min-width:120px;background:#facc15;border-radius:10px;padding:10px;text-align:center;font-weight:900">TOTAL<br>${accMoney(payables)}</div></div>`;
  }
  if(type=='bankrec'){
    let bankIn=sales.filter(s=>{ let p=accSalePay(s).toLowerCase(); return p.includes('bank')||p.includes('card'); }).reduce((a,s)=>a+accSaleTotal(s),0);
    let bankOtherIn=(DB.otherIncome||[]).filter(o=>accInRange(o.date,from,to)&&(o.method=='Bank Transfer'||o.method=='Card')).reduce((a,o)=>a+accNum(o.amount),0);
    let bankOut=(DB.supplierPayments||[]).filter(p=>accInRange(p.date,from,to)&&((p.method||'').toLowerCase().includes('bank')||(p.method||'').toLowerCase().includes('cheque'))).reduce((a,p)=>a+accNum(p.amount??p.amt),0);
    let bookBank=bankIn+bankOtherIn-bankOut;
    return `<h4>🏦 Bank Reconciliation Statement — ${from} to ${to}</h4><p style="font-size:12px">Compare Book Bank Balance with your actual bank statement. Difference = unpresented cheques / bank charges / deposits in transit.</p><table style="width:100%;max-width:600px"><tr><td style="padding:8px">Bank / Card Sales In</td><td style="padding:8px;text-align:right">${accMoney(bankIn)}</td></tr><tr><td style="padding:8px">Other Income via Bank / Card</td><td style="padding:8px;text-align:right">${accMoney(bankOtherIn)}</td></tr><tr><td style="padding:8px">Supplier Payments via Bank / Cheque (Out)</td><td style="padding:8px;text-align:right">(${accMoney(bankOut)})</td></tr><tr style="font-weight:900;background:#facc15"><td style="padding:8px">BOOK BANK BALANCE (for period)</td><td style="padding:8px;text-align:right">${accMoney(bookBank)}</td></tr></table>`;
  }
  if(type=='vat'){
    let vatOnSales=salesTotal*16/116; let purchases=(DB.supplierInvoices||[]).filter(i=>accInRange(i.date,from,to)).reduce((a,i)=>a+accNum(i.total??i.amount),0); let vatOnPurchases=purchases*16/116; let netVat=vatOnSales-vatOnPurchases;
    return `<h4>🧾 VAT Report — ${from} to ${to} (VAT 16% Inclusive)</h4><p style="font-size:12px">VAT = Total × 16 / 116. Selling Price is INCLUSIVE.</p><table style="width:100%;max-width:600px"><tr><td style="padding:8px">Total Sales (Incl. VAT)</td><td style="padding:8px;text-align:right">${accMoney(salesTotal)}</td></tr><tr><td style="padding:8px">VAT on Sales (Output VAT)</td><td style="padding:8px;text-align:right">${accMoney(vatOnSales)}</td></tr><tr><td style="padding:8px">Sales Excl. VAT</td><td style="padding:8px;text-align:right">${accMoney(salesTotal-vatOnSales)}</td></tr><tr><td style="padding:8px">Total Purchases / Supplier Invoices</td><td style="padding:8px;text-align:right">${accMoney(purchases)}</td></tr><tr><td style="padding:8px">VAT on Purchases (Input VAT)</td><td style="padding:8px;text-align:right">${accMoney(vatOnPurchases)}</td></tr><tr style="font-weight:900;background:#facc15"><td style="padding:8px">${netVat>=0?'VAT PAYABLE TO KRA':'VAT REFUNDABLE'}</td><td style="padding:8px;text-align:right">${accMoney(Math.abs(netVat))}</td></tr></table>`;
  }
  if(type=='expense'){
    let list=(DB.expenses||[]).filter(e=>accInRange(e.date||e.expDate,from,to)); let by={}; list.forEach(e=>{ let k=(e.title||e.name||'Other'); by[k]=(by[k]||0)+accNum(e.amount??e.amt); }); let entries=Object.entries(by).sort((a,b)=>b[1]-a[1]); let total=entries.reduce((a,x)=>a+x[1],0);
    return `<h4>💸 Expense Analysis — ${from} to ${to}</h4><table style="width:100%;max-width:600px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Expense Type</th><th style="padding:8px;text-align:right">Amount</th><th style="padding:8px;text-align:right">% of Total</th></tr></thead><tbody>${entries.length?entries.map(([k,v])=>`<tr><td style="padding:8px">${k}</td><td style="padding:8px;text-align:right">${accMoney(v)}</td><td style="padding:8px;text-align:right">${total?((v/total)*100).toFixed(1):0}%</td></tr>`).join(''):`<tr><td colspan="3" style="padding:12px;text-align:center">No expenses in this period.</td></tr>`}<tr style="background:#facc15;font-weight:900"><td style="padding:8px">TOTAL</td><td style="padding:8px;text-align:right">${accMoney(total)}</td><td style="padding:8px;text-align:right">100%</td></tr></tbody></table>`;
  }
  if(type=='sales'){
    let byPay={Cash:0,'M-Pesa':0,Card:0,Credit:0,'Bank Transfer':0,Other:0}; sales.forEach(s=>{ let p=accSalePay(s).toLowerCase(); if(p.includes('mpesa')) byPay['M-Pesa']+=accSaleTotal(s); else if(p.includes('card')) byPay.Card+=accSaleTotal(s); else if(p.includes('credit')) byPay.Credit+=accSaleTotal(s); else if(p.includes('bank')) byPay['Bank Transfer']+=accSaleTotal(s); else if(p.includes('cash')) byPay.Cash+=accSaleTotal(s); else byPay.Other+=accSaleTotal(s); });
    let byCat={}; sales.forEach(s=>{ (s.items||[]).forEach(it=>{ let c=it.cat||it.category||'General'; byCat[c]=(byCat[c]||0)+accNum(it.qty||1)*accNum(it.price||it.sell||0); }); }); if(Object.keys(byCat).length===0) byCat['All Sales']=salesTotal;
    return `<h4>🛒 Sales and Revenue Report — ${from} to ${to}</h4><p>Sales Records: <b>${sales.length}</b> | Average Sale: <b>${sales.length?accMoney(salesTotal/sales.length):accMoney(0)}</b></p><div style="display:flex;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:240px"><h4>By Payment Mode</h4><table style="width:100%">${Object.entries(byPay).map(([k,v])=>`<tr><td style="padding:8px">${k}</td><td style="padding:8px;text-align:right">${accMoney(v)}</td><td style="padding:8px;text-align:right">${salesTotal?((v/salesTotal)*100).toFixed(1):0}%</td></tr>`).join('')}<tr style="background:#facc15;font-weight:900"><td style="padding:8px">TOTAL</td><td style="padding:8px;text-align:right">${accMoney(salesTotal)}</td><td style="padding:8px;text-align:right">100%</td></tr></table></div><div style="flex:1;min-width:240px"><h4>By Category</h4><table style="width:100%">${Object.entries(byCat).map(([k,v])=>`<tr><td style="padding:8px">${k}</td><td style="padding:8px;text-align:right">${accMoney(v)}</td></tr>`).join('')}</table></div></div>`;
  }
  let tbRows=[['Sales Revenue',0,salesTotal],['Other Income — Money',0,otherMoney],['Other Income — Stock',0,otherStock],['Customer Payments',0,custPay],['Expenses',expenses,0],['Supplier Payments',supPay,0],['Payroll',payrollAll,0],['Receivables',receivables,0],['Stock Value',stockValue,0],['Payables',0,payables]];
  let tDeb=tbRows.reduce((a,r)=>a+r[1],0), tCred=tbRows.reduce((a,r)=>a+r[2],0);
  return `<h4>⚖️ Trial Balance — ${from} to ${to}</h4><table style="width:100%;max-width:700px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Account</th><th style="padding:8px;text-align:right">Debit</th><th style="padding:8px;text-align:right">Credit</th></tr></thead><tbody>${tbRows.map(r=>`<tr><td style="padding:8px">${r[0]}</td><td style="padding:8px;text-align:right">${r[1]?accMoney(r[1]):'-'}</td><td style="padding:8px;text-align:right">${r[2]?accMoney(r[2]):'-'}</td></tr>`).join('')}<tr style="background:#facc15;font-weight:900"><td style="padding:8px">TOTALS</td><td style="padding:8px;text-align:right">${accMoney(tDeb)}</td><td style="padding:8px;text-align:right">${accMoney(tCred)}</td></tr></tbody></table><p style="font-size:12px">Difference: ${accMoney(tDeb-tCred)}</p>`;
}

// ---------- 9. PAYROLL - STAFF NO / ID NO / ACCOUNT NO / EDITABLE / REMAINING / DAILY NO ADVANCE / REWARD / NEXT MONTH / PAYMENT REPORT ----------
function accEmpName(e){ return e.name||e.full||''; }
function accEmpPayPeriod(e){ return e.payPeriod||e.payable||e.payType||'Monthly'; }
function accEmpType(e){ return e.employment||e.empType||e.type||'Permanent'; }
function accEmpSalary(e){ return accNum(e.salary??e.pay??e.expectedSalary??0); }
function accEmpPayrollFor(e, periodKey, isAnnual){
  let name=accEmpName(e);
  return (DB.payroll||[]).filter(p=>{
    if((p.employee||p.name||'')!==name) return false;
    let d=String(p.date||p.month||'').slice(0,10);
    if(isAnnual) return d.slice(0,4)===periodKey;
    return d.slice(0,7)===periodKey;
  });
}
function accEmpRemaining(e, refDate){
  let period=accEmpPayPeriod(e); let salary=accEmpSalary(e); let d=String(refDate||accToday());
  if(period==='Daily'){
    let m=d.slice(0,7); let list=accEmpPayrollFor(e,m,false);
    let pen=list.filter(p=>p.type==='Penalty'||p.type==='Deduction').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
    let paid=list.filter(p=>p.type==='Salary'||p.type==='Reward').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
    let rew=list.filter(p=>p.type==='Reward').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
    return {expected:salary, adv:0, pen:pen, paid:paid, reward:rew, remaining:0, cleared:false, nextRemaining:0, label:'Daily — Pay per day, no Advance', monthlyEquiv:0};
  }
  if(period==='Annual'){
    let y=d.slice(0,4); let list=accEmpPayrollFor(e,y,true);
    let adv=list.filter(p=>p.type==='Advance').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
    let pen=list.filter(p=>p.type==='Penalty'||p.type==='Deduction').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
    let paid=list.filter(p=>p.type==='Salary').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
    let rew=list.filter(p=>p.type==='Reward').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
    let remaining=salary-adv-pen-paid;
    let cleared=remaining<=0 && (paid+adv+pen)>=salary;
    let nextY=String(+y+1);
    let nextList=accEmpPayrollFor(e,nextY,true);
    let nAdv=nextList.filter(p=>p.type==='Advance').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
    let nPen=nextList.filter(p=>p.type==='Penalty'||p.type==='Deduction').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
    let nPaid=nextList.filter(p=>p.type==='Salary').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
    return {expected:salary, adv:adv, pen:pen, paid:paid, reward:rew, remaining:remaining, cleared:cleared, nextRemaining:salary-nAdv-nPen-nPaid, label:'Annual (P.A) — Remaining This Year', monthlyEquiv:salary/12, nextLabel:'Next Year'};
  }
  let m=d.slice(0,7); let list=accEmpPayrollFor(e,m,false);
  let adv=list.filter(p=>p.type==='Advance').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let pen=list.filter(p=>p.type==='Penalty'||p.type==='Deduction').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let paid=list.filter(p=>p.type==='Salary').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let rew=list.filter(p=>p.type==='Reward').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let remaining=salary-adv-pen-paid;
  let cleared=remaining<=0 && (paid+adv+pen)>=salary;
  let dt=new Date(d.slice(0,7)+'-01'); dt.setMonth(dt.getMonth()+1);
  let nextM=dt.toISOString().slice(0,7);
  let nextList=accEmpPayrollFor(e,nextM,false);
  let nAdv=nextList.filter(p=>p.type==='Advance').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let nPen=nextList.filter(p=>p.type==='Penalty'||p.type==='Deduction').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  let nPaid=nextList.filter(p=>p.type==='Salary').reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  return {expected:salary, adv:adv, pen:pen, paid:paid, reward:rew, remaining:remaining, cleared:cleared, nextRemaining:salary-nAdv-nPen-nPaid, label:'Monthly — Remaining This Month', monthlyEquiv:0, nextLabel:'Next Month'};
}
function accPayrollHTML(){
  let r=accGetRange('payroll');
  let editing=null;
  if(accEditEmpId){ editing=(DB.employees||[]).find(x=>String(x.id)===String(accEditEmpId)); }
  return `<h4>👨‍💼 Payroll — Employees / Advances / Salaries / Penalties / Rewards</h4>
  <div style="border:2px solid #000;border-radius:10px;padding:10px;margin-bottom:10px"><h4 style="margin:0">${editing?'✏️ Edit Employee — '+accEmpName(editing):'➕ Add Employee'}</h4>
  <div class="flex"><input id="accEmpStaffNo" placeholder="Staff Number * e.g. STF-001" value="${editing?(editing.staffNo||''):''}"><input id="accEmpName" placeholder="Employee Name *" value="${editing?accEmpName(editing):''}"><input id="accEmpIdNo" placeholder="ID Number *" value="${editing?(editing.idNo||''):''}"><input id="accEmpPhone" placeholder="Phone" value="${editing?(editing.phone||''):''}"></div>
  <div class="flex" style="margin-top:8px"><input id="accEmpAccount" placeholder="Account Number (Bank)" value="${editing?(editing.accountNo||''):''}"><input id="accEmpRole" placeholder="Role e.g. cashier" value="${editing?(editing.role||''):''}"><select id="accEmpEmployment"><option value="Permanent" ${editing && accEmpType(editing)==='Casual'?'':'selected'}>Permanent</option><option value="Casual" ${editing && accEmpType(editing)==='Casual'?'selected':''}>Casual</option></select><select id="accEmpPayPeriod"><option value="Monthly" ${editing && accEmpPayPeriod(editing)==='Annual'?'':'selected'} ${editing && accEmpPayPeriod(editing)==='Daily'?'':'selected'}>Monthly</option><option value="Annual" ${editing && accEmpPayPeriod(editing)==='Annual'?'selected':''}>Annual (P.A)</option><option value="Daily" ${editing && accEmpPayPeriod(editing)==='Daily'?'selected':''}>Daily</option></select></div>
  <div class="flex" style="margin-top:8px"><input id="accEmpPay" type="number" placeholder="Expected Salary * (Monthly / Annual / Daily)" value="${editing?accEmpSalary(editing):''}"><select id="accEmpStore"></select></div>
  <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="green" onclick="accAddEmployee()">${editing?'💾 Update Employee':'➕ Add Employee'}</button>${editing?`<button onclick="accCancelEditEmp()">Cancel Edit</button>`:''}<button onclick="accPrintEmployees()" style="background:#000;color:#fff">🖨️ Print All Employees</button></div>
  <p style="font-size:12px;color:#666">Daily = No Advance. Monthly / Annual (P.A) = Advance allowed for Permanent AND Casual. Salary can be increased / reduced by Edit. Reward is bonus, does not reduce Remaining.</p></div>
  <div style="border:2px solid #000;border-radius:10px;padding:10px"><h4 style="margin:0">💰 Payroll Action</h4><div class="flex"><select id="accPayEmp"></select><select id="accPayType"><option>Salary</option><option>Advance</option><option>Penalty</option><option>Deduction</option><option>Reward</option></select><input id="accPayAmt" type="number" placeholder="Amount *"><input type="date" id="accPayDate" value="${accToday()}"><input id="accPayReason" placeholder="Reason * for Advance / Penalty / Reward"></div><button class="green" onclick="accSavePayroll()" style="margin-top:8px">💾 Save Payroll Action</button></div>
  <div style="margin-top:10px"><h4>Employees — Remaining Salary (This Month / This Year)</h4><div>${accEmpListHTML()}</div></div>
  <div style="margin-top:10px"><h4>Payroll History</h4>${accDateInputs('payroll','accPayrollFrom','accPayrollTo','Payroll Date Range')}<div>${accPayListHTML(r.from,r.to)}</div></div>
  <div style="border:2px solid #000;border-radius:10px;padding:10px;margin-top:10px"><h4 style="margin:0">🖨️ Print Employee Payment Report — e.g. 1 Year</h4><p style="font-size:12px">Choose Employee + Date Range above, then Print. For 1 year: From 2026-01-01 To 2026-12-31.</p><div class="flex"><select id="accPayReportEmp"></select><button onclick="accPrintEmpPaymentReport()" style="background:#000;color:#fff">🖨️ Print Employee Payment Report</button></div></div>`;
}
function accEmpListHTML(){
  setTimeout(()=>{ let s=document.getElementById('accPayEmp'); if(s) syncDropdown(s,(DB.employees||[]).map(e=>({v:accEmpName(e),t:accEmpName(e)})),null,'Select Employee'); let st=document.getElementById('accEmpStore'); if(st) syncDropdown(st, DB.stores||[], null, null); let rs=document.getElementById('accPayReportEmp'); if(rs) syncDropdown(rs, [{v:'All',t:'All Employees'}].concat((DB.employees||[]).map(e=>({v:accEmpName(e),t:accEmpName(e)+' ('+(e.staffNo||'')+')'}))), null, null); },0);
  let today=accToday();
  return `<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Staff No</th><th style="padding:8px;text-align:left">Name</th><th style="padding:8px;text-align:left">ID No</th><th style="padding:8px;text-align:left">Phone</th><th style="padding:8px;text-align:left">Account No</th><th style="padding:8px;text-align:left">Permanent / Casual</th><th style="padding:8px;text-align:left">Payable</th><th style="padding:8px;text-align:right">Expected Salary</th><th style="padding:8px;text-align:right">Advance</th><th style="padding:8px;text-align:right">Penalty</th><th style="padding:8px;text-align:right">Paid</th><th style="padding:8px;text-align:right">Remaining</th><th style="padding:8px"></th></tr></thead><tbody>${(DB.employees||[]).length?(DB.employees||[]).map((e,i)=>{
    let bal=accEmpRemaining(e, today);
    let periodLabel=accEmpPayPeriod(e)==='Annual' ? 'Annual (P.A)<br><small>Monthly: '+accMoney(bal.monthlyEquiv)+'</small>' : accEmpPayPeriod(e)==='Daily' ? 'Daily' : 'Monthly';
    return `<tr><td style="padding:8px;font-weight:900">${e.staffNo||'-'}</td><td style="padding:8px">${accEmpName(e)}</td><td style="padding:8px">${e.idNo||'-'}</td><td style="padding:8px">${e.phone||''}</td><td style="padding:8px">${e.accountNo||'-'}</td><td style="padding:8px">${accEmpType(e)}</td><td style="padding:8px">${periodLabel}</td><td style="padding:8px;text-align:right">${accMoney(bal.expected)}</td><td style="padding:8px;text-align:right">${accMoney(bal.adv)}</td><td style="padding:8px;text-align:right">${accMoney(bal.pen)}</td><td style="padding:8px;text-align:right">${accMoney(bal.paid)}</td><td style="padding:8px;text-align:right;font-weight:900;background:#fef08a">${accEmpPayPeriod(e)==='Daily' ? 'Pay per day' : (bal.cleared ? '✅ Cleared<br><small>'+(bal.nextLabel||'Next Month')+': '+accMoney(bal.nextRemaining)+'</small>' : accMoney(bal.remaining))}${bal.reward?'<br><small style="color:#059669">+ Reward: '+accMoney(bal.reward)+'</small>':''}</td><td style="padding:8px"><button onclick="accEditEmployee(${i})">✏️ Edit</button> <button onclick="accDeleteEmployee(${i})">🗑️</button></td></tr>`;
  }).join(''):`<tr><td colspan="13" style="padding:12px;text-align:center">No employees yet.</td></tr>`}</tbody></table></div><p style="font-size:12px;color:#666">Remaining = Expected - Advance - Penalty - Salary Paid. Reward is bonus, does not reduce Remaining. For Annual, this is for THIS YEAR. For Monthly, for THIS MONTH. When cleared, Next Month / Next Year shows automatically.</p>`;
}
function accPayListHTML(from,to){
  let list=(DB.payroll||[]).filter(p=>accInRange(p.date||p.month,from,to)); let tot=list.reduce((a,p)=>a+accNum(p.amount??p.amt),0);
  return `<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#000;color:#fff"><th style="padding:8px;text-align:left">Date</th><th style="padding:8px;text-align:left">Employee</th><th style="padding:8px;text-align:left">Type</th><th style="padding:8px;text-align:left">Reason</th><th style="padding:8px;text-align:right">Amount</th><th style="padding:8px"></th></tr></thead><tbody>${list.length?list.map(p=>`<tr><td style="padding:8px">${(p.date||'').slice(0,10)}</td><td style="padding:8px">${p.employee||p.name||''}</td><td style="padding:8px">${p.type||''}</td><td style="padding:8px">${p.reason||''}</td><td style="padding:8px;text-align:right">${accMoney(p.amount??p.amt)}</td><td style="padding:8px"><button onclick="accDeletePayroll('${p.id}')">🗑️</button></td></tr>`).join(''):`<tr><td colspan="6" style="padding:12px;text-align:center">No payroll records in ${from} to ${to}.</td></tr>`}<tr style="background:#facc15;font-weight:900"><td colspan="4" style="padding:8px">TOTAL PAYROLL (${from} to ${to})</td><td style="padding:8px;text-align:right">${accMoney(tot)}</td><td></td></tr></tbody></table></div>`;
}
function accAddEmployee(){
  let staffNo=(document.getElementById('accEmpStaffNo')?.value||'').trim(), name=(document.getElementById('accEmpName')?.value||'').trim(), idNo=(document.getElementById('accEmpIdNo')?.value||'').trim(), phone=(document.getElementById('accEmpPhone')?.value||'').trim(), accountNo=(document.getElementById('accEmpAccount')?.value||'').trim(), role=(document.getElementById('accEmpRole')?.value||'').trim(), employment=document.getElementById('accEmpEmployment')?.value||'Permanent', payPeriod=document.getElementById('accEmpPayPeriod')?.value||'Monthly', pay=accNum(document.getElementById('accEmpPay')?.value), store=document.getElementById('accEmpStore')?.value||'';
  if(!staffNo) return alert('Enter Staff Number *');
  if(!name||!pay) return alert('Enter name + salary');
  if(!idNo) return alert('Enter ID Number *');
  if(!DB.employees) DB.employees=[];
  if(accEditEmpId){
    let e=(DB.employees||[]).find(x=>String(x.id)===String(accEditEmpId));
    if(e){ e.staffNo=staffNo; e.name=name; e.full=name; e.idNo=idNo; e.phone=phone; e.accountNo=accountNo; e.role=role; e.employment=employment; e.payPeriod=payPeriod; e.salary=pay; e.pay=pay; e.store=store; }
    accEditEmpId=null;
  } else {
    if((DB.employees||[]).some(x=>(x.staffNo||'')===staffNo)) return alert('Staff Number '+staffNo+' already exists');
    DB.employees.push({id:Date.now().toString(), staffNo, name, full:name, idNo, phone, accountNo, role, employment, payPeriod, salary:pay, pay:pay, store});
  }
  save(); accTab='payroll'; renderAccounts();
}
function accEditEmployee(i){ let e=(DB.employees||[])[i]; if(!e) return; if(!e.id) e.id=Date.now().toString()+i; accEditEmpId=e.id; accTab='payroll'; renderAccounts(); }
function accCancelEditEmp(){ accEditEmpId=null; accTab='payroll'; renderAccounts(); }
function accDeleteEmployee(i){ if(!confirm('Delete employee? Payroll history stays.'))return; DB.employees.splice(i,1); save(); renderAccounts(); }
function accSavePayroll(){
  let emp=document.getElementById('accPayEmp').value, type=document.getElementById('accPayType').value, amt=accNum(document.getElementById('accPayAmt').value), date=document.getElementById('accPayDate').value||accToday(), reason=document.getElementById('accPayReason').value.trim();
  if(!emp||emp=='Select Employee') return alert('Select employee'); if(!amt) return alert('Enter amount'); if((type=='Advance'||type=='Penalty'||type=='Deduction'||type=='Reward') && !reason) return alert('Reason is REQUIRED for Advance / Penalty / Reward');
  let e=(DB.employees||[]).find(x=>accEmpName(x)===emp);
  if(e && type==='Advance' && accEmpPayPeriod(e)==='Daily') return alert('❌ Daily employees cannot take Advance.\n'+accEmpName(e)+' is paid Daily — pay per day worked only.');
  if(!DB.payroll) DB.payroll=[]; DB.payroll.unshift({id:Date.now().toString(), employee:emp, name:emp, type, amount:amt, date, reason}); save(); accTab='payroll'; renderAccounts();
}
function accDeletePayroll(id){ if(!confirm('Delete payroll record?'))return; DB.payroll=(DB.payroll||[]).filter(p=>String(p.id)!==String(id)); save(); renderAccounts(); }
function accPrintEmployees(){
  let rows=(DB.employees||[]);
  let w=window.open('','_blank');
  w.document.write(`<html><head><title>Employees List - ${(DB.biz?.name||'')}</title><style>body{font-family:Arial;padding:16px;font-size:12px}table{width:100%;border-collapse:collapse}th{background:#111;color:#fff;padding:6px;text-align:left}td{padding:6px;border-bottom:1px solid #ddd}@media print{button{display:none}}</style></head><body><h2 style="text-align:center">${(DB.biz?.name||'')}</h2><h3 style="text-align:center">👨‍💼 Employees List — All Employees</h3><p style="text-align:center">Date: ${accToday()} | Total: ${rows.length}</p><table><thead><tr><th>Staff No</th><th>Name</th><th>ID No</th><th>Phone</th><th>Account No</th><th>Permanent / Casual</th><th>Payable</th><th style="text-align:right">Expected Salary</th><th>Store</th></tr></thead><tbody>${rows.length?rows.map(e=>`<tr><td><b>${e.staffNo||'-'}</b></td><td>${accEmpName(e)}</td><td>${e.idNo||'-'}</td><td>${e.phone||'-'}</td><td>${e.accountNo||'-'}</td><td>${accEmpType(e)}</td><td>${accEmpPayPeriod(e)==='Annual'?'Annual (P.A)':accEmpPayPeriod(e)}</td><td style="text-align:right">${accMoney(accEmpSalary(e))}</td><td>${e.store||''}</td></tr>`).join(''):`<tr><td colspan="9">No employees</td></tr>`}</tbody></table><div style="margin-top:20px;display:flex;justify-content:space-between"><span>Prepared By: __________</span><span>Checked By: __________</span></div><div style="text-align:center"><button onclick="window.print()" style="padding:10px 20px;background:#000;color:#fff;border:none;border-radius:8px">🖨️ Print Now</button></div></body></html>`);
  w.document.close();
}
function accPrintEmpPaymentReport(){
  let empName=document.getElementById('accPayReportEmp')?.value||'All';
  let from=document.getElementById('accPayrollFrom')?.value||'', to=document.getElementById('accPayrollTo')?.value||'';
  let emps=(DB.employees||[]);
  if(empName && empName!=='All' && empName!=='Select Employee'){
    let e=emps.find(x=>accEmpName(x)===empName);
    if(e) emps=[e];
  }
  let w=window.open('','_blank');
  let body='';
  emps.forEach(e=>{
    let list=(DB.payroll||[]).filter(p=>{
      if((p.employee||p.name||'')!==accEmpName(e)) return false;
      return accInRange(p.date||p.month, from, to);
    }).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
    let tot={Salary:0,Advance:0,Penalty:0,Deduction:0,Reward:0};
    list.forEach(p=>{ if(tot[p.type]!==undefined) tot[p.type]+=accNum(p.amount??p.amt); else tot[p.type]=accNum(p.amount??p.amt); });
    let net=tot.Salary+tot.Reward-tot.Advance-tot.Penalty-tot.Deduction;
    body+=`<h3 style="margin:16px 0 4px">${accEmpName(e)} — Staff: ${e.staffNo||'-'} | ID: ${e.idNo||'-'} | Phone: ${e.phone||'-'} | Account: ${e.accountNo||'-'}</h3><p style="margin:0">${accEmpType(e)} | ${accEmpPayPeriod(e)==='Annual'?'Annual (P.A)':accEmpPayPeriod(e)} | Expected: ${accMoney(accEmpSalary(e))}</p><p><b>Period: ${from||'...'} to ${to||'...'}</b> | Salary: ${accMoney(tot.Salary)} | Advance: ${accMoney(tot.Advance)} | Penalty/Deduction: ${accMoney(tot.Penalty+tot.Deduction)} | Reward: ${accMoney(tot.Reward)} | <b>Net Paid in Period: ${accMoney(net)}</b></p><table><thead><tr><th>Date</th><th>Type</th><th>Reason</th><th style="text-align:right">Amount</th></tr></thead><tbody>${list.length?list.map(p=>`<tr><td>${(p.date||'').slice(0,10)}</td><td>${p.type}</td><td>${p.reason||''}</td><td style="text-align:right">${accMoney(p.amount??p.amt)}</td></tr>`).join(''):`<tr><td colspan="4">No payments in this period</td></tr>`}</tbody></table>`;
  });
  w.document.write(`<html><head><title>Employee Payment Report - ${(DB.biz?.name||'')}</title><style>body{font-family:Arial;padding:16px;font-size:12px}table{width:100%;border-collapse:collapse;margin-bottom:12px}th{background:#111;color:#fff;padding:6px;text-align:left}td{padding:6px;border-bottom:1px solid #ddd}@media print{button{display:none}}</style></head><body><h2 style="text-align:center">${(DB.biz?.name||'')}</h2><h3 style="text-align:center">🧾 Employee Payment Report</h3><p style="text-align:center">Period: <b>${from||'...'} to ${to||'...'}</b> | Employee: <b>${empName}</b> | Date Printed: ${accToday()}</p>${body||'<p>No employees</p>'}<div style="margin-top:20px;display:flex;justify-content:space-between"><span>Prepared By: __________</span><span>Checked By: __________</span></div><div style="text-align:center"><button onclick="window.print()" style="padding:10px 20px;background:#000;color:#fff;border:none;border-radius:8px">🖨️ Print Now</button></div></body></html>`);
  w.document.close();
}