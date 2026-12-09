import type { ProgramThemePack } from './types';

const LC = 'logistics-course/assets';

/** Ảnh theo assetKey môn: cover trong covers/, icon trong icons/subjects/ cùng stem (theme.example.json). */
const SUBJECT_KEYS = [
  'warehouse-management',
  'supply-chain-management',
  'transport-forwarding',
  'procurement-suppliers',
  'demand-forecasting',
  'logistics-technology',
] as const;

/**
 * Theme ngành mặc định: không ảnh, không ghi đè màu (giữ màu theme môn đang dùng).
 * Ngành chưa gán theme hoặc themeId không còn trong registry sẽ dùng pack này.
 */
export const DEFAULT_PROGRAM_THEME: ProgramThemePack = {
  id: 'default',
  name: 'Mặc định',
  description: 'Giao diện chuẩn, không ảnh minh họa; ảnh bìa môn dùng khối màu.',
  assetRoot: '',
  tokens: {},
  assets: { subjects: {}, stats: {}, badges: {} },
};

/** Gói "Logistics Course Cinematic" (hoc-vui-logistics-course-assets / theme.example.json). */
export const LOGISTICS_COURSE_CINEMATIC: ProgramThemePack = {
  id: 'logistics-course-cinematic',
  name: 'Logistics Course Cinematic',
  description: 'Hero kho – cảng, 6 bộ ảnh bìa môn, icon thống kê và huy hiệu khóa học.',
  group: 'Logistics',
  thumbnail: `${LC}/banners/logistics-course-header.webp`,
  assetRoot: 'logistics-course/',
  tokens: {
    primary: '#174C2D',
    secondary: '#367C35',
    card: '#FFFBF3',
    border: '#E1E5D6',
    accent: '#FFC94D',
    text: '#153B2B',
  },
  assets: {
    hero: `${LC}/banners/logistics-course-header.webp`,
    heroPosition: '72% 50%',
    background: `${LC}/backgrounds/warehouse-clean.webp`,
    sidebarMascot: `${LC}/mascots/cat-headphones.png`,
    programIcon: `${LC}/icons/common/warehouse.png`,
    certificateArt: `${LC}/illustrations/certificate.png`,
    certificateMascot: `${LC}/mascots/cat-safety.png`,
    defaultCover: `${LC}/covers/warehouse-management.webp`,
    subjects: Object.fromEntries(SUBJECT_KEYS.map((k) => [k, { cover: `${LC}/covers/${k}.webp`, icon: `${LC}/icons/subjects/${k}.png` }])),
    stats: {
      subjects: `${LC}/icons/stats/book.png`,
      lessons: `${LC}/icons/stats/layers.png`,
      practices: `${LC}/icons/stats/play.png`,
      tests: `${LC}/icons/stats/checklist.png`,
      projects: `${LC}/icons/stats/trophy.png`,
      progress: `${LC}/icons/stats/progress.png`,
      clock: `${LC}/icons/stats/clock.png`,
      coins: `${LC}/icons/stats/coins.png`,
      missions: `${LC}/icons/stats/target.png`,
      achievements: `${LC}/icons/stats/trophy.png`,
      roadmap: `${LC}/icons/common/calendar.png`,
      practice: `${LC}/icons/common/practice.png`,
    },
    badges: {
      'course-start': `${LC}/badges/course-start.png`,
      'subject-complete': `${LC}/badges/subject-complete.png`,
      'five-tests': `${LC}/badges/five-tests.png`,
      'half-course': `${LC}/badges/half-course.png`,
    },
  },
  defaults: { coverPosition: '50% 55%' },
};

const IC3 = 'ic3-spark/assets';

/**
 * Gói trang Khóa học cho ngành THQT (Tin học quốc tế), dựng từ bộ ảnh IC3 Spark cinematic có sẵn:
 * phòng máy tính, mèo đeo tai nghe, icon bài học IC3. Môn IC3 (assetKey "ic3-spark") dùng ảnh bìa phòng máy.
 */
export const THQT_COURSE_CINEMATIC: ProgramThemePack = {
  id: 'thqt-course-cinematic',
  name: 'THQT – Tin học quốc tế Cinematic',
  description: 'Phòng máy tính ấm áp, mascot mèo IC3 và icon bài học Tin học quốc tế.',
  group: 'THQT',
  thumbnail: `${IC3}/banners/ic3-header.webp`,
  assetRoot: 'ic3-spark/',
  tokens: {
    primary: '#174C2D',
    secondary: '#367C35',
    card: '#FFFBF3',
    border: '#E1E5D6',
    accent: '#FFC94D',
    text: '#153B2B',
  },
  assets: {
    hero: `${IC3}/banners/ic3-header.webp`,
    heroPosition: '70% 50%',
    background: `${IC3}/backgrounds/computer-lab.webp`,
    sidebarMascot: `${IC3}/mascots/cat-headphones.png`,
    programIcon: `${IC3}/icons/lessons/computer-basics.png`,
    certificateArt: `${IC3}/illustrations/cat-study.webp`,
    certificateMascot: `${IC3}/mascots/cat-laptop.png`,
    defaultCover: `${IC3}/backgrounds/computer-lab.webp`,
    defaultIcon: `${IC3}/icons/lessons/computer-basics.png`,
    subjects: {
      'ic3-spark': { cover: `${IC3}/backgrounds/computer-lab.webp`, icon: `${IC3}/icons/lessons/computer-basics.png` },
      'word-processing': { cover: `${IC3}/banners/ic3-header.webp`, icon: `${IC3}/icons/lessons/word-processing.png` },
      spreadsheets: { cover: `${IC3}/banners/ic3-header.webp`, icon: `${IC3}/icons/lessons/spreadsheets.png` },
      presentations: { cover: `${IC3}/banners/ic3-header.webp`, icon: `${IC3}/icons/lessons/presentations.png` },
      'internet-safety': { cover: `${IC3}/banners/ic3-header.webp`, icon: `${IC3}/icons/lessons/internet-safety.png` },
    },
    stats: {
      subjects: `${IC3}/icons/stats/book.png`,
      lessons: `${IC3}/icons/common/checklist.png`,
      practices: `${IC3}/icons/common/controller.png`,
      tests: `${IC3}/icons/common/checklist.png`,
      projects: `${IC3}/icons/common/trophy.png`,
      progress: `${IC3}/icons/common/progress.png`,
      clock: `${IC3}/icons/stats/clock.png`,
      coins: `${IC3}/icons/stats/coins.png`,
      missions: `${IC3}/icons/stats/streak.png`,
      achievements: `${IC3}/icons/common/trophy.png`,
      roadmap: `${IC3}/icons/common/settings.png`,
      practice: `${IC3}/icons/common/controller.png`,
    },
    badges: {
      'course-start': `${IC3}/icons/badges/effort.png`,
      'subject-complete': `${IC3}/icons/badges/excellent.png`,
      'five-tests': `${IC3}/icons/badges/streak.png`,
      'half-course': `${IC3}/icons/badges/coin-collector.png`,
    },
  },
  defaults: { coverPosition: '50% 50%' },
};

export const PROGRAM_THEME_PACKS: ProgramThemePack[] = [LOGISTICS_COURSE_CINEMATIC, THQT_COURSE_CINEMATIC];
