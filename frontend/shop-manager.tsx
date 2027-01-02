import {listThumbnail} from './thumbnails';
import {CharacterManager,CharacterPreview,skinTag} from './character-manager';
import {cardDescription} from './pet-skills';
import type {AdminUser} from './types';
import {fighters,skins,petCardName,petCardNote} from '../pixel-pets.mjs';
import {FrameManager} from './frame-manager';
import {ShopPolicy} from './shop-policy';
import {MediaPicker} from './media-picker';
import {ProductPrice} from './product-price';
import {softIcon} from './admin-icons';
import {rewardGroup,rewardRule} from '../reward-rules.mjs';
import {actionIcon,icon} from './shared';
import {keepDraft,readDraft,discardDraft,outsideDialog} from './admin-drafts';
import {useEffect, useRef, useState, type FormEvent} from 'react';
import {uploadImage, type Api} from './studio-model';

const metrics={manual:'Trao thủ công',streak:'Số ngày học liên tiếp',training:'Số bài Training khác nhau',testing:'Số bài Testing đạt từ 90%',coins:'Xu tích lũy trong môn'};
const endpoint=(awards:boolean)=>awards?'/admin/achievements':'/admin/shop-products';
export type CatalogRow=Omit<Product,"stock"> & {stock:number|null;metric?:keyof typeof metrics;goal?:number;scope?:string;bonusCoins?:number;bonusProduct?:string|null;purchases?:number;revenue?:number;recipients?:number};
import {Conditions,channels} from './reward-conditions'
export type Product = {
  rule?:import('./types').RewardRule;
  access?:import('./types').RewardAccess;
  id:string;
  title:string;
  kind:'game'|'avatar'|'item';
  image:string;
  stock:number;
  original:number;
  sale:number|null;
  price:number;
  basePrice?:number;promo?:string;tier?:number;
  description:string;
  youtube:string;
  active:number;
  category:string;
  archived:number;
  version:number;
};

const kinds = {game:'Trò chơi', avatar:'Avatar', item:'Vật phẩm'};
const coins = (price:number)=>price.toLocaleString('vi-VN')+' xu';
const message = (error:unknown)=>error instanceof Error ? error.message : 'Vui lòng thử lại.';

type Editor = {action:'add'} | {action:'edit'|'delete'|'copy'; product:CatalogRow};
function ProductEditor({editor,api,close,saved,categories,awards,scopes,items}:{
  items:CatalogRow[];awards:boolean;scopes:Record<string,string>;
  categories:string[];editor:Editor;api:Api;close:()=>void;saved:(products:CatalogRow[])=>void;
}){
  const product=editor.action==='add'?null:editor.product;
  const isSkin=skins.some(s=>s.id===product?.id);
  const copying=editor.action==='copy';
  const removing=editor.action==='delete';
  const noun=awards?'thành tích':'vật phẩm';
  const draftKey=endpoint(awards)+(copying?':copy:':':')+(product?.id??'add');
  const draft=removing?undefined:readDraft(draftKey);
  const value=(name:string)=>draft?.get(name)?.toString();
  const [kind,setKind]=useState(value('kind')??(product?.category?'category:'+product.category:product?.kind??'item'));
  const [bonus,setBonus]=useState(value('bonus')??(product?.bonusCoins?'coins':product?.bonusProduct?'product':'none'));
  const [metric,setMetric]=useState(value('metric')??product?.metric??'manual');
  const dialog=useRef<HTMLDialogElement>(null);
  const [image,setImage]=useState(value('image')??product?.image??'');
  const [original,setOriginal]=useState(value('original')??(product?.original?String(product.original):''));
  const [sale,setSale]=useState(value('sale')??product?.sale?.toString()??'');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const invalid=!awards&&sale!=='' && (Number(sale)<=0 || Number(sale)>=Number(original));
  useEffect(()=>{
    const node=dialog.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  function dismiss(keep:boolean){
    if(busy)return;
    if(!removing){
      if(keep)keepDraft(draftKey,dialog.current!.querySelector('form')!);
      else discardDraft(draftKey);
    }
    close();
  }
  async function upload(file:File){
    setBusy(true);
    setError('');
    try{setImage((await uploadImage(file,api)).url);}
    catch(e){setError(message(e));}
    finally{setBusy(false);}
  }
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy)return;
    if(!removing&&!image){setError('Hãy chọn ảnh '+noun+'.');return;}
    const fields=new FormData(event.currentTarget);
    const body=removing?{version:product?.version}:{
      title:fields.get('title'),image,
      kind:kind==='new'||kind.startsWith('category:')?'item':kind,
      category:kind==='new'?String(fields.get('category')).trim():kind.startsWith('category:')?kind.slice(9):'',
      description:(fields.get('tag')?'['+fields.get('tag')+'] ':'')+String(fields.get('description')??''),youtube:fields.get('youtube'),
      ...(copying?{copyFrom:product?.id}:{}),
      ...(awards?{metric,bonusCoins:bonus==='coins'?Number(fields.get('bonusCoins')):0,
        bonusProduct:bonus==='product'?fields.get('bonusProduct'):null,scope:fields.get('scope'),goal:metric==='manual'?1:Number(fields.get('goal'))}:{original:Number(original),sale:sale?Number(sale):null}),
      stock:awards&&!fields.get('stock')?null:Number(fields.get('stock')),
      version:product?.version
    };
    if(kind==='new'&&!removing&&!String(fields.get('category')).trim()){setError('Nhập tên loại '+noun+'.');return;}
    setBusy(true);
    try{
      const path=endpoint(awards)+(product&&!copying?'/'+product.id:'');
      const rows=await api<CatalogRow[]>(path,removing?'DELETE':product&&!copying?'PUT':'POST',body);
      discardDraft(draftKey);
      saved(rows);
    }catch(e){setError(message(e));setBusy(false);}
  }
  return <dialog ref={dialog} className="goods-editor" aria-labelledby="goods-title"
    onClick={e=>{if(outsideDialog(e.nativeEvent,e.currentTarget))dismiss(true);}}
    onCancel={e=>{e.preventDefault();dismiss(true);}}>
    <form onSubmit={submit}>
      <header className="dialog-head"><h2 id="goods-title">{removing?'Xóa ':copying?'Nhân bản ':product?'Chỉnh sửa ':'Thêm '}{noun}</h2>
        <button type="button" className="icon-button" aria-label="Đóng và bỏ bản nháp" disabled={busy} onClick={()=>dismiss(false)}>×</button>
      </header>
      <input type="hidden" name="image" value={image}/>
      {removing?<p>Xóa <b>{product?.title}</b> {awards?'khỏi danh mục? Huy hiệu đã trao thủ công được giữ lại. Điều kiện tự động sẽ ngừng áp dụng.':'khỏi cửa hàng? Học viên đã mua vẫn có thể sử dụng sản phẩm.'}</p>:<>
        {copying&&<small>Bản sao sẽ ở trạng thái Khóa cho đến khi bạn mở.</small>}
        <div className="goods-image">
          {image&&<img alt={"Ảnh "+noun} src={image}/>}
          <label>Hình ảnh
            <input type="file" disabled={busy} accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>{
              const file=e.target.files?.[0];
              if(file)void upload(file);
              e.target.value='';
            }}/>
            <small>PNG, JPG, WebP hoặc GIF · tối đa 5 MB</small>
          </label>
        </div>
        <MediaPicker api={api} disabled={busy} pick={a=>setImage(a.url)}/>
        <label>Tên {noun}<input name="title" required maxLength={100} defaultValue={value('title')??(copying?product?.title.slice(0,89)+' (bản sao)':product?.title)}/></label>
        <div className="goods-pair">
          <label>Loại {noun}<select name="kind" value={kind} onChange={e=>setKind(e.target.value)}>
            {Object.entries(awards?{item:"Huy hiệu"}:kinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}
            {categories.map(name=><option key={name} value={'category:'+name}>{name}</option>)}
            <option value="new">+ Loại khác</option>
          </select></label>
          {kind==='new'&&<label>Tên loại mới<input required maxLength={60} name="category" defaultValue={value('category')}/></label>}
          {awards&&<>
            <label>Quà kèm theo<select name="bonus" value={bonus} onChange={e=>setBonus(e.target.value)}>
              <option value="none">Chỉ huy hiệu</option><option value="coins">Tặng xu</option><option value="product">Tặng vật phẩm</option>
            </select></label>
            {bonus==='coins'&&<label>Số xu<input type="number" required min="1" max="2147483647" name="bonusCoins" defaultValue={value('bonusCoins')??(product?.bonusCoins||50)}/></label>}
            {bonus==='product'&&<label>Vật phẩm<select required name="bonusProduct" defaultValue={value('bonusProduct')??product?.bonusProduct??''}>
              <option value="">Chọn vật phẩm</option>{items.map(i=><option key={i.id} value={i.id}>{i.title}{!i.active?' · Khóa':!i.stock?' · Hết hàng':''}</option>)}
            </select></label>}
            <label>Phạm vi<select name="scope" defaultValue={value('scope')??product?.scope??'all'}>
              {Object.entries(scopes).map(([key,label])=><option key={key} value={key}>{label}</option>)}
            </select></label>
            <label>Điều kiện đạt<select name="metric" value={metric} onChange={e=>setMetric(e.target.value)}>
              {Object.entries(metrics).map(([key,label])=><option key={key} value={key}>{label}</option>)}
            </select></label>
            {metric!=='manual'&&<label>Mục tiêu<input name="goal" required type="number" min="1" max="2147483647" defaultValue={value('goal')??product?.goal??1}/></label>}
          </>}
          <label>{awards?'Lượt trao thủ công còn lại':'Số lượng còn lại'}<input name="stock" placeholder={awards?'Không giới hạn':''} data-initial={product?.stock??(awards?'':1)} required={!awards} type="number" min="0" max="2147483647" defaultValue={value('stock')??product?.stock??(awards?'':1)}/></label>
          {!awards&&<>
            <label>Giá cũ (xu)<input name="original" required type="number" min="1" max="2147483647" value={original} onChange={e=>setOriginal(e.target.value)}/></label>
            <label>Giá mới (xu)<input name="sale" type="number" placeholder="Tùy chọn" min="1" value={sale} onChange={e=>setSale(e.target.value)}/></label>
          </>}
        </div>
        {awards&&<small>Xét tự động không trừ lượt trao. {bonus!=='none'&&'Mỗi học sinh nhận quà một lần cho thành tích này, kể cả học sinh đã đạt khi mở lại môn. Thu hồi huy hiệu không thu hồi quà.'}
          {bonus==='product'&&' Vật phẩm đã có sẽ không được tặng thêm. Khi hết hàng, hệ thống thử lại lúc học sinh mở môn.'}</small>}
        {!awards&&(invalid?<p role="alert">Giá mới phải lớn hơn 0 và thấp hơn giá cũ.</p>:Number(original)>0&&
          <ProductPrice original={Number(original)} sale={sale?Number(sale):null}/>)}
        {isSkin&&<label>Nhãn skin<select name="tag" defaultValue={value('tag')??skinTag(product?.description??'')}><option value="">Không gắn nhãn</option><option>Sự kiện</option><option>Giới hạn</option></select></label>}
        <label>Mô tả (tùy chọn)<textarea name="description" rows={3} maxLength={1200} defaultValue={value('description')??(isSkin&&product?petCardNote(product.id,product.description).replace(/^\[(Sự kiện|Giới hạn)\]\s*/,''):product?.description)}/></label>
        <label>Video YouTube (tùy chọn)<input type="url" name="youtube" placeholder="https://youtu.be/…" maxLength={500} defaultValue={value('youtube')??product?.youtube}/></label>
      </>}
      {error&&<p role="alert">{error}</p>}
      <footer>{removing&&<button type="button" className="button" disabled={busy} onClick={close}>Hủy</button>}
        <button className="button primary" disabled={busy||invalid}>{busy?'Đang xử lý…':(removing?'Xóa ':'Lưu ')+noun}</button>
      </footer>
    </form>
  </dialog>;
}

type Course={id:number;name:string;majorName:string};
type Catalog={products:CatalogRow[];badges:CatalogRow[]};
type Tab='characters'|'overview'|'frames'|'policy'|keyof Catalog;
const tabs=[['overview','Tổng quan'],['products','Vật phẩm'],['policy','Giá & ưu đãi'],['badges','Thành tích'],['frames','Khung avatar'],['characters','Nhân vật']] as const;
const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();
const condition=(p:CatalogRow)=>p.metric?rewardRule(p.metric,p.goal??1):'';
const gift=(p:CatalogRow,items:CatalogRow[])=>p.bonusCoins?coins(p.bonusCoins):items.find(i=>i.id===p.bonusProduct)?.title;

export function matchesCourse(scope:string,c:Course){
  const group=rewardGroup(c);
  return scope==='all'||scope===group||scope==='course:'+c.id;
}

function Preview({row,items,close}:{row:CatalogRow;items:CatalogRow[];close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const node=ref.current!;node.showModal();return ()=>node.close()},[]);
  const reward=gift(row,items);
  const description=row.metric?row.description:cardDescription(row);
  const skin=skins.find(s=>s.id===row.id);
  const fighter=fighters.find(p=>p.id===(skin?.owner??row.id));
  return <dialog className="goods-editor prize-preview" ref={ref} onCancel={close} aria-label="Xem trước"
    onClick={e=>{if(outsideDialog(e.nativeEvent,e.currentTarget))close()}}>
    <header className="dialog-head"><h2>Xem trước cho học sinh</h2><button className="icon-button" onClick={close} aria-label="Đóng">×</button></header>
    <article>{fighter?<CharacterPreview fighter={fighter} skin={skin} image={row.image}/>:<img src={row.image} alt=""/>}<h2>{skin&&row.title===skin.title?petCardName(row.id):row.title}</h2>
      {row.metric&&<p>{condition(row)}</p>}
      {reward&&<strong>🎁 {reward}</strong>}
      {description&&<p>{description}</p>}
      {row.youtube&&<a href={row.youtube} target="_blank" rel="noopener noreferrer">Xem trên YouTube ↗</a>}
      {row.rule&&<Conditions rule={row.rule}/>}
      {!row.metric&&(!row.rule||row.rule.channel==='buy')&&<><ProductPrice {...row}/><small>{row.stock?'Còn '+row.stock+' sản phẩm':'Hết hàng'}</small></>}
      <button disabled className="button primary">{!row.active?'Khóa':row.metric?'Chưa đạt':row.stock?row.rule?channels[row.rule.channel]:'Đổi xu':'Hết hàng'}</button>
    </article>
  </dialog>;
}

export function ShopManager({api,awards=false,courses=[],users=[]}:{api:Api;users?:AdminUser[];awards?:boolean;courses?:Course[]}){
  const [tab,select]=useState<Tab>(awards?'badges':'overview');
  const [data,set]=useState<Catalog>();
  const [editing,edit]=useState<{award:boolean;editor:Editor}>();
  const [preview,show]=useState<CatalogRow>();
  const [error,report]=useState('');
  const [busy,lock]=useState(false);
  const [revision,reload]=useState(0);
  const [search,find]=useState(''),[status,filter]=useState(''),[major,pick]=useState(''),[course,choose]=useState('');
  const scopes:Record<string,string>={all:'Tất cả môn'};
  if(courses.some(c=>matchesCourse('ic3',c)))scopes.ic3='IC3';
  if(courses.some(c=>matchesCourse('logistics',c)))scopes.logistics='Logistics';
  for(const c of courses)scopes['course:'+c.id]=c.majorName+' · '+c.name;
  const choices=courses.filter(c=>!major||c.majorName===major);
  useEffect(()=>{
    let live=true;
    Promise.all([api<CatalogRow[]>(endpoint(false)),api<CatalogRow[]>(endpoint(true))]).then(([products,badges])=>{
      if(live){set({products,badges});report('')}
    }).catch(e=>{if(live)report(message(e))});
    return ()=>{live=false};
  },[api,revision]);
  function update(award:boolean,rows:CatalogRow[]){
    set(old=>old&&{...old,[award?'badges':'products']:rows});report('');edit(undefined);
  }
  async function toggle(award:boolean,p:CatalogRow){
    if(busy)return;
    lock(true);
    try{update(award,await api<CatalogRow[]>(endpoint(award)+'/'+p.id,'PATCH',{active:!p.active,version:p.version}))}
    catch(e){report(message(e))}
    finally{lock(false)}
  }
  function panel(key:keyof Catalog){
    if(!data||tab!=='overview'&&tab!==key)return null;
    const award=key==='badges',name=award?'thành tích':'vật phẩm',overview=tab==='overview';
    const rows=data[key].filter(p=>(!award||Object.hasOwn(scopes,p.scope??'all'))&&(!status||String(p.active)===status)&&
      normalize([p.title,p.category,p.description,scopes[p.scope??''],condition(p),kinds[p.kind]].join(' ')).includes(normalize(search))&&
      (!award||tab!=='badges'||(!major&&!course)||choices.some(c=>(!course||c.id===Number(course))&&matchesCourse(p.scope!,c))));
    const visible=overview?rows.slice(0,award?4:3):rows;
    return <section className="tile prize-panel">
      <header><h2>{softIcon(award?'medal':'bag')}{award?'Thành tích':'Vật phẩm'} <small>{rows.length}</small></h2>
        <button className="button primary" disabled={busy} onClick={()=>edit({award,editor:{action:'add'}})}>+ Thêm {name}</button></header>
      {!rows.length&&<p>Không có {name} phù hợp.</p>}
      <div className="prize-list">{visible.map(p=>{
        const reward=gift(p,data.products);
        return <article key={p.id}>
          <button className="prize-thumb" title="Xem trước" aria-label={'Xem trước '+p.title} onClick={()=>show(p)}><img loading="lazy" decoding="async" src={listThumbnail(p.image)} alt=""/></button>
          <div className="prize-info">
            <small>{award?<span>{scopes[p.scope!]??'Môn đã xóa'}</span>:<>{p.category||kinds[p.kind]} · <b className={(p.stock??0)<=5?'prize-low':''}>{p.stock?(p.stock<=5?'Sắp hết · ':'')+'Còn '+p.stock:'Hết hàng'}</b></>}</small>
            <h3>{p.title}</h3>
            {award&&<p>{condition(p)}</p>}
            {reward&&<small>🎁 {reward}</small>}
            {!overview&&<small>{award?(p.recipients+' học sinh đạt · '+(p.stock===null?'Không giới hạn lượt trao':'Còn '+p.stock+' lượt trao thủ công')):p.purchases+' lượt mua hiện có'}</small>}
          </div>
          {!award&&<ProductPrice {...p}/>}
          <div className="prize-tools">
            <button className={'pill status-toggle '+(p.active?'green':'amber')} disabled={busy} title={p.active?'Bấm để khóa':'Bấm để mở'} onClick={()=>toggle(award,p)}>{p.active?'● Mở':'Khóa'}</button>
            {actionIcon('Xem trước','eye','',{onClick:()=>show(p)})}
            {(['edit','copy','delete'] as const).map((action,i)=><span key={action}>{actionIcon(['Chỉnh sửa','Nhân bản','Xóa'][i],['edit','duplicate','trash'][i],'',{disabled:busy,onClick:()=>edit({award,editor:{action,product:p}})})}</span>)}
          </div>
        </article>
      })}</div>
      {overview&&<button className="prize-more" onClick={()=>select(key)}>Xem tất cả {name} →</button>}
    </section>;
  }
  return <div className="prizes">
    <div className="tile prize-bar">
      <div>{tabs.map(([key,title])=><button key={key} className="button" aria-pressed={tab===key} onClick={()=>{if(key==='characters'||tab==='characters'){find('');filter('')}select(key);pick('');choose('')}}>{title}</button>)}</div>
      {tab!=='frames'&&tab!=='policy'&&tab!=='characters'&&<><label>{icon('search')}<input aria-label="Tìm phần thưởng" type="search" placeholder="Tìm phần thưởng..." value={search} onChange={e=>find(e.target.value)}/></label>
      <select aria-label="Trạng thái" value={status} onChange={e=>filter(e.target.value)}><option value="">Trạng thái</option><option value="1">Mở</option><option value="0">Khóa</option></select>
      {tab==='badges'&&<>
        <select aria-label="Ngành học" value={major} onChange={e=>{pick(e.target.value);choose('')}}><option value="">Tất cả ngành</option>
          {[...new Set(courses.map(c=>c.majorName))].map(m=><option key={m}>{m}</option>)}</select>
        <select aria-label="Môn học" value={course} onChange={e=>choose(e.target.value)}><option value="">Tất cả môn</option>
          {choices.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select>
      </>}
      {(status||search||major||course)&&<button className="button" onClick={()=>{filter('');find('');pick('');choose('')}}>Xóa bộ lọc</button>}</>}
    </div>
    {tab==='characters'&&data&&<CharacterManager items={data.products} users={users} api={api} busy={busy} toggle={p=>void toggle(false,p)} edit={p=>edit({award:false,editor:{action:'edit',product:p}})} preview={show} refresh={()=>reload(v=>v+1)}/>}
    {tab==='frames'&&<FrameManager api={api}/>}
    {tab==='policy'&&<ShopPolicy api={api} saved={()=>reload(v=>v+1)}/>}
    {error&&<p role="alert">{error} <button className="button" onClick={()=>reload(v=>v+1)}>Tải lại</button></p>}
    {!data&&!error&&<p>Đang tải phần thưởng…</p>}
    <div className="prize-panels" data-overview={tab==='overview'}>{panel('products')}{panel('badges')}</div>
    {preview&&data&&<Preview row={preview} items={data.products} close={()=>show(undefined)}/>}
    {editing&&data&&<ProductEditor awards={editing.award} scopes={scopes} items={data.products} editor={editing.editor} api={api}
      categories={[...new Set(data[editing.award?'badges':'products'].map(p=>p.category).filter(Boolean))]}
      close={()=>{edit(undefined);reload(v=>v+1)}} saved={rows=>update(editing.award,rows)}/>}
  </div>
}
