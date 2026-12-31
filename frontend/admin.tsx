import {MajorDirectory} from './major-directory';
import {CourseDirectory} from './course-directory';
import {UserDirectory} from './user-directory';
import {AdminDashboard} from './admin-dashboard';
import {QuestionBank} from './question-bank';
import {UserRewards,type RewardApi} from './user-rewards';
import {useState} from 'react';
import {scopedQuestions} from './admin-model';
import {
  state,
  titleName,
  fullNameInput,emailInput,
  passwordInput,
} from './shared';
function profile() {
  return (
    <>
      <div className="admin-title">
        <h1>Thay đổi thông tin admin</h1>
      </div>
      <div className="profile-grid">
        <section className="tile admin-card">
          <h2>
            {titleName()}
          </h2>
          <p>Tài khoản: {state.user!.username ?? ''}</p>
        </section>
        <form className="tile admin-card form-stack" data-form="profile">
          {fullNameInput(state.user!)}
          {emailInput(state.user!.email)}
          <label className="check">
            <input type="checkbox" id="profile-change" name="change" /> Đổi mật khẩu
          </label>
          <fieldset id="profile-password" disabled>
            {passwordInput('Mật khẩu mới', 'password', true)}
            {passwordInput('Nhập lại mật khẩu', 'confirm', true)}
          </fieldset>
          <button type="submit" className="button primary">
            Thay đổi
          </button>
          <p className="form-error" aria-live="polite"></p>
        </form>
      </div>
    </>
  );
}
function AdminView({api}:{api:RewardApi}) {
  const [owner,setOwner]=useState<number|null>(null);
  if (state.adminTab === 'profile') return profile();
  if (!state.adminData) return <p>Đang tải dữ liệu…</p>;

  if (state.adminTab === 'home') return <AdminDashboard data={state.adminData} api={api}/>;
  if(state.adminTab==='majors')return <MajorDirectory data={state.adminData}/>;
  if(state.adminTab==='courses')return <CourseDirectory data={state.adminData}/>;
  if(state.adminTab==='questions')return <QuestionBank scoped={scopedQuestions()}/>;
  const person=state.adminData.users.find(u=>u.id===owner);
  return <><UserDirectory data={state.adminData} openRewards={setOwner} api={api}/>{person&&<UserRewards key={person.id} user={person} api={api} close={()=>setOwner(null)}/>}</>;
}

export { profile, AdminView };
