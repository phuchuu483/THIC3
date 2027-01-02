// Stable product IDs bind all acquisition paths to the same student_rewards entry.
// A spirit's base product represents Wind. All five products independently unlock the species.
const species = [
 ['mouse','Chuột'],['buffalo','Trâu'],['tiger','Hổ'],['rabbit','Thỏ'],['cat','Mèo'],
 ['dragon','Rồng'],['snake','Rắn'],['horse','Ngựa'],['goat','Dê'],
 ['monkey','Khỉ'],['rooster','Gà'],['dog','Chó'],['pig','Heo']
];
const spiritNote='Linh thú · Mua từng hệ độc lập. Tự phóng nguyên tố khi di chuyển. Kéo, quăng hoặc xoay để chơi.';
export const fighters=[
 {id:'pet-goku',name:'Goku',sheet:'Goku',team:'classic',skill:'Kamehameha',color:'#0cafff'},
 {id:'pet-vegeta',name:'Vegeta',sheet:'Vegeta',team:'classic',skill:'Final Flash',color:'#ffb21d'},
 {id:'pet-cell',name:'Cell',sheet:'Cell',team:'classic',skill:'Perfect Kamehameha',color:'#29d6ff'},
 {id:'pet-frieza',name:'Frieza',sheet:'Frieza',team:'classic',skill:'Death Beam',color:'#f120bc'},
 {id:'pet-naruto',name:'Naruto',sheet:'Naruto',team:'ninja',skill:'Rasengan',color:'#19c6fc'},
 {id:'pet-sasuke',name:'Sasuke',sheet:'Sasuke',team:'ninja',skill:'Chidori',color:'#7666ff'},
 {id:'pet-vegeto',name:'Vegeto',sheet:'Vegeto',team:'fusion',skill:'Final Kamehameha',color:'#14dfd7'},
 {id:'pet-black-goku',name:'Black Goku',sheet:'Rose',team:'fusion',skill:'Black Kamehameha',color:'#ff409d'},
 {id:'pet-gogeta',name:'Gogeta',sheet:'Gogeta',team:'fusion',skill:'Thunder Kamehameha',color:'#ffb000'},
 {id:'pet-byakuya',name:'Kuchiki Byakuya',sheet:'Byakuya',team:'solo',skill:'Senbonzakura',color:'#ee70b6'},
 {id:'pet-ichigo',name:'Ichigo',sheet:'Ichigo',team:'solo',skill:'Nguyệt Trảm',color:'#009fea'},
 {id:'pet-kurama',name:'Kurama',sheet:'Kurama',team:'solo',skill:'Bom Vĩ Thú',color:'#992bce'},
 {id:'pet-susanoo',name:'Susanoo',sheet:'Susanoo',team:'solo',skill:'Trảm kích',color:'#a447ff'},
 {id:'pet-inuyasha',name:'Inuyasha',sheet:'Inuyasha',team:'yokai',skill:'Phong Thương',color:'#ffad18'},
 {id:'pet-sesshomaru',name:'Sesshomaru',sheet:'Sesshomaru',team:'yokai',skill:'Bạo Toái Nha',color:'#42f680'},
 {id:'pet-majin-buu',name:'Majin Buu',sheet:'Buu',team:'fusion',skill:'Tia chocolate',color:'#fb49a5'},
 {id:'pet-broly',name:'Broly',sheet:'Broly',team:'fusion',skill:'Blaster Shell',color:'#55d912'},
 {id:'pet-nobita',name:'Nobita',sheet:'Nobita',team:'friends',skill:'Máy bay giấy',color:'#ffc735'},
 {id:'pet-hashirama',name:'Hashirama',sheet:'Hashirama',team:'founders',skill:'Mộc Long',color:'#12c579'},
 {id:'pet-madara',name:'Madara',sheet:'Madara',team:'founders',skill:'Hào Hỏa Diệt Khước',color:'#ff5318'},
 {id:'pet-obito',name:'Uchiha Obito',sheet:'Obito',team:'ninja',skill:'Kamui',color:'#a644ff'},
 {id:'pet-minato',name:'Namikaze Minato',sheet:'Minato',team:'ninja',skill:'Rasengan',color:'#16bffe'},
 {id:'pet-tobirama',name:'Senju Tobirama',sheet:'Tobirama',team:'ninja',skill:'Thủy Đoạn Ba',color:'#2279df'},
 {id:'pet-doraemon',name:'Doraemon',sheet:'Doraemon',team:'friends',skill:'Đèn pin thu nhỏ',color:'#149ffe'},
 {id:'pet-godzilla',name:'Godzilla',sheet:'Godzilla',team:'kaiju',skill:'Atomic Breath',color:'#00bcff'},
 {id:'pet-ghidorah',name:'King Ghidorah',sheet:'Ghidorah',team:'kaiju',skill:'Gravity Beams',color:'#ffa800'},
 {id:'pet-spacegodzilla',name:'SpaceGodzilla',sheet:'SpaceGodzilla',team:'kaiju',skill:'Tia Corona',color:'#9b61ff'},
 {id:'pet-destoroyah',name:'Destoroyah',sheet:'Destoroyah',team:'kaiju',skill:'Vi oxy',color:'#ff4245'},
 {id:'pet-zzz',name:'Batman',sheet:'Zzz',team:'solo',skill:'Grappling Hook',color:'#5073ab'},
 {id:'pet-yyy',name:'Spider-Man',sheet:'Yyy',team:'solo',skill:'Web Catapult',color:'#ec2846'},
 {id:'pet-itachi',name:'Itachi',sheet:'Itachi',team:'ninja',skill:'Phân Thân Quạ',color:'#c92b44'},
 {id:'pet-conan',name:'Conan',sheet:'Conan',team:'solo',skill:'Cú sút tăng lực',color:'#2268c2'},
 {id:'pet-kid',name:'Kaito Kid',sheet:'Kid',team:'solo',skill:'Pháo bài ánh trăng',color:'#365ddd'},
 ...species.map(([species,name])=>({id:'pet-spirit-'+species,name,sheet:'Spirit',team:'solo',
  spirit:species,skill:'Tự phóng nguyên tố',color:'#20af91'}))
];

// [display name, sprite row, optional stable product number]. Classic row zero also supplies the dark-haired base.
const costumes=['Pháp sư','Cao bồi','Siêu nhân','Phi hành gia'].map((name,i)=>[name,i+1]);
const forms={
 Yyy:[['Black Symbiote',1],['Iron Spider',2],['Cosmic Spider',3]],
 Zzz:[['Batmobile',1]],
 Godzilla:[['Evolved Godzilla',1],['Burning Godzilla',2],['Cosmic Godzilla',3]],
 Ghidorah:[['Supercharged Ghidorah',1],['Mecha King Ghidorah',2]],
 Nobita:costumes,
 Doraemon:costumes,
 Hashirama:[['Tiên Nhân',1]],
 Obito:[['Mangekyō Sharingan & Rinnegan',1],['Lục Đạo',2]],
 Minato:[['Kurama Chakra Mode',1]],
 Madara:[['Lục Đạo',1]],
 Buu:[['Evil Buu',1],['Super Buu',2],['Buutenks',3],['Buuhan',4],['Kid Buu',5]],
 Broly:[['Ikari',1],['Super Saiyan',2],['Full Power',3]],
 Kurama:[['Asura Kurama Mode',1]],
 Susanoo:[['Indra Susanoo Mode',1]],
 Inuyasha:[['Yêu hóa',1]],
 Sesshomaru:[['Đại Bạch Khuyển',1]],
 Goku:[['SSJ2',0],['SSJ3',1],['SSJ4',2],['SSJ God',4],['SSJ Blue',5],['Ultra Instinct',3]],
 // Keep the original Ultra Ego row and product ID for existing inventories.
 Vegeta:[['SSJ2',0],['SSJ3',1],['SSJ4',2],['SSJ God',4,5],['SSJ Blue',5,6],['Ultra Ego',3,4]],
 Ichigo:['Bankai','Vasto Lorde','Mugetsu','True Shikai','Blood Chains','True Bankai','Tensa Zangetsu'].map((name,i)=>[name,i+1]),
 Gogeta:[['SSJ4',1],['SSJ God',2],['SSJ Blue',3]],
 Frieza:[['Golden Frieza',1],['Black Frieza',2]],
 Cell:[['Dạng 2',1],['Super Perfect Cell',2]],
 Naruto:[['Lục Đạo',1],['Baryon',2]],
 Itachi:[['Mangekyou Sharingan',1],['Susanoo',2]],
 Byakuya:[['Shikai',1],['Bankai',2],['Shūkei Hakuteiken',3]],
 Kid:[['Tàu lượn trắng',1]],
 Conan:[['Ván trượt điện',1],['Shinichi Kudo',2]],
 Sasuke:[['Rinne Sharingan',0],['Susanoo',2]],
 Vegeto:[['SSJ4',1,1],['SSJ God',3,3],['SSJ Blue',2,2]],
 Rose:[['Rosé Tím',1],['Hắc Ám',2],['Rosé Bạch Kim',3]]
};
export const skins=fighters.flatMap(p=>{
 if(p.spirit)return ['Nước','Lửa','Sấm','Đất'].map((name,index)=>({
  id:'skin-spirit-'+p.spirit+'-'+(index+1),owner:p.id,name,title:p.name+' · '+name,row:index+1,requires:[]
 }));
 const requires=[p.id];
 return (forms[p.sheet]??[]).map(([name,row,number],index)=>{
  const id='skin-'+p.id.slice(4)+'-'+(number??index+1);
  const skin={id,owner:p.id,name,title:p.sheet==='Zzz'?name:p.name+' · '+name,row,requires:[...requires]};
  // Costumes are alternatives, not successive power levels.
  if(p.team!=='friends')requires.push(id);
  return skin;
 });
});
function missingSkinId(id,owns){
 // A reordered chain may add prerequisites to a skin the student already owns.
 return skins.find(s=>s.id===id)?.requires.find(key=>{
  if(owns(key))return false;
  if(id==='skin-vegeto-2'&&key==='skin-vegeto-3'&&owns(id))return false;
  if(id==='skin-vegeta-4'&&(key==='skin-vegeta-5'||key==='skin-vegeta-6')&&owns(id))return false;
  return true;
 });

}
export function missingSkinRequirement(id,owns){
 const needed=missingSkinId(id,owns);
 if(needed==='pet-vegeto')return 'Vegeto · SSJ2';
 if(needed)return fighters.find(p=>p.id===needed)?.name??skins.find(s=>s.id===needed)?.title;
}
export function checkSkinPurchase(id,owner,get,fail){
 const missing=missingSkinRequirement(id,key=>get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',owner,'shop:'+key));
 if(missing)fail(409,'Cần sở hữu '+missing+' trước khi mua skin này.');
}
const opponentLists=new Map([
 ['pet-spacegodzilla',['pet-destoroyah']],
 ['pet-destoroyah',['pet-spacegodzilla']],
 ['pet-majin-buu',['pet-vegeto','pet-goku','pet-vegeta']],
 ['pet-broly',['pet-gogeta','pet-goku','pet-vegeta']]
]);
export function canDuel(a,b){
 if(a.spirit||b.spirit)return false;
 if(a.sheet==='Byakuya'||b.sheet==='Byakuya')
  return (a.sheet==='Byakuya'?b:a).sheet==='Ichigo';
 if(a.sheet==='Itachi'||b.sheet==='Itachi'){
  const rival=a.sheet==='Itachi'?b:a;
  return rival.team==='ninja'&&(rival.sheet==='Naruto'||rival.sheet==='Sasuke');
 }
 if(a.sheet==='Tobirama'||b.sheet==='Tobirama')return false;
 if([a,b].some(p=>p.sheet==='Minato'||p.sheet==='Obito'))
  return a.sheet==='Minato'&&b.sheet==='Obito'||a.sheet==='Obito'&&b.sheet==='Minato';
 if(a.team==='friends'||b.team==='friends')return false;
 const left=opponentLists.get(a.id),right=opponentLists.get(b.id);
 if(left||right)return (!left||left.includes(b.id))&&(!right||right.includes(a.id));
 if(a===b||a.team==='solo'||a.team!==b.team)return false;
 if(a.sheet==='Frieza'||b.sheet==='Frieza')return [a,b].some(p=>p.sheet==='Goku'||p.sheet==='Vegeta');
 return true;
}
const obsoleteNotes=new Map([
 ['pet-minato','Giữ để tụ Ōdama Rasengan · Chuột phải để chuyển sang Kurama Chakra Mode.'],
 ['pet-nobita','Bấm để chào, kéo để di chuyển Nobita.'],
 ['pet-susanoo','Bấm để chém sóng tím · Giữ để ngắm Indora no Ya · Bấm 3 lần để bắn 20 tên chakra.'],
 ['pet-cell','Perfect Kamehameha · Death Beam · Solar Flare · Bật cùng Goku hoặc Vegeta để giao đấu.'],
 ['pet-kurama','Bom Vĩ Thú · Kéo để quăng, nhấn giữ để ngắm và thả để bắn.']
]);
const friendNote='Mua riêng từng skin · Chuột phải để đổi skin đã có · Kéo và thả nhanh để ném · Xoay rồi thả hoặc bấm nhanh 3 lần để chọc giận.';
function oldDuelNote(id,text){
 return id==='pet-nobita'&&text==='Chuột phải để nhận bảo bối từ Doraemon.'||
        id==='pet-doraemon'&&text==='Chuột phải để lấy bảo bối từ túi thần kỳ.'||
        id==='pet-nobita'&&text==='Máy bay giấy · Bật cùng Doraemon để giao đấu.'||
        id==='pet-doraemon'&&text==='Đèn pin thu nhỏ · Bật cùng Nobita để giao đấu.';
}
const catalog=fighters.map(p=>{
 if(p.spirit)return [p.id,p.name+' · Gió',p.id,'Nhân vật',spiritNote];
 if(p.sheet==='Yyy')return [p.id,p.name,p.id,'Nhân vật','Giữ để ngắm và thả để phóng · Xoay rồi thả để bắn 20 phát tơ.'];
 if(p.sheet==='Zzz')return [p.id,p.name,p.id,'Nhân vật','Giữ rồi thả để bắn móc · Mua Batmobile để gọi xe bằng chuột phải.'];
 if(p.team==='friends')return [p.id,p.name,p.id,'Nhân vật',friendNote];
 if(p.sheet==='Minato'||p.sheet==='Tobirama')return [p.id,p.name,p.id,'Nhân vật',p.sheet==='Minato'?'Giữ để tụ Ōdama Rasengan · Mua Kurama Chakra Mode trong cửa hàng để đổi dạng.':'Giữ để gọi Thủy Long Đạn · Chuột phải để dùng Phi Lôi Thần Trảm.'];
 const rivals=opponentLists.get(p.id);
 if(rivals)return [p.id,p.name,p.id,'Nhân vật','Giao đấu với '+rivals.map(id=>fighters.find(q=>q.id===id).name).join(', ')+'.'];
 const partner=fighters.find(q=>canDuel(p,q));
 if(p.sheet==='Itachi')return [p.id,'Itachi · Akatsuki',p.id,'Nhân vật','Bật cùng Sasuke hoặc Naruto để giao đấu.'];
 if(p.sheet==='Byakuya')return [p.id,p.name+' · Đội trưởng',p.id,'Nhân vật','Bấm để chém · Bấm đúp để thuấn bộ · Giữ để ngắm Byakurai, thả để phóng · Chuột phải để đổi dạng.'];
 if(p.sheet==='Kid')return [p.id,p.name,p.id,'Nhân vật','Bấm để ném Át cơ, bấm đúp tạo ảo ảnh, giữ để ngắm rồi thả để bắn bài.'];
 if(p.sheet==='Conan')return [p.id,p.name,p.id,'Nhân vật','Giữ để tạo bóng từ thắt lưng, rê để ngắm rồi thả để sút.'];
 if(p.sheet==='Gogeta')return [p.id,'Gogeta · SSJ2',p.id,'Nhân vật','Bấm, bấm đúp hoặc giữ để tung 3 chiêu riêng mỗi dạng · Giao đấu với Vegeto hoặc Black Goku.'];
 if(p.sheet==='Frieza')return [p.id,'Frieza · Final Form',p.id,'Nhân vật','Death Beam · Death Saucer · Giữ để tụ Supernova · Bật cùng Goku hoặc Vegeta để giao đấu.'];
 const description=p.sheet==='Ichigo'?'Bấm để chém · Bấm đúp để tung chiêu thứ hai · Giữ và thả để dùng tuyệt chiêu · Chuột phải để biến hình.':p.sheet==='Cell'?'Bật cùng Goku hoặc Vegeta để giao đấu.':p.sheet==='Susanoo'?'Bấm, bấm đúp hoặc giữ để tung chiêu · Xoay rồi thả để bắn 10 lần.':p.skill+(partner?' · Bật cùng '+partner.name+' để giao đấu.':' · Bấm, bấm đúp hoặc giữ để tung chiêu · Xoay rồi thả để bắn 10 lần.');
 return [p.id,p.sheet==='Ichigo'?'Ichigo · Shikai':p.sheet==='Cell'?'Cell · Dạng 1':p.sheet==='Vegeto'?'Vegeto · SSJ2':p.name,p.sheet==='Kurama'?'kurama-pet':p.sheet==='Susanoo'?'susanoo-chibi':p.id,'Nhân vật',description];
});
for(const s of skins){
 if(!s.requires.length){catalog.push([s.id,s.title,s.id,'Skin nhân vật',spiritNote]);continue;}
 const previous=s.requires.at(-1);
 const title=catalog.find(([id])=>id===previous)[1];
 const rival=s.owner==='pet-kurama'?'Indra Susanoo Mode':s.owner==='pet-susanoo'?'Asura Kurama Mode':'';
 const note=rival?'. Xoay rồi thả để bắn 20 phát trong 3 giây · Trang bị cùng '+rival+' để giao đấu.':'.';
 catalog.push([s.id,s.title,s.id,'Skin nhân vật','Bậc '+s.requires.length+' · Mở sau '+title+note]);
}
// Card labels use the full base form and avoid repeating names like "Frieza · Golden Frieza".
export function petCardName(id){
 const skin=skins.find(s=>s.id===id);
 if(skin?.owner==='pet-majin-buu')return skin.name;
 if(skin?.name.endsWith(' Mode'))return skin.name;
 if(skin&&skin.name.endsWith(' '+skin.title.split(' · ')[0]))return skin.name;
 return catalog.find(row=>row[0]===id)?.[1].replace(' · ',' ');
}
export function petCardRequirement(id,owns){
 const missing=missingSkinId(id,owns);
 if(!missing)return;
 const chain=skins.find(s=>s.id===id).requires;
 // Normally this is the immediate predecessor. After a revocation, point to the missing link.
 const previous=chain.at(-1);
 return petCardName(owns(previous)?missing:previous);
}
export function petCardNote(id,text){
 if(text===spiritNote)return text;
 const row=catalog.find(item=>item[0]===id);
 if(!row)return text;
 if((id==='pet-godzilla'||id==='pet-ghidorah')&&text===row[4])return row[4].split(' · ').at(-1);
 if(id==='pet-obito'&&text===row[4])return 'Bật cùng Minato để giao đấu.';
 if((id==='pet-byakuya'||id==='pet-itachi'||id==='pet-conan'||id==='pet-kid')&&text===row[4])return text;
 if(oldDuelNote(id,text)||row[4]===text&&(id==='pet-doraemon'||id==='pet-nobita'))return row[4];
 if(opponentLists.has(id)&&text===row[4])return text;
 if(text===row[4]&&row[4].includes('20 phát'))return text.slice(text.indexOf('.')+1).trim();
 if(text===row[4]||text===obsoleteNotes.get(id)||text===row[4].replace("để giao đấu.","để giao đấu trên Trang chủ."))return '';
 return text.replace(/^(\[(?:Sự kiện|Giới hạn)\]\s*)?Bậc \d+\s*·\s*Mở sau [^.\n]+\.[ \t]*/,'$1').trim();
}
// Existing databases retain their original rowids and INSERT OR IGNORE descriptions.
const vegetaOrder=catalog.filter(([id])=>id.startsWith('skin-vegeta-'));
const vegetoOrder=catalog.filter(([id])=>id==='pet-vegeto'||id.startsWith('skin-vegeto-'));
const oldDescriptions=new Set(['Bậc 1 · Mở sau Vegeto.','Bậc 2 · Mở sau Vegeto · SSJ4.','Bậc 3 · Mở sau Vegeto · SSJ Blue.']);
export function orderedPetProducts(products){
 products=products.map(p=>{
  if(p.id==='pet-yyy'||p.id.startsWith('skin-yyy-')){
   const row=catalog.find(item=>item[0]===p.id);
   if(row)return {...p,title:p.title===row[1].replace('Spider-Man','yyy')?row[1]:p.title,
    description:p.description===row[4].replace('Spider-Man','yyy')?row[4]:p.description};
  }
  if(p.id==='pet-zzz'||p.id==='skin-zzz-1'){
   const oldTitle=p.id==='pet-zzz'?'zzz':'zzz · Shadow Car';
   const row=catalog.find(item=>item[0]===p.id);
   const oldNote=p.id==='pet-zzz'?'Giữ rồi thả để bắn móc · Mua Shadow Car để gọi xe bằng chuột phải.':'Bậc 1 · Mở sau zzz.';
   if(p.title===oldTitle||p.description===oldNote)return {...p,title:p.title===oldTitle?row[1]:p.title,description:p.description===oldNote?row[4]:p.description};
  }
  if(oldDuelNote(p.id,p.description)||obsoleteNotes.has(p.id)&&p.description===obsoleteNotes.get(p.id))return {...p,description:catalog.find(row=>row[0]===p.id)[4]};
  if(p.id==="skin-sasuke-1"&&p.title==="Sasuke · Ấn chú cấp 2")return {...p,title:"Sasuke · Rinne Sharingan"};
  if(p.id==="skin-sasuke-2"&&p.description==="Bậc 2 · Mở sau Sasuke · Ấn chú cấp 2.")return {...p,description:"Bậc 2 · Mở sau Sasuke · Rinne Sharingan."};
  return p;
 });
 const rank=id=>vegetoOrder.findIndex(item=>item[0]===id);
 const ordered=products.filter(p=>rank(p.id)>=0).sort((a,b)=>rank(a.id)-rank(b.id));
 let next=0;
 // Old stores append the two new rows after other characters. Group the
 // available Vegeta skins at their first position without recreating any rows.
 const byId=new Map(products.map(p=>[p.id,p]));
 const vegeta=vegetaOrder.flatMap(([id,,,,description])=>{
  const p=byId.get(id);
  if(!p)return [];
  return [id==='skin-vegeta-4'&&p.description==='Bậc 4 · Mở sau Vegeta · SSJ4.'?{...p,description}:p];
 });
 let grouped=false;
 return products.flatMap(item=>{
  if(vegetaOrder.some(([id])=>item.id===id)){
   if(grouped)return [];
   grouped=true;
   return vegeta;
  }
  if(rank(item.id)<0)return item;
  const p=ordered[next++];
  const [,title,,,description]=vegetoOrder[rank(p.id)];
  return {...p,title:p.title==='Vegeto'?title:p.title,
   description:oldDescriptions.has(p.description)?description:p.description};
 });
}
export const petSeed='INSERT OR IGNORE INTO shop_products (id,title,image,kind,category,stock,original,description) VALUES '+
 catalog.map(([id,name,image,category,description])=>
  "('"+id+"','"+name+"','/assets/"+image+".webp','item','"+category+"',9999,500,'"+description+"')"
 ).join(', ')+`
 ON CONFLICT(id) DO UPDATE SET title=CASE
   WHEN shop_products.id GLOB 'skin-yyy-*' AND shop_products.title<>replace(excluded.title,'Spider-Man','yyy') THEN shop_products.title
   ELSE excluded.title END,
 description=CASE WHEN shop_products.id GLOB 'skin-yyy-*' AND shop_products.description=replace(excluded.description,'Spider-Man','yyy')
   THEN excluded.description WHEN shop_products.id IN ('pet-zzz','skin-zzz-1') AND shop_products.description IN (
   'Giữ rồi thả để bắn móc · Mua Shadow Car để gọi xe bằng chuột phải.',
   'Bậc 1 · Mở sau zzz.'
 ) THEN excluded.description ELSE shop_products.description END,
 version=shop_products.version+1
 WHERE (shop_products.id='pet-zzz' AND shop_products.title='zzz')
    OR (shop_products.id='skin-zzz-1' AND shop_products.title='zzz · Shadow Car')
    OR (shop_products.id='pet-yyy' AND shop_products.title='yyy')
    OR (shop_products.id GLOB 'skin-yyy-*' AND (shop_products.title=replace(excluded.title,'Spider-Man','yyy')
      OR shop_products.description=replace(excluded.description,'Spider-Man','yyy')))`;
