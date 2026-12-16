import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppStateProvider, useAppState } from './context/AppStateContext';
import { LoginView } from './components/LoginView';
import { AccountImpersonationControl } from './components/AccountImpersonationControl';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/views/DashboardView';
import { MasterRubricView } from './components/views/MasterRubricView';
import { StudentsView } from './components/views/StudentsView';
import { AdminSettingsView } from './components/views/AdminSettingsView';
import { AdminAccountsView } from './components/views/AdminAccountsView';
import { AdminAssignmentsView } from './components/views/AdminAssignmentsView';
import { AdminMonitoringView } from './components/views/AdminMonitoringView';
import { AdminLoginActivityView } from './components/views/AdminLoginActivityView';
import { PaiProgressView } from './components/views/PaiProgressView';
import { ProgressAssessmentView } from './components/views/ProgressAssessmentView';
import { AdminWeightsView } from './components/views/AdminWeightsView';
import { AssessmentInputView } from './components/views/AssessmentInputView';
import { CalculationAuditView } from './components/views/CalculationAuditView';
import { StudentHomeView } from './components/views/StudentHomeView';
import { StudentProfileView } from './components/views/StudentProfileView';
import { TeacherProfileView } from './components/views/TeacherProfileView';
import { SlcPresentationOverlay } from './components/presentation/SlcPresentationOverlay';
import { PrintableReportModal } from './components/print/PrintableReportModal';
import { SNAPPY_EASE } from './components/MotionPrimitives';
import { NavSectionId } from './types/slc';

const AppShell: React.FC = () => {
  const { state, currentStudentUser, activeChild, scopedStudents } = useAppState();
  const [activeSection, setActiveSection] = useState<NavSectionId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [presentationStudentId, setPresentationStudentId] = useState<string | null>(null);
  const [printStudentIds, setPrintStudentIds] = useState<string[] | null>(null);

  const sessionRole = state.session?.role ?? null;
  // Bedakan sesi Admin asal, akun yang sedang dibuka, dan mode masuk sebagai.
  const sessionIdentity = state.session
    ? `${state.session.role}:${state.session.userId}:${state.session.impersonatorAccountId ?? ''}`
    : 'signed-out';

  useEffect(() => {
    const schoolName = state.schoolProfile.name.trim();
    document.title = schoolName
      ? `${schoolName} · Rapor Triwulan & SLC`
      : 'Rapor Perkembangan Triwulan & SLC SD';
  }, [state.schoolProfile.name]);

  useEffect(() => {
    if (!sessionRole) {
      setPresentationStudentId(null);
      setPrintStudentIds(null);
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
    setPrintStudentIds(null);
  }, [sessionRole, sessionIdentity]);

  useEffect(() => {
    if (
      presentationStudentId &&
      !scopedStudents.some(
        (student) =>
          student.id === presentationStudentId && !student.archivedAt
      )
    ) {
      setPresentationStudentId(null);
    }
    if (
      printStudentIds &&
      !printStudentIds.some((id) =>
        scopedStudents.some(
          (student) => student.id === id && !student.archivedAt
        )
      )
    ) {
      setPrintStudentIds(null);
    }
  }, [presentationStudentId, printStudentIds, scopedStudents]);

  const handleStartPresentation = (explicitStudentId?: string) => {
    if (
      sessionRole !== 'guru_kelas' &&
      sessionRole !== 'orang_tua' &&
      sessionRole !== 'siswa'
    ) return;
    const permittedIds = new Set(
      scopedStudents
        .filter((student) => !student.archivedAt)
        .map((student) => student.id)
    );
    const requestedId =
      explicitStudentId ??
      (sessionRole === 'siswa'
        ? currentStudentUser?.id
        : sessionRole === 'orang_tua'
        ? activeChild?.id
        : scopedStudents[0]?.id);
    if (requestedId && permittedIds.has(requestedId)) {
      setPresentationStudentId(requestedId);
    }
  };

  const handleOpenPrint = (explicitStudentId?: string | string[]) => {
    if (
      sessionRole !== 'guru_kelas' &&
      sessionRole !== 'orang_tua' &&
      sessionRole !== 'siswa'
    ) return;
    const permittedIds = new Set(
      scopedStudents
        .filter((student) => !student.archivedAt)
        .map((student) => student.id)
    );
    const requestedIds = explicitStudentId
      ? Array.isArray(explicitStudentId)
        ? explicitStudentId
        : [explicitStudentId]
      : sessionRole === 'siswa'
      ? [currentStudentUser?.id]
      : sessionRole === 'orang_tua'
      ? [activeChild?.id]
      : [scopedStudents[0]?.id];
    const authorizedIds = (sessionRole === 'guru_kelas'
      ? requestedIds
      : requestedIds.slice(0, 1)
    ).filter(
      (id): id is string => Boolean(id && permittedIds.has(id))
    );
    if (authorizedIds.length > 0) setPrintStudentIds(authorizedIds);
  };

  const handleOpenPrintAll = () => {
    if (sessionRole !== 'guru_kelas') return;
    const authorizedIds = scopedStudents
      .filter((student) => !student.archivedAt)
      .map((student) => student.id);
    if (authorizedIds.length > 0) setPrintStudentIds(authorizedIds);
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
          key={`workspace-${sessionIdentity}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: SNAPPY_EASE }}
        >
          <div className={`min-h-screen lg:h-[100dvh] bg-[#f2f5fc] flex ${printStudentIds ? 'no-print' : ''}`}>
            <Sidebar
              activeSection={activeSection}
              onSelectSection={setActiveSection}
              mobileOpen={mobileMenuOpen}
              onCloseMobile={() => setMobileMenuOpen(false)}
              onStartPresentation={() => handleStartPresentation()}
              onOpenPrint={() => handleOpenPrint()}
            />

            <div className="flex-1 flex flex-col min-w-0 min-h-0">
              <TopBar
                activeSection={activeSection}
                onOpenMobileMenu={() => setMobileMenuOpen(true)}
                onOpenPrint={() => handleOpenPrint()}
              />
              <AccountImpersonationControl />

              <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-5 w-full">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${sessionIdentity}-${activeSection}`}
                    className="h-full"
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
                        onOpenPrintAll={handleOpenPrintAll}
                      />
                    )}
                    {activeSection === 'weights' && <AdminWeightsView />}
                    {activeSection === 'assessment' && <AssessmentInputView />}
                    {activeSection === 'calculator' && <CalculationAuditView />}
                    {activeSection === 'rubric' && <MasterRubricView />}
                    {activeSection === 'students' && <StudentsView />}
                    {activeSection === 'accounts' && <AdminAccountsView />}
                    {activeSection === 'assignments' && <AdminAssignmentsView />}
            {activeSection === 'monitoring' && <AdminMonitoringView />}
            {activeSection === 'login_activity' && <AdminLoginActivityView />}
                    {activeSection === 'pai_progress' && <PaiProgressView />}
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
                    {activeSection === 'teacher_profile' && <TeacherProfileView />}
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
                onOpenPrint={(sid) => handleOpenPrint(sid)}
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {printStudentIds && (
              <PrintableReportModal
                key="printable-report-modal"
                studentIds={printStudentIds}
                onClose={() => setPrintStudentIds(null)}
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
