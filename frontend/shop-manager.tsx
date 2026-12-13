import {actionIcon} from './shared';
import {keepDraft,readDraft,discardDraft,outsideDialog} from './admin-drafts';
import {useEffect, useRef, useState, type FormEvent} from 'react';
import {uploadImage, type Api} from './studio-model';

const metrics={manual:'Trao thủ công',streak:'Số ngày học liên tiếp',training:'Số bài Training khác nhau',testing:'Số bài Testing đạt từ 90%',coins:'Xu tích lũy trong môn'};
const endpoint=(awards:boolean)=>awards?'/admin/achievements':'/admin/shop-products';
type CatalogRow=Omit<Product,"stock"> & {stock:number|null;metric?:keyof typeof metrics;goal?:number;scope?:string};
export type Product = {
  id:string;
  title:string;
  kind:'game'|'avatar'|'item';
  image:string;
  stock:number;
  original:number;
  sale:number|null;
  price:number;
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

export function ProductPrice({original,sale}:Pick<Product,'original'|'sale'>){
  const discount = sale ? 100*(original-sale)/original : 0;
  return <div className="product-price">
    {sale!==null && <><del>{coins(original)}</del>
      <span>-{discount<0.1?'<0,1':discount>99.9?'>99,9':discount.toLocaleString('vi-VN',{maximumFractionDigits:1})}%</span></>}
    <strong>{coins(sale ?? original)}</strong>
  </div>;
}

type Editor = {action:'add'} | {action:'edit'|'delete'; product:CatalogRow};
function ProductEditor({editor,api,close,saved,categories,awards,scopes}:{
  awards:boolean;scopes:Record<string,string>;
  categories:string[];editor:Editor;api:Api;close:()=>void;saved:(products:CatalogRow[])=>void;
}){
  const product=editor.action==='add'?null:editor.product;
  const removing=editor.action==='delete';
  const noun=awards?'thành tích':'sản phẩm';
  const draftKey=endpoint(awards)+':'+(product?.id??'add');
  const draft=removing?undefined:readDraft(draftKey);
  const value=(name:string)=>draft?.get(name)?.toString();
  const [kind,setKind]=useState(value('kind')??(product?.category?'category:'+product.category:product?.kind??'item'));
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
      description:fields.get('description'),youtube:fields.get('youtube'),
      ...(awards?{metric,scope:fields.get('scope'),goal:metric==='manual'?1:Number(fields.get('goal'))}:{original:Number(original),sale:sale?Number(sale):null}),
      stock:awards&&!fields.get('stock')?null:Number(fields.get('stock')),
      version:product?.version
    };
    if(kind==='new'&&!removing&&!String(fields.get('category')).trim()){setError('Nhập tên loại '+noun+'.');return;}
    setBusy(true);
    try{
      const path=endpoint(awards)+(product?'/'+product.id:'');
      const rows=await api<CatalogRow[]>(path,removing?'DELETE':product?'PUT':'POST',body);
      discardDraft(draftKey);
      saved(rows);
    }catch(e){setError(message(e));setBusy(false);}
  }
  return <dialog ref={dialog} className="goods-editor" aria-labelledby="goods-title"
    onClick={e=>{if(outsideDialog(e.nativeEvent,e.currentTarget))dismiss(true);}}
    onCancel={e=>{e.preventDefault();dismiss(true);}}>
    <form onSubmit={submit}>
      <header className="dialog-head"><h2 id="goods-title">{removing?'Xóa ':product?'Chỉnh sửa ':'Thêm '}{noun}</h2>
        <button type="button" className="icon-button" aria-label="Đóng và bỏ bản nháp" disabled={busy} onClick={()=>dismiss(false)}>×</button>
      </header>
      <input type="hidden" name="image" value={image}/>
      {removing?<p>Xóa <b>{product?.title}</b> {awards?'khỏi danh mục? Huy hiệu đã trao thủ công được giữ lại. Điều kiện tự động sẽ ngừng áp dụng.':'khỏi cửa hàng? Học viên đã mua vẫn có thể sử dụng sản phẩm.'}</p>:<>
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
        <label>Tên {noun}<input name="title" required maxLength={100} defaultValue={value('title')??product?.title}/></label>
        <div className="goods-pair">
          <label>Loại {noun}<select name="kind" value={kind} onChange={e=>setKind(e.target.value)}>
            {Object.entries(awards?{item:"Huy hiệu"}:kinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}
            {categories.map(name=><option key={name} value={'category:'+name}>{name}</option>)}
            <option value="new">+ Loại khác</option>
          </select></label>
          {kind==='new'&&<label>Tên loại mới<input required maxLength={60} name="category" defaultValue={value('category')}/></label>}
          {awards&&<>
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
        {awards&&<small>Xét tự động không trừ lượt trao.</small>}
        {!awards&&(invalid?<p role="alert">Giá mới phải lớn hơn 0 và thấp hơn giá cũ.</p>:Number(original)>0&&
          <ProductPrice original={Number(original)} sale={sale?Number(sale):null}/>)}
        <label>Mô tả (tùy chọn)<textarea name="description" rows={3} maxLength={1200} defaultValue={value('description')??product?.description}/></label>
        <label>Video YouTube (tùy chọn)<input type="url" name="youtube" placeholder="https://youtu.be/…" maxLength={500} defaultValue={value('youtube')??product?.youtube}/></label>
      </>}
      {error&&<p role="alert">{error}</p>}
      <footer>{removing&&<button type="button" className="button" disabled={busy} onClick={close}>Hủy</button>}
        <button className="button primary" disabled={busy||invalid}>{busy?'Đang xử lý…':(removing?'Xóa ':'Lưu ')+noun}</button>
      </footer>
    </form>
  </dialog>;
}

export function ShopManager({api,awards=false,courses=[]}:{api:Api;awards?:boolean;courses?:{id:number;name:string;majorName:string}[]}){
  const scopes:Record<string,string>={all:'Tất cả môn',ic3:'IC3',logistics:'Logistics'};
  for(const c of courses)scopes['course:'+c.id]=c.majorName+' · '+c.name;
  const noun=awards?'thành tích':'sản phẩm';
  const [products,setProducts]=useState<CatalogRow[]|null>(null);
  const [editor,setEditor]=useState<Editor|null>(null);
  const [error,setError]=useState('');
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let current=true;
    api<CatalogRow[]>(endpoint(awards)).then(rows=>{
      if(current){setProducts(rows);setError('');}
    }).catch(e=>{if(current)setError(message(e));});
    return ()=>{current=false;};
  },[api,revision,awards]);
  const [updating,setUpdating]=useState(false);
  async function toggle(product:CatalogRow){
    if(updating)return;
    setUpdating(true);
    try{
      setProducts(await api<CatalogRow[]>(endpoint(awards)+'/'+product.id,'PATCH',{
        active:!product.active,version:product.version
      }));
      setError('');
    }catch(e){setError(message(e));}
    finally{setUpdating(false);}
  }
  return <section className="tile admin-card goods-manager">
    <header><h2>Quản lý {awards?'thành tích':'vật phẩm'}</h2>
      <button className="button primary" onClick={()=>setEditor({action:'add'})}>+ Thêm {noun}</button>
    </header>
    {error?<p role="alert">{error} <button className="button" onClick={()=>setRevision(v=>v+1)}>Tải lại</button></p>:
      !products?<p>Đang tải {noun}…</p>:!products.length?<p>Chưa có {noun}.</p>:
      <div className="goods-list" data-awards={awards}>{products.map(p=><article key={p.id}>
        <img alt="" src={p.image}/>
        <div><small>{p.category||(awards?'Huy hiệu':kinds[p.kind])} · {awards?(scopes[p.scope??'']??'Môn đã xóa'):p.stock?'Còn '+p.stock:'Hết hàng'}</small>
          <h3>{p.title}</h3>
          {awards&&p.metric&&<p>{metrics[p.metric]}{p.metric!=='manual'&&' · '+p.goal}<br/>{p.stock===null?'Không giới hạn lượt trao':'Còn '+p.stock+' lượt trao thủ công'}</p>}
          {p.description&&<p>{p.description}</p>}
          {p.youtube&&<a href={p.youtube} target="_blank" rel="noopener noreferrer">Xem trên YouTube ↗</a>}
        </div>
        {!awards&&<ProductPrice {...p}/>}
        <div className="goods-status"><small>Trạng thái</small>
          <button className={'pill status-toggle '+(p.active?'green':'amber')} disabled={updating}
            title={p.active?'Bấm để khóa':'Bấm để mở'} onClick={()=>void toggle(p)}>{p.active?'Mở':'Khóa'}</button>
        </div>
        <div className="goods-actions table-actions">
          {actionIcon('Chỉnh sửa', 'edit', '', {onClick:()=>setEditor({action:'edit',product:p})})}
          {actionIcon('Xóa', 'trash', '', {onClick:()=>setEditor({action:'delete',product:p})})}
        </div>
      </article>)}</div>}
    {editor&&<ProductEditor awards={awards} scopes={scopes} editor={editor} api={api} categories={Array.from(new Set(products?.map(p=>p.category).filter(Boolean)))}
      close={()=>{setEditor(null);setRevision(v=>v+1);}}
      saved={rows=>{setProducts(rows);setError('');setEditor(null);}}/>}
  </section>;
}
