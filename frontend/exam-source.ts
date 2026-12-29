import type {ExamPlan} from './types';
export const skillNames=['Chưa phân loại','Kiến thức công nghệ','Công dân số','Quản lý thông tin','Sáng tạo nội dung','Giao tiếp','Cộng tác','An toàn và bảo mật'];
export function sourceName({lesson,plan}:{lesson:number;plan?:ExamPlan|null}){
 if(plan?.source==='lesson')return 'Bài '+plan.groups.join(', ');
 if(plan?.source==='skill')return plan.groups.map(n=>skillNames[n]).join(', ');
 return lesson?'Bài '+lesson:'Toàn bộ môn học';
}
