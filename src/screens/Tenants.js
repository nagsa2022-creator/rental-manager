import React, { useState } from 'react';
import { View } from 'react-native';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Row, Btn, Link, Badge, Tag, Section, Line, Note, Field, EditField, Seg, Select, Check, DateField, MonthStep, MonthBar, Table, Page, H3, SheetBtns, ListItem, Chev, Gap } from '../ui/kit';
import { openWhatsApp, callPhone } from '../platform';

const Lbl=({children})=><T style={{fontSize:13,color:COL.sec,marginBottom:6}}>{children}</T>;

function RentChoice({base,date,isIn,value,onChange}){
  const {days,dim,part}=A.partRent(base,date,isIn);
  return <View><Lbl>{isIn?'First':'Last'} month's rent</Lbl>
    <Seg options={[['full',`Full month ${C.fmt(base)}`],['days',`${days} days ${C.fmt(part)}`]]} value={value} onChange={onChange}/>
    <T v="small" style={{marginTop:4}}>{C.fmt(base)} {'\u00D7'} {days} {'\u00F7'} {dim} days = {C.fmt(part)}</T></View>;
}
const roomOptions=pid=>{const k=C.thisMonth();return C.liveRooms(C.prop(pid)).map(rm=>{const occ=C.occupants(rm.id,k);
  return [rm.id,C.roomLabel(rm.id)+(occ.length?' (shared with '+occ.map(t=>C.first(t.name)).join(', ')+')':' (vacant)')];});};

const YESNO=[['yes','Yes'],['no','No']];
function AgreeFields({f,set}){
  const a=A.agreementDates({...f,moveIn:f.moveIn});
  return <View>
    <DateField label="Agreement start" value={f.agStart||f.moveIn} onChange={set('agStart')}/>
    <View style={{marginBottom:14}}><Lbl>Agreement end</Lbl><Seg options={[['months','Duration (months)'],['end','End date']]} value={f.agMode} onChange={set('agMode')}/></View>
    {f.agMode==='months'?<Field label="Duration in months" keyboard="num" placeholder="e.g. 11" value={f.agMonths} onChangeText={set('agMonths')}/>
      :<DateField label="End date" value={f.agEnd} onChange={set('agEnd')}/>}
    {a.ok?<T v="small" style={{marginTop:-6,marginBottom:14}}>Ends on {C.dayMonYr(a.end)}. You get a reminder 30 days before.</T>:null}</View>;
}
const agreeBlank={agStart:'',agMode:'months',agMonths:'11',agEnd:''};

const firstRoom=pid=>{const p=pid&&C.prop(pid);if(!p)return;const rs=C.liveRooms(p),k=C.thisMonth();return (rs.find(rm=>!C.occupants(rm.id,k).length)||rs[0])?.id;};

export function MoveIn({pid,rid,onDone,cancel=true}){
  const ctx=useApp(),ps=C.activeProps();
  const p0=pid||ps[0]?.id;
  const [f,setF]=useState({name:'',phone:'',property_id:p0,room_id:rid||firstRoom(p0),rent:'',due_day:'5',rentAdvance:false,moveIn:C.TODAY_ISO,firstMode:C.S.settings.prorate,meter:'',deposit:'',depositWith:'me',agree:false,...agreeBlank});
  const set=k=>v=>setF(x=>({...x,[k]:v}));
  if(!p0)return <View><H3>Move a tenant in</H3><T c="muted">Add a property first.</T></View>;
  const noRoom=!roomOptions(f.property_id).length;
  const submit=()=>{const r=ctx.run(A.saveMoveIn(f),{close:cancel});if(r.ok&&onDone)onDone(r.id);};
  return <View>
    <Field label="Name" value={f.name} onChangeText={set('name')}/>
    <Field label="Phone" keyboard="phone" placeholder="99999 00001" value={f.phone} onChangeText={set('phone')}/>
    <Select label="Property" options={ps.map(x=>[x.id,x.name])} value={f.property_id} onChange={v=>setF(x=>({...x,property_id:v,room_id:firstRoom(v)}))}/>
    {noRoom?<T c="red" style={{marginBottom:14}}>This property has no flat or room to rent. Add one on the property page.</T>:C.prop(f.property_id)?.type==='Rooms'?<Select label="Flat or room" options={roomOptions(f.property_id)} value={f.room_id} onChange={set('room_id')}/>:null}
    <Row gap={10} align="flex-start"><Field style={{flex:2}} label="Monthly rent" keyboard="num" value={f.rent} onChangeText={set('rent')}/>
      <Field style={{flex:1}} label="Due day" keyboard="num" value={f.due_day} onChangeText={v=>set('due_day')(v&&String(Math.min(28,Math.max(1,+v||1))))}/></Row>
    <Check plain checked={f.rentAdvance} onToggle={()=>set('rentAdvance')(!f.rentAdvance)} label="Rent paid in advance" sub="Paying on the due day covers the current month, not the previous one"/>
    <DateField label="Move-in date" value={f.moveIn} onChange={set('moveIn')}/>
    <View style={{marginBottom:14}}>{+f.rent?<RentChoice base={+f.rent} date={f.moveIn} isIn value={f.firstMode} onChange={set('firstMode')}/>:<T v="small">Enter the rent to see the first month's amount</T>}</View>
    {f.room_id&&C.meterOf(f.room_id)?<Field label="Meter reading on move-in day (optional)" keyboard="num" placeholder="Leave empty to use last month's reading" value={f.meter} onChangeText={set('meter')}/>:null}
    <Row gap={10} align="flex-start"><Field style={{flex:1}} label="Deposit" keyboard="num" value={f.deposit} onChangeText={set('deposit')}/>
      <View style={{flex:1}}><Lbl>Who holds it?</Lbl><Seg options={[['me','Me'],['owner','Owner']]} value={f.depositWith} onChange={set('depositWith')}/></View></Row>
    <View style={{marginBottom:14}}><Lbl>Rent agreement?</Lbl><Seg options={YESNO} value={f.agree?'yes':'no'} onChange={v=>set('agree')(v==='yes')}/></View>
    {f.agree?<AgreeFields f={f} set={set}/>:null}
    {cancel?<SheetBtns ok="Move in" onOk={submit}/>:<Btn title="Move in" onPress={submit}/>}</View>;
}

export function Tenants({scrollRef,bottomInset}){
  const ctx=useApp(),k=C.K(),gone=C.S.tenants.filter(t=>t.moveOut&&t.moveOut<C.TODAY_ISO),past=gone.filter(t=>!t.archived),arch=gone.filter(t=>t.archived);
  const moveIn=(pid,rid)=>{if(!C.activeProps().length)return ctx.toast('Add a property first');ctx.sheet(<View><H3>Move a tenant in</H3><MoveIn pid={pid} rid={rid}/></View>);};
  return <Page scrollRef={scrollRef} bottomInset={bottomInset} bottom={<Btn title="+ Add tenant (move in)" onPress={()=>moveIn()}/>}>
    <MonthBar/>
    {C.activeProps().map(p=>{const ts=C.S.tenants.filter(t=>t.property_id===p.id&&C.inMonth(t,k));
      return <View key={p.id}><Section>{p.name}</Section><Card flush>
        {ts.map(t=><ListItem key={t.id} onPress={()=>ctx.go('tenant',t.id)} right={<Row gap={8}><Badge b={C.badge(t.id,k)}/><Chev/></Row>}>
          <Row justify="flex-start" style={{flexWrap:'wrap'}}><T v="name">{t.name}</T>{t.rentAdvance?<Tag c="blue">Rent in advance</Tag>:null}{t.moveOut?<Tag>Moving out {C.dayMon(t.moveOut)}</Tag>:null}{C.agreeSoon(t)?<Tag c="orange">Agreement ends soon</Tag>:null}</Row>
          <T v="small">{p.type==='Rooms'?C.roomLabel(t.room_id)+' \u00B7 ':''}Rent {C.fmt(C.baseRent(t,k))}</T></ListItem>)}
        {C.liveRooms(p).filter(rm=>!C.occupants(rm.id,k).length).map(rm=><ListItem key={rm.id} onPress={()=>moveIn(p.id,rm.id)} right={<Badge b={{text:'Vacant',kind:'grey'}}/>}>
          <T v="name" c="muted">{p.type==='Rooms'?C.roomLabel(rm.id):'Whole property'}</T><T v="small">Vacant {'\u00B7'} tap to move a tenant in</T></ListItem>)}</Card></View>;})}
    {past.length?<><Section>Past tenants</Section><Card flush>{past.map(t=><ListItem key={t.id} onPress={()=>ctx.go('tenant',t.id)}>
      <T v="name" c="muted">{t.name}</T><T v="small">{C.place(t)} {'\u00B7'} left {C.dayMonYr(t.moveOut)}</T></ListItem>)}</Card></>:null}
    {arch.length?<><Section>Archived tenants</Section><Card flush>{arch.map(t=><ListItem key={t.id} onPress={()=>ctx.go('tenant',t.id)}>
      <T v="name" c="muted">{t.name}</T><T v="small">{C.place(t)} {'\u00B7'} left {C.dayMonYr(t.moveOut)}</T></ListItem>)}</Card></>:null}
  </Page>;
}

export function Tenant({params:tid,scrollRef,bottomInset}){
  const ctx=useApp(),t=C.tenant(tid);if(!t)return null;
  const o=C.owner(C.prop(t.property_id).owner_id),gone=t.moveOut&&t.moveOut<C.TODAY_ISO;
  const saved=()=>{ctx.persist();ctx.refresh();ctx.toast('Saved');};
  const adv=(t.advances||[]).filter(a=>a.kind!=='deposit'),left=C.advanceLeft(tid),dr=t.depositReturn;
  const delAdv=a=>ctx.ask(`Remove this ${a.amount>0?'advance':'return'} of ${C.fmt(Math.abs(a.amount))}?`,a.amount>0&&left<a.amount?'Part of this advance is already used for bills. Removing it will show those bills as unpaid again.':'The advance balance will change.','Remove',()=>ctx.run(A.delAdvance(tid,a.id)));
  const rows=Object.keys(C.S.months).sort().reverse().filter(m=>C.bill(tid,m)).map(m=>{const b=C.bill(tid,m),a=C.acctMonth(tid,m),pa=a.paid;
    const note=[a.over?`${C.fmt(a.cash)} received, ${C.fmt(a.over)} to advance`:'',a.applied?`${C.fmt(a.applied)} from advance`:'',pa<b.total?`${C.fmt(b.total-pa)} due`:''].filter(Boolean).join(' \u00B7 ');
    return [C.monthName(m)+' '+m.slice(0,4),C.fmt(b.total),{t:C.fmt(pa),c:pa>=b.total?'green':pa?'orange':'red'},{t:note||'-',c:a.over?'blue':'muted'}];});
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <Card><T c="muted">{C.place(t)}{gone?' \u00B7 left '+C.dayMonYr(t.moveOut):''}</T>
      <Row gap={10} style={{marginTop:12}}><Btn sm kind="outline" flex={1} title="Call" onPress={()=>callPhone(t.phone)}/><Btn sm kind="wa" flex={1} title="WhatsApp" onPress={()=>openWhatsApp(t.phone)}/></Row></Card>
    <Card><T v="name" style={{fontSize:15,marginBottom:10}}>Details</T>
      <EditField label="Name" value={t.name} onSave={v=>{if(!v.trim())return;t.name=v.trim();saved();}}/>
      <Row gap={10} align="flex-start"><EditField style={{flex:2}} label="Phone" keyboard="phone" value={t.phone?'+'+t.phone:''} onSave={v=>{const r=A.setPhone(t,v);if(!r.ok)return ctx.toast(r.msg);saved();}}/>
        <EditField style={{flex:1}} label="Due day" keyboard="num" value={t.due_day} onSave={v=>{t.due_day=Math.min(28,Math.max(1,+v||1));saved();}}/></Row>
      <Check plain checked={!!t.rentAdvance} onToggle={()=>{t.rentAdvance=!t.rentAdvance;saved();}} label="Rent paid in advance" sub="Paying on the due day covers the current month"/>
      {!gone&&C.prop(t.property_id).type==='Rooms'?<Select label="Flat or room" options={roomOptions(t.property_id)} value={t.room_id} onChange={rid=>ctx.run(A.changeRoom(tid,rid))}/>:null}
      <Line l="Moved in" lc="muted" r={C.dayMonYr(t.moveIn)}/></Card>
    <AgreementCard t={t} gone={gone}/>
    <Card><Row><T v="name" style={{fontSize:15}}>Rent</T>{gone?null:<Link title="Change rent" onPress={()=>ctx.sheet(<ChangeRent tid={tid}/>)}/>}</Row>
      {t.rents.slice().reverse().map((r,i)=><Line key={r.from} l={'From '+C.monthLong(r.from)} lc="muted" r={<T style={{fontSize:15,fontWeight:i?'400':'700'}}>{C.fmt(r.amount)}</T>}/>)}</Card>
    <Card><T v="name" style={{fontSize:15}}>Security deposit: {C.fmt(t.deposit)}</T>
      {dr?<View><Line l={'Returned on '+C.dayMonYr(dr.date)} lc="muted" r={C.fmt(dr.refund)}/>
          {dr.dues?<Line l="Unpaid bills taken from deposit" lc="muted" r={C.fmt(dr.dues)}/>:null}
          {dr.advance?<Line l="Includes advance returned" lc="muted" r={C.fmt(dr.advance)}/>:null}
          {dr.deduction?<Line l={'Kept for '+dr.desc} lc="muted" r={C.fmt(dr.deduction)}/>:null}</View>
        :<View style={{marginTop:10}}><Lbl>Who holds it?</Lbl><Seg options={[['me','Me'],['owner',C.first(o.name)]]} value={t.depositWith} onChange={v=>{t.depositWith=v;ctx.persist();ctx.refresh();}}/>
          {t.moveOut?<View style={{marginTop:12}}><Btn kind="outline" title="Return deposit" onPress={()=>ctx.sheet(<ReturnDeposit tid={tid}/>)}/></View>:null}</View>}</Card>
    <Card><Row><T v="name" style={{fontSize:15}}>Advance</T>{gone?null:<Link title="+ Add advance" onPress={()=>ctx.sheet(<Advance tid={tid} sign={1}/>)}/>}</Row>
      <Line l="Advance left" lc="muted" r={<T c={left>0?'green':null} style={{fontWeight:'700',fontSize:15}}>{C.fmt(left)}</T>}/>
      <T v="small">Used automatically for the next bills. Anything paid above a bill is added here too.</T>
      {adv.slice().reverse().map(a=><Line key={a.id} l={`${a.amount>0?'Received':'Returned'} ${C.dayMonYr(a.date)}${a.note?' \u00B7 '+a.note:''}`} lc="muted"
        r={<Row gap={10}><T style={{fontSize:15}}>{C.fmt(Math.abs(a.amount))}</T><Link title="Remove" onPress={()=>delAdv(a)}/></Row>}/>)}
      {left>0&&!dr?<View style={{marginTop:10}}><Btn kind="outline" title="Return advance" onPress={()=>ctx.sheet(<Advance tid={tid} sign={-1}/>)}/></View>:null}</Card>
    {!t.moveOut?<View style={{marginBottom:12}}><Btn kind="danger" title="Move out" onPress={()=>ctx.sheet(<MoveOut tid={tid}/>)}/></View>
      :!gone?<Note>Moving out on {C.dayMonYr(t.moveOut)}. <T c="blue" style={{fontSize:13}} onPress={()=>ctx.ask('Cancel the move out?',`${t.name} will stay as a current tenant.`,'Yes, cancel move out',()=>ctx.run(A.cancelMoveOut(tid)),'primary')}>Cancel move out</T></Note>:null}
    <Section>Payment history</Section>
    {rows.length?<Table head={['Month','Bill','Paid','Note']} rows={rows} widths={[90,80,80,220]}/>:<Card><T c="muted">No bills yet</T></Card>}
    <View style={{marginTop:6}}>
      {gone?<Btn kind="outline" title={t.archived?'Restore tenant':'Archive tenant'} onPress={()=>ctx.run(A.archiveTenant(tid,!t.archived))}/>:null}
      {A.canDeleteTenant(tid)?<View style={{marginTop:10}}><Btn kind="danger" title="Delete tenant" onPress={()=>ctx.ask(`Delete ${t.name}?`,'This tenant will be removed completely.','Delete tenant',()=>ctx.run(A.deleteTenant(tid)))}/>
        <T v="small" style={{textAlign:'center',marginTop:6}}>Use it if they were added by mistake.</T></View>
        :<T v="small" style={{textAlign:'center',marginTop:10}}>Delete is not available because this tenant has bills or payments. {gone?'Archive hides them instead.':'After they move out, you can archive them.'}</T>}</View>
  </Page>;
}

function AgreementCard({t,gone}){
  const ctx=useApp(),a=t.agreement,d=C.agreeDays(t);
  return <Card><Row><T v="name" style={{fontSize:15}}>Agreement</T>{gone?null:<Link title={a?'Change':'+ Add agreement'} onPress={()=>ctx.sheet(<Agreement tid={t.id}/>)}/>}</Row>
    {a?<View style={{marginTop:6}}>{C.agreeSoon(t)?<View style={{flexDirection:'row',marginBottom:4}}><Tag c="orange">Agreement ends soon</Tag></View>:null}
      <Line l="Start" lc="muted" r={C.dayMonYr(a.start)}/><Line l="End" lc="muted" r={<T style={{fontSize:15}} c={d<0?'muted':d<=30?'orange':null}>{C.dayMonYr(a.end)}{d<0?' (ended)':''}</T>}/></View>
      :<T v="small" style={{marginTop:6}}>No agreement</T>}</Card>;
}
function Agreement({tid}){
  const ctx=useApp(),t=C.tenant(tid),a=t.agreement;
  const [f,setF]=useState(a?{agStart:a.start,agMode:'end',agMonths:'11',agEnd:a.end,moveIn:t.moveIn}:{...agreeBlank,moveIn:t.moveIn});const set=k=>v=>setF(x=>({...x,[k]:v}));
  return <View><H3 sub={C.place(t)}>Agreement for {C.first(t.name)}</H3>
    <AgreeFields f={f} set={set}/>
    <SheetBtns ok="Save agreement" onOk={()=>ctx.run(A.setAgreement(tid,f))}/>
    {a?<View style={{marginTop:10}}><Btn kind="danger" title="Remove agreement" onPress={()=>ctx.run(A.setAgreement(tid,null))}/></View>:null}</View>;
}
function Advance({tid,sign}){
  const ctx=useApp(),t=C.tenant(tid),r=C.baseRent(t,C.thisMonth()),left=C.advanceLeft(tid);
  const [f,setF]=useState({amt:sign<0?String(left):'',date:C.TODAY_ISO,note:''});const set=k=>v=>setF(x=>({...x,[k]:v}));
  return <View>{sign>0?<H3 sub="Money paid before the bill. It is used automatically for the next bills.">Advance from {C.first(t.name)}</H3>:<H3 sub={'Advance left: '+C.fmt(left)}>Return advance to {C.first(t.name)}</H3>}
    <Field label={sign>0?'Amount':'Amount returned'} keyboard="num" value={f.amt} onChangeText={set('amt')}/>
    {sign>0&&+f.amt?<T v="small" style={{marginTop:-6,marginBottom:12}}>About {(+f.amt/r).toFixed(1)} months of rent ({C.fmt(r)})</T>:null}
    <DateField label={sign>0?'Date received':'Date'} value={f.date} onChange={set('date')}/>
    <Field label="Note (optional)" placeholder={sign>0?'e.g. 3 months rent, Cash':''} value={f.note} onChangeText={set('note')}/>
    <SheetBtns ok={sign>0?'Save advance':'Save'} kind={sign>0?'green':'primary'} onOk={()=>ctx.run(A.saveAdvance(tid,sign,f.amt,f.date,f.note))}/></View>;
}
function ChangeRent({tid}){
  const ctx=useApp(),t=C.tenant(tid),nk=C.nextKey(C.thisMonth());
  const [a,setA]=useState(''),[from,setFrom]=useState(nk);
  return <View><H3 sub={`Now ${C.fmt(C.baseRent(t,nk))}. Past bills stay as they were.`}>Change rent for {C.first(t.name)}</H3>
    <Field label="New rent" keyboard="num" value={a} onChangeText={setA}/>
    <Lbl>From month</Lbl><MonthStep value={from} onChange={setFrom}/>
    <T v="small" style={{marginVertical:12}}>If that month's readings are already saved, save them again to update its bill.</T>
    <SheetBtns ok="Save new rent" onOk={()=>ctx.run(A.saveRent(tid,a,from))}/></View>;
}
function MoveOut({tid}){
  const ctx=useApp(),t=C.tenant(tid);
  const [d,setD]=useState(C.TODAY_ISO),[mode,setMode]=useState(C.S.settings.prorate),[m,setM]=useState('');
  return <View><H3 sub={C.place(t)}>Move out {t.name}</H3>
    <DateField label="Last day" value={d} onChange={setD}/>
    <View style={{marginBottom:14}}><RentChoice base={C.baseRent(t,d.slice(0,7))} date={d} value={mode} onChange={setMode}/></View>
    {C.meterOf(t.room_id)?<Field label="Final meter reading (optional)" keyboard="num" placeholder={'Last: '+C.meterOpen(C.meterOf(t.room_id),C.TODAY_ISO.slice(0,7))} value={m} onChangeText={setM}/>:null}
    <T v="small" style={{marginBottom:12}}>The final month's bill is made when you save that month's readings. After the last day the room shows as vacant.</T>
    <SheetBtns ok="Confirm move out" onOk={()=>ctx.run(A.saveMoveOut(tid,d,mode,m))}/></View>;
}
function ReturnDeposit({tid}){
  const ctx=useApp(),t=C.tenant(tid),dues=A.duesOf(tid),D=dues.reduce((s,[k,d])=>s+d,0),left=C.advanceLeft(tid);
  const [f,setF]=useState({ded:'0',useDues:true,cat:'Maintenance',desc:'',date:C.TODAY_ISO});const set=k=>v=>setF(x=>({...x,[k]:v}));
  return <View><H3 sub={`Deposit ${C.fmt(t.deposit)} \u00B7 held by ${t.depositWith==='me'?'you':C.owner(C.prop(t.property_id).owner_id).name}`}>Return deposit to {C.first(t.name)}</H3>
    <Field label="Amount kept back (0 if none)" keyboard="num" value={f.ded} onChangeText={set('ded')}/>
    {D?<View style={{marginBottom:14}}><Lbl>Unpaid bills: {C.fmt(D)} ({dues.map(([k])=>C.monthName(k)).join(', ')})</Lbl>
      <Seg options={[['yes','Take from deposit'],['no','Collect separately']]} value={f.useDues?'yes':'no'} onChange={v=>set('useDues')(v==='yes')}/></View>:null}
    {left?<T c="muted" style={{marginBottom:12}}>Advance left {C.fmt(left)} is returned with the deposit.</T>:null}
    <View style={{marginBottom:14}}><Lbl>Kept for</Lbl><Seg options={[['Maintenance','Maintenance'],['Repairs','Repairs']]} value={f.cat} onChange={set('cat')}/>
      <Field style={{marginTop:8,marginBottom:0}} placeholder="e.g. Painting" value={f.desc} onChangeText={set('desc')}/></View>
    <DateField label="Date" value={f.date} onChange={set('date')}/>
    <Line total l="Refund to tenant" r={C.fmt(A.depositRefund(tid,f.ded,f.useDues))} rc="green"/>
    <T v="small" style={{marginVertical:12}}>Money kept back is listed under Other expenses as "paid from deposit". It does not change the owner's balance.</T>
    <SheetBtns ok="Save" kind="green" onOk={()=>ctx.run(A.saveDepositReturn(tid,f))}/></View>;
}
