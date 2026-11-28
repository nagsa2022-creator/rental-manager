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
const TYPES=[['Flat','Single flat'],['Rooms','Rooms or flats']];

export function PropertyForm({onDone,cancel=true}){
  const ctx=useApp();
  const [f,setF]=useState({name:'',owner_id:C.activeOwners()[0]?.id,type:'Rooms',rooms:'',method:'split',rate:'',main:''});const set=k=>v=>setF(x=>({...x,[k]:v}));
  if(!f.owner_id)return <T c="muted">Add an owner first.</T>;
  const submit=()=>{const r=ctx.run(A.addProp(f),{close:cancel});if(r.ok)onDone?onDone(r.id):ctx.go('property',r.id);};
  return <View>
    <Field label="Property name" placeholder="e.g. Lake View" value={f.name} onChangeText={set('name')}/>
    <Select label="Owner" options={C.activeOwners().map(o=>[o.id,o.name])} value={f.owner_id} onChange={set('owner_id')}/>
    <View style={{marginBottom:14}}><Lbl>Type</Lbl><Seg options={TYPES} value={f.type} onChange={set('type')}/></View>
    {f.type==='Rooms'?<Field label="Rooms or flats (comma separated)" placeholder="e.g. Flat 1, Flat 2" value={f.rooms} onChangeText={set('rooms')}/>:null}
    <View style={{marginBottom:6}}><Lbl>How is electricity charged?</Lbl><Seg options={Object.entries(C.METHOD_SHORT)} value={f.method} onChange={set('method')}/></View>
    <T v="small" style={{marginBottom:14}}>{A.METHOD_HELP[f.method]}</T>
    {f.method==='rate'?<Field label="Rate per unit" keyboard="num" placeholder="e.g. 7" value={f.rate} onChangeText={set('rate')}/>:null}
    {f.method!=='none'?<Field label="Main meter reading today" keyboard="num" placeholder="e.g. 5000" value={f.main} onChangeText={set('main')}/>:null}
    <T v="small" style={{marginBottom:12}}>You can set each room's starting meter reading on the property page.</T>
    {cancel?<SheetBtns ok="Add property" onOk={submit}/>:<Btn title="Add property" onPress={submit}/>}</View>;
}

export function Properties({scrollRef,bottomInset}){
  const ctx=useApp(),k=C.K(),arch=C.S.properties.filter(p=>p.archived);
  const add=()=>{if(!C.activeOwners().length)return ctx.toast('Add an owner first');ctx.sheet(<View><H3>Add property</H3><PropertyForm/></View>);};
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <MonthBar/>
    {C.activeProps().map(p=><Card key={p.id} onPress={()=>ctx.go('property',p.id)}>
      <Row><View style={{flex:1}}><T v="name">{p.name}</T><T v="small">{p.type} {'\u00B7'} {C.owner(p.owner_id)?.name} {'\u00B7'} {C.METHOD_SHORT[p.method]}</T></View><Chev/></Row>
      <KV s={C.propMonth(p.id,k)}/></Card>)}
    {arch.length?<><Section>Archived</Section><Card flush>{arch.map(p=><ListItem key={p.id} onPress={()=>ctx.go('property',p.id)}><T c="muted">{p.name}</T></ListItem>)}</Card></>:null}
    <Btn kind="outline" title="+ Add property" onPress={add}/>
  </Page>;
}

export function Property({params:pid,scrollRef,bottomInset}){
  const ctx=useApp(),p=C.prop(pid);if(!p)return null;
  const k=C.K(),nowK=C.thisMonth();
  const saved=msg=>{ctx.persist();ctx.refresh();ctx.toast(msg||'Saved');};
  const mainLocked=Object.values(C.S.months).some(m=>m.main&&m.main[pid]!=null);
  const archive=()=>{const c=A.archiveProp(pid);if(!c.ok)return ctx.toast(c.msg);
    ctx.ask(`Archive ${p.name}?`,'It will be hidden from the monthly steps. History and reports are kept, and you can restore it later.','Archive property',()=>ctx.run(A.doArchiveProp(pid)));};
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <MonthBar/>
    <Card><T v="name" style={{fontSize:15}}>{C.MONTHS[C.cur.m]} status</T><KV s={C.propMonth(pid,k)}/>
      <View style={{marginTop:12}}>{C.tenantsIn(pid,k).map(t=><Line key={t.id} onPress={()=>ctx.go('tenant',t.id)} l={<T style={{fontSize:15}}>{t.name} <T v="small">{C.room(t.room_id)?.name}</T></T>} r={<Badge b={C.badge(t.id,k)}/>}/>)}
        {!C.tenantsIn(pid,k).length?<T v="small">No tenants this month</T>:null}</View></Card>
    <Card><T v="name" style={{fontSize:15,marginBottom:10}}>Settings</T>
      <EditField label="Name" value={p.name} onSave={v=>{if(!v.trim())return;p.name=v.trim();saved();}}/>
      <Select label="Owner" options={C.activeOwners().map(o=>[o.id,o.name])} value={p.owner_id} onChange={oid=>moveProp(ctx,pid,oid,'Change owner')}/>
      <View style={{marginBottom:14}}><Lbl>Type</Lbl><Seg options={TYPES} value={p.type} onChange={v=>{p.type=v;ctx.persist();ctx.refresh();}}/></View>
      <View style={{marginBottom:14}}><Lbl>How is electricity charged?</Lbl><Seg options={Object.entries(C.METHOD_SHORT)} value={p.method} onChange={m=>ctx.run(A.setMethod(pid,m))}/>
        <T c="muted" style={{marginTop:8}}>{A.METHOD_HELP[p.method]}</T></View>
      {p.method==='rate'?<EditField label={'Rate (\u20B9 per unit)'} keyboard="num" value={p.rate} onSave={v=>{p.rate=+v;saved('Rate saved. Applies to months you save from now.');}}/>:null}
      {p.method!=='none'?<EditField label="Main meter starting reading" keyboard="num" value={p.mainStart} editable={!mainLocked} onSave={v=>{p.mainStart=+v;saved();}} style={{marginBottom:0}}/>:null}</Card>
    <Card><Row><T v="name" style={{fontSize:15}}>Rooms and meters</T><Link title="+ Add room" onPress={()=>ctx.sheet(<AddRoom pid={pid}/>)}/></Row>
      {p.rooms.map(rm=>{const occ=C.occupants(rm.id,nowK),hist=A.roomHasHistory(rm.id);
        return <View key={rm.id} style={{paddingVertical:14,borderTopWidth:1,borderTopColor:COL.border,marginTop:10}}>
          <Row><T style={{fontWeight:'600'}}>{rm.name}</T>{occ.length?<T v="small">{occ.map(t=>t.name).join(', ')}</T>:<Badge b={{text:'Vacant',kind:'grey'}}/>}</Row>
          <Row gap={10} align="flex-end" style={{marginTop:8}}>
            <EditField style={{flex:1,marginBottom:0}} label="Starting meter reading" keyboard="num" value={rm.start} editable={!hist} onSave={v=>{rm.start=+v;saved();}}/>
            {hist?null:<Btn sm kind="danger" title="Remove" onPress={()=>ctx.ask(`Remove ${rm.name}?`,`It will be removed from ${p.name}.`,'Remove room',()=>ctx.run(A.removeRoom(pid,rm.id)))}/>}</Row>
          <Row style={{marginTop:10}}><Link title="Meter replaced?" onPress={()=>ctx.sheet(<ReplaceMeter rid={rm.id}/>)}/>
            {occ.length?null:<Link title="+ Move a tenant in" onPress={()=>ctx.sheet(<MoveIn pid={pid} rid={rm.id}/>)}/>}</Row></View>;})}</Card>
    {p.archived?<Btn kind="outline" title="Restore property" onPress={()=>{p.archived=false;saved('Property restored');}}/>
      :<><Btn kind="danger" title="Archive property" onPress={archive}/><T v="small" style={{textAlign:'center',marginTop:6}}>Hidden from monthly steps. History and reports are kept.</T></>}
  </Page>;
}
function AddRoom({pid}){
  const ctx=useApp();const [n,setN]=useState(''),[s,setS]=useState('');
  return <View><H3>Add room or flat</H3><Field label="Name" placeholder="e.g. Room 4" value={n} onChangeText={setN}/>
    <Field label="Its meter reading today" keyboard="num" placeholder="e.g. 1200" value={s} onChangeText={setS}/>
    <SheetBtns ok="Add" onOk={()=>ctx.run(A.addRoom(pid,n,s))}/></View>;
}
function ReplaceMeter({rid}){
  const ctx=useApp(),k=C.openMonth(C.roomProp(rid).id);const [o,setO]=useState(''),[n,setN]=useState('');
  return <View><H3 sub="So units are not counted wrongly">{C.room(rid).name}: meter replaced</H3>
    <Field label="Old meter: final reading" keyboard="num" placeholder={'Last: '+C.meterOpen(rid,k)} value={o} onChangeText={setO}/>
    <Field label="New meter: starting reading" keyboard="num" placeholder="e.g. 0" value={n} onChangeText={setN}/>
    <T v="small" style={{marginBottom:12}}>Units on the old meter this month are added to the new meter's units.</T>
    <SheetBtns ok="Save" onOk={()=>ctx.run(A.replaceMeter(rid,o,n))}/></View>;
}
