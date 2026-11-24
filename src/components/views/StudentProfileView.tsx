import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Heart,
  ImagePlus,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { INITIAL_STUDENTS } from '../../data/seedData';
import { NavSectionId, StudentThemeId } from '../../types/slc';
import {
  SCHOOL_AVATAR_PRESETS,
  STUDENT_BANNER_THEMES,
  compressStudentPhoto,
  getStudentTheme,
} from '../../utils/imageUpload';
import { ConfirmDialog } from '../ModalDialog';
import { SNAPPY_EASE, SPRING_TACTILE } from '../MotionPrimitives';
import { StudentAvatar } from '../StudentAvatar';

interface StudentProfileViewProps {
  onNavigate: (section: NavSectionId) => void;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  onNavigate,
}) => {
  const { currentStudentUser, activePeriod, updateStudentProfile } = useAppState();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [nickname, setNickname] = useState<string>(currentStudentUser?.nickname ?? '');
  const [hobby, setHobby] = useState<string>(currentStudentUser?.hobby ?? '');
  const [quote, setQuote] = useState<string>(currentStudentUser?.quote ?? '');
  const [selectedTheme, setSelectedTheme] = useState<StudentThemeId>(
    currentStudentUser?.bannerTheme ?? 'blue'
  );

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState<boolean>(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmResetPhotoOpen, setConfirmResetPhotoOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!currentStudentUser) return;
    setNickname(currentStudentUser.nickname);
    setHobby(currentStudentUser.hobby);
    setQuote(currentStudentUser.quote);
    setSelectedTheme(currentStudentUser.bannerTheme ?? 'blue');
  }, [
    currentStudentUser?.id,
    currentStudentUser?.nickname,
    currentStudentUser?.hobby,
    currentStudentUser?.quote,
    currentStudentUser?.bannerTheme,
  ]);

  if (!currentStudentUser) return null;

  const activeTheme = getStudentTheme(selectedTheme);
  const seedDefaultAvatar =
    INITIAL_STUDENTS.find((s) => s.id === currentStudentUser.id)?.avatarUrl ??
    SCHOOL_AVATAR_PRESETS[0].url;
  const isCustomUploadedPhoto = currentStudentUser.avatarUrl.startsWith('data:image/');

  const showTemporaryStatus = (message: string) => {
    setStatusMessage(message);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const handleProcessFile = async (file: File | undefined | null) => {
    if (!file) return;
    setPhotoError(null);
    setIsProcessingPhoto(true);
    try {
      const compressedDataUrl = await compressStudentPhoto(file);
      updateStudentProfile(currentStudentUser.id, {
        avatarUrl: compressedDataUrl,
      });
      showTemporaryStatus('Foto barumu berhasil dipasang dan tersimpan otomatis!');
    } catch (err) {
      setPhotoError(
        err instanceof Error
          ? err.message
          : 'Gagal memproses foto. Coba pilih gambar lain.'
      );
    } finally {
      setIsProcessingPhoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleProcessFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleProcessFile(file);
  };

  const handleSelectPresetAvatar = (url: string) => {
    setPhotoError(null);
    updateStudentProfile(currentStudentUser.id, { avatarUrl: url });
    showTemporaryStatus('Avatar pilihanmu sudah diperbarui!');
  };

  const handleResetPhoto = () => {
    setPhotoError(null);
    updateStudentProfile(currentStudentUser.id, { avatarUrl: seedDefaultAvatar });
    showTemporaryStatus('Foto dikembalikan ke foto awal sekolah.');
  };

  const handleRequestResetPhoto = () => {
    if (isCustomUploadedPhoto) {
      setConfirmResetPhotoOpen(true);
    } else {
      handleResetPhoto();
    }
  };

  const handleSelectTheme = (themeId: StudentThemeId) => {
    setSelectedTheme(themeId);
    updateStudentProfile(currentStudentUser.id, { bannerTheme: themeId });
    showTemporaryStatus('Warna tema halamanmu langsung diperbarui!');
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNick = nickname.trim() || currentStudentUser.name.split(' ')[0];
    const cleanHobby = hobby.trim() || 'Belajar & bereksplorasi';
    const cleanQuote = quote.trim() || 'Aku siap bertumbuh hebat hari ini!';

    updateStudentProfile(currentStudentUser.id, {
      nickname: cleanNick,
      hobby: cleanHobby,
      quote: cleanQuote,
      bannerTheme: selectedTheme,
    });
    showTemporaryStatus('Profil, hobi, dan motto belajarmu berhasil disimpan!');
  };

  return (
    <div className="space-y-6">
      {/* Live Personalized Preview Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: SNAPPY_EASE }}
        className="surface-card overflow-hidden"
      >
        <div
          className={`px-6 py-5 bg-gradient-to-r ${activeTheme.gradientClass} text-white flex flex-wrap items-center justify-between gap-4`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-display font-extrabold tracking-tight">
                Studio Foto &amp; Personalisasi Halamanku
              </h2>
              <p className="text-xs text-white/85">
                Pasang fotomu sendiri, pilih warna tema favorit, dan tulis motto belajar untuk tampil di Rapor &amp; Slide Presentasi SLC!
              </p>
            </div>
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -1.5 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={() => onNavigate('student_home')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#0d1636] bg-white hover:bg-slate-100 rounded-xl shadow-sm cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Lihat Beranda Ceria</span>
          </motion.button>
        </div>

        {/* Live Student Banner Preview */}
        <div className="p-6">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
            Pratinjau Tampilan Halamanku
          </div>

          <div
            className={`p-5 rounded-2xl border ${activeTheme.softBgClass} ${activeTheme.borderClass} flex flex-col sm:flex-row sm:items-center justify-between gap-5`}
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                <StudentAvatar
                  src={currentStudentUser.avatarUrl}
                  name={currentStudentUser.name}
                  sizeClass="w-24 h-24 rounded-2xl shadow-md"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Ganti Foto"
                  aria-label="Ganti Foto"
                  className={`absolute -bottom-2 -right-2 w-8 h-8 rounded-xl bg-gradient-to-br ${activeTheme.gradientClass} text-white flex items-center justify-center shadow-md border-2 border-white cursor-pointer hover:scale-105 transition-transform`}
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>

              <div className="min-w-0">
                <div className={`text-xs font-bold ${activeTheme.badgeTextClass}`}>
                  Kelas {currentStudentUser.className} · {activePeriod.label}
                </div>
                <h3 className="text-xl sm:text-2xl font-display font-extrabold text-[#0d1636] truncate mt-0.5">
                  Halo, {nickname.trim() || currentStudentUser.nickname}!
                </h3>
                <p className="text-xs text-slate-600 mt-1 truncate">
                  Hobi: <span className="font-bold text-slate-800">{hobby.trim() || currentStudentUser.hobby}</span>
                </p>
                <div className="mt-2 inline-flex items-start gap-1.5 text-xs text-slate-700 italic">
                  <Heart className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                  <span>&ldquo;{quote.trim() || currentStudentUser.quote}&rdquo;</span>
                </div>
              </div>
            </div>

            <div
              className={`px-4 py-3 rounded-2xl bg-gradient-to-br ${activeTheme.gradientClass} text-white text-center shrink-0 ${activeTheme.shadowClass}`}
            >
              <div className="text-[11px] font-semibold text-white/85">
                Tema Aktif
              </div>
              <div className="text-sm font-display font-bold mt-0.5">
                {activeTheme.label}
              </div>
            </div>
          </div>

          <AnimatePresence>
            {statusMessage && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{statusMessage}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Photo Upload & Avatar Presets */}
        <section className="lg:col-span-6 surface-card p-6 space-y-5">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl bg-gradient-to-br ${activeTheme.gradientClass} text-white flex items-center justify-center shrink-0`}
              >
                <ImagePlus className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-display font-bold text-[#0d1636]">
                  1. Pasang Foto Profilku
                </h3>
                <p className="text-xs text-slate-500">
                  Foto akan muncul di Beranda, Slide Presentasi SLC, &amp; Rapor Cetak
                </p>
              </div>
            </div>

            {isCustomUploadedPhoto && (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                Foto Pribadi
              </span>
            )}
          </div>

          {/* Drag & Drop / File Upload Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            aria-label="Unggah foto dari komputer atau HP"
            className={`p-6 rounded-2xl border-2 border-dashed text-center transition-all cursor-pointer ${
              isDragging
                ? 'border-[#1d63f5] bg-sky-50 scale-[1.01]'
                : 'border-slate-300 bg-[#f8faff] hover:border-[#1d63f5] hover:bg-[#f2f6ff]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white flex items-center justify-center shadow-sm">
              <Upload className="w-5 h-5" />
            </div>

            <div className="mt-3 text-sm font-display font-bold text-[#0d1636]">
              {isProcessingPhoto
                ? 'Sedang memproses fotomu...'
                : 'Klik atau Tarik Foto ke Sini'}
            </div>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              Mendukung foto dari galeri HP atau laptop (JPG, PNG, WebP). Foto otomatis disesuaikan berbentuk persegi agar rapi.
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <span className="btn-sheen inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl shadow-xs">
                <Camera className="w-4 h-4" />
                <span>Pilih Foto dari Perangkat</span>
              </span>

              {currentStudentUser.avatarUrl !== seedDefaultAvatar && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRequestResetPhoto();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Foto Awal</span>
                </button>
              )}
            </div>
          </div>

          {photoError && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{photoError}</span>
            </div>
          )}

          {/* Quick School Avatar Presets */}
          <div className="space-y-3 pt-1">
            <div className="text-xs font-bold text-slate-700">
              Atau Pilih dari Galeri Avatar Sekolah:
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {SCHOOL_AVATAR_PRESETS.map((preset) => {
                const isSelected = currentStudentUser.avatarUrl === preset.url;
                return (
                  <motion.button
                    key={preset.url}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.94 }}
                    transition={SPRING_TACTILE}
                    onClick={() => handleSelectPresetAvatar(preset.url)}
                    className={`relative p-1.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col items-center gap-1 ${
                      isSelected
                        ? 'border-[#1d63f5] bg-sky-50 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <StudentAvatar
                      src={preset.url}
                      name={preset.label}
                      sizeClass="w-12 h-12 rounded-xl"
                    />
                    {isSelected && (
                      <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#1d63f5] text-white flex items-center justify-center shadow-xs">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Page Theme & Profile Details */}
        <section className="lg:col-span-6 surface-card p-6 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div
              className={`w-9 h-9 rounded-xl bg-gradient-to-br ${activeTheme.gradientClass} text-white flex items-center justify-center shrink-0`}
            >
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-display font-bold text-[#0d1636]">
                2. Warna Tema &amp; Biodata Ceria
              </h3>
              <p className="text-xs text-slate-500">
                Ubah warna halamanmu, nama panggilan, hobi, dan motto belajar
              </p>
            </div>
          </div>

          {/* Color Theme Swatches */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-slate-700">
              Pilih Warna Tema Favoritku:
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {STUDENT_BANNER_THEMES.map((theme) => {
                const isSelected = selectedTheme === theme.id;
                return (
                  <motion.button
                    key={theme.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.95 }}
                    transition={SPRING_TACTILE}
                    onClick={() => handleSelectTheme(theme.id)}
                    className={`p-2.5 rounded-2xl border-2 text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#0d1636] bg-[#f4f7fe] shadow-sm'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 mx-auto rounded-xl ${theme.swatchClass} flex items-center justify-center text-white shadow-xs`}
                    >
                      {isSelected && <Check className="w-4 h-4" />}
                    </div>
                    <div className="mt-1.5 text-[11px] font-bold text-slate-800 leading-tight">
                      {theme.label}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Nickname, Hobby & Quote Form */}
          <form onSubmit={handleSaveDetails} className="space-y-4 pt-2 border-t border-slate-100">
            <div>
              <label
                htmlFor="student-nickname-input"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Nama Panggilan di Beranda
              </label>
              <input
                id="student-nickname-input"
                type="text"
                maxLength={28}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Contoh: Rafiq"
                className="w-full px-3.5 py-2.5 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="student-hobby-input"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Hobi / Hal yang Paling Kusukai
              </label>
              <input
                id="student-hobby-input"
                type="text"
                maxLength={80}
                value={hobby}
                onChange={(e) => setHobby(e.target.value)}
                placeholder="Contoh: Merakit robot, menggambar, dan bermain futsal"
                className="w-full px-3.5 py-2.5 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="student-quote-input"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Motto Belajarku
              </label>
              <textarea
                id="student-quote-input"
                rows={3}
                maxLength={160}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Tulis kalimat semangatmu sendiri..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <motion.button
                type="submit"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                className={`btn-sheen inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r ${activeTheme.gradientClass} rounded-xl shadow-sm cursor-pointer`}
              >
                <Save className="w-4 h-4" />
                <span>Simpan Personalisasi</span>
              </motion.button>
            </div>
          </form>
        </section>
      </div>

      <ConfirmDialog
        open={confirmResetPhotoOpen}
        onClose={() => setConfirmResetPhotoOpen(false)}
        onConfirm={handleResetPhoto}
        title="Kembalikan ke Foto Awal Sekolah?"
        subtitle="Foto pribadi yang baru diunggah akan diganti"
        tone="amber"
        icon={<RotateCcw className="w-5 h-5" />}
        confirmLabel="Ya, Gunakan Foto Awal"
        cancelLabel="Tetap Pakai Fotoku"
        description={
          <p>
            Apakah kamu yakin ingin mengganti foto pribadimu kembali ke foto avatar awal sekolah?
          </p>
        }
      />
    </div>
  );
};
