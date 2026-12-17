import React, { useMemo } from 'react';
import { Award, BarChart3, PieChart, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { MASTER_ASPECTS } from '../../data/seedData';
import { filterAspectsByViewerAssignment, getViewerAssignedAspectIds } from '../../utils/assignmentUtils';
import { formatDisplayScore } from '../../utils/scoreDisplay';
import { SNAPPY_EASE } from '../MotionPrimitives';
import { StudentAvatar } from '../StudentAvatar';

interface DashboardOverviewChartsProps {
  onStartPresentation?: (studentId: string) => void;
}

const ASPECT_BAR_COLORS = [
  '#1d63f5',
  '#16b864',
  '#7232f7',
  '#ff8800',
  '#0ea5e9',
  '#ec4899',
  '#14b8a6',
  '#6366f1',
  '#f59e0b',
];

export const DashboardOverviewCharts: React.FC<DashboardOverviewChartsProps> = ({
  onStartPresentation,
}) => {
  const {
    state,
    currentUser,
    scopedStudents,
    activePeriod,
    getStudentCalculation,
  } = useAppState();

  const role = state.session?.role ?? 'admin';
  const viewerAssignment = getViewerAssignedAspectIds(
    role,
    currentUser,
    null,
    state.roleAspectAssignments
  );
  const visibleAspects = filterAspectsByViewerAssignment(
    MASTER_ASPECTS,
    viewerAssignment
  );
  const canLaunchSlc = role === 'guru_kelas' || role === 'orang_tua';

  const studentCalculations = useMemo(() => {
    return scopedStudents.map((student) => ({
      student,
      calc: getStudentCalculation(student.id, state.activePeriodId, role),
    }));
  }, [scopedStudents, getStudentCalculation, state.activePeriodId, role]);

  // Donut: Distribution of student predicates
  const predicateSummary = useMemo(() => {
    const counts = {
      Exceptional: 0,
      A: 0,
      B: 0,
      C: 0,
      Other: 0,
    };
    studentCalculations.forEach(({ calc }) => {
      if (calc.predicate === 'Exceptional') counts.Exceptional += 1;
      else if (calc.predicate === 'A') counts.A += 1;
      else if (calc.predicate === 'B') counts.B += 1;
      else if (calc.predicate === 'C') counts.C += 1;
      else counts.Other += 1;
    });

    const total = Math.max(1, studentCalculations.length);
    const segments = [
      {
        label: 'Exceptional (91–100)',
        count: counts.Exceptional,
        color: '#7232f7',
        pct: Math.round((counts.Exceptional / total) * 100),
      },
      {
        label: 'A · Sangat Baik (71–90)',
        count: counts.A,
        color: '#16b864',
        pct: Math.round((counts.A / total) * 100),
      },
      {
        label: 'B · Berkembang Baik (51–70)',
        count: counts.B,
        color: '#1d63f5',
        pct: Math.round((counts.B / total) * 100),
      },
      {
        label: 'C · Mulai Berkembang (31–50)',
        count: counts.C,
        color: '#ff8800',
        pct: Math.round((counts.C / total) * 100),
      },
      {
        label:
          role === 'siswa'
            ? 'Perlu Pendampingan (≤30)'
            : 'Defisit / Belum Dinilai',
        count: counts.Other,
        color: '#ef4444',
        pct: Math.round((counts.Other / total) * 100),
      },
    ];

    return { segments, totalStudents: studentCalculations.length };
  }, [studentCalculations, role]);

  // Average per 9 Aspects across scoped students
  const aspectAverages = useMemo(() => {
    return visibleAspects.map((aspect, idx) => {
      const vals = studentCalculations
        .map(({ calc }) =>
          calc.aspectResults.find((ar) => ar.aspect.id === aspect.id)?.numericScore
        )
        .filter((v): v is number => typeof v === 'number');

      const avg =
        vals.length > 0
          ? Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2))
          : 0;

      const shortCode =
        aspect.name === 'ISLAMIC LITERACY'
          ? 'ISLAMIC'
          : aspect.name === 'INKLUSIVITAS'
          ? 'INKLUSIF'
          : aspect.name.slice(0, 7);

      return {
        id: aspect.id,
        order: aspect.order,
        name: aspect.name,
        shortCode,
        avg,
        color: ASPECT_BAR_COLORS[idx % ASPECT_BAR_COLORS.length],
      };
    });
  }, [studentCalculations, visibleAspects]);

  // Top performing students sorted by numericScore
  const topStudents = useMemo(() => {
    return [...studentCalculations]
      .sort((a, b) => (b.calc.numericScore ?? 0) - (a.calc.numericScore ?? 0))
      .slice(0, 5);
  }, [studentCalculations]);

  // Compute SVG Donut arcs (radius 54, circumference ~339.292)
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
      {/* Donut Summary Card (Result Summary style from Ref 1) */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.05, ease: SNAPPY_EASE }}
        className="xl:col-span-4 surface-card p-4 flex flex-col"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <PieChart className="w-4 h-4 text-[#7232f7]" />
            <h3 className="text-sm font-display font-extrabold text-[#0d1636] uppercase tracking-wide">
              Ringkasan Predikat
            </h3>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            {activePeriod.label}
          </span>
        </div>

        <div className="my-2 flex flex-col sm:flex-row xl:flex-col items-center gap-3">
          <div className="relative w-32 h-32 shrink-0">
            <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#eef2fb"
                strokeWidth="22"
              />
              {predicateSummary.segments.map((seg) => {
                if (seg.count === 0) return null;
                const segLength =
                  (seg.count / Math.max(1, predicateSummary.totalStudents)) *
                  circumference;
                const dashArray = `${segLength} ${circumference - segLength}`;
                const dashOffset = -runningOffset;
                runningOffset += segLength;
                return (
                  <circle
                    key={seg.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="22"
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="font-mono text-2xl font-extrabold text-[#0d1636] tabular-nums">
                {predicateSummary.totalStudents}
              </span>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Siswa
              </span>
            </div>
          </div>

          <div className="w-full space-y-1.5 text-[11px]">
            {predicateSummary.segments.map((seg) => (
              <div
                key={seg.label}
                className="flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-slate-700 font-medium truncate">
                    {seg.label}
                  </span>
                </div>
                <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                  {seg.count} ({seg.pct}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* Bar Chart: Rata-rata 9 Aspek Utama (Ref 1 Average Score by Subject style) */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.1, ease: SNAPPY_EASE }}
        className="xl:col-span-5 surface-card p-4 flex flex-col"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#1d63f5]" />
            <h3 className="text-sm font-display font-extrabold text-[#0d1636] uppercase tracking-wide">
              Rata-Rata 9 Aspek Utama
            </h3>
          </div>
          <span className="text-xs font-mono font-semibold text-slate-500">
            Skala 20–100
          </span>
        </div>

        <div className="mt-2 w-full overflow-x-auto">
          <svg
            viewBox="0 0 540 218"
            className="w-full min-w-[440px] h-auto"
            role="img"
            aria-label="Grafik batang rata-rata 9 aspek utama"
          >
            {[1, 2, 3, 4, 5].map((tick) => {
              const y = 195 - (tick / 5) * 160;
              return (
                <g key={tick}>
                  <line
                    x1="34"
                    y1={y}
                    x2="528"
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <text
                    x="26"
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}
            <line x1="34" y1="195" x2="528" y2="195" stroke="#cbd5e1" strokeWidth="1.2" />

            {aspectAverages.map((item, idx) => {
              const barW = 30;
              const gap = 22;
              const x = 46 + idx * (barW + gap);
              const h = (item.avg / 5) * 160;
              const y = 195 - h;

              return (
                <g key={item.id}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={Math.max(3, h)}
                    rx="6"
                    fill={item.color}
                  />
                  <text
                    x={x + barW / 2}
                    y={y - 6}
                    textAnchor="middle"
                    className="fill-slate-800 text-[10px] font-mono font-bold"
                  >
                    {item.avg > 0 ? formatDisplayScore(item.avg, 0) : '—'}
                  </text>
                  <text
                    x={x + barW / 2}
                    y="214"
                    textAnchor="middle"
                    className="fill-slate-600 text-[9px] font-bold"
                  >
                    {item.shortCode}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </motion.section>

      {/* Top Performing / Podium List (Ref 1 Top Performing Students & Ref 2 Top Scorer) */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.15, ease: SNAPPY_EASE }}
        className="xl:col-span-3 surface-card p-4 flex flex-col"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-display font-extrabold text-[#0d1636] uppercase tracking-wide">
              Sorotan Capaian
            </h3>
          </div>
          <Award className="w-4 h-4 text-slate-400" />
        </div>

        <div className="mt-2 space-y-1.5">
          {topStudents.map(({ student, calc }, idx) => {
            const rankBadge =
              idx === 0
                ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white'
                : idx === 1
                ? 'bg-gradient-to-br from-slate-300 to-slate-400 text-slate-900'
                : idx === 2
                ? 'bg-gradient-to-br from-amber-600 to-amber-700 text-white'
                : 'bg-slate-100 text-slate-700';

            return (
              <div
                key={student.id}
                onClick={
                  canLaunchSlc && onStartPresentation
                    ? () => onStartPresentation(student.id)
                    : undefined
                }
                className={`p-1.5 rounded-lg bg-[#f8faff] border border-slate-200/70 flex items-center justify-between gap-2 transition-colors ${
                  canLaunchSlc && onStartPresentation
                    ? 'hover:bg-sky-50/70 hover:border-sky-200 cursor-pointer'
                    : ''
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-mono font-bold flex items-center justify-center shrink-0 ${rankBadge}`}
                  >
                    {idx + 1}
                  </span>
                  <StudentAvatar
                    src={student.avatarUrl}
                    name={student.name}
                    sizeClass="w-7 h-7"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-900 truncate">
                      {student.name}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Kelas {student.className}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono text-[11px] font-extrabold text-[#16b864] tabular-nums">
                    {formatDisplayScore(calc.numericScore)}
                  </div>
                  <div className="text-[9px] font-bold text-slate-500">
                    {calc.predicate ?? '—'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </motion.section>
    </div>
  );
};
