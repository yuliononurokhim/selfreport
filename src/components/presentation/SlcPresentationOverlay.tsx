import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BookHeart,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  Lightbulb,
  MessageCircle,
  PenTool,
  Printer,
  Smile,
  Sparkles,
  Star,
  Target,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import {
  ADULT_EVALUATORS,
  MASTER_ASPECTS,
  RATING_SCORE_MAP,
  STUDENT_MOOD_OPTIONS,
} from '../../data/seedData';
import {
  PaiProgressCategory,
  PaiProgressStatus,
  ProgressAssessmentItem,
} from '../../types/slc';
import { getPredicateBadgeStyle } from '../../utils/calculationEngine';
import {
  getPaiEffectiveItems,
  getPaiStatus,
  legacyLevelToPaiStatus,
  PAI_CATEGORY_LABELS,
} from '../../utils/paiProgressUtils';
import { formatDisplayScore, formatScaleScore } from '../../utils/scoreDisplay';
import { getStudentTheme } from '../../utils/imageUpload';
import {
  PresentationCopyKey,
  PresentationLanguage,
  presentationLocale,
  readPresentationLanguage,
  savePresentationLanguage,
  tf,
  tp,
  translateAspect,
  translateEvaluator,
  translateIndicatorName,
  translateMood,
  translatePeriodLabel,
  translatePredicate,
} from '../../utils/presentationI18n';
import { SNAPPY_EASE, SPRING_TACTILE } from '../MotionPrimitives';
import { SchoolLogo } from '../SchoolLogo';
import { StudentAvatar } from '../StudentAvatar';
import { PillarDatum, SlcChartSvg } from './SlcChartSvg';

interface PresentationPaiItem {
  id: string;
  name: string;
  order: number;
  status: PaiProgressStatus | null;
  archived?: boolean;
}

const PAI_CATEGORY_ORDER: PaiProgressCategory[] = [
  'hafalan_surat',
  'doa_harian',
];

const PAI_STATUS_TEXT: Record<
  PaiProgressStatus,
  Record<PresentationLanguage, string>
> = {
  hafal: { id: 'Hafal', en: 'Memorized' },
  lancar: { id: 'Lancar', en: 'Fluent' },
  sedang_hafal: { id: 'Sedang Proses', en: 'In progress' },
  belum_hafal: { id: 'Belum', en: 'Not yet' },
};

function getPaiStatusClass(status: PaiProgressStatus | null): string {
  switch (status) {
    case 'hafal':
      return 'border-emerald-200 bg-emerald-100 text-emerald-900';
    case 'lancar':
      return 'border-sky-200 bg-sky-100 text-sky-900';
    case 'sedang_hafal':
      return 'border-amber-200 bg-amber-100 text-amber-900';
    case 'belum_hafal':
      return 'border-rose-200 bg-rose-100 text-rose-900';
    default:
      return 'border-slate-200 bg-slate-100 text-slate-600';
  }
}

function getMengajiAspect(name: string): 'tahsin' | 'tajwid' | 'tahfidz' | 'lainnya' {
  const normalized = name.toLocaleLowerCase('id');
  if (/tahfidz|tahfiz|hafalan|juz/.test(normalized)) return 'tahfidz';
  if (/tajwid|hukum|mad\b|nun\b/.test(normalized)) return 'tajwid';
  if (/tahsin|makhraj|huruf|kelancaran|tilawah/.test(normalized)) return 'tahsin';
  return 'lainnya';
}

function getMengajiProgressPercent(
  item: ProgressAssessmentItem,
  value?: string
): number {
  if (!value) return 0;
  const levelIndex = item.levels.findIndex(
    (level) => level.toLocaleLowerCase('id') === value.trim().toLocaleLowerCase('id')
  );
  if (levelIndex < 0) return 0;
  if (levelIndex === 0 && /belum|not yet/i.test(value)) return 0;
  return Math.round(((levelIndex + 1) / item.levels.length) * 100);
}

function getMengajiLevelLabel(value: string, language: PresentationLanguage): string {
  const normalized = value.trim().toLocaleLowerCase('id');
  if (language === 'en') {
    if (normalized === 'belum') return 'Not yet';
    if (normalized === 'proses') return 'In progress';
    if (normalized === 'lancar') return 'Fluent';
    if (normalized === 'tuntas') return 'Completed';
  }
  return value;
}

const PILLAR_THEME: Record<
  string,
  { emoji: string; gradient: string }
> = {
  kognitif: { emoji: '🧠', gradient: 'from-sky-500 to-blue-600' },
  afektif: { emoji: '💖', gradient: 'from-rose-500 to-pink-600' },
  psikomotor: { emoji: '🏃', gradient: 'from-emerald-500 to-teal-600' },
  sosial: { emoji: '🤝', gradient: 'from-amber-500 to-orange-600' },
  islamic_literacy: { emoji: '📖', gradient: 'from-teal-500 to-cyan-600' },
  bilingual: { emoji: '🌍', gradient: 'from-indigo-500 to-violet-600' },
  talents: { emoji: '⭐', gradient: 'from-fuchsia-500 to-purple-600' },
  experience: { emoji: '🔍', gradient: 'from-cyan-500 to-sky-600' },
  inklusivitas: { emoji: '🫶', gradient: 'from-orange-500 to-red-500' },
};

const DEFAULT_PILLAR_THEME = {
  emoji: '🌟',
  gradient: 'from-[#1d63f5] to-[#4f46e5]',
};

const PillarScoreBar: React.FC<{
  label: string;
  value: number | null;
  emptyLabel: string;
  tone: 'adult' | 'student';
}> = ({ label, value, emptyLabel, tone }) => {
  const percent =
    value === null ? 0 : Math.max(0, Math.min(100, value));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-700">{label}</span>
        <span className="font-mono text-lg font-extrabold text-slate-900 tabular-nums">
          {formatDisplayScore(value)}
        </span>
      </div>
      <div className="mt-2 h-3 rounded-full bg-slate-100 overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.45, ease: SNAPPY_EASE }}
          className={`h-full rounded-full ${
            tone === 'adult'
              ? 'bg-gradient-to-r from-[#1d63f5] to-[#4f46e5]'
              : 'bg-gradient-to-r from-[#ffb547] to-[#ff8800]'
          }`}
        />
      </div>
      <div className="mt-1.5 text-[10px] font-semibold text-slate-500">
        {value !== null ? `${percent.toFixed(0)}%` : emptyLabel}
      </div>
    </div>
  );
};

interface SlcPresentationOverlayProps {
  initialStudentId: string;
  onClose: () => void;
  onOpenPrint: (studentId: string) => void;
}

export const SlcPresentationOverlay: React.FC<SlcPresentationOverlayProps> = ({
  initialStudentId,
  onClose,
  onOpenPrint,
}) => {
  const {
    state,
    scopedStudents,
    activePeriod,
    setSlcMood,
    saveParentSignOff,
    getStudentCalculation,
  } = useAppState();
  const schoolName = state.schoolProfile.name.trim() || 'Sekolah Dasar';

  const role = state.session?.role ?? 'siswa';
  const [language, setLanguage] = useState<PresentationLanguage>(
    () => readPresentationLanguage()
  );
  const t = (
    key: PresentationCopyKey,
    params?: Record<string, string | number>
  ) => tp(language, key, params);
  const defaultSignerName = t('signerNameDefault');
  const previousDefaultSignerRef = useRef(defaultSignerName);

  const changeLanguage = (nextLanguage: PresentationLanguage) => {
    setLanguage(nextLanguage);
    savePresentationLanguage(nextLanguage);
  };

  const [studentId, setStudentId] = useState<string>(initialStudentId);
  const [slideState, setSlideState] = useState<{ num: number; dir: number }>({
    num: 1,
    dir: 1,
  });
  const [selectedAspectId, setSelectedAspectId] = useState<string>(
    MASTER_ASPECTS[0].id
  );
  const [pillarIndex, setPillarIndex] = useState(0);
  const [chartView, setChartView] = useState<'focus' | 'overview'>('focus');
  const stageRef = useRef<HTMLElement | null>(null);

  const slide = slideState.num;
  const slideDirection = slideState.dir;

  const goToSlide = (targetNum: number) => {
    const clamped = Math.max(1, Math.min(5, targetNum));
    if (clamped === 2 && slide !== 2) {
      setChartView('focus');
    }
    setSlideState((prev) => ({
      num: clamped,
      dir: clamped >= prev.num ? 1 : -1,
    }));
  };

  const slideTabs = [
    { num: 1, title: t('slideOpening') },
    { num: 2, title: t('slideChart') },
    { num: 3, title: t('slideDetails') },
    { num: 4, title: t('slideProgress') },
    { num: 5, title: t('slideReflection') },
  ];

  const translatedPeriodLabel = translatePeriodLabel(activePeriod.label, language);

  const student = useMemo(() => {
    return (
      scopedStudents.find(
        (s) => s.id === studentId && !s.archivedAt
      ) ??
      scopedStudents.find((s) => !s.archivedAt) ??
      null
    );
  }, [studentId, scopedStudents]);

  const record = useMemo(() => {
    if (!student) return undefined;
    return state.assessments.find(
      (a) => a.studentId === student.id && a.periodId === state.activePeriodId
    );
  }, [state.assessments, student?.id, state.activePeriodId]);

  const progressPresentation = useMemo(() => {
    if (!student) return null;
    const periodId = state.activePeriodId;
    const paiRecord = state.paiAssessments.find(
      (assessment) =>
        assessment.studentId === student.id && assessment.periodId === periodId
    );
    const effectivePaiItems = getPaiEffectiveItems(state, student, periodId);
    const paiGroups = PAI_CATEGORY_ORDER.map((category) => {
      const byId = new Map<string, PresentationPaiItem>();
      for (const item of effectivePaiItems) {
        if (item.category !== category) continue;
        byId.set(item.id, {
          id: item.id,
          name: item.name,
          order: item.order,
          status: getPaiStatus(state, student.id, item.id, periodId),
          archived: Boolean(item.archivedAt),
        });
      }

      for (const item of state.paiItems) {
        if (
          item.category !== category ||
          byId.has(item.id) ||
          (!paiRecord?.statuses?.[item.id] && !record?.progressScores?.[item.id])
        ) {
          continue;
        }
        byId.set(item.id, {
          id: item.id,
          name: item.name,
          order: item.order,
          status: getPaiStatus(state, student.id, item.id, periodId),
          archived: Boolean(item.archivedAt),
        });
      }

      const legacyTrack = category === 'hafalan_surat' ? 'pai_hafalan' : 'pai_doa';
      for (const item of state.progressItems) {
        const value = record?.progressScores?.[item.id];
        if (
          item.archivedAt ||
          item.track !== legacyTrack ||
          !value ||
          byId.has(item.id)
        ) continue;
        byId.set(item.id, {
          id: item.id,
          name: item.name,
          order: item.order,
          status: legacyLevelToPaiStatus(value),
          archived: Boolean(item.archivedAt),
        });
      }

      const items = Array.from(byId.values()).sort((a, b) => a.order - b.order);
      const counts = {
        hafal: items.filter((item) => item.status === 'hafal').length,
        lancar: items.filter((item) => item.status === 'lancar').length,
        proses: items.filter((item) => item.status === 'sedang_hafal').length,
        belum: items.filter(
          (item) => item.status === 'belum_hafal' || item.status === null
        ).length,
      };
      const completed = counts.hafal + counts.lancar;
      return {
        category,
        items,
        counts,
        completed,
        percent: items.length
          ? Math.round((completed / items.length) * 100)
          : 0,
      };
    });

    const mengajiItems = state.progressItems
      .filter((item) => item.track === 'mengaji' && !item.archivedAt)
      .sort((a, b) => a.order - b.order)
      .map((item) => ({
        item,
        value: record?.progressScores?.[item.id]?.trim() ?? '',
        aspect: getMengajiAspect(item.name),
      }));
    const aspectOrder = ['tahsin', 'tajwid', 'tahfidz', 'lainnya'] as const;
    const mengajiGroups = aspectOrder
      .map((aspect) => {
        const items = mengajiItems.filter((entry) => entry.aspect === aspect);
        const percent = items.length
          ? Math.round(
              items.reduce(
                (sum, entry) =>
                  sum + getMengajiProgressPercent(entry.item, entry.value),
                0
              ) / items.length
            )
          : 0;
        return {
          aspect,
          items,
          percent,
          assessed: items.filter((entry) => Boolean(entry.value)).length,
        };
      })
      .filter((group) => group.items.length > 0);

    return {
      paiGroups,
      mengajiGroups,
      teacherNotes: [
        {
          role: 'guru_pai' as const,
          note: record?.teacherNotes?.guru_pai?.trim() ?? '',
        },
        {
          role: 'guru_mengaji' as const,
          note: record?.teacherNotes?.guru_mengaji?.trim() ?? '',
        },
      ].filter((entry) => Boolean(entry.note)),
    };
  }, [state, student, state.activePeriodId, record]);

  const calculation = useMemo(() => {
    return getStudentCalculation(
      student?.id ?? '',
      state.activePeriodId,
      role === 'siswa' ? 'siswa' : 'orang_tua'
    );
  }, [getStudentCalculation, student?.id, state.activePeriodId, role]);

  const [appreciation, setAppreciation] = useState<string>(
    record?.parentSignOff?.appreciation ?? ''
  );
  const [commitment, setCommitment] = useState<string>(
    record?.parentSignOff?.commitment ?? ''
  );
  const [signerName, setSignerName] = useState<string>(
    record?.parentSignOff?.signerName ?? defaultSignerName
  );
  const [signSuccessNotice, setSignSuccessNotice] = useState<boolean>(false);

  useEffect(() => {
    setAppreciation(record?.parentSignOff?.appreciation ?? '');
    setCommitment(record?.parentSignOff?.commitment ?? '');
    setSignerName(record?.parentSignOff?.signerName ?? defaultSignerName);
  }, [student?.id, record?.parentSignOff]);

  useEffect(() => {
    setSignerName((current) =>
      current === previousDefaultSignerRef.current ? defaultSignerName : current
    );
    previousDefaultSignerRef.current = defaultSignerName;
  }, [defaultSignerName]);

  const pillarChartData = useMemo<PillarDatum[]>(() => {
    return calculation.aspectResults.map((ar) => {
      const aspectSelfLevel = record?.aspectSelfScores?.[ar.aspect.id];
      let studentScore: number | null = aspectSelfLevel
        ? RATING_SCORE_MAP[aspectSelfLevel] * 20
        : null;

      if (studentScore === null) {
        const indSelfVals = ar.indicatorResults
          .map((ir) => (ir.selfScore ? RATING_SCORE_MAP[ir.selfScore] : null))
          .filter((v): v is number => v !== null);
        if (indSelfVals.length > 0) {
          studentScore = Number(
            (
              indSelfVals.reduce((sum, v) => sum + v, 0) / indSelfVals.length
            ).toFixed(2)
          ) * 20;
        }
      }

      const translatedAspect = translateAspect(ar.aspect, language);
      return {
        aspectId: translatedAspect.id,
        order: translatedAspect.order,
        name: translatedAspect.name,
        childFriendlyName: translatedAspect.childFriendlyName,
        adultScore: ar.numericScore,
        studentScore,
      };
    });
  }, [calculation.aspectResults, record?.aspectSelfScores, language]);

  const translatedAspectResults = useMemo(
    () =>
      calculation.aspectResults.map((ar) => ({
        ...ar,
        aspect: translateAspect(ar.aspect, language),
        predicate: translatePredicate(ar.predicate, language),
        predicateStyleKey: ar.predicate,
        indicatorResults: ar.indicatorResults.map((ir) => ({
          ...ir,
          name: translateIndicatorName(ir.code, ir.name, language),
          predicate: translatePredicate(ir.predicate, language),
          predicateStyleKey: ir.predicate,
        })),
      })),
    [calculation.aspectResults, language]
  );

  const selectedAspectCalc = useMemo(() => {
    return (
      translatedAspectResults.find((a) => a.aspect.id === selectedAspectId) ??
      translatedAspectResults[0]
    );
  }, [translatedAspectResults, selectedAspectId]);

  const pillarCount = pillarChartData.length;
  const safePillarIndex =
    pillarCount === 0 ? 0 : Math.min(pillarIndex, pillarCount - 1);
  const activePillar = pillarChartData[safePillarIndex];
  const activePillarCalc = activePillar
    ? translatedAspectResults.find(
        (ar) => ar.aspect.id === activePillar.aspectId
      ) ?? translatedAspectResults[0]
    : translatedAspectResults[0];

  const handleNext = useCallback(() => {
    if (slide === 2 && chartView === 'focus' && pillarIndex < pillarCount - 1) {
      setPillarIndex((prev) => Math.min(pillarCount - 1, prev + 1));
      return;
    }
    setSlideState((prev) => ({ num: Math.min(5, prev.num + 1), dir: 1 }));
  }, [slide, chartView, pillarIndex, pillarCount]);

  const handlePrev = useCallback(() => {
    if (slide === 2 && chartView === 'focus' && pillarIndex > 0) {
      setPillarIndex((prev) => Math.max(0, prev - 1));
      return;
    }
    setSlideState((prev) => ({ num: Math.max(1, prev.num - 1), dir: -1 }));
  }, [slide, chartView, pillarIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, handleNext, handlePrev]);

  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [slideState.num, chartView, pillarIndex]);

  const pillarScore = activePillar?.adultScore ?? null;
  const starCount = Math.max(
    0,
    Math.min(5, Math.round((pillarScore ?? 0) / 20))
  );
  const pillarTheme = activePillar
    ? PILLAR_THEME[activePillar.aspectId] ?? DEFAULT_PILLAR_THEME
    : DEFAULT_PILLAR_THEME;
  const praiseKey: PresentationCopyKey =
    pillarScore === null
      ? 'pillarPraiseNoScore'
      : pillarScore >= 90
      ? 'pillarPraiseOutstanding'
      : pillarScore >= 70
      ? 'pillarPraiseGreat'
      : pillarScore >= 50
      ? 'pillarPraiseGood'
      : 'pillarPraiseGrowing';
  const nextLabel =
    slide === 2 && chartView === 'focus' && pillarIndex < pillarCount - 1
      ? t('pillarNext')
      : t('nextSlide');
  const prevLabel =
    slide === 2 && chartView === 'focus' && pillarIndex > 0
      ? t('pillarPrev')
      : t('prevSlide');
  const progressLabel =
    slide === 2 && chartView === 'focus' && pillarCount > 0
      ? t('pillarSlideCount', {
          current: safePillarIndex + 1,
          total: pillarCount,
        })
      : t('slideCount', { slide, total: 5 });
  const isPrevDisabled =
    slide === 1 ||
    (slide === 2 && chartView === 'focus' && safePillarIndex === 0);
  const isNextDisabled = slide === 5;
  const activeAspect = activePillarCalc?.aspect;
  const activePillarBadge = activePillarCalc
    ? getPredicateBadgeStyle(activePillarCalc.predicateStyleKey)
    : null;

  const currentMood = record?.slcMood ?? 'senang';
  const moodObj =
    STUDENT_MOOD_OPTIONS.find((m) => m.id === currentMood) ??
    STUDENT_MOOD_OPTIONS[0];
  const translatedMood = translateMood(moodObj, language);
  const studentTheme = getStudentTheme(student?.bannerTheme);
  const progressCopy =
    language === 'en'
      ? {
          memorized: 'Memorized',
          fluent: 'Fluent',
          inProgress: 'In progress',
          notYet: 'Not yet / not assessed',
          reached: 'Achieved items',
          noAchievements: 'No completed items yet.',
          noAssessment: 'No assessment items are available for this period.',
          assessed: 'assessed',
          ofItems: 'of',
          averageProgress: 'Progress',
          archived: 'Archived',
          teacherNotes: 'Teacher notes',
        }
      : {
          memorized: 'Hafal',
          fluent: 'Lancar',
          inProgress: 'Sedang proses',
          notYet: 'Belum / belum dinilai',
          reached: 'Capaian',
          noAchievements: 'Belum ada item yang tercapai.',
          noAssessment: 'Belum ada item penilaian untuk periode ini.',
          assessed: 'dinilai',
          ofItems: 'dari',
          averageProgress: 'Progres',
          archived: 'Arsip',
          teacherNotes: 'Catatan guru',
        };

  const handleSignReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !student ||
      !appreciation.trim() ||
      !commitment.trim() ||
      !signerName.trim()
    ) return;
    saveParentSignOff(student.id, {
      appreciation: appreciation.trim(),
      commitment: commitment.trim(),
      signerName: signerName.trim(),
      signedAt: new Date().toISOString(),
      isSigned: true,
    });
    setSignSuccessNotice(true);
    setTimeout(() => setSignSuccessNotice(false), 3500);
  };

  // Positive notes ONLY (STRICTLY EXCLUDE bkConfidentialNote from SLC presentation!)
  const positiveNotesList = useMemo(() => {
    const items: { author: string; text: string }[] = [];
    if (record?.bkPositiveNote?.trim()) {
      items.push({
        author: t('bkPositiveAuthor'),
        text: tf(record.bkPositiveNote, language),
      });
    }
    for (const ev of ADULT_EVALUATORS) {
      const note = record?.teacherNotes?.[ev.role];
      if (note?.trim()) {
        items.push({
          author: translateEvaluator(ev.role, ev.label, language),
          text: tf(note, language),
        });
      }
    }
    return items;
  }, [record, language]);

  if (!student) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: SNAPPY_EASE }}
      className="fixed inset-0 z-40 bg-[#f2f5fc] flex flex-col overflow-hidden no-print"
    >
      {/* Deep Midnight Indigo Presentation Top Bar */}
      <header className="bg-gradient-to-r from-[#0b122b] via-[#131e4a] to-[#242168] text-white px-4 sm:px-6 py-3 shrink-0 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/15 ring-1 ring-white/20">
              <SchoolLogo
                logoUrl={state.schoolProfile.logoUrl}
                imageClassName="h-full w-full bg-white p-0.5 object-contain"
                fallbackClassName="h-5 w-5"
              />
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-white">
                {schoolName}
              </div>
              <div className="text-[10px] font-semibold text-sky-300 truncate">
                {t('conferenceLabel')} · {translatedPeriodLabel}
              </div>
            </div>
            <StudentAvatar
              src={student.avatarUrl}
              name={student.name}
              sizeClass="w-10 h-10"
            />
            <div className="min-w-0">
              <div className="text-sm font-display font-bold text-white truncate">
                {student.name} · {t('studentClass', { className: student.className })}
              </div>
            </div>

            {scopedStudents.length > 1 && (
              <select
                value={student.id}
                onChange={(e) => setStudentId(e.target.value)}
                aria-label={t('selectStudent')}
                className="ml-2 px-3 py-1.5 text-xs font-semibold bg-white/10 text-white border border-white/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-400"
              >
                {scopedStudents.map((s) => (
                  <option key={s.id} value={s.id} className="text-slate-900">
                    {s.name} ({s.className})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Animated Sliding Slide Tabs */}
          <div className="flex items-center gap-1 p-1 bg-white/10 border border-white/15 rounded-xl overflow-x-auto">
            {slideTabs.map((tab) => {
              const active = slide === tab.num;
              return (
                <motion.button
                  key={tab.num}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => goToSlide(tab.num)}
                  className={`relative px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="slc-slide-nav-pill"
                      transition={SPRING_TACTILE}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#1d6ff2] to-[#4f46e5] shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.title}</span>
                </motion.button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-end gap-2 shrink-0">
            <div
              className="flex flex-col gap-1 shrink-0"
              role="group"
              aria-label={t('languageLabel')}
              title={t('languageNote')}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                {t('languageLabel')}
              </span>
              <div className="flex items-center gap-0.5 p-1 bg-white/10 border border-white/15 rounded-xl">
                {(['id', 'en'] as const).map((lang) => {
                  const active = language === lang;
                  return (
                    <motion.button
                      key={lang}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      aria-pressed={active}
                      onClick={() => changeLanguage(lang)}
                      className={`relative px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        active ? 'text-[#131e4a]' : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="slc-language-pill"
                          transition={SPRING_TACTILE}
                          className="absolute inset-0 rounded-lg bg-white shadow-sm"
                        />
                      )}
                      <span className="relative z-10">
                        {lang === 'id' ? 'Indonesia' : 'English'}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onOpenPrint(student.id)}
              className="btn-sheen inline-flex h-9 items-center gap-1.5 px-3.5 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">{t('printPdf')}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onClose}
              className="inline-flex h-9 items-center gap-1.5 px-3 text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              <span>{t('exit')}</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Main Slide Stage with Directional Horizontal Transitions */}
      <main ref={stageRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 lg:flex-row lg:items-start">
          {/* Foto profil siswa tampil di sisi kiri pada semua tab presentasi. */}
          <aside className="shrink-0 lg:sticky lg:top-0 lg:w-56">
            <div className="surface-card overflow-hidden rounded-3xl p-3 text-center">
              <StudentAvatar
                src={student.avatarUrl}
                name={student.name}
                sizeClass="mx-auto h-40 w-40 rounded-2xl sm:h-48 sm:w-48"
              />
              <div className="mt-3 truncate text-sm font-display font-bold text-[#0d1636]">
                {student.name}
              </div>
              <div className="mt-0.5 truncate text-[11px] font-semibold text-slate-500">
                Kelas {student.className} · {t('presentationBadge')}
              </div>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait">
            {/* SLIDE 1: PEMBUKA */}
            {slide === 1 && (
              <motion.div
                key="slide-1"
                initial={{ opacity: 0, x: slideDirection * 32 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -slideDirection * 32 }}
                transition={{ duration: 0.24, ease: SNAPPY_EASE }}
                className="surface-card rounded-3xl p-6 sm:p-10 space-y-8"
              >
                <div className="flex flex-col items-center gap-8">
                  <div className="w-full text-center space-y-3">
                    <div
                      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-gradient-to-r ${studentTheme.gradientClass} text-xs font-bold text-white shadow-xs`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('presentationBadge')} · {translatedPeriodLabel} ({activePeriod.academicYear})</span>
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-[#0d1636] tracking-tight">
                      {t('greeting', { name: student.name })}
                    </h2>
                    <p className="text-base text-slate-600">
                      <span className="font-bold text-slate-900">
                        {t('studentClass', { className: student.className })}
                      </span>{' '}
                      · {t('hobbyLabel')}:{' '}
                      <span className="font-semibold text-slate-800">
                        {tf(student.hobby, language)}
                      </span>
                    </p>
                    <div className={`p-4 rounded-2xl ${studentTheme.softBgClass} border ${studentTheme.borderClass} text-sm text-slate-800 italic`}>
                      &ldquo;{tf(student.quote, language)}&rdquo;
                    </div>
                  </div>
                </div>

                {/* Interactive Mood Check-In */}
                <div className="pt-6 border-t border-slate-100 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Smile className="w-5 h-5 text-amber-600" />
                      <h3 className="text-base font-display font-bold text-[#0d1636]">
                        {t('moodTitle')}
                      </h3>
                    </div>
                    <span className={`px-3 py-1 rounded-lg border text-xs font-bold ${moodObj.bgClass} ${moodObj.borderClass} ${moodObj.textClass}`}>
                      {translatedMood.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    {STUDENT_MOOD_OPTIONS.map((m) => {
                      const active = currentMood === m.id;
                      const translatedOption = translateMood(m, language);
                      return (
                        <motion.button
                          key={m.id}
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.95 }}
                          transition={SPRING_TACTILE}
                          onClick={() => setSlcMood(student.id, m.id)}
                          className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                            active
                              ? `${m.bgClass} ${m.borderClass} ${m.textClass} shadow-sm`
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-[#f4f7fe]'
                          }`}
                        >
                          <div className="text-xs font-bold">
                            {translatedOption.label}
                          </div>
                          <div className="mt-1 text-[11px] opacity-85 leading-snug">
                            {translatedOption.description}
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}

            {/* SLIDE 2: GRAFIK 9 PILAR */}
            {slide === 2 && (
              <motion.div
                key="slide-2"
                initial={{ opacity: 0, x: slideDirection * 32 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -slideDirection * 32 }}
                transition={{ duration: 0.24, ease: SNAPPY_EASE }}
                className="space-y-6"
              >
                <div className="surface-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-display font-bold text-[#0d1636]">
                      {t('chartTitle', { nickname: tf(student.nickname, language) })}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {chartView === 'focus' ? t('pillarFocusHint') : t('chartSubtitle')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="px-3.5 py-2 rounded-2xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white text-right shadow-sm">
                      <div className="text-[11px] font-semibold text-white/85">
                        {t('officialIndex')}
                      </div>
                      <div className="font-mono text-xl font-bold tabular-nums leading-tight">
                        {formatDisplayScore(calculation.numericScore) !== '—'
                          ? `${formatDisplayScore(calculation.numericScore)} (${translatePredicate(
                              calculation.predicate,
                              language
                            )})`
                          : '—'}
                      </div>
                    </div>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() =>
                        setChartView((view) => (view === 'focus' ? 'overview' : 'focus'))
                      }
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-[#f4f7fe] transition-colors cursor-pointer"
                    >
                      <BarChart3 className="w-4 h-4 text-[#1d63f5]" />
                      <span>
                        {chartView === 'focus'
                          ? t('viewAllPillars')
                          : t('viewFocusPillar')}
                      </span>
                    </motion.button>
                  </div>
                </div>

                {chartView === 'overview' || !activePillar ? (
                  <SlcChartSvg data={pillarChartData} language={language} />
                ) : (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                      {/* PILLAR FOCUS CARD */}
                      <motion.div
                        key={activePillar.aspectId}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.24, ease: SNAPPY_EASE }}
                        className="lg:col-span-7 surface-card p-5 sm:p-6 space-y-4"
                      >
                        <div className="flex items-start gap-4">
                          <div
                            className={`flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br ${pillarTheme.gradient} text-3xl shadow-sm shrink-0`}
                          >
                            {pillarTheme.emoji}
                          </div>
                          <div className="min-w-0">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#eef4ff] text-[11px] font-mono font-bold text-[#1d63f5]">
                              {t('pillarLabel', { order: activePillar.order })}
                            </div>
                            <h3 className="mt-1.5 text-2xl sm:text-3xl font-display font-extrabold text-[#0d1636] leading-tight">
                              {activePillar.childFriendlyName}
                            </h3>
                            <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                              {activePillar.name}
                            </p>
                          </div>
                        </div>

                        <p className="text-sm text-slate-700 leading-relaxed">
                          {activeAspect?.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-[#f8faff] border border-slate-200">
                          <div
                            className="flex items-center gap-1"
                            aria-label={`${formatScaleScore(starCount)} / 100`}
                          >
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-5 h-5 ${
                                  star <= starCount
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-slate-300'
                                }`}
                              />
                            ))}
                          </div>
                          <div className="ml-auto text-right">
                            <div className="text-[11px] font-bold text-slate-500">
                              {t('pillarScoreLabel')}
                            </div>
                            <div className="font-mono text-2xl font-extrabold text-[#0d1636] tabular-nums leading-none">
                              {formatDisplayScore(pillarScore)}
                              <span className="ml-1 text-xs font-bold text-slate-500">
                                {t('pillarOutOf')}
                              </span>
                            </div>
                          </div>
                          {activePillarBadge && (
                            <span
                              className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${activePillarBadge.bg} ${activePillarBadge.text} ${activePillarBadge.border}`}
                            >
                              {activePillarCalc?.predicate ?? '—'}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <PillarScoreBar
                            label={t('pillarAdultShort')}
                            value={activePillar.adultScore}
                            emptyLabel={t('progressNotAssessed')}
                            tone="adult"
                          />
                          <PillarScoreBar
                            label={t('pillarStudentShort')}
                            value={activePillar.studentScore}
                            emptyLabel={t('pillarSelfNotFilled')}
                            tone="student"
                          />
                        </div>

                        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#fff7e6] to-[#fffdf5] border border-amber-200">
                          <div className="flex items-start gap-2.5">
                            <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                            <p className="text-sm font-semibold text-slate-800 leading-relaxed">
                              {t(praiseKey, {
                                nickname: tf(student.nickname, language),
                              })}
                            </p>
                          </div>
                        </div>
                      </motion.div>

                      {/* SIDE CARD: speaking prompt + indicators */}
                      <div className="lg:col-span-5 surface-card p-5 space-y-4">
                        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white shadow-sm">
                          <div className="flex items-center gap-2 text-xs font-bold text-white/85">
                            <MessageCircle className="w-4 h-4" />
                            <span>{t('pillarSpeakTitle')}</span>
                          </div>
                          <p className="mt-2 text-sm font-semibold leading-relaxed">
                            &ldquo;
                            {t('pillarSpeakPrompt', {
                              pillar: activePillar.childFriendlyName,
                              score: formatDisplayScore(pillarScore),
                            })}
                            &rdquo;
                          </p>
                        </div>

                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                            {t('pillarIndicatorsTitle')}
                          </h4>
                          <ul className="mt-2.5 space-y-2">
                            {activeAspect?.indicators.map((indicator) => (
                              <li
                                key={indicator.code}
                                className="flex items-start gap-2.5 text-sm text-slate-700"
                              >
                                <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-500 shrink-0" />
                                <span>
                                  {translateIndicatorName(
                                    indicator.code,
                                    indicator.name,
                                    language
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>

                    {/* PILLAR STEP NAVIGATION */}
                    <div className="surface-card p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <motion.button
                          type="button"
                          whileTap={safePillarIndex === 0 ? undefined : { scale: 0.95 }}
                          disabled={safePillarIndex === 0}
                          onClick={() =>
                            setPillarIndex((prev) => Math.max(0, prev - 1))
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                            safePillarIndex === 0
                              ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-[#f4f7fe] cursor-pointer'
                          }`}
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span className="hidden sm:inline">{t('pillarPrev')}</span>
                        </motion.button>

                        <span className="text-xs font-mono font-bold text-[#0d1636] tabular-nums">
                          {t('pillarSlideCount', {
                            current: safePillarIndex + 1,
                            total: pillarCount,
                          })}
                        </span>

                        <motion.button
                          type="button"
                          whileTap={
                            safePillarIndex >= pillarCount - 1
                              ? undefined
                              : { scale: 0.95 }
                          }
                          disabled={safePillarIndex >= pillarCount - 1}
                          onClick={() =>
                            setPillarIndex((prev) =>
                              Math.min(pillarCount - 1, prev + 1)
                            )
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                            safePillarIndex >= pillarCount - 1
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              : 'bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] text-white shadow-sm cursor-pointer'
                          }`}
                        >
                          <span className="hidden sm:inline">{t('pillarNext')}</span>
                          <ChevronRight className="w-4 h-4" />
                        </motion.button>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {pillarChartData.map((pillar, index) => {
                          const theme =
                            PILLAR_THEME[pillar.aspectId] ?? DEFAULT_PILLAR_THEME;
                          const isActive = index === safePillarIndex;
                          return (
                            <button
                              key={pillar.aspectId}
                              type="button"
                              onClick={() => setPillarIndex(index)}
                              title={pillar.childFriendlyName}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                                isActive
                                  ? 'border-[#1d63f5] bg-[#eef4ff] text-[#1d63f5]'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-[#f4f7fe]'
                              }`}
                            >
                              <span>{theme.emoji}</span>
                              <span className="hidden md:inline">
                                {pillar.order}. {pillar.childFriendlyName}
                              </span>
                              <span className="md:hidden">{pillar.order}</span>
                            </button>
                          );
                        })}
                      </div>

                      <p className="text-center text-[11px] text-slate-500">
                        {t('pillarStepHint')}
                      </p>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* SLIDE 3: DETAIL 9 ASPEK */}
            {slide === 3 && (
              <motion.div
                key="slide-3"
                initial={{ opacity: 0, x: slideDirection * 32 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -slideDirection * 32 }}
                transition={{ duration: 0.24, ease: SNAPPY_EASE }}
                className="space-y-6"
              >
                <div className="surface-card p-5">
                  <h2 className="text-lg font-display font-bold text-[#0d1636]">
                    {t('aspectSelectTitle')}
                  </h2>
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {translatedAspectResults.map((ar) => {
                      const isSelected = selectedAspectCalc.aspect.id === ar.aspect.id;
                      const badge = getPredicateBadgeStyle(ar.predicateStyleKey);
                      return (
                        <motion.button
                          key={ar.aspect.id}
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING_TACTILE}
                          onClick={() => setSelectedAspectId(ar.aspect.id)}
                          className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-gradient-to-br from-[#eef4ff] to-white border-[#1d63f5] shadow-sm'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-bold text-[#1d63f5]">
                              0{ar.aspect.order}. {ar.aspect.name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                            >
                              {ar.predicate ?? '—'}
                            </span>
                          </div>
                          <div className="mt-1 text-sm font-bold text-slate-900">
                            {ar.aspect.childFriendlyName}
                          </div>
                          <div className="mt-1 text-xs font-mono text-slate-600 tabular-nums">
                            {t('scoreLabel')} {formatDisplayScore(ar.numericScore)} / 100
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <AnimatePresence mode="wait">
                    <motion.section
                      key={selectedAspectCalc.aspect.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.18, ease: SNAPPY_EASE }}
                      className="lg:col-span-7 surface-card p-6 space-y-4"
                    >
                      <div className="pb-3 border-b border-slate-100">
                        <div className="text-xs font-mono font-bold text-[#1d63f5]">
                          {t('aspectTag', { order: selectedAspectCalc.aspect.order })} · {selectedAspectCalc.aspect.name}
                        </div>
                        <h3 className="text-lg font-display font-bold text-[#0d1636] mt-0.5">
                          {selectedAspectCalc.aspect.childFriendlyName}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1">
                          {selectedAspectCalc.aspect.description}
                        </p>
                      </div>

                      <div className="space-y-3">
                        {selectedAspectCalc.indicatorResults.map((ind) => {
                          const badge = getPredicateBadgeStyle(ind.predicateStyleKey);
                          return (
                            <div
                              key={ind.code}
                              className="p-3.5 rounded-xl bg-[#f8faff] border border-slate-200/80 flex flex-wrap items-center justify-between gap-3"
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-[#1d63f5] bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                                    {ind.code}
                                  </span>
                                  <span className="text-sm font-bold text-slate-900">
                                    {ind.name}
                                  </span>
                                </div>
                                {ind.selfScore && (
                                  <div className="mt-1 text-xs text-amber-800">
                                    {t('selfScoreLabel')} <span className="font-semibold">{ind.selfScore}</span>
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                                  {formatDisplayScore(ind.numericScore)}
                                </span>
                                <span
                                  className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                                >
                                  {ind.predicate ?? t('notYet')}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </motion.section>
                  </AnimatePresence>

                  {/* Positive Notes Only (NO Confidential BK Note!) */}
                  <section className="lg:col-span-5 surface-card p-6 space-y-4">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                      <MessageCircle className="w-4 h-4 text-[#16b864]" />
                      <h3 className="text-base font-display font-bold text-[#0d1636]">
                        {t('positiveNotesTitle')}
                      </h3>
                    </div>

                    {positiveNotesList.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        {t('positiveNotesEmpty')}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {positiveNotesList.map((note, idx) => (
                          <div
                            key={idx}
                            className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80"
                          >
                            <div className="text-xs font-bold text-emerald-900">
                              {note.author}
                            </div>
                            <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                              &ldquo;{note.text}&rdquo;
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </motion.div>
            )}

            {/* SLIDE 5: REFLEKSI & TARGET BERSAMA + PENGESAHAN ORANG TUA */}
            {slide === 5 && (
              <motion.div
                key="slide-5"
                initial={{ opacity: 0, x: slideDirection * 32 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -slideDirection * 32 }}
                transition={{ duration: 0.24, ease: SNAPPY_EASE }}
                className="space-y-6"
              >
                <section className="surface-card p-6 space-y-4">
                  <h2 className="text-lg font-display font-bold text-[#0d1636]">
                    {t('reflectionTitle', {
                      nickname: tf(student.nickname, language),
                      period: translatedPeriodLabel,
                    })}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200">
                      <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                        <Award className="w-4 h-4 text-amber-600" />
                        <span>{t('proudTitle')}</span>
                      </div>
                      <p className="mt-2 text-sm text-slate-800 leading-relaxed">
                        {tf(record?.studentReflection?.proudOf, language) ||
                          t('reflectionEmpty')}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200">
                      <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
                        <Target className="w-4 h-4 text-sky-600" />
                        <span>{t('goalTitle')}</span>
                      </div>
                      <p className="mt-2 text-sm text-slate-800 leading-relaxed">
                        {tf(record?.studentReflection?.nextGoal, language) ||
                          t('reflectionEmpty')}
                      </p>
                    </div>
                  </div>

                  {/* Peta Mata Pelajaran: Kesukaan & Kiat + Kendala & Rencana */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                          <BookHeart className="w-4 h-4 text-emerald-600" />
                          <span>{t('favoriteSubjectTitle')}</span>
                        </div>
                        {record?.studentReflection?.favoriteSubject && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                            {tf(record.studentReflection.favoriteSubject, language)}
                          </span>
                        )}
                      </div>
                      {!record?.studentReflection?.favoriteSubject && (
                        <div className="text-sm font-bold text-slate-500">
                          {t('notFilled')}
                        </div>
                      )}
                      <div className="pt-2 border-t border-emerald-200/70">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                          <span>{t('tipsTitle')}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                          {tf(record?.studentReflection?.favoriteSubjectTips, language) ||
                            t('tipsEmpty')}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-orange-50/70 border border-orange-200 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-orange-900">
                          <Compass className="w-4 h-4 text-orange-600" />
                          <span>{t('challengingSubjectTitle')}</span>
                        </div>
                        {record?.studentReflection?.challengingSubject && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-orange-600 text-white text-xs font-bold">
                            {tf(record.studentReflection.challengingSubject, language)}
                          </span>
                        )}
                      </div>
                      {!record?.studentReflection?.challengingSubject && (
                        <div className="text-sm font-bold text-slate-500">
                          {t('notFilled')}
                        </div>
                      )}
                      <div className="pt-2 border-t border-orange-200/70">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-orange-950">
                          <Target className="w-3.5 h-3.5 text-orange-600" />
                          <span>{t('challengePlanTitle')}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                          {tf(record?.studentReflection?.challengePlan, language) ||
                            t('challengePlanEmpty')}
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                <form
                  onSubmit={handleSignReport}
                  className="surface-card p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <Heart className="w-5 h-5 text-rose-600" />
                      <div>
                        <h3 className="text-base font-display font-bold text-[#0d1636]">
                          {t('signOffTitle')}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {t('signOffSubtitle')}
                        </p>
                      </div>
                    </div>

                    {record?.parentSignOff?.isSigned && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{t('signedBadge')}</span>
                      </div>
                    )}
                  </div>

                  {signSuccessNotice && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {t('signSuccess', { name: signerName })}
                      </span>
                    </motion.div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {t('appreciationLabel')}
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={appreciation}
                        onChange={(e) => setAppreciation(e.target.value)}
                        placeholder={t('appreciationPlaceholder')}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {t('commitmentLabel')}
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={commitment}
                        onChange={(e) => setCommitment(e.target.value)}
                        placeholder={t('commitmentPlaceholder')}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
                    <div className="flex-1 max-w-sm">
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {t('signerLabel')}
                      </label>
                      <input
                        type="text"
                        required
                        value={signerName}
                        onChange={(e) => setSignerName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <motion.button
                        type="submit"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_TACTILE}
                        className="btn-sheen inline-flex items-center gap-2 px-5 py-3 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl shadow-md cursor-pointer"
                      >
                        <PenTool className="w-4 h-4" />
                        <span>
                          {record?.parentSignOff?.isSigned
                            ? t('signSubmitUpdate')
                            : t('signSubmitNew')}
                        </span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_TACTILE}
                        onClick={() => onOpenPrint(student.id)}
                        className="btn-sheen inline-flex items-center gap-2 px-5 py-3 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl shadow-md cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                        <span>{t('printReport')}</span>
                      </motion.button>
                    </div>
                  </div>

                  {record?.parentSignOff?.isSigned && (
                    <div className="p-4 rounded-xl bg-[#f4f7fe] border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="font-bold text-slate-900">
                          {t('digitalSignature')}
                        </span>{' '}
                        <span className="text-slate-700">
                          {t('signedBy')}{' '}
                          <strong>{record.parentSignOff.signerName}</strong>
                        </span>
                      </div>
                      <span className="font-mono text-slate-500">
                        {new Date(record.parentSignOff.signedAt).toLocaleString(
                          language === 'en' ? 'en-GB' : 'id-ID'
                        )}
                      </span>
                    </div>
                  )}
                </form>
              </motion.div>
            )}

            {/* SLIDE 4: RINGKASAN HAFALAN, DOA, DAN PROGRESS MENGAJI */}
            {slide === 4 && (
              <motion.div
                key="slide-4"
                initial={{ opacity: 0, x: slideDirection * 32 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -slideDirection * 32 }}
                transition={{ duration: 0.24, ease: SNAPPY_EASE }}
                className="surface-card rounded-3xl p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-display font-extrabold text-[#0d1636]">
                      {t('progressSlideTitle')}
                    </h2>
                    <p className="mt-1 text-xs sm:text-sm text-slate-600">
                      {t('progressSlideSubtitle')} · {tf(student?.nickname ?? '', language)} · {translatedPeriodLabel}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-900">
                    <Sparkles className="h-4 w-4" />
                    {t('studentClass', { className: student?.className ?? '' })}
                  </span>
                </div>

                {!student || !progressPresentation ? (
                  <div className="rounded-2xl border border-slate-200 bg-[#f4f7fe] p-6 text-center text-sm text-slate-600">
                    {t('progressEmpty')}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                      {progressPresentation.paiGroups.map((group) => {
                        const isSurah = group.category === 'hafalan_surat';
                        const categoryTitle =
                          language === 'en'
                            ? isSurah
                              ? 'Surah Memorization (Juz 30)'
                              : 'Daily Prayers'
                            : isSurah
                              ? `${PAI_CATEGORY_LABELS[group.category]} (Juz 30)`
                              : PAI_CATEGORY_LABELS[group.category];
                        const reachedItems = group.items.filter(
                          (item) => item.status === 'hafal' || item.status === 'lancar'
                        );
                        const statusCounts = [
                          { key: 'hafal', label: progressCopy.memorized, value: group.counts.hafal, color: 'text-emerald-800 bg-emerald-50 border-emerald-200' },
                          { key: 'lancar', label: progressCopy.fluent, value: group.counts.lancar, color: 'text-sky-800 bg-sky-50 border-sky-200' },
                          { key: 'proses', label: progressCopy.inProgress, value: group.counts.proses, color: 'text-amber-800 bg-amber-50 border-amber-200' },
                          { key: 'belum', label: progressCopy.notYet, value: group.counts.belum, color: 'text-slate-700 bg-slate-50 border-slate-200' },
                        ];
                        return (
                          <section
                            key={group.category}
                            className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
                              isSurah
                                ? 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-white'
                                : 'border-amber-200 bg-gradient-to-br from-amber-50 to-white'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${
                                  isSurah ? 'bg-emerald-600' : 'bg-amber-500'
                                }`}>
                                  {isSurah ? <Star className="h-5 w-5" /> : <BookHeart className="h-5 w-5" />}
                                </span>
                                <div className="min-w-0">
                                  <h3 className="truncate text-sm sm:text-base font-extrabold text-slate-900">
                                    {categoryTitle}
                                  </h3>
                                  <p className="text-[11px] text-slate-600">
                                    {group.items.length} {language === 'en' ? 'items' : 'item'}
                                  </p>
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                <div className="font-mono text-xl font-extrabold text-slate-900">
                                  {group.percent}%
                                </div>
                                <div className="text-[10px] font-bold text-slate-500">
                                  {language === 'en' ? 'achieved' : 'tercapai'}
                                </div>
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <strong className="text-slate-800">
                                  {group.completed} {progressCopy.ofItems} {group.items.length} {progressCopy.reached.toLocaleLowerCase(language === 'en' ? 'en' : 'id')}
                                </strong>
                                <span className="text-slate-500">
                                  {group.counts.hafal} {progressCopy.memorized.toLocaleLowerCase(language === 'en' ? 'en' : 'id')}
                                </span>
                              </div>
                              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/80 ring-1 ring-black/5">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${group.percent}%` }}
                                  transition={{ duration: 0.5, ease: SNAPPY_EASE }}
                                  className={`h-full rounded-full ${
                                    isSurah
                                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                                      : 'bg-gradient-to-r from-amber-400 to-orange-500'
                                  }`}
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {statusCounts.map((status) => (
                                <span
                                  key={status.key}
                                  className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${status.color}`}
                                >
                                  {status.value} {status.label}
                                </span>
                              ))}
                            </div>

                            <div className="border-t border-black/5 pt-2">
                              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                                {progressCopy.reached}
                              </p>
                              {reachedItems.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {reachedItems.map((item) => (
                                    <span
                                      key={item.id}
                                      title={`${tf(item.name, language)} · ${item.status ? PAI_STATUS_TEXT[item.status][language] : ''}${item.archived ? ` · ${progressCopy.archived}` : ''}`}
                                      className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${getPaiStatusClass(item.status)}`}
                                    >
                                      {tf(item.name, language)}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-[11px] text-slate-500">
                                  {group.items.length > 0
                                    ? progressCopy.noAchievements
                                    : progressCopy.noAssessment}
                                </p>
                              )}
                            </div>
                          </section>
                        );
                      })}
                    </div>

                    <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                            <BarChart3 className="h-5 w-5" />
                          </span>
                          <div>
                            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                              {language === 'en'
                                ? 'Qur’an Reading Progress'
                                : 'Progress Mengaji (Tahsin, Tajwid & Tahfidz)'}
                            </h3>
                            <p className="text-[11px] text-slate-600">
                              {language === 'en'
                                ? 'Visual progress follows the configured order of each item’s levels.'
                                : 'Persentase visual mengikuti urutan level pada setiap item.'}
                            </p>
                          </div>
                        </div>
                      </div>

                      {progressPresentation.mengajiGroups.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {progressPresentation.mengajiGroups.map((group) => {
                            const aspectLabel =
                              group.aspect === 'tahsin'
                                ? language === 'en' ? 'Tahsin · Fluency' : 'Tahsin · Kelancaran'
                                : group.aspect === 'tajwid'
                                  ? 'Tajwid · Makharij'
                                  : group.aspect === 'tahfidz'
                                    ? language === 'en' ? 'Tahfidz · Memorization' : 'Tahfidz · Hafalan'
                                    : language === 'en' ? 'Other recitation items' : 'Aspek lainnya';
                            return (
                              <div
                                key={group.aspect}
                                className="rounded-xl border border-indigo-100 bg-white/85 p-3 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <h4 className="text-xs font-extrabold uppercase tracking-wide text-indigo-900">
                                      {aspectLabel}
                                    </h4>
                                    <p className="mt-0.5 text-[10px] text-slate-500">
                                      {group.assessed} {progressCopy.ofItems} {group.items.length} {progressCopy.assessed}
                                    </p>
                                  </div>
                                  <span className="font-mono text-lg font-extrabold text-indigo-800">
                                    {group.percent}%
                                  </span>
                                </div>
                                <div className="h-2 overflow-hidden rounded-full bg-indigo-100">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${group.percent}%` }}
                                    transition={{ duration: 0.45, ease: SNAPPY_EASE }}
                                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-500"
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  {group.items.map(({ item, value }) => {
                                    const status = legacyLevelToPaiStatus(value);
                                    return (
                                      <div
                                        key={item.id}
                                        className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 last:border-0 last:pb-0"
                                      >
                                        <span className="min-w-0 text-[11px] font-semibold leading-snug text-slate-700">
                                          {tf(item.name, language)}
                                          {item.archivedAt && (
                                            <span className="ml-1 text-[9px] font-medium text-slate-400">
                                              · {progressCopy.archived}
                                            </span>
                                          )}
                                        </span>
                                        <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${value ? getPaiStatusClass(status) : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                                          {value
                                            ? getMengajiLevelLabel(value, language)
                                            : t('progressNotAssessed')}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="rounded-xl bg-white/80 p-3 text-xs text-slate-500">
                          {progressCopy.noAssessment}
                        </p>
                      )}
                    </section>

                    {progressPresentation.teacherNotes.length > 0 && (
                      <section className="rounded-2xl border border-sky-200 bg-sky-50/80 p-4">
                        <h3 className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-sky-950">
                          <MessageCircle className="h-4 w-4" />
                          {progressCopy.teacherNotes}
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {progressPresentation.teacherNotes.map(({ role: teacherRole, note }) => (
                            <blockquote
                              key={teacherRole}
                              className="rounded-xl border border-sky-100 bg-white/85 p-3 text-xs leading-relaxed text-slate-700"
                            >
                              <p>“{tf(note, language)}”</p>
                              <footer className="mt-1.5 text-[10px] font-bold text-sky-800">
                                — {translateEvaluator(
                                  teacherRole,
                                  teacherRole === 'guru_pai' ? 'Guru PAI' : 'Guru Mengaji',
                                  language
                                )}
                              </footer>
                            </blockquote>
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                )}
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Presentation Bottom Controls */}
      <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-3 shrink-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <motion.button
            type="button"
            whileTap={isPrevDisabled ? undefined : { scale: 0.95 }}
            disabled={isPrevDisabled}
            onClick={handlePrev}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
              isPrevDisabled
                ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#f4f7fe] cursor-pointer'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{prevLabel}</span>
          </motion.button>

          <div className="text-xs font-mono font-bold text-[#0d1636] tabular-nums">
            {progressLabel}
          </div>

          <motion.button
            type="button"
            whileHover={isNextDisabled ? undefined : { y: -1 }}
            whileTap={isNextDisabled ? undefined : { scale: 0.95 }}
            disabled={isNextDisabled}
            onClick={handleNext}
            className={`btn-sheen inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              isNextDisabled
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] text-white shadow-sm cursor-pointer'
            }`}
          >
            <span>{nextLabel}</span>
            <ChevronRight className="w-4 h-4" />
          </motion.button>
        </div>
      </footer>
    </motion.div>
  );
};
