import {useEffect,useState} from 'react';
import {Portrait,refreshFrames,type Frame} from './frames';
import {uploadImage,type Api} from './studio-model';
type Catalog={frames:Frame[];users:{id:number;username:string;first:string;last:string}[];awards:{frame:string;owner:number;expires:number}[]};
const empty:Frame={id:'',art:0,name:'',image:'',level:0,rank:0,start:'',end:''};
export function FrameManager({api}:{api:Api}){
 const [data,set]=useState<Catalog>(),[f,edit]=useState(empty),[message,report]=useState(''),[busy,wait]=useState(false);
 const [owner,pick]=useState(''),[days,duration]=useState(0);
 const path='/admin/frames';
 useEffect(()=>{api<Catalog>(path).then(d=>{set(d);edit(d.frames[0])}).catch(e=>report(e.message))},[]);
 async function apply(action:string){
  if(action!=='edit'&&!window.confirm((action==='grant'?'Tặng ':'Thu hồi ')+f.name+' · '+(owner==='all'?'Tất cả học sinh':data?.users.find(u=>u.id===+owner)?.username)+'?'))return;
  wait(true);report('');
  try{
   const result=await api<Catalog>(path,'POST',{...f,action,days,owner:owner==='all'?owner:+owner});
   set(result);edit(result.frames.find(r=>r.id===f.id)||result.frames[result.frames.length-1]);void refreshFrames();
   report(action==='grant'?'Đã tặng khung.':action==='edit'?'Đã lưu khung.':'Đã thu hồi khung.');
  }catch(e){report((e as Error).message)}finally{wait(false)}
 }
 const award=data?.awards.find(a=>a.frame===f.id&&a.owner===+owner);
 const change=(v:Partial<Frame>)=>edit({...f,...v});
 return <div className="tile lm-frames">
  <section><h2>Khung avatar</h2><div className="lp-options">
   <button disabled={busy} onClick={()=>{edit(empty);report('')}}>＋ Tạo khung</button>
   {data?.frames.map(r=><button key={r.id} disabled={busy} aria-pressed={r.id===f.id} onClick={()=>{edit(r);report('')}}>
    <Portrait frame={r}/><b>{r.name}</b><small>{r.level?'Cấp '+r.level:r.rank?'Top '+r.rank:r.start?'Sự kiện':r.id==='f16'||r.id==='f17'?'Thành tích':'Trao tặng'}</small>
   </button>)}
  </div></section>
  <fieldset disabled={busy}><h3>{f.id?'Chỉnh sửa khung':'Tạo khung'}</h3>
   <label>Tên khung<input value={f.name} maxLength={50} onChange={e=>change({name:e.target.value})}/></label>
   <label>Ảnh vuông, tâm trong suốt<input key={f.id} type="file" accept="image/png,image/webp" onChange={async e=>{
    const file=e.target.files?.[0];if(!file)return;
    wait(true);try{change({image:(await uploadImage(file,api)).url})}catch(e){report((e as Error).message)}finally{wait(false)}
   }}/></label>
   {f.image&&<Portrait frame={f}/>}
   <label>Điều kiện mở
    <select value={f.level?'level':f.rank?'rank':f.start||f.end?'event':'manual'} onChange={e=>{
     const rule=e.target.value,today=new Date(Date.now()+25200000).toISOString().slice(0,10);
     change({level:rule==='level'?1:0,rank:rule==='rank'?1:0,start:rule==='event'?today:'',end:rule==='event'?today:''});
    }}><option value="manual">{f.id==='f16'?'Chuỗi 100 ngày':f.id==='f17'?'Đạt 100% mọi bài kiểm tra':'Admin trao tặng'}</option>
     <option value="level">Cấp người chơi</option><option value="rank">Xếp hạng tuần</option><option value="event">Sự kiện</option></select>
   </label>
   {!!f.level&&<label>Cấp tối thiểu<input type="number" min="1" max="100" value={f.level} onChange={e=>change({level:+e.target.value||1})}/></label>}
   {!!f.rank&&<label>Thứ hạng tuần trước<input type="number" min="1" max="3" value={f.rank} onChange={e=>change({rank:+e.target.value||1})}/></label>}
   {(f.start||f.end)&&<><label>Từ ngày<input type="date" value={f.start} onChange={e=>change({start:e.target.value})}/></label>
    <label>Đến hết ngày<input type="date" value={f.end} onChange={e=>change({end:e.target.value})}/></label></>}
   <button className="button primary" onClick={()=>apply('edit')}>Lưu khung</button>
   {f.id&&<><h3>Trao thưởng</h3>
    <select aria-label="Người nhận" value={owner} onChange={e=>pick(e.target.value)}><option value="">Chọn người nhận</option>
     <option value="all">Tất cả học sinh</option>{data?.users.map(u=><option key={u.id} value={u.id}>{u.last} {u.first} · @{u.username}</option>)}</select>
    {award&&<small>{!award.expires?'Đã sở hữu vĩnh viễn':award.expires===-1?'Đã thu hồi':(award.expires>Date.now()?'Đến ':'Hết hạn ')+new Date(award.expires).toLocaleDateString('vi-VN')}</small>}
    <label>Số ngày sử dụng (0 là vĩnh viễn)<input type="number" value={days} min={0} max={3650} onChange={e=>duration(+e.target.value)}/></label>
    <div><button className="button primary" disabled={!owner} onClick={()=>apply('grant')}>Tặng khung</button> <button disabled={!owner} className="button" onClick={()=>apply('revoke')}>Thu hồi</button></div>
   </>}
   <strong role="status">{message}</strong>
  </fieldset>
 </div>
}
