import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Delete,
  GraduationCap,
  HeartHandshake,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../context/AppStateContext';
import { DEMO_USERS, TOTAL_INDICATORS_COUNT } from '../data/seedData';
import { RoleId, Student } from '../types/slc';
import { ConfirmDialog, ModalDialog } from './ModalDialog';
import { SNAPPY_EASE, SPRING_TACTILE } from './MotionPrimitives';
import { StudentAvatar } from './StudentAvatar';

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
  admin: 'from-[#1d63f5] to-[#0d3bb5] text-white',
  guru_kelas: 'from-[#16b864] to-[#0a7b40] text-white',
  guru_pai: 'from-[#7232f7] to-[#4613b8] text-white',
  guru_mengaji: 'from-[#0ea5e9] to-[#0369a1] text-white',
  guru_pjok: 'from-[#ff8800] to-[#d9480f] text-white',
  guru_bk: 'from-[#ec4899] to-[#be185d] text-white',
  orang_tua: 'from-[#f59e0b] to-[#d97706] text-white',
  siswa: 'from-[#16b864] to-[#0a7b40] text-white',
};

export const LoginView: React.FC = () => {
  const {
    state,
    activePeriod,
    availableClasses,
    loginAsDemoRole,
    loginAsStudent,
    resetDemoData,
  } = useAppState();

  const [studentStep, setStudentStep] = useState<'class' | 'avatar'>('class');
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [pinModalStudentId, setPinModalStudentId] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');
  const [resetDialogOpen, setResetDialogOpen] = useState<boolean>(false);
  const [resetNotice, setResetNotice] = useState<boolean>(false);

  const studentsInSelectedClass = useMemo<Student[]>(() => {
    return state.students.filter((s) => s.className === selectedClass);
  }, [state.students, selectedClass]);

  const selectedStudent = useMemo<Student | null>(() => {
    if (!pinModalStudentId) return null;
    return state.students.find((s) => s.id === pinModalStudentId) ?? null;
  }, [state.students, pinModalStudentId]);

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

  const handleAppendDigit = (digit: string) => {
    if (pinInput.length >= 4) return;
    const next = pinInput + digit;
    setPinInput(next);
    setPinError('');
    if (next.length === 4) {
      submitPin(next);
    }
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

  const handleConfirmReset = () => {
    resetDemoData();
    setStudentStep('class');
    setSelectedClass('');
    setPinModalStudentId(null);
    setPinInput('');
    setPinError('');
    setResetNotice(true);
    setTimeout(() => setResetNotice(false), 3000);
  };

  return (
    <div className="min-h-screen bg-[#f2f5fc] flex flex-col">
      {/* Deep Midnight Navy-Indigo Header matching Dashboard Shell */}
      <header className="bg-gradient-to-r from-[#0b122b] via-[#131e4a] to-[#242168] text-white px-6 py-4 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#2563eb] to-[#4f46e5] text-white flex items-center justify-center shrink-0 shadow-[0_6px_16px_-4px_rgba(37,99,235,0.65)]">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-display font-extrabold text-white leading-tight tracking-tight">
                Rapor Perkembangan Triwulan &amp; SLC SD
              </h1>
              <p className="text-xs text-sky-200/90">
                9 Aspek Utama · {TOTAL_INDICATORS_COUNT} Indikator Keberhasilan · {activePeriod.label} ({activePeriod.academicYear})
              </p>
            </div>
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={() => setResetDialogOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Data Demo</span>
          </motion.button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        <AnimatePresence>
          {resetNotice && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mb-6 flex items-center gap-2.5 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Data demo berhasil dikembalikan ke pengaturan awal di localStorage.</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hero Intro Strip */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: SNAPPY_EASE }}
          className="mb-7 flex flex-col md:flex-row md:items-end justify-between gap-4"
        >
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-[#0d1636] tracking-tight text-balance">
              Portal Masuk Multi-Peran Sekolah Dasar
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600 leading-relaxed">
              Pilih peran pendidik, admin, atau orang tua melalui Quick Login Demo, atau masuk sebagai siswa menggunakan langkah kelas, avatar, dan PIN 4 digit.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold text-slate-600 shrink-0">
            <span className="px-3.5 py-2 rounded-xl bg-white border border-slate-200/80 shadow-xs">
              7 Peran Staf &amp; Orang Tua
            </span>
            <span className="px-3.5 py-2 rounded-xl bg-white border border-slate-200/80 shadow-xs">
              {state.students.length} Akun Siswa Aktif
            </span>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Quick Login Demo for 7 Staff/Admin/Parent Roles */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.04, ease: SNAPPY_EASE }}
            className="lg:col-span-7 surface-card p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-display font-bold text-[#0d1636]">
                  Quick Login Demo (Admin, Guru &amp; Orang Tua)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Klik salah satu kartu peran untuk masuk langsung dan menguji hak akses sidebar
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[#1d63f5] tabular-nums">
                7 Peran Tersedia
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {DEMO_USERS.map((user, idx) => {
                const Icon = ROLE_ICON_MAP[user.role];
                const isParent = user.role === 'orang_tua';

                return (
                  <motion.button
                    key={user.id}
                    type="button"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: idx * 0.03, ease: SNAPPY_EASE }}
                    whileHover={{ y: -3, boxShadow: '0 12px 24px -10px rgba(29, 99, 245, 0.22)' }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => loginAsDemoRole(user.id)}
                    className={`btn-sheen group text-left p-4 rounded-2xl border border-slate-200/90 bg-white hover:border-[#2563eb]/45 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      isParent ? 'sm:col-span-2 bg-gradient-to-r from-amber-50/50 via-white to-white' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-xl bg-gradient-to-br ${ROLE_BADGE_TONE[user.role]} flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-display font-bold text-slate-900 truncate">
                            {user.roleLabel}
                          </div>
                          <div className="text-xs font-semibold text-slate-600 truncate">
                            {user.name}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#1d63f5] whitespace-nowrap shrink-0 group-hover:translate-x-0.5 transition-transform">
                        Masuk →
                      </span>
                    </div>

                    <p className="mt-3 text-xs text-slate-600 leading-relaxed">
                      {user.description}
                    </p>
                    <div className="mt-2 text-xs text-slate-500 font-semibold">
                      Scope: {user.scopeSummary}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </motion.section>

          {/* Child-friendly Student Login with Step Transitions */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.08, ease: SNAPPY_EASE }}
            className="lg:col-span-5 surface-card p-6 overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#16b864] to-[#0a7b40] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-display font-bold text-[#0d1636]">
                    Login Siswa (Ramah Anak)
                  </h3>
                  <p className="text-xs text-slate-500">
                    1. Pilih Kelas · 2. Pilih Avatar · 3. Masukkan PIN
                  </p>
                </div>
              </div>

              {studentStep !== 'class' && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    setStudentStep('class');
                    setSelectedClass('');
                    handleClosePinModal();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-[#f4f7fe] hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Ganti Kelas</span>
                </motion.button>
              )}
            </div>

            {/* Step Indicator */}
            <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-slate-500">
              <span className={studentStep === 'class' ? 'text-[#1d63f5] font-bold' : 'text-emerald-700'}>
                1. Kelas {selectedClass ? `(${selectedClass})` : ''}
              </span>
              <span aria-hidden="true">/</span>
              <span
                className={
                  studentStep === 'avatar'
                    ? 'text-[#1d63f5] font-bold'
                    : ''
                }
              >
                2. Pilih Avatar &amp; Masukkan PIN
              </span>
            </div>

            <AnimatePresence mode="wait">
              {/* Step 1: Pilih Kelas */}
              {studentStep === 'class' && (
                <motion.div
                  key="step-class"
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -18 }}
                  transition={{ duration: 0.2, ease: SNAPPY_EASE }}
                  className="mt-5 space-y-3"
                >
                  <p className="text-sm font-semibold text-slate-700">
                    Halo! Kamu belajar di kelas mana?
                  </p>
                  <div className="grid grid-cols-2 gap-3.5">
                    {availableClasses.map((cls, i) => {
                      const count = state.students.filter((s) => s.className === cls).length;
                      const gradient =
                        i % 2 === 0
                          ? 'from-[#1d63f5] to-[#0d3bb5]'
                          : 'from-[#7232f7] to-[#4613b8]';
                      return (
                        <motion.button
                          key={cls}
                          type="button"
                          whileHover={{ y: -3, scale: 1.01 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING_TACTILE}
                          onClick={() => handleSelectClass(cls)}
                          className={`btn-sheen p-5 rounded-2xl bg-gradient-to-br ${gradient} text-white text-left cursor-pointer shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500`}
                        >
                          <div className="text-2xl font-display font-extrabold">
                            Kelas {cls}
                          </div>
                          <div className="mt-1 text-xs text-white/85 tabular-nums font-medium">
                            {count} siswa terdaftar
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* Step 2: Pilih Nama/Avatar */}
              {studentStep === 'avatar' && (
                <motion.div
                  key="step-avatar"
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -18 }}
                  transition={{ duration: 0.2, ease: SNAPPY_EASE }}
                  className="mt-5 space-y-3"
                >
                  <p className="text-sm font-semibold text-slate-700">
                    Pilih foto &amp; namamu di Kelas {selectedClass}:
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {studentsInSelectedClass.map((student) => (
                      <motion.button
                        key={student.id}
                        type="button"
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_TACTILE}
                        onClick={() => handleSelectStudent(student)}
                        className="p-3.5 rounded-2xl border border-slate-200 bg-[#f8faff] hover:bg-white hover:border-[#2563eb] hover:shadow-md transition-colors flex flex-col items-center text-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      >
                        <StudentAvatar
                          src={student.avatarUrl}
                          name={student.name}
                          sizeClass="w-16 h-16"
                        />
                        <div>
                          <div className="text-sm font-display font-bold text-slate-900">
                            {student.nickname}
                          </div>
                          <div className="text-xs text-slate-500 truncate max-w-[140px]">
                            {student.name}
                          </div>
                        </div>
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              )}

            </AnimatePresence>
          </motion.section>
        </div>
      </main>

      {/* Focused Modal / Dialog Box for 4-Digit Student PIN */}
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
            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#f4f7fe] border border-slate-200">
              <StudentAvatar
                src={selectedStudent.avatarUrl}
                name={selectedStudent.name}
                sizeClass="w-14 h-14 rounded-2xl"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-display font-bold text-[#0d1636] truncate">
                  {selectedStudent.name}
                </div>
                <div className="text-xs text-slate-500">
                  Kelas {selectedStudent.className} · NIS {selectedStudent.nis}
                </div>
              </div>
            </div>

            {/* PIN Dots Display */}
            <div className="mt-5 flex justify-center gap-3" aria-label="Digit PIN">
              {[0, 1, 2, 3].map((idx) => {
                const filled = idx < pinInput.length;
                return (
                  <motion.div
                    key={idx}
                    animate={filled ? { scale: [1, 1.12, 1] } : { scale: 1 }}
                    transition={{ duration: 0.16 }}
                    className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center text-xl font-mono font-bold transition-colors ${
                      filled
                        ? 'border-[#1d63f5] bg-sky-50 text-[#0d3bb5] shadow-sm'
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
                className="mt-3 text-center text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl py-2 px-3"
              >
                {pinError}
              </motion.p>
            )}

            {/* Child-Friendly Tactile Keypad */}
            <div className="mt-5 grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <motion.button
                  key={digit}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.9 }}
                  transition={SPRING_TACTILE}
                  onClick={() => handleAppendDigit(digit)}
                  className="h-12 rounded-xl border border-slate-200 bg-white hover:bg-[#f4f7fe] hover:border-[#2563eb]/40 text-lg font-display font-bold text-slate-800 transition-colors cursor-pointer tabular-nums shadow-2xs"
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
                className="h-12 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-600 transition-colors cursor-pointer"
              >
                Ulang
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.9 }}
                transition={SPRING_TACTILE}
                onClick={() => handleAppendDigit('0')}
                className="h-12 rounded-xl border border-slate-200 bg-white hover:bg-[#f4f7fe] hover:border-[#2563eb]/40 text-lg font-display font-bold text-slate-800 transition-colors cursor-pointer tabular-nums shadow-2xs"
              >
                0
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={handleBackspace}
                aria-label="Hapus digit"
                className="h-12 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 transition-colors cursor-pointer"
              >
                <Delete className="w-5 h-5" />
              </motion.button>
            </div>

            <div className="mt-4 text-center text-xs text-slate-500">
              Petunjuk Demo — PIN {selectedStudent.nickname}:{' '}
              <span className="font-mono font-bold text-slate-800">
                {selectedStudent.pin}
              </span>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Reset Demo Data Confirmation Dialog */}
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
            Seluruh perubahan nilai, catatan, bobot dinamis, serta foto/profil siswa yang tersimpan di{' '}
            <span className="font-mono font-semibold text-slate-900">localStorage</span> akan dikembalikan ke data awal demo. Lanjutkan?
          </p>
        }
      />
    </div>
  );
};
