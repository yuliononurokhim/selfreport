import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEMO_USERS,
  MASTER_ASPECTS,
  createDefaultEvaluatorWeights,
  createDefaultIndicatorWeights,
  createInitialAppState,
} from '../data/seedData';
import {
  AdultEvaluatorRole,
  AppState,
  EvaluatorWeightMap,
  ExcelImportMode,
  ParentSignOff,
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

const STORAGE_KEY = 'slc_sd_app_state_v3';

interface AppStateContextValue {
  state: AppState;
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

function loadStateFromStorage(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialAppState();
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.version !== 3 ||
      !parsed.students ||
      !parsed.aspectWeights ||
      !parsed.evaluatorWeights ||
      !parsed.indicatorWeights
    ) {
      return createInitialAppState();
    }
    const mergedClasses = naturalSortClasses([
      ...(parsed.classNames ?? []),
      ...parsed.students.map((s) => s.className),
    ]);
    return {
      ...createInitialAppState(),
      ...parsed,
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
  } catch {
    return createInitialAppState();
  }
}

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => loadStateFromStorage());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [state]);

  const currentUser = useMemo<UserAccount | null>(() => {
    if (!state.session || state.session.role === 'siswa') return null;
    return DEMO_USERS.find((u) => u.id === state.session?.userId) ?? null;
  }, [state.session]);

  const currentStudentUser = useMemo<Student | null>(() => {
    if (!state.session || state.session.role !== 'siswa') return null;
    return state.students.find((s) => s.id === state.session?.userId) ?? null;
  }, [state.session, state.students]);

  const linkedChildren = useMemo<Student[]>(() => {
    if (!currentUser || currentUser.role !== 'orang_tua') return [];
    const ids = currentUser.linkedStudentIds ?? [];
    return state.students.filter((s) => ids.includes(s.id) || s.parentId === currentUser.id);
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
    const account = DEMO_USERS.find((u) => u.id === userId);
    if (!account) return;
    const defaultChildId =
      account.role === 'orang_tua' && account.linkedStudentIds?.length
        ? account.linkedStudentIds[0]
        : null;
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

  const setEvaluatorScore = (
    studentId: string,
    evaluator: AdultEvaluatorRole,
    indicatorCode: string,
    level: RatingLevel | null,
    periodId?: string
  ) => {
    setState((prev) => {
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
