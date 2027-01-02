// Form order is independent of the legacy sprite rows stored in the catalog.
export const ninjaForm=(sheet:string,row:number)=>sheet==='Naruto'?row:sheet==='Minato'?6+row:sheet==='Tobirama'?8:sheet==='Obito'?9+row:sheet==='Itachi'?12+row:[4,3,5][row]
export const ninjaMoves=[
 ['Rasengan','#13bcff'],['Đa Trọng Ảnh Phân Thân','#ff9d29'],['Rasenshuriken','#18ddff'],
 ['Cầu Đạo Ngọc','#7152b8'],['Dung Độn Rasenshuriken','#ff4c0b'],['Lục Đạo Siêu Đại Ngọc Rasenshuriken','#ffb600'],
 ['Baryon Liên Kích','#f42b15'],['Cửu Vĩ Loạn Kích','#ff571c'],['Baryon Rasengan','#ff2614'],
 ['Chidori','#148bff'],['Hỏa Độn – Hào Hỏa Cầu','#ff5217'],['Kirin','#367bff'],
 ['Chidori Katana','#9a35ff'],['Amaterasu','#8927cc'],['Chibaku Tensei','#5837ba'],
 ['Susanoo Trảm Kích','#a830ff'],['Yasaka Magatama','#962cff'],['Indra no Ya','#852aff'],
 ['Rasengan','#13bcff'],['Phi Lôi Thần Nhị Đoạn','#ffbd23'],['Ōdama Rasengan','#12caff'],
 ['Rasengan Kurama','#16ecff'],['Phi Lôi Thần Kurama','#ff9315'],['Vĩ Thú Ngọc','#a33aff'],
 ['Thủy Đoạn Ba','#088edf'],['Phi Lôi Thần Trảm','#27c6ff'],['Thủy Long Đạn','#18bcff'],
 ['Kamui Liên Kích','#ef355a'],['Hỏa Độn – Hào Hỏa Cầu','#ff5421'],['Kamui','#9f35ff'],
 ['Hắc Bổng','#b480ff'],['Hỏa Độn – Bạo Phong Loạn Vũ','#ff4825'],['Ngoại Đạo – Xiềng Xích Chakra','#be79ff'],
 ['Lục Đạo Trảm','#50e5cc'],['Cầu Đạo Ngọc','#8065ff'],['Thập Vĩ – Vĩ Thú Ngọc','#bb35ff'],
 ['Shuriken','#98b5cf'],['Hỏa Độn','#ff7517'],['Phân Thân Quạ','#713b7e'],
 ['Ảo Thuật Quạ','#a43351'],['Amaterasu','#822853'],['Tsukuyomi','#ec2348'],
 ['Khiên Yata','#fe892b'],['Yasaka Magatama','#ffb721'],['Totsuka','#ff5324']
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
