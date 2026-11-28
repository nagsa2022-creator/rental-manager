import React, { useState } from 'react';
import { View } from 'react-native';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Row, Btn, Link, Tag, Line, Empty, Field, Seg, Select, DateField, MonthBar, Page, H3, SheetBtns } from '../ui/kit';

let expFilter='all';
const Lbl=({children})=><T style={{fontSize:13,color:COL.sec,marginBottom:6}}>{children}</T>;

export default function Expenses({scrollRef,bottomInset}){
  const ctx=useApp(),k=C.K(),[filter,setFilter]=useState(expFilter);
  const list=C.expensesIn(k).filter(e=>filter==='all'||e.pid===filter).sort((a,b)=>a.date<b.date?1:-1);
  const byCat={};list.forEach(e=>byCat[e.cat]=(byCat[e.cat]||0)+e.amount);
  const add=()=>{if(!C.activeProps().length)return ctx.toast('Add a property first');ctx.sheet(<AddExpense pid={filter!=='all'?filter:C.activeProps()[0].id}/>);};
  const del=e=>ctx.ask(`Remove ${e.cat} ${C.fmt(e.amount)}?`,`${C.prop(e.pid).name}, ${C.dayMonYr(e.date)}${e.desc?' \u00B7 '+e.desc:''}. It will no longer be taken off the owner's share${e.cat==='Water bill'&&e.charge!=='none'?' or added to tenant bills':''}.`,'Remove expense',()=>ctx.run(A.delExpense(e.id)));
  return <Page scrollRef={scrollRef} bottomInset={bottomInset} bottom={<Btn title="+ Add expense" onPress={add}/>}>
    <MonthBar/>
    <Select options={[['all','All properties'],...C.S.properties.map(p=>[p.id,p.name])]} value={filter} onChange={v=>{expFilter=v;setFilter(v);}}/>
    <Card><Row><T c="muted">Total this month</T><T v="amt">{C.fmt(list.reduce((s,e)=>s+e.amount,0))}</T></Row>
      {Object.entries(byCat).map(([c,a])=><Line key={c} l={c} lc="muted" r={C.fmt(a)}/>)}</Card>
    <Card flush>{list.length?list.map(e=><View key={e.id} style={{flexDirection:'row',gap:10,paddingVertical:12,paddingHorizontal:16,borderBottomWidth:1,borderBottomColor:COL.border}}>
        <View style={{flex:1}}><T style={{fontWeight:'600'}}>{e.cat}{e.desc?': '+e.desc:''}</T>
          <Row justify="flex-start" style={{flexWrap:'wrap',marginTop:2}}><T v="small">{C.prop(e.pid).name} {'\u00B7'} {C.dayMon(e.date)}</T>
            {e.fromDeposit?<Tag>Paid from deposit</Tag>:null}
            {e.cat==='Water bill'&&e.charge!=='none'?<Tag>{e.charge==='equal'?'Split to tenants':'Charged to '+C.first(C.tenant(e.single)?.name||'')}</Tag>:null}</Row></View>
        <View style={{alignItems:'flex-end'}}><T c="red" style={{fontWeight:'700'}}>{C.fmt(e.amount)}</T><Link small title="Remove" onPress={()=>del(e)}/></View></View>)
      :<Empty>No expenses this month</Empty>}</Card>
    <T v="small" style={{margin:4}}>Every expense is taken off the owner's share, except ones paid from a tenant's deposit.</T>
  </Page>;
}

function AddExpense({pid}){
  const ctx=useApp(),k=C.K();
  const [f,setF]=useState({pid,cat:'Water bill',desc:'',amount:'',date:k===C.TODAY_ISO.slice(0,7)?C.TODAY_ISO:k+'-01',charge:'equal',single:null});
  const set=n=>v=>setF(x=>({...x,[n]:v}));
  const ts=C.tenantsIn(f.pid,(f.date||C.TODAY_ISO).slice(0,7));
  const single=f.single&&ts.some(t=>t.id===f.single)?f.single:ts[0]?.id;
  return <View><H3>Add expense</H3>
    <Select label="Property" options={C.activeProps().map(p=>[p.id,p.name])} value={f.pid} onChange={set('pid')}/>
    <View style={{marginBottom:14}}><Lbl>Type</Lbl><Seg options={C.CATS.map(c=>[c,c.replace(' bill','')])} value={f.cat} onChange={set('cat')}/></View>
    <Field label="Short description (optional)" placeholder="e.g. Plumber, Half-yearly tax" value={f.desc} onChangeText={set('desc')}/>
    <Row gap={10} align="flex-start"><Field style={{flex:1}} label="Amount" keyboard="num" value={f.amount} onChangeText={set('amount')}/>
      <DateField style={{flex:1}} label="Date" value={f.date} onChange={set('date')}/></Row>
    {f.cat==='Water bill'?<View style={{marginBottom:14}}><Lbl>Add to tenant bills?</Lbl>
      <Seg options={[['none','No'],['equal','Split equally'],['single','One tenant']]} value={f.charge} onChange={set('charge')}/>
      {f.charge==='single'?<Select style={{marginTop:8,marginBottom:0}} options={ts.map(t=>[t.id,t.name])} value={single} onChange={set('single')}/>:null}
      <T v="small" style={{marginTop:6}}>The full amount is taken off the owner's share either way. If added to tenant bills, their payments bring it back.</T></View>:null}
    <SheetBtns ok="Add expense" onOk={()=>ctx.run(A.addExpense({...f,single}))}/></View>;
}
