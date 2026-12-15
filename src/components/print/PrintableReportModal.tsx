import React, { useMemo } from 'react';
import { CheckCircle2, Printer, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import {
  ADULT_EVALUATORS,
  STUDENT_MOOD_OPTIONS,
} from '../../data/seedData';
import { SNAPPY_EASE, SPRING_TACTILE } from '../MotionPrimitives';
import { SchoolLogo } from '../SchoolLogo';
import { StudentAvatar } from '../StudentAvatar';

interface PrintableReportModalProps {
  studentIds: string[];
  onClose: () => void;
}

interface PrintableReportData {
  student: NonNullable<ReturnType<typeof useAppState>['currentStudentUser']>;
  record: ReturnType<typeof useAppState>['state']['assessments'][number] | undefined;
  calculation: ReturnType<ReturnType<typeof useAppState>['getStudentCalculation']>;
  homeroomTeacherName: string;
  moodLabel: string;
  positiveNotes: { author: string; text: string }[];
}

export const PrintableReportModal: React.FC<PrintableReportModalProps> = ({
  studentIds,
  onClose,
}) => {
  const {
    state,
    activePeriod,
    getStudentCalculation,
    scopedStudents,
    linkedChildren,
    currentStudentUser,
  } = useAppState();
  const schoolName = state.schoolProfile.name.trim() || 'Sekolah Dasar';

  const allowedStudents = useMemo(() => {
    if (state.session?.role === 'guru_kelas') {
      return scopedStudents.filter((student) => !student.archivedAt);
    }
    if (state.session?.role === 'orang_tua') {
      return linkedChildren.filter((student) => !student.archivedAt);
    }
    if (state.session?.role === 'siswa' && currentStudentUser) {
      return [currentStudentUser];
    }
    return [];
  }, [state.session?.role, scopedStudents, linkedChildren, currentStudentUser]);

  const reports = useMemo<PrintableReportData[]>(() => {
    const allowedById = new Map(
      allowedStudents.map((student) => [student.id, student])
    );
    const authorizedIds = Array.from(new Set(studentIds)).filter((id) =>
      allowedById.has(id)
    );
    const requestedIds =
      state.session?.role === 'guru_kelas'
        ? authorizedIds
        : authorizedIds.slice(0, 1);
    return requestedIds.flatMap((id) => {
      const student = allowedById.get(id);
      if (!student) return [];
      const homeroomTeacher = state.accounts.find(
        (account) =>
          account.role === 'guru_kelas' &&
          account.assignedClass?.trim().toLowerCase() ===
            student.className.trim().toLowerCase()
      );
      const record = state.assessments.find(
        (assessment) =>
          assessment.studentId === student.id &&
          assessment.periodId === state.activePeriodId
      );
      const positiveNotes: PrintableReportData['positiveNotes'] = [];
      if (record?.bkPositiveNote?.trim()) {
        positiveNotes.push({ author: 'Guru BK', text: record.bkPositiveNote });
      }
      for (const evaluator of ADULT_EVALUATORS) {
        const text = record?.teacherNotes?.[evaluator.role];
        if (text?.trim()) {
          positiveNotes.push({ author: evaluator.label, text });
        }
      }
      return [{
        student,
        record,
        calculation: getStudentCalculation(
          student.id,
          state.activePeriodId,
          'orang_tua'
        ),
        homeroomTeacherName:
          homeroomTeacher?.teacherProfile?.displayName?.trim() ||
          homeroomTeacher?.name ||
          'Nama wali kelas belum diatur',
        moodLabel:
          STUDENT_MOOD_OPTIONS.find(
            (mood) => mood.id === (record?.slcMood ?? 'senang')
          )?.label ?? 'Senang & Ceria',
        positiveNotes,
      }];
    });
  }, [
    allowedStudents,
    studentIds,
    state.session?.role,
    state.assessments,
    state.accounts,
    state.activePeriodId,
    getStudentCalculation,
  ]);

  const handlePrint = () => {
    window.print();
  };

  if (reports.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: SNAPPY_EASE }}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs overflow-y-auto print:static print:bg-white print:overflow-visible"
    >
      {/* Screen-Only Toolbar */}
      <div className="sticky top-0 z-10 bg-gradient-to-r from-[#0b122b] via-[#131e4a] to-[#242168] text-white border-b border-white/15 px-4 sm:px-6 py-3 no-print shadow-md">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/15 ring-1 ring-white/20">
              <SchoolLogo
                logoUrl={state.schoolProfile.logoUrl}
                imageClassName="h-full w-full bg-white p-0.5 object-contain"
                fallbackClassName="h-5 w-5"
              />
            </div>
            <div className="min-w-0">
            <div className="text-sm font-display font-bold text-white">
              Pratinjau Cetak Rapor &amp; Pengesahan SLC
            </div>
            <div className="truncate text-xs text-sky-200">
              {schoolName}{' · '}
              {reports.length === 1
                ? reports[0].student.name
                : `${reports.length} siswa · Kelas ${reports[0].student.className}`}
              {' · '}{activePeriod.label} ({activePeriod.academicYear})
            </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.95 }}
              transition={SPRING_TACTILE}
              onClick={handlePrint}
              className="btn-sheen inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl cursor-pointer shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak / Simpan PDF</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Tutup</span>
            </motion.button>
          </div>
        </div>
      </div>

      {/* Formal Printable A4 Sheets */}
      {reports.map(({
        student,
        record,
        calculation,
        homeroomTeacherName,
        moodLabel,
        positiveNotes,
      }) => (
      <motion.div
        key={student.id}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: SNAPPY_EASE }}
        className="max-w-4xl mx-auto my-6 bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 space-y-6 shadow-xl print-only-sheet print-report-sheet"
      >
        {/* School Report Header */}
        <header className="pb-5 border-b-2 border-[#0d1636] flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
              <SchoolLogo
                logoUrl={state.schoolProfile.logoUrl}
                imageClassName="h-full w-full p-1 object-contain"
                fallbackClassName="h-8 w-8 text-indigo-600"
              />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold uppercase tracking-wider text-[#1d63f5]">
                {schoolName}
              </div>
              <div className="mt-0.5 text-xs font-semibold text-slate-600">
                Laporan Perkembangan Triwulan &amp; Student-Led Conference (SLC)
              </div>
              <h1 className="mt-1 text-xl font-display font-extrabold text-[#0d1636]">
                Rapor Perkembangan Holistik Siswa
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                {activePeriod.label} · Tahun Ajaran {activePeriod.academicYear} ({activePeriod.dateRange})
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-xs text-slate-500">Indeks Akhir Terbobot</div>
            <div className="text-2xl font-mono font-extrabold text-[#0d1636] tabular-nums">
              {calculation.numericScore !== null
                ? `${calculation.numericScore.toFixed(2)} / 100`
                : '—'}{' '}
              <span className="text-sm font-bold text-[#1d63f5]">
                ({calculation.predicate ?? '—'})
              </span>
            </div>
          </div>
        </header>

        {/* Student Identity Grid */}
        <section className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#f8faff] border border-slate-200 print-break-inside-avoid">
          <div className="flex items-center gap-4">
            <StudentAvatar
              src={student.avatarUrl}
              name={student.name}
              sizeClass="w-16 h-16"
            />
            <div className="text-xs space-y-1">
              <div className="text-base font-display font-bold text-[#0d1636]">
                {student.name}
              </div>
              <div className="text-slate-700">
                NIS: <span className="font-mono font-semibold">{student.nis}</span> · Kelas:{' '}
                <span className="font-bold">{student.className}</span>
              </div>
              <div className="text-slate-600">
                Hobi: {student.hobby} · Suasana Hati SLC: <span className="font-semibold">{moodLabel}</span>
              </div>
            </div>
          </div>
        </section>

        {/* 9 Aspects & 32 Indicators Summary Table */}
        <section className="space-y-3">
          <h2 className="text-sm font-display font-bold text-[#0d1636] uppercase tracking-wide">
            Rekapitulasi 9 Aspek Utama &amp; Indikator Keberhasilan
          </h2>

          <div className="border border-slate-300 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="table-head-navy font-bold">
                  <th className="py-2.5 px-3">Aspek &amp; Indikator</th>
                  <th className="py-2.5 px-3 text-center w-20">Bobot</th>
                  <th className="py-2.5 px-3 text-center w-24">Skor Resmi</th>
                  <th className="py-2.5 px-3 text-center w-28">Predikat</th>
                  <th className="py-2.5 px-3 text-center w-28">Refleksi Siswa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {calculation.aspectResults.map((ar) => (
                  <React.Fragment key={ar.aspect.id}>
                    <tr className="bg-[#f4f7fe] font-bold text-[#0d1636] print-break-inside-avoid">
                      <td className="py-2 px-3">
                        {ar.aspect.order}. {ar.aspect.name} — {ar.aspect.childFriendlyName}
                      </td>
                      <td className="py-2 px-3 text-center font-mono">
                        {ar.aspectWeightPercent}%
                      </td>
                      <td className="py-2 px-3 text-center font-mono">
                        {ar.numericScore !== null
                          ? `${ar.numericScore.toFixed(2)} / 100`
                          : '—'}
                      </td>
                      <td className="py-2 px-3 text-center">
                        {ar.predicate ?? '—'}
                      </td>
                      <td className="py-2 px-3 text-center font-medium text-slate-700">
                        {record?.aspectSelfScores?.[ar.aspect.id] ?? '—'}
                      </td>
                    </tr>
                    {ar.indicatorResults
                      .filter((ind) => !ind.isDisabled)
                      .map((ind) => (
                        <tr key={ind.code} className="text-slate-700">
                          <td className="py-1.5 px-3 pl-6">
                            <span className="font-mono font-semibold text-[#1d63f5] mr-1.5">
                              [{ind.code}]
                            </span>
                            {ind.name}
                          </td>
                          <td className="py-1.5 px-3 text-center font-mono text-slate-500">
                            —
                          </td>
                          <td className="py-1.5 px-3 text-center font-mono">
                            {ind.numericScore !== null
                              ? `${ind.numericScore.toFixed(2)} / 100`
                              : '—'}
                          </td>
                          <td className="py-1.5 px-3 text-center font-semibold">
                            {ind.predicate ?? '—'}
                          </td>
                          <td className="py-1.5 px-3 text-center text-slate-500">
                            {ind.selfScore ?? '—'}
                          </td>
                        </tr>
                      ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Positive Notes (Strictly excludes BK Confidential Note) */}
        {positiveNotes.length > 0 && (
          <section className="space-y-2 print-break-inside-avoid">
            <h2 className="text-sm font-display font-bold text-[#0d1636] uppercase tracking-wide">
              Catatan Positif Pendidik &amp; Orang Tua
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {positiveNotes.map((n, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl border border-slate-200 bg-[#f8faff] text-xs"
                >
                  <div className="font-bold text-[#0d1636]">{n.author}</div>
                  <p className="mt-1 text-slate-700 leading-relaxed">{n.text}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Student Reflection & Parent Joint Commitment */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 print-break-inside-avoid">
          <div className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
            <div className="font-bold text-[#0d1636] uppercase tracking-wide">
              Refleksi Siswa
            </div>
            <div>
              <div className="font-semibold text-slate-700">
                Hal yang dibanggakan triwulan ini:
              </div>
              <p className="text-slate-600 mt-0.5">
                {record?.studentReflection?.proudOf || '—'}
              </p>
            </div>
            <div>
              <div className="font-semibold text-slate-700">
                Target di triwulan depan:
              </div>
              <p className="text-slate-600 mt-0.5">
                {record?.studentReflection?.nextGoal || '—'}
              </p>
            </div>
            <div className="pt-1.5 border-t border-slate-100">
              <div className="font-semibold text-slate-700">
                Mata Pelajaran Kesukaan &amp; Kiat Memahami:
              </div>
              <p className="text-slate-600 mt-0.5">
                {record?.studentReflection?.favoriteSubject
                  ? `${record.studentReflection.favoriteSubject} — ${
                      record.studentReflection.favoriteSubjectTips || '—'
                    }`
                  : '—'}
              </p>
            </div>
            <div>
              <div className="font-semibold text-slate-700">
                Subjek Kendala &amp; Rencana Mengatasi:
              </div>
              <p className="text-slate-600 mt-0.5">
                {record?.studentReflection?.challengingSubject
                  ? `${record.studentReflection.challengingSubject} — ${
                      record.studentReflection.challengePlan || '—'
                    }`
                  : '—'}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
            <div className="font-bold text-[#0d1636] uppercase tracking-wide">
              Apresiasi &amp; Komitmen Orang Tua
            </div>
            <div>
              <div className="font-semibold text-slate-700">Apresiasi Orang Tua:</div>
              <p className="text-slate-600 mt-0.5">
                {record?.parentSignOff?.appreciation || 'Belum diisi saat presentasi.'}
              </p>
            </div>
            <div>
              <div className="font-semibold text-slate-700">
                Komitmen Bersama Triwulan Depan:
              </div>
              <p className="text-slate-600 mt-0.5">
                {record?.parentSignOff?.commitment || 'Belum diisi saat presentasi.'}
              </p>
            </div>
          </div>
        </section>

        {/* Signatures Section */}
        <footer className="pt-4 border-t border-slate-300 grid grid-cols-2 gap-8 text-xs print-break-inside-avoid">
          <div className="space-y-3">
            <div className="font-bold text-slate-800">Mengetahui, Wali Kelas {student.className}</div>
            <div className="h-14 flex items-end font-semibold text-slate-900">
              {homeroomTeacherName}
            </div>
          </div>

          <div className="space-y-2 text-right">
            <div className="font-bold text-slate-800">
              Pengesahan Orang Tua / Wali Siswa
            </div>
            {record?.parentSignOff?.isSigned ? (
              <div className="inline-flex flex-col items-end p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900">
                <div className="inline-flex items-center gap-1 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>DISAHKAN SECARA DIGITAL</span>
                </div>
                <div className="font-semibold mt-0.5">
                  {record.parentSignOff.signerName}
                </div>
                <div className="font-mono text-[10px]">
                  {new Date(record.parentSignOff.signedAt).toLocaleString('id-ID')}
                </div>
              </div>
            ) : (
              <div className="h-14 flex items-end justify-end text-slate-400 italic">
                (Menunggu pengesahan saat SLC)
              </div>
            )}
          </div>
        </footer>
      </motion.div>
      ))}
    </motion.div>
  );
};
