import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  GraduationCap,
  HeartHandshake,
  KeyRound,
  Mail,
  Pencil,
  Plus,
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

export const AdminAccountsView: React.FC = () => {
  const {
    state,
    availableClasses,
    cloudSyncStatus,
    createAccount,
    updateAccount,
    deleteAccount,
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

  const activeUserId = state.session?.userId ?? null;
  const studentById = useMemo(
    () => new Map(state.students.map((student) => [student.id, student])),
    [state.students]
  );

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
    setDraft({
      name: account.name,
      email: account.email,
      password: account.password,
      role: (account.role === 'siswa'
        ? 'guru_kelas'
        : account.role) as ManageableAccountRole,
      assignedClass: account.assignedClass ?? availableClasses[0] ?? '4A',
      linkedStudentIds: account.linkedStudentIds ?? [],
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
      return {
        ...prev,
        linkedStudentIds: linked.includes(studentId)
          ? linked.filter((id) => id !== studentId)
          : [...linked, studentId],
      };
    });
  };

  return (
    <div className="space-y-6">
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
                  const linkedStudents = (account.linkedStudentIds ?? [])
                    .map((id) => studentById.get(id))
                    .filter(Boolean);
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
                                key={student!.id}
                                className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600"
                              >
                                {student!.nickname} · {student!.className}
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
