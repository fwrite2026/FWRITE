import React, { useState } from "react";
import { User as UserType } from "../types";
import { Language } from "../translations";
import { User, School, BookOpen, Lock, ShieldCheck, CheckCircle2, ArrowRight, Sparkles, Eye, EyeOff } from "lucide-react";
import { ValidationReminderModal } from "./ValidationReminderModal";

interface FirstTimeTeacherSetupModalProps {
  user: UserType;
  token: string;
  lang?: Language;
  theme?: "green" | "purple" | "orange" | "blue";
  onComplete: (updatedUser: UserType) => void;
  onClose: () => void;
}

export default function FirstTimeTeacherSetupModal({
  user,
  token,
  lang = "vi",
  theme = "green",
  onComplete,
  onClose,
}: FirstTimeTeacherSetupModalProps) {
  const [name, setName] = useState(user.name || "");
  const [title, setTitle] = useState<"Mr." | "Ms./Mrs.">(
    user.title || (user.gender === "male" ? "Mr." : "Ms./Mrs.")
  );
  const [school, setSchool] = useState(user.school || "");
  const [userClass, setUserClass] = useState(user.userClass || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationModal, setValidationModal] = useState<{
    isOpen: boolean;
    title?: string;
    message?: string;
    missingFields?: string[];
  }>({ isOpen: false });

  const themeColors = {
    green: {
      btn: "bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500",
      accent: "text-emerald-600",
      badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
      ring: "focus:ring-emerald-500",
    },
    purple: {
      btn: "bg-violet-600 hover:bg-violet-700 focus:ring-violet-500",
      accent: "text-violet-600",
      badge: "bg-violet-50 text-violet-800 border-violet-200",
      ring: "focus:ring-violet-500",
    },
    orange: {
      btn: "bg-orange-600 hover:bg-orange-700 focus:ring-orange-500",
      accent: "text-orange-600",
      badge: "bg-orange-50 text-orange-800 border-orange-200",
      ring: "focus:ring-orange-500",
    },
    blue: {
      btn: "bg-blue-600 hover:bg-blue-700 focus:ring-blue-500",
      accent: "text-blue-600",
      badge: "bg-blue-50 text-blue-800 border-blue-200",
      ring: "focus:ring-blue-500",
    },
  }[theme];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Thiếu họ và tên giáo viên" : "Missing Teacher Name",
        message: lang === "vi" ? "Vui lòng hoàn thiện các trường thông tin bắt buộc dưới đây:" : "Please complete all required fields below:",
        missingFields: [lang === "vi" ? "Họ và tên giáo viên" : "Teacher Full Name"],
      });
      return;
    }

    if (newPassword && newPassword.length < 6) {
      setError(
        lang === "vi"
          ? "Mật khẩu mới phải có ít nhất 6 ký tự."
          : "New password must be at least 6 characters long."
      );
      return;
    }

    if (newPassword && newPassword !== confirmPassword) {
      setError(
        lang === "vi"
          ? "Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại."
          : "Password confirmation does not match."
      );
      return;
    }

    setLoading(true);

    try {
      // 1. Update Teacher Profile
      const profileRes = await fetch("/api/auth/me", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          title,
          school: school.trim(),
          userClass: userClass.trim(),
          gender: title === "Mr." ? "male" : "female",
        }),
      });

      const profileData = await profileRes.json();
      if (!profileRes.ok) {
        throw new Error(profileData.error || "Failed to update profile.");
      }

      let updatedUser = profileData.user;

      // 2. Update Password if provided
      if (newPassword) {
        const passRes = await fetch("/api/auth/force-change-password", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ newPassword }),
        });

        const passData = await passRes.json();
        if (!passRes.ok) {
          throw new Error(passData.error || "Failed to update password.");
        }
        if (passData.user) {
          updatedUser = passData.user;
        }
      }

      onComplete(updatedUser);
    } catch (err: any) {
      setError(err instanceof Error ? err.message : "Error saving setup.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 w-full max-w-lg overflow-hidden relative my-8">
        {/* Header decoration */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700 p-6 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 translate-x-4 -translate-y-4 w-32 h-32 bg-white/10 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-center space-x-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/20 text-white border border-white/30 backdrop-blur-md flex items-center space-x-1">
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>{lang === "vi" ? "Đăng nhập lần đầu" : "First-Time Setup"}</span>
            </span>
          </div>
          <h3 className="text-xl font-black tracking-tight flex items-center space-x-2">
            <span>{lang === "vi" ? "Cập Nhật Hồ Sơ Giáo Viên" : "Complete Teacher Profile"}</span>
          </h3>
          <p className="text-xs text-emerald-100/90 mt-1 leading-relaxed">
            {lang === "vi"
              ? "Chào mừng bạn! Vui lòng cập nhật thông tin cá nhân và cài đặt mật khẩu để dễ dàng đăng nhập sau này."
              : "Welcome! Please verify your profile details and set a password for convenient future logins."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Section 1: Teacher Profile Details */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
              <User className="w-4 h-4 text-emerald-600" />
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
                {lang === "vi" ? "1. Thông tin Giáo viên" : "1. Teacher Information"}
              </h4>
            </div>

            {/* Honorific / Title Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                {lang === "vi" ? "Danh xưng" : "Title / Honorific"} *
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTitle("Mr.")}
                  className={`py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                    title === "Mr."
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20 shadow-xs"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${title === "Mr." ? "bg-emerald-500" : "bg-slate-300"}`} />
                  <span>Mr. ({lang === "vi" ? "Thầy" : "Male Teacher"})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTitle("Ms./Mrs.")}
                  className={`py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                    title === "Ms./Mrs."
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20 shadow-xs"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${title === "Ms./Mrs." ? "bg-emerald-500" : "bg-slate-300"}`} />
                  <span>Ms./Mrs. ({lang === "vi" ? "Cô" : "Female Teacher"})</span>
                </button>
              </div>
            </div>

            {/* Teacher Name */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                {lang === "vi" ? "Họ và Tên" : "Full Name"} *
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                  <User className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={lang === "vi" ? "Ví dụ: Nguyễn Văn A" : "e.g. John Smith"}
                  className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-semibold text-slate-800"
                />
              </div>
            </div>

            {/* School / Center */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  {lang === "vi" ? "Trường / Trung tâm" : "School / Center"}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                    <School className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    value={school}
                    onChange={(e) => setSchool(e.target.value)}
                    placeholder={lang === "vi" ? "THPT Chuyên..." : "e.g. Lincoln High"}
                    className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs text-slate-800"
                  />
                </div>
              </div>

              {/* Class / Grade Level */}
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  {lang === "vi" ? "Khối / Lớp Phụ trách" : "Grade / Class"}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                    <BookOpen className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    value={userClass}
                    onChange={(e) => setUserClass(e.target.value)}
                    placeholder={lang === "vi" ? "Ví dụ: Lớp 10A1, IELTS 6.5" : "e.g. Grade 10"}
                    className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs text-slate-800"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Password Setup (Optional/Recommended) */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
              <Lock className="w-4 h-4 text-emerald-600" />
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
                {lang === "vi" ? "2. Thiết lập Mật khẩu Đăng nhập" : "2. Security & Password Setup"}
              </h4>
              <span className="text-[10px] text-slate-400 font-normal">
                ({lang === "vi" ? "Tùy chọn" : "Optional"})
              </span>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              {lang === "vi"
                ? "💡 Đặt mật khẩu giúp bạn có thể đăng nhập trực tiếp bằng Email & Mật khẩu bên cạnh Google Sign-In."
                : "💡 Setting a password allows you to log in directly using Email & Password in addition to Google."}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  {lang === "vi" ? "Mật khẩu mới" : "New Password"}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="block w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  {lang === "vi" ? "Xác nhận Mật khẩu" : "Confirm Password"}
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-slate-500 hover:text-slate-700 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              {lang === "vi" ? "Bỏ qua" : "Skip"}
            </button>

            <button
              type="submit"
              disabled={loading}
              className={`py-2.5 px-6 ${themeColors.btn} text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer flex items-center space-x-2`}
            >
              {loading ? (
                <span>{lang === "vi" ? "Đang lưu..." : "Saving..."}</span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>{lang === "vi" ? "Lưu thông tin & Bắt đầu" : "Save & Continue"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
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
