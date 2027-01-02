import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {canDuel,fighters,skins,petSeed,petCardName,petCardRequirement,missingSkinRequirement} from './pixel-pets.mjs';

// Resolve the same extensionless local TypeScript imports as Vite.
const hooks=registerHooks({resolve(specifier,context,next){
 if(/(pet-skills[.]ts|home-rivals[.]js)$/.test(context.parentURL)&&/^\.\/[a-zA-Z-]+$/.test(specifier))return next(specifier+'.ts',context);
 return next(specifier,context);
}});
const {cardSkills,cardDescription}=await import('./frontend/pet-skills.ts');
globalThis.Path2D=class {};
const {soloAtlas}=await import('./frontend/home-rivals.js');
delete globalThis.Path2D;
hooks.deregister();

test('Thẻ khóa ghi đúng bậc liền trước kể cả khi kho trống',()=>{
 const bases=['Goku','Vegeta','Cell Dạng 1','Frieza Final Form','Naruto','Sasuke','Vegeto SSJ2','Black Goku','Gogeta SSJ2','Kuchiki Byakuya Đội trưởng','Ichigo Shikai','Kurama','Susanoo','Inuyasha','Sesshomaru','Majin Buu','Broly','Nobita','Hashirama','Madara','Uchiha Obito','Namikaze Minato','Senju Tobirama','Doraemon','Godzilla','King Ghidorah','SpaceGodzilla','Destoroyah','Batman','Spider-Man','Itachi Akatsuki','Conan','Kaito Kid'];
 assert.deepEqual(fighters.filter(f=>!f.spirit).map(f=>petCardName(f.id)),bases);
 assert.equal(skins.filter(s=>!s.owner.startsWith('pet-spirit-')).length,78);
 for(const f of fighters){
  let previous=petCardName(f.id);
  assert.equal(petCardRequirement(f.id,()=>false),undefined);
  for(const s of skins.filter(s=>s.owner===f.id)){
   assert.equal(petCardRequirement(s.id,()=>false),f.spirit?undefined:f.team==='friends'?f.name:previous);
   assert.equal(petCardRequirement(s.id,key=>s.requires.includes(key)),undefined);
   previous=f.sheet==='Buu'||f.sheet==='Zzz'||s.name.endsWith(' Mode')||s.name.endsWith(' '+f.name)?s.name:f.name+' '+s.name;
   assert.equal(petCardName(s.id),previous);
  }
 }
 const lostBase=id=>id!=='pet-gogeta';
 assert.equal(petCardRequirement('skin-gogeta-2',lostBase),'Gogeta SSJ2');
 assert.equal(missingSkinRequirement('skin-gogeta-2',()=>false),'Gogeta');
 assert.equal(petCardRequirement('skin-vegeto-2',id=>id!=='skin-vegeto-3'),undefined);
});

test('Mô tả dùng đúng kỹ năng theo dạng, không lặp chiêu hay ghi bậc',()=>{
 const show=(id,description='')=>cardDescription({id,description});
 for(const {id} of [...fighters,...skins]){
  const text=show(id,'Bậc 2 · Mở sau Gogeta · SSJ4.');
  assert.ok(text.trim());
  assert.doesNotMatch(text,/Bậc |Mở sau|undefined/);
  const names=text.split(' · ');
  assert.equal(new Set(names).size,names.length);
 }
 assert.equal(show('skin-gogeta-2'),'Big Bang Kamehameha · God Flare · Divine Sun');
 assert.equal(show('skin-ichigo-7'),'Lam Nguyệt · Thiên Tỏa · Hắc Kiếm Liên Trảm');
 assert.equal(show('skin-frieza-2'),'Black Death Beam · Death Breaker · Black Supernova');
 assert.match(show('skin-goku-3','[Sự kiện] Bậc 3 · Mở sau Goku · SSJ3. Quà Tết'),/\[Sự kiện\] Quà Tết$/);
 assert.equal(show('memory','Mô tả trò chơi'),'Mô tả trò chơi');
});

test('Sasuke mở Susanoo sau Rinne Sharingan, độc lập với pet Susanoo',()=>{
 const path=skins.filter(s=>s.owner==='pet-sasuke');
 assert.deepEqual(path.map(s=>[s.id,s.row]),[['skin-sasuke-1',0],['skin-sasuke-2',2]]);
 const owns=new Set(['pet-sasuke','pet-susanoo']);
 assert.equal(missingSkinRequirement(path[1].id,id=>owns.has(id)),'Sasuke · Rinne Sharingan');
 owns.delete('pet-susanoo');
 owns.add(path[0].id);
 assert.equal(missingSkinRequirement(path[1].id,id=>owns.has(id)),undefined);
 assert.ok(petSeed.includes("'skin-sasuke-2','Sasuke · Susanoo','/assets/skin-sasuke-2.webp'"));
});

test('Dựng được khung kết ấn của từng dạng Sasuke trước khi hiện trên Trang chủ',async t=>{
 // soloAtlas prepares the transformation strip even on initial equip.
 const noop=()=>{};
 let strokes=0;
 const context={save:noop,restore:noop,translate:noop,scale:noop,drawImage:noop,
  beginPath:noop,moveTo:noop,lineTo:noop,closePath:noop,clip:noop,fillRect:noop,
  clearRect:noop,putImageData:noop,getImageData:()=>({data:[]}),stroke:()=>strokes++};
 globalThis.document={createElement:()=>({getContext:()=>context})};
 globalThis.Image=class {width=768;async decode(){}};
 t.after(()=>{delete globalThis.document;delete globalThis.Image});
 for(const row of [1,...skins.filter(s=>s.owner==='pet-sasuke').map(s=>s.row)]){
  strokes=0;
  await soloAtlas('ninja','Sasuke',row);
  assert.ok(strokes>0,'Thiếu động tác kết ấn ở hàng '+row);
 }
});

test('Hai ninja dùng đúng bộ chiêu trên thẻ và trong ba lượt giao đấu',async()=>{
 const {ninjaSkill,finishers,release,contact,end}=await import('./frontend/ninjaSkills.ts');
 const {orderedPetProducts}=await import('./pixel-pets.mjs');
 const forms=[['Naruto',[0,1,2]],['Sasuke',[1,0,2]]];
 const names=new Set(),clash=[];
 for(const [sheet,rows] of forms){
  const base='pet-'+sheet.toLowerCase();
  const ids=[base,...skins.filter(s=>s.owner===base).map(s=>s.id)];
  clash.push(rows.map((row,i)=>{
   const skills=[0,1,2].map(slot=>ninjaSkill(sheet,row,slot).name);
   skills.forEach(name=>names.add(name));
   assert.equal(cardDescription({id:ids[i],description:''}),skills.join(' · '));
   return skills[finishers[i]];
  }));
 }
 assert.equal(names.size,18);
 assert.deepEqual(clash,[['Rasengan','Dung Độn Rasenshuriken','Baryon Rasengan'],['Chidori','Amaterasu','Indra no Ya']]);
 assert.ok(0<release&&release<contact&&contact<end);
 const [old]=orderedPetProducts([{id:'skin-sasuke-1',title:'Sasuke · Ấn chú cấp 2',owned:true}]);
 assert.equal(old.title,'Sasuke · Rinne Sharingan');
 assert.equal(old.owned,true);
});

test('Doraemon và Nobita dùng đúng bảo bối và không giao đấu',()=>{
 const d=fighters.find(f=>f.id==='pet-doraemon'),n=fighters.find(f=>f.id==='pet-nobita');
 assert.ok(!canDuel(d,n)&&!canDuel(n,d));
 assert.equal(cardSkills(d,0),'Đèn pin thu nhỏ · Pháo không khí · Cánh cửa thần kỳ');
 assert.equal(cardSkills(n,0),'Máy bay giấy · Gậy ngôi sao · Mưa sao băng');
});

test('Chỉ Rasenshuriken dạng thường tăng kích thước 2,5 lần khi tụ và khi phóng',async()=>{
 const {orbRadius,ninjaMoves}=await import('./frontend/ninjaSkills.ts');
 for(const [code,[name]] of ninjaMoves.entries()){
  for(const charge of [0,.25,.5,.75,1]){
   const before=6+11*charge;
   assert.equal(orbRadius(code,charge),name==='Rasenshuriken'?before*2.5:before);
  }
 }
});

async function loadShinobi(){
 const hook=registerHooks({resolve(name,ctx,next){
  return next(['./ninjaSkills','./sage-assets','./water-dragon','./marked-strike','./obito','./itachi'].includes(name)?name+'.ts':name,ctx);
 }});
 try{return await import('./frontend/shinobi.ts')}finally{hook.deregister()}
}
test('Rasenshuriken kết ấn, gọi đúng hai phân thân và thu phân thân sau khi ném',async()=>{
  const {ninja}=await loadShinobi();
  const sprites=[];
  const c=new Proxy({canvas:{width:390},getTransform:()=>({a:1}),createRadialGradient:()=>({addColorStop(){}}),
   drawImage:(_,x,y)=>sprites.push(y/160*6+x/160)}, {get:(obj,key)=>obj[key]??(()=>{})});
  for(const [age,poses] of [[100,[18]],[500,[20,20,21]],[609,[20,20,21]],[820,[20]]]){
   sprites.length=0;
   ninja(c,[{}],'Naruto',0,{x:45,y:500},1,78,age,0,{age,slot:2,target:{x:300,y:100}});
   assert.deepEqual(sprites,poses);
  }
});

test('Hashirama và Madara vẫn đấu với nhau, mỗi dạng dùng đúng chiêu giữ và ảnh',async()=>{
 const {existsSync}=await import('node:fs')
 const {volleySize,volleyDuration}=await import('./frontend/fighter-motion.ts')
 const pair=fighters.filter(p=>p.team==='founders')
 assert.deepEqual(pair.map(p=>p.sheet),['Hashirama','Madara'])
 for(const [i,p] of pair.entries()){
  assert.ok(canDuel(p,pair[1-i]))
  if(p.sheet==='Hashirama')assert.deepEqual(fighters.filter(q=>canDuel(p,q)),[pair[1-i]])
  const skin=skins.find(s=>s.owner===p.id)
  assert.deepEqual(skin.requires,[p.id])
  for(const [row,id] of [p.id,skin.id].entries()){
   assert.ok(petSeed.includes("/assets/"+id+".webp','item','"+(row?'Skin nhân vật':'Nhân vật')+"',9999,500"))
   assert.ok(existsSync('public/assets/'+id+'.webp'))
   assert.ok(existsSync('public/assets/duo-'+p.sheet.toLowerCase()+'-'+row+'.webp'))
   assert.equal(volleyDuration(volleySize(p.sheet,row)),3000)
   assert.equal(cardSkills(p,row).split(' · ')[2],['Mộc Nhân','Chân Pháp Thiên Thủ','Thiên Ngại Chấn Tinh','Địa Bộc Thiên Tinh'][i*2+row])
  }
 }
})

test('Ảnh cửa hàng của Doraemon và Nobita dùng đúng bộ ảnh Trang chủ',async()=>{
 const hooks=registerHooks({resolve(id,ctx,next){
  if(id==='./sage-assets')return next('./sage-assets.ts',ctx)
  return next(id,ctx)
 }})
 try{
  const {thumbnail,listThumbnail}=await import('./frontend/thumbnails.ts')
  const {portrait}=await import('./frontend/character-catalog.ts')
  for(const f of fighters.filter(p=>p.team==='friends')){
   const image='/assets/'+f.id+'.webp'
   for(const url of [image,image+'?v=old']){
    assert.equal(thumbnail(url),portrait(f))
    assert.equal(listThumbnail(url),portrait(f))
   }
  }
 }finally{hooks.deregister()}
})

test('Chiêu giữ Minato thường đổi vị trí sau phi tiêu, KCM vẫn đứng tụ Vĩ Thú Ngọc',async()=>{
 const {ninja}=await loadShinobi();
 const c=new Proxy({canvas:{width:780},getTransform:()=>({a:2}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(obj,key)=>obj[key]??(()=>{})});
 for(const dir of [-1,1]){
  const start={x:195,y:450},target={x:195+dir*155,y:200};
  const cast=(age,row=0)=>ninja(c,[{},{}],'Minato',row,start,dir,78,age,0,{age,slot:2,target,ground:450});
  assert.equal(cast(909).x,start.x);
  const blink=cast(1010),hit=cast(1435);
  assert.ok(Math.abs(blink.x-target.x)<32&&blink.y<260);
  assert.equal(hit.x,blink.x);
  assert.equal(hit.y,450);
  assert.equal(cast(1870).x,start.x);
  assert.equal(cast(1010,1).x,start.x);
 }
});

test('Minato thường và KCM cao ngang Obito, cùng đường chân khi đứng',async()=>{
 const {ninja}=await loadShinobi()
 const {default:sharp}=await import('sharp')
 async function bounds(sheet,row,file){
  const {data,info}=await sharp('public/assets/shinobi-'+file+'.webp').extract({left:0,top:0,width:160,height:160}).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const lines=[]
  for(let i=3;i<data.length;i+=info.channels)if(data[i]>96)lines.push(Math.floor(i/info.channels/160))
  let result
  const c=new Proxy({drawImage:(_im,_sx,_sy,_sw,_sh,_x,y,w,h)=>{
   assert.equal(w,h)
   result=[y+h*lines[0]/160,y+h*(lines.at(-1)+1)/160]
  }},{get:(obj,key)=>obj[key]??(()=>{})})
  ninja(c,[{},{}],sheet,row,{x:0,y:0},1,100,0,0)
  return result
 }
 const target=await bounds('Obito',0,'obito-0')
 for(const row of [0,1]){
  const actual=await bounds('Minato',row,row?'minato-kcm':'minato')
  for(const i of [0,1])assert.ok(Math.abs(actual[i]-target[i])<.01)
 }
})

test('Kaiju chỉ đấu với nhau và mỗi dạng mở sau dạng trước',()=>{
 const pair=fighters.filter(f=>f.team==='kaiju')
 assert.deepEqual(pair.map(p=>p.sheet),['Godzilla','Ghidorah','SpaceGodzilla','Destoroyah'])
 for(const [i,p] of pair.entries()){
  assert.deepEqual(fighters.filter(q=>canDuel(p,q)),[pair[i%2?i-1:i+1]])
  const forms=skins.filter(s=>s.owner===p.id)
  assert.deepEqual(forms.map(s=>s.row),i>=2?[]:i?[1,2]:[1,2,3])
  assert.deepEqual(forms.map(s=>s.requires),forms.map((_,j)=>[p.id,...forms.slice(0,j).map(s=>s.id)]))
  if(forms.length>1)assert.equal(missingSkinRequirement(forms[1].id,key=>key===p.id),forms[0].title)
  for(const [row,item] of [p,...forms].entries()){
   assert.ok(petSeed.includes("'/assets/"+item.id+".webp','item','"+(row?'Skin nhân vật':'Nhân vật')+"',9999,500"))
   assert.equal(cardSkills(p,row).split(' · ').length,row===3?4:3)
  }
 }
})

test('Đổi tên mặc định một lần, giữ giá, tồn kho và nội dung tùy chỉnh',()=>{
 const db=new DatabaseSync(':memory:')
 try{
  for(const file of ['shop-products','shop-settings'])db.exec(readFileSync(new URL('./cloud/'+file+'.sql',import.meta.url),'utf8'))
  db.exec(petSeed)
  db.exec(`UPDATE shop_products SET title='zzz',description='Tùy chỉnh',stock=8,original=750 WHERE id='pet-zzz';
    UPDATE shop_products SET title='zzz · Shadow Car',description='Bậc 1 · Mở sau zzz.' WHERE id='skin-zzz-1';`)
  const read=()=>db.prepare("SELECT title,description,stock,original,version FROM shop_products WHERE id IN ('pet-zzz','skin-zzz-1') ORDER BY id").all()
  db.exec(petSeed)
  const rows=read()
  assert.deepEqual(rows.map(r=>r.title),['Batman','Batmobile'])
  assert.deepEqual([rows[0].description,rows[0].stock,rows[0].original],['Tùy chỉnh',8,750])
  assert.equal(rows[1].description,'Bậc 1 · Mở sau Batman.')
  db.exec(petSeed)
  assert.deepEqual(read(),rows)
  db.exec("UPDATE shop_products SET title='Tên riêng' WHERE id='pet-zzz'")
  db.exec(petSeed)
  assert.equal(read()[0].title,'Tên riêng')
 }finally{db.close()}
})

test('Batman hoạt động độc lập, Batmobile mở sau Batman và có năm thao tác riêng',()=>{
 const z=fighters.find(f=>f.id==='pet-zzz')
 assert.ok(z)
 assert.deepEqual(fighters.filter(p=>canDuel(p,z)||canDuel(z,p)),[])
 const car=skins.find(s=>s.owner===z.id)
 assert.equal(car.id,'skin-zzz-1')
 assert.deepEqual(car.requires,[z.id])
 assert.equal(missingSkinRequirement(car.id,()=>false),'Batman')
 assert.equal(missingSkinRequirement(car.id,key=>key===z.id),undefined)
 for(const [i,item] of [z,car].entries()){
  assert.ok(petSeed.includes("'/assets/"+item.id+".webp','item','"+(i?'Skin nhân vật':'Nhân vật')+"',9999,500"))
  assert.equal(cardSkills(z,i).split(' · ').length,5)
  assert.match(cardSkills(z,i),i?/Death Drift/:/Blade Storm/)
 }
})

test('Spider-Man hoạt động độc lập, ba skin nối tiếp, 500 xu mỗi món và bốn chiêu mỗi dạng',()=>{
 const y=fighters.find(f=>f.id==='pet-yyy')
 assert.ok(y)
 assert.equal(fighters.some(f=>canDuel(y,f)||canDuel(f,y)),false)
 const forms=skins.filter(s=>s.owner===y.id)
 assert.equal(y.name,'Spider-Man')
 assert.equal(missingSkinRequirement(forms[0].id,()=>false),'Spider-Man')
 assert.deepEqual(forms.map(s=>s.name),['Black Symbiote','Iron Spider','Cosmic Spider'])
 const db=new DatabaseSync(':memory:')
 try{
  for(const file of ['shop-products','shop-settings'])db.exec(readFileSync(new URL('./cloud/'+file+'.sql',import.meta.url),'utf8'))
  db.exec(petSeed)
  db.exec(`UPDATE shop_products SET title=replace(title,'Spider-Man','yyy'),description=replace(description,'Spider-Man','yyy')
    WHERE id='pet-yyy' OR id GLOB 'skin-yyy-*'`)
  db.exec(petSeed)
  const ids=[y.id,...forms.map(s=>s.id)]
  const rows=db.prepare("SELECT title,description,version FROM shop_products WHERE id='pet-yyy' OR id GLOB 'skin-yyy-*' ORDER BY id")
  const renamed=rows.all()
  assert.deepEqual(renamed.map(p=>p.title),['Spider-Man',...forms.map(s=>'Spider-Man · '+s.name)])
  assert.ok(renamed.every(p=>!p.description.includes('yyy')))
  db.exec(petSeed)
  assert.deepEqual(rows.all(),renamed)
  for(const [row,id] of ids.entries()){
   const product=db.prepare('SELECT original,image FROM shop_products WHERE id=?').get(id)
   assert.equal(product.original,500)
   assert.equal(product.image,'/assets/'+id+'.webp')
   assert.equal(readFileSync('public'+product.image).toString('ascii',8,12),'WEBP')
   assert.equal(cardSkills(y,row).split(' · ').length,4)
   if(row){
    assert.deepEqual(forms[row-1].requires,ids.slice(0,row))
    assert.equal(missingSkinRequirement(id,()=>true),undefined)
    for(const lost of ids.slice(0,row))assert.ok(missingSkinRequirement(id,key=>key!==lost))
   }
  }
 }finally{db.close()}
})
