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

export type EvaluatorRole = AdultEvaluatorRole | 'siswa';

export type EvaluatorWeightMap = Record<EvaluatorRole, number>;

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
  /** Tombstone permanen untuk mencegah siswa yang dihapus bangkit saat sinkronisasi. */
  deletedAt?: string;
  /** Aspek yang ditugaskan Admin untuk dinilai/direfleksikan. Kosong = semua aspek. */
  assignedAspectIds?: string[];
  /** Waktu perubahan penugasan terakhir, untuk merge sinkronisasi. */
  assignmentUpdatedAt?: string;
  /** Waktu perubahan PIN terakhir, untuk merge sinkronisasi kredensial. */
  pinUpdatedAt?: string;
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
  /** Waktu perubahan penugasan terakhir, untuk merge sinkronisasi. */
  assignmentUpdatedAt?: string;
  /** Waktu perubahan kata sandi terakhir, untuk merge sinkronisasi kredensial. */
  passwordUpdatedAt?: string;
  /** Tombstone permanen untuk mencegah akun yang dihapus bangkit saat sinkronisasi. */
  deletedAt?: string;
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
  /** Timestamp per item, termasuk tombstone saat nilai dihapus, untuk merge realtime. */
  progressScoreUpdatedAt?: Record<string, string>;
  /** Timestamp per field untuk merge concurrent lintas perangkat. */
  fieldUpdatedAt?: Record<string, string>;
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
  /** ID catatan aktivitas untuk sesi pada perangkat ini. */
  activityId?: string;
  /**
   * Akun Admin yang memulai mode "masuk sebagai". Hanya diisi saat Admin
   * mengambil alih sesi akun/murid lain; login normal tidak memakai field ini.
   */
  impersonatorAccountId?: string;
}

/** Metadata sesi login, tanpa kredensial atau data perangkat. */
export interface LoginActivityRecord {
  id: string;
  userId: string;
  userName: string;
  role: RoleId;
  loginAt: string;
  lastSeenAt: string;
  logoutAt?: string;
  updatedAt: string;
}

/** Target perpindahan sesi yang hanya dapat dipakai Admin Sekolah. */
export type AccountImpersonationTarget =
  | { type: 'account'; id: string }
  | { type: 'student'; id: string };

export type ExcelImportMode = 'merge' | 'replace';

export type ProgressTrack = 'pai_hafalan' | 'pai_doa' | 'mengaji';

export interface ProgressAssessmentItem {
  id: string;
  track: ProgressTrack;
  name: string;
  levels: string[];
  order: number;
  archivedAt?: string;
  updatedAt?: string;
}

/* ---- Modul Hafalan Surat & Doa Harian ---- */

export type PaiProgressCategory = 'hafalan_surat' | 'doa_harian';

export type PaiProgressStatus =
  | 'belum_hafal'
  | 'sedang_hafal'
  | 'lancar'
  | 'hafal';

/** Master item: surat/doa beserta kategori dan urutan. */
export interface PaiProgressItem {
  id: string;
  category: PaiProgressCategory;
  name: string;
  order: number;
  description?: string;
  /** Soft-delete: riwayat nilai lama tidak ikut terhapus. */
  archivedAt?: string;
  updatedAt?: string;
}

/** Paket standar per kelas/level dan periode (triwulan/tahun ajaran). */
export interface PaiProgressPackage {
  id: string;
  name: string;
  /** 'all' untuk seluruh kelas, atau kode kelas tertentu. */
  className: string;
  /** 'all' untuk seluruh periode, atau id periode aktif. */
  periodId: string;
  itemIds: string[];
  order: number;
  archivedAt?: string;
  updatedAt?: string;
}

/** Penyesuaian daftar item untuk satu siswa pada satu periode. */
export interface PaiStudentOverride {
  studentId: string;
  periodId: string;
  addedItemIds: string[];
  removedItemIds: string[];
  updatedAt?: string;
}

/** Penilaian status per siswa, periode, dan item. */
export interface PaiAssessmentRecord {
  studentId: string;
  periodId: string;
  statuses: Record<string, PaiProgressStatus>;
  /** Timestamp per item, termasuk pengosongan status. */
  statusUpdatedAt?: Record<string, string>;
  updatedAt?: string;
}

/**
 * Penugasan aspek massal per peran. Dipakai untuk peran yang penugasannya
 * berlaku seragam ke seluruh akun (Orang Tua & Murid), bukan per akun.
 * Guru tetap memakai penugasan per akun (`assignedAspectIds` di akun).
 */
export type RoleAspectAssignmentRole = 'orang_tua' | 'siswa';

export interface RoleAspectAssignment {
  aspectIds: string[];
  updatedAt?: string;
}

export type RoleAspectAssignments = Partial<
  Record<RoleAspectAssignmentRole, RoleAspectAssignment>
>;

export interface AppState {
  version: number;
  activePeriodId: string;
  periods: TrimesterPeriod[];
  aspectWeights: Record<string, number>;
  indicatorWeights: Record<string, number>;
  evaluatorWeights: Record<string, EvaluatorWeightMap>;
  classNames?: string[];
  accounts: UserAccount[];
  /** Tombstone permanen untuk siswa yang dihapus. */
  deletedStudentIds?: Record<string, string>;
  /** Tombstone permanen untuk akun yang dihapus. */
  deletedAccountIds?: Record<string, string>;
  schoolProfile: SchoolProfile;
  students: Student[];
  assessments: StudentAssessmentRecord[];
  progressItems: ProgressAssessmentItem[];
  paiItems: PaiProgressItem[];
  paiPackages: PaiProgressPackage[];
  paiStudentOverrides: PaiStudentOverride[];
  paiAssessments: PaiAssessmentRecord[];
  loginActivities: LoginActivityRecord[];
  publishedReports: Record<string, PublishedReportLock>;
  /** Penugasan aspek massal per peran (Orang Tua & Murid). */
  roleAspectAssignments?: RoleAspectAssignments;
  /** Periode sumber yang telah dipindahkan ke periode tujuan. */
  assessmentPeriodMigrations?: Record<string, string>;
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
  | 'monitoring'
  | 'login_activity'
  | 'pai_progress'
  | 'mengaji_progress'
  | 'settings'
  | 'student_home'
  | 'student_profile';
