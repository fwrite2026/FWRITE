import React, { useState, useEffect } from "react";
import { 
  Users, UserPlus, Shield, CheckCircle, XCircle, Clock, Search, 
  RefreshCw, Edit3, Trash2, Key, Copy, Check, Filter, AlertTriangle, 
  BookOpen, GraduationCap, UserCheck, Lock, ChevronDown, UserX, Sparkles, Mail, Cloud
} from "lucide-react";
import { User } from "../types";
import { Language } from "../translations";
import { ValidationReminderModal } from "./ValidationReminderModal";

interface AdminDashboardProps {
  currentUser: User;
  token: string;
  lang?: Language;
  theme?: "green" | "purple" | "orange" | "blue";
  onLogout?: () => void;
  onSwitchToTeacherView?: () => void;
}

export default function AdminDashboard({
  currentUser,
  token,
  lang = "en",
  theme = "green",
  onLogout,
  onSwitchToTeacherView
}: AdminDashboardProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  
  // Form fields
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "teacher" as 'admin' | 'teacher' | 'parent' | 'student',
    status: "pending" as 'active' | 'pending' | 'disabled' | 'suspended',
    school: "",
    userClass: "",
    title: "Mr." as "Mr." | "Ms./Mrs."
  });

  // Access Code copy feedback state
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [generatedCodeResult, setGeneratedCodeResult] = useState<{ email: string; accessCode: string; password?: string } | null>(null);

  // Password reset confirmation state
  const [resetConfirmUser, setResetConfirmUser] = useState<User | null>(null);

  // Delete user confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<{
    user: User;
    hasData: boolean;
    checkingData: boolean;
    dataSummary?: { classCount: number; essayCount: number; studentCount: number };
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [validationModal, setValidationModal] = useState<{
    isOpen: boolean;
    title?: string;
    message?: string;
    missingFields?: string[];
  }>({ isOpen: false });

  // Admin Change Password Modal State
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [adminCurrentPassword, setAdminCurrentPassword] = useState("");
  const [adminNewPassword, setAdminNewPassword] = useState("");
  const [adminConfirmPassword, setAdminConfirmPassword] = useState("");
  const [adminPassError, setAdminPassError] = useState<string | null>(null);
  const [adminPassSuccess, setAdminPassSuccess] = useState<string | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const handleAdminChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPassError(null);
    setAdminPassSuccess(null);

    if (!adminCurrentPassword) {
      setAdminPassError(lang === "vi" ? "Vui lòng nhập mật khẩu hiện tại." : "Please enter current password.");
      return;
    }
    if (!adminNewPassword) {
      setAdminPassError(lang === "vi" ? "Vui lòng nhập mật khẩu mới." : "Please enter new password.");
      return;
    }
    if (adminNewPassword.length < 6) {
      setAdminPassError(lang === "vi" ? "Mật khẩu mới phải từ 6 ký tự trở lên." : "New password must be at least 6 characters.");
      return;
    }
    if (adminNewPassword !== adminConfirmPassword) {
      setAdminPassError(lang === "vi" ? "Mật khẩu xác nhận không trùng khớp." : "New passwords do not match.");
      return;
    }

    try {
      setIsUpdatingPassword(true);
      const res = await fetch("/api/auth/me/password", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ currentPassword: adminCurrentPassword, newPassword: adminNewPassword })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || (lang === "vi" ? "Cập nhật mật khẩu thất bại." : "Failed to update password."));
      }

      setAdminPassSuccess(lang === "vi" ? "Đổi mật khẩu Admin thành công!" : "Admin password changed successfully!");
      setAdminCurrentPassword("");
      setAdminNewPassword("");
      setAdminConfirmPassword("");
      setTimeout(() => {
        setIsChangePasswordOpen(false);
        setAdminPassSuccess(null);
      }, 1800);
    } catch (err) {
      setAdminPassError(err instanceof Error ? err.message : "Error updating password");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleCopyResult = async (text: string, fieldName: string) => {
    try {
      await navigator.clipboard.writeText(text.trim());
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(null), 3000);
    } catch {
      // fallback
    }
  };

  const themeColors = {
    green: {
      primary: "emerald",
      badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
      btn: "bg-emerald-600 hover:bg-emerald-700 text-white focus:ring-emerald-500",
      accent: "text-emerald-600"
    },
    purple: {
      primary: "violet",
      badge: "bg-violet-100 text-violet-800 border-violet-200",
      btn: "bg-violet-600 hover:bg-violet-700 text-white focus:ring-violet-500",
      accent: "text-violet-600"
    },
    orange: {
      primary: "orange",
      badge: "bg-orange-100 text-orange-800 border-orange-200",
      btn: "bg-orange-600 hover:bg-orange-700 text-white focus:ring-orange-500",
      accent: "text-orange-600"
    },
    blue: {
      primary: "blue",
      badge: "bg-blue-100 text-blue-800 border-blue-200",
      btn: "bg-blue-600 hover:bg-blue-700 text-white focus:ring-blue-500",
      accent: "text-blue-600"
    }
  }[theme];

  useEffect(() => {
    fetchUsers();
  }, [token]);

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch user list.");
      }
      setUsers(data.users || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error fetching user accounts.");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingUser(null);
    setFormData({
      name: "",
      email: "",
      password: "FW" + Math.floor(100000 + Math.random() * 900000),
      role: "teacher",
      status: "pending",
      school: "",
      userClass: "",
      title: "Mr."
    });
    setGeneratedCodeResult(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (user: User) => {
    setEditingUser(user);
    setFormData({
      name: user.name || "",
      email: user.email || "",
      password: "",
      role: user.role || "teacher",
      status: user.status || "active",
      school: user.school || "",
      userClass: user.userClass || "",
      title: user.title || (user.gender === "male" ? "Mr." : "Ms./Mrs.")
    });
    setGeneratedCodeResult(null);
    setIsModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const missing: string[] = [];
    if (!formData.name.trim()) missing.push(lang === "vi" ? "Họ và tên người dùng" : "Full Name");
    if (!formData.email.trim()) missing.push("Email");
    if (!editingUser && !formData.password.trim()) missing.push(lang === "vi" ? "Mật khẩu ban đầu" : "Initial Password");

    if (missing.length > 0) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Thiếu thông tin người dùng" : "Missing User Details",
        message: lang === "vi" ? "Vui lòng nhập đầy đủ các trường thông tin bắt buộc dưới đây:" : "Please fill in all required fields below:",
        missingFields: missing,
      });
      return;
    }

    try {
      if (editingUser) {
        // Edit existing user
        const res = await fetch(`/api/admin/users/${editingUser.id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            name: formData.name,
            email: formData.email,
            role: formData.role,
            status: formData.status,
            school: formData.school,
            userClass: formData.userClass,
            title: formData.title
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update user.");

        setSuccessMessage(lang === "vi" ? "Cập nhật tài khoản thành công!" : "User updated successfully!");
        setIsModalOpen(false);
        fetchUsers();
      } else {
        // Create new user
        const res = await fetch("/api/admin/users", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            name: formData.name,
            email: formData.email,
            password: formData.password,
            role: formData.role,
            status: formData.status,
            title: formData.title
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create user.");

        setGeneratedCodeResult({
          email: data.user.email,
          accessCode: data.user.accessCode,
          password: formData.password
        });
        setSuccessMessage(lang === "vi" ? "Tạo tài khoản người dùng thành công!" : "New user created successfully!");
        fetchUsers();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  };

  const handleOpenDeleteModal = async (targetUser: User) => {
    setError(null);
    setSuccessMessage(null);

    setDeleteTarget({
      user: targetUser,
      hasData: false,
      checkingData: true
    });

    try {
      const res = await fetch(`/api/admin/users/${targetUser.id}/data-check`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDeleteTarget({
          user: targetUser,
          hasData: !!data.hasData,
          checkingData: false,
          dataSummary: data.summary
        });
      } else {
        setDeleteTarget({
          user: targetUser,
          hasData: false,
          checkingData: false
        });
      }
    } catch {
      setDeleteTarget({
        user: targetUser,
        hasData: false,
        checkingData: false
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    setIsDeleting(true);
    setError(null);

    try {
      const res = await fetch(`/api/admin/users/${deleteTarget.user.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.error ||
            (lang === "vi"
              ? "Unable to delete this member. Please try again."
              : "Unable to delete this member. Please try again.")
        );
      }

      // Remove from state immediately and show clear validation message
      const deletedId = deleteTarget.user.id;
      setUsers((prev) => prev.filter((u) => u.id !== deletedId));
      setSuccessMessage("Member deleted successfully.");
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Unable to delete this member. Please try again."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmResetPassword = async () => {
    if (!resetConfirmUser) return;
    const user = resetConfirmUser;
    setResetConfirmUser(null);
    setError(null);
    setSuccessMessage(null);
    try {
      const res = await fetch(`/api/admin/users/${user.id}/reset-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset password.");

      setSuccessMessage(
        lang === "vi"
          ? `Mật khẩu tạm thời đã được gửi thành công tới email ${user.email}. Người dùng sẽ cần tạo mật khẩu mới khi đăng nhập.`
          : `A temporary password has been sent to ${user.email}. The user will be required to create a new password upon logging in.`
      );
      fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed.");
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCodeId(id);
    setTimeout(() => setCopiedCodeId(null), 2000);
  };

  // Filtered users list
  const filteredUsers = users.filter((u) => {
    const matchesSearch = 
      (u.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.email || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.accessCode || "").toLowerCase().includes(searchQuery.toLowerCase());

    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const matchesStatus = statusFilter === "all" || u.status === statusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  // Calculate overview metrics
  const totalUsers = users.length;
  const totalTeachers = users.filter((u) => u.role === "teacher").length;
  const totalStudents = users.filter((u) => u.role === "student").length;
  const totalParents = users.filter((u) => u.role === "parent").length;
  const totalAdmins = users.filter((u) => u.role === "admin").length;
  const activeCount = users.filter((u) => u.status === "active").length;
  const pendingCount = users.filter((u) => u.status === "pending").length;
  const disabledCount = users.filter((u) => u.status === "disabled" || u.status === "suspended").length;

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case "admin":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-purple-100 text-purple-800 border border-purple-200 flex items-center gap-1 w-fit"><Shield className="w-3 h-3" /> Admin</span>;
      case "teacher":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-blue-100 text-blue-800 border border-blue-200 flex items-center gap-1 w-fit"><BookOpen className="w-3 h-3" /> Teacher</span>;
      case "student":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1 w-fit"><GraduationCap className="w-3 h-3" /> Student</span>;
      case "parent":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1 w-fit"><Users className="w-3 h-3" /> Parent</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">User</span>;
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "active":
        return <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1"><CheckCircle className="w-3 h-3 text-emerald-600" /> Active</span>;
      case "pending":
        return <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1"><Clock className="w-3 h-3 text-amber-600" /> Pending Code</span>;
      case "suspended":
        return <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1"><AlertTriangle className="w-3 h-3 text-rose-600" /> Suspended</span>;
      case "disabled":
        return <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-slate-100 text-slate-600 border border-slate-200 flex items-center gap-1"><XCircle className="w-3 h-3 text-slate-500" /> Disabled</span>;
      default:
        return <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700">Active</span>;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 pb-16">
      {/* Top Banner & Control Header */}
      <div className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30 shadow-md">
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-gradient-to-tr from-purple-600 to-indigo-500 rounded-xl shadow-inner">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                {lang === "vi" ? "Bảng Quản Trị Hệ Thống F-Write" : "F-Write Admin Dashboard"}
                <span className="bg-purple-500/20 text-purple-300 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded border border-purple-500/30">
                  {lang === "vi" ? "Quyền Administrator" : "System Admin"}
                </span>
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                {lang === "vi" ? "Quản lý tài khoản, gán vai trò & phát hành mã truy cập người dùng" : "User account creation, role assignment & access code management"}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 ml-auto">
            {/* Switch to Teacher View Button */}
            {onSwitchToTeacherView && (
              <button
                onClick={onSwitchToTeacherView}
                className="px-3.5 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all shadow-sm flex items-center space-x-1.5 cursor-pointer border border-purple-400/30"
                title={lang === "vi" ? "Nhấp để chuyển trực tiếp sang Chế độ Giáo viên" : "Click to switch directly to Teacher Mode"}
              >
                <BookOpen className="w-4 h-4 text-purple-200" />
                <span>Admin Mode</span>
              </button>
            )}

            {/* Change Admin Password Button */}
            <button
              onClick={() => {
                setAdminPassError(null);
                setAdminPassSuccess(null);
                setAdminCurrentPassword("");
                setAdminNewPassword("");
                setAdminConfirmPassword("");
                setIsChangePasswordOpen(true);
              }}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 font-extrabold text-xs rounded-xl transition-all shadow-xs flex items-center space-x-1.5 cursor-pointer border border-slate-700"
              title={lang === "vi" ? "Đổi mật khẩu tài khoản Admin" : "Change Admin Password"}
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>{lang === "vi" ? "Đổi Mật Khẩu" : "Change Password"}</span>
            </button>

            <button
              onClick={fetchUsers}
              className="p-2 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer border border-slate-700"
              title="Refresh User Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            {onLogout && (
              <button
                onClick={onLogout}
                className="px-3.5 py-1.5 bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold rounded-lg transition-all shadow-xs cursor-pointer"
              >
                {lang === "vi" ? "Đăng Xuất" : "Log Out"}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Global Notifications */}
        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center justify-between shadow-xs animate-fadeIn">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="font-semibold">{error}</span>
            </div>
            <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700 text-xs font-bold cursor-pointer">Dismiss</button>
          </div>
        )}

        {successMessage && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center justify-between shadow-xs animate-fadeIn">
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-semibold">{successMessage}</span>
            </div>
            <button onClick={() => setSuccessMessage(null)} className="text-emerald-500 hover:text-emerald-700 text-xs font-bold cursor-pointer">Dismiss</button>
          </div>
        )}

        {/* Overview Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">{lang === "vi" ? "Tổng Tài Khoản" : "Total Users"}</span>
              <Users className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-2xl font-black text-slate-800">{totalUsers}</div>
            <p className="text-[10px] text-slate-400 mt-1 font-medium">{lang === "vi" ? "Tất cả tài khoản hệ thống" : "All system accounts"}</p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-purple-600 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Admin</span>
              <Shield className="w-4 h-4 text-purple-500" />
            </div>
            <div className="text-2xl font-black text-purple-900">{totalAdmins}</div>
            <p className="text-[10px] text-purple-600/80 mt-1 font-medium">{lang === "vi" ? "Quản trị viên hệ thống" : "System Administrators"}</p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-blue-600 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">{lang === "vi" ? "Giáo Viên" : "Teachers"}</span>
              <BookOpen className="w-4 h-4 text-blue-500" />
            </div>
            <div className="text-2xl font-black text-blue-900">{totalTeachers}</div>
            <p className="text-[10px] text-blue-600/80 mt-1 font-medium">{lang === "vi" ? "Tài khoản Giáo viên" : "Teacher accounts"}</p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-emerald-600 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">{lang === "vi" ? "Đã Kích Hoạt" : "Active"}</span>
              <UserCheck className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-black text-emerald-700">{activeCount}</div>
            <p className="text-[10px] text-emerald-600/80 mt-1 font-medium">{lang === "vi" ? "Đã xác thực & hoạt động" : "Activated accounts"}</p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex flex-col justify-between col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-amber-600 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">{lang === "vi" ? "Chờ Kích Hoạt" : "Pending Code"}</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-black text-amber-700">{pendingCount}</div>
            <p className="text-[10px] text-amber-600/80 mt-1 font-medium">{lang === "vi" ? "Chờ giáo viên nhập mã" : "Awaiting activation code"}</p>
          </div>
        </div>

        {/* Toolbar & Filters */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto flex-1">
            {/* Search input */}
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === "vi" ? "Tìm theo Tên, Email, Mã Truy Cập..." : "Search Name, Email, Code..."}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
              />
            </div>

            {/* Role filter */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="w-full sm:w-36 py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="all">{lang === "vi" ? "Tất cả Vai Trò" : "All Roles"}</option>
                <option value="admin">Admin</option>
                <option value="teacher">Teacher (Giáo viên)</option>
              </select>
            </div>

            {/* Status filter */}
            <div className="w-full sm:w-auto">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full sm:w-36 py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="all">{lang === "vi" ? "Tất cả Trạng Thái" : "All Statuses"}</option>
                <option value="active">{lang === "vi" ? "Đã Kích Hoạt" : "Active"}</option>
                <option value="pending">{lang === "vi" ? "Chờ Kích Hoạt (Code)" : "Pending Activation"}</option>
                <option value="disabled">{lang === "vi" ? "Đã Vô Hiệu Hóa" : "Disabled"}</option>
                <option value="suspended">{lang === "vi" ? "Đang Tạm Khóa" : "Suspended"}</option>
              </select>
            </div>
          </div>

          {/* Create User Button */}
          <button
            onClick={handleOpenCreateModal}
            className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-sm transition-all flex items-center justify-center space-x-2 shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{lang === "vi" ? "Tạo Tài Khoản Mới" : "Create New Account"}</span>
          </button>
        </div>

        {/* User Account List Table */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-600" />
              <span>{lang === "vi" ? "Danh Sách Người Dùng Hệ Thống" : "System User Accounts"}</span>
              <span className="text-xs font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                {filteredUsers.length} / {users.length}
              </span>
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                  <th className="py-3.5 px-6">{lang === "vi" ? "Người Dùng" : "User"}</th>
                  <th className="py-3.5 px-4">{lang === "vi" ? "Vai Trò (Role)" : "Assigned Role"}</th>
                  <th className="py-3.5 px-4">{lang === "vi" ? "Mã Truy Cập (Access Code)" : "Access Code"}</th>
                  <th className="py-3.5 px-4">{lang === "vi" ? "Trạng Thái" : "Status"}</th>
                  <th className="py-3.5 px-4 text-right">{lang === "vi" ? "Thao Tác" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400 font-medium">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-purple-500" />
                      <span>{lang === "vi" ? "Đang tải danh sách người dùng..." : "Loading user accounts..."}</span>
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400 font-medium">
                      <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      <p>{lang === "vi" ? "Không tìm thấy người dùng phù hợp." : "No matching user accounts found."}</p>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* User Info */}
                      <td className="py-3.5 px-6">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs uppercase">
                            {u.name ? u.name.substring(0, 2) : "FW"}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 text-xs truncate flex items-center space-x-1.5">
                              <span>{u.name || "Unnamed User"}</span>
                              {(u.role === "teacher" || !u.role) && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-black bg-purple-50 text-purple-700 border border-purple-200 shrink-0">
                                  {u.title || (u.gender === "male" ? "Mr." : "Ms./Mrs.")}
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                            {u.googleDriveConnected ? (
                              <div className="flex items-center gap-1 mt-0.5">
                                <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200 flex items-center gap-1 w-fit">
                                  <Cloud className="w-2.5 h-2.5 text-blue-600" />
                                  <span>Drive: {u.googleDriveEmail || u.email}</span>
                                </span>
                              </div>
                            ) : u.googleLinked ? (
                              <div className="flex items-center gap-1 mt-0.5">
                                <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200 flex items-center gap-1 w-fit">
                                  <Cloud className="w-2.5 h-2.5 text-slate-500" />
                                  <span>Google Account Connected</span>
                                </span>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </td>

                      {/* Assigned Role */}
                      <td className="py-3.5 px-4">
                        {getRoleBadge(u.role)}
                      </td>

                      {/* Access Code */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-2">
                          <code className="bg-slate-100 px-2.5 py-1 rounded-lg text-slate-800 font-mono text-[11px] font-extrabold tracking-wider border border-slate-200 select-all">
                            {u.accessCode || "N/A"}
                          </code>
                          <button
                            onClick={() => copyToClipboard(u.accessCode || "", u.id)}
                            className="p-1 text-slate-400 hover:text-purple-600 transition-colors cursor-pointer"
                            title="Copy Code"
                          >
                            {copiedCodeId === u.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {getStatusBadge(u.status)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => setResetConfirmUser(u)}
                            className="p-1.5 text-slate-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer"
                            title={lang === "vi" ? "Gửi Mật Khẩu Tạm Thời" : "Send Temporary Password"}
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleOpenEditModal(u)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title={lang === "vi" ? "Sửa Tài Khoản" : "Edit Account"}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {u.email !== "admin@example.com" && u.id !== currentUser.id && (
                            <button
                              onClick={() => handleOpenDeleteModal(u)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title={lang === "vi" ? "Xóa Thành Viên" : "Delete Member"}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create / Edit User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-md w-full p-6 space-y-5 animate-fadeIn relative">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-extrabold text-base text-slate-800 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-purple-600" />
                <span>
                  {editingUser
                    ? (lang === "vi" ? "Chỉnh Sửa Thông Tin Người Dùng" : "Edit User Account")
                    : (lang === "vi" ? "Tạo Tài Khoản Mới" : "Create New User Account")}
                </span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {generatedCodeResult ? (
              /* Success screen after account creation displaying Access Code prominently */
              <div className="space-y-4 py-2">
                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl text-center space-y-2">
                  <div className="w-10 h-10 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto shadow-xs">
                    <Check className="w-6 h-6" />
                  </div>
                  <h4 className="font-extrabold text-sm text-emerald-900">
                    {lang === "vi" ? "Tạo Tài Khoản Thành Công!" : "Account Created Successfully!"}
                  </h4>
                  <p className="text-xs text-emerald-700">
                    {lang === "vi" ? "Vui lòng cung cấp Mã Truy Cập này cho người dùng để kích hoạt đăng nhập lần đầu." : "Provide this Access Code to the user for their first login activation."}
                  </p>
                </div>

                <div className="bg-slate-900 text-white p-4 rounded-xl space-y-2 font-mono text-xs">
                  <div className="flex items-center justify-between text-slate-400 text-[10px] font-sans uppercase font-bold">
                    <span>Email:</span>
                    <span className="text-white font-mono">{generatedCodeResult.email}</span>
                  </div>
                  {generatedCodeResult.password && (
                    <div className="flex items-center justify-between text-slate-400 text-[10px] font-sans uppercase font-bold">
                      <span>Mật khẩu ban đầu:</span>
                      <span className="text-amber-300 font-mono font-bold">{generatedCodeResult.password}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-800">
                    <span className="block text-[10px] text-slate-400 font-sans uppercase font-bold mb-1">
                      Mã Truy Cập (User Access Code):
                    </span>
                    <div className="flex items-center justify-between bg-slate-800 px-3 py-2 rounded-lg border border-slate-700">
                      <span className="text-purple-400 font-black text-sm tracking-widest">{generatedCodeResult.accessCode}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(generatedCodeResult.accessCode, "created")}
                        className="px-2 py-1 bg-purple-600 hover:bg-purple-500 text-white font-sans text-[10px] font-bold rounded cursor-pointer flex items-center gap-1"
                      >
                        {copiedCodeId === "created" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedCodeId === "created" ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setGeneratedCodeResult(null);
                    setIsModalOpen(false);
                  }}
                  className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl cursor-pointer"
                >
                  {lang === "vi" ? "Hoàn Tất" : "Done"}
                </button>
              </div>
            ) : (
              /* User Form */
              <form onSubmit={handleSaveUser} className="space-y-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                    {lang === "vi" ? "Họ và Tên" : "Full Name"} *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Teacher Nguyen Van A"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                    {lang === "vi" ? "Email Đăng Nhập" : "Email Address"} *
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="user@school.edu"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                {!editingUser && (
                  <div>
                    <label className="block text-xs font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                      {lang === "vi" ? "Mật Khẩu Ban Đầu" : "Initial Password"} *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-purple-500 bg-slate-50"
                    />
                  </div>
                )}

                {formData.role === "teacher" && (
                  <div>
                    <label className="block text-xs font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                      {lang === "vi" ? "Danh xưng Giáo viên (Title) *" : "Teacher Title *"}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, title: "Mr." })}
                        className={`py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                          formData.title === "Mr."
                            ? "border-purple-600 bg-purple-50 text-purple-800 ring-2 ring-purple-500/20 shadow-xs"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${formData.title === "Mr." ? "bg-purple-600" : "bg-slate-300"}`} />
                        <span>Mr. ({lang === "vi" ? "Thầy" : "Male"})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, title: "Ms./Mrs." })}
                        className={`py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                          formData.title === "Ms./Mrs."
                            ? "border-purple-600 bg-purple-50 text-purple-800 ring-2 ring-purple-500/20 shadow-xs"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${formData.title === "Ms./Mrs." ? "bg-purple-600" : "bg-slate-300"}`} />
                        <span>Ms./Mrs. ({lang === "vi" ? "Cô" : "Female"})</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                      {lang === "vi" ? "Phân Quyền (Role)" : "Assign Role"}
                    </label>
                    <select
                      value={formData.role}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-extrabold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                    >
                      <option value="teacher">Teacher (Giáo viên)</option>
                      <option value="admin">System Admin</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-slate-600 uppercase tracking-wider mb-1">
                      {lang === "vi" ? "Trạng Thái" : "Account Status"}
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-extrabold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                    >
                      <option value="pending">{lang === "vi" ? "Chờ Kích Hoạt (Mã)" : "Pending Activation"}</option>
                      <option value="active">{lang === "vi" ? "Đã Kích Hoạt" : "Active"}</option>
                      <option value="suspended">{lang === "vi" ? "Tạm Khóa" : "Suspended"}</option>
                      <option value="disabled">{lang === "vi" ? "Vô Hiệu Hóa" : "Disabled"}</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs rounded-xl cursor-pointer"
                  >
                    {lang === "vi" ? "Hủy Bỏ" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer"
                  >
                    {editingUser ? (lang === "vi" ? "Lưu Thay Đổi" : "Save Changes") : (lang === "vi" ? "Tạo Tài Khoản" : "Create Account")}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Password Reset Confirmation Modal */}
      {resetConfirmUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center space-x-2 text-purple-600 font-extrabold text-base">
              <Key className="w-5 h-5" />
              <span>{lang === "vi" ? "Đặt Lại Mật Khẩu Tạm Thời" : "Reset Password"}</span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === "vi"
                ? `Bạn có chắc chắn muốn đặt lại mật khẩu cho người dùng "${resetConfirmUser.name}" (${resetConfirmUser.email})?`
                : `Are you sure you want to reset the password for "${resetConfirmUser.name}" (${resetConfirmUser.email})?`}
            </p>

            <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-xs text-purple-900 leading-relaxed">
              {lang === "vi"
                ? "Mật khẩu tạm thời sẽ được tạo tự động và gửi trực tiếp tới email của người dùng. Người dùng sẽ phải đổi mật khẩu khi đăng nhập."
                : "A new temporary password will be generated and sent directly to the user's registered email address. The user will be required to change it upon next login."}
            </div>

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setResetConfirmUser(null)}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 font-extrabold text-xs rounded-xl cursor-pointer"
              >
                {lang === "vi" ? "Hủy" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleConfirmResetPassword}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs rounded-xl shadow-sm cursor-pointer flex items-center space-x-1.5"
              >
                <Key className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? "Gửi Mật Khẩu Tạm" : "Send Temporary Password"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Member Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-md w-full p-6 space-y-4 animate-fadeIn">
            <div className="flex items-center space-x-3 text-rose-600 font-extrabold text-base border-b border-slate-100 pb-3">
              <div className="p-2 bg-rose-100 rounded-xl shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-slate-800 font-extrabold text-base leading-tight">
                  {lang === "vi" ? "Xóa Thành Viên" : "Delete Member"}
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  {deleteTarget.user.name || deleteTarget.user.email}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-bold text-slate-800">
                {lang === "vi" ? "Bạn có chắc chắn muốn xóa tài khoản này không?" : "Are you sure you want to delete this account?"}
              </p>
              <p className="text-xs text-rose-600 font-semibold bg-rose-50 p-2.5 rounded-lg border border-rose-100">
                {lang === "vi" ? "Hành động này không thể hoàn tác." : "This action cannot be undone."}
              </p>
            </div>

            {deleteTarget.checkingData ? (
              <div className="flex items-center space-x-2 text-xs text-slate-500 py-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-purple-600" />
                <span>{lang === "vi" ? "Đang kiểm tra dữ liệu tài khoản..." : "Checking associated account data..."}</span>
              </div>
            ) : deleteTarget.hasData ? (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3.5 rounded-xl text-xs space-y-1 font-medium">
                <div className="flex items-start space-x-2 font-bold text-amber-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                  <span>
                    {lang === "vi"
                      ? "Tài khoản này có dữ liệu liên quan. Vui lòng xác nhận bạn muốn xóa người dùng này."
                      : "This account has associated data. Please confirm whether you want to delete this user."}
                  </span>
                </div>
                {deleteTarget.dataSummary && (
                  <p className="text-[11px] text-amber-800/80 pl-6 pt-1">
                    {lang === "vi"
                      ? `Dữ liệu liên quan bao gồm: ${deleteTarget.dataSummary.classCount} lớp học, ${deleteTarget.dataSummary.essayCount} bài viết, ${deleteTarget.dataSummary.studentCount} hồ sơ học sinh.`
                      : `Associated data includes: ${deleteTarget.dataSummary.classCount} classes, ${deleteTarget.dataSummary.essayCount} essays, ${deleteTarget.dataSummary.studentCount} student records.`}
                  </p>
                )}
              </div>
            ) : null}

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="px-4 py-2 border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs rounded-xl cursor-pointer"
              >
                {lang === "vi" ? "Hủy Bỏ" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer flex items-center space-x-1.5 disabled:opacity-50"
              >
                {isDeleting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{lang === "vi" ? "Xóa" : "Delete"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Change Password Modal */}
      {isChangePasswordOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-fadeIn space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-purple-100 rounded-xl text-purple-700">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-800">
                    {lang === "vi" ? "Đổi Mật Khẩu Admin" : "Change Admin Password"}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {currentUser.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsChangePasswordOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <UserX className="w-4 h-4" />
              </button>
            </div>

            {adminPassError && (
              <div className="p-3 bg-rose-50 border-l-4 border-rose-500 rounded-lg text-rose-700 text-xs font-semibold">
                {adminPassError}
              </div>
            )}

            {adminPassSuccess && (
              <div className="p-3 bg-emerald-50 border-l-4 border-emerald-500 rounded-lg text-emerald-800 text-xs font-semibold">
                {adminPassSuccess}
              </div>
            )}

            <form onSubmit={handleAdminChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Mật Khẩu Hiện Tại" : "Current Password"}
                </label>
                <input
                  type="password"
                  value={adminCurrentPassword}
                  onChange={(e) => setAdminCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Mật Khẩu Mới (ít nhất 6 ký tự)" : "New Password (min 6 characters)"}
                </label>
                <input
                  type="password"
                  value={adminNewPassword}
                  onChange={(e) => setAdminNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Xác Nhận Mật Khẩu Mới" : "Confirm New Password"}
                </label>
                <input
                  type="password"
                  value={adminConfirmPassword}
                  onChange={(e) => setAdminConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end space-x-2.5">
                <button
                  type="button"
                  onClick={() => setIsChangePasswordOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs rounded-xl cursor-pointer"
                >
                  {lang === "vi" ? "Hủy" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingPassword}
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer flex items-center space-x-1.5 disabled:opacity-50"
                >
                  {isUpdatingPassword && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{lang === "vi" ? "Lưu Mật Khẩu" : "Save Password"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Validation Reminder Modal */}
      <ValidationReminderModal
        isOpen={validationModal.isOpen}
        onClose={() => setValidationModal((prev) => ({ ...prev, isOpen: false }))}
        title={validationModal.title}
        message={validationModal.message}
        missingFields={validationModal.missingFields}
        lang={lang}
      />
    </div>
  );
}
