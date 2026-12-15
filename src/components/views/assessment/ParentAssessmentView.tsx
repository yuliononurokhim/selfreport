import React, { useMemo } from 'react';
import {
  Eraser,
  Home,
  Lock,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../../context/AppStateContext';
import {
  MASTER_ASPECTS,
  PARENT_FRIENDLY_PROMPTS,
  RATING_SCALE,
  TOTAL_INDICATORS_COUNT,
} from '../../../data/seedData';
import {
  getAssignedIndicatorsForRole,
  getPredicateBadgeStyle,
} from '../../../utils/calculationEngine';
import {
  filterIndicatorsByAssignment,
  getAssignedAspects,
  getViewerAssignedAspectIds,
  hasActiveAssignment,
} from '../../../utils/assignmentUtils';
import { AnimatedSegmentedTabs, SPRING_TACTILE } from '../../MotionPrimitives';
import { StudentAvatar } from '../../StudentAvatar';

export const ParentAssessmentView: React.FC = () => {
  const {
    state,
    currentUser,
    activeChild,
    linkedChildren,
    switchActiveChild,
    activePeriod,
    setEvaluatorScore,
    setTeacherNote,
    getStudentCalculation,
    isReportLocked,
  } = useAppState();

  // Penugasan massal per peran Orang Tua (fallback ke penugasan akun lama).
  const assignmentIds = getViewerAssignedAspectIds(
    'orang_tua',
    currentUser,
    null,
    state.roleAspectAssignments
  );

  const assignedIndicators = useMemo(() => {
    return filterIndicatorsByAssignment(
      getAssignedIndicatorsForRole('orang_tua', state.evaluatorWeights),
      assignmentIds
    );
  }, [state.evaluatorWeights, assignmentIds]);

  const hasTaskAssignment = hasActiveAssignment(assignmentIds);
  const taskAspects = useMemo(() => getAssignedAspects(assignmentIds), [assignmentIds]);

  const assignedByAspect = useMemo(() => {
    const codeSet = new Set(assignedIndicators.map((i) => i.code));
    return MASTER_ASPECTS.map((aspect) => ({
      aspect,
      indicators: aspect.indicators.filter((ind) => codeSet.has(ind.code)),
    })).filter((g) => g.indicators.length > 0);
  }, [assignedIndicators]);

  if (!activeChild) {
    return (
      <div className="surface-card p-8 text-center text-sm text-slate-600">
        Belum ada profil anak yang terhubung ke akun Orang Tua Anda.
      </div>
    );
  }

  const locked = isReportLocked(activeChild.className);
  const record = state.assessments.find(
    (a) => a.studentId === activeChild.id && a.periodId === state.activePeriodId
  );
  const myScores = record?.evaluatorScores?.orang_tua ?? {};
  const filledCount = assignedIndicators.filter((i) => Boolean(myScores[i.code])).length;
  const calculation = getStudentCalculation(
    activeChild.id,
    state.activePeriodId,
    'orang_tua'
  );
  const badge = getPredicateBadgeStyle(calculation.predicate);

  return (
    <div className="space-y-6">
      {/* Child Profile Header + Switch Child */}
      <section className="surface-card p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <StudentAvatar
              src={activeChild.avatarUrl}
              name={activeChild.name}
              sizeClass="w-16 h-16"
            />
            <div>
              <div className="text-xs font-bold text-amber-700">
                Observasi Orang Tua di Rumah · {activePeriod.label}
              </div>
              <h2 className="mt-0.5 text-xl font-display font-bold text-[#0d1636]">
                {activeChild.name} · Kelas {activeChild.className}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Menampilkan {assignedIndicators.length} dari {TOTAL_INDICATORS_COUNT} poin pengamatan rumah yang memiliki bobot Orang Tua &gt; 0% ({filledCount}/{assignedIndicators.length} terisi).
              </p>
              {hasTaskAssignment ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-bold text-slate-600">
                    Tugas pengamatan Anda:
                  </span>
                  {taskAspects.map((aspect) => (
                    <span
                      key={aspect.id}
                      className="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-semibold"
                    >
                      {aspect.order}. {aspect.name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-[11px] font-medium text-slate-500">
                  Seluruh aspek dengan bobot Orang Tua aktif. Admin dapat
                  mempersempit tugas melalui menu Penugasan.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {linkedChildren.length > 1 && (
              <AnimatedSegmentedTabs
                layoutId="parent-assessment-child-switch"
                variant="navy"
                activeId={activeChild.id}
                onChange={switchActiveChild}
                items={linkedChildren.map((child) => ({
                  id: child.id,
                  label: `${child.nickname} (${child.className})`,
                }))}
              />
            )}

            <div className="px-4 py-2 rounded-2xl bg-gradient-to-br from-[#0d1636] to-[#1e2e6b] text-white flex items-center gap-3 shadow-sm">
              <div className="text-right">
                <div className="text-[11px] text-sky-200">Indeks Gabungan</div>
                <div className="font-mono text-base font-bold tabular-nums">
                  {calculation.numericScore !== null
                    ? calculation.numericScore.toFixed(2)
                    : '—'}
                </div>
              </div>
              {calculation.predicate && (
                <span
                  className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                >
                  {calculation.predicate}
                </span>
              )}
            </div>
          </div>
        </div>

        {(record?.bkPositiveNote || record?.bkConfidentialNote) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-4 border-t border-slate-100">
            {record.bkPositiveNote && (
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Catatan Positif Guru BK</span>
                </div>
                <p className="mt-1 text-emerald-900/90 leading-relaxed">
                  {record.bkPositiveNote}
                </p>
              </div>
            )}
            {record.bkConfidentialNote && (
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-amber-900">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Catatan Khusus Guru BK (Hanya Guru Kelas &amp; Orang Tua)</span>
                </div>
                <p className="mt-1 text-amber-900/90 leading-relaxed">
                  {record.bkConfidentialNote}
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {locked && (
        <div className="flex items-center gap-3 px-4 py-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Rapor Triwulan Kelas {activeChild.className} telah dikunci oleh Guru Kelas sehingga isian tidak dapat diubah.
          </span>
        </div>
      )}

      {assignedByAspect.length === 0 ? (
        <section className="surface-card p-10 text-center text-sm text-slate-600">
          {hasTaskAssignment
            ? 'Tidak ada poin pengamatan pada aspek tugas Anda. Hubungi Admin Sekolah untuk menyesuaikan penugasan.'
            : 'Saat ini Admin Sekolah belum mengaktifkan bobot penilaian Orang Tua (> 0%).'}
        </section>
      ) : (
        <div className="space-y-5">
          {assignedByAspect.map(({ aspect, indicators }) => (
            <section
              key={aspect.id}
              className="surface-card p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-display font-bold text-[#0d1636]">
                    {aspect.order}. {aspect.childFriendlyName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Aspek {aspect.name} · {indicators.length} poin observasi rumah
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {indicators.map((ind) => {
                  const friendly = PARENT_FRIENDLY_PROMPTS[ind.code];
                  const currentVal = myScores[ind.code];
                  const myWeight =
                    state.evaluatorWeights[ind.code]?.orang_tua ?? 0;

                  return (
                    <div
                      key={ind.code}
                      className="grid grid-cols-1 gap-3 p-4 rounded-2xl bg-[#f8faff] border border-slate-200/80 md:grid-cols-[minmax(0,0.9fr)_minmax(25rem,1.3fr)] md:items-center"
                    >
                      <div className="min-w-0 border-b border-slate-200 pb-3 md:border-b-0 md:border-r md:pb-0 md:pr-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                            {ind.code}
                          </span>
                          <h4 className="text-base font-bold text-slate-900">
                            {friendly?.title ?? ind.name}
                          </h4>
                        </div>
                        <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                          {friendly?.question ?? ind.description}
                        </p>
                        <span className="mt-2 inline-flex rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 text-[10px] font-mono font-bold text-[#1d63f5]">
                          Bobot Ortu: {myWeight}%
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">
                        {RATING_SCALE.map((scale) => {
                          const isActive = currentVal === scale.level;
                          return (
                            <motion.button
                              key={scale.level}
                              type="button"
                              whileTap={locked ? undefined : { scale: 0.94 }}
                              transition={SPRING_TACTILE}
                              disabled={locked}
                              onClick={() =>
                                setEvaluatorScore(
                                  activeChild.id,
                                  'orang_tua',
                                  ind.code,
                                  scale.level
                                )
                              }
                              className={`min-h-11 px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold border transition-all text-center ${
                                locked
                                  ? 'cursor-not-allowed opacity-70'
                                  : 'cursor-pointer'
                              } ${
                                isActive
                                  ? 'bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] text-white border-transparent shadow-sm scale-[1.02]'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-[#f4f7fe]'
                              }`}
                            >
                              {scale.level === 'Defisit'
                                ? 'Perlu Pendampingan (1)'
                                : `${scale.level} · ${scale.predicate} (${scale.score})`}
                            </motion.button>
                          );
                        })}

                        {currentVal && !locked && (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() =>
                              setEvaluatorScore(
                                activeChild.id,
                                'orang_tua',
                                ind.code,
                                null
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                          >
                            <Eraser className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </motion.button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Catatan Observasi di Rumah */}
      <section className="surface-card p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Home className="w-4 h-4 text-amber-600" />
            <div>
              <h3 className="text-base font-display font-bold text-[#0d1636]">
                Catatan Observasi di Rumah ({activeChild.nickname})
              </h3>
              <p className="text-xs text-slate-500">
                Ceritakan kebiasaan baik, tantangan, atau momen berkesan ananda di rumah selama {activePeriod.label}
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-emerald-700">
            Tersimpan Otomatis
          </span>
        </div>

        <textarea
          rows={3}
          disabled={locked}
          value={record?.teacherNotes?.orang_tua ?? ''}
          onChange={(e) =>
            setTeacherNote(activeChild.id, 'orang_tua', e.target.value)
          }
          placeholder={`Tuliskan catatan observasi rumah untuk ${activeChild.name}...`}
          className="w-full px-4 py-3 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white disabled:opacity-70"
        />
      </section>
    </div>
  );
};
