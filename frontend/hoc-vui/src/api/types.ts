import type { ProgramThemeConfig, ProgramThemeDraft } from '../program/types';
import type { SubjectThemeConfig, SubjectThemeDraft } from '../theme/types';

export type Role = 'student' | 'admin';

export interface User {
  id: string;
  name: string;
  role: Role;
  roleLabel: string;
  avatarUrl?: string | null;
  level: number;
  levelProgress: number; // 0..1
}

/** Module chỉ hiển thị khi flag bật (tức là backend đã triển khai). */
export interface FeatureFlags {
  lessons: boolean;
  leaderboard: boolean;
  pointExchange: boolean;
  missions: boolean;
  badges: boolean;
  activity: boolean;
  shop: boolean;
}

export interface Subject {
  id: string;
  slug: string;
  name: string;
  /** Cấp độ/level của môn theo dữ liệu hệ thống (vd. "Level 1"). Không có thì không hiện. */
  levelLabel?: string;
  tagline: string;
  /** Khoá icon môn (registry SUBJECT_ICONS: computer, warehouse, math...). Không có -> "other". */
  iconKey?: string;
  /** Ngành/nhóm môn để lọc trong Admin (vd. "Tin học", "Logistics"). */
  category?: string;
  /** Ngành (chương trình) chứa môn. Quan hệ: ngành → môn → bài học. Thiếu = môn chưa thuộc ngành nào. */
  programId?: string;
  /** Khoá ánh xạ ảnh bìa/icon môn trong theme ngành (vd. "warehouse-management"). Không dùng tên/ID môn. */
  assetKey?: string;
  features: FeatureFlags;
  /** Link tới module có sẵn trong hệ thống (Training/Testing/Thi thử/Câu sai/Lịch sử). Thiếu thì ẩn. */
  modules?: { key: string; label: string; href: string }[];
}

export type LessonStatus = 'done' | 'in_progress' | 'not_started';

export interface Lesson {
  id: string;
  order: number;
  title: string;
  /** Khoá ánh xạ icon trong theme pack (cấu hình theo slug, không đổi tên bài). */
  iconKey: string;
  questionCount: number;
  status: LessonStatus;
  progress: number; // 0..100
  /** Route thật vào module Training/Testing của hệ thống. */
  href: string;
}

export interface LeaderEntry { userId: string; name: string; avatarUrl?: string | null; rank: number; coins: number }
export interface Mission { id: string; title: string; rewardCoins: number; done: boolean; progress?: { current: number; target: number; unit: string } }
export interface Badge { id: string; title: string; iconKey: string; earned: boolean }
export interface Activity { id: string; kind: 'test' | 'exercise' | 'mission'; title: string; at: string; coins: number }
export type ShopItemStatus = 'available' | 'coming_soon' | 'unavailable';

/**
 * Vật phẩm/trò chơi trong cửa hàng. Mọi trường do server trả (giá, trạng thái, phạm vi môn, quyền sở hữu).
 * Các trường mới đều tùy chọn để tương thích dữ liệu cũ.
 */
export interface Game {
  id: string;
  iconKey: string;
  title: string;
  description: string;
  priceCoins: number;
  tag?: 'hot' | 'new';
  owned: boolean;
  /** Route hợp lệ tới trò chơi đã mở khóa. Không có -> không hiện "Chơi ngay". */
  playHref?: string;
  /** Khóa danh mục (khớp ShopCategory.key). */
  category?: string;
  /** Thiếu = available. coming_soon: game chưa triển khai, không cho đổi. */
  status?: ShopItemStatus;
  /** Giá gốc khi có giảm giá (chỉ hiện nhãn giảm giá nếu có). */
  originalPriceCoins?: number;
  /** Thời hạn sử dụng sau khi đổi (ngày). null/thiếu = vĩnh viễn. */
  durationDays?: number | null;
  /** Quyền sử dụng / giới hạn (vd. thẻ hỗ trợ chỉ dùng trong luyện tập). */
  usageNote?: string;
  /** Hạn quyền sở hữu hiện tại (ISO). */
  expiresAt?: string | null;
}

export interface ShopCategory { key: string; label: string; iconKey?: string }

/** Gói ưu đãi: chỉ hiện khi backend có cấu hình. */
export interface ShopOffer {
  id: string;
  iconKey: string;
  title: string;
  description: string;
  priceCoins: number;
  originalPriceCoins?: number;
  durationDays?: number | null;
  /** Vật phẩm được cấp quyền khi đổi gói. */
  itemIds: string[];
  owned: boolean;
  expiresAt?: string | null;
  status?: ShopItemStatus;
  usageNote?: string;
}

export interface ShopCatalog {
  categories: ShopCategory[];
  items: Game[];
  offers: ShopOffer[];
}

export type RedeemKind = 'item' | 'offer';
export interface RedeemRequest {
  kind: RedeemKind;
  id: string;
  /** Giá client đang hiển thị. Server KHÔNG dùng để tính tiền, chỉ để báo "giá đã thay đổi" (409 price_changed). */
  expectedPriceCoins: number;
}
export interface RedeemResult {
  ok: boolean;
  /** Số dư sau giao dịch do server tính. */
  coins: number;
  message: string;
  transactionId: string;
  expiresAt?: string | null;
}

export interface WalletTransaction {
  id: string;
  at: string;
  kind: 'redeem' | 'earn' | 'refund' | 'adjust';
  title: string;
  /** Âm = trừ xu. */
  amount: number;
  balanceAfter: number;
}

export interface Dashboard {
  coins: number;
  points: number;
  exchange: { points: number; coins: number };
  lastExchange?: { label: string; score: string; coins: number } | null;
  streakDays: number;
  studyMinutesToday: number;
  lessons: Lesson[];
  leaderboard: {
    top: LeaderEntry[];
    me: { rank: number; coins: number } | null;
    /**
     * Đại lượng xếp hạng (giá trị nằm trong trường `coins` của từng dòng để tương thích dữ liệu cũ):
     * 'coins_earned' = xu kiếm được trong kỳ, 'points' = điểm thành tích. KHÔNG phải số dư ví. Thiếu = dữ liệu cũ (nhãn "xu").
     */
    metric?: 'coins_earned' | 'points';
    /** Phạm vi xếp hạng theo phân quyền (vd. "Lớp 10A1", "Ngành Logistics"). */
    scopeLabel?: string;
    /** Trang chi tiết bảng xếp hạng (nếu hệ thống có). */
    detailHref?: string;
  };
  missions: Mission[];
  badges: Badge[];
  activity: Activity[];
  shopPreview: Game[];
}

export interface PurchaseResult { ok: boolean; coins: number; game: Game; message: string }

export interface ApiClient {
  getMe(): Promise<User>;
  listSubjects(): Promise<Subject[]>;
  getDashboard(subjectId: string): Promise<Dashboard>;
  listShop(subjectId: string): Promise<Game[]>;
  /** idempotencyKey giúp server không trừ xu hai lần khi bấm lặp/thử lại. */
  purchaseGame(subjectId: string, gameId: string, idempotencyKey: string): Promise<PurchaseResult>;
  /** Danh mục cửa hàng theo môn (category, item, ưu đãi, quyền sở hữu). */
  getShopCatalog(subjectId: string): Promise<ShopCatalog>;
  /** Đổi xu. Server kiểm tra giá/số dư/quyền/hạn và trừ xu + cấp quyền + ghi sổ trong 1 transaction. */
  redeem(subjectId: string, req: RedeemRequest, idempotencyKey: string): Promise<RedeemResult>;
  /** Lịch sử ví xu của người dùng. */
  listWalletTransactions(subjectId: string): Promise<WalletTransaction[]>;
  getPublishedTheme(subjectId: string): Promise<SubjectThemeConfig | null>;
  listThemeVersions(subjectId: string): Promise<SubjectThemeConfig[]>;
  /**
   * Xuất bản (Admin). expectedVersion = version bản đã xuất bản mà admin đang sửa;
   * server trả 409 version_conflict nếu đã có người xuất bản bản mới hơn. Xuất bản xong bản nháp bị xoá.
   */
  publishTheme(config: SubjectThemeConfig, expectedVersion?: number): Promise<SubjectThemeConfig>;

  // ---- Admin: cấu hình giao diện theo môn (draft/published tách riêng) ----
  /** Trạng thái UI của mọi môn (cho danh sách môn Admin). */
  listAdminThemeSummaries(): Promise<AdminThemeSummary[]>;
  getAdminThemeState(subjectId: string): Promise<AdminThemeSummary>;
  /** Lưu nháp. expectedRevision = revision nháp đang sửa (null nếu chưa có nháp); lệch -> 409 draft_conflict. */
  saveThemeDraft(config: SubjectThemeConfig, expectedRevision: number | null): Promise<SubjectThemeDraft>;
  discardThemeDraft(subjectId: string): Promise<void>;
  /** Rollback = tạo phiên bản MỚI từ snapshot cũ (không xoá lịch sử/audit). */
  rollbackTheme(subjectId: string, toVersion: number, expectedVersion: number): Promise<SubjectThemeConfig>;
  /** Nhân bản cấu hình UI (không copy dữ liệu học tập) sang bản nháp của các môn đích. */
  cloneThemeConfig(fromSubjectId: string, toSubjectIds: string[]): Promise<{ cloned: string[] }>;

  // ---- Ngành & trang Khóa học ----
  /** Ngành người dùng được phép xem (đã lọc quyền + trạng thái xuất bản). */
  listPrograms(): Promise<Program[]>;
  getProgramOverview(programId: string): Promise<ProgramOverview>;
  /** Theme ngành đã xuất bản (học sinh). null = chưa cấu hình -> theme mặc định. */
  getPublishedProgramTheme(programId: string): Promise<ProgramThemeConfig | null>;

  // ---- Admin: giao diện trang Khóa học theo ngành (draft/published tách riêng) ----
  getAdminProgramThemeState(programId: string): Promise<AdminProgramThemeSummary>;
  /** Danh sách môn của ngành cho Admin (kể cả môn học sinh chưa có quyền), không kèm tiến độ. */
  listAdminProgramSubjects(programId: string): Promise<Subject[]>;
  saveProgramThemeDraft(config: ProgramThemeConfig, expectedRevision: number | null): Promise<ProgramThemeDraft>;
  discardProgramThemeDraft(programId: string): Promise<void>;
  publishProgramTheme(config: ProgramThemeConfig, expectedVersion: number): Promise<ProgramThemeConfig>;
  listProgramThemeVersions(programId: string): Promise<ProgramThemeConfig[]>;
  rollbackProgramTheme(programId: string, toVersion: number, expectedVersion: number): Promise<ProgramThemeConfig>;

  // ---- Bài tập & Kiểm tra (cấp ngành; server lọc theo quyền user/ngành/môn) ----
  /** Danh sách bài tập (Training) + bài kiểm tra (Testing) của ngành, lọc/sắp xếp/phân trang phía server. */
  listAssignments(programId: string, query: AssignmentsQuery, opts?: { signal?: AbortSignal }): Promise<AssignmentsPage>;
  /** KPI, tiến độ, bài sắp đến hạn, kết quả gần đây theo phạm vi ngành (+ môn nếu chọn). */
  getAssignmentsSummary(programId: string, subjectId?: string | null, opts?: { signal?: AbortSignal }): Promise<AssignmentsSummary>;

  // ---- Màn hình làm bài (Training / Testing / Thi thử / Ôn câu sai) – server sở hữu lượt làm, thời hạn, chấm điểm, xu ----
  /** Lối vào bài học: chế độ được phép + lượt đang làm (để mở đúng câu) + lượt đã nộp gần nhất. Không tạo lượt mới. */
  getAttemptEntry(lessonId: string): Promise<AttemptEntry>;
  /**
   * Bắt đầu lượt làm. Server trả lại lượt ĐANG LÀM cùng chế độ nếu đã có (không tạo trùng khi bấm lặp / nhiều tab).
   * Idempotency-Key chống tạo hai lượt khi thử lại sau lỗi mạng.
   */
  startAttempt(lessonId: string, mode: AttemptMode, idempotencyKey: string): Promise<AttemptSession>;
  /** Phiên làm bài (chỉ chủ sở hữu). Kèm serverNow để client tính đồng hồ theo giờ server. */
  getAttempt(attemptId: string): Promise<AttemptSession>;
  /**
   * Lưu nháp. baseVersion = version client đang giữ; lệch -> 409 version_conflict (kèm phiên mới nhất trong lỗi).
   * Hết giờ / đã nộp -> 409 attempt_closed. Server bỏ qua đáp án cho câu không thuộc đề.
   */
  saveAttemptProgress(attemptId: string, body: AttemptProgressInput): Promise<AttemptSaveResult>;
  /** Nộp bài: server chấm + kiểm hạn + cộng xu trong 1 transaction. Đã nộp -> trả lại kết quả đã ghi (idempotent). */
  submitAttempt(attemptId: string, body: AttemptProgressInput, idempotencyKey: string): Promise<AttemptResult>;
  getAttemptResult(attemptId: string): Promise<AttemptResult>;
  /** Gợi ý (chỉ khi policy cho phép). Phí (nếu có) trừ phía server, idempotent theo (lượt, câu). */
  requestHint(attemptId: string, questionId: string, body: { expectedCostCoins: number }, idempotencyKey: string): Promise<AttemptHint>;
}

// ---------------- Màn hình làm bài ----------------

/** training = Bài tập (luyện tập), testing = Kiểm tra, mock_exam = Thi thử, wrong_review = Ôn câu sai. */
export type AttemptMode = 'training' | 'testing' | 'mock_exam' | 'wrong_review';
export type QuestionType = 'single' | 'multiple' | 'text';
export type QuestionDifficulty = 'easy' | 'medium' | 'hard';

/** Media thật của câu hỏi (do backend trả). src là URL/asset đã kiểm duyệt; width/height để giữ tỷ lệ. */
export interface QuestionMedia { kind: 'image'; src: string; alt: string; width?: number; height?: number }

export interface AttemptOption { id: string; label: string; text: string; media?: QuestionMedia | null }

export interface AttemptQuestion {
  id: string;
  /** Số thứ tự theo đề (1-based). */
  order: number;
  type: QuestionType;
  prompt: string;
  media?: QuestionMedia | null;
  options?: AttemptOption[];
  /** Có dữ liệu mới hiển thị. */
  difficulty?: QuestionDifficulty | null;
  points?: number | null;
  /** Khoá chủ đề -> icon chủ đề (cấu hình theme). */
  topicKey?: string;
  /** Có gợi ý (nội dung gợi ý chỉ trả về qua requestHint). */
  hasHint?: boolean;
  /** Chỉ có khi policy cho phép công bố (xem lại sau khi nộp / Training hiện ngay). */
  review?: { correctOptionIds?: string[]; explanation?: string; correct?: boolean | null } | null;
}

export interface AttemptAnswer { optionIds?: string[]; text?: string }

/** Chính sách theo chế độ – server quyết định, client chỉ hiển thị/thi hành phía UI. */
export interface AttemptPolicy {
  /** Thời lượng toàn bài (giây). null = không giới hạn. */
  timeLimitSeconds: number | null;
  /** attempt = đếm cho cả bài; question = theo từng câu (deadline từng câu do server trả). */
  timerScope: 'attempt' | 'question' | null;
  allowBackNavigation: boolean;
  /** Tạm dừng chỉ khi backend hỗ trợ và mode cho phép (không kéo dài hạn kiểm tra). */
  allowPause: boolean;
  allowFlag: boolean;
  /** Khi nào được xem đúng/sai: ngay khi trả lời (Training), sau khi nộp, sau khi công bố, không bao giờ. */
  reveal: 'immediate' | 'after_submit' | 'after_publish' | 'never';
  hints: { enabled: boolean; costCoins: number };
  showMaxScore: boolean;
  /** Cho biết số câu chưa trả lời ở hộp xác nhận nộp. */
  showUnansweredOnSubmit: boolean;
  autoSubmitOnExpire: boolean;
  /** Xu tối đa có thể nhận theo chính sách thật + điều kiện (vd. "Đạt từ 80%"). null = không hiển thị. */
  reward: { potentialCoins: number | null; condition?: string } | null;
  /** Quy tắc làm bài dạng văn bản (server/admin cấu hình). */
  rules: string[];
}

export interface AttemptSession {
  id: string;
  mode: AttemptMode;
  /** Nhãn chế độ hiển thị (vd. "Bài tập", "Kiểm tra"). */
  modeLabel: string;
  status: 'in_progress' | 'submitted' | 'expired';
  lessonId: string;
  lessonTitle: string;
  subjectId: string;
  subjectName: string;
  programId?: string;
  questions: AttemptQuestion[];
  answers: Record<string, AttemptAnswer>;
  flags: string[];
  currentIndex: number;
  /** Tăng mỗi lần lưu thành công (chống ghi đè bằng dữ liệu cũ). */
  version: number;
  startedAt: string;
  /** Hạn nộp theo giờ server. null = không giới hạn. */
  deadlineAt: string | null;
  /** Giờ server lúc trả response. */
  serverNow: string;
  policy: AttemptPolicy;
  maxScore: number | null;
  /** Tiến độ MÔN (số bài hoàn thành) – khác tiến độ lượt làm (số câu đã trả lời). */
  subjectProgress?: { lessonsDone: number; lessonsTotal: number } | null;
  /** Gợi ý đã mở trong lượt này (không trừ xu lần nữa). */
  hints?: Record<string, string>;
}

export interface AttemptProgressInput {
  answers: Record<string, AttemptAnswer>;
  currentIndex: number;
  flags: string[];
  baseVersion: number;
}
export interface AttemptSaveResult { version: number; savedAt: string; serverNow: string; deadlineAt: string | null }

export interface AttemptModeOption {
  mode: AttemptMode;
  label: string;
  description: string;
  questionCount: number;
  timeLimitSeconds: number | null;
  rewardCoins: number | null;
  /** Lượt đang làm của chế độ này (mở đúng câu). */
  activeAttemptId?: string | null;
  lastSubmittedAttemptId?: string | null;
  canStart: boolean;
  lockedReason?: string;
}

export interface AttemptEntry {
  lessonId: string;
  lessonTitle: string;
  subjectId: string;
  subjectName: string;
  programId?: string;
  topicKey?: string;
  modes: AttemptModeOption[];
  subjectProgress: { lessonsDone: number; lessonsTotal: number };
}

export interface AttemptResult {
  attemptId: string;
  mode: AttemptMode;
  modeLabel: string;
  lessonId: string;
  lessonTitle: string;
  subjectId: string;
  subjectName: string;
  /** pending = chờ công bố (kỳ thi chưa công bố điểm/đáp án). */
  status: 'graded' | 'pending';
  score: number | null;
  maxScore: number | null;
  correct: number | null;
  wrong: number | null;
  skipped: number | null;
  passed: boolean | null;
  durationSeconds: number;
  /** Xu thực nhận (ledger) – 0 khi đã nhận trước đó / không đạt. */
  coinsAwarded: number;
  coinsNote?: string;
  submittedAt: string;
  subjectProgress: { lessonsDone: number; lessonsTotal: number } | null;
  actions: { review?: string; wrongAnswers?: string; retry?: string; nextLesson?: { href: string; title: string } | null; course?: string };
}

export interface AttemptHint { questionId: string; text: string; coinsCharged: number; balance: number | null }

// ---------------- Bài tập & Kiểm tra ----------------

/** exercise = Bài tập (module Training); test = Kiểm tra (module Testing). */
export type AssignmentKind = 'exercise' | 'test';
/** Trạng thái do server tính (deadline theo giờ server, giới hạn lượt, quyền). Client không tự suy ra. */
export type AssignmentStatus = 'not_started' | 'in_progress' | 'completed' | 'overdue' | 'locked';
export type AssignmentTab = 'all' | 'exercise' | 'test' | 'completed' | 'todo' | 'overdue';
export type AssignmentSort = 'newest' | 'due';

/** Kết quả đã chấm của lượt tính điểm (theo quy tắc chấm hiện có). */
export interface AssignmentResult {
  score: number;
  maxScore: number;
  /** null = bài không có ngưỡng đạt (không tính vào tỷ lệ đạt). */
  passed: boolean | null;
  at: string;
}

/**
 * Một mục Bài tập/Kiểm tra. `id` định danh theo entity thật (vd. lessonId + mode) để Training và Testing
 * dùng chung bài học không bị nhầm lượt làm. Mọi href do backend trả (route module Training/Testing hiện có).
 */
export interface AssignmentItem {
  id: string;
  kind: AssignmentKind;
  lessonId: string;
  subjectId: string;
  subjectName: string;
  title: string;
  /** Khoá chủ đề (lesson.iconKey) -> icon chủ đề trong theme. */
  topicKey?: string;
  /** Khoá ảnh bìa (thường = Subject.assetKey) -> cover trong theme. */
  coverKey?: string;
  questionCount: number;
  /** Thời lượng toàn bài (phút). null = không giới hạn. */
  durationMinutes: number | null;
  /** Hạn nộp (ISO, giờ server). Thiếu/null = không có hạn. */
  dueAt?: string | null;
  status: AssignmentStatus;
  /** Xu dự kiến theo chính sách thưởng hiện tại. Thiếu = không hiển thị. */
  rewardCoins?: number | null;
  /** Xu đã nhận cho mục này (theo ledger). */
  coinsEarned?: number | null;
  result?: AssignmentResult | null;
  /** Lý do khoá (chưa mở, hết lượt, chưa đủ điều kiện…). */
  lockedReason?: string;
  /** Route hợp lệ theo quyền: chỉ có khi server cho phép hành động đó. */
  actions: { start?: string; resume?: string; review?: string; retry?: string };
  /** Quy tắc thưởng khi làm lại (vd. "Làm lại không nhận thêm xu"). */
  retryNote?: string;
  publishedAt: string;
}

export interface AssignmentsQuery {
  tab: AssignmentTab;
  /** null/undefined = tất cả môn của ngành mà user được xem. */
  subjectId?: string | null;
  status?: AssignmentStatus | null;
  sort: AssignmentSort;
  q?: string;
  page: number;
  pageSize: number;
}

export interface AssignmentsPage {
  items: AssignmentItem[];
  /** Tổng số mục khớp bộ lọc (không phải tổng toàn ngành). */
  total: number;
  page: number;
  pageSize: number;
}

export interface AssignmentRecentResult {
  id: string;
  kind: AssignmentKind;
  title: string;
  score: number;
  maxScore: number;
  passed: boolean | null;
  at: string;
  /** Link lịch sử lượt làm (chỉ khi được phép xem). */
  href?: string;
}

/** GET /programs/:id/assignments/summary – mọi số theo phạm vi ngành/môn + quyền của user hiện tại. */
export interface AssignmentsSummary {
  programId: string;
  subjectId: string | null;
  /** Môn của ngành user được xem (cho bộ lọc). */
  subjects: { id: string; name: string }[];
  /** Hệ thống có hỗ trợ hay không. false -> UI ẩn tab/khu vực tương ứng, không hiện số giả. */
  capabilities: { deadlines: boolean; resume: boolean; coinsLedger: boolean };
  /** Số mục đang có (đủ điều kiện, theo quyền). */
  exercises: number;
  tests: number;
  /** Số MỤC đã hoàn thành (mục duy nhất, không đếm số lượt thử). */
  completed: { exercises: number; tests: number };
  /** Tỷ lệ đạt = passed / graded (mục có kết quả được đánh giá đạt/không đạt). graded = 0 -> UI hiện "—". */
  pass: { passed: number; graded: number };
  /** Tổng xu nhận từ làm bài theo ledger. null = chưa có ledger -> UI hiện "—". */
  coinsEarned: number | null;
  /** Hạn gần nhất tăng dần (chỉ khi capabilities.deadlines). */
  upcoming: AssignmentItem[];
  recent: AssignmentRecentResult[];
  /** Module có sẵn của hệ thống chính. Thiếu = ẩn lối vào. */
  links: { mockExam?: string; wrongAnswers?: string; history?: string };
}

// ---------------- Ngành (chương trình) & trang Khóa học ----------------

/** Ngành / chương trình học. Tên, mô tả do backend trả (Admin quản lý), không hard-code trong component. */
export interface Program {
  id: string;
  slug: string;
  name: string;
  /** Mô tả ngắn hiển thị trên hero (văn bản thuần, render bằng HTML/React, không dangerouslySetInnerHTML). */
  description?: string;
}

/** Module của trang Khóa học. `supported` do backend quyết định; Admin chỉ TẮT được module đã hỗ trợ. */
export type ProgramModuleKey = 'subjects' | 'roadmap' | 'practice' | 'assessment' | 'resources' | 'achievements' | 'missions' | 'certificate';

export type ProgramSubjectStatus = 'not_started' | 'in_progress' | 'completed';

export interface ProgramLessonRef {
  id: string;
  order: number;
  title: string;
  status: LessonStatus;
  href: string;
}

/** Một môn trong ngành, kèm tiến độ của CHÍNH người dùng đang đăng nhập (server tính). */
export interface ProgramSubject {
  id: string;
  name: string;
  description?: string;
  assetKey?: string;
  iconKey?: string;
  /** Thứ tự hiển thị theo dữ liệu (đã áp thứ tự Admin nếu có). */
  order: number;
  status: ProgramSubjectStatus;
  lessonsDone: number;
  lessonsTotal: number;
  /** 0..100 = lessonsDone / lessonsTotal (0 khi môn chưa có bài). */
  progress: number;
  /** locked: học sinh chưa có quyền học môn này (vẫn thấy để biết lộ trình). */
  access: 'open' | 'locked';
  /** Bài nên học tiếp trong môn (bài đang học dở, nếu không thì bài chưa học đầu tiên). */
  nextLesson?: ProgramLessonRef | null;
  /** Danh sách bài (cho tab Lộ trình học). */
  lessons: ProgramLessonRef[];
}

/** Thống kê ngành. Trường thiếu/undefined = hệ thống không có dữ liệu -> UI ẩn thẻ đó (không hiện số giả). */
export interface ProgramStats {
  subjects: number;
  lessons: number;
  practices?: number;
  tests?: number;
  projects?: number;
}

export interface ProgramProgressSummary {
  lessonsDone: number;
  lessonsTotal: number;
  /** round(lessonsDone / lessonsTotal * 100); mẫu số 0 -> 0. */
  percent: number;
  subjectsCompleted: number;
  subjectsTotal: number;
  /** Tổng phút học hợp lệ (không cộng trùng). null = hệ thống chưa ghi nhận -> UI ẩn. */
  studyMinutes: number | null;
}

export interface ProgramContinue {
  subjectId: string;
  subjectName: string;
  lessonId: string;
  lessonTitle: string;
  href: string;
}

export interface ProgramAchievement {
  id: string;
  /** Khoá icon trong theme ngành (badges). */
  iconKey: string;
  title: string;
  earned: boolean;
}

export interface ProgramCertificate {
  /** not_available: hệ thống chưa phát hành chứng nhận -> UI hiện nhãn "Minh họa". */
  status: 'not_available' | 'locked' | 'eligible' | 'issued';
  title: string;
  description: string;
  href?: string;
}

/** GET /programs/:id/overview – mọi số liệu theo quyền và dữ liệu của người dùng hiện tại. */
export interface ProgramOverview {
  program: Program;
  subjects: ProgramSubject[];
  stats: ProgramStats;
  progress: ProgramProgressSummary;
  continue: ProgramContinue | null;
  /** Module backend đã hỗ trợ cho ngành này. */
  modules: Record<ProgramModuleKey, boolean>;
  achievements: ProgramAchievement[] | null;
  missions: Mission[] | null;
  certificate: ProgramCertificate | null;
}

export interface AdminProgramThemeSummary {
  programId: string;
  published: ProgramThemeConfig | null;
  draft: ProgramThemeDraft | null;
}

export interface AdminThemeSummary {
  subjectId: string;
  published: SubjectThemeConfig | null;
  draft: SubjectThemeDraft | null;
}

export class ApiError extends Error {
  /** code máy đọc được (vd. insufficient_coins, price_changed, already_owned, not_available, shop_disabled). */
  constructor(public status: number, message: string, public code?: string, public data?: unknown) { super(message); }
}
