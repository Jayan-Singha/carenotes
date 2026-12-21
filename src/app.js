// CareNotes by CCDAS. Built from the clickable prototype (2 Dec 2026), plus Vivek's brief:
// mandatory checklist, voice note (WAV), English read-back, ID video, weekly check and PDF.
// Sample people and notes are made up. Data stays on the phone (localStorage + IndexedDB).
import { db, askPersistentStorage } from './db.js';
import { VoiceRecorder, VideoRecorder, MAX_SECONDS } from './recorder.js';
import { SHIFTS, LANGUAGES, shiftBaseName, extensionFor, todayLocal } from './lib/naming.js';
import { CHECKLIST, missingItems, answerText, isAlert } from './lib/checklist.js';
import { weeklyCheck } from './lib/checks.js';
import { toCsv } from './lib/csv.js';
import { cloudOn, getApi, friendly } from './cloud.js';
import { createSyncer, loadCloudState, saveCloudState } from './syncer.js';
import { METRICS, weeklySeries, compareHalves, trendSentence } from './lib/trends.js';
import { incidentsToAlert, rollShifts } from './lib/alerts.js';
import { pushSupport, b64urlToBytes, subRow, sameKey, incFromLink, alertsDue } from './lib/push.js';
import { cleanCode, showCode, codeFromLink, inviteMessage } from './lib/invite.js';
{
const IC={
back:'<path d="m15 18-6-6 6-6"/>',
menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
x:'<path d="M18 6 6 18M6 6l12 12"/>',
users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
alert:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
user:'<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
msg:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
book:'<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
chart:'<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4"/>',
cam:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
file:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h5M16 13H8M16 17H8"/>',
check:'<path d="M20 6 9 17l-5-5"/>',
heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
next:'<path d="m9 18 6-6-6-6"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
drop:'<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
food:'<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
pill:'<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
act:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
toilet:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',
zap:'<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
smile:'<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
care:'<path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z"/>',
vitals:'<path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
speak:'<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
down:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
pen:'<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nowHM=()=>new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Australia/Sydney'});
const fmt=hm=>{if(!hm||!hm.includes(':'))return hm||'';let[h,m]=hm.split(':').map(Number);const ap=h>=12?'pm':'am';h=h%12||12;return`${h}:${String(m).padStart(2,'0')} ${ap}`};
let TODAY=todayLocal();
const rel=n=>{const x=new Date(TODAY+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const arr=v=>Array.isArray(v)?v:(v?[v]:[]);

const D={clients:[],sched:{},meds:{},goals:{},logs:[],notes:[],incidents:[],plan:[],reports:[],deleted:[],
 done:{},planSeen:{},incSeen:{},updSeen:0,since0:0,shift:{},shiftStart:{},shiftType:{},shiftDay:TODAY,me:{name:'',lang:'English'},remind:false};
const st={role:null,client:'',day:TODAY,tab:null,stack:[],draft:{},inc:null,fs:17,dark:false,menu:false,filter:'All',sz:null,toastT:0};
const app=document.getElementById('app');
const C=id=>D.clients.find(c=>c.id===id);
const CC=()=>C(st.client);

/* ---------- forms ---------- */
const F={
 water:{l:'Water',i:'drop',f:[{k:'amt',l:'How much?',o:['100 ml','150 ml','200 ml','250 ml','300 ml','500 ml'],req:1},{k:'drink',l:'Drink',o:['Water','Juice','Milk','Cordial','Tea','Thickened']},{k:'how',l:'How',o:['Cup','Bottle','Straw','With help']},{k:'t',l:'Time',type:'time'}],sum:d=>`${d.amt} ${(d.drink||'drink').toLowerCase()}`},
 food:{l:'Food',i:'food',f:[{k:'meal',l:'Which meal?',o:['Breakfast','Morning tea','Lunch','Afternoon tea','Dinner','Supper','Snack'],req:1},{k:'ate',l:'How much ate?',o:['None','A little','Half','Most','All'],req:1},{k:'texture',l:'Texture',o:['Regular','Soft','Minced','Puréed']},{k:'help',l:'Help needed',o:['On own','Some help','Full help']},{k:'flags',l:'Any problems?',o:['Coughed','Choked','Refused','Felt sick','None'],m:1},{k:'what',l:'What was it?',type:'text',ph:'e.g. Pasta and peas'},{k:'t',l:'Time',type:'time'}],sum:d=>`${d.meal}: ate ${String(d.ate).toLowerCase()}${d.what?' · '+d.what:''}`},
 sleep:{l:'Sleep',i:'moon',f:[{k:'kind',l:'Nap or night?',o:['Nap','Night'],req:1},{k:'from',l:'Fell asleep',type:'time'},{k:'to',l:'Woke up',type:'time'},{k:'q',l:'How was it?',o:['Restless','Okay','Good']},{k:'woke',l:'Woke during',o:['Not at all','Once','2 to 3 times','Many times']}],sum:d=>`${d.kind}${d.from&&d.to?`, ${fmt(d.from)} to ${fmt(d.to)}`:''}${d.q?' · '+d.q.toLowerCase():''}`},
 activity:{l:'Activity',i:'act',f:[{k:'what',l:'What did they do?',o:['Walk','Park','Swimming','Cooking','Art','Music','Cards','Shopping','Outing','Therapy exercises','Screen time'],m:1,req:1},{k:'long',l:'How long?',o:['15 min','30 min','1 hour','2 hours+']},{k:'joy',l:'How did they find it?',o:['Did not join','Joined a bit','Enjoyed it','Loved it']},{k:'note',l:'Notes',type:'text',ph:'Anything new or worth sharing'},{k:'t',l:'Time',type:'time'}],sum:d=>`${arr(d.what).join(', ')}${d.long?' · '+d.long:''}${d.joy?' · '+d.joy.toLowerCase():''}`},
 toilet:{l:'Toilet',i:'toilet',f:[{k:'kind',l:'Type',o:['Bowel','Bladder'],req:1},{k:'bristol',l:'Stool type (Bristol chart)',o:['1 Hard lumps','2 Lumpy','3 Cracked','4 Smooth','5 Soft blobs','6 Mushy','7 Watery'],show:d=>d.kind==='Bowel'},{k:'size',l:'Amount',o:['Small','Medium','Large']},{k:'where',l:'Where',o:['Toilet','Pad','Accident']},{k:'flags',l:'Any concerns?',o:['Blood','Pain','Straining','None'],m:1},{k:'t',l:'Time',type:'time'}],sum:d=>`${d.kind}${d.bristol?', type '+d.bristol.split(' ')[0]:''}${d.size?' · '+d.size.toLowerCase():''}${d.where?' · '+d.where.toLowerCase():''}`},
 mood:{l:'Mood',i:'smile',f:[{k:'mood',l:'Mood',o:['Upset','Low','Okay','Good','Great'],req:1},{k:'beh',l:'Behaviours seen',o:['None','Yelling','Hitting','Self-harm','Running off','Throwing','Refusing'],m:1},{k:'trig',l:'What set it off?',type:'text',ph:'e.g. Loud noise at the shops'},{k:'helped',l:'What helped?',o:['Quiet room','Music','Blanket','Walk','Snack','Time alone'],m:1},{k:'t',l:'Time',type:'time'}],sum:d=>`${d.mood}${arr(d.beh).filter(x=>x!=='None').length?' · '+arr(d.beh).filter(x=>x!=='None').join(', '):''}`},
 care:{l:'Personal care',i:'care',f:[{k:'what',l:'What was done?',o:['Shower','Bath','Teeth','Dressing','Hair','Shave','Nails','Pad change','Skin cream'],m:1,req:1},{k:'help',l:'Help needed',o:['On own','Some help','Full help']},{k:'skin',l:'Skin check',o:['Skin fine','Redness','Rash','Pressure area','Bruise']},{k:'t',l:'Time',type:'time'}],sum:d=>`${arr(d.what).join(', ')}${d.skin&&d.skin!=='Skin fine'?' · '+d.skin:''}`},
 vitals:{l:'Vitals',i:'vitals',f:[{k:'temp',l:'Temp (°C)',type:'num',half:1},{k:'hr',l:'Heart rate',type:'num',half:1},{k:'bp',l:'Blood pressure',type:'line',ph:'120/80',half:1},{k:'spo2',l:'Oxygen (%)',type:'num',half:1},{k:'sugar',l:'Blood sugar (mmol/L)',type:'num',half:1},{k:'kg',l:'Weight (kg)',type:'num',half:1},{k:'t',l:'Time',type:'time'}],sum:d=>[d.temp&&d.temp+'°C',d.hr&&d.hr+' bpm',d.bp&&'BP '+d.bp,d.spo2&&d.spo2+'%',d.sugar&&'sugar '+d.sugar,d.kg&&d.kg+' kg'].filter(Boolean).join(' · ')||'Checked'},
 goal:{l:'NDIS goals',i:'target',f:[{k:'g',l:'Which goal?',o:c=>D.goals[c],req:1},{k:'how',l:'How did it go?',o:['Did not try','Tried','Some progress','Did it!'],req:1},{k:'note',l:'What happened',type:'text',ph:'Small wins count'},{k:'t',l:'Time',type:'time'}],sum:d=>`${d.g}: ${String(d.how).toLowerCase()}`},
 note:{l:'Note',i:'pen',f:[{k:'text',l:'Note',type:'text',req:1,ph:'Anything the team or family should know'},{k:'t',l:'Time',type:'time'}],sum:d=>d.text},
 meds:{l:'Medicine',i:'pill',sum:d=>`${d.med}: ${String(d.st).toLowerCase()}${d.why?' · '+d.why:''}`},
 seizure:{l:'Seizure',i:'zap',sum:d=>`${d.type||'Seizure'}, ${d.dur}${d.rescue&&d.rescue!=='No'?' · rescue medicine given':''}`}};
const SLOG={Water:'water',Food:'food',Medicine:'meds',Toilet:'toilet',Activity:'activity','Personal care':'care',Vitals:'vitals','End of shift':'end'};
const rid=p=>p+'-'+Math.random().toString(36).slice(2,10);
const TILES=['water','food','meds','toilet','sleep','activity','mood','care','seizure','vitals','goal','note'];
const SZF=[{k:'type',l:'What kind?',o:['Tonic-clonic','Absence','Focal','Drop','Not sure']},{k:'seen',l:'What did you see?',o:['Stiffening','Jerking','Staring','Lip smacking','Wet themselves','Blue lips','Fell'],m:1},{k:'rescue',l:'Rescue medicine?',o:['No','Yes, as per the plan']},{k:'after',l:'After',o:['Sleepy','Confused','Back to normal','Injured'],m:1},{k:'note',l:'Notes',type:'text',ph:'What were they doing before?'}];
const INC=[
 {h:'What kind?',f:[{k:'kind',l:'',o:['Fall','Injury','Seizure','Choking','Behaviour','Medication error','Missing person','Property damage','Abuse or neglect concern','Other'],req:1}]},
 {h:'When and where?',f:[{k:'t',l:'Time',type:'time'},{k:'where',l:'Where',o:['Home','Bedroom','Bathroom','Kitchen','Car','Community','Pool','School'],req:1}]},
 {h:'What happened?',f:[{k:'what',l:'In plain words',type:'text',req:1,ph:'Say it plainly. Tap the mic to speak…'},{k:'wit',l:'Who saw it?',o:['Only me','Another carer','Family','Public'],m:1}]},
 {h:'Anyone hurt?',f:[{k:'hurt',l:'',o:['No','Minor','Needs a doctor','Ambulance called'],req:1},{k:'body',l:'Where on the body?',o:['Head','Face','Arm','Hand','Leg','Knee','Back','Other'],m:1,show:d=>d.hurt&&d.hurt!=='No'}]},
 {h:'What did you do?',f:[{k:'act',l:'',o:['First aid','Rescue medicine','Called 000','Called family','Called manager','Stayed with them','Removed hazard'],m:1,req:1},{k:'more',l:'Anything else',type:'text',ph:'Optional'}]},
 {h:'Check and send',f:[]}];

/* ---------- helpers ---------- */
const opts=o=>typeof o==='function'?o(st.client):o;
const chips=(key,o,multi,red)=>`<div class="chips${red?' red':''}" role="group">${o.map(v=>{const d=st.draft[key];const on=multi?arr(d).includes(v):d===v;return`<button class="chip" data-chip="${esc(key)}" data-v="${esc(v)}" data-multi="${multi?1:0}" aria-pressed="${on}">${esc(v)}</button>`}).join('')}</div>`;
function field(f,red){if(f.show&&!f.show(st.draft))return'';const lab=f.l?`<div class="lbl">${esc(f.l)}${f.req?'':' <span style="font-weight:400">(optional)</span>'}</div>`:'';
 const v=esc(st.draft[f.k]??'');
 let c;if(f.type==='text')c=`<textarea data-f="${f.k}" placeholder="${esc(f.ph||'')}">${v}</textarea>`;
 else if(f.type==='time')c=`<input type="time" data-f="${f.k}" value="${v}">`;
 else if(f.type==='num')c=`<input type="number" inputmode="decimal" step="any" data-f="${f.k}" value="${v}">`;
 else if(f.type==='line')c=`<input type="text" data-f="${f.k}" value="${v}" placeholder="${esc(f.ph||'')}">`;
 else c=chips(f.k,opts(f.o),f.m,red);
 return f.half?`<div>${lab}${c}</div>`:lab+c}
const fields=(fs,red)=>{let h='',half=[];const flush=()=>{if(half.length){h+=`<div class="grid2">${half.join('')}</div>`;half=[]}};fs.forEach(f=>{if(f.half)half.push(field(f,red));else{flush();h+=field(f,red)}});flush();return h};
const ok=fs=>fs.filter(f=>f.req&&(!f.show||f.show(st.draft))).every(f=>{const v=st.draft[f.k];return Array.isArray(v)?v.length:String(v??'').trim()});
function saveFields(){app.querySelectorAll('[data-f]').forEach(e=>st.draft[e.dataset.f]=e.value)}
const todayLogs=c=>D.logs.filter(l=>l.c===c&&l.day===TODAY);
const mins=t=>{const[a,b]=(t||'0:0').split(':').map(Number);return a*60+b};
function summary(c,day=TODAY){const L=D.logs.filter(l=>l.c===c&&l.day===day);const w=L.filter(l=>l.type==='water').reduce((a,l)=>a+parseInt(l.d.amt),0);
 const food=L.filter(l=>l.type==='food');const med=L.filter(l=>l.type==='meds'&&l.d.st==='Given').length;const due=D.meds[c].filter(m=>!m.prn).reduce((a,m)=>a+(m.when.includes(' and ')?2:1),0);
 const bw=D.logs.filter(l=>l.c===c&&l.type==='toilet'&&l.d.kind==='Bowel'&&l.day<=day).sort((a,b)=>(b.day+b.t).localeCompare(a.day+a.t))[0];
 const sl=L.filter(l=>l.type==='sleep').pop();const sz=L.filter(l=>l.type==='seizure').length;const mood=L.filter(l=>l.type==='mood').pop();
 return{w,food,med,due,bw,sl,sz,mood,n:L.length}}
const sumCard=(c,day=TODAY)=>{const s=summary(c,day),cl=C(c),tw=day===TODAY?' today':'';return`<div class="card sum">
 <div class="r">${ic('drop')}<span>Water</span><em>${(s.w/1000).toFixed(2).replace(/0$/,'')} of ${cl.water/1000} L</em><div class="meter"><span style="width:${Math.min(100,s.w/cl.water*100)}%"></span></div></div>
 <div class="r">${ic('food')}<span>Food</span><em>${s.food.length?esc(s.food.map(f=>f.d.meal+' ('+String(f.d.ate).toLowerCase()+')').join(', ')):'Nothing yet'}</em></div>
 <div class="r">${ic('pill')}<span>Medicine</span><em>${s.med} of ${s.due} given</em></div>
 <div class="r">${ic('toilet')}<span>Last bowel</span><em>${s.bw?(s.bw.day===day?(tw?'Today ':'Same day '):s.bw.day.slice(8)+'/'+s.bw.day.slice(5,7)+' ')+fmt(s.bw.t)+(s.bw.d.bristol?', type '+esc(s.bw.d.bristol[0]):''):'None logged'}</em></div>
 <div class="r">${ic('moon')}<span>Sleep</span><em>${s.sl?esc(F.sleep.sum(s.sl.d)):'Not logged'}</em></div>
 <div class="r">${ic('zap')}<span>Seizures</span><em>${s.sz?`<b style="color:var(--coral)">${s.sz}${tw}</b>`:'None'+tw}</em></div></div>`};
const logRow=l=>`<div class="lg"><span class="ico${l.type==='seizure'?' sz':''}">${ic(F[l.type].i)}</span><div><b>${fmt(l.t)} · ${esc(F[l.type].l)}</b><div>${esc(F[l.type].sum(l.d))}</div><span>${esc(l.by)}</span></div></div>`;
const whenOf=x=>{const tm=String(x.when||'').replace(/^(Today|\w{3})[ ,]+|^.*, /,'');if(!x.day)return x.when||'';const dd=x.day===TODAY?'Today':x.day===addD(TODAY,-1)?'Yesterday':`${dayName(x.day).slice(0,3)} ${shortDay(x.day)}`;return tm?`${dd}, ${tm}`:dd};
const noteCard=n=>`<button class="note" data-go="note:${n.id}"><b>${esc(n.kind)} · ${esc(whenOf(n))}</b><p>${esc(n.text)}</p><span class="meta">From ${esc(n.by)} (carer) · Mood ${esc(n.mood)}${n.photos?` · ${n.photos} photo${n.photos>1?'s':''}`:''}${n.replies.length?` · ${n.replies.length} repl${n.replies.length>1?'ies':'y'}`:''}${n.thanks?' · Thanked':''}</span></button>`;
const incCard=i=>`<button class="note inc" data-go="inc:${i.id}"><b>Incident: ${esc(i.kind.toLowerCase())} · ${esc(whenOf(i))}</b><p>${esc(i.what)}</p><span class="tag ${i.status==='Open'?'red':''}">${esc(i.status)}</span>${st.pendInc?.has(i.id)?' <span class="tag sand">Not sent yet</span>':''} <span class="meta">${esc(C(i.client)?.first||'')} · reported by ${esc(i.by)}</span></button>`;
const DN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const dt=d=>new Date(d+'T00:00:00Z');const iso=x=>x.toISOString().slice(0,10);
const addD=(d,n)=>{const x=dt(d);x.setUTCDate(x.getUTCDate()+n);return iso(x)};
const weekOf=d=>{const x=dt(d),k=(x.getUTCDay()+6)%7;return Array.from({length:7},(_,i)=>addD(d,i-k))};
const dayName=(d,full)=>{const x=dt(d);return full?`${DN[x.getUTCDay()]} ${x.getUTCDate()} ${MN[x.getUTCMonth()]}`:DN[x.getUTCDay()]};
const nowStr=()=>'Today '+fmt(nowHM());

/* ---------- brief features: handover with checklist, voice note, read-back and ID video ---------- */
const BARS=24;
const HO=['Checklist','Voice note','English note','ID video','Check and send'];
const KIND={AM:'Morning shift',PM:'Afternoon shift',Sleepover:'Sleepover'};
const guessShift=()=>{const h=+nowHM().slice(0,2);return h>=20||h<5?'Sleepover':h<13?'AM':'PM'};
const mmss=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const urls=new WeakMap();const url=b=>{if(!urls.has(b))urls.set(b,URL.createObjectURL(b));return urls.get(b)};
const shortDay=d=>`${+d.slice(8)} ${MN[+d.slice(5,7)-1]}`;
const niceDates=t=>String(t).replace(/\d{4}-\d{2}-\d{2}/g,d=>`${dayName(d).slice(0,3)} ${shortDay(d)}`);
let voice=null,video=null,recT=null,dict=null;
function stopMedia(){clearInterval(recT);recT=null;voice?.cancel();voice=null;video?.release();video=null;try{window.speechSynthesis?.cancel()}catch{}try{dict?.abort()}catch{}dict=null}
const answers=()=>Object.fromEntries(CHECKLIST.map(i=>[i.key,{value:st.draft['ck_'+i.key],details:st.draft['ckd_'+i.key]||''}]));
function baseName(){try{return shiftBaseName({client:CC().first,date:TODAY,shift:D.shiftType[st.client]||guessShift(),worker:D.me.name})}catch{return'note'}}
/* Fills in the checklist from what the carer already logged this shift. They still check every answer. */
function prefill(c){const L=D.logs.filter(l=>l.c===c&&l.day===TODAY&&l.by===D.me.name);const d={};
 const food=L.filter(l=>l.type==='food');if(food.length){const a=food.map(f=>f.d.ate);d.ck_meals=a.includes('None')?'Refused':a.every(x=>x==='All'||x==='Most')?'Eaten':'Partly eaten'}
 const meds=L.filter(l=>l.type==='meds');if(meds.length){const bad=meds.filter(m=>m.d.st!=='Given');d.ck_meds=bad.length?'Missed or refused':'Given as charted';if(bad.length)d.ckd_meds=bad.map(m=>`${m.d.med}: ${String(m.d.st).toLowerCase()}`).join('; ')}
 if(L.some(l=>l.type==='activity'))d.ck_activities='Done';
 const sz=L.filter(l=>l.type==='seizure');if(sz.length){d.ck_seizures='Yes';d.ckd_seizures=sz.map(l=>`${fmt(l.t)}, ${F.seizure.sum(l.d)}`).join('; ')}
 const inc=D.incidents.filter(i=>i.client===c&&i.day===TODAY&&i.by===D.me.name);if(inc.length){d.ck_incidents='Yes';d.ckd_incidents=inc.map(i=>`${i.kind}: ${i.what}`).join('; ')}
 return d}
function hoOk(s=st.ho?.step){const d=st.draft;
 if(s===0)return!!d.mood&&!missingItems(answers()).length;
 if(s===1)return!!st.ho.audio;
 if(s===2)return!!String(d.text||'').trim()&&!!d.confirmed;
 if(s===3)return!!st.ho.video;
 return true}
const words=t=>String(t||'').trim().split(/\s+/).filter(Boolean).length;
function noteText(n){return[`CareNotes shift note: ${C(n.client).name}`,`${n.date} · ${n.shift} · ${n.start} to ${n.end}`,`Worker: ${n.worker} · spoke ${n.language}`,'',
 ...CHECKLIST.map(i=>`${i.label}: ${answerText(n.checklist?.[i.key])||'not answered'}`),'','English note:',n.englishNote||'',
 ...(n.originalText?['',`Original (${n.language}):`,n.originalText]:[]),...(n.unclear?['',`Unclear: ${n.unclear}`]:[]),'',`Read back and confirmed: ${n.confirmed?'yes':'no'}`,`Files: ${n.audioFile}, ${n.videoFile}`].join('\n')}
function download(blob,name){const a=Object.assign(document.createElement('a'),{href:URL.createObjectURL(blob),download:name});document.body.append(a);a.click();a.remove()}
async function hydrate(){for(const el of app.querySelectorAll('[data-media]')){const n=D.reports.find(x=>x.id===el.dataset.media)||D.notes.find(x=>x.id===el.dataset.media);if(!n?.media)continue;
 let m;try{m=await db.getNote(n.id)}catch{}const box=el.querySelector('.mbox');if(!box)continue;
 if(!m&&CS.team&&cloudOn()){box.innerHTML='<p class="meta">Loading recordings…</p>';try{const api=await getApi(),get=f=>f?api.download(CS.team.id,f).catch(()=>null):null;const[a,v]=await Promise.all([get(n.audioFile),get(n.videoFile)]);if(a||v){m={id:n.id,audioBlob:a,videoBlob:v};db.putNote(m).catch(()=>{})}}catch{}}
 if(!m){box.innerHTML=`<p class="meta">${CS.team?'Recordings have not reached the cloud yet.':'Recordings are on the phone that made this note.'}</p>`;continue}
 box.innerHTML=`${m.audioBlob?`<audio controls src="${url(m.audioBlob)}"></audio>`:''}${m.videoBlob?`<video class="clip" controls playsinline src="${url(m.videoBlob)}"></video>`:''}
 <div class="dl">${m.audioBlob?`<button class="btn alt sm" data-act="dlwav" data-id="${esc(n.id)}">${ic('down')} WAV</button>`:''}${m.videoBlob?`<button class="btn alt sm" data-act="dlvid" data-id="${esc(n.id)}">${ic('down')} Video</button>`:''}<button class="btn alt sm" data-act="dltxt" data-id="${esc(n.id)}">${ic('down')} Text</button></div>`}}
function printHtml(html,title){const p=document.getElementById('print-area');p.innerHTML=html;const old=document.title;document.title=title;window.print();document.title=old}
/* ---------- navigation ---------- */
const TABS={carer:[['c-today','Today','cal'],['c-log','Week','list'],['c-report','Report','mic'],['c-plan','Care plan','book'],['c-incidents','Incidents','alert']],
 family:[['f-updates','Updates','msg'],['f-plan','Care plan','book'],['f-progress','Progress','chart'],['me','Me','user']]};
const cur=()=>st.stack[st.stack.length-1];
function go(s){stopMedia();st.resetArm=false;st.outArm=false;st.authErr='';st.delArm=null;st.stack.push(s);render();app.querySelector('.body')?.scrollTo(0,0)}
function back(){stopMedia();st.stack.pop();render()}
function tab(t){stopMedia();st.resetArm=false;st.outArm=false;st.tab=t;st.stack=[t];if(t==='f-updates')D.updSeen=Date.now();render();app.querySelector('.body')?.scrollTo(0,0)}
function setRole(r){st.role=r;st.menu=false;if(!C(st.client))st.client=D.clients[0]?.id||'';document.querySelectorAll('[data-role]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.role===r));tab(TABS[r][0][0]);
 if(r==='family'&&famUnseen()&&!newIncidents().length)push('New update from a carer');if(r==='carer'&&planAlerts().length)push('Care plan changed');openWanted()}
function toast(t){const e=app.querySelector('.toast');if(!e)return;e.textContent=t;e.classList.add('show');clearTimeout(st.toastT);st.toastT=setTimeout(()=>e.classList.remove('show'),Math.max(2600,t.length*65))}
function push(t){setTimeout(()=>{const e=app.querySelector('.push');if(!e)return;e.querySelector('b').textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),3200)},350)}
function openForm(type){st.draft={t:nowHM()};if(type==='water')st.draft.drink='Water';if(type==='seizure')st.sz=null;if(type==='end'){go('endnote');return}go('form:'+type)}

/* ---------- screens ---------- */
/* ---------- trends (long-term charts) ---------- */
const RANGES=[[4,'4 weeks'],[13,'3 months'],[26,'6 months'],[52,'1 year']];
const TORDER=['seizures','sleep','meals','water','bowel','mood'];
const unitFmt=(k,v)=>v==null?'–':k==='water'?(v/1000).toFixed(1)+' L':k==='meals'||k==='bowel'?v+'%':String(v);
function trendsScreen(){const c=CC();const n=st.trange||13;
 const logs=D.logs.filter(l=>l.c===c.id);
 const sm=new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',timeZone:'UTC'});
 const lbl=w=>sm.format(new Date(w+'T00:00:00Z'));
 const cards=TORDER.map(k=>{const m=METRICS[k],ser=weeklySeries(logs,c.id,k,TODAY,n),cmp=compareHalves(ser);
  const vals=ser.map(p=>p.value).filter(v=>v!=null),mx=Math.max(1,...vals),last=[...ser].reverse().find(p=>p.value!=null);
  const tone=cmp.direction==='flat'||cmp.change==null?'':cmp.direction===m.good?'up':'dn';
  const step=Math.ceil(n/4);
  return`<div class="card trend"><div class="trh"><h3>${esc(m.label)}</h3><span class="tbig">${unitFmt(k,last?.value)}<small>${k==='water'?'a day':k==='seizures'?'last week':k==='sleep'?'hours':''}</small></span></div>
  <p class="tline ${tone}">${esc(trendSentence(k,cmp))}</p>
  <div class="cols" role="img" aria-label="${esc(m.label)}, one bar a week, ${esc(m.unit)}">${ser.map(p=>`<span title="${lbl(p.week)}: ${unitFmt(k,p.value)}" style="height:${p.value==null?0:Math.max(3,p.value/mx*100)}%"${p.value==null?' class="none"':''}></span>`).join('')}</div>
  <div class="cx">${ser.filter((_,i)=>i%step===0).map(p=>`<span>${lbl(p.week)}</span>`).join('')}</div></div>`}).join('');
 const goals=(D.goals[c.id]||[]).map(g=>{const gl=logs.filter(l=>l.type==='goal'&&l.d?.g===g),did=gl.filter(l=>l.d.how==='Did it!').length;return`<li><b>${esc(g)}</b><br><span class="meta">${gl.length?`Tried ${gl.length} time${gl.length===1?'':'s'}${did?`, did it ${did===1?'once':did+' times'}`:''}`:'No logs yet'}</span></li>`}).join('');
 return{t:'Trends',sub:`${c.first} · one bar a week`,body:`${st.role==='family'?pickRow():''}
 <div class="seg" role="group" aria-label="How far back">${RANGES.map(([w,l])=>`<button data-act="trange" data-id="${w}" aria-pressed="${n===w}">${l}</button>`).join('')}</div>
 ${cards}
 ${goals?`<div class="card"><h3>NDIS goals</h3><ul class="glist">${goals}</ul></div>`:''}
 <p class="small mute">${logs.length?'Built from every quick log carers save.':'Trends build up as carers use Quick log.'}</p>`}}
const S={
'c-today':()=>{const c=CC(),on=D.shift[c.id]==='on',sch=D.sched[c.id],dn=D.done[c.id]||[];const nx=sch.findIndex((_,k)=>!dn.includes(k));const hand=D.notes.find(n=>n.client===c.id);
 const al=planAlerts(c.id).map(p=>({text:`${p.by} changed "${p.title}"`}));
 const h=+nowHM().slice(0,2),hi=h<5?'Good night':h<12?'Good morning':h<17?'Good afternoon':'Good evening',pc=sch.length?Math.round(dn.length/sch.length*100):0,sw=summary(c.id).w;
 return{t:c.name,sub:on?`On shift since ${fmt(D.shiftStart[c.id])}`:c.shift,menu:1,body:`
 <div class="hello"><div class="grow"><b>${hi}, ${esc(D.me.name)}</b><span>${esc(dayName(TODAY,1))} · ${on?`${esc(c.first)}'s shift is under way`:D.shift[c.id]==='done'?'Shift handed over':(c.shift?`Shift ${esc(c.shift.replace(/^Today /,'today '))}`:'No shift times set')}</span><span class="mini">${ic('drop')} ${(sw/1000).toFixed(2).replace(/0$/,'')} of ${c.water/1000} L water</span></div><div class="ring" style="--p:${pc}" role="img" aria-label="${dn.length} of ${sch.length} schedule items done"><span><b>${dn.length}/${sch.length}</b>done</span></div></div>
 <div class="pills">${c.flags.map(f=>`<span class="tag sand">${esc(f)}</span>`).join('')}</div>
 ${al.map(a=>`<button class="info" data-go="c-plan-read">${ic('bell')}<span><b>Care plan changed</b><br>${esc(a.text)}. Tap to read.</span></button>`).join('')}
 ${!on&&hand?`<button class="info" data-go="note:${hand.id}">${ic('msg')}<span><b>Handover from ${esc(hand.by)}</b><br>${esc(hand.text.slice(0,90))}${hand.text.length>90?'…':''}</span></button>`:''}
 <button class="row" data-act="pastday" data-id="${addD(TODAY,-1)}">${ic('cal')}<span class="grow"><b>Earlier this week</b><i>Logs, notes and handovers from past shifts</i></span>${ic('next')}</button>
 ${nx>=0?`<div class="sec"><h3>Next up</h3><span class="meta">${fmt(sch[nx][0])}</span></div><button class="row" data-act="sched" data-id="${nx}">${ic('clock')}<span class="grow"><b>${esc(sch[nx][1])}</b><i>Tap to log it</i></span>${ic('next')}</button>`:''}
 <div class="sec"><h3>Quick log</h3><span class="meta">Tap, pick, save</span></div>
 <div class="tiles">${TILES.map(k=>`<button class="tile${k==='seizure'?' sz':''}" data-act="form" data-id="${k}">${ic(F[k].i)}${F[k].l}<small>${tileStat(c.id,k)}</small></button>`).join('')}</div>
 <div class="sec"><h3>Today so far</h3><button class="tl" data-act="pastday" data-id="${TODAY}">Past days</button></div>${sumCard(c.id)}
 <div class="sec"><h3>Schedule</h3><span class="meta">${dn.length} of ${sch.length} done</span></div>
 <div class="card tline">${sch.map((s,k)=>`<div class="ti${dn.includes(k)?' done':''}${k===nx?' nextup':''}"><time>${fmt(s[0])}</time><button class="ck" role="checkbox" aria-checked="${dn.includes(k)}" aria-label="Done: ${esc(s[1])}" data-act="tick" data-id="${k}"><span>${dn.includes(k)?ic('check'):''}</span></button><button class="tx" data-act="sched" data-id="${k}">${esc(s[1])}</button></div>`).join('')}</div>
 <button class="btn alt red" data-act="incstart">${ic('alert')} Report incident</button>`,
 foot:on?`<button class="btn" data-go="endnote">End shift and hand over</button>`:`<button class="btn" data-go="checkin">Start shift with ${esc(c.first)}</button>`}},
form:type=>{const x=F[type];if(type==='goal'&&!(D.goals[st.client]||[]).length)return{t:'NDIS goals',sub:CC().name,body:`<div class="emptyhero">${ic('target')}<h3>No goals added</h3><p class="meta">${canEdit()?`Add ${esc(CC().first)}'s NDIS goals first.`:`Ask the family or manager to add ${esc(CC().first)}'s NDIS goals.`}</p>${canEdit()?`<button class="btn" data-go="gedit:${esc(st.client)}">${ic('plus')} Add goals</button>`:''}</div>`};if(type==='meds')return medsScreen();if(type==='seizure')return szScreen();const fs=x.f;st.cf=fs;
 const extra=type==='water'?`<p class="hint">${(summary(st.client).w/1000).toFixed(2)} of ${CC().water/1000} L so far today.</p>`:'';
 return{t:x.l,sub:CC().name,body:extra+fields(fs),foot:`<button class="btn" data-act="save" data-id="${type}" ${ok(fs)?'':'disabled'}>${ic('check')} Save</button>`}},
checkin:()=>{const c=CC();st.draft.arrive??='Okay';st.draft.stype??=guessShift();st.cf=[];const hand=D.notes.find(n=>n.client===c.id);return{t:'Start shift',sub:c.name,body:`
 ${hand?`<div class="card"><h3>Handover from ${esc(hand.by)}</h3><p style="margin:0">${esc(hand.text)}</p></div>`:''}
 <div class="lbl">Which shift?</div>${chips('stype',SHIFTS)}
 <div class="lbl">How is ${esc(c.first)} on arrival?</div>${chips('arrive',['Upset','Low','Okay','Good','Great'])}
 <div class="lbl">Anything to flag?</div>${chips('flag',['Tired','Unwell','Hungry','In pain','Nothing'],true)}`,foot:`<button class="btn" data-act="startshift">${ic('check')} Start shift</button>`}},
endnote:()=>{const c=CC(),d=st.draft;const L=todayLogs(c.id).filter(l=>l.by===D.me.name);st.cf=[{k:'mood',req:1}];
 return{t:`${c.first} · handover`,right:`<span class="saved">${d.text||d.mood?'Saved':'Draft'}</span>`,body:`
 <div class="card"><h3>Your shift, filled in for you</h3>${L.length?L.map(l=>`<div class="meta">${fmt(l.t)} · ${esc(F[l.type].l)}: ${esc(F[l.type].sum(l.d))}</div>`).join(''):'<p class="meta" style="margin:0">Nothing logged yet. Use the quick log tiles.</p>'}</div>
 <div class="lbl">Overall mood</div>${chips('mood',['Low','Okay','Good','Great'])}
 <div class="lbl">How was the shift?</div><textarea data-f="text" placeholder="Tap the mic to speak, or type…">${esc(d.text||'')}</textarea>
 <button class="btn alt" data-act="mic">${ic('mic')} Speak</button>`,
 foot:`<button class="btn" data-act="sendnote" ${d.mood?'':'disabled'}>Send to family and next carer</button>`}},
handover:()=>{const c=CC(),d=st.draft,s=st.ho.step,base=baseName();st.cf=null;let body='';
 if(s===0){const L=todayLogs(c.id).filter(l=>l.by===D.me.name);
  body=`<div class="card"><h3>Your shift, filled in for you</h3>${L.length?L.map(l=>`<div class="meta">${fmt(l.t)} · ${esc(F[l.type].l)}: ${esc(F[l.type].sum(l.d))}</div>`).join(''):'<p class="meta" style="margin:0">Nothing logged yet. The quick log tiles fill this in.</p>'}</div>
  <div class="lbl">Overall mood</div>${chips('mood',['Low','Okay','Good','Great'])}
  <p class="hint">Answer every item. Some are filled in from your logs, so check them.</p>
  ${CHECKLIST.map(i=>`<div class="lbl">${esc(i.label)}</div>${chips('ck_'+i.key,i.options,false,!!i.alertWhen)}${i.detailsWhen?.includes(d['ck_'+i.key])?`<textarea data-f="ckd_${i.key}" style="min-height:70px" placeholder="What happened? Times, amounts, what you did">${esc(d['ckd_'+i.key]||'')}</textarea>`:''}`).join('')}
  ${CHECKLIST.some(i=>isAlert(i.key,answers()[i.key]))?`<div class="warn">${ic('alert')}<span>Follow ${esc(c.first)}'s plan and tell the family now. Don't wait for this note.</span></div>`:''}`}
 else if(s===1){body=`<p class="hint">About 30 seconds in your own language. Say your name, the date, the shift, meals, medicines, activities, any seizures and any incidents.</p>
  <div class="lbl">Language</div>${chips('lang',LANGUAGES)}
  <div class="card rec"><div class="recwrap${voice?' on':''}"><button class="recbtn" data-act="voice" aria-label="${voice?'Stop recording':st.ho.audio?'Record again':'Record voice note'}">${ic(voice?'stop':'mic')}</button></div>
  <div class="wave${voice?' on':''}" id="bars" aria-hidden="true">${'<i></i>'.repeat(BARS)}</div>
  <p class="rbig${voice?' t':''}" id="vtime" aria-live="polite">${voice?'0:00':st.ho.audio?'Voice note saved':'Tap to record'}</p>
  <p class="hint" id="vhint" style="text-align:center">${voice?'Speak clearly. Tap the square to stop.':st.ho.audio?'Listen back below, or tap the mic to record again.':'Aim for about 30 seconds.'}</p>
  ${st.ho.audio&&!voice?`<audio controls src="${url(st.ho.audio)}"></audio><p class="fname">${esc(base)}.wav</p>`:''}</div>`}
 else if(s===2){body=`<p class="hint">Write what you said in plain English, or ask a supervisor to help. Automatic translation is coming soon.</p>
  <div class="lbl">English note</div><textarea data-f="text" style="min-height:140px" placeholder="Meals, medicines and times, activities, any seizures, how ${esc(c.first)} seemed…">${esc(d.text||'')}</textarea>
  <p class="hint" id="wc">${words(d.text)?`${words(d.text)} words${words(d.text)<20?'. Try for at least 20.':''}`:''}</p>
  <div class="two"><button class="btn alt" data-act="mic">${ic('mic')} Speak</button><button class="btn alt" data-act="readback">${ic('speak')} Read aloud</button></div>
  <div class="lbl">Your words in ${esc(d.lang||'your language')} <span style="font-weight:400">(optional)</span></div><textarea data-f="orig" style="min-height:70px">${esc(d.orig||'')}</textarea>
  <div class="lbl">Anything unclear? Don't guess <span style="font-weight:400">(optional)</span></div><input type="text" data-f="unclear" value="${esc(d.unclear||'')}" placeholder="e.g. name of a cream">
  <button class="ck2" role="checkbox" aria-checked="${!!d.confirmed}" data-act="confirm"><span class="box">${d.confirmed?ic('check'):''}</span><span>I have read or listened to the English note and it matches what I said.</span></button>`}
 else if(s===3){const lab=video?(video.startedAt?'Stop video':'Start recording'):st.ho.video?'Record again':'Open camera';
  body=`<p class="hint">A short selfie video, up to 30 seconds, so the team knows who wrote the note. Say your name and the shift.</p>
  <video class="cam" id="cam" playsinline muted ${video?'':'hidden'}></video>
  ${st.ho.video&&!video?`<video class="clip" controls playsinline src="${url(st.ho.video)}"></video><p class="fname">${esc(base)}.${extensionFor(st.ho.video.type)}</p>`:''}
  <button class="btn${video?.startedAt?' red':''}" data-act="vid" id="vidbtn">${ic(video?.startedAt?'stop':'cam')} ${lab}</button><p class="rtime" id="vt" aria-live="polite"></p>`}
 else{const a=answers();body=`<div class="card"><h3>${esc(KIND[D.shiftType[c.id]||guessShift()])} · ${esc(D.me.name)}</h3><p class="meta" style="margin:0">${fmt(D.shiftStart[c.id]||'')} to ${fmt(nowHM())} · mood ${esc(String(d.mood).toLowerCase())} · spoke ${esc(d.lang)}</p></div>
  <div class="card"><h3>Checklist</h3>${CHECKLIST.map(i=>`<div class="meta"><b>${esc(i.label)}:</b> ${esc(answerText(a[i.key]))}</div>`).join('')}</div>
  <div class="card"><h3>English note</h3><p style="margin:0">${esc(d.text)}</p>${d.unclear?`<p class="meta" style="margin:6px 0 0"><b>Unclear:</b> ${esc(d.unclear)}</p>`:''}</div>
  <div class="card"><h3>Files</h3><p class="fname">${esc(base)}.wav<br>${esc(base)}.${extensionFor(st.ho.video?.type)}</p></div>`}
 return{t:'Shift report',sub:`Step ${s+1} of 5 · ${HO[s]}`,body:`<div class="steps teal">${HO.map((_,k)=>`<span class="${k<=s?'on':''}"></span>`).join('')}</div>${body}`,
  foot:s<4?`<div class="two">${s?'<button class="btn alt" data-act="hoprev">Back</button>':''}<button class="btn" data-act="honext" ${hoOk(s)?'':'disabled'}>Next</button></div>`:`<button class="btn" data-act="hosend">${ic('check')} Send report</button>`}},
'c-report':()=>{const c=CC(),fam=st.role==='family';const wk=weekOf(TODAY);const R=D.reports.filter(r=>r.client===c.id).sort((a,b)=>(b.date+b.end).localeCompare(a.date+a.end));
 const mine=R.filter(r=>r.date===TODAY&&r.worker===D.me.name).length;
 return{t:'Shift report',sub:`${c.name} · voice, video and English note`,menu:!fam,body:`
 <div class="info">${ic('mic')}<span><b>Report your shift in your own language</b><br>Answer the checklist, record a 30 second voice note, check the English note, then a short selfie video.</span></div>
 ${fam?'':`<button class="btn" data-act="endstart">${ic('mic')} ${mine?'Record another report':'Record shift report'}</button>`}
 <button class="row" data-go="wcheck">${ic('check')}<span class="grow"><b>Weekly check and PDF</b><i>Missing, short or overlapping reports</i></span>${ic('next')}</button>
 <div class="sec"><h3>Reports</h3><span class="meta">${R.length}</span></div>
 ${R.map(r=>`<button class="note${r.checklist&&CHECKLIST.some(i=>isAlert(i.key,r.checklist[i.key]))?' inc':''}" data-go="note:${r.id}"><b>${esc(dayName(r.date).slice(0,3))} ${shortDay(r.date)} · ${esc(r.shift)} · ${esc(r.worker)}</b><p>${esc(String(r.englishNote).slice(0,110))}${String(r.englishNote).length>110?'…':''}</p><span class="meta">Spoke ${esc(r.language)}${r.confirmed?' · confirmed':' · not confirmed'}${r.unclear?' · unclear parts':''}</span></button>`).join('')||'<p class="empty">No reports yet.</p>'}`}},
wcheck:()=>{const c=CC();const r=weeklyCheck(D.reports.filter(n=>n.client===c.id),st.day,{expected:c.expect||{},minWords:20,client:c.first});st.wc=r;
 const fix=r.issues.filter(i=>i.level==='fix'),chk=r.issues.filter(i=>i.level==='check');const byW=new Map();
 r.issues.filter(i=>i.worker).forEach(i=>{if(!byW.has(i.worker))byW.set(i.worker,new Set());byW.get(i.worker).add(i.feedback)});
 return{t:'Weekly check',sub:`${c.first} · shift reports`,body:`
 <div class="weeknav"><button class="ib" data-act="wk" data-id="-7" aria-label="Last week">${ic('back')}</button><b>${shortDay(r.monday)} to ${shortDay(r.sunday)}</b><button class="ib" data-act="wk" data-id="7" aria-label="Next week" ${weekOf(st.day)[0]===weekOf(TODAY)[0]?'disabled':''}>${ic('next')}</button></div>
 <div class="stats"><div><b>${r.summary.notes}</b><span>notes</span></div><div class="${r.summary.fix?'bad':''}"><b>${r.summary.fix}</b><span>to fix</span></div><div class="${r.summary.check?'meh':''}"><b>${r.summary.check}</b><span>to check</span></div></div>
 ${!r.issues.length?`<p class="info">${r.notes.length?'All notes look complete this week.':'No shift notes this week yet.'}</p>`:''}
 ${fix.length?`<div class="card"><h3>Must fix</h3><ul class="issues">${fix.map(i=>`<li>${esc(niceDates(i.message))}</li>`).join('')}</ul></div>`:''}
 ${chk.length?`<div class="card"><h3>Please check</h3><ul class="issues">${chk.map(i=>`<li>${esc(niceDates(i.message))}</li>`).join('')}</ul></div>`:''}
 ${byW.size?`<div class="card"><h3>Feedback for workers</h3>${[...byW].map(([w,fb])=>`<div class="fb"><b>${esc(w)}</b><ul>${[...fb].map(f=>`<li>${esc(f)}</li>`).join('')}</ul><button class="btn alt sm" data-act="copy" data-id="${esc(`Hi ${w}, thanks for your notes this week. ${[...fb].join(' ')}`)}">Copy message</button></div>`).join('')}</div>`:''}
 <p class="hint">Change the week with the arrows above. The PDF opens your phone's print screen: choose Save as PDF.</p>`,
 foot:`<div class="two"><button class="btn" data-act="wpdf">${ic('file')} Weekly PDF</button><button class="btn alt" data-act="wcsv">${ic('down')} Sheet</button></div>`}},
'c-log':()=>{const c=CC(),day=st.day;const types=['All',...TILES.filter(k=>k!=='note').map(k=>F[k].l)];
 const L=D.logs.filter(l=>l.c===c.id&&l.day===day&&(st.filter==='All'||F[l.type].l===st.filter)).sort((a,b)=>b.t.localeCompare(a.t));
 const ns=D.notes.filter(n=>n.client===c.id&&n.day===day),is=D.incidents.filter(i=>i.client===c.id&&i.day===day);
 const wk=weekOf(day);
 return{t:`${c.first}'s week`,sub:'Every carer, every shift',menu:st.role==='carer',body:`
 <div class="wk"><button class="ib" data-act="wk" data-id="-7" aria-label="Last week">${ic('back')}</button>${wk.map(d=>{const has=D.logs.some(l=>l.c===c.id&&l.day===d)||D.notes.some(n=>n.client===c.id&&n.day===d);const inc=D.incidents.some(x=>x.client===c.id&&x.day===d);
  return`<button class="dy${d===TODAY?' today':''}" data-act="day" data-id="${d}" aria-pressed="${d===day}" ${d>TODAY?'disabled':''} aria-label="${dayName(d,1)}">${dayName(d).slice(0,3)}<b>${+d.slice(8)}</b><i class="${inc?'red':has?'':'no'}"></i></button>`}).join('')}<button class="ib" data-act="wk" data-id="7" aria-label="Next week" ${wk[6]>=TODAY?'disabled':''}>${ic('next')}</button></div>
 <div class="sec"><h3>${day===TODAY?'Today, ':''}${dayName(day,1)}</h3>${day!==TODAY?`<button class="tl" data-act="day" data-id="${TODAY}">Back to today</button>`:''}</div>
 <button class="row" data-go="trends">${ic('chart')}<span class="grow"><b>Trends</b><i>Seizures, sleep, meals and more, week by week</i></span>${ic('next')}</button>
 ${ns.length||is.length?'':`<p class="hint">No handover notes this day yet.</p>`}
 ${ns.map(noteCard).join('')}${is.map(incCard).join('')}
 <div class="sec"><h3>Day summary</h3></div>${sumCard(c.id,day)}
 <div class="sec"><h3>Everything logged</h3><span class="meta">${L.length} entr${L.length===1?'y':'ies'}</span></div>
 <div class="fchips" role="group">${types.map(t=>`<button class="chip" data-act="filter" data-id="${esc(t)}" aria-pressed="${st.filter===t}">${esc(t)}</button>`).join('')}</div>
 <div class="card">${L.map(logRow).join('')||'<p class="empty">Nothing logged.</p>'}</div>`}},
cnotes:()=>({t:'Shift notes',sub:CC().name,body:(D.notes.filter(n=>n.client===st.client).map(noteCard).join('')||'<p class="empty">No notes yet.</p>')+'<p class="small mute">Every carer on the team can read these.</p>'}),
'c-plan':()=>planRead(true),
'c-plan-read':()=>planRead(false),
'c-incidents':()=>{const L=D.incidents.filter(i=>i.client===st.client);return{t:'Incidents',sub:CC().name,menu:1,body:L.map(incCard).join('')||'<p class="empty">No incidents.</p>',foot:`<button class="btn red" data-act="incstart">${ic('alert')} Report incident</button>`}},
inc:id=>{const i=D.incidents.find(x=>x.id===id),fam=st.role==='family';if(!i)return{t:'Incident',body:'<p class="empty">This incident is no longer here.</p>'};if(fam&&!D.incSeen[id])D.incSeen[id]=Date.now();const wait=st.pendInc?.has(id);return{t:'Incident',sub:(C(i.client)?.name||'')+' · '+whenOf(i),body:`<div class="warn">${ic('alert')} ${esc(i.kind)} · Hurt: ${esc(i.hurt)} · ${esc(i.status)}</div>
 <div class="card"><h3>What happened</h3><p style="margin:0">${esc(i.what)}</p><p class="meta" style="margin:6px 0 0">Where: ${esc(i.where||'')}${i.wit&&arr(i.wit).length?' · Seen by: '+esc(arr(i.wit).join(', ')):''}</p></div>
 ${arr(i.body).length?`<div class="card"><h3>Injury</h3><p style="margin:0">${esc(arr(i.body).join(', '))}</p></div>`:''}
 <div class="card"><h3>What was done</h3><p style="margin:0">${esc(i.action)}</p></div>
 ${wait?`<div class="warn">${ic('clock')}<span>Not sent yet. It sends by itself when there is signal. If it is urgent, phone the family or manager now.</span></div>`:''}
 <p class="meta">Reported by ${esc(i.by)}.${wait?'':' Family and managers were alerted at the same time.'}${i.closedBy?` Closed by ${esc(i.closedBy)}.`:''}</p>`,
 foot:fam&&i.status==='Open'?`<button class="btn" data-act="closeinc" data-id="${id}">${ic('check')} Mark as handled</button>`:''}},
incform:()=>{const s=st.inc.step,stp=INC[s];st.cf=stp.f;const d=st.draft;
 const body=s<5?fields(stp.f,true)+(s===2?`<button class="btn alt red" data-act="mic">${ic('mic')} Speak</button>`:''):`<div class="card"><p style="margin:0"><b>${esc(d.kind)}</b> · ${fmt(d.t)} · ${esc(d.where)}</p><p style="margin:6px 0 0">${esc(d.what)}</p><p class="meta" style="margin:6px 0 0">Hurt: ${esc(d.hurt)}${arr(d.body).length?' ('+esc(arr(d.body).join(', '))+')':''}<br>Done: ${esc(arr(d.act).join(', '))}${d.more?'. '+esc(d.more):''}</p></div><p class="small">Sending alerts <b>family</b> and <b>managers</b> at the same time. No review step.</p>`;
 return{t:'Report incident',sub:`Step ${s+1} of 6 · ${CC().name}`,body:`<div class="steps">${INC.map((_,k)=>`<span class="${k<=s?'on':''}"></span>`).join('')}</div><h3 style="margin:4px 0 0;font-size:1.15em">${stp.h}</h3>${body}<p class="small mute">Saved as you go.</p>`,
 foot:s<5?`<div class="two">${s?'<button class="btn alt red" data-act="incprev">Back</button>':''}<button class="btn red" data-act="incnext" ${ok(stp.f)?'':'disabled'}>Next</button></div>`:`<button class="btn red" data-act="incsend">${ic('alert')} Send incident</button>`}},
/* family */
'f-updates':()=>{const c=CC();const items=[...D.notes.filter(n=>n.client===c.id).map(n=>({d:n.day,a:n.at||0,o:n.ord||0,h:noteCard(n)})),...D.reports.filter(n=>n.client===c.id).map(n=>({d:n.day,a:n.at||0,o:n.ord||0,h:noteCard(n)})),...D.incidents.filter(i=>i.client===c.id).map(i=>({d:i.day,a:i.at||0,o:i.ord||0,h:incCard(i)}))].sort((a,b)=>b.d.localeCompare(a.d)||(b.a||0)-(a.a||0)||b.o-a.o);if(famUnseen())D.updSeen=Date.now();
 const open=D.incidents.filter(i=>i.client===c.id&&i.status==='Open').length;
 return{t:`Updates for ${c.first}`,sub:open?`${open} open incident${open>1?'s':''}`:'Newest first',body:`${alertsNudge()}${pickRow()}<div class="sec"><h3>${esc(c.first)}'s day so far</h3><button class="tl" data-go="c-log">Full log</button></div>${sumCard(c.id)}<div class="sec"><h3>Notes and incidents</h3></div>`+(items.map(x=>x.h).join('')||`<p class="empty">No notes yet. Carers' handovers and incidents show here.</p>`),foot:`<button class="btn alt" data-go="export">${ic('file')} Export PDF</button>`}},
note:id=>{const n=(D.notes.find(x=>x.id===id)||D.reports.find(x=>x.id===id)),fam=st.role==='family';return{t:n.kind,sub:whenOf(n)+' · '+C(n.client).name,body:`<div class="card"><p style="margin:0 0 8px">${esc(n.text)}</p><p class="meta" style="margin:0">Mood: <b>${esc(n.mood)}</b>${n.language?` · spoke ${esc(n.language)}`:''}${n.confirmed?' · read back and confirmed':''}</p>${n.sum&&n.sum.length?`<hr style="border:0;border-top:1px solid var(--line)">${n.sum.map(x=>`<div class="meta">${esc(x)}</div>`).join('')}`:''}</div>
 ${n.checklist?`<div class="card"><h3>Checklist</h3>${CHECKLIST.map(i=>`<div class="meta"><b>${esc(i.label)}:</b> ${esc(answerText(n.checklist[i.key])||'not answered')}</div>`).join('')}</div>`:''}
 ${n.unclear?`<div class="warn">${ic('alert')}<span>Unclear: ${esc(n.unclear)}</span></div>`:''}
 ${n.originalText?`<div class="card"><h3>Original words (${esc(n.language)})</h3><p style="margin:0">${esc(n.originalText)}</p></div>`:''}
 ${n.audioFile?`<div class="card media" data-media="${esc(n.id)}"><h3>Voice note and ID video</h3><p class="fname">${esc(n.audioFile)}<br>${esc(n.videoFile||'')}</p><div class="mbox">${n.media?'<p class="meta">Loading…</p>':'<p class="meta">No recording.</p>'}</div></div>`:''}
 ${n.photos?`<div class="photos">${Array.from({length:n.photos},()=>`<div class="photo">${ic('cam')}</div>`).join('')}</div>`:''}
 <p class="meta">From ${esc(n.by)} (carer)</p>${n.replies.map(r=>`<div class="reply"><b>${esc(r.by)}:</b> ${esc(r.text)}</div>`).join('')}
 ${fam?`<div class="lbl">Reply to ${esc(n.by)}</div><textarea data-f="reply" style="min-height:70px" placeholder="Say thanks or ask a question…"></textarea>`:''}`,
 foot:fam?`<div class="two"><button class="btn alt" data-act="thanks" data-id="${id}" ${n.thanks?'disabled':''}>${ic('heart')} ${n.thanks?'Thanked':'Thanks'}</button><button class="btn" data-act="reply" data-id="${id}">Reply</button></div>`:''}},
'f-plan':()=>{const c=CC();const ps=D.plan.filter(p=>p.client===c.id);const cats=[...new Set(ps.map(p=>p.cat))];return{t:`${c.first}'s care plan`,sub:'Carers are alerted when you change it',body:pickRow()+(ps.length?'':'<p class="empty">No instructions yet. Add the things a new carer must know.</p>')+cats.map(c=>`<div class="sec"><h3>${esc(c)}</h3></div>`+ps.filter(p=>p.cat===c).map(p=>`<button class="note" data-go="pedit:${p.id}"><b>${esc(p.title)}</b><p>${esc(p.body)}</p><span class="ver">Changed by ${esc(p.by)}, ${esc(p.date)}${p.old.length?` · ${p.old.length} old version${p.old.length>1?'s':''}`:''}</span></button>`).join('')).join(''),foot:`<button class="btn" data-go="pedit:new">${ic('plus')} Add instruction</button>`}},
pedit:id=>{const p=D.plan.find(x=>x.id===id)||{title:'',body:'',cat:'',old:[]};if(st.draft._p!==id){st.draft={_p:id,ptitle:p.title,pbody:p.body,cat:p.cat||'Routines'}}st.cf=[];return{t:id==='new'?'New instruction':'Edit instruction',body:`<div class="lbl">Section</div>${chips('cat',['Medicines','Seizures','Eating and drinking','Toilet','Calming','Routines','Recipes'])}
 <div class="lbl">Title</div><input type="text" data-f="ptitle" value="${esc(st.draft.ptitle)}" placeholder="e.g. Bedtime routine">
 <div class="lbl">Instruction</div><textarea data-f="pbody" placeholder="Plain words, like you'd tell a new carer.">${esc(st.draft.pbody)}</textarea>
 ${p.old.length?`<div class="lbl">Old versions (kept forever)</div>${p.old.slice().reverse().map(o=>`<div class="card"><del>${esc(o.body)}</del><div class="ver">${esc(o.by)}, ${esc(o.date)}</div></div>`).join('')}`:''}
 <p class="small mute">Saving alerts every carer on ${esc(CC().first)}'s team.</p>`,foot:`${id!=='new'?`<button class="btn alt" data-act="pdel" data-id="${id}">${st.pdel===id?'Tap again to remove':'Remove'}</button>`:''}<button class="btn" data-act="psave" data-id="${id}">${ic('check')} Save and alert carers</button>`}},
/* setup: people we support, schedule, medicines, goals (family and managers) */
pset:id=>{const c=C(id);if(!c)return S.empty();const n=k=>(D[k][id]||[]).length,pl=D.plan.filter(p=>p.client===id).length;
 return{t:c.name,sub:'Set up for carers',body:`<div class="pills">${c.flags.map(f=>`<span class="tag sand">${esc(f)}</span>`).join('')||'<span class="meta">No needs added yet</span>'}</div>
 ${[['cedit:'+id,'user','Details','Name, needs, water goal, usual shift'],['sedit:'+id,'clock','Daily schedule',`${n('sched')} item${n('sched')===1?'':'s'}`],['mlist:'+id,'pill','Medicines',`${n('meds')} medicine${n('meds')===1?'':'s'}`],['gedit:'+id,'target','NDIS goals',`${n('goals')} goal${n('goals')===1?'':'s'}`]].map(([g,i,b,t])=>`<button class="row" data-go="${g}">${ic(i)}<span class="grow"><b>${b}</b><i>${t}</i></span>${ic('next')}</button>`).join('')}
 <button class="row" data-act="planfor" data-id="${esc(id)}">${ic('book')}<span class="grow"><b>Care plan</b><i>${pl} instruction${pl===1?'':'s'}</i></span>${ic('next')}</button>
 <p class="hint">Carers see all of this, and get an alert when the care plan changes.</p>`}},
cedit:id=>{const c=C(id)||{};if(st.draft._c!==id){st.draft={_c:id,cfirst:c.first||'',clast:(c.name||'').replace(c.first||'','').trim(),cage:c.age||'',cflags:(c.flags||[]).join(', '),cwater:c.water?String(c.water/1000)+' L':'1.5 L',cshift:c.shift||'',eAM:c.expect?.AM??'',ePM:c.expect?.PM??'',eSl:c.expect?.Sleepover??''}}st.cf=[];const d=st.draft;
 return{t:id==='new'?'Add a person':'Details',sub:id==='new'?'Someone your team supports':c.name,body:`${authErr()}
 <div class="two"><div><div class="lbl">First name</div><input type="text" data-f="cfirst" value="${esc(d.cfirst)}" autocomplete="off"></div><div><div class="lbl">Last name <span style="font-weight:400">(optional)</span></div><input type="text" data-f="clast" value="${esc(d.clast)}" autocomplete="off"></div></div>
 <div class="lbl">Age <span style="font-weight:400">(optional)</span></div><input type="number" inputmode="numeric" data-f="cage" value="${esc(d.cage)}">
 <div class="lbl">Needs carers should know at a glance <span style="font-weight:400">(comma between each)</span></div><input type="text" data-f="cflags" value="${esc(d.cflags)}" placeholder="e.g. Epilepsy, Soft food, No nuts">
 <div class="lbl">Water goal each day</div>${chips('cwater',['1 L','1.5 L','2 L','2.5 L','3 L'])}
 <div class="lbl">Usual shift <span style="font-weight:400">(optional)</span></div><input type="text" data-f="cshift" value="${esc(d.cshift)}" placeholder="e.g. Weekdays 2:00 to 6:00 pm">
 <div class="lbl">Shifts expected each week <span style="font-weight:400">(for the weekly check)</span></div>
 <div class="grid3"><div><div class="lbl sm">Morning</div><input type="number" inputmode="numeric" min="0" data-f="eAM" value="${esc(d.eAM)}"></div><div><div class="lbl sm">Afternoon</div><input type="number" inputmode="numeric" min="0" data-f="ePM" value="${esc(d.ePM)}"></div><div><div class="lbl sm">Sleepover</div><input type="number" inputmode="numeric" min="0" data-f="eSl" value="${esc(d.eSl)}"></div></div>
 ${id!=='new'?`<button class="tl red" data-act="cdel" data-id="${esc(id)}">${st.delArm===id?'Tap again to remove '+esc(c.first):'Remove this person'}</button>`:''}`,
 foot:`<button class="btn" data-act="csave" data-id="${esc(id)}">${ic('check')} ${id==='new'?'Add person':'Save'}</button>`}},
sedit:id=>{const c=C(id);if(!c)return S.empty();const sch=D.sched[id]||[];st.draft.st??='';st.cf=[];
 return{t:'Daily schedule',sub:c.name,body:`${authErr()}
 ${sch.length?`<div class="card">${sch.map((x,k)=>`<div class="srow"><time>${fmt(x[0])}</time><span class="grow">${esc(x[1])}${x[2]?`<i>Logs as ${esc((F[x[2]]?.l)||'end of shift')}</i>`:''}</span><button class="ib" data-act="sdel" data-id="${k}" aria-label="Remove ${esc(x[1])}">${ic('x')}</button></div>`).join('')}</div>`:'<p class="empty">No schedule yet. Add the things that happen most days.</p>'}
 <div class="card"><h3>Add to the schedule</h3>
 <div class="two"><div><div class="lbl">Time</div><input type="time" data-f="stime" value="${esc(st.draft.stime||'')}"></div><div><div class="lbl">What happens</div><input type="text" data-f="stext" value="${esc(st.draft.stext||'')}" placeholder="e.g. Lunch"></div></div>
 <div class="lbl">Tapping it opens <span style="font-weight:400">(optional)</span></div>${chips('stype',Object.keys(SLOG))}
 <button class="btn" style="margin-top:12px" data-act="sadd" data-id="${esc(id)}">${ic('plus')} Add</button></div>`}},
mlist:id=>{const c=C(id);if(!c)return S.empty();const ms=D.meds[id]||[];
 return{t:'Medicines',sub:c.name,body:`${ms.map(m=>`<button class="row" data-go="medit:${esc(id)}|${esc(m.id)}">${ic('pill')}<span class="grow"><b>${esc(m.name)}</b><i>${esc(m.dose)} · ${esc(m.when)}</i></span>${m.prn?'<span class="tag sand">If needed</span>':''}${ic('next')}</button>`).join('')||'<p class="empty">No medicines yet.</p>'}
 <p class="hint">Carers tick these off in Quick log, Medicine.</p>`,foot:`<button class="btn" data-go="medit:${esc(id)}|new">${ic('plus')} Add medicine</button>`}},
medit:arg=>{const[cid,mid]=String(arg).split('|');const c=C(cid);if(!c)return S.empty();const m=(D.meds[cid]||[]).find(x=>x.id===mid)||{};
 if(st.draft._m!==arg){st.draft={_m:arg,mname:m.name||'',mdose:m.dose||'',mwhen:m.when||'',mprn:m.prn?'Only if needed':'Every day'}}const d=st.draft;st.cf=[];
 return{t:mid==='new'?'Add medicine':'Medicine',sub:c.name,body:`${authErr()}
 <div class="lbl">Name</div><input type="text" data-f="mname" value="${esc(d.mname)}" placeholder="e.g. Keppra (levetiracetam)">
 <div class="lbl">Dose</div><input type="text" data-f="mdose" value="${esc(d.mdose)}" placeholder="e.g. 500 mg tablet">
 <div class="lbl">When</div><input type="text" data-f="mwhen" value="${esc(d.mwhen)}" placeholder="e.g. 8:00 am and 8:00 pm">
 <div class="lbl">How often</div>${chips('mprn',['Every day','Only if needed'])}
 <p class="hint">Copy it exactly from the pharmacy label or medication chart.</p>
 ${mid!=='new'?`<button class="tl red" data-act="mdel" data-id="${esc(arg)}">${st.delArm===arg?'Tap again to remove':'Remove this medicine'}</button>`:''}`,
 foot:`<button class="btn" data-act="msave" data-id="${esc(arg)}">${ic('check')} Save</button>`}},
gedit:id=>{const c=C(id);if(!c)return S.empty();const gs=D.goals[id]||[];st.cf=[];
 return{t:'NDIS goals',sub:c.name,body:`${gs.length?`<div class="card">${gs.map((g,k)=>`<div class="srow"><span class="grow">${esc(g)}</span><button class="ib" data-act="gdel" data-id="${k}" aria-label="Remove ${esc(g)}">${ic('x')}</button></div>`).join('')}</div>`:'<p class="empty">No goals yet. Use the goals from the NDIS plan.</p>'}
 <div class="card"><h3>Add a goal</h3><input type="text" data-f="gtext" value="${esc(st.draft.gtext||'')}" placeholder="e.g. Catch the bus with support">
 <button class="btn" style="margin-top:12px" data-act="gadd" data-id="${esc(id)}">${ic('plus')} Add goal</button></div><p class="hint">Carers log progress on these in Quick log, NDIS goals.</p>`}},
'f-progress':()=>trendsScreen(),
trends:()=>trendsScreen(),
export:()=>{st.draft.from??=addD(TODAY,-30);st.draft.to??=TODAY;st.draft.inc??=['Shift notes','Incidents','Daily charts','Photos'];st.cf=[];
 const n=D.notes.filter(x=>x.client===st.client&&x.day>=st.draft.from&&x.day<=st.draft.to).length,i=D.incidents.filter(x=>x.client===st.client&&x.day>=st.draft.from&&x.day<=st.draft.to).length;
 return{t:'Export notes',sub:'For NDIS reviews',body:`<div class="two"><div><div class="lbl">From</div><input type="date" data-f="from" value="${esc(st.draft.from)}"></div><div><div class="lbl">To</div><input type="date" data-f="to" value="${esc(st.draft.to)}"></div></div>
 <div class="lbl">Include</div>${chips('inc',['Shift notes','Incidents','Daily charts','Seizure log','Photos'],true)}<p><b>${n} notes, ${i} incident${i===1?'':'s'}</b></p>`,foot:`<button class="btn" data-go="pdf">${ic('file')} Make PDF</button>`}},
pdf:()=>{const inc=arr(st.draft.inc),f=st.draft.from,t=st.draft.to;const ns=inc.includes('Shift notes')?D.notes.filter(x=>x.client===st.client&&x.day>=f&&x.day<=t):[];const is=inc.includes('Incidents')?D.incidents.filter(x=>x.client===st.client&&x.day>=f&&x.day<=t):[];
 const sz=inc.includes('Seizure log')?D.logs.filter(l=>l.c===st.client&&l.type==='seizure'&&l.day>=f&&l.day<=t):[];
 return{t:'PDF preview',sub:'Save PDF opens the print screen',body:`<div class="paper"><h4>${esc(CC().name)} · care notes</h4><div>${esc(f)} to ${esc(t)} · CareNotes${CS.team?' · '+esc(CS.team.team):''}</div><hr>
 ${ns.map(n=>`<div class="pi"><b>${esc(whenOf(n))} · ${esc(n.kind)}</b> (${esc(n.by)})<br>${esc(n.text)}</div>`).join('')}
 ${is.map(x=>`<div class="pi inc"><b>Incident · ${esc(whenOf(x))} · ${esc(x.kind)}</b><br>${esc(x.what)}<br><i>${esc(x.action)}</i></div>`).join('')}
 ${sz.length?'<hr><b>Seizure log</b>'+sz.map(l=>`<div>${esc(l.day)} ${fmt(l.t)}: ${esc(F.seizure.sum(l.d))}</div>`).join(''):''}
 ${inc.includes('Daily charts')?'<hr><b>Daily charts:</b> water, food, sleep, toilet and mood tables for each day':''}${!ns.length&&!is.length?'<p>No notes in these dates.</p>':''}<hr><div style="color:#55625d">Made ${new Date().toLocaleDateString('en-AU',{timeZone:'Australia/Sydney'})}</div></div>`,
 foot:`<button class="btn" data-act="pdfdone">${ic('check')} Save PDF</button>`}},
empty:()=>({t:'CareNotes',body:`<div class="emptyhero">${ic('users')}<h3>No one added yet</h3><p class="meta">${canEdit()?'Add the person your team supports. Then add their schedule, medicines and care plan, and invite carers.':'Your team hasn\'t added anyone yet. Ask your family contact or manager to add the person you support.'}</p>${canEdit()?`<button class="btn" data-go="cedit:new">${ic('plus')} Add a person</button>`:''}</div>`}),
howto:()=>({t:'Put it on your phone',sub:'Like a real app, free',body:installCard()}),
signin:()=>({t:'Sign in',sub:'CareNotes cloud',body:`${authErr()}
 <div class="lbl">Email</div><input type="email" data-f="email" value="${esc(st.draft.email||'')}" autocomplete="email" inputmode="email">
 <div class="lbl">Password</div><input type="password" data-f="pw" autocomplete="current-password">
 <button class="tl" data-act="forgot">Forgot password?</button>
 <p class="hint">New here? <button class="tl" data-act="auth" data-id="signup">Create an account</button></p>`,foot:`<button class="btn" data-act="signin" ${st.busy?'disabled':''}>${st.busy?'Signing in…':'Sign in'}</button>`}),
signup:()=>({t:'Create account',sub:'Use the email your manager invited',body:`${authErr()}
 ${joinCode()?`<div class="card soft"><p style="margin:0">Invite code <b class="mono">${esc(showCode(joinCode()))}</b> is saved. Create your account with the email your invite was for, and you'll join straight away.</p></div>`:''}
 <div class="lbl">Your first name</div><input type="text" data-f="name" value="${esc(st.draft.name||'')}" autocomplete="given-name">
 <div class="lbl">Email</div><input type="email" data-f="email" value="${esc(st.draft.email||'')}" autocomplete="email" inputmode="email">
 <div class="lbl">Password (at least 8 characters)</div><input type="password" data-f="pw" autocomplete="new-password">
 <p class="hint">Only people your team invites can see its notes. Starting a new team? Create an account first.</p>
 <p class="hint">Already have an account? <button class="tl" data-act="auth" data-id="signin">Sign in</button></p>`,foot:`<button class="btn" data-act="signup" ${st.busy?'disabled':''}>${st.busy?'Creating…':'Create account'}</button>`}),
checkemail:()=>({t:'Check your email',sub:esc(st.draft.email||''),body:`<div class="card"><h3>One more step</h3><p style="margin:0">We sent a link to <b>${esc(st.draft.email||'your email')}</b>. Open it on this phone, then come back and sign in.</p></div><p class="hint">Can't see it? Check junk mail.</p>`,foot:`<button class="btn" data-act="auth" data-id="signin">I've opened the link</button>`}),
team:()=>({t:'Join a team',sub:CS.user?.email||'',body:`${authErr()}
 <div class="card"><h3>Have an invite?</h3><p class="meta" style="margin:0 0 6px">Your manager sends you a link and an invite code for <b>${esc(CS.user?.email||'your email')}</b>.</p>
 <div class="lbl">Invite code</div><input type="text" data-f="jcode" value="${esc(st.draft.jcode??showCode(joinCode()))}" placeholder="8 letters and numbers" autocapitalize="characters" autocomplete="off" spellcheck="false">
 <button class="btn" style="margin-top:12px" data-act="teamjoin" ${st.busy?'disabled':''}>${ic('check')} Join team</button></div>
 <div class="card"><h3>Starting a new team?</h3><p class="meta" style="margin:0 0 6px">You'll be its manager, and can invite carers and family.</p>
 <div class="lbl">Team name</div><input type="text" data-f="teamname" value="${esc(st.draft.teamname||'')}" placeholder="e.g. CCDAS">
 <button class="btn" style="margin-top:12px" data-act="teamnew" ${st.busy?'disabled':''}>${ic('plus')} Create team</button></div>
 <button class="tl" data-act="signout">Sign out</button>`}),
people:()=>{const p=st.people;return{t:'People and invites',sub:CS.team?.team||'',body:`${authErr()}
 ${p?`<div class="sec"><h3>In the team</h3></div>${p.members.map(m=>`<div class="row"><span class="av">${esc((m.name||'?').slice(0,2).toUpperCase())}</span><span class="grow"><b>${esc(m.name)}</b><i>${esc(ROLE[m.role]||m.role)}</i></span>${m.user_id!==CS.user?.id?`<button class="tl red" data-act="unmember" data-id="${esc(m.user_id)}">${st.unm===m.user_id?'Tap again':'Remove'}</button>`:''}</div>`).join('')}
 ${p.invites.length?`<div class="sec"><h3>Invited, not joined yet</h3></div>${p.invites.map(i=>`<div class="row"><span class="grow"><b>${esc(i.name)}</b><i>${esc(i.email)} · ${esc(ROLE[i.role]||i.role)}</i>${i.code?`<i>Code <span class="mono">${esc(showCode(i.code))}</span></i>`:''}</span>${i.code?`<button class="tl" data-act="reinvite" data-id="${esc(i.id)}">Send</button>`:''}<button class="tl" data-act="uninvite" data-id="${esc(i.id)}">Cancel</button></div>`).join('')}`:''}`:'<p class="hint">Loading…</p>'}
 <div class="card"><h3>Invite someone</h3>
 <div class="lbl">First name</div><input type="text" data-f="iname" value="${esc(st.draft.iname||'')}">
 <div class="lbl">Email</div><input type="email" data-f="iemail" value="${esc(st.draft.iemail||'')}" inputmode="email">
 <div class="lbl">Role</div>${chips('irole',['Carer','Family','Manager'])}
 <button class="btn" style="margin-top:12px" data-act="invite" ${st.busy?'disabled':''}>${ic('plus')} Add invite</button>
 <p class="hint" style="margin-top:8px">Then send them the invite message. Its link and code only work with that email.</p></div>
 ${st.inviteNote?`<div class="card soft"><p style="margin:0">${st.inviteNote}</p><button class="btn sm" style="margin-top:10px" data-act="shareinv">${ic('check')} Copy or share invite message</button></div>`:''}`}},
newpw:()=>({t:'Change password',body:`${authErr()}<div class="lbl">New password (at least 8 characters)</div><input type="password" data-f="pw" autocomplete="new-password">`,foot:`<button class="btn" data-act="setpw">${ic('check')} Save password</button>`}),
me:()=>{const fam=st.role==='family';st.draft.melang??=D.me.lang;return{t:'Me',sub:`${D.me.name||'You'} · ${ROLE[CS.team?.role]||(fam?'Family':'Carer')}${CS.team?' · '+CS.team.team:''}`,body:`
 ${cloudCard()}
 ${alertsCard()}
 ${fam?'':`<div class="card"><h3>About you</h3>${CS.user?`<p class="hint">Signed in as <b>${esc(D.me.name)}</b></p>`:`<div class="lbl">Your first name</div><input type="text" data-f="mename" value="${esc(st.draft.mename??D.me.name)}" autocomplete="given-name">`}
 <div class="lbl">Language you speak your notes in</div>${chips('melang',LANGUAGES)}<button class="btn sm" style="margin-top:10px" data-act="mesave">${ic('check')} Save</button></div>`}
 <div class="card">
 <div class="switch"><span>Larger text</span><button class="tg" role="switch" aria-checked="${st.fs>17}" data-act="fs" aria-label="Larger text"></button></div>
 <div class="switch"><span>Dark mode</span><button class="tg" role="switch" aria-checked="${st.dark}" data-act="dark" aria-label="Dark mode"></button></div></div>
 ${fam?`<div class="sec"><h3>People we support</h3><button class="tl" data-go="cedit:new">${ic('plus')} Add</button></div>${D.clients.map(c=>`<button class="row" data-go="pset:${esc(c.id)}"><span class="av">${esc(c.ini)}</span><span class="grow"><b>${esc(c.name)}</b><i>${(D.sched[c.id]||[]).length} schedule · ${(D.meds[c.id]||[]).length} medicines · ${D.plan.filter(p=>p.client===c.id).length} care plan</i></span>${ic('next')}</button>`).join('')||'<p class="empty">No one yet.</p>'}
 <button class="row" data-go="export">${ic('file')}<span class="grow"><b>Export PDF</b><i>For NDIS reviews</i></span>${ic('next')}</button>
 <button class="row" data-go="c-report">${ic('mic')}<span class="grow"><b>Shift reports</b><i>Voice notes, videos and weekly check</i></span>${ic('next')}</button>
 <button class="row" data-go="f-incidents">${ic('alert')}<span class="grow"><b>All incidents</b><i>Open and closed</i></span>${ic('next')}</button>
 ${isAdmin()?`<button class="row" data-act="people">${ic('users')}<span class="grow"><b>People and invites</b><i>Invite carers and family</i></span>${ic('next')}</button>`:''}`:''}
 ${installCard()}
 ${sampleCard()}<p class="small mute">${CS.team?`Saved on this phone and in ${esc(CS.team.team)}'s cloud.`:'Everything is saved on this phone only.'}</p>
 <p class="small mute" style="text-align:center">CareNotes by CCDAS · version 0.8.1</p>`}},
'f-incidents':()=>({t:'All incidents',sub:CC().name,body:D.incidents.filter(i=>i.client===st.client).map(incCard).join('')||'<p class="empty">No incidents.</p>'})
};
function planAlerts(cid){return D.plan.filter(p=>(!cid||p.client===cid)&&p.at&&p.by!==D.me.name&&p.at>(D.since0||0)&&p.at>(D.planSeen[p.client]||0))}
function famUnseen(){const since=Math.max(D.updSeen||0,D.since0||0);return[...D.notes,...D.reports,...D.incidents].filter(x=>x.at&&x.at>since&&x.by!==D.me.name).length}
/* Incident alerts. Family and managers get the same alert at the same moment: a red bar on every screen
   until they open the incident, plus a pop-up and a buzz when it arrives. Open incidents nobody has handled count, however old. */
function newIncidents(){return st.role==='family'?incidentsToAlert(D.incidents,{me:D.me.name,seen:D.incSeen}):[]}
function alertBar(){const L=newIncidents();if(!L.length)return'';const i=L[0],who=C(i.client)?.first;
 return`<button class="alertbar" data-act="openinc" data-id="${esc(i.id)}">${ic('alert')}<span><b>${L.length>1?`${L.length} new incidents`:'New incident'}: ${esc(i.kind)}${who?' · '+esc(who):''}</b><br>${esc(whenOf(i))} · from ${esc(i.by)}. Tap to read.</span></button>`}
const alerted=new Set();
function notifyIncidents(){const fresh=newIncidents().filter(i=>!alerted.has(i.id));if(!fresh.length)return;fresh.forEach(i=>alerted.add(i.id));const i=fresh[0];
 push(`New incident: ${i.kind}${C(i.client)?' · '+C(i.client).first:''}`);try{navigator.vibrate?.([300,120,300,120,300])}catch{}}
/* Incidents go to the cloud straight away, and the carer is told plainly whether they went. */
function sendNow(id){if(!SY){toast('Saved on this phone only. Sign in so family and managers get it.');return}
 if(!navigator.onLine){toast('No signal. Saved on this phone. It sends by itself when there is signal. If it is urgent, phone the family or manager now.');return}
 toast('Sending to family and managers…');SY.sync().then(()=>{if(SY&&!SY.isSent(id)){refresh();toast('Not sent yet. It keeps trying by itself. If it is urgent, phone the family or manager now.')}})}
/* The date moves on at midnight even when the app stays open. A sleepover that is still on carries on into the new day. */
function newDay(){const t=todayLocal();if(t===TODAY)return false;if(st.day===TODAY)st.day=t;TODAY=t;rollShifts(D,TODAY);return true}
function refresh(){const y=app.querySelector('.body')?.scrollTop;render();const b=app.querySelector('.body');if(b&&y)b.scrollTop=y;openWanted()}
/* Lock-screen alerts (web push). Family and managers can get an alert on their phone when a carer reports
   an incident, even when CareNotes is closed. The lock screen only says "New incident": no names or details. */
const appUrl=()=>new URL('./',location.href).href;
const pushState=()=>pushSupport({hasSW:'serviceWorker' in navigator,hasPush:'PushManager' in window,hasNotification:'Notification' in window,permission:globalThis.Notification?.permission,ios:isIOS(),standalone:standalone()});
/* The service worker shows the alerts. Give up after 10 seconds if this browser won't start it (some private modes). */
const swReady=()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,no)=>setTimeout(()=>no(Object.assign(new Error('No service worker'),{name:'AbortError'})),10000))]);
async function pushSub(){try{const reg=await navigator.serviceWorker?.getRegistration();return(await reg?.pushManager?.getSubscription())||null}catch{return null}}
/* Is this phone getting alerts? On sign-in it also re-saves the subscription, in case the phone renewed it. */
async function checkPush(resave){if(!CS.team||pushState()!=='ok'||Notification.permission!=='granted'){if(st.pushOn!==false){st.pushOn=false;if(st.role)refresh()}return}
 const sub=await pushSub();const on=Boolean(sub);if(on&&resave){try{const api=await getApi();await api.savePush?.(subRow(sub,appUrl()))}catch{}}
 if(on!==st.pushOn){st.pushOn=on;if(st.role)refresh()}}
async function pushDrop(){const sub=await pushSub();if(sub){try{const api=await getApi();await api.dropPush?.(sub.endpoint)}catch{}await sub.unsubscribe().catch(()=>{})}st.pushOn=false}
function pushErr(e){if(e?.status===404)return'Alerts are not switched on in the cloud yet. Try again later.';if(e?.name==='NotAllowedError')return'Alerts are blocked. Allow notifications for CareNotes in your phone settings.';
 if(e?.name==='AbortError'||e?.name==='InvalidStateError')return'This phone could not turn on alerts. Try again in a minute.';return friendly(e)}
/* The carer's phone asks the cloud to send the alert once the incident is in the cloud. Retried after each sync until it goes. */
let flushing=false;
async function flushAlerts(){if(flushing||!SY||!CS.team||!D.alertQ.length)return;flushing=true;
 try{const api=await getApi();if(!api?.alert)return;D.alertQ=alertsDue(D.alertQ);
  for(const q of [...D.alertQ]){if(!SY?.isSent(q.id))continue;
   try{await api.alert(CS.team.id,q.id);D.alertQ=D.alertQ.filter(x=>x.id!==q.id)}catch(e){if(e?.status===403)D.alertQ=D.alertQ.filter(x=>x.id!==q.id);else break}}}
 catch{}finally{flushing=false;persist()}}
function alertsCard(){if(!isAdmin())return'';const s=pushState(),h=`<h3>${ic('bell')} Alerts on this phone</h3>`,off=st.pushBusy?'disabled':'';
 if(s==='install')return`<div class="card">${h}<p class="meta" style="margin:0">On iPhone, alerts work once CareNotes is on your Home Screen. Tap <b>Share</b>, then <b>Add to Home Screen</b>. Open CareNotes from there and turn alerts on.</p></div>`;
 if(s==='no')return`<div class="card">${h}<p class="meta" style="margin:0">This browser can't show alerts when CareNotes is closed. You still see them in the app.</p></div>`;
 if(s==='blocked')return`<div class="card">${h}<p class="meta" style="margin:0">Alerts are blocked for CareNotes on this phone. Allow notifications for this site in your phone settings, then come back here.</p></div>`;
 if(st.pushOn)return`<div class="card">${h}<p class="meta" style="margin:0 0 10px">On. You get an alert when a carer reports an incident, even when CareNotes is closed.</p><div class="dl"><button class="btn alt sm" data-act="pushtest" ${off}>${ic('bell')} Test alert</button><button class="btn alt sm" data-act="pushoff" ${off}>Turn off</button></div></div>`;
 return`<div class="card">${h}<p class="meta" style="margin:0 0 10px">Get an alert when a carer reports an incident, even when CareNotes is closed.</p><button class="btn" data-act="pushon" ${off}>${ic('bell')} Turn on alerts</button></div>`}
function alertsNudge(){if(!isAdmin()||st.pushOn!==false||D.pushNudge||pushState()!=='ok')return'';
 return`<div class="card soft"><p style="margin:0 0 10px">${ic('bell')} Get an alert on this phone when a carer reports an incident, even when CareNotes is closed.</p><div class="dl"><button class="btn sm" data-act="pushon" ${st.pushBusy?'disabled':''}>Turn on alerts</button><button class="btn alt sm" data-act="pushlater">Not now</button></div></div>`}
/* A tapped alert opens CareNotes at ...#inc=<id>. Open it as soon as the incident has arrived on this phone. */
function openWanted(){const id=st.openWanted;if(!id||st.role!=='family'||!D.incidents.some(i=>i.id===id))return;st.openWanted=null;A.openinc(id)}
function pickRow(){return D.clients.length>1?`<div class="fchips" role="group" aria-label="Who">${D.clients.map(c=>`<button class="chip" data-act="fpick" data-id="${esc(c.id)}" aria-pressed="${c.id===st.client}">${esc(c.first)}</button>`).join('')}</div>`:''}
const SAMPLE_IDS=new Set(['sam','rosa','jordan']);
function sampleCard(){if(!isAdmin()||!D.clients.some(c=>SAMPLE_IDS.has(c.id)))return'';return`<div class="card"><h3>Old sample data</h3><p class="meta" style="margin:0 0 10px">Sam, Rosa and Jordan are made-up people from the demo. Remove them and their notes from the team.</p><button class="btn alt red" data-act="unsample">${st.unArm?'Tap again to remove':'Remove sample data'}</button></div>`}
function tileStat(c,k){const L=todayLogs(c).filter(l=>l.type===k);const s=summary(c);
 if(k==='water')return`${(s.w/1000).toFixed(2).replace(/0$/,'')} L`;if(k==='meds')return`${s.med} of ${s.due}`;if(k==='seizure')return s.sz?`${s.sz} today`:'Start timer';
 if(k==='toilet'&&s.bw)return s.bw.day===TODAY?'BO today':'Last '+s.bw.day.slice(8)+'/'+s.bw.day.slice(5,7);
 return L.length?`${L.length} today`:'&nbsp;'}
function planRead(isTab){const c=CC();const ps=D.plan.filter(p=>p.client===c.id);const cats=[...new Set(ps.map(p=>p.cat))];if(planAlerts(c.id).length)D.planSeen[c.id]=Date.now();
 const meds=D.meds[c.id];
 return{t:`${c.first}'s care plan`,sub:'Read only for carers',menu:isTab,body:`<div class="pills">${c.flags.map(f=>`<span class="tag sand">${esc(f)}</span>`).join('')}</div>`+cats.map(k=>`<div class="sec"><h3>${esc(k)}</h3></div>`+ps.filter(p=>p.cat===k).map(p=>`<div class="card"><h3>${esc(p.title)}</h3><p style="margin:0 0 6px">${esc(p.body)}</p><span class="ver">Changed by ${esc(p.by)}, ${esc(p.date)}${p.fresh?' <span class="tag">New change</span>':''}</span></div>`).join('')).join('')+
 `<div class="sec"><h3>Medicine list</h3></div>${meds.length?'':'<p class="empty">No medicines added.</p>'}${meds.map(m=>`<div class="row">${ic('pill')}<span class="grow"><b>${esc(m.name)}</b><i>${esc(m.dose)} · ${esc(m.when)}</i></span>${m.prn?'<span class="tag sand">If needed</span>':''}</div>`).join('')}`}}
function medsScreen(){const c=CC();st.cf=[];const ms=D.meds[c.id];const L=todayLogs(c.id).filter(l=>l.type==='meds');
 if(!ms.length)return{t:'Medicine',sub:c.name,body:`<div class="emptyhero">${ic('pill')}<h3>No medicines added</h3><p class="meta">${canEdit()?`Add ${esc(c.first)}'s medicines so carers can tick them off.`:`Ask the family or manager to add ${esc(c.first)}'s medicines.`}</p>${canEdit()?`<button class="btn" data-go="mlist:${esc(c.id)}">${ic('plus')} Add medicines</button>`:''}</div>`};
 return{t:'Medicine',sub:c.name,body:`<p class="hint">Check the right person, medicine, dose, time and way before you give it.</p>`+ms.map(m=>{const g=L.filter(l=>l.d.med===m.name);const k='m_'+m.id;return`<div class="medrow"><div><b>${esc(m.name)}</b><span class="meta">${esc(m.dose)} · ${esc(m.when)}</span>${g.map(l=>`<div class="meta" style="color:var(--teal)">${esc(l.d.st)} ${fmt(l.t)} by ${esc(l.by)}</div>`).join('')}</div>${chips(k,m.prn?['Given','Not needed']:['Given','Refused','Missed','Held'])}${m.prn&&st.draft[k]==='Given'?`<input type="text" data-f="why_${m.id}" value="${esc(st.draft['why_'+m.id]||'')}" placeholder="Why was it needed?">`:''}</div>`}).join('')+`<div class="lbl">Time</div><input type="time" data-f="t" value="${esc(st.draft.t)}">`,
 foot:`<button class="btn" data-act="savemeds" ${ms.some(m=>st.draft['m_'+m.id])?'':'disabled'}>${ic('check')} Save</button>`}}
function szScreen(){const c=CC(),z=st.sz;st.cf=[];let top;
 if(!z)top=`<div class="timer"><p style="margin:0 0 10px"><b>Seizure happening now?</b><br>Start the timer, then keep ${esc(c.first)} safe.</p><button class="btn red" data-act="szstart">${ic('clock')} Start timer</button></div><div class="lbl">Already over? How long was it?</div>${chips('dur',['Under 1 min','1 to 2 min','2 to 5 min','Over 5 min'],false,true)}`;
 else if(z.run)top=`<div class="timer"><div class="big" id="szt">0:00</div><p id="szw" style="margin:10px 0 0">Keep them safe, on their side. Nothing in the mouth.</p></div><button class="btn red" data-act="szstop">Seizure stopped</button>`;
 else top=`<div class="timer"><div class="big">${esc(st.draft.dur)}</div><p style="margin:6px 0 0">Seizure length</p></div>`;
 const plan=D.plan.find(p=>p.client===c.id&&p.cat==='Seizures');
 return{t:'Seizure',sub:c.name,body:top+(plan?`<div class="card"><h3>${esc(c.first)}'s seizure plan</h3><p style="margin:0">${esc(plan.body)}</p></div>`:'')+((z&&!z.run)||st.draft.dur?fields(SZF,true):''),
 foot:(z&&!z.run)||st.draft.dur?`<button class="btn red" data-act="szsave">${ic('check')} Save seizure</button>`:''}}

/* ---------- render ---------- */
let tick=null;
const NOCLIENT=new Set(['me','people','cedit','newpw','howto','team','signin','signup','checkemail','empty']);
function render(){
 if(!st.role&&st.auth){const s=S[st.auth]();app.innerHTML=`<div class="hd"><button class="ib" data-act="authback" aria-label="Back">${ic('back')}</button><h2>${esc(s.t)}${s.sub?`<small>${esc(s.sub)}</small>`:''}</h2></div><div class="body">${s.body}</div>${s.foot?`<div class="foot">${s.foot}</div>`:''}<div class="toast" role="status"></div>`;strip();return}
 if(!st.role){app.innerHTML=`<div class="welcome"><div class="mark">C</div><h1>CareNotes</h1><p class="mute" style="margin:0">Shift notes, care plans and updates for the whole care team</p>
 <div class="feats"><span>Quick logs</span><span>Seizure timer</span><span>Voice reports</span><span>Family updates</span></div>
 ${cloudOn()?`<button class="btn" data-act="auth" data-id="signin">${ic('user')} Sign in</button><button class="btn alt" data-act="auth" data-id="signup">${ic('plus')} Create account</button>
 <p class="small mute">Family or manager? Create an account, then start your team. Invited? Open the link in your invite message first.</p>`:`<p class="warn">The cloud isn't set up for this copy of the app.</p>`}
 ${standalone()?'':`<button class="tl" data-act="${installEvt?'install':'howinstall'}">${ic('down')} ${installEvt?'Install the app':'How to put it on your home screen'}</button>`}</div>`;persist();strip();return}
 if(!C(st.client))st.client=D.clients[0]?.id||'';newDay();st.pendInc=new Set(SY?SY.unsent('incident'):[]);
 const [k0,arg]=cur().split(':');const k=!D.clients.length&&!NOCLIENT.has(k0)?'empty':k0;const s=S[k](arg);const isTab=st.stack.length===1;const ab=alertBar();
 const pa=planAlerts().length,fu=famUnseen();const badge=t=>t==='c-today'&&pa?`<span class="badge tbadge">${pa}</span>`:t==='f-updates'&&fu?`<span class="badge">${fu}</span>`:'';
 const lead=!isTab?`<button class="ib" data-act="back" aria-label="Back">${ic('back')}</button>`:(st.role==='carer'?`<button class="ib" data-act="menu" aria-label="Clients and menu">${ic('menu')}</button>`:'');
 app.innerHTML=`<div class="push" role="status"><span class="logo">C</span><span><b></b><br><span class="small mute">CareNotes · now</span></span></div>
 <div class="hd">${lead}<h2>${esc(s.t)}${s.sub?`<small>${esc(s.sub)}</small>`:''}</h2>${s.right||''}</div>${ab}
 <div class="body">${s.body}</div>${s.foot?`<div class="foot">${s.foot}</div>`:''}
 ${isTab?`<nav class="tabs" aria-label="Main">${TABS[st.role].map(([t,l,i])=>`<button data-tab="${t}" ${st.tab===t?'aria-current="page"':''}>${ic(i)}${l}${badge(t)}</button>`).join('')}</nav>`:''}
 ${st.menu?drawer():''}<div class="toast" role="status"></div>`;
 const run=k==='form'&&arg==='seizure'&&st.sz&&st.sz.run;
 if(run&&!tick){tick=setInterval(updT,250)}if(!run&&tick){clearInterval(tick);tick=null}if(run)updT();
 persist();hydrate();strip();if(st.role==='family')notifyIncidents();
}
function updT(){const e=document.getElementById('szt');if(!e||!st.sz)return;const sec=Math.floor((Date.now()-st.sz.start)/1000);e.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
 const w=document.getElementById('szw');if(sec>=300&&w&&!w.dataset.on){w.dataset.on=1;w.innerHTML='<b>Over 5 minutes.</b> Follow the seizure plan and call 000 now.'}}
function drawer(){return`<div class="scrim" data-act="menu"></div><nav class="drawer" aria-label="Clients and menu"><div class="dh"><b>CareNotes</b><button class="ib" data-act="menu" aria-label="Close menu">${ic('x')}</button></div>
 <div class="dl"><div class="lbl">People you support</div>${D.clients.map(c=>`<button class="row${c.id===st.client?' cur':''}" data-act="pick" data-id="${c.id}"><span class="av">${c.ini}</span><span class="grow"><b>${esc(c.name)}</b><i>${D.shift[c.id]==='on'?'On shift now':esc(c.shift||'')}</i></span></button>`).join('')}
 <div class="lbl">More</div> <button class="row" data-act="mgo" data-id="me">${ic('user')}<span class="grow"><b>Me and settings</b><i>Text size, dark mode</i></span></button></div></nav>`}

/* ---------- actions ---------- */
let ord=1;
function addLog(type,d,t){newDay();D.logs.push({c:st.client,type,t:t||nowHM(),day:TODAY,by:D.me.name,d});const sch=D.sched[st.client],dn=D.done[st.client]||(D.done[st.client]=[]);const k=sch.findIndex((s,i)=>s[2]===type&&!dn.includes(i));if(k>=0)dn.push(k)}
const A={
back,
menu:()=>{st.menu=!st.menu;render()},
pick:id=>{st.client=id;st.day=TODAY;st.menu=false;st.filter='All';tab('c-today');toast(`Now viewing ${C(id).first}`)},
auth:id=>{saveFields();st.authErr='';st.draft.pw='';if(st.role)go(id);else{st.auth=id;render()}},
authback:()=>{st.auth=null;st.authErr='';render()},
signin:async()=>{saveFields();const{email='',pw=''}=st.draft;if(!email.includes('@')||!pw){authFail('Enter your email and password.');return}
 await busy(async()=>{const api=await getApi();const u=await api.signIn({email:email.trim(),password:pw});st.draft={};await afterSignIn(u)})},
signup:async()=>{saveFields();const{name='',email='',pw=''}=st.draft;if(!name.trim()){authFail('Enter your first name.');return}if(!email.includes('@')){authFail('Enter your email.');return}if(pw.length<8){authFail('Use a password of at least 8 characters.');return}
 await busy(async()=>{const api=await getApi();const r=await api.signUp({name:name.trim(),email:email.trim(),password:pw});st.draft={email:email.trim()};if(r.needsConfirm)openAuth('checkemail');else await afterSignIn(r.user)})},
forgot:async()=>{saveFields();const email=(st.draft.email||'').trim();if(!email.includes('@')){authFail('Type your email first, then tap Forgot password.');return}
 await busy(async()=>{const api=await getApi();await api.resetPassword(email);toast('Reset link sent. Check your email.')})},
teamjoin:async()=>{saveFields();const c=cleanCode(st.draft.jcode);if(!c){authFail('Type the invite code from your invite message.');return}setJoin(c);await busy(()=>afterSignIn(CS.user))},
teamnew:async()=>{saveFields();const n=(st.draft.teamname||'').trim();if(!n){authFail('Give the team a name.');return}
 await busy(async()=>{const api=await getApi();await api.createTeam(n);st.draft={};await afterSignIn(CS.user)})},
people:()=>{go('people');loadPeople()},
invite:async()=>{saveFields();const d=st.draft,name=(d.iname||'').trim(),email=(d.iemail||'').trim().toLowerCase(),role={Carer:'carer',Family:'family',Manager:'manager'}[d.irole];
 if(!name||!email.includes('@')||!role){authFail('Add a name, an email and a role.');return}
 await busy(async()=>{const api=await getApi();const code=await api.invite(CS.team.id,{email,name,role});st.inviteMsg=inviteMessage({name,team:CS.team?.team||'our team',email,link:appUrl(),code});st.inviteNote=`Invite added for <b>${esc(name)}</b>. Send them this link. They create an account with <b>${esc(email)}</b> and join straight away:<br><span class="mono">${esc(appUrl()+'#join='+cleanCode(code))}</span><br>Invite code: <b class="mono">${esc(showCode(code))}</b>`;d.iname=d.iemail='';d.irole=undefined;await loadPeople()})},
reinvite:id=>{const i=st.people?.invites.find(x=>x.id===id);if(!i)return;st.inviteMsg=inviteMessage({name:i.name,team:CS.team?.team||'our team',email:i.email,link:appUrl(),code:i.code});A.shareinv()},
unmember:id=>{if(st.unm!==id){st.unm=id;render();return}st.unm=null;busy(async()=>{const api=await getApi();await api.removeMember(CS.team.id,id);await loadPeople()})},
shareinv:async()=>{const t=st.inviteMsg||'';try{if(navigator.share){await navigator.share({text:t});return}await navigator.clipboard.writeText(t);toast('Invite message copied')}catch(e){if(e?.name!=='AbortError')toast('Could not copy. Press and hold the link to copy it.')}},
uninvite:id=>busy(async()=>{const api=await getApi();await api.cancelInvite(id);await loadPeople()}),
syncnow:()=>{SY?.sync()},
setpw:async()=>{saveFields();const pw=st.draft.pw||'';if(pw.length<8){authFail('Use a password of at least 8 characters.');return}await busy(async()=>{const api=await getApi();await api.setPassword(pw);st.draft={};if(RECOVERY){location.replace(location.href.split('#')[0]);return}back();toast('Password changed')})},
signout:async()=>{if(!st.outArm){st.outArm=true;render();return}if(SY){toast('Saving your last changes…');await SY.sync();if(SY.pending()){st.outArm=false;render();toast('Some changes have not reached the cloud yet. Connect to the internet, then sign out.');return}}await pushDrop();leaving=true;SY?.stop();SY=null;for(const k of Object.keys(CS))delete CS[k];try{const api=await getApi();await api.signOut()}catch{}
 try{localStorage.removeItem(KEY);localStorage.removeItem('carenotes-cloud-v1');localStorage.setItem(UIKEY,JSON.stringify({fs:st.fs,dark:st.dark}));await db.clearNotes()}catch{}lastSaved='';location.reload()},
howinstall:()=>{st.auth='howto';render()},
install:async()=>{if(!installEvt)return;installEvt.prompt();try{await installEvt.userChoice}catch{}installEvt=null;render()},
planfor:id=>{st.client=id;go('f-plan')},
csave:id=>{saveFields();const d=st.draft,first=String(d.cfirst||'').trim();if(!first){authFail('Add a first name.');return}
 const last=String(d.clast||'').trim(),flags=String(d.cflags||'').split(',').map(x=>x.trim()).filter(Boolean),num=v=>{const n=parseInt(v,10);return Number.isFinite(n)&&n>=0?n:0};
 const fields={first,name:last?`${first} ${last}`:first,ini:(first[0]+(last[0]||first[1]||'')).toUpperCase(),age:d.cage?num(d.cage):'',flags,water:Math.round(parseFloat(d.cwater||'1.5')*1000),shift:String(d.cshift||'').trim(),expect:{AM:num(d.eAM),PM:num(d.ePM),Sleepover:num(d.eSl)}};
 if(id==='new'){const nid=rid('c');D.clients.push({id:nid,...fields});D.sched[nid]=[];D.meds[nid]=[];D.goals[nid]=[];st.client=nid;st.draft={};st.authErr='';st.stack.pop();go('pset:'+nid);toast(`${first} added`)}
 else{Object.assign(C(id),fields);st.draft={};back();toast('Saved')}},
cdel:id=>{if(st.delArm!==id){st.delArm=id;render();return}st.delArm=null;const c=C(id);D.clients=D.clients.filter(x=>x.id!==id);if(st.client===id)st.client=D.clients[0]?.id||'';st.draft={};st.stack=[st.tab];render();toast(`${c?.first||'Person'} removed. Their notes are kept.`)},
sadd:id=>{saveFields();const d=st.draft,t=d.stime,x=String(d.stext||'').trim();if(!t||!x){authFail('Add a time and what happens.');return}st.authErr='';
 const sch=D.sched[id]||(D.sched[id]=[]);sch.push([t,x,SLOG[d.stype]||'']);sch.sort((a,b)=>a[0].localeCompare(b[0]));D.done[id]=[];st.draft={};render();toast('Added to the schedule')},
sdel:k=>{const id=cur().split(':')[1];(D.sched[id]||[]).splice(+k,1);D.done[id]=[];render()},
msave:arg=>{saveFields();const[cid,mid]=arg.split('|'),d=st.draft,name=String(d.mname||'').trim(),dose=String(d.mdose||'').trim(),when=String(d.mwhen||'').trim();
 if(!name||!dose||!when){authFail('Add the name, dose and when.');return}st.authErr='';const ms=D.meds[cid]||(D.meds[cid]=[]);const m={name,dose,when,prn:d.mprn==='Only if needed'?1:0};
 if(mid==='new')ms.push({id:rid('m'),...m});else Object.assign(ms.find(x=>x.id===mid),m);st.draft={};back();toast('Medicine saved')},
mdel:arg=>{if(st.delArm!==arg){st.delArm=arg;render();return}st.delArm=null;const[cid,mid]=arg.split('|');D.meds[cid]=(D.meds[cid]||[]).filter(x=>x.id!==mid);st.draft={};back();toast('Medicine removed')},
gadd:id=>{saveFields();const g=String(st.draft.gtext||'').trim();if(!g){toast('Type the goal first');return}(D.goals[id]||(D.goals[id]=[])).push(g);st.draft={};render();toast('Goal added')},
gdel:k=>{const id=cur().split(':')[1];(D.goals[id]||[]).splice(+k,1);render()},
fpick:id=>{st.client=id;const y=app.querySelector('.body').scrollTop;render();app.querySelector('.body').scrollTop=y},
unsample:()=>{if(!st.unArm){st.unArm=true;render();return}st.unArm=false;const gone=x=>SAMPLE_IDS.has(x.client??x.c);
 for(const k of ['logs','notes','incidents','plan','reports']){for(const x of D[k].filter(gone))if(x.id)D.deleted.push({id:x.id,kind:{logs:'log',notes:'note',incidents:'incident',plan:'plan',reports:'report'}[k]});D[k]=D[k].filter(x=>!gone(x))}
 D.clients=D.clients.filter(c=>!SAMPLE_IDS.has(c.id));for(const id of SAMPLE_IDS){delete D.sched[id];delete D.meds[id];delete D.goals[id]}st.client=D.clients[0]?.id||'';render();toast('Sample data removed')},
trange:id=>{st.trange=+id;const y=app.querySelector('.body').scrollTop;render();app.querySelector('.body').scrollTop=y},
mgo:id=>{st.menu=false;go(id)},
form:t=>openForm(t),
sched:k=>{const s=D.sched[st.client][k];if(s[2]){openForm(s[2]);}else A.tick(k)},
tick:k=>{k=+k;const dn=D.done[st.client]||(D.done[st.client]=[]);const i=dn.indexOf(k);if(i>=0)dn.splice(i,1);else dn.push(k);const y=app.querySelector('.body').scrollTop;render();app.querySelector('.body').scrollTop=y},
filter:f=>{st.filter=f;const y=app.querySelector('.body').scrollTop;render();app.querySelector('.body').scrollTop=y},
day:d=>{st.day=d;st.filter='All';render()},
pastday:d=>{st.day=d;st.filter='All';tab('c-log')},
wk:n=>{let d=addD(st.day,+n);if(d>TODAY)d=TODAY;st.day=d;render()},
save:type=>{saveFields();if(!ok(F[type].f))return;const d={...st.draft};const t=d.t;delete d.t;addLog(type,d,t);st.draft={};back();toast(`${F[type].l} logged`)},
savemeds:()=>{saveFields();D.meds[st.client].forEach(m=>{const v=st.draft['m_'+m.id];if(v&&v!=='Not needed')addLog('meds',{med:m.name,dose:m.dose,st:v,why:st.draft['why_'+m.id]||''},st.draft.t)});st.draft={};back();toast('Medicine logged')},
szstart:()=>{st.sz={start:Date.now(),run:true};delete st.draft.dur;render()},
szstop:()=>{const sec=Math.floor((Date.now()-st.sz.start)/1000);st.sz.run=false;st.draft.dur=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');st.draft.secs=sec;render()},
szsave:()=>{saveFields();const d={dur:st.draft.dur,type:st.draft.type,seen:st.draft.seen,rescue:st.draft.rescue,after:st.draft.after,note:st.draft.note};const long=(st.draft.secs||0)>=300||d.dur==='Over 5 min';
 addLog('seizure',d,st.draft.t);const serious=long||(d.rescue&&d.rescue!=='No')||arr(d.after).includes('Injured');st.sz=null;st.draft={};back();
 if(serious){A.incstart();st.draft.kind='Seizure';render();toast('Serious seizure: please also report it')}else toast('Seizure logged')},
startshift:()=>{newDay();const c=st.client;D.shiftType[c]=st.draft.stype||guessShift();D.shift[c]='on';D.shiftStart[c]=nowHM();if(st.draft.arrive)addLog('mood',{mood:st.draft.arrive,beh:arr(st.draft.flag)});const dn=D.done[c]||(D.done[c]=[]);if(!dn.includes(0))dn.push(0);st.draft={};st.stack=[st.tab];render();toast('Shift started. Have a good one.')},
mic:()=>{const t=app.querySelector('[data-f=text],[data-f=what]');const R=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!R){toast("Tap the mic on your phone's keyboard to speak");t?.focus();return}if(dict){dict.stop();return}
 dict=new R();dict.lang='en-AU';dict.interimResults=false;dict.onresult=e=>{const s=[...e.results].map(r=>r[0].transcript).join(' ');if(!t)return;t.value=(t.value?t.value+' ':'')+s;t.dispatchEvent(new Event('input',{bubbles:true}))};
 dict.onend=()=>{dict=null};try{dict.start();toast('Listening… tap Speak again to stop')}catch{dict=null}},
photo:()=>{saveFields();st.draft.photos=(st.draft.photos||0)+1;render();toast('Photo added (sample)')},
sendnote:()=>{saveFields();newDay();const d=st.draft,c=st.client;const sum=todayLogs(c).filter(l=>l.by===D.me.name).map(l=>`${fmt(l.t)} · ${F[l.type].l}: ${F[l.type].sum(l.d)}`);
 D.notes.unshift({id:rid('n'),at:Date.now(),client:c,by:D.me.name,when:nowStr(),day:TODAY,ord:ord++,kind:KIND[D.shiftType[c]||guessShift()],mood:d.mood,text:(d.text||'').trim()||`${C(c).first} had a ${d.mood.toLowerCase()} shift.`,sum,photos:d.photos||0,replies:[],thanks:false});
 D.shift[c]='done';const dn=D.done[c]||(D.done[c]=[]);const e=D.sched[c].findIndex(s=>s[2]==='end');if(e>=0&&!dn.includes(e))dn.push(e);st.draft={};st.stack=[st.tab];render();toast('Sent. Family and next carer can read it.')},
endstart:()=>{stopMedia();st.draft={lang:D.me.lang,...prefill(st.client)};st.ho={step:0,audio:null,video:null};go('handover')},
hoprev:()=>{saveFields();stopMedia();st.ho.step--;render();app.querySelector('.body').scrollTo(0,0)},
honext:()=>{saveFields();if(!hoOk())return;stopMedia();st.ho.step++;render();app.querySelector('.body').scrollTo(0,0)},
voice:async()=>{if(voice){clearInterval(recT);const r=voice;voice=null;st.ho.audio=await r.stop();render();return}
 try{voice=new VoiceRecorder();await voice.start()}catch{voice=null;toast('Please allow the microphone, then try again');return}
 render();const hist=Array(BARS).fill(0);recT=setInterval(()=>{if(!voice)return;const s=voice.elapsed();const e=document.getElementById('vtime');if(e)e.textContent=mmss(s);
  const h=document.getElementById('vhint');if(h&&s>=30)h.textContent='That is about 30 seconds. You can stop now.';
  hist.shift();hist.push(voice.level());const b=document.getElementById('bars');if(b)[...b.children].forEach((x,i)=>x.style.transform=`scaleY(${.12+hist[i]*.88})`);
  if(s>=MAX_SECONDS)A.voice()},120)},
vid:async()=>{if(video?.startedAt){clearInterval(recT);const r=video;video=null;st.ho.video=await r.stop();render();return}
 if(video){video.start();render();const cam=document.getElementById('cam');if(cam){cam.srcObject=video.stream;cam.muted=true;cam.play().catch(()=>{})}
  recT=setInterval(()=>{if(!video)return;const s=video.elapsed();const e=document.getElementById('vt');if(e)e.textContent=`Recording ${mmss(s)}`;if(s>=30)A.vid()},250);return}
 try{video=new VideoRecorder();render();await video.preview(document.getElementById('cam'))}catch{video?.release();video=null;render();toast('Please allow the camera, then try again');return}},
readback:()=>{saveFields();const s=window.speechSynthesis;if(!s){toast('Read aloud is not available on this phone');return}s.cancel();const u=new SpeechSynthesisUtterance(st.draft.text||'The English note is empty.');u.lang='en-AU';u.rate=.9;s.speak(u)},
confirm:()=>{saveFields();st.draft.confirmed=!st.draft.confirmed;const y=app.querySelector('.body').scrollTop;render();app.querySelector('.body').scrollTop=y},
hosend:async()=>{newDay();const d=st.draft,c=st.client,type=D.shiftType[c]||guessShift(),base=baseName(),id=rid('r');
 try{await db.putNote({id,audioBlob:st.ho.audio,videoBlob:st.ho.video})}catch{toast('Could not save the recordings on this phone');return}
 const sum=todayLogs(c).filter(l=>l.by===D.me.name).map(l=>`${fmt(l.t)} · ${F[l.type].l}: ${F[l.type].sum(l.d)}`);const text=String(d.text).trim();
 D.reports.unshift({id,at:Date.now(),client:c,by:D.me.name,when:nowStr(),day:TODAY,kind:KIND[type]+' report',mood:d.mood,text,sum,photos:0,replies:[],thanks:false,media:true,
  date:TODAY,shift:type,start:D.shiftStart[c]||'',end:nowHM(),worker:D.me.name,language:d.lang||D.me.lang,checklist:answers(),englishNote:text,originalText:String(d.orig||'').trim(),unclear:String(d.unclear||'').trim(),confirmed:true,
  audioFile:`${base}.wav`,videoFile:`${base}.${extensionFor(st.ho.video.type)}`});
 st.draft={};st.ho=null;st.stack=[st.tab];render();toast('Report sent')},
dlwav:async id=>{const n=(D.notes.find(x=>x.id===id)||D.reports.find(x=>x.id===id)),m=await db.getNote(id);if(m?.audioBlob)download(m.audioBlob,n.audioFile)},
dlvid:async id=>{const n=(D.notes.find(x=>x.id===id)||D.reports.find(x=>x.id===id)),m=await db.getNote(id);if(m?.videoBlob)download(m.videoBlob,n.videoFile)},
dltxt:id=>{const n=(D.notes.find(x=>x.id===id)||D.reports.find(x=>x.id===id));download(new Blob([noteText(n)],{type:'text/plain'}),(n.audioFile||'note.wav').replace(/\.wav$/,'.txt'))},
copy:async t=>{try{await navigator.clipboard.writeText(t);toast('Message copied')}catch{toast('Could not copy on this phone')}},
wcsv:()=>{const r=st.wc;const rows=r.notes.map(n=>({...n,...Object.fromEntries(CHECKLIST.map(i=>[i.key,answerText(n.checklist?.[i.key])])),savedAt:n.when}));download(new Blob([toCsv(rows)],{type:'text/csv'}),`${CC().first}_week_${r.monday}.csv`)},
wpdf:()=>{const r=st.wc,c=CC();const made=new Date().toLocaleString('en-AU',{timeZone:'Australia/Sydney',dateStyle:'medium',timeStyle:'short'});
 printHtml(`<h1>${esc(c.name)}: shift notes, week of ${shortDay(r.monday)}</h1><p>${shortDay(r.monday)} to ${shortDay(r.sunday)} · ${r.summary.notes} notes · made ${esc(made)} (Sydney time)</p>
 ${r.issues.length?`<h2>Gaps and checks</h2><ul>${r.issues.map(i=>`<li>${esc(niceDates(i.message))}</li>`).join('')}</ul>`:'<p>No gaps found.</p>'}
 ${r.notes.map(n=>`<article><h2>${dayName(n.date,1)} · ${esc(n.shift)} · ${esc(n.worker)}</h2><p class="meta">${fmt(n.start)} to ${fmt(n.end)} · spoke ${esc(n.language)} · confirmed: ${n.confirmed?'yes':'no'}</p>
 <p>${CHECKLIST.map(i=>`<b>${i.label}:</b> ${esc(answerText(n.checklist?.[i.key])||'not answered')}`).join(' · ')}</p><p>${esc(n.englishNote)}</p>${n.unclear?`<p><b>Unclear:</b> ${esc(n.unclear)}</p>`:''}
 <p class="meta">Files: ${esc(n.audioFile||'no voice note')}, ${esc(n.videoFile||'no video')}</p></article>`).join('')}<p class="meta">CareNotes by CCDAS. Confidential: personal and health information.</p>`,`${c.first}_week_${r.monday}`)},
mesave:()=>{saveFields();const n=String(st.draft.mename??D.me.name??'').trim();if(!n){toast('Add your name');return}D.me.name=n;if(st.draft.melang)D.me.lang=st.draft.melang;st.draft={};render();toast('Saved')},
reset:async()=>{if(!st.resetArm){st.resetArm=true;render();return}leaving=true;try{localStorage.removeItem(KEY);localStorage.removeItem(UIKEY);await db.clearNotes()}catch{}location.reload()},
incstart:()=>{st.inc={step:0};st.draft={t:nowHM()};go('incform')},
incnext:()=>{saveFields();if(!ok(INC[st.inc.step].f))return;st.inc.step++;render();app.querySelector('.body').scrollTo(0,0)},
incprev:()=>{saveFields();st.inc.step--;render()},
incsend:()=>{newDay();const d=st.draft,id=rid('i');D.incidents.unshift({id,at:Date.now(),client:st.client,kind:d.kind,when:'Today, '+fmt(d.t),day:TODAY,ord:ord++,where:d.where,wit:d.wit,what:d.what.trim(),action:arr(d.act).join(', ')+(d.more?'. '+d.more:''),hurt:d.hurt,body:d.hurt==='No'?[]:arr(d.body),by:D.me.name,status:'Open'});
 if(CS.team)D.alertQ.push({id,at:Date.now()});st.draft={};st.stack.pop();render();sendNow(id)},
openinc:id=>{const i=D.incidents.find(x=>x.id===id);if(i&&C(i.client))st.client=i.client;go('inc:'+id)},
pushon:async()=>{if(!CS.team){toast('Sign in first.');return}let msg='';st.pushBusy=true;refresh();
 try{const p=await Notification.requestPermission();if(p!=='granted'){msg=p==='denied'?'Alerts are blocked. Allow notifications for CareNotes in your phone settings.':'Alerts are still off.';return}
  const api=await getApi(),key=b64urlToBytes(await api.pushKey()),reg=await swReady();
  let sub=await reg.pushManager.getSubscription();if(sub&&!sameKey(sub,key)){await sub.unsubscribe().catch(()=>{});sub=null}
  sub||=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  await api.savePush(subRow(sub,appUrl()));st.pushOn=true;D.pushNudge='done';msg='Alerts are on for this phone'}
 catch(e){msg=pushErr(e)}finally{st.pushBusy=false;refresh();toast(msg)}},
pushoff:async()=>{st.pushBusy=true;refresh();try{await pushDrop()}finally{st.pushBusy=false;refresh();toast('Alerts are off for this phone')}},
pushtest:async()=>{let msg='';st.pushBusy=true;refresh();try{const api=await getApi();const r=await api.testAlert();msg=r?.sent?'Test alert sent. It should show in a few seconds.':'No phone to send to. Turn alerts off, then on again.'}catch(e){msg=pushErr(e)}finally{st.pushBusy=false;refresh();toast(msg)}},
pushlater:()=>{D.pushNudge='later';refresh()},
closeinc:id=>{const i=D.incidents.find(x=>x.id===id);i.status='Closed';i.closedBy=D.me.name;render();toast('Marked as handled')},
thanks:id=>{(D.notes.find(x=>x.id===id)||D.reports.find(x=>x.id===id)).thanks=true;render();toast('Thanks sent to the carer')},
reply:id=>{saveFields();const t=(st.draft.reply||'').trim();if(!t){toast('Write a reply first');return}(D.notes.find(x=>x.id===id)||D.reports.find(x=>x.id===id)).replies.push({by:D.me.name,text:t});st.draft.reply='';render();toast('Reply sent')},
pdel:id=>{if(st.pdel!==id){st.pdel=id;render();return}st.pdel=null;D.plan=D.plan.filter(p=>p.id!==id);D.deleted.push({id,kind:'plan'});D.updSeen=Date.now();persist();toast('Instruction removed');go('f-plan')},
psave:id=>{saveFields();const ti=(st.draft.ptitle||'').trim(),b=(st.draft.pbody||'').trim(),cat=st.draft.cat||'Routines';if(!ti||!b){toast('Add a title and instruction');return}
 let p=D.plan.find(x=>x.id===id);if(p){if(p.body!==b)p.old.push({body:p.body,by:p.by,date:p.date});Object.assign(p,{title:ti,body:b,cat,by:D.me.name,date:shortDay(TODAY),fresh:true,at:Date.now()})}else D.plan.push({id:rid('p'),client:st.client,cat,title:ti,body:b,by:D.me.name,date:shortDay(TODAY),old:[],fresh:true,at:Date.now()});
 st.draft={};back();toast(`Saved. ${CC().first}'s carers alerted.`)},
pdfdone:()=>{const p=app.querySelector('.paper');if(p)printHtml(p.innerHTML,'CareNotes export')},
fs:()=>{st.fs=st.fs>17?17:21;app.style.setProperty('--fs',st.fs+'px');render()},
dark:()=>{setDark(!st.dark);render()},
remind:()=>{D.remind=!D.remind;render()},
del:()=>A.reset()
};

const KEY='carenotes-data-v2',UIKEY='carenotes-ui-v1';
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.v===1)Object.assign(D,s.D)}catch{}
for(const k of ['reports','deleted','logs','notes','incidents','plan','clients','alertQ'])if(!Array.isArray(D[k]))D[k]=[];for(const k of ['sched','meds','goals','done','shift','shiftStart','shiftType','planSeen','incSeen'])if(!D[k]||typeof D[k]!=='object')D[k]={};
rollShifts(D,TODAY);
/* ---------- install as an app ---------- */
let installEvt=null;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;if(!st.role)render()});
addEventListener('appinstalled',()=>{installEvt=null;toast('CareNotes is on your home screen');render()});
function installCard(){if(standalone())return`<div class="card"><h3>${ic('check')} Installed</h3><p class="meta" style="margin:0">You're using CareNotes as an app.</p></div>`;
 if(installEvt)return`<div class="card inst"><h3>Install CareNotes</h3><p class="meta" style="margin:0 0 10px">Adds an icon to your home screen. Opens full screen and works with no signal.</p><button class="btn" data-act="install">${ic('down')} Install app</button></div>`;
 if(isIOS())return`<div class="card inst"><h3>Install CareNotes</h3><ol class="steps2"><li>Open this page in <b>Safari</b></li><li>Tap <b>Share</b> <svg class="i sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg> at the bottom</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b></li></ol></div>`;
 return`<div class="card inst"><h3>Install CareNotes</h3><ol class="steps2"><li>Open this page in <b>Chrome</b></li><li>Tap the <b>⋮</b> menu</li><li>Tap <b>Add to home screen</b> or <b>Install app</b></li></ol></div>`}
/* ---------- cloud: accounts, teams and sync ---------- */
const CS=loadCloudState();let SY=null;st.sync={text:'',kind:''};
const ROLE={manager:'Manager',family:'Family (manager rights)',carer:'Carer'};
const canEdit=()=>st.role==='family';
const isAdmin=()=>['manager','family'].includes(CS.team?.role);
const authErr=()=>st.authErr?`<p class="hint warnline" role="alert">${esc(st.authErr)}</p>`:'';
function authFail(m){st.authErr=m;render()}
// The invite code from an invite link (...#join=CODE), kept on this phone until it has been used.
const JOINKEY='carenotes-join';
function joinCode(){try{return cleanCode(localStorage.getItem(JOINKEY))}catch{return''}}
function setJoin(c){try{if(c)localStorage.setItem(JOINKEY,c);else localStorage.removeItem(JOINKEY)}catch{}}
function openAuth(id){st.authErr='';if(st.role){st.stack=[st.stack[0]||st.tab,id];render()}else{st.auth=id;render()}}
async function busy(fn){st.busy=true;st.authErr='';render();try{await fn()}catch(e){st.authErr=friendly(e)}finally{st.busy=false;render()}}
async function loadPeople(){try{const api=await getApi();st.people=await api.people(CS.team.id)}catch(e){st.authErr=friendly(e)}render()}
async function afterSignIn(user){if(!user)return;CS.user=user;const api=await getApi();const code=joinCode();const used=code?await api.join(code):0;const teams=await api.teams();
 const t=teams.find(x=>x.id===CS.team?.id)||teams[0];
 if(!t){CS.team=null;saveCloudState(CS);openAuth('team');if(code)authFail(`That invite code doesn't match ${user.email}. Check the code, and that you made your account with the email your invite was for.`);return}
 if(code||used)setJoin('');
 if(CS.team?.id!==t.id||CS.userId!==user.id){CS.userId=user.id;D.since0=Date.now();CS.loaded=false;CS.since=null;CS.sent={};CS.media={}}
 CS.team=t;saveCloudState(CS);startSync();
 st.auth=null;D.me.name=t.name;setRole(t.role==='carer'?'carer':'family');toast(`Signed in to ${t.team}`)}
function startSync(){SY?.stop();SY=createSyncer({D,cs:CS,onChange:refresh,onStatus:(text,kind)=>{st.sync={text,kind};strip();const e=app.querySelector('.syncline');if(e){e.textContent=text;e.className='syncline '+kind}
 if(kind==='ok')flushAlerts();if(kind==='ok'&&st.pendInc?.size&&SY){const n=[...st.pendInc].filter(id=>SY.isSent(id)).length;if(n){refresh();toast(n>1?'Incidents sent. Family and managers alerted.':'Incident sent. Family and managers alerted.')}}}});SY.start();checkPush(true)}
function cloudCard(){if(!cloudOn())return`<div class="card"><h3>Cloud</h3><p class="meta" style="margin:0">Not switched on yet. Everything stays on this phone.</p></div>`;
 if(!CS.user||!CS.team)return`<div class="card"><h3>Cloud</h3><p class="meta" style="margin:0 0 10px">Sign in so your notes are backed up and shared with your team.</p><button class="btn" data-act="auth" data-id="${CS.user?'team':'signin'}">${ic('user')} ${CS.user?'Join a team':'Sign in'}</button></div>`;
 const n=SY?.pending()||0;
 return`<div class="card"><h3>${esc(CS.team.team)}</h3><p style="margin:0">${esc(CS.team.name)} · ${esc(ROLE[CS.team.role]||CS.team.role)}<br><span class="meta">${esc(CS.user.email)}</span></p>
 <p class="syncline ${esc(st.sync.kind)}">${esc(st.sync.text||(n?`${n} change${n===1?'':'s'} waiting to send`:'Connecting…'))}</p>
 <div class="dl"><button class="btn alt sm" data-act="syncnow">${ic('check')} Sync now</button>${isAdmin()?`<button class="btn alt sm" data-act="people">${ic('users')} People</button>`:''}<button class="btn alt sm" data-go="newpw">${ic('pen')} Password</button></div>
 <button class="tl" data-act="signout">${st.outArm?'Tap again: sign out and clear this phone':'Sign out'}</button></div>`}
function strip(){const t=document.querySelector('.topstrip');if(!t)return;const on=!!CS.team;t.classList.toggle('cloud',on);
 const sp=t.querySelector('span');if(sp)sp.textContent=on?`${CS.team.team} · ${st.sync.kind==='ok'?'saved':st.sync.kind==='wait'?'offline':st.sync.kind==='warn'?'check sync':st.sync.kind==='busy'?'saving…':'syncing'}`:'CareNotes'}
let lastSaved='';
function setDark(on){st.dark=on;document.documentElement.dataset.theme=on?'dark':'light';document.querySelector('[data-theme-toggle]')?.setAttribute('aria-pressed',on);persist()}
let leaving=false;
function persist(){if(leaving)return;try{const j=JSON.stringify({v:1,D});if(j!==lastSaved){if(lastSaved&&SY){SY.soon();if(SY.pending()>0){st.sync=navigator.onLine?{text:'Saving…',kind:'busy'}:{text:'Offline. Saved on this phone, will send later.',kind:'wait'};strip()}}lastSaved=j}localStorage.setItem(KEY,j);localStorage.setItem(UIKEY,JSON.stringify({role:st.role,client:st.client,fs:st.fs,dark:st.dark}))}catch{}}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-theme-toggle]')){setDark(!st.dark);render();return}
 const r=e.target.closest('[data-role],[data-role-pick]');if(r){setRole(r.dataset.role||r.dataset.rolePick);return}
 const el=e.target.closest('[data-go],[data-tab],[data-act],[data-chip]');if(!el||!app.contains(el))return;
 if(el.disabled)return;
 if(el.dataset.tab){st.menu=false;tab(el.dataset.tab);return}
 if(el.dataset.go){saveFields();go(el.dataset.go);return}
 if(el.dataset.chip){saveFields();const k=el.dataset.chip,v=el.dataset.v;if(el.dataset.multi==='1'){const a=arr(st.draft[k]);st.draft[k]=a.includes(v)?a.filter(x=>x!==v):[...a,v]}else st.draft[k]=st.draft[k]===v?undefined:v;
  const y=app.querySelector('.body').scrollTop;render();app.querySelector('.body').scrollTop=y;return}
 if(el.dataset.act&&A[el.dataset.act])A[el.dataset.act](el.dataset.id);
});
app.addEventListener('input',e=>{const f=e.target.dataset.f;if(!f)return;st.draft[f]=e.target.value;const s=app.querySelector('.saved');if(s)s.textContent='Saved';
 const b=app.querySelector('.foot [data-act=save],.foot [data-act=incnext]');if(b&&st.cf)b.disabled=!ok(st.cf);
 if(st.ho&&cur()==='handover'){if(f==='text'){if(st.draft.confirmed){st.draft.confirmed=false;const c=app.querySelector('.ck2');if(c){c.setAttribute('aria-checked','false');c.querySelector('.box').innerHTML=''}}const w=document.getElementById('wc'),n=words(e.target.value);if(w)w.textContent=n?`${n} words${n<20?'. Try for at least 20.':''}`:''}
  const h=app.querySelector('.foot [data-act=honext]');if(h)h.disabled=!hoOk()}});
app.addEventListener('change',e=>{if(e.target.type==='date'){saveFields();render()}});
try{const u=JSON.parse(localStorage.getItem(UIKEY)||'null');if(u){st.fs=u.fs||17;st.dark=!!u.dark;app.style.setProperty('--fs',st.fs+'px');setDark(!!u.dark);if(u.client&&C(u.client))st.client=u.client;if(u.role&&CS.team){setRole(u.role)}}}catch{}
if(!st.role)render();
const RECOVERY=/type=recovery/.test(location.hash);
st.openWanted=incFromLink(location.hash);if(st.openWanted)history.replaceState(null,'',location.pathname+location.search);
// An invite link: keep its code for after sign-up. Someone not signed in goes straight to Create account.
function joinLink(hash){const c=codeFromLink(hash);if(!c)return false;setJoin(c);st.draft.jcode=showCode(c);history.replaceState(null,'',location.pathname+location.search);
 if(cloudOn()&&!CS.user&&!st.role){st.auth='signup';render()}else if(st.auth==='team'||st.auth==='signup')render();return true}
joinLink(location.hash);
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='open'){st.openWanted=incFromLink(e.data.url);openWanted()}});
addEventListener('hashchange',()=>{if(joinLink(location.hash))return;const id=incFromLink(location.hash);if(!id)return;st.openWanted=id;history.replaceState(null,'',location.pathname+location.search);openWanted()});
if(cloudOn())(async()=>{try{const api=await getApi();const u=await api.session();if(u&&RECOVERY){CS.user=u;go('newpw');return}if(!u){if(CS.user){CS.user=null;CS.team=null;saveCloudState(CS)}return}CS.user=u;if(CS.team&&!joinCode()){D.me.name=CS.team.name||D.me.name;startSync();setRole(CS.team.role==='carer'?'carer':'family');api.teams().then(ts=>{const t=ts.find(x=>x.id===CS.team.id);if(t){CS.team=t;saveCloudState(CS);strip()}}).catch(()=>{})}else await afterSignIn(u)}catch{}})();
askPersistentStorage();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||!st.role)return;if(newDay())refresh();checkPush(false)});
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
