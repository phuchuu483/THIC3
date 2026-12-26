import {useEffect,useRef,useState,type ReactNode} from 'react';
import {icon} from './shared';
import type {Course} from './types';

type ShelfProps={
  courses:Course[]; selected:number; user:number;
  group:(courses:Course[],card:(course:Course,progress:number|undefined,art:ReactNode)=>ReactNode)=>ReactNode;
};
function preferences(key:string){
  try{
    const {pins,recent}=JSON.parse(localStorage.getItem(key)||'{}');
    return {pins:Array.isArray(pins)?pins.filter(Number.isInteger) as number[]:[],recent:Number(recent)};
  }catch{return {pins:[] as number[],recent:0}}
}
const majorName=(c:Course)=>(c.majorName||'Khác').replace(/^logictics$/i,'Logistics');

export function CourseShelf({courses,selected,user,group}:ShelfProps){
  const storage='lumi:shelf:'+user;
  const [{pins,recent},update]=useState(()=>preferences(storage));
  const [major,filter]=useState<number>();
  const [page,go]=useState(0);
  const [expanded,expand]=useState(false);
  const [query,search]=useState('');
  const box=useRef<HTMLElement>(null);
  const [size,resize]=useState(4);
  useEffect(()=>{
    try{localStorage.setItem(storage,JSON.stringify({pins,recent:selected}))}catch{/* Private browsing */}
  },[storage,pins,selected]);
  useEffect(()=>{
    const observer=new ResizeObserver(([entry])=>{
      const width=entry.contentRect.width;
      resize(width<350?1:width<720?2:width<970?3:4);
    });
    observer.observe(box.current!);
    return ()=>observer.disconnect();
  },[]);
  const groups=new Map<number,Course[]>();
  for(const c of courses){
    if(!groups.has(c.major))groups.set(c.major,[]);
    groups.get(c.major)!.push(c);
  }
  const majors=[...groups.values()].sort((a,b)=>Number(b.some(c=>c.id===selected))-Number(a.some(c=>c.id===selected)));
  const list=majors.flatMap(items=>items.slice().sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true})));
  const priority=(c:Course)=>selected===c.id?0:pins.includes(c.id)?1:recent===c.id?2:3;
  const shown=list.filter(c=>(major===undefined||major===c.major)&&(!expanded||c.name.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'))))
    .sort((a,b)=>priority(a)-priority(b));
  const pages=Math.ceil(shown.length/size);
  const index=Math.max(0,Math.min(page,pages-1));
  const cards=expanded?shown:shown.slice(index*size,index*size+size);
  function selectMajor(id?:number){filter(id);go(0);search('')}
  function toggle(){expand(!expanded);selectMajor()}
  return <section className="course-shelf" aria-label="Môn học của em" ref={box}>
    <div className="shelf-bar">
      <h1>Môn học của em</h1>
      <div className="shelf-filters">
        <button aria-pressed={major===undefined} onClick={()=>selectMajor()}>Tất cả</button>
        {majors.map(([c])=><button key={c.major} aria-pressed={major===c.major} onClick={()=>selectMajor(c.major)}>{majorName(c)}</button>)}
      </div>
      {!expanded&&pages>1&&<div className="shelf-pages">
        <button disabled={!index} aria-label="Trang môn trước" onClick={()=>go(index-1)}>{icon('left')}</button>
        <span aria-live="polite">{index+1}/{pages}</span>
        <button disabled={index+1>=pages} aria-label="Trang môn sau" onClick={()=>go(index+1)}>{icon('right')}</button>
      </div>}
      <button className="shelf-all" aria-controls="course-cards" aria-expanded={expanded} onClick={toggle}>{expanded?'Thu gọn':'Xem tất cả'} {icon(expanded?'cross':'right')}</button>
    </div>
    {expanded&&<input type="search" aria-label="Tìm môn học" placeholder="Tìm môn học" value={query} onChange={e=>search(e.target.value)}/>}
    <div id="course-cards" style={{gridTemplateColumns:'repeat('+size+',minmax(0,1fr))'}}>
      {majors.map(items=>cards.some(c=>c.major===items[0].major)&&group(items,(c,percent,art)=>{
        const order=cards.indexOf(c);
        if(order<0)return null;
        const current=selected===c.id,pinned=pins.includes(c.id);
        const level=c.name.match(/IC3 Spark Level ([123])$/i)?.[1];
        const tone=level??(/logistics/i.test(majorName(c))?'4':String(1+list.indexOf(c)%4));
        const status=percent===100?'🏆 Hoàn thành':current?'Đang học':c.id===recent?'Gần đây':'';
        return <div key={c.id} className="shelf-tile" style={{order}} data-tone={tone} data-current={current}>
          <button className="shelf-select" data-action="course" data-mode="overview" data-id={c.id} aria-current={current||undefined}>
            {art}
            <span className="shelf-name"><small>{majorName(c)}</small><strong>{c.name}</strong>{status&&<em>{status}</em>}</span>
            <span className="shelf-progress">
              {percent==null?<span aria-label="Chưa có dữ liệu tiến độ"/>:<progress aria-label={'Tiến độ '+c.name} max={100} value={percent}/>}
              <b>{percent==null?'—':percent+'%'}</b>
            </span>
          </button>
          <button className="shelf-pin" aria-pressed={pinned} title={pinned?'Bỏ ghim':'Ghim môn học'} aria-label={(pinned?'Bỏ ghim ':'Ghim ')+c.name}
            onClick={()=>update({recent,pins:pinned?pins.filter(id=>id!==c.id):[...pins,c.id]})}>{pinned?'★':'☆'}</button>
        </div>;
      }))}
    </div>
    {!cards.length&&<p role="status">Không tìm thấy môn học phù hợp.</p>}
  </section>;
}
