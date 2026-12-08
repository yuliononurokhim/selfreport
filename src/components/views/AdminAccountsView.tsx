import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Eye,
  EyeOff,
  GraduationCap,
  HeartHandshake,
  IdCard,
  KeyRound,
  Mail,
  Pencil,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { AccountDraft, UserAccount } from '../../types/slc';
import {
  ACCOUNT_ROLE_OPTIONS,
  ManageableAccountRole,
  accountRoleMeta,
} from '../../utils/accountUtils';
import { ConfirmDialog, ModalDialog } from '../ModalDialog';
import { SPRING_TACTILE } from '../MotionPrimitives';

const ROLE_ICON: Record<
  ManageableAccountRole,
  React.ComponentType<{ className?: string }>
> = {
  admin: ShieldCheck,
  guru_kelas: GraduationCap,
  guru_pai: KeyRound,
  guru_mengaji: KeyRound,
  guru_pjok: KeyRound,
  guru_bk: HeartHandshake,
  orang_tua: Users,
};

const EMPTY_DRAFT: AccountDraft = {
  name: '',
  email: '',
  password: 'demo1234',
  role: 'guru_kelas',
  assignedClass: '',
  linkedStudentIds: [],
};

type Notice = { tone: 'success' | 'error'; text: string };

interface CredentialCardData {
  nis: string;
  studentName: string;
  className: string;
  childPin: string;
  parentName: string;
  parentEmail: string;
  parentPassword: string;
  parentAccountId: string;
  updated: boolean;
  generatedAt: string;
}

const createRandomPin = (): string =>
  String(Math.floor(1000 + Math.random() * 9000));

const createRandomPassword = (): string => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let result = '';
  for (let index = 0; index < 8; index += 1) {
    result += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return result;
};

const buildParentEmailSuggestion = (nis: string): string =>
  `ortu.${nis.replace(/[^0-9a-z]/gi, '') || 'siswa'}@sekolah.sch.id`;

export const AdminAccountsView: React.FC = () => {
  const {
    state,
    availableClasses,
    cloudSyncStatus,
    createAccount,
    updateAccount,
    deleteAccount,
    generateCredentialPackage,
  } = useAppState();

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | ManageableAccountRole>(
    'all'
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<UserAccount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserAccount | null>(null);
  const [draft, setDraft] = useState<AccountDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const [genStudentId, setGenStudentId] = useState('');
  const [genParentName, setGenParentName] = useState('');
  const [genParentEmail, setGenParentEmail] = useState('');
  const [genParentPassword, setGenParentPassword] = useState('');
  const [genChildPin, setGenChildPin] = useState('');
  const [genError, setGenError] = useState('');
  const [credentialCard, setCredentialCard] =
    useState<CredentialCardData | null>(null);
  const [copied, setCopied] = useState(false);

  const activeUserId = state.session?.userId ?? null;

  const showNotice = (next: Notice) => {
    setNotice(next);
    window.setTimeout(() => setNotice(null), 4200);
  };

  const accounts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return state.accounts.filter((account) => {
      if (roleFilter !== 'all' && account.role !== roleFilter) return false;
      if (!query) return true;
      return (
        account.name.toLowerCase().includes(query) ||
        account.email.toLowerCase().includes(query) ||
        account.roleLabel.toLowerCase().includes(query) ||
        account.scopeSummary.toLowerCase().includes(query)
      );
    });
  }, [state.accounts, roleFilter, searchTerm]);

  const stats = useMemo(() => {
    const admin = state.accounts.filter((account) => account.role === 'admin')
      .length;
    const teachers = state.accounts.filter((account) =>
      account.role.startsWith('guru_')
    ).length;
    const parents = state.accounts.filter(
      (account) => account.role === 'orang_tua'
    ).length;
    return {
      total: state.accounts.length,
      admin,
      teachers,
      parents,
      students: state.students.length,
    };
  }, [state.accounts, state.students.length]);

  const openCreateForm = () => {
    setEditingAccount(null);
    setDraft({
      ...EMPTY_DRAFT,
      assignedClass: availableClasses[0] ?? '4A',
      linkedStudentIds: [],
    });
    setFormError('');
    setShowPassword(false);
    setFormOpen(true);
  };

  const openEditForm = (account: UserAccount) => {
    setEditingAccount(account);
    const linkedNis = account.linkedStudentNis ?? [];
    const linkedIds = Array.from(
      new Set([
        ...(account.linkedStudentIds ?? []),
        ...state.students
          .filter((student) => linkedNis.includes(student.nis))
          .map((student) => student.id),
      ])
    );
    setDraft({
      name: account.name,
      email: account.email,
      password: account.password,
      role: (account.role === 'siswa'
        ? 'guru_kelas'
        : account.role) as ManageableAccountRole,
      assignedClass: account.assignedClass ?? availableClasses[0] ?? '4A',
      linkedStudentIds: linkedIds,
      linkedStudentNis: linkedNis,
    });
    setFormError('');
    setShowPassword(false);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingAccount(null);
    setFormError('');
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = editingAccount
      ? updateAccount(editingAccount.id, draft)
      : createAccount(draft);
    if (result.error) {
      setFormError(result.error);
      return;
    }
    closeForm();
    showNotice({
      tone: 'success',
      text: editingAccount
        ? 'Akun berhasil diperbarui dan langsung tersinkron ke seluruh aplikasi.'
        : 'Akun baru berhasil dibuat dan sudah dapat digunakan untuk login.',
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const result = deleteAccount(deleteTarget.id);
    if (!result.ok) {
      showNotice({
        tone: 'error',
        text: result.error ?? 'Akun tidak dapat dihapus.',
      });
      return;
    }
    showNotice({
      tone: 'success',
      text: `Akun ${deleteTarget.name} berhasil dihapus dari aplikasi.`,
    });
  };

  const toggleLinkedStudent = (studentId: string) => {
    setDraft((prev) => {
      const linked = prev.linkedStudentIds ?? [];
      const nextIds = linked.includes(studentId)
        ? linked.filter((id) => id !== studentId)
        : [...linked, studentId];
      return {
        ...prev,
        linkedStudentIds: nextIds,
        linkedStudentNis: state.students
          .filter((student) => nextIds.includes(student.id))
          .map((student) => student.nis),
      };
    });
  };

  const applyGeneratorStudent = (studentId: string) => {
    setGenStudentId(studentId);
    setGenError('');
    setCopied(false);
    const student = state.students.find((item) => item.id === studentId);
    if (!student) {
      setGenParentName('');
      setGenParentEmail('');
      setGenParentPassword('');
      setGenChildPin('');
      return;
    }
    const existingParent =
      state.accounts.find(
        (account) =>
          account.role === 'orang_tua' &&
          (account.linkedStudentNis?.includes(student.nis) ||
            account.linkedStudentIds?.includes(student.id))
      ) ??
      state.accounts.find(
        (account) =>
          account.id === student.parentId && account.role === 'orang_tua'
      );

    setGenParentName(existingParent?.name ?? `Orang Tua ${student.nickname}`);
    setGenParentEmail(
      existingParent?.email ?? buildParentEmailSuggestion(student.nis)
    );
    setGenParentPassword(existingParent?.password ?? createRandomPassword());
    setGenChildPin(
      /^\d{4}$/.test(student.pin) ? student.pin : createRandomPin()
    );
  };

  const handleGenerateCredentials = (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setGenError('');
    setCopied(false);

    const student = state.students.find((item) => item.id === genStudentId);
    if (!student) {
      setGenError('Pilih siswa berdasarkan NIS terlebih dahulu.');
      return;
    }

    const result = generateCredentialPackage({
      nis: student.nis,
      parentName: genParentName,
      parentEmail: genParentEmail,
      parentPassword: genParentPassword,
      childPin: genChildPin,
    });

    if (result.error || !result.student || !result.parentAccount) {
      setGenError(result.error ?? 'Kredensial gagal dibuat. Silakan coba lagi.');
      return;
    }

    setCredentialCard({
      nis: result.student.nis,
      studentName: result.student.name,
      className: result.student.className,
      childPin: result.student.pin,
      parentName: result.parentAccount.name,
      parentEmail: result.parentAccount.email,
      parentPassword: result.parentAccount.password,
      parentAccountId: result.parentAccount.id,
      updated: !result.created,
      generatedAt: new Date().toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    });

    showNotice({
      tone: 'success',
      text: result.created
        ? `Kartu kredensial NIS ${result.student.nis} berhasil dibuat dan tersimpan ke database.`
        : `Kredensial NIS ${result.student.nis} berhasil diperbarui dan tersimpan ke database.`,
    });
  };

  const credentialText = useMemo(() => {
    if (!credentialCard) return '';
    return [
      'KARTU KREDENSIAL SLC',
      `Nama Siswa : ${credentialCard.studentName}`,
      `Kelas      : ${credentialCard.className}`,
      `NIS        : ${credentialCard.nis}`,
      '',
      'AKUN ANAK (SISWA)',
      `NIS : ${credentialCard.nis}`,
      `PIN : ${credentialCard.childPin}`,
      '',
      'AKUN ORANG TUA / WALI',
      `Nama      : ${credentialCard.parentName}`,
      `Email     : ${credentialCard.parentEmail}`,
      `Kata sandi: ${credentialCard.parentPassword}`,
      '',
      `Login aplikasi: ${window.location.origin}`,
      'Simpan kartu ini dan jangan bagikan PIN/kata sandi kepada orang lain.',
    ].join('\n');
  }, [credentialCard]);

  const handleCopyCredentials = async () => {
    try {
      await navigator.clipboard.writeText(credentialText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      showNotice({
        tone: 'error',
        text: 'Browser menolak akses clipboard. Silakan blok teks kartu lalu salin manual.',
      });
    }
  };

  const handlePrintCredentials = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          @page { size: A5 landscape; margin: 12mm; }
          body * { visibility: hidden !important; }
          #credential-card, #credential-card * { visibility: visible !important; }
          #credential-card {
            position: absolute !important;
            inset: 0 auto auto 0 !important;
            width: 100% !important;
            border: 2px solid #c7d2fe !important;
            box-shadow: none !important;
          }
          #credential-card * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm ${
              notice.tone === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {notice.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <section className="surface-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white flex items-center justify-center shrink-0 shadow-sm">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-display font-extrabold text-[#0d1636]">
                Manajemen Akun
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
                Tambah, edit, dan hapus akun staf serta orang tua. Perubahan
                langsung tersinkron ke halaman login, sesi aktif, relasi anak,
                dan seluruh dashboard.
              </p>
              <div
                className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold ${
                  cloudSyncStatus === 'online'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : cloudSyncStatus === 'connecting'
                    ? 'bg-slate-100 border-slate-200 text-slate-600'
                    : 'bg-amber-50 border-amber-200 text-amber-700'
                }`}
                title="Status sinkronisasi akun ke Firebase Realtime Database"
              >
                {cloudSyncStatus === 'online' ? (
                  <Cloud className="w-3.5 h-3.5" />
                ) : (
                  <CloudOff className="w-3.5 h-3.5" />
                )}
                <span>
                  {cloudSyncStatus === 'online'
                    ? 'Tersinkron realtime ke database'
                    : cloudSyncStatus === 'connecting'
                    ? 'Menghubungkan ke database…'
                    : 'Mode lokal — database belum tersambung'}
                </span>
              </div>
            </div>
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={openCreateForm}
            className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Akun</span>
          </motion.button>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            {
              label: 'Total Akun',
              value: stats.total,
              className: 'bg-indigo-50 text-indigo-900 border-indigo-200',
            },
            {
              label: 'Admin',
              value: stats.admin,
              className: 'bg-violet-50 text-violet-900 border-violet-200',
            },
            {
              label: 'Pendidik',
              value: stats.teachers,
              className: 'bg-emerald-50 text-emerald-900 border-emerald-200',
            },
            {
              label: 'Orang Tua',
              value: stats.parents,
              className: 'bg-amber-50 text-amber-900 border-amber-200',
            },
            {
              label: 'Akun Siswa',
              value: stats.students,
              className: 'bg-sky-50 text-sky-900 border-sky-200',
            },
          ].map((item) => (
            <div
              key={item.label}
              className={`rounded-2xl border px-3.5 py-3 ${item.className}`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wide opacity-70">
                {item.label}
              </div>
              <div className="mt-0.5 text-2xl font-display font-extrabold tabular-nums">
                {item.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="surface-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#16b864] to-[#0a7b40] text-white flex items-center justify-center shrink-0 shadow-sm">
              <IdCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#0d1636]">
                Generator Kartu Kredensial NIS
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
                Satu NIS menghasilkan dua akses sekaligus: akun anak memakai
                NIS + PIN, akun orang tua memakai email + kata sandi dan
                otomatis terhubung ke anak dengan NIS yang sama.
              </p>
            </div>
          </div>
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold ${
              cloudSyncStatus === 'online'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-amber-50 border-amber-200 text-amber-700'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>
              {cloudSyncStatus === 'online'
                ? 'Tersimpan realtime ke Firebase'
                : 'Menunggu koneksi database'}
            </span>
          </div>
        </div>

        <form onSubmit={handleGenerateCredentials} className="mt-5 space-y-4">
          {genError && (
            <div className="flex items-start gap-2 px-3.5 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{genError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Pilih Siswa (NIS)
              </label>
              <select
                value={genStudentId}
                onChange={(event) => applyGeneratorStudent(event.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              >
                <option value="">— Pilih NIS siswa —</option>
                {state.students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.nis} · {student.name} · Kelas {student.className}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                NIS adalah kunci utama yang dipakai siswa, orang tua, dan data
                penilaian.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                PIN Anak (4 digit)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={4}
                  pattern="\d{4}"
                  value={genChildPin}
                  onChange={(event) =>
                    setGenChildPin(
                      event.target.value.replace(/\D/g, '').slice(0, 4)
                    )
                  }
                  placeholder="Contoh: 1234"
                  className="w-full px-3.5 py-2.5 text-sm font-mono font-bold tracking-[0.2em] bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setGenChildPin(createRandomPin())}
                  className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-600 hover:border-emerald-300 hover:text-emerald-700 transition-colors cursor-pointer"
                >
                  Acak
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Anak login dengan memasukkan NIS lalu PIN ini.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Orang Tua / Wali
              </label>
              <input
                type="text"
                required
                value={genParentName}
                onChange={(event) => setGenParentName(event.target.value)}
                placeholder="Contoh: Ibu Sinta Maharani"
                className="w-full px-3.5 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Email Login Orang Tua
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="off"
                  value={genParentEmail}
                  onChange={(event) => setGenParentEmail(event.target.value)}
                  placeholder="ortu.20230401@sekolah.sch.id"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                />
              </div>
            </div>

            <div className="sm:col-span-2 sm:max-w-md">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Kata Sandi Orang Tua
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={genParentPassword}
                    onChange={(event) => setGenParentPassword(event.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setGenParentPassword(createRandomPassword())}
                  className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-600 hover:border-amber-300 hover:text-amber-700 transition-colors cursor-pointer"
                >
                  Acak
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Minimal 6 karakter dan ditampilkan di kartu agar mudah dibagikan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-[11px] leading-relaxed text-slate-500 max-w-xl">
              Tombol ini membuat akun anak (NIS + PIN) dan akun orang tua
              sekaligus. Jika akun orang tua untuk NIS tersebut sudah ada,
              kredensialnya diperbarui tanpa membuat akun ganda.
            </p>
            <motion.button
              type="submit"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0a7b40] rounded-xl shadow-md cursor-pointer"
            >
              <IdCard className="w-4 h-4" />
              <span>Generate Kartu Kredensial</span>
            </motion.button>
          </div>
        </form>

        {credentialCard && (
          <div className="mt-7 border-t border-slate-100 pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-display font-bold text-[#0d1636]">
                  Kartu Kredensial Siap Dibagikan
                </p>
                <p className="text-[11px] text-slate-500">
                  {credentialCard.updated ? 'Diperbarui' : 'Dibuat'}{' '}
                  {credentialCard.generatedAt} · NIS {credentialCard.nis} ·
                  tersimpan di database
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={handleCopyCredentials}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>{copied ? 'Tersalin!' : 'Salin Teks'}</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={handlePrintCredentials}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak</span>
                </motion.button>
              </div>
            </div>

            <div
              id="credential-card"
              className="overflow-hidden rounded-3xl border-2 border-indigo-200 bg-white shadow-sm"
            >
              <div className="bg-gradient-to-r from-[#1e2a78] via-[#312e81] to-[#4f46e5] px-6 py-5 text-white">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-indigo-200">
                      Kartu Kredensial SLC · Tahun Ajaran 2026/2027
                    </div>
                    <div className="mt-1.5 text-xl font-display font-extrabold leading-tight">
                      {credentialCard.studentName}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-indigo-100">
                      Kelas {credentialCard.className}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-4 py-2.5 text-right ring-1 ring-white/20">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-200">
                      NIS
                    </div>
                    <div className="font-mono text-2xl font-extrabold tracking-wide">
                      {credentialCard.nis}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
                      <GraduationCap className="h-4 w-4" />
                    </span>
                    Akun Anak (Siswa)
                  </div>
                  <dl className="mt-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="font-semibold text-emerald-800/80">NIS</dt>
                      <dd className="font-mono text-sm font-extrabold text-emerald-950">
                        {credentialCard.nis}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="font-semibold text-emerald-800/80">PIN</dt>
                      <dd className="rounded-lg bg-white px-2.5 py-1 font-mono text-base font-extrabold tracking-[0.3em] text-emerald-950 ring-1 ring-emerald-200">
                        {credentialCard.childPin}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-[11px] leading-relaxed text-emerald-800">
                    Cara masuk: pilih <strong>Login Siswa</strong>, masukkan NIS
                    di atas, lalu 4 digit PIN.
                  </p>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-white">
                      <Users className="h-4 w-4" />
                    </span>
                    Akun Orang Tua / Wali
                  </div>
                  <dl className="mt-3 space-y-2 text-xs">
                    <div>
                      <dt className="font-semibold text-amber-800/80">Nama</dt>
                      <dd className="font-bold text-amber-950">
                        {credentialCard.parentName}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-amber-800/80">Email</dt>
                      <dd className="break-all font-mono font-bold text-amber-950">
                        {credentialCard.parentEmail}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="font-semibold text-amber-800/80">
                        Kata sandi
                      </dt>
                      <dd className="rounded-lg bg-white px-2.5 py-1 font-mono font-extrabold text-amber-950 ring-1 ring-amber-200">
                        {credentialCard.parentPassword}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-[11px] leading-relaxed text-amber-800">
                    Login memakai email + kata sandi. Data anak yang tampil
                    otomatis dicocokkan lewat NIS{' '}
                    <strong>{credentialCard.nis}</strong>.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-slate-200 px-6 py-3 text-[10px] text-slate-500">
                <span>
                  Simpan kartu ini dengan aman. Jangan bagikan PIN atau kata
                  sandi kepada orang lain.
                </span>
                <span className="font-semibold text-slate-600">
                  {typeof window !== 'undefined' ? window.location.host : ''}
                </span>
              </div>
            </div>

            <p className="mt-2 text-[11px] text-slate-500">
              Tip: klik <strong>Cetak</strong> lalu pilih “Simpan sebagai PDF”
              untuk mengirim kartu lewat WhatsApp atau email.
            </p>
          </div>
        )}
      </section>

      <section className="surface-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-display font-bold text-[#0d1636]">
              Daftar Seluruh Akun Pengguna
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {accounts.length} dari {state.accounts.length} akun staf, guru, dan
              orang tua ditampilkan. Akun siswa dikelola melalui menu Daftar
              Siswa &amp; Kelas (total {state.students.length} siswa).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Cari nama, email, peran..."
                aria-label="Cari akun"
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-xs bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(event) =>
                setRoleFilter(event.target.value as 'all' | ManageableAccountRole)
              }
              aria-label="Filter peran akun"
              className="px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
            >
              <option value="all">Semua Peran</option>
              {ACCOUNT_ROLE_OPTIONS.map((option) => (
                <option key={option.role} value={option.role}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {accounts.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <UserCog className="w-6 h-6" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-800">
              Tidak ada akun yang cocok
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Ubah kata kunci/filter atau tambahkan akun baru.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="px-3 py-2.5 font-bold">Akun</th>
                  <th className="px-3 py-2.5 font-bold">Peran</th>
                  <th className="px-3 py-2.5 font-bold">Cakupan</th>
                  <th className="px-3 py-2.5 font-bold">Kredensial</th>
                  <th className="px-3 py-2.5 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((account) => {
                  const meta = accountRoleMeta(account.role);
                  const Icon = ROLE_ICON[meta.role];
                  const isActive = account.id === activeUserId;
                  const linkedStudents = state.students.filter(
                    (student) =>
                      (account.linkedStudentIds ?? []).includes(student.id) ||
                      (account.linkedStudentNis ?? []).includes(student.nis)
                  );
                  return (
                    <tr
                      key={account.id}
                      className="hover:bg-[#f8faff] transition-colors"
                    >
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl bg-gradient-to-br ${meta.iconBgClass} text-white flex items-center justify-center shrink-0 shadow-xs`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {account.name}
                              </span>
                              {isActive && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold">
                                  AKTIF
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {account.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {account.roleLabel}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="text-[11px] font-medium text-slate-700">
                          {account.scopeSummary}
                        </div>
                        {linkedStudents.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {linkedStudents.map((student) => (
                              <span
                                key={student.id}
                                className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600"
                              >
                                {student.nickname} · {student.className} · NIS {student.nis}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                          <Mail className="w-3.5 h-3.5" />
                          <span className="font-mono">{account.email}</span>
                        </div>
                        <div className="mt-1 inline-flex items-center gap-1.5 text-[10px] text-slate-400">
                          <KeyRound className="w-3 h-3" />
                          <span className="font-mono">••••••</span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => openEditForm(account)}
                            aria-label={`Edit akun ${account.name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#1d63f5] hover:bg-sky-50 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            disabled={isActive}
                            onClick={() => setDeleteTarget(account)}
                            aria-label={`Hapus akun ${account.name}`}
                            title={
                              isActive
                                ? 'Akun yang sedang digunakan tidak dapat dihapus'
                                : 'Hapus akun'
                            }
                            className={`p-2 rounded-lg transition-colors ${
                              isActive
                                ? 'text-slate-300 cursor-not-allowed'
                                : 'text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer'
                            }`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </motion.button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-5 rounded-xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs text-sky-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Akun staf dan orang tua di halaman ini adalah akun login. Akun siswa
            memakai NIS/avatar + PIN dan tetap dikelola dari menu{' '}
            <strong>Daftar Siswa &amp; Kelas</strong> agar data penilaian dan
            rapor ikut terjaga.
          </p>
        </div>
      </section>

      <ModalDialog
        open={formOpen}
        onClose={closeForm}
        title={editingAccount ? 'Edit Akun' : 'Tambah Akun Baru'}
        subtitle={
          editingAccount
            ? 'Perbarui identitas, peran, atau kredensial akun.'
            : 'Buat akun login baru untuk staf atau orang tua.'
        }
        icon={<UserCog className="w-5 h-5" />}
        tone="blue"
        size="lg"
        footer={
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={closeForm}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Batal
            </motion.button>
            <motion.button
              type="submit"
              form="account-form"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              className="btn-sheen px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl cursor-pointer"
            >
              {editingAccount ? 'Simpan Perubahan' : 'Buat Akun'}
            </motion.button>
          </>
        }
      >
        <form id="account-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="flex items-start gap-2 px-3.5 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={draft.name}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, name: event.target.value }))
                }
                placeholder="Contoh: Ibu Sinta Maharani, S.Pd"
                className="w-full px-3.5 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Peran Akun
              </label>
              <select
                value={draft.role}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    role: event.target.value as ManageableAccountRole,
                    assignedClass:
                      event.target.value === 'guru_kelas'
                        ? prev.assignedClass || availableClasses[0] || '4A'
                        : prev.assignedClass,
                  }))
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              >
                {ACCOUNT_ROLE_OPTIONS.map((option) => (
                  <option key={option.role} value={option.role}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                {accountRoleMeta(draft.role).description}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Email Login
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="off"
                  value={draft.email}
                  onChange={(event) =>
                    setDraft((prev) => ({ ...prev, email: event.target.value }))
                  }
                  placeholder="nama@sekolah.sch.id"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={draft.password}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      password: event.target.value,
                    }))
                  }
                  className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Minimal 6 karakter. Kata sandi ini dipakai pada form login.
              </p>
            </div>
          </div>

          {draft.role === 'guru_kelas' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Kelas yang Diampu
              </label>
              <select
                value={draft.assignedClass ?? ''}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    assignedClass: event.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              >
                {availableClasses.map((className) => (
                  <option key={className} value={className}>
                    Kelas {className}
                  </option>
                ))}
              </select>
            </div>
          )}

          {draft.role === 'orang_tua' && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label className="block text-xs font-bold text-slate-700">
                  Siswa yang Terhubung
                </label>
                <span className="text-[11px] text-slate-500">
                  {draft.linkedStudentIds?.length ?? 0} dipilih
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-[#f8faff] p-2.5">
                {state.students.map((student) => {
                  const checked = (draft.linkedStudentIds ?? []).includes(
                    student.id
                  );
                  return (
                    <label
                      key={student.id}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleLinkedStudent(student.id)}
                        className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="min-w-0">
                        <span className="block font-bold truncate">
                          {student.name}
                        </span>
                        <span className="block text-[10px] opacity-70">
                          Kelas {student.className} · NIS {student.nis}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Relasi ini otomatis memperbarui akses orang tua ke profil,
                penilaian, dan pengesahan rapor anak.
              </p>
            </div>
          )}

          <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 px-4 py-3 text-xs text-indigo-900">
            Akun akan langsung muncul di halaman login dan akses cepat peran.
            Jika Anda mengedit akun yang sedang aktif, sesi ini ikut diperbarui
            tanpa perlu logout.
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Akun?"
        subtitle={deleteTarget?.email}
        description={
          <span>
            Akun <strong>{deleteTarget?.name}</strong> akan dihapus permanen dan
            tidak bisa digunakan untuk login lagi. Relasi orang tua ke siswa
            juga akan dilepas.
          </span>
        }
        confirmLabel="Ya, Hapus Akun"
        tone="rose"
        icon={<Trash2 className="w-5 h-5" />}
      />
    </div>
  );
};
