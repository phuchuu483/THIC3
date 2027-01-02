import {thumbnail} from './thumbnails';
import {MemberAvatar} from './frames';
import {softIcon} from './admin-icons';
import {usePageState} from './reload-position';
import {actionIcon,button,fullName,icon,state} from './shared';
import type {AdminData,AdminUser} from './types';
import {useContext,useEffect,useState} from 'react';
import {PinQueue,useLookup} from './account-lookup';
import {Popup} from './password-recovery';
import type {Api} from './studio-model';

const metrics=[['points','Điểm'],['coins','Xu'],['streak','Streak']] as const;
type Metric=typeof metrics[number][0];
const defaults={search:'',grade:'',room:'',role:'',status:'',sort:'' as Metric|'',ascending:false,page:0};
const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').trim();
const number=(n:number)=>n.toLocaleString('vi-VN');
const roleName=(u:AdminUser)=>u.role==='admin'?'Quản trị viên':'Học sinh';
const avatar=(u:AdminUser)=>u.avatar||(u.role==='admin'?'/assets/admin-profile-avatar.png':'/assets/hv-avatar.png');
const sections=[
 ['list','group','Danh sách'],['classes','layers','Quản lý lớp'],
 ['access','shield','Quyền học tập'],['pins','locked','Yêu cầu PIN']
] as const;
type Section=typeof sections[number][0];

function PinList(){
 const queue=useContext(PinQueue);
 const [search,find]=useState('');
 const term=normalize(search);
 const rows=queue?.rows.filter(r=>normalize([r.name,r.username,r.room].join(' ')).includes(term))??[];
 return <section className="tile directory-panel">
  <div className="live-head"><h2>{softIcon('locked')}Yêu cầu PIN</h2>
   <input type="search" aria-label="Tìm yêu cầu PIN" placeholder="Tìm học sinh hoặc lớp…" value={search} onChange={e=>find(e.target.value)}/>
  </div>
  {!queue?<p>Yêu cầu PIN khả dụng khi bật tra cứu tài khoản trên máy giáo viên.</p>:
   queue.failed?<p role="alert">Chưa cập nhật được yêu cầu. Hệ thống sẽ tự thử lại.</p>:
   !rows.length?<p className="online-empty">{term?'Không tìm thấy yêu cầu phù hợp.':'Không có yêu cầu chờ xử lý.'}</p>:
   rows.map(r=><div className="student-detail-row" key={r.id}>
    <div><strong>{r.name} · Lớp {r.room}</strong><small>{r.username} · {new Date(r.created).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</small></div>
    <span>{r.existing?'Cấp lại PIN':'Cấp PIN lần đầu'}</span>
    <button className="button primary" onClick={()=>queue.open(r.id)}>Xem yêu cầu</button>
   </div>)}
 </section>;
}

export function UserDirectory({data,openRewards,api}:{data:AdminData;openRewards:(id:number)=>void;api:Api}){
 const local=useLookup(api);
 const pins=useContext(PinQueue);
 const [section,select]=usePageState<Section>('users.section','list');
 const [grant,filterGrant]=usePageState('users.grant','');
 const [profile,inspect]=useState<number>();
 const [classes,store]=useState<Record<number,string>|null>(null);
 const [member,edit]=useState<AdminUser|null>(null);
 const [saving,lock]=useState(false),[problem,warn]=useState('');
 useEffect(()=>{
  if(!local)return;
  let live=true;
  api<{owner:number;room:string}[]>('/admin/account-lookup','POST',{action:'classes'}).then(rows=>{
   if(live)store(Object.fromEntries(rows.map(r=>[r.owner,r.room])));
  }).catch(()=>{if(live)warn('Không tải được lớp tra cứu.')});
  return ()=>{live=false};
 },[local,api,data.users]);
 const {users}=data;
 const [directory,setDirectory]=usePageState('users.filters',defaults);
 const [school,setSchool]=usePageState('users.school',{...defaults,role:'user'});
 const list=section==='list';
 const filters=list?directory:school;
 const setFilters=list?setDirectory:setSchool;
 const reset=()=>{setFilters({...defaults,role:list?'':'user'});filterGrant('')};
 const [limit,setLimit]=usePageState('users.limit',state.limit);
 const {role,status,sort,ascending}=filters;
 const update=(patch:Partial<typeof defaults>)=>setFilters(prev=>({...prev,page:0,...patch}));
 const adminCount=users.filter(u=>u.role==='admin').length;
 const stats=[
  ['Tổng tài khoản',users.length,'group','',''],
  ['Quản trị viên',adminCount,'shield','admin',''],
  ['Học sinh',users.length-adminCount,'studentCap','user',''],
  ['Khóa',users.filter(u=>!u.active).length,'locked','','locked']
 ] as const;
 const query=normalize(filters.search);
 const matches=users.filter(u=>(!role||role===u.role)&&(!status||status===(u.active?'open':'locked'))&&
  (!query||normalize([fullName(u),u.username,roleName(u),u.role,local&&u.role==='user'&&classes?.[u.id]?'Lớp '+classes[u.id]:''].join(' ')).includes(query)));
 const roster=local&&role!=='admin'?classes:null;
 const grade=roster?filters.grade||'':'';
 const roomFilter=roster&&!grade?filters.room||'':'';
 const gradeCounts=new Map<string,number>(),roomCounts=new Map<string,number>();
 let unassigned=0;
 if(roster){
  for(const u of matches){
   if(u.role!=='user')continue;
   const room=roster[u.id];
   if(!room){unassigned++;continue}
   const year=room.split('/')[0];
   gradeCounts.set(year,(gradeCounts.get(year)??0)+1);
   roomCounts.set(room,(roomCounts.get(room)??0)+1);
  }
 }
 const scoped=!grade&&!roomFilter?matches:matches.filter(u=>{
  if(u.role!=='user')return false;
  const room=roster?.[u.id];
  return grade?room?.startsWith(grade+'/'):roomFilter==='none'?!room:room===roomFilter;
 });
 const courses=data.courses??[];
 const grants=(u:AdminUser)=>courses.filter(c=>u.grants.includes(c.id));
 const rows=section!=='access'||!grant?scoped:scoped.filter(u=>grant==='none'?!grants(u).length:u.grants.includes(Number(grant)));
 const selected=rows.find(u=>u.id===profile&&u.role==='user');
 useEffect(()=>{
  if(profile!==undefined)document.getElementById('student-profile')?.scrollIntoView({block:'nearest'});
 },[profile]);
 const options=(counts:Map<string,number>,selected:string,label:string)=>{
  if(selected&&!counts.has(selected))counts.set(selected,0);
  return [...counts.keys()].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true})).map(key=>
   <option key={key} value={key}>{label} {key} ({number(counts.get(key)!)})</option>);
 };
 rows.sort((a,b)=>{
  const byRole=Number(b.role==='admin')-Number(a.role==='admin');
  if(byRole||!sort)return byRole;
  return (a[sort]-b[sort])*(ascending?1:-1)||a.id-b.id;
 });
 const pages=Math.max(1,Math.ceil(rows.length/limit));
 const page=Math.min(filters.page,pages-1);
 const start=page*limit;
 const sortButton=([key,label]:typeof metrics[number])=><button title={'Sắp xếp theo '+label}
   onClick={()=>update({sort:key,ascending:key===sort&&!ascending})}>{label} <span aria-hidden="true">{key!==sort?'↕':ascending?'↑':'↓'}</span></button>;
 return <>
  <nav className="course-manager-tabs student-manager-tabs" aria-label="Quản lý học sinh">
   {sections.map(([key,symbol,label])=><button key={key} type="button" aria-current={section===key?'page':undefined}
    onClick={()=>{select(key);inspect(undefined);edit(null)}}>
    {softIcon(symbol)}{label}{key==='pins'&&!!pins?.count&&<b>{pins.count}</b>}
   </button>)}
  </nav>
  <section className="user-directory" aria-label="Quản lý người dùng">
  {list&&<div className="online-summary">
   {stats.map(([label,count,symbol,r,s])=>{
    const active=role===r&&status===s;
    return <button key={label} aria-pressed={active} onClick={()=>setFilters(active?defaults:{...defaults,role:r,status:s})}>
     <span className="live-icon">{softIcon(symbol)}</span><span>{label}<strong>{count}</strong></span>
    </button>;
   })}
  </div>}
  {section==='pins'?<PinList/>:<div className="tile directory-panel">
   {!member&&problem&&<p role="alert">{problem}</p>}
   {member&&<Popup title={classes?.[member.id]?'Đổi lớp':'Thêm lớp'} close={()=>{if(!saving)edit(null)}}>
    <p>{fullName(member)} · {member.username}</p>
    <form onSubmit={async e=>{
     e.preventDefault();e.stopPropagation();
     if(saving)return;
     const room=String(new FormData(e.currentTarget).get('room')??'').trim();
     lock(true);warn('');
     try{
      await api('/admin/account-lookup','POST',{action:'assign',owner:member.id,username:member.username,previous:classes?.[member.id]??'',room});
      store(prev=>({...prev,[member.id]:room}));edit(null);
     }catch(err){warn(err instanceof Error?err.message:'Không lưu được lớp.')}
     finally{lock(false)}
    }}>
     <label>Lớp <input name="room" autoFocus defaultValue={classes?.[member.id]} placeholder="3/1" pattern="[1-9]/[1-9]" maxLength={3}/></label>
     <p>Lớp sẽ tự cập nhật trong Cộng đồng. Để trống rồi lưu để gỡ học sinh khỏi lớp và ngừng tra cứu theo lớp trên máy này.</p>
     {problem&&<p role="alert">{problem}</p>}
     <button disabled={saving} className="recovery-primary">Lưu lớp</button>
    </form>
   </Popup>}
   <div className="live-head">
    <h2>{softIcon('group')}{list?'Danh sách người dùng':section==='classes'?'Quản lý lớp':'Quyền học tập'} <small>({rows.length})</small></h2>
    {button('Thêm người dùng','add-item',{kind:'primary',symbol:'plus'})}
   </div>
   <div className="directory-filters" data-school={roster?(grade?'grade':'both'):undefined}>
    <label>{icon('search')}<input aria-label="Tìm kiếm người dùng" type="search" placeholder="Tìm họ tên hoặc tài khoản…" value={filters.search} onChange={e=>update({search:e.target.value})}/></label>
    {roster&&<>
     <select aria-label="Khối" value={grade} onChange={e=>update({grade:e.target.value,room:''})}>
      <option value="">Tất cả khối</option>
      {options(gradeCounts,grade,'Khối')}
     </select>
     {!grade&&<select aria-label="Lớp" value={roomFilter} onChange={e=>update({room:e.target.value})}>
      <option value="">Tất cả lớp</option>
      {options(roomCounts,roomFilter==='none'?'':roomFilter,'Lớp')}
      <option value="none">Chưa có lớp ({number(unassigned)})</option>
     </select>}
    </>}
    {list?<select aria-label="Vai trò" value={role} onChange={e=>update(e.target.value==='admin'?{role:'admin',grade:'',room:''}:{role:e.target.value})}>
     <option value="">Tất cả vai trò</option><option value="admin">Quản trị viên</option><option value="user">Học sinh</option>
    </select>:section==='access'?<select aria-label="Quyền theo môn" value={grant} onChange={e=>{filterGrant(e.target.value);update({})}}>
     <option value="">Tất cả môn học</option><option value="none">Chưa cấp môn</option>
     {courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
    </select>:<span>{roomCounts.size} lớp</span>}
    <select aria-label="Trạng thái" value={status} onChange={e=>update({status:e.target.value})}>
     <option value="">Tất cả trạng thái</option><option value="open">Mở</option><option value="locked">Khóa</option>
    </select>
    <button className="icon-button" title="Đặt lại bộ lọc và sắp xếp" aria-label="Đặt lại bộ lọc và sắp xếp" onClick={reset}>{icon('resetFilter')}</button>
   </div>
   {section==='classes'&&(roster?<div className="student-rooms">
    <button aria-pressed={!roomFilter&&!grade} onClick={()=>update({room:'',grade:''})}>Tất cả lớp</button>
    {[...roomCounts].sort(([a],[b])=>a.localeCompare(b,'vi',{numeric:true})).filter(([r])=>!grade||r.startsWith(grade+'/')).map(([r,n])=>
     <button key={r} aria-pressed={roomFilter===r} onClick={()=>update({room:r,grade:''})}>Lớp {r} <b>{n}</b></button>)}
    <button aria-pressed={roomFilter==='none'} onClick={()=>update({room:'none',grade:''})}>Chưa xếp lớp <b>{unassigned}</b></button>
   </div>:<p role="status">{local?'Đang tải danh sách lớp…':'Quản lý lớp cần bật tra cứu tài khoản trên máy giáo viên.'}</p>)}
   {selected&&<div id="student-profile" className="student-detail-row student-profile">
    <div><strong>{fullName(selected)} · {classes?.[selected.id]?'Lớp '+classes[selected.id]:'Học sinh'}</strong>
     <small>{selected.username} · {selected.points} điểm · {selected.coins} xu · Chuỗi {selected.streak} ngày</small>
     <small>{grants(selected).map(c=>c.name).join(' · ')||'Chưa cấp môn học'}</small>
    </div>
    {classes&&<button className="button" onClick={()=>edit(selected)}>Xếp lớp</button>}
    {state.user?.localGrades&&!!selected.active&&grants(selected).filter(c=>/IC3.*Spark.*Level\s*[123]\b/i.test(c.name)).map(c=>
     <button className="button" key={c.id} data-action="admin-tab" data-tab="grades" data-student={selected.id} data-course={c.id}>
      Bảng điểm Testing · {c.name}
     </button>)}
    <button className="button" data-action="edit-item" data-id={selected.id} data-target="grants">Quyền học tập</button>
    <button className="button" onClick={()=>openRewards(selected.id)}>Vật phẩm &amp; thành tích</button>
    <button className="icon-button" aria-label="Đóng hồ sơ" onClick={()=>inspect(undefined)}>×</button>
   </div>}
   <div id="table-data">
    {!list?rows.slice(start,start+limit).map(u=><div key={u.id} className="student-detail-row">
     <button className="live-person" onClick={()=>inspect(profile===u.id?undefined:u.id)} aria-expanded={profile===u.id}>
      <MemberAvatar owner={u.id} src={avatar(u)}/><span><strong>{fullName(u)||u.username}</strong><small>{u.username}</small></span>
     </button>
     <span>{classes?.[u.id]?'Lớp '+classes[u.id]:classes?'Chưa xếp lớp':'—'}</span>
     {section==='classes'?<>
      <span>{u.active?'Đang mở':'Đã khóa'}</span>
      <button className="button" disabled={!classes} onClick={()=>{warn('');edit(u)}}>{classes?.[u.id]?'Đổi lớp':'Xếp lớp'}</button>
     </>:<>
      <span className="student-courses">{grants(u).map(c=><span key={c.id}>{c.name}{!c.active?' · Khóa':''}</span>)}{!grants(u).length&&'Chưa cấp môn'}</span>
      <button className="button" data-action="edit-item" data-id={u.id} data-target="grants">Sửa quyền</button>
     </>}
    </div>):<table className="directory-table">
     <thead><tr>
      <th scope="col">Người dùng</th><th scope="col">Vai trò</th><th scope="col">Trạng thái</th>
      {metrics.map(metric=><th scope="col" key={metric[0]} aria-sort={metric[0]===sort?(ascending?'ascending':'descending'):'none'}>
       {sortButton(metric)}
      </th>)}
      <th scope="col">Thao tác</th>
     </tr></thead>
     <tbody>{rows.slice(start,start+limit).map(u=>{
      const room=classes?.[u.id];
      const own=u.id===state.user?.id;
      const hint=own?'Tài khoản đang đăng nhập':u.active?'Khóa tài khoản':'Mở khóa tài khoản';
      return <tr key={u.id}>
       <td><button className="live-person" type="button" data-action="edit-item" data-id={u.id}
        title="Chỉnh sửa người dùng" aria-haspopup="dialog" aria-label={'Chỉnh sửa '+(fullName(u)||u.username)+' ('+u.username+')'}>
        <MemberAvatar owner={u.id} src={avatar(u)}/><span><strong>{fullName(u)||u.username}</strong><small>{u.username}</small></span>
       </button></td>
       <td>{u.role==='admin'||!local||!classes
        ? <span className="directory-role" data-role={u.role}>{icon(u.role==='admin'?'shield':'studentCap')}{roleName(u)}</span>
        : <button type="button" className="directory-role directory-class" data-empty={!room}
           aria-haspopup="dialog" title={room?'Đổi hoặc bỏ lớp':'Thêm lớp'}
           aria-label={(room?'Lớp '+room+' · Đổi hoặc bỏ lớp':'Thêm lớp')+' cho '+(fullName(u)||u.username)}
           onClick={()=>{warn('');edit(u)}}>
           {icon(room?'studentCap':'plus')}{room?'Lớp '+room:'Thêm lớp'}
          </button>}
       </td>
       <td><button className={'pill status-toggle '+(u.active?'green':'amber')} disabled={own} data-action="toggle-status" data-id={u.id} title={hint} aria-label={hint+' '+u.username}>
        {icon(u.active?'unlocked':'locked')}{u.active?'Mở':'Khóa'}
       </button></td>
       <td><div className="account-sort">{sortButton(metrics[0])}</div><span className="directory-value"><span aria-hidden="true">★</span>{number(u.points)}</span></td>
       <td><div className="account-sort">{sortButton(metrics[1])}</div><span className="directory-value"><img src={thumbnail('/assets/hv-coins.png')} alt="" width="20" height="20"/>{number(u.coins)}</span></td>
       <td><div className="account-sort">{sortButton(metrics[2])}</div><span className="admin-streak" data-active={u.streak>0} title="Chuỗi ngày học liên tiếp">
        <img src="/assets/streak-flame.png" alt="" width="22" height="24"/>{number(u.streak)} ngày
       </span></td>
       <td><div className="live-actions">
        {u.role==='user'&&<button className="icon-button" title="Hồ sơ học sinh" aria-label={'Hồ sơ '+u.username} aria-expanded={profile===u.id}
          onClick={()=>inspect(profile===u.id?undefined:u.id)}>{icon('user')}</button>}
        <button className="icon-button" title="Vật phẩm & thành tích" aria-label={'Vật phẩm & thành tích '+u.username} data-rewards={u.id} onClick={()=>openRewards(u.id)}>{icon('bag')}</button>
        {actionIcon('Xóa','trash','delete-item',{'data-id':u.id,disabled:own})}
       </div></td>
      </tr>;
     })}</tbody>
    </table>}
    {!rows.length&&<p className="online-empty">Không tìm thấy người dùng phù hợp.</p>}
    <div className="online-pager">
     <small>Hiển thị {rows.length?start+1:0}–{Math.min(start+limit,rows.length)} trong {rows.length} người dùng</small>
     <select aria-label="Số mục mỗi trang" value={limit} onChange={e=>{setLimit(Number(e.target.value));update({page:0});}}>
      {[10,20,50].map(n=><option key={n} value={n}>{n} / trang</option>)}
     </select>
     <button className="icon-button" disabled={!page} aria-label="Trang trước" onClick={()=>update({page:page-1})}>{icon('left')}</button>
     <b>{page+1}{pages>1&&' / '+pages}</b>
     <button className="icon-button" disabled={page+1>=pages} aria-label="Trang sau" onClick={()=>update({page:page+1})}>{icon('right')}</button>
    </div>
   </div>
  </div>}
 </section></>;
}
