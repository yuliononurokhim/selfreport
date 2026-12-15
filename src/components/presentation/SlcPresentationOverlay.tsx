import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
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
import { getPredicateBadgeStyle } from '../../utils/calculationEngine';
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
  const percent = value === null ? 0 : Math.max(0, Math.min(100, value));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-700">{label}</span>
        <span className="font-mono text-lg font-extrabold text-slate-900 tabular-nums">
          {value !== null ? `${value.toFixed(2)} / 100` : '—'}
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
          .map((ir) =>
            ir.selfScore ? RATING_SCORE_MAP[ir.selfScore] * 20 : null
          )
          .filter((v): v is number => v !== null);
        if (indSelfVals.length > 0) {
          studentScore = Number(
            (
              indSelfVals.reduce((sum, v) => sum + v, 0) / indSelfVals.length
            ).toFixed(2)
          );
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
  const selectedAspectBadge = getPredicateBadgeStyle(
    selectedAspectCalc.predicateStyleKey
  );
  const selectedAspectScorePercent =
    selectedAspectCalc.numericScore === null
      ? 0
      : Math.max(0, Math.min(100, selectedAspectCalc.numericScore));
  const scoredIndicatorCount = selectedAspectCalc.indicatorResults.filter(
    (indicator) => indicator.numericScore !== null
  ).length;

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
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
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
              className="btn-sheen inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">{t('printPdf')}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              <span>{t('exit')}</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Main Slide Stage with Directional Horizontal Transitions */}
      <main ref={stageRef} className="flex min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4 lg:px-7 lg:py-5">
        <div className="mx-auto flex min-h-full w-full min-w-0 flex-col">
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
                <div className="flex flex-col md:flex-row items-center gap-8">
                  <StudentAvatar
                    src={student.avatarUrl}
                    name={student.name}
                    sizeClass="w-36 h-36 sm:w-44 sm:h-44 rounded-3xl"
                  />

                  <div className="flex-1 text-center md:text-left space-y-3">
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
                        {calculation.numericScore !== null
                          ? `${calculation.numericScore.toFixed(2)} / 100 (${translatePredicate(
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
                          <div className="flex items-center gap-1" aria-label={`${starCount} / 5`}>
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
                              {pillarScore !== null ? pillarScore.toFixed(2) : '—'}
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
                              score:
                                pillarScore !== null ? pillarScore.toFixed(2) : '—',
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
                className="min-h-full space-y-4"
              >
                <div className="grid min-h-[calc(100dvh-12rem)] grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(16rem,0.72fr)_minmax(0,2.28fr)] xl:grid-cols-[minmax(18rem,0.72fr)_minmax(0,2.28fr)]">
                  <aside className="surface-card flex min-h-0 flex-col overflow-hidden">
                    <div className="bg-gradient-to-br from-[#eef5ff] via-white to-[#f2fbff] p-4 sm:p-5">
                      <div className="flex items-center gap-3">
                        <StudentAvatar
                          src={student.avatarUrl}
                          name={student.name}
                          sizeClass="h-14 w-14 rounded-2xl ring-2 ring-white shadow-sm"
                        />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-blue-600">
                            Siswa
                          </p>
                          <h2 className="mt-0.5 truncate text-sm font-display font-extrabold text-[#0d1636]">
                            {student.name}
                          </h2>
                          <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
                            {t('studentClass', { className: student.className })}
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between rounded-xl border border-blue-100 bg-white/90 px-3 py-2">
                        <span className="text-[10px] font-semibold text-slate-500">
                          {translatedPeriodLabel}
                        </span>
                        <span className="rounded-md bg-blue-50 px-2 py-1 text-[9px] font-extrabold uppercase tracking-wide text-blue-700">
                          SLC
                        </span>
                      </div>
                    </div>

                    <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
                      <div className="flex items-start justify-between gap-2 px-1 pb-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-display font-extrabold text-[#0d1636]">
                            Aspek perkembangan
                          </h3>
                          <p className="mt-0.5 text-[10px] text-slate-500">
                            Pilih aspek untuk melihat rinciannya
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-blue-50 px-2 py-1 text-[10px] font-extrabold text-blue-700">
                          {translatedAspectResults.length}
                        </span>
                      </div>

                      <nav
                        aria-label="Pilih aspek penilaian"
                        className="scroll-thin grid min-h-0 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-1"
                      >
                        {translatedAspectResults.map((ar) => {
                          const isSelected =
                            selectedAspectCalc.aspect.id === ar.aspect.id;
                          const badge = getPredicateBadgeStyle(
                            ar.predicateStyleKey
                          );
                          return (
                            <motion.button
                              key={ar.aspect.id}
                              type="button"
                              whileHover={{ x: 2 }}
                              whileTap={{ scale: 0.99 }}
                              transition={SPRING_TACTILE}
                              onClick={() => setSelectedAspectId(ar.aspect.id)}
                              aria-pressed={isSelected}
                              className={`w-full rounded-xl border p-2.5 text-left transition-colors ${
                                isSelected
                                  ? 'border-blue-300 bg-blue-50 shadow-sm ring-1 ring-blue-100'
                                  : 'border-transparent bg-slate-50 hover:border-blue-100 hover:bg-blue-50/60'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[10px] font-extrabold ${
                                    isSelected
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-white text-blue-700 ring-1 ring-slate-200'
                                  }`}
                                >
                                  {String(ar.aspect.order).padStart(2, '0')}
                                </span>
                                <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-slate-800">
                                  {ar.aspect.childFriendlyName}
                                </span>
                                <span
                                  className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                                >
                                  {ar.predicate ?? '—'}
                                </span>
                              </div>
                              <div className="ml-9 mt-1 flex items-center justify-between gap-2 text-[9px]">
                                <span className="min-w-0 truncate text-slate-500">
                                  {ar.aspect.name}
                                </span>
                                <span className="shrink-0 font-mono font-bold tabular-nums text-slate-700">
                                  {ar.numericScore !== null
                                    ? `${ar.numericScore.toFixed(2)} / 100`
                                    : '—'}
                                </span>
                              </div>
                              <div className="ml-9 mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                                <motion.div
                                  initial={false}
                                  animate={{
                                    width: `${
                                      ar.numericScore === null
                                        ? 0
                                        : Math.max(
                                            0,
                                            Math.min(100, ar.numericScore)
                                          )
                                    }%`,
                                  }}
                                  transition={{ duration: 0.35 }}
                                  className={`h-full rounded-full ${
                                    isSelected
                                      ? 'bg-gradient-to-r from-blue-500 to-cyan-400'
                                      : 'bg-slate-400'
                                  }`}
                                />
                              </div>
                            </motion.button>
                          );
                        })}
                      </nav>
                    </div>
                  </aside>

                  <div className="flex min-w-0 flex-col gap-4">
                    <AnimatePresence mode="wait">
                      <motion.section
                        key={selectedAspectCalc.aspect.id}
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        transition={{ duration: 0.18, ease: SNAPPY_EASE }}
                        className="surface-card min-w-0 flex-1 p-4 sm:p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#f3f7ff] via-white to-[#f1fbff] p-4 sm:p-5">
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-blue-600">
                              {t('aspectTag', {
                                order: selectedAspectCalc.aspect.order,
                              })}{' '}
                              · {selectedAspectCalc.aspect.name}
                            </div>
                            <h3 className="mt-1 text-xl font-display font-extrabold text-[#0d1636] sm:text-2xl">
                              {selectedAspectCalc.aspect.childFriendlyName}
                            </h3>
                            <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-slate-600">
                              {selectedAspectCalc.aspect.description}
                            </p>
                          </div>
                          <div
                            className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-extrabold shadow-sm ${selectedAspectBadge.bg} ${selectedAspectBadge.text} ${selectedAspectBadge.border}`}
                          >
                            {selectedAspectCalc.predicate ?? '—'}
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-[#e7f0ff] to-[#f4faff] p-4 sm:col-span-1">
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-blue-300/25 blur-2xl"
                            />
                            <div className="relative flex items-center justify-between gap-3">
                              <div>
                                <div className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-blue-700">
                                  Skor Aspek
                                </div>
                                <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[#0d1636]">
                                  {selectedAspectCalc.numericScore !== null
                                    ? `${selectedAspectCalc.numericScore.toFixed(2)} / 100`
                                    : '—'}
                                </div>
                              </div>
                              <div
                                className="grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center rounded-full p-[5px] shadow-sm ring-1 ring-white"
                                style={{
                                  background: `conic-gradient(#1d63f5 ${selectedAspectScorePercent}%, #dbeafe ${selectedAspectScorePercent}% 100%)`,
                                }}
                                role="img"
                                aria-label={`Skor aspek ${
                                  selectedAspectCalc.numericScore !== null
                                    ? selectedAspectCalc.numericScore.toFixed(2)
                                    : 'belum tersedia'
                                } dari 100`}
                              >
                                <div className="grid h-full w-full place-content-center rounded-full bg-white text-center">
                                  <span className="text-[8px] font-bold uppercase tracking-wide text-slate-500">
                                    Capaian
                                  </span>
                                  <span className="font-mono text-base font-extrabold leading-tight tabular-nums text-blue-700">
                                    {Math.round(selectedAspectScorePercent)}%
                                  </span>
                                </div>
                              </div>
                            </div>
                            <p className="relative mt-3 text-[10px] font-medium text-blue-800">
                              Skala penilaian 0–100
                            </p>
                          </div>

                          <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-[#e8f9ef] to-white p-4 sm:col-span-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-700">
                                  Indikator terisi
                                </p>
                                <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[#0d1636]">
                                  {scoredIndicatorCount}
                                  <span className="text-sm font-bold text-slate-500">
                                    {' '}
                                    / {selectedAspectCalc.indicatorResults.length}
                                  </span>
                                </p>
                              </div>
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500 text-white shadow-sm">
                                <BarChart3 className="h-5 w-5" />
                              </span>
                            </div>
                            <div className="mt-3 h-2 overflow-hidden rounded-full bg-emerald-100">
                              <div
                                className="h-full rounded-full bg-emerald-500 transition-[width]"
                                style={{
                                  width: `${
                                    selectedAspectCalc.indicatorResults.length
                                      ? (scoredIndicatorCount /
                                          selectedAspectCalc.indicatorResults
                                            .length) *
                                        100
                                      : 0
                                  }%`,
                                }}
                              />
                            </div>
                            <p className="mt-2 text-[10px] font-medium text-emerald-800">
                              Kelengkapan penilaian aspek
                            </p>
                          </div>

                          <div className="rounded-2xl border border-amber-100 bg-gradient-to-br from-[#fff5e8] to-white p-4 sm:col-span-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[10px] font-extrabold uppercase tracking-wide text-amber-700">
                                  Predikat aspek
                                </p>
                                <p className="mt-1 truncate text-lg font-extrabold text-[#0d1636]">
                                  {selectedAspectCalc.predicate ?? t('notYet')}
                                </p>
                              </div>
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-400 text-white shadow-sm">
                                <Award className="h-5 w-5" />
                              </span>
                            </div>
                            <p className="mt-3 text-[10px] font-medium text-amber-800">
                              Hasil gabungan penilaian aspek
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2">
                              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                                <BarChart3 className="h-4 w-4" />
                              </span>
                              <div>
                                <h4 className="text-sm font-extrabold text-slate-900">
                                  Grafik nilai indikator
                                </h4>
                                <p className="text-[10px] text-slate-500">
                                  Perbandingan capaian setiap indikator
                                </p>
                              </div>
                            </div>
                            <span className="rounded-lg bg-slate-50 px-2.5 py-1 font-mono text-[9px] font-bold text-slate-500">
                              SKALA 0–100
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                            {selectedAspectCalc.indicatorResults.map((ind) => {
                              const badge = getPredicateBadgeStyle(
                                ind.predicateStyleKey
                              );
                              const scorePercent =
                                ind.numericScore === null
                                  ? 0
                                  : Math.max(
                                      0,
                                      Math.min(100, ind.numericScore)
                                    );
                              return (
                                <div
                                  key={ind.code}
                                  className="rounded-xl border border-slate-200/80 bg-[#f8faff] p-3 transition-shadow hover:shadow-sm"
                                >
                                  <div className="flex min-w-0 items-center justify-between gap-3">
                                    <div className="flex min-w-0 items-center gap-2">
                                      <span className="shrink-0 rounded-md bg-white px-1.5 py-1 font-mono text-[9px] font-extrabold text-blue-700 ring-1 ring-blue-100">
                                        {ind.code}
                                      </span>
                                      <span className="truncate text-[11px] font-bold text-slate-800">
                                        {ind.name}
                                      </span>
                                    </div>
                                    <span className="shrink-0 font-mono text-sm font-extrabold tabular-nums text-slate-900">
                                      {ind.numericScore !== null
                                        ? `${ind.numericScore.toFixed(2)} / 100`
                                        : '—'}
                                    </span>
                                  </div>
                                  <div className="relative mt-2.5 h-2.5 overflow-hidden rounded-full bg-slate-200">
                                    <div
                                      aria-hidden="true"
                                      className="absolute inset-0 grid grid-cols-5"
                                    >
                                      {[1, 2, 3, 4].map((tick) => (
                                        <span
                                          key={tick}
                                          className="border-r border-white/90"
                                        />
                                      ))}
                                      <span />
                                    </div>
                                    <motion.div
                                      initial={{ width: 0 }}
                                      animate={{ width: `${scorePercent}%` }}
                                      transition={{
                                        duration: 0.65,
                                        ease: SNAPPY_EASE,
                                      }}
                                      className="relative h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-600"
                                    />
                                  </div>
                                  <div className="mt-2 flex items-center justify-between gap-2">
                                    <div className="min-w-0 truncate text-[9px] text-slate-500">
                                      {ind.selfScore
                                        ? `${t('selfScoreLabel')} ${ind.selfScore}`
                                        : ' '}
                                    </div>
                                    <span
                                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[9px] font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                                    >
                                      {ind.predicate ?? t('notYet')}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </motion.section>
                    </AnimatePresence>

                    <section className="surface-card p-4 sm:p-5">
                      <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                          <MessageCircle className="h-4 w-4" />
                        </span>
                        <h3 className="text-sm font-display font-bold text-[#0d1636]">
                          {t('positiveNotesTitle')}
                        </h3>
                      </div>
                      {positiveNotesList.length === 0 ? (
                        <p className="pt-3 text-xs text-slate-500">
                          {t('positiveNotesEmpty')}
                        </p>
                      ) : (
                        <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                          {positiveNotesList.map((note, idx) => (
                            <div
                              key={idx}
                              className="min-w-0 rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3"
                            >
                              <div className="truncate text-[11px] font-bold text-emerald-900">
                                {note.author}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-slate-700">
                                &ldquo;{note.text}&rdquo;
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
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

            {/* SLIDE 4: PROGRESS HAFALAN & MENGAJI */}
            {slide === 4 && (
              <motion.div
                key="slide-4"
                initial={{ opacity: 0, x: slideDirection * 32 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -slideDirection * 32 }}
                transition={{ duration: 0.24, ease: SNAPPY_EASE }}
                className="surface-card space-y-5 rounded-3xl p-4 sm:p-6 lg:p-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#eef5ff] via-white to-[#effcf7] p-4 sm:p-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white shadow-md shadow-blue-200">
                      <BookOpen className="h-6 w-6" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-lg font-display font-extrabold text-[#0d1636] sm:text-xl">
                        {t('progressSlideTitle')}
                      </h2>
                      <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                        {t('progressSlideSubtitle')}
                      </p>
                    </div>
                  </div>
                  {state.progressItems.length > 0 && (
                    <div className="rounded-xl border border-blue-100 bg-white px-3.5 py-2 text-right shadow-sm">
                      <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                        {t('progressItemsAssessed')}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-extrabold tabular-nums text-[#0d1636]">
                        {
                          state.progressItems.filter(
                            (item) => record?.progressScores?.[item.id]
                          ).length
                        }
                        <span className="font-semibold text-slate-400">
                          {' '}
                          / {state.progressItems.length}
                        </span>
                      </p>
                    </div>
                  )}
                </div>

                {state.progressItems.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-[#f4f7fe] p-6 text-center text-sm text-slate-600">
                    {t('progressEmpty')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                    {(
                      [
                        {
                          key: 'pai_hafalan',
                          label: t('progressHafalanLabel'),
                          Icon: BookOpen,
                          gradient: 'from-[#1d63f5] to-[#4f46e5]',
                          border: 'border-blue-100',
                        },
                        {
                          key: 'pai_doa',
                          label: t('progressDoaLabel'),
                          Icon: Heart,
                          gradient: 'from-[#f59e0b] to-[#f97316]',
                          border: 'border-amber-100',
                        },
                        {
                          key: 'mengaji',
                          label: t('progressMengajiLabel'),
                          Icon: BookHeart,
                          gradient: 'from-[#10b981] to-[#0d9488]',
                          border: 'border-emerald-100',
                        },
                      ] as const
                    ).map(({ key, label, Icon, gradient, border }) => {
                      const trackItems = state.progressItems
                        .filter((item) => item.track === key)
                        .sort((a, b) => a.order - b.order);
                      if (trackItems.length === 0) return null;
                      const scores = record?.progressScores ?? {};
                      const assessedCount = trackItems.filter(
                        (item) => scores[item.id]
                      ).length;
                      const completionPercent =
                        trackItems.length > 0
                          ? (assessedCount / trackItems.length) * 100
                          : 0;
                      return (
                        <section
                          key={key}
                          className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${border}`}
                        >
                          <div className={`relative overflow-hidden bg-gradient-to-br ${gradient} p-4 text-white`}>
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute -right-4 -top-8 h-24 w-24 rounded-full border-[10px] border-white/10"
                            />
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute right-8 -bottom-12 h-24 w-24 rounded-full bg-white/10"
                            />
                            <div className="relative flex items-center justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/20 ring-1 ring-white/30 backdrop-blur-sm">
                                  <Icon className="h-6 w-6" aria-hidden="true" />
                                </span>
                                <div className="min-w-0">
                                  <h3 className="truncate text-sm font-extrabold sm:text-base">
                                    {label}
                                  </h3>
                                  <p className="mt-0.5 text-[10px] font-medium text-white/85">
                                    {t('progressItemsCount', {
                                      count: assessedCount,
                                      total: trackItems.length,
                                    })}
                                  </p>
                                </div>
                              </div>
                              <span className="shrink-0 rounded-lg bg-white/20 px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums ring-1 ring-white/25">
                                {Math.round(completionPercent)}%
                              </span>
                            </div>
                            <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-white/25">
                              <div
                                className="h-full rounded-full bg-white transition-[width]"
                                style={{ width: `${completionPercent}%` }}
                              />
                            </div>
                          </div>

                          <div className="space-y-2 p-3">
                            {trackItems.map((item) => {
                              const level = scores[item.id];
                              const statusTone = !level
                                ? 'border-slate-200 bg-slate-50 text-slate-500'
                                : /belum/i.test(level)
                                ? 'border-slate-200 bg-slate-50 text-slate-600'
                                : /tuntas|hafal|lancar/i.test(level)
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : /proses|sedang/i.test(level)
                                ? 'border-amber-200 bg-amber-50 text-amber-700'
                                : 'border-blue-200 bg-blue-50 text-blue-700';
                              return (
                                <div
                                  key={item.id}
                                  className="flex min-h-12 items-center justify-between gap-2.5 rounded-xl border border-slate-100 bg-[#f8faff] px-3 py-2 transition-colors hover:border-slate-200 hover:bg-white"
                                >
                                  <span className="min-w-0 text-xs font-semibold leading-snug text-slate-800">
                                    {item.name}
                                  </span>
                                  <span
                                    className={`shrink-0 rounded-lg border px-2.5 py-1 text-[10px] font-bold ${statusTone}`}
                                  >
                                    {level ?? t('progressNotAssessed')}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Presentation Bottom Controls */}
      <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-3 shrink-0">
        <div className="w-full flex items-center justify-between gap-4">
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
