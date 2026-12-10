// Sinkronisasi state aplikasi ke Firebase Realtime Database.
//
// Data yang disinkronkan: siswa, penilaian, progress, periode, bobot, laporan
// yang sudah dipublikasikan, dan akun pengguna. `session` tetap lokal karena
// login bersifat per perangkat. Kata sandi akun ikut tersimpan di database,
// jadi gunakan Firebase Auth + rules ketat untuk produksi.
import { onValue, ref, set } from 'firebase/database';
import { firebaseDatabase } from './firebase';
import type { AppState, StudentAssessmentRecord, UserAccount } from '../types/slc';

export const CLOUD_STATE_PATH = 'slc_sd/state';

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
  return payload as CloudStatePayload;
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
    optionalRecord(value.publishedReports) &&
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
  await set(ref(firebaseDatabase, CLOUD_STATE_PATH), {
    schemaVersion: 1,
    updatedAt,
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
    if (localTime > remoteTime) {
      merged.push(localRecord);
    } else if (
      localTime === remoteTime &&
      stableStringify(localRecord) !== stableStringify(remoteRecord)
    ) {
      // Timestamp sama tetapi isi berbeda: utamakan data lokal agar input
      // pengguna tidak hilang.
      merged.push(localRecord);
    } else {
      merged.push(remoteRecord);
    }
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

/** Klasifikasi error Firebase agar UI bisa menampilkan pesan yang tepat. */
export function classifyCloudError(error: unknown): CloudSyncStatus {
  const code =
    isRecord(error) && typeof error.code === 'string' ? error.code : '';
  if (code.includes('permission-denied') || code.includes('PERMISSION_DENIED')) {
    return 'denied';
  }
  return 'offline';
}
