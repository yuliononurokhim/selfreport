import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  PowerOff,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import {
  ADULT_EVALUATORS,
  MASTER_ASPECTS,
  TOTAL_INDICATORS_COUNT,
  createDefaultEvaluatorWeights,
  createDefaultIndicatorWeights,
} from '../../data/seedData';
import { AdultEvaluatorRole, EvaluatorWeightMap, Indicator } from '../../types/slc';
import { getEvaluatorWeightSum } from '../../utils/calculationEngine';
import { ConfirmDialog, ModalDialog } from '../ModalDialog';
import {
  AnimatedSegmentedTabs,
  SNAPPY_EASE,
  SPRING_TACTILE,
} from '../MotionPrimitives';

type WeightsTab = 'evaluators' | 'subcriteria' | 'aspects';

export const AdminWeightsView: React.FC = () => {
  const {
    state,
    updateEvaluatorWeights,
    updateIndicatorWeights,
    updateAspectWeights,
  } = useAppState();

  const isAdmin = state.session?.role === 'admin';
  const [activeTab, setActiveTab] = useState<WeightsTab>('evaluators');
  const [aspectFilter, setAspectFilter] = useState<string>('all');

  const [draftEvaluatorWeights, setDraftEvaluatorWeights] = useState<
    Record<string, EvaluatorWeightMap>
  >(() => JSON.parse(JSON.stringify(state.evaluatorWeights)));

  const [draftIndicatorWeights, setDraftIndicatorWeights] = useState<
    Record<string, number>
  >(() => ({ ...state.indicatorWeights }));

  const [draftAspectWeights, setDraftAspectWeights] = useState<
    Record<string, number>
  >(() => ({ ...state.aspectWeights }));

  const [savedMessage, setSavedMessage] = useState<string>('');
  const [presetConfirmOpen, setPresetConfirmOpen] = useState<boolean>(false);
  const [inspectIndicator, setInspectIndicator] = useState<Indicator | null>(null);

  useEffect(() => {
    setDraftEvaluatorWeights(JSON.parse(JSON.stringify(state.evaluatorWeights)));
  }, [state.evaluatorWeights]);

  useEffect(() => {
    setDraftIndicatorWeights({ ...state.indicatorWeights });
  }, [state.indicatorWeights]);

  useEffect(() => {
    setDraftAspectWeights({ ...state.aspectWeights });
  }, [state.aspectWeights]);

  const showToast = (msg: string) => {
    setSavedMessage(msg);
    setTimeout(() => setSavedMessage(''), 3500);
  };

  const evaluatorValidation = useMemo(() => {
    const invalidCodes: string[] = [];
    let disabledCount = 0;

    for (const aspect of MASTER_ASPECTS) {
      for (const ind of aspect.indicators) {
        const sum = getEvaluatorWeightSum(draftEvaluatorWeights[ind.code]);
        if (sum === 0) {
          disabledCount += 1;
        } else if (sum !== 100) {
          invalidCodes.push(ind.code);
        }
      }
    }

    return {
      isValid: invalidCodes.length === 0,
      invalidCodes,
      disabledCount,
      activeCount: TOTAL_INDICATORS_COUNT - disabledCount - invalidCodes.length,
    };
  }, [draftEvaluatorWeights]);

  const subcriteriaValidation = useMemo(() => {
    const invalidAspectIds: string[] = [];
    const aspectSums: Record<string, number> = {};

    for (const aspect of MASTER_ASPECTS) {
      const sum = aspect.indicators.reduce(
        (acc, ind) => acc + (Number(draftIndicatorWeights[ind.code]) || 0),
        0
      );
      aspectSums[aspect.id] = sum;
      if (sum !== 100) {
        invalidAspectIds.push(aspect.id);
      }
    }

    return {
      isValid: invalidAspectIds.length === 0,
      invalidAspectIds,
      aspectSums,
    };
  }, [draftIndicatorWeights]);

  const draftAspectTotal = useMemo(() => {
    return MASTER_ASPECTS.reduce(
      (sum, aspect) => sum + (Number(draftAspectWeights[aspect.id]) || 0),
      0
    );
  }, [draftAspectWeights]);

  const handleEvaluatorInput = (
    code: string,
    role: AdultEvaluatorRole,
    raw: string
  ) => {
    const val = Math.max(0, Math.min(100, Math.round(Number(raw) || 0)));
    setDraftEvaluatorWeights((prev) => ({
      ...prev,
      [code]: {
        ...(prev[code] ?? {
          guru_kelas: 0,
          guru_pai: 0,
          guru_mengaji: 0,
          guru_pjok: 0,
          guru_bk: 0,
          orang_tua: 0,
        }),
        [role]: val,
      },
    }));
  };

  const handleToggleDisableIndicator = (code: string) => {
    const currentSum = getEvaluatorWeightSum(draftEvaluatorWeights[code]);
    if (currentSum === 0) {
      const defaults = createDefaultEvaluatorWeights();
      setDraftEvaluatorWeights((prev) => ({
        ...prev,
        [code]: defaults[code],
      }));
    } else {
      setDraftEvaluatorWeights((prev) => ({
        ...prev,
        [code]: {
          guru_kelas: 0,
          guru_pai: 0,
          guru_mengaji: 0,
          guru_pjok: 0,
          guru_bk: 0,
          orang_tua: 0,
        },
      }));
    }
  };

  const handleApplyPresetAll = () => {
    const presetEval = createDefaultEvaluatorWeights();
    const presetSub = createDefaultIndicatorWeights();
    setDraftEvaluatorWeights(presetEval);
    setDraftIndicatorWeights(presetSub);
    updateEvaluatorWeights(presetEval);
    updateIndicatorWeights(presetSub);
    showToast(
      'Preset "Isi Bobot Standar Otomatis" diterapkan dan disimpan untuk 32 indikator.'
    );
  };

  const handleSaveEvaluatorWeights = () => {
    if (!evaluatorValidation.isValid) return;
    updateEvaluatorWeights(draftEvaluatorWeights);
    showToast(
      'Bobot penilai 32 indikator tersimpan. Form penilaian tiap guru otomatis diperbarui.'
    );
  };

  const handleSplitAspectEvenly = (aspectId: string) => {
    const aspect = MASTER_ASPECTS.find((a) => a.id === aspectId);
    if (!aspect) return;
    const count = aspect.indicators.length;
    const base = Math.floor(100 / count);
    const rem = 100 - base * count;
    setDraftIndicatorWeights((prev) => {
      const next = { ...prev };
      aspect.indicators.forEach((ind, idx) => {
        next[ind.code] = base + (idx < rem ? 1 : 0);
      });
      return next;
    });
  };

  const handleSaveSubcriteriaWeights = () => {
    if (!subcriteriaValidation.isValid) return;
    updateIndicatorWeights(draftIndicatorWeights);
    showToast('Bobot sub-kriteria di dalam 9 aspek utama berhasil disimpan.');
  };

  const handleSaveAspectWeights = () => {
    if (draftAspectTotal !== 100) return;
    updateAspectWeights(draftAspectWeights);
    showToast('Bobot antar 9 aspek utama berhasil disimpan.');
  };

  if (!isAdmin) {
    return (
      <div className="surface-card p-8 text-center">
        <h2 className="text-base font-display font-bold text-[#0d1636]">
          Halaman Khusus Admin Sekolah
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Pengaturan bobot dinamis per indikator hanya dapat diubah oleh Admin Sekolah.
        </p>
      </div>
    );
  }

  const visibleAspects = MASTER_ASPECTS.filter(
    (a) => aspectFilter === 'all' || a.id === aspectFilter
  );

  const aspectFilterItems = [
    { id: 'all', label: 'Semua (32)' },
    ...MASTER_ASPECTS.map((aspect) => ({
      id: aspect.id,
      label: `${aspect.order}. ${aspect.name}`,
    })),
  ];

  return (
    <div className="space-y-6">
      {/* Top Action & Preset Banner */}
      <section className="surface-card p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-lg font-display font-bold text-[#0d1636]">
              Pengaturan Bobot Dinamis 32 Indikator &amp; 9 Aspek
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Perubahan bobot di sini langsung menentukan indikator mana saja yang muncul pada form penilaian setiap guru dan memengaruhi kalkulasi nilai real-time.
            </p>
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={() => setPresetConfirmOpen(true)}
            className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl shadow-[0_8px_18px_-6px_rgba(37,99,235,0.5)] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>Isi Bobot Standar Otomatis</span>
          </motion.button>
        </div>

        <div className="mt-4 p-3.5 rounded-xl bg-[#f4f7fe] border border-slate-200/80 text-xs text-slate-700">
          <span className="font-bold text-[#0d1636]">Catatan Penilaian Siswa:</span>{' '}
          Penilaian dari <span className="font-semibold">Siswa (Self-Assessment)</span> tidak masuk ke rumus nilai resmi (bobot otomatis <span className="font-mono font-bold text-[#1d63f5]">0%</span>), melainkan disimpan terpisah sebagai data pembanding saat presentasi SLC.
        </div>

        {/* Animated Sub-Navigation Tabs */}
        <div className="mt-5">
          <AnimatedSegmentedTabs
            layoutId="admin-weights-main-tabs"
            variant="navy"
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as WeightsTab)}
            items={[
              { id: 'evaluators', label: '1. Bobot Penilai per Indikator (32)' },
              { id: 'subcriteria', label: '2. Bobot Sub-Kriteria dalam Aspek' },
              { id: 'aspects', label: '3. Bobot Antar 9 Aspek Utama' },
            ]}
          />
        </div>
      </section>

      <AnimatePresence>
        {savedMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2.5 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm shadow-xs"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {/* TAB 1: Evaluator Weights per 32 Indicators */}
        {activeTab === 'evaluators' && (
          <motion.section
            key="tab-evaluators"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: SNAPPY_EASE }}
            className="surface-card p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <AnimatedSegmentedTabs
                layoutId="weights-aspect-filter"
                variant="navy"
                activeId={aspectFilter}
                onChange={setAspectFilter}
                items={aspectFilterItems}
              />

              <motion.button
                type="button"
                whileHover={evaluatorValidation.isValid ? { y: -1.5 } : undefined}
                whileTap={evaluatorValidation.isValid ? { scale: 0.96 } : undefined}
                disabled={!evaluatorValidation.isValid}
                onClick={handleSaveEvaluatorWeights}
                className={`btn-sheen inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-colors cursor-pointer shrink-0 ${
                  evaluatorValidation.isValid
                    ? 'bg-gradient-to-r from-[#16b864] to-[#0d9448] text-white shadow-md'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Save className="w-4 h-4" />
                <span>Simpan Bobot 32 Indikator</span>
              </motion.button>
            </div>

            {!evaluatorValidation.isValid ? (
              <div className="flex items-start gap-2.5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">
                    Validasi Belum Terpenuhi ({evaluatorValidation.invalidCodes.length} indikator):
                  </span>{' '}
                  Total bobot penilai dewasa per sub-kriteria harus tepat <span className="font-mono font-bold">100%</span> (atau <span className="font-mono font-bold">0%</span> jika indikator dinonaktifkan). Periksa kode:{' '}
                  <span className="font-mono font-bold">
                    {evaluatorValidation.invalidCodes.join(', ')}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Seluruh {TOTAL_INDICATORS_COUNT} indikator valid ({evaluatorValidation.activeCount} aktif 100%, {evaluatorValidation.disabledCount} dinonaktifkan 0%).
                  </span>
                </div>
                <span className="font-mono font-semibold">Siap Disimpan</span>
              </div>
            )}

            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left border-collapse min-w-[920px]">
                <thead>
                  <tr className="table-head-navy text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-3.5 px-4 w-[240px]">Kode &amp; Sub-Kriteria</th>
                    {ADULT_EVALUATORS.map((ev) => (
                      <th key={ev.role} className="py-3.5 px-2 text-center w-[86px]">
                        {ev.shortLabel} (%)
                      </th>
                    ))}
                    <th className="py-3.5 px-2 text-center w-[92px] text-slate-300">
                      Siswa
                    </th>
                    <th className="py-3.5 px-3 text-center w-[95px]">Total</th>
                    <th className="py-3.5 px-4 text-right w-[110px]">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs bg-white">
                  {visibleAspects.map((aspect) => (
                    <React.Fragment key={aspect.id}>
                      <tr className="bg-[#f4f7fe]">
                        <td
                          colSpan={10}
                          className="py-2.5 px-4 font-display font-bold text-[#0d1636]"
                        >
                          {aspect.order}. {aspect.name} ({aspect.indicators.length} Indikator)
                        </td>
                      </tr>
                      {aspect.indicators.map((ind) => {
                        const wMap = draftEvaluatorWeights[ind.code];
                        const sum = getEvaluatorWeightSum(wMap);
                        const isDisabled = sum === 0;
                        const isValidRow = sum === 100 || sum === 0;

                        return (
                          <tr
                            key={ind.code}
                            className={`${
                              !isValidRow
                                ? 'bg-rose-50/50'
                                : isDisabled
                                ? 'bg-slate-50/40 text-slate-400'
                                : 'hover:bg-[#f4f7fe]/50'
                            }`}
                          >
                            <td className="py-2.5 px-4">
                              <button
                                type="button"
                                onClick={() => setInspectIndicator(ind)}
                                className="flex items-center gap-2 text-left group cursor-pointer"
                                title="Lihat detail indikator & rincian bobot"
                              >
                                <span className="font-mono text-xs font-bold text-[#1d63f5] bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                                  {ind.code}
                                </span>
                                <span className="font-semibold text-slate-900 group-hover:text-[#1d63f5] transition-colors">
                                  {ind.name}
                                </span>
                                <Info className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1d63f5] shrink-0" />
                              </button>
                            </td>

                            {ADULT_EVALUATORS.map((ev) => (
                              <td key={ev.role} className="py-2 px-1.5 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={wMap?.[ev.role] ?? 0}
                                  onChange={(e) =>
                                    handleEvaluatorInput(
                                      ind.code,
                                      ev.role,
                                      e.target.value
                                    )
                                  }
                                  aria-label={`Bobot ${ev.label} untuk ${ind.code}`}
                                  className="w-16 px-2 py-1.5 text-center font-mono text-xs font-semibold bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
                                />
                              </td>
                            ))}

                            <td className="py-2 px-2 text-center font-mono text-xs text-slate-500">
                              0% (Pembanding)
                            </td>

                            <td className="py-2 px-3 text-center">
                              <span
                                className={`font-mono text-xs font-bold tabular-nums ${
                                  sum === 100
                                    ? 'text-emerald-700'
                                    : sum === 0
                                    ? 'text-slate-500'
                                    : 'text-rose-700'
                                }`}
                              >
                                {sum}%
                              </span>
                            </td>

                            <td className="py-2 px-4 text-right">
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.92 }}
                                onClick={() => handleToggleDisableIndicator(ind.code)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                  isDisabled
                                    ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                    : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                                }`}
                              >
                                <PowerOff className="w-3 h-3" />
                                <span>{isDisabled ? 'Aktifkan' : '0%'}</span>
                              </motion.button>
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.section>
        )}

        {/* TAB 2: Sub-Criteria Weights within Each of 9 Aspects */}
        {activeTab === 'subcriteria' && (
          <motion.section
            key="tab-subcriteria"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: SNAPPY_EASE }}
            className="surface-card p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-display font-bold text-[#0d1636]">
                  Bobot Sub-Kriteria di Dalam Masing-Masing 9 Aspek Utama
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Jumlah bobot indikator di dalam setiap aspek harus tepat 100%
                </p>
              </div>

              <motion.button
                type="button"
                whileHover={subcriteriaValidation.isValid ? { y: -1.5 } : undefined}
                whileTap={subcriteriaValidation.isValid ? { scale: 0.96 } : undefined}
                disabled={!subcriteriaValidation.isValid}
                onClick={handleSaveSubcriteriaWeights}
                className={`btn-sheen inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                  subcriteriaValidation.isValid
                    ? 'bg-gradient-to-r from-[#16b864] to-[#0d9448] text-white shadow-md'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Save className="w-4 h-4" />
                <span>Simpan Bobot Sub-Kriteria</span>
              </motion.button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {MASTER_ASPECTS.map((aspect) => {
                const aspectSum = subcriteriaValidation.aspectSums[aspect.id] ?? 0;
                const isValid = aspectSum === 100;

                return (
                  <div
                    key={aspect.id}
                    className={`p-5 rounded-2xl border ${
                      isValid
                        ? 'bg-[#f8faff] border-slate-200'
                        : 'bg-rose-50/40 border-rose-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/70">
                      <div>
                        <div className="text-sm font-display font-bold text-[#0d1636]">
                          {aspect.order}. {aspect.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {aspect.indicators.length} Sub-Kriteria
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.93 }}
                          onClick={() => handleSplitAspectEvenly(aspect.id)}
                          className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer"
                        >
                          Bagi Rata
                        </motion.button>
                        <span
                          className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg tabular-nums ${
                            isValid
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {aspectSum}%
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 space-y-2.5">
                      {aspect.indicators.map((ind) => (
                        <div
                          key={ind.code}
                          className="flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-xs font-bold text-[#1d63f5] bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded shrink-0">
                              {ind.code}
                            </span>
                            <span className="text-xs font-medium text-slate-800 truncate">
                              {ind.name}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={draftIndicatorWeights[ind.code] ?? 0}
                              onChange={(e) => {
                                const num = Math.max(
                                  0,
                                  Math.min(100, Math.round(Number(e.target.value) || 0))
                                );
                                setDraftIndicatorWeights((prev) => ({
                                  ...prev,
                                  [ind.code]: num,
                                }));
                              }}
                              aria-label={`Bobot sub-kriteria ${ind.code}`}
                              className="w-16 px-2 py-1 text-right font-mono text-xs font-bold bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
                            />
                            <span className="font-mono text-xs text-slate-500">%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.section>
        )}

        {/* TAB 3: Weights Among 9 Main Aspects */}
        {activeTab === 'aspects' && (
          <motion.section
            key="tab-aspects"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: SNAPPY_EASE }}
            className="surface-card p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-display font-bold text-[#0d1636]">
                  Bobot Antar 9 Aspek Utama (Skor Akhir Rapor)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Total bobot seluruh 9 aspek utama harus tepat 100%
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div
                  className={`px-3.5 py-2 rounded-xl border text-xs font-mono font-bold tabular-nums ${
                    draftAspectTotal === 100
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  Total: {draftAspectTotal}%
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    const defaults: Record<string, number> = {};
                    MASTER_ASPECTS.forEach((a) => {
                      defaults[a.id] = a.defaultWeight;
                    });
                    setDraftAspectWeights(defaults);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-[#f4f7fe] hover:bg-slate-200 rounded-xl cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Bobot Awal</span>
                </motion.button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {MASTER_ASPECTS.map((aspect) => {
                const val = draftAspectWeights[aspect.id] ?? aspect.defaultWeight;
                return (
                  <div
                    key={aspect.id}
                    className="p-4 rounded-2xl bg-[#f8faff] border border-slate-200/80 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0d1636]">
                        {aspect.order}. {aspect.name}
                      </span>
                      <span className="text-xs text-slate-500">
                        {aspect.indicators.length} indikator
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={0}
                        max={40}
                        value={val}
                        onChange={(e) =>
                          setDraftAspectWeights((prev) => ({
                            ...prev,
                            [aspect.id]: Number(e.target.value) || 0,
                          }))
                        }
                        aria-label={`Slider bobot ${aspect.name}`}
                        className="flex-1 accent-[#1d63f5] cursor-pointer"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={val}
                        onChange={(e) =>
                          setDraftAspectWeights((prev) => ({
                            ...prev,
                            [aspect.id]: Math.max(
                              0,
                              Math.min(100, Number(e.target.value) || 0)
                            ),
                          }))
                        }
                        aria-label={`Angka bobot ${aspect.name}`}
                        className="w-16 px-2 py-1 text-right font-mono text-sm font-bold bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
                      />
                      <span className="font-mono text-xs text-slate-500">%</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <motion.button
                type="button"
                whileHover={draftAspectTotal === 100 ? { y: -1.5 } : undefined}
                whileTap={draftAspectTotal === 100 ? { scale: 0.96 } : undefined}
                disabled={draftAspectTotal !== 100}
                onClick={handleSaveAspectWeights}
                className={`btn-sheen inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                  draftAspectTotal === 100
                    ? 'bg-gradient-to-r from-[#16b864] to-[#0d9448] text-white shadow-md'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Save className="w-4 h-4" />
                <span>Simpan Bobot 9 Aspek</span>
              </motion.button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Preset Weights Confirmation Modal */}
      <ConfirmDialog
        open={presetConfirmOpen}
        onClose={() => setPresetConfirmOpen(false)}
        onConfirm={handleApplyPresetAll}
        title="Terapkan Bobot Standar Otomatis?"
        subtitle="Mengisi 32 indikator & sub-kriteria ke standar sekolah"
        tone="blue"
        icon={<Sparkles className="w-5 h-5" />}
        confirmLabel="Ya, Terapkan Preset"
        cancelLabel="Batal"
        description={
          <p>
            Pengaturan bobot manual Anda pada seluruh{' '}
            <strong>32 indikator</strong> dan sub-kriteria akan diisi ulang dengan preset standar otomatis (total tepat 100%). Anda tetap dapat mengedit angka persentase secara manual setelahnya.
          </p>
        }
      />

      {/* Indicator Weight Breakdown Modal */}
      <ModalDialog
        open={Boolean(inspectIndicator)}
        onClose={() => setInspectIndicator(null)}
        title={
          inspectIndicator
            ? `${inspectIndicator.code} — ${inspectIndicator.name}`
            : ''
        }
        subtitle="Rincian Deskripsi & Komposisi Bobot Penilai"
        icon={<Info className="w-5 h-5" />}
        tone="navy"
        size="md"
        footer={
          <button
            type="button"
            onClick={() => setInspectIndicator(null)}
            className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl cursor-pointer"
          >
            Tutup
          </button>
        }
      >
        {inspectIndicator && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#f4f7fe] border border-slate-200/80 text-sm text-slate-700 leading-relaxed">
              {inspectIndicator.description}
            </div>
            <div className="space-y-2.5">
              {ADULT_EVALUATORS.map((ev) => {
                const val =
                  draftEvaluatorWeights[inspectIndicator.code]?.[ev.role] ?? 0;
                return (
                  <div key={ev.role} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{ev.label}</span>
                      <span className="font-mono font-bold text-[#1d63f5] tabular-nums">
                        {val}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#1d63f5] to-[#4f46e5]"
                        style={{ width: `${Math.min(100, val)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Siswa (Self-Assessment Pembanding)</span>
                <span className="font-mono font-bold">0%</span>
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};
