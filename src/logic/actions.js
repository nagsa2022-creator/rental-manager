// Every change to the data goes through here. Ported from the prototype's action functions;
// form values come in as arguments instead of being read from the page.
import * as C from './core';
const {fmt,first,uid,rec,peek,bill,tenant,owner,prop,room,activeProps,billedTenants,tenantsIn,occupants,inMonth,
  mainOpen,meterOpen,elecShares,freeze,acctMonth,advanceLeft,dueLeft,ledger,holdText,setOwner,clearAutoNoBill,
  openMonth,roomProp,monthLong,dayMon,dayMonYr,baseRent,nextKey,METHODS,meterOf,readingPlan,meterLabel,nodeAt,below,kids,parentOf,kindOf,commonOf}=C;
const S=()=>C.S;
const today=()=>C.TODAY_ISO;
const ok=(msg,undo,extra)=>({ok:true,msg,undo,...extra});
const fail=msg=>({ok:false,msg});

export const PHONE_ERR='Phone number must have 10 digits';
export const phoneDigits=v=>{const d=v.replace(/\D/g,'');return d.length===10?'91'+d:d.length===11&&d[0]==='0'?'91'+d.slice(1):d.length===12&&d.startsWith('91')?d:null;};
const phoneIn=v=>{v=(v||'').trim();if(!v)return '';return phoneDigits(v);};

export function propProblems(pid,k,d){
  const p=prop(pid),probs=[];
  readingPlan(p,k).forEach(rp=>{
    if(rp.method==='none')return;
    const nm=rp.node===p?'main meter':`${meterLabel(rp.id)} main meter`;
    if(d.main[rp.id]!=null&&d.main[rp.id]<mainOpen(rp.id,k))probs.push(`${nm} is lower than last month`);
    if(rp.needMain&&d.main[rp.id]==null)probs.push(`enter the ${nm} reading`);
    if(rp.method!=='rate'&&!(+d.bill[rp.id]>0))probs.push(rp.node===p?'enter the bill amount':`enter the ${meterLabel(rp.id)} bill amount`);
    rp.meters.forEach(m=>{
      const v=d.meter[m.id];
      if(v==null&&m.occ)probs.push(`enter ${meterLabel(m.id)} reading`);
      if(v!=null&&v<meterOpen(m.id,k))probs.push(`${meterLabel(m.id)} is lower than last month`);
    });
  });
  if(!tenantsIn(pid,k).length&&!S().tenants.some(t=>t.property_id===pid&&inMonth(t,k)))probs.push('no tenants this month');
  return probs;
}
export const sentProps=k=>{const r=rec(k),sent=r.mode==='split'?r.sentE:r.sent;return activeProps().filter(p=>C.billable(p)&&r.saved[p.id]&&tenantsIn(p.id,k).some(t=>sent[t.id]));};
export function saveReadings(k,draft){
  const r=rec(k),done=[],left=[],oldB={};
  const split=r.mode==='split',sent=split?r.sentE:r.sent;
  billedTenants(k).forEach(t=>oldB[t.id]=split?bill(t.id,k)?.elec:bill(t.id,k)?.total);
  activeProps().filter(p=>C.billable(p)&&!r.skip[p.id]).forEach(p=>{
    const probs=propProblems(p.id,k,draft);
    if(probs.length){left.push(`${p.name} (${probs[0]})`);return;}
    readingPlan(p,k).forEach(rp=>{
      rp.meters.forEach(m=>{if(draft.meter[m.id]!=null)r.meter[m.id]=draft.meter[m.id];else delete r.meter[m.id];});
      ['main','bill'].forEach(f=>{if(draft[f][rp.id]!=null)r[f][rp.id]=draft[f][rp.id];else delete r[f][rp.id];});
    });
    if(r.saved[p.id]!==true)r.savedOn[p.id]=today();r.saved[p.id]=true;freeze(p.id,k);done.push(p.name);
  });
  let changed=0;billedTenants(k).forEach(t=>{const now=split?bill(t.id,k)?.elec:bill(t.id,k)?.total;if(sent[t.id]&&now!==oldB[t.id]){delete sent[t.id];changed++;}});
  if(!done.length)return fail(left[0]?'Not saved: '+left[0]:'Nothing to save');
  if(changed)return ok(`Saved. ${changed} bill${changed>1?'s':''} changed. Send the updated bill${changed>1?'s':''} again.`,null,{back:true});
  return ok(left.length?`Saved ${done.join(', ')}. Still needed: ${left.join('; ')}`:'Readings saved. Bills are ready to send.',null,{back:true});
}
export {elecShares};

// part: 'rent' or 'elec' in split months; none means the whole bill.
const partsOf=(tid,k,part)=>{const b=bill(tid,k);return !b.split?[]:part?[part]:['rent',...(b.ready&&b.elec?['elec']:[])];};
const FIELD={rent:['paid','sent'],elec:['paidE','sentE']};
const snap=(r,tid)=>{const was={};['paid','paidE','sent','sentE'].forEach(f=>{was[f]=r[f][tid];});return ()=>{Object.keys(was).forEach(f=>{if(was[f]===undefined)delete r[f][tid];else r[f][tid]=was[f];});};};
export function markSent(tid,k,part){
  const r=rec(k),ps=partsOf(tid,k,part),fs=ps.length?ps.map(p=>FIELD[p][1]):['sent'],was=fs.every(f=>r[f][tid]),undo=snap(r,tid);
  fs.forEach(f=>{r[f][tid]=true;});
  return ok(was?null:`Bill sent to ${first(tenant(tid).name)}`,was?null:undo);
}
export function markPaid(tid,k,part){
  const r=rec(k),t=tenant(tid),undo=snap(r,tid),ps=partsOf(tid,k,part);
  if(!ps.length)r.paid[tid]={full:true,cash:bill(tid,k).total-acctMonth(tid,k).applied,date:today()};
  else ps.forEach(n=>{const x=acctMonth(tid,k).parts[n];if(x.left<=0)return;r[FIELD[n][0]][tid]={cash:x.due-x.applied,date:today(),...(n==='rent'&&t.rentTo==='owner'?{to:'owner'}:{})};});
  return ok(`${first(t.name)} marked as paid`,undo);
}
export function savePaySplit(tid,k,amt){
  if([amt.rent,amt.elec].some(v=>+v<0||(v!==''&&v!=null&&!Number.isFinite(+v))))return fail('Enter an amount of 0 or more');
  const r=rec(k),t=tenant(tid),undo=snap(r,tid);
  [['rent',amt.rent],['elec',amt.elec]].forEach(([n,v])=>{const f=FIELD[n][0],c=+v||0;
    if(!c)delete r[f][tid];else r[f][tid]={cash:c,date:r[f][tid]?.date||today(),...(n==='rent'&&t.rentTo==='owner'?{to:'owner'}:{})};});
  return ok('Payment saved',undo);
}
export function skipReadings(pid,k,on){
  const r=rec(k);if(on&&r.saved[pid])return fail('Readings are already saved for this month');
  if(on)r.skip[pid]=true;else delete r.skip[pid];
  return ok(on?`Readings skipped for ${C.monthLong(k)}. Next month's readings will cover both months.`:'Skip removed',()=>{if(on)delete r.skip[pid];else r.skip[pid]=true;});
}
export function setElecBy(pid,k,who){
  const r=rec(k),was=r.elecBy[pid];if(who==='owner')r.elecBy[pid]='owner';else delete r.elecBy[pid];
  return ok(who==='owner'?'Saved. The owner paid this electricity bill.':'Saved. You paid this electricity bill.',()=>{if(was)r.elecBy[pid]=was;else delete r.elecBy[pid];});
}
export function saveMe(f){
  const ph=phoneIn(f.phone);if(ph===null)return bad(PHONE_ERR,'phone');
  const s=S().settings,was=s.me;s.me={name:(f.name||'').trim(),phone:ph,upi:(f.upi||'').trim()};
  return ok('Your details are saved',()=>{s.me=was;});
}
export const ITEM={rent:'Rent',elec:'Electricity',water:'Water'};
export function savePart(tid,k,items,extra){
  const r=rec(k),before=r.paid[tid];extra=+extra||0;if(extra<0)return fail('Enter an amount of 0 or more');
  if(!items.length&&!extra)delete r.paid[tid];
  else if(Object.keys(ITEM).filter(i=>bill(tid,k)[i]).every(i=>items.includes(i))&&!extra)r.paid[tid]={full:true,cash:bill(tid,k).total-acctMonth(tid,k).applied,date:today()};
  else r.paid[tid]={items,extra,date:today()};
  return ok('Payment saved',()=>{if(before)r.paid[tid]=before;else delete r.paid[tid];});
}
export function unpay(tid,k,part){
  const r=rec(k),undo=snap(r,tid);if(part!=='elec')delete r.paid[tid];if(part!=='rent')delete r.paidE[tid];
  return ok(`${first(tenant(tid).name)}${part?' '+ITEM[part].toLowerCase():''} marked as not paid`,undo);
}
export function markReminded(tid,k){const r=rec(k);r.reminded=r.reminded||{};r.reminded[tid]=today();return ok(`Reminder opened for ${first(tenant(tid).name)}`);}

export function addOwner(name,phone,upi){
  const n=(name||'').trim();if(!n)return fail('Enter a name');
  const ph=phoneIn(phone);if(ph===null)return fail(PHONE_ERR);
  const o={id:uid('O'),name:n,phone:ph,upi:(upi||'').trim(),archived:false};
  S().owners.push(o);return ok(`${n} added`,()=>{C.S.owners=C.S.owners.filter(x=>x!==o);},{id:o.id});
}
export function setPhone(obj,v){const p=phoneDigits(v||'');if(!p)return fail(PHONE_ERR);obj.phone=p;return ok('Saved');}
export const canDeleteOwner=oid=>!S().properties.some(p=>p.owner_id===oid||(p.ownerHist||[]).some(x=>x.id===oid))&&!S().payouts.some(x=>x.owner_id===oid);
export function deleteOwner(oid){
  const i=S().owners.findIndex(o=>o.id===oid),o=S().owners[i];
  S().owners.splice(i,1);return ok(`${o.name} deleted`,()=>{C.S.owners.splice(i,0,o);},{back:true});
}
export function archiveCheck(oid){
  const b=Math.round(ledger(oid).balance);
  if(b!==0)return fail(`Settle the balance first (${holdText(b)})`);
  if(S().properties.some(p=>p.owner_id===oid&&!p.archived))return fail('Link their properties to another owner first');
  return ok();
}
export function archiveOwner(oid){owner(oid).archived=true;return ok('Owner archived',()=>{owner(oid).archived=false;},{back:true});}
export function restoreOwner(oid){owner(oid).archived=false;return ok('Owner restored');}
export function moveProp(pid,oid,msg){const undo=setOwner(prop(pid),oid);return ok(msg||`${prop(pid).name} linked to ${first(owner(oid).name)}`,undo);}
export function savePayout(oid,amount,date,method,note){
  const amt=+amount;if(!(amt>0))return fail('Enter an amount');
  const x={id:uid('X'),owner_id:oid,amount:amt,date:date||today(),method,note:(note||'').trim()};
  S().payouts.push(x);
  return ok(`${fmt(amt)} paid to ${first(owner(oid).name)} saved`,()=>{C.S.payouts=C.S.payouts.filter(p=>p.id!==x.id);},{payout:x});
}
export function delPayout(id){
  const i=S().payouts.findIndex(p=>p.id===id),x=S().payouts[i];S().payouts.splice(i,1);
  return ok(`Payment of ${fmt(x.amount)} removed`,()=>{C.S.payouts.splice(i,0,x);});
}

export const METHOD_HELP={none:'Tenants are not charged for electricity (for example, it is included in the rent, or the owner pays it directly). Bills show rent only and are made automatically each month.',split:'Enter the main bill and each sub-meter reading. The bill is shared by units used. Vacant rooms are left out, so the others share the whole bill.',rate:'Each sub-meter reading \u00D7 your rate per unit.',whole:'Enter the bill amount. The tenant pays all of it (shared equally if more than one).'};
const unit=()=>({id:uid('R'),name:'Flat',start:0,kind:'flat',parent:null,meter:'sub'});
export function addProp({name,owner_id,type,method,rate,main,common,commonStart}){
  const n=(name||'').trim();if(!n)return fail('Enter a name');
  const multi=type==='Rooms';
  const p={id:uid('P'),name:n,type,owner_id,method,rate:+rate||7,mainStart:+main||0,archived:false,rooms:multi?[]:[unit()]};
  if(multi&&common){p.common=true;p.commonStart=+commonStart||0;}
  S().properties.push(p);return ok(multi?`${n} added. Now add its floors, flats or rooms.`:`${n} added`,null,{id:p.id});
}
// Converts older layouts (rooms directly under the property, or the v3.1 flats list) to the tree. Bills stay the same.
export function upgradeProp(p){
  const fl=p.flats||[];
  fl.forEach(f=>{
    const rs=p.rooms.filter(r=>r.flat_id===f.id);
    if(!f.byRooms){if(!rs.length)p.rooms.push({id:f.id,name:f.name,kind:'flat',parent:null,meter:'sub',start:+f.start||0,archived:f.archived||undefined});rs.forEach(r=>Object.assign(r,{name:f.name,kind:'flat',parent:null,meter:'sub',archived:r.archived||f.archived||undefined}));return;}
    p.rooms.push({id:f.id,name:f.name,kind:'flat',parent:null,meter:f.roomMeters?'none':'sub',method:f.roomMeters&&p.method==='rate'?'rate':'split',start:+f.start||0,archived:f.archived||undefined});
    rs.forEach(r=>Object.assign(r,{kind:'room',parent:f.id,meter:f.roomMeters?'sub':'none'}));
  });
  p.rooms.forEach(r=>{delete r.flat_id;if(!r.kind)Object.assign(r,{kind:'flat',parent:null,meter:'sub'});});
  delete p.flats;
}
const CHILD={null:['floor','flat','room'],floor:['flat','room'],flat:['room'],room:[]};
export const childKinds=(pid,parent)=>CHILD[parent?kindOf(nodeAt(prop(pid),parent)):null];
const liveTenant=t=>!t.moveOut||t.moveOut.slice(0,7)>=C.thisMonth();
const subtreeIds=(p,id)=>[id,...below(p,id).map(n=>n.id)];
export function addNode(pid,parent,f){
  const p=prop(pid),n=(f.name||'').trim();if(!n)return fail('Enter a name');
  if(!childKinds(pid,parent).includes(f.kind))return fail('This cannot be added here');
  if(parent&&S().tenants.some(t=>t.room_id===parent&&liveTenant(t)))return fail(`Move out the tenant of ${nodeAt(p,parent).name} first`);
  const x={id:uid('R'),name:n,kind:f.kind,parent:parent||null,meter:f.meter||'sub',start:+f.start||0},b=C.billable(p);
  if(f.meter==='main'){x.mainStart=+f.start||0;x.method=f.method||'split';}
  if(f.common){x.common=true;x.commonStart=+f.commonStart||0;}
  p.rooms.push(x);if(p.type!=='Rooms')p.type='Rooms';billOn(p,b);
  return ok(`${n} added`,()=>{p.rooms=p.rooms.filter(r=>r!==x);},{id:x.id});
}
const billOn=(p,was)=>{if(!was&&C.billable(p))clearAutoNoBill(p.id);};
export function setNode(id,key,val){
  const n=room(id),p=roomProp(id),was=n[key],wasM=n.method,b=C.billable(p);if(was===val)return ok();
  if(key==='name'){val=(val||'').trim();if(!val)return fail('Enter a name');}
  n[key]=val;if(key==='meter'&&val==='main'&&n.mainStart==null)n.mainStart=0;
  if(key==='meter'&&val!=='main')delete n.method;
  billOn(p,b);
  return ok(key==='name'?'Saved':'Saved. Applies to months you save from now.',()=>{n[key]=was;if(wasM!==undefined)n.method=wasM;});
}
export function setCommon(id,on,start){
  const p=prop(id),n=p||room(id),was={c:n.common,s:n.commonStart};
  n.common=!!on;if(on&&start!=null&&start!=='')n.commonStart=+start||0;else if(on&&n.commonStart==null)n.commonStart=0;
  return ok(on?'Common area meter added':'Common area meter removed',()=>{n.common=was.c;n.commonStart=was.s;});
}
const readingOf=id=>Object.values(S().months).some(m=>(m.meter&&(m.meter[id]!=null||m.meter[commonOf(id)]!=null))||(m.main&&m.main[id]!=null));
export const nodeHasHistory=id=>{const p=roomProp(id),ids=subtreeIds(p,id);return ids.some(readingOf)||S().tenants.some(t=>ids.includes(t.room_id));};
export function archiveNode(id,on){
  const p=roomProp(id),n=nodeAt(p,id),ids=subtreeIds(p,id);
  if(!on){const up=C.pathOf(p,nodeAt(p,parentOf(n)));if(up.some(a=>a.archived))return fail(`Restore ${up.find(a=>a.archived).name} first`);
    if(S().tenants.some(t=>up.some(a=>a.id===t.room_id)&&liveTenant(t)))return fail(`Move out the tenant of ${nodeAt(p,parentOf(n)).name} first`);}
  if(on&&S().tenants.some(t=>ids.includes(t.room_id)&&liveTenant(t)))return fail('Move out the tenants here first');
  n.archived=on||undefined;
  return ok(on?`${n.name} archived`:`${n.name} restored`,()=>{n.archived=!on||undefined;});
}
export function deleteNode(id){
  if(nodeHasHistory(id))return fail('This has tenants or readings. Archive it instead.');
  const p=roomProp(id),n=nodeAt(p,id),ids=subtreeIds(p,id),was=p.rooms.slice();
  p.rooms=p.rooms.filter(r=>!ids.includes(r.id));
  return ok(`${n.name} deleted`,()=>{p.rooms=was;});
}
const typeProblem=(p,type,common=p.common)=>{
  if(type!=='Flat'||p.type==='Flat')return null;
  const only=p.rooms.length===1?p.rooms[0]:null;
  return !only||only.archived||kindOf(only)==='floor'||meterType(only)!=='sub'||common?'Only a property with one flat or room (with a sub-meter) can become a single unit':null;
};
export function setType(pid,type){
  const p=prop(pid);if(p.type===type)return ok();
  const bad=typeProblem(p,type);if(bad)return fail(bad);
  const was=p.type;p.type=type;
  return ok('Property type changed',()=>{p.type=was;});
}
const meterType=n=>n.meter||'sub';
export function propHasHistory(pid){
  return S().tenants.some(t=>t.property_id===pid)||S().expenses.some(e=>e.pid===pid)
    ||Object.values(S().months).some(m=>['main','bill','saved'].some(f=>m[f]&&m[f][pid]!=null));
}
export function deleteProp(pid){
  if(propHasHistory(pid))return fail('This property has tenants, bills or expenses. Archive it instead.');
  const i=S().properties.findIndex(p=>p.id===pid),p=S().properties[i];S().properties.splice(i,1);
  return ok(`${p.name} deleted`,()=>{C.S.properties.splice(i,0,p);},{back:true});
}
export function setMethod(pid,m){
  const p=prop(pid),before=p.method;if(before===m)return ok();p.method=m;if(before==='none')clearAutoNoBill(pid);
  return ok(`${METHODS[m]}. Applies to months you save from now.`,()=>{p.method=before;});
}
export function replaceMeter(rid,oldR,newR){
  if(oldR===''||newR===''||oldR==null||newR==null)return fail('Enter both readings');
  const k=openMonth(C.propOfMeter(rid).id),used=Math.max(0,+oldR-meterOpen(rid,k));S().meterStarts[rid+'|'+k]=+newR-used;
  return ok(`Meter change saved. ${used} units from the old meter carried over.`);
}
export function archiveProp(pid){
  if(S().tenants.some(t=>t.property_id===pid&&!t.moveOut))return fail('Move out all tenants first');
  const owing=S().tenants.filter(t=>t.property_id===pid&&duesOf(t.id).length);
  if(owing.length)return fail(`${owing.map(t=>first(t.name)).join(', ')} still ${owing.length>1?'have':'has'} unpaid bills. Collect them or return the deposit first.`);
  return ok();
}
export function doArchiveProp(pid){prop(pid).archived=true;return ok('Property archived',()=>{prop(pid).archived=false;},{back:true});}
export function restoreProp(pid){prop(pid).archived=false;return ok('Property restored',()=>{prop(pid).archived=true;});}

export const partRent=(base,date,isIn)=>{const k=date.slice(0,7),dim=C.daysIn(k),d=+date.slice(8),days=isIn?dim-d+1:d;return {days,dim,part:Math.round(base*days/dim)};};
export function saveMoveIn(f){
  const n=(f.name||'').trim(),rent=+f.rent,d=f.moveIn;
  if(!n||!d)return fail('Enter name, rent and move-in date');
  if(!(rent>0))return fail('Rent must be more than 0');
  const due=+f.due_day;if(!(Number.isInteger(due)&&due>=1&&due<=28))return fail('Due day must be from 1 to 28');
  if(!placeOk(f.property_id,f.room_id))return fail('Pick a flat or room');
  const ph=phoneIn(f.phone);if(ph===null)return fail(PHONE_ERR);
  const t={id:uid('T'),name:n,phone:ph,property_id:f.property_id,room_id:f.room_id,rents:[{from:d.slice(0,7),amount:rent}],due_day:due,deposit:+f.deposit||0,depositWith:f.depositWith,...(f.rentTo==='owner'?{rentTo:'owner'}:{}),moveIn:d,moveOut:null,rentAdvance:!!f.rentAdvance,firstMode:f.firstMode};
  if(f.agree){const a=agreementDates(f);if(!a.ok)return a;t.agreement={start:a.start,end:a.end};}
  const mid=meterOf(t.room_id),p=prop(t.property_id),covered=mid?subtreeIds(p,mid):[];
  if(mid&&f.meter!==''&&f.meter!=null&&!covered.some(rid=>occupants(rid,d.slice(0,7)).length))S().meterStarts[mid+'|'+d.slice(0,7)]=+f.meter;
  S().tenants.push(t);return ok(`${n} moved in`,()=>{C.S.tenants=C.S.tenants.filter(x=>x!==t);},{id:t.id});
}
export const canDeleteTenant=tid=>!Object.values(S().months).some(r=>['bills','paid','sent','paidE','sentE'].some(f=>(r[f]||{})[tid]))&&!(tenant(tid).advances||[]).length;
const placeOk=(pid,rid)=>{const p=prop(pid);return !!p&&C.liveRooms(p).some(r=>r.id===rid);};
// End date from either a typed end date or a duration in months (end = day before the same date n months later).
export function agreementDates({agStart,agMode,agEnd,agMonths,moveIn}){
  const start=agStart||moveIn;if(!start)return fail('Pick the agreement start date');
  let end=agEnd;
  if(agMode==='months'){const n=+agMonths;if(!(n>0))return fail('Enter the agreement duration in months');
    const [y,m,dd]=start.split('-').map(Number),last=new Date(y,m-1+n+1,0).getDate(),x=new Date(y,m-1+n,Math.min(dd,last));x.setDate(x.getDate()-1);end=C.iso(x);}
  if(!end)return fail('Pick the agreement end date');if(end<=start)return fail('Agreement end must be after the start');
  return {ok:true,start,end};
}
export function setAgreement(tid,f){
  const t=tenant(tid),was=t.agreement;
  if(!f){delete t.agreement;return ok('Agreement removed',()=>{t.agreement=was;});}
  const a=agreementDates(f);if(!a.ok)return a;t.agreement={start:a.start,end:a.end};
  return ok(`Agreement saved: ends ${dayMonYr(a.end)}`,()=>{t.agreement=was;});
}
export function archiveTenant(tid,on){const t=tenant(tid);t.archived=on;return ok(on?`${t.name} archived`:`${t.name} restored`,()=>{t.archived=!on;});}
export function changeRoom(tid,rid){
  const t=tenant(tid),was=t.room_id,hist=t.roomHist;if(was===rid)return ok();if(!placeOk(t.property_id,rid))return fail('Pick a flat or room');moveRoom(t,rid);
  return ok(`Moved to ${C.roomLabel(rid)}. Applies to months you save from now.`,()=>{t.room_id=was;if(hist)t.roomHist=hist;else delete t.roomHist;});
}
function moveRoom(t,rid){
  const until=C.prevKey(openMonth(t.property_id));
  t.roomHist=(t.roomHist||[]).filter(h=>h.until<until).concat({id:t.room_id,until});t.room_id=rid;
}
export function deleteTenant(tid){
  if(!canDeleteTenant(tid))return fail('This tenant has bills or payments. Archive them after they move out.');
  const i=S().tenants.findIndex(t=>t.id===tid),t=S().tenants[i];S().tenants.splice(i,1);
  return ok(`${t.name} deleted`,()=>{C.S.tenants.splice(i,0,t);},{back:true});
}
export function saveAdvance(tid,sign,amount,date,note,to){
  const t=tenant(tid),a=+amount;if(!(a>0))return fail('Enter the amount');
  if(sign<0&&a>advanceLeft(tid))return fail(`Only ${fmt(advanceLeft(tid))} advance is left`);
  const e={id:uid('A'),date:date||today(),amount:sign*a,note:(note||'').trim(),kind:sign>0?'advance':'refund',...(to==='owner'?{to:'owner'}:{})};
  t.advances=(t.advances||[]).concat(e);
  return ok(sign>0?`Advance ${fmt(a)} saved`:`${fmt(a)} returned`,()=>{t.advances=t.advances.filter(x=>x!==e);});
}
export function delAdvance(tid,id){
  const t=tenant(tid),e=t.advances.find(a=>a.id===id);
  if(e.kind==='deposit')return fail('This was taken from the deposit. It is removed only with the deposit return.');
  const was=t.advances;t.advances=was.filter(a=>a!==e);
  if(advanceLeft(tid)<0){t.advances=was;return fail('Remove the return of this advance first');}
  return ok('Removed',()=>{t.advances=was;});
}
export const duesOf=tid=>Object.keys(S().months).sort().map(k=>[k,dueLeft(tid,k)]).filter(([k,d])=>d>0);
export function saveRent(tid,amount,from){
  const t=tenant(tid),a=+amount,f=from;if(!f)return fail('Enter amount and month');if(!(a>0))return fail('Rent must be more than 0');
  if(f<C.thisMonth())return fail('Rent can only change from this month onwards. Past bills stay as they were.');
  const before=JSON.stringify(t.rents);t.rents=t.rents.filter(r=>r.from!==f).concat({from:f,amount:a}).sort((x,y)=>x.from<y.from?-1:1);
  return ok(`Rent ${fmt(a)} from ${monthLong(f)}`,()=>{t.rents=JSON.parse(before);});
}
export function saveMoveOut(tid,d,lastMode,meter){
  const t=tenant(tid);if(!d)return fail('Pick the last day');if(d<t.moveIn)return fail(`The last day can't be before the move-in date (${dayMonYr(t.moveIn)})`);
  t.moveOut=d;t.lastMode=lastMode;if(meter!==''&&meter!=null&&!peek(d.slice(0,7))?.saved[t.property_id]){const mid=meterOf(t.room_id);if(mid)rec(d.slice(0,7)).meter[mid]=+meter;}
  return ok(`${first(t.name)} moves out on ${dayMon(d)}`,()=>{t.moveOut=null;});
}
export function cancelMoveOut(tid){const t=tenant(tid),d=t.moveOut;t.moveOut=null;return ok('Move out cancelled',()=>{t.moveOut=d;});}
export function depositRefund(tid,ded,useDues){
  const t=tenant(tid),D=duesOf(tid).reduce((s,[k,d])=>s+d,0),take=useDues?Math.min(D,Math.max(0,t.deposit-(+ded||0))):0;
  return t.deposit-(+ded||0)-take+advanceLeft(tid);
}
export function saveDepositReturn(tid,{ded,date,desc,cat,useDues}){
  const t=tenant(tid);ded=+ded||0;date=date||today();desc=(desc||'').trim()||cat;
  if(t.depositReturn)return fail('The deposit is already returned');
  if(ded<0||ded>t.deposit)return fail(`Amount kept back must be from 0 to ${fmt(t.deposit)}`);
  let take=useDues?Math.min(duesOf(tid).reduce((s,[k,d])=>s+d,0),Math.max(0,t.deposit-ded)):0;const dues=take,left=advanceLeft(tid),before=JSON.stringify(t.advances||[]);
  t.advances=t.advances||[];
  duesOf(tid).forEach(([k,d])=>{const a=Math.min(d,take);if(a>0){t.advances.push({id:uid('A'),date,month:k,amount:a,kind:'deposit',note:'From deposit'});take-=a;}});
  if(left>0)t.advances.push({id:uid('A'),date,amount:-left,kind:'refund',note:'With deposit'});
  t.depositReturn={date,refund:t.deposit-ded-dues+left,deduction:ded,desc,dues,advance:left};
  let e=null;if(ded){e={id:uid('E'),pid:t.property_id,date,cat,desc:desc+' (from '+first(t.name)+'\'s deposit)',amount:ded,charge:'none',fromDeposit:tid};S().expenses.push(e);}
  return ok('Deposit return saved',()=>{delete t.depositReturn;t.advances=JSON.parse(before);if(e)C.S.expenses=C.S.expenses.filter(x=>x!==e);});
}

export function addExpense({pid,cat,desc,amount,date,charge,single}){
  const a=+amount;date=date||today();if(!(a>0))return fail('Enter an amount more than 0');
  const e={id:uid('E'),pid,date,cat,desc:(desc||'').trim(),amount:a,charge:cat==='Water bill'?charge:'none'};
  if(e.charge==='single'){if(!single)return fail('No tenant to charge');e.single=single;}
  S().expenses.push(e);return ok('Expense added',()=>{C.S.expenses=C.S.expenses.filter(x=>x!==e);});
}
export function delExpense(id){
  const i=S().expenses.findIndex(e=>e.id===id),e=S().expenses[i];S().expenses.splice(i,1);
  return ok(`${e.cat} removed`,()=>{C.S.expenses.splice(i,0,e);});
}

// Edit pages: check every field first, then apply all changes at once with a single Undo.
export const hasReading=(field,id)=>Object.values(S().months).some(m=>m[field]&&m[field][id]!=null);
const bad=(msg,field)=>({ok:false,msg,field});
// Undo restores the fields this page edits. The room list is left alone, so rooms added after saving stay.
const keep=o=>{const {rooms,...rest}=o,snap=JSON.parse(JSON.stringify(rest));return ()=>{Object.keys(o).forEach(k=>{if(k!=='rooms')delete o[k];});Object.assign(o,snap);};};
const numOr=(v,d)=>v===''||v==null?d:+v;
export function saveOwner(oid,f){
  const o=owner(oid),n=(f.name||'').trim();if(!n)return bad('Enter a name','name');
  const ph=phoneIn(f.phone);if(ph===null)return bad(PHONE_ERR,'phone');
  const undo=keep(o);Object.assign(o,{name:n,phone:ph,upi:(f.upi||'').trim()});
  return ok('Saved',undo,{back:true});
}
export function saveTenant(tid,f){
  const t=tenant(tid),n=(f.name||'').trim();if(!n)return bad('Enter a name','name');
  const ph=phoneIn(f.phone);if(ph===null)return bad(PHONE_ERR,'phone');
  const due=+f.due_day;if(!(Number.isInteger(due)&&due>=1&&due<=28))return bad('Due day must be from 1 to 28','due_day');
  const moved=f.room_id&&f.room_id!==t.room_id;if(moved&&!placeOk(t.property_id,f.room_id))return bad('Pick a flat or room','room_id');
  const undo=keep(t);Object.assign(t,{name:n,phone:ph,due_day:due,rentAdvance:!!f.rentAdvance});if(f.rentTo==='owner')t.rentTo='owner';else delete t.rentTo;
  if(moved)moveRoom(t,f.room_id);if(f.depositWith&&!t.depositReturn)t.depositWith=f.depositWith;
  return ok(moved?`Saved. ${C.roomLabel(t.room_id)} applies to months you save from now.`:'Saved',undo,{back:true});
}
export function saveProperty(pid,f){
  const p=prop(pid),n=(f.name||'').trim();if(!n)return bad('Enter a name','name');
  const tp=typeProblem(p,f.type,!!f.common);if(tp)return bad(tp,'type');
  if(f.method==='rate'&&!(+f.rate>0))return bad('Enter the rate per unit','rate');
  const undo=keep(p),b=C.billable(p),before=p.method,elec=f.method!==p.method||(f.method==='rate'&&+f.rate!==+p.rate);
  p.name=n;p.type=f.type;p.method=f.method;if(f.method==='rate')p.rate=+f.rate;
  if(!hasReading('main',pid))p.mainStart=numOr(f.mainStart,p.mainStart||0);
  if(p.type==='Rooms'&&['split','rate'].includes(p.method)){
    if(f.common){p.common=true;if(!hasReading('meter',commonOf(pid)))p.commonStart=numOr(f.commonStart,p.commonStart||0);}else p.common=false;
  }
  const u=p.type==='Flat'&&p.rooms[0];if(u&&f.unitStart!=null&&!hasReading('meter',u.id))u.start=numOr(f.unitStart,u.start||0);
  if(before==='none'&&p.method!=='none')clearAutoNoBill(pid);else billOn(p,b);
  return ok(elec?'Saved. Electricity changes apply to months you save from now.':'Saved',undo,{back:true});
}
export function saveNode(id,f){
  const p=roomProp(id),n=nodeAt(p,id),name=(f.name||'').trim();if(!name)return bad('Enter a name','name');
  if(f.meter==='main'&&f.method==='rate'&&f.rate!==''&&!(+f.rate>0))return bad('Enter the rate per unit','rate');
  const undo=keep(n),b=C.billable(p);
  n.name=name;n.meter=f.meter;
  if(f.meter==='main'){n.method=f.method||'split';if(n.method==='rate'&&f.rate!=='')n.rate=+f.rate;if(!hasReading('main',id))n.mainStart=numOr(f.mainStart,n.mainStart||0);}
  else delete n.method;
  if(f.meter==='sub'&&!hasReading('meter',id))n.start=numOr(f.start,n.start||0);
  if(kindOf(n)!=='room'&&!C.isLeaf(p,n)){
    if(f.common){n.common=true;if(!hasReading('meter',commonOf(id)))n.commonStart=numOr(f.commonStart,n.commonStart||0);}else n.common=false;
  }
  billOn(p,b);
  return ok('Saved',undo);
}

export const isBackup=d=>!!(d&&d.months&&d.tenants&&d.owners&&d.properties);
export function emptyState(){
  return {owners:[],properties:[],tenants:[],expenses:[],payouts:[],meterStarts:{},
    settings:{template:C.DEFAULT_TEMPLATE,reminder:C.DEFAULT_REMINDER,remindDue:true,remind7:true,remindAgree:true,autoBackup:false,lastBackup:null,prorate:'full',textSize:'normal',together:false,me:{name:'',phone:'',upi:''}},months:{}};
}
export {baseRent,nextKey,dayMonYr};
