// Stable asset names are stored, not positions in a list or course names.
export const logos = [
  ['hv-book','Sách'],['studio-bieu-tuong-kho-van','Kho vận'],['hv-computer','Laptop'],
  ['studio-bieu-tuong-dia-ly','Địa cầu'],['studio-bieu-tuong-tin-hoc','Máy tính'],
  ['picker-toan-hoc','Toán'],['picker-tieng-anh','Ngoại ngữ'],['picker-khoa-hoc','Khoa học'],
  ['picker-ngu-van','Ngữ văn'],['picker-lich-su-dia-ly','Lịch sử và địa lý'],
  ['hv-charts','Bảng tính'],['hv-mission','Mục tiêu'],['hv-champion','Thành tích'],
  ['hv-stock','Quản lý kho'],['hv-ic3-puzzle','Xếp hình'],['hv-scanner','Kiểm kê']
];
export function suggestedLogo(name){
  const text=name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d');
  if(/logistics?|logictics|kho van|kho hang|ton kho/.test(text))return 'studio-bieu-tuong-kho-van';
  if(/ic3|tin hoc|spark|lap trinh/.test(text)){
    if(/(?:level|lv)\s*2\b/.test(text))return 'studio-bieu-tuong-dia-ly';
    if(/(?:level|lv)\s*3\b|lap trinh/.test(text))return 'studio-bieu-tuong-tin-hoc';
    return 'hv-computer';
  }
  if(/excel|bang tinh/.test(text))return 'hv-charts';
  if(/word|ngu van|van hoc/.test(text))return 'picker-ngu-van';
  if(/tieng anh|ngoai ngu|english/.test(text))return 'picker-tieng-anh';
  if(/khoa hoc|vat ly|hoa hoc|sinh hoc/.test(text))return 'picker-khoa-hoc';
  if(/lich su|dia ly|dia li/.test(text))return 'picker-lich-su-dia-ly';
  if(/\btoan\b/.test(text))return 'picker-toan-hoc';
  return 'hv-book';
}
