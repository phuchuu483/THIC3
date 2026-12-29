import type {Skill} from './pet-skills'

export const arts=[
 [['Phong Thương','#ffba23'],['Bộc Lưu Phá','#37bfff'],['Kim Cương Thương Phá','#58eaff']],
 [['Tán Hồn Thiết Trảo','#ff3838'],['Phi Nhận Huyết Trảo','#d8004e'],['Cuồng Bạo Yêu Khí','#ff4321']],
 [['Minh Đạo Tàn Nguyệt Phá','#9842ff'],['Quang Tiên','#d060ff'],['Bạo Toái Nha','#42f680']],
 [['Cuồng Nha Xung Kích','#acdcff'],['Độc Khí Hủy Diệt','#57cf40'],['Yêu Khí Bạo Liệt','#467aff']]
]
export const formIndex=(sheet:string,row:number)=>(sheet==='Sesshomaru'?2:0)+row
export function yokaiSkill(sheet:string,row:number,slot:number):Skill{
 const [name,color]=arts[formIndex(sheet,row)][slot]
 return {name,color,shape:'ki'}
}
