import { assetUrl } from './assetUrl';

export const STUDENT_AVATAR_POOL = [
  assetUrl('/src/assets/images/avatar_student_1_1795411821471.jpg'),
  assetUrl('/src/assets/images/avatar_student_2_1795411821585.jpg'),
  assetUrl('/src/assets/images/avatar_student_3_1795411822037.jpg'),
  assetUrl('/src/assets/images/avatar_student_4_1795411821553.jpg'),
  assetUrl('/src/assets/images/avatar_student_5_1795411821679.jpg'),
  assetUrl('/src/assets/images/avatar_student_6_1795411821848.jpg'),
];

const AVATAR_INDEXES_BY_GENDER: Record<'L' | 'P', number[]> = {
  L: [0, 2, 5],
  P: [1, 3, 4],
};

export function normalizeStudentGender(value: unknown): 'L' | 'P' {
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  if (['p', 'perempuan', 'wanita', 'female', 'f', 'pr'].includes(normalized)) {
    return 'P';
  }
  return 'L';
}

export function getDefaultStudentAvatar(
  gender: unknown,
  seed = 0
): string {
  const normalizedGender = normalizeStudentGender(gender);
  const indexes = AVATAR_INDEXES_BY_GENDER[normalizedGender];
  const index = Math.abs(seed) % indexes.length;
  return STUDENT_AVATAR_POOL[indexes[index]];
}

export function normalizeStudentAvatar<T extends {
  gender: unknown;
  avatarUrl?: string;
}>(student: T, seed = 0): T & { gender: 'L' | 'P'; avatarUrl: string } {
  const gender = normalizeStudentGender(student.gender);
  const avatarUrl =
    student.avatarUrl && !STUDENT_AVATAR_POOL.includes(student.avatarUrl)
      ? student.avatarUrl
      : getDefaultStudentAvatar(gender, seed);
  return { ...student, gender, avatarUrl };
}
