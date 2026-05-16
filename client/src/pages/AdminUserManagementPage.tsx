import React, { useEffect, useState, useMemo } from "react";
import { Users, UserPlus, Shield, Mail, Phone, Trash2, Edit2, Search, Filter, ShieldAlert, CheckCircle, XCircle } from "lucide-react";
import { api } from "../services/api";
import { useToast } from "../components/common/Toast";
import Card from "../components/common/Card";
import Button from "../components/common/Button";
import Badge from "../components/common/Badge";
import Modal from "../components/common/Modal";
import { cn, formatDate } from "../lib/utils";
import { getAccessTokenPayload } from "../lib/session";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  isEmailVerified: boolean;
  phone: string | null;
  createdAt: string;
  orgId: string | null;
  orgName: string | null;
  orgStatus: string | null;
}

const ROLES = [
  "super_admin",
  "org_admin",
  "business_starter",
  "company_rep",
  "producer",
  "distributor",
  "retailer",
  "consumer"
];

export default function AdminUserManagementPage() {
  const { toast } = useToast();
  const session = useMemo(() => getAccessTokenPayload(), []);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  
  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  
  // Form states
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    role: "consumer",
    password: "",
    phone: ""
  });
  const [editData, setEditData] = useState({
    role: "",
    isActive: true
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await api.adminListUsers();
      setUsers(data);
    } catch (error: any) {
      toast(error.message || "Failed to fetch users", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session?.role === "super_admin") {
      fetchUsers();
    }
  }, [session?.role]);

  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      const matchesSearch = user.name.toLowerCase().includes(search.toLowerCase()) || 
                            user.email.toLowerCase().includes(search.toLowerCase());
      const matchesRole = roleFilter === "all" || user.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [users, search, roleFilter]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.adminCreateUser(formData);
      toast("User created successfully", "success");
      setIsAddModalOpen(false);
      setFormData({ name: "", email: "", role: "consumer", password: "", phone: "" });
      fetchUsers();
    } catch (error: any) {
      toast(error.message || "Failed to create user", "error");
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    try {
      await api.adminUpdateUser(selectedUser.id, editData);
      toast("User updated successfully", "success");
      setIsEditModalOpen(false);
      fetchUsers();
    } catch (error: any) {
      toast(error.message || "Failed to update user", "error");
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUser) return;
    try {
      await api.adminDeleteUser(selectedUser.id);
      toast("User deleted successfully", "success");
      setIsDeleteModalOpen(false);
      fetchUsers();
    } catch (error: any) {
      toast(error.message || "Failed to delete user", "error");
    }
  };

  const openEditModal = (user: User) => {
    setSelectedUser(user);
    setEditData({ role: user.role, isActive: user.isActive });
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (user: User) => {
    setSelectedUser(user);
    setIsDeleteModalOpen(true);
  };

  if (session?.role !== "super_admin") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <Card className="max-w-md text-center">
          <ShieldAlert className="mx-auto h-12 w-12 text-red-500 mb-4" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Access Restricted</h2>
          <p className="mt-2 text-slate-500">Only super-administrators can access user management.</p>
        </Card>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between mb-8">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-blue/20 bg-brand-blue/5 px-3 py-1 text-xs font-semibold text-brand-blue uppercase tracking-wider mb-3">
            <Shield className="h-4 w-4" />
            Super Admin Controls
          </div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight">User Management</h1>
          <p className="mt-1 text-slate-500">Add, edit roles, and manage access for all ecosystem members.</p>
        </div>
        <Button onClick={() => setIsAddModalOpen(true)} className="h-12 px-6 rounded-2xl shadow-glow">
          <UserPlus className="mr-2 h-5 w-5" />
          Create New User
        </Button>
      </div>

      <div className="grid gap-6">
        <Card className="p-4 border-slate-200 dark:border-slate-800">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by name or email..."
                className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm transition focus:border-brand-blue focus:outline-none focus:ring-4 focus:ring-brand-blue/10 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 min-w-[200px]">
              <Filter className="h-4 w-4 text-slate-400 ml-2" />
              <select
                className="w-full rounded-2xl border border-slate-200 bg-white py-3 px-4 text-sm transition focus:border-brand-blue focus:outline-none focus:ring-4 focus:ring-brand-blue/10 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="all">All Roles</option>
                {ROLES.map(role => (
                  <option key={role} value={role}>{role.replace('_', ' ').toUpperCase()}</option>
                ))}
              </select>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden p-0 border-slate-200 dark:border-slate-800">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/50">
                <tr>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">User</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Role</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Organization</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Status</th>
                  <th className="px-6 py-4 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-3">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-blue border-t-transparent"></div>
                        <p className="font-medium animate-pulse">Retrieving user database...</p>
                      </div>
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                      <Users className="mx-auto h-12 w-12 opacity-20 mb-3" />
                      <p className="font-medium text-lg">No users found</p>
                      <p className="text-sm">Try adjusting your search or filters.</p>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-brand-gradient flex items-center justify-center text-white font-bold text-lg shadow-sm">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">{user.name}</p>
                            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                              <Mail className="h-3 w-3" /> {user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant="info" className="font-mono text-[10px] uppercase">
                          {user.role.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-6 py-4">
                        {user.orgName ? (
                          <div>
                            <p className="font-semibold text-slate-700 dark:text-slate-300">{user.orgName}</p>
                            <Badge variant={user.orgStatus === 'active' ? 'success' : 'warning'} className="text-[9px] mt-1">
                              {user.orgStatus?.toUpperCase()}
                            </Badge>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs italic">N/A</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className={cn(
                            "h-2 w-2 rounded-full",
                            user.isActive ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" : "bg-slate-300"
                          )} />
                          <span className={cn(
                            "text-xs font-bold uppercase",
                            user.isActive ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"
                          )}>
                            {user.isActive ? "Active" : "Inactive"}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => openEditModal(user)}
                            className="p-2 rounded-xl text-slate-400 hover:bg-brand-blue/10 hover:text-brand-blue transition-colors"
                            title="Edit User"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button 
                            onClick={() => openDeleteModal(user)}
                            disabled={user.id === session?.sub}
                            className="p-2 rounded-xl text-slate-400 hover:bg-red-500/10 hover:text-red-500 transition-colors disabled:opacity-20 disabled:cursor-not-allowed"
                            title="Delete User"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 p-4 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Total {filteredUsers.length} users in current view
            </p>
          </div>
        </Card>
      </div>

      {/* Add User Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Create New Ecosystem Member"
        className="max-w-xl"
      >
        <form onSubmit={handleAddUser} className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Full Name</label>
              <input
                type="text"
                required
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Email Address</label>
              <input
                type="email"
                required
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Phone (Optional)</label>
              <input
                type="text"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Assign Role</label>
              <select
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              >
                {ROLES.map(role => (
                  <option key={role} value={role}>{role.replace('_', ' ').toUpperCase()}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Initial Password</label>
              <input
                type="password"
                required
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-3">
            <Button variant="secondary" type="button" onClick={() => setIsAddModalOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" className="flex-1">Create User Account</Button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`Edit Member: ${selectedUser?.name}`}
        className="max-w-md"
      >
        <form onSubmit={handleUpdateUser} className="space-y-6">
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Platform Role</label>
            <select
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              value={editData.role}
              onChange={(e) => setEditData({ ...editData, role: e.target.value })}
            >
              {ROLES.map(role => (
                <option key={role} value={role}>{role.replace('_', ' ').toUpperCase()}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Active Status</p>
              <p className="text-xs text-slate-500">Allow or block access to the hub</p>
            </div>
            <button
              type="button"
              onClick={() => setEditData({ ...editData, isActive: !editData.isActive })}
              className={cn(
                "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                editData.isActive ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-800"
              )}
            >
              <span className={cn(
                "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                editData.isActive ? "translate-x-6" : "translate-x-1"
              )} />
            </button>
          </div>
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-3">
            <Button variant="secondary" type="button" onClick={() => setIsEditModalOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" className="flex-1">Save Changes</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete User Account"
        className="max-w-sm"
      >
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400 mb-4">
            <Trash2 className="h-8 w-8" />
          </div>
          <h4 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Are you absolutely sure?</h4>
          <p className="text-sm text-slate-500 mb-8">
            This will permanently remove <span className="font-bold text-slate-900 dark:text-white">{selectedUser?.email}</span> from the platform. This action cannot be undone.
          </p>
          <div className="flex flex-col gap-3">
            <Button variant="danger" onClick={handleDeleteUser}>Yes, Delete Account</Button>
            <Button variant="secondary" onClick={() => setIsDeleteModalOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>
    </main>
  );
}
