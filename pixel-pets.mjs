// Stable product IDs bind all acquisition paths to the same student_rewards entry.
export const fighters=[
 {id:'pet-goku',name:'Goku',sheet:'Goku',team:'classic',skill:'Kamehameha',color:'#0cafff'},
 {id:'pet-vegeta',name:'Vegeta',sheet:'Vegeta',team:'classic',skill:'Final Flash',color:'#ffb21d'},
 {id:'pet-naruto',name:'Naruto',sheet:'Naruto',team:'ninja',skill:'Rasengan',color:'#19c6fc'},
 {id:'pet-sasuke',name:'Sasuke',sheet:'Sasuke',team:'ninja',skill:'Chidori',color:'#7666ff'},
 {id:'pet-vegeto',name:'Vegeto',sheet:'Vegeto',team:'fusion',skill:'Final Kamehameha',color:'#14dfd7'},
 {id:'pet-black-goku',name:'Black Goku',sheet:'Rose',team:'fusion',skill:'Black Kamehameha',color:'#ff409d'},
 {id:'pet-kurama',name:'Kurama',sheet:'Kurama',team:'solo',skill:'Bom Vĩ Thú',color:'#992bce'},
 {id:'pet-susanoo',name:'Susanoo',sheet:'Susanoo',team:'solo',skill:'Trảm kích',color:'#a447ff'}
];

// [display name, sprite row, optional stable product number]. Classic row zero also supplies the dark-haired base.
const forms={
 Goku:[['SSJ2',0],['SSJ3',1],['SSJ4',2],['SSJ God',4],['SSJ Blue',5],['Ultra Instinct',3]],
 Vegeta:[['SSJ2',0],['SSJ3',1],['SSJ4',2],['Ultra Ego',3]],
 Naruto:[['Lục Đạo',1],['Baryon',2]],
 Sasuke:[['Ấn chú cấp 2',0]],
 Vegeto:[['SSJ4',1,1],['SSJ God',3,3],['SSJ Blue',2,2]],
 Rose:[['Rosé Tím',1],['Hắc Ám',2],['Rosé Bạch Kim',3]]
};
export const skins=fighters.flatMap(p=>{
 const requires=[p.id];
 return (forms[p.sheet]??[]).map(([name,row,number],index)=>{
  const id='skin-'+p.id.slice(4)+'-'+(number??index+1);
  const skin={id,owner:p.id,name,title:p.name+' · '+name,row,requires:[...requires]};
  requires.push(id);
  return skin;
 });
});
export function missingSkinRequirement(id,owns){
 // Keep previously acquired Blue usable without granting God or skipping a new purchase.
 const needed=skins.find(s=>s.id===id)?.requires.find(key=>
  !owns(key)&&!(id==='skin-vegeto-2'&&key==='skin-vegeto-3'&&owns(id)));

 if(needed==='pet-vegeto')return 'Vegeto · SSJ2';
 if(needed)return fighters.find(p=>p.id===needed)?.name??skins.find(s=>s.id===needed)?.title;
}
export function checkSkinPurchase(id,owner,get,fail){
 const missing=missingSkinRequirement(id,key=>get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',owner,'shop:'+key));
 if(missing)fail(409,'Cần sở hữu '+missing+' trước khi mua skin này.');
}
const catalog=fighters.map(p=>{
 const partner=p.team!=='solo'&&fighters.find(q=>q.team===p.team&&q!==p);
 const description=p.sheet==='Susanoo'?'Bấm để chém sóng tím · Giữ để ngắm Indora no Ya · Bấm 3 lần để bắn 20 tên chakra.':p.skill+(partner?' · Bật cùng '+partner.name+' để giao đấu trên Trang chủ.':' · Kéo để quăng, nhấn giữ để ngắm và thả để bắn.');
 return [p.id,p.sheet==='Vegeto'?'Vegeto · SSJ2':p.name,p.sheet==='Kurama'?'kurama-pet':p.sheet==='Susanoo'?'susanoo-chibi':p.id,'Nhân vật',description];
});
for(const s of skins){
 const previous=s.requires.at(-1);
 const title=catalog.find(([id])=>id===previous)[1];
 catalog.push([s.id,s.title,s.id,'Skin nhân vật','Bậc '+s.requires.length+' · Mở sau '+title+'.']);
}
// Existing databases retain their original rowids and INSERT OR IGNORE descriptions.
const vegetoOrder=catalog.filter(([id])=>id==='pet-vegeto'||id.startsWith('skin-vegeto-'));
const oldDescriptions=new Set(['Bậc 1 · Mở sau Vegeto.','Bậc 2 · Mở sau Vegeto · SSJ4.','Bậc 3 · Mở sau Vegeto · SSJ Blue.']);
export function orderedPetProducts(products){
 const rank=id=>vegetoOrder.findIndex(item=>item[0]===id);
 const ordered=products.filter(p=>rank(p.id)>=0).sort((a,b)=>rank(a.id)-rank(b.id));
 let next=0;
 return products.map(item=>{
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
 ).join(', ');
