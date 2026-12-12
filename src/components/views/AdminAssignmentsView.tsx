import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  HeartHandshake,
  ListChecks,
  LockKeyhole,
  Loader2,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { MASTER_ASPECTS } from '../../data/seedData';
import { AdultEvaluatorRole, RoleId } from '../../types/slc';
import {
  getActiveAssignment,
  getAspectEligibleIndicatorCount,
  hasActiveAssignment,
  isAccountAssessable,
} from '../../utils/assignmentUtils';
import { StudentAvatar } from '../StudentAvatar';

interface AssignmentTarget {
  kind: 'account' | 'student';
  id: string;
  name: string;
  subtitle: string;
  roleLabel: string;
  assignedAspectIds?: string[];
  role?: RoleId;
  evaluatorRole?: AdultEvaluatorRole;
  avatarUrl?: string;
}

type Notice = { tone: 'success' | 'error'; text: string };

const matchesQuery = (target: AssignmentTarget, query: string): boolean => {
  if (!query) return true;
  const haystack = `${target.name} ${target.subtitle} ${target.roleLabel}`.toLowerCase();
  return haystack.includes(query);
};

export const AdminAssignmentsView: React.FC = () => {
  const { state, assignAccountAspects, assignStudentAspects } = useAppState();

  const [tab, setTab] = useState<'teachers' | 'parents' | 'students'>(
    'teachers'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [editingTarget, setEditingTarget] = useState<AssignmentTarget | null>(
    null
  );
  const [draftAspectIds, setDraftAspectIds] = useState<string[]>([]);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const showNotice = (next: Notice) => {
    setNotice(next);
    window.setTimeout(() => setNotice(null), 4200);
  };

  const changeTab = (nextTab: 'teachers' | 'parents' | 'students') => {
    setTab(nextTab);
    setEditingTarget(null);
    setDraftAspectIds([]);
    setFormError('');
  };

  const accountTargets = useMemo<AssignmentTarget[]>(
    () =>
      state.accounts.filter(isAccountAssessable).map((account) => ({
        kind: 'account',
        id: account.id,
        name: account.name,
        subtitle: account.email,
        roleLabel: account.roleLabel,
        assignedAspectIds: account.assignedAspectIds,
        role: account.role,
        evaluatorRole: account.role as AdultEvaluatorRole,
      })),
    [state.accounts]
  );

  const studentTargets = useMemo<AssignmentTarget[]>(
    () =>
      state.students.filter((student) => !student.archivedAt).map((student) => ({
        kind: 'student',
        id: student.id,
        name: student.name,
        subtitle: `Kelas ${student.className} ┬╖ NIS ${student.nis}`,
        roleLabel: `Siswa Kelas ${student.className}`,
        assignedAspectIds: student.assignedAspectIds,
        avatarUrl: student.avatarUrl,
      })),
    [state.students]
  );

  const query = searchTerm.trim().toLowerCase();
  const teacherTargets = accountTargets.filter(
    (target) => target.role && target.role.startsWith('guru_')
  );
  const parentTargets = accountTargets.filter(
    (target) => target.role === 'orang_tua'
  );
  const visibleStudents = studentTargets.filter((target) =>
    matchesQuery(target, query)
  );
  const visibleTeacherTargets = teacherTargets.filter((target) =>
    matchesQuery(target, query)
  );
  const visibleParentTargets = parentTargets.filter((target) =>
    matchesQuery(target, query)
  );

  const stats = useMemo(() => {
    const allTargets = [...accountTargets, ...studentTargets];
    const assigned = allTargets.filter((target) =>
      hasActiveAssignment(target.assignedAspectIds)
    ).length;
    return {
      totalAccounts: accountTargets.length,
      teachers: accountTargets.filter(
        (target) => target.role && target.role.startsWith('guru_')
      ).length,
      parents: accountTargets.filter(
        (target) => target.role === 'orang_tua'
      ).length,
      students: studentTargets.length,
      assigned,
      unassigned: allTargets.length - assigned,
    };
  }, [accountTargets, studentTargets]);

  const aspectOptions = useMemo(() => {
    if (!editingTarget) return [];
    if (editingTarget.kind === 'student') {
      return MASTER_ASPECTS.map((aspect) => ({
        aspect,
        count: aspect.indicators.length,
        disabled: false,
      }));
    }
    const evaluatorRole = editingTarget.evaluatorRole;
    return MASTER_ASPECTS.map((aspect) => {
      const count = evaluatorRole
        ? getAspectEligibleIndicatorCount(
            evaluatorRole,
            aspect.id,
            state.evaluatorWeights
          )
        : 0;
      return { aspect, count, disabled: count === 0 };
    });
  }, [editingTarget, state.evaluatorWeights]);

  const selectableAspectIds = aspectOptions
    .filter((option) => !option.disabled)
    .map((option) => option.aspect.id);

  const selectedCount = draftAspectIds.filter((id) =>
    selectableAspectIds.includes(id)
  ).length;

  const openAssignment = (target: AssignmentTarget) => {
    const eligibleAspectIds = MASTER_ASPECTS.filter((aspect) => {
      if (target.kind === 'student') return true;
      if (!target.evaluatorRole) return false;
      return (
        getAspectEligibleIndicatorCount(
          target.evaluatorRole,
          aspect.id,
          state.evaluatorWeights
        ) > 0
      );
    }).map((aspect) => aspect.id);

    const existingAssignment = getActiveAssignment(target.assignedAspectIds);
    setEditingTarget(target);
    setDraftAspectIds(
      existingAssignment
        ? existingAssignment.filter((id) => eligibleAspectIds.includes(id))
        : eligibleAspectIds
    );
    setFormError('');
  };

  const toggleAspect = (aspectId: string) => {
    setDraftAspectIds((prev) =>
      prev.includes(aspectId)
        ? prev.filter((id) => id !== aspectId)
        : [...prev, aspectId]
    );
  };

  const handleSelectAll = () => {
    setDraftAspectIds(selectableAspectIds);
  };

  const handleSubmit = async () => {
    if (!editingTarget || isSaving) return;
    if (selectedCount === 0) {
      setFormError('Pilih minimal satu aspek untuk ditugaskan.');
      return;
    }
    setIsSaving(true);
    try {
      const result =
        editingTarget.kind === 'account'
          ? await assignAccountAspects(editingTarget.id, draftAspectIds)
          : await assignStudentAspects(editingTarget.id, draftAspectIds);
      if (!result.ok) {
        setFormError(result.error ?? 'Penugasan gagal disimpan.');
        return;
      }
      const targetName = editingTarget.name;
      setFormError('');
      showNotice({
        tone: 'success',
        text: `Tugas ${selectedCount} aspek untuk ${targetName} berhasil disimpan dan tersinkron ke Firebase.`,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const renderTargetRow = (target: AssignmentTarget) => {
    const isAccount = target.kind === 'account';
    const activeAssignment = getActiveAssignment(target.assignedAspectIds);
    const selected =
      editingTarget?.kind === target.kind && editingTarget.id === target.id;
    return (
      <button
        key={`${target.kind}-${target.id}`}
        type="button"
        onClick={() => openAssignment(target)}
        aria-pressed={selected}
        className={`w-full rounded-xl border p-3 text-left transition-colors ${
          selected
            ? 'border-[#1d63f5] bg-sky-50 ring-2 ring-sky-100'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
        }`}
      >
        <div className="flex items-start gap-3">
          {isAccount ? (
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white font-display font-extrabold text-sm shadow-xs ${
                target.role === 'orang_tua'
                  ? 'bg-gradient-to-br from-[#f59e0b] to-[#d97706]'
                  : target.role === 'guru_bk'
                  ? 'bg-gradient-to-br from-[#ec4899] to-[#be185d]'
                  : 'bg-gradient-to-br from-[#2563eb] to-[#4f46e5]'
              }`}
            >
              {target.name
                .split(' ')
                .slice(0, 2)
                .map((part) => part[0])
                .join('')
                .toUpperCase()}
            </div>
          ) : (
            <StudentAvatar
              src={target.avatarUrl ?? ''}
              name={target.name}
              sizeClass="w-11 h-11"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold text-slate-900">
              {target.name}
            </div>
            <div className="truncate text-[10px] text-slate-500">
              {target.subtitle}
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="truncate text-[10px] font-semibold text-slate-600">
                {target.roleLabel}
              </span>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                  activeAssignment
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {activeAssignment
                  ? `${activeAssignment.length}/${MASTER_ASPECTS.length} aspek`
                  : 'Semua aspek'}
              </span>
            </div>
          </div>
        </div>
      </button>
    );
  };

  const visibleTargets =
    tab === 'teachers'
      ? visibleTeacherTargets
      : tab === 'parents'
      ? visibleParentTargets
      : visibleStudents;

  const searchPlaceholder =
    tab === 'students'
      ? 'Cari nama siswa, kelas, atau NIS...'
      : tab === 'parents'
      ? 'Cari nama, email, atau peran orang tua...'
      : 'Cari nama, email, atau peran guru...';

  useEffect(() => {
    if (editingTarget) return;
    const firstTarget = visibleTargets[0];
    if (firstTarget) openAssignment(firstTarget);
  }, [editingTarget, visibleTargets]);

  return (
    <div className="flex min-h-full flex-col gap-3 lg:h-full">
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

      <section className="surface-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0d1636] to-[#4f46e5] text-white flex items-center justify-center shrink-0 shadow-sm">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-display font-extrabold text-[#0d1636]">
                Penugasan Penilaian
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
                Tentukan aspek yang menjadi tugas setiap akun. Setelah
                ditugaskan, akun hanya dapat menilai aspek tersebut dan tidak
                dapat melihat penugasan akun lain.
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
            <LockKeyhole className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold">
              Hanya Admin yang melihat semua penugasan
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {[
            {
              label: 'Akun Pendidik',
              value: stats.teachers,
              className: 'bg-indigo-50 text-indigo-900 border-indigo-200',
            },
            {
              label: 'Akun Orang Tua',
              value: stats.parents,
              className: 'bg-amber-50 text-amber-900 border-amber-200',
            },
            {
              label: 'Akun Siswa',
              value: stats.students,
              className: 'bg-emerald-50 text-emerald-900 border-emerald-200',
            },
            {
              label: 'Sudah Ditugaskan',
              value: stats.assigned,
              className: 'bg-sky-50 text-sky-900 border-sky-200',
            },
            {
              label: 'Belum Ditugaskan',
              value: stats.unassigned,
              className: 'bg-slate-50 text-slate-700 border-slate-200',
            },
          ].map((item) => (
            <div
              key={item.label}
              className={`rounded-xl border px-3 py-2 ${item.className}`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wide opacity-70">
                {item.label}
              </div>
              <div className="mt-0.5 text-xl font-display font-extrabold tabular-nums">
                {item.value}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-lg bg-sky-50 border border-sky-200 px-3 py-2 text-[11px] text-sky-900 flex items-start gap-2">
          <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <p>
            Penugasan bekerja bersama bobot penilai. Aspek tanpa indikator
            berbobot untuk peran tersebut tidak dapat dipilih. Akun siswa
            memakai tugas ini untuk kartu refleksi diri (0%).
          </p>
        </div>
      </section>

      <section className="surface-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => changeTab('teachers')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                tab === 'teachers'
                  ? 'bg-[#0d1636] text-white border-[#0d1636]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Guru ({teacherTargets.length})
            </button>
            <button
              type="button"
              onClick={() => changeTab('parents')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                tab === 'parents'
                  ? 'bg-[#0d1636] text-white border-[#0d1636]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <HeartHandshake className="w-4 h-4" />
              Orang Tua ({parentTargets.length})
            </button>
            <button
              type="button"
              onClick={() => changeTab('students')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                tab === 'students'
                  ? 'bg-[#0d1636] text-white border-[#0d1636]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Users className="w-4 h-4" />
              Murid ({studentTargets.length})
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setEditingTarget(null);
                setDraftAspectIds([]);
                setFormError('');
              }}
              placeholder={searchPlaceholder}
              aria-label="Cari akun atau siswa"
              className="w-full sm:w-64 pl-9 pr-3 py-1.5 text-[11px] bg-[#f8faff] border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
            />
          </div>
        </div>

        <div className="mt-3 grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[minmax(15rem,0.8fr)_minmax(0,2fr)] lg:items-stretch">
          <section className="flex min-h-0 min-w-0 flex-col rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-slate-800">Daftar Akun</h2>
              <span className="text-[10px] font-semibold text-slate-500">
                {visibleTargets.length} akun
              </span>
            </div>
            {visibleTargets.length === 0 ? (
              <div className="rounded-lg bg-white py-8 text-center text-xs text-slate-500">
                Tidak ada akun yang cocok.
              </div>
            ) : (
              <div className="scroll-thin max-h-[60vh] space-y-2 overflow-y-auto pr-1 lg:max-h-none lg:min-h-0 lg:flex-1">
                {visibleTargets.map(renderTargetRow)}
              </div>
            )}
          </section>

          <section className="flex min-h-0 min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            {editingTarget ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {editingTarget.kind === 'student' ? (
                      <StudentAvatar
                        src={editingTarget.avatarUrl ?? ''}
                        name={editingTarget.name}
                        sizeClass="w-9 h-9"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white">
                        {editingTarget.name
                          .split(' ')
                          .slice(0, 2)
                          .map((part) => part[0])
                          .join('')
                          .toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-bold text-slate-900">
                        {editingTarget.name}
                      </h2>
                      <p className="truncate text-[10px] text-slate-500">
                        {editingTarget.subtitle} · {editingTarget.roleLabel}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-sky-50 px-2 py-1 text-[10px] font-bold text-sky-800">
                    {selectedCount}/{selectableAspectIds.length} aspek dipilih
                  </span>
                </div>

                {formError && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-slate-600">
                    Centang aspek yang menjadi tugas akun ini.
                  </p>
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    disabled={selectableAspectIds.length === 0}
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[10px] font-bold text-[#1d63f5] transition-colors hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ListChecks className="h-3.5 w-3.5" />
                    Pilih Semua
                  </button>
                </div>

                {selectableAspectIds.length === 0 && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[10px] text-amber-800">
                    Belum ada aspek dengan bobot aktif yang dapat ditugaskan
                    untuk akun ini.
                  </p>
                )}

                <div className="scroll-thin mt-2 max-h-[60vh] overflow-y-auto pr-1 lg:max-h-none lg:min-h-0 lg:flex-1">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3">
                    {aspectOptions.map(({ aspect, count, disabled }) => {
                      const checked = draftAspectIds.includes(aspect.id);
                      return (
                        <label
                          key={aspect.id}
                          className={`flex min-w-0 items-start gap-2 rounded-lg border p-2 text-[11px] transition-colors ${
                            disabled
                              ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                              : checked
                              ? 'cursor-pointer border-emerald-300 bg-emerald-50 text-emerald-950'
                              : 'cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggleAspect(aspect.id)}
                            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 disabled:opacity-40"
                          />
                          <span className="min-w-0">
                            <span className="flex items-center gap-1">
                              <span className="font-mono text-[9px] font-bold opacity-70">
                                {String(aspect.order).padStart(2, '0')}
                              </span>
                              <span className="truncate font-bold">
                                {aspect.name}
                              </span>
                            </span>
                            <span className="mt-0.5 block truncate text-[10px] opacity-75">
                              {aspect.childFriendlyName}
                            </span>
                            <span className="mt-0.5 block text-[9px] font-semibold opacity-70">
                              {disabled
                                ? 'Tidak ada indikator berbobot'
                                : `${count} indikator`}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <p className="text-[10px] text-slate-500">
                    Perubahan langsung berlaku setelah disimpan.
                  </p>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={selectableAspectIds.length === 0 || isSaving}
                    className="btn-sheen inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#16b864] to-[#0d9448] px-4 py-2 text-[11px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {isSaving ? 'Menyimpan ke Firebase…' : 'Simpan Penugasan'}
                  </button>
                </div>
              </>
            ) : (
              <div className="flex min-h-52 flex-col items-center justify-center px-4 text-center">
                <ClipboardList className="h-8 w-8 text-slate-300" />
                <h2 className="mt-2 text-sm font-bold text-slate-800">
                  Pilih akun untuk mengatur penugasan
                </h2>
                <p className="mt-1 max-w-xs text-[11px] text-slate-500">
                  Pilih akun dari daftar di sisi kiri. Checklist 9 aspek akan
                  tampil di sini.
                </p>
              </div>
            )}
          </section>
        </div>
      </section>
    </div>
  );
};
