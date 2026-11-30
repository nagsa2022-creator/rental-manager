import React, { useState } from 'react';
import { View, TextInput, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Row, Btn, Link, Badge, Tag, Section, Line, Note, Field, Seg, Select, Check, DateField, MonthStep, MonthBar, Page, H3, SheetBtns, ListItem, Chev, Empty, Pair, Avatar, EditPage, fz } from '../ui/kit';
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
  const [f,setF]=useState({name:'',phone:'',property_id:p0,room_id:rid||firstRoom(p0),rent:'',due_day:'5',rentAdvance:false,moveIn:C.TODAY_ISO,firstMode:C.S.settings.prorate,meter:'',deposit:'',depositWith:'me',rentTo:'me',agree:false,...agreeBlank});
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
    <View style={{marginBottom:14}}><Lbl>Rent is paid to</Lbl><Seg options={[['me','Me'],['owner','Owner']]} value={f.rentTo} onChange={set('rentTo')}/></View>
    <DateField label="Move-in date" value={f.moveIn} onChange={set('moveIn')}/>
    <View style={{marginBottom:14}}>{+f.rent?<RentChoice base={+f.rent} date={f.moveIn} isIn value={f.firstMode} onChange={set('firstMode')}/>:<T v="small">Enter the rent to see the first month's amount</T>}</View>
    {f.room_id&&C.meterOf(f.room_id)?<Field label="Meter reading on move-in day (optional)" keyboard="num" placeholder="Leave empty to use last month's reading" value={f.meter} onChangeText={set('meter')}/>:null}
    <Row gap={10} align="flex-start"><Field style={{flex:1}} label="Deposit" keyboard="num" value={f.deposit} onChangeText={set('deposit')}/>
      <View style={{flex:1}}><Lbl>Who holds it?</Lbl><Seg options={[['me','Me'],['owner','Owner']]} value={f.depositWith} onChange={set('depositWith')}/></View></Row>
    <View style={{marginBottom:14}}><Lbl>Rent agreement?</Lbl><Seg options={YESNO} value={f.agree?'yes':'no'} onChange={v=>set('agree')(v==='yes')}/></View>
    {f.agree?<AgreeFields f={f} set={set}/>:null}
    {cancel?<SheetBtns ok="Move in" onOk={submit}/>:<Btn title="Move in" onPress={submit}/>}</View>;
}

const RANK={overdue:0,due:1,nobill:3,paid:4};
const rank=(tid,k)=>{const st=C.status(tid,k);return st.startsWith('partial')?(st==='partial'?2:0):RANK[st]??1;};
const FILTERS=[['all','All'],['due','Due'],['paid','Paid'],['vacant','Vacant']];
const match=(q,...xs)=>{const d=q.replace(/\D/g,'');return xs.some(x=>x&&x.toLowerCase().includes(q))||(d.length>=3&&xs.some(x=>x&&x.replace(/\D/g,'').includes(d)));};

export function Tenants({scrollRef,bottomInset}){
  const ctx=useApp(),k=C.K(),[q,setQ]=useState(''),[flt,setFlt]=useState('all'),[openVac,setOpenVac]=useState({});
  const gone=C.S.tenants.filter(t=>t.moveOut&&t.moveOut<C.TODAY_ISO),qq=q.trim().toLowerCase();
  const hit=t=>!qq||match(qq,t.name,t.phone,C.roomLabel(t.room_id));
  const past=gone.filter(t=>!t.archived&&hit(t)),arch=gone.filter(t=>t.archived&&hit(t));
  const moveIn=(pid,rid)=>{if(!C.activeProps().length)return ctx.toast('Add a property first');ctx.sheet(<View><H3>Move a tenant in</H3><MoveIn pid={pid} rid={rid}/></View>);};
  const keep=t=>{const r=rank(t.id,k);return flt==='all'||(flt==='due'&&r<3)||(flt==='paid'&&r===4);};
  const groups=C.activeProps().map(p=>{
    const ts=flt==='vacant'?[]:C.S.tenants.filter(t=>t.property_id===p.id&&C.inMonth(t,k)&&hit(t)&&keep(t)).sort((x,y)=>rank(x.id,k)-rank(y.id,k));
    const vac=flt==='all'||flt==='vacant'?C.liveRooms(p).filter(rm=>!C.occupants(rm.id,k).length&&(!qq||match(qq,C.roomLabel(rm.id)))):[];
    return {p,ts,vac};}).filter(g=>g.ts.length||g.vac.length);
  const vacRow=rm=><ListItem key={rm.id} onPress={()=>moveIn(rm.prop,rm.id)} right={<Badge b={{text:'Vacant',kind:'grey'}}/>}>
    <T v="name" c="muted">{rm.label}</T><T v="small">Tap to move a tenant in</T></ListItem>;
  return <Page scrollRef={scrollRef} bottomInset={bottomInset} fab={()=>moveIn()}>
    <MonthBar/>
    <View style={st.search}><Feather name="search" size={16} color={COL.muted}/>
      <TextInput maxFontSizeMultiplier={1.3} value={q} onChangeText={setQ} placeholder="Search name, flat or phone" placeholderTextColor={COL.muted} style={{flex:1,color:COL.text,fontSize:fz(15),paddingVertical:8}}/>
      {q?<Pressable onPress={()=>setQ('')} hitSlop={8}><Feather name="x" size={16} color={COL.muted}/></Pressable>:null}</View>
    <Seg options={FILTERS} value={flt} onChange={setFlt}/>
    {groups.map(({p,ts,vac})=>{const vs=vac.map(rm=>({id:rm.id,prop:p.id,label:p.type==='Rooms'?C.roomLabel(rm.id):'Whole property'})),show=flt==='vacant'||openVac[p.id]||(!ts.length&&vs.length===1);
      return <View key={p.id}><Section>{p.name}</Section><Card flush>
        {ts.map(t=><ListItem key={t.id} left={<Avatar name={t.name}/>} onPress={()=>ctx.go('tenant',t.id)} right={<Badge b={C.badge(t.id,k)}/>}>
          <Row justify="flex-start" style={{flexWrap:'wrap'}}><T v="name">{t.name}</T>{t.moveOut?<Tag>Moving out {C.dayMon(t.moveOut)}</Tag>:null}{C.agreeSoon(t)?<Tag c="orange">Agreement ends soon</Tag>:null}</Row>
          <T v="small">{p.type==='Rooms'?C.roomLabel(t.room_id)+' \u00B7 ':''}Rent {C.fmt(C.baseRent(t,k))}</T></ListItem>)}
        {vs.length&&!show?<ListItem onPress={()=>setOpenVac(x=>({...x,[p.id]:true}))} right={<Feather name="chevron-down" size={18} color={COL.muted}/>}>
          <T c="muted">{vs.length} vacant</T></ListItem>:null}
        {show?vs.map(vacRow):null}</Card></View>;})}
    {!groups.length?<Empty>{qq||flt!=='all'?'No match':'No tenants yet. Tap + to move one in.'}</Empty>:null}
    {flt==='all'&&past.length?<><Section>Past tenants</Section><Card flush>{past.map(t=><ListItem key={t.id} left={<Avatar name={t.name} dim/>} onPress={()=>ctx.go('tenant',t.id)}>
      <T v="name" c="muted">{t.name}</T><T v="small">{C.place(t)} {'\u00B7'} left {C.dayMonYr(t.moveOut)}</T></ListItem>)}</Card></>:null}
    {flt==='all'&&arch.length?<><Section>Archived tenants</Section><Card flush>{arch.map(t=><ListItem key={t.id} left={<Avatar name={t.name} dim/>} onPress={()=>ctx.go('tenant',t.id)}>
      <T v="name" c="muted">{t.name}</T><T v="small">{C.place(t)} {'\u00B7'} left {C.dayMonYr(t.moveOut)}</T></ListItem>)}</Card></>:null}
  </Page>;
}

const nextDue=t=>{const k=C.thisMonth(),d=C.iso(C.dueDate(t,k));return d>=C.TODAY_ISO?d:C.iso(C.dueDate(t,C.nextKey(k)));};
function MonthDetail({tid,m}){
  const ctx=useApp(),b=C.bill(tid,m),a=C.acctMonth(tid,m),pa=a.paid;
  return <View><H3 sub={C.tenant(tid).name}>{C.monthLong(m)}</H3>
    <Line l="Bill" lc="muted" r={C.fmt(b.total)}/>
    {a.cash!=null&&a.cash!==pa?<Line l="Cash received" lc="muted" r={C.fmt(a.cash)}/>:null}
    {a.applied?<Line l="Taken from advance" lc="muted" r={C.fmt(a.applied)}/>:null}
    {a.over?<Line l="Extra, added to advance" lc="muted" r={<T c="blue" style={{fontSize:15}}>{C.fmt(a.over)}</T>}/>:null}
    <Line l="Paid" lc="muted" r={<T c={pa>=b.total?'green':pa?'orange':'red'} style={{fontSize:15,fontWeight:'700'}}>{C.fmt(pa)}</T>}/>
    {pa<b.total?<Line total l="Still due" r={C.fmt(b.total-pa)} rc="red"/>:null}
    <Btn kind="outline" title="Close" onPress={ctx.closeSheet} style={{marginTop:16}}/></View>;
}

export function Tenant({params:tid,scrollRef,bottomInset}){
  const ctx=useApp(),t=C.tenant(tid);if(!t)return null;
  const o=C.owner(C.prop(t.property_id).owner_id),gone=t.moveOut&&t.moveOut<C.TODAY_ISO;
  const adv=(t.advances||[]).filter(a=>a.kind!=='deposit'),left=C.advanceLeft(tid),dr=t.depositReturn,nd=gone?null:nextDue(t);
  const delAdv=a=>ctx.ask(`Remove this ${a.amount>0?'advance':'return'} of ${C.fmt(Math.abs(a.amount))}?`,a.amount>0&&left<a.amount?'Part of this advance is already used for bills. Removing it will show those bills as unpaid again.':'The advance balance will change.','Remove',()=>ctx.run(A.delAdvance(tid,a.id)));
  const months=Object.keys(C.S.months).sort().reverse().filter(m=>C.bill(tid,m));
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    {t.archived?<Note>This tenant is archived. Tap Edit to restore.</Note>:null}
    <Card><Row justify="flex-start" gap={12}><Avatar name={t.name}/><View style={{flex:1}}><T c="muted">{C.place(t)}{gone?' \u00B7 left '+C.dayMonYr(t.moveOut):''}</T></View></Row>
      <Pair style={{marginTop:12}} a={<Btn sm kind="outline" title="Call" onPress={()=>callPhone(t.phone)}/>} b={<Btn sm kind="wa" title="WhatsApp" onPress={()=>openWhatsApp(t.phone)}/>}/></Card>
    <Card>
      <Line l="Phone" lc="muted" r={t.phone?'+'+t.phone:'Not added'}/>
      <Line l="Due day" lc="muted" r={C.ordinal(t.due_day)+(nd?' \u00B7 next '+C.fromNow(nd):'')}/>
      <Line l="Rent paid in advance" lc="muted" r={t.rentAdvance?'Yes':'No'}/>
      <Line l="Rent paid to" lc="muted" r={t.rentTo==='owner'?C.owner(C.prop(t.property_id).owner_id).name:'Me'}/>
      <Line l="Moved in" lc="muted" r={C.dayMonYr(t.moveIn)}/></Card>
    <AgreementCard t={t} gone={gone}/>
    <Card><Row><T v="name" style={{fontSize:15}}>Rent</T>{gone?null:<Link title="Change rent" onPress={()=>ctx.sheet(<ChangeRent tid={tid}/>)}/>}</Row>
      {t.rents.slice().reverse().map((r,i)=><Line key={r.from} l={'From '+C.monthLong(r.from)} lc="muted" r={<T style={{fontSize:15,fontWeight:i?'400':'700'}}>{C.fmt(r.amount)}</T>}/>)}</Card>
    <Card><T v="name" style={{fontSize:15}}>Security deposit: {C.fmt(t.deposit)}</T>
      {dr?<View><Line l={'Returned on '+C.dayMonYr(dr.date)} lc="muted" r={C.fmt(dr.refund)}/>
          {dr.dues?<Line l="Unpaid bills taken from deposit" lc="muted" r={C.fmt(dr.dues)}/>:null}
          {dr.advance?<Line l="Includes advance returned" lc="muted" r={C.fmt(dr.advance)}/>:null}
          {dr.deduction?<Line l={'Kept for '+dr.desc} lc="muted" r={C.fmt(dr.deduction)}/>:null}</View>
        :<View><Line l="Held by" lc="muted" r={t.depositWith==='me'?'You':o.name}/>
          {t.moveOut?<View style={{marginTop:8}}><Btn kind="outline" title="Return deposit" onPress={()=>ctx.sheet(<ReturnDeposit tid={tid}/>)}/></View>:null}</View>}</Card>
    <Card><Row><T v="name" style={{fontSize:15}}>Advance</T>{gone?null:<Link title="+ Add advance" onPress={()=>ctx.sheet(<Advance tid={tid} sign={1}/>)}/>}</Row>
      <Line l="Advance left" lc="muted" r={<T c={left>0?'green':null} style={{fontWeight:'700',fontSize:15}}>{C.fmt(left)}</T>}/>
      <T v="small">Used automatically for the next bills.</T>
      {adv.slice().reverse().map(a=><Line key={a.id} l={`${a.amount>0?'Received':'Returned'} ${C.dayMonYr(a.date)}${a.note?' \u00B7 '+a.note:''}`} lc="muted"
        r={<Row gap={10}><T style={{fontSize:15}}>{C.fmt(Math.abs(a.amount))}</T><Link title="Remove" onPress={()=>delAdv(a)}/></Row>}/>)}
      {left>0&&!dr?<View style={{marginTop:10}}><Btn kind="outline" title="Return advance" onPress={()=>ctx.sheet(<Advance tid={tid} sign={-1}/>)}/></View>:null}</Card>
    {!t.moveOut?<Btn kind="danger" title="Move out" onPress={()=>ctx.sheet(<MoveOut tid={tid}/>)}/>
      :!gone?<Note>Moving out on {C.dayMonYr(t.moveOut)}. <T c="blue" style={{fontSize:13}} onPress={()=>ctx.ask('Cancel the move out?',`${t.name} will stay as a current tenant.`,'Yes, cancel move out',()=>ctx.run(A.cancelMoveOut(tid)),'primary')}>Cancel move out</T></Note>:null}
    <Section>Payment history</Section>
    <Card flush>{months.length?months.map(m=>{const b=C.bill(tid,m),pa=C.acctMonth(tid,m).paid;
      return <ListItem key={m} onPress={()=>ctx.sheet(<MonthDetail tid={tid} m={m}/>)} right={<Row gap={8}><View style={{alignItems:'flex-end'}}>
          <T style={{fontWeight:'700'}} c={pa>=b.total?'green':pa?'orange':'red'}>{C.fmt(pa)}</T><T v="small">{pa>=b.total?'Paid':C.fmt(b.total-pa)+' due'}</T></View><Chev/></Row>}>
        <T>{C.monthLong(m)}</T><T v="small">Bill {C.fmt(b.total)}</T></ListItem>;})
      :<Empty>No bills yet</Empty>}</Card>
  </Page>;
}

export function TenantEdit({params:tid,scrollRef,bottomInset}){
  const ctx=useApp(),t=C.tenant(tid);
  const init=useState(()=>t&&{name:t.name,phone:t.phone?'+'+t.phone:'',due_day:String(t.due_day),rentAdvance:!!t.rentAdvance,room_id:t.room_id,depositWith:t.depositWith,rentTo:t.rentTo||'me'})[0];
  const [f,setF]=useState(init),[err,setErr]=useState({});
  if(!t)return null;
  const set=k=>v=>{setF(x=>({...x,[k]:v}));setErr({});};
  const gone=t.moveOut&&t.moveOut<C.TODAY_ISO,o=C.owner(C.prop(t.property_id).owner_id);
  const dirty=Object.keys(init).some(k=>init[k]!==f[k]);
  const save=()=>{const r=A.saveTenant(tid,f);if(!r.ok)return setErr({[r.field]:r.msg});ctx.run(r);};
  const archive=()=>{if(!gone)return ctx.toast('You can archive a tenant after they move out.');ctx.run(A.archiveTenant(tid,!t.archived),{back:1});};
  const del=()=>{if(!A.canDeleteTenant(tid))return gone&&!t.archived?ctx.ask(`Archive ${C.first(t.name)} instead?`,'This tenant has bills or payments, so they can\'t be deleted. Archiving hides them and keeps their history.','Archive',()=>ctx.run(A.archiveTenant(tid,true),{back:1}),'primary'):ctx.toast('This tenant has bills or payments. Archive them after they move out.');
    ctx.ask(`Delete ${t.name}?`,'This tenant will be removed completely. Use it if they were added by mistake.','Delete',()=>ctx.run(A.deleteTenant(tid),{back:2}));};
  return <EditPage dirty={dirty} onSave={save} scrollRef={scrollRef} bottomInset={bottomInset}>
    <Field label="Name" value={f.name} onChangeText={set('name')} error={err.name}/>
    <Pair a={<Field label="Phone" keyboard="phone" value={f.phone} onChangeText={set('phone')} error={err.phone}/>}
      b={<Field label="Due day (1 to 28)" keyboard="num" value={f.due_day} onChangeText={set('due_day')} error={err.due_day}/>}/>
    <Check plain checked={f.rentAdvance} onToggle={()=>set('rentAdvance')(!f.rentAdvance)} label="Rent paid in advance" sub="Paying on the due day covers the current month"/>
    <View style={{marginBottom:20}}><Lbl>Rent is paid to</Lbl><Seg options={[['me','Me'],['owner',C.first(o.name)]]} value={f.rentTo} onChange={set('rentTo')}/></View>
    {!gone&&C.prop(t.property_id).type==='Rooms'?<Select label="Flat or room" options={roomOptions(t.property_id)} value={f.room_id} onChange={set('room_id')}/>:null}
    {err.room_id?<T c="red" style={{fontSize:12,marginTop:-10,marginBottom:14}}>{err.room_id}</T>:null}
    {!t.depositReturn?<View style={{marginBottom:20}}><Lbl>Who holds the deposit?</Lbl><Seg options={[['me','Me'],['owner',C.first(o.name)]]} value={f.depositWith} onChange={set('depositWith')}/></View>:null}
    <Pair a={<Btn kind={t.archived?'outline':'danger'} title={t.archived?'Restore':'Archive'} onPress={archive}/>}
      b={<Btn kind="danger" title="Delete" onPress={del}/>}/>
  </EditPage>;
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
  const [f,setF]=useState({amt:sign<0?String(left):'',date:C.TODAY_ISO,note:'',to:'me'});const set=k=>v=>setF(x=>({...x,[k]:v}));
  return <View>{sign>0?<H3 sub="Money paid before the bill. It is used automatically for the next bills.">Advance from {C.first(t.name)}</H3>:<H3 sub={'Advance left: '+C.fmt(left)}>Return advance to {C.first(t.name)}</H3>}
    <Field label={sign>0?'Amount':'Amount returned'} keyboard="num" value={f.amt} onChangeText={set('amt')}/>
    {sign>0&&+f.amt?<T v="small" style={{marginTop:-6,marginBottom:12}}>About {(+f.amt/r).toFixed(1)} months of rent ({C.fmt(r)})</T>:null}
    <DateField label={sign>0?'Date received':'Date'} value={f.date} onChange={set('date')}/>
    <Field label="Note (optional)" placeholder={sign>0?'e.g. 3 months rent, Cash':''} value={f.note} onChangeText={set('note')}/>
    {t.rentTo==='owner'?<View style={{marginBottom:14}}><Lbl>{sign>0?'Received by':'Returned by'}</Lbl><Seg options={[['me','Me'],['owner',C.first(C.owner(C.prop(t.property_id).owner_id).name)]]} value={f.to} onChange={set('to')}/></View>:null}
    <SheetBtns ok={sign>0?'Save advance':'Save'} kind={sign>0?'green':'primary'} onOk={()=>ctx.run(A.saveAdvance(tid,sign,f.amt,f.date,f.note,t.rentTo==='owner'?f.to:'me'))}/></View>;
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
  const sk=C.unbilledSkips(t.property_id);
  return <View><H3 sub={C.place(t)}>Move out {t.name}</H3>
    {sk.length?<Note>Readings for {sk.map(C.monthName).join(' and ')} were skipped and are not billed yet. Enter this month's readings before {C.first(t.name)} leaves, so that electricity is charged.</Note>:null}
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

const st=StyleSheet.create({search:{flexDirection:'row',alignItems:'center',gap:8,borderWidth:1,borderColor:COL.border,borderRadius:10,paddingHorizontal:12,marginBottom:10,backgroundColor:COL.card}});
