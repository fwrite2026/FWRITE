import React, { useState } from "react";
import { Student, Essay } from "../types";
import { Language } from "../translations";
import { BilingualText } from "./StudentProfileView";
import { ValidationReminderModal } from "./ValidationReminderModal";
import {
  GraduationCap,
  PenTool,
  Award,
  Sparkles,
  CheckCircle2,
  Clock,
  BookOpen,
  FileText,
  Send,
  Upload,
  ChevronRight,
  TrendingUp,
  AlertCircle
} from "lucide-react";

interface StudentDashboardProps {
  userEmail?: string;
  userName?: string;
  students: Student[];
  essays: Essay[];
  onAnalyzeEssay: (
    originalText: string,
    studentName: string,
    gradeLevel: string,
    writingTask: string,
    image?: { data: string; mimeType: string },
    images?: Array<{ data: string; mimeType: string }>,
    assessmentType?: string,
    customRubric?: any[]
  ) => Promise<any>;
  lang?: Language;
  theme?: "green" | "purple" | "orange" | "blue";
}

export default function StudentDashboard({
  userEmail,
  userName,
  students,
  essays,
  onAnalyzeEssay,
  lang = "en",
  theme = "green"
}: StudentDashboardProps) {
  // Find current student record or fallback
  const myStudent = students.find(
    (s) => (s.studentEmail && userEmail && s.studentEmail.toLowerCase() === userEmail.toLowerCase()) ||
           (s.name && userName && s.name.toLowerCase() === userName.toLowerCase())
  ) || students[0];

  const myEssays = myStudent
    ? essays.filter((e) => e.studentId === myStudent.id).sort((a, b) => new Date(b.analyzedAt).getTime() - new Date(a.analyzedAt).getTime())
    : [];

  const [essayTitle, setEssayTitle] = useState("");
  const [writingTask, setWritingTask] = useState("");
  const [essayText, setEssayText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<any | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [selectedEssay, setSelectedEssay] = useState<Essay | null>(myEssays[0] || null);
  const [validationModal, setValidationModal] = useState<{
    isOpen: boolean;
    title?: string;
    message?: string;
    missingFields?: string[];
  }>({ isOpen: false });

  const handleSubmitPractice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!essayText.trim()) {
      setValidationModal({
        isOpen: true,
        title: lang === "vi" ? "Chưa nhập bài luyện viết" : "Missing Essay Content",
        message: lang === "vi" ? "Vui lòng nhập nội dung bài viết của bạn trước khi nộp bài:" : "Please enter your essay content before submitting:",
        missingFields: [lang === "vi" ? "Nội dung bài viết" : "Essay Content"],
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await onAnalyzeEssay(
        essayText,
        myStudent?.name || userName || "Student",
        myStudent?.grade || "Grade 10",
        writingTask || essayTitle || "Writing Practice",
        undefined,
        undefined,
        "ielts_task2"
      );

      setSubmissionResult(result);
      setEssayText("");
      setWritingTask("");
      setEssayTitle("");
    } catch (err: any) {
      setSubmitError(err.message || "Failed to analyze essay.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn w-full max-w-full">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-teal-700 via-emerald-800 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-emerald-200">
              <GraduationCap className="h-4 w-4" />
              <span>{lang === "vi" ? "Góc Luyện Viết Học Sinh" : "Student Writing Portal"}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {lang === "vi" ? `Chào em, ${userName || myStudent?.name || "Học sinh"}!` : `Welcome back, ${userName || myStudent?.name || "Student"}!`}
            </h1>
            <p className="text-emerald-100/80 text-xs sm:text-sm max-w-xl leading-relaxed">
              {lang === "vi"
                ? "Nộp bài viết, nhận phản hồi AI tức thì và theo dõi lộ trình nâng Band điểm IELTS / CEFR hàng ngày."
                : "Submit your writing tasks, receive instant AI feedback, and track your band score improvements step-by-step."}
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur border border-white/20 p-4 rounded-xl flex items-center space-x-4 shrink-0">
            <div className="w-12 h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-lg shadow-inner">
              <PenTool className="h-6 w-6" />
            </div>
            <div className="text-left">
              <p className="font-bold text-sm">{myStudent?.name || userName || "Active Student"}</p>
              <p className="text-xs text-emerald-200">{myStudent?.grade || "Grade Level"} • IELTS Coach</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Submit Writing Form + Practice History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Direct Essay Submission Box */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <Sparkles className="h-5 w-5 text-emerald-600" />
                <h3 className="font-bold text-slate-800 text-sm">
                  {lang === "vi" ? "Nộp Bài Viết Luyện Tập Tức Thời" : "Submit Essay for Instant AI Feedback"}
                </h3>
              </div>
            </div>

            {submitError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleSubmitPractice} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Tiêu đề bài viết" : "Essay Title"}
                </label>
                <input
                  type="text"
                  value={essayTitle}
                  onChange={(e) => setEssayTitle(e.target.value)}
                  placeholder="e.g. IELTS Task 2 - Technology in Education"
                  className="w-full py-2 px-3 border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Đề bài / Yêu cầu bài viết" : "Writing Prompt / Task"}
                </label>
                <textarea
                  value={writingTask}
                  onChange={(e) => setWritingTask(e.target.value)}
                  rows={2}
                  placeholder="e.g. Some people believe that technology has made communication easier..."
                  className="w-full py-2 px-3 border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  {lang === "vi" ? "Nội dung bài viết (Pasted Essay Content)" : "Essay Content"}
                </label>
                <textarea
                  value={essayText}
                  onChange={(e) => setEssayText(e.target.value)}
                  rows={8}
                  placeholder={lang === "vi" ? "Dán hoặc gõ nội dung bài viết của bạn tại đây..." : "Paste your essay text here for comprehensive AI evaluation..."}
                  className="w-full py-2 px-3 border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none leading-relaxed font-serif"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-sm transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>{lang === "vi" ? "Đang chấm điểm & phân tích..." : "Analyzing Essay & Calculating Band..."}</span>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>{lang === "vi" ? "Nộp Bài & Nhận Nhận Xét" : "Submit Essay & Get AI Feedback"}</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Submission History */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <BookOpen className="h-5 w-5 text-emerald-600" />
                <h3 className="font-bold text-slate-800 text-sm">
                  {lang === "vi" ? "Lịch Sử Bài Viết Đã Chấm" : "My Graded Submissions"}
                </h3>
              </div>
              <span className="text-xs font-bold text-slate-400">{myEssays.length} items</span>
            </div>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {myEssays.map((essay) => (
                <div
                  key={essay.id}
                  onClick={() => setSelectedEssay(essay)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer space-y-2 ${
                    selectedEssay?.id === essay.id
                      ? "border-emerald-500 bg-emerald-50/30 ring-1 ring-emerald-500/20"
                      : "border-slate-200/80 hover:border-slate-300 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <h4 className="font-bold text-xs text-slate-800 line-clamp-1">{essay.title}</h4>
                    {(essay.metrics?.overallIeltsBand || essay.overallIeltsBand) && (
                      <span className="bg-emerald-600 text-white font-black text-[10px] px-2 py-0.5 rounded shadow-xs shrink-0 ml-2">
                        Band {essay.metrics?.overallIeltsBand || essay.overallIeltsBand}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 line-clamp-2 italic leading-relaxed font-serif">
                    "{essay.originalText}"
                  </p>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                    <span>{new Date(essay.analyzedAt).toLocaleDateString()}</span>
                    <span className="text-emerald-700 font-bold flex items-center gap-0.5">
                      <span>{lang === "vi" ? "Xem phản hồi" : "View Details"}</span>
                      <ChevronRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              ))}

              {myEssays.length === 0 && (
                <p className="text-xs text-slate-400 italic py-8 text-center">
                  {lang === "vi" ? "Chưa có bài tập nào. Hãy gửi bài đầu tiên!" : "No submissions yet. Submit your first practice essay above!"}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Selected Essay Feedback Breakdown */}
      {selectedEssay && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <span className="text-[10px] uppercase font-extrabold text-emerald-600 tracking-wider">
                {lang === "vi" ? "Kết Quả Đánh Giá Bài Viết" : "Essay Feedback & Band Analysis"}
              </span>
              <h2 className="text-xl font-bold text-slate-800 mt-0.5">{selectedEssay.title}</h2>
            </div>
            {(selectedEssay.metrics?.overallIeltsBand || selectedEssay.overallIeltsBand) && (
              <div className="bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl text-center shrink-0">
                <span className="block text-[10px] font-bold text-emerald-800 uppercase">IELTS Band Score</span>
                <span className="text-2xl font-black text-emerald-700">{selectedEssay.metrics?.overallIeltsBand || selectedEssay.overallIeltsBand} / 9.0</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                {lang === "vi" ? "Bài làm của bạn" : "Your Original Writing"}
              </label>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs leading-relaxed text-slate-800 font-serif max-h-80 overflow-y-auto whitespace-pre-wrap">
                {selectedEssay.originalText}
              </div>
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                {lang === "vi" ? "Nhận xét & Lời khuyên cải thiện" : "Detailed AI Coach Feedback"}
              </label>
              <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-xl space-y-3 text-xs text-slate-700 leading-relaxed">
                <BilingualText text={selectedEssay.feedback?.overall || "Đã phân tích kỹ lưỡng về từ vựng, ngữ pháp và tính mạch lạc."} viClassName="font-medium" />
                
                {selectedEssay.feedback?.strengths && selectedEssay.feedback.strengths.length > 0 && (
                  <div>
                    <p className="font-bold text-emerald-800 mb-1">{lang === "vi" ? "Điểm đạt được:" : "Strengths:"}</p>
                    <ul className="list-disc pl-4 space-y-1">
                      {selectedEssay.feedback.strengths.map((s, idx) => (
                        <li key={idx}>
                          <BilingualText text={s} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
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
