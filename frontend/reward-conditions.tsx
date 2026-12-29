import type {RewardAccess,RewardRule} from './types'

export const channels={buy:'Đổi xu',claim:'Nhận thưởng',code:'Giftcode',admin:'Admin trao tặng',review:'Gửi yêu cầu',auto:'Tự động trao khi kết thúc',locked:'Tạm khóa'}
export const periods={week:'tuần',month:'tháng',total:'toàn thời gian'}
export const objectives={training:'Bài Training',testing:'Bài Testing',score:'Điểm Testing (%)',streak:'Chuỗi ngày học'}
export const when=(ms:number)=>new Date(ms).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'})
export function Conditions({rule:r}:{rule:RewardRule|RewardAccess}){
 const progress='values' in r?r.values:{}
 const criteria:string[]=[]
 if(r.top)criteria.push('Top '+r.top+' '+periods[r.period]+' theo '+(r.metric==='coins'?'xu':'điểm')+(progress.top?' (hạng '+progress.top+')':''))
 for(const k of Object.keys(objectives) as (keyof typeof objectives)[]){
  if(r[k])criteria.push(objectives[k]+' '+(progress[k]!=null?progress[k]+'/':'')+r[k])
 }
 return <div className="reward-conditions">
  <strong>{r.event||channels[r.channel]}</strong>
  {'courseName' in r&&r.courseName&&<small>{r.courseName}</small>}
  {criteria.length>0&&<small>{criteria.join(r.match==='all'?' và ':' hoặc ')}</small>}
  {!!r.limit&&<small>Còn {Math.max(0,r.limit-r.issued)}/{r.limit} suất</small>}
  {!!r.start&&<small>Từ {when(r.start)}</small>}
  {!!r.end&&<small>Đến {when(r.end)}</small>}
  {'reason' in r&&r.reason&&<small>{r.reason}</small>}
 </div>
}
