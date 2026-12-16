import type {ThemeChoice} from './types';

// Each sheet is 1536 × 1024. Crop one cell before fitting it to the available space.
function SheetArt({src,viewBox,className}:{src:string;viewBox:string;className:string}){
  return <svg className={'tp-art '+className} aria-hidden="true" viewBox={viewBox}
    preserveAspectRatio="xMidYMid slice" overflow="hidden">
    <image href={src} width="1536" height="1024"/>
  </svg>;
}

export function Scene({scene,className}:{scene:ThemeChoice['scene'];className:string}){
  if(typeof scene==='string') return <img className={'tp-art '+className} alt="" src={scene}/>;
  // Uneven row boundaries in theme-scenes.webp. Inset to exclude neighboring pixels.
  const rows=[0,251,509,763,1024];
  const row=Math.floor(scene/3);
  const viewBox=[scene%3*512+3,rows[row]+3,506,rows[row+1]-rows[row]-6].join(' ');
  // Clip the sprite cell before fitting it so adjacent themes never show in the margins.
  if(className==='tp-view'){
    const height=rows[row+1]-rows[row]-6;
    return <svg className="tp-art tp-view" style={{width:`min(100%, ${50600/height}cqh)`,height:`min(100%, ${100*height/506}cqw)`}} aria-hidden="true" viewBox={`0 0 506 ${height}`} preserveAspectRatio="xMidYMid meet">
      <svg width="506" height={height} viewBox={viewBox} overflow="hidden">
        <image href="/assets/theme-scenes.webp" width="1536" height="1024"/>
      </svg>
    </svg>;
  }
  return <SheetArt className={className} src="/assets/theme-scenes.webp" viewBox={viewBox}/>;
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
// Pick the higher-contrast text color for any custom sRGB swatch.
function foreground(color:string){
  const [r,g,b]=[1,3,5].map(i=>{
    const c=parseInt(color.slice(i,i+2),16)/255;
    return c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
  });
  return .2126*r+.7152*g+.0722*b>.179?'#000':'#fff';
}

export function themeStyle(color?:string){
  if(!color || !/^#[0-9a-f]{6}$/i.test(color))return undefined;
  return {'--study-accent':color,'--study-on-accent':foreground(color)} as React.CSSProperties;
}

export function ThemeHero({theme,title,subject,course,caption,children,emblem}:{
  theme:ThemeChoice;title:string;subject:string;course?:number;caption?:string;children?:React.ReactNode;emblem?:React.ReactNode
}){
  const track=freight(subject)?'port':/tin học|IC3|THQT/i.test(subject)?'lab':'other';
  return <section className="tp-hero" data-track={track}>
    <Scene className="tp-bleed" scene={theme.scene}/>
    <div className="tp-scene-fit"><Scene className="tp-view" scene={theme.scene}/></div>
    <Mascot {...theme}/>
    {children??<div className="tp-copy">
      {caption && <small>{caption}</small>}
      <strong>{emblem}{title}</strong>
      {!caption && (course ? <button className="button" style={{background:theme.color,color:foreground(theme.color)}} data-action="course" data-id={course}>Vào học ›</button>
        : <span style={{background:theme.color,color:foreground(theme.color)}}>Vào học ›</span>)}
    </div>}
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
