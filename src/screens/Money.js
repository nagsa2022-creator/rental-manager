import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Row, Btn, Link, Badge, Tag, Section, Line, Note, Empty, Preview, Field, Check, MonthBar, Table, Page, H3, SheetBtns, Gap } from '../ui/kit';
import { openWhatsApp } from '../platform';
import { remind } from './Home';

const num=v=>v===''||!Number.isFinite(+v)?undefined:+v;
const AdvTag=({t})=>t.rentAdvance?<Tag c="blue">Rent in advance</Tag>:null;

// m = the meter; rooms = the rooms it covers; of = flat name when this is a room meter inside a flat.
function Calc({p,m,rooms,of,k,draft,sh}){
  const v=draft.meter[m.id],i=sh.info[m.id],occ=rooms.flatMap(rm=>C.occupants(rm.id,k)),bad=v!=null&&v<C.meterOpen(m.id,k);
  const share=of&&p.method==='split'?' of '+of+' share':' of bill';
  let line;
  if(bad)line=<T c="red" style={{fontSize:13}}>Must be more than last reading ({C.meterOpen(m.id,k)})</T>;
  else if(v==null)line=<T v="small">{occ.length?'Type the new reading':'Not charged while vacant'}</T>;
  else if(i.vacant)line=<T v="small">{i.units} units {'\u00B7'} vacant, not charged</T>;
  else if(p.method==='split')line=<T c="muted">{i.units} units {'\u00B7'} {(i.pct??100).toFixed(1)}%{share} = <T c="orange" style={{fontWeight:'700'}}>{C.fmt(i.amount)}</T></T>;
  else line=<T c="muted">{i.units} units {'\u00D7'} {C.rate(p.rate)} = <T c="orange" style={{fontWeight:'700'}}>{C.fmt(i.amount)}</T></T>;
  const occRooms=rooms.filter(rm=>C.occupants(rm.id,k).length);
  const each=rooms.length>1&&occRooms.length?`${occRooms.map(rm=>rm.name+' '+C.fmt(sh.info[rm.id].amount)).join(' \u00B7 ')}${occRooms.length<rooms.length?' (empty rooms not charged)':''}`
    :occ.length>1?`${C.fmt(i.amount/occ.length)} each for ${occ.length} tenants`:null;
  return <View style={{marginTop:6}}>{line}{v!=null&&!bad&&!i.vacant&&each?<T v="small">{each}</T>:null}</View>;
}
function MeterRow({p,m,label,rooms,of,k,d,set,sh}){
  const occ=rooms.flatMap(rm=>C.occupants(rm.id,k)),bad=d.meter[m.id]!=null&&d.meter[m.id]<C.meterOpen(m.id,k);
  return <View style={{paddingVertical:12,borderTopWidth:1,borderTopColor:COL.border,opacity:occ.length?1:0.6}}>
    <Row><T style={{fontWeight:'600',flex:1}}>{label} {'\u00B7'} {occ.map(t=>t.name).join(', ')||'Vacant'}</T><T v="small">Last: {C.meterOpen(m.id,k)}</T></Row>
    <Field style={{marginTop:8,marginBottom:0}} keyboard="num" placeholder={occ.length?'New reading':'Reading (optional)'} value={d.meter[m.id]??''} onChangeText={v=>set('meter',m.id,v)} err={bad}/>
    <Calc p={p} m={m} rooms={rooms} of={of} k={k} draft={d} sh={sh}/></View>;
}
function SubMeters({p,k,d,set,sh}){
  return C.groups(p).map(g=>{
    const row=(m,label,rooms,of)=><MeterRow key={m.id} p={p} m={m} label={label} rooms={rooms} of={of} k={k} d={d} set={set} sh={sh}/>;
    if(!g.byRoom)return row(g.shared?g.f:g.rooms[0],g.shared?`${g.f.name} (${g.rooms.map(r=>r.name).join(', ')})`:(g.f||g.rooms[0]).name,g.rooms);
    const fi=sh.info[g.f.id];
    return <View key={g.f.id} style={{borderTopWidth:1,borderTopColor:COL.border,paddingTop:12}}>
      <Row><T style={{fontWeight:'700'}}>{g.f.name}</T>{fi&&fi.amount?<T c="muted">{fi.units} units {'\u00B7'} <T c="orange" style={{fontWeight:'700'}}>{C.fmt(fi.amount)}</T></T>:null}</Row>
      <View style={{paddingLeft:12}}>{g.rooms.map(rm=>row(rm,rm.name,[rm],g.f.name))}</View></View>;
  });
}
function PropSummary({p,k,draft,sh}){
  const mainU=draft.main[p.id]!=null?draft.main[p.id]-C.mainOpen(p.id,k):null;
  const subU=p.method==='whole'?null:C.meters(p).reduce((s,m)=>s+(sh.info[m.id].units||0),0);
  const charged=Object.values(sh.out).reduce((s,a)=>s+a,0);
  return <View style={{marginTop:6}}>
    {mainU!=null&&mainU>=0?<Line l="Main meter" r={mainU+' units'} lc="green" rc="green"/>:null}
    {subU!=null&&mainU!=null&&mainU>=0?<Line l={'Common areas (main \u2212 sub-meters)'} r={(mainU-subU)+' units'} lc="green" rc="green"/>:null}
    {p.method==='whole'&&+draft.bill[p.id]?Object.entries(sh.out).map(([tid,a])=><Line key={tid} l={C.tenant(tid).name} r={C.fmt(a)} rc="orange"/>):null}
    {charged?<Line l={<T style={{fontWeight:'700'}}>Charged to tenants</T>} r={<T style={{fontWeight:'700'}}>{C.fmt(charged)}{p.method!=='rate'&&charged===+draft.bill[p.id]?<T c="green"> {'\u2713'} matches bill</T>:null}</T>}/>:null}
  </View>;
}

export const Utility=p=><UtilityMonth key={C.K()} {...p}/>;
function UtilityMonth({scrollRef,bottomInset}){
  const ctx=useApp(),k=C.K(),r=C.rec(k);
  const [d,setDraft]=useState(()=>({k,meter:{...r.meter},main:{...r.main},bill:{...r.bill}}));
  const set=(f,id,v)=>setDraft(x=>({...x,[f]:{...x[f],[id]:num(v)}}));
  const save=yes=>{
    const sp=A.sentProps(k);
    if(sp.length&&!yes)return ctx.ask('Bills already sent',`Bills for ${sp.map(p=>p.name).join(', ')} were already sent. Saving will change them, and you will need to send the updated bills again.`,'Save anyway',()=>save(true),'primary');
    ctx.run(A.saveReadings(k,d));
  };
  const props=C.activeProps();
  const [start]=useState(()=>JSON.stringify(d));const changed=JSON.stringify(d)!==start;
  const need=props.filter(p=>p.method!=='none'&&p.method!=='whole').flatMap(p=>C.groups(p).flatMap(g=>C.groupMeters(g).filter(m=>(g.shared?g.rooms:[m]).some(rm=>C.occupants(rm.id,k).length))));
  const filled=need.filter(m=>d.meter[m.id]!=null).length;
  const label='Save readings'+(need.length?` \u00B7 ${filled} of ${need.length} filled`:'');
  return <Page scrollRef={scrollRef} bottomInset={bottomInset} bottom={props.some(p=>p.method!=='none')?<Btn title={label} disabled={!changed&&props.every(p=>p.method==='none'||r.saved[p.id])} onPress={()=>save()}/>:null}>
    <MonthBar/>
    <T c="muted" style={{marginHorizontal:4,marginBottom:12}}>Last month's reading is shown above each box. Just type the new numbers. Water bills go in <T c="blue" onPress={()=>ctx.go('expenses')}>Other expenses</T>.</T>
    {!props.length?<Empty>No properties yet. Add one under Properties.</Empty>:null}
    {props.map(p=>{
      const head=<Row><View style={{flex:1}}><T v="name">{p.name}</T><T v="small">{C.METHODS[p.method]}{p.method==='rate'?' ('+C.rate(p.rate)+')':''} {'\u00B7'} <T c="blue" style={{fontSize:12}} onPress={()=>ctx.go('property',p.id)}>Change</T></T></View>
        <Badge b={p.method==='none'?{text:'No bill',kind:'grey'}:r.saved[p.id]?{text:'Saved',kind:'paid'}:{text:'Not saved',kind:'due'}}/></Row>;
      if(p.method==='none')return <Card key={p.id}>{head}<T c="muted" style={{marginTop:8}}>Nothing to enter. Rent bills are made automatically.</T></Card>;
      const sh=C.elecShares(p.id,k,d),ts=C.tenantsIn(p.id,k);
      return <Card key={p.id}>{head}
        {r.saved[p.id]&&ts.some(t=>r.sent[t.id])?<View style={{marginTop:10}}><Note>Bills already sent. If you change these readings, send the updated bills again.</Note></View>:null}
        <T style={{fontWeight:'700',fontSize:13,color:COL.sec,marginTop:14,marginBottom:8}}>Main meter (electricity company)</T>
        <Row gap={10} align="flex-start">
          <Field style={{flex:1}} label={'New reading \u00B7 Last: '+C.mainOpen(p.id,k)} keyboard="num" placeholder="Reading" value={d.main[p.id]??''} onChangeText={v=>set('main',p.id,v)} err={d.main[p.id]!=null&&d.main[p.id]<C.mainOpen(p.id,k)}/>
          <Field style={{flex:1}} label={p.method==='rate'?'Bill amount (optional)':'Bill amount'} keyboard="num" placeholder={'\u20B9'} value={d.bill[p.id]??''} onChangeText={v=>set('bill',p.id,v)}/></Row>
        {p.method!=='whole'?<View><T style={{fontWeight:'700',fontSize:13,color:COL.sec,marginBottom:4}}>Sub-meters</T>
          <SubMeters p={p} k={k} d={d} set={set} sh={sh}/></View>
          :<T c="muted">{ts.map(t=>t.name).join(', ')||'No tenant'} {ts.length>1?'share':'pays'} the whole bill.</T>}
        <PropSummary p={p} k={k} draft={d} sh={sh}/></Card>;
    })}
    {props.some(p=>p.method!=='none')?<Section>Electricity history</Section>:null}
    {props.filter(p=>p.method!=='none').map(p=>{
      const rows=Object.keys(C.S.months).sort().reverse().filter(m=>C.peek(m).saved[p.id]).map(m=>{const x=C.peek(m),mu=x.main[p.id]!=null?x.main[p.id]-C.mainOpen(p.id,m):'-';
        const ch=C.tenantsIn(p.id,m).reduce((s,t)=>s+(x.bills[t.id]?.elec||0),0);return [C.monthName(m)+' '+m.slice(0,4),mu,C.fmt(x.elecPaid[p.id]||0),C.fmt(ch)];});
      return <View key={p.id}><T style={{fontWeight:'600',margin:4}}>{p.name}</T>
        <Table head={['Month','Main units','Bill','Charged']} rows={rows} widths={[100,90,90,90]}/>
        {C.meters(p).map(rm=>{const ms=Object.keys(C.S.months).sort().reverse().filter(m=>C.peek(m).meter[rm.id]!=null).slice(0,6);
          return <T key={rm.id} v="small" style={{marginHorizontal:4,marginTop:-6,marginBottom:10}}><T v="small" style={{fontWeight:'700'}}>{C.meterLabel(rm)}:</T> {ms.map(m=>`${C.monthName(m)} ${C.peek(m).meter[rm.id]-C.meterOpen(rm.id,m)}u`).join(' \u00B7 ')||'no readings'}</T>;})}</View>;
    })}
  </Page>;
}

export function Bills({scrollRef,bottomInset}){
  const ctx=useApp(),k=C.K(),r=C.rec(k);
  const [open,setOpen]=useState({});
  const ready=C.billedTenants(k).filter(t=>C.bill(t.id,k));
  const missing=C.activeProps().filter(p=>!r.saved[p.id]);
  const send=tid=>{openWhatsApp(C.tenant(tid).phone,C.waMessage(tid,k));ctx.run(A.markSent(tid,k),{close:false});};
  const unsent=ready.filter(t=>!r.sent[t.id]);
  return <Page scrollRef={scrollRef} bottomInset={bottomInset} bottom={unsent.length>1?<Btn kind="wa" title={`Send all ${unsent.length} bills`} onPress={()=>ctx.sheet(<SendAll k={k}/>)}/>:null}>
    <MonthBar/>
    {missing.length?<Note>Enter readings for {missing.map(p=>p.name).join(', ')} first. Those bills can't be made yet.</Note>:null}
    {!ready.length?<Empty><T c="muted">No bills yet.</T><Gap h={16}/><Btn title="Enter readings" onPress={()=>{ctx.back();ctx.go('utility');}}/></Empty>:null}
    {ready.map(t=>{const b=C.bill(t.id,k),sent=r.sent[t.id],st=C.status(t.id,k),pa=C.paidAmount(t.id,k);
      return <Card key={t.id}>
        <Row><View style={{flex:1}}><Row justify="flex-start"><T v="name">{t.name}</T><AdvTag t={t}/></Row><T v="small">{C.place(t)}</T></View><T v="amt">{C.fmt(b.total)}</T></Row>
        <T v="small" style={{marginTop:6}}>Rent {C.fmt(b.rent)}{t.rentAdvance?' (for '+C.monthName(k)+', in advance)':''}{b.elec?' \u00B7 Electricity '+C.fmt(b.elec):''}{b.water?' \u00B7 Water '+C.fmt(b.water):''}</T>
        <Row style={{marginTop:12}}><Link title={open[t.id]?'Hide message':'See message'} onPress={()=>setOpen(o=>({...o,[t.id]:!o[t.id]}))}/>
          {sent?<Row gap={10}><Badge b={{text:'Sent',kind:'paid'}}/><Btn sm kind="outline" title="Send again" onPress={()=>send(t.id)}/></Row>:<Btn sm kind="wa" title="Send on WhatsApp" onPress={()=>send(t.id)}/>}</Row>
        <Row style={{marginTop:10}}>{st==='paid'?<T c="green" style={{fontWeight:'600'}}>Paid {C.fmt(pa)}</T>
          :<><T v="small" style={{flex:1}}>{pa?C.fmt(pa)+' paid so far':'Paid right away?'}</T><Btn sm kind="green" title={'Paid in full '+C.fmt(C.dueLeft(t.id,k))} onPress={()=>ctx.run(A.markPaid(t.id,k))}/></>}</Row>
        {open[t.id]?<Preview text={C.waMessage(t.id,k)}/>:null}
      </Card>;})}
  </Page>;
}
function SendAll({k}){
  const ctx=useApp(),r=C.rec(k);
  const [q]=useState(()=>C.billedTenants(k).filter(t=>C.bill(t.id,k)&&!r.sent[t.id]).map(t=>t.id));
  const [i,setI]=useState(0);
  const done=i>=q.length;
  useEffect(()=>{if(done){ctx.closeSheet();ctx.toast('All bills sent');ctx.refresh();}},[done]);
  if(done)return null;
  const t=C.tenant(q[i]),b=C.bill(t.id,k);
  return <View><H3 sub={`${t.name} \u00B7 ${C.fmt(b.total)}`}>Bill {i+1} of {q.length}</H3>
    <Preview text={C.waMessage(t.id,k)}/>
    <T v="small" style={{marginVertical:12}}>WhatsApp opens with the message ready. Press send there, then come back here for the next one.</T>
    <Btn kind="wa" title="Open WhatsApp" onPress={()=>{openWhatsApp(t.phone,C.waMessage(t.id,k));r.sent[t.id]=true;ctx.persist();setI(i+1);}}/><Gap/>
    <Btn kind="outline" title={'Skip '+C.first(t.name)} onPress={()=>setI(i+1)}/></View>;
}

export function Collect({scrollRef,bottomInset}){
  const ctx=useApp(),k=C.K(),r=C.rec(k);
  const billed=C.billedTenants(k).filter(t=>C.bill(t.id,k));
  const order={'overdue':0,'partial-over':1,'due':2,'partial':3,'paid':4};
  billed.sort((a,b)=>order[C.status(a.id,k)]-order[C.status(b.id,k)]);
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <MonthBar/>
    {!billed.length?<Empty><T c="muted">No bills yet. Enter readings first.</T><Gap h={16}/><Btn title="Enter readings" onPress={()=>{ctx.back();ctx.go('utility');}}/></Empty>:null}
    {billed.map(t=>{const b=C.bill(t.id,k),s=C.status(t.id,k),pa=C.paidAmount(t.id,k),a=C.acctMonth(t.id,k),ro=C.remindedOn(t.id);
      return <Card key={t.id} onPress={()=>ctx.sheet(<PaySheet tid={t.id} k={k}/>)}>
        <Row><View style={{flex:1}}><Row justify="flex-start"><T v="name">{t.name}</T><AdvTag t={t}/></Row><T v="small">{C.place(t)}</T></View><Badge b={C.badge(t.id,k)}/></Row>
        {s==='paid'?<Row style={{marginTop:12}}><T c="muted">{r.paid[t.id]?'Paid on '+C.dayMon(r.paid[t.id].date):'Paid from advance'}</T><T v="amt" c="green">{C.fmt(pa)}</T></Row>
        :<View><Row style={{marginTop:12}}><T c="muted">{pa?'Still to pay':'Amount due'}</T><T v="amt" c={s.includes('over')?'red':'orange'}>{C.fmt(b.total-pa)}</T></Row>
          {pa?<T v="small" style={{marginTop:4}}>{C.fmt(pa)} of {C.fmt(b.total)} already paid{a.applied?' (incl. '+C.fmt(a.applied)+' from advance)':''}</T>:null}
          <Row gap={10} style={{marginTop:12}}><Btn kind="green" flex={2} title={'Paid '+C.fmt(b.total-pa)} onPress={()=>ctx.run(A.markPaid(t.id,k))}/>
            {s.includes('over')?<Btn kind="wa" flex={1} title="Remind" onPress={()=>remind(ctx,t.id,k)}/>:null}</Row>
          {ro?<T v="small" style={{marginTop:6}}>Reminded on {C.dayMon(ro)}</T>:null}
          <T v="small" style={{textAlign:'center',marginTop:8}}>Paid only part? Tap the card.</T></View>}
      </Card>;})}
  </Page>;
}
function PaySheet({tid,k}){
  const ctx=useApp(),r=C.rec(k),t=C.tenant(tid),b=C.bill(tid,k),p=r.paid[tid],a=C.acctMonth(tid,k);
  const [items,setItems]=useState(p&&!p.full?p.items:[]);
  const [extra,setExtra]=useState(p&&p.extra?String(p.extra):'');
  if(C.status(tid,k)==='paid'){
    if(!p)return <View><H3 sub={`Paid from advance: ${C.fmt(a.applied)}. Advance left: ${C.fmt(C.advanceLeft(tid))}`}>{t.name}</H3><Btn kind="outline" title="Close" onPress={ctx.closeSheet}/></View>;
    const unpay=()=>ctx.ask(`Mark ${C.first(t.name)} as not paid?`,'The payment for this month will be removed.','Mark as not paid',()=>ctx.run(A.unpay(tid,k)));
    return <View><H3 sub={`Paid ${C.fmt(C.paidAmount(tid,k))} on ${C.dayMon(p.date)}${a.over?' \u00B7 '+C.fmt(a.over)+' extra kept as advance':''}`}>{t.name}</H3>
      {Object.keys(A.ITEM).map(i=><Line key={i} l={A.ITEM[i]} r={C.fmt(b[i])}/>)}<Line total l="Total" r={C.fmt(b.total)}/><Gap h={16}/>
      <Btn kind="danger" title="Mark as not paid" onPress={unpay}/><Gap/><Btn kind="outline" title="Close" onPress={ctx.closeSheet}/></View>;
  }
  const sum=items.reduce((s,i)=>s+b[i],0)+(+extra||0);
  return <View><H3 sub={'Tick what was paid'+(a.applied?` \u00B7 ${C.fmt(a.applied)} already covered by advance`:'')}>{t.name}</H3>
    {Object.keys(A.ITEM).filter(i=>b[i]).map(i=><Check key={i} label={A.ITEM[i]} right={C.fmt(b[i])} checked={items.includes(i)} onToggle={()=>setItems(x=>x.includes(i)?x.filter(y=>y!==i):[...x,i])}/>)}
    <Field style={{marginTop:14}} label="Other amount (optional). Anything above the bill is kept as advance for next month." keyboard="num" placeholder="0" value={extra} onChangeText={setExtra}/>
    <Line total l="Paid" r={C.fmt(sum)} rc="green"/><Gap/>
    <SheetBtns ok="Save" kind="green" onOk={()=>ctx.run(A.savePart(tid,k,items,extra))}/></View>;
}
