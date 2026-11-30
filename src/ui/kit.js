import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, TextInput, ScrollView, Switch as RNSwitch, StyleSheet, PanResponder } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { COL, TONE, BADGE } from './theme';
import { useApp } from './ctx';
import * as C from '../logic/core';

// Text size setting: Large makes every font 15% bigger.
export const fz=n=>C.S&&C.S.settings&&C.S.settings.textSize==='large'?Math.round(n*1.15):n;
export function T({v,c,style,children,...p}){const f=StyleSheet.flatten([st.text,v&&st[v],c&&{color:TONE[c]||c},style]);return <Text maxFontSizeMultiplier={1.3} style={[f,{fontSize:fz(f.fontSize||14)}]} {...p}>{children}</Text>;}
export function Card({onPress,flush,hi,style,children}){
  const s=[st.card,flush&&{padding:0,overflow:'hidden'},hi&&{borderColor:COL.primary},style];
  return onPress?<Pressable onPress={onPress} style={({pressed})=>[s,pressed&&{borderColor:COL.primaryDark}]}>{children}</Pressable>:<View style={s}>{children}</View>;
}
export function Row({gap,align,justify,style,children}){return <View style={[{flexDirection:'row',alignItems:align||'center',justifyContent:justify||'space-between'},gap!=null&&{gap},style]}>{children}</View>;}
const BTN={primary:[COL.primaryDark,'#fff'],green:[COL.green,'#fff'],wa:[COL.wa,COL.bg],red:[COL.red,'#fff'],outline:['transparent',COL.text],danger:['transparent',COL.danger]};
export function Btn({title,onPress,kind='primary',sm,flex,disabled,style}){
  const [bg,fg]=BTN[kind];
  return <Pressable disabled={disabled} onPress={onPress} style={({pressed})=>[st.btn,sm&&{height:40,paddingHorizontal:14},{backgroundColor:bg},kind==='outline'&&{borderWidth:1,borderColor:COL.border},kind==='danger'&&{borderWidth:1,borderColor:COL.danger},flex!=null&&{flex},(disabled||pressed)&&{opacity:disabled?0.4:0.75},style]}>
    <Text maxFontSizeMultiplier={1.3} style={{color:fg,fontSize:fz(sm?14:15),fontWeight:'600'}} numberOfLines={1}>{title}</Text></Pressable>;
}
export const Gap=({h=10})=><View style={{height:h}}/>;
export function Link({title,onPress,style,small}){return <Pressable onPress={onPress} hitSlop={8}><Text maxFontSizeMultiplier={1.3} style={[{color:COL.primary,fontWeight:'600',fontSize:fz(small?12:14)},style]}>{title}</Text></Pressable>;}
export function Badge({b}){const [bg,fg]=BADGE[b.kind];return <View style={[st.badge,{backgroundColor:bg}]}><Text maxFontSizeMultiplier={1.3} style={{color:fg,fontSize:fz(12),fontWeight:'600'}}>{b.text}</Text></View>;}
export function Tag({children,c}){return <View style={st.tag}><Text maxFontSizeMultiplier={1.3} style={{fontSize:11,color:c?TONE[c]:COL.sec}}>{children}</Text></View>;}
export function Section({children,style}){return <Text maxFontSizeMultiplier={1.3} style={[st.section,style]}>{String(children).toUpperCase()}</Text>;}
export function Line({l,r,total,onPress,rc,lc,children}){
  const body=<View style={[st.line,total&&st.lineTotal]}>
    {typeof l==='string'?<T style={[{flex:1,fontSize:15},total&&{fontWeight:'700',fontSize:17}]} c={lc}>{l}</T>:<View style={{flex:1}}>{l}</View>}
    {typeof r==='string'?<T style={[{fontSize:15},total&&{fontWeight:'700',fontSize:17}]} c={rc}>{r}</T>:r}{children}</View>;
  return onPress?<Pressable onPress={onPress}>{body}</Pressable>:body;
}
export const Chev=()=><Feather name="chevron-right" size={20} color={COL.muted}/>;
export function Note({children}){return <View style={st.note}><Text maxFontSizeMultiplier={1.3} style={{color:COL.warning,fontSize:13}}>{children}</Text></View>;}
export function Empty({children}){return <View style={{padding:24,alignItems:'center'}}>{typeof children==='string'?<T c="muted" style={{textAlign:'center'}}>{children}</T>:children}</View>;}
export function Preview({text}){return <View style={st.preview}><Text maxFontSizeMultiplier={1.3} style={{color:COL.prevText,fontSize:13,lineHeight:21}}>{text}</Text></View>;}
export function Divider(){return <View style={{height:1,backgroundColor:COL.border}}/>;}
export function ListItem({onPress,children,right,left}){
  return <Pressable onPress={onPress} style={({pressed})=>[st.listItem,pressed&&onPress&&{backgroundColor:COL.alt}]}>{left||null}<View style={{flex:1}}>{children}</View>{right!==undefined?right:onPress?<Chev/>:null}</Pressable>;
}

export function Field({label,value,onChangeText,keyboard,placeholder,editable=true,err,error,multiline,style,onBlur,autoFocus,inputRef,returnKeyType,onSubmitEditing}){
  const kb=keyboard==='num'?'numeric':keyboard==='phone'?'phone-pad':'default';
  return <View style={[{marginBottom:14},style]}>
    {label?<T style={st.label}>{label}</T>:null}
    <TextInput maxFontSizeMultiplier={1.3} value={value==null?'':String(value)} onChangeText={onChangeText} keyboardType={kb} placeholder={placeholder} placeholderTextColor={COL.muted}
      editable={editable} multiline={multiline} onBlur={onBlur} autoFocus={autoFocus} ref={inputRef} returnKeyType={returnKeyType}
      onSubmitEditing={onSubmitEditing} blurOnSubmit={onSubmitEditing?false:undefined}
      style={[st.input,{fontSize:fz(16)},multiline&&{height:180,textAlignVertical:'top',paddingTop:12},!editable&&{opacity:0.5},(err||error)&&{borderColor:COL.danger}]}/>
    {error?<T c="red" style={{fontSize:12,marginTop:4}}>{error}</T>:null}
  </View>;
}
export function EditField({label,value,onSave,keyboard,style,editable}){
  const [v,setV]=useState(value==null?'':String(value));
  const live=useRef({});live.current={v,value,onSave,setV};
  const commit=()=>{const c=live.current;if(c.v!==String(c.value??''))c.onSave(c.v,c.setV);};
  useEffect(()=>{setV(value==null?'':String(value));},[value]);
  useEffect(()=>commit,[]);
  return <Field label={label} value={v} onChangeText={setV} keyboard={keyboard} style={style} editable={editable} onBlur={commit}/>;
}
export function Seg({options,value,onChange}){
  return <View style={st.seg}>{options.map(([v,l])=><Pressable key={v} onPress={()=>onChange(v)} style={[st.segBtn,v===value&&{backgroundColor:COL.primaryDark}]}>
    <Text maxFontSizeMultiplier={1.3} style={{color:v===value?'#fff':COL.sec,fontWeight:'600',fontSize:fz(13),textAlign:'center'}}>{l}</Text></Pressable>)}</View>;
}
export function Select({label,options,value,onChange,style}){
  const [open,setOpen]=useState(false),cur=options.find(o=>o[0]===value);
  return <View style={[{marginBottom:14},style]}>
    {label?<T style={st.label}>{label}</T>:null}
    <Pressable onPress={()=>setOpen(!open)} style={[st.input,{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}]}>
      <T style={{flex:1}} numberOfLines={1}>{cur?cur[1]:'Choose'}</T><Feather name={open?'chevron-up':'chevron-down'} size={18} color={COL.sec}/></Pressable>
    {open?<View style={st.options}>{options.map(([v,l])=><Pressable key={v} onPress={()=>{setOpen(false);onChange(v);}} style={({pressed})=>[st.option,(pressed||v===value)&&{backgroundColor:COL.alt}]}>
      <T style={v===value&&{color:COL.primary,fontWeight:'600'}}>{l}</T></Pressable>)}</View>:null}
  </View>;
}
export function Check({checked,onToggle,label,sub,right,plain}){
  return <Pressable onPress={onToggle} style={[st.check,plain&&{borderBottomWidth:0}]}>
    <View style={[st.box,checked&&{backgroundColor:COL.success,borderColor:COL.success}]}>{checked?<Feather name="check" size={16} color={COL.bg}/>:null}</View>
    <View style={{flex:1}}><T style={{fontSize:15,fontWeight:sub?'600':'400'}}>{label}</T>{sub?<T v="small">{sub}</T>:null}</View>
    {right?<T style={{fontWeight:'600',fontSize:15}}>{right}</T>:null}</Pressable>;
}
export function Toggle({value,onChange}){return <RNSwitch value={!!value} onValueChange={onChange} trackColor={{false:COL.alt,true:COL.green}} thumbColor={value?'#fff':COL.sec}/>;}
export function DateField({label,value,onChange,style}){
  const pick=()=>{const [y,m,d]=(value||C.TODAY_ISO).split('-').map(Number);
    DateTimePickerAndroid.open({value:new Date(y,m-1,d),mode:'date',onChange:(e,dt)=>{if(e.type==='set'&&dt)onChange(C.iso(dt));}});};
  return <View style={[{marginBottom:14},style]}>{label?<T style={st.label}>{label}</T>:null}
    <Pressable onPress={pick} style={[st.input,{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}]}><T>{value?C.dayMonYr(value):'Pick a date'}</T><Feather name="calendar" size={18} color={COL.sec}/></Pressable></View>;
}
const swipe=step=>PanResponder.create({
  onMoveShouldSetPanResponder:(e,g)=>Math.abs(g.dx)>20&&Math.abs(g.dy)<20,
  onPanResponderRelease:(e,g)=>{if(g.dx>50)step(-1);else if(g.dx<-50)step(1);}});
export function MonthStep({value,onChange,big,onPick}){
  const step=d=>onChange(d<0?C.prevKey(value):C.nextKey(value));
  const pan=useRef(null);pan.current=swipe(step);
  return <View style={[st.month,!big&&{marginBottom:0}]} {...pan.current.panHandlers}>
    <Pressable style={st.mbtn} onPress={()=>step(-1)} hitSlop={8}><Feather name="chevron-left" size={18} color={COL.text}/></Pressable>
    <Pressable onPress={onPick} disabled={!onPick} hitSlop={6}><T style={{fontSize:15,fontWeight:'600',minWidth:140,textAlign:'center'}}>{C.monthLong(value)}{onPick?' \u25BE':''}</T></Pressable>
    <Pressable style={st.mbtn} onPress={()=>step(1)} hitSlop={8}><Feather name="chevron-right" size={18} color={COL.text}/></Pressable></View>;
}
function MonthPicker({done}){
  const [y,setY]=useState(C.cur.y);
  return <View><H3>Pick a month</H3>
    <View style={[st.month,{marginBottom:12}]}><Pressable style={st.mbtn} onPress={()=>setY(y-1)}><Feather name="chevron-left" size={18} color={COL.text}/></Pressable>
      <T style={{fontSize:16,fontWeight:'700',minWidth:80,textAlign:'center'}}>{y}</T>
      <Pressable style={st.mbtn} onPress={()=>setY(y+1)}><Feather name="chevron-right" size={18} color={COL.text}/></Pressable></View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{C.MON.map((m,i)=>{const on=y===C.cur.y&&i===C.cur.m;
      return <Pressable key={m} onPress={()=>done(y,i)} style={[st.mcell,on&&{backgroundColor:COL.primaryDark,borderColor:COL.primaryDark}]}><T style={{fontWeight:'600',color:on?'#fff':COL.text}}>{m}</T></Pressable>;})}</View></View>;
}
export function MonthBar(){
  const {refresh,sheet,closeSheet}=useApp();
  const set=(y,m)=>{C.cur.y=y;C.cur.m=m;refresh();};
  return <MonthStep big value={C.K()} onChange={k=>{const [y,m]=k.split('-').map(Number);set(y,m-1);}} onPick={()=>sheet(<MonthPicker done={(y,m)=>{closeSheet();set(y,m);}}/>)}/>;
}
export function YearBar(){
  const {refresh}=useApp(),pan=useRef(null);pan.current=swipe(d=>{C.cur.y+=d;refresh();});
  return <View style={st.month} {...pan.current.panHandlers}><Pressable style={st.mbtn} onPress={()=>{C.cur.y--;refresh();}}><Feather name="chevron-left" size={18} color={COL.text}/></Pressable>
    <T style={{fontSize:15,fontWeight:'600',minWidth:140,textAlign:'center'}}>{C.cur.y}</T>
    <Pressable style={st.mbtn} onPress={()=>{C.cur.y++;refresh();}}><Feather name="chevron-right" size={18} color={COL.text}/></Pressable></View>;
}
export function KV({s}){
  const box=(k,v,c)=><View style={st.kvBox} key={k}><T style={{fontSize:11,color:COL.sec}} numberOfLines={1}>{k}</T><T c={c} style={{fontSize:14,fontWeight:'700',marginTop:2}} numberOfLines={1}>{v}</T></View>;
  return <View style={st.kv}>{[box('Filled',`${s.filled} of ${s.rooms}`),box('Collected',C.fmt(s.collected),'green'),box('Pending',C.fmt(s.pending),s.pending?'red':null),
    box('Electricity',s.saved?C.fmt(s.elec):'Not entered'),box('Expenses',C.fmt(s.exp)),box("Owner's share",C.fmt(s.share),'blue')]}</View>;
}
const cell=x=>x!=null&&typeof x==='object'?x:{t:x==null?'':String(x)};
export function Table({head,rows,foot,widths}){
  const w=i=>(widths&&widths[i])||100;
  const R=(cells,bold,isHead,k)=><View key={k} style={[st.tr,isHead&&{backgroundColor:COL.alt}]}>{cells.map((x,i)=>{const c=cell(x);
    return <Text maxFontSizeMultiplier={1.3} key={i} style={[{width:w(i),paddingHorizontal:8,paddingVertical:10,fontSize:isHead?12:13,color:isHead?COL.sec:c.c?TONE[c.c]:COL.text},(bold||isHead)&&{fontWeight:'700'},i===0&&{paddingLeft:16}]}>{c.t}</Text>;})}</View>;
  return <Card flush><ScrollView horizontal>
    <View>{R(head,false,true,'h')}{rows.map((r,i)=>R(r,false,false,i))}{foot?R(foot,true,false,'f'):null}</View></ScrollView></Card>;
}
export const tableText=(head,rows,foot)=>[head,...rows,...(foot?[foot]:[])].map(r=>r.map(x=>cell(x).t));

export const st=StyleSheet.create({
  text:{color:COL.text,fontSize:14},muted:{color:COL.sec,fontSize:13},small:{color:COL.muted,fontSize:12},big:{fontSize:26,fontWeight:'700'},
  name:{fontSize:16,fontWeight:'600'},amt:{fontSize:18,fontWeight:'700'},
  card:{backgroundColor:COL.card,borderWidth:1,borderColor:COL.border,borderRadius:12,padding:14,marginBottom:10},
  btn:{height:48,borderRadius:10,paddingHorizontal:18,alignItems:'center',justifyContent:'center'},
  badge:{paddingHorizontal:10,paddingVertical:4,borderRadius:12},
  tag:{paddingHorizontal:8,paddingVertical:2,borderRadius:10,backgroundColor:COL.alt,marginLeft:6,alignSelf:'center'},
  section:{fontSize:12,fontWeight:'700',letterSpacing:0.8,color:COL.sec,marginTop:20,marginBottom:8,marginHorizontal:4},
  line:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:8,gap:10},
  lineTotal:{borderTopWidth:1,borderTopColor:COL.border,marginTop:4,paddingTop:12},
  note:{backgroundColor:'rgba(210,153,34,0.1)',borderWidth:1,borderColor:'rgba(210,153,34,0.3)',borderRadius:10,padding:12,marginBottom:12},
  preview:{backgroundColor:COL.prevBg,borderWidth:1,borderColor:COL.prevBorder,borderRadius:10,padding:14,marginTop:12},
  listItem:{flexDirection:'row',alignItems:'center',paddingVertical:14,paddingHorizontal:16,borderBottomWidth:1,borderBottomColor:COL.border,gap:10},
  label:{fontSize:13,color:COL.sec,marginBottom:6},
  input:{minHeight:48,borderWidth:1,borderColor:COL.field,backgroundColor:COL.bg,borderRadius:10,paddingHorizontal:14,color:COL.text,fontSize:16},
  seg:{flexDirection:'row',backgroundColor:COL.bg,borderWidth:1,borderColor:COL.border,borderRadius:10,padding:3,gap:3},
  segBtn:{flex:1,minHeight:40,borderRadius:8,alignItems:'center',justifyContent:'center',paddingHorizontal:4},
  options:{borderWidth:1,borderColor:COL.border,borderRadius:10,marginTop:4,backgroundColor:COL.card,overflow:'hidden'},
  option:{paddingVertical:13,paddingHorizontal:14,borderBottomWidth:1,borderBottomColor:COL.border},
  check:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:14,borderBottomWidth:1,borderBottomColor:COL.border},
  box:{width:24,height:24,borderRadius:6,borderWidth:2,borderColor:COL.field,alignItems:'center',justifyContent:'center'},
  month:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,marginBottom:10},
  mcell:{width:'31%',paddingVertical:12,borderRadius:10,borderWidth:1,borderColor:COL.border,backgroundColor:COL.alt,alignItems:'center'},
  avatar:{width:36,height:36,borderRadius:18,backgroundColor:COL.alt,borderWidth:1,borderColor:COL.border,alignItems:'center',justifyContent:'center'},
  fab:{position:'absolute',right:16,width:56,height:56,borderRadius:28,backgroundColor:COL.primaryDark,alignItems:'center',justifyContent:'center',elevation:4},
  mbtn:{width:34,height:34,borderRadius:17,borderWidth:1,borderColor:COL.border,backgroundColor:COL.card,alignItems:'center',justifyContent:'center'},
  kv:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:6,marginTop:10},kvBox:{backgroundColor:COL.alt,borderRadius:8,paddingVertical:7,paddingHorizontal:8,width:'32.5%'},
  tr:{flexDirection:'row',borderBottomWidth:1,borderBottomColor:COL.border},
});

export function Page({scrollRef,bottom,bottomInset=0,fab,children}){
  const pad=(bottom?96:32)+(fab?72:0)+bottomInset;
  return <View style={{flex:1}}>
    <ScrollView ref={scrollRef} contentContainerStyle={{padding:16,paddingTop:12,paddingBottom:pad}} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    {fab?<Pressable onPress={fab} style={({pressed})=>[st.fab,{bottom:(bottom?84:16)+bottomInset},pressed&&{opacity:0.8}]} hitSlop={6}><Feather name="plus" size={28} color="#fff"/></Pressable>:null}
    {bottom?<View style={{position:'absolute',left:0,right:0,bottom:0,padding:12,paddingBottom:12+bottomInset,backgroundColor:COL.head,borderTopWidth:1,borderTopColor:COL.border}}>{bottom}</View>:null}
  </View>;
}
export const H3=({children,sub})=><View style={{marginBottom:16}}><T style={{fontSize:18,fontWeight:'700'}}>{children}</T>{sub?<T c="muted" style={{marginTop:6}}>{sub}</T>:null}</View>;
// Two half-width slots in one row. An empty slot keeps the other at half width.
export const Pair=({a,b,style})=><View style={[{flexDirection:'row',gap:10},style]}><View style={{flex:1}}>{a||null}</View><View style={{flex:1}}>{b||null}</View></View>;
export function SheetBtns({ok,onOk,kind}){
  const {closeSheet}=useApp();
  return <Pair style={{marginTop:4}} a={<Btn title="Cancel" kind="outline" onPress={closeSheet}/>} b={<Btn title={ok} kind={kind||'primary'} onPress={onOk}/>}/>;
}
const initials=n=>(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
export const Avatar=({name,dim})=><View style={[st.avatar,dim&&{opacity:0.5}]}><T style={{fontSize:13,fontWeight:'700',color:COL.primary}}>{initials(name)}</T></View>;
// Edit pages: nothing changes until Save. Leaving with changes asks first (see the guard in App.js).
export function EditPage({dirty,onSave,scrollRef,bottomInset,children}){
  const ctx=useApp();
  useEffect(()=>{ctx.setGuard(dirty);},[dirty]);
  useEffect(()=>()=>ctx.setGuard(false),[]);
  return <Page scrollRef={scrollRef} bottomInset={bottomInset} bottom={<Pair a={<Btn title="Cancel" kind="outline" onPress={ctx.back}/>} b={<Btn title="Save" disabled={!dirty} onPress={onSave}/>}/>}>{children}</Page>;
}
