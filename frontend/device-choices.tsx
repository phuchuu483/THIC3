import type {Question} from './types';
import {Diagram,diagramId} from './spark-diagrams';

const devices = [
  ['Trên bên trái', 'tablet', 'Màn hình ngang, viền xanh, có các biểu tượng cảm ứng'],
  ['Trên bên phải', 'laptop', 'Màn hình gập liền với bàn phím và bàn di chuột'],
  ['Dưới bên trái', 'phone', 'Màn hình dọc nhỏ, viền cam, có các biểu tượng cảm ứng'],
  ['Dưới bên phải', 'desktop', 'Màn hình có chân đế, thùng máy, bàn phím và chuột rời'],
] as const;

const peripherals = ['Bộ nguồn có dây cắm','Thùng máy tính','Chuột có dây','Bàn phím'];
const taskbar = ['Start','Tìm kiếm','Microsoft Edge','File Explorer','Microsoft Store','Mail','Office'];
const tabs = ['File','Home','Insert','Design','View'];
const letters = 'ABCDEFG';
// Left and right edges in percent of the original artwork, before any option shuffle.
const taskRegions = [[0,8.2],[8.2,45.6],[60,67.8],[67.8,75.8],[75.8,83.8],[83.8,91.8],[91.8,100]];
const tabRegions = [[0,6.2],[6.2,15.1],[15.1,24.2],[24.2,34.4],[83,91.1]];

export function QuestionImage({q}:{q:Question}) {
  if(!q.image) return null;
  if(q.image==='/assets/spark-level1-106.png')
    return <img className="question-image laptop-example" src="/assets/spark-level1-101-laptop.png"
      alt="Máy tính có màn hình gập liền với bàn phím và bàn di chuột"/>;
  return <img className="question-image" src={q.image} alt="Hình minh họa câu hỏi"/>;
}

function toolbar(q:Question) {
  if(q.image==='/assets/spark-level1-115.jpg')return taskbar;
  if(q.image==='/assets/spark-level1-121.jpg')return tabs;
}

export function hasDeviceChoices(q: Question) {
  if(q.interaction)return false;
  if(diagramId(q))return true;
  const bar=toolbar(q);
  if(bar)return q.options.length===bar.length && bar.every((_,i)=>q.options.includes('Vị trí '+letters[i]));
  return q.image === '/assets/spark-level1-101.jpg' &&
    q.options.length === devices.length && devices.every(([position]) => q.options.includes(position));
}

export function hasPeripheralChoices(q:Question) {
  const spec=q.interaction;
  return q.image==='/assets/spark-level1-109.jpg' && spec?.kind==='multi' && spec.limit===2 &&
    spec.labels.length===4 && devices.every(([position])=>spec.labels.includes(position));
}

export function PeripheralChoices({labels,values,expected,locked,toggle}:{
  labels:string[];values:number[];expected:number[];locked?:boolean;toggle:(index:number)=>void;
}) {
  return <div className="device-choices" role="group" aria-label="Chọn hai thiết bị">
    {devices.map(([position],slot)=>{
      const index=labels.indexOf(position);
      const picked=values.includes(index);
      const right=expected.includes(index);
      const status=expected.length ? right?'correct':picked?'incorrect':'' : picked?'picked':'';
      return <button key={position} type="button" className={'device-choice '+status}
        aria-pressed={picked} disabled={locked||(!picked&&values.length>=2)} onClick={()=>toggle(index)}>
        <span className="peripheral-art">
          <img src="/assets/spark-level1-109-devices.png" alt={position+' — '+peripherals[slot]} draggable={false}
            style={{transform:'translate('+(slot%2?'-50%':'0')+', '+(slot<2?'0':'-50%')+')'}}/>
        </span>
        {status&&<span className="device-status">{right?(picked?'✓ Em chọn đúng':'✓ Đáp án đúng'):picked&&expected.length?'× Em chọn':'✓ Đã chọn'}</span>}
      </button>;
    })}
  </div>;
}

export function DeviceChoices({q, selected, correct, previous, action, locked, onAnswer}: {
  q: Question;
  selected?: number | null;
  correct?: number;
  previous?: number | null;
  action?: string;
  locked?: boolean;
  onAnswer?: (index: number) => void;
}) {
  const id=diagramId(q);
  if(id)return <Diagram {...{id,q,selected,correct,previous,action,locked,onAnswer}}/>;
  const bar=toolbar(q);
  const tiles=bar?bar.map((name,i)=>['Vị trí '+letters[i],letters[i],name] as const):devices;
  const regions=bar===tabs?tabRegions:taskRegions;
  const grid=<div className={bar?'visual-bar '+(bar===tabs?'word-tabs':'task-icons'):'device-choices'} role="group" aria-label="Chọn hình trả lời">
    {bar&&<img src={q.image} alt={bar===tabs?'Thanh thẻ Word':'Thanh tác vụ Windows'} draggable={false}/>}
    {tiles.map(([position, asset, description],slot) => {
      const [left,right]=regions[slot];
      // The API shuffles option indices, while the explanation refers to fixed locations.
      const index = q.options.indexOf(position);
      const picked = selected === index;
      const status = correct === undefined ? (picked ? 'picked' : '') :
        index === correct ? 'correct' : picked ? 'incorrect' : '';
      return <button type="button" key={asset} className={'device-choice '+status}
        aria-label={bar?position+' — '+description:undefined}
        style={bar?{left:left+'%',width:(right-left)+'%'}:undefined}
        data-action={action || undefined} data-index={index} aria-pressed={picked}
        disabled={locked || correct !== undefined}
        onClick={action ? undefined : () => onAnswer?.(index)}>
        {!bar && <img src={'/assets/spark-level1-101-'+asset+'.png'} width="870" height="432"
          alt={position + ' — ' + description} draggable={false}/>}
        {status && <span className="device-status">
          {bar ? (status==='incorrect'?'×':'✓') : status === 'correct' ? '✓ Đúng' : status === 'incorrect' ? '× Em chọn' : '✓ Đã chọn'}
        </span>}
        {previous === index && <span className="device-previous">Lần trước</span>}
      </button>;
    })}
  </div>;
  return bar?<div className="bar-scroll">{grid}</div>:grid;
}
