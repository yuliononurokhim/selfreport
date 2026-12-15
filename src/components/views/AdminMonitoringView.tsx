import { AlertTriangle, CheckCircle2, Clock3, Filter, Search, ShieldCheck, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAppState } from '../../context/AppStateContext';
import { MASTER_ASPECTS } from '../../data/seedData';
import { AdultEvaluatorRole, RoleId, Student, UserAccount } from '../../types/slc';
import { getAssignedIndicatorsForRole, isAdultEvaluatorRole } from '../../utils/calculationEngine';
import { getLinkedStudentsForAccount } from '../../utils/accountUtils';
import { filterIndicatorsByAssignment, getEffectiveAssignmentForAccount, getEffectiveAssignmentForStudent } from '../../utils/assignmentUtils';

type FilterKey = 'all' | 'teachers' | 'parents' | 'students' | 'incomplete';

interface MonitorRow {
  id: string;
  kind: 'account' | 'student';
  name: string;
  roleLabel: string;
  role: RoleId;
  scope: string;
  filled: number;
  total: number;
  percent: number;
  lastUpdated: string | null;
  detail: string;
}

const roleLabelOf = (role: RoleId): string => {
  const map: Record<RoleId, string> = {
    admin: 'Admin Sekolah',
    guru_kelas: 'Guru Kelas',
    guru_pai: 'Guru PAI',
    guru_mengaji: 'Guru Mengaji',
    guru_pjok: 'Guru PJOK',
    guru_bk: 'Guru BK',
    orang_tua: 'Orang Tua',
    siswa: 'Murid',
  };
  return map[role];
};

const formatTime = (iso: string | null): string => {
  if (!iso) return 'Belum ada isian';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Belum ada isian';
  return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

export const AdminMonitoringView: React.FC = () => {
  const { state } = useAppState();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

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
        getEffectiveAssignmentForAccount(account, state.roleAspectAssignments)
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
        for (const ind of indicators) {
          if (scores[ind.code]) filled += 1;
        }
        if (rec?.updatedAt && (!lastUpdated || rec.updatedAt > lastUpdated)) lastUpdated = rec.updatedAt;
      }
      const total = indicators.length * targets.length;
      const percent = total > 0 ? Math.round((filled / total) * 100) : 0;
      const scope =
        role === 'guru_kelas'
          ? (account.assignedClass ? `Kelas ${account.assignedClass} · ${targets.length} murid` : 'Belum ada kelas')
          : role === 'orang_tua'
            ? (targets.length > 0 ? targets.map((s) => s.name).join(', ') : 'Belum terhubung anak')
            : `Semua kelas · ${targets.length} murid`;
      return { id: account.id, kind: 'account', name: account.name, roleLabel: account.roleLabel || roleLabelOf(role), role, scope, filled, total, percent, lastUpdated, detail: `${indicators.length} indikator ditugaskan` };
    };

    for (const account of state.accounts) {
      if (account.role === 'admin') continue;
      if (isAdultEvaluatorRole(account.role)) result.push(buildAdultRow(account, account.role));
    }
    const studentAspectIds = getEffectiveAssignmentForStudent(null, state.roleAspectAssignments);
    const studentAspects = studentAspectIds
      ? MASTER_ASPECTS.filter((a) => studentAspectIds.includes(a.id))
      : MASTER_ASPECTS;
    for (const student of activeStudents) {
      const rec = byStudentPeriod.get(student.id);
      const self = rec?.aspectSelfScores ?? {};
      const filled = studentAspects.filter((a) => Boolean(self[a.id])).length;
      const total = studentAspects.length;
      const percent = total > 0 ? Math.round((filled / total) * 100) : 0;
      const lastUpdated = filled > 0 ? (rec?.updatedAt ?? null) : null;
      result.push({ id: `student:${student.id}`, kind: 'student', name: student.name, roleLabel: `Murid ${student.className}`, role: 'siswa', scope: `Kelas ${student.className} · NIS ${student.nis}`, filled, total, percent, lastUpdated, detail: `Refleksi diri ${total} aspek` });
    }
    return result;
  }, [state.accounts, state.students, state.assessments, state.activePeriodId, state.evaluatorWeights, state.roleAspectAssignments, activeStudents]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === 'teachers' && !(row.kind === 'account' && row.role !== 'orang_tua')) return false;
      if (filter === 'parents' && !(row.kind === 'account' && row.role === 'orang_tua')) return false;
      if (filter === 'students' && row.kind !== 'student') return false;
      if (filter === 'incomplete' && !(row.total === 0 || row.percent < 100)) return false;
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
      const studentAspectIds = getEffectiveAssignmentForStudent(
        state.students.find((s) => s.id === studentId),
        state.roleAspectAssignments
      );
      const studentAspects = studentAspectIds
        ? MASTER_ASPECTS.filter((a) => studentAspectIds.includes(a.id))
        : MASTER_ASPECTS;
      return studentAspects.map((aspect) => ({ id: aspect.id, label: `${aspect.order}. ${aspect.name}`, filled: rec?.aspectSelfScores?.[aspect.id] ? 1 : 0, total: 1 }));
    }
    const account = state.accounts.find((a) => a.id === selected.id);
    if (!account || !isAdultEvaluatorRole(account.role)) return [];
    const role = account.role;
    const indicators = filterIndicatorsByAssignment(getAssignedIndicatorsForRole(role, state.evaluatorWeights), getEffectiveAssignmentForAccount(account, state.roleAspectAssignments));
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

  const classOptions = useMemo(() => {
    const classes = Array.from(new Set(activeStudents.map((s) => s.className))).sort();
    return classes;
  }, [activeStudents]);

  const percentTone = (percent: number, total: number) => {
    if (total === 0) return { bar: 'bg-slate-300', badge: 'bg-slate-100 text-slate-600 border-slate-200', label: 'Tidak ada target' };
    if (percent >= 100) return { bar: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Lengkap' };
    if (percent > 0) return { bar: 'bg-amber-400', badge: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Berjalan' };
    return { bar: 'bg-rose-400', badge: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Belum mulai' };
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-hidden">
      <div className="surface-card shrink-0 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0d1636] text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#1d63f5]">Admin Sekolah</p>
              <h1 className="mt-1 text-xl font-display font-extrabold text-[#0d1636]">Monitoring Isian Penilaian</h1>
              <p className="mt-1 max-w-2xl text-sm text-slate-600">
                Pantau progres isian realtime per akun guru/orang tua dan refleksi murid untuk periode aktif. Data mengikuti penugasan aspek yang berlaku.
              </p>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Periode aktif</div>
            <div className="mt-1 text-sm font-bold text-slate-800">{state.periods.find((p) => p.id === state.activePeriodId)?.label ?? state.activePeriodId}</div>
            <div className="mt-1 text-[11px] text-slate-500">Sinkron realtime · {rows.length} akun/murid dipantau</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">Progres total</div>
            <div className="mt-1 text-2xl font-display font-extrabold text-sky-950">{summary.percent}%</div>
            <div className="mt-1 text-[11px] text-sky-800">{summary.filled}/{summary.total} isian</div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Lengkap</div>
            <div className="mt-1 text-2xl font-display font-extrabold text-emerald-950">{summary.done}</div>
            <div className="mt-1 text-[11px] text-emerald-800">akun/murid</div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Sedang berjalan</div>
            <div className="mt-1 text-2xl font-display font-extrabold text-amber-950">{summary.active}</div>
            <div className="mt-1 text-[11px] text-amber-800">sudah mulai</div>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Belum mulai</div>
            <div className="mt-1 text-2xl font-display font-extrabold text-rose-950">{summary.notStarted}</div>
            <div className="mt-1 text-[11px] text-rose-800">perlu tindak lanjut</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Tercakup</div>
            <div className="mt-1 text-2xl font-display font-extrabold text-slate-900">{summary.count}</div>
            <div className="mt-1 text-[11px] text-slate-500">sesuai filter</div>
          </div>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,0.9fr)]">
        <section className="surface-card flex min-h-0 flex-col p-4">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {([
                ['all', 'Semua'],
                ['teachers', 'Guru'],
                ['parents', 'Orang Tua'],
                ['students', 'Murid'],
                ['incomplete', 'Belum Lengkap'],
              ] as [FilterKey, string][]).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${filter === key ? 'border-[#0d1636] bg-[#0d1636] text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama / kelas..."
                  className="w-56 rounded-xl border border-slate-200 bg-[#f8faff] py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-[#1d63f5]"
                />
              </label>
              <label className="relative block">
                <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="appearance-none rounded-xl border border-slate-200 bg-[#f8faff] py-2 pl-9 pr-8 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-[#1d63f5]"
                >
                  <option value="all">Semua kelas</option>
                  {classOptions.map((c) => <option key={c} value={c}>Kelas {c}</option>)}
                </select>
              </label>
            </div>
          </div>

          <div className="scroll-thin mt-3 min-h-0 flex-1 overflow-auto">
            <table className="min-w-full border-separate border-spacing-0 text-left text-sm">
              <thead className="sticky top-0 z-10 bg-white">
                <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="border-b border-slate-200 px-3 py-3">Akun / Murid</th>
                  <th className="border-b border-slate-200 px-3 py-3">Peran</th>
                  <th className="border-b border-slate-200 px-3 py-3">Cakupan</th>
                  <th className="border-b border-slate-200 px-3 py-3">Progres</th>
                  <th className="border-b border-slate-200 px-3 py-3">Terakhir isi</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-10 text-center text-sm text-slate-500">Tidak ada data sesuai filter.</td>
                  </tr>
                ) : filteredRows.map((row) => {
                  const tone = percentTone(row.percent, row.total);
                  const active = row.id === selectedId;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedId(row.id)}
                      className={`cursor-pointer transition-colors ${active ? 'bg-sky-50/70' : 'hover:bg-slate-50'}`}
                    >
                      <td className="border-b border-slate-100 px-3 py-3">
                        <div className="font-semibold text-slate-800">{row.name}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">{row.detail}</div>
                      </td>
                      <td className="border-b border-slate-100 px-3 py-3">
                        <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-700">{row.roleLabel}</span>
                      </td>
                      <td className="border-b border-slate-100 px-3 py-3 text-xs text-slate-600">{row.scope}</td>
                      <td className="border-b border-slate-100 px-3 py-3">
                        <div className="flex min-w-[160px] items-center gap-2">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${Math.max(0, Math.min(100, row.percent))}%` }} />
                          </div>
                          <span className={`inline-flex rounded-lg border px-2 py-0.5 text-[10px] font-bold ${tone.badge}`}>{row.percent}%</span>
                        </div>
                        <div className="mt-1 text-[10px] text-slate-500">{row.filled}/{row.total} isian</div>
                      </td>
                      <td className="border-b border-slate-100 px-3 py-3 text-xs text-slate-600">
                        <div className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5 text-slate-400" />{formatTime(row.lastUpdated)}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="surface-card flex min-h-0 flex-col p-4">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Detail progres</div>
            <h2 className="mt-1 text-base font-display font-extrabold text-[#0d1636]">{selected ? selected.name : 'Pilih akun/murid'}</h2>
            <p className="mt-1 text-xs text-slate-500">{selected ? `${selected.roleLabel} · ${selected.scope}` : 'Klik salah satu baris untuk melihat rincian isian.'}</p>
          </div>

          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center text-slate-400">
              <Users className="h-10 w-10" />
              <p className="max-w-[220px] text-sm">Belum ada yang dipilih. Pilih akun atau murid di tabel untuk melihat detail.</p>
            </div>
          ) : (
            <div className="scroll-thin mt-3 min-h-0 flex-1 space-y-3 overflow-auto pr-1">
              <div className={`rounded-2xl border p-4 ${percentTone(selected.percent, selected.total).badge}`}>
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">Status</div>
                <div className="mt-1 flex items-end justify-between gap-3">
                  <div>
                    <div className="text-2xl font-display font-extrabold">{selected.percent}%</div>
                    <div className="mt-1 text-xs font-semibold">{percentTone(selected.percent, selected.total).label}</div>
                  </div>
                  <div className="text-right text-xs font-semibold">{selected.filled}/{selected.total} isian</div>
                </div>
              </div>

              {selected.total === 0 ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>Tidak ada target isian. Periksa penugasan aspek/bobot atau cakupan murid untuk akun ini.</span></div>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedDetails.map((item) => {
                    const done = item.total > 0 && item.filled >= item.total;
                    const pct = item.total > 0 ? Math.round((item.filled / item.total) * 100) : 0;
                    return (
                      <div key={item.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-slate-800">{item.label}</div>
                            <div className="mt-1 text-[10px] text-slate-500">{item.filled}/{item.total} terisi</div>
                          </div>
                          <span className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${done ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : pct > 0 ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
                            {done ? <CheckCircle2 className="h-3 w-3" /> : null}{pct}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
