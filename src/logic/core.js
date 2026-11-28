// Business rules ported 1:1 from prototype.html v4.4. Keep in sync with the tested prototype.
let S=null;
const setS=s=>{S=s;};
const setToday=d=>{TODAY=d;TODAY_ISO=iso(d);};
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
let TODAY=new Date();
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
let TODAY_ISO=iso(TODAY);
const dayMon=s=>{const [y,m,d]=s.split('-');return (+d)+' '+MON[+m-1];};
const dayMonYr=s=>dayMon(s)+' '+s.slice(0,4);
const METHODS={split:'Split main bill by sub-meters',rate:'Fixed rate per unit',whole:'Tenant pays the whole bill',none:'No electricity bill (rent only)'};
const METHOD_SHORT={split:'Split bill',rate:'Per unit',whole:'Whole bill',none:'No bill'};
const CATS=['Water bill','Maintenance','Repairs','Property tax'];
const DEFAULT_TEMPLATE='Hi {name},\n{month} {year} Bill :\n\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\uD83C\uDFE0 Rent              : {rent}\n\u26A1 Electricity    : {electricity}\n\uD83D\uDCA7 Water             : {water}\n\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\uD83D\uDCB0 Total Due       : {total}{paid_lines}\n\uD83D\uDCB3 Pay to (UPI)  : {upi}\nPlease pay by {due_date}. Thank you! \uD83D\uDE4F';
const DEFAULT_REMINDER='Hi {name},\nA gentle reminder that {balance} for {month} {year} is still pending.\nPlease pay to {upi}. Thank you! \uD83D\uDE4F';
const REMIND_FIELDS=[['{name}','First name'],['{month}','Month'],['{year}','Year'],['{balance}','Amount pending'],['{upi}','Owner UPI']];
const FIELDS=[['{name}','First name'],['{month}','Month'],['{year}','Year'],['{rent}','Rent'],['{electricity}','Electricity'],['{water}','Water'],['{total}','Total'],['{paid_lines}','Received/Balance (only if part paid)'],['{upi}','Owner UPI'],['{due_date}','Due date']];

const cur={y:TODAY.getFullYear(),m:TODAY.getMonth()};
const key=(y,m)=>y+'-'+String(m+1).padStart(2,'0');
const K=()=>key(cur.y,cur.m);
const monthName=k=>MON[+k.split('-')[1]-1];
const monthLong=k=>MONTHS[+k.split('-')[1]-1]+' '+k.slice(0,4);
function prevKey(k){let [y,m]=k.split('-').map(Number);m-=2;if(m<0){m=11;y--;}return key(y,m);}
function nextKey(k){let [y,m]=k.split('-').map(Number);if(m===12){m=0;y++;}return key(y,m);}
const daysIn=k=>{const [y,m]=k.split('-').map(Number);return new Date(y,m,0).getDate();};
function rec(k){
  const r=S.months[k]||(S.months[k]={});
  ['meter','main','bill','saved','savedOn','sent','paid','bills','elecPaid'].forEach(f=>r[f]=r[f]||{});
  return r;
}
const peek=k=>S.months[k]?rec(k):null;

const inGroup=n=>{const s=String(n);if(s.length<=3)return s;const head=s.slice(0,-3).replace(/\B(?=(\d{2})+(?!\d))/g,',');return head+','+s.slice(-3);};
const fmt=n=>(n<0?'\u2212':'')+'\u20B9'+inGroup(Math.abs(Math.round(n)));
const ordinal=n=>n+([,'st','nd','rd'][n%100>>3^1&&n%10]||'th');
const rate=r=>'\u20B9'+r;
const first=n=>n.split(' ')[0];
const owner=id=>S.owners.find(o=>o.id===id);
const prop=id=>S.properties.find(p=>p.id===id);
const tenant=id=>S.tenants.find(t=>t.id===id);
const room=rid=>{for(const p of S.properties){const r=p.rooms.find(x=>x.id===rid);if(r)return r;}};
const flat=fid=>{for(const p of S.properties){const f=(p.flats||[]).find(x=>x.id===fid);if(f)return f;}};
const liveRooms=p=>p.rooms.filter(r=>!r.archived&&!(r.flat_id&&(p.flats||[]).find(f=>f.id===r.flat_id)?.archived));
// A group is one block of the bill split: a flat (with its rooms) or, for older/single properties, one room.
// shared = rooms under one flat meter (split equally); byRoom = each room has its own meter.
function groups(p){
  const rs=liveRooms(p),fl=(p.flats||[]).filter(f=>!f.archived);
  return [...fl.map(f=>({f,rooms:rs.filter(r=>r.flat_id===f.id),shared:!!f.byRooms&&!f.roomMeters,byRoom:!!f.byRooms&&!!f.roomMeters})),
    ...rs.filter(r=>!r.flat_id).map(r=>({rooms:[r]}))].filter(g=>!g.f||g.f.byRooms||g.rooms.length);
}
const groupMeters=g=>g.shared?[g.f]:g.rooms;
const meters=p=>groups(p).flatMap(groupMeters);
const meterOf=rid=>{const r=room(rid),f=r&&r.flat_id&&flat(r.flat_id);return f&&f.byRooms&&!f.roomMeters?f.id:rid;};
const meterLabel=m=>room(m.id)?roomLabel(m.id):m.name;
const roomLabel=rid=>{const r=room(rid);if(!r)return '';const f=r.flat_id&&flat(r.flat_id);return f?(f.byRooms?f.name+' \u00B7 '+r.name:f.name):r.name;};
const activeProps=()=>S.properties.filter(p=>!p.archived);
const activeOwners=()=>S.owners.filter(o=>!o.archived);
const place=t=>prop(t.property_id).name+(prop(t.property_id).type!=='Flat'?' \u00B7 '+roomLabel(t.room_id):'');
// The counter keeps ids unique when several are made in the same millisecond (e.g. rooms of a new flat).
let seq=0;
const uid=p=>p+Date.now().toString(36)+(seq++%1296).toString(36).padStart(2,'0')+Math.floor(Math.random()*99);

function inMonth(t,k){return t.moveIn.slice(0,7)<=k&&(!t.moveOut||t.moveOut.slice(0,7)>=k);}
const currentTenants=()=>S.tenants.filter(t=>!t.moveOut);
function tenantsIn(pid,k){
  const r=peek(k);
  if(r&&r.saved[pid])return S.tenants.filter(t=>t.property_id===pid&&r.bills[t.id]);
  return S.tenants.filter(t=>t.property_id===pid&&inMonth(t,k)&&!prop(pid).archived);
}
const billedTenants=k=>activeProps().flatMap(p=>tenantsIn(p.id,k));
const occupants=(rid,k)=>S.tenants.filter(t=>t.room_id===rid&&inMonth(t,k));
function baseRent(t,k){let a=t.rents[0].amount;t.rents.forEach(r=>{if(r.from<=k)a=r.amount;});return a;}
function rentFor(t,k){
  const b=baseRent(t,k),dim=daysIn(k);let days=dim;
  if(t.moveIn.slice(0,7)===k&&t.firstMode==='days')days=dim-(+t.moveIn.slice(8))+1;
  if(t.moveOut&&t.moveOut.slice(0,7)===k&&t.lastMode==='days')days=Math.min(days,+t.moveOut.slice(8)-(t.moveIn.slice(0,7)===k?+t.moveIn.slice(8)-1:0));
  return Math.round(b*days/dim);
}

function lastReading(field,id,k,start){
  let p=prevKey(k);
  for(let i=0;i<48;i++){const r=peek(p);if(r&&r[field][id]!=null)return r[field][id];p=prevKey(p);}
  return start;
}
const meterOpen=(id,k)=>S.meterStarts[id+'|'+k]??lastReading('meter',id,k,(room(id)||flat(id)).start);
const mainOpen=(pid,k)=>lastReading('main',pid,k,prop(pid).mainStart);

function elecShares(pid,k,src){
  const p=prop(pid);src=src||peek(k);const out={},info={};
  const units=m=>{const c=src.meter[m.id];return c==null?0:Math.max(0,c-meterOpen(m.id,k));};
  const occN=rm=>occupants(rm.id,k).length;
  const gs=groups(p).map(g=>({...g,occ:g.rooms.filter(occN)}));
  gs.forEach(g=>{
    groupMeters(g).forEach(m=>info[m.id]={units:units(m),amount:0,vacant:g.shared?!g.occ.length:!occN(m)});
    g.units=groupMeters(g).reduce((s,m)=>s+units(m),0);
    if(g.f)info[g.f.id]={...(info[g.f.id]||{}),units:g.units,amount:0,vacant:!g.occ.length};
    if(g.shared)g.rooms.forEach(rm=>info[rm.id]={units:g.units,amount:0,vacant:!occN(rm)});
  });
  const spread=(list,a)=>list.forEach((t,i)=>out[t.id]=i<list.length-1?Math.round(a/list.length):a-Math.round(a/list.length)*(list.length-1));
  const share=(list,amt,w)=>{const tot=list.reduce((s,x)=>s+w(x),0);let given=0;
    return list.map((x,i)=>{const a=i<list.length-1?Math.round(tot?amt*w(x)/tot:amt/list.length):amt-given;given+=a;return {a,pct:tot?w(x)/tot*100:100/list.length};});};
  const occG=gs.filter(g=>g.occ.length);
  if(p.method==='none')return {out,info};
  if(p.method==='whole'){spread(occG.flatMap(g=>g.occ.flatMap(rm=>occupants(rm.id,k))),+src.bill[pid]||0);return {out,info};}
  const rateOf=rm=>Math.round(units(rm)*p.rate);
  const top=p.method==='split'?share(occG,+src.bill[pid]||0,g=>g.units)
    :occG.map(g=>({a:g.byRoom?g.occ.reduce((s,rm)=>s+rateOf(rm),0):Math.round(g.units*p.rate)}));
  occG.forEach((g,gi)=>{
    const {a,pct}=top[gi];
    if(g.f)Object.assign(info[g.f.id],{amount:a,pct});
    const parts=!g.f?[{a,pct}]:g.byRoom&&p.method==='rate'?g.occ.map(rm=>({a:rateOf(rm)})):share(g.occ,a,g.byRoom?units:()=>1);
    g.occ.forEach((rm,i)=>{info[rm.id].amount=parts[i].a;info[rm.id].pct=parts[i].pct;spread(occupants(rm.id,k),parts[i].a);});
  });
  return {out,info};
}
function freeze(pid,k){
  const r=rec(k),p=prop(pid),sh=elecShares(pid,k,r);
  Object.keys(r.bills).forEach(tid=>{if(tenant(tid).property_id===pid)delete r.bills[tid];});
  S.tenants.filter(t=>t.property_id===pid&&inMonth(t,k)).forEach(t=>{r.bills[t.id]={rent:rentFor(t,k),elec:sh.out[t.id]||0,units:sh.info[t.room_id]?.units||0};});
  const charged=Object.values(sh.out).reduce((s,a)=>s+a,0);
  r.elecPaid[pid]=p.method==='rate'&&!(+r.bill[pid])?charged:(+r.bill[pid]||0);
}

const expensesIn=(k,pid)=>S.expenses.filter(e=>e.date.startsWith(k)&&(!pid||e.pid===pid));
function waterFor(tid,k){
  const t=tenant(tid),ts=tenantsIn(t.property_id,k);let w=0;
  expensesIn(k,t.property_id).filter(e=>e.cat==='Water bill'&&e.charge!=='none').forEach(e=>{
    if(e.charge==='single'){if(e.single===tid)w+=e.amount;}
    else{const i=ts.findIndex(x=>x.id===tid);if(i<0)return;const each=Math.round(e.amount/ts.length);w+=i<ts.length-1?each:e.amount-each*(ts.length-1);}
  });
  return w;
}
function bill(tid,k){
  k=k||K();const r=peek(k);if(!r||!r.bills[tid])return null;
  const b=r.bills[tid],water=waterFor(tid,k);
  return {rent:b.rent,elec:b.elec,units:b.units,water,total:b.rent+b.elec+water};
}
const advMonth=a=>a.month||a.date.slice(0,7);
function tenantAcct(tid){
  const adv=tenant(tid).advances||[],out={};let credit=0;
  [...new Set(Object.keys(S.months).concat(adv.map(advMonth)))].sort().forEach(k=>{
    adv.filter(a=>advMonth(a)===k).forEach(a=>credit+=a.amount);
    const b=bill(tid,k);if(!b)return;
    const applied=Math.max(0,Math.min(credit,b.total)),p=peek(k).paid[tid];credit-=applied;
    const cash=!p?0:p.full?(p.cash??b.total-applied):(p.items||[]).reduce((s,i)=>s+b[i],0)+(+p.extra||0);
    const over=Math.max(0,applied+cash-b.total);credit+=over;
    out[k]={applied,cash,over,paid:applied+cash-over};
  });
  return {months:out,credit};
}
const acctMonth=(tid,k)=>tenantAcct(tid).months[k||K()]||{applied:0,cash:0,over:0,paid:0};
function paidAmount(tid,k){return acctMonth(tid,k).paid;}
const dueLeft=(tid,k)=>{const b=bill(tid,k);return b?b.total-paidAmount(tid,k):0;};
const advanceLeft=tid=>tenantAcct(tid).credit;
function dueDate(t,k){const [y,m]=k.split('-').map(Number);return new Date(y,m-1,t.due_day);}
function daysLate(tid,k){return Math.floor((TODAY-dueDate(tenant(tid),k||K()))/86400000);}
function status(tid,k){
  k=k||K();const b=bill(tid,k);if(!b)return 'nobill';
  const pa=paidAmount(tid,k);
  if(pa>=b.total)return 'paid';
  const late=peek(k).sent[tid]?daysLate(tid,k):0;
  if(pa>0)return late>0?'partial-over':'partial';
  return late>0?'overdue':'due';
}
function badge(tid,k){
  const s=status(tid,k);
  if(s==='paid')return {text:'Paid',kind:'paid'};
  if(s==='nobill')return {text:'No bill yet',kind:'grey'};
  if(s.startsWith('partial'))return {text:'Part paid',kind:s==='partial'?'due':'over'};
  if(s==='overdue')return {text:daysLate(tid,k)+' days late',kind:'over'};
  return {text:'Due '+tenant(tid).due_day+' '+monthName(k),kind:'due'};
}

function propMonth(pid,k){
  const p=prop(pid),r=peek(k),ts=tenantsIn(pid,k);
  const filled=liveRooms(p).filter(rm=>occupants(rm.id,k).length).length;
  const billed=ts.reduce((s,t)=>s+(bill(t.id,k)?.total||0),0),collected=ts.reduce((s,t)=>s+paidAmount(t.id,k),0);
  const elec=r&&r.saved[pid]?r.elecPaid[pid]||0:0;
  const exp=expensesIn(k,pid).filter(e=>!e.fromDeposit).reduce((s,e)=>s+e.amount,0);
  return {filled,rooms:liveRooms(p).length,billed,collected,pending:billed-collected,elec,exp,share:collected-elec-exp,saved:!!(r&&r.saved[pid])};
}

const thisMonth=()=>key(TODAY.getFullYear(),TODAY.getMonth());
const openMonth=pid=>{const k=thisMonth();return peek(k)?.saved[pid]?nextKey(k):k;};
const roomProp=rid=>S.properties.find(p=>p.rooms.some(r=>r.id===rid)||(p.flats||[]).some(f=>f.id===rid));
const ownerAt=(p,k)=>((p.ownerHist||[]).find(h=>k<=h.until)||{id:p.owner_id}).id;
function setOwner(p,oid){
  const was={id:p.owner_id,hist:JSON.stringify(p.ownerHist||[])},until=prevKey(openMonth(p.id));
  p.ownerHist=(p.ownerHist||[]).filter(h=>h.until<until).concat({id:p.owner_id,until});p.owner_id=oid;
  return()=>{p.owner_id=was.id;p.ownerHist=JSON.parse(was.hist);};
}
function autoNoBill(k){
  if(k>thisMonth())return;
  activeProps().filter(p=>p.method==='none').forEach(p=>{
    if(!S.tenants.some(t=>t.property_id===p.id&&inMonth(t,k)))return;
    const r=rec(k);if(r.saved[p.id]===true||S.tenants.some(t=>t.property_id===p.id&&(r.sent[t.id]||r.paid[t.id])))return;
    r.saved[p.id]='auto';r.savedOn[p.id]=k+'-01';freeze(p.id,k);
  });
}
function clearAutoNoBill(pid){
  Object.values(S.months).forEach(r=>{
    if(r.saved[pid]!=='auto'||S.tenants.some(t=>t.property_id===pid&&(r.sent[t.id]||r.paid[t.id])))return;
    delete r.saved[pid];delete r.savedOn[pid];delete r.elecPaid[pid];
    Object.keys(r.bills).forEach(tid=>{if(tenant(tid).property_id===pid)delete r.bills[tid];});
  });
}
function ledger(oid){
  const E=[],props=S.properties.filter(p=>p.owner_id===oid||(p.ownerHist||[]).some(h=>h.id===oid));
  Object.keys(S.months).sort().forEach(k=>{
    const r=peek(k),mn=monthName(k);
    props.forEach(p=>{
      if(ownerAt(p,k)!==oid)return;
      S.tenants.filter(t=>t.property_id===p.id).forEach(t=>{const a=acctMonth(t.id,k);if(a.cash)E.push({date:r.paid[t.id].date,text:`${first(t.name)} paid ${mn} bill${status(t.id,k)==='paid'?'':' (part)'}${a.over?' + '+fmt(a.over)+' extra':''}`,amt:a.cash});});
      if(r.saved[p.id]&&r.elecPaid[p.id])E.push({date:r.savedOn[p.id]||k+'-01',text:`Electricity bill \u00B7 ${p.name} (${mn})`,amt:-r.elecPaid[p.id]});
    });
  });
  S.expenses.filter(e=>!e.fromDeposit&&ownerAt(prop(e.pid),e.date.slice(0,7))===oid).forEach(e=>E.push({date:e.date,text:`${e.cat}${e.desc?': '+e.desc:''} \u00B7 ${prop(e.pid).name}`,amt:-e.amount}));
  S.tenants.forEach(t=>(t.advances||[]).forEach(a=>{const p=prop(t.property_id);if(ownerAt(p,a.date.slice(0,7))!==oid)return;
    if(a.kind==='deposit'){if(t.depositWith==='me')E.push({date:a.date,text:`${first(t.name)}'s dues taken from deposit`,amt:a.amount});}
    else E.push({date:a.date,text:a.amount>0?`${first(t.name)} paid in advance${a.note?' \u00B7 '+a.note:''}`:`Advance returned to ${first(t.name)}`,amt:a.amount});}));
  S.payouts.filter(x=>x.owner_id===oid).forEach(x=>E.push({date:x.date,text:`Paid to ${first(owner(oid).name)} (${x.method})${x.note?' \u00B7 '+x.note:''}`,amt:-x.amount,payout:x.id}));
  E.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  let bal=0;E.forEach(e=>{bal+=e.amt;e.bal=bal;});
  return {entries:E,balance:bal};
}
const holdText=b=>b>=0?`You hold ${fmt(b)}`:`Paid ${fmt(-b)} in advance`;

function waMessage(tid,k){
  k=k||K();const t=tenant(tid),b=bill(tid,k),o=owner(prop(t.property_id).owner_id),a=acctMonth(tid,k),pa=a.paid;
  const paidLines=(a.applied?`\n\u2705 From advance  : ${fmt(a.applied)}`:'')+(a.cash&&pa<b.total?`\n\u2705 Received        : ${fmt(a.cash)}`:'')+(pa>0&&pa<b.total?`\n\u26A0\uFE0F Balance          : ${fmt(b.total-pa)}`:pa>=b.total&&a.applied?`\n\u2705 Nothing to pay this month`:'');
  const v={name:first(t.name),month:MONTHS[+k.split('-')[1]-1],year:k.slice(0,4),rent:fmt(b.rent),electricity:fmt(b.elec),water:fmt(b.water),total:fmt(b.total),paid_lines:paidLines,upi:o.upi||'-',due_date:t.due_day+' '+monthName(k)};
  const zero={rent:!b.rent,electricity:!b.elec,water:!b.water};
  return S.settings.template.split('\n').filter(l=>!Object.keys(zero).some(f=>zero[f]&&l.includes('{'+f+'}'))).join('\n').replace(/\{(\w+)\}/g,(m,f)=>v[f]!=null?v[f]:m);
}
function remindMessage(tid,k){
  k=k||K();const t=tenant(tid),o=owner(prop(t.property_id).owner_id);
  const v={name:first(t.name),month:MONTHS[+k.split('-')[1]-1],year:k.slice(0,4),balance:fmt(dueLeft(tid,k)),upi:o.upi||'-'};
  return (S.settings.reminder||DEFAULT_REMINDER).replace(/\{(\w+)\}/g,(m,f)=>v[f]!=null?v[f]:m);
}
const remindedOn=tid=>peek(K())?.reminded?.[tid];

export {meterLabel,flat,liveRooms,groups,groupMeters,meters,meterOf,roomLabel,S,setS,setToday,CATS,DEFAULT_REMINDER,DEFAULT_TEMPLATE,FIELDS,K,METHODS,METHOD_SHORT,MON,MONTHS,REMIND_FIELDS,TODAY,TODAY_ISO,acctMonth,activeOwners,activeProps,advMonth,advanceLeft,autoNoBill,badge,baseRent,bill,billedTenants,clearAutoNoBill,cur,currentTenants,dayMon,dayMonYr,daysIn,daysLate,dueDate,dueLeft,elecShares,expensesIn,first,fmt,freeze,holdText,inGroup,inMonth,iso,key,lastReading,ledger,mainOpen,meterOpen,monthLong,monthName,nextKey,occupants,openMonth,ordinal,owner,ownerAt,paidAmount,peek,place,prevKey,prop,propMonth,rate,rec,remindMessage,remindedOn,rentFor,room,roomProp,setOwner,status,tenant,tenantAcct,tenantsIn,thisMonth,uid,waMessage,waterFor};
