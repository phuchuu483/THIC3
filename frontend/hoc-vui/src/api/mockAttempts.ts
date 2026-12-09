/**
 * MOCK BACKEND – ngân hàng câu hỏi + chính sách + chấm điểm của màn hình làm bài (chỉ dùng khi chưa có VITE_API_BASE_URL).
 * Backend thật đọc đề từ ngân hàng câu hỏi hiện có, chính sách từ cấu hình Training/Testing và chấm điểm phía server.
 * Đáp án đúng (KEY) chỉ nằm trong "server" mock, không gửi kèm phiên làm bài trước khi policy cho phép công bố.
 */
import type {
  AttemptAnswer, AttemptMode, AttemptPolicy, AttemptQuestion, Lesson, QuestionDifficulty, QuestionType,
} from './types';

interface BankItem {
  id: string;
  topic: string;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  prompt: string;
  options: [string, string, string, string];
  /** Chỉ số đáp án đúng (0..3). Nhiều phần tử = câu nhiều đáp án. */
  correct: number[];
  hint: string;
  explanation: string;
}

const LABELS = ['A', 'B', 'C', 'D'];

/**
 * Ngân hàng câu hỏi minh họa môn Quản trị kho hàng và tồn kho (biên soạn cho mock, không lấy từ ảnh mẫu).
 * Khoá topic trùng lesson.iconKey để ưu tiên câu cùng chủ đề bài học.
 */
const WAREHOUSE_BANK: BankItem[] = [
  { id: 'wh01', topic: 'inbound', type: 'single', difficulty: 'easy', prompt: 'Khi nhận hàng từ nhà cung cấp, chứng từ nào thường được đối chiếu với hàng thực nhận?',
    options: ['Phiếu giao hàng và đơn đặt hàng', 'Bảng lương nhân viên kho', 'Báo cáo tài chính năm', 'Hợp đồng thuê mặt bằng'], correct: [0],
    hint: 'Nghĩ tới giấy tờ thể hiện “đã đặt gì” và “đã giao gì”.', explanation: 'Đối chiếu phiếu giao hàng với đơn đặt hàng giúp phát hiện sai lệch số lượng, chủng loại trước khi nhập kho.' },
  { id: 'wh02', topic: 'inbound', type: 'single', difficulty: 'medium', prompt: 'Phát hiện một phần lô hàng nhập bị móp méo, ướt. Việc nên làm trước tiên là gì?',
    options: ['Nhập kho bình thường rồi xử lý sau', 'Lập biên bản, chụp ảnh và báo bộ phận mua hàng/nhà cung cấp', 'Tự tiêu hủy phần hàng hỏng', 'Chuyển ngay cho khách hàng'], correct: [1],
    hint: 'Cần bằng chứng để làm việc với nhà cung cấp.', explanation: 'Biên bản và hình ảnh là căn cứ khiếu nại, đổi trả; hàng lỗi không được nhập lẫn với hàng đạt.' },
  { id: 'wh03', topic: 'inbound', type: 'single', difficulty: 'easy', prompt: 'Thiết bị nào giúp ghi nhận hàng nhập nhanh và giảm sai sót nhập liệu?',
    options: ['Máy fax', 'Máy chiếu', 'Máy quét mã vạch', 'Loa thông báo'], correct: [2],
    hint: 'Thiết bị đọc mã trên nhãn hàng.', explanation: 'Quét mã vạch ghi nhận đúng mã hàng, số lượng vào hệ thống, hạn chế gõ tay sai.' },
  { id: 'wh04', topic: 'outbound', type: 'single', difficulty: 'easy', prompt: 'Nguyên tắc FIFO trong xuất kho có nghĩa là gì?',
    options: ['Hàng nhập trước xuất trước', 'Hàng nhập sau xuất trước', 'Xuất hàng có giá cao nhất trước', 'Xuất hàng ngẫu nhiên'], correct: [0],
    hint: 'First In, First Out.', explanation: 'FIFO giúp hàng không bị tồn lâu, giảm rủi ro lỗi thời, hư hỏng.' },
  { id: 'wh05', topic: 'outbound', type: 'single', difficulty: 'medium', prompt: 'Nguyên tắc FEFO phù hợp nhất với nhóm hàng nào?',
    options: ['Vật liệu xây dựng không có hạn dùng', 'Hàng có hạn sử dụng như thực phẩm, dược phẩm', 'Linh kiện kim loại', 'Giấy in văn phòng'], correct: [1],
    hint: 'First Expired, First Out.', explanation: 'FEFO ưu tiên xuất hàng hết hạn sớm hơn, phù hợp hàng có hạn sử dụng.' },
  { id: 'wh06', topic: 'outbound', type: 'single', difficulty: 'easy', prompt: 'Phiếu lấy hàng (picking list) cung cấp thông tin gì cho nhân viên kho?',
    options: ['Lịch nghỉ phép', 'Giá nhập của hàng', 'Mặt hàng, số lượng và vị trí cần lấy', 'Mức lương theo ca'], correct: [2],
    hint: 'Nhân viên cần biết lấy gì, bao nhiêu, ở đâu.', explanation: 'Picking list liệt kê mã hàng, số lượng và vị trí để lấy hàng chính xác, nhanh.' },
  { id: 'wh07', topic: 'stocktake', type: 'single', difficulty: 'easy', prompt: 'Kiểm kê định kỳ giúp doanh nghiệp điều gì?',
    options: ['Tăng giá bán sản phẩm', 'Phát hiện chênh lệch giữa sổ sách và thực tế', 'Giảm số lượng nhân viên', 'Đổi nhà cung cấp'], correct: [1],
    hint: 'So sánh số trên hệ thống với số đếm được.', explanation: 'Kiểm kê đối chiếu tồn kho thực tế với sổ sách để điều chỉnh và tìm nguyên nhân sai lệch.' },
  { id: 'wh08', topic: 'stocktake', type: 'multiple', difficulty: 'hard', prompt: 'Những nguyên nhân nào có thể gây chênh lệch tồn kho? (Chọn tất cả đáp án đúng)',
    options: ['Ghi nhận nhập/xuất sai', 'Hàng hư hỏng chưa được ghi nhận', 'Mất mát, thất thoát', 'Thay đổi logo công ty'], correct: [0, 1, 2],
    hint: 'Có nhiều hơn một đáp án đúng.', explanation: 'Sai sót ghi nhận, hư hỏng chưa ghi sổ và thất thoát đều làm số thực tế khác sổ sách.' },
  { id: 'wh09', topic: 'sku', type: 'single', difficulty: 'easy', prompt: 'Mã SKU được dùng để làm gì?',
    options: ['Định danh duy nhất từng mặt hàng/biến thể trong kho', 'Ghi mã số thuế doanh nghiệp', 'Đánh số nhân viên', 'Đánh số hóa đơn bán hàng'], correct: [0],
    hint: 'Stock Keeping Unit.', explanation: 'SKU phân biệt từng mặt hàng/biến thể để quản lý tồn kho chính xác.' },
  { id: 'wh10', topic: 'sku', type: 'single', difficulty: 'medium', prompt: 'Hai chiếc áo cùng mẫu nhưng khác kích cỡ nên được quản lý như thế nào?',
    options: ['Dùng chung một SKU', 'Mỗi kích cỡ một SKU riêng', 'Không cần SKU', 'Chỉ dùng mã vạch của nhà sản xuất cho cả hai'], correct: [1],
    hint: 'Khách đặt size nào thì kho phải biết còn bao nhiêu size đó.', explanation: 'Mỗi biến thể (size, màu) cần SKU riêng để theo dõi tồn kho từng loại.' },
  { id: 'wh11', topic: 'racking', type: 'single', difficulty: 'medium', prompt: 'Hàng có tần suất xuất cao nên được bố trí ở đâu?',
    options: ['Tầng kệ cao nhất', 'Cuối kho, xa cửa', 'Gần khu vực xuất hàng, vị trí dễ lấy', 'Khu vực ngoài trời'], correct: [2],
    hint: 'Giảm quãng đường di chuyển khi lấy hàng.', explanation: 'Đặt hàng xuất nhiều gần cửa xuất, ở tầm tay giúp rút ngắn thời gian lấy hàng.' },
  { id: 'wh12', topic: 'racking', type: 'single', difficulty: 'hard', prompt: 'Phân loại ABC trong quản lý kho dựa trên tiêu chí chính nào?',
    options: ['Màu sắc bao bì', 'Giá trị hoặc mức độ quan trọng của mặt hàng', 'Tên nhà cung cấp theo bảng chữ cái', 'Ngày nhập kho'], correct: [1],
    hint: 'Nhóm A thường ít mặt hàng nhưng chiếm phần lớn giá trị.', explanation: 'ABC xếp hàng theo giá trị/tầm quan trọng để ưu tiên kiểm soát nhóm A chặt chẽ hơn.' },
  { id: 'wh13', topic: 'safety', type: 'single', difficulty: 'easy', prompt: 'Điều nào sau đây đúng khi vận hành xe nâng trong kho?',
    options: ['Chở thêm người trên càng nâng', 'Chỉ người đã được đào tạo, có chứng chỉ mới vận hành', 'Nâng vượt tải trọng cho nhanh', 'Chạy tốc độ cao khi vào cua'], correct: [1],
    hint: 'An toàn và đúng quy định là trên hết.', explanation: 'Xe nâng chỉ do người được đào tạo vận hành, không chở người, không vượt tải.' },
  { id: 'wh14', topic: 'safety', type: 'multiple', difficulty: 'medium', prompt: 'Trang bị bảo hộ cơ bản khi làm việc trong kho gồm những gì? (Chọn tất cả đáp án đúng)',
    options: ['Mũ bảo hộ', 'Giày bảo hộ', 'Áo phản quang', 'Dép lê'], correct: [0, 1, 2],
    hint: 'Có nhiều hơn một đáp án đúng.', explanation: 'Mũ, giày bảo hộ và áo phản quang bảo vệ người lao động; dép lê không an toàn.' },
  { id: 'wh15', topic: 'safety', type: 'single', difficulty: 'easy', prompt: 'Lối thoát hiểm trong kho cần được duy trì như thế nào?',
    options: ['Luôn thông thoáng, có biển chỉ dẫn rõ ràng', 'Dùng tạm để chứa pallet', 'Khóa lại khi có người làm ca đêm', 'Che bớt để tiết kiệm diện tích'], correct: [0],
    hint: 'Nghĩ tới tình huống khẩn cấp.', explanation: 'Lối thoát hiểm phải luôn thông thoáng và dễ nhận biết để sơ tán an toàn.' },
  { id: 'wh16', topic: 'tracking', type: 'single', difficulty: 'medium', prompt: 'Tồn kho an toàn (safety stock) được duy trì nhằm mục đích gì?',
    options: ['Tăng chi phí lưu kho', 'Thay thế hoạt động kiểm kê', 'Phòng thiếu hàng khi nhu cầu hoặc thời gian giao hàng biến động', 'Giảm số lượng SKU'], correct: [2],
    hint: 'Một “vùng đệm” cho những biến động bất ngờ.', explanation: 'Safety stock giúp không bị đứt hàng khi nhu cầu tăng đột biến hoặc hàng về chậm.' },
  { id: 'wh17', topic: 'tracking', type: 'single', difficulty: 'hard', prompt: 'Điểm đặt hàng lại (ROP) thường được tính như thế nào?',
    options: ['Nhu cầu bình quân ngày × thời gian chờ hàng + tồn kho an toàn', 'Giá bán × số lượng bán', 'Tổng tồn kho chia đôi', 'Số nhân viên × số ca làm'], correct: [0],
    hint: 'Cần đủ hàng dùng trong lúc chờ đơn mới về.', explanation: 'ROP = nhu cầu trong thời gian chờ hàng + tồn kho an toàn; chạm mức này thì đặt hàng.' },
  { id: 'wh18', topic: 'tracking', type: 'single', difficulty: 'medium', prompt: 'Vòng quay hàng tồn kho cao thường cho thấy điều gì?',
    options: ['Hàng nằm kho quá lâu', 'Hàng được bán/sử dụng nhanh, ít tồn đọng', 'Kho quá nhỏ', 'Giá vốn hàng bán bằng 0'], correct: [1],
    hint: 'Hàng “quay vòng” nhiều lần trong kỳ.', explanation: 'Vòng quay cao nghĩa là hàng luân chuyển nhanh, vốn ít bị đọng trong kho.' },
  { id: 'wh19', topic: 'transport', type: 'single', difficulty: 'easy', prompt: 'Chứng từ nào cần đi kèm lô hàng khi giao cho khách?',
    options: ['Bảng chấm công', 'Phiếu giao hàng / phiếu xuất kho', 'Sổ quỹ tiền mặt', 'Báo cáo thuế quý'], correct: [1],
    hint: 'Người nhận cần ký xác nhận đã nhận hàng.', explanation: 'Phiếu giao hàng/phiếu xuất kho đi cùng lô hàng để bàn giao và ký nhận.' },
  { id: 'wh20', topic: 'transport', type: 'single', difficulty: 'medium', prompt: 'Khi xếp hàng lên xe giao nhiều điểm, cách xếp nào giúp giao nhanh hơn?',
    options: ['Xếp ngẫu nhiên cho đầy xe', 'Hàng nặng đặt trên cùng', 'Hàng giao sau xếp vào trong, hàng giao trước xếp ra ngoài', 'Xếp chắn kín cửa xe'], correct: [2],
    hint: 'Điểm giao đầu tiên cần lấy hàng dễ nhất.', explanation: 'Xếp theo thứ tự ngược lộ trình (LIFO trên xe) giúp dỡ hàng nhanh ở từng điểm.' },
];

/** Ngân hàng theo môn. Môn chưa có ngân hàng -> lối vào báo "chưa có câu hỏi" (không sinh câu giả). */
const BANKS: Record<string, BankItem[]> = { sub_wh: WAREHOUSE_BANK };

export const hasQuestionBank = (subjectId: string) => !!BANKS[subjectId]?.length;

export interface AnswerKey { [questionId: string]: { correct: string[]; points: number; hint: string; explanation: string } }

/**
 * Đề của một bài học: ưu tiên câu cùng chủ đề (lesson.iconKey), rồi các câu khác theo thứ tự ngân hàng; số câu = lesson.questionCount
 * (giới hạn bởi số câu có trong ngân hàng). Tất định để reload/nhiều tab ra cùng đề.
 */
export function buildLessonQuestions(subjectId: string, lesson: Pick<Lesson, 'id' | 'iconKey' | 'questionCount'>): { questions: AttemptQuestion[]; key: AnswerKey } {
  const bank = BANKS[subjectId] ?? [];
  const ordered = [...bank.filter((b) => b.topic === lesson.iconKey), ...bank.filter((b) => b.topic !== lesson.iconKey)].slice(0, Math.max(0, lesson.questionCount));
  const key: AnswerKey = {};
  const questions = ordered.map((b, i): AttemptQuestion => {
    const id = `${lesson.id}:${b.id}`;
    const optId = (j: number) => `${id}:${LABELS[j].toLowerCase()}`;
    key[id] = { correct: b.correct.map(optId), points: 1, hint: b.hint, explanation: b.explanation };
    return {
      id, order: i + 1, type: b.type, prompt: b.prompt, difficulty: b.difficulty, points: 1, topicKey: b.topic, hasHint: true,
      options: b.options.map((text, j) => ({ id: optId(j), label: LABELS[j], text })),
    };
  });
  return { questions, key };
}

/** Chính sách theo chế độ (backend thật đọc từ cấu hình module Training/Testing). */
export const ATTEMPT_POLICY = {
  training: { rewardCoins: 3, hintCostCoins: 5 },
  testing: { rewardCoins: 10, durationMinutes: 30, passPercent: 80, maxAttempts: 1, graceSeconds: 30 },
} as const;

export const MODE_LABEL: Record<AttemptMode, string> = { training: 'Bài tập', testing: 'Kiểm tra', mock_exam: 'Thi thử', wrong_review: 'Ôn câu sai' };

export function policyFor(mode: AttemptMode): AttemptPolicy {
  if (mode === 'testing' || mode === 'mock_exam') {
    const p = ATTEMPT_POLICY.testing;
    return {
      timeLimitSeconds: p.durationMinutes * 60, timerScope: 'attempt', allowBackNavigation: true, allowPause: false, allowFlag: true,
      reveal: 'after_submit', hints: { enabled: false, costCoins: 0 }, showMaxScore: true, showUnansweredOnSubmit: true, autoSubmitOnExpire: true,
      reward: { potentialCoins: p.rewardCoins, condition: `Đạt từ ${p.passPercent}% ở lượt đầu tiên` },
      rules: [
        `Thời gian ${p.durationMinutes} phút tính theo giờ máy chủ; tải lại trang hay đổi tab không dừng đồng hồ.`,
        'Hết giờ, bài làm được tự động nộp với các đáp án đã lưu.',
        'Không có gợi ý. Đáp án và kết quả từng câu chỉ hiện sau khi nộp.',
        'Bài làm được tự động lưu sau mỗi lần chọn đáp án.',
      ],
    };
  }
  const p = ATTEMPT_POLICY.training;
  return {
    timeLimitSeconds: null, timerScope: null, allowBackNavigation: true, allowPause: false, allowFlag: true,
    reveal: 'after_submit', hints: { enabled: true, costCoins: p.hintCostCoins }, showMaxScore: true, showUnansweredOnSubmit: true, autoSubmitOnExpire: false,
    reward: { potentialCoins: p.rewardCoins, condition: 'Hoàn thành bài lần đầu' },
    rules: [
      'Đọc kỹ đề: câu “Chọn tất cả đáp án đúng” có thể có nhiều đáp án.',
      'Bạn có thể quay lại để sửa câu trả lời trước khi nộp.',
      'Bài làm được tự động lưu.',
      `Gợi ý tốn ${p.hintCostCoins} xu/câu, có xác nhận trước khi trừ; mở lại gợi ý đã mua không mất thêm xu.`,
    ],
  };
}

/** Câu đã có câu trả lời hợp lệ (có lựa chọn / có chữ). */
export const isAnswered = (a: AttemptAnswer | undefined) => !!a && ((a.optionIds?.length ?? 0) > 0 || !!a.text?.trim());

/** Chấm điểm phía "server": câu nhiều đáp án phải chọn đúng và đủ (không cộng điểm từng phần). */
export function gradeAnswers(questions: AttemptQuestion[], key: AnswerKey, answers: Record<string, AttemptAnswer>) {
  let correct = 0, wrong = 0, skipped = 0, score = 0, maxScore = 0;
  const perQuestion: Record<string, boolean | null> = {};
  for (const q of questions) {
    const k = key[q.id];
    if (!k) continue;
    maxScore += k.points;
    const a = answers[q.id];
    if (!isAnswered(a)) { skipped++; perQuestion[q.id] = null; continue; }
    const picked = [...new Set(a.optionIds ?? [])].sort();
    const ok = picked.length === k.correct.length && [...k.correct].sort().every((x, i) => x === picked[i]);
    if (ok) { correct++; score += k.points; } else wrong++;
    perQuestion[q.id] = ok;
  }
  return { correct, wrong, skipped, score, maxScore, perQuestion };
}

/**
 * Làm sạch đáp án client gửi lên: bỏ câu không thuộc đề, option không thuộc câu, câu đơn chỉ giữ 1 lựa chọn, giới hạn độ dài chữ.
 * (Không tin dữ liệu client – backend thật làm tương tự.)
 */
export function sanitizeAnswers(questions: AttemptQuestion[], input: unknown): Record<string, AttemptAnswer> {
  const out: Record<string, AttemptAnswer> = {};
  if (!input || typeof input !== 'object') return out;
  const src = input as Record<string, AttemptAnswer>;
  for (const q of questions) {
    const a = src[q.id];
    if (!a || typeof a !== 'object') continue;
    if (q.type === 'text') {
      if (typeof a.text === 'string' && a.text.trim()) out[q.id] = { text: a.text.slice(0, 2000) };
      continue;
    }
    const valid = new Set(q.options?.map((o) => o.id));
    let ids = Array.isArray(a.optionIds) ? [...new Set(a.optionIds.filter((x) => typeof x === 'string' && valid.has(x)))] : [];
    if (q.type === 'single') ids = ids.slice(0, 1);
    if (ids.length) out[q.id] = { optionIds: ids };
  }
  return out;
}
