/**
 * MOCK BACKEND – chỉ dùng khi chưa cấu hình VITE_API_BASE_URL.
 * Mô phỏng hợp đồng API để dựng/kiểm thử UI; dữ liệu lưu localStorage.
 * Không phải nguồn sự thật: khi tích hợp, mọi số liệu lấy từ backend thật.
 */
import { buildAssignmentsSummary, queryAssignments } from '../assignments/compute';
import { buildProgramOverview } from '../program/overview';
import { PROGRAM_THEME_PACKS } from '../program/programThemes';
import type { ProgramThemeConfig, ProgramThemeDraft } from '../program/types';
import { validateProgramThemeConfig } from '../program/validateProgramTheme';
import { applyUiFeatures } from '../theme/features';
import { effectiveUiFlags } from '../theme/resolveTheme';
import { THEME_PACKS } from '../theme/themePacks';
import type { SubjectThemeConfig, SubjectThemeDraft } from '../theme/types';
import { validateThemeConfig } from '../theme/validate';
import {
  ATTEMPT_POLICY, buildLessonQuestions, gradeAnswers, hasQuestionBank, isAnswered, MODE_LABEL, policyFor, sanitizeAnswers,
} from './mockAttempts';
import type {
  AttemptAnswer, AttemptEntry, AttemptMode, AttemptModeOption, AttemptResult, AttemptSession,
  AssignmentItem, AssignmentRecentResult,
  AdminProgramThemeSummary, AdminThemeSummary, ApiClient, Dashboard, Game, Lesson, Mission, Program, ProgramModuleKey, RedeemKind, RedeemRequest, RedeemResult,
  ShopCatalog, ShopCategory, ShopOffer, Subject, User, WalletTransaction,
} from './types';
import { ApiError } from './types';

// v2: thêm môn IC3 Spark Level 1/2/3 và môn chưa gán theme. Xoá key này để reset dữ liệu mock.
const KEY = 'hocvui.mock.v2';

const ALL_ON = { lessons: true, leaderboard: true, pointExchange: true, missions: true, badges: true, activity: true, shop: true };
const IC3_TAGLINE = 'Học chắc kiến thức, làm bài kiểm tra, rèn kỹ năng tin học chuẩn quốc tế!';

const SUBJECTS: Subject[] = [
  { id: 'sub_ic3s_1', slug: 'ic3-spark-level-1', name: 'Tin học quốc tế IC3 Spark', levelLabel: 'Level 1', tagline: IC3_TAGLINE, iconKey: 'computer', category: 'Tin học', programId: 'prog_ic3', features: ALL_ON },
  { id: 'sub_ic3s_2', slug: 'ic3-spark-level-2', name: 'Tin học quốc tế IC3 Spark', levelLabel: 'Level 2', tagline: IC3_TAGLINE, iconKey: 'computer', category: 'Tin học', programId: 'prog_ic3', features: ALL_ON },
  { id: 'sub_ic3s_3', slug: 'ic3-spark-level-3', name: 'Tin học quốc tế IC3 Spark', levelLabel: 'Level 3', tagline: IC3_TAGLINE, iconKey: 'computer', category: 'Tin học', programId: 'prog_ic3', features: { ...ALL_ON, badges: false } },
  {
    id: 'sub_wh',
    slug: 'quan-tri-kho-hang',
    name: 'Quản trị kho hàng và tồn kho',
    tagline: 'Học quy trình kho, kiểm soát tồn kho và vận hành kho hiệu quả, chuyên nghiệp!',
    iconKey: 'warehouse',
    category: 'Logistics',
    programId: 'prog_logistics',
    assetKey: 'warehouse-management',
    features: ALL_ON,
  },
  {
    id: 'sub_math',
    slug: 'toan-tu-duy',
    name: 'Toán tư duy',
    tagline: 'Môn mới, chưa gán theme: dùng giao diện mặc định.',
    iconKey: 'math',
    category: 'Toán',
    programId: 'prog_math',
    features: { lessons: true, leaderboard: false, pointExchange: true, missions: true, badges: false, activity: true, shop: false },
  },
];

/**
 * Ngành (chương trình). Chỉ là dữ liệu mock: tên/mô tả do backend quản lý. Không seed môn giả cho ngành –
 * ngành Logistics hiện có đúng các môn đang tồn tại (programId = prog_logistics).
 */
const PROGRAMS: Program[] = [
  { id: 'prog_logistics', slug: 'logistics-quan-ly-chuoi-cung-ung', name: 'Logistics và Quản lý chuỗi cung ứng',
    description: 'Chương trình học toàn diện về Logistics, quản trị kho, vận tải, tồn kho và quản lý chuỗi cung ứng trong doanh nghiệp hiện đại.' },
  { id: 'prog_ic3', slug: 'tin-hoc-quoc-te-ic3', name: 'Tin học quốc tế IC3 Spark', description: IC3_TAGLINE },
  { id: 'prog_math', slug: 'toan-tu-duy', name: 'Toán tư duy', description: 'Rèn tư duy logic qua các bài toán vui.' },
];

/** Module trang Khóa học mà "backend" mock đã hỗ trợ. Dự án/Thực hành và Tài liệu chưa có dữ liệu -> false. */
const PROGRAM_MODULES: Record<ProgramModuleKey, boolean> = {
  subjects: true, roadmap: true, practice: false, assessment: true, resources: false, achievements: true, missions: true, certificate: true,
};

const L = (subject: string, order: number, title: string, iconKey: string, status: Lesson['status'], progress: number, questionCount = 20): Lesson => ({
  id: `${subject}_l${order}`, order, title, iconKey, questionCount, status, progress, href: `/bai-hoc/${subject}_l${order}`,
});

// iconKey = metadata chủ đề bài học. Key không có trong theme (vd. file-management) -> icon chung book.png
const LESSONS: Record<string, Lesson[]> = {
  sub_ic3s_1: [
    L('sub_ic3s_1', 1, 'Sử dụng máy tính cơ bản', 'computer-basics', 'done', 100),
    L('sub_ic3s_1', 2, 'Soạn thảo văn bản', 'word-processing', 'not_started', 0),
    L('sub_ic3s_1', 3, 'Xử lý bảng tính', 'spreadsheets', 'in_progress', 60),
    L('sub_ic3s_1', 4, 'Trình chiếu hiệu quả', 'presentations', 'not_started', 0),
    L('sub_ic3s_1', 5, 'Internet và an toàn số', 'internet-safety', 'not_started', 0),
    L('sub_ic3s_1', 6, 'Quản lý tệp và thư mục', 'file-management', 'not_started', 0, 15),
  ],
  sub_ic3s_2: [
    L('sub_ic3s_2', 1, 'Hệ điều hành và thiết bị', 'computer-basics', 'done', 100, 25),
    L('sub_ic3s_2', 2, 'Định dạng văn bản nâng cao', 'word-processing', 'done', 100, 25),
    L('sub_ic3s_2', 3, 'Hàm và biểu đồ', 'spreadsheets', 'in_progress', 35, 25),
    L('sub_ic3s_2', 4, 'Thiết kế bài trình chiếu', 'presentations', 'not_started', 0, 25),
    L('sub_ic3s_2', 5, 'Giao tiếp trực tuyến', 'internet-safety', 'not_started', 0, 25),
    L('sub_ic3s_2', 6, 'Tư duy máy tính', 'computational-thinking', 'not_started', 0, 25),
    L('sub_ic3s_2', 7, 'Thi thử Level 2', 'mock-exam', 'not_started', 0, 40),
  ],
  sub_ic3s_3: [
    L('sub_ic3s_3', 1, 'Bảo mật và quyền riêng tư', 'internet-safety', 'not_started', 0, 30),
    L('sub_ic3s_3', 2, 'Phân tích dữ liệu bảng tính', 'spreadsheets', 'not_started', 0, 30),
    L('sub_ic3s_3', 3, 'Cộng tác trên đám mây', 'cloud', 'not_started', 0, 30),
    L('sub_ic3s_3', 4, 'Thi thử Level 3', 'mock-exam', 'not_started', 0, 45),
  ],
  sub_wh: [
    L('sub_wh', 1, 'Nhập kho', 'inbound', 'done', 100),
    L('sub_wh', 2, 'Xuất kho', 'outbound', 'not_started', 0),
    L('sub_wh', 3, 'Kiểm kê', 'stocktake', 'in_progress', 60),
    L('sub_wh', 4, 'Mã SKU', 'sku', 'not_started', 0),
    L('sub_wh', 5, 'Bố trí kho', 'racking', 'not_started', 0),
    L('sub_wh', 6, 'An toàn kho bãi', 'safety', 'not_started', 0),
    L('sub_wh', 7, 'Theo dõi tồn kho', 'tracking', 'not_started', 0),
    L('sub_wh', 8, 'Quy trình vận chuyển', 'transport', 'not_started', 0),
  ],
  sub_math: [
    L('sub_math', 1, 'Số và phép tính', 'numbers', 'in_progress', 20, 10),
    L('sub_math', 2, 'Hình học vui', 'geometry', 'not_started', 0, 10),
    L('sub_math', 3, 'Tư duy logic', 'logic', 'not_started', 0, 10),
  ],
};

const WH_GAMES: Game[] = [
  { id: 'g_sort', iconKey: 'warehouse-sort', category: 'games', title: 'Sắp xếp kho bãi', description: 'Sắp xếp hàng hoá vào đúng vị trí trong kho.', priceCoins: 200, tag: 'hot', owned: false },
  { id: 'g_inv', iconKey: 'inventory', category: 'games', title: 'Quản lý tồn kho', description: 'Theo dõi số lượng tồn kho và bổ sung kịp thời.', priceCoins: 300, owned: false },
  { id: 'g_scan', iconKey: 'barcode-scan', category: 'games', title: 'Quét mã SKU', description: 'Nhận diện và phân loại hàng hoá theo mã SKU.', priceCoins: 250, owned: false },
  { id: 'g_io', iconKey: 'inbound-outbound', category: 'games', title: 'Mô phỏng nhập – xuất kho', description: 'Thực hành quy trình nhập kho, xuất kho đúng bước.', priceCoins: 300, owned: false },
  { id: 'g_route', iconKey: 'delivery-route', category: 'games', title: 'Giao hàng đúng lộ trình', description: 'Lập kế hoạch vận chuyển và giao hàng hiệu quả.', priceCoins: 150, tag: 'new', owned: false },
];

const PRACTICE_ONLY = 'Chỉ dùng trong luyện tập. Không áp dụng cho bài thi chính thức, thi thử hay thi đấu xếp hạng.';

/**
 * Danh mục cửa hàng dùng chung (dữ liệu MINH HOẠ theo ảnh mẫu; giá/trạng thái thật do backend trả).
 * Id cũ g_ic3_* được giữ để quyền sở hữu đã lưu trong mock không mất.
 */
const SHARED_ITEMS: Game[] = [
  { id: 'g_ic3_puzzle', iconKey: 'puzzle', category: 'games', title: 'Game ghép hình', description: 'Ghép hình rèn luyện tư duy logic và quan sát.', priceCoins: 200, tag: 'hot', owned: false },
  // Vòng quay: chờ duyệt cơ chế thưởng miễn phí/xác định -> không cho dùng xu đổi lượt quay ngẫu nhiên
  { id: 'g_wheel', iconKey: 'wheel', category: 'wheel', title: 'Vòng quay may mắn', description: 'Nhận quà miễn phí theo nhiệm vụ học tập.', priceCoins: 300, status: 'coming_soon', owned: false,
    usageNote: 'Đang hoàn thiện theo cơ chế nhận thưởng miễn phí, không dùng xu để quay.' },
  { id: 'g_ic3_memory', iconKey: 'memory', category: 'games', title: 'Game trí nhớ', description: 'Rèn luyện trí nhớ, khả năng tập trung.', priceCoins: 250, owned: false },
  { id: 'g_quiz', iconKey: 'quiz', category: 'games', title: 'Đố vui kiến thức', description: 'Trả lời câu hỏi nhanh, kiểm tra kiến thức.', priceCoins: 200, owned: false },
  { id: 'g_ic3_avatar', iconKey: 'avatar-unlock', category: 'avatar', title: 'Mở avatar mèo', description: 'Mở khóa bộ avatar mèo siêu dễ thương.', priceCoins: 150, tag: 'new', owned: false, durationDays: null },
  { id: 'g_galaxy', iconKey: 'galaxy', category: 'games', title: 'Bảo vệ dải ngân hà', description: 'Game hành động vui nhộn, rèn phản xạ nhanh.', priceCoins: 350, owned: false },
  { id: 'g_spot', iconKey: 'spot-difference', category: 'games', title: 'Tìm điểm khác nhau', description: 'Quan sát và tìm ra các điểm khác biệt.', priceCoins: 250, owned: false },
  { id: 'g_word', iconKey: 'word-order', category: 'games', title: 'Xếp chữ', description: 'Sắp xếp chữ để tạo thành từ đúng.', priceCoins: 200, owned: false },
  { id: 'g_maze', iconKey: 'maze', category: 'games', title: 'Giải mê cung', description: 'Tìm đường đến đích, rèn tư duy định hướng.', priceCoins: 300, owned: false },
  { id: 'g_energy', iconKey: 'energy-card', category: 'boosters', title: 'Thẻ tăng lực', description: 'Nhận thêm 1 lượt làm bài hoặc gợi ý khi luyện tập.', priceCoins: 100, owned: false, durationDays: 7, usageNote: PRACTICE_ONLY },
];
const SHARED = (id: string) => SHARED_ITEMS.find((g) => g.id === id)!;

const CATEGORIES: ShopCategory[] = [
  { key: 'games', label: 'Trò chơi học tập', iconKey: 'games' },
  { key: 'wheel', label: 'Vòng quay & May mắn', iconKey: 'wheel' },
  { key: 'avatar', label: 'Avatar & Trang trí', iconKey: 'avatar' },
  { key: 'boosters', label: 'Vật phẩm hỗ trợ', iconKey: 'boosters' },
];

const GAMES_BY_SUBJECT: Record<string, Game[]> = {
  sub_wh: [...WH_GAMES, SHARED('g_ic3_avatar'), SHARED('g_energy')],
  sub_ic3s_1: SHARED_ITEMS,
  sub_ic3s_2: SHARED_ITEMS,
  sub_ic3s_3: SHARED_ITEMS,
};

/** Gói ưu đãi: chỉ môn có cấu hình mới hiện. Cấp quyền 30 ngày cho các trò chơi đang mở bán trong gói. */
const IC3_BUNDLE: Omit<ShopOffer, 'owned'> = {
  id: 'o_learning_pack', iconKey: 'bundle', title: 'Gói trò chơi học tập', description: 'Mở khóa toàn bộ trò chơi học tập trong 30 ngày.',
  priceCoins: 900, originalPriceCoins: 1200, durationDays: 30,
  itemIds: SHARED_ITEMS.filter((g) => g.category === 'games' && g.status !== 'coming_soon').map((g) => g.id),
};
/** Gói cho môn Logistics: các trò chơi kho vận của môn (giá gốc = tổng giá lẻ 1.200 xu). */
const WH_BUNDLE: Omit<ShopOffer, 'owned'> = {
  id: 'o_wh_learning_pack', iconKey: 'bundle', title: 'Gói trò chơi kho vận', description: 'Mở khóa toàn bộ trò chơi kho vận trong 30 ngày.',
  priceCoins: 900, originalPriceCoins: WH_GAMES.reduce((t, g) => t + g.priceCoins, 0), durationDays: 30,
  itemIds: WH_GAMES.map((g) => g.id),
};
const OFFERS_BY_SUBJECT: Record<string, Omit<ShopOffer, 'owned'>[]> = {
  sub_wh: [WH_BUNDLE],
  sub_ic3s_1: [IC3_BUNDLE],
  sub_ic3s_2: [IC3_BUNDLE],
  sub_ic3s_3: [IC3_BUNDLE],
};

const BADGES: Record<string, Dashboard['badges']> = {
  sub_wh: [
    { id: 'b1', title: 'Nhập kho đúng', iconKey: 'inbound', earned: true },
    { id: 'b2', title: 'Kiểm kê giỏi', iconKey: 'stocktake', earned: true },
    { id: 'b3', title: 'Tối ưu kho bãi', iconKey: 'racking', earned: false },
    { id: 'b4', title: 'Quản lý tồn kho', iconKey: 'inventory', earned: false },
  ],
  ic3: [
    { id: 'b_streak', title: 'Chăm học 7 ngày', iconKey: 'streak', earned: true },
    { id: 'b_effort', title: 'Siêu nỗ lực', iconKey: 'effort', earned: true },
    { id: 'b_excellent', title: 'Làm bài giỏi', iconKey: 'excellent', earned: false },
    { id: 'b_coins', title: 'Thợ săn xu', iconKey: 'coin-collector', earned: false },
  ],
};

interface Entitlement { expiresAt: string | null; source: string }
interface PurchaseRecord { kind: RedeemKind; id: string; result?: RedeemResult; gameId?: string; coins?: number }

/** Lượt làm bài lưu phía "server" mock (backend thật: bảng attempts + attempt_answers, khoá theo user). */
interface MockAttempt {
  id: string;
  userId: string;
  lessonId: string;
  subjectId: string;
  mode: AttemptMode;
  status: 'in_progress' | 'submitted';
  answers: Record<string, AttemptAnswer>;
  flags: string[];
  currentIndex: number;
  version: number;
  startedAt: string;
  deadlineAt: string | null;
  submittedAt?: string;
  autoSubmitted?: boolean;
  hints: Record<string, string>;
  /** Bản ghi suy ra từ dữ liệu minh họa có sẵn (không cộng xu lần nữa). */
  seeded?: boolean;
  result?: { score: number; maxScore: number; correct: number; wrong: number; skipped: number; passed: boolean | null; coinsAwarded: number; coinsNote?: string; perQuestion: Record<string, boolean | null> };
}

interface State {
  coins: number;
  /** Giữ để tương thích dữ liệu mock cũ; nguồn sự thật là entitlements. */
  owned: string[];
  /** Quyền sử dụng theo itemId/offerId (hạn null = vĩnh viễn). */
  entitlements?: Record<string, Entitlement>;
  /** Sổ cái ví xu (mới nhất ở cuối). */
  ledger?: WalletTransaction[];
  purchases: Record<string, PurchaseRecord>;
  themes: Record<string, SubjectThemeConfig[]>; // lịch sử phiên bản, phần tử cuối = bản xuất bản
  /** Phiên bản seed đã áp dụng (seed idempotent, không ghi đè dữ liệu đã có). */
  seedVersion?: number;
  /** Bản nháp cấu hình UI theo môn (học sinh không đọc). */
  drafts?: Record<string, SubjectThemeDraft>;
  /** Lịch sử phiên bản giao diện trang Khóa học theo ngành (phần tử cuối = bản xuất bản). */
  programThemes?: Record<string, ProgramThemeConfig[]>;
  programDrafts?: Record<string, ProgramThemeDraft>;
  /** Lượt làm bài (Training/Testing). */
  attempts?: Record<string, MockAttempt>;
  /** Đã suy ra lượt từ dữ liệu minh họa cho lessonId:mode (seed một lần). */
  attemptSeeds?: Record<string, true>;
  /** Idempotency-Key của bắt đầu/nộp/gợi ý -> kết quả đã ghi. */
  attemptKeys?: Record<string, string>;
  /** Nhật ký thao tác Admin (chỉ thêm, không xoá). */
  audit?: { at: string; actor: string; action: string; subjectId: string; version?: number; revision?: number }[];
}

const SHOP_THEME_SEED: Record<string, string> = {
  sub_wh: 'hoc-vui-shop-cinematic',
  sub_ic3s_1: 'hoc-vui-shop-cinematic',
  sub_ic3s_2: 'hoc-vui-shop-cinematic',
  sub_ic3s_3: 'hoc-vui-shop-cinematic',
};

function load(): State {
  let st: State | null = null;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) st = JSON.parse(raw);
  } catch { /* ignore */ }
  st ??= {
    coins: 1250,
    owned: [],
    purchases: {},
    // Dữ liệu mẫu tương đương admin đã gán theme. sub_math không có bản ghi -> fallback default.
    themes: {
      sub_wh: [seed('sub_wh', 'warehouse-cinematic-v3')],
      sub_ic3s_1: [seed('sub_ic3s_1', 'ic3-spark-cinematic')],
      sub_ic3s_2: [seed('sub_ic3s_2', 'ic3-spark-cinematic')],
      sub_ic3s_3: [seed('sub_ic3s_3', 'ic3-spark-cinematic')],
    },
  };
  return migrate(st);
}

/** Nâng cấp dữ liệu mock cũ: chỉ bổ sung trường thiếu, không xoá/ghi đè dữ liệu đã có. */
function migrate(st: State): State {
  if (!st.entitlements) {
    st.entitlements = {};
    for (const id of st.owned ?? []) st.entitlements[id] = { expiresAt: null, source: 'legacy' };
  }
  st.ledger ??= [];
  st.drafts ??= {};
  st.audit ??= [];
  if ((st.seedVersion ?? 0) < 1) {
    // Seed theme Cửa hàng: chỉ gán khi bản xuất bản mới nhất CHƯA có trường shopThemeId
    for (const [sid, shopThemeId] of Object.entries(SHOP_THEME_SEED)) {
      const latest = st.themes[sid]?.at(-1);
      if (latest && latest.shopThemeId === undefined) latest.shopThemeId = shopThemeId;
    }
    st.seedVersion = 1;
  }
  st.programThemes ??= {};
  st.programDrafts ??= {};
  if ((st.seedVersion ?? 0) < 2) {
    // Seed theme ngành Logistics (chỉ khi ngành chưa có cấu hình; không ghi đè dữ liệu đã lưu)
    st.programThemes.prog_logistics ??= [{ programId: 'prog_logistics', themeId: 'logistics-course-cinematic', override: {}, version: 1, publishedAt: '2026-12-08T08:00:00.000Z', publishedBy: 'seed' }];
    st.seedVersion = 2;
  }
  if ((st.seedVersion ?? 0) < 3) {
    // Seed Trang chủ ngành Logistics: chỉ bổ sung khi bản xuất bản mới nhất CHƯA có trường home (không ghi đè cấu hình Admin)
    const latest = st.programThemes.prog_logistics?.at(-1);
    if (latest && latest.home === undefined) latest.home = { enabled: true, themeId: 'logistics-home-cinematic' };
    st.seedVersion = 3;
  }
  if ((st.seedVersion ?? 0) < 4) {
    // Seed theme trang Bài tập & Kiểm tra ngành Logistics: chỉ khi bản xuất bản mới nhất CHƯA có trường assignments
    const latest = st.programThemes.prog_logistics?.at(-1);
    if (latest && latest.assignments === undefined) latest.assignments = { themeId: 'logistics-assignments-cinematic' };
    st.seedVersion = 4;
  }
  st.attempts ??= {};
  st.attemptSeeds ??= {};
  st.attemptKeys ??= {};
  if ((st.seedVersion ?? 0) < 5) {
    // Seed theme màn hình làm bài ngành Logistics: chỉ khi bản xuất bản mới nhất CHƯA có trường attempt
    const latest = st.programThemes.prog_logistics?.at(-1);
    if (latest && latest.attempt === undefined) latest.attempt = { themeId: 'logistics-attempt-cinematic' };
    st.seedVersion = 5;
  }
  return st;
}
function seed(subjectId: string, themeId: string): SubjectThemeConfig {
  return { subjectId, themeId, override: {}, version: 1, publishedAt: '2026-12-01T08:00:00.000Z', publishedBy: 'seed' };
}
const save = (s: State) => localStorage.setItem(KEY, JSON.stringify(s));

const DAY = 86_400_000;
const isActive = (e: Entitlement | undefined, now: number) => !!e && (e.expiresAt === null || Date.parse(e.expiresAt) > now);

function activityFor(lessons: Lesson[]): Dashboard['activity'] {
  const [a, b, c] = lessons;
  const out: Dashboard['activity'] = [];
  if (c) out.push({ id: 'a1', kind: 'test', title: `Hoàn thành bài kiểm tra: ${c.title}`, at: '2026-12-08T11:40:00+07:00', coins: 7 });
  if (b) out.push({ id: 'a2', kind: 'exercise', title: `Hoàn thành bài tập: ${b.title}`, at: '2026-12-08T10:15:00+07:00', coins: 3 });
  if (a) out.push({ id: 'a3', kind: 'test', title: `Hoàn thành bài kiểm tra: ${a.title}`, at: '2026-12-07T20:30:00+07:00', coins: 9 });
  out.push({ id: 'a4', kind: 'mission', title: 'Hoàn thành nhiệm vụ ngày: Học tối thiểu 30 phút', at: '2026-12-07T19:10:00+07:00', coins: 5 });
  return out;
}

/** Nhiệm vụ do service nhiệm vụ hiện có trả (thưởng xu được cấp phía server, idempotent theo nhiệm vụ + ngày). */
const MISSIONS: Mission[] = [
  { id: 'm1', title: 'Làm ít nhất 1 bài tập', rewardCoins: 5, done: true },
  { id: 'm2', title: 'Hoàn thành 1 bài kiểm tra', rewardCoins: 10, done: false },
  { id: 'm3', title: 'Học tối thiểu 30 phút', rewardCoins: 5, done: false, progress: { current: 0, target: 30, unit: 'phút' } },
];

/**
 * Chính sách Bài tập/Kiểm tra của "backend" mock (backend thật đọc từ cấu hình module Training/Testing hiện có).
 * Không có cơ chế hạn nộp -> capabilities.deadlines = false (UI ẩn tab Quá hạn và "Bài sắp đến hạn").
 */
const ASSIGNMENT_POLICY = {
  training: { rewardCoins: 3, durationMinutes: null as number | null, retry: true },
  testing: { rewardCoins: 10, durationMinutes: 30, passPercent: 80 },
};
const ASSIGNMENT_LINKS = { mockExam: '/thi-thu', wrongAnswers: '/on-cau-sai', history: '/lich-su-lam-bai' };
const ASSIGN_BASE = Date.parse('2026-11-02T08:00:00+07:00');

/**
 * Mục Bài tập (Training) + Kiểm tra (Testing) suy ra từ bài học CÓ SẴN của môn (không tạo bài từ ảnh tham chiếu).
 * id = lessonId:mode để hai chế độ dùng chung bài học không nhầm lượt làm. Kết quả/xu là dữ liệu minh họa của mock,
 * suy ra tất định từ trạng thái bài học; backend thật lấy từ bảng lượt làm + ledger.
 */
function assignmentItemsFor(subject: Subject, lessons: Lesson[], attempts: MockAttempt[] = []): AssignmentItem[] {
  return assignmentItemsStatic(subject, lessons).map((it) => applyAttemptRecords(it, attempts.filter((a) => a.lessonId === it.lessonId && a.mode === (it.kind === 'test' ? 'testing' : 'training'))));
}

/** Có lượt làm thật -> trạng thái/kết quả/xu theo lượt (lượt đang làm > lượt nộp gần nhất). Không có -> dữ liệu minh họa tĩnh. */
function applyAttemptRecords(it: AssignmentItem, recs: MockAttempt[]): AssignmentItem {
  if (!recs.length) return it;
  const href = `/bai-hoc/${encodeURIComponent(it.lessonId)}?che-do=${it.kind === 'test' ? 'testing' : 'training'}`;
  const active = recs.find((a) => a.status === 'in_progress');
  const done = recs.filter((a) => a.status === 'submitted' && a.result).reverse().sort((a, b) => Date.parse(b.submittedAt!) - Date.parse(a.submittedAt!));
  const coinsEarned = recs.reduce((t, a) => t + (a.result?.coinsAwarded ?? 0), 0);
  if (active) return { ...it, status: 'in_progress', coinsEarned, actions: { resume: href }, retryNote: undefined };
  const last = done[0];
  if (!last?.result) return it;
  const r = last.result;
  return {
    ...it, status: 'completed', coinsEarned,
    result: { score: r.score, maxScore: r.maxScore, passed: r.passed, at: last.submittedAt! },
    actions: it.kind === 'test' ? { review: `${href}&xem-lai=1` } : { review: `${href}&xem-lai=1`, retry: `${href}&lam-lai=1` },
    retryNote: it.kind === 'test' ? undefined : 'Làm lại để luyện tập, không nhận thêm xu.',
  };
}

function assignmentItemsStatic(subject: Subject, lessons: Lesson[]): AssignmentItem[] {
  const out: AssignmentItem[] = [];
  for (const l of lessons) {
    const base = { lessonId: l.id, subjectId: subject.id, subjectName: subject.name, title: l.title, topicKey: l.iconKey, coverKey: subject.assetKey, questionCount: l.questionCount };
    const day = (n: number) => new Date(ASSIGN_BASE + (l.order + n) * DAY).toISOString();
    const tStatus = l.status === 'done' ? 'completed' : l.status;
    const tHref = `${l.href}?che-do=training`;
    const tScore = l.questionCount - (l.order % 3);
    out.push({
      ...base, id: `${l.id}:training`, kind: 'exercise', durationMinutes: ASSIGNMENT_POLICY.training.durationMinutes, status: tStatus,
      rewardCoins: ASSIGNMENT_POLICY.training.rewardCoins,
      coinsEarned: tStatus === 'completed' ? ASSIGNMENT_POLICY.training.rewardCoins : 0,
      result: tStatus === 'completed' ? { score: tScore, maxScore: l.questionCount, passed: null, at: day(1) } : null,
      actions: tStatus === 'completed' ? { review: `${tHref}&xem-lai=1`, retry: `${tHref}&lam-lai=1` }
        : tStatus === 'in_progress' ? { resume: tHref } : { start: tHref },
      retryNote: tStatus === 'completed' ? 'Làm lại để luyện tập, không nhận thêm xu.' : undefined,
      publishedAt: day(0),
    });
    // Kiểm tra: đã học xong bài -> đã có lượt chấm; đang học -> lượt kiểm tra đang làm dở (resume theo giờ server)
    const xStatus = l.status === 'done' ? 'completed' : l.status === 'in_progress' ? 'in_progress' : 'not_started';
    const xHref = `${l.href}?che-do=testing`;
    const xScore = l.questionCount - ((l.order * 3) % 7);
    const passed = (xScore / l.questionCount) * 100 >= ASSIGNMENT_POLICY.testing.passPercent;
    out.push({
      ...base, id: `${l.id}:testing`, kind: 'test', durationMinutes: ASSIGNMENT_POLICY.testing.durationMinutes, status: xStatus,
      rewardCoins: ASSIGNMENT_POLICY.testing.rewardCoins,
      coinsEarned: xStatus === 'completed' && passed ? ASSIGNMENT_POLICY.testing.rewardCoins : 0,
      result: xStatus === 'completed' ? { score: xScore, maxScore: l.questionCount, passed, at: day(2) } : null,
      // Testing: hết lượt sau khi nộp; chỉ xem lại khi đáp án đã công bố (mock: công bố sau khi nộp)
      actions: xStatus === 'completed' ? { review: `${xHref}&xem-lai=1` } : xStatus === 'in_progress' ? { resume: xHref } : { start: xHref },
      publishedAt: new Date(Date.parse(day(0)) + DAY / 2).toISOString(),
    });
  }
  return out;
}

const ME: User = { id: 'u_me', name: 'Phúc Hữu', role: 'admin', roleLabel: 'Học sinh', avatarUrl: null, level: 8, levelProgress: 0.72 };

export interface MockOptions {
  /** Độ trễ giả lập mạng (ms). Test đặt 0. */
  delayMs?: number;
  now?: () => number;
  /** Id môn/ngành của hệ thống thật (THIC3) được phép lưu theme vào kho dữ liệu ảo này. */
  knownSubject?: (id: string) => boolean;
  knownProgram?: (id: string) => boolean;
}

export function createMockClient(opts: MockOptions = {}): ApiClient {
  const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), opts.delayMs ?? 120));
  const now = opts.now ?? (() => Date.now());
  let state = load();

  /** Môn sau khi áp feature flag của bản ĐÃ XUẤT BẢN (server kiểm quyền module, không tin client). */
  const subjectOf = (id: string, st: State = state) => {
    const sub = SUBJECTS.find((s) => s.id === id);
    if (!sub) return undefined;
    const pub = st.themes[id]?.at(-1);
    const { flags, defaults } = effectiveUiFlags(pub, THEME_PACKS);
    return applyUiFeatures(sub, flags, defaults);
  };
  const requireAdmin = () => { if (ME.role !== 'admin') throw new ApiError(403, 'Chỉ Admin được cấu hình giao diện', 'forbidden'); };
  const requireProgram = (id: string) => { if (!PROGRAMS.some((p) => p.id === id) && !opts.knownProgram?.(id)) throw new ApiError(404, 'Không tìm thấy ngành', 'not_found'); };
  /** Môn học sinh được xem trong ngành. Backend thật lọc theo quyền ghi danh + trạng thái xuất bản trong 1 truy vấn. */
  const programSubjects = (programId: string) => SUBJECTS.filter((s) => s.programId === programId);
  /** Phạm vi Bài tập & Kiểm tra: môn của ngành có module bài học đang bật; môn ngoài ngành -> 404 (không lộ dữ liệu). */
  const assignmentScope = (programId: string, subjectId?: string | null) => {
    requireProgram(programId);
    const st = load();
    const subs = programSubjects(programId).filter((s) => subjectOf(s.id, st)?.features.lessons);
    if (subjectId && !subs.some((s) => s.id === subjectId)) throw new ApiError(404, 'Môn học không thuộc ngành hoặc bạn chưa có quyền', 'not_found');
    // Một lần đọc cho cả ngành (backend: WHERE subject_id IN (...) + phân trang ở DB – tránh N+1)
    const atts = Object.values(st.attempts ?? {});
    const items = subs.filter((s) => !subjectId || s.id === subjectId).flatMap((s) => assignmentItemsFor(s, LESSONS[s.id] ?? [], atts.filter((a) => a.subjectId === s.id)));
    return { subs, items };
  };
  const latestProgramVersion = (st: State, id: string) => st.programThemes?.[id]?.at(-1)?.version ?? 0;
  const requireSubject = (id: string) => { if (!SUBJECTS.some((s) => s.id === id) && !opts.knownSubject?.(id)) throw new ApiError(404, 'Không tìm thấy môn học', 'not_found'); };
  const latestVersion = (st: State, id: string) => st.themes[id]?.at(-1)?.version ?? 0;
  const log = (st: State, action: string, subjectId: string, extra: { version?: number; revision?: number } = {}) =>
    st.audit!.push({ at: new Date(now()).toISOString(), actor: ME.id, action, subjectId, ...extra });
  /** Trường cấu hình UI được phép nhân bản (không gồm icon môn, version, dữ liệu học tập). */
  const cloneable = (c: SubjectThemeConfig, subjectId: string): SubjectThemeConfig => ({
    subjectId, themeId: c.themeId, shopThemeId: c.shopThemeId ?? null, override: structuredClone(c.override ?? {}),
    customEnabled: c.customEnabled, features: c.features && { ...c.features }, density: c.density, backgroundVeil: c.backgroundVeil, version: 0, publishedAt: null,
  });
  const itemsOf = (st: State, subjectId: string): Game[] =>
    (GAMES_BY_SUBJECT[subjectId] ?? []).map((g) => {
      const e = st.entitlements?.[g.id];
      const owned = isActive(e, now());
      // playHref chỉ cấp cho trò chơi đang mở bán và đã sở hữu; route thuộc module trò chơi của hệ thống chính
      const playable = owned && g.category === 'games' && (g.status ?? 'available') === 'available';
      return { ...g, owned, expiresAt: e?.expiresAt ?? null, playHref: playable ? `/tro-choi/${g.id}` : undefined };
    });
  const offersOf = (st: State, subjectId: string): ShopOffer[] =>
    (OFFERS_BY_SUBJECT[subjectId] ?? []).map((o) => {
      const e = st.entitlements?.[o.id];
      return { ...o, owned: isActive(e, now()), expiresAt: e?.expiresAt ?? null };
    });
  const games = (subjectId: string) => itemsOf(state, subjectId);

  /**
   * Mô phỏng endpoint POST /shop/redeem. Mọi kiểm tra dựa trên dữ liệu "server" (state), không tin giá/số dư client.
   * Trừ xu + cấp quyền + ghi sổ được tính trên bản sao rồi ghi một lần (all-or-nothing) – backend thật dùng DB transaction + khóa dòng ví.
   */
  function redeemCore(subjectId: string, req: RedeemRequest, key: string): RedeemResult {
    if (!key) throw new ApiError(400, 'Thiếu Idempotency-Key', 'bad_request');
    const st = load();
    const prior = st.purchases[key];
    if (prior) {
      if (prior.result && (prior.kind !== req.kind || prior.id !== req.id)) throw new ApiError(422, 'Idempotency-Key đã dùng cho giao dịch khác', 'idempotency_conflict');
      // Gửi lặp/double-click: trả lại kết quả cũ, không trừ xu lần hai
      return prior.result ? { ...prior.result, message: 'Giao dịch đã được xử lý trước đó' }
        : { ok: true, coins: st.coins, message: 'Giao dịch đã được xử lý trước đó', transactionId: key };
    }
    const subject = subjectOf(subjectId, st);
    if (!subject) throw new ApiError(404, 'Không tìm thấy môn học', 'not_found');
    if (!subject.features.shop) throw new ApiError(403, 'Cửa hàng chưa được bật cho môn học này', 'shop_disabled');

    const t = now();
    let title: string, price: number, days: number | null | undefined, grantIds: string[];
    if (req.kind === 'item') {
      const it = itemsOf(st, subjectId).find((g) => g.id === req.id);
      if (!it) throw new ApiError(404, 'Vật phẩm không có trong cửa hàng của môn này', 'not_found');
      if ((it.status ?? 'available') !== 'available') throw new ApiError(409, 'Vật phẩm chưa mở bán', 'not_available');
      if (it.owned) throw new ApiError(409, 'Bạn đã sở hữu vật phẩm này', 'already_owned');
      ({ title, priceCoins: price, durationDays: days } = it);
      grantIds = [it.id];
    } else {
      const of = offersOf(st, subjectId).find((o) => o.id === req.id);
      if (!of) throw new ApiError(404, 'Ưu đãi không tồn tại hoặc đã kết thúc', 'not_found');
      if ((of.status ?? 'available') !== 'available') throw new ApiError(409, 'Ưu đãi chưa mở', 'not_available');
      if (of.owned) throw new ApiError(409, 'Bạn đã sở hữu gói này', 'already_owned');
      ({ title, priceCoins: price, durationDays: days } = of);
      grantIds = [of.id, ...of.itemIds];
    }
    if (!Number.isInteger(req.expectedPriceCoins) || req.expectedPriceCoins !== price)
      throw new ApiError(409, `Giá đã thay đổi thành ${price} xu. Vui lòng xem lại trước khi đổi.`, 'price_changed');
    if (st.coins < price) throw new ApiError(402, `Bạn cần thêm ${price - st.coins} xu. Hãy học và làm bài để nhận thêm xu nhé!`, 'insufficient_coins');

    const expiresAt = days ? new Date(t + days * DAY).toISOString() : null;
    const next: State = structuredClone(st);
    next.coins = st.coins - price;
    for (const id of grantIds) {
      const cur = next.entitlements![id];
      // Không rút ngắn quyền đang có (vd. avatar vĩnh viễn nằm trong gói 30 ngày)
      if (isActive(cur, t) && (cur!.expiresAt === null || (expiresAt && cur!.expiresAt > expiresAt))) continue;
      next.entitlements![id] = { expiresAt, source: key };
    }
    next.owned = Object.keys(next.entitlements!).filter((id) => next.entitlements![id].expiresAt === null);
    const tx: WalletTransaction = { id: `tx_${next.ledger!.length + 1}_${t}`, at: new Date(t).toISOString(), kind: 'redeem', title: `Đổi: ${title}`, amount: -price, balanceAfter: next.coins };
    next.ledger!.push(tx);
    const result: RedeemResult = { ok: true, coins: next.coins, message: `Đã đổi “${title}” thành công`, transactionId: tx.id, expiresAt };
    next.purchases[key] = { kind: req.kind, id: req.id, result };
    save(next);
    state = next;
    return result;
  }

  // ---------------- Lượt làm bài ----------------
  const iso = (t: number) => new Date(t).toISOString();
  const findLesson = (lessonId: string) => {
    for (const [sid, ls] of Object.entries(LESSONS)) {
      const lesson = ls.find((l) => l.id === lessonId);
      if (lesson) return { subject: SUBJECTS.find((s) => s.id === sid)!, lesson, lessons: ls };
    }
    return undefined;
  };
  /** Bài học + kiểm quyền: môn phải tồn tại, module bài học đang bật (backend thật: kiểm ghi danh/quyền ngành-môn). */
  const requireLesson = (st: State, lessonId: string) => {
    const f = findLesson(lessonId);
    if (!f || !subjectOf(f.subject.id, st)?.features.lessons) throw new ApiError(404, 'Không tìm thấy bài học hoặc bạn chưa có quyền', 'not_found');
    return f;
  };
  /** Chỉ chủ sở hữu đọc/ghi lượt làm (sai chủ -> 404, không lộ sự tồn tại). */
  const requireAttempt = (st: State, id: string) => {
    const a = st.attempts?.[id];
    if (!a || a.userId !== ME.id) throw new ApiError(404, 'Không tìm thấy lượt làm bài', 'not_found');
    return a;
  };
  const attemptsOf = (st: State, lessonId: string, mode?: AttemptMode) =>
    Object.values(st.attempts ?? {}).filter((a) => a.userId === ME.id && a.lessonId === lessonId && (!mode || a.mode === mode));
  /** Tiến độ bài học = dữ liệu tĩnh + lượt Training đã nộp (bài hoàn thành) / đang làm. */
  function lessonsOf(st: State, subjectId: string): Lesson[] {
    const atts = Object.values(st.attempts ?? {}).filter((a) => a.userId === ME.id && a.subjectId === subjectId && a.mode === 'training');
    return (LESSONS[subjectId] ?? []).map((l) => {
      const mine = atts.filter((a) => a.lessonId === l.id);
      if (l.status === 'done' || mine.some((a) => a.status === 'submitted')) return l.status === 'done' ? l : { ...l, status: 'done', progress: 100 };
      const act = mine.find((a) => a.status === 'in_progress');
      if (act && l.status === 'not_started') {
        const n = buildLessonQuestions(subjectId, l).questions.length || 1;
        return { ...l, status: 'in_progress', progress: Math.round((Object.values(act.answers).filter(isAnswered).length / n) * 100) };
      }
      return l;
    });
  }
  const subjectProgress = (st: State, subjectId: string) => {
    const ls = lessonsOf(st, subjectId);
    return { lessonsDone: ls.filter((l) => l.status === 'done').length, lessonsTotal: ls.length };
  };
  const newAttempt = (lessonId: string, subjectId: string, mode: AttemptMode, startedAt: number): MockAttempt => {
    const pol = policyFor(mode);
    return {
      id: `att_${lessonId}_${mode}_${startedAt.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      userId: ME.id, lessonId, subjectId, mode, status: 'in_progress', answers: {}, flags: [], currentIndex: 0, version: 1,
      startedAt: iso(startedAt), deadlineAt: pol.timeLimitSeconds ? iso(startedAt + pol.timeLimitSeconds * 1000) : null, hints: {},
    };
  };
  /**
   * Suy ra lượt làm từ dữ liệu minh họa có sẵn (một lần cho mỗi bài + chế độ), để "Tiếp tục" mở đúng câu và "Xem lại" có dữ liệu.
   * Lượt suy ra không cộng xu (xu đã tính trong dữ liệu minh họa).
   */
  function seedAttempts(st: State, subject: Subject, lesson: Lesson) {
    if (!hasQuestionBank(subject.id)) return;
    const { questions, key } = buildLessonQuestions(subject.id, lesson);
    const n = questions.length;
    const pick = (upto: number, correctUpto: number) => Object.fromEntries(questions.slice(0, upto).map((q, i) => {
      const k = key[q.id].correct;
      const wrongId = q.options!.find((o) => !k.includes(o.id))!.id;
      return [q.id, { optionIds: i < correctUpto ? [...k] : [wrongId] }];
    }));
    for (const mode of ['training', 'testing'] as const) {
      const sk = `${lesson.id}:${mode}`;
      if (st.attemptSeeds![sk]) continue;
      st.attemptSeeds![sk] = true;
      if (attemptsOf(st, lesson.id, mode).length) continue;
      const t0 = Date.parse(mode === 'training' ? '2026-12-06T08:00:00+07:00' : '2026-12-06T09:00:00+07:00') + lesson.order * DAY / 4;
      if (lesson.status === 'done') {
        // Cùng điểm với mục Bài tập & Kiểm tra (assignmentItemsStatic)
        const correctN = Math.max(0, Math.min(n, mode === 'training' ? n - (lesson.order % 3) : n - ((lesson.order * 3) % 7)));
        const a = { ...newAttempt(lesson.id, subject.id, mode, t0), seeded: true, answers: pick(n, correctN), currentIndex: n - 1 };
        const g = gradeAnswers(questions, key, a.answers);
        const passed = mode === 'testing' ? (g.score / (g.maxScore || 1)) * 100 >= ATTEMPT_POLICY.testing.passPercent : null;
        const coins = mode === 'training' ? ATTEMPT_POLICY.training.rewardCoins : passed ? ATTEMPT_POLICY.testing.rewardCoins : 0;
        st.attempts![a.id] = { ...a, deadlineAt: null, status: 'submitted', submittedAt: iso(t0 + 18 * 60_000), result: { ...g, passed, coinsAwarded: coins } };
      } else if (lesson.status === 'in_progress') {
        // Training làm dở theo % tiến độ; Kiểm tra làm dở bắt đầu ~6 phút trước lần đầu mở (deadline cố định phía server)
        const answered = mode === 'training' ? Math.round((lesson.progress / 100) * n) : Math.min(n, 5);
        const start = mode === 'training' ? t0 : now() - 6 * 60_000;
        const a = { ...newAttempt(lesson.id, subject.id, mode, start), seeded: true, answers: pick(answered, Math.ceil(answered * 0.7)), currentIndex: Math.min(answered, n - 1) };
        st.attempts![a.id] = a;
      }
    }
  }
  /** Chấm + cộng xu + ghi ledger (all-or-nothing trên bản sao state). Gọi khi nộp hoặc hết giờ. */
  function finalize(st: State, a: MockAttempt, at: number, auto = false) {
    const f = findLesson(a.lessonId)!;
    const { questions, key } = buildLessonQuestions(a.subjectId, f.lesson);
    const g = gradeAnswers(questions, key, a.answers);
    const passed = a.mode === 'testing' ? (g.score / (g.maxScore || 1)) * 100 >= ATTEMPT_POLICY.testing.passPercent : null;
    const prior = attemptsOf(st, a.lessonId, a.mode).filter((x) => x.id !== a.id && x.status === 'submitted');
    const staticDone = f.lesson.status === 'done';
    let coins = 0, note: string | undefined;
    if (a.mode === 'training') {
      if (staticDone || prior.some((x) => (x.result?.coinsAwarded ?? 0) > 0)) note = 'Bạn đã nhận xu cho bài tập này trước đó; làm lại không nhận thêm xu.';
      else coins = ATTEMPT_POLICY.training.rewardCoins;
    } else if (passed) {
      if (prior.some((x) => x.result?.passed)) note = 'Đã nhận xu cho lượt đạt trước đó.';
      else coins = ATTEMPT_POLICY.testing.rewardCoins;
    } else note = `Chưa đạt ${ATTEMPT_POLICY.testing.passPercent}% nên chưa nhận xu.`;
    a.status = 'submitted';
    a.submittedAt = iso(at);
    a.autoSubmitted = auto;
    a.result = { ...g, passed, coinsAwarded: coins, coinsNote: note };
    if (coins > 0) {
      st.coins += coins;
      st.ledger!.push({ id: `tx_${st.ledger!.length + 1}_${at}`, at: iso(at), kind: 'earn', title: `${MODE_LABEL[a.mode]}: ${f.lesson.title}`, amount: coins, balanceAfter: st.coins });
    }
  }
  /** Hết giờ (theo giờ server + thời gian ân hạn) -> tự nộp với đáp án đã lưu. Trả true nếu đã đổi state. */
  const expireIfNeeded = (st: State, a: MockAttempt) => {
    if (a.status !== 'in_progress' || !a.deadlineAt) return false;
    const end = Date.parse(a.deadlineAt);
    if (now() < end + ATTEMPT_POLICY.testing.graceSeconds * 1000) return false;
    finalize(st, a, end, true);
    return true;
  };
  function toSession(st: State, a: MockAttempt): AttemptSession {
    const f = findLesson(a.lessonId)!;
    const { questions, key } = buildLessonQuestions(a.subjectId, f.lesson);
    const pol = policyFor(a.mode);
    // Đáp án/giải thích chỉ gửi khi policy cho phép công bố (sau khi nộp)
    const reveal = a.status === 'submitted' && (pol.reveal === 'after_submit' || pol.reveal === 'immediate');
    return {
      id: a.id, mode: a.mode, modeLabel: MODE_LABEL[a.mode], status: a.status, lessonId: a.lessonId, lessonTitle: f.lesson.title,
      subjectId: a.subjectId, subjectName: f.subject.name, programId: f.subject.programId,
      questions: reveal ? questions.map((q) => ({ ...q, review: { correctOptionIds: key[q.id].correct, explanation: key[q.id].explanation, correct: a.result?.perQuestion[q.id] ?? null } })) : questions,
      answers: a.answers, flags: a.flags, currentIndex: a.currentIndex, version: a.version, startedAt: a.startedAt, deadlineAt: a.deadlineAt,
      serverNow: iso(now()), policy: pol, maxScore: pol.showMaxScore ? questions.reduce((t, q) => t + (key[q.id]?.points ?? 0), 0) : null,
      subjectProgress: subjectProgress(st, a.subjectId), hints: a.hints,
    };
  }
  function toResult(st: State, a: MockAttempt): AttemptResult {
    const f = findLesson(a.lessonId)!;
    const r = a.result!;
    const pol = policyFor(a.mode);
    const enc = encodeURIComponent;
    const ls = lessonsOf(st, a.subjectId);
    const next = ls.filter((l) => l.order > f.lesson.order && l.status !== 'done')[0] ?? ls.find((l) => l.status !== 'done' && l.id !== f.lesson.id);
    const canRetry = a.mode === 'training' && !attemptsOf(st, a.lessonId, 'training').some((x) => x.status === 'in_progress');
    const visible = pol.reveal !== 'never' && pol.reveal !== 'after_publish';
    return {
      attemptId: a.id, mode: a.mode, modeLabel: MODE_LABEL[a.mode], lessonId: a.lessonId, lessonTitle: f.lesson.title, subjectId: a.subjectId, subjectName: f.subject.name,
      status: visible ? 'graded' : 'pending',
      score: visible ? r.score : null, maxScore: visible ? r.maxScore : null,
      correct: visible ? r.correct : null, wrong: visible ? r.wrong : null, skipped: visible ? r.skipped : null, passed: visible ? r.passed : null,
      durationSeconds: Math.max(0, Math.round((Date.parse(a.submittedAt!) - Date.parse(a.startedAt)) / 1000)),
      coinsAwarded: r.coinsAwarded, coinsNote: r.coinsNote ?? (a.autoSubmitted ? 'Hết giờ – bài được tự động nộp.' : undefined),
      submittedAt: a.submittedAt!, subjectProgress: subjectProgress(st, a.subjectId),
      actions: {
        review: visible ? `/lam-bai/${enc(a.id)}?xem-lai=1` : undefined,
        wrongAnswers: visible && r.wrong > 0 ? `${ASSIGNMENT_LINKS.wrongAnswers}?luot=${enc(a.id)}` : undefined,
        retry: canRetry ? `/bai-hoc/${enc(a.lessonId)}?che-do=training&lam-lai=1` : undefined,
        nextLesson: next ? { href: next.href, title: next.title } : null,
        course: f.subject.programId ? `/khoa-hoc/${enc(f.subject.programId)}` : '/khoa-hoc',
      },
    };
  }
  /** Ghi state đã sửa trên bản sao (all-or-nothing). */
  const commit = (st: State) => { save(st); state = st; };

  const run = <T,>(fn: () => T): Promise<T> => {
    try { return delay(fn()); } catch (e) { return Promise.reject(e); }
  };

  return {
    getMe: () => delay(ME),
    listSubjects: () => delay(SUBJECTS),

    getDashboard(subjectId) {
      state = load();
      const subject = SUBJECTS.find((s) => s.id === subjectId);
      if (!subject) return Promise.reject(new ApiError(404, 'Không tìm thấy môn học'));
      const lessons = lessonsOf(state, subjectId);
      const d: Dashboard = {
        coins: state.coins,
        points: 2480,
        exchange: { points: 10, coins: 1 },
        lastExchange: { label: 'Bài kiểm tra', score: '95/100 điểm', coins: 9 },
        streakDays: 7,
        studyMinutesToday: 36,
        lessons,
        leaderboard: {
          top: [
            { userId: 'u1', name: 'Minh Anh', rank: 1, coins: 3920 },
            { userId: 'u2', name: 'Gia Bảo', rank: 2, coins: 3450 },
            { userId: 'u3', name: 'Ngọc Hà', rank: 3, coins: 3210 },
          ],
          me: { rank: 5, coins: 2480 },
          // Xếp theo xu KIẾM ĐƯỢC trong tuần (không phải số dư ví hiện tại)
          metric: 'coins_earned',
        },
        missions: MISSIONS,
        badges: BADGES[subjectId] ?? (subject.slug.startsWith('ic3-') ? BADGES.ic3 : []),
        activity: activityFor(lessons),
        // Preview dashboard: chỉ vật phẩm đang mở bán
        shopPreview: games(subjectId).filter((g) => (g.status ?? 'available') === 'available'),
      };
      return delay(d);
    },

    listShop: (subjectId) => { state = load(); return delay(games(subjectId)); },

    purchaseGame(subjectId, gameId, key) {
      return run(() => {
        const g = games(subjectId).find((x) => x.id === gameId);
        if (!g) throw new ApiError(404, 'Không tìm thấy trò chơi', 'not_found');
        const r = redeemCore(subjectId, { kind: 'item', id: gameId, expectedPriceCoins: g.priceCoins }, key);
        return { ok: r.ok, coins: r.coins, message: r.message, game: games(subjectId).find((x) => x.id === gameId)! };
      });
    },

    getShopCatalog(subjectId) {
      return run(() => {
        state = load();
        const subject = subjectOf(subjectId, state);
        if (!subject) throw new ApiError(404, 'Không tìm thấy môn học', 'not_found');
        if (!subject.features.shop) throw new ApiError(403, 'Cửa hàng chưa được bật cho môn học này', 'shop_disabled');
        const items = itemsOf(state, subjectId);
        const used = new Set(items.map((i) => i.category));
        const catalog: ShopCatalog = { categories: CATEGORIES.filter((c) => used.has(c.key)), items, offers: offersOf(state, subjectId) };
        return catalog;
      });
    },

    redeem: (subjectId, req, key) => run(() => redeemCore(subjectId, req, key)),

    listWalletTransactions: () => run(() => [...(load().ledger ?? [])].reverse()),

    getPublishedTheme(subjectId) {
      const list = load().themes[subjectId];
      return delay(list?.length ? list[list.length - 1] : null);
    },

    listThemeVersions: (subjectId) => delay([...(load().themes[subjectId] ?? [])].reverse()),

    publishTheme(input, expectedVersion) {
      return run(() => {
        requireAdmin();
        requireSubject(input.subjectId);
        const r = validateThemeConfig(input, THEME_PACKS);
        if (!r.ok) throw new ApiError(422, r.errors.join('; '), 'invalid_config');
        const st = structuredClone(load());
        const cur = latestVersion(st, input.subjectId);
        if (expectedVersion !== undefined && expectedVersion !== cur)
          throw new ApiError(409, `Môn này vừa được xuất bản phiên bản v${cur} bởi người khác. Tải lại để xem thay đổi trước khi áp dụng.`, 'version_conflict');
        const next: SubjectThemeConfig = { ...r.value, version: cur + 1, publishedAt: new Date(now()).toISOString(), publishedBy: ME.id };
        // Ghi một lần (all-or-nothing) – backend thật: transaction + khoá dòng subject_ui_configs, invalidate cache
        st.themes[input.subjectId] = [...(st.themes[input.subjectId] ?? []), next];
        delete st.drafts![input.subjectId];
        log(st, 'publish', input.subjectId, { version: next.version });
        save(st);
        state = st;
        return next;
      });
    },

    listAdminThemeSummaries: () => run(() => {
      requireAdmin();
      const st = load();
      return SUBJECTS.map<AdminThemeSummary>((s) => ({ subjectId: s.id, published: st.themes[s.id]?.at(-1) ?? null, draft: st.drafts?.[s.id] ?? null }));
    }),

    getAdminThemeState: (subjectId) => run(() => {
      requireAdmin();
      requireSubject(subjectId);
      const st = load();
      return { subjectId, published: st.themes[subjectId]?.at(-1) ?? null, draft: st.drafts?.[subjectId] ?? null };
    }),

    saveThemeDraft: (input, expectedRevision) => run(() => {
      requireAdmin();
      requireSubject(input.subjectId);
      const r = validateThemeConfig(input, THEME_PACKS);
      if (!r.ok) throw new ApiError(422, r.errors.join('; '), 'invalid_config');
      const st = structuredClone(load());
      const cur = st.drafts![input.subjectId] ?? null;
      if ((cur?.revision ?? null) !== expectedRevision)
        throw new ApiError(409, 'Bản nháp đã được lưu bởi phiên khác. Tải lại để xem bản mới nhất.', 'draft_conflict');
      const draft: SubjectThemeDraft = {
        config: { ...r.value, version: 0, publishedAt: null },
        revision: (cur?.revision ?? 0) + 1,
        baseVersion: latestVersion(st, input.subjectId),
        savedAt: new Date(now()).toISOString(),
        savedBy: ME.id,
      };
      st.drafts![input.subjectId] = draft;
      log(st, 'save_draft', input.subjectId, { revision: draft.revision });
      save(st);
      state = st;
      return draft;
    }),

    discardThemeDraft: (subjectId) => run(() => {
      requireAdmin();
      const st = structuredClone(load());
      if (st.drafts![subjectId]) { delete st.drafts![subjectId]; log(st, 'discard_draft', subjectId); save(st); state = st; }
      return undefined;
    }),

    rollbackTheme: (subjectId, toVersion, expectedVersion) => run(() => {
      requireAdmin();
      requireSubject(subjectId);
      const st = structuredClone(load());
      const list = st.themes[subjectId] ?? [];
      const cur = latestVersion(st, subjectId);
      if (expectedVersion !== cur) throw new ApiError(409, `Đã có phiên bản mới hơn (v${cur}). Tải lại trước khi khôi phục.`, 'version_conflict');
      const snap = list.find((v) => v.version === toVersion);
      if (!snap) throw new ApiError(404, `Không có phiên bản v${toVersion}`, 'not_found');
      const r = validateThemeConfig({ ...snap, note: undefined }, THEME_PACKS);
      if (!r.ok) throw new ApiError(422, `Phiên bản v${toVersion} không còn hợp lệ: ${r.errors.join('; ')}`, 'invalid_config');
      const next: SubjectThemeConfig = { ...r.value, version: cur + 1, publishedAt: new Date(now()).toISOString(), publishedBy: ME.id, note: `Khôi phục từ v${toVersion}` };
      st.themes[subjectId] = [...list, next];
      log(st, 'rollback', subjectId, { version: next.version });
      save(st);
      state = st;
      return next;
    }),

    // ---------------- Ngành & trang Khóa học ----------------
    listPrograms: () => run(() => PROGRAMS.filter((p) => programSubjects(p.id).length > 0)),

    getProgramOverview: (programId) => run(() => {
      requireProgram(programId);
      const st = load();
      // Chỉ môn có module bài học đang bật (cờ đã áp cấu hình xuất bản của môn)
      const subs = programSubjects(programId).filter((s) => subjectOf(s.id, st)?.features.lessons);
      // Một lần đọc cho cả ngành (backend: WHERE subject_id IN (...) – tránh N+1)
      const lessonsBySubject = Object.fromEntries(subs.map((s) => [s.id, lessonsOf(st, s.id)]));
      return buildProgramOverview({
        program: PROGRAMS.find((p) => p.id === programId)!,
        subjects: subs,
        lessonsBySubject,
        modules: PROGRAM_MODULES,
        missions: MISSIONS,
        studyMinutes: null, // mock chưa có lịch sử thời gian học theo ngành -> UI ẩn dòng này
        certificate: {
          status: 'not_available',
          title: 'Chứng nhận khóa học',
          description: 'Hoàn thành toàn bộ các môn học và dự án cuối khóa để nhận Chứng nhận hoàn thành ngành. Hệ thống chưa phát hành chứng nhận.',
        },
      });
    }),

    getPublishedProgramTheme: (programId) => run(() => load().programThemes?.[programId]?.at(-1) ?? null),

    getAdminProgramThemeState: (programId) => run<AdminProgramThemeSummary>(() => {
      requireAdmin();
      requireProgram(programId);
      const st = load();
      return { programId, published: st.programThemes?.[programId]?.at(-1) ?? null, draft: st.programDrafts?.[programId] ?? null };
    }),

    listAdminProgramSubjects: (programId) => run(() => { requireAdmin(); requireProgram(programId); return programSubjects(programId); }),

    saveProgramThemeDraft: (input, expectedRevision) => run(() => {
      requireAdmin();
      requireProgram(input.programId);
      const r = validateProgramThemeConfig(input, PROGRAM_THEME_PACKS);
      if (!r.ok) throw new ApiError(422, r.errors.join('; '), 'invalid_config');
      const st = structuredClone(load());
      const cur = st.programDrafts![input.programId] ?? null;
      if ((cur?.revision ?? null) !== expectedRevision)
        throw new ApiError(409, 'Bản nháp đã được lưu bởi phiên khác. Tải lại để xem bản mới nhất.', 'draft_conflict');
      const draft: ProgramThemeDraft = {
        config: { ...r.value, version: 0, publishedAt: null },
        revision: (cur?.revision ?? 0) + 1,
        baseVersion: latestProgramVersion(st, input.programId),
        savedAt: new Date(now()).toISOString(),
        savedBy: ME.id,
      };
      st.programDrafts![input.programId] = draft;
      log(st, 'program_save_draft', input.programId, { revision: draft.revision });
      save(st);
      state = st;
      return draft;
    }),

    discardProgramThemeDraft: (programId) => run(() => {
      requireAdmin();
      const st = structuredClone(load());
      if (st.programDrafts![programId]) { delete st.programDrafts![programId]; log(st, 'program_discard_draft', programId); save(st); state = st; }
      return undefined;
    }),

    publishProgramTheme: (input, expectedVersion) => run(() => {
      requireAdmin();
      requireProgram(input.programId);
      const r = validateProgramThemeConfig(input, PROGRAM_THEME_PACKS);
      if (!r.ok) throw new ApiError(422, r.errors.join('; '), 'invalid_config');
      const st = structuredClone(load());
      const cur = latestProgramVersion(st, input.programId);
      if (expectedVersion !== cur)
        throw new ApiError(409, `Ngành này vừa được xuất bản phiên bản v${cur} bởi người khác. Tải lại trước khi áp dụng.`, 'version_conflict');
      const next: ProgramThemeConfig = { ...r.value, version: cur + 1, publishedAt: new Date(now()).toISOString(), publishedBy: ME.id };
      st.programThemes![input.programId] = [...(st.programThemes![input.programId] ?? []), next];
      delete st.programDrafts![input.programId];
      log(st, 'program_publish', input.programId, { version: next.version });
      save(st);
      state = st;
      return next;
    }),

    listProgramThemeVersions: (programId) => run(() => { requireAdmin(); return [...(load().programThemes?.[programId] ?? [])].reverse(); }),

    rollbackProgramTheme: (programId, toVersion, expectedVersion) => run(() => {
      requireAdmin();
      requireProgram(programId);
      const st = structuredClone(load());
      const list = st.programThemes![programId] ?? [];
      const cur = latestProgramVersion(st, programId);
      if (expectedVersion !== cur) throw new ApiError(409, `Đã có phiên bản mới hơn (v${cur}). Tải lại trước khi khôi phục.`, 'version_conflict');
      const snap = list.find((v) => v.version === toVersion);
      if (!snap) throw new ApiError(404, `Không có phiên bản v${toVersion}`, 'not_found');
      const r = validateProgramThemeConfig({ ...snap, note: undefined }, PROGRAM_THEME_PACKS);
      if (!r.ok) throw new ApiError(422, `Phiên bản v${toVersion} không còn hợp lệ: ${r.errors.join('; ')}`, 'invalid_config');
      const next: ProgramThemeConfig = { ...r.value, version: cur + 1, publishedAt: new Date(now()).toISOString(), publishedBy: ME.id, note: `Khôi phục từ v${toVersion}` };
      st.programThemes![programId] = [...list, next];
      log(st, 'program_rollback', programId, { version: next.version });
      save(st);
      state = st;
      return next;
    }),

    // ---------------- Bài tập & Kiểm tra ----------------
    listAssignments: (programId, query) => run(() => queryAssignments(assignmentScope(programId, query.subjectId).items, query)),

    getAssignmentsSummary: (programId, subjectId) => run(() => {
      const { subs, items } = assignmentScope(programId, subjectId);
      const recent: AssignmentRecentResult[] = items
        .filter((x) => x.result)
        .sort((a, b) => Date.parse(b.result!.at) - Date.parse(a.result!.at))
        .map((x) => ({ id: x.id, kind: x.kind, title: x.title, score: x.result!.score, maxScore: x.result!.maxScore, passed: x.result!.passed, at: x.result!.at,
          href: x.kind === 'test' ? `${ASSIGNMENT_LINKS.history}?muc=${encodeURIComponent(x.id)}` : undefined }));
      return buildAssignmentsSummary({
        programId, subjectId: subjectId ?? null, subjects: subs.map((s) => ({ id: s.id, name: s.name })), items,
        capabilities: { deadlines: false, resume: true, coinsLedger: true },
        links: ASSIGNMENT_LINKS,
        coinsEarned: items.reduce((t, x) => t + (x.coinsEarned ?? 0), 0),
        recent, now: now(),
      });
    }),

    // ---------------- Màn hình làm bài ----------------
    getAttemptEntry: (lessonId) => run(() => {
      const st = structuredClone(load());
      const { subject, lesson } = requireLesson(st, lessonId);
      seedAttempts(st, subject, lesson);
      st.attempts && Object.values(st.attempts).forEach((a) => a.lessonId === lessonId && expireIfNeeded(st, a));
      commit(st);
      const bank = hasQuestionBank(subject.id);
      const qn = bank ? buildLessonQuestions(subject.id, lesson).questions.length : 0;
      const latestDone = (mode: AttemptMode) => attemptsOf(st, lessonId, mode).filter((a) => a.status === 'submitted').reverse().sort((a, b) => Date.parse(b.submittedAt!) - Date.parse(a.submittedAt!))[0]?.id ?? null;
      const testsUsed = attemptsOf(st, lessonId, 'testing').filter((a) => a.status === 'submitted').length + (lesson.status === 'done' && !attemptsOf(st, lessonId, 'testing').length ? 1 : 0);
      const modes: AttemptModeOption[] = (['training', 'testing'] as const).map((mode) => {
        const pol = policyFor(mode);
        const active = attemptsOf(st, lessonId, mode).find((a) => a.status === 'in_progress')?.id ?? null;
        const exhausted = mode === 'testing' && !active && testsUsed >= ATTEMPT_POLICY.testing.maxAttempts;
        return {
          mode, label: MODE_LABEL[mode],
          description: mode === 'training' ? 'Luyện tập không giới hạn thời gian, có gợi ý, được làm lại.' : `Làm trong ${ATTEMPT_POLICY.testing.durationMinutes} phút, tự nộp khi hết giờ, kết quả hiện sau khi nộp.`,
          questionCount: qn, timeLimitSeconds: pol.timeLimitSeconds, rewardCoins: pol.reward?.potentialCoins ?? null,
          activeAttemptId: active, lastSubmittedAttemptId: latestDone(mode),
          canStart: bank && !exhausted,
          lockedReason: !bank ? 'Bài học chưa có ngân hàng câu hỏi trong hệ thống.' : exhausted ? 'Bạn đã dùng hết lượt kiểm tra của bài này.' : undefined,
        };
      });
      const entry: AttemptEntry = {
        lessonId, lessonTitle: lesson.title, subjectId: subject.id, subjectName: subject.name, programId: subject.programId, topicKey: lesson.iconKey,
        modes, subjectProgress: subjectProgress(st, subject.id),
      };
      return entry;
    }),

    startAttempt: (lessonId, mode, key) => run(() => {
      if (!key) throw new ApiError(400, 'Thiếu Idempotency-Key', 'bad_request');
      if (mode !== 'training' && mode !== 'testing') throw new ApiError(400, 'Chế độ chưa hỗ trợ ở cấp bài học', 'unsupported_mode');
      const st = structuredClone(load());
      const { subject, lesson } = requireLesson(st, lessonId);
      const priorKey = st.attemptKeys![`start:${key}`];
      if (priorKey && st.attempts![priorKey]) return toSession(st, st.attempts![priorKey]);
      if (!hasQuestionBank(subject.id)) throw new ApiError(409, 'Bài học chưa có ngân hàng câu hỏi trong hệ thống.', 'no_questions');
      seedAttempts(st, subject, lesson);
      // Đang có lượt cùng chế độ -> trả lại lượt đó (không tạo trùng khi nhiều tab / bấm lặp)
      let a = attemptsOf(st, lessonId, mode).find((x) => x.status === 'in_progress' && !expireIfNeeded(st, x));
      if (!a) {
        if (mode === 'testing') {
          const used = attemptsOf(st, lessonId, 'testing').filter((x) => x.status === 'submitted').length;
          if (used >= ATTEMPT_POLICY.testing.maxAttempts) throw new ApiError(409, 'Bạn đã dùng hết lượt kiểm tra của bài này.', 'attempts_exhausted');
        }
        a = newAttempt(lessonId, subject.id, mode, now());
        st.attempts![a.id] = a;
      }
      st.attemptKeys![`start:${key}`] = a.id;
      commit(st);
      return toSession(st, a);
    }),

    getAttempt: (id) => run(() => {
      const st = structuredClone(load());
      const a = requireAttempt(st, id);
      if (expireIfNeeded(st, a)) commit(st);
      return toSession(st, a);
    }),

    saveAttemptProgress: (id, body) => run(() => {
      const st = structuredClone(load());
      const a = requireAttempt(st, id);
      if (expireIfNeeded(st, a)) { commit(st); throw new ApiError(409, 'Đã hết thời gian làm bài – bài đã được tự động nộp.', 'attempt_closed', toSession(st, a)); }
      if (a.status !== 'in_progress') throw new ApiError(409, 'Lượt làm bài đã nộp, không thể lưu thêm.', 'attempt_closed', toSession(st, a));
      // Không ghi đè dữ liệu mới hơn bằng dữ liệu cũ: client phải gửi đúng version đang có
      if (body.baseVersion !== a.version) throw new ApiError(409, 'Bài làm vừa được cập nhật ở nơi khác.', 'version_conflict', toSession(st, a));
      const f = findLesson(a.lessonId)!;
      const qs = buildLessonQuestions(a.subjectId, f.lesson).questions;
      a.answers = sanitizeAnswers(qs, body.answers);
      a.flags = Array.isArray(body.flags) ? [...new Set(body.flags.filter((x) => qs.some((q) => q.id === x)))] : [];
      a.currentIndex = Math.max(0, Math.min(qs.length - 1, Math.trunc(Number(body.currentIndex) || 0)));
      a.version += 1;
      commit(st);
      return { version: a.version, savedAt: iso(now()), serverNow: iso(now()), deadlineAt: a.deadlineAt };
    }),

    submitAttempt: (id, body, key) => run(() => {
      if (!key) throw new ApiError(400, 'Thiếu Idempotency-Key', 'bad_request');
      const st = structuredClone(load());
      const a = requireAttempt(st, id);
      // Nộp lại (retry sau lỗi mạng, tab khác) -> trả kết quả đã ghi, không chấm/cộng xu lần hai
      if (a.status === 'submitted') return toResult(st, a);
      if (expireIfNeeded(st, a)) { commit(st); return toResult(st, a); }
      if (body.baseVersion === a.version || body.baseVersion === a.version - 1) {
        const qs = buildLessonQuestions(a.subjectId, findLesson(a.lessonId)!.lesson).questions;
        // Trong hạn: nhận đáp án cuối cùng client gửi kèm (đã làm sạch). Lệch version xa -> giữ bản đã lưu trên server.
        a.answers = sanitizeAnswers(qs, body.answers);
        a.flags = Array.isArray(body.flags) ? body.flags.filter((x) => qs.some((q) => q.id === x)) : a.flags;
      }
      finalize(st, a, Math.min(now(), a.deadlineAt ? Date.parse(a.deadlineAt) : now()));
      st.attemptKeys![`submit:${key}`] = a.id;
      commit(st);
      return toResult(st, a);
    }),

    getAttemptResult: (id) => run(() => {
      const st = structuredClone(load());
      const a = requireAttempt(st, id);
      if (expireIfNeeded(st, a)) commit(st);
      if (a.status !== 'submitted' || !a.result) throw new ApiError(409, 'Lượt làm bài chưa nộp.', 'not_submitted');
      return toResult(st, a);
    }),

    requestHint: (id, questionId, body, key) => run(() => {
      if (!key) throw new ApiError(400, 'Thiếu Idempotency-Key', 'bad_request');
      const st = structuredClone(load());
      const a = requireAttempt(st, id);
      const pol = policyFor(a.mode);
      if (!pol.hints.enabled) throw new ApiError(403, 'Chế độ này không có gợi ý.', 'hints_disabled');
      if (a.status !== 'in_progress') throw new ApiError(409, 'Lượt làm bài đã nộp.', 'attempt_closed');
      const f = findLesson(a.lessonId)!;
      const k = buildLessonQuestions(a.subjectId, f.lesson).key[questionId];
      if (!k) throw new ApiError(404, 'Câu hỏi không thuộc đề.', 'not_found');
      // Đã mua gợi ý câu này -> trả lại, không trừ xu lần nữa
      if (a.hints[questionId]) return { questionId, text: a.hints[questionId], coinsCharged: 0, balance: st.coins };
      const cost = pol.hints.costCoins;
      if (body.expectedCostCoins !== cost) throw new ApiError(409, `Giá gợi ý đã thay đổi (${cost} xu).`, 'price_changed');
      if (st.coins < cost) throw new ApiError(402, 'Không đủ xu để mở gợi ý.', 'insufficient_coins');
      a.hints[questionId] = k.hint;
      if (cost > 0) {
        st.coins -= cost;
        st.ledger!.push({ id: `tx_${st.ledger!.length + 1}_${now()}`, at: iso(now()), kind: 'redeem', title: `Gợi ý: ${f.lesson.title}`, amount: -cost, balanceAfter: st.coins });
      }
      st.attemptKeys![`hint:${key}`] = a.id;
      commit(st);
      return { questionId, text: k.hint, coinsCharged: cost, balance: st.coins };
    }),

    cloneThemeConfig: (fromSubjectId, targets) => run(() => {
      requireAdmin();
      requireSubject(fromSubjectId);
      const st = structuredClone(load());
      const src = st.drafts![fromSubjectId]?.config ?? st.themes[fromSubjectId]?.at(-1);
      if (!src) throw new ApiError(409, 'Môn nguồn chưa có cấu hình để nhân bản', 'nothing_to_clone');
      const cloned: string[] = [];
      for (const id of new Set(targets)) {
        if (id === fromSubjectId) continue;
        requireSubject(id);
        const cur = st.drafts![id];
        // Giữ icon riêng của môn đích; chỉ ghi vào BẢN NHÁP (học sinh không bị ảnh hưởng tới khi xuất bản)
        const keepIcon = cur?.config.subjectIcon ?? st.themes[id]?.at(-1)?.subjectIcon;
        st.drafts![id] = {
          config: { ...cloneable(src, id), ...(keepIcon && { subjectIcon: keepIcon }) },
          revision: (cur?.revision ?? 0) + 1,
          baseVersion: latestVersion(st, id),
          savedAt: new Date(now()).toISOString(),
          savedBy: ME.id,
        };
        log(st, `clone_from:${fromSubjectId}`, id, { revision: st.drafts![id].revision });
        cloned.push(id);
      }
      save(st);
      state = st;
      return { cloned };
    }),
  };
}
