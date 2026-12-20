import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, BriefcaseBusiness, CheckCircle2, KeyRound, Plus, Search, Shield, UserRound, Users, Warehouse, X } from 'lucide-react';
import { Select } from '@/components/Select';
import { StatCard } from '@/components/StatCard';
import { apiClient } from '@/services/api';
import { useCurrentUser } from '@/hooks';
import styles from './EmployeesPage.module.css';

type StaffRoleName = 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER' | 'WAREHOUSE' | 'ACCOUNTANT' | 'CUSTOMER';

interface RoleRecord {
  id: string;
  name: StaffRoleName;
  displayNameRu: string;
  displayNameKy: string;
  description: string | null;
  userCount: number;
}

interface EmployeeRecord {
  id: string;
  email: string;
  phone: string | null;
  status: string;
  lastLoginAt: string | null;
  createdAt: string;
  profile: { firstName: string | null; lastName: string | null; middleName: string | null } | null;
  userRoles: Array<{ role: { id: string; name: StaffRoleName; displayNameRu: string; displayNameKy: string } }>;
}

interface EmployeesResponse {
  data: EmployeeRecord[];
  summary: { total: number; active: number; administrators: number };
  meta: { total: number; page: number; limit: number; totalPages: number };
}

interface RolesResponse {
  data: RoleRecord[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

interface EmployeeDraft {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  roleId: string;
}

interface CurrentUserRoleData {
  userRoles?: Array<{ role: { name: string } }>;
}

const emptyDraft: EmployeeDraft = { email: '', password: '', firstName: '', lastName: '', phone: '', roleId: '' };
const staffRoleNames: StaffRoleName[] = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE', 'ACCOUNTANT'];
const dateFormat = new Intl.DateTimeFormat('ru-KG', { dateStyle: 'medium', timeZone: 'Asia/Bishkek' });

const roleDetails: Record<StaffRoleName, { title: string; icon: 'shield' | 'briefcase' | 'warehouse' | 'user'; description: string; abilities: string[] }> = {
  SUPER_ADMIN: {
    title: 'Суперадминистратор', icon: 'shield',
    description: 'Полный доступ к управлению магазином, сотрудниками, ролями и системными действиями.',
    abilities: ['Все разделы админки', 'Назначение любых ролей', 'Удаление товаров и категорий', 'Управление складом и заказами'],
  },
  ADMIN: {
    title: 'Администратор', icon: 'shield',
    description: 'Ежедневное управление каталогом, ценами, акциями, заказами и покупателями.',
    abilities: ['Товары и категории', 'Заказы и покупатели', 'Цены, наборы, акции и отзывы', 'Создание сотрудников без роли суперадминистратора'],
  },
  MANAGER: {
    title: 'Менеджер', icon: 'briefcase',
    description: 'Работа с заказами и покупателями без управления каталогом.',
    abilities: ['Просмотр и обработка заказов', 'Работа с покупателями', 'Просмотр остатков и цен', 'Просмотр рекомендаций'],
  },
  WAREHOUSE: {
    title: 'Складской работник', icon: 'warehouse',
    description: 'Просмотр остатков и проведение складских операций.',
    abilities: ['Остатки товаров', 'Просмотр складских данных', 'Корректировка остатков'],
  },
  ACCOUNTANT: {
    title: 'Бухгалтер', icon: 'briefcase',
    description: 'Просмотр финансовых отчётов и чеков.',
    abilities: ['Финансовый обзор', 'Журнал операций', 'Выгрузка отчётов', 'Просмотр чеков'],
  },
  CUSTOMER: {
    title: 'Покупатель', icon: 'user',
    description: 'Обычный клиент магазина. Эта роль не открывает панель администратора.',
    abilities: ['Каталог и покупки', 'Профиль и заказы', 'Избранное и отзывы'],
  },
};

const roleNames: Record<StaffRoleName, string> = {
  SUPER_ADMIN: 'Суперадминистратор',
  ADMIN: 'Администратор',
  MANAGER: 'Менеджер',
  WAREHOUSE: 'Складской работник',
  ACCOUNTANT: 'Бухгалтер',
  CUSTOMER: 'Покупатель',
};

function accountName(employee: EmployeeRecord) {
  const name = [employee.profile?.firstName, employee.profile?.lastName].filter(Boolean).join(' ');
  return name || employee.email;
}

function isStaffRole(role: string): role is StaffRoleName {
  return staffRoleNames.includes(role as StaffRoleName);
}

export function EmployeesPage() {
  const queryClient = useQueryClient();
  const currentUserQuery = useCurrentUser();
  const [search, setSearch] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [draft, setDraft] = useState<EmployeeDraft>(emptyDraft);
  const [message, setMessage] = useState('');

  const currentUser = currentUserQuery.data as unknown as CurrentUserRoleData | undefined;
  const currentRoleNames = currentUser?.userRoles?.map((entry) => entry.role.name) ?? [];
  const canManageEmployees = currentRoleNames.some((role) => role === 'SUPER_ADMIN' || role === 'ADMIN');
  const isSuperAdmin = currentRoleNames.includes('SUPER_ADMIN');

  const employees = useQuery({
    queryKey: ['admin', 'employees', search],
    queryFn: () => apiClient.get<EmployeesResponse>('/users/admin/employees', {
      params: { page: 1, limit: 100, ...(search.trim() ? { search: search.trim() } : {}) },
    }),
    enabled: canManageEmployees,
    refetchInterval: 20_000,
  });

  const roles = useQuery({
    queryKey: ['admin', 'employee-roles'],
    queryFn: () => apiClient.get<RolesResponse>('/roles', { params: { page: 1, limit: 100 } }),
    enabled: canManageEmployees,
  });

  const availableRoles = useMemo(() => (roles.data?.data ?? [])
    .filter((role) => isStaffRole(role.name) && (isSuperAdmin || role.name !== 'SUPER_ADMIN'))
    .sort((left, right) => staffRoleNames.indexOf(left.name) - staffRoleNames.indexOf(right.name)), [roles.data?.data, isSuperAdmin]);

  const createEmployee = useMutation({
    mutationFn: () => apiClient.post('/users/admin/employees', {
      email: draft.email.trim(),
      password: draft.password,
      firstName: draft.firstName.trim() || undefined,
      lastName: draft.lastName.trim() || undefined,
      phone: draft.phone.trim() || undefined,
      locale: 'ru',
      roleIds: draft.roleId ? [draft.roleId] : [],
    }),
    onSuccess: async () => {
      setShowCreateForm(false);
      setDraft(emptyDraft);
      setMessage('Аккаунт сотрудника создан. Пароль захеширован и не отображается в списке.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'employees'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'employee-roles'] });
    },
    onError: (error) => setMessage(error.message || 'Не удалось создать аккаунт. Проверьте введённые данные.'),
  });

  const updateDraft = <K extends keyof EmployeeDraft>(key: K, value: EmployeeDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    if (!draft.roleId) {
      setMessage('Выберите роль сотрудника.');
      return;
    }
    createEmployee.mutate();
  };

  const records = employees.data?.data ?? [];

  if (currentUserQuery.isLoading) return <div className={styles.page}><p className={styles.loading}>Загружаю данные доступа…</p></div>;
  if (!canManageEmployees) {
    return <div className={styles.page}><h1 className={styles.title}>Сотрудники</h1><div className={styles.notice}>Управлять аккаунтами сотрудников могут только администратор и суперадминистратор.</div></div>;
  }

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <div>
          <h1 className={styles.title}>Сотрудники</h1>
          <p className={styles.subtitle}>Создавайте отдельные аккаунты и назначайте сотрудникам роли с подходящим доступом.</p>
        </div>
        <button className={styles.primaryButton} type="button" onClick={() => { setShowCreateForm((open) => !open); setMessage(''); }}>
          {showCreateForm ? <X size={18} /> : <Plus size={18} />}
          {showCreateForm ? 'Закрыть форму' : 'Добавить сотрудника'}
        </button>
      </div>

      <div className={styles.statsGrid}>
        <StatCard title="Всего сотрудников" value={employees.data?.summary.total ?? (employees.isError ? '—' : '…')} icon="badge" color="blue" />
        <StatCard title="Активных аккаунтов" value={employees.data?.summary.active ?? (employees.isError ? '—' : '…')} icon="check_circle" color="green" />
        <StatCard title="Администраторов" value={employees.data?.summary.administrators ?? (employees.isError ? '—' : '…')} icon="admin_panel_settings" color="orange" />
      </div>

      {message && <div className={message.startsWith('Аккаунт сотрудника создан') ? styles.success : styles.error} role="status">{message}</div>}
      {employees.isError && <div className={styles.error} role="alert">Не удалось загрузить сотрудников: {employees.error.message}</div>}

      {showCreateForm && (
        <form className={styles.form} onSubmit={submit}>
          <div className={styles.formHeading}>
            <div><h2>Новый аккаунт сотрудника</h2><p>Логином будет email. Пароль сохранится только в виде хеша.</p></div>
            <span className={styles.secureNote}><KeyRound size={16} /> При входе потребуется код подтверждения</span>
          </div>
          <div className={styles.formGrid}>
            <label className={styles.field}><span>Логин — email *</span><input required type="email" autoComplete="username" maxLength={254} value={draft.email} onChange={(event) => updateDraft('email', event.target.value)} placeholder="name@example.com" /></label>
            <label className={styles.field}><span>Пароль *</span><input required type="password" autoComplete="new-password" minLength={8} value={draft.password} onChange={(event) => updateDraft('password', event.target.value)} placeholder="Не менее 8 символов" /></label>
            <label className={styles.field}><span>Имя</span><input maxLength={50} value={draft.firstName} onChange={(event) => updateDraft('firstName', event.target.value)} /></label>
            <label className={styles.field}><span>Фамилия</span><input maxLength={50} value={draft.lastName} onChange={(event) => updateDraft('lastName', event.target.value)} /></label>
            <label className={styles.field}><span>Телефон</span><input type="tel" value={draft.phone} onChange={(event) => updateDraft('phone', event.target.value)} placeholder="+996 …" /></label>
            <div className={styles.field}><span>Роль *</span><Select required ariaLabel="Роль сотрудника" value={draft.roleId} onChange={(value) => updateDraft('roleId', value)} options={[{ value: '', label: 'Выберите роль' }, ...availableRoles.map((role) => ({ value: role.id, label: role.displayNameRu || roleNames[role.name] }))]} /></div>
          </div>
          {roles.isError && <p className={styles.errorInline}>Не удалось загрузить роли: {roles.error.message}</p>}
          {!roles.isLoading && !roles.isError && !availableRoles.length && <p className={styles.errorInline}>В базе пока нет ролей сотрудников. Сначала проверьте начальную настройку ролей.</p>}
          <div className={styles.formActions}>
            <span>После создания аккаунт сможет войти с этим email и паролем. Права доступа проверяются по назначенной роли.</span>
            <div><button className={styles.secondaryButton} type="button" onClick={() => { setShowCreateForm(false); setDraft(emptyDraft); }}>Отмена</button><button className={styles.primaryButton} type="submit" disabled={createEmployee.isPending || roles.isLoading || !availableRoles.length}>{createEmployee.isPending ? 'Создаю…' : <><Plus size={17} /> Создать аккаунт</>}</button></div>
          </div>
        </form>
      )}

      <section className={styles.rolesSection}>
        <div className={styles.sectionHeading}>
          <div><h2>Роли и доступ</h2><p>Возможности сверены с ограничениями API. Для сотрудников требуется отдельный аккаунт и подтверждение входа.</p></div>
        </div>
        <div className={styles.rolesGrid}>
          {staffRoleNames.map((roleName) => {
            const details = roleDetails[roleName];
            const role = roles.data?.data.find((item) => item.name === roleName);
            const RoleIcon = details.icon === 'shield' ? Shield : details.icon === 'briefcase' ? BriefcaseBusiness : details.icon === 'warehouse' ? Warehouse : UserRound;
            return (
              <article className={styles.roleCard} key={roleName}>
                <div className={styles.roleHeading}><span className={styles.roleIcon}><RoleIcon size={20} /></span><div><h3>{role?.displayNameRu || details.title}</h3><span className={styles.roleCode}>{roleName}</span></div></div>
                <p className={styles.roleDescription}>{details.description}</p>
                <ul className={styles.abilities}>{details.abilities.map((ability) => <li key={ability}><CheckCircle2 size={15} />{ability}</li>)}</ul>
                {role && <span className={styles.roleCount}>{role.userCount} аккаунтов с этой ролью</span>}
              </article>
            );
          })}
          <article className={`${styles.roleCard} ${styles.customerCard}`}>
            <div className={styles.roleHeading}><span className={styles.roleIcon}><UserRound size={20} /></span><div><h3>Покупатель</h3><span className={styles.roleCode}>CUSTOMER</span></div></div>
            <p className={styles.roleDescription}>{roleDetails.CUSTOMER.description}</p>
            <ul className={styles.abilities}>{roleDetails.CUSTOMER.abilities.map((ability) => <li key={ability}><CheckCircle2 size={15} />{ability}</li>)}</ul>
            <span className={styles.roleCount}>Не назначается в форме сотрудников</span>
          </article>
        </div>
      </section>

      <section className={styles.listSection}>
        <div className={styles.listHeading}>
          <div><h2>Аккаунты сотрудников</h2><p>Покупатели с ролью CUSTOMER сюда не попадают.</p></div>
          <label className={styles.searchBox}><Search size={17} /><span className={styles.visuallyHidden}>Поиск сотрудников</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Имя, email или телефон" /></label>
        </div>
        {employees.isLoading ? <div className={styles.state}>Загружаю аккаунты…</div> : employees.isError ? null : !records.length ? (
          <div className={styles.emptyState}><Users size={34} /><strong>{search ? 'Сотрудники не найдены' : 'Других сотрудников пока нет'}</strong><span>{search ? 'Измените запрос поиска.' : 'Когда администратор создаст аккаунт, сотрудник появится здесь. Примеры сотрудников не добавлялись.'}</span></div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Сотрудник</th><th>Роль</th><th>Телефон</th><th>Статус</th><th>Последний вход</th><th>Создан</th></tr></thead>
              <tbody>{records.map((employee) => (
                <tr key={employee.id}>
                  <td><div className={styles.employeeCell}><span className={styles.avatar}><UserRound size={18} /></span><div><strong>{accountName(employee)}</strong><small>{employee.email}</small></div></div></td>
                  <td><div className={styles.roleBadges}>{employee.userRoles.map(({ role }) => <span key={role.id} className={styles.roleBadge}>{role.displayNameRu || roleNames[role.name] || role.name}</span>)}</div></td>
                  <td>{employee.phone || '—'}</td>
                  <td><span className={`${styles.status} ${employee.status === 'ACTIVE' ? styles.statusActive : styles.statusOther}`}><BadgeCheck size={14} />{employee.status === 'ACTIVE' ? 'Активен' : employee.status}</span></td>
                  <td>{employee.lastLoginAt ? dateFormat.format(new Date(employee.lastLoginAt)) : 'Ещё не входил'}</td>
                  <td>{dateFormat.format(new Date(employee.createdAt))}</td>
                </tr>
              ))}</tbody>
            </table>
            {employees.data?.meta.totalPages && employees.data.meta.totalPages > 1 && <p className={styles.paginationHint}>Показана первая страница. Всего аккаунтов: {employees.data.meta.total}.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
