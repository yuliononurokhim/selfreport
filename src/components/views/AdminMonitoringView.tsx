import React, { useMemo, useState } from 'react';
import { Activity, BarChart3, CheckCircle2, Clock3, Search, UserRound, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { ADULT_EVALUATORS, MASTER_ASPECTS } from '../../data/seedData';
import { AdultEvaluatorRole, RoleId, Student, UserAccount } from '../../types/slc';
import { getAssignedIndicatorsForRole, isAdultEvaluatorRole } from '../../utils/calculationEngine';
import { filterIndicatorsByAssignment } from '../../utils/assignmentUtils';
import { getLinkedStudentsForAccount } from '../../utils/accountUtils';
import { AnimatedSegmentedTabs, SNAPPY_EASE } from '../MotionPrimitives';

type MonitorFilter = 'all' | 'teachers' | 'parents' | 'students';

interface MonitorRow {
  id: string;
  kind: 'account' | 'student';
  name: string;
  roleLabel: string;
  role: RoleId | 'siswa';
  scope: string;
  filled: number;
  total: number;
  percent: number;
  lastUpdated: string | null;
  detail: string;
}

const pctTone = (pct: number, total: number) => {
  if (total === 0) return 'bg-slate-50 border-slate-200 text-slate-500';
  if (pct >= 100) return 'bg-emerald-50 border-emerald-200 text-emerald-800';
  if (pct > 0) return 'bg-amber-50 border-amber-200 text-amber-800';
  return 'bg-rose-50 border-rose-200 text-rose-700';
};

const roleLabelOf = (role: RoleId | 'siswa') => {
  if (role === 'siswa') return 'Murid';
  const found = ADULT_EVALUATORS.find((e) => e.role === role);
  if (found) return found.label;
  if (role === 'admin') return 'Admin Sekolah';
  return role;
};

function fmtTime(value: string | null): string {
  if (!value) return 'Belum ada isian';
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return 'Belum ada isian';
  return new Date(t).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

export const AdminMonitoringView: React.FC = () => {
  const { state, activePeriod, availableClasses, cloudSyncStatus } = useAppState();
  const [filter, setFilter] = useState<MonitorFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [classFilter, setClassFilter] = useState<string>('all');

  const activeStudents = useMemo(() => state.students.filter((s) => !s.archivedAt), [state.students]);

  const rows = useMemo<MonitorRow[]>(() => {
    const periodId = state.activePeriodId;
    const byStudentPeriod = new Map<string, (typeof state.assessments)[number]>();
    for (const rec of state.assessments) {
      if (rec.periodId === periodId) byStudentPeriod.set(rec.studentId, rec);
    }
    const result: MonitorRow[] = [];

    const buildAdultRow = (account: UserAccount, role: AdultEvaluatorRole): MonitorRow => {
      const indicators = filterIndicatorsByAssignment(
        getAssignedIndicatorsForRole(role, state.evaluatorWeights),
        account.assignedAspectIds
      );
      let targets: Student[] = [];
      if (role === 'guru_kelas') {
        targets = account.assignedClass ? activeStudents.filter((s) => s.className === account.assignedClass) : [];
      } else if (role === 'orang_tua') {
        targets = getLinkedStudentsForAccount(account, state.students);
      } else {
        targets = activeStudents; // guru mapel: semua murid aktif
      }
      let filled = 0;
      let lastUpdated: string | null = null;
      for (const student of targets) {
        const rec = byStudentPeriod.get(student.id);
        const scores = rec?.evaluatorScores?.[role] ?? {};
        for (const ind of indicators) { if (scores[ind.code]) filled += 1; }
        const hasAny = indicators.some((ind) => Boolean(scores[ind.code]));
        if (hasAny && rec?.updatedAt) {
          if (!lastUpdated || Date.parse(rec.updatedAt) > Date.parse(lastUpdated)) lastUpdated = rec.updatedAt;
        }
      }
      const total = targets.length * indicators.length;
      const percent = total > 0 ? Math.round((filled / total) * 100) : 0;
      const scope = role === 'guru_kelas'
        ? (account.assignedClass ? `Kelas ${account.assignedClass} · ${targets.length} murid` : 'Belum ada kelas')
        : role === 'orang_tua' ? `${targets.length} anak tertaut`
        : `Semua kelas · ${targets.length} murid`;
      return { id: account.id, kind: 'account', name: account.name, roleLabel: account.roleLabel || roleLabelOf(role), role, scope, filled, total, percent, lastUpdated, detail: `${indicators.length} indikator ditugaskan` };
    };

    for (const account of state.accounts) {
      if (account.role === 'admin') continue;
      if (isAdultEvaluatorRole(account.role)) result.push(buildAdultRow(account, account.role));
    }
    for (const student of activeStudents) {
      const rec = byStudentPeriod.get(student.id);
      const self = rec?.aspectSelfScores ?? {};
      const filled = MASTER_ASPECTS.filter((a) => Boolean(self[a.id])).length;
      const total = MASTER_ASPECTS.length;
      const percent = Math.round((filled / total) * 100);
      const lastUpdated = filled > 0 ? (rec?.updatedAt ?? null) : null;
      result.push({ id: `student:${student.id}`, kind: 'student', name: student.name, roleLabel: `Murid ${student.className}`, role: 'siswa', scope: `Kelas ${student.className} · NIS ${student.nis}`, filled, total, percent, lastUpdated, detail: 'Refleksi diri 9 aspek' });
    }
    return result;
  }, [state.accounts, state.students, state.assessments, state.activePeriodId, state.evaluatorWeights, activeStudents]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === 'teachers' && !(row.kind === 'account' && row.role !== 'orang_tua')) return false;
      if (filter === 'parents' && !(row.kind === 'account' && row.role === 'orang_tua')) return false;
      if (filter === 'students' && row.kind !== 'student') return false;
      if (classFilter !== 'all') {
        const inClass = row.scope.includes(`Kelas ${classFilter}`) || row.roleLabel.includes(classFilter);
        if (!inClass) return false;
      }
      if (q && !`${row.name} ${row.roleLabel} ${row.scope}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, filter, search, classFilter]);

  const summary = useMemo(() => {
    const source = filteredRows;
    const total = source.reduce((s, r) => s + r.total, 0);
    const filled = source.reduce((s, r) => s + r.filled, 0);
    const done = source.filter((r) => r.total > 0 && r.percent >= 100).length;
    const active = source.filter((r) => r.filled > 0 && r.percent < 100).length;
    const notStarted = source.filter((r) => r.total === 0 || r.filled === 0).length;
    return { percent: total > 0 ? Math.round((filled / total) * 100) : 0, filled, total, done, active, notStarted, count: source.length };
  }, [filteredRows]);

  const selected = useMemo(() => rows.find((r) => r.id === selectedId) ?? null, [rows, selectedId]);

  const selectedDetails = useMemo(() => {
    if (!selected) return [];
    const periodId = state.activePeriodId;
    const byStudentPeriod = new Map<string, (typeof state.assessments)[number]>();
    for (const rec of state.assessments) { if (rec.periodId === periodId) byStudentPeriod.set(rec.studentId, rec); }

    if (selected.kind === 'student') {
      const studentId = selected.id.replace('student:', '');
      const rec = byStudentPeriod.get(studentId);
      return MASTER_ASPECTS.map((aspect) => ({ id: aspect.id, label: `${aspect.order}. ${aspect.name}`, filled: rec?.aspectSelfScores?.[aspect.id] ? 1 : 0, total: 1 }));
    }
    const account = state.accounts.find((a) => a.id === selected.id);
    if (!account || !isAdultEvaluatorRole(account.role)) return [];
    const role = account.role;
    const indicators = filterIndicatorsByAssignment(getAssignedIndicatorsForRole(role, state.evaluatorWeights), account.assignedAspectIds);
    let targets: Student[] = [];
    if (role === 'guru_kelas') targets = account.assignedClass ? activeStudents.filter((s) => s.className === account.assignedClass) : [];
    else if (role === 'orang_tua') targets = getLinkedStudentsForAccount(account, state.students);
    else targets = activeStudents;
    return targets.map((student) => {
      const rec = byStudentPeriod.get(student.id);
      const scores = rec?.evaluatorScores?.[role] ?? {};
      const filled = indicators.filter((ind) => Boolean(scores[ind.code])).length;
      return { id: student.id, label: `${student.name} (${student.className})`, filled, total: indicators.length };
    });
  }, [selected, state, activeStudents]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: SNAPPY_EASE }} className="surface-card p-3 sm:p-4 shrink-0">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[10px] font-bold text-indigo-800 shrink-0">
                <Activity className="w-3 h-3" /> Monitoring Isian Realtime
              </div>
              <h2 className="text-base sm:text-lg font-display font-extrabold text-[#0d1636] tracking-tight leading-tight">Pantau Progres Pengisian Penilaian</h2>
            </div>
            <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-bold shrink-0 ${cloudSyncStatus === 'online' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : cloudSyncStatus === 'syncing' ? 'bg-amber-50 border-amber-200 text-amber-800' : cloudSyncStatus === 'denied' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${cloudSyncStatus === 'online' ? 'bg-emerald-500' : cloudSyncStatus === 'syncing' ? 'bg-amber-500 animate-pulse' : cloudSyncStatus === 'denied' ? 'bg-rose-500' : 'bg-slate-400'}`} />
              {cloudSyncStatus === 'online' ? 'Realtime terhubung' : cloudSyncStatus === 'syncing' ? 'Menyinkronkan...' : cloudSyncStatus === 'denied' ? 'Akses database ditolak' : 'Menunggu koneksi'}
            </span>
          </div>
          <p className="text-[11px] text-slate-600">Progres per akun/seluruh akun (guru, orang tua, murid) periode <span className="font-semibold text-slate-800">{activePeriod.label}</span> · tersinkron realtime.</p>
        </div>
        <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <div className="rounded-lg border border-slate-200 bg-[#f8faff] px-2.5 py-2"><div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Kelengkapan</div><div className="mt-0.5 flex items-baseline gap-1.5"><span className="font-mono text-lg sm:text-xl font-extrabold text-[#0d1636] tabular-nums leading-none">{summary.percent}%</span><span className="text-[9px] text-slate-500">{summary.filled}/{summary.total}</span></div></div>
          <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2"><div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Akun/Murid</div><div className="mt-0.5 flex items-baseline gap-1.5"><span className="font-mono text-lg sm:text-xl font-extrabold text-slate-800 tabular-nums leading-none">{summary.count}</span><span className="text-[9px] text-slate-500">dipantau</span></div></div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2"><div className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">Selesai</div><div className="mt-0.5 flex items-baseline gap-1.5"><span className="font-mono text-lg sm:text-xl font-extrabold text-emerald-800 tabular-nums leading-none">{summary.done}</span><span className="text-[9px] text-emerald-700">100%</span></div></div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2"><div className="text-[9px] font-bold uppercase tracking-wider text-amber-700">Proses</div><div className="mt-0.5 flex items-baseline gap-1.5"><span className="font-mono text-lg sm:text-xl font-extrabold text-amber-800 tabular-nums leading-none">{summary.active}</span><span className="text-[9px] text-amber-700">mengisi</span></div></div>
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2"><div className="text-[9px] font-bold uppercase tracking-wider text-rose-700">Belum Mulai</div><div className="mt-0.5 flex items-baseline gap-1.5"><span className="font-mono text-lg sm:text-xl font-extrabold text-rose-800 tabular-nums leading-none">{summary.notStarted}</span><span className="text-[9px] text-rose-700">belum ada</span></div></div>
        </div>
      </motion.section>

      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch min-h-0 flex-1">
        <div className="xl:col-span-8 surface-card p-4 flex flex-col min-h-0">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h3 className="text-base font-display font-bold text-[#0d1636]">Daftar Progres Per Akun / Murid</h3><p className="text-[11px] text-slate-500">Klik baris untuk melihat rincian isian.</p></div>
              <div className="text-[11px] font-semibold text-slate-500">{filteredRows.length} baris</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <AnimatedSegmentedTabs layoutId="monitor-filter" activeId={filter} onChange={(id) => setFilter(id as MonitorFilter)} items={[{ id: 'all', label: 'Semua' }, { id: 'teachers', label: 'Guru/Staf' }, { id: 'parents', label: 'Orang Tua' }, { id: 'students', label: 'Murid' }]} />
              <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d63f5]" aria-label="Filter kelas">
                <option value="all">Semua Kelas</option>
                {availableClasses.map((cls) => (<option key={cls} value={cls}>Kelas {cls}</option>))}
              </select>
              <div className="relative min-w-[180px] flex-1">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama akun / murid..." className="w-full pl-8 pr-2.5 py-1.5 text-[11px] bg-[#f8faff] border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d63f5]" />
              </div>
            </div>
          </div>
          <div className="mt-3 overflow-auto min-h-0 flex-1 max-h-[52vh] xl:max-h-[calc(100dvh-260px)] rounded-xl border border-slate-100 scroll-thin">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-white"><tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200"><th className="py-2.5 px-3 bg-white">Akun / Murid</th><th className="py-2.5 px-3 bg-white">Peran</th><th className="py-2.5 px-3 bg-white">Cakupan</th><th className="py-2.5 px-3 text-center bg-white">Progres Isian</th><th className="py-2.5 px-3 bg-white">Pembaruan Terakhir</th></tr></thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRows.map((row) => {
                  const active = selectedId === row.id;
                  return (
                    <tr key={row.id} onClick={() => setSelectedId(row.id)} className={`cursor-pointer transition-colors ${active ? 'bg-indigo-50/70' : 'hover:bg-[#f8faff]'}`}>
                      <td className="py-2.5 px-3"><div className="flex items-center gap-2.5"><div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${row.kind === 'student' ? 'bg-sky-100 text-sky-700' : row.role === 'orang_tua' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{row.kind === 'student' ? <UserRound className="w-4 h-4" /> : <Users className="w-4 h-4" />}</div><div className="min-w-0"><div className="font-bold text-slate-900 truncate">{row.name}</div><div className="text-[10px] text-slate-500 truncate">{row.detail}</div></div></div></td>
                      <td className="py-2.5 px-3"><span className="inline-flex rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700">{row.roleLabel}</span></td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600">{row.scope}</td>
                      <td className="py-2.5 px-3 text-center"><div className={`inline-flex flex-col items-center min-w-[62px] px-2 py-1 rounded-lg border font-mono tabular-nums ${pctTone(row.percent, row.total)}`}><span className="font-bold text-[11px]">{row.total === 0 ? '-' : `${row.percent}%`}</span><span className="text-[9px] opacity-80">{row.filled}/{row.total}</span></div></td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600"><div className="inline-flex items-center gap-1.5"><Clock3 className="w-3.5 h-3.5 text-slate-400" /><span>{fmtTime(row.lastUpdated)}</span></div></td>
                    </tr>
                  );
                })}
                {filteredRows.length === 0 && (<tr><td colSpan={5} className="py-10 text-center text-sm text-slate-500">Tidak ada data yang cocok dengan filter.</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-4 surface-card p-4 flex flex-col min-h-0">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100"><BarChart3 className="w-4 h-4 text-[#1d63f5]" /><h3 className="text-sm font-display font-bold text-[#0d1636]">Rincian Isian</h3></div>
          {!selected ? (
            <div className="py-10 text-center flex-1 flex flex-col items-center justify-center"><div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center"><UserRound className="w-5 h-5" /></div><p className="mt-3 text-sm font-semibold text-slate-700">Pilih akun atau murid</p><p className="mt-1 text-[11px] text-slate-500">Klik salah satu baris untuk melihat rincian progres per murid/aspek.</p></div>
          ) : (
            <div className="mt-3 space-y-3 flex flex-col min-h-0 flex-1">
              <div className="rounded-xl border border-slate-200 bg-[#f8faff] p-3 shrink-0">
                <div className="text-sm font-bold text-[#0d1636]">{selected.name}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{selected.roleLabel} · {selected.scope}</div>
                <div className="mt-2 flex items-center gap-2">
                  <div className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold ${pctTone(selected.percent, selected.total)}`}>{selected.total === 0 ? 'Belum ada target' : `${selected.percent}% (${selected.filled}/${selected.total})`}</div>
                  {selected.percent >= 100 && selected.total > 0 && (<span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700"><CheckCircle2 className="w-3.5 h-3.5" /> Lengkap</span>)}
                </div>
                <div className="mt-1 text-[10px] text-slate-500">Pembaruan terakhir: {fmtTime(selected.lastUpdated)}</div>
              </div>
              <div className="overflow-y-auto space-y-1.5 pr-1 min-h-0 flex-1 max-h-[46vh] xl:max-h-[calc(100dvh-360px)] scroll-thin">
                {selectedDetails.map((d) => {
                  const pct = d.total > 0 ? Math.round((d.filled / d.total) * 100) : 0;
                  return (
                    <div key={d.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-slate-800 truncate">{d.label}</div>
                        <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : pct > 0 ? 'bg-amber-400' : 'bg-rose-300'}`} style={{ width: `${pct}%` }} /></div>
                      </div>
                      <span className={`shrink-0 font-mono text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded border ${pctTone(pct, d.total)}`}>{d.filled}/{d.total}</span>
                    </div>
                  );
                })}
                {selectedDetails.length === 0 && (<p className="text-[11px] text-slate-500 py-4 text-center">Tidak ada target isian untuk akun ini.</p>)}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
