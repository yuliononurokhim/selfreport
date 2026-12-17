import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  INITIAL_PAI_ITEMS,
  MASTER_ASPECTS,
  createDefaultEvaluatorWeights,
  createDefaultIndicatorWeights,
  createInitialAppState,
} from '../data/seedData';
import {
  AccountDraft,
  AccountImpersonationTarget,
  AdultEvaluatorRole,
  AppState,
  CredentialPackageBatchResult,
  CredentialPackageInput,
  CredentialPackageResult,
  EvaluatorWeightMap,
  ExcelImportMode,
  LoginActivityRecord,
  ParentSignOff,
  PaiAssessmentRecord,
  PaiProgressCategory,
  PaiProgressItem,
  PaiProgressPackage,
  PaiProgressStatus,
  PaiStudentOverride,
  ProgressAssessmentItem,
  ProgressTrack,
  PublishedReportLock,
  RatingLevel,
  RoleId,
  SchoolProfile,
  Student,
  StudentMood,
  StudentReflection,
  TeacherProfileSettings,
  TrimesterPeriod,
  UserAccount,
} from '../types/slc';
import {
  AspectCalculationResult,
  StudentOverallCalculationResult,
  calculateAspectResult,
  calculateStudentOverallResult,
  migrateLegacyEvaluatorWeightMap,
} from '../utils/calculationEngine';
import {
  ParsedStudentRow,
  naturalSortClasses,
  normalizeClassName,
} from '../utils/excelImport';
import {
  getDefaultStudentAvatar,
  normalizeStudentAvatar,
  normalizeStudentGender,
} from '../utils/studentAvatar';
import {
  buildAccountFromDraft,
  buildAccountScopeSummary,
  getLinkedStudentsForAccount,
} from '../utils/accountUtils';
import {
  filterIndicatorsByAssignment,
  getEffectiveAssignmentForAccount,
  getEffectiveAssignmentForStudent,
  normalizeAspectIds,
} from '../utils/assignmentUtils';
import {
  CloudSyncStatus,
  classifyCloudError,
  mergeAccountRecords,
  mergeAssessmentRecords,
  mergeLoginActivityRecords,
  mergePaiAssessments,
  mergePaiItems,
  mergePaiPackages,
  mergePaiStudentOverrides,
  mergeProgressItems,
  mergeRoleAspectAssignments,
  mergeSchoolProfile,
  mergeStudentRecords,
  mergeTombstones,
  stableStringify,
  subscribeLoginActivities,
  subscribeCloudState,
  toCloudPayload,
  writeLoginActivityRecord,
  writeCloudState,
} from '../lib/firebaseStateSync';

const STORAGE_KEY = 'slc_sd_app_state_v3';
const LOCAL_UPDATED_AT_KEY = 'slc_sd_app_state_v3_cloud_updated_at';
const LOGIN_ACTIVITY_HEARTBEAT_MS = 45_000;

function createLoginActivityId(): string {
  return `login-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function closeLoginActivity(
  activities: LoginActivityRecord[],
  activityId: string | undefined,
  endedAt: string
): LoginActivityRecord[] {
  if (!activityId) return activities;
  return activities.map((activity) =>
    activity.id === activityId && !activity.logoutAt
      ? {
          ...activity,
          lastSeenAt: endedAt,
          logoutAt: endedAt,
          updatedAt: endedAt,
        }
      : activity
  );
}

interface AppStateContextValue {
  state: AppState;
  cloudSyncStatus: CloudSyncStatus;
  currentUser: UserAccount | null;
  currentStudentUser: Student | null;
  activeChild: Student | null;
  linkedChildren: Student[];
  activePeriod: TrimesterPeriod;
  availableClasses: string[];
  activeHomeroomClass: string;
  scopedStudents: Student[];
  totalWeight: number;
  loginAsAccount: (userId: string) => void;
  loginAsStudent: (studentId: string) => void;
  /** Mode Admin: masuk sebagai akun/murid lain tanpa keluar dari sesi Admin. */
  impersonateUser: (
    target: AccountImpersonationTarget
  ) => { ok: boolean; error?: string };
  /** Kembali ke akun Admin asal setelah mode masuk sebagai selesai. */
  returnToAdmin: () => { ok: boolean; error?: string };
  logout: () => void;
  switchActiveChild: (studentId: string) => void;
  setActiveHomeroomClass: (className: string) => void;
  setActivePeriod: (periodId: string) => void;
  updatePeriodMeta: (periodId: string, patch: Partial<TrimesterPeriod>) => void;
  updateAspectWeights: (weights: Record<string, number>) => void;
  updateIndicatorWeights: (weights: Record<string, number>) => void;
  updateEvaluatorWeights: (weights: Record<string, EvaluatorWeightMap>) => void;
  applyPresetEvaluatorWeights: () => void;
  setEvaluatorScore: (
    studentId: string,
    evaluator: AdultEvaluatorRole,
    indicatorCode: string,
    level: RatingLevel | null,
    periodId?: string
  ) => void;
  batchSetIndicatorScoreForClass: (
    className: string,
    evaluator: AdultEvaluatorRole,
    indicatorCode: string,
    level: RatingLevel,
    periodId?: string
  ) => void;
  setTeacherNote: (
    studentId: string,
    evaluator: AdultEvaluatorRole,
    note: string,
    periodId?: string
  ) => void;
  setBkNotes: (
    studentId: string,
    positiveNote: string,
    confidentialNote: string,
    periodId?: string
  ) => void;
  setStudentSelfScore: (
    studentId: string,
    indicatorCode: string,
    level: RatingLevel | null,
    periodId?: string
  ) => void;
  setStudentAspectSelfScore: (
    studentId: string,
    aspectId: string,
    level: RatingLevel,
    periodId?: string
  ) => void;
  setStudentReflection: (
    studentId: string,
    reflection: StudentReflection,
    periodId?: string
  ) => void;
  setSlcMood: (
    studentId: string,
    mood: StudentMood,
    periodId?: string
  ) => void;
  saveParentSignOff: (
    studentId: string,
    signOff: ParentSignOff,
    periodId?: string
  ) => void;
  isReportLocked: (className: string, periodId?: string) => boolean;
  getReportLockInfo: (
    className: string,
    periodId?: string
  ) => PublishedReportLock | null;
  togglePublishReport: (
    className: string,
    lock: boolean,
    periodId?: string
  ) => void;
  updateStudentPin: (
    studentId: string,
    newPin: string
  ) => { ok: boolean; error?: string };
  updateStudentProfile: (
    studentId: string,
    patch: Partial<Pick<Student, 'avatarUrl' | 'nickname' | 'hobby' | 'quote' | 'bannerTheme'>>
  ) => void;
  updateTeacherProfile: (
    patch: Partial<TeacherProfileSettings>
  ) => { ok: boolean; error?: string };
  updateSchoolProfile: (
    patch: Partial<SchoolProfile>
  ) => { ok: boolean; error?: string };
  updateStudent: (
    studentId: string,
    patch: Partial<Pick<Student, 'nis' | 'name' | 'nickname' | 'className' | 'gender' | 'hobby' | 'quote'>>
  ) => { student?: Student; error?: string };
  archiveStudent: (studentId: string) => { ok: boolean; error?: string };
  restoreStudent: (studentId: string) => { ok: boolean; error?: string };
  deleteStudentPermanently: (studentId: string) => { ok: boolean; error?: string };
  addStudent: (student: Omit<Student, 'id'>) => Student;
  createAccount: (draft: AccountDraft) => {
    account?: UserAccount;
    error?: string;
  };
  generateCredentialPackage: (
    input: CredentialPackageInput
  ) => CredentialPackageResult;
  generateCredentialPackages: (
    inputs: CredentialPackageInput[]
  ) => CredentialPackageBatchResult;
  generateStudentPins: (studentIds: string[]) => {
    ok: boolean;
    updated: { studentId: string; nis: string; pin: string }[];
    error?: string;
  };
  generateAccountPasswords: (accountIds: string[]) => {
    ok: boolean;
    updated: { accountId: string; email: string; password: string }[];
    error?: string;
  };
  updateAccount: (
    accountId: string,
    draft: AccountDraft
  ) => { account?: UserAccount; error?: string };
  deleteAccount: (accountId: string) => { ok: boolean; error?: string };
  assignAccountAspects: (
    accountId: string,
    aspectIds: string[]
  ) => { ok: boolean; error?: string };
  assignStudentAspects: (
    studentId: string,
    aspectIds: string[]
  ) => { ok: boolean; error?: string };
  /** Penugasan massal per peran (Orang Tua / Murid). Berlaku untuk seluruh akun peran. */
  assignRoleAspects: (
    role: 'orang_tua' | 'siswa',
    aspectIds: string[]
  ) => { ok: boolean; error?: string };
  clearRoleAspectAssignment: (role: 'orang_tua' | 'siswa') => {
    ok: boolean;
    error?: string;
  };
  clearAccountAspectAssignment: (accountId: string) => {
    ok: boolean;
    error?: string;
  };
  clearStudentAspectAssignment: (studentId: string) => {
    ok: boolean;
    error?: string;
  };
  addProgressItem: (
    track: ProgressTrack,
    name: string,
    levels: string[]
  ) => { ok: boolean; error?: string; item?: ProgressAssessmentItem };
  updateProgressItem: (
    itemId: string,
    patch: Partial<Pick<ProgressAssessmentItem, 'name' | 'levels' | 'order'>>
  ) => { ok: boolean; error?: string };
  deleteProgressItem: (itemId: string) => { ok: boolean; error?: string };
  restoreProgressItem: (itemId: string) => { ok: boolean; error?: string };
  setProgressScore: (
    studentId: string,
    itemId: string,
    level: string | null,
    periodId?: string
  ) => void;
  /** Modul Hafalan Surat & Doa Harian */
  addPaiItem: (input: {
    category: PaiProgressCategory;
    name: string;
    description?: string;
    order?: number;
  }) => { ok: boolean; error?: string; item?: PaiProgressItem };
  updatePaiItem: (
    itemId: string,
    patch: Partial<Pick<PaiProgressItem, 'name' | 'category' | 'order' | 'description'>>
  ) => { ok: boolean; error?: string };
  archivePaiItem: (itemId: string) => { ok: boolean; error?: string };
  savePaiPackage: (input: {
    id?: string;
    name: string;
    className: string;
    periodId: string;
    itemIds: string[];
    order?: number;
  }) => { ok: boolean; error?: string; packageId?: string };
  archivePaiPackage: (packageId: string) => { ok: boolean; error?: string };
  setPaiStudentOverride: (
    studentId: string,
    periodId: string,
    addedItemIds: string[],
    removedItemIds: string[]
  ) => { ok: boolean; error?: string };
  setPaiStatus: (
    studentId: string,
    itemId: string,
    status: PaiProgressStatus | null,
    periodId?: string
  ) => { ok: boolean; error?: string };
  canManagePaiProgress: boolean;
  addClassName: (className: string) => string;
  deleteClassName: (className: string) => { ok: boolean; error?: string };
  importStudentsAndClasses: (payload: {
    students: ParsedStudentRow[];
    classNames: string[];
    mode: ExcelImportMode;
  }) => {
    addedStudents: number;
    updatedStudents: number;
    totalClasses: number;
    primaryImportedClass: string | null;
  };
  resetDemoData: () => void;
  computeStudentWeightedScore: (studentId: string, periodId?: string) => number | null;
  computeAspectAverage: (
    studentId: string,
    aspectId: string,
    periodId?: string
  ) => number | null;
  getStudentCalculation: (
    studentId: string,
    periodId?: string,
    viewerRole?: RoleId
  ) => StudentOverallCalculationResult;
  getAspectCalculation: (
    studentId: string,
    aspectId: string,
    periodId?: string,
    viewerRole?: RoleId
  ) => AspectCalculationResult | null;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

function normalizeAppState(parsed: Partial<AppState> | null | undefined): AppState | null {
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    parsed.version !== 3 ||
    !parsed.students ||
    !parsed.aspectWeights ||
    !parsed.evaluatorWeights ||
    !parsed.indicatorWeights
  ) {
    return null;
  }
  const normalizedStudents = parsed.students.map((student, index) =>
    normalizeStudentAvatar(student, index)
  );
  const mergedClasses = naturalSortClasses([
    ...(parsed.classNames ?? []),
    ...normalizedStudents.map((s) => s.className),
  ]);
  const initial = createInitialAppState();
  const legacyPaiItemIds = new Set([
    'pai-haf-1',
    'pai-haf-2',
    'pai-haf-3',
    'pai-haf-4',
    'pai-haf-5',
    'pai-doa-1',
    'pai-doa-2',
    'pai-doa-3',
    'pai-doa-4',
    'pai-doa-5',
  ]);
  const existingPaiItems = Array.isArray(parsed.paiItems) ? parsed.paiItems : [];
  const paiItemsById = new Map(
    existingPaiItems.map((item) => [
      item.id,
      legacyPaiItemIds.has(item.id)
        ? { ...item, archivedAt: item.archivedAt ?? 'legacy-migration' }
        : item,
    ])
  );
  for (const item of INITIAL_PAI_ITEMS) {
    if (!paiItemsById.has(item.id)) paiItemsById.set(item.id, { ...item });
  }
  const defaultPaiItemIds = INITIAL_PAI_ITEMS.map((item) => item.id);
  const paiPackages = Array.isArray(parsed.paiPackages)
    ? parsed.paiPackages.map((pkg) =>
        pkg.id === 'pai-package-default' && !pkg.archivedAt && !pkg.updatedAt
          ? {
              ...pkg,
              itemIds: Array.from(new Set([...pkg.itemIds, ...defaultPaiItemIds])),
              updatedAt: new Date().toISOString(),
            }
          : pkg
      )
    : initial.paiPackages;
  return {
    ...initial,
    ...parsed,
    students: normalizedStudents,
    accounts: Array.isArray(parsed.accounts) ? parsed.accounts : initial.accounts,
    deletedStudentIds:
      parsed.deletedStudentIds && typeof parsed.deletedStudentIds === 'object'
        ? parsed.deletedStudentIds
        : {},
    deletedAccountIds:
      parsed.deletedAccountIds && typeof parsed.deletedAccountIds === 'object'
        ? parsed.deletedAccountIds
        : {},
    schoolProfile: {
      name:
        typeof parsed.schoolProfile?.name === 'string'
          ? parsed.schoolProfile.name
          : initial.schoolProfile.name,
      logoUrl:
        typeof parsed.schoolProfile?.logoUrl === 'string'
          ? parsed.schoolProfile.logoUrl
          : initial.schoolProfile.logoUrl,
      ...(typeof parsed.schoolProfile?.logoUpdatedAt === 'string'
        ? { logoUpdatedAt: parsed.schoolProfile.logoUpdatedAt }
        : {}),
    },
    progressItems: Array.isArray(parsed.progressItems)
      ? parsed.progressItems
      : initial.progressItems,
    paiItems: Array.from(paiItemsById.values()),
    paiPackages,
    paiStudentOverrides: Array.isArray(parsed.paiStudentOverrides)
      ? parsed.paiStudentOverrides
      : [],
    paiAssessments: Array.isArray(parsed.paiAssessments)
      ? parsed.paiAssessments
      : [],
    loginActivities: Array.isArray(parsed.loginActivities)
      ? parsed.loginActivities
      : [],
    classNames: mergedClasses.length > 0 ? mergedClasses : ['2B', '4A'],
    publishedReports: parsed.publishedReports ?? {},
    roleAspectAssignments:
      parsed.roleAspectAssignments && typeof parsed.roleAspectAssignments === 'object'
        ? (parsed.roleAspectAssignments as AppState['roleAspectAssignments'])
        : {},
    indicatorWeights: {
      ...createDefaultIndicatorWeights(),
      ...parsed.indicatorWeights,
    },
    evaluatorWeights: Object.fromEntries(
      Object.entries({
        ...createDefaultEvaluatorWeights(),
        ...parsed.evaluatorWeights,
      }).map(([code, weights]) => [
        code,
        migrateLegacyEvaluatorWeightMap(weights),
      ])
    ),
  } as AppState;
}

function loadStateFromStorage(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialAppState();
    }
    return normalizeAppState(JSON.parse(raw) as Partial<AppState>) ?? createInitialAppState();
  } catch {
    return createInitialAppState();
  }
}

function readLocalUpdatedAt(): number {
  try {
    const raw = window.localStorage.getItem(LOCAL_UPDATED_AT_KEY);
    const value = Number(raw);
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function writeLocalUpdatedAt(value: number): void {
  try {
    window.localStorage.setItem(LOCAL_UPDATED_AT_KEY, String(value));
  } catch {
    // Abaikan error penyimpanan lokal.
  }
}

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => loadStateFromStorage());
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('connecting');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [state]);

  useEffect(() => {
    const activeSession = state.session;
    if (!activeSession || activeSession.activityId) return;

    const impersonatedAdmin = activeSession.impersonatorAccountId
      ? state.accounts.find(
          (account) =>
            account.id === activeSession.impersonatorAccountId &&
            account.role === 'admin'
        )
      : undefined;
    const user = impersonatedAdmin ??
      (activeSession.role === 'siswa'
        ? state.students.find((student) => student.id === activeSession.userId)
        : state.accounts.find((account) => account.id === activeSession.userId));
    if (!user) return;

    const loggedInAt = new Date().toISOString();
    const activityId = createLoginActivityId();
    const record: LoginActivityRecord = {
      id: activityId,
      userId: user.id,
      userName: user.name,
      role: impersonatedAdmin ? 'admin' : activeSession.role,
      loginAt: loggedInAt,
      lastSeenAt: loggedInAt,
      updatedAt: loggedInAt,
    };
    setState((prev) => {
      if (!prev.session || prev.session.activityId) return prev;
      return {
        ...prev,
        session: { ...prev.session, activityId },
        loginActivities: [...prev.loginActivities, record],
      };
    });
  }, [state.session, state.accounts, state.students]);

  useEffect(() => {
    const activityId = state.session?.activityId;
    if (!activityId) return;

    const heartbeat = () => {
      const lastSeenAt = new Date().toISOString();
      setState((prev) => {
        if (prev.session?.activityId !== activityId) return prev;
        const activity = prev.loginActivities.find(
          (entry) => entry.id === activityId && !entry.logoutAt
        );
        if (!activity) return prev;
        return {
          ...prev,
          loginActivities: prev.loginActivities.map((entry) =>
            entry.id === activityId
              ? { ...entry, lastSeenAt, updatedAt: lastSeenAt }
              : entry
          ),
        };
      });
    };

    const timer = window.setInterval(heartbeat, LOGIN_ACTIVITY_HEARTBEAT_MS);
    return () => window.clearInterval(timer);
  }, [state.session?.activityId]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const [loginActivityCloudReady, setLoginActivityCloudReady] = useState(false);
  const loginActivityCloudIdsRef = useRef(new Set<string>());
  const loginActivityWritesRef = useRef(new Set<string>());
  const cloudReadyRef = useRef(false);
  const cloudBlockedRef = useRef(false);
  const lastCloudJsonRef = useRef('');
  const localUpdatedAtRef = useRef(readLocalUpdatedAt());

  const persistLoginActivity = useCallback((record: LoginActivityRecord) => {
    if (
      loginActivityCloudIdsRef.current.has(record.id) ||
      loginActivityWritesRef.current.has(record.id)
    ) {
      return;
    }
    loginActivityWritesRef.current.add(record.id);
    writeLoginActivityRecord(record)
      .then(() => {
        loginActivityCloudIdsRef.current.add(record.id);
      })
      .catch((error) => {
        const status = classifyCloudError(error);
        if (status === 'denied') cloudBlockedRef.current = true;
        setCloudSyncStatus(status);
        console.warn('[cloud] Gagal menyimpan riwayat login:', error);
      })
      .finally(() => loginActivityWritesRef.current.delete(record.id));
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeLoginActivities({
      onSnapshot: (records) => {
        if (!active) return;
        loginActivityCloudIdsRef.current = new Set(
          records.map((record) => record.id)
        );
        setLoginActivityCloudReady(true);
        const localRecords = stateRef.current.loginActivities;
        const mergedRecords = mergeLoginActivityRecords(
          localRecords,
          records
        );
        if (stableStringify(mergedRecords) !== stableStringify(localRecords)) {
          setState((prev) => ({
            ...prev,
            loginActivities: mergeLoginActivityRecords(
              prev.loginActivities,
              records
            ),
          }));
        }
        localRecords.forEach((record) => {
          if (!loginActivityCloudIdsRef.current.has(record.id)) {
            persistLoginActivity(record);
          }
        });
      },
      onError: (error) => {
        if (!active) return;
        const status = classifyCloudError(error);
        if (status === 'denied') cloudBlockedRef.current = true;
        setCloudSyncStatus(status);
        console.warn('[cloud] Gagal membaca riwayat login:', error);
      },
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [persistLoginActivity]);

  useEffect(() => {
    if (!loginActivityCloudReady) return;
    state.loginActivities.forEach(persistLoginActivity);
  }, [state.loginActivities, loginActivityCloudReady, persistLoginActivity]);

  /**
   * Dorong state lokal ke Firebase. `session` tetap per perangkat.
   */
  const pushLocalState = useCallback(() => {
    if (cloudBlockedRef.current) return;
    const payload = toCloudPayload(stateRef.current);
    const json = stableStringify(payload);
    if (json === lastCloudJsonRef.current) return;
    // Pastikan timestamp selalu naik agar penulisan berurutan tidak dianggap
    // lebih lama oleh perangkat lain.
    const updatedAt = Math.max(Date.now(), localUpdatedAtRef.current + 1);
    localUpdatedAtRef.current = updatedAt;
    writeLocalUpdatedAt(updatedAt);
    lastCloudJsonRef.current = json;
    setCloudSyncStatus('syncing');
    writeCloudState(payload, updatedAt)
      .then(() => setCloudSyncStatus('online'))
      .catch((error) => {
        const status = classifyCloudError(error);
        if (status === 'denied') cloudBlockedRef.current = true;
        lastCloudJsonRef.current = '';
        setCloudSyncStatus(status);
        console.warn('[cloud] Gagal menyimpan state:', error);
      });
  }, []);

  // Berlangganan data cloud. Data cloud dipakai jika lebih baru dari lokal.
  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeCloudState({
      onSnapshot: (snapshot) => {
        if (!active) return;
        cloudReadyRef.current = true;
        setCloudSyncStatus('online');

        if (!snapshot) {
          // Node cloud belum ada: unggah state lokal sebagai data awal.
          pushLocalState();
          return;
        }

        const prev = stateRef.current;
        const localPayload = toCloudPayload(prev);
        const incomingJson = stableStringify(snapshot.payload);
        const localJson = stableStringify(localPayload);

        if (incomingJson === localJson) {
          lastCloudJsonRef.current = incomingJson;
          if (snapshot.updatedAt > localUpdatedAtRef.current) {
            localUpdatedAtRef.current = snapshot.updatedAt;
            writeLocalUpdatedAt(snapshot.updatedAt);
          }
          return;
        }

        if (snapshot.updatedAt > localUpdatedAtRef.current) {
          // Cloud lebih baru: pakai field cloud, tetapi gabungkan catatan
          // penilaian dan foto profil agar input lokal yang belum terkirim
          // tidak hilang.
          const remoteAssessments = snapshot.payload.assessments ?? [];
          const remoteStudents = Array.isArray(snapshot.payload.students)
            ? snapshot.payload.students
            : prev.students;
          const remoteStudentIds = new Set(
            remoteStudents.map((student) => student.id)
          );
          const remotePeriodMigrations =
            snapshot.payload.assessmentPeriodMigrations ?? {};
          const mergedAssessments = mergeAssessmentRecords(
            localPayload.assessments,
            remoteAssessments,
            {
              // Jangan menghidupkan kembali catatan lokal dari periode yang
              // sudah dipindahkan dan dihapus pada state cloud.
              keepLocalOnly: (record) =>
                remoteStudentIds.has(record.studentId) &&
                !remotePeriodMigrations[record.periodId],
            }
          );
          const mergedStudents = mergeStudentRecords(
            localPayload.students,
            remoteStudents
          );
          const remoteAccounts = Array.isArray(snapshot.payload.accounts)
            ? snapshot.payload.accounts
            : prev.accounts;
          const mergedAccounts = mergeAccountRecords(
            localPayload.accounts,
            remoteAccounts
          );
          const remoteSchoolProfile =
            snapshot.payload.schoolProfile ?? prev.schoolProfile;
          const mergedSchoolProfile = mergeSchoolProfile(
            localPayload.schoolProfile,
            remoteSchoolProfile
          );
          const remotePaiAssessments = Array.isArray(
            snapshot.payload.paiAssessments
          )
            ? snapshot.payload.paiAssessments
            : [];
          const mergedPaiAssessments = mergePaiAssessments(
            localPayload.paiAssessments,
            remotePaiAssessments,
            {
              keepLocalOnly: (record) =>
                !remotePeriodMigrations[record.periodId],
            }
          );
          const remoteLoginActivities = Array.isArray(
            snapshot.payload.loginActivities
          )
            ? snapshot.payload.loginActivities
            : [];
          const mergedLoginActivities = mergeLoginActivityRecords(
            localPayload.loginActivities,
            remoteLoginActivities
          );
          const remotePaiItems = Array.isArray(snapshot.payload.paiItems)
            ? snapshot.payload.paiItems
            : [];
          const remotePaiPackages = Array.isArray(snapshot.payload.paiPackages)
            ? snapshot.payload.paiPackages
            : [];
          const remotePaiOverrides = Array.isArray(
            snapshot.payload.paiStudentOverrides
          )
            ? snapshot.payload.paiStudentOverrides
            : [];
          const remoteProgressItems = Array.isArray(
            snapshot.payload.progressItems
          )
            ? snapshot.payload.progressItems
            : [];
          const mergedPaiItems = mergePaiItems(
            localPayload.paiItems,
            remotePaiItems
          );
          const mergedProgressItems = mergeProgressItems(
            localPayload.progressItems,
            remoteProgressItems
          );
          const mergedPaiPackages = mergePaiPackages(
            localPayload.paiPackages,
            remotePaiPackages
          );
          const mergedPaiOverrides = mergePaiStudentOverrides(
            localPayload.paiStudentOverrides,
            remotePaiOverrides
          );
          const mergedRoleAssignments = mergeRoleAspectAssignments(
            localPayload.roleAspectAssignments,
            snapshot.payload.roleAspectAssignments
          );
          const mergedDeletedStudentIds = mergeTombstones(
            localPayload.deletedStudentIds,
            snapshot.payload.deletedStudentIds
          );
          const mergedDeletedAccountIds = mergeTombstones(
            localPayload.deletedAccountIds,
            snapshot.payload.deletedAccountIds
          );
          const filteredStudents = mergedStudents.filter(
            (student) => !mergedDeletedStudentIds[student.id]
          );
          const filteredAccounts = mergedAccounts.filter(
            (account) => !mergedDeletedAccountIds[account.id]
          );

          const hasLocalContribution =
            stableStringify(mergedAssessments) !==
              stableStringify(remoteAssessments) ||
            stableStringify(mergedStudents) !==
              stableStringify(remoteStudents) ||
            stableStringify(mergedAccounts) !==
              stableStringify(remoteAccounts) ||
            stableStringify(mergedPaiAssessments) !==
              stableStringify(remotePaiAssessments) ||
            stableStringify(mergedLoginActivities) !==
              stableStringify(remoteLoginActivities) ||
            stableStringify(mergedPaiItems) !==
              stableStringify(remotePaiItems) ||
            stableStringify(mergedProgressItems) !==
              stableStringify(remoteProgressItems) ||
            stableStringify(mergedPaiPackages) !==
              stableStringify(remotePaiPackages) ||
            stableStringify(mergedPaiOverrides) !==
              stableStringify(remotePaiOverrides) ||
            stableStringify(mergedSchoolProfile) !==
              stableStringify(remoteSchoolProfile) ||
            stableStringify(mergedRoleAssignments) !==
              stableStringify(snapshot.payload.roleAspectAssignments) ||
            stableStringify(mergedDeletedStudentIds) !==
              stableStringify(snapshot.payload.deletedStudentIds) ||
            stableStringify(mergedDeletedAccountIds) !==
              stableStringify(snapshot.payload.deletedAccountIds) ||
            Object.values(snapshot.payload.evaluatorWeights ?? {}).some(
              (weights) => typeof weights?.siswa !== 'number'
            );

          const next = normalizeAppState({
            ...prev,
            ...snapshot.payload,
            assessments: mergedAssessments,
            students: filteredStudents,
            accounts: filteredAccounts,
            deletedStudentIds: mergedDeletedStudentIds,
            deletedAccountIds: mergedDeletedAccountIds,
            paiItems: mergedPaiItems,
            progressItems: mergedProgressItems,
            paiPackages: mergedPaiPackages,
            paiStudentOverrides: mergedPaiOverrides,
            paiAssessments: mergedPaiAssessments,
            loginActivities: mergedLoginActivities,
            roleAspectAssignments: mergedRoleAssignments ?? {},
            schoolProfile: mergedSchoolProfile ?? prev.schoolProfile,
            session: prev.session,
          });
          if (!next) {
            console.warn('[cloud] Snapshot tidak dapat dinormalisasi.');
            return;
          }

          localUpdatedAtRef.current = snapshot.updatedAt;
          writeLocalUpdatedAt(snapshot.updatedAt);
          stateRef.current = next;

          if (hasLocalContribution) {
            // Masih ada data lokal yang lebih baru: biarkan efek debounce
            // mengirim hasil gabungan ke cloud.
            lastCloudJsonRef.current = incomingJson;
          } else {
            // Cloud sudah mencakup semuanya; samakan penanda agar tidak
            // memicu penulisan balik yang tidak perlu.
            lastCloudJsonRef.current = stableStringify(toCloudPayload(next));
          }
          setState(next);
        } else {
          // State lokal lebih baru, tetapi perubahan cloud yang belum ada di
          // lokal tetap digabung agar akun, murid, dan penilaian tidak terhapus
          // saat salinan lokal yang lebih baru menulis ulang seluruh state.
          const mergedAccounts = mergeAccountRecords(
            localPayload.accounts,
            Array.isArray(snapshot.payload.accounts)
              ? snapshot.payload.accounts
              : prev.accounts,
            { keepLocalOnly: true }
          );
          const mergedStudents = mergeStudentRecords(
            localPayload.students,
            Array.isArray(snapshot.payload.students)
              ? snapshot.payload.students
              : prev.students,
            { keepLocalOnly: true }
          );
          const mergedAssessments = mergeAssessmentRecords(
            localPayload.assessments,
            Array.isArray(snapshot.payload.assessments)
              ? snapshot.payload.assessments
              : [],
            {
              keepLocalOnly: (record) =>
                !snapshot.payload.assessmentPeriodMigrations?.[
                  record.periodId
                ],
            }
          );
          const mergedPaiAssessments = mergePaiAssessments(
            localPayload.paiAssessments,
            Array.isArray(snapshot.payload.paiAssessments)
              ? snapshot.payload.paiAssessments
              : [],
            {
              keepLocalOnly: (record) =>
                !snapshot.payload.assessmentPeriodMigrations?.[
                  record.periodId
                ],
            }
          );
          const mergedLoginActivities = mergeLoginActivityRecords(
            localPayload.loginActivities,
            Array.isArray(snapshot.payload.loginActivities)
              ? snapshot.payload.loginActivities
              : []
          );
          const mergedPaiItems = mergePaiItems(
            localPayload.paiItems,
            Array.isArray(snapshot.payload.paiItems)
              ? snapshot.payload.paiItems
              : []
          );
          const mergedProgressItems = mergeProgressItems(
            localPayload.progressItems,
            Array.isArray(snapshot.payload.progressItems)
              ? snapshot.payload.progressItems
              : []
          );
          const mergedPaiPackages = mergePaiPackages(
            localPayload.paiPackages,
            Array.isArray(snapshot.payload.paiPackages)
              ? snapshot.payload.paiPackages
              : []
          );
          const mergedPaiOverrides = mergePaiStudentOverrides(
            localPayload.paiStudentOverrides,
            Array.isArray(snapshot.payload.paiStudentOverrides)
              ? snapshot.payload.paiStudentOverrides
              : []
          );
          const mergedRoleAssignments = mergeRoleAspectAssignments(
            localPayload.roleAspectAssignments,
            snapshot.payload.roleAspectAssignments
          );
          const mergedDeletedStudentIds = mergeTombstones(
            localPayload.deletedStudentIds,
            snapshot.payload.deletedStudentIds
          );
          const mergedDeletedAccountIds = mergeTombstones(
            localPayload.deletedAccountIds,
            snapshot.payload.deletedAccountIds
          );
          const filteredStudents = mergedStudents.filter(
            (student) => !mergedDeletedStudentIds[student.id]
          );
          const filteredAccounts = mergedAccounts.filter(
            (account) => !mergedDeletedAccountIds[account.id]
          );
          const assignmentChanged =
            stableStringify(mergedAccounts) !==
              stableStringify(localPayload.accounts) ||
            stableStringify(mergedStudents) !==
              stableStringify(localPayload.students) ||
            stableStringify(mergedDeletedStudentIds) !==
              stableStringify(localPayload.deletedStudentIds) ||
            stableStringify(mergedDeletedAccountIds) !==
              stableStringify(localPayload.deletedAccountIds) ||
            stableStringify(mergedAssessments) !==
              stableStringify(localPayload.assessments) ||
            stableStringify(mergedPaiAssessments) !==
              stableStringify(localPayload.paiAssessments) ||
            stableStringify(mergedLoginActivities) !==
              stableStringify(localPayload.loginActivities) ||
            stableStringify(mergedPaiItems) !==
              stableStringify(localPayload.paiItems) ||
            stableStringify(mergedProgressItems) !==
              stableStringify(localPayload.progressItems) ||
            stableStringify(mergedPaiPackages) !==
              stableStringify(localPayload.paiPackages) ||
            stableStringify(mergedPaiOverrides) !==
              stableStringify(localPayload.paiStudentOverrides) ||
            stableStringify(mergedRoleAssignments) !==
              stableStringify(localPayload.roleAspectAssignments);
          if (assignmentChanged) {
            const next = normalizeAppState({
              ...prev,
              accounts: filteredAccounts,
              students: filteredStudents,
              deletedStudentIds: mergedDeletedStudentIds,
              deletedAccountIds: mergedDeletedAccountIds,
              assessments: mergedAssessments,
              paiItems: mergedPaiItems,
              progressItems: mergedProgressItems,
              paiPackages: mergedPaiPackages,
              paiStudentOverrides: mergedPaiOverrides,
              paiAssessments: mergedPaiAssessments,
              loginActivities: mergedLoginActivities,
              assessmentPeriodMigrations: {
                ...localPayload.assessmentPeriodMigrations,
                ...snapshot.payload.assessmentPeriodMigrations,
              },
              roleAspectAssignments: mergedRoleAssignments ?? {},
            });
            if (next) {
              stateRef.current = next;
              setState(next);
              return;
            }
          }
          pushLocalState();
        }
      },
      onError: (error) => {
        if (!active) return;
        const status = classifyCloudError(error);
        if (status === 'denied') cloudBlockedRef.current = true;
        setCloudSyncStatus(status);
        console.warn('[cloud] Gagal membaca state:', error);
      },
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [pushLocalState]);

  // Simpan perubahan lokal ke cloud dengan debounce agar tidak terlalu sering.
  useEffect(() => {
    if (!cloudReadyRef.current || cloudBlockedRef.current) return;
    const json = stableStringify(toCloudPayload(state));
    if (json === lastCloudJsonRef.current) return;
    setCloudSyncStatus('syncing');
    const timer = window.setTimeout(pushLocalState, 700);
    return () => window.clearTimeout(timer);
  }, [state, pushLocalState]);

  useEffect(() => {
    const flushBeforeLeaving = () => {
      if (!cloudReadyRef.current || cloudBlockedRef.current) return;
      pushLocalState();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushBeforeLeaving();
    };
    window.addEventListener('pagehide', flushBeforeLeaving);
    window.addEventListener('beforeunload', flushBeforeLeaving);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushBeforeLeaving);
      window.removeEventListener('beforeunload', flushBeforeLeaving);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [pushLocalState]);

  /**
   * Jaga sesi tetap konsisten saat akun diubah dari perangkat lain:
   * - akun yang dihapus otomatis mengeluarkan sesi pengguna tersebut;
   * - perubahan peran/kelas/anak langsung mengikuti data akun terbaru;
   * - sesi "masuk sebagai" kembali ke Admin asal bila target tidak valid.
   */
  useEffect(() => {
    setState((prev) => {
      const session = prev.session;
      if (!session) return prev;

      const impersonatorId = session.impersonatorAccountId;
      const impersonator = impersonatorId
        ? prev.accounts.find(
            (item) => item.id === impersonatorId && item.role === 'admin'
          )
        : null;
      if (impersonatorId && !impersonator) {
        return { ...prev, session: null };
      }
      const fallbackAdminSession = impersonator
        ? {
            role: 'admin' as const,
            userId: impersonator.id,
            activeChildId: null,
            activeHomeroomClass: null,
          }
        : null;

      if (session.role === 'siswa') {
        if (prev.students.some(
          (student) => student.id === session.userId && !student.archivedAt
        )) {
          return prev;
        }
        return { ...prev, session: fallbackAdminSession };
      }

      const account = prev.accounts.find((item) => item.id === session.userId);
      if (!account) return { ...prev, session: fallbackAdminSession };

      let nextSession = session;
      if (session.role !== account.role) {
        nextSession = { ...nextSession, role: account.role };
      }
      if (account.role === 'orang_tua') {
        const children = getLinkedStudentsForAccount(account, prev.students);
        if (!children.some((child) => child.id === nextSession.activeChildId)) {
          nextSession = {
            ...nextSession,
            activeChildId: children[0]?.id ?? null,
          };
        }
      }
      const sessionClasses = naturalSortClasses([
        ...(prev.classNames ?? []),
        ...prev.students
          .filter((student) => !student.archivedAt)
          .map((student) => student.className),
      ]);
      if (
        account.role === 'guru_kelas' &&
        (!nextSession.activeHomeroomClass ||
          !sessionClasses.includes(nextSession.activeHomeroomClass))
      ) {
        nextSession = {
          ...nextSession,
          activeHomeroomClass:
            account.assignedClass &&
            sessionClasses.includes(account.assignedClass)
              ? account.assignedClass
              : sessionClasses[0] ?? null,
        };
      }

      return nextSession === session ? prev : { ...prev, session: nextSession };
    });
  }, [
    state.accounts,
    state.students,
    state.session?.userId,
    state.session?.role,
    state.session?.activeChildId,
    state.session?.activeHomeroomClass,
    state.session?.impersonatorAccountId,
  ]);

  const currentUser = useMemo<UserAccount | null>(() => {
    if (!state.session || state.session.role === 'siswa') return null;
    return state.accounts.find((u) => u.id === state.session?.userId) ?? null;
  }, [state.session, state.accounts]);

  const currentStudentUser = useMemo<Student | null>(() => {
    if (!state.session || state.session.role !== 'siswa') return null;
    return (
      state.students.find(
        (s) => s.id === state.session?.userId && !s.archivedAt
      ) ?? null
    );
  }, [state.session, state.students]);

  const linkedChildren = useMemo<Student[]>(() => {
    if (!currentUser || currentUser.role !== 'orang_tua') return [];
    return getLinkedStudentsForAccount(currentUser, state.students);
  }, [currentUser, state.students]);

  const activeChild = useMemo<Student | null>(() => {
    if (!currentUser || currentUser.role !== 'orang_tua') return null;
    if (linkedChildren.length === 0) return null;
    const matched = linkedChildren.find((c) => c.id === state.session?.activeChildId);
    return matched ?? linkedChildren[0];
  }, [currentUser, linkedChildren, state.session?.activeChildId]);

  const activePeriod = useMemo<TrimesterPeriod>(() => {
    return (
      state.periods.find((p) => p.id === state.activePeriodId) ??
      state.periods[0]
    );
  }, [state.periods, state.activePeriodId]);

  const availableClasses = useMemo<string[]>(() => {
    return naturalSortClasses([
      ...(state.classNames ?? []),
      ...state.students.filter((s) => !s.archivedAt).map((s) => s.className),
    ]);
  }, [state.classNames, state.students]);

  const activeHomeroomClass = useMemo<string>(() => {
    const sessionClass = state.session?.activeHomeroomClass;
    if (sessionClass && availableClasses.includes(sessionClass)) {
      return sessionClass;
    }
    if (
      currentUser?.assignedClass &&
      availableClasses.includes(currentUser.assignedClass)
    ) {
      return currentUser.assignedClass;
    }
    return availableClasses[0] ?? '4A';
  }, [state.session?.activeHomeroomClass, currentUser?.assignedClass, availableClasses]);

  const scopedStudents = useMemo<Student[]>(() => {
    if (!state.session) return [];
    const role: RoleId = state.session.role;
    if (role === 'guru_kelas') {
      return state.students.filter(
        (s) => !s.archivedAt && s.className === activeHomeroomClass
      );
    }
    if (role === 'orang_tua') {
      return linkedChildren;
    }
    if (role === 'siswa' && currentStudentUser) {
      return [currentStudentUser];
    }
    return state.students.filter((student) => !student.archivedAt);
  }, [
    state.session,
    state.students,
    activeHomeroomClass,
    linkedChildren,
    currentStudentUser,
  ]);

  const totalWeight = useMemo(() => {
    return MASTER_ASPECTS.reduce(
      (sum, aspect) => sum + (Number(state.aspectWeights[aspect.id]) || 0),
      0
    );
  }, [state.aspectWeights]);

  const loginAsAccount = (userId: string) => {
    const account = state.accounts.find((u) => u.id === userId);
    if (!account) return;
    const accountChildren =
      account.role === 'orang_tua'
        ? getLinkedStudentsForAccount(account, state.students)
        : [];
    const defaultChildId = accountChildren[0]?.id ?? null;
    const loggedInAt = new Date().toISOString();
    const activityId = createLoginActivityId();
    const activity: LoginActivityRecord = {
      id: activityId,
      userId: account.id,
      userName: account.name,
      role: account.role,
      loginAt: loggedInAt,
      lastSeenAt: loggedInAt,
      updatedAt: loggedInAt,
    };
    setState((prev) => ({
      ...prev,
      loginActivities: [
        ...closeLoginActivity(
          prev.loginActivities,
          prev.session?.activityId,
          loggedInAt
        ),
        activity,
      ],
      session: {
        role: account.role,
        userId: account.id,
        activityId,
        activeChildId: defaultChildId,
        activeHomeroomClass:
          account.role === 'guru_kelas'
            ? account.assignedClass ?? null
            : null,
      },
    }));
  };

  const loginAsStudent = (studentId: string) => {
    const student = state.students.find(
      (s) => s.id === studentId && !s.archivedAt
    );
    if (!student) return;
    const loggedInAt = new Date().toISOString();
    const activityId = createLoginActivityId();
    const activity: LoginActivityRecord = {
      id: activityId,
      userId: student.id,
      userName: student.name,
      role: 'siswa',
      loginAt: loggedInAt,
      lastSeenAt: loggedInAt,
      updatedAt: loggedInAt,
    };
    setState((prev) => ({
      ...prev,
      loginActivities: [
        ...closeLoginActivity(
          prev.loginActivities,
          prev.session?.activityId,
          loggedInAt
        ),
        activity,
      ],
      session: {
        role: 'siswa',
        userId: student.id,
        activityId,
        activeChildId: student.id,
      },
    }));
  };

  /**
   * Mode Admin "masuk sebagai": mengganti session kerja ke akun/murid lain
   * tanpa menghapus sesi Admin asal. Hanya Admin (atau sesi yang sedang dalam
   * mode masuk sebagai dari Admin) yang dapat memakai aksi ini.
   */
  const impersonateUser = (
    target: AccountImpersonationTarget
  ): { ok: boolean; error?: string } => {
    const session = state.session;
    const impersonatorId =
      session?.impersonatorAccountId ??
      (session?.role === 'admin' ? session.userId : null);
    const impersonator = state.accounts.find(
      (account) => account.id === impersonatorId && account.role === 'admin'
    );
    if (!session || !impersonator) {
      return {
        ok: false,
        error: 'Hanya Admin Sekolah yang dapat masuk sebagai pengguna lain.',
      };
    }

    if (target.type === 'student') {
      const student = state.students.find(
        (item) => item.id === target.id && !item.archivedAt
      );
      if (!student) {
        return { ok: false, error: 'Murid tidak ditemukan atau sudah diarsipkan.' };
      }
      setState((prev) => ({
        ...prev,
        session: {
          role: 'siswa',
          userId: student.id,
          activityId: session.activityId,
          activeChildId: student.id,
          activeHomeroomClass: null,
          impersonatorAccountId: impersonator.id,
        },
      }));
      return { ok: true };
    }

    const account = state.accounts.find((item) => item.id === target.id);
    if (!account) {
      return { ok: false, error: 'Akun pengguna tidak ditemukan.' };
    }
    const children =
      account.role === 'orang_tua'
        ? getLinkedStudentsForAccount(account, state.students)
        : [];
    setState((prev) => ({
      ...prev,
      session: {
        role: account.role,
        userId: account.id,
        activityId: session.activityId,
        activeChildId: children.find((child) => !child.archivedAt)?.id ?? null,
        activeHomeroomClass:
          account.role === 'guru_kelas' ? account.assignedClass ?? null : null,
        impersonatorAccountId: impersonator.id,
      },
    }));
    return { ok: true };
  };

  const returnToAdmin = (): { ok: boolean; error?: string } => {
    const impersonatorId = state.session?.impersonatorAccountId;
    if (!impersonatorId) {
      return {
        ok: false,
        error: 'Sesi ini bukan mode masuk sebagai pengguna lain.',
      };
    }
    const admin = state.accounts.find(
      (account) => account.id === impersonatorId && account.role === 'admin'
    );
    if (!admin) {
      setState((prev) => ({ ...prev, session: null }));
      return {
        ok: false,
        error: 'Akun Admin asal tidak tersedia. Silakan masuk kembali.',
      };
    }
    setState((prev) => ({
      ...prev,
      session: {
        role: 'admin',
        userId: admin.id,
        activityId: state.session?.activityId,
        activeChildId: null,
        activeHomeroomClass: null,
      },
    }));
    return { ok: true };
  };

  const logout = () => {
    const loggedOutAt = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      loginActivities: closeLoginActivity(
        prev.loginActivities,
        prev.session?.activityId,
        loggedOutAt
      ),
      session: null,
    }));
  };

  const switchActiveChild = (studentId: string) => {
    setState((prev) => {
      if (!prev.session) return prev;
      return {
        ...prev,
        session: {
          ...prev.session,
          activeChildId: studentId,
        },
      };
    });
  };

  const setActiveHomeroomClass = (className: string) => {
    const normalized = normalizeClassName(className);
    if (!normalized) return;
    setState((prev) => {
      if (!prev.session) return prev;
      return {
        ...prev,
        session: {
          ...prev.session,
          activeHomeroomClass: normalized,
        },
      };
    });
  };

  const setActivePeriod = (periodId: string) => {
    setState((prev) => ({
      ...prev,
      activePeriodId: periodId,
    }));
  };

  const updatePeriodMeta = (periodId: string, patch: Partial<TrimesterPeriod>) => {
    setState((prev) => ({
      ...prev,
      periods: prev.periods.map((p) => (p.id === periodId ? { ...p, ...patch } : p)),
    }));
  };

  const updateAspectWeights = (weights: Record<string, number>) => {
    setState((prev) => ({
      ...prev,
      aspectWeights: { ...weights },
    }));
  };

  const updateIndicatorWeights = (weights: Record<string, number>) => {
    setState((prev) => ({
      ...prev,
      indicatorWeights: { ...weights },
    }));
  };

  const updateEvaluatorWeights = (weights: Record<string, EvaluatorWeightMap>) => {
    setState((prev) => ({
      ...prev,
      evaluatorWeights: { ...weights },
    }));
  };

  const applyPresetEvaluatorWeights = () => {
    setState((prev) => ({
      ...prev,
      evaluatorWeights: createDefaultEvaluatorWeights(),
      indicatorWeights: createDefaultIndicatorWeights(),
    }));
  };

  const mutateAssessmentRecord = (
    prev: AppState,
    studentId: string,
    targetPeriod: string,
    updater: (
      rec: NonNullable<AppState['assessments'][number]>
    ) => NonNullable<AppState['assessments'][number]>
  ): AppState => {
    const now = new Date().toISOString();
    const existingIdx = prev.assessments.findIndex(
      (a) => a.studentId === studentId && a.periodId === targetPeriod
    );
    if (existingIdx === -1) {
      const fresh = updater({
        studentId,
        periodId: targetPeriod,
        evaluatorScores: {},
        selfScores: {},
        updatedAt: now,
      });
      return {
        ...prev,
        assessments: [...prev.assessments, fresh],
      };
    }
    return {
      ...prev,
      assessments: prev.assessments.map((rec, idx) =>
        idx === existingIdx ? { ...updater(rec), updatedAt: now } : rec
      ),
    };
  };

  /**
   * Penjaga penugasan: akun hanya boleh mengisi nilai pada aspek yang
   * ditugaskan Admin, dan hanya untuk peran penilainya sendiri.
   * Orang tua memakai penugasan massal per peran; guru memakai per akun.
   */
  const isScoreEntryAllowed = (
    stateSnapshot: AppState,
    evaluator: AdultEvaluatorRole,
    indicatorCode: string
  ): boolean => {
    const session = stateSnapshot.session;
    if (!session || session.role === 'siswa') return false;
    const account = stateSnapshot.accounts.find(
      (item) => item.id === session.userId
    );
    if (!account || account.role !== evaluator) return false;
    const assigned = getEffectiveAssignmentForAccount(
      account,
      stateSnapshot.roleAspectAssignments
    );
    if (!assigned?.length) return true;
    const indicatorAspectId = MASTER_ASPECTS.find((aspect) =>
      aspect.indicators.some((indicator) => indicator.code === indicatorCode)
    )?.id;
    if (!indicatorAspectId) return false;
    return assigned.includes(indicatorAspectId);
  };

  const setEvaluatorScore = (
    studentId: string,
    evaluator: AdultEvaluatorRole,
    indicatorCode: string,
    level: RatingLevel | null,
    periodId?: string
  ) => {
    setState((prev) => {
      if (!isScoreEntryAllowed(prev, evaluator, indicatorCode)) {
        return prev;
      }
      const targetPeriod = periodId ?? prev.activePeriodId;
      return mutateAssessmentRecord(prev, studentId, targetPeriod, (rec) => {
        const currentEvaluatorScores = rec.evaluatorScores ?? {};
        const currentRoleMap = { ...(currentEvaluatorScores[evaluator] ?? {}) };
        if (level === null) {
          delete currentRoleMap[indicatorCode];
        } else {
          currentRoleMap[indicatorCode] = level;
        }
        return {
          ...rec,
          evaluatorScores: {
            ...currentEvaluatorScores,
            [evaluator]: currentRoleMap,
          },
          fieldUpdatedAt: {
            ...(rec.fieldUpdatedAt ?? {}),
            [`evaluator:${evaluator}:${indicatorCode}`]: new Date().toISOString(),
          },
        };
      });
    });
  };

  const batchSetIndicatorScoreForClass = (
    className: string,
    evaluator: AdultEvaluatorRole,
    indicatorCode: string,
    level: RatingLevel,
    periodId?: string
  ) => {
    setState((prev) => {
      if (!isScoreEntryAllowed(prev, evaluator, indicatorCode)) {
        return prev;
      }
      const targetPeriod = periodId ?? prev.activePeriodId;
      const targetStudents = prev.students.filter((s) => s.className === className);
      let nextState = prev;
      for (const student of targetStudents) {
        nextState = mutateAssessmentRecord(nextState, student.id, targetPeriod, (rec) => {
          const currentEvaluatorScores = rec.evaluatorScores ?? {};
          return {
            ...rec,
            evaluatorScores: {
              ...currentEvaluatorScores,
              [evaluator]: {
                ...(currentEvaluatorScores[evaluator] ?? {}),
                [indicatorCode]: level,
              },
            },
            fieldUpdatedAt: {
              ...(rec.fieldUpdatedAt ?? {}),
              [`evaluator:${evaluator}:${indicatorCode}`]: new Date().toISOString(),
            },
          };
        });
      }
      return nextState;
    });
  };

  const setTeacherNote = (
    studentId: string,
    evaluator: AdultEvaluatorRole,
    note: string,
    periodId?: string
  ) => {
    setState((prev) => {
      const targetPeriod = periodId ?? prev.activePeriodId;
      return mutateAssessmentRecord(prev, studentId, targetPeriod, (rec) => ({
        ...rec,
        teacherNotes: {
          ...(rec.teacherNotes ?? {}),
          [evaluator]: note,
        },
        fieldUpdatedAt: {
          ...(rec.fieldUpdatedAt ?? {}),
          [`teacherNote:${evaluator}`]: new Date().toISOString(),
        },
      }));
    });
  };

  const setBkNotes = (
    studentId: string,
    positiveNote: string,
    confidentialNote: string,
    periodId?: string
  ) => {
    setState((prev) => {
      const targetPeriod = periodId ?? prev.activePeriodId;
      return mutateAssessmentRecord(prev, studentId, targetPeriod, (rec) => ({
        ...rec,
        bkPositiveNote: positiveNote,
        bkConfidentialNote: confidentialNote,
        fieldUpdatedAt: {
          ...(rec.fieldUpdatedAt ?? {}),
          bkPositiveNote: new Date().toISOString(),
          bkConfidentialNote: new Date().toISOString(),
        },
      }));
    });
  };

  const setStudentSelfScore = (
    studentId: string,
    indicatorCode: string,
    level: RatingLevel | null,
    periodId?: string
  ) => {
    setState((prev) => {
      const targetPeriod = periodId ?? prev.activePeriodId;
      return mutateAssessmentRecord(prev, studentId, targetPeriod, (rec) => {
        const nextSelf = { ...(rec.selfScores ?? {}) };
        if (level === null) {
          delete nextSelf[indicatorCode];
        } else {
          nextSelf[indicatorCode] = level;
        }
        return {
          ...rec,
          selfScores: nextSelf,
          fieldUpdatedAt: {
            ...(rec.fieldUpdatedAt ?? {}),
            [`self:${indicatorCode}`]: new Date().toISOString(),
          },
        };
      });
    });
  };

  const setStudentAspectSelfScore = (
    studentId: string,
    aspectId: string,
    level: RatingLevel,
    periodId?: string
  ) => {
    const aspect = MASTER_ASPECTS.find((a) => a.id === aspectId);
    setState((prev) => {
      // Hormati penugasan massal peran siswa (atau fallback penugasan lama).
      const student = prev.students.find((s) => s.id === studentId);
      const assigned = getEffectiveAssignmentForStudent(
        student,
        prev.roleAspectAssignments
      );
      if (assigned?.length && !assigned.includes(aspectId)) {
        return prev;
      }
      const targetPeriod = periodId ?? prev.activePeriodId;
      return mutateAssessmentRecord(prev, studentId, targetPeriod, (rec) => {
        const nextSelf = { ...(rec.selfScores ?? {}) };
        if (aspect) {
          for (const ind of aspect.indicators) {
            nextSelf[ind.code] = level;
          }
        }
        return {
          ...rec,
          aspectSelfScores: {
            ...(rec.aspectSelfScores ?? {}),
            [aspectId]: level,
          },
          selfScores: nextSelf,
          fieldUpdatedAt: {
            ...(rec.fieldUpdatedAt ?? {}),
            [`aspectSelf:${aspectId}`]: new Date().toISOString(),
            ...Object.fromEntries(
              aspect?.indicators.map((indicator) => [
                `self:${indicator.code}`,
                new Date().toISOString(),
              ]) ?? []
            ),
          },
        };
      });
    });
  };

  const setStudentReflection = (
    studentId: string,
    reflection: StudentReflection,
    periodId?: string
  ) => {
    setState((prev) => {
      const targetPeriod = periodId ?? prev.activePeriodId;
      return mutateAssessmentRecord(prev, studentId, targetPeriod, (rec) => ({
        ...rec,
        studentReflection: reflection,
        fieldUpdatedAt: {
          ...(rec.fieldUpdatedAt ?? {}),
          reflection: new Date().toISOString(),
        },
      }));
    });
  };

  const setSlcMood = (
    studentId: string,
    mood: StudentMood,
    periodId?: string
  ) => {
    setState((prev) => {
      const targetPeriod = periodId ?? prev.activePeriodId;
      return mutateAssessmentRecord(prev, studentId, targetPeriod, (rec) => ({
        ...rec,
        slcMood: mood,
        fieldUpdatedAt: {
          ...(rec.fieldUpdatedAt ?? {}),
          mood: new Date().toISOString(),
        },
      }));
    });
  };

  const saveParentSignOff = (
    studentId: string,
    signOff: ParentSignOff,
    periodId?: string
  ) => {
    setState((prev) => {
      const targetPeriod = periodId ?? prev.activePeriodId;
      return mutateAssessmentRecord(prev, studentId, targetPeriod, (rec) => ({
        ...rec,
        parentSignOff: signOff,
        fieldUpdatedAt: {
          ...(rec.fieldUpdatedAt ?? {}),
          parentSignOff: new Date().toISOString(),
        },
      }));
    });
  };

  const getReportLockInfo = (
    className: string,
    periodId?: string
  ): PublishedReportLock | null => {
    const targetPeriod = periodId ?? state.activePeriodId;
    return state.publishedReports[`${targetPeriod}__${className}`] ?? null;
  };

  const isReportLocked = (className: string, periodId?: string): boolean => {
    return Boolean(getReportLockInfo(className, periodId)?.locked);
  };

  const togglePublishReport = (
    className: string,
    lock: boolean,
    periodId?: string
  ) => {
    setState((prev) => {
      const targetPeriod = periodId ?? prev.activePeriodId;
      const key = `${targetPeriod}__${className}`;
      return {
        ...prev,
        publishedReports: {
          ...prev.publishedReports,
          [key]: {
            locked: lock,
            publishedAt: new Date().toISOString(),
            publishedBy: currentUser?.name ?? 'Guru Kelas',
          },
        },
      };
    });
  };

  const updateStudentPin = (studentId: string, newPin: string) => {
    const sanitized = newPin.replace(/\D/g, '').slice(0, 4);
    if (sanitized.length !== 4) {
      return { ok: false, error: 'PIN harus terdiri dari 4 angka.' };
    }
    const target = state.students.find(
      (student) => student.id === studentId && !student.archivedAt
    );
    if (!target) {
      return { ok: false, error: 'Siswa tidak ditemukan atau sudah diarsipkan.' };
    }
    if (!canManageStudentRecord(target)) {
      return { ok: false, error: 'Anda tidak berwenang mengubah PIN siswa ini.' };
    }
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId
          ? { ...s, pin: sanitized, pinUpdatedAt: new Date().toISOString() }
          : s
      ),
    }));
    return { ok: true };
  };

  const updateStudentProfile = (
    studentId: string,
    patch: Partial<Pick<Student, 'avatarUrl' | 'nickname' | 'hobby' | 'quote' | 'bannerTheme'>>
  ) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s, index) =>
        s.id === studentId
          ? normalizeStudentAvatar(
              {
                ...s,
                ...patch,
                ...(patch.avatarUrl !== undefined
                  ? { avatarUpdatedAt: new Date().toISOString() }
                  : {}),
              },
              index
            )
          : s
      ),
    }));
  };

  const updateTeacherProfile = (patch: Partial<TeacherProfileSettings>) => {
    const session = state.session;
    if (!session?.role.startsWith('guru_')) {
      return { ok: false, error: 'Hanya akun guru yang dapat mengubah profilnya.' };
    }
    const account = state.accounts.find((item) => item.id === session.userId);
    if (!account || !account.role.startsWith('guru_')) {
      return { ok: false, error: 'Akun guru aktif tidak ditemukan.' };
    }
    if (patch.displayName !== undefined && patch.displayName.length > 80) {
      return { ok: false, error: 'Nama tampilan maksimal 80 karakter.' };
    }
    if (patch.bio !== undefined && patch.bio.length > 180) {
      return { ok: false, error: 'Deskripsi profil maksimal 180 karakter.' };
    }
    if (patch.photoUrl !== undefined && patch.photoUrl.length > 500_000) {
      return { ok: false, error: 'Foto profil terlalu besar untuk disimpan.' };
    }

    const sanitizedPatch = {
      ...patch,
      ...(patch.displayName !== undefined
        ? { displayName: patch.displayName.trim() }
        : {}),
      ...(patch.bio !== undefined ? { bio: patch.bio.trim() } : {}),
    };
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((item) =>
        item.id === account.id
          ? {
              ...item,
              teacherProfile: {
                ...(item.teacherProfile ?? {}),
                ...sanitizedPatch,
                ...(patch.photoUrl !== undefined
                  ? { photoUpdatedAt: new Date().toISOString() }
                  : {}),
              },
            }
          : item
      ),
    }));
    return { ok: true };
  };

  const updateSchoolProfile = (patch: Partial<SchoolProfile>) => {
    if (state.session?.role !== 'admin') {
      return {
        ok: false,
        error: 'Hanya Admin Sekolah yang dapat mengubah identitas sekolah.',
      };
    }
    if (patch.name !== undefined && !patch.name.trim()) {
      return { ok: false, error: 'Nama sekolah wajib diisi.' };
    }
    if (patch.name !== undefined && patch.name.trim().length > 120) {
      return { ok: false, error: 'Nama sekolah maksimal 120 karakter.' };
    }
    if (
      patch.logoUrl !== undefined &&
      patch.logoUrl !== '' &&
      !patch.logoUrl.startsWith('data:image/')
    ) {
      return { ok: false, error: 'Logo harus berupa gambar yang diunggah.' };
    }
    if (patch.logoUrl !== undefined && patch.logoUrl.length > 500_000) {
      return { ok: false, error: 'Ukuran logo terlalu besar untuk disimpan.' };
    }

    setState((prev) => ({
      ...prev,
      schoolProfile: {
        ...prev.schoolProfile,
        ...patch,
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.logoUrl !== undefined
          ? { logoUpdatedAt: new Date().toISOString() }
          : {}),
      },
    }));
    return { ok: true };
  };

  const canManageStudentRecord = (student: Student): boolean => {
    if (state.session?.role === 'admin') return true;
    return (
      state.session?.role === 'guru_kelas' &&
      student.className === activeHomeroomClass
    );
  };

  const updateStudent = (
    studentId: string,
    patch: Partial<
      Pick<Student, 'nis' | 'name' | 'nickname' | 'className' | 'gender' | 'hobby' | 'quote'>
    >
  ) => {
    const target = state.students.find(
      (student) => student.id === studentId && !student.archivedAt
    );
    if (!target) return { error: 'Siswa tidak ditemukan atau sudah diarsipkan.' };
    if (!canManageStudentRecord(target)) {
      return { error: 'Anda tidak berwenang mengubah data siswa ini.' };
    }

    const nis = (patch.nis ?? target.nis).trim();
    const name = (patch.name ?? target.name).trim();
    const nickname = (patch.nickname ?? target.nickname).trim() || name.split(' ')[0];
    const className = normalizeClassName(patch.className ?? target.className);
    if (!nis) return { error: 'NIS wajib diisi.' };
    if (!name) return { error: 'Nama lengkap wajib diisi.' };
    if (!className) return { error: 'Kelas wajib diisi.' };
    if (
      state.session?.role === 'guru_kelas' &&
      className !== target.className
    ) {
      return { error: 'Guru kelas hanya dapat mengubah data siswa di kelas aktif.' };
    }
    if (
      state.students.some(
        (student) =>
          student.id !== studentId &&
          student.nis.trim().toLowerCase() === nis.toLowerCase()
      )
    ) {
      return { error: `NIS ${nis} sudah digunakan siswa lain.` };
    }

    const updated = normalizeStudentAvatar(
      {
        ...target,
        ...patch,
        nis,
        name,
        nickname,
        className,
        gender: normalizeStudentGender(patch.gender ?? target.gender),
      },
      state.students.findIndex((student) => student.id === studentId)
    );
    setState((prev) => ({
      ...prev,
      classNames: naturalSortClasses([...(prev.classNames ?? []), className]),
      accounts: prev.accounts.map((account) => {
        if (
          account.role !== 'orang_tua' ||
          !account.linkedStudentNis?.some(
            (linkedNis) =>
              linkedNis.trim().toLowerCase() ===
              target.nis.trim().toLowerCase()
          )
        ) {
          return account;
        }
        return {
          ...account,
          linkedStudentNis: account.linkedStudentNis.map((linkedNis) =>
            linkedNis.trim().toLowerCase() ===
            target.nis.trim().toLowerCase()
              ? nis
              : linkedNis
          ),
        };
      }),
      students: prev.students.map((student) =>
        student.id === studentId ? updated : student
      ),
    }));
    return { student: updated };
  };

  const archiveStudent = (studentId: string) => {
    const target = state.students.find(
      (student) => student.id === studentId && !student.archivedAt
    );
    if (!target) return { ok: false, error: 'Siswa tidak ditemukan atau sudah diarsipkan.' };
    if (!canManageStudentRecord(target)) {
      return { ok: false, error: 'Anda tidak berwenang mengarsipkan siswa ini.' };
    }
    setState((prev) => ({
      ...prev,
      students: prev.students.map((student) =>
        student.id === studentId
          ? { ...student, archivedAt: new Date().toISOString() }
          : student
      ),
    }));
    return { ok: true };
  };

  const restoreStudent = (studentId: string) => {
    const target = state.students.find(
      (student) => student.id === studentId && Boolean(student.archivedAt)
    );
    if (!target) return { ok: false, error: 'Siswa arsip tidak ditemukan.' };
    if (!canManageStudentRecord(target)) {
      return { ok: false, error: 'Anda tidak berwenang memulihkan siswa ini.' };
    }
    setState((prev) => ({
      ...prev,
      students: prev.students.map((student) => {
        if (student.id !== studentId) return student;
        const { archivedAt: _archivedAt, ...restored } = student;
        return restored;
      }),
    }));
    return { ok: true };
  };

  const deleteStudentPermanently = (studentId: string) => {
    if (state.session?.role !== 'admin') {
      return { ok: false, error: 'Hanya Admin Sekolah yang dapat menghapus siswa.' };
    }
    const target = state.students.find((student) => student.id === studentId);
    if (!target) return { ok: false, error: 'Siswa tidak ditemukan.' };

    setState((prev) => {
      const deletedAt = new Date().toISOString();
      const remainingStudents = prev.students.filter(
        (student) => student.id !== studentId
      );
      const remainingNis = new Set(
        remainingStudents.map((student) => student.nis.trim().toLowerCase())
      );
      const remainingIds = new Set(remainingStudents.map((student) => student.id));

      return {
        ...prev,
        students: remainingStudents,
        deletedStudentIds: {
          ...(prev.deletedStudentIds ?? {}),
          [studentId]: deletedAt,
        },
        assessments: prev.assessments.filter(
          (record) => record.studentId !== studentId
        ),
        accounts: prev.accounts.flatMap((account) => {
          if (account.role !== 'orang_tua') return [account];
          const wasLinked =
            account.linkedStudentIds?.includes(studentId) ||
            account.linkedStudentNis?.some(
              (nis) => nis.trim().toLowerCase() === target.nis.trim().toLowerCase()
            ) ||
            target.parentId === account.id;
          if (!wasLinked) return [account];

          const legacyLinkedStudents = remainingStudents.filter(
            (student) => student.parentId === account.id
          );
          const linkedStudentIds = Array.from(
            new Set([
              ...(account.linkedStudentIds ?? []).filter((id) =>
                remainingIds.has(id)
              ),
              ...legacyLinkedStudents.map((student) => student.id),
            ])
          );
          const linkedStudentNis = Array.from(
            new Set([
              ...(account.linkedStudentNis ?? []).filter((nis) =>
                remainingNis.has(nis.trim().toLowerCase())
              ),
              ...legacyLinkedStudents.map((student) => student.nis),
            ])
          );
          if (
            linkedStudentIds.length === 0 &&
            linkedStudentNis.length === 0
          ) {
            return [];
          }
          return [
            {
              ...account,
              linkedStudentIds,
              linkedStudentNis,
              scopeSummary: buildAccountScopeSummary(
                { role: 'orang_tua', linkedStudentIds, linkedStudentNis },
                remainingStudents
              ),
            },
          ];
        }),
        session:
          prev.session?.activeChildId === studentId
            ? { ...prev.session, activeChildId: null }
            : prev.session,
      };
    });
    return { ok: true };
  };

  const validateAccountDraft = (
    draft: AccountDraft,
    ignoreAccountId?: string
  ): string | null => {
    if (state.session?.role !== 'admin') {
      return 'Hanya Admin Sekolah yang dapat mengelola akun.';
    }
    if (!draft.name.trim()) return 'Nama lengkap wajib diisi.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      return 'Format email tidak valid.';
    }
    if (draft.password.trim().length < 6) {
      return 'Kata sandi minimal 6 karakter.';
    }
    if (draft.role === 'siswa') {
      return 'Akun siswa dikelola melalui menu Daftar Siswa & Kelas.';
    }
    if (draft.role === 'guru_kelas' && !draft.assignedClass?.trim()) {
      return 'Kelas yang diampu wajib dipilih untuk Guru Kelas.';
    }
    if (
      draft.role === 'orang_tua' &&
      !(draft.linkedStudentIds ?? []).length &&
      !(draft.linkedStudentNis ?? []).length
    ) {
      return 'Pilih minimal satu siswa untuk akun Orang Tua.';
    }
    const normalizedEmail = draft.email.trim().toLowerCase();
    const duplicated = state.accounts.some(
      (account) =>
        account.id !== ignoreAccountId &&
        account.email.trim().toLowerCase() === normalizedEmail
    );
    if (duplicated) return 'Email sudah digunakan oleh akun lain.';
    return null;
  };

  const sanitizeAccountDraft = (draft: AccountDraft): AccountDraft => {
    const linkedIds =
      draft.role === 'orang_tua'
        ? (draft.linkedStudentIds ?? []).filter((id) =>
            state.students.some(
              (student) => student.id === id && !student.archivedAt
            )
          )
        : undefined;
    const linkedNis =
      draft.role === 'orang_tua'
        ? Array.from(
            new Set([
              ...(draft.linkedStudentNis ?? []).filter((nis) =>
                state.students.some(
                  (student) => student.nis === nis && !student.archivedAt
                )
              ),
              ...(linkedIds ?? [])
                .map(
                  (id) =>
                    state.students.find((student) => student.id === id)?.nis
                )
                .filter((nis): nis is string => Boolean(nis)),
            ])
          )
        : undefined;
    return {
      ...draft,
      name: draft.name.trim(),
      email: draft.email.trim().toLowerCase(),
      password: draft.password,
      assignedClass:
        draft.role === 'guru_kelas'
          ? normalizeClassName(draft.assignedClass ?? '') || undefined
          : undefined,
      linkedStudentIds: linkedIds,
      linkedStudentNis: linkedNis,
    };
  };

  const createAccount = (draft: AccountDraft) => {
    const validationError = validateAccountDraft(draft);
    if (validationError) return { error: validationError };
    const sanitized = sanitizeAccountDraft(draft);
    if (
      sanitized.role === 'orang_tua' &&
      !(sanitized.linkedStudentIds ?? []).length &&
      !(sanitized.linkedStudentNis ?? []).length
    ) {
      return { error: 'Siswa yang dipilih tidak ditemukan. Muat ulang lalu coba lagi.' };
    }
    const created = {
      ...buildAccountFromDraft(sanitized, state.students),
      passwordUpdatedAt: new Date().toISOString(),
    };
    const createdChildren = new Set(created.linkedStudentIds ?? []);
    setState((prev) => ({
      ...prev,
      accounts: [...prev.accounts, created],
      students: prev.students.map((student) => {
        if (created.role !== 'orang_tua') return student;
        if (createdChildren.has(student.id)) {
          return { ...student, parentId: created.id };
        }
        if (student.parentId === created.id) {
          return { ...student, parentId: undefined };
        }
        return student;
      }),
    }));
    return { account: created };
  };

  const updateAccount = (accountId: string, draft: AccountDraft) => {
    const existing = state.accounts.find((account) => account.id === accountId);
    if (!existing) return { error: 'Akun tidak ditemukan.' };
    const validationError = validateAccountDraft(draft, accountId);
    if (validationError) return { error: validationError };

    const adminCount = state.accounts.filter(
      (account) => account.role === 'admin'
    ).length;
    if (existing.role === 'admin' && draft.role !== 'admin' && adminCount <= 1) {
      return { error: 'Aplikasi harus memiliki minimal satu akun Admin Sekolah.' };
    }

    const sanitized = sanitizeAccountDraft(draft);
    if (
      sanitized.role === 'orang_tua' &&
      !(sanitized.linkedStudentIds ?? []).length &&
      !(sanitized.linkedStudentNis ?? []).length
    ) {
      return { error: 'Siswa yang dipilih tidak ditemukan. Muat ulang lalu coba lagi.' };
    }
    const updated: UserAccount = {
      ...existing,
      ...buildAccountFromDraft(sanitized, state.students, existing.id),
      passwordUpdatedAt:
        sanitized.password !== existing.password
          ? new Date().toISOString()
          : existing.passwordUpdatedAt,
    };

    setState((prev) => {
      const nextAccounts = prev.accounts.map((account) =>
        account.id === updated.id ? updated : account
      );
      const nextLinkedIds = new Set(updated.linkedStudentIds ?? []);
      const nextLinkedNis = new Set(updated.linkedStudentNis ?? []);
      const nextStudents = prev.students.map((student) => {
        const wasLinked =
          existing.linkedStudentIds?.includes(student.id) ||
          existing.linkedStudentNis?.includes(student.nis);
        const isLinked =
          nextLinkedIds.has(student.id) || nextLinkedNis.has(student.nis);
        if (isLinked) return { ...student, parentId: updated.id };
        if (wasLinked && student.parentId === updated.id) {
          return { ...student, parentId: undefined };
        }
        return student;
      });

      let nextSession = prev.session;
      const currentSession = prev.session;
      if (currentSession?.userId === updated.id) {
        const children = getLinkedStudentsForAccount(updated, prev.students);
        const activeChildId =
          updated.role === 'orang_tua'
            ? children.some((child) => child.id === currentSession.activeChildId)
              ? currentSession.activeChildId
              : children[0]?.id ?? null
            : currentSession.activeChildId;
        nextSession = {
          ...currentSession,
          role: updated.role,
          activeChildId,
          activeHomeroomClass:
            updated.role === 'guru_kelas'
              ? updated.assignedClass ?? null
              : currentSession.activeHomeroomClass ?? null,
        };
      }

      return {
        ...prev,
        accounts: nextAccounts,
        students: nextStudents,
        session: nextSession,
      };
    });

    return { account: updated };
  };

  /**
   * Buat/perbarui paket kredensial untuk seluruh NIS sekaligus:
   * - akun anak memakai NIS + PIN 4 digit (PIN disimpan di data siswa);
   * - akun orang tua memakai email + kata sandi dan terhubung lewat NIS.
   * Perubahan disimpan bersama agar sinkronisasi cloud tidak melihat batch parsial.
   */
  const generateCredentialPackages = (
    inputs: CredentialPackageInput[]
  ): CredentialPackageBatchResult => {
    if (state.session?.role !== 'admin') {
      return { error: 'Hanya Admin Sekolah yang dapat membuat kredensial.' };
    }

    if (inputs.length === 0) {
      return { error: 'Belum ada siswa yang bisa dibuatkan kredensial.' };
    }

    const nextAccounts = [...state.accounts];
    let nextStudents = [...state.students];
    const packages: CredentialPackageResult[] = [];
    const processedStudentIds = new Set<string>();

    for (const [index, input] of inputs.entries()) {
      const nis = input.nis.trim();
      const fail = (message: string): CredentialPackageBatchResult => ({
        error: `Paket ${index + 1}${nis ? ` (NIS ${nis})` : ''}: ${message}`,
      });
      if (!nis) return fail('NIS wajib diisi.');

      const student = nextStudents.find(
        (item) =>
          !item.archivedAt &&
          item.nis.trim().toLowerCase() === nis.toLowerCase()
      );
      if (!student) return fail(`Siswa dengan NIS ${nis} tidak ditemukan.`);
      if (processedStudentIds.has(student.id)) {
        return fail(`NIS ${nis} terpilih lebih dari satu kali.`);
      }
      processedStudentIds.add(student.id);

      const parentName = input.parentName.trim();
      if (!parentName) return fail('Nama orang tua/wali wajib diisi.');

      const parentEmail = input.parentEmail.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) {
        return fail('Format email orang tua tidak valid.');
      }

      const parentPassword = input.parentPassword;
      if (parentPassword.trim().length < 6) {
        return fail('Kata sandi orang tua minimal 6 karakter.');
      }

      const childPin = input.childPin.trim();
      if (!/^\d{4}$/.test(childPin)) {
        return fail('PIN anak harus terdiri dari 4 digit angka.');
      }

      const existing =
        nextAccounts.find(
          (account) =>
            account.id === input.parentAccountId &&
            account.role === 'orang_tua'
        ) ??
        nextAccounts.find(
          (account) =>
            account.role === 'orang_tua' &&
            (account.linkedStudentNis?.includes(student.nis) ||
              account.linkedStudentIds?.includes(student.id))
        ) ??
        (student.parentId
          ? nextAccounts.find(
              (account) =>
                account.id === student.parentId &&
                account.role === 'orang_tua'
            )
          : undefined);

      const duplicatedEmail = nextAccounts.some(
        (account) =>
          account.id !== existing?.id &&
          account.email.trim().toLowerCase() === parentEmail
      );
      if (duplicatedEmail) {
        return fail('Email orang tua sudah digunakan oleh akun lain.');
      }

      const linkedStudentIds = Array.from(
        new Set([...(existing?.linkedStudentIds ?? []), student.id])
      );
      const linkedStudentNis = Array.from(
        new Set([...(existing?.linkedStudentNis ?? []), student.nis])
      );
      const parentAccount: UserAccount = {
        ...buildAccountFromDraft(
          {
            name: parentName,
            email: parentEmail,
            password: parentPassword,
            role: 'orang_tua',
            linkedStudentIds,
            linkedStudentNis,
          },
          state.students,
          existing?.id
        ),
        passwordUpdatedAt: new Date().toISOString(),
      };
      const updatedStudent: Student = {
        ...student,
        pin: childPin,
        pinUpdatedAt: new Date().toISOString(),
        parentId: parentAccount.id,
      };

      if (existing) {
        const accountIndex = nextAccounts.findIndex(
          (account) => account.id === parentAccount.id
        );
        nextAccounts[accountIndex] = parentAccount;
      } else {
        nextAccounts.push(parentAccount);
      }
      nextStudents = nextStudents.map((item) =>
        item.id === student.id ? updatedStudent : item
      );
      packages.push({
        student: updatedStudent,
        parentAccount,
        created: !existing,
      });
    }

    setState((prev) => ({
      ...prev,
      accounts: nextAccounts,
      students: nextStudents,
    }));

    return { packages };
  };

  const generateCredentialPackage = (
    input: CredentialPackageInput
  ): CredentialPackageResult => {
    const result = generateCredentialPackages([input]);
    return result.error
      ? { error: result.error }
      : (result.packages?.[0] ?? {
          error: 'Kredensial gagal dibuat. Silakan coba lagi.',
        });
  };

  const randomPin = (): string =>
    String(Math.floor(1000 + Math.random() * 9000));

  const randomPassword = (): string => {
    const alphabet =
      'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    return Array.from(
      { length: 8 },
      () => alphabet[Math.floor(Math.random() * alphabet.length)]
    ).join('');
  };

  const generateStudentPins: AppStateContextValue['generateStudentPins'] = (
    studentIds
  ) => {
    if (state.session?.role !== 'admin') {
      return { ok: false, updated: [], error: 'Hanya Admin Sekolah yang dapat membuat kredensial.' };
    }
    const ids = Array.from(new Set(studentIds));
    if (ids.length === 0) {
      return { ok: false, updated: [], error: 'Pilih minimal satu murid.' };
    }
    const missing = ids.filter(
      (id) => !state.students.some((student) => student.id === id && !student.archivedAt)
    );
    if (missing.length > 0) {
      return { ok: false, updated: [], error: `${missing.length} murid tidak ditemukan.` };
    }
    const updated = ids.map((id) => {
      const student = state.students.find((item) => item.id === id)!;
      return { studentId: id, nis: student.nis, pin: randomPin() };
    });
    const stamp = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      students: prev.students.map((student) => {
        const hit = updated.find((item) => item.studentId === student.id);
        return hit ? { ...student, pin: hit.pin, pinUpdatedAt: stamp } : student;
      }),
    }));
    return { ok: true, updated };
  };

  const generateAccountPasswords: AppStateContextValue['generateAccountPasswords'] = (
    accountIds
  ) => {
    if (state.session?.role !== 'admin') {
      return { ok: false, updated: [], error: 'Hanya Admin Sekolah yang dapat membuat kredensial.' };
    }
    const ids = Array.from(new Set(accountIds));
    if (ids.length === 0) {
      return { ok: false, updated: [], error: 'Pilih minimal satu akun.' };
    }
    const missing = ids.filter((id) => !state.accounts.some((account) => account.id === id));
    if (missing.length > 0) {
      return { ok: false, updated: [], error: `${missing.length} akun tidak ditemukan.` };
    }
    const updated = ids.map((id) => {
      const account = state.accounts.find((item) => item.id === id)!;
      return { accountId: id, email: account.email, password: randomPassword() };
    });
    const stamp = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((account) => {
        const hit = updated.find((item) => item.accountId === account.id);
        return hit
          ? { ...account, password: hit.password, passwordUpdatedAt: stamp }
          : account;
      }),
    }));
    return { ok: true, updated };
  };

  const deleteAccount = (accountId: string) => {
    if (state.session?.role !== 'admin') {
      return { ok: false, error: 'Hanya Admin Sekolah yang dapat menghapus akun.' };
    }
    const target = state.accounts.find((account) => account.id === accountId);
    if (!target) return { ok: false, error: 'Akun tidak ditemukan.' };
    if (state.session?.userId === accountId) {
      return {
        ok: false,
        error: 'Anda tidak dapat menghapus akun yang sedang digunakan.',
      };
    }
    if (
      target.role === 'admin' &&
      state.accounts.filter((account) => account.role === 'admin').length <= 1
    ) {
      return {
        ok: false,
        error: 'Aplikasi harus memiliki minimal satu akun Admin Sekolah.',
      };
    }

    const deletedAt = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((account) => account.id !== accountId),
      deletedAccountIds: {
        ...(prev.deletedAccountIds ?? {}),
        [accountId]: deletedAt,
      },
      students: prev.students.map((student) =>
        student.parentId === accountId
          ? { ...student, parentId: undefined }
          : student
      ),
    }));
    return { ok: true };
  };

  const validateAspectAssignment = (aspectIds: string[]): string | null => {
    if (state.session?.role !== 'admin') {
      return 'Hanya Admin Sekolah yang dapat memberikan penugasan.';
    }
    if (!Array.isArray(aspectIds) || aspectIds.length === 0) {
      return 'Pilih minimal satu aspek untuk ditugaskan.';
    }
    const knownAspectIds = new Set(MASTER_ASPECTS.map((aspect) => aspect.id));
    if (aspectIds.some((id) => !knownAspectIds.has(id))) {
      return 'Aspek yang dipilih tidak ditemukan. Muat ulang lalu coba lagi.';
    }
    return null;
  };

  const assignAccountAspects = (accountId: string, aspectIds: string[]) => {
    const validationError = validateAspectAssignment(aspectIds);
    if (validationError) return { ok: false, error: validationError };
    const target = state.accounts.find((account) => account.id === accountId);
    if (!target) return { ok: false, error: 'Akun tidak ditemukan.' };
    if (target.role === 'admin') {
      return {
        ok: false,
        error: 'Akun Admin tidak memiliki tugas penilaian aspek.',
      };
    }
    if (target.role === 'siswa') {
      return {
        ok: false,
        error: 'Akun siswa dikelola melalui tab siswa pada halaman penugasan.',
      };
    }

    const normalized = normalizeAspectIds(aspectIds);
    if (normalized.length === 0) {
      return { ok: false, error: 'Pilih minimal satu aspek untuk ditugaskan.' };
    }

    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((account) =>
        account.id === accountId
          ? {
              ...account,
              assignedAspectIds: normalized,
              assignmentUpdatedAt: new Date().toISOString(),
            }
          : account
      ),
    }));
    return { ok: true };
  };

  const assignStudentAspects = (studentId: string, aspectIds: string[]) => {
    const validationError = validateAspectAssignment(aspectIds);
    if (validationError) return { ok: false, error: validationError };
    const target = state.students.find((student) => student.id === studentId);
    if (!target) return { ok: false, error: 'Siswa tidak ditemukan.' };

    const normalized = normalizeAspectIds(aspectIds);
    if (normalized.length === 0) {
      return { ok: false, error: 'Pilih minimal satu aspek untuk ditugaskan.' };
    }

    setState((prev) => ({
      ...prev,
      students: prev.students.map((student) =>
        student.id === studentId
          ? {
              ...student,
              assignedAspectIds: normalized,
              assignmentUpdatedAt: new Date().toISOString(),
            }
          : student
      ),
    }));
    return { ok: true };
  };

  const clearAccountAspectAssignment = (accountId: string) => {
    if (state.session?.role !== 'admin') {
      return {
        ok: false,
        error: 'Hanya Admin Sekolah yang dapat mengubah penugasan.',
      };
    }
    const target = state.accounts.find((account) => account.id === accountId);
    if (!target) return { ok: false, error: 'Akun tidak ditemukan.' };
    if (target.role === 'admin' || target.role === 'siswa') {
      return {
        ok: false,
        error: 'Akun ini tidak memiliki tugas penilaian aspek.',
      };
    }

    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((account) =>
        account.id === accountId
          ? {
              ...account,
              assignedAspectIds: undefined,
              assignmentUpdatedAt: new Date().toISOString(),
            }
          : account
      ),
    }));
    return { ok: true };
  };

  /**
   * Penugasan massal per peran. Berlaku untuk SELURUH akun pada peran tsb
   * (Orang Tua / Murid). Disimpan di state.roleAspectAssignments (realtime).
   */
  const assignRoleAspects = (
    role: 'orang_tua' | 'siswa',
    aspectIds: string[]
  ) => {
    const validationError = validateAspectAssignment(aspectIds);
    if (validationError) return { ok: false, error: validationError };
    const normalized = normalizeAspectIds(aspectIds);
    if (normalized.length === 0) {
      return { ok: false, error: 'Pilih minimal satu aspek untuk ditugaskan.' };
    }
    setState((prev) => ({
      ...prev,
      roleAspectAssignments: {
        ...(prev.roleAspectAssignments ?? {}),
        [role]: {
          aspectIds: normalized,
          updatedAt: new Date().toISOString(),
        },
      },
    }));
    return { ok: true };
  };

  const clearRoleAspectAssignment = (role: 'orang_tua' | 'siswa') => {
    if (state.session?.role !== 'admin') {
      return {
        ok: false,
        error: 'Hanya Admin Sekolah yang dapat mengubah penugasan.',
      };
    }
    setState((prev) => ({
      ...prev,
      roleAspectAssignments: {
        ...(prev.roleAspectAssignments ?? {}),
        [role]: { aspectIds: [], updatedAt: new Date().toISOString() },
      },
    }));
    return { ok: true };
  };

  const clearStudentAspectAssignment = (studentId: string) => {
    if (state.session?.role !== 'admin') {
      return {
        ok: false,
        error: 'Hanya Admin Sekolah yang dapat mengubah penugasan.',
      };
    }
    const target = state.students.find((student) => student.id === studentId);
    if (!target) return { ok: false, error: 'Siswa tidak ditemukan.' };

    setState((prev) => ({
      ...prev,
      students: prev.students.map((student) =>
        student.id === studentId
          ? {
              ...student,
              assignedAspectIds: undefined,
              assignmentUpdatedAt: new Date().toISOString(),
            }
          : student
      ),
    }));
    return { ok: true };
  };

  const canManageProgressTrack = (track: ProgressTrack): boolean => {
    const role = state.session?.role;
    if (role === 'admin') return true;
    if (track.startsWith('pai_') && role === 'guru_pai') return true;
    if (track === 'mengaji' && role === 'guru_mengaji') return true;
    return false;
  };

  const canScoreProgressTrack = (track: ProgressTrack): boolean => {
    const role = state.session?.role;
    if (role === 'admin') return true;
    if (track.startsWith('pai_') && role === 'guru_pai') return true;
    if (track === 'mengaji' && role === 'guru_mengaji') return true;
    return false;
  };

  const addProgressItem = (
    track: ProgressTrack,
    name: string,
    levels: string[]
  ) => {
    if (!canManageProgressTrack(track)) {
      return { ok: false, error: 'Anda tidak berwenang mengelola item ini.' };
    }
    if (!name.trim()) {
      return { ok: false, error: 'Nama item wajib diisi.' };
    }
    const cleanedLevels = levels
      .map((level) => level.trim())
      .filter(Boolean);
    if (cleanedLevels.length < 2) {
      return {
        ok: false,
        error: 'Minimal 2 level penilaian (pisahkan dengan koma).',
      };
    }
    const created: ProgressAssessmentItem = {
      id: `prog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      track,
      name: name.trim(),
      levels: cleanedLevels,
      order:
        Math.max(
          0,
          ...state.progressItems
            .filter((item) => item.track === track && !item.archivedAt)
            .map((item) => item.order)
        ) + 1,
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      progressItems: [...prev.progressItems, created],
    }));
    return { ok: true, item: created };
  };

  const updateProgressItem = (
    itemId: string,
    patch: Partial<Pick<ProgressAssessmentItem, 'name' | 'levels' | 'order'>>
  ) => {
    const target = state.progressItems.find(
      (item) => item.id === itemId && !item.archivedAt
    );
    if (!target) return { ok: false, error: 'Item tidak ditemukan.' };
    if (!canManageProgressTrack(target.track)) {
      return { ok: false, error: 'Anda tidak berwenang mengubah item ini.' };
    }
    const nextName = patch.name?.trim() ?? target.name;
    if (!nextName) {
      return { ok: false, error: 'Nama item wajib diisi.' };
    }
    const nextLevels =
      patch.levels?.map((level) => level.trim()).filter(Boolean) ??
      target.levels;
    if (nextLevels.length < 2) {
      return {
        ok: false,
        error: 'Minimal 2 level penilaian (pisahkan dengan koma).',
      };
    }
    setState((prev) => ({
      ...prev,
      progressItems: prev.progressItems.map((item) =>
        item.id === itemId
          ? {
              ...item,
              name: nextName,
              levels: nextLevels,
              order: patch.order ?? item.order,
              updatedAt: new Date().toISOString(),
            }
          : item
      ),
    }));
    return { ok: true };
  };

  const deleteProgressItem = (itemId: string) => {
    const target = state.progressItems.find(
      (item) => item.id === itemId && !item.archivedAt
    );
    if (!target) return { ok: false, error: 'Item tidak ditemukan.' };
    if (!canManageProgressTrack(target.track)) {
      return { ok: false, error: 'Anda tidak berwenang menghapus item ini.' };
    }
    const archivedAt = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      progressItems: prev.progressItems.map((item) =>
        item.id === itemId ? { ...item, archivedAt, updatedAt: archivedAt } : item
      ),
    }));
    return { ok: true };
  };

  const restoreProgressItem = (itemId: string) => {
    const target = state.progressItems.find(
      (item) => item.id === itemId && item.archivedAt
    );
    if (!target) return { ok: false, error: 'Item arsip tidak ditemukan.' };
    if (!canManageProgressTrack(target.track)) {
      return { ok: false, error: 'Anda tidak berwenang memulihkan item ini.' };
    }
    const updatedAt = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      progressItems: prev.progressItems.map((item) =>
        item.id === itemId
          ? {
              ...item,
              archivedAt: undefined,
              order:
                Math.max(
                  0,
                  ...prev.progressItems
                    .filter(
                      (activeItem) =>
                        activeItem.track === item.track &&
                        !activeItem.archivedAt &&
                        activeItem.id !== itemId
                    )
                    .map((activeItem) => activeItem.order)
                ) + 1,
              updatedAt,
            }
          : item
      ),
    }));
    return { ok: true };
  };

  const setProgressScore = (
    studentId: string,
    itemId: string,
    level: string | null,
    periodId?: string
  ) => {
    const item = state.progressItems.find(
      (entry) => entry.id === itemId && !entry.archivedAt
    );
    if (!item || !canScoreProgressTrack(item.track)) return;
    setState((prev) => {
      const targetPeriod = periodId ?? prev.activePeriodId;
      return mutateAssessmentRecord(prev, studentId, targetPeriod, (rec) => {
        const nextScores = { ...(rec.progressScores ?? {}) };
        if (level === null) {
          delete nextScores[itemId];
        } else {
          nextScores[itemId] = level;
        }
        return {
          ...rec,
          progressScores: nextScores,
          progressScoreUpdatedAt: {
            ...(rec.progressScoreUpdatedAt ?? {}),
            [itemId]: new Date().toISOString(),
          },
        };
      });
    });
  };

  const canManagePaiProgress =
    state.session?.role === 'admin' || state.session?.role === 'guru_pai';

  const addPaiItem: AppStateContextValue['addPaiItem'] = (input) => {
    if (!canManagePaiProgress) {
      return { ok: false, error: 'Anda tidak berwenang mengelola item hafalan.' };
    }
    if (!input.name.trim()) return { ok: false, error: 'Nama item wajib diisi.' };
    const created: PaiProgressItem = {
      id: `pai-item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: input.category,
      name: input.name.trim(),
      description: input.description?.trim() || undefined,
      order:
        input.order ??
        state.paiItems.filter(
          (item) => !item.archivedAt && item.category === input.category
        ).length + 1,
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, paiItems: [...prev.paiItems, created] }));
    return { ok: true, item: created };
  };

  const updatePaiItem: AppStateContextValue['updatePaiItem'] = (itemId, patch) => {
    if (!canManagePaiProgress) {
      return { ok: false, error: 'Anda tidak berwenang mengubah item hafalan.' };
    }
    if (patch.name !== undefined && !patch.name.trim()) {
      return { ok: false, error: 'Nama item wajib diisi.' };
    }
    setState((prev) => ({
      ...prev,
      paiItems: prev.paiItems.map((item) =>
        item.id === itemId
          ? {
              ...item,
              ...patch,
              name: patch.name?.trim() ?? item.name,
              description:
                patch.description === undefined
                  ? item.description
                  : patch.description?.trim() || undefined,
              updatedAt: new Date().toISOString(),
            }
          : item
      ),
    }));
    return { ok: true };
  };

  const archivePaiItem: AppStateContextValue['archivePaiItem'] = (itemId) => {
    if (!canManagePaiProgress) {
      return { ok: false, error: 'Anda tidak berwenang menghapus item hafalan.' };
    }
    // Soft delete: penilaian lama tetap tersimpan pada `paiAssessments`.
    const updatedAt = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      paiItems: prev.paiItems.map((item) =>
        item.id === itemId
          ? { ...item, archivedAt: updatedAt, updatedAt }
          : item
      ),
    }));
    return { ok: true };
  };

  const savePaiPackage: AppStateContextValue['savePaiPackage'] = (input) => {
    if (!canManagePaiProgress) {
      return { ok: false, error: 'Anda tidak berwenang mengelola paket hafalan.' };
    }
    if (!input.name.trim()) return { ok: false, error: 'Nama paket wajib diisi.' };
    const itemIds = Array.from(new Set(input.itemIds));
    const packageId =
      input.id ?? `pai-package-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const updatedAt = new Date().toISOString();
    const nextPackage: PaiProgressPackage = {
      id: packageId,
      name: input.name.trim(),
      className: normalizeClassName(input.className) || 'all',
      periodId: input.periodId || 'all',
      itemIds,
      order: input.order ?? state.paiPackages.length + 1,
      updatedAt,
    };
    setState((prev) => ({
      ...prev,
      paiPackages: prev.paiPackages.some((pkg) => pkg.id === packageId)
        ? prev.paiPackages.map((pkg) => (pkg.id === packageId ? nextPackage : pkg))
        : [...prev.paiPackages, nextPackage],
    }));
    return { ok: true, packageId };
  };

  const archivePaiPackage: AppStateContextValue['archivePaiPackage'] = (
    packageId
  ) => {
    if (!canManagePaiProgress) {
      return { ok: false, error: 'Anda tidak berwenang menghapus paket hafalan.' };
    }
    const updatedAt = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      paiPackages: prev.paiPackages.map((pkg) =>
        pkg.id === packageId
          ? { ...pkg, archivedAt: updatedAt, updatedAt }
          : pkg
      ),
    }));
    return { ok: true };
  };

  const setPaiStudentOverride: AppStateContextValue['setPaiStudentOverride'] = (
    studentId,
    periodId,
    addedItemIds,
    removedItemIds
  ) => {
    if (!canManagePaiProgress) {
      return { ok: false, error: 'Anda tidak berwenang menyesuaikan daftar siswa.' };
    }
    if (!state.students.some((student) => student.id === studentId)) {
      return { ok: false, error: 'Siswa tidak ditemukan.' };
    }
    const removed = new Set(removedItemIds);
    const nextOverride: PaiStudentOverride = {
      studentId,
      periodId,
      addedItemIds: Array.from(new Set(addedItemIds)).filter((id) => !removed.has(id)),
      removedItemIds: Array.from(removed),
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      paiStudentOverrides: prev.paiStudentOverrides.some(
        (entry) => entry.studentId === studentId && entry.periodId === periodId
      )
        ? prev.paiStudentOverrides.map((entry) =>
            entry.studentId === studentId && entry.periodId === periodId
              ? nextOverride
              : entry
          )
        : [...prev.paiStudentOverrides, nextOverride],
    }));
    return { ok: true };
  };

  const setPaiStatus: AppStateContextValue['setPaiStatus'] = (
    studentId,
    itemId,
    status,
    periodId
  ) => {
    if (!canManagePaiProgress) {
      return { ok: false, error: 'Anda tidak berwenang menilai hafalan.' };
    }
    const item = state.paiItems.find((entry) => entry.id === itemId && !entry.archivedAt);
    if (!item) return { ok: false, error: 'Item hafalan tidak ditemukan.' };
    const targetPeriod = periodId ?? state.activePeriodId;
    setState((prev) => {
      const index = prev.paiAssessments.findIndex(
        (entry) => entry.studentId === studentId && entry.periodId === targetPeriod
      );
      const assessments = [...prev.paiAssessments];
      const base: PaiAssessmentRecord =
        index >= 0
          ? assessments[index]
          : { studentId, periodId: targetPeriod, statuses: {} };
      const statuses = { ...(base.statuses ?? {}) };
      if (status === null) {
        delete statuses[itemId];
      } else {
        statuses[itemId] = status;
      }
      assessments[index >= 0 ? index : assessments.length] = {
        ...base,
        statuses,
        statusUpdatedAt: {
          ...(base.statusUpdatedAt ?? {}),
          [itemId]: new Date().toISOString(),
        },
        updatedAt: new Date().toISOString(),
      };
      return { ...prev, paiAssessments: assessments };
    });
    return { ok: true };
  };

  const addStudent = (student: Omit<Student, 'id'>): Student => {
    const normalizedClass = normalizeClassName(student.className) || '4A';
    const created = normalizeStudentAvatar(
      {
        ...student,
        className: normalizedClass,
        id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      },
      state.students.length
    );
    setState((prev) => ({
      ...prev,
      classNames: naturalSortClasses([
        ...(prev.classNames ?? []),
        ...prev.students.map((s) => s.className),
        normalizedClass,
      ]),
      students: [...prev.students, created],
    }));
    return created;
  };

  const addClassName = (className: string): string => {
    const normalized = normalizeClassName(className);
    if (!normalized) return '';
    setState((prev) => ({
      ...prev,
      classNames: naturalSortClasses([
        ...(prev.classNames ?? []),
        ...prev.students.map((s) => s.className),
        normalized,
      ]),
    }));
    return normalized;
  };

  const deleteClassName = (className: string) => {
    if (state.session?.role !== 'admin') {
      return { ok: false, error: 'Hanya Admin Sekolah yang dapat menghapus kelas.' };
    }
    const normalized = normalizeClassName(className);
    if (!normalized || !availableClasses.includes(normalized)) {
      return { ok: false, error: 'Kelas tidak ditemukan.' };
    }
    if (state.students.some((student) => student.className === normalized)) {
      return {
        ok: false,
        error: 'Pindahkan atau hapus semua siswa, termasuk siswa arsip, sebelum menghapus kelas.',
      };
    }

    setState((prev) => {
      const nextClassNames = (prev.classNames ?? []).filter(
        (existing) => existing !== normalized
      );
      const remainingClasses = naturalSortClasses([
        ...nextClassNames,
        ...prev.students
          .filter((student) => !student.archivedAt)
          .map((student) => student.className),
      ]);
      const assignedClass = prev.accounts.find(
        (account) => account.id === prev.session?.userId
      )?.assignedClass;
      const nextSession =
        prev.session?.activeHomeroomClass === normalized
          ? {
              ...prev.session,
              activeHomeroomClass:
                assignedClass && remainingClasses.includes(assignedClass)
                  ? assignedClass
                  : remainingClasses[0] ?? null,
            }
          : prev.session;
      return {
        ...prev,
        classNames: nextClassNames,
        session: nextSession,
      };
    });
    return { ok: true };
  };

  const importStudentsAndClasses = (payload: {
    students: ParsedStudentRow[];
    classNames: string[];
    mode: ExcelImportMode;
  }) => {
    const { students: rows, classNames: importedClasses, mode } = payload;
    let addedStudents = 0;
    let updatedStudents = 0;
    const primaryImportedClass =
      rows[0]?.className ?? importedClasses[0] ?? null;

    const existingMapByNis = new Map(
      state.students.map((s) => [s.nis.trim().toLowerCase(), s])
    );

    if (mode === 'replace') {
      const stamp = Date.now();
      const importedNis = new Set(
        rows.map((row) => row.nis.trim().toLowerCase())
      );
      const archivedNotImported = state.students.filter(
        (student) =>
          student.archivedAt &&
          !importedNis.has(student.nis.trim().toLowerCase())
      );
      const nextStudents: Student[] = [
        ...rows.map((row, idx) => {
          const existing = existingMapByNis.get(
            row.nis.trim().toLowerCase()
          );
          if (existing) {
            updatedStudents += 1;
            return {
              ...normalizeStudentAvatar(
                { ...existing, gender: row.gender },
                idx
              ),
              nis: row.nis,
              name: row.name,
              nickname: row.nickname,
              className: row.className,
              gender: row.gender,
              pin: row.pin,
              hobby: row.hobby,
              quote: row.quote,
            };
          }
          addedStudents += 1;
          return {
            id: `s-${stamp}-${idx}`,
            nis: row.nis,
            name: row.name,
            nickname: row.nickname,
            className: row.className,
            gender: row.gender,
            avatarUrl: getDefaultStudentAvatar(row.gender, idx),
            pin: row.pin,
            hobby: row.hobby,
            quote: row.quote,
          };
        }),
        ...archivedNotImported,
      ];

      const nextClasses = naturalSortClasses([
        ...importedClasses,
        ...nextStudents.map((s) => s.className),
      ]);

      setState((prev) => {
        const validChildId =
          prev.session?.activeChildId &&
          nextStudents.some(
            (s) => s.id === prev.session?.activeChildId && !s.archivedAt
          )
            ? prev.session.activeChildId
            : nextStudents.find((student) => !student.archivedAt)?.id ?? null;

        const nextHomeroomClass =
          prev.session?.role === 'guru_kelas'
            ? primaryImportedClass ?? nextClasses[0] ?? null
            : prev.session?.activeHomeroomClass ?? null;

        return {
          ...prev,
          classNames: nextClasses,
          students: nextStudents,
          session: prev.session
            ? {
                ...prev.session,
                activeChildId: validChildId,
                activeHomeroomClass: nextHomeroomClass,
              }
            : null,
        };
      });

      return {
        addedStudents,
        updatedStudents,
        totalClasses: nextClasses.length,
        primaryImportedClass,
      };
    }

    // Mode: merge (tambah baru & perbarui jika NIS sama)
    const stamp = Date.now();
    const nextStudents = [...state.students];
    const indexByNis = new Map<string, number>();
    nextStudents.forEach((s, idx) => {
      indexByNis.set(s.nis.trim().toLowerCase(), idx);
    });

    rows.forEach((row, idx) => {
      const nisKey = row.nis.trim().toLowerCase();
      const existingIdx = indexByNis.get(nisKey);
      if (existingIdx !== undefined) {
        updatedStudents += 1;
        nextStudents[existingIdx] = normalizeStudentAvatar({
          ...nextStudents[existingIdx],
          nis: row.nis,
          name: row.name,
          nickname: row.nickname,
          className: row.className,
          gender: row.gender,
          pin: row.pin,
          hobby: row.hobby,
          quote: row.quote,
        }, idx);
      } else {
        addedStudents += 1;
        const created: Student = {
          id: `s-${stamp}-${idx}`,
          nis: row.nis,
          name: row.name,
          nickname: row.nickname,
          className: row.className,
          gender: row.gender,
          avatarUrl: getDefaultStudentAvatar(row.gender, nextStudents.length),
          pin: row.pin,
          hobby: row.hobby,
          quote: row.quote,
        };
        indexByNis.set(nisKey, nextStudents.length);
        nextStudents.push(created);
      }
    });

    const nextClasses = naturalSortClasses([
      ...(state.classNames ?? []),
      ...importedClasses,
      ...nextStudents.map((s) => s.className),
    ]);

    setState((prev) => {
      let nextHomeroomClass = prev.session?.activeHomeroomClass ?? null;
      if (prev.session?.role === 'guru_kelas' && primaryImportedClass) {
        const currentTarget =
          prev.session.activeHomeroomClass ??
          currentUser?.assignedClass ??
          '4A';
        const importedContainsCurrent = rows.some(
          (r) => r.className === currentTarget
        );
        if (!importedContainsCurrent) {
          nextHomeroomClass = primaryImportedClass;
        }
      }

      return {
        ...prev,
        classNames: nextClasses,
        students: nextStudents,
        session: prev.session
          ? {
              ...prev.session,
              activeHomeroomClass: nextHomeroomClass,
            }
          : null,
      };
    });

    return {
      addedStudents,
      updatedStudents,
      totalClasses: nextClasses.length,
      primaryImportedClass,
    };
  };

  const resetDemoData = () => {
    const fresh = createInitialAppState();
    stateRef.current = fresh;
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage errors
    }
    // Reset adalah tindakan sengaja: langsung timpa cloud agar data demo lama
    // tidak tergabung kembali lewat mekanisme merge penilaian.
    lastCloudJsonRef.current = '';
    pushLocalState();
  };

  const getStudentCalculation = (
    studentId: string,
    periodId?: string,
    viewerRole?: RoleId
  ): StudentOverallCalculationResult => {
    return calculateStudentOverallResult(state, studentId, periodId, viewerRole);
  };

  const getAspectCalculation = (
    studentId: string,
    aspectId: string,
    periodId?: string,
    viewerRole?: RoleId
  ): AspectCalculationResult | null => {
    const aspect = MASTER_ASPECTS.find((a) => a.id === aspectId);
    if (!aspect) return null;
    return calculateAspectResult(
      aspect,
      state,
      studentId,
      periodId ?? state.activePeriodId,
      viewerRole ?? state.session?.role ?? 'guru_kelas'
    );
  };

  const computeAspectAverage = (
    studentId: string,
    aspectId: string,
    periodId?: string
  ): number | null => {
    return getAspectCalculation(studentId, aspectId, periodId)?.numericScore ?? null;
  };

  const computeStudentWeightedScore = (
    studentId: string,
    periodId?: string
  ): number | null => {
    return getStudentCalculation(studentId, periodId).numericScore;
  };

  return (
    <AppStateContext.Provider
      value={{
        state,
        cloudSyncStatus,
        currentUser,
        currentStudentUser,
        activeChild,
        linkedChildren,
        activePeriod,
        availableClasses,
        activeHomeroomClass,
        scopedStudents,
        totalWeight,
        loginAsAccount,
        loginAsStudent,
        impersonateUser,
        returnToAdmin,
        logout,
        switchActiveChild,
        setActiveHomeroomClass,
        setActivePeriod,
        updatePeriodMeta,
        updateAspectWeights,
        updateIndicatorWeights,
        updateEvaluatorWeights,
        applyPresetEvaluatorWeights,
        setEvaluatorScore,
        batchSetIndicatorScoreForClass,
        setTeacherNote,
        setBkNotes,
        setStudentSelfScore,
        setStudentAspectSelfScore,
        setStudentReflection,
        setSlcMood,
        saveParentSignOff,
        isReportLocked,
        getReportLockInfo,
        togglePublishReport,
        updateStudentPin,
        updateStudentProfile,
        updateTeacherProfile,
        updateSchoolProfile,
        updateStudent,
        archiveStudent,
        restoreStudent,
        deleteStudentPermanently,
        addStudent,
        createAccount,
        updateAccount,
        generateCredentialPackage,
        generateCredentialPackages,
        generateStudentPins,
        generateAccountPasswords,
        deleteAccount,
        assignAccountAspects,
        assignStudentAspects,
        assignRoleAspects,
        clearRoleAspectAssignment,
        clearAccountAspectAssignment,
        clearStudentAspectAssignment,
        addProgressItem,
        updateProgressItem,
        deleteProgressItem,
        restoreProgressItem,
        setProgressScore,
        canManagePaiProgress,
        addPaiItem,
        updatePaiItem,
        archivePaiItem,
        savePaiPackage,
        archivePaiPackage,
        setPaiStudentOverride,
        setPaiStatus,
        addClassName,
        deleteClassName,
        importStudentsAndClasses,
        resetDemoData,
        computeStudentWeightedScore,
        computeAspectAverage,
        getStudentCalculation,
        getAspectCalculation,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
};

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used inside AppStateProvider');
  }
  return ctx;
}
