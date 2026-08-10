import React, { useState } from "react";
import { BookOpen, Lock, Mail, User, Eye, EyeOff, KeyRound, ShieldAlert, Copy, Check } from "lucide-react";
import { translations, Language } from "../translations";
import KienSangLogo from "./KienSangLogo";
import { googleSignIn } from "../utils/firebaseAuth";
import { ValidationReminderModal } from "./ValidationReminderModal";

interface AuthScreenProps {
  onAuthSuccess: (token: string, user: { id: string; email: string; name: string; role?: 'admin' | 'teacher' | 'parent' | 'student'; status?: string; accessCode?: string; title?: 'Mr.' | 'Ms./Mrs.' }) => void;
  lang?: Language;
  onLangChange?: (lang: Language) => void;
  theme?: "green" | "purple" | "orange" | "blue";
  onThemeChange?: (theme: "green" | "purple" | "orange" | "blue") => void;
}

export default function AuthScreen({
  onAuthSuccess,
  lang = "en",
  onLangChange,
  theme = "green",
  onThemeChange
}: AuthScreenProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [name, setName] = useState("");
  const [title, setTitle] = useState<"Mr." | "Ms./Mrs.">("Mr.");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [requiresCodeInput, setRequiresCodeInput] = useState(false);

  // Forgot password states
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copySuccessNotice, setCopySuccessNotice] = useState<string | null>(null);
  const [validationModal, setValidationModal] = useState<{
    isOpen: boolean;
    title?: string;
    message?: string;
    missingFields?: string[];
  }>({ isOpen: false });

  const handleCopyTempPassword = async () => {
    if (!tempPassword) return;
    try {
      await navigator.clipboard.writeText(tempPassword.trim());
      setCopySuccessNotice(lang === "vi" ? "Đã sao chép!" : "Copied!");
      setTimeout(() => setCopySuccessNotice(null), 3000);
    } catch {
      setCopySuccessNotice(lang === "vi" ? "Nhấn Ctrl+C để sao chép" : "Press Ctrl+C to copy");
    }
  };

  const t = translations[lang];

  const themeColors = {
    green: {
      bgGradient: "from-emerald-600 to-teal-700",
      text: "text-emerald-600 hover:text-emerald-700",
      btn: "bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500",
      ring: "focus:ring-emerald-500"
    },
    purple: {
      bgGradient: "from-violet-600 to-purple-800",
      text: "text-violet-600 hover:text-violet-700",
      btn: "bg-violet-600 hover:bg-violet-700 focus:ring-violet-500",
      ring: "focus:ring-violet-500"
    },
    orange: {
      bgGradient: "from-orange-600 to-amber-700",
      text: "text-orange-600 hover:text-orange-700",
      btn: "bg-orange-600 hover:bg-orange-700 focus:ring-orange-500",
      ring: "focus:ring-orange-500"
    },
    blue: {
      bgGradient: "from-blue-600 to-sky-700",
      text: "text-blue-600 hover:text-blue-700",
      btn: "bg-blue-600 hover:bg-blue-700 focus:ring-blue-500",
      ring: "focus:ring-blue-500"
    }
  }[theme];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const missing: string[] = [];
    if (!isLogin && !name.trim()) missing.push(lang === "vi" ? "Họ và tên" : "Full Name");
    if (!email.trim()) missing.push("Email");
    if (!password) missing.push(lang === "vi" ? "Mật khẩu" : "Password");

    if (missing.length > 0) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Thiếu thông tin bắt buộc" : "Missing Required Information",
        message: lang === "vi" ? "Vui lòng nhập đầy đủ các trường thông tin bắt buộc dưới đây:" : "Please complete all required fields below:",
        missingFields: missing,
      });
      return;
    }

    setLoading(true);

    try {
      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
      const payload = isLogin
        ? { email, password }
        : { email, password, name, title };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "An error occurred during authentication.");
      }

      onAuthSuccess(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await googleSignIn();
      if (!result) return;

      const { user } = result;
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: user.email,
          name: user.displayName,
          profilePicture: user.photoURL,
          accessCode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "An error occurred during Google authentication.");
      }

      onAuthSuccess(data.token, data.user);
    } catch (err: any) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const errCode = err?.code || "";
      if (
        errCode === "auth/popup-closed-by-user" ||
        errCode === "auth/cancelled-popup-request" ||
        errMsg.includes("popup-closed-by-user") ||
        errMsg.includes("cancelled-popup-request")
      ) {
        const isIframe = window.self !== window.top;
        if (isIframe) {
          setError(
            lang === "vi"
              ? "Cửa sổ đăng nhập Google đã bị đóng hoặc bị chặn bởi trình duyệt (Preview Frame). Vui lòng dùng Đăng nhập bằng Email/Mật khẩu bên dưới, hoặc nhấp 'Mở trong tab mới' ở góc trên bên phải để dùng Google Sign-In."
              : "The Google Sign-In popup was closed or blocked in the preview frame. Please log in with Email & Password below, or click 'Open in New Tab' to sign in with Google."
          );
        } else {
          setError(
            lang === "vi"
              ? "Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất. Vui lòng thử lại hoặc đăng nhập bằng Email/Mật khẩu."
              : "The Google Sign-In popup was closed before completing. Please try again or use Email & Password."
          );
        }
      } else {
        setError(errMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetSuccess(null);
    setTempPassword(null);

    if (!resetEmail.trim()) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Thiếu email khôi phục" : "Missing Email Address",
        message: lang === "vi" ? "Vui lòng nhập địa chỉ email của bạn để khôi phục mật khẩu:" : "Please enter your email address to reset password:",
        missingFields: ["Email"],
      });
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resetEmail }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || (lang === "vi" ? t.emailSendError : "Failed to request password reset."));
      }

      if (data.isGoogleOnly) {
        setResetSuccess(data.message || (lang === "vi" ? "Tài khoản của bạn được tạo qua Google Sign-In. Vui lòng sử dụng Đăng nhập bằng Google." : "This account uses Google Sign-In. Please log in with Google."));
      } else if (data.simulated && data.tempPassword) {
        setTempPassword(data.tempPassword);
        setResetSuccess(t.smtpNotConfiguredNotice || "SMTP is not configured. Your temporary password is shown below.");
      } else {
        setResetSuccess(data.message || t.smtpEmailSentNotice || "Temporary password sent successfully. Please check your inbox.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : (lang === "vi" ? t.emailSendError : "Connection failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-between px-4 py-12 relative">
      <div className="flex-1 flex items-center justify-center w-full py-6">
      {/* Floating Personalization Widget at top-right */}
      {onLangChange && onThemeChange && (
        <div className="absolute top-4 right-4 flex items-center space-x-3 bg-white/90 backdrop-blur border border-slate-200 rounded-xl px-3 py-1.5 shadow-sm z-50">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">LANG:</span>
          <select
            value={lang}
            onChange={(e) => onLangChange(e.target.value as Language)}
            className="text-xs font-bold text-slate-700 bg-transparent focus:outline-none cursor-pointer border-none p-0 pr-1"
          >
            <option value="en">EN</option>
            <option value="vi">VI</option>
          </select>
          
          <div className="h-4 w-px bg-slate-200" />
          
          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => onThemeChange("green")}
              className={`w-3.5 h-3.5 rounded-full bg-emerald-500 border ${theme === "green" ? "ring-2 ring-emerald-500 ring-offset-1 border-white scale-110" : "border-transparent"} transition-all cursor-pointer`}
              title="Forest Green"
            />
            <button
              onClick={() => onThemeChange("purple")}
              className={`w-3.5 h-3.5 rounded-full bg-violet-500 border ${theme === "purple" ? "ring-2 ring-violet-500 ring-offset-1 border-white scale-110" : "border-transparent"} transition-all cursor-pointer`}
              title="Royal Purple"
            />
            <button
              onClick={() => onThemeChange("orange")}
              className={`w-3.5 h-3.5 rounded-full bg-orange-500 border ${theme === "orange" ? "ring-2 ring-orange-500 ring-offset-1 border-white scale-110" : "border-transparent"} transition-all cursor-pointer`}
              title="Vibrant Orange"
            />
            <button
              onClick={() => onThemeChange("blue")}
              className={`w-3.5 h-3.5 rounded-full bg-blue-500 border ${theme === "blue" ? "ring-2 ring-blue-500 ring-offset-1 border-white scale-110" : "border-transparent"} transition-all cursor-pointer`}
              title="Ocean Blue"
            />
          </div>
        </div>
      )}

      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden">
        {/* Header decoration */}
        <div className={`bg-gradient-to-r ${themeColors.bgGradient} px-6 py-8 text-white text-center relative flex flex-col items-center justify-center`}>
          <div className="bg-white/10 p-2 rounded-2xl backdrop-blur-md mb-2">
            <KienSangLogo size={48} theme={theme} showText={false} lang={lang} />
          </div>
          <h2 className="text-2xl font-black tracking-tight">{t.appName}</h2>
          <p className="text-teal-100 text-xs mt-1 text-center font-medium leading-relaxed max-w-xs">
            {t.welcomeSub}
          </p>
        </div>

        <div className="p-6 md:p-8">
          {isForgotPassword ? (
            <div>
              <h3 className="text-base font-black text-slate-800 tracking-tight text-center mb-1">
                {t.forgotPasswordTitle || "Forgot Password"}
              </h3>
              <p className="text-xs text-slate-500 text-center mb-6 leading-relaxed">
                {t.forgotPasswordSub || "Enter the email address associated with your F-WRITE account. We will send a temporary password to this email address."}
              </p>

              {error && (
                <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-xl text-red-700 text-xs font-semibold">
                  {error}
                </div>
              )}

              {resetSuccess && (
                <div className="mb-6 p-4 bg-emerald-50 border-l-4 border-emerald-500 rounded-xl text-emerald-800 text-xs font-semibold space-y-3">
                  <div>
                    <p className="font-extrabold text-sm text-emerald-950">
                      {tempPassword
                        ? (lang === "vi" ? "Đã tạo mật khẩu tạm thời" : "Temporary Password Generated")
                        : (lang === "vi" ? "Đã gửi mật khẩu tạm thời" : "Temporary Password Sent")}
                    </p>
                    <p className="text-emerald-800 leading-relaxed mt-0.5">{resetSuccess}</p>
                  </div>

                  {tempPassword && (
                    <div className="space-y-2 pt-2 border-t border-emerald-200">
                      <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                        {lang === "vi" ? "Mật khẩu tạm thời của bạn:" : "Your Temporary Password:"}
                      </label>
                      <div className="flex items-center space-x-2">
                        <input
                          type="text"
                          readOnly
                          value={tempPassword}
                          onClick={(e) => (e.target as HTMLInputElement).select()}
                          className="w-full bg-slate-900 text-teal-300 font-mono text-base font-extrabold px-3 py-2 rounded-xl border border-slate-800 select-all focus:outline-none focus:ring-2 focus:ring-teal-500 tracking-wider"
                        />
                        <button
                          type="button"
                          onClick={handleCopyTempPassword}
                          className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 active:bg-teal-800 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center space-x-1.5 shrink-0"
                          title={lang === "vi" ? "Sao chép mật khẩu" : "Copy Password"}
                        >
                          {copySuccessNotice ? <Check className="w-4 h-4 text-teal-200" /> : <Copy className="w-4 h-4" />}
                          <span>{copySuccessNotice ? copySuccessNotice : (lang === "vi" ? "Sao chép" : "Copy")}</span>
                        </button>
                      </div>
                      <p className="text-[11px] font-bold text-emerald-700">
                        {lang === "vi"
                          ? "✓ Hãy dùng mật khẩu này để đăng nhập. Bạn sẽ được tự động chuyển hướng đến màn hình tạo mật khẩu mới."
                          : "✓ Use this password to log in. You will be automatically prompted to create a new password."}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    {t.emailAddress}
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                      <Mail className="h-4 w-4" />
                    </span>
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="user@school.edu"
                      className={`block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 ${themeColors.ring} focus:border-transparent text-sm text-slate-800 transition-colors`}
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full py-2.5 px-4 ${themeColors.btn} text-white font-bold text-xs uppercase tracking-wider rounded-lg shadow-sm transition-colors focus:outline-none focus:ring-2 cursor-pointer flex items-center justify-center space-x-2`}
                >
                  {loading ? (
                    <span>{lang === "vi" ? "Đang xử lý..." : "Please wait..."}</span>
                  ) : (
                    <span>{t.resetPasswordBtn || "Send Temporary Password"}</span>
                  )}
                </button>
              </form>

              <div className="mt-6 pt-6 border-t border-slate-100 text-center">
                <button
                  onClick={() => {
                    setIsForgotPassword(false);
                    setError(null);
                    setResetSuccess(null);
                  }}
                  className={`${themeColors.text} text-xs font-bold underline cursor-pointer`}
                >
                  {t.backToLogin || "Back to Login"}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-6 text-center">
                {isLogin ? t.signInTitle : t.createAccountTitle}
              </h3>

              {error && (
                <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded text-red-700 text-xs font-medium">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {!isLogin && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                        {lang === "vi" ? "Danh xưng (Title) *" : "Title *"}
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setTitle("Mr.")}
                          className={`py-2 px-3 rounded-lg border text-xs font-extrabold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                            title === "Mr."
                              ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20 shadow-xs"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${title === "Mr." ? "bg-emerald-500" : "bg-slate-300"}`} />
                          <span>Mr. ({lang === "vi" ? "Thầy" : "Male"})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTitle("Ms./Mrs.")}
                          className={`py-2 px-3 rounded-lg border text-xs font-extrabold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                            title === "Ms./Mrs."
                              ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20 shadow-xs"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${title === "Ms./Mrs." ? "bg-emerald-500" : "bg-slate-300"}`} />
                          <span>Ms./Mrs. ({lang === "vi" ? "Cô" : "Female"})</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                        {t.yourFullName} *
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
                          className={`block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 ${themeColors.ring} focus:border-transparent text-sm text-slate-800 transition-colors`}
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    {t.emailAddress}
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                      <Mail className="h-4 w-4" />
                    </span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="user@school.edu"
                      className={`block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 ${themeColors.ring} focus:border-transparent text-sm text-slate-800 transition-colors`}
                      required
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                      {t.password}
                    </label>
                    {isLogin && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsForgotPassword(true);
                          setResetEmail(email);
                          setError(null);
                        }}
                        className={`${themeColors.text} text-xs font-bold hover:underline cursor-pointer`}
                      >
                        {t.forgotPasswordLink || "Forgot Password?"}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                      <Lock className="h-4 w-4" />
                    </span>
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`block w-full pl-10 pr-10 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 ${themeColors.ring} focus:border-transparent text-sm text-slate-800 transition-colors`}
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

                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full py-2.5 px-4 ${themeColors.btn} text-white font-bold text-xs uppercase tracking-wider rounded-lg shadow-sm transition-colors focus:outline-none focus:ring-2 cursor-pointer flex items-center justify-center space-x-2`}
                >
                  {loading ? (
                    <span>{lang === "vi" ? "Đang xử lý..." : "Please wait..."}</span>
                  ) : (
                    <>
                      <BookOpen className="h-4 w-4" />
                      <span>{isLogin ? t.signInBtn : t.createAccountBtn}</span>
                    </>
                  )}
                </button>

                {/* Divider */}
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-100"></div>
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white px-2 text-slate-400 font-bold tracking-wider">
                      {lang === "vi" ? "Hoặc" : "Or"}
                    </span>
                  </div>
                </div>

                {/* Google Sign-In Button */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="w-full flex items-center justify-center space-x-2.5 py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-extrabold text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-500"
                >
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="h-4 w-4 shrink-0">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                    <path fill="none" d="M0 0h48v48H0z"></path>
                  </svg>
                  <span>{lang === "vi" ? "Tiếp tục với Google" : "Continue with Google"}</span>
                </button>

                {window.self !== window.top && (
                  <p className="mt-2 text-[10px] text-center text-slate-400 italic">
                    {lang === "vi"
                      ? "💡 Lưu ý: Nếu gặp lỗi popup, hãy nhấp biểu tượng 'Mở trong tab mới' ở góc trên bên phải khung xem trước."
                      : "💡 Tip: If popup fails, click the 'Open in New Tab' icon at the top-right of the preview window."}
                  </p>
                )}
              </form>

              <div className="mt-6 pt-6 border-t border-slate-100 text-center text-xs text-slate-400">
                {isLogin ? (
                  <p>
                    {t.noAccountText}{" "}
                    <button
                      onClick={() => {
                        setIsLogin(false);
                        setError(null);
                      }}
                      className={`${themeColors.text} font-bold underline ml-1 cursor-pointer`}
                    >
                      {t.signUpPrompt}
                    </button>
                  </p>
                ) : (
                  <p>
                    {t.haveAccountText}{" "}
                    <button
                      onClick={() => {
                        setIsLogin(true);
                        setError(null);
                      }}
                      className={`${themeColors.text} font-bold underline ml-1 cursor-pointer`}
                    >
                      {t.signInPrompt}
                    </button>
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>

      {/* Footer */}
      <footer className="w-full py-6 text-xs text-slate-400 mt-auto print:hidden">
        <div className="max-w-md mx-auto px-4 flex flex-col items-center justify-center space-y-2">
          <p className="font-bold text-slate-700">
            F-Write | Writing Coach
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-center gap-1 sm:gap-4 text-slate-500 text-center">
            <span>
              <strong>Developer:</strong> Tạ Minh Khôi (Mr.)
            </span>
            <span className="hidden sm:inline text-slate-300">|</span>
            <span>
              <strong>Email:</strong>{" "}
              <a 
                href="mailto:KhoiTM7@fe.edu.vn" 
                className={`${themeColors.text} hover:underline transition-colors font-semibold`}
              >
                KhoiTM7@fe.edu.vn
              </a>
            </span>
          </div>
          <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-100 w-full max-w-xs text-center">
            {t.footerText}
          </p>
        </div>
      </footer>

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
