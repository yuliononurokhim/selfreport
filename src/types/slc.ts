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
  /** Waktu perubahan foto profil terakhir, untuk merge sinkronisasi. */
  avatarUpdatedAt?: string;
  pin: string;
  parentId?: string;
  hobby: string;
  quote: string;
  bannerTheme?: StudentThemeId;
  archivedAt?: string;
  /** Aspek yang ditugaskan Admin untuk dinilai/direfleksikan. Kosong = semua aspek. */
  assignedAspectIds?: string[];
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  role: RoleId;
  roleLabel: string;
  scopeSummary: string;
  description: string;
  assignedClass?: string;
  /**
   * Relasi anak. NIS adalah kunci utama lintas siswa, akun orang tua, akun
   * anak, dan penilaian. `linkedStudentIds` tetap disimpan agar data lama dan
   * relasi `parentId` di siswa masih kompatibel.
   */
  linkedStudentIds?: string[];
  linkedStudentNis?: string[];
  /** Aspek yang ditugaskan Admin untuk dinilai. Kosong = semua aspek. */
  assignedAspectIds?: string[];
  teacherProfile?: TeacherProfileSettings;
}

export interface TeacherProfileSettings {
  displayName?: string;
  photoUrl?: string;
  /** Waktu perubahan foto profil guru terakhir, untuk merge sinkronisasi. */
  photoUpdatedAt?: string;
  bio?: string;
  theme?: StudentThemeId;
}

export interface SchoolProfile {
  name: string;
  logoUrl: string;
  /** Waktu perubahan logo sekolah terakhir, untuk merge sinkronisasi. */
  logoUpdatedAt?: string;
}

export interface AccountDraft {
  name: string;
  email: string;
  password: string;
  role: RoleId;
  assignedClass?: string;
  linkedStudentIds?: string[];
  linkedStudentNis?: string[];
}

export interface CredentialPackageInput {
  /** NIS siswa yang menjadi kunci utama paket kredensial. */
  nis: string;
  parentName: string;
  parentEmail: string;
  parentPassword: string;
  /** PIN 4 digit untuk login anak memakai NIS. */
  childPin: string;
  /** Isi jika akun orang tua yang sudah ada akan diperbarui. */
  parentAccountId?: string;
}

export interface CredentialPackageResult {
  student?: Student;
  parentAccount?: UserAccount;
  created?: boolean;
  error?: string;
}

export interface CredentialPackageBatchResult {
  packages?: CredentialPackageResult[];
  error?: string;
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
  /** Progress hafalan surat, doa harian, dan mengaji per item (itemId -> level). */
  progressScores?: Record<string, string>;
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

export type ProgressTrack = 'pai_hafalan' | 'pai_doa' | 'mengaji';

export interface ProgressAssessmentItem {
  id: string;
  track: ProgressTrack;
  name: string;
  levels: string[];
  order: number;
}

export interface AppState {
  version: number;
  activePeriodId: string;
  periods: TrimesterPeriod[];
  aspectWeights: Record<string, number>;
  indicatorWeights: Record<string, number>;
  evaluatorWeights: Record<string, EvaluatorWeightMap>;
  classNames?: string[];
  accounts: UserAccount[];
  schoolProfile: SchoolProfile;
  students: Student[];
  assessments: StudentAssessmentRecord[];
  progressItems: ProgressAssessmentItem[];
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
  | 'accounts'
  | 'teacher_profile'
  | 'assignments'
  | 'pai_progress'
  | 'mengaji_progress'
  | 'settings'
  | 'student_home'
  | 'student_profile';
