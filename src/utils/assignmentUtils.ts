import { MASTER_ASPECTS } from '../data/seedData';
import {
  AdultEvaluatorRole,
  AppState,
  Aspect,
  EvaluatorWeightMap,
  Indicator,
  RoleAspectAssignmentRole,
  RoleId,
  Student,
  UserAccount,
} from '../types/slc';
import {
  getAssignedIndicatorsForRole,
  isAdultEvaluatorRole,
} from './calculationEngine';

/**
 * Penugasan bersifat opsional. Bila belum pernah ditugaskan, semua aspek
 * yang sesuai bobot perannya tetap dapat dinilai (kompatibel dengan data lama).
 */
export const hasActiveAssignment = (ids?: string[]): boolean =>
  Array.isArray(ids) && ids.length > 0;

/** Urutkan & bersihkan id aspek agar konsisten dengan master rubrik. */
export const normalizeAspectIds = (aspectIds: string[]): string[] => {
  const unique = new Set(aspectIds);
  return MASTER_ASPECTS.filter((aspect) => unique.has(aspect.id)).map(
    (aspect) => aspect.id
  );
};

export const getActiveAssignment = (ids?: string[]): string[] | null =>
  hasActiveAssignment(ids) ? normalizeAspectIds(ids as string[]) : null;

/**
 * Penugasan efektif:
 * - Guru: per akun (assignedAspectIds pada akun).
 * - Orang Tua: massal per peran (state.roleAspectAssignments.orang_tua),
 *   dengan fallback ke penugasan akun lama agar data lama tetap terbaca.
 * - Murid: massal per peran (state.roleAspectAssignments.siswa),
 *   dengan fallback ke penugasan siswa lama.
 */
export function getEffectiveAssignmentForAccount(
  account: Pick<UserAccount, 'role' | 'assignedAspectIds'> | null | undefined,
  roleAssignments?: AppState['roleAspectAssignments']
): string[] | undefined {
  if (!account) return undefined;
  if (account.role === 'orang_tua') {
    const roleIds = roleAssignments?.orang_tua?.aspectIds;
    return hasActiveAssignment(roleIds)
      ? normalizeAspectIds(roleIds as string[])
      : hasActiveAssignment(account.assignedAspectIds)
      ? normalizeAspectIds(account.assignedAspectIds as string[])
      : undefined;
  }
  // Guru/admin: per akun.
  return hasActiveAssignment(account.assignedAspectIds)
    ? normalizeAspectIds(account.assignedAspectIds as string[])
    : undefined;
}

export function getEffectiveAssignmentForStudent(
  student: Pick<Student, 'assignedAspectIds'> | null | undefined,
  roleAssignments?: AppState['roleAspectAssignments']
): string[] | undefined {
  const roleIds = roleAssignments?.siswa?.aspectIds;
  if (hasActiveAssignment(roleIds)) return normalizeAspectIds(roleIds as string[]);
  if (hasActiveAssignment(student?.assignedAspectIds)) {
    return normalizeAspectIds(student!.assignedAspectIds as string[]);
  }
  return undefined;
}

export function getRoleAssignment(
  role: RoleAspectAssignmentRole,
  roleAssignments?: AppState['roleAspectAssignments']
): string[] | undefined {
  const ids = roleAssignments?.[role]?.aspectIds;
  return hasActiveAssignment(ids) ? normalizeAspectIds(ids as string[]) : undefined;
}

export function getRoleAssignmentUpdatedAt(
  role: RoleAspectAssignmentRole,
  roleAssignments?: AppState['roleAspectAssignments']
): string | undefined {
  return roleAssignments?.[role]?.updatedAt;
}

/**
 * Ambiguitas penugasan per peran: siswa memakai penugasan massal peran siswa,
 * penilai dewasa memakai penugasan akun (guru) atau massal peran (orang tua).
 * Dipakai semua halaman agar aturan yang sama berlaku di form penilaian,
 * dashboard, audit, dan monitoring.
 */
export function getViewerAssignedAspectIds(
  role: RoleId,
  account: UserAccount | null | undefined,
  student: Student | null | undefined,
  roleAssignments?: AppState['roleAspectAssignments']
): string[] | undefined {
  if (role === 'siswa') return getEffectiveAssignmentForStudent(student, roleAssignments);
  return getEffectiveAssignmentForAccount(account, roleAssignments);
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

export const getAssignedAspects = (assignedAspectIds?: string[]): Aspect[] =>
  filterAspectsByAssignment(MASTER_ASPECTS, assignedAspectIds);

export const getAssignedIndicatorsForAccount = (
  account: UserAccount | null,
  evaluatorWeights: Record<string, EvaluatorWeightMap>,
  roleAssignments?: AppState['roleAspectAssignments']
): Indicator[] => {
  if (!account) return [];
  const roleIndicators = getAssignedIndicatorsForRole(account.role, evaluatorWeights);
  return filterIndicatorsByAssignment(
    roleIndicators,
    getEffectiveAssignmentForAccount(account, roleAssignments)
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
    (indicator) => (Number(evaluatorWeights[indicator.code]?.[role]) || 0) > 0
  ).length;
};

/** Hitung unit aspek efektif (untuk tampilan ringkasan). */
export const getAssessmentUnitCount = (
  account: UserAccount,
  roleAssignments?: AppState['roleAspectAssignments']
): number => {
  const ids = getEffectiveAssignmentForAccount(account, roleAssignments);
  return hasActiveAssignment(ids) ? ids!.length : MASTER_ASPECTS.length;
};
