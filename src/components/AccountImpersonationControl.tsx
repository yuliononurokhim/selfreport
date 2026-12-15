import { useMemo, useState } from 'react';
import { ArrowLeftRight, ShieldAlert, ShieldCheck, Undo2 } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { AccountImpersonationTarget } from '../types/slc';

interface ImpersonationOption {
  value: string;
  label: string;
  target: AccountImpersonationTarget;
}

/**
 * Kontrol eksklusif Admin Sekolah untuk masuk sebagai akun/murid lain.
 * Sesi Admin asal disimpan di `session.impersonatorAccountId` agar perubahan
 * dan pengisian nilai dilakukan seolah-olah oleh akun tersebut, dengan tombol
 * kembali ke Admin tanpa logout.
 */
export const AccountImpersonationControl: React.FC = () => {
  const { state, impersonateUser, returnToAdmin } = useAppState();
  const [selectedValue, setSelectedValue] = useState('');
  const [error, setError] = useState('');

  const session = state.session;
  const impersonatorId = session?.impersonatorAccountId;
  const impersonator = state.accounts.find(
    (account) => account.id === impersonatorId && account.role === 'admin'
  );
  const isImpersonating = Boolean(impersonatorId);
  const canControl =
    session?.role === 'admin' && !isImpersonating
      ? true
      : isImpersonating && Boolean(impersonator);

  const options = useMemo<ImpersonationOption[]>(() => {
    const accounts = state.accounts.map((account) => ({
      value: `account:${account.id}`,
      label: `${account.name} · ${account.roleLabel} · ${account.email}`,
      target: { type: 'account' as const, id: account.id },
    }));
    const students = state.students
      .filter((student) => !student.archivedAt)
      .map((student) => ({
        value: `student:${student.id}`,
        label: `${student.name} · Murid Kelas ${student.className} · NIS ${student.nis}`,
        target: { type: 'student' as const, id: student.id },
      }));
    return [...accounts, ...students];
  }, [state.accounts, state.students]);

  if (!session || !canControl) return null;

  const activeStudent =
    session.role === 'siswa'
      ? state.students.find((student) => student.id === session.userId)
      : null;
  const activeAccount =
    session.role !== 'siswa'
      ? state.accounts.find((account) => account.id === session.userId)
      : null;
  const activeName = activeStudent?.name ?? activeAccount?.name ?? 'Pengguna';
  const activeDetail = activeStudent
    ? `Murid · Kelas ${activeStudent.className} · NIS ${activeStudent.nis}`
    : activeAccount
      ? `${activeAccount.roleLabel}${
          activeAccount.assignedClass ? ` · Kelas ${activeAccount.assignedClass}` : ''
        } · ${activeAccount.email}`
      : session.role;

  const handleSwitch = () => {
    const option = options.find((item) => item.value === selectedValue);
    if (!option) {
      setError('Pilih akun pengguna yang ingin dibuka.');
      return;
    }
    const result = impersonateUser(option.target);
    if (!result.ok) {
      setError(result.error ?? 'Tidak dapat berpindah akun.');
      return;
    }
    setSelectedValue('');
    setError('');
  };

  const handleReturn = () => {
    const result = returnToAdmin();
    if (!result.ok) {
      setError(result.error ?? 'Tidak dapat kembali ke akun Admin.');
      return;
    }
    setSelectedValue('');
    setError('');
  };

  return (
    <section
      aria-label={
        isImpersonating ? 'Mode masuk sebagai pengguna' : 'Pilih akun pengguna'
      }
      className={`border-b px-4 py-3 sm:px-6 ${
        isImpersonating
          ? 'border-amber-300 bg-amber-50 text-amber-950'
          : 'border-indigo-100 bg-indigo-50/70 text-indigo-950'
      }`}
    >
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            isImpersonating
              ? 'bg-amber-200 text-amber-800'
              : 'bg-indigo-100 text-indigo-700'
          }`}
        >
          {isImpersonating ? (
            <ShieldAlert className="h-4 w-4" />
          ) : (
            <ShieldCheck className="h-4 w-4" />
          )}
        </div>
        <div className="min-w-[180px] flex-1">
          <p className="text-xs font-extrabold">
            {isImpersonating
              ? `Mode masuk sebagai ${activeName}`
              : 'Akses Admin: masuk sebagai pengguna'}
          </p>
          <p className="text-[11px] opacity-80">
            {isImpersonating
              ? `${activeDetail} · Admin asal: ${impersonator?.name}`
              : 'Pilih akun terdaftar untuk melihat dan mengisi aplikasi sesuai perannya.'}
          </p>
        </div>
        <label className="sr-only" htmlFor="impersonation-account">
          Pilih akun untuk masuk sebagai pengguna
        </label>
        <select
          id="impersonation-account"
          value={selectedValue}
          onChange={(event) => {
            setSelectedValue(event.target.value);
            setError('');
          }}
          className="min-w-[220px] max-w-full flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
        >
          <option value="">Pilih akun pengguna...</option>
          <optgroup label="Akun">
            {options
              .filter((option) => option.target.type === 'account')
              .map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
          </optgroup>
          <optgroup label="Murid">
            {options
              .filter((option) => option.target.type === 'student')
              .map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
          </optgroup>
        </select>
        <button
          type="button"
          onClick={handleSwitch}
          disabled={!selectedValue}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          {isImpersonating ? 'Pindah akun' : 'Masuk sebagai'}
        </button>
        {isImpersonating && (
          <button
            type="button"
            onClick={handleReturn}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Kembali ke Akun Admin
          </button>
        )}
        {error && (
          <p role="alert" className="w-full text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}
      </div>
    </section>
  );
};
