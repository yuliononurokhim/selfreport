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
  MASTER_ASPECTS,
  createDefaultEvaluatorWeights,
  createDefaultIndicatorWeights,
  createInitialAppState,
} from '../data/seedData';
import {
  AccountDraft,
  AdultEvaluatorRole,
  AppState,
  CredentialPackageInput,
  CredentialPackageResult,
  EvaluatorWeightMap,
  ExcelImportMode,
  ParentSignOff,
  ProgressAssessmentItem,
  ProgressTrack,
  PublishedReportLock,
  RatingLevel,
  RoleId,
  Student,
  StudentMood,
  StudentReflection,
  TrimesterPeriod,
  UserAccount,
} from '../types/slc';
import {
  AspectCalculationResult,
  StudentOverallCalculationResult,
  calculateAspectResult,
  calculateStudentOverallResult,
} from '../utils/calculationEngine';
import {
  ParsedStudentRow,
  STUDENT_AVATAR_POOL,
  naturalSortClasses,
  normalizeClassName,
} from '../utils/excelImport';
import { buildAccountFromDraft, getLinkedStudentsForAccount } from '../utils/accountUtils';
import {
  filterIndicatorsByAssignment,
  normalizeAspectIds,
} from '../utils/assignmentUtils';
import {
  CloudSyncStatus,
  classifyCloudError,
  stableStringify,
  subscribeCloudState,
  toCloudPayload,
  writeCloudState,
} from '../lib/firebaseStateSync';

const STORAGE_KEY = 'slc_sd_app_state_v3';
const LOCAL_UPDATED_AT_KEY = 'slc_sd_app_state_v3_cloud_updated_at';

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
  loginAsDemoRole: (userId: string) => void;
  loginAsStudent: (studentId: string) => void;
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
  updateStudentPin: (studentId: string, newPin: string) => void;
  updateStudentProfile: (
    studentId: string,
    patch: Partial<Pick<Student, 'avatarUrl' | 'nickname' | 'hobby' | 'quote' | 'bannerTheme'>>
  ) => void;
  addStudent: (student: Omit<Student, 'id'>) => Student;
  createAccount: (draft: AccountDraft) => {
    account?: UserAccount;
    error?: string;
  };
  generateCredentialPackage: (
    input: CredentialPackageInput
  ) => CredentialPackageResult;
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
  setProgressScore: (
    studentId: string,
    itemId: string,
    level: string | null,
    periodId?: string
  ) => void;
  addClassName: (className: string) => string;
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
  const mergedClasses = naturalSortClasses([
    ...(parsed.classNames ?? []),
    ...parsed.students.map((s) => s.className),
  ]);
  const initial = createInitialAppState();
  return {
    ...initial,
    ...parsed,
    accounts: Array.isArray(parsed.accounts) ? parsed.accounts : initial.accounts,
    progressItems: Array.isArray(parsed.progressItems)
      ? parsed.progressItems
      : initial.progressItems,
    classNames: mergedClasses.length > 0 ? mergedClasses : ['2B', '4A'],
    publishedReports: parsed.publishedReports ?? {},
    indicatorWeights: {
      ...createDefaultIndicatorWeights(),
      ...parsed.indicatorWeights,
    },
    evaluatorWeights: {
      ...createDefaultEvaluatorWeights(),
      ...parsed.evaluatorWeights,
    },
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

  const stateRef = useRef(state);
  stateRef.current = state;
  const cloudReadyRef = useRef(false);
  const cloudBlockedRef = useRef(false);
  const applyingRemoteRef = useRef(false);
  const lastCloudJsonRef = useRef('');
  const localUpdatedAtRef = useRef(readLocalUpdatedAt());

  /**
   * Dorong state lokal ke Firebase. `session` tetap per perangkat.
   */
  const pushLocalState = useCallback(() => {
    if (cloudBlockedRef.current) return;
    const payload = toCloudPayload(stateRef.current);
    const json = stableStringify(payload);
    if (json === lastCloudJsonRef.current) return;
    const updatedAt = Date.now();
    localUpdatedAtRef.current = updatedAt;
    writeLocalUpdatedAt(updatedAt);
    lastCloudJsonRef.current = json;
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

        const incomingJson = stableStringify(snapshot.payload);
        const localJson = stableStringify(toCloudPayload(stateRef.current));

        if (incomingJson === localJson) {
          lastCloudJsonRef.current = incomingJson;
          if (snapshot.updatedAt > localUpdatedAtRef.current) {
            localUpdatedAtRef.current = snapshot.updatedAt;
            writeLocalUpdatedAt(snapshot.updatedAt);
          }
          return;
        }

        if (snapshot.updatedAt > localUpdatedAtRef.current) {
          applyingRemoteRef.current = true;
          lastCloudJsonRef.current = incomingJson;
          localUpdatedAtRef.current = snapshot.updatedAt;
          writeLocalUpdatedAt(snapshot.updatedAt);
          setState((prev) => ({
            ...prev,
            ...snapshot.payload,
            // Payload lama mungkin belum berisi akun; pertahankan akun lokal.
            accounts: Array.isArray(snapshot.payload.accounts)
              ? snapshot.payload.accounts
              : prev.accounts,
            session: prev.session,
          }));
        } else {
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
    if (applyingRemoteRef.current) {
      applyingRemoteRef.current = false;
      return;
    }
    const json = stableStringify(toCloudPayload(state));
    if (json === lastCloudJsonRef.current) return;
    const timer = window.setTimeout(pushLocalState, 700);
    return () => window.clearTimeout(timer);
  }, [state, pushLocalState]);

  /**
   * Jaga sesi tetap konsisten saat akun diubah dari perangkat lain:
   * - akun yang dihapus otomatis mengeluarkan sesi pengguna tersebut;
   * - perubahan peran/kelas/anak langsung mengikuti data akun terbaru.
   */
  useEffect(() => {
    setState((prev) => {
      const session = prev.session;
      if (!session) return prev;

      if (session.role === 'siswa') {
        if (prev.students.some((student) => student.id === session.userId)) {
          return prev;
        }
        return { ...prev, session: null };
      }

      const account = prev.accounts.find((item) => item.id === session.userId);
      if (!account) return { ...prev, session: null };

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
      if (
        account.role === 'guru_kelas' &&
        account.assignedClass &&
        nextSession.activeHomeroomClass !== account.assignedClass
      ) {
        nextSession = {
          ...nextSession,
          activeHomeroomClass: account.assignedClass,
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
  ]);

  const currentUser = useMemo<UserAccount | null>(() => {
    if (!state.session || state.session.role === 'siswa') return null;
    return state.accounts.find((u) => u.id === state.session?.userId) ?? null;
  }, [state.session, state.accounts]);

  const currentStudentUser = useMemo<Student | null>(() => {
    if (!state.session || state.session.role !== 'siswa') return null;
    return state.students.find((s) => s.id === state.session?.userId) ?? null;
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
      ...state.students.map((s) => s.className),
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
      return state.students.filter((s) => s.className === activeHomeroomClass);
    }
    if (role === 'orang_tua') {
      return linkedChildren;
    }
    if (role === 'siswa' && currentStudentUser) {
      return [currentStudentUser];
    }
    return state.students;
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

  const loginAsDemoRole = (userId: string) => {
    const account = state.accounts.find((u) => u.id === userId);
    if (!account) return;
    const accountChildren =
      account.role === 'orang_tua'
        ? getLinkedStudentsForAccount(account, state.students)
        : [];
    const defaultChildId = accountChildren[0]?.id ?? null;
    setState((prev) => ({
      ...prev,
      session: {
        role: account.role,
        userId: account.id,
        activeChildId: defaultChildId,
        activeHomeroomClass:
          account.role === 'guru_kelas'
            ? account.assignedClass ?? null
            : null,
      },
    }));
  };

  const loginAsStudent = (studentId: string) => {
    const student = state.students.find((s) => s.id === studentId);
    if (!student) return;
    setState((prev) => ({
      ...prev,
      session: {
        role: 'siswa',
        userId: student.id,
        activeChildId: student.id,
      },
    }));
  };

  const logout = () => {
    setState((prev) => ({
      ...prev,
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
    if (!account.assignedAspectIds?.length) return true;
    const indicatorAspectId = MASTER_ASPECTS.find((aspect) =>
      aspect.indicators.some((indicator) => indicator.code === indicatorCode)
    )?.id;
    if (!indicatorAspectId) return false;
    return account.assignedAspectIds.includes(indicatorAspectId);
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
        const currentRoleMap = { ...(rec.evaluatorScores[evaluator] ?? {}) };
        if (level === null) {
          delete currentRoleMap[indicatorCode];
        } else {
          currentRoleMap[indicatorCode] = level;
        }
        return {
          ...rec,
          evaluatorScores: {
            ...rec.evaluatorScores,
            [evaluator]: currentRoleMap,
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
        nextState = mutateAssessmentRecord(nextState, student.id, targetPeriod, (rec) => ({
          ...rec,
          evaluatorScores: {
            ...rec.evaluatorScores,
            [evaluator]: {
              ...(rec.evaluatorScores[evaluator] ?? {}),
              [indicatorCode]: level,
            },
          },
        }));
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
    if (sanitized.length !== 4) return;
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? { ...s, pin: sanitized } : s
      ),
    }));
  };

  const updateStudentProfile = (
    studentId: string,
    patch: Partial<Pick<Student, 'avatarUrl' | 'nickname' | 'hobby' | 'quote' | 'bannerTheme'>>
  ) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? { ...s, ...patch } : s
      ),
    }));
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
            state.students.some((student) => student.id === id)
          )
        : undefined;
    const linkedNis =
      draft.role === 'orang_tua'
        ? Array.from(
            new Set([
              ...(draft.linkedStudentNis ?? []).filter((nis) =>
                state.students.some((student) => student.nis === nis)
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
    const created = buildAccountFromDraft(sanitized, state.students);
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
   * Buat/perbarui satu paket kredensial untuk NIS yang sama:
   * - akun anak memakai NIS + PIN 4 digit (PIN disimpan di data siswa);
   * - akun orang tua memakai email + kata sandi dan terhubung lewat NIS.
   * Satu aksi, satu kartu, langsung tersinkron lewat mekanisme cloud yang ada.
   */
  const generateCredentialPackage = (
    input: CredentialPackageInput
  ): CredentialPackageResult => {
    if (state.session?.role !== 'admin') {
      return { error: 'Hanya Admin Sekolah yang dapat membuat kredensial.' };
    }

    const nis = input.nis.trim();
    if (!nis) return { error: 'NIS wajib diisi.' };
    const student = state.students.find(
      (item) => item.nis.trim().toLowerCase() === nis.toLowerCase()
    );
    if (!student) {
      return { error: `Siswa dengan NIS ${nis} tidak ditemukan.` };
    }

    const parentName = input.parentName.trim();
    if (!parentName) return { error: 'Nama orang tua/wali wajib diisi.' };

    const parentEmail = input.parentEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) {
      return { error: 'Format email orang tua tidak valid.' };
    }

    const parentPassword = input.parentPassword;
    if (parentPassword.trim().length < 6) {
      return { error: 'Kata sandi orang tua minimal 6 karakter.' };
    }

    const childPin = input.childPin.trim();
    if (!/^\d{4}$/.test(childPin)) {
      return { error: 'PIN anak harus terdiri dari 4 digit angka.' };
    }

    const existing =
      state.accounts.find(
        (account) =>
          account.id === input.parentAccountId && account.role === 'orang_tua'
      ) ??
      state.accounts.find(
        (account) =>
          account.role === 'orang_tua' &&
          (account.linkedStudentNis?.includes(student.nis) ||
            account.linkedStudentIds?.includes(student.id))
      ) ??
      (student.parentId
        ? state.accounts.find(
            (account) =>
              account.id === student.parentId && account.role === 'orang_tua'
          )
        : undefined);

    const duplicatedEmail = state.accounts.some(
      (account) =>
        account.id !== existing?.id &&
        account.id !== input.parentAccountId &&
        account.email.trim().toLowerCase() === parentEmail
    );
    if (duplicatedEmail) {
      return { error: 'Email orang tua sudah digunakan oleh akun lain.' };
    }

    const linkedStudentIds = Array.from(
      new Set([...(existing?.linkedStudentIds ?? []), student.id])
    );
    const linkedStudentNis = Array.from(
      new Set([...(existing?.linkedStudentNis ?? []), student.nis])
    );

    const draft: AccountDraft = {
      name: parentName,
      email: parentEmail,
      password: parentPassword,
      role: 'orang_tua',
      linkedStudentIds,
      linkedStudentNis,
    };
    const parentAccount = buildAccountFromDraft(
      draft,
      state.students,
      existing?.id
    );
    const updatedStudent: Student = {
      ...student,
      pin: childPin,
      parentId: parentAccount.id,
    };

    setState((prev) => ({
      ...prev,
      accounts: existing
        ? prev.accounts.map((account) =>
            account.id === parentAccount.id ? parentAccount : account
          )
        : [...prev.accounts, parentAccount],
      students: prev.students.map((item) =>
        item.id === student.id
          ? { ...item, pin: childPin, parentId: parentAccount.id }
          : item
      ),
    }));

    return {
      student: updatedStudent,
      parentAccount,
      created: !existing,
    };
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

    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((account) => account.id !== accountId),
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
          ? { ...account, assignedAspectIds: normalized }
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
          ? { ...student, assignedAspectIds: normalized }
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
        state.progressItems.filter((item) => item.track === track).length + 1,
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
    const target = state.progressItems.find((item) => item.id === itemId);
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
            }
          : item
      ),
    }));
    return { ok: true };
  };

  const deleteProgressItem = (itemId: string) => {
    const target = state.progressItems.find((item) => item.id === itemId);
    if (!target) return { ok: false, error: 'Item tidak ditemukan.' };
    if (!canManageProgressTrack(target.track)) {
      return { ok: false, error: 'Anda tidak berwenang menghapus item ini.' };
    }
    setState((prev) => ({
      ...prev,
      progressItems: prev.progressItems.filter((item) => item.id !== itemId),
      assessments: prev.assessments.map((record) => {
        if (!record.progressScores?.[itemId]) return record;
        const nextScores = { ...record.progressScores };
        delete nextScores[itemId];
        return { ...record, progressScores: nextScores };
      }),
    }));
    return { ok: true };
  };

  const setProgressScore = (
    studentId: string,
    itemId: string,
    level: string | null,
    periodId?: string
  ) => {
    const item = state.progressItems.find((entry) => entry.id === itemId);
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
        return { ...rec, progressScores: nextScores };
      });
    });
  };

  const addStudent = (student: Omit<Student, 'id'>): Student => {
    const normalizedClass = normalizeClassName(student.className) || '4A';
    const created: Student = {
      ...student,
      className: normalizedClass,
      id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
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
      const nextStudents: Student[] = rows.map((row, idx) => {
        const existing = existingMapByNis.get(row.nis.trim().toLowerCase());
        if (existing) {
          updatedStudents += 1;
          return {
            ...existing,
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
          avatarUrl: STUDENT_AVATAR_POOL[idx % STUDENT_AVATAR_POOL.length],
          pin: row.pin,
          hobby: row.hobby,
          quote: row.quote,
        };
      });

      const nextClasses = naturalSortClasses([
        ...importedClasses,
        ...nextStudents.map((s) => s.className),
      ]);

      setState((prev) => {
        const validChildId =
          prev.session?.activeChildId &&
          nextStudents.some((s) => s.id === prev.session?.activeChildId)
            ? prev.session.activeChildId
            : nextStudents[0]?.id ?? null;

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
        nextStudents[existingIdx] = {
          ...nextStudents[existingIdx],
          nis: row.nis,
          name: row.name,
          nickname: row.nickname,
          className: row.className,
          gender: row.gender,
          pin: row.pin,
          hobby: row.hobby,
          quote: row.quote,
        };
      } else {
        addedStudents += 1;
        const created: Student = {
          id: `s-${stamp}-${idx}`,
          nis: row.nis,
          name: row.name,
          nickname: row.nickname,
          className: row.className,
          gender: row.gender,
          avatarUrl:
            STUDENT_AVATAR_POOL[nextStudents.length % STUDENT_AVATAR_POOL.length],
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
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage errors
    }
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
        loginAsDemoRole,
        loginAsStudent,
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
        addStudent,
        createAccount,
        updateAccount,
        generateCredentialPackage,
        deleteAccount,
        assignAccountAspects,
        assignStudentAspects,
        addProgressItem,
        updateProgressItem,
        deleteProgressItem,
        setProgressScore,
        addClassName,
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
