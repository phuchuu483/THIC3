import type {ReactNode} from 'react';
import type {Question} from './types';

const keys=['Tab','Caps Lock','Shift','Enter','Ctrl'];
const close=['Mũi tên quay lại','Dấu sao','Dấu × ở góc trên bên phải','Dấu + bên cạnh thẻ'];
const browserNames=['Bookmark/Favorite','Thanh tiêu đề (Title bar)','Thanh địa chỉ (Address bar)','Thẻ trình duyệt (Tab)'];
const files=['Một trang web (A web page)','Một tài liệu (A document)','Một trang tính (A spreadsheet)','Một bài trình chiếu (A presentation)'];
const positions=(n:number)=>Array.from('ABCDE'.slice(0,n),l=>'Vị trí '+l);
const browser3=['Thanh địa chỉ của trình duyệt','Ô tìm kiếm giữa trang','Nút đăng nhập','Thanh thẻ đang mở'];
const reactions=['😂 Mặt cười ra nước mắt','😠 Mặt giận dữ','🙏 Chắp tay','👍 Giơ ngón cái'];
const level2:Record<string,string[]>={
  "pets": [
    "Thú cưng được yêu thích",
    "Đoạn giới thiệu về thú cưng",
    "Loài vật được nuôi làm thú cưng phổ biến nhất ở Mỹ",
    "Danh sách các loài vật",
    "Ghi chú về từng loài"
  ],
  "puppies": [
    "Chó nằm trên thảm",
    "Hai chú chó nhảy bắt đĩa",
    "Chó con ngủ",
    "Chó đứng cạnh đàn cừu"
  ],
  "bakery": [
    "Máy ảnh",
    "Bánh kem",
    "Bóng bay",
    "Hộp quà"
  ],
  "menu": [
    "Ba cách đặt hàng",
    "Thực đơn tiệm bánh"
  ],
  "office": [
    "Edge",
    "Word",
    "Excel",
    "PowerPoint",
    "Mail",
    "Calendar"
  ]
};
const diagrams:Record<string,string[]>={
  ...level2,browser3,reactions,
  '215':positions(4),'216':close,'220':positions(4),'221':browserNames,'230':keys,'302':keys,
  '304':files,'319':positions(4),'325':positions(4),'328':positions(3),'329':positions(5)
};

export function diagramId(q:Question){
  if(!q.interaction){
    for(const [key,labels] of Object.entries(level2)){
      if(labels.length===q.options.length&&labels.every(label=>q.options.includes(label)))return key;
    }
  }
  const id=q.image==='/assets/spark-level3-browser.jpg'?'browser3':
    q.body?.startsWith('Em nên gửi Emoji nào')?'reactions':
    q.image?.match(/^\/assets\/spark-level1-(\d+)\.(?:png|jpg)$/)?.[1];
  if(!id||q.interaction)return;
  const names=diagrams[id];
  if(names?.length===q.options.length&&names.every(n=>q.options.includes(n)))return id;
}

export function Diagram({id,q,selected,correct,previous,locked,action,onAnswer}:{
  id:string;q:Question;selected?:number|null;correct?:number;previous?:number|null;
  locked?:boolean;action?:string;onAnswer?:(i:number)=>void;
}){
  const names=diagrams[id];
  function target(slot:number,content:ReactNode,extra='',description=''){
    const label=names[slot],index=q.options.indexOf(label);
    const picked=selected===index;
    const status=correct==null?(picked?'picked':''):correct===index?'correct':picked?'incorrect':'';
    return <button key={slot} type="button" className={'lv-target '+extra+' '+status}
      aria-label={label+(description?' — '+description:'')+(status==='correct'?', đúng':status==='incorrect'?', sai':'')}
      aria-pressed={picked} data-action={action||undefined} data-index={index}
      disabled={locked||correct!=null} onClick={action?undefined:()=>onAnswer?.(index)}>
      {label.startsWith('Vị trí ')&&<b className="lv-tag">{label.slice(-1)}</b>}
      {content}
      {status && status!=='picked' && <span className="lv-check" aria-hidden="true">{status==='incorrect'?'×':'✓'}</span>}
      {previous===index&&<small className="lv-old">Lần trước</small>}
    </button>;
  }
  function level2Scene(){
    const menu=['Bánh quy','Bánh vòng','Cupcake','Bánh táo','Bông lan'].map((item,i)=>
      <span key={item}>•　{item}<strong> ${5*(i+1)}</strong></span>);
    if(id==='puppies')return <div className="lv-options lv-puppies">{q.options.map(label=>{
      const i=names.indexOf(label);
      return target(i,<span className="lv-emoji" style={{backgroundPosition:(i%2?'right':'left')+' '+(i<2?'top':'bottom')}}/>);
    })}</div>;
    if(id==='pets')return <div className="lv-paper">
      {target(0,<strong>Thú cưng được yêu thích</strong>)}
      {target(1,'Chó là một trong những thú cưng được yêu thích nhất ở Mỹ. Chúng thông minh, trung thành và thích chơi đùa cùng chủ. Nhiều gia đình cũng nuôi mèo, cá hoặc các loài vật khác.')}
      {target(2,<b>{names[2]}</b>)}
      {target(3,'1. Chó　 2. Mèo　 3. Cá　 4. Bò sát　 5. Các loài khác')}
      {target(4,<span>• Chó rất thích vận động.<br/>• Mèo thích nằm sưởi nắng.<br/>• Cá cần được chăm sóc trong bể.</span>)}
    </div>;
    if(id==='bakery')return <div className="lv-bakery">
      <b>Doe’s Bakery</b>
      {target(0,'📷')}<div>{menu}</div>{target(1,'🎂')}{target(2,'🎈')}{target(3,'🎁')}
    </div>;
    if(id==='menu')return <div className="lv-lists">
      {target(0,<><b>Ba cách đặt hàng</b><span>1.　Trực tuyến</span><span>2.　Qua điện thoại</span><span>3.　Tại cửa hàng</span></>)}
      {target(1,<><b>Tiệm bánh Doe’s Bakery</b>{menu}</>)}
    </div>;
    return <div className="lv-apps">{names.map((name,i)=>target(i,<><b>{['e','W','X','P','✉','31'][i]}</b>{name}</>))}</div>;
  }
  function keyboard(){
    const row=(letters:string)=>Array.from(letters,c=><span key={c}>{c}</span>);
    return <div className="lv-keys">
      <div>{row('1234567890-=')}<span>⌫</span></div>
      <div>{target(0,'Tab')}{row('QWERTYUIOP[]')}</div>
      <div>{target(1,'Caps Lock')}{row('ASDFGHJKL')}{target(3,'Enter ↵')}</div>
      <div>{target(2,'⇧ Shift')}{row('ZXCVBNM,./')}<span>↑</span></div>
      <div>{target(4,'Ctrl')}<span>Fn</span><span>Alt</span><span className="lv-space">Space</span>{row('←↓→')}</div>
    </div>;
  }
  function browser(){
    const net=id==='215',url=id==='220',icons=id==='216',identify=id==='221';
    const address=net?'http://netpc':'https://';
    return <div className="lv-window">
      <div className="lv-tabs">
        <span className="lv-dots" aria-hidden="true">● ● ●</span>
        {net||url?target(0,net?'Games':'New Tab','lv-tab'):<span className="lv-tab">New Tab</span>}
        {icons?target(3,'+','lv-icon'):<span>＋</span>}
        <span className="lv-flex"/>
        {icons?target(2,'×','lv-icon'):<span>×</span>}
      </div>
      <div className="lv-nav">
        {icons?target(0,'←','lv-icon'):<span>←</span>}
        <span>↻</span>
        {net||url?target(1,address,'lv-address'):<span className={'lv-address'+(identify?' highlight':'')}>{address}</span>}
        {icons?target(1,'☆','lv-icon'):<span>☆</span>}
        {net||url?target(2,'☰','lv-icon','Menu'):<span>☰</span>}
      </div>
      <div className="lv-page">
        {net?<><strong>Net <em>PC</em></strong>{target(3,'Home · About · Search · Store · Contact','lv-links')}<span aria-hidden="true">🖥️  💿  📂</span></>:
          <><strong>Search</strong>{url?target(3,'⌕','lv-search','Tìm kiếm'):<span className="lv-search">⌕</span>}</>}
      </div>
      {identify&&<div className="lv-options">{q.options.map(label=>target(names.indexOf(label),label))}</div>}
    </div>;
  }
  function mail(){
    return <div className="lv-window lv-mail">
      <div className="lv-tabs">✉　New message<span className="lv-flex"/>—　×</div>
      {id==='329'?['Dung.tt@school.com','Exercise 5','Dear Ms. Dung,','I would like to submit my exercise.','Thanks, Rian'].map((text,i)=>target(i,text)):
        <>
          {target(0,'To')}
          {id==='328'?<>{target(1,'Cc')}<span>Add a subject</span>{target(2,'…','lv-message','Nội dung thư')}</>:
            <>{target(1,'Subject')}{target(2,'…','','Dòng mở đầu')}{target(3,'…','lv-message','Phần nội dung')}</>}
          <div className="lv-tools" aria-hidden="true">Send　 ▾　　 📎　　 <b>B</b>　　 <i>I</i>　　 <u>U</u></div>
        </>}
    </div>;
  }
  function fileTypes(){
    return <div className="lv-files">
      <div className="lv-paper" aria-label="Mẫu thư"><strong>Minh An</strong><hr/>Ngày 15 tháng 5<br/><br/>Kính gửi cô Dung,<p>Em gửi cô bài tập nhóm của chúng em. Em cảm ơn cô đã hướng dẫn cả nhóm.</p>Học sinh<br/><em>Minh An</em></div>
      <div className="lv-options">{q.options.map(label=>{
        const i=files.indexOf(label);
        return target(i,<><span className="lv-file-art" style={{backgroundPosition:(i%2?'right':'left')+' '+(i<2?'top':'bottom')}}/>{label}</>);
      })}</div>
    </div>;
  }
  function addressWindow(){
    return <div className="lv-window lv-browser3">
      <div className="lv-tabs"><span className="lv-dots">● ● ●</span>
        {target(3,'🌐　Google　×','lv-tab')}<span>＋</span><span className="lv-flex"/>—　□　×</div>
      <div className="lv-nav"><span>←　→</span><span>↻</span>
        {target(0,<><span>⌕</span><span className="lv-flex"/>☆</>,'lv-address')}<span>⋮</span>
      </div>
      <div className="lv-account">Gmail　 Hình ảnh　 ⠿ {target(2,'Đăng nhập')}</div>
      <div className="lv-page">
        <strong aria-label="Google">{Array.from('Google',(c,i)=><span key={i}>{c}</span>)}</strong>
        {target(1,<><span>⌕</span><span>🎙</span></>,'lv-search')}
      </div>
    </div>;
  }
  return <div className="lv-scene" role="group" aria-label="Chọn trực tiếp trên hình">
    {level2[id]?level2Scene():names===browser3?addressWindow():names===reactions?
      <div className="lv-options lv-reactions">{q.options.map(label=>{
        const i=reactions.indexOf(label);
        return target(i,<span className="lv-emoji" style={{backgroundPosition:(i%2?'right':'left')+' '+(i<2?'top':'bottom')}}/>);
      })}</div>:
      names===keys?keyboard():names===files?fileTypes():id==='325'?
      <div className="lv-options lv-fonts">{['Dear Miss Dung','DEAR MISS DUNG','Dear Miss Dung','Dear Miss Dung'].map((t,i)=>
        target(i,<span>{t}</span>,'font-'+i,['Chữ thường nét rõ','Chữ in hoa trang trí','Chữ viết tay','Chữ nghiêng đậm'][i]))}</div>:
      id.startsWith('3')?mail():browser()}
  </div>;
}
