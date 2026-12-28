// Stable product IDs bind all acquisition paths to the same student_rewards entry.
export const fighters=[
 {id:'pet-goku',name:'Goku',sheet:'Goku',team:'classic',skill:'Kamehameha',color:'#0cafff'},
 {id:'pet-vegeta',name:'Vegeta',sheet:'Vegeta',team:'classic',skill:'Final Flash',color:'#ffb21d'},
 {id:'pet-naruto',name:'Naruto',sheet:'Naruto',team:'ninja',skill:'Rasengan',color:'#19c6fc'},
 {id:'pet-sasuke',name:'Sasuke',sheet:'Sasuke',team:'ninja',skill:'Chidori',color:'#7666ff'},
 {id:'pet-vegeto',name:'Vegeto',sheet:'Vegeto',team:'fusion',skill:'Final Kamehameha',color:'#14dfd7'},
 {id:'pet-black-goku',name:'Black Goku',sheet:'Rose',team:'fusion',skill:'Black Kamehameha',color:'#ff409d'},
 {id:'pet-kurama',name:'Kurama',sheet:'Kurama',team:'solo',skill:'Bom Vĩ Thú',color:'#992bce'}
];

// [display name, sprite row]. Classic row zero also supplies the dark-haired base.
const forms={
 Goku:[['SSJ2',0],['SSJ3',1],['SSJ4',2],['SSJ God',4],['SSJ Blue',5],['Ultra Instinct',3]],
 Vegeta:[['SSJ2',0],['SSJ3',1],['SSJ4',2],['Ultra Ego',3]],
 Naruto:[['Lục Đạo',1],['Baryon',2]],
 Sasuke:[['Ấn chú cấp 2',0]],
 Vegeto:[['SSJ4',1],['SSJ Blue',2],['SSJ God',3]],
 Rose:[['Rosé Tím',1],['Hắc Ám',2],['Rosé Bạch Kim',3]]
};
export const skins=fighters.flatMap(p=>{
 const requires=[p.id];
 return (forms[p.sheet]??[]).map(([name,row],index)=>{
  const id='skin-'+p.id.slice(4)+'-'+(index+1);
  const skin={id,owner:p.id,name,title:p.name+' · '+name,row,requires:[...requires]};
  requires.push(id);
  return skin;
 });
});
export function missingSkinRequirement(id,owns){
 const needed=skins.find(s=>s.id===id)?.requires.find(key=>!owns(key));
 if(needed)return fighters.find(p=>p.id===needed)?.name??skins.find(s=>s.id===needed)?.title;
}
export function checkSkinPurchase(id,owner,get,fail){
 const missing=missingSkinRequirement(id,key=>get('SELECT 1 FROM student_rewards WHERE owner=? AND entry=?',owner,'shop:'+key));
 if(missing)fail(409,'Cần sở hữu '+missing+' trước khi mua skin này.');
}
const catalog=fighters.map(p=>{
 const partner=fighters.find(q=>q.team===p.team&&q!==p);
 const description=p.skill+(partner?' · Bật cùng '+partner.name+' để giao đấu trên Trang chủ.':' · Kéo để quăng, nhấn giữ để ngắm và thả để bắn.');
 return [p.id,p.name,p.team==='solo'?'kurama-pet':p.id,'Nhân vật',description];
});
for(const s of skins){
 const previous=s.requires.at(-1);
 const title=fighters.find(p=>p.id===previous)?.name??skins.find(p=>p.id===previous).title;
 catalog.push([s.id,s.title,s.id,'Skin nhân vật','Bậc '+s.requires.length+' · Mở sau '+title+'.']);
}
export const petSeed='INSERT OR IGNORE INTO shop_products (id,title,image,kind,category,stock,original,description) VALUES '+
 catalog.map(([id,name,image,category,description])=>
  "('"+id+"','"+name+"','/assets/"+image+".webp','item','"+category+"',9999,500,'"+description+"')"
 ).join(', ');
