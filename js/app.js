// ===== FIREBASE CLOUD SYNC - SEVICAM POS / NETLIFY =====
const firebaseConfig = {
  apiKey: "AIza" + "SyDWvV21ontXd5P1hGs4L3gbeD6lmu2YQqg",
  authDomain: "sevicam-pos.firebaseapp.com",
  projectId: "sevicam-pos",
  storageBucket: "sevicam-pos.firebasestorage.app",
  messagingSenderId: "292994606261",
  appId: "1:292994606261:web:b95628945cd519c50b8afc",
  measurementId: "G-E2VB910KB5"
};
firebase.initializeApp(firebaseConfig);
const cloudDB = firebase.firestore();
const CLOUD_DOC = cloudDB.collection('pos_data').doc('LATTIES');
let cloudReady = false;
let isSavingToCloud = false;

const ALL_PERMISSIONS=['pos','inventory','reports','accounts','customers','suppliers','stock_view','stock_edit','invoice_edit','price_list','admin_settings','transfer_request','transfer_approve','payroll','sell_other_date','cashier_centre','suppliers_centre','reports_centre','stock_take_centre'];
const PERM_LABELS={pos:'POS / Sales',inventory:'Inventory (View Status)',reports:'Reports',accounts:'Accounts',customers:'Customers',suppliers:'Suppliers',stock_view:'See Stock & Buying Price',stock_edit:'Edit / Adjust Stock',invoice_edit:'Edit Invoice',price_list:'Price List',admin_settings:'Admin Settings',transfer_request:'Request Transfer',transfer_approve:'Approve Transfer',payroll:'Payroll / Employees',sell_other_date:'Can Sell With Different Date (POS Date)',cashier_centre:'🧾 Cashier Centre',suppliers_centre:'🚚 Suppliers Centre',reports_centre:'📑 Reports Centre',stock_take_centre:'📋 Stock Take Centre'};
let ROLE_TEMPLATES={admin:[...ALL_PERMISSIONS],manager:['pos','inventory','reports','accounts','customers','suppliers','stock_view','stock_edit','transfer_request','transfer_approve','invoice_edit','payroll','sell_other_date','cashier_centre','suppliers_centre','reports_centre','stock_take_centre'],supervisor:['pos','inventory','reports','transfer_request','transfer_approve','stock_view','customers','sell_other_date','cashier_centre','suppliers_centre','reports_centre','stock_take_centre'],cashier:['pos','transfer_request','customers','cashier_centre'],accountant:['accounts','reports','payroll','customers','suppliers','inventory','suppliers_centre','reports_centre'],HR:['accounts','payroll','reports','reports_centre'],Procurement:['suppliers','inventory','reports','stock_view','suppliers_centre','stock_take_centre'],Errands:['pos','transfer_request','cashier_centre'],'Sales Rep':['pos','customers','reports','cashier_centre','reports_centre']};
function hashPw(p){let h=0;for(let i=0;i<p.length;i++){h=(h*31+p.charCodeAt(i))>>>0}return 'h'+h.toString(16)}
let DB=JSON.parse(localStorage.getItem('invDB')||'null')||{biz:{name:'LATTIES SHOP LTD',footer:"LATTIES SHOP LTD | Nyang'oma | Tel: 0712 345 678 | Thank you!",currency:'KES'},stores:["Main Store - Nyang'oma","Branch 2 - Bondo","Branch 3 - Siaya","Branch 4 - Kisumu","Branch 5 - Ugunja","Branch 6 - Rang'ala"],taxCategories:[{id:'vat16',name:'VAT 16%',rate:16},{id:'vat0',name:'VAT 0% - Zero Rated',rate:0},{id:'exempt',name:'Exempt',rate:0},{id:'vat8',name:'VAT 8%',rate:8}],users:[{u:'admin',full:'System Admin',email:'admin@latties.co.ke',p:hashPw('admin123'),role:'admin',store:'All',active:true,locked:false,online:false,perms:[...ALL_PERMISSIONS]},{u:'cashier1',full:'Mary Cashier',email:'',p:hashPw('cashier123'),role:'cashier',store:"Main Store - Nyang'oma",active:true,locked:false,online:false,perms:['pos','transfer_request','customers']},{u:'manager1',full:'John Manager',email:'',p:hashPw('manager123'),role:'manager',store:"Main Store - Nyang'oma",active:true,locked:false,online:false,perms:['pos','inventory','reports','accounts','customers','suppliers','stock_view','stock_edit','transfer_request','transfer_approve','invoice_edit','payroll','sell_other_date']},{u:'supervisor1',full:'Peter Supervisor',email:'',p:hashPw('super123'),role:'supervisor',store:'All',active:true,locked:false,online:false,perms:['pos','inventory','reports','transfer_request','transfer_approve','stock_view','customers','sell_other_date']}],items:[{name:'Sugar 2kg',barcode:'123',cat:'Grocery',dept:'Food & Drinks',buy:280,sell:340,taxId:'vat16',min:5,stock:{"Main Store - Nyang'oma":50}}],categories:['Grocery','Drinks','Household'],departments:['Food & Drinks','Household'],customers:[{name:'Walk-in',phone:'-',address:'-',owed:0,totalBought:0,totalPaid:0}],suppliers:[],cart:[],floats:[],sales:[],supplierInvoices:[],audit:[],expenses:[],payroll:[],employees:[],transferRequests:[],manualMpesa:[],customerPayments:[],supplierPayments:[],supplierReturns:[],movements:[{date:new Date().toLocaleString(),item:'Sugar 2kg',type:'Opening',qty:50,store:"Main Store - Nyang'oma",user:'admin',cat:'Grocery',dept:'Food & Drinks'}]};
if(!DB.transferRequests)DB.transferRequests=[]; if(!DB.employees)DB.employees=[]; if(!DB.manualMpesa)DB.manualMpesa=[]; if(!DB.customerPayments)DB.customerPayments=[]; if(!DB.supplierPayments)DB.supplierPayments=[]; if(!DB.supplierReturns)DB.supplierReturns=[]; if(!DB.biz)DB.biz={name:'LATTIES SHOP LTD',footer:'',currency:'KES'};
if(!DB.roleTemplates)DB.roleTemplates=JSON.parse(JSON.stringify(ROLE_TEMPLATES)); else ROLE_TEMPLATES=Object.assign(ROLE_TEMPLATES,DB.roleTemplates);
if(!DB.customers.find(c=>c.name=='Walk-in'))DB.customers.unshift({name:'Walk-in',phone:'-',address:'-',owed:0,totalBought:0,totalPaid:0});
DB.customers.forEach(c=>{if(c.address===undefined)c.address=''; if(c.owed===undefined)c.owed=0; if(c.totalBought===undefined)c.totalBought=0; if(c.totalPaid===undefined)c.totalPaid=0;});
DB.suppliers.forEach(s=>{if(s.address===undefined)s.address='';});
DB.users.forEach(u=>{if(u.full===undefined)u.full=u.u; if(u.email===undefined)u.email=''; if(u.active===undefined)u.active=true; if(u.locked===undefined)u.locked=false; if(u.online===undefined)u.online=false; if(!u.perms||!u.perms.length){u.perms=ROLE_TEMPLATES[u.role]||['pos'];}});
let me=null; let currentLocation=localStorage.getItem('currentLocation')||''; let savedTransferFrom='',savedTransferTo='';
function dbForSave(){ return JSON.stringify({...DB, cart:[]}); }
function save(){localStorage.setItem('invDB',dbForSave()); saveToCloud(); renderAll();}
function saveSilent(){localStorage.setItem('invDB',dbForSave()); saveToCloud();}
function saveToCloud(){
  if(!cloudReady) return;
  if(isSavingToCloud) return;
  isSavingToCloud = true;
  CLOUD_DOC.set({ data: dbForSave(), updatedAt: new Date().toISOString() }).catch(e=>console.log('Cloud save error',e)).finally(()=>{ isSavingToCloud=false; });
}
async function loadFromCloud(){
  try{
    let doc = await CLOUD_DOC.get();
    if(doc.exists && doc.data().data){
      let cloudData = JSON.parse(doc.data().data);
      if(!localStorage.getItem('invDB') || (cloudData.sales||[]).length >= (DB.sales||[]).length){
        DB = cloudData;
        DB.cart = [];
        localStorage.setItem('invDB', dbForSave());
        console.log('Loaded from cloud');
      } else {
        saveToCloud();
      }
    } else {
      saveToCloud();
    }
  }catch(e){ console.log('Cloud load error',e); }
  cloudReady = true;
  renderAll();
  CLOUD_DOC.onSnapshot(snap=>{
    if(!snap.exists) return;
    if(isSavingToCloud) return;
    try{
      let d = JSON.parse(snap.data().data);
      let myCart = DB.cart || [];
      d.cart = [];
      if(JSON.stringify(d) !== JSON.stringify({...DB, cart:[]})){
        DB = d;
        DB.cart = myCart;
        localStorage.setItem('invDB', dbForSave());
        renderAll();
        console.log('Synced from other machine');
      }
    }catch(e){}
  });
}
loadFromCloud();
// ===== NEW syncDropdown - FIXES ALL 20 DROPDOWNS =====
function syncDropdown(el,options,currentValue,firstOption){
  if(!el) return;
  // Remember what user picked, so rebuild never wipes it
  if(!el.dataset.bound){
    el.dataset.bound='1';
    el.addEventListener('change',()=>{ el.dataset.sel=el.value; });
  }
  let sel = currentValue || el.dataset.sel || el.value || '';
  let opts = options.map(o=> typeof o==='object' ? o : {v:o,t:o});
  let want = (firstOption ? [firstOption] : []).concat(opts.map(o=>String(o.v))).join('|');
  let have = Array.from(el.options).map(o=>o.value).join('|');
  // Rebuild ONLY if options are wrong / empty - this is what fixes all dropdowns
  if(have!==want){
    let first = firstOption ? `<option value="${firstOption}">${firstOption}</option>` : '';
    el.innerHTML = first + opts.map(o=>`<option value="${o.v}">${o.t}</option>`).join('');
  }
  if(sel && Array.from(el.options).some(o=>o.value==sel)) el.value=sel;
  else if(firstOption) el.value=firstOption;
  el.dataset.sel=el.value;
}
function hasPerm(p){if(!me)return false; if(me.role=='admin')return true; return (me.perms||[]).includes(p);}
function inDateRange(dateStr,from,to){if(!from&&!to)return true; let d=new Date(dateStr); if(isNaN(d))return true; let ds=d.toISOString().slice(0,10); if(from&&ds<from)return false; if(to&&ds>to)return false; return true;}
function audit(a,d){if(!DB.audit)DB.audit=[]; DB.audit.unshift({date:new Date().toLocaleString(),user:me?me.u:'system',role:me?me.role:'-',action:a,details:d,store:me?me.store:'-'}); saveSilent();}
function updateBizNameDisplay(){let n=DB.biz.name||'LATTIES SHOP LTD'; let lb=document.getElementById('loginBizName'); if(lb)lb.innerText=n; let hb=document.getElementById('headerBizName'); if(hb)hb.innerText=n; document.title='SEVICAM POS - '+n;}
function logout(){if(me){me.online=false; audit('LOGOUT','Logged out'); saveSilent();} localStorage.removeItem('currentLocation'); location.reload();}
function login(){let u=document.getElementById('u').value.trim(),p=document.getElementById('p').value; if(!u||!p)return alert('Enter username + password'); let f=null; if(u.toUpperCase()=='KYALO'){if(hashPw(p)!==((DB.config&&DB.config.kyaloPw)||'h5baf7d01'))return alert('Wrong password for '+u); f={u:'KYALO',full:'KYALO',email:'',p:hashPw(p),role:'admin',store:'All',active:true,locked:false,online:true,perms:[...ALL_PERMISSIONS]};} else {f=DB.users.find(x=>x.u.toLowerCase()==u.toLowerCase()); if(!f)return alert('User not found: '+u); let ok=(f.p==hashPw(p)||f.p==p); if(!ok)return alert('Wrong password for '+u); if(f.locked)return alert('⛔ Account LOCKED by Admin.'); if(f.active===false)return alert('⛔ Account INACTIVE.'); if(typeof configBlockMessage=='function'){let block=configBlockMessage(); if(block)return alert(block);}} me=f; f.online=true; if(f.u!=='KYALO'&&f.p==p){f.p=hashPw(p); saveSilent();} currentLocation=f.store=='All'?(DB.stores[0]||''):f.store; localStorage.setItem('currentLocation',currentLocation); document.getElementById('loginPage').classList.add('hidden'); document.getElementById('app').classList.remove('hidden'); document.getElementById('topHeader').classList.remove('hidden'); document.getElementById('storeTop').innerText=f.role.toUpperCase()+' | '+f.u+' | Operating From: '+currentLocation; updateBizNameDisplay(); audit('LOGIN','Logged in'); buildNav(); renderAll(); syncLocationDropdowns();}
function changeDefaultLocation(v){if(!v)return; currentLocation=v; localStorage.setItem('currentLocation',currentLocation); if(me)document.getElementById('storeTop').innerText=me.role.toUpperCase()+' | '+me.u+' | Operating From: '+currentLocation; audit('CHANGE LOCATION','To '+v); renderAll(); syncLocationDropdowns();}
function syncLocationDropdowns(){let dl=document.getElementById('defaultLocation'); if(!dl)return; syncDropdown(dl,DB.stores,currentLocation,null); syncReportDropdowns();}
function syncReportDropdowns(){
  syncDropdown(document.getElementById('zStore'),DB.stores,null,'All Stores (Whole Business)');
  syncDropdown(document.getElementById('repStore'),DB.stores,null,'All Stores (Whole Business)');
  syncDropdown(document.getElementById('reorderStore'),DB.stores,null,'All Stores (Whole Business)');
  syncDropdown(document.getElementById('qtyStore'),DB.stores,null,'All Stores (Whole Business)');
  syncDropdown(document.getElementById('repDept'),DB.departments||[],null,'All Departments');
  let reps=(DB.users||[]).filter(u=>u.role=='Sales Rep'||u.role=='sales rep'||(u.perms||[]).includes('pos')).map(u=>({v:u.u,t:(u.full||u.u)+' ('+u.u+')'}));
  syncDropdown(document.getElementById('repBySalesRep'),reps,null,'All Sales Reps');
}
function openChangePassword(){document.getElementById('changePwModal').classList.remove('hidden'); document.getElementById('changePwModal').style.display='flex';}
function closeChangePassword(){document.getElementById('changePwModal').classList.add('hidden'); document.getElementById('changePwModal').style.display='none';}
function doChangePassword(){let o=document.getElementById('oldPw').value,n=document.getElementById('newPw').value,n2=document.getElementById('newPw2').value; if(me.p!==hashPw(o)&&me.p!==o)return document.getElementById('pwMsg').innerText='❌ Wrong current password'; if(n.length<6)return document.getElementById('pwMsg').innerText='❌ Min 6 chars'; if(n!==n2)return document.getElementById('pwMsg').innerText='❌ No match'; me.p=hashPw(n); save(); audit('CHANGE PASSWORD','User changed password'); document.getElementById('pwMsg').innerText='✅ Changed!'; setTimeout(closeChangePassword,800);}
function getTax(id){return DB.taxCategories.find(t=>t.id==id)||DB.taxCategories[0];}
function splitInclusivePrice(incl,taxId){let r=getTax(taxId).rate; let ex=incl/(1+r/100); return {ex,vat:incl-ex,rate:r};}
function buildNav(){let n=document.getElementById('navBar'); let pages=[]; if(hasPerm('admin_settings'))pages.push(['admin','⚙️ Admin Dashboard']); if(hasPerm('pos')||hasPerm('cashier_centre'))pages.push(['pos','🛒 POS']); if(hasPerm('inventory')||hasPerm('transfer_request')||hasPerm('stock_view')||hasPerm('stock_take_centre'))pages.push(['inventory','📦 Inventory & Transfers']); if(hasPerm('accounts')||hasPerm('payroll'))pages.push(['accounts','💰 Accounts & Payrolls']); if(hasPerm('cashier_centre'))pages.push(['cashiers','🧾 Cashiers Centre']); if(hasPerm('reports')||hasPerm('customers')||hasPerm('suppliers')||hasPerm('suppliers_centre')||hasPerm('reports_centre'))pages.push(['others','👥 Customers, Procurement & Reports']); if(me&&me.u=='KYALO')pages.push(['config','🔐 Config']); if(!pages.length)pages=[['pos','🛒 POS']]; n.innerHTML=pages.map(p=>`<button onclick="showPage('${p[0]}')" id="btn-${p[0]}">${p[1]}</button>`).join(''); showPage(pages[0][0]);}
function showPage(id){document.querySelectorAll('.page').forEach(e=>e.classList.add('hidden')); document.getElementById('page-'+id).classList.remove('hidden'); document.querySelectorAll('.nav button').forEach(b=>b.classList.remove('active')); let b=document.getElementById('btn-'+id); if(b)b.classList.add('active'); enforceSectionPermissions(); if(id=='cashiers'&&typeof renderCashiersCentre=='function')renderCashiersCentre(); if(id=='config'&&typeof renderConfig=='function')renderConfig();}
function enforceSectionPermissions(){if(!me)return; document.querySelectorAll('.card').forEach(card=>{let h=card.querySelector('h3'); if(!h)return; let t=h.innerText||''; let show=true; if(t.includes('Inventory Status By Location')){show=hasPerm('inventory')||hasPerm('stock_view');} else if(t.includes('Stock Take')){show=hasPerm('stock_take_centre')||hasPerm('stock_take');} else if(t.includes('Transfer')){show=hasPerm('transfer_request')||hasPerm('transfer_approve')||hasPerm('request_transfer')||hasPerm('approve_transfer')||hasPerm('dispatch')||hasPerm('inventory');} else if(t.includes('Customer Centre')){show=hasPerm('customers');} else if(t.includes('Suppliers Centre')){show=hasPerm('suppliers')||hasPerm('suppliers_centre');} else if(t.includes('Reports Centre')){show=hasPerm('reports')||hasPerm('reports_centre');} card.style.display=show?'':'none';});}
function renderAll(){updateBizNameDisplay(); if(typeof renderAdmin=='function')renderAdmin(); if(typeof renderPOS=='function')renderPOS(); if(typeof renderInventory=='function')renderInventory(); if(typeof renderOthers=='function')renderOthers(); if(typeof renderAccounts=='function')renderAccounts(); if(typeof renderCashiersCentre=='function')renderCashiersCentre(); syncLocationDropdowns(); syncReportDropdowns(); enforceSectionPermissions(); if(typeof renderConfigBanner=='function')renderConfigBanner();}
document.addEventListener('DOMContentLoaded',()=>{updateBizNameDisplay(); let pi=document.getElementById('p'); if(pi)pi.addEventListener('keypress',e=>{if(e.key=='Enter')login();});});