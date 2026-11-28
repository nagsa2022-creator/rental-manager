import React, { useState } from 'react';
import { View, ScrollView } from 'react-native';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Btn, Link, EditField, Line, Gap } from '../ui/kit';
import { OwnerForm } from './Owners';
import { PropertyForm } from './Properties';
import { MoveIn } from './Tenants';
import { restoreFlow } from './More';
import { askNotificationPermission } from '../platform';

const STEPS=['Add an owner','Add a property','Set meter readings','Add tenants'];

export default function Setup({onDone}){
  const ctx=useApp();
  const [step,setStep]=useState(0);
  const [pid,setPid]=useState(null);
  const [n,setN]=useState(0);
  const next=()=>setStep(s=>s+1);
  const finish=async()=>{await askNotificationPermission();onDone();ctx.toast('Setup finished. You can add more any time.');};
  if(step===0)return <View style={{flex:1,justifyContent:'center',padding:24}}>
    <T style={{fontSize:24,fontWeight:'700'}}>Welcome to Rental Manager</T>
    <T c="muted" style={{marginTop:8,marginBottom:28,fontSize:15}}>How do you want to start?</T>
    <Btn title="Start fresh" onPress={()=>{C.setS(A.emptyState());ctx.persist();next();}}/><Gap/>
    <Btn kind="outline" title="Restore from backup" onPress={()=>restoreFlow(ctx,()=>{onDone();ctx.toast('Backup restored');})}/>
    <T v="small" style={{marginTop:14}}>Restoring brings back all owners, properties, tenants, readings, payments and statements.</T></View>;
  const p=pid&&C.prop(pid);
  const body=[null,
    <OwnerForm cancel={false} ok="Save owner" onDone={next}/>,
    <PropertyForm cancel={false} onDone={id=>{setPid(id);next();}}/>,
    p?<View><T c="muted" style={{marginBottom:12}}>Today's reading on each meter of {p.name}.</T>
      {p.rooms.map(rm=><EditField key={rm.id} label={rm.name} keyboard="num" value={rm.start} onSave={v=>{rm.start=+v||0;ctx.persist();}}/>)}
      <Btn title="Next" onPress={next}/></View>:<T c="muted">No property yet.</T>,
    <View>{C.S.tenants.length?<Card>{C.S.tenants.map(t=><Line key={t.id} l={t.name} r={C.place(t)} rc="muted"/>)}</Card>:null}
      <MoveIn key={n} cancel={false} pid={pid} onDone={()=>setN(x=>x+1)}/><Gap/>
      <Btn kind="green" title="Finish" onPress={finish}/></View>][step];
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,paddingBottom:40}}>
    <T v="small">Step {step} of {STEPS.length}</T>
    <View style={{flexDirection:'row',gap:6,marginVertical:10}}>{STEPS.map((_,j)=><View key={j} style={{flex:1,height:4,borderRadius:2,backgroundColor:j<step?COL.primary:COL.border}}/>)}</View>
    <T style={{fontSize:20,fontWeight:'700',marginBottom:16}}>{STEPS[step-1]}</T>
    {body}
    <View style={{flexDirection:'row',justifyContent:'space-between',marginTop:18}}>
      <Link title="Back" onPress={()=>setStep(s=>Math.max(1,s-1))}/>
      {step<STEPS.length?<Link title="Skip this step" onPress={next}/>:<Link title="Skip and finish" onPress={finish}/>}</View>
  </ScrollView>;
}
