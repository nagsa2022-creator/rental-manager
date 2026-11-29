import React from 'react';
import { View, Pressable } from 'react-native';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Row, Btn, Section, Line, Chev, MonthBar, Page } from '../ui/kit';
import { openWhatsApp } from '../platform';
import { backupNow } from './More';

const allSent=(t,k,r)=>{const b=C.bill(t.id,k);return !!b&&!!r.sent[t.id]&&(!b.split||!b.elec||!!r.sentE[t.id]);};
export function steps(k){
  const r=C.rec(k),P=C.activeProps(),T=C.billedTenants(k);
  return [
    {id:'utility',title:'Enter readings',sub:'Electricity meters for every property',done:P.filter(p=>r.saved[p.id]||r.skip[p.id]).length,of:P.length},
    {id:'bills',title:'Send bills',sub:'WhatsApp each tenant',done:T.filter(t=>allSent(t,k,r)).length,of:T.length},
    {id:'collect',title:'Collect rent and electricity',sub:'Mark who has paid',done:T.filter(t=>C.status(t.id,k)==='paid').length,of:T.length}];
}
function upcoming(){
  const map={},TD=C.TODAY;
  C.currentTenants().forEach(t=>{
    let k=C.key(TD.getFullYear(),TD.getMonth());
    const d=C.dueDate(t,k);
    if(d<new Date(TD.getFullYear(),TD.getMonth(),TD.getDate())||C.status(t.id,k)==='paid')k=C.nextKey(k);
    const dk=C.iso(C.dueDate(t,k));(map[dk]=map[dk]||[]).push(C.first(t.name));
  });
  return Object.entries(map).sort();
}
export function remind(ctx,tid,k){
  openWhatsApp(C.tenant(tid).phone,C.remindMessage(tid,k));
  ctx.run(A.markReminded(tid,k),{close:false});
}

export default function Home({scrollRef,bottomInset}){
  const ctx=useApp(),{go}=ctx;
  const k=C.K(),r=C.rec(k),st=steps(k),TS=C.billedTenants(k);
  let total=0,got=0;
  TS.forEach(t=>{const b=C.bill(t.id,k);total+=b?b.total:C.rentFor(t,k);got+=C.paidAmount(t.id,k);});
  const pct=total?Math.round(got/total*100):0;
  const attn=[];
  C.activeProps().forEach(p=>{if(!r.saved[p.id]&&!r.skip[p.id])attn.push({c:COL.warning,b:p.name,t:': readings not entered',go:()=>go('utility')});});
  const unsent=TS.filter(t=>C.bill(t.id,k)&&!allSent(t,k,r)).length;
  if(unsent)attn.push({c:COL.primary,b:`${unsent} bill${unsent>1?'s':''}`,t:' ready to send',go:()=>go('bills')});
  TS.forEach(t=>{const s=C.status(t.id,k);if(s==='overdue'||s==='partial-over'){const ro=C.remindedOn(t.id);
    attn.push({c:COL.danger,b:t.name,t:`: ${C.fmt(C.bill(t.id,k).total-C.paidAmount(t.id,k))}, ${C.daysLate(t.id,k)} days late`,small:ro?' \u00B7 reminded '+C.dayMon(ro):'',go:()=>go('collect'),remind:t.id});}});
  C.currentTenants().filter(C.agreeSoon).forEach(t=>attn.push({c:COL.warning,b:t.name,t:`: agreement ends ${C.fromNow(t.agreement.end)}`,go:()=>ctx.jump('tenant',t.id)}));
  const bd=C.S.settings.lastBackup?Math.floor((C.TODAY-new Date(C.S.settings.lastBackup))/86400000):null;
  if(bd==null||bd>7)attn.push({c:COL.warning,b:bd==null?'No backup yet.':`Last backup ${bd} days ago.`,t:' Back up now',go:()=>backupNow(ctx)});
  const nextIdx=st.findIndex(s=>s.done<s.of);
  const up=upcoming().slice(0,3);
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <MonthBar/>
    <Card><T c="muted">Collected this month</T>
      <Row justify="flex-start" align="baseline" gap={8} style={{marginTop:4}}><T v="big" c="green">{C.fmt(got)}</T><T c="muted">of {C.fmt(total)}</T></Row>
      <View style={{height:10,backgroundColor:COL.alt,borderRadius:5,overflow:'hidden',marginTop:10,marginBottom:6}}><View style={{height:'100%',width:pct+'%',backgroundColor:COL.success,borderRadius:5}}/></View>
      <Row><T v="small">{pct}% collected</T><T v="small">{C.fmt(total-got)} still to collect</T></Row></Card>
    <Section>Needs attention</Section>
    <Card>{attn.length?attn.map((a,i)=><Pressable key={i} onPress={a.go} style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,borderBottomWidth:i<attn.length-1?1:0,borderBottomColor:COL.border}}>
        <View style={{width:10,height:10,borderRadius:5,backgroundColor:a.c}}/>
        <T style={{flex:1}}><T style={{fontWeight:'700'}}>{a.b}</T>{a.t}{a.small?<T v="small">{a.small}</T>:null}</T>
        {a.remind?<Btn sm kind="wa" title="Remind" onPress={()=>remind(ctx,a.remind,k)} style={{height:34}}/>:null}<Chev/></Pressable>)
      :<Row justify="flex-start" gap={10}><View style={{width:10,height:10,borderRadius:5,backgroundColor:COL.success}}/><T c="green" style={{fontWeight:'600'}}>All done for {C.MONTHS[C.cur.m]}</T></Row>}</Card>
    <Section>This month</Section>
    {st.map((s,i)=>{const done=s.of>0&&s.done>=s.of,next=i===nextIdx;
      return <Card key={s.id} hi={next} onPress={()=>go(s.id)} style={{paddingVertical:10}}><Row gap={14}>
        <View style={{width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:done?COL.success:next?COL.primaryDark:COL.border,backgroundColor:done?COL.success:next?COL.primaryDark:COL.alt}}>
          <T style={{fontWeight:'700',color:done?COL.bg:COL.text}}>{done?'\u2713':i+1}</T></View>
        <View style={{flex:1}}><T v="name">{s.title}</T><T v="small">{s.sub}</T></View>
        <T c={done?'green':next?'blue':'muted'} style={{fontSize:13,fontWeight:'600'}}>{done?'Done':s.done+' of '+s.of}</T><Chev/></Row></Card>;})}
    <Section>Upcoming due dates</Section>
    <Card>{up.length?up.map(([d,n])=><Line key={d} l={<T style={{fontSize:15}}><T style={{fontWeight:'700',fontSize:15}}>{C.dayMon(d)}</T> <T v="small">{C.fromNow(d)}</T></T>} r={n.join(', ')} rc="muted"/>):<T c="muted">No tenants</T>}</Card>
  </Page>;
}
