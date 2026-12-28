// Stable product IDs bind all acquisition paths to the same student_rewards entry.
export const fighters=[
 {id:'pet-goku',name:'Goku',sheet:'Goku',team:'classic',skill:'Kamehameha',color:'#0cafff'},
 {id:'pet-vegeta',name:'Vegeta',sheet:'Vegeta',team:'classic',skill:'Final Flash',color:'#ffb21d'},
 {id:'pet-naruto',name:'Naruto',sheet:'Naruto',team:'ninja',skill:'Rasengan',color:'#19c6fc'},
 {id:'pet-sasuke',name:'Sasuke',sheet:'Sasuke',team:'ninja',skill:'Chidori',color:'#7666ff'},
 {id:'pet-vegeto',name:'Vegeto',sheet:'Vegeto',team:'fusion',skill:'Final Kamehameha',color:'#14dfd7'},
 {id:'pet-black-goku',name:'Black Goku',sheet:'Rose',team:'fusion',skill:'Black Kamehameha',color:'#ff409d'}
];
export const petSeed=`INSERT OR IGNORE INTO shop_products
 (id,title,image,kind,category,stock,original,description) VALUES `+
 fighters.map(p=>{
  const partner=fighters.find(q=>q.team===p.team&&q!==p);
  return `('${p.id}','${p.name}','/assets/${p.id}.webp','item','Nhân vật',9999,500,'${p.skill} · Bật cùng ${partner.name} để giao đấu trên Trang chủ.')`;
 }).join(', ');
