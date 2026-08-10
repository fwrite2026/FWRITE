import React, { useState } from "react";
import { KeyRound, Lock, Eye, EyeOff, ShieldCheck, LogOut } from "lucide-react";
import { translations, Language } from "../translations";
import { User } from "../types";
import KienSangLogo from "./KienSangLogo";
import { ValidationReminderModal } from "./ValidationReminderModal";

interface ForcePasswordChangeModalProps {
  user: User;
  token: string;
  lang?: Language;
  theme?: "green" | "purple" | "orange" | "blue";
  onSuccess: (updatedUser: User) => void;
  onLogout: () => void;
}

export default function ForcePasswordChangeModal({
  user,
  token,
  lang = "en",
  theme = "green",
  onSuccess,
  onLogout
}: ForcePasswordChangeModalProps) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [validationModal, setValidationModal] = useState<{
    isOpen: boolean;
    title?: string;
    message?: string;
    missingFields?: string[];
  }>({ isOpen: false });

  const t = translations[lang];

  const themeColors = {
    green: {
      bgGradient: "from-emerald-600 to-teal-700",
      btn: "bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500",
      ring: "focus:ring-emerald-500",
      accentText: "text-emerald-600"
    },
    purple: {
      bgGradient: "from-violet-600 to-purple-800",
      btn: "bg-violet-600 hover:bg-violet-700 focus:ring-violet-500",
      ring: "focus:ring-violet-500",
      accentText: "text-violet-600"
    },
    orange: {
      bgGradient: "from-orange-600 to-amber-700",
      btn: "bg-orange-600 hover:bg-orange-700 focus:ring-orange-500",
      ring: "focus:ring-orange-500",
      accentText: "text-orange-600"
    },
    blue: {
      bgGradient: "from-blue-600 to-sky-700",
      btn: "bg-blue-600 hover:bg-blue-700 focus:ring-blue-500",
      ring: "focus:ring-blue-500",
      accentText: "text-blue-600"
    }
  }[theme];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const missing: string[] = [];
    if (!newPassword) missing.push(lang === "vi" ? "Mật khẩu mới" : "New Password");
    if (!confirmPassword) missing.push(lang === "vi" ? "Xác nhận mật khẩu" : "Confirm Password");

    if (missing.length > 0) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Thiếu mật khẩu mới" : "Missing Password Fields",
        message: lang === "vi" ? "Vui lòng nhập đầy đủ mật khẩu mới và mật khẩu xác nhận:" : "Please fill in all password fields below:",
        missingFields: missing,
      });
      return;
    }

    if (newPassword.length < 6) {
      setError(lang === "vi" ? "Mật khẩu mới phải có ít nhất 6 ký tự." : "New password must be at least 6 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(lang === "vi" ? "Mật khẩu xác nhận không trùng khớp." : "New passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/force-change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ newPassword }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to update password.");
      }

      onSuccess(data.user || { ...user, mustChangePassword: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-md w-full overflow-hidden flex flex-col">
        {/* Header */}
        <div className={`bg-gradient-to-r ${themeColors.bgGradient} px-6 py-6 text-white text-center relative flex flex-col items-center justify-center`}>
          <div className="bg-white/10 p-2.5 rounded-2xl backdrop-blur-md mb-2">
            <KeyRound className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-xl font-black tracking-tight">
            {t.createNewPasswordTitle || "Create New Password"}
          </h2>
          <p className="text-teal-100 text-xs mt-1 text-center font-medium leading-relaxed max-w-xs">
            {t.createNewPasswordSub || "For security reasons, since you logged in using a temporary password, you must create a new password before continuing."}
          </p>
        </div>

        <div className="p-6 md:p-8 space-y-6">
          {error && (
            <div className="p-4 bg-red-50 border-l-4 border-red-500 rounded-xl text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                {t.newPassword || "New Password"}
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                  <Lock className="h-4 w-4" />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`block w-full pl-10 pr-10 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 ${themeColors.ring} focus:border-transparent text-sm text-slate-800 transition-colors`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                {t.confirmNewPassword || "Confirm New Password"}
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`block w-full pl-10 pr-10 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 ${themeColors.ring} focus:border-transparent text-sm text-slate-800 transition-colors`}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 px-4 ${themeColors.btn} text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-md transition-colors focus:outline-none focus:ring-2 cursor-pointer flex items-center justify-center space-x-2`}
            >
              {loading ? (
                <span>{lang === "vi" ? "Đang cập nhật..." : "Updating Password..."}</span>
              ) : (
                <span>{t.updatePasswordBtn || "Update Password"}</span>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 flex justify-center">
            <button
              type="button"
              onClick={onLogout}
              className="text-slate-400 hover:text-slate-600 text-xs font-bold flex items-center space-x-1.5 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Đăng xuất tài khoản" : "Log out"}</span>
            </button>
          </div>
        </div>
      </div>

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
