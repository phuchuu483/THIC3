import type {Product as ShopProduct} from './shop-manager';

export type GameProduct=ShopProduct & {owned:boolean;equipped:boolean};
export type GameGenre='action'|'racing'|'puzzle'|'other';
export type GameFilter='all'|'mine'|GameGenre;
export type GameEntry={key:string;title:string;genre:GameGenre;subtitle:string;cover?:number;product?:GameProduct};

// Presentation metadata only: no prices, permissions or invented launch URLs.
// A server catalogue product is matched by its title; future products still appear
// automatically, with their uploaded cover, even if not in this list.
const featured=[
 {title:'Stickman Hook',genre:'action',subtitle:'Vượt chướng ngại',cover:0,id:'stickman-hook'},
 {title:'Subway Dash 3D',genre:'action',subtitle:'Chạy bất tận',cover:1,id:'subway-dash'},
 {title:'Neon Dash',genre:'action',subtitle:'Phản xạ nhanh',cover:2,id:'geometry-dash'},
 {title:'Drive Mad',genre:'racing',subtitle:'Lái xe vượt địa hình',cover:3,id:'drive-mad'},
 {title:'Arena Survivor',genre:'action',subtitle:'Sinh tồn',cover:4,id:'arena-survivor'},
 {title:'Block Blast & 2048',genre:'puzzle',subtitle:'Tư duy logic',cover:5,id:'block-blast'},
] as const;
export const gameGenres:Record<GameGenre,string>={action:'Hành động',racing:'Đua xe',puzzle:'Giải đố',other:'Khác'};
const normalize=(value:string)=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('vi').replace(/đ/g,'d').replace(/[^a-z0-9]/g,'');
const alias=(name:string)=>normalize(name)==='arenasurvivor'?'areanasurvivor':normalize(name);

export function gameCatalog(products:GameProduct[]):GameEntry[]{
 const available=products.filter(p=>p.kind==='game'&&(p.owned||p.active&&!p.archived));
 const matched=new Set<string>();
 const entries:GameEntry[]=featured.flatMap<GameEntry>(meta=>{
  const found=available.filter(p=>p.id===meta.id||(!featured.some(f=>f.id===p.id)&&alias(p.title)===alias(meta.title)));
  found.forEach(p=>matched.add(p.id));
  return found.length?found.map(product=>({...meta,key:product.id,title:product.title,product})):[{...meta,key:'preview:'+meta.cover}];
 });
 for(const p of available){
  if(matched.has(p.id))continue;
  entries.push({key:p.id,title:p.title,genre:p.id==='memory'?'puzzle':'other',subtitle:p.id==='memory'?'Rèn luyện trí nhớ':'Trò chơi',product:p});
 }
 return entries;
}
export function filterGames(entries:GameEntry[],filter:GameFilter,query:string){
 const q=normalize(query);
 return entries.filter(e=>(filter==='all'||(filter==='mine'?e.product?.owned:e.genre===filter))&&
  (!q||normalize(e.title+' '+e.subtitle+' '+gameGenres[e.genre]).includes(q)));
}
export function arcadeCover(id:string){
 return featured.find(game=>game.id===id)?.cover;
}
export function arcadeId(id:string){
 return featured.find(game=>game.id===id)?.id;
}
export function gameLauncher(entry:GameEntry){
 const id=entry.product?.id;
 return id==='memory'?'memory':id?arcadeId(id):undefined;
}
export function gameAction(entry:GameEntry,balance:number){
 const p=entry.product;
 if(!p)return {label:'Chưa tích hợp',enabled:false,action:'none'} as const;
 if(!gameLauncher(entry))return {label:'Chưa có bản chơi',enabled:false,action:'none'} as const;
 if(p.owned)return {label:'Chơi ngay',enabled:true,action:'play'} as const;
 if(!p.active||p.archived||!p.stock)return {label:'Hết hàng',enabled:false,action:'none'} as const;
 if(balance<p.price)return {label:'Chưa đủ xu',enabled:false,action:'none'} as const;
 return {label:'Mở khóa',enabled:true,action:'purchase'} as const;
}

export type GameOrder='recommended'|'az'|'za';
const byTitle=new Intl.Collator('vi',{numeric:true,sensitivity:'base'});
const pageSize=12;
export function browseGames(entries:GameEntry[],filter:GameFilter,query:string,mine:boolean,order:GameOrder,page:number){
 const matches=filterGames(entries,filter,query).filter(e=>!mine||e.product?.owned);
 if(order==='recommended'){
  // Put launchable titles first, keeping the catalogue order within each group.
  matches.sort((a,b)=>Number(!!gameLauncher(b))-Number(!!gameLauncher(a)));
 }else{
  matches.sort((a,b)=>byTitle.compare(a.title,b.title)*(order==='az'?1:-1));
 }
 const total=matches.length;
 const pages=Math.max(1,Math.ceil(total/pageSize));
 const current=Math.min(pages,Math.max(1,page));
 const start=(current-1)*pageSize;
 return {rows:matches.slice(start,start+pageSize),current,pages,total,start};
}
