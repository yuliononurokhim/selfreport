import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  LockOpen,
  Presentation,
  Printer,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { ADULT_EVALUATORS, MASTER_ASPECTS } from '../../data/seedData';
import { getAssignedIndicatorsForRole, getPredicateBadgeStyle } from '../../utils/calculationEngine';
import { getLinkedStudentsForAccount } from '../../utils/accountUtils';
import { hasActiveAssignment } from '../../utils/assignmentUtils';
import { ConfirmDialog } from '../ModalDialog';
import { AnimatedSegmentedTabs, SPRING_TACTILE } from '../MotionPrimitives';
import { StudentAvatar } from '../StudentAvatar';

interface GuruKelasMonitoringSectionProps {
  onStartPresentation: (studentId: string) => void;
  onOpenPrint: (studentId: string | string[]) => void;
  onOpenPrintAll: () => void;
}

export const GuruKelasMonitoringSection: React.FC<GuruKelasMonitoringSectionProps> = ({
  onStartPresentation,
  onOpenPrint,
  onOpenPrintAll,
}) => {
  const {
    state,
    activePeriod,
    availableClasses,
    activeHomeroomClass,
    setActiveHomeroomClass,
    scopedStudents,
    isReportLocked,
    getReportLockInfo,
    togglePublishReport,
    getStudentCalculation,
  } = useAppState();

  const className = activeHomeroomClass;
  const locked = isReportLocked(className);
  const lockInfo = getReportLockInfo(className);
  const [lockModalAction, setLockModalAction] = useState<'lock' | 'unlock' | null>(null);

  const studentProgressRows = useMemo(() => {
    return scopedStudents.map((student) => {
      const rec = state.assessments.find(
        (a) => a.studentId === student.id && a.periodId === state.activePeriodId
      );

      const evaluatorStatus = ADULT_EVALUATORS.map((ev) => {
        const assignedAspectIds = new Set(
          state.accounts
            .filter(
              (account) =>
                account.role === ev.role &&
                (ev.role === 'guru_kelas'
                  ? account.assignedClass === student.className
                  : ev.role === 'orang_tua'
                  ? getLinkedStudentsForAccount(account, state.students).some(
                      (child) => child.id === student.id
                    )
                  : true)
            )
            .flatMap((account) =>
              hasActiveAssignment(account.assignedAspectIds) &&
              account.assignedAspectIds
                ? account.assignedAspectIds
                : MASTER_ASPECTS.map((aspect) => aspect.id)
            )
        );
        const requiredCodes = getAssignedIndicatorsForRole(
          ev.role,
          state.evaluatorWeights
        )
          .filter((indicator) => assignedAspectIds.has(indicator.aspectId))
          .map((indicator) => indicator.code);
        const total = requiredCodes.length;
        const scores = rec?.evaluatorScores?.[ev.role] ?? {};
        const filled = requiredCodes.filter((c) => Boolean(scores[c])).length;
        const pct = total > 0 ? Math.round((filled / total) * 100) : 100;
        return {
          role: ev.role,
          shortLabel: ev.shortLabel,
          filled,
          total,
          pct,
        };
      });

      const studentAssignedAspectIds =
        hasActiveAssignment(student.assignedAspectIds) &&
        student.assignedAspectIds
          ? student.assignedAspectIds
          : MASTER_ASPECTS.map((aspect) => aspect.id);
      const studentSelfTotal = studentAssignedAspectIds.length;
      const studentSelfFilled = studentAssignedAspectIds.filter((id) =>
        Boolean(rec?.aspectSelfScores?.[id])
      ).length;
      const studentSelfPct =
        studentSelfTotal > 0
          ? Math.round((studentSelfFilled / studentSelfTotal) * 100)
          : 0;

      const calc = getStudentCalculation(
        student.id,
        state.activePeriodId,
        'guru_kelas'
      );

      return {
        student,
        rec,
        evaluatorStatus,
        studentSelfFilled,
        studentSelfTotal,
        studentSelfPct,
        calc,
      };
    });
  }, [
    scopedStudents,
    state.accounts,
    state.assessments,
    state.students,
    state.activePeriodId,
    state.evaluatorWeights,
    getStudentCalculation,
  ]);

  const overallSummary = useMemo(() => {
    let totalUnits = 0;
    let filledUnits = 0;

    for (const row of studentProgressRows) {
      for (const ev of row.evaluatorStatus) {
        totalUnits += ev.total;
        filledUnits += ev.filled;
      }
      totalUnits += row.studentSelfTotal;
      filledUnits += row.studentSelfFilled;
    }

    const percent = totalUnits > 0 ? Math.round((filledUnits / totalUnits) * 100) : 0;
    return { totalUnits, filledUnits, percent };
  }, [studentProgressRows]);
  const overallPercentLabel =
    overallSummary.totalUnits > 0 ? `${overallSummary.percent}%` : '—';

  return (
    <div className="space-y-6">
      {/* Monitoring Header + Publish Action */}
      <section className="surface-card p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="text-xs font-bold text-[#1d63f5]">
              Dashboard Monitoring Guru Kelas {className} · {activePeriod.label}
            </div>
            <h3 className="mt-1 text-lg font-display font-bold text-[#0d1636]">
              Progres Kelengkapan Input Lintas Penilai
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Pantau pengisian nilai dari seluruh guru mapel, BK, orang tua, dan refleksi mandiri siswa sebelum mengunci dan menerbitkan rapor triwulan.
            </p>
            {availableClasses.length > 1 && (
              <div className="mt-3">
                <AnimatedSegmentedTabs
                  layoutId="monitoring-class-switch"
                  variant="navy"
                  activeId={className}
                  onChange={setActiveHomeroomClass}
                  items={availableClasses.map((cls) => ({
                    id: cls,
                    label: `Kelas ${cls}`,
                  }))}
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={onOpenPrintAll}
              disabled={scopedStudents.length === 0}
              className="inline-flex items-center gap-2 px-4 py-3 text-xs font-bold text-[#1d63f5] bg-white hover:bg-sky-50 border border-sky-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              title="Unduh seluruh rapor siswa di kelas aktif"
            >
              <Printer className="w-4 h-4" />
              <span>Unduh Semua Rapor</span>
            </motion.button>
            <div className="px-4 py-2.5 rounded-xl bg-[#f4f7fe] border border-slate-200 text-right">
              <div className="text-[11px] font-semibold text-slate-500">Kelengkapan Kelas</div>
              <div className="font-mono text-lg font-bold text-[#0d1636] tabular-nums">
                {overallPercentLabel}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({overallSummary.filledUnits}/{overallSummary.totalUnits})
                </span>
              </div>
            </div>

            {locked ? (
              <motion.button
                type="button"
                whileHover={{ y: -1.5 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                onClick={() => setLockModalAction('unlock')}
                className="inline-flex items-center gap-2 px-4 py-3 text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <LockOpen className="w-4 h-4" />
                <span>Buka Kunci Rapor</span>
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                onClick={() => setLockModalAction('lock')}
                className="btn-sheen inline-flex items-center gap-2 px-4 py-3 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl shadow-[0_8px_18px_-6px_rgba(22,184,100,0.55)] cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-4 h-4" />
                <span>Kunci &amp; Terbitkan Rapor Triwulan</span>
              </motion.button>
            )}
          </div>
        </div>

        {locked && lockInfo && (
          <div className="mt-4 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>Rapor Triwulan {activePeriod.label} Kelas {className} Telah Dikunci &amp; Diterbitkan</strong>{' '}
              oleh {lockInfo.publishedBy} pada{' '}
              {new Date(lockInfo.publishedAt).toLocaleString('id-ID')}. Seluruh form input kini berstatus baca-saja.
            </span>
          </div>
        )}

        {/* Monitoring Matrix Table with Navy Header */}
        <div className="mt-5 overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="table-head-navy text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3.5 px-4">Siswa Kelas {className}</th>
                {ADULT_EVALUATORS.map((ev) => (
                  <th key={ev.role} className="py-3.5 px-2.5 text-center">
                    {ev.shortLabel}
                  </th>
                ))}
                <th className="py-3.5 px-2.5 text-center">Siswa (9 Aspek)</th>
                <th className="py-3.5 px-3 text-right">Skor Akhir</th>
                <th className="py-3.5 px-4 text-right">SLC &amp; Cetak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs bg-white">
              {studentProgressRows.map((row) => {
                const badge = getPredicateBadgeStyle(row.calc.predicate);
                return (
                  <tr key={row.student.id} className="hover:bg-[#f4f7fe]/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <StudentAvatar
                          src={row.student.avatarUrl}
                          name={row.student.name}
                          sizeClass="w-9 h-9"
                        />
                        <div>
                          <div className="font-bold text-slate-900">
                            {row.student.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            NIS {row.student.nis}
                          </div>
                        </div>
                      </div>
                    </td>

                    {row.evaluatorStatus.map((st) => (
                      <td key={st.role} className="py-3.5 px-2.5 text-center">
                        <div
                          className={`inline-flex flex-col items-center px-2 py-1 rounded-lg border font-mono tabular-nums ${
                            st.total === 0
                              ? 'bg-slate-50 border-slate-200 text-slate-400'
                              : st.pct === 100
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : st.filled > 0
                              ? 'bg-amber-50 border-amber-200 text-amber-800'
                              : 'bg-rose-50 border-rose-200 text-rose-800'
                          }`}
                        >
                          <span className="font-bold text-[11px]">
                            {st.total === 0 ? '—' : `${st.pct}%`}
                          </span>
                          <span className="text-[10px] opacity-80">
                            {st.filled}/{st.total}
                          </span>
                        </div>
                      </td>
                    ))}

                    <td className="py-3.5 px-2.5 text-center">
                      <div
                        className={`inline-flex flex-col items-center px-2 py-1 rounded-lg border font-mono tabular-nums ${
                          row.studentSelfTotal === 0
                            ? 'bg-slate-50 border-slate-200 text-slate-400'
                            : row.studentSelfPct === 100
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : row.studentSelfFilled > 0
                            ? 'bg-sky-50 border-sky-200 text-sky-800'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                        }`}
                      >
                        <span className="font-bold text-[11px]">
                          {row.studentSelfTotal === 0
                            ? '—'
                            : `${row.studentSelfPct}%`}
                        </span>
                        <span className="text-[10px] opacity-80">
                          {row.studentSelfFilled}/{row.studentSelfTotal}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 text-right">
                      <div className="font-mono font-bold text-[#0d1636] tabular-nums">
                        {row.calc.numericScore !== null
                          ? `${row.calc.numericScore.toFixed(2)} / 100`
                          : '—'}
                      </div>
                      {row.calc.predicate && (
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded border text-[10px] font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                        >
                          {row.calc.predicate}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <motion.button
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.94 }}
                          onClick={() => onStartPresentation(row.student.id)}
                          title="Mulai Presentasi SLC"
                          className="btn-sheen inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] shadow-xs cursor-pointer"
                        >
                          <Presentation className="w-3.5 h-3.5" />
                          <span>SLC</span>
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => onOpenPrint(row.student.id)}
                          title="Cetak / Simpan PDF Rapor"
                          className="p-1.5 rounded-lg text-slate-700 bg-[#f4f7fe] hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
                          aria-label={`Cetak rapor ${row.student.name}`}
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </motion.button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Guru BK Notes Overview Visible to Guru Kelas */}
      <section className="surface-card p-6 space-y-4">
        <div className="pb-3 border-b border-slate-100">
          <h3 className="text-base font-display font-bold text-[#0d1636]">
            Catatan Guru BK untuk Wali Kelas {className}
          </h3>
          <p className="text-xs text-slate-500">
            Catatan Rahasia dari Guru BK hanya terlihat oleh Anda (Guru Kelas) dan Orang Tua masing-masing siswa.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {studentProgressRows.map(({ student, rec }) => (
            <div
              key={student.id}
              className="p-4 rounded-xl bg-[#f8faff] border border-slate-200/80 space-y-2.5"
            >
              <div className="flex items-center gap-2.5">
                <StudentAvatar
                  src={student.avatarUrl}
                  name={student.name}
                  sizeClass="w-8 h-8"
                />
                <span className="text-sm font-bold text-slate-900">
                  {student.name}
                </span>
              </div>

              <div className="text-xs">
                <div className="flex items-center gap-1 font-semibold text-emerald-800">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Catatan Positif (Rapor):</span>
                </div>
                <p className="mt-0.5 text-slate-700">
                  {rec?.bkPositiveNote || 'Belum diisi Guru BK.'}
                </p>
              </div>

              <div className="text-xs pt-2 border-t border-slate-200/70">
                <div className="flex items-center gap-1 font-semibold text-rose-800">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Catatan Rahasia (Guru Kelas &amp; Ortu):</span>
                </div>
                <p className="mt-0.5 text-slate-700">
                  {rec?.bkConfidentialNote || 'Tidak ada catatan rahasia.'}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <ConfirmDialog
        open={lockModalAction !== null}
        onClose={() => setLockModalAction(null)}
        onConfirm={() => {
          if (lockModalAction === 'lock') {
            togglePublishReport(className, true);
          } else if (lockModalAction === 'unlock') {
            togglePublishReport(className, false);
          }
        }}
        title={
          lockModalAction === 'lock'
            ? `Kunci & Terbitkan Rapor Kelas ${className}?`
            : `Buka Kunci Rapor Kelas ${className}?`
        }
        subtitle={`${activePeriod.label} · Kelengkapan input saat ini: ${overallPercentLabel}`}
        tone={lockModalAction === 'lock' ? 'emerald' : 'amber'}
        icon={
          lockModalAction === 'lock' ? (
            <Lock className="w-5 h-5" />
          ) : (
            <LockOpen className="w-5 h-5" />
          )
        }
        confirmLabel={
          lockModalAction === 'lock'
            ? 'Ya, Kunci & Terbitkan'
            : 'Ya, Buka Kunci'
        }
        cancelLabel="Batal"
        description={
          lockModalAction === 'lock' ? (
            <div className="space-y-2">
              <p>
                Saat rapor dikunci dan diterbitkan, seluruh form input nilai untuk guru mapel, BK, orang tua, dan refleksi siswa pada Kelas{' '}
                <strong>{className}</strong> akan berstatus baca-saja agar hasil presentasi SLC tetap konsisten.
              </p>
              <p className="text-xs text-slate-500">
                Status saat ini: {overallSummary.filledUnits} dari {overallSummary.totalUnits} isian penilai telah terisi ({overallPercentLabel}).
              </p>
            </div>
          ) : (
            <p>
              Membuka kunci akan mengizinkan guru mapel, BK, orang tua, dan siswa di Kelas{' '}
              <strong>{className}</strong> untuk memperbarui penilaian dan catatan kembali.
            </p>
          )
        }
      />
    </div>
  );
};
