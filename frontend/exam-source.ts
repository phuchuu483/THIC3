import type {ExamPlan} from './types';
export const skillNames=['Chưa phân loại','Kiến thức công nghệ','Công dân số','Quản lý thông tin','Sáng tạo nội dung','Giao tiếp','Cộng tác','An toàn và bảo mật'];
const englishSkills=['Unclassified','Technology Basics','Digital Citizenship','Information Management','Content Creation','Communication','Collaboration','Safety and Security'];
export function sourceName({lesson,plan}:{lesson:number;plan?:ExamPlan|null},locale:'vi'|'en'='vi'){
 const english=locale==='en';
 if(plan?.source==='skill')return plan.groups.map(n=>(english?englishSkills:skillNames)[n]).join(', ');
 const lessons=plan?.source==='lesson'?plan.groups:lesson?[lesson]:[];
 if(lessons.length)return (english?(lessons.length===1?'Lesson ':'Lessons '):'Bài ')+lessons.join(', ');
 return english?'Entire Course':'Toàn bộ môn học';
}
