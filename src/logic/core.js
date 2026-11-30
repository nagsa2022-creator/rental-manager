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
const DEFAULT_TEMPLATE='Hi {name},\n{month} {year} Bill :\n\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\uD83C\uDFE0 Rent              : {rent}\n\u26A1 Electricity    : {electricity}\n\uD83D\uDCA7 Water             : {water}\n\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\uD83D\uDCB0 Total Due       : {total}{paid_lines}{pending}\n\uD83D\uDCB3 Pay to (UPI)  : {upi}\nPlease pay by {due_date}. Thank you! \uD83D\uDE4F';
const DEFAULT_REMINDER='Hi {name},\nA gentle reminder that {balance} for {month} {year} is still pending.\nPlease pay to {upi}. Thank you! \uD83D\uDE4F';
const REMIND_FIELDS=[['{name}','First name'],['{month}','Month'],['{year}','Year'],['{balance}','Amount pending'],['{upi}','Owner UPI']];
const FIELDS=[['{name}','First name'],['{month}','Month'],['{year}','Year'],['{rent}','Rent'],['{electricity}','Electricity'],['{water}','Water'],['{total}','Total'],['{paid_lines}','Received/Balance (only if part paid)'],['{pending}','Pending from earlier months'],['{upi}','Owner UPI'],['{due_date}','Due date']];

const cur={y:TODAY.getFullYear(),m:TODAY.getMonth()};
const key=(y,m)=>y+'-'+String(m+1).padStart(2,'0');
const K=()=>key(cur.y,cur.m);
const monthName=k=>MON[+k.split('-')[1]-1];
const monthLong=k=>MONTHS[+k.split('-')[1]-1]+' '+k.slice(0,4);
function prevKey(k){let [y,m]=k.split('-').map(Number);m-=2;if(m<0){m=11;y--;}return key(y,m);}
function nextKey(k){let [y,m]=k.split('-').map(Number);if(m===12){m=0;y++;}return key(y,m);}
const daysIn=k=>{const [y,m]=k.split('-').map(Number);return new Date(y,m,0).getDate();};
// Months made from v3.4 on keep rent and electricity as separate bills (mode 'split'). Older months stay combined.
let NEW_MODE=null;const setNewMode=m=>{NEW_MODE=m;};
function rec(k){
  const r=S.months[k]||(S.months[k]=NEW_MODE?{mode:NEW_MODE}:{});
  ['meter','main','bill','saved','savedOn','sent','paid','bills','elecPaid','paidE','sentE','skip','elecBy'].forEach(f=>r[f]=r[f]||{});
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
// Multiple-unit properties keep every floor, flat and room in p.rooms as a tree (parent = id of the node above).
// Older data has no kind/parent/meter: each room is then a sub-metered unit directly under the property.
const COMMON='~c';
const kindOf=n=>n.kind||'flat';
const parentOf=n=>n.parent||null;
const meterType=n=>n.meter||'sub';
const nodeAt=(p,id)=>p.rooms.find(r=>r.id===id);
const dead=(p,n)=>!!n&&(n.archived||dead(p,parentOf(n)&&nodeAt(p,parentOf(n))));
const kids=(p,id)=>p.rooms.filter(r=>parentOf(r)===id&&!r.archived);
const isLeaf=(p,n)=>n!==p&&kindOf(n)!=='floor'&&!kids(p,n.id).length;
const liveRooms=p=>p.rooms.filter(r=>!dead(p,r)&&isLeaf(p,r));
const below=(p,id)=>kids(p,id).flatMap(c=>[c,...below(p,c.id)]);
const pathOf=(p,n)=>n?[...pathOf(p,parentOf(n)&&nodeAt(p,parentOf(n))),n]:[];
const roomLabel=rid=>{const p=roomProp(rid);return p?pathOf(p,nodeAt(p,rid)).map(n=>n.name).join(' \u00B7 '):'';};
const commonOf=id=>id+COMMON;
const propOfMeter=id=>{const b=id.endsWith(COMMON)?id.slice(0,-COMMON.length):id;return prop(b)||roomProp(b);};
const meterLabel=id=>{
  if(id.endsWith(COMMON)){const b=id.slice(0,-COMMON.length);return (prop(b)?'Property':roomLabel(b))+' common area';}
  return prop(id)?prop(id).name:roomLabel(id);
};
// The bill roots: the property's main meter (only when something hangs off it), plus any floor/flat/room with its own main meter.
const roots=p=>[...(rootKids(p,p).length?[p]:[]),...p.rooms.filter(n=>!dead(p,n)&&meterType(n)==='main'&&n.kind)];
const rootKids=(p,r)=>kids(p,r===p?null:r.id).filter(c=>!(c.kind&&meterType(c)==='main'));
const methodOf=n=>n.method||'split';
// Places without their own main meter follow the bill they are part of.
const methodAt=(p,n)=>n===p||(n.kind&&meterType(n)==='main')?methodOf(n):methodAt(p,parentOf(n)?nodeAt(p,parentOf(n)):p);
const rateOf=(p,n)=>+(n.rate||p.rate)||0;
const billable=p=>roots(p).some(r=>methodOf(r)!=='none');
// Readings a month needs, in screen order. Stops below a level billed as 'whole' or 'none'.
function readingPlan(p,k){
  const occAt=n=>tenantsUnder(p,n,k).length>0;
  return roots(p).map(r=>{
    const list=[],walk=(n,depth)=>{
      const m=methodAt(p,n);if(m==='none'||m==='whole')return;
      if(n.common)list.push({id:commonOf(n.id),depth,common:true,occ:occAt(n)});
      rootKids(p,n).forEach(c=>{
        if(meterType(c)==='sub')list.push({id:c.id,depth,occ:occAt(c)});
        if(!isLeaf(p,c))walk(c,depth+1);
      });
    };
    walk(r,0);
    const root=r===p?p.id:r.id,needMain=methodOf(r)!=='none'&&methodOf(r)!=='whole'&&(r!==p&&isLeaf(p,r)?methodOf(r)==='rate'&&occAt(r):rootKids(p,r).some(c=>occAt(c)&&measured(p,c)===null));
    return {id:root,node:r,method:methodOf(r),meters:list,needMain};
  });
}
// Whether a place's units can be worked out from meters (its own, or all the meters inside it).
function measured(p,n,units){
  units=units||(()=>0);
  if(meterType(n)==='sub')return units(n.id);
  if(isLeaf(p,n)||!['split','rate'].includes(methodAt(p,n)))return null;
  let sum=n.common?units(commonOf(n.id)):0;
  for(const c of rootKids(p,n)){const u=measured(p,c,units);if(u===null)return null;sum+=u;}
  return sum;
}
const tenantsUnder=(p,n,k)=>isLeaf(p,n)?occupants(n.id,k):rootKids(p,n).flatMap(c=>tenantsUnder(p,c,k));
const meterOf=rid=>{const p=roomProp(rid);let n=p&&nodeAt(p,rid);while(n){if(meterType(n)==='sub')return n.id;if(meterType(n)==='main')return null;n=parentOf(n)&&nodeAt(p,parentOf(n));}return null;};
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
  if(r&&r.saved[pid]&&r.mode!=='split')return S.tenants.filter(t=>t.property_id===pid&&r.bills[t.id]);
  return S.tenants.filter(t=>t.property_id===pid&&inMonth(t,k)&&!prop(pid).archived);
}
const billedTenants=k=>activeProps().flatMap(p=>tenantsIn(p.id,k));
// A room change keeps the old room for earlier months (roomHist, oldest first).
const roomAt=(t,k)=>((t.roomHist||[]).find(h=>k<=h.until)||{id:t.room_id}).id;
const occupants=(rid,k)=>S.tenants.filter(t=>roomAt(t,k)===rid&&inMonth(t,k));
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
const startOf=id=>{
  if(id.endsWith(COMMON)){const b=id.slice(0,-COMMON.length);return +(prop(b)||room(b)).commonStart||0;}
  return +room(id).start||0;
};
const meterOpen=(id,k)=>S.meterStarts[id+'|'+k]??lastReading('meter',id,k,startOf(id));
const mainOpen=(id,k)=>lastReading('main',id,k,prop(id)?prop(id).mainStart:+room(id).mainStart||0);

// Splits each bill down the tree. At every level: common area is shared equally by the occupied places
// directly below; the rest goes by units (places without a sub-meter share the leftover units equally).
function elecShares(pid,k,src){
  const p=prop(pid);src=src||peek(k);const out={},info={};let paid=0;
  const units=id=>{const c=src.meter[id];return c==null?0:Math.max(0,c-meterOpen(id,k));};
  const spread=(list,a)=>list.forEach((t,i)=>out[t.id]=i<list.length-1?Math.round(a/list.length):a-Math.round(a/list.length)*(list.length-1));
  const share=(list,amt,w)=>{const tot=list.reduce((s,x)=>s+w(x),0);let given=0;
    return list.map((x,i)=>{const a=i<list.length-1?Math.round(tot?amt*w(x)/tot:amt/list.length):amt-given;given+=a;return {a,pct:tot?w(x)/tot*100:100/list.length};});};
  const occ=n=>tenantsUnder(p,n,k);
  function alloc(n,amount,U){
    const method=methodAt(p,n),rate=rateOf(p,n);
    if(isLeaf(p,n)){spread(occupants(n.id,k),amount);return;}
    if(method==='none')return;
    if(method==='whole'){spread(occ(n),amount);return;}
    const all=rootKids(p,n),live=all.filter(c=>occ(c).length);
    const ms=new Map(all.map(c=>[c,measured(p,c,units)]));
    all.forEach(c=>{if(!live.includes(c))info[c.id]={units:ms.get(c)??0,amount:0,vacant:true};});
    if(!live.length)return;
    const cid=commonOf(n===p?p.id:n.id),com=n.common?units(cid):0;
    const subAll=all.reduce((s,c)=>s+(ms.get(c)??0),0),noSub=live.filter(c=>ms.get(c)===null);
    const left=noSub.length?Math.max(0,(U||0)-com-subAll)/noSub.length:0;
    const w=c=>ms.get(c)??left;
    let comCost,base;
    if(method==='rate'){comCost=Math.round(com*rate);base=live.map(c=>({a:Math.round(w(c)*rate)}));}
    else{const den=com+live.reduce((s,c)=>s+w(c),0);comCost=den?Math.round(amount*com/den):0;base=share(live,amount-comCost,w);}
    const comParts=share(live,comCost,()=>1);
    if(n.common)info[cid]={units:com,amount:comCost};
    live.forEach((c,i)=>{
      const a=base[i].a+comParts[i].a,pct=comCost?(amount?a/amount*100:0):base[i].pct;
      info[c.id]={units:w(c),amount:a,pct,common:comParts[i].a,vacant:false};
      alloc(c,a,w(c));
    });
  }
  readingPlan(p,k).forEach(rp=>{
    const r=rp.node,bill=+src.bill[rp.id]||0,U=src.main[rp.id]!=null?Math.max(0,src.main[rp.id]-mainOpen(rp.id,k)):null;
    const before=Object.values(out).reduce((s,a)=>s+a,0);
    if(r!==p&&isLeaf(p,r)){const a=rp.method==='rate'?Math.round((U||0)*rateOf(p,r)):rp.method==='none'?0:bill;spread(occupants(r.id,k),a);info[r.id]={units:U||0,amount:a};}
    else alloc(r,bill,U);
    const charged=Object.values(out).reduce((s,a)=>s+a,0)-before;
    paid+=rp.method==='rate'&&!bill?charged:bill;
  });
  return {out,info,paid};
}
function freeze(pid,k){
  const r=rec(k),p=prop(pid),sh=elecShares(pid,k,r);
  Object.keys(r.bills).forEach(tid=>{if(tenant(tid).property_id===pid)delete r.bills[tid];});
  S.tenants.filter(t=>t.property_id===pid&&inMonth(t,k)).forEach(t=>{r.bills[t.id]={rent:rentFor(t,k),elec:sh.out[t.id]||0,units:sh.info[roomAt(t,k)]?.units||0};});
  r.elecPaid[pid]=sh.paid;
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
// Split months: the rent bill (rent + water) exists from the 1st; electricity is added when readings are saved.
function bill(tid,k){
  k=k||K();const r=peek(k);if(!r)return null;
  if(r.mode==='split'){
    const t=tenant(tid);if(!t||k>thisMonth()||!inMonth(t,k)||!prop(t.property_id))return null;
    const ready=!!r.saved[t.property_id],b=ready&&r.bills[tid],rent=rentFor(t,k),water=waterFor(tid,k),elec=b?b.elec:0;
    return {rent,elec,units:b?b.units:0,water,total:rent+water+elec,split:true,ready};
  }
  if(!r.bills[tid])return null;
  const b=r.bills[tid],water=waterFor(tid,k);
  return {rent:b.rent,elec:b.elec,units:b.units,water,total:b.rent+b.elec+water};
}
const advMonth=a=>a.month||a.date.slice(0,7);
function tenantAcct(tid){
  const adv=tenant(tid).advances||[],out={};let credit=0;
  [...new Set(Object.keys(S.months).concat(adv.map(advMonth)))].sort().forEach(k=>{
    adv.filter(a=>advMonth(a)===k).forEach(a=>credit+=a.amount);
    const b=bill(tid,k);if(!b)return;
    if(b.split){
      const r=peek(k),pt={};let ap=0,ca=0,ov=0;
      [['rent',b.rent+b.water,r.paid[tid]],['elec',b.elec,r.paidE[tid]]].forEach(([n,due,p])=>{
        const a=Math.max(0,Math.min(credit,due));credit-=a;const c=p?+p.cash||0:0,o=Math.max(0,a+c-due);credit+=o;
        ap+=a;ca+=c;ov+=o;pt[n]={due,applied:a,cash:c,paid:a+c-o,left:due-(a+c-o)};});
      out[k]={applied:ap,cash:ca,over:ov,paid:ap+ca-ov,parts:pt};return;
    }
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
const elecDue=(pid,k)=>{const s=peek(k)?.savedOn[pid];if(!s)return null;const d=new Date(s+'T00:00');d.setDate(d.getDate()+7);return d;};
const lateBy=d=>Math.floor((TODAY-d)/86400000);
function daysLate(tid,k){
  k=k||K();const t=tenant(tid),b=bill(tid,k);
  if(!(b&&b.split))return lateBy(dueDate(t,k));
  const r=peek(k),P=acctMonth(tid,k).parts,d=[];
  if(P.rent.left>0&&r.sent[tid])d.push(lateBy(dueDate(t,k)));
  if(P.elec.left>0&&r.sentE[tid])d.push(lateBy(elecDue(t.property_id,k)));
  return d.length?Math.max(...d):0;
}
function status(tid,k){
  k=k||K();const b=bill(tid,k);if(!b)return 'nobill';
  const pa=paidAmount(tid,k);
  if(pa>=b.total)return 'paid';
  const late=b.split||peek(k).sent[tid]?daysLate(tid,k):0;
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
  const toOwner=t=>r&&r.paid[t.id]&&r.paid[t.id].to==='owner'?r.paid[t.id].cash:0;
  const billed=ts.reduce((s,t)=>s+(bill(t.id,k)?.total||0),0),collected=ts.reduce((s,t)=>s+paidAmount(t.id,k),0),direct=ts.reduce((s,t)=>s+toOwner(t),0);
  const elec=r&&r.saved[pid]&&r.elecBy[pid]!=='owner'?r.elecPaid[pid]||0:0;
  const exp=expensesIn(k,pid).filter(e=>!e.fromDeposit).reduce((s,e)=>s+e.amount,0);
  return {filled,rooms:liveRooms(p).length,billed,collected,pending:billed-collected,elec,exp,share:collected-direct-elec-exp,saved:!!(r&&r.saved[pid])};
}

const thisMonth=()=>key(TODAY.getFullYear(),TODAY.getMonth());
const openMonth=pid=>{const k=thisMonth(),r=peek(k);return r&&(r.saved[pid]||r.skip[pid])?nextKey(k):k;};
const roomProp=rid=>S.properties.find(p=>p.rooms.some(r=>r.id===rid));
const ownerAt=(p,k)=>((p.ownerHist||[]).find(h=>k<=h.until)||{id:p.owner_id}).id;
function setOwner(p,oid){
  const was={id:p.owner_id,hist:JSON.stringify(p.ownerHist||[])},until=prevKey(openMonth(p.id));
  p.ownerHist=(p.ownerHist||[]).filter(h=>h.until<until).concat({id:p.owner_id,until});p.owner_id=oid;
  return()=>{p.owner_id=was.id;p.ownerHist=JSON.parse(was.hist);};
}
function autoNoBill(k){
  if(k>thisMonth())return;
  activeProps().filter(p=>!billable(p)).forEach(p=>{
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
      S.tenants.filter(t=>t.property_id===p.id).forEach(t=>{const a=acctMonth(t.id,k);
        if(a.parts){const pr=r.paid[t.id],pe=r.paidE[t.id];
          if(pr&&pr.cash)E.push(pr.to==='owner'?{date:pr.date,text:`${first(t.name)} paid ${mn} rent to ${first(owner(oid).name)} directly`,amt:0}:{date:pr.date,text:`${first(t.name)} paid ${mn} rent`,amt:pr.cash});
          if(pe&&pe.cash)E.push({date:pe.date,text:`${first(t.name)} paid ${mn} electricity`,amt:pe.cash});return;}
        if(a.cash)E.push({date:r.paid[t.id].date,text:`${first(t.name)} paid ${mn} bill${status(t.id,k)==='paid'?'':' (part)'}${a.over?' + '+fmt(a.over)+' extra':''}`,amt:a.cash});});
      if(r.saved[p.id]&&r.elecPaid[p.id]&&r.elecBy[p.id]!=='owner')E.push({date:r.savedOn[p.id]||k+'-01',text:`Electricity bill \u00B7 ${p.name} (${mn})`,amt:-r.elecPaid[p.id]});
    });
  });
  S.expenses.filter(e=>!e.fromDeposit&&ownerAt(prop(e.pid),e.date.slice(0,7))===oid).forEach(e=>E.push({date:e.date,text:`${e.cat}${e.desc?': '+e.desc:''} \u00B7 ${prop(e.pid).name}`,amt:-e.amount}));
  S.tenants.forEach(t=>(t.advances||[]).forEach(a=>{const p=prop(t.property_id);if(ownerAt(p,a.date.slice(0,7))!==oid)return;
    if(a.kind==='deposit'){if(t.depositWith==='me')E.push({date:a.date,text:`${first(t.name)}'s dues taken from deposit`,amt:a.amount});}
    else if(a.to!=='owner')E.push({date:a.date,text:a.amount>0?`${first(t.name)} paid in advance${a.note?' \u00B7 '+a.note:''}`:`Advance returned to ${first(t.name)}`,amt:a.amount});}));
  S.payouts.filter(x=>x.owner_id===oid).forEach(x=>E.push({date:x.date,text:`Paid to ${first(owner(oid).name)} (${x.method})${x.note?' \u00B7 '+x.note:''}`,amt:-x.amount,payout:x.id}));
  E.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  let bal=0;E.forEach(e=>{bal+=e.amt;e.bal=bal;});
  return {entries:E,balance:bal};
}
// Turns months saved before v3.4 into separate rent and electricity bills. Cash already received goes to rent first.
function toSplit(s){
  const was=S;S=s;
  try{
    const old=Object.keys(s.months).filter(k=>!s.months[k].mode),pay={};
    old.forEach(k=>Object.keys(s.months[k].paid||{}).forEach(tid=>{const b=bill(tid,k);if(b)pay[k+'|'+tid]={cash:acctMonth(tid,k).cash,rent:b.rent+b.water,elec:b.elec};}));
    old.forEach(k=>{const r=rec(k),paid=r.paid;r.mode='split';r.paid={};
      Object.keys(paid).forEach(tid=>{const x=pay[k+'|'+tid];if(!x)return;const rc=Math.min(x.cash,x.rent),ec=x.cash-rc,date=paid[tid].date;
        if(rc>0)r.paid[tid]={cash:rc,date};if(ec>0)r.paidE[tid]={cash:ec,date};});
      Object.keys(r.sent).forEach(tid=>{if(r.bills[tid]&&r.bills[tid].elec)r.sentE[tid]=true;});});
  }finally{S=was;}
  return s;
}
const holdText=b=>b>=0?`You hold ${fmt(b)}`:`Paid ${fmt(-b)} in advance`;

// Who the tenant pays. Electricity always comes to the manager; rent can go straight to the owner.
const ownerOf=(t,k)=>owner(k?ownerAt(prop(t.property_id),k):prop(t.property_id).owner_id);
const ownerUpi=(t,k)=>ownerOf(t,k)?.upi||'';
const myUpi=()=>(S.settings.me&&S.settings.me.upi)||'';
const rentPayee=(t,k)=>t.rentTo==='owner'?{upi:ownerUpi(t,k),name:ownerOf(t,k)?.name}:{upi:myUpi()||ownerUpi(t,k),name:(S.settings.me&&S.settings.me.name)||'Manager'};
const elecPayee=(t,k)=>({upi:myUpi()||ownerUpi(t,k),name:(S.settings.me&&S.settings.me.name)||'Manager'});
const pendingBefore=(tid,k)=>{const ms=Object.keys(S.months).filter(m=>m<k&&dueLeft(tid,m)>0).sort();return {amt:ms.reduce((s,m)=>s+dueLeft(tid,m),0),months:ms.map(monthName).join(', ')};};
// Months whose readings were skipped are covered by the next saved reading.
// Skipped months not yet covered by a later saved reading.
const unbilledSkips=pid=>{const ks=Object.keys(S.months).sort(),last=ks.filter(m=>S.months[m].saved?.[pid]).pop()||'';return ks.filter(m=>m>last&&S.months[m].skip?.[pid]);};
const elecMonths=(pid,k)=>{const out=[k];let m=prevKey(k);while(peek(m)?.skip[pid]){out.unshift(m);m=prevKey(m);}return out;};
function partOf(tid,k,part){
  const b=bill(tid,k),a=acctMonth(tid,k);
  if(!b.split||!part)return {due:b.total,paid:a.paid,applied:a.applied,cash:a.cash};
  return a.parts[part];
}
function waMessage(tid,k,part){
  k=k||K();const t=tenant(tid),b=bill(tid,k);part=b.split?part:null;
  const x=partOf(tid,k,part),pa=x.paid,tot=x.due;
  const rent=part==='elec'?0:b.rent,water=part==='elec'?0:b.water,elec=part==='rent'?0:b.elec;
  const paidLines=(x.applied?`\n\u2705 From advance  : ${fmt(x.applied)}`:'')+(x.cash&&pa<tot?`\n\u2705 Received        : ${fmt(x.cash)}`:'')+(pa>0&&pa<tot?`\n\u26A0\uFE0F Balance          : ${fmt(tot-pa)}`:pa>=tot&&x.applied?`\n\u2705 Nothing to pay this month`:'');
  const pe=part==='elec'?{amt:0}:pendingBefore(tid,k),pending=pe.amt?`\n\u23F3 Pending earlier : ${fmt(pe.amt)} (${pe.months})\n\uD83D\uDCB0 Total to pay now: ${fmt(tot-pa+pe.amt)}`:'';
  const ru=rentPayee(t,k).upi||'-',eu=elecPayee(t,k).upi||'-';
  const upi=part==='elec'?eu:part==='rent'||!elec||ru===eu?ru:`${ru} (rent), ${eu} (electricity)`;
  const em=elecMonths(t.property_id,k),ed=elecDue(t.property_id,k);
  const v={name:first(t.name),month:MONTHS[+k.split('-')[1]-1],year:k.slice(0,4),rent:fmt(rent),electricity:fmt(elec)+(em.length>1?` (${em.map(monthName).join(' and ')})`:''),water:fmt(water),total:fmt(tot),paid_lines:paidLines,pending,upi,
    due_date:part==='elec'&&ed?dayMon(iso(ed)):t.due_day+' '+monthName(k)};
  const zero={rent:!rent,electricity:!elec,water:!water};
  return S.settings.template.split('\n').filter(l=>!Object.keys(zero).some(f=>zero[f]&&l.includes('{'+f+'}'))).join('\n').replace(/\{(\w+)\}/g,(m,f)=>v[f]!=null?v[f]:m);
}
function remindMessage(tid,k){
  k=k||K();const t=tenant(tid),P=acctMonth(tid,k).parts,ru=rentPayee(t,k).upi||'-',eu=elecPayee(t,k).upi||'-';
  const upi=!P||!(P.elec.left>0)?ru:!(P.rent.left>0)?eu:ru===eu?ru:`${ru} (rent), ${eu} (electricity)`;
  const v={name:first(t.name),month:MONTHS[+k.split('-')[1]-1],year:k.slice(0,4),balance:fmt(dueLeft(tid,k)),upi};
  return (S.settings.reminder||DEFAULT_REMINDER).replace(/\{(\w+)\}/g,(m,f)=>v[f]!=null?v[f]:m);
}
const agreeDays=t=>t.agreement?Math.round((new Date(t.agreement.end+'T00:00')-new Date(TODAY_ISO+'T00:00'))/86400000):null;
const agreeSoon=t=>{const d=agreeDays(t);return d!=null&&d>=0&&d<=30&&!(t.moveOut&&t.moveOut<=t.agreement.end);};
// "today", "in 12 days", "5 days ago": counted in whole days from today.
const fromNow=s=>{const d=Math.round((new Date(s+'T00:00')-new Date(TODAY_ISO+'T00:00'))/86400000);
  return d===0?'today':d===1?'tomorrow':d===-1?'yesterday':d>0?`in ${d} days`:`${-d} days ago`;};
const remindedOn=tid=>peek(K())?.reminded?.[tid];

export {roomAt,unbilledSkips,toSplit,setNewMode,elecDue,rentPayee,elecPayee,pendingBefore,elecMonths,partOf,fromNow,pathOf,methodAt,agreeDays,agreeSoon,COMMON,propOfMeter,kindOf,parentOf,meterType,nodeAt,dead,kids,isLeaf,below,roots,rootKids,methodOf,billable,readingPlan,measured,tenantsUnder,commonOf,meterLabel,liveRooms,meterOf,roomLabel,S,setS,setToday,CATS,DEFAULT_REMINDER,DEFAULT_TEMPLATE,FIELDS,K,METHODS,METHOD_SHORT,MON,MONTHS,REMIND_FIELDS,TODAY,TODAY_ISO,acctMonth,activeOwners,activeProps,advMonth,advanceLeft,autoNoBill,badge,baseRent,bill,billedTenants,clearAutoNoBill,cur,currentTenants,dayMon,dayMonYr,daysIn,daysLate,dueDate,dueLeft,elecShares,expensesIn,first,fmt,freeze,holdText,inGroup,inMonth,iso,key,lastReading,ledger,mainOpen,meterOpen,monthLong,monthName,nextKey,occupants,openMonth,ordinal,owner,ownerAt,paidAmount,peek,place,prevKey,prop,propMonth,rate,rec,remindMessage,remindedOn,rentFor,room,roomProp,setOwner,status,tenant,tenantAcct,tenantsIn,thisMonth,uid,waMessage,waterFor};
