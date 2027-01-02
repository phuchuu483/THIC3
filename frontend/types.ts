export type Mode = 'training' | 'testing';
export type Page = 'community' | 'profile' | 'shop' | 'catalog' | 'lessons' | 'home' | 'attempt' | 'history' | 'readback' | 'review' | 'reviewOverview';
export type Table = 'majors' | 'courses' | 'questions' | 'users';
export type AdminTab = 'stations' | 'rooms' | 'play' | 'progression' | 'community' | Table | 'achievements' | 'shop-manager' | 'home' | 'profile' | 'giftcodes' | 'packs' | 'online' | 'submissions' | 'grades';
export interface User {
  examRooms?:boolean;
  localGrades?:boolean;
  pupilGrades?:boolean;
  id: number;
  username: string;
  email: string|null;
  first: string;
  last: string;
  role: 'admin' | 'user';
}
export type LoginResponse=User|{step:'pin'|'password'|'setup';remaining?:number;teacherRequired?:boolean};
export type LookupResult={username:string;name:string;existing:boolean;pinSaved?:boolean};
export type PinRequest={id:string;name:string;room:string;username:string;created:number;existing:boolean};
export type RecoveryStatus={state:'expired'}|{state:'done';username:string}|
 ({username:string;expires:number}&({state:'pending'|'denied'}|{state:'approved';temporary:string}));
export type RecoveryRequest={id:string;username:string;first:string;last:string;expires:number};
export interface AdminUser extends User {
  avatar: string|null;
  streak: number;
  points: number;
  coins: number;
  active: number;
  online: 0 | 1;
  seen: number;
  created: number;
  grants: number[];
}
export interface Major {
  active: number;
  banner?: string|null;
  id: number;
  name: string;
  total: number;
}
export interface Course {
  logo?: string|null;
  id: number;
  name: string;
  major: number;
  majorName: string;
}
export interface CourseDetails extends Omit<Course, 'majorName'> {
  size: number;
  active: number;
  testing_seconds: number | null;
}
export interface AdminCourse extends CourseDetails {
  majorName: string;
  total: number;
  extent: number;
}
export interface Question {
  id: number;
  body: string;
  options: string[];
  image?: string;
  interaction?: {kind:"matrix"|"select"|"multi"; rows:string[]; labels:string[]; limit?:number; distinct?:boolean; puzzle?:boolean; custom?:boolean; compact?:boolean};
  lesson: number;
  answer?: number;
  explanation?: string;
  source?: string;
  previous?: number | null;
}
export interface AdminQuestion extends Question {
  skill?: number;
  slot: number;
  course: number;
  majorName: string;
  courseName: string;
  active: number;
  answer: number;
}
export interface Gift {
  kind:'discount'|'product'|'coins';
  coins:number; product:string|null; title:string|null;
  start:string; end:string; perUser:number; used:number; version:number;
  id: number;
  code: string;
  quantity: number;
  percent: number;
  active: number;
}
export interface AdminData {
  questionCount?: number; // Present when the question bank has not been fetched.
  majors: Major[];
  courses: AdminCourse[];
  questions: AdminQuestion[];
  users: AdminUser[];
  giftcodes: Gift[];
}
export interface Lesson {
  lockedBy?: number;
  practiceAnswered?: number;
  firstSlot?: number;
  lastSlot?: number;
  practiceScore?: number;
  number: number;
  count: number;
  best: number;
  completed: boolean;
  tested: boolean;
  pending: Mode[];
}
export interface SubjectUI {
 theme?: ThemeChoice | null;
 courseIcon?: string; illustration?: string; badge?: string;
 enabled: boolean; pack: number; color: string; banner: string; background: string; mobile: string; mascot: string;
 position: number; brightness: number; opacity: number; overlay: number; density: 'balanced'|'airy'|'compact';
 columns: number; sidebar: boolean; greeting: string; flags: Record<string,boolean>; widgets: string[];
}
export interface ThemeChoice {scene:number|string; mascot:number|string; color:string; auto:boolean}
export type LearningInsights = {
 threshold:number; testing:number; passed:number; total:number; estimate:number|null;
 topics:{skill:number;lesson:number;total:number;correct:number;blank:number}[];
};
export interface HomeData {
  ranking?: {name:string;score:number}[];
  ui?: SubjectUI | null;
  course: CourseDetails;
  lessons: Lesson[];
  wrong: { lesson: number; total: number }[];
  calendar: Record<string, number>;
  bank: number;
  stats: { count: number; attempts?: number; completionPercent: number; studyHours: number };
}
export interface Summary {
  id: number;
  course: number;
  lesson: number | null;
  mode: Mode;
  size: number;
  started: number;
}
type OpenScore = { ended: null; percent: null; correct: null; wrong: null; duration: null };
type FinalScore = { ended: number; percent: number; correct: number; wrong: number; duration: number };
export type HistoryItem = Summary & FinalScore & { bookmarkCount: number };
interface AttemptData extends Summary {
  position: number;
  questions: Question[];
  answers: (number | null)[];
  marks: number[];
  version: string;
  deadline: number | null;
  serverTime: number;
  updated?: boolean;
  compact?: false;
}
export type AttemptDataUnion = (AttemptData & OpenScore) | FinishedAttempt;
import type {Receipt} from './journey';
export type FinishedAttempt = AttemptData & FinalScore & { points: number;rewardPending?:boolean;receipt?:Receipt;xp?:number;rate?:number; questions: (Question & { answer: number })[] };
export interface CompactProgress {
  compact: true;
  ended?: never;
  updated?: never;
  position: number;
  answers: (number | null)[];
  marks: number[];
  feedback: ({ index: number } & Partial<Question>)[];
}
export interface Feedback {
  reward?:{level:number;from:number;xp:number;coins:number};
  answer?: number;
  correct?: boolean;
  explanation?: string;
  source?: string;
  previous?: number | null;
}
export interface ReviewData {
  items: Question[];
  filter: string;
  position: number;
  results: { choice: number; feedback: Feedback }[];
  marks: Set<number>;
  saving: Set<number>;
}
export interface ResultLesson {
  id: number;
  course: string;
  lesson: number | null;
}
export interface Presence {
  online: number;
  offline: number;
}
export type Session =
  | { user: null; notes?: never }
  | {
      user: User;
      presence: Presence;
      notes?: Record<string, string>;
      courses?: Course[];
      home?: HomeData | null;
    };
export interface Thread {
  sent?: number | null;
  unread: number;
  reply: number | null;
  id: number;
  last: string;
  first: string;
  username: string;
  body: string | null;
}
export interface Conversation {
  messages: { id: number; body: string; reply: number; sent: number; sender:number }[];
  adminName: string | null;
  adminOnline: boolean;
  chatAllowed: boolean;
  canManageChat: boolean;
}
export interface State {
  user: User | null;
  admin: boolean;
  adminTab: AdminTab;
  adminData: AdminData | null;
  courses: Course[];
  course: CourseDetails | null;
  lessonMode?: 'overview'|'training'|'testing'|'history';
  roadmapSelection?: {user:number;course:number;lesson:number};
  home: HomeData | null;
  presence: Presence;
  page: Page;
  lesson: number | null;
  collapsed: boolean;
  menuOpen: boolean;
  foldedMajors: Set<number>;
  search: string;
  limit: number;
  questionMajor: number;
  questionCourse: number;
  questionLesson: number;
  questionType: string;
  questionStatus: ''|'1'|'0';
  questionAscending: boolean;
  courseMajor?: number;
  themeCourse?: number;
  dashboardTarget?:string;
  dashboardGrade?:{course:number;room:string;student?:number};
  tablePage: number;
  sound: boolean;
  month: Date;
  notes: Record<string, string>;
  history: HistoryItem[];
  historyPage: number;
  historyLimit: number;
  historySearch: string;
  selected: HistoryItem | null;
  readback: FinishedAttempt | null;
  readBookmarks: boolean;
  readIndex: number;
  readIndices: number[];
  attempt: AttemptDataUnion | null;
  review: ReviewData | null;
  warning: boolean;
  busy: boolean;
}

export type RewardRule={
 channel:'buy'|'claim'|'admin'|'review'|'code'|'locked'|'auto';
 event:string;start:number;end:number;limit:number;hidden:boolean;
 match:'all'|'any';course:number;period:'week'|'month'|'total';metric:'points'|'coins';
 top:number;training:number;testing:number;score:number;streak:number;
 issued:number;settled:boolean;
};
export type RewardAccess=RewardRule & {
 reason:string;pending:boolean;courseName?:string;
 values:Partial<Record<'top'|'training'|'testing'|'score'|'streak',number>>;
};

export type ExamPlan={source:'course'|'lesson'|'skill';groups:number[];allocation:'random'|'even'|'custom';quotas:number[]};
