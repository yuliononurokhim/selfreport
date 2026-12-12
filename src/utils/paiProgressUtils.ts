import {
  AppState,
  PaiProgressItem,
  PaiProgressStatus,
  Student,
} from '../types/slc';

export const PAI_STATUS_OPTIONS: {
  id: PaiProgressStatus;
  label: string;
  activeClass: string;
}[] = [
  {
    id: 'belum_hafal',
    label: 'Belum Hafal',
    activeClass: 'bg-rose-600 text-white border-transparent',
  },
  {
    id: 'sedang_hafal',
    label: 'Sedang Hafal',
    activeClass: 'bg-amber-500 text-white border-transparent',
  },
  {
    id: 'lancar',
    label: 'Lancar',
    activeClass: 'bg-sky-600 text-white border-transparent',
  },
  {
    id: 'hafal',
    label: 'Hafal',
    activeClass: 'bg-gradient-to-r from-[#16b864] to-[#0d9448] text-white border-transparent',
  },
];

export const PAI_CATEGORY_LABELS = {
  hafalan_surat: 'Hafalan Surat',
  doa_harian: 'Doa Harian',
} as const;

export function getPaiStatusLabel(status?: PaiProgressStatus | null): string {
  return PAI_STATUS_OPTIONS.find((option) => option.id === status)?.label ?? 'Belum dinilai';
}

/** Kompatibilitas dengan level lama pada `progressScores`. */
export function legacyLevelToPaiStatus(level?: string): PaiProgressStatus | null {
  if (!level) return null;
  const normalized = level.trim().toLowerCase();
  if (['belum', 'belum hafal'].includes(normalized)) return 'belum_hafal';
  if (['proses', 'sedang hafal'].includes(normalized)) return 'sedang_hafal';
  if (normalized === 'lancar') return 'lancar';
  if (['tuntas', 'hafal'].includes(normalized)) return 'hafal';
  return null;
}

/**
 * Daftar aktif siswa = (item paket kelas/periode + item tambahan siswa)
 * dikurangi item yang dikecualikan siswa. Urutan: kategori lalu `order`.
 * Item arsip tetap disimpan supaya riwayat nilai tidak hilang.
 */
export function getPaiEffectiveItems(
  state: AppState,
  student: Student,
  periodId: string
): PaiProgressItem[] {
  const packages = state.paiPackages.filter(
    (pkg) =>
      !pkg.archivedAt &&
      (pkg.className === 'all' || pkg.className === student.className) &&
      (pkg.periodId === 'all' || pkg.periodId === periodId)
  );
  const override = state.paiStudentOverrides.find(
    (item) => item.studentId === student.id && item.periodId === periodId
  );

  const ids = new Set<string>();
  for (const pkg of packages) {
    for (const id of pkg.itemIds) ids.add(id);
  }
  for (const id of override?.addedItemIds ?? []) ids.add(id);
  for (const id of override?.removedItemIds ?? []) ids.delete(id);

  const itemsById = new Map(state.paiItems.map((item) => [item.id, item]));
  const categoryOrder = { hafalan_surat: 0, doa_harian: 1 } as const;

  return Array.from(ids)
    .map((id) => itemsById.get(id))
    .filter((item): item is PaiProgressItem => Boolean(item) && !item!.archivedAt)
    .sort((a, b) => {
      const categoryDiff = categoryOrder[a.category] - categoryOrder[b.category];
      return categoryDiff !== 0 ? categoryDiff : a.order - b.order;
    });
}

export function getPaiStatus(
  state: AppState,
  studentId: string,
  itemId: string,
  periodId: string
): PaiProgressStatus | null {
  const record = state.paiAssessments.find(
    (entry) => entry.studentId === studentId && entry.periodId === periodId
  );
  if (record?.statuses?.[itemId]) return record.statuses[itemId];

  // Fallback ke data lama agar riwayat yang sudah diisi tetap tampil.
  const legacyRecord = state.assessments.find(
    (entry) => entry.studentId === studentId && entry.periodId === periodId
  );
  return legacyLevelToPaiStatus(legacyRecord?.progressScores?.[itemId]);
}
