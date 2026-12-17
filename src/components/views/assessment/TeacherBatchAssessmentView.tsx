import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Check,
  CheckCircle2,
  Lock,
  MessageSquare,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../../../context/AppStateContext';
import { MASTER_ASPECTS, RATING_SCALE } from '../../../data/seedData';
import { AdultEvaluatorRole } from '../../../types/slc';
import {
  getAssignedIndicatorsForRole,
  getPredicateBadgeStyle,
  isAdultEvaluatorRole,
} from '../../../utils/calculationEngine';
import {
  filterIndicatorsByAssignment,
  getAssignedAspects,
  hasActiveAssignment,
} from '../../../utils/assignmentUtils';
import { formatDisplayScore, formatScaleScore } from '../../../utils/scoreDisplay';
import { ModalDialog } from '../../ModalDialog';
import {
  AnimatedSegmentedTabs,
  SPRING_TACTILE,
} from '../../MotionPrimitives';
import { StudentAvatar } from '../../StudentAvatar';

export const TeacherBatchAssessmentView: React.FC = () => {
  const {
    state,
    currentUser,
    activePeriod,
    availableClasses: schoolClasses,
    activeHomeroomClass,
    setActiveHomeroomClass,
    setEvaluatorScore,
    batchSetIndicatorScoreForClass,
    setTeacherNote,
    setBkNotes,
    getStudentCalculation,
    isReportLocked,
  } = useAppState();

  const role = state.session?.role ?? 'guru_kelas';
  const evaluatorRole: AdultEvaluatorRole = isAdultEvaluatorRole(role)
    ? role
    : 'guru_kelas';
  const isBk = evaluatorRole === 'guru_bk';

  const availableClasses = useMemo(() => {
    if (evaluatorRole === 'guru_kelas') {
      return schoolClasses.length > 0 ? schoolClasses : [activeHomeroomClass];
    }
    return schoolClasses;
  }, [evaluatorRole, schoolClasses, activeHomeroomClass]);

  const [selectedClass, setSelectedClass] = useState<string>(
    evaluatorRole === 'guru_kelas'
      ? activeHomeroomClass
      : availableClasses[0] ?? '4A'
  );

  useEffect(() => {
    if (evaluatorRole === 'guru_kelas') {
      setSelectedClass(activeHomeroomClass);
    } else if (
      availableClasses.length > 0 &&
      !availableClasses.includes(selectedClass)
    ) {
      setSelectedClass(availableClasses[0]);
    }
  }, [evaluatorRole, activeHomeroomClass, availableClasses, selectedClass]);

  const [aspectFilter, setAspectFilter] = useState<string>('all');
  const [batchFeedback, setBatchFeedback] = useState<string>('');
  const [guideOpen, setGuideOpen] = useState<boolean>(false);

  const classStudents = useMemo(() => {
    return state.students.filter(
      (s) => !s.archivedAt && s.className === selectedClass
    );
  }, [state.students, selectedClass]);

  const locked = isReportLocked(selectedClass);

  const roleIndicators = useMemo(() => {
    return getAssignedIndicatorsForRole(evaluatorRole, state.evaluatorWeights);
  }, [evaluatorRole, state.evaluatorWeights]);

  // Guru tetap memakai penugasan per akun (fleksibel antar guru).
  const assignedIndicators = useMemo(
    () => filterIndicatorsByAssignment(roleIndicators, currentUser?.assignedAspectIds),
    [roleIndicators, currentUser?.assignedAspectIds]
  );

  const hasTaskAssignment = hasActiveAssignment(currentUser?.assignedAspectIds);
  const taskAspects = useMemo(
    () => getAssignedAspects(currentUser?.assignedAspectIds),
    [currentUser?.assignedAspectIds]
  );

  const assignedAspects = useMemo(() => {
    const codeSet = new Set(assignedIndicators.map((i) => i.code));
    return MASTER_ASPECTS.map((aspect) => ({
      aspect,
      indicators: aspect.indicators.filter((ind) => codeSet.has(ind.code)),
    })).filter((group) => group.indicators.length > 0);
  }, [assignedIndicators]);

  const visibleAspects = useMemo(() => {
    if (aspectFilter === 'all') return assignedAspects;
    return assignedAspects.filter((g) => g.aspect.id === aspectFilter);
  }, [assignedAspects, aspectFilter]);

  const completionStats = useMemo(() => {
    const totalCells = assignedIndicators.length * classStudents.length;
    let filledCells = 0;

    for (const student of classStudents) {
      const rec = state.assessments.find(
        (a) => a.studentId === student.id && a.periodId === state.activePeriodId
      );
      const roleScores = rec?.evaluatorScores?.[evaluatorRole] ?? {};
      for (const ind of assignedIndicators) {
        if (roleScores[ind.code]) filledCells += 1;
      }
    }

    const percent = totalCells > 0 ? Math.round((filledCells / totalCells) * 100) : 0;
    return { totalCells, filledCells, percent };
  }, [assignedIndicators, classStudents, state.assessments, state.activePeriodId, evaluatorRole]);

  const handleSetAllToB = (indicatorCode: string, indicatorName: string) => {
    if (locked) return;
    batchSetIndicatorScoreForClass(
      selectedClass,
      evaluatorRole,
      indicatorCode,
      'B'
    );
    setBatchFeedback(
      `Semua siswa Kelas ${selectedClass} pada indikator ${indicatorCode} (${indicatorName}) diset ke B.`
    );
    setTimeout(() => setBatchFeedback(''), 2800);
  };

  const aspectFilterItems = [
    { id: 'all', label: `Semua (${assignedIndicators.length})` },
    ...assignedAspects.map(({ aspect, indicators }) => ({
      id: aspect.id,
      label: `${aspect.order}. ${aspect.name} (${indicators.length})`,
    })),
  ];

  // Catatan per siswa: kolom kiri nama anak, kolom kanan isian catatan.
  const noteGridStyle: React.CSSProperties = {
    gridTemplateColumns: isBk
      ? 'minmax(0, 1fr) repeat(2, minmax(0, 1.6fr))'
      : 'minmax(0, 1fr) minmax(0, 2.5fr)',
  };

  return (
    <div className="space-y-6">
      {/* Header & Class Selector */}
      <section className="surface-card p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs font-bold text-[#1d63f5]">
              {currentUser?.roleLabel} · Mode Batch Grading / Tabel Kelas
            </div>
            <h2 className="mt-1 text-lg sm:text-xl font-display font-bold text-[#0d1636]">
              Penilaian Kelas {selectedClass} — {activePeriod.label}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Menampilkan hanya <span className="font-semibold text-slate-800">{assignedIndicators.length} sub-kriteria</span> dengan bobot &gt; 0% untuk peran Anda. Gunakan tombol <span className="font-semibold text-slate-800">&ldquo;Set Semua ke B&rdquo;</span> lalu sesuaikan siswa yang berbeda.
            </p>
            {hasTaskAssignment ? (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-bold text-slate-600">
                  Tugas penilaian Anda:
                </span>
                {taskAspects.map((aspect) => (
                  <span
                    key={aspect.id}
                    className="px-2 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 font-semibold"
                  >
                    {aspect.order}. {aspect.name}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[11px] font-medium text-slate-500">
                Seluruh aspek sesuai bobot peran Anda aktif. Admin dapat
                mempersempit tugas melalui menu Penugasan.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold text-[#1d63f5] bg-[#f4f7fe] hover:bg-sky-100/70 border border-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              <BookOpenCheck className="w-4 h-4" />
              <span>Panduan Skala</span>
            </motion.button>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white shrink-0 shadow-md">
              <div>
                <div className="text-xs text-white/85">Progres Input Kelas {selectedClass}</div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums">
                  {completionStats.filledCells} / {completionStats.totalCells}{' '}
                  <span className="text-xs font-semibold text-sky-200">
                    ({completionStats.percent}%)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Class & Aspect Filters */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
          {availableClasses.length > 1 && (
            <AnimatedSegmentedTabs
              layoutId="teacher-class-switch"
              variant="emerald"
              activeId={selectedClass}
              onChange={(cls) => {
                setSelectedClass(cls);
                if (evaluatorRole === 'guru_kelas') {
                  setActiveHomeroomClass(cls);
                }
              }}
              items={availableClasses.map((cls) => ({
                id: cls,
                label: `Kelas ${cls}`,
              }))}
            />
          )}

          <AnimatedSegmentedTabs
            layoutId="teacher-aspect-filter"
            variant="navy"
            activeId={aspectFilter}
            onChange={setAspectFilter}
            items={aspectFilterItems}
          />
        </div>
      </section>

      {locked && (
        <div className="flex items-center gap-3 px-4 py-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            <strong>Rapor Triwulan Kelas {selectedClass} Telah Dikunci &amp; Diterbitkan.</strong>{' '}
            Pengubahan nilai dinonaktifkan sementara. Guru Kelas dapat membuka kunci dari Beranda Monitoring jika perlu revisi.
          </span>
        </div>
      )}

      <AnimatePresence>
        {batchFeedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{batchFeedback}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {assignedIndicators.length === 0 ? (
        <section className="surface-card p-10 text-center text-sm text-slate-600">
          {hasTaskAssignment
            ? 'Tidak ada indikator pada aspek tugas Anda yang memiliki bobot > 0% untuk peran ini. Hubungi Admin Sekolah untuk menyesuaikan penugasan atau bobot penilai.'
            : 'Belum ada indikator dengan bobot > 0% untuk peran Anda. Atur bobot melalui akun Admin Sekolah.'}
        </section>
      ) : (
        <>
          {/* Batch Grading Table */}
          <section className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[860px]">
                <thead>
                  <tr className="table-head-navy">
                    <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider w-[290px] sticky left-0 bg-[#0d1636] z-10 border-r border-white/15">
                      Sub-Kriteria &amp; Aksi Cepat
                    </th>
                    {classStudents.map((student) => {
                      const calc = getStudentCalculation(
                        student.id,
                        state.activePeriodId,
                        evaluatorRole
                      );
                      const badge = getPredicateBadgeStyle(calc.predicate);
                      return (
                        <th key={student.id} className="py-2.5 px-2.5 min-w-[180px]">
                          <div className="flex items-center gap-2.5">
                            <StudentAvatar
                              src={student.avatarUrl}
                              name={student.name}
                              sizeClass="w-9 h-9"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {student.name}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5">
                                <span className="font-mono text-xs text-sky-200 tabular-nums">
                                  {formatDisplayScore(calc.numericScore)}
                                </span>
                                {calc.predicate && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                                  >
                                    {calc.predicate}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                  <tr className="bg-[#172654]">
                    <th className="py-2 px-4 sticky left-0 bg-[#172654] z-10 border-r border-white/10 text-left text-[10px] font-bold uppercase tracking-wider text-sky-200">
                      Skala Penilaian
                    </th>
                    {classStudents.map((student) => (
                      <th key={student.id} className="py-1.5 px-2.5 min-w-[180px]">
                        <div className="grid grid-cols-5 gap-0.5">
                          {RATING_SCALE.map((scale) => (
                            <div
                              key={scale.level}
                              title={`${scale.level} · ${scale.predicate} (Skor ${formatScaleScore(scale.score)})`}
                              className="text-center text-[9px] font-bold text-white/90"
                            >
                              {scale.shortLabel}
                            </div>
                          ))}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 bg-white">
                  {visibleAspects.map(({ aspect, indicators }) => (
                    <React.Fragment key={aspect.id}>
                      <tr className="bg-[#f4f7fe]">
                        <td
                          colSpan={classStudents.length + 1}
                          className="py-1.5 px-3 text-[11px] font-display font-bold text-[#0d1636]"
                        >
                          {aspect.order}. {aspect.name}
                        </td>
                      </tr>

                      {indicators.map((ind) => {
                        const myWeight =
                          state.evaluatorWeights[ind.code]?.[evaluatorRole] ?? 0;

                        return (
                          <tr key={ind.code} className="hover:bg-[#f4f7fe]/40">
                            <td className="py-2 px-3 sticky left-0 bg-white z-10 border-r border-slate-100 align-middle">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-mono text-xs font-bold text-[#1d63f5] bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded shrink-0">
                                    {ind.code}
                                  </span>
                                  <span className="text-xs font-bold text-slate-900 truncate">
                                    {ind.name}
                                  </span>
                                </div>
                                <span className="font-mono text-xs font-semibold text-slate-500 shrink-0">
                                  {myWeight}%
                                </span>
                              </div>
                              <p className="mt-0.5 text-[10px] text-slate-500 line-clamp-1">
                                {ind.description}
                              </p>
                              <motion.button
                                type="button"
                                whileTap={locked ? undefined : { scale: 0.94 }}
                                disabled={locked}
                                onClick={() => handleSetAllToB(ind.code, ind.name)}
                                className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                                  locked
                                    ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100 cursor-pointer'
                                }`}
                              >
                                <Zap className="w-3 h-3" />
                                <span>Set Semua ke B</span>
                              </motion.button>
                            </td>

                            {classStudents.map((student) => {
                              const rec = state.assessments.find(
                                (a) =>
                                  a.studentId === student.id &&
                                  a.periodId === state.activePeriodId
                              );
                              const currentVal =
                                rec?.evaluatorScores?.[evaluatorRole]?.[ind.code];

                              return (
                                <td key={student.id} className="py-2 px-2 align-middle">
                                  <div
                                    className="grid grid-cols-5 gap-0.5"
                                    role="radiogroup"
                                    aria-label={`Nilai ${student.name} untuk ${ind.code}`}
                                  >
                                    {RATING_SCALE.map((scale) => {
                                      const active = currentVal === scale.level;
                                      return (
                                        <motion.button
                                          key={scale.level}
                                          type="button"
                                          role="radio"
                                          aria-checked={active}
                                          whileTap={locked ? undefined : { scale: 0.88 }}
                                          transition={SPRING_TACTILE}
                                          disabled={locked}
                                          title={`${scale.level} · ${scale.predicate} (Skor ${formatScaleScore(scale.score)})`}
                                          onClick={() =>
                                            setEvaluatorScore(
                                              student.id,
                                              evaluatorRole,
                                              ind.code,
                                              active ? null : scale.level
                                            )
                                          }
                                          className={`mx-auto flex h-6 w-6 items-center justify-center rounded-md border transition-all ${
                                            locked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                                          } ${
                                            active
                                              ? 'bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white border-transparent shadow-xs'
                                              : 'bg-white text-slate-400 border-slate-300 hover:border-[#1d63f5] hover:bg-[#f4f7fe]'
                                          }`}
                                        >
                                          {active && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                                        </motion.button>
                                      );
                                    })}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Short Notes Section Per Student */}
          <section className="surface-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-4 h-4 text-[#1d63f5]" />
                <div>
                  <h3 className="text-base font-display font-bold text-[#0d1636]">
                    {isBk
                      ? 'Catatan Bimbingan Konseling Per Siswa (Positif & Rahasia)'
                      : `Catatan Singkat ${currentUser?.roleLabel} Per Siswa`}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isBk
                      ? 'Catatan Positif tampil di rapor siswa, sedangkan Catatan Rahasia hanya dapat dibaca oleh Guru Kelas dan Orang Tua.'
                      : 'Tersimpan otomatis ke database sebagai pendukung narasi rapor triwulan.'}
                  </p>
                </div>
              </div>
              <span className="text-xs text-emerald-700 font-bold">
                Auto-Save Aktif
              </span>
            </div>

            <div className="scroll-thin overflow-x-auto">
              <div className="min-w-[680px] space-y-1">
                <div
                  className="grid items-center gap-2 px-2 pb-1"
                  style={noteGridStyle}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Nama Anak
                  </div>
                  {isBk ? (
                    <>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        Catatan Positif (Tampil di Rapor)
                      </div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                        Catatan Rahasia (Guru Kelas &amp; Ortu)
                      </div>
                    </>
                  ) : (
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Catatan Singkat {currentUser?.roleLabel}
                    </div>
                  )}
                </div>

                {classStudents.map((student) => {
                  const rec = state.assessments.find(
                    (a) =>
                      a.studentId === student.id &&
                      a.periodId === state.activePeriodId
                  );

                  return (
                    <div
                      key={student.id}
                      className="grid items-start gap-2 rounded-lg border border-slate-200 bg-[#f8faff] px-2 py-1.5"
                      style={noteGridStyle}
                    >
                      <div className="sticky left-0 z-10 flex min-w-0 items-center gap-2 bg-[#f8faff] pr-2">
                        <StudentAvatar
                          src={student.avatarUrl}
                          name={student.name}
                          sizeClass="w-8 h-8 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-900">
                            {student.name}
                          </div>
                          <div className="truncate text-[10px] text-slate-500">
                            Kelas {student.className} · NIS {student.nis}
                          </div>
                        </div>
                      </div>

                      {isBk ? (
                        <>
                          <textarea
                            rows={2}
                            disabled={locked}
                            aria-label={`Catatan positif ${student.name}`}
                            value={rec?.bkPositiveNote ?? ''}
                            onChange={(e) =>
                              setBkNotes(
                                student.id,
                                e.target.value,
                                rec?.bkConfidentialNote ?? ''
                              )
                            }
                            placeholder="Kekuatan karakter & hal positif siswa..."
                            className="w-full resize-none px-2.5 py-1.5 text-xs bg-white border border-emerald-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-100"
                          />
                          <textarea
                            rows={2}
                            disabled={locked}
                            aria-label={`Catatan rahasia ${student.name}`}
                            value={rec?.bkConfidentialNote ?? ''}
                            onChange={(e) =>
                              setBkNotes(
                                student.id,
                                rec?.bkPositiveNote ?? '',
                                e.target.value
                              )
                            }
                            placeholder="Observasi sensitif / tindak lanjut khusus..."
                            className="w-full resize-none px-2.5 py-1.5 text-xs bg-white border border-rose-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:bg-slate-100"
                          />
                        </>
                      ) : (
                        <textarea
                          rows={2}
                          disabled={locked}
                          aria-label={`Catatan singkat ${student.name}`}
                          value={rec?.teacherNotes?.[evaluatorRole] ?? ''}
                          onChange={(e) =>
                            setTeacherNote(
                              student.id,
                              evaluatorRole,
                              e.target.value
                            )
                          }
                          placeholder={`Observasi singkat perkembangan ${student.nickname}...`}
                          className="w-full resize-none px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d63f5] disabled:bg-slate-100"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Panduan Skala Penilaian 100 Modal */}
      <ModalDialog
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Panduan Skala Penilaian 100"
        subtitle="Acuan cepat Batch Grading (EXC, A, B, C, DEF) · Skala 100"
        icon={<BookOpenCheck className="w-5 h-5" />}
        tone="blue"
        size="lg"
        footer={
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl cursor-pointer"
          >
            Mengerti, Kembali Menilai
          </button>
        }
      >
        <div className="space-y-3">
          {RATING_SCALE.map((scale) => (
            <div
              key={scale.level}
              className={`p-4 rounded-2xl border ${scale.surfaceClass} ${scale.borderClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-white/80 ${scale.textClass}`}>
                    {scale.shortLabel}
                  </span>
                  <span className={`text-sm font-bold ${scale.textClass}`}>
                    {scale.level} — {scale.predicate}
                  </span>
                </div>
                <span className={`font-mono text-xs font-bold ${scale.textClass}`}>
                  Skor {formatScaleScore(scale.score)}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
                {scale.description}
              </p>
            </div>
          ))}
        </div>
      </ModalDialog>
    </div>
  );
};
