import {generateKeyPairSync,randomBytes,createPublicKey,createPrivateKey} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
export const home=join(process.env.LOCALAPPDATA,'LumiBackup');
export const file=join(home,'chat27-pilot.json');
export const publicKey=key=>createPublicKey(createPrivateKey({key:Buffer.from(key,'base64'),type:'pkcs8',format:'der'}));
if(import.meta.main){
 if(process.argv[2]==='init'){
  const {privateKey}=generateKeyPairSync('ed25519');
  const code=()=>randomBytes(18).toString('base64url');
  writeFileSync(file,JSON.stringify({
   LUMI24_PREVIEW_PKCS8:privateKey.export({type:'pkcs8',format:'der'}).toString('base64'),
   PILOT_MINH:code(),PILOT_AN:code(),PILOT_UNTIL:String(Date.now()+7*86400000)
  },null,2),{flag:'wx',mode:0o600});
 }
 const settings=JSON.parse(readFileSync(file,'utf8'));
 console.log('LMS24_PUBLIC',publicKey(settings.LUMI24_PREVIEW_PKCS8).export({format:'jwk'}).x);
 console.log('Expires',new Date(Number(settings.PILOT_UNTIL)).toISOString());
}
