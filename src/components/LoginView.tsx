import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Delete,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  UserCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../context/AppStateContext';
import { TOTAL_INDICATORS_COUNT } from '../data/seedData';
import { Student } from '../types/slc';
import { ModalDialog } from './ModalDialog';
import { SNAPPY_EASE, SPRING_TACTILE } from './MotionPrimitives';
import { StudentAvatar } from './StudentAvatar';
import { SchoolLogo } from './SchoolLogo';

/** Kredensial tersimpan di state akun sehingga sinkron dengan Manajemen Akun Admin. */
const REMEMBERED_EMAIL_KEY = 'slc-login-email';

type FormErrors = { email?: string; password?: string };

export const LoginView: React.FC = () => {
  const { state, activePeriod, loginAsAccount, loginAsStudent } = useAppState();
  const schoolName = state.schoolProfile.name.trim() || 'Sekolah Dasar';

  const [pinModalStudentId, setPinModalStudentId] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');
  const [nisInput, setNisInput] = useState<string>('');
  const [nisError, setNisError] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(false);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [infoNotice, setInfoNotice] = useState<string>('');

  const selectedStudent = useMemo<Student | null>(() => {
    if (!pinModalStudentId) return null;
    return (
      state.students.find(
        (student) => student.id === pinModalStudentId && !student.archivedAt
      ) ?? null
    );
  }, [state.students, pinModalStudentId]);

  useEffect(() => {
    try {
      const remembered = window.localStorage.getItem(REMEMBERED_EMAIL_KEY);
      if (remembered) {
        setEmail(remembered);
        setRememberMe(true);
      }
    } catch {
      /* localStorage tidak tersedia — abaikan */
    }
  }, []);

  const handleSelectStudent = (student: Student) => {
    setPinModalStudentId(student.id);
    setPinInput('');
    setPinError('');
  };

  const handleClosePinModal = () => {
    setPinModalStudentId(null);
    setPinInput('');
    setPinError('');
  };

  const submitPin = (candidatePin: string) => {
    if (!selectedStudent) return;
    if (candidatePin === selectedStudent.pin) {
      loginAsStudent(selectedStudent.id);
    } else {
      setPinError('PIN belum sesuai. Periksa kembali 4 angka rahasiamu ya.');
      setPinInput('');
    }
  };

  const handleNisSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = nisInput.trim();
    if (!normalized) {
      setNisError('Masukkan NIS yang tertera pada kartu kredensial.');
      return;
    }
    const student = state.students.find(
      (item) =>
        !item.archivedAt &&
        item.nis.trim().toLowerCase() === normalized.toLowerCase()
    );
    if (!student) {
      setNisError(`NIS ${normalized} belum terdaftar. Periksa kembali kartumu ya.`);
      return;
    }
    setNisError('');
    setPinError('');
    handleSelectStudent(student);
  };

  const handleAppendDigit = (digit: string) => {
    if (pinInput.length >= 4) return;
    const next = pinInput + digit;
    setPinInput(next);
    setPinError('');
    if (next.length === 4) submitPin(next);
  };

  const handleBackspace = () => {
    setPinInput((prev) => prev.slice(0, -1));
    setPinError('');
  };

  useEffect(() => {
    if (!pinModalStudentId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        handleAppendDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    const nextErrors: FormErrors = {};

    if (!normalizedEmail) {
      nextErrors.email = 'Email wajib diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      nextErrors.email = 'Format email tidak valid.';
    }
    if (!password) {
      nextErrors.password = 'Kata sandi wajib diisi.';
    } else if (password.length < 6) {
      nextErrors.password = 'Kata sandi minimal 6 karakter.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    setFormErrors({});
    setInfoNotice('');
    setIsSubmitting(true);

    window.setTimeout(() => {
      const account = state.accounts.find(
        (user) => user.email.trim().toLowerCase() === normalizedEmail
      );
      if (!account || password !== account.password) {
        setFormErrors({
        password: account
          ? 'Kata sandi salah. Periksa kembali atau hubungi administrator sekolah.'
          : 'Akun tidak ditemukan. Gunakan kredensial akun yang terdaftar.',
        });
        setIsSubmitting(false);
        return;
      }
      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, normalizedEmail);
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }
      } catch {
        /* abaikan penyimpanan yang gagal */
      }
      setIsSubmitting(false);
      loginAsAccount(account.id);
    }, 650);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex text-slate-900">
      {/* Kolom kiri — formulir login */}
      <section className="w-full lg:w-1/2 min-h-screen flex flex-col px-6 py-7 sm:px-10 sm:py-9 lg:px-12 xl:px-20">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#4f46e5] to-[#1e2a78] text-white flex items-center justify-center shadow-[0_8px_20px_-8px_rgba(79,70,229,0.8)]">
              <SchoolLogo
                logoUrl={state.schoolProfile.logoUrl}
                imageClassName="h-full w-full rounded-2xl bg-white p-1 object-contain"
                fallbackClassName="h-6 w-6"
              />
            </div>
            <div>
              <div className="max-w-56 truncate text-sm font-display font-extrabold tracking-tight text-[#0d1636] leading-tight">
                {schoolName}
              </div>
              <div className="text-[11px] font-semibold text-slate-500">
                Rapor Triwulan &amp; SLC
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center py-10">
          <div className="w-full max-w-[430px]">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: SNAPPY_EASE }}
            >
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0d1636]">
                Selamat Datang Kembali
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Masuk untuk memantau perkembangan siswa, mengisi penilaian, dan menggelar
                Student-Led Conference.
              </p>

              {infoNotice && (
                <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-semibold text-indigo-800">
                  <Info className="mt-0.5 w-4 h-4 shrink-0" />
                  <span className="flex-1">{infoNotice}</span>
                  <button
                    type="button"
                    onClick={() => setInfoNotice('')}
                    aria-label="Tutup informasi"
                    className="text-indigo-500 hover:text-indigo-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-bold text-slate-700">
                    Email / Username
                  </label>
                  <div className="relative mt-2">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 w-4.5 h-4.5 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-email"
                      type="text"
                      inputMode="email"
                      autoComplete="username"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        if (formErrors.email) setFormErrors((prev) => ({ ...prev, email: undefined }));
                      }}
                      placeholder="nama@sekolah.sch.id"
                      aria-invalid={Boolean(formErrors.email)}
                      aria-describedby={formErrors.email ? 'login-email-error' : undefined}
                      className={`w-full rounded-xl border bg-white py-3.5 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-4 ${
                        formErrors.email
                          ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/10'
                          : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/10'
                      }`}
                    />
                  </div>
                  {formErrors.email && (
                    <p id="login-email-error" className="mt-1.5 text-xs font-semibold text-rose-600">
                      {formErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-bold text-slate-700">
                    Kata Sandi
                  </label>
                  <div className="relative mt-2">
                    <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 w-4.5 h-4.5 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (formErrors.password)
                          setFormErrors((prev) => ({ ...prev, password: undefined }));
                      }}
                      placeholder="Masukkan kata sandi"
                      aria-invalid={Boolean(formErrors.password)}
                      aria-describedby={formErrors.password ? 'login-password-error' : undefined}
                      className={`w-full rounded-xl border bg-white py-3.5 pl-11 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-4 ${
                        formErrors.password
                          ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/10'
                          : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/10'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                  {formErrors.password && (
                    <p id="login-password-error" className="mt-1.5 text-xs font-semibold text-rose-600">
                      {formErrors.password}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(event) => setRememberMe(event.target.checked)}
                      className="h-4 w-4 rounded-md border-slate-300 text-indigo-600 accent-indigo-600 focus:ring-2 focus:ring-indigo-500/30"
                    />
                    Ingat saya
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setInfoNotice('Hubungi administrator sekolah untuk bantuan mengatur ulang kata sandi.')
                    }
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                  >
                    Lupa kata sandi?
                  </button>
                </div>

                <motion.button
                  type="submit"
                  disabled={isSubmitting}
                  whileHover={isSubmitting ? undefined : { y: -1 }}
                  whileTap={isSubmitting ? undefined : { scale: 0.99 }}
                  transition={SPRING_TACTILE}
                  className="btn-sheen flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_-12px_rgba(79,70,229,0.95)] transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memproses...</span>
                    </>
                  ) : (
                    <>
                      <span>Masuk</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </motion.button>
              </form>

              <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#16b864] to-[#0a7b40] text-white">
                    <UserCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-emerald-950">
                      Login Siswa — NIS + PIN
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-800/80">
                      Khusus anak. Masukkan NIS dari kartu kredensial, lalu 4 digit PIN rahasiamu.
                    </p>
                  </div>
                </div>
                <form onSubmit={handleNisSubmit} className="mt-3 flex gap-2" noValidate>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={nisInput}
                    onChange={(event) => {
                      setNisInput(event.target.value);
                      if (nisError) setNisError('');
                    }}
                    placeholder="Contoh: 20230401"
                    aria-label="NIS siswa"
                    aria-invalid={Boolean(nisError)}
                    className={`min-w-0 flex-1 rounded-xl border bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:ring-4 ${
                      nisError
                        ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/10'
                        : 'border-emerald-200 focus:border-emerald-500 focus:ring-emerald-500/10'
                    }`}
                  />
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.96 }}
                    className="shrink-0 rounded-xl bg-gradient-to-r from-[#16b864] to-[#0a7b40] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:from-[#12a458] hover:to-[#086736] cursor-pointer"
                  >
                    Masuk
                  </motion.button>
                </form>
                {nisError && (
                  <p className="mt-2 text-[11px] font-semibold text-rose-600">
                    {nisError}
                  </p>
                )}
              </div>

              <p className="mt-6 text-center text-xs font-semibold text-slate-500">
                Belum punya akun? Hubungi administrator sekolah.
              </p>
            </motion.div>
          </div>
        </div>

        <div className="space-y-0.5 text-center text-[10px] text-slate-400 sm:text-left">
          <p>
            © 2026/2027 @yuliononurokhim · Rapor Perkembangan Triwulan &amp; SLC
            SD · {activePeriod.label}
          </p>
          <p>Developer: @yuliononurokhim</p>
        </div>
      </section>

      {/* Kolom kanan — panel branding (tersembunyi di mobile) */}
      <aside className="relative hidden w-1/2 overflow-hidden bg-gradient-to-br from-[#0b122b] via-[#1e2a78] to-[#4f46e5] text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.35) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-sky-400/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-indigo-300/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute right-10 top-1/3 h-64 w-64 rounded-[3rem] border border-white/10 bg-white/5 backdrop-blur-sm rotate-12" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
            <SchoolLogo
              logoUrl={state.schoolProfile.logoUrl}
              imageClassName="h-full w-full rounded-xl bg-white p-1 object-contain"
              fallbackClassName="h-5 w-5"
            />
          </div>
          <span className="max-w-sm truncate text-sm font-display font-bold tracking-wide">
            {schoolName} · Era Digital
          </span>
        </div>

        <div className="relative z-10 max-w-lg">
          <span className="inline-flex rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11px] font-bold tracking-wide text-sky-100">
            SATU RUANG UNTUK SETIAP PERKEMBANGAN
          </span>
          <h2 className="mt-6 font-display text-4xl font-extrabold leading-tight tracking-tight xl:text-5xl">
            Rapor yang hidup, bukan sekadar angka.
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-indigo-100/90 xl:text-base">
            Pantau {TOTAL_INDICATORS_COUNT} indikator keberhasilan dalam 9 aspek utama, libatkan
            siswa dan orang tua, lalu sajikan perkembangan lewat Student-Led Conference yang
            bermakna.
          </p>

          <div className="mt-9 grid grid-cols-2 gap-3">
            {[
              { value: '9', label: 'Aspek Utama' },
              { value: String(TOTAL_INDICATORS_COUNT), label: 'Indikator Aktif' },
              { value: '4', label: 'Peran Penilai' },
              { value: '100%', label: 'Bobot Terukur' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm"
              >
                <div className="font-display text-2xl font-extrabold">{item.value}</div>
                <div className="mt-0.5 text-[11px] font-semibold text-indigo-100/80">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-[11px] font-semibold text-indigo-100/80">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_2px_rgba(52,211,153,0.6)]" />
          {activePeriod.label} · Tahun Ajaran {activePeriod.academicYear}
        </div>
      </aside>

      {/* Modal PIN siswa */}
      <ModalDialog
        open={Boolean(selectedStudent)}
        onClose={handleClosePinModal}
        title={selectedStudent ? `Halo, ${selectedStudent.nickname}!` : 'Masukkan PIN'}
        subtitle={
          selectedStudent
            ? `Kelas ${selectedStudent.className} · Masukkan 4 digit PIN rahasiamu`
            : undefined
        }
        icon={<KeyRound className="w-5 h-5" />}
        tone="emerald"
        size="sm"
      >
        {selectedStudent && (
          <div>
            <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-[#f4f7fe] p-3.5">
              <StudentAvatar
                src={selectedStudent.avatarUrl}
                name={selectedStudent.name}
                sizeClass="h-14 w-14 rounded-2xl"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-display font-bold text-[#0d1636]">
                  {selectedStudent.name}
                </div>
                <div className="text-xs text-slate-500">
                  Kelas {selectedStudent.className} · NIS {selectedStudent.nis}
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-center gap-3" aria-label="Digit PIN">
              {[0, 1, 2, 3].map((idx) => {
                const filled = idx < pinInput.length;
                return (
                  <motion.div
                    key={idx}
                    animate={filled ? { scale: [1, 1.12, 1] } : { scale: 1 }}
                    transition={{ duration: 0.16 }}
                    className={`flex h-14 w-12 items-center justify-center rounded-2xl border-2 text-xl font-mono font-bold transition-colors ${
                      filled
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-sm'
                        : 'border-slate-200 bg-white text-slate-300'
                    }`}
                  >
                    {filled ? '●' : '○'}
                  </motion.div>
                );
              })}
            </div>

            {pinError && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-700"
              >
                {pinError}
              </motion.p>
            )}

            <div className="mx-auto mt-5 grid max-w-[260px] grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <motion.button
                  key={digit}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.9 }}
                  transition={SPRING_TACTILE}
                  onClick={() => handleAppendDigit(digit)}
                  className="h-12 rounded-xl border border-slate-200 bg-white text-lg font-display font-bold text-slate-800 shadow-2xs transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 cursor-pointer"
                >
                  {digit}
                </motion.button>
              ))}
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  setPinInput('');
                  setPinError('');
                }}
                className="h-12 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Ulang
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.9 }}
                transition={SPRING_TACTILE}
                onClick={() => handleAppendDigit('0')}
                className="h-12 rounded-xl border border-slate-200 bg-white text-lg font-display font-bold text-slate-800 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 cursor-pointer"
              >
                0
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={handleBackspace}
                aria-label="Hapus digit"
                className="flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
              >
                <Delete className="w-5 h-5" />
              </motion.button>
            </div>

          </div>
        )}
      </ModalDialog>
    </div>
  );
};
