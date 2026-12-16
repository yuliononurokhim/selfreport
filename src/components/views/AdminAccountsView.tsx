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
  Sparkles,
  Trash2,
  UserCog,
  UserPlus,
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

interface GeneratedCredential {
  id: string;
  label: string;
  detail: string;
  value: string;
  kind: 'pin' | 'password';
  generatedAt: string;
}

type LoginPrintCard =
  | {
      id: string;
      kind: 'student';
      name: string;
      nis: string;
      className: string;
      pin: string;
    }
  | {
      id: string;
      kind: 'parent';
      name: string;
      email: string;
      password: string;
      children: Student[];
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
    generateStudentPins,
    generateAccountPasswords,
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
  const [credentialCards, setCredentialCards] = useState<GeneratedCredential[]>(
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
    if (activeTab === 'staff') {
      return accounts.map((account) => ({
        id: account.id,
        label: account.name,
        detail: `${account.email} · ${account.roleLabel}`,
      }));
    }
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
    return visibleStudents.map((student) => ({
      id: student.id,
      label: student.name,
      detail: `${student.nis} · Kelas ${student.className}`,
    }));
  }, [activeTab, accounts, activeStudents, state.accounts, visibleStudents]);

  // "Seluruh akun" = semua akun pada tab aktif (bukan hanya hasil filter/pencarian).
  const allCredentialTargetIds = useMemo(() => {
    if (activeTab === 'students') return activeStudents.map((s) => s.id);
    if (activeTab === 'parents')
      return state.accounts.filter((a) => a.role === 'orang_tua').map((a) => a.id);
    return state.accounts.filter((a) => a.role === 'admin' || a.role.startsWith('guru_')).map((a) => a.id);
  }, [activeTab, activeStudents, state.accounts]);

  const credentialSelectedIds = useMemo(
    () =>
      credentialScope === 'all'
        ? allCredentialTargetIds
        : credentialTargets
            .map((target) => target.id)
            .filter((id) => selectedCredentialIds.includes(id)),
    [allCredentialTargetIds, credentialTargets, credentialScope, selectedCredentialIds]
  );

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

  const buildExportRows = () => {
    const generated = new Map(credentialCards.map((c) => [c.id, c.value]));
    if (activeTab === 'students') {
      return visibleStudents
        .filter((student) => !DEMO_STUDENT_IDS.has(student.id))
        .map((student) => {
          const parent = findParentAccount(student, state.accounts);
          return {
            Nama: student.name,
            NIS: student.nis,
            Kelas: student.className,
            Gender: student.gender,
            'PIN Login (tersimpan)': generated.get(student.id) ?? student.pin ?? '',
            'Nama Orang Tua': parent && !isDemoAccount(parent) ? parent.name : '',
            'Email Orang Tua': parent && !isDemoAccount(parent) ? parent.email : '',
          };
        });
    }
    return accounts.map((account) => {
      if (activeTab === 'parents') {
        const linkedStudents = activeStudents.filter(
          (student) => findParentAccount(student, state.accounts)?.id === account.id
        );
        return {
          Nama: account.name,
          Email: account.email,
          'Password (tersimpan)': generated.get(account.id) ?? account.password ?? '',
          'Jumlah Anak Tertaut': linkedStudents.length,
          'NIS Anak': linkedStudents.map((student) => student.nis).join(', '),
          'Nama Anak': linkedStudents.map((student) => student.name).join(', '),
          Kelas: linkedStudents.map((student) => student.className).join(', '),
        };
      }
      return {
        Nama: account.name,
        Email: account.email,
        Peran: account.roleLabel,
        'Kelas Ampu': account.assignedClass ?? '',
        'Password (tersimpan)': generated.get(account.id) ?? account.password ?? '',
      };
    });
  };

  const handleExportXlsx = () => {
    const rows = buildExportRows();
    if (rows.length === 0) {
      showNotice({ tone: 'error', text: `Tidak ada data pada tab ${tabLabel} untuk diunduh.` });
      return;
    }
    try {
      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, tabLabel.slice(0, 31));
      XLSX.writeFile(workbook, `rekap-${activeTab}-${new Date().toISOString().slice(0, 10)}.xlsx`);
      showNotice({ tone: 'success', text: `Rekap ${tabLabel} (${rows.length} data) berhasil diunduh (Excel). Kredensial tersimpan ikut disertakan.` });
    } catch (error) {
      console.error('Gagal mengekspor rekap akun ke Excel.', error);
      showNotice({ tone: 'error', text: 'Unduhan Excel gagal. Periksa izin unduhan browser lalu coba lagi.' });
    }
  };

  const handleExportPdf = () => {
    const rows = buildExportRows();
    if (rows.length === 0) {
      showNotice({ tone: 'error', text: `Tidak ada data pada tab ${tabLabel} untuk diunduh.` });
      return;
    }
    const escape = (v: unknown) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const headers = Object.keys(rows[0] ?? {});
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Rekap ${escape(tabLabel)}</title>
      <style>body{font-family:Arial,sans-serif;padding:16px;color:#0f172a}h1{font-size:18px;margin:0 0 4px}p{font-size:11px;color:#475569;margin:0 0 12px}
      table{width:100%;border-collapse:collapse;font-size:10px}th,td{border:1px solid #94a3b8;padding:6px;text-align:left;vertical-align:top;word-break:break-word}th{background:#e2e8f0}</style></head><body>
      <h1>Rekap ${escape(tabLabel)} - Manajemen Akun</h1>
      <p>Dibuat: ${escape(new Date().toLocaleString('id-ID'))} · ${rows.length} data · memuat kredensial yang tersimpan.</p>
      <table><thead><tr>${headers.map(h=>'<th>'+escape(h)+'</th>').join('')}</tr></thead>
      <tbody>${rows.map(r=>'<tr>'+headers.map(h=>'<td>'+escape((r as Record<string, unknown>)[h])+'</td>').join('')+'</tr>').join('')}</tbody></table>
      <script>window.onload=function(){window.print();};</script></body></html>`;
    const w = window.open('', '_blank');
    if (!w) { showNotice({ tone: 'error', text: 'Popup diblokir browser. Izinkan popup untuk unduh PDF.' }); return; }
    w.document.open(); w.document.write(html); w.document.close();
    showNotice({ tone: 'success', text: `PDF rekap ${tabLabel} siap disimpan (${rows.length} data). Pilih "Simpan sebagai PDF" pada dialog cetak.` });
  };

  const handlePrintRecap = () => { handleExportPdf(); };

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
    const ids = credentialSelectedIds;
    if (ids.length === 0) {
      setGenError('Belum ada akun pada tab ini yang dapat dibuatkan kredensial.');
      return;
    }

    const generatedAt = new Date().toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    if (activeTab === 'students') {
      const result = generateStudentPins(ids);
      if (!result.ok) {
        setGenError(result.error ?? 'PIN gagal dibuat. Silakan coba lagi.');
        return;
      }
      setCredentialCards(
        result.updated.map((item) => ({
          id: item.studentId,
          label:
            activeStudents.find((student) => student.id === item.studentId)?.name ??
            item.nis,
          detail: `NIS ${item.nis}`,
          value: item.pin,
          kind: 'pin' as const,
          generatedAt,
        }))
      );
      showNotice({
        tone: 'success',
        text: `${result.updated.length} PIN murid berhasil diperbarui dan tersimpan ke database. PIN lama tidak lagi berlaku.`,
      });
      return;
    }

    const result = generateAccountPasswords(ids);
    if (!result.ok) {
      setGenError(result.error ?? 'Kata sandi gagal dibuat. Silakan coba lagi.');
      return;
    }
    setCredentialCards(
      result.updated.map((item) => ({
        id: item.accountId,
        label:
          state.accounts.find((account) => account.id === item.accountId)?.name ??
          item.email,
        detail: item.email,
        value: item.password,
        kind: 'password' as const,
        generatedAt,
      }))
    );
    showNotice({
      tone: 'success',
      text: `${result.updated.length} kata sandi akun berhasil diperbarui dan tersimpan ke database. Kata sandi lama tidak lagi berlaku.`,
    });
  };

  const credentialText = useMemo(() => {
    if (credentialCards.length === 0) return '';
    return credentialCards
      .map((card) =>
        [
          'KREDENSIAL SLC',
          card.kind === 'pin' ? 'PIN MURID' : 'KATA SANDI AKUN',
          `Nama/Email : ${card.label}`,
          `Detail     : ${card.detail}`,
          `${card.kind === 'pin' ? 'PIN       ' : 'Password  '} : ${card.value}`,
          `Dibuat     : ${card.generatedAt}`,
          '',
          `Login aplikasi: ${window.location.origin}`,
          'Simpan kredensial ini dan jangan bagikan kepada orang lain.',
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

  const handleDownloadCards = () => {
    if (activeTab === 'staff') {
      showNotice({
        tone: 'error',
        text: 'Kartu login hanya tersedia untuk akun murid dan orang tua.',
      });
      return;
    }

    const selectedIds = new Set(credentialSelectedIds);
    const studentsForCards =
      activeTab === 'students'
        ? activeStudents.filter((student) => selectedIds.has(student.id))
        : activeStudents.filter((student) =>
            state.accounts.some(
              (account) =>
                account.role === 'orang_tua' &&
                selectedIds.has(account.id) &&
                findParentAccount(student, state.accounts)?.id === account.id
            )
          );
    const parentCards = new Map<
      string,
      { account: UserAccount; children: Student[] }
    >();

    if (activeTab === 'students') {
      studentsForCards.forEach((student) => {
        const account = findParentAccount(student, state.accounts);
        if (!account) return;
        const parentCard = parentCards.get(account.id);
        if (parentCard) {
          parentCard.children.push(student);
        } else {
          parentCards.set(account.id, { account, children: [student] });
        }
      });
    } else {
      state.accounts
        .filter(
          (account) =>
            account.role === 'orang_tua' && selectedIds.has(account.id)
        )
        .forEach((account) => {
          parentCards.set(account.id, {
            account,
            children: studentsForCards.filter(
              (student) =>
                findParentAccount(student, state.accounts)?.id === account.id
            ),
          });
        });
    }

    const cards: LoginPrintCard[] = [
      ...studentsForCards.map(
        (student): LoginPrintCard => ({
          id: `student-${student.id}`,
          kind: 'student',
          name: student.name,
          nis: student.nis,
          className: student.className,
          pin: student.pin || 'Belum diatur',
        })
      ),
      ...Array.from(parentCards.values()).map(
        ({ account, children }): LoginPrintCard => ({
          id: `parent-${account.id}`,
          kind: 'parent',
          name: account.name,
          email: account.email,
          password: account.password || 'Belum diatur',
          children,
        })
      ),
    ];

    if (cards.length === 0) {
      showNotice({
        tone: 'error',
        text: 'Tidak ada akun murid atau orang tua pada cakupan yang dipilih.',
      });
      return;
    }

    const escapeHtml = (value: string) =>
      value.replace(/[&<>"']/g, (character) => {
        const entities: Record<string, string> = {
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        };
        return entities[character];
      });
    const origin = escapeHtml(window.location.origin);
    const renderCard = (card: LoginPrintCard) => {
      if (card.kind === 'student') {
        return `<article class="card">
          <header><span class="eyebrow">KARTU LOGIN MURID</span><h2>${escapeHtml(card.name)}</h2><p>Kelas ${escapeHtml(card.className)}</p></header>
          <section class="credentials"><div><span>NIS</span><strong>${escapeHtml(card.nis)}</strong></div><div><span>PIN LOGIN</span><strong class="secret">${escapeHtml(card.pin)}</strong></div></section>
          <footer>Buka ${origin} untuk masuk sebagai murid.</footer>
        </article>`;
      }

      const children =
        card.children.length > 0
          ? card.children
              .slice(0, 3)
              .map(
                (student) =>
                  `<li>${escapeHtml(student.name)} · ${escapeHtml(student.className)}</li>`
              )
              .join('') +
            (card.children.length > 3
              ? `<li>dan ${card.children.length - 3} murid lainnya</li>`
              : '')
          : '<li>Belum ada murid tertaut</li>';

      return `<article class="card">
        <header><span class="eyebrow">KARTU LOGIN ORANG TUA</span><h2>${escapeHtml(card.name)}</h2><p>Akses orang tua</p></header>
        <section class="credentials"><div><span>EMAIL LOGIN</span><strong class="email">${escapeHtml(card.email)}</strong></div><div><span>KATA SANDI</span><strong class="secret">${escapeHtml(card.password)}</strong></div></section>
        <footer><span>MURID TERTAUT</span><ul>${children}</ul></footer>
      </article>`;
    };
    const pages = Array.from(
      { length: Math.ceil(cards.length / 10) },
      (_, pageIndex) =>
        `<main class="card-page">${cards
          .slice(pageIndex * 10, pageIndex * 10 + 10)
          .map(renderCard)
          .join('')}</main>`
    ).join('');
    const printWindow = window.open('', '_blank');

    if (!printWindow) {
      showNotice({
        tone: 'error',
        text: 'Jendela cetak diblokir browser. Izinkan pop-up lalu coba lagi.',
      });
      return;
    }

    try {
      printWindow.document.open();
      printWindow.document.write(`<!doctype html>
        <html lang="id">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title>Kartu Login Murid dan Orang Tua</title>
            <style>
              @page { size: 215mm 330mm; margin: 10mm; }
              * { box-sizing: border-box; }
              body { margin: 0; color: #172554; font-family: Arial, sans-serif; }
              .card-page { width: 195mm; min-height: 310mm; display: grid; grid-template-columns: repeat(2, 80mm); grid-template-rows: repeat(5, 50mm); gap: 5mm; justify-content: center; align-content: center; break-after: page; page-break-after: always; }
              .card-page:last-child { break-after: auto; page-break-after: auto; }
              .card { width: 80mm; height: 50mm; overflow: hidden; padding: 2.5mm; border: 0.3mm dashed #94a3b8; border-radius: 2mm; display: flex; flex-direction: column; justify-content: space-between; background: linear-gradient(135deg, #f8fbff, #fff); }
              .eyebrow { color: #1d63f5; font-size: 6pt; font-weight: 800; letter-spacing: 0.6pt; }
              h2 { overflow: hidden; margin: 1mm 0 0; color: #0f172a; font-size: 11pt; line-height: 1.15; text-overflow: ellipsis; white-space: nowrap; }
              header p { margin: 0.7mm 0 0; color: #64748b; font-size: 7pt; }
              .credentials { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 2mm; align-items: start; }
              .credentials div { min-width: 0; }
              .credentials span, footer > span { display: block; color: #64748b; font-size: 5.5pt; font-weight: 700; letter-spacing: 0.3pt; }
              .credentials strong { display: block; overflow: hidden; margin-top: 0.5mm; color: #0f172a; font-family: 'Courier New', monospace; font-size: 9pt; text-overflow: ellipsis; white-space: nowrap; }
              .credentials .secret { color: #047857; font-size: 12pt; letter-spacing: 0.5pt; }
              .credentials .email { overflow: visible; font-size: 6.5pt; line-height: 1.15; text-overflow: clip; white-space: normal; overflow-wrap: anywhere; }
              footer { min-height: 5mm; color: #64748b; font-size: 5.5pt; line-height: 1.2; }
              footer ul { max-height: 10mm; overflow: hidden; margin: 0.5mm 0 0; padding-left: 3mm; color: #334155; font-size: 6pt; }
              @media screen { body { background: #e2e8f0; } .card-page { margin: 12mm auto; padding: 10mm 0; background: white; box-shadow: 0 2mm 8mm #64748b44; } }
            </style>
          </head>
          <body>${pages}<script>window.addEventListener('load', function () { window.setTimeout(function () { window.print(); }, 200); });</script></body>
        </html>`);
      printWindow.document.close();
      showNotice({
        tone: 'success',
        text: `${cards.length} kartu login disiapkan dengan ukuran 80 × 50 mm. Pilih "Simpan sebagai PDF" pada dialog cetak untuk mengunduhnya.`,
      });
    } catch (error) {
      printWindow.close();
      showNotice({
        tone: 'error',
        text: `Kartu gagal disiapkan untuk dicetak: ${
          error instanceof Error ? error.message : 'kesalahan tidak diketahui'
        }`,
      });
    }
  };

  return (
    <div className="flex min-h-full flex-col gap-3 lg:h-full">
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
            <span className="min-w-0">{notice.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <section className="surface-card shrink-0 px-3 py-2.5 sm:px-4">
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1d63f5] to-[#4f46e5] text-white shadow-sm">
              <UserCog className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h1 className="text-base font-display font-extrabold tracking-tight text-[#0d1636] sm:text-lg">Manajemen Akun</h1>
                <span role="status" aria-live="polite" className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${cloudSyncStatus==='online'?'bg-emerald-50 border-emerald-200 text-emerald-700':cloudSyncStatus==='syncing'?'bg-sky-50 border-sky-200 text-sky-700':cloudSyncStatus==='connecting'?'bg-slate-100 border-slate-200 text-slate-600':cloudSyncStatus==='denied'?'bg-rose-50 border-rose-200 text-rose-700':'bg-amber-50 border-amber-200 text-amber-700'}`} title="Status sinkronisasi akun ke Firebase Realtime Database">
                  {cloudSyncStatus === 'syncing' ? <Loader2 className="h-3 w-3 animate-spin" /> : cloudSyncStatus === 'online' ? <Cloud className="h-3 w-3" /> : <CloudOff className="h-3 w-3" />}
                  <span>{cloudSyncStatus==='online'?'Realtime':cloudSyncStatus==='syncing'?'Menyimpan...':cloudSyncStatus==='connecting'?'Menghubungkan...':cloudSyncStatus==='denied'?'Akses ditolak':'Terputus'}</span>
                </span>
              </div>
              <p className="truncate text-[10px] text-slate-500">Kelola akun staf/orang tua &amp; kredensial murid. Perubahan tersinkron ke login dan dashboard.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: 'Total Akun', value: stats.total, className: 'bg-slate-50 text-slate-800 border-slate-200' },
              { label: 'Admin', value: stats.admin, className: 'bg-amber-50 text-amber-900 border-amber-200' },
              { label: 'Pendidik', value: stats.teachers, className: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
              { label: 'Orang Tua', value: stats.parents, className: 'bg-indigo-50 text-indigo-900 border-indigo-200' },
              { label: 'Akun Siswa', value: stats.students, className: 'bg-sky-50 text-sky-900 border-sky-200' },
            ].map((item) => (
              <div key={item.label} className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 ${item.className}`}>
                <span className="text-[9px] font-bold uppercase tracking-wide opacity-75">{item.label}</span>
                <span className="font-display text-xs font-extrabold tabular-nums">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="surface-card flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-3.5">
        <div className="shrink-0 space-y-2.5 border-b border-slate-100 pb-3">
          <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
            <div role="tablist" aria-label="Jenis akun" className="flex min-w-0 flex-wrap items-center gap-1">
              {[
                { id: 'staff' as const, label: 'Admin & Guru/Staf', count: stats.admin + stats.teachers },
                { id: 'parents' as const, label: 'Orang Tua', count: stats.parents },
                { id: 'students' as const, label: 'Murid', count: stats.students },
              ].map((tab) => (
                <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id}
                  onClick={() => { setActiveTab(tab.id); setSearchTerm(''); setRoleFilter('all'); setCredentialScope('all'); setSelectedCredentialIds([]); setCredentialCards([]); setGenError(''); }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition-colors ${activeTab===tab.id?'border-[#1d63f5] bg-[#f0f6ff] text-[#1248c4] ring-1 ring-[#1d63f5]/10':'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                  <span>{tab.label}</span>
                  <span className={`rounded-full px-1 py-0.5 text-[9px] tabular-nums ${activeTab===tab.id?'bg-white text-indigo-800 ring-1 ring-black/5':'bg-slate-100 text-slate-600'}`}>{tab.count}</span>
                </button>
              ))}
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input type="search" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={activeTab === 'students' ? 'Cari nama, NIS, kelas, atau orang tua...' : 'Cari nama, email, peran...'}
                  aria-label={`Cari ${tabLabel}`}
                  className="w-full rounded-lg border border-slate-200 bg-[#f8faff] py-1.5 pl-8 pr-2 text-[11px] focus:border-[#9db8f0] focus:outline-none focus:ring-2 focus:ring-[#1d63f5]/15" />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeTab === 'staff' && (
                  <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as 'all' | ManageableAccountRole)} aria-label="Filter peran akun" className="min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1d63f5] sm:max-w-[190px]">
                    <option value="all">Semua Peran</option>
                    {ACCOUNT_ROLE_OPTIONS.filter((option) => option.role === 'admin' || option.role.startsWith('guru_')).map((option) => (
                      <option key={option.role} value={option.role}>{option.label}</option>
                    ))}
                  </select>
                )}
                {activeTab !== 'students' && (
                  <motion.button type="button" whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} transition={SPRING_TACTILE} onClick={openCreateForm} className="btn-sheen inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] px-3 py-1.5 text-[10px] font-bold text-white shadow-sm cursor-pointer">
                    <UserPlus className="h-3.5 w-3.5" /><span>Tambah Akun</span>
                  </motion.button>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-2.5">
            <div className="flex flex-col gap-2 xl:flex-row xl:items-start xl:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-900"><Sparkles className="h-3.5 w-3.5 text-emerald-700" /><span>Generate Kredensial {activeTab === 'students' ? 'Murid' : activeTab === 'parents' ? 'Orang Tua' : 'Admin & Guru/Staf'}</span></div>
                  <span className="text-[10px] text-slate-500">{activeTab === 'students' ? 'Murid = PIN baru (NIS tetap). Nilai lama tidak berlaku.' : activeTab === 'parents' ? 'Orang tua = Password baru saja.' : 'Admin & Guru/Staf = Password baru saja.'}</span>
                </div>
              </div>
              <form onSubmit={handleGenerateCredentials} className="flex flex-wrap items-center gap-1.5">
                <select value={credentialScope} onChange={(e) => handleCredentialScopeChange(e.target.value as CredentialScope)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1d63f5]" aria-label="Cakupan generate kredensial">
                  <option value="one">Satu akun</option>
                  <option value="selected">Beberapa akun</option>
                  <option value="all">Seluruh akun ({allCredentialTargetIds.length})</option>
                </select>
                {credentialScope === 'selected' && <span className="text-[10px] font-semibold text-slate-500">{credentialSelectedIds.length} dipilih</span>}
                <motion.button type="submit" disabled={credentialSelectedIds.length === 0} whileTap={{ scale: 0.97 }} className="btn-sheen inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#16b864] to-[#0a7b40] px-3 py-1.5 text-[10px] font-bold text-white shadow-sm cursor-pointer disabled:cursor-not-allowed disabled:opacity-50">
                  <IdCard className="h-3.5 w-3.5" /><span>Generate Kredensial</span>
                </motion.button>
                <div className="relative">
                  <details className="group">
                    <summary className="list-none inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-700 hover:bg-slate-50"><Download className="h-3.5 w-3.5" /><span>Unduh</span></summary>
                    <div className="absolute right-0 z-20 mt-1 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                      <button type="button" onClick={(e) => { handleExportXlsx(); (e.currentTarget.closest('details') as HTMLDetailsElement | null)?.removeAttribute('open'); }} disabled={exportRows.length === 0} className="w-full rounded-md px-2.5 py-2 text-left text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer">Excel (.xlsx)</button>
                      <button type="button" onClick={(e) => { handleExportPdf(); (e.currentTarget.closest('details') as HTMLDetailsElement | null)?.removeAttribute('open'); }} disabled={exportRows.length === 0} className="w-full rounded-md px-2.5 py-2 text-left text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer">PDF (.pdf)</button>
                      <button type="button" onClick={(e) => { handleDownloadCards(); (e.currentTarget.closest('details') as HTMLDetailsElement | null)?.removeAttribute('open'); }} disabled={activeTab === 'staff' || credentialSelectedIds.length === 0} title={activeTab === 'staff' ? 'Kartu hanya tersedia untuk murid dan orang tua' : 'Cetak atau simpan kartu login murid dan orang tua'} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
                        <Printer className="h-3.5 w-3.5 shrink-0" />
                        <span>Unduh Kartu (80 × 50 mm)</span>
                      </button>
                    </div>
                  </details>
                </div>
              </form>
            </div>

            {credentialScope !== 'all' && (
              <div className="mt-2">
                {credentialScope === 'one' ? (
                  <select value={selectedCredentialIds[0] ?? ''} onChange={(e) => setSelectedCredentialIds(e.target.value ? [e.target.value] : [])} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1d63f5] sm:max-w-md" aria-label="Pilih satu akun">
                    <option value="">Pilih akun...</option>
                    {credentialTargets.map((target) => (<option key={target.id} value={target.id}>{target.label} — {target.detail}</option>))}
                  </select>
                ) : (
                  <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1.5 scroll-thin">
                    {credentialTargets.length === 0 ? <p className="px-2 py-2 text-[10px] text-slate-500">Tidak ada akun pada filter ini.</p> : (
                      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 xl:grid-cols-3">
                        {credentialTargets.map((target) => { const checked = selectedCredentialIds.includes(target.id); return (
                          <label key={target.id} className={`flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-[10px] ${checked ? 'bg-emerald-50 text-emerald-900' : 'text-slate-700 hover:bg-slate-50'}`}>
                            <input type="checkbox" checked={checked} onChange={() => toggleCredentialTarget(target.id)} className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />
                            <span className="min-w-0"><span className="block truncate font-semibold">{target.label}</span><span className="block truncate text-[9px] text-slate-500">{target.detail}</span></span>
                          </label>
                        ); })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            {genError && <div className="mt-2 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800" role="alert"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span className="min-w-0">{genError}</span></div>}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800">{activeTab === 'students' ? `Daftar Akun Murid (${visibleStudents.length})` : `Daftar ${tabLabel} (${accounts.length})`}</p>
              <p className="text-[10px] text-slate-500">Daftar di bawah scroll internal agar header tetap terlihat.</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 font-semibold text-slate-600"><IdCard className="h-3 w-3" /> {activeTab === 'students' ? 'Login: NIS + PIN' : 'Login: Email + Password'}</span>
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 font-semibold text-slate-600"><Cloud className="h-3 w-3" /> {activeTab === 'students' ? 'PIN murid' : 'Password akun'} tersimpan</span>
            </div>
          </div>
        </div>

        {credentialCards.length > 0 && (
          <div className="mt-3 shrink-0 rounded-xl border border-emerald-200 bg-white p-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-display font-extrabold text-[#0d1636]">{credentialCards.length} {credentialCards[0].kind === 'pin' ? 'PIN murid' : 'kata sandi akun'} berhasil diperbarui</p>
                <p className="text-[10px] text-slate-500">Dibuat {credentialCards[0].generatedAt} • tersimpan di database (nilai lama tidak berlaku).</p>
              </div>
              <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={handleCopyCredentials} className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 cursor-pointer">
                {copied ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied ? 'Tersalin!' : 'Salin Semua'}
              </motion.button>
            </div>
            <div className="mt-2 grid max-h-36 grid-cols-1 gap-2 overflow-y-auto pr-1 scroll-thin sm:grid-cols-2 xl:grid-cols-3">
              {credentialCards.map((card) => (
                <div key={card.id} className="min-w-0 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-2">
                  <p className="truncate text-[11px] font-bold text-slate-900">{card.label}</p>
                  <p className="truncate text-[9px] text-slate-500">{card.detail}</p>
                  <div className="mt-1 flex items-center justify-between gap-2"><span className="text-[9px] font-bold uppercase tracking-wider text-emerald-800">{card.kind === 'pin' ? 'PIN Baru' : 'Password Baru'}</span><span className="font-mono text-sm font-extrabold text-emerald-950">{card.value}</span></div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-3 min-h-0 flex-1 overflow-hidden">
          {activeTab === 'students' ? (
            visibleStudents.length === 0 ? (
              <div className="py-10 text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"><GraduationCap className="h-6 w-6" /></div><h3 className="mt-3 text-sm font-bold text-slate-800">Tidak ada murid yang cocok</h3><p className="mt-1 text-xs text-slate-500">Ubah kata kunci atau kelola data murid melalui menu <strong>Daftar Siswa &amp; Kelas</strong>.</p></div>
            ) : (
              <>
                <div className="flex h-full flex-col gap-2 overflow-y-auto pr-1 scroll-thin md:hidden">
                  {visibleStudents.map((student) => { const parent = findParentAccount(student, state.accounts); const generated = credentialCards.find((c) => c.id === student.id); return (
                    <div key={student.id} className="rounded-xl border border-slate-200 bg-white p-3">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1d63f5] to-[#6d28d9] text-sm font-display font-extrabold text-white">{(student.nickname || student.name).charAt(0)}</div>
                        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-1.5"><p className="truncate text-xs font-bold text-slate-900">{student.name}</p><span className="rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">{student.className}</span></div><p className="mt-0.5 text-[10px] text-slate-500">Panggilan: {student.nickname} • NIS <span className="font-mono">{student.nis}</span></p></div>
                      </div>
                      <div className="mt-2 grid grid-cols-1 gap-1.5 text-[10px]">
                        <div className="rounded-lg bg-slate-50 px-2 py-1.5"><span className="font-semibold text-slate-500">Orang tua: </span><span className="text-slate-700">{parent ? `${parent.name} (${parent.email})` : 'Belum tertaut'}</span></div>
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50/70 px-2 py-1.5 ring-1 ring-emerald-100"><span className="inline-flex items-center gap-1 font-semibold text-slate-600"><KeyRound className="h-3 w-3" /> Login NIS + PIN</span>{generated ? <span className="font-mono font-bold text-emerald-800">PIN baru: {generated.value}</span> : <span className="font-mono text-slate-500">PIN tersimpan</span>}</div>
                      </div>
                    </div>
                  ); })}
                </div>
                <div className="hidden h-full min-h-0 overflow-auto rounded-xl border border-slate-200 scroll-thin md:block">
                  <table className="w-full min-w-[760px] text-left">
                    <thead className="sticky top-0 z-10 bg-white"><tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500"><th className="bg-white px-3 py-2.5 font-bold">Murid / NIS</th><th className="bg-white px-3 py-2.5 font-bold">Kelas</th><th className="bg-white px-3 py-2.5 font-bold">Orang Tua Tertaut</th><th className="bg-white px-3 py-2.5 font-bold">Status Kredensial</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleStudents.map((student) => { const parent = findParentAccount(student, state.accounts); const generated = credentialCards.find((c) => c.id === student.id); return (
                        <tr key={student.id} className="transition-colors hover:bg-[#f8faff]">
                          <td className="px-3 py-2.5"><div className="text-xs font-bold text-slate-900">{student.name}</div><div className="mt-0.5 text-[11px] font-mono text-slate-500">NIS {student.nis}</div></td>
                          <td className="px-3 py-2.5"><span className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-bold text-sky-800"><GraduationCap className="h-3.5 w-3.5" />{student.className}</span></td>
                          <td className="px-3 py-2.5">{parent ? <div className="min-w-0"><div className="truncate text-xs font-semibold text-slate-800">{parent.name}</div><div className="truncate text-[10px] text-slate-500">{parent.email}</div></div> : <span className="text-[11px] text-slate-400">Belum tertaut</span>}</td>
                          <td className="px-3 py-2.5"><span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600"><KeyRound className="h-3.5 w-3.5 shrink-0" />{generated ? <>PIN baru: <span className="font-mono font-bold text-emerald-800">{generated.value}</span></> : <>PIN aktif tersimpan</>}</span></td>
                        </tr>
                      ); })}
                    </tbody>
                  </table>
                </div>
              </>
            )
          ) : accounts.length === 0 ? (
            <div className="py-10 text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"><UserCog className="h-6 w-6" /></div><h3 className="mt-3 text-sm font-bold text-slate-800">Tidak ada akun yang cocok</h3><p className="mt-1 text-xs text-slate-500">Ubah kata kunci/filter atau tambahkan akun baru.</p></div>
          ) : (
            <>
              <div className="flex h-full flex-col gap-2 overflow-y-auto pr-1 scroll-thin md:hidden">
                {accounts.map((account) => { const meta = accountRoleMeta(account.role); const Icon = ROLE_ICON[meta.role]; const isActive = account.id === activeUserId; const linkedStudents = activeStudents.filter((student) => (account.linkedStudentIds ?? []).includes(student.id) || (account.linkedStudentNis ?? []).includes(student.nis)); const generated = credentialCards.find((c) => c.id === account.id); return (
                  <div key={account.id} className="rounded-xl border border-slate-200 bg-white p-3">
                    <div className="flex items-start gap-3">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${meta.iconBgClass} text-white shadow-xs`}><Icon className="h-4 w-4" /></div>
                      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-1.5"><p className="truncate text-xs font-bold text-slate-900">{account.name}</p>{isActive && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">AKTIF</span>}</div><p className="truncate text-[10px] text-slate-500">{account.email}</p><div className="mt-1 flex flex-wrap items-center gap-1.5"><span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}>{account.roleLabel}</span><span className="text-[10px] text-slate-500">{account.scopeSummary}</span></div></div>
                      <div className="flex shrink-0 items-center gap-1"><motion.button type="button" whileTap={{ scale: 0.94 }} onClick={() => openEditForm(account)} aria-label={`Edit akun ${account.name}`} className="rounded-lg p-2 text-slate-500 hover:bg-sky-50 hover:text-[#1d63f5] cursor-pointer"><Pencil className="h-4 w-4" /></motion.button><motion.button type="button" whileTap={{ scale: 0.94 }} disabled={isActive} onClick={() => setDeleteTarget(account)} aria-label={`Hapus akun ${account.name}`} className={`rounded-lg p-2 ${isActive ? 'cursor-not-allowed text-slate-300' : 'cursor-pointer text-slate-500 hover:bg-rose-50 hover:text-rose-600'}`}><Trash2 className="h-4 w-4" /></motion.button></div>
                    </div>
                    <div className="mt-2 grid grid-cols-1 gap-1.5 text-[10px]">
                      <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1.5"><span className="inline-flex min-w-0 items-center gap-1 text-slate-500"><Mail className="h-3 w-3 shrink-0" /><span className="truncate font-mono">{account.email}</span></span>{generated ? <span className="shrink-0 font-mono font-bold text-emerald-800">Pass: {generated.value}</span> : <span className="shrink-0 font-mono text-slate-400">••••••••</span>}</div>
                      {linkedStudents.length > 0 && <div className="flex flex-wrap gap-1">{linkedStudents.map((student) => (<span key={student.id} className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600">{student.nickname} • {student.className}</span>))}</div>}
                    </div>
                  </div>
                ); })}
              </div>
              <div className="hidden h-full min-h-0 overflow-auto rounded-xl border border-slate-200 scroll-thin md:block">
                <table className="w-full min-w-[860px] text-left">
                  <thead className="sticky top-0 z-10 bg-white"><tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500"><th className="bg-white px-3 py-2.5 font-bold">Akun</th><th className="w-[170px] bg-white px-3 py-2.5 font-bold">Peran</th><th className="bg-white px-3 py-2.5 font-bold">Cakupan</th><th className="w-[240px] bg-white px-3 py-2.5 font-bold">Kredensial</th><th className="w-[96px] bg-white px-3 py-2.5 text-right font-bold">Aksi</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {accounts.map((account) => { const meta = accountRoleMeta(account.role); const Icon = ROLE_ICON[meta.role]; const isActive = account.id === activeUserId; const linkedStudents = activeStudents.filter((student) => (account.linkedStudentIds ?? []).includes(student.id) || (account.linkedStudentNis ?? []).includes(student.nis)); const generated = credentialCards.find((c) => c.id === account.id); return (
                      <tr key={account.id} className="transition-colors hover:bg-[#f8faff]">
                        <td className="px-3 py-2.5"><div className="flex items-center gap-3"><div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${meta.iconBgClass} text-white shadow-xs`}><Icon className="h-4 w-4" /></div><div className="min-w-0"><div className="flex items-center gap-1.5"><span className="truncate text-xs font-bold text-slate-900">{account.name}</span>{isActive && <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">AKTIF</span>}</div><div className="truncate text-[11px] text-slate-500">{account.email}</div></div></div></td>
                        <td className="px-3 py-2.5"><span className={`inline-flex rounded-lg border px-2.5 py-1 text-[11px] font-bold ${meta.badgeClass}`}>{account.roleLabel}</span></td>
                        <td className="px-3 py-2.5"><div className="text-[11px] font-medium text-slate-700">{account.scopeSummary}</div>{linkedStudents.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{linkedStudents.map((student) => (<span key={student.id} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{student.nickname} • {student.className} • NIS {student.nis}</span>))}</div>}</td>
                        <td className="px-3 py-2.5"><div className="inline-flex max-w-full items-center gap-1.5 text-[11px] text-slate-500"><Mail className="h-3.5 w-3.5 shrink-0" /><span className="truncate font-mono">{account.email}</span></div>{generated ? <div className="mt-1 inline-flex max-w-full items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800"><KeyRound className="h-3 w-3 shrink-0" /><span className="truncate">Password baru: <span className="font-mono">{generated.value}</span></span></div> : <div className="mt-1 inline-flex items-center gap-1.5 text-[10px] text-slate-400"><KeyRound className="h-3 w-3" /><span className="font-mono">••••••••</span></div>}</td>
                        <td className="px-3 py-2.5"><div className="flex items-center justify-end gap-1"><motion.button type="button" whileTap={{ scale: 0.94 }} onClick={() => openEditForm(account)} aria-label={`Edit akun ${account.name}`} className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-sky-50 hover:text-[#1d63f5] cursor-pointer"><Pencil className="h-4 w-4" /></motion.button><motion.button type="button" whileTap={{ scale: 0.94 }} disabled={isActive} onClick={() => setDeleteTarget(account)} aria-label={`Hapus akun ${account.name}`} title={isActive ? 'Akun yang sedang digunakan tidak dapat dihapus' : 'Hapus akun'} className={`rounded-lg p-2 transition-colors ${isActive ? 'cursor-not-allowed text-slate-300' : 'cursor-pointer text-slate-500 hover:bg-rose-50 hover:text-rose-600'}`}><Trash2 className="h-4 w-4" /></motion.button></div></td>
                      </tr>
                    ); })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="mt-3 flex shrink-0 items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] text-sky-900">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>{activeTab === 'students' ? <>Data murid dan pengubahan NIS/PIN selain generator kredensial tetap dikelola melalui menu <strong>Daftar Siswa &amp; Kelas</strong> agar data penilaian, relasi orang tua, dan rapor tetap terjaga.</> : 'Perubahan akun tersinkron realtime ke Firebase. Gunakan tombol Unduh untuk ekspor Excel/PDF sesuai tab aktif.'}</p>
        </div>

        <div id="account-recap-print" className="account-recap-print-only" aria-hidden="true">
          <h1>Rekap {tabLabel}</h1>
          <p>Dicetak {new Date().toLocaleString('id-ID')}</p>
          <table>
            <thead><tr>{exportRows.length > 0 && Object.keys(exportRows[0]).map((header) => (<th key={header}>{header}</th>))}</tr></thead>
            <tbody>{exportRows.map((row, index) => (<tr key={`recap-${index}`}>{Object.values(row).map((value, cellIndex) => (<td key={`${index}-${cellIndex}`}>{value}</td>))}</tr>))}</tbody>
          </table>
          <p className="account-recap-print-note">Rekap memuat data sesuai tab aktif.</p>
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
