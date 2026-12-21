import {thumbnail} from './thumbnails';
import {skin,kit} from './festival';
import {HalloweenLab} from './halloween';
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
  // Only thumbnails use the small sprite cells. Banners load one panoramic asset.
  if(className==='tp-view') return <img className="tp-art tp-view" alt="" src={`/assets/theme-wide-${scene}.webp`}/>;
  // Uneven row boundaries in theme-scenes.webp. Inset to exclude neighboring pixels.
  const rows=[0,251,509,763,1024];
  const row=Math.floor(scene/3);
  const viewBox=[scene%3*512+3,rows[row]+3,506,rows[row+1]-rows[row]-6].join(' ');
  return <SheetArt className={className} src={thumbnail('/assets/theme-scenes.webp')} viewBox={viewBox}/>;
}

export function Mascot({mascot,scene}:Pick<ThemeChoice,'mascot'|'scene'>) {
  if(typeof mascot==='string') return <img className="tp-face" alt="" src={mascot}/>;
  if(mascot>=9&&mascot<=13){
    const pin=typeof scene==='number'&&skin(scene)?scene:null;
    return <svg className="tp-face tp-special" aria-hidden="true" viewBox="0 0 512 512" preserveAspectRatio="xMidYMax meet">
      <image href={`/assets/lumi-special-${mascot}-v1.webp`} width="488" height="488" x="12" y="8"/>
      {pin!==null&&<svg x="202" y="390" viewBox={`${pin%4*128} ${Math.floor(pin/4)*128} 128 128`} overflow="hidden">
        <image href="/assets/lumi-pins-v1.webp" width="512" height="384"/>
      </svg>}
    </svg>;
  }
  if(mascot===0&&kit(scene))return <img className="tp-face" alt="" src={`/assets/lumi-cat-${scene}-v1.webp`}/>;
  if(skin(scene)){
    if(mascot===0)return <img className="tp-face" alt="" src={thumbnail(scene===6?'/assets/noel-lumi.webp':'/assets/boo-cat.webp')}/>;
    // Clip before scaling so narrow cards never reveal adjacent portraits.
    const cell=mascot-1;
    return <svg className="tp-face" aria-hidden="true" viewBox="0 0 320 320" preserveAspectRatio="xMidYMax meet">
      <svg width="320" height="320" overflow="hidden">
        <image href={`/assets/lumi-friends-${scene}-v1.webp`} width="1280" height="640"
          x={-320*(cell%4)} y={-320*Math.floor(cell/4)}/>
      </svg>
    </svg>;
  }
  const wardrobe='spring';
  return <span aria-hidden className="tp-face" style={{
    backgroundImage:'url('+thumbnail('/assets/theme-'+wardrobe+'.webp')+')',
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

function CoverMotion({scene}:Pick<ThemeChoice,'scene'>){
  const name=skin(scene);
  if(!name)return null;
  const flying=name==='summer'||name==='halloween'||name==='dino';
  const count=flying||name==='orbit'?4:name==='moon'?5:10;
  return <div className="cover-motion" data-motion={name} aria-hidden="true">
    {Array.from({length:count},(_,i)=><i key={i} style={{
      left:flying?'100%':(35+i*63/count)+'%',top:(6+i*17%61)+'%',
      animationDelay:-(i*1.731+.6)+'s',animationDuration:(6+i%5)+'s',
      scale:String(.65+(i*7%6)*.12)
    }}>{flying&&<b/>}</i>)}
  </div>;
}

export function ThemeHero({theme,title,subject,course,caption,children,emblem}:{
  theme:ThemeChoice;title:string;subject:string;course?:number;caption?:string;children?:React.ReactNode;emblem?:React.ReactNode
}){
  const track=freight(subject)?'port':/tin học|IC3|THQT/i.test(subject)?'lab':'other';
  const season=track==='lab'||(track==='other'&&/\bic3\b/i.test(title))?skin(theme.scene):undefined;
  return <section className="tp-hero" data-track={track} data-kit={kit(theme.scene)} data-lab-night={season}>
    {season==='christmas'?<div className="noel-scene" aria-hidden="true">
      {theme.mascot===0&&<i className="noel-cat"/>}
    </div>:season==='halloween'?<HalloweenLab mascot={theme.mascot}/>:<Scene className="tp-view" scene={theme.scene}/>}
    <CoverMotion scene={theme.scene}/>
    {(!season||kit(theme.scene)||theme.mascot!==0)&&<Mascot {...theme}/>}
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
    const content=<><img alt="" src={thumbnail('/assets/hv-'+art[i]+'.png')}/>{labels[i]}</>;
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
