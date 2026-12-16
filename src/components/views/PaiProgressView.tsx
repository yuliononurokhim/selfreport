import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Check,
  CheckCircle2,
  ClipboardList,
  Cloud,
  CloudOff,
  Layers3,
  Loader2,
  Pencil,
  Plus,
  Search,
  Settings2,
  Sparkles,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import {
  PaiProgressCategory,
  PaiProgressItem,
  PaiProgressPackage,
  PaiProgressStatus,
  Student,
} from '../../types/slc';
import {
  PAI_CATEGORY_LABELS,
  PAI_STATUS_OPTIONS,
  getPaiEffectiveItems,
  getPaiStatus,
} from '../../utils/paiProgressUtils';
import { ModalDialog } from '../ModalDialog';
import { StudentAvatar } from '../StudentAvatar';

const CATEGORY_ORDER: PaiProgressCategory[] = ['hafalan_surat', 'doa_harian'];

const SYNC_META = {
  online: { label: 'Tersinkron', className: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
  syncing: { label: 'Menyimpan', className: 'bg-sky-50 border-sky-200 text-sky-700' },
  connecting: { label: 'Menghubungkan', className: 'bg-slate-100 border-slate-200 text-slate-600' },
  offline: { label: 'Mode lokal', className: 'bg-amber-50 border-amber-200 text-amber-700' },
  denied: { label: 'Gagal sinkron', className: 'bg-rose-50 border-rose-200 text-rose-700' },
} as const;

export const PaiProgressView: React.FC = () => {
  const {
    state,
    currentUser,
    currentStudentUser,
    linkedChildren,
    activePeriod,
    availableClasses,
    activeHomeroomClass,
    cloudSyncStatus,
    canManagePaiProgress,
    addPaiItem,
    updatePaiItem,
    archivePaiItem,
    savePaiPackage,
    archivePaiPackage,
    setPaiStudentOverride,
    setPaiStatus,
  } = useAppState();

  const role = state.session?.role ?? 'admin';
  const periodId = state.activePeriodId;

  const scopedStudents = useMemo<Student[]>(() => {
    if (role === 'siswa') return currentStudentUser ? [currentStudentUser] : [];
    if (role === 'orang_tua') return linkedChildren;
    if (role === 'guru_kelas') {
      return state.students.filter(
        (student) => !student.archivedAt && student.className === activeHomeroomClass
      );
    }
    return state.students.filter((student) => !student.archivedAt);
  }, [role, currentStudentUser, linkedChildren, state.students, activeHomeroomClass]);

  const showClassFilter = role === 'admin' || role === 'guru_pai';
  const [classFilter, setClassFilter] = useState<string>('all');
  const [studentQuery, setStudentQuery] = useState('');
  const [itemQuery, setItemQuery] = useState('');
  const [activeCategory, setActiveCategory] =
    useState<PaiProgressCategory>('hafalan_surat');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    scopedStudents[0]?.id ?? ''
  );

  const visibleStudents = useMemo(() => {
    const query = studentQuery.trim().toLocaleLowerCase('id');
    return scopedStudents.filter((student) => {
      const matchesClass =
        !showClassFilter ||
        classFilter === 'all' ||
        student.className === classFilter;
      const matchesQuery =
        !query ||
        student.name.toLocaleLowerCase('id').includes(query) ||
        student.nickname.toLocaleLowerCase('id').includes(query) ||
        student.nis.toLocaleLowerCase('id').includes(query);
      return matchesClass && matchesQuery;
    });
  }, [scopedStudents, showClassFilter, classFilter, studentQuery]);

  useEffect(() => {
    if (!visibleStudents.some((student) => student.id === selectedStudentId)) {
      setSelectedStudentId(visibleStudents[0]?.id ?? '');
    }
  }, [visibleStudents, selectedStudentId]);

  const selectedStudent =
    visibleStudents.find((student) => student.id === selectedStudentId) ??
    visibleStudents[0] ??
    null;

  const effectiveItems = useMemo(
    () =>
      selectedStudent ? getPaiEffectiveItems(state, selectedStudent, periodId) : [],
    [state, selectedStudent, periodId]
  );
  const activeCategoryItems = useMemo(() => {
    const query = itemQuery.trim().toLocaleLowerCase('id');
    return effectiveItems.filter(
      (item) =>
        item.category === activeCategory &&
        (!query ||
          item.name.toLocaleLowerCase('id').includes(query) ||
          item.description?.toLocaleLowerCase('id').includes(query))
    );
  }, [effectiveItems, activeCategory, itemQuery]);
  const completedItems = selectedStudent
    ? effectiveItems.filter((item) =>
        Boolean(getPaiStatus(state, selectedStudent.id, item.id, periodId))
      ).length
    : 0;

  const statusCounts = useMemo(() => {
    const counts: Record<PaiProgressStatus, number> = {
      belum_hafal: 0,
      sedang_hafal: 0,
      lancar: 0,
      hafal: 0,
    };
    if (!selectedStudent) return counts;
    for (const item of effectiveItems) {
      const status = getPaiStatus(state, selectedStudent.id, item.id, periodId);
      if (status) counts[status] += 1;
    }
    return counts;
  }, [state, selectedStudent, effectiveItems, periodId]);

  const [notice, setNotice] = useState('');
  const showNotice = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(''), 3200);
  };

  /* --- Modal: master item --- */
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [draftItemName, setDraftItemName] = useState('');
  const [draftItemCategory, setDraftItemCategory] =
    useState<PaiProgressCategory>('hafalan_surat');
  const [draftItemDescription, setDraftItemDescription] = useState('');
  const [draftItemOrder, setDraftItemOrder] = useState(1);
  const [itemError, setItemError] = useState('');

  const openItemModal = (item?: PaiProgressItem) => {
    setEditingItemId(item?.id ?? null);
    setDraftItemName(item?.name ?? '');
    setDraftItemCategory(item?.category ?? 'hafalan_surat');
    setDraftItemDescription(item?.description ?? '');
    setDraftItemOrder(
      item?.order ??
        state.paiItems.filter(
          (entry) => !entry.archivedAt && entry.category === (item?.category ?? 'hafalan_surat')
        ).length + 1
    );
    setItemError('');
    setItemModalOpen(true);
  };

  const handleSaveItem = () => {
    const result = editingItemId
      ? updatePaiItem(editingItemId, {
          name: draftItemName,
          category: draftItemCategory,
          description: draftItemDescription,
          order: draftItemOrder,
        })
      : addPaiItem({
          name: draftItemName,
          category: draftItemCategory,
          description: draftItemDescription,
          order: draftItemOrder,
        });
    if (!result.ok) {
      setItemError(result.error ?? 'Gagal menyimpan item.');
      return;
    }
    setItemModalOpen(false);
    showNotice('Item hafalan berhasil disimpan.');
  };

  /* --- Modal: paket standar --- */
  const [packageModalOpen, setPackageModalOpen] = useState(false);
  const [editingPackageId, setEditingPackageId] = useState<string | null>(null);
  const [draftPackageName, setDraftPackageName] = useState('');
  const [draftPackageClass, setDraftPackageClass] = useState('all');
  const [draftPackagePeriod, setDraftPackagePeriod] = useState('all');
  const [draftPackageItemIds, setDraftPackageItemIds] = useState<string[]>([]);
  const [packageError, setPackageError] = useState('');

  const activeItems = state.paiItems.filter((item) => !item.archivedAt);

  const openPackageModal = (pkg?: PaiProgressPackage) => {
    setEditingPackageId(pkg?.id ?? null);
    setDraftPackageName(pkg?.name ?? '');
    setDraftPackageClass(pkg?.className ?? 'all');
    setDraftPackagePeriod(pkg?.periodId ?? 'all');
    setDraftPackageItemIds(pkg ? [...pkg.itemIds] : []);
    setPackageError('');
    setPackageModalOpen(true);
  };

  const handleSavePackage = () => {
    const result = savePaiPackage({
      id: editingPackageId ?? undefined,
      name: draftPackageName,
      className: draftPackageClass,
      periodId: draftPackagePeriod,
      itemIds: draftPackageItemIds,
      order: editingPackageId
        ? state.paiPackages.find((pkg) => pkg.id === editingPackageId)?.order
        : state.paiPackages.length + 1,
    });
    if (!result.ok) {
      setPackageError(result.error ?? 'Gagal menyimpan paket.');
      return;
    }
    setPackageModalOpen(false);
    showNotice('Paket standar berhasil disimpan.');
  };

  /* --- Modal: penyesuaian per siswa --- */
  const [overrideModalOpen, setOverrideModalOpen] = useState(false);
  const [draftAdded, setDraftAdded] = useState<string[]>([]);
  const [draftRemoved, setDraftRemoved] = useState<string[]>([]);

  const openOverrideModal = () => {
    if (!selectedStudent) return;
    const override = state.paiStudentOverrides.find(
      (entry) => entry.studentId === selectedStudent.id && entry.periodId === periodId
    );
    setDraftAdded([...(override?.addedItemIds ?? [])]);
    setDraftRemoved([...(override?.removedItemIds ?? [])]);
    setOverrideModalOpen(true);
  };

  const handleSaveOverride = () => {
    if (!selectedStudent) return;
    const result = setPaiStudentOverride(
      selectedStudent.id,
      periodId,
      draftAdded,
      draftRemoved
    );
    if (!result.ok) {
      showNotice(result.error ?? 'Gagal menyimpan penyesuaian siswa.');
      return;
    }
    setOverrideModalOpen(false);
    showNotice('Daftar item siswa berhasil disesuaikan.');
  };

  const sync = SYNC_META[cloudSyncStatus];
  const SyncIcon =
    cloudSyncStatus === 'online' || cloudSyncStatus === 'connecting'
      ? Cloud
      : cloudSyncStatus === 'syncing'
      ? Loader2
      : CloudOff;

  return (
    <div className="space-y-4">
      {notice && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {notice}
        </div>
      )}

      <section className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-[#1d63f5]">
              {currentUser?.roleLabel ?? 'Siswa'} · Penilaian Progres Hafalan
            </div>
            <h2 className="text-base font-display font-extrabold text-[#0d1636]">
              Hafalan Surat &amp; Doa Harian
            </h2>
            <p className="text-[11px] text-slate-500">
              Status tersimpan realtime dan langsung tampil di akun guru, wali kelas,
              siswa, dan orang tua yang terkait.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-bold ${sync.className}`}
            >
              <SyncIcon className={`w-3 h-3 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`} />
              {sync.label}
            </span>
            {canManagePaiProgress && (
              <>
                <button
                  type="button"
                  onClick={() => openItemModal()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Item
                </button>
                <button
                  type="button"
                  onClick={() => openPackageModal()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Layers3 className="w-3.5 h-3.5" /> Paket
                </button>
                <button
                  type="button"
                  onClick={openOverrideModal}
                  disabled={!selectedStudent}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-sky-200 bg-sky-50 text-[11px] font-bold text-[#1d63f5] hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" /> Sesuaikan Siswa
                </button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PAI_STATUS_OPTIONS.map((option) => (
            <div
              key={option.id}
              className="rounded-lg border border-slate-200 bg-[#f8faff] px-2.5 py-1.5"
            >
              <div className="text-[10px] font-semibold text-slate-500">{option.label}</div>
              <div className="text-base font-display font-extrabold text-[#0d1636] tabular-nums">
                {statusCounts[option.id]}
              </div>
            </div>
          ))}
        </div>

        {showClassFilter && availableClasses.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setClassFilter('all')}
              className={`px-2.5 py-1 rounded-md border text-[10px] font-bold cursor-pointer ${
                classFilter === 'all'
                  ? 'bg-[#0d1636] text-white border-[#0d1636]'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              Semua Kelas
            </button>
            {availableClasses.map((className) => (
              <button
                key={className}
                type="button"
                onClick={() => setClassFilter(className)}
                className={`px-2.5 py-1 rounded-md border text-[10px] font-bold cursor-pointer ${
                  classFilter === className
                    ? 'bg-[#0d1636] text-white border-[#0d1636]'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Kelas {className}
              </button>
            ))}
          </div>
        )}
      </section>

      {!selectedStudent ? (
        <section className="surface-card p-8 text-center text-xs text-slate-500">
          Belum ada siswa yang dapat ditampilkan untuk akun ini.
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:h-[calc(100vh-330px)] lg:min-h-[360px]">
          <aside className="surface-card flex min-h-0 flex-col overflow-hidden lg:col-span-4">
            <div className="shrink-0 border-b border-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-500">
              Daftar Siswa ({visibleStudents.length})
            </div>
            <label className="relative mx-2 mt-2 shrink-0">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={studentQuery}
                onChange={(event) => setStudentQuery(event.target.value)}
                placeholder="Cari nama atau NIS siswa"
                aria-label="Cari siswa"
                className="w-full rounded-md border border-slate-200 bg-[#f8faff] py-1.5 pl-7 pr-2 text-[10px] outline-none focus:border-sky-300"
              />
            </label>
            <div className="scroll-thin max-h-64 space-y-1 overflow-y-auto p-2 lg:max-h-none lg:min-h-0 lg:flex-1">
              {visibleStudents.map((student) => {
                const items = getPaiEffectiveItems(state, student, periodId);
                const filled = items.filter(
                  (item) => Boolean(getPaiStatus(state, student.id, item.id, periodId))
                ).length;
                const selected = student.id === selectedStudent.id;
                return (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => setSelectedStudentId(student.id)}
                    className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left cursor-pointer ${
                      selected
                        ? 'border-transparent bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] text-white'
                        : 'border-slate-200 bg-white hover:bg-[#f4f7fe]'
                    }`}
                  >
                    <StudentAvatar
                      src={student.avatarUrl}
                      name={student.name}
                      sizeClass="w-7 h-7 shrink-0"
                    />
                    <span className="min-w-0 flex-1 truncate text-[11px] font-bold">
                      {student.nickname}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] tabular-nums">
                      {filled}/{items.length}
                    </span>
                  </button>
                );
              })}
              {visibleStudents.length === 0 && (
                <p className="py-4 text-center text-[10px] text-slate-500">
                  Tidak ada siswa yang cocok.
                </p>
              )}
            </div>
          </aside>

          <section className="surface-card min-h-0 lg:col-span-8">
            <div className="scroll-thin p-3 lg:h-full lg:overflow-y-auto">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-[#1d63f5] truncate">
                    Kelas {selectedStudent.className} · NIS {selectedStudent.nis}
                  </div>
                  <h3 className="text-sm font-display font-bold text-[#0d1636] truncate">
                    {selectedStudent.name}
                  </h3>
                </div>
                <span className="rounded-md bg-sky-50 border border-sky-200 px-2 py-1 text-[10px] font-bold text-sky-800">
                  {activePeriod.label} · {effectiveItems.length} item
                </span>
              </div>
              <div className="mb-3 rounded-lg border border-slate-200 bg-[#f8faff] px-3 py-2">
                <div className="mb-1 flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-slate-600">Progres murid</span>
                  <span className="font-bold tabular-nums text-[#0d1636]">
                    {completedItems}/{effectiveItems.length} item dinilai
                  </span>
                </div>
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-slate-200"
                  role="progressbar"
                  aria-label="Progres hafalan dan doa murid"
                  aria-valuemin={0}
                  aria-valuemax={effectiveItems.length}
                  aria-valuenow={completedItems}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#1d63f5] to-[#16b864]"
                    style={{
                      width: `${effectiveItems.length ? (completedItems / effectiveItems.length) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>

              {!canManagePaiProgress && (
                <div className="mb-3 rounded-md border border-slate-200 bg-[#f8faff] px-2.5 py-1.5 text-[10px] text-slate-500">
                  Mode pantau: status hanya dapat diubah oleh Guru PAI atau Admin.
                </div>
              )}

              <div className="mb-3 flex flex-wrap items-center gap-1 border-b border-slate-100 pb-2">
                {CATEGORY_ORDER.map((category) => {
                  const count = effectiveItems.filter(
                    (item) => item.category === category
                  ).length;
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={activeCategory === category}
                      onClick={() => {
                        setActiveCategory(category);
                        setItemQuery('');
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-[10px] font-bold transition-colors ${
                        activeCategory === category
                          ? 'border-[#1d63f5] bg-[#1d63f5] text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {category === 'hafalan_surat'
                        ? 'Hafalan Surah (Juz 30)'
                        : 'Doa Harian'}
                      <span className="ml-1.5 opacity-75">{count}</span>
                    </button>
                  );
                })}
                <label className="relative ml-auto min-w-[150px] flex-1 sm:max-w-56">
                  <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={itemQuery}
                    onChange={(event) => setItemQuery(event.target.value)}
                    placeholder={`Cari ${activeCategory === 'hafalan_surat' ? 'surah' : 'doa'}`}
                    aria-label={`Cari ${activeCategory === 'hafalan_surat' ? 'surah' : 'doa'}`}
                    className="w-full rounded-md border border-slate-200 bg-[#f8faff] py-1.5 pl-7 pr-2 text-[10px] outline-none focus:border-sky-300"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                    {activeCategoryItems.map((item) => {
                      const current = getPaiStatus(
                        state,
                        selectedStudent.id,
                        item.id,
                        periodId
                      );
                      return (
                        <div
                          key={item.id}
                          className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-[#f8faff] px-3 py-2 md:grid-cols-[minmax(0,0.9fr)_minmax(22rem,1.1fr)] md:items-center"
                        >
                          <div className="min-w-0 border-b border-slate-200 pb-2 md:border-b-0 md:border-r md:pb-0 md:pr-3">
                            <span className="block text-sm font-bold text-slate-900">
                              {item.name}
                            </span>
                            {item.description && (
                              <span className="mt-0.5 block text-[10px] leading-snug text-slate-500">
                                {item.description}
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                            {PAI_STATUS_OPTIONS.map((option) => {
                              const active = current === option.id;
                              return (
                                <button
                                  key={option.id}
                                  type="button"
                                  disabled={!canManagePaiProgress}
                                  aria-pressed={active}
                                  onClick={() =>
                                    setPaiStatus(
                                      selectedStudent.id,
                                      item.id,
                                      active ? null : option.id,
                                      periodId
                                    )
                                  }
                                  className={`min-h-9 rounded-lg border px-2 py-2 text-[11px] font-bold transition-colors disabled:cursor-default ${
                                    active
                                      ? option.activeClass
                                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                  }`}
                                >
                                  {active && <Check className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />}
                                  {option.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

              {activeCategoryItems.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-500">
                  {effectiveItems.length === 0
                    ? 'Belum ada item aktif untuk siswa ini pada periode ini.'
                    : 'Tidak ada item yang cocok dengan pencarian.'}
                </p>
              )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Kelola master item */}
      <ModalDialog
        open={itemModalOpen && canManagePaiProgress}
        onClose={() => setItemModalOpen(false)}
        title="Kelola Item Hafalan"
        subtitle="Master surat dan doa harian yang dapat dipakai paket maupun siswa."
        icon={<ClipboardList className="w-5 h-5" />}
        tone="blue"
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setItemModalOpen(false)}
              className="px-3.5 py-1.5 rounded-md border border-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleSaveItem}
              className="px-3.5 py-1.5 rounded-md bg-[#1d63f5] text-[11px] font-bold text-white cursor-pointer"
            >
              Simpan Item
            </button>
          </>
        }
      >
        <div className="space-y-3">
          {itemError && <p className="text-[11px] font-bold text-rose-700">{itemError}</p>}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="text-[11px] font-bold text-slate-700">
              Kategori
              <select
                value={draftItemCategory}
                onChange={(e) => setDraftItemCategory(e.target.value as PaiProgressCategory)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white"
              >
                {CATEGORY_ORDER.map((category) => (
                  <option key={category} value={category}>
                    {PAI_CATEGORY_LABELS[category]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[11px] font-bold text-slate-700">
              Nama Item
              <input
                value={draftItemName}
                onChange={(e) => setDraftItemName(e.target.value)}
                placeholder="Nama surah atau doa"
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-[#f8faff]"
              />
            </label>
            <label className="text-[11px] font-bold text-slate-700">
              Urutan
              <input
                type="number"
                min={1}
                step={1}
                value={draftItemOrder}
                onChange={(e) =>
                  setDraftItemOrder(Math.max(1, Number(e.target.value) || 1))
                }
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-[#f8faff]"
              />
            </label>
          </div>
          <label className="block text-[11px] font-bold text-slate-700">
            Keterangan (opsional)
            <input
              value={draftItemDescription}
              onChange={(e) => setDraftItemDescription(e.target.value)}
              className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-[#f8faff]"
            />
          </label>
          <div className="max-h-52 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
            {state.paiItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-md bg-[#f8faff] px-2 py-1.5"
              >
                <span className="min-w-0 truncate text-[11px] font-semibold text-slate-800">
                  {item.archivedAt && <span className="mr-1 text-slate-400">(arsip)</span>}
                  {item.name}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openItemModal(item)}
                    className="p-1 rounded text-slate-500 hover:text-[#1d63f5] cursor-pointer"
                    aria-label={`Edit ${item.name}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {!item.archivedAt && (
                    <button
                      type="button"
                      onClick={() => {
                        const result = archivePaiItem(item.id);
                        if (!result.ok) {
                          showNotice(result.error ?? 'Gagal menghapus item.');
                          return;
                        }
                        showNotice('Item diarsipkan; riwayat nilai tetap tersimpan.');
                      }}
                      className="p-1 rounded text-slate-500 hover:text-rose-600 cursor-pointer"
                      aria-label={`Hapus ${item.name}`}
                      title="Hapus item dari daftar aktif"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </ModalDialog>

      {/* Kelola paket standar */}
      <ModalDialog
        open={packageModalOpen && canManagePaiProgress}
        onClose={() => setPackageModalOpen(false)}
        title="Kelola Paket Standar"
        subtitle="Tentukan item default berdasarkan kelas/level dan periode."
        icon={<Layers3 className="w-5 h-5" />}
        tone="blue"
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPackageModalOpen(false)}
              className="px-3.5 py-1.5 rounded-md border border-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleSavePackage}
              className="px-3.5 py-1.5 rounded-md bg-[#1d63f5] text-[11px] font-bold text-white cursor-pointer"
            >
              Simpan Paket
            </button>
          </>
        }
      >
        <div className="space-y-3">
          {packageError && <p className="text-[11px] font-bold text-rose-700">{packageError}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="text-[11px] font-bold text-slate-700">
              Nama Paket
              <input
                value={draftPackageName}
                onChange={(e) => setDraftPackageName(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-[#f8faff]"
              />
            </label>
            <label className="text-[11px] font-bold text-slate-700">
              Kelas / Level
              <select
                value={draftPackageClass}
                onChange={(e) => setDraftPackageClass(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white"
              >
                <option value="all">Semua Kelas</option>
                {availableClasses.map((className) => (
                  <option key={className} value={className}>
                    Kelas {className}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[11px] font-bold text-slate-700">
              Periode
              <select
                value={draftPackagePeriod}
                onChange={(e) => setDraftPackagePeriod(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white"
              >
                <option value="all">Semua Periode</option>
                {state.periods.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="max-h-44 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
            {activeItems.map((item) => {
              const checked = draftPackageItemIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className="flex items-center gap-2 rounded-md bg-[#f8faff] px-2 py-1.5 text-[11px] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setDraftPackageItemIds((prev) =>
                        checked
                          ? prev.filter((id) => id !== item.id)
                          : [...prev, item.id]
                      )
                    }
                  />
                  <span className="font-semibold text-slate-800">{item.name}</span>
                  <span className="ml-auto text-[9px] text-slate-500">
                    {PAI_CATEGORY_LABELS[item.category]}
                  </span>
                </label>
              );
            })}
          </div>
          <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
            {state.paiPackages.map((pkg) => (
              <div
                key={pkg.id}
                className="flex items-center justify-between gap-2 rounded-md bg-[#f8faff] px-2 py-1.5"
              >
                <span className="min-w-0 truncate text-[11px] font-semibold text-slate-800">
                  {pkg.name} · {pkg.className} · {pkg.periodId} · {pkg.itemIds.length} item
                </span>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => openPackageModal(pkg)}
                    className="p-1 rounded text-slate-500 hover:text-[#1d63f5] cursor-pointer"
                    aria-label={`Edit paket ${pkg.name}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {!pkg.archivedAt && (
                    <button
                      type="button"
                      onClick={() => archivePaiPackage(pkg.id)}
                      className="p-1 rounded text-slate-500 hover:text-rose-600 cursor-pointer"
                      aria-label={`Arsipkan paket ${pkg.name}`}
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </ModalDialog>

      {/* Penyesuaian daftar item siswa */}
      <ModalDialog
        open={overrideModalOpen && canManagePaiProgress}
        onClose={() => setOverrideModalOpen(false)}
        title="Sesuaikan Daftar Item Siswa"
        subtitle={selectedStudent ? `${selectedStudent.name} · ${activePeriod.label}` : undefined}
        icon={<Sparkles className="w-5 h-5" />}
        tone="blue"
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setOverrideModalOpen(false)}
              className="px-3.5 py-1.5 rounded-md border border-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleSaveOverride}
              className="px-3.5 py-1.5 rounded-md bg-[#1d63f5] text-[11px] font-bold text-white cursor-pointer"
            >
              Simpan Penyesuaian
            </button>
          </>
        }
      >
        <div className="space-y-2">
          <p className="text-[10px] text-slate-500">
            Centang item yang aktif. Item dari paket yang dimatikan akan dikecualikan,
            item di luar paket yang dicentang akan ditambahkan. Riwayat nilai tidak dihapus.
          </p>
          <div className="max-h-80 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
            {activeItems.map((item) => {
              const checked =
                draftAdded.includes(item.id) ||
                (effectiveItems.some((entry) => entry.id === item.id) &&
                  !draftRemoved.includes(item.id));
              return (
                <label
                  key={item.id}
                  className="flex items-center gap-2 rounded-md bg-[#f8faff] px-2 py-1.5 text-[11px] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      if (checked) {
                        setDraftRemoved((prev) => Array.from(new Set([...prev, item.id])));
                        setDraftAdded((prev) => prev.filter((id) => id !== item.id));
                      } else {
                        setDraftAdded((prev) => Array.from(new Set([...prev, item.id])));
                        setDraftRemoved((prev) => prev.filter((id) => id !== item.id));
                      }
                    }}
                  />
                  <span className="font-semibold text-slate-800">{item.name}</span>
                  <span className="ml-auto text-[9px] text-slate-500">
                    {PAI_CATEGORY_LABELS[item.category]}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};
