// Every change to the data goes through here. Ported from the prototype's action functions;
// form values come in as arguments instead of being read from the page.
import * as C from './core';
const {fmt,first,uid,rec,peek,bill,tenant,owner,prop,room,activeProps,billedTenants,tenantsIn,occupants,inMonth,
  mainOpen,meterOpen,elecShares,freeze,acctMonth,advanceLeft,dueLeft,ledger,holdText,setOwner,clearAutoNoBill,
  openMonth,roomProp,monthLong,dayMon,dayMonYr,baseRent,nextKey,METHODS,flat,groups,groupMeters,meters,meterOf}=C;
const S=()=>C.S;
const today=()=>C.TODAY_ISO;
const ok=(msg,undo,extra)=>({ok:true,msg,undo,...extra});
const fail=msg=>({ok:false,msg});

export const PHONE_ERR='Phone number must have 10 digits';
export const phoneDigits=v=>{const d=v.replace(/\D/g,'');return d.length===10?'91'+d:d.length===11&&d[0]==='0'?'91'+d.slice(1):d.length===12&&d.startsWith('91')?d:null;};
const phoneIn=v=>{v=(v||'').trim();if(!v)return '';return phoneDigits(v);};

export function propProblems(pid,k,d){
  const p=prop(pid),probs=[];
  if(d.main[pid]!=null&&d.main[pid]<mainOpen(pid,k))probs.push('main meter is lower than last month');
  if(p.method!=='rate'&&!(+d.bill[pid]>0))probs.push('enter the bill amount');
  if(p.method!=='whole')groups(p).forEach(g=>groupMeters(g).forEach(m=>{
    const v=d.meter[m.id],occ=(g.shared?g.rooms:[m]).some(rm=>occupants(rm.id,k).length);
    if(v==null&&occ)probs.push(`enter ${C.meterLabel(m)} reading`);
    if(v!=null&&v<meterOpen(m.id,k))probs.push(`${C.meterLabel(m)} is lower than last month`);
  }));
  if(!tenantsIn(pid,k).length&&!S().tenants.some(t=>t.property_id===pid&&inMonth(t,k)))probs.push('no tenants this month');
  return probs;
}
export const sentProps=k=>{const r=rec(k);return activeProps().filter(p=>p.method!=='none'&&r.saved[p.id]&&tenantsIn(p.id,k).some(t=>r.sent[t.id]));};
export function saveReadings(k,draft){
  const r=rec(k),done=[],left=[],oldB={};
  billedTenants(k).forEach(t=>oldB[t.id]=bill(t.id,k)?.total);
  activeProps().filter(p=>p.method!=='none').forEach(p=>{
    const probs=propProblems(p.id,k,draft);
    if(probs.length){left.push(`${p.name} (${probs[0]})`);return;}
    meters(p).forEach(m=>{if(draft.meter[m.id]!=null)r.meter[m.id]=draft.meter[m.id];else delete r.meter[m.id];});
    ['main','bill'].forEach(f=>{if(draft[f][p.id]!=null)r[f][p.id]=draft[f][p.id];else delete r[f][p.id];});
    r.saved[p.id]=true;r.savedOn[p.id]=today();freeze(p.id,k);done.push(p.name);
  });
  let changed=0;billedTenants(k).forEach(t=>{if(r.sent[t.id]&&bill(t.id,k)?.total!==oldB[t.id]){delete r.sent[t.id];changed++;}});
  if(!done.length)return fail(left[0]?'Not saved: '+left[0]:'Nothing to save');
  if(changed)return ok(`Saved. ${changed} bill${changed>1?'s':''} changed. Send the updated bill${changed>1?'s':''} again.`,null,{back:true});
  return ok(left.length?`Saved ${done.join(', ')}. Still needed: ${left.join('; ')}`:'Readings saved. Bills are ready to send.',null,{back:true});
}
export {elecShares};

export function markSent(tid,k){
  const r=rec(k),was=r.sent[tid];r.sent[tid]=true;
  return ok(was?null:`Bill sent to ${first(tenant(tid).name)}`,was?null:()=>{delete r.sent[tid];});
}
export function markPaid(tid,k){
  const r=rec(k),before=r.paid[tid];r.paid[tid]={full:true,cash:bill(tid,k).total-acctMonth(tid,k).applied,date:today()};
  return ok(`${first(tenant(tid).name)} marked as paid`,()=>{if(before)r.paid[tid]=before;else delete r.paid[tid];});
}
export const ITEM={rent:'Rent',elec:'Electricity',water:'Water'};
export function savePart(tid,k,items,extra){
  const r=rec(k),before=r.paid[tid];extra=+extra||0;
  if(!items.length&&!extra)delete r.paid[tid];
  else if(Object.keys(ITEM).filter(i=>bill(tid,k)[i]).every(i=>items.includes(i))&&!extra)r.paid[tid]={full:true,cash:bill(tid,k).total-acctMonth(tid,k).applied,date:today()};
  else r.paid[tid]={items,extra,date:today()};
  return ok('Payment saved',()=>{if(before)r.paid[tid]=before;else delete r.paid[tid];});
}
export function unpay(tid,k){
  const r=rec(k),before=r.paid[tid];delete r.paid[tid];
  return ok(`${first(tenant(tid).name)} marked as not paid`,()=>{r.paid[tid]=before;});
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
const names=txt=>(txt||'').split(',').map(x=>x.trim()).filter(Boolean);
function makeFlat(p,{name,byRooms,roomMeters,rooms,start}){
  const f={id:uid('F'),name:name.trim(),byRooms:!!byRooms,roomMeters:!!byRooms&&!!roomMeters,start:+start||0};
  const rs=byRooms?names(rooms).map(n=>({id:uid('R'),name:n,start:0,flat_id:f.id})):[{id:uid('R'),name:f.name,start:+start||0,flat_id:f.id}];
  (p.flats=p.flats||[]).push(f);p.rooms.push(...rs);return f;
}
const flatProblem=f=>!(f.name||'').trim()?'Enter a name for each flat':f.byRooms&&!names(f.rooms).length?`Add at least one room in ${f.name.trim()}`:null;
export function addProp({name,owner_id,type,flats,method,rate,main}){
  const n=(name||'').trim();if(!n)return fail('Enter a name');
  if(type==='Rooms'){if(!(flats||[]).length)return fail('Add at least one flat');const bad=flats.map(flatProblem).find(Boolean);if(bad)return fail(bad);}
  const p={id:uid('P'),name:n,type,owner_id,method,rate:+rate||7,mainStart:+main||0,archived:false,rooms:[],flats:[]};
  if(type==='Rooms')flats.forEach(f=>makeFlat(p,f));else p.rooms.push({id:uid('R'),name:'Flat',start:0});
  S().properties.push(p);return ok(`${n} added. Set the starting meter readings below.`,null,{id:p.id});
}
// Older properties listed rooms directly; each such room becomes a flat rented as a whole. Bills stay the same.
export function wrapRooms(p){
  if(p.type!=='Rooms')return;p.flats=p.flats||[];
  p.rooms.filter(r=>!r.flat_id).forEach(r=>{const f={id:uid('F'),name:r.name,byRooms:false,roomMeters:false,start:0,archived:r.archived};p.flats.push(f);r.flat_id=f.id;});
}
export function addFlat(pid,f){
  const p=prop(pid),bad=flatProblem(f);if(bad)return fail(bad);
  const before=p.rooms.length,made=makeFlat(p,f);
  return ok(`${made.name} added`,()=>{p.flats=p.flats.filter(x=>x!==made);p.rooms.splice(before);});
}
export function renameFlat(fid,name){
  const n=(name||'').trim();if(!n)return fail('Enter a name');const f=flat(fid);f.name=n;
  if(!f.byRooms)C.S.properties.forEach(p=>p.rooms.forEach(r=>{if(r.flat_id===fid)r.name=n;}));return ok('Saved');
}
// Still counts if they lived there in any month from this one on, so an unsaved month keeps its bill.
const liveTenant=t=>!t.moveOut||t.moveOut.slice(0,7)>=C.thisMonth();
const roomsOfFlat=fid=>roomProp(fid).rooms.filter(r=>r.flat_id===fid);
export const flatHasHistory=fid=>Object.values(S().months).some(m=>m.meter&&m.meter[fid]!=null)||roomsOfFlat(fid).some(r=>roomHasHistory(r.id));
export function archivePlace(id,isFlat,on){
  const rids=isFlat?roomsOfFlat(id).map(r=>r.id):[id];
  if(on&&S().tenants.some(t=>rids.includes(t.room_id)&&liveTenant(t)))return fail('Move out the tenants here first');
  const obj=isFlat?flat(id):room(id);obj.archived=on;
  return ok(on?`${obj.name} archived`:`${obj.name} restored`,()=>{obj.archived=!on;});
}
export function deleteFlat(fid){
  if(flatHasHistory(fid))return fail('This flat has tenants or readings. Archive it instead.');
  const p=roomProp(fid),f=flat(fid),fl=p.flats.slice(),rs=p.rooms.slice();
  p.flats=p.flats.filter(x=>x.id!==fid);p.rooms=p.rooms.filter(r=>r.flat_id!==fid);
  return ok(`${f.name} deleted`,()=>{p.flats=fl;p.rooms=rs;});
}
export function setType(pid,type){
  const p=prop(pid);if(p.type===type)return ok();
  const was={type:p.type,flats:p.flats&&p.flats.slice(),fids:p.rooms.map(r=>[r,r.flat_id])};
  if(type==='Flat'){
    if(p.rooms.length!==1||(p.flats||[]).length>1||(p.flats||[]).some(f=>f.byRooms||f.archived))return fail('Only a property with one flat rented as a whole can become a single unit');
    p.rooms.forEach(r=>delete r.flat_id);p.flats=[];
  }
  p.type=type;wrapRooms(p);
  return ok('Property type changed',()=>{p.type=was.type;p.flats=was.flats;was.fids.forEach(([r,f])=>{if(f===undefined)delete r.flat_id;else r.flat_id=f;});});
}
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
export function addRoom(pid,name,start,flat_id){
  const n=(name||'').trim();if(!n)return fail('Enter a name');
  const rm={id:uid('R'),name:n,start:+start||0},p=prop(pid);if(flat_id)rm.flat_id=flat_id;p.rooms.push(rm);if(p.rooms.length>1&&p.type!=='Rooms'){p.type='Rooms';wrapRooms(p);}
  return ok(`${n} added`,()=>{p.rooms=p.rooms.filter(x=>x!==rm);});
}
export const roomHasHistory=rid=>Object.values(S().months).some(m=>m.meter&&m.meter[rid]!=null)||S().tenants.some(t=>t.room_id===rid);
export function removeRoom(pid,rid){
  if(roomHasHistory(rid))return fail('This room has tenants or readings. Archive it instead.');
  const p=prop(pid),i=p.rooms.findIndex(r=>r.id===rid),rm=p.rooms[i];p.rooms.splice(i,1);
  return ok(`${rm.name} removed`,()=>{p.rooms.splice(i,0,rm);});
}
export function replaceMeter(rid,oldR,newR){
  if(oldR===''||newR===''||oldR==null||newR==null)return fail('Enter both readings');
  const k=openMonth(roomProp(rid).id),used=Math.max(0,+oldR-meterOpen(rid,k));S().meterStarts[rid+'|'+k]=+newR-used;
  return ok(`Meter change saved. ${used} units from the old meter carried over.`);
}
export function archiveProp(pid){
  if(S().tenants.some(t=>t.property_id===pid&&!t.moveOut))return fail('Move out all tenants first');
  return ok();
}
export function doArchiveProp(pid){prop(pid).archived=true;return ok('Property archived',()=>{prop(pid).archived=false;},{back:true});}

export const partRent=(base,date,isIn)=>{const k=date.slice(0,7),dim=C.daysIn(k),d=+date.slice(8),days=isIn?dim-d+1:d;return {days,dim,part:Math.round(base*days/dim)};};
export function saveMoveIn(f){
  const n=(f.name||'').trim(),rent=+f.rent,d=f.moveIn;
  if(!n||!rent||!d)return fail('Enter name, rent and move-in date');
  if(!placeOk(f.property_id,f.room_id))return fail('Pick a flat or room');
  const ph=phoneIn(f.phone);if(ph===null)return fail(PHONE_ERR);
  const t={id:uid('T'),name:n,phone:ph,property_id:f.property_id,room_id:f.room_id,rents:[{from:d.slice(0,7),amount:rent}],due_day:+f.due_day||5,deposit:+f.deposit||0,depositWith:f.depositWith,moveIn:d,moveOut:null,rentAdvance:!!f.rentAdvance,firstMode:f.firstMode};
  const mid=meterOf(t.room_id),covered=mid===t.room_id?[t.room_id]:roomsOfFlat(mid).map(r=>r.id);
  if(f.meter!==''&&f.meter!=null&&!covered.some(rid=>occupants(rid,d.slice(0,7)).length))S().meterStarts[mid+'|'+d.slice(0,7)]=+f.meter;
  S().tenants.push(t);return ok(`${n} moved in`,()=>{C.S.tenants=C.S.tenants.filter(x=>x!==t);},{id:t.id});
}
export const canDeleteTenant=tid=>!Object.values(S().months).some(r=>(r.bills||{})[tid]||(r.paid||{})[tid]||(r.sent||{})[tid])&&!(tenant(tid).advances||[]).length;
const placeOk=(pid,rid)=>{const p=prop(pid);return !!p&&C.liveRooms(p).some(r=>r.id===rid);};
export function archiveTenant(tid,on){const t=tenant(tid);t.archived=on;return ok(on?`${t.name} archived`:`${t.name} restored`,()=>{t.archived=!on;});}
export function changeRoom(tid,rid){
  const t=tenant(tid),was=t.room_id;if(was===rid)return ok();if(!placeOk(t.property_id,rid))return fail('Pick a flat or room');t.room_id=rid;
  return ok(`Moved to ${C.roomLabel(rid)}. Applies to months you save from now.`,()=>{t.room_id=was;});
}
export function deleteTenant(tid){
  if(!canDeleteTenant(tid))return fail('This tenant has bills or payments. Archive them after they move out.');
  const i=S().tenants.findIndex(t=>t.id===tid),t=S().tenants[i];S().tenants.splice(i,1);
  return ok(`${t.name} deleted`,()=>{C.S.tenants.splice(i,0,t);},{back:true});
}
export function saveAdvance(tid,sign,amount,date,note){
  const t=tenant(tid),a=+amount;if(!(a>0))return fail('Enter the amount');
  if(sign<0&&a>advanceLeft(tid))return fail(`Only ${fmt(advanceLeft(tid))} advance is left`);
  const e={id:uid('A'),date:date||today(),amount:sign*a,note:(note||'').trim(),kind:sign>0?'advance':'refund'};
  t.advances=(t.advances||[]).concat(e);
  return ok(sign>0?`Advance ${fmt(a)} saved`:`${fmt(a)} returned`,()=>{t.advances=t.advances.filter(x=>x!==e);});
}
export function delAdvance(tid,id){
  const t=tenant(tid),e=t.advances.find(a=>a.id===id);t.advances=t.advances.filter(a=>a!==e);
  return ok('Removed',()=>{t.advances.push(e);});
}
export const duesOf=tid=>Object.keys(S().months).sort().map(k=>[k,dueLeft(tid,k)]).filter(([k,d])=>d>0);
export function saveRent(tid,amount,from){
  const t=tenant(tid),a=+amount,f=from;if(!a||!f)return fail('Enter amount and month');
  const before=JSON.stringify(t.rents);t.rents=t.rents.filter(r=>r.from!==f).concat({from:f,amount:a}).sort((x,y)=>x.from<y.from?-1:1);
  return ok(`Rent ${fmt(a)} from ${monthLong(f)}`,()=>{t.rents=JSON.parse(before);});
}
export function saveMoveOut(tid,d,lastMode,meter){
  const t=tenant(tid);if(!d)return fail('Pick the last day');
  t.moveOut=d;t.lastMode=lastMode;if(meter!==''&&meter!=null&&!peek(d.slice(0,7))?.saved[t.property_id])rec(d.slice(0,7)).meter[meterOf(t.room_id)]=+meter;
  return ok(`${first(t.name)} moves out on ${dayMon(d)}`,()=>{t.moveOut=null;});
}
export function cancelMoveOut(tid){const t=tenant(tid),d=t.moveOut;t.moveOut=null;return ok('Move out cancelled',()=>{t.moveOut=d;});}
export function depositRefund(tid,ded,useDues){
  const t=tenant(tid),D=duesOf(tid).reduce((s,[k,d])=>s+d,0),take=useDues?Math.min(D,Math.max(0,t.deposit-(+ded||0))):0;
  return t.deposit-(+ded||0)-take+advanceLeft(tid);
}
export function saveDepositReturn(tid,{ded,date,desc,cat,useDues}){
  const t=tenant(tid);ded=+ded||0;date=date||today();desc=(desc||'').trim()||cat;
  let take=useDues?Math.min(duesOf(tid).reduce((s,[k,d])=>s+d,0),Math.max(0,t.deposit-ded)):0;const dues=take,left=advanceLeft(tid),before=JSON.stringify(t.advances||[]);
  t.advances=t.advances||[];
  duesOf(tid).forEach(([k,d])=>{const a=Math.min(d,take);if(a>0){t.advances.push({id:uid('A'),date,month:k,amount:a,kind:'deposit',note:'From deposit'});take-=a;}});
  if(left>0)t.advances.push({id:uid('A'),date,amount:-left,kind:'refund',note:'With deposit'});
  t.depositReturn={date,refund:t.deposit-ded-dues+left,deduction:ded,desc,dues,advance:left};
  let e=null;if(ded){e={id:uid('E'),pid:t.property_id,date,cat,desc:desc+' (from '+first(t.name)+'\'s deposit)',amount:ded,charge:'none',fromDeposit:tid};S().expenses.push(e);}
  return ok('Deposit return saved',()=>{delete t.depositReturn;t.advances=JSON.parse(before);if(e)C.S.expenses=C.S.expenses.filter(x=>x!==e);});
}

export function addExpense({pid,cat,desc,amount,date,charge,single}){
  const a=+amount;date=date||today();if(!a)return fail('Enter the amount');
  const e={id:uid('E'),pid,date,cat,desc:(desc||'').trim(),amount:a,charge:cat==='Water bill'?charge:'none'};
  if(e.charge==='single'){if(!single)return fail('No tenant to charge');e.single=single;}
  S().expenses.push(e);return ok('Expense added',()=>{C.S.expenses=C.S.expenses.filter(x=>x!==e);});
}
export function delExpense(id){
  const i=S().expenses.findIndex(e=>e.id===id),e=S().expenses[i];S().expenses.splice(i,1);
  return ok(`${e.cat} removed`,()=>{C.S.expenses.splice(i,0,e);});
}

export const isBackup=d=>!!(d&&d.months&&d.tenants&&d.owners&&d.properties);
export function emptyState(){
  return {owners:[],properties:[],tenants:[],expenses:[],payouts:[],meterStarts:{},
    settings:{template:C.DEFAULT_TEMPLATE,reminder:C.DEFAULT_REMINDER,remindDue:true,remind7:true,autoBackup:false,lastBackup:null,prorate:'full'},months:{}};
}
export {baseRent,nextKey,dayMonYr};
