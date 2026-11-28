import React, { useState } from 'react';
import { View } from 'react-native';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { T, Card, Row, Btn, Link, Tag, Section, Line, Empty, Field, EditField, Seg, DateField, Page, H3, SheetBtns, ListItem, Chev, Gap } from '../ui/kit';
import { openWhatsApp, payUpi } from '../platform';

export function OwnerForm({onDone,ok='Add owner',cancel=true}){
  const ctx=useApp();const [f,setF]=useState({name:'',phone:'',upi:''});const set=k=>v=>setF(x=>({...x,[k]:v}));
  const submit=()=>{const r=ctx.run(A.addOwner(f.name,f.phone,f.upi));if(r.ok&&onDone)onDone(r.id);};
  return <View><Field label="Name" value={f.name} onChangeText={set('name')}/>
    <Field label="Phone" keyboard="phone" placeholder="98765 43210" value={f.phone} onChangeText={set('phone')}/>
    <Field label="UPI ID" placeholder="name@bank" value={f.upi} onChangeText={set('upi')}/>
    {cancel?<SheetBtns ok={ok} onOk={submit}/>:<Btn title={ok} onPress={submit}/>}</View>;
}

export function Owners({scrollRef,bottomInset}){
  const ctx=useApp(),arch=C.S.owners.filter(o=>o.archived);
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    {C.activeOwners().map(o=>{const ps=C.S.properties.filter(p=>p.owner_id===o.id&&!p.archived);
      return <Card key={o.id} onPress={()=>ctx.go('owner',o.id)}><Row><View style={{flex:1}}><T v="name">{o.name}</T>
        <T v="small">{o.phone?'+'+o.phone:'No phone'}{o.upi?' \u00B7 '+o.upi:''}</T><T v="small">{ps.map(p=>p.name).join(', ')||'No properties linked'}</T></View><Chev/></Row></Card>;})}
    {arch.length?<><Section>Archived</Section><Card flush>{arch.map(o=><ListItem key={o.id} onPress={()=>ctx.go('owner',o.id)}><T c="muted">{o.name}</T></ListItem>)}</Card></>:null}
    <Btn kind="outline" title="+ Add owner" onPress={()=>ctx.sheet(<View><H3>Add owner</H3><OwnerForm/></View>)}/>
    {C.activeOwners().length?<><Section>Owner balances</Section><Card flush>{C.activeOwners().map(o=>{const b=C.ledger(o.id).balance;
      return <ListItem key={o.id} right={<Btn sm kind="green" title="Pay" onPress={()=>ctx.sheet(<PayOwner oid={o.id}/>)}/>}>
        <T>{o.name}</T><T c={b>=0?'blue':'orange'} style={{fontWeight:'700'}}>{C.holdText(b)}</T></ListItem>;})}</Card></>:null}
  </Page>;
}

export function Owner({params:oid,scrollRef,bottomInset}){
  const ctx=useApp(),o=C.owner(oid);if(!o)return null;
  const L=C.ledger(oid),props=C.S.properties.filter(p=>p.owner_id===oid),ts=C.S.tenants.filter(t=>props.some(p=>p.id===t.property_id)&&!t.moveOut);
  const depMe=ts.filter(t=>t.depositWith==='me').reduce((s,t)=>s+t.deposit,0),depOwner=ts.filter(t=>t.depositWith==='owner').reduce((s,t)=>s+t.deposit,0);
  const saved=()=>{ctx.persist();ctx.refresh();ctx.toast('Saved');};
  const archive=()=>{const c=A.archiveCheck(oid);if(!c.ok)return ctx.toast(c.msg);
    ctx.ask(`Archive ${o.name}?`,'They will be hidden from lists. Their statement and history are kept, and you can restore them later.','Archive owner',()=>ctx.run(A.archiveOwner(oid)));};
  const link=()=>{const others=C.activeProps().filter(p=>p.owner_id!==oid);if(!others.length)return ctx.toast('All properties are already linked to this owner');ctx.sheet(<LinkSheet oid={oid}/>);};
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <Card><T c="muted">{L.balance>=0?'Money you are holding for '+C.first(o.name):'You paid this much in advance'}</T>
      <T v="big" c={L.balance>=0?'blue':'orange'} style={{marginTop:4,marginBottom:12}}>{C.fmt(Math.abs(L.balance))}</T>
      <Row gap={10}><Btn kind="green" flex={2} title={'Pay '+C.first(o.name)} onPress={()=>ctx.sheet(<PayOwner oid={oid}/>)}/><Btn kind="outline" flex={1} title="WhatsApp" onPress={()=>openWhatsApp(o.phone)}/></Row></Card>
    <Card><T v="name" style={{fontSize:15,marginBottom:10}}>Details</T>
      <EditField label="Name" value={o.name} onSave={v=>{if(!v.trim())return;o.name=v.trim();saved();}}/>
      <EditField label="Phone" keyboard="phone" value={o.phone?'+'+o.phone:''} onSave={v=>{const r=A.setPhone(o,v);if(!r.ok)return ctx.toast(r.msg);saved();}}/>
      <EditField label="UPI ID (shown on tenant bills)" value={o.upi} onSave={v=>{o.upi=v.trim();saved();}} style={{marginBottom:0}}/></Card>
    <Card><Row><T v="name" style={{fontSize:15}}>Properties</T><Link title="+ Link property" onPress={link}/></Row>
      {props.length?props.map(p=><Line key={p.id} onPress={()=>ctx.go('property',p.id)} l={<Row justify="flex-start"><T style={{fontSize:15}}>{p.name}</T>{p.archived?<Tag>Archived</Tag>:null}</Row>} r={<Chev/>}/>)
        :<T v="small" style={{marginTop:8}}>No properties linked yet</T>}</Card>
    <Card><T v="name" style={{fontSize:15}}>Security deposits</T><T v="small" style={{marginBottom:6}}>Kept separate. Not part of the balance above.</T>
      <Line l="You hold" lc="muted" r={C.fmt(depMe)}/><Line l={C.first(o.name)+' holds'} lc="muted" r={C.fmt(depOwner)}/></Card>
    <Section>Statement</Section>
    <Card flush>{L.entries.length?L.entries.slice().reverse().map((e,i)=><View key={i} style={{flexDirection:'row',gap:10,paddingVertical:12,paddingHorizontal:16,borderBottomWidth:1,borderBottomColor:'#30363D'}}>
        <View style={{flex:1}}><T>{e.text}</T><T v="small">{C.dayMonYr(e.date)} {'\u00B7'} Balance {C.fmt(e.bal)}</T></View>
        <View style={{alignItems:'flex-end'}}><T c={e.amt>=0?'green':'red'} style={{fontWeight:'700'}}>{e.amt>=0?'+':'\u2212'}{C.fmt(Math.abs(e.amt))}</T>
          {e.payout?<Link small title="Remove" onPress={()=>delPayout(ctx,e.payout)}/>:null}</View></View>)
      :<Empty>No entries yet</Empty>}</Card>
    {A.canDeleteOwner(oid)?<><Btn kind="danger" title="Delete owner" onPress={()=>ctx.ask(`Delete ${o.name}?`,'This owner will be removed completely.','Delete owner',()=>ctx.run(A.deleteOwner(oid)))}/>
      <T v="small" style={{textAlign:'center',marginTop:6,marginBottom:12}}>Shown only while this owner has no properties or payments.</T></>:null}
    {o.archived?<Btn kind="outline" title="Restore owner" onPress={()=>ctx.run(A.restoreOwner(oid))}/>
      :<><Btn kind="danger" title="Archive owner" onPress={archive}/><T v="small" style={{textAlign:'center',marginTop:6}}>Only possible when the balance is zero and no active property is linked.</T></>}
  </Page>;
}
function delPayout(ctx,id){
  const x=C.S.payouts.find(p=>p.id===id);
  ctx.ask(`Remove payment of ${C.fmt(x.amount)}?`,`Paid to ${C.owner(x.owner_id).name} on ${C.dayMonYr(x.date)}. The owner's balance will go up by this amount.`,'Remove payment',()=>ctx.run(A.delPayout(id)));
}
export function moveProp(ctx,pid,oid,verb){
  const p=C.prop(pid),before=p.owner_id;if(before===oid)return;
  ctx.ask(`Move ${p.name} to ${C.owner(oid).name}?`,`From ${C.monthLong(C.openMonth(pid))}. Earlier months stay with ${C.first(C.owner(before).name)}.`,verb,
    ()=>ctx.run(A.moveProp(pid,oid,verb==='Change owner'?'Owner changed':null)),'primary');
}
function LinkSheet({oid}){
  const ctx=useApp(),others=C.activeProps().filter(p=>p.owner_id!==oid);
  return <View><H3 sub="Each property has one owner. Moving it changes the owner from this month on. Past months stay with the old owner.">Link a property to {C.first(C.owner(oid).name)}</H3>
    <Card flush>{others.map(p=><ListItem key={p.id} onPress={()=>moveProp(ctx,p.id,oid,'Move property')}><T v="name">{p.name}</T><T v="small">Now with {C.owner(p.owner_id).name}</T></ListItem>)}</Card>
    <Btn kind="outline" title="Cancel" onPress={ctx.closeSheet}/></View>;
}
function PayOwner({oid}){
  const ctx=useApp(),o=C.owner(oid),bal=C.ledger(oid).balance;
  const [f,setF]=useState({amt:String(Math.max(0,Math.round(bal))),date:C.TODAY_ISO,pm:o.upi?'UPI':'Cash',note:''});const set=k=>v=>setF(x=>({...x,[k]:v}));
  const save=()=>{const r=ctx.run(A.savePayout(oid,f.amt,f.date,f.pm,f.note));if(r.ok&&f.pm==='UPI'&&o.upi)payUpi(o,+f.amt);};
  return <View><H3 sub={C.holdText(bal)}>Pay {o.name}</H3>
    <Field label="Amount" keyboard="num" value={f.amt} onChangeText={set('amt')}/>
    <DateField label="Date" value={f.date} onChange={set('date')}/>
    <View style={{marginBottom:14}}><T style={{fontSize:13,color:'#8B949E',marginBottom:6}}>Paid by</T><Seg options={[['UPI','UPI'],['Cash','Cash'],['Bank','Bank']]} value={f.pm} onChange={set('pm')}/></View>
    <Field label="Note (optional)" placeholder="e.g. Part payment" value={f.note} onChangeText={set('note')}/>
    <SheetBtns ok="Save payment" kind="green" onOk={save}/>
    <T v="small" style={{marginTop:10}}>If you choose UPI, your UPI app opens with the amount filled in.</T></View>;
}
