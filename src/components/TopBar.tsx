import React from 'react';
import { Calendar, Cloud, CloudOff, LogOut, Menu, Printer } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../context/AppStateContext';
import { NavSectionId } from '../types/slc';
import { SPRING_TACTILE } from './MotionPrimitives';
import { SchoolLogo } from './SchoolLogo';
import { StudentAvatar } from './StudentAvatar';

interface TopBarProps {
  activeSection: NavSectionId;
  onOpenMobileMenu: () => void;
  onOpenPrint?: () => void;
}

const SECTION_META_MAP: Record<NavSectionId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'RINGKASAN PERKEMBANGAN',
    subtitle: 'Pantauan Capaian Triwulan & Student-Led Conference',
  },
  weights: {
    title: 'BOBOT DINAMIS',
    subtitle: 'Konfigurasi Bobot 6 Penilai Dewasa & Murid pada 32 Indikator',
  },
  assessment: {
    title: 'INPUT PENILAIAN',
    subtitle: 'Pengisian Nilai & Catatan Perkembangan Siswa',
  },
  calculator: {
    title: 'MESIN KALKULASI',
    subtitle: 'Audit Skor Terbobot & Auto-Rebalancing Real-Time',
  },
  rubric: {
    title: 'MASTER RUBRIK',
    subtitle: '9 Aspek Utama & 32 Indikator Keberhasilan SD',
  },
  students: {
    title: 'DIREKTORI SISWA & KELAS',
    subtitle: 'Profil Siswa, Tambah Kelas, Impor Excel & PIN',
  },
  accounts: {
    title: 'MANAJEMEN AKUN',
    subtitle: 'Tambah, Edit & Hapus Akun Staf Serta Orang Tua',
  },
  pai_progress: {
    title: 'HAFALAN & DOA HARIAN',
    subtitle: 'Progress Hafalan Surat dan Doa Harian Siswa',
  },
  mengaji_progress: {
    title: 'PROGRESS MENGAJI',
    subtitle: 'Progress Tahsin, Tajwid, dan Tahfidz Siswa',
  },
  assignments: {
    title: 'PENUGASAN PENILAIAN',
    subtitle: 'Atur Aspek Tugas Setiap Akun Secara Privat',
  },
  monitoring: {
    title: 'MONITORING ISIAN',
    subtitle: 'Pantau Progres Pengisian Penilaian Guru, Orang Tua, dan Murid',
  },
  login_activity: {
    title: 'RIWAYAT LOGIN',
    subtitle: 'Pantau waktu masuk, durasi, dan status sesi akun',
  },
  settings: {
    title: 'PERIODE & ASPEK',
    subtitle: 'Kalender Triwulan Aktif & Bobot 9 Aspek',
  },
  student_home: {
    title: 'BERANDA CERIA SISWA',
    subtitle: 'Peta 9 Aspek Hebat & Persiapan Presentasi SLC',
  },
  student_profile: {
    title: 'FOTO & PROFILKU',
    subtitle: 'Unggah Foto Diri, Pilih Warna Tema & Tulis Motto Belajar',
  },
  teacher_profile: {
    title: 'PROFIL SAYA',
    subtitle: 'Personalisasi Profil, Foto, dan Tampilan Akun Guru',
  },
};

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onOpenMobileMenu,
  onOpenPrint,
}) => {
  const {
    state,
    cloudSyncStatus,
    activePeriod,
    linkedChildren,
    activeChild,
    switchActiveChild,
    logout,
  } = useAppState();

  const role = state.session?.role ?? 'guru_kelas';
  const isParent = role === 'orang_tua';
  const canPrint = role === 'siswa' || role === 'guru_kelas' || role === 'orang_tua';
  const meta = SECTION_META_MAP[activeSection];
  const schoolName = state.schoolProfile.name.trim() || 'Sekolah Dasar';
  const cloudMeta = {
    connecting: {
      label: 'Menghubungkan',
      className: 'bg-slate-100 text-slate-600 border-slate-200',
      title: 'Menghubungkan ke Firebase Realtime Database…',
    },
    syncing: {
      label: 'Menyimpan',
      className: 'bg-sky-50 text-sky-700 border-sky-200',
      title: 'Perubahan sedang dikirim ke Firebase Realtime Database…',
    },
    online: {
      label: 'Tersinkron',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      title: 'Data tersimpan dan tersinkron ke Firebase.',
    },
    offline: {
      label: 'Mode lokal',
      className: 'bg-amber-50 text-amber-700 border-amber-200',
      title: 'Cloud tidak tersedia. Data tetap tersimpan di perangkat ini.',
    },
    denied: {
      label: 'Cloud ditolak',
      className: 'bg-rose-50 text-rose-700 border-rose-200',
      title:
        'Akses database ditolak. Atur Realtime Database Rules agar path slc_sd dapat dibaca/ditulis.',
    },
  } as const;
  const cloud = cloudMeta[cloudSyncStatus];
  const cloudOnline =
    cloudSyncStatus === 'online' ||
    cloudSyncStatus === 'connecting' ||
    cloudSyncStatus === 'syncing';

  return (
    <header className="bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5 sticky top-0 z-20 shadow-[0_1px_10px_-4px_rgba(15,23,42,0.06)]">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-5 h-5" />
          </motion.button>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white text-indigo-600">
            <SchoolLogo
              logoUrl={state.schoolProfile.logoUrl}
              imageClassName="h-full w-full p-0.5 object-contain"
              fallbackClassName="h-5 w-5"
            />
          </div>
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="text-base sm:text-lg font-display font-extrabold tracking-tight text-[#0d1636] truncate">
              {meta.title}
            </h1>
            <span className="text-xs text-slate-500 truncate hidden md:inline">
              {meta.subtitle}
            </span>
            <span className="max-w-40 truncate text-[11px] font-semibold text-slate-500 md:hidden">
              {schoolName}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold ${cloud.className}`}
            title={cloud.title}
          >
            {cloudOnline ? (
              <Cloud className="w-3.5 h-3.5" />
            ) : (
              <CloudOff className="w-3.5 h-3.5" />
            )}
            <span>{cloud.label}</span>
          </div>

          {/* Clean Period Selector Card matching reference UI */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#f4f7fe] border border-slate-200/80 text-xs">
            <Calendar className="w-3.5 h-3.5 text-[#1d63f5] shrink-0" />
            <span className="font-bold text-slate-800">{activePeriod.label}</span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="text-slate-600 font-medium">{activePeriod.academicYear}</span>
          </div>

          {/* Animated Sibling Switcher for Parent */}
          {isParent && linkedChildren.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-[#eef2fb] rounded-xl border border-slate-200/80">
              {linkedChildren.map((child) => {
                const isSelected = activeChild?.id === child.id;
                return (
                  <motion.button
                    key={child.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => switchActiveChild(child.id)}
                    className={`relative flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="topbar-child-pill"
                        transition={SPRING_TACTILE}
                        className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] shadow-sm"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <StudentAvatar
                        src={child.avatarUrl}
                        name={child.name}
                        sizeClass="w-5 h-5"
                      />
                      <span>
                        {child.nickname} ({child.className})
                      </span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
          )}

          {canPrint && onOpenPrint && (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.94 }}
              transition={SPRING_TACTILE}
              onClick={onOpenPrint}
              title="Cetak / Simpan PDF Rapor"
              aria-label="Cetak / Simpan PDF Rapor"
              className="p-2.5 rounded-xl bg-gradient-to-br from-[#5d21de] to-[#4613b8] text-white shadow-[0_6px_14px_-4px_rgba(93,33,222,0.5)] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
            </motion.button>
          )}

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.95 }}
            transition={SPRING_TACTILE}
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-700 bg-[#f4f7fe] hover:bg-slate-200/80 border border-slate-200/80 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-600" />
            <span>Keluar</span>
          </motion.button>
        </div>
      </div>
    </header>
  );
};
