import * as XLSX from 'xlsx';
import { Student } from '../types/slc';
import { assetUrl } from './assetUrl';

export const STUDENT_AVATAR_POOL = [
  assetUrl('/src/assets/images/avatar_student_1_1795411821471.jpg'),
  assetUrl('/src/assets/images/avatar_student_2_1795411821585.jpg'),
  assetUrl('/src/assets/images/avatar_student_3_1795411822037.jpg'),
  assetUrl('/src/assets/images/avatar_student_4_1795411821553.jpg'),
  assetUrl('/src/assets/images/avatar_student_5_1795411821679.jpg'),
  assetUrl('/src/assets/images/avatar_student_6_1795411821848.jpg'),
];

export interface ParsedStudentRow {
  rowNumber: number;
  nis: string;
  name: string;
  nickname: string;
  className: string;
  gender: 'L' | 'P';
  pin: string;
  hobby: string;
  quote: string;
  isUpdate: boolean;
}

export interface ExcelParseResult {
  students: ParsedStudentRow[];
  detectedClasses: string[];
  newClasses: string[];
  warnings: string[];
  errors: string[];
  sheetNamesFound: string[];
}

export function normalizeClassName(raw: unknown): string {
  let str = String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!str) return '';
  str = str.replace(/^(kelas|kls|class)\s+/i, '').trim();
  // Uppercase compact class codes like "4a", "2b", "10c"
  if (/^[0-9]{1,2}[a-zA-Z]{1,2}$/.test(str)) {
    return str.toUpperCase();
  }
  return str;
}

export function naturalSortClasses(classes: Iterable<string>): string[] {
  const unique = Array.from(
    new Set(
      Array.from(classes)
        .map((c) => normalizeClassName(c))
        .filter(Boolean)
    )
  );
  return unique.sort((a, b) =>
    a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' })
  );
}

function normalizeHeader(raw: unknown): string {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/[_/()-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePin(raw: unknown): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return '1234';
  if (digits.length >= 4) return digits.slice(0, 4);
  return digits.padStart(4, '0');
}

function normalizeGender(raw: unknown): 'L' | 'P' {
  const val = String(raw ?? '').trim().toLowerCase();
  if (
    val === 'p' ||
    val === 'perempuan' ||
    val === 'wanita' ||
    val === 'female' ||
    val === 'f' ||
    val === 'pr'
  ) {
    return 'P';
  }
  return 'L';
}

function buildWorkbookFromData(
  studentRows: Array<Record<string, string>>,
  classRows: Array<Record<string, string>>
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  const wsStudents = XLSX.utils.json_to_sheet(studentRows, {
    header: [
      'NIS',
      'Nama Lengkap',
      'Nama Panggilan',
      'Kelas',
      'Jenis Kelamin (L/P)',
      'PIN Login (4 Digit)',
      'Hobi / Minat',
      'Motto / Quote Siswa',
    ],
  });
  wsStudents['!cols'] = [
    { wch: 14 },
    { wch: 28 },
    { wch: 18 },
    { wch: 12 },
    { wch: 22 },
    { wch: 20 },
    { wch: 30 },
    { wch: 44 },
  ];
  XLSX.utils.book_append_sheet(wb, wsStudents, 'Data Siswa');

  const wsClasses = XLSX.utils.json_to_sheet(classRows, {
    header: ['Nama Kelas', 'Keterangan (Opsional)'],
  });
  wsClasses['!cols'] = [{ wch: 18 }, { wch: 38 }];
  XLSX.utils.book_append_sheet(wb, wsClasses, 'Daftar Kelas');

  const guideRows = [
    {
      Kolom: 'NIS',
      Keterangan: 'Nomor Induk Siswa unik. Jika sama dengan siswa yang sudah ada, data siswa akan diperbarui.',
      Contoh: '20260401',
    },
    {
      Kolom: 'Nama Lengkap',
      Keterangan: 'Wajib diisi. Nama lengkap siswa SD.',
      Contoh: 'Zahra Alifa Putri',
    },
    {
      Kolom: 'Nama Panggilan',
      Keterangan: 'Opsional. Jika dikosongkan otomatis diambil dari kata pertama Nama Lengkap.',
      Contoh: 'Zahra',
    },
    {
      Kolom: 'Kelas',
      Keterangan: 'Wajib diisi. Contoh: 1A, 2B, 4A, 5B. Kelas baru otomatis ditambahkan ke aplikasi.',
      Contoh: '5A',
    },
    {
      Kolom: 'Jenis Kelamin (L/P)',
      Keterangan: 'Isi L (Laki-laki) atau P (Perempuan). Default: L.',
      Contoh: 'P',
    },
    {
      Kolom: 'PIN Login (4 Digit)',
      Keterangan: '4 angka untuk masuk portal siswa. Jika kosong diisi 1234 (angka nol di depan tetap aman).',
      Contoh: '1234',
    },
    {
      Kolom: 'Hobi / Minat',
      Keterangan: 'Opsional. Ditampilkan di profil siswa dan pembuka presentasi SLC.',
      Contoh: 'Melukis & sains alam',
    },
    {
      Kolom: 'Motto / Quote Siswa',
      Keterangan: 'Opsional. Kalimat penyemangat siswa.',
      Contoh: 'Siap belajar dan bertumbuh bersama teman-teman!',
    },
    {
      Kolom: 'Sheet Daftar Kelas',
      Keterangan: 'Opsional. Berguna jika ingin mendaftarkan nama kelas baru meskipun siswanya belum diisi.',
      Contoh: '1A, 3B, 5A',
    },
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 24 }, { wch: 64 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan Pengisian');

  return wb;
}

export function downloadStudentClassTemplate(): void {
  const sampleStudents = [
    {
      NIS: '20260405',
      'Nama Lengkap': 'Zahra Alifa Putri',
      'Nama Panggilan': 'Zahra',
      Kelas: '4A',
      'Jenis Kelamin (L/P)': 'P',
      'PIN Login (4 Digit)': '4123',
      'Hobi / Minat': 'Melukis & sains alam',
      'Motto / Quote Siswa': 'Belajar bersama teman membuatku semakin semangat!',
    },
    {
      NIS: '20260501',
      'Nama Lengkap': 'Hafizh Ramadhan',
      'Nama Panggilan': 'Hafizh',
      Kelas: '5A',
      'Jenis Kelamin (L/P)': 'L',
      'PIN Login (4 Digit)': '5123',
      'Hobi / Minat': 'Robotika & membaca ensiklopedia',
      'Motto / Quote Siswa': 'Setiap percobaan baru adalah petualangan ilmu.',
    },
    {
      NIS: '20260502',
      'Nama Lengkap': 'Salma Khairunnisa',
      'Nama Panggilan': 'Salma',
      Kelas: '5A',
      'Jenis Kelamin (L/P)': 'P',
      'PIN Login (4 Digit)': '5234',
      'Hobi / Minat': 'Menulis cerita & tahfidz',
      'Motto / Quote Siswa': 'Tekun berlatih setiap hari membawa hasil terbaik.',
    },
    {
      NIS: '20260101',
      'Nama Lengkap': 'Arkananta Putra',
      'Nama Panggilan': 'Arka',
      Kelas: '1B',
      'Jenis Kelamin (L/P)': 'L',
      'PIN Login (4 Digit)': '1122',
      'Hobi / Minat': 'Menyusun balok & menggambar dinosaurus',
      'Motto / Quote Siswa': 'Aku suka mencoba hal baru di sekolah!',
    },
  ];

  const sampleClasses = [
    { 'Nama Kelas': '1B', 'Keterangan (Opsional)': 'Kelas 1 Bawah' },
    { 'Nama Kelas': '2B', 'Keterangan (Opsional)': 'Kelas 2 Bawah' },
    { 'Nama Kelas': '4A', 'Keterangan (Opsional)': 'Kelas 4 Atas' },
    { 'Nama Kelas': '5A', 'Keterangan (Opsional)': 'Kelas 5 Atas (Baru)' },
  ];

  const wb = buildWorkbookFromData(sampleStudents, sampleClasses);
  XLSX.writeFile(wb, 'Template_Siswa_dan_Kelas_SLC.xlsx');
}

export function exportCurrentStudentsToExcel(
  students: Student[],
  classNames: string[]
): void {
  const studentRows = students.map((s) => ({
    NIS: s.nis,
    'Nama Lengkap': s.name,
    'Nama Panggilan': s.nickname,
    Kelas: s.className,
    'Jenis Kelamin (L/P)': s.gender,
    'PIN Login (4 Digit)': s.pin,
    'Hobi / Minat': s.hobby,
    'Motto / Quote Siswa': s.quote,
  }));

  const sortedClasses = naturalSortClasses([
    ...classNames,
    ...students.map((s) => s.className),
  ]);
  const classRows = sortedClasses.map((cls) => ({
    'Nama Kelas': cls,
    'Keterangan (Opsional)': `Kelas ${cls}`,
  }));

  const wb = buildWorkbookFromData(studentRows, classRows);
  XLSX.writeFile(wb, 'Data_Siswa_dan_Kelas_SLC.xlsx');
}

function findColumnKey(
  headers: string[],
  candidates: string[]
): string | null {
  const normalizedMap = new Map<string, string>();
  for (const h of headers) {
    normalizedMap.set(normalizeHeader(h), h);
  }
  for (const candidate of candidates) {
    const exact = normalizedMap.get(candidate);
    if (exact) return exact;
  }
  for (const [norm, original] of normalizedMap.entries()) {
    if (candidates.some((c) => norm.includes(c))) {
      return original;
    }
  }
  return null;
}

export async function parseStudentClassExcel(
  file: File,
  existingStudents: Student[],
  existingClasses: string[]
): Promise<ExcelParseResult> {
  const warnings: string[] = [];
  const errors: string[] = [];

  let workbook: XLSX.WorkBook;
  try {
    const buffer = await file.arrayBuffer();
    workbook = XLSX.read(buffer, { type: 'array' });
  } catch {
    return {
      students: [],
      detectedClasses: [],
      newClasses: [],
      warnings: [],
      errors: [
        'File tidak dapat dibaca. Pastikan file berformat Excel (.xlsx / .xls) atau CSV yang valid.',
      ],
      sheetNamesFound: [],
    };
  }

  const sheetNames = workbook.SheetNames;
  if (sheetNames.length === 0) {
    return {
      students: [],
      detectedClasses: [],
      newClasses: [],
      warnings: [],
      errors: ['Workbook Excel kosong dan tidak memiliki sheet data.'],
      sheetNamesFound: [],
    };
  }

  // Locate student sheet and optional class sheet
  const studentSheetName =
    sheetNames.find((n) => /siswa|murid|student/i.test(n)) ??
    sheetNames.find((n) => !/panduan|guide|petunjuk|daftar kelas|master kelas/i.test(n)) ??
    sheetNames[0];

  const classSheetName = sheetNames.find(
    (n) =>
      n !== studentSheetName &&
      /kelas|rombel|class/i.test(n) &&
      !/panduan|guide/i.test(n)
  );

  const existingByNis = new Map(
    existingStudents.map((s) => [s.nis.trim().toLowerCase(), s])
  );
  const existingClassSet = new Set(
    existingClasses.map((c) => normalizeClassName(c))
  );

  const parsedStudents: ParsedStudentRow[] = [];
  const classCollector = new Set<string>();
  const seenNisInFile = new Set<string>();

  // 1. Parse optional Daftar Kelas sheet first
  if (classSheetName) {
    const wsClass = workbook.Sheets[classSheetName];
    const rawClassRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wsClass, {
      defval: '',
    });
    if (rawClassRows.length > 0) {
      const headers = Object.keys(rawClassRows[0]);
      const classKey =
        findColumnKey(headers, ['nama kelas', 'kelas', 'rombel', 'class']) ??
        headers[0];
      for (const row of rawClassRows) {
        const cls = normalizeClassName(row[classKey]);
        if (cls) {
          classCollector.add(cls);
        }
      }
    }
  }

  // 2. Parse Data Siswa sheet
  const wsStudent = workbook.Sheets[studentSheetName];
  const rawStudentRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    wsStudent,
    { defval: '' }
  );

  if (rawStudentRows.length === 0 && classCollector.size === 0) {
    errors.push(
      `Sheet "${studentSheetName}" belum memiliki baris data siswa atau kelas.`
    );
  } else if (rawStudentRows.length > 0) {
    const headers = Object.keys(rawStudentRows[0]);
    const keyNis = findColumnKey(headers, [
      'nis',
      'nisn',
      'nomor induk',
      'no induk',
    ]);
    const keyName = findColumnKey(headers, [
      'nama lengkap',
      'nama siswa',
      'nama murid',
      'full name',
      'student name',
      'nama',
    ]);
    const keyNickname = findColumnKey(headers, [
      'nama panggilan',
      'panggilan',
      'nickname',
    ]);
    const keyClass = findColumnKey(headers, [
      'nama kelas',
      'kelas',
      'rombel',
      'class',
    ]);
    const keyGender = findColumnKey(headers, [
      'jenis kelamin l p',
      'jenis kelamin',
      'gender',
      'kelamin',
      'jk',
      'l p',
    ]);
    const keyPin = findColumnKey(headers, [
      'pin login 4 digit',
      'pin login',
      'kode pin',
      'pin',
    ]);
    const keyHobby = findColumnKey(headers, [
      'hobi minat',
      'hobi',
      'minat',
      'hobby',
    ]);
    const keyQuote = findColumnKey(headers, [
      'motto quote siswa',
      'motto',
      'quote',
      'kutipan',
    ]);

    if (!keyName && keyClass) {
      // Sheet might only list class names in a single column
      for (const row of rawStudentRows) {
        const cls = normalizeClassName(row[keyClass]);
        if (cls) classCollector.add(cls);
      }
    } else if (!keyName) {
      errors.push(
        `Kolom "Nama Lengkap" tidak ditemukan pada sheet "${studentSheetName}". Gunakan template resmi agar format kolom sesuai.`
      );
    } else {
      rawStudentRows.forEach((row, index) => {
        const excelRowNumber = index + 2;
        const allValuesEmpty = Object.values(row).every(
          (val) => String(val ?? '').trim() === ''
        );
        if (allValuesEmpty) return;

        const name = String(row[keyName] ?? '')
          .replace(/\s+/g, ' ')
          .trim();
        const rawClass = keyClass ? normalizeClassName(row[keyClass]) : '';

        if (!name && rawClass) {
          // Allow adding a class-only row cleanly
          classCollector.add(rawClass);
          warnings.push(
            `Baris ${excelRowNumber}: Hanya nama kelas "${rawClass}" yang diisi (tanpa nama murid), kelas tetap didaftarkan.`
          );
          return;
        }

        if (!name) {
          errors.push(`Baris ${excelRowNumber}: Kolom Nama Lengkap kosong.`);
          return;
        }

        if (!rawClass) {
          errors.push(
            `Baris ${excelRowNumber} (${name}): Kolom Kelas belum diisi.`
          );
          return;
        }

        let nis = keyNis ? String(row[keyNis] ?? '').trim() : '';
        if (!nis) {
          nis = `2026${String(existingStudents.length + parsedStudents.length + 101)}`;
        }
        const nisLower = nis.toLowerCase();
        if (seenNisInFile.has(nisLower)) {
          warnings.push(
            `Baris ${excelRowNumber}: NIS "${nis}" duplikat di dalam file, baris kedua dilewati.`
          );
          return;
        }
        seenNisInFile.add(nisLower);

        const rawNickname = keyNickname
          ? String(row[keyNickname] ?? '').trim()
          : '';
        const nickname = rawNickname || name.split(' ')[0];
        const gender = keyGender ? normalizeGender(row[keyGender]) : 'L';
        const pin = keyPin ? normalizePin(row[keyPin]) : '1234';
        const hobby =
          (keyHobby ? String(row[keyHobby] ?? '').trim() : '') ||
          'Membaca dan bereksplorasi';
        const quote =
          (keyQuote ? String(row[keyQuote] ?? '').trim() : '') ||
          `Siap belajar dan bertumbuh di Kelas ${rawClass}!`;

        classCollector.add(rawClass);
        parsedStudents.push({
          rowNumber: excelRowNumber,
          nis,
          name,
          nickname,
          className: rawClass,
          gender,
          pin,
          hobby,
          quote,
          isUpdate: existingByNis.has(nisLower),
        });
      });
    }
  }

  const detectedClasses = naturalSortClasses(classCollector);
  const newClasses = detectedClasses.filter((c) => !existingClassSet.has(c));

  if (parsedStudents.length === 0 && detectedClasses.length === 0 && errors.length === 0) {
    errors.push('Tidak ditemukan data siswa atau nama kelas yang dapat diimpor.');
  }

  return {
    students: parsedStudents,
    detectedClasses,
    newClasses,
    warnings,
    errors,
    sheetNamesFound: sheetNames,
  };
}
