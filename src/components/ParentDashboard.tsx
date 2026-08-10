import React, { useState } from "react";
import { Student, Essay, Meeting } from "../types";
import { Language } from "../translations";
import { BilingualText } from "./StudentProfileView";
import {
  GraduationCap,
  FileText,
  Calendar,
  Award,
  TrendingUp,
  BookOpen,
  CheckCircle,
  Clock,
  Sparkles,
  ChevronRight,
  Mail,
  UserCheck
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from "recharts";

interface ParentDashboardProps {
  students: Student[];
  essays: Essay[];
  meetings: Meeting[];
  userEmail?: string;
  lang?: Language;
  theme?: "green" | "purple" | "orange" | "blue";
  onSelectStudent?: (student: Student) => void;
}

export default function ParentDashboard({
  students,
  essays,
  meetings,
  userEmail,
  lang = "en",
  theme = "green",
  onSelectStudent
}: ParentDashboardProps) {
  // Find child based on parent email or fallback to first student
  const myChild = students.find(
    (s) => s.parentEmail && userEmail && s.parentEmail.toLowerCase() === userEmail.toLowerCase()
  ) || students[0];

  const childEssays = myChild
    ? essays.filter((e) => e.studentId === myChild.id).sort((a, b) => new Date(b.analyzedAt).getTime() - new Date(a.analyzedAt).getTime())
    : [];

  const childMeetings = myChild
    ? meetings.filter((m) => m.studentId === myChild.id).sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())
    : [];

  const [selectedEssay, setSelectedEssay] = useState<Essay | null>(childEssays[0] || null);

  const themeColor = {
    green: "emerald",
    purple: "violet",
    orange: "orange",
    blue: "blue"
  }[theme];

  const chartData = [...childEssays]
    .reverse()
    .map((e) => ({
      name: e.title.length > 12 ? e.title.substring(0, 10) + "..." : e.title,
      score: e.metrics?.overallIeltsBand || e.overallIeltsBand || e.metrics?.overallScore || e.overallScore || 6.5,
      errors: e.metrics?.errorCount || 0
    }));

  return (
    <div className="space-y-8 animate-fadeIn w-full max-w-full">
      {/* Welcome Banner */}
      <div className={`bg-gradient-to-r from-emerald-700 via-teal-800 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden`}>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-emerald-200">
              <UserCheck className="h-4 w-4" />
              <span>{lang === "vi" ? "Cổng Thông Tin Phụ Huynh" : "Parent Portal Dashboard"}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {lang === "vi" ? `Chào mừng Phụ huynh em ${myChild?.name || "Học sinh"}` : `Parent Overview for ${myChild?.name || "Student"}`}
            </h1>
            <p className="text-emerald-100/80 text-xs sm:text-sm max-w-xl leading-relaxed">
              {lang === "vi"
                ? "Theo dõi tiến độ phát triển kỹ năng viết, điểm số bài luận và lịch họp định kỳ với giáo viên hướng dẫn."
                : "Monitor writing progress, essay feedback history, and parent-teacher conference schedules in real-time."}
            </p>
          </div>

          {myChild && (
            <div className="bg-white/10 backdrop-blur border border-white/20 p-4 rounded-xl flex items-center space-x-4 shrink-0">
              <div className="w-12 h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-lg shadow-inner">
                {myChild.name.charAt(0)}
              </div>
              <div className="text-left">
                <p className="font-bold text-sm">{myChild.name}</p>
                <p className="text-xs text-emerald-200">{myChild.grade} • {myChild.studentClass || "Standard Class"}</p>
                <p className="text-[10px] text-emerald-300 font-mono">ID: {myChild.studentCode || myChild.id.slice(0, 8)}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs flex items-center space-x-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider">
              {lang === "vi" ? "Bài Viết Đã Đánh Giá" : "Graded Submissions"}
            </p>
            <p className="text-2xl font-black text-slate-800">{childEssays.length}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs flex items-center space-x-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider">
              {lang === "vi" ? "Điểm IELTS / CEFR Hiện Tại" : "Latest IELTS Band"}
            </p>
            <p className="text-2xl font-black text-slate-800">
              {(childEssays[0]?.metrics?.overallIeltsBand || childEssays[0]?.overallIeltsBand) ? `Band ${childEssays[0]?.metrics?.overallIeltsBand || childEssays[0]?.overallIeltsBand}` : "N/A"}
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs flex items-center space-x-4">
          <div className="p-3 bg-violet-50 text-violet-600 rounded-xl">
            <Calendar className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider">
              {lang === "vi" ? "Lịch Phụ Huynh Lắp Đặt" : "Conferences Scheduled"}
            </p>
            <p className="text-2xl font-black text-slate-800">{childMeetings.length}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs flex items-center space-x-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider">
              {lang === "vi" ? "Chỉ Số Cải Thiện" : "Learning Trajectory"}
            </p>
            <p className="text-sm font-bold text-emerald-600 flex items-center gap-1">
              <CheckCircle className="h-4 w-4" />
              <span>{lang === "vi" ? "Tiến bộ vững chắc" : "Consistent Growth"}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Main Content Area: Progress Chart + Essays */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Progress Chart & Meetings */}
        <div className="lg:col-span-7 space-y-6">
          {/* Growth Chart */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">
                  {lang === "vi" ? "Biểu Đồ Tiến Bộ Viết Bài theo Thời Gian" : "Writing Progress & Band Trajectory"}
                </h3>
                <p className="text-xs text-slate-400">
                  {lang === "vi" ? "Điểm tổng hợp đánh giá bài luận qua các bài tập" : "Overall scores logged across writing practice assignments"}
                </p>
              </div>
            </div>

            {chartData.length > 0 ? (
              <div className="h-64 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <YAxis domain={[0, 9]} stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", borderRadius: "8px", border: "none", color: "#fff", fontSize: "12px" }}
                    />
                    <Bar dataKey="score" fill="#10b981" radius={[4, 4, 0, 0]} barSize={24} name="IELTS Band / Score" />
                    <Line type="monotone" dataKey="score" stroke="#059669" strokeWidth={3} dot={{ r: 4 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-12 text-center text-slate-400 text-xs">
                {lang === "vi" ? "Chưa có đủ dữ liệu bài viết để tạo biểu đồ." : "No essay score history available yet."}
              </div>
            )}
          </div>

          {/* Teacher Conferences Schedule */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <Calendar className="h-5 w-5 text-emerald-600" />
                <h3 className="font-bold text-slate-800 text-sm">
                  {lang === "vi" ? "Lịch Họp Phụ Huynh & Báo Cáo Trực Tiếp" : "Parent-Teacher Conference Schedule"}
                </h3>
              </div>
            </div>

            {childMeetings.length > 0 ? (
              <div className="space-y-3">
                {childMeetings.map((m) => (
                  <div key={m.id} className="p-4 bg-slate-50 border border-slate-200/60 rounded-xl flex items-start justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-slate-800 flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-emerald-600" />
                        <span>{new Date(m.dateTime).toLocaleString()}</span>
                      </p>
                      <p className="text-xs text-slate-600 italic">{m.notes || "Thảo luận kết quả học tập và định hướng ôn tập."}</p>
                    </div>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-1 rounded">
                      {lang === "vi" ? "Đã xác nhận" : "Confirmed"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic py-4 text-center">
                {lang === "vi" ? "Hiện chưa có lịch họp phụ huynh mới." : "No upcoming conferences currently scheduled."}
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Graded Essay Submissions */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <BookOpen className="h-5 w-5 text-emerald-600" />
                <h3 className="font-bold text-slate-800 text-sm">
                  {lang === "vi" ? "Sổ Bài Viết Đã Chấm" : "Graded Essays Archive"}
                </h3>
              </div>
              <span className="text-xs font-bold text-slate-400">{childEssays.length} items</span>
            </div>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {childEssays.map((essay) => (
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
                  <p className="text-[11px] text-slate-500 line-clamp-2 italic leading-relaxed">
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

              {childEssays.length === 0 && (
                <p className="text-xs text-slate-400 italic py-8 text-center">
                  {lang === "vi" ? "Chưa có bài viết nào được chấm điểm." : "No graded essays recorded yet."}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Essay Feedback Drawer/Modal View */}
      {selectedEssay && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <span className="text-[10px] uppercase font-extrabold text-emerald-600 tracking-wider">
                {lang === "vi" ? "Chi Tiết Đánh Giá Bài Luận" : "Graded Essay Deep-Dive"}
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
                {lang === "vi" ? "Nội dung bài viết của học sinh" : "Student Submitted Essay"}
              </label>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs leading-relaxed text-slate-800 font-serif max-h-80 overflow-y-auto whitespace-pre-wrap">
                {selectedEssay.originalText}
              </div>
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                {lang === "vi" ? "Nhận xét tổng quan & Hướng cải thiện" : "AI Coach & Teacher Feedback"}
              </label>
              <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-xl space-y-3 text-xs text-slate-700 leading-relaxed">
                <BilingualText text={selectedEssay.feedback?.overall || "Đã phân tích toàn diện về bố cục, từ vựng và ngữ pháp."} viClassName="font-medium" />
                
                {selectedEssay.feedback?.strengths && selectedEssay.feedback.strengths.length > 0 && (
                  <div>
                    <p className="font-bold text-emerald-800 mb-1">{lang === "vi" ? "Điểm mạnh:" : "Strengths:"}</p>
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
    </div>
  );
}
