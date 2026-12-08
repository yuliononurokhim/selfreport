import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Delete,
  Eye,
  EyeOff,
  GraduationCap,
  HeartHandshake,
  Info,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../context/AppStateContext';
import {
  DEMO_USERS,
  INITIAL_STUDENTS,
  TOTAL_INDICATORS_COUNT,
} from '../data/seedData';
import { RoleId, Student } from '../types/slc';
import { ConfirmDialog, ModalDialog } from './ModalDialog';
import { SNAPPY_EASE, SPRING_TACTILE } from './MotionPrimitives';
import { StudentAvatar } from './StudentAvatar';
import { SchoolLogo } from './SchoolLogo';

const ROLE_ICON_MAP: Record<RoleId, React.ComponentType<{ className?: string }>> = {
  admin: ShieldCheck,
  guru_kelas: GraduationCap,
  guru_pai: BookOpen,
  guru_mengaji: Sparkles,
  guru_pjok: Trophy,
  guru_bk: HeartHandshake,
  orang_tua: Users,
  siswa: UserCheck,
};

const ROLE_BADGE_TONE: Record<RoleId, string> = {
  admin: 'from-[#4f46e5] to-[#312e81] text-white',
  guru_kelas: 'from-[#16b864] to-[#0a7b40] text-white',
  guru_pai: 'from-[#7232f7] to-[#4613b8] text-white',
  guru_mengaji: 'from-[#0ea5e9] to-[#0369a1] text-white',
  guru_pjok: 'from-[#ff8800] to-[#d9480f] text-white',
  guru_bk: 'from-[#ec4899] to-[#be185d] text-white',
  orang_tua: 'from-[#f59e0b] to-[#d97706] text-white',
  siswa: 'from-[#16b864] to-[#0a7b40] text-white',
};

/** Kredensial tersimpan di state akun sehingga sinkron dengan Manajemen Akun Admin. */
const REMEMBERED_EMAIL_KEY = 'slc-login-email';

const GoogleIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59A14.4 14.4 0 0 1 9.76 24c0-1.6.28-3.15.77-4.59l-7.98-6.19A23.94 23.94 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

const GitHubIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 .75a11.25 11.25 0 0 0-3.56 21.93c.56.1.77-.24.77-.54v-2.12c-3.14.68-3.8-1.34-3.8-1.34-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.68.08-.68 1.13.08 1.72 1.16 1.72 1.16 1 1.72 2.63 1.22 3.27.93.1-.72.39-1.22.71-1.5-2.49-.28-5.11-1.25-5.11-5.54 0-1.23.44-2.23 1.16-3.01-.12-.29-.5-1.43.11-2.98 0 0 .95-.3 3.1 1.16a10.7 10.7 0 0 1 5.64 0c2.15-1.46 3.1-1.16 3.1-1.16.61 1.55.23 2.69.11 2.98.72.78 1.16 1.78 1.16 3.01 0 4.3-2.63 5.25-5.13 5.53.4.35.76 1.03.76 2.08v3.08c0 .3.2.65.78.54A11.25 11.25 0 0 0 12 .75z" />
  </svg>
);

type FormErrors = { email?: string; password?: string };

export const LoginView: React.FC = () => {
  const {
    state,
    activePeriod,
    loginAsDemoRole,
    loginAsStudent,
    resetDemoData,
  } = useAppState();
  const schoolName = state.schoolProfile.name.trim() || 'Sekolah Dasar';

  const [studentStep, setStudentStep] = useState<'class' | 'avatar'>('class');
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [pinModalStudentId, setPinModalStudentId] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');
  const [nisInput, setNisInput] = useState<string>('');
  const [nisError, setNisError] = useState<string>('');
  const [resetDialogOpen, setResetDialogOpen] = useState<boolean>(false);
  const [resetNotice, setResetNotice] = useState<boolean>(false);

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(false);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [ssoPending, setSsoPending] = useState<'google' | 'github' | null>(null);
  const [infoNotice, setInfoNotice] = useState<string>('');
  const [demoOpen, setDemoOpen] = useState<boolean>(false);
  const [demoTab, setDemoTab] = useState<'staff' | 'student'>('staff');
  const [showCredentialList, setShowCredentialList] = useState<boolean>(false);

  const demoAccounts = useMemo(
    () =>
      DEMO_USERS.filter((demo) => {
        const account = state.accounts.find((item) => item.id === demo.id);
        return Boolean(
          account &&
            account.name === demo.name &&
            account.email === demo.email &&
            account.password === demo.password &&
            account.role === demo.role &&
            account.roleLabel === demo.roleLabel &&
            account.scopeSummary === demo.scopeSummary &&
            account.description === demo.description &&
            account.assignedClass === demo.assignedClass &&
            JSON.stringify(account.linkedStudentIds ?? []) ===
              JSON.stringify(demo.linkedStudentIds ?? []) &&
            JSON.stringify(account.linkedStudentNis ?? []) ===
              JSON.stringify(demo.linkedStudentNis ?? []) &&
            JSON.stringify(account.assignedAspectIds ?? []) ===
              JSON.stringify(demo.assignedAspectIds ?? [])
        );
      }),
    [state.accounts]
  );

  const demoStudents = useMemo(
    () =>
      INITIAL_STUDENTS.flatMap((demo) => {
        const student = state.students.find(
          (item) => item.id === demo.id && !item.archivedAt
        );
        if (
          !student ||
          student.nis !== demo.nis ||
          student.name !== demo.name ||
          student.nickname !== demo.nickname ||
          student.className !== demo.className ||
          student.gender !== demo.gender ||
          student.pin !== demo.pin
        ) {
          return [];
        }
        return [student];
      }),
    [state.students]
  );

  const demoClasses = useMemo(
    () =>
      Array.from(new Set(demoStudents.map((student) => student.className))).sort(
        (a, b) => a.localeCompare(b, 'id', { numeric: true })
      ),
    [demoStudents]
  );

  const studentsInSelectedClass = useMemo<Student[]>(
    () => demoStudents.filter((student) => student.className === selectedClass),
    [demoStudents, selectedClass]
  );

  const selectedStudent = useMemo<Student | null>(() => {
    if (!pinModalStudentId) return null;
    return (
      state.students.find(
        (student) => student.id === pinModalStudentId && !student.archivedAt
      ) ?? null
    );
  }, [state.students, pinModalStudentId]);

  const demoStaffAccounts = useMemo(
    () => demoAccounts.filter((account) => account.role !== 'siswa'),
    [demoAccounts]
  );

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

  const handleSelectClass = (cls: string) => {
    setSelectedClass(cls);
    setPinModalStudentId(null);
    setPinInput('');
    setPinError('');
    setStudentStep('avatar');
  };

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
            ? 'Kata sandi salah. Periksa kembali atau gunakan akses cepat di bawah.'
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
      loginAsDemoRole(account.id);
    }, 650);
  };

  const handleSsoLogin = (provider: 'google' | 'github') => {
    setInfoNotice('');
    setSsoPending(provider);
    window.setTimeout(() => {
      setSsoPending(null);
      const target =
        provider === 'google'
          ? demoStaffAccounts.find((account) => account.role === 'admin') ??
            demoStaffAccounts[0]
          : demoStaffAccounts.find((account) => account.role === 'guru_kelas') ??
            demoStaffAccounts.find((account) => account.role !== 'admin') ??
            demoStaffAccounts[0];
      if (!target) {
        setInfoNotice(
          'Belum ada akun terdaftar. Masuk sebagai Admin untuk menambahkan akun baru.'
        );
        return;
      }
      loginAsDemoRole(target.id);
    }, 700);
  };

  const openDemoAccess = (tab: 'staff' | 'student') => {
    setDemoTab(tab);
    setDemoOpen(true);
    setInfoNotice('');
  };

  const handleConfirmReset = () => {
    resetDemoData();
    setStudentStep('class');
    setSelectedClass('');
    setPinModalStudentId(null);
    setPinInput('');
    setPinError('');
    setResetNotice(true);
    window.setTimeout(() => setResetNotice(false), 3000);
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
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setResetDialogOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-slate-600 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset Data Demo</span>
          </motion.button>
        </div>

        <div className="flex-1 flex items-center justify-center py-10">
          <div className="w-full max-w-[430px]">
            <AnimatePresence>
              {resetNotice && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="mb-5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Data demo berhasil dikembalikan ke pengaturan awal.</span>
                </motion.div>
              )}
            </AnimatePresence>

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
                      setInfoNotice('Mode demo: kata sandi untuk seluruh akun demo adalah demo1234.')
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

              <div className="mt-6 flex items-center gap-3">
                <span className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] font-semibold text-slate-400">Atau masuk dengan</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={Boolean(ssoPending)}
                  onClick={() => handleSsoLogin('google')}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs font-bold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/10 disabled:opacity-60 cursor-pointer"
                >
                  {ssoPending === 'google' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <GoogleIcon className="w-4.5 h-4.5" />
                  )}
                  Google
                </button>
                <button
                  type="button"
                  disabled={Boolean(ssoPending)}
                  onClick={() => handleSsoLogin('github')}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs font-bold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/10 disabled:opacity-60 cursor-pointer"
                >
                  {ssoPending === 'github' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <GitHubIcon className="w-4.5 h-4.5" />
                  )}
                  GitHub
                </button>
              </div>
              <p className="mt-2 text-center text-[10px] text-slate-400">
                Mode demo — SSO menggunakan akun simulasi.
              </p>

              <p className="mt-6 text-center text-xs font-semibold text-slate-500">
                Belum punya akun?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setInfoNotice('Pendaftaran tidak tersedia di mode demo. Gunakan akses demo di bawah.');
                    openDemoAccess('staff');
                  }}
                  className="font-bold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                >
                  Daftar sekarang
                </button>
              </p>

              {/* Kredensial & akses demo — tetap mempertahankan alur multi-peran */}
              <div className="mt-7 rounded-2xl border border-slate-200 bg-white/80 p-4">
                <button
                  type="button"
                  onClick={() => setDemoOpen((prev) => !prev)}
                  aria-expanded={demoOpen}
                  className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <span>
                    <span className="block text-xs font-bold text-slate-800">Akses Demo</span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      Kredensial, quick login peran &amp; login siswa
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${demoOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setShowCredentialList((prev) => !prev)}
                  className="mt-3 w-full rounded-xl bg-indigo-50 px-3 py-2 text-left text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100/70 transition-colors cursor-pointer"
                >
                  {showCredentialList
                    ? 'Sembunyikan daftar kredensial akun'
                    : `Lihat kredensial akun demo (${demoStaffAccounts.length})`}
                </button>
                <AnimatePresence>
                  {showCredentialList && (
                    <motion.ul
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-2 max-h-44 space-y-1.5 overflow-y-auto pr-1 text-[11px] text-slate-600"
                    >
                      {demoStaffAccounts.map((user) => (
                        <li
                          key={user.id}
                          className="rounded-lg bg-white/80 border border-slate-200/70 px-2.5 py-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-800">
                              {user.roleLabel}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {user.name}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                            {user.email} · {user.password}
                          </div>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>

                <AnimatePresence initial={false}>
                  {demoOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-4 border-t border-slate-100 pt-4">
                        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
                          <button
                            type="button"
                            onClick={() => setDemoTab('staff')}
                            className={`flex-1 rounded-lg px-3 py-2 text-[11px] font-bold transition-colors cursor-pointer ${
                              demoTab === 'staff'
                                ? 'bg-white text-indigo-700 shadow-xs'
                                : 'text-slate-500 hover:text-slate-700'
                            }`}
                          >
                            Staf &amp; Orang Tua
                          </button>
                          <button
                            type="button"
                            onClick={() => setDemoTab('student')}
                            className={`flex-1 rounded-lg px-3 py-2 text-[11px] font-bold transition-colors cursor-pointer ${
                              demoTab === 'student'
                                ? 'bg-white text-indigo-700 shadow-xs'
                                : 'text-slate-500 hover:text-slate-700'
                            }`}
                          >
                            Siswa
                          </button>
                        </div>

                        {demoTab === 'staff' ? (
                          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {demoStaffAccounts.map((user) => {
                              const Icon = ROLE_ICON_MAP[user.role];
                              return (
                                <motion.button
                                  key={user.id}
                                  type="button"
                                  whileHover={{ y: -2 }}
                                  whileTap={{ scale: 0.98 }}
                                  onClick={() => loginAsDemoRole(user.id)}
                                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                >
                                  <span
                                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${ROLE_BADGE_TONE[user.role]}`}
                                  >
                                    <Icon className="w-4 h-4" />
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[11px] font-bold text-slate-900">
                                      {user.roleLabel}
                                    </span>
                                    <span className="block truncate text-[10px] text-slate-500">
                                      {user.name}
                                    </span>
                                  </span>
                                  <ArrowRight className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
                                </motion.button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="mt-4">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                              <span className={studentStep === 'class' ? 'font-bold text-indigo-600' : ''}>
                                1. Kelas {selectedClass ? `(${selectedClass})` : ''}
                              </span>
                              <span aria-hidden="true">/</span>
                              <span className={studentStep === 'avatar' ? 'font-bold text-indigo-600' : ''}>
                                2. Avatar &amp; PIN
                              </span>
                              {studentStep !== 'class' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStudentStep('class');
                                    setSelectedClass('');
                                    handleClosePinModal();
                                  }}
                                  className="inline-flex items-center gap-1 text-indigo-600 hover:underline cursor-pointer"
                                >
                                  <ArrowLeft className="w-3 h-3" /> Ganti
                                </button>
                              )}
                            </div>

                            <AnimatePresence mode="wait">
                              {studentStep === 'class' ? (
                                <motion.div
                                  key="step-class"
                                  initial={{ opacity: 0, x: 12 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: -12 }}
                                  transition={{ duration: 0.2, ease: SNAPPY_EASE }}
                                  className="mt-3 grid grid-cols-2 gap-2.5"
                                >
                                  {demoClasses.map((cls, i) => {
                                    const count = demoStudents.filter(
                                      (student) => student.className === cls
                                    ).length;
                                    return (
                                      <button
                                        key={cls}
                                        type="button"
                                        onClick={() => handleSelectClass(cls)}
                                        className={`rounded-xl bg-gradient-to-br p-3.5 text-left text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                          i % 2 === 0
                                            ? 'from-[#4f46e5] to-[#312e81]'
                                            : 'from-[#7232f7] to-[#4613b8]'
                                        }`}
                                      >
                                        <span className="block text-base font-display font-extrabold">
                                          Kelas {cls}
                                        </span>
                                        <span className="mt-0.5 block text-[10px] text-white/80">
                                          {count} siswa terdaftar
                                        </span>
                                      </button>
                                    );
                                  })}
                                  {demoClasses.length === 0 && (
                                    <p className="col-span-2 rounded-xl bg-slate-50 p-3 text-center text-[11px] text-slate-500">
                                      Belum ada akun siswa demo yang tersedia.
                                    </p>
                                  )}
                                </motion.div>
                              ) : (
                                <motion.div
                                  key="step-avatar"
                                  initial={{ opacity: 0, x: 12 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: -12 }}
                                  transition={{ duration: 0.2, ease: SNAPPY_EASE }}
                                  className="mt-3 grid grid-cols-2 gap-2.5"
                                >
                                  {studentsInSelectedClass.map((student) => (
                                    <button
                                      key={student.id}
                                      type="button"
                                      onClick={() => handleSelectStudent(student)}
                                      className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-[#f8faff] p-3 hover:border-indigo-400 hover:bg-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                    >
                                      <StudentAvatar
                                        src={student.avatarUrl}
                                        name={student.name}
                                        sizeClass="h-12 w-12"
                                      />
                                      <span className="text-[11px] font-bold text-slate-900">
                                        {student.nickname}
                                      </span>
                                    </button>
                                  ))}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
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

            <div className="mt-4 text-center text-xs text-slate-500">
              Petunjuk Demo — PIN {selectedStudent.nickname}:{' '}
              <span className="font-mono font-bold text-slate-800">{selectedStudent.pin}</span>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Konfirmasi reset data demo */}
      <ConfirmDialog
        open={resetDialogOpen}
        onClose={() => setResetDialogOpen(false)}
        onConfirm={handleConfirmReset}
        title="Reset Data Demo ke Awal?"
        subtitle="Tindakan ini akan mengembalikan seluruh data uji coba"
        tone="rose"
        icon={<RotateCcw className="w-5 h-5" />}
        confirmLabel="Ya, Reset Sekarang"
        cancelLabel="Batal"
        description={
          <p>
            Seluruh perubahan nilai, catatan, bobot dinamis, serta foto/profil siswa yang tersimpan
            di <span className="font-mono font-semibold text-slate-900">localStorage</span> akan
            dikembalikan ke data awal demo. Lanjutkan?
          </p>
        }
      />
    </div>
  );
};
