import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, TextInput, ScrollView, Switch as RNSwitch, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { COL, TONE, BADGE } from './theme';
import { useApp } from './ctx';
import * as C from '../logic/core';

export function T({v,c,style,children,...p}){return <Text style={[st.text,v&&st[v],c&&{color:TONE[c]||c},style]} {...p}>{children}</Text>;}
export function Card({onPress,flush,hi,style,children}){
  const s=[st.card,flush&&{padding:0,overflow:'hidden'},hi&&{borderColor:COL.primary},style];
  return onPress?<Pressable onPress={onPress} style={({pressed})=>[s,pressed&&{borderColor:COL.primaryDark}]}>{children}</Pressable>:<View style={s}>{children}</View>;
}
export function Row({gap,align,justify,style,children}){return <View style={[{flexDirection:'row',alignItems:align||'center',justifyContent:justify||'space-between'},gap!=null&&{gap},style]}>{children}</View>;}
const BTN={primary:[COL.primaryDark,'#fff'],green:[COL.green,'#fff'],wa:[COL.wa,COL.bg],red:[COL.red,'#fff'],outline:['transparent',COL.text],danger:['transparent',COL.danger]};
export function Btn({title,onPress,kind='primary',sm,flex,disabled,style}){
  const [bg,fg]=BTN[kind];
  return <Pressable disabled={disabled} onPress={onPress} style={({pressed})=>[st.btn,sm&&{height:40,paddingHorizontal:14},{backgroundColor:bg},kind==='outline'&&{borderWidth:1,borderColor:COL.border},kind==='danger'&&{borderWidth:1,borderColor:COL.danger},flex!=null&&{flex},(disabled||pressed)&&{opacity:disabled?0.4:0.75},style]}>
    <Text style={{color:fg,fontSize:sm?14:15,fontWeight:'600'}} numberOfLines={1}>{title}</Text></Pressable>;
}
export const Gap=({h=10})=><View style={{height:h}}/>;
export function Link({title,onPress,style,small}){return <Pressable onPress={onPress} hitSlop={8}><Text style={[{color:COL.primary,fontWeight:'600',fontSize:small?12:14},style]}>{title}</Text></Pressable>;}
export function Badge({b}){const [bg,fg]=BADGE[b.kind];return <View style={[st.badge,{backgroundColor:bg}]}><Text style={{color:fg,fontSize:12,fontWeight:'600'}}>{b.text}</Text></View>;}
export function Tag({children,c}){return <View style={st.tag}><Text style={{fontSize:11,color:c?TONE[c]:COL.sec}}>{children}</Text></View>;}
export function Section({children,style}){return <Text style={[st.section,style]}>{String(children).toUpperCase()}</Text>;}
export function Line({l,r,total,onPress,rc,lc,children}){
  const body=<View style={[st.line,total&&st.lineTotal]}>
    {typeof l==='string'?<T style={[{flex:1,fontSize:15},total&&{fontWeight:'700',fontSize:17}]} c={lc}>{l}</T>:<View style={{flex:1}}>{l}</View>}
    {typeof r==='string'?<T style={[{fontSize:15},total&&{fontWeight:'700',fontSize:17}]} c={rc}>{r}</T>:r}{children}</View>;
  return onPress?<Pressable onPress={onPress}>{body}</Pressable>:body;
}
export const Chev=()=><Feather name="chevron-right" size={20} color={COL.muted}/>;
export function Note({children}){return <View style={st.note}><Text style={{color:COL.warning,fontSize:13}}>{children}</Text></View>;}
export function Empty({children}){return <View style={{padding:24,alignItems:'center'}}>{typeof children==='string'?<T c="muted" style={{textAlign:'center'}}>{children}</T>:children}</View>;}
export function Preview({text}){return <View style={st.preview}><Text style={{color:COL.prevText,fontSize:13,lineHeight:21}}>{text}</Text></View>;}
export function Divider(){return <View style={{height:1,backgroundColor:COL.border}}/>;}
export function ListItem({onPress,children,right}){
  return <Pressable onPress={onPress} style={({pressed})=>[st.listItem,pressed&&onPress&&{backgroundColor:COL.alt}]}><View style={{flex:1}}>{children}</View>{right!==undefined?right:onPress?<Chev/>:null}</Pressable>;
}

export function Field({label,value,onChangeText,keyboard,placeholder,editable=true,err,multiline,style,onBlur,autoFocus}){
  const kb=keyboard==='num'?'numeric':keyboard==='phone'?'phone-pad':'default';
  return <View style={[{marginBottom:14},style]}>
    {label?<T style={st.label}>{label}</T>:null}
    <TextInput value={value==null?'':String(value)} onChangeText={onChangeText} keyboardType={kb} placeholder={placeholder} placeholderTextColor={COL.muted}
      editable={editable} multiline={multiline} onBlur={onBlur} autoFocus={autoFocus}
      style={[st.input,multiline&&{height:180,textAlignVertical:'top',paddingTop:12},!editable&&{opacity:0.5},err&&{borderColor:COL.danger}]}/>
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
    <Text style={{color:v===value?'#fff':COL.sec,fontWeight:'600',fontSize:13,textAlign:'center'}}>{l}</Text></Pressable>)}</View>;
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
export function MonthStep({value,onChange,big}){
  const step=d=>onChange(d<0?C.prevKey(value):C.nextKey(value));
  return <View style={[st.month,!big&&{marginBottom:0}]}>
    <Pressable style={st.mbtn} onPress={()=>step(-1)} hitSlop={6}><Feather name="chevron-left" size={22} color={COL.text}/></Pressable>
    <T style={{fontSize:big?18:16,fontWeight:'600',minWidth:150,textAlign:'center'}}>{C.monthLong(value)}</T>
    <Pressable style={st.mbtn} onPress={()=>step(1)} hitSlop={6}><Feather name="chevron-right" size={22} color={COL.text}/></Pressable></View>;
}
export function MonthBar(){
  const {refresh}=useApp();
  return <MonthStep big value={C.K()} onChange={k=>{const [y,m]=k.split('-').map(Number);C.cur.y=y;C.cur.m=m-1;refresh();}}/>;
}
export function YearBar(){
  const {refresh}=useApp();
  return <View style={st.month}><Pressable style={st.mbtn} onPress={()=>{C.cur.y--;refresh();}}><Feather name="chevron-left" size={22} color={COL.text}/></Pressable>
    <T style={{fontSize:18,fontWeight:'600',minWidth:150,textAlign:'center'}}>{C.cur.y}</T>
    <Pressable style={st.mbtn} onPress={()=>{C.cur.y++;refresh();}}><Feather name="chevron-right" size={22} color={COL.text}/></Pressable></View>;
}
export function KV({s}){
  const box=(k,v,c)=><View style={st.kvBox} key={k}><T style={{fontSize:11,color:COL.sec}}>{k}</T><T c={c} style={{fontSize:15,fontWeight:'700',marginTop:2}}>{v}</T></View>;
  return <View style={st.kv}>{[box('Rooms filled',`${s.filled} of ${s.rooms}`),box('Rent collected',C.fmt(s.collected),'green'),box('Pending',C.fmt(s.pending),s.pending?'red':null),
    box('Electricity bill',s.saved?C.fmt(s.elec):'Not entered'),box('Expenses',C.fmt(s.exp)),box("Owner's share",C.fmt(s.share),'blue')]}</View>;
}
const cell=x=>x!=null&&typeof x==='object'?x:{t:x==null?'':String(x)};
export function Table({head,rows,foot,widths}){
  const w=i=>(widths&&widths[i])||100;
  const R=(cells,bold,isHead,k)=><View key={k} style={[st.tr,isHead&&{backgroundColor:COL.alt}]}>{cells.map((x,i)=>{const c=cell(x);
    return <Text key={i} style={[{width:w(i),paddingHorizontal:8,paddingVertical:10,fontSize:isHead?12:13,color:isHead?COL.sec:c.c?TONE[c.c]:COL.text},(bold||isHead)&&{fontWeight:'700'},i===0&&{paddingLeft:16}]}>{c.t}</Text>;})}</View>;
  return <Card flush><ScrollView horizontal>
    <View>{R(head,false,true,'h')}{rows.map((r,i)=>R(r,false,false,i))}{foot?R(foot,true,false,'f'):null}</View></ScrollView></Card>;
}
export const tableText=(head,rows,foot)=>[head,...rows,...(foot?[foot]:[])].map(r=>r.map(x=>cell(x).t));

export const st=StyleSheet.create({
  text:{color:COL.text,fontSize:14},muted:{color:COL.sec,fontSize:13},small:{color:COL.muted,fontSize:12},big:{fontSize:26,fontWeight:'700'},
  name:{fontSize:16,fontWeight:'600'},amt:{fontSize:18,fontWeight:'700'},
  card:{backgroundColor:COL.card,borderWidth:1,borderColor:COL.border,borderRadius:12,padding:16,marginBottom:12},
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
  input:{minHeight:48,borderWidth:1,borderColor:COL.border,backgroundColor:COL.bg,borderRadius:10,paddingHorizontal:14,color:COL.text,fontSize:16},
  seg:{flexDirection:'row',backgroundColor:COL.bg,borderWidth:1,borderColor:COL.border,borderRadius:10,padding:3,gap:3},
  segBtn:{flex:1,minHeight:40,borderRadius:8,alignItems:'center',justifyContent:'center',paddingHorizontal:4},
  options:{borderWidth:1,borderColor:COL.border,borderRadius:10,marginTop:4,backgroundColor:COL.card,overflow:'hidden'},
  option:{paddingVertical:13,paddingHorizontal:14,borderBottomWidth:1,borderBottomColor:COL.border},
  check:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:14,borderBottomWidth:1,borderBottomColor:COL.border},
  box:{width:24,height:24,borderRadius:6,borderWidth:2,borderColor:COL.border,alignItems:'center',justifyContent:'center'},
  month:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:12,marginBottom:16},
  mbtn:{width:44,height:44,borderRadius:22,borderWidth:1,borderColor:COL.border,backgroundColor:COL.card,alignItems:'center',justifyContent:'center'},
  kv:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:12},kvBox:{backgroundColor:COL.alt,borderRadius:8,padding:10,width:'48.5%'},
  tr:{flexDirection:'row',borderBottomWidth:1,borderBottomColor:COL.border},
});

export function Page({scrollRef,bottom,bottomInset=0,children}){
  return <View style={{flex:1}}>
    <ScrollView ref={scrollRef} contentContainerStyle={{padding:16,paddingBottom:(bottom?96:32)+bottomInset}} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    {bottom?<View style={{position:'absolute',left:0,right:0,bottom:0,padding:12,paddingBottom:12+bottomInset,backgroundColor:COL.head,borderTopWidth:1,borderTopColor:COL.border}}>{bottom}</View>:null}
  </View>;
}
export const H3=({children,sub})=><View style={{marginBottom:16}}><T style={{fontSize:18,fontWeight:'700'}}>{children}</T>{sub?<T c="muted" style={{marginTop:6}}>{sub}</T>:null}</View>;
export function SheetBtns({ok,onOk,kind}){
  const {closeSheet}=useApp();
  return <View style={{marginTop:4}}><Btn title={ok} kind={kind||'primary'} onPress={onOk}/><Gap/><Btn title="Cancel" kind="outline" onPress={closeSheet}/></View>;
}
