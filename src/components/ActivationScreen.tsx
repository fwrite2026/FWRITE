import React, { useState } from "react";
import { KeyRound, ShieldCheck, LogOut, ArrowRight, AlertCircle, Sparkles } from "lucide-react";
import KienSangLogo from "./KienSangLogo";
import { Language } from "../translations";
import { User } from "../types";

interface ActivationScreenProps {
  user: User;
  token: string;
  lang?: Language;
  theme?: "green" | "purple" | "orange" | "blue";
  onActivationSuccess: (updatedUser: User) => void;
  onLogout: () => void;
}

export default function ActivationScreen({
  user,
  token,
  lang = "en",
  theme = "green",
  onActivationSuccess,
  onLogout
}: ActivationScreenProps) {
  const [accessCode, setAccessCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const themeColors = {
    green: {
      btn: "bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500",
      ring: "focus:ring-emerald-500",
      accent: "text-emerald-600",
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200"
    },
    purple: {
      btn: "bg-violet-600 hover:bg-violet-700 focus:ring-violet-500",
      ring: "focus:ring-violet-500",
      accent: "text-violet-600",
      badge: "bg-violet-50 text-violet-700 border-violet-200"
    },
    orange: {
      btn: "bg-orange-600 hover:bg-orange-700 focus:ring-orange-500",
      ring: "focus:ring-orange-500",
      accent: "text-orange-600",
      badge: "bg-orange-50 text-orange-700 border-orange-200"
    },
    blue: {
      btn: "bg-blue-600 hover:bg-blue-700 focus:ring-blue-500",
      ring: "focus:ring-blue-500",
      accent: "text-blue-600",
      badge: "bg-blue-50 text-blue-700 border-blue-200"
    }
  }[theme];

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!accessCode.trim()) {
      setError(
        lang === "vi"
          ? "Vui lòng nhập mã truy cập của bạn."
          : "Please enter your access code."
      );
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/activate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ accessCode: accessCode.trim() })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.error ||
            (lang === "vi"
              ? "Mã truy cập không hợp lệ. Vui lòng kiểm tra lại."
              : "Invalid access code. Please check and try again.")
        );
      }

      onActivationSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Activation failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans relative overflow-hidden">
      {/* Background Decorative Element */}
      <div className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 bg-emerald-100/50 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-96 h-96 bg-indigo-100/50 rounded-full blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="flex justify-center mb-4">
          <KienSangLogo size={52} showText={true} lang={lang} theme={theme} />
        </div>

        <div className="text-center space-y-1">
          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-800 border border-amber-200 uppercase tracking-wider mb-2">
            <KeyRound className="w-3.5 h-3.5 text-amber-600" />
            <span>{lang === "vi" ? "Yêu Cầu Kích Hoạt Tài Khoản" : "Account Activation Required"}</span>
          </div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">
            {lang === "vi" ? "Kích Hoạt Tài Khoản Của Bạn" : "Activate Your Account"}
          </h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto font-medium">
            {lang === "vi"
              ? "Vui lòng nhập mã truy cập do quản trị viên cung cấp để kích hoạt tài khoản của bạn."
              : "Please enter the access code provided by your administrator to activate your account."}
          </p>
        </div>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4">
        <div className="bg-white py-8 px-6 shadow-xl rounded-2xl border border-slate-200/80 space-y-6">
          {/* User Badge */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-emerald-600 to-indigo-600 text-white font-black text-xs flex items-center justify-center shrink-0 uppercase">
              {user.name ? user.name.substring(0, 2) : "FW"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-xs text-slate-800 truncate">{user.name || "User"}</p>
              <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">
              Pending
            </span>
          </div>

          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-medium flex items-start space-x-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleActivate} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                {lang === "vi" ? "Mã Truy Cập (Access Code)" : "Access Code"}
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                  <KeyRound className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  required
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                  placeholder={lang === "vi" ? "Ví dụ: FW-TEACHER-2026-X892K5" : "e.g. FW-TEACHER-2026-X892K5"}
                  className={`block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 ${themeColors.ring} text-sm font-mono uppercase tracking-wider text-slate-800 font-bold bg-slate-50/50 focus:bg-white transition-all`}
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
                {lang === "vi"
                  ? "💡 Bạn chỉ cần nhập mã này một lần duy nhất. Sau khi kích hoạt thành công, các lần đăng nhập sau sẽ tự động vào hệ thống."
                  : "💡 You only need to enter this code once. After activation, future logins will proceed directly."}
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 px-4 ${themeColors.btn} text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center space-x-2`}
            >
              {loading ? (
                <span>{lang === "vi" ? "Đang kích hoạt..." : "Activating..."}</span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>{lang === "vi" ? "Kích Hoạt Tài Khoản" : "Activate Account"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
            <span>{lang === "vi" ? "Đăng nhập bằng tài khoản khác?" : "Wrong account?"}</span>
            <button
              onClick={onLogout}
              className="text-rose-600 hover:text-rose-700 font-bold flex items-center space-x-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Đăng xuất" : "Log Out"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
