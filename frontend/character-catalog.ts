import {portraitUrl} from './sage-assets'
import type {Fighter} from '../pixel-pets.mjs'
const newPortraits=new Set(['Vegeta','Vegeto','Rose'])
export function portrait(p:Fighter,skin?:string){
  const image=skin??(p.team==='friends'?'friend-'+p.sheet.toLowerCase():p.sheet==='Kurama'?'kurama-pet':p.sheet==='Susanoo'?'susanoo-chibi':p.id)
  if(p.sheet==='Yyy'||p.sheet==='Minato'||p.sheet==='Tobirama'||image==='pet-naruto')return portraitUrl('/assets/'+image+'.webp')
  return '/assets/'+image+'.webp'+(p.team==='friends'?'?v=closet2':p.team==='ninja'?'?v=shinobi36':p.sheet==='Gogeta'?'?v=gogeta32-2':p.sheet==='Goku'?'?v=goku32-1':newPortraits.has(p.sheet)?'?v=fighters32-1':'')
}

export const series=['Tất cả','Dragon Ball','Naruto','Thám tử Conan','Bleach','Inuyasha','Doraemon','Kaiju','Siêu anh hùng','Linh thú']
export function group(p:Fighter){
  if(p.sheet==='Kid'||p.sheet==='Conan')return 'Thám tử Conan'
  if(p.spirit)return 'Linh thú'
  if(p.sheet==='Zzz'||p.sheet==='Yyy')return 'Siêu anh hùng'
  if(p.team==='kaiju')return 'Kaiju'
  if(p.team==='friends')return 'Doraemon'
  if(p.team==='yokai')return 'Inuyasha'
  if(p.sheet==='Byakuya'||p.sheet==='Ichigo')return 'Bleach'
  if(p.team==='founders'||p.team==='ninja'||['Kurama','Susanoo'].includes(p.sheet))return 'Naruto'
  return 'Dragon Ball'
}
export const baseNames:Record<string,string>={Byakuya:'Đội trưởng',Kid:'Siêu trộm',Conan:'Conan Edogawa',Itachi:'Akatsuki',Spirit:'Gió',Yyy:'Normal',Obito:'Song Mangekyō Sharingan',Nobita:'Thường',Doraemon:'Thường',Buu:'Buu mập',Broly:'Thường',Inuyasha:'Thường',Sesshomaru:'Dạng người',Vegeto:'SSJ2',Gogeta:'SSJ2',Cell:'Dạng 1',Ichigo:'Shikai',Frieza:'Final Form'}
