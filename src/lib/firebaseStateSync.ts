// Sinkronisasi state aplikasi ke Firebase Realtime Database.
//
// Data yang disinkronkan: siswa, penilaian, progress, periode, bobot, laporan
// yang sudah dipublikasikan, dan akun pengguna. `session` tetap lokal karena
// login bersifat per perangkat. Kata sandi akun ikut tersimpan di database,
// jadi gunakan Firebase Auth + rules ketat untuk produksi.
import { onValue, ref, serverTimestamp, set, update } from 'firebase/database';
import { firebaseDatabase } from './firebase';
import type {
  AppState,
  LoginActivityRecord,
  PaiAssessmentRecord,
  PaiProgressStatus,
  PaiProgressItem,
  PaiProgressPackage,
  PaiStudentOverride,
  RatingLevel,
  ProgressAssessmentItem,
  RoleAspectAssignment,
  RoleAspectAssignmentRole,
  RoleAspectAssignments,
  SchoolProfile,
  Student,
  StudentAssessmentRecord,
  UserAccount,
} from '../types/slc';

export const CLOUD_STATE_PATH = 'slc_sd/state';
export const CLOUD_LOGIN_ACTIVITIES_PATH = `${CLOUD_STATE_PATH}/loginActivities`;

export type CloudSyncStatus =
  | 'connecting'
  | 'syncing'
  | 'online'
  | 'offline'
  | 'denied';

/**
 * Akun ikut disinkronkan agar Admin dapat mengelola akun secara realtime dari
 * perangkat mana pun. `session` tetap per perangkat.
 * Catatan: kata sandi akun tersimpan plaintext di database. Aktifkan Firebase
 * Auth + rules ketat untuk produksi.
 */
export type CloudStatePayload = Omit<AppState, 'session' | 'accounts'> & {
  accounts?: UserAccount[];
};

export interface CloudSnapshot {
  payload: CloudStatePayload;
  updatedAt: number;
}

interface CloudEnvelope {
  schemaVersion: 1;
  updatedAt: number;
  data: unknown;
}

/**
 * Ambil bagian state yang disimpan di cloud.
 * `session` dikecualikan karena login bersifat per perangkat.
 */
export function toCloudPayload(state: AppState): CloudStatePayload {
  const payload = { ...state } as Partial<AppState>;
  delete payload.session;
  payload.loginActivities = [];
  return payload as CloudStatePayload;
}

export function subscribeLoginActivities(handlers: {
  onSnapshot: (records: LoginActivityRecord[]) => void;
  onError: (error: unknown) => void;
}): () => void {
  return onValue(
    ref(firebaseDatabase, CLOUD_LOGIN_ACTIVITIES_PATH),
    (snapshot) => {
      const value = snapshot.val();
      const records =
        value && typeof value === 'object'
          ? Object.values(value as Record<string, unknown>).filter(
              (record): record is LoginActivityRecord =>
                Boolean(record) &&
                typeof record === 'object' &&
                typeof (record as LoginActivityRecord).id === 'string' &&
                typeof (record as LoginActivityRecord).userId === 'string' &&
                typeof (record as LoginActivityRecord).userName === 'string' &&
                typeof (record as LoginActivityRecord).role === 'string' &&
                typeof (record as LoginActivityRecord).loginAt === 'string' &&
                typeof (record as LoginActivityRecord).lastSeenAt === 'string' &&
                typeof (record as LoginActivityRecord).updatedAt === 'string'
            )
          : [];
      handlers.onSnapshot(records);
    },
    handlers.onError
  );
}

export async function writeLoginActivityRecord(
  record: LoginActivityRecord
): Promise<void> {
  await set(
    ref(firebaseDatabase, `${CLOUD_LOGIN_ACTIVITIES_PATH}/${record.id}`),
    stripUndefinedDeep(record)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidCloudPayload(value: unknown): value is CloudStatePayload {
  if (!isRecord(value)) return false;
  // Realtime Database tidak menyimpan array/objek kosong, sehingga beberapa
  // field bisa hilang. Field yang hilang akan memakai nilai lokal.
  const optionalArray = (field: unknown) =>
    field === undefined || Array.isArray(field);
  const optionalRecord = (field: unknown) =>
    field === undefined || isRecord(field);
  const optionalPeriodMigrations = (field: unknown) =>
    field === undefined ||
    (isRecord(field) &&
      Object.values(field).every((periodId) => typeof periodId === 'string'));
  const optionalSchoolProfile = (field: unknown) =>
    field === undefined ||
    (isRecord(field) &&
      (field.name === undefined || typeof field.name === 'string') &&
      (field.logoUrl === undefined || typeof field.logoUrl === 'string'));
  return (
    value.version === 3 &&
    typeof value.activePeriodId === 'string' &&
    optionalArray(value.periods) &&
    optionalRecord(value.aspectWeights) &&
    optionalRecord(value.indicatorWeights) &&
    optionalRecord(value.evaluatorWeights) &&
    optionalArray(value.students) &&
    optionalArray(value.assessments) &&
    optionalArray(value.progressItems) &&
    optionalArray(value.paiItems) &&
    optionalArray(value.paiPackages) &&
    optionalArray(value.paiStudentOverrides) &&
    optionalArray(value.paiAssessments) &&
    optionalArray(value.loginActivities) &&
    optionalRecord(value.publishedReports) &&
    optionalRecord(value.deletedStudentIds) &&
    optionalRecord(value.deletedAccountIds) &&
    optionalPeriodMigrations(value.assessmentPeriodMigrations) &&
    optionalSchoolProfile(value.schoolProfile) &&
    (value.accounts === undefined || Array.isArray(value.accounts))
  );
}

function normalizeCloudSnapshot(raw: unknown): CloudSnapshot | null {
  if (!isRecord(raw)) return null;

  // Format amplop: { schemaVersion, updatedAt, data }.
  if ('data' in raw) {
    const envelope = raw as unknown as CloudEnvelope;
    if (!isValidCloudPayload(envelope.data)) return null;
    return {
      payload: envelope.data,
      updatedAt:
        typeof envelope.updatedAt === 'number' && Number.isFinite(envelope.updatedAt)
          ? envelope.updatedAt
          : 0,
    };
  }

  // Kompatibilitas: data langsung tanpa amplop.
  if (isValidCloudPayload(raw)) {
    return { payload: raw, updatedAt: 0 };
  }
  return null;
}

/**
 * Berlangganan perubahan state di cloud. `onSnapshot(null)` berarti node
 * belum ada (database kosong).
 */
export function subscribeCloudState(handlers: {
  onSnapshot: (snapshot: CloudSnapshot | null) => void;
  onError: (error: unknown) => void;
}): () => void {
  const stateRef = ref(firebaseDatabase, CLOUD_STATE_PATH);
  return onValue(
    stateRef,
    (snap) => {
      const raw = snap.val();
      if (raw == null) {
        handlers.onSnapshot(null);
        return;
      }
      const normalized = normalizeCloudSnapshot(raw);
      if (!normalized) {
        handlers.onError(new Error('Format data cloud tidak valid.'));
        return;
      }
      handlers.onSnapshot(normalized);
    },
    (error) => handlers.onError(error)
  );
}

/**
 * Realtime Database menolak nilai `undefined` di mana pun dalam objek. State
 * aplikasi memakai `undefined` untuk field opsional (mis. `linkedStudentIds`
 * atau `assignedClass` pada akun non-orang tua), jadi bersihkan dulu sebelum
 * menulis.
 */
function stripUndefinedDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item));
  }
  if (isRecord(value)) {
    const cleaned: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (item === undefined) continue;
      cleaned[key] = stripUndefinedDeep(item);
    }
    return cleaned;
  }
  return value;
}

/** Simpan state ke cloud beserta timestamp untuk resolusi konflik. */
export async function writeCloudState(
  payload: CloudStatePayload,
  updatedAt: number
): Promise<void> {
  await update(ref(firebaseDatabase, CLOUD_STATE_PATH), {
    schemaVersion: 1,
    updatedAt: serverTimestamp(),
    data: stripUndefinedDeep(payload),
  });
}

/** JSON.stringify dengan urutan key stabil agar perbandingan data konsisten. */
export function stableStringify(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (isRecord(value)) {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = sortKeys(value[key]);
    }
    return sorted;
  }
  return value;
}

function assessmentRecordKey(record: StudentAssessmentRecord): string {
  return `${record.studentId}::${record.periodId}`;
}

function assessmentRecordTime(record: StudentAssessmentRecord): number {
  const value =
    typeof record.updatedAt === 'string' ? Date.parse(record.updatedAt) : NaN;
  return Number.isFinite(value) ? value : 0;
}

function mergeProgressScoreFields(
  local: StudentAssessmentRecord,
  remote: StudentAssessmentRecord
): Pick<
  StudentAssessmentRecord,
  'progressScores' | 'progressScoreUpdatedAt'
> {
  const localScores = local.progressScores ?? {};
  const remoteScores = remote.progressScores ?? {};
  const localStamps = local.progressScoreUpdatedAt ?? {};
  const remoteStamps = remote.progressScoreUpdatedAt ?? {};
  const itemIds = new Set([
    ...Object.keys(localScores),
    ...Object.keys(remoteScores),
    ...Object.keys(localStamps),
    ...Object.keys(remoteStamps),
  ]);
  const progressScores: Record<string, string> = {};
  const progressScoreUpdatedAt: Record<string, string> = {};
  const localRecordTime = assessmentRecordTime(local);
  const remoteRecordTime = assessmentRecordTime(remote);

  for (const itemId of itemIds) {
    const hasLocalScore = Object.prototype.hasOwnProperty.call(localScores, itemId);
    const hasRemoteScore = Object.prototype.hasOwnProperty.call(remoteScores, itemId);
    const localStamp = localStamps[itemId];
    const remoteStamp = remoteStamps[itemId];
    let useLocal: boolean;

    if (localStamp && remoteStamp) {
      useLocal =
        timestampToMillis(localStamp) >= timestampToMillis(remoteStamp);
    } else if (localStamp) {
      useLocal = hasRemoteScore
        ? timestampToMillis(localStamp) >= remoteRecordTime
        : true;
    } else if (remoteStamp) {
      useLocal = hasLocalScore
        ? localRecordTime > timestampToMillis(remoteStamp)
        : false;
    } else if (hasLocalScore && hasRemoteScore) {
      useLocal = localRecordTime >= remoteRecordTime;
    } else {
      // Older clients do not write tombstones when clearing a score.
      useLocal = hasLocalScore;
    }

    const chosenScores = useLocal ? localScores : remoteScores;
    const chosenStamps = useLocal ? localStamps : remoteStamps;
    if (Object.prototype.hasOwnProperty.call(chosenScores, itemId)) {
      progressScores[itemId] = chosenScores[itemId];
    }
    if (chosenStamps[itemId]) {
      progressScoreUpdatedAt[itemId] = chosenStamps[itemId];
    }
  }

  return {
    progressScores:
      Object.keys(progressScores).length > 0 ? progressScores : undefined,
    progressScoreUpdatedAt:
      Object.keys(progressScoreUpdatedAt).length > 0
        ? progressScoreUpdatedAt
        : undefined,
  };
}

function chooseTimestampedField(
  key: string,
  localValue: unknown,
  remoteValue: unknown,
  localStamps: Record<string, string>,
  remoteStamps: Record<string, string>,
  localRecordTime: number,
  remoteRecordTime: number
): unknown {
  const localStamp = localStamps[key];
  const remoteStamp = remoteStamps[key];
  if (localStamp || remoteStamp) {
    return timestampToMillis(localStamp) >= timestampToMillis(remoteStamp)
      ? localValue
      : remoteValue;
  }
  return localRecordTime >= remoteRecordTime ? localValue : remoteValue;
}

function mergeAssessmentFieldFields(
  local: StudentAssessmentRecord,
  remote: StudentAssessmentRecord
): Partial<StudentAssessmentRecord> {
  const localStamps = local.fieldUpdatedAt ?? {};
  const remoteStamps = remote.fieldUpdatedAt ?? {};
  const localTime = assessmentRecordTime(local);
  const remoteTime = assessmentRecordTime(remote);

  const evaluatorScores: StudentAssessmentRecord['evaluatorScores'] = {};
  const roleSet = new Set([
    ...Object.keys(local.evaluatorScores ?? {}),
    ...Object.keys(remote.evaluatorScores ?? {}),
  ]);
  for (const role of roleSet) {
    const roleName = role as keyof typeof evaluatorScores;
    const localRole = local.evaluatorScores?.[roleName] ?? {};
    const remoteRole = remote.evaluatorScores?.[roleName] ?? {};
    const indicatorSet = new Set([...Object.keys(localRole), ...Object.keys(remoteRole)]);
    const mergedRole: Record<string, never> = {};
    for (const indicatorCode of indicatorSet) {
      const key = `evaluator:${role}:${indicatorCode}`;
      const chosen = chooseTimestampedField(
        key,
        localRole[indicatorCode],
        remoteRole[indicatorCode],
        localStamps,
        remoteStamps,
        localTime,
        remoteTime
      );
      if (chosen) (mergedRole as Record<string, unknown>)[indicatorCode] = chosen;
    }
    if (Object.keys(mergedRole).length > 0) {
      (evaluatorScores as Record<string, unknown>)[role] = mergedRole;
    }
  }

  const selfScores: Record<string, StudentAssessmentRecord['selfScores'][string]> = {};
  const selfKeys = new Set([
    ...Object.keys(local.selfScores ?? {}),
    ...Object.keys(remote.selfScores ?? {}),
  ]);
  for (const indicatorCode of selfKeys) {
    const chosen = chooseTimestampedField(
      `self:${indicatorCode}`,
      local.selfScores?.[indicatorCode],
      remote.selfScores?.[indicatorCode],
      localStamps,
      remoteStamps,
      localTime,
      remoteTime
    );
    if (chosen) selfScores[indicatorCode] = chosen as StudentAssessmentRecord['selfScores'][string];
  }

  const merged = {
    evaluatorScores,
    selfScores,
  } as Partial<StudentAssessmentRecord>;

  const aspectKeys = new Set([
    ...Object.keys(local.aspectSelfScores ?? {}),
    ...Object.keys(remote.aspectSelfScores ?? {}),
  ]);
  const aspectSelfScores: Record<string, RatingLevel> = {};
  for (const aspectId of aspectKeys) {
    const chosen = chooseTimestampedField(
      `aspectSelf:${aspectId}`,
      local.aspectSelfScores?.[aspectId],
      remote.aspectSelfScores?.[aspectId],
      localStamps,
      remoteStamps,
      localTime,
      remoteTime
    );
    if (chosen) aspectSelfScores[aspectId] = chosen as RatingLevel;
  }
  if (Object.keys(aspectSelfScores).length > 0) merged.aspectSelfScores = aspectSelfScores;

  for (const [field, key] of [
    ['studentReflection', 'reflection'],
    ['slcMood', 'mood'],
    ['parentSignOff', 'parentSignOff'],
    ['bkPositiveNote', 'bkPositiveNote'],
    ['bkConfidentialNote', 'bkConfidentialNote'],
  ] as const) {
    const chosen = chooseTimestampedField(
      key,
      local[field],
      remote[field],
      localStamps,
      remoteStamps,
      localTime,
      remoteTime
    );
    if (chosen !== undefined) (merged as Record<string, unknown>)[field] = chosen;
  }

  const teacherNotes: StudentAssessmentRecord['teacherNotes'] = {};
  const teacherRoles = new Set([
    ...Object.keys(local.teacherNotes ?? {}),
    ...Object.keys(remote.teacherNotes ?? {}),
  ]);
  for (const role of teacherRoles) {
    const roleName = role as keyof typeof teacherNotes;
    const chosen = chooseTimestampedField(
      `teacherNote:${role}`,
      local.teacherNotes?.[roleName],
      remote.teacherNotes?.[roleName],
      localStamps,
      remoteStamps,
      localTime,
      remoteTime
    );
    if (typeof chosen === 'string') (teacherNotes as Record<string, unknown>)[role] = chosen;
  }
  if (Object.keys(teacherNotes).length > 0) merged.teacherNotes = teacherNotes;

  merged.fieldUpdatedAt = Object.fromEntries(
    Object.keys({ ...localStamps, ...remoteStamps }).map((key) =>
      timestampToMillis(localStamps[key]) >= timestampToMillis(remoteStamps[key])
        ? [key, localStamps[key]]
        : [key, remoteStamps[key]]
    )
  );
  return merged;
}

function timestampToMillis(value: unknown): number {
  if (typeof value !== 'string' || !value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isUploadedImage(url: unknown): boolean {
  return typeof url === 'string' && url.startsWith('data:image/');
}

interface AssignmentFields {
  assignedAspectIds?: string[];
  assignmentUpdatedAt?: string;
}

/** Kredensial lokal yang lebih baru tidak boleh dikalahkan snapshot cloud lama. */
function mergeCredentialValue<T>(
  localValue: T | undefined,
  remoteValue: T | undefined,
  localStamp: unknown,
  remoteStamp: unknown
): T | undefined {
  if (!remoteValue) return localValue;
  if (!localValue) return remoteValue;
  return timestampToMillis(localStamp) > timestampToMillis(remoteStamp)
    ? localValue
    : remoteValue;
}

/**
 * Penugasan aspek juga ikut di-merge per akun/siswa. Tanpa ini, snapshot cloud
 * yang lebih baru (atau state lokal yang lebih baru) bisa menghilangkan
 * penugasan Admin sehingga akun guru/murid/orang tua melihat seluruh aspek.
 */
function mergeAssignmentFields(
  local: AssignmentFields | undefined,
  remote: AssignmentFields | undefined
): AssignmentFields {
  if (!remote) return local ?? {};
  if (!local) return remote;
  const localTime = timestampToMillis(local.assignmentUpdatedAt);
  const remoteTime = timestampToMillis(remote.assignmentUpdatedAt);
  if (localTime !== remoteTime) return remoteTime > localTime ? remote : local;
  // Data lama tanpa penanda: utamakan penugasan eksplisit, lalu biarkan kosong.
  if (remote.assignedAspectIds?.length) return remote;
  if (local.assignedAspectIds?.length) return local;
  return remote;
}

/**
 * Penanda waktu foto yang dipakai saat foto lokal diadopsi ke state yang
 * digabung. Data lama yang belum punya timestamp dianggap diperbarui saat
 * snapshot cloud ini dimproses, agar foto tidak bisa dihapus lagi oleh
 * snapshot yang masih tidak memiliki penanda.
 */
function latestPhotoStamp(updatedAt: unknown): string {
  return typeof updatedAt === 'string' && updatedAt
    ? updatedAt
    : new Date().toISOString();
}

/**
 * Tentukan apakah foto lokal harus dipertahankan saat menerima snapshot cloud.
 *
 * Sinkronisasi menyimpan seluruh state sekaligus, sehingga perangkat lain yang
 * masih memegang data lama bisa menghapus foto yang baru diunggah. Foto dengan
 * penanda waktu lebih baru menang; jika penanda waktu belum ada (data lama),
 * foto hasil unggahan (`data:image/...`) dianggap lebih disengaja daripada
 * avatar bawaan.
 */
function shouldKeepLocalPhoto(
  localUrl: unknown,
  remoteUrl: unknown,
  localUpdatedAt: unknown,
  remoteUpdatedAt: unknown
): boolean {
  const localTime = timestampToMillis(localUpdatedAt);
  const remoteTime = timestampToMillis(remoteUpdatedAt);
  if (localTime !== remoteTime) return localTime > remoteTime;
  return isUploadedImage(localUrl) && !isUploadedImage(remoteUrl);
}

/**
 * Gabungkan data siswa per `id`, dengan tetap mempertahankan foto profil lokal
 * yang lebih baru. Field lain (kelas, NIS, PIN, arsip) mengikuti cloud.
 */
export function mergeStudentRecords(
  local: Student[] | undefined,
  remote: Student[] | undefined,
  options?: { keepLocalOnly?: boolean }
): Student[] {
  const localRecords = Array.isArray(local) ? local : [];
  const remoteRecords = Array.isArray(remote) ? remote : [];
  const localById = new Map(localRecords.map((student) => [student.id, student]));

  const merged = remoteRecords.map((remoteStudent) => {
    const localStudent = localById.get(remoteStudent.id);
    if (!localStudent) return remoteStudent;
    const base = {
      ...remoteStudent,
      ...mergeAssignmentFields(localStudent, remoteStudent),
      pin: mergeCredentialValue(
        localStudent.pin,
        remoteStudent.pin,
        localStudent.pinUpdatedAt,
        remoteStudent.pinUpdatedAt
      )!,
      pinUpdatedAt: mergeCredentialValue(
        localStudent.pinUpdatedAt,
        remoteStudent.pinUpdatedAt,
        localStudent.pinUpdatedAt,
        remoteStudent.pinUpdatedAt
      ),
    };
    if (
      shouldKeepLocalPhoto(
        localStudent.avatarUrl,
        remoteStudent.avatarUrl,
        localStudent.avatarUpdatedAt,
        remoteStudent.avatarUpdatedAt
      )
    ) {
      return {
        ...base,
        avatarUrl: localStudent.avatarUrl,
        avatarUpdatedAt: latestPhotoStamp(localStudent.avatarUpdatedAt),
      };
    }
    return base;
  });

  if (options?.keepLocalOnly) {
    const remoteIds = new Set(remoteRecords.map((student) => student.id));
    merged.push(...localRecords.filter((student) => !remoteIds.has(student.id)));
  }
  return merged;
}

/**
 * Gabungkan akun per `id`, dengan tetap mempertahankan foto profil guru lokal
 * yang lebih baru. Data akun lain (peran, relasi anak, kata sandi) dari cloud.
 */
export function mergeAccountRecords(
  local: UserAccount[] | undefined,
  remote: UserAccount[] | undefined,
  options?: { keepLocalOnly?: boolean }
): UserAccount[] {
  const localRecords = Array.isArray(local) ? local : [];
  const remoteRecords = Array.isArray(remote) ? remote : [];
  const localById = new Map(localRecords.map((account) => [account.id, account]));

  const merged = remoteRecords.map((remoteAccount) => {
    const localAccount = localById.get(remoteAccount.id);
    if (!localAccount) return remoteAccount;
    const base = {
      ...remoteAccount,
      ...mergeAssignmentFields(localAccount, remoteAccount),
      password: mergeCredentialValue(
        localAccount.password,
        remoteAccount.password,
        localAccount.passwordUpdatedAt,
        remoteAccount.passwordUpdatedAt
      )!,
      passwordUpdatedAt: mergeCredentialValue(
        localAccount.passwordUpdatedAt,
        remoteAccount.passwordUpdatedAt,
        localAccount.passwordUpdatedAt,
        remoteAccount.passwordUpdatedAt
      ),
    };
    const localProfile = localAccount.teacherProfile;
    const localPhoto = localProfile?.photoUrl;
    if (!localPhoto) return base;
    const remoteProfile = remoteAccount.teacherProfile;
    if (
      shouldKeepLocalPhoto(
        localPhoto,
        remoteProfile?.photoUrl,
        localProfile?.photoUpdatedAt,
        remoteProfile?.photoUpdatedAt
      )
    ) {
      return {
        ...base,
        teacherProfile: {
          ...(remoteProfile ?? {}),
          photoUrl: localPhoto,
          photoUpdatedAt: latestPhotoStamp(localProfile?.photoUpdatedAt),
        },
      };
    }
    return base;
  });

  if (options?.keepLocalOnly) {
    const remoteIds = new Set(remoteRecords.map((account) => account.id));
    merged.push(...localRecords.filter((account) => !remoteIds.has(account.id)));
  }
  return merged;
}

export function mergeTombstones(
  local: Record<string, string> | undefined,
  remote: Record<string, string> | undefined
): Record<string, string> {
  const merged = { ...(remote ?? {}) };
  for (const [id, stamp] of Object.entries(local ?? {})) {
    if (timestampToMillis(stamp) >= timestampToMillis(merged[id])) {
      merged[id] = stamp;
    }
  }
  return merged;
}

/**
 * Gabungkan identitas sekolah dengan mempertahankan logo lokal yang lebih baru.
 */
export function mergeSchoolProfile(
  local: SchoolProfile | undefined,
  remote: SchoolProfile | undefined
): SchoolProfile | undefined {
  if (!local) return remote;
  if (!remote) return local;
  if (
    shouldKeepLocalPhoto(
      local.logoUrl,
      remote.logoUrl,
      local.logoUpdatedAt,
      remote.logoUpdatedAt
    )
  ) {
    return {
      ...remote,
      logoUrl: local.logoUrl,
      logoUpdatedAt: latestPhotoStamp(local.logoUpdatedAt),
    };
  }
  return remote;
}

/**
 * Gabungkan catatan penilaian lokal dan cloud per (siswa, periode).
 *
 * Sinkronisasi menyimpan seluruh state sekaligus, jadi snapshot cloud yang
 * datang beberapa detik setelah pengguna mengetuk jawaban bisa menimpa input
 * yang belum sempat terkirim. Dengan menggabungkan per catatan dan memilih
 * `updatedAt` terbaru, jawaban lokal yang masih tertunda tetap aman.
 * Catatan yang hanya ada di salah satu sisi juga tetap dipertahankan.
 */
export function mergeAssessmentRecords(
  local: StudentAssessmentRecord[] | undefined,
  remote: StudentAssessmentRecord[] | undefined,
  options?: {
    /**
     * Batasi catatan yang hanya ada di sisi lokal. Dipakai untuk mencegah data
     * demo bawaan ikut terkirim saat aplikasi pertama kali dibuka di perangkat
     * baru (sebelum state cloud diterima).
     */
    keepLocalOnly?: (record: StudentAssessmentRecord) => boolean;
  }
): StudentAssessmentRecord[] {
  const localRecords = Array.isArray(local) ? local : [];
  const remoteRecords = Array.isArray(remote) ? remote : [];

  const localByKey = new Map<string, StudentAssessmentRecord>();
  for (const record of localRecords) {
    localByKey.set(assessmentRecordKey(record), record);
  }

  const seen = new Set<string>();
  const merged: StudentAssessmentRecord[] = [];

  for (const remoteRecord of remoteRecords) {
    const key = assessmentRecordKey(remoteRecord);
    if (seen.has(key)) continue;
    seen.add(key);

    const localRecord = localByKey.get(key);
    if (!localRecord) {
      merged.push(remoteRecord);
      continue;
    }

    const localTime = assessmentRecordTime(localRecord);
    const remoteTime = assessmentRecordTime(remoteRecord);
    let preferredRecord: StudentAssessmentRecord;
    if (localTime > remoteTime) {
      preferredRecord = localRecord;
    } else if (
      localTime === remoteTime &&
      stableStringify(localRecord) !== stableStringify(remoteRecord)
    ) {
      // Timestamp sama tetapi isi berbeda: utamakan data lokal agar input
      // pengguna tidak hilang.
      preferredRecord = localRecord;
    } else {
      preferredRecord = remoteRecord;
    }
    merged.push({
      ...preferredRecord,
      ...mergeProgressScoreFields(localRecord, remoteRecord),
      ...mergeAssessmentFieldFields(localRecord, remoteRecord),
    });
  }

  for (const localRecord of localRecords) {
    const key = assessmentRecordKey(localRecord);
    if (seen.has(key)) continue;
    if (options?.keepLocalOnly && !options.keepLocalOnly(localRecord)) continue;
    seen.add(key);
    merged.push(localRecord);
  }

  return merged;
}

function mergePaiCollection<T extends { updatedAt?: string }>(
  local: T[] | undefined,
  remote: T[] | undefined,
  getKey: (record: T) => string
): T[] {
  const localRecords = Array.isArray(local) ? local : [];
  const remoteRecords = Array.isArray(remote) ? remote : [];
  const localByKey = new Map(localRecords.map((record) => [getKey(record), record]));
  const seen = new Set<string>();
  const merged: T[] = [];

  for (const remoteRecord of remoteRecords) {
    const key = getKey(remoteRecord);
    if (seen.has(key)) continue;
    seen.add(key);
    const localRecord = localByKey.get(key);
    if (!localRecord) {
      merged.push(remoteRecord);
      continue;
    }
    const localArchived = 'archivedAt' in localRecord &&
      typeof (localRecord as { archivedAt?: unknown }).archivedAt === 'string';
    const remoteArchived = 'archivedAt' in remoteRecord &&
      typeof (remoteRecord as { archivedAt?: unknown }).archivedAt === 'string';
    if (localArchived !== remoteArchived) {
      const localTime = timestampToMillis(localRecord.updatedAt);
      const remoteTime = timestampToMillis(remoteRecord.updatedAt);
      if (localTime > 0 || remoteTime > 0) {
        merged.push(localTime >= remoteTime ? localRecord : remoteRecord);
      } else {
        merged.push(localArchived ? localRecord : remoteRecord);
      }
    } else {
      merged.push(
        timestampToMillis(localRecord.updatedAt) >=
        timestampToMillis(remoteRecord.updatedAt)
          ? localRecord
          : remoteRecord
      );
    }
  }

  for (const localRecord of localRecords) {
    const key = getKey(localRecord);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(localRecord);
  }
  return merged;
}

export const mergePaiItems = (
  local: PaiProgressItem[] | undefined,
  remote: PaiProgressItem[] | undefined
): PaiProgressItem[] => mergePaiCollection(local, remote, (item) => item.id);

export const mergeProgressItems = (
  local: ProgressAssessmentItem[] | undefined,
  remote: ProgressAssessmentItem[] | undefined
): ProgressAssessmentItem[] =>
  mergePaiCollection(local, remote, (item) => item.id);

export const mergePaiPackages = (
  local: PaiProgressPackage[] | undefined,
  remote: PaiProgressPackage[] | undefined
): PaiProgressPackage[] => mergePaiCollection(local, remote, (pkg) => pkg.id);

export const mergePaiStudentOverrides = (
  local: PaiStudentOverride[] | undefined,
  remote: PaiStudentOverride[] | undefined
): PaiStudentOverride[] =>
  mergePaiCollection(
    local,
    remote,
    (override) => `${override.studentId}::${override.periodId}`
  );

const paiRecordKey = (record: PaiAssessmentRecord): string =>
  `${record.studentId}::${record.periodId}`;

/**
 * Gabungkan penilaian hafalan per (siswa, periode). Status lokal yang belum
 * sempat terkirim tidak boleh hilang saat snapshot cloud lebih baru datang.
 */
export function mergePaiAssessments(
  local: PaiAssessmentRecord[] | undefined,
  remote: PaiAssessmentRecord[] | undefined,
  options?: {
    keepLocalOnly?: (record: PaiAssessmentRecord) => boolean;
  }
): PaiAssessmentRecord[] {
  const localRecords = Array.isArray(local) ? local : [];
  const remoteRecords = Array.isArray(remote) ? remote : [];
  const localByKey = new Map(
    localRecords.map((record) => [paiRecordKey(record), record])
  );
  const seen = new Set<string>();
  const merged: PaiAssessmentRecord[] = [];

  for (const remoteRecord of remoteRecords) {
    const key = paiRecordKey(remoteRecord);
    if (seen.has(key)) continue;
    seen.add(key);
    const localRecord = localByKey.get(key);
    if (!localRecord) {
      merged.push(remoteRecord);
      continue;
    }
    const localStatuses = localRecord.statuses ?? {};
    const remoteStatuses = remoteRecord.statuses ?? {};
    const localStamps = localRecord.statusUpdatedAt ?? {};
    const remoteStamps = remoteRecord.statusUpdatedAt ?? {};
    const itemIds = new Set([
      ...Object.keys(localStatuses),
      ...Object.keys(remoteStatuses),
      ...Object.keys(localStamps),
      ...Object.keys(remoteStamps),
    ]);
    const statuses: Record<string, PaiProgressStatus> = {};
    const statusUpdatedAt: Record<string, string> = {};
    const localTime = timestampToMillis(localRecord.updatedAt);
    const remoteTime = timestampToMillis(remoteRecord.updatedAt);
    for (const itemId of itemIds) {
      const localStamp = localStamps[itemId];
      const remoteStamp = remoteStamps[itemId];
      const useLocal =
        localStamp || remoteStamp
          ? timestampToMillis(localStamp) >= timestampToMillis(remoteStamp)
          : localTime >= remoteTime;
      const chosenStatuses = useLocal ? localStatuses : remoteStatuses;
      const chosenStamps = useLocal ? localStamps : remoteStamps;
      if (Object.prototype.hasOwnProperty.call(chosenStatuses, itemId)) {
        statuses[itemId] = chosenStatuses[itemId];
      }
      if (chosenStamps[itemId]) statusUpdatedAt[itemId] = chosenStamps[itemId];
    }
    merged.push({
      ...localRecord,
      statuses,
      statusUpdatedAt:
        Object.keys(statusUpdatedAt).length > 0 ? statusUpdatedAt : undefined,
      updatedAt:
        timestampToMillis(localRecord.updatedAt) >= timestampToMillis(remoteRecord.updatedAt)
          ? localRecord.updatedAt
          : remoteRecord.updatedAt,
    });
  }

  for (const localRecord of localRecords) {
    const key = paiRecordKey(localRecord);
    if (seen.has(key)) continue;
    if (options?.keepLocalOnly && !options.keepLocalOnly(localRecord)) continue;
    seen.add(key);
    merged.push(localRecord);
  }
  return merged;
}

export function mergeLoginActivityRecords(
  local: LoginActivityRecord[] | undefined,
  remote: LoginActivityRecord[] | undefined
): LoginActivityRecord[] {
  const localRecords = Array.isArray(local) ? local : [];
  const remoteRecords = Array.isArray(remote) ? remote : [];
  const localById = new Map(localRecords.map((record) => [record.id, record]));
  const seen = new Set<string>();
  const merged: LoginActivityRecord[] = [];

  for (const remoteRecord of remoteRecords) {
    if (seen.has(remoteRecord.id)) continue;
    seen.add(remoteRecord.id);
    const localRecord = localById.get(remoteRecord.id);
    if (!localRecord) {
      merged.push(remoteRecord);
      continue;
    }
    merged.push(
      timestampToMillis(localRecord.updatedAt) >=
      timestampToMillis(remoteRecord.updatedAt)
        ? localRecord
        : remoteRecord
    );
  }

  for (const localRecord of localRecords) {
    if (seen.has(localRecord.id)) continue;
    seen.add(localRecord.id);
    merged.push(localRecord);
  }
  return merged;
}

/** Klasifikasi error Firebase agar UI bisa menampilkan pesan yang tepat. */
export function classifyCloudError(error: unknown): CloudSyncStatus {
  const code =
    isRecord(error) && typeof error.code === 'string' ? error.code : '';
  if (code.includes('permission-denied') || code.includes('PERMISSION_DENIED')) {
    return 'denied';
  }
  return 'offline';
}
function normalizeRoleAssignment(
  value: unknown
): RoleAspectAssignment | undefined {
  if (!isRecord(value)) return undefined;
  const ids = Array.isArray(value.aspectIds)
    ? value.aspectIds.filter((id): id is string => typeof id === 'string')
    : [];
  if (ids.length === 0 && typeof value.updatedAt !== 'string') return undefined;
  return {
    aspectIds: ids,
    ...(typeof value.updatedAt === 'string' && value.updatedAt
      ? { updatedAt: value.updatedAt }
      : {}),
  };
}

/** Merge penugasan massal per peran (Orang Tua / Murid) secara timestamp-aware. */
export function mergeRoleAspectAssignments(
  local: RoleAspectAssignments | undefined,
  remote: RoleAspectAssignments | undefined
): RoleAspectAssignments | undefined {
  const normalizeMap = (value: unknown): RoleAspectAssignments | undefined => {
    if (!isRecord(value)) return undefined;
    const result: RoleAspectAssignments = {};
    for (const role of ['orang_tua', 'siswa'] as RoleAspectAssignmentRole[]) {
      const normalized = normalizeRoleAssignment(value[role]);
      if (normalized) result[role] = normalized;
    }
    return Object.keys(result).length > 0 ? result : undefined;
  };
  const safeLocal = normalizeMap(local);
  const safeRemote = normalizeMap(remote);
  if (!safeLocal && !safeRemote) return undefined;
  local = safeLocal;
  remote = safeRemote;
  const roles: RoleAspectAssignmentRole[] = ['orang_tua', 'siswa'];
  const merged: RoleAspectAssignments = {};
  for (const role of roles) {
    const l = normalizeRoleAssignment(local?.[role]);
    const r = normalizeRoleAssignment(remote?.[role]);
    if (!l && !r) continue;
    if (!l) {
      merged[role] = r;
      continue;
    }
    if (!r) {
      merged[role] = l;
      continue;
    }
    const lt = timestampToMillis(l.updatedAt);
    const rt = timestampToMillis(r.updatedAt);
    if (lt !== rt) {
      merged[role] = rt > lt ? r : l;
      continue;
    }
    // Tanpa/timestamp sama: pilih yang eksplisit (punya aspek), lalu remote.
    if (r.aspectIds.length > 0 && l.aspectIds.length === 0) merged[role] = r;
    else if (l.aspectIds.length > 0 && r.aspectIds.length === 0) merged[role] = l;
    else merged[role] = r;
  }
  return Object.keys(merged).length > 0 ? merged : undefined;
}
