import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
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
import { SNAPPY_EASE, SPRING_TACTILE } from '../MotionPrimitives';
import { StudentAvatar } from '../StudentAvatar';
import { PillarDatum, SlcChartSvg } from './SlcChartSvg';

interface SlcPresentationOverlayProps {
  initialStudentId: string;
  onClose: () => void;
  onOpenPrint: (studentId: string) => void;
}

const SLIDE_TABS = [
  { num: 1, title: '1. Pembuka' },
  { num: 2, title: '2. Grafik 9 Pilar' },
  { num: 3, title: '3. Detail 9 Aspek' },
  { num: 4, title: '4. Refleksi & Pengesahan' },
];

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

  const role = state.session?.role ?? 'siswa';
  const [studentId, setStudentId] = useState<string>(initialStudentId);
  const [slideState, setSlideState] = useState<{ num: number; dir: number }>({
    num: 1,
    dir: 1,
  });
  const [selectedAspectId, setSelectedAspectId] = useState<string>(
    MASTER_ASPECTS[0].id
  );

  const slide = slideState.num;
  const slideDirection = slideState.dir;

  const goToSlide = (targetNum: number) => {
    const clamped = Math.max(1, Math.min(4, targetNum));
    setSlideState((prev) => ({
      num: clamped,
      dir: clamped >= prev.num ? 1 : -1,
    }));
  };

  const student = useMemo(() => {
    return (
      state.students.find((s) => s.id === studentId) ??
      scopedStudents[0] ??
      state.students[0]
    );
  }, [state.students, studentId, scopedStudents]);

  const record = useMemo(() => {
    return state.assessments.find(
      (a) => a.studentId === student.id && a.periodId === state.activePeriodId
    );
  }, [state.assessments, student.id, state.activePeriodId]);

  const calculation = useMemo(() => {
    return getStudentCalculation(
      student.id,
      state.activePeriodId,
      role === 'siswa' ? 'siswa' : 'orang_tua'
    );
  }, [getStudentCalculation, student.id, state.activePeriodId, role]);

  const [appreciation, setAppreciation] = useState<string>(
    record?.parentSignOff?.appreciation ?? ''
  );
  const [commitment, setCommitment] = useState<string>(
    record?.parentSignOff?.commitment ?? ''
  );
  const [signerName, setSignerName] = useState<string>(
    record?.parentSignOff?.signerName ?? 'Orang Tua / Wali Siswa'
  );
  const [signSuccessNotice, setSignSuccessNotice] = useState<boolean>(false);

  useEffect(() => {
    setAppreciation(record?.parentSignOff?.appreciation ?? '');
    setCommitment(record?.parentSignOff?.commitment ?? '');
    setSignerName(record?.parentSignOff?.signerName ?? 'Orang Tua / Wali Siswa');
  }, [student.id, record?.parentSignOff]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        setSlideState((prev) => ({ num: Math.min(4, prev.num + 1), dir: 1 }));
      } else if (e.key === 'ArrowLeft') {
        setSlideState((prev) => ({ num: Math.max(1, prev.num - 1), dir: -1 }));
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const pillarChartData = useMemo<PillarDatum[]>(() => {
    return calculation.aspectResults.map((ar) => {
      const aspectSelfLevel = record?.aspectSelfScores?.[ar.aspect.id];
      let studentScore: number | null = aspectSelfLevel
        ? RATING_SCORE_MAP[aspectSelfLevel]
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
          );
        }
      }

      return {
        aspectId: ar.aspect.id,
        order: ar.aspect.order,
        name: ar.aspect.name,
        childFriendlyName: ar.aspect.childFriendlyName,
        adultScore: ar.numericScore,
        studentScore,
      };
    });
  }, [calculation.aspectResults, record?.aspectSelfScores]);

  const selectedAspectCalc = useMemo(() => {
    return (
      calculation.aspectResults.find((a) => a.aspect.id === selectedAspectId) ??
      calculation.aspectResults[0]
    );
  }, [calculation.aspectResults, selectedAspectId]);

  const currentMood = record?.slcMood ?? 'senang';
  const moodObj =
    STUDENT_MOOD_OPTIONS.find((m) => m.id === currentMood) ??
    STUDENT_MOOD_OPTIONS[0];
  const studentTheme = getStudentTheme(student.bannerTheme);

  const handleSignReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appreciation.trim() || !commitment.trim() || !signerName.trim()) return;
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
      items.push({ author: 'Guru BK (Catatan Positif)', text: record.bkPositiveNote });
    }
    for (const ev of ADULT_EVALUATORS) {
      const note = record?.teacherNotes?.[ev.role];
      if (note?.trim()) {
        items.push({ author: ev.label, text: note });
      }
    }
    return items;
  }, [record]);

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
            <StudentAvatar
              src={student.avatarUrl}
              name={student.name}
              sizeClass="w-10 h-10"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-sky-300 truncate">
                Student-Led Conference (SLC) · {activePeriod.label}
              </div>
              <div className="text-sm font-display font-bold text-white truncate">
                {student.name} (Kelas {student.className})
              </div>
            </div>

            {scopedStudents.length > 1 && (
              <select
                value={student.id}
                onChange={(e) => setStudentId(e.target.value)}
                aria-label="Pilih siswa presentasi"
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
            {SLIDE_TABS.map((t) => {
              const active = slide === t.num;
              return (
                <motion.button
                  key={t.num}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => goToSlide(t.num)}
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
                  <span className="relative z-10">{t.title}</span>
                </motion.button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onOpenPrint(student.id)}
              className="btn-sheen inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Cetak / PDF</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              <span>Keluar</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Main Slide Stage with Directional Horizontal Transitions */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="max-w-6xl mx-auto">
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
                      <span>Presentasi Student-Led Conference · {activePeriod.label} ({activePeriod.academicYear})</span>
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-[#0d1636] tracking-tight">
                      Halo Ayah &amp; Ibu, Aku {student.name}!
                    </h2>
                    <p className="text-base text-slate-600">
                      Siswa <span className="font-bold text-slate-900">Kelas {student.className}</span> · Hobi: <span className="font-semibold text-slate-800">{student.hobby}</span>
                    </p>
                    <div className={`p-4 rounded-2xl ${studentTheme.softBgClass} border ${studentTheme.borderClass} text-sm text-slate-800 italic`}>
                      &ldquo;{student.quote}&rdquo;
                    </div>
                  </div>
                </div>

                {/* Interactive Mood Check-In */}
                <div className="pt-6 border-t border-slate-100 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Smile className="w-5 h-5 text-amber-600" />
                      <h3 className="text-base font-display font-bold text-[#0d1636]">
                        Suasana Hatiku Saat Memulai Presentasi:
                      </h3>
                    </div>
                    <span className={`px-3 py-1 rounded-lg border text-xs font-bold ${moodObj.bgClass} ${moodObj.borderClass} ${moodObj.textClass}`}>
                      {moodObj.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    {STUDENT_MOOD_OPTIONS.map((m) => {
                      const active = currentMood === m.id;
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
                          <div className="text-xs font-bold">{m.label}</div>
                          <div className="mt-1 text-[11px] opacity-85 leading-snug">
                            {m.description}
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
                <div className="surface-card p-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-display font-bold text-[#0d1636]">
                      Peta Pertumbuhan 9 Aspek Utama {student.nickname}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Bandingkan penilaian refleksi diri siswa dengan hasil gabungan seluruh guru dan orang tua
                    </p>
                  </div>

                  <div className="px-4 py-2.5 rounded-2xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white text-right shadow-sm">
                    <div className="text-xs font-semibold text-white/85">
                      Indeks Gabungan Resmi
                    </div>
                    <div className="font-mono text-2xl font-bold tabular-nums">
                      {calculation.numericScore !== null
                        ? `${calculation.numericScore.toFixed(2)} (${calculation.predicate})`
                        : '—'}
                    </div>
                  </div>
                </div>

                <SlcChartSvg data={pillarChartData} />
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
                    Klik Salah Satu Aspek untuk Melihat Rincian Indikator &amp; Catatan Positif
                  </h2>
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {calculation.aspectResults.map((ar) => {
                      const isSelected = selectedAspectCalc.aspect.id === ar.aspect.id;
                      const badge = getPredicateBadgeStyle(ar.predicate);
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
                            Skor: {ar.numericScore !== null ? ar.numericScore.toFixed(2) : '—'} / 5.00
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
                          ASPEK 0{selectedAspectCalc.aspect.order} · {selectedAspectCalc.aspect.name}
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
                          const badge = getPredicateBadgeStyle(ind.predicate);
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
                                    Penilaian Diri Siswa: <span className="font-semibold">{ind.selfScore}</span>
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                                  {ind.numericScore !== null ? ind.numericScore.toFixed(2) : '—'}
                                </span>
                                <span
                                  className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                                >
                                  {ind.predicate ?? 'Belum'}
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
                        Catatan Positif Guru &amp; Orang Tua
                      </h3>
                    </div>

                    {positiveNotesList.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Belum ada catatan positif yang dituliskan untuk periode ini.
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

            {/* SLIDE 4: REFLEKSI & TARGET BERSAMA + PENGESAHAN ORANG TUA */}
            {slide === 4 && (
              <motion.div
                key="slide-4"
                initial={{ opacity: 0, x: slideDirection * 32 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -slideDirection * 32 }}
                transition={{ duration: 0.24, ease: SNAPPY_EASE }}
                className="space-y-6"
              >
                <section className="surface-card p-6 space-y-4">
                  <h2 className="text-lg font-display font-bold text-[#0d1636]">
                    Refleksi {student.nickname} di {activePeriod.label}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200">
                      <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                        <Award className="w-4 h-4 text-amber-600" />
                        <span>Hal yang paling aku banggakan triwulan ini</span>
                      </div>
                      <p className="mt-2 text-sm text-slate-800 leading-relaxed">
                        {record?.studentReflection?.proudOf ||
                          'Belum dituliskan pada refleksi diri siswa.'}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200">
                      <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
                        <Target className="w-4 h-4 text-sky-600" />
                        <span>Targetku di triwulan depan</span>
                      </div>
                      <p className="mt-2 text-sm text-slate-800 leading-relaxed">
                        {record?.studentReflection?.nextGoal ||
                          'Belum dituliskan pada refleksi diri siswa.'}
                      </p>
                    </div>
                  </div>

                  {/* Peta Mata Pelajaran: Kesukaan & Kiat + Kendala & Rencana */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                          <BookHeart className="w-4 h-4 text-emerald-600" />
                          <span>Subjek Mata Pelajaran Kesukaanku</span>
                        </div>
                        {record?.studentReflection?.favoriteSubject && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                            {record.studentReflection.favoriteSubject}
                          </span>
                        )}
                      </div>
                      {!record?.studentReflection?.favoriteSubject && (
                        <div className="text-sm font-bold text-slate-500">
                          Belum diisi oleh siswa
                        </div>
                      )}
                      <div className="pt-2 border-t border-emerald-200/70">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                          <span>Tips &amp; Kiat-Kiat Memahaminya:</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                          {record?.studentReflection?.favoriteSubjectTips ||
                            'Belum menuliskan kiat belajar untuk subjek kesukaan.'}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-orange-50/70 border border-orange-200 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-orange-900">
                          <Compass className="w-4 h-4 text-orange-600" />
                          <span>Subjek yang Masih Menjadi Kendala</span>
                        </div>
                        {record?.studentReflection?.challengingSubject && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-orange-600 text-white text-xs font-bold">
                            {record.studentReflection.challengingSubject}
                          </span>
                        )}
                      </div>
                      {!record?.studentReflection?.challengingSubject && (
                        <div className="text-sm font-bold text-slate-500">
                          Belum diisi oleh siswa
                        </div>
                      )}
                      <div className="pt-2 border-t border-orange-200/70">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-orange-950">
                          <Target className="w-3.5 h-3.5 text-orange-600" />
                          <span>Rencanaku Mengatasi Kendala:</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                          {record?.studentReflection?.challengePlan ||
                            'Belum menuliskan rencana mengatasi kendala belajar.'}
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
                          Apresiasi, Komitmen Bersama &amp; Pengesahan Orang Tua
                        </h3>
                        <p className="text-xs text-slate-500">
                          Diisi bersama oleh Orang Tua setelah mendengarkan presentasi ananda
                        </p>
                      </div>
                    </div>

                    {record?.parentSignOff?.isSigned && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Telah Disahkan &amp; Ditandatangani</span>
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
                        Rapor berhasil disahkan dan ditandatangani oleh {signerName}. Anda dapat mencetak atau menyimpan PDF sekarang.
                      </span>
                    </motion.div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Apresiasi Orang Tua
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={appreciation}
                        onChange={(e) => setAppreciation(e.target.value)}
                        placeholder="Contoh: Ayah dan Ibu sangat bangga atas keberanianmu mempresentasikan proyek dan kemajuan hafalanmu..."
                        className="w-full px-3.5 py-2.5 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Komitmen Bersama Triwulan Depan
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={commitment}
                        onChange={(e) => setCommitment(e.target.value)}
                        placeholder="Contoh: Kita sepakat membaca buku bilingual 15 menit setiap malam bersama sebelum tidur..."
                        className="w-full px-3.5 py-2.5 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
                    <div className="flex-1 max-w-sm">
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Nama Penanda Tangan (Orang Tua / Wali)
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
                            ? 'Perbarui Pengesahan Rapor'
                            : 'Sahkan & Tanda Tangani Rapor'}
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
                        <span>Cetak / Simpan PDF Rapor</span>
                      </motion.button>
                    </div>
                  </div>

                  {record?.parentSignOff?.isSigned && (
                    <div className="p-4 rounded-xl bg-[#f4f7fe] border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="font-bold text-slate-900">
                          Bukti Tanda Tangan Digital:
                        </span>{' '}
                        <span className="text-slate-700">
                          Disahkan oleh <strong>{record.parentSignOff.signerName}</strong>
                        </span>
                      </div>
                      <span className="font-mono text-slate-500">
                        {new Date(record.parentSignOff.signedAt).toLocaleString('id-ID')}
                      </span>
                    </div>
                  )}
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Presentation Bottom Controls */}
      <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-3 shrink-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <motion.button
            type="button"
            whileTap={slide === 1 ? undefined : { scale: 0.95 }}
            disabled={slide === 1}
            onClick={() => goToSlide(slide - 1)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
              slide === 1
                ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#f4f7fe] cursor-pointer'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Slide Sebelumnya</span>
          </motion.button>

          <div className="text-xs font-mono font-bold text-[#0d1636] tabular-nums">
            Slide {slide} / 4
          </div>

          <motion.button
            type="button"
            whileHover={slide === 4 ? undefined : { y: -1 }}
            whileTap={slide === 4 ? undefined : { scale: 0.95 }}
            disabled={slide === 4}
            onClick={() => goToSlide(slide + 1)}
            className={`btn-sheen inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              slide === 4
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] text-white shadow-sm cursor-pointer'
            }`}
          >
            <span>Slide Berikutnya</span>
            <ChevronRight className="w-4 h-4" />
          </motion.button>
        </div>
      </footer>
    </motion.div>
  );
};
