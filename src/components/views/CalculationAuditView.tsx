import React, { useMemo, useState } from 'react';
import { AlertCircle, ChevronDown, RefreshCw, Scale, UserCheck, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { getPredicateBadgeStyle } from '../../utils/calculationEngine';
import { getViewerAssignedAspectIds } from '../../utils/assignmentUtils';
import { SNAPPY_EASE, SPRING_TACTILE } from '../MotionPrimitives';
import { StudentAvatar } from '../StudentAvatar';

export const CalculationAuditView: React.FC = () => {
  const {
    state,
    scopedStudents,
    activeChild,
    currentUser,
    currentStudentUser,
    activePeriod,
    getStudentCalculation,
  } = useAppState();

  const role = state.session?.role ?? 'admin';
  const isParent = role === 'orang_tua';

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    scopedStudents[0]?.id ?? ''
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedAspectIds, setExpandedAspectIds] = useState<string[]>([]);

  const toggleAspect = (aspectId: string) => {
    setExpandedAspectIds((prev) =>
      prev.includes(aspectId)
        ? prev.filter((id) => id !== aspectId)
        : [...prev, aspectId]
    );
  };

  const targetStudent = useMemo(() => {
    if (isParent && activeChild) return activeChild;
    return (
      scopedStudents.find((s) => s.id === selectedStudentId) ??
      scopedStudents[0] ??
      null
    );
  }, [isParent, activeChild, scopedStudents, selectedStudentId]);

  const visibleStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return scopedStudents;
    return scopedStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.nickname.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q)
    );
  }, [scopedStudents, searchTerm]);

  const calculation = useMemo(() => {
    if (!targetStudent) return null;
    return getStudentCalculation(targetStudent.id, state.activePeriodId, role);
  }, [targetStudent, getStudentCalculation, state.activePeriodId, role]);

  const viewerAssignment = useMemo(
    () =>
      getViewerAssignedAspectIds(
        role,
        currentUser,
        currentStudentUser,
        state.roleAspectAssignments
      ),
    [role, currentUser, currentStudentUser, state.roleAspectAssignments]
  );
  const visibleAspectResults = useMemo(() => {
    if (!calculation) return [];
    if (isParent || !viewerAssignment?.length) return calculation.aspectResults;
    const allowed = new Set(viewerAssignment);
    return calculation.aspectResults.filter((ar) => allowed.has(ar.aspect.id));
  }, [calculation, isParent, viewerAssignment]);

  if (!targetStudent || !calculation) return null;

  const overallBadge = getPredicateBadgeStyle(calculation.predicate);

  const scaleItems = [
    { range: '90.20 – 100.00', label: 'Exceptional', className: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
    { range: '70.20 – 90.19', label: 'A', className: 'bg-sky-50 border-sky-200 text-sky-900' },
    { range: '50.20 – 70.19', label: 'B', className: 'bg-amber-50 border-amber-200 text-amber-900' },
    { range: '30.20 – 50.19', label: 'C', className: 'bg-orange-50 border-orange-200 text-orange-900' },
    {
      range: '0.00 – 30.19',
      label: role === 'siswa' ? 'Perlu Pendampingan' : 'Defisit',
      className: 'bg-rose-50 border-rose-200 text-rose-900',
    },
  ];

  // Panel detail nilai: dipakai di kolom kanan (non-orang tua) atau penuh lebar.
  const detailPanel = (
    <motion.div
      key={targetStudent.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: SNAPPY_EASE }}
      className="space-y-3"
    >
      {visibleAspectResults.map((ar) => {
        const aspectStyle = getPredicateBadgeStyle(ar.predicate);
        const emptyCount = ar.indicatorResults.filter(
          (ind) => !ind.isDisabled && ind.numericScore === null
        ).length;
        const expanded = expandedAspectIds.includes(ar.aspect.id);

        return (
          <section key={ar.aspect.id} className="surface-card overflow-hidden">
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => toggleAspect(ar.aspect.id)}
              className="flex w-full flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 text-left hover:bg-[#f8faff] transition-colors cursor-pointer"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform ${
                    expanded ? 'rotate-180' : ''
                  }`}
                />
                <h3 className="text-[11px] font-display font-bold text-[#0d1636] truncate" title={`${ar.aspect.order}. ${ar.aspect.name}`}>
                  {ar.aspect.order}. {ar.aspect.name}
                </h3>
                <span className="hidden sm:inline text-[10px] text-slate-500 shrink-0">
                  Bobot {ar.aspectWeightPercent}%
                </span>
                {emptyCount > 0 && (
                  <span
                    title={`${emptyCount} indikator belum diisi`}
                    className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 shrink-0"
                  >
                    <AlertCircle className="w-3 h-3" />
                    {emptyCount} belum diisi
                  </span>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                {ar.isRebalanced && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-800">
                    <RefreshCw className="w-3 h-3" />
                    Auto-Rebalanced
                  </span>
                )}
                <span
                  className={`px-1.5 py-0.5 rounded-md border font-mono text-[10px] font-bold tabular-nums ${aspectStyle.bg} ${aspectStyle.text} ${aspectStyle.border}`}
                >
                  {ar.numericScore !== null
                    ? `${ar.numericScore.toFixed(2)} / 100 · ${ar.predicate}`
                    : 'Belum Ada Nilai'}
                </span>
              </div>
            </button>

            {expanded && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15, ease: SNAPPY_EASE }}
                className="divide-y divide-slate-100 border-t border-slate-100 p-3"
              >
                {ar.indicatorResults.map((ind) => {
                  const indStyle = getPredicateBadgeStyle(ind.predicate);
                  return (
                    <div key={ind.code} className="py-1.5 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[10px] font-bold text-[#1d63f5] bg-sky-50 border border-slate-200 px-1 py-0.5 rounded">
                            {ind.code}
                          </span>
                          <span className="text-xs font-bold text-slate-900">
                            {ind.name}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">
                            (Bobot Sub: {ind.subWeightPercent}%)
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {!isParent &&
                            ind.selfScore &&
                            !ind.activeEvaluators.some(
                              (evaluator) => evaluator.role === 'siswa'
                            ) && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#f4f7fe] border border-slate-200 text-[10px] text-slate-700">
                              <UserCheck className="w-3 h-3" />
                              Siswa ({state.evaluatorWeights[ind.code]?.siswa ?? 0}%):{' '}
                              {ind.selfScore}
                            </span>
                            )}
                          {ind.isDisabled ? (
                            <span className="text-[10px] text-slate-400 font-medium">
                              Dinonaktifkan (0%)
                            </span>
                          ) : (
                            <span
                              className={`px-1.5 py-0.5 rounded-md border font-mono text-[10px] font-bold tabular-nums ${indStyle.bg} ${indStyle.text} ${indStyle.border}`}
                            >
                              {ind.numericScore !== null
                                ? `${ind.numericScore.toFixed(2)} / 100 · ${ind.predicate}`
                                : 'Kosong'}
                            </span>
                          )}
                        </div>
                      </div>

                      {!ind.isDisabled && (
                        <div className="flex flex-wrap items-center gap-1 text-[10px]">
                          {!isParent && ind.activeEvaluators.map((ev) => (
                            <div
                              key={ev.role}
                              className="px-1.5 py-0.5 rounded-md bg-[#f8faff] border border-slate-200 text-slate-700"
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

                          {!isParent && ind.missingEvaluators.map((m) => (
                            <div
                              key={m.role}
                              className="px-1.5 py-0.5 rounded-md bg-amber-50/70 border border-amber-200 text-amber-800"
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
              </motion.div>
            )}
          </section>
        );
      })}
    </motion.div>
  );

  return (
    <div className="space-y-3">
      {/* Header ringkas: identitas siswa, skor akhir, dan skala konversi */}
      <section className="surface-card p-2.5 sm:p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[#1d63f5]">
              <Scale className="w-3.5 h-3.5" />
              {isParent
                ? 'Skor Gabungan · Semua Penilai'
                : 'Audit Skor Terbobot · Auto-Rebalancing'}
            </div>
            <h2 className="mt-0.5 text-sm font-display font-extrabold text-[#0d1636] truncate">
              {targetStudent.name} · {activePeriod.label}
            </h2>
          </div>

          <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-gradient-to-br from-[#0d1636] to-[#1e2e6b] text-white shrink-0 shadow-sm">
            <div>
              <div className="text-[9px] text-sky-200">
                {isParent ? 'Skor Gabungan' : 'Skor Akhir'}
              </div>
              <div className="font-mono text-base font-bold tabular-nums">
                {calculation.numericScore !== null
                  ? calculation.numericScore.toFixed(2)
                  : '—'}{' '}
                <span className="text-[9px] font-normal text-slate-300">/ 100</span>
              </div>
            </div>
            <div
              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${overallBadge.bg} ${overallBadge.text} ${overallBadge.border}`}
            >
              {calculation.predicate ?? 'Belum Ada'}
            </div>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {scaleItems.map((scale) => (
            <div
              key={scale.range}
              className={`rounded-md border px-1.5 py-1 text-[9px] ${scale.className}`}
            >
              <span className="font-mono font-bold">{scale.range}</span>
              <span className="ml-1 font-semibold">{scale.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Master-Detail: daftar siswa di kiri, detail nilai di kanan */}
      {!isParent && (
        <div className="flex flex-col gap-3 lg:h-[calc(100vh-216px)] lg:min-h-[360px] lg:flex-row">
          <aside className="surface-card flex w-full shrink-0 flex-col overflow-hidden lg:w-56 xl:w-64">
            <div className="shrink-0 border-b border-slate-100 p-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari siswa..."
                  className="w-full pl-8 pr-2 py-1.5 text-[11px] border border-slate-200 rounded-md focus:outline-none focus:border-[#1d63f5] focus:ring-1 focus:ring-[#1d63f5]/40"
                />
              </div>
            </div>
            <div className="scroll-thin max-h-64 space-y-1 overflow-y-auto p-2 lg:max-h-none lg:min-h-0 lg:flex-1">
              {visibleStudents.map((s) => {
                const selected = s.id === targetStudent.id;
                return (
                  <motion.button
                    key={s.id}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_TACTILE}
                    onClick={() => setSelectedStudentId(s.id)}
                    className={`relative flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] font-bold border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] text-white border-transparent shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-[#f4f7fe]'
                    }`}
                  >
                    <StudentAvatar
                      src={s.avatarUrl}
                      name={s.name}
                      sizeClass="w-5 h-5 shrink-0"
                    />
                    <span className="min-w-0 truncate" title={`${s.name} · Kelas ${s.className} · NIS ${s.nis}`}>
                      {s.nickname}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </aside>

          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto pr-1 lg:overflow-y-auto">
            {detailPanel}
          </div>
        </div>
      )}

      {/* Orang tua: tampilkan langsung panel detail tanpa daftar siswa */}
      {isParent && detailPanel}
    </div>
  );
};
