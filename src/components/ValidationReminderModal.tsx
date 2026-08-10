import React from "react";
import { AlertTriangle, X, Check, FileWarning } from "lucide-react";

export interface ValidationReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
  missingFields?: string[];
  lang?: "vi" | "en";
}

export const ValidationReminderModal: React.FC<ValidationReminderModalProps> = ({
  isOpen,
  onClose,
  title,
  message,
  missingFields = [],
  lang = "vi",
}) => {
  if (!isOpen) return null;

  const defaultTitle =
    lang === "vi" ? "Chưa nhập đủ thông tin bắt buộc" : "Required Information Missing";
  const defaultMessage =
    lang === "vi"
      ? "Vui lòng bổ sung đầy đủ các thông tin cần thiết bên dưới trước khi tiếp tục:"
      : "Please fill in all the required information below before proceeding:";

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-amber-200/60 dark:border-amber-800/60 max-w-md w-full overflow-hidden transform transition-all duration-200 scale-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header decoration bar */}
        <div className="h-2 bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 w-full" />

        <div className="p-6">
          {/* Top row with icon & close button */}
          <div className="flex items-start justify-between gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 flex items-center justify-center shrink-0 text-amber-600 dark:text-amber-400 shadow-inner">
              <AlertTriangle className="w-6 h-6 animate-pulse" />
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg transition-colors"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Title & Description */}
          <div className="mt-4 space-y-2">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span>{title || defaultTitle}</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {message || defaultMessage}
            </p>
          </div>

          {/* List of missing fields if available */}
          {missingFields && missingFields.length > 0 && (
            <div className="mt-4 p-3.5 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 rounded-xl space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <FileWarning className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>{lang === "vi" ? "Các mục còn thiếu:" : "Missing fields:"}</span>
              </div>
              <ul className="space-y-1.5 pl-1">
                {missingFields.map((field, idx) => (
                  <li
                    key={idx}
                    className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                    <span>{field}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Action button */}
          <div className="mt-6 flex justify-end">
            <button
              onClick={onClose}
              className="w-full sm:w-auto px-6 py-2.5 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-amber-500/25 transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{lang === "vi" ? "Đã hiểu & Bổ sung ngay" : "Understood, Fill Now"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
