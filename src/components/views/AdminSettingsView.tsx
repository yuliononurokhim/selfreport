import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { MASTER_ASPECTS } from '../../data/seedData';
import { compressSchoolLogo } from '../../utils/imageUpload';
import { ConfirmDialog } from '../ModalDialog';
import { SPRING_TACTILE } from '../MotionPrimitives';
import { SchoolLogo } from '../SchoolLogo';

export const AdminSettingsView: React.FC = () => {
  const {
    state,
    activePeriod,
    cloudSyncStatus,
    setActivePeriod,
    updatePeriodMeta,
    updateAspectWeights,
    updateSchoolProfile,
    resetDemoData,
  } = useAppState();

  const isAdmin = state.session?.role === 'admin';
  const schoolLogoInputRef = useRef<HTMLInputElement | null>(null);

  const [draftWeights, setDraftWeights] = useState<Record<string, number>>(() => ({
    ...state.aspectWeights,
  }));
  const [schoolName, setSchoolName] = useState(state.schoolProfile.name);
  const [schoolLogoUrl, setSchoolLogoUrl] = useState(state.schoolProfile.logoUrl);
  const [schoolProfileError, setSchoolProfileError] = useState('');
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string>('');
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);

  useEffect(() => {
    setDraftWeights({ ...state.aspectWeights });
  }, [state.aspectWeights]);

  useEffect(() => {
    setSchoolName(state.schoolProfile.name);
    setSchoolLogoUrl(state.schoolProfile.logoUrl);
  }, [state.schoolProfile.name, state.schoolProfile.logoUrl]);

  const draftTotal = useMemo(() => {
    return MASTER_ASPECTS.reduce(
      (sum, aspect) => sum + (Number(draftWeights[aspect.id]) || 0),
      0
    );
  }, [draftWeights]);

  const handleWeightChange = (aspectId: string, raw: string) => {
    const num = Math.max(0, Math.min(100, Number(raw) || 0));
    setDraftWeights((prev) => ({
      ...prev,
      [aspectId]: num,
    }));
  };

  const handleResetDefaultWeights = () => {
    const defaults: Record<string, number> = {};
    for (const aspect of MASTER_ASPECTS) {
      defaults[aspect.id] = aspect.defaultWeight;
    }
    setDraftWeights(defaults);
  };

  const handleSaveWeights = () => {
    if (draftTotal !== 100) return;
    updateAspectWeights(draftWeights);
    setSavedNotice('Konfigurasi bobot 9 aspek disimpan; sinkronisasi database berjalan otomatis.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const handleSelectPeriod = (periodId: string) => {
    if (!isAdmin) return;
    setActivePeriod(periodId);
    setSavedNotice('Periode triwulan aktif diperbarui.');
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleSchoolLogoChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setSchoolProfileError('');
    setIsProcessingLogo(true);
    try {
      setSchoolLogoUrl(await compressSchoolLogo(file));
    } catch (error) {
      setSchoolProfileError(
        error instanceof Error ? error.message : 'Logo gagal diproses.'
      );
    } finally {
      setIsProcessingLogo(false);
      event.target.value = '';
    }
  };

  const handleSaveSchoolProfile = () => {
    setSchoolProfileError('');
    const result = updateSchoolProfile({
      name: schoolName,
      logoUrl: schoolLogoUrl,
    });
    if (!result.ok) {
      setSchoolProfileError(result.error ?? 'Identitas sekolah gagal disimpan.');
      return;
    }
    setSavedNotice('Nama dan logo sekolah disimpan; sinkronisasi berjalan otomatis.');
    setTimeout(() => setSavedNotice(''), 3200);
  };

  return (
    <div className="min-h-full w-full min-w-0 space-y-6">
      {!isAdmin && (
        <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 text-sm text-sky-900">
          Anda masuk sebagai pendidik. Pengaturan bobot aspek dan periode triwulan dikelola oleh Admin Sekolah dan berlaku otomatis untuk seluruh kelas.
        </div>
      )}

      <AnimatePresence>
        {savedNotice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2.5 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedNotice}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {isAdmin && (
        <section className="surface-card w-full min-w-0 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white shadow-xs">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-display font-bold text-[#0d1636]">
                  Identitas Sekolah
                </h2>
                <p className="text-xs text-slate-500">
                  Nama dan logo tampil di aplikasi, rapor, serta presentasi SLC.
                </p>
              </div>
            </div>
            <span
              role="status"
              aria-live="polite"
              className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold ${
                cloudSyncStatus === 'online'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : cloudSyncStatus === 'syncing'
                    ? 'border-sky-200 bg-sky-50 text-sky-700'
                    : cloudSyncStatus === 'denied'
                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                      : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              {cloudSyncStatus === 'online'
                ? 'Identitas tersinkron'
                : cloudSyncStatus === 'syncing'
                  ? 'Menyimpan identitas…'
                  : cloudSyncStatus === 'denied'
                    ? 'Akses database ditolak'
                    : cloudSyncStatus === 'connecting'
                      ? 'Menghubungkan database…'
                      : 'Menunggu koneksi database'}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(17rem,0.85fr)]">
            <div className="space-y-4">
              {schoolProfileError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
                >
                  {schoolProfileError}
                </div>
              )}
              <div>
                <label
                  htmlFor="school-name"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Nama Sekolah
                </label>
                <input
                  id="school-name"
                  type="text"
                  required
                  maxLength={120}
                  value={schoolName}
                  onChange={(event) => setSchoolName(event.target.value)}
                  placeholder="Contoh: SD Negeri ..."
                  className="w-full rounded-xl border border-slate-200 bg-[#f8faff] px-3.5 py-2.5 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <p className="mb-2 block text-xs font-bold text-slate-700">
                  Logo Sekolah
                </p>
                <input
                  ref={schoolLogoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => void handleSchoolLogoChange(event)}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={isProcessingLogo}
                    onClick={() => schoolLogoInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100 disabled:cursor-wait disabled:opacity-60"
                  >
                    {isProcessingLogo ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {isProcessingLogo ? 'Memproses logo…' : 'Upload / Ganti Logo'}
                  </motion.button>
                  {schoolLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setSchoolLogoUrl('')}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Hapus Logo
                    </button>
                  )}
                  <span className="text-[11px] text-slate-500">
                    Gambar diperkecil otomatis sebelum disimpan.
                  </span>
                </div>
              </div>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                disabled={!schoolName.trim() || isProcessingLogo}
                onClick={handleSaveSchoolProfile}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] px-4 py-2.5 text-xs font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                Simpan Identitas Sekolah
              </motion.button>
            </div>

            <div className="flex min-w-0 items-center gap-4 rounded-2xl border border-slate-200 bg-[#f8faff] p-5">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white text-indigo-600">
                <SchoolLogo
                  logoUrl={schoolLogoUrl}
                  imageClassName="h-full w-full object-contain p-1"
                  fallbackClassName="h-10 w-10"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Pratinjau
                </p>
                <p className="mt-1 break-words text-sm font-bold leading-relaxed text-slate-800">
                  {schoolName.trim() || 'Sekolah Dasar'}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Periode Triwulan Configuration */}
      <section className="surface-card w-full min-w-0 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-display font-bold text-[#0d1636]">
                Periode Triwulan &amp; Jadwal Student-Led Conference (SLC)
              </h2>
              <p className="text-xs text-slate-500">
                Periode aktif saat ini: {activePeriod.label} · TA {activePeriod.academicYear}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {state.periods.map((period) => {
            const isActive = period.id === state.activePeriodId;
            return (
              <motion.div
                key={period.id}
                whileHover={{ y: -2 }}
                className={`p-4 rounded-2xl border transition-colors ${
                  isActive
                    ? 'bg-gradient-to-br from-[#eef4ff] to-white border-[#1d63f5]/45 shadow-xs'
                    : 'bg-[#f8faff] border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-display font-bold text-[#0d1636]">
                    {period.label}
                  </span>
                  {isActive ? (
                    <span className="text-xs font-bold text-[#1d63f5]">
                      Aktif
                    </span>
                  ) : isAdmin ? (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => handleSelectPeriod(period.id)}
                      className="text-xs font-bold text-[#1d63f5] hover:underline cursor-pointer"
                    >
                      Aktifkan
                    </motion.button>
                  ) : null}
                </div>

                <div className="mt-2 space-y-2">
                  <div>
                    <label className="block text-xs text-slate-500">
                      Rentang Waktu
                    </label>
                    {isAdmin ? (
                      <input
                        type="text"
                        value={period.dateRange}
                        onChange={(e) =>
                          updatePeriodMeta(period.id, { dateRange: e.target.value })
                        }
                        className="mt-0.5 w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
                      />
                    ) : (
                      <div className="text-xs font-medium text-slate-800">
                        {period.dateRange}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500">
                      Tanggal SLC
                    </label>
                    {isAdmin ? (
                      <input
                        type="text"
                        value={period.slcSchedule}
                        onChange={(e) =>
                          updatePeriodMeta(period.id, { slcSchedule: e.target.value })
                        }
                        className="mt-0.5 w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
                      />
                    ) : (
                      <div className="text-xs font-medium text-slate-800">
                        {period.slcSchedule}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Bobot 9 Aspek Utama */}
      <section className="surface-card w-full min-w-0 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-display font-bold text-[#0d1636]">
              Konfigurasi Bobot 9 Aspek Utama
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Total bobot seluruh aspek harus tepat 100% untuk kalkulasi indeks rapor triwulan
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`px-3.5 py-2 rounded-xl border text-xs font-mono font-bold tabular-nums ${
                draftTotal === 100
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              Total: {draftTotal}%
            </div>

            {isAdmin && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={handleResetDefaultWeights}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-[#f4f7fe] hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Bobot Awal</span>
              </motion.button>
            )}
          </div>
        </div>

        {isAdmin && draftTotal !== 100 && (
          <div className="mt-4 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              Total bobot saat ini {draftTotal}%. Sesuaikan hingga tepat 100% (selisih{' '}
              {100 - draftTotal > 0 ? `+${100 - draftTotal}%` : `${100 - draftTotal}%`}) sebelum menyimpan.
            </span>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {MASTER_ASPECTS.map((aspect) => {
            const val = draftWeights[aspect.id] ?? aspect.defaultWeight;
            return (
              <div
                key={aspect.id}
                className="p-4 rounded-2xl bg-[#f8faff] border border-slate-200/80 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0d1636]">
                      {aspect.order}. {aspect.name}
                    </span>
                    <span className="text-xs text-slate-500">
                      {aspect.indicators.length} indikator
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                    {aspect.description}
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  {isAdmin ? (
                    <>
                      <input
                        type="range"
                        min={0}
                        max={40}
                        value={val}
                        onChange={(e) =>
                          handleWeightChange(aspect.id, e.target.value)
                        }
                        aria-label={`Bobot ${aspect.name}`}
                        className="flex-1 accent-[#1d63f5] cursor-pointer"
                      />
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) =>
                            handleWeightChange(aspect.id, e.target.value)
                          }
                          aria-label={`Angka bobot ${aspect.name}`}
                          className="w-16 px-2 py-1 text-sm font-mono font-bold text-right bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
                        />
                        <span className="text-xs font-mono text-slate-500">%</span>
                      </div>
                    </>
                  ) : (
                    <div className="w-full flex items-center justify-between text-xs">
                      <span className="text-slate-500">Bobot Aktif</span>
                      <span className="font-mono font-bold text-[#0d1636] tabular-nums">
                        {val}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {isAdmin && (
          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <p className="w-full text-[11px] text-slate-500">
              Perubahan bobot disimpan sebagai cadangan lokal dan otomatis disinkronkan ke database (Firebase Realtime Database). Status sinkronisasi terlihat di header.
            </p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Seluruh Data Demo</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={draftTotal === 100 ? { y: -1.5 } : undefined}
              whileTap={draftTotal === 100 ? { scale: 0.96 } : undefined}
              transition={SPRING_TACTILE}
              disabled={draftTotal !== 100}
              onClick={handleSaveWeights}
              className={`btn-sheen inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                draftTotal === 100
                  ? 'bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] text-white shadow-md'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>Simpan Bobot</span>
            </motion.button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          setSavedNotice('Seluruh data aplikasi dikembalikan ke pengaturan awal demo dan disinkronkan ke database.');
          setTimeout(() => setSavedNotice(''), 3000);
        }}
        title="Reset Seluruh Data Demo?"
        subtitle="Pengaturan periode, bobot, nilai, dan profil akan kembali awal"
        tone="rose"
        icon={<RotateCcw className="w-5 h-5" />}
        confirmLabel="Ya, Reset Semua Data"
        cancelLabel="Batal"
        description={
          <p>
            Apakah Anda yakin ingin mereset seluruh data demo di{' '}
            <span className="font-mono font-semibold text-slate-900">database aplikasi</span>? Perubahan bobot aspek dan nilai yang sudah diinput akan kembali ke kondisi awal; cadangan lokal juga diperbarui.
          </p>
        }
      />
    </div>
  );
};
