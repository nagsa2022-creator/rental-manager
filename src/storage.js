import * as SQLite from 'expo-sqlite';
import { DEFAULT_REMINDER, DEFAULT_TEMPLATE, toSplit } from './logic/core';
import { upgradeProp } from './logic/actions';

const db=SQLite.openDatabaseSync('rental.db');

// Each entry upgrades the database by one version. Only ever add new entries at the end.
const MIGRATIONS=[
  ()=>db.execSync('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK (id=1), json TEXT NOT NULL, updated TEXT)'),
];

export function initDb(){
  db.execSync('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)');
  const v=+(db.getFirstSync("SELECT value FROM meta WHERE key='schema_version'")?.value||0);
  for(let i=v;i<MIGRATIONS.length;i++)db.withTransactionSync(()=>{
    MIGRATIONS[i]();db.runSync("INSERT OR REPLACE INTO meta (key,value) VALUES ('schema_version',?)",[String(i+1)]);
  });
}

// Fills in settings added in later versions, so old backups and old installs keep working.
export function upgradeData(s){
  s.settings=s.settings||{};
  const d={template:DEFAULT_TEMPLATE,reminder:DEFAULT_REMINDER,remindDue:true,remind7:true,remindAgree:true,autoBackup:false,lastBackup:null,prorate:'full',textSize:'normal',together:false,me:{name:'',phone:'',upi:''}};
  Object.keys(d).forEach(k=>{if(s.settings[k]===undefined)s.settings[k]=d[k];});
  if(!s.settings.template.includes('{pending}'))s.settings.template=s.settings.template.replace('{paid_lines}','{paid_lines}{pending}');
  ['owners','properties','tenants','expenses','payouts'].forEach(k=>{s[k]=s[k]||[];});
  s.meterStarts=s.meterStarts||{};s.months=s.months||{};
  s.properties.forEach(upgradeProp);
  return toSplit(s);
}

export function loadState(){
  const r=db.getFirstSync('SELECT json FROM state WHERE id=1');
  return r?upgradeData(JSON.parse(r.json)):null;
}
export function saveState(s){
  db.runSync('INSERT OR REPLACE INTO state (id,json,updated) VALUES (1,?,?)',[JSON.stringify(s),new Date().toISOString()]);
}
