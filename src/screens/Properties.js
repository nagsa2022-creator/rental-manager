import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Row, Btn, Link, Badge, Section, Line, Field, Seg, Select, KV, MonthBar, Page, H3, SheetBtns, ListItem, Chev, Note, Empty, Pair, EditPage } from '../ui/kit';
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
  return <Page scrollRef={scrollRef} bottomInset={bottomInset} fab={add}>
    {C.activeProps().length?<Section style={{marginTop:4}}>{C.monthLong(k)}</Section>:<Empty>No properties yet. Tap + to add one.</Empty>}
    {C.activeProps().map(p=><Card key={p.id} onPress={()=>ctx.go('property',p.id)}>
      <Row><View style={{flex:1}}><T v="name">{p.name}</T><T v="small">{p.type==='Rooms'?`${C.liveRooms(p).length} flats/rooms`:'Single unit'} {'\u00B7'} {C.owner(p.owner_id)?.name} {'\u00B7'} {C.METHOD_SHORT[p.method]}</T></View><Chev/></Row>
      <KV s={C.propMonth(p.id,k)}/></Card>)}
    {arch.length?<><Section>Archived</Section><Card flush>{arch.map(p=><ListItem key={p.id} onPress={()=>ctx.go('property',p.id)}><T c="muted">{p.name}</T></ListItem>)}</Card></>:null}
  </Page>;
}

const Who=({rm,k})=>{const occ=C.occupants(rm.id,k);return occ.length?<T v="small">{occ.map(t=>t.name).join(', ')}</T>:<Badge b={{text:'Vacant',kind:'grey'}}/>;};
const summary=n=>[KIND[C.kindOf(n)],C.meterType(n)==='main'?'Own main meter \u00B7 '+C.METHOD_SHORT[C.methodOf(n)]:C.meterType(n)==='sub'?'Sub-meter':'No meter',n.common?'Common area meter':null].filter(Boolean).join(' \u00B7 ');
const str=v=>v==null?'':String(v);
function NodeCard({p,n,k}){
  const ctx=useApp(),[open,setOpen]=useState(true),off=!!n.archived,leaf=C.isLeaf(p,n),busy=leaf&&C.occupants(n.id,k).length>0;
  const ch=p.rooms.filter(r=>C.parentOf(r)===n.id).sort((a,b)=>!!a.archived-!!b.archived);
  return <View style={{paddingVertical:12,borderTopWidth:1,borderTopColor:COL.border,opacity:off?0.55:1}}>
    <Pressable onPress={ch.length?()=>setOpen(!open):undefined}><Row>
      {ch.length?<Feather name={open?'chevron-down':'chevron-right'} size={18} color={COL.sec} style={{marginRight:6}}/>:null}
      <View style={{flex:1}}><T style={{fontWeight:'700',fontSize:15}}>{n.name}</T><T v="small">{off?'Archived':summary(n)}{ch.length&&!open?` \u00B7 ${ch.length} inside`:''}</T></View>
      {leaf&&!off?<Who rm={n} k={k}/>:null}</Row></Pressable>
    <Row justify="flex-start" gap={18} style={{marginTop:10,flexWrap:'wrap'}}>
      {off?<Link title="Restore" onPress={()=>ctx.run(A.archiveNode(n.id,false))}/>:<Link title="Settings" onPress={()=>ctx.sheet(<NodeSheet id={n.id}/>)}/>}
      {leaf&&!off&&!busy?<Link title="+ Move a tenant in" onPress={()=>ctx.sheet(<MoveIn pid={p.id} rid={n.id}/>)}/>:null}
      {off||busy?null:A.childKinds(p.id,n.id).map(kd=><Link key={kd} title={'+ Add '+KIND[kd].toLowerCase()} onPress={()=>ctx.sheet(<AddNode pid={p.id} parent={n.id} kind={kd}/>)}/>)}</Row>
    {ch.length&&open?<View style={{marginTop:10,paddingLeft:12,borderLeftWidth:2,borderLeftColor:COL.border}}>{ch.map(c=><NodeCard key={c.id} p={p} n={c} k={k}/>)}</View>:null}
  </View>;
}
// A starting reading that is locked once readings exist.
const StartField=({label,value,onChangeText,locked,error,style})=><Field label={label} keyboard="num" value={value} onChangeText={onChangeText} editable={!locked} error={error} style={style}/>;
const ReplaceLink=({id})=>{const ctx=useApp();return <View style={{marginTop:-6,marginBottom:14}}><Link title="Meter replaced?" onPress={()=>ctx.sheet(<ReplaceMeter rid={id}/>)}/></View>;};
// Floor, flat or room settings. Nothing changes until Save.
function NodeSheet({id}){
  const ctx=useApp(),p=C.roomProp(id),n=p&&C.nodeAt(p,id);
  const [f,setF]=useState(()=>n&&{name:n.name,meter:C.meterType(n),method:C.methodOf(n),rate:str(n.rate??p.rate),mainStart:str(n.mainStart),start:str(n.start),common:!!n.common,commonStart:str(n.commonStart)}),[err,setErr]=useState({});
  if(!n)return null;
  const set=k=>v=>{setF(x=>({...x,[k]:v}));setErr({});};
  const kind=KIND[C.kindOf(n)],t=kind.toLowerCase(),hist=A.nodeHasHistory(id),group=C.kindOf(n)!=='room'&&!C.isLeaf(p,n);
  const save=()=>{const r=A.saveNode(id,f);if(!r.ok)return setErr({[r.field]:r.msg});ctx.run(r);};
  const archive=()=>ctx.ask(`Archive ${n.name}?`,`The ${t} and everything inside it is hidden and not charged. History is kept and you can restore it later.`,'Archive',()=>ctx.run(A.archiveNode(id,true)));
  const del=()=>{if(hist)return n.archived?ctx.toast('This has tenants or readings, so it can\'t be deleted.'):ctx.ask(`Archive ${n.name} instead?`,`This ${t} has tenants or readings, so it can't be deleted. Archiving hides it and keeps its history.`,'Archive',()=>ctx.run(A.archiveNode(id,true)),'primary');ctx.ask(`Delete ${n.name}?`,'It and everything inside it will be removed completely.','Delete',()=>ctx.run(A.deleteNode(id)));};
  return <View><H3 sub={C.roomLabel(id)}>{kind} settings</H3>
    <Field label="Name" value={f.name} onChangeText={set('name')} error={err.name}/>
    <View style={{marginBottom:6}}><Lbl>Electricity meter</Lbl><Seg options={METER_OPTS} value={f.meter} onChange={set('meter')}/></View>
    <T v="small" style={{marginBottom:14}}>{METER_HELP[f.meter]}</T>
    {f.meter==='main'?<>
      <View style={{marginBottom:6}}><Lbl>How is its bill charged?</Lbl><Seg options={Object.entries(C.METHOD_SHORT)} value={f.method} onChange={set('method')}/></View>
      <T v="small" style={{marginBottom:14}}>{A.METHOD_HELP[f.method]}</T>
      <Pair a={f.method==='rate'?<Field label={'Rate (\u20B9 per unit)'} keyboard="num" value={f.rate} onChangeText={set('rate')} error={err.rate}/>:null}
        b={f.method!=='none'?<StartField label="Main meter start" value={f.mainStart} onChangeText={set('mainStart')} locked={A.hasReading('main',id)}/>:null}/></>:null}
    {f.meter==='sub'?<><StartField label="Starting meter reading" value={f.start} onChangeText={set('start')} locked={A.hasReading('meter',id)}/><ReplaceLink id={id}/></>:null}
    {group?<><Lbl>Common area sub-meter?</Lbl><Seg options={YESNO} value={f.common?'yes':'no'} onChange={v=>set('common')(v==='yes')}/>
      <T v="small" style={{marginTop:6,marginBottom:14}}>Its share is divided equally between the flats and rooms inside that have tenants.</T>
      {f.common?<><StartField label="Common area starting reading" value={f.commonStart} onChangeText={set('commonStart')} locked={A.hasReading('meter',C.commonOf(id))}/>{n.common?<ReplaceLink id={C.commonOf(id)}/>:null}</>:null}</>:null}
    <SheetBtns ok="Save" onOk={save}/>
    <Pair style={{marginTop:10}} a={<Btn kind="danger" title="Archive" onPress={archive}/>} b={<Btn kind="danger" title="Delete" onPress={del}/>}/></View>;
}

export function PlaceTree({pid}){
  const ctx=useApp(),p=C.prop(pid),nowK=C.thisMonth(),top=p.rooms.filter(r=>!C.parentOf(r)).sort((a,b)=>!!a.archived-!!b.archived);
  return <Card><T v="name" style={{fontSize:15}}>Floors, flats and rooms</T>
    <Row justify="flex-start" gap={18} style={{marginTop:10,marginBottom:10,flexWrap:'wrap'}}>{A.childKinds(pid,null).map(kd=><Link key={kd} title={'+ Add '+KIND[kd].toLowerCase()} onPress={()=>ctx.sheet(<AddNode pid={pid} parent={null} kind={kd}/>)}/>)}</Row>
    {top.map(n=><NodeCard key={n.id} p={p} n={n} k={nowK}/>)}</Card>;
}

const OwnerSheet=({p})=>{const ctx=useApp();return <ListSheet title="Change owner" sub="The new owner gets this property from the open month on. Past months stay with the old owner."
  items={C.activeOwners().filter(o=>o.id!==p.owner_id).map(o=>[o.id,o.name])} onPick={oid=>moveProp(ctx,p.id,oid,'Change owner')}/>;};
function ListSheet({title,sub,items,onPick}){
  const ctx=useApp();
  return <View><H3 sub={sub}>{title}</H3>
    {items.length?<Card flush>{items.map(([v,l])=><ListItem key={v} onPress={()=>onPick(v)}><T v="name">{l}</T></ListItem>)}</Card>:<Empty>No other owners. Add one in More, Owners.</Empty>}
    <Btn kind="outline" title="Cancel" onPress={ctx.closeSheet}/></View>;
}

export function Property({params:pid,scrollRef,bottomInset}){
  const ctx=useApp(),p=C.prop(pid);if(!p)return null;
  const k=C.K(),nowK=C.thisMonth(),single=p.type!=='Rooms',unit=C.liveRooms(p)[0]||p.rooms[0],meters=usesMeters(p.method);
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    {p.archived?<Note>This property is archived. Tap Edit to restore.</Note>:null}
    <MonthBar/>
    <Card><T v="name" style={{fontSize:15}}>{C.MONTHS[C.cur.m]} status</T><KV s={C.propMonth(pid,k)}/>
      <View style={{marginTop:12}}>{C.tenantsIn(pid,k).map(t=><Line key={t.id} onPress={()=>ctx.go('tenant',t.id)} l={<T style={{fontSize:15}}>{t.name} <T v="small">{single?'':C.roomLabel(t.room_id)}</T></T>} r={<Badge b={C.badge(t.id,k)}/>}/>)}
        {!C.tenantsIn(pid,k).length?<T v="small">No tenants this month</T>:null}</View></Card>
    <Card>
      <Line l="Owner" lc="muted" r={<Row gap={12}><T style={{fontSize:15}}>{C.owner(p.owner_id)?.name}</T><Link title="Change" onPress={()=>ctx.sheet(<OwnerSheet p={p}/>)}/></Row>}/>
      <Line l="Type" lc="muted" r={single?'Single unit':'Multiple units'}/>
      <Line l="Electricity" lc="muted" r={C.METHOD_SHORT[p.method]}/>
      {p.method==='rate'?<Line l="Rate per unit" lc="muted" r={'\u20B9'+p.rate}/>:null}
      {p.method!=='none'?<Line l="Main meter start" lc="muted" r={str(p.mainStart||0)}/>:null}
      {!single&&meters?<Line l="Common area meter" lc="muted" r={p.common?'Yes, from '+(p.commonStart||0):'No'}/>:null}
      {!single&&meters&&p.common?<Link title="Common meter replaced?" onPress={()=>ctx.sheet(<ReplaceMeter rid={C.commonOf(pid)}/>)}/>:null}</Card>
    {single&&unit?<Card><Row><T v="name" style={{fontSize:15}}>Meter and tenant</T><Who rm={unit} k={nowK}/></Row>
        {meters?<Line l="Sub-meter start" lc="muted" r={str(unit.start||0)}/>:null}
        <Row justify="flex-start" gap={18} style={{marginTop:8,flexWrap:'wrap'}}>
          {meters?<Link title="Meter replaced?" onPress={()=>ctx.sheet(<ReplaceMeter rid={unit.id}/>)}/>:null}
          {C.occupants(unit.id,nowK).length?null:<Link title="+ Move a tenant in" onPress={()=>ctx.sheet(<MoveIn pid={pid} rid={unit.id}/>)}/>}</Row></Card>
      :<PlaceTree pid={pid}/>}
  </Page>;
}

export function PropertyEdit({params:pid,scrollRef,bottomInset}){
  const ctx=useApp(),p=C.prop(pid),u=p&&p.type==='Flat'&&p.rooms[0];
  const init=useState(()=>p&&{name:p.name,type:p.type==='Rooms'?'Rooms':'Flat',method:p.method,rate:str(p.rate),mainStart:str(p.mainStart||0),common:!!p.common,commonStart:str(p.commonStart||0),unitStart:u?str(u.start||0):null})[0];
  const [f,setF]=useState(init),[err,setErr]=useState({});
  if(!p)return null;
  const set=k=>v=>{setF(x=>({...x,[k]:v}));setErr({});};
  const dirty=Object.keys(init).some(k=>init[k]!==f[k]),multi=f.type==='Rooms',meters=usesMeters(f.method);
  const save=()=>{const r=A.saveProperty(pid,{...f,common:multi&&meters&&f.common});if(!r.ok)return setErr({[r.field]:r.msg});ctx.run(r);};
  const archive=()=>{const c=A.archiveProp(pid);if(!c.ok)return ctx.toast(c.msg);
    ctx.ask(`Archive ${p.name}?`,'It will be hidden from the monthly steps. History and reports are kept, and you can restore it later.','Archive',()=>ctx.run(A.doArchiveProp(pid)));};
  const del=()=>{if(A.propHasHistory(pid)){if(p.archived)return ctx.toast('This property has tenants, bills or expenses, so it can\'t be deleted.');const c=A.archiveProp(pid);if(!c.ok)return ctx.toast(c.msg);
    return ctx.ask(`Archive ${p.name} instead?`,'This property has tenants, bills or expenses, so it can\'t be deleted. Archiving hides it and keeps its history.','Archive',()=>ctx.run(A.doArchiveProp(pid)),'primary');}
    ctx.ask(`Delete ${p.name}?`,'It has never been used, so it will be removed completely.','Delete',()=>ctx.run(A.deleteProp(pid),{back:2}));};
  return <EditPage dirty={dirty} onSave={save} scrollRef={scrollRef} bottomInset={bottomInset}>
    <Field label="Property name" value={f.name} onChangeText={set('name')} error={err.name}/>
    <View style={{marginBottom:14}}><Lbl>Property type</Lbl><Seg options={TYPES} value={f.type} onChange={set('type')}/>
      {err.type?<T c="red" style={{fontSize:12,marginTop:4}}>{err.type}</T>:null}</View>
    <View style={{marginBottom:6}}><Lbl>How is electricity charged?</Lbl><Seg options={Object.entries(C.METHOD_SHORT)} value={f.method} onChange={set('method')}/></View>
    <T v="small" style={{marginBottom:14}}>{A.METHOD_HELP[f.method]}</T>
    <Pair a={f.method==='rate'?<Field label={'Rate (\u20B9 per unit)'} keyboard="num" value={f.rate} onChangeText={set('rate')} error={err.rate}/>:null}
      b={f.method!=='none'?<StartField label="Main meter start" value={f.mainStart} onChangeText={set('mainStart')} locked={A.hasReading('main',pid)}/>:null}/>
    {multi&&meters?<View style={{marginBottom:14}}><Lbl>Common area sub-meter?</Lbl><Seg options={YESNO} value={f.common?'yes':'no'} onChange={v=>set('common')(v==='yes')}/>
      <T v="small" style={{marginTop:6}}>Its share is divided equally between the floors (or flats and rooms directly under the property) that have tenants.</T></View>:null}
    {multi&&meters&&f.common?<StartField label="Common area starting reading" value={f.commonStart} onChangeText={set('commonStart')} locked={A.hasReading('meter',C.commonOf(pid))}/>:null}
    {!multi&&meters&&u&&f.unitStart!=null?<StartField label="Sub-meter starting reading" value={f.unitStart} onChangeText={set('unitStart')} locked={A.hasReading('meter',u.id)}/>:null}
    <T v="small" style={{marginBottom:20}}>To change the owner, use Change on the property page.</T>
    <Pair a={p.archived?<Btn kind="outline" title="Restore" onPress={()=>ctx.run(A.restoreProp(pid),{back:1})}/>:<Btn kind="danger" title="Archive" onPress={archive}/>}
      b={<Btn kind="danger" title="Delete" onPress={del}/>}/>
  </EditPage>;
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
