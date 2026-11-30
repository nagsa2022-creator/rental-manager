import React, { useState, useRef } from 'react';
import { View, TextInput, Pressable } from 'react-native';
import * as C from '../logic/core';
import * as A from '../logic/actions';
import { useApp } from '../ui/ctx';
import { COL } from '../ui/theme';
import { T, Card, Btn, Section, Seg, Toggle, Preview, ListItem, Page, Gap, st, Field, H3, SheetBtns } from '../ui/kit';
import { upgradeData } from '../storage';
import { shareText, csv, pickBackupFile, chooseBackupFolder, writeToFolder, askNotificationPermission } from '../platform';

const backupName=()=>`rental-backup-${C.TODAY_ISO}`;
export async function backupNow(ctx){
  try{await shareText(backupName()+'.json',JSON.stringify(C.S,null,1),'application/json');
    C.S.settings.lastBackup=C.TODAY_ISO;ctx.persist();ctx.refresh();ctx.toast('Backup saved. Keep it in Google Drive or send it to yourself.');
  }catch(e){ctx.toast('Backup failed. Please try again.');}
}
export async function autoBackupIfDue(persist,toast){
  const s=C.S.settings;if(!s.autoBackup||!s.backupDir)return;
  const last=s.lastAuto?Math.floor((C.TODAY-new Date(s.lastAuto))/86400000):99;if(last<7)return;
  try{await writeToFolder(s.backupDir,backupName(),JSON.stringify(C.S,null,1));s.lastAuto=s.lastBackup=C.TODAY_ISO;persist();}
  catch(e){toast('Automatic backup failed. Turn it on again in More.');}
}
export async function restoreFlow(ctx,onDone){
  let d;
  try{const text=await pickBackupFile();if(text==null)return;d=JSON.parse(text);if(!A.isBackup(d))throw 0;}
  catch(e){return ctx.toast('That file is not a Rental Manager backup');}
  ctx.ask('Restore this backup?',`It has ${d.owners.length} owners, ${d.properties.length} properties and ${d.tenants.length} tenants. All current data will be replaced.`,'Restore',()=>{
    const before=C.S;C.setS(upgradeData(d));ctx.persist();
    if(onDone)onDone();else{ctx.home();ctx.toast('Backup restored',before?()=>{C.setS(before);ctx.persist();ctx.refresh();}:null);ctx.refresh();}
  },'primary');
}
function exportAll(ctx){
  const S=C.S,rows=[['Section','Date / Month','Property','Name','Rent','Electricity','Water','Total','Paid','Note']];
  Object.keys(S.months).sort().forEach(m=>S.tenants.forEach(t=>{const b=C.bill(t.id,m);if(b)rows.push(['Bill',m,C.prop(t.property_id).name,t.name,b.rent,b.elec,b.water,b.total,C.paidAmount(t.id,m),C.status(t.id,m)]);}));
  S.expenses.forEach(e=>rows.push(['Expense',e.date,C.prop(e.pid).name,e.cat,'','','',e.amount,'',e.desc+(e.fromDeposit?' (from deposit)':'')]));
  S.payouts.forEach(x=>rows.push(['Owner payment',x.date,'',C.owner(x.owner_id).name,'','','',x.amount,'',x.method+(x.note?' '+x.note:'')]));
  shareText(`rental-export-${C.TODAY_ISO}.csv`,csv(rows),'text/csv').then(()=>ctx.toast('Export saved. Opens in Excel.'),()=>ctx.toast('Could not save the file'));
}

function Sw({s,setOpt,id,a,b,on}){return <ListItem right={<Toggle value={s[id]} onChange={on||(v=>setOpt(id,v))}/>}><T v="name">{a}</T><T v="small">{b}</T></ListItem>;}
function MyDetails(){
  const ctx=useApp(),m=C.S.settings.me||{};const [f,setF]=useState({name:m.name||'',phone:m.phone||'',upi:m.upi||''});const set=k=>v=>setF(x=>({...x,[k]:v}));
  return <View><H3 sub="Shown on bills when tenants pay you">My details</H3>
    <Field label="Name" value={f.name} onChangeText={set('name')}/>
    <Field label="Phone" keyboard="phone" placeholder="98765 43210" value={f.phone} onChangeText={set('phone')}/>
    <Field label="UPI ID" placeholder="name@bank" value={f.upi} onChangeText={set('upi')}/>
    <SheetBtns ok="Save" onOk={()=>ctx.run(A.saveMe(f))}/></View>;
}
function Item({a,b,on}){return <ListItem onPress={on}><T v="name">{a}</T><T v="small">{b}</T></ListItem>;}
export function More({scrollRef,bottomInset}){
  const ctx=useApp(),s=C.S.settings;
  const setOpt=(k,v)=>{s[k]=v;ctx.persist();ctx.refresh();};
  const remindToggle=async(k,v)=>{if(v&&!(await askNotificationPermission()))return ctx.toast('Allow notifications for Rental Manager in phone Settings');setOpt(k,v);};
  const autoToggle=async v=>{
    if(!v)return setOpt('autoBackup',false);
    ctx.toast('Create or choose a folder for backups (for example Downloads/RentalBackup)');
    const dir=await chooseBackupFolder();if(!dir)return ctx.toast('Automatic backup is off. No folder was chosen.');
    s.backupDir=dir;s.lastAuto=null;setOpt('autoBackup',true);await autoBackupIfDue(ctx.persist,ctx.toast);ctx.refresh();ctx.toast('Automatic weekly backup is on');
  };
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <Card flush style={{marginTop:4}}>
      <Item a="Owners" b="Balances, payments and statements" on={()=>ctx.go('owners')}/>
      <Item a="Other expenses" b="Water, repairs, tax and more" on={()=>ctx.go('expenses')}/>
      <Item a="Reports" b="Monthly and yearly totals" on={()=>ctx.go('reports')}/>
      <Item a="My details" b={s.me&&s.me.upi?(s.me.name||'You')+' \u00B7 '+s.me.upi:'Add your UPI ID so tenants can pay you'} on={()=>ctx.sheet(<MyDetails/>)}/></Card>
    <Section>Backup</Section><Card flush>
      <Item a="Back up now" b={s.lastBackup?'Last backup: '+C.dayMonYr(s.lastBackup):'No backup yet'} on={()=>backupNow(ctx)}/>
      <Item a="Restore from backup" b="Bring back all data from a backup file" on={()=>restoreFlow(ctx)}/>
      <Sw s={s} setOpt={setOpt} id="autoBackup" a="Automatic weekly backup" b={s.autoBackup&&s.lastAuto?'Last saved '+C.dayMonYr(s.lastAuto):'Saves a file to the folder you choose, once a week'} on={autoToggle}/>
      <Item a="Export to Excel" b="All bills, payments, expenses and payouts" on={()=>exportAll(ctx)}/></Card>
    <Section>Bills and reminders</Section><Card flush>
      <Item a="Bill and reminder messages" b="What tenants see on WhatsApp" on={()=>ctx.go('template')}/>
      <Sw s={s} setOpt={setOpt} id="together" a="Send rent and electricity together" b={s.together?'One bill with both':'Rent bill on the 1st, electricity bill after readings'}/>
      <Sw s={s} setOpt={setOpt} id="remindDue" a="Reminder on the due day" b={'"Rent due today: 3 tenants" at 9 AM'} on={v=>remindToggle('remindDue',v)}/>
      <Sw s={s} setOpt={setOpt} id="remind7" a="Reminder 7 days after" b={'"Deepak Rao still has not paid" at 9 AM'} on={v=>remindToggle('remind7',v)}/>
      <Sw s={s} setOpt={setOpt} id="remindAgree" a="Reminder before an agreement ends" b="30 days before the end date, at 9 AM" on={v=>remindToggle('remindAgree',v)}/>
      <View style={{padding:16}}><T v="name">Rent when moving in or out mid-month</T><T v="small" style={{marginBottom:8}}>Default choice. You can still change it each time.</T>
        <Seg options={[['full','Full month'],['days','Only days stayed']]} value={s.prorate} onChange={v=>{setOpt('prorate',v);ctx.toast('Saved');}}/></View></Card>
    <Section>Display</Section><Card><T v="name" style={{marginBottom:8}}>Text size</T>
      <Seg options={[['normal','Normal'],['large','Large']]} value={s.textSize||'normal'} onChange={v=>setOpt('textSize',v)}/></Card>
    <T v="small" style={{textAlign:'center',marginTop:8}}>Rental Manager 3.4.2</T>
  </Page>;
}

function MsgEditor({field,def,fields,preview}){
  const ctx=useApp(),sel=useRef({start:0,end:0});
  const [v,setV]=useState(C.S.settings[field]||def);
  const change=t=>{setV(t);C.S.settings[field]=t;ctx.persist();};
  const insert=f=>{const {start,end}=sel.current;change(v.slice(0,start)+f+v.slice(end));sel.current={start:start+f.length,end:start+f.length};};
  const reset=()=>ctx.ask(field==='template'?'Reset the bill message?':'Reset the reminder message?','Your changes will be replaced by the default text.','Reset',()=>{const before=v;change(def);
    ctx.toast(field==='template'?'Template reset':'Reminder reset',()=>change(before));});
  return <View>
    <TextInput maxFontSizeMultiplier={1.3} multiline value={v} onChangeText={change} onSelectionChange={e=>{sel.current=e.nativeEvent.selection;}} style={[st.input,{minHeight:field==='template'?260:130,textAlignVertical:'top',paddingTop:12,fontSize:14}]}/>
    <View style={{flexDirection:'row',flexWrap:'wrap',marginVertical:10}}>{fields.map(([f,l])=><Pressable key={f} onPress={()=>insert(f)} style={{paddingHorizontal:10,paddingVertical:6,borderRadius:14,backgroundColor:COL.alt,borderWidth:1,borderColor:COL.border,marginRight:6,marginBottom:6}}><T style={{fontSize:12}}>{l}</T></Pressable>)}</View>
    {preview?<Preview text={preview()}/>:null}<Gap h={12}/>
    <Btn kind="outline" title={field==='template'?'Reset to default':'Reset reminder'} onPress={reset}/></View>;
}
export function Template({scrollRef,bottomInset}){
  const t=C.billedTenants(C.K()).find(x=>C.bill(x.id))||C.S.tenants.find(x=>Object.keys(C.S.months).some(m=>C.bill(x.id,m)));
  const k=t&&Object.keys(C.S.months).sort().filter(m=>C.bill(t.id,m)).pop();
  return <Page scrollRef={scrollRef} bottomInset={bottomInset}>
    <T c="muted" style={{marginHorizontal:4,marginBottom:12}}>Edit the text freely. Tap a word below to insert it. It is filled in for each tenant.{t?'':' A preview shows once the first bill is made.'}</T>
    <MsgEditor field="template" def={C.DEFAULT_TEMPLATE} fields={C.FIELDS} preview={t?()=>C.waMessage(t.id,k):null}/>
    <Section style={{marginTop:28}}>Reminder message (for late tenants)</Section>
    <MsgEditor field="reminder" def={C.DEFAULT_REMINDER} fields={C.REMIND_FIELDS} preview={t?()=>C.remindMessage(t.id,k):null}/>
  </Page>;
}
