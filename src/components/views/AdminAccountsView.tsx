import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Eye,
  EyeOff,
  GraduationCap,
  HeartHandshake,
  IdCard,
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DEMO_USERS, INITIAL_STUDENTS } from '../../data/seedData';
import { useAppState } from '../../context/AppStateContext';
import { AccountDraft, Student, UserAccount } from '../../types/slc';
import {
  ACCOUNT_ROLE_OPTIONS,
  ManageableAccountRole,
  accountRoleMeta,
} from '../../utils/accountUtils';
import { ConfirmDialog, ModalDialog } from '../ModalDialog';
import { SPRING_TACTILE } from '../MotionPrimitives';

const ROLE_ICON: Record<
  ManageableAccountRole,
  React.ComponentType<{ className?: string }>
> = {
  admin: ShieldCheck,
  guru_kelas: GraduationCap,
  guru_pai: KeyRound,
  guru_mengaji: KeyRound,
  guru_pjok: KeyRound,
  guru_bk: HeartHandshake,
  orang_tua: Users,
};

const EMPTY_DRAFT: AccountDraft = {
  name: '',
  email: '',
  password: 'demo1234',
  role: 'guru_kelas',
  assignedClass: '',
  linkedStudentIds: [],
};

type Notice = { tone: 'success' | 'error'; text: string };
type AccountTab = 'staff' | 'parents' | 'students';
type CredentialScope = 'one' | 'selected' | 'all';

interface CredentialCardData {
  nis: string;
  studentName: string;
  className: string;
  childPin: string;
  parentName: string;
  parentEmail: string;
  parentPassword: string;
  parentAccountId: string;
  updated: boolean;
  generatedAt: string;
}

const createRandomPin = (): string =>
  String(Math.floor(1000 + Math.random() * 9000));

const createRandomPassword = (): string => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let result = '';
  for (let index = 0; index < 8; index += 1) {
    result += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return result;
};

const DEMO_ACCOUNT_EMAILS = new Set(
  DEMO_USERS.map((account) => account.email.trim().toLowerCase())
);
const DEMO_STUDENT_IDS = new Set(INITIAL_STUDENTS.map((student) => student.id));

const isDemoAccount = (account: UserAccount): boolean =>
  DEMO_ACCOUNT_EMAILS.has(account.email.trim().toLowerCase());

const isExportableStaffAccount = (account: UserAccount): boolean => {
  const isStaff =
    account.role === 'admin' || account.role.startsWith('guru_');
  return isStaff && !isDemoAccount(account);
};

const buildParentEmailSuggestion = (nis: string): string =>
  `ortu.${nis.replace(/[^0-9a-z]/gi, '') || 'siswa'}@sekolah.sch.id`;

const findParentAccount = (
  student: Student,
  accounts: UserAccount[]
): UserAccount | undefined =>
  accounts.find(
    (account) =>
      account.role === 'orang_tua' &&
      (account.linkedStudentNis?.includes(student.nis) ||
        account.linkedStudentIds?.includes(student.id))
  ) ??
  accounts.find(
    (account) =>
      account.id === student.parentId && account.role === 'orang_tua'
  );

export const AdminAccountsView: React.FC = () => {
  const {
    state,
    availableClasses,
    cloudSyncStatus,
    createAccount,
    updateAccount,
    deleteAccount,
    generateCredentialPackages,
  } = useAppState();

  const [activeTab, setActiveTab] = useState<AccountTab>('staff');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | ManageableAccountRole>(
    'all'
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<UserAccount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserAccount | null>(null);
  const [draft, setDraft] = useState<AccountDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const [genError, setGenError] = useState('');
  const [credentialCards, setCredentialCards] = useState<CredentialCardData[]>(
    []
  );
  const [copied, setCopied] = useState(false);
  const [credentialScope, setCredentialScope] =
    useState<CredentialScope>('all');
  const [selectedCredentialIds, setSelectedCredentialIds] = useState<string[]>(
    []
  );

  const activeUserId = state.session?.userId ?? null;
  const activeStudents = useMemo(
    () => state.students.filter((student) => !student.archivedAt),
    [state.students]
  );

  const showNotice = (next: Notice) => {
    setNotice(next);
    window.setTimeout(() => setNotice(null), 4200);
  };

  const accounts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return state.accounts.filter((account) => {
      const belongsToTab =
        activeTab === 'staff'
          ? account.role === 'admin' || account.role.startsWith('guru_')
          : activeTab === 'parents'
          ? account.role === 'orang_tua'
          : false;
      if (!belongsToTab) return false;
      if (roleFilter !== 'all' && account.role !== roleFilter) return false;
      if (!query) return true;
      return (
        account.name.toLowerCase().includes(query) ||
        account.email.toLowerCase().includes(query) ||
        account.roleLabel.toLowerCase().includes(query) ||
        account.scopeSummary.toLowerCase().includes(query)
      );
    });
  }, [state.accounts, roleFilter, searchTerm, activeTab]);

  const visibleStudents = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return activeStudents.filter((student) => {
      if (!query) return true;
      const parent = findParentAccount(student, state.accounts);
      return [
        student.name,
        student.nickname,
        student.nis,
        student.className,
        parent?.name,
        parent?.email,
      ]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(query));
    });
  }, [activeStudents, searchTerm, state.accounts]);

  const credentialTargets = useMemo(() => {
    if (activeTab === 'parents') {
      return accounts.map((account) => {
        const linkedCount = activeStudents.filter(
          (student) => findParentAccount(student, state.accounts)?.id === account.id
        ).length;
        return {
          id: account.id,
          label: account.name,
          detail: `${account.email} · ${linkedCount} anak tertaut`,
        };
      });
    }
    if (activeTab === 'students') {
      return visibleStudents.map((student) => ({
        id: student.id,
        label: student.name,
        detail: `${student.nis} · Kelas ${student.className}`,
      }));
    }
    return [];
  }, [activeTab, accounts, activeStudents, state.accounts, visibleStudents]);

  const credentialInputStudents = useMemo(() => {
    if (activeTab === 'students') {
      return credentialScope === 'all'
        ? activeStudents
        : activeStudents.filter((student) =>
            selectedCredentialIds.includes(student.id)
          );
    }
    if (activeTab === 'parents') {
      const parentAccounts = state.accounts.filter(
        (account) =>
          account.role === 'orang_tua' &&
          (credentialScope === 'all' ||
            selectedCredentialIds.includes(account.id))
      );
      return activeStudents.filter((student) => {
        const parent = findParentAccount(student, state.accounts);
        return !!parent && parentAccounts.some(({ id }) => id === parent.id);
      });
    }
    return [];
  }, [
    activeTab,
    activeStudents,
    credentialScope,
    selectedCredentialIds,
    state.accounts,
  ]);

  const stats = useMemo(() => {
    const admin = state.accounts.filter((account) => account.role === 'admin')
      .length;
    const teachers = state.accounts.filter((account) =>
      account.role.startsWith('guru_')
    ).length;
    const parents = state.accounts.filter(
      (account) => account.role === 'orang_tua'
    ).length;
    return {
      total: state.accounts.length,
      admin,
      teachers,
      parents,
      students: activeStudents.length,
    };
  }, [state.accounts, activeStudents.length]);

  const openCreateForm = () => {
    setEditingAccount(null);
    setDraft({
      ...EMPTY_DRAFT,
      assignedClass: availableClasses[0] ?? '4A',
      linkedStudentIds: [],
    });
    setFormError('');
    setShowPassword(false);
    setFormOpen(true);
  };

  const openEditForm = (account: UserAccount) => {
    setEditingAccount(account);
    const linkedNis = account.linkedStudentNis ?? [];
    const linkedIds = Array.from(
      new Set([
        ...(account.linkedStudentIds ?? []),
        ...activeStudents
          .filter((student) => linkedNis.includes(student.nis))
          .map((student) => student.id),
      ])
    );
    setDraft({
      name: account.name,
      email: account.email,
      password: account.password,
      role: (account.role === 'siswa'
        ? 'guru_kelas'
        : account.role) as ManageableAccountRole,
      assignedClass: account.assignedClass ?? availableClasses[0] ?? '4A',
      linkedStudentIds: linkedIds,
      linkedStudentNis: linkedNis,
    });
    setFormError('');
    setShowPassword(false);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingAccount(null);
    setFormError('');
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = editingAccount
      ? updateAccount(editingAccount.id, draft)
      : createAccount(draft);
    if (result.error) {
      setFormError(result.error);
      return;
    }
    closeForm();
    showNotice({
      tone: 'success',
      text: editingAccount
        ? 'Akun berhasil diperbarui. Periksa status sinkronisasi Firebase di bagian atas.'
        : 'Akun baru berhasil dibuat. Periksa status sinkronisasi Firebase di bagian atas.',
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const result = deleteAccount(deleteTarget.id);
    if (!result.ok) {
      showNotice({
        tone: 'error',
        text: result.error ?? 'Akun tidak dapat dihapus.',
      });
      return;
    }
    showNotice({
      tone: 'success',
      text: `Akun ${deleteTarget.name} dihapus. Status sinkronisasi Firebase terlihat di bagian atas.`,
    });
  };

  const exportRows = useMemo((): Record<string, string>[] => {
    if (activeTab === 'staff') {
      return accounts
        .filter(isExportableStaffAccount)
        .map((account) => ({
          Nama: account.name,
          Email: account.email,
          Peran: account.roleLabel,
          Kelas: account.assignedClass ?? '',
          Cakupan: account.scopeSummary,
        }));
    }
    if (activeTab === 'parents') {
      return accounts
        .filter((account) => !isDemoAccount(account))
        .map((account) => {
          const linkedStudents = activeStudents.filter(
            (student) =>
              !DEMO_STUDENT_IDS.has(student.id) &&
              findParentAccount(student, state.accounts)?.id === account.id
          );
          return {
            Nama: account.name,
            Email: account.email,
            'Anak Tertaut': linkedStudents.map((student) => student.name).join(', '),
            NIS: linkedStudents.map((student) => student.nis).join(', '),
          };
        });
    }
    return visibleStudents
      .filter((student) => !DEMO_STUDENT_IDS.has(student.id))
      .map((student) => {
        const parent = findParentAccount(student, state.accounts);
        return {
          NIS: student.nis,
          Nama: student.name,
          Panggilan: student.nickname,
          Kelas: student.className,
          Gender: student.gender,
          'Nama Orang Tua': parent && !isDemoAccount(parent) ? parent.name : '',
          'Email Orang Tua':
            parent && !isDemoAccount(parent) ? parent.email : '',
        };
      });
  }, [activeTab, accounts, activeStudents, state.accounts, visibleStudents]);

  const tabLabel =
    activeTab === 'staff'
      ? 'Admin & Guru/Staf'
      : activeTab === 'parents'
      ? 'Orang Tua'
      : 'Murid';

  const handleExportXlsx = () => {
    if (exportRows.length === 0) {
      showNotice({
        tone: 'error',
        text: `Tidak ada data non-demo pada tab ${tabLabel} untuk diunduh.`,
      });
      return;
    }

    try {
      const worksheet = XLSX.utils.json_to_sheet(exportRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, tabLabel.slice(0, 31));
      XLSX.writeFile(
        workbook,
        `rekap-${activeTab}-${new Date().toISOString().slice(0, 10)}.xlsx`
      );
      showNotice({
        tone: 'success',
        text: `Rekap ${tabLabel} (${exportRows.length} data non-demo) berhasil diunduh.`,
      });
    } catch (error) {
      console.error('Gagal mengekspor rekap akun ke Excel.', error);
      showNotice({
        tone: 'error',
        text: 'Unduhan Excel gagal. Periksa izin unduhan browser lalu coba lagi.',
      });
    }
  };

  const handlePrintRecap = () => {
    if (exportRows.length === 0) {
      showNotice({
        tone: 'error',
        text: `Tidak ada data non-demo pada tab ${tabLabel} untuk dicetak.`,
      });
      return;
    }
    const body = document.body;
    body.classList.add('account-recap-print');
    window.addEventListener(
      'afterprint',
      () => body.classList.remove('account-recap-print'),
      { once: true }
    );
    window.setTimeout(
      () => body.classList.remove('account-recap-print'),
      30000
    );
    window.print();
  };

  const handleTabChange = (nextTab: AccountTab) => {
    setActiveTab(nextTab);
    setRoleFilter('all');
    setCredentialScope('all');
    setSelectedCredentialIds([]);
    setCredentialCards([]);
    setGenError('');
    setCopied(false);
  };

  const handleCredentialScopeChange = (scope: CredentialScope) => {
    setCredentialScope(scope);
    if (scope === 'one' && selectedCredentialIds.length > 1) {
      setSelectedCredentialIds(selectedCredentialIds.slice(0, 1));
    }
  };

  const toggleCredentialTarget = (id: string) => {
    setSelectedCredentialIds((current) => {
      if (credentialScope === 'one') return [id];
      return current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id];
    });
  };

  const toggleLinkedStudent = (studentId: string) => {
    setDraft((prev) => {
      const linked = prev.linkedStudentIds ?? [];
      const nextIds = linked.includes(studentId)
        ? linked.filter((id) => id !== studentId)
        : [...linked, studentId];
      return {
        ...prev,
        linkedStudentIds: nextIds,
        linkedStudentNis: activeStudents
          .filter((student) => nextIds.includes(student.id))
          .map((student) => student.nis),
      };
    });
  };

  const handleGenerateCredentials = (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setGenError('');
    setCredentialCards([]);
    setCopied(false);

    if (credentialScope !== 'all' && selectedCredentialIds.length === 0) {
      setGenError('Pilih setidaknya satu akun untuk dibuatkan kredensial.');
      return;
    }
    if (credentialScope === 'one' && selectedCredentialIds.length !== 1) {
      setGenError('Pilih tepat satu akun untuk cakupan satu akun.');
      return;
    }
    if (credentialInputStudents.length === 0) {
      setGenError(
        activeTab === 'parents'
          ? 'Akun orang tua terpilih belum tertaut ke murid aktif.'
          : 'Belum ada data murid aktif yang cocok untuk dibuatkan kredensial.'
      );
      return;
    }

    const parentPasswords = new Map<string, string>();
    const inputs = credentialInputStudents.map((student) => {
      const existingParent = findParentAccount(student, state.accounts);
      let parentPassword = createRandomPassword();
      if (existingParent) {
        parentPassword =
          parentPasswords.get(existingParent.id) ?? createRandomPassword();
        parentPasswords.set(existingParent.id, parentPassword);
      }

      return {
        nis: student.nis,
        parentName: existingParent?.name ?? `Orang Tua ${student.nickname}`,
        parentEmail:
          existingParent?.email ?? buildParentEmailSuggestion(student.nis),
        parentPassword,
        childPin: createRandomPin(),
        parentAccountId: existingParent?.id,
      };
    });

    const result = generateCredentialPackages(inputs);
    if (result.error || !result.packages) {
      setGenError(result.error ?? 'Kredensial gagal dibuat. Silakan coba lagi.');
      return;
    }

    const generatedAt = new Date().toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    const cards = result.packages.flatMap((credential) => {
      if (!credential.student || !credential.parentAccount) return [];
      return [{
        nis: credential.student.nis,
        studentName: credential.student.name,
        className: credential.student.className,
        childPin: credential.student.pin,
        parentName: credential.parentAccount.name,
        parentEmail: credential.parentAccount.email,
        parentPassword: credential.parentAccount.password,
        parentAccountId: credential.parentAccount.id,
        updated: !credential.created,
        generatedAt,
      }];
    });
    if (cards.length !== credentialInputStudents.length) {
      setGenError('Sebagian kartu gagal disiapkan. Silakan coba kembali.');
      return;
    }
    setCredentialCards(cards);

    showNotice({
      tone: 'success',
      text: `${cards.length} kartu kredensial berhasil dibuat/diperbarui dan tersimpan ke database.`,
    });
  };

  const credentialText = useMemo(() => {
    if (credentialCards.length === 0) return '';
    return credentialCards
      .map((card) =>
        [
          'KARTU KREDENSIAL SLC',
          `Nama Siswa : ${card.studentName}`,
          `Kelas      : ${card.className}`,
          `NIS        : ${card.nis}`,
          '',
          'AKUN ANAK (SISWA)',
          `NIS : ${card.nis}`,
          `PIN : ${card.childPin}`,
          '',
          'AKUN ORANG TUA / WALI',
          `Nama      : ${card.parentName}`,
          `Email     : ${card.parentEmail}`,
          `Kata sandi: ${card.parentPassword}`,
          '',
          `Login aplikasi: ${window.location.origin}`,
          'Simpan kartu ini dan jangan bagikan PIN/kata sandi kepada orang lain.',
        ].join('\n')
      )
      .join('\n\n----------------------------------------\n\n');
  }, [credentialCards]);

  const handleCopyCredentials = async () => {
    try {
      await navigator.clipboard.writeText(credentialText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      showNotice({
        tone: 'error',
        text: 'Browser menolak akses clipboard. Silakan blok teks kartu lalu salin manual.',
      });
    }
  };

  const handlePrintCredentials = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <style>{`
        @page {
          size: 215mm 330mm;
          margin: 10mm;
        }

        .credential-print-page {
          display: contents;
        }

        .credential-card {
          margin-bottom: 1.25rem;
        }

        .account-recap-print-only {
          display: none;
        }

        @media print {
          body * { visibility: hidden !important; }
          #credential-card-list, #credential-card-list * { visibility: visible !important; }
          #credential-card-list {
            position: absolute !important;
            inset: 0 auto auto 0 !important;
            width: 195mm !important;
          }
          body.account-recap-print * { visibility: hidden !important; }
          body.account-recap-print #credential-card-list,
          body.account-recap-print #credential-card-list * {
            visibility: hidden !important;
          }
          body.account-recap-print #account-recap-print,
          body.account-recap-print #account-recap-print * {
            visibility: visible !important;
          }
          body.account-recap-print #account-recap-print {
            display: block !important;
            position: absolute !important;
            inset: 0 auto auto 0 !important;
            width: 100% !important;
            padding: 8mm !important;
            color: #0f172a !important;
            background: white !important;
            font-family: Arial, sans-serif !important;
          }
          #account-recap-print h1 {
            margin: 0 0 3mm !important;
            font-size: 18pt !important;
          }
          #account-recap-print p {
            margin: 0 0 5mm !important;
            font-size: 9pt !important;
          }
          #account-recap-print table {
            width: 100% !important;
            border-collapse: collapse !important;
            font-size: 8pt !important;
          }
          #account-recap-print th,
          #account-recap-print td {
            border: 0.2mm solid #94a3b8 !important;
            padding: 2mm !important;
            text-align: left !important;
            vertical-align: top !important;
            overflow-wrap: anywhere !important;
          }
          #account-recap-print th {
            background: #e2e8f0 !important;
            font-weight: 700 !important;
          }
          #account-recap-print .account-recap-print-note {
            margin-top: 5mm !important;
            color: #475569 !important;
          }
          .credential-print-page {
            display: grid !important;
            grid-template-columns: repeat(2, 80mm) !important;
            grid-template-rows: repeat(5, 50mm) !important;
            gap: 4.5mm !important;
            justify-content: center !important;
            align-content: center !important;
            width: 195mm !important;
            height: 310mm !important;
            margin: 0 !important;
            box-sizing: border-box !important;
            break-after: page !important;
            page-break-after: always !important;
          }
          .credential-print-page:last-child {
            break-after: auto !important;
            page-break-after: auto !important;
          }
          .credential-card {
            width: 80mm !important;
            height: 50mm !important;
            aspect-ratio: 80 / 50 !important;
            display: flex !important;
            flex-direction: column !important;
            box-sizing: border-box !important;
            margin: 0 !important;
            overflow: hidden !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            border: 0.25mm dashed #64748b !important;
            box-shadow: none !important;
          }
          .credential-card__header {
            flex: 0 0 auto !important;
            padding: 1.3mm 2mm !important;
          }
          .credential-card__header > .flex {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) auto !important;
            grid-template-rows: auto auto auto !important;
            align-items: center !important;
            column-gap: 1.5mm !important;
            row-gap: 0.2mm !important;
          }
          .credential-card__header > .flex > :first-child {
            display: contents !important;
            min-width: 0 !important;
          }
          .credential-card__title {
            grid-column: 1 / -1 !important;
            grid-row: 1 !important;
            font-size: 4.5pt !important;
            line-height: 1.1 !important;
            letter-spacing: 0.08em !important;
          }
          .credential-card__name {
            margin-top: 0.35mm !important;
            grid-column: 1 / -1 !important;
            grid-row: 2 !important;
            font-size: 12pt !important;
            line-height: 1.05 !important;
            overflow-wrap: anywhere !important;
          }
          .credential-card__class {
            margin-top: 0.2mm !important;
            grid-column: 1 !important;
            grid-row: 3 !important;
            font-size: 5.5pt !important;
            line-height: 1.1 !important;
          }
          .credential-card__nis-box {
            grid-column: 2 !important;
            grid-row: 3 !important;
            justify-self: end !important;
            padding: 0.6mm 1.2mm !important;
          }
          .credential-card__nis-label {
            font-size: 4.5pt !important;
          }
          .credential-card__nis-value {
            font-size: 11pt !important;
            line-height: 1 !important;
          }
          .credential-card__details {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) !important;
            grid-template-rows: max-content max-content !important;
            align-content: start !important;
            gap: 0.6mm !important;
            flex: 1 1 auto !important;
            min-height: 0 !important;
            padding: 1mm 1.8mm !important;
          }
          .credential-card__panel {
            min-width: 0 !important;
            overflow: visible !important;
            padding: 0.8mm 1.2mm !important;
            border-radius: 1.2mm !important;
          }
          .credential-card__panel-title {
            gap: 0.8mm !important;
            font-size: 5.2pt !important;
            line-height: 1 !important;
          }
          .credential-card__icon {
            width: 3.5mm !important;
            height: 3.5mm !important;
          }
          .credential-card__icon svg {
            width: 2.2mm !important;
            height: 2.2mm !important;
          }
          .credential-card__list {
            display: grid !important;
            gap: 0.45mm !important;
            margin-top: 0.5mm !important;
            font-size: 5.2pt !important;
            line-height: 1.05 !important;
          }
          .credential-card__list > * {
            margin-block: 0 !important;
          }
          .credential-card__list dt {
            font-size: 4.5pt !important;
            line-height: 1 !important;
          }
          .credential-card__list dd {
            margin: 0 !important;
            font-size: 5.5pt !important;
            line-height: 1.05 !important;
            overflow-wrap: anywhere !important;
          }
          .credential-card__list > div.flex {
            align-items: center !important;
            gap: 0.5mm !important;
          }
          .credential-card__list > div.flex dd {
            font-size: 8pt !important;
          }
          .credential-card__list > div.flex dd.rounded-lg {
            padding: 0.5mm 1mm !important;
            font-size: 8pt !important;
            line-height: 1 !important;
          }
          .credential-card img {
            max-width: 100% !important;
            height: auto !important;
            object-fit: contain !important;
          }
          .credential-card__hint {
            display: none !important;
          }
          .credential-card__footer {
            display: none !important;
          }
          .credential-card__parent-list {
            gap: 0.5mm !important;
          }
          .credential-card__parent-row {
            display: grid !important;
            grid-template-columns: 12mm minmax(0, 1fr) !important;
            align-items: start !important;
            gap: 0.5mm !important;
          }
          .credential-card__parent-row dt {
            white-space: nowrap !important;
          }
          .credential-card__parent-row dd {
            min-width: 0 !important;
            margin: 0 !important;
            font-size: 6pt !important;
            text-align: left !important;
            overflow-wrap: anywhere !important;
          }
          .credential-card__parent-row dd.rounded-lg {
            padding: 0.4mm 0.8mm !important;
          }
          .credential-card * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            role={notice.tone === 'error' ? 'alert' : 'status'}
            aria-live={notice.tone === 'error' ? 'assertive' : 'polite'}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm ${
              notice.tone === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {notice.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <section className="surface-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white flex items-center justify-center shrink-0 shadow-sm">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-display font-extrabold text-[#0d1636]">
                Manajemen Akun
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
                Tambah, edit, dan hapus akun staf serta orang tua. Perubahan
                langsung tersinkron ke halaman login, sesi aktif, relasi anak,
                dan seluruh dashboard.
              </p>
              <div
                role="status"
                aria-live="polite"
                className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold ${
                  cloudSyncStatus === 'online'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : cloudSyncStatus === 'syncing'
                    ? 'bg-sky-50 border-sky-200 text-sky-700'
                    : cloudSyncStatus === 'connecting'
                    ? 'bg-slate-100 border-slate-200 text-slate-600'
                    : cloudSyncStatus === 'denied'
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-amber-50 border-amber-200 text-amber-700'
                }`}
                title="Status sinkronisasi akun ke Firebase Realtime Database"
              >
                {cloudSyncStatus === 'syncing' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : cloudSyncStatus === 'online' ? (
                  <Cloud className="w-3.5 h-3.5" />
                ) : (
                  <CloudOff className="w-3.5 h-3.5" />
                )}
                <span>
                  {cloudSyncStatus === 'online'
                    ? 'Tersinkron realtime ke database'
                    : cloudSyncStatus === 'syncing'
                    ? 'Menyimpan perubahan ke Firebase…'
                    : cloudSyncStatus === 'connecting'
                    ? 'Menghubungkan ke database…'
                    : cloudSyncStatus === 'denied'
                    ? 'Akses database ditolak; perubahan hanya lokal'
                    : 'Koneksi terputus; perubahan menunggu sinkronisasi'}
                </span>
              </div>
            </div>
          </div>

          {activeTab !== 'students' && (
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={openCreateForm}
              className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Akun</span>
            </motion.button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            {
              label: 'Total Akun',
              value: stats.total,
              className: 'bg-indigo-50 text-indigo-900 border-indigo-200',
            },
            {
              label: 'Admin',
              value: stats.admin,
              className: 'bg-violet-50 text-violet-900 border-violet-200',
            },
            {
              label: 'Pendidik',
              value: stats.teachers,
              className: 'bg-emerald-50 text-emerald-900 border-emerald-200',
            },
            {
              label: 'Orang Tua',
              value: stats.parents,
              className: 'bg-amber-50 text-amber-900 border-amber-200',
            },
            {
              label: 'Akun Siswa',
              value: stats.students,
              className: 'bg-sky-50 text-sky-900 border-sky-200',
            },
          ].map((item) => (
            <div
              key={item.label}
              className={`rounded-2xl border px-3.5 py-3 ${item.className}`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wide opacity-70">
                {item.label}
              </div>
              <div className="mt-0.5 text-2xl font-display font-extrabold tabular-nums">
                {item.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="surface-card p-4 sm:p-5">
        <div
          role="tablist"
          aria-label="Jenis akun"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2"
        >
          {[
            {
              id: 'staff' as const,
              label: 'Admin & Guru/Staf',
              count: stats.admin + stats.teachers,
            },
            { id: 'parents' as const, label: 'Orang Tua', count: stats.parents },
            { id: 'students' as const, label: 'Murid', count: stats.students },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-xs font-bold transition-colors ${
                activeTab === tab.id
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>{tab.label}</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] tabular-nums ring-1 ring-black/5">
                {tab.count}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1 lg:max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder={
                activeTab === 'students'
                  ? 'Cari nama, NIS, kelas, atau orang tua...'
                  : 'Cari nama, email, peran...'
              }
              aria-label={`Cari ${tabLabel}`}
              className="w-full pl-9 pr-3 py-2.5 text-xs bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'staff' && (
              <select
                value={roleFilter}
                onChange={(event) =>
                  setRoleFilter(
                    event.target.value as 'all' | ManageableAccountRole
                  )
                }
                aria-label="Filter peran akun"
                className="px-3 py-2.5 text-xs font-semibold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5]"
              >
                <option value="all">Semua Peran</option>
                {ACCOUNT_ROLE_OPTIONS.filter(
                  (option) =>
                    option.role === 'admin' ||
                    option.role.startsWith('guru_')
                ).map((option) => (
                  <option key={option.role} value={option.role}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleExportXlsx}
              disabled={exportRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>Excel ({exportRows.length})</span>
            </button>
            <button
              type="button"
              onClick={handlePrintRecap}
              disabled={exportRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              <span>PDF / Cetak</span>
            </button>
          </div>
        </div>
        <p className="mt-2 text-[10px] text-slate-400">
          Ekspor mengikuti tab, pencarian, dan filter aktif; data demo serta
          password/PIN tidak disertakan. Pilih “Simpan sebagai PDF” pada dialog
          cetak untuk menyimpan rekap.
        </p>
      </section>

      {activeTab !== 'staff' && (
      <section className="surface-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#16b864] to-[#0a7b40] text-white flex items-center justify-center shrink-0 shadow-sm">
              <IdCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#0d1636]">
                {activeTab === 'students'
                  ? 'Generate Kredensial Murid'
                  : 'Generate Kredensial Orang Tua'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
                {activeTab === 'students'
                  ? 'Pilih satu, beberapa, atau seluruh murid. NIS tetap digunakan sebagai ID login dan relasi orang tua.'
                  : 'Pilih akun orang tua untuk memperbarui kata sandi dan PIN anak-anak yang sudah tertaut.'}
              </p>
            </div>
          </div>
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold ${
              cloudSyncStatus === 'online'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : cloudSyncStatus === 'syncing'
                ? 'bg-sky-50 border-sky-200 text-sky-700'
                : cloudSyncStatus === 'denied'
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-amber-50 border-amber-200 text-amber-700'
            }`}
          >
            {cloudSyncStatus === 'syncing' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Cloud className="w-3.5 h-3.5" />
            )}
            <span>
              {cloudSyncStatus === 'online'
                ? 'Tersimpan realtime ke Firebase'
                : cloudSyncStatus === 'syncing'
                ? 'Menyimpan ke Firebase…'
                : cloudSyncStatus === 'denied'
                ? 'Akses Firebase ditolak'
                : 'Menunggu koneksi database'}
            </span>
          </div>
        </div>

        <form onSubmit={handleGenerateCredentials} className="mt-5 space-y-4">
          {genError && (
            <div className="flex items-start gap-2 px-3.5 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{genError}</span>
            </div>
          )}

          <div
            role="radiogroup"
            aria-label="Cakupan generate kredensial"
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
          >
            {[
              { id: 'one' as const, label: 'Satu akun' },
              { id: 'selected' as const, label: 'Beberapa akun' },
              { id: 'all' as const, label: 'Seluruh akun' },
            ].map((scope) => (
              <button
                key={scope.id}
                type="button"
                role="radio"
                aria-checked={credentialScope === scope.id}
                onClick={() => handleCredentialScopeChange(scope.id)}
                className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                  credentialScope === scope.id
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {scope.label}
              </button>
            ))}
          </div>

          {credentialScope !== 'all' && (
            <div className="rounded-xl border border-slate-200">
              <div className="border-b border-slate-100 px-3.5 py-2.5 text-[11px] font-bold text-slate-600">
                Pilih {credentialScope === 'one' ? 'satu akun' : 'akun-akun'}
                {credentialTargets.length > 0 && ` · ${credentialTargets.length} tampil`}
              </div>
              {credentialTargets.length > 0 ? (
                <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto">
                  {credentialTargets.map((target) => (
                    <label
                      key={target.id}
                      className="flex cursor-pointer items-start gap-3 px-3.5 py-2.5 hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={selectedCredentialIds.includes(target.id)}
                        onChange={() => toggleCredentialTarget(target.id)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-slate-800">
                          {target.label}
                        </span>
                        <span className="block truncate text-[10px] text-slate-500">
                          {target.detail}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="px-3.5 py-4 text-xs text-slate-500">
                  Tidak ada akun aktif yang cocok dengan pencarian.
                </p>
              )}
            </div>
          )}

          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
            <p className="text-xs font-bold text-amber-950">
              {credentialInputStudents.length} murid akan menerima kredensial
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
              NIS tetap dipertahankan. PIN murid dan kata sandi orang tua akan
              diacak ulang; memilih satu akun orang tua akan memperbarui semua
              anak yang tertaut kepadanya.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-[11px] leading-relaxed text-slate-500 max-w-xl">
              Kredensial disimpan melalui sinkronisasi Firebase yang sudah
              berjalan dan hasilnya dapat disalin atau dicetak.
            </p>
            <motion.button
              type="submit"
              disabled={credentialInputStudents.length === 0}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0a7b40] rounded-xl shadow-md cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <IdCard className="w-4 h-4" />
              <span>Generate Kredensial</span>
            </motion.button>
          </div>
        </form>

        {credentialCards.length > 0 && (
          <div className="mt-7 border-t border-slate-100 pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-display font-bold text-[#0d1636]">
                  {credentialCards.length} Kartu Kredensial Siap Dibagikan
                </p>
                <p className="text-[11px] text-slate-500">
                  Dibuat/diperbarui {credentialCards[0].generatedAt} ·
                  tersimpan di database
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={handleCopyCredentials}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>{copied ? 'Tersalin!' : 'Salin Semua'}</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={handlePrintCredentials}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Semua</span>
                </motion.button>
              </div>
            </div>

            <div id="credential-card-list" className="space-y-5">
              {Array.from(
                { length: Math.ceil(credentialCards.length / 10) },
                (_, pageIndex) => (
                  <div
                    className="credential-print-page"
                    key={`credential-page-${pageIndex}`}
                  >
                    {credentialCards
                      .slice(pageIndex * 10, pageIndex * 10 + 10)
                      .map((credentialCard) => (
                        <div
                          key={`${credentialCard.nis}-${credentialCard.parentAccountId}`}
                          className="credential-card overflow-hidden rounded-3xl border-2 border-indigo-200 bg-white shadow-sm"
                        >
                  <div className="credential-card__header bg-gradient-to-r from-[#1e2a78] via-[#312e81] to-[#4f46e5] px-6 py-5 text-white">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="credential-card__title text-[10px] font-bold uppercase tracking-[0.22em] text-indigo-200">
                          Kartu Kredensial SLC · Tahun Ajaran 2026/2027
                        </div>
                        <div className="credential-card__name mt-1.5 text-xl font-display font-extrabold leading-tight">
                          {credentialCard.studentName}
                        </div>
                        <div className="credential-card__class mt-0.5 text-xs font-semibold text-indigo-100">
                          Kelas {credentialCard.className}
                        </div>
                      </div>
                      <div className="credential-card__nis-box rounded-2xl bg-white/10 px-4 py-2.5 text-right ring-1 ring-white/20">
                        <div className="credential-card__nis-label text-[10px] font-bold uppercase tracking-widest text-indigo-200">
                          NIS
                        </div>
                        <div className="credential-card__nis-value font-mono text-2xl font-extrabold tracking-wide">
                          {credentialCard.nis}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="credential-card__details grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6">
                    <div className="credential-card__panel rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
                      <div className="credential-card__panel-title flex items-center gap-2 text-xs font-bold text-emerald-900">
                        <span className="credential-card__icon flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
                          <GraduationCap className="h-4 w-4" />
                        </span>
                        Akun Anak (Siswa)
                      </div>
                      <dl className="credential-card__list mt-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-3">
                          <dt className="font-semibold text-emerald-800/80">
                            NIS
                          </dt>
                          <dd className="font-mono text-sm font-extrabold text-emerald-950">
                            {credentialCard.nis}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <dt className="font-semibold text-emerald-800/80">
                            PIN
                          </dt>
                          <dd className="rounded-lg bg-white px-2.5 py-1 font-mono text-base font-extrabold tracking-[0.3em] text-emerald-950 ring-1 ring-emerald-200">
                            {credentialCard.childPin}
                          </dd>
                        </div>
                      </dl>
                      <p className="credential-card__hint mt-3 text-[11px] leading-relaxed text-emerald-800">
                        Cara masuk: pilih <strong>Login Siswa</strong>,
                        masukkan NIS di atas, lalu 4 digit PIN.
                      </p>
                    </div>

                    <div className="credential-card__panel rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                      <div className="credential-card__panel-title flex items-center gap-2 text-xs font-bold text-amber-900">
                        <span className="credential-card__icon flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-white">
                          <Users className="h-4 w-4" />
                        </span>
                        Akun Orang Tua / Wali
                      </div>
                      <dl className="credential-card__list credential-card__parent-list mt-3 space-y-2 text-xs">
                        <div className="credential-card__parent-row">
                          <dt className="font-semibold text-amber-800/80">
                            Nama
                          </dt>
                          <dd className="font-bold text-amber-950">
                            {credentialCard.parentName}
                          </dd>
                        </div>
                        <div className="credential-card__parent-row">
                          <dt className="font-semibold text-amber-800/80">
                            Email
                          </dt>
                          <dd className="break-all font-mono font-bold text-amber-950">
                            {credentialCard.parentEmail}
                          </dd>
                        </div>
                        <div className="credential-card__parent-row">
                          <dt className="font-semibold text-amber-800/80">
                            Kata sandi
                          </dt>
                          <dd className="rounded-lg bg-white px-2.5 py-1 font-mono font-extrabold text-amber-950 ring-1 ring-amber-200">
                            {credentialCard.parentPassword}
                          </dd>
                        </div>
                      </dl>
                      <p className="credential-card__hint mt-3 text-[11px] leading-relaxed text-amber-800">
                        Login memakai email + kata sandi. Data anak yang tampil
                        otomatis dicocokkan lewat NIS{' '}
                        <strong>{credentialCard.nis}</strong>.
                      </p>
                    </div>
                  </div>

                  <div className="credential-card__footer flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-slate-200 px-6 py-3 text-[10px] text-slate-500">
                    <span>
                      Simpan kartu ini dengan aman. Jangan bagikan PIN atau kata
                      sandi kepada orang lain.
                    </span>
                    <span className="font-semibold text-slate-600">
                      {typeof window !== 'undefined' ? window.location.host : ''}
                    </span>
                  </div>
                        </div>
                      ))}
                  </div>
                )
              )}
            </div>

            <p className="mt-2 text-[11px] text-slate-500">
              Tip: klik <strong>Cetak Semua</strong> lalu pilih “Simpan sebagai
              PDF” untuk menyimpan semua kartu dalam satu dokumen. Gunakan
              ukuran F4 dan skala 100% (Actual size) agar ukuran kartu akurat.
            </p>
          </div>
        )}
      </section>
      )}

      <section className="surface-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-display font-bold text-[#0d1636]">
              {activeTab === 'staff'
                ? 'Daftar Admin & Guru/Staf'
                : activeTab === 'parents'
                ? 'Daftar Orang Tua'
                : 'Daftar Murid'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeTab === 'students'
                ? `${visibleStudents.length} dari ${activeStudents.length} murid aktif ditampilkan.`
                : `${accounts.length} akun ditampilkan dari ${
                    activeTab === 'staff'
                      ? stats.admin + stats.teachers
                      : stats.parents
                  } akun pada tab ini.`}
            </p>
          </div>
        </div>

        {activeTab === 'students' ? (
          visibleStudents.length === 0 ? (
            <div className="py-12 text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-800">
                Tidak ada murid yang cocok
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Ubah kata kunci atau kelola data murid melalui menu Daftar
                Siswa &amp; Kelas.
              </p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[700px] text-left">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <th className="px-3 py-2.5 font-bold">Murid / NIS</th>
                    <th className="px-3 py-2.5 font-bold">Kelas</th>
                    <th className="px-3 py-2.5 font-bold">Orang Tua Tertaut</th>
                    <th className="px-3 py-2.5 font-bold">Status Kredensial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleStudents.map((student) => {
                    const parent = findParentAccount(student, state.accounts);
                    return (
                      <tr
                        key={student.id}
                        className="hover:bg-[#f8faff] transition-colors"
                      >
                        <td className="px-3 py-3.5">
                          <div className="text-xs font-bold text-slate-900">
                            {student.name}
                          </div>
                          <div className="mt-0.5 text-[11px] font-mono text-slate-500">
                            NIS {student.nis}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-xs font-semibold text-slate-700">
                          {student.className}
                        </td>
                        <td className="px-3 py-3.5">
                          {parent ? (
                            <>
                              <div className="text-xs font-semibold text-slate-800">
                                {parent.name}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {parent.email}
                              </div>
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              Belum tertaut
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3.5">
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                            <KeyRound className="h-3.5 w-3.5" />
                            NIS + PIN terdaftar
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : accounts.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <UserCog className="w-6 h-6" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-800">
              Tidak ada akun yang cocok
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Ubah kata kunci/filter atau tambahkan akun baru.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="px-3 py-2.5 font-bold">Akun</th>
                  <th className="px-3 py-2.5 font-bold">Peran</th>
                  <th className="px-3 py-2.5 font-bold">Cakupan</th>
                  <th className="px-3 py-2.5 font-bold">Kredensial</th>
                  <th className="px-3 py-2.5 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((account) => {
                  const meta = accountRoleMeta(account.role);
                  const Icon = ROLE_ICON[meta.role];
                  const isActive = account.id === activeUserId;
                  const linkedStudents = activeStudents.filter(
                    (student) =>
                      (account.linkedStudentIds ?? []).includes(student.id) ||
                      (account.linkedStudentNis ?? []).includes(student.nis)
                  );
                  return (
                    <tr
                      key={account.id}
                      className="hover:bg-[#f8faff] transition-colors"
                    >
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl bg-gradient-to-br ${meta.iconBgClass} text-white flex items-center justify-center shrink-0 shadow-xs`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {account.name}
                              </span>
                              {isActive && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold">
                                  AKTIF
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {account.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {account.roleLabel}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="text-[11px] font-medium text-slate-700">
                          {account.scopeSummary}
                        </div>
                        {linkedStudents.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {linkedStudents.map((student) => (
                              <span
                                key={student.id}
                                className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600"
                              >
                                {student.nickname} · {student.className} · NIS {student.nis}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                          <Mail className="w-3.5 h-3.5" />
                          <span className="font-mono">{account.email}</span>
                        </div>
                        <div className="mt-1 inline-flex items-center gap-1.5 text-[10px] text-slate-400">
                          <KeyRound className="w-3 h-3" />
                          <span className="font-mono">••••••</span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => openEditForm(account)}
                            aria-label={`Edit akun ${account.name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#1d63f5] hover:bg-sky-50 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            disabled={isActive}
                            onClick={() => setDeleteTarget(account)}
                            aria-label={`Hapus akun ${account.name}`}
                            title={
                              isActive
                                ? 'Akun yang sedang digunakan tidak dapat dihapus'
                                : 'Hapus akun'
                            }
                            className={`p-2 rounded-lg transition-colors ${
                              isActive
                                ? 'text-slate-300 cursor-not-allowed'
                                : 'text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer'
                            }`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </motion.button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-5 rounded-xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs text-sky-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            {activeTab === 'students'
              ? 'Data murid dan pengubahan NIS/PIN selain generator kredensial tetap dikelola melalui menu '
              : 'Perubahan akun tersinkron realtime ke Firebase. '}
            {activeTab === 'students' && (
              <strong>Daftar Siswa &amp; Kelas</strong>
            )}
            {activeTab === 'students' &&
              ' agar data penilaian, relasi orang tua, dan rapor tetap terjaga.'}
          </p>
        </div>

        <div
          id="account-recap-print"
          className="account-recap-print-only"
          aria-hidden="true"
        >
          <h1>Rekap {tabLabel}</h1>
          <p>Dicetak {new Date().toLocaleString('id-ID')}</p>
          <table>
            <thead>
              <tr>
                {exportRows.length > 0 &&
                  Object.keys(exportRows[0]).map((header) => (
                    <th key={header}>{header}</th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {exportRows.map((row, index) => (
                <tr key={`recap-${index}`}>
                  {Object.values(row).map((value, cellIndex) => (
                    <td key={`${index}-${cellIndex}`}>{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="account-recap-print-note">
            Rekap tidak memuat password, PIN, atau data akun demo.
          </p>
        </div>
      </section>

      <ModalDialog
        open={formOpen}
        onClose={closeForm}
        title={editingAccount ? 'Edit Akun' : 'Tambah Akun Baru'}
        subtitle={
          editingAccount
            ? 'Perbarui identitas, peran, atau kredensial akun.'
            : 'Buat akun login baru untuk staf atau orang tua.'
        }
        icon={<UserCog className="w-5 h-5" />}
        tone="blue"
        size="lg"
        footer={
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={closeForm}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Batal
            </motion.button>
            <motion.button
              type="submit"
              form="account-form"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              className="btn-sheen px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl cursor-pointer"
            >
              {editingAccount ? 'Simpan Perubahan' : 'Buat Akun'}
            </motion.button>
          </>
        }
      >
        <form id="account-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="flex items-start gap-2 px-3.5 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={draft.name}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, name: event.target.value }))
                }
                placeholder="Contoh: Ibu Sinta Maharani, S.Pd"
                className="w-full px-3.5 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Peran Akun
              </label>
              <select
                value={draft.role}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    role: event.target.value as ManageableAccountRole,
                    assignedClass:
                      event.target.value === 'guru_kelas'
                        ? prev.assignedClass || availableClasses[0] || '4A'
                        : prev.assignedClass,
                  }))
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              >
                {ACCOUNT_ROLE_OPTIONS.map((option) => (
                  <option key={option.role} value={option.role}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                {accountRoleMeta(draft.role).description}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Email Login
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="off"
                  value={draft.email}
                  onChange={(event) =>
                    setDraft((prev) => ({ ...prev, email: event.target.value }))
                  }
                  placeholder="nama@sekolah.sch.id"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={draft.password}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      password: event.target.value,
                    }))
                  }
                  className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Minimal 6 karakter. Kata sandi ini dipakai pada form login.
              </p>
            </div>
          </div>

          {draft.role === 'guru_kelas' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Kelas yang Diampu
              </label>
              <select
                value={draft.assignedClass ?? ''}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    assignedClass: event.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 text-sm bg-[#f8faff] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1d63f5] focus:bg-white"
              >
                {availableClasses.map((className) => (
                  <option key={className} value={className}>
                    Kelas {className}
                  </option>
                ))}
              </select>
            </div>
          )}

          {draft.role === 'orang_tua' && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label className="block text-xs font-bold text-slate-700">
                  Siswa yang Terhubung
                </label>
                <span className="text-[11px] text-slate-500">
                  {draft.linkedStudentIds?.length ?? 0} dipilih
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-[#f8faff] p-2.5">
                {activeStudents.map((student) => {
                  const checked = (draft.linkedStudentIds ?? []).includes(
                    student.id
                  );
                  return (
                    <label
                      key={student.id}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleLinkedStudent(student.id)}
                        className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="min-w-0">
                        <span className="block font-bold truncate">
                          {student.name}
                        </span>
                        <span className="block text-[10px] opacity-70">
                          Kelas {student.className} · NIS {student.nis}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Relasi ini otomatis memperbarui akses orang tua ke profil,
                penilaian, dan pengesahan rapor anak.
              </p>
            </div>
          )}

          <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 px-4 py-3 text-xs text-indigo-900">
            Akun akan langsung muncul di halaman login dan akses cepat peran.
            Jika Anda mengedit akun yang sedang aktif, sesi ini ikut diperbarui
            tanpa perlu logout.
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Akun?"
        subtitle={deleteTarget?.email}
        description={
          <span>
            Akun <strong>{deleteTarget?.name}</strong> akan dihapus permanen dan
            tidak bisa digunakan untuk login lagi. Relasi orang tua ke siswa
            juga akan dilepas.
          </span>
        }
        confirmLabel="Ya, Hapus Akun"
        tone="rose"
        icon={<Trash2 className="w-5 h-5" />}
      />
    </div>
  );
};
