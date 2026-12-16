import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, Save, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import {
  ADULT_EVALUATORS,
  MASTER_ASPECTS,
  createDefaultEvaluatorWeights,
} from '../../data/seedData';
import {
  AdultEvaluatorRole,
  EvaluatorRole,
  EvaluatorWeightMap,
  UserAccount,
} from '../../types/slc';
import {
  getAspectEvaluatorWeights,
  normalizeEvaluatorWeights,
} from '../../utils/calculationEngine';
import { hasActiveAssignment } from '../../utils/assignmentUtils';
import { ConfirmDialog } from '../ModalDialog';
import {
  AnimatedSegmentedTabs,
  SNAPPY_EASE,
  SPRING_TACTILE,
} from '../MotionPrimitives';

type WeightsTab = 'evaluators' | 'aspects';

const assignedRolesForAspect = (
  accounts: UserAccount[],
  aspectId: string
): AdultEvaluatorRole[] =>
  ADULT_EVALUATORS.filter((evaluator) =>
    accounts.some(
      (account) =>
        account.role === evaluator.role &&
        (!hasActiveAssignment(account.assignedAspectIds) ||
          account.assignedAspectIds?.includes(aspectId))
    )
  ).map((evaluator) => evaluator.role);

const buildAspectWeightDraft = (
  accounts: UserAccount[],
  evaluatorWeights: Record<string, EvaluatorWeightMap>
): Record<string, EvaluatorWeightMap> => {
  const draft: Record<string, EvaluatorWeightMap> = {};
  MASTER_ASPECTS.forEach((aspect) => {
    draft[aspect.id] = normalizeEvaluatorWeights(
      getAspectEvaluatorWeights(aspect, evaluatorWeights),
      [...assignedRolesForAspect(accounts, aspect.id), 'siswa']
    );
  });
  return draft;
};

const expandAspectWeightsToIndicators = (
  aspectWeights: Record<string, EvaluatorWeightMap>
): Record<string, EvaluatorWeightMap> => {
  const weights: Record<string, EvaluatorWeightMap> = {};
  MASTER_ASPECTS.forEach((aspect) => {
    aspect.indicators.forEach((indicator) => {
      weights[indicator.code] = { ...aspectWeights[aspect.id] };
    });
  });
  return weights;
};

export const AdminWeightsView: React.FC = () => {
  const { state, updateEvaluatorWeights, updateAspectWeights } = useAppState();
  const isAdmin = state.session?.role === 'admin';
  const [activeTab, setActiveTab] = useState<WeightsTab>('evaluators');
  const [draftAspectEvaluatorWeights, setDraftAspectEvaluatorWeights] =
    useState<Record<string, EvaluatorWeightMap>>(() =>
      buildAspectWeightDraft(state.accounts, state.evaluatorWeights)
    );
  const [draftAspectWeights, setDraftAspectWeights] = useState<
    Record<string, number>
  >(() => ({ ...state.aspectWeights }));
  const [savedMessage, setSavedMessage] = useState('');
  const [presetConfirmOpen, setPresetConfirmOpen] = useState(false);

  useEffect(() => {
    setDraftAspectEvaluatorWeights(
      buildAspectWeightDraft(state.accounts, state.evaluatorWeights)
    );
  }, [state.accounts, state.evaluatorWeights]);

  useEffect(() => {
    setDraftAspectWeights({ ...state.aspectWeights });
  }, [state.aspectWeights]);

  const showToast = (message: string) => {
    setSavedMessage(message);
    window.setTimeout(() => setSavedMessage(''), 3500);
  };

  const evaluatorValidation = useMemo(() => {
    const invalidAspectIds: string[] = [];
    let disabledCount = 0;

    MASTER_ASPECTS.forEach((aspect) => {
      const assignedRoles: EvaluatorRole[] = [
        ...assignedRolesForAspect(state.accounts, aspect.id),
        'siswa',
      ];
      const weights = draftAspectEvaluatorWeights[aspect.id];
      const sum = assignedRoles.reduce(
        (total, role) => total + (Number(weights?.[role]) || 0),
        0
      );
      if (sum === 0) disabledCount += 1;
      else if (sum !== 100) invalidAspectIds.push(aspect.id);
    });

    return {
      invalidAspectIds,
      isValid: invalidAspectIds.length === 0,
      disabledCount,
      activeCount: MASTER_ASPECTS.length - disabledCount - invalidAspectIds.length,
    };
  }, [draftAspectEvaluatorWeights, state.accounts]);

  const draftAspectTotal = useMemo(
    () =>
      MASTER_ASPECTS.reduce(
        (sum, aspect) =>
          sum + (Number(draftAspectWeights[aspect.id]) || 0),
        0
      ),
    [draftAspectWeights]
  );

  const handleEvaluatorInput = (
    aspectId: string,
    role: EvaluatorRole,
    raw: string
  ) => {
    const value = Math.max(0, Math.min(100, Math.round(Number(raw) || 0)));
    setDraftAspectEvaluatorWeights((previous) => ({
      ...previous,
      [aspectId]: {
        ...previous[aspectId],
        [role]: value,
      },
    }));
  };

  const saveEvaluatorWeights = (
    weightsByAspect: Record<string, EvaluatorWeightMap>
  ) => {
    updateEvaluatorWeights(expandAspectWeightsToIndicators(weightsByAspect));
  };

  const handleApplyPresetAll = () => {
    const presetByAspect = buildAspectWeightDraft(
      state.accounts,
      createDefaultEvaluatorWeights()
    );
    setDraftAspectEvaluatorWeights(presetByAspect);
    saveEvaluatorWeights(presetByAspect);
    showToast('Preset bobot penilai per aspek diterapkan dan disimpan.');
  };

  const handleSaveEvaluatorWeights = () => {
    if (!evaluatorValidation.isValid) return;
    saveEvaluatorWeights(draftAspectEvaluatorWeights);
    showToast(
      'Bobot penilai per aspek tersimpan. Semua indikator dalam aspek dihitung rata.'
    );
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
          Pengaturan bobot penilaian hanya dapat diubah oleh Admin Sekolah.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="surface-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <AnimatedSegmentedTabs
              layoutId="admin-weights-main-tabs"
              variant="navy"
              activeId={activeTab}
              onChange={(id) => setActiveTab(id as WeightsTab)}
              items={[
                { id: 'evaluators', label: '1. Bobot Penilai per Aspek' },
                { id: 'aspects', label: '2. Bobot Antar 9 Aspek Utama' },
              ]}
            />
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={() => setPresetConfirmOpen(true)}
            className="btn-sheen inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-lg shadow-sm cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Isi Bobot Standar Otomatis</span>
          </motion.button>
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
        {activeTab === 'evaluators' ? (
          <motion.section
            key="tab-evaluators"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: SNAPPY_EASE }}
            className="surface-card p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-display font-bold text-[#0d1636]">
                  Persentase Penilai per Aspek
                </h3>
                <p className="mt-0.5 max-w-3xl text-xs text-slate-500">
                  Bobot murid berlaku untuk penilaian diri; bobot penilai dewasa
                  tersedia jika ada akun yang ditugaskan. Total tiap aspek harus
                  100% atau 0%, dan bobotnya dibagi rata ke semua indikator.
                </p>
              </div>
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
                <span>Simpan Bobot Per Aspek</span>
              </motion.button>
            </div>

            {evaluatorValidation.invalidAspectIds.length > 0 ? (
              <div className="flex items-start gap-2.5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">
                    Total bobot seluruh penilai, termasuk murid, harus 100% atau
                    0% per aspek.
                  </span>{' '}
                  Periksa:{' '}
                  <span className="font-mono font-bold">
                    {evaluatorValidation.invalidAspectIds
                      .map(
                        (id) =>
                          MASTER_ASPECTS.find((aspect) => aspect.id === id)?.name ??
                          id
                      )
                      .join(', ')}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {evaluatorValidation.activeCount} aspek aktif;{' '}
                  {evaluatorValidation.disabledCount} aspek belum ditugaskan
                  atau berbobot 0%.
                </span>
              </div>
            )}

            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full min-w-[1120px] border-collapse text-left">
                <thead>
                  <tr className="table-head-navy text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-3.5 px-4 w-[240px]">Aspek Penilaian</th>
                    {ADULT_EVALUATORS.map((evaluator) => (
                      <th
                        key={evaluator.role}
                        className="py-3.5 px-2 text-center w-[92px]"
                      >
                        {evaluator.shortLabel} (%)
                      </th>
                    ))}
                    <th className="py-3.5 px-2 text-center w-[92px]">
                      Murid (%)
                    </th>
                    <th className="py-3.5 px-3 text-center w-[95px]">Total</th>
                    <th className="py-3.5 px-4 text-right w-[170px]">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white text-xs">
                  {MASTER_ASPECTS.map((aspect) => {
                    const assignedRoles = assignedRolesForAspect(
                      state.accounts,
                      aspect.id
                    );
                    const weightedRoles: EvaluatorRole[] = [
                      ...assignedRoles,
                      'siswa',
                    ];
                    const weights = draftAspectEvaluatorWeights[aspect.id];
                    const sum = weightedRoles.reduce(
                      (total, role) => total + (Number(weights?.[role]) || 0),
                      0
                    );
                    const isValid = sum === 0 || sum === 100;
                    const status =
                      sum === 0
                        ? 'Bobot nonaktif'
                        : sum === 100
                        ? assignedRoles.length === 0
                          ? 'Aktif · Murid'
                          : 'Aktif'
                        : 'Total harus 100%';

                    return (
                      <tr
                        key={aspect.id}
                        className={
                          isValid
                            ? 'hover:bg-[#f4f7fe]/50'
                            : 'bg-rose-50/50'
                        }
                      >
                        <td className="py-3 px-4">
                          <div className="font-display font-bold text-[#0d1636]">
                            {aspect.order}. {aspect.name}
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-500">
                            {aspect.indicators.length} indikator · bobot dibagi rata
                          </div>
                        </td>
                        {ADULT_EVALUATORS.map((evaluator) => {
                          const isAssigned = assignedRoles.includes(evaluator.role);
                          return (
                            <td
                              key={evaluator.role}
                              className="py-2 px-1.5 text-center"
                            >
                              {isAssigned ? (
                                <div className="inline-flex items-center gap-1">
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={weights?.[evaluator.role] ?? 0}
                                    onChange={(event) =>
                                      handleEvaluatorInput(
                                        aspect.id,
                                        evaluator.role,
                                        event.target.value
                                      )
                                    }
                                    aria-label={`Bobot ${evaluator.label} pada aspek ${aspect.name}`}
                                    className="w-16 px-2 py-1.5 text-center font-mono text-xs font-semibold bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
                                  />
                                  <span className="text-[10px] text-slate-500">%</span>
                                </div>
                              ) : (
                                <span
                                  className="text-slate-300"
                                  title={`Tidak ada akun ${evaluator.label} yang ditugaskan ke aspek ini`}
                                >
                                  —
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2 px-1.5 text-center">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={weights?.siswa ?? 0}
                              onChange={(event) =>
                                handleEvaluatorInput(
                                  aspect.id,
                                  'siswa',
                                  event.target.value
                                )
                              }
                              aria-label={`Bobot Murid pada aspek ${aspect.name}`}
                              className="w-16 px-2 py-1.5 text-center font-mono text-xs font-semibold bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
                            />
                            <span className="text-[10px] text-slate-500">%</span>
                          </div>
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
                          <span
                            className={`inline-flex rounded-lg border px-2.5 py-1 text-[10px] font-semibold ${
                              !isValid
                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                : assignedRoles.length === 0 || sum === 0
                                ? 'border-slate-200 bg-slate-50 text-slate-500'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.section>
        ) : (
          <motion.section
            key="tab-aspects"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: SNAPPY_EASE }}
            className="surface-card p-4 sm:p-5 space-y-4"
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
                    MASTER_ASPECTS.forEach((aspect) => {
                      defaults[aspect.id] = aspect.defaultWeight;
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
                const value =
                  draftAspectWeights[aspect.id] ?? aspect.defaultWeight;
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
                        value={value}
                        onChange={(event) =>
                          setDraftAspectWeights((previous) => ({
                            ...previous,
                            [aspect.id]: Number(event.target.value) || 0,
                          }))
                        }
                        aria-label={`Slider bobot ${aspect.name}`}
                        className="flex-1 accent-[#1d63f5] cursor-pointer"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={value}
                        onChange={(event) =>
                          setDraftAspectWeights((previous) => ({
                            ...previous,
                            [aspect.id]: Math.max(
                              0,
                              Math.min(100, Number(event.target.value) || 0)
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
                whileHover={
                  draftAspectTotal === 100 ? { y: -1.5 } : undefined
                }
                whileTap={
                  draftAspectTotal === 100 ? { scale: 0.96 } : undefined
                }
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

      <ConfirmDialog
        open={presetConfirmOpen}
        onClose={() => setPresetConfirmOpen(false)}
        onConfirm={handleApplyPresetAll}
        title="Terapkan Bobot Standar Otomatis?"
        subtitle="Mengisi bobot penilai per aspek dengan preset sekolah"
        tone="blue"
        icon={<Sparkles className="w-5 h-5" />}
        confirmLabel="Ya, Terapkan Preset"
        cancelLabel="Batal"
        description={
          <p>
            Bobot standar diterapkan pada aspek yang sudah memiliki akun
            penilai bertugas. Indikator di setiap aspek akan mendapat bobot
            yang sama.
          </p>
        }
      />
    </div>
  );
};
