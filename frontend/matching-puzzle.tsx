import {useState} from 'react';
import type {Question} from './types';

const symbols:Record<string,string>={
  'Chương trình (Program)':'🖥️',
  'Phần cứng (Hardware)':'⚙️',
  'Thiết bị (Device)':'🖨️',
  'Công nghệ di động (Mobile)':'📱',
  'Trình duyệt web (Web browser)':'🌐',
  'Trang web (Web page)':'📄',
  'Công cụ tìm kiếm (Search engine)':'🔎',
  'Dòng chủ đề (Subject line)':'🏷️',
  'Nội dung thư (Message Body)':'📝',
  'Người nhận (Recipient)':'📬',
  'Lời chào (Greeting)':'👋',
};

export function isDevicePuzzle(q:Question){
  const spec=q.interaction;
  return spec?.kind==='select' && spec.distinct && [3,4].includes(spec.rows.length) && spec.labels.length===spec.rows.length &&
    spec.rows.every(row=>Object.hasOwn(symbols,row));
}

export function pairDefinition(values:number[],row:number,value:number){
  const next=values.slice();
  const from=next.indexOf(value);
  if(value>=0&&from>=0)next[from]=next[row];
  next[row]=value;
  return next;
}

export function MatchingPuzzle({rows,labels,values,expected,locked,save,level3=false}:{
  level3?:boolean;
  rows:string[];labels:string[];values:number[];expected:number[];locked?:boolean;save:(values:number[])=>void;
}){
  const [active,setActive]=useState(-1);
  const [over,setOver]=useState(-1);
  const count=values.filter(i=>i>=0).length;
  const compare=locked && expected.some((answer,i)=>answer!==values[i]);
  const available=labels.map((_,i)=>i).filter(i=>!values.includes(i));
  const steps=level3&&rows.every(row=>/^Bước \d+$/.test(row));
  const rowOrder=rows.map((_,i)=>i);
  // Show steps chronologically while saving the indices from the shuffled attempt.
  if(steps)rowOrder.sort((a,b)=>rows[a].localeCompare(rows[b],'vi',{numeric:true}));
  function place(row:number,value:number){
    if(locked)return;
    setActive(-1);
    setOver(-1);
    save(pairDefinition(values,row,value));
  }
  function drag(value:number){
    return {
      draggable:!locked&&value>=0,
      onDragStart:(e:React.DragEvent)=>{
        e.dataTransfer.effectAllowed='move';
        e.dataTransfer.setData('application/x-lumi-definition',String(value));
        setActive(value);
      },
      onDragEnd:()=>{setOver(-1);setActive(-1)},
    };
  }
  return <div className={'matching-puzzle'+(level3?' level3-puzzle':'')}>
    {level3&&!locked&&<p className="match-hint">Kéo thẻ vào ô phù hợp hoặc chạm vào thẻ rồi chọn ô để ghép.</p>}
    <div className={'puzzle-board'+(locked?' graded':'')}>
      <div className={'puzzle-pairs'+(compare?' compare':'')}>
        <b className="puzzle-head">{level3?steps?'Thứ tự':'Nội dung':'Thuật ngữ'}</b>
        <b className="puzzle-head">{compare?'Em chọn':locked?'Kết quả':level3?'Nơi thả thẻ':'Nơi thả định nghĩa'}</b>
        {compare&&<b className="puzzle-head puzzle-key">Kết quả đúng</b>}
        {rowOrder.map((i,position)=>{
          const row=rows[i];
          const value=values[i], right=expected[i], graded=right!==undefined;
          const parts=level3?[row]:row.split(' (');
          return <div className="puzzle-pair" key={row}
            onDragOver={e=>{if(!locked&&active>=0){e.preventDefault();setOver(i)}}}
            onDrop={e=>{
              e.preventDefault();
              if(active>=0&&e.dataTransfer.getData('application/x-lumi-definition')===String(active))place(i,active);
            }}>
            <div className="puzzle-term"><span aria-hidden="true">{level3?position+1:symbols[row]}</span>
              <div>{parts[0]}{parts[1]&&<small>({parts[1]}</small>}</div>
            </div>
            <button type="button" {...drag(value)} disabled={locked}
              className={'puzzle-slot'+(value>=0?' filled':'')+(over===i?' over':'')+(graded?(right===value?' right':' wrong'):'')}
              aria-label={row+' — '+(labels[value]??'Chưa ghép')+(graded?(right===value?', đúng':', sai'):'')}
              onClick={()=>{if(active>=0||value>=0)place(i,active)}}>
              {value>=0?<span>{graded?(right===value?'✓ ':'× '):''}{labels[value]}</span>:
                locked?'Chưa ghép':<span className="puzzle-plus">+</span>}
            </button>
            {compare&&<div className="puzzle-solution"><span>✓ {labels[right]}</span></div>}
          </div>;
        })}
      </div>
      {!locked&&<div className="puzzle-bank">
        <b className="puzzle-head">{level3?steps?'Các bước':'Thẻ đáp án':'Thẻ định nghĩa'}</b>
        {available.map(value=><button key={value} type="button" {...drag(value)}
          className="puzzle-card" aria-pressed={active===value}
          onClick={()=>setActive(active===value?-1:value)}>
          <span aria-hidden="true">⠿</span>{labels[value]}
        </button>)}
        <div className="puzzle-count">
          <span aria-live="polite">Đã ghép <b>{count}/{rows.length}</b></span>
          <button type="button" disabled={!count&&active<0} onClick={()=>{
            setActive(-1);save(rows.map(()=>-1));
          }}>↺ Làm lại</button>
        </div>
      </div>}
    </div>
  </div>;
}
