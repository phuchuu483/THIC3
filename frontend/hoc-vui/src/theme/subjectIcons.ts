/**
 * Registry icon môn học (gói Admin). Môn chọn icon qua khoá (Subject.iconKey hoặc cấu hình UI `subjectIcon`),
 * KHÔNG dùng tên môn làm khoá. Khoá lạ/thiếu -> "other".
 */
const S = 'admin-cinematic/assets/icons/subjects';
export const SUBJECT_ICONS: Record<string, { label: string; path: string }> = {
  computer: { label: 'Tin học', path: `${S}/computer.png` },
  warehouse: { label: 'Kho vận', path: `${S}/warehouse.png` },
  english: { label: 'Tiếng Anh', path: `${S}/english.webp` },
  math: { label: 'Toán', path: `${S}/math.png` },
  science: { label: 'Khoa học', path: `${S}/science.png` },
  geography: { label: 'Lịch sử & Địa lý', path: `${S}/geography.png` },
  literature: { label: 'Ngữ văn', path: `${S}/literature.png` },
  other: { label: 'Khác', path: `${S}/other.png` },
};

export function subjectIconPath(key?: string | null): string {
  return (key && Object.hasOwn(SUBJECT_ICONS, key) ? SUBJECT_ICONS[key] : SUBJECT_ICONS.other).path;
}
