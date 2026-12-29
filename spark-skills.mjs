// Reviewed GS6 (2526OT) source positions, independent of the lesson size or shuffled order.
// 1 technology, 2 citizenship, 3 information, 4 creation, 5 communication, 6 collaboration, 7 safety.
const groups=[
 ['1-19 22 37 40-41','23 44 59 67-76 78','20 45-57 95','21 58 60-66','79-91','92-94 96-98','24-36 38-39 42-43 77'],
 ['1 3-4 6-7 10-11 142-158','12-14 16 20-23 81 83-85 87 89 91 94 101 114-115 121 123 126 128 136','2 5 8 24-37 39-41 99 102 116','42-66 68-71 73-74 76-80 82 108','18 38 86 88 90 92-93 95 97 100 103','15 67 72 75 104-107 109-113','9 17 19 96 98 117-120 122 124-125 127 129-135 137-141 160'],
 ['1-4 7 9 11-14 17-19 21-22 25 30 65','16 32-36 40 42 46-51 53 57 60-61 64 68 71 73-74 76 78-79 84 88 120 122 124 126 128 133 141 143-148','8 10 15 20 23 26-29 45 56 58-59 62-63 66-67 69-70 72 80 82 93 99 106-107 118 121 127 129 150 159','75 77 81 83 85-87 89-92','94-97 100-105 108-117 119','98 151-158','5-6 24 31 37-39 41 43-44 52 54-55 123 125 130-132 134-140 142 149']
];
const catalog=groups.map(level=>{
 const map=new Map();
 level.forEach((ranges,i)=>{
  for(const range of ranges.split(' ')){
   const [first,last=first]=range.split('-').map(Number);
   for(let n=first;n<=last;n++){
    if(map.has(n))throw Error('Duplicate Spark skill assignment');
    map.set(n,i+1);
   }
  }
 });
 return map;
});
export function skillFor(q){
 if(q.skill!=null)return q.skill;
 const m=/^GS6_SPARK_LV([123])_TRAINING_0([1-5])_\(2526OT\) · Câu (\d+)$/.exec(q.source);
 if(!m)return 0;
 const level=Number(m[1])-1,size=[30,36,42][level];
 return catalog[level].get((Number(m[2])-1)*size+Number(m[3]))??0;
}
export function examReport(seat,room){
 const questions=JSON.parse(seat.questions),answers=JSON.parse(seat.answers);
 const skills=Array.from({length:8},()=>({total:0,correct:0}));
 for(const [i,q] of questions.entries()){
  const row=skills[skillFor(q)]??skills[0];
  row.total++;
  if(answers[i]===q.answer)row.correct++;
 }
 const points=Math.round(seat.correct*1000/room.total);
 return {name:seat.name,points,passed:points>=room.passScore,skills,blank:answers.filter(a=>a==null).length};
}
