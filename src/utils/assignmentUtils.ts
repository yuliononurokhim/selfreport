import { MASTER_ASPECTS } from '../data/seedData';
import {
  AdultEvaluatorRole,
  Aspect,
  EvaluatorWeightMap,
  Indicator,
  RoleId,
  Student,
  UserAccount,
} from '../types/slc';
import {
  getAssignedIndicatorsForRole,
  isAdultEvaluatorRole,
} from './calculationEngine';

/**
 * Penugasan bersifat opsional. Bila akun belum pernah ditugaskan, semua aspek
 * yang sesuai bobot perannya tetap dapat dinilai (kompatibel dengan data lama).
 */
export const hasActiveAssignment = (ids?: string[]): boolean =>
  Array.isArray(ids) && ids.length > 0;

/**
 * Ambiguitas penugasan per peran: siswa memakai data siswa, penilai dewasa
 * (guru/orang tua) memakai data akun. Dipakai semua halaman agar aturan yang
 * sama berlaku di form penilaian maupun halaman ringkasan.
 */
export function getViewerAssignedAspectIds(
  role: RoleId,
  account: UserAccount | null | undefined,
  student: Student | null | undefined
): string[] | undefined {
  if (role === 'siswa') return student?.assignedAspectIds;
  return account?.assignedAspectIds;
}

/** Filter daftar aspek milik viewer. Kosong = semua aspek (kompatibel data lama). */
export function filterAspectsByViewerAssignment<T extends { id: string }>(
  aspects: T[],
  assignedAspectIds?: string[]
): T[] {
  if (!hasActiveAssignment(assignedAspectIds)) return aspects;
  const allowed = new Set(assignedAspectIds);
  return aspects.filter((aspect) => allowed.has(aspect.id));
}

export const getActiveAssignment = (
  ids?: string[]
): string[] | null => (hasActiveAssignment(ids) ? (ids as string[]) : null);

/** Urutkan & bersihkan id aspek agar konsisten dengan master rubrik. */
export const normalizeAspectIds = (aspectIds: string[]): string[] => {
  const unique = new Set(aspectIds);
  return MASTER_ASPECTS.filter((aspect) => unique.has(aspect.id)).map(
    (aspect) => aspect.id
  );
};

export const filterIndicatorsByAssignment = (
  indicators: Indicator[],
  assignedAspectIds?: string[]
): Indicator[] => {
  const assignment = getActiveAssignment(assignedAspectIds);
  if (!assignment) return indicators;
  const allowed = new Set(assignment);
  return indicators.filter((indicator) => allowed.has(indicator.aspectId));
};

export const filterAspectsByAssignment = (
  aspects: Aspect[],
  assignedAspectIds?: string[]
): Aspect[] => {
  const assignment = getActiveAssignment(assignedAspectIds);
  if (!assignment) return aspects;
  const allowed = new Set(assignment);
  return aspects.filter((aspect) => allowed.has(aspect.id));
};

export const getAssignedAspects = (
  assignedAspectIds?: string[]
): Aspect[] => filterAspectsByAssignment(MASTER_ASPECTS, assignedAspectIds);

export const getAssignedIndicatorsForAccount = (
  account: UserAccount | null,
  evaluatorWeights: Record<string, EvaluatorWeightMap>
): Indicator[] => {
  if (!account) return [];
  const roleIndicators = getAssignedIndicatorsForRole(
    account.role,
    evaluatorWeights
  );
  return filterIndicatorsByAssignment(
    roleIndicators,
    account.assignedAspectIds
  );
};

export const isAccountAssessable = (account: UserAccount): boolean =>
  account.role !== 'admin' &&
  account.role !== 'siswa' &&
  isAdultEvaluatorRole(account.role);

/**
 * Jumlah indikator dalam satu aspek yang dapat dinilai oleh sebuah peran
 * berdasarkan bobot penilai aktif. Dipakai untuk menonaktifkan aspek yang
 * tidak relevan pada form penugasan Admin.
 */
export const getAspectEligibleIndicatorCount = (
  role: AdultEvaluatorRole,
  aspectId: string,
  evaluatorWeights: Record<string, EvaluatorWeightMap>
): number => {
  const aspect = MASTER_ASPECTS.find((item) => item.id === aspectId);
  if (!aspect) return 0;
  return aspect.indicators.filter(
    (indicator) =>
      (Number(evaluatorWeights[indicator.code]?.[role]) || 0) > 0
  ).length;
};

export const getAssessmentUnitCount = (account: UserAccount): number =>
  hasActiveAssignment(account.assignedAspectIds)
    ? account.assignedAspectIds!.length
    : MASTER_ASPECTS.length;
