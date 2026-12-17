import React, { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  Calendar,
  ClipboardCheck,
  FileSpreadsheet,
  Layers,
  Presentation,
  Printer,
  Scale,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { MASTER_ASPECTS, TOTAL_INDICATORS_COUNT } from '../../data/seedData';
import { NavSectionId } from '../../types/slc';
import {
  GradientKpiCard,
  SNAPPY_EASE,
  SPRING_TACTILE,
} from '../MotionPrimitives';
import { StudentAvatar } from '../StudentAvatar';
import { filterAspectsByViewerAssignment, getViewerAssignedAspectIds } from '../../utils/assignmentUtils';
import { formatDisplayScore } from '../../utils/scoreDisplay';
import { DashboardOverviewCharts } from './DashboardOverviewCharts';
import { GuruKelasMonitoringSection } from './GuruKelasMonitoringSection';

interface DashboardViewProps {
  onNavigate: (section: NavSectionId) => void;
  onStartPresentation: (studentId?: string) => void;
  onOpenPrint: (studentId?: string | string[]) => void;
  onOpenPrintAll: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onStartPresentation,
  onOpenPrint,
  onOpenPrintAll,
}) => {
  const {
    state,
    currentUser,
    activePeriod,
    availableClasses,
    activeHomeroomClass,
    scopedStudents,
    activeChild,
    linkedChildren,
    switchActiveChild,
    totalWeight,
    computeStudentWeightedScore,
    computeAspectAverage,
    getStudentCalculation,
  } = useAppState();

  const role = state.session?.role ?? 'guru_kelas';
  const isParent = role === 'orang_tua';
  const isAdmin = role === 'admin';
  const isGuruKelas = role === 'guru_kelas';
  const viewerAssignment = getViewerAssignedAspectIds(
    role,
    currentUser,
    null,
    state.roleAspectAssignments
  );

  const highlightedAspects = filterAspectsByViewerAssignment(
    MASTER_ASPECTS.filter((aspect) => {
      if (role === 'admin' || role === 'orang_tua' || role === 'guru_kelas') return true;
      return aspect.ownerRoles.includes(role);
    }),
    viewerAssignment
  );

  // Compute live aggregate stats for the 5 vibrant gradient KPI cards
  const liveKpiMetrics = useMemo(() => {
    const scores = scopedStudents
      .map((s) => getStudentCalculation(s.id, state.activePeriodId, role).numericScore)
      .filter((n): n is number => n !== null);
    const avgScore =
      scores.length > 0
        ? formatDisplayScore(scores.reduce((a, b) => a + b, 0) / scores.length)
        : '—';
    const highCount = scores.filter((n) => n >= 3.51).length;
    const passPct =
      scores.length > 0 ? Math.round((highCount / scores.length) * 100) : 0;

    return { avgScore, highCount, passPct };
  }, [scopedStudents, getStudentCalculation, state.activePeriodId, role]);

  return (
    <div className="space-y-4">
      {/* 5 Vibrant Gradient KPI Strip matching Reference 1 */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
        <GradientKpiCard
          tone="blue"
          delay={0}
          label={isParent ? 'Anak Terhubung' : 'Total Siswa'}
          value={`${scopedStudents.length} Siswa`}
          sublabel={
            isGuruKelas
              ? `Wali Kelas ${activeHomeroomClass}`
              : isParent
              ? 'Kakak & Adik terhubung'
              : availableClasses.length > 0
              ? `${availableClasses.length} Kelas (${availableClasses.join(', ')})`
              : 'Belum ada kelas'
          }
          icon={<Users className="w-6 h-6 text-white" />}
          onClick={() => onNavigate('students')}
        />
        <GradientKpiCard
          tone="emerald"
          delay={0.04}
          label="Capaian Baik (≥ A)"
          value={`${liveKpiMetrics.highCount} Siswa`}
          sublabel={`${liveKpiMetrics.passPct}% Berpredikat A / Exceptional`}
          icon={<Award className="w-6 h-6 text-white" />}
          onClick={() => onNavigate('calculator')}
        />
        <GradientKpiCard
          tone="indigo"
          delay={0.08}
          label="Rata-Rata Indeks"
          value={liveKpiMetrics.avgScore}
          sublabel="Skala Rubrik 20 – 100"
          icon={<Scale className="w-6 h-6 text-white" />}
          onClick={() => onNavigate('calculator')}
        />
        <GradientKpiCard
          tone="orange"
          delay={0.12}
          label="Master Rubrik SD"
          value={`${MASTER_ASPECTS.length} · ${TOTAL_INDICATORS_COUNT}`}
          sublabel="Aspek & Indikator Aktif"
          icon={<Layers className="w-6 h-6 text-white" />}
          onClick={() => onNavigate('rubric')}
        />
        <GradientKpiCard
          tone="cyan"
          delay={0.16}
          label="Periode & Bobot"
          value={`${totalWeight}%`}
          sublabel={`${activePeriod.label} · ${activePeriod.slcSchedule}`}
          icon={<Calendar className="w-6 h-6 text-white" />}
          onClick={() => onNavigate(isAdmin ? 'weights' : 'settings')}
        />
      </section>

      {/* Role Welcome & Quick Actions Banner */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: SNAPPY_EASE }}
        className="surface-card p-4 sm:p-5"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="max-w-2xl">
            <div className="text-xs font-bold text-[#1d63f5]">
              {currentUser?.roleLabel} · {currentUser?.scopeSummary}
            </div>
            <h2 className="mt-1 text-xl sm:text-2xl font-display font-extrabold text-[#0d1636] tracking-tight text-balance">
              Selamat datang, {currentUser?.name}
            </h2>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              {currentUser?.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {(isGuruKelas || isParent) && (
              <>
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_TACTILE}
                  onClick={() => onStartPresentation()}
                  className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl shadow-[0_8px_18px_-6px_rgba(22,184,100,0.55)] cursor-pointer whitespace-nowrap"
                >
                  <Presentation className="w-4 h-4" />
                  <span>Mulai Presentasi</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -1.5 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_TACTILE}
                  onClick={() => onOpenPrint()}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-slate-700 bg-[#f4f7fe] hover:bg-slate-200/80 border border-slate-200/80 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Rapor</span>
                </motion.button>
              </>
            )}
            <motion.button
              type="button"
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={() => onNavigate('calculator')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-700 bg-[#f4f7fe] hover:bg-slate-200/80 border border-slate-200/80 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpenCheck className="w-4 h-4" />
              <span>Audit Kalkulasi</span>
            </motion.button>
            {isAdmin ? (
              <>
                <motion.button
                  type="button"
                  whileHover={{ y: -1.5 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_TACTILE}
                  onClick={() => onNavigate('students')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Siswa, Kelas &amp; Excel</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_TACTILE}
                  onClick={() => onNavigate('weights')}
                  className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] cursor-pointer whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Atur Bobot Dinamis</span>
                </motion.button>
              </>
            ) : (
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                onClick={() => onNavigate('assessment')}
                className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] cursor-pointer whitespace-nowrap"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>{isParent ? 'Isi Penilaian Orang Tua' : 'Input Penilaian'}</span>
              </motion.button>
            )}
          </div>
        </div>
      </motion.section>

      {/* Visual Analytics Strip (Donut, Bar, Leaderboard) */}
      <DashboardOverviewCharts onStartPresentation={onStartPresentation} />

      {/* Guru Kelas Dedicated Monitoring & Report Publishing Dashboard */}
      {isGuruKelas && (
        <GuruKelasMonitoringSection
          onStartPresentation={onStartPresentation}
          onOpenPrint={onOpenPrint}
          onOpenPrintAll={onOpenPrintAll}
        />
      )}

      {/* Parent-Specific Active Child Card with Sibling Switch */}
      {isParent && activeChild && (
        <section className="surface-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="flex items-center gap-4">
              <StudentAvatar
                src={activeChild.avatarUrl}
                name={activeChild.name}
                sizeClass="w-16 h-16"
              />
              <div>
                <div className="text-xs font-bold text-amber-700">
                  Sedang Menampilkan Data Anak
                </div>
                <h3 className="text-lg font-display font-bold text-[#0d1636]">
                  {activeChild.name} · Kelas {activeChild.className}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  NIS {activeChild.nis} · Hobi: {activeChild.hobby}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap p-1 bg-[#eef2fb] rounded-xl border border-slate-200/80">
              {linkedChildren.map((sibling) => {
                const active = sibling.id === activeChild.id;
                return (
                  <motion.button
                    key={sibling.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => switchActiveChild(sibling.id)}
                    className={`relative px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'text-white'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="dashboard-child-pill"
                        transition={SPRING_TACTILE}
                        className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] shadow-sm"
                      />
                    )}
                    <span className="relative z-10">
                      {sibling.nickname} (Kelas {sibling.className})
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {filterAspectsByViewerAssignment(MASTER_ASPECTS, viewerAssignment).map((aspect) => {
              const avg = computeAspectAverage(activeChild.id, aspect.id);
              const weight = state.aspectWeights[aspect.id] ?? aspect.defaultWeight;
              return (
                <motion.div
                  key={aspect.id}
                  whileHover={{ y: -2 }}
                  className="p-4 rounded-xl bg-[#f8faff] border border-slate-200/80"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0d1636]">
                      {aspect.order}. {aspect.name}
                    </span>
                    <span className="text-xs font-mono font-semibold text-[#1d63f5] tabular-nums">
                      Bobot {weight}%
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-lg font-display font-bold text-slate-900 tabular-nums">
                      {formatDisplayScore(avg) !== '—'
                        ? `${formatDisplayScore(avg)} / 100`
                        : 'Belum dinilai'}
                    </span>
                    <span className="text-xs text-slate-500">
                      {aspect.indicators.length} indikator
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Content Split: Scoped Students & Highlighted Aspects */}
      {!isParent && !isGuruKelas && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Student Roster Summary */}
          <section className="lg:col-span-7 surface-card p-4">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-display font-bold text-[#0d1636]">
                  Siswa dalam Perwalian / Akses Anda
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tersinkron ke database dan tersedia lintas peran
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ x: 2 }}
                onClick={() => onNavigate('students')}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1d63f5] hover:text-[#0d3bb5] cursor-pointer whitespace-nowrap"
              >
                <span>Selengkapnya</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </motion.button>
            </div>

            <div className="mt-4 divide-y divide-slate-100">
              {scopedStudents.map((student) => {
                const weighted = computeStudentWeightedScore(student.id);
                return (
                  <div
                    key={student.id}
                    className="py-2.5 flex items-center justify-between gap-4 hover:bg-[#f8faff] px-2 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <StudentAvatar
                        src={student.avatarUrl}
                        name={student.name}
                        sizeClass="w-11 h-11"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {student.name}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          Kelas {student.className} · NIS {student.nis}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-mono font-bold text-[#0d1636] tabular-nums">
                        {formatDisplayScore(weighted) !== '—'
                          ? `${formatDisplayScore(weighted)} / 100`
                          : '—'}
                      </div>
                      <div className="text-xs text-slate-500">
                        Indeks {activePeriod.label}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Role-Relevant Aspects Summary */}
          <section className="lg:col-span-5 surface-card p-4">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-display font-bold text-[#0d1636]">
                  Fokus Aspek &amp; Bobot Aktif
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bobot mengikuti pengaturan Admin Sekolah
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ x: 2 }}
                onClick={() => onNavigate('rubric')}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1d63f5] hover:text-[#0d3bb5] cursor-pointer whitespace-nowrap"
              >
                <span>Buka Rubrik</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </motion.button>
            </div>

            <div className="mt-4 space-y-2.5">
              {highlightedAspects.map((aspect) => {
                const weight = state.aspectWeights[aspect.id] ?? aspect.defaultWeight;
                return (
                  <div
                    key={aspect.id}
                    className="p-3 rounded-xl bg-[#f8faff] border border-slate-200/70 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {aspect.order}. {aspect.name}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {aspect.indicators.map((i) => i.code).join(', ')} ({aspect.indicators.length} indikator)
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#1d63f5] bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-lg tabular-nums shrink-0">
                      {weight}%
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
