export type RoleId =
  | 'admin'
  | 'guru_kelas'
  | 'guru_pai'
  | 'guru_mengaji'
  | 'guru_pjok'
  | 'guru_bk'
  | 'orang_tua'
  | 'siswa';

export type AdultEvaluatorRole =
  | 'guru_kelas'
  | 'guru_pai'
  | 'guru_mengaji'
  | 'guru_pjok'
  | 'guru_bk'
  | 'orang_tua';

export type EvaluatorWeightMap = Record<AdultEvaluatorRole, number>;

export type RatingLevel = 'Exceptional' | 'A' | 'B' | 'C' | 'Defisit';

export type StudentMood = 'senang' | 'semangat' | 'tenang' | 'gugup' | 'bangga';

export type StudentThemeId = 'blue' | 'emerald' | 'indigo' | 'orange' | 'pink';

export interface RatingScaleItem {
  level: RatingLevel;
  score: 5 | 4 | 3 | 2 | 1;
  shortLabel: string;
  predicate: string;
  description: string;
  surfaceClass: string;
  textClass: string;
  borderClass: string;
}

export interface Indicator {
  code: string;
  name: string;
  aspectId: string;
  description: string;
}

export interface Aspect {
  id: string;
  order: number;
  name: string;
  childFriendlyName: string;
  description: string;
  defaultWeight: number;
  ownerRoles: RoleId[];
  indicators: Indicator[];
}

export interface Student {
  id: string;
  nis: string;
  name: string;
  nickname: string;
  className: string;
  gender: 'L' | 'P';
  avatarUrl: string;
  pin: string;
  parentId?: string;
  hobby: string;
  quote: string;
  bannerTheme?: StudentThemeId;
}

export interface UserAccount {
  id: string;
  name: string;
  role: RoleId;
  roleLabel: string;
  scopeSummary: string;
  description: string;
  assignedClass?: string;
  linkedStudentIds?: string[];
}

export interface TrimesterPeriod {
  id: string;
  label: string;
  academicYear: string;
  dateRange: string;
  slcSchedule: string;
}

export interface StudentReflection {
  proudOf: string;
  nextGoal: string;
  favoriteSubject?: string;
  favoriteSubjectTips?: string;
  challengingSubject?: string;
  challengePlan?: string;
}

export interface ParentSignOff {
  appreciation: string;
  commitment: string;
  signerName: string;
  signedAt: string;
  isSigned: boolean;
}

export interface StudentAssessmentRecord {
  studentId: string;
  periodId: string;
  evaluatorScores: Partial<Record<AdultEvaluatorRole, Record<string, RatingLevel>>>;
  selfScores: Record<string, RatingLevel>;
  aspectSelfScores?: Record<string, RatingLevel>;
  studentReflection?: StudentReflection;
  slcMood?: StudentMood;
  parentSignOff?: ParentSignOff;
  teacherNotes?: Partial<Record<AdultEvaluatorRole, string>>;
  bkPositiveNote?: string;
  bkConfidentialNote?: string;
  updatedAt: string;
}

export interface PublishedReportLock {
  locked: boolean;
  publishedAt: string;
  publishedBy: string;
}

export interface ActiveSession {
  role: RoleId;
  userId: string;
  activeChildId: string | null;
  activeHomeroomClass?: string | null;
}

export type ExcelImportMode = 'merge' | 'replace';

export interface AppState {
  version: number;
  activePeriodId: string;
  periods: TrimesterPeriod[];
  aspectWeights: Record<string, number>;
  indicatorWeights: Record<string, number>;
  evaluatorWeights: Record<string, EvaluatorWeightMap>;
  classNames?: string[];
  students: Student[];
  assessments: StudentAssessmentRecord[];
  publishedReports: Record<string, PublishedReportLock>;
  session: ActiveSession | null;
}

export type NavSectionId =
  | 'dashboard'
  | 'weights'
  | 'assessment'
  | 'calculator'
  | 'rubric'
  | 'students'
  | 'settings'
  | 'student_home'
  | 'student_profile';
