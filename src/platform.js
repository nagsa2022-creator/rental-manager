import { Linking, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import * as DocumentPicker from 'expo-document-picker';
import * as Notifications from 'expo-notifications';
import * as C from './logic/core';

const open=url=>Linking.openURL(url).then(()=>true,()=>false);
export const openWhatsApp=(phone,text)=>open('https://wa.me/'+(phone||'')+(text?'?text='+encodeURIComponent(text):''));
export const callPhone=phone=>open('tel:+'+phone);
export const payUpi=(o,amt)=>open(`upi://pay?pa=${encodeURIComponent(o.upi)}&pn=${encodeURIComponent(o.name)}&am=${amt}&cu=INR&tn=${encodeURIComponent('Rent payout')}`);

// Shares a UPI QR image. Android cannot attach an image to a wa.me chat link, so the share menu opens.
export async function shareQr(name,base64){
  const uri=FileSystem.cacheDirectory+name.replace(/[^\w]+/g,'_')+'.png';
  await FileSystem.writeAsStringAsync(uri,base64,{encoding:FileSystem.EncodingType.Base64});
  await Sharing.shareAsync(uri,{mimeType:'image/png',dialogTitle:name});
}
export const csv=rows=>'\uFEFF'+rows.map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\n');
export async function shareText(name,text,mimeType){
  const uri=FileSystem.cacheDirectory+name;
  await FileSystem.writeAsStringAsync(uri,text);
  await Sharing.shareAsync(uri,{mimeType,dialogTitle:name});
}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
export async function sharePdf(title,rows){
  const [head,...body]=rows;
  const html=`<html><head><meta charset="utf-8"><style>body{font-family:sans-serif;padding:24px;color:#000}h2{margin:0 0 16px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}th{background:#eee}</style></head><body>
    <h2>${esc(title)}</h2><table><tr>${head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr>${body.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>
    <p style="font-size:10px;color:#666;margin-top:16px">Rental Manager \u00B7 ${C.dayMonYr(C.TODAY_ISO)}</p></body></html>`;
  const {uri}=await Print.printToFileAsync({html});
  const named=FileSystem.cacheDirectory+title.replace(/[^\w]+/g,'_')+'.pdf';
  const file=await FileSystem.moveAsync({from:uri,to:named}).then(()=>named,()=>uri);
  await Sharing.shareAsync(file,{mimeType:'application/pdf',dialogTitle:title});
}

export async function pickBackupFile(){
  const r=await DocumentPicker.getDocumentAsync({type:['application/json','text/plain','*/*'],copyToCacheDirectory:true});
  if(r.canceled||!r.assets?.length)return null;
  return FileSystem.readAsStringAsync(r.assets[0].uri);
}
const SAF=FileSystem.StorageAccessFramework;
export async function chooseBackupFolder(){
  const r=await SAF.requestDirectoryPermissionsAsync();
  return r.granted?r.directoryUri:null;
}
export async function writeToFolder(dirUri,name,text){
  const uri=await SAF.createFileAsync(dirUri,name,'application/json');
  await SAF.writeAsStringAsync(uri,text);
}

Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:false,shouldSetBadge:false})});
const at9=(k,day)=>{const [y,m]=k.split('-').map(Number);return new Date(y,m-1,day,9,0,0);};
// What to remind about: due day (grouped), 7 days after for unpaid bills, and 30 days before an agreement ends. All at 9 AM.
export function reminderPlan(){
  const S=C.S,now=new Date(),out=[];if(!S)return out;
  if(S.settings.remindDue){
    const map={},k0=C.thisMonth();
    [k0,C.nextKey(k0)].forEach(k=>C.currentTenants().forEach(t=>{
      if(t.moveIn.slice(0,7)>k||C.status(t.id,k)==='paid')return;
      const d=at9(k,t.due_day);if(d>now)(map[+d]=map[+d]||[]).push(C.first(t.name));
    }));
    Object.entries(map).forEach(([d,n])=>out.push({date:new Date(+d),title:`Rent due today: ${n.length} tenant${n.length>1?'s':''}`,body:n.join(', ')}));
  }
  if(S.settings.remind7)Object.keys(S.months).forEach(k=>S.tenants.forEach(t=>{
    const left=C.dueLeft(t.id,k);if(!(left>0))return;
    const d=at9(k,t.due_day+7);if(d>now)out.push({date:d,title:`${t.name} still has not paid`,body:`${C.fmt(left)} for ${C.monthLong(k)}`});
  }));
  if(S.settings.remindAgree)S.tenants.forEach(t=>{
    if(!t.agreement||(t.moveOut&&t.moveOut<=t.agreement.end))return;
    const [y,m,dd]=t.agreement.end.split('-').map(Number),d=new Date(y,m-1,dd-30,9,0,0);
    if(d>now)out.push({date:d,title:`Agreement ends soon: ${t.name}`,body:`${C.place(t)} \u00B7 ends ${C.dayMonYr(t.agreement.end)}`});
  });
  return out;
}
let timer=null;
export function scheduleReminders(){
  clearTimeout(timer);
  timer=setTimeout(async()=>{try{
    if(Platform.OS!=='android')return;
    await Notifications.setNotificationChannelAsync('rent',{name:'Rent reminders',importance:Notifications.AndroidImportance.HIGH});
    const perm=await Notifications.getPermissionsAsync();
    if(!perm.granted)return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for(const n of reminderPlan().slice(0,60))await Notifications.scheduleNotificationAsync({content:{title:n.title,body:n.body},
      trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:n.date,channelId:'rent'}});
  }catch(e){}},1500);
}
export async function askNotificationPermission(){
  try{await Notifications.setNotificationChannelAsync('rent',{name:'Rent reminders',importance:Notifications.AndroidImportance.HIGH});
    const r=await Notifications.requestPermissionsAsync();return r.granted;}catch(e){return false;}
}
