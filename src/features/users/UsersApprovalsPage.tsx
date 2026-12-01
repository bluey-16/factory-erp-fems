import React, { useState, useEffect } from 'react';
import {
  Users,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Building2,
  Lock,
  Plus,
  KeyRound,
  Mail,
  Edit,
  UserCheck,
  UserX,
  X,
  Check,
  Shield,
  Save,
  Boxes,
  Database,
  FlaskConical,
  Factory,
  ShoppingCart,
  DollarSign,
  UserCog,
  Sliders,
  Award,
  ArrowRight,
  UserPlus,
  CheckSquare,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext';
import { UserAccount, RoleDefinition, RolePermission, ModuleManagerAssignment, ModuleAccessLevel } from '../../types/erp';
import { StatusBadge } from '../../components/shared/StatusBadge';

export const SYSTEM_MODULES = [
  { key: 'master_data', name: 'Master Data & Item Specs', icon: Database, defaultDept: 'Operations' },
  { key: 'inventory', name: 'Inventory & Warehousing', icon: Boxes, defaultDept: 'Warehouse & Logistics' },
  { key: 'formulas', name: 'Formulas & Recipe Scaling', icon: FlaskConical, defaultDept: 'Quality & Formulations' },
  { key: 'production', name: 'Shop Floor & Production Scheduling', icon: Factory, defaultDept: 'Production Planning' },
  { key: 'quality', name: 'Quality Assurance & QMS', icon: ShieldCheck, defaultDept: 'Quality Assurance' },
  { key: 'procurement', name: 'Procurement & Purchasing', icon: ShoppingCart, defaultDept: 'Procurement' },
  { key: 'costing', name: 'Costing & Manufacturing Finance', icon: DollarSign, defaultDept: 'Finance & Costing' },
  { key: 'users', name: 'User Administration & Security', icon: UserCog, defaultDept: 'Executive Administration' },
];

export const UsersApprovalsPage: React.FC = () => {
  const {
    allUsers,
    currentUser,
    setCurrentUser,
    roles,
    moduleManagers,
    createUser,
    updateUser,
    updateUserPassword,
    updateUserEmail,
    toggleUserStatus,
    updateRolePermissions,
    createRole,
    updateUserModuleAccess,
    updateModuleManager,
    purchaseOrders,
    approvePurchaseOrder,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'users' | 'module_access' | 'roles' | 'inbox'>('users');
  const [searchUserQuery, setSearchUserQuery] = useState('');
  const [moduleSearchDept, setModuleSearchDept] = useState('ALL');

  // Modals
  const [createUserModalOpen, setCreateUserModalOpen] = useState(false);
  const [editUserModalOpen, setEditUserModalOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [createRoleModalOpen, setCreateRoleModalOpen] = useState(false);
  const [moduleAccessModalOpen, setModuleAccessModalOpen] = useState(false);
  const [assignManagerModalOpen, setAssignManagerModalOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (createUserModalOpen) setCreateUserModalOpen(false);
        if (editUserModalOpen) setEditUserModalOpen(false);
        if (passwordModalOpen) setPasswordModalOpen(false);
        if (emailModalOpen) setEmailModalOpen(false);
        if (createRoleModalOpen) setCreateRoleModalOpen(false);
        if (moduleAccessModalOpen) setModuleAccessModalOpen(false);
        if (assignManagerModalOpen) setAssignManagerModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    createUserModalOpen,
    editUserModalOpen,
    passwordModalOpen,
    emailModalOpen,
    createRoleModalOpen,
    moduleAccessModalOpen,
    assignManagerModalOpen,
  ]);

  // Selected User for Actions
  const [selectedUser, setSelectedUser] = useState<UserAccount | null>(null);

  // Form states for Module Access & Assigned Manager
  const [draftModuleAccess, setDraftModuleAccess] = useState<Record<string, ModuleAccessLevel>>({});
  const [draftModuleAssignedManagers, setDraftModuleAssignedManagers] = useState<Record<string, string>>({});
  const [draftGeneralManagerId, setDraftGeneralManagerId] = useState<string>('');
  const [draftGeneralManagerName, setDraftGeneralManagerName] = useState<string>('');

  // Form states for Head Module Manager Assignment
  const [selectedModuleForManager, setSelectedModuleForManager] = useState<ModuleManagerAssignment | null>(null);
  const [newManagerUserId, setNewManagerUserId] = useState<string>('');
  const [newApprovalLimit, setNewApprovalLimit] = useState<number>(100000);

  // Form states for Create User
  const [newUserName, setNewUserName] = useState('');
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState('storekeeper');
  const [newUserDepartment, setNewUserDepartment] = useState('Operations');
  const [newUserFactory, setNewUserFactory] = useState('FAC-01');
  const [newUserPassword, setNewUserPassword] = useState('Aster@2026');

  // Form states for Edit User
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editFactory, setEditFactory] = useState('');
  const [editStatus, setEditStatus] = useState<'active' | 'suspended'>('active');

  // Form states for Password
  const [newPasswordVal, setNewPasswordVal] = useState('');
  const [confirmPasswordVal, setConfirmPasswordVal] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // Form states for Email
  const [newEmailVal, setNewEmailVal] = useState('');
  const [emailNotifApprovals, setEmailNotifApprovals] = useState(true);
  const [emailNotifLowStock, setEmailNotifLowStock] = useState(true);
  const [emailNotifQuality, setEmailNotifQuality] = useState(true);

  // Selected Role for Permissions Editor
  const [selectedRoleId, setSelectedRoleId] = useState<string>(roles[0]?.id || '');
  const activeRole = roles.find((r) => r.id === selectedRoleId) || roles[0];
  const [rolePermsDraft, setRolePermsDraft] = useState<RolePermission[]>([]);

  // Update permissions draft when selected role changes
  React.useEffect(() => {
    if (activeRole) {
      setRolePermsDraft(JSON.parse(JSON.stringify(activeRole.permissions)));
    }
  }, [selectedRoleId, roles]);

  // Form states for Create Role
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleKey, setNewRoleKey] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  const pendingPos = purchaseOrders.filter((p) => p.status === 'pending_approval');

  // Filter Users
  const filteredUsers = allUsers.filter(
    (u) =>
      u.name.toLowerCase().includes(searchUserQuery.toLowerCase()) ||
      u.username.toLowerCase().includes(searchUserQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchUserQuery.toLowerCase()) ||
      u.role.toLowerCase().includes(searchUserQuery.toLowerCase())
  );

  // Open Edit User
  const handleOpenEditUser = (u: UserAccount) => {
    setSelectedUser(u);
    setEditName(u.name);
    setEditRole(u.role);
    setEditDepartment(u.department);
    setEditFactory(u.factoryId);
    setEditStatus(u.status);
    setEditUserModalOpen(true);
  };

  // Open Password Modal
  const handleOpenPasswordModal = (u: UserAccount) => {
    setSelectedUser(u);
    setNewPasswordVal('');
    setConfirmPasswordVal('');
    setPasswordError(null);
    setPasswordSuccess(false);
    setPasswordModalOpen(true);
  };

  // Open Email Modal
  const handleOpenEmailModal = (u: UserAccount) => {
    setSelectedUser(u);
    setNewEmailVal(u.email);
    setEmailNotifApprovals(u.emailPreferences?.approvals ?? true);
    setEmailNotifLowStock(u.emailPreferences?.lowStock ?? true);
    setEmailNotifQuality(u.emailPreferences?.qualityAlerts ?? true);
    setEmailModalOpen(true);
  };

  // Submit Create User
  const handleCreateUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createUser(
      {
        name: newUserName,
        username: newUserUsername,
        email: newUserEmail,
        role: newUserRole,
        department: newUserDepartment,
        factoryId: newUserFactory,
      },
      newUserPassword
    );
    setCreateUserModalOpen(false);
    setNewUserName('');
    setNewUserUsername('');
    setNewUserEmail('');
  };

  // Submit Edit User
  const handleEditUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    updateUser(selectedUser.id, {
      name: editName,
      role: editRole,
      department: editDepartment,
      factoryId: editFactory,
      status: editStatus,
    });
    setEditUserModalOpen(false);
  };

  // Submit Password Change
  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPasswordVal.length < 8) {
      setPasswordError('Password must contain at least 8 characters.');
      return;
    }
    if (newPasswordVal !== confirmPasswordVal) {
      setPasswordError('Passwords do not match.');
      return;
    }
    if (!selectedUser) return;

    const ok = updateUserPassword(selectedUser.id, newPasswordVal);
    if (ok) {
      setPasswordSuccess(true);
      setTimeout(() => {
        setPasswordModalOpen(false);
      }, 1500);
    }
  };

  // Submit Email Change
  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    updateUserEmail(selectedUser.id, newEmailVal);
    updateUser(selectedUser.id, {
      emailPreferences: {
        approvals: emailNotifApprovals,
        lowStock: emailNotifLowStock,
        qualityAlerts: emailNotifQuality,
        productionDelays: true,
      },
    });
    setEmailModalOpen(false);
  };

  // Toggle permission checkbox in draft
  const handleTogglePerm = (
    moduleName: string,
    field: 'canRead' | 'canCreate' | 'canApprove' | 'canPost' | 'canAdmin'
  ) => {
    setRolePermsDraft((prev) =>
      prev.map((p) => {
        if (p.module === moduleName) {
          return { ...p, [field]: !p[field] };
        }
        return p;
      })
    );
  };

  // Save role permissions
  const handleSaveRolePermissions = () => {
    if (!activeRole) return;
    updateRolePermissions(activeRole.id, rolePermsDraft);
  };

  // Create new role submit
  const handleCreateRoleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createRole({
      name: newRoleName,
      roleKey: newRoleKey.toLowerCase().replace(/\s+/g, '_'),
      description: newRoleDesc,
      isSystemRole: false,
      permissions: [
        { module: 'Master Data', canRead: true, canCreate: false, canApprove: false, canPost: false, canAdmin: false },
        { module: 'Inventory', canRead: true, canCreate: false, canApprove: false, canPost: false, canAdmin: false },
        { module: 'Formulas & BOM', canRead: true, canCreate: false, canApprove: false, canPost: false, canAdmin: false },
        { module: 'Production', canRead: true, canCreate: false, canApprove: false, canPost: false, canAdmin: false },
        { module: 'Quality QMS', canRead: true, canCreate: false, canApprove: false, canPost: false, canAdmin: false },
        { module: 'Procurement', canRead: true, canCreate: false, canApprove: false, canPost: false, canAdmin: false },
        { module: 'Costing & Finance', canRead: false, canCreate: false, canApprove: false, canPost: false, canAdmin: false },
        { module: 'Users & Roles', canRead: false, canCreate: false, canApprove: false, canPost: false, canAdmin: false },
      ],
    });
    setCreateRoleModalOpen(false);
    setNewRoleName('');
    setNewRoleKey('');
    setNewRoleDesc('');
  };

  // Open Module Access Modal for User
  const handleOpenModuleAccessModal = (u: UserAccount) => {
    setSelectedUser(u);
    setDraftGeneralManagerId(u.assignedManagerId || 'USR-01');
    setDraftGeneralManagerName(u.assignedManagerName || 'Claire Stanfield');

    const defaultAccess: Record<string, ModuleAccessLevel> = {};
    const defaultManagers: Record<string, string> = {};
    SYSTEM_MODULES.forEach((m) => {
      defaultAccess[m.key] = u.moduleAccess?.[m.key] || (u.role === 'admin' ? 'manager' : 'viewer');
      defaultManagers[m.key] =
        u.moduleAssignedManagers?.[m.key] ||
        (moduleManagers.find((mm) => mm.moduleKey === m.key)?.managerName || 'Claire Stanfield');
    });
    setDraftModuleAccess(defaultAccess);
    setDraftModuleAssignedManagers(defaultManagers);
    setModuleAccessModalOpen(true);
  };

  // Save Module Access Modal
  const handleSaveModuleAccess = () => {
    if (!selectedUser) return;
    const managerObj = allUsers.find((u) => u.id === draftGeneralManagerId);
    const mgrName = managerObj ? managerObj.name : draftGeneralManagerName || 'Claire Stanfield';
    updateUserModuleAccess(
      selectedUser.id,
      draftModuleAccess,
      draftModuleAssignedManagers,
      draftGeneralManagerId,
      mgrName
    );
    setModuleAccessModalOpen(false);
  };

  // Open Head Module Manager Modal
  const handleOpenAssignManagerModal = (mod: ModuleManagerAssignment) => {
    setSelectedModuleForManager(mod);
    setNewManagerUserId(mod.managerUserId);
    setNewApprovalLimit(mod.approvalLimitAmount || 100000);
    setAssignManagerModalOpen(true);
  };

  // Submit Head Module Manager
  const handleSaveModuleManagerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModuleForManager) return;
    updateModuleManager(selectedModuleForManager.moduleKey, newManagerUserId, newApprovalLimit);
    setAssignManagerModalOpen(false);
  };

  // Bulk presets for module access draft
  const handleSetAllModulesLevel = (lvl: ModuleAccessLevel) => {
    const updated: Record<string, ModuleAccessLevel> = {};
    SYSTEM_MODULES.forEach((m) => {
      updated[m.key] = lvl;
    });
    setDraftModuleAccess(updated);
  };

  const handleSetAllModulesManager = (mgrName: string) => {
    const updated: Record<string, string> = {};
    SYSTEM_MODULES.forEach((m) => {
      updated[m.key] = mgrName;
    });
    setDraftModuleAssignedManagers(updated);
  };

  // Filtered users for Module Access Matrix
  const filteredUsersForMatrix = allUsers.filter((u) => {
    const matchesDept = moduleSearchDept === 'ALL' || u.department === moduleSearchDept;
    const matchesSearch =
      u.name.toLowerCase().includes(searchUserQuery.toLowerCase()) ||
      u.role.toLowerCase().includes(searchUserQuery.toLowerCase()) ||
      u.department.toLowerCase().includes(searchUserQuery.toLowerCase());
    return matchesDept && matchesSearch;
  });

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            User Management & Role Permissions
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Administer accounts, assigned module managers, per-module access rights, credentials, and email notifications
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setCreateUserModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add New User
          </button>
          <button
            onClick={() => setCreateRoleModalOpen(true)}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <Shield className="w-3.5 h-3.5 text-slate-500" />
            Create Role
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('users')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'users'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          User Directory ({allUsers.length})
        </button>
        <button
          onClick={() => setActiveTab('module_access')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'module_access'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          Module Access & Assigning Manager ({SYSTEM_MODULES.length})
        </button>
        <button
          onClick={() => setActiveTab('roles')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'roles'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Role Permissions Matrix ({roles.length})
        </button>
        <button
          onClick={() => setActiveTab('inbox')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'inbox'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          Pending Approvals Inbox ({pendingPos.length})
        </button>
      </div>

      {/* TAB 1: USER MANAGEMENT DIRECTORY */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          {/* Search bar */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[260px] flex-1 sm:flex-initial">
              <input
                type="text"
                value={searchUserQuery}
                onChange={(e) => setSearchUserQuery(e.target.value)}
                placeholder="Search user by name, username, email, role, department..."
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div className="text-xs text-slate-500">
              Showing {filteredUsers.length} of {allUsers.length} registered accounts
            </div>
          </div>

          {/* Users Table */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden text-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3">User</th>
                    <th className="py-2.5 px-3">Username & Contact</th>
                    <th className="py-2.5 px-3">Assigned Role</th>
                    <th className="py-2.5 px-3">Assigned Manager</th>
                    <th className="py-2.5 px-3">Module Access</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Factory Site</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3">Security & Activity</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((user) => {
                    const isCurrent = user.id === currentUser.id;
                    const activeModuleCount = SYSTEM_MODULES.filter(
                      (m) => (user.moduleAccess?.[m.key] || 'none') !== 'none'
                    ).length;

                    return (
                      <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 flex items-center gap-1.5 whitespace-nowrap">
                            {user.name}
                            {isCurrent && (
                              <span className="text-[10px] px-1.5 py-0.2 bg-blue-100 text-blue-800 rounded font-bold">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">{user.id}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          <div className="text-slate-800 font-medium">{user.username}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1">
                            <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[180px]">{user.email}</span>
                            {user.emailVerified && (
                              <span title="Email Verified">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 capitalize font-semibold text-blue-700 whitespace-nowrap">
                          {user.role.replace(/_/g, ' ')}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1 text-slate-800 font-medium">
                            <Award className="w-3 h-3 text-amber-600 shrink-0" />
                            <span>{user.assignedManagerName || 'Claire Stanfield'}</span>
                          </div>
                          <div className="text-[10px] text-slate-400">Reporting Supervisor</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1 flex-wrap max-w-[160px]">
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                              {activeModuleCount}/{SYSTEM_MODULES.length} Modules
                            </span>
                            {user.role === 'factory_manager' && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                                Full Control
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{user.department}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">{user.factoryId}</td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <StatusBadge status={user.status} />
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500 text-[11px] whitespace-nowrap">
                          <div>Changed: {user.passwordChangedAt || 'Initial'}</div>
                          {user.lastLogin && <div>Login: {user.lastLogin.slice(0, 10)}</div>}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleOpenModuleAccessModal(user)}
                              className="p-1.5 rounded text-purple-600 hover:text-purple-800 hover:bg-purple-50 transition-colors"
                              title="Configure Module Access & Assigned Manager"
                            >
                              <Sliders className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleOpenEditUser(user)}
                              className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                              title="Edit User Profile"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleOpenPasswordModal(user)}
                              className="p-1.5 rounded text-slate-600 hover:text-blue-600 hover:bg-slate-100 transition-colors"
                              title="Manage Password / Credentials"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleOpenEmailModal(user)}
                              className="p-1.5 rounded text-slate-600 hover:text-indigo-600 hover:bg-slate-100 transition-colors"
                              title="Manage Email & Notifications"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => toggleUserStatus(user.id)}
                              className={`p-1.5 rounded transition-colors ${
                                user.status === 'active'
                                  ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                                  : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                              }`}
                              title={user.status === 'active' ? 'Suspend Account' : 'Activate Account'}
                            >
                              {user.status === 'active' ? (
                                <UserX className="w-3.5 h-3.5" />
                              ) : (
                                <UserCheck className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MODULE ACCESS & ASSIGNING MANAGER */}
      {activeTab === 'module_access' && (
        <div className="space-y-6 text-xs">
          {/* Header Info Banner */}
          <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-lg p-4 sm:p-5 shadow-sm space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-blue-400" />
                  Module Governance & Designated Managers
                </h2>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                  Designate Head Module Managers for each functional business unit, and configure granular per-module user access levels (Viewer, Operator, Approver, Manager) along with designated supervisory managers.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-3 py-1 bg-white/10 rounded-full text-xs font-medium text-blue-200 border border-white/10">
                  {moduleManagers.length} Active System Modules
                </span>
              </div>
            </div>
          </div>

          {/* SECTION 1: DESIGNATED HEAD MODULE MANAGERS GRID */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-500" />
                Designated Head Module Managers ({moduleManagers.length})
              </h3>
              <span className="text-[11px] text-slate-500">
                Managers responsible for authorization gates, approvals, and budget sign-off.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {moduleManagers.map((mm) => {
                const sysMod = SYSTEM_MODULES.find((m) => m.key === mm.moduleKey);
                const IconComponent = sysMod?.icon || Boxes;
                const assignedUsersCount = allUsers.filter(
                  (u) => (u.moduleAccess?.[mm.moduleKey] || 'none') !== 'none'
                ).length;

                return (
                  <div
                    key={mm.moduleKey}
                    className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs hover:shadow-xs hover:border-blue-300 transition-all flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100">
                            <IconComponent className="w-4 h-4" />
                          </div>
                          <span className="font-bold text-slate-900 text-xs truncate max-w-[140px]">
                            {mm.moduleName}
                          </span>
                        </div>
                      </div>

                      <div className="bg-slate-50 rounded p-2 border border-slate-100 space-y-1">
                        <div className="text-[10px] uppercase font-semibold text-slate-400">Designated Manager</div>
                        <div className="font-semibold text-slate-800 text-xs flex items-center gap-1">
                          <span className="truncate">{mm.managerName}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 font-mono truncate">
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{mm.managerEmail}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                        <div>
                          <span className="text-slate-400 block text-[10px]">Department</span>
                          <span className="font-medium text-slate-700 truncate block">{mm.department}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Approval Limit</span>
                          <span className="font-mono font-semibold text-emerald-700">
                            ${(mm.approvalLimitAmount || 0).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[10px] text-slate-500 font-medium">
                        {assignedUsersCount} Users Granted
                      </span>
                      <button
                        onClick={() => handleOpenAssignManagerModal(mm)}
                        className="px-2 py-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 rounded border border-blue-200 transition-colors"
                      >
                        Assign Manager
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* SECTION 2: USER ACCESS PER MODULE MATRIX */}
          <div className="space-y-3 pt-4 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-purple-600" />
                  User Access Per Module Matrix & Oversight
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  View and assign module rights (Manager, Approver, Operator, Viewer, None) and overseeing supervisor for every employee.
                </p>
              </div>

              {/* Filter controls */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={moduleSearchDept}
                  onChange={(e) => setModuleSearchDept(e.target.value)}
                  className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-700"
                >
                  <option value="ALL">All Departments</option>
                  <option value="Operations">Operations</option>
                  <option value="Quality Assurance">Quality Assurance</option>
                  <option value="Production Planning">Production Planning</option>
                  <option value="Warehouse & Logistics">Warehouse & Logistics</option>
                  <option value="Finance & Costing">Finance & Costing</option>
                </select>
                <input
                  type="text"
                  value={searchUserQuery}
                  onChange={(e) => setSearchUserQuery(e.target.value)}
                  placeholder="Filter users..."
                  className="text-xs border border-slate-300 rounded px-2.5 py-1.5 w-40 sm:w-48"
                />
              </div>
            </div>

            {/* Matrix Table */}
            <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold whitespace-nowrap">
                    <tr>
                      <th className="py-2.5 px-3 sticky left-0 bg-slate-50 z-10 shadow-r border-r border-slate-200">
                        User / Role
                      </th>
                      <th className="py-2.5 px-3">Reporting Manager</th>
                      {SYSTEM_MODULES.map((m) => (
                        <th key={m.key} className="py-2.5 px-3 text-center">
                          <span className="truncate block max-w-[90px]" title={m.name}>
                            {m.name.split(' ')[0]}
                          </span>
                        </th>
                      ))}
                      <th className="py-2.5 px-3 text-right">Configure</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsersForMatrix.map((user) => {
                      return (
                        <tr key={user.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2 px-3 sticky left-0 bg-white z-10 border-r border-slate-100 whitespace-nowrap">
                            <div className="font-semibold text-slate-900">{user.name}</div>
                            <div className="text-[10px] text-slate-500 capitalize">{user.role.replace(/_/g, ' ')}</div>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <div className="text-slate-800 font-medium flex items-center gap-1">
                              <Award className="w-3 h-3 text-amber-500 shrink-0" />
                              <span>{user.assignedManagerName || 'Claire Stanfield'}</span>
                            </div>
                          </td>
                          {SYSTEM_MODULES.map((m) => {
                            const level = user.moduleAccess?.[m.key] || 'none';
                            const badgeColor =
                              level === 'manager'
                                ? 'bg-purple-100 text-purple-800 border-purple-200'
                                : level === 'approver'
                                ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                                : level === 'editor'
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                : level === 'viewer'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-slate-100 text-slate-400 border-slate-200';

                            const assignedMgr =
                              user.moduleAssignedManagers?.[m.key] ||
                              (moduleManagers.find((mm) => mm.moduleKey === m.key)?.managerName || 'Claire Stanfield');

                            return (
                              <td key={m.key} className="py-2 px-3 text-center whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 text-[10px] rounded font-semibold border capitalize ${badgeColor}`}
                                  title={`${m.name}: ${level.toUpperCase()}\nOverseeing Manager: ${assignedMgr}`}
                                >
                                  {level}
                                </span>
                              </td>
                            );
                          })}
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            <button
                              onClick={() => handleOpenModuleAccessModal(user)}
                              className="px-2.5 py-1 text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 rounded border border-purple-200 transition-colors"
                            >
                              Edit Access
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ROLE MANAGEMENT & PERMISSION MATRIX */}
      {activeTab === 'roles' && (
        <div className="space-y-5 text-xs">
          {/* Role selector bar */}
          <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-slate-700">Select Role to Inspect / Edit Permissions:</span>
              <select
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
                className="font-bold text-xs border border-slate-300 rounded px-3 py-1.5 bg-white text-slate-900"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.roleKey}) {r.isSystemRole ? '[System Default]' : '[Custom]'}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleSaveRolePermissions}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium flex items-center gap-1.5 shadow-2xs"
            >
              <Save className="w-3.5 h-3.5" />
              Save Permissions Matrix
            </button>
          </div>

          {/* Role description banner */}
          {activeRole && (
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 text-sm">{activeRole.name}</span>
                <span className="font-mono text-[11px] text-slate-500">({activeRole.roleKey})</span>
                {activeRole.isSystemRole && (
                  <span className="text-[10px] px-1.5 py-0.2 bg-slate-200 text-slate-700 rounded font-semibold">
                    System Role
                  </span>
                )}
              </div>
              <p className="text-slate-600 text-xs">{activeRole.description}</p>
            </div>
          )}

          {/* Permissions Matrix Table */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="p-3 bg-slate-50 border-b border-slate-200 font-semibold text-slate-800 flex items-center justify-between">
              <span>Granular Functional Rights Matrix</span>
              <span className="text-slate-500 text-[11px]">Click checkboxes to adjust authorization</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Module Domain</th>
                    <th className="py-2.5 px-3 text-center">Can Read (View)</th>
                    <th className="py-2.5 px-3 text-center">Can Create / Edit</th>
                    <th className="py-2.5 px-3 text-center">Can Approve</th>
                    <th className="py-2.5 px-3 text-center">Can Post Ledger</th>
                    <th className="py-2.5 px-3 text-center">Administrative Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rolePermsDraft.map((perm) => (
                    <tr key={perm.module} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-semibold text-slate-800">{perm.module}</td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={perm.canRead}
                          onChange={() => handleTogglePerm(perm.module, 'canRead')}
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={perm.canCreate}
                          onChange={() => handleTogglePerm(perm.module, 'canCreate')}
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={perm.canApprove}
                          onChange={() => handleTogglePerm(perm.module, 'canApprove')}
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={perm.canPost}
                          onChange={() => handleTogglePerm(perm.module, 'canPost')}
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={perm.canAdmin}
                          onChange={() => handleTogglePerm(perm.module, 'canAdmin')}
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PENDING APPROVALS INBOX */}
      {activeTab === 'inbox' && (
        <div className="space-y-4 text-xs">
          {pendingPos.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-slate-500">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <div className="font-semibold text-slate-800">All pending approvals cleared!</div>
              <p className="text-slate-400 mt-0.5">No purchase orders or formula revisions require your authorization.</p>
            </div>
          ) : (
            pendingPos.map((po) => (
              <div
                key={po.id}
                className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-blue-600 text-sm">{po.poNumber}</span>
                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold text-[11px]">
                      Awaiting Manager Sign-Off
                    </span>
                  </div>
                  <div className="font-semibold text-slate-900 mt-1">
                    Supplier: {po.supplierName} · Need by: {po.deliveryDate}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {po.lines.map((l) => `${l.itemCode} (${l.orderedQty} ${l.unit})`).join(', ')}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right font-mono">
                    <span className="font-bold text-slate-900 text-sm">{po.totalAmount.toFixed(2)} br</span>
                    <div className="text-[11px] text-slate-400">{po.currency || 'ETB'}</div>
                  </div>

                  <button
                    onClick={() => approvePurchaseOrder(po.id)}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium flex items-center gap-1 shadow-2xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve Commitment
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* MODAL 1: CREATE USER */}
      {createUserModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateUserModalOpen(false);
          }}
        >
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-blue-600" />
                Add New Enterprise User
              </h3>
              <button onClick={() => setCreateUserModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUserSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Legal Name</label>
                <input
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="e.g. Rachel Adams"
                  className="w-full border border-slate-300 rounded p-1.5"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Username</label>
                  <input
                    type="text"
                    value={newUserUsername}
                    onChange={(e) => setNewUserUsername(e.target.value)}
                    placeholder="rachel.adams"
                    className="w-full border border-slate-300 rounded p-1.5 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    value={newUserDepartment}
                    onChange={(e) => setNewUserDepartment(e.target.value)}
                    placeholder="Quality Assurance"
                    className="w-full border border-slate-300 rounded p-1.5"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Corporate Email Address</label>
                <input
                  type="email"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="r.adams@aster-mfg.example.com"
                  className="w-full border border-slate-300 rounded p-1.5 font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned Role</label>
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value)}
                    className="w-full border border-slate-300 rounded p-1.5"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.roleKey}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Factory Location</label>
                  <select
                    value={newUserFactory}
                    onChange={(e) => setNewUserFactory(e.target.value)}
                    className="w-full border border-slate-300 rounded p-1.5"
                  >
                    <option value="FAC-01">Site A (Leeds)</option>
                    <option value="FAC-02">Site B (Manchester)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Initial Temporary Password</label>
                <input
                  type="text"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  className="w-full border border-slate-300 rounded p-1.5 font-mono"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateUserModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium"
                >
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT USER */}
      {editUserModalOpen && selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditUserModalOpen(false);
          }}
        >
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Edit className="w-4 h-4 text-blue-600" />
                Edit Profile: {selectedUser.name}
              </h3>
              <button onClick={() => setEditUserModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditUserSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Legal Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full border border-slate-300 rounded p-1.5"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department</label>
                <input
                  type="text"
                  value={editDepartment}
                  onChange={(e) => setEditDepartment(e.target.value)}
                  className="w-full border border-slate-300 rounded p-1.5"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full border border-slate-300 rounded p-1.5"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.roleKey}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Account Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as any)}
                    className="w-full border border-slate-300 rounded p-1.5"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditUserModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: PASSWORD MANAGEMENT */}
      {passwordModalOpen && selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPasswordModalOpen(false);
          }}
        >
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-blue-600" />
                Password & Credentials: {selectedUser.name}
              </h3>
              <button onClick={() => setPasswordModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {passwordSuccess ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded text-center text-emerald-800 space-y-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                <div className="font-bold">Password Successfully Updated!</div>
                <p className="text-[11px] text-emerald-700">Audit log entry has been recorded.</p>
              </div>
            ) : (
              <form onSubmit={handlePasswordSubmit} className="space-y-3">
                <p className="text-slate-500">
                  Reset password for user <strong className="text-slate-900">{selectedUser.username}</strong> ({selectedUser.email}).
                </p>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">New Password</label>
                  <input
                    type="password"
                    value={newPasswordVal}
                    onChange={(e) => setNewPasswordVal(e.target.value)}
                    placeholder="Min. 8 characters"
                    className="w-full border border-slate-300 rounded p-1.5 font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Confirm New Password</label>
                  <input
                    type="password"
                    value={confirmPasswordVal}
                    onChange={(e) => setConfirmPasswordVal(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full border border-slate-300 rounded p-1.5 font-mono"
                    required
                  />
                </div>

                {passwordError && (
                  <div className="p-2 bg-rose-50 border border-rose-200 rounded text-rose-700 font-medium">
                    {passwordError}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setPasswordModalOpen(false)}
                    className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium"
                  >
                    Commit Password Reset
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL 4: EMAIL MANAGEMENT */}
      {emailModalOpen && selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEmailModalOpen(false);
          }}
        >
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-blue-600" />
                Email & Notifications: {selectedUser.name}
              </h3>
              <button onClick={() => setEmailModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Primary Email Address</label>
                <input
                  type="email"
                  value={newEmailVal}
                  onChange={(e) => setNewEmailVal(e.target.value)}
                  className="w-full border border-slate-300 rounded p-1.5 font-mono"
                  required
                />
              </div>

              <div className="border border-slate-200 rounded p-3 bg-slate-50 space-y-2">
                <span className="font-semibold text-slate-800 block">Email Notification Subscriptions:</span>
                <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={emailNotifApprovals}
                    onChange={(e) => setEmailNotifApprovals(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>Purchase & Formula Approval Requests</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={emailNotifLowStock}
                    onChange={(e) => setEmailNotifLowStock(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>Material Shortages & Low Stock Alerts</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={emailNotifQuality}
                    onChange={(e) => setEmailNotifQuality(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>Quality Holds & Quarantine Breaches</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEmailModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium"
                >
                  Update Email Settings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: CREATE ROLE */}
      {createRoleModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateRoleModalOpen(false);
          }}
        >
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-md w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-blue-600" />
                Define Custom User Role
              </h3>
              <button onClick={() => setCreateRoleModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoleSubmit} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Role Title / Display Name</label>
                <input
                  type="text"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="e.g. Line Lead Technician"
                  className="w-full border border-slate-300 rounded p-1.5"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">System Role Key</label>
                <input
                  type="text"
                  value={newRoleKey}
                  onChange={(e) => setNewRoleKey(e.target.value)}
                  placeholder="e.g. line_lead"
                  className="w-full border border-slate-300 rounded p-1.5 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Role Responsibility Description</label>
                <textarea
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  rows={3}
                  placeholder="Operational responsibilities and permissions..."
                  className="w-full border border-slate-300 rounded p-1.5"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateRoleModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium"
                >
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: CONFIGURE USER MODULE ACCESS & ASSIGNED MANAGER */}
      {moduleAccessModalOpen && selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModuleAccessModalOpen(false);
          }}
        >
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden text-xs animate-in fade-in zoom-in-95 duration-100">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50/80">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-purple-100 text-purple-700 rounded-lg">
                  <Sliders className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Module Access & Supervising Manager Assignment
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Configure granular module rights and designated supervisors for {selectedUser.name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModuleAccessModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto p-5 space-y-5 flex-1">
              {/* User Overview Strip */}
              <div className="bg-purple-50/50 border border-purple-100 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-purple-600 text-white font-bold flex items-center justify-center text-xs shadow-xs">
                    {selectedUser.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <span className="font-bold text-slate-900 text-xs block">{selectedUser.name}</span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {selectedUser.username} • {selectedUser.email}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white text-slate-700 border border-slate-200">
                    Dept: {selectedUser.department}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-100 text-purple-800 capitalize">
                    {selectedUser.role.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              {/* Section 1: Direct Reporting Manager */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                    <Award className="w-4 h-4 text-amber-500" />
                    Direct Reporting / Primary Approving Manager
                  </label>
                  <span className="text-[11px] text-slate-400">Company Hierarchy</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  This manager acts as the primary approving authority for requisition sign-offs, schedule exceptions, and administrative delegations.
                </p>
                <select
                  value={draftGeneralManagerId}
                  onChange={(e) => {
                    setDraftGeneralManagerId(e.target.value);
                    const mgr = allUsers.find(u => u.id === e.target.value);
                    if (mgr) setDraftGeneralManagerName(mgr.name);
                  }}
                  className="w-full sm:w-80 border border-slate-300 rounded px-3 py-1.5 bg-white text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-purple-500"
                >
                  {allUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {u.department} ({u.role.replace(/_/g, ' ')})
                    </option>
                  ))}
                </select>
              </div>

              {/* Section 2: Per-Module Access and Manager Assignment */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-purple-600" />
                      Per-Module Access Tier & Supervising Manager Assignment
                    </h4>
                    <span className="text-[11px] text-slate-500">
                      Specify the access level and the designated supervisor for this user within each functional domain.
                    </span>
                  </div>

                  {/* Preset quick buttons */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleSetAllModulesLevel('editor')}
                      className="px-2 py-0.5 text-[10px] bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded border border-emerald-200 font-medium"
                    >
                      All Operator
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetAllModulesLevel('viewer')}
                      className="px-2 py-0.5 text-[10px] bg-blue-50 text-blue-700 hover:bg-blue-100 rounded border border-blue-200 font-medium"
                    >
                      All Viewer
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetAllModulesLevel('none')}
                      className="px-2 py-0.5 text-[10px] bg-slate-100 text-slate-600 hover:bg-slate-200 rounded border border-slate-300 font-medium"
                    >
                      Revoke All
                    </button>
                  </div>
                </div>

                {/* Modules Rows */}
                <div className="border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-100">
                  {SYSTEM_MODULES.map((mod) => {
                    const IconComp = mod.icon;
                    const currentLevel = draftModuleAccess[mod.key] || 'none';
                    const currentModManager = draftModuleAssignedManagers[mod.key] || 'Claire Stanfield';
                    const sysHeadManager = moduleManagers.find((m) => m.moduleKey === mod.key);

                    return (
                      <div
                        key={mod.key}
                        className="p-3 bg-white hover:bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                      >
                        {/* Module Info */}
                        <div className="flex items-center gap-2.5 min-w-[200px]">
                          <div className="p-1.5 rounded-md bg-slate-100 text-slate-700">
                            <IconComp className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block">{mod.name}</span>
                            <span className="text-[10px] text-slate-400">
                              System Head: {sysHeadManager?.managerName || 'Claire Stanfield'}
                            </span>
                          </div>
                        </div>

                        {/* Controls */}
                        <div className="flex flex-wrap items-center gap-3">
                          {/* Access Level */}
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-slate-500 font-medium">Access:</span>
                            <select
                              value={currentLevel}
                              onChange={(e) =>
                                setDraftModuleAccess((prev) => ({
                                  ...prev,
                                  [mod.key]: e.target.value as ModuleAccessLevel,
                                }))
                              }
                              className={`border rounded px-2.5 py-1 text-xs font-semibold ${
                                currentLevel === 'manager'
                                  ? 'bg-purple-50 text-purple-800 border-purple-300'
                                  : currentLevel === 'approver'
                                  ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                                  : currentLevel === 'editor'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : currentLevel === 'viewer'
                                  ? 'bg-blue-50 text-blue-800 border-blue-300'
                                  : 'bg-slate-50 text-slate-500 border-slate-300'
                              }`}
                            >
                              <option value="none">No Access (Hidden)</option>
                              <option value="viewer">Viewer (Read-Only)</option>
                              <option value="editor">Operator / Editor</option>
                              <option value="approver">Section Approver</option>
                              <option value="manager">Module Manager</option>
                            </select>
                          </div>

                          {/* Supervising Manager for this module */}
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-slate-500 font-medium">Supervisor:</span>
                            <select
                              value={currentModManager}
                              onChange={(e) =>
                                setDraftModuleAssignedManagers((prev) => ({
                                  ...prev,
                                  [mod.key]: e.target.value,
                                }))
                              }
                              className="border border-slate-300 rounded px-2.5 py-1 text-xs bg-white text-slate-800 max-w-[170px]"
                            >
                              {allUsers.map((u) => (
                                <option key={u.id} value={u.name}>
                                  {u.name} ({u.role.split('_')[0]})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 bg-slate-50">
              <span className="text-[11px] text-slate-500">
                Changes will take effect immediately and create an audit log trail.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModuleAccessModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-white text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveModuleAccess}
                  className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded font-semibold text-xs shadow-xs flex items-center gap-1.5 transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Module Permissions & Manager
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 7: ASSIGN HEAD MODULE MANAGER */}
      {assignManagerModalOpen && selectedModuleForManager && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAssignManagerModalOpen(false);
          }}
        >
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-md w-full p-5 text-xs animate-in fade-in zoom-in-95 duration-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-100 text-blue-700 rounded-md">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Designate Head Module Manager
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {selectedModuleForManager.moduleName}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAssignManagerModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModuleManagerSubmit} className="space-y-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Select New Head Module Manager
                </label>
                <select
                  value={newManagerUserId}
                  onChange={(e) => setNewManagerUserId(e.target.value)}
                  className="w-full border border-slate-300 rounded p-2 bg-white text-xs font-semibold text-slate-800"
                  required
                >
                  {allUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {u.department} ({u.role.replace(/_/g, ' ')})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  The head module manager is authorized to sign off on approvals, manage delegations, and resolve exception gates.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Financial Spend Authorization Limit (ETB br)
                </label>
                <input
                  type="number"
                  value={newApprovalLimit}
                  onChange={(e) => setNewApprovalLimit(Number(e.target.value))}
                  min={1000}
                  step={5000}
                  className="w-full border border-slate-300 rounded p-2 font-mono text-xs"
                  required
                />
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded p-2.5 text-amber-800 text-[11px] flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Reassigning the module manager will update workflow approval escalations and record an official administrative audit entry.
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAssignManagerModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold flex items-center gap-1.5 shadow-2xs"
                >
                  <Award className="w-3.5 h-3.5" />
                  Assign Module Manager
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
