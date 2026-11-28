import React, { useState } from 'react';
import { View } from 'react-native';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Row, Btn, Link, Badge, Section, Line, Field, EditField, Seg, Select, KV, MonthBar, Page, H3, SheetBtns, ListItem, Chev } from '../ui/kit';
import { moveProp } from './Owners';
import { MoveIn } from './Tenants';

const Lbl=({children})=><T style={{fontSize:13,color:COL.sec,marginBottom:6}}>{children}</T>;
const TYPES=[['Flat','Complete single unit'],['Rooms','Multiple flats/rooms']];
const RENT=[['whole','Whole flat'],['rooms','By rooms']];
const METERS=[['shared','One meter for the flat'],['rooms','Each room has a meter']];
const flatKind=f=>!f.byRooms?'Rented as a whole':f.roomMeters?'Rented by rooms \u00B7 each room has its own meter':'Rented by rooms \u00B7 rooms share one meter (split equally)';

function FlatFields({f,set}){
  return <View>
    <Field label="Flat name" placeholder="e.g. Ground floor" value={f.name} onChangeText={set('name')}/>
    <View style={{marginBottom:14}}><Lbl>Rented as</Lbl><Seg options={RENT} value={f.byRooms?'rooms':'whole'} onChange={v=>set('byRooms')(v==='rooms')}/></View>
    {f.byRooms?<><Field label="Rooms (comma separated)" placeholder="e.g. Room A, Room B" value={f.rooms} onChangeText={set('rooms')}/>
      <View style={{marginBottom:6}}><Lbl>Electricity meters</Lbl><Seg options={METERS} value={f.roomMeters?'rooms':'shared'} onChange={v=>set('roomMeters')(v==='rooms')}/></View>
      <T v="small" style={{marginBottom:14}}>{f.roomMeters?"The flat's share is split by each room's meter reading.":"The flat's share is split equally between the rooms that have tenants."}</T></>:null}
  </View>;
}
const blankFlat=()=>({name:'',byRooms:false,roomMeters:false,rooms:''});

export function PropertyForm({onDone,cancel=true}){
  const ctx=useApp();
  const [f,setF]=useState({name:'',owner_id:C.activeOwners()[0]?.id,type:'Flat',flats:[blankFlat()],method:'split',rate:'',main:''});const set=k=>v=>setF(x=>({...x,[k]:v}));
  const setFlat=i=>k=>v=>setF(x=>({...x,flats:x.flats.map((fl,j)=>j===i?{...fl,[k]:v}:fl)}));
  if(!f.owner_id)return <T c="muted">Add an owner first.</T>;
  const submit=()=>{const r=ctx.run(A.addProp(f),{close:cancel});if(r.ok)onDone?onDone(r.id):ctx.go('property',r.id);};
  return <View>
    <Field label="Property name" placeholder="e.g. Lake View" value={f.name} onChangeText={set('name')}/>
    <Select label="Owner" options={C.activeOwners().map(o=>[o.id,o.name])} value={f.owner_id} onChange={set('owner_id')}/>
    <View style={{marginBottom:14}}><Lbl>Property type</Lbl><Seg options={TYPES} value={f.type} onChange={set('type')}/></View>
    {f.type==='Rooms'?<View style={{marginBottom:8}}>
      {f.flats.map((fl,i)=><Card key={i} style={{marginBottom:10}}>
        <Row style={{marginBottom:10}}><T v="name">Flat {i+1}</T>{f.flats.length>1?<Link title="Remove" onPress={()=>setF(x=>({...x,flats:x.flats.filter((_,j)=>j!==i)}))}/>:null}</Row>
        <FlatFields f={fl} set={setFlat(i)}/></Card>)}
      <Link title="+ Add another flat" onPress={()=>setF(x=>({...x,flats:[...x.flats,blankFlat()]}))}/></View>:null}
    <View style={{marginBottom:6,marginTop:8}}><Lbl>How is electricity charged?</Lbl><Seg options={Object.entries(C.METHOD_SHORT)} value={f.method} onChange={set('method')}/></View>
    <T v="small" style={{marginBottom:14}}>{A.METHOD_HELP[f.method]}</T>
    {f.method==='rate'?<Field label="Rate per unit" keyboard="num" placeholder="e.g. 7" value={f.rate} onChangeText={set('rate')}/>:null}
    {f.method!=='none'?<Field label="Main meter reading today" keyboard="num" placeholder="e.g. 5000" value={f.main} onChangeText={set('main')}/>:null}
    <T v="small" style={{marginBottom:12}}>You can set each sub-meter's starting reading on the property page.</T>
    {cancel?<SheetBtns ok="Add property" onOk={submit}/>:<Btn title="Add property" onPress={submit}/>}</View>;
}

export function Properties({scrollRef,bottomInset}){
  const ctx=useApp(),k=C.K(),arch=C.S.properties.filter(p=>p.archived);
  const add=()=>{if(!C.activeOwners().length)return ctx.toast('Add an owner first');ctx.sheet(<View><H3>Add property</H3><PropertyForm/></View>);};
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <MonthBar/>
    {C.activeProps().map(p=><Card key={p.id} onPress={()=>ctx.go('property',p.id)}>
      <Row><View style={{flex:1}}><T v="name">{p.name}</T><T v="small">{p.type==='Rooms'?`${(p.flats||[]).filter(f=>!f.archived).length} flats`:'Single unit'} {'\u00B7'} {C.owner(p.owner_id)?.name} {'\u00B7'} {C.METHOD_SHORT[p.method]}</T></View><Chev/></Row>
      <KV s={C.propMonth(p.id,k)}/></Card>)}
    {arch.length?<><Section>Archived</Section><Card flush>{arch.map(p=><ListItem key={p.id} onPress={()=>ctx.go('property',p.id)}><T c="muted">{p.name}</T></ListItem>)}</Card></>:null}
    <Btn kind="outline" title="+ Add property" onPress={add}/>
  </Page>;
}

// One meter's starting reading, with the meter-replaced link. Locked once readings exist.
function MeterStart({m,saved}){
  const ctx=useApp(),hist=Object.values(C.S.months).some(x=>x.meter&&x.meter[m.id]!=null);
  return <Row gap={10} align="flex-end" style={{marginTop:8}}>
    <EditField style={{flex:1,marginBottom:0}} label="Starting meter reading" keyboard="num" value={m.start} editable={!hist} onSave={v=>{m.start=+v;saved();}}/>
    <View style={{paddingBottom:12}}><Link title="Meter replaced?" onPress={()=>ctx.sheet(<ReplaceMeter rid={m.id}/>)}/></View></Row>;
}
const Who=({rm,k})=>{const occ=C.occupants(rm.id,k);return occ.length?<T v="small">{occ.map(t=>t.name).join(', ')}</T>:<Badge b={{text:'Vacant',kind:'grey'}}/>;};
// Archive when it has history, delete when it was never used.
function PlaceActions({id,isFlat,name,hist,archived,pid}){
  const ctx=useApp();
  if(archived)return <Link title="Restore" onPress={()=>ctx.run(A.archivePlace(id,isFlat,false))}/>;
  return hist?<Link title="Archive" onPress={()=>{const t=isFlat?'flat':'room';ctx.ask(`Archive ${name}?`,`The ${t} is hidden and not charged. Its history is kept and you can restore it later.`,`Archive ${t}`,()=>ctx.run(A.archivePlace(id,isFlat,true)));}}/>
    :<Link title="Delete" style={{color:COL.danger}} onPress={()=>ctx.ask(`Delete ${name}?`,'It will be removed completely.','Delete',()=>ctx.run(isFlat?A.deleteFlat(id):A.removeRoom(pid,id)))}/>;
}
function FlatCard({p,f,k,saved}){
  const ctx=useApp(),rooms=p.rooms.filter(r=>r.flat_id===f.id),live=rooms.filter(r=>!r.archived),off=!!f.archived;
  const meter=!f.byRooms?rooms[0]||null:!f.roomMeters?f:null;
  return <View style={{paddingVertical:14,borderTopWidth:1,borderTopColor:COL.border,marginTop:10,opacity:off?0.55:1}}>
    <Row><View style={{flex:1}}><T style={{fontWeight:'700',fontSize:15}}>{f.name}</T><T v="small">{off?'Archived':flatKind(f)}</T></View>
      {!f.byRooms&&!off&&rooms[0]?<Who rm={rooms[0]} k={k}/>:null}</Row>
    {off?<View style={{marginTop:8}}><PlaceActions id={f.id} isFlat name={f.name} archived/></View>:<>
      <EditField style={{marginTop:10,marginBottom:0}} label="Flat name" value={f.name} onSave={v=>ctx.run(A.renameFlat(f.id,v))}/>
      {meter&&p.method!=='none'&&p.method!=='whole'?<MeterStart m={meter} saved={saved}/>:null}
      {f.byRooms?<View style={{marginTop:12,paddingLeft:12,borderLeftWidth:2,borderLeftColor:COL.border}}>
        {live.map(rm=><View key={rm.id} style={{paddingVertical:10}}>
          <Row><T style={{fontWeight:'600'}}>{rm.name}</T><Who rm={rm} k={k}/></Row>
          <EditField style={{marginTop:8,marginBottom:0}} label="Room name" value={rm.name} onSave={v=>{if(!v.trim())return;rm.name=v.trim();saved();}}/>
          {f.roomMeters&&p.method!=='none'&&p.method!=='whole'?<MeterStart m={rm} saved={saved}/>:null}
          <Row justify="flex-start" gap={18} style={{marginTop:10}}>
            {C.occupants(rm.id,k).length?null:<Link title="+ Move a tenant in" onPress={()=>ctx.sheet(<MoveIn pid={p.id} rid={rm.id}/>)}/>}
            <PlaceActions id={rm.id} name={rm.name} hist={A.roomHasHistory(rm.id)} pid={p.id}/></Row></View>)}
        {rooms.filter(r=>r.archived).map(rm=><Row key={rm.id} style={{paddingVertical:8,opacity:0.55}}><T>{rm.name} (archived)</T><PlaceActions id={rm.id} name={rm.name} archived/></Row>)}
        <Link title={'+ Add room to '+f.name} onPress={()=>ctx.sheet(<AddRoom pid={p.id} f={f}/>)}/></View>:null}
      <Row justify="flex-start" gap={18} style={{marginTop:12}}>
        {!f.byRooms&&rooms[0]&&!C.occupants(rooms[0].id,k).length?<Link title="+ Move a tenant in" onPress={()=>ctx.sheet(<MoveIn pid={p.id} rid={rooms[0].id}/>)}/>:null}
        <PlaceActions id={f.id} isFlat name={f.name} hist={A.flatHasHistory(f.id)}/></Row></>}
  </View>;
}

export function Property({params:pid,scrollRef,bottomInset}){
  const ctx=useApp(),p=C.prop(pid);if(!p)return null;
  const k=C.K(),nowK=C.thisMonth();
  const saved=msg=>{ctx.persist();ctx.refresh();ctx.toast(msg||'Saved');};
  const mainLocked=Object.values(C.S.months).some(m=>m.main&&m.main[pid]!=null);
  const archive=()=>{const c=A.archiveProp(pid);if(!c.ok)return ctx.toast(c.msg);
    ctx.ask(`Archive ${p.name}?`,'It will be hidden from the monthly steps. History and reports are kept, and you can restore it later.','Archive property',()=>ctx.run(A.doArchiveProp(pid)));};
  const single=p.type!=='Rooms',unit=C.liveRooms(p)[0]||p.rooms[0];
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <MonthBar/>
    <Card><T v="name" style={{fontSize:15}}>{C.MONTHS[C.cur.m]} status</T><KV s={C.propMonth(pid,k)}/>
      <View style={{marginTop:12}}>{C.tenantsIn(pid,k).map(t=><Line key={t.id} onPress={()=>ctx.go('tenant',t.id)} l={<T style={{fontSize:15}}>{t.name} <T v="small">{single?'':C.roomLabel(t.room_id)}</T></T>} r={<Badge b={C.badge(t.id,k)}/>}/>)}
        {!C.tenantsIn(pid,k).length?<T v="small">No tenants this month</T>:null}</View></Card>
    <Card><T v="name" style={{fontSize:15,marginBottom:10}}>Settings</T>
      <EditField label="Name" value={p.name} onSave={v=>{if(!v.trim())return;p.name=v.trim();saved();}}/>
      <Select label="Owner" options={C.activeOwners().map(o=>[o.id,o.name])} value={p.owner_id} onChange={oid=>moveProp(ctx,pid,oid,'Change owner')}/>
      <View style={{marginBottom:14}}><Lbl>Property type</Lbl><Seg options={TYPES} value={single?'Flat':'Rooms'} onChange={v=>ctx.run(A.setType(pid,v))}/></View>
      <View style={{marginBottom:14}}><Lbl>How is electricity charged?</Lbl><Seg options={Object.entries(C.METHOD_SHORT)} value={p.method} onChange={m=>ctx.run(A.setMethod(pid,m))}/>
        <T c="muted" style={{marginTop:8}}>{A.METHOD_HELP[p.method]}</T></View>
      {p.method==='rate'?<EditField label={'Rate (\u20B9 per unit)'} keyboard="num" value={p.rate} onSave={v=>{p.rate=+v;saved('Rate saved. Applies to months you save from now.');}}/>:null}
      {p.method!=='none'?<EditField label="Main meter starting reading" keyboard="num" value={p.mainStart} editable={!mainLocked} onSave={v=>{p.mainStart=+v;saved();}} style={{marginBottom:0}}/>:null}</Card>
    {single&&unit?<Card><Row><T v="name" style={{fontSize:15}}>Meter and tenant</T><Who rm={unit} k={nowK}/></Row>
        {p.method!=='none'&&p.method!=='whole'?<MeterStart m={unit} saved={saved}/>:null}
        {C.occupants(unit.id,nowK).length?null:<View style={{marginTop:12}}><Link title="+ Move a tenant in" onPress={()=>ctx.sheet(<MoveIn pid={pid} rid={unit.id}/>)}/></View>}</Card>
      :<Card><Row><T v="name" style={{fontSize:15}}>Flats and rooms</T><Link title="+ Add flat" onPress={()=>ctx.sheet(<AddFlat pid={pid}/>)}/></Row>
        {(p.flats||[]).slice().sort((a,b)=>!!a.archived-!!b.archived).map(f=><FlatCard key={f.id} p={p} f={f} k={nowK} saved={saved}/>)}</Card>}
    {p.archived?<Btn kind="outline" title="Restore property" onPress={()=>{p.archived=false;saved('Property restored');}}/>
      :<><Btn kind="danger" title="Archive property" onPress={archive}/><T v="small" style={{textAlign:'center',marginTop:6}}>Hidden from monthly steps. History and reports are kept.</T></>}
    {A.propHasHistory(pid)?null:<View style={{marginTop:14}}><Btn kind="danger" title="Delete property" onPress={()=>ctx.ask(`Delete ${p.name}?`,'It has never been used, so it will be removed completely.','Delete property',()=>ctx.run(A.deleteProp(pid)))}/></View>}
  </Page>;
}
function AddFlat({pid}){
  const ctx=useApp();const [f,setF]=useState({...blankFlat(),start:''});const set=k=>v=>setF(x=>({...x,[k]:v}));
  return <View><H3>Add flat</H3><FlatFields f={f} set={set}/>
    {!f.byRooms||!f.roomMeters?<Field label="Its meter reading today" keyboard="num" placeholder="e.g. 1200" value={f.start} onChangeText={set('start')}/>:null}
    <SheetBtns ok="Add flat" onOk={()=>ctx.run(A.addFlat(pid,f))}/></View>;
}
function AddRoom({pid,f}){
  const ctx=useApp();const [n,setN]=useState(''),[s,setS]=useState('');
  return <View><H3 sub={f.roomMeters?null:'Rooms in this flat share its meter equally.'}>Add room to {f.name}</H3><Field label="Room name" placeholder="e.g. Room C" value={n} onChangeText={setN}/>
    {f.roomMeters?<Field label="Its meter reading today" keyboard="num" placeholder="e.g. 1200" value={s} onChangeText={setS}/>:null}
    <SheetBtns ok="Add room" onOk={()=>ctx.run(A.addRoom(pid,n,s,f.id))}/></View>;
}
function ReplaceMeter({rid}){
  const ctx=useApp(),k=C.openMonth(C.roomProp(rid).id),m=C.room(rid)||C.flat(rid);const [o,setO]=useState(''),[n,setN]=useState('');
  return <View><H3 sub="So units are not counted wrongly">{m.name}: meter replaced</H3>
    <Field label="Old meter: final reading" keyboard="num" placeholder={'Last: '+C.meterOpen(rid,k)} value={o} onChangeText={setO}/>
    <Field label="New meter: starting reading" keyboard="num" placeholder="e.g. 0" value={n} onChangeText={setN}/>
    <T v="small" style={{marginBottom:12}}>Units on the old meter this month are added to the new meter's units.</T>
    <SheetBtns ok="Save" onOk={()=>ctx.run(A.replaceMeter(rid,o,n))}/></View>;
}
