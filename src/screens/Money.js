import React, { useState, useEffect, useRef } from 'react';
import { View, Pressable, Keyboard } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Row, Btn, Link, Badge, Tag, Section, Line, Note, Empty, Preview, Field, Check, MonthBar, Page, H3, SheetBtns, Gap, ListItem, Chev, Pair, Seg } from '../ui/kit';
import { openWhatsApp, shareQr } from '../platform';
import { qrPng, upiLink } from '../logic/qr';
import { remind } from './Home';

const num=v=>v===''||!Number.isFinite(+v)?undefined:+v;
const AdvTag=({t})=>t.rentAdvance?<Tag c="blue">Rent in advance</Tag>:null;
const amt=a=><T c="orange" style={{fontWeight:'700'}}>{C.fmt(a)}</T>;

function MeterRow({p,m,k,d,set,sh,nav}){
  const n=m.common?null:C.nodeAt(p,m.id),occ=n?C.tenantsUnder(p,n,k):[],v=d.meter[m.id],last=C.meterOpen(m.id,k),bad=v!=null&&v<last,i=sh.info[m.id];
  const name=m.common?'Common area':n.name,who=m.common?'':' \u00B7 '+(occ.map(t=>t.name).join(', ')||'Vacant');
  let line=null;
  if(bad)line=<T c="red" style={{fontSize:13}}>Must be more than last reading ({last})</T>;
  else if(v==null)line=<T v="small">{m.occ?'Type the new reading':'Not charged while vacant'}</T>;
  else if(!i)line=null;
  else if(i.vacant)line=<T v="small">{i.units} units {'\u00B7'} vacant, not charged</T>;
  else if(m.common)line=<T c="muted">{i.units} units = {amt(i.amount)}, shared equally</T>;
  else line=<T c="muted">{i.units} units{i.pct!=null?` \u00B7 ${i.pct.toFixed(1)}%`:''} = {amt(i.amount)}{i.common?<T v="small"> (incl. {C.fmt(i.common)} common area)</T>:null}</T>;
  return <View style={{paddingVertical:12,paddingLeft:m.depth*14,borderTopWidth:1,borderTopColor:COL.border,opacity:m.occ?1:0.6}}>
    <Row><T style={{fontWeight:'600',flex:1}}>{name}{who}</T><T v="small">Last: {last}</T></Row>
    <Field style={{marginTop:8,marginBottom:0}} keyboard="num" placeholder={m.occ?'New reading':'Reading (optional)'} value={v??''} onChangeText={x=>set('meter',m.id,x)} err={bad} {...nav('meter|'+m.id)}/>
    {line?<View style={{marginTop:6}}>{line}</View>:null}</View>;
}
// Places with no meter that still got a share of the leftover units.
const unmetered=(p,n)=>C.rootKids(p,n).flatMap(c=>[...(C.meterType(c)==='none'?[c]:[]),...unmetered(p,c)]);
function RootCard({p,rp,k,d,set,sh,nav}){
  const own=rp.node===p,label=own?'Main meter (electricity company)':`${C.meterLabel(rp.id)} \u00B7 own main meter`;
  const ts=C.tenantsUnder(p,rp.node,k);
  if(rp.method==='none')return own?null:<T c="muted" style={{marginTop:12}}>{C.meterLabel(rp.id)}: no electricity bill.</T>;
  const mainU=d.main[rp.id]!=null?d.main[rp.id]-C.mainOpen(rp.id,k):null;
  const charged=ts.reduce((s,t)=>s+(sh.out[t.id]||0),0);
  return <View style={{marginTop:14}}>
    <T style={{fontWeight:'700',fontSize:13,color:COL.sec,marginBottom:8}}>{label}{own?'':' \u00B7 '+C.METHOD_SHORT[rp.method]}</T>
    <Row gap={10} align="flex-start">
      <Field style={{flex:1}} label={'New reading \u00B7 Last: '+C.mainOpen(rp.id,k)} keyboard="num" placeholder={rp.needMain?'Reading':'Reading (optional)'} value={d.main[rp.id]??''} onChangeText={v=>set('main',rp.id,v)} err={mainU!=null&&mainU<0} {...nav('main|'+rp.id)}/>
      <Field style={{flex:1}} label={rp.method==='rate'?'Bill amount (optional)':'Bill amount'} keyboard="num" placeholder={'\u20B9'} value={d.bill[rp.id]??''} onChangeText={v=>set('bill',rp.id,v)} {...nav('bill|'+rp.id)}/></Row>
    {rp.method==='whole'?<T c="muted">{ts.map(t=>t.name).join(', ')||'No tenant'} {ts.length>1?'share':'pays'} the whole bill.</T>:null}
    {rp.meters.length?<T style={{fontWeight:'700',fontSize:13,color:COL.sec,marginBottom:4}}>Sub-meters</T>:null}
    {rp.meters.map(m=><MeterRow key={m.id} p={p} m={m} k={k} d={d} set={set} sh={sh} nav={nav}/>)}
    {unmetered(p,rp.node).filter(n=>sh.info[n.id]&&!sh.info[n.id].vacant).map(n=><Line key={n.id} l={<T c="muted">{C.roomLabel(n.id)} (no meter) {'\u00B7'} {Math.round(sh.info[n.id].units)} units</T>} r={amt(sh.info[n.id].amount)}/>)}
    {mainU!=null&&mainU>=0?<Line l="Main meter" r={mainU+' units'} lc="green" rc="green"/>:null}
    {charged?<Line l={<T style={{fontWeight:'700'}}>Charged to tenants</T>} r={<T style={{fontWeight:'700'}}>{C.fmt(charged)}{rp.method!=='rate'&&charged===+d.bill[rp.id]?<T c="green"> {'\u2713'} matches bill</T>:null}</T>}/>:null}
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
  const props=C.activeProps(),[open,setOpen]=useState({}),refs=useRef({});
  const [start]=useState(()=>JSON.stringify(d));const changed=JSON.stringify(d)!==start;
  const plans=Object.fromEntries(props.filter(C.billable).map(p=>[p.id,C.readingPlan(p,k).filter(rp=>rp.method!=='none')]));
  const needOf=pid=>r.skip[pid]?[]:(plans[pid]||[]).flatMap(rp=>[...(rp.needMain?[['main',rp.id]]:[]),...rp.meters.filter(m=>m.occ).map(m=>['meter',m.id])]);
  const need=props.flatMap(p=>needOf(p.id)),filledOf=list=>list.filter(([f,id])=>d[f][id]!=null).length;
  const shown=p=>!r.saved[p.id]||open[p.id];
  // Keyboard "Next" jumps to the next empty box, in screen order.
  const order=props.filter(p=>plans[p.id]&&shown(p)&&!r.skip[p.id]).flatMap(p=>plans[p.id].flatMap(rp=>['main|'+rp.id,'bill|'+rp.id,...rp.meters.map(m=>'meter|'+m.id)]));
  const next=key=>{const i=order.indexOf(key),to=order.slice(i+1).find(x=>{const [f,id]=x.split('|');return d[f][id]==null&&refs.current[x];});
    if(to)refs.current[to].focus();else Keyboard.dismiss();};
  const nav=key=>({inputRef:el=>{refs.current[key]=el;},returnKeyType:'next',onSubmitEditing:()=>next(key)});
  const label='Save readings'+(need.length?` \u00B7 ${filledOf(need)} of ${need.length} filled`:'');
  return <Page scrollRef={scrollRef} bottomInset={bottomInset} bottom={props.some(C.billable)?<Btn title={label} disabled={!changed&&props.every(p=>!C.billable(p)||r.saved[p.id]||r.skip[p.id])} onPress={()=>save()}/>:null}>
    <MonthBar/>
    <T c="muted" style={{marginHorizontal:4,marginBottom:12}}>Type the new readings. Water bills go in <T c="blue" onPress={()=>ctx.go('expenses')}>Other expenses</T>.</T>
    {!props.length?<Empty>No properties yet. Add one under Properties.</Empty>:null}
    {props.map(p=>{
      const off=!C.billable(p),saved=r.saved[p.id];
      if(off)return <Card key={p.id}><Row><T v="name" style={{flex:1}}>{p.name}</T><Badge b={{text:'No bill',kind:'grey'}}/></Row><T v="small" style={{marginTop:4}}>Rent bills are made automatically.</T></Card>;
      if(r.skip[p.id])return <Card key={p.id}><Row><T v="name" style={{flex:1}}>{p.name}</T><Badge b={{text:'Skipped',kind:'grey'}}/></Row>
        <T v="small" style={{marginTop:4,marginBottom:8}}>No electricity bill this month. Next month's readings will cover both months.</T>
        <Link title="Undo skip" onPress={()=>ctx.run(A.skipReadings(p.id,k,false),{close:false})}/></Card>;
      const sh=C.elecShares(p.id,k,d),ts=C.tenantsIn(p.id,k),nd=needOf(p.id),charged=ts.reduce((s,t)=>s+(sh.out[t.id]||0),0);
      if(!shown(p))return <Card key={p.id} onPress={()=>setOpen(o=>({...o,[p.id]:true}))}><Row gap={10}><T v="name" style={{flex:1}} numberOfLines={1}>{p.name}</T>
        <Badge b={{text:'Saved',kind:'paid'}}/><T style={{fontWeight:'700'}} c="orange">{C.fmt(charged)}</T><Feather name="chevron-down" size={18} color={COL.muted}/></Row></Card>;
      return <Card key={p.id}><Pressable onPress={saved?()=>setOpen(o=>({...o,[p.id]:false})):undefined}><Row><View style={{flex:1}}><T v="name">{p.name}</T>
          <T v="small">{C.METHODS[p.method]}{p.method==='rate'?' ('+C.rate(p.rate)+')':''}{nd.length?` \u00B7 ${filledOf(nd)} of ${nd.length} readings entered`:''}</T></View>
        <Badge b={saved?{text:'Saved',kind:'paid'}:{text:'Not saved',kind:'due'}}/>{saved?<Feather name="chevron-up" size={18} color={COL.muted} style={{marginLeft:6}}/>:null}</Row></Pressable>
        {saved&&ts.some(t=>(r.mode==='split'?r.sentE:r.sent)[t.id])?<View style={{marginTop:10}}><Note>Bills already sent. If you change these readings, send the updated bills again.</Note></View>:null}
        {C.readingPlan(p,k).map(rp=><RootCard key={rp.id} p={p} rp={rp} k={k} d={d} set={set} sh={sh} nav={nav}/>)}
        {!saved&&r.mode==='split'?<View style={{marginTop:12}}><Link title="Can't take readings this month? Skip" onPress={()=>ctx.ask(`Skip readings for ${p.name}?`,'No electricity bill this month. Rent bills still go out. Next month\'s readings will cover both months.','Skip this month',()=>ctx.run(A.skipReadings(p.id,k,true),{close:true}),'primary')}/></View>:null}
        {saved?<View style={{marginTop:14}}><T v="small" style={{marginBottom:6}}>Electricity bill paid to the board by</T>
          <Seg options={[['me','Me'],['owner','Owner']]} value={r.elecBy[p.id]==='owner'?'owner':'me'} onChange={v=>ctx.run(A.setElecBy(p.id,k,v),{close:false})}/></View>:null}</Card>;
    })}
    {props.some(C.billable)?<Section>Electricity history</Section>:null}
    {props.filter(C.billable).map(p=>{const ms=Object.keys(C.S.months).sort().reverse().filter(m=>C.peek(m).saved[p.id]);
      return <View key={p.id}><T style={{fontWeight:'600',margin:4}}>{p.name}</T>
        <Card flush>{ms.length?ms.map(m=>{const h=elecMonth(p,m);
          return <ListItem key={m} onPress={()=>ctx.sheet(<ElecDetail pid={p.id} m={m}/>)} right={<Row gap={8}><View style={{alignItems:'flex-end'}}><T style={{fontWeight:'700'}} c="orange">{C.fmt(h.charged)}</T><T v="small">Bill {C.fmt(h.bill)}</T></View><Chev/></Row>}>
            <T>{C.monthLong(m)}</T><T v="small">{h.units!=null?h.units+' units on main meter':'No main reading'}</T></ListItem>;})
          :<Empty>No saved months yet</Empty>}</Card></View>;})}
  </Page>;
}
const elecMonth=(p,m)=>{const x=C.peek(m),ids=C.roots(p).map(n=>n===p?p.id:n.id).filter(id=>x.main[id]!=null);
  return {units:ids.length?ids.reduce((s,id)=>s+x.main[id]-C.mainOpen(id,m),0):null,bill:x.elecPaid[p.id]||0,charged:C.tenantsIn(p.id,m).reduce((s,t)=>s+(x.bills[t.id]?.elec||0),0)};};
function ElecDetail({pid,m}){
  const ctx=useApp(),p=C.prop(pid),h=elecMonth(p,m),x=C.peek(m),meters=C.readingPlan(p,m).flatMap(rp=>rp.meters).filter(rm=>x.meter[rm.id]!=null);
  return <View><H3 sub={p.name}>{C.monthLong(m)}</H3>
    <Line l="Main meter" lc="muted" r={h.units!=null?h.units+' units':'-'}/>
    <Line l="Bill paid" lc="muted" r={C.fmt(h.bill)}/>
    <Line l="Charged to tenants" lc="muted" r={<T c="orange" style={{fontWeight:'700',fontSize:15}}>{C.fmt(h.charged)}</T>}/>
    {meters.length?<Section>Sub-meters</Section>:null}
    {meters.map(rm=><Line key={rm.id} l={C.meterLabel(rm.id)} lc="muted" r={(x.meter[rm.id]-C.meterOpen(rm.id,m))+' units'}/>)}
    <Btn kind="outline" title="Close" onPress={ctx.closeSheet} style={{marginTop:16}}/></View>;
}

const PART={rent:'Rent',elec:'Electricity'};
function qrList(t,k,pt){
  const b=C.bill(t.id,k),ru=C.rentPayee(t,k),eu=C.elecPayee(t,k);
  if(b.split&&!pt&&b.elec&&ru.upi!==eu.upi)return [['rent','Rent QR'],['elec','Electricity QR']];
  return [[pt,'Send QR']];
}
function sendQr(ctx,t,k,pt){
  const x=C.partOf(t.id,k,pt),left=x.due-x.paid,payee=pt==='elec'?C.elecPayee(t,k):C.rentPayee(t,k);
  if(!payee.upi)return ctx.toast('Add a UPI ID first (More, My details, or the owner page)');
  if(Math.round(left)<1)return ctx.toast('Nothing left to pay');
  const what=C.monthName(k)+' '+(pt==='elec'?'electricity':pt==='rent'?'rent':'bill');
  shareQr(`${C.first(t.name)} ${what} QR`,qrPng(upiLink(payee.upi,payee.name,left,what))).catch(()=>ctx.toast('Could not share the QR code'));
}
export function Bills({scrollRef,bottomInset}){
  const ctx=useApp(),k=C.K(),r=C.rec(k),split=r.mode==='split',together=!split||!!C.S.settings.together;
  const [open,setOpen]=useState({});
  const ts=C.billedTenants(k).filter(t=>C.bill(t.id,k));
  const items=together?ts.map(t=>[t,null]):[...ts.map(t=>[t,'rent']),...ts.filter(t=>C.bill(t.id,k).elec).map(t=>[t,'elec'])];
  const isSent=(t,pt)=>pt==='elec'?r.sentE[t.id]:pt==='rent'||!split?r.sent[t.id]:r.sent[t.id]&&(!C.bill(t.id,k).elec||r.sentE[t.id]);
  const unsent=items.filter(([t,pt])=>!isSent(t,pt));
  const missing=C.activeProps().filter(p=>(split?C.billable(p):true)&&!r.saved[p.id]&&!r.skip[p.id]);
  const send=(t,pt)=>{openWhatsApp(t.phone,C.waMessage(t.id,k,pt));ctx.run(A.markSent(t.id,k,pt),{close:false});};
  const card=([t,pt])=>{const b=C.bill(t.id,k),x=C.partOf(t.id,k,pt),key=t.id+(pt||''),sent=isSent(t,pt),left=x.due-x.paid;
    return <Card key={key}>
      <Row><View style={{flex:1}}><Row justify="flex-start"><T v="name">{t.name}</T><AdvTag t={t}/></Row><T v="small">{C.place(t)}</T></View><T v="amt">{C.fmt(x.due)}</T></Row>
      <T v="small" style={{marginTop:6}}>{pt==='elec'?`Electricity \u00B7 ${b.units} units`:`Rent ${C.fmt(b.rent)}${t.rentAdvance?' (for '+C.monthName(k)+', in advance)':''}${b.water?' \u00B7 Water '+C.fmt(b.water):''}${!pt&&b.elec?' \u00B7 Electricity '+C.fmt(b.elec):''}`}{pt!=='elec'&&t.rentTo==='owner'?' \u00B7 rent paid to owner':''}</T>
      <Row style={{marginTop:12}}><Row gap={16}><Link title={open[key]?'Hide message':'See message'} onPress={()=>setOpen(o=>({...o,[key]:!o[key]}))}/>
          {left>0?qrList(t,k,pt).map(([q,l])=><Link key={l} title={l} onPress={()=>sendQr(ctx,t,k,q)}/>):null}</Row>
        {sent?<Row gap={10}><Badge b={{text:'Sent',kind:'paid'}}/><Btn sm kind="outline" title="Send again" onPress={()=>send(t,pt)}/></Row>:<Btn sm kind="wa" title="Send on WhatsApp" onPress={()=>send(t,pt)}/>}</Row>
      <Row style={{marginTop:10}}>{left<=0?<T c="green" style={{fontWeight:'600'}}>Paid {C.fmt(x.paid)}</T>
        :<><T v="small" style={{flex:1}}>{x.paid?C.fmt(x.paid)+' paid so far':'Paid right away?'}</T><Btn sm kind="green" title={'Paid in full '+C.fmt(left)} onPress={()=>ctx.run(A.markPaid(t.id,k,pt))}/></>}</Row>
      {open[key]?<Preview text={C.waMessage(t.id,k,pt)}/>:null}
    </Card>;};
  const elecItems=items.filter(([,pt])=>pt==='elec');
  return <Page scrollRef={scrollRef} bottomInset={bottomInset} bottom={unsent.length>1?<Btn kind="wa" title={`Send all ${unsent.length} bills`} onPress={()=>ctx.sheet(<SendAll k={k} list={unsent.map(([t,pt])=>[t.id,pt])}/>)}/>:null}>
    <MonthBar/>
    {missing.length?<Note>{split?'Electricity bills for '+missing.map(p=>p.name).join(', ')+' need readings first.':`Enter readings for ${missing.map(p=>p.name).join(', ')} first. Those bills can't be made yet.`}</Note>:null}
    {!items.length?<Empty><T c="muted">No bills yet.</T><Gap h={16}/><Btn title="Enter readings" onPress={()=>ctx.jump('utility')}/></Empty>:null}
    {together?items.map(card):<>
      {ts.length?<Section style={{marginTop:4}}>Rent bills</Section>:null}{items.filter(([,pt])=>pt==='rent').map(card)}
      {ts.length?<Section>Electricity bills</Section>:null}
      {elecItems.length?elecItems.map(card):ts.length?<Card><T c="muted">Save this month's readings to make electricity bills.</T></Card>:null}</>}
  </Page>;
}
function SendAll({k,list}){
  const ctx=useApp();
  const [q]=useState(list);
  const [i,setI]=useState(0);
  const done=i>=q.length;
  useEffect(()=>{if(done){ctx.closeSheet();ctx.toast('All bills sent');ctx.refresh();}},[done]);
  if(done)return null;
  const [tid,pt]=q[i],t=C.tenant(tid),x=C.partOf(tid,k,pt);
  return <View><H3 sub={`${t.name}${pt?' \u00B7 '+PART[pt]:''} \u00B7 ${C.fmt(x.due)}`}>Bill {i+1} of {q.length}</H3>
    <Preview text={C.waMessage(tid,k,pt)}/>
    <T v="small" style={{marginVertical:12}}>WhatsApp opens with the message ready. Press send there, then come back here for the next one.</T>
    <Pair a={<Btn kind="outline" title={'Skip '+C.first(t.name)} onPress={()=>setI(i+1)}/>}
      b={<Btn kind="wa" title="Open WhatsApp" onPress={()=>{openWhatsApp(t.phone,C.waMessage(tid,k,pt));A.markSent(tid,k,pt);ctx.persist();setI(i+1);}}/>}/></View>;
}

export function Collect({scrollRef,bottomInset}){
  const ctx=useApp(),k=C.K(),r=C.rec(k);
  const billed=C.billedTenants(k).filter(t=>C.bill(t.id,k));
  const order={'overdue':0,'partial-over':1,'due':2,'partial':3,'paid':4};
  billed.sort((a,b)=>order[C.status(a.id,k)]-order[C.status(b.id,k)]);
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <MonthBar/>
    {!billed.length?<Empty><T c="muted">No bills yet. Enter readings first.</T><Gap h={16}/><Btn title="Enter readings" onPress={()=>ctx.jump('utility')}/></Empty>:null}
    {billed.map(t=>{const b=C.bill(t.id,k),s=C.status(t.id,k),pa=C.paidAmount(t.id,k),a=C.acctMonth(t.id,k),ro=C.remindedOn(t.id);
      return <Card key={t.id} onPress={()=>ctx.sheet(<PaySheet tid={t.id} k={k}/>)}>
        <Row><View style={{flex:1}}><Row justify="flex-start"><T v="name">{t.name}</T><AdvTag t={t}/></Row><T v="small">{C.place(t)}</T></View><Badge b={C.badge(t.id,k)}/></Row>
        {s==='paid'?<Row style={{marginTop:12}}><T c="muted">{(r.paidE[t.id]||r.paid[t.id])?'Paid on '+C.dayMon((r.paidE[t.id]||r.paid[t.id]).date):'Paid from advance'}</T><T v="amt" c="green">{C.fmt(pa)}</T></Row>
        :b.split?<View style={{marginTop:8}}>{[['rent','Rent'+(b.water?' + water':'')],['elec','Electricity']].filter(([n])=>a.parts[n].due>0).map(([n,l])=>{const x=a.parts[n];
            return <Row key={n} style={{paddingVertical:6}}><View style={{flex:1}}><T>{l}{n==='rent'&&t.rentTo==='owner'?' (to owner)':''}</T>
              <T v="small">{x.left>0?(x.paid?C.fmt(x.paid)+' paid · ':'')+C.fmt(x.left)+' left':'Paid'}</T></View>
              {x.left>0?<Btn sm kind="green" title={'Paid '+C.fmt(x.left)} onPress={()=>ctx.run(A.markPaid(t.id,k,n))}/>:<T c="green" style={{fontWeight:'700',fontSize:16}}>{'✓'}</T>}</Row>;})}
            {!b.ready&&C.billable(C.prop(t.property_id))?<T v="small" style={{marginTop:4}}>Electricity: {r.skip[t.property_id]?'skipped this month':'readings not saved yet'}</T>:null}
            {s.includes('over')?<View style={{marginTop:10}}><Btn kind="wa" title="Remind" onPress={()=>remind(ctx,t.id,k)}/></View>:null}
            {ro?<T v="small" style={{marginTop:6}}>Reminded on {C.dayMon(ro)}</T>:null}</View>
        :<View><Row style={{marginTop:12}}><T c="muted">{pa?'Still to pay':'Amount due'}</T><T v="amt" c={s.includes('over')?'red':'orange'}>{C.fmt(b.total-pa)}</T></Row>
          {pa?<T v="small" style={{marginTop:4}}>{C.fmt(pa)} of {C.fmt(b.total)} already paid{a.applied?' (incl. '+C.fmt(a.applied)+' from advance)':''}</T>:null}
          <Pair style={{marginTop:12}} a={<Btn kind="green" title={'Paid '+C.fmt(b.total-pa)} onPress={()=>ctx.run(A.markPaid(t.id,k))}/>}
            b={s.includes('over')?<Btn kind="wa" title="Remind" onPress={()=>remind(ctx,t.id,k)}/>:<Btn kind="outline" title="Part paid" onPress={()=>ctx.sheet(<PaySheet tid={t.id} k={k}/>)}/>}/>
          {ro?<T v="small" style={{marginTop:6}}>Reminded on {C.dayMon(ro)}</T>:null}
</View>}
      </Card>;})}
  </Page>;
}
function PaySheet({tid,k}){
  if(C.bill(tid,k).split)return <PaySplit tid={tid} k={k}/>;
  return <PayOne tid={tid} k={k}/>;
}
function PaySplit({tid,k}){
  const ctx=useApp(),r=C.rec(k),t=C.tenant(tid),P=C.acctMonth(tid,k).parts,b=C.bill(tid,k);
  const [f,setF]=useState({rent:r.paid[tid]?String(r.paid[tid].cash):'',elec:r.paidE[tid]?String(r.paidE[tid].cash):''});const set=n=>v=>setF(x=>({...x,[n]:v}));
  const row=(n,l)=>P[n].due?<View key={n}><Line l={l} lc="muted" r={C.fmt(P[n].due)}/>{P[n].applied?<Line l="  From advance" lc="muted" r={C.fmt(P[n].applied)}/>:null}</View>:null;
  return <View><H3 sub={C.monthLong(k)+(t.rentTo==='owner'?' · rent is paid to the owner':'')}>{t.name}</H3>
    {row('rent','Rent'+(b.water?' + water':''))}{row('elec','Electricity')}
    <Pair style={{marginTop:12}} a={<Field label="Rent received" keyboard="num" placeholder="0" value={f.rent} onChangeText={set('rent')}/>}
      b={P.elec.due?<Field label="Electricity received" keyboard="num" placeholder="0" value={f.elec} onChangeText={set('elec')}/>:null}/>
    <T v="small" style={{marginTop:-6,marginBottom:12}}>Anything above the bill is kept as advance for next month.</T>
    <SheetBtns ok="Save" kind="green" onOk={()=>ctx.run(A.savePaySplit(tid,k,f))}/>
    {r.paid[tid]||r.paidE[tid]?<View style={{marginTop:10}}><Btn kind="danger" title="Mark as not paid" onPress={()=>ctx.sheet(<Unpay tid={tid} k={k}/>)}/></View>:null}</View>;
}
function Unpay({tid,k}){
  const ctx=useApp(),r=C.rec(k),t=C.tenant(tid),both=r.paid[tid]&&r.paidE[tid];
  const go=part=>ctx.run(A.unpay(tid,k,part));
  return <View><H3 sub="The payment you pick is removed for this month.">Mark {C.first(t.name)} as not paid</H3>
    {r.paid[tid]?<View style={{marginBottom:10}}><Btn kind="danger" title={'Rent only ('+C.fmt(r.paid[tid].cash)+')'} onPress={()=>go('rent')}/></View>:null}
    {r.paidE[tid]?<View style={{marginBottom:10}}><Btn kind="danger" title={'Electricity only ('+C.fmt(r.paidE[tid].cash)+')'} onPress={()=>go('elec')}/></View>:null}
    {both?<View style={{marginBottom:10}}><Btn kind="danger" title="Both" onPress={()=>go()}/></View>:null}
    <Btn kind="outline" title="Cancel" onPress={ctx.closeSheet}/></View>;
}
function PayOne({tid,k}){
  const ctx=useApp(),r=C.rec(k),t=C.tenant(tid),b=C.bill(tid,k),p=r.paid[tid],a=C.acctMonth(tid,k);
  const [items,setItems]=useState(p&&!p.full?p.items:[]);
  const [extra,setExtra]=useState(p&&p.extra?String(p.extra):'');
  if(C.status(tid,k)==='paid'){
    if(!p)return <View><H3 sub={`Paid from advance: ${C.fmt(a.applied)}. Advance left: ${C.fmt(C.advanceLeft(tid))}`}>{t.name}</H3><Btn kind="outline" title="Close" onPress={ctx.closeSheet}/></View>;
    const unpay=()=>ctx.ask(`Mark ${C.first(t.name)} as not paid?`,'The payment for this month will be removed.','Mark as not paid',()=>ctx.run(A.unpay(tid,k)));
    return <View><H3 sub={`Paid ${C.fmt(C.paidAmount(tid,k))} on ${C.dayMon(p.date)}${a.over?' \u00B7 '+C.fmt(a.over)+' extra kept as advance':''}`}>{t.name}</H3>
      {Object.keys(A.ITEM).map(i=><Line key={i} l={A.ITEM[i]} r={C.fmt(b[i])}/>)}<Line total l="Total" r={C.fmt(b.total)}/><Gap h={16}/>
      <Pair a={<Btn kind="outline" title="Close" onPress={ctx.closeSheet}/>} b={<Btn kind="danger" title="Mark as not paid" onPress={unpay}/>}/></View>;
  }
  const sum=items.reduce((s,i)=>s+b[i],0)+(+extra||0);
  return <View><H3 sub={'Tick what was paid'+(a.applied?` \u00B7 ${C.fmt(a.applied)} already covered by advance`:'')}>{t.name}</H3>
    {Object.keys(A.ITEM).filter(i=>b[i]).map(i=><Check key={i} label={A.ITEM[i]} right={C.fmt(b[i])} checked={items.includes(i)} onToggle={()=>setItems(x=>x.includes(i)?x.filter(y=>y!==i):[...x,i])}/>)}
    <Field style={{marginTop:14}} label="Other amount (optional). Anything above the bill is kept as advance for next month." keyboard="num" placeholder="0" value={extra} onChangeText={setExtra}/>
    <Line total l="Paid" r={C.fmt(sum)} rc="green"/><Gap/>
    <SheetBtns ok="Save" kind="green" onOk={()=>ctx.run(A.savePart(tid,k,items,extra))}/></View>;
}
