import {Companion} from './companion';
import {thumbnail} from './thumbnails';
import {icon} from './shared';

type Mode='training'|'testing';
export const warehouseCourse=(name:string)=>/^quản trị kho hàng và tồn kho$/i.test(name.trim().replace(/\s+/g,' '));

// The two halves of the illustration are 887px squares. Keep the facial
// expressions, waving paw and pennants in the same coordinate space.
function DockArt({exam}:{exam:boolean}){
 const x=exam?-887:0;
 return <svg className="dock-art" viewBox="0 0 887 887" aria-hidden="true" focusable="false">
  {exam&&<defs>
   <clipPath id="dock-paw"><path d="M199 430 Q204 402 231 408 Q253 409 266 446 L256 471 Q229 476 201 449 Z"/></clipPath>
  </defs>}
  <g transform={exam?'translate(205 302)':'translate(637 192)'}>
   <path d="M0 0V-134" stroke="#955120" strokeWidth="9"/>
   <circle cy="-134" r="10" fill="#ffb518"/>
   <g className="dock-flag">
    <path d="M4 -126 Q43 -143 89 -121 T169 -115 L150 -80 L169 -38 Q126 -22 81 -44 T4 -45Z" fill={exam?'#ff6706':'#0566e9'}/>
    <g fill="white" transform="translate(80 -84) rotate(12)">
     <ellipse cy="11" rx="19" ry="14"/>
     {[-3,-1,1,3].map(i=><ellipse key={i} cx={i*8} cy={Math.abs(i)*5-23} rx="6" ry="9"/>)}
    </g>
   </g>
  </g>
  <image href={thumbnail('/assets/warehouse-docks.webp')} x={x} width="1774" height="887"/>
  <g className="dock-blink" transform={exam?'translate(296 387) rotate(-16)':'translate(369 395) rotate(-16)'}>
   {[0,exam?83:75].map((dx,i)=><g key={dx} transform={'translate('+dx+' 0)'}>
    <ellipse rx={i?20:24} ry="21" fill={i?'#fff7e8':'#ffca73'}/>
    <path d="M-17 3 Q0 -13 17 3" stroke="#32180f" strokeWidth="6" strokeLinecap="round" fill="none"/>
   </g>)}
  </g>
  {exam&&<g className="dock-wave"><image clipPath="url(#dock-paw)" href={thumbnail('/assets/warehouse-docks.webp')} x="-887" width="1774" height="887"/></g>}
 </svg>;
}

function PilotBoat(){
 return <svg className="pilot-boat" viewBox="0 0 140 130" aria-hidden="true">
  <path fill="#fff" opacity=".8" d="M64 93L0 129L70 113L140 129L76 93Z"/>
  <ellipse cx="70" cy="103" rx="53" ry="10" fill="#d2ffff"/>
  <path d="M70 52V7" stroke="#60381b" strokeWidth="4"/>
  <path fill="#0864dc" d="M72 8Q95 0 113 16L105 23L113 33Q90 22 72 30Z"/>
  <path fill="#fff" stroke="#9be2ff" strokeWidth="3" d="M36 78L42 41Q70 31 98 41L104 78Z"/>
  <path fill="#06498b" d="M47 46H66V64H44ZM74 46H93L96 64H74Z"/>
  <path fill="#0246ab" d="M20 72L70 85L120 72Q117 110 70 115Q28 110 20 72"/>
  <path fill="none" stroke="#ff9c19" strokeWidth="9" strokeLinejoin="round" d="M18 72L70 82L122 72"/>
  <circle cx="70" cy="88" r="12" stroke="#fff" strokeWidth="7" fill="#175199"/>
  <circle cx="70" cy="88" r="12" stroke="#ff6400" strokeDasharray="9.42 9.42" strokeWidth="7" fill="none"/>
 </svg>;
}

export function WarehouseDocks({title,modes}:{title:string;modes:Mode[]}){
 return <section className="voyage docks" aria-label="Chọn hoạt động">
  <header><h1>{title}</h1><p>Bạn muốn làm gì hôm nay?</p></header>
  <div className="dock-pair">
   {modes.map(mode=>{
    const exam=mode==='testing';
    return <button key={mode} className="dock" data-action="lesson-tab" data-mode={mode}>
     <Companion><DockArt exam={exam}/></Companion>
     <strong>{icon(exam?'clipboard':'book')}{exam?'Bài kiểm tra':'Bài tập'}<span aria-hidden="true">›</span></strong>
    </button>;
   })}
   {!modes.length&&<p className="voy-glass">Môn học hiện chưa mở bài tập hoặc bài kiểm tra.</p>}
  </div>
  {modes.length>0&&<div className="dock-channel" aria-hidden="true">
   {modes.length===2&&<svg className="dock-routes" viewBox="0 0 1000 120" preserveAspectRatio="none">
    <path d="M250 4Q250 56 355 56T500 105Q540 56 645 56T750 4" fill="none" stroke="white" strokeWidth="4" strokeDasharray="9 8" vectorEffect="non-scaling-stroke"/>
   </svg>}
   <div className="dock-pilot"><PilotBoat/></div>
  </div>}
  <div className="dock-wildlife" aria-hidden="true">
   {[0,1,2].map(i=><svg key={i} className="dock-gull" viewBox="0 0 76 34"><path fill="white" d="M0 1Q26 -1 38 17Q50 -1 76 1Q53 9 38 31Q23 9 0 1"/></svg>)}
   {[0,1].map(n=><svg key={n} className="dock-fish" viewBox="0 0 100 50">
    <path fill="#ffad00" d="M2 25Q32 -12 74 21L98 7V43L74 29Q32 62 2 25"/>
    <path stroke="white" strokeWidth="7" fill="none" d="M25 11Q18 25 25 39M47 10Q39 25 47 40M66 17Q59 25 66 33"/>
    <circle cx="12" cy="24" r="3" fill="#061834"/>
   </svg>)}
  </div>
 </section>;
}
