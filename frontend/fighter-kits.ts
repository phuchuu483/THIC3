import type {Skill} from './pet-skills'
type Kind='twin'|'beam'|'rush'|'volley'|'dragon'|'flash'|'bind'|'blast'|'meteor'|'sword'|'rift'|'lasso'|'drain'|'tail'|'split'|'nova'|'roar'|'claw'|'rings'|'bow'|'fuse'|'hakai'|'pulse'
type Move=[string,Kind,string?]
type Form=[string,Move,Move,Move,Move?]
const kits:Record<string,Record<number,Form>>={
 Byakuya:{
  0:['#97dfff',['Kiếm trảm','sword'],['Thuấn bộ liên trảm','rush'],['Byakurai','beam']],
  1:['#fa84c5',['Phi hoa','volley'],['Lốc anh đào','rings'],['Bão kiếm hoa','blast']],
  2:['#ed51a7',['Sóng hoa kiếm','sword'],['Gōkei','bind'],['Senkei','sword']],
  3:['#c8eeff',['Bạch kiếm trảm','sword'],['Thiên dực liên kích','twin'],['Bạch Đế Kiếm','nova']]
 },
 Kid:{
  0:['#3e6ddd',['Át cơ','bow'],['Ảo ảnh tam bài','split'],['Pháo bài ánh trăng','blast','#ffd471']],
  1:['#49c8ef',['Phi bài lượn','twin'],['Cú bổ nhào','meteor'],['Mưa sao bạc','volley']]
 },
 Conan:{
  0:['#277dc3',['Kim gây mê','bow'],['Nơ đổi giọng','rings','#d83737'],['Cú sút tăng lực','blast','#ff973c']],
  1:['#25bbee',['Lướt truy đuổi','rush'],['Bật ván xoay','meteor'],['Cú sút giáng không','meteor']],
  2:['#3278cf',['Chỉ điểm','flash'],['Đường bóng cong','blast'],['Cú sút khổng lồ','blast']]
 },
 Yyy:{
  0:['#ecf8ff',['Web Combo','rush'],['Web Shooter','bind'],['Web Catapult','lasso'],['Web Barrage','volley']],
  1:['#403e70',['Symbiote Combo','claw'],['Dark Web','bind'],['Tendril Slam','blast'],['Shadow Barrage','volley']],
  2:['#ffcc52',['Iron Combo','claw'],['Iron Web','bind'],['Iron Dive','meteor'],['Iron Barrage','volley']],
  3:['#cda2ff',['Cosmic Combo','rush'],['Star Web','bind'],['Cosmic Portal','rift'],['Star Barrage','volley']]
 },
 Zzz:{
  0:['#79d7ff',['Shadow Strike','rush'],['Shadow Blade','volley'],['Grappling Hook','lasso'],['Shadow Assault','rift']],
  1:['#49c9ff',['Turbo Ram','rush'],['Homing Missile','meteor'],['Electromagnetic Cannon','beam'],['Machine Gun','volley']]
 },
 SpaceGodzilla:{
  0:['#985eff',['Tia Corona','beam'],['Địa tinh trồi dậy','blast','#51cfff'],['Song tinh hội tụ','twin','#b986ff']],
 },
 Destoroyah:{
  0:['#ff334d',['Vi oxy','blast','#e24aff'],['Trảm sừng','sword','#ffad24'],['Bộc phá lõi ngực','beam']],
 },
 Godzilla:{
  0:['#19caff',['Quật đuôi','tail'],['Dậm chân địa chấn','pulse'],['Atomic Breath','beam']],
  1:['#ff2caa',['Vuốt xung kích','claw'],['Mưa gai tinh thể','volley'],['Spiral Heat Ray','beam']],
  2:['#ff590d',['Đấm dung nham','rush'],['Trụ lửa','blast'],['Nuclear Pulse','pulse']],
  3:['#ac58ff',['Gravity Smash','rush'],['Meteor Shower','meteor','#ffb643'],['Cosmic Singularity','beam'],['Supernova','nova','#ffbe4e']]
 },
 Ghidorah:{
  0:['#ffac08',['Tam đầu công kích','claw'],['Lốc xoáy cuồng phong','dragon'],['Gravity Beams','beam']],
  1:['#ffba00',['Móng vuốt sấm sét','rush'],['Hấp thụ lôi điện','drain'],['Thunder Storm','blast']],
  2:['#ff2944',['Móc xích cơ khí','bind'],['Tên lửa truy đuổi','volley'],['Laser Overdrive','beam']]
 },
 Hashirama:{
  0:['#12b869',['Mộc Long','dragon'],['Mộc Thương','volley'],['Mộc Nhân','blast']],
  1:['#19e193',['Mộc Long Tiên Thuật','dragon'],['Thiên Thủ liên kích','volley','#ffc742'],['Chân Pháp Thiên Thủ','blast','#ffbc31']]
 },
 Madara:{
  0:['#ff5219',['Hào Hỏa Diệt Khước','blast'],['Hỏa Cầu','volley'],['Thiên Ngại Chấn Tinh','nova']],
  1:['#ac58ff',['Cầu Đạo Ngọc','blast'],['Lam Độn Quang Nha','beam'],['Địa Bộc Thiên Tinh','nova']]
 },
 Doraemon:{
  0:['#1aaafa',['Đèn pin thu nhỏ','beam','#ff70ba'],['Pháo không khí','pulse'],['Cánh cửa thần kỳ','rift','#ed569d']],
  1:['#9557fa',['Bong bóng phép','rings'],['Bướm tím','volley'],['Cầu vồng','beam']],
  2:['#25baff',['Súng nước','blast'],['Dây thừng','lasso','#c48a35'],['Lốc cát','pulse','#efa841']],
  3:['#ef314c',['Phi tiêu sấm sét','flash'],['Khiên năng lượng','rings'],['Siêu tốc','rush']],
  4:['#248bf4',['Vệ tinh','rings'],['Tên lửa','blast'],['Dải ngân hà','nova']]
 },
 Nobita:{
  0:['#f6a31d',['Máy bay giấy','blast','#2da0ed'],['Gậy ngôi sao','volley'],['Mưa sao băng','nova','#995af2']],
  1:['#814adb',['Đom đóm','volley'],['Hoa phép thuật','rings'],['Trăng khuyết','sword']],
  2:['#ee9325',['Bắn bia','blast'],['Móng ngựa','volley'],['Sao cảnh sát','flash']],
  3:['#209fff',['Tia chớp','flash'],['Đĩa bay','rings'],['Sóng âm','pulse']],
  4:['#7845dc',['Sao Thổ','rings'],['Sao chổi','blast'],['Hố đen','nova']]
 },
 Buu:{
  0:['#f445a0',['Tia chocolate','beam'],['Cú húc kẹo ngọt','rush'],['Angry Explosion','pulse']],
  1:['#a156c9',['Evil Ray','beam'],['Tà khí liên hoàn','volley'],['Evil Buster','blast']],
  2:['#ff3481',['Mystic Ball','rush'],['Human Extinction Attack','volley'],['Ill Flash','beam']],
  3:['#f541cb',['Galactic Donut','rings','#ffbc15'],['Super Ghost Barrage','volley'],['Victory Cannon','beam']],
  4:['#df38fe',['Mystic Strike','meteor'],['Super Kamehameha','beam','#1cbcff'],['Super Ghost Bomb','nova']],
  5:['#ff1584',['Vanishing Ball','blast'],['Đột kích điên cuồng','rush'],['Planet Burst','nova'],['Kamehameha','beam','#f42baf']]
 },
 Broly:{
  0:['#6bde20',['Blaster Shell','blast'],['Wild Rush','rush'],['Eraser Cannon','beam']],
  1:['#a9f424',['Rage Blast','beam'],['Gigantic Claw','meteor'],['Wrathful Roar','roar']],
  2:['#9ae503',['Blaster Meteor','volley'],['Gigantic Charge','rush'],['Gigantic Roar','beam']],
  3:['#3eee39',['Omega Blaster','blast'],['Gigantic Impact','meteor'],['Gigantic Catastrophe','nova']]
 },
 Goku:{
  [-1]:['#16b9ff',['Kamehameha','beam'],['Kaioken','rush','#fa2b45'],['Genkidama','nova']],
  0:['#ffbf24',['Super Kamehameha','beam','#33baff'],['Meteor Smash','meteor'],['Instant Kamehameha','flash']],
  1:['#ffa021',['Dragon Fist','dragon'],['Ki Barrage','volley'],['Super Dragon Fist','dragon']],
  2:['#fa2b28',['Kamehameha x10','beam'],['Dragon Hammer','meteor'],['Dragon Fist Explosion','dragon']],
  4:['#ff341c',['God Bind','bind'],['God Shot','blast'],['God Kamehameha','beam']],
  5:['#09cbff',['Blue Kamehameha','beam'],['Kaioken x20','rush','#ff1534'],['Limit Break Kamehameha','beam']],
  3:['#7bcaff',['Vô cực liên kích','rush'],['Phản kích vô thức','flash'],['Divine Kamehameha','beam']]
 },
 Vegeta:{
  [-1]:['#a64bff',['Galick Gun','beam'],['Consecutive Energy Blast','volley','#f6ac10'],['Big Bang Attack','blast','#239cff']],
  0:['#ffc22c',['Super Big Bang Attack','blast','#09cbff'],['Atomic Flash','pulse'],['Final Flash','beam']],
  1:['#ff9226',['Lightning Blast','blast'],['Meteor Breaker','meteor'],['Final Impact','pulse']],
  2:['#ef2a42',['Final Shine Attack','beam','#5cf8a8'],['Crimson Rush','rush'],['Final Shine Explosion','pulse']],
  4:['#f6371e',['God Heat Flash','pulse'],['God Galick Gun','beam'],['God Final Flash','beam']],
  5:['#00bbef',['Gamma Burst Flash','pulse'],['Blue Big Bang Attack','blast'],['Final Flash Blue','beam']],
  3:['#aa34f6',['Hakai','hakai'],['Destruction Rush','rush'],['Sphere of Destruction','nova']]
 },
 Rose:{
  0:['#ff3f8d',['Hắc Kiếm','sword'],['Big Bang Attack Rosé','blast'],['Black Kamehameha','beam']],
  1:['#bb31ff',['Rosé Blade','sword'],['Hồng Liên Liên Kích','rush'],['Divine Lasso','lasso']],
  2:['#7828f4',['Hắc Trảm','sword'],['Phân Thân Hắc Ám','split'],['Dimension Scythe','rift']],
  3:['#e875ff',['Bạch Kim Trảm','sword'],['Hồng Liên Bạo Phá','volley'],['Divine Rift Explosion','rift']]
 },
 Vegeto:{
  0:['#ffd326',['Spirit Sword','sword'],['Savage Strike','meteor'],['Final Kamehameha','fuse']],
  1:['#fc3146',['Crimson Sword','sword'],['Wild Counter','rush'],['Big Bang Kamehameha','beam']],
  3:['#ff4021',['God Blade','sword'],['Divine Strike','flash'],['God Final Kamehameha','fuse']],
  2:['#14dafa',['Blue Spirit Sword','sword'],['Meteor Counter','meteor'],['Final Kamehameha Blue','fuse']]
 },
 Cell:{
  0:['#96d528',['Tail Attack','tail'],['Solar Flare','pulse','#ffd34c'],['Energy Drain','drain']],
  1:['#45c855',['Big Bang Crash','blast','#ff6522'],['Death Beam','beam','#ff278f'],['Self Destruction','pulse']],
  2:['#bbf341',['Perfect Kamehameha','beam','#12ceff'],['Cell Junior','split','#377cff'],['Solar Kamehameha','beam']]
 },
 Kurama:{0:['#ff7c0a',['Vĩ Thú Trảo','claw'],['Cửu Vĩ Gầm Thét','roar'],['Bom Vĩ Thú','nova','#732aff']],
  1:['#ffb21b',['Bom Vĩ Thú Asura','blast','#8536e0'],['Trảo Chakra Asura','claw'],['Song Rasenshuriken','twin']]},
 Susanoo:{0:['#a24aff',['Chakra Sword – Song Kiếm Trảm','sword'],['Yasaka Magatama','rings'],['Indra no Ya','bow']],
  1:['#43eaff',['Lôi Kiếm','sword'],['Lôi Ngọc Kagutsuchi','rings','#ac60ff'],['Indra no Ya · Lôi Thần','bow']]}
}
export function skillCount(sheet:string,row:number){
 return (kits[sheet]?.[row]?.length??4)-1
}
export function formSkill(sheet:string,row:number,slot:number):Skill|undefined{
 const kit=kits[sheet]?.[row]
 if(!kit?.[slot+1])return
 const [name,kind,ink]=kit[slot+1] as Move
 const shape:Skill['shape']=kind==='bow'?'arrow':kind==='sword'||kind==='claw'?'crescent':kind==='nova'?'spirit':kind==='blast'?'bang':kind==='beam'?'beam':kind==='hakai'?'blackfire':'ki'
 return {name,color:ink??kit[0],shape,kind}
}
export type {Kind}
