import type { FeatureFlags, Subject } from '../api/types';
import type { UiFeatureFlags, UiFeatureKey } from './types';

/**
 * Registry feature flag giao diện. Mỗi flag ánh xạ tới module ĐÃ CÓ của môn:
 * - `subjectFlag`: cờ trong Subject.features (backend trả).
 * - `moduleKeys`: link module trong Subject.modules (Training/Testing, cuộc thi, lịch...).
 * Flag chỉ dùng để TẮT; module môn chưa có thì Admin không bật được (hiển thị "chưa có module").
 * Thêm module mới: thêm một dòng ở đây, không sửa component.
 */
export interface UiFeatureDef {
  key: UiFeatureKey;
  label: string;
  hint: string;
  /** Icon 3D trong gói Admin (admin-cinematic/assets/icons/modules). */
  icon: string;
  subjectFlag?: keyof FeatureFlags;
  moduleKeys?: string[];
}

const M = 'admin-cinematic/assets/icons/modules';
export const UI_FEATURES: UiFeatureDef[] = [
  { key: 'pointsToCoins', label: 'Điểm → Xu', hint: 'đổi điểm thành xu', icon: `${M}/coins.png`, subjectFlag: 'pointExchange' },
  { key: 'leaderboard', label: 'Bảng xếp hạng', hint: 'xếp hạng theo xu', icon: `${M}/trophy.png`, subjectFlag: 'leaderboard' },
  { key: 'shop', label: 'Cửa hàng', hint: 'trò chơi & vật phẩm', icon: `${M}/shop.png`, subjectFlag: 'shop' },
  { key: 'contests', label: 'Cuộc thi', hint: 'vòng quay, may mắn…', icon: `${M}/contest.png`, moduleKeys: ['contest', 'contests'] },
  { key: 'trainingTesting', label: 'Training & Testing', hint: 'luyện tập & kiểm tra', icon: `${M}/training.png`, moduleKeys: ['training', 'testing'] },
  { key: 'practiceCalendar', label: 'Lịch luyện tập', hint: 'nhắc lịch học', icon: `${M}/calendar.png`, moduleKeys: ['calendar', 'practice-calendar'] },
];

/** Module có tồn tại cho môn này không (theo dữ liệu backend). */
export function featureAvailable(def: UiFeatureDef, subject: Subject): boolean {
  if (def.subjectFlag) return !!subject.features[def.subjectFlag];
  return !!subject.modules?.some((m) => def.moduleKeys?.includes(m.key));
}

/** Giá trị hiệu lực: module không có -> false; có -> flag cấu hình (override > mặc định gói > bật). */
export function featureEnabled(def: UiFeatureDef, subject: Subject, flags: UiFeatureFlags | undefined, packDefaults?: UiFeatureFlags): boolean {
  if (!featureAvailable(def, subject)) return false;
  return flags?.[def.key] ?? packDefaults?.[def.key] ?? true;
}

/**
 * Áp feature flag lên môn: tắt cờ Subject.features và lọc Subject.modules tương ứng.
 * Không bao giờ bật cờ đang tắt. Component học sinh (Sidebar, DashboardView, Cửa hàng) tự reflow theo Subject.
 */
export function applyUiFeatures(subject: Subject, flags: UiFeatureFlags | undefined, packDefaults?: UiFeatureFlags): Subject {
  if (!flags && !packDefaults) return subject;
  const features = { ...subject.features };
  let modules = subject.modules;
  for (const def of UI_FEATURES) {
    if (featureEnabled(def, subject, flags, packDefaults)) continue;
    if (def.subjectFlag) features[def.subjectFlag] = false;
    if (def.moduleKeys && modules) modules = modules.filter((m) => !def.moduleKeys!.includes(m.key));
  }
  return { ...subject, features, modules };
}

export const UI_FEATURE_KEYS = UI_FEATURES.map((f) => f.key);
