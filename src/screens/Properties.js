import React, { useState } from 'react';
import { View } from 'react-native';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Row, Btn, Gap, Link, Badge, Section, Line, Field, EditField, Seg, Select, KV, MonthBar, Page, H3, SheetBtns, ListItem, Chev } from '../ui/kit';
import { moveProp } from './Owners';
import { MoveIn } from './Tenants';

const Lbl=({children})=><T style={{fontSize:13,color:COL.sec,marginBottom:6}}>{children}</T>;
const TYPES=[['Flat','Single unit'],['Rooms','Multiple units']];
const YESNO=[['yes','Yes'],['no','No']];
const KIND={floor:'Floor',flat:'Flat',room:'Room'};
const METER_OPTS=[['main','Main meter'],['sub','Sub-meter'],['none','No meter']];
const METER_HELP={main:'It gets its own electricity bill from the board.',sub:'Its units are read from its own sub-meter.',none:'No meter. It shares the units left over after the sub-meters, or uses the meters inside it.'};
export const usesMeters=m=>m==='split'||m==='rate';

export function PropertyForm({onDone,cancel=true}){
  const ctx=useApp();
  const [f,setF]=useState({name:'',owner_id:C.activeOwners()[0]?.id,type:'Flat',method:'split',rate:'',main:'',common:false,commonStart:''});const set=k=>v=>setF(x=>({...x,[k]:v}));
  if(!f.owner_id)return <T c="muted">Add an owner first.</T>;
  const multi=f.type==='Rooms';
  const submit=()=>{const r=ctx.run(A.addProp({...f,common:multi&&usesMeters(f.method)&&f.common}),{close:cancel});if(r.ok)onDone?onDone(r.id):ctx.go('property',r.id);};
  return <View>
    <Field label="Property name" placeholder="e.g. Lake View" value={f.name} onChangeText={set('name')}/>
    <Select label="Owner" options={C.activeOwners().map(o=>[o.id,o.name])} value={f.owner_id} onChange={set('owner_id')}/>
    <View style={{marginBottom:14}}><Lbl>Property type</Lbl><Seg options={TYPES} value={f.type} onChange={set('type')}/></View>
    <View style={{marginBottom:6}}><Lbl>How is electricity charged?</Lbl><Seg options={Object.entries(C.METHOD_SHORT)} value={f.method} onChange={set('method')}/></View>
    <T v="small" style={{marginBottom:14}}>{A.METHOD_HELP[f.method]}</T>
    {f.method==='rate'?<Field label="Rate per unit" keyboard="num" placeholder="e.g. 7" value={f.rate} onChangeText={set('rate')}/>:null}
    {f.method!=='none'?<Field label="Main meter reading today" keyboard="num" placeholder="e.g. 5000" value={f.main} onChangeText={set('main')}/>:null}
    {multi&&usesMeters(f.method)?<View style={{marginBottom:14}}><Lbl>Common area sub-meter?</Lbl><Seg options={YESNO} value={f.common?'yes':'no'} onChange={v=>set('common')(v==='yes')}/></View>:null}
    {multi&&usesMeters(f.method)&&f.common?<Field label="Common area meter reading today" keyboard="num" placeholder="e.g. 300" value={f.commonStart} onChangeText={set('commonStart')}/>:null}
    <T v="small" style={{marginBottom:12}}>{multi?'After adding, add its floors, flats and rooms on the property page.':"You can set the sub-meter's starting reading on the property page."}</T>
    {cancel?<SheetBtns ok="Add property" onOk={submit}/>:<Btn title="Add property" onPress={submit}/>}</View>;
}

export function Properties({scrollRef,bottomInset}){
  const ctx=useApp(),k=C.K(),arch=C.S.properties.filter(p=>p.archived);
  const add=()=>{if(!C.activeOwners().length)return ctx.toast('Add an owner first');ctx.sheet(<View><H3>Add property</H3><PropertyForm/></View>);};
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <MonthBar/>
    {C.activeProps().map(p=><Card key={p.id} onPress={()=>ctx.go('property',p.id)}>
      <Row><View style={{flex:1}}><T v="name">{p.name}</T><T v="small">{p.type==='Rooms'?`${C.liveRooms(p).length} flats/rooms`:'Single unit'} {'\u00B7'} {C.owner(p.owner_id)?.name} {'\u00B7'} {C.METHOD_SHORT[p.method]}</T></View><Chev/></Row>
      <KV s={C.propMonth(p.id,k)}/></Card>)}
    {arch.length?<><Section>Archived</Section><Card flush>{arch.map(p=><ListItem key={p.id} onPress={()=>ctx.go('property',p.id)}><T c="muted">{p.name}</T></ListItem>)}</Card></>:null}
    <Btn kind="outline" title="+ Add property" onPress={add}/>
  </Page>;
}

const hasRead=(field,id)=>Object.values(C.S.months).some(m=>m[field]&&m[field][id]!=null);
// A starting reading, locked once readings exist, with the meter-replaced link.
function MeterStart({id,label='Starting meter reading',value,onSave}){
  const ctx=useApp();
  return <Row gap={10} align="flex-end" style={{marginTop:8,marginBottom:14}}>
    <EditField style={{flex:1,marginBottom:0}} label={label} keyboard="num" value={value} editable={!hasRead('meter',id)} onSave={onSave}/>
    <View style={{paddingBottom:12}}><Link title="Meter replaced?" onPress={()=>ctx.sheet(<ReplaceMeter rid={id}/>)}/></View></Row>;
}
const Who=({rm,k})=>{const occ=C.occupants(rm.id,k);return occ.length?<T v="small">{occ.map(t=>t.name).join(', ')}</T>:<Badge b={{text:'Vacant',kind:'grey'}}/>;};
const summary=n=>[KIND[C.kindOf(n)],C.meterType(n)==='main'?'Own main meter \u00B7 '+C.METHOD_SHORT[C.methodOf(n)]:C.meterType(n)==='sub'?'Sub-meter':'No meter',n.common?'Common area meter':null].filter(Boolean).join(' \u00B7 ');
// Archive when it has history, delete when it was never used.
function NodeActions({n}){
  const ctx=useApp(),t=KIND[C.kindOf(n)].toLowerCase();
  if(n.archived)return <Link title="Restore" onPress={()=>ctx.run(A.archiveNode(n.id,false))}/>;
  return A.nodeHasHistory(n.id)?<Link title="Archive" onPress={()=>ctx.ask(`Archive ${n.name}?`,`The ${t} and everything inside it is hidden and not charged. History is kept and you can restore it later.`,`Archive ${t}`,()=>ctx.run(A.archiveNode(n.id,true)))}/>
    :<Link title="Delete" style={{color:COL.danger}} onPress={()=>ctx.ask(`Delete ${n.name}?`,'It and everything inside it will be removed completely.','Delete',()=>ctx.run(A.deleteNode(n.id)))}/>;
}
function NodeCard({p,n,k,depth}){
  const ctx=useApp(),off=!!n.archived,leaf=C.isLeaf(p,n),busy=leaf&&C.occupants(n.id,k).length>0;
  const ch=p.rooms.filter(r=>C.parentOf(r)===n.id).sort((a,b)=>!!a.archived-!!b.archived);
  return <View style={{paddingVertical:12,borderTopWidth:1,borderTopColor:COL.border,opacity:off?0.55:1}}>
    <Row><View style={{flex:1}}><T style={{fontWeight:'700',fontSize:15}}>{n.name}</T><T v="small">{off?'Archived':summary(n)}</T></View>{leaf&&!off?<Who rm={n} k={k}/>:null}</Row>
    <Row justify="flex-start" gap={18} style={{marginTop:10,flexWrap:'wrap'}}>
      {off?null:<Link title="Settings" onPress={()=>ctx.sheet(<NodeSheet id={n.id}/>)}/>}
      {leaf&&!off&&!busy?<Link title="+ Move a tenant in" onPress={()=>ctx.sheet(<MoveIn pid={p.id} rid={n.id}/>)}/>:null}
      {off||busy?null:A.childKinds(p.id,n.id).map(kd=><Link key={kd} title={'+ Add '+KIND[kd].toLowerCase()} onPress={()=>ctx.sheet(<AddNode pid={p.id} parent={n.id} kind={kd}/>)}/>)}
      <NodeActions n={n}/></Row>
    {ch.length?<View style={{marginTop:10,paddingLeft:12,borderLeftWidth:2,borderLeftColor:COL.border}}>{ch.map(c=><NodeCard key={c.id} p={p} n={c} k={k} depth={depth+1}/>)}</View>:null}
  </View>;
}
function CommonFields({id,node,run,saved}){
  const on=!!node.common,isProp=!!C.prop(id);
  return <View><Lbl>Common area sub-meter?</Lbl><Seg options={YESNO} value={on?'yes':'no'} onChange={v=>run(A.setCommon(id,v==='yes'))}/>
    <T v="small" style={{marginTop:6,marginBottom:on?0:14}}>{isProp?'Its share of the bill is divided equally between the floors (or flats and rooms directly under the property) that have tenants.':'Its share is divided equally between the flats and rooms inside that have tenants.'}</T>
    {on?<MeterStart id={C.commonOf(id)} label="Common area starting reading" value={node.commonStart} onSave={v=>{node.commonStart=+v;saved();}}/>:null}</View>;
}
function NodeSheet({id}){
  const ctx=useApp(),[,tick]=useState(0),p=C.roomProp(id),n=p&&C.nodeAt(p,id);if(!n)return null;
  const run=r=>{ctx.run(r,{close:false});tick(x=>x+1);};
  const saved=()=>{ctx.persist();ctx.refresh();ctx.toast('Saved');tick(x=>x+1);};
  const mt=C.meterType(n),kind=C.kindOf(n),m=C.methodOf(n);
  return <View><H3 sub={C.roomLabel(id)}>{KIND[kind]} settings</H3>
    <EditField label="Name" value={n.name} onSave={v=>run(A.setNode(id,'name',v))}/>
    <View style={{marginBottom:6}}><Lbl>Electricity meter</Lbl><Seg options={METER_OPTS} value={mt} onChange={v=>run(A.setNode(id,'meter',v))}/></View>
    <T v="small" style={{marginBottom:14}}>{METER_HELP[mt]}</T>
    {mt==='main'?<>
      <View style={{marginBottom:6}}><Lbl>How is its bill charged?</Lbl><Seg options={Object.entries(C.METHOD_SHORT)} value={m} onChange={v=>run(A.setNode(id,'method',v))}/></View>
      <T v="small" style={{marginBottom:14}}>{A.METHOD_HELP[m]}</T>
      {m==='rate'?<EditField label={'Rate (\u20B9 per unit)'} keyboard="num" value={n.rate??p.rate} onSave={v=>run(A.setNode(id,'rate',+v))}/>:null}
      {m!=='none'?<EditField label="Main meter starting reading" keyboard="num" value={n.mainStart} editable={!hasRead('main',id)} onSave={v=>{n.mainStart=+v;saved();}}/>:null}</>:null}
    {mt==='sub'?<MeterStart id={id} value={n.start} onSave={v=>{n.start=+v;saved();}}/>:null}
    {kind!=='room'&&!C.isLeaf(p,n)?<CommonFields id={id} node={n} run={run} saved={saved}/>:null}
    <Gap/><Btn title="Done" kind="outline" onPress={ctx.closeSheet}/></View>;
}

export function PlaceTree({pid}){
  const ctx=useApp(),p=C.prop(pid),nowK=C.thisMonth(),top=p.rooms.filter(r=>!C.parentOf(r)).sort((a,b)=>!!a.archived-!!b.archived);
  return <Card><T v="name" style={{fontSize:15}}>Floors, flats and rooms</T>
    <Row justify="flex-start" gap={18} style={{marginTop:10,marginBottom:10,flexWrap:'wrap'}}>{A.childKinds(pid,null).map(kd=><Link key={kd} title={'+ Add '+KIND[kd].toLowerCase()} onPress={()=>ctx.sheet(<AddNode pid={pid} parent={null} kind={kd}/>)}/>)}</Row>
    {top.map(n=><NodeCard key={n.id} p={p} n={n} k={nowK} depth={0}/>)}</Card>;
}

export function Property({params:pid,scrollRef,bottomInset}){
  const ctx=useApp(),p=C.prop(pid);if(!p)return null;
  const k=C.K(),nowK=C.thisMonth();
  const saved=msg=>{ctx.persist();ctx.refresh();ctx.toast(msg||'Saved');};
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
      {p.method!=='none'?<EditField label="Main meter starting reading" keyboard="num" value={p.mainStart} editable={!hasRead('main',pid)} onSave={v=>{p.mainStart=+v;saved();}}/>:null}
      {!single&&usesMeters(p.method)?<CommonFields id={pid} node={p} run={r=>ctx.run(r)} saved={saved}/>:null}</Card>
    {single&&unit?<Card><Row><T v="name" style={{fontSize:15}}>Meter and tenant</T><Who rm={unit} k={nowK}/></Row>
        {usesMeters(p.method)?<MeterStart id={unit.id} value={unit.start} onSave={v=>{unit.start=+v;saved();}}/>:null}
        {C.occupants(unit.id,nowK).length?null:<View style={{marginTop:12}}><Link title="+ Move a tenant in" onPress={()=>ctx.sheet(<MoveIn pid={pid} rid={unit.id}/>)}/></View>}</Card>
      :<PlaceTree pid={pid}/>}
    {p.archived?<Btn kind="outline" title="Restore property" onPress={()=>{p.archived=false;saved('Property restored');}}/>
      :<><Btn kind="danger" title="Archive property" onPress={archive}/><T v="small" style={{textAlign:'center',marginTop:6}}>Hidden from monthly steps. History and reports are kept.</T></>}
    {A.propHasHistory(pid)?null:<View style={{marginTop:14}}><Btn kind="danger" title="Delete property" onPress={()=>ctx.ask(`Delete ${p.name}?`,'It has never been used, so it will be removed completely.','Delete property',()=>ctx.run(A.deleteProp(pid)))}/></View>}
  </Page>;
}
function AddNode({pid,parent,kind}){
  const ctx=useApp(),name=KIND[kind].toLowerCase();
  const [f,setF]=useState({name:'',kind,meter:'sub',method:'split',start:'',common:false,commonStart:''});const set=k=>v=>setF(x=>({...x,[k]:v}));
  return <View><H3 sub={'In '+(parent?C.roomLabel(parent):C.prop(pid).name)}>Add {name}</H3>
    <Field label={KIND[kind]+' name'} placeholder={kind==='floor'?'e.g. Ground floor':kind==='flat'?'e.g. Flat 101':'e.g. Room A'} value={f.name} onChangeText={set('name')}/>
    <View style={{marginBottom:6}}><Lbl>Electricity meter</Lbl><Seg options={METER_OPTS} value={f.meter} onChange={set('meter')}/></View>
    <T v="small" style={{marginBottom:14}}>{METER_HELP[f.meter]}</T>
    {f.meter==='main'?<View style={{marginBottom:14}}><Lbl>How is its bill charged?</Lbl><Seg options={Object.entries(C.METHOD_SHORT)} value={f.method} onChange={set('method')}/></View>:null}
    {f.meter!=='none'?<Field label={f.meter==='main'?'Main meter reading today':'Its meter reading today'} keyboard="num" placeholder="e.g. 1200" value={f.start} onChangeText={set('start')}/>:null}
    {kind==='floor'?<View style={{marginBottom:14}}><Lbl>Common area sub-meter?</Lbl><Seg options={YESNO} value={f.common?'yes':'no'} onChange={v=>set('common')(v==='yes')}/></View>:null}
    {kind==='floor'&&f.common?<Field label="Common area meter reading today" keyboard="num" placeholder="e.g. 300" value={f.commonStart} onChangeText={set('commonStart')}/>:null}
    <SheetBtns ok={'Add '+name} onOk={()=>ctx.run(A.addNode(pid,parent,f))}/></View>;
}
function ReplaceMeter({rid}){
  const ctx=useApp(),k=C.openMonth(C.propOfMeter(rid).id);const [o,setO]=useState(''),[n,setN]=useState('');
  return <View><H3 sub="So units are not counted wrongly">{C.meterLabel(rid)}: meter replaced</H3>
    <Field label="Old meter: final reading" keyboard="num" placeholder={'Last: '+C.meterOpen(rid,k)} value={o} onChangeText={setO}/>
    <Field label="New meter: starting reading" keyboard="num" placeholder="e.g. 0" value={n} onChangeText={setN}/>
    <T v="small" style={{marginBottom:12}}>Units on the old meter this month are added to the new meter's units.</T>
    <SheetBtns ok="Save" onOk={()=>ctx.run(A.replaceMeter(rid,o,n))}/></View>;
}
