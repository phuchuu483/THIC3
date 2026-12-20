import type {CSSProperties} from 'react';
import type {FinishedAttempt,Page,ThemeChoice} from './types';
import {actionIcon,button,fmtPercent,fmtTime,resultMetric} from './shared';
import {festival} from './festival';
import {Spell} from './halloween';
import {themeStyle} from './theme-art';

export function studyNavigation(page:Page,ic3:boolean){
  const active=ic3 && page!=='home' && page!=='shop' && page!=='profile' && page!=='community';
  return {active,expanded:!ic3||active,enter:ic3&&!active};
}

export function studyPalette(season:ReturnType<typeof festival>,color?:string){
  return themeStyle(season==='christmas'?'#00604b':season==='halloween'?'#8723b8':color);
}

export function StudyResult({attempt:a,course,theme,review}:{
  attempt:FinishedAttempt;course:string;theme?:ThemeChoice|null;review:boolean;
}){
  const testing=a.mode==='testing';
  const pass=a.percent>=90;
  const retry=testing&&!pass;
  const canReview=testing&&review&&a.wrong>0;
  const season=festival(theme?.scene);
  const style={...studyPalette(season,theme?.color),'--score':fmtPercent(a.percent)} as CSSProperties;
  return <section className="spark-result" style={style} data-festival={season}>
    <header className="dialog-head">
      <div><small>{course}</small><h2 id="dialog-title">Kết quả {testing?'Testing':'Training'} · Bài {a.lesson}</h2></div>
      {actionIcon('Đóng','cross','close-modal')}
    </header>
    <div className="spark-summary">
      {season==='halloween'&&<Spell percent={a.percent}/>}
      <strong className="spark-score">{fmtPercent(a.percent)}</strong>
      <div>
        <h3><img src={retry?'/assets/retry.webp':'/assets/passed.webp'} alt=""/>
          {testing?(pass?'Đã qua bài':'Chưa đạt'):'Đã luyện tập xong'}</h3>
        {testing?<><b>+{a.points.toLocaleString('vi-VN')} điểm</b>
          {a.correct===a.size&&<p>Đúng toàn bộ, đã nhân đôi điểm!</p>}
          {retry&&<p>Cần đạt 90% để qua bài.</p>}</>:
          <p>{a.wrong?'Hãy luyện thêm các câu còn sai nhé!':'Bạn đã trả lời đúng tất cả các câu!'}</p>}
      </div>
    </div>
    <div className="result-metrics">
      {resultMetric('Câu đúng',a.correct+' / '+a.size)}
      {resultMetric('Câu sai',a.wrong,'wrong')}
      {resultMetric('Thời gian',fmtTime(a.duration))}
    </div>
    <footer className="result-actions"><button className="quiet" data-action="community" data-id={a.id}>Chia sẻ với lớp</button>
      {button('Đóng','close-modal',{kind:canReview?'quiet':'primary'})}
      {canReview&&button('Ôn lại '+a.wrong+' câu sai','review-attempt',{kind:'primary',attrs:{'data-id':a.id}})}
    </footer>
  </section>;
}
