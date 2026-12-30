import {DatabaseSync} from 'node:sqlite';
import {setTimeout as wait} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {statSync} from 'node:fs';
import {round,reconcileLocal} from './exchange.mjs';
import {pair,syncWallets,adoptWallets} from './wallet-local.mjs';
import {syncDrafts} from './continuity.mjs';
import {transport} from './transport.mjs';
import {alerts,recovery} from './safeguards.mjs';
import {pullCatalog,pushRooms} from './hybrid-local.mjs';
const alert=alerts();

const {LUMI_SYNC_ORIGIN:origin,LUMI_SYNC_KEY:key,STUDY_DB}=process.env;
if(!/^https:\/\/[a-z0-9.-]+$/.test(origin||'')||!/^[a-f0-9]{64}$/.test(key||''))throw Error('Missing HTTPS origin or sync key');
const file=STUDY_DB||fileURLToPath(new URL('../data/study.sqlite',import.meta.url));
if(!statSync(file).isFile())throw Error('Missing study database');
const db=new DatabaseSync(file,{timeout:3000});
const watch=process.argv[2]==='watch';
const wallets=process.env.LUMI_SYNC_WALLET==='1'&&process.env.LUMI_SYNC_IMPORT==='1';
const sendWallet=request=>send(request,'lumi-wallet');
const send=transport(origin,key);
const hybrid=process.env.LUMI_SYNC_HYBRID==='1';
if(hybrid&&(process.env.LUMI_SYNC_IMPORT!=='1'||key===process.env.LUMI_HYBRID_KEY))throw Error('Invalid hybrid settings');
const catalog=hybrid&&transport(origin,process.env.LUMI_HYBRID_KEY);
const continuity=hybrid&&wallets&&process.env.LUMI_SYNC_CONTINUITY==='1';
const sendHybrid=body=>catalog(body,'lumi-hybrid');
let failures=0;
try{
 if(db.prepare('SELECT 1 FROM lumi_mirrors WHERE origin<>?').get(origin))throw Error('Wallet server mismatch');
 if(!wallets&&db.prepare('SELECT 1 FROM lumi_mirrors LIMIT 1').get())throw Error('Paired accounts require wallet sync');
 if(process.argv[2]==='pair'){
  if(!wallets||!/^\d+$/.test(process.argv[3]))throw Error('Enable wallet sync and specify a student ID');
  await recovery(file).backup();
  await pair(db,origin,Number(process.argv[3]),sendWallet);
  console.log('Wallet paired');
 }else do{
  let delay=continuity?15000:hybrid?30000:120000;
  try{
   if(hybrid)await pullCatalog(db,origin,sendHybrid,recovery(file));
   if(continuity)await adoptWallets(db,origin,sendWallet);
   const result=await round(db,send);
   if(process.env.LUMI_SYNC_IMPORT==='1')reconcileLocal(db);
   if(wallets)result.wallets=await syncWallets(db,origin,sendWallet,watch,continuity);
   if(continuity)result.drafts=await syncDrafts(db,body=>catalog(body,'lumi-drafts'));
   if(hybrid)result.rooms=await pushRooms(db,sendHybrid);
   await alert(wallets&&!!db.prepare('SELECT 1 FROM lumi_wallet_retry LIMIT 1').get());
   console.log(new Date().toISOString(),result);
   failures=0;
   if(result.sent||result.received||result.wallets||result.rooms)delay=result.wallets?300:1500;
  }catch{
   failures++;
   await alert();
   console.error('Sync paused. Check endpoint, permissions, schema or incompatible records. Pending records retained.');
   if(!watch){process.exitCode=1;break}
   delay=Math.min(300000,5000*2**Math.min(failures-1,6));
  }
  if(watch)await wait(delay+Math.random()*500);
 }while(watch);
}finally{db.close()}
