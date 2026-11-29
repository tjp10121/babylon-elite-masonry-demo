'use strict';
const $=id=>document.getElementById(id);
const db=window.supabase.createClient('https://yaordblxfncthpypcofz.supabase.co','sb_publishable_0tuI57JZm7fo7lDnn3rApg_Am3CkO7q');
const allowed='77608592-af6a-4676-bdf4-b7450b0325c5';
const statuses={new:'New',contacted:'Contacted',estimate_scheduled:'Estimate scheduled',estimate_sent:'Estimate sent',won:'Won',lost:'Lost'};
let leads=[],generation=0;
function notice(message,error=false){$('notice').textContent=message;$('notice').classList.toggle('error',error);}
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function formatDate(v){return v?new Date(v).toLocaleString(): 'Not yet';}
function options(select){Object.entries(statuses).forEach(([v,t])=>{const o=element('option','',t);o.value=v;select.append(o);});}
options($('filter'));
function render(){
 $('total').textContent=leads.length;$('new').textContent=leads.filter(l=>l.status==='new').length;$('won').textContent=leads.filter(l=>l.status==='won').length;
 const q=$('search').value.trim().toLowerCase(), f=$('filter').value;
 const shown=leads.filter(l=>(!f||l.status===f)&&[l.first_name,l.last_name,l.email,l.project_type,l.phone,l.message].join(' ').toLowerCase().includes(q));
 $('leads').replaceChildren();
 if(!shown.length){$('leads').append(element('p','muted','No matching leads.'));return;}
 for(const l of shown){
  const card=element('article','lead'),head=element('div','lead-head'),info=element('div');
  info.append(element('h3','',l.first_name+' '+l.last_name),element('div','muted',l.project_type+' · '+formatDate(l.created_at)));
  head.append(info,element('span','tag',statuses[l.status]||'Unknown'));card.append(head);
  const contacts=element('div','contacts');
  if(l.email&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(l.email)){const a=element('a','',l.email);a.href='mailto:'+encodeURIComponent(l.email);contacts.append(a);}else if(l.email)contacts.append(element('span','',l.email));
  if(l.phone){const a=element('a','','Call '+l.phone);a.href='tel:'+l.phone.replace(/[^+\d]/g,'');contacts.append(a);}
  card.append(contacts,element('p','description',l.message||'No additional project description.'));
  card.append(element('div','muted','Contacted: '+formatDate(l.contacted_at)+' · Reminder: '+formatDate(l.reminder_sent_at)));
  const row=element('div','status-row'),select=element('select');select.setAttribute('aria-label','Status for '+l.first_name+' '+l.last_name);options(select);select.value=l.status;
  const save=element('button','','Save status');save.disabled=true;select.onchange=()=>{save.disabled=select.value===l.status;};
  save.onclick=async()=>{save.disabled=true;select.disabled=true;const status=select.value;const patch={status};if(['contacted','estimate_scheduled','estimate_sent','won'].includes(status)&&!l.contacted_at)patch.contacted_at=new Date().toISOString();try{const {data,error}=await db.from('leads').update(patch).eq('id',l.id).select('id').single();if(error||!data)throw error||new Error('No row updated');await load();notice('Lead status saved.');}catch(e){notice('Could not save status. Please refresh and try again.',true);select.disabled=false;save.disabled=false;}};
  row.append(select,save);card.append(row);$('leads').append(card);
 }
}
async function load(){const g=++generation;notice('Loading leads…');const {data,error}=await db.from('leads').select('id,first_name,last_name,email,phone,project_type,message,created_at,status,contacted_at,reminder_sent_at').order('created_at',{ascending:false}).limit(1000);if(g!==generation)return;if(error){notice('Unable to load leads. Check your connection or permissions.',true);return;}leads=data||[];render();notice(leads.length===1000?'Showing the latest 1,000 leads.':'');}
async function sessionView(session){++generation;leads=[];$('leads').replaceChildren();$('dashboard').hidden=true;$('logout').hidden=true;$('login').hidden=false;if(!session){notice('');return;}if(session.user.id!==allowed){await db.auth.signOut();notice('This account is not authorized.',true);return;}$('login').hidden=true;$('logout').hidden=false;$('dashboard').hidden=false;await load();}
$('login-form').onsubmit=async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;notice('Signing in…');try{const {data,error}=await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});$('password').value='';if(error)throw error;await sessionView(data.session);}catch(e){notice('Sign-in failed. Check your email and password.',true);}finally{b.disabled=false;}};
$('logout').onclick=async()=>{const {error}=await db.auth.signOut();if(error){notice('Could not sign out. Please try again.',true);return;}await sessionView(null);};
$('search').oninput=render;$('filter').onchange=render;$('refresh').onclick=load;
db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'){++generation;leads=[];$('leads').replaceChildren();$('dashboard').hidden=true;$('logout').hidden=true;$('login').hidden=false;}});
db.auth.getSession().then(({data,error})=>{if(error)notice('Unable to restore session.',true);else sessionView(data.session);});
