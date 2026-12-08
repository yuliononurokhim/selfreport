import { AccountDraft, RoleId, Student, UserAccount } from '../types/slc';

export type ManageableAccountRole = Exclude<RoleId, 'siswa'>;

export interface AccountRoleMeta {
  role: ManageableAccountRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  iconBgClass: string;
}

export const ACCOUNT_ROLE_META: Record<ManageableAccountRole, AccountRoleMeta> = {
  admin: {
    role: 'admin',
    label: 'Admin Sekolah',
    shortLabel: 'Admin',
    description:
      'Mengelola akun, bobot penilaian, periode triwulan, dan konfigurasi seluruh aplikasi.',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    iconBgClass: 'from-[#4f46e5] to-[#312e81]',
  },
  guru_kelas: {
    role: 'guru_kelas',
    label: 'Guru Kelas',
    shortLabel: 'Guru Kelas',
    description:
      'Mengampu satu kelas, menilai siswa, memantau progres, dan menerbitkan rapor triwulan.',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    iconBgClass: 'from-[#16b864] to-[#0a7b40]',
  },
  guru_pai: {
    role: 'guru_pai',
    label: 'Guru PAI',
    shortLabel: 'Guru PAI',
    description:
      'Menilai indikator Pendidikan Agama Islam pada seluruh kelas sesuai bobot aktif.',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
    iconBgClass: 'from-[#7232f7] to-[#4613b8]',
  },
  guru_mengaji: {
    role: 'guru_mengaji',
    label: 'Guru Mengaji',
    shortLabel: 'Guru Mengaji',
    description:
      'Membimbing tahsin, hafalan, dan adab Al-Qur’an pada seluruh kelas.',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    iconBgClass: 'from-[#0ea5e9] to-[#0369a1]',
  },
  guru_pjok: {
    role: 'guru_pjok',
    label: 'Guru PJOK',
    shortLabel: 'Guru PJOK',
    description:
      'Menilai kebugaran, motorik, keluwesan gerak, dan sportivitas siswa.',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    iconBgClass: 'from-[#ff8800] to-[#d9480f]',
  },
  guru_bk: {
    role: 'guru_bk',
    label: 'Guru BK',
    shortLabel: 'Guru BK',
    description:
      'Mendampingi perkembangan afektif, sosial, bakat minat, dan inklusivitas siswa.',
    badgeClass: 'bg-pink-50 text-pink-800 border-pink-200',
    iconBgClass: 'from-[#ec4899] to-[#be185d]',
  },
  orang_tua: {
    role: 'orang_tua',
    label: 'Orang Tua / Wali',
    shortLabel: 'Orang Tua',
    description:
      'Mendampingi anak di rumah, mengisi observasi orang tua, dan mengesahkan rapor SLC.',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    iconBgClass: 'from-[#f59e0b] to-[#d97706]',
  },
};

export const ACCOUNT_ROLE_OPTIONS = Object.values(ACCOUNT_ROLE_META);

export const accountRoleMeta = (role: RoleId): AccountRoleMeta =>
  ACCOUNT_ROLE_META[
    (role === 'siswa' ? 'guru_kelas' : role) as ManageableAccountRole
  ];

export const buildAccountRoleLabel = (
  role: RoleId,
  assignedClass?: string
): string => {
  if (role === 'guru_kelas') {
    return assignedClass ? `Guru Kelas ${assignedClass}` : 'Guru Kelas';
  }
  if (role === 'siswa') return 'Siswa';
  return ACCOUNT_ROLE_META[role].label;
};

/** Ambil semua siswa yang terhubung ke sebuah akun orang tua. */
export const getLinkedStudentsForAccount = (
  account: Pick<
    UserAccount,
    'id' | 'role' | 'linkedStudentIds' | 'linkedStudentNis'
  >,
  students: Student[]
): Student[] => {
  if (account.role !== 'orang_tua') return [];
  const ids = account.linkedStudentIds ?? [];
  const nises = account.linkedStudentNis ?? [];
  return students.filter(
    (student) =>
      !student.archivedAt &&
      (ids.includes(student.id) ||
        nises.includes(student.nis) ||
        student.parentId === account.id)
  );
};

export const buildAccountScopeSummary = (
  draft: Pick<
    AccountDraft,
    'role' | 'assignedClass' | 'linkedStudentIds' | 'linkedStudentNis'
  >,
  students: Student[]
): string => {
  if (draft.role === 'admin') return 'Seluruh Sekolah';
  if (draft.role === 'guru_kelas') {
    return draft.assignedClass
      ? `Wali Kelas ${draft.assignedClass}`
      : 'Belum ditentukan kelasnya';
  }
  if (draft.role === 'orang_tua') {
    const ids = draft.linkedStudentIds ?? [];
    const nises = draft.linkedStudentNis ?? [];
    const linked = students.filter(
      (student) => ids.includes(student.id) || nises.includes(student.nis)
    );
    if (linked.length === 0) return 'Belum terhubung ke siswa';
    return `${linked.length} Anak: ${linked
      .map(
        (student) =>
          `${student.nickname} (${student.className} · NIS ${student.nis})`
      )
      .join(' & ')}`;
  }
  return 'Semua Kelas';
};

export const buildAccountDescription = (role: RoleId): string =>
  accountRoleMeta(role).description;

export const buildAccountFromDraft = (
  draft: AccountDraft,
  students: Student[],
  existingId?: string
): UserAccount => {
  const linkedStudentIds =
    draft.role === 'orang_tua' ? draft.linkedStudentIds ?? [] : undefined;
  const explicitNis = draft.role === 'orang_tua' ? draft.linkedStudentNis ?? [] : [];
  const derivedNis = (linkedStudentIds ?? [])
    .map((id) => students.find((student) => student.id === id)?.nis)
    .filter((nis): nis is string => Boolean(nis));
  const linkedStudentNis =
    draft.role === 'orang_tua'
      ? Array.from(new Set([...explicitNis, ...derivedNis]))
      : undefined;

  return {
    id: existingId ?? `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: draft.name.trim(),
    email: draft.email.trim().toLowerCase(),
    password: draft.password,
    role: draft.role,
    roleLabel: buildAccountRoleLabel(draft.role, draft.assignedClass),
    scopeSummary: buildAccountScopeSummary(draft, students),
    description: buildAccountDescription(draft.role),
    assignedClass:
      draft.role === 'guru_kelas' ? draft.assignedClass || undefined : undefined,
    linkedStudentIds,
    linkedStudentNis,
  };
};
