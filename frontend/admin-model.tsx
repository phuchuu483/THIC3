import type {AdminUser} from './types';
import {state,fmtDate} from './shared';
export const tables = {
  majors:{name:'ngành'}, courses:{name:'môn học'}, questions:{name:'câu hỏi'},
  users: {name:'người dùng'},
};
export function activityLabel(user: AdminUser) {
  if (user.online) return <span className="activity online">Online</span>;
  const minutes = Math.max(0, Math.floor((Date.now() - user.seen) / 60000));
  const lastSeen = !user.seen
    ? ''
    : minutes === 0
      ? 'Vừa xong'
      : minutes < 60
        ? minutes + ' phút trước'
        : fmtDate(user.seen);
  return (
    <>
      <span className="activity">Offline</span>
      <small className="last-seen">{lastSeen}</small>
    </>
  );
}
export function scopedQuestions(){
  const data=state.adminData!;
  const courses=new Set(data.courses.filter(c=>
    (!state.questionMajor||c.major===state.questionMajor)&&(!state.questionCourse||c.id===state.questionCourse)
  ).map(c=>c.id));
  return data.questions.filter(q=>courses.has(q.course));
}
