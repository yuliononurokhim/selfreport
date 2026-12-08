import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ClipboardList,
  Eraser,
  Pencil,
  Plus,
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

const TRACK_DESCRIPTIONS: Record<ProgressTrack, string> = {
  pai_hafalan: 'Pantau hafalan surat-surat pendek ananda.',
  pai_doa: 'Pantau hafalan doa harian ananda.',
  mengaji: 'Pantau tahsin, tajwid, dan tahfidz ananda.',
};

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
      if (tracks.includes(item.track)) {
        map[item.track].push(item);
      }
    }
    for (const track of tracks) {
      map[track].sort((a, b) => a.order - b.order);
    }
    return map;
  }, [state.progressItems, tracks]);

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
    if (!window.confirm(`Hapus item "${item.name}"? Nilai yang sudah diisi akan ikut terhapus.`)) {
      return;
    }
    const result = deleteProgressItem(item.id);
    if (!result.ok) {
      showNotice(result.error ?? 'Gagal menghapus item.');
      return;
    }
    showNotice('Item penilaian berhasil dihapus.');
  };

  return (
    <div className="space-y-6">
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

      <section className="surface-card p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs font-bold text-[#1d63f5]">
              {currentUser?.roleLabel} · Penilaian Progress
            </div>
            <h2 className="mt-1 text-lg sm:text-xl font-display font-bold text-[#0d1636]">
              {title}
            </h2>
            <p className="mt-1 text-xs text-slate-600">{subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setManageOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold text-[#1d63f5] bg-[#f4f7fe] hover:bg-sky-100/70 border border-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              <ClipboardList className="w-4 h-4" />
              <span>Kelola Item Penilaian</span>
            </motion.button>

            {availableClasses.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                {availableClasses.map((className) => (
                  <motion.button
                    key={className}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      setSelectedClass(className);
                      if (currentUser?.role === 'guru_kelas') {
                        setActiveHomeroomClass(className);
                      }
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      selectedClass === className
                        ? 'bg-[#0d1636] text-white border-[#0d1636]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Kelas {className}
                  </motion.button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-100">
          {tracks.map((track) => (
            <div
              key={track}
              className="rounded-2xl border border-slate-200 bg-[#f8faff] px-4 py-3"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {TRACK_LABELS[track]}
              </div>
              <div className="mt-0.5 text-2xl font-display font-extrabold tabular-nums text-[#0d1636]">
                {itemsByTrack[track].length}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {TRACK_DESCRIPTIONS[track]}
              </p>
            </div>
          ))}
        </div>
      </section>

      {classStudents.length === 0 ? (
        <section className="surface-card p-10 text-center text-sm text-slate-600">
          Belum ada siswa pada kelas {selectedClass}.
        </section>
      ) : (
        <div className="space-y-5">
          {classStudents.map((student) => {
            const record = getRecord(student.id);
            const scores = record?.progressScores ?? {};
            const totalItems = allItems.length;
            const filledItems = allItems.filter((item) =>
              Boolean(scores[item.id])
            ).length;
            return (
              <section
                key={student.id}
                className="surface-card p-6 space-y-4"
              >
                <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                  <StudentAvatar
                    src={student.avatarUrl}
                    name={student.name}
                    sizeClass="w-11 h-11"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      {student.name}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Kelas {student.className} · NIS {student.nis}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-emerald-700">
                    {filledItems}/{totalItems} item
                  </span>
                </div>

                {tracks.map((track) => {
                  const trackItems = itemsByTrack[track];
                  if (trackItems.length === 0) return null;
                  return (
                    <div key={track} className="space-y-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#1d63f5]">
                        {TRACK_LABELS[track]}
                      </h4>
                      <div className="space-y-2">
                        {trackItems.map((item) => {
                          const currentLevel = scores[item.id];
                          return (
                            <div
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#f8faff] border border-slate-200/80"
                            >
                              <span className="text-xs font-semibold text-slate-800">
                                {item.name}
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {item.levels.map((level) => {
                                  const active = currentLevel === level;
                                  return (
                                    <motion.button
                                      key={level}
                                      type="button"
                                      whileTap={{ scale: 0.92 }}
                                      onClick={() =>
                                        setProgressScore(
                                          student.id,
                                          item.id,
                                          active ? null : level
                                        )
                                      }
                                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                        active
                                          ? 'bg-gradient-to-r from-[#16b864] to-[#0d9448] text-white border-transparent shadow-xs'
                                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                      }`}
                                    >
                                      {level}
                                    </motion.button>
                                  );
                                })}
                                {currentLevel && (
                                  <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.9 }}
                                    onClick={() =>
                                      setProgressScore(student.id, item.id, null)
                                    }
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                                    aria-label="Kosongkan nilai"
                                  >
                                    <Eraser className="w-3.5 h-3.5" />
                                  </motion.button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </section>
            );
          })}
        </div>
      )}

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

          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-3 text-[11px] text-amber-900 flex items-start gap-2">
            <Award className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              Item yang dihapus akan menghapus nilai progress yang sudah diisi
              untuk item tersebut. Perubahan langsung tersinkron ke halaman
              presentasi siswa.
            </p>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};