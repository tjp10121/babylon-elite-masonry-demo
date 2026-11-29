'use strict';
const $=id=>document.getElementById(id);
const owner='77608592-af6a-4676-bdf4-b7450b0325c5';
let db,session=null,clients=[],monitors=[],checks=[],generation=0,busy=false;
function notice(s){$('notice').textContent=s;}
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;}
function date(v){return v?new Date(v).toLocaleString():'No reading';}
function latest(m){return checks.find(c=>c.monitor_id===m.id);}
function state(m){const c=latest(m);return !m.enabled||!c||Date.now()-Date.parse(c.checked_at)>12*60000?'unknown':c.state;}
function label(s){return ({up:'Healthy',restricted:'Access restricted',redirect:'Redirect',down:'Failed check',unexpected:'Unexpected content',unknown:'Unknown / stale'})[s]||s;}
function guidance(s,c){if(s==='up')return 'Expected page returned successfully.';if(s==='restricted')return 'Check site password protection, authentication, or the configured URL.';if(s==='redirect')return 'Verify the redirect destination and canonical URL.';if(s==='unexpected')return 'Inspect the deployment; expected page content is missing.';if(s==='down')return c?.http_status===404?'Verify the route and most recent deployment.':'Review hosting logs, DNS, or network errors; confirm independently before declaring an outage.';return 'Wait for a fresh reading or check the monitoring scheduler.';}
function name(m){return clients.find(c=>c.id===m.client_id)?.name||'Client';}
function render(){
 $('clientCount').textContent=clients.length;
 const active=monitors.filter(m=>m.enabled);
 $('healthyCount').textContent=active.filter(m=>state(m)==='up').length;
 $('issueCount').textContent=active.filter(m=>state(m)!=='up').length;
 const day=checks.filter(c=>Date.now()-Date.parse(c.checked_at)<86400000);
 $('uptime').textContent=day.length?((day.filter(c=>c.state==='up').length/day.length)*100).toFixed(1)+'%':'—';
 $('monitors').replaceChildren();$('triage').replaceChildren();
 for(const m of monitors){
 const c=latest(m),s=state(m),a=el('article','item'),head=el('div','row');head.append(el('h3','',name(m)+' · '+m.label),el('span','tag '+s,label(s)));a.append(head,el('div','muted',m.url),el('p','',c?(c.http_status?'HTTP '+c.http_status+' · ':'')+c.detail:'Awaiting first check'),el('small','', 'Last reading: '+date(c?.checked_at)));
 const b=el('button','','Request check');b.onclick=()=>request([m]);b.disabled=!m.enabled;a.append(el('div','bar'));const bar=a.lastChild;for(const x of checks.filter(x=>x.monitor_id===m.id).slice(0,36).reverse()){const v=el('span',x.state);v.title=date(x.checked_at)+' · '+label(x.state);bar.append(v);}a.append(b);$('monitors').append(a);
 if(s!=='up'){const t=el('div','item');t.append(el('h3','',name(m)+' · '+label(s)),el('p','muted',guidance(s,c)));$('triage').append(t);}
 }
 if(!monitors.length)$('monitors').append(el('p','muted','No approved monitors.'));
 if(!$('triage').children.length)$('triage').append(el('p','muted',active.length?'No current issues detected.':'No active monitors.'));
 $('clientList').replaceChildren();for(const c of clients){const a=el('article','item');a.append(el('h3','',c.name),el('p','muted',c.website||'No website registered'),el('small','',monitors.filter(m=>m.client_id===c.id&&m.enabled).length+' active monitors'));$('clientList').append(a);}
 renderLogs();
}
function renderLogs(){const list=$('logList');list.replaceChildren();for(const c of checks.filter(x=>!$('errorsOnly').checked||x.state!=='up').slice(0,150)){const m=monitors.find(m=>m.id===c.monitor_id);const row=el('div','log');row.append(el('span','muted',date(c.checked_at)),el('strong',c.state,String(c.http_status??'—')),el('span','',(m?name(m)+' · '+m.label:'Monitor')+' — '+c.detail));list.append(row);}if(!list.children.length)list.append(el('p','muted','No matching checks.'));}
async function load(){if(!session||busy)return;busy=true;const g=++generation;try{const results=await Promise.all([db.from('agency_clients').select('*').order('name'),db.from('agency_monitors').select('*').order('label'),db.from('agency_checks').select('*').order('checked_at',{ascending:false}).limit(1000)]);if(g!==generation||!session)return;for(const r of results)if(r.error)throw r.error;[clients,monitors,checks]=results.map(r=>r.data||[]);render();$('updated').textContent='Last refreshed '+new Date().toLocaleTimeString()+' · latest 1,000 checks';}catch(e){if(g===generation){notice('Could not refresh: '+(e.message||'Connection failed'));$('updated').textContent='Refresh failed — displayed readings may be stale';}}finally{busy=false;}}
async function request(ms){const ids=ms.filter(m=>m.enabled).map(m=>m.id);if(!ids.length){notice('No enabled monitors.');return;}const {data,error}=await db.from('agency_monitors').update({requested_at:new Date().toISOString()}).in('id',ids).select('id');notice(error?'Request failed: '+error.message:data?.length?'Check requested. Refresh after one or two minutes.':'No monitors updated.');}
async function show(s){generation++;session=null;clients=[];monitors=[];checks=[];$('app').hidden=true;$('logout').hidden=true;$('login').hidden=false;for(const id of ['monitors','triage','logList','clientList'])$(id).replaceChildren();if(!s)return;if(s.user.id!==owner){await db.auth.signOut();notice('This account is not authorized.');return;}session=s;$('login').hidden=true;$('logout').hidden=false;$('app').hidden=false;notice('');await load();}
function init(){
 if(!window.supabase){notice('Unable to load authentication library. Reload the page.');return;}
 db=window.supabase.createClient('https://yaordblxfncthpypcofz.supabase.co','sb_publishable_0tuI57JZm7fo7lDnn3rApg_Am3CkO7q');
 $('loginForm').onsubmit=async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;notice('Signing in…');try{const {data,error}=await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});$('password').value='';if(error)throw error;await show(data.session);}catch(e){notice('Sign-in failed. Check your credentials.');}finally{b.disabled=false;}};
 $('logout').onclick=async()=>{const {error}=await db.auth.signOut();if(error)notice('Sign-out failed. Try again.');else{await show(null);notice('Signed out.');}};
 $('refresh').onclick=load;$('checkAll').onclick=()=>request(monitors);$('errorsOnly').onchange=renderLogs;
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('[data-page]').forEach(x=>x.hidden=x.id!==b.dataset.tab);});
 $('clientForm').onsubmit=async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;try{let website=$('clientSite').value.trim();if(website&&new URL(website).protocol!=='https:')throw Error('Use an HTTPS website URL.');const {error}=await db.from('agency_clients').insert({name:$('clientName').value.trim(),website:website||null});if(error)throw error;e.currentTarget.reset();notice('Client registered. Monitoring requires server-side configuration.');await load();}catch(e){notice('Could not add client: '+e.message);}finally{b.disabled=false;}};
 db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')show(null);});
 db.auth.getSession().then(({data,error})=>error?notice('Unable to restore login.'):show(data.session));
 setInterval(()=>{if(session&&!document.hidden)load();},30000);
}
init();
