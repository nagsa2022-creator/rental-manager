import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { View, Text, Pressable, ScrollView, Modal, TextInput, BackHandler, KeyboardAvoidingView, AppState, StyleSheet } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import * as C from './src/logic/core';
import { initDb, loadState, saveState } from './src/storage';
import { scheduleReminders } from './src/platform';
import { autoBackupIfDue } from './src/screens/More';
import { AppCtx } from './src/ui/ctx';
import { COL } from './src/ui/theme';
import { T, Btn, Gap } from './src/ui/kit';
import Setup from './src/screens/Setup';
import Home from './src/screens/Home';
import { Utility, Bills, Collect } from './src/screens/Money';
import { Owners, Owner } from './src/screens/Owners';
import { Properties, Property } from './src/screens/Properties';
import { Tenants, Tenant } from './src/screens/Tenants';
import Expenses from './src/screens/Expenses';
import Reports from './src/screens/Reports';
import { More, Template } from './src/screens/More';

const SCREENS={home:Home,utility:Utility,bills:Bills,collect:Collect,owners:Owners,owner:Owner,properties:Properties,property:Property,tenants:Tenants,tenant:Tenant,expenses:Expenses,reports:Reports,more:More,template:Template};
const TITLES={home:'Home',utility:'Electricity bills',bills:'Send bills',collect:'Collect rent and electricity',owners:'Owners',properties:'Properties',tenants:'Tenants',expenses:'Other expenses',reports:'Reports',more:'More',template:'Bill and reminder messages'};
const SIDE=[['home','Home','home'],['owners','Owners','user'],['properties','Properties','briefcase'],['tenants','Tenants','users'],['utility','Electricity bills','zap'],['expenses','Other expenses','credit-card'],['reports','Reports','bar-chart-2'],['more','More','settings']];
const SIDE_OF={owner:'owners',property:'properties',tenant:'tenants',template:'more',bills:'home',collect:'home'};

let booted=null;
function boot(){if(booted)return booted;let s=null;try{initDb();s=loadState();}catch(e){s=null;}if(s)C.setS(s);booted={ready:!!s};return booted;}

function Main(){
  const insets=useSafeAreaInsets();
  const [ready,setReady]=useState(()=>boot().ready);
  const [,setTick]=useState(0);
  const [stack,setStack]=useState([{screen:'home'}]);
  const [sheet,setSheet]=useState(null);
  const [drawer,setDrawer]=useState(false);
  const [toastMsg,setToast]=useState(null);
  const toastTimer=useRef(null);
  const scroll=useRef(null);

  const refresh=useCallback(()=>setTick(t=>t+1),[]);
  const persist=useCallback(()=>{saveState(C.S);scheduleReminders();},[]);
  const hideToast=useCallback(()=>{clearTimeout(toastTimer.current);setToast(null);},[]);
  const toast=useCallback((text,undo)=>{if(!text)return;clearTimeout(toastTimer.current);setToast({text,undo});toastTimer.current=setTimeout(()=>setToast(null),5000);},[]);
  const closeSheet=useCallback(()=>setSheet(null),[]);
  const top=()=>scroll.current?.scrollTo?.({y:0,animated:false});
  const go=useCallback((screen,params)=>{setStack(s=>[...s,{screen,params}]);setDrawer(false);setTimeout(top,0);},[]);
  const back=useCallback(()=>setStack(s=>s.length>1?s.slice(0,-1):s),[]);
  const home=useCallback(()=>{setStack([{screen:'home'}]);setTimeout(top,0);},[]);
  const jump=useCallback((screen,params)=>{setDrawer(false);setStack(screen==='home'?[{screen:'home'}]:[{screen:'home'},{screen,params}]);setTimeout(top,0);},[]);
  const ask=useCallback((title,text,ok,fn,kind)=>setSheet(<Confirm title={title} text={text} ok={ok} kind={kind||'red'} onOk={()=>{setSheet(null);fn();}} onCancel={()=>setSheet(null)}/>),[]);
  const run=useCallback((res,opt={})=>{
    if(!res)return res;
    if(!res.ok){toast(res.msg);return res;}
    persist();if(opt.close!==false)setSheet(null);
    if(res.back||opt.back)setStack(s=>s.length>1?s.slice(0,-1):s);
    if(opt.go)go(...opt.go);
    toast(res.msg,res.undo?()=>{res.undo();persist();refresh();}:null);refresh();return res;
  },[persist,toast,refresh,go]);
  const ctx=useMemo(()=>({refresh,persist,toast,go,back,home,jump,ask,run,sheet:setSheet,closeSheet}),[refresh,persist,toast,go,back,home,jump,ask,run,closeSheet]);

  useEffect(()=>{
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(sheet){setSheet(null);return true;}
      if(drawer){setDrawer(false);return true;}
      if(stack.length>1){back();return true;}
      return false;
    });
    return ()=>sub.remove();
  },[sheet,drawer,stack,back]);
  useEffect(()=>{
    const sub=AppState.addEventListener('change',s=>{if(s==='active'){C.setToday(new Date());refresh();}});
    return ()=>sub.remove();
  },[refresh]);
  useEffect(()=>{if(ready){scheduleReminders();autoBackupIfDue(persist,toast);}},[ready]);

  if(!ready)return <AppCtx.Provider value={ctx}><View style={{flex:1,backgroundColor:COL.bg,paddingTop:insets.top,paddingBottom:insets.bottom}}>
    <Setup onDone={()=>{persist();setReady(true);}}/>
    {sheet?<SheetHost sheet={sheet} onClose={closeSheet} toast={toastMsg?<Toast t={toastMsg} hide={hideToast} bottom={insets.bottom}/>:null}/>:null}{!sheet&&toastMsg?<Toast t={toastMsg} hide={hideToast} bottom={insets.bottom}/>:null}</View></AppCtx.Provider>;

  const v=stack[stack.length-1],Screen=SCREENS[v.screen];
  C.autoNoBill(C.K());
  const title=v.screen==='tenant'?C.tenant(v.params)?.name:v.screen==='owner'?C.owner(v.params)?.name:v.screen==='property'?C.prop(v.params)?.name:TITLES[v.screen];
  return <AppCtx.Provider value={ctx}>
    <View style={{flex:1,backgroundColor:COL.bg}}>
      <View style={[s.brand,{paddingTop:insets.top+8}]}><Text style={s.app}>Rental Manager</Text></View>
      <View style={s.header}>
        <Pressable style={s.hbtn} onPress={()=>setDrawer(true)} hitSlop={4}><Feather name="menu" size={22} color={COL.text}/></Pressable>
        {stack.length>1?<Pressable style={s.hbtn} onPress={back}><Feather name="arrow-left" size={22} color={COL.text}/></Pressable>:<View style={s.hbtn}/>}
        <View style={{flex:1}}><Text style={s.title} numberOfLines={1}>{title}</Text></View>
        {stack.length>1?<Pressable style={s.hbtn} onPress={home}><Feather name="home" size={20} color={COL.text}/></Pressable>:<View style={s.hbtn}/>}
        <View style={s.hbtn}/>
      </View>
      <Screen key={v.screen+(v.params||'')+stack.length} params={v.params} scrollRef={scroll} bottomInset={insets.bottom}/>
      {drawer?<Drawer active={SIDE_OF[v.screen]||v.screen} top={insets.top} onClose={()=>setDrawer(false)} jump={jump}/>:null}
      {sheet?<SheetHost sheet={sheet} onClose={closeSheet} toast={toastMsg?<Toast t={toastMsg} hide={hideToast} bottom={insets.bottom}/>:null}/>:null}
      {!sheet&&toastMsg?<Toast t={toastMsg} hide={hideToast} bottom={insets.bottom}/>:null}
    </View>
  </AppCtx.Provider>;
}

function Drawer({active,top,onClose,jump}){
  const [q,setQ]=useState('');
  const res=useMemo(()=>{
    const qq=q.trim().toLowerCase();if(!qq)return [];
    const d=qq.replace(/\D/g,''),hit=(...xs)=>xs.some(x=>x&&x.toLowerCase().includes(qq))||(d.length>=3&&xs.some(x=>x&&x.replace(/\D/g,'').includes(d)));
    const S=C.S;
    return [...S.tenants.filter(t=>hit(t.name,t.phone,C.roomLabel(t.room_id),C.prop(t.property_id)?.name)).map(t=>['tenant',t.id,t.name,C.place(t)+(t.moveOut&&t.moveOut<C.TODAY_ISO?' \u00B7 past':'')]),
      ...S.owners.filter(o=>hit(o.name,o.phone,o.upi)).map(o=>['owner',o.id,o.name,'Owner']),
      ...S.properties.filter(p=>hit(p.name,...p.rooms.map(r=>r.name))).map(p=>['property',p.id,p.name,'Property'])].slice(0,8);
  },[q]);
  return <View style={StyleSheet.absoluteFill}>
    <Pressable style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(0,0,0,0.6)'}]} onPress={onClose}/>
    <View style={[s.drawer,{paddingTop:top+12}]}>
      <View style={s.search}><Feather name="search" size={18} color={COL.muted}/>
        <TextInput value={q} onChangeText={setQ} placeholder="Search name, room, phone" placeholderTextColor={COL.muted} style={{flex:1,color:COL.text,fontSize:15,paddingVertical:10}}/>
        {q?<Pressable onPress={()=>setQ('')} hitSlop={8}><Feather name="x" size={18} color={COL.muted}/></Pressable>:null}</View>
      <ScrollView keyboardShouldPersistTaps="handled">
        {q.trim()?(res.length?res.map(([sc,id,n,sub])=><Pressable key={sc+id} style={s.res} onPress={()=>jump(sc,id)}><T style={{fontWeight:'600'}}>{n}</T><T v="small">{sub}</T></Pressable>)
          :<T v="small" style={{padding:12}}>No match</T>):null}
        {SIDE.map(([sc,n,icon])=><Pressable key={sc} onPress={()=>jump(sc)} style={[s.item,sc===active&&{backgroundColor:COL.alt}]}>
          <Feather name={icon} size={20} color={sc===active?COL.primary:COL.sec}/><Text style={{color:sc===active?COL.text:COL.sec,fontSize:15,fontWeight:'600'}}>{n}</Text></Pressable>)}
      </ScrollView>
    </View>
  </View>;
}
function SheetHost({sheet,onClose,toast}){
  return <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
    <KeyboardAvoidingView behavior="padding" style={{flex:1}}>
      <Pressable style={{flex:1,backgroundColor:'rgba(0,0,0,0.6)'}} onPress={onClose}/>
      <View style={s.sheet}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,paddingBottom:36}}>{sheet}</ScrollView></View>
    </KeyboardAvoidingView>
    {toast}
  </Modal>;
}
function Confirm({title,text,ok,kind,onOk,onCancel}){
  return <View><T style={{fontSize:18,fontWeight:'700'}}>{title}</T><T c="muted" style={{marginTop:8,marginBottom:20,lineHeight:21,fontSize:14}}>{text}</T>
    <Btn title={ok} kind={kind} onPress={onOk}/><Gap/><Btn title="Cancel" kind="outline" onPress={onCancel}/></View>;
}
function Toast({t,hide,bottom}){
  return <View style={[s.toast,{bottom:bottom+90}]}><Text style={{color:COL.text,flex:1,fontSize:14}}>{t.text}</Text>
    {t.undo?<Pressable onPress={()=>{t.undo();hide();}} hitSlop={8}><Text style={{color:COL.primary,fontWeight:'700',fontSize:14}}>UNDO</Text></Pressable>:null}</View>;
}

export default function App(){
  return <SafeAreaProvider><StatusBar style="light"/><Main/></SafeAreaProvider>;
}

const s=StyleSheet.create({
  brand:{backgroundColor:COL.head,paddingBottom:6,alignItems:'center'},
  header:{backgroundColor:COL.head,borderBottomWidth:1,borderBottomColor:COL.border,flexDirection:'row',alignItems:'center',paddingHorizontal:4,height:52},
  hbtn:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  app:{color:COL.primary,fontSize:20,fontWeight:'700',letterSpacing:0.5},
  title:{textAlign:'center',color:COL.text,fontSize:17,fontWeight:'600'},
  drawer:{position:'absolute',left:0,top:0,bottom:0,width:290,backgroundColor:COL.head,borderRightWidth:1,borderRightColor:COL.border,paddingHorizontal:12},
  search:{flexDirection:'row',alignItems:'center',gap:8,borderWidth:1,borderColor:COL.border,borderRadius:10,paddingHorizontal:12,marginBottom:12,backgroundColor:COL.bg},
  res:{padding:10,borderRadius:8,backgroundColor:COL.card,marginBottom:6},
  item:{flexDirection:'row',alignItems:'center',gap:14,paddingVertical:14,paddingHorizontal:12,borderRadius:10},
  sheet:{backgroundColor:COL.card,borderTopLeftRadius:16,borderTopRightRadius:16,maxHeight:'88%',borderWidth:1,borderColor:COL.border},
  toast:{position:'absolute',left:16,right:16,backgroundColor:COL.alt,borderWidth:1,borderColor:COL.border,borderRadius:10,padding:14,flexDirection:'row',alignItems:'center',gap:12},
});
