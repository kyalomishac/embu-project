// ===== CONFIG - KYALO ONLY - SEVICAM ERP =====
function ensureConfig(){
  if(!DB.config) DB.config={start:'',end:'',amount:'',shutdown:false};
  return DB.config;
}
function configDaysLeft(){
  let c=ensureConfig();
  if(!c.end) return null;
  let today=new Date(); today.setHours(0,0,0,0);
  let end=new Date(c.end+'T00:00:00');
  return Math.round((end-today)/86400000);
}
function configBlockMessage(){
  let c=ensureConfig();
  if(c.shutdown) return 'System is closed, contact system administrator';
  let days=configDaysLeft();
  if(days!==null && days<0) return 'Your financial period has expired, kindly make your subscription';
  return '';
}
function renderConfigBanner(){
  let el=document.getElementById('configBanner');
  if(!el) return;
  let c=ensureConfig();
  let days=configDaysLeft();
  if(me && me.u!=='KYALO' && c.shutdown){
    el.innerText='System is closed, contact system administrator';
    el.classList.remove('hidden');
    return;
  }
  if(me && me.u!=='KYALO' && days!==null && days<0){
    el.innerText='Your financial period has expired, kindly make your subscription';
    el.classList.remove('hidden');
    return;
  }
  if(days===null || days>7 || days<0){
    el.classList.add('hidden');
    el.innerText='';
    return;
  }
  let endText=new Date(c.end+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
  let amt=c.amount ? Number(c.amount).toLocaleString() : '.....';
  el.innerText='Your current financial period and hosting subscription for SEVICAM ERP will expire in '+days+(days==1?' day':' days')+', on '+endText+'. To avoid any interruption to your service, please complete your renewal payment of Ksh '+amt+' before then.';
  el.classList.remove('hidden');
}
function renderConfig(){
  if(!me || me.u!=='KYALO') return;
  let c=ensureConfig();
  document.getElementById('cfgStart').value=c.start||'';
  document.getElementById('cfgEnd').value=c.end||'';
  document.getElementById('cfgAmount').value=c.amount||'';
  let days=configDaysLeft();
  let status='Status: '+(c.shutdown?'⛔ SHUTDOWN':'✅ OPEN');
  if(c.start||c.end) status+=' | Period: '+(c.start||'-')+' to '+(c.end||'-');
  if(days!==null) status+=' | Days left: '+days;
  if(c.amount) status+=' | Renewal: Ksh '+Number(c.amount).toLocaleString();
  document.getElementById('cfgStatus').innerText=status;
  document.getElementById('cfgShutdownBtn').innerText=c.shutdown?'✅ Open System':'⛔ Shutdown System';
  renderConfigBanner();
}
function configSave(){
  if(!me || me.u!=='KYALO') return alert('Config is for KYALO only');
  let c=ensureConfig();
  c.start=document.getElementById('cfgStart').value;
  c.end=document.getElementById('cfgEnd').value;
  c.amount=document.getElementById('cfgAmount').value;
  if(c.start && c.end && c.end<c.start) return alert('End date cannot be before start date');
  save();
  renderConfig();
  document.getElementById('cfgMsg').innerText='✅ Config saved!';
}
function configExtend7(){
  if(!me || me.u!=='KYALO') return alert('Config is for KYALO only');
  let c=ensureConfig();
  let today=new Date(); today.setHours(0,0,0,0);
  let base=c.end ? new Date(c.end+'T00:00:00') : today;
  if(base<today) base=today;
  base.setDate(base.getDate()+7);
  c.end=base.toISOString().slice(0,10);
  document.getElementById('cfgEnd').value=c.end;
  save();
  renderConfig();
  document.getElementById('cfgMsg').innerText='✅ Extended +7 days to '+c.end;
}
function configShutdownToggle(){
  if(!me || me.u!=='KYALO') return alert('Config is for KYALO only');
  let c=ensureConfig();
  if(!confirm(c.shutdown?'Open system for all users?':'Shutdown system for all users except KYALO?')) return;
  c.shutdown=!c.shutdown;
  save();
  renderConfig();
  document.getElementById('cfgMsg').innerText=c.shutdown?'⛔ System shutdown!':'✅ System opened!';
}
function configChangeKyaloPassword(){
  if(!me || me.u!=='KYALO') return alert('Config is for KYALO only');
  let c=ensureConfig();
  let oldPw=document.getElementById('cfgOldPw').value;
  let newPw=document.getElementById('cfgNewPw').value;
  let newPw2=document.getElementById('cfgNewPw2').value;
  if(hashPw(oldPw)!==(c.kyaloPw||'h5baf7d01')) return alert('Wrong current KYALO password');
  if(newPw.length<8) return alert('New password minimum 8 characters');
  if(newPw!==newPw2) return alert('New passwords do not match');
  if(!confirm('Change KYALO password? Old password will stop working.')) return;
  c.kyaloPw=hashPw(newPw);
  save();
  document.getElementById('cfgOldPw').value='';
  document.getElementById('cfgNewPw').value='';
  document.getElementById('cfgNewPw2').value='';
  document.getElementById('cfgMsg').innerText='✅ KYALO password changed! Use new password next login.';
}