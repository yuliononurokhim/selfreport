import React, { useMemo } from 'react';
import {
  Check,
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
import { formatDisplayScore, formatScaleScore } from '../../../utils/scoreDisplay';
import { AnimatedSegmentedTabs, SPRING_TACTILE } from '../../MotionPrimitives';
import { StudentAvatar } from '../../StudentAvatar';
import { TeacherProgressSummary } from '../../TeacherProgressSummary';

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
                  {formatDisplayScore(calculation.numericScore)}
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

      <section className="surface-card p-6">
        <TeacherProgressSummary
          state={state}
          student={activeChild}
          periodId={state.activePeriodId}
        />
      </section>

      {assignedByAspect.length === 0 ? (
        <section className="surface-card p-10 text-center text-sm text-slate-600">
          {hasTaskAssignment
            ? 'Tidak ada poin pengamatan pada aspek tugas Anda. Hubungi Admin Sekolah untuk menyesuaikan penugasan.'
            : 'Saat ini Admin Sekolah belum mengaktifkan bobot penilaian Orang Tua (> 0%).'}
        </section>
      ) : (
        <div className="space-y-4">
          {assignedByAspect.map(({ aspect, indicators }) => (
            <section
              key={aspect.id}
              className="surface-card p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-display font-bold text-[#0d1636]">
                    {aspect.order}. {aspect.childFriendlyName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Aspek {aspect.name} · {indicators.length} poin observasi rumah
                  </p>
                </div>
              </div>

              <div className="scroll-thin overflow-x-auto">
                <div className="min-w-[480px] space-y-1">
                  <div
                    className="grid items-center gap-1 px-2 pb-0.5"
                    style={{ gridTemplateColumns: 'minmax(0, 1fr) repeat(5, 1.75rem)' }}
                  >
                    <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      Poin Pengamatan
                    </div>
                    {RATING_SCALE.map((scale) => (
                      <div
                        key={scale.level}
                        title={`${scale.level} · ${scale.predicate} (Skor ${formatScaleScore(scale.score)})`}
                        className="text-center text-[9px] font-bold uppercase tracking-wider text-slate-500"
                      >
                        {scale.shortLabel}
                      </div>
                    ))}
                  </div>

                  {indicators.map((ind) => {
                    const friendly = PARENT_FRIENDLY_PROMPTS[ind.code];
                    const currentVal = myScores[ind.code];
                    const myWeight =
                      state.evaluatorWeights[ind.code]?.orang_tua ?? 0;

                    return (
                      <div
                        key={ind.code}
                        className="grid items-center gap-1 rounded-lg border border-slate-200 bg-[#f8faff] px-2 py-1.5"
                        style={{ gridTemplateColumns: 'minmax(0, 1fr) repeat(5, 1.75rem)' }}
                        role="radiogroup"
                        aria-label={`Penilaian ${ind.code}`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded shrink-0">
                              {ind.code}
                            </span>
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {friendly?.title ?? ind.name}
                            </span>
                            <span className="text-[10px] font-mono font-semibold text-[#1d63f5] shrink-0">
                              Bobot Ortu: {myWeight}%
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-600 leading-snug line-clamp-1">
                            {friendly?.question ?? ind.description}
                          </p>
                        </div>

                        {RATING_SCALE.map((scale) => {
                          const isActive = currentVal === scale.level;
                          return (
                            <motion.button
                              key={scale.level}
                              type="button"
                              role="radio"
                              aria-checked={isActive}
                              whileTap={locked ? undefined : { scale: 0.9 }}
                              transition={SPRING_TACTILE}
                              disabled={locked}
                              title={`${scale.level} · ${scale.predicate} (Skor ${formatScaleScore(scale.score)})`}
                              onClick={() =>
                                setEvaluatorScore(
                                  activeChild.id,
                                  'orang_tua',
                                  ind.code,
                                  isActive ? null : scale.level
                                )
                              }
                              className={`mx-auto flex h-7 w-7 items-center justify-center rounded-md border transition-all ${
                                locked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                              } ${
                                isActive
                                  ? 'bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white border-transparent shadow-xs'
                                  : 'bg-white text-slate-400 border-slate-300 hover:border-[#1d63f5] hover:bg-[#f4f7fe]'
                              }`}
                            >
                              {isActive && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                            </motion.button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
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
