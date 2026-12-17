import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  FileSpreadsheet,
  FolderPlus,
  Archive,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { MASTER_ASPECTS } from '../../data/seedData';
import { Student } from '../../types/slc';
import { normalizeClassName } from '../../utils/excelImport';
import { formatDisplayScore } from '../../utils/scoreDisplay';
import { getDefaultStudentAvatar } from '../../utils/studentAvatar';
import { ExcelImportModal, ExcelImportSummary } from '../ExcelImportModal';
import { ConfirmDialog, ModalDialog } from '../ModalDialog';
import {
  AnimatedSegmentedTabs,
  SNAPPY_EASE,
  SPRING_TACTILE,
} from '../MotionPrimitives';
import { StudentAvatar } from '../StudentAvatar';

export const StudentsView: React.FC = () => {
  const {
    state,
    availableClasses,
    activeHomeroomClass,
    setActiveHomeroomClass,
    scopedStudents,
    activeChild,
    activePeriod,
    switchActiveChild,
    updateStudentPin,
    updateStudent,
    archiveStudent,
    restoreStudent,
    deleteStudentPermanently,
    addStudent,
    addClassName,
    deleteClassName,
    computeStudentWeightedScore,
    computeAspectAverage,
  } = useAppState();

  const role = state.session?.role ?? 'guru_kelas';
  const canManageStudents = role === 'admin' || role === 'guru_kelas';
  const isParent = role === 'orang_tua';
  const isGuruKelas = role === 'guru_kelas';

  const [classFilter, setClassFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    activeChild?.id ?? scopedStudents[0]?.id ?? ''
  );
  const [editingPinValue, setEditingPinValue] = useState<string>('');
  const [pinModalOpen, setPinModalOpen] = useState<boolean>(false);
  const [pinSavedNotice, setPinSavedNotice] = useState<boolean>(false);

  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>('');
  const [newNickname, setNewNickname] = useState<string>('');
  const [newClass, setNewClass] = useState<string>(
    isGuruKelas ? activeHomeroomClass : availableClasses[0] ?? '4A'
  );
  const [customNewClass, setCustomNewClass] = useState<string>('');
  const [useCustomClassInput, setUseCustomClassInput] = useState<boolean>(false);
  const [newPin, setNewPin] = useState<string>('1234');
  const [newHobby, setNewHobby] = useState<string>('');
  const [newGender, setNewGender] = useState<'L' | 'P'>('L');

  const [showAddClassModal, setShowAddClassModal] = useState<boolean>(false);
  const [newClassInput, setNewClassInput] = useState<string>('');
  const [showExcelModal, setShowExcelModal] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<string>('');
  const [editStudentOpen, setEditStudentOpen] = useState(false);
  const [editStudentDraft, setEditStudentDraft] = useState({
    nis: '',
    name: '',
    nickname: '',
    className: '',
    gender: 'L' as Student['gender'],
    hobby: '',
    quote: '',
  });
  const [archiveTarget, setArchiveTarget] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [classDeleteTarget, setClassDeleteTarget] = useState<string | null>(null);

  const activeStudentCount = state.students.filter(
    (student) => !student.archivedAt
  ).length;
  const archivedStudents = state.students.filter(
    (student) =>
      Boolean(student.archivedAt) &&
      ((role === 'admin' &&
        (classFilter === 'all' || student.className === classFilter)) ||
        (role === 'guru_kelas' &&
          student.className === activeHomeroomClass))
  );

  const scopedClassList = useMemo(() => {
    if (isGuruKelas) return [activeHomeroomClass];
    const fromScoped = scopedStudents.map((s) => s.className);
    const merged = role === 'admin' || role.startsWith('guru_')
      ? Array.from(new Set([...availableClasses, ...fromScoped]))
      : Array.from(new Set(fromScoped));
    return merged.sort((a, b) =>
      a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' })
    );
  }, [isGuruKelas, activeHomeroomClass, scopedStudents, role, availableClasses]);

  useEffect(() => {
    if (classFilter !== 'all' && !availableClasses.includes(classFilter)) {
      setClassFilter('all');
    }
  }, [availableClasses, classFilter]);

  useEffect(() => {
    if (!availableClasses.includes(newClass)) {
      setNewClass(isGuruKelas ? activeHomeroomClass : availableClasses[0] ?? '4A');
    }
  }, [availableClasses, newClass, isGuruKelas, activeHomeroomClass]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedStudents.filter((s) => {
      if (classFilter !== 'all' && s.className !== classFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.nickname.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q)
      );
    });
  }, [scopedStudents, classFilter, searchTerm]);

  const selectedStudent: Student | null = useMemo(() => {
    if (isParent && activeChild) return activeChild;
    return (
      filteredStudents.find((s) => s.id === selectedStudentId) ??
      scopedStudents.find((s) => s.id === selectedStudentId) ??
      filteredStudents[0] ??
      null
    );
  }, [isParent, activeChild, filteredStudents, scopedStudents, selectedStudentId]);

  useEffect(() => {
    if (selectedStudent) {
      setEditingPinValue(selectedStudent.pin);
    }
  }, [selectedStudent?.id, selectedStudent?.pin]);

  const showTemporaryNotice = (message: string) => {
    setActionNotice(message);
    setTimeout(() => setActionNotice(''), 4500);
  };

  const handleSelectStudent = (student: Student) => {
    setSelectedStudentId(student.id);
    setEditingPinValue(student.pin);
    setPinSavedNotice(false);
    if (isParent) {
      switchActiveChild(student.id);
    }
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    const clean = editingPinValue.replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) return;
    const result = updateStudentPin(selectedStudent.id, clean);
    if (!result.ok) {
      showTemporaryNotice(result.error ?? 'PIN gagal diperbarui.');
      return;
    }
    setPinModalOpen(false);
    setPinSavedNotice(true);
    setTimeout(() => setPinSavedNotice(false), 2500);
  };

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const targetClass = normalizeClassName(
      useCustomClassInput ? customNewClass : newClass
    );
    if (!targetClass) return;

    const cleanPin = newPin.replace(/\D/g, '').slice(0, 4).padEnd(4, '0');
    const avatarUrl = getDefaultStudentAvatar(newGender, state.students.length);
    const created = addStudent({
      nis: `2026${String(state.students.length + 101)}`,
      name: newName.trim(),
      nickname: newNickname.trim() || newName.trim().split(' ')[0],
      className: targetClass,
      gender: newGender,
      avatarUrl,
      pin: cleanPin,
      hobby: newHobby.trim() || 'Membaca dan bereksplorasi',
      quote: `Siap belajar dan bertumbuh di Kelas ${targetClass}!`,
    });
    if (isGuruKelas && targetClass !== activeHomeroomClass) {
      setActiveHomeroomClass(targetClass);
    }
    setSelectedStudentId(created.id);
    setEditingPinValue(created.pin);
    setNewName('');
    setNewNickname('');
    setNewHobby('');
    setCustomNewClass('');
    setUseCustomClassInput(false);
    setShowAddForm(false);
    showTemporaryNotice(
      `Siswa "${created.name}" berhasil ditambahkan ke Kelas ${created.className}.`
    );
  };

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    const created = addClassName(newClassInput);
    if (!created) return;
    setNewClassInput('');
    setShowAddClassModal(false);
    setNewClass(created);
    if (isGuruKelas) {
      setActiveHomeroomClass(created);
    } else {
      setClassFilter(created);
    }
    showTemporaryNotice(
      `Kelas ${created} berhasil ditambahkan dan langsung tersedia di seluruh aplikasi.`
    );
  };

  const handleExcelImported = (summary: ExcelImportSummary) => {
    if (!isGuruKelas && summary.primaryImportedClass && summary.mode === 'replace') {
      setClassFilter('all');
    }
    showTemporaryNotice(
      `Impor Excel berhasil: ${summary.addedStudents} siswa baru, ${summary.updatedStudents} diperbarui, dan ${summary.totalClasses} kelas aktif langsung disesuaikan.`
    );
  };

  const openStudentEditor = (student: Student) => {
    setEditStudentDraft({
      nis: student.nis,
      name: student.name,
      nickname: student.nickname,
      className: student.className,
      gender: student.gender,
      hobby: student.hobby,
      quote: student.quote,
    });
    setEditStudentOpen(true);
  };

  const handleUpdateStudent = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedStudent) return;
    const result = updateStudent(selectedStudent.id, editStudentDraft);
    if (result.error) {
      showTemporaryNotice(result.error);
      return;
    }
    setEditStudentOpen(false);
    showTemporaryNotice(
      `Data ${result.student?.name ?? 'siswa'} berhasil diperbarui dan disinkronkan.`
    );
  };

  const handleArchiveStudent = () => {
    if (!archiveTarget) return;
    const result = archiveStudent(archiveTarget.id);
    if (!result.ok) {
      showTemporaryNotice(result.error ?? 'Siswa gagal diarsipkan.');
      return;
    }
    showTemporaryNotice(
      `${archiveTarget.name} diarsipkan. Riwayat penilaian tetap tersimpan.`
    );
  };

  const handleRestoreStudent = (student: Student) => {
    const result = restoreStudent(student.id);
    if (!result.ok) {
      showTemporaryNotice(result.error ?? 'Siswa gagal dipulihkan.');
      return;
    }
    showTemporaryNotice(`${student.name} berhasil dipulihkan ke daftar aktif.`);
  };

  const handleDeleteStudent = () => {
    if (!deleteTarget) return;
    const result = deleteStudentPermanently(deleteTarget.id);
    if (!result.ok) {
      showTemporaryNotice(result.error ?? 'Siswa gagal dihapus.');
      return;
    }
    setSelectedStudentId('');
    showTemporaryNotice(
      `${deleteTarget.name} dan data penilaiannya berhasil dihapus permanen.`
    );
    setDeleteTarget(null);
  };

  const handleDeleteClass = () => {
    if (!classDeleteTarget) return;
    const result = deleteClassName(classDeleteTarget);
    if (!result.ok) {
      showTemporaryNotice(result.error ?? 'Kelas gagal dihapus.');
      return;
    }
    setClassFilter('all');
    showTemporaryNotice(`Kelas ${classDeleteTarget} berhasil dihapus.`);
    setClassDeleteTarget(null);
  };

  const classFilterItems = [
    { id: 'all', label: 'Semua Kelas' },
    ...scopedClassList.map((cls) => ({ id: cls, label: `Kelas ${cls}` })),
  ];

  return (
    <div className="space-y-3">
      <AnimatePresence>
        {actionNotice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2.5 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs sm:text-sm font-semibold"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionNotice}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toolbar */}
      <section className="surface-card p-3 sm:p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nama, NIS, atau kelas..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#f4f7fe] border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              />
            </div>

            {!isGuruKelas && scopedClassList.length > 1 && (
              <AnimatedSegmentedTabs
                layoutId="students-class-filter"
                variant="navy"
                activeId={classFilter}
                onChange={setClassFilter}
                items={classFilterItems}
                className="max-w-full"
              />
            )}

            {isGuruKelas && availableClasses.length > 1 && (
              <AnimatedSegmentedTabs
                layoutId="guru-homeroom-class-switch"
                variant="emerald"
                activeId={activeHomeroomClass}
                onChange={setActiveHomeroomClass}
                items={availableClasses.map((cls) => ({
                  id: cls,
                  label: `Kelas ${cls}`,
                }))}
                className="max-w-full"
              />
            )}
          </div>

          {canManageStudents && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <motion.button
                type="button"
                whileHover={{ y: -1.5 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                onClick={() => setShowExcelModal(true)}
                className="btn-sheen inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-lg shadow-sm cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Upload / Template Excel</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1.5 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                onClick={() => setShowAddClassModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold text-[#1d63f5] bg-[#f4f7fe] hover:bg-sky-100/70 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <FolderPlus className="w-4 h-4" />
                <span>Tambah Kelas</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1.5 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                onClick={() => {
                  setNewClass(
                    isGuruKelas
                      ? activeHomeroomClass
                      : classFilter !== 'all'
                      ? classFilter
                      : availableClasses[0] ?? '4A'
                  );
                  setShowAddForm(true);
                }}
                className="btn-sheen inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-lg shadow-sm cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                <span>Tambah Siswa</span>
              </motion.button>
              {role === 'admin' && classFilter !== 'all' && (
                <button
                  type="button"
                  disabled={state.students.some(
                    (student) => student.className === classFilter
                  )}
                  onClick={() => setClassDeleteTarget(classFilter)}
                  title={
                    state.students.some(
                      (student) => student.className === classFilter
                    )
                      ? 'Pindahkan atau hapus semua siswa, termasuk siswa arsip, sebelum menghapus kelas.'
                      : `Hapus Kelas ${classFilter}`
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Hapus Kelas</span>
                </button>
              )}
            </div>
          )}
        </div>

        {canManageStudents && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600">
            <div>
              Kelas aktif saat ini:{' '}
              <span className="font-semibold text-[#0d1636]">
                {availableClasses.map((c) => `Kelas ${c}`).join(' · ')}
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              Total {activeStudentCount} siswa aktif di seluruh sekolah
            </span>
          </div>
        )}
        {role === 'admin' &&
          classFilter !== 'all' &&
          state.students.some((student) => student.className === classFilter) && (
            <p className="text-[11px] text-slate-500">
              Kelas hanya dapat dihapus setelah semua siswa aktif maupun arsip
              dipindahkan atau dihapus.
            </p>
          )}
      </section>

      {/* Modal Upload & Template Excel */}
      <ExcelImportModal
        open={canManageStudents && showExcelModal}
        onClose={() => setShowExcelModal(false)}
        onImported={handleExcelImported}
      />

      {/* Modal Tambah Nama Kelas */}
      <ModalDialog
        open={canManageStudents && showAddClassModal}
        onClose={() => setShowAddClassModal(false)}
        title="Tambah Nama Kelas Baru"
        subtitle="Nama kelas baru langsung muncul di filter siswa, login anak, dan penilaian guru"
        icon={<FolderPlus className="w-5 h-5" />}
        tone="blue"
        size="sm"
      >
        <form onSubmit={handleCreateClass} className="space-y-4">
          <div>
            <label
              htmlFor="new-class-name"
              className="block text-xs font-bold text-slate-700 mb-1.5"
            >
              Nama Kelas
            </label>
            <input
              id="new-class-name"
              type="text"
              required
              autoFocus
              value={newClassInput}
              onChange={(e) => setNewClassInput(e.target.value)}
              placeholder="Contoh: 5A, 3B, atau 1-Ibnu Sina"
              className="w-full px-3.5 py-2.5 text-sm font-semibold bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
            />
            <p className="mt-1.5 text-[11px] text-slate-500">
              Cukup tulis kode kelasnya saja (misal <span className="font-mono font-semibold">5A</span>), sistem otomatis menampilkannya sebagai &ldquo;Kelas 5A&rdquo;.
            </p>
          </div>
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowAddClassModal(false)}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl cursor-pointer"
            >
              Batal
            </button>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              className="btn-sheen inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Simpan Kelas</span>
            </motion.button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Tambah Siswa Baru */}
      <ModalDialog
        open={canManageStudents && showAddForm}
        onClose={() => setShowAddForm(false)}
        title="Tambah Data Siswa Baru"
        subtitle="Data siswa dan kelas tersimpan otomatis dan disinkronkan ke database realtime."
        icon={<UserPlus className="w-5 h-5" />}
        tone="blue"
        size="lg"
      >
        <form onSubmit={handleCreateStudent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Contoh: Zahra Alifa"
                className="w-full px-3.5 py-2 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Panggilan
              </label>
              <input
                type="text"
                value={newNickname}
                onChange={(e) => setNewNickname(e.target.value)}
                placeholder="Contoh: Zahra"
                className="w-full px-3.5 py-2 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Kelas
                </label>
                <button
                  type="button"
                  onClick={() => setUseCustomClassInput((prev) => !prev)}
                  className="text-[11px] font-bold text-[#1d63f5] hover:underline cursor-pointer"
                >
                  {useCustomClassInput ? 'Pilih dari Daftar' : '+ Ketik Kelas Baru'}
                </button>
              </div>
              {useCustomClassInput ? (
                <input
                  type="text"
                  required
                  value={customNewClass}
                  onChange={(e) => setCustomNewClass(e.target.value)}
                  placeholder="Contoh: 5A"
                  className="w-full px-3.5 py-2 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                />
              ) : (
                <select
                  value={newClass}
                  onChange={(e) => setNewClass(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
                >
                  {availableClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Kelas {cls}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jenis Kelamin &amp; PIN Login (4 Digit)
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={newGender}
                  onChange={(e) => setNewGender(e.target.value as 'L' | 'P')}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
                >
                  <option value="L">L</option>
                  <option value="P">P</option>
                </select>
                <input
                  type="text"
                  maxLength={4}
                  required
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="flex-1 px-3.5 py-2 text-sm font-mono bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Hobi / Minat
            </label>
            <input
              type="text"
              value={newHobby}
              onChange={(e) => setNewHobby(e.target.value)}
              placeholder="Contoh: Melukis & sains alam"
              className="w-full px-3.5 py-2 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
            />
          </div>
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Batal
            </button>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              className="btn-sheen inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Simpan Siswa</span>
            </motion.button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={canManageStudents && editStudentOpen && Boolean(selectedStudent)}
        onClose={() => setEditStudentOpen(false)}
        title={`Edit Data Siswa${selectedStudent ? ` — ${selectedStudent.name}` : ''}`}
        subtitle="Perubahan tersimpan otomatis ke perangkat lain."
        icon={<Pencil className="w-5 h-5" />}
        tone="blue"
        size="lg"
      >
        <form onSubmit={handleUpdateStudent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs font-semibold text-slate-700">
              NIS
              <input
                required
                value={editStudentDraft.nis}
                onChange={(event) =>
                  setEditStudentDraft((draft) => ({
                    ...draft,
                    nis: event.target.value,
                  }))
                }
                className="mt-1 block w-full px-3.5 py-2 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Nama Lengkap
              <input
                required
                value={editStudentDraft.name}
                onChange={(event) =>
                  setEditStudentDraft((draft) => ({
                    ...draft,
                    name: event.target.value,
                  }))
                }
                className="mt-1 block w-full px-3.5 py-2 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Nama Panggilan
              <input
                value={editStudentDraft.nickname}
                onChange={(event) =>
                  setEditStudentDraft((draft) => ({
                    ...draft,
                    nickname: event.target.value,
                  }))
                }
                className="mt-1 block w-full px-3.5 py-2 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Kelas
              <select
                value={editStudentDraft.className}
                disabled={isGuruKelas}
                onChange={(event) =>
                  setEditStudentDraft((draft) => ({
                    ...draft,
                    className: event.target.value,
                  }))
                }
                className="mt-1 block w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl disabled:bg-slate-100"
              >
                {availableClasses.map((className) => (
                  <option key={className} value={className}>
                    Kelas {className}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Jenis Kelamin
              <select
                value={editStudentDraft.gender}
                onChange={(event) =>
                  setEditStudentDraft((draft) => ({
                    ...draft,
                    gender: event.target.value as Student['gender'],
                  }))
                }
                className="mt-1 block w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Hobi / Minat
              <input
                value={editStudentDraft.hobby}
                onChange={(event) =>
                  setEditStudentDraft((draft) => ({
                    ...draft,
                    hobby: event.target.value,
                  }))
                }
                className="mt-1 block w-full px-3.5 py-2 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Motto
            <textarea
              value={editStudentDraft.quote}
              onChange={(event) =>
                setEditStudentDraft((draft) => ({
                  ...draft,
                  quote: event.target.value,
                }))
              }
              rows={2}
              className="mt-1 block w-full px-3.5 py-2 text-sm bg-[#f4f7fe] border border-slate-200 rounded-xl"
            />
          </label>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setEditStudentOpen(false)}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-xl"
            >
              Batal
            </button>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              className="btn-sheen px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl"
            >
              Simpan Perubahan
            </motion.button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={canManageStudents && Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchiveStudent}
        title="Arsipkan Siswa?"
        subtitle={archiveTarget?.name}
        description={
          <p>
            Siswa tidak lagi muncul di daftar aktif atau dapat login. Riwayat
            rapor, penilaian, dan tautan orang tua tetap tersimpan.
          </p>
        }
        confirmLabel="Arsipkan Siswa"
        tone="amber"
        icon={<Archive className="w-5 h-5" />}
      />

      <ConfirmDialog
        open={role === 'admin' && Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteStudent}
        title="Hapus Siswa Permanen?"
        subtitle={deleteTarget?.name}
        description={
          <p>
            Data siswa beserta seluruh riwayat penilaian dan tautan akun orang
            tua yang tidak lagi memiliki anak tertaut akan dihapus permanen.
            Tindakan ini tidak dapat dibatalkan.
          </p>
        }
        confirmLabel="Hapus Permanen"
        tone="rose"
        icon={<Trash2 className="w-5 h-5" />}
      />

      <ConfirmDialog
        open={role === 'admin' && Boolean(classDeleteTarget)}
        onClose={() => setClassDeleteTarget(null)}
        onConfirm={handleDeleteClass}
        title="Hapus Kelas?"
        subtitle={classDeleteTarget ? `Kelas ${classDeleteTarget}` : undefined}
        description={
          <p>
            Kelas hanya dapat dihapus jika tidak memiliki siswa aktif maupun
            arsip. Nama kelas akan dihapus dari daftar sekolah.
          </p>
        }
        confirmLabel="Hapus Kelas"
        tone="rose"
        icon={<Trash2 className="w-5 h-5" />}
      />

      {/* Main Master-Detail Layout */}
      <div className="grid grid-cols-1 gap-3 lg:h-[calc(100vh-210px)] lg:min-h-[520px] lg:grid-cols-12 lg:gap-4">
        <section className="surface-card flex min-h-0 flex-col overflow-hidden lg:col-span-4 xl:col-span-4">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-500">
            <span>Daftar Siswa ({filteredStudents.length})</span>
            <span>Indeks Bobot</span>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Tidak ada siswa ditemukan.
            </div>
          ) : (
            <div className="scroll-thin space-y-1 p-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
              {filteredStudents.map((student) => {
                const isSelected = selectedStudent?.id === student.id;
                const score = computeStudentWeightedScore(student.id);
                return (
                  <motion.button
                    key={student.id}
                    type="button"
                    whileHover={{ x: 3 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSelectStudent(student)}
                    className={`w-full text-left p-2 rounded-lg border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#eef4ff] to-white border-[#1d63f5]/45 shadow-xs'
                        : 'bg-white border-transparent hover:bg-[#f4f7fe] hover:border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <StudentAvatar
                        src={student.avatarUrl}
                        name={student.name}
                        sizeClass="w-9 h-9 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {student.name}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          Kelas {student.className} · NIS {student.nis}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-mono text-[11px] font-bold text-[#1d63f5] tabular-nums">
                        {formatDisplayScore(score) !== '—' ? formatDisplayScore(score) : 'Baru'}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}

          {canManageStudents && archivedStudents.length > 0 && (
            <section className="shrink-0 border-t border-slate-100 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-display font-bold text-[#0d1636]">
                  Arsip Siswa ({archivedStudents.length})
                </h3>
                <p className="text-[9px] text-slate-500 text-right">
                  Penilaian tetap tersimpan; siswa arsip tidak dapat login.
                </p>
              </div>
              <div className="scroll-thin max-h-32 divide-y divide-slate-100 overflow-y-auto">
                {archivedStudents.map((student) => (
                  <div
                    key={student.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-800">
                        {student.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        Kelas {student.className} · NIS {student.nis} · Diarsipkan{' '}
                        {new Date(student.archivedAt ?? '').toLocaleDateString('id-ID')}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRestoreStudent(student)}
                        className="px-3 py-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg"
                      >
                        Pulihkan
                      </button>
                      {role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(student)}
                          aria-label={`Hapus permanen ${student.name}`}
                          title={`Hapus permanen ${student.name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </section>

        {/* Student Detail Panel */}
        <section className="surface-card min-h-0 lg:col-span-8">
          <div className="scroll-thin p-4 lg:h-full lg:overflow-y-auto">
            {selectedStudent ? (
            <motion.div
              key={selectedStudent.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: SNAPPY_EASE }}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <StudentAvatar
                    src={selectedStudent.avatarUrl}
                    name={selectedStudent.name}
                    sizeClass="w-12 h-12 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-[#1d63f5] truncate">
                      Kelas {selectedStudent.className} · NIS {selectedStudent.nis}
                    </div>
                    <h3 className="text-base font-display font-bold text-[#0d1636] mt-0.5 truncate">
                      {selectedStudent.name}
                    </h3>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Hobi: {selectedStudent.hobby}
                    </p>
                  </div>
                </div>

                <div className="px-2.5 py-1.5 rounded-lg bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white text-right shadow-sm shrink-0">
                  <div className="text-[10px] text-white/85">
                    Indeks Terbobot ({activePeriod.label})
                  </div>
                  <div className="text-base font-mono font-bold tabular-nums">
                    {formatDisplayScore(computeStudentWeightedScore(selectedStudent.id))} / 100
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#f4f7fe] border border-slate-200/70">
                <div className="text-[10px] font-semibold text-slate-500">
                  Motto &amp; Suara Siswa
                </div>
                <p className="mt-0.5 text-xs text-slate-800 italic">
                  &ldquo;{selectedStudent.quote}&rdquo;
                </p>
              </div>

              {canManageStudents && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openStudentEditor(selectedStudent)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold text-[#1d63f5] bg-white hover:bg-sky-50 border border-sky-200 rounded-xl cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit Siswa
                  </button>
                  <button
                    type="button"
                    onClick={() => setArchiveTarget(selectedStudent)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    Arsipkan
                  </button>
                  {role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(selectedStudent)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus Permanen
                    </button>
                  )}
                </div>
              )}

              {canManageStudents && (
                <div className="p-3 rounded-lg border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#f4f7fe] text-[#1d63f5] flex items-center justify-center shrink-0">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        PIN Login Siswa (4 Digit)
                      </div>
                      <div className="text-xs text-slate-500">
                        PIN Aktif: <span className="font-mono font-semibold text-slate-800">{selectedStudent.pin}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    {pinSavedNotice && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <Check className="w-3.5 h-3.5" />
                        <span>Tersimpan</span>
                      </span>
                    )}
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        setEditingPinValue(selectedStudent.pin);
                        setPinModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl cursor-pointer shadow-xs"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Ubah PIN</span>
                    </motion.button>
                  </div>
                </div>
              )}

              {/* Modal Dialog Ubah PIN Siswa */}
              <ModalDialog
                open={canManageStudents && pinModalOpen && Boolean(selectedStudent)}
                onClose={() => setPinModalOpen(false)}
                title={`Ubah PIN Login — ${selectedStudent.nickname}`}
                subtitle={`${selectedStudent.name} · Kelas ${selectedStudent.className}`}
                icon={<KeyRound className="w-5 h-5" />}
                tone="blue"
                size="sm"
              >
                <form onSubmit={handleSavePin} className="space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Masukkan 4 digit angka baru yang mudah diingat oleh{' '}
                    <strong>{selectedStudent.nickname}</strong> untuk masuk ke portal siswa.
                  </p>
                  <div>
                    <label
                      htmlFor="modal-student-pin"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      PIN 4 Digit Baru
                    </label>
                    <input
                      id="modal-student-pin"
                      type="text"
                      maxLength={4}
                      required
                      autoFocus
                      value={editingPinValue}
                      onChange={(e) =>
                        setEditingPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      className="w-full px-4 py-3 text-xl font-mono font-bold tracking-[0.4em] text-center bg-[#f4f7fe] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                    />
                  </div>
                  <div className="pt-2 flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPinModalOpen(false)}
                      className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl cursor-pointer"
                    >
                      Batal
                    </button>
                    <motion.button
                      type="submit"
                      disabled={editingPinValue.length !== 4}
                      whileTap={{ scale: 0.95 }}
                      className="btn-sheen inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan PIN Baru</span>
                    </motion.button>
                  </div>
                </form>
              </ModalDialog>

              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h4 className="text-xs font-display font-bold text-[#0d1636]">
                    Pratinjau Capaian 9 Aspek Utama ({activePeriod.label})
                  </h4>
                  <span className="text-[10px] text-slate-500 text-right">
                    Skor otomatis dari input penilai &amp; bobot aktif
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {MASTER_ASPECTS.map((aspect) => {
                    const avg = computeAspectAverage(selectedStudent.id, aspect.id);
                    const weight = state.aspectWeights[aspect.id] ?? aspect.defaultWeight;
                    return (
                      <div
                        key={aspect.id}
                        className="p-2.5 rounded-lg bg-[#f8faff] border border-slate-200/80"
                      >
                        <div className="text-[11px] font-bold text-[#0d1636] truncate">
                          {aspect.order}. {aspect.name}
                        </div>
                        <div className="mt-1 flex items-baseline justify-between">
                          <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {formatDisplayScore(avg)}
                          </span>
                          <span className="text-[10px] font-mono text-[#1d63f5] font-semibold tabular-nums">
                            {weight}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="py-12 text-center text-sm text-slate-500">
              Pilih siswa di daftar sebelah kiri untuk melihat detail profil.
            </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
