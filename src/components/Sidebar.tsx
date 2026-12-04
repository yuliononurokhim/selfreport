import React from 'react';
import {
  BookOpenCheck,
  Calculator,
  Camera,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Presentation,
  Printer,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppState } from '../context/AppStateContext';
import { NavSectionId, RoleId } from '../types/slc';
import { SNAPPY_EASE, SPRING_TACTILE } from './MotionPrimitives';
import { StudentAvatar } from './StudentAvatar';

interface NavItem {
  id: NavSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

function getNavItemsForRole(role: RoleId, assignedClass?: string): NavItem[] {
  if (role === 'admin') {
    return [
      { id: 'dashboard', label: 'Beranda Sekolah', icon: LayoutDashboard },
      { id: 'weights', label: 'Bobot Dinamis (32)', icon: Scale },
      { id: 'calculator', label: 'Mesin Kalkulasi', icon: Calculator },
      { id: 'settings', label: 'Periode Triwulan', icon: SlidersHorizontal },
      { id: 'rubric', label: 'Master Rubrik', icon: BookOpenCheck },
      { id: 'students', label: 'Daftar Siswa & Kelas', icon: Users },
      { id: 'accounts', label: 'Manajemen Akun', icon: UserCog },
      { id: 'assignments', label: 'Penugasan Penilaian', icon: ClipboardList },
    ];
  }
  if (role === 'guru_kelas') {
    return [
      { id: 'dashboard', label: `Monitoring Kelas ${assignedClass ?? '4A'}`, icon: LayoutDashboard },
      { id: 'assessment', label: 'Input Penilaian', icon: ClipboardCheck },
      { id: 'calculator', label: 'Rincian Kalkulasi', icon: Calculator },
      { id: 'students', label: `Siswa Kelas ${assignedClass ?? '4A'}`, icon: Users },
      { id: 'rubric', label: 'Master Rubrik', icon: BookOpenCheck },
      { id: 'settings', label: 'Periode & Bobot', icon: SlidersHorizontal },
    ];
  }
  if (role === 'guru_pai') {
    return [
      { id: 'dashboard', label: 'Beranda Pendidik', icon: LayoutDashboard },
      { id: 'assessment', label: 'Input Penilaian', icon: ClipboardCheck },
      { id: 'pai_progress', label: 'Hafalan & Doa Harian', icon: ClipboardList },
      { id: 'calculator', label: 'Rincian Kalkulasi', icon: Calculator },
      { id: 'students', label: 'Siswa Semua Kelas', icon: Users },
      { id: 'rubric', label: 'Master Rubrik', icon: BookOpenCheck },
      { id: 'settings', label: 'Periode & Bobot', icon: SlidersHorizontal },
    ];
  }
  if (role === 'guru_mengaji') {
    return [
      { id: 'dashboard', label: 'Beranda Pendidik', icon: LayoutDashboard },
      { id: 'assessment', label: 'Input Penilaian', icon: ClipboardCheck },
      { id: 'mengaji_progress', label: 'Progress Mengaji', icon: ClipboardList },
      { id: 'calculator', label: 'Rincian Kalkulasi', icon: Calculator },
      { id: 'students', label: 'Siswa Semua Kelas', icon: Users },
      { id: 'rubric', label: 'Master Rubrik', icon: BookOpenCheck },
      { id: 'settings', label: 'Periode & Bobot', icon: SlidersHorizontal },
    ];
  }
  if (
    role === 'guru_pjok' ||
    role === 'guru_bk'
  ) {
    return [
      { id: 'dashboard', label: 'Beranda Pendidik', icon: LayoutDashboard },
      { id: 'assessment', label: 'Input Penilaian', icon: ClipboardCheck },
      { id: 'calculator', label: 'Rincian Kalkulasi', icon: Calculator },
      { id: 'students', label: 'Siswa Semua Kelas', icon: Users },
      { id: 'rubric', label: 'Master Rubrik', icon: BookOpenCheck },
      { id: 'settings', label: 'Periode & Bobot', icon: SlidersHorizontal },
    ];
  }
  if (role === 'orang_tua') {
    return [
      { id: 'dashboard', label: 'Ringkasan Anak', icon: LayoutDashboard },
      { id: 'assessment', label: 'Penilaian Orang Tua', icon: ClipboardCheck },
      { id: 'calculator', label: 'Rincian Nilai Anak', icon: Calculator },
      { id: 'students', label: 'Profil & Capaian', icon: Users },
      { id: 'rubric', label: 'Panduan Rubrik', icon: BookOpenCheck },
    ];
  }
  return [
    { id: 'student_home', label: 'Beranda Ceria', icon: Sparkles },
    { id: 'student_profile', label: 'Foto & Profilku', icon: Camera },
    { id: 'assessment', label: 'Refleksi Diri (0%)', icon: ClipboardCheck },
    { id: 'rubric', label: '9 Aspek Hebatku', icon: BookOpenCheck },
  ];
}

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onStartPresentation: () => void;
  onOpenPrint: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  onStartPresentation,
  onOpenPrint,
}) => {
  const {
    state,
    currentUser,
    currentStudentUser,
    activeHomeroomClass,
    logout,
  } = useAppState();
  const role: RoleId = state.session?.role ?? 'guru_kelas';
  const navItems = getNavItemsForRole(role, activeHomeroomClass);

  const displayName =
    role === 'siswa'
      ? currentStudentUser?.name ?? 'Siswa'
      : currentUser?.name ?? 'Pengguna';
  const displayRole =
    role === 'siswa'
      ? `Siswa Kelas ${currentStudentUser?.className ?? ''}`
      : currentUser?.roleLabel ?? '';

  const renderSidebarContent = (layoutScope: string) => (
    <div className="relative flex flex-col h-full w-[268px] bg-gradient-to-b from-[#0b122b] via-[#131e4a] to-[#242168] text-white overflow-hidden select-none">
      {/* Subtle organic botanical SVG accent at bottom inspired by reference */}
      <svg
        aria-hidden="true"
        viewBox="0 0 260 220"
        className="pointer-events-none absolute bottom-0 left-0 w-full opacity-[0.13]"
      >
        <path
          d="M-20 230 C10 165, 58 140, 110 190 C70 205, 32 218, -20 230 Z"
          fill="#7dd3fc"
        />
        <path
          d="M15 230 C45 140, 118 110, 148 165 C105 182, 65 205, 15 230 Z"
          fill="#818cf8"
        />
        <path
          d="M85 230 C115 170, 175 152, 210 195 C165 212, 130 222, 85 230 Z"
          fill="#60a5fa"
        />
      </svg>

      {/* Brand Header */}
      <div className="relative z-10 px-5 pt-5 pb-4 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563eb] to-[#4f46e5] text-white flex items-center justify-center shrink-0 shadow-[0_6px_16px_-4px_rgba(37,99,235,0.65)]">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-display font-extrabold tracking-tight text-white truncate">
              RAPOR SLC SD
            </div>
            <div className="text-[11px] font-semibold text-sky-300 truncate">
              Dashboard Perkembangan
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* User Identity Card */}
      <div className="relative z-10 px-4 py-3.5 border-b border-white/10">
        <div className="p-3 rounded-xl bg-white/[0.07] border border-white/10 backdrop-blur-sm flex items-center gap-3">
          {role === 'siswa' && currentStudentUser ? (
            <StudentAvatar
              src={currentStudentUser.avatarUrl}
              name={currentStudentUser.name}
              sizeClass="w-10 h-10"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400/25 to-indigo-400/25 border border-white/15 text-sky-100 font-display font-bold text-sm flex items-center justify-center shrink-0">
              {displayName
                .split(' ')
                .slice(0, 2)
                .map((p) => p[0])
                .join('')
                .toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              {displayName}
            </div>
            <div className="text-[11px] text-slate-300 truncate">
              {displayRole}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation List with Smooth Sliding Active Pill */}
      <nav
        className="relative z-10 flex-1 px-3 py-4 space-y-1.5 overflow-y-auto"
        aria-label="Menu utama"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              whileHover={{ x: 4 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_TACTILE}
              className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'text-white'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={`sidebar-active-pill-${layoutScope}`}
                  transition={SPRING_TACTILE}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#1d6ff2] via-[#2b5cf3] to-[#4f46e5] shadow-[0_8px_20px_-6px_rgba(37,99,235,0.75)]"
                />
              )}
              <Icon
                className={`relative z-10 w-4 h-4 shrink-0 transition-transform ${
                  isActive ? 'scale-110 text-white' : 'text-slate-400'
                }`}
              />
              <span className="relative z-10 truncate">{item.label}</span>
            </motion.button>
          );
        })}

        {(role === 'siswa' || role === 'guru_kelas' || role === 'orang_tua') && (
          <div className="pt-4 space-y-2 border-t border-white/10 mt-4">
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={() => {
                onCloseMobile();
                onStartPresentation();
              }}
              className="btn-sheen w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] shadow-[0_8px_18px_-6px_rgba(22,184,100,0.65)] cursor-pointer"
            >
              <Presentation className="w-4 h-4 shrink-0" />
              <span>Mulai Presentasi</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={() => {
                onCloseMobile();
                onOpenPrint();
              }}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-200 bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Cetak / PDF Rapor</span>
            </motion.button>
          </div>
        )}
      </nav>

      {/* Inspirational Quote Card inspired by Reference UI */}
      <div className="relative z-10 px-4 pb-3 hidden sm:block">
        <div className="p-3.5 rounded-2xl bg-white/[0.07] border border-white/10 text-center space-y-1.5">
          <div className="w-8 h-8 mx-auto rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center text-amber-300">
            <Trophy className="w-4 h-4" />
          </div>
          <p className="text-[11px] text-slate-200 leading-relaxed">
            &ldquo;Setiap proses belajar adalah langkah berharga menuju karakter hebat.&rdquo;
          </p>
        </div>
      </div>

      {/* Logout / Role Switch Button */}
      <div className="relative z-10 p-3 border-t border-white/10">
        <motion.button
          type="button"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.97 }}
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-white/10 hover:bg-white/[0.18] border border-white/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar / Ganti Peran</span>
        </motion.button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 shadow-[4px_0_24px_-12px_rgba(15,23,42,0.35)]">
        {renderSidebarContent('desktop')}
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.25, ease: SNAPPY_EASE }}
              className="relative z-10 h-full"
            >
              {renderSidebarContent('mobile')}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
