// Sinkronisasi state aplikasi ke Firebase Realtime Database.
//
// Data yang disinkronkan: siswa, penilaian, progress, periode, bobot, dan
// laporan yang sudah dipublikasikan. `session` (login per perangkat) dan
// `accounts` (berisi kata sandi) TIDAK disinkronkan demi keamanan.
import { onValue, ref, set } from 'firebase/database';
import { firebaseDatabase } from './firebase';
import type { AppState } from '../types/slc';

export const CLOUD_STATE_PATH = 'slc_sd/state';

export type CloudSyncStatus = 'connecting' | 'online' | 'offline' | 'denied';

export type CloudStatePayload = Omit<AppState, 'session' | 'accounts'>;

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
 * Ambil bagian state yang boleh disimpan di cloud.
 * `accounts` sengaja dikecualikan karena menyimpan kata sandi plaintext.
 */
export function toCloudPayload(state: AppState): CloudStatePayload {
  const payload = { ...state } as Partial<AppState>;
  delete payload.session;
  delete payload.accounts;
  return payload as CloudStatePayload;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidCloudPayload(value: unknown): value is CloudStatePayload {
  if (!isRecord(value)) return false;
  return (
    value.version === 3 &&
    typeof value.activePeriodId === 'string' &&
    Array.isArray(value.periods) &&
    isRecord(value.aspectWeights) &&
    isRecord(value.indicatorWeights) &&
    isRecord(value.evaluatorWeights) &&
    Array.isArray(value.students) &&
    Array.isArray(value.assessments) &&
    Array.isArray(value.progressItems) &&
    isRecord(value.publishedReports)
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

/** Simpan state ke cloud beserta timestamp untuk resolusi konflik. */
export async function writeCloudState(
  payload: CloudStatePayload,
  updatedAt: number
): Promise<void> {
  await set(ref(firebaseDatabase, CLOUD_STATE_PATH), {
    schemaVersion: 1,
    updatedAt,
    data: payload,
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

/** Klasifikasi error Firebase agar UI bisa menampilkan pesan yang tepat. */
export function classifyCloudError(error: unknown): CloudSyncStatus {
  const code =
    isRecord(error) && typeof error.code === 'string' ? error.code : '';
  if (code.includes('permission-denied') || code.includes('PERMISSION_DENIED')) {
    return 'denied';
  }
  return 'offline';
}
