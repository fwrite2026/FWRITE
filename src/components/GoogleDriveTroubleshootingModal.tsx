import React, { useState } from "react";
import {
  X,
  AlertTriangle,
  HelpCircle,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  ShieldAlert,
  Building2,
  UserCheck,
  Cloud,
  ChevronDown,
  ChevronUp,
  Settings,
  ListOrdered
} from "lucide-react";

interface GoogleDriveTroubleshootingModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang?: "vi" | "en";
  errorDetail?: string;
  userEmail?: string;
  onRetry?: () => void;
}

export const GoogleDriveTroubleshootingModal: React.FC<GoogleDriveTroubleshootingModalProps> = ({
  isOpen,
  onClose,
  lang = "vi",
  errorDetail = "",
  userEmail = "",
  onRetry
}) => {
  const [copied, setCopied] = useState(false);
  const [showWhyBlocked, setShowWhyBlocked] = useState(true);
  const [showHowToFix, setShowHowToFix] = useState(true);

  if (!isOpen) return null;

  // Generate safe diagnostic error ID
  const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomSuffix = Math.floor(100 + Math.random() * 900);
  const errorId = `FW-GDRIVE-${todayStr}-${randomSuffix}`;

  const handleCopyDiagnostic = () => {
    const textToCopy = `=== F-WRITE GOOGLE DRIVE DIAGNOSTIC REPORT ===
Diagnostic ID: ${errorId}
Timestamp: ${new Date().toLocaleString()}
Account/Email: ${userEmail || "Not specified"}
Scope Requested: https://www.googleapis.com/auth/drive.file
Error Detail: ${errorDetail || "Google Drive access blocked or authorization declined by user/policy"}
==============================================`;

    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const isVi = lang === "vi";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 my-8 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">
                {isVi ? "Google Drive Access Blocked – Hướng dẫn xử lý" : "Google Drive Access Blocked – How to Fix"}
              </h3>
              <p className="text-xs text-slate-300">
                {isVi ? "Các bước khắc phục nhanh lỗi không kết nối được Google Drive" : "Quick step-by-step resolution for Google Drive connection errors"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-slate-800">
          {/* Top Banner: Google Drive access is blocked */}
          <div className="p-4 rounded-xl bg-amber-50/90 border border-amber-200/90 text-amber-950 space-y-2">
            <div className="flex items-start space-x-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-sm text-amber-950">
                  {isVi ? "Truy cập Google Drive bị chặn (Google Drive access is blocked)" : "Google Drive access is blocked."}
                </h4>
                <p className="text-xs text-amber-800 leading-relaxed mt-1">
                  {isVi
                    ? "Kết nối Google Drive chưa hoàn tất. Vui lòng tham khảo hướng dẫn xử lý 6 bước bên dưới để mở chặn và kết nối thành công."
                    : "Google Drive connection was not authorized. Please follow the 6 short steps below to fix the issue and connect."}
                </p>
              </div>
            </div>

            {/* Error ID & Copy Button */}
            <div className="pt-2 border-t border-amber-200/60 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider">
                  {isVi ? "Mã chẩn đoán:" : "Error ID:"}
                </span>
                <span className="font-mono text-xs font-bold text-amber-950 bg-amber-100/90 px-2.5 py-0.5 rounded border border-amber-300">
                  {errorId}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyDiagnostic}
                className="px-3 py-1 text-xs font-bold text-amber-900 bg-white hover:bg-amber-100 border border-amber-300 rounded-lg transition-colors flex items-center space-x-1 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isVi ? "Đã sao chép!" : "Copied!"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-amber-700" />
                    <span>{isVi ? "Sao chép mã lỗi" : "Copy Error Details"}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Collapsible Section 1: Why am I seeing "Access blocked"? */}
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
            <button
              type="button"
              onClick={() => setShowWhyBlocked(!showWhyBlocked)}
              className="w-full px-4 py-3 bg-slate-100/80 hover:bg-slate-100 text-left font-bold text-xs text-slate-800 flex items-center justify-between transition-colors cursor-pointer"
            >
              <div className="flex items-center space-x-2">
                <HelpCircle className="w-4 h-4 text-blue-600" />
                <span>{isVi ? "Tại sao tôi thấy thông báo 'Access blocked'?" : "Why am I seeing 'Access blocked'?"}</span>
              </div>
              {showWhyBlocked ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
            </button>

            {showWhyBlocked && (
              <div className="p-4 text-xs text-slate-600 space-y-2 border-t border-slate-200 bg-white leading-relaxed">
                <p>
                  {isVi
                    ? "Google hiển thị thông báo 'Access blocked' thường do một trong các nguyên nhân sau:"
                    : "Google displays 'Access blocked' typically due to one of the following reasons:"}
                </p>
                <ul className="list-disc list-inside space-y-1 pl-1 text-slate-700">
                  <li>{isVi ? "Ứng dụng đang ở chế độ Testing trên Google Cloud Console nhưng Gmail của bạn chưa thuộc danh sách Test Users." : "App is in Testing mode on Google Cloud Console but your Gmail is not added under Test Users."}</li>
                  <li>{isVi ? "Dịch vụ Google Drive API chưa được bật (Enabled) trong dự án Google Cloud." : "Google Drive API service is not enabled in the Google Cloud project."}</li>
                  <li>{isVi ? "Quản trị viên Google Workspace của Trường/Tổ chức hạn chế ứng dụng kết nối bên ngoài." : "Your School or Organization Google Workspace Admin restricts third-party app access."}</li>
                  <li>{isVi ? "Cửa sổ đăng nhập bị đóng trước khi người dùng xác nhận cấp quyền." : "The authorization window was closed before permissions were granted."}</li>
                </ul>
              </div>
            )}
          </div>

          {/* Collapsible Section 2: How to fix it (6 Short Steps) */}
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
            <button
              type="button"
              onClick={() => setShowHowToFix(!showHowToFix)}
              className="w-full px-4 py-3 bg-blue-50/80 hover:bg-blue-100/60 text-left font-bold text-xs text-blue-950 flex items-center justify-between transition-colors cursor-pointer border-b border-blue-200/60"
            >
              <div className="flex items-center space-x-2">
                <ListOrdered className="w-4 h-4 text-blue-600" />
                <span>{isVi ? "Hướng dẫn khắc phục (How to fix it - 6 bước đơn giản)" : "How to fix it (6 Simple Steps)"}</span>
              </div>
              {showHowToFix ? <ChevronUp className="w-4 h-4 text-blue-600" /> : <ChevronDown className="w-4 h-4 text-blue-600" />}
            </button>

            {showHowToFix && (
              <div className="p-4 bg-white space-y-3.5 text-xs text-slate-700 border-t border-slate-200">
                {/* Step 1 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center space-x-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0">1</span>
                    <span>{isVi ? "Bước 1 – Mở Google Cloud Console" : "Step 1 – Open Google Cloud Console"}</span>
                  </div>
                  <p className="text-slate-600 pl-7 leading-relaxed">
                    {isVi
                      ? "Truy cập: Google Cloud Console ➔ APIs & Services ➔ OAuth consent screen."
                      : "Go to: Google Cloud Console ➔ APIs & Services ➔ OAuth consent screen."}
                  </p>
                </div>

                {/* Step 2 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center space-x-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0">2</span>
                    <span>{isVi ? "Bước 2 – Kiểm tra Danh sách Test Users" : "Step 2 – Check Test Users"}</span>
                  </div>
                  <p className="text-slate-600 pl-7 leading-relaxed">
                    {isVi
                      ? "Truy cập: APIs & Services ➔ OAuth consent screen ➔ Audience. Nếu ứng dụng ở chế độ Testing: Tìm 'Test users' ➔ Nhấn 'Add users' ➔ Nhập Gmail sẽ kết nối Google Drive ➔ Nhấn Save."
                      : "Go to: APIs & Services ➔ OAuth consent screen ➔ Audience. If in Testing mode: Find Test users ➔ Click Add users ➔ Add the Gmail address ➔ Save."}
                  </p>
                </div>

                {/* Step 3 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center space-x-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0">3</span>
                    <span>{isVi ? "Bước 3 – Kiểm tra Google Drive API" : "Step 3 – Check Google Drive API"}</span>
                  </div>
                  <p className="text-slate-600 pl-7 leading-relaxed">
                    {isVi
                      ? "Truy cập: APIs & Services ➔ Library. Tìm kiếm 'Google Drive API' và đảm bảo trạng thái đã được Bật (Enabled)."
                      : "Go to: APIs & Services ➔ Library. Search for 'Google Drive API' and ensure it is Enabled."}
                  </p>
                </div>

                {/* Step 4 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center space-x-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0">4</span>
                    <span>{isVi ? "Bước 4 – Kiểm tra OAuth Client" : "Step 4 – Check OAuth Client"}</span>
                  </div>
                  <p className="text-slate-600 pl-7 leading-relaxed">
                    {isVi
                      ? "Truy cập: APIs & Services ➔ Credentials. Mở OAuth Client của F-WRITE. Kiểm tra tên miền F-WRITE và OAuth redirect URL chính xác."
                      : "Go to: APIs & Services ➔ Credentials. Open OAuth Client used by F-WRITE. Check domain and redirect URIs match correctly."}
                  </p>
                </div>

                {/* Step 5 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center space-x-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0">5</span>
                    <span>{isVi ? "Bước 5 – Kiểm tra Hạn chế của Google Workspace (Nếu dùng email trường/công ty)" : "Step 5 – Check Google Workspace Restrictions"}</span>
                  </div>
                  <p className="text-slate-600 pl-7 leading-relaxed">
                    {isVi
                      ? "Nếu dùng Gmail trường/công ty (@school.edu.vn): Nhờ Quản trị viên Google Workspace vào Admin Console ➔ Security ➔ Access and data control ➔ API controls ➔ App access control để bỏ chặn F-WRITE."
                      : "If using school/company email: Ask Workspace Admin to check Admin Console ➔ Security ➔ API controls ➔ App access control and allow F-WRITE."}
                  </p>
                </div>

                {/* Step 6 */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center space-x-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0">6</span>
                    <span>{isVi ? "Bước 6 – Thử kết nối lại" : "Step 6 – Try Connecting Again"}</span>
                  </div>
                  <p className="text-slate-600 pl-7 leading-relaxed">
                    {isVi
                      ? "Trở lại F-WRITE ➔ Cài đặt ➔ Google Drive ➔ Nhấp 'Kết nối Google Drive' ➔ Chọn đúng tài khoản Google ➔ Cho phép quyền lưu trữ báo cáo."
                      : "Return to F-WRITE ➔ Settings ➔ Google Drive ➔ Click 'Connect Google Drive' ➔ Select Google account ➔ Grant permissions."}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Scope notice box */}
          <div className="p-3 bg-emerald-50/80 rounded-xl border border-emerald-200 text-emerald-900 text-[11px] flex items-center space-x-2">
            <Cloud className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {isVi
                ? "F-WRITE chỉ yêu cầu quyền tối thiểu 'drive.file' (chỉ tạo và lưu báo cáo đánh giá do F-WRITE tạo ra, không truy cập tệp cá nhân khác)."
                : "F-WRITE uses narrow 'drive.file' scope (only manages reports created by F-WRITE, never accesses other personal Drive files)."}
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={handleCopyDiagnostic}
            className="px-3.5 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl transition-colors flex items-center space-x-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
            <span>{copied ? (isVi ? "Đã sao chép!" : "Copied!") : (isVi ? "Sao chép mã lỗi" : "Copy Error Details")}</span>
          </button>

          <div className="flex items-center space-x-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              {isVi ? "Đóng" : "Close"}
            </button>

            {onRetry && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRetry();
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors flex items-center space-x-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isVi ? "Thử lại kết nối" : "Try Again"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

