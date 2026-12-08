import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderPlus,
  RefreshCw,
  Upload,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../context/AppStateContext';
import { ExcelImportMode } from '../types/slc';
import {
  ExcelParseResult,
  downloadStudentClassTemplate,
  exportCurrentStudentsToExcel,
  parseStudentClassExcel,
} from '../utils/excelImport';
import { ModalDialog } from './ModalDialog';
import { SPRING_TACTILE } from './MotionPrimitives';

export interface ExcelImportSummary {
  addedStudents: number;
  updatedStudents: number;
  totalClasses: number;
  primaryImportedClass: string | null;
  mode: ExcelImportMode;
}

interface ExcelImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported?: (summary: ExcelImportSummary) => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  open,
  onClose,
  onImported,
}) => {
  const { state, availableClasses, importStudentsAndClasses } = useAppState();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [parseResult, setParseResult] = useState<ExcelParseResult | null>(null);
  const [importMode, setImportMode] = useState<ExcelImportMode>('merge');

  const resetUploadState = () => {
    setSelectedFileName('');
    setParseResult(null);
    setImportMode('merge');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    resetUploadState();
    onClose();
  };

  const handleProcessFile = async (file: File) => {
    setIsParsing(true);
    setSelectedFileName(file.name);
    const result = await parseStudentClassExcel(
      file,
      state.students,
      availableClasses
    );
    setParseResult(result);
    setIsParsing(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleProcessFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleProcessFile(file);
    }
  };

  const canApply =
    Boolean(parseResult) &&
    parseResult!.errors.length === 0 &&
    (parseResult!.students.length > 0 || parseResult!.detectedClasses.length > 0);

  const handleApplyImport = () => {
    if (!parseResult || !canApply) return;
    const summary = importStudentsAndClasses({
      students: parseResult.students,
      classNames: parseResult.detectedClasses,
      mode: importMode,
    });
    onImported?.({ ...summary, mode: importMode });
    resetUploadState();
    onClose();
  };

  const newStudentsCount =
    parseResult?.students.filter((s) => !s.isUpdate).length ?? 0;
  const updateStudentsCount =
    parseResult?.students.filter((s) => s.isUpdate).length ?? 0;

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title="Impor Data Murid & Nama Kelas dari Excel"
      subtitle="Unduh template resmi, isi daftar murid dan kelas di Excel, lalu unggah untuk menyesuaikan data aplikasi secara otomatis"
      icon={<FileSpreadsheet className="w-5 h-5" />}
      tone="emerald"
      size="xl"
    >
      <div className="space-y-5">
        {/* Step 1: Download Template / Export Existing */}
        <section className="p-4 rounded-2xl bg-[#f8faff] border border-slate-200/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#1d63f5]">
                01. Siapkan File Excel Sesuai Format
              </div>
              <h4 className="text-sm font-display font-bold text-[#0d1636] mt-0.5">
                Unduh Template Resmi (.xlsx)
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                Berisi sheet <span className="font-semibold">Data Siswa</span>,{' '}
                <span className="font-semibold">Daftar Kelas</span>, dan{' '}
                <span className="font-semibold">Panduan Pengisian</span>. Kelas baru di kolom{' '}
                <span className="font-mono font-semibold text-slate-800">Kelas</span> otomatis terdaftar di aplikasi.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                onClick={() => downloadStudentClassTemplate()}
                className="btn-sheen inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl shadow-xs cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Template Excel (.xlsx)</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                onClick={() =>
                  exportCurrentStudentsToExcel(
                    state.students.filter((student) => !student.archivedAt),
                    availableClasses
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#1d63f5] bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor Data Saat Ini</span>
              </motion.button>
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-200/70 text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
            <span>
              <strong className="text-slate-800">Kolom Data Siswa:</strong> NIS · Nama Lengkap · Nama Panggilan · Kelas · L/P · PIN Login (4 Digit) · Hobi · Motto
            </span>
          </div>
        </section>

        {/* Step 2: Upload Dropzone */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#1d63f5]">
              02. Unggah File Excel (.xlsx, .xls, atau .csv)
            </div>
            {selectedFileName && (
              <button
                type="button"
                onClick={resetUploadState}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Pilih File Lain</span>
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`p-6 rounded-2xl border-2 border-dashed transition-all text-center cursor-pointer ${
              isDragging
                ? 'border-[#16b864] bg-emerald-50/70'
                : selectedFileName
                ? 'border-[#1d63f5]/45 bg-[#f4f7fe]'
                : 'border-slate-300 bg-white hover:border-[#1d63f5] hover:bg-[#f8faff]'
            }`}
          >
            <div className="w-11 h-11 mx-auto rounded-2xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white flex items-center justify-center shadow-xs">
              <Upload className="w-5 h-5" />
            </div>
            <div className="mt-3 text-sm font-display font-bold text-[#0d1636]">
              {isParsing
                ? 'Membaca dan memvalidasi isi Excel...'
                : selectedFileName
                ? `File terpilih: ${selectedFileName}`
                : 'Seret & lepas file Excel di sini, atau klik untuk memilih file'}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Mendukung .xlsx, .xls, dan .csv · Diproses langsung di browser tanpa mengubah bobot &amp; rubrik
            </p>
          </div>
        </section>

        {/* Step 3: Parse Feedback & Preview */}
        {parseResult && (
          <section className="space-y-4">
            {parseResult.errors.length > 0 && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Terdapat kendala format pada file Excel:</span>
                </div>
                <ul className="pl-6 list-disc text-xs text-rose-800 space-y-0.5">
                  {parseResult.errors.slice(0, 6).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                  {parseResult.errors.length > 6 && (
                    <li>
                      ...dan {parseResult.errors.length - 6} baris bermasalah lainnya.
                    </li>
                  )}
                </ul>
              </div>
            )}

            {parseResult.warnings.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Catatan penyesuaian otomatis:</span>
                </div>
                <ul className="pl-6 list-disc text-xs text-amber-800 space-y-0.5">
                  {parseResult.warnings.slice(0, 4).map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {(parseResult.students.length > 0 ||
              parseResult.detectedClasses.length > 0) && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-[#f4f7fe] border border-slate-200/80">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Siswa Terbaca
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-extrabold text-[#0d1636] tabular-nums">
                      {parseResult.students.length}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                    <div className="text-[11px] font-semibold text-emerald-800">
                      Siswa Baru
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-extrabold text-emerald-900 tabular-nums">
                      +{newStudentsCount}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200">
                    <div className="text-[11px] font-semibold text-sky-800">
                      Perbarui (NIS Sama)
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-extrabold text-sky-900 tabular-nums">
                      {updateStudentsCount}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200">
                    <div className="text-[11px] font-semibold text-indigo-800">
                      Kelas Terdeteksi
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-extrabold text-indigo-900 tabular-nums">
                      {parseResult.detectedClasses.length}{' '}
                      {parseResult.newClasses.length > 0 && (
                        <span className="text-xs font-bold text-emerald-700">
                          (+{parseResult.newClasses.length} baru)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Detected classes */}
                <div className="p-3.5 rounded-xl bg-[#f8faff] border border-slate-200/80 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                    <FolderPlus className="w-3.5 h-3.5 text-[#1d63f5]" />
                    <span>Nama Kelas:</span>
                  </span>
                  {parseResult.detectedClasses.map((cls) => {
                    const isNew = parseResult.newClasses.includes(cls);
                    return (
                      <span
                        key={cls}
                        className={`px-2.5 py-0.5 rounded-lg font-mono text-xs font-bold border ${
                          isNew
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-white border-slate-200 text-slate-800'
                        }`}
                      >
                        Kelas {cls}
                        {isNew ? ' (Baru)' : ''}
                      </span>
                    );
                  })}
                </div>

                {/* Import Mode Selector */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#0d1636]">
                    03. Pilih Cara Penyesuaian Data di Aplikasi
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setImportMode('merge')}
                      className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        importMode === 'merge'
                          ? 'border-[#16b864] bg-emerald-50/60 shadow-xs'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0d1636]">
                          Tambah &amp; Perbarui Data (Gabung)
                        </span>
                        {importMode === 'merge' && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                        Menambahkan kelas dan siswa baru ke data yang sudah ada, serta memperbarui profil jika NIS cocok.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportMode('replace')}
                      className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        importMode === 'replace'
                          ? 'border-[#1d63f5] bg-[#eef4ff] shadow-xs'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0d1636]">
                          Ganti Seluruh Daftar Murid &amp; Kelas
                        </span>
                        {importMode === 'replace' && (
                          <CheckCircle2 className="w-4 h-4 text-[#1d63f5] shrink-0" />
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                        Menyesuaikan seluruh daftar kelas dan murid aplikasi agar persis sesuai file Excel yang diunggah.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Preview Table */}
                {parseResult.students.length > 0 && (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-3.5 py-2 bg-[#f8faff] border-b border-slate-200 flex items-center justify-between text-xs font-bold text-[#0d1636]">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#1d63f5]" />
                        <span>Pratinjau Data Siswa ({parseResult.students.length})</span>
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        Gulir untuk melihat semua baris
                      </span>
                    </div>
                    <div className="max-h-56 overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-slate-100 text-slate-700 font-bold">
                          <tr>
                            <th className="py-2 px-3">NIS</th>
                            <th className="py-2 px-3">Nama Lengkap</th>
                            <th className="py-2 px-3">Kelas</th>
                            <th className="py-2 px-3 text-center">L/P</th>
                            <th className="py-2 px-3 text-center">PIN</th>
                            <th className="py-2 px-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {parseResult.students.map((row) => (
                            <tr key={`${row.rowNumber}-${row.nis}`}>
                              <td className="py-2 px-3 font-mono text-slate-600 tabular-nums">
                                {row.nis}
                              </td>
                              <td className="py-2 px-3 font-semibold text-slate-900">
                                {row.name}{' '}
                                <span className="text-slate-400 font-normal">
                                  ({row.nickname})
                                </span>
                              </td>
                              <td className="py-2 px-3 font-mono font-bold text-[#1d63f5]">
                                {row.className}
                              </td>
                              <td className="py-2 px-3 text-center font-mono">
                                {row.gender}
                              </td>
                              <td className="py-2 px-3 text-center font-mono tabular-nums">
                                {row.pin}
                              </td>
                              <td className="py-2 px-3 text-right">
                                {row.isUpdate && importMode === 'merge' ? (
                                  <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-[11px] font-bold text-sky-800">
                                    Perbarui
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                                    Baru
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Batal
          </button>
          <motion.button
            type="button"
            disabled={!canApply}
            whileTap={canApply ? { scale: 0.96 } : undefined}
            onClick={handleApplyImport}
            className="btn-sheen inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Terapkan Data ke Aplikasi</span>
          </motion.button>
        </div>
      </div>
    </ModalDialog>
  );
};
