import React from 'react';
import { MASTER_ASPECTS, RATING_SCORE_MAP } from '../data/seedData';
import { AppState, PaiProgressCategory, Student } from '../types/slc';
import { formatScaleScore } from '../utils/scoreDisplay';
import {
  getPaiEffectiveItems,
  getPaiStatus,
  getPaiStatusLabel,
  PAI_CATEGORY_LABELS,
} from '../utils/paiProgressUtils';

interface TeacherProgressSummaryProps {
  state: AppState;
  student: Student;
  periodId: string;
  className?: string;
}

const PAI_CATEGORIES: PaiProgressCategory[] = ['hafalan_surat', 'doa_harian'];

function getStatusClass(status: string): string {
  switch (status.toLocaleLowerCase('id')) {
    case 'hafal':
    case 'tuntas':
      return 'bg-emerald-50 border-emerald-200 text-emerald-800';
    case 'lancar':
      return 'bg-sky-50 border-sky-200 text-sky-800';
    case 'sedang hafal':
    case 'proses':
      return 'bg-amber-50 border-amber-200 text-amber-800';
    case 'belum hafal':
    case 'belum':
      return 'bg-rose-50 border-rose-200 text-rose-800';
    default:
      return 'bg-slate-50 border-slate-200 text-slate-700';
  }
}

export const TeacherProgressSummary: React.FC<TeacherProgressSummaryProps> = ({
  state,
  student,
  periodId,
  className = '',
}) => {
  const paiItems = getPaiEffectiveItems(state, student, periodId);
  const legacyRecord = state.assessments.find(
    (record) => record.studentId === student.id && record.periodId === periodId
  );
  const teacherRatings = [
    { role: 'guru_pai' as const, label: 'Guru PAI' },
    { role: 'guru_mengaji' as const, label: 'Guru Mengaji' },
  ].map(({ role, label }) => ({
    label,
    aspects: MASTER_ASPECTS.map((aspect) => ({
      aspect,
      indicators: aspect.indicators.flatMap((indicator) => {
        const level = legacyRecord?.evaluatorScores?.[role]?.[indicator.code];
        return level ? [{ indicator, level }] : [];
      }),
    })).filter((group) => group.indicators.length > 0),
  }));
  const hasTeacherRatings = teacherRatings.some((teacher) => teacher.aspects.length > 0);
  const mengajiItems = state.progressItems
    .filter((item) => item.track === 'mengaji' && !item.archivedAt)
    .sort((a, b) => a.order - b.order);
  const scoredMengajiItems = mengajiItems.filter(
    (item) => Boolean(legacyRecord?.progressScores?.[item.id]?.trim())
  );

  return (
    <section className={`space-y-4 ${className}`}>
      <div>
        <h3 className="text-base font-display font-bold text-[#0d1636]">
          Penilaian Guru PAI &amp; Guru Mengaji
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Hasil penilaian {student.nickname} · {state.periods.find((period) => period.id === periodId)?.label ?? periodId}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-[#f8faff] p-4 space-y-3">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#1d63f5]">
            Penilaian Aspek SLC
          </h4>
          <p className="mt-0.5 text-[10px] text-slate-500">
            Skor yang diinput masing-masing guru pada indikator perkembangan.
          </p>
        </div>
        {hasTeacherRatings ? (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {teacherRatings.map((teacher) => (
              <div key={teacher.label} className="space-y-2">
                <h5 className="text-[11px] font-bold text-slate-700">{teacher.label}</h5>
                {teacher.aspects.map(({ aspect, indicators }) => (
                  <div key={aspect.id} className="space-y-1">
                    <h6 className="text-[10px] font-semibold text-slate-500">
                      {aspect.childFriendlyName}
                    </h6>
                    {indicators.map(({ indicator, level }) => (
                      <div key={indicator.code} className="flex items-center justify-between gap-2 text-xs">
                        <span className="min-w-0 truncate text-slate-700">{indicator.name}</span>
                        <span className="shrink-0 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                          {level} · {formatScaleScore(RATING_SCORE_MAP[level])}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Belum ada skor aspek SLC dari Guru PAI atau Guru Mengaji.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-[#f8faff] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1d63f5]">
              Guru PAI · Hafalan &amp; Doa
            </h4>
            <span className="text-[10px] font-semibold text-slate-500">
              {paiItems.filter((item) => getPaiStatus(state, student.id, item.id, periodId)).length}/{paiItems.length} dinilai
            </span>
          </div>
          {paiItems.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada item penilaian PAI untuk periode ini.</p>
          ) : (
            <div className="space-y-3">
              {PAI_CATEGORIES.map((category) => {
                const items = paiItems.filter((item) => item.category === category);
                if (items.length === 0) return null;
                const assessedItems = items.flatMap((item) => {
                  const status = getPaiStatus(state, student.id, item.id, periodId);
                  return status ? [{ item, status }] : [];
                });
                return (
                  <div key={category} className="space-y-1.5">
                    <h5 className="text-[10px] font-bold text-slate-600">
                      {PAI_CATEGORY_LABELS[category]}
                    </h5>
                    {assessedItems.length > 0 ? (
                      <div className="space-y-1">
                        {assessedItems.map(({ item, status }) => (
                          <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                            <span className="min-w-0 truncate text-slate-700">{item.name}</span>
                            <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${getStatusClass(getPaiStatusLabel(status))}`}>
                              {getPaiStatusLabel(status)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">Belum ada penilaian.</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-[#f8faff] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1d63f5]">
              Guru Mengaji · Tahsin &amp; Tahfidz
            </h4>
            <span className="text-[10px] font-semibold text-slate-500">
              {scoredMengajiItems.length}/{mengajiItems.length} dinilai
            </span>
          </div>
          {scoredMengajiItems.length > 0 ? (
            <div className="space-y-1">
              {scoredMengajiItems.map((item) => {
                const status = legacyRecord?.progressScores?.[item.id]?.trim() ?? '';
                return (
                  <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate text-slate-700">{item.name}</span>
                    <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${getStatusClass(status)}`}>
                      {status}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              {mengajiItems.length > 0
                ? 'Belum ada penilaian Guru Mengaji.'
                : 'Belum ada item penilaian mengaji.'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
