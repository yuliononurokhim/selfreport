import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Palette,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { StudentThemeId } from '../../types/slc';
import {
  STUDENT_BANNER_THEMES,
  compressStudentPhoto,
  getStudentTheme,
} from '../../utils/imageUpload';
import { SPRING_TACTILE } from '../MotionPrimitives';

export const TeacherProfileView: React.FC = () => {
  const { currentUser, cloudSyncStatus, updateTeacherProfile } = useAppState();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [theme, setTheme] = useState<StudentThemeId>('blue');
  const [photoError, setPhotoError] = useState('');
  const [notice, setNotice] = useState('');
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setDisplayName(
      currentUser.teacherProfile?.displayName ?? currentUser.name
    );
    setBio(currentUser.teacherProfile?.bio ?? '');
    setTheme(currentUser.teacherProfile?.theme ?? 'blue');
  }, [
    currentUser?.id,
    currentUser?.name,
    currentUser?.teacherProfile?.displayName,
    currentUser?.teacherProfile?.bio,
    currentUser?.teacherProfile?.theme,
  ]);

  if (!currentUser?.role.startsWith('guru_')) return null;

  const profile = currentUser.teacherProfile ?? {};
  const visibleName = profile.displayName?.trim() || currentUser.name;
  const activeTheme = getStudentTheme(theme);
  const initials = visibleName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(
      () => setNotice((current) => (current === message ? '' : current)),
      3200
    );
  };

  const handlePhotoChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setIsProcessingPhoto(true);
    try {
      const photoUrl = await compressStudentPhoto(file);
      const result = updateTeacherProfile({ photoUrl });
      if (!result.ok) throw new Error(result.error);
      showNotice('Foto profil berhasil diperbarui.');
    } catch (error) {
      setPhotoError(
        error instanceof Error
          ? error.message
          : 'Foto gagal diproses. Silakan coba gambar lain.'
      );
    } finally {
      setIsProcessingPhoto(false);
      event.target.value = '';
    }
  };

  const handleRemovePhoto = () => {
    const result = updateTeacherProfile({ photoUrl: '' });
    if (!result.ok) {
      setPhotoError(result.error ?? 'Foto profil gagal dihapus.');
      return;
    }
    setPhotoError('');
    showNotice('Foto profil dihapus.');
  };

  const handleSaveProfile = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = updateTeacherProfile({
      displayName: displayName.trim(),
      bio: bio.trim(),
      theme,
    });
    if (!result.ok) {
      setPhotoError(result.error ?? 'Profil gagal disimpan.');
      return;
    }
    setPhotoError('');
    showNotice('Profil dan tampilan pribadi berhasil disimpan.');
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <section className="surface-card overflow-hidden">
        <div
          className={`bg-gradient-to-r ${activeTheme.gradientClass} px-6 py-7 text-white`}
        >
          <div className="flex flex-wrap items-center gap-5">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-3xl border-2 border-white/60 bg-white/15 text-2xl font-extrabold shadow-lg">
              {profile.photoUrl ? (
                <img
                  src={profile.photoUrl}
                  alt={`Foto profil ${currentUser.name}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/75">
                Profil Pendidik
              </p>
              <h1 className="mt-1 truncate text-2xl font-display font-extrabold">
                {visibleName}
              </h1>
              <p className="mt-1 text-sm font-semibold text-white/85">
                {currentUser.roleLabel}
                {currentUser.assignedClass
                  ? ` · Kelas ${currentUser.assignedClass}`
                  : ''}
              </p>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/90">
                {profile.bio || 'Tambahkan perkenalan singkat untuk profil Anda.'}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-6 p-6">
          {photoError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{photoError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => void handlePhotoChange(event)}
            />
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              disabled={isProcessingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              <span>{isProcessingPhoto ? 'Memproses foto…' : 'Upload / Ganti Foto'}</span>
            </motion.button>
            {profile.photoUrl && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-50"
              >
                <Trash2 className="h-4 w-4" />
                Hapus Foto
              </button>
            )}
            <span className="text-[11px] text-slate-500">
              Foto diperkecil otomatis dan tersimpan bersama profil akun.
            </span>
          </div>

          <div>
            <label
              htmlFor="teacher-profile-display-name"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Nama tampilan
            </label>
            <input
              id="teacher-profile-display-name"
              type="text"
              value={displayName}
              maxLength={80}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder={currentUser.name}
              className="w-full rounded-xl border border-slate-200 bg-[#f8faff] px-3.5 py-2.5 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
            />
            <p className="mt-1 text-[10px] text-slate-400">
              Nama akun login tidak berubah; ini hanya nama personal yang tampil di profil.
            </p>
          </div>

          <div>
            <label
              htmlFor="teacher-profile-bio"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Perkenalan singkat
            </label>
            <textarea
              id="teacher-profile-bio"
              value={bio}
              maxLength={180}
              rows={3}
              onChange={(event) => setBio(event.target.value)}
              placeholder="Contoh: Senang mendampingi siswa belajar dengan percaya diri."
              className="w-full resize-y rounded-xl border border-slate-200 bg-[#f8faff] px-3.5 py-2.5 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
            />
            <p className="mt-1 text-right text-[10px] text-slate-400">
              {bio.length}/180
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-700">
              <Palette className="h-4 w-4 text-indigo-600" />
              Warna tampilan profil
            </div>
            <div className="flex flex-wrap gap-2">
              {STUDENT_BANNER_THEMES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={theme === option.id}
                  onClick={() => setTheme(option.id)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    theme === option.id
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 ring-2 ring-indigo-500/15'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-[11px] text-slate-500">
              {cloudSyncStatus === 'online'
                ? 'Perubahan profil tersinkron ke database.'
                : cloudSyncStatus === 'syncing'
                  ? 'Menyimpan perubahan profil…'
                  : 'Perubahan disimpan lokal; status database terlihat di header.'}
            </p>
            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] px-5 py-2.5 text-xs font-bold text-white shadow-sm"
            >
              <Save className="h-4 w-4" />
              Simpan Profil
            </motion.button>
          </div>
        </form>
      </section>
    </div>
  );
};
