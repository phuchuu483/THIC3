// Keep the admin filters and preview consistent with student eligibility.
export function rewardGroup({name,majorName}){
 const subject=majorName+' '+name;
 if(/logistics?|logictics|kho vận|kho hàng/i.test(subject))return 'logistics';
 return /\bic3\b|tin học quốc tế|\bthqt\b/i.test(subject)?'ic3':'other';
}
export function rewardRule(metric,goal){
 return {
  manual:'Do quản trị viên trao',
  streak:'Hoàn thành bài trong '+goal+' ngày liên tiếp',
  training:'Hoàn thành '+goal+' bài Training khác nhau',
  testing:'Đạt ít nhất 90% ở '+goal+' bài Testing khác nhau',
  coins:'Tích lũy '+goal+' xu học tập trong môn'
 }[metric];
}
