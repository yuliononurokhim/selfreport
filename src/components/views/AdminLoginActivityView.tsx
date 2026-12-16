import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CalendarClock,
  Clock3,
  Search,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { LoginActivityRecord, RoleId } from '../../types/slc';

const STALE_AFTER_MS = 180_000;

type ActivityFilter = 'all' | 'active' | 'inactive';

const ROLE_LABELS: Record<RoleId, string> = {
  admin: 'Admin Sekolah',
  guru_kelas: 'Guru Kelas',
  guru_pai: 'Guru PAI',
  guru_mengaji: 'Guru Mengaji',
  guru_pjok: 'Guru PJOK',
  guru_bk: 'Guru BK',
  orang_tua: 'Orang Tua',
  siswa: 'Murid',
};

function isSessionActive(record: LoginActivityRecord, now: number): boolean {
  if (record.logoutAt) return false;
  const lastSeenAt = Date.parse(record.lastSeenAt);
  return Number.isFinite(lastSeenAt) && now - lastSeenAt <= STALE_AFTER_MS;
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(startAt: string, endAt: number | string): string {
  const start = Date.parse(startAt);
  const end = typeof endAt === 'number' ? endAt : Date.parse(endAt);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return '—';

  const totalMinutes = Math.max(0, Math.floor((end - start) / 60_000));
  const totalSeconds = Math.max(0, Math.floor((end - start) / 1000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days} hari ${hours} jam`;
  if (hours > 0) return `${hours} jam ${minutes} mnt`;
  if (totalMinutes === 0) return `${totalSeconds} dtk`;
  return `${minutes} menit`;
}

export const AdminLoginActivityView: React.FC = () => {
  const { state, cloudSyncStatus } = useAppState();
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const accountsById = useMemo(
    () => new Map(state.accounts.map((account) => [account.id, account])),
    [state.accounts]
  );
  const studentsById = useMemo(
    () => new Map(state.students.map((student) => [student.id, student])),
    [state.students]
  );

  const records = useMemo(() => {
    const search = query.trim().toLocaleLowerCase('id');
    return [...state.loginActivities]
      .sort((a, b) => Date.parse(b.loginAt) - Date.parse(a.loginAt))
      .filter((record) => {
        const active = isSessionActive(record, now);
        if (filter === 'active' && !active) return false;
        if (filter === 'inactive' && active) return false;
        const currentName =
          record.role === 'siswa'
            ? studentsById.get(record.userId)?.name
            : accountsById.get(record.userId)?.name;
        const searchable = `${currentName ?? record.userName} ${record.userId} ${
          ROLE_LABELS[record.role]
        }`.toLocaleLowerCase('id');
        return !search || searchable.includes(search);
      });
  }, [
    state.loginActivities,
    filter,
    query,
    now,
    accountsById,
    studentsById,
  ]);

  const summary = useMemo(() => {
    const allRecords = state.loginActivities;
    const activeCount = allRecords.filter((record) =>
      isSessionActive(record, now)
    ).length;
    const today = new Date(now);
    const loginToday = allRecords.filter((record) => {
      const login = new Date(record.loginAt);
      return (
        !Number.isNaN(login.getTime()) &&
        login.getFullYear() === today.getFullYear() &&
        login.getMonth() === today.getMonth() &&
        login.getDate() === today.getDate()
      );
    }).length;
    return {
      sessions: allRecords.length,
      active: activeCount,
      loginToday,
      users: new Set(allRecords.map((record) => `${record.role}:${record.userId}`))
        .size,
    };
  }, [state.loginActivities, now]);

  const filterOptions: { id: ActivityFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Semua Sesi', count: summary.sessions },
    { id: 'active', label: 'Masih Aktif', count: summary.active },
    {
      id: 'inactive',
      label: 'Tidak Aktif',
      count: summary.sessions - summary.active,
    },
  ];
  const syncStatusLabel =
    cloudSyncStatus === 'online'
      ? 'Diperbarui realtime'
      : cloudSyncStatus === 'syncing'
      ? 'Menyinkronkan riwayat'
      : cloudSyncStatus === 'connecting'
      ? 'Menghubungkan riwayat'
      : cloudSyncStatus === 'denied'
      ? 'Akses riwayat ditolak Firebase'
      : 'Riwayat belum tersinkron';

  if (state.session?.role !== 'admin') {
    return (
      <section className="surface-card p-6 text-center text-sm text-slate-500">
        Riwayat login hanya dapat dilihat oleh Admin Sekolah.
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <section className="surface-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-[#1d63f5]">
              Admin Sekolah · Aktivitas Akun
            </div>
            <h2 className="text-lg font-display font-extrabold text-[#0d1636]">
              Riwayat Login
            </h2>
            <p className="mt-1 max-w-3xl text-[11px] leading-relaxed text-slate-500">
              Catatan sesi akun guru, admin, orang tua, dan murid. Status dianggap
              tidak aktif jika tidak ada pembaruan selama 3 menit; logout normal
              dicatat langsung.
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold ${
            cloudSyncStatus === 'online'
              ? 'border-sky-200 bg-sky-50 text-sky-800'
              : cloudSyncStatus === 'connecting' ||
                cloudSyncStatus === 'syncing'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}>
            <Activity className="h-3.5 w-3.5" /> {syncStatusLabel}
          </span>
        </div>

        {(cloudSyncStatus === 'denied' ||
          cloudSyncStatus === 'offline') && (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
            {cloudSyncStatus === 'denied'
              ? 'Firebase menolak akses ke data aplikasi. Periksa aturan Firebase Realtime Database.'
              : 'Catatan sesi belum dapat disinkronkan. Periksa koneksi internet dan konfigurasi Firebase.'}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-[#f8faff] p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
              <CalendarClock className="h-3.5 w-3.5" /> Total Sesi
            </div>
            <div className="mt-1 text-xl font-display font-extrabold text-[#0d1636]">
              {summary.sessions}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700">
              <Activity className="h-3.5 w-3.5" /> Masih Aktif
            </div>
            <div className="mt-1 text-xl font-display font-extrabold text-emerald-800">
              {summary.active}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
              <Users className="h-3.5 w-3.5" /> Akun Pernah Login
            </div>
            <div className="mt-1 text-xl font-display font-extrabold text-[#0d1636]">
              {summary.users}
            </div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-amber-700">
              <Clock3 className="h-3.5 w-3.5" /> Login Hari Ini
            </div>
            <div className="mt-1 text-xl font-display font-extrabold text-amber-800">
              {summary.loginToday}
            </div>
          </div>
        </div>
      </section>

      <section className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <div className="flex flex-wrap items-center gap-1">
            {filterOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setFilter(option.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-bold ${
                  filter === option.id
                    ? 'border-[#0d1636] bg-[#0d1636] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {option.label} <span className="ml-1 opacity-75">{option.count}</span>
              </button>
            ))}
          </div>
          <label className="relative ml-auto min-w-48 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama, peran, atau ID akun..."
              aria-label="Cari riwayat login"
              className="w-full rounded-lg border border-slate-200 bg-[#f8faff] py-2 pl-8 pr-2 text-[11px] outline-none focus:border-sky-300"
            />
          </label>
        </div>

        <div className="max-h-[calc(100dvh-370px)] min-h-64 overflow-auto">
          <table className="w-full min-w-[850px] border-collapse text-left text-[11px]">
            <thead className="sticky top-0 z-10 bg-[#f8faff] text-[9px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">Akun / Murid</th>
                <th className="px-3 py-3 font-bold">Peran</th>
                <th className="px-3 py-3 font-bold">Waktu Login</th>
                <th className="px-3 py-3 font-bold">Durasi Sesi</th>
                <th className="px-3 py-3 font-bold">Terakhir Aktif</th>
                <th className="px-3 py-3 font-bold">Status</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => {
                const active = isSessionActive(record, now);
                const currentName =
                  record.role === 'siswa'
                    ? studentsById.get(record.userId)?.name
                    : accountsById.get(record.userId)?.name;
                const endedAt = active
                  ? now
                  : record.logoutAt ?? record.lastSeenAt;
                return (
                  <tr
                    key={record.id}
                    className="border-t border-slate-100 align-middle hover:bg-[#f8faff]"
                  >
                    <td className="px-4 py-3">
                      <span className="block font-bold text-slate-800">
                        {currentName ?? record.userName}
                      </span>
                      <span className="mt-0.5 block font-mono text-[9px] text-slate-400">
                        {record.userId}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {ROLE_LABELS[record.role]}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                      {formatDateTime(record.loginAt)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums text-slate-700">
                      {formatDuration(record.loginAt, endedAt)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                      {formatDateTime(record.lastSeenAt)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-bold ${
                          active
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            active ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {active ? 'Masih Aktif' : 'Tidak Aktif'}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {records.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    {state.loginActivities.length === 0
                      ? 'Belum ada riwayat login sejak fitur ini diaktifkan.'
                      : 'Tidak ada sesi yang sesuai dengan filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
