import React, { useMemo, useState } from 'react';
import { RefreshCw, Scale, UserCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { getPredicateBadgeStyle } from '../../utils/calculationEngine';
import { SNAPPY_EASE, SPRING_TACTILE } from '../MotionPrimitives';
import { StudentAvatar } from '../StudentAvatar';

export const CalculationAuditView: React.FC = () => {
  const {
    state,
    scopedStudents,
    activeChild,
    activePeriod,
    getStudentCalculation,
  } = useAppState();

  const role = state.session?.role ?? 'admin';
  const isParent = role === 'orang_tua';

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    scopedStudents[0]?.id ?? ''
  );

  const targetStudent = useMemo(() => {
    if (isParent && activeChild) return activeChild;
    return (
      scopedStudents.find((s) => s.id === selectedStudentId) ??
      scopedStudents[0] ??
      null
    );
  }, [isParent, activeChild, scopedStudents, selectedStudentId]);

  const calculation = useMemo(() => {
    if (!targetStudent) return null;
    return getStudentCalculation(targetStudent.id, state.activePeriodId, role);
  }, [targetStudent, getStudentCalculation, state.activePeriodId, role]);

  if (!targetStudent || !calculation) return null;

  const overallBadge = getPredicateBadgeStyle(calculation.predicate);

  return (
    <div className="space-y-6">
      {/* Header & Student Picker */}
      <section className="surface-card p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1d63f5]">
              <Scale className="w-4 h-4" />
              <span>Mesin Kalkulasi Otomatis &amp; Auto-Rebalancing</span>
            </div>
            <h2 className="mt-1 text-lg sm:text-xl font-display font-bold text-[#0d1636]">
              Audit Perhitungan Nilai — {targetStudent.name} ({activePeriod.label})
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Jika ada penilai yang belum mengisi skor, bobotnya otomatis didistribusikan secara proporsional ke penilai lain yang sudah mengisi.
            </p>
          </div>

          <div className="flex items-center gap-4 p-4 rounded-2xl bg-gradient-to-br from-[#0d1636] to-[#1e2e6b] text-white shrink-0 shadow-md">
            <div>
              <div className="text-xs text-sky-200">Skor Akhir Terbobot</div>
              <div className="mt-0.5 font-mono text-2xl font-bold tabular-nums">
                {calculation.numericScore !== null
                  ? calculation.numericScore.toFixed(2)
                  : '—'}{' '}
                <span className="text-xs font-normal text-slate-300">/ 5.00</span>
              </div>
            </div>
            <div
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${overallBadge.bg} ${overallBadge.text} ${overallBadge.border}`}
            >
              {calculation.predicate ?? 'Belum Ada'}
            </div>
          </div>
        </div>

        {/* Conversion Scale Reference */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
            <div className="font-mono font-bold">4.51 – 5.00</div>
            <div className="font-semibold">Exceptional</div>
          </div>
          <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900">
            <div className="font-mono font-bold">3.51 – 4.50</div>
            <div className="font-semibold">A</div>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
            <div className="font-mono font-bold">2.51 – 3.50</div>
            <div className="font-semibold">B</div>
          </div>
          <div className="p-2.5 rounded-xl bg-orange-50 border border-orange-200 text-orange-900">
            <div className="font-mono font-bold">1.51 – 2.50</div>
            <div className="font-semibold">C</div>
          </div>
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900">
            <div className="font-mono font-bold">1.00 – 1.50</div>
            <div className="font-semibold">
              {role === 'siswa' ? 'Perlu Pendampingan' : 'Defisit'}
            </div>
          </div>
        </div>

        {!isParent && (
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 mr-1">
              Audit Siswa:
            </span>
            {scopedStudents.map((s) => {
              const selected = s.id === targetStudent.id;
              return (
                <motion.button
                  key={s.id}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING_TACTILE}
                  onClick={() => setSelectedStudentId(s.id)}
                  className={`relative inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] text-white border-transparent shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-[#f4f7fe]'
                  }`}
                >
                  <StudentAvatar src={s.avatarUrl} name={s.name} sizeClass="w-5 h-5" />
                  <span>
                    {s.nickname} ({s.className})
                  </span>
                </motion.button>
              );
            })}
          </div>
        )}
      </section>

      {/* Aspect-by-Aspect Detailed Calculation Table */}
      <motion.div
        key={targetStudent.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: SNAPPY_EASE }}
        className="space-y-4"
      >
        {calculation.aspectResults.map((ar) => {
          const aspectStyle = getPredicateBadgeStyle(ar.predicate);
          return (
            <section
              key={ar.aspect.id}
              className="surface-card p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-display font-bold text-[#0d1636]">
                    {ar.aspect.order}. {ar.aspect.name}
                  </h3>
                  <div className="text-xs text-slate-500">
                    Bobot Aspek: <span className="font-mono font-semibold text-[#1d63f5]">{ar.aspectWeightPercent}%</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {ar.isRebalanced && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                      <RefreshCw className="w-3 h-3" />
                      <span>Auto-Rebalanced</span>
                    </span>
                  )}
                  <span
                    className={`px-3 py-1 rounded-lg border font-mono text-xs font-bold tabular-nums ${aspectStyle.bg} ${aspectStyle.text} ${aspectStyle.border}`}
                  >
                    {ar.numericScore !== null
                      ? `${ar.numericScore.toFixed(2)} · ${ar.predicate}`
                      : 'Belum Ada Nilai'}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {ar.indicatorResults.map((ind) => {
                  const indStyle = getPredicateBadgeStyle(ind.predicate);
                  return (
                    <div key={ind.code} className="py-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-[#1d63f5] bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                            {ind.code}
                          </span>
                          <span className="text-sm font-bold text-slate-900">
                            {ind.name}
                          </span>
                          <span className="text-xs font-mono text-slate-500">
                            (Bobot Sub: {ind.subWeightPercent}%)
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {ind.selfScore && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#f4f7fe] border border-slate-200 text-xs text-slate-700">
                              <UserCheck className="w-3 h-3" />
                              <span>Siswa (0%): {ind.selfScore}</span>
                            </span>
                          )}
                          {ind.isDisabled ? (
                            <span className="text-xs text-slate-400 font-medium">
                              Dinonaktifkan (0%)
                            </span>
                          ) : (
                            <span
                              className={`px-2.5 py-0.5 rounded-md border font-mono text-xs font-bold tabular-nums ${indStyle.bg} ${indStyle.text} ${indStyle.border}`}
                            >
                              {ind.numericScore !== null
                                ? `${ind.numericScore.toFixed(2)} · ${ind.predicate}`
                                : 'Kosong'}
                            </span>
                          )}
                        </div>
                      </div>

                      {!ind.isDisabled && (
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {ind.activeEvaluators.map((ev) => (
                            <div
                              key={ev.role}
                              className="px-2.5 py-1 rounded-lg bg-[#f8faff] border border-slate-200 text-slate-700"
                            >
                              <span className="font-semibold">{ev.label}:</span>{' '}
                              <span className="font-mono font-bold text-slate-900">
                                {ev.ratingLevel} ({ev.numericValue})
                              </span>{' '}
                              <span className="text-slate-500 font-mono">
                                · {ev.configuredWeight}%
                                {ev.effectiveWeight !== ev.configuredWeight && (
                                  <span className="text-amber-700 font-bold">
                                    {' '}
                                    → {ev.effectiveWeight}%
                                  </span>
                                )}
                              </span>
                            </div>
                          ))}

                          {ind.missingEvaluators.map((m) => (
                            <div
                              key={m.role}
                              className="px-2.5 py-1 rounded-lg bg-amber-50/70 border border-amber-200 text-amber-800"
                            >
                              {m.label} ({m.configuredWeight}%): Belum mengisi →
                              didistribusikan
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </motion.div>
    </div>
  );
};
