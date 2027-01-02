import {softIcon} from './admin-icons';
import {useLayoutEffect,useState} from 'react';
import type {AdminCourse,AdminData} from './types';
import {icon,actionIcon,state} from './shared';
import {CourseLogo} from './course-logo';

const columns=[['name','Môn học'],['majorName','Ngành học'],['size','Số câu/bài'],['testing_seconds','Testing'],['active','Trạng thái']] as const;
type Sort=typeof columns[number][0]|'id';
const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d');
const industry=(c:AdminCourse)=>/^logictics$/i.test(c.majorName)?'Logistics':c.majorName;
function field(c:AdminCourse,key:Sort){
  if(key==='majorName')return industry(c);
  return key==='testing_seconds' ? c.testing_seconds??90 : c[key];
}
export function CourseDirectory({data}:{data:AdminData}){
  const [search,find]=useState('');
  const [major,group]=useState(state.courseMajor??0);
  useLayoutEffect(()=>{state.courseMajor=undefined},[]);
  const [status,filter]=useState('');
  const [size,limit]=useState(10);
  const [sort,order]=useState<Sort>('id');
  const [desc,reverse]=useState(false);
  const [,refresh]=useState(0);
  const first=()=>{state.tablePage=0;refresh(v=>v+1)};
  const reset=(value='')=>{first();find('');group(0);filter(value);order('id');reverse(false)};
  const query=normalize(search.trim()).replace(/^(id\s*:?\s*|#)(?=\d)/,'');
  const list=data.courses.filter(c=>(!major||major===c.major)&&(!status||Number(status)===c.active)&&
    (!query||String(c.id)===query||normalize(c.name+' '+industry(c)).includes(query)));
  list.sort((a,b)=>{
    const x=field(a,sort),y=field(b,sort);
    const result=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'vi',{numeric:true});
    return (desc?-result:result)||a.id-b.id;
  });
  const pages=Math.max(1,Math.ceil(list.length/size));
  const page=Math.min(Math.max(0,state.tablePage),pages-1);
  useLayoutEffect(()=>{state.tablePage=page},[page]);
  const start=page*size;
  const opened=data.courses.filter(c=>c.active).length;
  return <div className="course-directory">
    <div className="cd-stats">{([
      ['book','Tổng số môn',data.courses.length,''],['layers','Ngành học',data.majors.filter(m=>m.active).length,'major'],
      ['unlocked','Đang mở',opened,'1'],['locked','Khóa',data.courses.length-opened,'0']
    ] as const).map(([symbol,title,n,key])=><button key={key} type="button" onClick={()=>{
      if(key==='major'){
        const field=document.querySelector<HTMLSelectElement>('#cd-major');
        field?.focus();
        if(field?.showPicker)try{field.showPicker()}catch{/* Native keyboard controls remain available. */}
        return;
      }
      reset(String(key));
    }}><i>{softIcon(symbol)}</i><span>{title}<b>{n}</b></span></button>)}</div>
    <section className="tile cd-panel" id="table-data">
      <header><h2>{softIcon('book')} Danh sách môn học <small>{list.length}</small></h2>
        <button className="button primary" data-action="add-item">{icon('plus')} Thêm môn học</button></header>
      <div className="cd-tools">
        <label className="directory-search">{icon('search')}<input type="search" value={search} aria-label="Tìm môn học" placeholder="Tìm tên môn hoặc mã môn…" onChange={e=>{first();find(e.target.value)}}/></label>
        <select id="cd-major" aria-label="Ngành học" value={major} onChange={e=>{first();group(Number(e.target.value))}}>
          <option value={0}>Tất cả ngành</option>{data.majors.filter(m=>m.active).map(m=><option key={m.id} value={m.id}>{/^logictics$/i.test(m.name)?'Logistics':m.name}</option>)}</select>
        <select aria-label="Trạng thái" value={status} onChange={e=>{first();filter(e.target.value)}}>
          <option value="">Tất cả trạng thái</option><option value="1">Mở</option><option value="0">Khóa</option></select>
        <button className="button" onClick={()=>reset()}>{icon('resetFilter')} Đặt lại</button>
      </div>
      <div className="cd-scroll"><table><thead><tr>{columns.map(([key,title])=>
        <th key={key} aria-sort={sort===key?desc?'descending':'ascending':'none'}>
          <button onClick={()=>{first();reverse(sort===key&&!desc);order(key)}}>{title} <span>{sort===key?desc?'↓':'↑':'↕'}</span></button>
        </th>)}<th>Thao tác</th></tr></thead>
        <tbody>{list.slice(start,start+size).map(c=><tr key={c.id}>
          <td><button className="cd-name" data-action="course-questions" data-id={c.id} title="Mở danh sách câu hỏi">
            <CourseLogo course={c}/><span>{c.name}</span></button></td>
          <td><span className="cd-chip" data-warehouse={/logistics?|kho vận/i.test(industry(c))}>{industry(c)}</span></td>
          <td>{c.size} câu</td><td>{icon('clock')} {c.testing_seconds??90} giây/câu</td>
          <td><button className="cd-status" data-action="toggle-status" data-id={c.id} data-open={!!c.active} title={c.active?'Bấm để khóa':'Bấm để mở'}
            aria-label={(c.active?'Khóa ':'Mở ')+c.name}>{c.active?'Mở':'Khóa'}</button></td>
          <td><div className="cd-actions">
            {actionIcon('Câu hỏi · '+c.name,'list','course-questions',{'data-id':c.id})}
            <button type="button" className="icon-button" data-action="admin-tab" data-tab="packs" data-course={c.id}
              title="Giao diện môn học" aria-label={'Giao diện · '+c.name}>{softIcon('palette')}</button>
            {actionIcon('Chỉnh sửa','edit','edit-item',{'data-id':c.id})}
            {actionIcon('Sao chép cấu hình','layers','copy-course',{'data-id':c.id})}
            {actionIcon('Xóa','trash','delete-item',{'data-id':c.id})}</div></td>
        </tr>)}</tbody>
      </table></div>
      {!list.length&&<p className="empty">Không tìm thấy môn học.</p>}
      <footer><span>Hiển thị {list.length?start+1:0}–{Math.min(start+size,list.length)} trong {list.length} môn học</span>
        <select aria-label="Số môn mỗi trang" value={size} onChange={e=>{first();limit(Number(e.target.value))}}>
          {[10,20,50].map(n=><option key={n} value={n}>{n} / trang</option>)}</select>
        {actionIcon('Trang trước','left','table-page',{'data-delta':-1,disabled:page===0})}
        <b aria-current="page">{page+1}</b>
        {actionIcon('Trang sau','right','table-page',{'data-delta':1,disabled:page===pages-1})}
      </footer>
    </section>
  </div>;
}
