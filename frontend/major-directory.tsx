import {MediaPicker} from './media-picker';
import {softIcon} from './admin-icons';
import {useLayoutEffect,useRef,useState} from 'react';
import type {AdminData,Major} from './types';
import {actionIcon,icon,state} from './shared';
import {CourseLogo} from './course-logo';
import {uploadImage,type Api} from './studio-model';

const display=(name:string)=>/^logictics$/i.test(name)?'Logistics':name;
const fold=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d');

function Cover({name,banner,major}:{name:string;banner?:string|null;major?:Major}){
  const [failed,setFailed]=useState('');
  const normalized=fold(name).trim().replace(/\s+/g,' ');
  const kind=/\b(tieng anh|english)\b/.test(normalized)?'english':
    /logi[sc]tic|kho van/.test(normalized)?'warehouse':/tin hoc|ic3/.test(normalized)?'tech':'general';
  const fallback={english:'hv-english.webp',warehouse:'hv-warehouse-cover.webp',tech:'hv-laptop.png',general:'hv-lab.webp'}[kind];
  const custom=banner&&banner!==failed;
  return <div className="md-cover" data-kind={kind}>
    <img alt="" src={custom?banner:'/assets/'+fallback} data-custom={!!custom} onError={()=>setFailed(banner||'')}/>
    <div><strong>{display(name)||'Tên ngành'}</strong>
      {major&&<span><small>{major.total} môn học</small></span>}</div>
  </div>;
}

export function MajorEditor({major,api,draft}:{major?:Major;api:Api;draft?:FormData}){
  const [name,setName]=useState(String(draft?.get('name')??major?.name??''));
  const [banner,setBanner]=useState(String(draft?.get('banner')??major?.banner??''));
  const [busy,setBusy]=useState(false);
  const [error,report]=useState('');
  const file=useRef<HTMLInputElement>(null);
  async function upload(image:File){
    setBusy(true);report('');
    try{setBanner((await uploadImage(image,api)).url)}
    catch(e){report((e as Error).message)}
    finally{setBusy(false)}
  }
  return <>
    <label>Tên ngành<input required name="name" value={name} onChange={e=>setName(e.target.value)}/></label>
    <fieldset className="logo-picker"><legend>Ảnh bìa ngành</legend>
      <Cover name={name} banner={banner}/>
      <small>PNG, JPG, WebP hoặc GIF · Tối đa 5 MB. Nên đặt chủ thể ở bên phải.</small>
      <input type="hidden" name="banner" value={banner}/>
      {busy&&<input type="hidden" name="bannerBusy" value="1"/>}
      <input hidden ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{
        const image=e.target.files?.[0];e.target.value='';if(image)void upload(image);
      }}/>
      <div className="logo-actions"><MediaPicker api={api} disabled={busy} pick={a=>{setBanner(a.url);report('')}}/>
        <button type="button" className="button" disabled={busy} onClick={()=>file.current?.click()}>{busy?'Đang tải…':'Tải ảnh lên'}</button>
        <button type="button" className="button" disabled={busy} onClick={()=>{setBanner('');report('')}}>Khôi phục mặc định</button>
      </div>
      {error&&<p role="alert">{error}</p>}
    </fieldset>
  </>;
}

export function MajorDirectory({data}:{data:AdminData}){
  const [search,find]=useState('');
  const [grid,setGrid]=useState(true);
  const [size,limit]=useState(10);
  const [empty,onlyEmpty]=useState(false);
  const query=fold(search.trim()).replace(/^(id\s*:?\s*|#)(?=\d)/,'');
  const list=data.majors.filter(m=>(!empty||!m.total)&&(!query||String(m.id)===query||fold(display(m.name)+' '+m.name).includes(query)));
  const pages=Math.max(1,Math.ceil(list.length/size));
  const page=Math.min(Math.max(0,state.tablePage),pages-1);
  const start=page*size;
  useLayoutEffect(()=>{state.tablePage=page},[page]);
  function reset(value:boolean){state.tablePage=0;find('');onlyEmpty(value);renderPage(n=>n+1)}
  const [,renderPage]=useState(0);
  const actions=(m:Major)=><div className="cd-actions">
    <button className="cd-status" data-action="toggle-status" data-id={m.id} data-open={!!m.active}
      aria-label={(m.active?'Khóa ngành ':'Mở ngành ')+m.name}
      title={m.active?'Khóa ngành và tạm dừng truy cập các môn bên trong':'Mở ngành và giữ trạng thái riêng của từng môn'}>
      {m.active?'Mở':'Khóa'}
    </button>
    {actionIcon('Sửa ngành','edit','edit-item',{'data-id':m.id})}
    {actionIcon('Xóa ngành','trash','delete-item',{'data-id':m.id})}
  </div>;
  const open=(m:Major)=><button className="md-link" data-action="admin-tab" data-tab="courses" data-major={m.id}>Xem môn học {icon('right')}</button>;
  const add=(m:Major)=><button className="md-add" data-action="dashboard-add" data-tab="courses" data-major={m.id}>{icon('plus')} Thêm môn học</button>;
  const rows=list.slice(start,start+size);
  return <div className="course-directory">
    <div className="cd-stats md-stats">
      <button onClick={()=>reset(false)}><i>{softIcon('layers')}</i><span>Tổng số ngành<b>{data.majors.length}</b></span></button>
      <button data-action="admin-tab" data-tab="courses"><i>{softIcon('book')}</i><span>Môn thuộc ngành đang mở<b>{data.courses.length}</b></span></button>
      <button aria-pressed={empty} onClick={()=>reset(!empty)}><i>{softIcon('folder')}</i><span>Ngành chưa có môn<b>{data.majors.filter(m=>!m.total).length}</b></span></button>
    </div>
    <section className="tile cd-panel md-panel" id="table-data">
      <header><h2>{softIcon('layers')}{empty?'Ngành chưa có môn':'Danh sách ngành'}</h2>
        <label className="directory-search">{icon('search')}<input type="search" placeholder="Tìm tên hoặc mã ngành" aria-label="Tìm tên hoặc mã ngành" value={search} onChange={e=>{state.tablePage=0;find(e.target.value)}}/></label>
        <div className="md-mode">{[true,false].map(g=><button key={String(g)} title={g?'Dạng thẻ':'Dạng bảng'} aria-pressed={g===grid} onClick={()=>setGrid(g)}>{icon(g?'grid':'list')}</button>)}</div>
        <button className="button primary" data-action="add-item">{icon('plus')} Thêm ngành</button>
      </header>
      {!rows.length?<div className="empty">Không có ngành phù hợp. <button className="button" onClick={()=>reset(false)}>Đặt lại</button></div>:grid?
        <div className="md-grid">{rows.map(m=><article key={m.id}>
          <Cover name={m.name} banner={m.banner} major={m}/>
          <div className="md-subjects">{data.courses.filter(c=>c.major===m.id).slice(0,3).map(c=>
            <button key={c.id} className="cd-name" data-action="course-questions" data-id={c.id} title="Xem câu hỏi">
              <CourseLogo course={c}/><span>{c.name}{m.total===1&&<small>{c.size} câu/bài</small>}</span>›
            </button>)}
            {!m.active?<small>Đã ẩn các môn học trong ngành này.</small>:m.total>3&&<button className="md-link" data-action="admin-tab" data-tab="courses" data-major={m.id}>+ {m.total-3} môn khác</button>}
            {!!m.active&&add(m)}
          </div>
          <div className="md-bottom">{!!m.active&&open(m)}{actions(m)}</div>
        </article>)}</div>:
        <div className="md-list"><table><thead><tr><th>Tên ngành</th><th>Số môn học</th><th>Thao tác</th></tr></thead>
          <tbody>{rows.map(m=><tr key={m.id}><td>{display(m.name)}</td><td>{m.total}</td><td><div className="md-bottom">{!!m.active&&open(m)}{!!m.active&&add(m)}{actions(m)}</div></td></tr>)}</tbody>
        </table></div>}
      <footer><span>Hiển thị {list.length?start+1:0}–{Math.min(start+size,list.length)} trong {list.length} ngành</span>
        <select aria-label="Số ngành mỗi trang" value={size} onChange={e=>{state.tablePage=0;limit(Number(e.target.value))}}>
          {[10,20,50].map(n=><option key={n} value={n}>{n} / trang</option>)}</select>
        {actionIcon('Trang trước','left','table-page',{'data-delta':-1,disabled:page===0})}
        <b aria-current="page">{page+1}</b>
        {actionIcon('Trang sau','right','table-page',{'data-delta':1,disabled:page===pages-1})}
      </footer>
    </section>
  </div>;
}
