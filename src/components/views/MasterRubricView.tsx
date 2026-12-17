import React, { useMemo, useState } from 'react';
import { BookOpenCheck, Info, Search, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import {
  ADULT_EVALUATORS,
  MASTER_ASPECTS,
  PARENT_FRIENDLY_PROMPTS,
  RATING_SCALE,
  TOTAL_INDICATORS_COUNT,
} from '../../data/seedData';
import { Aspect, Indicator } from '../../types/slc';
import { formatScaleScore } from '../../utils/scoreDisplay';
import { ModalDialog } from '../ModalDialog';
import { AnimatedSegmentedTabs, SNAPPY_EASE } from '../MotionPrimitives';

export const MasterRubricView: React.FC = () => {
  const { state } = useAppState();
  const [selectedAspectId, setSelectedAspectId] = useState<string>('all');
  const [query, setQuery] = useState<string>('');
  const [detailTarget, setDetailTarget] = useState<{
    aspect: Aspect;
    indicator: Indicator;
  } | null>(null);

  const isStudent = state.session?.role === 'siswa';

  const filteredAspects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MASTER_ASPECTS.filter((aspect) => {
      if (selectedAspectId !== 'all' && aspect.id !== selectedAspectId) {
        return false;
      }
      if (!q) return true;
      const aspectMatch =
        aspect.name.toLowerCase().includes(q) ||
        aspect.childFriendlyName.toLowerCase().includes(q) ||
        aspect.description.toLowerCase().includes(q);
      const indicatorMatch = aspect.indicators.some(
        (ind) =>
          ind.code.toLowerCase().includes(q) ||
          ind.name.toLowerCase().includes(q) ||
          ind.description.toLowerCase().includes(q)
      );
      return aspectMatch || indicatorMatch;
    });
  }, [selectedAspectId, query]);

  const filterItems = [
    { id: 'all', label: 'Semua (9 Aspek)' },
    ...MASTER_ASPECTS.map((aspect) => ({
      id: aspect.id,
      label: `${aspect.order}. ${aspect.name}`,
    })),
  ];

  return (
    <div className="space-y-6">
      {/* 100-Scale Rating Rubric */}
      <section className="surface-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-display font-bold text-[#0d1636]">
              {isStudent
                ? 'Skala Nilai Bintang Perkembangan (100)'
                : 'Skala Penilaian 100 (Master Rubrik)'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Standar penilaian untuk seluruh {TOTAL_INDICATORS_COUNT} indikator keberhasilan di 9 aspek utama
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-[#1d63f5] tabular-nums">
            Skor 20 – 100
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {RATING_SCALE.map((scale) => (
            <motion.div
              key={scale.level}
              whileHover={{ y: -2 }}
              className={`p-4 rounded-xl border ${scale.surfaceClass} ${scale.borderClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-sm font-bold ${scale.textClass}`}>
                  {scale.level}
                </span>
                <span className={`font-mono text-xs font-bold tabular-nums ${scale.textClass}`}>
                  Skor {formatScaleScore(scale.score)}
                </span>
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-800">
                {scale.predicate}
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                {scale.description}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="surface-card p-5">
        <div className="flex flex-col gap-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kode (mis. RP, PM_RE, EX_RE) atau nama indikator..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
            />
          </div>

          <AnimatedSegmentedTabs
            layoutId="master-rubric-aspect-filter"
            variant="navy"
            activeId={selectedAspectId}
            onChange={setSelectedAspectId}
            items={filterItems}
          />
        </div>
      </section>

      {/* 9 Aspects & 32 Indicators List */}
      {filteredAspects.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">
            Tidak ada aspek atau indikator yang cocok dengan pencarian &ldquo;{query}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedAspectId('all');
            }}
            className="mt-3 px-4 py-2 text-xs font-bold text-[#1d63f5] bg-sky-50 hover:bg-sky-100 rounded-xl transition-colors cursor-pointer"
          >
            Tampilkan Semua Indikator
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAspects.map((aspect) => {
            const weight = state.aspectWeights[aspect.id] ?? aspect.defaultWeight;
            return (
              <motion.section
                key={aspect.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: SNAPPY_EASE }}
                className="surface-card p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-[#1d63f5]">
                        ASPEK 0{aspect.order}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-xs text-slate-500">
                        {aspect.indicators.length} Indikator Keberhasilan
                      </span>
                    </div>
                    <h3 className="mt-1 text-lg font-display font-bold text-[#0d1636]">
                      {isStudent
                        ? `${aspect.childFriendlyName} (${aspect.name})`
                        : aspect.name}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 max-w-3xl">
                      {aspect.description}
                    </p>
                  </div>

                  <div className="px-3.5 py-2 rounded-xl bg-[#f4f7fe] border border-slate-200 text-right shrink-0">
                    <div className="text-xs text-slate-500">Bobot Aspek</div>
                    <div className="text-lg font-mono font-bold text-[#0d1636] tabular-nums">
                      {weight}%
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {aspect.indicators.map((ind) => (
                    <motion.button
                      key={ind.code}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setDetailTarget({ aspect, indicator: ind })}
                      className="p-4 rounded-xl bg-[#f8faff] hover:bg-white border border-slate-200/80 hover:border-[#1d63f5]/45 hover:shadow-sm text-left transition-all cursor-pointer flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[#1d63f5] bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-md">
                            {ind.code}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1d63f5]">
                            <Info className="w-3.5 h-3.5" />
                            <span>Detail</span>
                          </span>
                        </div>
                        <h4 className="mt-2.5 text-sm font-bold text-slate-900">
                          {ind.name}
                        </h4>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                          {ind.description}
                        </p>
                      </div>
                    </motion.button>
                  ))}
                </div>
              </motion.section>
            );
          })}
        </div>
      )}

      {/* Indicator Detail Modal / Dialog Box */}
      <ModalDialog
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={
          detailTarget
            ? `${detailTarget.indicator.code} — ${detailTarget.indicator.name}`
            : ''
        }
        subtitle={
          detailTarget
            ? `Aspek 0${detailTarget.aspect.order}: ${detailTarget.aspect.name} (${detailTarget.aspect.childFriendlyName})`
            : undefined
        }
        icon={<BookOpenCheck className="w-5 h-5" />}
        tone="blue"
        size="lg"
        footer={
          <button
            type="button"
            onClick={() => setDetailTarget(null)}
            className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl cursor-pointer"
          >
            Tutup Detail
          </button>
        }
      >
        {detailTarget && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-[#f4f7fe] border border-slate-200/80">
              <div className="text-xs font-bold text-[#1d63f5]">
                Deskripsi Indikator Keberhasilan
              </div>
              <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                {detailTarget.indicator.description}
              </p>
            </div>

            {PARENT_FRIENDLY_PROMPTS[detailTarget.indicator.code] && (
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
                <div className="text-xs font-bold text-amber-900">
                  Panduan Observasi di Rumah ({PARENT_FRIENDLY_PROMPTS[detailTarget.indicator.code].title})
                </div>
                <p className="mt-1 text-xs text-amber-950 leading-relaxed">
                  {PARENT_FRIENDLY_PROMPTS[detailTarget.indicator.code].question}
                </p>
              </div>
            )}

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0d1636]">
                  <Users className="w-4 h-4 text-[#1d63f5]" />
                  <span>Distribusi Bobot Penilai Aktif</span>
                </div>
                <span className="text-xs font-mono font-bold text-slate-600">
                  Bobot Sub-Kriteria: {state.indicatorWeights[detailTarget.indicator.code] ?? 0}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {ADULT_EVALUATORS.map((ev) => {
                  const pct =
                    state.evaluatorWeights[detailTarget.indicator.code]?.[ev.role] ?? 0;
                  return (
                    <div
                      key={ev.role}
                      className={`p-3 rounded-xl border flex items-center justify-between ${
                        pct > 0
                          ? 'bg-white border-sky-200 text-slate-900'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      <span className="text-xs font-semibold">{ev.label}</span>
                      <span className="font-mono text-xs font-bold tabular-nums">
                        {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};
