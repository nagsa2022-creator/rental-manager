import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { View, Text, Pressable, ScrollView, Modal, TextInput, BackHandler, KeyboardAvoidingView, AppState, Keyboard, StyleSheet } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import * as C from './src/logic/core';
import { initDb, loadState, saveState } from './src/storage';
import { scheduleReminders } from './src/platform';
import { autoBackupIfDue } from './src/screens/More';
import { AppCtx, useApp } from './src/ui/ctx';
import { COL } from './src/ui/theme';
import { T, Btn, Pair, fz } from './src/ui/kit';
import Setup from './src/screens/Setup';
import Home from './src/screens/Home';
import { Utility, Bills, Collect } from './src/screens/Money';
import { Owners, Owner, OwnerEdit } from './src/screens/Owners';
import { Properties, Property, PropertyEdit } from './src/screens/Properties';
import { Tenants, Tenant, TenantEdit } from './src/screens/Tenants';
import Expenses from './src/screens/Expenses';
import Reports from './src/screens/Reports';
import { More, Template } from './src/screens/More';

const SCREENS={home:Home,utility:Utility,bills:Bills,collect:Collect,owners:Owners,owner:Owner,ownerEdit:OwnerEdit,properties:Properties,property:Property,propertyEdit:PropertyEdit,
  tenants:Tenants,tenant:Tenant,tenantEdit:TenantEdit,expenses:Expenses,reports:Reports,more:More,template:Template,search:Search};
const TITLES={home:'Home',utility:'Electricity bills',bills:'Send bills',collect:'Collect rent and electricity',owners:'Owners',properties:'Properties',tenants:'Tenants',expenses:'Other expenses',
  reports:'Reports',more:'More',template:'Bill and reminder messages',ownerEdit:'Edit owner',propertyEdit:'Edit property',tenantEdit:'Edit tenant',search:'Search'};
const TABS=[['home','Home','home'],['utility','Electricity','zap'],['tenants','Tenants','users'],['properties','Properties','briefcase'],['more','More','menu']];
const TAB_OF={owners:'more',owner:'more',ownerEdit:'more',expenses:'more',reports:'more',template:'more',bills:'home',collect:'home',property:'properties',propertyEdit:'properties',tenant:'tenants',tenantEdit:'tenants'};
const EDIT_OF={owner:'ownerEdit',property:'propertyEdit',tenant:'tenantEdit'};
const FOUND={owner:C.owner,property:C.prop,tenant:C.tenant};

let booted=null;
function boot(){if(booted)return booted;C.setNewMode('split');let s=null;try{initDb();s=loadState();}catch(e){s=null;}if(s)C.setS(s);booted={ready:!!s};return booted;}

function Main(){
  const insets=useSafeAreaInsets();
  const [ready,setReady]=useState(()=>boot().ready);
  const [,setTick]=useState(0);
  const [stack,setStack]=useState([{screen:'home'}]);
  const [sheet,setSheet]=useState(null);
  const [kb,setKb]=useState(false);
  const [toastMsg,setToast]=useState(null);
  const toastTimer=useRef(null);
  const scroll=useRef(null);
  const guard=useRef(false);

  const refresh=useCallback(()=>setTick(t=>t+1),[]);
  const persist=useCallback(()=>{saveState(C.S);scheduleReminders();},[]);
  const hideToast=useCallback(()=>{clearTimeout(toastTimer.current);setToast(null);},[]);
  const toast=useCallback((text,undo)=>{if(!text)return;clearTimeout(toastTimer.current);setToast({text,undo});toastTimer.current=setTimeout(()=>setToast(null),5000);},[]);
  const closeSheet=useCallback(()=>setSheet(null),[]);
  const top=()=>scroll.current?.scrollTo?.({y:0,animated:false});
  const setGuard=useCallback(v=>{guard.current=!!v;},[]);
  // Leaving an Edit page with unsaved changes asks first.
  const leave=useCallback(fn=>{
    if(!guard.current)return fn();
    setSheet(<Confirm title="Discard changes?" text="Your changes on this page are not saved." ok="Discard" kind="red" cancel="Keep editing"
      onOk={()=>{setSheet(null);guard.current=false;fn();}} onCancel={()=>setSheet(null)}/>);
  },[]);
  const go=useCallback((screen,params)=>{setStack(s=>[...s,{screen,params}]);setTimeout(top,0);},[]);
  const replace=useCallback((screen,params)=>{setStack(s=>[...s.slice(0,-1),{screen,params}]);setTimeout(top,0);},[]);
  const back=useCallback(()=>leave(()=>setStack(s=>s.length>1?s.slice(0,-1):s)),[leave]);
  const jump=useCallback((screen,params)=>leave(()=>{setStack(screen==='home'?[{screen:'home'}]:params?[{screen:TAB_OF[screen]||'home'},{screen,params}]:[{screen}]);setTimeout(top,0);}),[leave]);
  const home=useCallback(()=>jump('home'),[jump]);
  const ask=useCallback((title,text,ok,fn,kind)=>setSheet(<Confirm title={title} text={text} ok={ok} kind={kind||'red'} onOk={()=>{setSheet(null);fn();}} onCancel={()=>setSheet(null)}/>),[]);
  const run=useCallback((res,opt={})=>{
    if(!res)return res;
    if(!res.ok){toast(res.msg);return res;}
    persist();if(opt.close!==false)setSheet(null);
    const n=typeof opt.back==='number'?opt.back:(res.back||opt.back)?1:0;
    if(n){guard.current=false;setStack(s=>s.length>n?s.slice(0,-n):s.slice(0,1));}
    if(opt.go)go(...opt.go);
    toast(res.msg,res.undo?()=>{res.undo();persist();refresh();}:null);refresh();return res;
  },[persist,toast,refresh,go]);
  const ctx=useMemo(()=>({refresh,persist,toast,go,replace,back,home,jump,ask,run,setGuard,sheet:setSheet,closeSheet}),[refresh,persist,toast,go,replace,back,home,jump,ask,run,setGuard,closeSheet]);

  useEffect(()=>{
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(sheet){setSheet(null);return true;}
      if(stack.length>1){back();return true;}
      if(stack[0].screen!=='home'){jump('home');return true;}
      return false;
    });
    return ()=>sub.remove();
  },[sheet,stack,back,jump]);
  useEffect(()=>{
    const a=Keyboard.addListener('keyboardDidShow',()=>setKb(true)),b=Keyboard.addListener('keyboardDidHide',()=>setKb(false));
    return ()=>{a.remove();b.remove();};
  },[]);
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
  const found=FOUND[v.screen]&&FOUND[v.screen](v.params);
  const title=v.screen==='tenant'||v.screen==='owner'||v.screen==='property'?found?.name:TITLES[v.screen];
  const active=[...stack].reverse().map(x=>TAB_OF[x.screen]||(TABS.some(t=>t[0]===x.screen)?x.screen:null)).find(Boolean)||'home';
  const bar=!kb,isEdit=v.screen.endsWith('Edit');
  return <AppCtx.Provider value={ctx}>
    <View style={{flex:1,backgroundColor:COL.bg}}>
      {v.screen==='home'?<View style={[s.brand,{paddingTop:insets.top+6}]}><Text maxFontSizeMultiplier={1.3} style={s.app}>Rental Manager</Text></View>:<View style={{height:insets.top,backgroundColor:COL.head}}/>}
      <View style={s.header}>
        {stack.length>1?<Pressable style={s.hbtn} onPress={back}><Feather name="arrow-left" size={22} color={COL.text}/></Pressable>:<View style={{width:14}}/>}
        <Text maxFontSizeMultiplier={1.3} style={[s.title,{fontSize:fz(17)}]} numberOfLines={1}>{title}</Text>
        {EDIT_OF[v.screen]&&found?<Pressable style={s.hedit} onPress={()=>go(EDIT_OF[v.screen],v.params)} hitSlop={6}><Feather name="edit-2" size={15} color={COL.primary}/><Text maxFontSizeMultiplier={1.3} style={s.editTxt}>Edit</Text></Pressable>:null}
        {!isEdit&&v.screen!=='search'?<Pressable style={s.hbtn} onPress={()=>go('search')}><Feather name="search" size={20} color={COL.text}/></Pressable>:<View style={{width:8}}/>}
      </View>
      <Screen key={v.screen+(v.params||'')+stack.length} params={v.params} scrollRef={scroll} bottomInset={bar?0:insets.bottom}/>
      {bar?<View style={[s.tabs,{paddingBottom:insets.bottom}]}>{TABS.map(([sc,l,ic])=>{const on=sc===active;
        return <Pressable key={sc} style={s.tab} onPress={()=>jump(sc)}><Feather name={ic} size={20} color={on?COL.primary:COL.muted}/>
          <Text maxFontSizeMultiplier={1.3} style={{fontSize:11,marginTop:3,fontWeight:'600',color:on?COL.primary:COL.muted}}>{l}</Text></Pressable>;})}</View>:null}
      {sheet?<SheetHost sheet={sheet} onClose={closeSheet} toast={toastMsg?<Toast t={toastMsg} hide={hideToast} bottom={insets.bottom}/>:null}/>:null}
      {!sheet&&toastMsg?<Toast t={toastMsg} hide={hideToast} bottom={insets.bottom+(bar?64:0)}/>:null}
    </View>
  </AppCtx.Provider>;
}

function Search(){
  const ctx=useApp(),[q,setQ]=useState('');
  const res=useMemo(()=>{
    const qq=q.trim().toLowerCase();if(!qq)return [];
    const d=qq.replace(/\D/g,''),hit=(...xs)=>xs.some(x=>x&&x.toLowerCase().includes(qq))||(d.length>=3&&xs.some(x=>x&&x.replace(/\D/g,'').includes(d)));
    const S=C.S;
    return [...S.tenants.filter(t=>hit(t.name,t.phone,C.roomLabel(t.room_id),C.prop(t.property_id)?.name)).map(t=>['tenant',t.id,t.name,C.place(t)+(t.moveOut&&t.moveOut<C.TODAY_ISO?' \u00B7 past':'')]),
      ...S.owners.filter(o=>hit(o.name,o.phone,o.upi)).map(o=>['owner',o.id,o.name,'Owner']),
      ...S.properties.filter(p=>hit(p.name,...p.rooms.map(r=>r.name))).map(p=>['property',p.id,p.name,'Property'])].slice(0,20);
  },[q]);
  return <View style={{flex:1,padding:16}}>
    <View style={s.search}><Feather name="search" size={18} color={COL.muted}/>
      <TextInput maxFontSizeMultiplier={1.3} autoFocus value={q} onChangeText={setQ} placeholder="Name, flat or room, phone" placeholderTextColor={COL.muted} style={{flex:1,color:COL.text,fontSize:fz(15),paddingVertical:10}}/>
      {q?<Pressable onPress={()=>setQ('')} hitSlop={8}><Feather name="x" size={18} color={COL.muted}/></Pressable>:null}</View>
    <ScrollView keyboardShouldPersistTaps="handled">
      {q.trim()?(res.length?res.map(([sc,id,n,sub])=><Pressable key={sc+id} style={s.res} onPress={()=>ctx.replace(sc,id)}><T style={{fontWeight:'600'}}>{n}</T><T v="small">{sub}</T></Pressable>)
        :<T v="small" style={{padding:12}}>No match</T>):null}
    </ScrollView>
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
function Confirm({title,text,ok,kind,onOk,onCancel,cancel='Cancel'}){
  return <View><T style={{fontSize:18,fontWeight:'700'}}>{title}</T><T c="muted" style={{marginTop:8,marginBottom:20,lineHeight:21,fontSize:14}}>{text}</T>
    <Pair a={<Btn title={cancel} kind="outline" onPress={onCancel}/>} b={<Btn title={ok} kind={kind} onPress={onOk}/>}/></View>;
}
function Toast({t,hide,bottom}){
  return <View style={[s.toast,{bottom:bottom+90}]}><Text maxFontSizeMultiplier={1.3} style={{color:COL.text,flex:1,fontSize:14}}>{t.text}</Text>
    {t.undo?<Pressable onPress={()=>{t.undo();hide();}} hitSlop={8}><Text maxFontSizeMultiplier={1.3} style={{color:COL.primary,fontWeight:'700',fontSize:14}}>UNDO</Text></Pressable>:null}</View>;
}

export default function App(){
  return <SafeAreaProvider><StatusBar style="light"/><Main/></SafeAreaProvider>;
}

const s=StyleSheet.create({
  brand:{backgroundColor:COL.head,paddingBottom:2,alignItems:'center'},
  header:{backgroundColor:COL.head,borderBottomWidth:1,borderBottomColor:COL.border,flexDirection:'row',alignItems:'center',paddingHorizontal:4,height:50},
  hbtn:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  hedit:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:12,height:34,borderRadius:17,borderWidth:1,borderColor:COL.border,marginRight:2},
  editTxt:{color:COL.primary,fontWeight:'600',fontSize:14},
  app:{color:COL.primary,fontSize:20,fontWeight:'700',letterSpacing:0.5},
  title:{flex:1,color:COL.text,fontWeight:'600'},
  tabs:{flexDirection:'row',backgroundColor:COL.head,borderTopWidth:1,borderTopColor:COL.border},
  tab:{flex:1,alignItems:'center',justifyContent:'center',paddingTop:8,paddingBottom:8},
  search:{flexDirection:'row',alignItems:'center',gap:8,borderWidth:1,borderColor:COL.field,borderRadius:10,paddingHorizontal:12,marginBottom:12,backgroundColor:COL.card},
  res:{padding:12,borderRadius:10,backgroundColor:COL.card,borderWidth:1,borderColor:COL.border,marginBottom:8},
  sheet:{backgroundColor:COL.card,borderTopLeftRadius:16,borderTopRightRadius:16,maxHeight:'88%',borderWidth:1,borderColor:COL.border},
  toast:{position:'absolute',left:16,right:16,backgroundColor:COL.alt,borderWidth:1,borderColor:COL.border,borderRadius:10,padding:14,flexDirection:'row',alignItems:'center',gap:12},
});
