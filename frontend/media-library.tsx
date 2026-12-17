import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {uploadImage,type Asset} from './studio-model';
import type {PickerProps} from './media-picker';

type Item=Asset & {bytes:number;storage:'KV'|'D1'};
type Library={kv:boolean;items:Item[]};
const path='/admin/ui/assets', limit=1_000_000_000, pageSize=12;
const size=(bytes:number)=>bytes>=1e6?(bytes/1e6).toFixed(2)+' MB':Math.ceil(bytes/1000)+' KB';
const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replaceAll('đ','d');

export default function MediaLibrary({api,pick,close}:PickerProps & {close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null), file=useRef<HTMLInputElement>(null);
  const [data,set]=useState<Library>(), [busy,lock]=useState(false), [error,report]=useState(''), [note,notify]=useState('');
  const [query,search]=useState(''), [page,go]=useState(0), [editing,edit]=useState<number>(), [name,rename]=useState('');
  async function refresh(action?:()=>Promise<string>){
    lock(true);report('');notify('');
    try{
      if(action){notify(await action());search('');go(0);edit(undefined)}
      set(await api<Library>(path));
    }catch(e){report((e as Error).message)}finally{lock(false)}
  }
  useEffect(()=>{dialog.current?.showModal();void refresh()},[]);
  const items=data?.items??[];
  const used=items.reduce((total,i)=>total+(i.storage==='KV'?i.bytes:0),0);
  const filtered=items.filter(i=>normalize(i.name).includes(normalize(query.trim())));
  const pages=Math.ceil(filtered.length/pageSize);
  return createPortal(<dialog className="lumi-media" ref={dialog} aria-label="Thư viện ảnh" onClose={close}
    onCancel={e=>{if(busy)e.preventDefault()}} onKeyDown={e=>e.stopPropagation()}>
    <div className="lm-bar"><h2>Thư viện ảnh</h2>
      <button type="button" className="button" disabled={busy} onClick={close}>Đóng</button></div>
    {data&&<p>{items.length} ảnh · {data.kv?'KV của môi trường này dùng '+size(used)+' · 1 GB dùng chung toàn tài khoản':'Đang dùng cơ sở dữ liệu cục bộ'}</p>}
    {data?.kv&&<progress value={used} max={limit} aria-label="Dung lượng KV của thư viện"/>}
    {used>=limit*.8&&<p role="alert">Ảnh ở môi trường này đã dùng ít nhất 80% hạn mức miễn phí. Hãy kiểm tra tổng dung lượng trên Cloudflare.</p>}
    <div className="lm-bar">
      <input type="search" placeholder="Tìm theo tên ảnh" aria-label="Tìm theo tên ảnh" value={query} onChange={e=>{search(e.target.value);go(0)}}/>
      <input ref={file} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{
        const f=e.target.files?.[0];e.target.value='';
        if(f)void refresh(async()=>{
          const a=await uploadImage(f,api);
          return (a.duplicate?'Đã có ảnh này trong thư viện · ':'Đã tải lên · ')+a.name;
        });
      }}/>
      <button type="button" className="button primary" disabled={busy} onClick={()=>file.current?.click()}>Tải ảnh lên</button>
    </div>
    <small>PNG, JPG, WebP hoặc GIF tĩnh · tối đa 5 MB · tự động thu nhỏ</small>
    {error&&<p role="alert">{error} <button type="button" className="button" onClick={()=>refresh()}>Tải lại</button></p>}
    <p role="status">{busy?'Đang xử lý…':note}</p>
    {data&&!filtered.length&&<p>{items.length?'Không tìm thấy ảnh phù hợp.':'Chưa có ảnh tải lên.'}</p>}
    <div className="lm-grid">{filtered.slice(page*pageSize,(page+1)*pageSize).map(i=>
      <article key={i.id}>
        <img src={i.url} loading="lazy" decoding="async" alt={i.name}/>
        <strong title={i.name}>{i.name}</strong><small>{size(i.bytes)} · {i.storage}</small>
        {editing===i.id?<form onSubmit={e=>{
          e.preventDefault();e.stopPropagation();
          if(!busy)void refresh(async()=>{await api(path,'PATCH',{id:i.id,name});return 'Đã đổi tên ảnh.'});
        }}>
          <input aria-label="Tên ảnh" required maxLength={100} value={name} onChange={e=>rename(e.target.value)}/>
          <button className="button" disabled={busy}>Lưu</button>
          <button type="button" className="button" onClick={()=>edit(undefined)}>Hủy</button>
        </form>:<div className="lm-bar">
          {pick&&<button type="button" className="button primary" disabled={busy} onClick={()=>{pick(i);close()}}>Chọn</button>}
          <button type="button" className="button" disabled={busy} onClick={()=>{edit(i.id);rename(i.name)}}>Đổi tên</button>
          {data?.kv&&i.storage==='D1'&&<button type="button" className="button" disabled={busy} onClick={()=>refresh(async()=>{
            await api(path+'/migrate','POST',{id:i.id});return 'Đã chuyển ảnh sang KV.';
          })}>Chuyển sang KV</button>}
        </div>}
      </article>)}</div>
    {pages>1&&<div className="lm-bar">
      <button type="button" className="button" disabled={!page} onClick={()=>go(page-1)}>Trang trước</button>
      {page+1} / {pages}
      <button type="button" className="button" disabled={page+1>=pages} onClick={()=>go(page+1)}>Trang sau</button>
    </div>}
  </dialog>,document.body);
}
