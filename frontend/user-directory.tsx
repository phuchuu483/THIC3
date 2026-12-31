import {thumbnail} from './thumbnails';
import {MemberAvatar} from './frames';
import {softIcon} from './admin-icons';
import {usePageState} from './reload-position';
import {actionIcon,button,fullName,icon,state} from './shared';
import type {AdminData,AdminUser} from './types';
import {useEffect,useState} from 'react';
import {useLookup} from './account-lookup';
import {Popup} from './password-recovery';
import type {Api} from './studio-model';

const metrics=[['points','Điểm'],['coins','Xu'],['streak','Streak']] as const;
type Metric=typeof metrics[number][0];
const defaults={search:'',role:'',status:'',sort:'' as Metric|'',ascending:false,page:0};
const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').trim();
const number=(n:number)=>n.toLocaleString('vi-VN');
const roleName=(u:AdminUser)=>u.role==='admin'?'Quản trị viên':'Học sinh';
const avatar=(u:AdminUser)=>u.avatar||(u.role==='admin'?'/assets/admin-profile-avatar.png':'/assets/hv-avatar.png');

export function UserDirectory({data,openRewards,api}:{data:AdminData;openRewards:(id:number)=>void;api:Api}){
 const local=useLookup(api);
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
 const [filters,setFilters]=usePageState('users.filters',defaults);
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
 const rows=users.filter(u=>(!role||role===u.role)&&(!status||status===(u.active?'open':'locked'))&&
  (!query||normalize([fullName(u),u.username,roleName(u),u.role,local&&u.role==='user'&&classes?.[u.id]?'Lớp '+classes[u.id]:''].join(' ')).includes(query)));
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
 return <section className="user-directory" aria-label="Quản lý người dùng">
  <div className="online-summary">
   {stats.map(([label,count,symbol,r,s])=>{
    const active=role===r&&status===s;
    return <button key={label} aria-pressed={active} onClick={()=>setFilters(active?defaults:{...defaults,role:r,status:s})}>
     <span className="live-icon">{softIcon(symbol)}</span><span>{label}<strong>{count}</strong></span>
    </button>;
   })}
  </div>
  <div className="tile directory-panel">
   {!member&&problem&&<p role="alert">{problem}</p>}
<<<<<<< HEAD
   {member&&<Popup title="Lớp học sinh" close={()=>{if(!saving)edit(null)}}>
=======
   {member&&<Popup title={classes?.[member.id]?'Đổi lớp':'Thêm lớp'} close={()=>{if(!saving)edit(null)}}>
>>>>>>> 6df1d7089bdbab6d5a5abf4494315f4ef003f0fe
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
<<<<<<< HEAD
     <label>Lớp <input name="room" autoFocus defaultValue={classes[member.id]} placeholder="3/1" pattern="[1-9]/[1-9]" maxLength={3}/></label>
     <p>Lớp sẽ tự cập nhật trong Cộng đồng. Để trống rồi lưu để gỡ học sinh khỏi lớp và ngừng tra cứu theo lớp trên máy này.</p>
=======
     <label>Lớp <input name="room" autoFocus defaultValue={classes?.[member.id]} placeholder="3/1" pattern="[1-9]/[1-9]" maxLength={3}/></label>
     <p>Lớp dùng để tra cứu tài khoản trên máy này. Để trống rồi lưu để bỏ lớp.</p>
>>>>>>> 6df1d7089bdbab6d5a5abf4494315f4ef003f0fe
     {problem&&<p role="alert">{problem}</p>}
     <button disabled={saving} className="recovery-primary">Lưu lớp</button>
    </form>
   </Popup>}
   <div className="live-head">
    <h2>{softIcon('group')}Danh sách người dùng</h2>
    {button('Thêm người dùng','add-item',{kind:'primary',symbol:'plus'})}
   </div>
   <div className="directory-filters">
    <label>{icon('search')}<input aria-label="Tìm kiếm người dùng" type="search" placeholder="Tìm họ tên hoặc tài khoản…" value={filters.search} onChange={e=>update({search:e.target.value})}/></label>
    <select aria-label="Vai trò" value={role} onChange={e=>update({role:e.target.value})}>
     <option value="">Tất cả vai trò</option><option value="admin">Quản trị viên</option><option value="user">Học sinh</option>
    </select>
    <select aria-label="Trạng thái" value={status} onChange={e=>update({status:e.target.value})}>
     <option value="">Tất cả trạng thái</option><option value="open">Mở</option><option value="locked">Khóa</option>
    </select>
    <button className="icon-button" title="Đặt lại bộ lọc và sắp xếp" aria-label="Đặt lại bộ lọc và sắp xếp" onClick={()=>setFilters(defaults)}>{icon('resetFilter')}</button>
   </div>
   <div id="table-data">
    <table className="directory-table">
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
        <button className="icon-button" title="Vật phẩm & thành tích" aria-label={'Vật phẩm & thành tích '+u.username} data-rewards={u.id} onClick={()=>openRewards(u.id)}>{icon('bag')}</button>
        {actionIcon('Xóa','trash','delete-item',{'data-id':u.id,disabled:own})}
       </div></td>
      </tr>;
     })}</tbody>
    </table>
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
  </div>
 </section>;
}
