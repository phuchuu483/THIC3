import {isDevicePuzzle} from './matching-puzzle';
import {ChristmasMistakes,ChristmasSize} from './christmas';
import {Companion} from './companion';
import {DeviceChoices,hasDeviceChoices,QuestionImage} from './device-choices';
import {CourseLogo} from './course-logo';
import {ThemeHero,ThemeModules} from './theme-art';
import {TrainingNotes} from './training-notes';
import type {Api} from './studio-model';
import {CourseHome} from './course-home';
import {isIc3Course,logistics} from './course-pages';
import {AwardsPanel,DailyMissions,useWallet} from './rewards';
import {MakeupCard} from './journey';
import {CourseHonor} from './honors';
function HonorOffer({course}:{course:HomeData['course']}){
 const data=useWallet()?.data;
 return data?.learning?.honorsEnabled&&state.user?.role==='user'
  ?<CourseHonor key={course.id} id={course.id} name={course.name}/>:null;
}
function MakeupOffer({course}:{course?:number}){
  return <MakeupCard progress={useWallet()?.data?.learning?.makeup} course={course}/>;
}
import {StructuredAnswer,answerText,binarySummary} from './structured-answer';
import type { HomeData, SubjectUI, Lesson, HistoryItem, Question, Feedback, AttemptDataUnion } from './types';
import {Fragment,useContext,useLayoutEffect,useReducer,useRef,useState} from 'react';
import {PhoneStudy} from './phone';
import {topics as warehouseTopics} from './voyage';
import type { CSSProperties, ReactNode } from 'react';
import {
  renderList,
  state,
  icon,
  button,
  progress,
  titleName,
  fmtPercent,
  hourFormat,
  fmtTime,
  fmtDate,
  letter,
  checked,
  disabled,
  resultMetric,
  pendingChoices,
  pendingMarks,
} from './shared';
function sourceNote(source?:string) {
  return source && !/^GS6_SPARK_LV[123]_TRAINING_/i.test(source) ? <small>{source}</small> : null;
}
function greeting() {
  const hour = new Date().getHours();
  const part = hour < 11 ? 'sáng' : hour < 14 ? 'trưa' : hour < 18 ? 'chiều' : 'tối';
  return 'Chào buổi ' + part + ' ' + titleName() + '!';
}
function stat(symbol: string, label: string, value: ReactNode, kind = '') {
  return (
    <section className={'tile stat ' + String(kind)}>
      <span className="stat-icon">{icon(symbol)}</span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </section>
  );
}
function lessonCard(l: Lesson, ui?: SubjectUI | null) {
  const attrs = { 'data-lesson': l.number };
  return (
    <article key={l.number} className="tile lesson">
      <div className="lesson-top">
        <strong className="lesson-number">{l.number}</strong>
        <div>
          {ui?.illustration && <img className="lesson-illustration" loading="lazy" src={ui.illustration} alt=""/>}
          <h3>Bài {l.number}</h3>
          <span>{l.count} câu</span>
          <small className={l.completed ? 'ok' : 'muted'}>
            {l.completed && ui?.badge && <img className="subject-icon" alt="" src={ui.badge}/>}{l.completed ? 'Hoàn thành' : l.tested ? 'Đã làm' : 'Chưa làm'}
          </small>
        </div>
      </div>
      <div className="progress-label">
        {progress(l.best)}
        <span>{fmtPercent(l.best)}</span>
      </div>
      <div className="lesson-actions">
        {ui?.flags.training !== false && button(l.pending.includes('training') ? 'Tiếp tục' : 'Training', 'start', {
          symbol: 'book',
          kind: 'soft',
          attrs: { ...attrs, 'data-mode': 'training' },
        })}
        {ui?.flags.testing !== false && button(l.pending.includes('testing') ? 'Tiếp tục' : 'Testing', 'start', {
          symbol: 'clipboard',
          attrs: { ...attrs, 'data-mode': 'testing' },
        })}
      </div>
      {ui?.flags.training!==false&&button('Ghi chú','lesson-notes',{symbol:'edit',kind:'link',attrs})}
      {button('Lịch sử Testing', 'history', { symbol: 'history', kind: 'link', attrs })}
    </article>
  );
}
function Home({home = state.home}: {home?: HomeData | null} = {}) {
  const phone=useContext(PhoneStudy);
  const h = home;
  if (!h)
    return (
      <section className="tile empty">
        <h1>{greeting()}</h1>
        <p>Chọn môn học trong thanh bên để bắt đầu.</p>
      </section>
    );
  const { count, completionPercent, studyHours } = h.stats;
  const ui = h.ui?.enabled ? h.ui : null;
  const ic3=!state.admin && isIc3Course(state.courses.find(c=>c.id===h.course.id)??h.course);
  const subject=(state.courses.find(c=>c.id===h.course.id)?.majorName??'')+' '+h.course.name;
  const warehouse=!state.admin&&!ic3&&logistics(state.courses.find(c=>c.id===h.course.id)??h.course);
  const christmas=ic3&&!phone&&h.ui?.theme?.scene===6;
  const widgets: Record<string, ReactNode> = {
    hero: h.ui?.theme ? <div className="tp-demo">
      <ThemeHero theme={h.ui.theme} title={h.course.name} subject={subject} course={h.course.id} emblem={<CourseLogo course={h.course}/>}/>
      <ThemeModules subject={subject} color={h.ui.theme.color} course={h.course.id} flags={state.admin?ui?.flags:{...ui?.flags,mock:false,review:false}} widgets={ui?.widgets}/>
    </div> : <section className="tile hero">
        {ui?.banner && <img className="subject-banner" src={ui.banner} alt="" />}
        {ui?.mascot && <img className="subject-mascot" src={ui.mascot} alt="" />}
        <p>{ui?.greeting || greeting()}</p>
        <h1><CourseLogo course={{name:h.course.name,logo:h.course.logo||ui?.courseIcon}}/>{h.course.name ?? ''}</h1>
      </section>,
    ranking: ui?.flags.ranking && <section className="tile utility"><h2>Bảng xếp hạng Testing</h2>
      {h.ranking?.length ? <ol>{h.ranking.map((r,i)=><li key={i}>{r.name} · {fmtPercent(r.score)}</li>)}</ol> : <p>Chưa có kết quả Testing.</p>}</section>,
    stats: ui?.flags.stats !== false && <div className="stats">
        {stat('chart', 'Tỷ lệ hoàn thành', fmtPercent(completionPercent), 'success')}
        {stat('clipboard', 'Số lần làm bài', count)}
        {stat('clock', 'Số giờ làm bài', hourFormat.format(studyHours) + ' giờ')}
      </div>,
    lessons: <section className="student-lessons"><h2>{icon('book')} Bài học trong khóa học</h2>{!state.admin && <button className="button hv-all" data-action="course" data-id={h.course.id}>Xem tất cả bài học →</button>}<div className="lesson-grid">
        {renderList(h.lessons.map(l => lessonCard(l, ui))) || (
          <section className="tile empty">Môn này chưa có câu hỏi đang mở.</section>
        )}
      </div></section>,
    extras: <div className="extras">{!state.admin && !ic3 && !warehouse && <><DailyMissions/><AwardsPanel/></>}
        {state.admin&&<>
        <CourseUtility compact={warehouse} kind="lessons" title="Bài cần hoàn thành" summary={h.lessons.filter(l=>l.completed).length+'/'+h.lessons.length+' bài'}>
          <p>Đạt 90% là qua bài</p>
          <div className="lesson-checks">
            {renderList(
              h.lessons.map((l) => (
                <label key={l.number} className="check">
                  <input
                    type="checkbox"
                    aria-label={'Hoàn thành Bài ' + String(l.number)}
                    {...checked(l.completed)}
                    disabled
                  />
                  Bài {l.number}
                </label>
              )),
            )}
          </div>
        </CourseUtility>
        {ui?.flags.review !== false && <CourseUtility compact={warehouse} kind="review" title="Câu sai" summary={h.wrong.reduce((sum,w)=>sum+w.total,0)+' câu cần ôn'}>
          {h.wrong.length ? christmas ? <ChristmasMistakes rows={h.wrong}/> : (
            <div className="wrong-counts">
              {renderList(
                h.wrong.map((w) => (
                  <span>
                    Bài {w.lesson}: <b>{w.total} câu</b>
                  </span>
                )),
              )}
            </div>
          ) : (
            <p className="muted">Chưa có câu nào cần ôn.</p>
          )}
          {button('Ôn câu sai', 'review-overview', {
            symbol: 'book',
            kind: 'primary',
            attrs: disabled(!h.wrong.length),
          })}
        </CourseUtility>}
        {ui?.flags.mock !== false && <CourseUtility compact={warehouse} kind="exam" title="Thi Thử" summary={h.mockPending?'Đang làm':(h.course.mock_minutes??60)+' phút'}>
          <p>Thời gian làm bài: {h.course.mock_minutes ?? 60} phút</p>
          <p className="muted">{h.bank} câu đang mở trong ngân hàng</p>
          {!h.mockPending && h.bank ? christmas ? <ChristmasSize bank={h.bank}/> : (
            <label>
              Số câu thi thử
              <input
                id="mock-size"
                type="number"
                min="1"
                max={h.bank}
                step="1"
                defaultValue={Math.min(50, h.bank)}
                required
              />
            </label>
          ) : (
            ''
          )}
          {button(h.mockPending ? 'Tiếp tục' : 'Bắt đầu làm', 'start', {
            kind: 'primary',
            attrs: { 'data-mode': 'mock', ...disabled(!h.bank && !h.mockPending) },
          })}
          {button('Lịch sử Thi Thử', 'history', {
            symbol: 'history',
            kind: 'link',
            attrs: { 'data-mode': 'mock' },
          })}
        </CourseUtility>}
        </>}
      </div>
  };
  if(warehouse||ic3)return <>
    <HonorOffer course={h.course}/>
    <MakeupOffer course={ui?.flags.training===false?undefined:h.course.id}/>
    <CourseHome home={h} ic3={ic3} ranking={widgets.ranking}/>
  </>;
  const order = ['hero', ...(ui?.widgets ?? ['stats','lessons','extras'])];
  const panels = order.map((key, index) => {
    if (key === 'lessons' && order[index + 1] === 'extras') {
      return <div className="student-home-body" key={key}>{widgets.lessons}{widgets.extras}</div>;
    }
    if (key === 'extras' && order[index - 1] === 'lessons') return null;
    return <Fragment key={key}>{widgets[key]}</Fragment>;
  });
  if(!state.admin && !order.includes('extras'))panels.push(<DailyMissions key="missions"/>,<AwardsPanel key="awards"/>);
  if (!ui) return <>{renderList(panels)}</>;
  const style = { '--green':ui.color, '--subject-position':ui.position+'%', '--subject-brightness':ui.brightness+'%',
    '--subject-opacity':ui.opacity/100, '--subject-overlay':ui.overlay/100, '--subject-cols':ui.columns || undefined } as CSSProperties;
  return <div className={'subject-dashboard density-'+ui.density} style={style}>
    {(ui.background || ui.mobile) && <picture className="subject-scenery">{ui.mobile && <source media="(max-width:680px)" srcSet={ui.mobile} />}
      <img src={ui.background || ui.mobile} alt="" /></picture>}
    {renderList(panels)}
  </div>;
}
function historyActions(a: HistoryItem) {
  const attrs = { 'data-id': a.id };
  const bookmarks = a.bookmarkCount
    ? button('Bookmark (' + a.bookmarkCount + ')', 'read-attempt', {
        symbol: 'bookmark',
        attrs: { ...attrs, 'data-bookmarks': 'true' },
      })
    : '';
  return (
    <>
      {button('Xem lại câu đã chọn', 'read-attempt', { attrs })}
      {a.wrong && state.home?.ui?.flags.review !== false ? button('Ôn lại ' + a.wrong + ' câu sai', 'review-attempt', { kind: 'primary', attrs }) : ''}
      {bookmarks}
    </>
  );
}
function Readback() {
  const a = state.readback;
  if (!a) return null;
  const index = state.readIndex,
    q = a.questions[index],
    choice = a.answers[index];
  const indices = state.readIndices,
    offset = indices.indexOf(index);
  const grade = (i: number) =>
    a.answers[i] === null ? 'Sai (bỏ trống)' : a.answers[i] === a.questions[i].answer ? 'Đúng' : 'Sai';
  const summary=binarySummary(q,choice,q.answer);
  const question = (
    <section className="exercise">
      <header>
        <b>
          Câu {index + 1} / {a.size} {summary}
        </b>
        {progress(index + 1, a.size)}
      </header>
      <h2>{q.body ?? ''}</h2>
      {choices(q, choice, { answer: q.answer }, 'read-only', true)}
      {!summary&&<p>
        <strong className={choice === q.answer ? '' : 'wrong'}>{grade(index)}</strong> · Bạn chọn:{' '}
        {q.interaction ? answerText(q, choice) : choice === null ? '—' : letter(choice!)}{!q.interaction && <> · Đáp án đúng: {letter(q.answer)}</>}
      </p>}
      <p>{q.explanation ?? ''}</p>
      {sourceNote(q.source)}
      <div className="exercise-footer">
        {button('Câu trước', 'read-step', {
          symbol: 'left',
          attrs: { 'data-index': indices[offset - 1], ...disabled(offset === 0) },
        })}
        {button('Câu tiếp theo', 'read-step', {
          symbol: 'right',
          attrs: { 'data-index': indices[offset + 1], ...disabled(offset + 1 === indices.length) },
        })}
      </div>
    </section>
  );
  const keys = renderList(
    indices.map((i) => (
      <button
        className={
          'number-key ' +
          String(a.marks.includes(i) ? 'marked' : '') +
          ' ' +
          String(a.answers[i] === a.questions[i].answer ? 'answered right' : 'answered wrong')
        }
        data-action="read-step"
        data-index={i}
        aria-current={i === index ? 'step' : 'false'}
        aria-label={'Câu ' + String(i + 1) + ', ' + String(grade(i))}
      >
        {i + 1}
      </button>
    )),
  );
  return (
    <section className="tile stage">
      <div className="stage-head">
        {button('Về lịch sử', 'back-history', { symbol: 'left' })}
        <div>
          <h1>{state.readBookmarks ? 'Câu đã đánh dấu' : 'Xem lại câu đã chọn'}</h1>
          <p>
            {state.course?.name ?? ''} · {a.mode === 'mock' ? 'Thi thử' : 'Testing · Bài ' + a.lesson} ·{' '}
            {fmtDate(a.ended)}
          </p>
        </div>
      </div>
      <div className="exam-grid">
        {question}
        <section className="navigator">
          <h3>Danh sách câu hỏi</h3>
          <div className="number-grid">{keys}</div>
          <small>Xanh: đúng · Đỏ: sai hoặc bỏ trống</small>
        </section>
      </div>
    </section>
  );
}
function History() {
  const toolbar = (
    <div className="table-tools">
      <label>
        <select id="history-limit" defaultValue={state.historyLimit} aria-label="Số mục mỗi trang">
          {renderList([10, 20, 50].map((n) => <option key={n}>{n}</option>))}
        </select>{' '}
        mục mỗi trang
      </label>
      <label className="search">
        {icon('search')}
        <input
          id="history-search"
          type="search"
          aria-label="Tìm kiếm lịch sử"
          placeholder="Tìm kiếm…"
          defaultValue={state.historySearch ?? ''}
        />
      </label>
    </div>
  );
  const heading = (
    <div className="stage-head">
      {button('Về trang môn học', 'home', { symbol: 'left' })}
      <div>
        <h1>{state.lesson ? 'Lịch sử Testing' : 'Lịch sử Thi Thử'}</h1>
        <p>
          {state.lesson ? 'Bài ' + state.lesson + ' · ' : ''}
          {state.course?.name ?? ''}
        </p>
      </div>
    </div>
  );
  return (
    <section className="tile stage">
      {heading}
      {toolbar}
      <div id="user-history-results">{historyResults()}</div>
    </section>
  );
}
function historyResults() {
  const term = state.historySearch.trim().toLowerCase();
  const matches = state.history.filter(
    (a) =>
      !term ||
      [fmtDate(a.ended), fmtPercent(a.percent), a.correct + ' / ' + a.wrong, fmtTime(a.duration)]
        .join(' ')
        .toLowerCase()
        .includes(term),
  );
  if (!matches.length)
    return (
      <div className="empty">
        {state.history.length ? 'Không có lượt làm phù hợp.' : 'Bạn chưa có lượt làm nào cho mục này.'}
      </div>
    );
  const pages = Math.ceil(matches.length / state.historyLimit);
  state.historyPage=Math.min(state.historyPage,pages-1);
  const start = state.historyPage * state.historyLimit;
  const list = matches.slice(start, start + state.historyLimit);
  const selected = list.find((a) => a.id === state.selected?.id) || list[0];
  state.selected = selected;
  const pager =
    pages > 1 ? (
      <div className="exercise-footer">
        {button('Trang trước', 'history-page', {
          attrs: { 'data-index': state.historyPage - 1, ...disabled(!state.historyPage) },
        })}
        <span>
          Trang {state.historyPage + 1} / {pages}
        </span>
        {button('Trang sau', 'history-page', {
          attrs: {
            'data-index': state.historyPage + 1,
            ...disabled(state.historyPage + 1 === pages),
          },
        })}
      </div>
    ) : (
      ''
    );
  const detail = (
    <section className="history-result" data-mode={selected.mode} data-passed={selected.percent>=90}>
      <h2>Kết quả lượt làm</h2>
      <p>{fmtDate(selected.ended)}</p>
      <strong className="score">{fmtPercent(selected.percent)}<Companion/></strong>
      {selected.mode === 'testing' ? <b>{selected.percent >= 90 ? 'Qua bài' : 'Chưa đạt'}</b> : ''}
      <div className="result-metrics">
        {resultMetric('Số câu đúng', selected.correct + ' / ' + selected.size)}
        {resultMetric('Số câu sai', selected.wrong + ' / ' + selected.size, 'wrong')}
        {resultMetric('Thời gian', fmtTime(selected.duration))}
      </div>
      <div className="result-actions">{historyActions(selected)}</div>
    </section>
  );
  const rows = renderList(
    list.map((a) => (
      <tr key={a.id}
        tabIndex={0}
        data-action="history-item"
        data-id={a.id}
        aria-current={selected.id === a.id}
        className={selected.id === a.id ? 'selected' : ''}
      >
        <td>{fmtDate(a.ended)}</td>
        <td>{fmtPercent(a.percent)}</td>
        <td>
          {a.correct} / {a.wrong}
        </td>
        <td>{fmtTime(a.duration)}</td>
      </tr>
    )),
  );
  return (
    <div className="exam-grid history-attempts">
      <section className="history-list">
        <h2>Các lượt làm</h2>
        <div className="scroll-table">
          <table>
            <thead>
              <tr>
                <th>Ngày giờ nộp</th>
                <th>Điểm</th>
                <th>Đúng / Sai</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>{rows}</tbody>
          </table>
        </div>
        {pager}
      </section>
      {detail}
    </div>
  );
}
function ReviewOverview() {
  const list = state.home?.wrong ?? [];
  const total = list.reduce((sum, l) => sum + l.total, 0);
  return (
    <section className="tile stage review-stage">
      <div className="stage-head">
        {button('Về trang môn học', 'home', { symbol: 'left' })}
        <div>
          <h1>Ôn câu sai</h1>
          <p>{state.course?.name ?? ''}</p>
        </div>
      </div>
      {total ? (
        <>
          <div className="review-summary">
            <strong>{total} câu cần ôn</strong>
            {button('Ôn tất cả ' + total + ' câu', 'review-lesson', { kind: 'primary' })}
          </div>
          <h2>Theo bài</h2>
          <div className="review-list">
            {renderList(
              list.map((l) => (
                <div>
                  <span className="mini-number">{l.lesson}</span>
                  <strong>Bài {l.lesson}</strong>
                  <span className="pill amber">{l.total} câu sai</span>
                  {button('Ôn bài này', 'review-lesson', {
                    symbol: 'right',
                    attrs: { 'data-lesson': l.lesson },
                  })}
                </div>
              )),
            )}
          </div>
        </>
      ) : (
        <div className="empty">Bạn đã ôn hết các câu sai của môn này.</div>
      )}
    </section>
  );
}
export function choices(
  q: Question,
  selected: number | null | undefined,
  feedback: (Feedback & {showLabels?:boolean}) | null | undefined,
  action: string,
  locked = false,
  onAnswer?: (index:number|null)=>void,
  owner?:object,
) {
  if(hasDeviceChoices(q)) return <DeviceChoices key={action+q.id} q={q} selected={selected}
    correct={feedback?.answer} previous={feedback?.previous} action={action} locked={locked} onAnswer={onAnswer}/>;
  if(q.interaction) return <StructuredAnswer preview={!action} key={action+q.id} q={q} owner={owner} onAnswer={onAnswer} selected={selected} correct={feedback?.answer} locked={locked||Boolean(feedback)}/>;
  return (
    <div key={q.id} className="choices" role="group" aria-label="Câu trả lời">
      <QuestionImage q={q}/>
      {renderList(
        q.options.map((option, i) => {
          const css = feedback
            ? i === feedback.answer
              ? 'correct'
              : i === selected
                ? 'incorrect'
                : ''
            : i === selected
              ? 'picked'
              : '';
          return (
            <button
              key={i}
              type="button"
              className={'choice ' + String(css)}
              data-action={action||undefined}
              onClick={action?undefined:()=>onAnswer?.(i)}
              data-index={i}
              aria-pressed={i === selected}
              {...disabled(locked || Boolean(feedback))}
            >
              <b className="choice-letter">{letter(i)}</b>
              <span className="choice-text">{option ?? ''}</span>
              {feedback?.showLabels&&css
                ? <strong className="choice-result">{i===feedback.answer?(i===selected?'✓ Em chọn đúng':'✓ Đáp án đúng'):'× Em chọn'}</strong>
                : feedback && i === feedback.answer ? icon('check') : ''}
              {feedback?.previous === i ? <small className="pill amber">Lần trước</small> : ''}
            </button>
          );
        }),
      )}
    </div>
  );
}
function feedbackBox(f: Feedback,summary:ReactNode) {
  return (
    <div className={'feedback ' + String(f.correct ? '' : 'incorrect')} role="status">
      {summary??<b>{f.correct ? 'Trả lời đúng!' : 'Chưa đúng'}</b>}
      <p>{f.explanation ?? ''}</p>
      {sourceNote(f.source)}
    </div>
  );
}
function Review({onAnswer}:{onAnswer:(index:number|null)=>void}) {
  const r = state.review;
  if (!r) return null;
  const q = r.items[r.position];
  const result = r.results[r.position],
    feedback = result?.feedback;
  if (!q)
    return (
      <section className="tile stage review-stage">
        <h1>Đã hoàn tất lượt ôn</h1>
        <p>
          {r.results.filter((result) => result.feedback.correct).length} / {r.items.length} câu trả lời đúng
          trong lượt này.
        </p>
        {button('Về trang môn học', 'home', { symbol: 'left', kind: 'primary' })}
      </section>
    );
  const marked = r.marks.has(q.id);
  const answered = r.results.filter(Boolean).length;
  const keys = renderList(
    r.items.map((item, i) => {
      const answer = r.results[i],
        flagged = r.marks.has(item.id);
      const grade = answer ? (answer.feedback.correct ? 'right' : 'wrong') : '';
      const label =
        'Câu ' +
        (i + 1) +
        (answer ? (answer.feedback.correct ? ', đúng' : ', sai') : '') +
        (flagged ? ', đã đánh dấu' : '');
      return (
        <button
          aria-label={label}
          aria-current={i === r.position ? 'step' : 'false'}
          className={
            'number-key ' +
            String(grade) +
            ' ' +
            String(answer ? 'answered' : '') +
            ' ' +
            String(flagged ? 'marked' : '')
          }
          data-action="review-position"
          data-index={i}
        >
          {i + 1}
        </button>
      );
    }),
  );
  const bookmark = button('Đánh dấu', 'review-mark', {
    symbol: 'bookmark',
    kind: marked ? 'bookmark-active' : 'quiet',
    attrs: { 'aria-pressed': marked },
  });
  const question = (
    <section className="exercise">
      <header>
        <b>
          Câu {r.position + 1} / {r.items.length}
        </b>
        {progress(r.position + 1, r.items.length)}
        {bookmark}
      </header>
      <h2>{q.body ?? ''}</h2>
      {choices(q, result?.choice, feedback, 'review-choice',false,onAnswer,r)}
      {feedback ? feedbackBox(feedback,binarySummary(q,result?.choice,feedback.answer)) : ''}
      <div className="exercise-footer">
        {button('Câu trước', 'review-prev', { symbol: 'left', attrs: disabled(!r.position) })}
        {button('Câu tiếp theo', 'review-next', {
          kind: 'primary',
          symbol: 'right',
          attrs: disabled(r.position === r.items.length - 1),
        })}
      </div>
    </section>
  );
  const navigator = (
    <section className="navigator">
      <h3>Danh sách câu hỏi</h3>
      <div className="number-grid">{keys}</div>
      <div className="submit-row">
        <b>
          Đã làm {answered} / {r.items.length} câu
        </b>
        {button('Hoàn tất', 'review-finish', {
          kind: 'primary',
          attrs: disabled(answered < r.items.length || r.saving.size),
        })}
      </div>
    </section>
  );
  return (
    <section className="tile stage review-stage">
      <div className="stage-head">
        {button('Về trang môn học', 'home', { symbol: 'left' })}
        <div>
          <h1>Ôn lại câu sai</h1>
          <p>
            {state.course?.name ?? ''} · {r.items.length} câu cần ôn
          </p>
        </div>
      </div>
      <div className="exam-grid">
        {question}
        {navigator}
      </div>
    </section>
  );
}
function attemptContent(a: AttemptDataUnion,api:Api,onAnswer:(index:number|null)=>void,picker?:React.RefObject<HTMLDialogElement|null>,phone=false,portTitle?:string,side=false) {
  const q = a.questions[a.position];
  const isMarked = (i: number) => pendingMarks.get(i) ?? a.marks.includes(i);
  const answers = a.answers.slice();
  for (const [index, choice] of pendingChoices) answers[index] = choice;
  const chosen = answers[a.position];
  const training = a.mode === 'training';
  const directNotes=!!picker&&training&&a.lesson!=null;
  const notes=training&&a.lesson!=null?<TrainingNotes key={a.id} api={api} course={a.course} lesson={a.lesson}
    position={a.position} questionCount={directNotes?a.size:undefined} portMobile={!!portTitle}/>:null;
  const last = a.position === a.size - 1;
  const feedback =
    training && chosen != null && q.answer !== undefined
      ? { answer: q.answer, explanation: q.explanation, source: q.source, correct: chosen === q.answer }
      : null;
  const answered = answers.filter((v) => v !== null).length;
  const questions = (
    <section className="exercise">
      <header>
        {portTitle?<strong className="port-topic">{icon('book')}{portTitle}</strong>:<b>
          Câu {a.position + 1} / {a.size}
        </b>}
        {!picker&&progress(a.position + 1, a.size)}
        {button(portTitle&&isMarked(a.position)?'Đã đánh dấu':'Đánh dấu', 'bookmark', {
          symbol: picker?'flag':'bookmark',
          kind: isMarked(a.position) ? 'bookmark-active' : 'quiet',
          attrs: { 'aria-pressed': isMarked(a.position) },
        })}
      </header>
      <h2 tabIndex={-1}>{isDevicePuzzle(q)?'Kéo thẻ định nghĩa vào ô phù hợp hoặc chạm vào thẻ rồi chọn ô để ghép.':q.body ?? ''}</h2>
      {choices(q, chosen, feedback, 'choose', training && chosen !== null,onAnswer,a)}
      {feedback ? feedbackBox(feedback,binarySummary(q,chosen,feedback.answer)) : ''}
      <div className="exercise-footer">
        {button(phone?null:'Câu trước', 'position', {
          symbol: 'left',
          attrs: { 'aria-label':'Câu trước','data-index': a.position - 1, ...disabled(!a.position) },
        })}
        {directNotes&&<button aria-label="Ghi chú" className="button note-jump" onClick={()=>{
          const panel=document.getElementById('practice-notes');
          requestAnimationFrame(()=>{
            panel?.querySelector('textarea')?.focus({preventScroll:true});
            panel?.scrollIntoView({block:'start'});
          });
        }}>{icon('edit')} <span>Ghi chú</span></button>}
        {picker&&!side&&<button className="button focus-list" aria-haspopup="dialog" onClick={()=>{
          picker.current?.showModal();
          picker.current?.querySelector<HTMLElement>('[aria-current=step]')?.scrollIntoView({block:'nearest'});
        }}>
          {icon('squares')} {phone?'Danh sách':'Danh sách câu hỏi'}
        </button>}
        {last?button('Nộp bài','submit',{kind:'primary'}):button(picker?'Câu tiếp':'Câu tiếp theo', 'position', {
          kind: 'primary',
          symbol: 'right',
          attrs: { 'data-index': a.position + 1, ...disabled(last) },
        })}
      </div>
    </section>
  );
  const grade = (i: number, item: Question) =>
    training && item.answer !== undefined && answers[i] !== null
      ? answers[i] === item.answer
        ? 'right'
        : 'wrong'
      : '';
  const navigator = (
    <section className="navigator">
      {picker&&!side?<header><h3>Danh sách câu hỏi</h3><button className="button" aria-label="Đóng" onClick={()=>picker.current?.close()}>{icon('cross')}</button></header>:<h3>Danh sách câu hỏi</h3>}
      {isIc3Course(state.courses.find(c=>c.id===state.course?.id))&&<><details className="exam-shortcuts"><summary>Phím tắt</summary><p>← hoặc ↑ để về câu trước. → hoặc ↓ để sang câu tiếp theo.</p></details>
        <label className="check ic3-mark-filter"><input type="checkbox"/> Chỉ xem câu đã đánh dấu</label></>}
      <div className="number-grid">
        {renderList(
          a.questions.map((item, i) => (
            <button key={i}
              aria-label={
                'Câu ' +
                String(i + 1) +
                String(grade(i, item) ? ', ' + (grade(i, item) === 'right' ? 'đúng' : 'sai') : '') +
                String(isMarked(i) ? ', đã đánh dấu' : '')
              }
              aria-current={i === a.position ? 'step' : 'false'}
              className={
                'number-key ' +
                String(grade(i, item)) +
                ' ' +
                String(answers[i] !== null ? 'answered' : '') +
                ' ' +
                String(isMarked(i) ? 'marked' : '')
              }
              data-action="position"
              data-index={i}
            >
              {i + 1}
            </button>
          )),
        )}
      </div>
      <div className="submit-row">
        <b>
          Đã làm {answered} / {a.size} câu
        </b>
      </div>
      {!directNotes&&!side&&notes}
    </section>
  );
  return (
    <div className={'exam-grid'+(directNotes?' practice-grid':'')+(side?' side-questions':'')}>
      {questions}
      {!side&&directNotes&&notes}
      {side?<aside className="attempt-side">{navigator}{notes}</aside>:picker?<dialog className="focus-picker" aria-label="Danh sách câu hỏi" ref={picker}
        onClick={event=>{
          if(event.target===event.currentTarget||(event.target instanceof Element&&event.target.closest('[data-action=position],[data-action=submit]')))event.currentTarget.close();
        }}>{navigator}</dialog>:navigator}
    </div>
  );
}
function timerMarkup() {
  return (
    <span className="timer">
      {icon('clock')}
      <strong id="countdown">--:--</strong>
      <small>Còn lại</small>
    </span>
  );
}
function Attempt({onAnswer,api}:{api:Api;onAnswer:(index:number|null)=>void}) {
  const phone=useContext(PhoneStudy);
  const picker=useRef<HTMLDialogElement>(null);
  const course=state.courses.find(c=>c.id===state.course?.id);
  const ic3=isIc3Course(course);
  const port=phone&&!ic3&&logistics(course);
  const focus=ic3||phone;
  const [wide,setWide]=useState(()=>matchMedia('(min-width:961px)').matches);
  useLayoutEffect(()=>{
    const media=matchMedia('(min-width:961px)');
    const resize=()=>setWide(media.matches);
    media.addEventListener?.('change',resize);
    return ()=>media.removeEventListener?.('change',resize);
  },[]);
  const [full,setFull]=useState(Boolean(document.fullscreenElement));
  const [blocked,setBlocked]=useState(false);
  useLayoutEffect(()=>{
    if(!focus)return;
    const sync=()=>setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange',sync);
    return ()=>{
      document.removeEventListener('fullscreenchange',sync);
      if(document.fullscreenElement===document.documentElement)void document.exitFullscreen().catch(()=>{});
    };
  },[focus]);
  useLayoutEffect(()=>{
    if(!focus)return;
    document.querySelector('.focus-stage')?.scrollIntoView({block:'start'});
  },[focus,state.attempt?.position]);
  const [,refresh]=useReducer((revision:number)=>revision+1,0);
  useLayoutEffect(()=>{
    window.addEventListener('attempt-progress-render',refresh);
    return ()=>window.removeEventListener('attempt-progress-render',refresh);
  },[]);

  const a = state.attempt;
  if (!a) return null;
  if(focus){
    const title=a.mode==='mock'?'Thi thử':(a.mode==='training'?'Training':'Testing')+' · Bài '+a.lesson;
    const answered=a.answers.filter((answer,i)=>(pendingChoices.has(i)?pendingChoices.get(i):answer)!=null).length;
    const topic=port&&a.lesson&&/quản trị kho hàng/i.test(course?.name??'')?warehouseTopics[a.lesson-1]:undefined;
    return <section className="stage focus-stage" data-mode={a.mode}>
      <div className="attempt-bar"><header className="focus-head">
        <button className="button" data-action="close-attempt" title="Quay lại và giữ tiến độ" aria-label="Quay lại và giữ tiến độ">{icon('left')}</button>
        <h1><span>{state.course?.name} · </span>{title}</h1>
        {!port&&a.deadline?timerMarkup():null}
        {document.fullscreenEnabled&&!blocked&&<button className="button" aria-label={full?'Thu nhỏ':'Toàn màn hình'} onClick={async()=>{
          try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
          catch{setBlocked(true);}
        }}>{icon(full?'shrink':'fullscreen')}<span>{full?'Thu nhỏ':'Toàn màn hình'}</span></button>}
      </header>
      {port?<div className="port-quiz-banner"><Companion/>
        <div><strong>Câu {a.position+1} / {a.size}</strong>
          <span>{answered} câu đã làm</span>
          <div className="port-meter">{progress(answered,a.size)}{fmtPercent(100*answered/a.size)}</div>
        </div>
        {a.deadline?timerMarkup():null}
      </div>:<div className="focus-progress">{progress(answered,a.size)}<b>{answered}/{a.size}{!phone&&' câu đã làm'}</b></div>}
      </div>
      {attemptContent(a,api,onAnswer,picker,phone,port?(a.mode==='mock'?'Đề thi thử':topic||'Bài '+a.lesson):undefined,ic3&&wide)}
    </section>;
  }
  const title =
    a.mode === 'mock' ? 'Thi Thử' : (a.mode === 'training' ? 'Training' : 'Testing') + ' · Bài ' + a.lesson;
  return (
    <section className="tile stage">
      <div className="stage-head">
        {button('Về trang môn học', 'close-attempt', { symbol: 'left' })}
        <div>
          <h1>{title}</h1>
          <p>
            {state.course?.name ?? ''} · {a.size} câu
          </p>
        </div>
        {a.deadline ? timerMarkup() : ''}
      </div>
      {attemptContent(a,api,onAnswer)}
    </section>
  );
}

export { Home, Readback, History, ReviewOverview, Review, Attempt };

function CourseUtility({compact,kind,title,summary,children}:{
  compact:boolean;kind:'lessons'|'review'|'exam';title:string;summary:string;children:ReactNode;
}){
  if(!compact)return <section className="tile utility" data-utility={kind}><h2>{title}</h2>{children}</section>;
  return <details className={'tile utility ocean-tool ocean-'+kind}>
    <summary>
      <span aria-hidden="true"/>
      <strong>{kind==='review'?'Ôn câu sai':kind==='exam'?'Thi thử':title}<small>{summary}</small></strong>
    </summary>
    {children}
  </details>;
}
