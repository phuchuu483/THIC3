import {useSupport,refreshSupport} from './support-chat';
import {thumbnail} from './thumbnails';
import {softIcon} from './admin-icons';
import {useExamAlerts,ExamAlerts} from './admin-alerts';
import type {Api} from './studio-model';
import { useEffect, useRef, useState } from 'react';
import { Clock } from './controls';
import { fmtDate, icon, state } from './shared';
export type SentNotice = {id:number; body:string; sent:number; audience:string|null; delivered:number};

const destinations=[
 ['stations','Phòng máy','Lumi Agent Trình chiếu Thiết bị'],['play','Quản lý Lumi Play'],
 ['home','Trang chủ'],['majors','Ngành học','Tên ngành'],['courses','Quản lý môn học','Danh sách môn học'],
 ['questions','Ngân hàng câu hỏi'],['users','Quản lý học sinh','Quản lý người dùng'],['online','Tình trạng hoạt động'],
 ['submissions','Quản lý bài làm'],['packs','Giao diện môn học','Gói chủ đề'],['shop-manager','Quản lý phần thưởng'],
 ['giftcodes','Gift code'],['profile','Thông tin admin']
];
const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim();
function AdminSearch({onFocus}:{onFocus:()=>void}){
 const [query,setQuery]=useState('');
 const options=state.user?.localGrades?[...destinations,['grades','Bảng điểm Testing']]:destinations;
 const matches=options.filter(([,label,alias])=>normalize(label+" "+(alias||"")).includes(normalize(query)));
 return <div className="lumi-find" onFocus={onFocus} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setQuery('')}}
   onKeyDown={e=>{
     if(e.key==='Escape')setQuery('');
     if(e.key==='Enter'&&e.target instanceof HTMLInputElement&&!e.nativeEvent.isComposing){
       e.preventDefault();
       e.currentTarget.querySelector('button')?.click();
     }
   }}>
   {icon('search')}<input type="search" aria-label="Tìm chức năng" placeholder="Tìm chức năng..." value={query} onChange={e=>setQuery(e.target.value)}/>
   {query.trim()&&<div className="lumi-results">
    {matches.map(([tab,label])=><button key={tab} data-action="admin-tab" data-tab={tab} onClick={()=>setQuery('')}>{label}</button>)}
    {!matches.length&&<p>Không tìm thấy chức năng</p>}
   </div>}
 </div>;
}

type Panel = 'notifications' | 'account';
export function BellIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 16c1.4-1.5 1.8-3.4 1.8-6a5.2 5.2 0 0 1 10.4 0c0 2.6.4 4.5 1.8 6l.6.9H4.4zM10 20a2.3 2.3 0 0 0 4 0M12 3V2"/></svg>;
}
type Props = {
  api:Api;
  name: string;
  openGrades:()=>void;
  fetchHistory: () => Promise<SentNotice[]>;
};

export function AdminHeaderTools({ api,name, fetchHistory,openGrades }: Props) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const alerts=useExamAlerts(api,panel==='notifications');
  useEffect(()=>{
    const show=(event:MessageEvent)=>{if(event.data?.kind==='open-exams')setPanel('notifications');};
    navigator.serviceWorker?.addEventListener('message',show);
    const url=new URL(location.href);
    if(url.searchParams.get('exams')==='1'){
      url.searchParams.delete('exams');
      window.history.replaceState(window.history.state,'',url);
      setPanel('notifications');
    }
    return ()=>navigator.serviceWorker?.removeEventListener('message',show);
  },[]);
  const support=useSupport();
  useEffect(()=>{if(panel==='notifications')void refreshSupport()},[panel]);
  const unread=(alerts.feed?.unread??0)+support.count;
  const [history, setHistory] = useState<SentNotice[] | null>(null);
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const account = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (panel !== 'notifications') return;
    let live = true, busy = false;
    async function refresh() {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const rows = await fetchHistory();
        if (live) {
          setHistory(rows);
          setFailed(false);
        }
      } catch {
        if (live) setFailed(true);
      } finally {
        busy = false;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [fetchHistory, panel]);

  useEffect(() => {
    if (!panel) return;
    function outside(event: Event) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setPanel(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        (panel === 'account' ? account : bell).current?.focus();
        setPanel(null);
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [panel]);

  return <div className="admin-header-tools" ref={root}>
    <AdminSearch onFocus={()=>setPanel(null)}/>
    <button className="admin-bell" ref={bell} aria-label="Thông báo"
      aria-expanded={panel === 'notifications'} aria-controls="admin-notifications"
      onClick={() => setPanel(panel === 'notifications' ? null : 'notifications')}>
      {softIcon('bell')}{unread>0&&<span className="bell-count">{unread>99?'99+':unread}</span>}
    </button>
    {alerts.toast&&!panel&&<div role="status" className="admin-result-toast">{alerts.toast}</div>}
    <div className="clock"><Clock icon={icon('clock')} /></div>
    <button className="admin-avatar" ref={account} aria-label={'Tài khoản admin · '+name} aria-expanded={panel === 'account'}
      aria-controls="admin-account-panel" onClick={() => setPanel(panel === 'account' ? null : 'account')}>
      <img src={thumbnail('/assets/admin-profile-avatar.png')} alt=""/><b>Admin</b>{icon('chevron')}
    </button>
    {<section hidden={panel!=='account'} inert={panel!=='account'} className="admin-flyout" id="admin-account-panel" aria-label="Tài khoản">
      <strong>{name}</strong>
      <button data-action="admin-tab" data-tab="profile" onClick={()=>setPanel(null)}>{icon('gear')}Thông tin admin</button>
      {state.user?.localGrades&&<button onClick={()=>{setPanel(null);openGrades()}}>{icon('clipboard')}Bảng điểm</button>}
      <button data-action="logout" onClick={()=>setPanel(null)}>{icon('logout')}Đăng xuất</button>
    </section>}
    {<section hidden={panel!=='notifications'} inert={panel!=='notifications'} className="admin-flyout" id="admin-notifications" aria-label="Thông báo">
      {support.rooms.filter(r=>r.unread).map(r=><button className="guest-urgent" key={r.id} onClick={()=>{
        setPanel(null);window.dispatchEvent(new CustomEvent('open-support',{detail:r.id}));
      }}>Khẩn cấp · {r.name} · {r.className} · {r.unread} tin nhắn</button>)}
      <button className="notice-compose" data-action="compose-group-notice" onClick={()=>setPanel(null)}>{icon('send')}Gửi thông báo</button>
      <ExamAlerts api={api} alerts={alerts}/>
      <strong>Thông báo đã gửi</strong>
      {failed ? <p>Tạm thời chưa tải được thông báo.</p> : history === null ? <p>Đang tải…</p> : !history.length ? <p>Chưa có thông báo đã gửi.</p> :
        history.map(row => <article className="sent-notice" key={row.id}>
          <time dateTime={new Date(row.sent).toISOString()}>{fmtDate(row.sent)}</time><p>{row.body}</p>
          {row.audience && <span className="notice-audience">{row.audience}</span>}
          <div className="sent-notice-actions">
            <span className="notice-recipient-count">{icon('group')}{row.delivered} người nhận</span>
            {(['edit','delete'] as const).map(action =>
              <button key={action} type="button"
                data-action={action+'-notice'} data-id={row.id} data-body={row.body} data-sent={row.sent}
                data-count={row.delivered} onClick={()=>setPanel(null)}>
                {icon(action==='delete'?'trash':'edit')}{action==='delete'?'Xóa':'Sửa'}
              </button>)}
          </div>
        </article>)}
    </section>}
  </div>;
}
