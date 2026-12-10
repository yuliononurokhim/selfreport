import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  HeartHandshake,
  ListChecks,
  LockKeyhole,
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

const ASSIGNMENT_ASPECT_NAMES = new Map(
  MASTER_ASPECTS.map((aspect) => [aspect.id, aspect])
);

const matchesQuery = (target: AssignmentTarget, query: string): boolean => {
  if (!query) return true;
  const haystack = `${target.name} ${target.subtitle} ${target.roleLabel}`.toLowerCase();
  return haystack.includes(query);
};

const getTargetKey = (target: AssignmentTarget): string =>
  `${target.kind}:${target.id}`;

export const AdminAssignmentsView: React.FC = () => {
  const {
    state,
    assignAccountAspects,
    assignStudentAspects,
    clearAccountAspectAssignment,
    clearStudentAspectAssignment,
  } = useAppState();

  const [tab, setTab] = useState<'teachers' | 'parents' | 'students'>(
    'teachers'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTargetKey, setSelectedTargetKey] = useState<string | null>(
    null
  );
  const [draftAspectIds, setDraftAspectIds] = useState<string[]>([]);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);

  const showNotice = (next: Notice) => {
    setNotice(next);
    window.setTimeout(() => setNotice(null), 4200);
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
        subtitle: `Kelas ${student.className} · NIS ${student.nis}`,
        roleLabel: `Siswa Kelas ${student.className}`,
        assignedAspectIds: student.assignedAspectIds,
        avatarUrl: student.avatarUrl,
      })),
    [state.students]
  );

  const query = searchTerm.trim().toLowerCase();
  const teacherTargets = useMemo(
    () => accountTargets.filter((target) => target.role?.startsWith('guru_')),
    [accountTargets]
  );
  const parentTargets = useMemo(
    () => accountTargets.filter((target) => target.role === 'orang_tua'),
    [accountTargets]
  );
  const visibleTeachers = useMemo(
    () => teacherTargets.filter((target) => matchesQuery(target, query)),
    [teacherTargets, query]
  );
  const visibleParents = useMemo(
    () => parentTargets.filter((target) => matchesQuery(target, query)),
    [parentTargets, query]
  );
  const visibleStudents = useMemo(
    () => studentTargets.filter((target) => matchesQuery(target, query)),
    [studentTargets, query]
  );
  const visibleTargets = useMemo(
    () =>
      tab === 'teachers'
        ? visibleTeachers
        : tab === 'parents'
        ? visibleParents
        : visibleStudents,
    [tab, visibleParents, visibleStudents, visibleTeachers]
  );
  const selectedTarget =
    visibleTargets.find(
      (target) => getTargetKey(target) === selectedTargetKey
    ) ?? null;

  useEffect(() => {
    if (selectedTarget) return;
    const firstTarget = visibleTargets[0] ?? null;
    const nextKey = firstTarget ? getTargetKey(firstTarget) : null;
    if (selectedTargetKey !== nextKey) setSelectedTargetKey(nextKey);
  }, [selectedTarget, selectedTargetKey, visibleTargets]);

  const stats = useMemo(() => {
    const allTargets = [...accountTargets, ...studentTargets];
    const assigned = allTargets.filter((target) =>
      hasActiveAssignment(target.assignedAspectIds)
    ).length;
    return {
      totalAccounts: accountTargets.length,
      teachers: teacherTargets.length,
      parents: parentTargets.length,
      students: studentTargets.length,
      assigned,
      unassigned: allTargets.length - assigned,
    };
  }, [accountTargets, parentTargets, studentTargets, teacherTargets]);

  const aspectOptions = useMemo(() => {
    if (!selectedTarget) return [];
    if (selectedTarget.kind === 'student') {
      return MASTER_ASPECTS.map((aspect) => ({
        aspect,
        count: aspect.indicators.length,
        disabled: false,
      }));
    }
    const evaluatorRole = selectedTarget.evaluatorRole;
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
  }, [selectedTarget, state.evaluatorWeights]);

  const selectableAspectIds = useMemo(
    () =>
      aspectOptions
        .filter((option) => !option.disabled)
        .map((option) => option.aspect.id),
    [aspectOptions]
  );

  const selectedCount = draftAspectIds.filter((id) =>
    selectableAspectIds.includes(id)
  ).length;

  useEffect(() => {
    if (!selectedTarget) {
      setDraftAspectIds([]);
      setFormError('');
      return;
    }
    const existingAssignment = getActiveAssignment(
      selectedTarget.assignedAspectIds
    );
    setDraftAspectIds(
      existingAssignment
        ? existingAssignment.filter((id) => selectableAspectIds.includes(id))
        : selectableAspectIds
    );
    setFormError('');
  }, [selectableAspectIds, selectedTarget]);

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

  const handleSubmit = () => {
    if (!editingTarget) return;
    if (selectedCount === 0) {
      setFormError('Pilih minimal satu aspek untuk ditugaskan.');
      return;
    }
    const result =
      editingTarget.kind === 'account'
        ? assignAccountAspects(editingTarget.id, draftAspectIds)
        : assignStudentAspects(editingTarget.id, draftAspectIds);
    if (!result.ok) {
      setFormError(result.error ?? 'Penugasan gagal disimpan.');
      return;
    }
    const targetName = editingTarget.name;
    closeAssignment();
    showNotice({
      tone: 'success',
      text: `Tugas ${selectedCount} aspek untuk ${targetName} berhasil disimpan.`,
    });
  };

  const renderAspectChips = (target: AssignmentTarget) => {
    const activeAssignment = getActiveAssignment(target.assignedAspectIds);
    if (!activeAssignment) {
      return (
        <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Belum ditugaskan. Semua aspek yang sesuai bobot peran masih terbuka
            untuk dinilai.
          </span>
        </div>
      );
    }
    return (
      <div className="flex flex-wrap gap-1.5">
        {activeAssignment.map((aspectId) => {
          const aspect = ASSIGNMENT_ASPECT_NAMES.get(aspectId);
          if (!aspect) return null;
          return (
            <span
              key={aspectId}
              className="px-2 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[10px] font-bold text-sky-800"
            >
              {aspect.order}. {aspect.name}
            </span>
          );
        })}
      </div>
    );
  };

  const renderTargetCard = (target: AssignmentTarget) => {
    const isAccount = target.kind === 'account';
    const active = hasActiveAssignment(target.assignedAspectIds);
    return (
      <motion.div
        key={`${target.kind}-${target.id}`}
        layout
        className="surface-card p-5 flex flex-col gap-3.5"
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
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                {target.name}
              </h3>
              {active && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold">
                  DITUGASKAN
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {target.subtitle}
            </p>
            <span
              className={`mt-1 inline-flex px-2 py-0.5 rounded-lg border text-[10px] font-bold ${
                isAccount
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              {target.roleLabel}
            </span>
          </div>
        </div>

        <div className="flex-1 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Aspek yang dinilai
          </div>
          {renderAspectChips(target)}
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-500">
            {active
              ? `${target.assignedAspectIds?.length} dari ${MASTER_ASPECTS.length} aspek`
              : 'Semua aspek'}
          </span>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => openAssignment(target)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-[#1d63f5] bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors cursor-pointer"
          >
            <ListChecks className="w-3.5 h-3.5" />
            Atur Tugas
          </motion.button>
        </div>
      </motion.div>
    );
  };

  const visibleTargets =
    tab === 'teachers'
      ? visibleTeachers
      : tab === 'parents'
      ? visibleParents
      : visibleStudents;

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
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0d1636] to-[#4f46e5] text-white flex items-center justify-center shrink-0 shadow-sm">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-display font-extrabold text-[#0d1636]">
                Penugasan Penilaian
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
                Tentukan aspek yang menjadi tugas setiap akun. Setelah
                ditugaskan, akun hanya dapat menilai aspek tersebut dan tidak
                dapat melihat penugasan akun lain.
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800">
            <LockKeyhole className="w-4 h-4" />
            <span className="text-[11px] font-bold">
              Hanya Admin yang melihat semua penugasan
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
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

        <div className="mt-4 rounded-xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs text-sky-900 flex items-start gap-2">
          <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Penugasan bekerja bersama bobot penilai. Aspek tanpa indikator
            berbobot untuk peran tersebut tidak dapat dipilih. Akun siswa
            memakai tugas ini untuk kartu refleksi diri (0%).
          </p>
        </div>
      </section>

      <section className="surface-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('teachers')}
              aria-pressed={tab === 'teachers'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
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
              onClick={() => setTab('parents')}
              aria-pressed={tab === 'parents'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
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
              onClick={() => setTab('students')}
              aria-pressed={tab === 'students'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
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
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder={
                tab === 'students'
                  ? 'Cari nama murid, kelas, atau NIS...'
                  : 'Cari nama, email, atau peran...'
              }
              aria-label="Cari akun atau siswa"
              className="w-full sm:w-72 pl-9 pr-3 py-2 text-xs bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
            />
          </div>
        </div>

        {visibleTargets.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <ClipboardList className="w-6 h-6" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-800">
              Tidak ada data yang cocok
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Ubah kata kunci atau pilih tab lain.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleTargets.map((target) => renderTargetCard(target))}
          </div>
        )}
      </section>

      <ModalDialog
        open={Boolean(editingTarget)}
        onClose={closeAssignment}
        title="Atur Tugas Penilaian"
        subtitle={
          editingTarget
            ? `${editingTarget.name} · ${editingTarget.roleLabel}`
            : undefined
        }
        icon={<ClipboardList className="w-5 h-5" />}
        tone="navy"
        size="lg"
        footer={
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={closeAssignment}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Batal
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={handleSubmit}
              className="btn-sheen px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl cursor-pointer"
            >
              Simpan Penugasan
            </motion.button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="flex items-start gap-2 px-3.5 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-3 text-xs text-sky-900">
            Pilih aspek yang menjadi tanggung jawab akun ini. Akun hanya melihat
            dan menilai aspek yang dipilih, sedangkan penugasan akun lain tetap
            tersembunyi.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">
              {selectedCount} dari {selectableAspectIds.length} aspek dipilih
            </span>
            <button
              type="button"
              onClick={handleSelectAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-[#1d63f5] bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors cursor-pointer"
            >
              <ListChecks className="w-3.5 h-3.5" />
              Pilih Semua Aspek
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {aspectOptions.map(({ aspect, count, disabled }) => {
              const checked = draftAspectIds.includes(aspect.id);
              return (
                <label
                  key={aspect.id}
                  className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs transition-colors ${
                    disabled
                      ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                      : checked
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950 cursor-pointer'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 cursor-pointer'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={() => toggleAspect(aspect.id)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 disabled:opacity-40"
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold opacity-70">
                        {String(aspect.order).padStart(2, '0')}
                      </span>
                      <span className="font-bold truncate">{aspect.name}</span>
                    </span>
                    <span className="mt-0.5 block text-[11px] opacity-75">
                      {aspect.childFriendlyName}
                    </span>
                    <span className="mt-1 block text-[10px] font-semibold opacity-70">
                      {disabled
                        ? 'Tidak ada indikator berbobot untuk peran ini'
                        : `${count} indikator`}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-3 text-[11px] text-amber-900 flex items-start gap-2">
            <HeartHandshake className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              Perubahan tugas langsung berlaku pada akun tersebut. Jika akun
              sedang aktif, menu Input Penilaian akan menyesuaikan diri tanpa
              perlu logout.
            </p>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};
