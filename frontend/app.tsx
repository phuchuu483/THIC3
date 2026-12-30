import type {LoginResponse} from './types';
import {PinDialog} from './pin-dialog';
import {RecoveryAdmin,RecoveryStudent,savedRecovery} from './password-recovery';
import {requestJSON} from './api-response';
import {startUpdates} from './updates';
import {suggestedLogo} from '../course-logos.mjs';
import {choiceCount} from '../answer-code.mjs';
import {takePosition,restoreScroll,type ReloadPosition} from './reload-position';
import {keepDraft,readDraft,restoreDraft,outsideDialog} from './admin-drafts';
import type {SentNotice} from './admin-header-tools';
import type {
  AdminData,
  AdminUser,
  AdminCourse,
  AdminQuestion,
  Table,
  Course,
  Session,
  Thread,
  Conversation,
  AttemptDataUnion,
  CompactProgress,
  FinishedAttempt,
  HistoryItem,
  ReviewData,
  Question,
  Feedback,
  HomeData,
  User,
} from './types';
import type {
  ReactNode,
  Dispatch,
  SetStateAction,
  SyntheticEvent,
  FormEvent,
  MouseEvent as ReactMouseEvent,
} from 'react';
import {
  renderList,
  state,
  icon,
  button,
  actionIcon,
  fullName,fullNameInput,emailInput,
  titleName,
  fmtPercent,
  fmtTime,
  fmtDate,
  dayKey,
  monthKey,
  cssActive,
  resultMetric,
  input,
  passwordInput,
  editFooter,
  courseLabel,
  pendingChoices,
  pendingMarks,
} from './shared';
import { activityLabel, tables, scopedQuestions } from './admin-model';
import { createRef, useContext, useEffect, useRef, useState } from 'react';
import {PhoneStudy,usePhone} from './phone';
import { createRoot } from 'react-dom/client';
import {listenForTeacher} from './teacher-screen';
import { useChatPosition } from './chat-position';
import { flushSync } from 'react-dom';
import { Clock, LiveContent } from './controls';
let signed:typeof import('./signed-in');
let editors:typeof import('./admin-editors');
// Load feature modules before rendering their synchronous dialogs and restoring scroll.
let adminPanels:typeof import('./admin-panels');
let gameShop:typeof import('./game-shop');
async function prepareShop(){
  gameShop ??= await import('./game-shop');
}
declare const __LUMI_STYLES__: {login:string;full:string};
const screenStyle=document.querySelector<HTMLLinkElement>('link[data-href^="/style.css"]');
let activeStyle:Promise<void>|undefined;
function loadStyle(view:'login'|'full'){
  if(!screenStyle)return Promise.resolve();
  const path=__LUMI_STYLES__[view];
  if(screenStyle.getAttribute('href')===path && activeStyle)return activeStyle;
  activeStyle=new Promise<void>((resolve,reject)=>{
    screenStyle.onload=()=>resolve();
    screenStyle.onerror=()=>{
      if(screenStyle.getAttribute('href')===path)screenStyle.href=screenStyle.dataset.href!;
      else reject(new Error('Không tải được giao diện. Hãy thử lại.'));
    };
    screenStyle.href=path;
  });
  return activeStyle;
}
const onLanding=location.pathname==='/'||location.pathname==='/index.html';
const entryStyle=loadStyle(onLanding?'login':'full');
const app = document.querySelector<HTMLElement>('#app')!;
const dialog = document.querySelector<HTMLDialogElement>('#dialog')!;
const notice = document.querySelector<HTMLElement>('#notice')!;
const appRoot = createRoot(app);
const modalRoot = createRoot(dialog);
listenForTeacher();
const inboxContent = createRef<Dispatch<SetStateAction<ReactNode>>>(),
  logContent = createRef<Dispatch<SetStateAction<ReactNode>>>();
let dialogVersion = 0;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
function errorStatus(error: unknown) {
  return error instanceof Error && 'status' in error ? error.status : undefined;
}
// Reuse only recent, already-authorized course reports for navigation.
const courseReports=new Map<number,{owner:number;time:number;home:HomeData}>();
let reportEpoch=0;
function rememberReport(home:HomeData){
  if(state.user)courseReports.set(home.course.id,{owner:state.user.id,time:performance.now(),home});
}
function recentReport(id:number){
  const report=courseReports.get(id);
  if(report && report.owner===state.user?.id && performance.now()-report.time<30000)return report.home;
}
function invalidateReports(){
  reportEpoch++;
  courseReports.clear();
}
const inFlight=new Map<string,Promise<unknown>>();
async function api<T = unknown>(path:string,method='GET',body?:unknown):Promise<T>{
  if(method!=='GET'){
    if(path!=='/session/activity'){inFlight.clear();invalidateReports();}
    return sendRequest<T>(path,method,body);
  }
  if(!/^\/(?:admin\/(?:data|activity|dashboard|alerts|chat-unread|chats|training-notes|online-students)|chat|notices|session|profile|student-rewards|student-catalog|courses)(?:[/?]|$)/.test(path))
    return sendRequest<T>(path);
  const key=state.user?.id+':'+path;
  const pending=inFlight.get(key);
  if(pending)return structuredClone(await pending) as T;
  const request=sendRequest<T>(path);
  inFlight.set(key,request);
  try{return await request}finally{if(inFlight.get(key)===request)inFlight.delete(key)}
}
async function sendRequest<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  if (method !== 'GET' && path!=='/session/activity') preparedRead = null;
  const opts: RequestInit = { method, credentials: 'same-origin' };
  if (body !== undefined) {
    opts.headers = { 'Content-Type': 'application/json' };
    opts.body = JSON.stringify(body);
  }
  const {response,data} = await requestJSON('/api' + path, opts);
  if (response.status === 401 && state.user && path !== '/login') {
    state.user = null;
    if (dialog.open) dialog.close();
    render();
    location.replace('/');
  }
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'Không thể kết nối.';
    throw Object.assign(new Error(message), { status: response.status });
  }
  return data as T;
}
let flashTimer: number;
function flash(message: string, error = false) {
  notice.textContent = message;
  notice.className = error ? 'visible error' : 'visible';
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => (notice.className = ''), 3900);
}
async function perform(action: () => unknown) {
  if (state.busy) return;
  state.busy = true;
  try {
    if (!positionSave || (await positionSave)) await action();
  } catch (error) {
    flash(errorMessage(error), true);
  } finally {
    state.busy = false;
  }
}
function setBackground() {
  const isAdmin = state.admin && state.user;
  document.body.className = isAdmin ? 'admin-theme' : 'study-theme';
}
function calendar() {
  const today = dayKey(new Date());
  const y = state.month.getFullYear(),
    m = state.month.getMonth();
  const count = new Date(y, m + 1, 0).getDate(),
    offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const pad = renderList(Array.from({ length: offset }, () => <span></span>));
  const cells = renderList(
    Array.from({ length: count }, (_, i) => {
      const key = [y, String(m + 1).padStart(2, '0'), String(i + 1).padStart(2, '0')].join('-');
      const note = state.notes[key];
      return (
        <button
          type="button"
          className={
            'day level-' +
            String(state.home?.calendar[key] || 0) +
            String(key === today ? ' today' : '') +
            String(note ? ' has-note' : '')
          }
          data-action="day-note"
          data-day={key}
          aria-label={
            String(i + 1) + '/' + String(m + 1) + '/' + String(y) + String(note ? ', có ghi chú' : '')
          }
          {...(key === today ? { 'aria-current': 'date' } : {})}
        >
          {i + 1}
        </button>
      );
    }),
  );
  return (
    <section className="calendar">
      <div className="calendar-head">
        <strong>{icon('history')} Lịch Training</strong>
        <div>
          {actionIcon('Tháng trước', 'left', 'month', { 'data-delta': '-1' })}
          <b aria-live="polite">
            {m + 1}/{y}
          </b>
          {actionIcon('Tháng sau', 'right', 'month', { 'data-delta': '1' })}
        </div>
      </div>
      <div className="calendar-grid">
        {renderList(['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => <small>{d}</small>))}
        {pad}
        {cells}
      </div>
      <p className="calendar-key">
        <span><i className="level-1" />Một lượt</span>
        <span><i className="level-2" />Từ hai lượt cùng bài</span>
        <span className="note-key">Có ghi chú</span>
      </p>
    </section>
  );
}
function openDayNote(day: string) {
  const title = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' }).format(
    new Date(day + 'T00:00:00Z'),
  );
  const body = state.notes[day] || '';
  openModal(
    title ?? '',
    <form data-form="day-note" data-day={day}>
      <div className="form-stack modal-fields">
        <label>
          Ghi chú của bạn
          <textarea name="body" rows={5} maxLength={2000} defaultValue={body ?? ''} />
        </label>
        <p className="form-error" aria-live="polite"></p>
      </div>
      <div className="dialog-footer">
        {body ? (
          <button type="submit" className="button danger" value="delete">
            Xóa ghi chú
          </button>
        ) : (
          ''
        )}
        <button type="submit" className="button primary" value="save">
          Lưu ghi chú
        </button>
      </div>
    </form>,
  );
}
function mediaButtons() {
  return (
    <div className="media">
      {button('Nhạc: ' + (state.sound ? 'Bật' : 'Tắt'), 'sound', {
        symbol: 'audio',
        kind: state.sound ? 'primary' : 'quiet',
        attrs: { 'aria-pressed': state.sound },
      })}
    </div>
  );
}
function presenceMarkup() {
  return (
    <div className="presence">
      <div>
        <b data-presence="online">{state.presence.online}</b>
        <small>Online</small>
      </div>
      <div>
        <b data-presence="offline">{state.presence.offline}</b>
        <small>Offline</small>
      </div>
    </div>
  );
}
function courseNavigation(destination: 'home' | 'lessons' = 'home') {
  const groups = new Map<number, Course[]>();
  for (const course of state.courses) {
    if (!groups.has(course.major)) groups.set(course.major, []);
    groups.get(course.major)!.push(course);
  }
  return renderList(
    Array.from(groups, ([id, courses]) => {
      const open = !state.foldedMajors.has(id);
      const courseButton = (c: Course, label = c.name) => (
        <button key={c.id} className={'nav-entry' + cssActive(state.course?.id, c.id)} data-action={destination==='lessons'?'course':'student-home'} data-id={c.id}><signed.CourseLogo course={c}/>{label}</button>
      );
      const groups=signed.courseFamilies(courses);
      const links=courses.filter(c=>!signed.familyOf(c)).map(c=>courseButton(c));
      for(const [name,levels] of groups){
        links.push(<details key={'family-'+name} className="spark-levels"><summary>{name}</summary>
          {levels.map(c=>courseButton(c,'Level '+signed.levelOf(c)))}</details>);
      }
      return (
        <section className="nav-major">
          <button
            type="button"
            className="nav-main major-toggle"
            data-action="toggle-major"
            data-id={id}
            aria-expanded={open}
            aria-controls={'major-courses-' + String(id)}
          >
            {courses[0].majorName ?? ''}
            {icon('chevron')}
          </button>
          <div id={'major-courses-' + String(id)} className="course-accordion" inert={!open}><div className="course-accordion-clip">{links}</div></div>
        </section>
      );
    }),
  );
}
function StudentBrand() {
  return <div className="student-brand"><img src="/assets/lumi-192.png" width="44" height="44" alt=""/><div><strong>Lumi</strong></div></div>;
}

function CourseProfileCard({ic3,showWallet}:{ic3:boolean;showWallet:boolean}) {
  const memberTitle=signed.useMemberTitle(state.user?.id);
  const wallet=signed.useWallet()?.data;
  const exp=wallet?.experience;
  const max=exp?.level===100;
  const needed=wallet?.learning?.needed??100,current=wallet?.learning?.current??exp?.progress??0;
  const description=!exp?'Đang tải cấp độ':max?'Cấp 100 · Đã đạt cấp tối đa':
    'Cấp '+exp.level+' · '+current+'/'+needed+' EXP · Còn '+(needed-current)+' EXP để lên cấp '+(exp.level+1);
  return <section className="ic3-identity" aria-label="Tài khoản học tập">
    <strong>
      <img src="/assets/lumi-192.png" alt="" width="40" height="40"/>Lumi
    </strong>
    <p>{ic3?'Học · Luyện · Nhận xu · Chơi':'Học tập · Training · Testing'}</p>
    <button className="ic3-account" data-action="personal-profile" title={titleName()+' · '+description}>
      <signed.StudentAvatar/>
      <span>
        <b>{titleName()}</b>
        <small>{memberTitle||(state.user?.role==='admin'?'Quản trị viên':exp?<signed.RankTag level={exp.level}/>:'Học sinh')}</small>
      </span>
    </button>
    <div className="lumi-xp" data-max={max} role="progressbar" aria-label="Cấp độ người chơi"
      title={description} aria-valuetext={description} aria-valuenow={exp?.progress} aria-busy={!exp}>
      <b>{max?'MAX':exp?'Lv. '+exp.level:'…'}</b>
      <span><i style={{width:(exp?.progress??0)+'%'}}/></span>
    </div>
    {showWallet&&<button className="ic3-balance" data-action="rewards-shop" title="Mở cửa hàng">
      <i aria-hidden="true"/><b>{wallet?wallet.balance.toLocaleString('vi-VN'):'…'} xu</b><span aria-hidden="true">+</span>
    </button>}
  </section>;
}

function AccountMenu({phone=false}:{phone?:boolean}){
  const title=signed.useMemberTitle(state.user?.id);
  const menu=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const close=()=>menu.current?.hidePopover();
    window.addEventListener('resize',close);
    return ()=>window.removeEventListener('resize',close);
  },[]);
  return <>
    <button popoverTarget="lumi-account" className={phone?'ph-avatar':'wh-profile'} aria-label="Menu tài khoản"
      onClick={e=>{
        const rect=e.currentTarget.getBoundingClientRect();
        menu.current!.style.top=rect.bottom+9+'px';
        menu.current!.style.right=Math.max(10,innerWidth-rect.right)+'px';
      }}>
      <signed.StudentAvatar/>{!phone&&<><b>{titleName()}</b>{icon('chevron')}</>}
    </button>
    <div id="lumi-account" popover="auto" ref={menu} onClick={e=>{if((e.target as Element).closest('button'))menu.current?.hidePopover()}}>
      <div><signed.StudentAvatar/><strong>{titleName()}<small>{title||(state.user?.role==='admin'?'Quản trị viên':'Học sinh')}</small></strong></div>
      <button data-action="personal-profile">{icon('user')} Hồ sơ</button>
      <signed.GradebookLink/>
      <button disabled={!state.course} onClick={()=>void openChat(undefined,true).catch(e=>flash(errorMessage(e),true))}>{icon('book')} Ghi chú của em</button>
      <button onClick={()=>document.querySelector<HTMLDialogElement>('.wh-settings .settings-dialog')?.showModal()}>{icon('gear')} Cài đặt</button>
      <button data-action="logout">{icon('logout')} Đăng xuất</button>
    </div>
  </>;
}

function CourseSettings({compact=false}:{compact?:boolean}) {
  const panel=useRef<HTMLDialogElement>(null);
  const pets=!state.admin&&state.user;
  const admin=state.user?.role==='admin';
  return <div className="wh-settings">
    <button className={compact?'ph-settings':'nav-entry'} aria-label="Cài đặt" aria-haspopup="dialog" onClick={()=>panel.current?.showModal()}>
      {icon('gear')} {!compact&&'Cài đặt'}
    </button>
    <dialog className="settings-dialog lumi-prefs" ref={panel} aria-labelledby="settings-title"
      onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close();}}>
      <div>
        <header>
          <h2 id="settings-title">{icon('gear')} Cài đặt</h2>
          <button aria-label="Đóng cài đặt" onClick={()=>panel.current?.close()}>{icon('cross')}</button>
        </header>
        <div className="settings-body">
          <div className="settings-account">
            <div className="settings-user">
              <signed.StudentAvatar/>
              <div><b>{titleName()}</b><small>{admin?'Quản trị viên':'Học viên'}</small></div>
            </div>
            <div className="prefs-section" aria-current="page">{icon('game')} Nhân vật</div>
            <button data-action="sound" role="switch" aria-checked={state.sound}>
              {icon('audio')} Nhạc nền <span aria-hidden="true"/>
            </button>
            {installButton(true)}
            {admin&&<a href="/admin">{icon('shield')} Trang admin</a>}
            <button data-action="logout">{icon('logout')} Đăng xuất</button>
          </div>
          <div className="prefs-content">
            {pets&&<signed.DuoSettings key={pets.id} user={pets.id} close={()=>panel.current?.close()}/>}
          </div>
        </div>
      </div>
    </dialog>
  </div>;
}

function LearningIcon({course}:{course:Course}){
  const level=signed.levelOf(course);
  if(level&&/^[123]$/.test(level)&&/\bIC3\s+Spark\b/i.test(course.name))
    return <span className="learn-spark" data-level={level} aria-hidden="true"/>;
  return level?<span className="learn-level" aria-hidden="true">{level}</span>:<signed.CourseLogo course={course}/>;
}

function Ic3LessonMenu({compact=false}:{compact?:boolean}={}) {
  const panel=useRef<HTMLDialogElement>(null);
  const dragY=useRef<number|null>(null);
  const phone=useContext(PhoneStudy);
  const [visible,setVisible]=useState(false);
  const course=state.courses.find(c=>c.id===state.course?.id);
  return <>
    <button className={phone?'ph-course':'button'} aria-label={phone&&course?'Đổi khóa học, '+course.name:'Đổi khóa học'} aria-haspopup="dialog" onClick={()=>{
      setVisible(true);
      panel.current?.showModal();
      panel.current?.scrollTo(0,0);
    }}>
      {compact?<>⇄ Đổi khóa học</>:phone&&course?<><LearningIcon course={course}/><span><small>Đổi khóa học</small><b>{course.name}</b></span>{icon('chevron')}</>:<>{icon('book')} Đổi khóa học</>}
    </button>
    <dialog className="settings-dialog ic3-course-picker" ref={panel} aria-labelledby="ic3-picker-title"
      onClose={()=>setVisible(false)}
      onClick={event=>{
        if(event.target===event.currentTarget || (event.target instanceof Element &&
          event.target.closest('[data-action="course"],[data-action="student-home"]')))event.currentTarget.close();
      }}>
      <div>
        <header onTouchStart={e=>{dragY.current=phone&&e.touches.length===1?e.touches[0].clientY:null}}
          onTouchEnd={e=>{
            if(dragY.current!==null&&e.changedTouches[0].clientY-dragY.current>65)panel.current?.close();
            dragY.current=null;
          }}>
          <h2 id="ic3-picker-title">{icon('book')} Đổi khóa học</h2>
          <button aria-label="Đóng danh sách khóa học" onClick={()=>panel.current?.close()}>{icon('cross')}</button>
        </header>
        {phone?<div className="learn-sidebar ph-courses"><LearningMenu visible={visible}/></div>:
          <div className="nav-sub">{courseNavigation('lessons')}</div>}
      </div>
    </dialog>
  </>;
}

function LearningGroup({courses,visible,card}:{courses:Course[];visible:boolean;card?:(c:Course,percent:number|undefined,art:ReactNode)=>ReactNode}) {
  const first=courses[0];
  const open=!!card||!state.foldedMajors.has(first.major);
  const [reports,setReports]=useState<HomeData[]>([]);
  const home=state.home;
  const needsReports=courses.some(c=>c.id!==home?.course.id);
  useEffect(()=>{
    if(!open||!needsReports||!visible||reports.length)return;
    const cached=courses.map(c=>recentReport(c.id));
    if(cached.every((h):h is HomeData=>!!h)){setReports(cached);return;}
    const epoch=reportEpoch,owner=state.user?.id;
    let live=true;
    api<{details:HomeData[]}>('/student-catalog?course='+first.id)
      .then(r=>{
        if(!live||owner!==state.user?.id||epoch!==reportEpoch)return;
        r.details.forEach(rememberReport);
        setReports(r.details);
      })
      .catch(()=>{/* Keep course links available when progress is unavailable. */});
    return ()=>{live=false};
  },[open,needsReports,visible,first.id,reports.length]);
  const name=(first.majorName??'').replace(/^logictics$/i,'Logistics');
  const id='learning-major-'+first.major;
  const links=courses.map(c=>{
        const current=c.id===home?.course.id;
        const info=current?home:reports.find(r=>r.course.id===c.id);
        const lessons=info?.lessons??[];
        const percent=lessons.length?Math.floor(100*lessons.filter(l=>l.completed).length/lessons.length):0;
        if(card)return card(c,info?percent:undefined,<LearningIcon course={c}/>);
        const started=lessons.some(l=>l.completed||l.tested||l.practiceAnswered||l.pending.length);
        return <button key={c.id} className={current?"learn-course nav-entry active":"learn-course"} aria-current={current?'true':undefined}
          data-action="course" data-id={c.id} data-mode="overview">
          <LearningIcon course={c}/>
          <span className="learn-label">{c.name}
            {current&&<small>{percent===100?'Đã hoàn thành':'Đang học'}</small>}
          </span>
          {current&&lessons.length>0?<span className="learn-meter"><progress aria-label="Tiến độ hoàn thành" max={100} value={percent}/>{percent}%</span>:
            percent===100?<span className="learn-done" aria-label="Đã hoàn thành">{icon('check')}</span>:
            started?<span className="learn-progress" aria-label={'Đang học · '+percent+'%'} title={'Đã hoàn thành '+percent+'%'} style={{'--done':percent+'%'} as React.CSSProperties}/>:
            <span className="learn-arrow">{icon('chevron')}</span>}
        </button>;
      });
  if(card)return <>{links}</>;
  return <section className="learn-group nav-major">
    <button className="learn-toggle major-toggle" data-action="toggle-major" data-id={first.major} aria-expanded={open} aria-controls={id}>
      {signed.logistics(first)&&!signed.isIc3Course(first)?<i className="learn-container" aria-hidden="true"/>:
        <img alt="" src={'/assets/picker-'+(signed.isIc3Course(first)?'tin-hoc':'khac')+'.png'}/>}
      <span>{name}</span>{icon('chevron')}
    </button>
    <div className="learn-list" id={id} hidden={!open}>
      {links}
    </div>
  </section>;
}

function LearningMenu({visible}:{visible:boolean}){
  const phone=useContext(PhoneStudy);
  const groups=new Map<number,Course[]>();
  for(const c of state.courses){
    if(!groups.has(c.major))groups.set(c.major,[]);
    groups.get(c.major)!.push(c);
  }
  const ordered=Array.from(groups);
  if(phone)ordered.sort(([a],[b])=>Number(b===state.course?.major)-Number(a===state.course?.major));
  return <div className="learn-groups">{ordered.map(([major,courses])=>
    <LearningGroup key={major} visible={visible} courses={courses.sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}))}/>)}</div>;
}

let shareAttempt:number|undefined;
function StudentCommunity(){return <signed.Community onMessage={id=>void openChat(undefined,false,id)} api={api} attempt={shareAttempt}/>}
let profileGift:string|undefined;
function StudentProfile(){
  const user=state.user!;
  return <signed.Profile key={user.id+':'+(profileGift||'')} api={api} user={user} gift={profileGift} onSave={updated=>{
    if(state.user?.id!==user.id)return;
    state.user=updated;
    profileGift=undefined;
    render();
    flash('Đã lưu hồ sơ.');
  }}/>;
}
function Sidebar() {
  const course=state.courses.find(c=>c.id===state.course?.id);
  const dashboard=!state.admin && course && (signed.logistics(course)||signed.isIc3Course(course));
  const navigation=signed.studyNavigation(state.page,!!dashboard&&signed.isIc3Course(course));
  const [learning,setLearning]=useState(navigation.expanded);
  const flags=state.home?.ui?.enabled?state.home.ui.flags:{};
  if(dashboard){
    const ic3=signed.isIc3Course(course);
    const learningActive=ic3?navigation.active:learning&&state.page!=='profile'&&state.page!=='community';
    const port=!ic3&&(state.page==='home'||state.page==='lessons'||state.page==='profile'||state.page==='community');
    const active=state.page==='attempt'?state.attempt?.mode:state.page==='lessons'?state.lessonMode:
      state.page==='shop'&&openGames&&!ic3?'games':state.page==='readback'?'history':state.page;
    const nav=(name:string)=>({className:'nav-entry'+(!ic3&&learning&&name==='home'?'':cssActive(active,name)),'aria-current':active===name?'page' as const:undefined});
    const jump=(id:string)=>perform(async()=>{
      if(matchMedia('(max-width:1050px)').matches)state.collapsed=true;
      if(state.page!=='home')await loadHome(course.id,'home');
      else render();
      requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:'center'}));
    });
    return <aside className="sidebar wh-sidebar learn-sidebar" aria-label="Điều hướng" hidden={state.collapsed}>
      {ic3||port?<CourseProfileCard ic3={ic3} showWallet={ic3&&flags.wallet!==false}/>:<StudentBrand/>}
      <nav>
        <button {...nav('home')} data-action="student-home">{icon('house')} Trang chủ</button>
        {ic3&&!signed.skin(state.home?.ui?.theme?.scene)?
          <button className={'nav-entry'+(navigation.active?' active':'')} aria-current={navigation.active?'page':undefined}
            data-action="course" data-id={course.id} data-mode="overview">{icon('book')} Học tập</button>:
        <details className="learning" open={learning} onToggle={event=>setLearning(event.currentTarget.open)}>
          <summary className={'nav-entry learn-trigger'+(learningActive?' active':'')}
            aria-current={navigation.active?'page':undefined}
            data-action={navigation.enter?'course':undefined} data-id={course.id} data-mode="overview">
            {icon('book')} Học tập
          </summary>
          <LearningMenu visible={learning&&!state.collapsed}/>
        </details>}
        <button {...nav('profile')} data-action="personal-profile">{icon('user')} Hồ sơ cá nhân</button>
        <button {...nav('community')} data-action="community">{icon('group')} Cộng đồng</button>
        {!ic3&&<>
        {!port&&<>
        {flags.training!==false&&<button {...nav('training')} data-action="course" data-id={course.id} data-mode="training">{icon('task')} Training</button>}
        {flags.testing!==false&&<button {...nav('testing')} data-action="course" data-id={course.id} data-mode="testing">{icon('clipboard')} Testing</button>}
        <button {...nav('history')} data-action="course" data-mode="history" data-id={course.id}>{icon('clock')} Lịch sử</button>
        {flags.badges!==false&&<button className="nav-entry" onClick={()=>jump('warehouse-badges')}>{icon('trophy')} Thành tích</button>}
        </>}
        </>}
        {!ic3&&flags.games!==false&&<button {...nav('shop')} data-action="rewards-shop">{icon('store')} Cửa hàng · Lumi Play</button>}
        {ic3&&<button {...nav('shop')} data-action="rewards-shop">{icon('store')} Cửa hàng</button>}
        {!ic3&&flags.stats!==false&&(!state.home?.ui?.enabled||state.home.ui.widgets.includes('stats'))&&
          <button className="nav-entry" onClick={()=>jump('warehouse-stats')}>{icon('chart')} Thống kê</button>}
      </nav>
      <div className="wh-plant" aria-hidden="true"><signed.Companion>{ic3&&<signed.Ic3Art name="laptop"/>}</signed.Companion></div>
      <CourseSettings/>
    </aside>;
  }
  const menu = state.admin ? (
    <>
      <button className={'nav-entry' + cssActive(state.adminTab, 'home')} data-action="admin-tab" data-tab="home" aria-current={state.adminTab === 'home' ? 'page' : undefined}>
        {signed.softIcon('house')} Trang chủ
      </button>
      <div className="admin-course-group">

      <button className="nav-main" data-action="menu" aria-expanded={state.menuOpen} aria-controls="admin-course-submenu">
          {signed.softIcon('book')} Quản lý môn học {icon('chevron')}
        </button>
        <div id="admin-course-submenu" className="course-accordion" inert={!state.menuOpen}>
          <div className="course-accordion-clip">
            <div className="nav-sub">
              {[
                ['majors', 'Tên ngành'],
                ['courses', 'Danh sách môn học'],
                ['questions', 'Câu hỏi'],
              ].map(([t, n]) => (
                <button key={t} className={'nav-entry' + cssActive(state.adminTab, t)} data-action="admin-tab" data-tab={t}>
                  {signed.softIcon(t==='majors'?'layers':t==='courses'?'book':'question')}{n}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <button
        className={'nav-entry' + String(cssActive(state.adminTab, 'users'))}
        data-action="admin-tab"
        data-tab="users"
      >
        {signed.softIcon('group')} Quản lý người dùng
      </button>
      <button className={'nav-entry'+cssActive(state.adminTab,'online')} data-action="admin-tab" data-tab="online">{signed.softIcon('signal')}Tình trạng hoạt động</button>
      <button className={'nav-entry'+cssActive(state.adminTab,'community')} data-action="admin-tab" data-tab="community">{signed.softIcon('group')}Cộng đồng</button>
      {state.user?.examRooms&&<button className={'nav-entry'+cssActive(state.adminTab,'rooms')} data-action="admin-tab" data-tab="rooms">{signed.softIcon('clipboard')} Phòng thi</button>}
      <button className={'nav-entry'+cssActive(state.adminTab,'submissions')} data-action="admin-tab" data-tab="submissions">
        {signed.softIcon('clipboard')} Quản lý bài làm
      </button>
      <button className={'nav-entry' + cssActive(state.adminTab, 'packs')} data-action="admin-tab" data-tab="packs">
        {signed.softIcon('palette')} Gói chủ đề
      </button>
      <button className={'nav-entry'+cssActive(state.adminTab==='achievements'?'shop-manager':state.adminTab,'shop-manager')} data-action="admin-tab" data-tab="shop-manager">
        {signed.softIcon('gift')} Quản lý phần thưởng
      </button>
      <button className={'nav-entry'+cssActive(state.adminTab,'progression')} data-action="admin-tab" data-tab="progression">
        {signed.softIcon('layers')} Điểm &amp; cấp độ
      </button>
      <button className={'nav-entry'+cssActive(state.adminTab,'play')} data-action="admin-tab" data-tab="play">
        <img className="lumi-play-nav" src="/assets/play-pad.webp" alt=""/> Lumi Play
      </button>
      <button
        className={'nav-entry' + String(cssActive(state.adminTab, 'giftcodes'))}
        data-action="admin-tab"
        data-tab="giftcodes"
      >
        {signed.softIcon('ticket')} Gift code
      </button>
      <a className="nav-entry" href="/study">
        {signed.softIcon('studentCap')} Trang người dùng
      </a>
    </>
  ) : (
    <>
      {state.course && <button className={'nav-entry' + (state.page==='home'?' active':'')} data-action="student-home">{icon('house')} Trang chủ</button>}
      <button className="nav-main" data-action="menu" aria-expanded={state.menuOpen}>
        {icon('book')} Khóa học {icon('chevron')}
      </button>
      <div className="course-accordion" inert={!state.menuOpen}>
        <div className="course-accordion-clip">
          <div className="nav-sub">{courseNavigation() || <p className="muted">Chưa được cấp môn học.</p>}</div>
        </div>
      </div>
      <button className={'nav-entry'+(state.page==='profile'?' active':'')} data-action="personal-profile">{icon('user')} Hồ sơ cá nhân</button>
      <button className={'nav-entry'+(state.page==='community'?' active':'')} data-action="community">{icon('group')} Cộng đồng</button>
      <button className={'nav-entry'+(state.page==='shop'?' active':'')} data-action="rewards-shop">{icon('ticket')} Cửa hàng</button>
      {mediaButtons()}
      {state.home?.ui?.flags.calendar !== false && calendar()}
      {state.user?.role === 'admin' ? (
        <a className="nav-entry" href="/admin">
          {icon('shield')} Trang admin
        </a>
      ) : (
        ''
      )}
    </>
  );
  return (
    <aside className="sidebar" aria-label="Điều hướng" {...(state.collapsed ? { hidden: true } : {})}>
      {state.admin && <button type="button" className="admin-brand" aria-label="Lumi · Trang chủ quản trị" data-action="admin-tab" data-tab="home"><img src="/assets/lumi-192.png" alt="" /><div><strong>Lumi</strong><small>Quản trị hệ thống</small></div></button>}
      {!state.admin && <StudentBrand />}
      {!state.admin && <div className="account">
        <signed.StudentAvatar/>
        <div className="student-profile"><small>{state.user?.role === 'admin' ? 'Quản trị viên' : 'Học viên'}</small><b>{titleName()}</b></div>
        {actionIcon('Thông tin cá nhân', 'gear', 'personal-profile')}
        {actionIcon('Đăng xuất', 'logout', 'logout')}
      </div>}
      {!state.admin && <signed.WalletButton/>}
      {!state.admin && presenceMarkup()}
      <nav>{menu}</nav>
      {state.admin && presenceMarkup()}
    </aside>
  );
}
interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}
let installPrompt: InstallEvent | null;
let installedHere = false;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  if ('prompt' in event) installPrompt = event as InstallEvent;
});
window.addEventListener('appinstalled', () => {
  installedHere = true;
  installPrompt = null;
  render();
});
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker
    .register('/sw.js')
    .catch((error) => console.warn('Lumi service worker:', error));
}
function installButton(withLabel=false) {
  if (
    installedHere ||
    (navigator as Navigator & { standalone?: boolean }).standalone ||
    matchMedia('(display-mode: standalone)').matches
  )
    return '';
  if(withLabel)return <button data-action="install-learning">{icon('download')} Cài ứng dụng</button>;
  return actionIcon('Cài Lumi', 'download', 'install-learning');
}
async function installLearning() {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null;
    try {
      await prompt.prompt();
      return;
    } catch {
      // The browser may withdraw the prompt. Keep manual installation available.
    }
  }
  openModal(
    'Cài Lumi',
    <div className="modal-fields">
      <p>
        <b>iPhone hoặc iPad</b>
        <br />
        Mở Lumi trong Safari, chọn Chia sẻ → Thêm vào Màn hình chính. Bật “Mở dưới dạng ứng dụng web” nếu
        có, rồi chọn Thêm.
      </p>
      <p>
        <b>Android</b>
        <br />
        Mở Lumi trong Chrome, nhấn ⋮ → Cài đặt ứng dụng hoặc Thêm vào màn hình chính, rồi xác nhận.
      </p>
      <p>
        <b>Máy tính</b>
        <br />
        Mở trang trong Chrome hoặc Edge và chọn biểu tượng cài đặt trên thanh địa chỉ nếu có.
      </p>
      <p>Cần kết nối Internet để đăng nhập, làm bài và chat.</p>
    </div>,
  );
}
const events = {
  onClick: handleClick,
  onSubmit: handleSubmit,
  onChange: handleChange,
  onInput: handleInput,
  onPointerOver: prepareRead,
  onFocus: prepareRead,
};

function Login() {
  const [recovery,setRecovery]=useState(()=>savedRecovery()!==null);
  const form=useRef<HTMLFormElement>(null);
  const [popup,show]=useState<'pin'|'setup'>();
  const [message,tell]=useState(''),[problem,warn]=useState(''),[busy,lock]=useState(false);
  const [resetPin,reset]=useState(false);
  const timer=useRef<number|undefined>(undefined),sequence=useRef(0),bypass=useRef('');
  const field=(name:string)=>form.current!.elements.namedItem(name) as HTMLInputElement;
  function cancelLookup(){
    window.clearTimeout(timer.current);
    sequence.current++;
  }
  useEffect(()=>()=>cancelLookup(),[]);
  function passwordMode(note='',replacePin=false){
    cancelLookup();
    bypass.current=field('username').value.trim();
    field('password').value='';
    show(undefined);warn('');tell(note);reset(replacePin);
    requestAnimationFrame(()=>form.current?.querySelector<HTMLInputElement>('#sky-password')?.focus());
  }
  async function lookup(advance=false){
    cancelLookup();
    const username=field('username').value.trim(),ticket=sequence.current;
    if(!username||busy||popup||recovery)return;
    if(bypass.current===username||field('password').value){
      if(advance)field('password').focus();
      return;
    }
    try{
      const result=await api<LoginResponse>('/login','POST',{action:'pin-status',username});
      if(ticket!==sequence.current||!form.current||username!==field('username').value.trim()||dialog.open)return;
      if('step' in result&&result.step==='pin'&&!field('password').value){
        warn('');show('pin');
      }else if(advance)field('password').focus();
    }catch{if(advance&&ticket===sequence.current&&form.current)field('password').focus()}
  }
  async function submitLogin(event:FormEvent){
    event.preventDefault();event.stopPropagation();
    if(busy)return;
    cancelLookup();
    const form=event.currentTarget as HTMLFormElement;
    const data=new FormData(form);
    const username=field('username').value.trim(),remember=field('remember').checked;
    const pin=data.getAll('pin').join(''),confirm=data.getAll('confirm').join('');
    function clearRow(name:'pin'|'confirm'){
      const cells=form.querySelectorAll<HTMLInputElement>('input[name="'+name+'"]');
      cells.forEach(cell=>cell.value='');
      cells[0]?.focus();
    }
    if(popup==='setup'&&pin!==confirm){clearRow('confirm');warn('Hai mã PIN chưa khớp. Em hãy nhập lại.');return}
    lock(true);warn('');tell('');
    try{
      const result=await api<LoginResponse>('/login','POST',{username,remember,
        ...(popup==='pin'?{action:'pin',pin}:{action:popup?'set-pin':'password',password:field('password').value,resetPin,pin,confirm})});
      if('step' in result){
        if(result.step==='password'){
          passwordMode(result.remaining===0?'Em đã nhập sai PIN 5 lần. Hãy đăng nhập bằng mật khẩu.':'Hãy đăng nhập bằng mật khẩu.');
        }else if(result.step==='setup')show('setup');
        else {
          warn('Mã PIN chưa đúng. Em còn '+result.remaining+' lần thử.');
          clearRow('pin');
        }
        return;
      }
      if(result.role==='admin')return location.replace('/admin');
      show(undefined);
      history.replaceState(null,'','/study');
      await boot();
    }catch(e){warn(e instanceof Error?e.message:'Không thể đăng nhập. Vui lòng thử lại.')}
    finally{lock(false)}
  }
  function recover(){
    cancelLookup();show(undefined);warn('');tell('');setRecovery(true);
    if(recovery)window.dispatchEvent(new Event('show-recovery'));
  }
  const help=(topic:'help'|'teacher')=>{
    const name=document.querySelector<HTMLInputElement>('[data-form="login"] input[name=username]')?.value.trim();
    const message='Thầy cô ơi, em cần hỗ trợ đăng nhập Lumi'+(name?' với tài khoản '+name:'')+'.';
    openModal(topic==='help'?'Trợ giúp đăng nhập':'Liên hệ giáo viên',
      <div className="sky-guide">
        {topic==='help'&&<><p>Lần đầu, nhập tên tài khoản và mật khẩu thầy cô đã cấp, rồi tạo mã PIN gồm 4 chữ số.</p>
          <p>Lần sau, nhập tên tài khoản rồi dùng PIN. Nếu quên PIN hoặc nhập sai 5 lần, em cần dùng mật khẩu. Trên máy ở trường, hãy bỏ chọn “Ghi nhớ đăng nhập”.</p></>}
        <p>Em có thể gửi lời nhắn này cho thầy cô qua nhóm lớp. Đừng gửi mật khẩu hoặc mã PIN nhé!</p>
        <blockquote>{message}</blockquote>
        <button type="button" onClick={async e=>{
          const btn=e.currentTarget;
          try{await navigator.clipboard.writeText(message);btn.textContent='Đã sao chép'}
          catch{btn.textContent='Hãy chọn lời nhắn để sao chép'}
        }}>Sao chép lời nhắn</button>
      </div>,{type:'sky-guide'});
  };
  return <main className="sky-login" {...events}>
    <header>
      <StudentBrand/>
      {actionIcon(state.sound?'Tắt nhạc':'Bật nhạc','audio','sound',{'aria-pressed':state.sound})}
      <button type="button" onClick={()=>help('help')}><span aria-hidden="true">?</span>Trợ giúp</button>
    </header>
    <div className="sky-intro">
      <h1>Bật sáng tiềm năng</h1>
      <p>Khám phá tri thức cùng Lumi</p>
    </div>
    <form ref={form} className="sky-card" data-form="login" aria-labelledby="sky-title" onSubmit={submitLogin}>
      <div>
        <h2 id="sky-title">Đăng nhập <span aria-hidden="true">👋</span></h2>
        <p>Chào mừng bạn trở lại!</p>
      </div>
      <div>
        <label htmlFor="sky-account">Tên tài khoản</label>
        <div className="sky-field">{icon('user')}
          <input id="sky-account" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Nhập tên tài khoản" required maxLength={48}
            readOnly={busy} onInput={()=>{
              cancelLookup();bypass.current='';reset(false);warn('');tell('');
              timer.current=window.setTimeout(()=>void lookup(),750);
            }} onBlur={()=>void lookup()} onKeyDown={e=>{
              if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();void lookup(true)}
            }}/>
        </div>
      </div>
      <div>
        <label htmlFor="sky-password">Mật khẩu</label>
        <div className="sky-field">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/></svg>
          <input id="sky-password" name="password" type="password" autoComplete="current-password" placeholder="Nhập mật khẩu" required maxLength={128} readOnly={busy} onInput={cancelLookup}/>
          {actionIcon('Hiện mật khẩu','eye','eye')}
        </div>
      </div>
      <div className="sky-options">
        <label><input type="checkbox" name="remember"/> Ghi nhớ đăng nhập</label>
        <button type="button" disabled={busy} onClick={recover}>Quên mật khẩu?</button>
      </div>
      {message&&<p role="status">{message}</p>}
      <p className="form-error" aria-live="polite">{!popup&&problem}</p>
      <button className="sky-submit" type="submit" disabled={busy}>{resetPin?'Đặt lại mã PIN':'Đăng nhập'} {icon('right')}</button>
      <div className="sky-contact">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 14v-2a9 9 0 0 1 18 0v5q0 5-9 5"/><rect x="2" y="12" width="5" height="7" rx="2"/><rect x="17" y="12" width="5" height="7" rx="2"/></svg>
        Cần hỗ trợ? <button type="button" onClick={()=>help('teacher')}>Liên hệ giáo viên</button>
      </div>
    </form>
    {popup&&<PinDialog setup={popup==='setup'} username={field('username').value.trim()} problem={problem}
      busy={busy} submit={submitLogin} password={passwordMode} recover={recover}/>}
    {recovery&&<RecoveryStudent api={api} username={form.current?field('username').value.trim():''}
      close={username=>{
        setRecovery(false);
        if(username){field('username').value=username;passwordMode('Đã đổi mật khẩu. Em hãy đăng nhập bằng mật khẩu mới.');}
      }}/>}
  </main>;
}
const fetchNoticeHistory = () => api<SentNotice[]>('/admin/notices');
function NoticeComposer({ catalog, userId }: { catalog: AdminData; userId?: number }) {
  const draftKey='notice:'+(userId??'group');
  const draft=readDraft(draftKey);
  const [scope, setScope] = useState(String(draft?.get('scope')??'user'));
  const [target, setTarget] = useState(userId ?? Number(draft?.get('recipient')??0));
  const users = catalog.users.filter(user => user.role === 'user');
  const options = scope === 'major' ? catalog.majors : scope === 'course'
    ? catalog.courses.map(course => ({id:course.id, name:courseLabel(course)}))
    : users.map(user => ({id:user.id, name:user.last + ' ' + user.first + ' (' + user.username + ')'}));
  const majorCourses = new Set(catalog.courses.filter(course => course.major === target).map(course => course.id));
  const recipients = users.filter(user => {
    if (scope === 'all') return true;
    if (scope === 'major') return user.grants.some(id => majorCourses.has(id));
    return scope === 'course' ? user.grants.includes(target) : user.id === target;
  }).length;
  return <form data-form="notice" data-draft={draftKey}><div className="notice-fields">
    {userId ? <input type="hidden" name="scope" value="user" /> :
      <fieldset className="notice-scopes"><legend>Phạm vi gửi</legend><div>
        {([['all','Tất cả','group'],['major','Theo ngành','layers'],['course','Theo môn','book'],['user','Theo người dùng','user']]).map(([value,label,symbol]) =>
          <label key={value}><input type="radio" name="scope" value={value} checked={scope===value}
            onChange={() => {setScope(value); setTarget(0);}} />
            <span>{icon(symbol)}{label}{scope===value && <i>{icon('check')}</i>}</span>
          </label>)}
      </div></fieldset>}
    {userId ? <input type="hidden" name="recipient" value={userId} /> : scope !== 'all' &&
      <label>{scope === 'major' ? 'Ngành học' : scope === 'course' ? 'Môn học' : 'Người dùng'}
        <select name="recipient" required value={target || ''} onChange={e => setTarget(Number(e.target.value))}>
          <option value="">Chọn đối tượng nhận…</option>
          {options.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
    <label htmlFor="notice-body">Nội dung thông báo
      <textarea id="notice-body" name="body" rows={4} maxLength={2000} placeholder="Nhập nội dung thông báo…" required />
    </label>
    <p className="form-error" role="alert" />
    </div><footer className="notice-footer">
      <div role="status">{icon('group')}<span><b>{recipients} người nhận</b><small>Dự kiến</small></span></div>

      <button className="button primary" type="submit" disabled={!recipients}>{icon('send')}Gửi thông báo</button>
    </footer>
  </form>;
}
function UserNoticeBell(){
 return <signed.NoticeCenter api={api}
   canNavigate={!state.attempt&&state.page!=='attempt'}/>;
}
function ChatLauncher({ admin, floating, tab=false }: { admin: boolean; floating: boolean; tab?:boolean }) {
  const [unread, setUnread] = useState(0);
  const lastUnread=useRef<number|undefined>(undefined);
  const position=useChatPosition('lumi.chat.'+state.user?.id+'.'+(admin?'admin':'study'),
    !admin&&state.page==='lessons'?state.course?.id:undefined);
  const navButton=useRef<HTMLButtonElement>(null);
  function shake(){
    if(document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches||position.current?.hasAttribute('data-dragging'))return;
    for(const el of [position.current?.querySelector('button'),navButton.current?.querySelector('svg')]){
      el?.animate?.([0,-14,13,-11,9,-6,4,0].map(deg=>({rotate:deg+'deg'})),{duration:600,easing:'ease-out'});
    }
  }
  useEffect(()=>{
    if(!admin)return;
    function inbox(){if(!dialog.open)void openChat().catch(e=>flash(errorMessage(e),true));}
    function onPush(e:MessageEvent){if(e.data?.kind==='open-inbox')inbox();}
    const url=new URL(location.href);
    if(url.searchParams.get('inbox')==='1'){
      url.searchParams.delete('inbox');history.replaceState(history.state,'',url);inbox();
    }
    navigator.serviceWorker?.addEventListener('message',onPush);
    return ()=>navigator.serviceWorker?.removeEventListener('message',onPush);
  },[admin]);
  const pending=signed.usePendingNotes(api,admin);
  const previousPending=useRef<number|undefined>(undefined);
  useEffect(()=>{
    if(pending!==undefined && previousPending.current!==undefined && pending>previousPending.current){
      flash('Có ghi chú Training mới trong Hộp thư người dùng.');
    }
    previousPending.current=pending;
  },[pending]);
  useEffect(() => {
    let request = 0;
    const update = async () => {
      const current = ++request;
      const result = await api<{unread:number;friends?:Record<number,number>}>(admin?'/admin/chat-unread':'/chat/unread?friends=1');
      if (current !== request)return;
      if(admin){
        signed.syncChatBadge(result.unread);
        if(lastUnread.current!==undefined&&result.unread>lastUnread.current&&!dialog.open&&!document.hidden)
          flash('Hộp thư có '+result.unread+' tin nhắn chưa đọc từ học sinh.');

      }
      if(!admin){
        supportUnread=result.unread;
        friendUnread=result.friends??{};
        window.dispatchEvent(new CustomEvent('lumi-support-count',{detail:{supportUnread,friendUnread}}));
      }
      const total=result.unread+Object.values(result.friends??{}).reduce((a,b)=>a+b,0);
      if(lastUnread.current!==undefined&&total>lastUnread.current)shake();
      lastUnread.current=total;
      setUnread(total);
    };
    const updateCount = () => { void update().catch(() => {}); };
    const sync = (reset: boolean) => {
      updateCount();
      void refreshChat(reset).catch((error) => flash(errorMessage(error), true));
    };
    let events:EventSource|undefined,opened=document.hidden,liveChat=false;
    const watch=new MutationObserver(connect);
    watch.observe(dialog,{attributes:true,attributeFilter:['open','class']});
    function connect(){
     if(document.hidden){events?.close();events=undefined;return}
     const live=dialog.open&&dialog.matches('.compact-chat,.spark-chat');
     if(events && liveChat===live)return;
     events?.close();
     liveChat=live;
     events = new EventSource(live?'/api/chat/events?live=1':'/api/chat/events');
      function refreshSubmissions() {
        if(!admin) return;
        window.dispatchEvent(new Event('submissions-refresh'));
      }
      events.onopen = () => {
        if(!opened){opened=true;return}
        inFlight.clear();
        sync(true);
        refreshSubmissions();
        window.dispatchEvent(new Event(admin?'training-notes-refresh':'user-notices-refresh'));
      };
      events.onmessage = (event) => {
        inFlight.clear();
        if(event.data==='friend-chat'||event.data==='friend-read'){
          if(!admin)updateCount();
          return;
        }
        if(event.data==='presence'){window.dispatchEvent(new Event('presence-refresh'));return;}
        if(event.data==='training-notes'){window.dispatchEvent(new Event('training-notes-refresh'));return;}
        if(event.data==='submission'){invalidateReports();refreshSubmissions();return;}
        if (event.data === 'notice') {
          if (!admin) window.dispatchEvent(new Event('user-notices-refresh'));
          return;
        }
        if (admin) window.dispatchEvent(new Event('dashboard-chat-refresh'));
        if (event.data === 'read' && !dialog.querySelector('[data-inbox]')) updateCount();
        else sync(event.data === 'reset');
      };
    }
    connect();
    updateCount();
    window.addEventListener('chat-unread-refresh', updateCount);
    document.addEventListener('visibilitychange', connect);
    return () => {
      request++;
      watch.disconnect();
      events?.close();
      window.removeEventListener('chat-unread-refresh', updateCount);
      document.removeEventListener('visibilitychange', connect);
    };
  }, [admin]);
  const title = admin ? 'Hộp thư người dùng' : 'Tin nhắn';
  const total=unread+(pending??0);
  const description=title+(unread?' · '+unread+' tin nhắn chưa đọc':'')+
    (pending?' · '+pending+' ghi chú Training chờ trả lời':'');
  return <>
  {tab&&<button ref={navButton} className="port-inbox" data-action="chat" aria-haspopup="dialog" aria-label={description}>
    {icon('chat')}Tin nhắn{total>0&&<span aria-hidden>{total>99?'99+':total}</span>}
  </button>}
  <div ref={position} className={'chat-control' + (total ? ' has-unread' : '')}>
    {floating ? <button type="button" className="icon-button" data-action="chat" aria-label={description} title={description} aria-haspopup="dialog">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path fill="white" d="M16 3C8 3 2 8 2 15c0 4 2 7 5 9l-2 6 8-3C23 28 30 23 30 15S23 3 16 3Z"/>
        {[10,16,22].map(x=><circle key={x} cx={x} cy="15" r="1.8"/>)}
      </svg>
    </button> : actionIcon(description, 'chat', 'chat')}
    {total > 0 && <span className="chat-unread-count" aria-hidden="true">{total > 99 ? '99+' : total}</span>}
  </div></>;
}

function PortBalance(){
  const wallet=signed.useWallet()?.data;
  return <span className="port-balance"><img src={signed.thumbnail('/assets/hv-coins.png')} alt="Xu"/>{wallet?wallet.balance.toLocaleString('vi-VN'):'…'}</span>;
}
function CourseHeader({ic3}:{ic3:boolean}){
  const wallet=signed.useWallet()?.data;
  return <div className="wh-header">
    <strong className="wh-path">Trang chủ　›　{state.page==='community'?'Cộng đồng':state.page==='profile'?'Hồ sơ cá nhân':ic3?(state.page==='lessons'?'Học tập':'Tin học quốc tế'):state.page==='lessons'?'Logistics　›　Học tập':'Logistics'}{state.page==='shop'?(openGames?'　›　Trò chơi':'　›　Cửa hàng'):''}</strong>
    {wallet&&<span>🔥 {wallet.streak.current} ngày</span>}
    {ic3&&state.collapsed&&state.home?.ui?.flags.wallet!==false&&<signed.WalletButton/>}
  </div>;
}
function Layout({ children,activityStatus }: { children: ReactNode;activityStatus?:string }) {
  const viewRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{viewRef.current?.scrollTo(0,0);},[state.page,state.course?.id,state.adminTab,openGames]);
  const course = state.courses.find(item => item.id === state.course?.id);
  const ic3=signed.isIc3Course(course);
  const dashboard=ic3||signed.logistics(course);
  const home=!state.admin && state.home?.course.id===state.course?.id ? state.home : null;
  const season=ic3?signed.skin(home?.ui?.theme?.scene):undefined;
  const palette=signed.studyPalette(season,home?.ui?.theme?.color);
  useEffect(()=>{
    if(!dialog.open)return;
    if(dialog.querySelector('.spark-desk'))setChatFestival(season);
    else if(dialog.querySelector('.lumi-messages'))setChatFestival(season==='christmas'?season:undefined);
  },[season]);
  // Refresh only presentation data. loadHome would discard the current attempt.
  useEffect(()=>{
    if(!home)return;
    let live=true, pending=false;
    async function refreshTheme(){
      if(!home || pending || document.hidden || navigator.onLine===false || state.attempt)return;
      pending=true;
      try {
        const {ui}=await api<Pick<HomeData,'ui'>>('/courses/'+home.course.id+'/ui');
        if(live && state.home===home && !state.admin && JSON.stringify(home.ui?.theme)!==JSON.stringify(ui?.theme)){
          courseReports.delete(home.course.id);
          state.home={...home,ui};
          render();
        }
      }catch{/* Retry on the next visible heartbeat. */}
      finally{pending=false}
    }
    const timer=setInterval(refreshTheme,60000);
    document.addEventListener('visibilitychange',refreshTheme);
    window.addEventListener('focus',refreshTheme);
    return ()=>{
      live=false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange',refreshTheme);
      window.removeEventListener('focus',refreshTheme);
    };
  },[home]);
  // Pause decorative scenes only. Exam timers and notifications stay independent.
  useEffect(()=>{
    if(state.admin || !('IntersectionObserver' in window))return;
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)entry.target.toggleAttribute('data-resting', !entry.isIntersecting);
    },{rootMargin:'80px'});
    const scenes=document.querySelectorAll('.port-scene,.ocean-shore,.voy-map,.dock-art,.boo-scene,.tp-hero');
    scenes.forEach(scene=>observer.observe(scene));
    return ()=>{observer.disconnect();scenes.forEach(scene=>scene.removeAttribute('data-resting'));};
  },[home,state.page,season]);
  const mobile=usePhone()&&!state.admin&&!!course;
  const port=mobile&&dashboard&&!ic3&&(state.page==='community'||state.page==='profile'||state.page==='home'||state.page==='lessons'||
    (state.page==='attempt'&&(state.attempt?.mode==='training'||state.attempt?.mode==='testing')));
  const phone=(mobile&&ic3)||port;
  const focus=(ic3||port)&&!state.admin&&state.page==='attempt';
  const mobileScene=phone&&ic3?home?.ui?.theme?.scene:undefined;
  const page=state.page;
  const takingExam=page==='attempt' && state.attempt?.ended===null &&
    (state.attempt.mode==='testing'||state.attempt.mode==='mock');
  return (
    <PhoneStudy.Provider value={phone}>
    {state.admin&&state.user?.role==='admin'&&<RecoveryAdmin api={api}/>}
    <div {...events} data-phone={phone||undefined} data-scene={typeof mobileScene==='string'?'custom':mobileScene}
      style={phone?signed.studyPalette(undefined,home?.ui?.theme?.color):palette} data-kit={!state.admin?signed.kit(home?.ui?.theme?.scene):undefined} data-festival={phone?undefined:season} data-course-theme={!phone&&palette?true:undefined} data-study-page={state.admin ? undefined : state.page} data-study-track={state.admin ? undefined : ic3 ? 'ic3' : dashboard ? 'logistics' : 'general'} className={'layout ' + String(state.collapsed ? 'is-collapsed' : '')}>
      {!focus&&!phone&&<Sidebar key={ic3?state.course?.id+':'+state.page:state.course?.id} />}
      <div className="content" ref={viewRef}>
        {port&&page==='lessons'&&<header className="port-top ph-study">
          <button data-action="student-home" aria-label="Trang chủ">{icon('left')}</button><strong>Học tập</strong>
          <Ic3LessonMenu compact/>
        </header>}
        {phone&&!focus&&!(port&&page==='lessons')&&<header className="ph-head">
          {page==='home'?<strong><img src="/assets/lumi-192.png" alt=""/>Lumi</strong>:<strong>{page==='community'?'Cộng đồng':page==='profile'?'Hồ sơ cá nhân':page==='shop'?openGames?'Trò chơi':'Cửa hàng':'Học tập'}</strong>}
          {port&&(!home?.ui?.enabled||home.ui.flags.wallet!==false)&&<PortBalance/>}
          <UserNoticeBell key={state.user?.id}/>
          <CourseSettings compact/>
          <AccountMenu phone/>
        </header>}
        {!phone&&!focus&&<header className="topbar">
          {actionIcon(state.collapsed ? 'Hiện sidebar' : 'Ẩn sidebar', 'menu', 'sidebar', {
            'aria-expanded': !state.collapsed,
          })}
          {!state.admin&&dashboard&&<CourseHeader ic3={ic3}/>}
          {state.admin ? (
            <>
              <div className="admin-banner-title">
                {state.adminTab==='rooms'?<h1>Phòng thi</h1>:state.adminTab==='play'?<h1>Quản lý Lumi Play</h1>:state.adminTab==='progression'?<h1>Điểm &amp; cấp độ</h1>:state.adminTab==='community'?<h1>Cộng đồng</h1>:state.adminTab==='giftcodes'?<><h1>Quản lý Gift code</h1><p>Trang chủ › Gift code</p></>:['shop-manager','achievements'].includes(state.adminTab)?<h1>Quản lý phần thưởng</h1>:state.adminTab==='questions'?<><h1>Ngân hàng câu hỏi</h1><p>Trang chủ › Câu hỏi</p></>:state.adminTab==='majors'?<><h1>Quản lý ngành học</h1><p>Trang chủ › Tên ngành</p></>:state.adminTab==='courses'?<><h1>Quản lý môn học</h1><p>Trang chủ › Danh sách môn học</p></>:state.adminTab === 'packs' ? <h1>Gói chủ đề</h1> : state.adminTab === 'submissions' ? <h1>Quản lý bài làm</h1> : state.adminTab === 'users' ? <h1>Quản lý người dùng</h1> : state.adminTab === 'online' ? <><h1>Tình trạng hoạt động</h1><p className="activity-sync" data-error={activityStatus==='Không thể cập nhật'}>{activityStatus || 'Đang cập nhật…'}</p></> : state.adminTab==='profile'?<h1>Tài khoản</h1>:<><h1>Tổng quan</h1><p>{new Date().toLocaleDateString('vi-VN',{dateStyle:'full',timeZone:'Asia/Ho_Chi_Minh'})}</p></>}
              </div>
              <signed.AdminHeaderTools api={api} name={titleName()} fetchHistory={fetchNoticeHistory} />
            </>
          ) : (
            <div className="clock-controls">
              {!dashboard&&installButton()}
              <div id="clock" className="clock">
                {<Clock icon={icon('clock')} />}
              </div>
              <UserNoticeBell key={state.user?.id} />
              {!dashboard&&<CourseSettings compact/>}
              <AccountMenu/>
            </div>
          )}
        </header>}
        <main
          id="main-content"
          key={state.admin ? state.adminTab : state.page + ':' + (state.course?.id ?? '')}
        >
          {state.user&&!takingExam&&(state.admin
            ? <signed.RewardProvider key={state.user.id} page="admin"><signed.HomeDuo user={state.user.id}/></signed.RewardProvider>
            : <signed.HomeDuo key={state.user.id} user={state.user.id}/>)}
          {port&&page==='home'&&shopAvailable()&&<button className="button primary" data-action="rewards-shop">🎮 Cửa hàng · Lumi Play</button>}
          {!state.admin&&page==='home'&&course&&shopAvailable()&&<signed.SavingsGoal home/>}
          {children}
        </main>
      </div>
      {phone&&!focus&&course&&<nav className="ph-nav" aria-label="Điều hướng chính">
        <button data-action="student-home" aria-current={page==='home'?'page':undefined}>{icon('house')}Trang chủ</button>
        <button data-action="course" data-id={course.id} aria-current={page!=='home'&&page!=='shop'&&page!=='profile'&&page!=='community'?'page':undefined}>{icon('book')}Học tập</button>
        {port?<ChatLauncher tab admin={false} floating/>:<button data-action="rewards-shop" aria-current={page==='shop'?'page':undefined}>{icon('store')}Cửa hàng</button>}
        <button data-action="personal-profile" aria-current={page==='profile'?'page':undefined}>{icon('user')}Cá nhân</button>
        <button data-action="community" aria-current={page==='community'?'page':undefined}>{icon('group')}Cộng đồng</button>
      </nav>}
      {phone&&!port&&!focus&&<ChatLauncher admin={false} floating/>}
      {!phone&&(state.admin||!dashboard||state.page!=='attempt')&&<ChatLauncher key={String(state.user?.id) + ':' + state.admin} admin={state.admin} floating={dashboard&&!state.admin} />}
    </div>
    </PhoneStudy.Provider>
  );
}
matchMedia('(max-width: 1050px)').addEventListener('change', (event) => {
  if ((!state.admin && state.page!=='shop') || !event.matches || state.collapsed) return;
  if (document.querySelector('.settings-dialog[open]')) return;
  state.collapsed = true;
  if (app.querySelector('.sidebar')) render();
});
function refreshReview(r: ReviewData) {
  if (state.page === 'review' && state.review === r && state.user) render();
}
async function chooseReviewAnswer(choice: number | null) {
  if(choice===null)return;
  const r = state.review;
  if (!r || !state.course) return;
  const q = r.items[r.position];
  if (!q || r.results[r.position] || r.saving.has(q.id)) return;
  r.saving.add(q.id);
  if (Number.isInteger(q.answer))
    r.results[r.position] = { choice, feedback: { ...q, correct: choice === q.answer } };
  refreshReview(r);
  try {
    const feedback = await api<Feedback>('/courses/' + state.course.id + '/review' + r.filter, 'POST', {
      question: q.id,
      choice,
    });
    r.results[r.items.indexOf(q)] = { choice, feedback };
    if(feedback.reward){
      const b=feedback.reward;
      flash('Ôn câu sai · +'+b.coins+' xu · +'+b.xp+' EXP'+(b.level>b.from?' · Lên cấp '+b.level:''));
      window.dispatchEvent(new Event('lumi-profile'));
    }
  } catch (error) {
    const index = r.items.indexOf(q);
    if (errorStatus(error) === 404) {
      const current = r.items[r.position];
      r.items.splice(index, 1);
      r.results.splice(index, 1);
      r.position =
        current === q ? Math.max(0, Math.min(index, r.items.length - 1)) : r.items.indexOf(current);
      flash('Câu này không còn trong danh sách ôn.');
    } else {
      delete r.results[index];
      flash('Chưa lưu được câu trả lời. ' + errorMessage(error), true);
    }
  } finally {
    r.saving.delete(q.id);
    refreshReview(r);
  }
}
function setChatFestival(season:ReturnType<typeof signed.skin>){
  if(season)dialog.dataset.festival=season;
  else delete dialog.dataset.festival;
}

function openModal(
  title: ReactNode,
  content: ReactNode,
  { wide = false, close = 'close-modal', type = '', compactChat = false, sparkChat=false } = {},
) {
  dialog.className = sparkChat ? 'spark-chat' : compactChat ? 'compact-chat' : wide ? 'wide-dialog' : '';
  setChatFestival(sparkChat && signed.isIc3Course(state.courses.find(c=>c.id===state.course?.id)) && state.home?.course.id===state.course?.id ? signed.skin(state.home?.ui?.theme?.scene) : undefined);
  dialog.dataset.type = type;
  const body = (
    <>
      {title!==null&&<header className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        {compactChat && actionIcon('Thu nhỏ', 'minus', close)}
        {sparkChat && <button className="icon-button" aria-label="Phóng to" onClick={e=>{
          const full=dialog.classList.toggle('spark-full');
          e.currentTarget.setAttribute('aria-label',full?'Khôi phục':'Phóng to');
        }}>{icon('expand')}</button>}
        {(!compactChat||sparkChat)&&actionIcon('Đóng', 'cross', close)}
      </header>}
      {content}
    </>
  );
  flushSync(() =>
    modalRoot.render(
      <div className="modal-content" {...events} key={++dialogVersion}>
        {body}
      </div>,
    ),
  );
  const form=dialog.querySelector<HTMLFormElement>('form[data-draft]');
  if(state.admin && form?.dataset.draft)restoreDraft(form.dataset.draft,form);
  if (!dialog.open) dialog.showModal();
}
const chatEmoji = [
  ['😆', 'Vui vẻ'],
  ['🙄', 'Đảo mắt'],
  ['😍', 'Trái tim'],
  ['👍', 'Đồng ý'],
  ['🙏', 'Cảm ơn'],
  ['🎉', 'Chúc mừng'],
  ['🤔', 'Suy nghĩ'],
  ['👋', 'Chào'],
  ['✅', 'Hoàn tất'],
  ['😡', 'Tức giận'],
  ['😱', 'Sợ hãi'],
  ['😢', 'Buồn'],
  ['🤨', 'Khó hiểu'],
];
const friendDrafts=new Map<number,string>();
const chatDrafts=new Map<string,{body:string;note?:number}>();
const chatKey=()=>state.user?.id+':'+state.course?.id;
let lastPeer=0,supportUnread=0;
let friendUnread:Record<number,number>={};
function TeacherThread(){
  useEffect(()=>{void refreshChat(true).catch(e=>flash(errorMessage(e),true))},[]);
  return <section className="lumi-teacher">
    <div className="spark-person"><img src={signed.thumbnail('/assets/admin-profile-avatar.png')} alt=""/>
      <strong>Giáo viên · Quản trị viên<small data-presence="">Đang kết nối…</small></strong>
    </div>
    {chatPanel(undefined,chatDrafts.get('support')?.body,<span/>)}
  </section>;
}
function openChat(owner?: { id: number; name: string }, notes=false, peer=lastPeer) {
  if (state.admin && !owner) {
    openModal(<>{signed.softIcon('mail')}<span>Hộp thư người dùng<small>Tin nhắn và ghi chú Training của học sinh</small></span></>,
      <div data-mail-root=""><LiveContent ref={inboxContent} /></div>, {type:'chat'});
  } else if (owner) {
    openModal('Chat với ' + owner.name, chatPanel(owner), {type:'chat'});
  } else {
    const course=state.courses.find(c=>c.id===state.course?.id);
    const ic3=signed.isIc3Course(course);
    const port=!ic3&&signed.logistics(course);
    if(notes&&state.course){
      const saved=chatDrafts.get(chatKey());
      openModal(<><signed.Ic3Art name="paw"/>Ghi chú của em<small>{state.course.name}</small></>,
        <signed.SparkChat api={api} course={state.course} initial={saved?.note} port={port}>
          {clip=>chatPanel(undefined,saved?.body,clip)}
        </signed.SparkChat>,{type:'chat',compactChat:true,sparkChat:true});
    }else{
      openModal(<>{icon('chat')} Tin nhắn</>,
        <signed.Community api={api} messenger={{peer,unread:supportUnread,friendUnread,drafts:friendDrafts,teacher:<TeacherThread/>,remember:id=>{lastPeer=id}}}/>,
        {type:'chat',compactChat:true,sparkChat:true});
      if(dialog.dataset.festival!=='christmas')setChatFestival(undefined);
      return Promise.resolve();
    }
  }
  return refreshChat();
}

function chatPanel(owner?: {id:number;name:string}, draft = '', clip?:ReactNode) {
  return (
    <div className="chat-panel">
      {owner ? (
        <div className="chat-send chat-controls">
          {!dialog.querySelector('[data-mail-root]') && button('Về hộp thư', 'chat', { symbol: 'left' })}
          <button className="button" type="button" data-action="compose-notice" data-id={owner.id} data-name={owner.name} hidden>Gửi thông báo</button>
          <button
            type="button"
            className="button"
            data-action="chat-permission"
            data-id={owner.id}
            hidden
          ></button>
          {button('Xóa đoạn chat', 'delete-chat', {
            kind: 'danger',
            symbol: 'trash',
            attrs: { 'data-id': owner.id, 'data-name': owner.name ?? '' },
          })}
        </div>
      ) : (
        ''
      )}
      <div
        className="chat-log"
        role="log"
        aria-label="Nội dung trò chuyện"
        data-path={owner ? '/admin/chats/' + owner.id : '/chat'}
        data-owner-name={owner?.name ?? ''}
        data-last="0"
      >
        <LiveContent ref={logContent} />
      </div>
      <p className="muted" role="status" data-chat-status="" hidden>
        Admin đã tắt quyền gửi tin nhắn của bạn.
      </p>
      <form data-form="chat" hidden>
        <label htmlFor="chat-message">Tin nhắn</label>
        {clip}
        <textarea
          aria-label="Tin nhắn"
          id="chat-message"
          onInput={e=>{if(e.currentTarget.closest('.lumi-teacher'))chatDrafts.set('support',{body:e.currentTarget.value})}}
          onKeyDown={e => {
            if (e.defaultPrevented || e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey ||
                e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
            e.preventDefault();
            const input = e.currentTarget;
            if (!e.repeat && input.value.trim() && !input.form?.hidden) input.form?.requestSubmit();
          }}
          defaultValue={draft}
          name="body"
          maxLength={2000}
          rows={2}
          required
          placeholder={owner ? "Nhập nội dung phản hồi…" : "Nhập tin nhắn…"}
        ></textarea>
        <div className="chat-send">
          <button
            type="button"
            className="icon-button"
            data-action="chat-emoji"
            title="Chọn emoji"
            aria-label="Chọn emoji"
            aria-controls="chat-emoji-list"
            aria-expanded="false"
          >
            😊
          </button>
          <p className="form-error" aria-live="polite"></p>
          <button className="button primary" type="submit" aria-label="Gửi tin nhắn">
            {owner ? 'Gửi' : <span aria-label="Gửi tin nhắn" title="Gửi tin nhắn">{icon('send')}</span>}
          </button>
        </div>
        <div id="chat-emoji-list" hidden>
          {clip&&<button type="button" className="spark-cat" data-action="insert-emoji" data-emoji={signed.catSticker} aria-label="Linh vật khen giỏi"><signed.Companion/></button>}
          {renderList(
            chatEmoji.map(([emoji, label]) => (
              <button
                type="button"
                className="icon-button"
                data-action="insert-emoji"
                data-emoji={emoji}
                aria-label={label}
              >
                {emoji}
              </button>
            )),
          )}
        </div>
      </form>
    </div>
  );

}
async function acknowledgeChat(log: HTMLElement) {
  const through = Number(log.dataset.received || 0);
  if (document.hidden || !dialog.open || !log.isConnected || !log.getClientRects().length || through <= Number(log.dataset.read || 0)) return;
  await api(log.dataset.path + '?read=1', 'POST', { through });
  log.dataset.read = String(Math.max(through, Number(log.dataset.read || 0)));
  window.dispatchEvent(new Event('chat-unread-refresh'));
}
let chatRefresh = 0;
async function refreshChat(reset = false, threadOnly = false) {
  if (!dialog.open || dialog.dataset.type !== 'chat') return;
  const request = ++chatRefresh;
  const inbox = dialog.querySelector('[data-mail-root]');
  if (inbox && !threadOnly) {
    const chats = await api<Thread[]>('/admin/chats');
    if (!inbox.isConnected || request !== chatRefresh) return;
    inboxContent.current?.(<adminPanels.AdminInbox api={api} threads={chats} panel={chatPanel}
      refresh={()=>void refreshChat(false,true).catch(error=>flash(errorMessage(error),true))} />);
  }
  const log = dialog.querySelector<HTMLElement>('.chat-log');
  if (!log) return;
  if (reset) log.dataset.reset = 'yes';
  const full = log.dataset.reset === 'yes';
  const { messages, adminName, adminOnline, chatAllowed, canManageChat } = await api<Conversation>(
    log.dataset.path + '?thread=1&after=' + (full ? 0 : log.dataset.last),
  );
  if (!dialog.open || !log.isConnected || request !== chatRefresh) return;
  const toggle = dialog.querySelector<HTMLButtonElement>('[data-action="chat-permission"]');
  if (toggle) {
    const compose = dialog.querySelector<HTMLButtonElement>('[data-action="compose-notice"]');
    if (compose) compose.hidden = !canManageChat;
    toggle.hidden = !canManageChat;
    toggle.dataset.allowed = String(chatAllowed);
    toggle.textContent = chatAllowed ? 'Tắt quyền chat' : 'Cho phép chat';
  }
  const canSend = Boolean(toggle) || chatAllowed;
  dialog.querySelector<HTMLElement>('[data-form="chat"]')!.hidden = !canSend;
  dialog.querySelector<HTMLElement>('[data-chat-status]')!.hidden = canSend;
  if (full) {
    logContent.current?.(null);
    log.dataset.last = '0';
    delete log.dataset.day;
    delete log.dataset.received;
    delete log.dataset.read;
    delete log.dataset.reset;
  }
  const presence = dialog.querySelector<HTMLElement>('[data-presence]');
  if (presence) {
    presence.textContent = adminOnline ? 'Đang hoạt động' : 'Hiện ngoại tuyến';
    presence.dataset.online = String(adminOnline);
    presence.title = adminName || 'Quản trị viên';
  }
  const fresh = messages.filter((m) => m.id > Number(log.dataset.last));
  if (!fresh.length) {
    if (!log.childElementCount) logContent.current?.(<p className="muted">Chưa có tin nhắn.</p>);
    return acknowledgeChat(log);
  }
  const stick = log.scrollHeight - log.clientHeight - log.scrollTop < 50;
  if (log.dataset.last === '0') logContent.current?.(null);
  let previousDay = log.dataset.day;
  const entries = fresh.map((m) => {
    const mine = Boolean(m.reply) === state.admin;
    if (!state.admin) {
      const date = new Date(m.sent);
      const day = dayKey(date);
      const divider = day !== previousDay;
      previousDay = day;
      return <div className="support-entry" key={m.id}>
        {divider && <div className="support-date"><span>{day.split('-').reverse().join('/')}</span></div>}
        <div className={'support-line'+(mine?' outgoing':'')}>
          {mine ? <signed.MemberAvatar className="support-initial" owner={state.user?.id}/>
            : <signed.MemberAvatar owner={m.sender}><img src={signed.thumbnail('/assets/admin-profile-avatar.png')} alt="Quản trị viên"/></signed.MemberAvatar>}
          <div>{dialog.classList.contains('spark-chat')?<signed.SparkMessage body={m.body} courseName={state.course?.name}/>:<p>{m.body}</p>}
            <time dateTime={date.toISOString()}>{date.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'})}{mine && <span title="Đã gửi"> ✓</span>}</time></div>
        </div>
      </div>;
    }
    return <div key={m.id} className={'chat-bubble'+(mine?' mine':'')}>
      <small>{mine ? 'Bạn' : (log.dataset.ownerName ?? '')} · {fmtDate(m.sent)}</small>
      <p>{m.body.replace(signed.catSticker,'')}</p>
      {m.body.includes(signed.catSticker)&&<span className="spark-cat" role="img" aria-label="Linh vật khen giỏi"><signed.Companion/></span>}
    </div>;
  });
  if (previousDay) log.dataset.day = previousDay;
  logContent.current?.((previous) => [
    previous,
    entries,
  ]);
  log.dataset.last = String(fresh[fresh.length - 1].id);
  for (const message of fresh) {
    if (Boolean(message.reply) !== state.admin) log.dataset.received = String(message.id);
  }
  if (stick) log.scrollTop = log.scrollHeight;
  await acknowledgeChat(log);
}
function renderAttempt() {
  const a = state.attempt;
  if (!a) return;
  if (a.ended !== null) return displayResult(a);
  const grid = state.page === 'attempt' && document.querySelector<HTMLElement>('#main-content .exam-grid');
  if (grid) window.dispatchEvent(new Event('attempt-progress-render'));
  else {
    state.page = 'attempt';
    render();
    window.scrollTo(0, 0);
  }
  tick();
}
async function displayResult(a: FinishedAttempt) {
  state.attempt = null;
  state.warning = false;
  state.page = 'home';
  if (state.course) {
    try {
      if (state.course) await loadHome(state.course.id);
    } catch (error) {
      flash(errorMessage(error), true);
      render();
    }
  }
  const course=state.courses.find(c=>c.id===a.course);
  const ui=state.home?.course.id===a.course?state.home.ui:undefined;
  if(course && signed.isIc3Course(course) && (a.mode==='training'||a.mode==='testing')){
    openModal(null,<signed.StudyResult attempt={a} course={course.name} theme={ui?.theme}
      review={ui?.flags.review!==false}/>,{type:'study-result'});
    return;
  }
  const spell=state.home?.course.id===a.course && state.home?.ui?.theme?.scene===signed.HALLOWEEN &&
    signed.isIc3Course(state.courses.find(c=>c.id===a.course)) ? <signed.Spell percent={a.percent}/> : null;
  if (a.mode === 'training') {
    openModal(
      'Training · Bài ' + a.lesson,
      <div className="result">{spell}
        <h3>Đã hoàn thành lượt Training</h3>
        {!a.receipt&&a.xp!=null&&<b>+{a.xp} EXP</b>}<signed.RewardSummary attempt={a}/>
        <strong className="score">{fmtPercent(a.percent)}</strong>
        <p>{a.correct} / {a.size} câu đúng · {a.wrong} câu sai · {fmtTime(a.duration)}</p>
        <div className="result-actions"><button className="quiet" data-action="community" data-id={a.id}>Chia sẻ với lớp</button>{button('Đóng', 'close-modal', { kind: 'primary' })}</div>
      </div>,
    );
    return;
  }
  const pass = a.percent >= 90;
  const message = pass ? 'Òi ơi, ' + titleName() + ' giỏi quá taaa' : 'Chưa đạt, Làm lại nhe';
  openModal(
    a.mode === 'mock' ? 'Kết quả Thi Thử' : 'Kết quả Testing · Bài ' + a.lesson,
    <div className="result">{spell}
      <strong className="score">{fmtPercent(a.percent)}</strong>
      <div className={'result-message ' + String(pass ? 'success' : 'retry')}>
        {message}
        <img src={'/assets/' + String(pass ? 'passed' : 'retry') + '.webp'} alt={''} width="39" height="39" />
      </div>
      {!a.receipt&&!a.rewardPending&&<p><strong>+{a.points.toLocaleString('vi-VN')} điểm</strong>
        {a.correct === a.size && ' · Đúng toàn bộ, nhân đôi điểm và EXP'}
        {a.rate!=null&&a.rate<100&&' · Làm lại '+a.rate+'%'}{a.xp!=null&&' · +'+a.xp+' EXP'}
      </p>}<signed.RewardSummary attempt={a}/>
      <div className="result-metrics">
        {resultMetric('Số câu đúng', a.correct + ' / ' + a.size)}
        {resultMetric('Số câu sai', a.wrong + ' / ' + a.size, 'wrong')}
        {resultMetric('Thời gian làm bài', fmtTime(a.duration))}
      </div>
      <div className="result-actions"><button className="quiet" data-action="community" data-id={a.id}>Chia sẻ với lớp</button>
        {button('Đóng', 'close-modal', { kind: a.wrong ? 'quiet' : 'primary' })}
        {a.wrong && state.home?.ui?.flags.review !== false
          ? button('Ôn lại ' + a.wrong + ' câu sai', 'review-attempt', {
              kind: 'primary',
              attrs: { 'data-id': a.id },
            })
          : ''}
      </div>
    </div>,
    { wide: true },
  );
}
function warnSubmit() {
  if (!state.attempt) return;
  const missing = state.attempt.answers.flatMap((answer,i) => answer === null ? [i] : []);
  if (!missing.length) return submit();
  // The dialog lives outside the themed lesson layout.
  const submitButton=app.querySelector('.focus-head [data-action="submit"]');
  const theme=submitButton && getComputedStyle(submitButton);
  state.warning = true;
  openModal(
    'Bạn chưa làm hết bài',
    <div className="warning">
      <span className="warning-icon">{icon('alert')}</span>
      <p>
        Bạn còn <b>{missing.length} câu</b> chưa hoàn tất.
      </p>
      <p>Chọn số câu để quay lại làm tiếp.</p>
      <div className="missing-questions" role="group" aria-label="Các câu chưa hoàn tất">
        {missing.map(i => <button key={i} type="button" data-action="position" data-index={i}
          aria-label={'Đến câu ' + (i+1)}>{i+1}</button>)}
      </div>
      <p>Nếu tiếp tục nộp, các câu bỏ trống hoặc chưa trả lời đủ sẽ được tính sai.</p>
      <div className="result-actions">
        {button('Quay lại làm bài', 'cancel-submit')}
        <button type="button" className="button primary" data-action="confirm-submit"
          style={theme?{color:theme.color,backgroundColor:theme.backgroundColor,backgroundImage:theme.backgroundImage,
            borderColor:theme.borderColor,boxShadow:theme.boxShadow}:undefined}>Tiếp tục nộp</button>
      </div>
    </div>,
    { close: 'cancel-submit', type: 'warning' },
  );
}
async function submit() {
  return updateAttempt('/submit', 'POST', {});
}
function toggleBookmark() {
  const a = state.attempt;
  if (!a || a.ended || state.busy) return;
  const i = a.position;
  pendingMarks.set(i, !(pendingMarks.get(i) ?? a.marks.includes(i)));
  scheduleProgress(a, i);
}
let positionSave: Promise<boolean> | null = null;
function chooseAnswer(choice: number | null) {
  const a = state.attempt;
  if (!a || state.busy || a.ended) return;
  const index = a.position;
  if (a.mode === 'training' && (a.answers[index] !== null || pendingChoices.has(index))) return;
  if(choice===null && a.mode==='training')return;
  pendingChoices.set(index, choice);
  scheduleProgress(a, a.position);
}
function canAdvanceReview(target:number) {
 const review=state.review;
 if(!review) return true;
 for(let i=review.position;i<target;i++){
  const q=review.items[i];
  if(!q) break;
  const choice=review.results[i]?.choice;
  const issue=signed.draftIssue(review,q) || (choice==null?'Em hãy hoàn tất câu này trước khi tiếp tục.':'');
  if(issue){flash('Câu '+(i+1)+'. '+issue,true);return false;}
 }
 return true;
}
function moveToQuestion(index: number) {
  const a = state.attempt;
  if (
    !a ||
    state.busy ||
    a.ended ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= a.size ||
    a.position === index
  )
    return;
  const previous = a.position;
  a.position = index;
  scheduleProgress(a, previous);
}
function scheduleProgress(a: AttemptDataUnion, previous: number) {
  if (!positionSave) {
    positionSave = saveLatestProgress(a, previous)
      .finally(() => {
        positionSave = null;
      });
  }
  renderAttempt();
}
async function saveLatestProgress(a: AttemptDataUnion, saved: number) {
  try {
    while (a === state.attempt && (saved !== a.position || pendingChoices.size || pendingMarks.size)) {
      const position = a.position;
      const index = pendingChoices.keys().next().value ?? pendingMarks.keys().next().value;
      const choice = index === undefined ? undefined : pendingChoices.get(index),
        mark = index === undefined ? undefined : pendingMarks.get(index);
      const r = await api<AttemptDataUnion | CompactProgress>('/attempts/' + a.id, 'PATCH', {
        position,
        index,
        choice,
        mark,
        started: a.started,
        version: a.version,
        compact: true,
      });
      if (index !== undefined && pendingChoices.get(index) === choice) pendingChoices.delete(index);
      if (index !== undefined && mark !== undefined && pendingMarks.get(index) === mark)
        pendingMarks.delete(index);
      if (r.ended || r.updated) {
        pendingMarks.clear();
        pendingChoices.clear();
        state.attempt = r;
        await renderAttempt();
        if (r.updated) flash('Danh sách câu hỏi đã thay đổi.');
        return false;
      }
      saved = r.position;
      const changed =
        JSON.stringify(r.answers) !== JSON.stringify(a.answers) ||
        JSON.stringify(r.marks) !== JSON.stringify(a.marks);
      Object.assign(a, { answers: r.answers, marks: r.marks });
      if (r.compact) {
        for (const { index, ...feedback } of r.feedback) Object.assign(a.questions[index], feedback);
      } else a.questions = r.questions;
      if (changed || index !== undefined) renderAttempt();
    }
    return true;
  } catch (error) {
    pendingMarks.clear();
    pendingChoices.clear();
    if (a === state.attempt) {
      if (errorStatus(error) === 404 || errorStatus(error) === 410) {
        state.attempt = null;
        state.warning = false;
        if (dialog.open) dialog.close();
        await loadHome(a.course);
      } else {
        a.position = saved;
        try {
          state.attempt = await api<AttemptDataUnion>('/attempts/' + a.id);
        } catch {
          /* Use the last acknowledged position while offline. */
        }
        await renderAttempt();
      }
    }
    flash('Không lưu được thay đổi của bài làm. ' + errorMessage(error), true);
    return false;
  }
}
window.addEventListener('beforeunload', (event) => {
  if (state.user && (positionSave || state.review?.saving?.size)) event.preventDefault();
});
async function updateAttempt(suffix: string, method: string, body: object) {
  const a = state.attempt;
  if (!a) return;
  try {
    const result = await api<AttemptDataUnion | CompactProgress>('/attempts/' + a.id + suffix, method, {
      ...body,
      version: a.version,
      started: a.started,
      compact: method === 'PATCH',
    });
    if (result.compact) {
      for (const { index, ...feedback } of result.feedback) Object.assign(a.questions[index], feedback);
      Object.assign(a, { position: result.position, answers: result.answers, marks: result.marks });
    } else state.attempt = result;
  } catch (error) {
    if (errorStatus(error) !== 404 && errorStatus(error) !== 410) throw error;
    state.attempt = null;
    state.warning = false;
    if (dialog.open) dialog.close();
    if (state.course) await loadHome(state.course.id);
    flash('Lượt làm này không còn khả dụng.');
    return;
  }
  if (state.attempt?.updated) {
    state.warning = false;
    if (dialog.open && dialog.dataset.type === 'warning') dialog.close();
    flash('Danh sách câu hỏi đã thay đổi. Bài làm đã được cập nhật.');
  }
  await renderAttempt();
}
let clockOffset = 0;
async function start(mode: string | undefined, lesson: number | null) {
  if (!state.course) return;
  const sizeInput = mode === 'mock' && document.querySelector<HTMLInputElement>('#mock-size');
  if (sizeInput && !sizeInput.reportValidity()) return;
  const focus=signed.isIc3Course(state.courses.find(c=>c.id===state.course?.id));
  const entering=focus&&document.fullscreenEnabled&&!document.fullscreenElement
    ? document.documentElement.requestFullscreen().then(()=>true,()=>false) : false;
  try {
  const result = await api<AttemptDataUnion>('/attempts', 'POST', {
    course: state.course.id,
    mode,
    lesson,
    size: sizeInput ? sizeInput.valueAsNumber : undefined,
  });
  if (dialog.open && dialog.classList.contains('spark-chat')) dialog.close();
  state.attempt = result;
  rememberStudyLocation();
  clockOffset = result.serverTime - Date.now();
  await renderAttempt();
  } finally {
    if(await entering && state.page!=='attempt' && document.fullscreenElement===document.documentElement)
      await document.exitFullscreen().catch(()=>{});
  }
}
function tick() {
  const a = state.attempt;
  if (!a?.deadline) return;
  const remaining = Math.max(0, Math.ceil((a.deadline - Date.now() - clockOffset) / 1000));
  const timer = document.querySelector<HTMLElement>('#countdown');
  if (timer) {
    timer.textContent = fmtTime(remaining);
    signed.updateCountdownWarning(timer,remaining);
  }
  if (!remaining) perform(submit);
}
async function refreshActivity() {
  const users = state.adminData?.users;
  if (!users || state.adminTab !== 'users' || document.hidden) return;
  const updates = new Map(
    (await api<Pick<AdminUser, 'id' | 'avatar' | 'seen' | 'online' | 'points' | 'coins' | 'streak'>[]>('/admin/activity')).map((u) => [u.id, u]),
  );
  if (users !== state.adminData?.users) return;
  let changed=false;
  for (const user of users) {
    const update = updates.get(user.id);
    if (!update)continue;
    if (Object.entries(update).some(([key,value])=>user[key as keyof AdminUser]!==value))changed=true;
    Object.assign(user,update);
  }
  if (changed && state.adminTab === 'users') render();
}
function coursePreview(item?: AdminCourse) {
  const div = dialog.querySelector<HTMLElement>('#course-preview');
  if (!div) return;
  const size = Number(dialog.querySelector<HTMLInputElement>('[name=size]')?.value);
  if (!Number.isSafeInteger(size) || size < 20 || size > 50) {
    div.textContent = 'Nhập số nguyên từ 20 đến 50 câu mỗi bài.';
    return;
  }
  const total = item?.total || 0;
  const extent = item?.extent || 0;
  const old = item ? Math.ceil(extent / item.size) : 0;
  const next = Math.ceil(extent / size);
  const remainder = extent % size;
  const detail =
    total === extent && total && remainder
      ? (next - 1 > 0 ? next - 1 + ' bài × ' + size + ' câu và ' : '') + '1 bài × ' + remainder + ' câu.'
      : '';
  div.textContent =
    total + ' câu đang mở · ' + (item && old !== next ? old + ' bài → ' : '') + next + ' bài. ' + detail;
}
function resetQuestionList(){
  state.questionAscending=true;
  state.questionLesson=0;
  state.questionType='';
  state.questionStatus='';
  state.tablePage=0;
  state.search='';
  const search=document.querySelector<HTMLInputElement>('#table-search');
  if(search)search.value='';
}
function showNewestQuestions(courseId:number){
  resetQuestionList();
  // New questions are appended to the course, so open their page in ascending order.
  const course=state.adminData?.courses.find(c=>c.id===courseId);
  if(state.questionCourse)state.questionCourse=courseId;
  if(state.questionMajor&&course)state.questionMajor=course.major;
  const before=scopedQuestions().filter(q=>q.course<=courseId).length;
  state.tablePage=Math.floor(before/state.limit);
}
function openBulkQuestions() {
  if (!state.adminData) return;
  const courses = renderList(
    state.adminData.courses.map((c) => <option value={c.id}>{courseLabel(c)}</option>),
  );
  openModal(
    'Thêm hàng loạt câu hỏi',
    <form data-form="bulk-questions" data-draft="bulk-questions">
      <div className="form-stack modal-fields">
        <label>
          Môn học
          <select name="course" required defaultValue={state.questionCourse||undefined}>
            {courses}
          </select>
        </label>
        <editors.BulkInput/>
        <p className="form-error" aria-live="polite"></p>
      </div>
      {editFooter()}
    </form>,
    { wide: true, type: 'edit' },
  );
}
function isTable(tab: unknown): tab is Table {
  return typeof tab === 'string' && Object.hasOwn(tables, tab);
}
function editItem(id: number,copy?:AdminCourse,majorId?:number,questionCopy?:AdminQuestion) {
  const tab = state.adminTab;
  if (!isTable(tab) || !state.adminData) return;
  const t = tables[tab];
  const item = state.adminData[tab].find((x) => x.id === id);
  const draftKey=tab+':'+(questionCopy?'copy-'+questionCopy.id:copy?'copy-'+copy.id:majorId?'add-'+majorId:item?.id??'add');
  const draft=readDraft(draftKey);
  let fields: ReactNode = '';
  if (tab === 'majors')
    fields = <editors.MajorEditor major={state.adminData.majors.find(x=>x.id===id)} api={api} draft={draft}/>;
  else if (tab === 'courses') {
    const item = copy?{...copy,name:copy.name+' (bản sao)',logo:copy.logo||suggestedLogo(copy.name)}:state.adminData.courses.find((x) => x.id === id);
    const sizeField = input('Số câu mỗi bài (20–50)', 'size', item?.size || 20, 'number', {
      required: true,
      min: '20',
      max: '50',
      step: '1',
    });
    const testingField = input(
      'Thời gian Testing (giây/câu)',
      'testingSeconds',
      item?.testing_seconds ?? '',
      'number',
      { min: '1', max: '86400', step: '1', placeholder: '90 giây/câu' },
    );
    const mockField = input('Thời gian thi thử (phút)', 'mockMinutes', item?.mock_minutes ?? 60, 'number', {
      required: true,
      min: '1',
      max: '1440',
      step: '1',
    });
    const majors = state.adminData.majors;
    if (!majors.length) return flash('Hãy thêm ngành trước khi tạo môn học.', true);
    const majorField = (
      <label>
        Tên ngành
        <select name="major" defaultValue={item?.major??majorId} required>
          {renderList(majors.map((m) => <option value={m.id}>{m.name ?? ''}</option>))}
        </select>
      </label>
    );
    fields = (
      <>
        {majorField}
        <signed.LogoPicker course={item} draft={draft} api={api}/>
        {copy&&<small>Chỉ sao chép cấu hình và biểu tượng. Môn mới chưa có câu hỏi hay học viên.</small>}
        <div className="course-fields">
          {sizeField}
          {testingField}
          {mockField}
        </div>
        <p className="feedback" id="course-preview"></p>
      </>
    );
  } else if (tab === 'questions') {
    const item = questionCopy??state.adminData.questions.find((x) => x.id === id);
    if (!state.adminData.courses.length) {
      flash('Hãy thêm môn học trước.', true);
      return;
    }
    fields = (
      <>
        <label>
          Môn học
          <select name="course" defaultValue={item?.course??(state.questionCourse||undefined)}>
            {renderList(state.adminData.courses.map((c) => <option value={c.id}>{courseLabel(c)}</option>))}
          </select>
        </label>
        <p className="muted small">
          {item && !questionCopy ? 'Bài tự động: Bài ' + item.lesson : 'Hệ thống sẽ tự xếp bài sau khi lưu.'}
        </p>
        <label>
          Câu hỏi
          <textarea name="body" required maxLength={4000} rows={2} defaultValue={item?.body ?? ''} />
        </label>
        {questionCopy&&<input type="hidden" name="copyFrom" value={questionCopy.id}/>}
        {state.user?.examRooms&&<label>Nhóm kỹ năng IC3
          <select name="skill" defaultValue={item?.skill??0}>
            {editors.skillNames.map((name,i)=><option key={i} value={i}>{name}</option>)}
          </select>
        </label>}
        <editors.QuestionEditor item={item} draft={draft}/>
        <label>
          Diễn giải đáp án
          <textarea
            name="explanation"
            required
            maxLength={6000}
            rows={2}
            defaultValue={item?.explanation ?? ''}
          />
        </label>
      </>
    );
  } else {
    const item = state.adminData.users.find((x) => x.id === id);
    const field=(symbol:string,control:ReactNode)=>item
      ? <div className="ue-control">{icon(symbol)}{control}</div> : control;
    fields = (
      <>
        {item && <div className="ue-profile">
          <signed.MemberAvatar owner={item.id} src={item.avatar || (item.role==='admin'?'/assets/admin-profile-avatar.png':'/assets/hv-avatar.png')}/>
          <div><strong>{fullName(item)||item.username}</strong>
            <div className="ue-status"><b>{item.role==='admin'?'Quản trị viên':'Học sinh'}</b>{activityLabel(item)}</div>
          </div>
          <div className="ue-date">{signed.softIcon('calendar')}<span>Ngày tạo<b>{fmtDate(item.created)}</b></span></div>
        </div>}
        <div className={item?'ue-fields':'ue-create'}>
          {field('user',fullNameInput(item))}
          {field('mail',emailInput(item?.email))}
          {field('group',input('Tài khoản', 'username', item?.username, 'text', {
            required: true,
            maxLength: 48,
            autoComplete: 'off',
          }))}
          {field('shield',<label>
            Vai trò
            <select name="role" defaultValue={item?.role}>
              <option value="user">Học sinh</option>
              <option value="admin">Quản trị viên</option>
            </select>
          </label>)}
          {item?<><AccountReset student={item.role==='user'}/><BalanceEditor id={item.id}/></>:<>
            {passwordInput('Mật khẩu','password',true)}
            {passwordInput('Nhập lại mật khẩu','confirm',true)}
          </>}
        </div>
        {!item&&<fieldset>
          <legend>Số dư ban đầu</legend>
          <div className="balance-fields">
            {input('Điểm','points',0,'number',{min:0,max:2147483647,step:1,placeholder:'0'})}
            {input('Xu','coins',0,'number',{min:0,max:2147483647,step:1,placeholder:'0'})}
          </div>
          <small className="muted">Để trống sẽ tính là 0. Số dư ban đầu không cộng vào xếp hạng.</small>
        </fieldset>}
        {item ? <UserGrants user={item} courses={state.adminData.courses}/> :
        <fieldset>
          <legend>Quyền truy cập môn học</legend>
          <label className="check grant-all">
            <input type="checkbox" id="grant-all" /> Chọn tất cả
            <small aria-live="polite" id="grant-total" />
          </label>
          <div className="grant-list">
            {renderList(
              state.adminData.courses.map((c) => (
                <label className="check">
                  <input
                    type="checkbox"
                    name="grants"
                    defaultValue={c.id}
                  />{' '}
                  {courseLabel(c)}
                </label>
              )),
            ) || <p>Chưa có môn học.</p>}
          </div>
        </fieldset>}
      </>
    );
  }
  const editingUser=tab==='users' && !!item;
  openModal(
    editingUser ? <>{signed.softIcon('edit')}Chỉnh sửa người dùng</> : questionCopy?'Sao chép câu hỏi':copy?'Sao chép cấu hình môn học':(item ? 'Chỉnh sửa ' : 'Thêm ') + t.name,
    <form className={editingUser?'ue-form':undefined} data-form="admin-item" data-draft={draftKey} data-tab={tab} data-id={item?.id || ''}>
      <div className="form-stack modal-fields">
        {fields}
        <p className="form-error" aria-live="polite"></p>
      </div>
      {editingUser ? <div className="dialog-footer">{button('Hủy','close-modal')}
        <button type="submit" className="button primary">✓　Lưu thay đổi</button>
      </div> : editFooter()}
    </form>,
    { type: 'edit', wide:tab==='questions' },
  );
  if (tab === 'courses') coursePreview(state.adminData.courses.find((x) => x.id === id));

  if (tab === 'users') {
    const form=dialog.querySelector('form')!;
    syncAccountPassword(form);
    syncGrants(form);
  }
}
const balanceLabels = {
  rankPoints: 'Điểm xếp hạng',
  points: 'Điểm hiện tại',
  rankCoins: 'Xu xếp hạng',
  coins: 'Xu hiện tại',
  streak: 'Streak (ngày)',
};
type BalancePermit = {
  before: Record<keyof typeof balanceLabels, number>;
  expires: number;
  signature: string;
};
function AccountReset({student}:{student:boolean}){
  const [preset,select]=useState<'default'|'one'>();
  const [pin,reset]=useState(false);
  return <div className="ue-reset">
    <button type="button" className="button" aria-pressed={!!preset} onClick={()=>select(preset?undefined:'default')}>
      {icon('locked')} Cấp lại mật khẩu
    </button>
    {student&&<button type="button" className="button" disabled={!!preset} aria-pressed={pin||!!preset} onClick={()=>reset(!pin)}>
      {icon('shield')} Reset mã PIN
    </button>}
    {preset&&<>
      <input type="hidden" name="resetPassword" value={preset}/>
      <div className="ue-preset" role="group" aria-label="Mật khẩu cấp lại">
        <span>Mật khẩu</span>
        <button type="button" aria-pressed={preset==='default'} onClick={()=>select('default')}>lumi2026</button>
        <button type="button" aria-pressed={preset==='one'} onClick={()=>select('one')}>1</button>
      </div>
      <small role="status">{preset==='one'&&'Mật khẩu 1 rất dễ đoán. '}Khi lưu, hệ thống sẽ cấp mật khẩu đã chọn và đăng xuất các thiết bị khác.{student&&' Học sinh sẽ tạo lại mã PIN khi đăng nhập.'}</small>
    </>}
    {!preset&&pin&&<>
      <input type="hidden" name="resetPin" value="yes"/>
      <small role="status">Khi lưu, mã PIN cũ sẽ bị xóa. Học sinh dùng mật khẩu hiện tại để đăng nhập và tạo PIN mới.</small>
    </>}
  </div>;
}
function BalanceEditor({id}: {id:number}) {
  const [enabled,setEnabled]=useState(false);
  const [permit,setPermit]=useState<BalancePermit|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const password=useRef<HTMLInputElement>(null);
  async function unlock(){
    const field=password.current;
    if(!field || busy)return;
    if(!field.value){setError('Hãy nhập mật khẩu quản trị viên.');field.focus();return;}
    setBusy(true);
    try{
      const result=await api<BalancePermit>('/admin/users/'+id+'/unlock-balances','POST',{
        enabled,adminPassword:field.value
      });
      setPermit(result);
      setError('');
    }catch(e){
      setError(errorMessage(e));
    }finally{
      field.value='';
      setBusy(false);
    }
  }
  return <fieldset className="balance-editor">
    <label className="check">
      <input type="checkbox" checked={enabled} disabled={busy} onChange={e=>{
        setEnabled(e.target.checked);
        setPermit(null);
        setError('');
      }}/>
      <span className="ue-rewards" aria-hidden="true"><img src="/assets/hook-star.png" alt=""/><img src="/assets/hv-coins.png" alt=""/><img src="/assets/streak-flame.png" alt=""/></span>
      Điều chỉnh điểm, xu và chuỗi học
    </label>
    {enabled && <>
      <p className="balance-caution">Điều này có thể làm mất đi tính công bằng của học sinh, cân nhắc kĩ nhé</p>
      {!permit && <div className="balance-unlock">
        <label>Mật khẩu quản trị viên
          <input ref={password} type="password" autoComplete="current-password" maxLength={128} disabled={busy}
            onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void unlock();}}}/>
        </label>
        <button type="button" className="button primary" disabled={busy} onClick={unlock}>
          {busy?'Đang kiểm tra…':'Mở khóa'}
        </button>
      </div>}
      {error && <small role="alert">{error}</small>}
      {permit && <input type="hidden" name="balancePermit" value={JSON.stringify(permit)}/>}
      <div className="balance-fields">
        {(Object.keys(balanceLabels) as (keyof typeof balanceLabels)[]).map(key=>
          <label key={key}>{balanceLabels[key]}
            <input key={permit?.signature??'locked'} type="number" required min={0} max={2147483647} step={1}
              placeholder="Đang khóa" disabled={!permit} name={key} defaultValue={permit?.before[key]}/>
          </label>)}
      </div>
      {permit && <small>Nhập số mới rồi bấm Lưu trong vòng 5 phút. Bỏ chọn để hủy điều chỉnh.</small>}
    </>}
  </fieldset>;
}
function UserGrants({user,courses}:{user:AdminUser;courses:AdminData['courses']}) {
  const [query,setQuery]=useState('');
  const [page,setPage]=useState(0);
  const normalize=(text:string)=>text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();
  const term=normalize(query);
  const results=courses.filter(course=>normalize(courseLabel(course)).includes(term));
  const visible=new Set(results.slice(page*4,page*4+4).map(c=>c.id));
  const pages=Math.ceil(results.length/4);
  return <section className="ue-access" aria-label="Quyền truy cập môn học">
    <h3>{signed.softIcon('shield')}Quyền truy cập môn học</h3>
    <label className="check grant-all" title="Áp dụng cho tất cả môn, kể cả các trang khác">
      <input type="checkbox" id="grant-all"/> Chọn tất cả
      <small aria-live="polite" id="grant-total"/>
    </label>
    {courses.length>4 && <div className="ue-search">
      <input type="search" aria-label="Tìm môn học" placeholder="Tìm môn học hoặc ngành" value={query}
        onKeyDown={e=>{if(e.key==='Enter')e.preventDefault();}}
        onChange={e=>{setQuery(e.target.value);setPage(0);}}/>
      <button className="icon-button" type="button" aria-label="Trang môn trước" disabled={!page} onClick={()=>setPage(page-1)}>{icon('left')}</button>
      <span aria-live="polite">{pages?page+1:0}/{pages}</span>
      <button className="icon-button" type="button" aria-label="Trang môn sau" disabled={page+1>=pages} onClick={()=>setPage(page+1)}>{icon('right')}</button>
    </div>}
    {/* Keep every checkbox mounted so FormData and syncGrants include other pages. */}
    {courses.map(c=><label key={c.id} className="ue-course" hidden={!visible.has(c.id)}>
      {visible.has(c.id)&&<signed.CourseLogo course={c}/>}
      <span><small>{c.majorName}</small>{c.name}</span>
      <input type="checkbox" name="grants" value={c.id} defaultChecked={user.grants.includes(c.id)}/>
    </label>)}
    {user.role==='admin'&&<small>Quản trị viên luôn có quyền truy cập tất cả môn học.</small>}
    {!results.length&&<p>{courses.length?'Không tìm thấy môn học.':'Chưa có môn học.'}</p>}
  </section>;
}
function syncGrants(form:HTMLFormElement,selectAll?:boolean) {
  const master=form.querySelector<HTMLInputElement>('#grant-all')!;
  const boxes=form.querySelectorAll<HTMLInputElement>('input[name=grants]');
  let selected=0;
  for(const box of boxes){
    if(selectAll!==undefined)box.checked=selectAll;
    if(box.checked)selected++;
  }
  master.disabled=!boxes.length;
  master.checked=selected>0&&selected===boxes.length;
  master.indeterminate=selected>0&&selected<boxes.length;
  form.querySelector('#grant-total')!.textContent=selected+' / '+boxes.length+' môn';
}
function syncAccountPassword(form: HTMLFormElement) {
  const admin=form.querySelector<HTMLSelectElement>('[name=role]')!.value==='admin';
  for(const input of form.querySelectorAll<HTMLInputElement>('input[name=password],input[name=confirm]')){
    input.minLength=1;
    if(admin){
      input.pattern='1|.{8,}';
      input.title='Dùng ít nhất 8 ký tự hoặc nhập 1.';
    }else{
      input.removeAttribute('pattern');input.removeAttribute('title');
    }
  }
}
function promptDelete(id: number) {
  if (!state.adminData || !isTable(state.adminTab)) return;
  const row = state.adminData[state.adminTab].find((x) => x.id === id);
  if (!row) return;
  if(state.adminTab==='majors'){
    const total=state.adminData.courses.filter(c=>c.major===id).length;
    if(total)return flash('Ngành này còn '+total+' môn học. Hãy chuyển các môn sang ngành khác trước khi xóa.',true);
  }
  openModal(
    'Xác nhận xóa',
    <div className="warning">
      <p>
        {state.adminTab === 'majors' ? (
          <>
            Xóa ngành <b>{'name' in row ? row.name : ''}</b>?
          </>
        ) : state.adminTab === 'users' ? (
          <>
            Xóa vĩnh viễn tài khoản <b>{'username' in row ? row.username : ''}</b> cùng toàn bộ bài đang làm,
            lịch sử kết quả, câu sai, tin nhắn và quyền truy cập môn học? Thao tác này không thể hoàn tác.
          </>
        ) : state.adminTab === 'questions' ? (
          <>
            Xóa vĩnh viễn câu hỏi <b>{'body' in row ? row.body : ''}</b> khỏi ngân hàng câu hỏi?
          </>
        ) : (
          <>
            Xóa vĩnh viễn môn <b>{'name' in row ? row.name : ''}</b> cùng toàn bộ câu hỏi, bài đang làm, lịch
            sử kết quả, câu sai và quyền truy cập môn này của mọi tài khoản? Thao tác này không thể hoàn tác.
          </>
        )}
      </p>
      <div className="result-actions">
        {button('Đóng', 'close-modal')}
        {button('Xóa', 'delete-confirm', { kind: 'danger', attrs: { 'data-id': id } })}
      </div>
    </div>,
  );
}
let audio: AudioContext,
  musicInterval: number,
  chordIndex = 0;
function playChord() {
  const progression = [
    [48, 55, 60, 64, 67],
    [45, 52, 57, 60, 64],
    [41, 48, 53, 57, 60],
    [43, 50, 55, 59, 62],
  ];
  progression[chordIndex++ % progression.length].forEach((n, i) => {
    const time = audio.currentTime + i * 0.45;
    const note = audio.createOscillator();
    const gain = audio.createGain();
    note.type = i % 2 ? 'sine' : 'triangle';
    note.frequency.value = 440 * 2 ** ((n - 69) / 12);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.025, time + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 3.7);
    note.connect(gain).connect(audio.destination);
    note.start(time);
    note.stop(time + 3.8);
  });
}
async function toggleSound() {
  if (state.sound) {
    clearInterval(musicInterval);
    await audio.suspend();
  } else {
    audio ||= new AudioContext();
    await audio.resume();
    playChord();
    musicInterval = setInterval(playChord, 4200);
  }
  state.sound = !state.sound;
  refreshMedia();
}
function refreshMedia() {
  setBackground();
  render();
}
function newActivityTab(){
 return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
}
let activityTab=newActivityTab(),lastInteraction=Date.now();
let activityQueue=Promise.resolve(),activityVersion=0;
function reportAttempt(attempt:number|null,changed=false){
 const tab=activityTab, version=++activityVersion;
 activityQueue=activityQueue.then(async()=>{
   if(version!==activityVersion || tab!==activityTab)return;
   await api('/session/activity','POST',{tab,attempt,changed,idleMs:Math.max(0,Date.now()-lastInteraction)});}).catch(()=>{});
}
function StudentCatalog() {
  return <signed.Catalog key={state.course?.id} details={catalogDetails} levels={showSparkLevels}/>;
}
function Learning() {
 const [activityStatus,setActivityStatus]=useState('');
 const accountId=state.user?.id;
 const viewing=state.page==='attempt'?state.attempt?.id??null:null;
 useEffect(()=>{
  if(!accountId)return;
  let away=false;
  if(!document.hidden)lastInteraction=Date.now();
  const interact=()=>{
   if(document.hidden||away)return;
   const now=Date.now(),resume=now-lastInteraction>=70000;
   lastInteraction=now;
   if(resume){last=now;reportAttempt(viewing)}
  };
  const inputs=['pointerdown','pointermove','keydown','wheel','touchstart','focus'];
  for(const event of inputs)window.addEventListener(event,interact,{passive:true});
  document.addEventListener('visibilitychange',interact);
  let last=Date.now();
  const report=()=>{
   const now=Date.now();
   if(away||now-last<(document.hidden?39000:19000))return;
   last=now;reportAttempt(viewing);
  };
  const restore=()=>{
   if(!away)return;
   away=false;
   lastInteraction=Date.now();
   activityTab=newActivityTab();
   reportAttempt(viewing,true);
  };
  const leave=()=>{
   away=true;activityVersion++;
   const body=new Blob([JSON.stringify({tab:activityTab,attempt:null,closed:true})],{type:'application/json'});
   if(!navigator.sendBeacon?.('/api/session/activity',body)){
    void fetch('/api/session/activity',{method:'POST',body,keepalive:true}).catch(()=>{});
   }
  };
  reportAttempt(viewing,true);
  const timer=setInterval(report,20000);
  document.addEventListener('visibilitychange',report);
  window.addEventListener('pagehide',leave);
  window.addEventListener('pageshow',restore);
  return ()=>{
   clearInterval(timer);
   for(const event of inputs)window.removeEventListener(event,interact);
   document.removeEventListener('visibilitychange',interact);
   document.removeEventListener('visibilitychange',report);
   window.removeEventListener('pagehide',leave);
   window.removeEventListener('pageshow',restore);
  };
 },[accountId,viewing]);
  if (!state.user) return <Login />;
  if (state.admin)
    return (
      <Layout activityStatus={activityStatus}>
        {state.adminTab==='rooms'?<signed.ExamAdmin api={api}/>:state.adminTab==='play'?<adminPanels.PlayAdmin api={api}/>:state.adminTab==='progression'?<adminPanels.Progression api={api}/>:state.adminTab==='community'?<signed.Community api={api} admin/>:state.adminTab === 'shop-manager' || state.adminTab === 'achievements' ? <adminPanels.ShopManager users={state.adminData?.users} key={state.adminTab} api={api} awards={state.adminTab==='achievements'} courses={state.adminData?.courses}/> : state.adminTab === 'online' ? <adminPanels.OnlineStudents api={api} courses={state.adminData?.courses ?? []} onSync={setActivityStatus}/> : state.adminTab === 'submissions' && state.adminData ? <adminPanels.SubmissionManager api={api} courses={state.adminData.courses} users={state.adminData.users} /> : state.adminTab === 'giftcodes' && state.adminData ? (
          <adminPanels.GiftCodes
            gifts={state.adminData.giftcodes}
            users={state.adminData.users}
            api={api}
            flash={flash}
            refresh={loadAdmin}
          />
        ) : (
          state.adminData && state.adminTab === 'packs' ? <adminPanels.ThemeStudio majors={state.adminData.majors} courses={state.adminData.courses} api={api} flash={flash}/> : <adminPanels.AdminView api={api} key={state.adminTab}/>
        )}
      </Layout>
    );
  const views = {
    community: StudentCommunity, profile: StudentProfile,
    shop: ShopPage,
    home: signed.Home,
    catalog: StudentCatalog,
    lessons: signed.ExerciseList,
    history: signed.History,
    readback: signed.Readback,
    reviewOverview: signed.ReviewOverview,
    review: signed.Review,
    attempt: signed.Attempt,
  };
  const Page = views[state.page];
  return (
    <><signed.ExamStudent key={state.user.id} api={api} user={state.user}/><signed.RewardProvider key={state.user.id} course={state.course?.id} page={state.page}><Layout>
      <Page coursePicker={state.page==='lessons'&&state.home&&!signed.skin(state.home.ui?.theme?.scene)&&signed.isIc3Course(state.courses.find(c=>c.id===state.course?.id))?
        <signed.CourseShelf key={state.user.id} user={state.user.id} courses={state.courses} selected={state.home.course.id}
          group={(courses,card)=><LearningGroup key={courses[0].major} courses={courses} visible card={card}/>}/>:<Ic3LessonMenu/>} api={api} onAnswer={state.page==="review"?chooseReviewAnswer:chooseAnswer}/>
    </Layout></signed.RewardProvider></>
  );
}
function render() {
  setBackground();
  flushSync(() => {if(state.user)signed.syncCompanion();appRoot.render(<Learning />)});
}
function rememberStudyLocation() {
  if(state.page!=='profile')profileGift=undefined;
  const a = state.attempt;
  history.replaceState(
    { study: { landing:courseLanding, page:state.page, games:state.page==='shop'&&openGames, levels:showSparkLevels, user: state.user?.id, course: state.course?.id, attempt: a?.id, started: a?.started } },
    '',
  );
}
function shopAvailable(){
 const course=state.courses.find(c=>c.id===state.course?.id);
 return !signed.logistics(course)||signed.isIc3Course(course)||!state.home?.ui?.enabled||state.home.ui.flags.games!==false;
}
let openGames=false;
function ShopPage(){
 const course=state.courses.find(c=>c.id===state.course?.id);
 const play=<gameShop.Play api={api} onFinish={()=>{
  flash('Giờ giải lao kết thúc. Cùng học tiếp nhé!');
  if(course)void perform(()=>loadHome(course.id,'home',true));
 }}/>;
 if(course&&signed.logistics(course)&&!signed.isIc3Course(course))return <div className="port-store"><button className="button" data-action="student-home">← Trang chủ</button><gameShop.Shop play={play}/></div>;
 return openGames&&course&&signed.isIc3Course(course)&&signed.levelOf(course)==='3' ? <gameShop.GameCenter play={play}/> : <gameShop.Shop play={play} key={String(openGames)} games={openGames} spark={!!course && signed.isIc3Course(course) && signed.levelOf(course)==='3'}/>;
}
let catalogDetails: HomeData[] = [];
let showSparkLevels = false;
let courseLanding: 'home'|'lessons' = 'home';
async function openCatalog(id:number, levels:boolean) {
  const result=await api<{courses:Course[];selected:number|null;details:HomeData[]}>('/student-catalog?course='+id);
  state.courses=result.courses;
  catalogDetails=result.details;
  result.details.forEach(rememberReport);
  const selected=result.details.find(h=>h.course.id===result.selected);
  state.home=selected??null;
  state.course=selected?.course??null;
  showSparkLevels=levels && id===result.selected;
  state.attempt=null;
  state.page='catalog';
  rememberStudyLocation();
  render();
  window.scrollTo(0,0);
}
async function loadHome(id: number, landing=courseLanding, navigate=false) {
  const cached=navigate && recentReport(id);
  try {
    state.home = cached || await api<HomeData>('/courses/' + id);
    if(!cached)rememberReport(state.home);
    state.course = state.home.course;
  } catch (error) {
    if (errorStatus(error) !== 404) throw error;
    state.courses = await api<Course[]>('/courses');
    state.course = null;
    state.home = null;
  }
  state.attempt = null;
  courseLanding = state.home ? landing : 'home';
  state.page = courseLanding;
  rememberStudyLocation();
  render();
}
function syncQuestionCourse(id:number) {
  const course=state.adminData?.courses.find(c=>c.id===id);
  state.questionCourse=course?.id??0;
  if(course)state.questionMajor=course.major;
  if(!course||(state.questionLesson&&!scopedQuestions().some(q=>q.lesson===state.questionLesson)))state.questionLesson=0;
}
async function ensureQuestions(){
  const catalog=state.adminData;
  if(!catalog||catalog.questionCount===undefined)return;
  const questions=await api<AdminQuestion[]>('/admin/data?section=questions');
  if(catalog!==state.adminData)throw Error('Dữ liệu đã thay đổi. Hãy mở lại ngân hàng câu hỏi.');
  catalog.questions=questions;
  delete catalog.questionCount;
}
async function loadAdmin(saved?:ReloadPosition) {
  const endpoint=(saved?.adminTab??state.adminTab)==='questions'?'/admin/data':'/admin/data?section=summary';
  [state.adminData,adminPanels,editors] = await Promise.all([api<AdminData>(endpoint),import('./admin-panels'),import('./admin-editors')]);
  state.tablePage = saved?.tablePage??(state.adminTab==='questions'?state.tablePage:0);
  if(saved && (isTable(saved.adminTab)||['home','profile','community','online','rooms','submissions','achievements','shop-manager','packs','giftcodes','progression','play'].includes(saved.adminTab))){
    state.adminTab=saved.adminTab;
    state.search=saved.search;
    state.limit=saved.limit;
    state.questionMajor=state.adminData.majors.some(m=>m.id===saved.questionMajor)?saved.questionMajor:0;
    state.questionStatus=['0','1'].includes(saved.questionStatus)?saved.questionStatus:'';
    state.questionAscending=saved.slotAscending!==false;
    if(saved.adminTab==='questions'&&saved.slotAscending===undefined)state.tablePage=0;
    state.questionCourse=saved.questionCourse;
    state.questionLesson=saved.questionLesson??0;
    state.questionType=Object.hasOwn(editors.questionTypes,saved.questionType)?saved.questionType:'';
  }
  if(!state.adminData.majors.some(m=>m.id===state.questionMajor))state.questionMajor=0;
  syncQuestionCourse(state.questionCourse);
  render();
}
async function loadHistory(lesson: number, mode?: string, saved?:ReloadPosition) {
  state.lesson = mode === 'mock' ? null : lesson;
  state.history = await openRead<HistoryItem[]>(historyPath(lesson, mode));
  state.historyPage=saved?.historyPage??0;
  state.historyLimit=saved?.historyLimit??10;
  state.historySearch=saved?.historySearch??'';
  state.selected=state.history.find(a=>a.id===saved?.selected && a.started===saved.started)??state.history[0];
  state.page = 'history';
  if(!saved)render();
}
async function openReview(filter: string) {
  if (!state.course) return;
  const items = await openRead<Question[]>('/courses/' + state.course.id + '/review' + filter);
  if (dialog.open) dialog.close();
  state.review = { items, filter, position: 0, results: [], marks: new Set(), saving: new Set() };
  state.page = 'review';
  render();
}
async function resumeStudy(saved:ReloadPosition){
  if(saved.page==='shop'){
    if(shopAvailable()&&matchMedia('(max-width:1050px)').matches)state.collapsed=true;
    state.page=shopAvailable()?'shop':'home';
    rememberStudyLocation();
    render();
    return true;
  }
  if(!state.course)return false;
  if(saved.page==='history'||saved.page==='readback'){
    await loadHistory(saved.lesson??0,saved.lesson===null?'mock':'testing',saved);
    const selected=state.selected;
    if(selected && selected.id===saved.selected && selected.started===saved.started && saved.page==='readback'){
      const a=await api<AttemptDataUnion>('/attempts/'+selected.id);
      if(a.ended && a.started===selected.started && a.course===state.course.id){
        const indices=a.questions.map((_,i)=>i).filter(i=>!saved.readBookmarks||a.marks.includes(i));
        if(indices.length){
          state.readback=a;
          state.readBookmarks=saved.readBookmarks;
          state.readIndices=indices;
          state.readIndex=indices.includes(saved.readIndex)?saved.readIndex:indices[0];
          state.page='readback';
        }
      }
    }
  }else if(saved.page==='reviewOverview'){
    state.page='reviewOverview';
  }else if(saved.page==='review' && saved.review){
    const previous=saved.review;
    await openReview(previous.filter);
    const review=state.review!;
    const choices=new Map(previous.choices.map(c=>[c.id,c.choice]));
    review.marks=new Set(previous.marks);
    for(const [i,q] of review.items.entries()){
      const choice=choices.get(q.id);
      if(choice!==undefined && q.answer!==undefined && Number.isSafeInteger(choice)&&choice>=0&&choice<choiceCount(q)){
        review.results[i]={choice,feedback:{...q,correct:choice===q.answer}};
      }
    }
    review.position=Math.max(0,review.items.findIndex(q=>q.id===previous.id));
  }else return false;
  render();
  return true;
}
async function boot() {
  profileGift=undefined;
  const study = location.pathname === '/study' || location.pathname === '/study/';
  const saved = study ? history.state?.study : null;
  const params = new URLSearchParams({ study: '1', notesMonth: monthKey(state.month) });
  if (saved?.course && saved.user) {
    params.set('course', saved.course);
    params.set('owner', saved.user);
  }
  if(location.pathname==='/' || location.pathname==='/index.html'){
    // Start the login background in parallel with the session request.
    const src='/assets/lumi-login-sky.webp';
    if(!document.querySelector('link[data-login-art]')){
      const hint=document.createElement('link');
      hint.dataset.loginArt='true';
      hint.rel='preload';hint.as='image';hint.href=src;
      document.head.append(hint);
    }
  }
  const data = await api<Session>('/session' + (study ? '?' + params : ''));
  if(data.user && location.pathname!=='/' && location.pathname!=='/index.html'){
    [signed]=await Promise.all([import('./signed-in'),loadStyle('full')]);
  }
  state.notes = data.notes || {};
  state.user = data.user;
  if (!data.user) {
    await entryStyle;
    state.admin = false;
    return render();
  }
  state.presence = data.presence;
  if (location.pathname === '/' || location.pathname === '/index.html') {
    location.replace(state.user?.role === 'admin' ? '/admin' : '/study');
    return;
  }
  if (state.admin && state.user?.role === 'admin') {
    const position=takePosition();
    await loadAdmin(position);
    if(position)restoreScroll(position);
    return;
  }
  state.admin = false;
  state.collapsed = false;
  if (data.courses) {
    state.courses = data.courses;
    invalidateReports();
    state.home = data.home ?? null;
    if(state.home)rememberReport(state.home);
    state.course = data.home?.course || null;
    openGames=shopAvailable()&&!!(saved?.user===data.user.id && saved?.course===state.course?.id && saved?.page==='shop' && saved.games);
    const position=takePosition();
    if((position?.page==='shop'||saved?.page==='shop') && shopAvailable())await prepareShop();
    try{
      if(position && position.month!==monthKey(state.month)){
        const [year,month]=position.month.split('-').map(Number);
        state.month=new Date(year,month-1,1);
        state.notes=await api<Record<string,string>>('/calendar-notes?month='+monthKey(state.month));
      }
      if(position && !saved?.attempt){
        courseLanding=saved?.landing==='lessons'?'lessons':'home';
        if(await resumeStudy(position))return;
      }
      if(saved?.user===data.user.id && state.course && saved.course===state.course.id){
        courseLanding=saved.landing==='lessons'?'lessons':'home';
        if(saved.attempt){
          const a=await api<AttemptDataUnion>('/attempts/'+saved.attempt);
          if(a.course===saved.course && a.started===saved.started && !a.ended){
            state.attempt=a;
            clockOffset=a.serverTime-Date.now();
            return renderAttempt();
          }
        }else if(saved.page==='catalog'){
          return await openCatalog(state.course.id,!!saved.levels);
        }else if(saved.page==='community'||saved.page==='lessons'||saved.page==='shop'||saved.page==='profile'){
          if(saved.page==='shop'&&shopAvailable()&&matchMedia('(max-width:1050px)').matches)state.collapsed=true;
          state.page=saved.page==='shop'&&!shopAvailable()?'home':saved.page;
        }
      }
      rememberStudyLocation();
      render();
    }catch(error){
      const status=errorStatus(error);
      if(status!==403 && status!==404 && status!==410)throw error;
      state.page='home';
      rememberStudyLocation();
      render();
    }finally{
      if(position&&state.page===position.page)restoreScroll(position);
    }
    if(state.home||!state.courses.length)return;
  }
  state.courses = await api<Course[]>('/courses');
  if (state.courses.length) return loadHome(state.courses[0].id);
  render();
}
async function handleAction(action: string | undefined, element: HTMLElement) {
  const id = Number(element.dataset.id);
  const index = Number(element.dataset.index);
  const lesson = Number(element.dataset.lesson);
  switch (action) {
    case 'install-learning':
      return installLearning();
    case 'eye': {
      const field = element.parentElement?.querySelector('input');
      if (!field) return;
      field.type = field.type === 'password' ? 'text' : 'password';
      element.title = field.type === 'password' ? 'Hiện mật khẩu' : 'Ẩn mật khẩu';
      element.setAttribute('aria-label', element.title);
      break;
    }
    case 'sound':
      return toggleSound();
    case 'logout':
      chatDrafts.clear();friendDrafts.clear();lastPeer=0;supportUnread=0;friendUnread={};
      await api('/logout', 'POST', {});
      signed.syncChatBadge(0);
      location.replace('/');
      break;
    case 'community':
      if(state.admin||state.attempt||state.page==='attempt')return flash('Hãy hoàn tất bài làm trước khi mở Cộng đồng.');
      if(dialog.open)dialog.close();
      shareAttempt=id||undefined;
      state.page='community';
      if(matchMedia('(max-width:720px)').matches)state.collapsed=true;
      rememberStudyLocation();render();window.scrollTo(0,0);return;
    case 'personal-profile': {
      const u = state.user;
      if (!u) return;
      if(!state.admin){
        document.querySelector<HTMLDialogElement>('.settings-dialog[open]')?.close();
        if(state.attempt||state.page==='attempt'){
          flash('Hãy kết thúc bài làm trước khi mở hồ sơ.');
          return;
        }
        profileGift=element.dataset.frame;
        state.page='profile';
        if(matchMedia('(max-width:720px)').matches)state.collapsed=true;
        rememberStudyLocation();
        render();
        window.scrollTo(0,0);
        return;
      }
      const fields = (
        <>
          {fullNameInput(u)}
          {emailInput(u.email)}
          {input('Tên tài khoản', 'username', u.username, 'text', {
            required: true,
            maxLength: 48,
            autoComplete: 'username',
          })}
        </>
      );
      openModal(
        'Thông tin cá nhân',
        <form data-form="personal-profile" data-draft={state.admin?"personal-profile":undefined}>
          <div className="form-stack modal-fields">
            {fields}
            <label className="check">
              <input type="checkbox" id="profile-change" name="change" /> Đổi mật khẩu
            </label>
            <fieldset id="profile-password" disabled>
              {passwordInput('Mật khẩu mới', 'password', true)}
              {passwordInput('Nhập lại mật khẩu', 'confirm', true)}
            </fieldset>
            <p className="form-error" aria-live="polite"></p>
          </div>
          {editFooter()}
        </form>,
      );
      break;
    }
    case 'sidebar':
      state.collapsed = !state.collapsed;
      render();
      break;
    case 'toggle-major': {
      const open = state.foldedMajors.has(id);
      if (open) state.foldedMajors.delete(id);
      else state.foldedMajors.add(id);
      render();
      break;
    }
    case 'menu':
      state.menuOpen = !state.menuOpen;
      render();
      break;
    case 'month': {
      const next = new Date(
        state.month.getFullYear(),
        state.month.getMonth() + Number(element.dataset.delta),
        1,
      );
      state.notes = await api<Record<string, string>>('/calendar-notes?month=' + monthKey(next));
      state.month = next;
      render();
      break;
    }
    case 'day-note':
      return openDayNote(element.dataset.day!);
    case 'catalog':
    case 'levels':
      return openCatalog(id,action==='levels');
    case 'rewards-shop':
      if(!shopAvailable())return;
      await prepareShop();
      openGames=element.dataset.games==='true';
      state.attempt=null;
      if(matchMedia('(max-width:1050px)').matches)state.collapsed=true;
      state.page='shop';
      rememberStudyLocation();
      render();
      window.scrollTo(0,0);
      return;
    case 'student-home':
      if(Number.isSafeInteger(id)&&id>0)return loadHome(id,'home',true);
      return state.course ? loadHome(state.course.id,'home',true) : undefined;
    case 'lesson-tab':
    case 'course':
      if(element.closest('.lumi-messages'))dialog.close();
      if(action==='course'&&element.closest('.port-mobile,.ph-nav')&&state.user&&signed.logistics(state.courses.find(c=>c.id===id)))
        state.roadmapSelection=element.dataset.portLesson?{user:state.user.id,course:id,lesson:Number(element.dataset.portLesson)}:undefined;
      state.lessonMode=element.dataset.mode==='history'?'history':element.dataset.mode==='testing'?'testing':
        element.dataset.mode==='training'?'training':'overview';
      if(action==='lesson-tab'||(state.page==='lessons'&&id===state.course?.id))return render();
      await loadHome(id,'lessons',true);
      window.scrollTo(0,0);
      return;
    case 'home':
      return state.course ? loadHome(state.course.id) : undefined;
    case 'dashboard-add':
    case 'admin-tab':
      const tab = element.dataset.tab;
      if (!isTable(tab) && tab !== 'achievements' && tab !== 'shop-manager' && tab !== 'community' && tab !== 'online' && tab !== 'rooms' && tab !== 'submissions' && tab !== 'play' && tab !== 'progression' && tab !== 'giftcodes' && tab !== 'profile' && tab !== 'packs' && tab !== 'home') return;
      state.courseMajor=tab==='courses'?Number(element.dataset.major)||0:undefined;
      if(tab==='questions'){await ensureQuestions();state.questionAscending=true;}
      if(['majors','courses','questions'].includes(tab))state.menuOpen=true;
      state.adminTab = tab;
      state.search = '';
      state.tablePage = 0;
      if (matchMedia('(max-width:1050px)').matches) state.collapsed = true;
      render();
      if (element.dataset.action === 'dashboard-add') editItem(0,undefined,Number(element.dataset.major)||undefined);
      else if (state.adminTab === 'users') void refreshActivity().catch(error=>flash(errorMessage(error),true));
      break;
    case 'clear-question-filters':
      state.questionMajor=0;
      state.questionCourse=0;
      resetQuestionList();
      render();
      break;
    case 'question-page':
      state.tablePage=Number(element.dataset.page);
      render();break;
    case 'question-status':
      state.questionStatus=element.dataset.status==='1'?'1':element.dataset.status==='0'?'0':'';
      state.tablePage=0;render();break;
    case 'preview-question':
    case 'copy-question': {
      const q=state.adminData?.questions.find(q=>q.id===id);
      if(!q)return;
      if(action==='copy-question')editItem(0,undefined,undefined,q);
      else {
        const questions=editors.filterBank(scopedQuestions());
        const initial=questions.findIndex(item=>item.id===id);
        if(initial<0)return;
        openModal(null,<editors.QuestionPreview questions={questions} initial={initial} ascending={state.questionAscending}/>,
          {wide:true,type:'question-preview'});
      }
      break;
    }
    case 'question-batch':
    case 'confirm-question-batch': {
      const ids=element.dataset.ids?.split(',').map(Number);
      const operation=element.dataset.operation;
      if(!ids?.length||!operation)return;
      const label=operation==='delete'?'Xóa':operation==='open'?'Mở':'Khóa';
      if(action==='question-batch'){
        return openModal(label+' '+ids.length+' câu hỏi',<div className="warning">
          <p>{label} các câu hỏi có STT {element.dataset.numbers}?</p>
          {operation==='delete'&&<p>Các câu đã chọn sẽ bị xóa khỏi ngân hàng và bài đang làm. Bài đang làm không còn câu nào cũng sẽ bị xóa. Thao tác này không thể hoàn tác.</p>}
          <div className="dialog-footer">{button('Hủy','close-modal')}
            {button(label+' '+ids.length+' câu hỏi','confirm-question-batch',{kind:operation==='delete'?'danger':'primary',
              attrs:{'data-ids':ids.join(','),'data-operation':operation}})}</div>
        </div>);
      }
      await api('/admin/questions/batch','POST',{ids,operation});
      dialog.close();
      await loadAdmin();
      flash('Đã '+label.toLowerCase()+' '+ids.length+' câu hỏi.');
      break;
    }
    case 'question-sort':
      state.questionAscending=!state.questionAscending;
      state.tablePage=0;
      render();
      break;
    case 'table-page':
      state.tablePage += Number(element.dataset.delta);
      render();
      break;
    case 'studio-add-major':
      state.adminTab='majors'; render(); editItem(0); break;
    case 'studio-add-course':
      state.adminTab='courses'; render(); editItem(0); break;
    case 'course-questions':
      await ensureQuestions();
      resetQuestionList();
      syncQuestionCourse(id);
      state.adminTab='questions';
      render();
      return;
    case 'copy-course': {
      const source=state.adminData?.courses.find(c=>c.id===id);
      if(source)editItem(0,source);
      return;
    }
    case 'add-item':
    case 'edit-item':
      editItem(id);
      break;
    case 'bulk-add':
      return openBulkQuestions();
    case 'confirm-lock':
    case 'toggle-status': {
      const table = state.adminTab;
      if (!state.adminData || !isTable(table) || table === 'majors') return;
      const row = state.adminData[table].find((item) => item.id === id);
      if (!row) return;
      if (table==='users') {
        if (id===state.user?.id || !('username' in row)) return;
        if (row.active && action!=='confirm-lock') {
          return openModal('Xác nhận khóa tài khoản',<div className="warning">
            <p>Khóa tài khoản <b>{row.username}</b>? Người dùng sẽ không thể đăng nhập cho đến khi tài khoản được mở lại.</p>
            <div className="dialog-footer">
              {button('Hủy','close-modal')}
              {button('Khóa tài khoản','confirm-lock',{kind:'danger',attrs:{'data-id':id}})}
            </div>
          </div>);
        }
        if (action==='confirm-lock' && !row.active) return dialog.close();
      }
      const status = await api<{ active: number }>('/admin/' + table + '/' + id, 'PATCH', {
        active: !row.active,
      });
      if (action==='confirm-lock') dialog.close();
      row.active = status.active;
      const tableData = document.querySelector<HTMLElement>('#table-data');
      render();
      tableData
        ?.querySelector<HTMLButtonElement>('[data-action=toggle-status][data-id="' + id + '"]')
        ?.focus({ preventScroll: true });
      flash(row.active ? 'Đã mở mục.' : 'Đã khóa mục.');
      break;
    }
    case 'delete-item':
      promptDelete(id);
      break;
    case 'delete-confirm': {
      const tab = state.adminTab;
      await api('/admin/' + tab + '/' + id, 'DELETE', {});
      dialog.close();
      await loadAdmin();
      flash(
        tab === 'majors'
          ? 'Đã xóa ngành.'
          : tab === 'users'
            ? 'Đã xóa tài khoản và dữ liệu liên quan.'
            : tab === 'questions'
              ? 'Đã xóa câu hỏi.'
              : 'Đã xóa môn học và dữ liệu liên quan.',
      );
      break;
    }
    case 'lesson-notes':
      if(state.course)openModal(<>
        <small>{state.course.name} · Bài {lesson}</small>Ghi chú Training đã gửi
        {!!state.home?.ui?.theme?.mascot&&<signed.Companion/>}
      </>,
        <signed.TrainingHistory api={api} course={state.course.id} lesson={lesson}/>,{type:'training-notes'});
      return;
    case 'start':
      return start(element.dataset.mode, Number.isFinite(lesson) ? lesson : null);
    case 'submit':
      return warnSubmit();
    case 'cancel-submit':
      state.warning = false;
      dialog.close();
      return renderAttempt();
    case 'confirm-submit':
      return submit();
    case 'close-attempt':
      state.attempt = null;
      state.warning = false;
      if (dialog.open) dialog.close();
      return state.course ? loadHome(state.course.id) : undefined;
    case 'close-modal':
      dialog.close();
      break;
    case 'history':
      return loadHistory(lesson, element.dataset.mode);
    case 'history-page':
      state.historyPage = index;
      render();
      break;
    case 'history-item': {
      state.selected = state.history.find((x) => x.id === id) ?? null;
      render();
      document
        .querySelector<HTMLButtonElement>('[data-action="history-item"][aria-current="true"]')
        ?.focus({ preventScroll: true });
      break;
    }
    case 'read-attempt': {
      const a = await openRead<AttemptDataUnion>('/attempts/' + id);
      if (!a.ended || a.started !== state.selected?.started || a.id !== state.selected.id)
        throw Error('Lượt làm này không còn trong lịch sử.');
      state.readBookmarks = element.dataset.bookmarks === 'true';
      state.readIndices = a.questions
        .map((_, i) => i)
        .filter((i) => !state.readBookmarks || a.marks.includes(i));
      if (!state.readIndices.length) return flash('Lượt này không có câu đã đánh dấu.');
      state.readback = a;
      state.readIndex = state.readIndices[0];
      state.page = 'readback';
      render();
      window.scrollTo(0, 0);
      break;
    }
    case 'read-step': {
      if (!state.readIndices.includes(index)) break;
      state.readIndex = index;
      render();
      break;
    }
    case 'back-history':
      state.page = 'history';
      render();
      break;
    case 'review-overview':
      state.page = 'reviewOverview';
      render();
      break;
    case 'review-lesson':
      return openReview(lesson ? '?lesson=' + lesson : '');
    case 'review-attempt':
      return openReview('?attempt=' + id);
    case 'review-position':
      if (!state.review) return;
      if(!canAdvanceReview(index)) return;
      state.review.position = index;
      render();
      break;
    case 'review-mark': {
      const r = state.review;
      if (!r) return;
      const id = r.items[r.position].id;
      if (r.marks.has(id)) r.marks.delete(id);
      else r.marks.add(id);
      render();
      break;
    }
    case 'review-finish':
      if (!state.review) return;
      state.review.position = state.review.items.length;
      render();
      break;
    case 'review-prev':
      if (!state.review) return;
      state.review.position--;
      render();
      break;
    case 'review-next':
      if (!state.review) return;
      if(!canAdvanceReview(state.review.position+1)) return;
      state.review.position++;
      render();
      break;
    case 'chat':
      return openChat();
    case 'edit-notice':
    case 'delete-notice': {
      const remove=element.dataset.action==='delete-notice';
      return openModal(remove?'Xóa thông báo đã gửi':'Sửa thông báo đã gửi',
        <form data-form="change-notice" data-draft={remove?undefined:"edit-notice:"+id} data-id={id} data-remove={remove} data-sent={element.dataset.sent} data-previous={element.dataset.body}>
          <div className="notice-fields">
            {remove ? <><p>Thông báo sẽ bị xóa khỏi lịch sử và danh sách thông báo của người nhận.</p>
              <blockquote className="notice-excerpt">{element.dataset.body}</blockquote></> :
              <label>Nội dung thông báo<textarea name="body" rows={4} maxLength={2000} required defaultValue={element.dataset.body} /></label>}
            <small>{element.dataset.count} người nhận ban đầu</small>
            <p className="form-error" role="alert" />
          </div><footer className="notice-footer">{remove&&button('Hủy','close-modal')}
            <button className={'button '+(remove?'danger':'primary')} type="submit">{remove?'Xóa thông báo':'Lưu thay đổi'}</button>
          </footer>
        </form>,{type:'notice'});
    }
    case 'compose-notice':
    case 'compose-group-notice': {
      const catalog = state.adminData ?? await api<AdminData>('/admin/data?section=summary');
      return openModal(<><span className="notice-heading-icon"><signed.BellIcon /></span>{id ? 'Gửi thông báo cho ' + element.dataset.name : 'Gửi thông báo'}</>,
        <NoticeComposer catalog={catalog} userId={id || undefined} />, {type:'notice'});
    }
    case 'chat-thread':
      return openChat({ id, name: element.dataset.name ?? '' });
    case 'chat-permission': {
      await api('/admin/chats/' + id, 'PATCH', { chatAllowed: element.dataset.allowed !== 'true' });
      return refreshChat();
    }
    case 'delete-chat': {
      if (
        !window.confirm(
          'Xóa toàn bộ đoạn chat với ' + element.dataset.name + '? Tin nhắn sẽ bị xóa ở cả hai phía.',
        )
      )
        return;
      await api('/admin/chats/' + id, 'DELETE', {});
      await openChat();
      flash('Đã xóa đoạn chat.');
      break;
    }
    case 'chat-emoji': {
      const list = dialog.querySelector<HTMLElement>('#chat-emoji-list');
      if (!list) return;
      list.hidden = !list.hidden;
      element.setAttribute('aria-expanded', String(!list.hidden));
      break;
    }
    case 'insert-emoji': {
      const input = dialog.querySelector<HTMLTextAreaElement>('#chat-message'),
        emoji = element.dataset.emoji;
      if (!input || !emoji) return;
      if (input.value.length - input.selectionEnd + input.selectionStart + emoji.length <= input.maxLength)
        input.setRangeText(emoji, input.selectionStart, input.selectionEnd, 'end');
      dialog.querySelector<HTMLElement>('#chat-emoji-list')!.hidden = true;
      dialog
        .querySelector<HTMLButtonElement>('[data-action="chat-emoji"]')
        ?.setAttribute('aria-expanded', 'false');
      input.focus();
      break;
    }
  }
}
function historyPath(lesson: number | string | undefined, mode?: string) {
  if (!state.course) throw Error('Chưa chọn môn học.');
  return '/courses/' + state.course.id + '/history?' + (mode === 'mock' ? 'mode=mock' : 'lesson=' + lesson);
}
let preparedRead: { path: string; time: number; request: Promise<unknown> } | null;
function prepareRead(event: SyntheticEvent) {
  if (!(event.target instanceof HTMLElement || event.target instanceof SVGElement)) return;
  const el = event.target.closest<HTMLButtonElement>('[data-action]');
  if (!el || el.disabled || !state.course || state.busy) return;
  const { action, lesson, mode, id } = el.dataset;
  if(action==='rewards-shop' && !gameShop && shopAvailable()){
    const network=(navigator as Navigator & {connection?:{saveData:boolean;effectiveType:string}}).connection;
    if(!network?.saveData && !network?.effectiveType?.endsWith('2g') && !('relatedTarget' in event && event.relatedTarget instanceof Node && el.contains(event.relatedTarget))){
      const warm=()=>{if(!document.hidden && el.isConnected && el.matches(':hover,:focus-within'))void prepareShop().catch(()=>{});};
      if('requestIdleCallback' in window)window.requestIdleCallback(warm,{timeout:800});
      else setTimeout(warm,150);
    }
    return;
  }
  let path;
  if (action === 'history') path = historyPath(lesson, mode);
  else if (action === 'read-attempt') path = '/attempts/' + id;
  else if (action === 'review-lesson' || action === 'review-attempt')
    path =
      '/courses/' +
      state.course.id +
      '/review' +
      (action === 'review-attempt' ? '?attempt=' + id : Number(lesson) ? '?lesson=' + lesson : '');
  if (!path || (preparedRead?.path === path && performance.now() - preparedRead.time < 2000)) return;
  const entry = { path, time: performance.now(), request: api(path) };
  preparedRead = entry;
  entry.request.catch(() => {
    if (preparedRead === entry) preparedRead = null;
  });
}
async function openRead<T>(path: string): Promise<T> {
  const entry = preparedRead;
  preparedRead = null;
  return entry?.path === path && performance.now() - entry.time < 2000
    ? ((await entry.request) as T)
    : api<T>(path);
}

function handleClick(event: ReactMouseEvent) {
  if (!(event.target instanceof Element)) return;
  const el = event.target.closest<HTMLElement>('[data-action]');
  if (!el || el.matches(':disabled')) return;
  if (!el.dataset.action) return;
  if (el.dataset.action === 'review-choice') {
    chooseReviewAnswer(Number(el.dataset.index));
    return;
  }
  if (state.page === 'review' && state.review?.saving.size && !el.dataset.action.startsWith('review-')) {
    flash('Đang lưu câu trả lời…');
    return;
  }
  if (el.dataset.action === 'position') {
    if (state.busy) return;
    const fromWarning = dialog.open && dialog.contains(el) && state.warning;
    if (fromWarning) {
      state.warning = false;
      dialog.close();
    }
    moveToQuestion(Number(el.dataset.index));
    if (fromWarning) requestAnimationFrame(() => {
      const exercise = app.querySelector<HTMLElement>('.exam-grid .exercise');
      exercise?.querySelector<HTMLElement>('h2')?.focus({preventScroll:true});
      exercise?.scrollIntoView({block:'start'});
    });
    return;
  }
  if (el.dataset.action === 'bookmark') {
    toggleBookmark();
    return;
  }
  if (el.dataset.action === 'choose') {
    chooseAnswer(Number(el.dataset.index));
    return;
  }
  if (['course','student-home','rewards-shop','start', 'history', 'review-attempt', 'review-lesson', 'read-attempt'].includes(el.dataset.action)) {
    el.setAttribute('aria-busy', 'true');
    perform(() => handleAction(el.dataset.action, el)).finally(() => el.removeAttribute('aria-busy'));
  } else perform(() => handleAction(el.dataset.action, el));
}
document.addEventListener('keydown', (event) => {
  if (document.querySelector('.settings-dialog[open],.focus-picker[open]')) return;
  if (!(event.target instanceof HTMLElement)) return;
  if (
    !dialog.open &&
    state.page === 'readback' &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.target.closest?.('input,textarea,select,[contenteditable=true]') &&
    ['ArrowLeft', 'ArrowRight'].includes(event.key)
  ) {
    event.preventDefault();
    const offset = state.readIndices.indexOf(state.readIndex) + (event.key === 'ArrowRight' ? 1 : -1);
    const index = state.readIndices[offset];
    if (index !== undefined)
      app
        .querySelector<HTMLButtonElement>('.number-key[data-action="read-step"][data-index="' + index + '"]')
        ?.click();
    return;
  }
  if (
    !dialog.open &&
    event.target.matches?.('tr[data-action="history-item"]') &&
    ['Enter', ' '].includes(event.key)
  ) {
    event.preventDefault();
    event.target.click();
    return;
  }
  if (
    !dialog.open &&
    state.admin &&
    ['questions', 'courses', 'majors'].includes(state.adminTab) &&
    ['ArrowRight', 'ArrowLeft'].includes(event.key)
  ) {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (event.target.isContentEditable || event.target.closest?.('input,textarea,select,.structured-answer button')) return;
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const control = document.querySelector<HTMLButtonElement>(
      `#table-data [data-action="table-page"][data-delta="${delta}"]`,
    );
    if (control) {
      event.preventDefault();
      if (!event.repeat && !control.disabled) control.click();
    }
    return;
  }
  const attemptPage = state.page === 'attempt' && state.attempt;
  if (dialog.open || state.admin || (!attemptPage && state.page !== 'review')) return;
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return;
  const answerControl=event.target.closest('.exercise .structured-answer');
  if (event.target.isContentEditable || (!answerControl && event.target.closest('input,textarea,select'))) return;
  if (
    attemptPage &&
    state.attempt?.mode !== 'mock' &&
    event.key === 'Enter' &&
    !event.target.closest?.('.sidebar,.topbar,.chat-control,.structured-answer,.choice,.device-choice,.training-notes,.focus-stage button')
  ) {
    event.preventDefault();
    if (!event.repeat)
      app.querySelector<HTMLButtonElement>('#main-content [data-action="submit"]:enabled')?.click();
    return;
  }
  if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
  const step = ['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1;
  const scope = app;
  let selector;
  if (state.page === 'review') {
    const r = state.review;
    if (!r || r.position + step < 0 || r.position + step >= r.items.length || !r.items[r.position]) return;
    selector = step > 0 ? '[data-action="review-next"]' : '[data-action="review-prev"]';
  } else {
    if (!state.attempt) return;
    selector = `[data-action="position"][data-index="${state.attempt.position + step}"]`;
  }
  const control = scope.querySelector<HTMLButtonElement>('.exercise-footer ' + selector);
  event.preventDefault();
  if (!event.repeat && control && !control.disabled) control.click();
});
function pauseAdminEditor(){
  const form=dialog.querySelector<HTMLFormElement>('form[data-draft]');
  if(!state.admin || !form?.dataset.draft)return false;
  if(!state.busy){
    keepDraft(form.dataset.draft,form);
    dialog.close();
  }
  return true;
}
dialog.addEventListener('close',()=>{
  if(!dialog.open && dialog.matches('.compact-chat,.spark-chat') && state.user){
    const body=dialog.querySelector<HTMLTextAreaElement>('#chat-message')?.value;
    const note=Number(dialog.querySelector<HTMLElement>('.spark-desk')?.dataset.note)||undefined;
    const key=dialog.querySelector('.lumi-teacher')?'support':chatKey();
    if(body||note)chatDrafts.set(key,{body:body??'',note});
    else if(body!==undefined)chatDrafts.delete(key);
  }
  if(!dialog.open && (dialog.dataset.type==='personal'||dialog.classList.contains('spark-chat')||dialog.dataset.type==='training-notes'||dialog.dataset.type==='question-preview'||dialog.querySelector('[data-mail-root]')))modalRoot.render(null);
});
document.addEventListener('keydown',event=>{
  if(!dialog.open||dialog.dataset.type!=='question-preview'||event.defaultPrevented||event.isComposing||
    event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
  if(dialog.querySelector('.answer-trigger[aria-expanded=true]')||
    (event.target instanceof Element&&event.target.closest('select,textarea,input:not([type=checkbox])')))return;
  event.preventDefault();
  const step=event.key==='ArrowLeft'?-1:1;
  if(!event.repeat)dialog.querySelector<HTMLButtonElement>('[data-step="'+step+'"]:enabled')?.click();
});
dialog.addEventListener('click',event=>{
  if(outsideDialog(event,dialog)){
    if(dialog.dataset.type==='personal'||dialog.dataset.type==='question-preview'||dialog.classList.contains('compact-chat'))dialog.close();
    else pauseAdminEditor();
  }
});
dialog.addEventListener('cancel', (event) => {
  if(pauseAdminEditor()){event.preventDefault();return;}
  if (dialog.dataset.type !== 'warning') return;
  event.preventDefault();
  perform(() => handleAction('cancel-submit', dialog));
});
function handleInput(event: SyntheticEvent) {
  if (!(event.target instanceof HTMLInputElement)) return;
  if (event.target.id === 'history-search') {
    state.historySearch = event.target.value;
    state.historyPage = 0;
    render();
  }
  if (event.target.id === 'table-search') {
    state.search = event.target.value;
    state.tablePage = 0;
    render();
  }
  if (event.target.name === 'size' && dialog.open) {
    const id = Number(event.target.form?.dataset.id);
    coursePreview(state.adminData?.courses.find((c) => c.id === id));
  }
}
function handleChange(event: SyntheticEvent) {
  if (!(event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement)) return;
  if(event.target.closest('.question-filters')){
    const {id,value}=event.target;
    switch(id){
      case 'question-major':
        state.questionAscending=true;
        state.questionMajor=Number(value);
        state.questionCourse=0;
        state.questionLesson=0;
        break;
      case 'question-course':
        state.questionAscending=true;
        state.questionLesson=0;
        syncQuestionCourse(Number(value));

        break;
      case 'question-lesson':state.questionLesson=Number(value);break;
      case 'question-type':state.questionType=value;break;
      default:return;
    }
    state.tablePage=0;
    render();
    return;
  }
  if(event.target instanceof HTMLInputElement && event.target.form?.dataset.tab==='users' &&
    (event.target.id==='grant-all'||event.target.name==='grants')){
    syncGrants(event.target.form,event.target.id==='grant-all'?event.target.checked:undefined);
  }
  if (event.target.name === 'role' && event.target.form?.dataset.tab === 'users') {
    syncAccountPassword(event.target.form);
  }
  if (event.target.id === 'history-limit') {
    state.historyLimit = Number(event.target.value);
    state.historyPage = 0;
    render();
  }
  if (event.target.id === 'table-limit') {
    state.limit = Number(event.target.value);
    state.tablePage = 0;
    render();
  }
  if (event.target instanceof HTMLInputElement && event.target.id === 'profile-change')
    document.querySelector<HTMLFieldSetElement>('#profile-password')!.disabled = !event.target.checked;
}
function handleSubmit(event: FormEvent) {
  if (!(event.target instanceof HTMLFormElement)) return;
  const form = event.target;
  if (!form.dataset.form) return;
  event.preventDefault();
  perform(async () => {
    const info = new FormData(form);
    const data: Record<string, string> = Object.fromEntries(
      Array.from(info, ([key, value]) => [key, String(value)] as const),
    );
    const errorNode = form.querySelector<HTMLElement>('.form-error');
    if (!errorNode) return;
    errorNode.textContent = '';
    try {
      if (form.dataset.form === 'day-note') {
        const day = form.dataset.day!,
          previous = state.notes[day] || '';
        const { body } = await api<{ body: string }>('/calendar-notes/' + day, 'PUT', {
          body:
            ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === 'delete'
              ? ''
              : data.body,
          previous,
        });
        if (body) state.notes[day] = body;
        else delete state.notes[day];
        dialog.close();
        render();
        flash(body ? 'Đã lưu ghi chú.' : 'Đã xóa ghi chú.');
        return;
      }
      if (form.dataset.form === 'change-notice') {
        const remove=form.dataset.remove==='true';
        await api('/admin/notices/'+form.dataset.id,remove?'DELETE':'PATCH',{
          previous:form.dataset.previous,sent:Number(form.dataset.sent),body:data.body
        });
        dialog.close();
        flash(remove?'Đã xóa thông báo.':'Đã cập nhật thông báo.');
        return;
      }
      if (form.dataset.form === 'notice') {
        const {delivered} = await api<{delivered:number}>('/admin/notices', 'POST', {
          scope:data.scope, recipient:data.recipient ? Number(data.recipient) : undefined, body:data.body
        });
        dialog.close();
        flash('Đã gửi thông báo cho ' + delivered + ' người dùng.');
        return;
      }
      if (form.dataset.form === 'chat') {
        const log = dialog.querySelector<HTMLElement>('.chat-log');
        if (!log?.dataset.path) return;
        const draft = form.querySelector<HTMLTextAreaElement>('[name=body]')!.value;
        if (form.hidden || !draft.trim()) return;
        const context=form.closest<HTMLElement>('.spark-desk')?.dataset.context;
        const body=context?context+'\n'+draft:draft;
        if(body.length>2000)throw Error('Tin nhắn kèm ghi chú quá dài. Em hãy rút gọn trước khi gửi.');
        const key=form.closest('.lumi-teacher')?'support':chatKey();
        await api(log.dataset.path!, 'POST', { body });
        if(!state.admin && chatDrafts.get(key)?.body===draft)chatDrafts.delete(key);
        const input = form.querySelector<HTMLTextAreaElement>('[name=body]')!;
        if (input.value === draft) {
          input.defaultValue = '';
          input.value = '';
        }
        await refreshChat();
        log.scrollTop = log.scrollHeight;
        return;
      }
      if (form.dataset.form === 'bulk-questions') {
        const questions = editors.parseBulkQuestions(data.questions);
        const batch = { course: Number(data.course), questions };
        if (new TextEncoder().encode(JSON.stringify(batch)).length > 100000)
          throw Error('Danh sách vượt 100 KB. Hãy chia thành các nhóm nhỏ hơn.');
        const { added } = await api<{ added: number }>('/admin/questions/bulk', 'POST', batch);
        showNewestQuestions(batch.course);
        dialog.close();
        await loadAdmin();
        flash('Đã thêm ' + added + ' câu hỏi.');
        return;
      }
      if (['profile', 'personal-profile'].includes(form.dataset.form ?? '')) {
        state.user = await api<User>('/profile', 'POST', { ...data, change: info.has('change') });
        if (dialog.open) dialog.close();
        render();
        flash('Đã lưu thông tin cá nhân.');
        return;
      }
      const tab = form.dataset.tab,
        id = form.dataset.id;
      if(tab==='majors'&&data.bannerBusy)throw Error('Vui lòng chờ tải xong ảnh bìa.');
      if(tab==='courses'&&data.logoBusy)throw Error('Vui lòng chờ tải xong biểu tượng.');
      delete data.logoChoice;
      if (tab === 'courses')
        Object.assign(data, {
          major: Number(data.major),
          size: Number(data.size),
          mockMinutes: Number(data.mockMinutes),
          testingSeconds: data.testingSeconds ? Number(data.testingSeconds) : null,
        });
      if (tab === 'questions') {
        if(data.skill!==undefined)Object.assign(data,{skill:Number(data.skill)});
        Object.assign(data,{course:Number(data.course),answerSpec:editors.questionPayload(data.answerDraft)});
        delete data.answerDraft;
      }
      if (tab === 'users') {
        if(form.querySelector('.balance-unlock')){
          throw new Error('Hãy mở khóa bằng mật khẩu quản trị viên hoặc bỏ chọn điều chỉnh điểm, xu và Streak.');
        }
        Object.assign(data, { grants: info.getAll('grants').map(Number) });
        if(id&&info.has('resetPin')){
          if(data.role!=='user')throw Error('Chỉ có thể reset PIN cho học sinh. Hãy bỏ chọn Reset mã PIN.');
          Object.assign(data,{resetPin:true});
        }
        if(!id)Object.assign(data,{points:Number(data.points||0),coins:Number(data.coins||0)});
        if(data.balancePermit){
          const permit:BalancePermit=JSON.parse(data.balancePermit);
          const values=Object.fromEntries(Object.keys(balanceLabels).map(key=>[key,Number(data[key])]));
          Object.assign(data,{adjustment:{...permit,enabled:true,values}});
          delete data.balancePermit;
          for(const key of Object.keys(balanceLabels))delete data[key];
        }
      }
      await api('/admin/' + tab + (id ? '/' + id : ''), id ? 'PUT' : 'POST', data);
      if(tab==='questions'&&!id)showNewestQuestions(Number(data.course));
      dialog.close();
      await loadAdmin();
      flash('Đã lưu thay đổi.');
    } catch (error) {
      errorNode.textContent = errorMessage(error);
    }
  });
}
let checkingSession = false;
async function checkActiveSession() {
  if (!state.user || document.hidden || checkingSession) return;
  checkingSession = true;
  try {
    await api('/session/active');
  } catch {
    /* Retry on the next check or when the tab becomes visible. */
  } finally {
    checkingSession = false;
  }
}
document.addEventListener('visibilitychange', checkActiveSession);
window.addEventListener('pageshow', checkActiveSession);
setInterval(tick, 1000);
// A full presence refresh also checks authentication. Avoid two requests on the same tick.
let refreshingSession=false, lastPresence=Date.now();
setInterval(async () => {
  if (!state.user || document.hidden || checkingSession) return;
  if (refreshingSession) return;
  if (Date.now()-lastPresence<29500) return checkActiveSession();
  lastPresence=Date.now();
  refreshingSession=true;
  try {
    const fresh = await api<Session>('/session');
    if (!fresh.user) return location.replace('/');
    state.presence = fresh.presence;
    for (const key of ['online', 'offline'] as const)
      document
        .querySelectorAll('[data-presence=' + key + ']')
        .forEach((el) => (el.textContent = String(fresh.presence[key])));
    if (state.admin) await refreshActivity();
  } catch {
    /* The next heartbeat retries. */
  } finally {refreshingSession=false}
}, 15000);
Promise.all([boot(),entryStyle]).then(()=>startUpdates(
  ()=>!state.busy && !state.attempt && !positionSave && !pendingChoices.size && !pendingMarks.size &&
    !chatDrafts.size && !friendDrafts.size && !state.review?.saving.size && (state.admin ? state.adminTab==='home' :
      ['home','lessons','catalog','history','readback'].includes(state.page)),
  ()=>!state.admin && state.page==='home' && !!state.user && !document.querySelector('input:focus,textarea:focus'),
  flash
)).catch((error) => appRoot.render(
  <main className="loading">
    <p role="alert">{errorMessage(error)}</p>
    <button type="button" className="button primary" onClick={()=>location.reload()}>Thử lại</button>
  </main>
));
