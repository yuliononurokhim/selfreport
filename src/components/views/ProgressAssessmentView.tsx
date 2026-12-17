import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import {
  ProgressAssessmentItem,
  ProgressTrack,
  Student,
} from '../../types/slc';
import { ModalDialog } from '../ModalDialog';
import { SPRING_TACTILE } from '../MotionPrimitives';
import { StudentAvatar } from '../StudentAvatar';

const TRACK_LABELS: Record<ProgressTrack, string> = {
  pai_hafalan: 'Hafalan Surat',
  pai_doa: 'Doa Harian',
  mengaji: 'Progress Mengaji',
};

const LEVEL_TONES = [
  'bg-slate-500 border-slate-500',
  'bg-amber-500 border-amber-500',
  'bg-blue-600 border-blue-600',
  'bg-emerald-600 border-emerald-600',
];

interface ProgressAssessmentViewProps {
  tracks: ProgressTrack[];
  title: string;
  subtitle: string;
}

export const ProgressAssessmentView: React.FC<ProgressAssessmentViewProps> = ({
  tracks,
  title,
  subtitle,
}) => {
  const {
    state,
    currentUser,
    availableClasses: schoolClasses,
    activeHomeroomClass,
    setActiveHomeroomClass,
    setProgressScore,
    addProgressItem,
    updateProgressItem,
    deleteProgressItem,
    restoreProgressItem,
  } = useAppState();

  const availableClasses = useMemo(() => {
    if (schoolClasses.length > 0) return schoolClasses;
    return [activeHomeroomClass];
  }, [schoolClasses, activeHomeroomClass]);

  const [selectedClass, setSelectedClass] = useState<string>(
    availableClasses[0] ?? '4A'
  );

  React.useEffect(() => {
    if (availableClasses.length > 0 && !availableClasses.includes(selectedClass)) {
      setSelectedClass(availableClasses[0]);
    }
  }, [availableClasses, selectedClass]);

  const [manageOpen, setManageOpen] = useState(false);
  const [editingItem, setEditingItem] =
    useState<ProgressAssessmentItem | null>(null);
  const [draftTrack, setDraftTrack] = useState<ProgressTrack>(tracks[0]);
  const [draftName, setDraftName] = useState('');
  const [draftLevels, setDraftLevels] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [bulkLevelByStudent, setBulkLevelByStudent] = useState<
    Record<string, string>
  >({});

  const showNotice = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(''), 3200);
  };

  const itemsByTrack = useMemo(() => {
    const map: Record<ProgressTrack, ProgressAssessmentItem[]> = {
      pai_hafalan: [],
      pai_doa: [],
      mengaji: [],
    };
    for (const item of state.progressItems) {
      if (tracks.includes(item.track) && !item.archivedAt) {
        map[item.track].push(item);
      }
    }
    for (const track of tracks) {
      map[track].sort((a, b) => a.order - b.order);
    }
    return map;
  }, [state.progressItems, tracks]);

  const archivedItems = useMemo(
    () =>
      state.progressItems
        .filter((item) => tracks.includes(item.track) && item.archivedAt)
        .sort((a, b) => a.order - b.order),
    [state.progressItems, tracks]
  );

  const allItems = useMemo(
    () => tracks.flatMap((track) => itemsByTrack[track]),
    [tracks, itemsByTrack]
  );

  const classStudents = useMemo(
    () =>
      state.students.filter(
        (student) =>
          !student.archivedAt && student.className === selectedClass
      ),
    [state.students, selectedClass]
  );

  const filteredStudents = useMemo<Student[]>(() => {
    const query = studentSearch.trim().toLocaleLowerCase();
    if (!query) return classStudents;
    return classStudents.filter((student) =>
      `${student.name} ${student.nis}`.toLocaleLowerCase().includes(query)
    );
  }, [classStudents, studentSearch]);

  const visibleLevelsByItem = useMemo(() => {
    const byItem: Record<string, string[]> = {};
    for (const item of allItems) {
      const savedLevels = classStudents
        .map((student) =>
          state.assessments.find(
            (record) =>
              record.studentId === student.id &&
              record.periodId === state.activePeriodId
          )?.progressScores?.[item.id]
        )
        .filter((level): level is string => Boolean(level));
      byItem[item.id] = Array.from(new Set([...item.levels, ...savedLevels]));
    }
    return byItem;
  }, [allItems, classStudents, state.assessments, state.activePeriodId]);

  const sharedLevels = useMemo(() => {
    if (allItems.length === 0) return [];
    return allItems[0].levels.filter((level) =>
      allItems.every((item) => item.levels.includes(level))
    );
  }, [allItems]);

  const defaultBulkLevel =
    sharedLevels.find((level) => level.toLocaleLowerCase() === 'lancar') ??
    sharedLevels[sharedLevels.length - 1] ??
    '';
  const completedStudentCount =
    allItems.length === 0
      ? 0
      : classStudents.filter((student) => {
          const record = state.assessments.find(
            (entry) =>
              entry.studentId === student.id &&
              entry.periodId === state.activePeriodId
          );
          return allItems.every((item) =>
            Boolean(record?.progressScores?.[item.id]?.trim())
          );
        }).length;
  const pageCount = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  React.useEffect(() => {
    setPage((currentPage) => Math.min(currentPage, pageCount));
  }, [pageCount]);
  const visibleStudents = filteredStudents.slice(
    (page - 1) * pageSize,
    page * pageSize
  );
  const tableColumnCount =
    2 +
    allItems.reduce(
      (count, item) =>
        count + Math.max(1, visibleLevelsByItem[item.id]?.length ?? 0),
      0
    );

  const getRecord = (studentId: string) =>
    state.assessments.find(
      (record) =>
        record.studentId === studentId &&
        record.periodId === state.activePeriodId
    );

  const openAddItem = () => {
    setEditingItem(null);
    setDraftTrack(tracks[0]);
    setDraftName('');
    setDraftLevels('Belum, Proses, Lancar, Tuntas');
    setFormError('');
    setManageOpen(true);
  };

  const openManageItems = () => {
    setEditingItem(null);
    setDraftTrack(tracks[0]);
    setDraftName('');
    setDraftLevels('Belum, Proses, Lancar, Tuntas');
    setFormError('');
    setManageOpen(true);
  };

  const openEditItem = (item: ProgressAssessmentItem) => {
    setEditingItem(item);
    setDraftTrack(item.track);
    setDraftName(item.name);
    setDraftLevels(item.levels.join(', '));
    setFormError('');
    setManageOpen(true);
  };

  const closeManage = () => {
    setManageOpen(false);
    setFormError('');
  };

  const handleSubmitItem = () => {
    const levels = draftLevels
      .split(',')
      .map((level) => level.trim())
      .filter(Boolean);
    if (editingItem) {
      const result = updateProgressItem(editingItem.id, {
        name: draftName,
        levels,
      });
      if (!result.ok) {
        setFormError(result.error ?? 'Gagal menyimpan item.');
        return;
      }
      showNotice('Item penilaian berhasil diperbarui.');
    } else {
      const result = addProgressItem(draftTrack, draftName, levels);
      if (!result.ok) {
        setFormError(result.error ?? 'Gagal menambahkan item.');
        return;
      }
      showNotice('Item penilaian baru berhasil ditambahkan.');
    }
    closeManage();
  };

  const handleDeleteItem = (item: ProgressAssessmentItem) => {
    if (!window.confirm(
      `Nonaktifkan item "${item.name}"? Nilai seluruh siswa tetap tersimpan dan item dapat dipulihkan nanti.`
    )) {
      return;
    }
    const result = deleteProgressItem(item.id);
    if (!result.ok) {
      showNotice(result.error ?? 'Gagal menghapus item.');
      return;
    }
    showNotice('Item dinonaktifkan. Nilai siswa tetap tersimpan.');
  };

  const handleRestoreItem = (item: ProgressAssessmentItem) => {
    const result = restoreProgressItem(item.id);
    if (!result.ok) {
      showNotice(result.error ?? 'Gagal memulihkan item.');
      return;
    }
    showNotice('Item dan nilai yang tersimpan berhasil dipulihkan.');
  };

  const applyBulkLevel = (studentId: string, level: string) => {
    if (!level || !sharedLevels.includes(level)) return;
    for (const item of allItems) {
      setProgressScore(studentId, item.id, level, state.activePeriodId);
    }
    showNotice(`Semua item siswa diperbarui ke level ${level}.`);
  };

  return (
    <div className="space-y-4">
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-800 text-sm"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <section className="surface-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#1d63f5]">
              {currentUser?.roleLabel} · Penilaian Progress
            </div>
            <h2 className="mt-0.5 text-lg font-display font-bold text-[#0d1636]">
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={openAddItem}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#1d63f5] transition-colors hover:bg-sky-50"
            >
              <Plus className="h-4 w-4" />
              Tambah Item
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={openManageItems}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#f4f7fe] px-3 py-2 text-xs font-bold text-[#1d63f5] transition-colors hover:bg-sky-100/70"
            >
              <ClipboardList className="h-4 w-4" />
              Kelola Item Penilaian
            </motion.button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-slate-500" />
            Total Siswa: <strong className="text-slate-900">{classStudents.length}</strong>
          </span>
          <span className="hidden h-4 border-l border-slate-200 sm:block" />
          <span>
            Selesai Dinilai:{' '}
            <strong className="text-emerald-700">{completedStudentCount}</strong>
          </span>
          <span className="hidden h-4 border-l border-slate-200 sm:block" />
          <span>
            Belum Lengkap:{' '}
            <strong className="text-amber-700">
              {Math.max(0, classStudents.length - completedStudentCount)}
            </strong>
          </span>
          <span className="hidden h-4 border-l border-slate-200 sm:block" />
          <span className="min-w-0">
            Item Aktif: <strong className="text-slate-900">{allItems.length}</strong>
            {allItems.length > 0 && (
              <span className="ml-1 text-slate-500">
                ({allItems.map((item) => item.name).join(', ')})
              </span>
            )}
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative block min-w-0 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={studentSearch}
              onChange={(event) => {
                setStudentSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Cari siswa..."
              aria-label="Cari siswa"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 sm:max-w-xs">
            <span className="shrink-0 font-semibold">Kelas</span>
            <select
              value={selectedClass}
              onChange={(event) => {
                const className = event.target.value;
                setSelectedClass(className);
                setPage(1);
                if (currentUser?.role === 'guru_kelas') {
                  setActiveHomeroomClass(className);
                }
              }}
              className="min-w-0 flex-1 bg-transparent font-semibold text-slate-800 outline-none"
              aria-label="Pilih kelas"
            >
              {availableClasses.map((className) => (
                <option key={className} value={className}>
                  {className} ({state.students.filter((student) => !student.archivedAt && student.className === className).length} siswa)
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="surface-card overflow-hidden">
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-left">
            <thead>
              <tr className="bg-[#26364d] text-white">
                <th
                  rowSpan={2}
                  className="sticky left-0 z-20 min-w-[250px] border-b border-r border-white/15 bg-[#26364d] px-3 py-3 text-[10px] font-bold uppercase tracking-wide"
                >
                  Siswa &amp; NIS
                </th>
                {allItems.map((item) => {
                  const levels = visibleLevelsByItem[item.id] ?? item.levels;
                  return (
                    <th
                      key={item.id}
                      colSpan={Math.max(1, levels.length)}
                      className="min-w-[180px] border-b border-r border-white/15 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wide"
                      title={item.name}
                    >
                      {item.order}. {item.name}
                    </th>
                  );
                })}
                <th
                  rowSpan={2}
                  className="min-w-[220px] border-b border-white/15 px-3 py-3 text-center text-[10px] font-bold uppercase tracking-wide"
                >
                  Aksi Cepat
                </th>
              </tr>
              {allItems.length > 0 && (
                <tr className="bg-[#34465f] text-slate-100">
                  {allItems.map((item) => {
                    const levels = visibleLevelsByItem[item.id] ?? item.levels;
                    return levels.length > 0 ? (
                      levels.map((level) => (
                        <th
                          key={`${item.id}-${level}`}
                          className="min-w-[3.5rem] border-r border-white/10 px-1.5 py-2 text-center text-[9px] font-medium"
                        >
                          {level}
                        </th>
                      ))
                    ) : (
                      <th
                        key={`${item.id}-empty`}
                        className="min-w-[3.5rem] border-r border-white/10 px-1.5 py-2 text-center text-[9px] font-medium"
                      >
                        Belum diatur
                      </th>
                    );
                  })}
                </tr>
              )}
            </thead>
            <tbody>
              {visibleStudents.map((student) => {
                const record = getRecord(student.id);
                const scores = record?.progressScores ?? {};
                const filledCount = allItems.filter((item) =>
                  Boolean(scores[item.id]?.trim())
                ).length;
                const selectedBulkLevel =
                  bulkLevelByStudent[student.id] &&
                  sharedLevels.includes(bulkLevelByStudent[student.id])
                    ? bulkLevelByStudent[student.id]
                    : defaultBulkLevel;

                return (
                  <tr
                    key={student.id}
                    className="border-b border-slate-200 odd:bg-white even:bg-slate-50/70 hover:bg-blue-50/50"
                  >
                    <td className="sticky left-0 z-10 min-w-[250px] border-r border-slate-200 bg-white px-3 py-2">
                      <div className="flex items-center gap-2.5">
                        <StudentAvatar
                          src={student.avatarUrl}
                          name={student.name}
                          sizeClass="h-8 w-8 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-bold uppercase text-slate-900">
                            {student.name}
                          </div>
                          <div className="truncate text-[9px] text-slate-500">
                            NIS {student.nis} · Kelas {student.className}
                          </div>
                        </div>
                        <span className="ml-auto shrink-0 rounded-full bg-blue-50 px-2 py-1 text-[9px] font-bold text-blue-800">
                          {filledCount}/{allItems.length}
                        </span>
                      </div>
                    </td>
                    {allItems.map((item) => {
                      const levels =
                        visibleLevelsByItem[item.id] ?? item.levels;
                      if (levels.length === 0) {
                        return (
                          <td
                            key={item.id}
                            className="border-r border-slate-100 px-2 py-2 text-center text-[10px] text-slate-400"
                          >
                            —
                          </td>
                        );
                      }
                      return levels.map((level, levelIndex) => {
                        const active = scores[item.id] === level;
                        const tone = LEVEL_TONES[levelIndex % LEVEL_TONES.length];
                        return (
                          <td
                            key={`${item.id}-${level}`}
                            className="border-r border-slate-100 px-2 py-2 text-center"
                          >
                            <button
                              type="button"
                              aria-pressed={active}
                              aria-label={`${student.name}, ${item.name}: ${level}${active ? ', klik untuk mengosongkan nilai' : ''}`}
                              title={
                                active
                                  ? `${level} — klik lagi untuk mengosongkan nilai`
                                  : `Pilih ${level}`
                              }
                              onClick={() =>
                                setProgressScore(
                                  student.id,
                                  item.id,
                                  active ? null : level,
                                  state.activePeriodId
                                )
                              }
                              className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition ${
                                active
                                  ? `${tone} text-white shadow-sm`
                                  : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-blue-50'
                              }`}
                            >
                              {active && <Check className="h-4 w-4" />}
                            </button>
                          </td>
                        );
                      });
                    })}
                    <td className="min-w-[220px] px-2 py-2">
                      <div className="flex items-center gap-1.5">
                        <select
                          value={selectedBulkLevel}
                          onChange={(event) =>
                            setBulkLevelByStudent((previous) => ({
                              ...previous,
                              [student.id]: event.target.value,
                            }))
                          }
                          disabled={sharedLevels.length === 0}
                          aria-label={`Pilih level massal untuk ${student.name}`}
                          className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[10px] text-slate-700 outline-none focus:border-blue-400 disabled:opacity-50"
                        >
                          {sharedLevels.length === 0 ? (
                            <option value="">Level berbeda</option>
                          ) : (
                            sharedLevels.map((level) => (
                              <option key={level} value={level}>
                                {level}
                              </option>
                            ))
                          )}
                        </select>
                        <button
                          type="button"
                          disabled={sharedLevels.length === 0}
                          onClick={() =>
                            applyBulkLevel(student.id, selectedBulkLevel)
                          }
                          className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                          title="Terapkan level ini ke semua item siswa"
                        >
                          Set Semua
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visibleStudents.length === 0 && (
                <tr>
                  <td
                    colSpan={tableColumnCount}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    {classStudents.length === 0
                      ? `Belum ada siswa pada kelas ${selectedClass}.`
                      : 'Siswa tidak ditemukan.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-200 px-3 py-3 text-[11px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Menampilkan{' '}
            {filteredStudents.length === 0 ? 0 : (page - 1) * pageSize + 1}–
            {Math.min(page * pageSize, filteredStudents.length)} dari{' '}
            {filteredStudents.length} siswa
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <nav className="flex items-center gap-1" aria-label="Halaman siswa">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
                className="rounded-md p-1.5 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {Array.from({ length: pageCount }, (_, index) => index + 1).map(
                (pageNumber) => (
                  <button
                    key={pageNumber}
                    type="button"
                    aria-current={pageNumber === page ? 'page' : undefined}
                    onClick={() => setPage(pageNumber)}
                    className={`min-w-7 rounded-md px-2 py-1 ${
                      pageNumber === page
                        ? 'bg-blue-50 font-bold text-blue-700'
                        : 'hover:bg-slate-100'
                    }`}
                  >
                    {pageNumber}
                  </button>
                )
              )}
              <button
                type="button"
                disabled={page >= pageCount}
                onClick={() =>
                  setPage((currentPage) => Math.min(pageCount, currentPage + 1))
                }
                className="rounded-md p-1.5 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </nav>
            <label className="flex items-center gap-2">
              Tampilkan
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-slate-700"
                aria-label="Jumlah baris per halaman"
              >
                {[10, 20, 50].map((size) => (
                  <option key={size} value={size}>
                    {size} baris
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </section>

      <ModalDialog
        open={manageOpen}
        onClose={closeManage}
        title="Kelola Item Penilaian"
        subtitle="Tambah, ubah, atau hapus item penilaian progress."
        icon={<ClipboardList className="w-5 h-5" />}
        tone="blue"
        size="lg"
        footer={
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={closeManage}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Tutup
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={handleSubmitItem}
              className="btn-sheen px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl cursor-pointer"
            >
              {editingItem ? 'Simpan Perubahan' : 'Tambah Item'}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!editingItem && tracks.length > 1 && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Kategori
                </label>
                <select
                  value={draftTrack}
                  onChange={(e) =>
                    setDraftTrack(e.target.value as ProgressTrack)
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                >
                  {tracks.map((track) => (
                    <option key={track} value={track}>
                      {TRACK_LABELS[track]}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className={tracks.length > 1 && !editingItem ? '' : 'sm:col-span-2'}>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Item
              </label>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Contoh: Surat Al-Mulk"
                className="w-full px-3.5 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Level Penilaian (pisahkan dengan koma)
            </label>
            <input
              type="text"
              value={draftLevels}
              onChange={(e) => setDraftLevels(e.target.value)}
              placeholder="Belum, Proses, Lancar, Tuntas"
              className="w-full px-3.5 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Minimal 2 level. Urutan level sesuai urutan penulisan.
            </p>
          </div>

          <div className="rounded-xl bg-[#f4f7fe] border border-slate-200 p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Item saat ini
            </div>
            {tracks.flatMap((track) => itemsByTrack[track]).length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada item. Tambahkan item pertama di atas.
              </p>
            ) : (
              <div className="space-y-2">
                {tracks.map((track) => {
                  const trackItems = itemsByTrack[track];
                  if (trackItems.length === 0) return null;
                  return (
                    <div key={track} className="space-y-1.5">
                      {tracks.length > 1 && (
                        <div className="text-[10px] font-bold text-slate-500">
                          {TRACK_LABELS[track]}
                        </div>
                      )}
                      {trackItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-slate-800">
                              {item.name}
                            </span>
                            <span className="ml-2 text-[10px] text-slate-400">
                              {item.levels.join(' → ')}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.94 }}
                              onClick={() => openEditItem(item)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#1d63f5] hover:bg-sky-50 transition-colors cursor-pointer"
                              aria-label={`Edit ${item.name}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </motion.button>
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.94 }}
                              onClick={() => handleDeleteItem(item)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              aria-label={`Hapus ${item.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </motion.button>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {archivedItems.length > 0 && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Item nonaktif · nilai siswa tetap tersimpan
              </div>
              <div className="space-y-2">
                {archivedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-700">{item.name}</span>
                      <span className="ml-2 text-[10px] text-slate-400">
                        {item.levels.join(' → ')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreItem(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Pulihkan
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-3 text-[11px] text-amber-900 flex items-start gap-2">
            <Award className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              Item dinonaktifkan tanpa menghapus nilai siswa. Semua nilai tetap
              terikat pada ID item dan ID siswa, dan perubahan tersinkron ke
              perangkat lain secara realtime.
            </p>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};