import {generateKeyPairSync} from 'node:crypto';
import {writeFileSync} from 'node:fs';
const recipient=process.argv[2];
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))throw Error('Cần email nhận thông báo');
const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const pub=publicKey.export({format:'jwk'});
const raw=Buffer.concat([Buffer.from([4]),Buffer.from(pub.x,'base64url'),Buffer.from(pub.y,'base64url')]);
writeFileSync(new URL('./.env.alerts',import.meta.url),[
 'ADMIN_EMAIL='+recipient,'VAPID_PUBLIC_KEY='+raw.toString('base64url'),
 'VAPID_PRIVATE_KEY='+privateKey.export({format:'jwk'}).d,'RESEND_API_KEY=','MAIL_FROM=',''
].join('\n'),{flag:'wx',mode:0o600});
console.log('Đã tạo .env.alerts. Không chia sẻ khóa riêng.');
