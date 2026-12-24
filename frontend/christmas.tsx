import type {ReactNode} from 'react';
import type {Product} from './rewards';

const covers = ['Game trí nhớ', 'Stickman Hook', 'Subway Dash 3D', 'Neon Dash'];
type Item = Pick<Product,'id'|'title'|'owned'|'stock'|'price'|'kind'|'category'|'image'>;

// Both the studio and the student page render the same shelf. Preview tiles are inert.
export function ChristmasShelf({items,portrait,points=true,games=true,preview=false,loading=false}:{
  items?:Item[]; portrait:ReactNode; points?:boolean; games?:boolean; preview?:boolean; loading?:boolean
}){
  const tiles = preview ? covers.map(title=>({title,owned:true})) : (items??[]);
  return <div className="noel-shelf">
    {points&&<section className="noel-rules">
      <h2>🪙 Điểm → Xu</h2>
      <strong>10 điểm = 1 xu</strong>
      <div>Training <b>+3 xu</b></div>
      <div>Testing đạt 90% <b>+10 xu</b></div>
      <small>Thưởng lần đầu cho mỗi bài và chế độ.</small>
    </section>}
    <section className="noel-shop">
      <header><h2>🎪 {games?'Trò chơi và vật phẩm':'Vật phẩm'}</h2>
        <button type="button" disabled={preview} data-action={preview?undefined:'rewards-shop'}>Vào cửa hàng →</button>
      </header>
      <div className="noel-goods">
        <div className="noel-portrait">{portrait}</div>
        {tiles.map(item=>{
          const product='id' in item ? item as Item : undefined;
          const index=covers.findIndex(name=>name.toLowerCase()===item.title.trim().toLowerCase());
          return <button key={product?.id??item.title} type="button" disabled={preview}
            data-action={preview?undefined:'rewards-shop'} data-games={product?.kind==='game'&&!product.category}>
            {index>=0?<i aria-hidden="true" data-cover={index}/>:<img alt="" loading="lazy" src={product?.image}/>}
            <b>{item.title}</b>
            <span>{item.owned?'✓ Đã sở hữu':!product?.stock?'Hết hàng':product.price.toLocaleString('vi-VN')+' xu'}</span>
          </button>;
        })}
        {!tiles.length&&<p>{loading?'Đang tải cửa hàng…':'Chưa có vật phẩm được mở bán.'}</p>}
      </div>
    </section>
  </div>;
}

export function ChristmasMistakes({rows}:{rows:{lesson:number;total:number}[]}){
  const largest=rows.reduce((n,row)=>Math.max(n,row.total),1);
  return <div className="noel-mistakes">{rows.map(row=><div key={row.lesson}>
    <span>Bài {row.lesson}</span><i aria-hidden="true"><i style={{width:100*row.total/largest+'%'}}/></i>
    <b>{row.total} câu</b>
  </div>)}</div>;
}

export function ChristmasSize({bank}:{bank:number}){
  function change(step:number){
    const input=document.getElementById('mock-size') as HTMLInputElement|null;
    if(!input)return;
    if(step<0)input.stepDown();else input.stepUp();
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  return <div className="noel-size">
    <label htmlFor="mock-size">Số câu thi thử</label>
    <div><button type="button" aria-label="Giảm số câu" onClick={()=>change(-1)}>−</button>
      <input id="mock-size" type="number" min="1" max={bank} step="1" defaultValue={Math.min(50,bank)} required/>
      <button type="button" aria-label="Tăng số câu" onClick={()=>change(1)}>+</button></div>
  </div>;
}

export function ChristmasPreview({portrait}:{portrait:ReactNode}){
  return <section className="noel-demo" aria-label="Xem trước Giáng sinh">
    <strong>Giáng sinh · Dữ liệu mẫu</strong>
    <div className="noel-samples">
      <div><b>📝 Nhiệm vụ hôm nay</b><p>Học tập 30 phút · +5 xu</p></div>
      <div><b>🏅 Thành tích</b><p>Chăm học 7 ngày</p></div>
      <div><b>⏰ Hoạt động gần đây</b><p>Kiểm tra bài 1</p></div>
      <div><b>📚 Bài cần hoàn thành</b><p>Đạt 90% để qua bài</p></div>
      <div><b>🔍 Câu sai</b><ChristmasMistakes rows={[{lesson:1,total:12},{lesson:2,total:5}]}/></div>
      <div><b>⏳ Thi thử</b><p>50 câu · 60 phút</p></div>
    </div>
    <ChristmasShelf portrait={portrait} preview/>
  </section>;
}
