import React, { useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import * as C from '../logic/core';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Row, Btn, Seg, Select, KV, MonthBar, YearBar, Table, tableText, Empty, Page } from '../ui/kit';
import { openWhatsApp, shareText, sharePdf, csv } from '../platform';

const REPORTS=[['summary','Summary'],['owner','Owner statement'],['property','Property'],['tenant','Tenant ledger'],['pending','Pending dues']];
const rep={tab:'summary',mode:'year',owner:null,prop:null,tenant:null};

function build(){
  const S=C.S,K=C.K();
  if(rep.tab==='summary'){
    if(rep.mode==='year'){
      const rows=[],t=[0,0,0,0];
      for(let m=0;m<12;m++){const k=C.key(C.cur.y,m);
        const paid=S.payouts.filter(x=>x.date.startsWith(k)).reduce((s,x)=>s+x.amount,0),exp=C.expensesIn(k).reduce((s,e)=>s+e.amount,0);
        if(!C.peek(k)&&!paid&&!exp)continue;
        const TS=C.billedTenants(k),b=TS.reduce((s,x)=>s+(C.bill(x.id,k)?.total||0),0),c=TS.reduce((s,x)=>s+C.paidAmount(x.id,k),0);
        t[0]+=b;t[1]+=c;t[2]+=exp;t[3]+=paid;rows.push([C.MON[m],C.fmt(b),C.fmt(c),C.fmt(exp),C.fmt(paid)]);}
      return {title:`Yearly summary ${C.cur.y}`,head:['Month','Billed','Collected','Expenses','Paid to owners'],rows,foot:['Total',...t.map(C.fmt)]};
    }
    return {title:`Monthly summary ${C.MONTHS[C.cur.m]} ${C.cur.y}`,head:['Property','Billed','Collected','Pending','Bills+exp.','Owner share'],
      rows:C.activeProps().map(p=>{const s=C.propMonth(p.id,K);return [p.name,C.fmt(s.billed),C.fmt(s.collected),C.fmt(s.pending),C.fmt(s.elec+s.exp),C.fmt(s.share)];})};
  }
  if(rep.tab==='owner'){
    if(!S.owners.length)return null;if(!C.owner(rep.owner))rep.owner=S.owners[0].id;const o=C.owner(rep.owner),L=C.ledger(o.id);
    return {title:`Statement: ${o.name}`,phone:o.phone,balance:C.holdText(L.balance),head:['Date','Entry','Amount','Balance'],widths:[100,240,90,90],
      rows:L.entries.slice().reverse().map(e=>[C.dayMonYr(e.date),e.text,{t:C.fmt(e.amt),c:e.amt>=0?'green':'red'},C.fmt(e.bal)])};
  }
  if(rep.tab==='property'){
    if(!S.properties.length)return null;if(!C.prop(rep.prop))rep.prop=S.properties[0].id;const p=C.prop(rep.prop);
    const rows=C.tenantsIn(p.id,K).map(t=>{const b=C.bill(t.id,K);return [t.name,b?C.fmt(b.rent):'-',b?C.fmt(b.elec):'-',b?C.fmt(b.water):'-',C.fmt(C.paidAmount(t.id,K))];});
    C.expensesIn(K,p.id).forEach(e=>rows.push([`${e.cat}${e.desc?': '+e.desc:''}`,'','','',{t:C.fmt(-e.amount),c:'red'}]));
    return {title:`${p.name}: ${C.MONTHS[C.cur.m]} ${C.cur.y}`,phone:C.owner(p.owner_id)?.phone,grid:C.propMonth(p.id,K),head:['Item','Rent','Electricity','Water','Paid'],widths:[160,80,90,80,80],rows};
  }
  if(rep.tab==='tenant'){
    if(!S.tenants.length)return null;if(!C.tenant(rep.tenant))rep.tenant=S.tenants[0].id;const t=C.tenant(rep.tenant);
    const rows=Object.keys(S.months).sort().reverse().filter(m=>C.bill(t.id,m)).map(m=>{const b=C.bill(t.id,m),pa=C.paidAmount(t.id,m);
      return [`${C.monthName(m)} ${m.slice(0,4)}`,C.fmt(b.rent),C.fmt(b.elec),C.fmt(b.water),C.fmt(b.total),{t:C.fmt(pa),c:pa>=b.total?'green':'red'}];});
    return {title:`Ledger: ${t.name}`,phone:t.phone,head:['Month','Rent','Elec.','Water','Bill','Paid'],rows};
  }
  const rows=[];let tot=0;
  Object.keys(S.months).sort().forEach(m=>S.tenants.forEach(t=>{const b=C.bill(t.id,m);if(!b)return;const due=b.total-C.paidAmount(t.id,m);
    if(due>0){tot+=due;rows.push([t.name,`${C.monthName(m)} ${m.slice(0,4)}`,C.fmt(b.total),{t:C.fmt(due),c:'red'}]);}}));
  return {title:'Pending dues',head:['Tenant','Month','Bill','Still due'],widths:[140,100,90,90],rows,foot:rows.length?['Total','','',C.fmt(tot)]:null};
}

export default function Reports({scrollRef,bottomInset}){
  const ctx=useApp(),[,setN]=useState(0),upd=()=>setN(n=>n+1);
  const R=build();
  const share=()=>{const rows=tableText(R.head,R.rows,R.foot);openWhatsApp(R.phone,`*${R.title}*\n`+rows.map(r=>r.filter(Boolean).join(' | ')).join('\n'));};
  const pdf=()=>sharePdf(R.title,tableText(R.head,R.rows,R.foot)).catch(()=>ctx.toast('Could not make the PDF'));
  const excel=()=>shareText(R.title.replace(/[^\w]+/g,'_')+'.csv',csv(tableText(R.head,R.rows,R.foot)),'text/csv').then(()=>ctx.toast('Saved. Opens in Excel.'),()=>ctx.toast('Could not save the file'));
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:12}}>{REPORTS.map(([k,l])=>
      <Pressable key={k} onPress={()=>{rep.tab=k;upd();}} style={{paddingHorizontal:12,paddingVertical:8,borderRadius:16,marginRight:8,borderWidth:1,borderColor:rep.tab===k?COL.primaryDark:COL.border,backgroundColor:rep.tab===k?COL.primaryDark:COL.alt}}>
        <T style={{fontSize:13,color:'#fff'}}>{l}</T></Pressable>)}</ScrollView>
    {rep.tab==='summary'?<View style={{marginBottom:12}}><Seg options={[['year','Yearly'],['month','Monthly']]} value={rep.mode} onChange={v=>{rep.mode=v;upd();}}/></View>:null}
    {rep.tab==='summary'?(rep.mode==='year'?<YearBar/>:<MonthBar/>):null}
    {rep.tab==='owner'&&R?<Select options={C.S.owners.map(x=>[x.id,x.name])} value={rep.owner} onChange={v=>{rep.owner=v;upd();}}/>:null}
    {rep.tab==='property'&&R?<><Select options={C.S.properties.map(x=>[x.id,x.name])} value={rep.prop} onChange={v=>{rep.prop=v;upd();}}/><MonthBar/></>:null}
    {rep.tab==='tenant'&&R?<Select options={C.S.tenants.map(x=>[x.id,x.name+(x.moveOut&&x.moveOut<C.TODAY_ISO?' (past)':'')])} value={rep.tenant} onChange={v=>{rep.tenant=v;upd();}}/>:null}
    {!R?<Empty>Nothing to show yet</Empty>:<>
      {R.balance?<Card><Row><T c="muted">Balance</T><T v="amt" c="blue">{R.balance}</T></Row></Card>:null}
      {R.grid?<Card><KV s={R.grid}/></Card>:null}
      {R.rows.length?<Table head={R.head} rows={R.rows} foot={R.foot} widths={R.widths}/>:<Empty>{rep.tab==='pending'?'Nobody owes anything':'No entries yet'}</Empty>}
      <Row gap={10} style={{marginTop:4}}><Btn sm kind="wa" flex={1} title="WhatsApp" onPress={share}/><Btn sm kind="outline" flex={1} title="Save PDF" onPress={pdf}/><Btn sm kind="outline" flex={1} title="Excel" onPress={excel}/></Row></>}
  </Page>;
}
