import React from 'react';
import { useAppState } from '../../context/AppStateContext';
import { ParentAssessmentView } from './assessment/ParentAssessmentView';
import { StudentSelfAssessmentView } from './assessment/StudentSelfAssessmentView';
import { TeacherBatchAssessmentView } from './assessment/TeacherBatchAssessmentView';

export const AssessmentInputView: React.FC = () => {
  const { state } = useAppState();
  const role = state.session?.role ?? 'guru_kelas';

  if (role === 'siswa') {
    return <StudentSelfAssessmentView />;
  }

  if (role === 'orang_tua') {
    return <ParentAssessmentView />;
  }

  return <TeacherBatchAssessmentView />;
};
