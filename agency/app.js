'use strict';
const $=id=>document.getElementById(id);
const owner='77608592-af6a-4676-bdf4-b7450b0325c5';
let focusedMonitorClient=null;
let db,session=null,clients=[],monitors=[],checks=[],summaries=[],alerts=[],editingId=null,generation=0,busy=false;
function notice(s){$('notice').textContent=s;}
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;}
function date(v){return v?new Date(v).toLocaleString():'No reading';}
function latest(m){return summaries.find(c=>c.monitor_id===m.id&&c.checked_at)||null;}
function state(m){const c=latest(m);return !m.enabled?'paused':!c||Date.now()-Date.parse(c.checked_at)>(m.interval_minutes+3)*60000?'unknown':c.state;}
function label(s){return ({up:'Healthy',restricted:'Access restricted',redirect:'Redirect',down:'Failed check',unexpected:'Unexpected content',unknown:'Unknown / stale',paused:'Paused'})[s]||s;}
function guidance(s,c){if(s==='up')return 'Expected page returned successfully.';if(s==='restricted')return 'Check site password protection, authentication, or the configured URL.';if(s==='redirect')return 'Verify the redirect destination and canonical URL.';if(s==='unexpected')return 'Inspect the deployment; expected page content is missing.';if(s==='down')return c?.http_status===404?'Verify the route and most recent deployment.':'Review hosting logs, DNS, or network errors; confirm independently before declaring an outage.';return 'Wait for a fresh reading or check the monitoring scheduler.';}
function name(m){return clients.find(c=>c.id===m.client_id)?.name||'Client';}
function render(){
 $('clientCount').textContent=clients.length;
 const active=monitors.filter(m=>m.enabled&&!m.archived_at);
 $('healthyCount').textContent=active.filter(m=>state(m)==='up').length;
 $('issueCount').textContent=active.filter(m=>state(m)!=='up').length;
 const day=summaries.filter(c=>active.some(m=>m.id===c.monitor_id));const total=day.reduce((a,c)=>a+Number(c.total_24h),0),healthy=day.reduce((a,c)=>a+Number(c.healthy_24h),0);
 $('uptime').textContent=total?(100*healthy/total).toFixed(1)+'%':'—';
 $('monitors').replaceChildren();$('triage').replaceChildren();
 for(const m of monitors.filter(x=>!x.archived_at)){
 const c=latest(m),s=state(m),a=el('article','item'),head=el('div','row');head.append(el('h3','',name(m)+' · '+m.label),el('span','tag '+s,label(s)));a.append(head,el('div','muted',m.url),el('p','',c?(c.http_status?'HTTP '+c.http_status+' · ':'')+c.detail:'Awaiting first check'),el('small','', 'Last reading: '+date(c?.checked_at)));
 const b=el('button','','Request check');b.onclick=()=>request([m]);b.disabled=!m.enabled;a.append(el('div','bar'));const bar=a.lastChild;for(const x of checks.filter(x=>x.monitor_id===m.id).slice(0,36).reverse()){const v=el('span',x.state);v.title=date(x.checked_at)+' · '+label(x.state);bar.append(v);}a.append(b);a.append(stats(m));$('monitors').append(a);
 if(s!=='up'&&s!=='paused'){const t=el('div','item');t.append(el('h3','',name(m)+' · '+label(s)),el('p','muted',guidance(s,c)));$('triage').append(t);}
 }
 if(!monitors.some(m=>!m.archived_at))$('monitors').append(el('p','muted','No approved monitors.'));
 if(!$('triage').children.length)$('triage').append(el('p','muted',active.length?'No current issues detected.':'No active monitors.'));
 $('clientList').replaceChildren();for(const c of clients){const a=el('article','item');a.append(el('h3','',c.name),el('p','muted',c.website||'No website registered'),el('small','',monitors.filter(m=>m.client_id===c.id&&m.enabled&&!m.archived_at).length+' active monitors'));$('clientList').append(a);}
 renderLogs();renderManagement();renderAlerts();
}
function renderLogs(){const list=$('logList');list.replaceChildren();for(const c of checks.filter(x=>!$('errorsOnly').checked||x.state!=='up').slice(0,150)){const m=monitors.find(m=>m.id===c.monitor_id);const row=el('div','log');row.append(el('span','muted',date(c.checked_at)),el('strong',c.state,String(c.http_status??'—')),el('span','',(m?name(m)+' · '+m.label:'Monitor')+' — '+c.detail));list.append(row);}if(!list.children.length)list.append(el('p','muted','No matching checks.'));}
async function load(){if(!session||busy)return;busy=true;const g=++generation;try{const results=await Promise.all([db.from('agency_clients').select('*').order('name'),db.from('agency_monitors').select('*').order('label'),db.from('agency_checks').select('*').order('checked_at',{ascending:false}).limit(1000),db.rpc('agency_monitor_summary'),db.from('agency_alerts').select('*').order('created_at',{ascending:false}).limit(200)]);if(g!==generation||!session)return;for(const r of results)if(r.error)throw r.error;[clients,monitors,checks,summaries,alerts]=results.map(r=>r.data||[]);render();$('updated').textContent='Last refreshed '+new Date().toLocaleTimeString()+' · latest 1,000 checks';}catch(e){if(g===generation){notice('Could not refresh: '+(e.message||'Connection failed'));$('updated').textContent='Refresh failed — displayed readings may be stale';}}finally{busy=false;}}
async function request(ms){const ids=ms.filter(m=>m.enabled&&!m.archived_at).map(m=>m.id);if(!ids.length){notice('No enabled monitors.');return;}const {data,error}=await db.from('agency_monitors').update({requested_at:new Date().toISOString()}).in('id',ids).select('id');notice(error?'Request failed: '+error.message:data?.length?'Check requested. Refresh after one or two minutes.':'No monitors updated.');}
async function show(s){generation++;focusedMonitorClient=null;session=null;clients=[];monitors=[];checks=[];summaries=[];alerts=[];editingId=null;$('app').hidden=true;$('logout').hidden=true;$('login').hidden=false;for(const id of ['monitors','triage','logList','clientList','manageList','alertsList'])$(id).replaceChildren();if(!s)return;if(s.user.id!==owner){await db.auth.signOut();notice('This account is not authorized.');return;}session=s;$('login').hidden=true;$('logout').hidden=false;$('app').hidden=false;notice('');await load();}
function stats(m){
 const c=summaries.find(x=>x.monitor_id===m.id), box=el('div','stats');
 const total=Number(c?.total_24h||0),healthy=Number(c?.healthy_24h||0);
 for(const [title,value] of [['24h successful',total?(100*healthy/total).toFixed(1)+'%':'—'],['Last response',c?.response_ms!=null?c.response_ms+' ms':'—'],['24h average',c?.avg_ms_24h!=null?c.avg_ms_24h+' ms':'—']]){
  const d=el('div');d.append(el('small','',title),el('strong','',value));box.append(d);
 }return box;
}
function resetMonitorForm(){
 editingId=null;$('monitorForm').reset();$('monitorTitle').textContent='Add website monitor';$('saveMonitor').textContent='Add monitor';$('monitorClient').disabled=false;$('monitorUrl').disabled=false;$('cancelEdit').hidden=true;
}
function switchTab(tab){document.querySelector('[data-tab="'+tab+'"]').click();}
function editMonitor(m){
 editingId=m.id;$('monitorTitle').textContent='Edit monitor';$('monitorClient').value=m.client_id;$('monitorLabel').value=m.label;$('monitorUrl').value=m.url;$('monitorInterval').value=m.interval_minutes;$('monitorExpected').value=m.expected_text||'';$('monitorAlerts').checked=m.alerts_enabled;$('monitorClient').disabled=true;$('monitorUrl').disabled=true;$('saveMonitor').textContent='Save changes';$('cancelEdit').hidden=false;switchTab('manage');$('monitorForm').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function normalizeTarget(raw){
 const u=new URL(raw.trim());if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash||!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.netlify\.app\/$/.test(u.href))throw Error('Enter a direct HTTPS Netlify homepage, e.g. https://your-site.netlify.app/');return u.href;
}
async function saveMonitor(e){
 e.preventDefault();if(!session)return;const b=$('saveMonitor');b.disabled=true;
 try{
  const label=$('monitorLabel').value.trim();if(!label)throw Error('Enter a monitor name.');
  const values={label,expected_text:$('monitorExpected').value.trim()||null,interval_minutes:Number($('monitorInterval').value),alerts_enabled:$('monitorAlerts').checked};
  let result;if(editingId){result=await db.from('agency_monitors').update(values).eq('id',editingId).select('id').single();}
  else{result=await db.from('agency_monitors').insert({...values,client_id:$('monitorClient').value,url:normalizeTarget($('monitorUrl').value)}).select('id').single();}
  if(result.error)throw result.error;notice(editingId?'Monitor settings saved.':'Monitor added. First check will run automatically.');resetMonitorForm();await load();
 }catch(err){notice('Could not save monitor: '+err.message);}finally{b.disabled=false;}
}
async function updateMonitor(m,values,message){
 const {data,error}=await db.from('agency_monitors').update(values).eq('id',m.id).select('id').single();
 if(error||!data){notice('Monitor update failed: '+(error?.message||'Not found'));return;}
 if(editingId===m.id)resetMonitorForm();notice(message);await load();
}
function renderManagement(){
 const select=$('monitorClient'),selected=select.value;
 select.replaceChildren();for(const c of clients){const o=el('option','',c.name);o.value=c.id;select.append(o);}if(clients.some(c=>c.id===selected))select.value=selected;else if(editingId){const m=monitors.find(x=>x.id===editingId);if(m)select.value=m.client_id;}
 $('manageList').replaceChildren();if(focusedMonitorClient){const bar=el('div','row');const c=clients.find(x=>x.id===focusedMonitorClient);bar.append(el('strong','',c?'Showing monitors for '+c.name:'Selected business'));const reset=el('button','','Show all businesses');reset.onclick=()=>{focusedMonitorClient=null;renderManagement();};bar.append(reset);$('manageList').append(bar);}const scopedMonitors=monitors.filter(x=>!x.archived_at&&(!focusedMonitorClient||x.client_id===focusedMonitorClient));for(const m of scopedMonitors){
  const a=el('article','item'),head=el('div','row');head.append(el('h3','',name(m)+' · '+m.label),el('span','tag '+state(m),label(state(m))));a.append(head,el('p','muted',m.url+' · every '+m.interval_minutes+' min · alerts '+(m.alerts_enabled?'on':'off')),stats(m));
  const actions=el('div','actions');
  const edit=el('button','','Edit');edit.onclick=()=>editMonitor(m);
  const pause=el('button','',m.enabled?'Pause':'Resume');pause.onclick=()=>updateMonitor(m,m.enabled?{enabled:false}:{enabled:true,requested_at:new Date().toISOString()},m.enabled?'Monitoring paused.':'Monitoring resumed.');
  const run=el('button','','Check now');run.disabled=!m.enabled;run.onclick=()=>request([m]);
  const archive=el('button','danger','Remove');archive.onclick=()=>{if(window.confirm('Remove this monitor? Existing history will be retained, but future checks will stop.'))updateMonitor(m,{enabled:false,archived_at:new Date().toISOString()},'Monitor removed. History retained.');};
  actions.append(edit,pause,run,archive);a.append(actions);$('manageList').append(a);
 }if(!scopedMonitors.length)$('manageList').append(el('p','muted','No active or paused monitors for this view.'));
}
function renderAlerts(){
 const list=$('alertsList');list.replaceChildren();$('alertCount').textContent=alerts.filter(a=>!a.acknowledged).length||'';
 for(const a of alerts){const m=monitors.find(m=>m.id===a.monitor_id),item=el('article','alert'),head=el('div','row');head.append(el('strong',a.kind==='recovery'?'up':'danger',(a.kind==='recovery'?'Recovery':'Issue')+' · '+(m?name(m)+' / '+m.label:'Monitor')),el('small','',date(a.created_at)));item.append(head,el('p','',a.detail));
 if(!a.acknowledged){const b=el('button','','Acknowledge');b.onclick=async()=>{b.disabled=true;const {error}=await db.from('agency_alerts').update({acknowledged:true}).eq('id',a.id);if(error){notice(error.message);b.disabled=false;}else await load();};item.append(b);}else item.append(el('small','muted','Acknowledged'));list.append(item);}
 if(!list.children.length)list.append(el('p','muted','No issue or recovery alerts recorded yet.'));
}
document.addEventListener('agency:focus-client-monitors',e=>{focusedMonitorClient=e.detail?.clientId||null;if(focusedMonitorClient){$('monitorClient').value=focusedMonitorClient;}renderManagement();});
function init(){
 if(!window.supabase){notice('Unable to load authentication library. Reload the page.');return;}
 db=window.supabase.createClient('https://yaordblxfncthpypcofz.supabase.co','sb_publishable_0tuI57JZm7fo7lDnn3rApg_Am3CkO7q');
 $('loginForm').onsubmit=async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;notice('Signing in…');try{const {data,error}=await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});$('password').value='';if(error)throw error;await show(data.session);}catch(e){notice('Sign-in failed. Check your credentials.');}finally{b.disabled=false;}};
 $('logout').onclick=async()=>{const {error}=await db.auth.signOut();if(error)notice('Sign-out failed. Try again.');else{await show(null);notice('Signed out.');}};
 $('refresh').onclick=load;$('checkAll').onclick=()=>request(monitors);$('errorsOnly').onchange=renderLogs;
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('[data-page]').forEach(x=>x.hidden=x.id!==b.dataset.tab);});
 $('clientForm').onsubmit=async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;try{let website=$('clientSite').value.trim();if(website&&new URL(website).protocol!=='https:')throw Error('Use an HTTPS website URL.');const {error}=await db.from('agency_clients').insert({name:$('clientName').value.trim(),website:website||null});if(error)throw error;e.currentTarget.reset();notice('Client registered. Add its website under Monitors.');await load();}catch(e){notice('Could not add client: '+e.message);}finally{b.disabled=false;}};
 $('monitorForm').onsubmit=saveMonitor;$('cancelEdit').onclick=resetMonitorForm;
 db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')show(null);});
 db.auth.getSession().then(({data,error})=>error?notice('Unable to restore login.'):show(data.session));
 setInterval(()=>{if(session&&!document.hidden)load();},30000);
}
init();
