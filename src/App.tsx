import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppStateProvider, useAppState } from './context/AppStateContext';
import { LoginView } from './components/LoginView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/views/DashboardView';
import { MasterRubricView } from './components/views/MasterRubricView';
import { StudentsView } from './components/views/StudentsView';
import { AdminSettingsView } from './components/views/AdminSettingsView';
import { AdminAccountsView } from './components/views/AdminAccountsView';
import { AdminAssignmentsView } from './components/views/AdminAssignmentsView';
import { ProgressAssessmentView } from './components/views/ProgressAssessmentView';
import { AdminWeightsView } from './components/views/AdminWeightsView';
import { AssessmentInputView } from './components/views/AssessmentInputView';
import { CalculationAuditView } from './components/views/CalculationAuditView';
import { StudentHomeView } from './components/views/StudentHomeView';
import { StudentProfileView } from './components/views/StudentProfileView';
import { SlcPresentationOverlay } from './components/presentation/SlcPresentationOverlay';
import { PrintableReportModal } from './components/print/PrintableReportModal';
import { SNAPPY_EASE } from './components/MotionPrimitives';
import { NavSectionId } from './types/slc';

const AppShell: React.FC = () => {
  const { state, currentStudentUser, activeChild, scopedStudents } = useAppState();
  const [activeSection, setActiveSection] = useState<NavSectionId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [presentationStudentId, setPresentationStudentId] = useState<string | null>(null);
  const [printStudentId, setPrintStudentId] = useState<string | null>(null);

  const sessionRole = state.session?.role ?? null;

  useEffect(() => {
    if (!sessionRole) {
      setPresentationStudentId(null);
      setPrintStudentId(null);
      return;
    }
    if (sessionRole === 'siswa') {
      // Anak langsung masuk ke formulir refleksi diri berbasis NIS.
      setActiveSection('assessment');
    } else if (sessionRole === 'orang_tua') {
      // Orang tua langsung melihat penilaian anak yang terhubung lewat NIS.
      setActiveSection('assessment');
    } else {
      setActiveSection('dashboard');
    }
    setMobileMenuOpen(false);
    setPresentationStudentId(null);
    setPrintStudentId(null);
  }, [sessionRole]);

  const handleStartPresentation = (explicitStudentId?: string) => {
    const fallbackId =
      explicitStudentId ??
      (sessionRole === 'siswa'
        ? currentStudentUser?.id
        : sessionRole === 'orang_tua'
        ? activeChild?.id
        : scopedStudents[0]?.id) ??
      state.students[0]?.id;
    if (fallbackId) {
      setPresentationStudentId(fallbackId);
    }
  };

  const handleOpenPrint = (explicitStudentId?: string) => {
    const fallbackId =
      explicitStudentId ??
      (sessionRole === 'siswa'
        ? currentStudentUser?.id
        : sessionRole === 'orang_tua'
        ? activeChild?.id
        : scopedStudents[0]?.id) ??
      state.students[0]?.id;
    if (fallbackId) {
      setPrintStudentId(fallbackId);
    }
  };

  return (
    <AnimatePresence mode="wait">
      {!state.session ? (
        <motion.div
          key="login-screen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 0.99 }}
          transition={{ duration: 0.22, ease: SNAPPY_EASE }}
        >
          <LoginView />
        </motion.div>
      ) : (
        <motion.div
          key={`workspace-${sessionRole}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: SNAPPY_EASE }}
        >
          <div className={`min-h-screen bg-[#f2f5fc] flex ${printStudentId ? 'no-print' : ''}`}>
            <Sidebar
              activeSection={activeSection}
              onSelectSection={setActiveSection}
              mobileOpen={mobileMenuOpen}
              onCloseMobile={() => setMobileMenuOpen(false)}
              onStartPresentation={() => handleStartPresentation()}
              onOpenPrint={() => handleOpenPrint()}
            />

            <div className="flex-1 flex flex-col min-w-0">
              <TopBar
                activeSection={activeSection}
                onOpenMobileMenu={() => setMobileMenuOpen(true)}
                onOpenPrint={() => handleOpenPrint()}
              />

              <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${sessionRole}-${activeSection}`}
                    initial={{ opacity: 0, y: 14, scale: 0.992 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.992 }}
                    transition={{ duration: 0.22, ease: SNAPPY_EASE }}
                  >
                    {activeSection === 'dashboard' && (
                      <DashboardView
                        onNavigate={setActiveSection}
                        onStartPresentation={handleStartPresentation}
                        onOpenPrint={handleOpenPrint}
                      />
                    )}
                    {activeSection === 'weights' && <AdminWeightsView />}
                    {activeSection === 'assessment' && <AssessmentInputView />}
                    {activeSection === 'calculator' && <CalculationAuditView />}
                    {activeSection === 'rubric' && <MasterRubricView />}
                    {activeSection === 'students' && <StudentsView />}
                    {activeSection === 'accounts' && <AdminAccountsView />}
                    {activeSection === 'assignments' && <AdminAssignmentsView />}
                    {activeSection === 'pai_progress' && (
                      <ProgressAssessmentView
                        tracks={['pai_hafalan', 'pai_doa']}
                        title="Hafalan Surat & Doa Harian"
                        subtitle="Penilaian progress hafalan surat dan doa harian siswa, dapat disesuaikan dengan kebutuhan penilaian."
                      />
                    )}
                    {activeSection === 'mengaji_progress' && (
                      <ProgressAssessmentView
                        tracks={['mengaji']}
                        title="Progress Mengaji"
                        subtitle="Penilaian progress tahsin, tajwid, dan tahfidz siswa, dapat disesuaikan dengan kebutuhan penilaian."
                      />
                    )}
                    {activeSection === 'settings' && <AdminSettingsView />}
                    {activeSection === 'student_home' && (
                      <StudentHomeView
                        onNavigate={setActiveSection}
                        onStartPresentation={() => handleStartPresentation()}
                        onOpenPrint={() => handleOpenPrint()}
                      />
                    )}
                    {activeSection === 'student_profile' && (
                      <StudentProfileView onNavigate={setActiveSection} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </main>
            </div>
          </div>

          <AnimatePresence>
            {presentationStudentId && (
              <SlcPresentationOverlay
                key="slc-presentation-overlay"
                initialStudentId={presentationStudentId}
                onClose={() => setPresentationStudentId(null)}
                onOpenPrint={(sid) => setPrintStudentId(sid)}
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {printStudentId && (
              <PrintableReportModal
                key="printable-report-modal"
                studentId={printStudentId}
                onClose={() => setPrintStudentId(null)}
              />
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppStateProvider>
        <AppShell />
      </AppStateProvider>
    </MotionConfig>
  );
}
