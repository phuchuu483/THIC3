import type {ThemeChoice} from './types';

export function sceneStyle(scene:ThemeChoice['scene']) {
  if(typeof scene==='string') return {backgroundImage:'url('+scene+')',backgroundSize:'cover'};
  return {backgroundImage:'url(/assets/theme-scenes.webp)',backgroundSize:'301% 405%',
    backgroundPosition:(scene%3*50)+'% '+Math.floor(scene/3)*100/3+'%'};
}

export function Mascot({mascot,scene}:Pick<ThemeChoice,'mascot'|'scene'>) {
  if(typeof mascot==='string') return <img className="tp-face" alt="" src={mascot}/>;
  const wardrobe=typeof scene==='number' && ['spring','summer','autumn','winter','spring','autumn','winter','autumn','spring','summer','spring','summer'][scene] || 'spring';
  return <span aria-hidden className="tp-face" style={{
    backgroundImage:'url(/assets/theme-'+wardrobe+'.webp)',
    backgroundPosition:(mascot%3*50)+'% '+[0,49,100][Math.floor(mascot/3)]+'%'
  }}/>;
}

export const freight=(name:string)=>/logistics?|logictics|kho vận|kho hàng/i.test(name);
export function ThemeHero({theme,title,subject,course,caption}:{
  theme:ThemeChoice;title:string;subject:string;course?:number;caption?:string
}){
  const track=freight(subject)?'port':/tin học|IC3|THQT/i.test(subject)?'lab':'other';
  return <section className="tp-hero" data-track={track}>
    <div className="tp-place"/>
    <div className="tp-view" style={sceneStyle(theme.scene)}/>
    <Mascot {...theme}/>
    <div className="tp-copy">
      {caption && <small>{caption}</small>}
      <strong>{title}</strong>
      {!caption && (course ? <button className="button" style={{background:theme.color}} data-action="course" data-id={course}>Vào học ›</button>
        : <span style={{background:theme.color}}>Vào học ›</span>)}
    </div>
  </section>;
}

// The preview has the same tiles as Home, without interactive study actions.
export function ThemeModules({subject,color,course,flags={},widgets}:{
  subject:string;color:string;course?:number;flags?:Record<string,boolean>;widgets?:string[]
}){
  const art=freight(subject)?['stock','scanner','champion','mission']:['computer','charts','champion','book'];
  const labels=['Training','Testing','Thi thử','Ôn câu sai'];
  return <div className="tp-modes">{['training','testing','mock','review'].map((mode,i)=>{
    if(flags[mode]===false || widgets&&!widgets.includes(i<2?'lessons':'extras'))return null;
    const style={background:'linear-gradient(white,'+color+'22)'};
    const content=<><img alt="" src={'/assets/hv-'+art[i]+'.png'}/>{labels[i]}</>;
    if(!course)return <div key={mode} style={style}>{content}</div>;
    if(mode==='mock')return <button key={mode} style={style} onClick={()=>{
      const start=document.querySelector<HTMLButtonElement>('[data-action="start"][data-mode="mock"]');
      start?.closest('section')?.scrollIntoView({block:'center'});
      (document.getElementById('mock-size')??start)?.focus({preventScroll:true});
    }}>{content}</button>;
    return <button key={mode} style={style} data-action={mode==='review'?'review-overview':'course'}
      data-mode={mode} data-id={course}>{content}</button>;
  })}</div>;
}
