import {ChristmasPreview} from './christmas';
import {MediaPicker} from './media-picker';
import {kit} from './festival';
import {softIcon} from './admin-icons';
import {useState,useRef,useEffect} from 'react';
import {icon} from './shared';
import {uploadImage,type Api,type Asset} from './studio-model';
import {freight,ThemeHero,ThemeModules,Mascot,Scene} from './theme-art';
import type {Major,AdminCourse,ThemeChoice} from './types';

const path='/admin/ui/themes';
const groups=['4 mùa','Sự kiện','Chủ đề đặc biệt','Động vật','Nhân vật đặc biệt'];
const kinds=['season','event','special','animal','character'];
const scenes=['Mùa xuân','Mùa hè','Mùa thu','Mùa đông','Tết Nguyên đán','Trung thu','Giáng sinh','Halloween','Vũ trụ','Đại dương','Cổ tích','Khủng long'];
const faces=['Mèo','Cún','Thỏ','Gấu trúc','Capybara','Robot','Phù thủy','Phi hành gia','Siêu nhân','Songoku','Naruto','Inuyasha','Sesshomaru','Sasuke'];
type Art={name:string;value:string|number;group:number};
const library:Art[]=[
  ...scenes.map((name,value)=>({name,value,group:Math.floor(value/4)})),
  ...faces.map((name,value)=>({name,value,group:value<5?3:4}))
];
type Settings={original?:boolean;regular?:ThemeChoice;event?:ThemeChoice & {start:string;end:string}};
type Data={revision:number;day:string;art:{asset:number;name:string;kind:string}[];
  choices:{major:number|null;course:number|null;settings:Settings}[]};
type Props={initialCourse?:number;api:Api;flash:(message:string,error?:boolean)=>void;majors:Major[];courses:AdminCourse[]};
function label(name:string){return /^logictics$/i.test(name)?'Logistics':name}

export function ThemeStudio(props:Props){
  const [data,set]=useState<Data>(),[error,setError]=useState(''),[retry,reload]=useState(0);
  const initial=props.courses.find(c=>c.id===props.initialCourse && props.majors.some(m=>m.id===c.major));
  const [major,pick]=useState(initial?.major??props.majors.find(m=>/tin học/i.test(m.name))?.id??props.majors[0]?.id);
  const [course,select]=useState<number|null>(initial?.id??null);
  useEffect(()=>{
    let live=true;
    props.api<Data>(path).then(r=>{if(live)set(r)}).catch(e=>{if(live)setError(e.message)});
    return ()=>{live=false};
  },[props.api,retry]);
  if(error)return <section role="alert">{error} <button onClick={()=>{setError('');reload(retry+1)}}>Thử lại</button></section>;
  if(!data)return <p role="status">Đang tải gói chủ đề…</p>;
  if(!props.majors.length)return <button data-action="studio-add-major">Thêm ngành học</button>;
  return <ThemeEditor key={major+'-'+course} {...props} data={data} set={set} major={major} course={course}
    switchTo={(m,c)=>{pick(m);select(c)}}/>;
}

export function ThemeEditor({data,set,major,course,switchTo,api,flash,majors,courses}:Props & {
  data:Data;set:(d:Data)=>void;major:number;course:number|null;switchTo:(m:number,c:number|null)=>void
}){
  const subject=label(majors.find(m=>m.id===major)!.name);
  const members=courses.filter(c=>c.major===major);
  const resetDialog=useRef<HTMLDialogElement>(null);
  const [scope,setScope]=useState<'course'|'major'|'both'>(course===null?'major':'course');
  const [resetError,setResetError]=useState('');
  const ic3=majors.filter(m=>/tin học quốc tế|\bIC3\b|\bTHQT\b/i.test(m.name));
  const logistics=majors.filter(m=>freight(m.name));
  const paired=[...new Set([...ic3,...logistics])];
  const canPair=ic3.length>0&&logistics.length>0&&paired.some(m=>m.id===major);
  const targets=scope==='both'?paired:majors.filter(m=>m.id===major);
  const overrides=members.filter(m=>data.choices.some(c=>c.course===m.id &&
    (c.settings.original || c.settings.regular || (c.settings.event && c.settings.event.start<=data.day && data.day<=c.settings.event.end))));
  const title=members.find(c=>c.id===course)?.name??subject;
  const items=library.concat(data.art.map(a=>({group:kinds.indexOf(a.kind),name:a.name,value:'/api/ui-image/'+a.asset})));
  const base=data.choices.find(c=>c.major===major)?.settings;
  const own=course===null?base:data.choices.find(c=>c.course===course)?.settings;
  const settings=own??base;
  const port=freight(subject);
  const defaults={scene:0,mascot:0,color:port?'#26713e':'#304cd4',auto:false};
  const regular=settings?.original?defaults:settings?.regular??base?.regular??defaults;
  const event=settings?.event;
  const activeEvent=event && event.start<=data.day && data.day<=event.end;
  const inherits=course!==null&&!own?.regular&&!own?.original&&!activeEvent;
  const parentEvent=base?.event;
  const fallback=inherits&&parentEvent&&parentEvent.start<=data.day&&data.day<=parentEvent.end?parentEvent:regular;
  const current=activeEvent?event:fallback;
  const original=current===defaults;
  const category=(v:ThemeChoice['scene'])=>items.find(a=>a.group<3&&a.value===v)?.group??0;
  const [draft,edit]=useState<ThemeChoice>(current);
  const [group,tab]=useState(category(current.scene));
  const [all,applyAll]=useState(false),[busy,lock]=useState(false),[dirty,mark]=useState(false);
  const [dated,schedule]=useState(current===event),[start,from]=useState(event?.start??data.day),[end,to]=useState(event?.end??data.day);
  const [selected,selectAsset]=useState<Asset>();
  const [adding,add]=useState(0),[issue,report]=useState('');
  const modal=useRef<HTMLDialogElement>(null);
  const panel=useRef<HTMLElement>(null);
  const toggle=useRef<HTMLButtonElement>(null);
  const [width,size]=useState('100%');
  const [expanded,expand]=useState(false);
  const [fullscreen,setFullscreen]=useState(false);
  useEffect(()=>{
    if(!expanded)return;
    const sync=()=>setFullscreen(document.fullscreenElement===panel.current);
    const escape=(event:KeyboardEvent)=>{
      if(event.key==='Escape'&&!document.fullscreenElement){
        expand(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener('fullscreenchange',sync);
    document.addEventListener('keydown',escape);
    return ()=>{
      document.removeEventListener('fullscreenchange',sync);
      document.removeEventListener('keydown',escape);
    };
  },[expanded]);
  function changeSize(){
    if(document.fullscreenElement===panel.current)void document.exitFullscreen();
    setFullscreen(false);
    size('100%');
    expand(!expanded);
    requestAnimationFrame(()=>panel.current?.scrollIntoView({block:'nearest'}));
  }
  const season=Math.floor((Number(data.day.slice(5,7))+9)%12/3);
  const theme={...draft,scene:draft.auto?season:draft.scene};
  const leave=()=>!busy && (!dirty||confirm('Bỏ thay đổi chưa lưu?'));
  useEffect(()=>{
    if(!busy&&!dirty)return;
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=''}
    function nav(e:MouseEvent){
      if(e.target instanceof Element && e.target.closest('a[href],[data-action="admin-tab"],[data-action="logout"]')&&!leave()){
        e.stopImmediatePropagation();e.preventDefault();
      }
    }
    window.addEventListener('beforeunload',warn);
    document.addEventListener('click',nav,true);
    return ()=>{window.removeEventListener('beforeunload',warn);document.removeEventListener('click',nav,true)};
  },[dirty,busy]);
  function change(patch:Partial<ThemeChoice>){
    edit({scene:draft.scene,mascot:draft.mascot,color:draft.color,auto:draft.auto,...patch});
    mark(true);
  }
  function load(choice:ThemeChoice,scheduled:boolean){
    edit(choice);tab(category(choice.scene));schedule(scheduled);mark(false);applyAll(false);
    from(event?.start??data.day);to(event?.end??data.day);
  }
  async function restore(){
    if(busy)return;
    lock(true);setResetError('');
    try{
      const next=await api<Data>(path,'POST',{action:'restore',revision:data.revision,
        majors:targets.map(m=>m.id),course:scope==='course'?course:null});
      set(next);
      load(defaults,false);
      from(next.day);to(next.day);
      resetDialog.current?.close();
      flash('Đã khôi phục giao diện gốc cho '+(scope==='course'?title:targets.map(m=>label(m.name)).join(', '))+'.');
    }catch(e){setResetError((e as Error).message)}finally{lock(false)}
  }
  async function save(action='apply'){
    if(busy)return;
    if(action==='apply'&&dated&&(!start||!end||start>end||end<data.day))return flash('Chọn khoảng ngày hợp lệ, chưa kết thúc.',true);
    const scope=all
      ? (dated&&action==='apply'?'tất cả môn học (thay thế lịch riêng)':'tất cả môn học (ghi đè tùy chỉnh riêng)')
      : course===null?'ngành '+subject:title;
    if(!confirm((action==='reset'?'Gỡ chủ đề và lịch của ':action==='cancel'?'Hủy lịch của ':dated?'Lưu lịch cho ':'Áp dụng cho ')+scope+'?'))return;
    lock(true);
    try {
      const next=await api<Data>(path,'POST',{...draft,revision:data.revision,action,major,course,all,
        start:dated?start:'',end:dated?end:''});
      set(next);
      const target=next.choices.find(c=>course!==null&&c.course===course)??next.choices.find(c=>c.major===major);
      const nextEvent=target?.settings.event;
      load(action==='apply'?draft:target?.settings.regular??defaults,action==='apply'&&dated);
      from(nextEvent?.start??next.day);to(nextEvent?.end??next.day);
      flash(action==='apply'&&dated?'Đã lưu lịch chủ đề.':'Đã cập nhật gói chủ đề.');
    }catch(e){flash((e as Error).message,true)}finally{lock(false)}
  }
  function open(kind:number){add(kind);selectAsset(undefined);report('');modal.current?.showModal()}
  async function upload(){
    const name=modal.current!.querySelector<HTMLInputElement>('[name=name]')!.value.trim();
    const file=modal.current!.querySelector<HTMLInputElement>('[type=file]')!.files?.[0];
    if(!name||(!file&&!selected))return report('Nhập tên và chọn ảnh.');
    if(items.some(i=>i.group===adding&&i.name===name))return report('Tên đã có trong nhóm.');
    lock(true);
    try{
      const asset=selected??await uploadImage(file!,api);
      const next=await api<Data>(path,'POST',{revision:data.revision,action:'add',kind:kinds[adding],name,asset:asset.id});
      set(next);
      if(adding<3){tab(adding);change({scene:asset.url,auto:false})}else change({mascot:asset.url});
      modal.current?.close();
      modal.current!.querySelectorAll('input').forEach(el=>el.value='');
    }catch(e){report((e as Error).message)}finally{lock(false)}
  }
  const preview=<div key={expanded?'expanded':'compact'} className="tp-demo" data-kit={kit(theme.scene)} style={{maxWidth:expanded?width:undefined}}>
    <ThemeHero title={title} subject={subject} theme={theme}/>
    {kit(theme.scene)&&<div className="kit-sample" aria-label="Biểu tượng chủ đề">
      {['Xu','Tiến độ','Điểm','Thời gian'].map((label,i)=><span key={label}><i aria-hidden style={{backgroundPosition:['100% 33.333%','33.333% 0%','0% 66.667%','66.667% 66.667%'][i]}}/>{label}</span>)}
    </div>}
    <ThemeModules subject={subject} color={draft.color}/>
    {theme.scene===6&&!port&&/tin học|IC3|THQT/i.test(subject+' '+title)&&
      <ChristmasPreview portrait={<Mascot scene={6} mascot={theme.mascot}/>}/>}
  </div>;
  function grid(g:number){
    return <div className={'tp-grid tp-g'+g}>{items.filter(item=>item.group===g).map(({name,value})=>
      <button key={name} aria-pressed={(g<3?theme.scene:theme.mascot)===value}
        onClick={()=>change(g<3?{scene:value,auto:false}:{mascot:value})}>
        {g<3&&value===6&&!port&&/tin học|IC3|THQT/i.test(subject+' '+title)
          ?<span className="tp-thumb noel-thumb" aria-hidden="true"/>
          :g<3?<Scene className="tp-thumb" scene={value}/>:<Mascot scene={theme.scene} mascot={value}/>}
        <b>{g>=3&&value===0&&theme.scene===6?'Goku Blue':name}</b>
      </button>)}</div>;
  }
  return <fieldset className="tp" data-expanded={expanded} disabled={busy}>
    <section>
      <div className="tp-row">
        {groups.slice(0,3).map((name,i)=><button key={name} aria-pressed={group===i} onClick={()=>tab(i)}>
          {softIcon((['layers','calendar','medal'] as const)[i])}{name}</button>)}
        <button className="tp-end" onClick={()=>open(group)}>{icon('plus')}Tạo chủ đề</button>
      </div>
      {grid(group)}
      {category(theme.scene)!==group&&<small>Đang xem trước {items.find(i=>i.group<3&&i.value===theme.scene)?.name}. Chọn một mẫu ở trên để thay đổi.</small>}
    </section>
    <section ref={panel} className="tp-subject" aria-label="Xem trước theo môn">
      <div className="tp-row tp-tools">
        <h2>{softIcon('eye')}Xem trước theo môn</h2>
        {expanded&&<>
          {['Máy tính','Máy tính bảng','Điện thoại'].map((name,i)=>{
            const limit=['100%','768px','390px'][i];
            return <button key={name} aria-pressed={width===limit} onClick={()=>size(limit)}>{name}</button>;
          })}
          {document.fullscreenEnabled&&<button onClick={async()=>{
            try{
              if(fullscreen)await document.exitFullscreen();
              else await panel.current?.requestFullscreen();
            }catch{flash('Trình duyệt không cho phép toàn màn hình.',true)}
          }}>{fullscreen?'Thoát toàn màn hình':'Toàn màn hình'}</button>}
        </>}
        <button ref={toggle} className="tp-end" aria-expanded={expanded} onClick={changeSize}>
          {icon(expanded?'cross':'expand')}{expanded?'Thu nhỏ':'Phóng to'}
        </button>
      </div>
      {!expanded&&<>
      <div className="tp-row tp-majors">{majors.map(m=><button key={m.id} aria-pressed={m.id===major}
        onClick={()=>{if(m.id!==major&&leave())switchTo(m.id,null)}}>
        <img alt="" src={'/assets/picker-'+(freight(m.name)?'kho-van':/tin học/i.test(m.name)?'tin-hoc':'khac')+'.png'}/>{label(m.name)}</button>)}</div>
      {!!members.length&&<select aria-label="Phạm vi môn học" value={course??''} onChange={e=>{if(leave())switchTo(major,Number(e.target.value)||null)}}>
        <option value="">Cả ngành · {members.length} môn (giữ tùy chỉnh riêng)</option>
        {members.map(m=><option key={m.id} value={m.id}>{m.name}{data.choices.some(c=>c.course===m.id)?' · Riêng':''}</option>)}
      </select>}
      {course===null&&!all&&overrides.length>0&&<p className="tp-scope-note" role="status">
        {overrides.length} môn đang dùng chủ đề riêng. Để đổi màu cho từng môn, hãy chọn môn có dấu “Riêng” ở trên.
      </p>}
      </>}
      {!expanded&&<div className="tp-restore">
        <small role="status">{original?'Đang dùng giao diện gốc. Mẫu bên dưới chỉ để xem trước.':
          'Đang dùng '+(inherits?'chủ đề của ngành':'chủ đề')+' · '+(items.find(i=>i.group<3&&i.value===current.scene)?.name??'Tùy chỉnh')}</small>
        <button type="button" aria-haspopup="dialog" onClick={()=>{
          setScope(course===null?'major':'course');setResetError('');resetDialog.current?.showModal();
        }}>{icon('resetFilter')}Khôi phục giao diện gốc</button>
      </div>}
      {preview}
      <div className="tp-row">
        {['#304cd4','#7730b5','#26713e','#ae4722'].map(color=><button key={color} aria-label={color} className="tp-dot" style={{background:color}} onClick={()=>change({color})}>{draft.color===color&&icon('check')}</button>)}
        <input aria-label="Màu tùy chỉnh" type="color" value={draft.color} onChange={e=>change({color:e.target.value})}/>
        {(own||all)&&<button onClick={()=>save('reset')}>{course!==null&&!all?'Dùng chủ đề của ngành':'Gỡ chủ đề'}</button>}
      </div>
    </section>
    <section>
      <div className="tp-row"><h2>{softIcon('paw')}Chọn linh vật</h2>
        <button className="tp-end" onClick={()=>open(3)}>{icon('plus')}Thêm linh vật</button></div>
      <strong>{groups[3]}</strong>{grid(3)}
      <strong>{groups[4]}</strong>{grid(4)}
      <div className="tp-row">
        <label><input type="checkbox" checked={all} onChange={e=>applyAll(e.target.checked)}/> Áp dụng cho tất cả môn học</label>
        <button className="tp-end" onClick={()=>{load(current,current===event)}}>{icon('resetFilter')}Bỏ thay đổi</button>
        <button className="tp-ok" onClick={()=>save()}>{icon('check')}{dated?'Lưu lịch':'Lưu & áp dụng'}</button>
      </div>
    </section>
    <section>
      <div className="tp-row"><h2>{softIcon('calendar')}Lịch chủ đề</h2>
        <label><input type="checkbox" checked={draft.auto} onChange={e=>{schedule(false);tab(0);change({auto:e.target.checked,scene:season})}}/> Tự đổi theo mùa</label>
        <label><input type="checkbox" checked={dated} onChange={e=>{schedule(e.target.checked);change({auto:false,scene:theme.scene})}}/> Đặt khoảng ngày</label>
        {dated&&<><label>Từ <input type="date" value={start} onChange={e=>{from(e.target.value);mark(true)}}/></label>
        <label>Đến <input type="date" value={end} onChange={e=>{to(e.target.value);mark(true)}}/></label></>}
        {event&&<><button onClick={()=>{if(leave())load(event,true)}}>Xem lịch {event.start} → {event.end}</button>
          <button onClick={()=>{if(leave())load(regular,false)}}>Gói thường</button>
          {own?.event&&<button onClick={()=>save('cancel')}>Hủy lịch</button>}</>}
      </div>
      {event&&<small>{data.day>event.end?'Đã kết thúc':activeEvent?'Đang áp dụng':'Đã lên lịch'} · {items.find(i=>i.group<3&&i.value===event.scene)?.name} · {event.start} → {event.end}</small>}
      <small>Giờ Việt Nam · Xuân từ tháng 3, hè từ tháng 6, thu từ tháng 9, đông từ tháng 12. Lịch riêng được ưu tiên đến hết ngày cuối, sau đó trở về gói thường.</small>
    </section>
    <dialog ref={resetDialog} className="tp-restore-dialog" aria-labelledby="restore-heading"
      onCancel={e=>{if(busy)e.preventDefault()}}>
      <h2 id="restore-heading">Khôi phục giao diện gốc</h2>
      <label>Phạm vi khôi phục
        <select value={scope} onChange={e=>setScope(e.target.value as typeof scope)}>
          {course!==null&&<option value="course">Chỉ môn {title}</option>}
          <option value="major">Toàn ngành {subject}</option>
          {canPair&&<option value="both">Cả IC3 và Logistics</option>}
        </select>
      </label>
      <p>{scope==='course'
        ?'Gỡ chủ đề và lịch riêng của '+title+'. Môn này sẽ dùng giao diện gốc, kể cả khi ngành có chủ đề chung.'
        :'Gỡ chủ đề chung, chủ đề riêng và lịch chủ đề của tất cả môn thuộc '+targets.map(m=>label(m.name)).join(', ')+'.'}</p>
      <p>Giữ nguyên bài học, tiến độ, quyền truy cập và thư viện ảnh.</p>
      {dirty&&<small>Thay đổi chưa lưu trong trình chỉnh sửa sẽ bị bỏ.</small>}
      {resetError&&<p role="alert">{resetError}</p>}
      <div className="tp-row">
        <button type="button" onClick={()=>resetDialog.current?.close()}>Hủy</button>
        <button type="button" className="tp-ok" onClick={restore}>{busy?'Đang khôi phục…':'Xác nhận khôi phục'}</button>
      </div>
    </dialog>
    <dialog ref={modal} onCancel={e=>{if(busy)e.preventDefault()}}>
      <h2>{adding<3?'Tạo chủ đề':'Thêm linh vật'}</h2>
      <label>Nhóm<select value={adding} onChange={e=>add(+e.target.value)}>{groups.map((g,i)=>(i<3)===(adding<3)&&<option value={i} key={g}>{g}</option>)}</select></label>
      <label>Tên<input name="name" maxLength={40}/></label>
      <label>Ảnh {adding<3?'ngang 2:1':'vuông nền trong suốt'} · tối đa 5 MB<input type="file" onChange={()=>selectAsset(undefined)} accept="image/png,image/jpeg,image/webp,image/gif"/></label>
      <MediaPicker api={api} disabled={busy} pick={a=>{
        modal.current!.querySelector<HTMLInputElement>('[type=file]')!.value='';
        selectAsset(a);report('');
      }}/>
      {selected&&<small>Đã chọn · {selected.name}</small>}
      {issue&&<p role="alert">{issue}</p>}
      <div className="tp-row"><button onClick={()=>modal.current?.close()}>Hủy</button><button className="tp-ok" onClick={upload}>Thêm vào thư viện</button></div>
    </dialog>
  </fieldset>;
}
