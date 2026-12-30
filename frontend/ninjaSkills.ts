// Form order is independent of the legacy sprite rows stored in the catalog.
export const ninjaForm=(sheet:string,row:number)=>sheet==='Naruto'?row:[4,3,5][row]
export const ninjaMoves=[
 ['Rasengan','#13bcff'],['Đa Trọng Ảnh Phân Thân','#ff9d29'],['Rasenshuriken','#18ddff'],
 ['Cầu Đạo Ngọc','#7152b8'],['Dung Độn Rasenshuriken','#ff4c0b'],['Lục Đạo Siêu Đại Ngọc Rasenshuriken','#ffb600'],
 ['Baryon Liên Kích','#f42b15'],['Cửu Vĩ Loạn Kích','#ff571c'],['Baryon Rasengan','#ff2614'],
 ['Chidori','#148bff'],['Hỏa Độn – Hào Hỏa Cầu','#ff5217'],['Kirin','#367bff'],
 ['Chidori Katana','#9a35ff'],['Amaterasu','#8927cc'],['Chibaku Tensei','#5837ba'],
 ['Susanoo Trảm Kích','#a830ff'],['Yasaka Magatama','#962cff'],['Indra no Ya','#852aff']
]
export function ninjaSkill(sheet:string,row:number,slot:number){
 const [name,color]=ninjaMoves[ninjaForm(sheet,row)*3+slot]
 return {name,color,shape:'ki' as const}
}
export const release=610,contact=1210,end=1990
export const finishers=[0,1,2]

// Radius in 100-unit sprite coordinates. Only the base wind shuriken is enlarged.
export function orbRadius(code:number,charge:number){
 return (6+charge*11)*(code===2?2.5:1)
}
