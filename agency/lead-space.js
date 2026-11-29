(() => {
'use strict';
const $=id=>document.getElementById(id), page=$('leadspace'), canvas=$('spaceCanvas'), ctx=canvas.getContext('2d');
const statusNames={new:'New',contacted:'Contacted',estimate_scheduled:'Estimate scheduled',estimate_sent:'Estimate sent',won:'Won',lost:'Lost'};
const colors={new:'#65adff',contacted:'#42ddca',estimate_scheduled:'#ffc66b',estimate_sent:'#ba9dff',won:'#65df9a',lost:'#f48292'};
const branches=[
 {key:'project_type',name:'Requested service',color:'#52d8ff',offset:[2.35,.9,.1]},
 {key:'message',name:'Project details',color:'#a9a0ff',offset:[-2.35,.9,.1]},
 {key:'status',name:'Lead status',color:'#70e2a0',offset:[0,-1.85,1.25]},
 {key:'email',name:'Email',color:'#f9b76d',offset:[.2,.85,2.2]},
 {key:'phone',name:'Phone',color:'#ff8ca9',offset:[.2,.85,-2.2]},
 {key:'created_at',name:'Received',color:'#8da8c8',offset:[0,2.25,-.25]}
];
let rows=[],nodes=[],centers=new Map(),hits=[],selected=null,selectedKey=null,pageIndex=0,total=0,serial=0,loading=false,loaded=false,needsReload=false;
let yaw=.55,pitch=.3,distance=25,target=[0,0,0],goalTarget=[0,0,0],goalDistance=25,frame=0,drag=null,points=new Map(),pinch=null,showLabels=true,autoOrbit=false;
const PAGE_SIZE=24;
let planeClients=[],planeSources=[],activeClient=null,activeSource=null,registrySerial=0,registryLoading=false;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const fmtDate=v=>v?new Date(v).toLocaleString():'Not recorded';
const fullName=r=>[r.first_name,r.last_name].filter(Boolean).join(' ')||'Unnamed lead';
const value=(r,k)=>k==='status'?(statusNames[r.status]||r.status||'Unknown'):k==='created_at'||k==='contacted_at'||k==='reminder_sent_at'?fmtDate(r[k]):String(r[k]||'Not provided');
const short=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const isActive=()=>!page.hidden&&!$('app').hidden&&typeof session!=='undefined'&&session?.user?.id===owner;
function info(s){$('spaceNotice').textContent=s;}
function clearPlane(){
 serial++;loading=false;loaded=false;needsReload=false;rows=[];nodes=[];centers.clear();hits=[];selected=null;selectedKey=null;total=0;pageIndex=0;points.clear();drag=null;pinch=null;autoOrbit=false;$('spaceOrbit').setAttribute('aria-pressed','false');$('spaceList').replaceChildren();$('spaceDetails').replaceChildren();$('spaceCount').textContent='0 leads';$('spacePage').textContent='—';$('spacePrev').disabled=true;$('spaceNext').disabled=true;$('spaceUpdated').textContent='Waiting for dataset';$('spaceQuery').value='';$('spaceStatus').value='';fit(true);renderDetails();if(ctx)ctx.clearRect(0,0,canvas.width,canvas.height);
}
function setLink(id,raw){const a=$(id);let safe=null;try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password)safe=u.href;}catch{}if(safe){a.href=safe;a.removeAttribute('aria-disabled');}else{a.removeAttribute('href');a.setAttribute('aria-disabled','true');}}
function planeMeta(){const connected=!!activeSource;$('spacePlaneName').textContent=activeClient?.name||'NO PLANE SELECTED';$('spaceConnection').textContent=connected?'Connected dataset':'Lead dataset not connected';$('spaceConnection').dataset.connected=String(connected);$('spaceSource').textContent=connected?'Source: public.'+activeSource.table_name:'No lead table has been linked to this business.';setLink('spaceWebsite',activeClient?.website);setLink('spaceAdmin',activeSource?.admin_url);$('spaceMonitor').disabled=!activeClient;$('spaceRefresh').disabled=!connected;}
function switchPlane(id){clearPlane();activeClient=planeClients.find(c=>c.id===id)||null;activeSource=activeClient?planeSources.find(s=>s.client_id===activeClient.id)||null:null;planeMeta();if(activeSource&&isActive())loadLeads({reset:true});else{loaded=true;info(activeClient?'This business has its own empty plane. Link its lead dataset before viewing contacts.':'Register a business in Clients to create a plane.');} }
async function loadRegistry(){if(!isActive()||registryLoading)return;registryLoading=true;const token=++registrySerial;try{const [c,s]=await Promise.all([db.from('agency_clients').select('id,name,website').order('name'),db.from('agency_lead_sources').select('client_id,table_name,admin_url')]);if(token!==registrySerial||!isActive())return;if(c.error||s.error)throw c.error||s.error;planeClients=c.data||[];planeSources=(s.data||[]).filter(x=>/^[a-z][a-z0-9_]{0,62}$/.test(x.table_name));const previous=activeClient?.id;const next=planeClients.find(x=>x.id===previous)||planeClients.find(x=>planeSources.some(y=>y.client_id===x.id))||planeClients[0];const dropdown=$('spaceClient');dropdown.replaceChildren();if(!next){const o=element('option','No registered businesses');o.value='';dropdown.append(o);}else for(const client of planeClients){const o=element('option',client.name+(planeSources.some(s=>s.client_id===client.id)?'':' · not connected'));o.value=client.id;dropdown.append(o);}dropdown.value=next?.id||'';const nextSource=planeSources.find(s=>s.client_id===next?.id);if(previous!==next?.id||activeSource?.table_name!==nextSource?.table_name||!loaded){switchPlane(next?.id);}else{activeClient=next;activeSource=nextSource||null;planeMeta();if(activeSource)loadLeads();}}catch(e){if(token===registrySerial){clearPlane();activeClient=null;activeSource=null;planeMeta();info('Unable to load client planes: '+(e.message||'Connection error'));}}finally{if(token===registrySerial)registryLoading=false;}}
function wipe(){
 registrySerial++;registryLoading=false;planeClients=[];planeSources=[];activeClient=null;activeSource=null;$('spaceClient').replaceChildren();planeMeta();
 serial++;loading=false;loaded=false;needsReload=false;rows=[];nodes=[];centers.clear();hits=[];selected=null;selectedKey=null;total=0;pageIndex=0;points.clear();drag=null;pinch=null;autoOrbit=false;if(frame)cancelAnimationFrame(frame);frame=0;
 $('spaceList').replaceChildren();$('spaceDetails').replaceChildren();$('spaceCount').textContent='—';$('spacePage').textContent='—';$('spaceQuery').value='';$('spaceStatus').value='';$('spaceOrbit').setAttribute('aria-pressed','false');info('Sign in to view leads.');if(ctx)ctx.clearRect(0,0,canvas.width,canvas.height);
}
function makeGraph(){
 const q=$('spaceQuery').value.trim().toLowerCase(),filter=$('spaceStatus').value;
 const shown=rows.filter(r=>(!filter||r.status===filter)&&[fullName(r),r.project_type,r.message,r.email,r.phone].join(' ').toLowerCase().includes(q));
 nodes=[];centers.clear();const n=shown.length,cols=Math.ceil(Math.sqrt(n||1)),lines=Math.ceil(n/cols);
 shown.forEach((r,i)=>{
  const x=(i%cols-(cols-1)/2)*7.7,z=(Math.floor(i/cols)-(lines-1)/2)*7.7,y=(i%3-1)*.7;
  const pos=[x,y,z];centers.set(r.id,pos);
  nodes.push({r,key:'lead',label:fullName(r),color:colors[r.status]||'#a4bbd8',pos,radius:.60,root:true});
  for(const b of branches){nodes.push({r,key:b.key,label:b.key==='project_type'?short(value(r,b.key),25):b.key==='status'?value(r,b.key):b.name,color:b.color,pos:pos.map((v,j)=>v+b.offset[j]),radius:.30,root:false});}
 });
 if(selected&&!centers.has(selected)){selected=null;selectedKey=null;}
 renderList(shown);renderDetails();$('spaceCount').textContent=shown.length+' visible / '+total+' total';
 if(!shown.length)info(rows.length?'No leads match this page’s filters.':'No leads in this business’s dataset.');
 else info('Drag to orbit · Scroll or pinch to zoom · Select a node to inspect');
 return shown;
}
function renderList(shown){
 const list=$('spaceList');list.replaceChildren();
 for(const r of shown){const b=element('button',undefined,'space-lead');b.type='button';b.dataset.lead=r.id;b.setAttribute('aria-pressed',String(r.id===selected));const dot=element('span',undefined,'space-dot');dot.style.background=colors[r.status]||'#a4bbd8';const text=element('span');text.append(element('strong',fullName(r)),element('small',r.project_type||'No service specified'));b.append(dot,text);b.onclick=()=>select(r.id,'lead',true);list.append(b);}
 if(!shown.length)list.append(element('p','No visible leads.','muted'));
}
function renderDetails(){
 const area=$('spaceDetails');area.replaceChildren();const r=rows.find(x=>x.id===selected);
 if(!r){area.append(element('div','SELECT A LEAD','eyebrow'),element('h2','Explore a customer'),element('p','Choose a central sphere or any of its branches. Details will appear here.','muted'));return;}
 const name=element('h2',fullName(r)),badge=element('span',statusNames[r.status]||r.status||'Unknown','space-chip');badge.style.color=colors[r.status]||'#a4bbd8';
 area.append(element('div','LEAD PROFILE','eyebrow'),name,badge);
 if(selectedKey&&selectedKey!=='lead'){const b=branches.find(x=>x.key===selectedKey);if(b){const focus=element('div',undefined,'space-highlight');focus.style.borderColor=b.color;focus.append(element('small',b.name),element('p',value(r,b.key)));area.append(focus);}}
 const fields=[['Requested service','project_type'],['Project description / special instructions','message'],['Email','email'],['Phone','phone'],['Received','created_at'],['Contacted','contacted_at'],['Reminder sent','reminder_sent_at'],['Source','source']];
 for(const [label,key] of fields){const d=element('div',undefined,'space-field');d.append(element('small',label),element('div',value(r,key)));area.append(d);}
 const b=element('button','Focus this lead','primary');b.onclick=()=>focusLead(r.id);area.append(b);
}
function select(id,key,focus){selected=id;selectedKey=key;for(const b of $('spaceList').querySelectorAll('button[data-lead]'))b.setAttribute('aria-pressed',String(b.dataset.lead===id));renderDetails();if(focus)focusLead(id);}
function fit(reset=false){goalTarget=[0,0,0];const extent=Math.max(5,...Array.from(centers.values(),p=>Math.hypot(p[0],p[2])+3));goalDistance=Math.max(13,extent*2.4);if(reset){yaw=.55;pitch=.3;target=[...goalTarget];distance=goalDistance;}}
function focusLead(id){const p=centers.get(id);if(!p)return;goalTarget=[...p];goalDistance=10.5;}
function zoom(factor){goalDistance=clamp(goalDistance*factor,4,260);}
function project(p,w,h){
 const x=p[0]-target[0],y=p[1]-target[1],z=p[2]-target[2],cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const vx=x*cy-z*sy,rz=x*sy+z*cy,vy=y*cp-rz*sp,depth=distance-(y*sp+rz*cp);
 if(depth<.5)return null;const focal=Math.min(w,h)*1.03,scale=focal/depth;
 return {x:w/2+vx*scale,y:h/2-vy*scale,depth,scale};
}
function paint(){
 if(!ctx||!isActive())return;
 const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;if(w<2||h<2)return;
 const dpr=Math.min(2,window.devicePixelRatio||1),pw=Math.round(w*dpr),ph=Math.round(h*dpr);
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const bg=ctx.createRadialGradient(w*.5,h*.42,0,w*.5,h*.5,Math.max(w,h)*.76);bg.addColorStop(0,'#15253d');bg.addColorStop(.62,'#0b1425');bg.addColorStop(1,'#060c17');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 // Static stars and projected ground-plane grid provide depth cues.
 for(let i=0;i<90;i++){const x=((i*173.73+47)%997)/997*w,y=((i*113.97+71)%991)/991*h;ctx.fillStyle=i%7===0?'#597899':'#26364f';ctx.fillRect(x,y,i%7===0?1.5:1,i%7===0?1.5:1);}
 const line=(a,b,color,width=1)=>{if(!a||!b)return;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();};
 const gridSize=Math.max(15,Math.ceil(Math.sqrt(centers.size||1))*5);
 for(let i=-gridSize;i<=gridSize;i+=5){line(project([i,-3,-gridSize],w,h),project([i,-3,gridSize],w,h),'rgba(85,123,171,.11)');line(project([-gridSize,-3,i],w,h),project([gridSize,-3,i],w,h),'rgba(85,123,171,.11)');}
 const projected=nodes.map(n=>({n,p:project(n.pos,w,h)})).filter(x=>x.p).sort((a,b)=>b.p.depth-a.p.depth);
 for(const {n,p} of projected){if(n.root)continue;const root=project(centers.get(n.r.id),w,h);line(root,p,n.r.id===selected?n.color+'b0':n.color+'47',n.r.id===selected?1.6:1);}
 hits=[];
 for(const {n,p} of projected){
  const rad=clamp(n.radius*p.scale,3,n.root?45:26),chosen=n.r.id===selected,selectedNode=chosen&&selectedKey===n.key;
  if(p.x < -100||p.x>w+100||p.y< -100||p.y>h+100)continue;
  const glow=ctx.createRadialGradient(p.x,p.y,rad*.2,p.x,p.y,rad*2.6);glow.addColorStop(0,n.color+'66');glow.addColorStop(1,n.color+'00');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(p.x,p.y,rad*2.6,0,Math.PI*2);ctx.fill();
  const ball=ctx.createRadialGradient(p.x-rad*.35,p.y-rad*.4,rad*.07,p.x,p.y,rad);ball.addColorStop(0,'#f3fbff');ball.addColorStop(.3,n.color);ball.addColorStop(1,n.color+'50');ctx.fillStyle=ball;ctx.beginPath();ctx.arc(p.x,p.y,rad,0,Math.PI*2);ctx.fill();
  if(n.root||selectedNode){ctx.strokeStyle=n.color;ctx.lineWidth=selectedNode?2:1;ctx.beginPath();ctx.arc(p.x,p.y,rad+4,0,Math.PI*2);ctx.stroke();}
  if(showLabels&&(n.root||chosen||nodes.length<=14)){const text=n.root?short(n.label,24):n.label;ctx.font=(n.root?'600 ':'')+(n.root?12:10)+'px system-ui';ctx.textAlign='center';const tw=ctx.measureText(text).width;const yy=p.y+rad+13;ctx.fillStyle='rgba(6,12,23,.85)';ctx.fillRect(p.x-tw/2-4,yy-10,tw+8,15);ctx.fillStyle=n.root?'#e8f3ff':n.color;ctx.fillText(text,p.x,yy);}
  hits.push({n,x:p.x,y:p.y,r:Math.max(9,rad+4)});
 }
 if(!nodes.length){ctx.fillStyle='#9caec6';ctx.font='14px system-ui';ctx.textAlign='center';ctx.fillText(loading?'Loading this business’s leads…':activeSource?'No leads to visualize':'No dataset connected to this plane',w/2,h/2);}
}
function animate(){frame=0;if(!isActive())return;if(autoOrbit&&!drag)yaw+=.004;target=target.map((v,i)=>v+(goalTarget[i]-v)*.16);distance+=(goalDistance-distance)*.16;paint();frame=requestAnimationFrame(animate);}
function start(){if(!frame&&isActive()&&ctx)frame=requestAnimationFrame(animate);}
function pick(x,y){const rect=canvas.getBoundingClientRect();x-=rect.left;y-=rect.top;for(let i=hits.length-1;i>=0;i--){const h=hits[i];if(Math.hypot(x-h.x,y-h.y)<=h.r){select(h.n.r.id,h.n.key,false);return;}}}
async function loadLeads({reset=false}={}){
 if(!isActive()||!activeSource)return;if(loading){needsReload=true;return;}loading=true;needsReload=false;const token=++serial,source=activeSource.table_name,clientId=activeClient.id;info('Loading '+activeClient.name+' leads…');
 try{
  const from=pageIndex*PAGE_SIZE;
  const {data,error,count}=await db.from(source).select('id,first_name,last_name,email,phone,project_type,message,status,source,created_at,contacted_at,reminder_sent_at',{count:'exact'}).order('created_at',{ascending:false}).order('id',{ascending:false}).range(from,from+PAGE_SIZE-1);
  if(token!==serial||!isActive()||activeClient?.id!==clientId||activeSource?.table_name!==source)return;if(error)throw error;total=count??(from+(data||[]).length);
  if(pageIndex>0&&from>=total){pageIndex=Math.max(0,Math.ceil(total/PAGE_SIZE)-1);needsReload=true;return;}
  const firstLoad=!loaded;rows=data||[];loaded=true;makeGraph();if(reset||firstLoad)fit(true);$('spacePage').textContent=(pageIndex+1)+' / '+Math.max(1,Math.ceil(total/PAGE_SIZE));$('spacePrev').disabled=pageIndex===0;$('spaceNext').disabled=(pageIndex+1)*PAGE_SIZE>=total;$('spaceUpdated').textContent='Updated '+new Date().toLocaleTimeString();
 }catch(e){if(token===serial){rows=[];nodes=[];centers.clear();hits=[];selected=null;selectedKey=null;renderList([]);renderDetails();$('spaceCount').textContent='—';info('Could not load leads: '+(e.message||'Connection error'));$('spaceUpdated').textContent='Refresh failed';}}
 finally{if(token===serial){loading=false;if(needsReload&&isActive()){needsReload=false;loadLeads({reset:true});}}}
}
if(ctx){
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY]);if(points.size===1)drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false};else if(points.size===2){const [a,b]=[...points.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);if(drag)drag.moved=true;}});
 canvas.addEventListener('pointermove',e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,[e.clientX,e.clientY]);if(points.size>=2){const [a,b]=[...points.values()],len=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch&&len>8)zoom(pinch/len);pinch=len;return;}if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>5)drag.moved=true;if(drag.moved){yaw-=dx*.007;pitch=clamp(pitch+dy*.006,-1.54,1.54);}});
 function end(e,cancel=false){const wasPinch=pinch!==null;points.delete(e.pointerId);if(drag?.id===e.pointerId&&!drag.moved&&!wasPinch&&!cancel)pick(e.clientX,e.clientY);if(points.size===0){drag=null;pinch=null;}else if(points.size===1){const [id,p]=[...points][0];drag={id,x:p[0],y:p[1],sx:p[0],sy:p[1],moved:true};pinch=null;}}
 canvas.addEventListener('pointerup',e=>end(e));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>{if(points.has(e.pointerId))end(e,true);});
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-250,250)*.002));},{passive:false});
 canvas.addEventListener('keydown',e=>{const actions={ArrowLeft:()=>yaw-=.18,ArrowRight:()=>yaw+=.18,ArrowUp:()=>pitch=clamp(pitch+.14,-1.54,1.54),ArrowDown:()=>pitch=clamp(pitch-.14,-1.54,1.54),'+':()=>zoom(.8),'=':()=>zoom(.8),'-':()=>zoom(1.25),Home:()=>fit(true)};if(actions[e.key]){e.preventDefault();actions[e.key]();}});
}else info('Canvas unavailable. Use the lead list to view records.');
$('spaceZoomIn').onclick=()=>zoom(.75);$('spaceZoomOut').onclick=()=>zoom(1.33);$('spaceFit').onclick=()=>fit(true);$('spaceLeft').onclick=()=>yaw-=.35;$('spaceRight').onclick=()=>yaw+=.35;
$('spaceOrbit').onclick=()=>{autoOrbit=!autoOrbit;$('spaceOrbit').setAttribute('aria-pressed',String(autoOrbit));};
$('spaceLabels').onchange=e=>showLabels=e.target.checked;
$('spaceQuery').oninput=()=>{makeGraph();fit();};$('spaceStatus').onchange=()=>{makeGraph();fit();};
$('spaceClient').onchange=e=>switchPlane(e.target.value);
$('spaceMonitor').onclick=()=>{if(!activeClient)return;document.dispatchEvent(new CustomEvent('agency:focus-client-monitors',{detail:{clientId:activeClient.id}}));document.querySelector('[data-tab="manage"]')?.click();};
$('spaceRefresh').onclick=()=>loadRegistry();
$('spacePrev').onclick=()=>{if(!loading&&pageIndex>0){pageIndex--;selected=null;selectedKey=null;loadLeads({reset:true});}};
$('spaceNext').onclick=()=>{if(!loading&&(pageIndex+1)*PAGE_SIZE<total){pageIndex++;selected=null;selectedKey=null;loadLeads({reset:true});}};
$('spaceFullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('spaceStage').requestFullscreen)await $('spaceStage').requestFullscreen();else info('Fullscreen is not supported in this browser.');}catch{info('Fullscreen is unavailable.');}};
const observer=new MutationObserver(()=>{if($('app').hidden){wipe();return;}if(isActive()){start();loadRegistry();}else{if(frame)cancelAnimationFrame(frame);frame=0;registrySerial++;registryLoading=false;serial++;loading=false;needsReload=false;}});
observer.observe(page,{attributes:true,attributeFilter:['hidden']});observer.observe($('app'),{attributes:true,attributeFilter:['hidden']});
if(typeof db!=='undefined'&&db)db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')wipe();});
setInterval(()=>{if(isActive()&&!document.hidden&&!loading&&!drag)loadRegistry();},30000);
if(isActive()){start();loadRegistry();}
})();